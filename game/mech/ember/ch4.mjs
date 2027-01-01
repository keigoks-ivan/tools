// 第四章「撤退」：黑犬開車，你守車斗的雙管砲。追兵 → 山村接人 → 懸崖上的攻擊機 → 大機甲追車 → 打下岩石封住隧道，也把自己人關在外面
import * as THREE from 'three';
import { Stage } from './stage.mjs';
import { loadPack, solo, scrapMaterial } from './scrap.mjs';
import { buildRoad } from './road.mjs';
import { Troop } from './troop.mjs';
import { Titan } from './titan.mjs';
import { Motor } from './machines.mjs';
import { ROAD, cx, gy, slopeX, slopeY, height, TRUCK, WAVES, VILLAGE, FORT, GATE, FOE, LAST, ORDER, FROM } from './road-plan.mjs';
import { LINES } from './script.mjs';
import { LOOKS, Soldier, ik2 } from '../zero/human.js';
import { makeEnemyRifle } from '../zero/guns.js';
import { createAlly } from '../lastline/ally.mjs?v=4';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), ease = (k) => k * k * (3 - 2 * k), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), UP = V(0, 1, 0), _a = V(), _b = V();
Object.assign(LOOKS.trooper, { armor: 0x55585a, cloth: 0x3e4144, accent: 0x7a2a18, under: 0x17181a, eye: [2.6, .7, .15] }); Object.assign(LOOKS.dog, { armor: 0x474b32, cloth: 0x3c3d2a, accent: 0x5a4a38, under: 0x16150f, eye: [.10, .10, .10] }); LOOKS.landing = { armor: 0x4d5136, cloth: 0x40422e, accent: 0x50482f, under: 0x1a1912, eye: [.10, .10, .10] };
const GUN = { every: .105, dmg: 40, range: 270 }, CAR = { hp: 480, dmg: 6, speed: 92 }, AIR = { hp: 560, dmg: 6, speed: 105 }, MAN = { hp: 60, dmg: 6, speed: 95 };

export async function build(ctx) {
  const { G, scene, solid, surf, kit, renderer, step, base, end } = ctx, { fx, audio, hud, player } = G, A = (p) => new URL(p, base).href;
  const stage = await Stage.load(renderer, scene, 'snow', base), load = (p, srgb) => new THREE.TextureLoader().loadAsync(A(p)).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const [road, rock, rockN, grass, calm] = await Promise.all([load('../assets/asphalt_diff.jpg', true), load('../assets/rock_diff.jpg', true), load('../assets/rock_nor.jpg'), load('../assets/grass_diff.jpg', true), load('./assets/sand-calm.webp')]); step(.1);
  const pack = await loadPack(A('./assets/road.bin')), shore = await loadPack(A('./assets/shore.bin')); step(.1); const Y = buildRoad({ scene, solid, pack, surf, tex: { road, rock, rockN, grass, calm } }), root = Y.root; step(.1);
  const green = scrapMaterial(surf.rust, { wear: .16, panel: 1.7 }), grey = scrapMaterial(surf.rust, { wear: .13, panel: 1.9 }), big = scrapMaterial(surf.rust, { wear: .14, panel: 2.7, tint: [1.02, 1.0, .98] });
  const env0 = scene.environmentIntensity, hemi0 = stage.hemi.intensity, sun0 = stage.sun.intensity, S = { at: 'title', t: 0, said: new Set(), queue: [], wi: 0, men: [], aboard: 0, slow: 1, slowT: 0, dark: 0, seal: 0, smokes: [], smokeT: 0 };
  const say = (k) => { if (S.said.has(k)) return; S.said.add(k); hud.say(...LINES[k], 2.6, true); }, to = (at) => { S.at = at; S.t = 0; }, later = (t, go) => S.queue.push({ t, go });

  // ---- 卡車
  const T = { root: new THREE.Group(), z: 0, d: -1.0, v: 0, want: 0, spin: 0, p: V(), vel: V(), yaw: 0, bump: 0, wheels: [] }; T.root.name = '我們的卡車'; T.root.rotation.order = 'YXZ'; T.root.add(solo(pack.truck, green, '卡車')); root.add(T.root);
  for (const z of [3.15, -1.55, -3.05]) for (const s of [1, -1]) { const w = new THREE.Group(), m = solo(pack.wheel, green, '車輪'); if (s < 0) m.children[0].scale.x *= -1; w.add(m); w.position.set(s * 1.16, .64, z); w.rotation.order = 'YXZ'; T.root.add(w); T.wheels.push(w); }
  const turret = new THREE.Group(), cradle = new THREE.Group(), guns = solo(pack.tGun, green, '雙管砲'); turret.add(solo(pack.tBase, green, '砲塔')); cradle.position.y = 1.12; cradle.add(guns); turret.add(cradle); turret.position.set(...TRUCK.gun); T.root.add(turret);
  const head = new THREE.SpotLight(0xffdca8, 0, 70, .5, .7, 1.4), lamp = new THREE.PointLight(0xffc08a, 0, 16, 1.8); head.position.set(0, 1.4, 4.9); head.target.position.set(0, -.6, 26); lamp.position.set(.3, 3.6, -.2); T.root.add(head, head.target, lamp);
  const motor = new Motor(audio), gun = { yaw: Math.PI, pitch: 0, t: 0, side: 1, kick: 0, heat: 0 };
  function poseTruck(dt) {
    const z0 = T.z; T.v += clamp(T.want - T.v, -4.2 * dt, 3.6 * dt); T.z += T.v * dt; T.yaw = Math.atan(slopeX(T.z)); const k = Math.min(1, T.v / 12), t = G.t; T.hit = damp(T.hit || 0, 0, 5, dt); T.bump = T.hit * Math.sin(t * 40) * 2.4 + (Math.sin(t * 13.1) * .5 + Math.sin(t * 21.7 + 1) * .3 + Math.sin(t * 34) * .2) * k;
    const x = cx(T.z) + T.d; T.vel.set(x - T.p.x, gy(T.z) - T.p.y, T.z - z0).multiplyScalar(dt > 0 ? 1 / dt : 0); if (T.vel.length() > 40) T.vel.set(0, 0, T.v); T.p.set(x, gy(T.z), T.z); T.root.position.copy(T.p); T.root.position.y += .02 + T.bump * .022; T.root.rotation.set(-Math.atan(slopeY(T.z)) + T.bump * .006 - (T.want - T.v) * .006, T.yaw, Math.sin(t * 8.3) * .007 * k + (slopeX(T.z + 9) - slopeX(T.z)) * .28 * k);
    T.spin += T.v * dt / .64; T.wheels.forEach((w, i) => w.rotation.set(T.spin, i < 2 ? clamp((slopeX(T.z + 7) - slopeX(T.z)) * 1.6, -.4, .4) : 0, 0)); T.root.updateMatrixWorld(true);
    if (T.v > 4 && T.z < 2990 && Math.random() < dt * T.v * 1.5) { const s = Math.random() < .5 ? 1 : -1, p = V(s * 1.2, .2, -3.4).applyMatrix4(T.root.matrixWorld); fx.smoke.add({ p, v: V(s * rr(.4, 1.6), rr(.7, 2.2), T.v * .35), t: 0, life: rr(.6, 1.3), s0: .25, s1: rr(.9, 1.9), a: .34, c: new THREE.Color(.62, .66, .72), rot: rr(0, 6), drag: 2, rise: .2 }); }
  }
  const local = (x, y, z, out = V()) => out.set(x, y, z).applyMatrix4(T.root.matrixWorld);

  // ---- 你的雙管砲：滑鼠轉 360 度，按住就連射
  const bad = [];   // 這一刻打得到的東西：{p, r, hit(點, 傷害)}
  function trace(o, d) {
    const w = solid.ray(o, d, GUN.range); let t = w ? w.t : GUN.range, best = null; for (const b of bad) { const x = _a.subVectors(b.p, o), k = x.dot(d); if (k < 2 || k > t + b.r) continue; const off = Math.sqrt(Math.max(0, x.lengthSq() - k * k)); if (off < b.r) { const q = k - Math.sqrt(b.r * b.r - off * off) * .8; if (q < t) { t = q; best = b; } } } return { t, w: best ? null : w, b: best };
  }
  function shoot() {
    gun.side *= -1; gun.kick = 1; gun.heat = Math.min(1, gun.heat + .12); G.stats.shots++; const d = G.aimDir.clone(); d.x += rr(-.0025, .0025); d.y += rr(-.0025, .0025); d.normalize(); const m = V(gun.side * .21, .02, 2.35).applyMatrix4(cradle.matrixWorld), h = trace(G.playerEye, d), e = G.playerEye.clone().addScaledVector(d, h.t);
    fx.beam(m, e, 'rifle'); fx.muzzle(m, d, [6, 3.4, 1.2], true); audio.mg(m); G.shake(.025); guns.children[0].position.z = -.07;
    if (h.b) { G.stats.hits++; G.lastHit = G.t; h.b.hit(e, GUN.dmg); } else if (h.w) { fx.impact(e, h.w.n, 'concrete', [2.6, 1.6, .6], .9); if (Math.random() < .5) fx.smoke.add({ p: e.clone(), v: V(rr(-.6, .6), rr(1.5, 3.5), rr(-.6, .6)), t: 0, life: rr(.5, 1), s0: .2, s1: rr(.8, 1.4), a: .55, c: new THREE.Color(.66, .70, .76), rot: rr(0, 6), drag: 2, rise: -2 }); }
  }
  function spark(p, kill = false, k = 'hit') { hud.marker(kill ? 'kill' : k); audio.hitmark?.(kill ? 'kill' : 'hit'); fx.impact(p, G.aimDir.clone().negate(), 'moving', [5, 3, 1.2], 1.8); }
  function gunner(dt, ctl) {
    const free = !player.dead && !C.film; if (free) { player.yaw = wrap(player.yaw - ctl.lookX); player.pitch = clamp(player.pitch - ctl.lookY, -.62, .95); } gun.yaw += wrap(player.yaw - gun.yaw) * (1 - Math.exp(-dt * 26)); gun.pitch = damp(gun.pitch, player.pitch, 26, dt); gun.kick = damp(gun.kick, 0, 16, dt); guns.children[0].position.z = damp(guns.children[0].position.z, 0, 24, dt);
    turret.rotation.y = wrap(gun.yaw - T.yaw); cradle.rotation.x = -gun.pitch; T.root.updateMatrixWorld(true); const s = Math.sin(gun.yaw), c = Math.cos(gun.yaw), P = cradle.getWorldPosition(_b); player.pos.set(P.x - s * .98, P.y + .50 - player.eyeH, P.z - c * .98); player.vel?.set?.(0, 0, 0); G.playerEye.set(player.pos.x, player.pos.y + player.eyeH, player.pos.z); player.hurtT += dt; if (player.hurtT > 2.6 && !player.dead) player.hp = Math.min(100, player.hp + 14 * dt);
    G.aimDir.set(Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), Math.cos(player.yaw) * Math.cos(player.pitch)); gun.t -= dt; gun.heat = Math.max(0, gun.heat - dt * .5); if (free && ctl.fire && S.at !== 'sealed') { if (gun.t <= 0) { gun.t = Math.max(-.05, gun.t) + GUN.every; shoot(); } } else gun.t = Math.max(0, gun.t);
  }
  // 敵人開火：算好車子的速度，打在你前面一點
  function fireAt(m, speed, dmg, wide) { const L = m.distanceTo(G.playerEye), to = G.playerEye.clone().addScaledVector(T.vel, L / speed), d = to.sub(m); d.x += rr(-1, 1) * wide; d.y += rr(-1, 1) * wide * .6; d.z += rr(-1, 1) * wide; d.normalize(); G.bolt(m, d, speed, dmg, null); fx.muzzle(m, d, [5, 2.4, .7]); if (L < 90) audio.enemyShot(m, 'rifle'); }
  function boom(p, k = 1.6) { fx.explode(p, k, p.y < height(p.x, p.z) + .7 && p.z < 2994); audio.explosion(p, .7 * k); G.shake(clamp(.5 * k * (1 - p.distanceTo(G.playerEye) / 70), 0, .5)); }
  function clods(p, k = 1) { for (let i = 0; i < 10; i++) { const a = rr(0, 6.28), r = rr(.6, 3) * k; fx.smoke.add({ p: p.clone(), v: V(Math.cos(a) * r, rr(4, 10) * k, Math.sin(a) * r), t: 0, life: rr(.9, 1.8), s0: .5 * k, s1: rr(1.6, 3) * k, a: .7, c: new THREE.Color(.58, .61, .66).multiplyScalar(rr(.6, 1.1)), rot: a, drag: 1.4, rise: -7 }); } }

  // ---- 追兵的裝甲車
  const cars = [0, 1, 2, 3, 4, 5].map((i) => { const g = new THREE.Group(), body = new THREE.Group(), piv = new THREE.Group(), wheels = []; g.name = '追兵'; g.rotation.order = body.rotation.order = piv.rotation.order = 'YXZ'; body.add(solo(pack.car, grey, '裝甲車')); piv.position.set(0, 1.86, -1.35); piv.add(solo(pack.carGun, grey, '車頂機槍')); body.add(piv); g.add(body); for (const z of [1.72, -1.55]) for (const s of [1, -1]) { const w = new THREE.Group(), m = solo(pack.carWheel, grey, '車輪'); if (s < 0) m.children[0].scale.x *= -1; w.add(m); w.position.set(s * 1.08, .5, z); body.add(w); wheels.push(w); }
    const rifle = makeEnemyRifle('carbine'), s = new Soldier(kit, 'trooper', { weapon: rifle, world: solid }); scene.add(s.root, rifle); rifle.visible = s.root.visible = false; g.visible = false; root.add(g); return { i, g, body, piv, wheels, s, rifle, on: false, p: g.position, d: 0, z: 0, v: 0, hp: 0, aim: 0 }; });
  function sendCar(kind, { z = null, d = null } = {}) { const c = cars.find((q) => !q.on); if (!c) return false; const used = cars.filter((q) => q.on && !q.dead).map((q) => q.lane), lane = [-2.7, 2.7, 0].find((x) => !used.includes(x)) ?? 0; Object.assign(c, { on: true, dead: false, kind, lane: d ?? lane, d: d ?? lane, z: z === null ? T.z - 78 - c.i * 8 : z - 70, park: z, v: T.v + 11, hp: CAR.hp, rest: rr(1.2, 2.4), n: 0, gap: 0, goal: -rr(16, 28), hitT: 1, swap: rr(2, 4), spin: 0, roll: 0, pitch: 0, t: 0, vy: 0, burn: 0 }); c.g.visible = c.s.root.visible = true; c.body.rotation.set(0, 0, 0); c.g.rotation.set(0, 0, 0); return true; }
  // 橫在路中間的車：不動，車頂機槍一直打
  function block([d, z, yaw], hp) { sendCar('block', { z: z + 70, d }); const c = cars.findLast((q) => q.on && q.kind === 'block' && q.z === z); Object.assign(c, { park: z, v: 0, hp, face: yaw, rest: rr(1, 2.5) }); return c; }
  function killCar(c, p) { if (c.box) { c.box.dead = true; c.box = null; } c.dead = true; c.t = 0; c.turn = rr(1.6, 3) * (Math.random() < .5 ? -1 : 1); c.vd = (c.d < 0 ? -1 : c.d > 1 ? 1 : Math.random() < .5 ? -1 : 1) * rr(4, 7); c.tip = Math.sign(-c.vd) * (Math.random() < .5 ? Math.PI : Math.PI / 2); c.vy = 4.5; c.s.root.visible = false; G.stats.kills++; boom(c.p.clone().add(V(0, 1, 0)), 1.9); spark(p, true); S.smokes.push(c); }
  function runCars(dt) {
    for (const c of cars) {
      if (!c.on) continue; c.t += dt; const rel = c.z - T.z;
      if (c.dead) {
        c.v = damp(c.v, 0, 1.1, dt); c.vd = damp(c.vd, 0, .7, dt); c.z += c.v * dt; c.d += c.vd * dt; const x = cx(c.z) + c.d, k = ease(clamp(c.t / 1.1, 0, 1)), floor = height(x, c.z) + Math.abs(Math.sin(c.tip * k)) * 1.05 + (1 - Math.cos(c.tip * k)) * .82; c.vy -= 15 * dt; let y = c.p.y + c.vy * dt; if (y < floor) { if (c.vy < -6) { clods(V(x, floor, c.z), .8); audio.impact?.(c.p, 'metal'); } y = floor; c.vy = c.vy < -5 ? -c.vy * .22 : Math.max(-1, c.vy); }
        c.p.set(x, y, c.z); c.g.rotation.y += c.turn * dt * Math.exp(-c.t * 1.2); c.body.rotation.z = c.tip * k; if (rel < -230) { c.on = false; c.g.visible = false; S.smokes = S.smokes.filter((q) => q !== c); } continue;
      }
      if (c.kind === 'block') c.v = 0; else if (c.park !== null) { const left = c.park - c.z; c.v = damp(c.v, clamp(left * .9, 0, 15), 3, dt); if (T.v > 6) { c.park = null; } }
      else { c.swap -= dt; if (c.swap < 0) { c.swap = rr(2.4, 4.6); c.goal = c.kind === 'side' ? -rr(6.5, 10) : c.kind === 'ram' && c.goal < -9 ? -4.5 : -rr(13, 30); if (c.goal > -5) { c.swap = 3.4; c.lane = T.d + rr(-.5, .5); } if (c.kind !== 'side') c.lane = clamp(c.lane + rr(-1.4, 1.4), -3, 3); } if (c.kind === 'side') c.lane = damp(c.lane, rel > -22 ? 3.6 : c.lane, 2, dt); c.hitT -= dt; if (c.kind === 'ram' && rel > -7.4 && Math.abs(c.d - T.d) < 2.2 && c.hitT < 0) { c.hitT = 2; c.goal = -rr(17, 24); c.v = T.v - 5; T.v += 1.6; T.hit = 1; const q = V(c.p.x, c.p.y + 1, c.p.z + 2.6); fx.impact(q, V(0, .3, 1), 'moving', [5, 3, 1.2], 3.4); audio.impact?.(q, 'metal'); audio.explosion(q, .35); G.shake(.55); G.hurt(9, q); } c.v = damp(c.v, T.v + clamp((c.goal - rel) * .7, -7, 13), 2.4, dt); for (const o of cars) if (o !== c && o.on && Math.abs(o.z - c.z) < 7 && Math.abs(o.d - c.d) < 2.7) { c.v -= dt * (c.z < o.z ? 14 : 0); c.lane = clamp(c.lane + (c.d > o.d ? 1 : -1) * dt * 2, -3.2, 3.6); } }
      const d0 = c.d; if (c.kind !== 'block') c.d = damp(c.d, c.lane + Math.sin(G.t * .9 + c.i * 2) * .5 * Math.min(1, c.v / 10), 1.8, dt); c.z += c.v * dt; const x = cx(c.z) + c.d; c.p.set(x, lerp(height(x, c.z + 1.6), height(x, c.z - 1.6), .5) + Math.sin(G.t * 17 + c.i) * .02 * Math.min(1, c.v / 8), c.z); c.g.rotation.set(-Math.atan(slopeY(c.z)), (c.kind === 'block' ? c.face : 0) + Math.atan(slopeX(c.z)) + clamp((c.d - d0) / Math.max(dt, .001) / Math.max(6, c.v), -.3, .3), 0); c.body.rotation.z = damp(c.body.rotation.z, (c.d - d0) / Math.max(dt, .001) * .018, 5, dt); c.spin += c.v * dt / .5; for (const w of c.wheels) w.rotation.x = c.spin; c.g.updateMatrixWorld(true);
      if (c.v > 5 && Math.random() < dt * 16) fx.smoke.add({ p: V(x + rr(-1, 1), c.p.y + .2, c.z - 2), v: V(rr(-1, 1), rr(.6, 1.8), c.v * .3), t: 0, life: rr(.6, 1.1), s0: .3, s1: rr(1, 1.8), a: .32, c: new THREE.Color(.62, .66, .72), rot: rr(0, 6), drag: 2, rise: .2 });
      const s = c.s, seat = _a.set(0, 1.24, -2.15).applyMatrix4(c.body.matrixWorld), m = c.piv.getWorldPosition(V()), aim = G.playerEye, yaw = Math.atan2(aim.x - m.x, aim.z - m.z), pitch = Math.atan2(aim.y - m.y, Math.hypot(aim.x - m.x, aim.z - m.z)); s.pos.copy(seat); s.vel.set(0, 0, 0); s.mode = 'aim'; s.crouchT = .25; s.yaw = s.aimYaw = yaw; s.aimPitch = pitch; s.update(dt, rel < -60); c.rifle.visible = false; c.piv.rotation.set(-pitch, wrap(yaw - c.g.rotation.y), 0);
      vehicle('car' + c.i, c.p, 'apc', c.v / 20); bad.push({ p: c.p.clone().add(V(0, 1.05, 0)), r: 1.85, hit: (p, k) => { if (c.dead) return; c.hp -= k; if (c.hp <= 0) killCar(c, p); else { spark(p); c.burn = Math.max(c.burn, 1 - c.hp / CAR.hp); } } });
      if (rel > -95 && !player.dead && G.t > G.graceT && (C.seat || c.p.distanceTo(G.playerEye) < 62 && solid.sees(m, G.playerEye))) { if (c.n > 0) { if ((c.gap -= dt) < 0) { c.gap = .095; c.n--; const n = V(0, .02, 1.5).applyMatrix4(c.piv.matrixWorld); fireAt(n, CAR.speed, CAR.dmg, .5 + Math.abs(rel) * .022); } } else if ((c.rest -= dt) < 0) { c.rest = rr(1.3, 2.5); c.n = 5; } }
      if (c.burn > .45 && Math.random() < dt * 14) fx.smoke.add({ p: c.p.clone().add(V(rr(-.3, .3), 1.2, 1.8)), v: V(0, 1.2, c.v * .7), t: 0, life: rr(.7, 1.3), s0: .3, s1: rr(1, 1.8), a: .5, c: new THREE.Color(.09, .09, .10), rot: rr(0, 6), drag: 1.4, rise: 1 });
    }
  }
  const vehicle = (id, p, kind, k) => audio.vehicleLoop?.(id, p, kind, clamp(k, 0, 1));

  // ---- 雙旋翼攻擊機：從懸崖那邊升上來，貼著車飛、點放；打掉就轉著掉進山谷
  const air = [0, 1, 2].map((i) => { const g = new THREE.Group(), rot = []; g.name = '攻擊機'; g.rotation.order = 'YXZ'; g.add(solo(pack.flyer, grey, '攻擊機')); for (const s of [1, -1]) { const r = solo(pack.rotor, grey, '旋翼'); r.position.set(s * 4.6, .62, -.1); g.add(r); rot.push(r); } g.visible = false; root.add(g); return { i, g, rot, p: g.position, on: false, v: V() }; });
  function sendAir() { const a = air.find((q) => !q.on); if (!a) return false; Object.assign(a, { on: true, dead: false, hp: AIR.hp, t: 0, rest: 2.2, n: 0, gap: 0, swap: 0, burn: 0, yaw: 0, bank: 0, tip: 0, goal: V() }); a.p.set(T.p.x - 62 - a.i * 12, T.p.y - 26, T.z + rr(-50, -10)); a.v.set(0, 14, T.v); a.g.visible = true; audio.flyby?.(a.p); return true; }
  function runAir(dt) {
    for (const a of air) {
      if (!a.on) continue; a.t += dt; for (const [i, r] of a.rot.entries()) r.rotation.y += dt * (i ? -34 : 34);
      if (a.dead) { a.v.y -= 11 * dt; a.v.x = damp(a.v.x, a.fall, .6, dt); a.p.addScaledVector(a.v, dt); a.yaw += a.turn * dt; a.g.rotation.set(damp(a.g.rotation.x, .5, 1, dt), a.yaw, a.g.rotation.z + a.turn * .35 * dt); smoke(a.p, 1.3, dt * 40); if (a.p.y < height(a.p.x, a.p.z) + 1) { boom(a.p.clone(), 3); clods(a.p, 1.6); a.on = false; a.g.visible = false; } continue; }
      a.swap -= dt; if (a.swap < 0) { a.swap = rr(2.6, 4.4); a.goal.set(rr(-34, -13) - a.i * 5, rr(5, 15) + a.i * 2, rr(-46, -14) + (Math.random() < .25 ? 40 : 0)); } const want = _a.set(T.p.x + a.goal.x, T.p.y + a.goal.y, T.z + a.goal.z).sub(a.p); want.multiplyScalar(.75).clampLength(0, 26); want.z += T.v; a.v.lerp(want, 1 - Math.exp(-dt * 1.7)); a.p.addScaledVector(a.v, dt); const low = height(a.p.x, a.p.z) + 4; if (a.p.y < low) a.p.y = damp(a.p.y, low, 6, dt);
      const e = G.playerEye, yaw = Math.atan2(e.x - a.p.x, e.z - a.p.z); a.yaw += wrap(yaw - a.yaw) * (1 - Math.exp(-dt * 2.6)); const sx = a.v.x * Math.cos(a.yaw) - (a.v.z - T.v) * Math.sin(a.yaw); a.bank = damp(a.bank, clamp(-sx * .045, -.6, .6), 3, dt); a.g.rotation.set(damp(a.g.rotation.x, clamp(Math.atan2(a.p.y - e.y, Math.hypot(a.p.x - e.x, a.p.z - e.z)), -.4, .6), 3, dt), a.yaw, a.bank); a.g.updateMatrixWorld(true); vehicle('air' + a.i, a.p, 'heli', .8);
      bad.push({ p: a.p.clone().add(V(0, .3, 0)), r: 2.9, hit: (p, k) => { if (a.dead) return; a.hp -= k; a.burn = 1 - a.hp / AIR.hp; if (a.hp <= 0) { a.dead = true; a.turn = rr(3, 5) * (Math.random() < .5 ? -1 : 1); a.fall = -rr(10, 18); a.v.y = 3; G.stats.kills++; boom(a.p.clone(), 1.8); spark(p, true); } else spark(p); } });
      if (a.burn > .5) smoke(a.p, .8, dt * 16); if (a.t > 2 && !player.dead && G.t > G.graceT) { if (a.n > 0) { if ((a.gap -= dt) < 0) { a.gap = .085; a.n--; fireAt(V(0, -.9, 5).applyMatrix4(a.g.matrixWorld), AIR.speed, AIR.dmg, 1.5); } } else if ((a.rest -= dt) < 0) { a.rest = rr(1.5, 2.8); a.n = 7; } }
    }
  }
  function smoke(p, k, n) { if (Math.random() > n) return; const g = rr(.05, .12); fx.smoke.add({ p: p.clone().add(V(rr(-.6, .6), rr(0, .8), rr(-.6, .6))), v: V(rr(-.5, .8), rr(1.2, 2.6), rr(-.3, .5)), t: 0, life: rr(1.4, 3.2), s0: .5 * k, s1: rr(2, 3.6) * k, a: .55, c: new THREE.Color(g, g, g * 1.05), rot: rr(0, 6), spin: rr(-.3, .3), drag: .6, rise: .8 }); if (Math.random() < .6) fx.smoke.add({ p: p.clone().add(V(rr(-.5, .5), .2, rr(-.5, .5))), v: V(rr(-.2, .3), rr(1, 2), 0), t: 0, life: rr(.4, .8), s0: .3 * k, s1: .8 * k, a: .9, c: new THREE.Color(.16, .09, .045), rot: rr(0, 6), heat: true, drag: .8, rise: 1.4 }); }

  // ---- 山村：弟兄跑上車，敵軍從矮牆後面冒出來
  const men = VILLAGE.men.map((_, i) => { const w = makeEnemyRifle('carbine'), s = new Soldier(kit, 'landing', { weapon: w, scale: rr(.97, 1.04), world: solid }); scene.add(s.root, w); s.root.visible = w.visible = false; return { i, s, w, st: 'off', shot: rr(.5, 2), n: 0 }; }), SEATS = [[.92, -3.9], [-.92, -3.9], [.95, .12], [-.95, .12], [0, .2]];
  function menAt(st) { for (const m of men) { m.st = st; m.s.root.visible = m.w.visible = st !== 'off'; if (st === 'wait') { const [d, z] = VILLAGE.men[m.i], x = cx(z) + d; m.s.pos.set(x, height(x, z), z); m.s.yaw = m.s.aimYaw = d > 0 ? -1.5 : 1.5; m.s.crouchT = 1; m.s.mode = 'aim'; } } S.aboard = st === 'in' ? men.length : 0; }
  function runMen(dt) {
    const tail = local(0, 0, -5.4); for (const m of men) {
      if (m.st === 'off') continue; const s = m.s; s.vel.set(0, 0, 0);
      if (m.st === 'wait') { s.mode = 'aim'; s.crouchT = 1; if (S.at === 'village' && S.t > VILLAGE.men[m.i][2]) { m.st = 'run'; m.q = 0; } }
      else if (m.st === 'run') { const way = m.q ? tail : _b.set(tail.x + Math.sign(s.pos.x - T.p.x) * 3.2, 0, clamp(s.pos.z, T.z - 6.5, T.z - 1)), dx = way.x - s.pos.x, dz = way.z - s.pos.z, L = Math.hypot(dx, dz); if (L < .6) { if (m.q++) { m.st = 'up'; m.k = 0; m.from = s.pos.clone(); } } else { const v = 5.6; s.vel.set(dx / L * v, 0, dz / L * v); s.pos.addScaledVector(s.vel, dt); s.pos.y = height(s.pos.x, s.pos.z); const y = Math.atan2(dx, dz); s.yaw += wrap(y - s.yaw) * (1 - Math.exp(-dt * 9)); s.aimYaw = s.yaw; s.aimPitch = 0; s.mode = 'run'; s.crouchT = 0; } }
      else { const [x, z] = SEATS[m.i], at = local(x, 1.40, z, _b); if (m.st === 'up') { m.k = Math.min(1, m.k + dt * 1.5); const k = ease(m.k); s.pos.lerpVectors(m.from, at, k); s.pos.y += Math.sin(k * Math.PI) * .5; s.mode = 'patrol'; s.crouchT = .6; if (m.k >= 1) { m.st = 'in'; S.aboard++; audio.impact?.(at, 'metal'); } } else { s.pos.copy(at); s.crouchT = 1; const far = bad.find((b) => !b.own && b.p.distanceTo(at) < 90); s.mode = far ? 'aim' : 'patrol'; const y = far ? Math.atan2(far.p.x - at.x, far.p.z - at.z) : T.yaw + (x > 0 ? 1.2 : -1.2) + (z < -2 ? (x > 0 ? 1 : -1) : 0); s.aimYaw += wrap(y - s.aimYaw) * (1 - Math.exp(-dt * 6)); s.yaw = s.aimYaw; s.aimPitch = far ? Math.atan2(far.p.y - at.y - 1.1, Math.hypot(far.p.x - at.x, far.p.z - at.z)) : 0; if (far && (m.shot -= dt) < 0) { if (m.n > 0) { m.n--; m.shot = .12; const a = s.muzzle(V()), e = far.p.clone().add(V(rr(-2, 2), rr(-1, 1), rr(-2, 2))); fx.beam(a, e, 'rifle'); fx.muzzle(a, e.clone().sub(a).normalize(), [2.6, 2, 1.1]); s.recoil = 1; audio.enemyShot(a, 'rifle'); } else { m.n = 3; m.shot = rr(1.4, 3.6); } } } }
      s.update(dt);
    }
  }
  const foes = VILLAGE.foes.map(([d, z, t], i) => ({ i, d, z, t, st: 'off' })); for (const f of foes) { f.w = makeEnemyRifle('carbine'); f.s = new Soldier(kit, 'trooper', { weapon: f.w, world: solid }); scene.add(f.s.root, f.w); f.s.root.visible = f.w.visible = false; }
  function clearFoes() { for (const f of foes) { if (f.st === 'dead' || f.s.dead) { scene.remove(f.s.root, f.w); f.w = makeEnemyRifle('carbine'); f.s = new Soldier(kit, 'trooper', { weapon: f.w, world: solid }); scene.add(f.s.root, f.w); } f.st = 'off'; f.s.root.visible = f.w.visible = false; } }
  const posse = (name, list) => { clearFoes(); S.posse = name; foes.forEach((f, i) => { [f.d, f.z, f.t] = list[i]; }); };
  function runFoes(dt) {
    for (const f of foes) {
      const s = f.s; if (f.st === 'off') { if (S.at === S.posse && S.t > f.t && foes.filter((q) => q.st === 'on').length < 6) { f.st = 'on'; f.hp = MAN.hp; const z = f.z + (S.posse === 'gate' ? 9 : -9), x = cx(z) + f.d; s.pos.set(x, height(x, z), z); s.yaw = s.aimYaw = 0; f.k = 0; f.rest = rr(.4, 1.2); f.n = 0; f.up = 1; s.root.visible = f.w.visible = true; } continue; }
      if (f.st === 'dead') { s.update(dt); if (T.z - f.z > 160) { s.root.visible = f.w.visible = false; } continue; } if (T.z - f.z > 120) { f.st = 'gone'; s.root.visible = f.w.visible = false; continue; } if (f.st === 'gone') continue;
      const x = cx(f.z) + f.d, L = Math.hypot(x - s.pos.x, f.z - s.pos.z); s.vel.set(0, 0, 0); if (L > .3) { s.vel.set((x - s.pos.x) / L * 5.2, 0, (f.z - s.pos.z) / L * 5.2); s.pos.addScaledVector(s.vel, dt); s.mode = 'run'; s.crouchT = .2; s.yaw = s.aimYaw = Math.atan2(s.vel.x, s.vel.z); } else {
        const e = G.playerEye, c = s.chestPos(V()); s.mode = 'aim'; s.yaw = s.aimYaw = Math.atan2(e.x - c.x, e.z - c.z); s.aimPitch = Math.atan2(e.y - c.y, Math.hypot(e.x - c.x, e.z - c.z)); if ((f.up -= dt) < 0) { f.up = f.low ? rr(1.8, 3) : rr(.9, 1.6); f.low = !f.low; } s.crouchT = f.low ? 1 : .1;
        if (!f.low && G.t > G.graceT && !player.dead) { if (f.n > 0) { if ((f.gap -= dt) < 0) { f.gap = .13; f.n--; fireAt(s.muzzle(V()), MAN.speed, MAN.dmg, .9); s.recoil = 1; } } else if ((f.rest -= dt) < 0) { f.rest = rr(1.1, 2.2); f.n = 3; f.gap = 0; } } }
      s.pos.y = height(s.pos.x, s.pos.z); s.update(dt); const p = s.chestPos(V()); bad.push({ p, r: f.low ? .62 : .85, hit: (q, k) => { if (f.st !== 'on') return; f.hp -= k; if (f.hp > 0) { hud.marker('hit'); audio.hitmark?.('hit'); s.flinch?.(G.aimDir); return; } f.st = 'dead'; s.die(G.aimDir.clone().add(V(0, .1, 0)).normalize(), 1.2, 'chest', solid); hud.marker('kill'); audio.hitmark?.('kill'); fx.puff(q, [.3, .08, .06], 1); audio.hit(q, 'body'); G.stats.kills++; } });
    }
  }

  // ---- 大機甲：從山壁衝下來追車。舉拳的時候胸口發亮，打那裡它才會慢下來
  const foe = new Titan(shore, big, { foe: true }); foe.root.visible = false; root.add(foe.root); const F = { on: false, gap: 60, d: 0, t: 0, hits: 0, up: false, z: 0 };
  function sendFoe(quick = false) { Object.assign(F, { on: true, gap: quick ? 52 : 34, d: quick ? 0 : 30, t: quick ? 0 : -3.4, hits: 0, up: false, z: T.z - (quick ? 52 : 34), in: quick ? 1 : 0 }); foe.fall = 0; foe.seq = null; foe.hot = 0; foe.root.visible = true; foe.yaw = quick ? 0 : -1.2; for (const e of foe.eyes) e.visible = true; }
  function stagger(k) { F.up = false; foe.hot = 0; F.t = -.8; F.slow = 1.5; foe.hurt(1.6 * k); audio.collapse?.(foe.chest(V()), .8, 1); }
  function runFoe(dt) {
    if (!F.on) return; F.t += dt; const last = S.at === 'rock' || S.at === 'wait'; F.slow = Math.max(0, (F.slow || 0) - dt); let v = T.v + clamp((T.z - (F.up ? FOE.near : FOE.gap) - F.z) * .5, -3, 5.5); if (F.slow > 0) v *= .25; if (last) v = F.z < 2944 ? Math.min(12, 3 + (2944 - F.z) * .5) : S.at === 'wait' ? 2.2 : .6; if (S.at === 'sealed') v = 0;
    if (F.in < 1) { F.in = Math.min(1, F.in + dt / 1.7); F.d = lerp(30, 0, ease(F.in)); if (F.in >= 1) { boom(foe.footAt(1, V()), 1.6); clods(V(foe.p.x, foe.p.y + .5, foe.p.z + 3), 2.4); G.shake(.5); } }
    F.z += v * dt; const x = cx(F.z) + F.d; foe.p.set(x, 0, F.z); foe.yaw += wrap(Math.atan(slopeX(F.z)) - foe.yaw) * (1 - Math.exp(-dt * 2.2)); const step = foe.update(dt, { v: v * .72, ground: (a, b) => gy(b) + (F.in < 1 ? Math.max(0, height(a, b) - gy(b)) * (1 - F.in * .3) : 0) }); if (step) { const p = foe.footAt(step, V()); audio.enemyStep(p, 1.4); G.shake(clamp(.36 * (1 - p.distanceTo(G.playerEye) / 90), 0, .3)); clods(p, .9); }
    const core = foe.part(foe.torso, 0, 2.58, 3.0, V()); bad.push({ p: core, r: F.up ? 2.1 : 1.6, hit: (p) => { if (!F.up) { spark(p); return; } F.hits++; fx.spray(p, V(0, .3, 1), 8, [6, 2.4, .6]); spark(p, F.hits >= FOE.need, 'head'); if (F.hits >= FOE.need && S.at !== 'wait') stagger(1); } }, { p: foe.part(foe.torso, 0, 3.2, 0, V()), r: 3.1, hit: (p) => spark(p) }, { p: foe.part(foe.hips, 0, -1, 0, V()), r: 2.6, hit: (p) => spark(p) });
    if (S.at === 'run' && !player.dead) {
      if (F.t > FOE.rest && !F.up) { F.up = true; F.hits = 0; F.w = 0; foe.hot = 1; foe.play([['over', FOE.wind + 1, 4.5]]); audio.alarmPing?.(); } if (F.up && (F.w += dt) > FOE.wind) { F.up = false; foe.hot = 0; F.t = 0; foe.play([['smash', .7, 18, () => { const p = local(rr(-2, 2), 0, -8); p.y = height(p.x, p.z); boom(p, 2); clods(p, 2.2); G.hurt(34, p); F.gapHit = 1; G.shake(.5); }, .2, 5], ['guard', .5, 6]]); }
      for (const t of Y.tankers) if (!t.dead) bad.push({ own: true, p: t.p.clone(), r: 2.5, hit: (p) => burnTanker(t, p) });
    }
  }
  function burnTanker(t, p) { t.dead = true; spark(p, true); boom(t.p.clone(), 4.2); clods(t.p, 2.6); fx.flash(t.p, new THREE.Color(1, .55, .2), 600, 70, .5); S.smokes.push({ p: t.p, big: 2 }); t.g.children[0].material = burnt; if (F.on && Math.abs(F.z - t.z) < 24) { stagger(1.3); F.slow = 2.6; F.z -= 4; } }
  const burnt = scrapMaterial(surf.rust, { wear: .5, tint: [.22, .20, .19] });

  // ---- 還在外面跑的弟兄
  const troop = new Troop(kit, 'landing', LAST.men), late = Array.from({ length: LAST.men }, (_, i) => ({ d: rr(-3.6, 3.6), z0: -i * 2.3 + rr(-.8, .8), v: rr(3.5, 3.9), ph: Math.random(), s: rr(.97, 1.04), stop: rr(0, 4) })); root.add(troop.root); troop.root.visible = false;
  function runLate(dt) { if (!troop.root.visible) return; troop.begin(); for (const m of late) { const lim = 2983 - m.stop, go = m.z < lim && S.at !== 'sealed'; if (go) { m.z += m.v * dt; m.ph += dt * m.v / 2.9; } m.low = damp(m.low || 0, go ? 0 : .9, 4, dt); const x = cx(m.z) + m.d; troop.put(x, height(x, m.z), m.z, 0, m.s, m.ph, go ? 0 : m.low, 0); } troop.end(); }
  // ---- 懸在洞口上的岩石
  const B = { y0: 0, hits: 0, down: false, t: 0 }; function placeRock(done) { const y = gy(3000); B.down = done; B.hits = 0; B.t = 9; B.y0 = y + 14.6; Y.boulder.position.set(cx(3000) + .4, done ? y + 3.0 : B.y0, done ? 2999.6 : 2999.4); Y.boulder.rotation.set(0, done ? .5 : .2, done ? .4 : 0); Y.fallen.forEach((o, i) => { o.visible = done; o.userData.y = y + [.4, .2, .6, .3, 1.2, .8, 4.6, 5.4, .3][i]; o.userData.x = cx(3000) + [-5.6, -3.4, 3.2, 5.4, -6.2, 6.4, -4.6, 4.4, 0][i]; o.userData.z = 2999 + [-3.2, 3.8, 4.2, -3.0, -1, .2, 1.6, 1.4, 5.4][i]; o.scale.setScalar([1.8, 1.4, 1.6, 1.7, 2.4, 2.3, 2.4, 2.6, 1.0][i]); o.position.set(o.userData.x, o.userData.y, o.userData.z); o.rotation.set(i, i * 2, i * 3); }); }
  function dropRock() { if (B.down) return; B.down = true; B.t = 0; boom(Y.boulder.position.clone().add(V(0, -3, -3)), 2.4); to('sealed'); S.slow = .4; S.slowT = .9; C.checkpoint = 'end'; for (const o of Y.fallen) o.visible = true; foe.hot = 0; foe.play([['over', 9, 4]]); }
  function runRock(dt) {
    if (!B.down) { if (S.at === 'rock' || S.at === 'wait') bad.push({ own: true, p: Y.boulder.position.clone().add(V(0, -2, 0)), r: 5.4, hit: (p) => { B.hits++; spark(p, B.hits >= LAST.need, 'head'); fx.impact(p, V(0, 0, 1), 'moving', [3, 2, 1], 2); clods(p, .5); if (B.hits >= LAST.need) dropRock(); } }); return; }
    if (B.t > 3) return; B.t += dt; const y = gy(3000) + 3.0, k = Math.min(1, (B.t / 1.05) ** 2), was = Y.boulder.position.y; Y.boulder.position.y = lerp(B.y0, y, k); Y.boulder.rotation.set(0, .2 + k * .3, k * .4); Y.fallen.forEach((o, i) => { const q = Math.min(1, (Math.max(0, B.t - i * .05) / 1.0) ** 2); o.position.y = lerp(o.userData.y + 13, o.userData.y, q); });
    if (was > y + .01 && Y.boulder.position.y <= y + .01) { audio.explosion(Y.boulder.position, 2); audio.collapse?.(Y.boulder.position, 1.6, 2.6); G.shake(.9); S.seal = 1; for (let i = 0; i < 46; i++) { const a = rr(0, 6.28); fx.smoke.add({ p: V(cx(3004) + rr(-4.5, 4.5), gy(3004) + rr(1.6, 6.5), 3004 + rr(-1, 2)), v: V(Math.cos(a) * 2, rr(-.5, 2), rr(5, 17)), t: 0, life: rr(2, 4.5), s0: 1.2, s1: rr(4, 7), a: .5, c: new THREE.Color(.30, .29, .28).multiplyScalar(rr(.5, 1)), rot: a, drag: 1.1, rise: .1 }); } }
  }

  // ---- 黑犬坐在駕駛座
  const dog = createAlly(G);
  function drive(dt) {   // 坐著開車：屁股在座椅上、手握方向盤、腳踩踏板
    const s = dog.s, B = s.B, w = (x, y, z) => local(x, y, z, V()); s.pos.copy(local(-.58, 1.66, 1.16)); s.pos.y -= S.sit ?? .6; s.vel.set(0, 0, 0); s.mode = 'patrol'; s.crouchT = .25; s.yaw = s.aimYaw = T.yaw + (S.look || 0); s.aimPitch = 0; s.update(dt); S.sit = B.Hips.getWorldPosition(_a).y - s.pos.y;
    const turn = clamp((slopeX(T.z + 9) - slopeX(T.z)) * 5 + T.bump * .02, -.7, .7), rim = (a) => w(-.58 + Math.cos(a) * .215, 2.0 + Math.sin(a) * .20, 1.84 + Math.sin(a) * .08); ik2(B.LeftUpLeg, B.LeftLeg, B.LeftFoot, w(-.42, 1.16, 1.92), w(-.40, 2.6, 2.4)); ik2(B.RightUpLeg, B.RightLeg, B.RightFoot, w(-.74, 1.16, 1.92), w(-.76, 2.6, 2.4)); ik2(B.LeftArm, B.LeftForeArm, B.LeftHand, rim(.35 + turn), w(.10, 1.5, 1.2)); ik2(B.RightArm, B.RightForeArm, B.RightHand, rim(2.8 + turn), w(-1.3, 1.5, 1.2)); s.root.updateMatrixWorld(true); dog.drape(dt, 6 + T.v * 1.1); }
  function light(dt) { const k = clamp((G.playerEye.z - 2994) / 24, 0, 1), dark = S.seal ? .93 : k * .62; S.dark = damp(S.dark, dark, S.seal ? 3 : 6, dt); scene.environmentIntensity = env0 * (1 - S.dark); stage.hemi.intensity = hemi0 * (1 - S.dark); stage.sun.intensity = S.seal ? 0 : sun0 * (1 - k * .5); head.intensity = S.dark > .2 ? 420 * Math.min(1, S.dark) : 0; const s = C.film && S.at === 'sealed'; lamp.position.set(...(s ? [.8, 4.4, -26] : [.55, 3.3, 2.1])); lamp.intensity = S.seal ? (s ? 60 : 12) : 0; lamp.distance = s ? 40 : 16; }
  function smoulder(dt) { S.smokeT -= dt; if (S.smokeT > 0) return; S.smokeT = fx.quality > 0 ? .11 : .22; for (const c of S.smokes) if (c.p.distanceTo(G.playerEye) < 170) smoke(c.big ? c.p : c.p.clone().add(V(0, .8, 0)), c.big || 1, 1); }

  // ---- 下車打通村口：走路、拿槍。車子和石牆當掩體
  const deck = solid.add({ x0: cx(FORT.z) - 2.3, x1: cx(FORT.z) + .3, z0: FORT.z - 5.2, z1: FORT.z + 4.8, y0: gy(FORT.z) - 1, y1: gy(FORT.z) + 2.5, mat: 'metal' }); deck.dead = true;
  function startFort() {
    to('fort'); C.checkpoint = 'fort'; S.fort = 0; C.seat = false; C.armed = true; deck.dead = false; T.want = T.v = 0; const x = cx(FORT.back[1]) + FORT.back[0], p = V(x, height(x, FORT.back[1]), FORT.back[1]); player.reset(p, T.yaw); G.playerEye.copy(player.eye); G.vm.refill(); G.nadeN = Math.max(G.nadeN, 4);
    dog.arm(true); dog.place(V(x - 1.6, p.y, p.z + 1.5), 0); dog.follow(); G.mate = dog; say('fort'); hud.note('路被堵住了', '#ffb08a');
    S.blocks = FORT.blocks.map((b) => { const c = block(b, 620), x = cx(c.z) + c.d, y = gy(c.z); c.box = solid.add({ x0: x - 2.4, x1: x + 2.4, z0: c.z - 1.3, z1: c.z + 1.3, y0: y - .5, y1: y + 2.0, mat: 'metal', obj: { alive: true, take(k, q) { if (c.dead) return; c.hp -= k; G.stats.hits++; G.lastHit = G.t; if (c.hp <= 0) killCar(c, q); else { spark(q, false, 'armor'); c.burn = 1 - c.hp / 620; } } } }); return c; });
  }
  function runFort(dt) {
    dog.update(dt); const P = player.pos, w = FORT.waves[S.fort]; if (w && P.z > w.at) { S.fort++; for (const [d, z, type] of w.foes) { const x = cx(z) + d; G.spawn({ type, x, z, y: height(x, z), yaw: Math.PI, alert: S.fort > 1 || type === 'shield' }); } }
    const left = G.enemies.reduce((n, e) => n + !e.dead, 0), cars = S.blocks.filter((c) => !c.dead).length; for (const e of G.enemies) if (!e.dead) bad.push({ p: e.pos.clone().add(V(0, 1.1, 0)), r: .5, hit() {} });
    if (S.fort < FORT.waves.length || left || cars) { G.objText = S.fort >= FORT.waves.length && !left ? '打爆擋路的車' : '打通村口'; return; }
    G.objText = '回卡車'; const k = local(0, 0, -5.4, V()); if (Math.hypot(P.x - T.p.x, P.z - T.p.z) < 5.4 || P.distanceTo(k) < 3) aboard();
  }
  function aboard() { deck.dead = true; C.seat = true; C.armed = false; dog.arm(false); G.mate = null; audio.impact?.(T.p, 'metal'); to('run'); C.checkpoint = 'cliff'; start(); player.pitch = .02; }
  // ---- 懸崖上的封鎖線
  function startGate() { to('gate'); C.checkpoint = 'gate'; say('gate'); posse('gate', GATE.foes); S.blocks = GATE.blocks.map((b) => block(b, 900)); S.sky = 0; S.rear = 0; }
  function runGate() {
    T.want = 0; if (S.sky < GATE.air.length && S.t > GATE.air[S.sky]) { S.sky++; sendAir(); } if (S.rear < GATE.rear.length && S.t > GATE.rear[S.rear]) { S.rear++; sendCar('chase', { z: GATE.stop - 26, d: S.rear % 2 ? -2.4 : 2.4 }); }
    const n = S.blocks.filter((c) => !c.dead).length + foes.filter((f) => f.st === 'on').length + (S.t > GATE.foes.at(-1)[2] ? 0 : foes.filter((f) => f.st === 'off').length) + air.filter((a) => a.on && !a.dead).length + cars.filter((c) => c.on && !c.dead && c.kind === 'chase').length;
    G.objText = '打穿封鎖線'; if (!n && S.t > 5 && S.sky >= GATE.air.length && S.rear >= GATE.rear.length) { to('run'); S.passed = true; }
  }

  // ---- 一路上的節奏
  function drivePlan(dt) {
    const z = T.z; T.want = z < 1000 ? TRUCK.run : z < FOE.from ? TRUCK.cliff : TRUCK.foe;
    if (S.at === 'run') {
      while (S.wi < WAVES.length && z >= WAVES[S.wi].z) { const w = WAVES[S.wi++]; (w.cars || []).forEach((k, i) => later(i * 1.1, () => sendCar(k))); for (let i = 0; i < (w.air || 0); i++) later(i * 1.6, sendAir); if (w.air) { say('sky'); if (!F.on) C.checkpoint = 'cliff'; } }
      if (z < 760) G.objText = '守住後面'; else if (z > 1000 && z < 1720) G.objText = '打下攻擊機';
      if (!S.passed && z > 1440 && !T.stop) T.stop = GATE.stop;
      if (!S.town && z > 700) { S.town = true; T.stop = ROAD.village; menAt('wait'); C.checkpoint = 'village'; }
      if (T.stop) { const left = T.stop - z; T.want = Math.min(T.want, Math.sqrt(Math.max(0, 2 * 3.4 * left))); if (left < .6) { T.want = T.v = 0; const gate = T.stop === GATE.stop; T.stop = 0; if (gate) startGate(); else { to('village'); say('pick'); } } }
      if (z > FOE.from && !F.on) { sendFoe(); say('foe'); C.checkpoint = 'foe'; audio.explosion(foe.p, 1.2); } if (F.on) G.objText = F.up ? '打它胸口！' : '別讓它追上';
      if (z > 2885) { to('rock'); C.checkpoint = 'rock'; F.up = false; foe.hot = 0; if (foe.seq) foe.play([['guard', .4, 6]]); lineUp(); }
    } else if (S.at === 'village') {
      T.want = 0; G.objText = `掩護弟兄上車　${S.aboard} / ${men.length}`; for (const [i, c] of VILLAGE.cars.entries()) if (S.t > c.t && !(S.sent & 1 << i)) { S.sent |= 1 << i; sendCar('chase', { z: c.z, d: c.d }); } if (S.aboard >= men.length && S.t > VILLAGE.leave) startFort();
    } else if (S.at === 'fort') { T.want = 0; runFort(dt); } else if (S.at === 'gate') { runGate();
    } else if (S.at === 'rock') { const left = ROAD.stop - z; T.want = Math.min(TRUCK.foe + 2, Math.sqrt(Math.max(0, 2 * 3 * left))); G.objText = '進隧道'; if (left < .7) { T.want = T.v = 0; to('wait'); say('rock'); } }
    else if (S.at === 'wait') { T.want = 0; G.objText = '打下洞口的岩石'; if (S.t > LAST.wait) { const a = local(-.9, 2.4, .8), p = Y.boulder.position.clone().add(V(0, -4, 3)); fx.beam(a, p, 'sniper'); audio.cannon(a); dropRock(); } }
    else if (S.at === 'sealed') { T.want = 0; if (S.t > 1.7 && !S.film1) { S.film1 = true; C.film = true; C.armed = false; } if (S.t > 3 && S.t < 7.4 && (S.knock = (S.knock ?? .2) - dt) < 0) { S.knock = rr(.5, 1.0); audio.impact?.(V(cx(3000), gy(3000) + 1.4, 2993), 'concrete'); } if (S.t > 8.6 && !S.done2) { S.done2 = true; ending(); } }
    else if (S.at === 'end') { T.want = S.t > 5.2 ? 5 : 0; if (S.t > 2.6) say('go'); if (S.t > 9.5 && !S.done) { S.done = true; end(); setTimeout(() => (S.done = false), 3000); } }
  }
  function lineUp() { troop.root.visible = true; late.forEach((m) => { m.z = 2958 + m.z0; m.low = 0; }); }
  function ending() { C.film = true; troop.root.visible = false; F.on = false; foe.root.visible = false; to('end'); S.look = 0; }

  const start = () => { player.reset(V(T.p.x, T.p.y + 2, T.z), Math.PI + T.yaw); player.pitch = .02; gun.yaw = player.yaw; gun.pitch = 0; };
  const C = {
    stage, memory: { tint: [.90, .985, 1.10], fade: .34 }, cast: ['trooper', 'officer', 'shield'], armed: false, seat: true, film: false, checkpoint: 'start', get timeScale() { return S.slowT > 0 ? S.slow : 1; }, state: S, truck: T, cars, air, foes, men, foe, F, rock: B, dog, road: Y, gun, late, order: ORDER,
    enter(at) {
      const n = Math.max(0, ORDER.indexOf(at || 'start')), k = ORDER[n]; S.queue.length = 0; S.slowT = 0; deck.dead = true; S.posse = 'village'; S.passed = n > 4; S.seal = k === 'end' ? 1 : 0; S.dark = 0; S.sent = 0; S.film1 = S.done2 = false; S.look = 0; S.smokes = []; S.town = n >= 2; C.film = false; C.seat = true; C.armed = false; C.checkpoint = k; if (!n) S.said.clear(); player.frozen = false; player.setRecovery({ healthFloor: 100, healthRate: 12 }); G.mate = null;
      for (const c of cars) { if (c.box) { c.box.dead = true; c.box = null; } c.on = false; c.g.visible = c.s.root.visible = false; } for (const a of air) { a.on = false; a.g.visible = false; } posse('village', VILLAGE.foes); F.on = false; foe.root.visible = false; troop.root.visible = false; for (const t of Y.tankers) { t.dead = false; t.g.children[0].material = Y.rusty; } T.stop = 0; T.z = FROM[k]; T.v = T.want = n === 0 ? 9 : k === 'end' ? 0 : 13; S.wi = WAVES.findIndex((w) => w.z > T.z); if (S.wi < 0) S.wi = WAVES.length; menAt(n >= 2 ? 'in' : n === 1 ? 'wait' : 'off'); placeRock(k === 'end'); poseTruck(0); T.vel.set(0, 0, T.v); motor.start(); dog.show(true); dog.arm(false); to('run');
      if (n === 1) { S.town = true; T.stop = ROAD.village; } if (k === 'fort') { start(); return startFort(); } if (k === 'rock') { sendFoe(true); to('rock'); lineUp(); } if (k === 'foe') S.said.delete('foe'); start(); if (!n) { say('back'); for (const [d, z, b] of [[18, -58, 2.2], [-22, -74, 2.6], [9, -96, 2]]) S.smokes.push({ p: V(cx(z) + d, height(cx(z) + d, z) + 1, z), big: b }); for (let i = 0; i < 5; i++) later(1.2 + i * 1.5, () => { const z = T.z - rr(55, 110), x = cx(z) + rr(-30, 30), p = V(x, height(x, z), z); boom(p, 2.2); clods(p, 1.4); }); } if (k === 'end') ending();
    },
    leave() { motor.stop(); C.film = false; dog.show(false); for (const c of cars) { c.s.root.visible = false; audio.vehicleStop?.('car' + c.i); } for (const a of air) audio.vehicleStop?.('air' + a.i); menAt('off'); clearFoes(); S.seal = 0; scene.environmentIntensity = env0; stage.hemi.intensity = hemi0; stage.sun.intensity = sun0; head.intensity = lamp.intensity = 0; },
    update(dt, ctl) {
      S.t += dt; if (S.slowT > 0) S.slowT -= dt / (S.slow || 1); for (let i = S.queue.length - 1; i >= 0; i--) if ((S.queue[i].t -= dt) <= 0) S.queue.splice(i, 1)[0].go(); G.unarmed = C.seat ? 1 : 0; G.noRadar = C.seat; G.objText = '';
      if (player.dead) T.want = 0; else drivePlan(dt); poseTruck(dt); motor.set(clamp(T.v / 15, .1, 1), 0, 0); bad.length = 0; runCars(dt); runAir(dt); runFoes(dt); runFoe(dt); runRock(dt); runLate(dt); runMen(dt); if (C.seat) { drive(dt); gunner(dt, ctl); } light(dt); smoulder(dt); Y.tick(dt, G.playerEye, T.vel, clamp((G.playerEye.z - 2990) / 8, 0, 1));
    },
    camera(cam, dt) {
      void dt; if (S.at === 'end' || S.at === 'sealed' && C.film) return shot(cam); if (!C.seat) return; const k = T.bump; cam.position.y += k * .012; cam.rotation.z += k * .0035 + T.root.rotation.z * .5; cam.rotation.x += Math.sin(G.t * 90) * .0022 * gun.kick; cam.fov = 68 - gun.kick * .4;
    },
    hud(h) { if (C.film || !C.seat) return; const x = h.x, W = innerWidth / 2, H = innerHeight / 2, q = 9 + gun.heat * 7; x.save(); x.setTransform(h.d, 0, 0, h.d, 0, 0); x.lineWidth = 2; x.strokeStyle = 'rgba(235,240,246,.9)'; x.beginPath(); for (const s of [-1, 1]) { x.moveTo(W + s * q, H); x.lineTo(W + s * (q + 13), H); x.moveTo(W + s * (q + 13), H - 6); x.lineTo(W + s * (q + 13), H + 6); } x.moveTo(W, H + q); x.lineTo(W, H + q + 9); x.stroke(); x.fillStyle = 'rgba(235,240,246,.9)'; x.fillRect(W - 1, H - 1, 2, 2); x.restore(); },
    title(cam, t, dt) { T.want = T.v = 0; T.z = 1238; poseTruck(0); drive(dt); turret.rotation.y = 2.6; cradle.rotation.x = -.1; const k = t * .05; cam.fov = 46; cam.position.set(T.p.x - 5.4 + Math.sin(k) * .7, T.p.y + 2.5, T.z - 9.4 + Math.sin(k * .7)); cam.lookAt(T.p.x + 3.4, T.p.y + 2.3, T.z + 9); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); Y.tick(dt, cam.position, V(), 0); },
    pins() { const L = []; if (S.at === 'fort') { if (G.objText === '回卡車') L.push({ p: T.p.clone().add(V(0, 1.5, 0)), h: 1.5 }); else if (S.fort >= FORT.waves.length) for (const c of S.blocks) if (!c.dead) L.push({ p: c.p.clone(), h: 2.6 }); } if (F.up && S.at === 'run') L.push({ p: foe.part(foe.torso, 0, 2.58, 3.0, V()), h: .1 }); if (F.on && S.at === 'run') for (const t of Y.tankers) if (!t.dead && F.z > t.z - 26 && F.z < t.z + 10) L.push({ p: t.p.clone(), h: 1.6 }); if (S.at === 'wait' && !B.down) L.push({ p: Y.boulder.position.clone().add(V(0, -5, 0)), h: .1 }); for (const a of air) if (a.on && !a.dead && a.t > 1) L.push({ p: a.p.clone(), h: 2.4 }); return L; },
    armor: () => C.seat ? .8 : 1, music: () => S.at === 'sealed' || S.at === 'end' ? 'eLoss' : 'eRun', intensity: () => S.at === 'end' || S.at === 'sealed' ? .2 : S.at === 'run' && T.z < 40 ? .55 : F.on || air.some((a) => a.on) || S.at === 'village' || S.at === 'gate' ? 1 : .8, ground: () => C.seat ? 'metal' : 'gravel',
  };
  // ---- 結尾：石頭那邊有人在敲，黑犬看著前面
  function shot(cam) {
    if (S.at === 'sealed') { const k = clamp((S.t - 1.7) / 7, 0, 1); cam.position.set(cx(3022), gy(3022) + 1.7, 3024 - k * 3.5); cam.lookAt(cx(3000), gy(3000) + 2.7, 3000); cam.fov = 50; return; }
    const k = ease(clamp(S.t / 9, 0, 1)), p = local(.80 - k * .22, 2.50, 1.62 - k * .04, _a), q = local(-.58, 2.27, 1.16, _b); cam.position.copy(p); cam.up.copy(UP); cam.lookAt(q); cam.fov = 40;
  }
  dog.show(false); T.z = 1238; poseTruck(0); placeRock(false); T.v = 0; return C;
}
