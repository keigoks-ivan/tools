// 第七章的黑犬：開著一台「借來的」敵機。跟在旁邊開槍、把巨獸的手釘在地上、把蒼焰丟進牠嘴裡。
import * as THREE from 'three';
import { Mech } from '../mechs.js';
import { equipSaber } from '../close-quarters.mjs';
import { POSE, setPose, blendPose } from '../hound-duel.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = THREE.MathUtils.smoothstep;
export const MPOSE = {
  pin: { torso: [.62, 0, 0], head: .2, L: [-.95, -.1, .12, -.25], R: [-.9, .1, .12, -.3], hipL: -1.35, kneeL: 1.5, hipR: .2, kneeR: 1.45, sit: -3.2, wrist: [1.5, 0] },
  hold: { torso: [.25, .3, 0], head: -.25, L: [-1.1, 0, .35, -.7], R: [-1.1, 0, .35, -.7], hipL: -.6, kneeL: .8, hipR: .45, kneeR: .6, sit: -1.6 },
  wind: { torso: [.25, -1.15, -.1], head: -.1, L: [-1.5, -.3, .1, -.4], R: [-1.5, .3, .1, -.4], hipL: -.6, kneeL: 1, hipR: .55, kneeR: .7, sit: -2.2 },
  hurl: { torso: [-.1, 1, .1], head: -.3, L: [-2.4, 0, .1, -.1], R: [-2.4, 0, .1, -.1], hipL: -.7, kneeL: .5, hipR: .7, kneeR: .25, sit: -1 },
  sit: { torso: [.32, .1, .08], head: -.25, L: [-.5, 0, .4, -.5], R: [0, 0, -.3, -.2], hipL: -1.5, kneeL: 1.2, hipR: -1.4, kneeR: 1.5, sit: -7.4 },
  ride: { torso: [.75, .35, 0], head: -.5, L: [-.3, 0, .7, -.7], R: [.4, 0, -.6, -.8], hipL: -.85, kneeL: 1.1, hipR: .4, kneeR: .9, sit: -1.8 },
};
for (const k in MPOSE) MPOSE[k] = blendPose(MPOSE[k], MPOSE[k], 0);   // 補滿沒寫到的關節
export class Mate {
  constructor(scene) {
    const m = this.m = new Mech('grunt', 'grunt'); this.root = m.root; this.root.name = '黑犬的機甲'; scene.add(this.root); equipSaber(m, new THREE.Color(3.4, .5, .16)); this.pos = this.root.position; this.vel = V(); this.yaw = Math.PI; this.jump = null; this.pose = null; this.poseK = 0; this.fireT = 1; this.floor = 0; this.goal = V(); this.flying = false; this.aim = null; this.shot = null; this.arm = true;
    // 紅圍巾：跟他本人一樣
    const red = new THREE.MeshStandardMaterial({ color: 0xa8121a, roughness: .92, side: THREE.DoubleSide }), g = new THREE.Group(), roll = new THREE.Mesh(new THREE.TorusGeometry(1.75, .62, 8, 22).rotateX(Math.PI / 2).scale(1.15, .8, 1.1), red); g.add(roll); this.tails = [-1, 1].map((k) => { const t = new THREE.Mesh(new THREE.PlaneGeometry(1.5, k < 0 ? 9.5 : 7.4, 5, 12).translate(0, k < 0 ? -4.75 : -3.7, 0), red); t.position.set(k * .7, 0, -1.7); t.userData.b = t.geometry.attributes.position.array.slice(); g.add(t); return t; }); g.traverse((o) => { o.castShadow = true; }); m.bones.torso.add(g); g.position.set(0, 4.6, 0); this.t = 0;
  }
  show(on) { this.root.visible = on; }
  put(p, yaw) { this.pos.copy(p); this.goal.copy(p); this.yaw = yaw; this.vel.set(0, 0, 0); this.jump = null; this.pose = null; this.poseK = 0; this.flying = false; this.floor = p.y; this.saber(false); }
  saber(on) { if (this.m.saber) { this.m.saber.visible = on; this.m.saber.scale.setScalar(on ? 1 : .01); } }
  lose(on) { const b = this.m.bones.shoulderR; if (b) b.scale.setScalar(on ? .001 : 1); this.arm = !on; }
  leap(to, T, apex, then) { this.jump = { a: this.pos.clone(), b: to, t: 0, T, apex, then }; this.pose = null; }
  tick(dt, face) {
    this.t += dt; const p = this.pos, was = V().copy(p), J = this.jump; let moving = 0;
    if (J) { J.t += dt; const k = Math.min(1, J.t / J.T); p.lerpVectors(J.a, J.b, smooth(k, 0, 1) * .4 + k * .6); p.y += Math.sin(Math.PI * k) * J.apex; if (k >= 1) { this.jump = null; this.floor = J.b.y; this.goal.copy(J.b); this.m.impact?.(1.4, V(0, -1, 0), 4); J.then?.(); } }
    else { const d = V().copy(this.goal).sub(p); if (!this.flying) d.y = 0; const L = d.length(); if (L > 2) { const v = Math.min(this.flying ? 90 : 34, L * 2.4); p.addScaledVector(d.divideScalar(L), Math.min(L, v * dt)); moving = v; } if (!this.flying) p.y = this.floor; }
    if (dt > 0) this.vel.subVectors(p, was).divideScalar(dt).clampLength(0, 110); const air = !!J || this.flying, want = J || moving > 12 && !this.flying ? Math.atan2(this.vel.x, this.vel.z) : face ? Math.atan2(face.x - p.x, face.z - p.z) : this.yaw, dy = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += dy * (1 - Math.exp(-7 * dt));
    this.m.animate(dt, { vel: this.vel, grounded: !air, clearance: air ? 30 : 0, boost: !air && moving > 24 ? 1 : 0, flight: air ? 1 : 0, torsoYaw: this.yaw, pitch: 0, thrust: air ? 1 : moving > 24 ? .6 : 0, aim: this.aim && !this.pose ? this.aim : null, lean: 0, groundAt: () => this.floor });
    this.poseK = damp(this.poseK, this.pose ? 1 : 0, 9, dt); if (this.pose) { this.m.legYaw = this.yaw; setPose(this.m, this.pose, this.poseK); }
    const wind = clamp(this.vel.length() / 40, .15, 1); for (const [i, t] of this.tails.entries()) { const a = t.geometry.attributes.position, b = t.userData.b; for (let n = 0; n < a.count; n++) { const y = -b[n * 3 + 1], k = y / 9; a.setY(n, -y * (1 - .55 * wind)); a.setZ(n, -y * .8 * wind - Math.abs(Math.sin(k * 5 - this.t * 7 + i)) * k * 1.1); a.setX(n, b[n * 3] + Math.sin(k * 4 - this.t * 5.4 + i * 2) * k * .9); } a.needsUpdate = true; t.geometry.computeVertexNormals(); }
  }
  muzzle(out) { this.root.updateMatrixWorld(true); return this.m.muzzle.getWorldPosition(out); }
}
export { POSE, setPose, blendPose };
