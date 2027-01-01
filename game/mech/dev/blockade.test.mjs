// 第二章封鎖線：戰車瞄準→開砲、引擎弱點、直升機墜毀、無人機上鎖條件
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TANK, HELI, rayBox } from '../zero/armor.mjs';
import { TANKS, VAN, STACKS, CRASH, GATE, droneLocked } from '../zero/blockade.mjs';
import { ENCOUNTERS } from '../zero/script.js';

const E = (id) => ENCOUNTERS.find((e) => e.id === id);
test('第一章沒有無人機，第二章搶到之後才有，續作一直有', () => {
  const none = new Set();
  assert(droneLocked(false, 1, { drone: true }, none)); assert(droneLocked(false, 2, {}, none));
  assert(!droneLocked(false, 2, { drone: true }, none)); assert(!droneLocked(false, 2, {}, new Set(['D0'])));
  assert(!droneLocked(false, 3, {}, none)); assert(!droneLocked(true, 1, {}, none));
});
test('六段依序接上：無人機、戰車、直升機、車隊、北門、商店街', () => {
  assert.deepEqual(ENCOUNTERS.filter((e) => e.ch === 2).map((e) => e.id), ['S0', 'S1', 'S2', 'D0', 'D', 'D1', 'D1B', 'D2', 'D3']);
  assert.deepEqual(['D1', 'D1B', 'D2', 'D3'].map((id) => E(id).after), ['D', 'D1', 'D1B', 'D2']);
  const G = { map: { journey: { blockade: { tanksDown: (g) => g.t, heliDown: (g) => g.h } } }, journeyState: {}, t: false, h: false };
  const tank = E('D').operation.steps(G)[0], heli = E('D1').operation.steps(G)[0];
  assert(!tank.auto(G)); assert(!heli.auto(G)); G.t = G.h = true; assert(tank.auto(G)); assert(heli.auto(G));
});
test('操控無人機的位置：兩台戰車都打不到，但走得進去', () => {
  const [sx, sz] = VAN.stand, eye = 1.1, d = new THREE.Vector3(), o = new THREE.Vector3();
  const walls = [...STACKS.map(([x0, x1, z0, z1, h]) => ({ x0, x1, y0: 0, y1: h, z0, z1 })), { x0: VAN.x - 3.05, x1: VAN.x + 3.05, y0: 0, y1: 2.65, z0: VAN.z - 1, z1: VAN.z + 1 }];
  for (const k of TANKS) {
    o.set(k.x, 2.1, k.z); d.set(sx, eye, sz).sub(o); const L = d.length(); d.divideScalar(L);
    let hit = false; for (let t = 0; t < L; t += .05) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (walls.some((w) => x > w.x0 && x < w.x1 && y < w.y1 && z > w.z0 && z < w.z1)) { hit = true; break; } }
    assert(hit, k.key);
  }
  for (const w of walls) assert(Math.hypot(Math.max(0, w.x0 - sx, sx - w.x1), Math.max(0, w.z0 - sz, sz - w.z1)) > .3);
});
test('直升機掉在北門前面，不會壓住門口的路；瞄準的時間夠人躲開', () => {
  assert(Math.hypot(CRASH.x - GATE.x, CRASH.z - GATE.z) < 8 && Math.abs(CRASH.x - GATE.x) > 2);
  assert(TANK.lock >= 1.5 && HELI.lock >= 1.2 && TANK.reload > TANK.lock); assert(TANK.rear > 1);
});
test('方盒的命中距離', () => {
  const c = new THREE.Vector3(0, 0, 0), b = [-1, 1, 0, 2, -3, 3], o = (x, y, z) => new THREE.Vector3(x, y, z);
  assert(Math.abs(rayBox(o(-6, 1, 0), o(1, 0, 0), c, 0, b, 50) - 5) < 1e-6);
  assert(Math.abs(rayBox(o(-6, 1, 0), o(1, 0, 0), c, Math.PI / 2, b, 50) - 3) < 1e-6);
  assert(rayBox(o(-6, 3, 0), o(1, 0, 0), c, 0, b, 50) < 0); assert(rayBox(o(-6, 1, 0), o(1, 0, 0), c, 0, b, 4) < 0);
});
