// 沿海基地的街區：第 7 關場地裡鋪上跟市區同一套樓房、倉庫、路面與行道樹。長軸是 z。
//   牆內四排街廓是營區，牆外兩排是港町；特殊設施（機庫、油槽、船塢、指揮塔…）由 base-art.mjs 蓋在 KEEP 留出來的位置。
import * as THREE from 'three';
import { BASE_OPS, BASE_GATES, BASE_WALL } from './base-layout.mjs';
import { BASE_LEVEL } from './landing-layout.mjs?v=6';
import { containerYard, lampRow, parkedCars, plantTrees, scatterRubble } from './street-kit.mjs';

const B = 120, ROWS = [2, 22];
export const NAVAL = {
  rect: { x0: -20, z0: 226, x1: 744, z1: 2660 },
  roads: { i0: 0, i1: 4, j0: 2, j1: 21 },
};
// 每一列街廓（由南往北，z＝列號×120）牆內四格蓋什麼。x＝特殊設施，不蓋樓
//   d 倉庫  b 營舍辦公樓  l 貨櫃與料場  p 樹林  o 空地
const PLAN = {
  2: 'dlbb', 3: 'pdbd', 4: 'xxxd', 5: 'lbdb', 6: 'xbxd', 7: 'xxbx', 8: 'xdld', 9: 'xdxx', 10: 'xbdx', 11: 'dlbd',
  12: 'xddb', 13: 'dbld', 14: 'xdbb', 15: 'dldb', 16: 'xxbd', 17: 'xxxd', 18: 'xxxb', 19: 'bppb', 20: 'boob', 21: 'xxxx',
};
const KIND = { d: 'depot', b: 'build', l: 'lot', p: 'park', o: 'plaza', x: 'plaza' };
const cellOf = (x, z) => PLAN[Math.floor(z / B)]?.[Math.floor(x / B)];
export const navalCell = cellOf;
const rngOf = (seed) => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

export function navalPlan() {
  const cells = [];
  for (let bj = ROWS[0]; bj < ROWS[1]; bj++) for (let bi = 0; bi < 6; bi++) cells.push([bi, bj]);
  return {
    annex: true, tone: 1.7, lift: BASE_LEVEL, strip: NAVAL, seed: 6043, chunks: 10, cells,
    chunkOf: (x, z) => Math.min(9, Math.max(0, Math.floor((z - ROWS[0] * B) / ((ROWS[1] - ROWS[0]) * B) * 10))),
    kind(bi, bj, roll) {
      if (bi < 4) return KIND[PLAN[bj][bi]];
      return roll < .1 ? 'park' : roll < .24 ? 'ruin' : roll < .3 ? 'lot' : 'build';
    },
    // 牆外的港町往北漸高，靠山那一排較低
    scale: (x, z) => (x > 600 ? .3 : z > 1300 && z < 2100 ? .62 : .42),
    district: (x) => (x < 480 ? 'base' : x < 600 ? 'mixed' : 'old'),
    // 營舍：兩長棟夾中庭，或一字排開三棟
    lots(bi, bj) {
      if (bi >= 4) return null;
      const x0 = bi * B + 18, z0 = bj * B + 18, W = 84, tall = 4 + (bi * 5 + bj * 3) % 4;
      return (bi + bj) % 3 === 0 ? [[x0, x0 + W, z0, z0 + 32, tall], [x0, x0 + W, z0 + 52, z0 + W, tall - 1]]
        : (bi + bj) % 3 === 1 ? [[x0, x0 + 38, z0, z0 + W, tall + 1], [x0 + 46, x0 + W, z0, z0 + 40, tall], [x0 + 46, x0 + W, z0 + 48, z0 + W, tall - 1]]
          : [[x0, x0 + W, z0, z0 + 24, tall], [x0, x0 + W, z0 + 30, z0 + 54, tall], [x0, x0 + W, z0 + 60, z0 + W, tall]];
    },
    clear: () => false,
  };
}

export function dressNaval(world, kit, plan, r) {
  const { GeoBucket, addBox, architecturalMaterial } = kit, scene = world.scene, Y = BASE_LEVEL, solid = new GeoBucket(), flat = new GeoBucket(), out = {};
  const box = (x, y, z, sx, sy, sz, c, s = 4) => addBox(solid, x - sx / 2, x + sx / 2, y - sy / 2, y + sy / 2, z - sz / 2, z + sz / 2, c, s);
  const block = (x0, x1, z0, z1, top) => world.addCollider({ x0, x1, z0, z1, top: top + Y });
  const busy = (x, z, pad = 1) => world.nearBoxes(x, z, pad + 2, []).some((b) => x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad);
  // 隔牆、據點與機庫門前不擺東西
  const keep = [...BASE_OPS.flatMap((op) => [[...op.point, 26], ...op.entries.map((p) => [...p, 13]), ...(op.bay ? [[...op.bay.door, 34], [...op.bay.inside, 34]] : [])]), [240, 2430, 90]];
  const taken = (x, z) => keep.some(([a, b, q]) => Math.hypot(x - a, z - b) < q) || x < 498 && BASE_GATES.some((g) => Math.abs(z - g.z) < 9) || x > 484 && x < 508;
  const concrete = [.60, .60, .57, 0, 1], kerb = [.62, .6, .55, 0, 8], steel = [.30, .34, .36, 0, 2], dark = [.12, .13, .14, 0, 2];

  for (const bl of world.blocks) {
    const x0 = bl.x - 46, x1 = bl.x + 46, z0 = bl.z - 46, z1 = bl.z + 46;
    for (const x of [x0, x1]) addBox(flat, x - .14, x + .14, 0, .16, z0, z1, kerb, 1.4);
    for (const z of [z0, z1]) addBox(flat, x0, x1, 0, .16, z - .14, z + .14, kerb, 1.4);
    if (bl.kind === 'lot') containerYard(bl, r, box, block, taken);
  }

  // 沿東側圍牆與中央大道一路往北的電線桿：三回線、變壓器、橫擔
  const wire = (x, y, z0, z1, sag) => { const n = 5; for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, s = (t) => y - sag * 4 * t * (1 - t), a = z0 + (z1 - z0) * t0, b = z0 + (z1 - z0) * t1;
    solid.quad([x - .05, s(t0), a], [x + .05, s(t0), a], [x + .05, s(t1), b], [x - .05, s(t1), b], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], dark);
    solid.quad([x, s(t0) - .05, a], [x, s(t0) - .05, b], [x, s(t1) + .05, b], [x, s(t0) + .05, a], [1, 0, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], dark); } };
  for (const px of [376.5, 583]) for (let z = 262; z < 2620; z += 40) {
    if (taken(px, z) || cellOf(px + 10, z) === 'x') continue;
    box(px, 6.5, z, .34, 13, .34, [.42, .42, .40, 0, 1]); for (const [y, w] of [[12.4, 2.6], [11.5, 2], [9.2, 1.4]]) box(px, y, z, w, .12, .14, steel);
    if (z % 120 === 22) { box(px + .62, 9.7, z, .8, 1.3, .8, [.52, .54, .53, 0, 2]); box(px, 8.7, z, 1.8, .12, .8, steel); }
    if (z + 40 < 2620 && !taken(px, z + 40) && cellOf(px + 10, z + 40) !== 'x') for (const [y, u] of [[12.55, -1.1], [12.55, 0], [12.55, 1.1], [11.62, -.8], [11.62, .8], [9.3, .4]]) wire(px + u, y, z, z + 40, y > 10 ? .7 : 1.1);
  }
  // 路邊的東西：成排棧板、油桶、鋼捲、紐澤西護欄、配電箱
  const clutter = (x, z, k) => {
    if (k < .3) { const n = 1 + ((r() * 3) | 0); for (let i = 0; i < n; i++) { box(x, .08 + i * 1.25, z, 1.2, .15, 1.2, [.34, .26, .17]); box(x, .7 + i * 1.25, z, 1.1, 1.05, 1.1, [[.38, .35, .28, .2], [.20, .24, .18, .2], [.42, .40, .36, .2]][(r() * 3) | 0]); } }
    else if (k < .52) for (let i = 0; i < 5; i++) { const a = [[0, 0], [.75, .1], [.3, .7], [-.6, .5], [-.4, -.6]][i]; for (const t of [0, .8]) { const c = Math.cos(t) * .27, s = Math.sin(t) * .27; box(x + a[0], .46, z + a[1], .44 + c * .3, .92, .44 + s * .3, i % 2 ? [.12, .22, .32, .3, 2] : [.36, .14, .07, .3, 2], 1.4); } }
    else if (k < .8) for (let i = 0; i < 4; i++) { box(x, .22, z + i * 2.2, .75, .44, 2.1, concrete, 2); box(x, .68, z + i * 2.2, .3, .56, 2.1, concrete, 2); }
    else { box(x, .95, z, .9, 1.9, 1.6, [.46, .49, .46, .15, 2]); box(x - .47, 1.0, z, .05, 1.6, 1.3, [.36, .39, .37, .1, 2]); }
  };
  for (const bl of world.blocks) for (let k = 0; k < 7; k++) {
    const s = r() < .5 ? -1 : 1, u = (r() - .5) * 78, v = 44 - r() * 3, [x, z] = r() < .6 ? [bl.x + s * v, bl.z + u] : [bl.x + u, bl.z + s * v];
    if (!busy(x, z, 2) && !taken(x, z) && (bl.x > 480 || bl.kind !== 'plaza')) clutter(x, z, r());
  }

  const mat = architecturalMaterial(world.A); mat.color.setHex(0xffffff);
  for (const [bucket, name, cast] of [[solid, 'naval-structures', true], [flat, 'naval-kerbs', false]]) {
    const m = new THREE.Mesh(bucket.geometry().translate(0, Y, 0), mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; scene.add(m);
  }

  const near = (t) => Math.abs(t - B * Math.round(t / B)) < 20, lamps = [];
  for (let i = 0; i <= 6; i++) for (let z = 256; z < 2630; z += 45) if (!near(z)) for (const s of [-1, 1]) { const x = i * B + s * 15.2; if (!taken(x, z) && x > 0) lamps.push([x, z, -s * Math.PI / 2]); }
  lampRow(world, kit, lamps);

  // 牆內停軍用車與公務車，牆外是一般車
  const cars = [], palette = [[.55, .56, .56], [.05, .05, .055], [.32, .05, .04], [.07, .12, .22], [.36, .37, .38], [.62, .6, .56]], army = [[.12, .15, .10], [.16, .17, .13], [.30, .31, .30]];
  const car = (x, z, a) => { if (busy(x, z, 2) || taken(x, z)) return; const burnt = r() < .3, own = x < 480 ? army : palette; cars.push([x, z, a + (r() - .5) * (r() < .2 ? 1.6 : .15), burnt ? [.05 + r() * .04, .035 + r() * .02, .03] : own[(r() * own.length) | 0], burnt]); };
  for (let i = 0; i <= 6; i++) for (let z = 260; z < 2620; z += 14 + r() * 40) if (!near(z)) { const lane = [-10.3, -3.5, 3.5, 10.3][(r() * 4) | 0]; car(i * B + lane, z, Math.PI / 2 + (lane > 0 ? Math.PI : 0)); }
  for (let j = 2; j <= 22; j++) for (let x = 40; x < 730; x += 26 + r() * 60) if (!near(x)) { const lane = [-10.3, 10.3][(r() * 2) | 0]; car(x, j * B + lane, lane > 0 ? 0 : Math.PI); }
  parkedCars(world, kit, cars);

  const trees = [], tree = (x, z, s, kind) => { if (!busy(x, z, 2.4) && !taken(x, z)) trees.push([x, z, s, kind]); };
  for (const bl of world.blocks) if (bl.kind === 'park') for (let k = 0; k < 30; k++) tree(THREE.MathUtils.lerp(bl.lx0, bl.lx1, r()), THREE.MathUtils.lerp(bl.lz0, bl.lz1, r()), .8 + r() * .55, [2, 3, 0, 2, 3][k % 5]);
  for (const i of [1, 2, 3, 5]) for (let z = 276; z < 2620; z += i === 2 ? 20 : 30) if (!near(z)) for (const s of [-1, 1]) if (cellOf(i * B + s * 30, z) !== 'x') tree(i * B + s * 16.9, z, .62 + r() * .3, i === 2 ? 2 : 1);
  // 海邊的防風林
  const pine = rngOf(88);
  for (let z = 250; z < 2640; z += 13) { if (z > 1510 && z < 1880) continue; for (let k = 0; k < 2; k++) tree(-36 - k * 13 - pine() * 9, z + pine() * 9, .7 + pine() * .5, pine() < .7 ? 2 : 3); }
  out.trees = plantTrees(world, kit, trees, r);
  for (const p of world.rubbleSites) if (p[0] < 498) p[2] *= .6;
  out.beacon = scatterRubble(world, r);
  return out;
}
