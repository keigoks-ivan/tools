import test from 'node:test';
import assert from 'node:assert/strict';
import { drive, gapStep, along, nearest, course, CHASE } from '../taipei/pursuit.mjs';
import { PLANS } from '../taipei/pursuit-stages.mjs';
import { TAIPEI_STAGES } from '../taipei/campaign.mjs';
import { shortLine, LONG } from '../terse.mjs';

test('速度決定火力：慢的時候變弱，全速最強，中間一路遞增', () => {
  const v = [0, 40, 60, 80, 100, 124, 200].map(drive);
  for (let i = 1; i < v.length; i++) assert.ok(v[i] >= v[i - 1]);
  assert.ok(v[0] < 1 && v.at(-1) > 2);
});

test('全速會把追兵拉開，慢下來會被追近', () => {
  const run = (speed) => { let g = 300; for (let i = 0; i < 60; i++) g = gapStep(g, speed, .1); return g; };
  assert.ok(run(130) > 300);
  assert.ok(run(20) < 120);
  assert.ok(run(400) <= CHASE.gap.max);
});

test('航線是封閉的，最近點和距離互相對得上', () => {
  const flat = { height: () => 0, support: () => 0, nearBoxes: () => [], boxes: [] };
  const K = course(PLANS.arcade.loops[0], flat);
  const a = along(K, 0, { x: 0, y: 0, z: 0 }), ax = a.x, az = a.z, b = along(K, K.len, { x: 0, y: 0, z: 0 });
  assert.ok(Math.hypot(ax - b.x, az - b.z) < 1);
  const { s, d } = nearest(K, ax, az); assert.ok(Math.min(s, K.len - s) < 30 && d < 10);
  for (let q = 0; q < K.len; q += 25) assert.ok(along(K, q).y >= 14);
});

test('六關的段落資料完整：打擊目標、檢查點與航線都存在', () => {
  assert.equal(TAIPEI_STAGES.length, 6);
  for (const D of TAIPEI_STAGES) {
    const P = PLANS[D.route.district]; assert.ok(P, D.route.district); assert.equal(typeof D.front, 'function');
    assert.ok(P.loops.every((l) => l.length >= 6) && P.legs.length >= 9);
    const names = new Set(D.route.secs.flatMap((s) => (s.targets || []).map((t) => t.name)));
    for (const L of P.legs) {
      assert.ok(['relay', 'hunt', 'break', 'strike', 'shake'].includes(L.type), L.type);
      assert.ok(L.sec >= 0 && L.sec < D.route.secs.length, D.name + L.name); assert.ok(L.name && L.tip);
      for (const t of L.targets || []) assert.ok(names.has(t.name ?? t), D.name + '：' + (t.name ?? t));
    }
  }
});

test('無線電只留一句短話；整批都太長就不播', () => {
  assert.deepEqual(shortLine([['甲', '這是一句非常非常長而且沒有人會在戰鬥中讀完的台詞內容。走，跟上我！']]), ['甲', '走，跟上我！', undefined].map((v, i) => i === 1 ? '走，跟上我！' : v));
  assert.equal(shortLine([['甲', '這是一句非常非常長而且沒有人會在戰鬥中讀完的台詞內容。']]), null);
  assert.equal(shortLine(undefined), null); assert.ok(LONG <= 18);
});
