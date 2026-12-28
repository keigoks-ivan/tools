import test from 'node:test';
import assert from 'node:assert/strict';
import { BLAZE, chaseSpeed, escapePath, fallAngle, pathAt, progress, segDist } from '../blaze-run.mjs';
import { FLIGHT } from '../flight.mjs';
import { STAGE_DATA as STAGES } from '../stages.js';
import { parse } from '../encounter.js';

const S = STAGES[5], R = parse(S.route, 6), run = R.secs.at(-1), E = escapePath(R.pts);

test('第 6 關：打倒熔爐之後才往回飛，起跑前有檢查點', () => {
  assert.ok(run.run); assert.equal(R.secs.at(-2).boss.name, '熔爐'); assert.ok(S.route.cp.includes(run.i)); assert.equal(S.route.advance.length, S.route.secs.length);
});
test('整關對白不超過六句', () => {
  const n = [S.start, S.end, ...S.route.secs.flatMap((c) => [c.go, c.lines, c.boss?.intro, c.boss?.half, c.boss?.low, c.boss?.down])].reduce((k, l) => k + (l?.length || 0), 0); assert.ok(n + 1 <= 6);
});
test('倒過來的路從總站通到大門，長度跟原路一樣', () => {
  assert.ok(Math.abs(E.len - R.pts.at(-1).s) < 1); const a = pathAt(E, 0), b = pathAt(E, E.len); assert.equal(a.x, R.pts.at(-1).x); assert.equal(b.x, R.pts[0].x); assert.ok(E.len > 3000);
});
test('進度只認附近的路，掉頭飛不會跳段', () => {
  for (let s = 60; s < E.len - 60; s += 40) { const q = pathAt(E, s); assert.ok(Math.abs(progress(E, q.x - q.dz * 12, q.z + q.dx * 12, s - 30) - s) < 45, `s=${s}`); }
});
test('一直全速飛就不會被追上，停下來一定被咬到', () => {
  const go = (v) => { let s = BLAZE.gap, f = 0, low = 1e9; for (let t = 0; t < 30; t += 1 / 60) { s += v * dt; f += chaseSpeed(s - f) * dt; low = Math.min(low, s - f); } return low; }, dt = 1 / 60;
  assert.ok(go(FLIGHT.boost) > 40); assert.ok(go(30) < 6);
});
test('倒塔：從直立開始、停在該停的角度，塔與塔之間都來得及反應', () => {
  for (const F of BLAZE.falls) { assert.equal(fallAngle(0, F.lean), 0); assert.ok(Math.abs(fallAngle(4, F.lean) - F.lean) < .01); assert.ok(F.s < E.len - BLAZE.exit); }
  assert.ok(BLAZE.lead / FLIGHT.boost > BLAZE.fall, '飛到之前就已經倒好'); assert.ok(Math.abs(segDist({ x: 0, y: 5, z: 3 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 10, z: 0 }) - 3) < 1e-9);
});
