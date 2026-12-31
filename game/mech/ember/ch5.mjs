// 第五章「斷橋」：上級要炸掉還有人的橋。橋底拆四顆炸彈、抓鋼索滑過斷口 → 橋面跟黑犬徒手對打 → 他還是按了
import * as THREE from 'three';
import { Stage } from './stage.mjs';
import { loadPack, solo } from './scrap.mjs';
import { buildBridge, cable } from './bridge.mjs';
import { Troop } from './troop.mjs';
import { STRIDE } from './crowd.mjs';
import { Duel, Fighter, DUEL } from './duel.mjs';
import { DECK, WALK, L as SPAN, height, HATCH, UP, FOES, CLOCK, ARENA, RUN, ORDER, ZIP } from './bridge-plan.mjs';
import { LINES } from './script.mjs';
import { LOOKS, Soldier } from '../zero/human.js';
import { TYPES } from '../zero/ai.js';
import { createAlly } from '../lastline/ally.mjs?v=4';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), ease = (k) => k * k * (3 - 2 * k), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), UP3 = V(0, 1, 0), _a = V(), _b = V();
Object.assign(LOOKS.trooper, { armor: 0x2e3238, cloth: 0x24272b, accent: 0x8a6a1c, under: 0x121315, eye: [2.6, 1.5, .3] }); Object.assign(LOOKS.officer, { armor: 0x22252a, cloth: 0x1b1d20, accent: 0xa07818, under: 0x0e0f11, eye: [2.8, 1.6, .3] }); Object.assign(LOOKS.dog, { armor: 0x474b32, cloth: 0x3c3d2a, accent: 0x5a4a38, under: 0x16150f, eye: [.10, .10, .10] }); LOOKS.landing = { armor: 0x4d5136, cloth: 0x40422e, accent: 0x50482f, under: 0x1a1912, eye: [.10, .10, .10] }; LOOKS.you = { armor: 0x5a5844, cloth: 0x3a3f46, accent: 0x6a6048, under: 0x17181a, eye: [.12, .12, .12] };
Object.assign(TYPES.trooper, { hp: 120, dmg: 6, acc: .05, nades: 0 });

export async function build(ctx) {
  const { G, scene, solid, surf, kit, renderer, step, base, end } = ctx, { fx, audio, hud, player } = G, A = (p) => new URL(p, base).href;
  const stage = await Stage.load(renderer, scene, 'gorge', base), load = (p, srgb) => new THREE.TextureLoader().loadAsync(A(p)).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const [asph, rock, rockN, grass, calm] = await Promise.all([load('../assets/asphalt_diff.jpg', true), load('../assets/rock_diff.jpg', true), load('../assets/rock_nor.jpg'), load('../assets/grass_diff.jpg', true), load('./assets/sand-calm.webp')]); step(.1);
  const pack = await loadPack(A('./assets/bridge.bin')), road = await loadPack(A('./assets/road.bin')); step(.1); const Y = buildBridge({ scene, solid, pack, road, surf, tex: { road: asph, rock, rockN, grass, calm } }); step(.1);
  const S = { at: 'start', t: 0, said: new Set(), queue: [], wave: 0, clock: 0, hold: 0, slow: 1, slowT: 0, zip: null, move: null, shell: 2, run: 0, fires: [], fireT: 0, stage: 0 };
  const say = (k) => { if (S.said.has(k)) return; S.said.add(k); hud.say(...LINES[k], 2.8, true); }, to = (at) => { S.at = at; S.t = 0; }, later = (t, go) => S.queue.push({ t, go }), press = () => G.input.pressed('KeyE') || G.input.pressed('Tlock'), holding = () => G.input.keys.has('KeyE') || G.input.keys.has('Tlock') || window.__botHold;
  const dog = createAlly(G), you = new Soldier(kit, 'you', { world: solid, scale: 1.02 }); you.root.name = '你'; scene.add(you.root); you.root.visible = false;
  const deton = solo(pack.deton, Y.paint, '引爆器'); Y.root.add(deton); const knife = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0xaeb4ba, metalness: .9, roughness: .28 }), h = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .8 }), blade = new THREE.Mesh(new THREE.CylinderGeometry(.2, 1.9, 19, 4, 1).scale(.32, 1, 1), m), grip = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 11, 8), h), bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 5.2), h); blade.position.y = 15.4; bar.position.y = 5.8; knife.add(blade, grip, bar); knife.traverse((o) => { o.castShadow = true; }); knife.rotation.x = Math.PI / 2; knife.position.set(0, 9, 3); dog.s.B.RightHand.add(knife); knife.visible = false; }
  // ---- 橋上撤退的弟兄
  const troop = new Troop(kit, 'landing', 34), men = Array.from({ length: 34 }, (_, i) => ({ z: 0, d: (i % 2 ? 1 : -1) * rr(.5, 2.1), v: rr(3.7, 4.6), ph: Math.random(), s: rr(.97, 1.04), stop: rr(0, 6), low: 0 })); Y.root.add(troop.root);
  function crowd(mode) { S.crowd = mode; men.forEach((m, i) => { m.z = mode === 'flow' ? -26 + i * 9.4 : mode === 'late' ? 66 - i * 2.1 : 205 - m.stop * 1.6 - i * .3; m.low = mode === 'stuck' ? 1 : 0; }); }
  function runMen(dt) {
    const deck = G.playerEye.y > DECK || C.film; troop.root.visible = deck; troop.begin(); const lim = S.crowd === 'flow' ? 1e9 : 206;
    men.forEach((m) => { const go = m.z < lim - m.stop; if (go) { m.z += m.v * dt * (S.crowd === 'late' ? .55 + .45 * (1 - (S.duelK ?? 1)) : 1); m.ph += dt * m.v / STRIDE; } m.low = damp(m.low, go ? 0 : .9, 4, dt); if (S.crowd === 'flow' && m.z > SPAN + 30) m.z = -30 - rr(0, 20); let x = m.d; for (const w of Y.wrecks) { const near = clamp(1 - (Math.abs(w.z - m.z) - 5) / 6, 0, 1); x += (Math.sign(-w.x) * 1.7 - x) * near * .9; } if (deck) troop.put(x, m.z < 0 || m.z > SPAN ? height(x, m.z) : DECK, m.z, 0, m.s, m.ph, go ? 0 : m.low, 0); }); troop.end();
  }
  // ---- 敵軍砲擊橋頭：遠處火光、橋底掉灰
  function shells(dt) {
    if ((S.shell -= dt) > 0 || S.at === 'cut') return; S.shell = rr(2.4, 5.5); const p = V(rr(-46, 46), 0, -rr(26, 90)); p.y = height(p.x, p.z); fx.explode(p, 2.4); audio.explosion(p, 1.1); if (S.at === 'under') { G.shake(.10); const e = G.playerEye; for (let i = 0; i < 9; i++) fx.smoke.add({ p: V(rr(-5, 5), DECK - 1.8, e.z + rr(-9, 9)), v: V(0, -rr(.6, 1.6), 0), t: 0, life: rr(1, 2.2), s0: .06, s1: rr(.3, .7), a: .16, c: new THREE.Color(.42, .42, .42), rot: rr(0, 6), drag: .5, rise: -1.4 }); }
  }
  function smoke(p, k, n) { if (Math.random() > n) return; const g = rr(.05, .12); fx.smoke.add({ p: p.clone().add(V(rr(-.6, .6), rr(0, .6), rr(-.6, .6))), v: V(rr(-1.2, .2), rr(1.2, 2.6), rr(-.3, .5)), t: 0, life: rr(1.4, 3.2), s0: .5 * k, s1: rr(2, 3.6) * k, a: .5, c: new THREE.Color(g, g, g * 1.05), rot: rr(0, 6), spin: rr(-.3, .3), drag: .6, rise: .8 }); if (Math.random() < .7) fx.smoke.add({ p: p.clone().add(V(rr(-.5, .5), .1, rr(-.5, .5))), v: V(rr(-.4, .1), rr(1, 2), 0), t: 0, life: rr(.4, .8), s0: .3 * k, s1: .8 * k, a: .9, c: new THREE.Color(.16, .09, .045), rot: rr(0, 6), heat: true, drag: .8, rise: 1.4 }); }
  function fires(dt) { if ((S.fireT -= dt) > 0) return; S.fireT = fx.quality > 0 ? .10 : .2; if (S.at === 'under' || S.at === 'zip') return; for (const w of Y.wrecks) if (w.burnt && !w.v && w.g.position.y > DECK - 1 && Math.abs(w.z - G.playerEye.z) < 130) smoke(V(w.x, DECK + 1.4, w.z + 2.4), .9, 1); }

  // ---- 上下爬梯：手扶著滑下去／爬上去
  function climb(up, cb) { const H = up ? UP : HATCH; S.move = { t: 0, up, cb, n: 0, a: player.pos.clone(), top: V(H.x, DECK, H.z - .15), low: V(H.x, WALK, H.z - .15) }; player.frozen = true; player.vel.set(0, 0, 0); player.vault = { t: .3, ladder: true, hands: [] }; audio.swap(); }
  function climbing(dt) { const m = S.move, T = m.up ? 2.0 : 1.35; m.t += dt; const k = clamp((m.t - .25) / T, 0, 1), a = m.up ? m.low : m.top, b = m.up ? m.top : m.low; if (m.t < .25) player.pos.lerpVectors(m.a, a, m.t / .25); else player.pos.lerpVectors(a, b, k); player.yaw += Math.atan2(Math.sin(Math.PI - player.yaw), Math.cos(Math.PI - player.yaw)) * Math.min(1, dt * 7); player.pitch = damp(player.pitch, m.up ? .5 : -.35, 5, dt); const n = Math.floor(k * 9); if (n !== m.n) { m.n = n; audio.step('metal', .6); } const y = player.pos.y + player.eyeH; ctx.fade(clamp(1 - Math.abs(y - DECK + .15) / .55, 0, 1)); if (k >= 1) { S.move = null; player.frozen = false; player.vault = null; player.yaw = 0; player.pitch = 0; if (!m.up) player.pos.z += .6; ctx.fade(0); m.cb(); } }
  // ---- 鋼索
  function ride(i) { const z = Y.zips[i]; S.zip = { z, i, k: 0, v: 3 }; audio.swap(); audio.slide(); wavesFor(i ? 203 : 91); C.checkpoint = i ? 'far' : 'zip'; }
  function riding(dt, ctl) {
    const q = S.zip; q.v = Math.min(ZIP.speed, q.v + dt * 9); q.k = Math.min(1, q.k + dt * q.v / q.z.len); const p = cable(q.z, q.k); q.z.t.position.copy(p); q.z.t.rotation.x = -Math.cos(q.k * Math.PI) * .06; player.pos.set(p.x + Math.sin(G.t * 2.1) * .10, p.y - .42 - player.eyeH - .10, p.z); player.vel.set(0, 0, 0); player.grounded = false; ctl.mx = ctl.my = 0; ctl.jump = ctl.crouch = ctl.sprint = false; if ((q.s = (q.s || 0) - dt) < 0) { q.s = .42; audio.slide(); } if (Math.random() < dt * 30) fx.spray?.(p.clone().add(V(0, .02, -.1)), V(0, .2, -1), 2, [4, 2.2, .7]);
    if (q.k >= 1) { S.zip = null; player.pos.set(0, WALK, q.z.z1 + 1.5); player.grounded = true; audio.land(.8); G.shake(.2); }
  }
  // ---- 守炸藥的工兵隊
  function spawn(w) { w.foes.forEach(([type, x, z], i) => later(i * .25, () => { const live = G.enemies.filter((e) => !e.dead); if (live.length >= 9) { const old = live.reduce((a, b) => (b.pos.z < a.pos.z ? b : a)); if (old.pos.z < player.pos.z - 8) { old.dispose(); G.enemies.splice(G.enemies.indexOf(old), 1); } else return; } const e = G.spawn({ type, x, z, y: WALK, yaw: Math.PI, alert: true, post: true }); e.pos.y = WALK; })); }
  function wavesFor(z) { while (S.wave < FOES.length && z >= FOES[S.wave].at) spawn(FOES[S.wave++]); }
  // ---- 拆炸彈
  const done = () => Y.bombs.reduce((n, b) => n + b.done, 0);
  function defuse(dt) {
    let near = null; for (const b of Y.bombs) if (!b.done && Math.hypot(b.p.x - player.pos.x, b.p.z - player.pos.z) < 1.9 && Math.abs(player.pos.y - WALK) < 1) near = b; if (!near) { S.hold = Math.max(0, S.hold - dt * 2); return; }
    if (holding()) { S.hold += dt / 1.7; if (Math.floor(S.hold * 5) !== S.tick) { S.tick = Math.floor(S.hold * 5); audio.impact?.(near.p, 'metal'); fx.impact(near.p.clone().add(V(near.p.x > 0 ? -.3 : .3, 0, 0)), V(near.p.x > 0 ? -1 : 1, 0, 0), 'moving', [4, 2.6, 1], .5); } } else S.hold = Math.max(0, S.hold - dt * 1.5); hud.prompt = `按住 E　拆除 ${'▮'.repeat(Math.round(S.hold * 6))}${'▯'.repeat(6 - Math.round(Math.min(1, S.hold) * 6))}`;
    if (S.hold >= 1) { S.hold = 0; near.done = true; audio.swap(); audio.hitmark?.('kill'); S.clock += 16; hud.note(`拆掉 ${done()} / 4`, '#ffd9a0'); if (near.i === 3) { S.clock = 999; } }
  }

  // ---- 對打
  const box = { x: ARENA.x, z0: ARENA.z0, z1: ARENA.z1 }, me = new Fighter(you), him = new Fighter(dog.s), duel = new Duel(me, him, {
    now: () => G.t, hurt: (k, from) => G.hurt(k, from), shake: (k) => G.shake(k), slow: (t, k) => { S.slowT = t; S.slow = k; }, spark: (p, n, k) => { const N = Math.round((k > 2 ? 26 : 7) * k * (fx.quality ? 1 : .5)); for (let i = 0; i < N; i++) { const v = V(rr(-1, 1), rr(-.7, 1), rr(-1, 1)).normalize().addScaledVector(n, .5).multiplyScalar(rr(1.5, k > 2 ? 9 : 4)); fx.spark(p, v, rr(.12, .34), rr(.006, .013), k > 2 ? [4.5, 2.6, 1] : [2.2, 1.7, 1.1], 10, 2.6); } if (k > 2) fx.flash(p, new THREE.Color(1, .8, .55), 9, 5, .12); fx.smoke.add({ p: p.clone(), v: n.clone().multiplyScalar(.9).setY(.4), t: 0, life: .5, s0: .08, s1: .55 * k, a: .34, c: new THREE.Color(.5, .52, .56), rot: rr(0, 6), drag: 3, rise: .3 }); }, hit: () => { G.stats.hits++; G.lastHit = G.t; },
    sound: (k, p) => { if (k === 'swing') audio.throw?.(); else if (k === 'tell') { audio.step('metal', .8); if (duel.phase) audio.whiz?.(p); } else if (k === 'guard') audio.hit(p, 'armor'); else if (k === 'parry') { audio.impact?.(p, 'metal'); audio.hitmark?.('kill'); } else { audio.hit(p, 'body'); audio.impact?.(p, 'metal'); if (k !== 'hit') audio.land?.(.9); if (k === 'fall') audio.bodyFall?.(p); } },
    breakAt: (i) => { if (i === 1) { later(1.3, () => { knife.visible = true; audio.swap(); }); } else { say('mid'); knife.visible = true; } }, won: () => { knife.visible = false; later(1.7, toRun); }, parry: () => hud.marker('head'),
  }, box);
  const tail = () => lerp(10, 2.5, clamp(him.le * 2.2, 0, 1));   // 彎腰時圍巾貼著背
  function toDuel() { to('duel'); C.checkpoint = 'duel'; C.seat = true; C.armed = false; S.clock = 0; for (const e of G.enemies) e.dispose(); G.enemies.length = 0; crowd('late'); you.root.visible = true; dog.show(true); dog.arm(false); knife.visible = false; player.reset(V(1.2, DECK, 279.5), Math.PI); duel.reset(); duel.place(V(1.2, DECK, 279.5), V(-.4, DECK, 274.5)); deton.position.set(-3.6, DECK, 271); deton.visible = true; duel.rest = 2.4; say('last'); hud.note('左鍵出拳　右鍵格擋', '#ffd9a0'); player.setRecovery({ healthFloor: 100, healthRate: 3 }); }
  function fight(dt, ctl) {
    const K = G.input.keys, b = window.__duel, c = b || { mx: ctl.mx, my: ctl.my, hit: G.input.pressed('M0') || G.input.pressed('Tfire'), block: K.has('M2') || K.has('Tmsl') }; if (player.dead) { c.hit = c.block = false; c.mx = c.my = 0; me.kneelT = 1; duel.over = true; } duel.update(dt, c); S.duelK = clamp(duel.hp / DUEL.hp, 0, 1); player.pos.copy(me.pos); player.yaw = me.yaw; player.pitch = 0; G.playerEye.copy(me.at(0, 1.6, 0)); player.hurtT += dt; if (player.hurtT > 4 && !player.dead) player.hp = Math.min(100, player.hp + 5 * dt); dog.drape(dt, tail()); G.objText = '擋住黑犬';
  }
  function toRun() { if (player.dead) return; to('run'); C.checkpoint = 'run'; C.seat = false; C.armed = false; you.root.visible = false; player.reset(V(me.pos.x, DECK, me.pos.z), Math.PI); player.setRecovery({ healthFloor: 100, healthRate: 12 }); player.frozen = false; crowd('stuck'); him.kneelT = 1; }
  // ---- 他按了
  function blast() {
    to('cut'); C.film = true; C.seat = true; player.frozen = true; him.reset(); him.pos.set(-1.4, DECK, 256.6); him.yaw = Math.PI; me.reset(); me.pos.set(.35, DECK, 209.5); me.yaw = 0; you.root.visible = true; crowd('stuck'); men.forEach((m, i) => { if (i < 9) { m.z = 206.6 + (i * 7 % 5) * .85; m.d = (i % 2 ? 1 : -1) * (1.5 + (i * 3 % 4) * .62); m.low = i % 3 ? .9 : .3; } }); deton.visible = false; say('press'); C.checkpoint = 'run';
    later(2.6, () => { S.slowT = 2.2; S.slow = .45; Y.blow((p) => { fx.explode(p.clone().add(V(rr(-3, 3), 1, 0)), 9); fx.explode(p.clone().add(V(rr(-6, 6), -7, 0)), 8); fx.flash(p, new THREE.Color(1, .55, .2), 900, 120, .6); audio.explosion(p, 2); audio.collapse?.(p, 1.6, 3); G.shake(.5); for (let i = 0; i < 20; i++) { const a = rr(0, 6.28); fx.smoke.add({ p: p.clone().add(V(rr(-6, 6), rr(-7, 0), rr(-5, 5))), v: V(Math.cos(a) * 5, rr(-1, 5), Math.sin(a) * 5), t: 0, life: rr(2.5, 5), s0: 2, s1: rr(6, 11), a: .5, c: new THREE.Color(.34, .34, .35).multiplyScalar(rr(.5, 1)), rot: a, drag: 1, rise: .4 }); } }); });
  }
  function cut(dt) {
    if (S.t > 11.4) { him.yaw = damp(him.yaw, 0, 2.2, dt); him.update(dt, S.t > 12.6 ? V(0, 0, 1.25) : null); } else him.update(dt); him.guardT = 0; for (const f of [him, me]) { f.L.lerp(_a.set(.27, .84, .10), 1 - Math.exp(-dt * 6)); f.R.lerp(_a.set(-.27, .84, .10), 1 - Math.exp(-dt * 6)); } me.update(dt); dog.drape(dt, 16); G.playerEye.copy(me.at(0, 1.6, 0)); if (S.t > 9.6) say('gone'); if (S.t > 16.4 && !S.fin) { S.fin = true; end(); setTimeout(() => (S.fin = false), 3000); }
  }
  // ---- 站著不打的時候手放下來
  const calmArms = Fighter.prototype.update; for (const f of [him, me]) f.update = function (dt, mv) { if (S.at !== 'cut') return calmArms.call(this, dt, mv); const L = this.L, R = this.R; calmArms.call(this, dt, mv); L.set(.27, .84, .10); R.set(-.27, .84, .10); };

  const C = {
    stage, memory: { tint: [.84, .97, 1.16], fade: .30 }, cast: [], armed: false, seat: false, film: false, checkpoint: 'start', get timeScale() { return S.slowT > 0 ? S.slow : 1; }, state: S, bridge: Y, duel, dog, men, order: ORDER,
    enter(at) {
      const n = Math.max(0, ORDER.indexOf(at || 'start')), k = ORDER[n]; S.queue.length = 0; S.slowT = 0; S.move = S.zip = null; S.hold = 0; S.shell = 1.5; S.clock = 0; S.duelK = 1; C.film = false; C.seat = false; C.armed = false; C.checkpoint = k; if (!n) S.said.clear(); player.frozen = false; player.vault = null; player.setRecovery({ healthFloor: 100, healthRate: 12 }); G.mate = null; Y.reset(); you.root.visible = false; knife.visible = false; me.reset(); him.reset(); ctx.fade(0); deton.visible = false; for (const z of Y.zips) z.t.position.copy(cable(z, 0)); dog.show(false); Y.bombs.forEach((b, i) => { b.done = i < [0, 0, 2, 3, 4, 4][n]; }); S.wave = [0, 0, 3, 5, 7, 7][n]; crowd('flow'); player.pos.set(0, DECK, 0);
      if (k === 'start') { to('start'); player.reset(V(1.2, DECK, 1.5), 0); dog.show(true); dog.arm(false); dog.place(V(-.6, DECK, 8.5), Math.PI); later(1.0, () => say('order')); later(4.4, () => say('above')); }
      else if (k === 'duel') toDuel(); else if (k === 'run') { player.reset(V(1, DECK, 276), Math.PI); me.pos.set(1, DECK, 276); him.pos.set(-.6, DECK, 272); him.yaw = 0; him.kneel = 1; dog.show(true); dog.arm(false); toRun(); }
      else { to('under'); C.armed = true; S.clock = { under: CLOCK.start, zip: CLOCK.zip, far: CLOCK.far }[k]; player.reset(V(k === 'under' ? LANE0 : 0, WALK, k === 'under' ? 15 : k === 'zip' ? 87 : 199.5), 0); }
    },
    leave() { C.film = false; dog.show(false); you.root.visible = false; troop.root.visible = false; },
    update(dt, ctl) {
      S.t += dt; if (S.slowT > 0) S.slowT -= dt / (S.slow || 1); for (let i = S.queue.length - 1; i >= 0; i--) if ((S.queue[i].t -= dt) <= 0) S.queue.splice(i, 1)[0].go(); G.unarmed = C.armed ? 0 : 1; G.noRadar = true; G.objText = ''; const P = player.pos;
      if (S.move) climbing(dt); else if (S.zip) riding(dt, ctl);
      if (S.at === 'start') { G.objText = '到橋底拆炸彈'; dog.s.vel.set(0, 0, 0); dog.s.mode = 'patrol'; dog.s.crouchT = 0; dog.s.yaw = dog.s.aimYaw = Math.atan2(P.x - dog.s.pos.x, P.z - dog.s.pos.z); dog.s.update(dt); dog.drape(dt, 12); if (!S.move && Math.hypot(P.x - HATCH.x, P.z - HATCH.z) < 1.9) { hud.prompt = '按 E　爬下去'; if (press()) climb(false, () => { to('under'); C.armed = true; C.checkpoint = 'under'; S.clock = CLOCK.start; dog.show(false); }); } }
      else if (S.at === 'under') {
        if (!player.dead && done() < 4) { S.clock -= dt; if (S.clock <= 0) { S.clock = 0; fx.explode(G.playerEye.clone().add(V(0, 1, 3)), 5); audio.explosion(P, 2); G.shake(1); player.armor = 0; G.hurt(999, V(P.x, P.y, P.z + 3)); } } const n = Math.ceil(S.clock); G.objText = done() < 4 ? `拆掉炸彈 ${done()} / 4　${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : '回到橋面'; if (!S.zip) wavesFor(Math.min(P.z, S.wave === 3 ? 90 : S.wave === 5 ? 202 : 999)); defuse(dt);
        if (!S.zip && !S.move) { Y.zips.forEach((z, i) => { if (Math.abs(P.z - z.z0) < 2.3 && Math.abs(P.x) < 1.7) { const left = Y.bombs.slice(0, i ? 3 : 2).some((b) => !b.done); hud.prompt = left ? '還有炸彈沒拆' : '按 E　滑過去'; if (!left && press()) ride(i); } }); if (done() === 4 && Math.hypot(P.x - UP.x, P.z - UP.z) < 1.9) { hud.prompt = '按 E　爬上去'; if (press()) climb(true, toDuel); } } if (P.y < WALK - 4 && !S.zip && !player.dead) { player.armor = 0; G.hurt(999, P); }
      } else if (S.at === 'duel') fight(dt, ctl);
      else if (S.at === 'run') { G.objText = '去接弟兄'; him.update(dt); dog.drape(dt, tail()); if (!player.dead && (P.z < RUN.to + 6 || S.t > 13 && P.z < 246 || S.t > 20)) blast(); }
      else if (S.at === 'cut') cut(dt);
      runMen(dt); shells(dt); fires(dt); Y.tick(dt, G.t, C.film ? ctx.camera.position : G.playerEye, S.zip ? _b.set(0, 0, S.zip.v) : player.vel);
    },
    camera(cam, dt) {
      if (S.at === 'duel') return duel.camera(cam, dt); if (S.at !== 'cut') { if (S.zip) { cam.rotation.z += Math.sin(G.t * 2.1) * .03; cam.fov += 5; } return; } const t = S.t; cam.up.copy(UP3);
      if (t < 2.6) { const k = ease(t / 2.6); cam.position.copy(him.at(.75 - k * .15, 1.62, 1.35 - k * .2)); cam.lookAt(him.at(0, 1.5, 0, _a)); cam.fov = 40; }
      else if (t < 7.4) { const k = (t - 2.6) / 4.8; cam.position.set(56 - k * 5, DECK + 5 + k * 4, 188 + k * 5); cam.lookAt(0, DECK - 8 - k * 15, 233); cam.fov = 54; }
      else if (t < 11.6) { const k = (t - 7.4) / 4.2; cam.position.set(-.75, DECK + 1.95 + k * .1, 203.4 + k * .9); cam.lookAt(-.5, DECK + 1.15, 256); cam.fov = 30; }
      else { const k = (t - 11.6) / 5; cam.position.set(-3.2 + k * .3, DECK + 1.40, 253.6 + k * 2.2); cam.lookAt(him.pos.x * .9, DECK + 1.5, him.pos.z + .6); cam.fov = 40; }
    },
    title(cam, t, dt) { Y.tick(dt, t, cam.position, V()); const k = t * .03; cam.fov = 46; cam.position.set(74 + Math.sin(k) * 3, DECK + 15 + Math.sin(k * .7) * 1.5, 40); cam.lookAt(-8, DECK - 20, 168); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); troop.root.visible = true; if (S.crowd !== 'flow') crowd('flow'); C.film = true; runMen(dt); C.film = false; },
    hud(h) { if (C.film || S.at !== 'duel') return; const x = h.x, W = innerWidth / 2, k = clamp(duel.hp / DUEL.hp, 0, 1), w = Math.min(320, innerWidth * .4); x.save(); x.setTransform(h.d, 0, 0, h.d, 0, 0); x.fillStyle = 'rgba(8,10,14,.55)'; x.fillRect(W - w / 2 - 2, 34, w + 4, 9); x.fillStyle = '#c8202a'; x.fillRect(W - w / 2, 36, w * k, 5); x.fillStyle = 'rgba(8,10,14,.9)'; for (const b of DUEL.breaks) x.fillRect(W - w / 2 + w * b / DUEL.hp - 1, 36, 2, 5); x.restore(); },
    pins() { if (S.move || S.zip) return []; if (S.at === 'start') return [{ p: V(HATCH.x, DECK, HATCH.z), h: 1.3 }]; if (S.at !== 'under') return []; const b = Y.bombs.find((q) => !q.done); if (!b) return [{ p: V(UP.x, WALK, UP.z), h: 1.6 }]; const z = Y.zips.find((q) => player.pos.z < q.z0 + 2 && b.p.z > q.z1); return z ? [{ p: V(0, WALK, z.z0), h: 2.7 }] : [{ p: b.p.clone(), h: .8 }]; },
    armor: () => S.at === 'duel' ? 1 : .7, music: () => S.at === 'cut' || S.at === 'run' ? 'eLoss' : S.at === 'duel' ? 'eDuel' : 'eBomb', intensity: () => S.at === 'start' ? .3 : S.at === 'duel' ? [.6, .85, 1][duel.phase] : S.zip || G.enemies.some((e) => !e.dead) ? 1 : S.clock < 40 ? .9 : .6, ground: (p) => p.y < DECK - 1 ? 'metal' : 'concrete',
  };
  Y.reset(); crowd('flow'); dog.show(false); lerp(0, 1, 0); return C;
}
const LANE0 = HATCH.x;
