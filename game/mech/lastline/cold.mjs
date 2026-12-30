// 第二章「冷凍庫」：打破白色氮氣管把人凍住、救出黑犬、開總閥凍住全場、跟在黑犬扛的鋼門後面推進。
// 這裡管：誰凍住了、氮氣管、總閥、機槍、門、黑犬該做什麼。場景在 cold-store.mjs，黑犬本人在 ally.mjs。
import * as THREE from 'three';
import { createAlly } from './ally.mjs';
import { RISERS, CELL, VALVE, LANE, NEST, HALL, inHall } from './cold-store.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a), ease = (x) => x * x * (3 - 2 * x);
const _a = V(), _b = V();
export const FREEZE = { reach: 5.2, time: 6.5, room: 15, refill: 15, wave: 15 };                // 一根管子凍多遠、凍幾秒；總閥凍幾秒；幾秒後重新充滿；白霜推進速度
export const PUSH = { speed: 1.75, near: 5.6, hold: 1.05, stop: 5.2, burst: 1.7, rest: .6, gap: .075, dmg: 7, speedBolt: 95, spread: .017 };
const DOOR_Y = CELL.h / 2 + .02, AHEAD = .72, SPARE = [-41.75, -110.4];                          // 備用鋼門靠在東門旁的牆上

// 冷凍庫和兩邊門口：總閥一開都會凍住
const near = (p) => p.x > HALL.x0 - 9 && p.x < HALL.x1 + 9 && p.z > HALL.z0 - 2 && p.z < HALL.z1 + 2;
// 這一刻機槍開不開火：打一陣、停一下
export const firing = (t) => t % (PUSH.burst + PUSH.rest) < PUSH.burst;
// 門往前推多少：玩家跟上才走；機槍沒人了就快走
export function pushStep(x, player, dt, silent = false) { const d = x - player.x; if (!silent && (d > PUSH.near || d < -1.5 || Math.abs(player.z - LANE.z) > 4.5)) return x; return Math.min(NEST.x - PUSH.stop, x + (silent ? 3.4 : PUSH.speed) * dt); }

function iceMaterial(base) {
  const m = base.clone(), old = base.onBeforeCompile; m.roughness = .3; m.metalness = .1; m.envMapIntensity = 1.9; m.roughnessMap = m.metalnessMap = null; m.emissiveMap = null; m.emissive.set(0x1c3a4c); m.emissiveIntensity = .55;
  m.onBeforeCompile = (sh, r) => { old?.call(base, sh, r); const at = base.name === '士兵裝備' ? '#include <color_fragment>' : '#include <map_fragment>';   // 裝備的顏色在頂點上，要等它乘完才結冰
    sh.fragmentShader = sh.fragmentShader.replace(at, at + '\nfloat iceL=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(vec3(.36,.56,.68),vec3(.84,.94,.99),smoothstep(.02,.42,iceL));')
    .replace('#include <opaque_fragment>', 'float iceF=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.4);outgoingLight+=vec3(.42,.72,.9)*iceF;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'cold-ice' + (base.name === '士兵裝備' ? '-gear' : ''); return m;
}
function shardGeometry() {
  const P = [], q = (s) => { const x = Math.sin(s * 91.7) * 4375.5; return x - Math.floor(x); };
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = .16 + q(i) * .34, h = .22 + q(i + 40) * .52, g = new THREE.ConeGeometry(.03 + q(i + 9) * .045, h, 4).toNonIndexed().translate(0, h / 2, 0).rotateZ(-.25 - q(i + 3) * .8).rotateY(-a).translate(Math.cos(a) * r, -.03, Math.sin(a) * r); P.push(...g.attributes.position.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}

export function createCold(scene, solid, make = createAlly) {
  let G = null, art = null, on = false, t = 0, ally = null, iceMats = new Map(), big = null, slow = 0, cell = null, lane = null, tip = false;
  const pipes = RISERS.map(([x, z]) => ({ x, z, dead: 0, puff: 0 })), falls = [], shards = new THREE.InstancedMesh(shardGeometry(), new THREE.MeshStandardMaterial({ color: 0x7fb4cf, roughness: .12, metalness: .05, transparent: true, opacity: .5, flatShading: true, emissive: 0x1d4a66, emissiveIntensity: .6, envMapIntensity: 1.5 }), 16);
  shards.count = 0; shards.frustumCulled = false; shards.name = '冰刺'; shards.visible = false; scene.add(shards); const mx = new THREE.Matrix4(), quat = new THREE.Quaternion();
  const st = () => G.journeyState;

  // ---- 凍住／解凍／打碎
  const iceOf = (m) => { let i = iceMats.get(m); if (!i) iceMats.set(m, (i = iceMaterial(m))); return i; };
  function skin(e, frozen) { const M = e.s.kit.material(e.s.look), body = frozen ? iceOf(M.body) : M.body; for (const x of e.s.meshes) x.material = frozen || !/visor/i.test(x.name) ? body : M.visor; if (e.s.gear) { e.s.gearMat ||= e.s.gear.material; e.s.gear.material = frozen ? iceOf(e.s.gearMat) : e.s.gearMat; } e.s.eye.visible = !frozen; }
  function freeze(e, time = FREEZE.time) {
    if (e.dead || e.def?.gunner) return false;
    if (!e.s) { e.damage(9999, V(0, -1, 0), 'body', e.pos.clone()); return true; }
    if (!e.iced) { e.iceQ = e.id * 1.7; skin(e, true); if (e.laser) e.laser.visible = false; e.burst = 0; G.fx.flash(_a.copy(e.pos).setY(e.pos.y + 1.2), new THREE.Color(.5, .85, 1), 24, 6, .2); mist(e.pos, .8, 5); G.audio.iceCrack?.(e.pos); }
    e.iced = Math.max(e.iced || 0, time); return true;
  }
  function thaw(e) { e.iced = 0; skin(e, false); e.s.eye.visible = true; e.coverT = 0; e.stagger = .5; e.stagV = V(); mist(e.pos, .5, 3); }
  // 凍住的人挨一下就碎：整尊往後倒，落地一聲脆響
  function shatter(e, dir) {
    e.dead = true; G.onDown?.(e, 'ice'); e.s.contacts.visible = false; if (e.laser) e.laser.visible = false;
    const parts = [e.s.root, e.s.weapon, e.shield?.root].filter(Boolean).map((o) => ({ o, p: o.position.clone(), q: o.quaternion.clone() })), d = V(dir.x, 0, dir.z); if (d.lengthSq() < .01) d.set(1, 0, 0); d.normalize();
    falls.push({ e, parts, pivot: e.pos.clone(), axis: V(d.z, 0, -d.x), a: .02, v: .9, landed: false }); const c = e.s.chestPos(V()); chips(c, 16); G.audio.iceBreak?.(c); return true;
  }
  function topple(dt) {
    for (let i = falls.length - 1; i >= 0; i--) {
      const f = falls[i]; if (f.landed || !f.e.s.root.parent) { if (!f.e.s.root.parent) falls.splice(i, 1); continue; }
      f.v += Math.sin(f.a) * 11 * dt; f.a = Math.min(Math.PI / 2, f.a + f.v * dt); quat.setFromAxisAngle(f.axis, f.a);
      for (const { o, p, q } of f.parts) { o.position.copy(p).sub(f.pivot).applyQuaternion(quat).add(f.pivot); o.position.y += Math.sin(f.a) * .2; o.quaternion.copy(quat).multiply(q); }
      if (f.a >= Math.PI / 2) { f.landed = true; const at = V(0, 1, 0).applyQuaternion(quat).add(f.pivot); at.y = f.pivot.y + .2; chips(at, 26); mist(at, .9, 6); G.audio.iceBreak?.(at, 1.3); if (at.distanceTo(G.player.pos) < 12) G.shake(.08); f.e.s.root.updateMatrixWorld(true); }
    }
  }
  // 碎冰：小亮片往地上灑；冷霧：白色煙
  function chips(p, n) { for (let i = 0; i < n; i++) { const c = rr(.6, 1.7); G.fx.spark(p, V(rr(-2.6, 2.6), rr(.4, 3.4), rr(-2.6, 2.6)), rr(.35, .8), rr(.012, .032), [c * .7, c * 1.5, c * 1.9], 9.8, 1.2); } }
  function mist(p, s = 1, n = 8, low = false) { for (let i = 0; i < n; i++) { const a = i * 2.4 + rr(-.4, .4), k = rr(.4, 2.2) * s, g = rr(.58, .82); G.fx.smoke.add({ p: V(p.x + Math.cos(a) * .2, p.y + (low ? .25 : rr(.2, 1.5)), p.z + Math.sin(a) * .2), v: V(Math.cos(a) * k, low ? .1 : rr(-.2, .5), Math.sin(a) * k), t: 0, life: rr(.8, 1.7), s0: .25 * s, s1: rr(.8, 1.4) * s, a: .34, c: new THREE.Color(g * .86, g * .97, g * 1.05), rot: a, spin: rr(-.4, .4), drag: 2.6, rise: -.1 }); } }
  // 一根管子爆開
  function burst(i, quiet = false) {
    const q = pipes[i]; if (q.dead > 0) return; q.dead = big ? 1e9 : FREEZE.refill; art.pipe(i, false); const p = V(q.x, 1.2, q.z);
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283 + rr(-.15, .15), v = rr(6, 11), g = rr(.7, .95); G.fx.smoke.add({ p: V(p.x + Math.cos(a) * .3, rr(.2, 1.4), p.z + Math.sin(a) * .3), v: V(Math.cos(a) * v, rr(-.2, .8), Math.sin(a) * v), t: 0, life: rr(1.3, 2.6), s0: .45, s1: rr(1.4, 2.3), a: .52, c: new THREE.Color(g * .88, g * .98, g * 1.06), rot: a, spin: rr(-.5, .5), drag: 2.3, rise: -.12 }); }
    G.fx.flash(p, new THREE.Color(.55, .88, 1), 130, 13, .34); G.fx.flare(p, new THREE.Color(1.4, 2.6, 3.4), 2.2, .16); chips(p, 30); G.audio.coldBurst?.(p); if (p.distanceTo(G.player.pos) < 16) G.shake(quiet ? .1 : .28);
    let n = 0; for (const e of G.enemies) if (!e.dead && Math.hypot(e.pos.x - q.x, e.pos.z - q.z) < FREEZE.reach && e.pos.y < 4) { if (e.s ? (freeze(e), true) : freeze(e)) n++; }
    if (n && !quiet) { G.lastHit = G.t; G.audio.hitmark('hit'); if (n > 1) G.hud.note('凍住 ' + n + ' 個', '#a9e4ff'); }
  }
  const pipeObj = (i) => ({ kind: 'surface', alive: true, hp: 1, pos: V(pipes[i].x, 1.2, pipes[i].z), box: art.riser[i].box, boxes: [], surface: { kind: 'glass', bounds: { x0: pipes[i].x - .1, x1: pipes[i].x + .1, y0: .9, y1: 1.5, z0: pipes[i].z - .1, z1: pipes[i].z + .1, mat: 'glass' }, hide() { burst(i); } } });
  function arm(i) { art.riser[i].box.obj = pipeObj(i); }

  // ---- 救黑犬：門開、冷霧湧出來、他走出來、拔起插在箱子上的槍
  function rescue(dt) {
    const c = cell; c.t += dt; art.door(ease(clamp((c.t - .35) / 1.15, 0, 1))); const [x, z] = CELL.door;
    if (c.t > .35 && c.t < 3 && (c.puff -= dt) <= 0) { c.puff = .05; const g = rr(.7, .95); G.fx.smoke.add({ p: V(x + rr(-.9, .9), rr(.1, 1.9), z - .4), v: V(rr(-.7, .7), rr(-.4, .3), rr(1.6, 4.4)), t: 0, life: rr(1.2, 2.4), s0: .4, s1: rr(1, 1.8), a: .4, c: new THREE.Color(g * .86, g * .97, g * 1.05), rot: rr(0, 6), drag: 1.5, rise: -.15 }); }
    if (!c.walk && c.t > 1.35) { c.walk = true; ally.go(V(x + .1, 0, z + 1.35), { speed: 1.5, yaw: 0 }); }
    if (!c.say && c.t > 2.1) { c.say = true; G.hud.say('黑犬', '晚了。', 1.4, true); G.hud.say('零號', '不客氣。', 1.4); }
    if (!c.gun && c.t > 3.2) { c.gun = true; ally.arm(true); G.audio.reload?.('rifle', 'in'); G.audio.swap?.(); }
    if (c.t > 4) { cell = null; st().dog = true; ally.follow(); G.saveJourney(); }
  }

  // 轉輪盤的時候一大群人從背後衝上來，正好在面前凍成一排
  const RUSH = [[-70, -107.6], [-39.2, -101.4], [-65, -101.6], [-68.6, -110.2], [-61.4, -100.4], [-74, -102.2], [-39, -104.6], [-63.4, -109.4], [-72.6, -109]];
  function rush() {
    let n = G.enemies.filter((e) => !e.dead && near(e.pos)).length; for (const [x, z] of RUSH) { if (n >= 9) return; const e = G.spawnFoe({ type: 'trooper', x, z, y: 0, yaw: x < -65 ? Math.PI / 2 : -Math.PI / 2, alert: true }); if (e) n++; }
  }

  // ---- 開總閥：輪盤轉開 → 白霜從儲槽往外推 → 全場凍住 → 慢動作
  function flood(dt) {
    const b = big; b.t += dt; art.wheel.rotation.z -= dt * (b.t < .8 ? 9 : 0); if (b.t < .55) return;
    if (!b.go) { b.go = true; slow = 2.6; G.shake(.7); G.audio.coldBurst?.(V(VALVE.x, 1.5, VALVE.z), 2); G.audio.explosion(V(VALVE.x, 1.5, VALVE.z), .5); G.fx.flash(V(VALVE.x - 2, 2.5, VALVE.z), new THREE.Color(.6, .9, 1), 90, 30, .7); G.hud.say('黑犬', '全部凍起來。', 1.6, true); }
    const r0 = b.r; b.r = Math.min(64, b.r + FREEZE.wave * dt); art.wave.value = b.r;
    for (let i = 0; i < pipes.length; i++) if (Math.hypot(pipes[i].x - VALVE.x, pipes[i].z - VALVE.z) < b.r) burst(i, true);
    if (b.r < 60) for (let k = 0; k < 5; k++) { const a = rr(0, 6.283), x = VALVE.x + Math.cos(a) * b.r, z = VALVE.z + Math.sin(a) * b.r; if (!inHall({ x, z, y: 0 })) continue; const g = rr(.7, .95); G.fx.smoke.add({ p: V(x, rr(.1, .8), z), v: V(Math.cos(a) * 9, rr(.4, 2), Math.sin(a) * 9), t: 0, life: rr(.8, 1.5), s0: .4, s1: rr(1.2, 2), a: .5, c: new THREE.Color(g * .88, g * .98, g * 1.06), rot: a, drag: 2.2, rise: -.1 }); }
    for (const e of G.enemies) if (!e.dead && near(e.pos)) { const d = Math.hypot(e.pos.x - VALVE.x, e.pos.z - VALVE.z); if (d < b.r && d >= r0 - 2) freeze(e, FREEZE.room - rr(0, 4)); }
    if (b.r >= 64) { big = null; st().flooded = true; }
  }

  // ---- 扛著鋼門推進
  const gunner = () => G.enemies.find((e) => e.def?.gunner);
  function doorAt(x) { art.carry(V(x, DOOR_Y, LANE.z), Math.PI / 2, 0, true); }
  function startLane() { lane = { phase: 'fetch', t: 0, x: LANE.x0 - 4.6, shot: 0, clock: 0, jolt: 0 }; ally.go(V(SPARE[0] - .95, 0, SPARE[1]), { speed: 5.4, near: .5, yaw: Math.PI / 2, then: () => { lane.phase = 'lift'; lane.t = 0; ally.brace(true); G.audio.door?.(ally.pos); } }); }
  function hold(L, v, dt) {   // 黑犬用左手頂著門，壓低身體往前走
    const s = ally.s; ally.script = { x: L.x - AHEAD, z: LANE.z, v }; s.vel.set(v, 0, 0); s.pos.set(L.x - AHEAD, solid.floorAt(L.x - AHEAD, LANE.z, .5), LANE.z); s.yaw = s.aimYaw = Math.PI / 2; s.aimPitch = 0; s.mode = 'patrol'; s.crouchT = .32;
    L.jolt *= Math.exp(-11 * dt); art.carry(V(L.x + Math.sin(t * 71) * .012 * L.jolt, DOOR_Y + Math.abs(Math.sin(L.x * 4)) * .025, LANE.z), Math.PI / 2, -.05 * L.jolt - .03, true);
  }
  function manNest(e, yaw = -Math.PI / 2, pitch = 0) { e.held = true; e.s.weapon.visible = false; e.pos.set(NEST.x + .62, 0, NEST.z); e.s.yaw = e.s.aimYaw = yaw; e.s.aimPitch = pitch; e.s.mode = 'aim'; e.s.vel.set(0, 0, 0); }
  function shootNest(dt) {   // 機槍：一直跟著玩家；打一陣停一下
    const L = lane, e = gunner(), g = art.gun, P = G.player; if (!e || e.dead) { g.rotation.set(.35, -Math.PI / 2, 0, 'YXZ'); return; }
    const m = V(NEST.x - 1.55, NEST.gun, NEST.z), to = _a.copy(G.playerEye).setY(G.playerEye.y - .3), dx = to.x - NEST.x, dz = to.z - NEST.z, yaw = Math.atan2(dx, dz), seen = !P.dead && P.pos.x > LANE.x0 - 3 && P.pos.x < NEST.x && !G.scout?.active;
    L.yaw ??= -Math.PI / 2; const w = Math.atan2(Math.sin(yaw - L.yaw), Math.cos(yaw - L.yaw)); if (seen) L.yaw += w * (1 - Math.exp(-6.5 * dt)); L.yaw = clamp(L.yaw, -Math.PI / 2 - .8, -Math.PI / 2 + .8);
    const pitch = Math.atan2(to.y - NEST.gun, Math.hypot(dx, dz)); g.rotation.set(-pitch, L.yaw, 0, 'YXZ');
    manNest(e, L.yaw, pitch);
    if (!seen) return; L.clock += dt; if (!firing(L.clock) || Math.abs(w) > .5) return; L.shot -= dt; if (L.shot > 0) return; L.shot = PUSH.gap;
    m.set(NEST.x + Math.sin(L.yaw) * 1.62, NEST.gun + Math.sin(pitch) * 1.6, NEST.z + Math.cos(L.yaw) * 1.62); const d = to.clone().sub(m).normalize(); d.x += rr(-1, 1) * PUSH.spread; d.y += rr(-1, 1) * PUSH.spread; d.z += rr(-1, 1) * PUSH.spread; d.normalize();
    G.bolt(m, d, PUSH.speedBolt, PUSH.dmg * (G.diff?.dmg ?? 1), e); G.fx.muzzle(m, d, [5, 2.2, .6], true); g.position.z = -.03; if ((L.n = (L.n || 0) + 1) % 2) G.audio.enemyShot(m, 'heavy');
    if (Math.hypot(P.pos.x - L.x, P.pos.z - LANE.z) < 6 && P.pos.x < L.x) L.jolt = Math.min(1, L.jolt + .3);
  }
  function runLane(dt) {
    const L = lane, P = G.player.pos, e = gunner(), silent = !!e && e.dead; L.t += dt; art.gun.position.z *= Math.exp(-20 * dt); if (L.phase !== 'done') shootNest(dt);
    if (L.phase === 'fetch') { art.carry(V(SPARE[0], DOOR_Y - .06, SPARE[1]), -Math.PI / 2, -.16); return; }
    if (L.phase === 'lift') {   // 扛起門走到巷口
      const u = clamp(L.t / 1.9, 0, 1), k = ease(u), from = SPARE, x = from[0] - .3 + (LANE.x0 - 1.4 - from[0]) * k, z = from[1] + (LANE.z - from[1]) * ease(clamp(u * 1.5, 0, 1)), s = ally.s;
      ally.script = { v: 1 }; s.vel.set(1.6, 0, 1.6); if (u >= 1) s.vel.set(0, 0, 0); s.pos.set(x - AHEAD, 0, z); s.yaw = s.aimYaw = Math.PI / 2; s.mode = 'patrol'; s.crouchT = .2; art.carry(V(x, DOOR_Y + .1 * Math.sin(u * 3.14), z), -Math.PI / 2 + Math.PI * clamp(u * 3, 0, 1), -.16 * (1 - k)); L.x = x;
      if (u >= 1) { L.phase = 'push'; L.t = 0; G.hud.say('黑犬', '躲我後面。', 1.8, true); G.audio.door?.(s.pos); } return;
    }
    if (L.phase === 'push') {
      const x = pushStep(L.x, P, dt, silent); hold(L, (x - L.x) / Math.max(dt, 1e-4), dt); L.x = x;
      if (x >= NEST.x - PUSH.stop - .01) { L.phase = 'charge'; L.t = 0; L.from = L.x; slow = 1; } return;
    }
    if (L.phase === 'charge') {   // 衝上去把門砸在機槍上
      const u = clamp(L.t / .5, 0, 1), x = L.from + (NEST.x - .95 - L.from) * u * u; hold(L, 7, dt); L.x = x; ally.s.mode = 'run';
      if (u >= 1) { L.phase = 'slam'; L.t = 0; G.shake(1); G.audio.slam?.(V(NEST.x, 1, NEST.z)); if (e && !e.dead) { e.held = false; e.damage(9999, V(1, .3, 0), 'blast', ally.pos.clone()); G.lastHit = G.t; G.audio.hitmark('kill'); } for (let i = 0; i < 14; i++) G.fx.puff(V(NEST.x + rr(-1, 1), rr(.2, 1.2), NEST.z + rr(-2, 2)), [.5, .46, .4], rr(2, 4)); G.fx.impact(V(NEST.x - .6, 1.3, NEST.z), V(-1, .3, 0), 'metal', [5, 2.4, .8], 1.6); art.gun.rotation.set(.9, -Math.PI / 2 + .6, .5, 'YXZ'); } return;
    }
    if (L.phase === 'slam') {
      const u = clamp(L.t / .26, 0, 1); art.carry(V(NEST.x - .95 + 1.0 * u, DOOR_Y + .12 * Math.sin(u * 3) + .3 * u, NEST.z), Math.PI / 2, 1.38 * u * u, false); ally.s.vel.set(0, 0, 0);
      if (u >= 1) { L.phase = 'done'; st().nest = true; ally.script = null; ally.brace(false); ally.follow(); ally.place(V(NEST.x - 1.75, 0, NEST.z), Math.PI / 2); mist(V(NEST.x, .3, NEST.z), 1.2, 8, true); }
    }
  }

  function reset(g, n, done) {
    G = g; on = n === 2; falls.length = 0; big = cell = lane = null; slow = 0; shards.count = 0; shards.visible = on; tip = false;
    if (n === 2 || n === 3) { if (G.kit || make !== createAlly) { ally ||= make(G); G.mate = ally; ally.script = null; ally.brace(false); } } else { ally?.show(false); G.mate = null; }
    if (!on) { if (n === 3 && ally) { ally.show(true); ally.arm(true); ally.follow(); ally.fresh = true; } return; }
    const s = st(); if (!done.has('K2')) delete s.dog; if (!done.has('K3')) delete s.flooded; if (!done.has('K4')) delete s.nest;
    pipes.forEach((q, i) => { q.dead = 0; q.puff = 0; art.pipe(i, true); arm(i); });
    const free = done.has('K2'); if (free) st().dog = true; art.door(free ? 1 : 0); art.wave.value = done.has('K3') ? 64 : 0; ally?.show(true); ally?.arm(free); ally?.follow();
    if (ally && !free) { ally.place(V(CELL.door[0] + .2, 0, CELL.door[1] - 2.6), 0); ally.go(ally.pos.clone(), { yaw: 0 }); } else if (ally) ally.fresh = true;
    if (done.has('K4')) art.carry(V(NEST.x + .05, DOOR_Y + .33, NEST.z), Math.PI / 2, 1.38, false); else art.carry(V(SPARE[0], DOOR_Y - .06, SPARE[1]), -Math.PI / 2, -.16);
    art.gun.rotation.set(done.has('K4') ? .9 : 0, -Math.PI / 2, 0, 'YXZ');
  }
  function update(dt, done) {
    if (!G) return; const P = G.player; t += dt; slow = Math.max(0, slow - dt);
    if (ally?.on && !P.dead) {
      if (ally.fresh) { ally.fresh = false; if (!ally.rejoin()) ally.place(P.pos.clone(), P.yaw); }
      if (ally.script) { ally.s.update(dt); } else ally.update(dt);
    }
    if (!on || !art) return; art.step(dt, P.pos, ally?.pos);
    for (let i = 0; i < pipes.length; i++) {
      const q = pipes[i]; if (q.dead > 0) { q.dead -= dt; if ((q.puff -= dt) <= 0 && q.dead > FREEZE.refill * .45 && q.dead < 1e6) { q.puff = .12; const g = rr(.65, .9); G.fx.smoke.add({ p: V(q.x, .75, q.z), v: V(rr(-.6, .6), rr(1.4, 2.6), rr(-.6, .6)), t: 0, life: rr(.5, 1), s0: .12, s1: rr(.5, .9), a: .4, c: new THREE.Color(g * .88, g * .98, g * 1.05), rot: rr(0, 6), drag: 1.6, rise: -.6 }); } if (q.dead <= 0) { art.pipe(i, true); arm(i); } }
      if (!q.dead && !art.riser[i].box.obj?.alive) arm(i);
    }
    let n = 0; for (const e of G.enemies) { if (!e.iced || !e.s) continue; if (!e.dead) { e.iced -= dt; if (e.iced <= 0) { if (st().flooded && !done.has('K3')) shatter(e, V(Math.sin(e.iceQ), 0, Math.cos(e.iceQ))); else thaw(e); continue; } if (e.iced < 1.1) { const k = .012 * (1.1 - e.iced); e.s.root.position.x += Math.sin(t * 90) * k * .3; } } if (n < 16) { quat.setFromAxisAngle(_b.set(0, 1, 0), e.iceQ); const k = e.dead ? .7 : Math.min(1, .35 + e.iced); shards.setMatrixAt(n++, mx.compose(_a.copy(falls.find((f) => f.e === e)?.pivot || e.pos), quat, _b.set(k, k, k))); } }
    shards.count = n; if (n) shards.instanceMatrix.needsUpdate = true;
    // 整間都結凍了：後來才衝進來的也一樣凍住
    if (!done.has('K3') && (st().flooded || big?.r > 0)) for (const e of G.enemies) if (!e.dead && !e.iced && near(e.pos) && (!big || Math.hypot(e.pos.x - VALVE.x, e.pos.z - VALVE.z) < big.r - 3)) freeze(e, rr(3, 6));
    if (falls.length) topple(dt); if (cell) rescue(dt); if (big) flood(dt);
    if (!tip && !done.has('K1') && P.pos.x > -93) { tip = true; G.hud.note('打白色管子，把人凍住', '#a9e4ff'); }
    if (done.has('K3') && !done.has('K4') && !st().nest && !P.dead) { if (!lane && !big && ally?.on) startLane(); if (lane) runLane(dt); }
    if (!lane) { const e = gunner(); if (e && !e.dead) manNest(e); }
  }
  function act(event) {
    if (!on) return;
    if (event === 'cell') { cell = { t: 0, puff: 0 }; G.audio.door?.(V(CELL.door[0], 1, CELL.door[1])); }
    if (event === 'valve') { big = { t: 0, r: 0, go: false }; rush(); G.audio.reload?.('rifle', 'bolt'); }
  }
  return {
    warm(e) { skin(e, true); shards.visible = true; shards.count = 1; }, attach(a) { art = a; }, reset, update, act, shatter, freeze, burst, hide() { on = false; ally?.show(false); shards.visible = false; if (G) G.mate = null; },
    get on() { return on; }, get ally() { return ally; }, get timeScale() { return slow > 0 ? .34 + .66 * Math.max(0, 1 - slow / .35) : 1; }, get lane() { return lane; }, get busy() { return !!(cell || big); },
    get freed() { return !!st().dog && !cell; }, get cleared() { return !big && !!st().flooded && G.enemies.every((e) => e.dead || e.type === 'drone' || !near(e.pos)); }, get nestDown() { return !!st().nest; }, pipes,
  };
}
