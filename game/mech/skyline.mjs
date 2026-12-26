// 市政大街：第 10 關專用的長條城區。由東往西（−x）一路打進市中心：
//   東郊街屋 → 運河大道（南側就是水面）→ 斜張橋跨運河 → 西岸橋頭 → 辦公街（地面封死，從樓間飛過去）→ 超高層峽谷 → 市政廳 → 市政廣場。
//   樓房與路面用 env.js 市區那一套，一般街道物件用 dressAvenue；運河、橋、市政廳、廣場由這裡蓋。
import { dressAvenue, avenueHeight } from './avenue.mjs';
import { parkedCars } from './street-kit.mjs';
import { RIVER, RIVER_LEVEL } from './battlefields.js';
import { harborWater } from './urban.js';
import * as THREE from 'three';

const B = 120, HALL = { x: -900, z: -60 }, BRIDGE = { x: 780, half: 42 }, BLOCK = 216;
export const SKYLINE = {
  half: 1800, side: 240,
  bounds: { x0: -1755, x1: 1745, z0: -236, z1: 236 },
  roads: { i0: -14, i1: 14, j0: -1, j1: 1 },
  decks: [],
  plaza: { x: -1560, z: 0 },
  yard: () => false,
  open: (x, z) => PLAZA(x, z, 124) || Math.abs(x - BRIDGE.x) < 58 || Math.abs(x - BLOCK) < 26,
  tree: (x) => (x > 1440 ? 2 : x > 660 ? 1 : x > 420 ? 0 : x > -1080 ? 1 : 0),   // 東郊樟樹、運河邊與高樓區銀杏、廣場前櫸樹
};
const PLAZA = (x, z, r = 118) => Math.abs(x - SKYLINE.plaza.x) < r && Math.abs(z - SKYLINE.plaza.z) < r;
const wet = (x0, x1, z0, z1, m = 6) => RIVER.some((q) => x0 < q.x1 + m && x1 > q.x0 - m && z0 < q.z1 + m && z1 > q.z0 - m);
export const skylineHeight = avenueHeight;

export function skylinePlan() {
  const cells = [];
  for (let bi = -SKYLINE.half / B; bi < SKYLINE.half / B; bi++) for (let bj = -2; bj < 2; bj++) {
    const x = (bi + .5) * B, z = (bj + .5) * B;
    if (!wet(x - 40, x + 40, z - 40, z + 40, 0) && !(x === HALL.x && z === HALL.z)) cells.push([bi, bj]);
  }
  return {
    strip: SKYLINE, seed: 9241, chunks: 10, cells, half: SKYLINE.half,
    chunkOf: (x) => Math.min(9, Math.max(0, Math.floor((x + SKYLINE.half) / (2 * SKYLINE.half) * 10))),
    kind(bi, bj, roll) {
      const x = (bi + .5) * B, z = (bj + .5) * B;
      if (PLAZA(x, z)) return 'plaza';
      if (x === 660) return 'park';   // 橋頭的河濱公園
      if (x > 1320) return roll < .1 ? 'park' : roll < .24 ? 'ruin' : 'build';
      if (x > 840) return roll < .2 ? 'park' : roll < .34 ? 'ruin' : 'build';
      if (x < -1200) return roll < .3 ? 'park' : 'build';
      return roll < .05 ? 'park' : roll < .16 ? 'ruin' : 'build';
    },
    // 天際線：過橋後一路拔高，辦公街到天際航道最高，市政廳前降下來
    scale(x) { return x > 660 ? .5 : x > -720 ? .8 + .55 * Math.sin(Math.max(0, Math.min(1, (660 - x) / 1380)) * Math.PI) : .55; },
    district: (x) => (x > 1320 ? 'old' : x > 840 ? 'east' : 'core'),
    lots: () => null,
    clear: (x0, x1, z0, z1) => wet(x0, x1, z0, z1),
    reserve: (x0, x1, z0, z1) => (x0 < SKYLINE.half + 20 && x1 > -SKYLINE.half - 20 && z0 < SKYLINE.side + 8 && z1 > -SKYLINE.side - 8) || wet(x0, x1, z0, z1, 16),
  };
}

export function dressSkyline(world, kit, plan, r) {
  const { GeoBucket, addBox, architecturalMaterial } = kit, out = dressAvenue(world, kit, plan, r), solid = new GeoBucket(), glow = new GeoBucket(), scene = world.scene;
  const box = (x, y, z, sx, sy, sz, c, s = 4, b = solid) => addBox(b, x - sx / 2, x + sx / 2, y - sy / 2, y + sy / 2, z - sz / 2, z + sz / 2, c, s);
  const wall = (x0, x1, z0, z1, top, bottom) => world.addCollider({ x0, x1, z0, z1, top, ...(bottom === undefined ? {} : { bottom }) });
  // 圓柱與斜桿：n 邊，十邊以上用平滑法線
  const rod = (a, b, r0, c, r1 = r0, n = 6) => {
    const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b), t = D.clone().sub(A).normalize(), u = (Math.abs(t.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).cross(t).normalize(), v = t.clone().cross(u), l = A.distanceTo(D) / 4;
    const N = (i) => u.clone().multiplyScalar(Math.cos(i * 2 * Math.PI / n)).addScaledVector(v, Math.sin(i * 2 * Math.PI / n)), P = (p, i, R) => p.clone().addScaledVector(N(i), R).toArray();
    for (let i = 0; i < n; i++) {
      const k = solid.n.length; solid.quad(P(A, i, r0), P(A, i + 1, r0), P(D, i + 1, r1), P(D, i, r1), N(i + .5).toArray(), [[0, 0], [.4, 0], [.4, l], [0, l]], c);
      if (n >= 10) solid.n.splice(k, 12, ...N(i).toArray(), ...N(i + 1).toArray(), ...N(i + 1).toArray(), ...N(i).toArray());
    }
  };
  const stone = [.37, .355, .325, .3, 8], conc = [.56, .56, .53, .1, 1], oxide = [.50, .13, .08, .1, 2], steel = [.34, .38, .40, .1, 2], dark = [.12, .14, .15, 0, 2], pale = [.43, .41, .37, .3, 1], glass = [.07, .12, .15, 0, 4], amber = [1.25, .72, .30];

  // ---- 運河：水面、護岸、欄杆、階梯狀的親水步道
  const water = harborWater('z', 100000);
  for (const q of RIVER) {
    const g = new THREE.PlaneGeometry(q.x1 - q.x0, q.z1 - q.z0).rotateX(-Math.PI / 2).translate((q.x0 + q.x1) / 2, RIVER_LEVEL, (q.z0 + q.z1) / 2);
    const m = new THREE.Mesh(g, water); m.name = 'skyline-canal'; m.receiveShadow = true; m.userData.noAO = true; m.onBeforeRender = () => { water.userData.seaTime.value = performance.now() * .001; }; scene.add(m);
  }
  const inside = (x, z) => RIVER.some((q) => x > q.x0 + .1 && x < q.x1 - .1 && z > q.z0 + .1 && z < q.z1 - .1);
  // 一段護岸：沿 along 軸，(x,z) 是水陸交界，s 指向陸地
  const bank = (x, z, L, alongX, s) => {
    const ox = alongX ? 0 : s, oz = alongX ? s : 0, sx = alongX ? L : 1, sz = alongX ? 1 : L;
    box(x + ox * .3, -3.2, z + oz * .3, alongX ? L : 1.4, 6.6, alongX ? 1.4 : L, conc, 3);
    box(x + ox * .4, .72, z + oz * .4, alongX ? L : .9, 1.35, alongX ? .9 : L, conc, 3); box(x + ox * .4, 1.46, z + oz * .4, alongX ? L : 1.15, .16, alongX ? 1.15 : L, stone, 2);
    box(x - ox * 1.4, RIVER_LEVEL + .15, z - oz * 1.4, alongX ? L : 2.6, .5, alongX ? 2.6 : L, [.42, .42, .39, .3, 1], 2);
    for (const h of [2.1, 2.7]) box(x + ox * .4, h, z + oz * .4, sx === L ? L : .09, .09, sz === L ? L : .09, steel);
    for (let k = -L / 2 + 1; k < L / 2; k += 2.5) box(x + ox * .4 + (alongX ? k : 0), 2.1, z + oz * .4 + (alongX ? 0 : k), .12, 1.2, .12, steel);
    wall(x + ox * .4 - (alongX ? L / 2 : .6), x + ox * .4 + (alongX ? L / 2 : .6), z + oz * .4 - (alongX ? .6 : L / 2), z + oz * .4 + (alongX ? .6 : L / 2), 2.8);
  };
  const nearRow = (t) => Math.abs(t - B * Math.round(t / B)) < 17;
  for (const q of RIVER) {
    for (let z = q.z0 + 5; z < q.z1; z += 10) for (const [x, s] of [[q.x0, -1], [q.x1, 1]]) if (!inside(x + s * .5, z) && !(q.v && Math.abs(z) < 260 && nearRow(z))) bank(x, z, 10, false, s);
    for (let x = q.x0 + 5; x < q.x1; x += 10) for (const [z, s] of [[q.z0, -1], [q.z1, 1]]) if (Math.abs(z) < 800 && !inside(x, z + s * .5) && !(!q.v && nearRow(x))) bank(x, z, 10, true, s);
  }
  // 橋面：路面沿用地形，這裡補橋體、橋墩、欄杆。row＝沿 x 的車道
  const deck = (x, z, L, alongX, main) => {
    const W = 34, at = (u, y, v, su, sy, sv, c, s) => box(x + (alongX ? u : v), y, z + (alongX ? v : u), alongX ? su : sv, sy, alongX ? sv : su, c, s);
    at(0, -.75, 0, L + 1, 1.3, W, conc); for (const v of [-13, -4.5, 4.5, 13]) at(0, -2, v, L, 1.4, 1.1, main ? oxide : steel);
    for (const s of [-1, 1]) { at(0, .55, s * 16.6, L, 1.1, .5, main ? oxide : conc); at(0, 1.35, s * 16.6, L, .12, .3, steel); for (let u = -L / 2 + 1; u < L / 2; u += 3) at(u, 1.2, s * 16.6, .14, .5, .14, steel); }
    if (!main) for (const u of [-L / 5, L / 5]) { at(u, -4.4, 0, 2.2, 5, W - 6, conc); at(u, -1.7, 0, 3, .9, W - 2, conc); }
    for (const s of [-1, 1]) wall(...(alongX ? [x - L / 2, x + L / 2, z + s * 16.6 - .4, z + s * 16.6 + .4] : [x + s * 16.6 - .4, x + s * 16.6 + .4, z - L / 2, z + L / 2]), 2.2);
  };
  for (const q of RIVER) {
    if (q.v) for (let j = -2; j <= 2; j++) { const z = j * B; if (z > q.z0 && z < q.z1) deck((q.x0 + q.x1) / 2, z, q.x1 - q.x0, true, j === 0); }
    else for (let x = Math.ceil(q.x0 / B) * B; x < q.x1; x += B) deck(x, (q.z0 + q.z1) / 2, q.z1 - q.z0, false, false);
  }
  // 斜張橋：河中央一對 96 公尺高的橋塔，向兩岸拉出扇形鋼索
  {
    const x = BRIDGE.x, H = 96;
    for (const s of [-1, 1]) {
      const foot = 21.5 * s, top = 9.5 * s;
      box(x, -3.4, foot, 15, 5.4, 9, conc, 3); box(x, -.4, foot, 11, .9, 6.5, conc, 3);
      for (let k = 0; k < 8; k++) {          // 塔柱往上收窄，分節
        const f = k / 8, g = (k + 1) / 8, zz = (t) => foot + (top - foot) * Math.min(1, t * 1.45), w = (t) => 5.6 - 2.6 * t;
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod([x + u * w(f) * .32, H * f, zz(f) + v * 1.05], [x + u * w(g) * .32, H * g, zz(g) + v * 1.05], .95, oxide, .9, 6);
        box(x, H * f + H / 16, (zz(f) + zz(g)) / 2, w(f) * .62, H / 8 + .4, 1.9, oxide); box(x, H * g, zz(g), w(g) * .9 + .7, .7, 3.7, [.36, .09, .06, .1, 2]);
      }
      wall(x - 5.5, x + 5.5, foot - 3.2, foot + 3.2, 9); box(x, H + 1.4, top, 2.6, 2.4, 2.8, steel); box(x, H + 3.6, top, .9, 1.4, .9, [2.6, .32, .16], 4, glow);
      for (const d of [-1, 1]) for (let k = 0; k < 11; k++) {
        const y = H - 5 - k * 3.1, u = 8 + k * 5.1, zt = foot + (top - foot) * Math.min(1, y / H * 1.45);
        rod([x + d * 1.2, y, zt], [x + d * (58 - u + 6), 1.5, 16.6 * s], .15, [.66, .66, .62, .1, 2], .15, 5); box(x + d * (58 - u + 6), 1.3, 16.6 * s, .9, 1.2, .9, dark);
      }
    }
    for (const y of [27, 62, 88]) { const w = y < 40 ? 27 : 19; box(x, y, 0, 3.2, 3.4, w + 1, oxide); box(x, y + 1.9, 0, 3.6, .4, w + 1.4, [.36, .09, .06, .1, 2]); wall(x - 1.7, x + 1.7, -w / 2, w / 2, y + 2, y - 1.8); }
    for (let u = -40; u <= 40; u += 10) for (const s of [-1, 1]) box(x + u, 1.75, 16.6 * s, .4, .35, .4, amber, 4, glow);
  }
  // 運河上的駁船與巡邏艇
  for (const [x, z, a, L] of [[766, -190, 0, 34], [1130, 196, 1, 38], [1262, 166, 1, 26], [1392, 420, 0, 40], [792, 70, 0, 24]]) {
    const at = (u, y, v, su, sy, sv, c) => box(x + (a ? u : v), y + RIVER_LEVEL, z + (a ? v : u), a ? su : sv, sy, a ? sv : su, c);
    at(0, .7, 0, L, 2.6, 8.4, [.17, .10, .08, .4, 2]); at(0, 2.05, 0, L + .3, .3, 8.8, [.28, .29, .28, .2, 2]); at(-L * .36, 3.9, 0, 5.6, 3.6, 5.4, pale); at(-L * .36 + 2.9, 4.5, 0, .1, 1.3, 4.4, glass); at(-L * .36, 5.9, 0, 6.4, .3, 6.2, oxide);
    for (let k = 0; k < 3; k++) at(-L * .1 + k * L * .19, 2.9, 0, L * .16, 1.6, 6.4, [[.30, .26, .20, .2, 1], [.20, .27, .24, .2, 2], [.34, .20, .11, .3, 2]][k]);
  }

  // ---- 辦公街口的封鎖線：倒下來的大樓骨架橫在三條街上，地面過不去
  for (let j = -1; j <= 1; j++) {
    const z = j * B, tilt = j ? 1 : -1;
    for (let k = 0; k < 7; k++) { const y = 2.4 + k * 2.9, w = 34 - k * 2.6, x = BLOCK + (r() - .5) * 7; box(x, y - 1.2, z + tilt * k * .8, 13 - k * .9, 1, w, [.40, .39, .36, .5, 1], 3); for (let q = 0; q < 5; q++) rod([x - 5 + r() * 10, y - 2, z + (r() - .5) * w], [x - 5 + r() * 10, y + 2.8, z + (r() - .5) * w], .5, q % 2 ? conc : [.30, .17, .10, .4, 2], .42, 5); }
    for (let k = 0; k < 26; k++) { const s = 1 + r() * 2.8; box(BLOCK + (r() - .5) * 30, s * .35, z + (r() - .5) * 34, s * 1.5, s * .8, s * 1.2, [.42 + r() * .1, .41 + r() * .08, .37, .5, 1], 2); }
    for (let k = 0; k < 9; k++) rod([BLOCK + (r() - .5) * 12, 14 + r() * 5, z + (r() - .5) * 24], [BLOCK + (r() - .5) * 26, 20 + r() * 6, z + (r() - .5) * 30], .11, [.26, .15, .10, .4, 2], .1, 4);
    wall(BLOCK - 7, BLOCK + 7, z - 17, z + 17, 21);
    for (const s of [-1, 1]) { box(BLOCK + 15, 3.4, z + s * 9, .5, 6.8, .5, steel); box(BLOCK + 15.3, 6.4, z + s * 9, .9, .9, .9, [2.8, .4, .16], 4, glow); }
  }

  // ---- 市政廳：石砌基座、列柱門廊、直條窗的主樓與屋頂停機坪。飛行路線從上面過
  {
    const { x, z } = HALL, H = 44;
    box(x, 1, z, 84, 2, 80, stone, 2); for (let k = 0; k < 4; k++) box(x, .25 + k * .5, z + 42.5 - k * 1.1, 46 - k * 1.5, .5, 2.4, stone, 2);
    box(x, 8, z - 2, 74, 12, 62, pale, 4); box(x, 14.4, z - 2, 77, 1, 65, stone, 2); box(x, 29, z - 4, 58, 28, 44, pale, 4); box(x, H - .6, z - 4, 61, 1.4, 47, stone, 2); wall(x - 37, x + 37, z - 33, z + 29, 15); wall(x - 29, x + 29, z - 26, z + 18, H);
    for (let k = -9; k <= 9; k++) for (const s of [-1, 1]) { box(x + k * 3.05, 29, z - 4 + s * 22.1, 1.9, 24, .3, glass); box(x + k * 3.05 + 1.52, 29, z - 4 + s * 22.4, .55, 27, .8, stone, 2); for (let f = 0; f < 6; f++) { box(x + k * 3.05, 19 + f * 4, z - 4 + s * 22.3, 1.9, .5, .3, steel); if (r() < .13) box(x + k * 3.05, 21 + f * 4, z - 4 + s * 22.28, 1.6, 2.6, .12, amber, 4, glow); } }
    for (let k = -6; k <= 6; k++) for (const s of [-1, 1]) { box(x + s * 29.1, 29, z - 4 + k * 3.2, .3, 24, 2, glass); box(x + s * 29.4, 29, z - 4 + k * 3.2 + 1.6, .8, 27, .55, stone, 2); for (let f = 0; f < 6; f++) box(x + s * 29.3, 19 + f * 4, z - 4 + k * 3.2, .3, .5, 2, steel); }
    for (let k = -5; k <= 5; k++) { rod([x + k * 6, 2, z + 34], [x + k * 6, 13, z + 34], 1.05, stone, .9, 14); box(x + k * 6, 2.4, z + 34, 2.8, .8, 2.8, stone, 2); box(x + k * 6, 12.9, z + 34, 2.6, .7, 2.6, stone, 2); box(x + k * 6 + 3, 7.4, z + 29.2, 3.6, 9, .3, glass); wall(x + k * 6 - 1, x + k * 6 + 1, z + 33, z + 35, 13); }
    box(x, 14.2, z + 32.6, 70, 2, 7.4, stone, 2); box(x, 15.5, z + 32.6, 72, .7, 8.6, pale, 2); for (let k = -10; k <= 10; k++) box(x + k * 3, 11.8, z + 29.4, 1.6, .3, .3, amber, 4, glow);
    rod([x, H + .1, z - 4], [x, H + .7, z - 4], 11, [.20, .21, .21, .1, 1], 11, 32); for (const [u, v, su, sv] of [[-3, 0, 1, 9], [3, 0, 1, 9], [0, 0, 5, 1]]) box(x + u, H + .75, z - 4 + v, su, .06, sv, [.78, .77, .70, 0, 6]);
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; box(x + Math.cos(a) * 11.4, H + .9, z - 4 + Math.sin(a) * 11.4, .5, .4, .5, amber, 4, glow); }
    for (const s of [-1, 1]) { box(x + s * 22, H + 2.4, z - 12, 9, 4.6, 12, [.40, .42, .42, .2, 2]); for (let k = 0; k < 4; k++) box(x + s * 22, H + 1.4 + k * 1.1, z - 5.9, 8, .4, .2, dark); }
    for (let k = -2; k <= 2; k++) { rod([x + k * 9, 0, z + 50], [x + k * 9, 21, z + 50], .16, steel, .1, 8); }
  }

  // ---- 市政廣場：扇形石板、外圈矮階、西側半圓列柱與議會堂。中央留給決戰
  {
    const P = SKYLINE.plaza;
    for (let k = 0; k < 9; k++) for (let i = 0; i < 40; i++) {
      const a = i * Math.PI / 20, a1 = a + Math.PI / 20, r0 = 6 + k * 12.4, r1 = r0 + 12.2, g = .82 + r() * .2, band = k % 3 === 2, c = band ? [.25 * g, .20 * g, .17 * g, .2, 8] : [.38 * g, .37 * g, .345 * g, .2, 8], q = (R, t) => [P.x + Math.cos(t) * R, .07 + k * .001, P.z + Math.sin(t) * R];
      const p = [q(r0, a1), q(r1, a1), q(r1, a), q(r0, a)]; if (p.some(([x, , z]) => Math.abs(z) < 14 && x > P.x + 60)) continue; solid.quad(...p, [0, 1, 0], p.map(([x, , z]) => [x / 3, z / 3]), c);
    }
    for (let i = 0; i <= 22; i++) {          // 半圓列柱：朝東敞開
      const a = Math.PI / 2 + i * Math.PI / 22, x = P.x + Math.cos(a) * 104, z = P.z + Math.sin(a) * 104; if (Math.abs(z) < 13) continue;
      rod([x, .3, z], [x, 17, z], 1.7, stone, 1.4, 16); box(x, .8, z, 4.6, 1.6, 4.6, stone, 2); box(x, 17.4, z, 4.4, 1, 4.4, stone, 2); wall(x - 1.7, x + 1.7, z - 1.7, z + 1.7, 17);
      box(x, 5.4, z, .5, .8, .5, amber, 4, glow);
    }
    for (let i = 0; i < 44; i++) { const a = Math.PI / 2 + i * Math.PI / 44, b = a + Math.PI / 44, q = (R, y, t) => [P.x + Math.cos(t) * R, y, P.z + Math.sin(t) * R];
      for (const [ra, rb, ya, yb, n] of [[101, 101, 18, 21.4, -1], [107, 107, 18, 21.4, 1]]) { const p = n > 0 ? [q(ra, ya, b), q(ra, ya, a), q(rb, yb, a), q(rb, yb, b)] : [q(ra, ya, a), q(ra, ya, b), q(rb, yb, b), q(rb, yb, a)]; solid.quad(...p, [Math.cos(a) * n, 0, Math.sin(a) * n], [[0, 0], [2, 0], [2, 1], [0, 1]], stone); }
      solid.quad(q(100.4, 21.4, b), q(107.6, 21.4, b), q(107.6, 21.4, a), q(100.4, 21.4, a), [0, 1, 0], [[0, 0], [2, 0], [2, 2], [0, 2]], pale); solid.quad(q(101, 18, a), q(107, 18, a), q(107, 18, b), q(101, 18, b), [0, -1, 0], [[0, 0], [2, 0], [2, 2], [0, 2]], stone); }
    for (const sx of [1]) for (const sz of [-1, 1]) for (let k = 0; k < 3; k++) { const x = P.x + sx * (58 + k * 13), z = P.z + sz * 96; rod([x, 0, z], [x, 18, z], .16, steel, .1, 8); box(x + 1.1, 16.2, z, 2.1, 2.6, .06, k === 1 ? [.66, .64, .60] : [.13, .22, .34]); }
    // 議會堂：廣場西端的收尾，圓頂
    const x = -1772, z = 0; box(x, 13, z, 26, 26, 96, pale, 4); box(x, 26.6, z, 28.5, 1.4, 99, stone, 2); wall(x - 13, x + 13, z - 48, z + 48, 27);
    for (let k = -7; k <= 7; k++) { box(x + 13.2, 13, z + k * 6.2, .4, 17, 3.2, glass); box(x + 13.5, 13.4, z + k * 6.2 + 3.1, 1.1, 24, 1.2, stone, 2); for (let f = 0; f < 4; f++) { box(x + 13.45, 6.5 + f * 4.6, z + k * 6.2, .3, .5, 3.2, steel); if (r() < .45) box(x + 13.42, 8.8 + f * 4.6, z + k * 6.2, .12, 2.8, 2.7, amber, 4, glow); } }
    rod([x, 27, z], [x, 35, z], 15, stone, 15, 36); const copper = [.24, .42, .37, .15, 2]; for (let k = 0; k < 7; k++) { const a = k * Math.PI / 14, b = (k + 1) * Math.PI / 14; rod([x, 35 + 15 * Math.sin(a), z], [x, 35 + 15 * Math.sin(b), z], 15.6 * Math.cos(a), copper, Math.max(.3, 15.6 * Math.cos(b)), 36); } rod([x, 50, z], [x, 60, z], 1.1, copper, .2, 10); box(x, 60.5, z, .8, .8, .8, [2.6, .32, .16], 4, glow);
  }

  // ---- 沒蓋樓的街廓：平面停車場。停車格、車、收費亭、燈桿
  const cars = [], paint = [.62, .62, .58, .1, 6], tones = [[.55, .56, .56], [.05, .05, .055], [.32, .05, .04], [.07, .12, .22], [.36, .37, .38], [.62, .6, .56]];
  for (const bl of world.blocks) {
    if (Math.abs(bl.z) > 200 || bl.kind === 'park' || bl.kind === 'plaza' || SKYLINE.open(bl.x, bl.z)) continue;
    if (world.blds.some((b) => Math.abs(b.cx - bl.x) < 56 && Math.abs(b.cz - bl.z) < 56)) continue;
    for (let row = 0; row < 4; row++) {
      const z = bl.lz0 + 9 + row * (bl.lz1 - bl.lz0 - 18) / 3;
      for (let x = bl.lx0 + 6; x < bl.lx1 - 5; x += 2.9) { box(x - 1.45, .06, z, .12, .04, 5.2, paint); if (r() < .52) cars.push([x, z, (r() < .5 ? 1 : -1) * Math.PI / 2 + (r() - .5) * .06, tones[(r() * 6) | 0], false]); }
      box((bl.lx0 + bl.lx1) / 2, .06, z + (row % 2 ? 2.6 : -2.6), bl.lx1 - bl.lx0 - 10, .04, .12, paint);
      if (row % 2) for (const x of [bl.lx0 + 22, bl.lx1 - 22]) { rod([x, 0, z + 5], [x, 9, z + 5], .14, steel, .1, 8); box(x, 9, z + 5, 2.6, .2, .4, steel); box(x, 8.86, z + 5, 2.2, .08, .3, amber, 4, glow); }
    }
    box(bl.lx1 - 5, 1.4, bl.z, 2.6, 2.8, 3.4, pale); box(bl.lx1 - 3.65, 1.9, bl.z, .1, 1.1, 2.6, glass); box(bl.lx1 - 5, 2.95, bl.z, 3.4, .25, 4.2, oxide);
  }
  if (cars.length) parkedCars(world, kit, cars);

  const mat = architecturalMaterial(world.A); mat.color.setHex(0xffffff);
  const m = new THREE.Mesh(solid.geometry(), mat); m.name = 'skyline-landmarks'; m.castShadow = m.receiveShadow = true; scene.add(m);
  const l = new THREE.Mesh(glow.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })); l.name = 'skyline-lights'; l.userData.noAO = true; scene.add(l);
  return out;
}
