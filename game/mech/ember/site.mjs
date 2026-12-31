// 第二章的場景：圍板、擋土牆、塌下來的樓板、鷹架、塔吊、蓋到一半的大樓，和外面的城市
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, solo, scrapMaterial, moundBoxes } from './scrap.mjs';
import { mudGround } from './stage.mjs';
import { farMaterial } from './yard.mjs';
import { SITE, WALL_Z, WALLS, towerBays } from './site-plan.mjs';
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

export function buildSite({ scene, solid, pack, surf, models, tex }) {
  const root = new THREE.Group(), mat = scrapMaterial(surf.rust, { dust: [.42, .39, .34], wear: .045 }), stone = scrapMaterial(surf.rust, { dust: [.44, .41, .36], wear: .24 }), STONE = /^(bay|wall|slab|chunk|rub)/, R = rnd(6211), B = {}; root.name = '工地'; scene.add(root);
  const batch = (k, n, name) => { const b = B[k] = new Batch(pack[k], STONE.test(k) ? stone : mat, n, name || k); root.add(b.mesh); return b; };
  const box = (x, z, w, d, h, mat = 'concrete', o = {}) => solid.add({ x0: x - w / 2, x1: x + w / 2, y0: 0, y1: h, z0: z - d / 2, z1: z + d / 2, mat, ...o });
  root.add(mudGround(tex, { wet: .34, tint: [.37, .33, .28] }));
  // ---- 圍板
  const F = []; for (let z = SITE.z0 + 1.5; z < SITE.z1; z += 3) for (const s of [-1, 1]) if (![22, 26, 36, 8, 40, -50, -47].some((q) => Math.abs(z - q) < 3.4)) F.push([s * SITE.x, z, s > 0 ? -Math.PI / 2 : Math.PI / 2]); for (let x = -SITE.x + 1.5; x < SITE.x; x += 3) if (Math.abs(x) > 6) F.push([x, SITE.z0, Math.PI]);
  const hoard = batch('hoard', F.length, '圍板'); for (const [x, z, ry] of F) hoard.add(x, 0, z, ry); for (const s of [-1, 1]) solid.add({ x0: s > 0 ? SITE.x - .3 : -SITE.x - 1.5, x1: s > 0 ? SITE.x + 1.5 : -SITE.x + .3, y0: 0, y1: 12, z0: SITE.z0, z1: SITE.z1, mat: 'metal', noFloor: true }); solid.add({ x0: -SITE.x, x1: SITE.x, y0: 0, y1: 12, z0: SITE.z0 - 1.5, z1: SITE.z0 + .3, mat: 'metal', noFloor: true }); solid.add({ x0: -SITE.x, x1: SITE.x, y0: 0, y1: 12, z0: SITE.z1, z1: SITE.z1 + 1, mat: 'metal', noFloor: true });
  // ---- 擋土牆：一片一片，鑽破就少一片
  const wb = batch('wall', WALLS.length, '擋土牆'), walls = WALLS.map((x) => ({ id: wb.add(x, 0, WALL_Z, 0), x, z: WALL_Z, hp: 1, box: box(x, WALL_Z, 6.22, .7, 5.2) }));
  // ---- 碎石堆
  const A = batch('rubA', 8, '碎石堆'), C = batch('rubB', 14, '碎石堆');
  for (const [k, x, z, ry, s] of [['rubA', -29, 12, .4, 1.1], ['rubA', 28, -9, 1.9, 1], ['rubA', -31, 47, 2.4, 1.2], ['rubA', 27, 58, 5.2, 1.3], ['rubA', 11, 76, .3, 1.2], ['rubA', -22, 70, 3.6, 1.3], ['rubB', -20, -15, 0, 1], ['rubB', 22, 12, 1, 1.15], ['rubB', -9.5, 25, 2, .8], ['rubB', 10, 27.5, 4, .75], ['rubB', 33, -40, 1, 1], ['rubB', -34, -34, 5, 1.1], ['rubB', -14, 51, 3, .9], ['rubB', 15, 52, 2.2, .95]]) { B[k].add(x, 0, z, ry, s); for (const b of moundBoxes(pack[k], x, z, ry, s)) solid.add({ ...b, mat: 'concrete' }); }
  // ---- 大樓
  const bays = towerBays(), full = batch('bay', bays.filter((o) => o.kind === 'bay').length, '大樓骨架'), torn = batch('bayBroken', bays.filter((o) => o.kind !== 'bay').length, '斷掉的樓層'); full.mesh.frustumCulled = torn.mesh.frustumCulled = false;
  for (const o of bays) { o.b = o.kind === 'bay' ? full : torn; o.ry = o.kind === 'bay' ? 0 : o.i === 1 ? Math.PI : 0; o.id = o.b.add(o.x, o.y, o.z, o.ry); }
  for (const x of [-12, -4, 4, 12]) for (const z of [54, 62, 70, 78]) box(x, z, .7, .7, 34);
  // ---- 鷹架：貼著大樓左側和前面兩角
  const S = []; for (let f = 0; f < 9; f++) for (let i = 0; i < 5; i++) S.push([-14.2, f * 2, 57 + i * 2.4 + 4, Math.PI / 2], ...(i < 2 && f < 7 ? [[-10 + i * 2.4, f * 2, 52.6, 0]] : [])); const sc = batch('scaf', S.length, '鷹架'); for (const [x, y, z, ry] of S) sc.add(x, y, z, ry, 1, 0, y > 11 ? (y - 11) * .012 : 0); box(-14.2, 66, 1.4, 12, 12, 'metal'); box(-8.8, 52.6, 4.8, 1.3, 12, 'metal');
  // ---- 塔吊：塔身九節，大臂歪在一邊
  const mast = batch('mast', 24, '塔吊'), crane = { x: -27, z: 32 }; for (let i = 0; i < 7; i++) mast.add(crane.x, i * 6, crane.z, 0); box(crane.x, crane.z, 2.2, 2.2, 42, 'metal'); const jib = solo(pack.jib, mat, '塔吊大臂'); jib.position.set(crane.x, 42, crane.z); jib.rotation.set(.05, 2.5, -.04, 'YXZ'); root.add(jib); jib.children[0].frustumCulled = false;
  // ---- 地上的東西
  const rb = batch('rebars', 9, '鋼筋'); for (const [x, z, ry] of [[-14, -40, .2], [-13.4, -42, .3], [22, -58, 1.5], [18, -34, .7], [-28, -58, 1.1], [30, 20, 1.6], [-20, 34, .6], [31, 48, .3], [-36, 0, 1.4]]) { rb.add(x, 0, z, ry); box(x, z, Math.abs(Math.cos(ry)) * 5.6 + 1, Math.abs(Math.sin(ry)) * 5.6 + 1, .5, 'metal'); }
  const of = batch('office', 5, '工務所'); for (const [x, z, ry, y] of [[-24, -66, 0, 0], [-24, -66, 0, 3], [-32, -62, 1.57, 0], [27, -68, 0, 0], [34, -60, 1.57, 0]]) { of.mesh.setColorAt(of.add(x, y, z, ry), new THREE.Color(...(y ? [.72, .95, 1.1] : [1, 1, .95]))); if (!y) box(x, z, ry ? 2.6 : 6.1, ry ? 6.1 : 2.6, y ? 6 : 3, 'metal'); } solid.add({ x0: -27, x1: -21, y0: 3, y1: 6, z0: -67.3, z1: -64.7, mat: 'metal' });
  const put = (n, x, z, ry = R() * 6, o = {}) => models.add(n, x, o.y ?? solid.floorAt(x, z, 1), z, ry, { solid: true, ...o });
  for (const [x, z] of [[-6, -60], [-6.8, -59.3], [11, -62], [-18, -38], [24, -30], [-30, -20], [25, 28], [-24, 20], [20, 46], [-34, 38]]) put(R() < .5 ? 'Barrel_01' : 'barrel_03', x, z); for (const [x, z] of [[12.4, -61], [-22, -12], [31, 6], [-33, 26]]) put('propane_tank', x, z); for (let i = 0; i < 9; i++) put('old_tyre', -36 + R() * 72, -72 + R() * 40);
  root.add(city(rnd(3307)));
  // 遠處另外兩棟也蓋到一半
  { const far = new Batch(pack.bay, stone, 120, '遠處的骨架'), m2 = B.mast; root.add(far.mesh); far.mesh.castShadow = false; for (const [x, z, n, ry] of [[-92, 118, 10, .3], [104, 96, 7, -.4]]) { for (let f = 0; f < n; f++) for (let i = 0; i < 6; i++) { if (f === n - 1 && i % 2) continue; const ox = (i % 3 - 1) * 8, oz = (i / 3 | 0) * 8, c = Math.cos(ry), s = Math.sin(ry); far.add(x + ox * c + oz * s, f * 3.8, z - ox * s + oz * c, ry); } for (let i = 0; i < 8; i++) m2.add(x + 20, i * 6, z - 8, ry); const j = solo(pack.jib, mat, '遠處塔吊'); j.position.set(x + 20, 48, z - 8); j.rotation.y = x > 0 ? 1.1 : 4; j.children[0].castShadow = false; root.add(j); } }
  return { root, mat, stone, B, pack, walls, bays, jib, crane, box, dispose() { scene.remove(root); } };
}
// 圍板外的城市：一排排公寓、辦公樓、高架道路、更遠的山
function city(R) {
  const L = [], tint = (g, c, win = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, win], i * 4); g.setAttribute('color', new THREE.BufferAttribute(a, 4)); L.push(g); };
  const bx = (x, y, z, w, h, d, ry, c, win = 0) => tint(new THREE.BoxGeometry(w, h, d).translate(0, h / 2 + y, 0).rotateY(ry).translate(x, 0, z), c, win), WALL = [[.44, .40, .35], [.36, .34, .32], [.48, .42, .33], [.30, .32, .34], [.42, .31, .25], [.52, .49, .44]];
  for (let i = 0; i < 150; i++) {
    const ring = i % 4, a = i / 150 * Math.PI * 2 * 4 + R() * .1, r = 78 + ring * 72 + R() * 40, x = Math.cos(a) * r, z = 6 + Math.sin(a) * r * 1.1, tall = R() < .3 + ring * .1, w = tall ? 14 + R() * 10 : 22 + R() * 26, d = tall ? 14 + R() * 8 : 11 + R() * 5, h = tall ? 34 + R() * 34 + ring * 7 : 13 + R() * 14 + ring * 4, ry = Math.round(R() * 2) * Math.PI / 2 + R() * .16 + .1, c = WALL[Math.floor(R() * 6)];
    if (Math.abs(x) < SITE.x + (w + d) / 2 + 9 && z > SITE.z0 - (w + d) / 2 - 12 && z < SITE.z1 + (w + d) / 2 + 9 || Math.abs(z + 132) < 26 && ring < 2) continue;
    bx(x, 0, z, w, h, d, ry, c, 1); const at = (ox, oz) => [x + ox * Math.cos(ry) + oz * Math.sin(ry), z - ox * Math.sin(ry) + oz * Math.cos(ry)], dk = c.map((q) => q * .62);
    bx(x, h, z, w + .5, .9, d + .5, ry, dk); { const [X, Z] = at((R() - .5) * w * .5, 0); bx(X, h, Z, 4.5, 3.4, 4.5, ry, dk); if (R() < .6) { const [q, s] = at((R() - .5) * w * .7, (R() - .5) * d * .5); tint(new THREE.CylinderGeometry(1.3, 1.3, 2.6, 12).translate(q, h + 2.6, s), [.30, .29, .27]); } }
    if (!tall && ring < 2) for (const s of [-1, 1]) for (let f = 1; f < h / 3.7 - 1; f++) { const [X, Z] = at(0, s * (d / 2 + .55)); bx(X, 1.0 + f * 3.7, Z, w * .94, 1.0, 1.1, ry, c.map((q) => q * .86)); }
  }
  for (let i = -9; i <= 9; i++) { const x = i * 34; bx(x, 0, -132, 2.4, 13, 5, 0, [.36, .35, .33]); bx(x, 13, -132, 34.2, 1.6, 17, 0, [.40, .39, .36]); for (const s of [-1, 1]) bx(x, 14.6, -132 + s * 8.2, 34.2, 1.1, .4, 0, [.46, .45, .42]); }
  for (let i = 0; i < 2; i++) { const r = 700 + i * 300, n = 90, P = [], I = []; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, h = 44 + i * 60 + Math.sin(a * 4 + i * 2) * 22 + Math.sin(a * 9 + 1) * 14 + Math.sin(a * 21 + i) * 6; P.push(Math.cos(a) * r, -5, Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a) * r); if (k < n) { const o = k * 2; I.push(o, o + 1, o + 3, o, o + 3, o + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); tint(g, [.20, .23, .22]); }
  const o = new THREE.Mesh(mergeGeometries(L), farMaterial()); o.name = '圍板外的城市'; o.userData.noAO = true; return o;
}
