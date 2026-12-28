// 玩家的攻擊無人機（N）：左鍵雙管機砲（會過熱）、右鍵按住鎖定多個目標、放開齊射微型飛彈
//   再按 N 切回主角：無人機不收起來，跟在身邊自動開火掩護，直到電量用完。主角挨打時也會自動切回
import * as THREE from 'three';
import { DroneModel, GunRig } from './drone-model.mjs?v=1';
import { drawDroneHUD } from './drone-hud.mjs?v=2';

const clamp = THREE.MathUtils.clamp, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a, b) => a + Math.random() * (b - a);
export const DRONE = {
  hp: 160, battery: 80, range: 120, climb: 34, speed: 11.5, boost: 21, agility: 5.2, repair: 20, minBattery: 12,
  gun: { rof: .085, dmg: 27, head: 62, limb: 21, range: 90, heat: .027, cool: .5, wait: .22, clear: .28 },
  missile: { max: 4, reload: 4.5, lockGap: .17, cone: .34, range: 80, v0: 14, v1: 62, turn: 7.5, dmg: 190, size: .62, life: 3.2 },
  escort: { range: 34, dmg: 13, head: 26, rof: .1, burst: 5, rest: .75, drain: .75, spread: .022 },
};
const _a = V(), _b = V(), _c = V(), _q = new THREE.Quaternion();

export class Scout {
  constructor(G) {
    this.G = G; this.active = false; this.escort = false; this.pos = V(); this.vel = V(); this.crashVel = V(); this.sway = new THREE.Vector2(); this.shots = [];
    this.model = new DroneModel('ally'); this.root = this.model.root; this.root.visible = false; G.scene?.add(this.root); this.range = DRONE.range; this.max = DRONE; this.refill();
  }
  refill() {
    Object.assign(this, { yaw: this.yaw || 0, pitch: this.pitch || 0, battery: DRONE.battery, cooldown: 0, reason: '', hp: DRONE.hp, heat: 0, hot: false, fireCd: 0, coolT: 0, side: 0, missiles: DRONE.missile.max, loadT: 0, exposed: 0, spotted: 0, hurtT: 0,
      destroyed: false, crashT: 0, t: 0, bootT: 0, bank: 0, lean: 0, kick: 0, locks: [], lockT: 0, aiming: false, queue: [], queueT: 0, target: null, scanT: 0, burst: 0, restT: 0, wait: 0, stuck: 0, boost: 0 });
  }
  get flying() { return this.active || this.escort; }
  rig(vScene) { this.guns = new GunRig(vScene); }
  reset() { this.active = this.escort = false; this.root.visible = false; for (const s of this.shots) s.m.removeFromParent(); this.shots.length = 0; this.refill(); this.vel.set(0, 0, 0); if (this.guns) this.guns.root.visible = false; this.heatSight(); this.G.audio?.droneStop?.('ally'); }
  // 收回：過場、上車、電量用完
  return(reason = '') {
    if (!this.flying) return; this.active = this.escort = false; this.root.visible = false; this.reason = reason; this.cooldown = 1.5; this.locks.length = this.queue.length = 0; this.aiming = false;
    if (this.guns) this.guns.root.visible = false; this.G.audio?.droneStop?.('ally'); if (reason) this.G.hud.note(reason);
  }
  // 切回主角，無人機留下來掩護
  cover(reason) { if (!this.active) return; this.active = false; this.escort = true; this.root.visible = true; this.reason = reason; this.locks.length = 0; this.aiming = false; this.burst = 0; this.restT = .3; this.stuck = 0; if (this.guns) this.guns.root.visible = false; this.G.hud.note(reason); }
  attacked() { this.cover('主角遭到攻擊　無人機掩護中'); }
  toggle() {
    const G = this.G, P = G.player;
    if (this.active) { this.cover('無人機掩護中'); return false; }
    if (P.dead) return false;
    if (this.locked) { G.hud.note('還沒有無人機'); return false; }
    if (this.hands()) { this.wait = 1.2; return false; }   // 手榴彈或揮擊做完就起飛；換彈、換槍不擋
    this.wait = 0;
    if (!this.escort) {
      if (this.battery < DRONE.minBattery || this.cooldown > 0) { G.hud.note(this.destroyed ? `無人機整備　${Math.ceil(this.cooldown)} 秒` : '無人機充電中'); return false; }
      const p = P.pos.clone(); p.y += P.eyeH + .35;
      if (G.solid.pushOut(p.clone(), .4, p.y - .2, p.y + .2, 0)) { G.hud.note('上方空間不足'); return false; }
      this.pos.copy(p); this.vel.set(Math.sin(P.yaw) * 5, 3.2, Math.cos(P.yaw) * 5);
    }
    this.escort = false; this.yaw = P.yaw; this.pitch = -.08; this.active = true; this.reason = ''; this.bootT = .55; this.sway.set(0, 0); P.vel.set(0, 0, 0);
    this.root.visible = true; this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw, 0);
    if (G.vm) { G.vm.scoped = false; G.vm.ads = 0; }
    if (!this.told) { this.told = true; G.hud.note(G.touch?.on ? '按住「瞄準」鎖定　放開發射飛彈' : '左鍵機砲　右鍵按住鎖定、放開發射', '#7ff3ff'); }
    return true;
  }
  hands() { const v = this.G.vm; return !!v && (v.nadeT >= 0 || v.strikeT >= 0); }
  // 沿著牆滑動：三個軸分開試，撞到只停那一軸
  slide(dt, bound) {
    const S = this.G.solid;
    for (const k of ['x', 'z', 'y']) {
      const d = this.vel[k] * dt; if (!d) continue;
      const dir = _a.set(0, 0, 0); dir[k] = Math.sign(d); const hit = S.ray(this.pos, dir, Math.abs(d) + .42), p = _b.copy(this.pos); p[k] += hit ? Math.sign(d) * Math.max(0, Math.min(Math.abs(d), hit.t - .42)) : d;
      if (hit) this.vel[k] *= -.12;
      if (k === 'y') { const fl = S.floorAt(p.x, p.z, this.pos.y + .2) + .5; if (p.y < fl) { p.y = Math.max(fl, Math.min(this.pos.y, fl)); this.vel.y = Math.max(0, this.vel.y); } }
      if (bound && !bound(p) || S.pushOut(_c.copy(p), .4, p.y - .2, p.y + .2, 0)) { this.vel[k] = 0; continue; }
      this.pos.copy(p);
    }
  }
  update(dt, ctl = {}) {
    const G = this.G, g = DRONE.gun, M = DRONE.missile; this.t += dt;
    for (const k of ['cooldown', 'fireCd', 'exposed', 'spotted', 'hurtT', 'bootT', 'coolT']) this[k] = Math.max(0, this[k] - dt);
    this.kick *= Math.exp(-dt * 11); if (!this.coolT) { this.heat = Math.max(0, this.heat - dt * g.cool); if (this.hot && this.heat < g.clear) this.hot = false; }
    if (this.missiles < M.max && !this.destroyed) { this.loadT += dt; if (this.loadT >= M.reload) { this.loadT = 0; this.missiles++; } } else this.loadT = 0;
    if (this.wait > 0) { this.wait -= dt; if (!this.active && !this.hands()) this.toggle(); }
    this.fly(dt); this.heatSight(); this.bodyT = Math.max(0, (this.bodyT || 0) - dt);
    if (!this.flying) {
      if (this.destroyed) { this.fall(dt); if (!this.cooldown) { this.destroyed = false; this.hp = DRONE.hp; this.battery = DRONE.battery; this.root.visible = false; this.crashT = 0; } }
      else { this.battery = Math.min(DRONE.battery, this.battery + dt * 2); this.hp = Math.min(DRONE.hp, this.hp + dt * 8); }
      return;
    }
    if (G.player.dead) { this.return(); return; }
    this.battery = Math.max(0, this.battery - dt * (this.escort ? DRONE.escort.drain : ctl.sprint ? 1.5 : 1)); if (this.battery <= 0) { this.return('無人機返航充電'); return; }
    if (this.escort) this.guard(dt); else this.pilot(dt, ctl);
    this.root.position.copy(this.pos); this.root.position.y += Math.sin(this.t * 2.6) * .012; this.model.turn(dt * (62 + this.vel.length() * 2)); this.model.pose(this.yaw, this.pitch, this.bank, this.lean);
    G.audio?.droneLoop?.('ally', this.active ? _a.copy(this.pos).add(_b.set(0, -.6, 0)) : this.pos, (this.active ? .34 : .26) + Math.min(.3, this.vel.length() / 70));
  }
  pilot(dt, ctl) {
    this.yaw -= ctl.lookX || 0; this.pitch = clamp(this.pitch - (ctl.lookY || 0), -1.4, 1.2);
    this.sway.x += (clamp((ctl.lookX || 0) * 22, -1, 1) - this.sway.x) * (1 - Math.exp(-dt * 9)); this.sway.y += (clamp((ctl.lookY || 0) * 22, -1, 1) - this.sway.y) * (1 - Math.exp(-dt * 9));
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), top = ctl.sprint ? DRONE.boost : DRONE.speed, mx = ctl.mx || 0, my = ctl.my || 0;
    const want = _c.set(sn * my - cs * mx, (ctl.up ? 1 : 0) - (ctl.down ? 1 : 0), cs * my + sn * mx).clampLength(0, 1).multiplyScalar(top); want.y *= .8;
    this.boost += ((ctl.sprint && want.lengthSq() > 9 ? 1 : 0) - this.boost) * (1 - Math.exp(-dt * 5));
    this.vel.lerp(want, 1 - Math.exp(-dt * DRONE.agility));
    const P = this.G.player.pos, R = this.range; this.slide(dt, (p) => p.y <= P.y + DRONE.climb && (p.distanceTo(P) <= R || p.distanceTo(P) < this.pos.distanceTo(P)));
    const side = -(this.vel.x * cs - this.vel.z * sn), ahead = this.vel.x * sn + this.vel.z * cs; this.tilt(dt, side, ahead);
  }
  tilt(dt, side, ahead) { const k = 1 - Math.exp(-dt * 7); this.bank += (clamp(side * .024, -.42, .42) - this.bank) * k; this.lean += (clamp(ahead * .022, -.4, .4) - this.lean) * k; }

  // 熱顯像：飛行時把敵人的身體調亮（只改顏色，不重編著色器），切回主角就還原
  heatSight() {
    const kit = this.G.kit; if (!kit?.material) return; this.warm ||= new Map();
    if (this.active) for (const e of this.G.enemies) { const l = e.T?.look; if (l && !this.warm.has(l)) { const m = kit.material(l).body; this.warm.set(l, [m, m.emissive.clone()]); m.emissive.setRGB(2.6, .82, .12); } }
    else if (this.warm.size) { for (const [m, c] of this.warm.values()) m.emissive.copy(c); this.warm.clear(); }
  }
  // 掩護：停在主角右前上方（畫面裡看得到），有敵人就轉過去點射。只打已經開戰的，不會破壞潛入
  guard(dt) {
    const G = this.G, P = G.player, E = DRONE.escort, S = G.solid, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), top = S.ceilAt ? S.ceilAt(P.pos.x, P.pos.z, P.pos.y + 1.6) : 1e9;
    const goal = _c.set(P.pos.x - cs * 2.5 + sn * 4, Math.min(P.pos.y + 2.55 + Math.sin(this.t * 1.3) * .08, top - .5), P.pos.z + sn * 2.5 + cs * 4), far = this.pos.distanceTo(goal);
    this.stuck = far > 5 && this.vel.length() < 1.5 || far > 22 ? this.stuck + dt : 0;
    if (this.stuck > 1.2) { this.stuck = 0; const p = _b.set(P.pos.x, Math.min(P.pos.y + 2.2, top - .5), P.pos.z); if (!S.pushOut(p.clone(), .3, p.y - .2, p.y + .2, 0)) { this.pos.copy(p); this.vel.set(0, 0, 0); } }
    this.vel.lerp(_a.copy(goal).sub(this.pos).multiplyScalar(3.4).clampLength(0, 15), 1 - Math.exp(-dt * 6)); this.slide(dt);
    this.scanT -= dt;
    if (this.scanT <= 0 || this.target?.dead) {
      this.scanT = .22; let best = null, bs = 1e9;
      for (const e of G.enemies) { if (e.dead || e.state !== 'combat') continue; const p = this.aimAt(e, _b), d = p.distanceTo(this.pos); if (d > E.range) continue; const s = d - (e === this.target ? 6 : 0) - (e.sees ? 8 : 0); if (s < bs && S.sees(this.pos, p)) { bs = s; best = e; } }
      this.target = best;
    }
    let yaw = P.yaw, pitch = 0;
    if (this.target) { const p = this.aimAt(this.target, _b).sub(this.pos); yaw = Math.atan2(p.x, p.z); pitch = Math.atan2(p.y, Math.hypot(p.x, p.z)); }
    const dy = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)); this.yaw += dy * (1 - Math.exp(-dt * 9)); this.pitch += (pitch - this.pitch) * (1 - Math.exp(-dt * 9)); this.tilt(dt, -(this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw)), this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw));
    this.restT -= dt; if (!this.target || Math.abs(dy) > .14 || this.restT > 0) return;
    if (this.burst <= 0) this.burst = E.burst;
    const from = this.muzzle(), d = this.aimAt(this.target, V()).sub(from).normalize(); d.x += rr(-1, 1) * E.spread; d.y += rr(-1, 1) * E.spread; d.z += rr(-1, 1) * E.spread;
    this.burst--; this.restT = this.burst > 0 ? E.rof : E.rest; this.battery -= .06; this.kick = 1; this.G.onScoutShot?.({ from, dir: d.normalize(), range: E.range + 10, dmg: E.dmg, head: E.head, limb: 10, escort: true });
  }
  aimAt(e, out) { if (e.s) return e.s.chestPos(out); return out.copy(e.aim || e.pos); }
  muzzle() { this.side ^= 1; return V(this.side ? .125 : -.125, -.075, .48).applyEuler(this.root.rotation).add(this.pos); }

  // 左鍵：鏡頭中央的射線，左右管輪流
  fire(camera) {
    const g = DRONE.gun; if (!this.active || this.bootT > .15 || this.fireCd > 1e-6 || this.hot || this.battery < .1) return null;
    this.heat = Math.min(1, this.heat + g.heat); this.coolT = g.wait; if (this.heat >= 1) { this.hot = true; this.G.audio?.dry?.(); }
    this.fireCd = g.rof; this.battery -= .03; this.exposed = 6; this.side ^= 1; this.kick = 1; this.guns?.kick(this.side);
    const s = this.side ? .2 : -.2, right = _a.setFromMatrixColumn(camera.matrixWorld, 0), up = _b.setFromMatrixColumn(camera.matrixWorld, 1), dir = camera.getWorldDirection(V()), k = .0025 + this.heat * .006;
    return { from: camera.position.clone(), muzzle: camera.position.clone().addScaledVector(right, s).addScaledVector(up, -.15).addScaledVector(dir, .55), dir: dir.addScaledVector(right, rr(-k, k)).addScaledVector(up, rr(-k, k)).normalize(), range: g.range, dmg: g.dmg, head: g.head, limb: g.limb };
  }
  // 右鍵按住：把視野中間的敵人一個個鎖上；放開：每個鎖定一發。沒鎖到就直射一發
  aim(dt, camera, held) {
    const M = DRONE.missile, G = this.G; if (!this.active || this.bootT > 0) return;
    this.locks = this.locks.filter((e) => !e.dead);
    if (held && this.missiles - this.queue.length > 0) {
      this.aiming = true; this.lockT -= dt; if (this.lockT > 0) return;
      const free = this.missiles - this.queue.length - this.locks.length; if (free <= 0) return;
      const d = camera.getWorldDirection(_a); let best = null, bs = 1e9;
      for (const e of G.enemies) {
        if (e.dead) continue; const have = this.locks.filter((o) => o === e).length, hp = e.hp || 100; if (have >= Math.max(1, Math.min(M.max, Math.ceil(hp * (e.T?.armor ? 1 / e.T.armor : 1) / (M.dmg * 1.2))))) continue;
        const p = this.aimAt(e, _b), L = p.sub(camera.position).length(), a = Math.acos(clamp(p.dot(d) / (L || 1), -1, 1)); if (L > M.range || a > M.cone) continue;
        const s = a + have * .5 + L * .002; if (s < bs && G.solid.sees(camera.position, this.aimAt(e, _c))) { bs = s; best = e; }
      }
      if (best) { this.locks.push(best); this.lockT = M.lockGap; G.audio?.hitmark?.('hit'); }
      return;
    }
    if (!this.aiming) return; this.aiming = false; this.lockT = 0;
    const list = this.locks.length ? this.locks.splice(0) : this.missiles > this.queue.length ? [null] : [];
    for (const e of list) this.queue.push({ e, dir: camera.getWorldDirection(V()) });
  }
  // 飛彈：先彈出、點火加速、追著目標轉彎
  fly(dt) {
    const M = DRONE.missile, G = this.G; this.queueT -= dt;
    if (this.queue.length && this.queueT <= 0 && this.flying && this.missiles > 0) {
      const { e, dir } = this.queue.shift(); this.queueT = .09; this.missiles--; this.exposed = 6; this.side ^= 1; const sd = this.side ? 1 : -1, right = V(-dir.z, 0, dir.x).normalize();
      const m = new THREE.Mesh(Scout.shell ||= new THREE.CapsuleGeometry(.022, .15, 3, 8).rotateX(Math.PI / 2), Scout.shellM ||= new THREE.MeshStandardMaterial({ color: 0xb8bcb8, roughness: .4, metalness: .5 })); G.scene?.add(m);
      this.shots.push({ m, p: this.pos.clone().addScaledVector(right, sd * .3), v: dir.clone().multiplyScalar(M.v0).addScaledVector(right, sd * rr(3, 6)).add(V(0, rr(1.5, 4), 0)), dir, e, t: 0, s: M.v0 }); G.audio?.throw?.(); G.shake?.(.12);
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt; s.s = Math.min(M.v1, s.s + dt * 95);
      if (s.t > .1) { const to = s.e && !s.e.dead ? this.aimAt(s.e, _a).sub(s.p).normalize() : _a.copy(s.dir); s.v.normalize().lerp(to, 1 - Math.exp(-dt * M.turn * (1 + s.t * 3))).normalize().multiplyScalar(s.s); }
      const L = s.v.length() * dt, d = _b.copy(s.v).normalize(), hit = G.solid.ray(s.p, d, L + .05); let boom = !!hit || s.t > M.life, at = hit ? s.p.clone().addScaledVector(d, Math.max(0, hit.t - .12)) : null, direct = null;
      for (const e of G.enemies) { if (e.dead) continue; if (e.tall) { const h = e.hitTest(s.p, d, L); if (h) { boom = true; direct = e; at = s.p.clone().addScaledVector(d, h.t); break; } continue; } const c = this.aimAt(e, _c).sub(s.p), u = clamp(c.dot(d), 0, L); if ((!hit || u < hit.t) && c.addScaledVector(d, -u).lengthSq() < .5) { boom = true; direct = e; at = s.p.clone().addScaledVector(d, u); break; } }
      if (boom) { this.burstAt(at || s.p.clone(), direct, d.clone()); s.m.removeFromParent(); this.shots.splice(i, 1); continue; }
      s.p.addScaledVector(d, L); s.m.position.copy(s.p); s.m.quaternion.setFromUnitVectors(_a.set(0, 0, 1), d);
      G.fx?.smoke?.add({ p: s.p.clone(), v: V(rr(-.2, .2), rr(0, .3), rr(-.2, .2)), t: 0, life: rr(.5, 1), s0: .05, s1: rr(.22, .4), a: .34, c: new THREE.Color(.62, .6, .57), rot: rr(0, 6), drag: 2, rise: .1 });
      G.fx?.glow?.add({ p: s.p.clone().addScaledVector(d, -.12), v: V(), t: 0, life: .06, s0: .16, s1: .05, a: 1, c: new THREE.Color(5, 2.6, .8), rot: 0, spin: 0, rise: 0 });
    }
  }
  burstAt(p, direct, d) {
    const G = this.G, live = G.enemies.filter((e) => !e.dead).map((e) => [e, e.hp]);
    if (direct) { if (direct.shield) direct.shieldHit?.(150, d, this.pos); direct.damage(DRONE.missile.dmg / (direct.T?.armor || 1) * (direct.T?.armor ? .8 : 1), d.setY(Math.max(.2, d.y)), 'blast', this.pos); }
    if (G.destruct) G.destruct.explode(p, DRONE.missile.size); else { G.fx?.explode(p, DRONE.missile.size); G.splash?.(p, 2.8, 70); }
    G.onScoutBlast?.(live.filter(([e]) => e.dead).length, live.filter(([e, h]) => e.dead || e.hp < h).length);
  }
  hitTest(o, d, maxT) {
    if (!this.flying) return -1;
    const to = this.pos.clone().sub(o), b = to.dot(d), disc = b * b - to.lengthSq() + .43 * .43; if (disc < 0) return -1;
    const t = Math.max(0, b - Math.sqrt(disc)); return b + Math.sqrt(disc) >= 0 && t <= maxT ? t : -1;
  }
  damage(dmg) {
    if (!this.flying || !(dmg > 0)) return false;
    dmg *= this.tough ?? 1; this.hp = Math.max(0, this.hp - dmg); if (this.hp > 0) { this.hurtT = .5; this.G.shake?.(this.active ? .3 : 0); return false; }
    const was = this.active; this.crashVel.copy(this.vel); this.return(`無人機遭擊落　整備 ${this.repair || DRONE.repair} 秒`); this.cooldown = this.repair || DRONE.repair; this.destroyed = true; this.battery = 0; this.crashT = 3; this.root.visible = true;
    if (was) this.G.onScoutLost?.(); return true;
  }
  fall(dt) {
    if (this.crashT <= 0) return; const G = this.G; this.crashT -= dt; this.crashVel.y -= 9.8 * dt;
    const move = this.crashVel.clone().multiplyScalar(dt), L = move.length(), hit = L > 0 && G.solid.ray(this.pos, move.clone().normalize(), L + .2);
    if (!hit) this.pos.add(move); this.root.position.copy(this.pos); this.root.rotation.x += dt * 4; this.root.rotation.z += dt * 3; G.fx?.puff(this.pos, [.18, .2, .21], .25);
    if (hit || this.pos.y < G.solid.floorAt(this.pos.x, this.pos.z, this.pos.y + .2) + .25 || this.crashT <= 0) { G.fx?.explode(this.pos.clone(), .35); G.audio?.explosion?.(this.pos, .25); this.crashT = 0; this.root.visible = false; }
  }
  // 鏡頭：側飛時傾斜、加速時視野拉開、開砲微震
  camera(camera, dt = 0) {
    this.root.visible = false; const k = this.kick, n = this.hurtT > 0 ? .012 * this.hurtT : 0;
    camera.position.copy(this.pos); camera.position.x += Math.sin(this.yaw) * .28; camera.position.z += Math.cos(this.yaw) * .28; camera.position.y += .02 + Math.sin(this.t * 2.1) * .012;
    camera.rotation.set(this.pitch + k * .0022 * Math.sin(this.t * 170) + rr(-n, n), this.yaw + Math.PI + k * .0016 * Math.cos(this.t * 143) + rr(-n, n), this.bank * -.42 + rr(-n, n), 'YXZ');
    const boot = clamp(this.bootT / .55, 0, 1), fov = 74 + this.boost * 11 + boot * boot * 26 - (this.aiming ? 6 : 0); camera.fov = dt ? THREE.MathUtils.lerp(camera.fov, fov, 1 - Math.exp(-dt * 14)) : fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  draw(hud, W, H) { drawDroneHUD(hud, W, H, this.G, this); }
}
