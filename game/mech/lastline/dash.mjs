// 第四章「全速」：車隊在海上公路狂奔，蒼焰邊飛邊打。追兵 → 橫橋 → 隧道 → 巨型地效船「黑鯨」。
//   車隊停在原地、整條路往後退：走位、鎖定、飛彈都跟平地一樣；飛行就是跟車隊保持同速。
import * as THREE from 'three';
import { createConvoy } from './convoy.js';
import { buildDash } from './dash-set.mjs';
import { Prey, Convoy, Whale } from './dash-foes.mjs';
import { X0, DECK, SEA, HALF, SPAN, PACE, TUBE, TALL, ARENA, TRUCKS, START, TOWER, BARS, LEGS, WHALE, RAM, squeeze, blocks, dodge, roof } from './dash-plan.mjs';

const read = (k) => { try { return JSON.parse(localStorage.getItem('lastline.' + k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem('lastline.' + k, JSON.stringify(v)); } catch {} };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = V(1, 1, 1), none = new THREE.Matrix4().makeScale(0, 0, 0), UP = V(0, 1, 0), DOG = '黑犬';
const SLOT = [58, 80, 20, 40], page = new URL('./', import.meta.url);

export function createMission({ scene, world, camera, player, hero, fx, config, combat, zhud, input, audio, cockpit, fail, resumeSave, saveChapter }) {
  const set = buildDash(scene), src = createConvoy(new THREE.Group()), fleet = new Convoy(set, src.trucks[0].children, TRUCKS.length), whale = new Whale(set), spray = set.spray;
  for (const n of ['lastline-sea']) { const o = scene.getObjectByName(n); if (o) o.visible = false; }
  // 港口整片收起來：這一章在外海，看不到；遠方的城市和山留著
  const port = scene.children.filter((o) => o !== set.root && /^(lvl-|harbor|port|lastline-)/.test(o.name)); for (const o of port) o.visible = false;
  const box = new THREE.Box3(), size = V(); let known = 0, ready = false;
  function tuck() {   // 陸地上的東西（包括比較晚才讀好的道具）全部收起來
    if (scene.children.length === known) return; known = scene.children.length;
    for (const o of scene.children) { if (!o.visible || o.userData.dash || o === set.root || o === hero.root || o.isMesh && !o.frustumCulled) continue; o.userData.dash = 1; if (!o.isMesh && (ready || !o.isGroup)) continue; box.setFromObject(o); if (box.isEmpty()) continue; box.getSize(size); if (box.max.x < 1400 && Math.max(size.x, size.z) < 1600) o.visible = false; }
  }
  const height0 = world.height.bind(world), wet = SEA + .6;
  world.height = (x, z) => (Math.abs(x - X0) > 700 ? height0(x, z) : Math.abs(x - X0) < (S.k > .9 ? 21 : HALF + .4) && Math.abs(z) < 620 ? DECK : wet);
  world.bounds = { x0: X0 + ARENA.u0, x1: X0 + ARENA.u1, z0: ARENA.z0, z1: ARENA.z1 };
  // 車頂站得住
  for (const [u, z] of TRUCKS) world.addCollider({ x0: X0 + u - 1.9, x1: X0 + u + 1.9, z0: z - 5, z1: z + 6, top: DECK + 4.2 });
  fx.wind?.set(0, 0, PACE * .92); fx.smokeColumn = () => {};   // 煙往後飄；不留不會動的煙柱
  const light = { sun: world.sun.intensity, hemi: world.hemi.intensity, env: scene.environmentIntensity, col: world.hemi.color.clone(), fog: scene.fog.density };

  const S = { roll: 300, leg: 0, active: false, t: 0, hp: 100, door: null, gate: null, shore: Infinity, bridge: Infinity, noTower: false, bars: [], cars: [], haul: [], plan: [], readyAt: 0, dark: 0, edge: Infinity, shot: 6, rams: [], dogT: 0, kick: 0, skim: 0, drops: new Map() };
  let film = null, finished = false, stopped = false, kills = 0, time = 0, checkpoint = null, startWave = 0, clock = 0, homing = 0;
  const jump = +new URLSearchParams(globalThis.location?.search || '').get('wave') || 0, saved = jump ? { chapter: 4, wave: jump, hp: 100 } : resumeSave ? read('checkpoint') : null;   // wave＝測試用：直接從第幾段開始
 
  if (saved?.chapter === 4 && !saved.breakout && Number.isInteger(saved.wave) && saved.wave >= 0 && saved.wave < LEGS.length) { startWave = saved.wave; S.hp = clamp(+saved.hp || 100, 55, 100); kills = +saved.kills || 0; time = +saved.time || 0; checkpoint = { ...saved }; }
  const Z = (s) => S.roll - s, local = (p) => [p.x - X0, p.y - DECK, p.z], put = (u, h, z, o = V()) => o.set(X0 + u, DECK + h, z);

  // ---------------------------------------------------------------- 車隊
  const sway = TRUCKS.map((_, i) => ({ p: i * 1.7, hit: 0 }));
  function drawFleet(dt) {
    TRUCKS.forEach(([u, z], i) => {
      const w = sway[i]; w.hit = Math.max(0, w.hit - dt * 2); const x = u + Math.sin(clock * .7 + w.p) * .35, zz = z + Math.sin(clock * .43 + w.p * 2) * 1.1, y = Math.abs(Math.sin(clock * 9 + w.p)) * .05 + w.hit * .15;
      _m.compose(_a.set(x, y + .02, zz), _q.setFromEuler(_e.set(w.hit * .03, Math.PI + Math.cos(clock * .7 + w.p) * .02, Math.sin(clock * 1.3 + w.p) * .012 + w.hit * .05 * Math.sin(clock * 30))), _s.set(1, 1, 1)); for (const im of fleet.trucks) im.setMatrixAt(i, _m); w.x = x; w.z = zz;
    });
    for (const im of fleet.trucks) im.instanceMatrix.needsUpdate = true;
    // 最後一輛的車頂機槍：黑犬
    const w = sway[4], q = S.dogAim; const yaw = q ? Math.atan2(-(q.x - X0 - w.x), -(q.z - w.z)) : Math.PI; S.dogYaw = S.dogYaw === undefined ? yaw : S.dogYaw + Math.atan2(Math.sin(yaw - S.dogYaw), Math.cos(yaw - S.dogYaw)) * (1 - Math.exp(-dt * 7));
    fleet.top.setMatrixAt(0, _m.compose(_a.set(w.x, 4.2, w.z + 1.5), _q.setFromEuler(_e.set(0, S.dogYaw, 0)), _s)); fleet.top.instanceMatrix.needsUpdate = true;
  }
  function dog(dt, C) {
    S.dogT -= dt; if (S.dogT > 0 || film) return; let q = null, b = 190; for (const e of C.enemies) if (!e.dead && !e.gone && e.kind === 'prop' && !e.big) { const d = Math.hypot(e.pos.x - X0, e.pos.z - 44); if (d < b) { b = d; q = e; } }
    if (!q) for (const e of C.enemies) if (!e.dead && !e.gone) { const d = Math.hypot(e.pos.x - X0, e.pos.z - 44); if (d < b) { b = d; q = e; } }
    S.dogAim = q ? q.pos : null; if (!q) { S.dogT = .3; return; } S.dogN = (S.dogN || 0) + 1; S.dogT = S.dogN % 14 ? .09 : 1.1;
    const from = put(sway[4].x, 5.8, sway[4].z + 1), to = q.chest(V()).add(V(rr(-1.6, 1.6), rr(-1, 1), rr(-1.6, 1.6))), d = to.clone().sub(from).normalize(); fx.muzzle(from.addScaledVector(d, 3), d, 'mg'); fx.tracer(from, to); if (S.dogN % 2) audio.mg(from); if (S.dogN % 3 === 0) { fx.impact(to, d.negate(), 'armor'); C.damageEnemy(q, q.kind === 'prop' ? 9 : 24, 0, to, d, false, true); }
  }
  function hitFleet(n, i = Math.floor(Math.random() * 5)) { S.hp = Math.max(0, S.hp - n); sway[i].hit = 1; S.hpT = 1; }
  const truckAt = (i, h = 2.6) => put(sway[i].x ?? TRUCKS[i][0], h, sway[i].z ?? TRUCKS[i][1]);

  // ---------------------------------------------------------------- 飛行的敵機：從後面貼著海面追上來，超過你再掉頭
  function jet(kind, u, t) {
    const C = combat(); C.events.push({ spawn: true, t, fn: () => {
      const e = C.spawn(kind, 0, 1, { x: X0 + u, z: 150, y: 0 }), low = Math.abs(u) > HALF + 8, a = put(u * 1.5, low ? -9 : 34, 330), b = put(u, low ? 2 : 30, 60), c = put(u * .8, 26, -110); let k = 0;
      e.entry = null; e.dropping = false; e.grounded = false; e.airborne = true; e.dash = { h: 16 + Math.random() * 30, p: Math.random() * 9 }; e.pos.copy(a); e.fireCd = 1.4; e.vel.set(0, 0, 0);
      e.script = (dt) => {
        k += dt / 2.5; const o = _a.copy(e.pos), q = 1 - k; e.pos.set(0, 0, 0).addScaledVector(a, q * q).addScaledVector(b, 2 * q * k).addScaledVector(c, k * k); e.vel.subVectors(e.pos, o).divideScalar(Math.max(dt, .001)); e.los = true; e.thrust = 1; e.face = Math.atan2(e.vel.x, e.vel.z);
        e.m.animate(dt, { vel: _b.copy(e.vel).setZ(e.vel.z - PACE), grounded: false, boost: 0, flight: 1, torsoYaw: e.face, pitch: 0, thrust: 1, aim: null, lean: .25 }); audio.enemyBoost(e.id, e.pos, 1);
        if (e.pos.y < DECK - 4) wash(e.pos.x - X0, e.pos.z, 1.2); if (k >= 1) { e.script = null; e.vel.multiplyScalar(.3); } return true;
      };
    } });
  }
  function fly(dt, C) {
    for (const e of C.enemies) {
      if (e.vehicle || e.ride) continue;
      if (e.dead) { if (!e.gone) { e.sink = (e.sink || 0) + dt; e.pos.z += PACE * .8 * smooth(0, 1.2, e.sink) * dt; if (e.pos.y < wet + 5 && !e.splash && Math.abs(e.pos.x - X0) > HALF) { e.splash = true; plume(e.pos.x - X0, e.pos.z, 1.5); } } continue; }
      if (e.script || !e.dash) continue; e.airborne = true; e.airContact = 3; e.airNavT = 1; e.grounded = false; let h = e.dash.h + 8 * Math.sin(clock * .8 + e.dash.p);
      for (const b of S.bars) { const z = Z(b.s), B = BARS[b.kind]; if (z > e.pos.z + 25 || z < e.pos.z - 230) continue; if (h < B.y1 + 9 && h + TALL > B.y0 - 6 && Math.abs(e.pos.x - X0) < B.half + 12) h = B.y1 + 14; }
      h = lerp(h, 13, S.k); e.airHeight = DECK + h; if (S.k > .5) e.pos.y = Math.min(e.pos.y, DECK + 17);
    }
  }

  // ---------------------------------------------------------------- 路上的武裝車
  function car(u, t) {
    const C = combat(); C.events.push({ spawn: true, t, fn: () => {
      const c = { u, z: 310, v: -60, slot: SLOT[S.carN++ % SLOT.length], state: 'run', y: 0, vy: 0, rx: 0, ry: 0, rz: 0, vx: 0, aim: Math.PI, t: 0, sway: Math.random() * 6 }; S.cars.push(c);
      c.e = new Prey(C.nextId++, { label: '武裝車', ap: 1500, score: 80, r: 3.1, half: 1.1, scale: .46, onKilled: () => { c.state = 'wreck'; c.vz = PACE * .75; c.vy = 7; c.vx = Math.sign(c.u) * rr(2, 6); c.wx = rr(2, 5); c.wy = rr(-3, 3); c.wz = rr(-4, 4); audio.vehicleStop?.(c.e.id); boom(c.e.pos, 1.5); } }); C.enemies.push(c.e); place(c);
    } });
  }
  const place = (c) => put(c.u, c.y + 2, c.z, c.e.pos);
  function boom(p, size) { fx.explosion(p.clone(), size); audio.explosion(p.clone(), size); const d = p.distanceTo(player.pos); if (d < 240) combat().cockpit.kick('hit', (1 - d / 240) * Math.min(1, size * .4), 0); }
  const shotAt = (from, to, hurt, i) => { const d = _c.subVectors(to, from).normalize(); fx.muzzle(from, d, 'mg'); fx.tracer(from.clone(), to.clone()); audio.mg(from); if (Math.random() < .5) { fx.impact(to.clone(), d.clone().negate(), 'metal'); hitFleet(hurt, i); } };
  function cars(dt, C) {
    let n = 0; const pc = player.pos;
    for (const c of S.cars) {
      c.t += dt;
      if (c.state === 'run') {
        const want = clamp((c.slot - c.z) * .9, -62, 40); c.v = damp(c.v, want, 2.2, dt); c.z += c.v * dt; const lane = Math.sign(c.u) * (7.8 + .5 * Math.sin(clock * .9 + c.sway)); c.ry = clamp((lane - c.u) * .06, -.2, .2); c.u = damp(c.u, lane, 2, dt); c.y = Math.abs(Math.sin(clock * 11 + c.sway)) * .04; c.rx = (c.v - (c.ov ?? c.v)) * .1; c.ov = c.v; place(c);
        audio.vehicleLoop?.(c.e.id, c.e.pos, 'tank', .9); const e = c.e; e.fireCd -= dt; const muz = put(c.u - Math.sin(c.aim) * 4, c.y + 3.4, c.z - Math.cos(c.aim) * 4);
        if (e.fireCd <= 0 && c.z < 150) { e.burst = 7; e.burstT = 0; e.fireCd = rr(2.6, 3.8); c.foe = Math.random() < .55 ? Math.floor(rr(0, 5)) : -1; }
        const to = c.foe >= 0 ? truckAt(c.foe) : _b.copy(pc).setY(pc.y + 11), yaw = Math.atan2(-(to.x - X0 - c.u), -(to.z - c.z)); c.aim += Math.atan2(Math.sin(yaw - c.aim), Math.cos(yaw - c.aim)) * (1 - Math.exp(-dt * 8));
        if (e.burst > 0 && (e.burstT -= dt) <= 0 && !film && !C.dead) { e.burst--; e.burstT = .1; if (c.foe >= 0) shotAt(muz, to.clone().add(V(rr(-1, 1), rr(-1, 1), rr(-3, 3))), .8, c.foe); else { const p = _b.clone(), d = p.distanceTo(muz); if (d < 330) C.bullet(e, muz, p, d); } }
      } else {
        c.vy -= 26 * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.vz = Math.min(PACE, c.vz + 20 * dt); c.u += c.vx * dt; c.rx += c.wx * dt; c.ry += c.wy * dt; c.rz += c.wz * dt; if (Math.abs(c.u) < HALF - .6 && c.y < .9) { if (c.vy < -3) { fx.impact(put(c.u, .6, c.z), UP, 'metal'); audio.impact(put(c.u, .6, c.z), 'metal'); } c.y = .9; c.vy = Math.abs(c.vy) * .42; c.wx *= .7; }
        if (Math.abs(c.u) > HALF - 1.6 && c.y < 1.4 && Math.abs(c.u) < HALF) { c.vx *= -.5; c.u = Math.sign(c.u) * (HALF - 1.7); }
        if (c.y < -15 && !c.wet) { c.wet = true; plume(c.u, c.z, .8); } if (Math.random() < dt * 30) fx.trail(put(c.u, c.y + 1.5, c.z));
        for (const o of S.cars) if (o.state === 'run' && Math.abs(o.u - c.u) < 4 && o.z > c.z - 2 && o.z - c.z < 8) { C.note('撞爛', 'am'); C.damageEnemy(o.e, 9999, 0, o.e.pos.clone(), V(0, 0, 1)); }   // 殘骸往後滾，撞翻後面那台
        if (c.z > 420 || c.wet) c.gone = true;
      }
    }
    S.cars = S.cars.filter((c) => !c.gone); for (let i = 0; i < 8; i++) { const c = S.cars[i]; if (!c) { fleet.car.setMatrixAt(i, none); fleet.gun.setMatrixAt(i, none); continue; } _m.compose(_a.set(c.u, c.y, c.z), _q.setFromEuler(_e.set(c.rx, c.ry, c.rz)), _s); fleet.car.setMatrixAt(i, _m); fleet.gun.setMatrixAt(i, new THREE.Matrix4().makeRotationY(c.aim - c.ry).setPosition(0, 2.5, .3).premultiply(_m)); n++; }
    fleet.car.instanceMatrix.needsUpdate = fleet.gun.instanceMatrix.needsUpdate = true; return n;
  }

  // ---------------------------------------------------------------- 隧道裡：前面兩台拖車，上面站著重裝機
  function hauler(u, z, t) {
    const C = combat(); C.events.push({ spawn: true, t: t + .1, fn: () => {
      const h = { u, z: z - 330, slot: z, v: 0, vv: 0, ry: 0, rz: 0, y: 0, state: 'run' }; S.haul.push(h);
      const e = h.e = C.spawn('heavy', 0, 1, { x: X0 + u, z: h.z, y: 0 }); e.entry = null; e.dropping = false; e.grounded = true; e.ride = h; e.fireCd = 1.5; e.altCd = 3; const at = () => put(h.u, h.y + 1.96, h.z + .5, e.pos); at();
      e.script = (dt) => { at(); if (e.stagT > 0) e.stagT -= dt; e.los = true; e.vel.set(0, 0, 0); const pc = hero.bones.torso.getWorldPosition(V()), d = pc.distanceTo(e.pos), yaw = Math.atan2(pc.x - e.pos.x, pc.z - e.pos.z); e.face += Math.atan2(Math.sin(yaw - e.face), Math.cos(yaw - e.face)) * (1 - Math.exp(-dt * 5)); if (e.stagT <= 0 && !film) C.enemyFire(e, dt, d, pc); e.lunge = 0; const fire = e.charge > 0 || e.volley > 0; e.m.animate(dt, { vel: e.vel, grounded: true, contactRange: d, clearance: 0, groundAt: () => DECK + h.y + 1.96, boost: 0, flight: 0, torsoYaw: e.face, pitch: 0, thrust: 0, lookAt: pc, aim: pc, low: .5, guard: false, stagger: e.stagT, over: 0, plant: 0, brace: fire ? 1 : 0 }); return true; };
    } });
  }
  // 迎面衝過來的拖車：在撞上車隊之前打爆它
  function ram(u, t) {
    const C = combat(); C.events.push({ spawn: true, t, fn: () => {
      const h = { u, y: 0, z: RAM.from, ry: Math.PI, rz: 0, ram: true, state: 'run', t: 0 }; S.rams.push(h); audio.alert('lock');
      h.e = new Prey(C.nextId++, { label: '油罐車', ap: RAM.ap, score: 120, r: RAM.r, half: 1.2, scale: .62, onKilled: () => { h.state = 'wreck'; h.t = 0; h.side = Math.sign(h.u) || (Math.random() < .5 ? -1 : 1); boom(put(h.u, 3, h.z), 2.6); boom(put(h.u, 3, h.z - 7), 1.6); C.slowmo = Math.max(C.slowmo, .1); S.cars.forEach((c) => { if (c.state === 'run' && Math.abs(c.z - h.z) < 18) C.damageEnemy(c.e, 9999, 0, c.e.pos.clone(), V(0, 0, 1)); }); } }); h.e.big = true; C.enemies.push(h.e); put(h.u, 3, h.z, h.e.pos);
    } });
  }
  function rams(dt, C) {
    for (const h of S.rams) {
      h.t += dt; if (h.state === 'run') {
        h.z += RAM.speed * dt; h.ry = Math.PI + Math.sin(h.t * 2.3) * .03; h.u += Math.sin(h.t * 1.7 + h.z * .01) * dt * .5; put(h.u, 3, h.z, h.e.pos); h.e.vel.set(0, 0, RAM.speed); if (Math.random() < dt * 24) fx.impact(put(h.u + rr(-2, 2), .8, h.z + 12), UP, 'metal');
        if (h.z > -66) { C.damageEnemy(h.e, 99999, 0, h.e.pos.clone(), V(0, 0, 1)); if (!h.e.dead) h.e.dead = h.e.gone = true; h.state = 'wreck'; h.side ??= 1; hitFleet(RAM.hurt, 0); hitFleet(RAM.hurt * .5, 1); C.cockpit.kick('hit', 1.1, 0); C.note('撞上車隊了', 'am'); }
      } else { h.z += Math.min(PACE, 30 + h.t * 50) * dt; h.u += h.side * 9 * dt * smooth(0, .4, h.t); h.ry += h.side * 1.6 * dt; h.rz = h.side * smooth(.1, .9, h.t) * 1.35; h.y = h.t < .5 ? Math.sin(h.t * 6.28) * 1.6 : Math.abs(h.u) > HALF + 2 ? h.y - 24 * dt : 0; if (Math.random() < dt * 40) fx.trail(put(h.u, 3, h.z)); if (h.y < -15 && !h.wet) { h.wet = true; plume(h.u, h.z, 1.2); } if (h.wet || h.z > 300) h.gone = true; }
    }
    S.rams = S.rams.filter((h) => !h.gone);
  }
  function haulers(dt, C) {
    rams(dt, C);
    S.haul.forEach((h) => {
      if (h.state === 'run') { h.z = damp(h.z, h.slot, .9, dt); h.u = Math.sign(h.u) * (8.2 + .4 * Math.sin(clock * .8 + h.slot)); h.ry = Math.cos(clock * .8 + h.slot) * .012; if (h.e?.dead) { h.state = 'brake'; h.t = 0; C.note('拖車失控', 'am'); boom(put(h.u, 2, h.z - 9), 1.3); } }
      else { h.t += dt; h.vv = Math.min(58, h.vv + 26 * dt); h.z += h.vv * dt; h.ry += Math.sign(h.u) * dt * .22; h.rz += Math.sign(h.u) * dt * .3 * smooth(.5, 1.6, h.t); h.u = Math.sign(h.u) * Math.min(12.5, Math.abs(h.u) + dt * 1.6); if (h.e && !h.e.gone) put(h.u, 1.96, h.z + .5, h.e.pos); if (Math.random() < dt * 26) fx.impact(put(h.u + Math.sign(h.u) * 2.6, 1, h.z + rr(-8, 8)), UP, 'metal'); if (Math.random() < dt * 20) fx.trail(put(h.u, 3, h.z)); if (!h.blow && h.t > 1.9) { h.blow = true; boom(put(h.u, 2.5, h.z), 2.4); boom(put(h.u, 3, h.z - 9), 1.6); } if (h.z > 300) h.gone = true; }
    });
    S.haul = S.haul.filter((h) => !h.gone); const row = [...S.haul, ...S.rams]; for (let i = 0; i < 9; i++) { const h = row[i]; fleet.haul.setMatrixAt(i, h ? _m.compose(_a.set(h.u, h.y, h.z), _q.setFromEuler(_e.set(0, h.ry, h.rz)), _s) : none); } fleet.haul.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- 水花
  function wash(u, z, k = 1) { const y = SEA - DECK; for (let i = 0; i < 2; i++) spray.emit(u + rr(-3, 3) * k, y + rr(0, 1.5), z + rr(-4, 4), rr(-7, 7) * k, rr(5, 11) * k, rr(20, 60), rr(2.4, 5) * k, rr(.7, 1.3)); }
  function plume(u, z, k = 1) { const y = SEA - DECK; for (let i = 0; i < 26; i++) spray.emit(u + rr(-4, 4) * k, y + 1, z + rr(-4, 4) * k, rr(-13, 13) * k, rr(12, 34) * k, rr(0, 40), rr(5, 11) * k, rr(1.2, 2.3)); audio.explosion(put(u, y, z), .5 * k); }

  // ---------------------------------------------------------------- 橫在路上的東西
  function bars(dt, C) {
    const p = player.pos, [u, h] = local(p); S.sign = null;
    for (const b of S.bars) {
      if (b.gone) continue; const z = Z(b.s), B = BARS[b.kind], rel = z - p.z, was = b.rel; b.rel = rel; const hit = blocks(B, u, h), eta = -rel / PACE;
      if (rel < 0 && eta < 2.6 && !film && !C.dead) { if (!b.told) { b.told = true; if (!B.soft) audio.alert('lock'); } if (hit && !B.soft) S.sign = { up: dodge(B, h) > h, eta }; }
      if (was !== undefined && was < 0 && rel >= 0 && hit && !film && !C.dead) {
        C.hurt(B.hurt, p.clone().add(V(0, 9, -6)), 'blast'); C.cockpit.kick('hit', 1.2, 0); fx.impact(p.clone().add(V(0, 10, -4)), V(0, 0, 1), 'metal'); fx.dust(p.clone().add(V(0, 8, 0)), 2.4); audio.impact(p, 'armor');
        if (B.soft) { b.gone = true; fx.explosion(put(clamp(u, -9, 9), 23, z), 1.1); audio.explosion(p, .8); } else { const to = dodge(B, h); player.vel.y = to > h ? 34 : -34; p.y = DECK + lerp(h, to, .75); player.flightAltitude = p.y; }
      }
      if (rel > 420) b.gone = true;
    }
    S.bars = S.bars.filter((b) => !b.gone);
    if (S.bridge < Infinity && !S.noTower) {   // 主塔：柱子在路兩邊，橫樑很高
      const n = Math.max(0, Math.round((S.roll - S.bridge) / TOWER.gap)); for (const k of [n, n + 1]) { const s = S.bridge + k * TOWER.gap, rel = Z(s) - p.z, old = rel - PACE * dt; const leg = Math.abs(Math.abs(u) - TOWER.leg) < TOWER.wide + 4 && h < 72, top = Math.abs(u) < TOWER.leg && h < TOWER.beam[1] && h + TALL > TOWER.beam[0]; if (film || C.dead) continue; if (rel < 0 && -rel < PACE * 2.4 && (leg || top)) S.sign = { up: false, side: leg ? (Math.abs(u) < TOWER.leg ? -Math.sign(u) : Math.sign(u)) : 0, eta: -rel / PACE }; if (old < 0 && rel >= 0 && (leg || top)) { C.hurt(700, p.clone().add(V(0, 9, -6)), 'blast'); C.cockpit.kick('hit', 1.3, 0); fx.impact(p.clone().add(V(0, 10, -4)), V(0, 0, 1), 'metal'); audio.impact(p, 'armor'); if (leg) p.x = X0 + Math.sign(u) * (Math.abs(u) < TOWER.leg ? 9 : 26); else p.y = DECK + 42; } }
    }
  }

  // ---------------------------------------------------------------- 黑鯨
  const w = whale;
  function call(u = 150) { w.reset(); w.state = 'enter'; w.root.visible = true; w.u = u; w.t = 0; }
  function arm(list, name, ap, r, meshes) { const C = combat(); list.forEach((p, i) => { const e = new Prey(C.nextId++, { label: name, ap, score: 200, r, half: 1, scale: .72, onKilled: () => { boom(e.pos, 2.2); meshes[i].visible = false; w.part++; C.slowmo = Math.max(C.slowmo, .12); } }); e.big = true; e.at = p; e.i = i; e.mesh = meshes[i]; w.world(p, e.pos); w.prey.push(e); C.enemies.push(e); }); }
  function whaleTick(dt, C) {
    if (!w.up) return; w.t += dt; const pc = _b.copy(player.pos).setY(player.pos.y + 11), flat = SEA - DECK + WHALE.low;
    let u = w.u, y = w.y, z = w.z, bank = w.bank;
    if (w.state === 'enter') { const k = clamp(w.t / 6.2, 0, 1); z = lerp(440, -8, k ** .72); u = lerp(16, WHALE.side, smooth(.42, 1, k)); y = lerp(50, flat, smooth(.45, 1, k)); bank = -.4 * Math.sin(Math.PI * smooth(.36, 1, k)); if (k >= 1) { w.state = 'guns'; w.t = 0; w.leanT = 11; w.msl = 6; arm(WHALE.guns, '砲塔', WHALE.gunAp, 3.4, w.gun); S.bridge = S.roll + 1700; C.say('打掉砲塔', '', 2.4, 'am'); } }
    else if (w.state === 'guns' || w.state === 'engines') {
      const gone = w.state === 'engines' ? w.part - 4 : 0; let tu = WHALE.side + 10 * Math.sin(clock * .31), ty = flat + 1.6 * Math.sin(clock * .8), tb = -.03 + .03 * Math.sin(clock * .6); z = damp(z, -4 + 26 * Math.sin(clock * .21) + gone * 3, .6, dt);
      const now = w.left; if (w.old !== undefined && w.lean && now < w.old) w.hurt += w.old - now; w.old = now; w.leanT -= dt;
      const towerNear = S.bridge < Infinity && [0, 1, 2].some((k) => { const n = Math.max(0, Math.floor((S.roll - S.bridge) / TOWER.gap)) + k, s = S.bridge + n * TOWER.gap, zz = Z(s); return zz > -PACE * 7.5 && zz < 120; });
      if (!w.lean && w.leanT <= 0 && !towerNear && !film) { w.lean = 1; w.lt = 0; w.hurt = 0; audio.alert('missile'); audio.groan?.(w.root.getWorldPosition(V()), 1); }
      if (w.lean) { w.lt += dt; if (w.lt < WHALE.warn) { tb = -.14; tu = WHALE.side + 14; if (w.hurt > WHALE.stop) { w.lean = 0; w.leanT = 13; w.shy = 2.2; C.note('打退了', 'cy'); boom(w.world([-30, 12, 0]), 1.8); } } else if (w.lt < WHALE.warn + 2.6) { tu = WHALE.lean; ty = 1; tb = .1; if (w.u < 62 && !w.cut) { w.cut = true; const h = player.pos.y - DECK, uu = player.pos.x - X0, tip = w.u - 48; if (uu > tip - 3 && uu < w.u && h < 15 && h > -14 && Math.abs(player.pos.z - w.z) < 24) { C.hurt(1300, w.world([-30, 12, 0]), 'blast'); player.vel.y = 30; player.vel.x = -40; C.cockpit.kick('hit', 1.5, 1); } hitFleet(7, 2); S.kick = .8; } if (w.cut && Math.random() < dt * 34) { const q = put(rr(-6, 12), rr(3, 9), w.z + rr(-16, 16)); fx.impact(q, UP, 'metal'); if (Math.random() < .2) boom(q, .7); } } else { w.lean = 0; w.cut = false; w.leanT = rr(13, 17); } }
      if (w.shy > 0) { w.shy -= dt; tu = WHALE.side + 34; tb = -.26; } u = damp(u, tu, w.lean && w.lt > WHALE.warn ? 1.9 : .9, dt); y = damp(y, ty, 1.5, dt); bank = damp(bank, tb, 1.6, dt); w.pitch = damp(w.pitch, -.004 * gone, 1, dt);
      // 砲塔與飛彈
      for (const e of w.prey) if (!e.dead && e.at && w.state === 'guns' && !film && !C.dead) { const m = e.mesh, d = pc.distanceTo(e.pos); e.fireCd -= dt; if (e.fireCd <= 0) { e.fireCd = rr(2.6, 4); e.burst = 8; e.burstT = 0; e.foe = Math.random() < .35 ? Math.floor(rr(0, 5)) : -1; } const to = e.foe >= 0 ? truckAt(e.foe) : pc; const q = w.root.worldToLocal(_a.copy(to)).sub(m.position), yaw = Math.atan2(-q.x, -q.z); m.rotation.y += Math.atan2(Math.sin(yaw - m.rotation.y), Math.cos(yaw - m.rotation.y)) * (1 - Math.exp(-dt * 5)); if (e.burst > 0 && (e.burstT -= dt) <= 0) { e.burst--; e.burstT = .13; const muz = m.localToWorld(V(e.burst % 2 ? .8 : -.8, 1.3, -10)); if (e.foe >= 0) shotAt(muz, to.clone().add(V(rr(-2, 2), rr(-1, 1), rr(-3, 3))), .8, e.foe); else C.bullet(e, muz, pc.clone(), d); } }
      w.msl -= dt; if (w.msl <= 0 && !film && !C.dead && !w.lean) { w.msl = w.state === 'engines' ? 8 : 10; const n = 6; for (let i = 0; i < n; i++) C.events.push({ t: i * .16, fn: () => { if (!w.up || C.dead) return; const p = w.world([i % 2 ? 2.4 : -2.4, 24, [-54, -2, 16][i >> 1]]), v = V(rr(-6, 6) - 10, rr(28, 38), rr(-14, 4)); C.missiles.push({ own: 'enemy', pos: p, vel: v, target: 'player', t: 0, speed: v.length(), vmax: 118, acc: 90, turn: 1.4, dmg: 260, h: fx.missile('enemy'), life: 7.5, from: p.clone() }); fx.muzzle(p, v.clone().normalize(), 'beam'); audio.missileLaunch3d(p); } }); }
      const alive = w.prey.filter((e) => !e.dead).length; if (!alive && w.prey.length) { w.old = undefined; w.lean = 0; w.cut = false; w.leanT = 12; if (w.state === 'guns') { w.state = 'engines'; w.prey = []; arm(WHALE.engines, '引擎', WHALE.engineAp, 3.2, w.eng); w.msl = 4; jet('grunt', -30, 5); jet('grunt', -36, 6); C.say('打掉引擎', '', 2.4, 'am'); audio.ui('clear'); } else { w.state = 'fall'; w.t = 0; startFilm('crash'); } }
    } else if (w.state === 'fall') {
      const t = w.t; y = damp(y, -19 - 3 * smooth(2, 5, t), 1.5, dt); w.pitch = damp(w.pitch, -.1 + .06 * smooth(1.6, 4, t), 1.4, dt); w.speed = damp(w.speed, t > 1.3 ? 58 : 0, .9, dt); z += w.speed * dt; w.yaw = damp(w.yaw, .75 * smooth(1.6, 4.4, t), 1.4, dt); u = damp(u, t > 1.4 ? 26 : 88, .75, dt); bank = damp(bank, .24 * smooth(1, 3, t), 1.2, dt);
      if (Math.random() < dt * (t < 3 ? 2.6 : 6) && z < 420) boom(w.world([rr(-40, 40), rr(6, 18), rr(-70, 80)]), rr(1.2, 2.4)); for (let i = 0; i < 5; i++) { const p = w.world([rr(-48, 48), 2, rr(-80, 10)]); spray.emit(p.x - X0, SEA - DECK + 1, p.z, rr(-18, 18), rr(14, 42) * smooth(.3, 1.6, t), rr(10, 60), rr(8, 17), rr(1.1, 2)); }
      if (t > 3.1) S.edge = Math.max(74, 260 - (t - 3.1) * 42); if (z > 560) { w.state = 'off'; w.root.visible = false; }
    }
    if (![u, y, z, bank].every(Number.isFinite)) return; w.u = u; w.y = y; w.z = z; w.bank = bank; w.place();
    for (const e of w.prey) if (!e.dead) { w.world(e.at, e.pos); if (w.state === 'guns') e.pos.y += 1; }
    // 引擎噴火、壞掉的地方冒煙、船尾的浪
    w.eng.forEach((m, i) => { const on = m.visible, k = (w.state === 'engines' ? 1.25 : .8) * rr(.85, 1.15); w.flame.setMatrixAt(i, on ? _m.compose(m.position, _q.identity(), _a.set(k, k, k)) : none); }); w.flame.instanceMatrix.needsUpdate = true;
    w.smoke += dt * 30; while (w.smoke > 1) { w.smoke -= 1; const L = [...w.gun, ...w.eng].filter((m) => !m.visible); if (L.length) fx.trail(L[Math.floor(Math.random() * L.length)].getWorldPosition(V())); }
    if (w.y < 0 && w.state !== 'fall') { w.wake += dt * 46; while (w.wake > 1) { w.wake -= 1; const s = Math.random() < .5 ? -1 : 1, tip = Math.random() < .5, p = w.world(tip ? [s * 48, 0, rr(0, 20)] : [s * 7, 0, rr(20, 52)]); spray.emit(p.x - X0, SEA - DECK + .6, p.z, s * rr(4, 16), rr(6, 15), rr(20, 50), rr(4, 8), rr(1, 1.8)); } }
    audio.enemyBoost('whale', w.root.position.clone().setX(X0 + w.u), 1);
    // 不能從船身中間穿過去
    const p = player.pos, q = w.root.worldToLocal(_a.copy(p).setY(p.y + 8)); if (Math.abs(q.x) < 14 && Math.abs(q.z) < 84 && q.y > -10 && q.y < 27) { if (q.y > 17) { p.y += 27 - q.y; player.vel.y = Math.max(0, player.vel.y); player.flightAltitude = p.y; } else p.x += Math.sign(q.x || -1) * (14 - Math.abs(q.x)); }
  }

  // ---------------------------------------------------------------- 電影鏡頭
  const FILM = { intro: 6.4, whale: 5.2, crash: 9.2 };
  function startFilm(kind) { film = { kind, t: 0 }; if (kind === 'crash') { const C = combat(); C.slowmo = Math.max(C.slowmo, .6); C.missiles.forEach((M) => { M.life = 0; }); S.bars = []; S.noTower = true; C.events = C.events.filter((e) => !e.spawn); for (const e of [...C.enemies]) if (!e.dead && !e.gone) C.damageEnemy(e, 1e6, 0, e.pos.clone(), V(0, 0, 1)); } }
  function endFilm() { const k = film.kind; film = null; if (k === 'intro' || k === 'whale') { player.yaw = k === 'whale' ? Math.PI * .72 : START.yaw; player.pitch = -.08; player.vel.set(0, 0, 0); } if (k === 'crash') { S.leg = 9; S.active = false; } }
  const look = (x, y, z, a, b, c, fov = 58) => { camera.position.set(X0 + x, DECK + y, z); camera.up.set(0, 1, 0); camera.lookAt(X0 + a, DECK + b, c); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } };
  function mechAt(u, h, z, yaw, dt) { player.pos.set(X0 + u, DECK + h, z); player.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = 0; player.flying = true; player.grounded = false; player.flightAltitude = DECK + h; player.thrust = 1; void dt; }
  function frame(dt) {
    tuck();
    if (!film) { if (homing) home(dt); return; } const t = film.t += dt, shake = (k) => rr(-k, k);
    if (film.kind === 'intro') {
      const k = smooth(3.7, 6.4, t); mechAt(lerp(58, 0, k), lerp(64, 9, k), lerp(250, START.z, k), START.yaw, dt);
      if (t < 2.1) look(-6.4 + shake(.02), 1.3 + shake(.02), -78 + t * 11, -1.4, 2.6, 20, 50); else if (t < 4.0) look(62 - (t - 2.1) * 6, 6, -34 + (t - 2.1) * 9, -4, 4, 6, 52); else { const q = smooth(4, 6.4, t); look(lerp(-16, 2, q), lerp(5, 26, q), lerp(60, START.z + 24, q), lerp(20, 0, q), lerp(34, 14, q), lerp(170, 0, q), 64); }
    } else if (film.kind === 'whale') { mechAt(-4, 9 + Math.sin(t) * .6, 14, START.yaw, dt); const q = smooth(2.2, 5, t), n = 1 - smooth(4.6, 5.4, t); look(lerp(-9, -16, q) + shake(.09 * n), lerp(3.2, 21, q) + shake(.09 * n), lerp(-46, 74, q), w.u, w.y + lerp(12, 4, q), w.z - lerp(0, 24, q), 66); }
    else { mechAt(24, 22 + Math.sin(t * .8), 8, START.yaw + .1, dt); const q = smooth(2.2, 6, t), k = t > 1 ? .12 : .04; look(lerp(-24, -21, q) + shake(k), lerp(13, 31, q) + shake(k), lerp(-92, -84, q), lerp(60, 9, q), lerp(6, -4, q), lerp(20, 130, q), 56); if (t > 3 && t < 7) S.kick = Math.max(S.kick, .3); }
    if (t > FILM[film.kind]) endFilm();
  }
  function home(dt) { homing += dt; const t = homing; mechAt(lerp(20, 13, smooth(0, 6, t)), 15 + Math.sin(t * .7) * 1.4, 34, START.yaw + .08, dt); look(-30 + t * 1.6, 9 + t * .5, 96 - t * 3.4, 6, 9, -10, 54); }

  // ---------------------------------------------------------------- 一段一段
  function begin(k) {
    const L = LEGS[k], C = combat(); Object.assign(S, { leg: k, active: true, t: 0, shot: 7, carN: 0 }); C.skyFight = true;
    for (const [kind, u, t] of L.jets || []) jet(kind, u, t); for (const [u, t] of L.cars || []) car(u, t); for (const [u, z, t] of L.haulers || []) hauler(u, z, t); for (const [u, t] of L.rams || []) ram(u, t); S.plan = (L.bars || []).map(([kind, t]) => ({ kind, t }));
    if (L.whale) { S.shore = Math.min(S.shore, S.roll); call(16); startFilm('whale'); }
    if (checkpoint?.wave !== k) S.hp = Math.min(100, S.hp + (k ? 15 : 0)); kills += C.stats.kills; C.stats.kills = 0; checkpoint = { chapter: 4, wave: k, hp: S.hp, kills, time, customsClue: null, support: config.support }; write('checkpoint', checkpoint); saveChapter(4);
  }
  const done = () => { const L = LEGS[S.leg]; if (!L) return true; return L.whale ? false : true; };
  function next(k) { // 這一段打完：安排下一段的路
    if (S.set === k) return; S.set = k; S.plan = []; S.active = false;
    if (k === 1) S.readyAt = S.roll + PACE * 3;
    if (LEGS[k].tube) { S.door = S.roll + 950; S.shore = S.door + 420; S.gate = null; S.readyAt = S.door + 70; S.bars = S.bars.filter((b) => b.s < S.door - 260); }
    else if (LEGS[k].out) { S.gate = S.roll + 620; S.readyAt = S.gate + 120; }
    else if (k > 1) S.readyAt = S.roll + PACE * 2.4;
  }
  function scenery(k) {   // 從檢查點開始：直接擺好那一段的路
    for (const c of S.cars) audio.vehicleStop?.(c.e.id);
    Object.assign(S, { door: null, gate: null, shore: Infinity, bridge: Infinity, noTower: false, bars: [], plan: [], cars: [], haul: [], rams: [], edge: Infinity, active: false, set: undefined, leg: k, readyAt: 0, k: 0, sign: null }); set.fall.clear(); whale.reset(); spray.clear(); film = null; homing = 0;
    if (LEGS[k].tube) { S.door = S.roll - 600; S.shore = S.door; } else if (LEGS[k].out || LEGS[k].whale) { S.door = S.roll - 2400; S.gate = S.roll - 420; S.shore = S.door; } S.set = k; S.readyAt = S.roll + PACE * .6;
  }
  function collapse(dt) { if (S.edge === Infinity) return; const base = Math.floor(S.roll / SPAN); for (let k = base - 9; k < base; k++) { const z = Z(k * SPAN + SPAN / 2); if (z < S.edge) continue; const f = S.drops.get(k) || { y: 0, v: 0 }; if (!f.v && z < 330) { const p = put(rr(-7, 7), 0, z); boom(p, 1.6); plume(rr(-12, 12), z, 1.3); } f.v += 26 * dt; f.y += f.v * dt; S.drops.set(k, f); set.fall.set(k, f.y); } }
  function lights(dt) {
    const p = camera.position.z, inside = S.door !== null && Z(S.door) > p && (S.gate === null || Z(S.gate) < p); S.dark = damp(S.dark, inside ? 1 : 0, 3.4, dt); const d = S.dark, beat = .82 + .18 * Math.sin(S.roll / 20 * Math.PI * 2);
    world.sun.intensity = light.sun * (1 - d); world.hemi.intensity = lerp(light.hemi, 1.7 * beat, d); world.hemi.color.copy(light.col).lerp(_warm, d); scene.environmentIntensity = lerp(light.env, .16, d); scene.fog.density = light.fog;
  }
  const _warm = new THREE.Color(1, .66, .36);

  // ---------------------------------------------------------------- 給機甲舞台用的接口
  const panel = document.createElement('section'); panel.className = 'campaign-panel'; panel.hidden = true; document.body.append(panel);
  const close = () => { panel.hidden = true; stopped = false; input.reset(); if (!input.touch.on) input.lock(); };
  panel.addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) { close(); combat().missionRetry(); } });
  if (startWave) config.start = { ...config.start, lines: [] };
  tuck(); ready = true; player.carry = PACE; scenery(startWave); if (!startWave) film = { kind: 'intro', t: 0 }; set.scroll(S, camera.position); drawFleet(.016);

  return {
    quiet: true, kinds: ['grunt', 'brawler', 'ace', 'heavy'], whale, state: S, set,
    // 黑畫面底下先畫過一遍：隧道、黑鯨、車、水花
    warm: [
      [put(0, 20, 90), put(0, 6, 0), () => { S.bars = [{ kind: 'sign', s: S.roll + 200 }, { kind: 'foot', s: S.roll + 320 }, { kind: 'high', s: S.roll + 460 }]; whale.root.visible = true; whale.u = 60; whale.y = 0; whale.z = -90; whale.place(); fleet.car.setMatrixAt(0, _m.makeTranslation(7, 0, 40)); fleet.gun.setMatrixAt(0, _m.makeTranslation(7, 2.5, 40)); fleet.haul.setMatrixAt(0, _m.makeTranslation(-8, 0, -40)); for (const m of [fleet.car, fleet.gun, fleet.haul]) m.instanceMatrix.needsUpdate = true; plume(20, 0, 1); spray.update(.05, 60); set.scroll({ ...S, bridge: S.roll + 500 }, camera.position); }],
      [put(0, 20, 90), put(0, 12, 0), () => { set.scroll({ ...S, door: S.roll - 900, gate: null }, camera.position); }], [put(0, 20, 90), put(0, 12, 0), () => { set.scroll({ ...S, door: S.roll + 60, gate: S.roll + 500 }, camera.position); }],
    ],
    warmed() { scenery(startWave); if (!startWave) film = { kind: 'intro', t: 0 }; combat().skyFight = true; },
    get startWave() { return startWave; }, get hasCheckpoint() { return checkpoint !== null; }, get blocked() { return stopped || finished; }, get waveComplete() { return !film && done(); }, get film() { return !!film || homing > 0; }, frame,
    skip() { if (film && film.t > .8 && film.kind !== 'crash') film.t = Math.max(film.t, FILM[film.kind] - .01); },
    lens(cam) { let [u, h] = local(cam.position); const k = squeeze(cam.position.z, S.door === null ? null : Z(S.door), S.gate === null ? null : Z(S.gate)); if (k > .3) { u = clamp(u, -lerp(60, 18, k), lerp(200, 18, k)); cam.position.x = X0 + u; h = Math.min(h, lerp(90, roof(u), k)); cam.position.y = DECK + h; } if (Math.abs(u) < HALF + 3 && h < 2 && h > -4) cam.position.y = DECK + 2; },
    ready(k) { if (this.blocked || film) return false; next(k); return S.roll >= S.readyAt; },
    onWave(k) { begin(k); },
    restart() { close(); finished = false; const k = checkpoint?.wave ?? 0; S.hp = Math.max(60, checkpoint?.hp ?? 100); if (checkpoint) checkpoint.hp = S.hp; scenery(k); return k; },
    tick(dt) {
      tuck(); if (stopped || finished && !homing) return; const C = combat(); C.skyFight = true; clock += dt; S.t += dt; if (!C.dead && C.phase === 'fight') time += dt; S.roll += PACE * dt;
      S.k = squeeze(player.pos.z, S.door === null ? null : Z(S.door), S.gate === null ? null : Z(S.gate)); const k = S.k, B = world.bounds; B.x0 = X0 + lerp(ARENA.u0, -14, k); B.x1 = X0 + lerp(ARENA.u1, 14, k); const p = player.pos, top = DECK + lerp(ARENA.top, roof(p.x - X0) - 17, k); if (p.y > top) { p.y = damp(p.y, top, 14, dt); player.vel.y = Math.min(0, player.vel.y); player.flightAltitude = p.y; }
      for (let i = S.plan.length - 1; i >= 0; i--) if (S.t >= S.plan[i].t) { S.bars.push({ kind: S.plan[i].kind, s: S.roll + 1500 }); S.plan.splice(i, 1); }
      if (S.active && LEGS[S.leg]?.bars.length && !S.plan.length && S.t > LEGS[S.leg].bars.at(-1)[1] + 5) { S.t = 0; S.plan = LEGS[S.leg].bars.map(([kind, t]) => ({ kind, t })); }   // 打太久：路上的東西再來一輪
      // 橋面底下鑽不過去；貼著海面有水花
      let [u, h] = local(p); if (h < -2.5 && Math.abs(u) < HALF + 6) { p.x = X0 + Math.sign(u || 1) * (HALF + 6); player.vel.x = 0; }
      if (h < -5 && Math.abs(u) > HALF && !film) { S.skim += dt * (player.grounded ? 60 : 26); while (S.skim > 1) { S.skim -= 1; wash(u, p.z + 3, .8); } } else if (player.grounded && Math.abs(u) < HALF) fx.skid(p, _a.set(0, 0, -PACE), .7);
      audio.airflow?.(.62 + .2 * S.k);
      bars(dt, C); fly(dt, C); cars(dt, C); haulers(dt, C); whaleTick(dt, C); collapse(dt); drawFleet(dt); dog(dt, C); spray.update(dt, PACE); for (const d of C.debris) { d.mesh.position.z += PACE * .8 * Math.min(1, d.t * 1.5) * dt; if (d.mesh.position.z > 300) d.t = 99; }
      if (S.kick > 0) { S.kick -= dt; C.cockpit.kick('step', S.kick * dt * 14, 0); } S.hpT = Math.max(0, (S.hpT || 0) - dt);
      // 打得快：下一批提早來；場上太多：先等一等
      if (S.active) { const n = C.enemies.filter((e) => !e.dead && !e.gone).length, w = C.events.filter((e) => e.spawn && !e.now); if (w.length && n < 2) { const t = Math.min(...w.map((e) => e.t)) - 1.1; if (t > 0) for (const e of w) e.t -= t; } else if (n >= 7) for (const e of w) e.t += dt; }
      // 敵機偶爾打車隊
      S.shot -= dt; if (S.shot <= 0 && !film && !C.dead) { S.shot = rr(4, 6); const q = C.enemies.find((e) => !e.dead && !e.gone && !e.vehicle && !e.script && Math.random() < .6); if (q) { const i = Math.floor(rr(0, 5)); for (let n = 0; n < 5; n++) C.events.push({ t: n * .1, fn: () => { if (!q.dead && !q.gone && !C.dead) shotAt((q.components?.cannon?.muzzle || q.m.muzzle).getWorldPosition(V()), truckAt(i).add(V(rr(-1, 1), rr(-1, 1), rr(-3, 3))), 1.3, i); } }); } }
      set.scroll(S, camera.position); lights(dt); if (S.hp <= 0 && !C.dead && C.phase !== 'done') { C.dead = true; C.phase = 'done'; for (let i = 0; i < 5; i++) boom(truckAt(i), 1.4); fail(false); }
    },
    cinematic() {},
    draw(h) {
      if (film || homing || C0().dead) return; const X = h.x, W = h.w, s = Math.max(.85, h.s), low = S.hp < 35;
      X.save(); X.globalAlpha = 1; const x = 24 * s, y = Math.max(8, Math.min(115 * s, h.h * .19 - 40 * s)), wd = 220 * s; X.fillStyle = 'rgba(5,13,18,.7)'; X.fillRect(x, y, wd, 34 * s); X.fillStyle = '#c6d5d6'; X.font = `700 ${Math.max(14, 14 * s)}px "Zen Kaku Gothic New","Noto Sans TC",sans-serif`; X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillText('車隊', x + 10 * s, y + 17 * s); X.fillStyle = '#23373e'; X.fillRect(x + 52 * s, y + 13 * s, wd - 64 * s, 8 * s); X.fillStyle = low || S.hpT > .6 ? '#ff6659' : '#a5d9ad'; X.fillRect(x + 52 * s, y + 13 * s, (wd - 64 * s) * S.hp / 100, 8 * s);
      if (w.up && (w.state === 'guns' || w.state === 'engines')) { const bw = 420 * s, bx = (W - bw) / 2, by = h.h * .245; X.fillStyle = 'rgba(5,13,18,.6)'; X.fillRect(bx, by, bw, 7 * s); X.fillStyle = '#e2604c'; X.fillRect(bx, by, bw * clamp(w.life, 0, 1), 7 * s); X.fillStyle = 'rgba(230,240,244,.8)'; X.fillRect(bx + bw * (WHALE.engineAp * 8 / w.full), by - 2 * s, 1.5 * s, 11 * s); X.textAlign = 'right'; X.fillStyle = '#e6eef2'; X.font = `700 ${Math.max(15, 16 * s)}px "Zen Kaku Gothic New","Noto Sans TC",sans-serif`; X.fillText('黑鯨', bx - 10 * s, by + 4 * s); }
      // 要撞上了：往上、往下或往旁邊
      const g = S.sign || w.lean && w.lt < WHALE.warn && Math.abs(player.pos.x - X0) < 90 && player.pos.y - DECK < 16 && { up: true, eta: 1, lean: true }; if (g) { const a = .55 + .45 * Math.sin(clock * 16), cx = W / 2, cy = h.h * .3; X.globalAlpha = a; X.strokeStyle = '#ffb347'; X.lineWidth = 7 * s; X.lineCap = 'round'; X.lineJoin = 'round'; for (let i = 0; i < 2; i++) { X.beginPath(); if (g.side) { const d = g.side, o = (i * 20 - 10) * s * d; X.moveTo(cx + o - 12 * s * d, cy - 22 * s); X.lineTo(cx + o + 12 * s * d, cy); X.lineTo(cx + o - 12 * s * d, cy + 22 * s); } else { const d = g.up ? -1 : 1, o = (i * 20 - 10) * s * d; X.moveTo(cx - 24 * s, cy + o - 11 * s * d); X.lineTo(cx, cy + o + 11 * s * d); X.lineTo(cx + 24 * s, cy + o - 11 * s * d); } X.stroke(); } }
      X.restore(); h._f = null;
    },
    onEnd(ok) {
      if (!ok) { stopped = true; panel.hidden = false; input.reset(); input.unlock(); panel.innerHTML = `<div class="campaign-card"><small>全速</small><h2>${S.hp <= 0 ? '車隊沒了' : '蒼焰倒了'}</h2><button class="btn" data-retry>再來一次</button><a class="btn" href="${page.href}">回標題</a></div>`; return; }
      if (finished) return; finished = true; homing = .001; S.edge = Infinity; kills += combat().stats.kills; write('arrival', { hp: S.hp }); write('choice', 'artillery');
    },
    finish() { saveChapter(config.next); write('checkpoint', { chapter: config.next }); location.href = new URL('?ch=' + config.next + (new URLSearchParams(location.search).has('mute') ? '&mute' : ''), page).href; },
  };
  function C0() { return combat(); }
}
export { DOG };
