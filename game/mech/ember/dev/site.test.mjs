import test from 'node:test';
import assert from 'node:assert/strict';
import { legIK, footPath, RIG } from '../hauler.mjs';
import { towerBays, TOWER, HOLD, balance, swing, WRECKER, WAVES, GATES, BREAKER, SITE, PINNED, WALLS, RUN, MECH, EXIT, WALL_Z } from '../site-plan.mjs';
import { LINES, CHAPTERS } from '../script.mjs';
test('兩節腿踩得到要去的位置', () => {
  for (const z of [-1.4, -.5, 0, .7, 1.4]) for (const y of [-3.6, -3.2, -2.6]) { const [a, b] = legIK(z, y); const fz = -Math.sin(a) * RIG.thigh - Math.sin(a + b) * RIG.shin, fy = -Math.cos(a) * RIG.thigh - Math.cos(a + b) * RIG.shin; assert.ok(Math.abs(fz - z) < .02 && Math.abs(fy - y) < .02, `${z},${y} → ${fz.toFixed(2)},${fy.toFixed(2)}`); }
});
test('腳的路線首尾相接，著地時貼地', () => {
  const a = footPath(0, 1), b = footPath(.99999, 1); assert.ok(Math.abs(a[0] - b[0]) < .01 && Math.abs(a[1] - b[1]) < .01);
  for (let u = 0; u < 1; u += .02) { const [, y] = footPath(u, 1); assert.ok(y >= 0 && y <= 1.0001); if (u < .6) assert.equal(y, 0); }
});
test('撐住出口：扶得正，不管就會歪掉', () => {
  const play = (f) => { const s = { x: 0, v: 0 }; for (let t = 0; t < 14; t += 1 / 60) if (balance(s, 1 / 60, f(s), t)) return t; return 99; };
  assert.equal(play((s) => -Math.sign(s.x + s.v * .5)), 99); assert.ok(play(() => 0) < 12, '放著不管會倒');
  let held = 0; assert.equal(play((s) => (held = Math.abs(s.x) > .25 ? -Math.sign(s.x) : Math.abs(s.x) < .08 ? 0 : held)), 99, '反應慢的人也撐得住');
});
test('鐵球不會鑽進地底，最後打到目標', () => {
  const top = { x: 10, y: 20, z: 30 }, from = { x: 30, y: 10, z: 34 }, to = { x: 0, y: 4.6, z: 28 };
  for (let k = 0; k <= 1; k += .05) assert.ok(swing(top, from, to, k).y > 1.6); const e = swing(top, from, to, 1); assert.ok(Math.hypot(e.x - to.x, e.y - to.y, e.z - to.z) < .3);
});
test('大樓每一塊都有位置，出口挑高看得到人', () => { const L = towerBays(); assert.ok(L.length > 55 && L.length < 81); assert.ok(!L.some((o) => !o.f && !o.i)); assert.equal(new Set(L.map((o) => [o.f, o.i, o.j].join())).size, L.length); assert.ok(HOLD.at[2] < TOWER.z - TOWER.bay * 1.5); });
test('敵人與東西都在工地裡，機甲跑得贏塵牆', () => {
  for (const g of GATES) assert.ok(Math.abs(g[0]) < SITE.x); assert.ok(WAVES.flat().length <= 12); assert.ok(BREAKER.dmg * 3 < 200 && WRECKER.dmg < 60);
  for (const p of PINNED) assert.ok(Math.abs(p.slab[1]) < SITE.x && p.slab[2] > WALL_Z); assert.ok(WALLS[0] < -39 && WALLS.at(-1) > 39); assert.ok(MECH.run > RUN.speed); assert.ok(EXIT[0][1] > WALL_Z && EXIT.at(-1)[1] < WALL_Z);
});
test('第二章開放，對白最多六句而且很短', () => { assert.ok(CHAPTERS.find((c) => c.n === 2).ready); const k = ['site', 'cab', 'hold', 'wreck', 'run', 'officer']; for (const q of k) assert.ok(LINES[q][1].length <= 11, LINES[q][1]); });
