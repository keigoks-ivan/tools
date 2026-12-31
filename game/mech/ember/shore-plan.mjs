// 搶灘的地圖：海在 -Z、陸地在 +Z。高度、海堤、壕溝、掩體、衝鋒的路線都在這裡（不碰畫面，測試直接讀）
export const SHORE = { x: 46, z0: -110, z1: 139 }, SEA = 1.0, LAND = 6.9, TRENCH = 4.9, TOP = 10.6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x, z) { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
// 砲彈坑：[x, z, 半徑, 深]
export const CRATERS = [[-9, 10, 3.2, .9], [7, 17, 3.8, 1.1], [-20, 21, 3.0, .8], [21, 12, 3.4, .9], [-3, 28, 3.4, 1.0], [14, 33, 4.2, 1.2], [-14, 38, 3.8, 1.1], [27, 40, 3.2, .9], [4, 46, 3.4, 1.0], [-27, 47, 3.6, 1.0], [-7, 55, 3.2, .9], [18, 57, 3.6, 1.0], [32, 25, 3.0, .8], [-34, 30, 3.4, .9], [-31, 8, 2.8, .7], [36, 55, 3.2, .8], [-19, 61, 3.0, .8], [9, 64, 2.8, .7]];
// 壕溝：寬 2.8 公尺，直角相接 [x0, x1, z0, z1]
export const TRENCHES = [[-1.4, 1.4, 74.2, 88], [-26.6, 26.6, 88, 90.8], [-16.8, -14, 90.8, 104.8], [14, 16.8, 90.8, 104.8], [-16.8, 16.8, 104.8, 107.6], [-5.6, 5.6, 107.6, 113.2], [-1.4, 1.4, 113.2, 127.4]];
export const PLAT = [-7, 7, 127.4, 137.2];
export const inTrench = (x, z, m = 0) => TRENCHES.some((t) => x > t[0] - m && x < t[1] + m && z > t[2] - m && z < t[3] + m), inPlat = (x, z, m = 0) => x > PLAT[0] - m && x < PLAT[1] + m && z > PLAT[2] - m && z < PLAT[3] + m;
export const WALL_Z = 73.4, GAP_X = 0;
const SLOPE = [[-34, 0], [-14, .42], [-4, .93], [5, 1.36], [20, 2.1], [45, 3.0], [72, 3.62], [90, 3.62]], line = (z) => { if (z <= SLOPE[0][0]) return 0; for (let i = 1; i < SLOPE.length; i++) if (z < SLOPE[i][0]) { const [a, p] = SLOPE[i - 1], [b, q] = SLOPE[i]; return p + (q - p) * (z - a) / (b - a); } return 3.62; }, beach = (z) => (line(z - 3) + line(z) * 2 + line(z + 3)) / 4;   // 一路往上，水邊最平
export function land(z) { return LAND + sm(110, 126, z) * (TOP - LAND); }
export function height(x, z) {
  if (z >= 72.9) {
    if (inPlat(x, z)) return TOP; if (inTrench(x, z)) return z > 113.2 ? TRENCH + (TOP - TRENCH) * clamp((z - 113.2) / 14.2, 0, 1) : TRENCH;
    if (z < 74.4 && Math.abs(x - GAP_X) < 1.7) return 3.66 + (TRENCH - 3.66) * clamp((z - 70) / 4.4, 0, 1);
    return land(z) + (noise2(x * .16, z * .16) - .5) * .5 * sm(74, 80, z) + (noise2(x * .6, z * .6) - .5) * .16;
  }
  let h = beach(z) + (Math.abs(x - GAP_X) < 2.2 ? sm(69.4, 72.9, z) * .72 : 0); const k = sm(2, 14, z) * (1 - sm(66, 72, z)); h += k * ((noise2(x * .11 + 4, z * .11) - .5) * .55 + (noise2(x * .5, z * .5 + 9) - .5) * .12);
  for (const [cx, cz, r, d] of CRATERS) { const q = Math.hypot(x - cx, z - cz) / r; if (q < 1.45) h += q < 1 ? -d * (1 - q * q) + .26 * d * q * q : .26 * d * (1 - (q - 1) / .45) ** 2; }
  return Math.max(z > 4 ? SEA + .24 : 0, h);   // 彈坑裡只積一點水，不會挖到海平面下
}
// 掩體：[種類, x, z, 轉向]。前進的三條線在 LINES
export const COVER = [['hedge', -6, 8, .3], ['hedge', 5, 9, 1.4], ['hedge', -17, 12, 2.2], ['hedge', 15, 20, .8], ['hedge', 28, 18, 1.1], ['hedge', -27, 16, .2], ['hedge', -10, 30, 1.8], ['hedge', 9, 38, .5], ['hedge', -22, 33, .9], ['hedge', 24, 48, 2.0], ['hedge', -3, 51, 1.2], ['hedge', -30, 56, .4], ['hedge', 33, 34, 1.6],
  ['tetra', -13, 17, .5], ['tetra', 11, 14, 2.1], ['tetra', 21, 27, .2], ['tetra', -5, 36, 1.1], ['tetra', -18, 48, 2.6], ['tetra', 15, 46, .9], ['tetra', 5, 58, 1.9], ['tetra', -12, 62, .3], ['tetra', 27, 60, 1.4], ['tetra', -35, 42, 2.0]];
// 灘上的大東西：燒掉的坦克、擱淺的登陸艇
export const HULKS = [['tank', -.8, 25.5, .5], ['tank', -15.5, 41.5, -.35], ['craft', 25, 3, .24], ['craft', -30, 1, -.18], ['tank', 20, 52, 2.6]];
// 互相掩護的三段：黑犬蹲的位置、你衝過去要到的位置、壓著這一段的碉堡
export const LEGS = [{ dog: [-10, 28.4], you: [-4.6, 21.6], nest: 1 }, { dog: [-14.0, 38.2], you: [-11.4, 39.4], nest: 0 }, { dog: [3.6, 70.2], you: [-3.4, 70.6], nest: 1 }];
export const NESTS = [{ x: -23, z: 79.5, ry: .16 }, { x: 13, z: 79.5, ry: -.08 }, { x: 33, z: 80, ry: -.26 }].map((n, i) => ({ ...n, i, y: LAND + 2.05, base: LAND - .15 }));
export const MG = { every: .075, speed: 150, dmg: 9, spread: .020, sweep: 1.5, need: 1, decay: .30, hit: .24, blind: 4.2 };
// 你在這條線之前，友軍也不會超過（z）
export const FRONT = [17, 27, 44, 70];
// 一大群人衝過壕溝：橫的跳過去（回傳離地多高），直的繞開
export const LADDERS = { z0: 71.7, z1: 74.3, lean: 1.0, y: 7.42, at: [-43, -40, -37, -34, -31, -16.2, -13, -9.8, 19.8, 22.4, 25, 40.6, 43.4] };
const HOPS = [[-27.2, 27.2, 88, 90.8], [-17.4, 17.4, 104.8, 107.6]];
export function leap(x, z) { for (const [x0, x1, z0, z1] of HOPS) if (x > x0 && x < x1 && z > z0 - .8 && z < z1 + .8) return Math.sin(Math.PI * (z - z0 + .8) / (z1 - z0 + 1.6)) * .55; return 0; }
export function standAt(x, z) { for (const [x0, x1, z0, z1] of HOPS) if (x > x0 && x < x1 && z > z0 - 1.4 && z < z1 + 1.4) return z0 - 1.5; return z; }
export const CHARGE = { n: 130, speed: 5.4, lanes: 78, fallRate: .05 };
// 反攻：敵人從左邊的荒地衝過來，你在左側壕溝用機槍擋。x：他們停下來開火的距離；z：正面多寬
export const HOLD = { x: -17.4, y: LAND + .98, z: 98, n: 140, waves: 5, gap: 9.5, from: [-84, -75], to: [-36, -18], wide: [84, 113], every: .075, dmg: 6 };
// 敵方坦克：從右邊開過來，停下來就對著砲台開砲 [停車的 x, z, 第幾批]
export const ARMOR = { from: 132, speed: 8.5, reload: .85, hp: 1, dmg: 15, every: 5.2, at: [[52, 122, 0], [60, 112, 0], [64, 126, 1], [54, 134, 1], [68, 116, 1], [58, 106, 2], [70, 132, 2], [62, 120, 2], [50, 113, 2], [54, 128, 3], [62, 109, 3], [72, 122, 3], [48, 118, 3]] };
export const FIGHTS = [{ at: 84, foes: [['trooper', -8, 89.4], ['trooper', 8, 89.4], ['trooper', -14, 89.4], ['officer', 13, 89.4]] }, { at: 88, foes: [['trooper', -22, 89.4], ['trooper', 22, 89.4], ['officer', -19, 89.4], ['trooper', 18, 89.4]] }, { at: 88.4, foes: [['trooper', -15.4, 99], ['trooper', -15.4, 102], ['shield', -15.4, 95], ['trooper', 15.4, 99], ['shield', 15.4, 95]] }, { at: 96, held: true, foes: [['trooper', -3, 106.2], ['trooper', 4, 106.2], ['shield', 0, 106.2], ['trooper', 13, 106.2]] }, { at: 104, held: true, foes: [['trooper', -9, 106.2], ['trooper', 9, 106.2], ['shield', 0, 108], ['officer', 4, 111], ['trooper', -4, 111]] }];
export const GUN = { x: 0, z: 131.6, y: TOP, shots: 8, reload: 1.9, speed: 260 };
// 直的壕溝牆：把每段矩形的邊切掉和別段相接的部分。回傳 [x0, x1, z0, z1]（牆厚 .3，往外長）
export function trenchWalls(step = .7) {
  const out = [], rects = [...TRENCHES, PLAT], open = (x, z) => rects.some((t) => x > t[0] && x < t[1] && z > t[2] && z < t[3]) || z < 74.3 && Math.abs(x) < 1.8, e = .05;
  for (const [x0, x1, z0, z1] of rects) for (const [ax, w] of [['z', x0], ['z', x1], ['x', z0], ['x', z1]]) {
    const a = ax === 'z' ? z0 : x0, b = ax === 'z' ? z1 : x1, s = (w === x0 || w === z0) && w !== (ax === 'z' ? x1 : z1) ? -1 : 1, n = Math.round((b - a) / step); let from = null;
    for (let i = 0; i <= n; i++) { const c = a + (i + .5) * (b - a) / n, shut = i < n && !(ax === 'z' ? open(w + s * e, c) : open(c, w + s * e)); if (shut && from === null) from = a + i * (b - a) / n; if (!shut && from !== null) { const to = a + i * (b - a) / n; out.push(ax === 'z' ? { ax, s, w, a: from, b: to } : { ax, s, w, a: from, b: to }); from = null; } }
  }
  return out;
}
// 往某點打、又要剛好打中：拋物線
export function lob(from, to, T, g = 9.8) { return { x: (to.x - from.x) / T, y: (to.y - from.y) / T + g * T / 2, z: (to.z - from.z) / T }; }
