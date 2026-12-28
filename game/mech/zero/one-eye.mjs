// 獨眼：第一章從頭追到尾的獵犬機。落在巷子裡，跪下來往窗裡看，拳頭打穿牆，單眼變紅就開砲。
//   眼睛的光就是預告：白光＝在找人，變紅收窄＝要打那裡。打中眼睛會瞎幾秒。
import * as THREE from 'three';
import { Builder } from './kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a);
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion();
const white = new THREE.Color(1, .86, .62), red = new THREE.Color(1, .13, .05);
const LANE = -90.4, NORTH = -87, SOUTH = -72.5;                 // 巷子裡能站的範圍
const PLAZA = [[-88, -45], [-81, -37], [-71, -36], [-70, -46], [-80, -48]].map(([x, z]) => V(x, 0, z));
export const GATE = { x: -63, z: -51.7, reach: 5.4, hits: 2 };           // 傳令所的鐵門：要靠獨眼的砲轟開
export const LOCK = 1.3, PUNCH = .95, BLIND = 3.6;

// 玩家在哪一段。done＝已完成的段落
export function zoneOf(p, done) {
  if (done.has('C2') || p.y < -1) return 'under';
  if (done.has('C')) return 'post';
  if (p.x > -66 && p.z < -52.2) return 'post';
  if (p.x > -88 && p.z < -62) return 'garage';
  if (p.z > -60.6) return 'plaza';
  if (p.x > -95.2) return done.has('B') ? 'garage' : 'alley';
  if (p.z > -77.5 && p.y < 7.2) return 'diner';
  return p.y > 6.6 ? 'roof' : p.y > 2.4 ? 'home' : 'shop';
}

// lit＝false：只畫光束，不真的照亮東西（機體尺度的戰場不加燈）
export function searchlight(scene, lit = true) {
  const lamp = lit ? new THREE.SpotLight(0xffffff, 0, 30, .16, .55, 2) : null; if (lamp) { lamp.castShadow = false; lamp.name = '獨眼・探照燈'; scene.add(lamp, lamp.target); }
  const geo = new THREE.CylinderGeometry(1, .06, 1, 28, 6, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { color: { value: white.clone() }, power: { value: 0 } },
    vertexShader: 'varying float vL;varying float vF;void main(){vL=position.z;vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*vec3(position.xy,0.));vF=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 color;uniform float power;varying float vL;varying float vF;void main(){float a=power*pow(max(vF,1e-4),1.6)*mix(1.,.16,sqrt(clamp(vL,0.,1.)))*smoothstep(1.,.86,vL);gl_FragColor=vec4(color*a,a);}' });
  const cone = new THREE.Mesh(geo, mat); cone.name = '獨眼・光束'; cone.userData.noAO = true; cone.frustumCulled = false; cone.visible = false; cone.renderOrder = 6; scene.add(cone);
  const flare = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { color: mat.uniforms.color, power: mat.uniforms.power },
    vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 color;uniform float power;varying vec2 vP;void main(){float r=length(vP);float a=power*1.7*(exp(-r*r*18.)+.22*max(0.,1.-r)*max(0.,1.-r));gl_FragColor=vec4(color*a,a);}' }));
  flare.userData.noAO = true; flare.visible = false; flare.renderOrder = 7; scene.add(flare);
  return {
    // eye→at：光只照到第一個擋住的面，後面的房間不會亮
    draw(eye, at, len, heat, power, camera) {
      cone.visible = flare.visible = power > .01;
      const angle = THREE.MathUtils.lerp(.15, .075, heat);
      mat.uniforms.color.value.copy(white).lerp(red, heat); mat.uniforms.power.value = power * (.42 + .5 * heat);
      cone.position.copy(eye); cone.lookAt(at); cone.scale.set(Math.tan(angle) * len, Math.tan(angle) * len, len);
      flare.position.copy(eye); flare.quaternion.copy(camera.quaternion); flare.scale.setScalar(2.1 + heat);
      if (!lamp) return;
      lamp.position.copy(eye); lamp.target.position.copy(at); lamp.target.updateMatrixWorld(); lamp.angle = angle * 1.25;
      lamp.color.copy(mat.uniforms.color.value); lamp.distance = len + 3; lamp.intensity = power * (20 + 30 * heat) * Math.max(16, len * len);
    },
    off() { cone.visible = flare.visible = false; if (lamp) lamp.intensity = 0; },
    lamp,
  };
}

// 兩段手臂伸到世界座標 at；k＝0 用原本的動作，1 完全伸過去
export function reach(h, side, at, k) {
  const B = h.bones, sh = B['shoulder' + side], el = B['elbow' + side], hand = B['hand' + side];
  sh.parent.updateWorldMatrix(true, false);
  const t = sh.parent.worldToLocal(_a.copy(at)).sub(sh.position), l1 = el.position.length(), l2 = hand.position.length(), d = clamp(t.length(), Math.abs(l1 - l2) + .1, l1 + l2 - .04);
  t.normalize();
  const up = _b.copy(el.position).divideScalar(l1), low = _c.copy(hand.position).divideScalar(l2);
  const bend = _d.set(side === 'R' ? -1 : 1, .5, -.4).cross(t).normalize(), a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), e = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  const q = _q.setFromUnitVectors(up, t).premultiply(_r.setFromAxisAngle(bend, -a));
  const local = _e.copy(bend).applyQuaternion(_r.copy(q).invert()), eq = new THREE.Quaternion().setFromUnitVectors(low, up).premultiply(_r.setFromAxisAngle(local, e));
  sh.quaternion.slerp(q, k); el.quaternion.slerp(eq, k);
}

export function createOneEye(root, mats, solid) {
  let scene = root; while (scene.parent) scene = scene.parent;
  const light = searchlight(scene);
  // 傳令所被鋼板封死：斜撐、橫樑、警示條
  const plate = new THREE.Group(); plate.name = '獨眼・封鎖鐵門'; root.add(plate); plate.position.set(GATE.x, 0, -51.86); plate.visible = false;
  const bar = solid.add({ x0: -64.1, x1: -61.9, y0: 0, y1: 2.6, z0: -52, z1: -51.72, mat: 'metal', dead: true });
  function dressGate() {
    if (plate.children.length) return;
    const b = new Builder(mats, solid);
    b.deco('corr', -1.06, 1.06, 0, 2.52, -.06, .02);
    for (const y of [.42, 1.3, 2.18]) { b.deco('metal', -1.16, 1.16, y - .09, y + .09, .02, .14); for (const x of [-1.05, -.35, .35, 1.05]) b.deco('rust', x - .045, x + .045, y - .045, y + .045, .14, .17); }
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(.14, 2.35, .09).rotateZ(s * .72); b.mesh('metal', g, 0, 1.28, .17, 0, { shade: 1 }); g.dispose(); b.deco('metal', s * 1.13 - .07, s * 1.13 + .07, 0, 2.6, -.04, .16); }
    b.deco('hazard', -1.06, 1.06, .02, .24, .02, .05); b.deco('hazard', -1.06, 1.06, 2.34, 2.5, .02, .05);
    b.deco('lamp', -.16, .16, 2.62, 2.7, 0, .12, { tint: [2.4, .2, .06] });
    for (const m of b.build(plate)) m.castShadow = false;
  }

  let live = false, zone = 'off', G = null, t = 0, mode = 'walk', clock = 0, cool = 0, kneel = 0, heat = 0, power = 0, flick = 0;
  let seenT = 0, hideT = 0, hp = 0, immune = 0, armK = 0, side = 'L', quakeT = 0, spot = 1, gate = false, dropped = false, leap = null, tunnel = 0, inside = 0, punches = 0, dents = 0;
  const vel = V(), goal = V(), look = V(), aim = V(), hold = V(), eye = V(), fist = V(), last = V(), tip = V();
  const H = () => G.hound, base = () => H().root.position;

  const quiet = () => { light.off(); if (G?.hound) { G.hound.root.visible = false; if (G.hound.eye) G.hound.eye.visible = true; } };
  function reset(g, chapter, done) {
    if (live) quiet();
    G = g; live = chapter === 1 && !!g?.hound; plate.visible = false; bar.dead = true; gate = true; if (!live) return;   // 沒有機體可用時門就不關，不會卡關
    const s = g.journeyState; gate = !!s.gateDown || done.has('C');
    dressGate(); plate.visible = !gate; bar.dead = gate;
    zone = 'off'; mode = 'wait'; t = clock = 0; cool = 2.4; kneel = heat = power = armK = seenT = hideT = immune = tunnel = inside = punches = dents = 0; plate.rotation.set(0, 0, 0); plate.position.y = 0; hp = 90; leap = null; quakeT = 2;
    dropped = done.has('A') || g.player.pos.y > 2; spot = 1; vel.setScalar(0); last.copy(g.player.pos); look.copy(g.player.pos);
    G.hound.root.visible = false; if (done.has('C2')) mode = 'gone';
  }
  // 掉灰、天花板砸下來、燈閃：獨眼踩過頭頂
  function quake(k, ahead = 3) {
    const p = G.player.pos, a = Math.atan2(G.player.vel.x, G.player.vel.z) + rr(-.7, .7), x = p.x + Math.sin(a) * ahead, z = p.z + Math.cos(a) * ahead;
    G.shake(.55 * k); G.audio.enemyStep(_a.set(p.x, p.y + 6, p.z), 1.3 * k); G.audio.debris?.(_a);
    const top = G.solid.ceilAt(x, z, p.y + 1.2); if (top < p.y + 6.5) { G.destruct.collapse?.blast(V(x, p.y + 1, z), .75 * k); G.fx.puff(V(x, top - .3, z), [.5, .47, .42], 2.6); }
    for (let i = 0; i < 5; i++) { const q = V(p.x + rr(-4, 4), p.y + 2.8, p.z + rr(-4, 4)); if (G.solid.ceilAt(q.x, q.z, p.y + 1) > q.y) G.fx.puff(q, [.46, .43, .38], 1.4); }
    flick = .5;
  }
  function boom(p, s) {
    G.destruct.explode(p, s); G.shake(clamp(1.1 - p.distanceTo(G.player.pos) / 26, .12, 1));
    if (!gate && Math.hypot(p.x - GATE.x, p.z - GATE.z) < GATE.reach && p.y < 4.5) { if (++dents >= GATE.hits) openGate(); else bend(); }
  }
  function bend() {
    plate.rotation.set(-.16, .07, .05); plate.position.y = -.05; const c = V(GATE.x, 1.4, GATE.z); G.audio.impact(c, 'metal'); G.fx.spray(c, V(0, 1, .6), 26, [5, 2, .6]); G.hud.note('凹了，再一砲', '#ffb347');
  }
  function openGate() {
    gate = G.journeyState.gateDown = true; plate.visible = false; bar.dead = true;
    const c = V(GATE.x, 1.3, GATE.z);
    for (let i = 0; i < 26; i++) G.destruct.debris.spawn(V(c.x + rr(-1, 1), rr(.2, 2.4), c.z), V(rr(-2.5, 2.5), rr(1, 5), rr(-6, -1)), i % 3 ? 'metal' : 'dark', rr(.4, 1.1), 14);
    G.fx.explode(c, .8); G.audio.collapse?.(c, .6, 1.1); G.hud.say('零號', '謝了，大個子。', 2.4, true);
  }
  const arrive = (x, z, from = 34) => { leap = { a: V(x, from, z), b: V(x, 0, z), t: 0, d: .78, h: 0 }; H().root.visible = true; };
  function jump(to) { leap = { a: base().clone(), b: to.clone(), t: 0, d: 2.1, h: 24 }; mode = 'walk'; heat = 0; G.audio.enemyBoost?.('one-eye', base(), 1); }
  function land() {
    const p = base(); leap = null; G.audio.enemyBoost?.('one-eye', p, 0); H().impact(1.2); G.audio.explosion(p, .8); G.audio.enemyStep(p, 1.8);
    G.shake(clamp(1.5 - p.distanceTo(G.player.pos) / 40, .25, 1.2));
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; G.fx.puff(V(p.x + Math.cos(a) * 2.6, .4, p.z + Math.sin(a) * 2.6), [.5, .46, .4], 3.2); }
    trample(p, 4.2); if (p.x < -88) shatter(p.z, 7);
  }
  // 沿著巷子那排窗：靠近它的玻璃全部震碎
  function shatter(z, r) {
    for (const o of G.destruct.surfaces) { if (!o.alive || o.surface.kind !== 'glass') continue; const b = o.surface.bounds; if (b.x0 < -95.4 || b.x1 > -95 || Math.abs((b.z0 + b.z1) / 2 - z) > r) continue; G.destruct.hit(o, 100, o.pos.clone(), V(-1, 0, 0)); }
  }
  function trample(p, r) {
    for (const e of G.enemies) if (!e.dead && e.type !== 'drone' && Math.abs(e.pos.y - p.y) < 2 && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < r) e.damage(900, _d.subVectors(e.pos, p).setY(.3).normalize().clone(), 'blast', p);
    for (const o of G.destruct.objs) { if (!o.alive || o.kind === 'surface' || o.kind === 'bagwall' || o.pos.y > 2) continue; if (Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < r * .8) G.destruct.hit(o, 900, o.pos.clone(), _d.subVectors(o.pos, p).setY(.4).normalize().clone()); }
    const d = Math.hypot(G.player.pos.x - p.x, G.player.pos.z - p.z); if (G.player.pos.y < 2.5 && d < r) G.hurtPlayer(45 * (1 - d / r) + 12, p);
  }
  function smashAt(p) {
    if (p.x > -99.2 && p.x < -94 && p.z < -61 && p.z > -92) {
      const upstairs = p.y > 3.4; shatter(p.z, 3.4);
      G.destruct.smash(V(-95.17, p.y, p.z), V(-1, 0, 0), 2.1, upstairs ? 3.4 : 3, upstairs ? (p.y > 7 ? 5 : 4.35) : .5);
      for (let i = 0; i < 12; i++) G.destruct.debris.spawn(V(-95.4, p.y + rr(-.6, 1.4), p.z + rr(-1.6, 1.6)), V(rr(-9, -3), rr(.5, 4), rr(-3, 3)), 'brick', rr(.4, 1.1), 12);
    }
    const f = G.solid.floorAt(p.x, p.z, p.y + .8); if (p.y - f < 1.6 && f > 1) G.destruct.collapse?.scar(V(p.x, f, p.z), V(0, 1, 0), 1.1);
    for (let i = 0; i < 6; i++) G.fx.puff(V(p.x + rr(-1.2, 1.2), p.y + rr(-.4, 1), p.z + rr(-1.2, 1.2)), [.55, .5, .43], 2.4);
    G.destruct.collapse?.blast(V(p.x, p.y + .3, p.z), .8);
    G.audio.collapse?.(p, .55, .9); G.audio.impact(p, 'metal'); G.shake(1);
    const d = G.player.pos.distanceTo(_a.copy(p).setY(p.y - .9)); if (d < 2.4) { G.hurtPlayer(42 * (1 - d / 3.4), p); G.player.vel.x -= 5; }
  }
  function punch() { mode = 'punch'; clock = 0; side = G.player.pos.z > base().z ? 'L' : 'R'; punches++; G.audio.groan?.(base(), 1); hold.copy(G.player.pos).setY(G.player.pos.y + .9); }
  function lock(at = G.playerEye) { mode = 'lock'; clock = 0; aim.copy(at); G.audio.sniperGlint?.(eye); }

  // 射線打到機身：眼睛另外算
  function hitTest(o, d, far) {
    if (!live || !H().root.visible || leap) return null;
    let best = null; const ball = (c, r, isEye) => { _a.subVectors(c, o); const b = _a.dot(d), q = _a.lengthSq() - b * b; if (b < 0 || q > r * r) return; const s = b - Math.sqrt(r * r - q); if (s < far) { far = Math.max(.1, s); best = { t: far, eye: isEye }; } };
    const B = H().bones, at = n => B[n].getWorldPosition(_b);
    ball(_c.copy(at('torso')).setY(_b.y + 2.4), 2.5); ball(at('pelvis'), 1.7); ball(at('head'), 1.5);
    for (const n of ['shoulderL', 'shoulderR']) ball(at(n), 1.4); for (const n of ['kneeL', 'kneeR', 'handL', 'handR', 'elbowL', 'elbowR', 'ankleL', 'ankleR']) ball(at(n), 1);
    if (mode !== 'blind') { const f = far; far += 2.2; const old = best; best = null; ball(eye, .95, true); if (!best) { far = f; best = old; } }
    return best;
  }
  function shot(hit, end, d, dmg) {
    G.fx.impact(end, d.clone().negate(), 'metal', hit.eye ? [5, 1.2, .4] : [2.6, 2.4, 2], hit.eye ? 1.7 : 1); G.audio.hit(end, 'metal');
    if (!hit.eye || immune > 0) return false;
    if ((hp -= dmg) > 0) return true;
    mode = 'blind'; clock = 0; immune = BLIND + 6; hp = 90; armK = 0; H().eye && (H().eye.visible = false);
    G.fx.explode(eye, .5); G.audio.explosion(eye, .4); G.audio.groan?.(eye, 1); G.hud.note('打瞎了，快跑', '#ffb347'); return true;
  }

  function steer(dt) {
    const p = G.player.pos, h = base();
    if (leap) {
      leap.t += dt; const k = Math.min(1, leap.t / leap.d); _a.copy(h);
      h.lerpVectors(leap.a, leap.b, leap.h ? k * k * (3 - 2 * k) : k); h.y = leap.h ? leap.h * 4 * k * (1 - k) : leap.a.y * (1 - k * k);
      vel.subVectors(h, _a).divideScalar(Math.max(.001, dt)); if (k === 1) { h.copy(leap.b); vel.setScalar(0); land(); } return;
    }
    const alley = h.x < -89 && h.z < -61, wantPlaza = ['garage', 'plaza', 'post'].includes(zone);
    if (alley && wantPlaza) { jump(V(-79, 0, -44)); return; }
    if (alley) goal.set(LANE, 0, zone === 'alley' || zone === 'diner' && p.x > -108 ? NORTH + 1 : clamp(p.z, NORTH, SOUTH));
    else if (zone === 'garage') goal.set(-78, 0, -46);
    else if (zone === 'post') goal.set(-71, 0, -43);
    else { let best = 1e9; for (const w of PLAZA) { const d = w.distanceTo(p), s = Math.abs(d - 18) * 2 + (d < 11 ? 60 : 0) + w.distanceTo(h) * .5; if (s < best) { best = s; goal.copy(w); } } }
    _b.subVectors(goal, h).setY(0); const d = _b.length(), hold2 = mode === 'punch' || mode === 'lock' || mode === 'blind';
    const sp = hold2 || d < .5 ? 0 : Math.min(7.5, d * 1.6); _b.normalize().multiplyScalar(sp);
    vel.lerp(_b, 1 - Math.exp(-4 * dt)); h.addScaledVector(vel, dt); h.y = 0;
  }

  function pose(dt) {
    const h = H(), p = G.player.pos, at = h.root.position;
    const near = !leap && ['shop', 'home', 'roof'].includes(zone) && Math.abs(at.z - p.z) < 5 && vel.length() < 2.4 && at.x < -89, want = near && zone !== 'roof' || mode === 'blind' ? 1 : near ? .42 : zone === 'garage' && G.journeyState.controls?.garage && !leap ? .8 : 0;
    kneel += (want - kneel) * (1 - Math.exp(-4.5 * dt));
    const yaw = Math.atan2(p.x - at.x, p.z - at.z);
    h.animate(dt, { vel, grounded: !leap, boost: leap ? .8 : 0, torsoYaw: yaw, pitch: -.35, thrust: leap ? 1 : 0, aim: null, lookAt: mode === 'blind' ? null : look, lean: .1 + .26 * kneel, plant: kneel > .15 ? kneel * .45 : 0, stagger: mode === 'blind' ? Math.max(0, 1.6 - clock) : 0 });
    if (armK > .002 && !leap) reach(h, side, fist, armK);
    if (h.footfall && !leap) {
      h.bones[h.footfall > 0 ? 'ankleR' : 'ankleL'].getWorldPosition(tip); tip.y = 0; G.audio.enemyStep(tip, 1.35); G.fx.puff(tip, [.46, .43, .38], 3); trample(tip, 2.3);
      G.shake(clamp(1 - tip.distanceTo(p) / 55, 0, 1) * .55); if (tip.distanceTo(p) < 22 && Math.random() < .5) flick = Math.max(flick, .18);
    }
    h.root.updateMatrixWorld(true); (h.eye || h.bones.head).getWorldPosition(eye);
  }

  function update(dt, g, done) {
    if (!live) return; G = g; t += dt; immune = Math.max(0, immune - dt); flick = Math.max(0, flick - dt); cool -= dt;
    const p = G.player.pos, h = H(), was = zone; zone = zoneOf(p, done);
    if (zone !== was) { cool = Math.max(cool, zone === 'plaza' ? 2.2 : .8); seenT = 0; }
    if (!dropped) { if (t > .55) { dropped = true; arrive(LANE, -85); } else return; }
    if (zone !== 'under') { inside = 0; if (mode === 'gone') mode = 'wait'; }   // 下去地下又跑回街上：牠也回來，鐵門才有人開
    if (mode === 'wait') { mode = 'walk'; if (!h.root.visible) { if (zone === 'under') mode = 'gone'; else arrive(...(['garage', 'plaza', 'post'].includes(zone) ? [-79, -40] : [LANE, clamp(p.z, NORTH, SOUTH)])); } }
    if (zone === 'under') {
      if (mode !== 'gone' && (inside += dt) > .4) { mode = 'gone'; quiet(); }
      const rail = G.journeyState.train;
      if (rail && !rail.docked && rail.speed > 4) { if ((tunnel -= dt) < 0) { tunnel = 1.5; const c = V(rail.x - 15, -3.6, -101); G.fx.explode(c, 1.5); G.audio.explosion(c, .7); G.audio.collapse?.(c, .5, 1); G.shake(.45); } }
      else if (!done.has('C3') && p.y < -3 && p.x < -40 && !G.player.dead && (quakeT -= dt) < 0) { quakeT = rr(6, 9); quake(.7, 4); }
      return;
    }
    steer(dt); if (G.player.dead && mode !== 'blind') { mode = 'walk'; cool = 2; }
    clock += dt;
    const sees = !leap && G.solid.sees(eye, G.playerEye), indoor = zone === 'home' || zone === 'roof' || zone === 'shop';
    if (sees || indoor) { last.copy(G.playerEye); seenT += dt; hideT = 0; } else { seenT = Math.max(0, seenT - dt * 2); hideT += dt; }
    let warm = 0, fistK = 0; const knock = zone === 'plaza' && !gate && Math.hypot(p.x - GATE.x, p.z - GATE.z) < GATE.reach - .6;   // 人站在鐵門前：看不看得到都朝那裡轟
    if (mode === 'punch') {
      if (clock < PUNCH * .62) hold.lerp(_a.copy(G.player.pos).setY(p.y + .9), 1 - Math.exp(-9 * dt)); hold.x = Math.max(hold.x, -98.2);
      warm = 1; look.lerp(hold, 1 - Math.exp(-10 * dt));
      if (clock < PUNCH) { fist.set(base().x - .5, hold.y + 5.2, hold.z + (side === 'L' ? 2.4 : -2.4)); fistK = .85; }
      else { fist.copy(hold); fistK = 1; if (clock - dt < PUNCH) smashAt(hold); if (clock > PUNCH + .7) { mode = 'walk'; cool = rr(1.5, 2.2); } }
    } else if (mode === 'lock') {
      warm = Math.min(1, clock * 2.6); if (clock < LOCK * .66) aim.lerp(_a.copy(sees || indoor || knock ? G.playerEye : last).setY((sees || indoor || knock ? p.y : last.y - 1.4) + .5), 1 - Math.exp(-7 * dt)); look.copy(aim);
      if (clock > LOCK) {
        _a.subVectors(aim, eye); const far = _a.length() + 2; _a.normalize(); const hit = G.solid.ray(eye, _a, far); let end = hit ? eye.clone().addScaledVector(_a, Math.max(.5, hit.t - .25)) : aim.clone(); if (knock && Math.hypot(end.x - GATE.x, end.z - GATE.z) >= GATE.reach) end = aim.clone();
        G.fx.beam(eye, end); for (const w of [.05, .11]) G.fx.beams.push({ a: eye.clone(), b: end.clone(), t: 0, life: .26, w, c: [6, 1.1, .22] });
        G.fx.flash(eye, new THREE.Color(1, .4, .2), 150, 18, .18); G.audio.enemyBeam?.(eye); boom(end, .95); mode = 'walk'; cool = zone === 'plaza' ? rr(1.9, 2.6) : rr(1.7, 2.3); seenT = 0;
      }
    } else if (mode === 'blind') { if (clock > BLIND) { mode = 'walk'; cool = 1; if (h.eye) h.eye.visible = true; } }
    else {
      // 找人：光在最後看到的位置附近掃
      const w = sees || indoor ? .7 : 3.4; look.lerp(_a.set(last.x + Math.sin(t * 1.3) * w, last.y - .4, last.z + Math.cos(t * .9) * w), 1 - Math.exp(-3.2 * dt));
      if (cool < 0 && !leap && !G.player.dead) {
        const close = Math.abs(base().z - p.z) < 5;
        if (zone === 'shop' && close && punches === 0 && t > 2.6) { punch(); hold.set(-97.6, 1.7, -85.6); }
        else if (zone === 'home' && p.x > -103.5 && close) punch();
        else if (zone === 'roof') { if (p.x > -99.5 && close) punch(); else lock(); }
        else if (zone === 'diner' || zone === 'garage' || zone === 'post') { quake(zone === 'garage' ? .85 : 1); cool = rr(2.3, 3.4); }
        else if (zone === 'alley') lock();
        else if (zone === 'plaza') { if (seenT > .45 || knock) lock(); else if (hideT > 5) { lock(last); hideT = 0; } }
      }
    }
    armK += (fistK - armK) * (1 - Math.exp(-(mode === 'punch' && clock >= PUNCH ? 38 : 7) * dt));
    heat += (warm - heat) * (1 - Math.exp(-9 * dt)); power += ((mode === 'blind' ? 0 : 1) - power) * (1 - Math.exp(-6 * dt));
    if (kneel > .5 && zone === 'home' && p.y > 3) shatter(base().z, 5);
    pose(dt);
    _a.subVectors(look, eye); const L = _a.length(); _a.divideScalar(L || 1); const block = G.solid.ray(eye, _a, L + 6);
    light.draw(eye, look, Math.max(1.5, block ? block.t : L + 1), heat, power, G.camera);
  }
  return { light, reset, update, hitTest, shot, hide() { live = false; plate.visible = false; bar.dead = true; quiet(); }, get flicker() { return flick; }, get broken() { return gate; }, get mode() { return mode; }, get zone() { return zone; }, get eye() { return eye; }, get kneel() { return kneel; }, openGate };
}
