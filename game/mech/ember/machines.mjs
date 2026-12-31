// 第二章的機器：撲上來的破碎機、直直衝撞的推土機、敵方機甲、甩鐵球的拆樓機、滿地的混凝土塊；加上引擎與鑽頭的聲音
import * as THREE from 'three';
import { solo, Batch } from './scrap.mjs';
import { Hauler } from './hauler.mjs';
import { BREAKER as K, DOZER as D, RIVAL as Q, WRECKER as W, swing, fronted } from './site-plan.mjs';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, UP = V(0, 1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// 從圍板缺口開進來：到了定點才開始打
function enter(u, dt, H, v = 11) { const g = u.gate; if (!g) return false; const dx = g.x - u.p.x, dz = g.z - u.p.z, d = Math.hypot(dx, dz); u.yaw = turn(u.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 6)); u.v.set(dx / (d || 1) * v, 0, dz / (d || 1) * v); if (d < 1.4) { u.gate = null; u.t = 0; } u.p.x += u.v.x * dt; u.p.z += u.v.z * dt; H.passed?.(u); return true; }
const apart = (u, H, r, k = 2.4) => { let x = 0, z = 0; for (const b of H.others) if (b !== u && b.on && !b.dead) { const ex = u.p.x - b.p.x, ez = u.p.z - b.p.z, e = Math.hypot(ex, ez), s = r + b.r - 2.3; if (e < s && e > .01) { x += ex / e * (s - e) * k; z += ez / e * (s - e) * k; } } return [x, z]; };

// ---- 混凝土塊：掉下來、滾兩下就停；同一批畫完
export class Chunks {
  constructor(pack, mat, root, solid, n = 30) { this.solid = solid; this.L = []; this.i = 0; for (let k = 0; k < 3; k++) { const b = new Batch(pack['chunk' + k], mat, n, '混凝土塊'); root.add(b.mesh); b.mesh.frustumCulled = false; for (let i = 0; i < n; i++) { b.add(0, -50, 0); b.hide(i); } for (let i = 0; i < n; i++) this.L.push({ b, id: i, on: false, p: V(), v: V(), r: V(), w: V(), s: 1 }); } this.L.sort((a, b) => a.id - b.id); }
  drop(p, v, s = 1) { const c = this.L[this.i++ % this.L.length]; c.on = c.live = true; c.p.copy(p); c.v.copy(v); c.r.set(rr(0, 6), rr(0, 6), rr(0, 6)); c.w.set(rr(-5, 5), rr(-3, 3), rr(-5, 5)); c.s = s; return c; }
  burst(p, n, dir, spread = 2, s = 1) { for (let i = 0; i < n; i++) this.drop(p.clone().add(V(rr(-spread, spread), rr(-spread, spread), rr(-.4, .4))), dir.clone().multiplyScalar(rr(1, 5)).add(V(rr(-2, 2), rr(-1, 2.5), rr(-2, 2))), rr(.5, 1.25) * s); }
  clear() { for (const c of this.L) if (c.on) { c.on = c.live = false; c.b.hide(c.id); } }
  update(dt) { for (const c of this.L) { if (!c.live) continue; c.v.y -= 16 * dt; c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt); const f = this.solid.floorAt(c.p.x, c.p.z, c.p.y + .6) + .2 * c.s; if (c.p.y < f) { c.p.y = f; if (c.v.y < -2.4) { c.v.y *= -.22; c.v.x *= .5; c.v.z *= .5; c.w.multiplyScalar(.45); } else { c.live = false; c.r.x = Math.round(c.r.x / Math.PI) * Math.PI + rr(-.2, .2); c.r.z = Math.round(c.r.z / Math.PI) * Math.PI + rr(-.2, .2); } } c.b.set(c.id, c.p, _q.setFromEuler(_e.set(c.r.x, c.r.y, c.r.z)), c.s); } }
}

// ---- 破碎機：靠近、舉錘、敲下來；遠的那種會丟水泥塊
export class Breaker {
  constructor(pack, mat, root) { const g = this.root = new THREE.Group(); this.base = solo(pack.brkBase, mat, '破碎機底盤'); this.body = solo(pack.brkBody, mat, '破碎機'); this.arm = solo(pack.brkArm, mat, '破碎機手臂'); this.body.position.y = 1.2; this.arm.position.set(0, .75, .8); this.body.add(this.arm); g.add(this.base, this.body); g.scale.setScalar(1.85); g.visible = false; root.add(g); this.p = V(); this.v = V(); this.on = false; this.r = 2.3; this.mass = 2; this.kind = 'breaker'; this.h = 2.6; }
  // 打得傷嗎：kind＝drill 鑽、jab 戳、ram 撞、slab 東西砸到、crash 被丟出去摔到
  take(dmg) { return dmg; }
  spawn(x, z, type, gate = null) { this.p.set(x, 0, z); this.gate = gate; this.type = type; this.hp = K.hp; this.on = true; this.dead = this.held = this.air = false; this.state = 'come'; this.t = 0; this.cool = type === 'thrower' ? 2 : .4; this.yaw = x > 0 ? -Math.PI / 2 : Math.PI / 2; this.tilt = 0; this.root.visible = true; this.side = Math.random() < .5 ? 1 : -1; this.hitT = 9; this.root.rotation.set(0, this.yaw, 0); this.root.position.copy(this.p); }
  hide() { this.on = false; this.root.visible = false; }
  // H＝{pos, yaw, others, solid, strike(b), lob(b), fx, audio}
  update(dt, H) {
    if (!this.on) return; this.t += dt; this.hitT += dt; const g = this.root;
    if (this.dead) { if (!this.held && !this.air) { this.tilt = damp(this.tilt, .16, 6, dt); g.position.copy(this.p); g.rotation.set(this.tilt, this.yaw, this.tilt * .6 * this.side); this.body.position.y = damp(this.body.position.y, .95, 5, dt); this.arm.rotation.x = damp(this.arm.rotation.x, .55, 5, dt); } return; }
    const inbound = enter(this, dt, H), dx = H.pos.x - this.p.x, dz = H.pos.z - this.p.z, d = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, dz), far = this.type === 'thrower', keep = far ? K.throwFar : K.reach * .84; let vx = 0, vz = 0, arm = -.12 + Math.sin(this.t * 5) * .03; this.cool -= dt;
    if (inbound) ; else if (this.state === 'come') {
      const s = d > keep + 1 ? 1 : far && d < keep - 7 ? -.6 : 0, o = far ? .5 * this.side : 0; vx = (dx * s + dz * o) / d * K.speed; vz = (dz * s - dx * o) / d * K.speed;
      if (H.may(this)) if (far ? this.cool < 0 && d < 38 : d < K.reach && Math.abs(Math.atan2(Math.sin(face - this.yaw), Math.cos(face - this.yaw))) < .5 && this.cool < 0) { this.state = 'wind'; this.t = 0; H.audio.servo?.(1); }
    } else if (this.state === 'wind') { const k = clamp(this.t / K.wind, 0, 1); arm = lerp(-.12, -1.15, k * k); if (k >= 1) { this.state = 'hit'; this.t = 0; this.done = false; } }
    else if (this.state === 'hit') { const k = clamp(this.t / .16, 0, 1); arm = lerp(-1.15, .30, k); if (k >= 1 && !this.done) { this.done = true; if (far) H.lob(this); else H.strike(this); if (this.state === 'stun') return; } if (this.t > .55) { this.state = 'come'; this.cool = far ? K.throwEvery : 1.15; this.t = 0; } }
    else if (this.state === 'stun') { arm = -.95 + Math.sin(this.t * 22) * .05; if (this.t > K.stun) { this.state = 'come'; this.cool = .5; this.t = 0; } }
    if (!inbound) { const [ax, az] = apart(this, H, 4); vx += ax; vz += az; this.v.x = damp(this.v.x, vx, 4, dt); this.v.z = damp(this.v.z, vz, 4, dt); } const ox = this.p.x, oz = this.p.z; if (!inbound) { this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; } if (d < 4.8) { this.p.x -= dx / d * (4.8 - d); this.p.z -= dz / d * (4.8 - d); }
    if (inbound) ; else if (Math.abs(this.p.x) < 41.4) H.solid.pushOut(this.p, 1.9, 0, 3, .8); if (!inbound && Math.hypot(this.p.x - ox, this.p.z - oz) < K.speed * dt * .2 && this.state === 'come' && d > keep + 2) { this.p.x += dz / d * this.side * dt * 4; this.p.z -= dx / d * this.side * dt * 4; if (Math.random() < dt * .6) this.side *= -1; H.solid.pushOut(this.p, 1.9, 0, 3, .8); }
    const slow = this.state === 'stun' ? 0 : 1; if (!inbound) this.yaw = turn(this.yaw, face, 1 - Math.exp(-dt * 4.5 * slow)); const v = Math.hypot(this.v.x, this.v.z); this.p.y = 0;
    g.position.set(this.p.x + (this.hitT < .12 ? rr(-.06, .06) : 0), Math.abs(Math.sin(this.t * 13)) * .03 * v / K.speed, this.p.z); g.rotation.set(-this.v.length() * .008, this.yaw, Math.sin(this.t * 9) * .012 * v / K.speed); this.arm.rotation.x = arm; this.body.position.y = 1.2; this.body.rotation.y = Math.sin(this.t * 1.7) * .05 * slow;
    if (d < 34) H.audio.vehicleLoop?.('brk' + this.n, this.p, 'tank', .35 + v * .06);
  }
}

// ---- 裝甲推土機：對準 → 按喇叭 → 直直衝。正面有大鏟，鑽不動；擋下它、閃開讓它撞牆，或從旁邊、後面打
export class Dozer extends Breaker {
  constructor(pack, mat, root) { super({ ...pack, brkBase: pack.dozHull, brkBody: pack.dozBlade, brkArm: pack.dozBlade }, mat, root); this.arm.visible = false; this.root.scale.setScalar(1.06); this.body.position.set(0, .22, 3.05); this.kind = 'dozer'; this.r = 3.1; this.h = 3.6; this.mass = 3; this.blade = 0; }
  spawn(x, z, type, gate) { super.spawn(x, z, type, gate); this.hp = D.hp; this.cool = .8; this.detour = this.shy = 0; if (!this.side) this.side = 1; }
  take(dmg, from, kind) { if (kind === 'slab') { this.daze(); return D.slab; } if (kind === 'crash' || this.state === 'stun' || !fronted(this.p, this.yaw, from, D.front)) return dmg; return 0; }
  daze() { this.state = 'stun'; this.t = 0; }
  update(dt, H) {
    if (!this.on) return; this.t += dt; this.hitT += dt; const g = this.root;
    if (this.dead) { if (!this.held && !this.air) { this.tilt = damp(this.tilt, .10, 6, dt); g.position.copy(this.p); g.rotation.set(this.tilt, this.yaw, this.tilt * .7 * this.side); this.body.position.y = damp(this.body.position.y, -.05, 5, dt); } return; }
    const inbound = enter(this, dt, H, 13), dx = H.pos.x - this.p.x, dz = H.pos.z - this.p.z, d = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, dz), off = Math.abs(wrap(face - this.yaw)), s = this.state; let v = 0, steer = 1.7, blade = .30, buzz = 0, aim = face; this.cool -= dt;
    if (inbound) blade = .1;
    // 撞到東西之後：先倒車，再斜著繞開，換個角度再衝
    else if (s === 'come' && this.detour > 0) { this.detour -= dt; const go = this.detour < 2; v = go ? D.crawl * 1.7 : -D.crawl * 1.3; aim = go ? face + 1.25 * this.side : this.yaw; steer = 2.2; if (this.detour <= 0) this.cool = .25; }
    else if (s === 'come') { v = off > .9 ? 0 : d > D.far * .7 ? D.crawl * 1.6 : d < D.near && this.shy < 1.4 ? -D.crawl * 1.2 : D.crawl * .35; this.shy = d < D.near ? this.shy + dt : Math.max(0, this.shy - dt); if (this.cool < 0 && off < (d < D.near ? .3 : .14) && d > (this.shy > 1.4 ? 0 : D.near * .8) && d < D.far && H.may(this)) { this.state = 'wind'; this.t = 0; H.audio.alarmPing?.(); H.audio.servo?.(1); } }
    else if (s === 'wind') { v = -1.1; steer = this.t < D.wind - .25 ? 2.4 : 0; blade = .02; buzz = .05; if (this.t > D.wind) { this.state = 'dash'; this.t = 0; H.audio.saberSwing?.(); } }
    else if (s === 'dash') { v = D.speed; steer = .35; blade = 0; buzz = .03; if (d < 5.6 && off < 1.0) { const r = H.crash(this); if (r === 'parry') { this.v.set(-dx / d * 9, 0, -dz / d * 9); this.daze(); } else { this.state = 'come'; this.cool = D.rest; this.v.multiplyScalar(.2); } this.t = 0; } else if (this.t > D.dash || this.t > .5 && off > 1.9 && d > 9) { this.state = 'come'; this.t = 0; this.cool = D.rest * .6; } }
    else if (s === 'stun') { v = 0; steer = 0; blade = -.05; if (this.t > D.stun) { this.state = 'come'; this.t = 0; this.cool = .8; } }
    if (!inbound) {
      this.yaw += clamp(wrap(aim - this.yaw), -steer * dt, steer * dt); const k = this.state === 'dash' ? 9 : 3, [ax, az] = this.state === 'dash' ? [0, 0] : apart(this, H, 4.6); if (this.state === 'stun') { this.v.x = damp(this.v.x, 0, 3, dt); this.v.z = damp(this.v.z, 0, 3, dt); } else { this.v.x = damp(this.v.x, Math.sin(this.yaw) * v + ax, k, dt); this.v.z = damp(this.v.z, Math.cos(this.yaw) * v + az, k, dt); }
      const ox = this.p.x, oz = this.p.z, want = Math.hypot(this.v.x, this.v.z) * dt; this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; if (d < 5.2) { this.p.x -= dx / d * (5.2 - d); this.p.z -= dz / d * (5.2 - d); } H.passed?.(this); H.solid.pushOut(this.p, 2.3, 0, 3, .8);
      if (this.state === 'dash' && this.t > .25 && Math.hypot(this.p.x - ox, this.p.z - oz) < want * .45) { H.smash(this.p.clone().add(V(Math.sin(this.yaw) * 3.4, .6, Math.cos(this.yaw) * 3.4))); this.daze(); this.v.set(0, 0, 0); this.side *= -1; this.detour = 3; }
    }
    this.p.y = 0; const sp = this.v.length(), sh = buzz + (this.hitT < .12 ? .05 : 0) + (this.state === 'stun' ? .012 : 0); g.position.set(this.p.x + rr(-sh, sh), Math.abs(Math.sin(this.t * 15)) * .02 * Math.min(1, sp / 6), this.p.z); this.pitch = damp(this.pitch || 0, this.state === 'wind' ? .035 : this.state === 'dash' ? -.03 : 0, 6, dt); g.rotation.set(this.pitch, this.yaw, Math.sin(this.t * 11) * .006 * Math.min(1, sp / 5)); this.blade = damp(this.blade, blade, 7, dt); this.body.position.y = this.blade; this.body.rotation.x = -this.blade * .25;
    if (d < 44) H.audio.vehicleLoop?.('brk' + this.n, this.p, 'tank', .6 + Math.min(1, sp / 12) * .5);
  }
}

// ---- 敵方機甲：跟你同一種骨架。鑽頭往後拉 → 整台撲上來刺；離遠了就丟水泥塊
export class Rival {
  constructor(pack, mat, root) { const m = this.mech = new Hauler(pack, mat); this.root = m.root; this.root.name = '敵方機甲'; m.lampMat.color.setRGB(7, .75, .22); m.glassMat.color.set(0x1a0806); this.root.visible = false; root.add(m.root); this.p = V(); this.v = V(); this.on = false; this.kind = 'mech'; this.r = 2.6; this.h = 8; }
  spawn(x, z, type, gate, weak = false) { this.p.set(x, 0, z); this.gate = gate; this.type = type; this.max = this.hp = weak ? Q.weak : Q.hp; this.on = this.root.visible = true; this.dead = this.held = this.air = false; this.state = 'come'; this.t = 0; this.cool = 1.4; this.lobT = 3; this.guard = 0; this.guardCd = 1; this.yaw = x > 0 ? -Math.PI / 2 : Math.PI / 2; this.side = Math.random() < .5 ? 1 : -1; this.hitT = 9; this.jam = 0; this.v.set(0, 0, 0); this.mech.fall = this.mech.roll = 0; this.mech.lampMat.color.setRGB(7, .75, .22); }
  hide() { this.on = this.root.visible = false; }
  take(dmg, from, kind) {
    if (this.state === 'stun') return dmg; const shut = this.guard > 0 && fronted(this.p, this.yaw, from, 1.1);
    if (kind === 'slab') { if (!shut) { this.state = 'stun'; this.t = Q.stun - 1.3; } this.guard = 0; return Q.slab; } if (shut) return 0; return kind === 'ram' ? dmg * .6 : dmg * .72;
  }
  daze() { this.state = 'stun'; this.t = 0; this.guard = 0; }
  update(dt, H) {
    if (!this.on) return; this.t += dt; this.hitT += dt; const M = this.mech, old = this.yaw;
    if (this.dead) { M.fall = damp(M.fall, 1, 2.2, dt); M.roll = damp(M.roll, .13 * this.side, 2, dt); M.update(dt, {}); this.root.position.copy(this.p); return; }
    const inbound = enter(this, dt, H, 9), dx = H.pos.x - this.p.x, dz = H.pos.z - this.p.z, d = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, dz), off = Math.abs(wrap(face - this.yaw)), mad = this.hp < this.max * .5 ? 1.35 : 1, s = this.state; let fw = 0, sd = 0, drill = 0, lift = 0, back = 0; this.cool -= dt * mad; this.lobT -= dt; this.guardCd -= dt; this.guard -= dt;
    if (!inbound && s === 'come') {
      fw = d > Q.reach * .95 ? 1 : d < Q.reach * .7 ? -.7 : 0; sd = d < 13 ? .55 * this.side : .15 * this.side; if (Math.random() < dt * .35) this.side *= -1;
      if (H.drilling && d < 11 && this.guard <= 0 && this.guardCd <= 0) { this.guard = Q.guard; this.guardCd = Q.guard + 1.9 / mad; H.audio.servo?.(1); } if (this.guard > 0) { lift = 1; fw *= .4; sd *= .3; } if (this.jam > .5) { sd = this.side; fw *= .5; }
      if (this.guard <= 0 && this.cool < 0 && d < Q.reach + 3 && off < .4 && H.may(this)) { this.state = 'wind'; this.t = 0; H.audio.alarmPing?.(); } else if (d > 16 && this.lobT < 0 && off < .4 && H.may(this)) { this.state = 'heave'; this.t = 0; this.done = false; H.audio.servo?.(1); }
    } else if (s === 'wind') { back = clamp(this.t / (Q.wind / mad) * 1.5, 0, 1); drill = 1; if (this.t > Q.wind / mad) { this.state = 'lunge'; this.t = 0; this.done = false; H.audio.saberSwing?.(); } }
    else if (s === 'lunge') { drill = 1; fw = this.t < Q.lunge ? 2.5 : 0; if (this.t > .2 && !this.done && (d < Q.reach + .4 || this.t > Q.lunge)) { this.done = true; H.stab(this, d < Q.reach + 1.1 && off < .7); } if (this.state === 'lunge' && this.t > .85) { this.state = 'come'; this.t = 0; this.cool = Q.rest; } }
    else if (s === 'heave') { lift = this.t < .75 ? 1 : 0; if (this.t > .75 && !this.done) { this.done = true; H.lob(this); } if (this.t > 1.2) { this.state = 'come'; this.t = 0; this.lobT = Q.throwEvery; } }
    else if (s === 'stun' && this.t > Q.stun) { this.state = 'come'; this.t = 0; this.cool = .7; }
    if (!inbound) {
      const [ax, az] = apart(this, H, 4.4), S = Math.sin(this.yaw), C = Math.cos(this.yaw), k = this.state === 'lunge' ? 14 : 3.4, z = this.state === 'stun' ? 0 : Q.speed * mad; this.v.x = damp(this.v.x, (S * fw + C * sd) * z + ax, k, dt); this.v.z = damp(this.v.z, (C * fw - S * sd) * z + az, k, dt); this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; if (d < 5) { this.p.x -= dx / d * (5 - d); this.p.z -= dz / d * (5 - d); } H.passed?.(this); { const ox = this.p.x, oz = this.p.z; H.solid.pushOut(this.p, 1.8, 0, 6, .9); this.jam = Math.max(0, (this.jam || 0) + (Math.hypot(this.p.x - ox, this.p.z - oz) > .01 && d > Q.reach ? dt * 2 : -dt)); } const w = this.state === 'stun' ? 0 : this.state === 'lunge' ? .6 : 2.3; this.yaw += clamp(wrap(face - this.yaw) * (1 - Math.exp(-dt * 6)), -w * dt, w * dt);
    }
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw), f = this.v.x * S + this.v.z * C, e = this.v.x * C - this.v.z * S; this.sway = damp(this.sway || 0, this.state === 'stun' ? .10 + Math.sin(this.t * 6) * .04 : this.hitT < .15 ? .05 * this.side : 0, 7, dt); M.roll = this.sway; const foot = M.update(dt, { v: f, side: e, turn: wrap(this.yaw - old) / Math.max(dt, 1e-3), drill, lift, push: this.state === 'stun' ? -.16 : this.state === 'lunge' ? .20 : back * -.10 });
    this.back = damp(this.back || 0, back, 12, dt); if (this.back > .01) { const q = this.back; M.right.up.rotation.x = lerp(M.right.up.rotation.x, .42, q); M.right.fo.rotation.x = lerp(M.right.fo.rotation.x, -1.75, q); M.torso.rotation.y = -.42 * q; } else M.torso.rotation.y = damp(M.torso.rotation.y, 0, 10, dt); if (this.state === 'stun') { M.left.up.rotation.x = lerp(M.left.up.rotation.x, .15, .7); M.right.up.rotation.x = lerp(M.right.up.rotation.x, .1, .7); }
    M.lampMat.color.setRGB(this.state === 'wind' ? 14 : 7, this.state === 'wind' ? 3 : .75, .3); this.root.position.copy(this.p); this.root.rotation.y = this.yaw; if (foot) H.step?.(this, foot); if (d < 44) H.audio.vehicleLoop?.('brk' + this.n, this.p, 'tank', .7 + Math.min(1, Math.abs(f) / 8) * .3);
  }
}

// ---- 拆樓機：鐵球往後拉 → 盪過來；用鏟斗頂回去就會砸到自己
export class Wrecker {
  constructor(pack, mat, root) {
    const g = this.root = new THREE.Group(); this.base = solo(pack.wrkBase, mat, '拆樓機底盤'); this.body = solo(pack.wrkBody, mat, '拆樓機'); this.boom = solo(pack.wrkBoom, mat, '拆樓機大臂'); this.body.position.y = 2.1; this.boom.position.set(1.0, 1.1, 1.6); this.body.add(this.boom); g.add(this.base, this.body); this.ball = solo(pack.ball, mat, '鐵球'); g.visible = false; root.add(g, this.ball);
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1, 6), new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: .6, metalness: .6 })); this.rope.frustumCulled = false; this.rope.castShadow = true; root.add(this.rope); this.p = V(); this.top = V(); this.b = V(); this.from = V(); this.to = V(); this.bv = V(); this.hide();
  }
  hide() { this.on = false; this.root.visible = this.ball.visible = this.rope.visible = false; this.state = 'off'; }
  start() { this.on = true; this.root.visible = this.ball.visible = this.rope.visible = true; this.layers = W.layers; this.state = 'enter'; this.t = 0; this.drill = 0; this.count = 0; this.p.set(W.from[0], 0, W.from[1]); this.yaw = -Math.PI / 2; this.baseYaw = -Math.PI / 2; this.lean = W.lean; this.sag = 0; this.rig(0); this.b.copy(this.top).setY(6); this.root.rotation.set(0, 0, 0); this.body.rotation.set(0, 0, 0); this.body.position.y = 2.1; }
  tip() { return this.boom.localToWorld(this.top.set(0, 19.1 / 1, 0)); }
  rig(dt) { this.root.position.copy(this.p); this.base.rotation.y = this.baseYaw; this.body.rotation.y = this.yaw; this.boom.rotation.x = this.lean + this.sag; this.root.updateMatrixWorld(true); this.tip(); void dt; }
  // H＝{pos, eye, hit(p, v), smash(p), audio, solid}
  update(dt, H) {
    if (!this.on) return; this.t += dt; const dx = H.pos.x - this.p.x, dz = H.pos.z - this.p.z, d = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, dz), s = this.state, hang = V(this.top.x, 6.4, this.top.z), far = V(dx / d, 0, dz / d);
    if (s === 'enter') { const k = clamp(this.t / 6.5, 0, 1); this.p.x = lerp(W.from[0], W.at[0], k); this.p.z = lerp(W.from[1], W.at[1], k); this.yaw = turn(this.yaw, face, 1 - Math.exp(-dt * .8)); if (k >= 1) this.go('idle'); }
    else if (s !== 'dead' && s !== 'stun') this.yaw = turn(this.yaw, face, 1 - Math.exp(-dt * (s === 'swing' || s === 'back' ? .5 : 1.7)));
    const reach = clamp(d - 7, 9, 21); this.lean = damp(this.lean, s === 'dead' ? 1.25 : Math.asin(clamp((reach - 2) / 19.1, .2, .96)), .9, dt); this.sag = damp(this.sag, s === 'stun' ? .10 : 0, 4, dt); this.rig(dt);
    if (s === 'idle' && this.t > W.rest - (W.layers - this.layers) * .3 && d < 30) this.go('wind');
    if (s === 'wind') { const k = clamp(this.t / (W.wind - (W.layers - this.layers) * .15), 0, 1), e = k * k * (3 - 2 * k); hang.addScaledVector(far, -10 * e); hang.y += 4.2 * e; if (k >= 1) { this.from.copy(this.b); this.to.copy(H.eye).addScaledVector(H.vel, W.swing * .7).setY(4.6); this.go('swing'); H.audio.saberSwing?.(); } }
    if (s === 'swing') { const k = clamp(this.t / W.swing, 0, 1), q = swing(this.top, this.from, this.to, k); this.b.set(q.x, q.y, q.z); if (k >= 1) { const near = Math.hypot(H.pos.x - this.b.x, H.pos.z - this.b.z) < 4.1, r = near ? H.hit(this) : (H.smash(this.b), 'miss'); if (r === 'parry') { this.from.copy(this.b); this.go('return'); } else { this.count++; this.go('back'); this.from.copy(this.b); } } }
    else if (s === 'return') { const k = clamp(this.t / .5, 0, 1), c = this.body.localToWorld(V(-1, 2.2, 2.8)); this.b.lerpVectors(this.from, c, k); this.b.y += Math.sin(k * Math.PI) * 2; if (k >= 1) { H.smash(this.b, true); this.bv.copy(far).multiplyScalar(9).setY(1); this.go('stun'); } }
    else if (s === 'back') { const k = clamp(this.t / .9, 0, 1), e = k * k * (3 - 2 * k); this.b.lerpVectors(this.from, hang, e); if (k >= 1) this.go(this.layers === 1 && this.count % 2 ? 'wind' : 'idle'); }
    else { if (s === 'idle' || s === 'enter' || s === 'stun') { hang.x += Math.sin(this.t * 1.5) * .8; hang.z += Math.cos(this.t * 1.2) * .6; } if (s === 'dead') hang.y = 1.4; const k = s === 'wind' ? 7 : 1.8; this.b.x = damp(this.b.x, hang.x, k, dt); this.b.y = damp(this.b.y, hang.y, k, dt); this.b.z = damp(this.b.z, hang.z, k, dt); }
    if (s === 'stun') { this.body.rotation.z = Math.sin(this.t * 24) * .006; if (this.t > W.stun) this.go('idle'); }
    if (s === 'dead') { this.body.rotation.x = damp(this.body.rotation.x, .13, 1.5, dt); this.body.position.y = damp(this.body.position.y, 1.75, 1.5, dt); }
    this.ball.position.copy(this.b); this.ball.lookAt(this.top); this.ball.rotateX(Math.PI / 2); this.rope.position.copy(this.b).add(this.top).multiplyScalar(.5); const L = this.b.distanceTo(this.top); this.rope.scale.set(1, L, 1); this.rope.quaternion.setFromUnitVectors(UP, V().subVectors(this.top, this.b).divideScalar(L || 1));
    if (s !== 'dead') H.audio.vehicleLoop?.('wrecker', this.p, 'tank', s === 'enter' ? 1 : .6);
  }
  go(s) { this.state = s; this.t = 0; }
  cab(out = V()) { return this.body.localToWorld(out.set(-1.0, 1.8, 2.6)); }
}

// ---- 引擎低吼與鑽頭：兩條一直開著的聲音，只調音量和音高
export class Motor {
  constructor(audio) { this.a = audio; this.on = false; }
  start() {
    const a = this.a, c = a.ctx; if (this.on || !a._ready || !c || !a.bus) return; this.on = true; const out = this.out = c.createGain(), dest = a.bus.arm; out.gain.value = 0; out.connect(dest);
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { q = q * .86 + (Math.random() * 2 - 1) * .5; d[i] = q; }
    const osc = (type, f, dst) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dst); o.start(); return o; }, noise = (dst) => { const n = c.createBufferSource(); n.buffer = buf; n.loop = true; n.connect(dst); n.start(); return n; }, filt = (type, f, Q = 1) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = Q; return x; };
    const lp = this.lp = filt('lowpass', 260, .7), eg = this.eg = c.createGain(); eg.gain.value = .16; lp.connect(eg).connect(out); this.e = [osc('sawtooth', 31, lp), osc('square', 46.5, lp)]; const chug = c.createGain(); chug.gain.value = .5; const am = c.createGain(); am.gain.value = .5; this.lfo = osc('sine', 11, am); am.connect(chug.gain); noise(chug); chug.connect(lp);
    const dg = this.dg = c.createGain(); dg.gain.value = 0; dg.connect(out); const bp = this.bp = filt('bandpass', 620, 1.1), bp2 = filt('bandpass', 1700, 2.2), g2 = c.createGain(); g2.gain.value = .35; const rat = c.createGain(); rat.gain.value = .55; const ra = c.createGain(); ra.gain.value = .45; this.r = osc('square', 27, ra); ra.connect(rat.gain); noise(rat); rat.connect(bp).connect(dg); rat.connect(bp2).connect(g2).connect(dg); const w = c.createGain(); w.gain.value = .05; this.w = osc('sawtooth', 96, w); w.connect(bp); this.nodes = [...this.e, this.lfo, this.r, this.w];
  }
  // move 0..1、drill 0..1（轉速）、bite＝正在咬東西
  set(move, drill, bite) { if (!this.on) return; const t = this.a.ctx.currentTime, S = (p, v, k = .08) => p.setTargetAtTime(v, t, k); S(this.out.gain, .5); S(this.e[0].frequency, 31 + move * 15 + bite * -5); S(this.e[1].frequency, 46.5 + move * 22 - bite * 7); S(this.lfo.frequency, 11 + move * 9); S(this.lp.frequency, 230 + move * 260 + drill * 120); S(this.dg.gain, drill * (bite ? .55 : .13)); S(this.bp.frequency, bite ? 480 : 900); S(this.r.frequency, bite ? 23 : 38); S(this.w.frequency, 70 + drill * 60 - bite * 25); }
  stop() { if (!this.on) return; this.on = false; const t = this.a.ctx.currentTime; this.out.gain.setTargetAtTime(0, t, .15); for (const n of this.nodes) n.stop(t + 1); setTimeout(() => this.out.disconnect(), 1300); }
}
