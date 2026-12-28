// 海底伸出來的巨手：第六章結尾露臉，第七章的巨獸接著用。前臂長 90 公尺；原點在手肘，手指朝 +y。
import * as THREE from 'three';
import { kit, C } from './dash-set.mjs';

const HULL = [.075, .085, .095], PLATE = [.13, .14, .145], RUST = [.17, .085, .05], HOT = [7, 1.1, .25];
let G = null;
function parts() {
  if (G) return G; const a = kit(), p = kit(), f = kit(), t = kit();
  // 前臂：一節一節的裝甲環，中間露出紅光
  a.tube(0, 44, 0, 9, 11, 88, HULL, 'y', 18); for (let i = 0; i < 6; i++) { const y = 8 + i * 14, r = 14.6 - i * .85; a.tube(0, y, 0, r, r + 1.6, 10, i % 2 ? PLATE : HULL, 'y', 12); a.tube(0, y + 6, 0, r - 2.4, r - 2.4, 2.2, HOT, 'y', 12, true); for (let q = 0; q < 6; q++) { const n = q / 6 * Math.PI * 2; a.box(Math.cos(n) * (r + .9), y, Math.sin(n) * (r + .9), 1.6, 8.6, 5.4, q % 2 ? RUST : PLATE, 0, -n); } } for (const s of [-1, 1]) { a.tube(s * 13.2, 44, 5, 1.5, 1.5, 70, C.steel, 'y', 10); a.tube(s * 11.4, 40, -7, 1, 1, 74, C.dark, 'y', 8); } a.tube(0, 90, 0, 8.4, 8.4, 24, C.steel, 'x', 20); for (const s of [-1, 1]) a.tube(s * 12.4, 90, 0, 6.4, 6.4, 1.6, RUST, 'x', 16);
  // 手掌
  p.box(0, 15, 0, 34, 28, 11, HULL); p.box(0, 17, 6.4, 29, 22, 3, PLATE); p.box(0, 15, -6.2, 27, 21, 2, C.dark); p.tube(0, 14, -7.4, 5.4, 5.4, 1, HOT, 'z', 20); p.tube(0, 14, -7.3, 6.8, 6.8, 1.2, C.steel, 'z', 20, true); for (let i = 0; i < 4; i++) { p.tube((i - 1.5) * 9, 29, 0, 4, 4, 7.4, C.steel, 'x', 14); p.box((i - 1.5) * 9, 19, 8.2, 5.6, 15, 1.6, i % 2 ? RUST : HULL, .06); } p.tube(18, 8, 0, 4.4, 4.4, 9, C.steel, 'y', 14);
  // 一節手指（長 20）與指尖的爪
  f.box(0, 10, 0, 6.6, 17, 7, HULL); f.box(0, 11, 3.7, 7.4, 13, 1.8, PLATE); f.box(0, 10, -3.6, 5, 13, 1, C.dark); for (const s of [-1, 1]) f.box(s * 3.6, 10, 0, .8, 14, 4.4, RUST); f.tube(0, 20, 0, 3.4, 3.4, 7.4, C.steel, 'x', 14); f.box(0, 2.6, 4.2, 6, 1, 1, HOT);
  t.box(0, 6, 0, 6.2, 12, 6.4, HULL); t.box(0, 7, 3.4, 6.6, 9, 1.4, PLATE); t.put(new THREE.ConeGeometry(3.4, 17, 5).rotateX(.18).translate(0, 19, -1.2), C.steel);
  return G = { arm: a.build(), palm: p.build(), joint: f.build(), tip: t.build() };
}
export class ColossusHand {
  constructor(parent, mat, flip = 1) {
    const g = parts(), mesh = (q, to) => { const m = new THREE.Mesh(q, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; }, node = (to, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; };
    this.root = new THREE.Group(); this.root.name = '巨手'; this.root.scale.set(flip, 1, 1); parent.add(this.root); mesh(g.arm, this.root); this.wrist = node(this.root, 0, 90, 0); mesh(g.palm, this.wrist);
    this.fingers = [-1.5, -.5, .5, 1.5].map((i) => this.digit(node, mesh, g, i * 9, 29, 0, 1 - Math.abs(i - .2) * .07)); this.thumb = this.digit(node, mesh, g, 20, 10, 0, .95, 2); this.thumb.base.rotation.z = -1.05; this.pose(0);
  }
  digit(node, mesh, g, x, y, z, s, n = 3) { const base = node(this.wrist, x, y, z); base.scale.setScalar(s); const bones = [node(base, 0, 0, 0)]; mesh(g.joint, bones[0]); for (let i = 1; i < n; i++) { const b = node(bones[i - 1], 0, 20, 0); b.scale.setScalar(.92); mesh(i === n - 1 ? g.tip : g.joint, b); bones.push(b); } return { base, bones }; }
  // 0＝張開、1＝握緊
  pose(k, bend = 0) { this.wrist.rotation.x = bend; this.fingers.forEach((f, i) => { f.base.rotation.z = (1.5 - i) * .1 * (1 - k); f.bones.forEach((b, n) => { b.rotation.x = -(.1 + k * [1.05, 1.35, 1.1][n]); }); }); this.thumb.bones.forEach((b, n) => { b.rotation.x = -(.1 + k * [.8, 1.1][n]); }); }
}
