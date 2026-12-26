// 神戶東西大街：第 1 關專用的長條城區。沿 +x 一路往前，北邊是山、南邊是海。
//   整備區（倉庫、貨櫃場）→ 電車街（窄街屋）→ 商辦高樓 → 林蔭公園；中間有三座跨街高架，走過去就換一種街景。
//   樓房、路面、可破壞登記都用 env.js 市區那一套，這裡只決定「哪裡蓋什麼」與街上的東西。
import { placeRoadSigns, stripSigns } from './road-signs.mjs';
import * as THREE from 'three';

export const AVENUE = {
  half: 1800, side: 240,                                    // 有碰撞的街區：|x|<half、|z|<side
  bounds: { x0: -1750, x1: 1590, z0: -345, z1: 236 },       // 機體活動範圍
  roads: { i0: -14, i1: 13, j0: -1, j1: 1 },                // 戰車走的路口範圍
  hangar: { x: -1680, z: -260 },                            // 起點整備棟（朝 +z 出口）
  decks: [-1260, -540, 60],                                 // 跨街高架的位置
  tram: { x0: -1420, x1: -480, z: 0 },
  yard: (bl) => bl.x < -1300,                               // 貨櫃場
  tree: (x) => (x <= -1260 ? null : x < -480 ? 2 : x < 780 ? 1 : 0),   // 電車街樟樹、高樓區銀杏、公園路櫸樹
  park: { x: 1440, z: -120, r: 62 },                        // 終點公園中央留空
};
const B = 120, HANGAR = { x0: -1712, x1: -1648, z0: -345, z1: -188 };
const rngOf = (seed) => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const overlap = (r, x0, x1, z0, z1) => x0 < r.x1 && x1 > r.x0 && z0 < r.z1 && z1 > r.z0;
const deckAt = (x0, x1) => AVENUE.decks.some((x) => x0 < x + 15 && x1 > x - 15);

// 地形：街區與沿岸一帶是平地，往外 580 公尺內接回真實海拔
export function avenueHeight(elevation, x, z) {
  const dx = Math.max(0, Math.abs(x) - 2050), dz = Math.max(0, -z - 720, z - 820);
  const t = Math.min(1, Math.hypot(dx, dz) / 580);
  return elevation(x, z) * t * t * (3 - 2 * t);
}

// 每個街廓蓋什麼
export function avenuePlan() {
  const cells = [];
  for (let bi = -AVENUE.half / B; bi < AVENUE.half / B; bi++) for (let bj = -2; bj < 2; bj++) cells.push([bi, bj]);
  const targets = { '1,1': [[140, 178, 139, 200, 11], [186, 224, 139, 200, 13]] };   // 中繼站、觀測所
  return {
    strip: AVENUE, seed: 4117, chunks: 10, cells, half: AVENUE.half,
    chunkOf: (x) => Math.min(9, Math.max(0, Math.floor((x + AVENUE.half) / (2 * AVENUE.half) * 10))),
    kind(bi, bj, roll) {
      const x = (bi + .5) * B;
      if (targets[bi + ',' + bj]) return 'build';
      if (x < -1440) return roll < .3 ? 'lot' : 'depot';
      if (x > 1320 && x < 1560 && bj < 0) return 'park';     // 終點公園：四個街廓打通
      if (x > 1080) return roll < .3 ? 'park' : roll < .42 ? 'ruin' : 'build';
      if (x > 720) return roll < .16 ? 'park' : roll < .3 ? 'ruin' : 'build';
      return roll < .06 ? 'park' : roll < .2 ? 'ruin' : roll < .25 ? 'lot' : 'build';
    },
    // 商辦區最高，往兩端降
    scale(x) { return x < -480 ? .42 : x < 840 ? .62 + .38 * Math.sin(Math.min(1, Math.max(0, (x + 480) / 1320)) * Math.PI) : .34; },
    district(x) { return x < -1260 ? 'mixed' : x < -480 ? 'old' : x < 840 ? 'core' : 'east'; },
    lots: (bi, bj) => targets[bi + ',' + bj],
    clear: (x0, x1, z0, z1) => overlap(HANGAR, x0, x1, z0, z1) || deckAt(x0, x1),
    // 外圍背景街廓：讓出街區、整備棟與高架
    reserve: (x0, x1, z0, z1) => (x0 < AVENUE.half + 20 && x1 > -AVENUE.half - 20 && z0 < AVENUE.side + 8 && z1 > -AVENUE.side - 8)
      || overlap(HANGAR, x0, x1, z0, z1) || (z0 > -760 && deckAt(x0, x1)),
  };
}

// 倉庫：波浪板外牆、斜屋頂、捲門。一樣可以打垮
function warehouse(world, kit, bk, x0, x1, z0, z1, H, r) {
  const { addBox } = kit, roof = bk.roof, f0 = roof.p.length / 3, m = 2;
  const tone = [[.52, .56, .58], [.58, .52, .44], [.44, .52, .50], [.62, .60, .56]][(r() * 4) | 0], c = [...tone, r() * .35, m];
  addBox(roof, x0, x1, 0, H, z0, z1, c, 4);
  const n = Math.max(1, Math.round((x1 - x0) / 22)), w = (x1 - x0) / n, rise = 3.2;
  const roofC = [.40, .43, .45, .2, m], face = (p, nm, col) => roof.quad(...p, nm, p.map((q) => [q[0] / 4, q[2] / 4 + q[1] / 4]), col);
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w, b = a + w, mid = (a + b) / 2, l = Math.hypot(w / 2, rise);
    face([[a - .4, H, z1 + .5], [mid, H + rise, z1 + .5], [mid, H + rise, z0 - .5], [a - .4, H, z0 - .5]], [-rise / l, w / 2 / l, 0], roofC);
    face([[mid, H + rise, z1 + .5], [b + .4, H, z1 + .5], [b + .4, H, z0 - .5], [mid, H + rise, z0 - .5]], [rise / l, w / 2 / l, 0], roofC);
    for (const s of [-1, 1]) {
      const z = s > 0 ? z1 : z0, p = [[a, H, z], [b, H, z], [mid, H + rise, z], [mid, H + rise, z]];
      roof.quad(...(s > 0 ? p : [p[1], p[0], p[2], p[3]]), [0, 0, s], [[0, 0], [w / 4, 0], [w / 8, .8], [w / 8, .8]], c);
      // 捲門、門框、上方採光窗
      const dw = Math.min(6.4, w * .34);
      addBox(roof, mid - dw - .3, mid + dw + .3, 0, 7.5, z - .16, z + .16, [.30, .31, .32, 0, m], 4);
      addBox(roof, mid - dw, mid + dw, .1, 7.1, z - .24, z + .24, [.60, .61, .58, r() * .4, m], 1.2);
      for (let k = 1; k < 9; k++) addBox(roof, mid - dw, mid + dw, k * .8, k * .8 + .06, z - .29, z + .29, [.34, .35, .35, 0, m], 4);
      addBox(roof, a + 1.4, b - 1.4, H - 2.4, H - 1.1, z - .12, z + .12, [.10, .13, .15], 4);
      for (const q of [a + .35, b - .35]) addBox(roof, q - .3, q + .3, 0, H, z - .3, z + .3, [.34, .36, .37, 0, m], 4);
    }
  }
  for (let q = z0 + 6; q < z1 - 3; q += 9) for (const x of [x0, x1]) {
    addBox(roof, x - .25, x + .25, 0, H, q - .3, q + .3, [.36, .38, .39, 0, m], 4);
    addBox(roof, x - .5, x + .5, H - 3.6, H - 1.2, q + 2.6, q + 6.4, [.24, .27, .28, 0, m], 4);
  }
  const rec = { fB: roof, rB: roof, sB: bk.signs, f0, f1: roof.p.length / 3, r0: f0, r1: f0, s0: 0, s1: 0, lamp: -1, x0, x1, z0, z1, H };
  rec.box = { x0, x1, z0, z1, top: H + .2 };
  world.addCollider(rec.box); world._recs.push(rec);
}
export function buildDepotBlock(world, kit, bk, bl, r, plan) {
  const rows = r() < .5 ? 1 : 2, d = (bl.lz1 - bl.lz0 - (rows - 1) * 14) / rows;
  for (let i = 0; i < rows; i++) {
    const z0 = bl.lz0 + i * (d + 14) + r() * 3, z1 = z0 + d - 3 - r() * 4, x0 = bl.lx0 + r() * 3, x1 = bl.lx1 - r() * 14;
    if (!plan.clear(x0, x1, z0, z1)) warehouse(world, kit, bk, x0, x1, z0, z1, 11 + ((r() * 3) | 0) * 2.2, r);
  }
}

// 街上的東西：緣石、高架、電車、貨櫃、路燈、棄車、樹
export function dressAvenue(world, kit, plan, r) {
  const { GeoBucket, addBox, architecturalMaterial, lampGeometry, carGeometry, CITY } = kit, scene = world.scene, dummy = new THREE.Object3D(), S = plan.strip;
  const deckAt = (x0, x1) => S.decks.some((x) => x0 < x + 15 && x1 > x - 15);
  const solid = new GeoBucket(), flat = new GeoBucket(), half = S.half, out = {};
  const box = (x, y, z, sx, sy, sz, c, s = 4) => addBox(solid, x - sx / 2, x + sx / 2, y - sy / 2, y + sy / 2, z - sz / 2, z + sz / 2, c, s);
  const block = (x0, x1, z0, z1, top, bottom) => world.addCollider({ x0, x1, z0, z1, top, ...(bottom === undefined ? {} : { bottom }) });
  const busy = (x, z, pad = 1) => world.nearBoxes(x, z, pad + 2, []).some((b) => b.bottom === undefined && x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad);
  const inHangar = (x, z, pad = 0) => !!S.hangar && x > HANGAR.x0 - pad && x < HANGAR.x1 + pad && z < HANGAR.z1 + pad;

  for (const bl of world.blocks) {
    const x0 = bl.x - 46, x1 = bl.x + 46, z0 = bl.z - 46, z1 = bl.z + 46, c = [.62, .6, .55, 0, 8];
    for (const x of [x0, x1]) addBox(flat, x - .14, x + .14, 0, .16, z0, z1, c, 1.4);
    for (const z of [z0, z1]) addBox(flat, x0, x1, 0, .16, z - .14, z + .14, c, 1.4);
  }
  addBox(flat, -half - 200, half + 200, -2, .35, 818.8, 820, [.54, .57, .55, 0, 1], 4);

  // 跨街高架：橋面底 26.5 m，機體從下面走過去
  const conc = [.60, .60, .57, 0, 1], dark = [.34, .36, .37, 0, 1], steel = [.30, .37, .40, 0, 2];
  S.decks.forEach((x, k) => {
    const rail = k === 0, w = rail ? 11 : 20, col = rail ? [.33, .42, .40, 0, 2] : conc;
    for (let z = -740; z < 740; z += 20) {
      box(x, 27.4, z + 10, w - 5, 1.8, 20, dark); box(x, 28.6, z + 10, w, .7, 20, col);
      for (const s of [-1, 1]) {
        box(x + s * (w / 2 - .2), 29.7, z + 10, .4, 1.9, 19.8, col);
        box(x + s * (w / 2 + .1), 28.1, z + 10, .3, .3, 20, [.2, .22, .23]);
        if (rail) box(x + s * 3.1, 28.0, z + 10, .5, 2.2, 20, steel);
      }
      if (rail) for (const t of [-2.4, -1.3, 1.3, 2.4]) box(x + t, 29.05, z + 10, .12, .16, 20, [.5, .45, .4]);
      if (rail && z % 60 === 0) { for (const s of [-1, 1]) box(x + s * 5, 32.5, z, .3, 7, .3, steel); box(x, 35.8, z, 10.3, .3, .3, steel); }
      if (!rail && z % 40 === 0) { box(x + w / 2 - .3, 34, z, .22, 9, .22, steel); box(x + w / 2 - 2, 38.4, z, 3.6, .18, .3, steel); }
    }
    block(x - w / 2, x + w / 2, -740, 740, 30.6, 26.4);
    for (let j = -6; j < 6; j++) for (const o of [24, 60, 96]) {
      const z = j * B + o, pw = rail ? 2.2 : 3.4;
      box(x, 12.6, z, pw, 25.2, 2.4, conc); box(x, 25.4, z, w * .72, 2.2, 3, conc); box(x, .7, z, pw + 1, 1.4, 3.4, conc);
      for (const s of [-1, 1]) box(x + s * (pw / 2 + .04), 2.2, z, .1, 1.6, 2.2, [.75, .56, .10]);
      block(x - pw / 2, x + pw / 2, z - 1.2, z + 1.2, 26.4);
    }
    // 橋腹的限高標誌與橫樑，正對來車方向
    for (const z of [-B, 0, B]) { box(x - w / 2 - .25, 28, z, .3, 2.6, 15, [.08, .20, .30]); box(x - w / 2 - .42, 28, z, .08, 1.7, 13.6, [.72, .76, .74]); }
  });

  if (S.tram) {
  // 電車線：雙線鐵軌、電線桿、停在路上的電車
  const T = S.tram, len = T.x1 - T.x0, mx = (T.x0 + T.x1) / 2;
  for (const z of [-3.3, -1.9, 1.9, 3.3]) addBox(flat, T.x0, T.x1, .02, .07, T.z + z - .06, T.z + z + .06, [.55, .52, .47, 0, 2], 4);
  for (const s of [-1, 1]) addBox(solid, T.x0, T.x1, 19, 19.07, T.z + s * 2.6 - .035, T.z + s * 2.6 + .035, [.1, .1, .1], 4);
  for (let i = 0; i <= len / 45; i++) {
    const x = T.x0 + i * 45; if (Math.abs(x - B * Math.round(x / B)) < 20 || deckAt(x - 4, x + 4)) continue;
    for (const s of [-1, 1]) { box(x, 10.5, T.z + s * 15, .42, 21, .42, steel); box(x, 1, T.z + s * 15, .8, 2, .8, conc); }
    addBox(solid, x - .1, x + .1, 20.4, 20.6, T.z - 15, T.z + 15, [.12, .12, .12], 4);
  }
  const tram = (x, z, ry, cream) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, y, v, su, sy, sv, col) => {
      const p = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [x + (u + a * su / 2) * c + (v + b * sv / 2) * s, z - (u + a * su / 2) * s + (v + b * sv / 2) * c]);
      const y0 = y - sy / 2, y1 = y + sy / 2;
      for (let k = 0; k < 4; k++) { const [a, b] = [p[k], p[(k + 1) % 4]], n = [b[1] - a[1], 0, -(b[0] - a[0])], l = Math.hypot(n[0], n[2]);
        solid.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [-n[0] / l, 0, -n[2] / l], [[0, 0], [l / 3, 0], [l / 3, sy / 3], [0, sy / 3]], col); }
      solid.quad([p[0][0], y1, p[0][1]], [p[1][0], y1, p[1][1]], [p[2][0], y1, p[2][1]], [p[3][0], y1, p[3][1]], [0, 1, 0], [[0, 0], [su / 3, 0], [su / 3, sv / 3], [0, sv / 3]], col);
    };
    const body = cream ? [.62, .55, .40, .1, 2] : [.16, .30, .26, .1, 2], trim = cream ? [.34, .10, .08, 0, 2] : [.66, .60, .46, 0, 2];
    at(0, 1.55, 0, 13.4, 1.5, 2.5, trim); at(0, 3.55, 0, 13.4, .5, 2.5, body); at(0, 2.75, 0, 13.2, 1.3, 2.36, [.05, .07, .08]);
    for (let k = -6; k <= 6; k++) at(k * 1.08, 2.8, 0, .16, 1.3, 2.52, body);
    at(0, 3.95, 0, 12.6, .3, 2.1, [.36, .38, .38]); at(-2, 4.35, 0, 2.6, .5, 1.5, [.3, .32, .33]); at(2.6, 4.9, 0, .1, 1.5, 1.3, [.15, .15, .15]);
    for (const k of [-4, 4]) at(k, .5, 0, 2.6, .8, 2.1, [.08, .08, .08]);
    for (const k of [-6.75, 6.75]) for (const v of [-.8, .8]) at(k, 1.4, v, .1, .3, .3, [.8, .76, .6]);
    const ex = Math.abs(c) * 6.7 + Math.abs(s) * 1.25, ez = Math.abs(s) * 6.7 + Math.abs(c) * 1.25;
    block(x - ex, x + ex, z - ez, z + ez, 4.1);
  };
  for (const [x, z, a, k] of [[-1368, -2.6, 0, 1], [-1090, 2.6, .05, 0], [-1074, 3.4, .12, 0], [-905, -8, -.5, 1], [-660, 2.6, 0, 1], [-645, 2.7, .02, 1], [-560, -4, .22, 0]]) tram(x, z, a, k);
  }

  // 貨櫃場
  const boxes = [[.42, .16, .10], [.13, .24, .38], [.20, .32, .18], [.50, .49, .45], [.50, .26, .09], [.16, .33, .33]];
  for (const bl of world.blocks) if (bl.kind === 'lot' && S.yard(bl)) for (let a = bl.lx0 + 8; a < bl.lx1 - 8; a += 14) for (let b = bl.lz0 + 5; b < bl.lz1 - 4; b += 9) {
    if (r() < .35 || inHangar(a, b, 9) || deckAt(a - 7, a + 7)) continue;
    const n = 1 + ((r() * 3.4) | 0);
    for (let k = 0; k < n; k++) {
      const c = boxes[(r() * 6) | 0], j = (r() - .5) * .5;
      box(a + j, 1.3 + k * 2.6, b, 12.1, 2.56, 2.44, [...c, r() * .3, 2]); box(a + j, 1.3 + k * 2.6, b, 12.2, 2.2, .1, [c[0] * .5, c[1] * .5, c[2] * .5, 0, 2]);
      for (const s of [-1, 1]) box(a + j + s * 6.08, 1.3 + k * 2.6, b, .06, 2.3, 2.2, [c[0] * .75, c[1] * .75, c[2] * .75, 0, 2]);
    }
    block(a - 6.2, a + 6.2, b - 1.25, b + 1.25, n * 2.6);
  }

  const mat = architecturalMaterial(world.A); mat.color.setHex(0xffffff);
  for (const [bucket, name, cast] of [[solid, 'avenue-structures', true], [flat, 'avenue-kerbs', false]]) {
    const m = new THREE.Mesh(bucket.geometry(), mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; scene.add(m);
  }

  // 路燈
  const lamps = [], near = (t) => Math.abs(t - B * Math.round(t / B)) < CITY.walk + 2;
  const open = (x, z) => !!S.open?.(x, z);
  for (let t = -half + 10; t < half; t += 45) for (let j = -2; j <= 2; j++) if (!near(t) && !deckAt(t - 2, t + 2)) for (const s of [-1, 1]) lamps.push([t, j * B + s * 15.2, s > 0 ? Math.PI : 0]);
  for (let i = -half / B; i <= half / B; i++) for (const t of [-200, -160, -80, -40, 40, 80, 160, 200]) for (const s of [-1, 1]) lamps.push([i * B + s * 15.2, t, -s * Math.PI / 2]);
  const put = lamps.filter(([x, z]) => !inHangar(x, z, 4) && !(open(x, z) && S.plaza && Math.hypot(x - S.plaza.x, z - S.plaza.z) < 100));
  const lampMesh = new THREE.InstancedMesh(lampGeometry(), new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: .6, metalness: .6 }), put.length);
  const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(.45, .08, .8).translate(0, 9.68, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 2.4, .9) }), put.length);
  put.forEach(([x, z, ry], i) => {
    dummy.position.set(x, 0, z); dummy.rotation.set(0, ry, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
    lampMesh.setMatrixAt(i, dummy.matrix); bulbs.setMatrixAt(i, dummy.matrix);
    world.trample.push({ mesh: [lampMesh, bulbs], i, x, z, y: 0, ry, r: 1.2, kind: 'lamp', down: 0 });
  });
  lampMesh.castShadow = true; scene.add(lampMesh, bulbs);

  // 日本式路標、橫式號誌與路口名牌
  out.signs = placeRoadSigns(world, stripSigns(S, { r: rngOf(771), skip: (x, z) => open(x, z) || busy(x, z, 1) || inHangar(x, z, 8) || deckAt(x - 7, x + 7) || !!S.express && Math.abs(z - S.express.z) < 18 && x > S.express.x0 + 12 }));

  // 棄車：電車街少、商辦區多
  const cars = [], palette = [[.55, .56, .56], [.05, .05, .055], [.32, .05, .04], [.07, .12, .22], [.36, .37, .38], [.62, .6, .56], [.14, .17, .14], [.45, .38, .28]];
  const car = (x, z, a) => { if (open(x, z) || busy(x, z, 2) || inHangar(x, z, 14)) return; const burnt = r() < .3; cars.push([x, z, a + (r() - .5) * (r() < .2 ? 1.6 : .15), burnt ? [.05 + r() * .04, .035 + r() * .02, .025] : palette[(r() * 8) | 0], burnt]); };
  for (let j = -2; j <= 2; j++) for (let t = -half + 20; t < half - 20; t += 10 + r() * 26) {
    if (r() < (S.tram && t < -480 ? .55 : .3) || near(t)) continue;
    const lane = (S.tram && j === 0 && t < -480 ? [-10.3, 10.3] : [-10.3, -3.5, 3.5, 10.3])[(r() * (S.tram && j === 0 && t < -480 ? 2 : 4)) | 0];
    car(t, j * B + lane, lane > 0 ? 0 : Math.PI);
  }
  for (let i = -half / B; i <= half / B; i++) for (const t of [-190, -165, -80, -52, 45, 78, 160, 195]) if (r() < .4) { const lane = [-10.3, -3.5, 3.5, 10.3][(r() * 4) | 0]; car(i * B + lane, t, Math.PI / 2 + (lane > 0 ? 0 : Math.PI)); }
  const carMat = world.carMeshes[0].material;
  for (let variant = 0; variant < 3; variant++) {
    const group = cars.filter((c, i) => i % 3 === variant); if (!group.length) continue;
    const geometry = carGeometry(variant).clone();
    geometry.setAttribute('instanceFinish', new THREE.InstancedBufferAttribute(new Float32Array(group.map((c) => c[4] ? 0 : 1)), 1));
    const m = new THREE.InstancedMesh(geometry, carMat, group.length);
    group.forEach(([x, z, a, c, burnt], i) => {
      dummy.position.set(x, 0, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, new THREE.Color(...c));
      world.trample.push({ mesh: [m], i, x, z, ry: a, r: 2.6, kind: 'car', variant, burnt, down: 0 });
    });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  }

  // 樹：越往東越多，公園路兩側成排
  const trees = [], tree = (x, z, s, kind) => { if (!open(x, z) && !busy(x, z, 2.4) && !inHangar(x, z, 6) && !deckAt(x - 3, x + 3)) trees.push([x, z, s, kind]); };
  for (const bl of world.blocks) if (bl.kind === 'park') for (let k = 0; k < 34; k++) {
    const x = THREE.MathUtils.lerp(bl.lx0, bl.lx1, r()), z = THREE.MathUtils.lerp(bl.lz0, bl.lz1, r());
    if (!S.park || Math.hypot(x - S.park.x, z - S.park.z) > S.park.r) tree(x, z, .8 + r() * .55, [2, 3, 0, 2, 3][k % 5]);
  }
  for (let j = -2; j <= 2; j++) for (let t = -half + 34; t < half; t += S.tree(t) === 2 ? 60 : S.tree(t) !== 0 ? 40 : 15) if (!near(t) && S.tree(t) !== null) for (const s of [-1, 1]) tree(t, j * B + s * 16.9, S.tree(t) ? .82 + r() * .2 : .98 + r() * .3, S.tree(t));
  const { trees: foliage, treeGeometry, treeTint } = kit;
  out.trees = [0, 1, 2, 3].map((variant) => {
    const set = trees.filter((t) => t[3] === variant), m = new THREE.InstancedMesh(treeGeometry(variant), foliage.material, set.length);
    m.castShadow = m.receiveShadow = true; m.customDepthMaterial = foliage.depth; m.userData.noAO = true;
    set.forEach(([x, z, s], i) => {
      const ry = r() * 6.28, sy = s * (.85 + r() * .4);
      dummy.position.set(x, -.2, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(s, sy, s); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, treeTint(x, z).multiplyScalar(.75 + r() * .4));
      world.trample.push({ mesh: [m], i, x, z, ry, r: 1.5, kind: 'tree', down: 0, s, y: -.2, sy });
    });
    m.computeBoundingSphere(); scene.add(m); return m;
  });

  // 瓦礫、屋頂障礙燈
  const rs = world.rubbleSites || [], rub = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), world.mound.material, rs.length * 3);
  rs.forEach(([x, z, s], i) => { for (let k = 0; k < 3; k++) {
    dummy.position.set(x + (r() - .5) * s, s * .15, z + (r() - .5) * s); dummy.rotation.set(r() * 3, r() * 3, r() * 3);
    dummy.scale.set(s * (.6 + r() * .6), s * (.25 + r() * .3), s * (.6 + r() * .6)); dummy.updateMatrix(); rub.setMatrixAt(i * 3 + k, dummy.matrix);
  } });
  rub.castShadow = rub.receiveShadow = true; scene.add(rub);
  if (world.lampSites.length) {
    const m = out.beacon = new THREE.InstancedMesh(new THREE.SphereGeometry(.6, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, .6, .4) }), world.lampSites.length);
    world.lampSites.forEach((p, i) => { dummy.position.copy(p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
    scene.add(m);
  }
  return out;
}
