// 第 6 章：坐在蒼焰裡回頭追獨眼。三場打、三段追，最後用光劍了結牠。
//   打的時候牠是一般的王牌機（combat.js），多一招「眼睛」：變紅就是要開砲，那時候打牠會打瞎。
//   剩下的血到門檻，護衛還在的話牠先跳上屋頂轟你，護衛清完才跑；
//   跑的時候沿著馬路滑行、回頭開砲、把路邊的大樓轟倒；追上去可以邊追邊打。
import * as THREE from 'three';
import { Mech } from '../mechs.js';
import { equipSaber } from '../close-quarters.mjs';
import { DUEL } from '../boss-phases.mjs';
import { reach, searchlight } from './one-eye.mjs';
import { HP, RUNS, ROUNDS, GAZE, PERCH, RUN, START, course, along, pace, beamMiss } from './eye-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a), lerp = THREE.MathUtils.lerp;
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _p = V(), _l = V(), UP = V(0, 1, 0);
const INTRO = { fly: 2.7, slam: 3.0, throw: 4.1, end: 5.6 };
const DROP = [V(-440, 262, -150), V(64, 0, -40)];

export function createHunt({ scene, world, camera, player, hero, fx, fxl, audio, cockpit, combat, say, waves, touch }) {
  const light = searchlight(scene, false), courses = RUNS.map((r) => r && course(r));
  // 黑犬只在最後露一面，先建好才不會卡一下
  const rival = new Mech('grunt', 'ace'); equipSaber(rival, new THREE.Color(3, .6, .2)); rival.root.visible = false; scene.add(rival.root);
  let e = null, mode = 'off', wave = 0, s = 0, v = 0, t = 0, clock = 0, cool = 6, heat = 0, power = 0, hurtT = 0, tripT = 0, shotT = 2, towerT = 2, film = null, told = false, over = false, kill = 0, arrived = false;
  let stage = 0, sum = 0, ap0 = 0, runEnd = 0;
  const eye = V(), look = V(), aim = V(), vel = V(), was = V(), dir = V();
  const C = () => combat();
  const alive = () => !!e && !e.dead && !e.gone;
  const chest = (out) => hero.bones.torso.getWorldPosition(out);
  const floorY = (x, z, y = 4) => world.support(x, z, 4, world.height(x, z) + y);

  function spawn(x, z, k) {
    const c = C();
    e = c.spawn('ace', 0, 1, { x, z, y: 0, scheme: 'grunt' });
    e.dropping = false; e.entry = null; e.grounded = true; e.vel.set(0, 0, 0); e.pos.set(x, floorY(x, z), z);
    e.bossName = '獨眼'; e.label = '獨眼'; e.duel = true; e.cuts = [-1, -1];
    e.ap = e.apMax = HP; e.ap *= k ? ROUNDS[k - 1].hold : 1;
    e.act = ROUNDS[k].act; e.hunted = true; e.los = true; e.lastSeen.copy(player.pos);
    e.script = step; c.boss = e; c.lockTarget = e; ap0 = e.ap;
    return e;
  }
  const hold = () => e.apMax * (ROUNDS[wave].hold - (perch ? PERCH.bonus : 0));
  let perch = null;
  // 傷害進來之前：不會打穿這一段的門檻；逃跑時吃到底是下一段的門檻以上一點
  const factor = (crit) => (e.stagT > 0 && !crit ? 1.4 : 1) * (e.shiftT > 0 ? .1 : e.openT > 0 ? 1.3 : e.stagT > 0 ? 1 : DUEL.armor[e.act || 0]);
  function limit(dmg, crit) {
    if (!alive() || film) return 0;
    if (mode === 'gaze') sum += dmg * DUEL.armor[e.act || 0];
    if (mode === 'run') return Math.min(dmg * .5, Math.max(0, e.ap - runEnd) / factor(crit));
    if (kill) return t - kill > 5 || C().cq?.exec ? dmg : 0;   // 留給光劍；五秒沒動手才打得死
    if (C().cq?.exec) dmg *= .32;   // 光劍處決一刀不會吃掉半場
    return Math.min(dmg, Math.max(0, e.ap - Math.max(1, hold())) / factor(crit));
  }

  // ---- 每一波：第一場直接打；之後先追到那裡
  function engage(k) {
    wave = k; arrived = false; kill = 0; hop = perch = null; lost = still = 0; mode = 'fight'; cool = k ? 4 : 5.5; e.act = ROUNDS[k].act; e.fireCd = 1.4; e.altCd = 6; e.slamCd = 4; e.stagT = 0; e.script = step;
    if (!e.grounded) { e.grounded = false; e.vel.y = Math.min(0, e.vel.y); }
  }
  function run(k) {
    perch = null; wave = k; mode = 'run'; arrived = false; s = 0; v = 20; hurtT = tripT = sum = 0; shotT = 2.4; towerT = 2.2; endGaze(); heat = 0;
    runEnd = e.ap - (e.ap - hold()) * RUN.share; ap0 = e.ap;   // 邊追邊打最多打掉下一段的三分之一
    e.act = ROUNDS[k].act; Object.assign(e, { stag: 0, stagT: 0, charge: 0, shots: 0, lunge: 0, volley: 0, burst: 0, overT: 0, hover: 0, boostT: 0, qbT: 0, warn: 0, airborne: false, cover: null, coverT: 0 });
    e.m.swing = 0; C().duel?.endSlam(e); was.copy(e.pos); e.script = step;
    const at = e.chest(V()); fx.explosion(at, 1.3); audio.explosion(at, 1.1); fx.dust(e.pos, 4); audio.groan?.(e.pos, 1);
    C().slowmo = Math.max(C().slowmo, .5);
    // 離馬路遠、或還在屋頂上：先跳到路口
    const [x, z] = RUNS[k][0], y = floorY(x, z), far = Math.hypot(x - e.pos.x, z - e.pos.z); hop = far > 22 || Math.abs(e.pos.y - y) > 6 ? leap(V(x, y, z)) : null;
  }
  // Combat 要出下一波：能打了回傳 true
  function ready(k) {
    const W = waves[k], cp = W.cp;
    if (!alive()) {
      // 倒下重來、讀檔：人在戰場旁邊就直接開打，不然從上一段的終點開始追
      if (!k) { spawn(START[0], START[1], 0); engage(0); return true; }
      const near = cp && Math.hypot(player.pos.x - cp[0], player.pos.z - cp[1]) < 40, end = RUNS[k].at(-1);
      if (near) { spawn(end[0], end[1], k); engage(k); return true; }
      spawn(RUNS[k][0][0], RUNS[k][0][1], k); e.ap = Math.min(e.apMax * .999, e.ap); run(k); return false;
    }
    if (mode === 'off') { engage(k); return true; }
    if ((mode === 'fight' || mode === 'perch') && k > wave) { run(k); return false; }
    if (mode === 'run' && arrived && Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z) < RUN.arrive) { engage(k); return true; }
    return false;
  }

  // ---- 看不到你就跳過來：落在你前面看得到的空地
  function spot() {
    const c = chest(_c), base = player.yaw, g = world.support(player.pos.x, player.pos.z, 4, player.pos.y + 2); let best = null, bs = 1e9;
    for (const r of [46, 60, 34]) for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7, x = player.pos.x + Math.sin(base + a) * r, z = player.pos.z + Math.cos(base + a) * r, y = world.support(x, z, 5, 1e4);
      if (Math.abs(y - world.support(x, z, 2, 1e4)) > 1.5 || y > g + 26 || world.raycast(_a.set(x, y + 11, z), c, null) >= 0) continue;
      const q = Math.abs(wrap(a)) * 12 + Math.abs(y - g) * 1.4 + Math.abs(r - 46) * .3; if (q < bs) { bs = q; best = V(x, y, z); }
    }
    return best;
  }
  let hop = null, lost = 0, still = 0; const post = V();
  function leap(b, drop) { const L = b.distanceTo(e.pos); return { a: e.pos.clone(), b, t: 0, d: drop ? .75 : clamp(L / 95, .85, 2.2), h: drop ? 1 : clamp(L * .3, 24, 60), drop }; }
  // ---- 屋頂
  const escorts = () => { const c = C(); let n = c.events.filter((ev) => ev.spawn).length; for (const o of c.enemies) if (o !== e && !o.dead && !o.gone && !o.fled && o.kind !== 'jet' && Math.hypot(o.pos.x - player.pos.x, o.pos.z - player.pos.z) < PERCH.range) n++; return n; };
  function roof(old) {
    const c = chest(_c); let best = null, bs = 1e9;
    for (const b of world.nearBoxes(player.pos.x, player.pos.z, PERCH.far, [])) {
      const B = b.bld; if (!B || B.st !== 0 || b.top < 20 || b.top > 78 || B.x1 - B.x0 < 13 || B.z1 - B.z0 < 13) continue;
      const x = clamp(player.pos.x, B.x0 + 6, B.x1 - 6), z = clamp(player.pos.z, B.z0 + 6, B.z1 - 6), d = Math.hypot(x - player.pos.x, z - player.pos.z); if (d < PERCH.near || d > PERCH.far || B === old) continue;
      const y = world.support(x, z, 3, 1e4); if (Math.abs(y - b.top) > 4 || world.raycast(_a.set(x, y + 14, z), c, null) >= 0) continue;
      const q = Math.abs(d - 85) + b.top * .35; if (q < bs) { bs = q; best = { at: V(x, y, z), B }; }
    }
    return best;
  }
  function climb() {
    const r = roof(perch?.B); if (!r) return false;
    const first = !perch; perch = perch || { t: 0, n: 99 }; perch.B = r.B; perch.hid = 0; perch.move = PERCH.move; mode = 'perch'; cool = 1.4; endLunge(); C().duel?.endSlam(e); e.stagT = 0; e.cover = null; e.boostT = e.hover = 0;
    fx.dust(e.pos, 3); hop = leap(r.at); if (first) C().say('牠上屋頂了', '先清護衛', 2.6, 'am'); return true;
  }
  function perchStep(dt) {
    perch.t += dt; if (hop) return hopStep(dt);
    const n = escorts(); if (n < perch.n && perch.n < 99 && n > PERCH.left) C().note('護衛剩 ' + n, 'am'); perch.n = n;
    const ground = world.support(e.pos.x, e.pos.z, 3, e.pos.y + 2);
    if (e.pos.y - ground > 5) { hop = leap(V(e.pos.x, ground, e.pos.z), true); return hopStep(dt); }
    if (e.stagT > 0) return false;
    if (n <= PERCH.left || perch.t > PERCH.max || perch.fell) { if (!C().cq?.exec) onward(wave + 1); return true; }
    chest(_c); cool -= dt; perch.move -= dt; perch.hid = world.raycast(eye, _c, null) >= 0 ? perch.hid + dt : 0; e.los = !perch.hid;
    if (perch.move < 0 && (perch.hid > 2.5 || Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z) < PERCH.crowd) && climb()) return hopStep(dt);
    if (cool < 0 && !perch.hid) { gaze(); return gazeStep(dt); }
    e.vel.set(0, 0, 0); e.grounded = true; e.thrust = 0; e.warn = 0; e.face += wrap(Math.atan2(_c.x - e.pos.x, _c.z - e.pos.z) - e.face) * (1 - Math.exp(-5 * dt));
    e.m.animate(dt, { vel: e.vel, grounded: true, contactRange: 60, clearance: 0, groundAt: e.groundAt, boost: 0, flight: 0, torsoYaw: e.face, pitch: 0, thrust: 0, lookAt: _c, aim: null, low: .3, stagger: 0, plant: .5 });
    return true;
  }
  function hopStep(dt) {
    hop.t += dt; const u = Math.min(1, hop.t / hop.d); was.copy(e.pos); e.pos.lerpVectors(hop.a, hop.b, u); e.pos.y = lerp(hop.a.y, hop.b.y, u) + Math.sin(Math.PI * u) * hop.h;
    if (dt > 0) vel.subVectors(e.pos, was).divideScalar(dt).clampLength(0, 150); e.vel.copy(vel); e.face += wrap(Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z) - e.face) * (1 - Math.exp(-7 * dt));
    e.grounded = false; e.warn = u > .5 ? 1 : 0; const thrust = u < .6 ? 1 : .2; e.thrust = thrust; audio.enemyBoost(e.id, e.pos, thrust);
    e.m.animate(dt, { vel, grounded: false, clearance: 12, boost: 0, flight: 0, torsoYaw: e.face, pitch: 0, thrust, aim: null, lookAt: chest(_c), lean: .1, groundAt: e.groundAt });
    if (u === 1) { e.grounded = true; e.vel.set(0, 0, 0); e.landT = .45; e.m.impact(1.5); fx.dust(e.pos, 4.4); audio.enemyStep(e.pos, 1.8); audio.explosion(e.pos, .8); cockpit.kick('land', clamp(1.3 - e.pos.distanceTo(player.pos) / 80, .2, 1)); world.stomp?.(e.pos.x, e.pos.z, 9, 0, 0, () => {}); const fell = hop.drop && perch; hop = null; e.fireCd = Math.min(e.fireCd, .5); if (fell) { perch.fell = true; C().cq.stagger(e, PERCH.fall); audio.groan?.(e.pos, 1); C().say('摔下來了', '砍牠', 2, 'am'); } }
    return true;
  }

  // ---- 眼睛開砲
  function gaze() { mode = 'gaze'; clock = 0; sum = 0; chest(aim); endLunge(); audio.alert('lock'); audio.cannonCharge?.(GAZE.aim); if (!told) { told = true; C().say('眼睛紅了', '打牠', 2.2, 'rd'); } }
  const endLunge = () => { e.charge = e.burst = e.volley = e.lunge = e.shots = 0; e.m.swing = 0; };
  function endGaze() { if (mode === 'gaze') mode = perch ? 'perch' : 'fight'; clock = 0; cool = rr(...(perch ? PERCH.cd : GAZE.cd)); }
  function blind() {
    endGaze(); power = 0; if (e.m.eye) e.m.eye.visible = false;
    fx.explosion(eye, .8); audio.explosion(eye, .9); audio.groan?.(e.pos, 1);
    C().cq.stagger(e, GAZE.blind); e.reels = Math.max(0, (e.reels || 1) - 1); C().note('打瞎了', 'am'); C().slowmo = Math.max(C().slowmo, .45); C().hitstop = Math.max(C().hitstop, .1);
  }
  function beam(from, to, dmg, wide = 1) {
    _d.subVectors(to, from).normalize(); const far = _a.copy(from).addScaledVector(_d, 420), hit = world.raycast(from, far, _b), end = V().copy(far);
    if (hit >= 0) end.lerpVectors(from, far, hit);
    for (const [w, a] of [[.35, .42], [.9, .3]]) fxl.beams.push({ a: from.clone(), b: end.clone(), t: 0, life: a, w: w * wide, c: [7, 1.2, .3] });
    fx.muzzle(from, _d, 'beam'); audio.enemyBeam(from); audio.explosion(end, 1);
    chest(_c); if (beamMiss(from, end, _c) < GAZE.r * wide) { const dodge = player.qbT > 0; if (dodge) C().note('DODGED', 'gr'); else C().hurt(dmg, from, 'beam', e); }
    if (hit >= 0) { fx.explosion(end, 1.8 * wide); if (!world.hitBuilding(end, 6 * wide, _b)) fx.dust(end, 3); }
    cockpit.kick('land', clamp(1.2 - end.distanceTo(player.pos) / 90, .1, 1)); e.m.recoil = 1;
    return end;
  }

  // ---- combat.js 每幀先問這裡：回傳 true＝這一幀由這裡動
  function step(dt) {
    t += dt; e.lastHit += dt;
    if (film) return true;
    (e.m.eye || e.m.bones.head).getWorldPosition(eye);
    if (e.m.eye && !e.m.eye.visible && e.stagT <= 0) e.m.eye.visible = true;
    if (mode === 'run') { runStep(dt); return true; }
    if (kill) { e.stagT = Math.max(e.stagT, 1.2); return false; }
    if (mode === 'gaze') return gazeStep(dt);
    if (mode === 'perch') return perchStep(dt);
    // 門檻到了：這一段結束
    if (ROUNDS[wave].hold > 0 && e.ap <= hold() + 1) { if (wave + 1 < waves.length && !C().cq?.exec) { if (escorts() > PERCH.left && climb()) return hopStep(dt); onward(wave + 1); return true; } }
    else if (!ROUNDS[wave].hold && e.ap <= 1.5) { kill = t; endLunge(); C().duel?.endSlam(e); C().cq.stagger(e, 6); audio.groan?.(e.pos, 1); fx.explosion(e.chest(_a), 1.6); C().say('了結牠', touch ? '點 防護罩' : '按 F', 4, 'rd'); C().slowmo = Math.max(C().slowmo, .8); return false; }
    if (hop) return hopStep(dt);
    const d = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z); cool -= dt;
    const idle = !e.slam && e.stagT <= 0 && !(e.shiftT > 0) && e.lunge <= 0 && !C().cq?.exec; lost = e.los && d < 170 ? Math.max(0, lost - dt * 2) : lost + dt;
    // 卡在同一個地方：也換一個落點
    if (e.pos.distanceTo(post) > 7) { post.copy(e.pos); still = 0; } else if (e.stagT <= 0 && !C().cq?.exec) still += dt;
    if (lost > 1.6 && idle || still > 5 && !e.slam && !(e.shiftT > 0)) { still = 0; lost = .4; const at = spot(); if (at) { lost = 0; endLunge(); hop = leap(at); fx.dust(e.pos, 3); audio.enemyBoost(e.id, e.pos, 1); return hopStep(dt); } }
    if (cool < 0 && e.los && e.grounded && !e.slam && e.stagT <= 0 && !(e.overT > 0) && e.lunge <= 0 && e.charge <= 0 && !(e.shiftT > 0) && d > GAZE.min && d < GAZE.max && !C().cq?.exec) { gaze(); return gazeStep(dt); }
    return false;
  }
  let onward = () => {};
  function gazeStep(dt) {
    clock += dt; const warm = clamp(clock * 1.6, 0, 1); heat += (warm - heat) * (1 - Math.exp(-9 * dt)); e.warn = 1;
    if (e.stagT > 0) { endGaze(); return false; }
    if (clock < GAZE.aim - GAZE.lock) aim.lerp(chest(_c), 1 - Math.exp(-(4 + 5 * warm) * dt));
    look.copy(aim); e.face += wrap(Math.atan2(aim.x - e.pos.x, aim.z - e.pos.z) - e.face) * (1 - Math.exp(-7 * dt));
    e.vel.multiplyScalar(Math.exp(-7 * dt)); e.thrust = 0;
    e.m.animate(dt, { vel: e.vel, grounded: true, contactRange: 60, clearance: 0, groundAt: e.groundAt, boost: 0, flight: 0, torsoYaw: e.face, pitch: 0, thrust: 0, lookAt: aim, aim: null, brace: 1, low: .55, stagger: 0, plant: .6 });
    if (clock >= GAZE.aim) { beam(eye, aim, GAZE.dmg); endGaze(); e.fireCd = 1.4; C().duel?.open(e, 1.1); }
    return true;
  }
  // 路邊找一棟樓轟倒，讓牠倒在馬路上
  function tower(P) {
    const q = world.nearBoxes(P.x + P.dx * 34, P.z + P.dz * 34, 34, []).filter((b) => b.bld && b.bld.st === 0 && b.top > 24 && b.top < 95);
    if (!q.length) return false;
    q.sort((a, b) => b.top - a.top); const b = q[0].bld, x = clamp(P.x, b.x0, b.x1), z = clamp(P.z, b.z0, b.z1), at = V(x, b.gy + Math.min(14, b.top * .3), z), n = V(P.x - x, 0, P.z - z).normalize();
    _d.subVectors(at, eye).normalize(); for (const [w, a] of [[.35, .42], [.9, .3]]) fxl.beams.push({ a: eye.clone(), b: at.clone(), t: 0, life: a, w, c: [7, 1.2, .3] });
    fx.muzzle(eye, _d, 'beam'); audio.enemyBeam(eye); fx.explosion(at, 2.4); audio.explosion(at, 1.6); world.hitBuilding(at, 999, n); cockpit.kick('land', .7); return true;
  }
  function runStep(dt) {
    if (hop) return hopStep(dt);
    const K = courses[wave], c = C(), gap = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z), busy = c.cq?.exec?.e === e;
    // 追著打：打夠了會絆一下，跑不快
    if (e.ap < ap0) { sum += ap0 - e.ap; ap0 = e.ap; } if (sum > RUN.trip && tripT <= 0) { sum = 0; tripT = RUN.tripT; e.stagT = RUN.tripT; e.m.impact(1.3); fx.explosion(e.chest(_a), .9); audio.explosion(_a, .7); c.note('絆到了', 'am'); }
    tripT -= dt; e.stagT = Math.max(0, e.stagT - dt);
    const want = busy ? 0 : arrived ? 0 : pace(ROUNDS[wave].cruise, gap) * (tripT > 0 ? .3 : 1);
    v += (want - v) * (1 - Math.exp(-(want < v ? 4 : 2.2) * dt)); s = Math.min(K.length, s + v * dt);
    const P = along(K, s); was.copy(e.pos);
    // 轉角走圓一點、起點從現在站的地方接過去
    const k = 1 - Math.exp(-(s < 30 ? 5 : 11) * dt); if (!busy) { e.pos.x += (P.x - e.pos.x) * k; e.pos.z += (P.z - e.pos.z) * k; }
    const ground = P.hop ? world.height(e.pos.x, e.pos.z) + Math.sin(Math.PI * P.u) * 44 : world.support(e.pos.x, e.pos.z, 3, world.height(e.pos.x, e.pos.z) + 3);
    e.pos.y += (ground - e.pos.y) * (1 - Math.exp(-(P.hop ? 14 : 9) * dt)); e.grounded = !P.hop && e.pos.y - ground < 1.5;
    if (dt > 0) vel.subVectors(e.pos, was).divideScalar(dt).clampLength(0, 150); e.vel.copy(vel);
    const speed = Math.hypot(vel.x, vel.z), toP = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z), ahead = Math.atan2(P.dx, P.dz);
    // 回頭開砲
    shotT -= dt; const turning = shotT < .9 && gap < 240 || arrived; heat += ((turning ? 1 : .25) - heat) * (1 - Math.exp(-6 * dt)); e.warn = turning && !arrived ? 1 : 0;
    e.face += wrap((turning ? toP : ahead) - e.face) * (1 - Math.exp(-(turning ? 9 : 6) * dt));
    chest(_c); if (shotT > .22) aim.lerp(_c.addScaledVector(player.vel, clamp(gap / 420, 0, .4)), 1 - Math.exp(-7 * dt)); look.copy(turning ? aim : _l.copy(e.pos).addScaledVector(_d.set(P.dx, 0, P.dz), 50).setY(e.pos.y + 8));
    if (shotT < 0) { shotT = rr(RUN.shot * .8, RUN.shot * 1.3); if (gap < 240 && !arrived && tripT <= 0 && e.los) beam(eye, aim, GAZE.dmg * .5, .7); }
    towerT -= dt; if (towerT < 0 && !arrived && !P.hop) towerT = tower(P) ? rr(RUN.tower, RUN.tower * 1.5) : .5;
    const thrust = speed > 12 || P.hop ? 1 : 0; e.thrust = thrust; audio.enemyBoost(e.id, e.pos, thrust);
    e.m.animate(dt, { vel, grounded: e.grounded, contactRange: gap, clearance: Math.max(0, e.pos.y - ground), groundAt: e.groundAt, boost: e.grounded && speed > 12 ? 1 : 0, flight: 0, torsoYaw: e.face, pitch: 0, thrust, lookAt: turning ? aim : null, aim: null, lean: .18, stagger: tripT > 0 ? tripT : 0 });
    if (e.grounded && speed > 12) { fx.skid(e.pos, vel, 1); if ((hurtT += dt) > .06) { hurtT = 0; fx.trail(e.chest(_a)); } }
    if (!arrived && s >= K.length - .5) { arrived = true; if (gap > RUN.arrive) c.say('牠停下來了', '追上去', 2.6, 'am'); }
  }

  // ---- 開場：蒼焰抓著獨眼從天上砸進第一章那片街區
  function intro() { if (!alive()) spawn(DROP[1].x + 9, DROP[1].z, 0); film = { kind: 'intro', t: 0, cut: -1 }; hero.root.visible = true; cool = 9; }
  // ---- 結尾：黑犬站在樓頂看著
  function epilogue() {
    let best = null, bs = 1e9;
    for (const b of world.nearBoxes(player.pos.x, player.pos.z, 150, [])) {
      if (!b.bld || b.bld.st !== 0 || b.top < 20 || b.top > 70) continue;
      const B = b.bld, x = clamp(player.pos.x, B.x0 + 5, B.x1 - 5), z = clamp(player.pos.z, B.z0 + 5, B.z1 - 5), d = Math.hypot(x - player.pos.x, z - player.pos.z), q = Math.abs(d - 60) + b.top * .3;
      if (d > 26 && q < bs) { bs = q; best = { x, z, y: b.top }; }
    }
    if (!best) { film = { kind: 'end', t: 0 }; over = true; return; }
    rival.root.position.set(best.x, world.support(best.x, best.z, 3, 1e4), best.z); rival.root.visible = true; rival.swing = 0;
    film = { kind: 'rival', t: 0, home: rival.root.position.clone(), yaw: Math.atan2(player.pos.x - best.x, player.pos.z - best.z) }; light.off();
  }

  function updateFilm(dt) {
    const F = film; F.t += dt;
    if (F.kind === 'intro') {
      const T = F.t, [A, B] = DROP, m = e.m; dir.subVectors(B, A).normalize(); const yaw = Math.atan2(dir.x, dir.z);
      _p.copy(player.pos);
      if (T < INTRO.fly) { const u = T / INTRO.fly; player.pos.lerpVectors(A, B, u * (.55 + .45 * u)); }
      else player.pos.copy(B).setX(B.x + 20 * ease((T - INTRO.fly) / .9)); player.pos.y = Math.max(player.pos.y, floorY(player.pos.x, player.pos.z));
      const v3 = dt > 0 ? _c.subVectors(player.pos, _p).divideScalar(dt).clampLength(0, 260).clone() : V(), fly = T < INTRO.fly;
      const turn = fly ? yaw : Math.PI / 2; player.yaw += wrap(turn - player.yaw) * (1 - Math.exp(-8 * dt)); player.pitch = fly ? -.35 : -.1; player.vel.copy(v3); player.grounded = !fly; player.flying = false;
      hero.animate(dt, { vel: v3, grounded: !fly, clearance: fly ? 40 : 0, groundAt: player.groundAt, boost: fly ? 0 : 1, flight: fly ? 1 : 0, torsoYaw: player.yaw, pitch: player.pitch, thrust: T < INTRO.throw ? 1 : 0, aim: null, lean: .3, rush: fly ? 1 : 0, coil: 0 });
      // 獨眼被抓在前面
      const g = _a.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
      if (T < INTRO.throw) {
        e.pos.copy(player.pos).addScaledVector(g, 8.4); e.pos.y += fly ? -1.5 : 0; e.face = player.yaw + Math.PI; e.vel.copy(v3); e.grounded = !fly;
        m.animate(dt, { vel: _b.copy(v3).multiplyScalar(.4), grounded: !fly, clearance: fly ? 30 : 0, boost: 0, flight: fly ? .4 : 0, torsoYaw: e.face, pitch: .2, thrust: 0, aim: null, lookAt: chest(_d), lean: -.25, stagger: 1.4 });
        hero.root.updateMatrixWorld(true); m.root.updateMatrixWorld(true);
        for (const [side, k] of [['R', 1], ['L', -1]]) { m.bones['shoulder' + (side === 'R' ? 'L' : 'R')].getWorldPosition(_e); _e.addScaledVector(g, -1.1).setY(_e.y - .6); reach(hero, side, _e.clone(), 1); }
      } else {
        const u = clamp((T - INTRO.throw) / 1.35, 0, 1), from = F.from ||= e.pos.clone(); was.copy(e.pos);
        e.pos.set(lerp(from.x, START[0], u), 0, lerp(from.z, START[1], u)); const gy = world.support(e.pos.x, e.pos.z, 3, 1e4); e.pos.y = Math.max(u < 1 ? 0 : gy, Math.sin(Math.PI * u) * 34 + from.y * (1 - u)); if (u === 1 && !F.down) { F.down = true; e.m.impact(1.4); fx.dust(e.pos, 5); audio.enemyStep(e.pos, 1.8); }
        if (dt > 0) vel.subVectors(e.pos, was).divideScalar(dt).clampLength(0, 120); e.vel.copy(vel); e.grounded = u === 1; e.face += wrap(-Math.PI / 2 - e.face) * (1 - Math.exp(-5 * dt));
        m.animate(dt, { vel, grounded: u === 1, clearance: u < 1 ? 10 : 0, boost: 0, flight: 0, torsoYaw: e.face, pitch: 0, thrust: u < .9 ? 1 : 0, aim: null, lookAt: chest(_d), lean: 0, groundAt: e.groundAt });
      }
      audio.boost(fly ? 1 : .3);
      if (fly) { F.trail = (F.trail || 0) + dt * 40; while (F.trail > 1) { F.trail--; fx.trail(e.chest(_a)); } }
      if (T >= INTRO.fly && !F.hit) {
        F.hit = true; fx.explosion(_a.copy(e.pos).setY(e.pos.y + 3), 3.4); audio.explosion(e.pos, 2.2); world.stomp?.(e.pos.x, e.pos.z, 16, 0, 0, () => {}); world.blast(_a, 17, 4);
        for (let i = 0; i < 14; i++) { const q = i / 14 * 6.283; fx.dust(_b.set(B.x + Math.cos(q) * 13, .5, B.z + Math.sin(q) * 13), 4.4); }
        e.m.impact(1.6); hero.landV = (hero.landV || 0) + 8; F.stop = .1; say('me', '換我了。');
      }
      if (!fly && T < INTRO.throw) { fx.skid(player.pos, v3, 1); fx.dust(e.pos, 1.6); }
      if (T >= INTRO.throw && !F.go) { F.go = true; audio.enemyBoost(e.id, e.pos, 1); }
      if (T >= INTRO.end) { film = null; player.vel.set(0, 0, 0); player.yaw = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z); hero.legYaw = player.yaw; e.fireCd = 1.6; e.vel.set(0, 0, 0); e.grounded = true; }
      (m.eye || m.bones.head).getWorldPosition(eye); chest(look);
    } else if (F.kind === 'rival') {
      const T = F.t, up = Math.max(0, T - 3.1), p = rival.root.position; p.copy(F.home); if (up) { const u = up * up; p.y += u * 26; p.addScaledVector(_a.set(Math.sin(F.yaw + Math.PI), 0, Math.cos(F.yaw + Math.PI)), u * 34); }
      rival.animate(dt, { vel: up ? _a.set(0, up * 40, 0) : _a.set(0, 0, 0), grounded: !up, contactRange: 60, clearance: up ? 20 : 0, boost: 0, flight: up ? 1 : 0, torsoYaw: up ? F.yaw + Math.PI : F.yaw, pitch: 0, thrust: up ? 1 : 0, aim: null, lookAt: up ? null : chest(_b), lean: 0 });
      if (T > .5 && !F.said) { F.said = true; say('dog', '修理工……我記住你了。'); }
      if (up && !F.jet) { F.jet = true; audio.enemyBoost(9999, p, 1); fx.dust(F.home, 4); }
      if (T > 4.6) { rival.root.visible = false; audio.enemyBoost(9999, p, 0); film = { kind: 'end', t: 0 }; over = true; }
    }
  }
  function frame(rdt) {
    const F = film; let fov = 50, shake = 0;
    if (F.kind === 'intro') {
      const T = F.t, side = _a.set(-dir.z, 0, dir.x);
      if (T < 1.75) { _l.copy(player.pos).addScaledVector(dir, 6); _l.y += 9; _p.copy(_l).addScaledVector(side, 25 - T * 3).addScaledVector(dir, 20 - T * 7); _p.y += 5 - T * 3; fov = 46; shake = .5; }
      else {
        // 站在地面往上看，牠們砸下來從旁邊滑過去
        const u = ease((T - INTRO.fly) / 2.2); _p.set(97 - 3 * u, 5 + 4 * u, -70 - 5 * u); _p.y = Math.max(_p.y, world.height(_p.x, _p.z) + 3);
        _l.copy(player.pos).lerp(e.pos, .5); _l.y += 8; fov = lerp(40, 58, ease((T - 1.75) / 1.1)); shake = T > INTRO.fly ? Math.max(.05, 1.5 - (T - INTRO.fly) * 1.5) : .12;
      }
    } else if (F.kind === 'end') {
      // 收尾：低角度慢慢繞著蒼焰
      chest(_l); _l.y += 1.5; const a = hero.legYaw + .5 + F.t * .07; _p.set(_l.x + Math.sin(a) * 27, player.pos.y + 3.4 + F.t * .25, _l.z + Math.cos(a) * 27); fov = 44;
      const r = world.raycast(_l, _p, null); if (r >= 0) _p.lerpVectors(_l, _p, Math.max(.35, r - .06));
    } else {
      const u = ease(F.t / 3.4); _l.copy(rival.root.position).setY(rival.root.position.y + 10.5); dir.subVectors(_l, player.pos).setY(0).normalize(); const side = _a.set(-dir.z, 0, dir.x);
      _p.copy(F.home).addScaledVector(dir, -25 + 5 * u).addScaledVector(side, 9 - 5 * u); _p.y = F.home.y + 3.5; fov = 40; _l.addScaledVector(side, -1.5);
    }
    if (F.cut !== (F.cut = F.kind === 'intro' && F.t >= 1.75 ? 1 : 0)) camera.up.copy(UP);
    camera.position.copy(_p); camera.lookAt(_l);
    if (shake) { const q = F.t * 60; camera.position.x += Math.sin(q * 1.7) * .3 * shake; camera.position.y += Math.sin(q * 2.3 + 1) * .3 * shake; camera.rotateZ(Math.sin(q * 1.9) * .006 * shake); }
    if (Math.abs(camera.fov - fov) > .05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }

  function tick(dt, rdt) {
    if (e?.gone && !stage) { stage = 1; clock = 0; light.off(); }
    if (stage === 1 && !C().killcam?.active && (clock += rdt) > 1.1) { stage = 2; epilogue(); }
    if (!alive()) { light.off(); return; }
    if (mode === 'gaze' && sum > GAZE.brk[wave]) blind();
    const off = e.stagT > 0 || e.slam || film?.kind === 'rival' || film?.kind === 'end'; power += ((off ? 0 : mode === 'gaze' || mode === 'run' || mode === 'perch' ? 1 : .55) - power) * (1 - Math.exp(-7 * dt));
    if ((mode === 'fight' || mode === 'perch') && !film) { heat += (0 - heat) * (1 - Math.exp(-5 * dt)); look.lerp(chest(_c), 1 - Math.exp(-4 * dt)); }
    e.m.root.updateWorldMatrix(true, false); (e.m.eye || e.m.bones.head).getWorldPosition(eye);
    _a.subVectors(look, eye); const L = Math.min(150, _a.length()); if (L > 1) { const hit = world.raycast(eye, _b.copy(eye).addScaledVector(_a.normalize(), L), null); light.draw(eye, look, Math.max(4, (hit < 0 ? 1 : hit) * L), heat, power * .8, camera); }
  }
  // 預先畫一次的鏡位：地面往西看、往北看、東牆外的馬路、空中
  const views = [[97, 5, -70, -60, 60, -50], [94, 9, -75, 84, 8, -40], [84, 16, -62, 92, 8, 26], [130, 60, -60, 360, 0, -140], [300, 40, -120, 480, 0, -180], [-420, 250, -120, -440, 262, -150]];
  return {
    views, intro, run, ready, tick, frame, pose(dt) { if (film) updateFilm(dt); }, limit, engage,
    set onward(f) { onward = f; }, get film() { return film; }, get enemy() { return e; }, get mode() { return mode; }, get over() { return over; }, get running() { return mode === 'run'; }, get arrived() { return arrived; }, get s() { return s; }, get killing() { return kill > 0; },
    reset() { e = null; mode = 'off'; film = null; hop = perch = null; stage = 0; over = false; kill = 0; heat = power = 0; rival.root.visible = false; light.off(); },
    skip() { if (film && film.kind !== 'end') film.t = film.kind === 'intro' ? Math.max(film.t, INTRO.end) : 9; },
  };
}
