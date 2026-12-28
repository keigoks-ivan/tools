// 第四章的高架公路：路線、路上的東西、車子怎麼開。只有數字，不碰畫面，測試可以單獨跑。
//   s＝沿路走了幾公尺；u＝離中線多遠（右邊是正的）。從市區街道上空往東，下到海邊，再上跨海大橋。
export const SPAN = 24, HALF = 8.2, EDGE = 6.75, LANES = [-5.2, -1.75, 1.75, 5.2];
export const START = 24, CHECKS = [24, 1656, 3144], END = 4344;
export const TOLL = 984, LEAP1 = 1536, RAMP2 = 2904, STAND2 = 2966, RAMP3 = 3504, RAMP4 = 4320;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 中線：x 往東；z 從街道正上方（600）繞到海邊（745），出了岸壁再往外海
const lineZ = (x) => 600 + 145 * smooth(-900, -380, x) + 130 * smooth(720, 1500, x);
// 橋面高度：跟著坡地下來，海邊最低，跨海段拉高
const KNOTS = [[-2600, 34], [-2380, 32], [-1800, 28], [-1200, 18.6], [-600, 14], [0, 13], [700, 13], [1100, 19], [1500, 26], [2700, 27]];
function lineY(x) {
  let i = 0; while (i < KNOTS.length - 2 && x > KNOTS[i + 1][0]) i++;
  const m = (k) => { const a = KNOTS[Math.max(0, k - 1)], b = KNOTS[Math.min(KNOTS.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [x0, y0] = KNOTS[i], [x1, y1] = KNOTS[i + 1], h = x1 - x0, t = clamp((x - x0) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  return y0 * (2 * t3 - 3 * t2 + 1) + m(i) * h * (t3 - 2 * t2 + t) + y1 * (3 * t2 - 2 * t3) + m(i + 1) * h * (t3 - t2);
}
const STEP = 6, X0 = -2380, line = [];
for (let x = X0, s = 0; s <= 4800; s += STEP) {
  const dz = (lineZ(x + .5) - lineZ(x - .5)), k = 1 / Math.hypot(1, dz);
  line.push([x, lineY(x), lineZ(x), Math.atan2(1, dz)]); x += STEP * k;
}
// 路上一點的世界座標與車頭方向；o 可重複使用
export function at(s, u = 0, o = {}) {
  const f = clamp(s / STEP, 0, line.length - 1.001), i = Math.floor(f), t = f - i, a = line[i], b = line[i + 1];
  const yaw = a[3] + (b[3] - a[3]) * t;
  o.x = a[0] + (b[0] - a[0]) * t - Math.cos(yaw) * u; o.y = a[1] + (b[1] - a[1]) * t; o.z = a[2] + (b[2] - a[2]) * t + Math.sin(yaw) * u;
  o.yaw = yaw; o.slope = (b[1] - a[1]) / STEP; return o;
}

// 四個車道：c 拋錨的車、# 水泥護欄、t 油罐車、. 空的
export const ROWS = [
  [150, '..c.'], [205, 'c...'], [262, '.c.c'], [330, 'c..t'], [396, '#.c.'], [452, '..#.'],
  [560, 'c...'], [640, '...c'], [716, '.c..'], [800, 'c..c'], [872, '...c'],
  [1112, 'c...'], [1176, '..c.'], [1240, '#...'], [1304, '...#'], [1366, 't..c'],
  [2084, 't..c'], [2160, '.c..'], [2232, 'c..#'], [2300, '.#.c'], [2368, '...t'], [2440, '..c.'], [2500, 'c...'], [2560, '...c'], [2624, 'c..c'],
  [3216, '.cc.'], [3276, 'c..c'], [3336, '##..'], [3400, '..##'], [3452, 'c...'],
  [3640, 'c..c'], [3930, 'c..c'], [4000, '.c..'], [4066, 't..c'], [4140, 'c...'], [4200, '...c'], [4256, '.c..'],
];
// 只剩半邊的橋面、整段不見的橋面（要從翹起來的那片飛過去）
export const HOLES = { 72: 'L', 76: 'R', 79: 'L', 80: 'L', 84: 'R', 147: 'B', 148: 'B', 156: 'L', 158: 'R', 160: 'L', 181: 'B', 182: 'B', 183: 'B', 184: 'B', 185: 'B', 186: 'B' };
export const RAMPS = { [RAMP2 / SPAN]: .27, [RAMP3 / SPAN]: .20, [RAMP4 / SPAN]: .24 };   // 第幾段橋面：翹起來的角度
// 沿路發生的事：追兵的車、獨眼開砲、跳到前面
export const BEATS = [
  [470, 'cars', 2], [748, 'cannon', 3], [1030, 'cars', 2], [1372, 'leap', LEAP1], [2060, 'cars', 3], [2390, 'cannon', 3],
  [2716, 'slam', STAND2], [3590, 'cars', 2], [3870, 'cannon', 4], [4110, 'last', 0],
];
const SIZE = { c: [.95, 2.2, 1.45], '#': [1.55, .5, 1.1], t: [1.28, 4.9, 3.2] };
export function obstacles() {
  const out = [];
  for (const [s, row] of ROWS) [...row].forEach((k, i) => { if (k !== '.') out.push({ kind: k, s, u: LANES[i], hw: SIZE[k][0], hl: SIZE[k][1], h: SIZE[k][2], live: true }); });
  for (const u of [-3.48, 3.48]) out.push({ kind: 'island', s: TOLL, u, hw: .55, hl: 4.2, h: 3, live: true });
  return out.sort((a, b) => a.s - b.s);
}
// 橋面在不在。up＝已經被拍翹起來的那幾段（沒拍之前是平的）
export function deck(s, u, up) {
  const i = Math.floor(s / SPAN), h = HOLES[i];
  if (h === 'B' || h === 'L' && u < .2 || h === 'R' && u > -.2) return null;
  const a = RAMPS[i]; return a && (!up || up.has(i)) ? Math.tan(a) * (s - i * SPAN) : 0;
}

export const PARK = [2.5, 47.3, 6];   // 車停在橋上的位置 [x, z, 高]
export const CAR = { hw: 1, hl: 2.4, cruise: 36, slow: 23, boost: 50, side: 15, g: 11 };
export function newCar(s = START, u = 1.75) { return { s, u, v: 14, w: 0, y: 0, vy: 0, air: false, fall: 0, boost: 1, boosting: false, lean: 0, dive: 0 }; }
// 開一小步。回傳這一步發生的事：hit＝撞到的東西、scrape＝磨護欄、drop＝掉下去、land＝落地
export function drive(car, c, dt, list, up) {
  const ev = { hit: null, scrape: 0, drop: false, land: 0, jump: false };
  car.boosting = !!c.boost && car.boost > (car.boosting ? 0 : .12) && !car.fall;
  car.boost = clamp(car.boost + (car.boosting ? -dt / 2.6 : dt / 9), 0, 1);
  const want = car.boosting ? CAR.boost : c.brake ? CAR.slow : CAR.cruise;
  if (!car.air) car.v += clamp(want - car.v, -26 * dt, (car.boosting ? 30 : 11) * dt);
  // 左右：放開就回正；在空中只能微調
  const side = c.steer * CAR.side * clamp(car.v / 30, .5, 1.15), grip = car.air ? 14 : 62;
  car.w += clamp(side - car.w, -grip * dt, grip * dt);
  car.u += car.w * dt; const s0 = car.s; car.s += car.v * dt;
  if (Math.abs(car.u) > EDGE && car.y < 1.4) { car.u = Math.sign(car.u) * EDGE; ev.scrape = Math.abs(car.w); car.w *= -.25; }
  const floor = deck(car.s, car.u, up), before = deck(s0, car.u, up);
  if (car.fall) { car.fall += dt; car.vy -= CAR.g * 1.6 * dt; car.y += car.vy * dt; ev.drop = car.fall > .75; return ev; }
  if (car.air) {
    car.vy -= CAR.g * dt; car.y += car.vy * dt;
    if (floor !== null && car.y <= floor) { if (car.y < floor - 1.6) { car.fall = .01; } else { ev.land = -car.vy; car.y = floor; car.vy = 0; car.air = false; } }
    else if (floor === null && car.y < -1.2) car.fall = .01;
  } else if (floor === null || before !== null && floor < before - .8) {   // 離開橋面：平的就往下掉，斜的就飛出去
    const a = RAMPS[Math.floor(s0 / SPAN)] || 0; car.air = true; car.vy = before > 0 ? Math.tan(a) * car.v : 0; ev.jump = car.vy > 2; if (!ev.jump) car.fall = .01;
  } else car.y = floor;
  for (const o of list) {
    if (!o.live || o.s < s0 - 9 || o.s > car.s + 9) continue;
    if (Math.abs(car.s - o.s) < o.hl + CAR.hl && Math.abs(car.u - o.u) < o.hw + CAR.hw && car.y < o.h) { ev.hit = o; break; }
  }
  return ev;
}
// 看前面 75 公尺挑一條空的車道（追兵的車用）
export function steerClear(car, list) {
  let best = 0, score = -1e9;
  for (let u = -6; u <= 6; u += .5) {
    let k = -Math.abs(u - car.u) * .35 - Math.abs(u) * .05;
    for (const o of list) { const d = o.s - car.s; if (o.live && d > -7 && d < 75 && Math.abs(o.u - u) < o.hw + CAR.hw + .45) k -= 40 * (1 - Math.max(0, d) / 90); }
    for (let d = 0; d < 80; d += 6) { const h = HOLES[Math.floor((car.s + d) / SPAN)]; if (h === 'L' && u < 1.6 || h === 'R' && u > -1.6) { k -= 90 * (1 - d / 100); break; } }
    if (k > score) { score = k; best = u; }
  }
  return clamp((best - car.u) * .8 - car.w * .06, -1, 1);
}
