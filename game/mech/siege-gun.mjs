// 第 4 關的攻城砲：山崖上的砲台，搶下來自己開。
//   buildSiegeGun＝模型；GunSeat＝坐上去之後的操作、鏡頭、敵人一波一波（encounter.js 的 gun 區交給它）
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BATTERY, RIVAL, SHELL, VOLLEYS, clampAim, blastAt, lead } from './siege-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const _a = V(), _b = V(), _c = V(), _d = V(), UP = V(0, 1, 0);

// ---------------------------------------------------------------- 模型：砲口朝 +z
function parts() {
  const bag = { paint: [], steel: [], dark: [], mark: [], lamp: [] };
  const put = (k, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); g = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); bag[k].push(g); };
  const box = (k, w, h, d, x, y, z, rx, ry, rz) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const a = Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), b = Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i); uv.setXY(i, a / 5, b / 5); } put(k, g, x, y, z, rx, ry, rz); };
  const tube = (k, r0, r1, l, x, y, z, rx = 0, rz = 0, n = 28) => { const g = new THREE.CylinderGeometry(r1, r0, l, n), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r0 * 1.2, uv.getY(i) * l / 5); put(k, g, x, y, z, rx, 0, rz); };
  return { bag, put, box, tube };
}
function lathe(k, P, pts, y, z, n = 40) {   // pts：[沿砲管的位置, 半徑]
  const g = new THREE.LatheGeometry(pts.map(([l, r]) => new THREE.Vector2(r, l)), n), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, p.getY(i) / 5);
  P.put(k, g, 0, y, z, Math.PI / 2);
}
function meshes(bag, M, group) { for (const k in bag) if (bag[k].length) { const m = new THREE.Mesh(mergeGeometries(bag[k]), M[k]); m.castShadow = m.receiveShadow = k !== 'lamp'; group.add(m); } }

export function buildSiegeGun(world, scene, { x, z, deck, pivot, yaw = 0, hue = 0x4c5346 }) {
  const rub = world.A?.rubN || null;
  const std = (o) => new THREE.MeshStandardMaterial({ normalMap: rub, normalScale: new THREE.Vector2(.35, .35), ...o });
  const M = { paint: std({ color: hue, metalness: .35, roughness: .62 }), steel: std({ color: 0x8b9298, metalness: .88, roughness: .34 }), dark: std({ color: 0x24282b, metalness: .7, roughness: .5 }), mark: std({ color: 0xb8791e, metalness: .3, roughness: .6 }), lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .5, .12) }) };
  const root = new THREE.Group(), turn = new THREE.Group(), cradle = new THREE.Group(), slide = new THREE.Group(); root.name = 'siege-gun';
  root.position.set(x, deck, z); turn.add(cradle); cradle.add(slide); cradle.position.y = pivot; root.add(turn); scene.add(root);
  { // 砲床：軌道環、螺栓
    const P = parts(); P.tube('dark', 13.4, 13, .9, 0, .45, 0, 0, 0, 56); P.tube('steel', 11.6, 11.6, .5, 0, 1.1, 0, 0, 0, 56);
    for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14; P.tube('steel', .28, .28, .45, Math.sin(a) * 12.5, 1.05, Math.cos(a) * 12.5, 0, 0, 6); }
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .3; P.box('mark', 3.2, .16, .5, Math.sin(a) * 15, .1, Math.cos(a) * 15, 0, a, 0); }
    meshes(P.bag, M, root);
  }
  { // 旋轉座：側板、斜盾、梯子、彈藥架
    const P = parts(); P.tube('paint', 10.9, 10.4, 1.5, 0, 2, 0, 0, 0, 44); P.box('dark', 12, .8, 20, 0, 3, -2);
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape([[-7, 0], [6.5, 0], [5, 4], [2.6, 10.2], [-2.4, 10.2], [-5.6, 4.4]].map(([a, b]) => new THREE.Vector2(a, b)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelSize: .22, bevelThickness: .22, bevelSegments: 2 }); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5);
      g.translate(0, 0, -.75); P.put('paint', g, s * 4.7, 2.8, 0, 0, -Math.PI / 2, 0);
      P.tube('steel', 1.5, 1.5, 1.1, s * 6, pivot, 0, 0, Math.PI / 2, 24); P.tube('dark', .8, .8, 1.5, s * 6.2, pivot, 0, 0, Math.PI / 2, 16);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P.tube('dark', .16, .16, 1.3, s * 6.1, pivot + Math.sin(a) * 1.15, Math.cos(a) * 1.15, 0, Math.PI / 2, 6); }
      P.box('paint', .5, 8.5, 5.2, s * 7.6, 7.2, 4.6, -.24, s * .38, 0); P.box('dark', .2, 6.6, .3, s * 7.95, 7.2, 5.1, -.24, s * .38, 0);
      P.box('dark', 2, 2.6, 5, s * 6.8, 4.6, -5.6); P.box('mark', 2.06, .3, 5.06, s * 6.8, 5.6, -5.6);
      for (let i = 0; i < 9; i++) P.box('steel', 1.2, .1, .1, s * 6.6, 3.4 + i * .8, -8.3);
      for (const q of [-.6, .6]) P.box('steel', .1, 7, .1, s * 6.6 + q, 6.4, -8.3);
      P.tube('dark', .34, .34, 7, s * 3.3, 5.6, 5.4, .75); P.tube('steel', .2, .2, 5, s * 3.3, 7.6, 7.2, .75);
    }
    for (let i = 0; i < 4; i++) { P.tube('steel', .75, .75, 3.6, -11.4, 3.6 + i * 1.62, -2.6, Math.PI / 2, 0, 20); P.tube('mark', .76, .2, 1.4, -11.4, 3.6 + i * 1.62, -.1, Math.PI / 2, 0, 20); }
    P.box('paint', 2.4, .4, 6, -11.4, 2.6, -2); for (const q of [-4.8, .6]) P.box('paint', 2.2, 7, .3, -11.4, 6, q); P.box('dark', 9, .5, 7, 0, 2.6, -15.4); for (const q of [-1, 1]) P.box('steel', .22, 2.6, 6.4, q * 4.4, 4, -15.4);
    P.box('lamp', .5, .5, .3, 0, 12.6, -6.4);
    meshes(P.bag, M, turn);
  }
  { // 搖架：反後座筒、滑軌
    const P = parts(); P.box('paint', 6.4, 1.4, 17, 0, -2.6, 1.5); P.box('dark', 5.2, .5, 18, 0, -1.7, 2.2);
    for (const s of [-1, 1]) { P.tube('steel', .8, .8, 19, s * 2.3, 2.7, 3, Math.PI / 2, 0, 20); P.tube('dark', 1.05, 1.05, 2.4, s * 2.3, 2.7, 9.6, Math.PI / 2, 0, 20); P.tube('dark', 1.05, 1.05, 3.4, s * 2.3, 2.7, -4.6, Math.PI / 2, 0, 20); P.box('steel', .6, .7, 17, s * 3, -1.1, 2); }
    P.box('paint', 7.2, 2, 2.2, 0, 2.2, 6); P.box('paint', 7.2, 2, 2.2, 0, 2.2, -2.8);
    meshes(P.bag, M, cradle);
  }
  { // 砲管：砲尾、套箍、散熱環、砲口制退器
    const P = parts(); lathe('dark', P, [[-9.4, 0], [-9.4, 2.4], [-8.6, 2.9], [-4.2, 2.9], [-3.8, 2.6]], 0, 0); P.box('dark', 6, 5.4, 3.4, 0, 0, -7); P.box('steel', 3.6, 3.6, .9, 0, 0, -9.3); P.tube('steel', .3, .3, 5.6, 3.5, 1.2, -7.4, 0, 0, 12);
    lathe('paint', P, [[-4, 2.6], [8, 2.5], [8.4, 2.3], [20, 2.02], [20.3, 1.8], [44, 1.42]], 0, 0); lathe('steel', P, [[7.6, 2.56], [7.7, 2.72], [9, 2.7], [9.1, 2.3]], 0, 0); lathe('steel', P, [[19.4, 2.1], [19.5, 2.26], [20.6, 2.22], [20.7, 1.8]], 0, 0);
    for (let i = 0; i < 9; i++) lathe('dark', P, [[24 + i * 1.15, 1.7], [24.02 + i * 1.15, 1.98], [24.5 + i * 1.15, 1.98], [24.52 + i * 1.15, 1.7]], 0, 0, 28);
    lathe('steel', P, [[43.6, 1.44], [44, 2.25], [46.2, 2.35], [46.3, 1.5], [47.3, 1.5], [47.4, 2.35], [49.4, 2.3], [49.5, 1.5], [50.4, 1.5], [50.5, 2.2], [52, 2.05], [52, 1.12], [49, 1.1]], 0, 0); lathe('dark', P, [[51.4, 1.1], [44, 1.05], [43, 0]], 0, 0, 20);
    for (const s of [-1, 1]) for (const l of [46.8, 50]) P.box('dark', .5, 1.6, .9, s * 1.7, 0, l);
    P.box('mark', .12, 1.1, 3, 2.62, 0, 4); P.box('mark', .12, 1.1, 3, -2.62, 0, 4);
    meshes(P.bag, M, slide);
  }
  const muzzle = new THREE.Object3D(); muzzle.position.z = 52.5; slide.add(muzzle);
  let kick = 0, vk = 0;
  const G = {
    root, turn, cradle, slide, muzzle, M, pivot: V(x, deck + pivot, z), yaw, pitch: 0, dead: false,
    aim(yw, pt) { G.yaw = yw; G.pitch = pt; turn.rotation.y = yw; cradle.rotation.x = -pt; },
    fire() { vk = 74; },
    update(dt) { vk += (-kick * 60 - vk * 6.5) * dt; kick = clamp(kick + vk * dt, -.4, 7.5); slide.position.z = -kick; },
    mouth(out = V()) { root.updateMatrixWorld(true); return muzzle.getWorldPosition(out); },
    dir(out = V()) { return out.set(Math.sin(G.yaw) * Math.cos(G.pitch), Math.sin(G.pitch), Math.cos(G.yaw) * Math.cos(G.pitch)); },
    wreck() { G.dead = true; for (const k of ['paint', 'steel', 'mark']) M[k].color.multiplyScalar(.16); M.lamp.color.setScalar(0); cradle.rotation.x = .34; slide.position.z = -4; slide.rotation.y = .1; },
    dispose() { root.removeFromParent(); root.traverse((o) => o.geometry?.dispose()); for (const k in M) M[k].dispose(); },
  };
  G.aim(yaw, .04); return G;
}

// ---------------------------------------------------------------- 坐上去
export class GunSeat {
  constructor(enc, past = false) {
    this.enc = enc; this.C = enc.C; this.site = this.C.world.mountainSite; this.on = false; this.k = 0; this.t = 0; this.wave = -1; this.cd = 0; this.shots = []; this.units = []; this.pending = 0; this.marker = V(BATTERY.x, BATTERY.deck + 16, BATTERY.z);
    this.shake = 0; this.done = false; this.rivalHits = 0; this.rivalT = 0; this.waveT = this.endT = 0; this.near = false; this.gunT = 0; this.waypoints = []; this.gauges = []; this.site?.arm(); this.gun = this.site?.guns[0]; this.rival = this.site?.guns[1];
    if (past) { this.done = true; this.gun?.wreck(); this.rival?.wreck(); }   // 從後面的檢查點繼續：兩門砲早就爛了
  }
  get hint() { return '跳上巨砲'; }
  get score() { return this.near && !this.done ? 'siege' : null; }
  // HUD：任務一行、裝填條、要打的東西
  get objective() {
    const k = VOLLEYS[this.wave]?.kind, n = this.pending + this.units.filter((u) => !u.e.dead).length;
    return { title: k === 'duel' ? '打爛對面的巨砲' : k === 'depot' ? '轟掉彈藥庫' : k ? '剩下 ' + n : '巨砲到手', hint: '' };
  }
  hudData() {
    const G = this.gauges, r = clamp(1 - this.cd / SHELL.reload, 0, 1), W = this.waypoints; G.length = W.length = 0; G.push({ label: '裝填', sub: r >= 1 ? '開火' : '', v: r, col: r >= 1 ? 'gr' : 'am' });
    if (this.wave === 4) { G.push({ label: '敵砲', sub: '', v: 1 - this.rivalHits / RIVAL.hits, col: 'rd', alert: this.warned }); if (!this.rival.dead) W.push({ name: '敵方巨砲', position: this.marker, col: 'rd', on: true }); }
    if (this.wave === 3 && this.depot?.st === 0) W.push({ name: '彈藥庫', position: this.depotAt ??= V(this.depot.cx, this.depot.gy + 16, this.depot.cz), col: 'am', on: true });
  }
  seat(out) { const f = this.gun.yaw; return out.set(BATTERY.x - Math.sin(f) * 16, BATTERY.deck + 2.8, BATTERY.z - Math.cos(f) * 16); }
  // ---- 每一幀：回傳 true＝打完了
  update(dt) {
    const C = this.C, p = C.player; this.t += dt; this.gun.update(dt); this.rival.update(dt); this.shake *= Math.exp(-5 * dt);
    this.flyShots(dt);
    if (this.done) return !this.on;
    if (!this.on) {
      this.approach(dt);
      if (Math.hypot(p.pos.x - BATTERY.x, p.pos.z - BATTERY.z) < 30 && p.pos.y > BATTERY.deck - 2 && p.pos.y < BATTERY.deck + 46 && !C.cq?.exec) this.mount();
      return false;
    }
    this.k = Math.min(1, this.k + dt / .7); this.cd -= dt; this.hudData();
    this.steer(dt);
    if (this.wave < 0) { if (this.k >= 1 && (this.waveT += dt) > .5) this.next(); return false; }
    this.waveT += dt; const W = VOLLEYS[this.wave]; let left = this.pending;
    for (const u of this.units) { if (u.e.dead || u.e.gone) continue; left++; u.move(dt); }
    if (W.kind === 'duel') { this.duel(dt); if (this.rivalHits >= RIVAL.hits && (this.endT += dt) > 2.6) this.leave(); return false; }
    if (W.kind === 'depot' && !this.depotDown) { const b = this.depot; if (!b || b.st !== 0) this.blowDepot(); return false; }
    if (!left && (this.endT += dt) > (W.kind === 'depot' ? 2.2 : 1)) this.next();
    return false;
  }
  // 搶到之前，這門砲正在打你：燈越來越亮，亮到底就開火
  approach(dt) {
    const C = this.C, g = this.gun, d = Math.hypot(C.player.pos.x - BATTERY.x, C.player.pos.z - BATTERY.z);
    if (!this.near) { if (d > 470) return; this.near = true; this.enc.state = 'fight'; this.enc.reinforce(this.enc.cur.waves[0]); C.say('巨砲', '躲過砲擊，跳上去', 3, 'am'); }
    const to = C.hero.bones.torso.getWorldPosition(V()), v = _b.subVectors(to, g.pivot), m = 1 - Math.exp(-2.4 * dt);
    g.aim(g.yaw + wrap(Math.atan2(v.x, v.z) - g.yaw) * m, clamp(g.pitch + (Math.atan2(v.y, Math.hypot(v.x, v.z)) - g.pitch) * m, -.9, .6));
    if (d < 62) { this.gunT = 0; g.M.lamp.color.setRGB(3, .5, .12); return; }   // 貼到砲台底下它就打不到你
    this.gunT += dt; const k = this.gunT / 4.4; g.M.lamp.color.setRGB(3 + 10 * k * (.6 + .4 * Math.sin(this.t * 26 * k)), .5, .12);
    if (k > .72 && !this.warned) { this.warned = true; C.audio.alert('lock'); }
    if (k >= 1) { this.gunT = 0; this.warned = false; const from = g.mouth(V()), q = lead(from, to, C.player.vel), dir = V(q.x, q.y, q.z).sub(from).normalize(); g.fire(); this.blastFx(from, dir); this.shots.push({ p: from.clone(), d: dir, t: 0, mine: false, dmg: 1500, trail: 0 }); }
  }
  mount() {
    const C = this.C, p = C.player; this.on = true; this.k = 0; this.warned = false; this.shots.length = 0; this.enc.state = 'fight'; this.enc.queue.length = 0; this.gun.M.lamp.color.setRGB(.2, 2.4, .5); this.from = p.pos.clone(); p.flying = false; p.vel.set(0, 0, 0); p.dashT = 0; const a = clampAim(BATTERY.yaw, -.03); p.yaw = a.yaw; p.pitch = a.pitch; this.cd = 1;
    for (const e of C.enemies.slice()) if (!e.dead) e.vehicle ? C.damageEnemy(e, 1e6, 0, e.pos.clone(), UP, true) : C.flee(e);
    C.audio.land?.(1.2); C.audio.servo?.(1); C.audio.ui('confirm'); C.cockpit.kick('land', 1); C.lines([['零號', '這門砲，我要了。', true]], true);
  }
  leave() {
    const C = this.C, p = C.player; this.done = true; this.on = false; this.shots.length = 0;
    for (const u of this.units) if (!u.e.dead) C.damageEnemy(u.e, 1e6, 0, u.e.pos.clone(), UP, true);
    // 砲管過熱炸開，蒼焰順勢彈出去
    const at = this.gun.pivot.clone(); this.gun.wreck(); C.fx.explosion(at, 3.4); C.fx.explosion(at.clone().add(V(0, 5, 0)), 2.2); C.audio.explosion(at, 2); C.fx.smokeColumn?.(at, 40);
    p.pos.set(BATTERY.x + 14, BATTERY.deck + 26, BATTERY.z - 34); p.grounded = false; p.flying = true; p.flightCut = false; p.flightAltitude = p.pos.y; p.vel.set(Math.sin(p.yaw) * 74, 10, Math.cos(p.yaw) * 74); p.en = 100;
    C.slowmo = Math.max(C.slowmo, .7); C.cockpit.kick('qb', 2); C.lines([['零號', '砲管燒掉了。剩下的我自己來。', true]], true);
  }
  // 主迴圈先問這裡：上了砲就只剩轉、開砲、防護罩
  pilot(dt, inp) {
    if (this.C.dead) return inp;
    this.trigger = !!inp.fire;
    return Object.assign({}, inp, { lookX: inp.lookX * .62, lookY: inp.lookY * .62, mx: 0, my: 0, fire: false, lockHold: false, lockRelease: false, qb: false, boost: false, jump: false, hover: false, flight: false, descend: false, cannon: false, od: false, view: false });
  }
  steer(dt) {
    const C = this.C, p = C.player, a = clampAim(p.yaw, p.pitch); p.yaw = a.yaw; p.pitch = a.pitch;
    this.seat(_a); p.pos.lerpVectors(this.from, _a, ease(this.k)); p.pos.y += Math.sin(Math.PI * this.k) * 5; p.vel.set(0, 0, 0); p.grounded = this.k > .95; p.flying = false; p.flightAltitude = p.pos.y; p.en = 100;
    this.aim(); const v = _b.subVectors(this.at, this.gun.pivot), y = Math.atan2(v.x, v.z), q = Math.atan2(v.y, Math.hypot(v.x, v.z)), m = 1 - Math.exp(-(this.k < 1 ? 4 : 16) * dt);
    this.gun.aim(this.gun.yaw + wrap(y - this.gun.yaw) * m, this.gun.pitch + (q - this.gun.pitch) * m);
    if (this.trigger && this.cd <= 0 && this.k >= 1) this.fire();
  }
  view(out) { const p = this.C.player; return out.set(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch)); }
  eye(out) { const y = this.C.player.yaw; return out.copy(this.gun.pivot).add(_c.set(-Math.sin(y) * 41 - Math.cos(y) * 5, 17.5, -Math.cos(y) * 41 + Math.sin(y) * 5)); }
  // 準心指到哪裡；旁邊有敵人就算好提前量吸過去
  aim() {
    const C = this.C, w = C.world, o = this.eye(V()), d = this.view(V()); let best = null, bs = SHELL.assist;
    for (const e of C.enemies) {
      if (e.dead || e.gone) continue; const q = e.pos, L = _a.set(q.x - o.x, q.y + 3 - o.y, q.z - o.z).length(), g = Math.acos(clamp(_a.dot(d) / L, -1, 1)); if (g < bs) { bs = g; best = e; }
    }
    if (this.wave === 4 && !this.rival.dead) { _a.subVectors(this.rival.pivot, o); if (Math.acos(clamp(_a.dot(d) / _a.length(), -1, 1)) < SHELL.assist * 1.2) { this.at = this.rival.pivot.clone(); return; } }
    if (this.wave === 3 && this.depot?.st === 0) { const b = this.depot; _b.set(b.cx, b.gy + 6, b.cz); _a.subVectors(_b, o); if (Math.acos(clamp(_a.dot(d) / _a.length(), -1, 1)) < SHELL.assist * 1.2) { this.at = _b.clone(); return; } }
    if (best) { const q = lead(this.gun.pivot, { x: best.pos.x, y: best.pos.y + (best.kind === 'heli' ? 1 : 2), z: best.pos.z }, best.vel); this.at = V(q.x, q.y, q.z); return; }
    let t = 60; for (; t < 2200; t += 14) { _a.copy(o).addScaledVector(d, t); if (_a.y < w.height(_a.x, _a.z)) break; } this.at = _a.copy(o).addScaledVector(d, t).clone();
  }
  fire() {
    const C = this.C, g = this.gun, from = g.mouth(V()), dir = _d.subVectors(this.at, from).normalize().clone(); this.cd = SHELL.reload; g.fire(); this.shake = 1;
    this.shots.push({ p: from.clone(), d: dir, t: 0, far: from.distanceTo(this.at), mine: true, trail: 0 });
    this.blastFx(from, dir); C.cockpit.kick('fire', 2.2); C.stats.shots++;
  }
  blastFx(from, dir) {
    const C = this.C, F = C.fx; F.muzzle(from, dir, 'cannon'); F.explosion(from, 1.9); F.explosion(_a.copy(from).addScaledVector(dir, 13).clone(), 1.3); F.muzzle(_a.copy(from).addScaledVector(dir, 5), dir, 'cannon'); C.audio.cannon(from); C.audio.cannonFire?.(.5); C.audio.explosion(from, 1.7);
    const s = _b.crossVectors(dir, UP).normalize(); for (const k of [-1, 1]) F.muzzle(_a.copy(from).addScaledVector(dir, -4), _c.copy(s).multiplyScalar(k), 'cannon');
    for (let i = 0; i < 6; i++) { const a = i * 1.05; F.dust(_a.set(from.x + Math.sin(a) * 13, BATTERY.deck + .5, from.z + Math.cos(a) * 13), 2.2); }
  }
  flyShots(dt) {
    const C = this.C, w = C.world;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const S = this.shots[i]; let left = SHELL.speed * dt, hit = null; S.t += dt;
      while (left > 0 && !hit) {
        const L = Math.min(left, 9), q = _a.copy(S.p).addScaledVector(S.d, L); left -= L;
        if (S.mine) { for (const e of C.enemies) if (!e.dead && !e.gone && _b.copy(e.pos).setY(e.pos.y + (e.kind === 'heli' ? 1 : 3)).distanceTo(q) < (e.kind === 'heli' ? 11 : 8)) { hit = q.clone(); break; } if (!hit && !this.rival.dead && this.rival.pivot.distanceTo(q) < 15) hit = q.clone(); }
        else if (C.hero.bones.torso.getWorldPosition(_b).distanceTo(q) < 13) hit = q.clone();
        if (!hit) { const r = w.raycast(S.p, q, null); if (r >= 0) hit = V().lerpVectors(S.p, q, r); else if (q.y < w.height(q.x, q.z)) hit = q.clone().setY(w.height(q.x, q.z)); }
        S.p.copy(q);
      }
      if ((S.trail -= dt) < 0) { S.trail = .012; C.fx.trail(S.p); C.fx.tracer?.(_b.copy(S.p).addScaledVector(S.d, -26), S.p); }
      if (hit || S.t > 4) { this.shots.splice(i, 1); if (hit) this.burst(hit, S); }
    }
  }
  burst(at, S) {
    const C = this.C, w = C.world, F = C.fx;
    if (!S.mine) {   // 敵方砲彈：就在鏡頭旁邊炸，火球小一點才不會整片白
      F.explosion(at, 1.9); F.dust(at, 4); C.audio.explosion(at, 2.2); C.cockpit.kick('land', 1.4); this.shake = 1; if (C.player.pos.distanceTo(at) < (S.dmg ? 24 : 46)) C.hurt(S.dmg ?? RIVAL.dmg, at, 'shell'); return;
    }
    F.explosion(at, 5.6); for (let i = 0; i < 4; i++) C.events.push({ t: .05 + i * .06, fn: () => { const a = i * 1.6 + 1, r = rr(14, 26); F.explosion(V(at.x + Math.sin(a) * r, at.y + rr(2, 10), at.z + Math.cos(a) * r), rr(1.6, 2.6)); } }); F.dust(at, 6); C.audio.explosion(at, 2.4);
    this.shake = Math.max(this.shake, .5); w.blast(at, 30, 16); w.stomp?.(at.x, at.z, 15, S.d.x, S.d.z);
    if (this.wave === 3 && this.depot?.st === 0 && Math.hypot(at.x - this.depot.cx, at.z - this.depot.cz) < 42) w.blast(_c.set(this.depot.cx, this.depot.gy + 5, this.depot.cz), 60, 900);
    let n = 0; for (const e of C.enemies.slice()) { if (e.dead || e.gone) continue; const k = blastAt(e.pos.distanceTo(at)); if (k <= 0) continue; const was = e.dead; C.damageEnemy(e, e.apMax * 1.6 * k, 400 * k, e.chest?.(V()) || e.pos.clone(), S.d, true); if (!was && e.dead) n++; }
    if (n) C.stats.hits++; if (n >= 3) { C.note(`一砲 ${n} 台`, 'am'); C.slowmo = Math.max(C.slowmo, .45); C.hitstop = Math.max(C.hitstop, .06); }
    if (this.wave === 4 && !this.rival.dead && this.rival.pivot.distanceTo(at) < RIVAL.r) this.hitRival(at);
  }
  // ---- 敵人
  next() {
    this.wave++; this.waveT = this.endT = 0; this.units = []; const W = VOLLEYS[this.wave], C = this.C; C.say(W.say[0], W.say[1], 2.6, 'am'); C.audio.ui('wave');
    if (W.kind === 'road') this.column(W); else if (W.kind === 'air') this.flight(W.n); else if (W.kind === 'walk') this.charge(W);
    else if (W.kind === 'depot') { this.depot = this.enc.findBld(62, -1146); this.depotDown = false; this.column(W); }
    else { this.flight(W.air); this.rivalT = 3; this.rival.M.lamp.color.setRGB(3, .5, .12); }
  }
  add(kind, x, z, move) { const C = this.C, e = C.spawn(kind, 0, 1, { x, z, tx: x, tz: z + 50, ground: true }); e.frontActor = { pose: null }; e.dropping = false; e.los = true; const u = { e, move: null }; u.move = (dt) => move(u, e, dt); this.units.push(u); return e; }
  spot(s, out) { const P = this.enc.E.pts, E = this.enc.E; s = clamp(s, 0, E.len); let i = 1; while (i < P.length - 1 && P[i].s < s) i++; const a = P[i - 1], b = P[i], u = clamp((s - a.s) / (b.s - a.s || 1), 0, 1); out.x = a.x + (b.x - a.x) * u; out.z = a.z + (b.z - a.z) * u; out.dx = (b.x - a.x) / (b.s - a.s || 1); out.dz = (b.z - a.z) / (b.s - a.s || 1); return out; }
  column(W) {
    const C = this.C, base = this.enc.cur.s, q = {};
    for (let i = 0; i < W.n; i++) {
      const row = i >> 1, side = i % 2 ? 4.6 : -4.6; let s = base + W.from + row * W.gap + (i % 2) * 7; this.spot(s, q); const stop = base + 200 + row * 22; let fire = rr(2.5, 6);
      const e = this.add('tank', q.x + q.dz * side, q.z - q.dx * side, (u, v, dt) => {
        const run = s > stop; if (run) s -= W.speed * dt; this.spot(s, q); const x = q.x + q.dz * side, z = q.z - q.dx * side, y = C.world.height(x, z), yaw = Math.atan2(-q.dx, -q.dz);
        v.vel.set(-q.dx * (run ? W.speed : 0), 0, -q.dz * (run ? W.speed : 0)); v.pos.set(x, y, z); v.yaw += wrap(yaw - v.yaw) * Math.min(1, dt * 3); v.speed = run ? W.speed : 0;
        const pc = C.hero.bones.torso.getWorldPosition(_b), dx = pc.x - x, dz = pc.z - z, d = Math.hypot(dx, dz); v.tYaw += wrap(Math.atan2(dx, dz) - v.yaw - v.tYaw) * Math.min(1, dt * 2); v.elev += (clamp(Math.atan2(pc.y - y - 2, d), -.1, .38) - v.elev) * Math.min(1, dt * 2);
        if (run && Math.random() < dt * 5) C.fx.trackDust?.(v.pos, _a.set(-q.dx, 0, -q.dz), 1); C.audio.vehicleLoop?.(v.id, v.pos, 'tank', .8);
        if ((fire -= dt) < 0) { fire = rr(6, 10); C.vehicles.tankFire(v, pc.clone(), d); }
      });
      e.yaw = Math.atan2(-q.dx, -q.dz); e.tYaw = 0;
    }
  }
  // 機甲貼著谷底衝過來，左右閃，近了就停下來對你開火
  charge(W) {
    const C = this.C, q = {}, base = this.enc.cur.s; this.pending = W.n;
    // 一台接一台從谷底冒出來，不擠在同一幀生成
    for (let i = 0; i < W.n; i++) C.events.push({ t: .1 + i * .45, fn: () => {
      this.pending--; if (this.done || this.wave !== 2) return;
      const kind = i % 3 === 1 ? 'heavy' : 'grunt', lane = ((i * 5) % W.n - (W.n - 1) / 2) * 9, stop = base + 170 + (i % 4) * 26, ph = i * 1.9; let s = base + W.from + i * 15, fire = rr(1.5, 4), burst = rr(0, 2);
      this.spot(s, q); const e = this.add(kind, q.x + lane, q.z, (u, v, dt) => {
        const run = s > stop && v.stagT <= 0; burst -= dt; if (burst < -1.1) burst = rr(1, 2.4); const fast = burst < 0, sp = W.speed * (kind === 'heavy' ? .85 : 1) * (fast ? 2.1 : 1); if (run) s -= sp * dt;
        this.spot(s, q); const side = lane + Math.sin(this.waveT * 1.3 + ph) * 13, x = q.x - q.dz * side, z = q.z + q.dx * side, y = C.world.support(x, z, 2, v.pos.y + 4);
        v.vel.set((x - v.pos.x) / Math.max(dt, .001), 0, (z - v.pos.z) / Math.max(dt, .001)); if (v.vel.lengthSq() > 4900) v.vel.setLength(70); v.pos.set(x, Math.max(y, C.world.height(x, z)), z); v.grounded = true; v.airborne = false;
        const aim = C.hero.bones.torso.getWorldPosition(_b), face = Math.atan2(aim.x - x, aim.z - z); v.face += wrap(face - v.face) * Math.min(1, dt * 5); v.stagT = Math.max(0, v.stagT - dt); v.lastHit += dt; v.thrust = run && fast ? 1 : 0;
        v.m.animate(dt, { vel: v.vel, grounded: true, clearance: 0, boost: run && fast ? 1 : 0, torsoYaw: v.face, pitch: 0, thrust: v.thrust, lookAt: aim, aim, lean: .15, stagger: v.stagT, groundAt: v.groundAt });
        if (run && fast && Math.random() < dt * 8) C.fx.dust(v.pos, 1.4);
        if ((fire -= dt) < 0) { fire = rr(3, 5.5); v.warn = 1; C.shell(v, (v.components?.cannon?.muzzle || v.m.muzzle).getWorldPosition(V()), aim.clone(), 250, 380); }
      });
      e.pos.set(q.x + lane, C.world.height(q.x + lane, q.z), q.z); e.vel.set(0, 0, 0); e.grounded = true; e.boostT = 0; e.entry = null; e.face = Math.atan2(-q.dx, -q.dz); C.fx.dust(e.pos, 3);
    } });
  }
  flight(n) {
    const C = this.C;
    for (let i = 0; i < n; i++) {
      const lane = (i - (n - 1) / 2) * 34, ph = i * 1.7, r0 = 1000 + Math.abs(lane) * 1.4; let r = r0, fire = rr(3, 6), last = V();
      const e = this.add('heli', 40 + lane, BATTERY.z - r0, (u, v, dt) => {
        r = Math.max(330 + (i % 3) * 46, r - 58 * dt); const T = this.waveT; last.copy(v.pos);
        v.pos.set(50 + lane + Math.sin(T * .55 + ph) * 34, 62 + (i % 3) * 13 + Math.sin(T * .8 + ph) * 11, BATTERY.z - r + Math.cos(T * .4 + ph) * 18); if (dt > 0) v.vel.subVectors(v.pos, last).divideScalar(dt).clampLength(0, 90);
        v.yaw = Math.atan2(BATTERY.x - v.pos.x, BATTERY.z - v.pos.z); v.pitch = r > 380 ? .2 : .04; v.roll = clamp(-Math.cos(T * .55 + ph) * .28, -.3, .3); v.rotA += dt * 23; v.tailA += dt * 61; C.audio.vehicleLoop?.(v.id, v.pos, 'heli', .9);
        if ((fire -= dt) < 0) { fire = rr(4, 7); C.shell(v, v.chest(V()), C.hero.bones.torso.getWorldPosition(V()), 250, 330); }
      });
      e.pos.set(50 + lane, 70, BATTERY.z - r0); e.state = 'alive';
    }
  }
  blowDepot() {
    const C = this.C; this.depotDown = true; const b = this.depot, o = b ? V(b.cx, b.gy + 8, b.cz) : V(62, 8, -1146); C.slowmo = Math.max(C.slowmo, .8); C.note('彈藥庫 引爆', 'am');
    for (let i = 0; i < 16; i++) C.events.push({ t: .12 + i * .16, fn: () => { const a = i * 2.4, r = 8 + i * 5.5, q = V(o.x + Math.sin(a) * r, 0, o.z + Math.cos(a) * r); q.y = C.world.height(q.x, q.z) + rr(2, 14); C.fx.explosion(q, rr(2.4, 4.6)); C.audio.explosion(q, 2); this.shake = Math.max(this.shake, .45); for (const e of C.enemies.slice()) if (!e.dead && e.pos.distanceTo(q) < 46) C.damageEnemy(e, 1e6, 0, e.pos.clone(), UP, true); } });
    C.fx.smokeColumn?.(o, 90);
  }
  duel(dt) {
    const C = this.C, R = this.rival; this.marker.copy(R.pivot).setY(R.pivot.y + 14); if (R.dead) return;
    const from = R.mouth(V()), to = C.hero.bones.torso.getWorldPosition(V()), v = _b.subVectors(to, R.pivot), y = Math.atan2(v.x, v.z), q = Math.atan2(v.y, Math.hypot(v.x, v.z)); R.aim(R.yaw + wrap(y - R.yaw) * (1 - Math.exp(-1.6 * dt)), R.pitch + (q - R.pitch) * (1 - Math.exp(-1.6 * dt)));
    this.rivalT += dt; const k = this.rivalT / RIVAL.charge; R.M.lamp.color.setRGB(3 + 9 * k * (.6 + .4 * Math.sin(this.t * 26 * k)), .5, .12);
    if (k > .62 && !this.warned) { this.warned = true; C.audio.alert('lock'); C.audio.cannonCharge?.(RIVAL.charge * .38); C.note('敵砲裝填完成　F 防護罩', 'rd'); }
    if (k >= 1) { this.rivalT = 0; this.warned = false; const d = to.clone().sub(from).normalize(); R.fire(); this.shots.push({ p: from.clone(), d, t: 0, mine: false, trail: 0 }); C.fx.muzzle(from, d, 'cannon'); C.fx.explosion(from, 2.4); C.audio.explosion(from, 1.6); }
  }
  hitRival(at) {
    const C = this.C, R = this.rival; this.rivalHits++; this.rivalT = Math.min(this.rivalT, RIVAL.charge * .3); this.warned = false; C.hitstop = Math.max(C.hitstop, .08); C.fx.explosion(R.pivot.clone(), 3);
    if (this.rivalHits < RIVAL.hits) { C.note('命中 ' + this.rivalHits + '／' + RIVAL.hits, 'am'); return; }
    R.wreck(); C.slowmo = Math.max(C.slowmo, 1.1); C.say('敵砲 擊毀', '', 2.4, 'am'); C.fx.smokeColumn?.(R.pivot, 90);
    for (let i = 0; i < 12; i++) C.events.push({ t: .1 + i * .17, fn: () => { const q = R.pivot.clone().add(V(rr(-22, 22), rr(-16, 12), rr(-22, 22))); C.fx.explosion(q, rr(2.4, 4.4)); C.audio.explosion(q, 1.8); } });
  }
  // ---- 鏡頭：砲尾後上方，開砲會震
  camera(cam) {
    const p = this.C.player, lim = clampAim(p.yaw, p.pitch); p.yaw = lim.yaw; p.pitch = lim.pitch;
    const o = this.eye(V()), d = this.view(V()), k = ease(this.k); if (this.k < 1) { if (!this.camFrom) this.camFrom = cam.position.clone(); o.lerpVectors(this.camFrom, o, k); }
    const q = this.t * 60, s = this.shake; o.addScaledVector(d, -s * 2.4); cam.position.copy(o); cam.position.x += Math.sin(q * 1.7) * .5 * s; cam.position.y += Math.sin(q * 2.3 + 1) * .5 * s;
    cam.up.copy(UP); cam.lookAt(_a.copy(cam.position).addScaledVector(d, 100)); cam.rotateZ(Math.sin(q * 1.9) * .008 * s); const fov = 70 - 26 * k + s * 3; if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
