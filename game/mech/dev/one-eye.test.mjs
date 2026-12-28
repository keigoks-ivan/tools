// 獨眼：每一段路都要有對應的追法，鐵門擋得住也打得開
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GATE, zoneOf, createOneEye } from '../zero/one-eye.mjs';
import { Solid, SURFACES } from '../zero/kit.js';
import { ENCOUNTERS } from '../zero/script.js';

const at = (x, z, y = 0) => ({ x, y, z }), done = (...ids) => new Set(ids);
test('第一章每一段路，獨眼都知道玩家在哪一區', () => {
  for (const [p, d, want] of [
    [at(-111, -88), done(), 'shop'], [at(-101, -80, 4), done(), 'home'], [at(-106, -76, 8), done(), 'roof'],
    [at(-108.4, -70), done(), 'diner'], [at(-91.5, -76), done(), 'alley'], [at(-78, -70), done('A', 'B'), 'garage'],
    [at(-75, -50), done('A', 'B', 'B2'), 'plaza'], [at(-63, -56), done('A', 'B', 'B2', 'C'), 'post'], [at(-90, -72, -5.6), done('A', 'B', 'B2', 'C', 'C2'), 'under'],
  ]) assert.equal(zoneOf(p, d), want, JSON.stringify(p));
});
test('引它開砲的位置在鐵門的命中範圍內，要兩砲才會開', () => {
  const step = ENCOUNTERS.find(e => e.id === 'C').operation.steps({ journeyState: {} })[0], [x, z] = step.at;
  assert(Math.hypot(x - GATE.x, z - GATE.z) < GATE.reach - 2); assert.equal(GATE.hits, 2); assert.equal(typeof step.auto, 'function');
});
test('第一章對白不超過六句', () => {
  let n = 0; const count = e => { n += (e.lines?.length || 0) + (e.done?.length || 0); for (const s of e.operation?.steps?.({ journeyState: {} }) || []) if (s.say) n++; };
  ENCOUNTERS.filter(e => e.ch === 1).forEach(count); assert(n + 2 <= 6, `${n + 2} 句`);
});

test('跑到地下再回來，獨眼照樣會來把鐵門轟開；中間有東西擋住視線也一樣', () => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), nothing = new Proxy(() => {}, { get: () => () => {} }), scene = new THREE.Scene(), solid = new Solid();
  const mats = Object.fromEntries([...SURFACES, 'lamp', 'hazard', 'void', 'painted'].map(k => [k, new THREE.MeshStandardMaterial({ vertexColors: true })]));
  const hound = { root: new THREE.Group(), bones: {}, animate() {}, impact() {}, eye: new THREE.Object3D() }; hound.eye.position.y = 14; hound.root.add(hound.eye);
  for (const [n, y] of [['torso', 10], ['head', 14], ['ankleL', 1], ['ankleR', 1]]) { const b = hound.bones[n] = new THREE.Object3D(); b.position.y = y; hound.root.add(b); }
  const player = { pos: V(-66, 0, -46), vel: V(), dead: false }, eye = V();
  const G = { hound, player, playerEye: eye, solid, enemies: [], journeyState: {}, camera: new THREE.PerspectiveCamera(), shake() {}, hurtPlayer() {}, hud: { note() {}, say() {} }, audio: nothing,
    fx: { puff() {}, spray() {}, explode() {}, flash() {}, beam() {}, beams: [] }, destruct: { surfaces: [], objs: [], explode() {}, hit() {}, debris: { spawn() {} } } };
  const hunt = createOneEye(scene, mats, solid), at = (x, y, z, sec) => { for (let i = 0; i < sec * 30 && !hunt.broken; i++) { player.pos.set(x, y, z); eye.set(x, y + 1.65, z); hunt.update(1 / 30, G, done('A', 'B', 'B2')); } };
  hunt.reset(G, 1, done('A', 'B', 'B2')); at(-66, 0, -46, 2); at(-57, -5.6, -70, 3); assert.equal(hunt.mode, 'gone'); at(-63, 0, -50.4, 20); assert(hunt.broken, '從地下回來');
  delete G.journeyState.gateDown; solid.add({ x0: -68, x1: -67.6, y0: 0, y1: 12, z0: -56, z1: -34, mat: 'concrete' }); hunt.reset(G, 1, done('A', 'B', 'B2')); at(-63, 0, -50.4, 20); assert(hunt.broken, '被牆擋住');
});
