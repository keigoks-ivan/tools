// 步行關的「突擊戰」：一波波運兵車、戰車、直升機、步兵衝過來，旁邊有一座架好的重機槍或野戰砲可以用。
//   用法：script.js 的 ASSAULTS 放計畫，任務步驟寫 auto: G => G.assault.run('名稱')，全部打完回傳 true。
//   計畫＝{ ch, gun:{ at:[x,z,高], yaw, arc, kind:'mg'|'cannon' }, goal:[x,z]（步兵衝向哪裡）, stages:[[…這一波]] }
//   每一波的項目：['truck', 秒, 路線, 車上的兵]、['tank', 秒, 路線, 血量]、['heli', 秒, 出發點, 墜落點, 血量]、['men', 秒, [[種類, x, z, 高]…]]
//   計畫有 car:{ path, speed, spots } ＝機槍架在車頂上，黑犬開車繞著 path 跑；這時多兩種：['chase', 秒, 左右, 離多遠, 血量]、['ram', 秒, 左右, 血量]（迎面撞過來）
//   這一波剩下 slack 個以內就換下一波；每一波最久 limit 秒，不會停下來等。
import * as THREE from 'three';
import { ArmorFleet, Heavy, Tank, Heli, rayBox } from './armor.mjs';
import { patrolModel } from './car-models.js';
import { moveBox } from './move-box.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const GUNS = {
  mg: { every: .075, dmg: 46, range: 220, kick: .07, arc: 1.45, up: .5, down: .34, note: '按 E　操作機槍' },
  cannon: { every: 1.05, dmg: 0, range: 260, kick: .42, arc: 1.6, up: .4, down: .3, note: '按 E　操作火砲', boom: 1.55 },
};
export const SCALE = .8;   // 機槍座縮小一點，才不會擋住半個畫面
export const ROOF = 2.3;   // 車頂機槍離地多高
export const TRUCK = { hp: 620, speed: 13.5, rifle: .5, mount: .62, hop: .45 };
const MOUNT = { tank: .5, heli: .75 };   // 架起來的機槍打裝甲：比步槍有力
const LAMP = new THREE.Color(3.4, 3.0, 2.2), BURNT = new THREE.Color(.34, .27, .23), CLEAN = new THREE.Color(1, 1, 1), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), ONE = V(1, 1, 1), _a = V(), _b = V();

// 路線：沿著點走，快到終點就煞車
export class Track {
  constructor(path) { this.pts = path; this.at = [0]; for (let i = 1; i < path.length; i++) this.at.push(this.at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); this.len = this.at.at(-1); this.s = 0; this.v = 0; this.stop = this.len; }
  pose(s = this.s) { let i = 1; while (i < this.at.length - 1 && s > this.at[i]) i++; const a = this.pts[i - 1], b = this.pts[i], L = this.at[i] - this.at[i - 1] || 1, u = clamp((s - this.at[i - 1]) / L, 0, 1); return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
  step(dt, top) { const left = this.stop - this.s, want = Math.min(top, Math.sqrt(Math.max(0, 2 * 8 * left))); this.v += clamp(want - this.v, -18 * dt, 9 * dt); this.s = Math.min(this.stop, this.s + Math.max(0, this.v) * dt); if (left < .06) { this.v = 0; return true; } return false; }
}
const hull = (x, z, yaw, hw, hl, h, mat = 'metal') => { const s = Math.abs(Math.sin(yaw)), c = Math.abs(Math.cos(yaw)), dx = hw * c + hl * s, dz = hw * s + hl * c; return { x0: x - dx, x1: x + dx, y0: 0, y1: h, z0: z - dz, z1: z + dz, mat, noRay: true }; };

// 運兵車：衝到定點急停，後門打開，人一個個跳下來；路上就打爆，車上的人一起沒了
class Truck extends Heavy {
  constructor(G, A, key, path, crew, hp = TRUCK.hp) {
    super(G, A.fleet, key, hp); this.A = A; this.type = 'apc'; this.tall = 2.4; this.track = new Track(path); this.crew = [...crew]; this.hopT = .35; this.state = 'combat'; this.duty = { kind: 'armor' }; this.wheel = 0; this.lean = 0; this.place(true);
  }
  place(first) { const p = this.track.pose(); this.pos.set(p.x, this.G.solid.floorAt(p.x, p.z, .6), p.z); this.yaw = first ? p.yaw : this.yaw + wrap(p.yaw - this.yaw) * .16; this.aim.set(p.x, this.pos.y + 1.2, p.z); if (!this.dead) this.box = moveBox(this.G.solid, this.box, hull(p.x, p.z, this.yaw, 1.15, 2.9, 2.3)); }
  hitTest(o, d, maxT) { if (this.dead) return null; const t = rayBox(o, d, this.pos, this.yaw, [-1.15, 1.15, .15, 2.35, -2.95, 2.95], maxT); return t >= 0 && t < maxT ? { t, part: 'body' } : null; }
  damage(dmg, dir, part = 'body', from = this.G.player.pos) {
    if (this.dead) return false; const k = part === 'blast' ? 1.5 : this.A.shooting ? TRUCK.mount : from === this.G.scout?.pos ? .8 : TRUCK.rifle;
    if (!this.wound(dmg * k, from)) return false; this.kill(); return true;
  }
  // 被後面的車撞開：往路邊滑，車尾甩出去
  shove(by, dt) {
    const dx = this.pos.x - by.pos.x, dz = this.pos.z - by.pos.z, s = Math.sin(by.yaw), c = Math.cos(by.yaw), f = dx * s + dz * c, side = dx * c - dz * s; if (f < 0 || f > 8 || Math.abs(side) > 2.9) return;
    const k = (this.pushed ||= side >= 0 ? 1 : -1), step = V(c * k, 0, -s * k), q = V(this.pos.x + step.x * 1.2, this.pos.y, this.pos.z + step.z * 1.2); this.box.dead = true; const wall = this.G.solid.pushOut(q, .5, this.pos.y + .5, this.pos.y + 1.6, .45); this.box.dead = false;
    // 旁邊有空間就往旁邊滑；太窄就一路往前推
    let x = this.pos.x + s * 2 * dt, z = this.pos.z + c * 2 * dt; if (!wall) { x += step.x * 5.5 * dt; z += step.z * 5.5 * dt; this.yaw += k * dt * .7; } else if (f < 6.3) { x += s * (6.3 - f); z += c * (6.3 - f); }
    this.slide = 0; if (!this.hitBy) { this.hitBy = true; this.G.audio.impact?.(this.pos, 'metal'); this.G.shake(.25); this.G.fx.spray?.(V(x, this.pos.y + .6, z), V(0, 1, 0), 10, [4, 2, .7]); }
    this.pos.x = x; this.pos.z = z; this.aim.set(x, this.pos.y + 1.2, z); this.box = moveBox(this.G.solid, this.box, hull(x, z, this.yaw, 1.1, 2.8, 1.9)); this.box.noRay = false;
  }
  kill() {
    const G = this.G; this.dead = true; this.hp = 0; this.clock = 0; this.boomN = 0; G.audio.vehicleStop?.(this.key); G.destruct.explode(V(this.pos.x, this.pos.y + 1.3, this.pos.z), 1.35, 0); G.shake(clamp(1 - this.pos.distanceTo(G.playerEye) / 50, .12, .7));
    if (this.crew.length) G.hud.note(`連車帶人　${this.crew.length} 個`, '#ffb347'); G.stats.kills += this.crew.length; this.crew.length = 0; this.slide = this.track.v;
  }
  update(dt) {
    const G = this.G; this.t += dt;
    if (this.dead) { this.clock += dt; if (this.slide > .2) { this.slide = Math.max(0, this.slide - 16 * dt); this.track.s = Math.min(this.track.len, this.track.s + this.slide * dt); this.place(); this.box = moveBox(G.solid, this.box, hull(this.pos.x, this.pos.z, this.yaw, 1.1, 2.8, 1.9)); this.lean = clamp(this.lean + dt * .5, 0, .09); } if (this.box) this.box.noRay = this.clock < .6; this.burn(dt, V(this.pos.x, this.pos.y + 1.3, this.pos.z), 1); return; }
    // 前面有燒毀的運兵車就把它撞到旁邊；撞不開、或是戰車和同伴，就提早停
    if (!this.parked) this.track.stop = this.track.len;
    for (const o of this.A.units) if (o !== this && o.box && !o.box.dead && o.type !== 'heli') { if (o.dead && o.type === 'apc') { o.shove(this, dt); continue; } const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, f = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw); if (f > 0 && f < 13 && Math.abs(dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) < 2.7) this.track.stop = Math.min(this.track.stop, Math.max(this.track.s + .5, this.track.s + f - 7.4)); }
    const halt = this.track.step(dt, TRUCK.speed); this.held = halt ? (this.held || 0) + dt : 0; if (halt && (this.held > 2.5 || this.track.len - this.track.s < .1)) this.parked = true; const there = !!this.parked; this.wheel += this.track.v * dt / .48; this.place(); G.audio.vehicleLoop?.(this.key, this.pos, 'car', .8);
    { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); for (const k of [-.78, .78]) G.fx.flare(V(this.pos.x + s * 3 + c * k, this.pos.y + 1.0, this.pos.z + c * 3 - s * k), LAMP, .42, .03); }
    this.pitch = clamp(this.pitch + ((there ? 0 : this.track.v > 2 && this.track.stop - this.track.s < 9 ? .045 : -.012) - this.pitch) * 6 * dt, -.03, .06);
    // 停好以後車頂的機槍會打你：車子還在就是威脅
    this.look = (this.look || 0) - dt; if (this.look <= 0) { this.look = .25; const top = V(this.pos.x, this.pos.y + 2.25, this.pos.z); this.sees = !G.player.dead && top.distanceTo(G.playerEye) < 95 && G.solid.sees(top, G.playerEye); this.scoutSeen = !!G.scout?.flying && top.distanceTo(G.scout.pos) < 60 && G.solid.sees(top, G.scout.pos); }
    if (this.track.v < 1) this.mg(dt, V(this.pos.x, this.pos.y + 2.5, this.pos.z), 3.5, G.playerEye);
    if (there && this.crew.length && (this.hopT -= dt) <= 0) {
      const n = this.crew.length, s = n % 2 ? 1 : -1, back = 3.7, x = this.pos.x - Math.sin(this.yaw) * back + Math.cos(this.yaw) * s * .6, z = this.pos.z - Math.cos(this.yaw) * back - Math.sin(this.yaw) * s * .6;
      if (!this.A.room()) { this.hopT = .4; return; } this.hopT = TRUCK.hop; this.A.soldier(this.crew.shift(), x, z, this.pos.y, this.yaw + Math.PI);
    }
  }
}
// 戰車：會開的那一種，停下來才有準頭
class Crawler extends Tank {
  constructor(G, A, key, path, hp) { const t = new Track(path), p = t.pose(); super(G, A.fleet, key, { x: p.x, z: p.z, yaw: p.yaw }); this.A = A; this.track = t; if (hp) this.hp = this.hp0 = hp; this.state = 'combat'; this.cool = 4.5; }
  damage(dmg, dir, part = 'body', from) { if (part !== 'blast' && this.A.shooting) return super.damage(dmg * MOUNT.tank / .16, dir, part, from); return super.damage(part === 'blast' ? dmg * 1.5 : dmg, dir, part, from); }
  update(dt) {
    if (!this.dead) {
      if (this.track.s < this.track.stop - .1 || this.track.v > 0) this.track.stop = this.track.len;
      for (const o of this.A.units) if (o !== this && o.dead && o.box && o.type !== 'heli') { if (o.type === 'apc') { o.shove(this, dt); continue; } const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, f = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw); if (f > 0 && f < 12 && Math.abs(dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) < 3.2) this.track.stop = Math.min(this.track.stop, this.track.s + Math.max(.3, f - 7.5)); }
      if (this.track.s < this.track.stop) { this.track.step(dt, 5.2); const p = this.track.pose(); this.pos.set(p.x, this.G.solid.floorAt(p.x, p.z, .5), p.z); this.yaw += wrap(p.yaw - this.yaw) * Math.min(1, dt * 2.4); this.aim.set(p.x, this.pos.y + 1.75, p.z); this.box = moveBox(this.G.solid, this.box, hull(p.x, p.z, this.yaw, 1.85, 3.85, 2.35)); }
    }
    super.update(dt); if (this.dead && this.box && this.clock > .6) this.box.noRay = false;
  }
}

// 黑犬開的車：繞著一圈路跑，打完開回起點停下來
export class Cab {
  constructor(G, A, post, car) { Object.assign(this, { G, A, post, car, type: 'apc', dead: false, pitch: 0, lean: 0, wheel: 0, yaw: 0, box: null }); this.pos = V(); this.loop = new Track([...car.path, car.path[0]]); this.len = this.loop.len; this.s = this.v = 0; this.over = false; this.place(); this.park(); }
  // 前後各取一點再平均：轉彎是圓的
  at(s, u = 0) { const L = this.len, m = (v) => ((v % L) + L) % L, a = this.loop.pose(m(s - 4.5)), b = this.loop.pose(m(s + 4.5)), c = this.loop.pose(m(s)), yaw = Math.atan2(b.x - a.x, b.z - a.z); return { x: (a.x + b.x + c.x * 2) / 4 + Math.cos(yaw) * u, z: (a.z + b.z + c.z * 2) / 4 - Math.sin(yaw) * u, yaw }; }
  place(jump = 0) { const p = this.at(this.s), g = this.post; this.pos.set(p.x, this.G.solid.floorAt(p.x, p.z, .6), p.z); this.yaw = p.yaw; g.root.position.set(p.x, this.pos.y + ROOF + jump, p.z); g.g.at[0] = p.x; g.g.at[1] = p.z; g.stand.set(p.x - Math.sin(g.yaw) * .98, g.root.position.y, p.z - Math.cos(g.yaw) * .98); }
  park() { this.box = moveBox(this.G.solid, this.box, hull(this.pos.x, this.pos.z, this.yaw, 1.1, 2.8, 2.3)); this.box.noRay = false; }
  update(dt, go, finish) {
    const G = this.G; if (!go) return; if (this.box) this.box = moveBox(G.solid, this.box, null); if (this.over) return;
    const rem = this.len - this.s % this.len, want = finish ? Math.min(17, Math.sqrt(Math.max(0, 2 * 5.5 * (rem - .05)))) : this.car.speed; this.v += clamp(want - this.v, -9 * dt, 5 * dt); const ds = Math.max(finish ? .25 : 0, this.v) * dt;
    if (finish && ds >= rem - .08) { this.s = 0; this.v = 0; this.over = true; this.place(); this.pitch = this.lean = 0; G.audio.vehicleStop?.('cab'); return; }
    const y0 = this.yaw; this.s += ds; this.wheel += ds / .48; this.bump = (this.bump || 0) + this.v * dt; this.place(Math.sin(this.bump * 1.7) * .012 + Math.sin(this.bump * .6) * .014); const turn = wrap(this.yaw - y0) / Math.max(dt, .001); this.lean += (clamp(-turn * .05, -.05, .05) - this.lean) * Math.min(1, dt * 4); G.audio.vehicleLoop?.('cab', this.pos, 'apc', .55);
  }
  dispose() { if (this.box) this.box = moveBox(this.G.solid, this.box, null); this.G.audio.vehicleStop?.('cab'); }
}
// 追車：從後面咬上來，車頂機槍一直打；ram＝對著你撞過來
class Chaser extends Heavy {
  constructor(G, A, key, u, gap, hp = 560, ram = false) { super(G, A.fleet, key, hp); Object.assign(this, { A, u, u0: u, slot: gap, ram, type: 'apc', tall: 2.4, state: 'combat', crew: [], duty: { kind: 'armor' }, wheel: 0, lean: 0, v: ram ? -10 : A.cab.v + 9, look: 0 }); this.run = A.cab.s + (ram ? 105 : -74); this.place(); }
  place() { const p = this.A.cab.at(this.run, this.u); this.pos.set(p.x, this.G.solid.floorAt(p.x, p.z, .6), p.z); this.yaw = p.yaw + (this.ram ? Math.PI : 0) + (this.spin || 0); this.aim.set(p.x, this.pos.y + 1.2, p.z); }
  hitTest(o, d, maxT) { if (this.dead) return null; const t = rayBox(o, d, this.pos, this.yaw, [-1.15, 1.15, .15, 2.35, -2.95, 2.95], maxT); return t >= 0 && t < maxT ? { t, part: 'body' } : null; }
  damage(dmg, dir, part = 'body', from = this.G.player.pos) { if (this.dead) return false; if (!this.wound(dmg * (part === 'blast' ? 1.5 : this.A.shooting ? TRUCK.mount : TRUCK.rifle), from)) return false; this.kill(); return true; }
  kill() { const G = this.G; this.dead = true; this.hp = 0; this.clock = 0; this.way = this.u0 < 0 ? -1 : 1; G.audio.vehicleStop?.(this.key); G.destruct.explode(V(this.pos.x, this.pos.y + 1.2, this.pos.z), 1.5, 0); G.shake(clamp(1 - this.pos.distanceTo(G.playerEye) / 50, .15, .8)); }
  update(dt) {
    const G = this.G, c = this.A.cab; this.t += dt; if (!c) return;
    if (this.dead) {   // 打滑、甩到路邊、留在後面燒
      this.clock += dt; this.v -= clamp(this.v, -13 * dt, 13 * dt); this.run += this.v * dt; if (Math.abs(this.u) < 4.4) this.u += this.way * Math.min(4, Math.abs(this.v) * .5 + 1) * dt; this.spin = (this.spin || 0) + this.way * Math.min(1, Math.abs(this.v) / 9) * 1.5 * dt; this.lean = clamp(this.lean + this.way * dt * .3, -.14, .14); this.place(); this.burn(dt, V(this.pos.x, this.pos.y + 1.5, this.pos.z), 1.3); if (Math.abs(c.s - this.run) > 110) this.gone = true; return;
    }
    const gap = c.s - this.run;
    if (this.ram) { this.v = Math.max(-13, this.v - 3 * dt); this.u += clamp(-this.u, -1, 1) * dt; if (Math.abs(gap) < 5.6 && Math.abs(this.u) < 2.2) { c.v *= .45; G.shake(1); G.hurtPlayer(70, this.pos); this.kill(); return; } }
    else { const want = clamp(c.v + (gap - this.slot) * .7, 0, 23); this.v += clamp(want - this.v, -14 * dt, 8 * dt); this.u += clamp(this.u0 + Math.sin(this.t * .8 + this.id) * .55 - this.u, -1.6 * dt, 1.6 * dt); for (const o of this.A.units) if (o !== this && !o.dead && o.slot !== undefined && !o.ram && o.run > this.run && o.run - this.run < 7.5 && Math.abs(o.u - this.u) < 2.5) this.v = Math.min(this.v, o.v - 1); }
    this.run += this.v * dt; this.wheel += Math.abs(this.v) * dt / .48; this.place(); G.audio.vehicleLoop?.(this.key, this.pos, 'car', .8);
    const s = Math.sin(this.yaw), k = Math.cos(this.yaw); for (const e of [-.78, .78]) G.fx.flare(V(this.pos.x + s * 3 + k * e, this.pos.y + 1, this.pos.z + k * 3 - s * e), LAMP, .42, .03);
    if ((this.look -= dt) <= 0) { this.look = .25; const top = V(this.pos.x, this.pos.y + 2.5, this.pos.z); this.sees = !G.player.dead && top.distanceTo(G.playerEye) < 60 && G.solid.sees(top, G.playerEye); } this.mg(dt, V(this.pos.x + s * .7, this.pos.y + 2.55, this.pos.z + k * .7), 4, G.playerEye);
  }
}

// 運兵車的外觀：整隊共用一組網格
class Convoy {
  constructor(scene, mats, n = 10) {
    const m = patrolModel('apc'); this.ok = !!m; this.root = new THREE.Group(); this.root.name = '突擊戰・運兵車'; scene.add(this.root); if (!m) return;
    const add = (k, mat, c) => { const o = new THREE.InstancedMesh(m[k], mats[mat], c); o.name = '運兵車・' + k; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; o.setColorAt(0, CLEAN); this.root.add(o); return o; };
    this.parts = [['body', 'carPaint'], ['dark', 'carDark'], ['metal', 'carMetal'], ['glass', 'carGlass'], ['lights', 'carLights']].map(([k, a]) => add(k, a, n)); this.tire = add('tire', 'carDark', n * 4); this.rim = add('rim', 'carMetal', n * 4); this.max = n;
  }
  draw(list) {
    if (!this.ok) return; let i = 0, w = 0; for (const t of list) {
      if (t.type !== 'apc' || i >= this.max) continue; const c = t.dead ? BURNT : CLEAN; _m.compose(_a.set(t.pos.x, t.pos.y - (t.dead ? .07 : 0), t.pos.z), _q.setFromEuler(_e.set(t.pitch, t.yaw, t.lean, 'YXZ')), ONE);
      for (const p of this.parts) { p.setMatrixAt(i, _m); p.setColorAt(i, c); }
      for (const z of [-1.75, 1.75]) for (const s of [-1, 1]) { const M = _m.clone().multiply(new THREE.Matrix4().compose(_b.set(s * 1.005, .48, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(s > 0 ? t.wheel : -t.wheel, s > 0 ? 0 : Math.PI, 0, 'YXZ')), ONE)); for (const p of [this.tire, this.rim]) { p.setMatrixAt(w, M); p.setColorAt(w, c); } w++; }
      i++;
    }
    for (const p of [...this.parts, this.tire, this.rim]) { p.count = p === this.tire || p === this.rim ? w : i; p.instanceMatrix.needsUpdate = true; if (p.instanceColor) p.instanceColor.needsUpdate = true; } this.root.visible = i > 0;
  }
}

export class Assault {
  constructor({ G, scene, mats, plans, feel, loadArt }) { Object.assign(this, { G, scene, mats, plans: plans || {}, feel, loadArt }); this.units = []; this.men = []; this.queue = []; this.posts = []; this.P = null; this.id = ''; this.manned = null; this.won = new Set(); this.fleet = null; this.convoy = null; this.n = 0; }
  get shooting() { return this._shot; }
  room() { const G = this.G; return G.enemies.reduce((n, e) => n + !e.dead, 0) < ([18, 26][G.fx?.quality] ?? 26); }
  // 進章節、重來：全部收掉，把這一章的機槍擺好
  enter(ch, done) {
    this.leave(); this.clear(); this.won.clear(); this.ch = ch; const mine = Object.entries(this.plans).filter(([, p]) => p.ch === ch); for (const g of this.posts) { g.root.visible = false; for (const b of g.boxes) b.dead = true; } this.here = [];
    if (this.cab) { this.cab.dispose(); this.cab = null; }
    if (typeof document === 'undefined') return; for (const [id, p] of mine) if (p.gun) { const g = this.posts.find((q) => q.id === id) || this.nest(id, p.gun); g.root.visible = true; for (const b of g.boxes) b.dead = false; this.here.push(g); if (p.car && !done?.has(p.until)) this.cab = new Cab(this.G, this, g, p.car); else if (p.car) g.root.visible = false; }
    if (mine.length) this.ready(mine.some(([, p]) => p.stages.flat().some((k) => k[0] === 'tank' || k[0] === 'heli')));
  }
  ready() { this.fleet ||= new ArmorFleet(this.scene, this.G.armorMaps || {}); this.convoy ||= new Convoy(this.scene, this.mats.car()); }
  clear() {
    const G = this.G; for (const u of this.units) { const i = G.enemies.indexOf(u); if (i >= 0) G.enemies.splice(i, 1); if (u.box) { moveBox(G.solid, u.box, null); u.box = null; } u.dispose(); } this.units.length = this.men.length = this.queue.length = 0; if (this.fleet) { this.fleet.list.length = 0; this.fleet.draw(); } this.convoy?.draw([]); this.P = null; this.id = '';
  }
  // 沙包圍起來的機槍座；模型是背景載入的，載好之前看得到沙包、先用程序生成的槍
  nest(id, g) {
    const car = this.plans[id].car; if (car) g = { ...g, at: [car.path[0][0], car.path[0][1], ROOF], arc: Math.PI, wall: false };
    const G = this.G, [x, z, y = 0] = g.at, root = new THREE.Group(), turret = new THREE.Group(), cradle = new THREE.Group(), kick = new THREE.Group(); root.name = '突擊戰・' + id; root.position.set(x, y, z); turret.rotation.y = g.yaw; cradle.position.y = 1.12; cradle.add(kick); const y0 = 1.12 * (1 - SCALE) - .07; turret.add(cradle); turret.scale.setScalar(SCALE); turret.position.y = y0; root.add(turret); this.scene.add(root);
    const post = { id, g, root, turret, cradle, kick, k: 0, yaw: g.yaw, pitch: 0, t: 0, side: 1, kind: GUNS[g.kind || 'mg'], boxes: [], stand: V(x - Math.sin(g.yaw) * .98, y, z - Math.cos(g.yaw) * .98) };
    if (y0 > .02) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.34, .46, y0 + .04, 14), new THREE.MeshStandardMaterial({ color: 0x3a3b33, roughness: .8, metalness: .3 })); leg.position.y = y0 / 2; leg.castShadow = leg.receiveShadow = true; root.add(leg); }
    const wall = g.wall === false ? [] : [[-1.15, 1.0], [0, 1.42], [1.15, 1.0]], c = Math.cos(g.yaw), s = Math.sin(g.yaw); post.bags = wall.map(([a, f], i) => ({ x: x + c * a + s * f, z: z - s * a + c * f, ry: g.yaw - [-.62, 0, .62][i] }));
    for (const b of post.bags) post.boxes.push(G.solid.add({ x0: b.x - .55, x1: b.x + .55, y0: y, y1: y + .92, z0: b.z - .55, z1: b.z + .55, mat: 'dirt' }));
    if (!car) post.boxes.push(G.solid.add({ x0: x - .3, x1: x + .3, y0: y, y1: y + 1.25, z0: z - .3, z1: z + .3, mat: 'metal', noRay: true }));
    this.posts.push(post); this.loadArt?.(post); return post;
  }
  get post() { return this.here?.find((g) => g.id === this.id) || null; }
  start(id) {
    const p = this.plans[id]; if (!p) throw new Error('沒有這場突擊戰：' + id); if (typeof document !== 'undefined') this.ready(); this.P = p; this.id = id; this.stage = -1; this.t = 0; this.stageT = 0; this.idle = 0; this.n = 0; const L = p.lines; if (L) for (const [w, t, now] of L) this.G.hud.say(w, t, 3.2, now ?? true); if (!p.car) this.next();
  }
  next() {
    const P = this.P; this.stage++; this.stageT = 0; this.queue.length = 0; if (this.stage >= P.stages.length) return; for (const k of P.stages[this.stage]) this.queue.push(k);
    if (this.stage) this.G.hud.note(this.stage === P.stages.length - 1 ? '最後一波' : `第 ${this.stage + 1} 波`, '#ff6a55');
  }
  spawn(k) {
    const G = this.G, [kind, , a, b, c] = k, key = `${this.id}-${this.stage}-${this.n++}`; let u = null;
    if (kind === 'jeep') { G.haul?.send({ side: a, slot: b, wait: 0, crew: c }); return; }   // 拖車旁邊的車隊
    if (kind === 'men') { for (const [type, x, z, y] of a) this.wait.push([type, x, z, y]); return; }
    if (!this.fleet) return;
    if (kind === 'chase' || kind === 'ram') { if (!this.cab) return; u = kind === 'ram' ? new Chaser(G, this, key, a, 0, b, true) : new Chaser(G, this, key, a, b, c); this.units.push(u); G.enemies.push(u); G.contacts?.reveal?.(u, G.contacts.now); return; }
    if (kind === 'truck') u = new Truck(G, this, key, a, b, c); else if (kind === 'tank') u = this.fleet.add(new Crawler(G, this, key, a, b)); else if (kind === 'heli') { u = this.fleet.add(new Heli(G, this.fleet, key, { spawn: a, crash: V(b[0], b[2] || .95, b[1]), hp: c, soft: 1.6, route: this.P.route ? (g, f, h) => this.P.route(g, f, h) : null, onCrash: (h) => { G.destruct.explode(V(h.pos.x, h.pos.y + .4, h.pos.z), 1.8, 0); G.shake(.9); h.box.noRay = false; } })); const hit = u.damage; u.damage = (d, dir, part, from) => hit.call(u, part === 'blast' ? d * 1.6 : this.shooting ? d * MOUNT.heli / (.3 * 1.6) : d, dir, part, from); }
    this.units.push(u); G.enemies.push(u); G.contacts?.reveal?.(u, G.contacts.now);
  }
  soldier(type, x, z, y = 0, yaw = 0) {
    const G = this.G, e = G.spawnFoe({ type, x, z, y, yaw, alert: true, lastSeen: G.player.pos.clone() }); e.assault = true; this.men.push(e); return e;
  }
  get left() { return (this.P?.ride && this.G.haul?.remain() || 0) + this.units.reduce((n, u) => n + (!u.dead ? 1 + (u.crew?.length || 0) : 0), 0) + this.men.reduce((n, e) => n + !e.dead, 0) + this.wait.length + this.queue.reduce((n, k) => n + (k[0] === 'men' ? k[2].length : k[0] === 'truck' ? 1 + k[3].length : 1), 0); }
  wait = [];
  get status() { const P = this.P; return P ? `第 ${Math.min(this.stage + 1, P.stages.length)}／${P.stages.length} 波　剩 ${this.left}` : ''; }
  label(id) { return this.id === id && this.P ? this.status : this.plans[id].obj; }
  // 任務步驟每一格叫一次；打完回傳 true
  run(id) {
    if (this.won.has(id)) return true; if (this.id !== id) { this.wait.length = 0; this.start(id); } const G = this.G, P = this.P; G.hud.obj = null; P.live = this.stage < 0 ? '上車' : this.status; if (G.player.dead) return false; if (this.stage < 0) { if (this.manned) this.next(); return false; }
    if (this.stage >= P.stages.length && this.cab && P.car && !this.cab.over) { P.live = '甩掉他們了'; return false; }
    if (this.stage >= P.stages.length) { this.won.add(id); this.leave(); P.live = ''; G.hud.note(P.win || '守住了', '#b7edcf'); this.id = ''; this.P = null; return true; } return false;
  }
  // 車子要在鏡頭之前先動，畫面才不會抖
  drive(dt) {
    const c = this.cab, P = this.P; if (!c) return; const G = this.G, on = this.manned === c.post, finish = !!P && P.stages && this.stage >= P.stages.length; c.update(dt, on || c.v > 0 && !!P, finish);
    if (on) { G.player.pos.copy(c.post.stand); G.mate?.on && (this.passenger = G.mate, G.mate.show(false)); }
    for (const u of this.units) if (u.type === 'heli' && !u.dead) {   // 直升機跟著車飛；掉在車子旁邊的空地
      u.ahead ??= rr(14, 26); u.off ??= (u.key.length + this.n) % 2 ? 17 : -17; const p = c.at(c.s + u.ahead + c.v * .8, u.off); u.goal.set(p.x, 12 + Math.sin(u.t * .5) * 2.5, p.z); u.goalT = 3; let best = null, d = 1e9; for (const q of this.P?.car?.spots || []) { const e = Math.hypot(q[0] - u.pos.x, q[1] - u.pos.z); if (e < d) { d = e; best = q; } } if (best && u.crash.x !== best[0]) { u.crash.set(best[0], .95, best[1]); u.box = moveBox(G.solid, u.box, { x0: best[0] - 1.3, x1: best[0] + 1.3, z0: best[1] - 3, z1: best[1] + 4.2 }); u.box.dead = true; }
    }
  }
  update(dt, { use = false, fire = false, ctl = null, camera = null } = {}) {
    const G = this.G, P = this.P, pl = G.player; this._shot = false;
    if (P && !pl.dead) {
      this.t += dt; this.stageT += dt; for (let i = this.queue.length - 1; i >= 0; i--) if (this.stageT >= this.queue[i][1]) this.spawn(this.queue.splice(i, 1)[0]);
      // 步兵從看不到的地方跑出來，一次一個
      this.menT = (this.menT || 0) - dt; if (this.wait.length && this.menT <= 0 && this.room()) { const [type, x, z, y] = this.wait[0], e = G.arriveFoe?.({ type, x, z, y, yaw: 0, alert: true, lastSeen: pl.pos.clone() }); this.menT = e ? .3 : .5; if (e) { this.wait.shift(); e.assault = true; this.men.push(e); } else if ((this.stuck = (this.stuck || 0) + 1) > 16) { this.stuck = 0; this.wait.shift(); } }
      const last = this.stage === P.stages.length - 1, left = this.left, slack = last ? 0 : P.slack ?? 4; if (left <= 4) this.idle += dt; else this.idle = 0;
      if (this.stage >= 0 && this.stage < P.stages.length && !this.queue.length && (left <= slack || !last && this.stageT > (P.limit ?? 34) || last && this.idle > (this.units.some((u) => !u.dead) ? 28 : 16))) { if (last) for (const u of this.units) if (!u.dead) u.damage(1e6, V(0, 1, 0), 'blast'); this.next(); }   // 最後一波剩躲起來的：車子炸掉，不會一直跟著你
      // 剩的車標出來，近的步兵照平常的規則
      if (!G.scout?.active) for (const u of (this.cab ? this.units.filter((q) => !q.dead).sort((m, n) => m.pos.distanceToSquared(pl.pos) - n.pos.distanceToSquared(pl.pos)).slice(0, 3) : this.units)) if (!u.dead) G.hud.pins.push({ p: u.aim, h: u.type === 'heli' ? 1.9 : 1.5 });
    }
    for (let i = this.units.length - 1; i >= 0; i--) if (this.units[i].gone) { const u = this.units[i], k = G.enemies.indexOf(u); if (k >= 0) G.enemies.splice(k, 1); u.dispose(); this.units.splice(i, 1); }
    for (const u of this.units) { if (!G.enemies.includes(u)) u.update(dt); else if (u.dead && u.clock > 1) { G.enemies.splice(G.enemies.indexOf(u), 1); } }
    if (this.units.length || this.cab || this.drawn) { this.drawn = this.units.length > 0 || !!this.cab; this.fleet?.draw(); this.convoy?.draw(this.cab ? [this.cab, ...this.units] : this.units); }
    this.seat(dt, use, fire, ctl, camera);
  }
  // 上機槍、下機槍
  seat(dt, use, fire, ctl, camera) {
    const G = this.G, pl = G.player, g = this.post; for (const q of this.here || []) { q.k *= Math.exp(-dt * 14); q.kick.position.z = -q.k * q.kind.kick; if (q !== this.manned) { q.pitch += (-.06 - q.pitch) * Math.min(1, dt * 4); q.cradle.rotation.x = -q.pitch; } }
    if (this.manned && (pl.dead || G.scout?.active || !g)) this.leave();
    if (!this.manned) {
      if (!g || pl.dead || G.scout?.active || G.ground?.occupied || this.cab?.over) return; if (this.cab?.post === g) { if (Math.hypot(pl.pos.x - this.cab.pos.x, pl.pos.z - this.cab.pos.z) > 4.6) { G.hud.pins.push({ p: this.cab.pos, h: 1.6 }); return; } G.hud.prompt = '按 E　上車'; if (use) { this.manned = g; this.cool = .35; pl.yaw = g.yaw = this.cab.yaw; pl.pitch = 0; pl.frozen = true; G.hud.prompt = null; G.audio.door?.(pl.pos); } return; }
      const d = Math.hypot(pl.pos.x - g.stand.x, pl.pos.z - g.stand.z); if (d > 8) G.hud.pins.push({ p: V(g.root.position.x, g.root.position.y + 1.3, g.root.position.z), h: .5 }); if (d > 2.1 || Math.abs(pl.pos.y - g.stand.y) > 1.2) return;
      G.hud.prompt = g.kind.note; if (use) { this.manned = g; this.cool = .35; pl.yaw = g.yaw; pl.pitch = 0; pl.frozen = true; G.hud.prompt = null; G.audio.swap?.(); } return;
    }
    const q = this.manned, K = q.kind, at = q.g; this.cool -= dt; pl.frozen = true; pl.vel.set(0, 0, 0); pl.crouchK = 0; pl.eyeH = 1.62; pl.pos.copy(q.stand);
    if (ctl) { const off = clamp(wrap(pl.yaw - ctl.lookX * .85 - at.yaw), -(at.arc || K.arc), at.arc || K.arc); pl.yaw = at.yaw + off; pl.pitch = clamp(pl.pitch - ctl.lookY * .85, -K.down, at.up || K.up); }
    const e = 1 - Math.exp(-dt * 26); q.yaw += wrap(pl.yaw - q.yaw) * e; q.pitch += (pl.pitch - q.pitch) * e; q.turret.rotation.y = q.yaw; q.cradle.rotation.x = -q.pitch; pl.pos.set(at.at[0] - Math.sin(q.yaw) * .98, q.stand.y, at.at[1] - Math.cos(q.yaw) * .98);
    pl.hurtT += dt; if (pl.hurtT > 2.4 && !pl.dead) pl.hp = Math.min(100, pl.hp + 16 * dt); q.t -= dt;
    if (fire && this.cool < .2) { if (q.t <= 0) { q.t = Math.max(-.05, q.t) + K.every; this.shoot(q, camera); } } else q.t = Math.max(0, q.t);
    if (this.cab?.post === q) { if (this.cab.over) this.leave(); return; }
    if (!G.hud.prompt && !this.told && (this.tellT = (this.tellT || 0) + dt) < 3.5) G.hud.prompt = '按 E　離開'; else if (this.tellT > 3.5) this.told = true; if (use && this.cool <= 0) this.leave();
  }
  leave() { const g = this.manned; if (!g) return; this.manned = null; const pl = this.G.player; if (!pl.dead) { pl.pos.copy(g.stand); pl.frozen = false; if (this.cab?.post === g) this.alight(pl); } }
  // 下車：站到車子旁邊，車子變成擋得住人的東西
  alight(pl) { const c = this.cab, G = this.G; c.park(); for (const k of [1, -1]) { const p = V(c.pos.x + Math.cos(c.yaw) * 2.3 * k, 0, c.pos.z - Math.sin(c.yaw) * 2.3 * k); p.y = G.solid.floorAt(p.x, p.z, c.pos.y + .6); if (!G.solid.pushOut(p.clone(), .35, p.y + .3, p.y + 1.7, .45)) { pl.pos.copy(p); break; } } pl.vel.set(0, 0, 0); const m = this.passenger; if (m) { m.show(true); m.fresh = true; if (!m.rejoin()) m.place(pl.pos.clone(), pl.yaw); this.passenger = null; } }
  shoot(q, camera) {
    const G = this.G, K = q.kind, big = !!K.boom; q.side *= -1; q.k = 1; q.root.updateMatrixWorld(true); const m = V(big ? 0 : q.side * .21, .02, big ? 3.2 : 2.35).applyMatrix4(q.cradle.matrixWorld), d = camera.getWorldDirection(V()); if (!big) { d.x += rr(-.004, .004); d.y += rr(-.004, .004); d.normalize(); }
    this._shot = true; G.mountShot({ origin: camera.position.clone(), direction: d, muzzle: m, damage: K.dmg, range: K.range, boom: K.boom || 0 }); this._shot = false; this.feel?.jolt(big ? .5 : .05);
  }
}
