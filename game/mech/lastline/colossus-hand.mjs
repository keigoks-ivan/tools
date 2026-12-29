// 海底伸出來的巨爪：第六章結尾露臉，第七章的巨獸接著用。前臂長 90 公尺；原點在手肘，手指朝 +y。
import * as THREE from 'three';
import { WYRM, wyrmMaterial } from './wyrm.mjs';

export class ColossusHand {
  constructor(parent, mat, flip = 1) {
    mat = mat?.userData.heat ? mat : wyrmMaterial(); const g = { arm: WYRM.fore, palm: WYRM.palm, joint: WYRM.joint, tip: WYRM.claw }, mesh = (q, to) => { const m = new THREE.Mesh(q, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; }, node = (to, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; };
    this.root = new THREE.Group(); this.root.name = '巨手'; this.root.scale.set(flip, 1, 1); parent.add(this.root); mesh(g.arm, this.root); this.wrist = node(this.root, 0, 90, 0); mesh(g.palm, this.wrist);
    this.fingers = [-1.5, -.5, .5, 1.5].map((i) => this.digit(node, mesh, g, i * 9, 29, 0, 1 - Math.abs(i - .2) * .07)); this.thumb = this.digit(node, mesh, g, 20, 10, 0, .95, 2); this.thumb.base.rotation.z = -1.05; this.pose(0);
  }
  digit(node, mesh, g, x, y, z, s, n = 3) { const base = node(this.wrist, x, y, z); base.scale.setScalar(s); const bones = [node(base, 0, 0, 0)]; mesh(g.joint, bones[0]); for (let i = 1; i < n; i++) { const b = node(bones[i - 1], 0, 20, 0); b.scale.setScalar(.92); mesh(i === n - 1 ? g.tip : g.joint, b); bones.push(b); } return { base, bones }; }
  // 0＝張開、1＝握緊
  pose(k, bend = 0) { this.wrist.rotation.x = bend; this.fingers.forEach((f, i) => { f.base.rotation.z = (1.5 - i) * .1 * (1 - k); f.bones.forEach((b, n) => { b.rotation.x = -(.1 + k * [1.05, 1.35, 1.1][n]); }); }); this.thumb.bones.forEach((b, n) => { b.rotation.x = -(.1 + k * [.8, 1.1][n]); }); }
}
