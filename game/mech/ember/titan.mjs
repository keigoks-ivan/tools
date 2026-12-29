// 十七公尺高的軍用機甲：駝背、重心低、兩段骨頭踩地；出拳有收、有衝、有過頭再拉回來的重量。友軍綠、敵軍灰，共用腿
import * as THREE from 'three';
import { solo } from './scrap.mjs';
import { legIK, footPath } from './hauler.mjs';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k) => k * k * (3 - 2 * k), TAU = Math.PI * 2;
export const TITAN = { hip: 8.35, thigh: 3.9, shin: 4.2, foot: 1.15, gap: 1.75, waist: .95, sx: 3.95, sy: 4.05, upper: 3.1, head: 4.72, stride: 8.6, h: 16 };
// [左上臂前後, 外張, 內轉, 左前臂, 右上臂前後, 外張, 內轉, 右前臂, 上身前傾, 上身轉, 蹲低]
export const POSES = {
  walk: [-.18, .20, -.25, -.62, -.18, .20, -.25, -.62, .20, 0, .15], stand: [-.30, .30, -.35, -.75, -.12, .26, -.25, -.60, .24, .10, .45],
  guard: [-1.00, .12, -.55, -1.55, -.78, .18, -.55, -1.75, .26, .30, .95],
  windL: [.70, .55, -.30, -1.70, -.95, .20, -.50, -1.60, .10, .80, 1.25], hitL: [-1.62, -.12, -.10, -.10, .10, .40, -.40, -1.60, .42, -.75, 1.05],
  windR: [-.95, .20, -.50, -1.60, .70, .55, -.30, -1.70, .10, -.80, 1.25], hitR: [.10, .40, -.40, -1.60, -1.62, -.12, -.10, -.10, .42, .75, 1.05],
  over: [-2.75, .10, -.20, -.95, -2.75, .10, -.20, -.95, -.26, 0, .1], smash: [-.95, -.08, -.10, -.35, -.95, -.08, -.10, -.35, .72, 0, 1.7],
  grab: [-1.42, -.12, -.35, -.70, -1.42, -.12, -.35, -.70, .34, 0, 1.1], hurt: [.45, .75, .10, -.50, .30, .80, .10, -.60, -.34, .35, .8], limp: [.25, .12, 0, -.15, .20, .12, 0, -.15, .55, .1, 1.9], aim: [-.70, .35, -.40, -1.30, -.20, .30, -.30, -.75, .04, -.14, .8] };
export class Titan {
  constructor(pack, mat, { foe = false, name = '' } = {}) {
    const root = this.root = new THREE.Group(), g = (k) => solo(pack[k], mat, '重砲機 ' + k), at = (p, o, x, y, z) => { o.position.set(x, y, z); p.add(o); return o; }, flip = (o) => { o.children[0].scale.x *= -1; }; root.name = name || (foe ? '敵方機甲' : '鉚釘重砲'); this.foe = foe; root.rotation.order = 'YXZ';
    this.hips = at(root, new THREE.Group(), 0, TITAN.hip, 0); this.hips.add(g('mPelvis')); this.legs = [1, -1].map((s) => { const th = at(root, g('mThigh'), s * TITAN.gap, TITAN.hip, 0), sh = at(th, g('mShin'), 0, -TITAN.thigh, 0), ft = at(sh, g('mFoot'), 0, -TITAN.shin, 0); if (s < 0) [th, sh, ft].forEach(flip); th.rotation.order = 'ZXY'; ft.rotation.order = 'XZY'; return { s, th, sh, ft, x: 0 }; });
    this.torso = at(this.hips, new THREE.Group(), 0, TITAN.waist, 0); this.torso.add(g(foe ? 'eTorso' : 'mTorso')); this.head = at(this.torso, g(foe ? 'eHead' : 'mHead'), 0, TITAN.head, foe ? 1.25 : .75); this.torso.rotation.order = this.head.rotation.order = 'YXZ';
    const lamp = (x, y, z, w, h, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })); m.position.set(x, y, z); this.head.add(m); return m; };
    this.eyes = foe ? [lamp(0, .30, 1.345, 1.12, .085, [9, 1.3, .3])] : [lamp(.46, .61, 1.325, .56, .10, [.7, 2.0, 4.2]), lamp(-.42, .60, 1.35, .13, .13, [9, .7, .2])];
    if (foe) { this.core = new THREE.Mesh(new THREE.CircleGeometry(.80, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.4, 1.3, .22) })); this.core.position.set(0, 2.58, 3.045); this.torso.add(this.core); }
    else { this.gun = at(this.torso, new THREE.Group(), 1.72, 5.72, .5); this.barrel = g('mCannon'); this.gun.add(this.barrel); }
    this.arms = [1, -1].map((s) => { const up = at(this.torso, g(foe ? 'eUpArm' : 'mUpArm'), s * TITAN.sx, TITAN.sy, -.1), fo = at(up, g(foe ? 'eForeArm' : 'mForeArm'), 0, -TITAN.upper, 0); up.rotation.order = 'ZXY'; if (s < 0) [up, fo].forEach(flip); return { s, up, fo }; });
    this.p = root.position; this.yaw = 0; this.phase = Math.random(); this.move = 0; this.pose = [...POSES.stand]; this.vp = this.pose.map(() => 0); this.want = 'stand'; this.rate = 5; this.seq = null; this.dip = 0; this.fall = 0; this.kick = 0; this.shakeT = 0; this.gunPitch = -.12; this.t = Math.random() * 9; this.lunge = 0; this.look = 0; this.side = 1;
  }
  // 一串動作：[姿勢, 秒, 快慢, 到那一刻要做的事, 第幾成的時候做, 往前頂幾公尺]
  play(seq) { this.seq = seq.map((q) => [...q]); this._go(); }
  _go() { const q = this.seq?.[0]; this.seqT = 0; if (!q) { this.seq = null; return; } this.want = q[0]; this.rate = q[2] || 9; }
  hurt(k = 1) { this.shakeT = .6 * k; this.dip = Math.max(this.dip, .9 * k); this.play([['hurt', .45, 13, null, 0, -1.6 * k], ['guard', .5, 6]]); }
  fire() { this.kick = 1; }
  update(dt, { v = 0, turn = 0, hold = null, ground = () => 0 } = {}) {
    this.t += dt; const speed = Math.abs(v); let push = 0; if (this.seq) { this.seqT += dt; const q = this.seq[0]; push = q[5] || 0; if (q[3] && this.seqT > q[1] * (q[4] ?? .5)) { const f = q[3]; q[3] = null; f(); } if (this.seq && this.seqT > this.seq[0][1]) { this.seq.shift(); this._go(); } } if (!this.seq) { this.want = hold || (speed > .3 ? 'walk' : 'stand'); this.rate = 5; }
    const before = this.phase, T = POSES[this.want]; this.move = damp(this.move, clamp(speed / 3 + Math.abs(turn) * .5, 0, 1), 5, dt); this.phase += dt * Math.max(speed / TITAN.stride, Math.abs(turn) > .1 ? .4 : 0) * Math.sign(v || 1); let step = 0;
    // 彈簧：衝過頭一點再拉回來，看得出重量
    const w = this.rate, h = Math.min(dt, .034) / 2; for (let n = 0; n < 2; n++) for (let i = 0; i < 11; i++) { this.vp[i] += ((T[i] - this.pose[i]) * w * w - this.vp[i] * 1.35 * w) * h; this.pose[i] += this.vp[i] * h; } const P = this.pose;
    this.lunge = damp(this.lunge, push, 9, dt); this.dip = damp(this.dip, 0, 6, dt); this.kick = damp(this.kick, 0, 4.5, dt); this.shakeT = Math.max(0, this.shakeT - dt);
    const ph = this.phase * TAU, m = this.move, f = ease(clamp(this.fall, 0, 1)), br = Math.sin(this.t * 1.25), j = this.shakeT > 0 ? Math.sin(this.t * 70) * .035 * this.shakeT : 0, reach = TITAN.stride * .3 * clamp(speed / 3.4, .25, 1.15) * m, bob = Math.abs(Math.sin(ph)) * .42 * m;
    const hy = TITAN.hip - .10 - bob - this.dip - P[10] * (1 - f) * .75 + br * .05 * (1 - m); this.hips.position.set(Math.sin(ph) * .55 * m, hy, this.lunge * .55); this.hips.rotation.set(.05, Math.sin(ph) * .09 * m, Math.sin(ph) * .06 * m);
    const wide = 1 - m * .55;
    for (const L of this.legs) {
      const u = this.phase + (L.s > 0 ? 0 : .5), [fz, up] = footPath(u, reach), z = fz + (L.s === this.side ? 1.45 : -1.25) * wide - this.lunge * .55, y = up * 1.9 * m, dx = L.s * (.75 * wide + .12) - this.hips.position.x, down = hy - TITAN.foot - y, len = Math.hypot(down, dx), [a, b] = legIK(z + .05, -len, TITAN.thigh, TITAN.shin), tilt = Math.atan2(dx, down);
      L.th.position.set(L.s * TITAN.gap + this.hips.position.x, hy, this.hips.position.z); L.th.rotation.set(a - f * .7 * (L.s > 0 ? 1 : .3), 0, tilt); L.sh.rotation.x = b + f * 1.0 * (L.s > 0 ? 1 : .4); L.ft.rotation.set(-a - b + up * .42 * m, L.s * .10, -tilt); if (Math.floor(u) !== Math.floor(before + (L.s > 0 ? 0 : .5)) && m > .15) { step = L.s; this.dip = .42 * m; }
    }
    const [L, R] = this.arms, sw = Math.sin(ph) * .42 * m * (this.want === 'walk' ? 1 : .15), lag = Math.sin(ph - .7) * .20 * m, b1 = br * .025;
    L.up.rotation.set(P[0] + sw + b1, P[2], P[1] + b1); L.fo.rotation.x = P[3] - Math.max(0, lag); R.up.rotation.set(P[4] - sw + b1, -P[6], -P[5] - b1); R.fo.rotation.x = P[7] - Math.max(0, -lag);
    this.torso.rotation.set(P[8] + br * .012 - this.kick * .20 + j + this.dip * .10, P[9] - sw * .42 - this.kick * .10, -this.hips.rotation.z * 1.3 + j); this.head.rotation.set(-P[8] * .75 + br * .01, clamp(-P[9] * .8 + this.look, -.9, .9), 0);
    if (this.gun) { this.gun.rotation.set(this.gunPitch - P[8] * .9, -P[9], 0); this.barrel.position.z = -this.kick * 1.5; } if (this.core) this.core.material.color.setRGB(4.4, 1.3, .22).multiplyScalar(f > .8 ? .05 : .75 + .25 * Math.sin(this.t * 7) + (this.hot || 0) * 2.5); if (f > .8) for (const e of this.eyes) e.visible = false;
    this.root.rotation.set(-f * 1.42 * (this.fallDir ?? 1), this.yaw, f * .12); this.p.y = ground(this.p.x, this.p.z) + f * 1.7; return step;
  }
  part(o, x, y, z, out = V()) { o.updateWorldMatrix(true, false); return out.set(x, y, z).applyMatrix4(o.matrixWorld); }
  chest(out) { return this.part(this.torso, 0, 2.8, 1.6, out); } fist(s, out) { const A = this.arms[s > 0 ? 0 : 1]; return this.part(A.fo, 0, -4.6, 0, out); } muzzle(out) { return this.part(this.gun || this.torso, 0, this.gun ? .05 : 2.58, this.gun ? 5.6 : 3.2, out); } footAt(s, out) { return this.part(this.legs[s > 0 ? 0 : 1].ft, 0, -1.1, .4, out); }
  face(x, z) { return wrap(Math.atan2(x - this.p.x, z - this.p.z) - this.yaw); }
}
