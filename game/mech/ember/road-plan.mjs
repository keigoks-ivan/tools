// 第四章「撤退」：一條三公里的山路。樹林 → 廢棄的山村 → 懸崖 → 隧道；高度、波次都在這裡，不開瀏覽器就能檢查
import { noise2 } from './shore-plan.mjs';
export { noise2 };
export const ROAD = { z0: -260, z1: 3240, half: 4.7, portal: 3000, stop: 3042, village: 850, cliff: 1010 };
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const cx = (z) => { const k = 1 - sm(2860, 2960, z), v = sm(630, 775, z) * (1 - sm(915, 1080, z)); return (26 * Math.sin(z / 230) + 9 * Math.sin(z / 97 + 1.3)) * k * (1 - v) + 8 * v; };
export const gy = (z) => { const t = clamp(z, -260, 2900); return .034 * Math.max(0, t - 120) * sm(120, 420, t) + 1.6 * Math.sin(z / 150) * (1 - sm(2700, 2900, z)) * (1 - sm(720, 780, z) * (1 - sm(930, 990, z))); };
export const slopeX = (z) => (cx(z + .5) - cx(z - .5)), slopeY = (z) => (gy(z + .5) - gy(z - .5));
const fbm = (x, z) => noise2(x * .012, z * .012) * .55 + noise2(x * .034 + 7, z * .034) * .28 + noise2(x * .11, z * .11 + 3) * .17;
export const cliffAt = (z) => sm(980, 1080, z), closeAt = (z) => sm(2880, 2985, z), hill = (z) => sm(2998.5, 3001.5, z) * 12 + sm(3000, 3090, z) * 46;
// d＝離路中央多遠：正的那邊是山，負的那邊在懸崖段往下掉
export function shape(d, z) {
  const a = Math.abs(d), n = fbm(d + 300, z), v = sm(740, 790, z) * (1 - sm(925, 985, z)), c = cliffAt(z), out = Math.max(0, a - 7.2);
  const ditch = -.32 * sm(5.0, 6.4, a) * (1 - sm(6.6, 8.6, a)), berm = .22 * sm(4.5, 5.4, a) * (1 - sm(5.4, 6.6, a));
  const wood = (d > 0 ? .20 : .07) * Math.min(out, 60) * (.35 + n * 1.3) + out * .02 + sm(40, 190, a) * n * (d > 0 ? 62 : 40) + (noise2(d * .2, z * .2) - .5) * sm(7, 16, a) * 1.1;
  const flat = sm(38, 120, a) * n * 46 + (noise2(d * .16, z * .16) - .5) * sm(6, 12, a) * .5, crag = noise2(d * .09, z * .055 + 9) * .6 + noise2(d * .24, z * .19) * .4;
  const up = out < .01 ? 0 : Math.min(out * 1.75, 15 + out * .62) * (.62 + crag * .75) + sm(60, 200, a) * n * 70, k = closeAt(z), fall = -Math.min(out * 1.55, 26 + out * .42) * (.72 + crag * .5) * (1 - sm(90, 150, a)) + sm(105, 230, a) * (n * 95 - 6) - 34 * sm(20, 90, a) * (1 - sm(90, 150, a));
  const steep = d > 0 ? up : fall * (1 - k) + up * k, base = (wood * (1 - v) + flat * v) * (1 - c) + steep * c; return base + ditch + berm;
}
export const inTunnel = (d, z) => z > ROAD.portal - .5 && Math.abs(d) < 9.35;
export const height = (x, z) => { const d = x - cx(z); return gy(z) + (inTunnel(d, z) ? 0 : shape(d, z) + (z > 2998 ? hill(z) * sm(8.6, 10.5, Math.abs(d)) : 0)); };
// 隧道上面那一塊山
export const lid = (x, z) => gy(z) + shape(x - cx(z), z) * sm(0, 1, Math.abs(x - cx(z)) / 9.35) + hill(z) - .4;

// ---- 節奏：卡車開到哪裡、來什麼
export const TRUCK = { run: 15.5, cliff: 14.5, foe: 11.5, gun: [0, 1.36, -1.95], seatY: 1.02 };
export const WAVES = [   // chase 在後面掃射、side 開到旁邊、ram 直接撞上來
  { z: 14, cars: ['chase', 'chase'] }, { z: 130, cars: ['ram', 'chase'] }, { z: 235, cars: ['side', 'chase', 'chase'] }, { z: 365, cars: ['ram', 'side', 'chase'] }, { z: 490, cars: ['chase', 'ram', 'chase', 'side'] }, { z: 615, cars: ['ram', 'ram', 'chase'] },
  { z: 1000, air: 1 }, { z: 1090, air: 2 }, { z: 1220, cars: ['chase', 'ram'], air: 1 }, { z: 1360, air: 2, cars: ['side'] }, { z: 1500, air: 3 }, { z: 1620, cars: ['chase', 'ram'], air: 1 },
  { z: 2010, cars: ['chase', 'side'] }, { z: 2200, air: 2 }, { z: 2490, cars: ['ram', 'chase'] }, { z: 2640, air: 2 },
];
export const VILLAGE = {
  houses: [['house1', 15.5, 806, -1.5], ['house2', 17, 829, -1.62], ['house0', 15, 852, -1.5], ['house3', 16, 874, -1.66], ['house2', 17, 900, -1.55], ['house3', -15.5, 800, 1.6], ['house0', -16, 822, 1.52], ['house1', -16.5, 846, 1.64], ['house2', -17.5, 872, 1.55], ['house1', -16, 898, 1.5], ['house0', 33, 838, .4], ['house3', -34, 860, 2.6], ['house2', 35, 884, 1.1], ['house0', -33, 818, .3], ['house1', 6, 760, .1]],
  // 等著上車的弟兄：從哪裡跑出來、第幾秒
  men: [[9.5, 863, 1.5], [-9.5, 858, 6], [9.4, 840.5, 11.5], [-9.8, 834, 17], [9.6, 818, 23]],
  // 敵軍站的地方（躲在矮牆、屋角後面）：[離路中央, z, 第幾秒出來]
  foes: [[-6.4, 812, 2.5], [6.6, 806, 4], [-10.2, 811.5, 7.5], [10, 817, 9], [3.2, 800, 12], [-3.4, 798, 13.5], [-7.4, 789, 17], [7, 792, 18.5], [-10.4, 835, 21], [10.2, 795, 23.5], [0, 794, 26], [-6.8, 806, 28]],
  walls: [[-6.4, 814.2, 0], [6.6, 808.2, .05], [3.2, 802.2, -.1], [-3.4, 800.2, .08], [-7.4, 791.2, 0], [7, 794.2, -.06], [-6.4, 876, 0], [5.4, 872, .05], [3.6, 882, 0], [-5.6, 890, .06], [-7, 903, 0], [6.5, 901, -.05], [3.4, 908, .04], [-5.2, 919, 0], [4.8, 921, 0], [-4.6, 866, .05], [4, 861.5, 0], [10.4, 891, 0], [-9.6, 912, .1]], cars: [{ t: 10, d: -2.6, z: 788 }, { t: 24, d: 2.6, z: 783 }], leave: 31 };
// 出村子的路被堵住：下車，自己走過去打通。foes＝[離路中央, z, 種類]；at＝走到多北這一批才出來
export const FORT = { z: 850, blocks: [[1.6, 938, 3.5], [-2.9, 943, 2.8]], back: [-3.2, 846], waves: [
  { at: 0, foes: [[-6.4, 879.5, 'trooper'], [5.4, 875.5, 'trooper'], [0, 889, 'shield'], [-5.6, 893.5, 'trooper'], [10.4, 894, 'trooper']] },
  { at: 870, foes: [[-7, 906.5, 'trooper'], [6.5, 904.5, 'trooper'], [3.4, 911, 'officer'], [-9.6, 915, 'trooper'], [-1, 916, 'shield']] },
  { at: 893, foes: [[-5.2, 922.5, 'trooper'], [4.8, 924.5, 'officer'], [-7.4, 930, 'trooper'], [7.2, 931, 'trooper'], [0, 933, 'trooper']] }] };
// 懸崖上的封鎖線：車停住，前面、天上一起來。foes＝[離路中央, z, 第幾秒]
export const GATE = { stop: 1556, blocks: [[-2.5, 1612, 2.8], [1.5, 1617, 3.5], [3.3, 1607, 3.0]], air: [6, 9, 24, 27], rear: [15, 33], foes: [[-3.6, 1598, .5], [3.8, 1596, 1.5], [.4, 1601, 3], [-1.4, 1590, 7], [4.2, 1588, 9], [-4, 1586, 12], [2, 1594, 15], [-2.6, 1599, 18], [.8, 1584, 21], [4, 1600, 24], [-3.8, 1592, 27], [1.4, 1603, 30]] };
export const TANKERS = [2090, 2400], FOE = { from: 1790, gap: 37, near: 23, need: 15, wind: 3.6, rest: 3.4 };
export const LAST = { men: 13, need: 16, wait: 12 };
export const ORDER = ['start', 'village', 'fort', 'cliff', 'gate', 'foe', 'rock', 'end'], FROM = { start: 0, village: 735, fort: 850, cliff: 965, gate: 1470, foe: 1755, rock: 2890, end: 3042 };
