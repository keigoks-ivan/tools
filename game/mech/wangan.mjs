// 灣岸高速線：第 2 關專用的長條地圖。由東往西（−x）一路開：
//   灣岸入口與貨櫃碼頭 → 沿海高速（南側看得到海、起重機與貨輪）→ 收費站 → 北行匝道、市中心高樓 → 高架下商店街 → 市電大通 → 撤離廣場。
//   樓房與路面用 env.js 市區那一套；一般街道物件用 avenue.mjs 的 dressAvenue，這裡只補碼頭、收費站和廣場。
import { dressAvenue, avenueHeight } from './avenue.mjs';
import * as THREE from 'three';

export const WANGAN = {
  half: 1800, side: 240,
  bounds: { x0: -1755, x1: 1745, z0: -236, z1: 236 },
  roads: { i0: -14, i1: 14, j0: -1, j1: 1 },
  decks: [-600, -1020],                       // 商店街上方的鐵道高架與聯絡道
  express: { x0: 120, x1: 1740, z: 120, deck: 1080 },   // 高速公路路段；deck 以西南側有並行高架橋，以東是開闊的海岸
  toll: 330,
  plaza: { x: -1560, z: 0 },
  yard: (bl) => bl.x > 120,                   // 高速公路兩側的空地是貨櫃場
  open: (x, z) => PLAZA(x, z, 124),           // 廣場裡不種行道樹、不停車
  tree(x) { return x > 120 ? null : x > -480 ? 1 : x > -1260 ? 2 : 0; },   // 市中心銀杏、商店街樟樹、廣場前櫸樹
};
const B = 120, PLAZA = (x, z, r = 118) => Math.abs(x - WANGAN.plaza.x) < r && Math.abs(z - WANGAN.plaza.z) < r;
const overDeck = (x0, x1) => WANGAN.decks.some((x) => x0 < x + 15 && x1 > x - 15);
const quay = (x0, x1, z0, z1) => x1 > 20 && z1 > WANGAN.side - 4;
export const wanganHeight = avenueHeight;

export function wanganPlan() {
  const cells = [];
  for (let bi = -WANGAN.half / B; bi < WANGAN.half / B; bi++) for (let bj = -2; bj < 2; bj++) cells.push([bi, bj]);
  const targets = { '-3,0': [[-343, -303, 24, 80, 12]], '-3,-1': [[-343, -299, -98, -40, 14]] };   // 南側、北側干擾站
  return {
    strip: WANGAN, seed: 7331, chunks: 10, cells, half: WANGAN.half,
    chunkOf: (x) => Math.min(9, Math.max(0, Math.floor((x + WANGAN.half) / (2 * WANGAN.half) * 10))),
    kind(bi, bj, roll) {
      const x = (bi + .5) * B, z = (bj + .5) * B;
      if (targets[bi + ',' + bj]) return 'build';
      if (PLAZA(x, z)) return 'plaza';
      if (x > 120 && bj === 1) return 'lot';
      if (x > 1080 && bj >= -1) return roll < .32 ? 'lot' : 'depot';
      if (x > 120 && bj === 0) return roll < .55 ? 'depot' : roll < .7 ? 'lot' : 'build';
      if (x < -1320) return roll < .34 ? 'park' : 'build';
      return roll < .05 ? 'park' : roll < .19 ? 'ruin' : roll < .23 ? 'lot' : 'build';
    },
    scale(x) { return x > 120 ? .5 : x > -480 ? 1.05 : x > -1260 ? .4 : .74; },
    district(x) { return x > 120 ? 'mixed' : x > -480 ? 'core' : x > -1260 ? 'old' : 'core'; },
    lots: (bi, bj) => targets[bi + ',' + bj],
    clear: (x0, x1) => overDeck(x0, x1),
    reserve: (x0, x1, z0, z1) => (x0 < WANGAN.half + 20 && x1 > -WANGAN.half - 20 && z0 < WANGAN.side + 8 && z1 > -WANGAN.side - 8)
      || quay(x0, x1, z0, z1) || (z0 > -760 && overDeck(x0, x1)),
    paved: [[20, 2400, 236, 820]],            // 碼頭是硬地坪，一路鋪到岸壁
  };
}

const CTN = [[.40, .15, .10], [.12, .22, .36], [.18, .30, .17], [.48, .47, .43], [.48, .25, .09], [.15, .31, .31], [.30, .12, .20]];
export function dressWangan(world, kit, plan, r) {
  const { GeoBucket, addBox, architecturalMaterial } = kit, out = dressAvenue(world, kit, plan, r), solid = new GeoBucket(), scene = world.scene;
  const box = (x, y, z, sx, sy, sz, c, s = 4) => addBox(solid, x - sx / 2, x + sx / 2, y - sy / 2, y + sy / 2, z - sz / 2, z + sz / 2, c, s);
  const beam = (ax, ay, az, bx, by, bz, w, c) => {      // 斜撐：四面細長箱
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), d = b.clone().sub(a).normalize(), u = new THREE.Vector3(0, 0, 1).cross(d); if (u.lengthSq() < .01) u.set(1, 0, 0);
    u.normalize().multiplyScalar(w / 2); const v = d.clone().cross(u), P = (q, s, t) => q.clone().addScaledVector(u, s).addScaledVector(v, t).toArray(), k = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let i = 0; i < 4; i++) { const [s, t] = k[i], [p, q] = k[(i + 1) % 4], n = u.clone().multiplyScalar(s + p).addScaledVector(v, t + q).normalize().toArray(), l = a.distanceTo(b) / 4; solid.quad(P(a, p, q), P(a, s, t), P(b, s, t), P(b, p, q), n, [[0, 0], [.2, 0], [.2, l], [0, l]], c); }
  };
  const stack = (x, z, n, along) => { for (let k = 0; k < n; k++) { const c = CTN[(r() * 7) | 0], j = (r() - .5) * .4, f = .8 + r() * .35; box(x + (along ? 0 : j), 1.3 + k * 2.6, z + (along ? j : 0), along ? 2.44 : 12.1, 2.56, along ? 12.1 : 2.44, [c[0] * f, c[1] * f, c[2] * f, r() * .3, 2]); } };

  // 碼頭堆場：一區一區、留出車道，靠海低、靠路高
  for (let x = 90; x < 1780; x += 86) for (let z = 262; z < 700; z += 46) {
    if (r() < .2) continue;
    const h = 1 + ((r() * (x > 1040 ? 2.2 : z < 420 ? 4.6 : 3.4)) | 0);   // 東段壓低，從路上看得到海
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if (r() < .82) stack(x + i * 13, z + j * 3.1, Math.max(1, h - ((r() * 1.7) | 0)));
  }
  // 橋式起重機：門架、伸臂、拉索、機房
  const RED = [.46, .13, .08, .1, 2], GREY = [.55, .57, .57, .1, 2], DARK = [.16, .18, .19, 0, 2];
  [260, 640, 1010, 1420].forEach((x, i) => {
    const c = i % 2 ? GREY : RED, up = i === 1;
    for (const s of [-1, 1]) {
      for (const z of [752, 796]) { box(x + s * 11, 23, z, 2, 46, 2, c); box(x + s * 11, 1.2, z, 5, 2.4, 3, DARK); }
      beam(x + s * 11, 3, 752, x + s * 11, 40, 796, 1.1, c); box(x + s * 11, 40, 774, 1.6, 2.2, 46, c); box(x + s * 11, 14, 774, 1.5, 1.8, 44, c);
      box(x + s * 3.4, 47, 744, 1.5, 2.4, 116, c); beam(x + s * 3.4, 72, 790, x + s * 3.4, 48, 690, .5, DARK);
      if (up) beam(x + s * 3.4, 48, 802, x + s * 3.4, 104, 838, 1.9, c); else { box(x + s * 3.4, 47, 838, 1.5, 2.4, 74, c); beam(x + s * 3.4, 72, 794, x + s * 3.4, 48.5, 868, .5, DARK); }
      beam(x + s * 11, 46, 796, x + s * 3.4, 72, 792, 1.3, c); beam(x + s * 11, 46, 752, x + s * 3.4, 72, 790, 1.1, c);
    }
    for (const z of [752, 796]) { box(x, 45, z, 24, 2.2, 2, c); box(x, 14, z, 22, 1.8, 1.6, c); }
    box(x, 72, 791, 9, 1.6, 2, c); box(x, 50.5, 736, 8, 5.5, 14, [.62, .62, .58, .1, 2]); box(x, 44.4, 760 - i * 9, 4.4, 3, 4.4, [.10, .14, .16]);
  });
  // 靠泊的貨輪
  for (const [x, len, tone] of [[560, 190, [.10, .13, .17, .3, 2]], [1240, 230, [.24, .08, .06, .3, 2]]]) {
    box(x, 4, 852, len, 13, 32, tone); box(x, 10.9, 852, len + .4, .8, 32.4, [.55, .54, .5, 0, 2]); box(x, -1.4, 852, len + .3, 2.6, 32.3, [.33, .10, .08, .2, 2]);
    beam(x - len / 2, 3, 852, x - len / 2 - 15, 9, 852, 14, tone);
    for (let a = -len / 2 + 34; a < len / 2 - 14; a += 13.2) for (let b = -13; b <= 13; b += 2.62) if (r() < .93) { const n = 2 + ((r() * 3.2) | 0); for (let k = 0; k < n; k++) { const c = CTN[(r() * 7) | 0]; box(x + a, 12.8 + k * 2.6, 852 + b, 12.1, 2.56, 2.44, [...c, .1, 2]); } }
    const bx = x - len / 2 + 17; box(bx, 22, 852, 13, 23, 28, [.70, .70, .66, .1, 2]); for (let k = 0; k < 5; k++) box(bx + 6.6, 15 + k * 3.6, 852, .2, 1.3, 25, [.05, .07, .08]); box(bx, 35, 852, 9, 3, 34, [.72, .72, .68, .1, 2]); box(bx - 3, 40, 852, 5, 8, 6, RED);
  }
  // 收費站：機體過得去的高棚，票亭在車道外側
  const T = WANGAN.toll, z0 = WANGAN.express.z, steel = [.42, .46, .47, .1, 2];
  box(T, 26.4, z0 - 2, 22, 1.3, 58, [.62, .63, .60, .1, 2]); box(T, 25.5, z0 - 2, 22.6, .5, 58.6, steel);
  for (const z of [z0 - 29, z0 - 15]) for (const s of [-8, 8]) { box(T + s, 13, z, 1.1, 26, 1.1, steel); beam(T + s, 20, z, T + s, 25.4, z + 6, .5, steel); if (s > 0) world.addCollider({ x0: T - 8.6, x1: T + 8.6, z0: z - .6, z1: z + .6, top: 26, bottom: 25 }); world.addCollider({ x0: T + s - .6, x1: T + s + .6, z0: z - .6, z1: z + .6, top: 26 }); }
  for (const z of [z0 - 26, z0 - 20]) { box(T, 1.5, z, 5, 3, 2.2, [.62, .60, .52, .1, 2]); box(T, 1.9, z, 4.4, 1.2, 2.3, [.06, .08, .09]); box(T, 3.15, z, 5.6, .3, 2.8, [.18, .34, .36, 0, 2]); for (const s of [-6, 6]) box(T + s, .5, z, 5, 1, 1.4, [.62, .46, .08, 0, 2]); }
  // 廣場：淺色石板鋪滿四個街角，外圍矮牆、旗桿、花台；中央讓給起降場
  const planted = [], P = WANGAN.plaza, stone = [.60, .59, .55, .1, 8];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) {
      const x = P.x + sx * (24 + a * 13), z = P.z + sz * (24 + b * 13), g = .84 + r() * .16, band = a === 3 || b === 3;
      box(x, .06, z, 12.8, .12, 12.8, band ? [.27 * g, .20 * g, .165 * g, .2, 8] : [.36 * g, .355 * g, .33 * g, .2, 8], 1.8);
    }
    for (const [a, b] of [[88, 34], [34, 88]]) {        // 花台
      const x = P.x + sx * a, z = P.z + sz * b; box(x, .5, z, 9, 1, 9, stone, 1.6); box(x, 1.02, z, 8.2, .1, 8.2, [.13, .10, .07, 0, 6]);
      planted.push([x, z]);
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (const [a, b, u, v] of [[62, 96, 44, 1.2], [96, 62, 1.2, 44]]) { box(P.x + sx * a, .55, P.z + sz * b, u, 1.1, v, stone, 1.6); box(P.x + sx * a, 1.15, P.z + sz * b, u + .3, .14, v + .3, [.50, .49, .46, 0, 8], 1.6); }
    for (let k = 0; k < 3; k++) { box(P.x + sx * (70 + k * 9), 8, P.z + sz * 104, .22, 16, .22, [.62, .63, .62, 0, 2]); box(P.x + sx * (70 + k * 9) + .9, 14.6, P.z + sz * 104, 1.7, 1.9, .05, k === 1 ? [.62, .60, .56] : [.14, .24, .34]); }
  }
  const mat = architecturalMaterial(world.A); mat.color.setHex(0xffffff);
  const m = new THREE.Mesh(solid.geometry(), mat); m.name = 'wangan-harbor'; m.castShadow = m.receiveShadow = true; scene.add(m);
  const grove = new THREE.InstancedMesh(kit.treeGeometry(2), kit.trees.material, planted.length), at = new THREE.Object3D();
  grove.castShadow = grove.receiveShadow = true; grove.customDepthMaterial = kit.trees.depth; grove.userData.noAO = true;
  planted.forEach(([x, z], i) => { const s = .72 + r() * .2; at.position.set(x, .9, z); at.rotation.y = r() * 6.28; at.scale.set(s, s, s); at.updateMatrix(); grove.setMatrixAt(i, at.matrix); grove.setColorAt(i, new THREE.Color(.9, .95, .85));
    world.trample.push({ mesh: [grove], i, x, z, ry: at.rotation.y, r: 1.5, kind: 'tree', down: 0, s, y: .9, sy: s }); });
  grove.computeBoundingSphere(); scene.add(grove);
  return out;
}
