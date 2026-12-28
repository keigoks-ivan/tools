// 樓內起火：起火點固定在看得到的那面牆、中彈處換算正確、煙只給最近三棟而且塌了就停
import test from 'node:test';
import assert from 'node:assert/strict';
import { fireSeat, woundSeat } from '../facade-look.mjs?v=1';
import { World, FACADES } from '../env.js';

const B = { x0: 10, x1: 46, z0: -20, z1: 8 };
test('起火點：同一棟固定、只在露出來的牆、樓層在中段，約一半還在燒', () => {
  const F = FACADES[1]; assert.deepEqual(fireSeat(B, 60, F, .25), fireSeat(B, 60, F, .25));
  let live = 0;
  for (let i = 0; i < 400; i++) {
    const b = { x0: i * 31, x1: i * 31 + 30, z0: i * 17, z1: i * 17 + 24 }, s = fireSeat(b, 60, F, 0, 0, [false, true, false, false]);
    assert.equal(s.nx, 1); assert.equal(s.x, b.x1); assert.ok(s.z > b.z0 && s.z < b.z1); assert.ok(s.y > F.h / F.rows && s.y < 45); live += s.seat[2];
  }
  assert.ok(live > 130 && live < 230, String(live));
});
test('中彈起火：四面牆都換算到貼圖上正確的窗格', () => {
  const F = FACADES[0], cell = (u) => u / F.w * F.cols, y = 20, row = y / F.h * F.rows, at = (x, z) => woundSeat(B, { x, z }, F, 0, 0, y);
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} / ${b}`));
  near(at(20, 9), [cell(10), row, 1]); near(at(47, 0), [cell(36 + 8), row, 1]);
  near(at(40, -21), [cell(36 + 28 + 6), row, 1]); near(at(9, -10), [cell(36 * 2 + 28 + 10), row, 1]);
});
test('開場就在燒的樓：最近三棟冒煙，倒塌的不冒，太遠的省掉', () => {
  const blds = [30, 60, 90, 120, 900].map((x) => ({ st: 0, vent: { x, z: 0, t: 0, dur: 1e9, wide: 3 } })), hit = [], w = { smk: [], smkT: 0, smkSel: [], blds, viewP: { x: 0, z: 0 }, hooks: { fx: { bldSmoke: (s) => hit.push(s.x) } } };
  World.prototype._updSmoke.call(w, .5); assert.deepEqual(hit, [30, 60, 90]);
  blds[0].st = 1; hit.length = 0; World.prototype._updSmoke.call(w, .5); assert.deepEqual(hit, [60, 90, 120]);
});
