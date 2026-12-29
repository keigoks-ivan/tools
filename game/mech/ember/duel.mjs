// 徒手對打：左鍵出拳（連按接三拳）、右鍵格擋（抓準時機＝彈開，他會露出空檔）。兩個人用同一套骨架，手腳照關鍵點擺
import * as THREE from 'three';
import { ik2 } from '../zero/human.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rr = (a, b) => a + Math.random() * (b - a), ease = (k) => k * k * (3 - 2 * k), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _i = new THREE.Quaternion(), _a = V();
const GUARD = { L: [.15, 1.36, .40], R: [-.15, 1.31, .30] }, BLOCK = { L: [.09, 1.50, .34], R: [-.08, 1.47, .31] };
// 每一招：dur 全長、hit 打到的時刻、reach 距離、dmg、手或腳的關鍵點 [時刻, x, y, z]（人物座標：左、上、前）、twist 上身轉、lean 前傾
export const MOVES = {
  jab: { dur: .34, hit: .13, reach: 1.55, dmg: 4, step: 1.6, L: [[0, .15, 1.36, .40], [.13, -.02, 1.46, .92], [.34, .15, 1.36, .40]], twist: [[0, 0], [.13, -.42], [.34, 0]], lean: .12 },
  cross: { dur: .42, hit: .17, reach: 1.58, dmg: 5, step: 2.0, R: [[0, -.15, 1.31, .30], [.06, -.24, 1.30, .12], [.17, .03, 1.46, .95], [.42, -.15, 1.31, .30]], twist: [[0, 0], [.06, -.25], [.17, .62], [.42, 0]], lean: .18 },
  hook: { dur: .56, hit: .22, reach: 1.58, dmg: 9, step: 2.4, L: [[0, .15, 1.36, .40], [.10, .52, 1.34, .10], [.22, -.10, 1.50, .72], [.32, -.30, 1.42, .48], [.56, .15, 1.36, .40]], twist: [[0, 0], [.10, .55], [.22, -.70], [.56, 0]], lean: .2, big: true },
  punch: { dur: .86, hit: .46, reach: 1.5, dmg: 15, step: 3.0, R: [[0, -.15, 1.31, .30], [.34, -.42, 1.36, -.16], [.46, .03, 1.47, .95], [.86, -.15, 1.31, .30]], twist: [[0, 0], [.34, -.62], [.46, .66], [.86, 0]], lean: .2 },
  swing: { dur: .92, hit: .50, reach: 1.5, dmg: 18, step: 3.0, L: [[0, .15, 1.36, .40], [.36, .66, 1.42, -.05], [.50, -.08, 1.52, .74], [.62, -.36, 1.40, .42], [.92, .15, 1.36, .40]], twist: [[0, 0], [.36, .75], [.50, -.8], [.92, 0]], lean: .22 },
  kick: { dur: 1.0, hit: .52, reach: 1.75, dmg: 16, step: 2.2, leg: [[0, -.12, .10, .0], [.34, -.12, .72, .34], [.52, -.02, 1.02, 1.05], [.68, -.10, .6, .4], [1.0, -.12, .10, .0]], twist: [[0, 0], [.52, .25], [1, 0]], lean: -.30, push: 3.4 },
  slash: { dur: .90, hit: .48, reach: 1.6, dmg: 20, step: 3.1, R: [[0, -.15, 1.31, .30], [.34, -.50, 1.72, .10], [.48, .06, 1.34, .84], [.60, .34, 1.04, .46], [.90, -.15, 1.31, .30]], twist: [[0, 0], [.34, -.7], [.48, .5], [.60, .75], [.9, 0]], lean: .24 },
  stab: { dur: .98, hit: .56, reach: 1.65, dmg: 24, step: 3.6, R: [[0, -.15, 1.31, .30], [.42, -.36, 1.08, -.26], [.56, .02, 1.20, 1.0], [.98, -.15, 1.31, .30]], twist: [[0, 0], [.42, -.75], [.56, .7], [.98, 0]], lean: .3 },
};
const CHAIN = ['jab', 'cross', 'hook'], SETS = [['punch', 'swing', 'kick'], ['slash', 'stab', 'kick', 'slash'], ['swing', 'stab', 'punch', 'slash']];
export const DUEL = { hp: 210, parry: .24, stun: 1.35, walk: 2.7, near: 1.04, breaks: [140, 70] };
const track = (K, t) => { if (t <= K[0][0]) return K[0]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const a = K[i - 1], b = K[i], k = ease((t - a[0]) / (b[0] - a[0])); return a.map((v, j) => lerp(v, b[j], k)); } return K[K.length - 1]; };
export function turnBone(b, axis, ang) { if (Math.abs(ang) < 1e-4) return; b.parent.getWorldQuaternion(_p); _q.setFromAxisAngle(axis, ang); b.quaternion.premultiply(_i.copy(_p).invert().multiply(_q).multiply(_p)); b.updateMatrixWorld(true); }

export class Fighter {
  constructor(s) { this.s = s; this.pos = s.pos; this.vel = V(); this.reset(); }
  reset() { this.yaw = 0; this.act = null; this.t = 0; this.stun = 0; this.guard = 0; this.guardT = 0; this.blockAt = -9; this.kneel = 0; this.kneelT = 0; this.jolt = 0; this.joltV = 0; this.side = 0; this.sideV = 0; this.L = V(...GUARD.L); this.R = V(...GUARD.R); this.foot = null; this.tw = 0; this.le = .06; this.vel.set(0, 0, 0); this.breath = Math.random() * 6; }
  start(m) { this.act = MOVES[m]; this.name = m; this.t = 0; this.done = false; }
  at(x, y, z, out = V()) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return out.set(this.pos.x + c * x + s * z, this.pos.y + y, this.pos.z - s * x + c * z); }
  push(d, v) { this.vel.addScaledVector(d, v); }
  hurt(k, side) { this.joltV += 7 * k; this.sideV += side * 5 * k; }
  update(dt, move = null) {
    const s = this.s, m = this.act; if (m) { this.t += dt; if (this.t >= m.dur) { this.act = null; this.foot = null; } } this.vel.multiplyScalar(Math.exp(-dt * 5.5)); this.pos.addScaledVector(this.vel, dt); const v = _a.copy(this.vel).multiplyScalar(.5); if (move) { this.pos.addScaledVector(move, dt); v.add(move); }
    this.stun = Math.max(0, this.stun - dt); this.guard = damp(this.guard, this.guardT, 18, dt); this.kneel = damp(this.kneel, this.kneelT, 5, dt); this.joltV += (-this.jolt * 120 - this.joltV * 13) * dt; this.jolt += this.joltV * dt; this.sideV += (-this.side * 120 - this.sideV * 13) * dt; this.side += this.sideV * dt; this.breath += dt * (this.stun > 0 ? 5 : 3.2);
    s.vel.copy(v).setY(0); s.mode = 'patrol'; s.crouchT = clamp(this.kneel + (this.act ? .10 : .16) + this.guard * .12, 0, 1); s.yaw = this.yaw - .32 * (1 - this.kneel); s.aimYaw = this.yaw; s.aimPitch = 0; s.update(dt); s.root.updateMatrixWorld(true);
    const B = s.B, left = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), fwd = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), tw = m?.twist ? track(m.twist, this.t)[1] : 0, slump = this.stun > 0 ? Math.min(1, this.stun * 2) : 0; this.tw = damp(this.tw, tw, 34, dt); this.le = damp(this.le, m ? m.lean : .08 + this.guard * .10 + slump * .24 + this.kneel * .34, 12, dt);
    turnBone(B.Spine, left, this.le - this.jolt * .55 + Math.sin(this.breath) * .012); turnBone(B.Spine1, UP, this.tw * .6); turnBone(B.Spine2, UP, this.tw * .4 + this.side * .5); turnBone(B.Spine2, fwd, this.side * .25); turnBone(B.Head, left, -this.le * .5 - this.jolt * .7 + slump * .35 + this.kneel * .25); turnBone(B.Head, UP, -this.tw * .8 + this.side * .6);
    const drop = this.kneel * .52 + slump * .10, bob = Math.sin(this.breath) * .008; for (const h of ['L', 'R']) {
      const g = GUARD[h], b = BLOCK[h], k = this.guard, w = m?.[h] ? track(m[h], this.t).slice(1) : [lerp(g[0], b[0], k), lerp(g[1], b[1], k) - slump * .34 + bob, lerp(g[2], b[2], k) - this.jolt * .3]; if (this.kneel > .02 && !m?.[h]) { const q = h === 'L' ? [.34, .10, .52] : [-.16, .95, .34]; for (let i = 0; i < 3; i++) w[i] = lerp(w[i], q[i] + (i === 1 ? drop : 0), this.kneel); }
      const to = this[h]; to.lerp(_a.set(...w), 1 - Math.exp(-dt * (m?.[h] ? 60 : 16))); const e = h === 'L' ? 1 : -1; ik2(B[h === 'L' ? 'LeftArm' : 'RightArm'], B[h === 'L' ? 'LeftForeArm' : 'RightForeArm'], B[h === 'L' ? 'LeftHand' : 'RightHand'], this.at(to.x, to.y - drop, to.z), this.at(e * .62, .82, -.05));
    }
    if (m?.leg) { const q = track(m.leg, this.t); if (q[2] > .16) ik2(B.RightUpLeg, B.RightLeg, B.RightFoot, this.at(q[1], q[2], q[3]), this.at(-.2, 1.5, 1.4)); }
    s.root.updateMatrixWorld(true);
  }
}
// io：{ hurt(dmg, from), sound(kind, p), spark(p, n, k), slow(sec, k), shake(k), breakAt(i), won() }
export class Duel {
  constructor(you, dog, io, box) { this.you = you; this.dog = dog; this.io = io; this.box = box; this.cam = V(); this.look = V(); this.reset(); }
  reset() { this.hp = DUEL.hp; this.phase = 0; this.rest = 1.2; this.chain = 0; this.chainT = 0; this.next = null; this.brk = 0; this.over = false; this.strafe = 1; this.cut = true; this.combo = 0; this.you.reset(); this.dog.reset(); }
  place(a, b) { this.you.pos.copy(a); this.dog.pos.copy(b); this.you.yaw = Math.atan2(b.x - a.x, b.z - a.z); this.dog.yaw = this.you.yaw + Math.PI; this.cut = true; }
  update(dt, c) {   // c：{ mx, my, hit（剛按下）, block（按住）}
    const Y = this.you, D = this.dog, io = this.io, d = V().subVectors(D.pos, Y.pos).setY(0), L = d.length() || 1; d.divideScalar(L); const right = V(-d.z, 0, d.x), yaw = Math.atan2(d.x, d.z), free = !this.over && this.brk <= 0;
    // ---- 你
    const was = Y.guardT; Y.yaw += wrap(yaw - Y.yaw) * (1 - Math.exp(-dt * 14)); Y.guardT = c.block && !Y.act && Y.stun <= 0 && free ? 1 : 0; if (Y.guardT && !was) Y.blockAt = io.now(); this.chainT -= dt; if (this.chainT < 0) this.chain = 0;
    if (c.hit && free && Y.stun <= 0) { if (!Y.act) this.swing(Y, L); else if (Y.t > Y.act.hit * .8) this.next = true; } if (this.next && !Y.act) { this.next = null; this.swing(Y, L); }
    const mv = V(); if (!Y.act && Y.stun <= 0 && !this.over) { mv.addScaledVector(d, c.my).addScaledVector(right, c.mx); const n = mv.length(); if (n > 1) mv.divideScalar(n); mv.multiplyScalar(DUEL.walk * (Y.guardT ? .5 : 1)); } if (Y.act && Y.t < Y.act.hit && L > 1.16) mv.addScaledVector(d, Math.min(Y.act.step * 1.7, (L - 1.12) / Math.max(.03, Y.act.hit - Y.t))); Y.update(dt, mv);
    if (Y.act && !Y.done && Y.t >= Y.act.hit) { Y.done = true; this.land(d, L); }
    // ---- 黑犬
    D.yaw += wrap(yaw + Math.PI - D.yaw) * (1 - Math.exp(-dt * (D.act && D.t > D.act.hit - .12 ? 2 : 9))); const mw = V(); this.rest -= dt;
    if (this.brk > 0) { this.brk -= dt; D.guardT = 0; D.kneelT = this.brk > .7 ? .85 : 0; if (this.brk <= 0) { this.rest = .5; D.kneelT = 0; } }
    else if (!this.over && D.stun <= 0) {
      if (D.act) { if (D.t < D.act.hit && D.t > D.act.hit * .45 && L > 1.15) mw.addScaledVector(d, -Math.min(5.5, (L - 1.1) / Math.max(.04, D.act.hit - D.t))); if (!D.done && D.t >= D.act.hit) { D.done = true; this.taken(d, L); } }
      else { const want = 1.9 + Math.sin(io.now() * .8) * .3; if (Math.random() < dt * .5) this.strafe *= -1; mw.addScaledVector(d, clamp((want - L) * 2.2, -2.3, 1.8)).addScaledVector(right, this.strafe * .7); D.guardT = Math.max(0, D.guardT - dt * 1.6); if (this.rest < 0 && L < 2.9) { const set = SETS[this.phase]; D.start(set[Math.floor(Math.random() * set.length)]); D.guardT = 0; this.rest = rr(...[[.9, 1.7], [.6, 1.3], [.5, 1.5]][this.phase]) + D.act.dur; this.combo = this.phase && Math.random() < .4 ? 1 : 0; io.sound('tell', D.at(0, 1.5, 0)); } }
      if (!D.act && this.combo) { this.combo = 0; if (D.stun <= 0) { D.start(['punch', 'slash', 'swing'][this.phase]); this.rest = rr(1, 1.8) + .9; } }
    }
    D.update(dt, mw);
    // ---- 不重疊、不出界
    const g = V().subVectors(D.pos, Y.pos).setY(0), q = g.length() || 1; if (q < DUEL.near) { g.multiplyScalar((DUEL.near - q) / q / 2); D.pos.add(g); Y.pos.sub(g); } for (const f of [Y, D]) { f.pos.x = clamp(f.pos.x, -this.box.x, this.box.x); f.pos.z = clamp(f.pos.z, this.box.z0, this.box.z1); }
    this.L = L; this.d = d;
  }
  swing(Y) { const m = CHAIN[this.chain]; this.chain = (this.chain + 1) % 3; this.chainT = .75; Y.start(m); this.io.sound('swing', Y.at(0, 1.4, .5)); }
  land(d, L) {
    const Y = this.you, D = this.dog, m = Y.act, io = this.io; if (L > m.reach || this.over || this.brk > 0) return; const p = D.at(0, 1.48, .12), n = d.clone().negate(), side = Y.name === 'cross' ? -1 : 1;
    const ready = D.stun <= 0 && !D.act; if (ready && Math.random() < [.30, .42, .36][this.phase] && !m.big) { D.guardT = 1; D.guard = .8; io.spark(D.at(0, 1.42, .3), n, .8); io.sound('guard', p); io.shake(.10); D.push(d, .8); this.rest = Math.min(this.rest, .22); return; }
    const k = D.stun > 0 ? 1.7 : 1, hard = m.big || D.stun > 0; this.hp -= m.dmg * k; D.hurt(m.big ? 1.5 : .9, side); D.push(d, m.big ? 3.2 : 1.1); if (D.act && !(D.t > D.act.hit * .82 && !D.done)) { D.act = null; this.rest = Math.max(this.rest, .5); } io.hit(p); io.spark(p, n, m.big ? 1.6 : 1); io.sound(m.big ? 'heavy' : 'hit', p); io.shake(m.big ? .32 : .16); io.slow(hard ? .09 : .045, hard ? .12 : .25);
    const at = DUEL.breaks[this.phase]; if (this.hp <= 0) { this.over = true; D.act = null; D.stun = 0; D.kneelT = 1; D.push(d, 5); D.hurt(2.4, side); io.slow(.9, .22); io.shake(.6); io.sound('fall', p); io.won(); } else if (at && this.hp <= at) { this.hp = at; this.phase++; this.brk = 2.6; D.act = null; D.stun = 0; D.push(d, 7); D.hurt(2, side); io.slow(.55, .22); io.shake(.5); io.sound('fall', p); io.breakAt(this.phase); }
  }
  taken(d, L) {
    const Y = this.you, D = this.dog, m = D.act, io = this.io; if (L > m.reach) return; const p = Y.at(0, 1.42, .25);
    if (Y.guardT) { if (io.now() - Y.blockAt < DUEL.parry) { D.act = null; D.stun = DUEL.stun; D.hurt(1.4, 1); D.push(d, 2.2); io.slow(.34, .18); io.spark(p, d, 2.4); io.sound('parry', p); io.shake(.24); this.rest = DUEL.stun + .6; this.combo = 0; io.parry?.(); return; } Y.push(d, -(m.push || 1.8)); Y.hurt(.5, 1); io.spark(p, d, 1); io.sound('guard', p); io.shake(.18); io.hurt(m.dmg * .16, D.pos); return; }
    Y.act = null; this.next = null; Y.stun = .30; Y.hurt(1.5, Math.random() < .5 ? 1 : -1); Y.push(d, -(m.push || 2.2) * 1.2); io.spark(p, d, 1.4); io.sound('heavy', p); io.shake(.42); io.slow(.06, .2); io.hurt(m.dmg, D.pos);
  }
  camera(cam, dt) {
    const Y = this.you.pos, D = this.dog.pos, d = _a.subVectors(D, Y).setY(0); const L = d.length() || 1; d.divideScalar(L); const want = V(Y.x - d.x * (1.25 + L * .20) - d.z * 1.78, Y.y + 1.66, Y.z - d.z * (1.25 + L * .20) + d.x * 1.78), at = V(lerp(Y.x, D.x, .52), Y.y + 1.16 - this.dog.kneel * .2, lerp(Y.z, D.z, .52)); if (this.cut) { this.cam.copy(want); this.look.copy(at); this.cut = false; } const k = 1 - Math.exp(-dt * 6.5); this.cam.lerp(want, k); this.look.lerp(at, 1 - Math.exp(-dt * 9)); cam.position.copy(this.cam); cam.up.copy(UP); cam.lookAt(this.look); cam.fov = 54;
  }
}
