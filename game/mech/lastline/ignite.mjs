// 第三章「撞牆」：接上電源後守住蒼焰，等它開機。開到四成按 E，它會舉槍掃你瞄的地方；敵機來了也要靠它打；開滿時大門砸下來，上機撞出去。
// 這裡管：開機進度、一波波敵人、屋頂垂降、蒼焰掃射、門口的敵機、鐵捲門。場景在 ignite-yard.mjs，門在 shutter.mjs。
import * as THREE from 'three';
import { createShutter } from './shutter.mjs';
import { POWER, ROPES } from './ignite-yard.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a);
const _a = V(), _b = V(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const BOOT = { time: 84, gun: .34, big: .62, hold: .9, save: .5, sweep: 1.9, rest: 9, r: 2.7, dmg: 95, cap: 11 };   // 開機秒數；幾成能叫它開火；敵機幾成出現；敵機還在時最多開到幾成；掃射秒數、冷卻、範圍
export const GIANT = { hp: 1, sweep: .34, bullet: .0011, x: 40, from: 4, stop: 37, speed: 7.2, charge: 1.25, shots: 7, gap: .15, rest: 2.4, dmg: 9 };
// 到幾成就來哪些人；s＝南門兩側衝進來，r＝從屋頂垂降，d＝無人機
export const WAVES = [
  [.02, 's', ['trooper', 'trooper', 'trooper']], [.13, 'r', ['trooper', 'trooper', 'trooper']], [.22, 's', ['shield', 'trooper', 'officer']],
  [BOOT.gun, 's', ['trooper', 'trooper', 'trooper', 'trooper', 'trooper', 'officer', 'trooper']], [.47, 'r', ['trooper', 'officer', 'trooper', 'trooper']], [.54, 'd', ['drone', 'drone', 'drone']],
  [.72, 'r', ['trooper', 'trooper']], [.80, 's', ['heavy', 'trooper', 'trooper', 'shield', 'trooper', 'trooper']], [.93, 'r', ['trooper', 'trooper']],
];
const SOUTH = [[26, 47.6], [54, 47.6], [23.6, 46], [56.4, 46], [25, 44], [55, 44], [28, 49.6]], ROOF = 22.6;
// 開機進度往前走多少：人離開修船棚就停住，敵機還站著就卡在九成
export function bootStep(p, dt, near, giant) { return near ? Math.min(giant ? BOOT.hold : 1, p + dt / BOOT.time) : p; }

export function createIgnite(scene, solid, normalMap) {
  const gate = createShutter(scene, solid, normalMap), rope = new THREE.CylinderGeometry(.022, .022, 1, 5).translate(0, -.5, 0), ropeM = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: .9 }), lines = [];
  let G = null, art = null, on = false, t = 0, wave = 0, sweep = null, cd = 0, giant = null, tip = false, aim = V(), look = 0, saved = false, waited = 0, over = 0, was = -1, legs = 0;
  const st = () => G.journeyState, still = { vel: V(), grounded: true, boost: 0, torsoYaw: Math.PI, pitch: .05, thrust: 0, aim: null, lean: 0 };
  const inside = (p) => p.x > 9 && p.x < 71 && p.z > 47 && p.z < 113;
  const alive = () => G.enemies.reduce((n, e) => n + (!e.dead && inside(e.pos) ? 1 : 0), 0);

  // ---- 敵人進場
  function foe(type, x, z, y = 0, more = {}) { return G.spawnFoe({ type, x, z, y, yaw: Math.atan2(POWER.x - x, POWER.z - z), alert: true, lastSeen: V(POWER.x, 0, POWER.z + 3), ...more }); }
  function arrive([, how, list]) {
    let n = alive(); const far = ROPES.map((p, i) => [i, Math.hypot(p[0] - G.player.pos.x, p[1] - G.player.pos.z)]).filter((q) => q[1] > 7).sort((a, b) => a[1] - b[1]);
    list.forEach((type, i) => {
      if (n++ >= BOOT.cap) return;
      if (how === 'd') { foe('drone', [33, 40, 47][i % 3], 45, 7 + i); return; }
      if (how === 's') { const [x, z] = SOUTH[i % SOUTH.length]; foe(type, x, z); return; }
      const [x, z] = ROPES[far[i % far.length][0]], e = foe(type, x, z, 0), line = new THREE.Mesh(rope, ropeM); line.position.set(x, ROOF, z); line.scale.y = .1; scene.add(line);
      e.held = true; e.pos.y = ROOF - 1.4; lines.push({ e, line, x, z, y: ROOF - 1.4 + i * .9, t: -i * .32, len: 0 });
    });
    if (how === 's') G.audio.radio?.('in');
  }
  // 繩子先甩下來，人再滑下來；半路打死就直接掉下去
  function slide(dt) {
    for (let i = lines.length - 1; i >= 0; i--) {
      const L = lines[i], e = L.e; L.t += dt; L.len = Math.min(ROOF - .2, L.len + 34 * dt); L.line.scale.y = Math.max(.1, L.len);
      if (!L.off) { const v = clamp((L.t - .3) * 14, 0, 11.5); L.y = Math.max(0, L.y - v * dt * (L.t > 0 ? 1 : 0)); if (!e.dead) { e.pos.set(L.x, L.y, L.z); e.s.vel.set(0, -v, 0); e.s.mode = 'aim'; e.s.crouchT = .3; } if (e.dead || L.y <= 0) { L.off = L.t; if (!e.dead) { e.held = false; e.pos.y = 0; e.s.vel.set(0, 0, 0); e.s.crouchT = 0; G.audio.trooperStep?.(e.pos); G.fx.puff(e.pos.clone(), [.42, .40, .37], 1); } } }
      else if (L.t - L.off > 1.6) { L.line.position.y -= 26 * dt; if (L.t - L.off > 2.6) { scene.remove(L.line); lines.splice(i, 1); } }
    }
  }

  // ---- 蒼焰掃射：舉槍跟著玩家瞄的地方
  const ready = () => on && st().power && st().boot >= BOOT.gun && !st().booted && cd <= 0 && !sweep && !G.player.dead && !G.scout?.active;
  function target(out) {
    const o = G.playerEye, d = G.aimDir, h = solid.ray(o, d, 130), far = h ? h.t : 130, g = giant && giant.hp > 0 ? hitTest(o, d, far) : null; let best = g ? g.t : far;
    if (!g) for (const e of G.enemies) { if (e.dead) continue; const c = _a.copy(e.pos).setY(e.pos.y + (e.s ? 1 : 0)).sub(o), k = c.dot(d); if (k > 2 && k < best + 3 && c.addScaledVector(d, -k).length() < 1.6 + k * .03) { best = k; } }
    out.copy(o).addScaledVector(d, best); if (out.y < .1) out.y = .1; return out;
  }
  function begin() { sweep = { t: 0, shot: 0, n: 0 }; target(aim); G.audio.azureUp?.(G.hero.root.position); G.shake(.12); }
  function fire(dt) {
    const s = sweep; s.t += dt; target(_b); aim.lerp(_b, 1 - Math.exp(-7 * dt)); if (s.t < .55) return;
    if (s.t > .55 + BOOT.sweep) { sweep = null; cd = BOOT.rest; return; }
    s.shot -= dt; while (s.shot <= 0) {
      s.shot += .066; const m = G.hero.muzzle.getWorldPosition(V()), q = aim.clone().add(V(rr(-.7, .7), rr(-.25, .4), rr(-.7, .7))), d = q.clone().sub(m), L = d.length(); d.divideScalar(L);
      tracers.push({ p: m.clone(), dir: d, left: L, speed: 210, len: 5.5, w: .11, c: s.n % 2 ? [1.2, 4.6, 7] : [5.6, 5, 4] }); G.fx.muzzle(m, d, [5, 3.4, 1.4], true); G.fx.flash(m, new THREE.Color(1, .72, .4), 240, 30, .07);
      if (s.n % 2 === 0) G.audio.azureShot?.(m); if (giant?.hp > 0 && _a.copy(q).setY(0).distanceTo(giant.pos) < 6) { wound(GIANT.sweep / (BOOT.sweep / .066), q, d); } else { G.fx.impact(q, V(0, 1, 0), 'concrete', [4.4, 2.6, 1], 2.2); if (s.n % 3 === 0) { G.fx.explode(q.clone().setY(Math.max(.2, q.y)), .62); G.audio.explosion(q, .32); } }
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.pos.x - q.x, e.pos.z - q.z) < BOOT.r && Math.abs(e.pos.y + 1 - q.y) < 4) { const n = _a.subVectors(e.pos, q).setY(0); if (n.lengthSq() < .01) n.set(0, 0, -1); const k = n.normalize().clone().setY(.35); if (e.shield) e.shieldHit(400, k, q); if (e.damage(BOOT.dmg, k, 'blast', q.clone())) { s.kill = (s.kill || 0) + 1; G.lastHit = G.t; G.stats.kills++; G.audio.hitmark('kill'); G.hud.marker?.('kill'); } }
      const near = q.distanceTo(G.player.pos); G.shake(near < 18 ? .1 : .05); s.n++;
    }
  }
  const tracers = [];
  function fly(dt) { for (let i = tracers.length - 1; i >= 0; i--) { const b = tracers[i], k = b.speed * dt; b.p.addScaledVector(b.dir, k); b.left -= k; if (b.left < b.len * .5) { tracers.splice(i, 1); continue; } G.fx.bolts.push(b); } }

  // ---- 門口的敵機：從船塢外走過來，站在門口往裡面打
  function hitTest(o, d, far) {   // 子彈打不打得到它（直立的圓柱）
    if (!giant || giant.hp <= 0) return null; const p = giant.pos, dx = p.x - o.x, dz = p.z - o.z, a = d.x * d.x + d.z * d.z, r = 3; if (a < 1e-5) return null;
    const k = (dx * d.x + dz * d.z) / a, q = r * r - ((dx - d.x * k) ** 2 + (dz - d.z * k) ** 2); if (q < 0) return null; const at = k - Math.sqrt(q / a), y = o.y + d.y * at; return at > 0 && at < far && y > 0 && y < 17 ? { t: at } : null;
  }
  function wound(k, at, dir) {
    if (giant.hp <= 0) return; giant.hp -= k; giant.flinch = .3; G.fx.impact(at, dir.clone().negate(), 'metal', [5, 2.4, .8], 2.4);
    if (Math.random() < .3) G.fx.explode(at.clone().add(V(rr(-1.5, 1.5), rr(-2, 3), 0)), .8); G.lastHit = G.t; G.hud.marker?.('armor');
    if (giant.hp <= 0) { giant.t = 0; giant.boom = 0; cd = Math.min(cd, 3); G.audio.explosion(giant.pos, 1.3); G.shake(1); G.hud.note('敵機擊破', '#7ff3ff'); G.audio.hitmark('kill'); }
  }
  const shot = (h, end, d, dmg) => { wound(GIANT.bullet * dmg / 40, end, d); return false; };
  function stalk(dt) {
    const H = G.hound, g = giant, eye = G.playerEye; g.t += dt; g.flinch = Math.max(0, (g.flinch || 0) - dt);
    if (g.hp <= 0) {   // 跪倒、連爆、冒煙；不飛碎片
      const k = clamp(g.t / 1.7, 0, 1); H.animate(dt, { vel: V(), grounded: true, boost: 0, torsoYaw: g.yaw, pitch: .5 * k, thrust: 0, aim: null, lean: 0, collapse: k });
      if (g.boom < 6 && g.t > g.boom * .34) { g.boom++; const p = V(g.pos.x + rr(-3, 3), rr(4, 13) * (1 - k * .4), g.pos.z + rr(0, 2.6)); G.fx.explode(p, rr(1.6, 2.8)); G.audio.explosion(p, .8); G.shake(.3); }
      if ((g.smoke = (g.smoke || 0) - dt) < 0) { g.smoke = .12; G.fx.smoke.add({ p: V(g.pos.x + rr(-2, 2), 6, g.pos.z), v: V(rr(-.5, .5), rr(2.4, 4), rr(-.4, .4)), t: 0, life: rr(2.4, 4), s0: 1, s1: rr(3, 4.6), a: .6, c: new THREE.Color(.07, .065, .06), rot: rr(0, 6), drag: .5 }); } return;
    }
    const walk = g.pos.z < GIANT.stop, v = V(0, 0, walk ? GIANT.speed : 0); g.pos.z = Math.min(GIANT.stop, g.pos.z + v.z * dt); H.root.position.copy(g.pos);
    g.yaw += clamp(wrap(Math.atan2(eye.x - g.pos.x, eye.z - g.pos.z) - g.yaw), -1.3 * dt, 1.3 * dt);
    H.animate(dt, { vel: v, grounded: true, boost: 0, torsoYaw: g.yaw, pitch: -.2, thrust: 0, aim: walk ? null : g.at, lookAt: eye, lean: 0, stagger: g.flinch });
    if (H.footfall) { const f = H.bones[H.footfall > 0 ? 'ankleR' : 'ankleL'].getWorldPosition(V()); f.y = 0; G.audio.enemyStep?.(f, 1.4); G.shake(clamp(1 - f.distanceTo(G.player.pos) / 80, .05, 1) * .6); G.fx.puff(f, [.4, .38, .35], 3); }
    if (walk || G.player.dead) return;
    g.clock += dt; const c = g.clock, m = H.muzzle.getWorldPosition(V()); if (c < GIANT.charge * .8) g.at.lerp(_a.copy(eye).setY(eye.y - .5), 1 - Math.exp(-6 * dt));
    if (c < GIANT.charge) { G.fx.flare(m, new THREE.Color(5, .7, .25), .5 + c * 1.1, .05); if (!g.warn) { g.warn = true; G.audio.sniperGlint?.(m); } return; }
    if (g.n < GIANT.shots) { if ((g.gap -= dt) <= 0) { g.gap = GIANT.gap; g.n++; const d = g.at.clone().add(V(rr(-1.1, 1.1), rr(-.4, .7), rr(-.6, .6))).sub(m).normalize(); G.bolt(m, d, 92, GIANT.dmg * (G.diff?.dmg ?? 1), { type: 'sniper' }); G.fx.muzzle(m, d, [5.4, 1.8, .5], true); G.fx.flash(m, new THREE.Color(1, .5, .25), 160, 24, .07); G.audio.cannon?.(m); } return; }
    if (c > GIANT.charge + GIANT.shots * GIANT.gap + GIANT.rest) { g.clock = 0; g.n = 0; g.gap = 0; g.warn = false; }
  }
  function summon() { giant = { hp: GIANT.hp, pos: V(GIANT.x, 0, GIANT.from), yaw: 0, t: 0, clock: 0, n: 0, gap: 0, at: V(40, 1, 80) }; const H = G.hound; H.root.position.copy(giant.pos); H.legYaw = 0; H.root.visible = true; G.hud.say('黑犬', '大的來了。叫你那台打它。', 2.2, true); }

  // ---- 開機完成：全身亮起來，震倒場內的人，鐵捲門砸下來
  function finish() {
    const s = st(); s.booted = true; s.boot = 1; over = 0; const P = G.hero.root.position; G.audio.mechBoot(P); G.audio.coldBurst?.(P, 2); G.shake(1); G.fx.flash(V(40, 11, 96), new THREE.Color(.45, .85, 1), 420, 60, .5);
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, v = rr(12, 20); G.fx.smoke.add({ p: V(P.x + Math.cos(a) * 3, .4, P.z + Math.sin(a) * 3), v: V(Math.cos(a) * v, rr(.2, 1.6), Math.sin(a) * v), t: 0, life: rr(1, 1.9), s0: .8, s1: rr(2.4, 4), a: .42, c: new THREE.Color(.46, .48, .5), rot: a, drag: 1.7 }); }
    for (const e of G.enemies) if (!e.dead && e.pos.distanceTo(P) < 48) { const d = _a.subVectors(e.pos, P).setY(0).normalize().clone(); d.y = .5; e.damage(9999, d, 'blast', P.clone()); }
    G.saveJourney();
  }
  function close() { G.hud.say('獵犬港區分隊', '封門！別讓它出去！', 1.8, true); G.audio.alarm(true); gate.slam(() => { G.shake(1.3); G.audio.slam?.(V(40, 2, 52)); for (let i = 0; i < 26; i++) G.fx.puff(V(rr(30, 50), .2, 53 + rr(0, 1.4)), [.42, .39, .35], 3); G.hud.say('黑犬', '上去。下面我擋。', 1.8, true); }); }

  function power(k) {   // 眼睛和全身的光隨進度亮起來
    const s = st(), full = !!s.booted, eye = !!s.power && (s.boot || 0) >= BOOT.gun; for (const o of G.hero.glows || []) o.visible = full || eye && (o === G.hero.eye || o.parent === G.hero.bones?.head); if (art) { art.run.k.value = k; }
  }
  function reset(g, n, done) {
    G = g; on = n === 3; for (const L of lines.splice(0)) scene.remove(L.line); tracers.length = 0; sweep = giant = null; cd = 0; over = 0; was = -1; tip = false; waited = 0;
    if (!on) { gate.hide(); for (const o of G.hero.glows || []) o.visible = true; return; }
    const s = st(); if (!done.has('F2')) { delete s.power; delete s.boot; } else s.power = true; if (!done.has('G1')) { delete s.booted; if (s.boot > BOOT.save) s.boot = BOOT.save; } else { s.booted = true; s.boot = 1; }
    saved = (s.boot || 0) >= BOOT.save; wave = WAVES.findIndex(([p]) => p >= (s.boot || 0)); if (wave < 0) wave = WAVES.length; gate.set(!!s.booted); if (G.hound) G.hound.root.visible = false; power(s.power ? 1 : 0); legs = 0;
  }
  function update(dt, input) {
    if (!on || !G) return; t += dt; const s = st(), P = G.player; gate.update(dt); if (art) art.run.t.value = (art.run.t.value + dt * (1 + (s.boot || 0) * 2.2)) % 1000;
    if (lines.length) slide(dt); if (giant) stalk(dt); 
    if (sweep || look > .001) {   // 蒼焰的上半身：開火時舉槍轉向，停火後放回去
      const H = G.hero, a = !!sweep; look = a ? 1 : Math.max(0, look - dt / 1.3); const p = H.root.position, yaw = Math.PI + clamp(wrap(Math.atan2(aim.x - p.x, aim.z - p.z) - Math.PI), -2.2, 2.2) * (a ? 1 : look);
      H.animate(dt, { ...still, torsoYaw: yaw, pitch: a ? -.1 : .05, aim: a ? aim : null });
    } else if (legs < 24 && G.hero.animate) { legs++; G.hero.animate(1 / 60, still); }
    const lv = Math.floor((s.boot || 0) * 20) + (s.booted ? 100 : 0) + (s.power ? 1000 : 0); if (lv !== was) { was = lv; power(s.power ? .35 + .65 * (s.boot || 0) : 0); }
    if (sweep) fire(dt); else cd = Math.max(0, cd - dt); if (P.dead || !s.power) return;
    if (!s.booted) {
      const near = inside(P.pos), before = s.boot || 0; s.boot = bootStep(before, dt, near, !!giant && giant.hp > 0);
      while (wave < WAVES.length && s.boot >= WAVES[wave][0]) arrive(WAVES[wave++]);
      if (s.boot >= BOOT.big && !giant) summon();
      if (!saved && s.boot >= BOOT.save && !sweep && alive() < 7) { saved = true; G.saveJourney(); G.hud.note('已存檔', '#9fe8ff'); }
      if (s.boot >= 1) finish();
    } else { const o = over; over += dt; if (gate.state === 'open' && over > 1.5 && P.pos.z > 55.5) close();   // 人還在門外就先不關
      if (over > 6 && o <= 6 && !G.scout?.active) arrive([0, 'r', ['trooper', 'trooper', 'trooper', 'trooper']]); }
    if (ready()) { if (!tip) { tip = true; G.hud.note(G.touch?.on ? '點互動　蒼焰開火' : '按 E　蒼焰開火', '#7ff3ff'); G.audio.radio?.('in'); } if (!G.hud.prompt && (input?.pressed?.('KeyE') || input?.pressed?.('Tlock'))) begin(); }
  }
  // 任務列上的那行字
  function status() { const s = st(), p = Math.floor((s.boot || 0) * 100); if (!inside(G.player.pos)) return '回到蒼焰旁邊'; if (giant?.hp > 0) return `敵機 ${Math.ceil(giant.hp * 100)}%　` + (cd > 0 ? `開火 ${Math.ceil(cd)} 秒後` : '按 E 開火'); return `開機 ${p}%` + (s.boot < BOOT.gun ? '' : cd > 0 ? `　開火 ${Math.ceil(cd)} 秒後` : sweep ? '　開火中' : '　按 E 開火'); }
  function act(event) { if (!on || event !== 'power') return; const s = st(); s.power = true; s.boot = 0; wave = 0; G.audio.mechBoot(V(POWER.x, 1, POWER.z)); G.shake(.3); G.fx.flash(V(POWER.x, 1.5, POWER.z + 1.6), new THREE.Color(.4, .85, 1), 60, 10, .4); for (let i = 0; i < 24; i++) G.fx.spark(V(POWER.x + rr(-.5, .5), 1.4, POWER.z + 1.3), V(rr(-2, 2), rr(.5, 4), rr(.6, 3)), rr(.3, .8), .02, [1.4, 3.6, 5], 9.8, 1); }
  return {
    reset, update, fly, act, status, gate, attach(a) { art = a; }, hitTest, shot, hide() { on = false; for (const L of lines.splice(0)) scene.remove(L.line); tracers.length = 0; if (giant && G) G.hound.root.visible = false; giant = sweep = null; for (const o of G?.hero.glows || []) o.visible = true; },
    get on() { return on; }, get full() { return on && !!st().booted && gate.state === 'shut'; }, get powered() { return !!st().power; }, get giant() { return giant; }, get sweeping() { return !!sweep; }, get cooldown() { return cd; }, get ready() { return ready(); }, get big() { return giant && giant.hp > 0 ? this : null; },
  };
}
