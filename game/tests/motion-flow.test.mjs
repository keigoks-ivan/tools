import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createHeroMovement, createMotionBlend } from '../3d-next/motion-flow.js';
import { createGreatswordClips, createArcherClips, createDualBladeClips } from '../3d-next/hero-motion.js';
import { HEROES } from '../3d-next/heroes.js';
import { prepareRiggedOni, createRiggedOni } from '../3d-next/oni.js';

async function loadRig(path) {
  globalThis.ProgressEvent = class { constructor(type, init) { Object.assign(this, init); } };
  const bytes = await readFile(new URL('../assets/' + path, import.meta.url));
  const size = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20,20+size));
  json.materials = json.materials.map(() => ({})); json.images = []; json.textures = [];
  json.buffers[0].uri = 'data:application/octet-stream;base64,' + bytes.subarray(28+size).toString('base64');
  return new GLTFLoader().parseAsync(JSON.stringify(json), '');
}

test('interrupted fades and consecutive takes share tracks without flashing bind pose or losing time', () => {
  const rig = new T.Group(), mixer = new T.AnimationMixer(rig), blend = createMotionBlend(T, mixer);
  const [a,b,c] = [1,2,3].map(n => mixer.clipAction(new T.AnimationClip(String(n), 1,
    [new T.NumberKeyframeTrack('.position[x]', [0,1], [n,n+1])])));
  blend.begin(a, .1); blend.update(.1);
  assert.equal(rig.position.x, 1.1);
  blend.begin(b, .1); blend.update(.04);
  const interrupted = rig.position.x;
  blend.begin(c, .1); blend.update(0);
  assert.ok(Math.abs(rig.position.x - interrupted) < 1e-6);
  blend.update(.12);
  assert.equal(mixer.stats.actions.inUse, 1);
  const second = blend.begin(c, .08);
  assert.notEqual(second, c);
  assert.equal(second.getClip().tracks, c.getClip().tracks);
  blend.update(0);
  assert.ok(Math.abs(rig.position.x - 3.12) < 1e-6);
  blend.update(.10);
  assert.equal(second.time, .10);
  for (let i = 0; i < 60; i++) { blend.begin(c, .08); blend.update(.02); }
  blend.update(.1);
  assert.equal(mixer.stats.actions.total, 4);
  assert.equal(mixer.stats.actions.inUse, 1);
});

test('every hero runs forward, banks, brakes and returns to the captured strike before contact', async () => {
  const { scene, animations } = await loadRig('heroes/swordswoman-v4.glb');
  const clips = [...animations, ...createGreatswordClips(T,scene), ...createArcherClips(T,scene), ...createDualBladeClips(T,scene)];
  const point = new T.Vector3();
  for (const profile of Object.values(HEROES)) {
    const root = new T.Group(), rig = clone(scene);
    root.add(rig);
    const mixer = new T.AnimationMixer(rig), blend = createMotionBlend(T,mixer);
    const move = createHeroMovement(T, root, rig, blend);
    const action = name => mixer.clipAction(clips.find(clip => clip.name === name));
    const prefix = ['azure','jade'].includes(profile.id) ? profile.id : '';
    const run = action(prefix ? prefix+'Run' : 'run'), idle = action(prefix ? prefix+'Idle' : 'idle');
    const h = { action: 'idle', height: 0 }, dt = 1/120;
    const hips = rig.getObjectByName('J_Bip_C_Hips'), spine = rig.getObjectByName('J_Bip_C_Spine');
    const left = rig.getObjectByName('J_Bip_L_Foot'), right = rig.getObjectByName('J_Bip_R_Foot');
    // Battle strips forward travel from the original GLB before playing it.
    const track = run.getClip().tracks.find(t => t.name.endsWith('Hips.position'));
    if (prefix) assert.ok(Math.abs(track.values[2] - track.values.at(-1)) < .001);
    for (let i = 3; i < track.values.length; i += 3) {
      track.values[i] = track.values[0]; track.values[i+2] = track.values[2];
    }
    blend.begin(idle, .18, true); move(h, 0, 0, idle, profile, true);
    h.action = 'run';
    blend.begin(run, .115, true);
    let previousZ, samples = 0, drift = 0;
    for (let i = 0; i < 240; i++) {
      root.position.z += dt * 3.92 * profile.speed;
      move(h, 0, dt, run, profile);
      left.getWorldPosition(point);
      if (i > 30 && point.y < .13 && previousZ !== undefined) {
        drift += Math.abs(point.z - previousZ); samples++;
      }
      previousZ = point.y < .13 ? point.z : undefined;
      assert.ok(Math.min(point.y, right.getWorldPosition(point).y) > .09);
    }
    assert.ok(samples > 10 && drift / samples < .008, profile.id + ' planted foot drift ' + drift / samples);
    move(h, Math.PI, dt, run, profile);
    assert.ok(root.rotation.y > 0 && root.rotation.y < .3, 'reversal snapped');
    for (let i = 0; i < 26; i++) move(h, Math.PI, dt, run, profile);
    assert.equal(root.rotation.y, Math.PI);
    h.action = 'idle';
    blend.begin(idle, .18, true);
    for (let i = 0; i < 11; i++) move(h, Math.PI, dt, idle, profile);
    const stopping = spine.quaternion.clone(), position = hips.position.clone();
    for (let i = 0; i < 15; i++) move(h, Math.PI, 0, idle, profile);
    assert.ok(stopping.clone().normalize().angleTo(spine.quaternion.clone().normalize()) < .001 && position.distanceTo(hips.position) < .0001, 'hitstop drift');
    for (let i = 0; i < 50; i++) move(h, Math.PI, dt, idle, profile);
    assert.ok(stopping.angleTo(spine.quaternion) > .06, profile.id + ' no braking pose');
    const first = profile.chain[0], strike = action(first.clip || 'combo1'), hit = first.hits[0];
    h.action = 'attack';
    blend.begin(strike, profile.id === 'azure' ? .14 : .08).setEffectiveTimeScale(strike.getClip().duration / first.duration);
    for (let i = 0; i < 15; i++) move(h, 0, hit/15, strike, profile);
    assert.equal(root.rotation.y, 0);
    assert.equal(strike.getEffectiveWeight(), 1);
    const raw = strike.getClip().tracks.find(t => t.name === spine.name+'.quaternion').createInterpolant().evaluate(strike.time);
    assert.ok(spine.quaternion.clone().normalize().angleTo(new T.Quaternion().fromArray(raw).normalize()) < .002, 'capture altered at hit');
  }
});

test('oni land on their back at both launch speeds, recover and keep the floor pose on death', async () => {
  const shared = prepareRiggedOni(T, await loadRig('enemies/oni-v2.glb'));
  for (const speed of [6,7.5]) {
    const actor = createRiggedOni(T,shared,'grunt',clone), dt = 1/60;
    const head = actor.root.getObjectByName('mixamorigHead'), point = new T.Vector3();
    const y = () => head.getWorldPosition(point).y;
    actor.onSpawn(); actor.update('chase', 0, dt);
    actor.onHit(speed === 6 ? 'heavy' : 'special');
    const air = { y: 0, vy: speed };
    do {
      actor.root.position.y = air.y;
      actor.update('hurt', 0, dt, null, air);
      assert.ok(!actor.grounded());
      air.vy -= 22 * dt; air.y += air.vy * dt;
    } while (air.y > 0);
    actor.root.position.y = 0;
    actor.update('hurt', 0, dt, null, { y: 0, vy: 1.5 });
    assert.ok(actor.grounded() && y() < .55, 'missed actual impact');
    if (speed === 6) {
      for (let i = 0; i < 96; i++) actor.update('chase', 0, dt);
      assert.ok(!actor.grounded() && y() > 1);
    } else {
      actor.onKill();
      for (let i = 0; i < 120; i++) {
        actor.update('dead', 0, dt);
        assert.ok(y() < .55, 'corpse stood back up');
      }
      assert.ok(actor.finished());
    }
    actor.dispose();
  }
  shared.dispose();
});
