// 第五章「第七機庫」：蒼焰正被拖走。追上拖車跳上去，一節一節往前打，解開三道鎖，爬進駕駛艙。
//   機庫裡拖車真的在開；跳上去之後拖車停在外海上空不動，改成路往後退，走位、掩體、敵人都跟平地一樣。
import * as THREE from 'three';
import { buildHauler } from './hauler-set.mjs';
import { createGroundVehicleModel } from './vehicle-model.mjs';
import { carMaterials } from './props.js';
import { Builder } from './kit.js';
import { ArmorFleet, Heli, rayBox } from './armor.mjs';
import { reach } from './one-eye.mjs';
import { AT, DECK, HALF, RAIL, CARS, LINK, BOXES, STAIR, PLATE, FEET, LIFT, TILT, STAND, HATCH, START, LEVER, FIRST, JEEPS, GUARDS, HOPS, HANGAR, SPEED, onMech, pace, toWorld, toLocal, boxWorld } from './hauler-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), damp = (k, dt) => 1 - Math.exp(-k * dt), smooth = (t) => t * t * (3 - 2 * t);
const W = (x, y, z) => V(...toWorld(x, y, z)), EAST = Math.PI / 2, ME = '零號', DOG = '黑犬', EN = '獵犬軍團', wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
export const JEEP = { hp: 330, dmg: 5, burst: 6 };

// 旁邊追上來的武裝車：車頂機槍掃射，車上的人跳上甲板
class Jeep {
  constructor(G, m, o, haul) {
    this.G = G; this.m = m; this.haul = haul; this.side = o.side; this.slot = o.slot; this.crew = [...o.crew]; this.type = 'jeep'; this.id = G.nextId++; this.hp = this.hp0 = JEEP.hp; this.dead = false; this.tall = 1.6; this.state = 'combat'; this.aware = 1; this.sees = true; this.burst = 0;
    this.x = o.side * 9.6; this.z = -92 + (o.slot > 0 ? 10 : 0); this.v = 24; this.y = 0; this.vy = 0; this.rx = this.ry = this.rz = 0; this.t = 0; this.wheel = 0; this.cool = 1.4; this.hop = 1.1; this.gone = false; this.pos = V(); this.aim = V(); this.vel = V(); this.key = 'jeep' + this.id;
    this.resident = this; this.E = { id: 'jeep' }; this.duty = { kind: 'armor' }; m.root.visible = true; m.update({}); this.place();
  }
  get alive() { return !this.dead; }
  alert() {}
  place() { const p = this.m.root.position.set(...toWorld(this.x, this.y - DECK, this.z)); this.pos.copy(p); this.aim.copy(p); this.aim.y += 1.1; this.m.root.rotation.set(this.rx, EAST + this.ry, this.rz, 'YXZ'); }
  hitTest(o, d, maxT) { if (this.dead) return null; const t = rayBox(o, d, this.pos, EAST, [-1.05, 1.05, .2, 2.5, -2.5, 2.4], maxT); return t >= 0 && t < maxT ? { t, part: 'body' } : null; }
  damage(dmg, dir) { if (this.dead) return false; this.hp -= dmg; this.barT = 2.6; void dir; if (this.hp > 0) return false; this.kill(); return true; }
  kill() { const G = this.G; this.dead = true; this.hp = 0; this.vy = 6.5; this.t = 0; this.m.update({ destroyed: true }); this.haul.boom(this.aim, 1.9); G.shake(.55); this.wx = rr(-3, 3); this.wz = this.side * rr(2, 5); this.vx = this.side * 2.2; G.audio.vehicleStop?.(this.key); }
  update(dt) {
    const G = this.G; this.t += dt; this.wheel -= SPEED * dt / .43; if (this.gone) return;
    if (this.dead) {                                                           // 炸翻、滾到後面去
      this.vy -= 14 * dt; this.y += this.vy * dt; this.v = Math.min(this.v, -4) - 26 * dt; this.z += Math.max(this.v, -SPEED) * dt; this.x += this.vx * dt; this.rx += this.wx * dt; this.rz += this.wz * dt; if (this.y < 0) { this.y = 0; this.vy = Math.abs(this.vy) > 2 ? -this.vy * .35 : 0; this.wx *= .7; this.wz *= .6; G.fx.spray(this.aim, V(0, 1, 0), 10, [5, 2.4, .8]); }
      this.x = clamp(this.x, -10.2, 10.2); if (Math.abs(this.x) < 7.3) this.x = this.side * 7.3; this.place(); if (Math.random() < dt * 40) G.fx.smoke.add({ p: this.aim.clone(), v: V(0, rr(1, 2), 0), t: 0, life: rr(.8, 1.6), s0: .5, s1: rr(1.6, 2.6), a: .6, c: new THREE.Color(.05, .045, .04), heat: Math.random() < .5, rot: rr(0, 6), drag: .6, rise: 1 }); if (this.z < -170) { this.gone = true; this.m.root.visible = false; } return;
    }
    const want = clamp((this.slot - this.z) * .9, -10, 24); this.v += clamp(want - this.v, -22 * dt, 22 * dt); this.z += this.v * dt; const near = Math.abs(this.slot - this.z) < 3; this.x += (this.side * (near && this.crew.length ? 8.35 : 9.2) + Math.sin(this.t * 1.3 + this.id) * .22 - this.x) * damp(1.6, dt); this.ry = 0; this.place();
    G.audio.vehicleLoop?.(this.key, this.pos, 'apc', .5); const P = G.player, eye = _a.copy(G.playerEye); eye.y -= .35; const yaw = wrap(Math.atan2(eye.x - this.pos.x, eye.z - this.pos.z) - EAST), up = Math.atan2(eye.y - this.pos.y - 2, Math.hypot(eye.x - this.pos.x, eye.z - this.pos.z));
    this.m.update({ steer: 0, wheelSpin: this.wheel, turretYaw: yaw, turretPitch: clamp(up, -.3, .5) }); this.m.root.updateMatrixWorld(true);
    // 開火：先停一下再掃，看得到人才打
    this.cool -= dt; if (this.cool < 0 && this.z > -60 && !P.dead) { const mz = this.m.muzzle.getWorldPosition(V()); if (this.burst <= 0) { if (G.solid.sees(mz, eye) && G.t > (G.graceT || 0)) this.burst = JEEP.burst; else this.cool = .4; } if (this.burst > 0) { const d = eye.clone().addScaledVector(P.vel, .1).sub(mz).normalize(); d.x += rr(-.035, .035); d.y += rr(-.03, .03); d.z += rr(-.035, .035); d.normalize(); G.bolt(mz, d, 62, JEEP.dmg * G.diff.dmg, this); G.fx.muzzle(mz, d, [4, 1.6, .5]); G.audio.enemyShot(mz, 'heavy'); this.cool = --this.burst > 0 ? .1 : rr(1.7, 2.6); } }
    if (near && this.crew.length && (this.hop -= dt) < 0) { this.hop = .75; this.haul.jump(this, this.crew.shift()); }
    if (!this.crew.length && this.t > 26) this.slot = 60;                        // 送完人待太久就超車走掉
    if (this.z > 52) { this.dead = this.gone = true; this.m.root.visible = false; G.audio.vehicleStop?.(this.key); }
  }
  dispose() { this.m.root.visible = false; this.G.audio.vehicleStop?.(this.key); }
}

export function createHauler(root, mats, solid) {
  let set = null, G = null, mode = 'off', stage = 0, t = 0, roll = 200, v = SPEED, portal = 1e9, shade = 0, hidden = null, veil = null, place = 0, aboard = false, slow = 1, slowT = 0, wind = 0, shakeT = 0, said = new Set();
  let tail = HANGAR.tail, tv = 0, hop = 0, lane = null, heli = null, fleet = null, heliT = 0, swat = null, rearT = 0, risen = 0, rising = false, hero0 = null, arm0 = null, calmT = 0, first = false;
  const solids = { R: [], M: [], C: [], link: [], gate: [] }, jeeps = [], queue = [], pool = [], safe = V(), lamps = [0, 1, 2].map(() => ({ p: V(0, -999, 0), c: 0xff9a45, i: 0, d: 34 })), beacon = { p: V(0, -999, 0), c: 0xffa040, i: 0, d: 16 };
  let tunnel = null, far = null;
  function fade(color, a) { if (!veil && typeof document !== 'undefined' && document.body?.append) { veil = document.createElement('div'); veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;opacity:0'; document.body.append(veil); } if (veil) { veil.style.background = color; veil.style.opacity = a; } }
  const add = (list, b, extra) => { const s = solid.add({ ...boxWorld(b), mat: b[6] || 'metal', dead: true, ...extra }); list.push(s); return s; };
  function collide() {
    for (const k in CARS) {
      const [z0, z1] = CARS[k]; add(solids[k], [-HALF, HALF, -1.2, 0, z0, z1]); for (const b of BOXES[k]) add(solids[k], b, b[7] === 'open' ? { noRay: true, noFloor: true } : null);
      for (const s of [-1, 1]) add(solids[k], [s * RAIL - .05, s * RAIL + .05, 0, 1.08, z0, k === 'C' ? 19 : z1], { noRay: true, noFloor: true });
      for (const z of [z0 + .1, z1 - .1]) { if (k === 'C' && z > 20) continue; for (const s of [-1, 1]) add(solids[k], [s < 0 ? -RAIL : 1.8, s < 0 ? -1.8 : RAIL, 0, 1.08, z - .05, z + .05], { noRay: true, noFloor: true }); }
    }
    add(solids.link, [-1.6, 1.6, -.6, .03, ...LINK[0]]); add(solids.C, [-1.6, 1.6, -.6, .03, ...LINK[1]]); for (const [z0, z1] of LINK) for (const s of [-1, 1]) add(z0 < 0 ? solids.link : solids.C, [s * 1.7 - .06, s * 1.7 + .06, 0, 1.05, z0 < 0 ? z0 : z0 + .3, z0 < 0 ? z1 - .3 : z1], { noRay: true, noFloor: true });
    add(solids.gate, [-1.8, 1.8, 0, 1.08, CARS.M[0] + .05, CARS.M[0] + .15], { noRay: true, noFloor: true });
    add(solids.R, [-1.9, 1.9, 0, 1.08, CARS.R[0] + .05, CARS.R[0] + .15], { noRay: true, noFloor: true });
    // 樓梯、胸前平台與它們的欄杆
    const a = STAIR, P = PLATE, M = solids.M; add(M, [a.x0, a.x1, 0, a.top, a.z1, a.z0], { ramp: { axis: 'x', dir: -1 }, noRay: true }); add(M, [P.x0, P.x1, P.y - .14, P.y, P.z0, P.z1]);
    for (const [x0, x1, z0, z1] of [[P.x0 - .05, P.x0 + .05, P.z0, P.z1], [P.x0, P.x1, P.z0 - .05, P.z0 + .05], [P.x1 - .05, P.x1 + .05, P.z0, P.z1], [1.1, a.x0, P.z1 - .05, P.z1 + .05], [P.x0, -1, P.z1 - .05, P.z1 + .05], [-1, 1.1, P.z1 + .1, P.z1 + .2]]) add(M, [x0, x1, P.y, P.y + 1.08, z0, z1], { noRay: true, noFloor: true });
    for (let i = 0; i < 8; i++) for (const x of [a.x0, a.x1]) { const y = a.top * i / 8, z = a.z0 + (a.z1 - a.z0) * i / 8; add(M, [x - .05, x + .05, y, y + 2.2, z + (a.z1 - a.z0) / 8, z], { noRay: true, noFloor: true }); }
  }
  const on = (k, live) => { for (const s of solids[k]) s.dead = !live; };
  function prepare(g) {
    if (set || !g?.world?.height || !g.hero) return; G = g; set = buildHauler(mats); root.add(set.root); set.root.visible = false; collide();
    const box = (y0, y1) => solid.add({ x0: 30, x1: 190, y0, y1, z0: HANGAR.z - HALF, z1: HANGAR.z + HALF, mat: 'metal', dead: true }); lane = [box(0, DECK), box(DECK, DECK + 7)]; lane[1].z0 = HANGAR.z - 4; lane[1].z1 = HANGAR.z + 4;
    const materials = carMaterials(); for (let i = 0; i < 4; i++) { const m = createGroundVehicleModel('patrol', { materials }); m.root.visible = false; const b = new Builder(mats, { add: () => ({}) }); b.deco('lamp', -.62, .62, 2.06, 2.16, .82, .94, { tint: [3.4, .16, .05] }); for (const x of [-.72, .72]) { b.deco('lamp', x - .16, x + .16, .8, .98, 2.36, 2.42, { tint: [3.4, 3, 2.4] }); b.deco('lamp', x - .14, x + .14, .86, .98, -2.46, -2.4, { tint: [3, .1, .05] }); } b.build(m.root); root.add(m.root); pool.push(m); }
    let scene = root; while (scene.parent) scene = scene.parent; fleet = new ArmorFleet(scene, g.armorMaps || {}); fleet.root.visible = false; far = scene.children.filter((o) => o.name === 'kobe-bay');
    g.map.lights.push(...lamps, beacon);
    // 東邊的地下車道口：拖車從這裡開進隧道
    tunnel = new THREE.Group(); tunnel.name = '第七機庫・車道口'; tunnel.visible = false; root.add(tunnel); const b = new Builder(mats, { add: () => ({}) }), X = HANGAR.gate, Z = HANGAR.z;
    b.deco('concrete', X - 1, X + 8, 0, 20, Z - 13, Z - 8.4, { tint: [.86, .86, .83] }); b.deco('concrete', X - 1, X + 8, 0, 20, Z + 8.4, Z + 13, { tint: [.86, .86, .83] }); b.deco('concrete', X - 1, X + 8, 18.2, 22, Z - 13, Z + 13, { tint: [.78, .78, .75] }); b.deco('hazard', X - 1.03, X - 1, 17.7, 18.2, Z - 8.4, Z + 8.4); for (const s of [-1, 1]) { b.deco('hazard', X - 1.03, X - 1, 0, 3, Z + s * 8.4 - (s > 0 ? 0 : .7), Z + s * 8.4 + (s > 0 ? .7 : 0)); b.deco('lamp', X - 1.1, X - 1, 18.7, 19.3, Z + s * 6 - .5, Z + s * 6 + .5, { tint: [3, 1.2, .15] }); for (let i = 0; i < 2; i++) b.deco('lamp', X + 1 + i * 3, X + 2.6 + i * 3, 12, 12.2, Z + s * 8.3 - .1, Z + s * 8.3 + .1, { tint: [3.6, 1.7, .45] }); }
    b.build(tunnel); const dark = new THREE.Mesh(new THREE.PlaneGeometry(17, 18.4).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050403, fog: false })); dark.position.set(X + 7, 9.2, Z); tunnel.add(dark);
    tunnel.userData.box = [[Z - 13, Z - 8.4], [Z + 8.4, Z + 13]].map(([z0, z1]) => solid.add({ x0: X - 1, x1: X + 8, y0: 0, y1: 20, z0, z1, mat: 'concrete', dead: true }));
  }
  // ---------------- 蒼焰躺在架子上
  function lay(tilt = TILT) {
    const h = G.hero; if (!hero0) hero0 = { p: h.root.position.clone(), q: h.root.quaternion.clone() }; const [x, y, z] = onMech(0, 0, 0, tilt), s = Math.sin(tilt), c = Math.cos(tilt);
    // 機體座標的三個軸在拖車裡指向哪：x→−x、身高→前上、胸口→後上
    _m.makeBasis(_a.set(-1, 0, 0), _b.set(0, s, c), _c.set(0, c, -s)); _q.setFromRotationMatrix(_m); const g = set.root; g.updateMatrixWorld(true); h.root.position.copy(g.localToWorld(V(x, y, z))); h.root.quaternion.copy(g.quaternion).multiply(_q); h.root.updateMatrixWorld(true); set.erect(tilt);
  }
  function stand() { if (!hero0 || !G) return; const h = G.hero; h.root.position.copy(hero0.p); h.root.quaternion.copy(hero0.q); restArm(1); arm0 = hero0 = null; h.hatchOpen?.(0); h.root.updateMatrixWorld(true); }
  function restArm(k) { if (arm0) for (const [b, q] of arm0) b.quaternion.slerp(q, k); }
  // ---------------- 進出場
  function world(show) {                                                        // 跑起來以後，城裡的房子都收起來
    if (show && !hidden) { hidden = [...(G.map.meshes || []), ...far].filter((m) => m.visible); for (const m of hidden) m.visible = false; }
    if (!show && hidden) { for (const m of hidden) m.visible = true; hidden = null; }
  }
  function hide(g) {
    G = g || G; if (!set) { mode = 'off'; return; }
    for (const e of [...jeeps]) { const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); e.dispose(); } jeeps.length = queue.length = 0; eyeT = 0; if (filming) { filming = false; G.player.frozen = false; } if (heli) { const i = G.enemies.indexOf(heli); if (i >= 0) G.enemies.splice(i, 1); } fleet.clear(); fleet.root.visible = false; heli = swat = null;
    if (mode !== 'off') { stand(); world(false); fade('#000', 0); G.audio?.vehicleStop?.('hauler'); G.audio?.vehicleStop?.('hauler-w'); if (G.player) G.player.frozen = false; }
    set.root.visible = tunnel.visible = false; for (const k in solids) on(k, false); for (const b of [...lane, ...tunnel.userData.box]) b.dead = true; for (const L of [...lamps, beacon]) L.i = 0; mode = 'off'; shade = 0; slow = 1; hop = 0; rising = false; if (G.haul === api) G.haul = null;
  }
  function reset(g, n, done) {
    hide(g); aboard = done.has('F2'); if (n !== 5) return; prepare(g); if (!set) return; G = g; g.haul = api; said = new Set(); t = 0; set.root.visible = true; stage = 0; risen = 0;
    if (!aboard) { hangar(); return; }
    ride(done.has('G4') ? 3 : done.has('G3') ? 2 : done.has('G1') ? 1 : 0);
  }
  function hangar() {
    mode = 'hangar'; tail = HANGAR.tail; tv = 0; hop = 0; tunnel.visible = true; for (const b of [...lane, ...tunnel.userData.box]) b.dead = false; set.belt.visible = false; for (const k in set.cars) set.cars[k].visible = true; set.root.rotation.y = Math.PI / 2; for (const d of set.desks) d.set(false); set.lever.set(false); set.open.fill(0); drive(0); lay();
  }
  function drive(dt) {
    tail += tv * dt; set.root.position.set(tail - CARS.R[0], DECK, HANGAR.z); set.turn(tv * dt); lane[0].x0 = tail; lane[0].x1 = tail + 64; lane[1].x0 = tail + 24; lane[1].x1 = tail + 64;
    for (const k in CARS) set.cars[k].visible = tail - CARS.R[0] + CARS[k][0] < HANGAR.gate + 6;
  }
  // stage：0 尾車、1 脫鉤與直升機、2 解鎖、3 爬上去
  function ride(k) {
    const s = G.journeyState; mode = 'ride'; stage = k; hop = 0; t = 0; tunnel.visible = false; for (const b of [...lane, ...tunnel.userData.box]) b.dead = true; world(true); set.belt.visible = true; set.root.position.set(AT.x, AT.y + DECK, AT.z); set.root.rotation.y = Math.PI / 2; roll = 200; v = SPEED;
    const cut = k > 1 || k === 1 && !!s.cut; if (cut) s.cut = true; rearT = cut ? 99 : 0; on('R', !cut); on('link', !cut); on('gate', cut); on('M', true); on('C', true); set.cars.R.visible = !cut; set.cars.R.position.set(0, 0, 0); set.cars.R.rotation.set(0, 0, 0); set.cars.M.visible = set.cars.C.visible = true; set.lever.set(cut);
    portal = cut ? -400 : 1e9; shade = cut ? 0 : 1; const freed = k > 2 ? 3 : k === 2 ? s.claws || 0 : 0; for (let i = 0; i < 3; i++) { set.open[i] = i < freed ? 1 : 0; set.desks[i].set(i < freed); } lay(); set.scroll(roll, portal); fleet.root.visible = true; heliT = 0; first = false; calmT = 0; jeeps.length = queue.length = 0;
    place = 1; arrive(); if (k === 0) { call(JEEPS.rear, 0); } if (k === 2) { guards(); call(JEEPS.front, 0); }
  }
  function arrive() { const at = stage === 0 ? START : G.journeyState.cut ? [-5.1, 0, -10.9] : [.6, 0, -17.2], p = W(at[0], .02, at[2]); G.player.reset(p, EAST); safe.copy(p); G.playerEye.copy(p).y += 1.65; for (const k of ['lookX']) void k; }
  const call = (list, after) => { for (const o of list) queue.push({ ...o, at: t + after + o.wait }); };
  function foe(type, x, z, o) { const p = W(x, .1, z), e = G.spawnFoe({ type, x: p.x, y: p.y, z: p.z, yaw: -EAST, alert: true, ...o }); if (!e) return null; e.resident = e; e.aboard = true; return e; }
  const guards = () => { for (const [k, x, z] of GUARDS) foe(k, x, z, { alert: false }); };
  // 從車上跳到甲板：畫一道弧線，落地才開始打
  function jump(car, type) {
    const zone = car.slot > 12 ? 'C' : car.slot > -14 ? 'M' : 'R', busy = G.enemies.filter((e) => !e.dead && e.aboard), spots = HOPS[zone].filter(([x, z]) => Math.abs(z - car.z) < 9 && !busy.some((e) => e.pos.distanceTo(W(x, 0, z)) < 1.3)); if (!spots.length) { car.crew.unshift(type); return; }
    const [x, z] = spots.reduce((a, b) => Math.abs(b[1] - car.z) + Math.abs(b[0] - car.x) * .2 < Math.abs(a[1] - car.z) + Math.abs(a[0] - car.x) * .2 ? b : a), e = foe(type, x, z); if (!e) return; const to = e.pos.clone(), from = car.pos.clone(); from.y += 1.5; let k = 0; const proto = Object.getPrototypeOf(e).update;
    e.pos.copy(from); e.update = function (dt) { if (this.dead) { delete this.update; return; } k = Math.min(1, k + dt / .72); const px = this.pos.x, pz = this.pos.z; this.pos.lerpVectors(from, to, k); this.pos.y += Math.sin(k * Math.PI) * 1.5; this.s.vel.set((this.pos.x - px) / Math.max(dt, .001), 0, (this.pos.z - pz) / Math.max(dt, .001)).clampLength(0, 3); this.s.yaw = this.s.bodyYaw = this.s.aimYaw = Math.atan2(to.x - from.x, to.z - from.z); this.s.crouchT = Math.sin(k * Math.PI) * .5; this.s.update(dt); if (k === 1) { this.s.crouchT = 0; delete this.update; proto.call(this, dt); G.audio.impact(to, 'metal'); G.fx.puff(to, [.5, .48, .44], 1.4); } }; e.update(1e-3);
  }
  function boom(p, s, hurt = 0) { G.fx.explode(p.clone(), s); G.audio.explosion(p, Math.min(1.2, s * .6)); if (hurt) for (const e of G.enemies) if (!e.dead && e.pos.distanceTo(p) < hurt) e.damage(900, _a.subVectors(e.pos, p).setY(2).normalize().clone(), 'blast', p); }
  // 大事發生的那一秒，鏡頭自己轉過去看
  const glance = (at, d) => { eyeAt = at; eyeT = d; };
  function turnTo(dt) { if (eyeT <= 0 || G.player.dead) return; eyeT -= dt / Math.max(.3, slow); const p = G.player, q = typeof eyeAt === 'function' ? eyeAt() : eyeAt, x = q.x - G.playerEye.x, z = q.z - G.playerEye.z, k = damp(5.5, dt / Math.max(.3, slow)); p.yaw += wrap(Math.atan2(x, z) - p.yaw) * k; p.pitch += (clamp(Math.atan2(q.y - G.playerEye.y, Math.hypot(x, z)), -.6, 1.1) - p.pitch) * k; }
  let eyeAt = null, eyeT = 0;
  const say = (id, who, line, now = true) => { if (said.has(id)) return; said.add(id); G.hud.say(who, line, 2, now); };
  const left = () => G.enemies.filter((e) => !e.dead && (e.aboard || e.type === 'jeep' && !e.gone)).length + queue.length;
  const clear = (k) => !hop && mode === 'ride' && !place && (k === 'rear' ? first && t > 3 && left() === 0 : k === 'heli' ? !!G.journeyState.shot && !swat : k === 'guards' ? left() === 0 : false);

  // ---------------- 事件：拉桿、三個釋放台
  function act(event) {
    const s = G.journeyState; if (event === 'unhook') { s.cut = true; rearT = .001; set.lever.set(true); on('link', false); on('gate', true); on('R', false); G.audio.door(W(...LEVER)); G.audio.impact(W(0, -.8, -14), 'metal'); G.fx.spray(W(0, -.8, -14), V(-1, .6, 0), 40, [5, 2.6, .8]); G.shake(.8); slow = .5; slowT = .5; glance(() => W(0, 1.2, -26 + set.cars.R.position.z), 1.5); return; }
    const i = { claw1: 0, claw2: 1, claw3: 2 }[event]; if (i === undefined) return; s.claws = i + 1; set.desks[i].set(true); set.open[i] = .001; const p = set.root.localToWorld(V(...onMech(0, [4.4, 9, 15.4][i], 1))); G.audio.groan?.(p, .7); G.audio.impact(p, 'metal'); G.shake(.5); for (let j = 0; j < 16; j++) G.fx.smoke.add({ p: p.clone().add(V(rr(-1, 1), rr(-1, 1), rr(-3.4, 3.4))), v: V(rr(-2, 0), rr(.6, 2.4), rr(-2, 2)), t: 0, life: rr(1, 1.8), s0: .3, s1: rr(1.4, 2.4), a: .5, c: new THREE.Color(.75, .78, .8), rot: rr(0, 6), drag: 1.2, rise: .8 });
    if (i === 2) { G.audio.mechBoot(p); }
  }

  // ================= 機庫：追上去
  function chase(dt, done) {
    const p = G.player, near = G.enemies.filter((e) => !e.dead && e.pos.z > 53 && e.pos.x < 74 && e.pos.x > 8 && e.pos.y < 6).length, inside = p.pos.z > 53.2 && p.pos.x > 8; t += dt; if (inside) calmT += dt;
    if (inside) say('see', ME, '蒼焰！'); const gap = tail - 2.3 - p.pos.x, side = Math.abs(p.pos.z - HANGAR.z);
    if (!first && inside && done.has('F') && (near === 0 && calmT > 4 || gap < 9 && side < 12 || calmT > 75)) { first = true; G.audio.vehicleLoop?.('hauler', set.root.position, 'tank', 1); G.audio.groan?.(set.root.position, 1.2); G.shake(.6); say('go', ME, '別想帶走它！'); }
    if (first && !hop) { const want = p.dead ? 0 : pace(Math.max(0, Math.hypot(Math.max(0, gap), Math.max(0, side - 5))), tail); tv += clamp(want - tv, -6 * dt, 1.9 * dt); }
    drive(dt); if (tv > .01 || !first) lay(); _a.set(tail + 10, 1.6, HANGAR.z); G.audio.vehicleLoop?.('hauler', _a, 'tank', first ? .9 : .35); beacon.p.set(tail + .5, 4.6, HANGAR.z - 5.7); beacon.i = 26 * Math.max(0, Math.sin(t * 7));
    if (first) { if (Math.random() < dt * 14) G.fx.puff(V(tail + rr(0, 20), .4, HANGAR.z + rr(-6, 6)), [.5, .47, .42], 2); }
    if (first && !hop && !p.dead && t > 0 && gap < 1.9 && gap > -4 && side < 5.4 && p.pos.y < 2.4 && tv > .8) { hop = .001; p.frozen = true; p.vel.set(0, 0, 0); safe.copy(p.pos); G.audio.jump?.(); }
    if (!hop) return; hop += dt; const k = clamp(hop / .5, 0, 1), to = _b.set(tail + 1.3, DECK, HANGAR.z + clamp(p.pos.z - HANGAR.z, -2.6, 2.6)); p.pos.lerpVectors(safe, to, smooth(k)); p.pos.y += Math.sin(k * Math.PI) * .9; p.yaw += wrap(EAST - p.yaw) * damp(9, dt); p.pitch += (.08 - p.pitch) * damp(6, dt); fade('#000', clamp((hop - .55) / .22, 0, 1)); if (hop > .85) { aboard = true; hop = 0; ride(0); }
  }

  // ================= 行駛中
  function ridden(dt, done) {
    const p = G.player, s = G.journeyState, now = done.has('G4') ? 3 : done.has('G3') ? 2 : done.has('G1') ? 1 : 0; t += dt;
    if (place) { arrive(); fade('#000', clamp(1.4 - t * 2.4, 0, 1)); p.frozen = t < .12; if (t > .62) { place = 0; fade('#000', 0); } }
    if (now !== stage) { stage = now; if (stage === 2) { guards(); call(JEEPS.front, 0); s.claws ||= 0; t = Math.max(t, 1); for (const q of queue) q.at = t + q.wait; } }
    roll += v * dt; portal -= v * dt; set.turn(v * dt); set.scroll(roll, portal); if (portal < -900) portal = -900;
    // 隧道裡暗，出洞口亮起來
    const was = shade; shade += ((portal > 4 ? 1 : 0) - shade) * (portal > 4 ? 1 : damp(2.2, dt)); if (was > .98 && shade <= .98) { G.hud.hush?.(); wind = 1; }
    const lp = toLocal(p.pos.x, p.pos.y, p.pos.z), base = Math.floor((roll + lp[2]) / 24); lamps.forEach((L, i) => { const z = (base + i) * 24 - 6 - roll; L.p.copy(W((base + i) % 2 ? 5.5 : -5.5, 10.5 - DECK, z)); L.i = z < portal ? 620 * shade : 0; }); beacon.i = 0;
    // 風把煙往後吹
    for (const list of [G.fx.smoke.list, G.fx.glow?.list || []]) for (const o of list) if (Math.abs(o.p.x - AT.x) < 260) o.p.x -= Math.min(1, o.t * 2.2) * 17 * dt;
    if ((shakeT -= dt) < 0) { shakeT = rr(.7, 1.6); G.shake(rr(.05, .13)); } if (Math.random() < dt * 26) { const a = rr(0, 6.28), r = rr(3, 8); _a.copy(G.playerEye); _a.x += rr(10, 24); _a.y += Math.sin(a) * r * .6 + 1.5; _a.z += Math.cos(a) * r; G.fx.spark(_a, V(-SPEED, 0, 0), .24, .008, [.4, .42, .46], 0, 0); }
    G.audio.vehicleLoop?.('hauler', W(0, -1, 24), 'tank', .55); G.audio.vehicleLoop?.('hauler-w', _a.copy(p.pos).setY(p.pos.y - 2), 'jet', .12 + .08 * (1 - shade));
    // 掉下去：扣血，拉回剛才站的地方
    if (!place && !p.dead && !hop) { if (p.grounded && lp[1] > -.3 && Math.abs(lp[0]) < RAIL - .3 && !(s.cut && lp[2] < CARS.M[0] + .4)) { safe.copy(p.pos); if (Math.abs(lp[0]) < 1.6 && lp[2] < LINK[0][1] + .3 && lp[2] > LINK[0][0] - .3) safe.copy(W(0, .05, LINK[0][1] + .9)); } else if (lp[1] < -1.0) { hop = .001; G.hurtPlayer(22, W(lp[0], 0, lp[2])); p.frozen = true; } }
    else if (hop) { hop += dt; p.frozen = true; fade('#000', clamp(hop * 5, 0, 1) * clamp((.75 - hop) * 5, 0, 1)); if (hop > .28 && lp[1] < -.6) { const y = p.yaw; p.pos.copy(safe); p.vel.set(0, 0, 0); p.yaw = y; } if (hop > .75 || p.dead) { hop = 0; fade('#000', 0); p.frozen = false; } }
    for (const e of G.enemies) if (e.aboard && !e.dead && !Object.hasOwn(e, 'update') && e.pos.y < AT.y - 1) e.damage(9999, V(0, -1, 0), 'blast', e.pos);
    // 車隊
    for (let i = 0; i < queue.length; i++) if (t > queue[i].at && !place) { const m = pool.find((q) => !jeeps.some((j) => j.m === q && !j.gone)); if (!m) break; const o = queue.splice(i--, 1)[0], j = new Jeep(G, m, o, api); jeeps.push(j); G.enemies.push(j); }
    for (let i = jeeps.length - 1; i >= 0; i--) { const j = jeeps[i], k = G.enemies.indexOf(j); if (k < 0) j.update(dt); if (j.dead && k >= 0 && j.t > .05) G.enemies.splice(k, 1); if (j.gone) jeeps.splice(i, 1); }
    if (stage === 0) rear(dt); else if (stage === 1) sky(dt, s); if (stage === 3 && done.has('G5')) say('up', ME, '走吧，蒼焰。'); wrecks(dt);
    tailCar(dt, s); swing(dt); turnTo(dt); for (let i = 0; i < 3; i++) if (set.open[i] > 0 && set.open[i] < 1) { set.open[i] = Math.min(1, set.open[i] + dt * .9); set.erect(risen ? lerp(TILT, STAND, smooth(risen)) : TILT); }
    fleet.draw(); if (slowT > 0) slowT -= dt / Math.max(.2, slow); else slow += (1 - slow) * damp(5, dt);
  }
  // 打下來的直升機掉在路上，很快就被甩到後面
  function wrecks(dt) { for (const u of G.assault?.units || []) if (u.type === 'heli' && u.dead && u.pos.x > AT.x - 240) { const d = (u.mode === 'wreck' ? SPEED : 9) * dt; u.crash.x -= d; if (u.mode === 'wreck') { u.pos.x -= d; u.aim.x -= d; u.box.dead = true; } } }
  function rear(dt) { void dt; if (!first && !place && t > .7) { first = true; for (const [k, x, z] of FIRST) foe(k, x, z, { alert: false }); } if (t > 5) say('on', EN, '有人在車上！'); if (t > 24) say('dog', DOG, '零號？把他丟下去。'); }
  // 拉桿之前：後面又跳上來一批；拉了桿，連人帶車甩掉
  function tailCar(dt, s) {
    if (stage === 1 && !s.cut && !first2 && t > .5) { first2 = true; call(JEEPS.tail, 0); }
    if (stage !== 1) first2 = false; if (!rearT || rearT > 90) return; const g = set.cars.R, was = rearT; rearT += dt; const z = -(rearT * 3 + rearT * rearT * 5.2); g.position.z = z; g.rotation.y = Math.sin(rearT * 2.4) * .02 * rearT;
    for (const e of G.enemies) if (e.aboard && e.pos.x < AT.x + CARS.M[0] - .2 + Math.min(0, z + 4)) { if (!e.carried) { e.carried = { x: e.pos.x - AT.x, z: e.pos.z, y: e.pos.y }; if (!e.dead) e.update = function (d) { if (this.dead) { delete this.update; return; } this.s.vel.set(0, 0, 0); this.pos.set(AT.x + this.carried.x + g.position.z, this.carried.y, this.carried.z); this.s.update(d); }; } }
    if (Math.random() < dt * 60) G.fx.spray(W(rr(-5, 5), -1.4, CARS.R[1] + z), V(-1, .5, 0), 6, [5, 2.6, .8]);
    if (was < 1.35 && rearT >= 1.35) { const c = W(0, 1.5, -26 + z); boom(c, 6); boom(W(2, 3, -20 + z), 3.2); boom(W(-3, 2, -32 + z), 2.6); G.fx.flash(c, new THREE.Color(1, .55, .2), 900, 80, .6); G.shake(1.1); G.audio.collapse?.(c, 1, 1.4); for (const e of G.enemies) if (e.carried && !e.dead) { delete e.update; e.damage(9999, V(-1, .6, 0), 'blast', c); G.stats.kills++; } for (const j of jeeps) if (!j.dead && j.z < -12) j.kill(); G.hud.marker('kill'); }
    if (rearT > 1.35 && rearT < 3.4) { g.rotation.x = -(rearT - 1.35) * .22; g.position.y = Math.sin((rearT - 1.35) * 1.5) * 2; if (Math.random() < dt * 30) boom(W(rr(-4, 4), rr(0, 3), rr(-34, -16) + z), rr(.8, 1.6)); }
    if (was < 2.6 && rearT >= 2.6) portal = 210; if (rearT > 3.6) { rearT = 99; g.visible = false; for (const e of [...G.enemies]) if (e.carried) { e.dispose?.(); G.enemies.splice(G.enemies.indexOf(e), 1); } }
  }
  let first2 = false;
  // ---------------- 直升機：從橋下升上來；打到冒煙，蒼焰自己伸手把它拍掉
  function sky(dt, s) {
    if (!s.cut || s.shot || rearT < 90) return; if (!heli) { if (portal > -40 || (heliT += dt) < 1.1) return; heli = fleet.add(new Heli(G, fleet, 'haul-heli', { crash: W(9, 0, 0), hp: 1000, soft: 1.5, spawn: toWorld(-34, -22, 26), route: (goal, focus, h) => goal.set(clamp(focus.x + rr(-6, 15), AT.x - 14, AT.x + 26), AT.y + DECK + rr(6, 12), AT.z + h.side * rr(17, 23)) })); G.enemies.push(heli); G.audio.enemyBoost?.('haul-heli', heli.pos, 1); }
    if (heli.dead && !swat) { swat = { t: 0, from: W(-25, 19, 15), yaw: heli.yaw, hit: false, v: V(), arm: null }; G.hud.hush?.(); fade('#000', .9); const own = heli; own.update = (d) => tumble(own, d); s.shot = true; }
  }
  function tumble(h, dt) {
    const S = swat; if (!S) return; h.rotA += dt * 20; h.tailA += dt * 9; h.aim.copy(h.pos); G.audio.vehicleLoop?.(h.key, h.pos, 'heli', .95); const P = W(-5.6, 13.6, -.6);
    if (!S.hit) { const k = clamp(S.t / 1.5, 0, 1), e = k * k; h.pos.lerpVectors(S.from, P, e * .6 + k * .4); h.pos.y += Math.sin(k * Math.PI) * 2.4; h.yaw = S.yaw + k * 7; h.pitch = .3 * Math.sin(k * 6); h.roll = .5 * Math.sin(k * 8); if (k === 1) { S.hit = true; boom(P, 2.6); boom(_a.copy(P).setY(P.y + 1).clone(), 1.6); G.fx.flash(P, new THREE.Color(1, .6, .25), 700, 60, .5); G.shake(1.3); G.audio.impact(P, 'metal'); G.audio.collapse?.(P, .7, 1); slow = .3; slowT = .7; S.v.set(-14, 5, 26); } }
    else { S.v.y -= 11 * dt; S.v.x -= 26 * dt; h.pos.addScaledVector(S.v, dt); h.yaw += dt * 5; h.roll += dt * 4; h.pitch += dt * 2.6; if (S.t > 2.5 && !S.end) { S.end = true; boom(h.pos, 3.2); G.audio.vehicleStop?.(h.key); } }
    for (let i = 0; i < 2; i++) G.fx.smoke.add({ p: h.pos.clone().add(V(rr(-.8, .8), 1, rr(-.8, .8))), v: V(rr(-.5, .5), rr(0, 1), rr(-.5, .5)), t: 0, life: rr(1, 2), s0: .7, s1: rr(2, 3.2), a: .6, c: new THREE.Color(.05, .045, .04), heat: Math.random() < .4, rot: rr(0, 6), drag: .8, rise: .5 });
  }
  function swing(dt) {
    if (!swat) return; const S = swat, h = G.hero, B = h.bones; S.t += dt; S.arm ||= toLocal(...B.shoulderL.getWorldPosition(V()).toArray())[0] < 0 ? 'L' : 'R'; arm0 ||= ['shoulder' + S.arm, 'elbow' + S.arm, 'hand' + S.arm, 'head'].map((n) => [B[n], B[n].quaternion.clone()]); if (heli && G.enemies.includes(heli) === false && !S.end) heli.update(dt);
    if (S.t > .55 && !S.eye) { S.eye = true; const p = B.head.getWorldPosition(V()); G.audio.mechBoot(p); G.fx.flash(p, 0x7ff3ff, 90, 12, .6); G.audio.groan?.(p, .8); }
    if (S.t < 2.3) { const k = clamp((S.t - .5) / .8, 0, 1), P = S.hit ? W(-lerp(5.2, 8.4, clamp((S.t - 1.5) * 5, 0, 1)), lerp(13.4, 11, clamp((S.t - 1.5) * 4, 0, 1)), -2.4) : W(-4.7, 13.2, -.4); if (k > 0) reach(h, S.arm, P, damp(S.hit ? 26 : 9, dt)); }
    else restArm(damp(2.4, dt)); h.root.updateMatrixWorld(true);
    if (S.t > 2.4 && !S.said) { S.said = true; G.hud.say(ME, '……你自己動的？', 2, true); }
    if (S.t > 4.2) { restArm(1); const i = G.enemies.indexOf(heli); if (i >= 0) G.enemies.splice(i, 1); fleet.clear(); heli = swat = null; }
  }

  // 蒼焰伸手那兩秒，鏡頭切到車外看
  const FILM = 2.75;
  function film(camera, dt) {
    if (!swat || swat.t >= FILM || G.player.dead) { if (filming) { filming = false; G.player.frozen = false; fade('#000', 0); } return false; }
    const S = swat, k = S.t / FILM; filming = true; G.player.frozen = true; fade('#000', clamp(.9 - S.t * 6, 0, 1));
    camera.position.copy(W(lerp(-10.8, -9.2, k), lerp(12.2, 14.2, k), lerp(-13, -11, k))); const j = S.hit ? .03 * Math.exp(-(S.t - 1.5) * 2.4) : .002; camera.position.y += rr(-j, j) * 4;
    camera.lookAt(_a.copy(W(-4, 12.6, -.4)).lerp(heli ? heli.pos : _a, S.hit ? .12 * Math.exp(-(S.t - 1.5) * 3) : .16)); camera.fov = 58; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); return true;
  }
  let filming = false;

  // ================= 進駕駛艙：架子抬起來，視線從天空落到後面的路
  function rise(dt) { roll += v * dt; portal = Math.max(-900, portal - v * dt); set.scroll(roll, portal); set.turn(v * dt); chased(dt); if (rising && risen < 1) { risen = Math.min(1, risen + dt / 3.1); lay(lerp(TILT, STAND, smooth(risen))); } fleet.draw(); }
  // 架子抬起來，看見後面那隻獨眼追上來了
  function chased(dt) {
    const h = G.hound; if (!h || !rising) return; calmT = risen < .5 ? 0 : calmT + dt; h.root.visible = true; if (h.eye) h.eye.visible = true; const z = -118 + 50 * smooth(clamp((risen - .3) / .7, 0, 1)) + calmT * 7; h.root.position.copy(W(-1.5, -DECK, z)); h.animate(dt, { vel: _c.set(24, 0, 0), grounded: true, boost: 0, torsoYaw: EAST, pitch: .05, thrust: 0, aim: null, lookAt: null, lean: .35, plant: 0, stagger: 0 }); h.root.updateMatrixWorld(true); const step = Math.floor(roll / 11); if (step !== foot) { foot = step; G.audio.enemyStep?.(h.root.position, 1.6); }
  }
  let foot = 0;
  function view(s, F, camera, controls, dt) {
    const h = G.hero, pivot = h.bones.torso.localToWorld(h.cockpitLocal.clone()), tilt = lerp(TILT, STAND, smooth(risen)), out = V(-Math.cos(Math.PI / 2 - tilt), Math.sin(Math.PI / 2 - tilt), 0), a = smooth(clamp(s.seat * 1.35, 0, 1)), b = smooth(clamp((s.seat - .55) / .45, 0, 1)); if (s.power > .15) rising = true; s.hold = risen < 1 || calmT < 2.6; s.see = s.power === 1 ? smooth(clamp((risen - .45) / .4, 0, 1)) : 0; rise(dt);
    const mouth = _a.copy(pivot).addScaledVector(out, 1.5), seat = _b.copy(pivot).addScaledVector(out, .1); camera.position.lerpVectors(F.from, mouth, a).lerp(seat, b); camera.position.y += Math.sin(a * Math.PI) * .25; if (s.seat >= 1) { s.yaw = clamp(s.yaw - controls.lookX, -1, 1); s.pitch = clamp(s.pitch - controls.lookY, -.4, .5); }
    const inYaw = EAST, in0 = F.yaw + wrap(inYaw - F.yaw) * a, turn = smooth(clamp((s.seat - .45) / .55, 0, 1)), pitch = lerp(lerp(F.pitch, -.25, a), Math.PI / 2 - tilt - .12, turn) + s.pitch, yaw = in0 + Math.PI * turn + s.yaw; const j = rising && risen < 1 ? .006 : .0015; camera.rotation.set(pitch + rr(-j, j), yaw + Math.PI + rr(-j, j), .04 * Math.sin(b * Math.PI), 'YXZ');
  }
  // 畫面上的指示：機庫裡跟著車尾跑；車上打人時不指路，剩一兩個人才標出來
  function mark() {
    if (mode === 'off' || !G || G.player.dead) return; const o = G.hud.obj;
    if (mode === 'hangar') { if (first && o?.route) o.route.at(-1).set(tail - 1.2, 1.4, HANGAR.z); return; }
    const s = G.journeyState, foes = G.enemies.filter((e) => !e.dead && !e.carried && (e.aboard || e.type === 'jeep')); if (stage === 0 || stage === 1 && s.cut) G.hud.obj = null;
    if (foes.length && foes.length < 3 && !queue.length) for (const e of foes) G.hud.pins.push({ p: _a.copy(e.pos).setY(e.pos.y + 1.1).clone(), h: 1 }); if (heli && !heli.dead) G.hud.pins.push({ p: heli.aim, h: 1.9 });
  }
  // 讀取畫面後面先把材質編好
  function warm(g, on) { if (on) { prepare(g); if (set) { fleet.root.visible = tunnel.visible = set.root.visible = set.belt.visible = true; set.scroll(roll, 120); pool[0].root.visible = true; } } else if (set && mode === 'off') { fleet.root.visible = tunnel.visible = set.root.visible = pool[0].root.visible = false; } }
  function update(dt, g, done) {
    G = g; if (!set) return; if (mode === 'hangar') chase(dt, done); else if (mode === 'ride') ridden(dt, done);
  }
  // 隧道裡把天光、陽光壓下來
  function light(scene, w) { if (mode !== 'ride' || shade < .004) return; const k = shade; scene.environmentIntensity *= 1 - .62 * k; w.hemi.intensity = lerp(w.hemi.intensity, .32, k); w.sun.intensity *= 1 - .97 * k; scene.fog.density = lerp(scene.fog.density, .0062, k); scene.fog.color.lerp(_fog, k); G.fx.setFog(scene.fog.color, scene.fog.density); }
  const _fog = new THREE.Color(.11, .06, .025);
  const api = { remain: () => left(), send: (o) => call([o], 0),
    reset, hide, prepare, warm, mark, update, act, light, view, film, get filming() { return filming; }, boom, jump, clear, seek(k, cut) { if (cut) G.journeyState.cut = true; aboard = true; ride(k); }, get active() { return mode === 'ride'; }, get mode() { return mode; }, get aboard() { return aboard; }, get set() { return set; }, get shade() { return mode === 'ride' ? shade : 0; }, get timeScale() { return mode === 'ride' ? slow : 1; }, get stage() { return stage; }, get tail() { return tail; }, get rolling() { return first; }, get heli() { return heli; }, get jeeps() { return jeeps; }, get queue() { return queue; }, get risen() { return risen; }, get portal() { return portal; }, set portal(z) { portal = z; }, get swat() { return swat; }, get left() { return left(); },
    // 存檔時主角記在機庫門口，讀檔才不會落在地圖外
    get keep() { return mode === 'ride' ? V(32, 0, 56) : null; }, get hatch() { return mode === 'ride' ? W(0, PLATE.y, PLATE.z1 - .5) : null; },
    route: () => [[5.1, 0, 8.4], [5.2, 5, 2], [5.2, PLATE.y, -3.6], [0, PLATE.y, -3.4]].map(([x, y, z]) => { const p = toWorld(x, y, z); return [p[0], p[2], p[1]]; }),
  };
  return api;
}
void HATCH; void FEET; void LIFT;
