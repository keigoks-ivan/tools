// 第七章・爪牙：巨獸身上掉下來的小機械獸，成群爬上長堤衝過來自爆。打爆一隻會連旁邊的一起炸。
import * as THREE from 'three';
import { kit, C } from './dash-set.mjs';
import { Prey } from './dash-foes.mjs';
import { X0, SEA, TOP, PIER, SWARM } from './beast-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _m = new THREE.Matrix4(), _p = V(), _q = new THREE.Quaternion(), _l = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = V(1, 1, 1), _o = V(), none = new THREE.Matrix4().makeScale(0, 0, 0), MAX = 18;

// 頭朝 −z；身長約 7 公尺。黑甲、紅縫，和巨獸是一家的
function bodyGeo() {
  const b = kit(), a = [.06, .062, .07], d = [.03, .03, .035], hot = [7, .7, .2];
  b.box(0, 2.5, .2, 2.6, 1.3, 3.8, a); b.box(0, 3.25, .5, 1.9, .5, 3.2, a, .08); b.box(0, 2.35, -2.5, 1.9, 1.1, 2, a, .22); b.box(0, 2.15, -3.7, 1.2, .7, 1.1, d, .3); b.box(0, 2.3, 2.7, 1.7, .9, 1.8, a, -.25);
  for (const s of [-1, 1]) { b.box(s * .55, 2.62, -3.55, .5, .16, .5, hot, .3, s * .3); b.box(s * .5, 1.75, -4.4, .22, .3, 1.5, C.steel, .35, s * .16); b.box(s * 1.34, 2.7, .2, .08, .22, 3, hot); b.box(s * 1, 3.6, .6, .5, 1.2, 1.6, a, -.5, 0, s * -.4); b.tube(s * 1.35, 2.3, -1.3, .42, .42, .6, C.steel, 'x', 10); b.tube(s * 1.35, 2.3, .4, .42, .42, .6, C.steel, 'x', 10); b.tube(s * 1.35, 2.3, 1.9, .42, .42, .6, C.steel, 'x', 10); }
  for (let i = 0; i < 4; i++) b.box(0, 3.75 - i * .12, -.6 + i * .8, .3, 1.1 - i * .12, .7, d, -.45); b.tube(0, 2.45, 3.9, .5, .16, 1.6, a, 'z', 8); b.box(0, 2.45, 5, .2, .3, 1.2, C.red, -.3); b.tube(0, 3.05, .9, .55, .55, .5, hot, 'y', 12); return b.build();
}
// 一條腿：往 +x 伸；根部在原點
function legGeo() { const b = kit(), a = [.07, .072, .08]; b.bar([0, 0, 0], [1.7, 1.25, 0], .5, a); b.bar([1.7, 1.25, 0], [2.75, -1.1, 0], .4, a); b.bar([2.7, -1, 0], [3.05, -2.3, 0], .22, C.steel); b.box(1.7, 1.25, 0, .6, .6, .6, C.steel); b.box(1, .98, .28, 1, .12, .06, [5, .5, .15], 0, 0, .62); return b.build(); }
const HIP = [[-1.3, .55], [.4, 0], [1.9, -.5]];   // 前中後：z、往前張幾弧度

export class Swarm {
  constructor({ set, fx, audio, player, combat, boom, crates }) {
    Object.assign(this, { set, fx, audio, player, C: combat, boom, crates, list: [], left: 0, out: 0, t: 0 });
    const mesh = (g, n, name) => { const m = new THREE.InstancedMesh(g, set.mat, n); m.name = name; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; set.root.add(m); return m; }; this.body = mesh(bodyGeo(), MAX, '爪牙'); this.legs = mesh(legGeo(), MAX * 6, '爪牙・腿');
  }
  start() { this.clear(); this.left = SWARM.total; this.t = 0; }
  clear() { const S = new Set(this.list.map((q) => q.e)); for (const e of S) e.dead = e.gone = true; const C = this.C(); if (C && S.size) C.enemies = C.enemies.filter((e) => !S.has(e)); this.list.length = 0; this.left = 0; this.draw(); }
  get count() { return this.left + this.list.length; }
  near(p) { let b = null, d = 130; for (const q of this.list) { const k = q.e.pos.distanceTo(p); if (k < d && q.up >= 1) { d = k; b = q.e; } } return b; }
  spawn() {
    const C = this.C(), side = this.left < SWARM.total * .6 && Math.random() < .45 ? (Math.random() < .5 ? -1 : 1) : 0, u = side ? side * (PIER.x1 - 3) : rr(PIER.x0 + 14, PIER.x1 - 14), z = side ? rr(-30, 50) : PIER.z0 + 3, q = { u, z, y: SEA - 4, up: 0, yaw: side ? side * Math.PI / 2 : 0, v: rr(...SWARM.speed), phase: rr(0, 6), jump: null, roll: 0, k: rr(1.2, 1.6) };
    const e = q.e = new Prey(C.nextId++, { label: '爪牙', ap: SWARM.ap, score: 40, r: 4.4, half: 1.6, scale: .6, onKilled: () => this.burst(q) }); e.part = e.prop = true; e.K.dead = 0; e.pos.set(X0 + u, q.y, z); this.list.push(q); C.enemies.push(e); this.left--; this.set.spray(u, side ? z : PIER.z0 - 4, .9);
  }
  // 爆開：旁邊的同伴、貨櫃跟著炸
  burst(q) {
    if (q.done) return; q.done = true; const C = this.C(), at = q.e.pos.clone(); this.boom(at, 1.5, 1.1); this.set.sparks(at, 1.2); this.fx.fire?.(at, .4);
    for (const o of this.list) if (o !== q && !o.done && o.e.pos.distanceTo(at) < SWARM.chain) C.events.push({ t: rr(.06, .16), fn: () => { if (!o.done && !o.e.dead) C.damageEnemy(o.e, 1e5, 0, o.e.pos.clone(), V(0, 1, 0), true); } });
    for (const c of this.crates.list) if (!c.st && Math.hypot(c.cx - at.x, c.cz - at.z) < 11) this.crates.crush(c);
  }
  bite(q) { const C = this.C(), p = this.player.pos, d = p.distanceTo(q.e.pos); if (d < SWARM.r && !C.dead) C.hurt(SWARM.dmg, q.e.pos.clone(), 'blast'); C.damageEnemy(q.e, 1e6, 0, q.e.pos.clone(), V(0, 1, 0), true); }
  tick(dt, { dog, beam }) {
    const C = this.C(), P = this.player.pos; this.t += dt; if (this.left > 0 && this.list.length < SWARM.alive(1 - this.left / SWARM.total) && (this.out -= dt) <= 0) { this.out = rr(.18, .55); this.spawn(); }
    for (const q of this.list) {
      if (q.done) continue; const e = q.e; if (e.dead) { this.burst(q); continue; }
      if (q.up < 1) { q.up = Math.min(1, q.up + dt / .8); q.y = SEA - 4 + (TOP - SEA + 4) * (1 - (1 - q.up) ** 2) + Math.sin(q.up * Math.PI) * 5; if (q.up >= 1) this.fx.dust(V(X0 + q.u, TOP, q.z), .8); const s = Math.sin(q.yaw), c = Math.cos(q.yaw); q.u -= s * 9 * dt; q.z += c * 9 * dt; }
      else {
        const t = P.y < TOP + 34 || !dog ? P : dog, dx = t.x - X0 - q.u, dz = t.z - q.z, d = Math.hypot(dx, dz);
        if (q.jump) { const J = q.jump; J.t += dt; const k = J.t / .5; q.u = J.u + (J.tu - J.u) * k; q.z = J.z + (J.tz - J.z) * k; q.y = J.y + (J.ty - J.y) * k + Math.sin(Math.min(1, k) * Math.PI) * 7; if (k >= 1) { this.bite(q); continue; } }
        else { const want = Math.atan2(dx, dz) + Math.sin(this.t * 2.2 + q.phase) * clamp((d - 20) / 40, 0, .7); q.yaw += clamp(wrap(want - q.yaw), -dt * 4.5, dt * 4.5); let ax = Math.sin(q.yaw) * q.v, az = Math.cos(q.yaw) * q.v; for (const o of this.list) if (o !== q) { const a = q.u - o.u, b = q.z - o.z, r = a * a + b * b; if (r < 64 && r > .01) { ax += a / r * 60; az += b / r * 60; } } q.u = clamp(q.u + ax * dt, PIER.x0 + 2, PIER.x1 - 2); q.z = clamp(q.z + az * dt, PIER.z0 + 2, PIER.z1 - 2); q.y = TOP; if (d < SWARM.near) { q.jump = { t: 0, u: q.u, z: q.z, y: q.y, tu: t.x - X0 + rr(-3, 3), tz: t.z + rr(-3, 3), ty: clamp(t.y + 3, TOP, TOP + 34) }; this.audio.jump?.(); } for (const c of this.crates.list) if (!c.st && Math.hypot(c.cx - X0 - q.u, c.cz - q.z) < 5) this.crates.crush(c); }
      }
      e.pos.set(X0 + q.u, q.y + 2.4 * q.k, q.z); e.vel.set(Math.sin(q.yaw) * q.v, 0, Math.cos(q.yaw) * q.v); if (beam && Math.hypot(beam.x - X0 - q.u, beam.z - q.z) < 13) C.damageEnemy(e, 1e5, 0, e.pos.clone(), V(0, 1, 0), true);
    }
    if (this.list.some((q) => q.done)) { const D = new Set(this.list.filter((q) => q.done).map((q) => q.e)); for (const e of D) e.dead = e.gone = true; C.enemies = C.enemies.filter((e) => !D.has(e)); this.list = this.list.filter((q) => !q.done); } this.draw();
  }
  draw() {
    let n = 0; for (const q of this.list) {
      if (n >= MAX) break; const g = this.t * q.v * .62 + q.phase, up = q.up < 1 ? -1.1 * (1 - q.up) : q.jump ? -.5 + q.jump.t * 1.6 : Math.sin(g * 2) * .04; _q.setFromEuler(_e.set(-up, q.yaw + Math.PI, Math.sin(g) * .05)); _p.set(q.u, q.y + Math.abs(Math.sin(g * 2)) * .25, q.z); _s.setScalar(q.k); this.body.setMatrixAt(n, _m.compose(_p, _q, _s));
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, [hz, fan] = HIP[i >> 1], ph = g + ((i >> 1) + (s > 0 ? 1 : 0)) % 2 * Math.PI, sw = q.jump ? .7 : Math.sin(ph) * .5, lift = q.jump ? .5 : Math.max(0, Math.cos(ph)) * .42; _o.set(s * 1.4, 2.3, hz).multiplyScalar(q.k).applyQuaternion(_q).add(_p); _l.setFromEuler(_e.set(0, (s > 0 ? 0 : Math.PI) + s * (fan + sw), lift)).premultiply(_q); this.legs.setMatrixAt(n * 6 + i, _m.compose(_o, _l, _s)); } n++;
    }
    this.body.count = n; this.legs.count = n * 6; if (n) this.body.instanceMatrix.needsUpdate = this.legs.instanceMatrix.needsUpdate = true;
  }
}
