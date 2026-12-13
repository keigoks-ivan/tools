// Keep the outgoing weights when a cancel interrupts another fade. A second
// clock for a restarted clip shares its tracks and lets the old take finish.
export function createMotionBlend(T, mixer) {
  const outgoing = new Map(), alternates = new WeakMap();
  let active = null, elapsed = 0, duration = 0, incoming = 1;
  function begin(action, fade, loop = false) {
    for (const previous of outgoing.keys()) outgoing.set(previous, previous.getEffectiveWeight());
    if (active) outgoing.set(active, active.getEffectiveWeight());
    if (!loop && outgoing.has(action)) {
      if (!alternates.has(action)) {
        const clip = action.getClip();
        alternates.set(action, mixer.clipAction(new T.AnimationClip(clip.name, clip.duration, clip.tracks)));
      }
      if (!outgoing.has(alternates.get(action)) || outgoing.get(action) > outgoing.get(alternates.get(action))) action = alternates.get(action);
    }
    const resume = loop && outgoing.has(action) ? action.time : 0;
    incoming = outgoing.size ? outgoing.get(action) || 0 : 1;
    outgoing.delete(action);
    elapsed = 0;
    duration = fade;
    active = action.reset().setEffectiveWeight(incoming).play();
    active.time = resume;
    return active;
  }
  function update(dt, reset = false) {
    if (outgoing.size) {
      elapsed += dt;
      const f = reset || !duration ? 1 : T.MathUtils.smoothstep(elapsed, 0, duration);
      for (const [action, weight] of outgoing) {
        if (f === 1) action.stop();
        else action.setEffectiveWeight(weight * (1 - f));
      }
      if (f === 1) outgoing.clear();
      active.setEffectiveWeight(incoming + (1 - incoming) * f);
    }
    mixer.update(dt);
  }
  return { begin, update };
}

// The Arena owns translation and combat facing. Turn the visible rig about
// its support foot, then layer the weight transfer over the sampled capture.
export function createHeroMovement(T, root, model, blend) {
  const bone = name => model.getObjectByName('J_Bip_' + name);
  const hips = bone('C_Hips'), spine = bone('C_Spine'), head = bone('C_Head');
  const legs = ['L', 'R'].map(s => [bone(s+'_UpperLeg'), bone(s+'_LowerLeg'), bone(s+'_Foot')]);
  const joints = [spine, head, ...legs.flat()];
  const captured = joints.map(() => new T.Quaternion()), base = new T.Vector3();
  const previous = new T.Vector3(), anchor = new T.Vector3(), local = new T.Vector3();
  const left = new T.Vector3(), right = new T.Vector3();
  let primed = false, layered = false, support = null, running = false, height = 0;
  let bank = 0, start = 1, stop = 1, land = 1, stride = 1;
  const { clamp, smoothstep } = T.MathUtils;
  const pulse = (age, end) => smoothstep(age, 0, end * .26) * (1 - smoothstep(age, end * .26, end));
  return function update(h, yaw, dt, action, profile, reset = false) {
    if (layered) {
      hips.position.copy(base);
      for (let i = 0; i < joints.length; i++) joints[i].quaternion.copy(captured[i]);
      layered = false;
    }
    const run = h.action === 'run', grounded = run || h.action === 'idle';
    const weight = profile.id === 'azure' ? 1.18 : profile.id === 'amber' ? .84 : 1;
    if (!primed || reset) {
      primed = true;
      running = false; height = bank = 0; support = null;
      land = start = stop = stride = 1;
      previous.copy(root.position);
      root.rotation.y = yaw;
    }
    const delta = yaw - root.rotation.y, turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    const limit = dt * (grounded ? 21 / weight : 36);
    root.rotation.y = Math.abs(turn) <= limit ? yaw : root.rotation.y + clamp(turn, -limit, limit);
    // The fastest wind-up is 100 ms. End the turn before the strike, even
    // on a reversal. The upper body leads the hips during locomotion only.
    bank += (clamp(turn * 1.15, -1, 1) - bank) * (1 - Math.exp(-dt * 21));
    if (run && !running) start = 0;
    if (running && h.action === 'idle') stop = 0;
    if (height > 0 && !h.height && grounded) land = 0;
    if (!grounded) land = start = stop = 1;
    start += dt; stop += dt; land += dt;
    if (run && dt > 0) {
      const speed = Math.hypot(root.position.x - previous.x, root.position.z - previous.z) / dt;
      const clip = action.getClip();
      const gait = (clip.name === 'run' ? 2.48 : 2.845) / clip.duration;
      const rate = clamp(speed / (gait * model.scale.x), .48, 1.8);
      stride = running ? stride + (rate - stride) * (1 - Math.exp(-24 * dt)) : rate;
      action.setEffectiveTimeScale(stride);
    }
    running = run; height = h.height || 0; previous.copy(root.position);
    blend.update(dt, reset);
    if (!hips || !grounded) { support = null; bank = 0; return; }

    base.copy(hips.position);
    for (let i = 0; i < joints.length; i++) captured[i].copy(joints[i].quaternion);
    layered = true;
    const brake = pulse(stop, .32 * weight), launch = pulse(start, .25), landing = pulse(land, .27);
    const load = Math.max(brake, landing, .42 * Math.abs(bank));
    spine.rotateY(.30 * bank).rotateZ(-.17 * bank).rotateX(.15 * launch + .21 * brake + .27 * landing);
    head.rotateY(.17 * bank).rotateX(-.12 * load);
    // Fold both knees; counter-rotate the ankle to retain the captured sole pitch.
    for (const [thigh, shin, foot] of legs) {
      thigh.rotateX(-.19 * load);
      shin.rotateX(.36 * load);
      foot.rotateX(-.17 * load);
    }
    hips.position.y -= .065 * load;
    hips.position.z += .04 * launch - .035 * brake;
    legs[0][2].getWorldPosition(left); legs[1][2].getWorldPosition(right);
    const low = Math.min(left.y, right.y);
    const floor = root.position.y + model.position.y + .095 * model.scale.y;
    if (low < floor) hips.position.y += (floor - low) / model.scale.y;

    // Only pin the loaded foot. Let go in the flight phase or after the
    // braking step. The correction is local to the rig, never the hitbox.
    const foot = left.y < right.y ? left : right;
    if ((!run && stop > .24 && land > .24) || low > floor + .068) support = null;
    else if (foot !== support) { support = foot; anchor.copy(foot); }
    else {
      const planted = 1 - smoothstep(low - floor, .018, .068);
      const release = run ? 1 : 1 - smoothstep(Math.min(stop, land), .13, .24);
      local.subVectors(anchor, foot).setY(0).clampLength(0, .075).multiplyScalar(planted * release);
      local.applyAxisAngle(T.Object3D.DEFAULT_UP, -root.rotation.y).divideScalar(model.scale.x);
      hips.position.add(local);
    }
  };
}
