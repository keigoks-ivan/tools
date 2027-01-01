// 封鎖線的重火力：主力戰車與武裝直升機。模型跟主線同一套（vehicles.js），行為是步行關專用：
//   戰車＝紅線瞄準 → 主砲（掩體會被打爛），車尾引擎最脆弱；直升機＝機砲掃射、火箭齊射。
//   對外長得跟 ai.js 的敵人一樣（pos、aim、hitTest、damage、update、dispose），無人機鎖得到、血條也直接能用。
import * as THREE from 'three';
import { armorKit } from '../vehicles.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), UP = V(0, 1, 0), ONE = V(1, 1, 1);
const _a = V(), _b = V(), _c = V(), _d = V(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const BURNT = [.36, .29, .25], HOT = [3.4, 1.5, .5];   // HOT＝無人機熱像儀裡的引擎熱
export const TANK = { hp: 1250, lock: 1.65, reload: 4.4, shell: .88, rear: 1.7, gun: .5, rifle: .16, turn: .95, mg: 7, sight: 75 };
export const HELI = { hp: 1500, gun: .62, rifle: .3, mg: 6, lock: 1.25, reload: 7.5, rocket: .72, fall: 2.7 };

// 射線打直立方盒（盒子可以繞 y 轉）。回傳距離或 -1
export function rayBox(o, d, c, yaw, [x0, x1, y0, y1, z0, z1], maxT) {
  const s = Math.sin(yaw), k = Math.cos(yaw), ox = o.x - c.x, oz = o.z - c.z;
  const O = [ox * k - oz * s, o.y - c.y, ox * s + oz * k], D = [d.x * k - d.z * s, d.y, d.x * s + d.z * k], lo = [x0, y0, z0], hi = [x1, y1, z1];
  let a = 0, b = maxT;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(D[i]) < 1e-7) { if (O[i] < lo[i] || O[i] > hi[i]) return -1; continue; }
    let u = (lo[i] - O[i]) / D[i], w = (hi[i] - O[i]) / D[i]; if (u > w) [u, w] = [w, u];
    a = Math.max(a, u); b = Math.min(b, w); if (a > b) return -1;
  }
  return a;
}

// 全部車輛共用一組網格：幾台都是同樣的繪製次數
export class ArmorFleet {
  constructor(scene, A) {
    const { tk, he, discTex, paint, Pool } = armorKit(A), glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    const disc = new THREE.MeshBasicMaterial({ map: discTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.root = new THREE.Group(); this.root.name = '封鎖線・重裝備'; scene.add(this.root); this.pools = {}; this.list = [];
    const add = (k, g, m, n, o) => { const p = this.pools[k] = new Pool(g, m, n, o); p.mesh.name = '重裝備・' + k; this.root.add(p.mesh); };
    add('hull', tk.hull, paint, 4, { color: true }); add('tur', tk.tur, paint, 4, { color: true }); add('bar', tk.bar, paint, 4, { color: true }); add('lit', tk.lit, glow, 4, { shadow: false, noAO: true });
    add('body', he.body, paint, 1, { color: true }); add('rot', he.rotor, paint, 1, { color: true }); add('tail', he.tail, paint, 1, { color: true }); add('hlit', he.lit, glow, 1, { shadow: false, noAO: true }); add('disc', he.disc, disc, 1, { shadow: false, noAO: true });
    // 地上的接觸陰影與車燈照亮的路面
    const soft = (fn) => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(64, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const k = (j * 64 + i) * 4, a = fn(i / 63 * 2 - 1, j / 127 * 2 - 1); im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = Math.round(255 * clamp(a, 0, 1)); } x.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); };
    const flat = (w, l) => new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), edge = (v, a) => 1 - THREE.MathUtils.smoothstep(Math.abs(v), a, 1);
    add('shade', flat(5.6, 10.4), new THREE.MeshBasicMaterial({ color: 0, map: soft((x, y) => .92 * edge(x, .5) * edge(y, .62)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 5, { shadow: false, noAO: true });
    add('beam', flat(9, 15), new THREE.MeshBasicMaterial({ color: new THREE.Color(.62, .55, .42), map: soft((x, y) => { const v = (1 - y) / 2, w = .22 + .7 * v; return .8 * Math.exp(-((x / w) ** 2) * 2.6) * Math.exp(-v * 2.6) * THREE.MathUtils.smoothstep(v, 0, .08) * edge(y, .7); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }), 4, { shadow: false, noAO: true });
    // 瞄準用的紅線（戰車、直升機各自一條）
    this.laserM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .32, .16), transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending });
    this.laserG = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  }
  laser() { const l = new THREE.Mesh(this.laserG, this.laserM); l.name = '重裝備・瞄準線'; l.visible = false; l.frustumCulled = false; l.userData.noAO = true; this.root.add(l); return l; }
  add(u) { this.list.push(u); return u; }
  clear() { for (const u of this.list) u.dispose(); this.list.length = 0; this.draw(); }
  draw() {
    for (const u of this.list) u.draw(this.pools);
    for (const p of Object.values(this.pools)) p.end();
  }
}

export class Heavy {
  constructor(G, fleet, id, hp) {
    this.G = G; this.fleet = fleet; this.key = id; this.hp = this.hp0 = hp; this.dead = false; this.id = G.nextId++; this.T = {};
    this.pos = V(); this.vel = V(); this.aim = V(); this.home = V(); this.lastSeen = V(); this.yaw = 0; this.pitch = 0; this.roll = 0; this.t = rr(0, 9);
    this.state = 'patrol'; this.aware = 0; this.sees = false; this.scoutSeen = false; this.burst = 0; this.burnT = 0; this.line = fleet.laser(); this.tgt = V(); this.mgT = 1.5; this.mgN = 0;
    this.resident = this; this.E = { id: id }; this.duty = { kind: 'armor' };   // 不隨章節段落撤走，也不跟步兵聊天
  }
  get alive() { return !this.dead; }
  alert(p, k = 1) { if (this.dead) return; if (p) this.lastSeen.copy(p); this.aware = Math.min(1, this.aware + k); if (this.aware >= 1) this.state = 'combat'; }
  beam(on, from, to, k = 1) { const l = this.line; l.visible = !!on; if (!on) return; const L = from.distanceTo(to); l.position.copy(from); l.quaternion.setFromUnitVectors(_a.set(0, 0, 1), _b.subVectors(to, from).divideScalar(L || 1)); l.scale.set(.018 + .02 * k, .018 + .02 * k, this.scoutSeen && this.G.scout.active ? Math.max(1, L - 4) : L); }
  // 機槍：打飛著的無人機優先，看得到主角也打
  mg(dt, from, dmg, eye) {
    const G = this.G; this.mgT -= dt; if (this.mgT > 0) return;
    const drone = this.scoutSeen ? G.scout.pos : null, at = drone || (this.sees ? eye : null); if (!at) { this.mgT = .3; return; }
    if (this.mgN <= 0) this.mgN = 7; const d = at.clone().addScaledVector((drone ? G.scout.vel : G.player.vel) || V(), .12).sub(from).normalize(), s = drone ? .05 : .045;
    d.x += rr(-s, s); d.y += rr(-s, s); d.z += rr(-s, s); d.normalize(); G.bolt(from, d, 62, dmg * (drone ? .5 : 1) * G.diff.dmg, this); G.fx.muzzle(from, d, [4, 1.4, .4]); G.audio.enemyShot(from, 'heavy');
    this.mgT = --this.mgN > 0 ? .085 : rr(1.1, 1.9);
  }
  // 燒：前半分鐘火大，之後剩煙
  burn(dt, p, k = 1) {
    this.burnT += dt; const G = this.G, near = G.playerEye.distanceTo(p) < 75, hot = this.burnT < 40; if (!near) return;
    if (Math.floor(this.burnT * 9) !== Math.floor((this.burnT - dt) * 9)) {
      const q = V(p.x + rr(-.9, .9) * k, p.y + rr(-.2, .5), p.z + rr(-.9, .9) * k);
      if (hot) { G.fx.smoke.add({ p: q.clone(), v: V(rr(-.3, .3), rr(1.4, 2.8), rr(-.3, .3)), t: 0, life: rr(.55, .95), s0: .5 * k, s1: rr(.9, 1.4) * k, a: .8, c: new THREE.Color(.13, .1, .09), rot: rr(0, 6), spin: rr(-1, 1), heat: true, drag: 1, rise: 2 }); if (Math.random() < .3) G.fx.flash(q, new THREE.Color(1, .42, .12), 60, 15, .3); }
      G.fx.smoke.add({ p: q.clone().add(_c.set(0, 1, 0)), v: V(rr(.2, .8), rr(1.8, 3.2), rr(-.3, .3)), t: 0, life: rr(2.4, 4), s0: .7 * k, s1: rr(2.4, 3.8) * k, a: hot ? .5 : .28, c: new THREE.Color(.05, .047, .045), rot: rr(0, 6), spin: rr(-.3, .3), drag: .5, rise: .9 });
    }
  }
  wound(dmg, from) { this.hp -= dmg; this.barT = 2.6; this.alert(from, 1); return this.hp <= 0; }
  dispose() { this.line.removeFromParent(); this.G.audio.vehicleStop?.(this.key); if (this.box) this.box.dead = true; }
}

export class Tank extends Heavy {
  constructor(G, fleet, key, { x, z, yaw = 0, dead = false }) {
    super(G, fleet, key, TANK.hp); this.type = 'tank'; this.tall = 2.7; this.pos.set(x, G.solid.floorAt(x, z, .5), z); this.home.copy(this.pos); this.yaw = yaw; this.lastSeen.copy(G.player.pos);
    this.tYaw = rr(-.2, .2); this.elev = 0; this.rk = 9; this.mode = 'idle'; this.clock = 0; this.cool = 2.2; this.look = 0; this.muz = V(); this.seenT = 0; this.sinceSeen = 99; this.aim.set(x, this.pos.y + 1.75, z);
    const along = Math.abs(Math.sin(yaw)) > .5, w = along ? 3.85 : 1.85, d = along ? 1.85 : 3.85;
    this.box = G.solid.add({ x0: x - w, x1: x + w, y0: 0, y1: 2.35, z0: z - d, z1: z + d, mat: 'metal', noRay: true });
    if (dead) { this.dead = true; this.hp = 0; this.mode = 'wreck'; this.burnT = 60; this.elev = -.1; }
  }
  hitTest(o, d, maxT) {
    if (this.dead) return null;
    const h = rayBox(o, d, this.pos, this.yaw, [-1.85, 1.85, .1, 1.55, -3.85, 3.8], maxT), u = rayBox(o, d, this.pos, this.yaw + this.tYaw, [-1.5, 1.5, 1.5, 2.55, -2.2, 1.9], maxT);
    const t = h < 0 ? u : u < 0 ? h : Math.min(h, u); return t >= 0 && t < maxT ? { t, part: 'body' } : null;
  }
  damage(dmg, dir, part = 'body', from = this.G.player.pos) {
    if (this.dead) return false;
    const rear = dir.x * Math.sin(this.yaw) + dir.z * Math.cos(this.yaw) > .45, drone = from === this.G.scout?.pos;
    let k = part === 'blast' ? 1 : drone ? TANK.gun : TANK.rifle; if (rear && part !== 'blast') k *= TANK.rear;
    if (rear && !this.sore) { this.sore = true; this.G.hud.note('打中引擎', '#ffb347'); }
    if (!this.wound(dmg * k, from)) return false;
    this.kill(); return true;
  }
  kill() {
    const G = this.G, p = this.pos; this.dead = true; this.hp = 0; this.mode = 'dying'; this.clock = 0; this.line.visible = false; G.audio.vehicleStop?.(this.key); this.boomN = 0;
    G.destruct.explode(V(p.x, p.y + 1.6, p.z), 1.7, 0); G.shake(clamp(1.3 - p.distanceTo(G.playerEye) / 45, .2, 1)); this.fleet.onKill?.(this);
  }
  get top() { return _c.set(this.pos.x, this.pos.y + 2.5, this.pos.z); }
  update(dt) {
    const G = this.G; this.t += dt; this.rk += dt; this.clock += dt;
    if (this.dead) {
      if (this.mode === 'dying') {
        const f = V(this.pos.x - Math.sin(this.yaw) * 2.6, 1.5, this.pos.z - Math.cos(this.yaw) * 2.6);
        if (this.boomN < 3 && this.clock > [.28, .62, 1.15][this.boomN]) { this.boomN++; G.fx.explode(f.clone().add(V(rr(-1, 1), rr(0, .6), rr(-1, 1))), rr(.7, 1.1)); G.audio.explosion(f, .5); G.shake(.25); }
        this.elev += (-.13 - this.elev) * (1 - Math.exp(-dt * 5)); this.roll = .02; if (this.clock > 2) this.mode = 'wreck';
      }
      this.burn(dt, V(this.pos.x, this.pos.y + 2, this.pos.z), 1.25); return;
    }
    const eye = G.playerEye, P = G.player, S = G.solid;
    this.look -= dt;
    if (this.look <= 0) {
      this.look = .2; const top = this.top.clone();
      this.sees = !P.dead && !G.calm?.on && !G.roofs?.on && !G.hushed && top.distanceTo(eye) < TANK.sight && S.sees(top, eye);
      this.scoutSeen = !!G.scout?.flying && top.distanceTo(G.scout.pos) < 60 && S.sees(top, G.scout.pos);
      if (this.sees) this.alert(P.pos, 1); if (this.scoutSeen && this.state !== 'combat') this.alert(null, .5);
    }
    if (this.sees) { this.seenT += dt; this.sinceSeen = 0; this.lastSeen.copy(P.pos); } else { this.seenT = Math.max(0, this.seenT - dt); this.sinceSeen += dt; }
    G.audio.vehicleLoop?.(this.key, this.pos, 'tank', .22);
    // 砲塔：看得到人就追人，不然追無人機，再不然慢慢掃
    if (this.mode !== 'lock' || this.clock < TANK.lock * .62) {
      if (this.scoutSeen && G.scout.active) this.tgt.lerp(G.scout.pos, 1 - Math.exp(-dt * 5));   // 操控中：砲口追無人機
      else if (this.sees || this.sinceSeen < 5) this.tgt.lerp(_a.copy(this.lastSeen).setY(this.lastSeen.y + .9), 1 - Math.exp(-dt * 6));
      else if (this.scoutSeen) this.tgt.lerp(G.scout.pos, 1 - Math.exp(-dt * 5));
      else this.tgt.set(this.pos.x + Math.sin(this.yaw + .35 * Math.sin(this.t * .4)) * 30, 1.4, this.pos.z + Math.cos(this.yaw + .35 * Math.sin(this.t * .4)) * 30);
    }
    const dx = this.tgt.x - this.pos.x, dz = this.tgt.z - this.pos.z, want = wrap(Math.atan2(dx, dz) - this.yaw), step = TANK.turn * dt, dy = wrap(want - this.tYaw);
    this.tYaw = wrap(this.tYaw + clamp(dy, -step, step)); const pitch = clamp(Math.atan2(this.tgt.y - this.pos.y - 1.92, Math.hypot(dx, dz)), -.12, .42); this.elev += clamp(pitch - this.elev, -.6 * dt, .6 * dt);
    const ready = Math.abs(dy) < .06; this.cool -= dt;
    if (this.mode === 'lock') {
      const hit = this.path(this.tgt), k = this.clock / TANK.lock; this.beam(k < .9 || Math.floor(this.clock * 24) % 2, this.muz, hit, k);
      if (this.clock > TANK.lock) this.fire(hit);
    } else if (this.cool < 0 && ready && this.state === 'combat' && !P.dead && (this.scoutSeen && G.scout.active || this.seenT > .35 || this.sinceSeen < 3.2) && this.clear(this.tgt)) { this.mode = 'lock'; this.clock = 0; G.audio.enemyBoost?.(this.key + '-lock', this.muz, .3); }
    else if (this.state === 'combat') this.mg(dt, this.muz.clone().setY(this.pos.y + 2.75), TANK.mg, eye);
  }
  path(to) { const d = _d.subVectors(to, this.muz), L = d.length() + 1.5; d.normalize(); const h = this.G.solid.ray(this.muz, d, L); return this.muz.clone().addScaledVector(d, h ? Math.max(.4, h.t - .15) : L - 1.5); }
  // 自己人的戰車擋在砲線上就不打
  clear(to) { const d = _d.subVectors(to, this.muz), L = d.length(); d.normalize(); return !this.fleet.list.some((o) => o !== this && o.type === 'tank' && rayBox(this.muz, d, o.pos, o.yaw, [-2, 2, 0, 2.7, -4, 4], L) >= 0); }
  fire(at) {
    const G = this.G, d = V().subVectors(at, this.muz).normalize(); this.mode = 'idle'; this.cool = TANK.reload * rr(.9, 1.2); this.rk = 0; this.line.visible = false;
    G.fx.muzzle(this.muz, d, [7, 3.2, 1], true); for (const w of [.04, .1]) G.fx.beams.push({ a: this.muz.clone(), b: at.clone(), t: 0, life: .2, w, c: [6, 2.6, .8] });
    for (let i = 0; i < 8; i++) G.fx.puff(this.muz.clone().addScaledVector(d, i * .3), [.5, .46, .4], 2.2);
    G.audio.explosion(this.muz, .8); G.shake(clamp(.8 - this.pos.distanceTo(G.playerEye) / 60, .1, .7)); G.destruct.explode(at, TANK.shell);
  }
  draw(P) {
    if (this.roll || !this.q) (this.q ||= new THREE.Quaternion()).setFromEuler(_e.set(this.pitch, this.yaw, this.roll, 'YXZ'));
    const c = this.dead ? BURNT : this.G.scout?.active ? HOT : [1, 1, 1], rock = this.rk < .5 ? .02 * Math.sin(this.rk * 13) * Math.exp(-this.rk * 6) : 0; _q.setFromEuler(_e.set(this.pitch - rock * Math.cos(this.tYaw), this.yaw, this.roll, 'YXZ'));
    _m.compose(this.pos, _q, ONE); P.hull.push(_m, ...c); if (!this.dead) P.lit.push(_m);
    _m2.makeRotationY(this.yaw).setPosition(this.pos.x, this.pos.y + .035, this.pos.z); P.shade.push(_m2); if (!this.dead) { _m3.makeTranslation(0, .012, 11.2); P.beam.push(_m3.premultiply(_m2)); }
    _m2.makeRotationY(this.tYaw).setPosition(0, 1.5, -.4); _m3.multiplyMatrices(_m, _m2); P.tur.push(_m3, ...c);
    const rc = this.rk < .7 ? .45 * Math.exp(-7 * this.rk) : 0; _m2.makeRotationX(-this.elev).multiply(new THREE.Matrix4().makeTranslation(0, 0, -rc)); _m2.elements[13] += .42; _m2.elements[14] += 1.95;
    _m.multiplyMatrices(_m3, _m2); P.bar.push(_m, ...c); this.muz.set(0, 0, 5.8).applyMatrix4(_m);
  }
}

// 直升機：在街道上空來回，機砲追著人打，每隔幾秒一排火箭；血量見底就拖著煙墜到指定地點
export class Heli extends Heavy {
  constructor(G, fleet, key, { crash, onCrash, wreck = false, spawn = [96, 34, -41], route = null, hp = HELI.hp, soft = 1 }) {
    super(G, fleet, key, hp); this.route = route; this.soft = soft; this.type = 'heli'; this.tall = 2.2; this.crash = crash; this.onCrash = onCrash; this.state = 'combat'; this.pos.set(...spawn); this.rotA = 0; this.tailA = 0; this.mode = 'enter'; this.clock = 0; this.cool = 5; this.side = 1; this.goal = V(26, 25, -41); this.goalT = 3; this.look = 0; this.shots = []; this.salvo = 0; this.salvoT = 0; this.aim.copy(this.pos); this.yaw = -Math.PI / 2;
    this.box = G.solid.add({ x0: crash.x - 1.3, x1: crash.x + 1.3, y0: 0, y1: 2.6, z0: crash.z - 3, z1: crash.z + 4.2, mat: 'metal', noRay: true, dead: true });
    if (wreck) { this.dead = true; this.mode = 'wreck'; this.burnT = 60; this.settle(); }
  }
  settle() { this.pos.copy(this.crash); this.yaw = .12; this.pitch = .1; this.roll = .3; this.box.dead = false; this.aim.copy(this.pos); }
  hitTest(o, d, maxT) { if (this.dead) return null; const t = rayBox(o, d, this.pos, this.yaw, [-1.5, 1.5, -1.5, 1.9, -8.4, 5.4], maxT); return t >= 0 && t < maxT ? { t, part: 'body' } : null; }
  damage(dmg, dir, part = 'body', from = this.G.player.pos) {
    if (this.dead) return false; const k = part === 'blast' ? 1 : from === this.G.scout?.pos ? HELI.gun : HELI.rifle * this.soft;
    this.vel.addScaledVector(dir, Math.min(2.5, dmg * .01)); if (!this.wound(dmg * k, from)) return false;
    const G = this.G; this.dead = true; this.hp = 0; this.mode = 'fall'; this.clock = 0; this.line.visible = false; this.from = this.pos.clone(); this.fromYaw = this.yaw; G.fx.explode(this.pos.clone(), 1.4); G.audio.explosion(this.pos, 1); G.shake(.6); return true;
  }
  update(dt) {
    const G = this.G; this.t += dt; this.clock += dt; this.rockets(dt); this.aim.copy(this.pos); this.aim.y += .1;
    if (this.mode === 'wreck') { this.burn(dt, V(this.pos.x, this.pos.y + 1, this.pos.z), 1.5); return; }
    this.rotA += dt * (this.dead ? 17 : 34); this.tailA += dt * (this.dead ? 9 : 60); G.audio.vehicleLoop?.(this.key, this.pos, 'heli', this.dead ? .95 : .7);
    if (this.mode === 'fall') {
      // 打轉、拖黑煙，最後一段栽下去
      const k = clamp(this.clock / HELI.fall, 0, 1), e = k * k; this.pos.lerpVectors(this.from, this.crash, k * .55 + e * .45); this.pos.y = THREE.MathUtils.lerp(this.from.y, this.crash.y, e * k * .6 + e * .4);
      this.yaw = this.fromYaw + (wrap(.12 - this.fromYaw) + Math.PI * 4) * k; this.pitch = .1 + .25 * Math.sin(k * 5); this.roll = .3 * k + .3 * Math.sin(k * 9) * (1 - k);
      for (let i = 0; i < 2; i++) G.fx.smoke.add({ p: this.pos.clone().add(V(rr(-.8, .8), 1, rr(-.8, .8))), v: V(rr(-.5, .5), rr(0, 1), rr(-.5, .5)), t: 0, life: rr(1.6, 3), s0: .8, s1: rr(2.4, 3.6), a: .62, c: new THREE.Color(.05, .045, .04), rot: rr(0, 6), drag: .8, rise: .5 });
      if (Math.random() < .3) G.fx.flash(this.pos, new THREE.Color(1, .42, .12), 90, 22, .16);
      if (k === 1) { this.mode = 'wreck'; this.burnT = 0; this.settle(); G.audio.vehicleStop?.(this.key); this.onCrash?.(this); }
      return;
    }
    const P = G.player, eye = G.playerEye, S = G.solid, scout = G.scout?.flying ? G.scout.pos : null, focus = scout && G.scout.active ? scout : P.pos;
    this.look -= dt; if (this.look <= 0) { this.look = .2; this.sees = !P.dead && S.sees(this.pos, eye); this.scoutSeen = !!scout && S.sees(this.pos, scout); if (this.sees) this.lastSeen.copy(P.pos); }
    // 沿著街道上空換位置：比屋頂高，永遠跟目標隔一段距離
    this.goalT -= dt; if (this.goalT <= 0 || this.pos.distanceTo(this.goal) < 3 && this.goalT < 2.5) { this.goalT = rr(3.6, 5.4); this.side *= -1; const x = clamp(focus.x + this.side * rr(17, 27), -34, 40); if (this.route) this.route(this.goal, focus, this); else this.goal.set(Math.abs(x - focus.x) < 14 ? clamp(focus.x - this.side * 22, -34, 40) : x, Math.max(24.5, Math.min(29, focus.y + rr(4, 9))), -41 + rr(-4, 4)); this.mode = 'fight'; }
    const to = _a.subVectors(this.goal, this.pos), L = to.length(), top = this.mode === 'enter' ? 30 : 13; to.multiplyScalar(Math.min(top, L * 1.5) / (L || 1)); this.vel.lerp(to, 1 - Math.exp(-dt * 1.7)); this.pos.addScaledVector(this.vel, dt); this.pos.y += Math.sin(this.t * 1.5) * .004;
    const want = Math.atan2(focus.x - this.pos.x, focus.z - this.pos.z), dy = wrap(want - this.yaw); this.yaw = wrap(this.yaw + clamp(dy, -1.5 * dt, 1.5 * dt));
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), ahead = this.vel.x * sn + this.vel.z * cs, side = this.vel.x * cs - this.vel.z * sn, k = 1 - Math.exp(-dt * 3), down = clamp(Math.atan2(this.pos.y - focus.y, Math.hypot(focus.x - this.pos.x, focus.z - this.pos.z)), 0, .45);
    this.pitch += (clamp(ahead * .022, -.2, .25) + down * .55 - this.pitch) * k; this.roll += (clamp(-side * .028, -.38, .38) - this.roll) * k;
    if (this.hp < this.hp0 * .45 && Math.random() < dt * 22) G.fx.smoke.add({ p: this.pos.clone().add(V(0, 1.2, 0)), v: V(rr(-.5, .5), rr(.2, 1), rr(-.5, .5)), t: 0, life: rr(1, 2), s0: .4, s1: rr(1.2, 2), a: .45, c: new THREE.Color(.08, .07, .07), rot: rr(0, 6), drag: .8, rise: .6 });
    const nose = V(sn * 4.6, -1.3, cs * 4.6).add(this.pos); this.cool -= dt;
    if (this.mode === 'fight' && this.cool < 1.4 && this.cool + dt >= 1.4 && (this.sees || this.scoutSeen)) { this.locking = true; this.clock = 0; G.hud.note('火箭來襲，快閃', '#ff6a55'); }
    if (this.locking) {
      if (this.clock < HELI.lock * .75) this.tgt.copy(this.scoutSeen && G.scout.active ? scout : this.lastSeen);
      this.beam(true, nose, this.tgt, this.clock / HELI.lock); if (this.clock > HELI.lock) { this.locking = false; this.line.visible = false; this.salvo = 6; this.salvoT = 0; this.cool = HELI.reload * rr(.9, 1.15); }
    } else if (this.cool < 0) this.cool = 1.6;
    if (this.salvo > 0 && (this.salvoT -= dt) <= 0) {
      this.salvoT = .13; this.salvo--; const s = this.salvo % 2 ? 1 : -1, p = V(cs * 1.5 * s, -.7, -sn * 1.5 * s).add(this.pos), g = this.tgt.clone().add(V(rr(-2.6, 2.6), 0, rr(-2.6, 2.6))), d = g.sub(p).normalize();
      this.shots.push({ p, d, s: 16, t: 0 }); G.audio.enemyShot(p, 'heavy'); G.fx.flash(p, new THREE.Color(1, .6, .25), 60, 14, .1);
    }
    if (!this.locking && !this.salvo && Math.abs(dy) < .5) this.mg(dt, nose, HELI.mg, eye);
  }
  rockets(dt) {
    const G = this.G;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt; s.s = Math.min(54, s.s + 80 * dt); const L = s.s * dt, h = G.solid.ray(s.p, s.d, L + .1), near = G.scout?.flying && G.scout.pos.distanceTo(s.p) < 1.5;
      if (h || near || s.t > 3) { G.destruct.explode(h ? s.p.clone().addScaledVector(s.d, Math.max(0, h.t - .15)) : s.p.clone(), HELI.rocket); this.shots.splice(i, 1); continue; }
      s.p.addScaledVector(s.d, L); G.fx.flare(s.p, new THREE.Color(5, 2.2, .6), .3, .05);
      G.fx.smoke.add({ p: s.p.clone(), v: V(rr(-.2, .2), rr(0, .3), rr(-.2, .2)), t: 0, life: rr(.5, 1), s0: .08, s1: rr(.35, .6), a: .4, c: new THREE.Color(.6, .58, .55), rot: rr(0, 6), drag: 2, rise: .1 });
    }
  }
  draw(P) {
    const c = this.mode === 'wreck' ? BURNT : this.G.scout?.active ? HOT : [1, 1, 1]; _q.setFromEuler(_e.set(this.pitch, this.yaw, this.roll, 'YXZ')); _m.compose(this.pos, _q, ONE); P.body.push(_m, ...c); if (this.mode === 'wreck') { _m2.makeRotationY(this.yaw).setPosition(this.pos.x, .035, this.pos.z); P.shade.push(_m2); }
    _m2.makeRotationY(this.rotA).setPosition(0, 2.14, .1); _m3.multiplyMatrices(_m, _m2); P.rot.push(_m3, ...c); if (this.mode !== 'wreck') P.disc.push(_m3);
    _m2.makeRotationX(this.tailA).setPosition(-.34, 1.75, -8.35); _m3.multiplyMatrices(_m, _m2); P.tail.push(_m3, ...c); if (!this.dead) P.hlit.push(_m);
  }
}
