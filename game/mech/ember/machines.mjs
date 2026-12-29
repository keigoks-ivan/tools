// 第二章的機器：會撲上來的破碎機、甩鐵球的拆樓機、滿地的混凝土塊；加上引擎與鑽頭的聲音
import * as THREE from 'three';
import { solo, Batch } from './scrap.mjs';
import { BREAKER as K, WRECKER as W, swing } from './site-plan.mjs';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, UP = V(0, 1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();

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
  spawn(x, z, type) { this.p.set(x, 0, z); this.type = type; this.hp = K.hp; this.on = true; this.dead = this.held = this.air = false; this.state = 'come'; this.t = 0; this.cool = type === 'thrower' ? 2 : .4; this.yaw = x > 0 ? -Math.PI / 2 : Math.PI / 2; this.tilt = 0; this.root.visible = true; this.side = Math.random() < .5 ? 1 : -1; this.hitT = 9; this.root.rotation.set(0, this.yaw, 0); this.root.position.copy(this.p); }
  hide() { this.on = false; this.root.visible = false; }
  // H＝{pos, yaw, others, solid, strike(b), lob(b), fx, audio}
  update(dt, H) {
    if (!this.on) return; this.t += dt; this.hitT += dt; const g = this.root;
    if (this.dead) { if (!this.held && !this.air) { this.tilt = damp(this.tilt, .16, 6, dt); g.position.copy(this.p); g.rotation.set(this.tilt, this.yaw, this.tilt * .6 * this.side); this.body.position.y = damp(this.body.position.y, .95, 5, dt); this.arm.rotation.x = damp(this.arm.rotation.x, .55, 5, dt); } return; }
    const dx = H.pos.x - this.p.x, dz = H.pos.z - this.p.z, d = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, dz), far = this.type === 'thrower', keep = far ? K.throwFar : K.reach * .84; let vx = 0, vz = 0, arm = -.12 + Math.sin(this.t * 5) * .03; this.cool -= dt;
    if (this.state === 'come') {
      const s = d > keep + 1 ? 1 : far && d < keep - 7 ? -.6 : 0, o = far ? .5 * this.side : 0; vx = (dx * s + dz * o) / d * K.speed; vz = (dz * s - dx * o) / d * K.speed;
      if (far ? this.cool < 0 && d < 38 : d < K.reach && Math.abs(Math.atan2(Math.sin(face - this.yaw), Math.cos(face - this.yaw))) < .5 && this.cool < 0) { this.state = 'wind'; this.t = 0; H.audio.servo?.(1); }
    } else if (this.state === 'wind') { const k = clamp(this.t / K.wind, 0, 1); arm = lerp(-.12, -1.15, k * k); if (k >= 1) { this.state = 'hit'; this.t = 0; this.done = false; } }
    else if (this.state === 'hit') { const k = clamp(this.t / .16, 0, 1); arm = lerp(-1.15, .30, k); if (k >= 1 && !this.done) { this.done = true; if (far) H.lob(this); else H.strike(this); if (this.state === 'stun') return; } if (this.t > .55) { this.state = 'come'; this.cool = far ? K.throwEvery : 1.15; this.t = 0; } }
    else if (this.state === 'stun') { arm = -.95 + Math.sin(this.t * 22) * .05; if (this.t > K.stun) { this.state = 'come'; this.cool = .5; this.t = 0; } }
    for (const b of H.others) if (b !== this && b.on && !b.dead) { const ex = this.p.x - b.p.x, ez = this.p.z - b.p.z, e = Math.hypot(ex, ez); if (e < 4 && e > .01) { vx += ex / e * (4 - e) * 2.4; vz += ez / e * (4 - e) * 2.4; } }
    this.v.x = damp(this.v.x, vx, 4, dt); this.v.z = damp(this.v.z, vz, 4, dt); const ox = this.p.x, oz = this.p.z; this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; if (d < 4.8) { this.p.x -= dx / d * (4.8 - d); this.p.z -= dz / d * (4.8 - d); }
    if (Math.abs(this.p.x) < 41.4) H.solid.pushOut(this.p, 1.9, 0, 3, .8); if (Math.hypot(this.p.x - ox, this.p.z - oz) < K.speed * dt * .2 && this.state === 'come' && d > keep + 2) { this.p.x += dz / d * this.side * dt * 4; this.p.z -= dx / d * this.side * dt * 4; if (Math.random() < dt * .6) this.side *= -1; H.solid.pushOut(this.p, 1.9, 0, 3, .8); }
    const slow = this.state === 'stun' ? 0 : 1; this.yaw = turn(this.yaw, face, 1 - Math.exp(-dt * 4.5 * slow)); const v = Math.hypot(this.v.x, this.v.z); this.p.y = 0;
    g.position.set(this.p.x + (this.hitT < .12 ? rr(-.06, .06) : 0), Math.abs(Math.sin(this.t * 13)) * .03 * v / K.speed, this.p.z); g.rotation.set(-this.v.length() * .008, this.yaw, Math.sin(this.t * 9) * .012 * v / K.speed); this.arm.rotation.x = arm; this.body.position.y = 1.2; this.body.rotation.y = Math.sin(this.t * 1.7) * .05 * slow;
    if (d < 34) H.audio.vehicleLoop?.('brk' + this.n, this.p, 'tank', .35 + v * .06);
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
    else if (s === 'return') { const k = clamp(this.t / .5, 0, 1), c = this.body.localToWorld(V(-1, 2.2, 2.8)); this.b.lerpVectors(this.from, c, k); this.b.y += Math.sin(k * Math.PI) * 2; if (k >= 1) { H.smash(this.b, true); this.drill = 0; this.bv.copy(far).multiplyScalar(9).setY(1); this.go('stun'); } }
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
