// 前傳第四章高架公路：路線不撞樓、每一排都有路、照著開能開到底
import test from 'node:test';
import assert from 'node:assert/strict';
import { kobeCityBlocks } from '../kobe-city.mjs';
import { at, ROWS, LANES, HOLES, RAMPS, BEATS, CHECKS, SPAN, EDGE, END, CAR, TOLL, obstacles, deck, newCar, drive, steerClear as pilot } from '../zero/highway-plan.mjs';

test('路線平順，跟市區的樓保持距離', () => {
  const lots = kobeCityBlocks(() => 0).flatMap((b) => b.lots); let prev = at(0);
  for (let s = 6; s < END + 200; s += 6) {
    const p = at(s, 0, {}); assert(Math.abs(p.yaw - prev.yaw) < .03, `彎太急 ${s}`); assert(Math.abs(p.slope) < .06, `坡太陡 ${s}`);
    for (const l of lots) assert(p.x < l.x0 - 9 || p.x > l.x1 + 9 || p.z < l.z0 - 9 || p.z > l.z1 + 9, `撞到樓 s=${s} ${JSON.stringify(l)}`);
    prev = p;
  }
  const c = at(1000), r = at(1000, 3, {}); assert(r.z > c.z, '往東開，右手邊是南（海）');
});
test('每一排障礙、每個破洞都留得出一條路', () => {
  for (const [s, row] of ROWS) { assert.equal(row.length, 4); assert(row.includes('.'), `s=${s} 全堵死`); assert(!HOLES[Math.floor(s / SPAN)] && !RAMPS[Math.floor(s / SPAN)], `s=${s} 障礙擺在破洞上`); }
  for (const s of CHECKS) assert(!ROWS.some(([r]) => r > s - 20 && r < s + 60) && !HOLES[Math.floor(s / SPAN)], `重來的位置前面要空 ${s}`);
  for (const i of Object.keys(RAMPS)) assert.equal(deck(i * SPAN + SPAN - .1, 0) > 4, true);
  assert.equal(deck(72 * SPAN + 3, -4), null); assert.equal(deck(72 * SPAN + 3, 4), 0);
  assert(BEATS.every((b, i) => !i || b[0] > BEATS[i - 1][0]));
});
test('照著空的車道開：不撞、不掉、三個斜坡都飛得過', () => {
  for (const boost of [false, true]) for (const from of CHECKS) {
    const car = newCar(from), list = obstacles(); let t = 0, hits = 0, jumps = 0;
    while (car.s < END && t < 200) {
      const e = drive(car, { steer: pilot(car, list), boost: boost && car.s % 400 < 150 }, 1 / 60, list); t += 1 / 60;
      assert(!car.fall, `掉下去 s=${car.s.toFixed(0)} u=${car.u.toFixed(1)}`); if (e.hit) { hits++; e.hit.live = false; } if (e.jump) jumps++;
    }
    assert.equal(hits, 0); assert(car.s >= END); if (from === CHECKS[0]) { assert(t > 80 && t < 150, `${t}`); assert(jumps >= 2); }
  }
});
test('亂開會受罰：撞車、磨牆、掉洞都抓得到', () => {
  const list = obstacles(); let car = newCar(100, LANES[2]), e, hit; for (let i = 0; i < 200 && !hit; i++) { e = drive(car, { steer: 0 }, 1 / 60, list); hit = e.hit; } assert.equal(hit.kind, 'c');
  car = newCar(500, 0); for (let i = 0; i < 90; i++) e = drive(car, { steer: 1 }, 1 / 60, []); assert(Math.abs(car.u) <= EDGE);
  car = newCar(1700, -5); let drop = false; for (let i = 0; i < 300 && !drop; i++) drop = drive(car, { steer: 0 }, 1 / 60, []).drop; assert(drop);
  assert(obstacles().filter((o) => o.s === TOLL).length === 2);
});
