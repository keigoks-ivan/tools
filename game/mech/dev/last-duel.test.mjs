import test from 'node:test';
import assert from 'node:assert/strict';
import { DUEL9, parries, windup } from '../last-duel.mjs';
import { STAGE_DATA as STAGES } from '../stages.js';
import { parse } from '../encounter.js';

const S = STAGES[8], R = parse(S.route, 9), n = R.secs.length;

test('第 9 關：先用槍打黑犬，最後一區拔刀；兩區都有檢查點', () => {
  assert.equal(R.secs.at(-2).hound, 'guns'); assert.equal(R.secs.at(-2).boss.name, '黑犬'); assert.equal(R.secs.at(-1).hound, 'swords');
  assert.ok(S.route.cp.includes(n - 2) && S.route.cp.includes(n - 1)); assert.equal(S.route.advance.length, n);
});
test('整關對白連同片段不超過六句', () => {
  const k = [S.start, S.end, ...S.route.secs.flatMap((c) => [c.go, c.lines, c.boss?.intro, c.boss?.half, c.boss?.low, c.boss?.down])].reduce((a, l) => a + (l?.length || 0), 0); assert.ok(k + 3 <= 6, `${k}+3`);
});
test('擋刀：看到刀光再按才算，太早太晚都不行', () => {
  assert.ok(!parries(DUEL9.early + .05)); assert.ok(parries(DUEL9.early - .02)); assert.ok(parries(0)); assert.ok(parries(-DUEL9.late + .02)); assert.ok(!parries(-DUEL9.late - .05));
});
test('亂按不會一直擋到：揮空之後不能擋的時間比判定還長', () => { assert.ok(DUEL9.cool > DUEL9.early); });
test('一輪比一輪難；失手越多次時間越寬，但有上限', () => {
  assert.equal(DUEL9.rounds.length, 3); const avg = DUEL9.rounds.map((r) => r.reduce((a, c) => a + c.w, 0) / r.length);
  assert.ok(DUEL9.rounds[2].length > DUEL9.rounds[0].length); assert.ok(avg[0] > avg[2]);
  const c = DUEL9.rounds[2][2]; assert.ok(windup(c, 2) > windup(c, 0)); assert.equal(windup(c, 9), windup(c, DUEL9.ease.max)); for (const r of DUEL9.rounds) for (const q of r) assert.ok(q.w > DUEL9.early + .15, '刀光前要看得到舉刀');
});
