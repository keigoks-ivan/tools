import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { FX } from '../fx.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(65, 16/9, 1, 3000);
const fx = new FX(scene, camera, { height: () => 0 });
const origin = V(3, 12, -5), end = V(0, 12, -186), forward = V(0, 0, -1);
const BEAM = 3, WAVE = 4;
const lines = k => {
  const result = [];
  for (let i = 0; i < fx.sGeo.instanceCount; i++) {
    const row = fx.sBuf.subarray(i * 12, i * 12 + 12);
    if (row[7] === k) result.push(row.slice());
  }
  return result;
};
function reset(q = 1) {
  fx.clear(); fx.setQuality(q); fx.update(0);
}

test('beam spans the hit in the first frame at both ends of the range and only flashes once', () => {
  for (const [q, dt] of [[0, 1/20], [1, 1/30], [2, 1/60]]) for (const z of [-12, -980]) {
    reset(q);
    const to = V(3, 12, z);
    fx.beam(origin, to, 'player');
    const count = fx.sCount;
    fx.muzzle(origin, forward, 'beam');
    assert.equal(fx.sCount, count);
    fx.update(dt);
    const paths = lines(BEAM);
    assert(paths.some(r => r[2] === z && r[6] === origin.z));
    assert(paths.some(r => r[2] > z && r[2] < origin.z), 'the bright pulse travels along the shot');
    assert(paths.every(r => r[2] >= z && r[6] <= origin.z));
    for (let i = 0; i < 4; i++) fx.update(.1);
    assert.equal(fx.sGeo.instanceCount, 0);
    assert.equal(fx.P.alive.some(Boolean), false);
  }
});

test('enemy muzzle and shot stay orange, player shot stays magenta', () => {
  for (const kind of ['enemy', 'player']) {
    reset();
    fx.beam(origin, end, kind);
    fx.muzzle(origin, forward, 'beam');
    fx.update(1/60);
    const [core] = lines(BEAM);
    assert.equal(core[9] > core[10], kind === 'enemy');
    const [glow] = lines(1);
    assert.equal(glow[9] > glow[10], kind === 'enemy');
  }
});

test('impact wave spreads then dissipates without covering a cockpit hit', () => {
  reset();
  fx.impact(end, forward, 'beam');
  fx.update(.035);
  const [start] = lines(WAVE);
  fx.update(.085);
  const [later] = lines(WAVE);
  assert(later[3] > start[3] && later[10] < start[10]);
  fx.update(.1); fx.update(.08);
  assert.equal(lines(WAVE).length, 0);
  fx.impact(V(0, 0, -2), forward, 'beam');
  fx.update(.04);
  assert.equal(lines(WAVE).length, 0);
  fx.explosion(end, 2);
  fx.update(.04);
  assert.equal(lines(WAVE).length, 1);
});

test('missiles leave team-coloured curved trails without bridging teleports, clear or low quality', () => {
  for (const owner of ['player', 'enemy']) {
    reset(2);
    const m = fx.missile(owner);
    m.pos.copy(origin); m.dir.copy(forward); fx.update(.02);
    m.pos.z -= 8; fx.update(.02);
    m.pos.x += 8; m.dir.set(1, 0, 0); fx.update(.02);
    const curve = lines(BEAM);
    assert.equal(curve.length, 2);
    assert(curve.some(r => r[0] !== r[4]) && curve.some(r => r[2] !== r[6]));
    assert(curve.every(r => (r[10] > r[8]) === (owner === 'player')));
    m.pos.z -= 300; fx.update(.02);
    assert.equal(lines(BEAM).length, 2);
    fx.missileEnd(m);
    for (let j = 0; j < 4; j++) fx.update(.1);
    assert.equal(lines(BEAM).length, 0);
    assert.equal(fx.mMesh.visible, false);
  }
  reset(0);
  const m = fx.missile('player');
  m.pos.copy(origin); fx.update(.02);
  m.pos.z -= 18; fx.update(.02);
  assert.equal(lines(BEAM).length, 0);
  assert(fx.mMesh.visible);
  reset();
  assert(!m.alive && !fx.mMesh.visible && !fx.sMesh.visible);
});

test('salvo, cannon and overlapping explosions stay inside the same fixed buffers and draw batches', () => {
  reset();
  const initial = [fx.sBuf, fx.vBuf, scene.children.length];
  const count = q => {
    reset(q); fx.cannon(origin, forward, end, 1, 1, true); fx.update(1/30);
    return fx.sN;
  };
  assert(count(0) < count(2));
  for (let i = 0; i < 48; i++) {
    fx.missile(i % 2 ? 'player' : 'enemy').pos.copy(origin);
    fx.explosion(end, 2);
    fx.beam(origin, end, 'enemy');
  }
  fx.update(.033);
  assert.equal(fx.sBuf, initial[0]);
  assert.equal(fx.vBuf, initial[1]);
  assert.equal(scene.children.length, initial[2]);
  assert(fx.sGeo.instanceCount * 12 <= fx.sBuf.length);
  assert(fx.vGeo.instanceCount * 16 <= fx.vBuf.length);
  assert(fx.sBuf.every(Number.isFinite) && fx.vBuf.every(Number.isFinite));
  reset();
  assert.equal(fx.sCount + fx.vCount + fx.mN, 0);
});
