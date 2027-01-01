// 第三章的獨眼：站在急診街上，彎下來從二樓的窗戶往裡照；最後在後院一拳打穿病房的牆。
//   眼睛的光照到人就變紅，收窄之後開砲。離開光、躲到架子後面就沒事。
import * as THREE from 'three';
import { reach } from './one-eye.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a);
export const STREET = { z: -3.2, look: 6.25, x0: -57, x1: -45.5 }, YARD = V(-28.4, 0, 25), LOCK = 1.35;
const _a = V(), _b = V();
// 玩家在窗邊那條走道裡
export const atWindows = (p) => p.y > 3.6 && p.z < 15.8 && p.z > 6 && p.x < -43.9 && p.x > -57.1;

export function createWatch(light) {
  let live = false, mode = 'off', G = null, t = 0, clock = 0, cool = 0, heat = 0, power = 0, kneel = 0, armK = 0, seen = 0, leap = null, wait = 0, punch = null, came = false, sink = 0;
  const vel = V(), look = V(), aim = V(), eye = V(), last = V(), goal = V(), fist = V(), H = () => G.hound, base = () => H().root.position;
  function off() { if (mode === 'off') return; mode = 'off'; light.off(); if (G?.hound) { G.hound.root.visible = false; if (G.hound.eye) G.hound.eye.visible = true; } }
  function reset(g, chapter, done) { off(); G = g; live = chapter === 3 && !!g?.hound; came = done.has('I0'); sink = t = clock = cool = heat = power = kneel = armK = seen = wait = 0; leap = punch = null; }
  function drop(x, z) { mode = 'watch'; leap = { a: V(x, 36, z), b: V(x, 0, z), t: 0, d: .8 }; H().root.visible = true; vel.setScalar(0); cool = 2; }
  function land() {
    const p = base(); leap = null; H().impact(1.2); G.audio.explosion(p, .8); G.audio.enemyStep(p, 1.8); G.shake(clamp(1.5 - p.distanceTo(G.player.pos) / 40, .3, 1.2));
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; G.fx.puff(V(p.x + Math.cos(a) * 2.6, .4, p.z + Math.sin(a) * 2.6), [.5, .46, .4], 3.2); }
    if (p.z < 5) shatter(p.x, 9);
  }
  function shatter(x, r) {
    for (const o of G.destruct.surfaces) { if (!o.alive || o.surface.kind !== 'glass') continue; const b = o.surface.bounds; if (b.y0 < 5 || b.y1 > 7.2 || b.z0 < 5.9 || b.z1 > 6.4 || Math.abs((b.x0 + b.x1) / 2 - x) > r) continue; G.destruct.hit(o, 100, o.pos.clone(), V(0, 0, 1)); }
  }
  // 從後院把牆打穿；at＝牆上的點，then＝打中那一刻
  function smash(g, at, then) { if (!live) { then(); return; } G = g; punch = { at: at.clone(), then, t: 0 }; if (mode === 'off' || base().z < 10) { drop(YARD.x, YARD.z); leap.t = .3; sink = 0; } }
  function fire() {
    _a.subVectors(aim, eye); const far = _a.length() + 2; _a.normalize(); const hit = G.solid.ray(eye, _a, far), end = hit ? eye.clone().addScaledVector(_a, Math.max(.5, hit.t - .25)) : aim.clone();
    G.fx.beam(eye, end); for (const w of [.05, .11]) G.fx.beams.push({ a: eye.clone(), b: end.clone(), t: 0, life: .26, w, c: [6, 1.1, .22] });
    G.fx.flash(eye, new THREE.Color(1, .4, .2), 150, 18, .18); G.audio.enemyBeam?.(eye); G.destruct.explode(end, .85); G.shake(clamp(1.1 - end.distanceTo(G.player.pos) / 22, .15, 1));
  }
  function update(dt, g, done) {
    if (!live) return; G = g; t += dt; const p = G.player.pos, h = H(), inside = atWindows(p) && !done.has('I0');
    if (mode === 'off') { if (inside && !G.player.dead && (wait += dt) > .5 && !came) { came = true; drop(clamp(p.x + 5, STREET.x0, STREET.x1), STREET.z); last.copy(G.playerEye); look.copy(G.playerEye); } return; }
    // 打穿牆、人也跑出來之後：一跳離開後院，換直升機上場
    if (!punch && done.has('I2') && mode !== 'up') { mode = 'up'; clock = 0; light.off(); G.audio.enemyBoost?.('one-eye', eye, 1); G.shake(.5); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; G.fx.puff(V(base().x + Math.cos(a) * 2.4, .5, base().z + Math.sin(a) * 2.4), [.5, .47, .43], 3.4); } }
    if (mode === 'up') { clock += dt; base().y += (8 + clock * 62) * dt; base().x += clock * 16 * dt; if (clock > 1.35) { G.audio.enemyBoost?.('one-eye', eye, 0); off(); } return; }
    if (!punch && !leap && mode !== 'leave' && done.has('I0')) { mode = 'leave'; clock = 0; }
    if (mode === 'leave' && (clock += dt) > 3.2) { off(); return; }
    const pos = base();
    if (leap) { leap.t += dt; const k = Math.min(1, leap.t / leap.d); pos.lerpVectors(leap.a, leap.b, k); pos.y = leap.a.y * (1 - k * k); if (k === 1) land(); }
    else {
      goal.set(punch ? YARD.x : clamp(p.x + 2.4 * Math.sin(t * .35), STREET.x0, STREET.x1), 0, punch ? YARD.z : STREET.z);
      _b.subVectors(goal, pos).setY(0); const d = _b.length(), sp = mode === 'lock' || punch || d < .4 ? 0 : Math.min(3.4, d * 1.2); _b.normalize().multiplyScalar(sp); vel.lerp(_b, 1 - Math.exp(-3 * dt)); pos.addScaledVector(vel, dt);
      // 蹲低，讓眼睛剛好對著二樓的窗
      sink += ((punch || mode === 'leave' ? 0 : clamp(STREET.look - (eye.y - pos.y), -6.6, 0)) - sink) * (1 - Math.exp(-2.6 * dt)); pos.y = sink;
    }
    const sees = !leap && !punch && G.solid.sees(eye, G.playerEye); if (sees) { last.copy(G.playerEye); seen += dt; } else seen = Math.max(0, seen - dt * 1.5);
    let warm = 0, arm = 0; cool -= dt;
    if (punch && !leap) {
      punch.t += dt; warm = 1; arm = 1; look.lerp(punch.at, 1 - Math.exp(-9 * dt)); if (punch.t < .8) fist.copy(punch.at).add(_a.set(4.4, 3.4, -1.4)); else fist.copy(punch.at).add(_a.set(-.7, 0, 0));
      if (punch.t >= .8 && punch.then) { const f = punch.then; punch.then = null; f(); G.audio.impact(punch.at, 'metal'); }
      if (punch.t > 1.7) arm = 0;
    } else if (mode === 'lock') {
      clock += dt; warm = Math.min(1, clock * 2.4); if (clock < LOCK * .62) aim.lerp(_a.copy(sees ? G.playerEye : last).setY((sees ? G.playerEye.y : last.y) - .5), 1 - Math.exp(-7 * dt)); look.copy(aim);
      if (clock > LOCK) { fire(); mode = 'watch'; cool = rr(1.6, 2.3); seen = 0; }
    } else if (!leap) {
      // 光左右掃過整排架子；看到人就盯著
      const sweep = -51 + 6.4 * Math.sin(t * .8); if (sees && mode === 'watch') _a.copy(G.playerEye).setY(G.playerEye.y - .3); else _a.set(sweep, 5.1, 11);
      if (mode === 'leave') _a.set(pos.x - 8, 4, pos.z - 10);
      look.lerp(_a, 1 - Math.exp(-(sees ? 5 : 2.4) * dt)); if (mode === 'watch' && cool < 0 && seen > .35 && !G.player.dead) { mode = 'lock'; clock = 0; aim.copy(G.playerEye); G.audio.sniperGlint?.(eye); }
    }
    armK += (arm - armK) * (1 - Math.exp(-(punch?.t > .8 ? 34 : 7) * dt)); heat += (warm - heat) * (1 - Math.exp(-9 * dt)); power += (1 - power) * (1 - Math.exp(-5 * dt)); kneel += ((leap ? 0 : punch ? .7 : .5) - kneel) * (1 - Math.exp(-4 * dt));
    h.animate(dt, { vel, grounded: !leap, boost: leap ? .8 : 0, torsoYaw: Math.atan2(look.x - pos.x, look.z - pos.z), pitch: -.3, thrust: leap ? 1 : 0, aim: null, lookAt: look, lean: .1 + .26 * kneel, plant: kneel * .45, stagger: 0 });
    if (armK > .002 && !leap) reach(h, 'L', fist, armK);
    if (h.footfall && !leap) { G.audio.enemyStep(pos, 1.2); G.shake(clamp(1 - pos.distanceTo(p) / 50, 0, 1) * .4); }
    h.root.updateMatrixWorld(true); (h.eye || h.bones.head).getWorldPosition(eye);
    _a.subVectors(look, eye); const L = _a.length(); _a.divideScalar(L || 1); const block = G.solid.ray(eye, _a, L + 7); light.draw(eye, look, Math.max(1.5, block ? block.t : L + 1), heat, power, G.camera); if (punch?.then) light.lamp.intensity = 0;
  }
  return { reset, update, smash, hide: off, get active() { return mode !== 'off'; }, get mode() { return mode; }, get eye() { return eye; } };
}
