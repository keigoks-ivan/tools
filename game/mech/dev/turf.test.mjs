// 草皮：同一處永遠長一樣、不長在路上與建物裡、換場地與畫質會重種；大樓外牆色固定
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { Turf, COVER, RING, parkAt } from '../turf.mjs?v=1';
import { wallTint } from '../facade-look.mjs?v=1';
import { STAGE_DATA } from '../stages.js';

const world = (boxes = []) => ({ scene: new THREE.Scene(), height: () => 0, nearBoxes: (x, z, r, out = []) => { out.length = 0; for (const b of boxes) if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) out.push(b); return out; } });
const live = (T) => { const a = T.a.array, out = []; for (let i = 0; i < RING * RING * T.stride; i++) if (a[i * 4 + 3] > 0) out.push([a[i * 4], a[i * 4 + 2], a[i * 4 + 3]]); return out; };
const key = (L) => L.map((q) => q.map((v) => v.toFixed(3)).join()).sort().join('|');

test('走遠再回來，長出來的草一模一樣；每幀最多補五格', () => {
  const T = new Turf(world(), null), p = { x: 0, y: 2, z: 0 }; T.enter('valley'); T.update(p);
  const first = live(T); assert.ok(first.length > 3000, String(first.length));
  let planted = 0; const plant = T.plant.bind(T); T.plant = (...a) => { planted++; plant(...a); };
  p.x = 200; T.update(p); assert.equal(planted, 5);
  for (let i = 0; i < 60; i++) T.update(p); p.x = 0; for (let i = 0; i < 60; i++) T.update(p);
  assert.equal(key(live(T)), key(first));
});
test('路面、整地與建物裡不長草，飛高了不畫', () => {
  const box = { x0: 30, x1: 60, z0: -20, z1: 20, top: 9 }, T = new Turf(world([box]), null), mask = { width: 10, height: 10, data: new Uint8ClampedArray(400) };
  for (let i = 0; i < 10; i++) mask.data[(i * 10 + 2) * 4 + 1] = 255;   // 一條南北向的整地
  T.enter('forest', mask, { x0: -100, z0: -100, w: 200, d: 200 }, null, [[0, -300], [0, 300]]); T.update({ x: 0, y: 2, z: 0 });
  const L = live(T); assert.ok(L.length > 2000);
  for (const [x, z] of L) { assert.ok(Math.abs(x) >= 12, `路上 ${x}`); assert.ok(!(x > 30 && x < 60 && z > -20 && z < 20)); assert.ok(!(x > -60 && x < -40 && z > -100 && z < 100)); }
  assert.equal(T.mesh.visible, true); T.update({ x: 0, y: 300, z: 0 }); assert.equal(T.mesh.visible, false);
});
test('畫質：最低不畫、低畫質只有一半，沒有設定的場地不長', () => {
  const T = new Turf(world(), null), p = { x: 0, y: 2, z: 0 }; T.enter('valley'); T.update(p); const full = live(T).length;
  T.setLevel(0); T.update(p); const half = live(T).length; assert.ok(half < full * .62 && half > full * .38, `${half}/${full}`);
  T.setLevel(-1); T.update(p); assert.equal(T.mesh.visible, false);
  T.setLevel(1); T.enter('nowhere'); T.update(p); assert.equal(T.mesh.visible, false);
  assert.equal(T.mesh.geometry.index.count / 3, 6);
});
test('市區只長在草地地塊；十關裡除了第 7 關都有設定', () => {
  let green = 0; for (let x = -700; x < 700; x += 3) for (let z = -700; z < 700; z += 3) { if (!parkAt(x, z, 720, 720)) continue; green++; const c = (v) => Math.abs(v - 120 * Math.floor(v / 120 + .5)); assert.ok(c(x) > 18 && c(z) > 18); }
  assert.ok(green > 500); assert.equal(parkAt(5000, 0, 720, 720), 0);
  for (const s of STAGE_DATA) if (s.battlefield !== 'landing') assert.ok(COVER[s.battlefield], s.battlefield);
});
test('外牆色：同一棟固定、整條街夠多種；新貼圖都在而且不大', () => {
  assert.deepEqual(wallTint(12, 40, 3), wallTint(12, 40, 3));
  assert.ok(new Set(Array.from({ length: 60 }, (_, i) => wallTint(i * 21, i * 13, 3).map((v) => (v / wallTint(i * 21, i * 13, 3)[1]).toFixed(2)).join())).size >= 7);
  let sum = 0; for (const n of ['ground-meadow-c', 'ground-meadow-n', 'ground-floor-c', 'ground-tufts', 'facade-glass-c', 'facade-office-c', 'facade-mansion-c', 'facade-corridor-c']) sum += fs.statSync(new URL(`../assets/${n}.webp`, import.meta.url)).size;
  assert.ok(sum < 4e6, String(sum));
});
