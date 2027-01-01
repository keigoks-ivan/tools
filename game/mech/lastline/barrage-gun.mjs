// 第五章後半：坐上岸砲，三門一起開，轟敵方艦隊；旗艦「鐵幕」出現後把它的砲塔一座一座打掉。
import * as THREE from 'three';
import { Ship, SHIPS } from './fleet.mjs';
import { X0, SEA, GUN, GUNS, FORT, LINE, LANES, SHIP, FLAG, LEGS, FLAGSHIP, wrap, clampAim, lead } from './barrage-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep, rr = (a, b) => a + Math.random() * (b - a), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _a = V(), _b = V(), _c = V(), UP = V(0, 1, 0);
const LEVEL = { destroyer: 9, cruiser: 11, battleship: 16 };

export class GunSeat {
  constructor(ctx) { Object.assign(this, ctx); this.ships = []; this.shots = []; this.on = false; this.reset(); }
  reset() {
    for (const s of this.ships) s.root.removeFromParent(); for (const g of this.set.guns) { if (g.dead) this.mend(g); g.M.lamp.color.setRGB(3, .5, .12); g.box.top = FORT.y + 11.4; }
    Object.assign(this, { on: false, k: 0, cd: 0, shake: 0, mode: '', queue: [], turn: 1, done: false, sunk: 0, total: 0, flag: null, trigger: false, from: null, camFrom: null, aimAt: V(X0 + 700, 10, FORT.z), lock: null, streak: 0, t: 0 }); this.ships = []; this.shots.length = 0;
  }
  mend(g) { g.dead = false; for (const k of ['paint', 'steel', 'mark']) g.M[k].color.multiplyScalar(1 / .16); g.slide.position.z = 0; g.slide.rotation.y = 0; g.aim(GUN.yaw, .04); }
  get gun() { return this.set.guns[1]; }
  mount(quick = false) {
    const C = this.C(), p = this.player; if (this.on) return; this.on = true; this.k = quick ? 1 : 0; this.from = p.pos.clone(); this.camFrom = quick ? null : 1; p.flying = false; p.vel.set(0, 0, 0); p.dashT = 0; p.yaw = GUN.yaw; p.pitch = -.04; this.cd = .9;
    for (const g of this.set.guns) { g.M.lamp.color.setRGB(.2, 2.4, .5); g.box.top = -1e4; }
    if (!quick) { C.audio.land?.(1.2); C.audio.servo?.(1); C.audio.ui('confirm'); C.cockpit.kick('land', 1); }
  }
  // ---------------------------------------------------------------- 艦隊
  add(kind, u, z, dir) { const s = new Ship(this.set.root, this.set.mat, kind); s.u = u; s.dir = dir; s.z = z; s.root.rotation.y = dir < 0 ? 0 : Math.PI; s.v = SHIP.sail * dir; s.rest = rr(...SHIP.rest) + this.ships.length * 1.2; s.charge = 0; s.wake = 0; s.root.position.set(u, SEA, z); this.ships.push(s); return s; }
  // 有人爬上砲台：先跳下來打，外海補兩艘船繼續轟
  leave() {
    if (this.on) this.player.flightAltitude = this.player.pos.y; this.on = this.fresh = false; this.done = false; this.mode = 'far'; this.lock = null; for (const g of this.set.guns) { g.M.lamp.color.setRGB(3, .5, .12); g.box.top = FORT.y + 11.4; }
    this.add('cruiser', 720, FORT.z + 150, -1); this.add('destroyer', 610, FORT.z - 190, 1);
  }
  begin(leg) {
    const flag = leg === FLAGSHIP; this.mount(flag && !this.on && !this.fresh ? true : this.fresh); this.fresh = false; this.mode = flag ? 'flag' : 'fleet'; this.done = false;
    if (leg === 3) { this.queue = LEGS[3].reserve.slice(); this.sunk = 0; this.total = this.queue.length; for (const s of this.ships) if (s.kind === 'battleship') s.away = 1; else { this.total++; s.hp = s.S.hits; } }
    else { for (const s of this.ships) if (!s.dead) s.root.removeFromParent(); this.ships = this.ships.filter((s) => s.dead); const s = this.flag = this.add('battleship', FLAG.u + 240, FLAG.z - 420, -1); s.v = 0; s.root.rotation.y = Math.PI * .92; s.parts = s.guns.map(() => FLAG.turret); s.hull = FLAG.hull; s.rest = 3; s.enter = 0; s.which = 0; }
  }
  // 還沒搶到砲之前，艦隊就在外面走；旗艦看苗頭不對會先退到外海
  far(leg) { this.mode = 'far'; const near = leg > 1 ? 1 : 0; for (const [kind, u, z, d] of LINE) this.add(kind, u, near ? FORT.z + (z + 20) * .62 : z, d); }
  next() { const kind = this.queue.shift(); if (!kind) return; const [u, dir] = LANES[this.queue.length % LANES.length]; this.add(kind, u, FORT.z - dir * 430, dir); }
  boom(p, size, loud = size) { this.fx.explosion(p.clone(), size); this.audio.explosion(p.clone(), Math.min(2.4, loud)); }
  splash(u, z, k = 1) { const s = this.set.splash; for (let i = 0; i < 22 * Math.min(1.5, k); i++) s.emit(u + rr(-4, 4) * k, SEA + 1, z + rr(-4, 4) * k, rr(-7, 7) * k, rr(20, 58) * k ** .6, rr(-7, 7) * k, rr(7, 13) * k, rr(1.5, 2.7)); }
  sail(dt) {
    const T = this.t, C = this.C(), foe = this.ships.filter((s) => !s.dead), busy = foe.filter((s) => s.charge > 0).length;
    for (const s of this.ships) {
      const big = s === this.flag; s.tick(dt, T); if (big) this.flagMove(s, dt); else if (s.away) { s.u += dt * 34 * Math.min(1, s.away += dt * .2) * .5; s.z += s.v * dt; if (s.u > 1500) s.root.visible = false; } else if (!s.dead) { s.z += s.v * dt; const off = s.z - FORT.z; if (Math.abs(off) > SHIP.turn && Math.sign(off) === Math.sign(s.v) && !s.swing) s.swing = 1; if (s.swing) { const to = -s.dir * SHIP.sail; s.v = damp(s.v, to, .5, dt); const want = to < 0 ? 0 : Math.PI, y = s.root.rotation.y; s.root.rotation.y = y + clamp(want - y, -dt * .3, dt * .3); if (Math.abs(s.root.rotation.y - want) < .01 && Math.abs(s.v - to) < 1) { s.swing = 0; s.dir = Math.sign(to); } } } else s.z += s.v * dt * Math.exp(-s.sink * .5);
      s.root.position.set(s.u, SEA + Math.sin(T * .6 + s.u) * .25, s.z);
      if (s.dead) { s.boomT = (s.boomT ?? 0) - dt; if (s.boomT < 0 && s.sink < 11) { s.boomT = rr(.5, 1.3); const q = s.root.localToWorld(V(rr(-.4, .4) * s.S.W, rr(4, 18), rr(-.42, .42) * s.S.L)); this.boom(q, rr(1.8, 3.4), .9); } if (s.sink < 15 && Math.random() < dt * 14) this.set.splash.emit(s.u + rr(-12, 12), SEA + 1, s.z + rr(-.4, .4) * s.S.L, rr(-3, 3), rr(6, 16), rr(-3, 3), rr(8, 16), rr(1.5, 3)); if (s.sink > 2 && Math.random() < dt * 10) this.fx.trail(s.root.localToWorld(V(rr(-6, 6), 14, rr(-20, 20)))); continue; }
      // 船頭、船身的浪
      s.wake += dt * Math.abs(s.v) * 1.1; while (s.wake > 1) { s.wake--; const d = Math.random() < .5 ? -1 : 1, bow = Math.random() < .6, q = s.root.localToWorld(V(d * (bow ? 3 : s.S.W * .5), 1, bow ? -s.S.L * .46 : rr(-.2, .5) * s.S.L)); this.set.splash.emit(q.x - X0, SEA + 1, q.z, rr(-4, 4), rr(3, 9), rr(-4, 4), rr(3, 6), rr(.8, 1.6)); }
      if (this.mode === 'fleet' && !s.away && !this.done && !this.film() && !C.dead) {
        s.aim(this.gun.pivot, dt); if (s.charge > 0) { s.charge += dt; if (s.charge >= SHIP.charge) { s.charge = 0; s.rest = rr(...SHIP.rest); this.volley(s, SHIP.dmg, s.S.guns.length > 2 ? 3 : 2); } }
        else if ((s.rest -= dt) <= 0 && busy < 2 && this.k >= 1) { s.charge = .01; this.audio.alert('lock'); }
      } else s.charge = 0;
      this.glow(s);
    }
    this.ships = this.ships.filter((s) => !(s.dead && s.sink > 20 && s !== this.flag && (s.root.removeFromParent(), true)));
  }
  // 要開砲的那艘：砲塔越來越亮
  glow(s) { if (!this.lampM) { this.lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 1.3, .3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, map: disc() }); } const k = s === this.flag ? s.charge / FLAG.charge : s.charge / SHIP.charge; s.halos ??= s.guns.map((q) => { const m = new THREE.Sprite(this.lampM); m.position.set(0, 5, -9); q.g.add(m); m.userData.noAO = true; return m; }); s.halos.forEach((m, i) => { const on = k > 0 && s.guns[i].g.visible && (s !== this.flag || s.which === i); m.visible = on; if (on) m.scale.setScalar((5 + 17 * k) * (1 + .16 * Math.sin(this.t * (10 + 26 * k)))); }); }
  volley(s, dmg, n, only = -1) {
    const to = this.hero.bones.torso.getWorldPosition(V()); for (let i = 0; i < n; i++) { const g = only >= 0 ? only : i % s.guns.length; this.C().events.push({ t: i * .14, fn: () => { if (s.dead || !s.guns[g].g.visible) return; const m = s.muzzle(g), d = _c.subVectors(to, m).normalize().clone(); s.guns[g].kick = 1; this.fx.muzzle(m, d, 'cannon'); this.boom(m, 1.7, .8); this.shots.push({ foe: true, a: m, b: to.clone().add(V(rr(-7, 7), rr(-3, 5), rr(-13, 13))), t: 0, T: SHIP.fly, dmg: dmg / n, up: 70, first: !i }); } }); }
  }
  // ---- 旗艦：進場、輪流用三座砲塔瞄你；砲塔打光之後船身就會爆
  flagMove(s, dt) {
    if (s.dead) return; const T = this.t, C = this.C(); s.enter += dt; const k = smooth(s.enter, 0, 9); s.u = lerp(FLAG.u + 240, FLAG.u, k) + Math.sin(T * .1) * 14; s.z = lerp(FLAG.z - 420, FLAG.z, k) + Math.sin(T * .16) * 70 * k; s.v = k < 1 ? 26 * (1 - k) + 4 : 5; s.root.rotation.y = Math.PI * (.92 + .08 * k) + Math.sin(T * .16 + 1.2) * .1; s.aim(this.gun.pivot, dt, .24);
    if (this.film() || this.done || C.dead || s.enter < 6) return; const live = s.parts.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0);
    if (s.charge > 0) { s.charge += dt; if (s.charge >= FLAG.charge) { s.charge = 0; s.rest = live.length < 2 ? 1 : 1.7; this.volley(s, FLAG.dmg, 3, s.which); } }
    else if ((s.rest -= dt) <= 0) { if (live.length) { s.which = live[Math.floor(Math.random() * live.length)]; s.charge = .01; this.audio.alert('lock'); this.audio.cannonCharge?.(FLAG.charge * .8); } else { s.rest = 3.4; for (let i = 0; i < 5; i++) C.events.push({ t: i * .2, fn: () => { if (s.dead || C.dead || this.done || this.film()) return; const p = s.root.localToWorld(V(-14, 24, -60 + i * 28)), to = this.hero.bones.torso.getWorldPosition(V()).add(V(rr(-6, 6), rr(-3, 5), rr(-11, 11))); this.fx.muzzle(p, V(-1, .2, 0), 'cannon'); this.audio.explosion(p, .7); this.shots.push({ foe: true, a: p, b: to, t: 0, T: SHIP.fly, dmg: 330, up: 60 }); } }); } }
  }
  // ---------------------------------------------------------------- 瞄準與開砲
  pilot(inp) { this.trigger = !!inp.fire; return Object.assign({}, inp, { lookX: inp.lookX * .5, lookY: inp.lookY * .5, mx: 0, my: 0, fire: false, lockHold: false, lockRelease: false, qb: false, boost: false, jump: false, hover: false, flight: false, descend: false, cannon: false, od: false, view: false }); }
  view(out) { const p = this.player; return out.set(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch)); }
  eyeAt(out) { const y = this.player.yaw; return out.copy(this.gun.pivot).add(_c.set(-Math.sin(y) * 50, 21, -Math.cos(y) * 50)); }
  points(s) {   // 這艘船上打得到的點：[世界座標, 種類, 第幾座砲塔]
    const out = []; if (s === this.flag) { s.guns.forEach((q, i) => { if (s.parts[i] > 0) out.push([q.g.getWorldPosition(V()).add(V(0, 6, 0)), 'turret', i]); }); if (!out.length) out.push([s.root.localToWorld(V(0, 30, -20)), 'hull', 0], [s.root.localToWorld(V(0, 24, 40)), 'hull', 0]); return out; }
    out.push([s.root.localToWorld(V(0, LEVEL[s.kind] + 8, -10)), 'hull', 0], [s.root.localToWorld(V(0, LEVEL[s.kind] + 4, 34)), 'hull', 0]); if (s.charge > 0) s.guns.forEach((q, i) => out.push([q.g.getWorldPosition(V()).add(V(0, 3, 0)), 'mag', i])); return out;
  }
  aim() {
    const o = this.eyeAt(V()), d = this.view(V()); let best = null, bs = GUN.assist; for (const s of this.ships) if (!s.dead && !s.away) for (const [p, kind, i] of this.points(s)) { const q = _a.subVectors(p, o), g = Math.acos(clamp(q.dot(d) / q.length(), -1, 1)) * (kind === 'mag' ? .55 : 1); if (g < bs) { bs = g; best = { s, p, kind, i }; } }
    this.lock = best; if (best) { const L = lead(this.gun.pivot, best.p, best.s.v); this.aimAt.set(best.p.x, best.p.y, L.z); return; }
    const t = d.y < -.01 ? Math.min(1500, (o.y - SEA) / -d.y) : 1500; this.aimAt.copy(o).addScaledVector(d, t);
  }
  shoot() {
    this.cd = GUN.reload; this.shake = 1; const C = this.C(), L = this.lock; C.stats.shots++; C.cockpit.kick('fire', 2); this.audio.cannon(this.gun.pivot.clone()); this.audio.cannonFire?.(.5);
    this.set.guns.forEach((g, i) => { if (!g.dead) C.events.push({ t: i === 1 ? 0 : .07 + i * .03, fn: () => { const a = g.mouth(V()), b = this.aimAt.clone().add(V(rr(-2, 2), rr(-2, 2), (i - 1) * GUN.spread * (L?.kind === 'hull' ? 1 : .55))), d = b.clone().sub(a), T = d.length() / GUN.speed; d.normalize(); g.fire(); this.fx.muzzle(a, d, 'cannon'); this.audio.explosion(a, 1.5); this.sparks(a, .9); for (let q = 0; q < 5; q++) this.fx.dust(_a.set(g.pivot.x + 14, FORT.y + 1, g.pivot.z - 12 + q * 6), 2.4); this.shots.push({ a, b, t: 0, T, up: 9, i, aim: L && { s: L.s, kind: L.kind, i: L.i } }); } }); });
  }
  fly(dt) {
    for (let i = this.shots.length - 1; i >= 0; i--) { const S = this.shots[i]; S.t += dt; if (S.t < S.T) continue; this.shots.splice(i, 1); S.foe ? this.land(S) : this.hit(S); }
  }
  // 遠處看得到的火光：不留煙，才看得清楚船
  sparks(p, k) { const o = this.set.flames; for (let i = 0; i < 9; i++) o.emit(p.x - X0 + rr(-3, 3) * k, p.y + rr(-2, 3) * k, p.z + rr(-4, 4) * k, rr(-6, 6) * k, rr(4, 22) * k ** .5, rr(-10, 10) * k, rr(5, 10) * k, rr(.45, 1), 1.7); }
  spot(S, k, out = V()) { out.lerpVectors(S.a, S.b, k); out.y += Math.sin(Math.PI * k) * S.up; return out; }
  land(S) {   // 敵方砲彈落在砲台上
    const C = this.C(), p = S.b; this.boom(p.clone().add(V(8, 0, 0)), 1.7, 1.8); for (let i = 0; i < 14; i++) this.set.dirt.emit(p.x - X0 + rr(-6, 6), FORT.y + 1, p.z + rr(-6, 6), rr(-10, 10), rr(12, 30), rr(-10, 10), rr(4, 8), rr(1, 1.8)); this.shake = Math.max(this.shake, .8); C.cockpit.kick('hit', 1, 0); if (!this.film()) C.hurt(S.dmg, p.clone().add(V(20, 6, 0)), 'shell');
  }
  hit(S) {
    const C = this.C(), p = S.b; let ship = null; for (const s of this.ships) { if (s.dead) continue; const q = s.root.worldToLocal(_a.copy(p)); if (Math.abs(q.x) < s.S.W / 2 + 8 && Math.abs(q.z) < s.S.L / 2 + 2 && q.y < s.S.deck + 46) { ship = s; break; } }
    if (!ship) { this.splash(p.x - X0, p.z, 1.5); this.audio.explosion(p, .7); return; }
    C.stats.hits++; ship.rock = 1; const mag = S.aim?.s === ship && S.aim.kind === 'mag' && ship.charge > 0 && S.i === 1; this.boom(p, mag ? 6 : 2.7, 1.7); this.sparks(p, mag ? 3 : 1.4); this.splash(p.x - X0 - 14, p.z, .8);
    if (ship === this.flag) return this.flagHit(ship, S, p);
    if (mag) { C.note('打爆彈藥庫', 'am'); C.slowmo = Math.max(C.slowmo, .5); this.sinkShip(ship, true); return; }
    if (--ship.hp <= 0) this.sinkShip(ship); else if (S.i === 1) C.note(`${ship.S.name}　剩 ${ship.hp}`, 'am');
  }
  sinkShip(s, big) {
    const C = this.C(); s.dead = true; s.sink = 0; s.charge = 0; this.sunk++; C.kills = (C.kills || 0) + 1; C.stats.kills++; this.shake = Math.max(this.shake, big ? .9 : .5); C.hitstop = Math.max(C.hitstop || 0, .06); this.flash(big ? 1.6 : .9); C.note(`擊沉　${this.sunk}／${this.total}`, 'am'); for (const m of s.halos || []) m.visible = false;
    for (let i = 0; i < 9; i++) C.events.push({ t: i * .09, fn: () => { const q = s.root.localToWorld(V(rr(-6, 6), rr(6, 30), (i - 4) * s.S.L * .1)); if (i % 3 === 0) this.boom(q, rr(3.4, big ? 7.5 : 5), 1.8); this.sparks(q, 2.4); this.splash(q.x - X0, q.z, 1.3); } });
    C.events.push({ t: 2.6, fn: () => this.next() });
  }
  flagHit(s, S, p) {
    const C = this.C(); if (S.aim?.kind === 'turret') { const i = S.aim.i; if (s.parts[i] <= 0) return; s.parts[i]--; const at = s.guns[i].g.getWorldPosition(V()); if (s.charge > 0 && s.which === i && S.i === 1) { s.charge = 0; s.rest = 2.4; C.note('打斷了', 'cy'); } if (s.parts[i] > 0) return; s.guns[i].g.visible = false; s.charge = 0; s.rest = 2; this.flash(1.2); C.slowmo = Math.max(C.slowmo, .3); this.sparks(at, 4); for (let q = 0; q < 5; q++) C.events.push({ t: q * .13, fn: () => this.boom(at.clone().add(V(rr(-12, 12), rr(0, 26), rr(-12, 12))), rr(2.4, 4.6), 2) }); this.fx.smokeColumn?.(at, 60); const n = s.parts.filter((h) => h > 0).length; C.note(n ? `砲塔剩 ${n} 座` : '船身露出來了', 'am'); return; }
    if (S.aim?.kind === 'hull' && s.parts.every((h) => h <= 0)) { s.hull -= 1 / 3; this.flash(.5); if (s.hull <= 0.001 && !this.done) { this.done = true; this.shots.length = 0; } }
  }
  get life() { const s = this.flag; return s ? (s.parts.reduce((a, b) => a + Math.max(0, b), 0) + Math.max(0, s.hull)) / (FLAG.turret * 3 + FLAG.hull) : 0; }
  // ---------------------------------------------------------------- 每一幀
  tick(dt) {
    this.t += dt; this.shake *= Math.exp(-4.6 * dt); this.sail(dt); this.fly(dt); for (const g of this.set.guns) g.update(dt); if (!this.on) return; const p = this.player, C = this.C(); this.k = Math.min(1, this.k + dt / .8); this.cd -= dt;
    if (!this.film()) { const a = clampAim(p.yaw, p.pitch); p.yaw = a.yaw; p.pitch = a.pitch; }
    const [gu, gz] = GUNS[1]; _b.set(X0 + gu - GUN.seat, FORT.y + .3, gz); if (this.from && this.k < 1) { p.pos.lerpVectors(this.from, _b, smooth(this.k, 0, 1)); p.pos.y += Math.sin(Math.PI * this.k) * 9; } else if (!this.film()) p.pos.copy(_b); p.vel.set(0, 0, 0); p.grounded = this.k > .95; p.flying = false; p.flightAltitude = p.pos.y; p.en = 100;
    this.aim(); this.set.guns.forEach((g) => { if (g.dead) return; const v = _b.subVectors(this.aimAt, g.pivot), y = Math.atan2(v.x, v.z), q = Math.atan2(v.y, Math.hypot(v.x, v.z)) + .03, m = 1 - Math.exp(-9 * dt); g.aim(g.yaw + wrap(y - g.yaw) * m, g.pitch + (q - g.pitch) * m); });
    if (this.trigger && this.cd <= 0 && this.k >= 1 && !this.film() && !C.dead && !this.done) this.shoot();
    if (this.mode === 'fleet' && this.sunk >= this.total && !this.done) this.done = true;
  }
  eye(dt, cam) {
    const o = this.eyeAt(V()), d = this.view(V()); if (this.k < 1 && this.camFrom) { if (this.camFrom === 1) this.camFrom = cam.position.clone(); o.lerpVectors(this.camFrom, o, smooth(this.k, 0, 1)); } const q = this.t * 60, s = this.shake; o.addScaledVector(d, -s * 2); cam.position.copy(o); cam.position.x += Math.sin(q * 1.7) * .4 * s; cam.position.y += Math.sin(q * 2.3 + 1) * .4 * s; cam.up.copy(UP); cam.lookAt(_a.copy(cam.position).addScaledVector(d, 100)); cam.rotateZ(Math.sin(q * 1.9) * .006 * s); const fov = lerp(70, 39, smooth(this.k, 0, 1)) + s * 2.4; if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
let D = null; function disc() { if (D) return D; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return D = new THREE.CanvasTexture(c); }
export { SHIPS };
