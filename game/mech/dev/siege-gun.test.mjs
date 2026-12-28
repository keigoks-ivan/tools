import test from 'node:test';
import assert from 'node:assert/strict';
import { BATTERY, RIVAL, SHELL, VOLLEYS, clampAim, blastAt, lead } from '../siege-plan.mjs';
import { STAGE_DATA as STAGES } from '../stages.js';
import { parse } from '../encounter.js';

const S = STAGES[3], E = parse(S.route, 4), gun = E.secs.find((c) => c.gun);

test('第 4 關有一段搶巨砲，前後各有檢查點', () => {
  assert.ok(gun); assert.equal(S.route.advance.length, S.route.secs.length);
  assert.ok(S.route.cp.includes(gun.i)); assert.ok(S.route.cp.includes(gun.i + 1));
  const at = E.pts[gun.at]; assert.ok(Math.hypot(at.x - BATTERY.x, at.z - BATTERY.z) < 90, '砲台就在路旁');
});
test('兩門砲都在砲口轉得到的範圍裡，彈藥庫也是', () => {
  for (const q of [RIVAL, { x: 62, z: -1146 }]) {
    const yaw = Math.atan2(q.x - BATTERY.x, q.z - BATTERY.z), a = clampAim(yaw, 0); assert.ok(Math.abs(Math.sin(a.yaw - yaw)) < 1e-6);
  }
  const a = clampAim(0, 2); assert.ok(a.pitch <= BATTERY.up); assert.ok(Math.abs(Math.atan2(Math.sin(a.yaw - BATTERY.yaw), Math.cos(a.yaw - BATTERY.yaw))) <= BATTERY.swing + 1e-9);
});
test('整條谷底路線都打得到', () => {
  for (const v of VOLLEYS.filter((w) => w.n && w.from)) for (let s = gun.s + 200; s < Math.min(E.len, gun.s + v.from + 200); s += 20) {
    let i = 1; while (E.pts[i].s < s) i++; const a = E.pts[i - 1], b = E.pts[i], u = (s - a.s) / (b.s - a.s), x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u, yaw = Math.atan2(x - BATTERY.x, z - BATTERY.z);
    assert.ok(Math.abs(Math.sin(clampAim(yaw, 0).yaw - yaw)) < 1e-6, `s=${s}`);
  }
});
test('爆炸中間全滅、邊緣沒事；提前量對準會動的目標', () => {
  assert.equal(blastAt(0), 1); assert.equal(blastAt(SHELL.r + 1), 0); assert.ok(blastAt((SHELL.core + SHELL.r) / 2) > .3);
  const from = { x: 0, y: 0, z: 0 }, pos = { x: 0, y: 0, z: 600 }, vel = { x: 40, y: 0, z: 0 }, q = lead(from, pos, vel), t = Math.hypot(q.x, q.y, q.z) / SHELL.speed;
  assert.ok(Math.abs(q.x - 40 * t) < .5);
});
test('一波一波照順序，最後是兩門砲對轟', () => { assert.deepEqual(VOLLEYS.map((v) => v.kind), ['road', 'air', 'walk', 'depot', 'duel']); assert.ok(RIVAL.hits >= 3 && RIVAL.charge > 3); });
test('台詞短：整關不超過六句', () => {
  const n = [S.start, S.end, ...S.route.secs.flatMap((c) => [c.go, c.lines, c.clear, c.boss?.half, c.boss?.low, c.boss?.down])].flat().filter(Boolean).length;
  assert.ok(n <= 6, `${n} 句`);
});
