// 第 6 章回頭追獨眼：路線接得起來、追得上、血量分段、對白夠短
import test from 'node:test';
import assert from 'node:assert/strict';
import { HP, RUNS, ROUNDS, GAZE, PERCH, RUN, START, course, along, pace, beamMiss } from '../zero/eye-plan.mjs';
import { MECH6 } from '../zero/script.js';
import { mechCue } from '../zero/campaign-cues.mjs';
import { BossPhases } from '../boss-phases.mjs';
import { FLIGHT } from '../flight.mjs';

const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
test('每一段逃跑都從上一場的位置開始，跑到下一場的位置', () => {
  assert.equal(RUNS.length, MECH6.waves.length); assert.equal(ROUNDS.length, MECH6.waves.length);
  assert(gap(RUNS[1][0], START) < 22);
  for (let k = 2; k < RUNS.length; k++) assert.deepEqual(RUNS[k][0].slice(0, 2), RUNS[k - 1].at(-1).slice(0, 2));
  for (let k = 1; k < RUNS.length; k++) {
    const W = MECH6.waves[k]; assert(gap(RUNS[k].at(-1), W.go) < 4); assert(gap(W.cp, W.go) < W.go[2]); assert(gap(W.cp, RUNS[k].at(-1)) > 25);
    assert(course(RUNS[k]).length > 400, '追逐太短');
    assert(gap(W.cp, k > 1 ? MECH6.waves[k - 1].cp : [MECH6.restart.x, MECH6.restart.z]) > 40, '倒在路上重來時，不能被當成已經到了');
  }
});
test('沿著路線走不會跳格，牆那一段才用跳的', () => {
  for (const r of RUNS.filter(Boolean)) {
    const C = course(r); let last = along(C, 0);
    for (let s = 1; s <= C.length; s++) { const p = along(C, s); assert(Math.hypot(p.x - last.x, p.z - last.z) < 1.01); assert(Math.abs(Math.hypot(p.dx, p.dz) - 1) < 1e-6); last = p; }
    assert.equal(along(C, 1e9).x, r.at(-1)[0]);
  }
  assert.equal(RUNS.flatMap(r => r || []).filter(p => p[2]).length, 1);
});
test('全速飛一定追得上；落後太多牠會停下來等', () => {
  for (const { cruise } of ROUNDS.slice(1)) {
    let d = 220; for (let i = 0; i < 60 * 20; i++) d += (pace(cruise, d) - FLIGHT.boost * .8) / 60;
    assert(d < 90, `${cruise} 追到 ${d}`); assert.equal(pace(cruise, RUN.wait + 200), 0); assert(pace(cruise, 0) <= RUN.max && RUN.max < FLIGHT.boost);
  }
});
test('血一段一段往下，頭目換階段交給追逐決定', () => {
  let last = 1; for (const r of ROUNDS) { assert(r.hold < last); last = r.hold; } assert.equal(last, 0); assert(HP > 50000);
  const D = new BossPhases({ boss: null }), e = { kind: 'ace', duel: true, ap: 100, apMax: 1000, cuts: [-1, -1], act: 1 };
  assert.deepEqual([D.limit(e, 10, 0).shift, e.act], [false, 1]);
  assert(GAZE.lock < GAZE.aim && GAZE.brk.length === ROUNDS.length);
});
test('光束擦過的距離算得對', () => {
  const p = (x, y, z) => ({ x, y, z });
  assert.equal(beamMiss(p(0, 0, 0), p(100, 0, 0), p(50, 6, 0)), 6); assert.equal(beamMiss(p(0, 0, 0), p(100, 0, 0), p(103, 4, 0)), 5);
});
test('第六章戰鬥中的對白不超過六句，追的時候換追逐的音樂', () => {
  const n = MECH6.start.lines.length + MECH6.waves.reduce((a, w) => a + w.lines.length + (w.talk?.length || 0), 0); assert(n <= 6, `${n} 句`);
  assert.equal(mechCue(false, MECH6, 1, false), 'zPursuit'); assert.equal(mechCue(false, MECH6, 1, true), 'zHound'); assert.equal(mechCue(false, MECH6, MECH6.waves.length - 1, true), 'zDuel');
});
test('屋頂那段：離得夠遠才跳上去，貼近就換樓，不會拖太久', () => {
  assert(PERCH.near > PERCH.crowd * 1.5); assert(PERCH.far < PERCH.range); assert(PERCH.max <= 90); assert(PERCH.cd[0] > 2);
  for (const r of ROUNDS.slice(0, -1)) assert(PERCH.bonus < r.hold);
});
