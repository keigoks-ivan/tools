// 加場戰：一區的伏兵清完後，同一條路上接著來的大場面。每一種的打法都不一樣，寫在 stages.js 的 extra（'種類*數量'）。
//   rams＝油罐車迎面撞來　convoy＝追逃跑的車隊　swarm＝自爆無人機群　battery＝頂著砲火拆自走砲
//   landship＝陸上戰艦　whale＝空中砲艦　planes＝運輸機空投
import * as THREE from 'three';
import { SHIP, plateMaterial, dress, tankerGeo, carrierGeo, commandGeo, turretGeo, droneGeo, howitzerGeo, barrelGeo, shipGeo, coreGeo } from './extra-models.mjs';
import { Prey } from './lastline/prey.mjs';
import { Whale, whaleGeo } from './lastline/whale-model.mjs';
import { WHALE } from './lastline/dash-plan.mjs';

export const EXTRA = {
  rams: { n: 12, name: '油罐車', tip: '別讓它撞到你', ap: 1500, r: 5, speed: 44, from: 430, hurt: 900, near: 10, chain: 27 },
  convoy: { n: 6, name: '追上車隊', tip: '一台都別放走', ap: 2300, lead: 12000, r: 5, run: 850, gap: 105 },
  swarm: { n: 48, name: '自爆無人機', tip: '整群鎖定，一起打掉', ap: 240, r: 4.4, hurt: 240, on: 14, flock: 8 },
  battery: { n: 5, name: '自走砲', tip: '一直動，衝上去拆掉', ap: 4600, r: 7.5, hurt: 620, blast: 15, fly: 1.9, every: 4.4 },
  landship: { n: 1, name: '陸上戰艦', tip: '先打砲塔', gun: 4600, core: 9000 },
  whale: { n: 1, name: '黑鯨', tip: '先打砲塔，再打引擎', gun: 6000, engine: 3600, orbit: 165, high: 58 },
  planes: { n: 6, name: '運輸機', tip: '空投前打下來', ap: 4200, r: 7, high: 82, speed: 31 },
};
export const parseExtra = (s) => { if (!s) return null; const [kind, n] = s.split('*'); if (!EXTRA[kind]) throw new Error('沒有這種加場戰：' + kind); return { kind, n: +n || EXTRA[kind].n }; };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), UP = V(0, 1, 0);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const turn = (a, b, m) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + clamp(d, -m, m); };
const _a = V(), _b = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = V(1, 1, 1), none = new THREE.Matrix4().makeScale(0, 0, 0);

// 路線上離起點 s 公尺的位置；超出兩端就沿著最後一段延伸
export function along(pts, s, off = 0, out = {}) {
  let i = 1; while (i < pts.length - 1 && pts[i].s < s) i++; const a = pts[i - 1], b = pts[i], L = b.s - a.s || 1, dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, k = s - a.s;
  out.x = a.x + dx * k - dz * off; out.z = a.z + dz * k + dx * off; out.dx = dx; out.dz = dz; return out;
}
// 油罐車從哪一頭來：前面的路夠長就從前面，不夠就從後面
export const ramSide = (s, len, K = EXTRA.rams) => (len - s >= K.from * .7 ? 1 : -1);
// 砲彈 t 秒時在哪裡（拋物線，fly 秒落地）
export function arc(from, to, k, high, out = V()) { return out.lerpVectors(from, to, k).setY(lerp(from.y, to.y, k) + 4 * high * k * (1 - k)); }

// ---------------------------------------------------------------- 共用
class Fight {
  constructor(H, n) { this.H = H; this.C = H.C; this.enc = H.enc; this.K = EXTRA[H.kindOf(this)]; this.n = n; this.t = 0; this.list = []; this.s0 = clamp(this.enc.travel || this.enc.cur?.s || 0, 0, this.enc.E.len); this.meshes = []; }
  get pts() { return this.enc.E.pts; }
  get len() { return this.enc.E.len; }
  inst(g, n, name) { const m = new THREE.InstancedMesh(g, this.H.mat, n); m.name = name; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); for (let i = 0; i < n; i++) { m.setMatrixAt(i, none); m.setColorAt(i, WHITE); } this.H.root.add(m); this.meshes.push(m); return m; }
  mesh(g, name, parent = this.H.root) { const m = new THREE.Mesh(g, this.H.mat); m.name = name; m.castShadow = m.receiveShadow = true; parent.add(m); this.meshes.push(m); return m; }
  flush() { for (const m of this.meshes) if (m.isInstancedMesh) m.instanceMatrix.needsUpdate = true; }
  ground(x, z, y = -1e9) { const w = this.C.world; return y > -1e8 ? w.support(x, z, 2, y + 4) : w.height(x, z); }
  prey(label, ap, r, o = {}) { const C = this.C, e = new Prey(C.nextId++, { label, ap: Math.round(ap * Math.max(.75, C.tier.ap)), r, half: 1, scale: .62, score: 90, ...o }); C.enemies.push(e); this.list.push(e); return e; }
  live() { return this.list.filter((e) => !e.dead); }
  // 爆炸：把附近的敵人一起炸掉；玩家靠太近也會痛
  burst(at, size, r, dmg, hurt = 0) {
    const C = this.C, p = C.player.pos; C.fx.explosion(at, size); C.audio.explosion(at, Math.min(2.6, size * .6)); C.world.blast?.(at, r * .8, 4);
    if (dmg) C.events.push({ t: .1, fn: () => { for (const e of C.enemies.slice()) if (!e.dead && !e.gone && !e.frontFriendly && e.pos.distanceTo(at) < r + (e.r || 0)) C.damageEnemy(e, dmg, 30, e.chest(V()), V(0, 1, 0)); } });
    const d = _a.copy(p).setY(p.y + 10).distanceTo(at); if (hurt && d < r) { C.hurt(hurt * (1 - .5 * d / r), at.clone(), 'blast'); C.cockpit.kick('hit', 1, 0); }
  }
  call(list) { if (!this.enc.front) this.enc.reinforce(list); }   // 守線、登陸關的部隊由專用指揮程式管，不另外叫
  kick(k = 1) { this.C.cockpit.kick('hit', k, 0); }
  chest(out = V()) { return out.copy(this.C.player.pos).setY(this.C.player.pos.y + 11); }
  near() { const p = this.C.player.pos; let b = null, bd = 1e9; for (const e of this.live()) { const d = e.pos.distanceTo(p); if (d < bd) { bd = d; b = e; } } return b; }
  get marker() { const e = this.near(); return e && e.pos.distanceTo(this.C.player.pos) > 120 ? e.pos : null; }
  kill(e) { if (e && !e.dead) this.C.damageEnemy(e, 1e7, 0, e.pos.clone(), UP, true); }
  drop(e) { e.dead = e.gone = true; }   // 沒打到、跑掉了：不算分
  salvo(from, n = 6, dir = UP) { const C = this.C; for (let i = 0; i < n; i++) C.events.push({ t: i * .15, fn: () => { if (C.dead || this.over) return; const p = from(i), v = V(rr(-8, 8), rr(26, 36), rr(-8, 8)).addScaledVector(dir, 6); C.missiles.push({ own: 'enemy', pos: p, vel: v, target: 'player', t: 0, speed: v.length(), vmax: 118, acc: 90, turn: 1.4, dmg: 250, h: C.fx.missile('enemy'), life: 7.5, from: p.clone() }); C.fx.muzzle(p, v.clone().normalize(), 'beam'); C.audio.missileLaunch3d(p); } }); }
  // 砲塔轉向玩家、連發
  aim(m, e, dt, { burst = 8, gap = [2.6, 4], far = 320, muzzle = [.42, .78, -4.9], k = 1 } = {}) {
    const C = this.C, pc = this.chest(_b); m.updateWorldMatrix(true, false); const q = m.parent.worldToLocal(_a.copy(pc)).sub(m.position), yaw = Math.atan2(-q.x, -q.z); m.rotation.y = turn(m.rotation.y, yaw, dt * 2.6); m.rotation.x = 0; const d = pc.distanceTo(e.pos); if (C.dead || d > far) return false;
    e.fireCd -= dt; if (e.fireCd <= 0) { e.fireCd = rr(...gap) * C.tier.fire; e.burst = burst; e.burstT = 0; }
    if (e.burst > 0 && (e.burstT -= dt) <= 0) { e.burst--; e.burstT = .12; const from = m.localToWorld(V((e.burst % 2 ? 1 : -1) * muzzle[0] * k, muzzle[1] * k, muzzle[2] * k)); C.bullet(e, from, pc.clone(), d); return true; } return false;
  }
}
const WHITE = new THREE.Color(1, 1, 1), BURNT = new THREE.Color(.16, .15, .145);
// 一台沿著路線開的車：位置、車頭方向、坡度
function ride(F, h, dt) {
  const q = along(F.pts, h.s, h.off, F._r ||= {}), y = F.ground(q.x, q.z, h.y ?? -1e9), f = along(F.pts, h.s + 7 * h.dir, h.off, F._f ||= {}), fy = F.ground(f.x, f.z, y + 2); h.y = h.y === undefined || Math.abs(y - h.y) > 9 ? y : damp(h.y, y, 14, dt);
  h.x = q.x; h.z = q.z; const yaw = Math.atan2(-(f.x - q.x), -(f.z - q.z)); h.yaw = h.yaw === undefined ? yaw : turn(h.yaw, yaw, dt * 2.4); h.pitch = damp(h.pitch || 0, clamp(Math.atan2(fy - y, 7), -.5, .5), 6, dt);
}
function put(m, i, h, sink = 0, k = 1) { m.setMatrixAt(i, _m.compose(_a.set(h.x, h.y - sink, h.z), _q.setFromEuler(_e.set(h.pitch || 0, h.yaw || 0, h.roll || 0)), _s.setScalar(k))); }

// ---------------------------------------------------------------- 油罐車迎面撞來
class Rams extends Fight {
  constructor(H, n) { super(H, n); this.side = ramSide(this.s0, this.len); this.cars = []; this.out = 0; this.cd = 1.2; this.im = this.inst(tankerGeo(), n, '油罐車'); this.im.count = 1; }
  release() {
    const K = this.K, C = this.C, i = this.out++, lane = [-7, 6, 0, 8, -4, 3][i % 6], h = { i, dir: -this.side, s: this.side > 0 ? Math.min(this.enc.travel + K.from, this.len + 60) : this.enc.travel - K.from, off: lane, state: 'run', t: 0, v: K.speed + Math.min(14, i * 1.1) };
    h.e = this.prey(K.name, K.ap, K.r, { score: 120, half: 1.5, onKilled: () => { h.state = 'wreck'; h.t = 0; this.im.setColorAt(i, BURNT); this.im.instanceColor.needsUpdate = true; const at = h.e.pos.clone(); this.burst(at, 3.4, K.chain, 2600, 620); C.events.push({ t: .16, fn: () => C.fx.explosion(at.clone().setY(at.y + 7), 2.4) }); C.slowmo = Math.max(C.slowmo, .07); h.roll0 = rr(-.5, .5); } });
    this.im.count = this.out; ride(this, h, 1); h.e.pos.set(h.x, h.y + 3, h.z); this.cars.push(h); if (i % 3 === 0) C.audio.alert('lock');
  }
  // 前面有殘骸擋著就急停；車身左右重疊的互相推開，不會疊成一團
  blocked(h) { return this.cars.some((o) => o !== h && o.state === 'wreck' && o.t < 6 && Math.abs(o.off - h.off) < 3.6 && (o.s - h.s) * h.dir > 0 && (o.s - h.s) * h.dir < 19); }
  apart(h, dt) { for (const o of this.cars) { if (o === h || o.state === 'off' || o.state === 'wreck' && o.t > 6 || Math.abs(o.s - h.s) > 17) continue; const d = h.off - o.off; if (Math.abs(d) < 4.4) h.off += (d === 0 ? h.i - o.i : d) > 0 ? 9 * dt : -9 * dt; } h.off = clamp(h.off, -14, 14); }
  update(dt) {
    const K = this.K, C = this.C, p = C.player.pos; this.t += dt; this.cd -= dt; const up = this.live().length;
    if (this.out < this.n && this.cd <= 0 && up < 6) { this.release(); const k = this.out / this.n; if (this.out < this.n && (this.out % 4 === 1 || k > .6)) this.release(); this.cd = lerp(2.9, 1.7, k); }
    for (const h of this.cars) {
      h.t += dt; if (h.state === 'off') continue;
      if (h.state === 'wreck') { h.v = Math.max(0, h.v - (this.blocked(h) ? 130 : 30) * dt); h.s += h.dir * h.v * dt; if (h.v > 0) { this.apart(h, dt); ride(this, h, dt); } h.roll = damp(h.roll || 0, h.roll0, 5, dt); if ((h.f = (h.f || 0) - dt) < 0 && h.t < 7) { h.f = .09; C.fx.explosion(V(h.x + rr(-2, 2), h.y + rr(1, 5), h.z + rr(-3, 3)), rr(.5, 1)); } const k = ease(6, 9, h.t); put(this.im, h.i, h, k * 7); if (k >= 1) { h.state = 'off'; this.im.setMatrixAt(h.i, none); } continue; }
      h.s += h.dir * h.v * dt; const d = Math.hypot(h.x - p.x, h.z - p.z), q = along(this.pts, h.s, 0, {}); if (d < 190) { const side = (p.x - q.x) * -q.dz + (p.z - q.z) * q.dx; h.off += clamp(clamp(side, -11, 11) - h.off, -1, 1) * 5.5 * dt; }   // 靠近後往你這邊修方向
      this.apart(h, dt); ride(this, h, dt); h.e.pos.set(h.x, h.y + 3, h.z); h.e.vel.set(q.dx * h.dir * h.v, 0, q.dz * h.dir * h.v); put(this.im, h.i, h); C.audio.enemyBoost?.('ram' + h.i, h.e.pos, .8); if (Math.random() < dt * 10) C.fx.trackDust?.(V(h.x, h.y, h.z), h.e.vel, .6);
      if (d < K.near && p.y < h.y + 9 && !C.dead) { const at = h.e.pos.clone(); C.hurt(K.hurt, at, 'blast'); this.kick(1.5); C.player.vel.add(V(q.dx * h.dir * 40, 12, q.dz * h.dir * 40)); this.kill(h.e); continue; }
      const past = (this.enc.travel - h.s) * -h.dir; if (past > 110 || h.s < -80 || h.s > this.len + 90) { this.drop(h.e); h.state = 'off'; this.im.setMatrixAt(h.i, none); }
    }
    this.flush(); return this.out >= this.n && !this.live().length;
  }
}

// ---------------------------------------------------------------- 追上逃跑的車隊
class Convoy extends Fight {
  constructor(H, n) {
    super(H, n); this.im = this.inst(carrierGeo(), n, '裝甲車'); this.tur = []; this.stop = Math.min(this.len - 40, this.s0 + this.K.run); this.cars = []; this.boss = null; const lead = commandGeo();
    for (let i = 0; i <= n; i++) { const big = i === n, h = { i, big, dir: 1, s: Math.min(this.s0 + 60 + i * 24, this.len - 20), off: i % 2 ? 5.5 : -5.5, state: 'run', t: 0, v: 30 }; if (big) h.m = this.mesh(lead, '指揮車'); h.g = this.mesh(turretGeo(), '車頂砲塔', H.root); this.cars.push(h); }
    H.root.updateMatrixWorld(true);
  }
  begin() {
    for (const h of this.cars) h.e = this.prey(h.big ? '指揮車' : '裝甲車', h.big ? this.K.lead : this.K.ap, this.K.r, { score: h.big ? 400 : 120, half: 1.5, onKilled: () => { h.state = 'wreck'; h.t = 0; this.burst(h.e.pos.clone(), h.big ? 5 : 2.8, 18, 1200); if (h.big) { h.m.material = this.H.burnt; this.C.slowmo = Math.max(this.C.slowmo, .25); } else { this.im.setColorAt(h.i, BURNT); this.im.instanceColor.needsUpdate = true; } h.g.visible = false; h.roll0 = rr(-.35, .35); } });
    this.call([{ kind: 'heli', where: 'rise' }, { kind: 'heli', where: 'rise' }]);
  }
  update(dt) {
    const C = this.C, p = C.player.pos, me = this.enc.travel; this.t += dt;
    for (const h of this.cars) {
      h.t += dt; if (h.state === 'off') continue;
      if (h.state === 'run') {
        const room = this.stop - h.i * 20 * (h.big ? 0 : 1), gap = h.s - me; let v = clamp(56 + (this.K.gap + h.i * 13 - gap) * .8, 16, 92); if (h.s >= room) { v = 0; if (h.big && !this.stand) { this.stand = true; this.call([{ kind: 'grunt', where: 'drop' }, { kind: 'grunt', where: 'side' }, { kind: 'tank', where: 'out' }]); } }   // 跑到底就停下來拚命
        h.v = damp(h.v, v, 1.5, dt); h.s = Math.min(Math.max(h.s, room), h.s + h.v * dt); h.off += Math.sin(this.t * .9 + h.i * 2) * dt * 1.6; h.off = clamp(h.off, -8, 8);
        const d = h.e.pos.distanceTo(this.chest(_b)); ride(this, h, dt); h.e.pos.set(h.x, h.y + (h.big ? 3.6 : 2.2), h.z); const q = this._r; h.e.vel.set(q.dx * h.v, 0, q.dz * h.v); if (h.v > 10 && Math.random() < dt * 14) C.fx.trackDust?.(V(h.x, h.y, h.z), h.e.vel, .8); C.audio.enemyBoost?.('car' + h.i, h.e.pos, .6);
        h.g.position.set(h.x, h.y + (h.big ? 6 : 2.9), h.z); this.aim(h.g, h.e, dt, { far: 260, burst: 6, gap: [2.8, 4.4] }); if (h.big && d < 300 && (h.msl = (h.msl ?? 5) - dt) < 0) { h.msl = 10; this.salvo(() => h.e.pos.clone().setY(h.y + 7), 4); }
        if (p.distanceTo(h.e.pos) < 7 && p.y > h.y + 1) p.y = Math.max(p.y, h.y + 3);
      } else { h.v = Math.max(0, h.v - 34 * dt); h.s += h.v * dt; if (h.v > 0) ride(this, h, dt); h.roll = damp(h.roll || 0, h.roll0, 5, dt); if ((h.f = (h.f || 0) - dt) < 0 && h.t < 8) { h.f = .1; C.fx.explosion(V(h.x + rr(-2, 2), h.y + rr(1, 4), h.z + rr(-3, 3)), rr(.5, 1)); } }
      const k = h.state === 'wreck' ? ease(7, 10, h.t) : 0; if (h.big) { h.m.position.set(h.x, h.y - k * 12, h.z); h.m.rotation.set(h.pitch, h.yaw, h.roll || 0, 'YXZ'); } else put(this.im, h.i, h, k * 6); if (k >= 1) { h.state = 'off'; if (h.big) h.m.visible = false; else this.im.setMatrixAt(h.i, none); }
    }
    this.flush(); return !this.live().length;
  }
}

// ---------------------------------------------------------------- 自爆無人機群
class Swarm extends Fight {
  constructor(H, n) { super(H, n); this.im = this.inst(droneGeo(), this.K.on + this.K.flock, '自爆無人機'); this.free = Array.from({ length: this.im.count }, (_, i) => i); this.birds = []; this.out = 0; this.cd = .6; this.a = Math.random() * 6.28; }
  flock() {
    const C = this.C, p = C.player.pos, k = Math.min(this.K.flock, this.n - this.out, this.free.length); this.a += rr(1.4, 2.6); const R = 330, hub = { a: this.a, r: R, h: rr(55, 95), w: rr(.25, .42) * (Math.random() < .5 ? -1 : 1) };
    for (let j = 0; j < k; j++) { const i = this.free.pop(), d = { i, hub, ox: rr(-20, 20), oy: rr(-9, 9), oz: rr(-20, 20), ph: rr(0, 6.28), t: 0, wait: 3.2 + j * .5 + rr(0, .6), dive: false, v: V() }; d.e = this.prey(this.K.name, this.K.ap, this.K.r, { score: 30, half: .3, scale: .4, onKilled: () => { this.burst(d.e.pos.clone(), 1.25, 11, 150); this.land(d); } }); d.e.pos.set(p.x + Math.sin(hub.a) * R + d.ox, p.y + hub.h + d.oy, p.z + Math.cos(hub.a) * R + d.oz); d.v.subVectors(p, d.e.pos).setLength(70); this.birds.push(d); }
    this.out += k; C.audio.alert('lock');
  }
  land(d) { d.off = true; this.im.setMatrixAt(d.i, none); this.free.push(d.i); }
  update(dt) {
    const C = this.C, K = this.K, p = C.player.pos, pc = this.chest(V()); this.t += dt; this.cd -= dt; const up = this.live().length;
    if (this.out < this.n && this.free.length >= K.flock && (up < 4 && this.cd < 3.4 || this.cd <= 0 && up <= K.on - K.flock + 2)) { this.cd = 6; this.flock(); }
    const hubs = new Set(this.birds.filter((d) => !d.off).map((d) => d.hub)); for (const h of hubs) { h.a += h.w * dt; h.r = damp(h.r, 105, .55, dt); }
    for (const d of this.birds) {
      if (d.off) continue; d.t += dt; const e = d.e, at = e.pos; let sp = 78, tr = 2.6, aim;
      if (!d.dive && d.t > d.wait) { d.dive = true; C.audio.whiz?.(at); }
      if (d.dive) { aim = _a.copy(pc).addScaledVector(C.player.vel, .22); sp = 74; tr = d.miss ? 0 : 1.9; } else aim = _a.set(p.x + Math.sin(d.hub.a) * d.hub.r + d.ox + Math.sin(d.t * 2 + d.ph) * 6, p.y + d.hub.h * .8 + d.oy + Math.sin(d.t * 2.7 + d.ph) * 4, p.z + Math.cos(d.hub.a) * d.hub.r + d.oz);
      const dist = at.distanceTo(pc); _b.subVectors(aim, at); if (_b.lengthSq() > 1) { _b.normalize(); const sv = d.v.length() || 1; _a.copy(d.v).divideScalar(sv); const ang = _a.angleTo(_b); if (ang > 1e-3 && tr) _a.lerp(_b, Math.min(1, tr * dt / ang)).normalize(); d.v.copy(_a).multiplyScalar(damp(sv, sp, 2, dt)); }
      const old = V().copy(at); at.addScaledVector(d.v, dt); e.vel.copy(d.v); const g = C.world.height(at.x, at.z);
      if (d.dive && dist < 7.5 && !C.dead) { C.hurt(K.hurt, old, 'blast'); this.kick(.8); this.kill(e); continue; } if (d.dive && dist < 26 && d.v.dot(_b.subVectors(pc, at)) < 0) d.miss = true;
      if (at.y < g + 1.5 || d.dive && C.world.raycast(old, at, null) >= 0) { if (d.dive) { C.fx.explosion(at.clone(), 1.5); C.audio.explosion(at, .8); this.drop(e); this.land(d); continue; } at.y = g + 20; } if (d.t > 24) { this.drop(e); this.land(d); continue; }
      const yaw = Math.atan2(-d.v.x, -d.v.z), pitch = Math.asin(clamp(d.v.y / (d.v.length() || 1), -1, 1)); d.roll = damp(d.roll || 0, clamp(Math.sin(yaw - (d.yaw ?? yaw)) * 22, -1.1, 1.1), 5, dt); d.yaw = yaw; this.im.setMatrixAt(d.i, _m.compose(at, _q.setFromEuler(_e.set(pitch, yaw, d.roll)), _s.setScalar(1.7))); if ((d.sm = (d.sm || 0) - dt) < 0 && d.dive) { d.sm = .05; C.fx.trail(at); }
    }
    this.flush(); return this.out >= this.n && !this.live().length;
  }
  get marker() { return null; }
}

// ---------------------------------------------------------------- 頂著砲火拆自走砲
class Battery extends Fight {
  constructor(H, n) {
    super(H, n); const [house, pipe] = barrelGeo(), body = howitzerGeo(); this.stop = Math.min(this.len - 20, this.s0 + 330); this.guns = []; this.shells = []; this.help = 0;
    const from = Math.min(this.s0 + 130, this.stop - 60); for (let i = 0; i < n; i++) { const s = lerp(from, this.stop, n > 1 ? i / (n - 1) : 1), off = (i % 2 ? 1 : -1) * 8.5, g = { i, s, off, dir: -1 }; ride(this, g, 1); g.root = new THREE.Group(); g.root.position.set(g.x, g.y, g.z); g.root.rotation.set(g.pitch, g.yaw, 0, 'YXZ'); g.root.scale.setScalar(1.4); H.root.add(g.root); g.root.visible = false; this.mesh(body, '自走砲', g.root); g.house = new THREE.Group(); g.house.position.set(0, 2.5, 1.2); g.root.add(g.house); this.mesh(house, '自走砲・砲塔', g.house); g.pipe = this.mesh(pipe, '自走砲・砲管', g.house); g.pipe.position.set(0, 1.7, -1.6); g.pipe.rotation.x = .72; g.cd = 1.4 + i * .8; this.guns.push(g); }
  }
  begin() { for (const g of this.guns) { g.root.visible = true; g.e = this.prey(this.K.name, this.K.ap, this.K.r, { score: 220, half: 2, onKilled: () => { g.t = 0; g.root.traverse((o) => { if (o.isMesh) o.material = this.H.burnt; }); g.pipe.rotation.x = -.12; this.burst(g.e.pos.clone(), 4, 24, 2400, 300); this.C.slowmo = Math.max(this.C.slowmo, .1); } }); g.e.pos.set(g.x, g.y + 4.6, g.z); } this.C.audio.alert('lock'); this.call([{ kind: 'grunt', where: 'drop' }, { kind: 'grunt', where: 'drop' }]); }
  update(dt) {
    const C = this.C, K = this.K, p = C.player.pos; this.t += dt; const left = this.live().length; if (left <= this.n - 2 && !this.help) { this.help = 1; this.call([{ kind: 'brawler', where: 'drop' }, { kind: 'grunt', where: 'drop' }]); }
    for (const g of this.guns) {
      if (g.e.dead) { g.t += dt; if (g.t < 9 && (g.f = (g.f || 0) - dt) < 0) { g.f = .1; C.fx.explosion(V(g.x + rr(-2, 2), g.y + rr(2, 5), g.z + rr(-3, 3)), rr(.5, 1.1)); } const k = ease(9, 13, g.t); g.root.position.y = g.y - k * 8; if (k >= 1) g.root.visible = false; continue; }
      const q = g.root.worldToLocal(_a.copy(p)); g.house.rotation.y = turn(g.house.rotation.y, Math.atan2(-q.x, -q.z), dt * .9); g.pipe.position.z = damp(g.pipe.position.z, -1.6, 2.4, dt);
      g.cd -= dt; if (g.cd <= 0 && !C.dead) { g.cd = K.every * C.tier.fire * (.75 + .25 * left / this.n) + rr(-.4, .4); const m = g.pipe.localToWorld(V(0, 0, -12)), up = p.y - C.world.height(p.x, p.z) > 14, to = V(p.x + C.player.vel.x * 1.15 + rr(-9, 9), 0, p.z + C.player.vel.z * 1.15 + rr(-9, 9)); to.y = up ? p.y + 9 : C.world.support(to.x, to.z, 2, p.y + 6); g.pipe.position.z = .4; C.fx.muzzle(m, V(0, 1, 0), 'cannon'); C.fx.explosion(m.clone(), 1); C.audio.cannon(m); this.shells.push({ from: m, to, t: 0, T: K.fly + m.distanceTo(to) / 700, h: C.fx.missile('enemy'), up, last: m.clone() }); }
    }
    for (let i = this.shells.length - 1; i >= 0; i--) { const s = this.shells[i]; s.t += dt; const k = Math.min(1, s.t / s.T); arc(s.from, s.to, k, 95, _a); s.h.dir.subVectors(_a, s.last).normalize(); s.h.pos.copy(_a); s.last.copy(_a); if (!s.warn && k > .36) { s.warn = true; if (!s.up) this.enc.flare({ x: s.to.x, y: s.to.y, z: s.to.z }, s.T * .6); C.audio.whiz?.(s.to); } if (k < 1) continue; C.fx.missileEnd(s.h); this.shells.splice(i, 1); this.burst(s.to.clone(), 2.9, K.blast, 0, K.hurt); if (!s.up) C.fx.dust(s.to, 2.6); const d = s.to.distanceTo(p); if (d < 70) this.kick(.7 * (1 - d / 70)); }
    return !left;
  }
  end() { for (const s of this.shells) this.C.fx.missileEnd(s.h); this.shells.length = 0; }
}

// ---------------------------------------------------------------- 陸上戰艦
class Landship extends Fight {
  constructor(H, n) {
    super(H, n); const r = this.ship = new THREE.Group(); r.name = '陸上戰艦'; r.visible = false; H.root.add(r); this.hull = this.mesh(shipGeo(), '陸上戰艦・船身', r); this.guns = SHIP.guns.map(([x, y, z, k]) => { const m = this.mesh(turretGeo(), '陸上戰艦・砲塔', r); m.position.set(x, y, z); m.scale.setScalar(k); m.userData.k = k; return m; }); this.cores = SHIP.cores.map((c) => { const m = this.mesh(coreGeo(), '陸上戰艦・爐心', r); m.position.set(...c); return m; });
    const room = this.len - this.s0; this.dir = room > 190 ? 1 : -1; this.far = this.dir > 0 ? Math.min(this.len - 30, this.s0 + 340) : this.s0 - 340; this.hold = this.dir > 0 ? Math.min(this.len - 40, this.s0 + 150) : this.s0 - 150; this.h = { s: this.far, off: 0, dir: -this.dir, v: 0 }; this.state = 'guns'; this.msl = 7; this.shell = 3; this.sink = 0; this.list2 = [];
  }
  begin() {
    const C = this.C; this.ship.visible = true; ride(this, this.h, 1); this.place(); this.arm(this.guns, '砲塔', this.K.gun, (i) => 2.2 + 1.3 * this.guns[i].userData.k, 1);
    const me = this, all = () => me.K.gun * SHIP.guns.length + me.K.core * 2; this.bar = { bossName: this.K.name, kind: 'prop', dead: false, apMax: all() * Math.max(.75, C.tier.ap), get ap() { const f = Math.max(.75, C.tier.ap); return me.live().reduce((s, e) => s + e.ap, 0) + (me.state === 'guns' ? me.K.core * 2 * f : 0); }, pos: this.ship.position, scale: 1, K: {} }; C.boss = this.bar; C.audio.alert('missile');
    C.world.dynFloor = (x, z, y) => this.floor(x, z, y);
  }
  arm(ms, label, ap, r, up) { this.stage = ms.map((m, i) => { const e = this.prey(label, ap, r(i), { score: 260, half: 1.5, scale: .8, onKilled: () => { this.burst(e.pos.clone(), 3.2, 12, 0); m.visible = false; this.C.slowmo = Math.max(this.C.slowmo, .1); } }); e.m3 = m; e.up = up; e.big = true; if (label === '爐心') e.share = .12; return e; }); this.follow(); }
  follow() { this.ship.updateMatrixWorld(true); for (const e of this.stage) if (!e.dead) { e.m3.getWorldPosition(e.pos); e.pos.y += e.up; } }
  place() { const h = this.h; this.ship.position.set(h.x, h.y - this.sink, h.z); this.ship.rotation.set(h.pitch * .7 + (this.tip || 0), h.yaw, h.roll || 0, 'YXZ'); }
  // 甲板踩得上去
  floor(x, z, feet) { const h = this.h, c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = x - h.x, dz = z - h.z, lx = dx * c - dz * s, lz = dx * s + dz * c; if (this.sink > .5 || Math.abs(lx) > 8.6 || Math.abs(lz) > 21) return -Infinity; const y = h.y + (Math.abs(lx) < 4.4 && lz > 2 && lz < 12 ? 23 : SHIP.deck); return y <= feet + 2.5 ? y : -Infinity; }
  push() {
    const C = this.C, p = C.player.pos, h = this.h, c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = p.x - h.x, dz = p.z - h.z, lx = dx * c - dz * s, lz = dx * s + dz * c, R = 4; if (this.sink > .5 || Math.abs(lx) > SHIP.W + R || Math.abs(lz) > SHIP.L + R || p.y > h.y + SHIP.deck - 1.5) return;
    const ex = SHIP.W + R - Math.abs(lx), ez = SHIP.L + R - Math.abs(lz); let nx = lx, nz = lz; if (ex < ez) nx = Math.sign(lx || 1) * (SHIP.W + R); else nz = Math.sign(lz || 1) * (SHIP.L + R); p.x = h.x + nx * c + nz * s; p.z = h.z - nx * s + nz * c;
  }
  update(dt) {
    const C = this.C, h = this.h, p = C.player.pos, pc = this.chest(V()); this.t += dt; if (this.state === 'down') return this.down(dt);
    // 先開到你面前，然後前後慢慢壓
    const want = this.hold + Math.sin(this.t * .16) * 34 * this.dir, v = clamp((want - h.s) * .5, -13, 13); h.v = damp(h.v, v, .8, dt); h.s += h.v * dt; const moving = Math.abs(h.v); ride(this, h, dt); this.place(); this.follow(); this.push();
    if (moving > 1) { C.audio.enemyBoost?.('landship', this.ship.position, .8); if (Math.random() < dt * 16) { const k = V((Math.random() < .5 ? -1 : 1) * 9, 0, rr(-22, 22)).applyMatrix4(this.ship.matrixWorld); k.y = h.y; C.fx.trackDust?.(k, V(0, 0, 0), 1.4); } const d = this.ship.position.distanceTo(p); if (d < 120 && (this.rum = (this.rum || 0) - dt) < 0) { this.rum = .42; C.cockpit.kick('step', .5 * (1 - d / 120), 0); } }
    const d = this.ship.position.distanceTo(pc);
    if (this.state === 'guns') {
      for (const e of this.stage) if (!e.dead) { const m = e.m3, k = m.userData.k; if (k < 1.5) this.aim(m, e, dt, { far: 280, burst: 7, gap: [2.6, 4.2] }); else { m.updateWorldMatrix(true, false); const q = this.ship.worldToLocal(_a.copy(pc)).sub(m.position); m.rotation.y = turn(m.rotation.y, Math.atan2(-q.x, -q.z), dt * 1.5); e.fireCd -= dt; if (e.fireCd <= 0 && d < 380 && !C.dead) { e.fireCd = rr(3, 4.4) * C.tier.fire; const at = m.localToWorld(V(0, .74, -5)), g = { m: { recoil: 0 }, pos: e.pos }; C.shell(g, at, pc.clone(), 165, 430); C.fx.explosion(at, .8); C.events.push({ t: .22, fn: () => { if (!e.dead && !C.dead) { const b = m.localToWorld(V(.6, .74, -5)); C.shell(g, b, this.chest(V()), 165, 430); } } }); } } }
      if (this.stage.every((e) => e.dead)) { this.state = 'core'; C.say('爐心露出來了', '跳上去也行', 2.4, 'am'); C.audio.ui('wave'); this.arm(this.cores, '爐心', this.K.core, () => 3.4, 1); this.call([{ kind: 'grunt', where: 'drop' }, { kind: 'grunt', where: 'drop' }]); }
    } else if (this.stage.every((e) => e.dead)) { this.state = 'down'; this.t2 = 0; this.bar.dead = true; C.boss = null; C.slowmo = Math.max(C.slowmo, .5); C.world.dynFloor = null; }
    this.msl -= dt; if (this.msl <= 0 && !C.dead && d < 420) { this.msl = (this.state === 'core' ? 7.5 : 11) * C.tier.fire; this.salvo((i) => this.ship.localToWorld(V((i % 3 - 1) * 2.2, 15, -19 + (i > 2 ? 2 : 0))), 6); }
    return false;
  }
  down(dt) {
    const C = this.C, t = this.t2 += dt; if (t < 3.4 && (this.f = (this.f || 0) - dt) < 0) { this.f = .11; const at = this.ship.localToWorld(V(rr(-9, 9), rr(6, 20), rr(-22, 22))); C.fx.explosion(at, rr(1.6, 3)); if (Math.random() < .4) C.audio.explosion(at, 1.6); }
    if (!this.big && t > 2.6) { this.big = true; for (const [x, z, k] of [[0, 14, 9], [0, -8, 7], [6, 4, 6]]) this.burst(this.ship.localToWorld(V(x, 12, z)), k, 46, 6000); this.ship.traverse((o) => { if (o.isMesh) o.material = this.H.burnt; }); this.kick(1.6); C.slowmo = Math.max(C.slowmo, .35); }
    this.tip = damp(this.tip || 0, t > 2.6 ? .07 : 0, 1.4, dt); this.h.roll = damp(this.h.roll || 0, t > 2.6 ? .09 : 0, 1.2, dt); this.sink = 2.4 * ease(2.6, 4, t) + 32 * ease(8, 14, t); this.place(); if (t > 2.6 && t < 13 && (this.f = (this.f || 0) - dt) < 0) { this.f = .14; C.fx.explosion(this.ship.localToWorld(V(rr(-8, 8), rr(8, 16), rr(-20, 20))), rr(.8, 1.6)); }
    if (t > 14) this.ship.visible = false; return t > 4.2;   // 倒下後就能往前走；殘骸在背後慢慢沉下去
  }
  get linger() { return this.state === 'down' && this.t2 < 14.2; }
  get marker() { return this.ship.position.distanceTo(this.C.player.pos) > 130 && this.state !== 'down' ? _b.copy(this.ship.position).setY(this.ship.position.y + 22) : null; }
  end() { if (this.C.world.dynFloor) this.C.world.dynFloor = null; if (this.C.boss === this.bar) this.C.boss = null; }
}

// ---------------------------------------------------------------- 空中砲艦「黑鯨」：繞著你飛，先拆砲塔再拆引擎
class WhaleFight extends Fight {
  constructor(H, n) { super(H, n); this.w = new Whale({ root: H.root, mat: H.mat }); this.w.root.traverse((o) => { if (o.isMesh) { this.meshes.push(o); if (o.material === H.mat) dress(o.geometry); } }); this.a = 0; this.msl = 6; this.state = 'enter'; }
  begin() {
    const C = this.C, w = this.w, p = C.player.pos; this.mid = p.clone(); this.a = C.player.yaw - 1.1; this.R = 620; this.y = this.roof(p.x + Math.sin(this.a) * 300, p.z + Math.cos(this.a) * 300) + 120; w.reset(); w.root.visible = true; this.move(0); this.arm(WHALE.guns, '砲塔', this.K.gun, 3.8, w.gun);
    const me = this, f = Math.max(.75, C.tier.ap); this.bar = { bossName: this.K.name, kind: 'prop', dead: false, apMax: (this.K.gun * 4 + this.K.engine * 8) * f, get ap() { return me.live().reduce((s, e) => s + e.ap, 0) + (me.state === 'engines' || me.state === 'fall' ? 0 : me.K.engine * 8 * f); }, pos: w.root.position, scale: 1, K: {} }; C.boss = this.bar; C.audio.alert('missile');
  }
  roof(x, z) { const w = this.C.world; let y = -1e9; for (const [a, b] of [[0, 0], [45, 0], [-45, 0], [0, 45], [0, -45]]) y = Math.max(y, w.support(x + a, z + b, 12, 1e4)); return y; }
  arm(ps, label, ap, r, ms) { this.stage = ps.map((at, i) => { const e = this.prey(label, ap, r, { score: 220, scale: .8, onKilled: () => { this.burst(e.pos.clone(), 2.6, 10, 0); ms[i].visible = false; this.C.slowmo = Math.max(this.C.slowmo, .1); } }); e.at = at; e.m3 = ms[i]; e.big = true; return e; }); this.follow(); }
  follow() { for (const e of this.stage) if (!e.dead) { this.w.world(e.at, e.pos); e.pos.y += 1; } }
  move(dt) {
    const p = this.C.player.pos, w = this.w; this.mid.x = damp(this.mid.x, p.x, .35, dt); this.mid.z = damp(this.mid.z, p.z, .35, dt); this.R = damp(this.R, this.K.orbit, .55, dt); this.a += 26 / this.R * dt * (this.state === 'engines' ? 1.25 : 1); const x = this.mid.x + Math.sin(this.a) * this.R, z = this.mid.z + Math.cos(this.a) * this.R, k = this.a + 90 / this.R, top = Math.max(this.roof(x, z), this.roof(this.mid.x + Math.sin(k) * this.R, this.mid.z + Math.cos(k) * this.R));
    const y = Math.max(top + 24, this.C.world.height(p.x, p.z) + this.K.high); this.y = damp(this.y, y, y > this.y ? 1.1 : .5, dt); w.u = x; w.z = z; w.y = this.y + Math.sin(this.t * .7) * 1.6; const tx = Math.cos(this.a), tz = -Math.sin(this.a); w.yaw = Math.atan2(-tx, -tz); w.bank = damp(w.bank, this.state === 'engines' ? .2 + .05 * Math.sin(this.t) : .15, 1, dt); w.pitch = damp(w.pitch, 0, 1, dt); w.place();
  }
  flames() { const w = this.w; w.eng.forEach((m, i) => { const k = (this.state === 'engines' ? 1.2 : .85) * rr(.85, 1.15); w.flame.setMatrixAt(i, m.visible && this.state !== 'gone' ? _m.compose(m.position, _q.identity(), _a.set(k, k, k)) : none); }); w.flame.instanceMatrix.needsUpdate = true; }
  update(dt) {
    const C = this.C, w = this.w; this.t += dt; if (this.state === 'fall') return this.fall(dt); this.move(dt); this.follow(); this.flames(); C.audio.enemyBoost?.('whale', w.root.position, 1); if (this.state === 'enter' && (this.R < 230 || this.t > 5)) this.state = 'guns'; const pc = this.chest(V()), d = pc.distanceTo(w.root.position);
    if (this.state !== 'engines') for (const e of this.stage) if (!e.dead) this.aim(e.m3, e, dt, { burst: 9, gap: [2.4, 3.8], far: 340, muzzle: [.8, 1.3, -10] });
    if (this.state !== 'enter') { this.msl -= dt; if (this.msl <= 0 && !C.dead && d < 460) { this.msl = (this.state === 'engines' ? 7 : 10) * C.tier.fire; this.salvo((i) => w.world([i % 2 ? 2.4 : -2.4, 24, [-54, -2, 16][i >> 1]]), 6); } }
    if (this.state !== 'enter' && this.state !== 'engines' && this.stage.every((e) => e.dead)) { this.state = 'engines'; C.say('打引擎', '', 2.2, 'am'); C.audio.ui('wave'); this.arm(WHALE.engines, '引擎', this.K.engine, 3.6, w.eng); this.msl = 3; this.call([{ kind: 'heli', where: 'rise' }, { kind: 'heli', where: 'rise' }]); }
    else if (this.state === 'engines' && this.stage.every((e) => e.dead)) { this.state = 'fall'; this.t2 = 0; this.bar.dead = true; C.boss = null; C.slowmo = Math.max(C.slowmo, .5); this.v = V(-Math.sin(w.yaw) * 34, -2, -Math.cos(w.yaw) * 34); }
    this.smoke(dt); return false;
  }
  smoke(dt) { this.sm = (this.sm || 0) + dt * 26; const L = [...this.w.gun, ...this.w.eng].filter((m) => !m.visible); while (this.sm > 1) { this.sm -= 1; if (L.length) this.C.fx.trail(L[Math.floor(Math.random() * L.length)].getWorldPosition(V())); } }
  fall(dt) {
    const C = this.C, w = this.w, t = this.t2 += dt; if (!this.hit) {
      this.v.y -= 11 * dt; w.u += this.v.x * dt; w.y += this.v.y * dt; w.z += this.v.z * dt; w.pitch = damp(w.pitch, -.28, .8, dt); w.bank = damp(w.bank, .5, .5, dt); w.place(); this.smoke(dt); this.flames(); if ((this.f = (this.f || 0) - dt) < 0) { this.f = .13; const at = w.world([rr(-40, 40), rr(6, 18), rr(-70, 70)]); C.fx.explosion(at, rr(1.6, 3)); if (Math.random() < .35) C.audio.explosion(at, 1.8); }
      if (w.y < C.world.height(w.u, w.z) + 6 || t > 7) { this.hit = t; for (const z of [-60, -20, 20, 60]) this.burst(w.world([0, 8, z]), 8, 48, 5000); w.hull.material = this.H.burnt; for (const m of [...w.gun, ...w.eng]) m.visible = false; this.state2 = 1; const d = C.player.pos.distanceTo(w.root.position); this.kick(1.8 * clamp(1 - d / 500, .2, 1)); C.slowmo = Math.max(C.slowmo, .3); } return false; }
    const k = t - this.hit; w.y -= dt * (k > 3 ? 7 : 1.4); w.pitch = damp(w.pitch, -.05, 1, dt); w.bank = damp(w.bank, .12, 1, dt); w.place(); w.flame.visible = false; if (k < 10 && (this.f = (this.f || 0) - dt) < 0) { this.f = .1; C.fx.explosion(w.world([rr(-30, 30), rr(4, 16), rr(-70, 70)]), rr(1.2, 2.6)); } if (k > 11) w.root.visible = false; return k > 2.2;
  }
  get linger() { return this.state === 'fall' && !(this.hit && this.t2 - this.hit > 11.2); }
  get marker() { return null; }
  end() { if (this.C.boss === this.bar) this.C.boss = null; }
}

// ---------------------------------------------------------------- 運輸機：飛到頭上就空投，先打引擎
class Planes extends Fight {
  constructor(H, n) {
    super(H, n); const G = whaleGeo(); dress(G.hull); dress(G.engine); this.ships = Array.from({ length: n }, (_, i) => { const r = new THREE.Group(); r.name = '運輸機'; r.visible = false; r.scale.setScalar(.46); H.root.add(r); const hull = this.mesh(G.hull, '運輸機・機身', r), eng = WHALE.engines.map((p) => { const m = this.mesh(G.engine, '運輸機・引擎', r); m.position.set(...p); return m; }); return { i, r, hull, eng, state: 'wait', t: 0, roll: 0, pitch: 0 }; }); this.out = 0; this.cd = .4; this.cargo = [];
  }
  get marker() { const m = super.marker; if (m) return m; const p = this.C.player.pos, e = this.live().length ? null : this.cargo.find((o) => !o.dead && !o.gone); return e && e.pos.distanceTo(p) > 90 ? _b.copy(e.pos).setY(e.pos.y + 11) : null; }
  launch() {
    const C = this.C, K = this.K, P = this.ships[this.out++], p = C.player.pos, q = along(this.pts, this.enc.travel, 0, {}), a = Math.atan2(q.dx, q.dz) + [0, .5, -.45, .2, -.7, .8][P.i % 6], side = [0, 34, -30, 12, -44, 40][P.i % 6]; P.dx = -Math.sin(a); P.dz = -Math.cos(a); P.x = p.x - P.dx * 560 - P.dz * side; P.z = p.z - P.dz * 560 + P.dx * side; P.y = C.world.height(p.x, p.z) + K.high + P.i % 3 * 12; P.v = K.speed + 40; P.r.visible = true; P.state = 'in'; P.t = 0; P.load = [['grunt', 'grunt'], ['grunt', 'brawler'], [this.enc.front ? 'brawler' : 'tank', 'grunt']][P.i % 3];
    P.e = [0, 1].map((k) => { const e = this.prey('引擎', K.ap, K.r, { score: 160, half: 1, scale: .8, onKilled: () => { this.burst(e.pos.clone(), 2.6, 10, 0); for (let j = 0; j < 4; j++) P.eng[k * 4 + j].visible = false; if (P.e.every((o) => o.dead) && P.state !== 'fall') { P.state = 'fall'; P.t = 0; P.vy = -3; P.rs = k ? 1 : -1; C.slowmo = Math.max(C.slowmo, .2); C.note(P.done ? '擊落' : '貨也一起摔了', 'gr'); } } }); e.k = k; e.big = true; return e; }); this.place(P); C.audio.alert('lock');
  }
  place(P) { P.r.position.set(P.x, P.y, P.z); P.r.rotation.set(P.pitch, Math.atan2(-P.dx, -P.dz), P.roll, 'YXZ'); P.r.updateMatrixWorld(true); for (const e of P.e) if (!e.dead) { e.pos.set((e.k ? 1 : -1) * 20, 17.6, -60).applyMatrix4(P.r.matrixWorld); e.vel.set(P.dx * P.v, 0, P.dz * P.v); } }
  update(dt) {
    const C = this.C, K = this.K, p = C.player.pos; this.t += dt; this.cd -= dt; const fly = this.ships.filter((P) => P.state === 'in').length; if (this.out < this.n && (this.cd <= 0 || !fly) && fly < 3) { this.launch(); this.cd = 10; }
    for (const P of this.ships) {
      if (P.state === 'wait' || P.state === 'off') continue; P.t += dt;
      if (P.state === 'in') {
        P.x += P.dx * P.v * dt; P.z += P.dz * P.v * dt; const far = (p.x - P.x) * P.dx + (p.z - P.z) * P.dz; P.v = damp(P.v, far > 260 || P.done ? K.speed + 30 : K.speed, 1.2, dt); const top = C.world.support(P.x + P.dx * 50, P.z + P.dz * 50, 10, 1e4) + 30; if (top > P.y) P.y = damp(P.y, top, 1.4, dt); this.place(P); C.audio.enemyBoost?.('plane' + P.i, P.r.position, .9);
        if (!P.done && far < 70) { P.done = true; P.load.forEach((k, j) => C.events.push({ t: j * .7, fn: () => { if (C.dead || P.state !== 'in' || this.over) return; const e = C.spawn(k, 0, 1, { x: P.x, z: P.z, y: C.world.height(P.x, P.z), how: 'drop' }); this.cargo.push(e); } })); C.note('空投了', 'rd'); }
        if (far < -480) { for (const e of P.e) if (!e.dead) this.drop(e); P.r.visible = false; P.state = 'off'; }
      } else {
        P.vy -= 13 * dt; P.x += P.dx * P.v * dt; P.z += P.dz * P.v * dt; P.y += P.vy * dt; P.roll = damp(P.roll, P.rs * 1.1, .8, dt); P.pitch = damp(P.pitch, -.45, .9, dt); if (!P.hit) { this.place(P); if ((P.f = (P.f || 0) - dt) < 0) { P.f = .09; C.fx.explosion(P.r.localToWorld(V(rr(-20, 20), 16, rr(-62, 10))), rr(1.2, 2.2)); } if (P.y < C.world.height(P.x, P.z) + 3 || P.t > 9) { P.hit = P.t; P.r.visible = false; for (const z of [-26, 0, 26]) this.burst(V(P.x - P.dx * z, Math.max(P.y, C.world.height(P.x, P.z)) + 3, P.z - P.dz * z), 5.5, 32, 4000); const d = p.distanceTo(P.r.position); this.kick(1.2 * clamp(1 - d / 320, 0, 1)); P.state = 'off'; } }
      }
    }
    return this.out >= this.n && !this.live().length && this.ships.every((P) => P.state === 'off') && this.cargo.every((e) => e.dead || e.gone);
  }
}

const KINDS = { rams: Rams, convoy: Convoy, swarm: Swarm, battery: Battery, landship: Landship, whale: WhaleFight, planes: Planes };

// ---------------------------------------------------------------- 主控：進場前先把模型與材質備好，打完交還給沿路的遭遇戰
export class Extras {
  constructor(enc) {
    this.enc = enc; this.C = enc.C; const C = this.C, root = this.root = new THREE.Group(); root.name = '加場戰'; C.scene.add(root); this.now = null; this.old = []; this.warm = 1.2;
    this.mat = plateMaterial(); this.burnt = plateMaterial(true);
    // 開機時用最小的實例畫一次，著色器先編好，出場才不會卡
    const g = droneGeo(), a = new THREE.InstancedMesh(g, this.mat, 1), b = new THREE.Mesh(g, this.mat), c = new THREE.Mesh(g, this.burnt); a.setColorAt(0, WHITE); this.pre = new THREE.Group(); for (const m of [a, b, c]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.pre.add(m); } a.setMatrixAt(0, _m.makeTranslation(0, 0, 0)); this.pre.scale.setScalar(.001); this.pre.position.set(C.player.pos.x, C.world.height(C.player.pos.x, C.player.pos.z) - 2, C.player.pos.z); root.add(this.pre);
  }
  kindOf(f) { return Object.keys(KINDS).find((k) => f instanceof KINDS[k]); }
  has(c) { return !!c?.extra; }
  start(c) { const q = parseExtra(c.extra), K = EXTRA[q.kind], C = this.C; this.now = new KINDS[q.kind](this, q.n); this.kind = q.kind; this.t = 0; this.now.begin?.(); C.say(K.name, K.tip, 2.6, 'am'); C.audio.ui('wave'); }
  // 回傳 true＝打完了
  update(dt) {
    const f = this.now; if (!f) return true; this.t += dt; const done = f.update(dt);
    if (this.t > 260) for (const e of f.live()) if (Math.random() < dt * 2) f.kill(e);   // 拖太久：友軍砲兵幫忙收掉，不會卡關
    if (!done) return false; if (this.enc.queue.length || this.C.enemies.some((e) => !e.dead && !e.gone && !e.frontFriendly && e.kind !== 'prop' && !e.vehicle)) { if (f.wait !== true) f.wait = true; return false; }
    this.finish(); return true;
  }
  finish() { const f = this.now; if (!f) return; f.end?.(); f.over = true; this.now = null; for (const e of f.list) if (!e.dead) f.drop(e); this.old.push(f); f.age = 0; }
  // 打完的殘骸還在背後燒：不管戰況，每幀收尾
  tick(dt) { if (this.pre && (this.warm -= dt) < 0) { this.pre.removeFromParent(); this.pre = null; } for (let i = this.old.length - 1; i >= 0; i--) { const f = this.old[i]; f.age += dt; if (f.age < 15) { if (f.age < 14) f.update(dt); continue; } this.old.splice(i, 1); for (const m of f.meshes) { m.removeFromParent(); m.isInstancedMesh && m.dispose(); } f.ship?.removeFromParent(); f.w?.root.removeFromParent(); for (const P of f.ships || []) P.r.removeFromParent(); for (const g of f.guns || []) g.root?.removeFromParent?.(); } }
  get marker() { return this.now?.marker || null; }
  get label() { const f = this.now; return f ? EXTRA[this.kind].name : ''; }
  dispose() { this.now?.end?.(); this.C.world.dynFloor = null; this.root.removeFromParent(); for (const m of [this.mat, this.burnt]) { m.userData.blank.dispose(); m.dispose(); } this.now = null; this.old.length = 0; }
}
