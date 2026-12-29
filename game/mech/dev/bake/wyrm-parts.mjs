// 黑紅機械龍的每個部位（公尺）。身體原點在水面、面向 +z；前腳的骨頭 +y 往爪尖、+z 是踩得到的那一面。
import { Kit, V3, curve, scales, ARMOUR, CLAW, DARK } from './wyrm-kit.mjs';
const { add, sub, unit, mul, mix, len } = V3, R = Math.PI / 180, TIP = [0, .4], LOW = [0, .06], PI = Math.PI;
const deg = (...a) => a.map((x) => x * R);

export function body() {
  const k = new Kit(11), C = curve([[0, 96, 62], [0, 104, 44], [0, 114, 12], [0, 121, -40], [0, 125, -95], [0, 121, -150], [0, 112, -205], [0, 104, -238]]), Q = curve([[8, 22, 0], [44, 56, 0], [62, 66, 0], [60, 60, 0], [51, 50, 0], [55, 52, 0], [42, 42, 0], [30, 32, 0]]), up = [0, 1, 0], r = (u) => { const q = Q(u); return [q[0] * .93, q[1] * .93]; };
  k.sweep({ path: C, r, sides: 22, seg: 30, crease: false, kind: DARK, shade: .6, up, cap: true }); k.sym = true;
  // 側腹：鱗片往後流，縫裡透一點光
  const side = []; for (let i = 0; i < 9; i++) { const u = .13 + i * .086, o = i % 2 * 11; side.push({ u, du: .17, a: deg(38 + o, 62 + o, 86 + o, 110 + o, 134 + o), w: [40, 34], at: .4, root: .62, rise: 3.4, arc: 4, wrap: 2, th: 2.2, cr: LOW, shade: [1.08, .74], lift: 3.4, sweep: .1, under: i > 1 && i < 7 ? .7 : 0, hot: .35, sink: -1 }); } scales(k, C, r, up, side);
  // 肚子
  scales(k, C, r, up, Array.from({ length: 7 }, (_, i) => ({ u: .2 + i * .1, du: .16, a: deg(152, 180), w: 44, at: .35, root: .7, rise: 2, wrap: 3, th: 2, cr: LOW, shade: .7, lift: 2 })));
  // 胸口
  k.sym = false; for (let i = 0; i < 7; i++) { const t = i / 6, y = 148 - i * 15.5, z = 55 + Math.sin(t * PI * .8 + .35) * 13 - t * 9; k.plate({ a: [0, y + 13, z - 7 - t * 2], b: [0, y - 21, z + 8 - t * 3], up: [0, .2 - t * .25, 1], w: 70 - Math.abs(t - .3) * 26, at: .26, root: .98, rise: 3.4, arc: 1, wrap: 15, th: 1.6, cr: [0, .25], shade: .8, under: 3, hot: 1 - Math.abs(t - .4) * .4, seg: 4, pow: 1 }); }
  k.plate({ a: [0, 52, 58], b: [0, 22, 38], up: [0, -.35, 1], w: 30, at: .3, root: .8, rise: 5, wrap: 4, th: 3, cr: TIP }); k.sym = true;
  for (let i = 0; i < 5; i++) { const y = 146 - i * 21; k.plate({ a: [40 - i * 2.4, y + 14, 42 - i * 2], b: [27 - i * 3.4, y - 22, 52 - i * 2.4], up: [.86, .05, .55], w: 30, at: .36, root: .6, rise: 3.6, arc: 3, wrap: 2, th: 2.4, cr: LOW }); k.plate({ a: [58, y + 12, 22 - i], b: [44 - i * 2, y - 24, 38 - i * 2], up: [1, .05, .3], w: 32, at: .38, root: .6, rise: 4, arc: 3, wrap: 2, th: 2.4, cr: LOW, shade: .9 }); }
  // 背脊兩側的大甲、背上放散熱片的座
  for (let i = 0; i < 6; i++) { const z = 14 - i * 34; k.plate({ a: [13, 181 - Math.abs(i - 1.4) * 3.4, z + 14], b: [37, 168 - Math.abs(i - 1.4) * 4, z - 34], up: [.42, 1, 0], w: 38, at: .4, root: .6, rise: 4, arc: 5, wrap: 3, th: 2.6, cr: LOW, shade: 1.12 }); }
  k.sym = false; for (let i = 0; i < 7; i++) { const z = 8 - i * 28, y = 184 - Math.abs(i - 1.8) * 2.7; k.plate({ a: [0, y, z + 15], b: [0, y + 1, z - 26], up: [0, 1, 0], w: 28, at: .42, root: .8, rise: 3, arc: 3, wrap: 5, th: 3, cr: LOW, shade: 1.05 }); }
  // 背脊往後到尾巴根
  for (let i = 0; i < 4; i++) { const z = -176 - i * 17, y = 172 - i * 8.6; k.plate({ a: [0, y, z + 12], b: [0, y - 4, z - 24], up: [0, 1, -.2], w: 46 - i * 4, at: .38, root: .75, rise: 4, arc: 3, wrap: 7, th: 2.6, cr: TIP }); } k.sym = true;
  // 肩甲：上面一大片往外掀、下面兩片墊著，前後各包一片
  k.plate({ a: [34, 172, 6], b: [106, 186, -22], up: [.1, 1, .1], w: 70, at: .44, root: .55, tip: .1, rise: 7, arc: 9, wrap: 12, th: 3.4, cr: [0, .22], shade: 1.2, seg: 5, pow: 2.2 }); k.plate({ a: [46, 163, 32], b: [74, 112, 62], up: [.7, .4, .9], w: 46, at: .42, root: .6, rise: 5, arc: 10, wrap: 6, th: 3, cr: LOW, shade: 1.05, seg: 5 }); k.plate({ a: [46, 163, -18], b: [118, 140, -58], up: [.4, .9, -.6], w: 54, at: .42, root: .6, rise: 5, arc: 10, wrap: 6, th: 3, cr: LOW, shade: 1, seg: 5 }); k.plate({ a: [38, 176, 28], b: [78, 156, 48], up: [.4, 1, .55], w: 36, at: .4, root: .6, rise: 4, arc: 6, wrap: 5, th: 2.6, cr: LOW, shade: 1.1 });
  k.sweep({ path: [[52, 126, 6], [74, 125, 8], [96, 124, 13]], r: () => [23, 23], sides: 18, seg: 6, crease: false, kind: DARK, shade: .8 }); for (const x of [64, 74, 84]) k.sweep({ path: [[x, 125, 8], [x + 4, 125, 9]], r: () => [25, 25], sides: 20, seg: 1, crease: false, kind: DARK, shade: 1.5, cap: true });
  // 後腿：大腿露在水面上
  const T = curve([[44, 122, -168], [76, 104, -160], [92, 62, -146], [90, 28, -150]]), tr = (u) => [30 - u * 8, 36 - u * 13]; k.sweep({ path: T, r: tr, sides: 16, seg: 12, crease: false, kind: DARK, shade: .6, up: [0, 0, 1] }); scales(k, T, tr, [0, 0, 1], [{ u: .06, du: .46, full: true, a: deg(40, 88, 136, 190, 250, 310), w: 46, at: .42, root: .6, rise: 5, arc: 7, wrap: 5, th: 2.8, cr: LOW, shade: 1.1, lift: 3, seg: 5 }, { u: .34, du: .4, full: true, a: deg(12, 60, 108, 156, 204, 252, 300), w: 36, at: .4, root: .6, rise: 4, arc: 6, wrap: 4, th: 2.4, cr: LOW, lift: 3 }, { u: .58, du: .4, full: true, a: deg(0, 45, 90, 135, 180, 225, 270, 315), w: 28, at: .4, root: .6, rise: 3, arc: 3, wrap: 3, th: 2.2, cr: TIP, lift: 4 }]);
  k.plate({ a: [26, 158, -142], b: [82, 92, -206], up: [.8, .75, -.25], w: 62, at: .42, root: .55, tip: .1, rise: 6, arc: 14, wrap: 9, th: 3, cr: LOW, shade: 1.15, seg: 5 }); k.plate({ a: [24, 154, -186], b: [52, 96, -240], up: [.7, .8, -.5], w: 48, at: .42, root: .6, rise: 5, arc: 9, wrap: 7, th: 2.8, cr: LOW, shade: 1, seg: 5 });
  const Sh = curve([[90, 30, -150], [96, 4, -166], [92, -24, -172]]); k.sweep({ path: Sh, r: (u) => [19 - u * 4, 21 - u * 5], sides: 12, seg: 8, crease: false, kind: DARK, shade: .6, up: [0, 0, 1] }); scales(k, Sh, (u) => [19 - u * 4, 21 - u * 5], [0, 0, 1], [0, .4].map((u, i) => ({ u, full: true, du: .5, a: deg(0, 60, 120, 180, 240, 300), w: 26, rise: 3, arc: 2, wrap: 3, th: 2, cr: TIP, lift: 3, shade: 1 - i * .1 })));
  return k.shade({ reach: 22, cell: 1.5 });
}
// 一節脖子：+z 往頭那邊，長 16、半徑 24（遊戲裡再放大縮小）
export function neck() {
  const k = new Kit(23), C = curve([[0, 0, -19], [0, 0, -5], [0, 0, 9]]), r = () => [21, 23]; k.sweep({ path: [[0, 0, -9], [0, 0, 0], [0, 0, 9]], r, sides: 20, seg: 4, crease: false, kind: DARK, shade: .55 }); k.sym = true;
  k.sym = false; k.plate({ a: [0, -21, 12], b: [0, -30, -11], up: [0, -1, .25], w: 38, at: .3, root: .95, rise: 2.6, arc: .4, wrap: 10, th: 1.3, cr: [0, .3], shade: .75, under: 1.8, hot: 1, seg: 4, pow: 1 }); k.sym = true;
  scales(k, C, r, [0, 1, 0], [{ u: 1, du: -.98, a: deg(26, 66, 106), w: [33, 27], at: .38, root: .7, rise: 3, arc: 3, wrap: 3, th: 2, cr: LOW, shade: [1.15, .8], lift: 5.4, sweep: .06 }, { u: .74, du: -.72, a: deg(46, 86, 124), w: [26, 22], at: .38, root: .7, rise: 2.4, arc: 2, wrap: 2, th: 1.8, cr: LOW, shade: [1, .75], lift: 5, sink: .6 }]); k.sym = false;
  k.plate({ a: [0, 22, 9], b: [0, 33, -17], up: [0, 1, .4], w: 15, at: .3, root: .8, rise: 4.4, arc: 1, wrap: 3, th: 1.8, cr: TIP });
  return k.shade({ cell: .7, reach: 12, copies: [(p) => [p[0], p[1], p[2] + 15], (p) => [p[0], p[1], p[2] - 15]] });
}
// 一節尾巴：+z 往身體，長 20、半徑 20
export function tail() {
  const k = new Kit(31), C = curve([[0, 0, 12], [0, 0, 0], [0, 0, -12]]), r = () => [18, 18]; k.sweep({ path: C, r, sides: 18, seg: 4, crease: false, kind: DARK, shade: .55 }); k.sym = true; const up = [0, 1, 0];
  scales(k, C, r, up, [{ u: .06, du: 1.24, a: deg(-48, -92, -138), w: [29, 25], at: .38, root: .66, rise: 3, arc: 2.4, wrap: 2.4, th: 1.8, cr: [0, .6], lift: 4.4 }]); k.sym = false;
  k.plate({ a: [0, 18, 13], b: [0, 26, -20], up: [0, 1, .2], w: 32, at: .4, root: .74, rise: 5, arc: 1, wrap: 6, th: 2, cr: TIP, shade: 1.15 }); k.plate({ a: [0, -18, 13], b: [0, -21, -16], up: [0, -1, 0], w: 28, at: .4, root: .7, rise: 2, wrap: 5, th: 1.8, cr: LOW, shade: .7, under: .8, hot: .5 });
  return k.shade({ cell: .8, reach: 12, copies: [(p) => [p[0], p[1], p[2] + 20], (p) => [p[0], p[1], p[2] - 20]] });
}
export function tailTip() {
  const k = new Kit(37); k.sweep({ path: [[0, 0, 12], [0, 1, -20], [0, 4, -66]], r: (u) => [12 * (1 - u) + 1, 11 * (1 - u) + 1], sides: 10, seg: 8, crease: false, kind: DARK, shade: .6 });
  k.plate({ a: [0, 9, 8], b: [0, 10, -104], up: [0, 1, .1], w: 34, at: .42, root: .5, rise: 8, arc: 6, wrap: 4, th: 4, cr: [.1, 1], seg: 5, pow: 1.4 }); k.plate({ a: [0, -9, 8], b: [0, 2, -98], up: [0, -1, 0], w: 30, at: .42, root: .5, rise: 6, arc: 4, wrap: 4, th: 3, cr: [.1, 1], seg: 5, pow: 1.4 }); k.sym = true;
  k.plate({ a: [9, 3, 4], b: [36, 14, -56], up: [.3, 1, 0], w: 26, at: .36, root: .6, rise: 4, arc: 5, skew: 7, wrap: 2, th: 2.4, cr: [.1, 1], seg: 5 }); k.plate({ a: [9, -3, 0], b: [28, -14, -44], up: [.5, -1, 0], w: 20, at: .36, root: .6, rise: 3, arc: 3, skew: -5, wrap: 2, th: 2, cr: [.1, 1], seg: 5 }); k.plate({ a: [5, 9, 12], b: [13, 30, -20], up: [.8, .6, 0], w: 16, at: .36, rise: 2, arc: 2, th: 1.6, cr: [0, 1] });
  return k.shade({ cell: .9, reach: 14 });
}
// 頭：原點在脖子上端，鼻尖 z 92
export function head() {
  const k = new Kit(41); k.sweep({ path: [[0, 10, -8], [0, 12, 16], [0, 9, 44]], r: (u) => [21 - u * 7, 18 - u * 8], sides: 14, seg: 6, crease: false, kind: DARK, shade: .4, cap: true });
  // 上顎與腦殼
  k.hull([[-4, 6, 91], [4, 6, 91], [-7, -3, 92], [7, -3, 92], [0, 13, 82], [0, 25, 54], [-13, 17, 56], [13, 17, 56], [-17, -4, 48], [17, -4, 48], [-13, -8, 83], [13, -8, 83], [-15.5, -8, 62], [15.5, -8, 62]], { shade: 1 }); k.hull([[0, 35, 30], [-15, 30, 32], [15, 30, 32], [-22, 15, 38], [22, 15, 38], [-24, 1, 26], [24, 1, 26], [-20, -4, 6], [20, -4, 6], [-19, 23, -4], [19, 23, -4], [0, 31, -8], [-15, -2, 50], [15, -2, 50], [0, 24, 54], [-12, 18, 56], [12, 18, 56]], { shade: .95 });
  k.plate({ a: [0, 31, 40], b: [0, 9, 95], up: [0, 1, .42], w: 17, at: .3, root: .8, tip: .35, rise: 3.2, arc: 3, wrap: 2, th: 1.6, cr: 0, shade: 1.25 }); k.plate({ a: [0, 16, 80], b: [0, -8, 95], up: [0, .5, 1], w: 19, at: .5, root: .5, tip: .45, rise: 2.6, arc: 4, wrap: 4, th: 1.4, cr: LOW, shade: 1.3 }); k.plate({ a: [0, 12, 84], b: [0, 27, 74], up: [0, .5, 1], w: 7, rise: 2, th: 1.4, cr: TIP, shade: 1.2 }); k.sym = true;
  k.plate({ a: [9, 25, 48], b: [6, 6, 91], up: [.75, .7, .2], w: 13, at: .35, root: .7, tip: .3, rise: 1.8, arc: 2, th: 1.2, shade: 1.1 }); k.plate({ a: [17, 4, 46], b: [9, -3, 90], up: [1, .15, .1], w: 12, at: .35, root: .7, tip: .3, rise: 1.6, arc: 2, th: 1.2, shade: .95 }); k.hull([[4, 6, 92], [8, 8, 86], [8, 3, 90], [5, 4, 87], [6, 6, 84]], { glow: .5, cr: 1, line: 0 });
  // 眼睛：陷在眉甲底下
  k.hull([[13, 16, 64], [22, 14, 42], [23, 6, 44], [15, 6, 64], [10, 10, 50]], { kind: DARK, shade: .2, line: 0 }); k.hull([[15.4, 13.6, 62], [23, 14.4, 46], [22.6, 9.4, 47], [18.6, 8.2, 56], [16, 11, 52]], { glow: 1, cr: 1, line: 0 });
  k.plate({ a: [12, 21, 74], b: [36, 31, 8], up: [.5, 1, .1], w: 19, at: .45, root: .35, rise: 3, arc: 3, skew: 3, wrap: 2, th: 2.4, cr: LOW, shade: 1.25, seg: 5 }); k.plate({ a: [18, 5, 66], b: [37, 9, 12], up: [1, -.1, .15], w: 13, at: .4, root: .5, rise: 2, arc: 3, wrap: 1, th: 1.6, cr: TIP, shade: 1 });
  // 臉頰、下顎肌
  k.plate({ a: [18, -2, 52], b: [38, 0, 2], up: [1, .05, .2], w: 22, at: .45, root: .5, rise: 3, arc: 4, wrap: 2, th: 2, cr: LOW }); k.plate({ a: [22, -4, 34], b: [36, -20, -12], up: [1, -.2, .15], w: 20, at: .42, root: .6, rise: 3, arc: 3, wrap: 2, th: 2, cr: LOW, shade: .85 }); k.plate({ a: [26, 10, 18], b: [44, 8, -26], up: [1, .3, .1], w: 20, at: .4, root: .6, rise: 3, arc: 4, wrap: 2, th: 2, cr: TIP }); k.plate({ a: [24, -8, 14], b: [34, -30, -26], up: [1, -.3, 0], w: 15, at: .4, rise: 2.4, arc: 2, wrap: 1, th: 1.8, cr: TIP });
  // 頭頂往後的尖甲
  k.sym = false; for (const [y, z, h, l, w] of [[27, 52, 13, 15, 9], [34, 36, 19, 22, 11], [35, 18, 24, 30, 13], [33, 0, 23, 36, 14], [28, -14, 15, 36, 15]]) k.plate({ a: [0, y - 3, z], b: [0, y + h, z - l], up: [0, .8, .7], w, at: .32, root: .75, rise: 5, wrap: 4, th: 2.4, cr: TIP, shade: 1.2 }); k.sym = true; for (const [x, y, z, h, l, w] of [[11, 31, 38, 10, 24, 11], [16, 31, 20, 13, 32, 13], [19, 27, 2, 10, 36, 15], [23, 18, -4, 4, 36, 16]]) k.plate({ a: [x, y - 2, z], b: [x + 8, y + h, z - l], up: [.55, .8, .4], w, at: .34, root: .7, rise: 3, arc: 2, wrap: 2, th: 2, cr: TIP, shade: 1.1 });
  // 四對深紅的角
  const horn = (P, w, h, tw = 0) => k.sweep({ path: P, r: (u) => { const q = (1 - u) ** .72 * (.62 + .38 * Math.sin(Math.min(1, u * 2.6) * PI / 2 + .3)); return [w * q + .12, h * q + .12]; }, sides: 6, seg: 26, up: [tw, 1, 0], cr: (u) => .55 + .45 * Math.min(1, u * 2.4), shade: (u) => .95 + u * .3 });
  horn([[13, 28, 26], [21, 40, 4], [31, 46, -26], [35, 57, -58], [30, 82, -84]], 3.6, 7.6, .4); horn([[20, 24, 10], [33, 31, -14], [46, 32, -44], [53, 38, -74], [54, 56, -100]], 3.8, 7.8, .6); horn([[27, 14, 12], [44, 17, -8], [58, 15, -32], [72, 20, -56]], 2.4, 6.4, .8); horn([[27, 4, 8], [40, -2, -10], [50, -5, -30], [60, -2, -48]], 2, 5, 1);
  // 口腔、上排牙
  k.sym = false; k.hull([[-13, -5, 84], [13, -5, 84], [-15, -5, 40], [15, -5, 40], [-9, 0, 80], [9, 0, 80], [-10, 1, 42], [10, 1, 42]], { kind: DARK, shade: .3, line: 0 }); k.sweep({ path: [[0, -4, 6], [0, -5, 26], [0, -5, 38]], r: (u) => [11 - u * 4, 9 - u * 4], sides: 14, seg: 6, crease: false, glow: 1, cr: 1, cap: true }); k.sym = true;
  for (let i = 0; i < 9; i++) { const t = i / 8, z = 88 - t * 40, x = 7.6 + Math.sin(t * PI * .55) * 9, L = [11, 6, 13, 6.5, 8, 6, 7, 5, 5][i], w = L * .17; k.sweep({ path: [[x, -5, z], [x + .6, -7 - L * .5, z + .6], [x, -7 - L, z - 1.4]], r: (u) => [w * (1 - u) + .05, w * 1.2 * (1 - u) + .05], sides: 6, seg: 5, up: [0, 0, 1], kind: CLAW, shade: 1 }); }
  return k.shade({ cell: .8, reach: 14 });
}
// 下巴：原點在關節，往 +z 長 66
export function jaw() {
  const k = new Kit(47); k.hull([[-15, 0, -4], [15, 0, -4], [-17, -10, 4], [17, -10, 4], [-14, -4, 34], [14, -4, 34], [-7, -4, 63], [7, -4, 63], [-5, -13, 60], [5, -13, 60], [-10, -17, 30], [10, -17, 30]], { shade: .8 }); k.hull([[-10, -3.4, 8], [10, -3.4, 8], [-9, -3.2, 40], [9, -3.2, 40], [-4, -3.2, 58], [4, -3.2, 58], [0, -6, 20], [0, -6, 50]], { glow: .8, cr: 1, line: 0 });
  k.plate({ a: [0, -14, 22], b: [0, -34, 62], up: [0, -1, -.4], w: 15, at: .4, root: .7, rise: 4, wrap: 3, th: 2.4, cr: TIP }); k.plate({ a: [0, -15, 4], b: [0, -22, 40], up: [0, -1, 0], w: 20, at: .4, root: .7, rise: 3, wrap: 3, th: 2, cr: LOW }); k.sym = true;
  k.plate({ a: [18, -2, -6], b: [6, -6, 67], up: [1, -.1, .15], w: 15, at: .3, root: .8, tip: .25, rise: 2, arc: 3, wrap: 1, th: 1.8, cr: LOW, shade: 1.1, seg: 5 }); k.plate({ a: [18, -10, 0], b: [9, -20, 52], up: [.8, -.7, 0], w: 13, at: .35, root: .7, rise: 2, arc: 2, wrap: 1, th: 1.6, cr: LOW }); for (let i = 0; i < 3; i++) k.plate({ a: [17 - i * 2, -10 - i * 1.6, 8 + i * 13], b: [27 - i * 3, -23 - i * 2, -10 + i * 14], up: [1, .4, .2], w: 9, rise: 1.6, th: 1.4, cr: TIP });
  for (let i = 0; i < 8; i++) { const t = i / 7, z = 61 - t * 36, x = 5.6 + Math.sin(t * PI * .55) * 7.4, L = [10, 6, 10, 6, 7, 5, 6, 4][i], w = L * .17; k.sweep({ path: [[x, -5, z], [x + .8, -3 + L * .5, z + .4], [x + .2, -3 + L, z - 1.4]], r: (u) => [w * (1 - u) + .05, w * 1.2 * (1 - u) + .05], sides: 6, seg: 5, up: [0, 0, 1], kind: CLAW }); }
  return k.shade({ cell: .7, reach: 10 });
}
// 翅膀（+x 那一邊），原點在背上的翅根
export function wing() {
  const k = new Kit(53), S = [0, 0, 0], E = [26, 62, -16], W = [48, 126, 14], out = [.2, .25, 1];
  const F = [[W, [92, 124, -20], [146, 92, -62], [196, 30, -112]], [W, [104, 100, -34], [172, 46, -86], [232, -52, -138]], [W, [86, 70, -46], [130, 0, -92], [160, -112, -128]], [W, [64, 58, -44], [86, 6, -80], [102, -52, -104]], [[4, 0, -14], [20, 2, -30], [36, -8, -48], [46, -24, -62]]];
  k.sweep({ path: [S, [10, 34, -14], E, [42, 100, -2], W], r: (u) => [12 - u * 4.5, 14 - u * 5], sides: 10, seg: 16, crease: false, kind: DARK, shade: .7, up: [0, 0, 1] });
  const arm = curve([S, [10, 34, -14], E, [42, 100, -2], W]); scales(k, arm, (u) => [12 - u * 4.5, 14 - u * 5], [0, 0, 1], [0, .17, .34, .51, .68].flatMap((u, i) => [{ u, du: .27, a: deg(0, 72, 144, 216, 288), w: 22 - i * 2, at: .4, root: .65, rise: 3, arc: 2, wrap: 2, th: 1.8, cr: LOW, lift: 2.4, shade: 1.1 }]));
  // 腕上的鉤爪
  k.sweep({ path: [[50, 120, 4], [50, 138, 14], [40, 146, 30], [26, 140, 44]], r: (u) => { const q = (1 - u) ** .7; return [6.5 * q + .1, 8.5 * q + .1]; }, sides: 6, seg: 16, up: [0, 1, .3], cr: (u) => u * .5, shade: 1.3 }); k.plate({ a: [40, 118, 12], b: [92, 134, -14], up: [0, 1, .5], w: 26, at: .35, root: .6, rise: 4, arc: 5, wrap: 5, th: 2.4, cr: LOW, shade: 1.2, seg: 5 });
  F.forEach((P, i) => { const L = [6, 6.4, 5.8, 4.8, 4][i]; k.sweep({ path: P, r: (u) => [L * (1 - u) ** .8 + .25, L * 1.25 * (1 - u) ** .8 + .25], sides: 6, seg: 26, up: out, turn: PI / 6, cr: (u) => Math.max(0, u - .35) * 1.1, shade: 1.05 }); if (i < 4) { const C = curve(P); for (let q = 0; q < 4; q++) { const u = .04 + q * .19, p = C(u), e = C(u + .26); k.plate({ a: add(p, [0, 0, L * (1 - u)]), b: add(e, [0, 0, L * (1 - u) + 2]), up: [.1, .35, 1], w: L * 2.7 * (1 - u * .8), at: .3, root: .75, rise: 2.4, arc: 1, wrap: 2, th: 1.6, cr: [.05, .5], shade: 1.15 }); k.plate({ a: add(p, [0, 0, -L * (1 - u)]), b: add(e, [0, 0, -L * (1 - u) - 2]), up: [-.1, .2, -1], w: L * 2.7 * (1 - u * .8), at: .3, root: .75, rise: 2.4, arc: 1, wrap: 2, th: 1.6, cr: [.05, .5], shade: 1 }); } } });
  for (let i = 0; i < 4; i++) k.web(F[i], F[i + 1], { cut: [.2, .3, .3, .2][i], sag: [5, 9, 9, 6][i], nrm: unit([.25, .1, 1]), seg: 20, cols: 10, cr: .8 });
  return k.shade({ cell: 1.6, reach: 18, floor: .3 });
}
// 前腳上段：0＝肩、112＝肘。踩得到的那一面在 +z，半徑約 24
export function upper() {
  const k = new Kit(61), C = curve([[0, -6, 0], [0, 40, 0], [0, 80, 0], [0, 116, 0]]), r = (u) => [20.4 - Math.max(0, u - .35) * 5, 20 - Math.max(0, u - .3) * 5.4], up = [0, 0, 1]; k.sweep({ path: C, r, sides: 18, seg: 12, crease: false, kind: DARK, shade: .55, up, cap: true }); k.sym = true;
  scales(k, C, r, up, [[.0, .4, 1.1], [.2, .38, 1.15], [.4, .36, 1.05], [.6, .34, 1.1]].map(([u, du, s], i) => ({ u, du, a: deg(...(i % 2 ? [0, 52, 104, 156] : [26, 78, 130, 180])), w: 29 - i * 1.6, at: .4, root: .66, rise: 2.6, arc: 2, wrap: 2, th: 2, cr: LOW, shade: [s, .75], lift: 2.2 })));
  k.plate({ a: [20, -20, 4], b: [31, 58, -2], up: [1, 0, .2], w: 50, at: .42, root: .6, tip: .1, rise: 6, arc: 7, wrap: 9, th: 3, cr: LOW, shade: 1.2, seg: 5 }); k.plate({ a: [15, -18, -14], b: [21, 48, -24], up: [.6, 0, -.8], w: 36, at: .42, root: .6, rise: 4, arc: 5, wrap: 5, th: 2.4, cr: LOW, seg: 5 });
  for (const s of [0, 1, 2]) k.plate({ a: [21, 30 + s * 24, -6], b: [31 - s * 2, 74 + s * 21, -15], up: [1, 0, -.25], w: 24 - s * 2, at: .36, root: .6, rise: 3, arc: 3, wrap: 2, th: 2, cr: TIP, shade: 1 }); k.plate({ a: [19, 58, 11], b: [22, 84, 9], up: [.8, 0, .55], w: 7, rise: 1, th: 1, glow: .55, cr: 1 });
  k.sweep({ path: [[-22, 112, 0], [0, 112, 0], [22, 112, 0]], r: () => [14.5, 14.5], sides: 20, seg: 2, crease: false, kind: DARK, shade: .9, up, cap: true }); k.plate({ a: [8, 88, 17], b: [10, 129, 13], up: [.35, .1, 1], w: 24, at: .45, root: .7, tip: .25, rise: 2.6, arc: 4, wrap: 3, th: 2.2, cr: LOW, shade: 1.1, seg: 4 }); k.plate({ a: [21, 92, 9], b: [24, 128, 4], up: [1, 0, .4], w: 26, at: .45, root: .7, tip: .2, rise: 2.4, arc: 3, wrap: 3, th: 2, cr: LOW, seg: 4 }); k.sym = false; k.plate({ a: [0, 84, 18], b: [0, 132, 15], up: [0, .1, 1], w: 22, at: .45, root: .7, tip: .2, rise: 3.4, arc: 5, wrap: 3, th: 2.2, cr: LOW, shade: 1.2, seg: 4 }); k.plate({ a: [0, 96, -16], b: [0, 146, -40], up: [0, -.4, -1], w: 24, at: .34, root: .7, rise: 6, arc: 2, wrap: 4, th: 3, cr: TIP, shade: 1.1 }); k.sym = true; k.plate({ a: [14, 98, -14], b: [25, 138, -28], up: [.7, -.3, -.7], w: 16, at: .34, root: .7, rise: 3, arc: 2, wrap: 2, th: 2, cr: TIP });
  return k.shade({ cell: .9, reach: 12 });
}
// 前腳下段：0＝肘、90＝腕（遊戲裡放大 1.3 倍）
export function fore() {
  const k = new Kit(67), C = curve([[0, -4, 0], [0, 26, 0], [0, 60, 0], [0, 93, 0]]), Q = curve([[13, 13, 0], [15.6, 15.4, 0], [13.2, 13, 0], [9.6, 9.6, 0]]), r = (u) => { const q = Q(u); return [q[0], q[1]]; }, up = [0, 0, 1]; k.sweep({ path: C, r, sides: 16, seg: 12, crease: false, kind: DARK, shade: .55, up, cap: true }); k.sym = true;
  scales(k, C, r, up, [[0, .36, 1.1], [.18, .36, 1.18], [.36, .34, 1.06], [.54, .33, 1.12], [.72, .3, 1]].map(([u, du, s], i) => ({ u, du, a: deg(...(i % 2 ? [0, 58, 116, 174] : [29, 87, 145])), w: 22 - i * 1.9, at: .42, root: .68, rise: 2, arc: 1.4, wrap: 1.6, th: 1.6, cr: LOW, shade: [s, .75], lift: 1.6 })));
  // 肘後往回翹的刺
  for (const [x, y, l, w] of [[15, 34, 46, 15], [16, 52, 40, 13], [14, 70, 34, 11]]) k.plate({ a: [x - 2, y, -5], b: [x + 9, y - l, -17], up: [1, .1, -.4], w, at: .32, root: .7, rise: 2.4, arc: 3, wrap: 1.6, th: 1.8, cr: TIP, shade: 1.1 }); k.plate({ a: [12, 30, 8], b: [14.4, 50, 7.6], up: [.8, 0, .55], w: 5, rise: .8, th: .8, glow: .5, cr: 1 });
  return k.shade({ cell: .7, reach: 9 });
}
export function palm() {
  const k = new Kit(71); k.sweep({ path: [[0, -5, 0], [0, 4, 0], [0, 26, 0]], r: (u) => [9.6 + u * 7, 9 - u * 2.4], sides: 14, seg: 6, crease: false, kind: DARK, shade: .55, up: [0, 0, 1], cap: true }); k.plate({ a: [0, -7, 9.4], b: [0, 21, 8.6], up: [0, 0, 1], w: 24, at: .42, root: .7, rise: 2, arc: 1.2, wrap: 2.4, th: 1.6, cr: LOW, shade: 1.15 }); k.sym = true;
  k.plate({ a: [9, -6, 6.6], b: [17, 20, 5], up: [.55, 0, 1], w: 17, at: .42, root: .7, rise: 1.8, arc: 1.4, wrap: 2, th: 1.6, cr: LOW }); k.plate({ a: [6, 12, 8.4], b: [4.5, 34, 6.4], up: [.1, .1, 1], w: 11, at: .4, root: .7, rise: 1.8, arc: 1, wrap: 1.4, th: 1.4, cr: LOW, shade: 1.1 }); k.plate({ a: [14.5, 12, 6.8], b: [13.5, 34, 5.4], up: [.3, .1, 1], w: 11, at: .4, root: .7, rise: 1.8, arc: 1, wrap: 1.4, th: 1.4, cr: LOW }); k.sym = false;
  // 手心：發光的核
  k.hull([[-15, 4, -5], [15, 4, -5], [-17, 24, -5], [17, 24, -5], [-9, 6, -8.4], [9, 6, -8.4], [-9, 23, -8.4], [9, 23, -8.4], [0, 2, -6], [0, 28, -6]], { shade: .7 }); k.sweep({ path: [[0, 15, -7], [0, 15, -11.4]], r: (u) => [8.6 - u * 1.8, 8.6 - u * 1.8], sides: 8, seg: 1, up: [0, 1, 0], glow: 1, cr: 1, cap: true }); k.sym = true; for (const y of [7, 15, 23]) k.plate({ a: [13, y + (y - 15) * .4, -8], b: [6.4, y, -11.6], up: [.4, 0, -1], w: 7, rise: 1, th: 1, cr: TIP });
  return k.shade({ cell: .5, reach: 7 });
}
export function joint() { const k = new Kit(73); k.sweep({ path: [[0, -2, 0], [0, 10, 0], [0, 21, 0]], r: () => [4.6, 4.6], sides: 10, seg: 4, crease: false, kind: DARK, shade: .6, up: [0, 0, 1], cap: true }); k.plate({ a: [0, -3, 3.4], b: [0, 22, 6], up: [0, 0, 1], w: 13, at: .4, root: .74, tip: .3, rise: 1.8, arc: 1, wrap: 2.2, th: 1.2, cr: LOW, shade: 1.15 }); k.sym = true; k.plate({ a: [4.6, -1, .6], b: [5.6, 20, 0], up: [1, 0, .1], w: 9, at: .4, root: .7, tip: .3, rise: 1, arc: .6, wrap: 1, th: 1, cr: LOW }); return k.shade({ cell: .35, reach: 4 }); }
// 指尖：一支彎彎的鋼爪
export function claw() { const k = new Kit(79); k.sweep({ path: [[0, -1, 0], [0, 6, 0], [0, 11, 0]], r: () => [5, 5], sides: 10, seg: 2, crease: false, kind: DARK, shade: .6, up: [0, 0, 1] }); k.plate({ a: [0, -3, 4.6], b: [0, 16, 8], up: [0, 0, 1], w: 14, at: .45, root: .74, tip: .2, rise: 2, arc: 1, wrap: 2.6, th: 1.4, cr: TIP, shade: 1.1 }); k.sweep({ path: [[0, 5, 1], [0, 19, 5], [0, 35, 1], [0, 46, -12]], r: (u) => { const q = (1 - u) ** .62; return [4.8 * q + .08, 6.4 * q + .08]; }, sides: 8, seg: 16, up: [0, 0, 1], kind: CLAW, shade: (u) => .55 + u * .6 }); return k.shade({ cell: .35, reach: 4 }); }
// 背上的散熱片：一把後掠的刀，中間整片發光。高約 46
export function fin() {
  const k = new Kit(83); k.hull([[-7, 0, 20], [7, 0, 20], [-8, 0, -18], [8, 0, -18], [-4.4, 7, 16], [4.4, 7, 16], [-4.4, 7, -14], [4.4, 7, -14]], { shade: 1 }); k.sweep({ path: [[0, 4, 14], [0, 26, 8], [0, 52, -12]], r: (u) => [2.6 * (1 - u) + .2, 3.4 * (1 - u) + .3], sides: 4, seg: 10, up: [1, 0, 0], cr: (u) => .15 + u * .8, shade: 1.1 }); k.sweep({ path: [[0, 4, -13], [0, 24, -12], [0, 52, -12]], r: (u) => [2.4 * (1 - u) + .2, 2.8 * (1 - u) + .3], sides: 4, seg: 8, up: [1, 0, 0], cr: (u) => .15 + u * .8, shade: 1 });
  k.hull([[-1.5, 5, 13], [1.5, 5, 13], [-1.5, 5, -12], [1.5, 5, -12], [-.8, 25, 7], [.8, 25, 7], [-.3, 47, -9], [.3, 47, -9], [-.8, 25, -11.6], [.8, 25, -11.6]], { glow: 1, cr: 1, line: 0 }); k.sym = true; for (let i = 0; i < 3; i++) { const y = 13 + i * 9; k.sweep({ path: [[1.5 - i * .2, y, 11 - i * 3.4], [1.4 - i * .2, y - 2, -12]], r: () => [.5, .6], sides: 4, seg: 1, shade: .7 }); } k.plate({ a: [7, 1, 14], b: [5, 11, -24], up: [1, .5, 0], w: 9, rise: 1.4, th: 1.2, cr: TIP, shade: 1.1 }); return k.shade({ cell: .6, reach: 7, floor: .3 });
}
// 散熱片打掉以後剩下的焦黑斷口
export function stub() { const k = new Kit(89); k.hull([[-7, 0, 20], [7, 0, 20], [-8, 0, -18], [8, 0, -18], [-4.4, 7, 16], [4.4, 7, 16], [-4.4, 7, -14], [4.4, 7, -14]], { shade: .35 }); for (let i = 0; i < 7; i++) { const z = 14 - i * 4.4, h = 5 + k.rnd() * 9; k.sweep({ path: [[k.rnd() * 3 - 1.5, 5, z], [k.rnd() * 5 - 2.5, 6 + h, z - 2 - k.rnd() * 4]], r: (u) => [1.6 * (1 - u) + .1, 2.2 * (1 - u) + .1], sides: 4, seg: 2, shade: .4, cr: .3 }); } return k.shade({ cell: .6, reach: 6 }); }
