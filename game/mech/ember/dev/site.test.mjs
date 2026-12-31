import test from 'node:test';
import assert from 'node:assert/strict';
import { legIK, footPath, RIG } from '../hauler.mjs';
import { towerBays, TOWER, LEAVE, MAX, DOZER, RIVAL, fronted, swing, WRECKER, WAVES, GATES, BREAKER, SITE, PINNED, WALLS, RUN, MECH, EXIT, WALL_Z } from '../site-plan.mjs';
import { readFileSync } from 'node:fs';
import { LINES, CHAPTERS } from '../script.mjs';
test('兩節腿踩得到要去的位置', () => {
  for (const z of [-1.4, -.5, 0, .7, 1.4]) for (const y of [-3.6, -3.2, -2.6]) { const [a, b] = legIK(z, y); const fz = -Math.sin(a) * RIG.thigh - Math.sin(a + b) * RIG.shin, fy = -Math.cos(a) * RIG.thigh - Math.cos(a + b) * RIG.shin; assert.ok(Math.abs(fz - z) < .02 && Math.abs(fy - y) < .02, `${z},${y} → ${fz.toFixed(2)},${fy.toFixed(2)}`); }
});
test('腳的路線首尾相接，著地時貼地', () => {
  const a = footPath(0, 1), b = footPath(.99999, 1); assert.ok(Math.abs(a[0] - b[0]) < .01 && Math.abs(a[1] - b[1]) < .01);
  for (let u = 0; u < 1; u += .02) { const [, y] = footPath(u, 1); assert.ok(y >= 0 && y <= 1.0001); if (u < .6) assert.equal(y, 0); }
});
test('從頭打到尾：每一段都有敵人，同時出場的數量有上限', () => {
  for (const k of ['yard', 'dig', 'fight', 'duel', 'exit', 'boss']) { assert.ok(WAVES[k].length, k); for (const w of WAVES[k]) { assert.ok(w.m.length + w.g > 0, k); for (const t of w.m) assert.ok(['hammer', 'thrower', 'dozer', 'mech'].includes(t), t); assert.ok(w.g <= MAX.gang); assert.ok(w.m.filter((t) => t === 'dozer').length <= 2 && w.m.filter((t) => t === 'mech').length <= 1); } }
  const n = Object.values(WAVES).flat().reduce((s, w) => s + w.m.length, 0) + RUN.foes.length; assert.ok(n >= 30, `機器 ${n} 台`); assert.ok(RUN.foes.length <= 6 && RUN.gang.length <= MAX.gang && LEAVE.people > 5);
});
test('大鏟只擋正面，從旁邊和後面打得到', () => {
  const p = { x: 0, z: 0 }; assert.ok(fronted(p, 0, { x: 0, z: 9 }, DOZER.front)); assert.ok(!fronted(p, 0, { x: 9, z: 0 }, DOZER.front) && !fronted(p, 0, { x: 0, z: -9 }, DOZER.front)); assert.ok(fronted(p, Math.PI, { x: .5, z: -9 }, DOZER.front)); assert.ok(RIVAL.weak < RIVAL.hp);
});
test('坐在機甲裡，滑鼠右鍵也要有用', () => { const s = readFileSync(new URL('../ch2.mjs', import.meta.url), 'utf8'); assert.match(s, /ctl\.lift = [^;]*'M2'/); });
test('鐵球不會鑽進地底，最後打到目標', () => {
  const top = { x: 10, y: 20, z: 30 }, from = { x: 30, y: 10, z: 34 }, to = { x: 0, y: 4.6, z: 28 };
  for (let k = 0; k <= 1; k += .05) assert.ok(swing(top, from, to, k).y > 1.6); const e = swing(top, from, to, 1); assert.ok(Math.hypot(e.x - to.x, e.y - to.y, e.z - to.z) < .3);
});
test('大樓每一塊都有位置，出口挑高看得到人', () => { const L = towerBays(); assert.ok(L.length > 55 && L.length < 81); assert.ok(!L.some((o) => !o.f && !o.i)); assert.equal(new Set(L.map((o) => [o.f, o.i, o.j].join())).size, L.length); });
test('敵人與東西都在工地裡，機甲跑得贏塵牆', () => {
  for (const g of [...GATES.yard, ...GATES.pit]) assert.ok(Math.abs(g[0]) < SITE.x); assert.ok(BREAKER.dmg * 3 < 200 && WRECKER.dmg < 60);
  for (const p of PINNED) assert.ok(Math.abs(p.slab[1]) < SITE.x && p.slab[2] > WALL_Z); assert.ok(WALLS[0] < -39 && WALLS.at(-1) > 39); assert.ok(MECH.run > RUN.speed); assert.ok(EXIT[0][1] > WALL_Z && EXIT.at(-1)[1] < WALL_Z);
});
test('第二章開放，對白最多六句而且很短', () => { assert.ok(CHAPTERS.find((c) => c.n === 2).ready); const k = ['site', 'cab', 'hold', 'wreck', 'run', 'officer']; for (const q of k) assert.ok(LINES[q][1].length <= 11, LINES[q][1]); });
