// 第一章「廢鐵場」：跟黑犬搶零件 → 廢鐵幫來搶 → 爬上龍門吊，用磁鐵抓廢鐵砸人 → 老大的抓斗機 → 兩個人坐在巨手上看夕陽
import * as THREE from 'three';
import { Stage, memoryGrade } from './stage.mjs';
import { loadPack, solo } from './scrap.mjs';
import { buildYard } from './yard.mjs';
import { moveBox } from './hull.mjs';
import { Crane, CRANE, homing, fall, fallTime } from './crane.mjs';
import { RACE, pace, GANTRY, LADDER, WAVES, GATES, BOSS, CRUSHER, HAND, HUNT, RAID } from './yard-plan.mjs';
import { LINES } from './script.mjs';
import { LOOKS } from '../zero/human.js';
import { TYPES } from '../zero/ai.js';
import { createAlly } from '../lastline/ally.mjs?v=4';
import { createGroundVehicleModel } from '../zero/vehicle-model.mjs';
import { carMaterials } from '../zero/props.js';
void memoryGrade;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), ease = (k) => k * k * (3 - 2 * k), _a = V(), _b = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
// 廢鐵幫：生鏽的拼裝護甲、髒布；黑犬那時還是破夾克
Object.assign(LOOKS.trooper, { armor: 0x6b4a30, cloth: 0x4c4234, accent: 0x9a6a22, under: 0x1c1814, eye: [1.6, .8, .2] }); Object.assign(LOOKS.officer, { armor: 0x7d5a26, cloth: 0x37302a, accent: 0x3a2a1c, under: 0x18130f, eye: [2.2, 1.0, .2] }); Object.assign(LOOKS.dog, { armor: 0x33302c, cloth: 0x3f3a33, accent: 0x5a4a38, under: 0x14110e, eye: [.10, .10, .10] });
Object.assign(TYPES.trooper, { hp: 120, dmg: 7, acc: .05, nades: .25 });

export async function build(ctx) {
  const { G, scene, solid, surf, models, kit, renderer, step, base, end } = ctx, { fx, audio, hud, player } = G; void kit;
  const stage = await Stage.load(renderer, scene, 'ember', base), rock = await Promise.all(['diff', 'nor'].map((k) => new THREE.TextureLoader().loadAsync(new URL(`../assets/asphalt_${k}.jpg`, base).href).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (k === 'diff') t.colorSpace = THREE.SRGBColorSpace; return t; }))); step(.1); const pack = await loadPack(new URL('./assets/yard.bin', base).href); step(.1);
  const ground = { map: rock[0], normalMap: rock[1] }, Y = buildYard({ scene, solid, pack, surf, models, tex: ground, fog: stage.fog }); step(.1);
  for (const b of [[-59, 59, -94, -92], [-59, -7, 92, 94], [7, 59, 92, 94], [-60, -53, -94, 94], [53, 60, -94, 24], [53, 60, 38, 94]]) solid.add({ x0: b[0], x1: b[1], z0: b[2], z1: b[3], y0: 5.9, y1: 40, mat: 'metal', noRay: true, noFloor: true });
  const dog = createAlly(G), S = { at: 'race', t: 0, queue: [], wave: 0, score: [0, 0], got: [false, false, false], run: null, said: new Set(), kills: 0, slow: 1, slowT: 0, combo: 0, comboT: 0, film: 0 };
  // ---- 三個零件
  const brass = new THREE.MeshStandardMaterial({ color: 0xc08a3a, roughness: .32, metalness: .9 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: .5, metalness: .8 }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.5, .4) }), parts = RACE.parts.map((P, i) => {
    const g = new THREE.Group(), put = (geo, m, y = 0, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
    if (i === 0) { put(new THREE.CylinderGeometry(.1, .1, .34, 16), brass, .2); put(new THREE.CylinderGeometry(.13, .13, .05, 16), dark, .03); put(new THREE.CylinderGeometry(.13, .13, .05, 16), dark, .38); }
    else if (i === 1) { put(new THREE.BoxGeometry(.34, .3, .42), dark, .15); put(new THREE.CylinderGeometry(.15, .15, .1, 18), brass, .16, Math.PI / 2).position.z = .25; for (let k = 0; k < 10; k++) { const t = put(new THREE.BoxGeometry(.05, .05, .1), brass, .16 + Math.sin(k * .628) * .17); t.position.x = Math.cos(k * .628) * .17; t.position.z = .25; } }
    else { put(new THREE.SphereGeometry(.17, 20, 14), glow, .24); for (const r of [0, 1, 2]) { const o = put(new THREE.TorusGeometry(.22, .035, 8, 24), brass, .24); o.rotation.set(r === 1 ? Math.PI / 2 : 0, r === 2 ? Math.PI / 2 : 0, 0); } }
    g.position.set(...P.p); g.scale.setScalar(1.5); scene.add(g); return g; });
  // ---- 龍門吊：小車、兩段鋼索、磁鐵、地上的落點
  const trolley = solo(pack.trolley, Y.mat, '吊車小車'), magnet = solo(pack.magnet, Y.mat, '電磁鐵'); Y.root.add(trolley, magnet); const ropes = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 6), dark); m.castShadow = true; m.frustumCulled = false; Y.root.add(m); return m; });
  const spot = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: .55, depthWrite: false, fog: false })); spot.userData.noAO = true; spot.visible = false; Y.root.add(spot);
  // ---- 幫派的卡車、老大的抓斗機
  const trucks = Array.from({ length: 6 }, (_, i) => { const m = createGroundVehicleModel('patrol', { materials: carMaterials() }); m.root.visible = false; scene.add(m.root); return { kind: 'truck', model: m, mesh: m.root, i, on: false, p: V(), yaw: 0, r: 2.3, h: 2, mass: 2, gone: true }; });
  for (const t of trucks) t.hull = { alive: true, take(dmg, p) { if (!t.on || C.seat) return; t.hp -= dmg; G.stats.hits++; G.lastHit = G.t; audio.hitmark(t.hp <= 0 ? 'kill' : 'hit'); hud.marker(t.hp <= 0 ? 'kill' : 'armor'); if (t.hp <= 0) wreck(t); } };
  const boss = (() => { const root = new THREE.Group(), lower = solo(pack.clawBase, Y.mat, '抓斗機底盤'), upper = new THREE.Group(), boom = new THREE.Group(), claw = solo(pack.claw, Y.mat, '抓斗'); upper.add(solo(pack.clawBody, Y.mat, '抓斗機')); upper.position.y = 1.35; const arm = solo(pack.clawBoom, Y.mat, '吊臂'); boom.add(arm); boom.position.set(.55, 2.3, -.9); claw.position.set(0, .5, -6.8); boom.add(claw); upper.add(boom); for (const s of [-1.42, -.62]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.2, 3) })); o.position.set(s, 2.55, -1.98); upper.add(o); } root.add(lower, upper); root.visible = false; Y.root.add(root); return { kind: 'boss', root, upper, boom, claw, p: V(), yaw: 0, r: 3, h: 4.4, mass: 3.4, gone: true, on: false, layers: BOSS.layers, state: 'off', t: 0, atk: 0 }; })();
  const shotGeo = pack.bale1, bales = Array.from({ length: 3 }, () => { const g = solo(shotGeo, Y.mat, '丟過來的車磚'); g.visible = false; Y.root.add(g); return { g, on: false, p: V(), v: V(), t: 0 }; });

  // ---- 搬得動的東西
  const loads = [...Y.loads, ...trucks, boss]; for (const l of loads) { l.home = { p: l.p.clone(), yaw: l.yaw }; l.tilt = 0; }
  const show = (l, rx = 0, rz = 0) => { _q.setFromEuler(_e.set(rx, l.yaw, rz)); if (l.kind === 'boss') { l.root.position.copy(l.p); l.root.quaternion.copy(_q); } else if (l.mesh) { l.mesh.position.copy(l.p); l.mesh.quaternion.copy(_q); } else l.batch.set(l.id, l.p, _q); };
  const unbox = (l) => { if (l.box) { l.box.dead = true; l.box = null; } };
  const rebox = (l) => { unbox(l); const c = Math.abs(Math.cos(l.yaw)), s = Math.abs(Math.sin(l.yaw)), hx = l.kind === 'bale' ? .85 : .9, hz = l.kind === 'bale' ? .62 : 2.1, ex = hx * c + hz * s, ez = hx * s + hz * c; l.box = solid.add({ x0: l.p.x - ex, x1: l.p.x + ex, y0: l.p.y, y1: l.p.y + l.h, z0: l.p.z - ez, z1: l.p.z + ez, mat: 'metal', obb: { cx: l.p.x, cz: l.p.z, hx, hz, ry: l.yaw } }); if (l.hull) l.box.obj = l.hull; };
  const inPit = (p, m = 0) => Math.abs(p.x - CRUSHER.x) < 4.2 + m && Math.abs(p.z - CRUSHER.z) < 2.6 + m;
  const crane = new Crane({ x: GANTRY.xMax, z0: GANTRY.zMin, z1: GANTRY.zMax }, {
    loads: () => loads.filter((l) => !l.gone && (l.kind !== 'boss' || l.state === 'limp') && (l.kind !== 'truck' || l.stopped)), floor: (x, z) => solid.floorAt(x, z, 6),
    onGrab(l) { unbox(l); audio.hit(l.p, 'metal'); audio.collapse?.(l.p, .35, .7); G.shake(.12); fx.spray(V(l.p.x, l.p.y + l.h, l.p.z), UP, 10, [3, 2, .8]); if (l.kind === 'boss') hud.note('丟進壓車機！', '#ffcf8a'); },
    onDrop(l) { const T = fallTime(Math.max(.1, l.p.y), CRANE.fall), foes = G.enemies.filter((e) => !e.dead && e.s).map((e) => e.pos); if (boss.on && boss.state !== 'limp' && l !== boss) foes.unshift(boss.p); const k = l === boss ? homing(l.p, l.v, [CRUSHER], T, 5) : homing(l.p, l.v, foes, T); l.v.x += k.x; l.v.z += k.z; l.spin = rr(-.5, .5); audio.swap(); },
    onSlam(x, y, z, hit) { const p = V(x, y, z); audio.impact?.(p, 'metal'); G.shake(clamp(hit / 60, .1, .4)); fx.puff(p, [.5, .42, .32], 2); crush(p, 1.7, .5); },
  });
  // 壓到人：正下方直接倒，旁邊被震開
  function crush(p, r, power) {
    let n = 0; for (const e of G.enemies) { if (e.dead) continue; const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z); if (d > r + 2.6 * power || Math.abs(e.pos.y - p.y) > 3) continue; const dir = _a.subVectors(e.pos, p).setY(0).normalize().clone().setY(.5); if (e.shield) e.shieldHit(999, dir, p); if (e.damage(d < r ? 9999 : 110 * power, dir, 'blast', p)) n++; }
    if (n) { S.combo += n; S.comboT = 1.6; G.stats.kills += n; G.lastHit = G.t; audio.hitmark('kill'); hud.marker('kill'); if (S.combo > 1) hud.note(`一次 ${S.combo} 個`, '#ffcf8a'); if (n > 1) { S.slow = .32; S.slowT = .3; } } return n;
  }
  function land(l, hit) {
    const p = l.p.clone(), k = clamp(hit / 22, .3, 1.4) * Math.min(1.4, l.mass); l.air = false; audio.collapse?.(p, .55 * k, 1.1); audio.hit(p, 'metal'); G.shake(.34 * k * (1 - Math.min(.8, p.distanceTo(G.playerEye) / 60)));
    for (let i = 0; i < 9; i++) { const a = i * .7, d = V(Math.cos(a), .25, Math.sin(a)); fx.smoke.add({ p: p.clone().addScaledVector(d, l.r * .7), v: d.multiplyScalar(rr(3, 7) * k), t: 0, life: rr(.8, 1.7), s0: .4, s1: rr(1.4, 2.4), a: .5, c: new THREE.Color(.46, .37, .27), rot: a, drag: 3, rise: .2 }); } fx.spray(p.clone().add(V(0, .4, 0)), UP, 16, [3.4, 1.8, .5]);
    if (l === boss) { if (inPit(p, 1.2)) { toPit(); return; } show(l); return; }
    if (boss.on && boss.state !== 'limp' && Math.hypot(boss.p.x - p.x, boss.p.z - p.z) < l.r + 3) hurtBoss(p);
    crush(p, l.r + .8, k); for (const b of solid.near(p.x, p.z, l.r + 1.2, []).slice()) if (b.obj) G.destruct.hit(b.obj, 900, p.clone(), V(0, -1, 0));
    for (const t of trucks) if (t !== l && t.on && Math.hypot(t.p.x - p.x, t.p.z - p.z) < l.r + 2) wreck(t);
    if (l.kind === 'truck') wreck(l); else if (inPit(p, -.4)) { l.p.set(p.x, .2, p.z); show(l); rebox(l); } else { show(l, rr(-.05, .05), rr(-.05, .05)); rebox(l); }
  }
  // 開動的車每一格搬一次碰撞盒；舊的從格子裡拿掉，不會越積越多
  function slide(t) { const old = t.box, c = Math.abs(Math.cos(t.yaw)), d = Math.abs(Math.sin(t.yaw)), ex = .95 * c + 2.3 * d, ez = .95 * d + 2.3 * c; t.box = moveBox(solid, old, { x0: t.p.x - ex, x1: t.p.x + ex, y0: t.p.y, y1: t.p.y + t.h, z0: t.p.z - ez, z1: t.p.z + ez, mat: 'metal', obj: t.hull, noMove: true, noFloor: true, obb: { cx: t.p.x, cz: t.p.z, hx: .95, hz: 2.3, ry: t.yaw } }); }
  function wreck(t) { if (!t.on) return; S.wrecks++; t.on = false; audio.vehicleStop?.('gang' + t.i); t.gone = true; t.air = false; unbox(t); if (crane.held === t) crane.held = null; G.destruct.explode(t.p.clone().add(V(0, 1, 0)), 1.5); t.model.update({ destroyed: true }); t.mesh.position.y = Math.max(0, solid.floorAt(t.p.x, t.p.z, t.p.y + .5)); }

  // ---- 敵人進場：從大門跑進來，或坐卡車來
  function spawnWave(w) { w.foes.forEach(([type, gate], i) => { const g = GATES[gate]; S.queue.push({ t: .3 + i * .45, go: () => G.spawn({ type, x: g[0] + (gate ? rr(-1, 3) : rr(-5, 5)), z: g[1] + (gate ? rr(-4, 4) : rr(-1, 4)), yaw: gate ? -Math.PI / 2 : Math.PI, alert: true }) }); }); for (let i = 0; i < (w.trucks || 0); i++) S.queue.push({ t: 1.5 + i * 4, go: () => sendTruck(i) }); if (w.boss) S.queue.push({ t: 5, go: startBoss }); }
  const LANES = [[[0, 98], [0, 78], [-6, 66]], [[72, 31], [46, 31], [21, 34]], [[0, 98], [2, 74], [9, 56]]];
  const CHARGE = [[[0, 98], [0, 72], [-7, 21]], [[72, 31], [44, 31], [14, 21]], [[0, 98], [5, 74], [8, 24]]];   // 用槍打的那一段：直直衝到巨手前面
  function sendTruck(i) { const t = trucks.find((q) => !q.on && !q.fresh) || trucks.find((q) => !q.on); if (!t) return; t.fresh = true; const set = S.at === 'raid' ? CHARGE : LANES, L = set[(i + S.wave) % set.length]; Object.assign(t, { on: true, gone: false, stopped: false, path: L, at: 0, v: S.at === 'raid' ? RAID.speed : 9, air: false, hp: RAID.hp }); t.p.set(L[0][0], 0, L[0][1]); t.yaw = Math.atan2(L[1][0] - L[0][0], L[1][1] - L[0][1]); t.model.update({ destroyed: false }); t.mesh.visible = true; show(t); }
  function driveTrucks(dt) {
    for (const t of trucks) { if (!t.on || t.stopped) continue; const n = t.path[t.at + 1], dx = n[0] - t.p.x, dz = n[1] - t.p.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), last = t.at === t.path.length - 2; t.yaw += Math.atan2(Math.sin(want - t.yaw), Math.cos(want - t.yaw)) * (1 - Math.exp(-dt * 3)); const v = last ? Math.min(t.v, 1 + d * 1.6) : t.v; t.p.x += dx / d * Math.min(d, v * dt); t.p.z += dz / d * Math.min(d, v * dt); show(t); if (!C.seat) { slide(t); for (const l of loads) if (!l.gone && l.kind !== 'truck' && l !== boss) { const ex = l.p.x - t.p.x, ez = l.p.z - t.p.z, e = Math.hypot(ex, ez); if (e < 3.2 && e > .01) { if (e < 2.7) { audio.impact?.(l.p, 'metal'); fx.spray(l.p.clone().setY(.7), UP, 12, [4, 2, .6]); } l.p.x = clamp(l.p.x + ex / e * (3.3 - e), -21, 21); l.p.z = clamp(l.p.z + ez / e * (3.3 - e), 13, 66); l.yaw += .25; show(l); rebox(l); } } if (Math.hypot(t.p.x - player.pos.x, t.p.z - player.pos.z) < 2.7 && player.pos.y < 1.5 && (t.rammed || 0) < G.t) { t.rammed = G.t + 1.5; G.hurt(45, t.p.clone()); G.shake(.6); player.vel.x += dx / d * 9; player.vel.z += dz / d * 9; } } audio.vehicleLoop?.('gang' + t.i, t.p, 'truck', .6);
      if (d < .8) { if (!last) t.at++; else { t.stopped = true; if (C.seat) rebox(t); else { slide(t); t.box.noMove = t.box.noFloor = false; } audio.vehicleStop?.('gang' + t.i); for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; G.spawn({ type: 'trooper', x: t.p.x + Math.cos(t.yaw) * s * 1.9, z: t.p.z - Math.sin(t.yaw) * s * 1.9, yaw: t.yaw, alert: true }); } } } }
  }
  // ---- 核心被搶走：打到最南邊拿回來，再打回巨手
  const men = (list, alert) => { for (const [type, x, z, y] of list) G.spawn({ type, x, z, y: y || 0, yaw: alert ? Math.atan2(player.pos.x - x, player.pos.z - z) : rr(-.5, .5), alert, post: !!y }); };
  function startHunt() { S.got[2] = false; S.back = -1; parts[2].visible = true; parts[2].position.set(...HUNT.core); say('stolen'); hud.note('核心被搶走了！', '#ffb08a'); dog.follow(); to('hunt'); men(HUNT.foes); }
  function startRaid() { S.wave = 0; S.wrecks = 0; C.checkpoint = 'raid'; to('raid'); say('raid'); raid(0); }
  const raid = (i) => { const w = RAID.waves[i]; S.wave = i; spawnWave({ foes: w.foes }); for (let k = 0; k < w.trucks; k++) S.queue.push({ t: 1 + k * 3.2, go: () => sendTruck(k) }); };
  // ---- 老大
  function startBoss() { Object.assign(boss, { on: true, gone: false, air: false, layers: BOSS.layers, state: 'enter', t: 0, atk: 2.5 }); boss.p.set(0, 0, 97); boss.yaw = 0; boss.root.visible = true; boss.root.scale.setScalar(1.2); say('boss'); }
  function hurtBoss(p) { if (boss.state === 'stun') return; boss.layers--; boss.state = 'stun'; boss.t = 0; G.lastHit = G.t; hud.marker('armor'); audio.explosion(p, .5); if (boss.layers > 0) spawnWave({ foes: [['trooper', 1], ['trooper', 1], ['trooper', 0]] }); fx.explode(p.clone().add(V(0, 2, 0)), .8); G.shake(.4); S.slow = .35; S.slowT = .35; if (boss.layers <= 0) { boss.state = 'limp'; hud.note('吸起來！', '#ffcf8a'); audio.alarm?.(false); } }
  function throwBale() { const b = bales.find((q) => !q.on); if (!b) return; const from = boss.claw.getWorldPosition(V()).add(V(0, -2.5, 0)), to = G.playerEye.clone().add(V(crane.vx * .6, 0, crane.vz * .6)), T = 1.25; b.on = true; b.g.visible = true; b.t = 0; b.T = T; b.p.copy(from); b.v.copy(to).sub(from).divideScalar(T); b.v.y += .5 * CRANE.g * T; audio.enemyBeam ? audio.hit(from, 'metal') : 0; fx.flare(from, new THREE.Color(4, 1.6, .4), 1.2, .3); }
  function updateBoss(dt) {
    const b = boss; if (!b.on) return; b.t += dt; const tx = clamp(crane.x, -15, 5), tz = clamp(crane.z + 8, 26, 60);
    if (b.state === 'enter' || b.state === 'hunt') { const dx = tx - b.p.x, dz = (b.state === 'enter' ? 58 : tz) - b.p.z, d = Math.hypot(dx, dz); if (d > 1.5) { const v = b.state === 'enter' ? 7 : BOSS.speed; b.p.x += dx / d * v * dt; b.p.z += dz / d * v * dt; } if (b.state === 'enter' && b.p.z < 60) { b.state = 'hunt'; }
      const face = Math.atan2(-(crane.x - b.p.x), -(crane.z - 8 - b.p.z)); b.yaw += Math.atan2(Math.sin(face - b.yaw), Math.cos(face - b.yaw)) * (1 - Math.exp(-dt * 1.8)); b.atk -= dt; if (b.atk < 0) { b.atk = BOSS.throwEvery; throwBale(); }
      audio.vehicleLoop?.('claw', b.p, 'tank', .9); for (const l of loads) if (l !== b && !l.gone && !l.air && l !== crane.held) { const ex = l.p.x - b.p.x, ez = l.p.z - b.p.z, e = Math.hypot(ex, ez); if (e < 3.9 && e > .01) { l.p.x += ex / e * (3.9 - e); l.p.z += ez / e * (3.9 - e); l.p.x = clamp(l.p.x, -19, 19); l.p.z = clamp(l.p.z, 14, 65); show(l); if (l.kind !== 'truck' || l.stopped) rebox(l); } } }
    if (b.state === 'stun' && b.t > BOSS.stun) { b.state = 'hunt'; b.t = 0; b.atk = 1.2; }
    const wind = b.state === 'hunt' || b.state === 'enter' ? clamp(1.1 - b.atk, 0, 1) : 0, sag = b.state === 'limp' ? 1 : b.state === 'stun' ? .5 : 0; b.boom.rotation.x += ((.25 + wind * .55 - sag * .75) - b.boom.rotation.x) * (1 - Math.exp(-dt * 5)); b.claw.rotation.x = -b.boom.rotation.x + Math.sin(G.t * 2.1) * .1; b.upper.rotation.y = Math.sin(G.t * .9) * .12 * (1 - sag); b.upper.rotation.z = b.state === 'stun' ? Math.sin(G.t * 30) * .02 : sag * .06;
    if (b.layers < BOSS.layers && Math.random() < dt * 9 * (BOSS.layers - b.layers)) fx.smoke.add({ p: b.p.clone().add(V(rr(-1, 1), 3.4, rr(-1, 1))), v: V(rr(-.3, .3), 1.6, rr(-.3, .3)), t: 0, life: 2, s0: .5, s1: 2, a: .5, c: new THREE.Color(.07, .06, .055), rot: rr(0, 6), rise: .5 });
    if (b.state === 'pit') { const k = clamp(b.t / 2.6, 0, 1), s = 1 - .72 * ease(k); b.p.set(CRUSHER.x, .25, CRUSHER.z); b.root.position.copy(b.p); b.root.rotation.set(0, Math.PI / 2, 0); b.root.scale.set(1.1, 1.1 - .4 * k, s * 1.1); Y.ram.position.x = Y.ramX - ease(k) * 4.4; G.shake(dt * 2.5); if (Math.random() < dt * 26) fx.spray(b.p.clone().add(V(rr(-2, 2), rr(1, 3), rr(-1.4, 1.4))), UP, 8, [4, 2, .6]); if (k >= 1) { b.state = 'done'; G.destruct.explode(b.p.clone().add(V(0, 2, 0)), 2.2); b.root.visible = false; b.on = false; b.gone = true; audio.vehicleStop?.('claw'); audio.music('clear'); for (const e of G.enemies) if (!e.dead) e.damage(9999, V(0, 0, 1), 'blast', b.p); to('won'); } }
  }
  function toPit() { boss.state = 'pit'; boss.t = 0; boss.air = false; crane.held = null; audio.collapse?.(boss.p, 1, 2.6); S.slow = .5; S.slowT = .6; }
  function updateBales(dt) { for (const b of bales) { if (!b.on) continue; b.t += dt; b.v.y -= CRANE.g * dt; b.p.addScaledVector(b.v, dt); b.g.position.copy(b.p); b.g.rotation.x += dt * 5; b.g.rotation.z += dt * 3; const d = b.p.distanceTo(G.playerEye); if (d < 2.6) { b.on = b.g.visible = false; G.hurt(BOSS.dmg, b.p.clone()); G.shake(.6); audio.collapse?.(b.p, .5, .8); fx.spray(b.p, UP, 20, [4, 2, .6]); } else if (b.p.y < 0 || b.t > 4) { b.on = b.g.visible = false; fx.puff(b.p, [.46, .37, .27], 3); audio.hit(b.p, 'metal'); } } }

  // ---- 台詞：同一句只說一次
  const say = (k) => { if (S.said.has(k)) return; S.said.add(k); hud.say(...LINES[k], 2.8, true); };
  const to = (at) => { S.at = at; S.t = 0; };
  // ---- 黑犬賽跑
  function runner(dt) {
    const r = S.run, s = dog.s, list = RACE.dog; if (!r) return; if (r.i >= list.length - 1) { s.vel.set(0, 0, 0); s.mode = 'patrol'; s.yaw = s.aimYaw = Math.atan2(player.pos.x - s.pos.x, player.pos.z - s.pos.z); s.update(dt); dog.drape(dt); return; }
    const a = list[r.i], b = list[r.i + 1], ax = a.p[0], az = a.p[2], dx = b.p[0] - ax, dz = b.p[2] - az, L = Math.hypot(dx, dz), v = (r.wait > 0 ? 0 : pace(s.pos.z - player.pos.z)) * (b.hop ? 1.08 : 1); r.wait -= dt; r.d += v * dt; const k = Math.min(1, r.d / L);
    s.pos.set(ax + dx * k, lerp(a.p[1], b.p[1], b.hop ? k * k : k) + (b.hop ? Math.sin(k * Math.PI) * b.hop : 0), az + dz * k); const yaw = Math.atan2(dx, dz); s.yaw += Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)) * (1 - Math.exp(-dt * 9)); s.aimYaw = s.yaw; s.vel.set(dx / L * v, 0, dz / L * v); s.mode = v > 3 ? 'run' : 'patrol'; s.crouchT = b.low ? 1 : 0; s.update(dt); dog.drape(dt); if ((r.foot += dt * v / 1.5) > 1) { r.foot -= 1; audio.trooperStep(s.pos); }
    if (r.d >= L) { r.i++; r.d -= L; RACE.parts.forEach((P, n) => { if (P.at === r.i) take(n, 1); }); }
  }
  function take(n, who) { if (S.got[n]) return; S.got[n] = true; parts[n].visible = false; S.score[who]++; audio.swap(); if (!who) fx.flare(parts[n].position.clone(), new THREE.Color(3, 2, .8), .8, .25); hud.note(`你 ${S.score[0]}：${S.score[1]} 黑犬`, who ? '#e88' : '#ffd9a0'); if (n === 2) to('hand'); }

  function seatOn(on) { C.seat = on; spot.visible = on; if (on) { player.pos.set(crane.x, 14.6, crane.z - 8.5); player.vel.set(0, 0, 0); player.yaw = 0; player.pitch = -.72; } }
  const eyeAt = () => { player.pos.set(crane.x - 3.1, 14.2, crane.z - 8.8); G.playerEye.set(player.pos.x, player.pos.y + player.eyeH, player.pos.z); };
  function recover(dt) { player.hurtT += dt; const R = player.recovery; if (player.hurtT > R.shieldDelay) { player.shield = Math.min(100, player.shield + R.shieldRate * dt); if (player.hp < 100) player.hp = Math.min(100, player.hp + 8 * dt); } }
  function rig() { const h = crane.hook; Y.gantry.position.z = crane.z; trolley.position.set(crane.x, 17, crane.z); magnet.position.set(h.x, h.y + 2.1, h.z); magnet.rotation.set(clamp(crane.sz * .03, -.4, .4), 0, clamp(-crane.sx * .03, -.4, .4)); const a = _a.set(crane.x, 17.6, crane.z), b = _b.set(h.x, h.y + 2.7, h.z); ropes.forEach((m, i) => { const o = i ? .35 : -.35; m.position.copy(a).add(b).multiplyScalar(.5); m.position.x += o; m.scale.y = a.distanceTo(b); m.quaternion.setFromUnitVectors(UP, a.clone().sub(b).normalize()); }); }

  function resetYard() { crane.reset(-14, GANTRY.z); for (const l of loads) { l.air = false; l.gone = l.kind === 'truck' || l.kind === 'boss'; l.on = false; l.p.copy(l.home.p); l.yaw = l.home.yaw; if (l.kind === 'truck') { l.mesh.visible = false; unbox(l); } else if (l.kind === 'boss') { l.root.visible = false; l.root.scale.setScalar(1); l.state = 'off'; } else { show(l); rebox(l); } } for (const t of trucks) t.fresh = false; for (const b of bales) b.on = b.g.visible = false; Y.ram.position.x = Y.ramX; for (let i = 0; i < trucks.length; i++) { audio.vehicleStop?.('gang' + i); } audio.vehicleStop?.('claw'); rig(); }
  const start = (p, yaw) => { player.reset(V(...p), yaw); G.playerEye.copy(player.eye); };
  const C = {
    stage, raceDog: RACE.dog, memory: { tint: [1.10, .985, .79], fade: .30 }, cast: ['trooper', 'officer', 'shield'], armed: false, seat: false, film: false, checkpoint: 'start', get timeScale() { return S.slowT > 0 ? S.slow : 1; }, state: S, crane, boss, loads, dog, trucks, yard: Y,
    enter(at) {
      S.queue.length = 0; S.wave = 0; S.slowT = S.combo = 0; S.run = null; S.film = 0; C.seat = C.film = false; spot.visible = false; resetYard(); G.mate = dog; dog.show(true); dog.arm(false); dog.s.crouchT = 0; player.setRecovery({ healthFloor: 100, healthRate: 9 }); parts.forEach((p, i) => { S.got[i] = !!at && at !== 'start'; p.visible = !S.got[i]; p.position.set(...RACE.parts[i].p); }); S.wrecks = 0;
      if (!at || at === 'start') { S.said.clear(); S.score = [0, 0]; C.armed = false; C.checkpoint = 'start'; start(RACE.start.p, 0); S.run = { i: 0, d: 0, foot: 0, wait: 1.2 }; dog.s.pos.set(...RACE.dog[0].p); dog.s.yaw = dog.s.aimYaw = dog.s.bodyYaw = 0; to('race'); return; }
      dog.arm(true); C.armed = true; C.checkpoint = at; if (at === 'ground') { start([0, 0, 13], 0); dog.place(V(-3, 0, 14), 0); dog.follow(); to('ground'); spawnWave(WAVES.ground[0]); }
      else if (at === 'hunt') { start([0, 0, 13], Math.PI); dog.place(V(-3, 0, 14), Math.PI); startHunt(); } else if (at === 'raid') { start([0, 0, 13], 0); dog.place(V(-3, 0, 14), 0); dog.follow(); startRaid(); }
      else if (at === 'end') { ending(); } else { dog.place(V(-17, 0, 22), 0); dog.go(V(-17, 0, 22), { near: 1 }); crane.reset(-12, GANTRY.z); seatOn(true); S.wave = at === 'boss' ? WAVES.crane.length - 1 : 0; to('crane'); spawnWave(WAVES.crane[S.wave]); }
    },
    leave() { audio.vehicleStop?.('claw'); C.film = C.seat = false; dog.show(false); },
    update(dt, ctl) {
      S.t += dt; if (S.slowT > 0) S.slowT -= dt / (S.slow || 1); if ((S.comboT -= dt) < 0) S.combo = 0; for (let i = S.queue.length - 1; i >= 0; i--) if ((S.queue[i].t -= dt) <= 0) S.queue.splice(i, 1)[0].go();
      const alive = G.enemies.reduce((n, e) => n + !e.dead, 0) + S.queue.length, P = player.pos; G.objText = ''; G.unarmed = C.seat ? 1 : C.armed ? 0 : 2;
      if (S.at === 'race') { runner(dt); if (S.t > 1.4) say('race'); if (!player.dead) RACE.parts.forEach((q, n) => { if (!S.got[n] && Math.hypot(q.p[0] - P.x, q.p[2] - P.z) < 1.7 && Math.abs(q.p[1] - P.y) < 1.6) take(n, 0); }); for (const p of parts) p.rotation.y += dt * .8; G.objText = '搶在黑犬前面'; }
      else if (S.at === 'hand') { runner(dt); G.objText = '到巨手那邊'; if (Math.hypot(P.x - HAND[0], P.z - HAND[2]) < 11 && S.t > 1.2) { say('hand'); C.armed = true; G.vm.refill(); C.checkpoint = 'ground'; S.run = null; dog.arm(true); dog.place(dog.s.pos.clone(), dog.s.yaw); dog.follow(); S.wave = 0; to('ground'); spawnWave(WAVES.ground[0]); } }
      else if (S.at === 'ground') { dog.update(dt); G.objText = '打退廢鐵幫'; if (!alive && S.t > 2) { if (++S.wave < WAVES.ground.length) { S.t = 0; spawnWave(WAVES.ground[S.wave]); } else { C.checkpoint = 'hunt'; startHunt(); } } }
      else if (S.at === 'hunt') {
        dog.update(dt); parts[2].rotation.y += dt * .8; const q = HUNT.core; G.objText = S.got[2] ? '帶著核心殺回去' : '搶回核心';
        if (!S.got[2] && Math.hypot(q[0] - P.x, q[2] - P.z) < 1.9) { S.got[2] = true; parts[2].visible = false; audio.swap(); fx.flare(parts[2].position.clone(), new THREE.Color(3, 2, .8), .8, .25); hud.note('拿到了！快回去', '#ffd9a0'); S.back = 0; }
        if (S.got[2]) { const w = HUNT.back[S.back]; if (w && P.z > w.at) { S.back++; men(w.foes, true); } if (P.z > HUNT.home && S.back >= HUNT.back.length) startRaid(); }
      }
      else if (S.at === 'raid') { dog.update(dt); G.objText = `打爆卡車 ${Math.min(S.wrecks, RAID.total)}／${RAID.total}`; if (S.t > 4 && !S.queue.length && !trucks.some((t) => t.on) && alive <= 1) { if (S.wave + 1 < RAID.waves.length) { S.t = 0; raid(S.wave + 1); } else if (!alive) { say('crane'); to('climb'); dog.go(V(-17, 0, 22), { near: 1, speed: 5 }); } } }
      else if (S.at === 'climb') { dog.update(dt); G.objText = '爬上吊車'; const d = Math.hypot(P.x - LADDER.x, P.z - LADDER.z); if (d < 2.4) { hud.prompt = '按 E　爬上去'; if (G.input.pressed('KeyE') || G.input.pressed('Tlock')) { S.film = 0; C.film = true; player.frozen = true; S.from = P.clone(); to('up'); audio.swap(); } } }
      else if (S.at === 'up') { dog.update(dt); S.film += dt; if (Math.floor(S.film * 3) !== Math.floor((S.film - dt) * 3)) audio.step('metal', .6); if (S.film > 2.2) { C.film = false; player.frozen = false; crane.reset(-12, GANTRY.z); seatOn(true); C.checkpoint = 'crane'; S.wave = 0; to('crane'); spawnWave(WAVES.crane[0]); hud.note('按住左鍵吸住，放開丟出去', '#ffd9a0'); } }
      else if (S.at === 'crane') { dog.update(dt); if (boss.on) G.objText = boss.state === 'limp' ? crane.held === boss ? '丟進壓車機' : '把它吸起來' : '砸爛抓斗機'; else G.objText = '砸扁廢鐵幫'; if (!alive && S.t > 3 && !trucks.some((t) => t.on && !t.stopped) && S.wave < WAVES.crane.length - 1) { S.wave++; S.t = 0; if (S.wave === WAVES.crane.length - 1) C.checkpoint = 'boss'; spawnWave(WAVES.crane[S.wave]); } }
      else if (S.at === 'won') { dog.update(dt); if (S.t > 1.6) say('win'); if (S.t > 4.6) { ctx.fade?.(1); if (S.t > 5.4) ending(); } }
      else if (S.at === 'end') { film(dt); }
      if (C.seat) {
        player.yaw -= ctl.lookX; player.pitch = clamp(player.pitch - ctl.lookY, -1.35, .6); const c = Math.cos(player.yaw), s = Math.sin(player.yaw), live = !player.dead && boss.state !== 'pit' && S.at === 'crane';
        crane.update(dt, { x: live ? ctl.my * s - ctl.mx * c : 0, z: live ? ctl.my * c + ctl.mx * s : 0, hold: live && ctl.fire }); eyeAt(); recover(dt); const l = crane.held; if (l) { l.yaw += dt * .25; show(l, clamp(crane.sz * .035, -.4, .4), clamp(-crane.sx * .035, -.4, .4)); }
        const h = crane.hook, aim = crane.nearest(); spot.position.set(h.x, solid.floorAt(h.x, h.z, 5) + .06, h.z); spot.material.color.setHex(aim || l ? 0xffd28a : 0x9a8a74); spot.material.opacity = aim || l ? .75 : .35;
      }
      for (const l of loads) if (l.air) { const f = solid.floorAt(l.p.x, l.p.z, l.p.y + .6), hit = fall(l, dt, inPit(l.p) ? .2 : f); if (hit) land(l, hit); else show(l, (l.tilt += (l.spin || 0) * dt), 0); } else l.tilt = 0;
      driveTrucks(dt); updateBoss(dt); updateBales(dt); rig();
    },
    camera(cam, dt) {
      if (C.seat) { cam.fov = 70 + G.feel.fov; const v = Math.hypot(crane.vx, crane.vz); cam.position.y += Math.sin(G.t * 9) * .012 * clamp(v / 8, 0, 1); cam.rotation.z += clamp(-crane.vx * .003, -.04, .04); }
      if (S.at === 'up') { const k = ease(clamp(S.film / 2.2, 0, 1)), y = lerp(S.from.y + 1.6, 15.8, k); cam.position.set(lerp(S.from.x, -22.3, Math.min(1, k * 2)), y + Math.sin(S.film * 9) * .05, lerp(S.from.z, GANTRY.z - 3.9, Math.min(1, k * 2))); cam.rotation.set(lerp(.55, -.5, k), Math.PI + lerp(.2, -.7, k), Math.sin(S.film * 9) * .02); void dt; }
      if (S.at === 'end') shot(cam);
    },
    title(cam, t) { cam.fov = 52; const k = t * .035; cam.position.set(-7 + Math.sin(k) * 3, 2.3, -14 + Math.sin(k * .7) * 2); cam.lookAt(-10 + Math.sin(k * .5) * 2, 6.2, 22); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); },
    pins() { const L = []; if (S.at === 'race') RACE.parts.forEach((q, n) => { if (!S.got[n]) L.push({ p: V(...q.p), h: .7 }); }); else if (S.at === 'hunt') L.push(S.got[2] ? { p: V(...HAND).setY(2), h: 1 } : { p: V(...HUNT.core), h: .7 }); else if (S.at === 'raid') { for (const t of trucks) if (t.on) L.push({ p: t.p.clone(), h: 2.8 }); } else if (S.at === 'climb') L.push({ p: V(LADDER.x, 1, LADDER.z), h: .8 }); else if (S.at === 'crane') { if (boss.on && boss.state === 'limp') L.push(crane.held === boss ? { p: V(CRUSHER.x, 3, CRUSHER.z), h: 1.5 } : { p: boss.p.clone(), h: 5 }); else if (boss.on) L.push({ p: boss.p.clone(), h: 5 }); const left = G.enemies.filter((e) => !e.dead); if (left.length && left.length < 3 && !boss.on) for (const e of left) L.push({ p: e.pos.clone(), h: 2.1 }); } return L; },
    armor: () => C.seat ? .7 : 1, music: () => S.at === 'race' || S.at === 'hand' ? 'eRace' : S.at === 'end' ? 'eTheme' : S.at === 'won' ? 'eWin' : boss.on ? 'eClaw' : 'eYard', intensity: () => S.at === 'race' ? .45 : S.at === 'crane' ? 1 : null, ground: (p) => p.y > 1 ? 'metal' : 'gravel',
  };
  // ---- 結尾：坐在巨手的掌心，太陽快下山
  const PALM = V(-.5, 4.82, 9.4);
  function ending() { G.enemies.forEach((e) => { e.s.root.visible = false; e.s.weapon.visible = false; }); C.seat = false; C.armed = false; C.film = true; spot.visible = false; player.reset(PALM.clone(), 0); player.frozen = true; dog.arm(false); dog.s.pos.copy(PALM); dog.s.vel.set(0, 0, 0); dog.s.mode = 'patrol'; dog.s.crouchT = 1; dog.s.yaw = dog.s.aimYaw = dog.s.bodyYaw = Math.atan2(stage.lightDir.x, stage.lightDir.z); ctx.fade?.(0); to('end'); }
  function film(dt) { dog.s.update(dt); dog.drape(dt, 24); if (S.t > 2.4) say('end'); if (S.t > 7.5 && !S.done) { S.done = true; end(); setTimeout(() => (S.done = false), 3000); } }
  function shot(cam) { const k = ease(clamp(S.t / 7, 0, 1)), sun = Math.atan2(stage.lightDir.x, stage.lightDir.z); const fx = Math.sin(sun), fz = Math.cos(sun), d = 2.5 - k * .35; cam.position.set(PALM.x - fx * d - fz * .85, PALM.y + 1.25, PALM.z - fz * d + fx * .85); cam.rotation.set(.06 + k * .03, sun + Math.PI + .02, 0); cam.fov = 46; }
  Y.ramX = Y.ram.position.x; resetYard(); dog.show(false); return C;
}
