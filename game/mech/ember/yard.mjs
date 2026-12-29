// 第一章的場景：廢鐵堆夾出來的巷子、貨櫃、伸出地面的巨手、龍門吊底下的空地、壓車機、圍籬外的工業區
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, solo, scrapMaterial, moundBoxes } from './scrap.mjs';
import { mudGround } from './stage.mjs';
import { car, carMaterials } from '../zero/props.js';
import { YARD, HEAPS, BOXES, BALES, CARS, HAND, CRUSHER, GANTRY } from './yard-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function buildYard({ scene, solid, pack, surf, models, tex }) {
  const root = new THREE.Group(), mat = scrapMaterial(surf.rust), R = rnd(9127); root.name = '廢鐵場'; scene.add(root);
  const count = (k, list) => list.filter((o) => o[0] === k).length, B = {};
  const batch = (k, n, name) => { const b = B[k] = new Batch(pack[k], mat, n, name || k); root.add(b.mesh); return b; };
  root.add(mudGround(tex, { wet: .5 }));
  // ---- 廢鐵堆
  for (const k of ['heapA', 'heapB', 'heapC', 'ridge']) batch(k, count(k, HEAPS), '廢鐵堆 ' + k);
  for (const [k, x, z, ry, s] of HEAPS) { B[k].add(x, 0, z, ry, s); for (const b of moundBoxes(pack[k], x, z, ry, s)) solid.add(b); }
  // ---- 貨櫃：頂上可以走
  for (const k of ['box0', 'box1', 'box2']) batch(k, count(k, BOXES), '貨櫃');
  for (const [k, x, z, ry, lv] of BOXES) { const y = lv * 2.6, q = Math.abs(Math.sin(ry)) > .7, hx = q ? 1.24 : 3.05, hz = q ? 3.05 : 1.24; B[k].mesh.setColorAt(B[k].add(x, y, z, ry), new THREE.Color(...[[.62, .95, 1.5], [1.35, .62, .5], [.72, 1.2, .7], [1.2, 1.05, .55]][Math.floor(R() * 4)])); solid.add({ x0: x - hx, x1: x + hx, y0: y, y1: y + 2.6, z0: z - hz, z1: z + hz, mat: 'metal' }); }
  // ---- 上貨櫃的踏板（斜坡）與兩櫃之間的板子
  const plank = batch('plank', 6, '踏板'), ramp = (x0, x1, y0, y1, z0, z1, axis, dir) => solid.add({ x0, x1, y0, y1, z0, z1, mat: 'metal', ramp: { axis, dir } });
  plank.add(-6.95, 1.27, -49.6, 0, 1, 0, -.505); plank.add(-6.95, 1.27, -48.85, 0, 1, 0, -.505); ramp(-9.15, -4.75, 0, 2.6, -50, -48.4, 'x', -1);
  // ---- 車磚、報廢車：打得到、吊得走
  const loads = [];
  for (let i = 0; i < 3; i++) batch('bale' + i, Math.ceil(BALES.length / 3) + 24, '車磚');
  BALES.forEach(([x, z, ry], i) => { const k = 'bale' + i % 3, id = B[k].add(x, 0, z, ry), box = solid.add({ x0: x - .85, x1: x + .85, y0: 0, y1: 1.08, z0: z - .72, z1: z + .72, mat: 'metal' }); if (z > 10) loads.push({ kind: 'bale', batch: B[k], id, box, p: V(x, 0, z), yaw: ry, r: 1.0, h: 1.1, mass: 1 }); });
  const cars = new CarBatch(root, 40);
  CARS.forEach(([x, z, ry, v]) => { const o = cars.add(v, R() < .45, x, 0, z, ry, R); const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), ex = .88 * c + 2.1 * s, ez = .88 * s + 2.1 * c, box = solid.add({ x0: x - ex, x1: x + ex, y0: 0, y1: 1.4, z0: z - ez, z1: z + ez, mat: 'metal', obb: { cx: x, cz: z, hx: .88, hz: 2.1, ry } }); loads.push({ kind: 'car', batch: cars, id: o, box, p: V(x, 0, z), yaw: ry, r: 1.9, h: 1.45, mass: 1.5 }); });
  // 疊在路邊的車：只當景，不能吊
  for (const [x, z, ry, n] of [[-17, -8, .1, 3], [-20.5, -4, 1.6, 2], [17.5, -8.5, .3, 3], [19, -3, 1.4, 2], [-13.5, -29.5, 1.2, 2], [14.5, -39.5, .2, 3]]) for (let i = 0; i < n; i++) {
    cars.add([0, 1, 3][(i + n) % 3], R() < .6, x + (R() - .5) * .25, i * 1.22, z + (R() - .5) * .25, ry + (R() - .5) * .16, R, (R() - .5) * .05, (R() - .5) * .05);
    if (!i) { const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), ex = .9 * c + 2.1 * s, ez = .9 * s + 2.1 * c; solid.add({ x0: x - ex, x1: x + ex, y0: 0, y1: n * 1.25, z0: z - ez, z1: z + ez, mat: 'metal', obb: { cx: x, cz: z, hx: .9, hz: 2.1, ry } }); } }
  // ---- 低低架著的拖車：滑鏟鑽過去
  { const g = new THREE.Group(), L = solo(pack.box1, mat, '架高的貨櫃'); L.position.y = 1.32; L.rotation.y = 0; g.add(L); g.position.set(9.8, 0, -17.6); root.add(g); solid.add({ x0: 6.7, x1: 12.9, y0: 1.32, y1: 3.9, z0: -18.85, z1: -16.35, mat: 'metal' });
    for (const [x, z] of [[6.95, -17.6], [12.65, -17.6]]) { B.bale0.add(x, 0, z, 1.57, [.9, 1.2, 1.1][0]); solid.add({ x0: x - .55, x1: x + .55, y0: 0, y1: 1.3, z0: z - .9, z1: z + .9, mat: 'metal' }); } }
  // ---- 散在路邊的碎鐵：小堆、單片，不擋路
  { const bits = B.bits = new Batch(pack.heapC, mat, 40, '碎鐵'); root.add(bits.mesh); let n = 0; for (let i = 0; i < 260 && n < 40; i++) { const z = -88 + R() * 172, x = (R() - .5) * 46, s = .14 + R() * .2; if (solid.floorAt(x, z, 3) > .05 || Math.abs(x) < 3 && R() < .7) continue; bits.add(x, -.16 * s * 3, z, R() * 6, s); n++; } }
  // ---- 巨手
  const hand = solo(pack.hand, mat, '巨手'); hand.position.set(...HAND); hand.rotation.y = -Math.PI / 2; hand.scale.setScalar(1.12); root.add(hand);
  solid.add({ x0: -1.4, x1: 1.4, y0: 0, y1: 3.2, z0: 3, z1: 6.4, mat: 'metal' });
  // ---- 龍門吊、壓車機
  const gantry = solo(pack.gantry, mat, '龍門吊'); gantry.position.set(0, 0, GANTRY.z); root.add(gantry);
  const rails = new THREE.Mesh(mergeGeometries([-1, 1].map((s) => new THREE.BoxGeometry(.14, .16, 72).translate(s * GANTRY.half, .08, 40))), surf.metal); rails.receiveShadow = true; root.add(rails);
  const crusher = solo(pack.crusher, mat, '壓車機'), ram = solo(pack.ram, mat, '壓板'); crusher.position.set(CRUSHER.x, 0, CRUSHER.z); root.add(crusher); ram.position.set(CRUSHER.x + 3.1, .1, CRUSHER.z); root.add(ram);
  for (const s of [-1, 1]) solid.add({ x0: CRUSHER.x - 3.7, x1: CRUSHER.x + 6.4, y0: 0, y1: 3, z0: CRUSHER.z + s * 2.05 - .5, z1: CRUSHER.z + s * 2.05 + .5, mat: 'metal' }); solid.add({ x0: CRUSHER.x - 3.8, x1: CRUSHER.x - 3, y0: 0, y1: 3, z0: CRUSHER.z - 2, z1: CRUSHER.z + 2, mat: 'metal' }); solid.add({ x0: CRUSHER.x + 3.6, x1: CRUSHER.x + 6.4, y0: 0, y1: 2.7, z0: CRUSHER.z - 2, z1: CRUSHER.z + 2, mat: 'metal' });
  // ---- 圍籬：北門、東門留口
  const F = [], X = YARD.x - 4; for (let z = YARD.z0 + 3; z < YARD.z1; z += 6) { F.push([-X, z, Math.PI / 2]); if (Math.abs(z - 31) > 7) F.push([X, z, -Math.PI / 2]); } for (let x = -X + 3; x < X; x += 6) { F.push([x, YARD.z0, Math.PI]); if (Math.abs(x) > 8) F.push([x, YARD.z1, 0]); }
  const fence = batch('fence', F.length, '圍籬'); for (const [x, z, ry] of F) fence.add(x, 0, z, ry);
  for (const [x0, x1, z0, z1] of [[-X - 1, -X + .2, YARD.z0, YARD.z1], [X - .2, X + 1, YARD.z0, 24], [X - .2, X + 1, 38, YARD.z1], [-X, X, YARD.z0 - 1, YARD.z0 + .2], [-X, -7, YARD.z1 - .2, YARD.z1 + 1], [7, X, YARD.z1 - .2, YARD.z1 + 1]]) solid.add({ x0, x1, y0: 0, y1: 6, z0, z1, mat: 'metal' });
  // 門外：人從這裡進來，玩家出不去
  for (const [x0, x1, z0, z1] of [[-9, 9, 104, 105], [70, 71, 20, 42]]) solid.add({ x0, x1, y0: 0, y1: 6, z0, z1, mat: 'metal' });
  // ---- 電線桿和電線
  const poles = [[-27, -88], [-28, -58], [-30, -30], [-28, -2], [-29.5, 26], [-29, 54], [-29, 82]], pole = batch('pole', poles.length + 4, '電線桿'), wires = [];
  poles.forEach(([x, z], i) => { pole.add(x, 0, z, .04 * i, 1, 0, (i % 3 - 1) * .03); if (!i) return; const [px, pz] = poles[i - 1]; for (const o of [-1, -.45, .45, 1]) { let a = V(px + o, 9, pz); for (let k = 1; k <= 8; k++) { const u = k / 8, b = V(px + (x - px) * u + o, 9 - Math.sin(u * Math.PI) * 1.1, pz + (z - pz) * u), d = b.clone().sub(a), g = new THREE.CylinderGeometry(.013, .013, d.length(), 3, 1, true).rotateX(Math.PI / 2); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); wires.push(g); a = b; } } });
  root.add(new THREE.Mesh(mergeGeometries(wires), new THREE.MeshStandardMaterial({ color: 0x14110f, roughness: .8 })));
  root.add(outskirts(rnd(4411)));
  // ---- 掃描道具：油桶、輪胎、瓦斯桶（打得爆）
  const put = (n, x, z, ry, o = {}) => models.add(n, x, o.y ?? solid.floorAt(x, z, 1), z, ry, { solid: true, ...o });
  for (const [x, z] of [[-3.6, -72], [-4.3, -71.4], [4.8, -58], [13, -30], [-14, 24.5], [-13.3, 25.2], [8.8, 37], [-1, 55.5], [-.2, 56.1], [14.5, 34], [-18.5, 40]]) put(R() < .5 ? 'Barrel_01' : 'barrel_03', x, z, R() * 6);
  for (const [x, z] of [[6, 41], [-11, 50.5], [12.6, 24.5], [-6.5, 36.5]]) put('propane_tank', x, z, R() * 6);
  for (let i = 0; i < 26; i++) { const x = (R() - .5) * 40, z = -80 + R() * 160; if (solid.floorAt(x, z, 1) > .05 || Math.abs(x) < 3.4 && z < 0) continue; put('old_tyre', x, z, R() * 6); }
  return { root, mat, B, pack, loads, gantry, crusher, ram, hand, cars,
    dispose() { scene.remove(root); root.traverse((o) => { if (o.isMesh && !o.userData.keep) o.geometry.dispose?.(); }); } };
}
// 一整批報廢車：同款同零件一次畫完，車漆各自不同；set 可以單獨搬動
const PAINT = [[.62, .60, .54], [.46, .20, .13], [.20, .33, .40], [.62, .47, .16], [.24, .30, .22], [.40, .41, .42]], PART = { body: 'carPaint', dark: 'carDark', metal: 'carMetal', glass: 'carGlass', lights: 'carLights' }, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _one = V(1, 1, 1);
class CarBatch {
  constructor(root, max) { this.root = root; this.max = max; this.kinds = new Map(); }
  add(variant, burned, x, y, z, ry, R, rx = 0, rz = 0) {
    const key = variant + ':' + burned; let k = this.kinds.get(key); if (!k) { const src = car(variant, burned), cm = carMaterials(); k = { n: 0, im: [] }; for (const p of Object.keys(PART)) if (src[p]) { const m = new THREE.InstancedMesh(src[p], cm[PART[p]], this.max); m.name = '報廢車 ' + p; m.count = 0; m.castShadow = p !== 'glass'; m.receiveShadow = true; m.frustumCulled = false; m.userData.keep = true; m.userData.part = p; k.im.push(m); this.root.add(m); } this.kinds.set(key, k); }
    const id = { k, i: k.n++ }, c = new THREE.Color(...PAINT[Math.floor(R() * PAINT.length)]); for (const m of k.im) { m.count = k.n; m.setColorAt(id.i, m.userData.part === 'body' && !burned ? c : c.clone().setRGB(1, 1, 1)); } this.set(id, V(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))); return id;
  }
  set(id, p, q) { _m.compose(p, q, _one); for (const m of id.k.im) { m.setMatrixAt(id.i, _m); m.instanceMatrix.needsUpdate = true; } }
}
// 圍籬外：煙囪、儲槽、廠房、港口吊車，和更遠的山。顏色與窗戶在著色器裡依位置產生
function outskirts(R) {
  const L = [], tint = (g, c, win = 0) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, win], i * 4); g = g.index ? g.toNonIndexed() : g; g.setAttribute('color', new THREE.BufferAttribute(a.length === g.attributes.position.count * 4 ? a : Float32Array.from({ length: g.attributes.position.count * 4 }, (_, i) => [...c, win][i % 4]), 4)); L.push(g); };
  const box = (x, z, w, h, d, ry, c, win, y = 0) => tint(new THREE.BoxGeometry(w, h, d).translate(0, h / 2 + y, 0).rotateY(ry).translate(x, 0, z), c, win), cyl = (x, z, r0, r1, h, c, n = 18) => tint(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, h / 2, z), c), bar = (x, y, z, w, h, d, c, rz = 0) => tint(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), c);
  const WALL = [[.34, .30, .25], [.42, .24, .17], [.25, .29, .30], [.46, .41, .33], [.30, .34, .27], [.22, .20, .19]], brick = [.34, .19, .14], steel = [.24, .22, .21];
  for (let i = 0; i < 74; i++) {
    const a = i / 74 * Math.PI * 2 + R() * .08, ring = i % 3, r = 92 + ring * 62 + R() * 34, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 16 + R() * 26, h = 6 + R() * 8 + ring * 3, d = 12 + R() * 18, ry = Math.round(R() * 3) * .5 + R() * .12, c = WALL[Math.floor(R() * 6)]; if (Math.abs(x) < 16 && z > 0 && z < 130 || x > 0 && x < 110 && Math.abs(z - 31) < 14 || Math.abs(x) < 62 + (w + d) / 2 && Math.abs(z) < 98 + (w + d) / 2) continue;
    box(x, z, w, h, d, ry, c, 1); const at = (ox, oz) => [x + ox * Math.cos(ry) + oz * Math.sin(ry), z - ox * Math.sin(ry) + oz * Math.cos(ry)], kind = R();
    if (kind < .42) { const n = Math.max(2, Math.round(w / 6)); for (let k = 0; k < n; k++) tint(new THREE.CylinderGeometry(2.6, 2.6, d, 3).rotateX(Math.PI / 2).scale(1.35, .8, 1).translate((k + .5) * w / n - w / 2, h + .6, 0).rotateY(ry).translate(x, 0, z), c); }
    else if (kind < .72) tint(new THREE.CylinderGeometry(d * .58, d * .58, w + 1, 3, 1).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, .32, 1).translate(0, h + d * .09, 0).rotateY(ry).translate(x, 0, z), [c[0] * .7, c[1] * .7, c[2] * .7]);
    else { for (let k = 0; k < 4; k++) { const [X, Z] = at((R() - .5) * w * .7, (R() - .5) * d * .6); box(X, Z, 1.5 + R() * 2, 1 + R() * 1.6, 1.5 + R() * 2, ry, steel, 0, h); } }
    if (R() < .5) { const [X, Z] = at(w / 2 + 2.5, (R() - .5) * d * .5); cyl(X, Z, .5, .45, h + 5 + R() * 7, steel, 10); }
  }
  for (const [x, z, h] of [[-96, 118, 62], [-82, 126, 54], [70, 168, 74], [-150, 30, 58], [128, 92, 48], [150, -60, 60]]) { cyl(x, z, 3.6, 2.1, h, brick, 22); for (const k of [2, 5]) tint(new THREE.CylinderGeometry(2.5 + k * .04, 2.5 + k * .04, .5, 22).translate(x, h - k, z), steel); }
  for (const [x, z, r, h] of [[-120, 82, 13, 15], [-92, 92, 9, 12], [98, 128, 12, 16], [116, 152, 12, 16], [120, 18, 10, 12]]) { cyl(x, z, r, r, h, [.50, .47, .41], 32); tint(new THREE.SphereGeometry(r * 1.6, 32, 6, 0, 7, 0, .675).translate(x, h - r * 1.25, z), [.46, .43, .38]); for (let k = 0; k < 10; k++) { const a = k * .16; bar(x + Math.cos(a) * r * 1.02, 1 + k * h / 10, z + Math.sin(a) * r * 1.02, 1.4, .2, 1.4, steel); } }
  for (const [x, z] of [[24, 200], [58, 214], [-34, 208]]) { for (const s of [-1, 1]) for (const k of [-1, 1]) { bar(x + s * 9, 22, z + k * 7, 1.3, 44, 1.3, brick); } bar(x, 14, z, 18, 1, 14, brick); bar(x, 44, z, 66, 2.4, 3, brick); bar(x - 10, 53, z, 1.2, 20, 1.2, brick); bar(x - 26, 53, z, 36, .5, .5, brick, .55); bar(x + 9, 53, z, 40, .5, .5, brick, -.5); }
  for (let i = 0; i < 2; i++) { const r = 620 + i * 260, n = 90, P = [], I = []; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, h = 34 + i * 50 + Math.sin(a * 5 + i * 2) * 15 + Math.sin(a * 11 + 1) * 11 + Math.sin(a * 23 + i) * 6; P.push(Math.cos(a) * r, -5, Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a) * r); if (k < n) { const o = k * 2; I.push(o, o + 1, o + 3, o, o + 3, o + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); tint(g, [.20, .19, .14]); }
  const m = farMaterial(); const o = new THREE.Mesh(mergeGeometries(L), m); o.name = '圍籬外'; o.userData.noAO = true; return o;
}
// 遠景房子的材質：髒牆面與窗戶依位置產生；顏色的第四格＝有沒有窗
export function farMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide, flatShading: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOw, vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOw = position; vOn = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOw, vOn; float oGlass, oGlow; float oh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float on(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(oh(i), oh(i+vec2(1,0)), f.x), mix(oh(i+vec2(0,1)), oh(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `
      { vec3 N = normalize(vOn), T = normalize(vec3(N.z, 0., -N.x) + 1e-5); float u = dot(vOw, T), y = vOw.y, side = 1. - smoothstep(.5, .8, abs(N.y)), px = fwidth(u) + fwidth(y); vec3 c = vColor.rgb;
        c *= .74 + .46 * on(vec2(u * .11, y * .19) + c.r * 90.); c *= 1. - side * .34 * smoothstep(.45, .95, on(vec2(u * 1.3, y * .09))); c *= 1. - side * .20 * (.5 + .5 * sin(u * 18.)) * (1. - smoothstep(.02, .16, px)); c = mix(c, vec3(.13, .10, .075), side * smoothstep(3., 0., y) * .55);
        vec2 g = vec2(u / 3.1, (y - 1.4) / 3.7), f = fract(g), id = floor(g); float w = side * step(.5, vColor.a) * step(0., id.y) * step(.18, f.x) * step(f.x, .82) * step(.30, f.y) * step(f.y, .72) * step(.28, oh(id * 1.7 + floor(vColor.r * 40.))); float bars = step(.06, abs(fract(f.x * 3.1) - .5)) * step(.05, abs(f.y - .51)); oGlass = w * mix(1., bars, 1. - smoothstep(.05, .3, px)); oGlow = oGlass * step(.90, oh(id + 7.));
        diffuseColor.rgb = mix(c, vec3(.018, .021, .024), oGlass); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.92, .16, oGlass);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.5, .72, .22) * oGlow;');
  };
  m.customProgramCacheKey = () => 'ember-outskirts-v2'; return m;
}
