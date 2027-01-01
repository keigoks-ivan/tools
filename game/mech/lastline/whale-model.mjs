// 巨型地效機「黑鯨」：船身、引擎、砲塔，和它在空中的姿勢。第四章、第六章的運輸機、本篇的空中砲艦共用。
import * as THREE from 'three';
import { kit, C } from './part-kit.mjs';
import { WHALE } from './dash-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ================================================================ 黑鯨：貼著海面飛的巨型地效船
function loft(b, rings, tint, n = 20) {   // rings：[z, 半寬, 底, 頂]
  const pos = [], nor = [], uv = [], P = (r, i) => { const [z, w, y0, y1] = r, t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = .62; return V(Math.sign(c) * Math.abs(c) ** e * w, (y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** e * (y1 - y0) / 2 - (s < -.2 ? (1 - Math.abs(c)) * w * .16 : 0), z); };
  const N = (r, i) => P(r, i).sub(V(0, (r[2] + r[3]) / 2, r[0])).divide(V(Math.max(.01, r[1]) ** 1.1, Math.max(.01, (r[3] - r[2]) / 2) ** 1.1, 1)).normalize();
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { const A = rings[k], B = rings[k + 1], q = [[A, i], [B, i], [B, i + 1], [A, i], [B, i + 1], [A, i + 1]]; for (const [r, j] of q.reverse()) { const p = P(r, j), m = N(r, j); pos.push(p.x, p.y, p.z); nor.push(m.x, m.y, m.z); uv.push(j / n, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.put(g, tint);
}
function slab(b, pts, y, h, tint, axis = 'y') { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z))); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: .35, bevelThickness: .35, bevelSegments: 1 }); if (axis === 'y') g.rotateX(Math.PI / 2).translate(0, y, 0); else g.rotateY(-Math.PI / 2).translate(y, 0, 0); b.put(g, tint); }
let whaleG = null;
export function whaleGeo() {
  if (whaleG) return whaleG;
  const b = kit(), top = C.navy, low = [.27, .3, .32];
  loft(b, [[-88, .5, 9, 10.4], [-85, 3.4, 6.4, 13], [-78, 6.4, 3.4, 15.6], [-66, 8.2, 1.4, 17], [-48, 9, .6, 17.4], [-10, 9.2, .2, 17.4], [30, 9, .6, 17.2], [52, 7.4, 3.6, 17], [72, 4.6, 8, 16.8], [88, 1.6, 12, 16.4], [91, .4, 13.4, 15.4]], top, 24);
  loft(b, [[-80, 5.0, 2.6, 8], [-66, 8.0, .7, 7.2], [-48, 8.95, -.1, 7], [-10, 9.2, -.5, 7], [30, 8.95, -.1, 7.2], [50, 7.2, 3, 8.4]], low, 20); for (const s of [-1, 1]) { b.box(s * 9.15, 6.8, -12, .3, .7, 92, C.red); for (let z = -56; z < 44; z += 4.4) b.box(s * 9.3, 12.2, z, .2, .9, 1.7, z % 8.8 > 1 ? C.lampWarm : C.dark); }
  // 駕駛艙、雷達
  b.box(0, 18.0, -70, 8, 2.6, 8, top, .1); b.box(0, 18.6, -74.2, 7.2, 1.1, .4, C.lampCyan, -.25); for (const s of [-1, 1]) b.box(s * 4.1, 18.5, -70.6, .2, 1, 5.4, C.lampCyan); b.box(0, 20.5, -66, 1, 4, 1, C.steel); b.tube(0, 23.2, -66, 2.4, 2.4, .7, C.pale, 'y', 16);
  // 主翼與端板
  for (const s of [-1, 1]) {
    slab(b, [[s * 8, -26], [s * 46, -12], [s * 48, 16], [s * 8, 26]], 11.2, 2.4, top); slab(b, [[s * 9, 17], [s * 46, 9], [s * 46, 17], [s * 9, 27]], 8.6, .7, C.steel); b.box(s * 48.6, 7.4, 3, 1.8, 13, 34, top); b.box(s * 48.6, 1.2, 3, 2.8, 3, 38, low); b.box(s * 49.6, 11, 3, .2, 1, 24, C.red); b.box(s * 48.6, 14.3, -13.6, 1.2, .7, 1.4, s > 0 ? [.3, 5, .8] : C.lampRed);
    for (let i = 0; i < 4; i++) b.box(s * (14 + i * 8.6), 11.6, 1, .5, .24, 36 - i * 3, C.steel); b.box(s * 28, 11.6, 0, 12, .12, 12, [.3, .31, .3]);
    slab(b, [[s * 7, -66], [s * 34, -61], [s * 34, -52], [s * 7, -48]], 15.4, 1.5, top);   // 前翼：引擎掛在上面
    for (let z = 0; z < 5; z++) b.box(s * 9.4, 3.4, -44 + z * 18, .9, 2.2, 11, C.steel);
  }
  // 尾翼
  slab(b, [[58, 14], [86, 14], [96, 48], [80, 48]], 1.1, 2.2, top, 'x'); for (const s of [-1, 1]) slab(b, [[s * .5, 76], [s * 27, 88], [s * 27, 97], [s * .5, 98]], 48.6, 1.3, top); b.box(0, 50, 90, 2.2, 1.6, 16, top); b.box(0, 51.2, 96, 1, .8, 1, C.lampRed); for (const s of [-1, 1]) { b.box(s * 1.4, 33, 80, .1, 8, 9, C.red); b.box(s * 1.45, 33, 80, .1, 2, 5, C.pale); }
  // 背上的飛彈筒，三組，斜著往上
  for (const z of [-46, 6, 24]) { b.box(0, 18, z + 2, 9, 1.4, 9, C.steel); for (const s of [-1, 1]) { b.tube(s * 2.4, 22.2, z, 1.75, 1.75, 15, C.hull, 'z', 14); } }
  for (let z = -56; z < 56; z += 9) b.box(0, 17.5, z, 13, .16, .4, C.steel); b.box(0, 17.6, 54, 7, 1.2, 8, C.steel);
  const g = b.build();
  const e = kit(); e.tube(0, 0, 0, 2.7, 2.5, 9, top, 'z', 20, true); e.tube(0, 0, -4.6, 2.95, 2.75, 1.4, C.pale, 'z', 20, true); e.tube(0, 0, 5.2, 1.9, 2.5, 2.6, C.steel, 'z', 18, true); e.tube(0, 0, -3.4, 2.5, 2.5, .3, C.dark, 'z', 20); e.tube(0, 0, -4.2, .1, .8, 1.5, C.pale, 'z', 12); for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; e.box(Math.cos(t) * 1.55, Math.sin(t) * 1.55, -3.7, 1.9, .34, .16, C.steel, 0, 0, t); } e.tube(0, 0, 4.6, 1.8, 1.8, .2, [6, 2.2, .6], 'z', 18); e.box(0, -2.9, 0, .8, 1.4, 5, C.steel);
  const h = kit(); h.tube(0, -.6, 0, 2.3, 2.6, 1.2, C.steel, 'y', 16); h.box(0, 1.1, .4, 3.8, 2.6, 4.6, top); h.box(0, 1.2, -2.2, 3, 1.8, 1, C.steel); for (const s of [-1, 1]) { h.tube(s * .8, 1.3, -5.6, .3, .36, 7, C.steel, 'z', 10); h.tube(s * .8, 1.3, -9, .48, .48, .9, C.dark, 'z', 10); } h.box(1.5, 2.8, .6, .7, .9, .9, C.dark); h.box(1.5, 2.8, .1, .5, .5, .1, C.lampRed);
  return whaleG = { hull: g, engine: e.build(), gun: h.build() };
}

export class Whale {
  constructor(set) {
    this.set = set; const G = whaleGeo(), root = this.root = new THREE.Group(); root.name = '黑鯨'; root.visible = false; set.root.add(root);
    const mesh = (g, n) => { const m = new THREE.Mesh(g, set.mat); m.castShadow = m.receiveShadow = true; m.name = n; root.add(m); return m; }; this.hull = mesh(G.hull, '黑鯨・船身');
    this.eng = WHALE.engines.map((p) => { const m = mesh(G.engine, '黑鯨・引擎'); m.position.set(...p); return m; }); this.gun = WHALE.guns.map((p) => { const m = mesh(G.gun, '黑鯨・砲塔'); m.position.set(...p); return m; });
    this.flame = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 15, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 13), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.1, .34), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 8); this.flame.userData.noAO = true; this.flame.frustumCulled = false; root.add(this.flame);
    this.reset();
  }
  reset() { Object.assign(this, { state: 'off', t: 0, u: 150, y: 90, z: 520, bank: 0, pitch: 0, yaw: 0, vy: 0, leanT: 12, msl: 7, shot: 0, hurt: 0, part: 0, prey: [], smoke: 0, wake: 0, speed: 0, lean: 0 }); this.root.visible = false; for (const m of [...this.eng, ...this.gun]) { m.visible = true; m.rotation.set(0, 0, 0); } }
  get up() { return this.state !== 'off'; }
  get left() { return this.prey.reduce((n, e) => n + Math.max(0, e.dead ? 0 : e.ap), 0); }
  get full() { return WHALE.gunAp * 4 + WHALE.engineAp * 8; }
  get life() { return this.state === 'guns' || this.state === 'enter' ? (this.left + WHALE.engineAp * 8) / this.full : this.left / this.full; }
  place() { const r = this.root; r.position.set(this.u, this.y, this.z); r.rotation.set(this.pitch, this.yaw, this.bank, 'YXZ'); r.updateMatrixWorld(true); }
  world(p, out = V()) { return out.set(...p).applyMatrix4(this.root.matrixWorld); }
}
