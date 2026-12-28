import test from 'node:test';
import assert from 'node:assert/strict';
import { BLADE, slashScore, slashShare } from '../blade-only.mjs';
import { HOUND, blendPose, rung } from '../hound-duel.mjs';
import { STAGE_DATA as STAGES } from '../stages.js';
import { parse } from '../encounter.js';

const S = STAGES[4], E = parse(S.route, 5), duel = E.secs.find((c) => c.hound === 'duel'), ladder = E.secs.find((c) => c.hound === 'ladder');

test('第 5 關：先單挑、再踩直升機，斷手後一定有檢查點', () => {
  assert.ok(duel && ladder && ladder.i > duel.i); assert.equal(S.route.advance.length, S.route.secs.length);
  assert.ok(S.route.cp.includes(duel.i) && S.route.cp.includes(duel.i + 1)); assert.equal(duel.boss.name, '黑犬');
  assert.notEqual(E.secs.at(-1).boss.name, '黑犬', '黑犬走了就不在最後一區');
});
test('整關對白不超過六句', () => {
  const n = [S.start, S.end, ...S.route.secs.flatMap((c) => [c.go, c.lines, c.boss?.intro, c.boss?.half, c.boss?.low, c.boss?.down])].reduce((k, l) => k + (l?.length || 0), 0);
  assert.ok(n + 2 <= 6, `${n}＋戲裡 2 句`);
});
test('撲得到誰：貼身不管方向，遠的要在準心附近', () => {
  assert.ok(Number.isFinite(slashScore(20, 3))); assert.equal(slashScore(100, 3), Infinity); assert.equal(slashScore(BLADE.range + 1, 0), Infinity);
  assert.ok(slashScore(100, .1) < slashScore(100, .5)); assert.ok(slashScore(100, .3, true) < slashScore(100, .3));
});
test('一刀的份量：雜兵與載具一刀，頭目破防後才真的痛', () => {
  assert.equal(slashShare('tank', true), 1); assert.equal(slashShare('grunt'), 1); assert.ok(slashShare('heavy') < .5);
  assert.ok(slashShare('ace', false, true, true) > slashShare('ace', false, true, false) * 3);
});
test('每一台直升機都撲得到下一台，而且越排越高', () => {
  for (let i = 1; i < HOUND.ladder.n; i++) { const a = rung(i - 1), b = rung(i); assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < BLADE.range * .7); assert.ok(b.y > a.y); }
});
test('戲的節拍照順序走，姿勢混合到頭尾等於兩邊', () => {
  const b = HOUND.beat, o = [b.meet, b.shove, b.cut, b.kick, b.land, b.talk, b.leave, b.rise, b.end]; assert.deepEqual([...o].sort((x, y) => x - y), o); assert.ok(b.end < 9);
  const A = { torso: [1, 2, 3], sit: -2 }, Z = { torso: [0, 0, 0], sit: 0 }; assert.deepEqual(blendPose(A, Z, 0).torso, [1, 2, 3]); assert.equal(blendPose(A, Z, 1).sit, 0);
});
