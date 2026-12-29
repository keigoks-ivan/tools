// 第二章「第一台」：偷開卡車頭工程機救人。左鍵鑽、右鍵舉（撿起來、丟出去、擋）。鑽牆 → 掀樓板 → 打破碎機 → 撐住出口 → 拆樓機 → 大樓倒下來，跑
import * as THREE from 'three';
import { Stage } from './stage.mjs';
import { loadPack, solo, scrapMaterial } from './scrap.mjs';
import { buildSite } from './site.mjs';
import { Hauler, RIG } from './hauler.mjs';
import { Chunks, Breaker, Wrecker, Motor } from './machines.mjs';
import { MECH as M, START, WALL_Z, DRILL, PINNED, EXIT, HOLD, WAVES, GATES, BREAKER, WRECKER, RUN, TOWER, SITE, balance } from './site-plan.mjs';
import { LINES } from './script.mjs';
import { LOOKS, Soldier } from '../zero/human.js';
import { createAlly } from '../lastline/ally.mjs?v=4';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), ease = (k) => k * k * (3 - 2 * k), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), _a = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
Object.assign(LOOKS.dog, { armor: 0x33302c, cloth: 0x3f3a33, accent: 0x5a4a38, under: 0x14110e, eye: [.10, .10, .10] }); LOOKS.worker = { armor: 0x8a5a22, cloth: 0x4a4238, accent: 0xb8481a, under: 0x241f1a, eye: [.10, .10, .10] };

export async function build(ctx) {
  const { G, scene, solid, surf, models, kit, renderer, step, base, end } = ctx, { fx, audio, hud, player } = G;
  const stage = await Stage.load(renderer, scene, 'site', base), rock = await Promise.all(['diff', 'nor'].map((k) => new THREE.TextureLoader().loadAsync(new URL(`../assets/asphalt_${k}.jpg`, base).href).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (k === 'diff') t.colorSpace = THREE.SRGBColorSpace; return t; }))); step(.1);
  const pack = await loadPack(new URL('./assets/site.bin', base).href), Y = buildSite({ scene, solid, pack, surf, models, tex: { map: rock[0], normalMap: rock[1] } }); step(.1);
  const mech = new Hauler(pack, scrapMaterial(surf.rust, { wear: .13 })), dog = createAlly(G), chunks = new Chunks(pack, Y.stone, Y.root, solid), motor = new Motor(audio); Y.root.add(mech.root);
  const S = { at: 'start', t: 0, queue: [], wave: 0, saved: 0, film: 0, said: new Set(), slow: 1, slowT: 0, bite: 0, hold: null, tilt: { x: 0, v: 0 }, out: 0, front: 0, press: -9, liftT: 0, boxed: null, quake: 6 };
  const m = { p: V(...M.home), v: V(), yaw: M.yaw, drill: 0, lift: 0, push: 0, hurtT: 9 };
  // ---- 撿得起來的樓板
  const slabs = PINNED.map((P, i) => { const [k, x, z, ry, rx] = P.slab, o = { kind: 'slab', root: solo(pack['slab' + k], Y.stone, '樓板'), p: V(), yaw: ry, rx, r: 2.2, h: .5, home: [x, z, ry, rx], i }; Y.root.add(o.root); return o; });
  for (const [k, x, z, ry] of [[1, -24, 2, .4], [0, 8, 20, 1.2], [2, -11, 34, .2], [1, 24, 34, 2], [0, 5, -11, .9], [2, -30, 27, 1.6]]) { const o = { kind: 'slab', root: solo(pack['slab' + k], Y.stone, '樓板'), p: V(), yaw: ry, rx: .04, r: 2.2, h: .5, home: [x, z, ry, .04], i: -1 }; Y.root.add(o.root); slabs.push(o); }
  const breakers = Array.from({ length: 5 }, (_, n) => Object.assign(new Breaker(pack, Y.mat, Y.root), { n })), wrecker = new Wrecker(pack, Y.mat, Y.root), loads = [...slabs, ...breakers];
  const lintel = solo(pack.slab2, Y.stone, '出口上面的樓板'); lintel.scale.set(1.9, 1.6, 1.9); Y.root.add(lintel);
  // ---- 工人
  const crew = Array.from({ length: 5 }, () => { const s = new Soldier(kit, 'worker', { world: solid }); s.evacuee = true; s.root.visible = false; scene.add(s.root); return { s, on: false, state: 'off', i: 0, t: 0 }; });
  const showAt = (w, x, z, yaw, state) => { w.on = true; w.state = state; w.i = 0; w.t = 0; w.s.root.visible = true; w.s.pos.set(x, 0, z); w.s.yaw = w.s.aimYaw = w.s.bodyYaw = yaw; w.s.vel.set(0, 0, 0); };
  function runCrew(dt) {
    for (const w of crew) { if (!w.on) continue; const s = w.s; w.t += dt; s.vel.set(0, 0, 0); s.mode = 'patrol'; s.crouchT = w.state === 'pin' || w.state === 'up' && w.t < .5 ? 1 : 0;
      if (w.state === 'up' && w.t > .9) { w.state = 'run'; w.path = [...(s.pos.z > 0 && Math.abs(s.pos.x) < 6 ? [[s.pos.x > 0 ? 4 : -7, 6]] : []), ...EXIT]; }
      if (w.state === 'run') { const g = w.path[w.i]; if (!g) { w.on = false; s.root.visible = false; continue; } const dx = g[0] - s.pos.x, dz = g[1] - s.pos.z, d = Math.hypot(dx, dz), v = 5.6; if (d < 1.2) w.i++; else { s.vel.set(dx / d * v, 0, dz / d * v); s.pos.x += s.vel.x * dt; s.pos.z += s.vel.z * dt; solid.pushOut(s.pos, .35, 0, 1.7, .6); const yaw = Math.atan2(dx, dz); s.yaw += wrap(yaw - s.yaw) * (1 - Math.exp(-dt * 8)); s.aimYaw = s.yaw; s.mode = 'run'; } }
      s.update(dt); }
  }
  // ---- 東西的位置與碰撞
  const show = (l, rx = l.rx || 0, rz = 0) => { l.root.position.copy(l.p); l.root.quaternion.setFromEuler(_e.set(rx, l.yaw, rz)); };
  const front = (d, out = V()) => out.set(m.p.x + Math.sin(m.yaw) * d, 0, m.p.z + Math.cos(m.yaw) * d), aimed = () => V(Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), Math.cos(player.yaw) * Math.cos(player.pitch));
  const dust = (p, n = 8, s = 1, c = [.42, .38, .32]) => { for (let i = 0; i < n; i++) { const a = rr(0, 6.28); fx.smoke.add({ p: p.clone().add(V(Math.cos(a) * s, rr(0, .8), Math.sin(a) * s)), v: V(Math.cos(a) * rr(2, 5) * s, rr(.6, 2.4), Math.sin(a) * rr(2, 5) * s), t: 0, life: rr(1, 2.4), s0: .6 * s, s1: rr(2, 3.6) * s, a: .5, c: new THREE.Color(...c), rot: a, drag: 2.6, rise: .3 }); } };
  // ---- 撿、丟、砸
  function reachable() { let best = null, bs = 1e9; for (const l of loads) { if (l.held || l.air || l.kind === 'breaker' && !(l.on && l.dead) || l.gone) continue; const dx = l.p.x - m.p.x, dz = l.p.z - m.p.z, d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(dx, dz) - player.yaw)); if (d > M.grab || a > .75) continue; const q = d + a * 5; if (q < bs) { bs = q; best = l; } } return best; }
  function grab(l) { l.held = true; S.hold = l; l.k = 0; l.from = l.p.clone(); audio.groan?.(l.p, .5); audio.impact?.(l.p, 'metal'); G.shake(.12); dust(l.p, 8, 1); if (l.i >= 0 && !l.free) { l.free = true; const w = crew[l.i]; if (w.state === 'pin') { w.state = 'up'; w.t = 0; S.saved++; hud.note(`救出 ${S.saved}／${PINNED.length}`, '#ffd9a0'); audio.swap(); } } }
  function toss() { const l = S.hold; S.hold = null; l.held = false; l.air = true; const d = aimed(); let v = d.multiplyScalar(M.toss).add(V(0, M.lift - Math.max(0, d.y) * 8, 0)); const foes = breakers.filter((b) => b.on && !b.dead).map((b) => b.p); let best = null, bs = .34; for (const p of foes) { const a = Math.abs(wrap(Math.atan2(p.x - l.p.x, p.z - l.p.z) - player.yaw)); if (a < bs && Math.hypot(p.x - l.p.x, p.z - l.p.z) < 46) { bs = a; best = p; } }
    if (best) { const dx = best.x - l.p.x, dz = best.z - l.p.z, D = Math.hypot(dx, dz), T = clamp(D / M.toss, .28, 1.5); v = V(dx / T, (1.2 - l.p.y + 9 * T * T) / T, dz / T); } l.v = v; l.w = rr(2, 4); l.t = 0; audio.throw?.(); G.shake(.14); m.push = .12; }
  function carry(dt) {
    for (const l of loads) {
      if (l.held) { l.k = Math.min(1, l.k + dt * 3.4); const p = mech.tip('bucket').add(V(0, .55, 0)); l.p.lerpVectors(l.from, p, ease(l.k)); l.yaw += wrap(m.yaw - l.yaw) * (1 - Math.exp(-dt * 6)); l.rx = damp(l.rx || 0, l.kind === 'slab' ? -.55 : 0, 5, dt); show(l); continue; }
      if (!l.air) continue; l.t += dt; l.v.y -= 18 * dt; l.p.addScaledVector(l.v, dt); l.rx = (l.rx || 0) + l.w * dt; const f = solid.floorAt(l.p.x, l.p.z, l.p.y + .5); let hit = l.p.y <= f + .2 || Math.abs(l.p.x) > SITE.x - 1.5 || l.p.z < SITE.z0 + 2 || l.p.z > 53 || !Y.walls.every((w) => w.hp <= 0 || Math.abs(l.p.x - w.x) > 3.3 || Math.abs(l.p.z - w.z) > 1.4 || l.p.y > 5);
      for (const b of breakers) if (b !== l && b.on && !b.dead && l.t > .05 && Math.hypot(b.p.x - l.p.x, b.p.z - l.p.z) < 2.9 && l.p.y < 4) hit = true;
      if (!hit) { show(l); continue; }
      l.air = false; const p = l.p.clone().setY(Math.max(.2, l.p.y)); l.p.y = Math.max(0, f); l.p.x = clamp(l.p.x, -SITE.x + 3, SITE.x - 3); l.p.z = clamp(l.p.z, SITE.z0 + 4, 51.5); l.rx = rr(-.06, .06); audio.collapse?.(p, .7, 1.1); audio.impact?.(p, 'building'); G.shake(.3); dust(p, 14, 1.5); chunks.burst(p, 5, V(0, 2, 0), 1);
      for (const b of breakers) if (b !== l && b.on && !b.dead && Math.hypot(b.p.x - p.x, b.p.z - p.z) < 4.2) wound(b, 999, p); if (wrecker.on && wrecker.state !== 'dead' && Math.hypot(wrecker.p.x - p.x, wrecker.p.z - p.z) < 7) { audio.hit(p, 'metal'); }
      if (l.kind === 'breaker') { l.base.rotation.set(0, 0, 0); l.tilt = .16; } show(l);
    }
  }
  function wound(b, dmg, p) { if (b.dead || !b.on) return; b.hp -= dmg; b.hitT = 0; if (b.hp > 0) return; b.dead = true; b.air = false; audio.vehicleStop?.('brk' + b.n); audio.explosion(b.p, .5); fx.explode(b.p.clone().add(V(0, 1.6, 0)), .7); dust(b.p, 10, 1.2, [.10, .09, .08]); G.stats.kills++; G.lastHit = G.t; hud.marker('kill'); audio.hitmark?.('kill'); G.shake(.25); S.slow = .4; S.slowT = .22; void p; }
  // ---- 挨打：鏟斗舉著、面對他就擋得住；剛舉起來的那一下會把他震開
  const facing = (p) => Math.abs(wrap(Math.atan2(p.x - m.p.x, p.z - m.p.z) - player.yaw)) < .95, fresh = () => G.t - S.press < WRECKER.parry && mech.lift > .25;
  function struck(p, dmg, shove = 5) { const d = _a.subVectors(m.p, p).setY(0).normalize(); m.v.addScaledVector(d, shove); G.shake(.5); m.hurtT = 0; G.hurt(dmg, p.clone().setY(3)); fx.spray(mech.tip('drill'), UP, 16, [4, 2, .6]); }
  function blocked(p, k = 1) { audio.hit(p, 'metal'); audio.impact?.(p, 'metal'); G.shake(.3 * k); fx.spray(mech.tip('bucket'), V(Math.sin(m.yaw), .4, Math.cos(m.yaw)), 26, [5, 2.6, .8]); m.push = -.10; }
  const strike = (b) => { const p = b.arm.localToWorld(V(0, -2, 3.25)); audio.impact?.(p, 'building'); dust(p.clone().setY(0), 7, .8); if (Math.hypot(b.p.x - m.p.x, b.p.z - m.p.z) > BREAKER.reach + .7) return; if (S.hold || mech.lift > .45 && facing(b.p)) { blocked(p); b.state = 'stun'; b.t = 0; b.v.addScaledVector(_a.subVectors(b.p, m.p).setY(0).normalize(), 9); if (fresh()) { S.slow = .35; S.slowT = .3; hud.note('頂開！', '#ffcf8a'); } } else struck(b.p, BREAKER.dmg); };
  const flying = []; const lob = (b) => { const from = b.body.localToWorld(V(0, 1.6, 3)), to = m.p.clone().add(V(m.v.x * .8, 4.4, m.v.z * .8)), T = clamp(from.distanceTo(to) / 24, .7, 1.5), v = to.sub(from).divideScalar(T); v.y += 8 * T; const c = chunks.drop(from, v, 1.7); c.live = false; flying.push({ c, v, t: 0, by: b, back: false }); audio.throw?.(); };
  function fly(dt) { for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i], c = f.c; f.t += dt; f.v.y -= 16 * dt; c.p.addScaledVector(f.v, dt); c.r.x += dt * 6; c.r.z += dt * 4; c.b.set(c.id, c.p, _q.setFromEuler(new THREE.Euler(c.r.x, c.r.y, c.r.z)), c.s); let gone = c.p.y < .3 || f.t > 4;
    if (!f.back && Math.hypot(c.p.x - m.p.x, c.p.z - m.p.z) < 2.6 && c.p.y < 8) { if ((mech.lift > .45 || S.hold) && facing(f.by.p)) { blocked(c.p.clone(), .6); if (!f.by.dead) { f.back = true; f.t = 0; const to = f.by.p.clone().setY(1.4), T = clamp(c.p.distanceTo(to) / 34, .3, 1.2); f.v.copy(to).sub(c.p).divideScalar(T); f.v.y += 8 * T; continue; } gone = true; } else { struck(c.p.clone(), BREAKER.throwDmg, 3); gone = true; } }
    if (f.back && Math.hypot(c.p.x - f.by.p.x, c.p.z - f.by.p.z) < 2.6) { wound(f.by, 999, c.p); gone = true; } if (gone) { dust(c.p.clone(), 7, .8); audio.impact?.(c.p, 'building'); c.on = false; c.b.hide(c.id); chunks.burst(c.p.clone(), 3, V(0, 1, 0), .5, .6); flying.splice(i, 1); } } }
  // ---- 鑽
  function drilling(dt, on) {
    S.bite = Math.max(0, S.bite - dt * 5); if (!on || mech.thrust < .55) return; const tip = mech.tip('drill'), at = tip.clone().addScaledVector(V(Math.sin(m.yaw), 0, Math.cos(m.yaw)), -.4), back = V(-Math.sin(m.yaw), .5, -Math.cos(m.yaw)); let bite = false;
    for (const w of Y.walls) if (w.hp > 0 && Math.abs(at.x - w.x) < 3.4 && Math.abs(at.z - w.z) < 1.7) { bite = true; w.hp -= dt / DRILL.wall; if (Math.random() < dt * 16) chunks.drop(V(at.x + rr(-.6, .6), at.y + rr(-.6, .6), w.z + back.z * .6), back.clone().multiplyScalar(rr(1, 4)).add(V(rr(-1, 1), 0, 0)), rr(.2, .5)); if (Math.random() < dt * 22) dust(V(at.x, at.y, w.z + back.z), 1, .7); if (w.hp <= 0) breach(w); break; }
    for (const b of breakers) if (b.on && !b.dead && Math.hypot(b.p.x - at.x, b.p.z - at.z) < 2.9) { bite = true; wound(b, DRILL.foe * dt, at); if (b.state !== 'hit') b.v.addScaledVector(back, -7 * dt); if (Math.random() < dt * 30) fx.spray(at, back, 7, [5, 2.4, .7]); }
    if (wrecker.on && wrecker.state === 'stun' && wrecker.cab().distanceTo(at) < 5.4) { bite = true; wrecker.drill += dt / DRILL.boss; if (Math.random() < dt * 34) fx.spray(at, back, 10, [5, 2.6, .8]); if (wrecker.drill >= 1) peel(); }
    for (const b of solid.near(at.x, at.z, 1.3, []).slice()) if (b.obj) G.destruct.hit(b.obj, 200 * dt + 6, at.clone(), back.clone().negate());
    if (bite) { S.bite = 1; G.shake(dt * 2.2); }
  }
  function breach(w) { w.hp = 0; w.box.dead = true; Y.B.wall.hide(w.id); const p = V(w.x, 2.4, WALL_Z), d = V(Math.sin(m.yaw), .3, Math.cos(m.yaw)); audio.collapse?.(p, .8, 1.6); G.shake(.4); for (let i = 0; i < 16; i++) chunks.drop(V(w.x + rr(-2.8, 2.8), rr(.6, 5), WALL_Z + rr(-.3, .3)), d.clone().multiplyScalar(rr(1, 7)).add(V(rr(-1.5, 1.5), rr(-1, 1), 0)), rr(.7, 1.5)); dust(V(w.x, 1.5, WALL_Z), 20, 1.8); S.slow = .45; S.slowT = .3; }
  function peel() { const w = wrecker; w.layers--; w.drill = 0; const p = w.cab(); audio.explosion(p, .6); fx.explode(p.clone(), .9); G.shake(.5); S.slow = .35; S.slowT = .4; hud.marker('armor'); m.v.addScaledVector(_a.subVectors(m.p, w.p).setY(0).normalize(), 8); if (w.layers > 0) { w.go('idle'); w.t = -.6; if (w.layers === 2) S.queue.push({ t: 1.2, go: () => send('hammer', 1) }); return; } w.go('dead'); audio.vehicleStop?.('wrecker'); for (let i = 0; i < 4; i++) S.queue.push({ t: .3 + i * .45, go: () => { const q = w.p.clone().add(V(rr(-2, 2), rr(2, 5), rr(-2, 2))); fx.explode(q, rr(.7, 1.3)); audio.explosion(q, .6); G.shake(.3); } }); for (const b of breakers) if (b.on && !b.dead) wound(b, 999, b.p); to('crack'); }
  // ---- 敵人
  const send = (type, g) => { const b = breakers.find((q) => !q.on || q.dead && !q.held && !q.air && Math.abs(wrap(Math.atan2(q.p.x - m.p.x, q.p.z - m.p.z) - player.yaw)) > 1.1) || breakers.find((q) => !q.on); if (!b) { S.queue.push({ t: 1, go: () => send(type, g) }); return; } b.spawn(GATES[g][0], GATES[g][1], type); audio.collapse?.(b.p, .3, .6); dust(b.p, 10, 1.3); };
  const spawnWave = (i) => WAVES[i].forEach((type, k) => S.queue.push({ t: .6 + k * 1.3, go: () => send(type, (k + i) % GATES.length) }));
  const alive = () => S.queue.length + breakers.reduce((n, b) => n + (b.on && !b.dead), 0);
  const say = (k) => { if (S.said.has(k)) return; S.said.add(k); hud.say(...LINES[k], 2.8, true); }, to = (at) => { S.at = at; S.t = 0; };
  // ---- 坐上去、開
  function seat(on) { C.seat = on; mech.cabin(on); player.frozen = false; if (on) { player.yaw = m.yaw; player.pitch = -.06; mech.lampMat.color.setRGB(6, 4.8, 3); motor.start(); } else motor.stop(); }
  function park() { mech.root.position.copy(m.p); mech.root.rotation.y = m.yaw; }
  function drive(dt, ctl) {
    const live = !player.dead && S.at !== 'hold' && S.at !== 'trip' && !(S.at === 'run' && S.t < 2.1); if (S.at === 'run' && S.t < 2.1) { const k = 1 - Math.exp(-dt * 4); player.yaw += wrap(Math.atan2(TOWER.x - m.p.x, TOWER.z - m.p.z) - player.yaw) * k; player.pitch += (.16 - player.pitch) * k; } player.yaw -= ctl.lookX * .9; player.pitch = clamp(player.pitch - ctl.lookY * .9, -.75, .6); if (S.at === 'hold') { player.yaw += wrap(0 - player.yaw) * (1 - Math.exp(-dt * 5)); player.pitch = clamp(player.pitch, -.3, .35); }
    const c = Math.cos(player.yaw), s = Math.sin(player.yaw), run = ctl.sprint && ctl.my > .3 && !S.hold, top = !live ? 0 : (run ? M.run : M.walk) * (m.drill && S.bite > .3 ? .35 : S.hold ? .8 : 1), mx = live ? ctl.mx : 0, my = live ? ctl.my : 0, L = Math.max(1, Math.hypot(mx, my)); m.v.x = damp(m.v.x, (my * s - mx * c) / L * top, M.accel, dt); m.v.z = damp(m.v.z, (my * c + mx * s) / L * top, M.accel, dt);
    const old = m.yaw; m.yaw += clamp(wrap(player.yaw - m.yaw) * (1 - Math.exp(-dt * M.turn)), -2.6 * dt, 2.6 * dt); if (Math.abs(wrap(player.yaw - m.yaw)) > .62) m.yaw = player.yaw - Math.sign(wrap(player.yaw - m.yaw)) * .62;
    m.p.x += m.v.x * dt; m.p.z += m.v.z * dt; const f = solid.floorAt(m.p.x, m.p.z, m.p.y + 1.1, .4); if (solid.pushOut(m.p, M.r, f, f + 7, 1.0)) { const pushed = Math.hypot(m.v.x, m.v.z); m.v.multiplyScalar(Math.exp(-dt * 3)); void pushed; } m.p.y = damp(m.p.y, f, 9, dt); m.p.x = clamp(m.p.x, -SITE.x + 2.4, SITE.x - 2.4); m.p.z = clamp(m.p.z, SITE.z0 + 2.4, 52);
    for (const b of breakers) if (b.on && b.dead && !b.held && !b.air) { const dx = b.p.x - m.p.x, dz = b.p.z - m.p.z, d = Math.hypot(dx, dz); if (d < 2.9 && d > .01) { b.p.x += dx / d * (2.9 - d); b.p.z += dz / d * (2.9 - d); } } if (wrecker.on) { const dx = m.p.x - wrecker.p.x, dz = m.p.z - wrecker.p.z, d = Math.hypot(dx, dz); if (d < 6.1) { m.p.x = wrecker.p.x + dx / d * 6.1; m.p.z = wrecker.p.z + dz / d * 6.1; } }
    for (const b of solid.near(m.p.x, m.p.z, 2.2, []).slice()) if (b.obj) G.destruct.hit(b.obj, 900, V(m.p.x, 1, m.p.z), V(m.v.x, 0, m.v.z).normalize());
    // 手
    const want = live && (ctl.lift || ctl.ads); if (want && !m.lift) { S.press = G.t; const l = reachable(); if (l) grab(l); else audio.servo?.(1); } if (!want && m.lift && S.hold) toss(); m.lift = want ? 1 : 0; m.drill = live && ctl.fire ? 1 : 0; m.push = damp(m.push, 0, 4, dt);
    const held = S.at === 'hold' && S.up > .05 ? 1 : 0, fwd = m.v.x * Math.sin(m.yaw) + m.v.z * Math.cos(m.yaw), side = m.v.x * Math.cos(m.yaw) - m.v.z * Math.sin(m.yaw), foot = mech.update(dt, { v: fwd, side, turn: wrap(m.yaw - old) / Math.max(dt, 1e-3), drill: m.drill, lift: held ? 0 : m.lift, grab: S.hold ? 1 : 0, push: m.push, look: ctl.lookX, press: held }); park();
    if (foot) { const p = V(m.p.x + Math.cos(m.yaw) * foot, m.p.y, m.p.z - Math.sin(m.yaw) * foot); audio.trample?.(p, 'prop'); audio.land?.(.8); G.shake(.05 + .03 * Math.hypot(m.v.x, m.v.z) / 10); if (Math.random() < .8) dust(p, 3, .8); }
    m.hurtT += dt; const R = player.recovery; player.hurtT += dt; if (!player.dead && player.hurtT > R.shieldDelay) { player.shield = Math.min(100, player.shield + R.shieldRate * dt); player.hp = Math.min(100, player.hp + 7 * dt); }
    motor.set(clamp(Math.hypot(fwd, side) / M.run, 0, 1), clamp(mech.spinV / 26, 0, 1), S.bite > .4 ? 1 : 0); player.pos.copy(m.p); mech.root.updateMatrixWorld(true); mech.eye(G.playerEye);
  }
  // ---- 撐住出口：按住右鍵頂著，左右會歪，用 A、D 扶正
  function holding(dt, ctl) {
    const push = clamp(ctl.mx, -1, 1), up = !!(ctl.lift || ctl.ads); m.p.lerp(_a.set(...HOLD.at), 1 - Math.exp(-dt * 3)); m.v.set(0, 0, 0); S.up = damp(S.up, up ? 1 : 0, up ? 5 : 1.4, dt); if (!S.set) { G.objText = '按住右鍵撐住'; if (up && S.up > .7) { S.set = true; S.t = 0; audio.groan?.(m.p, 1); G.shake(.4); hud.note('左右扶正', '#ffd9a0'); } } else { G.objText = `撐住　${S.out}／${HOLD.people}`; if (balance(S.tilt, dt, -push * Math.sign(1), S.t)) { slip(); } if (S.up < .4) slip();
      if (S.t > .9 + S.sent * HOLD.every && S.sent < HOLD.people) { const w = crew[S.sent++]; showAt(w, rr(-3, 3), 76, Math.PI, 'run'); w.path = [[rr(-2, 2), 60], [w.s.pos.x > 0 ? 3.2 : -3.2, 51], [w.s.pos.x > 0 ? 5 : -5, 43], [w.s.pos.x > 0 ? 4 : -8, 22], ...EXIT]; w.hold = true; } for (const w of crew) if (w.hold && w.s.pos.z < 47) { w.hold = false; S.out++; audio.swap(); } if (Math.random() < dt * 5) { chunks.drop(V(rr(-5, 5), 9, rr(48, 54)), V(0, -1, 0), rr(.3, .7)); G.shake(.05); }
      if (S.out >= HOLD.people) { G.objText = ''; hud.note('全部出來了', '#ffd9a0'); S.at = 'drop'; S.t = 0; } }
    mech.roll = damp(mech.roll, S.tilt.x * .16, 8, dt);
  }
  function slip() { S.tilt.x = -Math.sign(S.tilt.x) * .15; S.tilt.v = 0; S.up = .75; struck(V(m.p.x, 6, m.p.z + 2), 24, 0); audio.collapse?.(m.p, .5, .8); dust(V(m.p.x, 5, m.p.z + 2), 10, 1); }
  function beam(dt) { const h = S.at === 'hold' ? lerp(7.9, 7.5, S.up) - (S.set ? 0 : 0) : S.beamY; S.beamY = h; lintel.visible = !(S.fallT > 0) && S.at !== 'end'; lintel.position.set(0, S.beamY, 53.4); lintel.rotation.set(.16, 0, S.at === 'hold' ? S.tilt.x * .2 : S.beamR || 0); void dt; }
  // ---- 大樓倒下：由後往前一層層往下掉，塵牆追過來
  function topple(dt) {
    S.fallT += dt; const t = S.fallT; for (const o of Y.bays) { const start = (o.z - 50) * -.012 + (TOWER.n - o.f) * .05 + (o.i + 1) * .08 + .3, k = t - start; if (k < 0) continue; o.drop = Math.min(9 * k * k, 60); const low = Math.max(.02, 1 - Math.max(0, o.drop - o.y) / 3.8), y = Math.max(-3.2, o.y - o.drop); if (!o.boomed && o.y - o.drop <= 0) { o.boomed = true; if (Math.random() < .5) { const p = V(o.x, .5, o.z + 2); dust(p, 3, 2.2); } if (Math.random() < .25) audio.collapse?.(V(o.x, 2, o.z), 1, 2); G.shake(.12); } o.b.set(o.id, _a.set(o.x + o.lx * Math.min(1, k) * k, y, o.z - Math.min(7, k * k * 1.8) * (o.f / 9)), _q.setFromEuler(_e.set(-Math.min(.5, k * .16 * (1 + o.f * .1)), o.ry, o.lr * Math.min(1, k * .5))), V(1, low, 1)); }
    S.front = RUN.from + 8 - Math.max(0, t - RUN.delay) * RUN.speed; if (t > 1 && S.at !== 'end') for (let i = 0; i < 3; i++) if (Math.random() < dt * 34) { const p = V(rr(-36, 36), rr(0, 9), S.front + rr(0, 8)); fx.smoke.add({ p, v: V(rr(-2, 2), rr(.5, 3), -RUN.speed), t: 0, life: rr(1.6, 2.8), s0: 3.5, s1: rr(8, 13), a: .62, c: new THREE.Color(.40, .36, .30), rot: rr(0, 6), drag: .3, rise: .4 }); }
    if (S.at === 'run' && Math.random() < dt * 4.5) { const p = V(m.p.x + rr(-14, 14), 26, m.p.z - rr(4, 26)); chunks.drop(p, V(0, -12, 0), rr(1.4, 2.6)); }
  }
  const resetTower = () => { S.fallT = -1; for (const o of Y.bays) { o.boomed = false; o.lx = rr(-1.2, 1.2) + o.i * .8; o.lr = rr(-.25, .25); o.b.set(o.id, _a.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(0, o.ry, 0))); } };

  const C = {
    stage, memory: { tint: [1.07, .99, .84], fade: .28 }, cast: [], armed: false, seat: false, film: false, checkpoint: 'start', get timeScale() { return S.slowT > 0 ? S.slow : 1; }, state: S, mech, m, breakers, wrecker, dog, site: Y, loads, crew, chunks,
    enter(at) {
      S.queue.length = flying.length = 0; S.slowT = 0; S.hold = null; S.wave = 0; S.saved = 0; S.out = S.sent = 0; S.set = false; S.up = 0; S.tilt.x = S.tilt.v = 0; S.beamY = 7.9; S.beamR = 0; S.quake = 7; C.film = false; C.armed = false; G.mate = null; chunks.clear(); resetTower(); wrecker.hide(); mech.fall = mech.roll = 0; m.v.set(0, 0, 0); m.lift = m.drill = 0; mech.lift = mech.thrust = 0;
      for (const b of breakers) { b.hide(); b.held = b.air = b.dead = false; } for (const w of crew) { w.on = w.hold = false; w.s.root.visible = false; } audio.vehicleStop?.('wrecker'); const order = ['start', 'cab', 'dig', 'fight', 'hold', 'boss', 'run', 'end'], n = Math.max(0, order.indexOf(at || 'start')); C.checkpoint = order[n];
      for (const w of Y.walls) { const open = n >= 2 && Math.abs(w.x) < 4; w.hp = open ? 0 : 1; w.box.dead = open; if (open) Y.B.wall.hide(w.id); else Y.B.wall.set(w.id, _a.set(w.x, 0, w.z), _q.identity()); }
      for (const l of slabs) { const [x, z, ry, rx] = l.home, done = l.i >= 0 && n >= 3; l.held = l.air = false; l.free = done; l.p.set(x + (done ? 5 : 0), l.i >= 0 && !done ? .75 : .22, z); l.yaw = ry; l.rx = done ? .04 : rx; show(l); if (l.i >= 0 && !done) showAt(crew[l.i], PINNED[l.i].at[0], PINNED[l.i].at[1], Math.PI, 'pin'); } S.saved = n >= 3 ? PINNED.length : 0;
      player.setRecovery({ healthFloor: 100, healthRate: 9 }); dog.show(true); dog.arm(false); dog.s.crouchT = 0;
      if (n === 0) { S.said.clear(); m.p.set(...M.home); m.yaw = M.yaw; park(); seat(false); mech.lampMat.color.setRGB(.6, .55, .45); mech.update(.01, {}); player.reset(V(...START), .06); dog.place(V(-1.8, 0, -67.5), 0); dog.go(V(4.6, 0, -52.5), { near: .6, speed: 5.2 }); to('start'); return; }
      const P = { cab: [7, -48], dig: [0, -30], fight: [0, 4], hold: [0, 38], boss: [0, 30], run: [2, 40], end: [0, RUN.goal] }[order[n]]; m.p.set(P[0], 0, P[1]); m.yaw = 0; player.reset(V(P[0], 0, P[1]), 0); player.pos.copy(m.p); seat(true); park(); dog.place(V(-4, 0, -33), 0); dog.go(V(-4, 0, -33), { near: 1 });
      if (at === 'cab') to('wall'); else if (at === 'dig') to('dig'); else if (at === 'fight') { to('fight'); spawnWave(0); } else if (at === 'hold') { to('go'); } else if (at === 'boss') bossIn(); else if (at === 'run') { m.yaw = player.yaw = Math.PI; collapse(); } else ending();
    },
    leave() { G.noRadar = false; motor.stop(); for (const b of breakers) audio.vehicleStop?.('brk' + b.n); audio.vehicleStop?.('wrecker'); C.film = C.seat = false; dog.show(false); for (const w of crew) w.s.root.visible = false; },
    update(dt, ctl) {
      S.t += dt; if (S.slowT > 0) S.slowT -= dt / (S.slow || 1); for (let i = S.queue.length - 1; i >= 0; i--) if ((S.queue[i].t -= dt) <= 0) S.queue.splice(i, 1)[0].go(); const P = player.pos; G.objText = ''; G.unarmed = C.seat ? 1 : 2; G.noRadar = true; ctl.lift = ctl.lift || G.input.keys.has('KeyE') && C.seat || G.input.keys.has('Tlock') && C.seat;
      if ((S.quake -= dt) < 0 && !['hold', 'end', 'run'].includes(S.at)) { S.quake = rr(7, 13); audio.groan?.(V(0, 12, 60), .8); G.shake(.16); for (let i = 0; i < 6; i++) chunks.drop(V(rr(-11, 11), rr(10, 28), rr(49, 53)), V(0, 0, rr(-3, 0)), rr(.6, 1.6)); }
      if (S.at !== 'end') dog.update(dt);
      if (S.at === 'start') { if (S.t > 1.2) say('site'); G.objText = '去開那台工程機'; if (Math.hypot(P.x - m.p.x, P.z - m.p.z) < 4.6) { hud.prompt = '按 E　爬上去'; if (G.input.pressed('KeyE') || G.input.pressed('Tlock')) { S.from = P.clone(); player.frozen = true; C.film = true; to('climb'); audio.swap(); } } }
      else if (S.at === 'climb') { if (Math.floor(S.t * 3) !== Math.floor((S.t - dt) * 3)) audio.step('metal', .6); if (S.t > 2.2) ctx.fade?.(1); if (S.t > 2.75) { ctx.fade?.(0); C.film = false; m.yaw = -.2; park(); seat(true); C.checkpoint = 'cab'; to('wall'); say('cab'); G.shake(.4); hud.note('左鍵　鑽', '#ffd9a0'); dog.go(V(-4, 0, -33), { near: 1, speed: 5.5 }); } }
      else if (S.at === 'wall') { G.objText = '鑽破那道牆'; if (Y.walls.some((w) => w.hp <= 0)) { C.checkpoint = 'dig'; to('dig'); hud.note('右鍵　抓起來，放開丟出去', '#ffd9a0'); } }
      else if (S.at === 'dig') { G.objText = `把壓住的人救出來　${S.saved}／${PINNED.length}`; if (S.saved >= PINNED.length && !S.hold && S.t > 1) { C.checkpoint = 'fight'; S.wave = 0; to('fight'); spawnWave(0); hud.note('右鍵也能擋', '#ffd9a0'); } }
      else if (S.at === 'fight') { G.objText = '砸爛破碎機'; if (!alive() && S.t > 2) { if (++S.wave < WAVES.length) { S.t = 0; spawnWave(S.wave); } else { C.checkpoint = 'hold'; to('go'); say('hold'); } } }
      else if (S.at === 'go') { G.objText = '去撐住出口'; if (S.t > .8) say('hold'); if (Math.hypot(P.x - HOLD.at[0], P.z - HOLD.at[2]) < 6.5) { if (S.hold) toss(); to('hold'); S.up = 0; } }
      else if (S.at === 'drop') { S.beamY = Math.max(.3, 7.5 - Math.max(0, S.t - .5) ** 2 * 9); S.beamR = damp(S.beamR || 0, .2, 2, dt); mech.roll = damp(mech.roll, 0, 4, dt); if (S.beamY <= .3 && !S.dropped) { S.dropped = true; audio.collapse?.(V(0, 1, 53), 1, 2); G.shake(.6); dust(V(0, 1, 52), 24, 2.4); chunks.burst(V(0, 2, 52), 14, V(0, 2, -2), 3); } if (S.t > 2.4) { S.dropped = false; C.checkpoint = 'boss'; bossIn(); } }
      else if (S.at === 'boss') { G.objText = wrecker.state === 'stun' ? '鑽進駕駛室！' : '用右鍵把鐵球頂回去'; }
      else if (S.at === 'crack') { G.objText = ''; if (S.t > 1.4) G.shake(dt * 1.4); if (S.t > 2.6) { C.checkpoint = 'run'; collapse(); } }
      else if (S.at === 'run') { G.objText = '往回跑！'; if (m.p.z > S.front - 1) { S.eat = (S.eat || 0) + dt; if (S.eat > .35) { S.eat = 0; struck(V(m.p.x, 3, m.p.z + 4), RUN.dmg, 4); } } if (m.p.z < RUN.goal && !player.dead) { to('trip'); audio.collapse?.(m.p, 1, 2.4); G.shake(.8); } }
      else if (S.at === 'trip') { mech.fall = ease(clamp(S.t / 1.1, 0, 1)); mech.roll = damp(mech.roll, -.16, 3, dt); if (S.t > 1 && !S.thud) { S.thud = true; G.shake(1); audio.land(1); dust(m.p, 24, 2.4); } if (S.t > 1.9) ctx.fade?.(1); if (S.t > 3) { S.thud = false; ending(); } }
      else if (S.at === 'end') film(dt);
      if (S.fallT >= 0) topple(dt);
      if (C.seat) { if (S.at === 'hold') holding(dt, ctl); drive(dt, ctl); drilling(dt, m.drill); }
      const H = { pos: m.p, others: breakers, solid, strike, lob, audio, vel: m.v, eye: G.playerEye, hit: ballHit, smash: (p, self) => { audio.collapse?.(p, .8, 1.2); G.shake(.4); dust(p.clone().setY(.4), 14, 2); if (!self) chunks.burst(p.clone().setY(.6), 6, V(0, 3, 0), 1.2); else fx.explode(p.clone(), .8); } }; for (const b of breakers) if (!b.held && !b.air) b.update(player.dead ? 0 : dt, H); if (S.at !== 'end') wrecker.update(dt, H);
      carry(dt); fly(dt); chunks.update(dt); runCrew(dt); beam(dt); if (wrecker.on && wrecker.layers < WRECKER.layers && Math.random() < dt * 9 * (3 - wrecker.layers)) fx.smoke.add({ p: wrecker.p.clone().add(V(rr(-1.5, 1.5), 4.6, rr(-2, 2))), v: V(rr(-.4, .4), 2, rr(-.4, .4)), t: 0, life: 2.6, s0: .8, s1: 3, a: .55, c: new THREE.Color(.07, .06, .055), rot: rr(0, 6), rise: .6 });
    },
    camera(cam, dt) {
      if (C.seat) { mech.eye(cam.position); const n = G.feel; cam.rotation.set(player.pitch + mech.lean * .5 + n.noise(0), player.yaw + Math.PI + n.noise(1), -mech.roll * .9 + mech.hips.rotation.z * .5 + n.noise(2) * .6, 'YXZ'); cam.fov = 74 + n.fov + clamp((Math.hypot(m.v.x, m.v.z) - M.walk) * 1.6, 0, 6) + S.bite * -2; if (player.dead) cam.rotation.z = .5; }
      if (S.at === 'climb') { const k = ease(clamp(S.t / 2.3, 0, 1)), side = V(Math.cos(m.yaw), 0, -Math.sin(m.yaw)), f = V(Math.sin(m.yaw), 0, Math.cos(m.yaw)), door = m.p.clone().addScaledVector(side, lerp(-3.1, 0, clamp(k * 2.4 - 1.4, 0, 1))).addScaledVector(f, lerp(1.9, .0, k)); door.y = lerp(1.6, 6.85, clamp(k * 1.45, 0, 1)); cam.position.copy(S.from).setY(1.6).lerp(door, clamp(k * 3, 0, 1)); cam.position.y += Math.sin(S.t * 9) * .05; cam.rotation.set(lerp(.45, -.06, k), Math.PI + lerp(m.yaw - 1.25, m.yaw, ease(clamp(k * 1.6 - .6, 0, 1))), Math.sin(S.t * 9) * .02, 'YXZ'); void dt; }
      if (S.at === 'end') shot(cam);
    },
    title(cam, t) { cam.fov = 46; const k = t * .03; cam.position.set(-1.6 + Math.sin(k) * 1.6, 1.5, -61 + Math.sin(k * .8)); cam.lookAt(1.2 + Math.sin(k * .6) * 1.2, 7.4, -44); },
    pins() { const L = []; if (S.at === 'start') L.push({ p: m.p.clone(), h: 8.6 }); else if (S.at === 'wall') { const w = Y.walls.reduce((a, b) => Math.abs(b.x - m.p.x) < Math.abs(a.x - m.p.x) ? b : a); L.push({ p: V(w.x, 0, w.z), h: 5.8 }); } else if (S.at === 'dig') { for (const l of slabs) if (l.i >= 0 && !l.free) L.push({ p: l.p.clone().setY(0), h: 2.6 }); } else if (S.at === 'go' || S.at === 'hold' && !S.set) L.push({ p: V(0, 0, 52), h: 9 }); else if (S.at === 'fight') { for (const b of breakers) if (b.on && !b.dead) L.push({ p: b.p.clone(), h: 4.4 }); } else if (S.at === 'boss') L.push({ p: wrecker.p.clone(), h: 7 }); else if (S.at === 'run') L.push({ p: V(0, 0, RUN.goal - 6), h: 4 }); return L; },
    armor: () => C.seat ? 1 : 1, ground: () => 'gravel', music: () => ['boss', 'crack'].includes(S.at) ? 'eClaw' : S.at === 'end' || S.at === 'start' ? 'eTheme' : 'eSite', intensity: () => ({ climb: .1, wall: .12, dig: .2, go: .35, hold: .55, fight: 1, boss: 1, run: 1 })[S.at] ?? .3,
  };
  function ballHit(w) { const p = w.b.clone(); if (mech.lift > .3 && facing(w.p) || S.hold) { blocked(p, 1.6); if (S.hold) { toss(); return 'parry'; } if (fresh()) { S.slow = .28; S.slowT = .45; hud.note('頂回去！', '#ffcf8a'); return 'parry'; } struck(p, 9, 11); return 'block'; } struck(p, WRECKER.dmg, 15); audio.collapse?.(p, .8, 1); return 'hit'; }
  function bossIn() { to('boss'); wrecker.start(); say('wreck'); hud.note('鐵球來的時候按右鍵', '#ffd9a0'); }
  function collapse() { to('run'); S.fallT = 0; S.eat = 0; say('run'); audio.collapse?.(V(0, 10, 60), 1, 3); G.shake(.8); }
  // ---- 結尾：機甲跪在門口，兩個人坐在腳邊；車燈照過來
  const lamps = [-1, 1].map((s) => { const o = new THREE.Mesh(new THREE.CircleGeometry(.24, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.4, 7), fog: false })); o.visible = false; o.position.set(-13 + s * .9, 1.1, -70); Y.root.add(o); return o; });
  function ending() { fx.clear?.(); if (S.fallT < 5) { S.fallT = 9; for (const o of Y.bays) o.boomed = true; } seat(false); wrecker.hide(); C.film = true; player.reset(V(0, 0, RUN.goal - 4), Math.PI); player.frozen = true; m.p.set(0, 0, RUN.goal - 2); m.yaw = Math.PI + .25; mech.fall = 1; mech.update(.5, {}); park(); mech.lampMat.color.setRGB(.7, .5, .3); dog.place(V(2.9, 0, RUN.goal - 6.4), Math.PI + .5); dog.s.crouchT = 1; crew.slice(0, 3).forEach((w, i) => { showAt(w, 7.5 + i * 1.7, RUN.goal - 2 - i % 2 * 1.6, Math.PI - .5 + i * .3, i === 1 ? 'pin' : 'wait'); }); ctx.fade?.(0); to('end'); }
  function film(dt) { mech.fall = 1; mech.update(dt, {}); dog.s.update(dt); dog.drape(dt, 24); for (const o of lamps) { o.visible = S.t > 3.4; o.lookAt(-4, 1.4, RUN.goal - 12); } if (S.t > 4.4) say('officer'); if (S.t > 9 && !S.done) { S.done = true; for (const o of lamps) o.visible = false; end(); setTimeout(() => (S.done = false), 3000); } }
  function shot(cam) { const k = ease(clamp(S.t / 8, 0, 1)); cam.position.set(-4.2 + k * 1.4, 1.15, RUN.goal - 15.5 + k); cam.lookAt(.8, 3.3 - k * .3, RUN.goal - 2); cam.fov = 44; }
  mech.update(.01, {}); park(); beam(0); resetTower(); for (const l of slabs) { l.p.set(l.home[0], .3, l.home[1]); show(l); } dog.show(false); void RIG; return C;
}
