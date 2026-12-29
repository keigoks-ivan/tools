// 第四章「高架道路」：偷一台車沿高架公路逃命。獨眼一路跳著追，牠落在哪裡，橋就斷到哪裡。
//   A D 閃、Shift 衝、滑鼠瞄準、左鍵開車頂機槍。後照鏡看得到牠；打牠的眼睛或打爆油罐車能把牠拖慢。
import * as THREE from 'three';
import { createGroundVehicleModel } from './vehicle-model.mjs';
import { carMaterials } from './props.js';
import { Builder } from './kit.js';
import { buildHighway } from './highway-set.mjs';
import { reach } from './one-eye.mjs';
import { Prewarm } from './prewarm.mjs';
import { at, SPAN, HALF, EDGE, CHECKS, END, TOLL, LEAP1, RAMP2, STAND2, RAMP3, RAMP4, BEATS, deck, newCar, drive, steerClear, CAR, PARK } from './highway-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a);
const UP = V(0, 1, 0), _a = V(), _b = V(), _c = V(), _d = V(), _o = {}, _w = {};
export const YARD = [41, -21.4], WRECK = [44.6, -23.4];
const ME = '零號', damp = (k, dt) => 1 - Math.exp(-k * dt);

export function createHighway(root, light, mats) {
  let set = null, live = false, parked = null, wreck = null, G = null, car = null, model = null, foes = [], finished = false, hidden = null;
  let t = 0, cam = { yaw: 0, pitch: -.1 }, roll = 0, pitchK = 0, wheel = 0, fire = 0, shotN = 0, slow = 1, slowT = 0, heat = 0, power = 0, beat = 0, check = 0, hurtFx = 0, lastHit = -9, out = 0, gone = 0, scrape = 0, dropT = 0, shake = 0, target = null, bootT = 0, boomT = 2, windT = 0, checkS = 0;
  const up = new Set(), H = { s: 0, u: 0, y: 0, gap: 50, hop: null, wait: 0, mode: 'off', clock: 0, hp: 0, stun: 0, side: 1, cool: 0, sink: 0, k: 0 }, lane = { on: 0, u: 0, half: 0, s: 0, len: 0 }, eye = V(), look = V(), fist = V(), vel = V(), prev = V();
  const aim = V(), hit = V();
  // ---- 紅色警示條：獨眼要打哪條車道
  let strip = null, veil = null, rt = null, glass = null, mirrorCam = null, frame = 0;
  function fade(color, a) { if (!veil && typeof document !== 'undefined' && document.body?.append) { veil = document.createElement('div'); veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;opacity:0'; document.body.append(veil); } if (veil) { veil.style.background = color; veil.style.opacity = a; } }

  function prepare(g) {
    if (set || !g?.world?.height || !g.hound) return; G = g;
    set = buildHighway(mats, (x, z) => g.world.height(x, z)); root.add(set.root); set.root.visible = false;
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec2 vP;void main(){vP=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vP;uniform float k,t;void main(){vec2 p=abs(vP-.5)*2.;float edge=smoothstep(.9,.97,p.x)*step(p.x,.995);float bars=step(.5,fract((vP.y*9.+vP.x*1.2)-t*3.));float a=k*(edge*.9+.10+.17*bars)*smoothstep(1.,.86,p.y);gl_FragColor=vec4(vec3(3.2,.28,.06)*a,a);}' });
    strip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 24).rotateX(-Math.PI / 2), sm); strip.name = '高架・警示'; strip.frustumCulled = false; strip.userData.noAO = true; strip.visible = false; strip.renderOrder = 4; root.add(strip);
    const materials = carMaterials(); model = createGroundVehicleModel('patrol', { materials }); model.root.visible = false; dress(model); root.add(model.root);
    for (let i = 0; i < 3; i++) { const m = createGroundVehicleModel('patrol', { materials }); m.root.visible = false; dress(m, true); root.add(m.root); foes.push({ m, live: false }); }
    if (g.vScene) {                                                           // 後照鏡
      rt = new THREE.WebGLRenderTarget(1024, 352, { type: THREE.HalfFloatType, samples: 4 }); mirrorCam = new THREE.PerspectiveCamera(30, 1024 / 352, 1, 1500);
      const w = .46, h = .158, y = .405, shape = (a, b, r) => { const s = new THREE.Shape(); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
      const g1 = new THREE.ShapeGeometry(shape(w / 2, h / 2, .02), 6), uv = g1.attributes.uv, q = g1.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 - q.getX(i) / w, .5 + q.getY(i) / h);
      const m1 = new THREE.MeshBasicMaterial({ map: rt.texture, color: new THREE.Color(.92, .97, 1), depthTest: false, depthWrite: false, fog: false }), m2 = new THREE.MeshBasicMaterial({ color: 0x050607, depthTest: false, depthWrite: false, fog: false });
      glass = new THREE.Group(); const back = new THREE.Mesh(new THREE.ShapeGeometry(shape(w / 2 + .007, h / 2 + .007, .024), 6), m2), face = new THREE.Mesh(g1, m1); back.renderOrder = 90; face.renderOrder = 91; glass.add(back, face); glass.position.set(0, y, -1); glass.visible = false; g.vScene.add(glass);
    }
  }
  // 逃命車的細節：備胎、行李架、油桶；追兵的車頂有一條紅燈
  function dress(m, foe) {
    const b = new Builder(mats, { add: () => ({}) }), olive = [.2, .23, .17], steel = [.16, .17, .17];
    if (foe) { b.deco('lamp', -.62, .62, 2.06, 2.16, .82, .94, { tint: [3.4, .16, .05] }); for (const x of [-.72, .72]) b.deco('lamp', x - .14, x + .14, .86, .98, -2.46, -2.4, { tint: [3, .1, .05] }); }
    else {
      const t = new THREE.TorusGeometry(.34, .125, 10, 26); b.mesh('void', t, .34, 1.22, -2.5, 0, { shade: 1 }); t.dispose(); const c = new THREE.CylinderGeometry(.24, .24, .13, 16).rotateX(Math.PI / 2); b.mesh('metal', c, .34, 1.22, -2.5, 0, { shade: 1, tint: [.5, .52, .5] }); c.dispose(); b.deco('metal', .1, .58, .82, .9, -2.52, -2.36, { tint: steel });
      for (const x of [-.66, -.36]) { b.deco('painted', x - .13, x + .13, .74, 1.2, -2.62, -2.42, { tint: olive }); b.deco('painted', x - .08, x + .08, 1.2, 1.25, -2.56, -2.48, { tint: steel }); } b.deco('metal', -.84, -.18, .92, .97, -2.64, -2.4, { tint: steel });
      for (const x of [-.86, .86]) { b.deco('metal', x - .025, x + .025, 2.06, 2.22, -2.05, -.65, { tint: steel }); b.deco('metal', x - .025, x + .025, 2.19, 2.24, -2.05, -.65, { tint: steel }); } for (const z of [-2.05, -1.35, -.65]) b.deco('metal', -.86, .86, 2.19, 2.23, z - .02, z + .02, { tint: steel });
      b.deco('fabric', -.7, .06, 2.23, 2.46, -1.9, -1.1, { tint: [.42, .4, .3] }); b.deco('painted', .2, .74, 2.23, 2.56, -1.86, -1.3, { tint: olive }); b.deco('metal', .2, .74, 2.38, 2.42, -1.87, -1.29, { tint: steel });
      b.deco('metal', -.98, .98, .42, .56, -2.56, -2.4, { tint: steel }); for (const x of [-.86, .86]) { b.deco('lamp', x - .1, x + .1, .84, 1.06, -2.45, -2.4, { tint: [2.2, .09, .04] }); b.deco('void', x - .14, x + .14, .12, .42, -2.16, -2.12); } b.deco('lamp', -.14, .14, 1.93, 1.97, -2.43, -2.4, { tint: [2.4, .1, .04] });
    }
    for (const q of b.build(m.root)) q.castShadow = !/lamp/.test(q.name);
  }
  function show(on) {
    set.root.visible = on; model.root.visible = on; if (glass) glass.visible = false; strip.visible = false; for (const f of foes) { f.live = false; f.m.root.visible = false; }
    if (on && !hidden) { hidden = (G.map.meshes || []).filter((m) => m.visible); for (const m of hidden) m.visible = false; }
    if (!on && hidden) { for (const m of hidden) m.visible = true; hidden = null; }
  }
  function hide(g) {
    if (live && set) { show(false); light.off(); if (G.hound) G.hound.root.visible = false; if (G.player) G.player.frozen = false; G.audio?.enemyBoost?.('one-eye', eye, 0); }
    live = false; if (parked) parked.root.visible = false; if (wreck) wreck.root.visible = false; if (H.mode === 'bridge' && G?.hound) { G.hound.root.visible = false; light.off(); } H.mode = 'off'; slow = 1; bootT = 0; out = 0; fade('#000', 0);
  }
  function stand(m, [x, z, y = 0], yaw) { m.root.position.set(x, y, z); m.root.rotation.set(0, yaw, 0); m.root.visible = true; }
  function reset(g, n, done) {
    hide(); finished = done.has('J3'); G = g; if (n !== 4) return; prepare(g); if (!set) return;
    G.road = api; const s = g.journeyState;
    if (done.has('J3')) { yard(); return; }
    if (done.has('J1')) { start(s.road || 0); return; }
    parked ??= (() => { const m = createGroundVehicleModel('patrol', { materials: carMaterials() }); dress(m); root.add(m.root); return m; })(); stand(parked, PARK, Math.PI / 2); gone = 0; H.clock = 0;
  }
  function yard() {
    wreck ??= (() => { const m = createGroundVehicleModel('patrol', { materials: carMaterials() }); m.update({ destroyed: true }); root.add(m.root); return m; })(); stand(wreck, WRECK, 2.5); wreck.root.rotation.z = .16;
  }

  // ================= 上車前：獨眼落在橋上
  function bridge(dt, done) {
    const h = G.hound, p = G.player.pos; if (!h || done.has('J1')) return;
    if (H.mode === 'off') { if (p.y > 5 && p.x > -8 && p.z > 40 && p.z < 50) { H.mode = 'bridge'; H.clock = 0; h.root.visible = true; h.root.position.set(-27, 40, 45.4); G.audio.enemyBoost?.('one-eye', h.root.position, 1); } return; }
    if (H.mode !== 'bridge') return; const was = H.clock; H.clock += dt; const k = Math.min(1, H.clock / .85), pos = h.root.position; prev.copy(pos);
    pos.y = k < 1 ? 40 - 34 * k * k : 6; if (k === 1 && pos.x < -21) pos.x += dt * 1.3; vel.subVectors(pos, prev).divideScalar(Math.max(dt, .001));
    if (was < .85 && H.clock >= .85) { boom(V(pos.x, 6.4, pos.z), 1.7); G.shake(1.4); G.audio.collapse?.(pos, 1, 1.6); h.impact(1.2); dust(V(pos.x, 6.3, pos.z), 6, 16); for (const e of G.enemies) if (!e.dead && e.pos.y > 4 && Math.abs(e.pos.x - pos.x) < 7) e.damage(900, V(0, .5, 0), 'blast', pos); G.hud.say(ME, '上車！', 1.6, true); }
    h.animate(dt, { vel, grounded: k === 1, boost: k < 1 ? .7 : 0, torsoYaw: Math.atan2(p.x - pos.x, p.z - pos.z), pitch: -.3, thrust: k < 1 ? 1 : 0, aim: null, lookAt: G.playerEye, lean: .16 });
    if (h.footfall && k === 1) { G.audio.enemyStep(pos, 1.3); G.shake(.35); }
    h.root.updateMatrixWorld(true); (h.eye || h.bones.head).getWorldPosition(eye);
    // 眼睛變紅、停住、開砲：站著不動才會被打到
    const c = (H.clock - 2.6) % 3.4, warm = H.clock > 2.6 && c < 1.2; heat += ((warm ? 1 : 0) - heat) * damp(8, dt); power += (1 - power) * damp(6, dt);
    if (!warm || c < .75) look.lerp(_a.copy(G.playerEye).setY(p.y + .5), damp(6, dt));
    if (H.clock > 2.6 && c >= 1.2 && c - dt < 1.2) { beamTo(look, .9); const d = p.distanceTo(look); if (d < 3.2) G.hurtPlayer(26 * (1 - d / 4), pos); }
    const L = eye.distanceTo(look), b = G.solid.ray(eye, _a.subVectors(look, eye).divideScalar(L), L + 4); light.draw(eye, look, b ? b.t : L, heat, power, G.camera);
  }
  function beamTo(p, s) { G.fx.beam(eye, p); for (const w of [.06, .14]) G.fx.beams.push({ a: eye.clone(), b: p.clone(), t: 0, life: .28, w, c: [6, 1.1, .22] }); G.fx.flash(eye, new THREE.Color(1, .4, .2), 170, 26, .2); G.audio.enemyBeam?.(eye); boom(p, s); }
  function boom(p, s) { G.fx.explode(p, s); G.audio.explosion(p, Math.min(1.2, s * .7)); }
  function dust(p, r, n, c = [.52, .48, .42]) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rr(-.2, .2); G.fx.smoke.add({ p: V(p.x + Math.cos(a) * r * .3, p.y + rr(0, .5), p.z + Math.sin(a) * r * .3), v: V(Math.cos(a) * r, rr(.6, 2.6), Math.sin(a) * r), t: 0, life: rr(1, 2.1), s0: r * .18, s1: r * rr(.45, .75), a: .5, c: new THREE.Color(...c), rot: a, spin: rr(-.4, .4), drag: 2.2, rise: .5 }); } }
  // 上車前的空檔：把整座高架、追兵、後照鏡分批送進顯示卡，黑畫面一開就能動
  let early = null;
  function prime(renderer, scene, each) {
    if (!set || live || bootT || !parked?.root.visible) return;
    if (!early) { early = new Prewarm([set.root, model.root, ...foes.map((f) => f.m.root), strip]); if (rt) renderer.initRenderTarget(rt); }
    if (!early.done) early.step(renderer, scene, { each });
  }
  function board() { bootT = .001; G.player.frozen = true; G.audio.door(V(...[PARK[0], PARK[2], PARK[1]])); }

  // ================= 開車
  function start(k) {
    if (parked) parked.root.visible = false; live = true; finished = false; G.hud.hush?.(); check = k; checkS = CHECKS[k]; car = newCar(CHECKS[k], 1.75); car.v = 26; set.reset(); show(true); up.clear(); up.add(RAMP3 / SPAN);
    for (let i = 0; i < car.s / SPAN - 5; i++) { const s = set.spans[i]; if (s.kind) { s.gone = s.falling = true; s.set.set(s.at, new THREE.Matrix4().makeScale(0, 0, 0)); } }
    for (const o of set.list) if (o.s < car.s + 10) set.remove(o);
    for (const g of set.gates) if (g.s < car.s) { g.hit = true; g.t = 3; g.g.visible = false; }
    beat = BEATS.findIndex((b) => b[0] > car.s); t = 0; cam.yaw = 0; cam.pitch = -.12; roll = pitchK = heat = power = shake = scrape = dropT = out = lastHit = 0; lastHit = -9; slow = 1; fire = 0; target = null; lane.on = 0;
    Object.assign(H, { s: car.s - 60, u: 0, y: 0, gap: 62, hop: null, wait: .4, mode: 'chase', clock: 0, hp: 70, stun: 0, cool: 5, sink: 0, k: 0 });
    G.hound.root.visible = true; if (G.hound.eye) G.hound.eye.visible = true; G.player.frozen = true; pos(car.s, car.u, 0, prev); place(0); for (const e of G.enemies) if (!e.dead && e.type === 'drone') e.damage?.(999, V(0, 1, 0), 'blast', e.pos);
  }
  // 路面座標 → 世界
  function pos(s, u, y, v = V()) { at(s, u, _o); return v.set(_o.x, _o.y + y, _o.z); }
  function place(dt) {
    at(car.s, car.u, _w); const p = G.player, hd = _w.yaw, side = Math.atan2(car.w, Math.max(12, car.v));
    const ramp = up.has(Math.floor(car.s / SPAN)) && !car.air ? setTilt(Math.floor(car.s / SPAN)) : car.air ? clamp(car.vy / Math.max(20, car.v), -.3, .3) * .8 : 0;
    pitchK += (ramp + (car.boosting ? .035 : 0) - pitchK) * damp(car.air ? 3 : 14, dt); roll += (clamp(car.w * .011, -.16, .16) - roll) * damp(7, dt); wheel -= car.v * dt / .43;
    model.root.position.set(_w.x, _w.y + car.y, _w.z); model.root.rotation.set(-Math.atan(_w.slope) - pitchK, hd - side * .9, roll, 'YXZ');
    p.pos.copy(model.root.position); p.vel?.set(0, 0, 0); G.playerEye.copy(p.pos).y += 1.6; p.yaw = hd + cam.yaw; p.pitch = cam.pitch;
    const local = hd - side * .9; model.update({ steer: -clamp(car.w * .03, -.4, .4), wheelSpin: wheel, turretYaw: wrap(p.yaw - local), turretPitch: clamp(cam.pitch + .06, -.3, .6) });
    set.shadow(set.extra, _w, local, 3.2, 6.2, car.y > .4 ? car.y : 0); const f = deck(car.s, car.u, up); if (car.air && f !== null) { set.shadow(set.extra, { ..._w, y: _w.y + f }, local, 3.2 + car.y * .3, 6.2 + car.y * .3, 0); }
  }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), setTilt = (i) => set.spans[i].tilt;
  function hurt(n, from) { shake = Math.max(shake, .6 + n / 40); hurtFx = 1; G.hurtPlayer(n, from); }
  function crash(o) {
    const p = pos(o.s, o.u, 1, V()), hard = car.v; G.fx.spray(p, V(0, 1, 0), 30, [5, 2.2, .6]); G.fx.impact(p, V(0, 1, 0), 'metal', [5, 2, .5], 2); G.audio.impact(p, 'metal'); G.audio.explosion(p, .28); lastHit = t;
    const s = Math.sign(o.u - car.u) || (o.u > 0 ? 1 : -1);
    if (o.kind === 't') { blow(o); car.v = 18; hurt(26, p); return; }
    if (o.kind === 'island') { set.toss(o, hard * .7, s * 3, 1); car.v = 15; hurt(24, p); debris(p, 8); return; }
    set.toss(o, hard * rr(.75, .95), s * rr(4, 9), hard / 34); car.v = Math.max(16, hard * (car.boosting ? .82 : .6)); car.w -= s * 5; hurt(o.kind === '#' ? 14 : 9, p); if (o.kind === '#') debris(p, 6);
  }
  function debris(p, n) { for (let i = 0; i < n; i++) G.destruct.debris.spawn(V(p.x + rr(-1, 1), p.y + rr(0, 1), p.z + rr(-1, 1)), V(rr(6, 22), rr(2, 8), rr(-6, 6)), i % 3 ? 'concrete' : 'metal', rr(.3, .9), 3); }
  // 油罐車：連獨眼一起炸
  function blow(o) {
    const p = pos(o.s, o.u, 1.6, V()); set.remove(o); boom(p, 3.4); boom(V(p.x + 2, p.y + 2, p.z), 2.2); G.fx.flash(p, new THREE.Color(1, .55, .2), 600, 60, .5); dust(p, 9, 14, [.16, .14, .12]); G.shake(.8); shake = Math.max(shake, 1);
    for (const f of foes) if (f.live && !f.dead && Math.abs(f.s - o.s) < 15) wreckFoe(f, 1);
    for (const q of set.list) if (q !== o && q.live && Math.abs(q.s - o.s) < 9) set.toss(q, rr(-8, 16), Math.sign(q.u - o.u || 1) * 9, 1.6);
    const d = Math.abs(H.s - o.s); if (H.mode === 'chase' && d < 26) stun(3.6, '炸到牠了'); const near = Math.abs(car.s - o.s); if (near < 11) hurt(18 * (1 - near / 14), p);
  }
  function stun(k, note) { if (H.stun > 0) return; H.stun = k; H.hp = 70; H.hop = null; lane.on = 0; H.mode = 'chase'; heat = 0; G.audio.groan?.(eye, 1.2); G.audio.explosion(eye, .5); G.fx.explode(eye, .9); G.hound.impact(1.3); if (G.hound.eye) G.hound.eye.visible = false; G.hud.note(note, '#ffb347'); }

  // ---------------- 追兵的車
  function spawnFoes(n) { for (const f of foes) { if (f.live || n-- <= 0) continue; const s = car.s + 105 + n * 20; Object.assign(f, newCar(s, [-5, 0, 5][n % 3]), { m: f.m, live: true, dead: 0, hp: 60, slot: 20 + n * 11, cool: 1.5 + n, burst: 0, age: 0, v: 24, wheel: 0, spin: 0 }); f.m.update({}); f.m.root.visible = true; } }
  function wreckFoe(f, k = 0) { if (f.dead) return; f.dead = .001; f.m.update({ destroyed: true }); const p = pos(f.s, f.u, 1, V()); boom(p, 1.7); G.shake(.4); f.vy = 6 + k * 4; f.air = true; f.spin = rr(-4, 4); f.w += rr(-6, 6); G.stats.kills++; G.hud.marker('kill'); }
  function foe(f, dt, i) {
    f.age += dt; const p = f.m.root.position;
    if (f.dead) { f.dead += dt; f.vy -= 13 * dt; f.y += f.vy * dt; f.v *= Math.exp(-1.2 * dt); f.s += f.v * dt; f.u += f.w * dt; const on = Math.abs(f.u) < HALF && deck(f.s, f.u, up) !== null; if (on && f.y < 0) { f.y = 0; f.vy = Math.abs(f.vy) > 3 ? -f.vy * .3 : 0; f.w *= .6; } at(f.s, f.u, _o); p.set(_o.x, _o.y + f.y, _o.z); f.m.root.rotation.set(f.y > .2 ? f.dead * 1.6 : 0, _o.yaw + f.spin * Math.min(1, f.dead), f.y > .2 ? f.dead * 2.1 : .1, 'YXZ'); if (f.dead < 2.4 && Math.random() < dt * 22) G.fx.smoke.add({ p: p.clone(), v: V(0, 2, 0), t: 0, life: 1.6, s0: .6, s1: 2.6, a: .6, c: new THREE.Color(.06, .055, .05), heat: f.dead < .9, drag: 1, rise: 1.4 }); set.shadow(set.extra + 1 + i, _o, 0, 0, 0); if (f.y < -25 || f.dead > 5 || f.s < H.s - 10) { f.live = false; f.m.root.visible = false; } return; }
    const gap = f.s - car.s, want = clamp(car.v + (f.slot - gap) * .55, 14, 48); f.v += clamp(want - f.v, -20 * dt, 13 * dt);
    const e = drive(f, { steer: steerClear(f, set.list), brake: false }, 0, [], up); void e; const st = steerClear(f, set.list) + Math.sin(f.age * .9 + i * 2) * .22; f.w += clamp(clamp(st, -1, 1) * 11 - f.w, -40 * dt, 40 * dt); f.u += f.w * dt; f.s += f.v * dt; f.wheel -= f.v * dt / .43;
    const fl = deck(f.s, f.u, up); if (fl === null || fl > .8) { f.vy = fl ? 5 : 0; wreckFoe(f); return; }
    if (Math.abs(f.u) > EDGE) { if (Math.abs(f.w) > 7) { G.fx.spray(p, V(0, 1, 0), 30, [5, 2, .5]); wreckFoe(f, 1); f.vy = 7; f.w = Math.sign(f.u) * 9; return; } f.u = Math.sign(f.u) * EDGE; f.w *= -.3; }
    for (const o of set.list) if (o.live && Math.abs(o.s - f.s) < o.hl + 2.4 && Math.abs(o.u - f.u) < o.hw + 1) { if (o.kind === 't') { blow(o); return; } set.toss(o, f.v * .8, Math.sign(o.u - f.u || 1) * 6); f.hp -= 25; if (f.hp <= 0) { wreckFoe(f); return; } }
    // 撞牠
    if (Math.abs(gap) < 4.7 && Math.abs(f.u - car.u) < 2.15 && car.y < 1.3 && !car.fall) { const s = Math.sign(f.u - car.u) || 1, k = Math.abs(car.w - f.w) + Math.abs(car.v - f.v) * .4; f.w = s * Math.max(8.5, k * .9); f.u += s * .15; car.w -= s * 4; f.hp -= 14 + k * 2.4; _a.copy(p).setY(p.y + 1); G.fx.spray(_a, UP, 24, [5, 2.4, .7]); G.audio.impact(_a, 'metal'); shake = Math.max(shake, .7); if (f.hp <= 0) { wreckFoe(f, 1); return; } }
    at(f.s, f.u, _o); p.set(_o.x, _o.y + (fl || 0), _o.z); f.m.root.rotation.set(-Math.atan(_o.slope), _o.yaw - Math.atan2(f.w, 30) * .8, f.w * .01, 'YXZ'); set.shadow(set.extra + 1 + i, _o, _o.yaw, 3.2, 6.2);
    const ty = wrap(Math.atan2(model.root.position.x - p.x, model.root.position.z - p.z) - f.m.root.rotation.y); f.m.update({ steer: -f.w * .02, wheelSpin: f.wheel, turretYaw: ty, turretPitch: 0 });
    if (Math.abs(gap) < 60 && !out && (f.cool -= dt) < 0) { f.cool = .11; if (++f.burst > 5) { f.burst = 0; f.cool = rr(1.9, 3.2); } f.m.muzzle.getWorldPosition(_a); const miss = Math.abs(car.w) * .11 + (car.boosting ? .6 : 0) + .35, ok = Math.random() > clamp(miss, 0, .92); _b.copy(model.root.position); _b.y += 1.2; if (!ok) _b.add(V(rr(-3, 3), rr(-1, 1.5), rr(-3, 3))); _c.subVectors(_b, _a).normalize(); G.fx.muzzle(_a, _c, [5, 1.6, .5]); G.fx.beams.push({ a: _a.clone(), b: _b.clone(), t: 0, life: .09, w: .028, c: [5, 1.2, .3] }); G.audio.mg?.(_a); if (ok) { G.fx.impact(_b, _c.clone().negate(), 'metal', [4, 1.4, .4], .8); G.hurtPlayer(2.4, _a); } }
  }

  // ---------------- 獨眼
  const HOP = 1.02;
  function hop(s1, u1, d, h, then) { H.hop = { s0: H.s, u0: H.u, s1, u1, y0: H.y, t: 0, d, h, then }; G.audio.enemyBoost?.('one-eye', eye, 1); }
  function land() {
    const j = H.hop; H.s = j.s1; H.u = j.u1; H.y = 0; H.hop = null; H.wait = .16; const p = pos(H.s, H.u, .4, V()), d = Math.max(8, Math.abs(car.s - H.s)); G.audio.enemyStep(p, 1.9); G.audio.explosion(p, .55); G.hound.impact(.9); G.shake(clamp(1.1 - d / 80, .1, 1)); shake = Math.max(shake, clamp(1.2 - d / 55, .1, 1)); dust(p, 7, 12); G.fx.spray(p, UP, 14, [4, 2, .7]);
    for (const o of set.list) if (o.live && Math.abs(o.s - H.s) < 8) { if (o.kind === 't') blow(o); else set.toss(o, rr(-4, 18), Math.sign(o.u - H.u || 1) * rr(5, 10), 1.5); }
    if (!j.then) crumble(H.s - 8); j.then?.();
  }
  function crumble(s) { let n = 0; for (let i = Math.max(0, Math.floor(s / SPAN) - 6); i <= Math.floor(s / SPAN); i++) if (set.drop(i, n * .14)) n++; }
  function broke(s) { const p = pos((s.i + .5) * SPAN, 0, 0, V()), near = Math.abs((s.i + .5) * SPAN - car.s); if (near > 260) return; dust(p, 10, 9); G.fx.puff(p, [.5, .47, .42], 7); for (let i = 0; i < 5; i++) G.destruct.debris.spawn(V(p.x + rr(-8, 8), p.y, p.z + rr(-7, 7)), V(rr(-4, 4), rr(1, 6), rr(-4, 4)), i % 4 ? 'concrete' : 'metal', rr(1, 2.6), 3.5); if (near < 130) G.audio.collapse?.(p, .8, 1.5); }
  function hound(dt) {
    const h = G.hound; H.clock += dt; H.cool -= dt; if (H.stun > 0) { H.stun -= dt; if (H.stun <= 0 && h.eye) h.eye.visible = true; }
    // 橡皮筋：平常咬在後面四十幾公尺，撞車就追上來，被打瞎就落後
    const weak = G.player.hp < 35 ? 16 : 0, want = H.stun > 0 ? 105 : (H.mode === 'last' ? 27 : 43 + 7 * Math.sin(t * .4)) + weak; H.gap += (want - H.gap) * damp(H.stun > 0 ? .8 : .42, dt) + (car.v - CAR.cruise) * dt * .55; H.gap = clamp(H.gap, 13, 130);
    let warm = 0, armK = 0;
    if (H.hop) {
      const j = H.hop; j.t += dt; const k = Math.min(1, j.t / j.d); H.s = lerp(j.s0, j.s1, k); H.u = lerp(j.u0, j.u1, k); H.y = lerp(j.y0, 0, k) + j.h * 4 * k * (1 - k); if (k === 1) land();
    } else if (H.mode === 'chase' || H.mode === 'last') {
      H.wait -= dt; if (H.stun > 1) H.wait = .3;
      if (H.wait <= 0) { const s1 = car.s + car.v * HOP - H.gap; if (s1 > H.s + 9 || H.stun <= 0) hop(Math.max(H.s + 6, s1), clamp(car.u * .5 + rr(-1.5, 1.5), -3.4, 3.4), HOP, clamp((s1 - H.s) * .11, 2.2, 6)); }
      if (H.gap < 17 && H.cool < 0 && !lane.on && !out) { H.cool = 4; lane.on = 1; lane.half = 0; lane.u = car.u; lane.t = .8; lane.kind = 'fist'; }
    }
    if (H.mode === 'cannon') { H.mode = 'chase'; }
    // 車道警示 → 開砲／揮拳
    if (lane.on) {
      lane.t -= dt; warm = 1; if (lane.kind !== 'slam') { lane.s = car.s + 7; lane.len = 30; }
      if (lane.t <= 0) {
        if (lane.kind === 'fist') { const p = pos(car.s, lane.u, .5, V()); boom(p, 1.6); dust(p, 6, 10); shake = 1.2; if (Math.abs(car.u - lane.u) < 2.7) { hurt(20, eye); car.v = Math.min(car.v + 6, 44); } H.gap = 34; lane.on = 0; }
        else if (lane.kind === 'beam') { const p = pos(car.s + car.v * .05 + 3, lane.u, .4, V()); beamTo(p, 1.7); shake = Math.max(shake, .9); if (Math.abs(car.u - lane.u) < 2.35 && car.y < 2.5) { hurt(19, eye); car.w += (Math.sign(car.u - lane.u) || 1) * 8; } for (const f of foes) if (f.live && !f.dead && Math.abs(f.s - car.s) < 9 && Math.abs(f.u - lane.u) < 2.4) wreckFoe(f); lane.on = 0; if (--lane.left > 0) { lane.next = .55; } }
      }
    } else if (lane.left > 0 && H.stun <= 0) { if ((lane.next -= dt) < 0) aimLane(); }
    // 跳到前面擋路：掄拳砸半邊橋面，從另一半或胯下鑽過去
    if (H.mode === 'block') {
      const d = H.s - car.s; warm = 1; if (d < 78 && !lane.on && H.k === 0) { H.side = car.u >= H.u ? 1 : -1; lane.on = 1; lane.kind = 'slam'; lane.half = H.side; lane.s = H.s - 9; lane.len = 34; lane.u = H.side * 4.2; lane.t = 99; }
      armK = clamp((80 - d) / 30, 0, 1); if (H.k === 0) pos(H.s - 7, lane.u || 4, lerp(6, 15, clamp((70 - d) / 28, 0, 1)), fist);
      if (d < 21 && H.k === 0) { H.k = .001; lane.on = 0; const p = pos(H.s - 9, H.side * 4.2, .5, V()); boom(p, 2.4); dust(p, 9, 14); shake = 1.6; G.shake(1.2); debris(p, 14); G.audio.collapse?.(p, 1, 1.4); if (car.u * H.side > 1.2) { hurt(30, eye); car.v = 20; } slow = .32; slowT = .55; }
      if (H.k > 0) { H.k += dt; pos(H.s - 9, H.side * 4.2, .7, fist); armK = Math.max(0, 1 - H.k * .5); if (d < -26) { H.mode = 'chase'; H.gap = 60; H.wait = 0; H.cool = 5; crumble(H.s - 30); } }
    }
    // 把橋砸翹起來：從牠頭上飛過去
    if (H.mode === 'slam') {
      const d = RAMP2 - car.s; armK = clamp(H.k * 3, 0, 1); if (d > -20) pos(H.s - 9, 0, H.k < .45 ? 15 : H.k < 1.1 ? .5 : 12.5, fist); else fist.copy(model.root.position).setY(model.root.position.y - 1.5); H.k += dt; const n = RAMP2 / SPAN;
      if (H.k > .55 && !up.has(n)) { up.add(n); H.up = 0; const p = pos(STAND2 - 10, 0, .5, V()); boom(p, 3); dust(p, 11, 18); debris(p, 18); shake = 1.6; G.audio.collapse?.(p, 1.2, 2); }
      if (up.has(n)) { H.up = Math.min(1, H.up + dt * 3.4); const e = 1 - (1 - H.up) ** 3; set.tilt(n, e); if (d < -13) H.sink += (8 - H.sink) * damp(4.6, dt); if (d < -13 && !H.cave) { H.cave = true; const q = pos(STAND2, 0, .4, V()); dust(q, 9, 14); debris(q, 10); G.audio.collapse?.(q, 1, 1.5); } }
      warm = 1; if (d < -120) { H.mode = 'chase'; H.gap = 90; H.sink = 0; H.s = car.s - 110; H.cool = 6; H.wait = 0; crumble(H.s); }
    }
    // 被打瞎的時候搖頭晃腦
    const p = pos(H.s, H.u, H.y - H.sink, _d); vel.subVectors(p, h.root.position).divideScalar(Math.max(dt, .001)); if (vel.length() > 120) vel.setLength(60); h.root.position.copy(p);
    const front = H.s > car.s, yaw = front ? _o.yaw + Math.PI : Math.atan2(model.root.position.x - p.x, model.root.position.z - p.z), air = !!H.hop;
    h.animate(dt, { vel, grounded: !air, boost: air ? .85 : 0, torsoYaw: yaw, pitch: -.3, thrust: air ? 1 : 0, aim: null, lookAt: H.stun > 0 ? null : G.playerEye, lean: air ? .5 : H.mode === 'slam' ? (H.k < 1.1 ? .55 : .12) : .3, plant: H.mode === 'slam' && H.k < 1.1 ? .6 : 0, stagger: H.stun > 0 ? Math.min(1, H.stun) * .8 : 0 });
    H.arm = lerp(H.arm || 0, armK, damp(14, dt)); if (H.arm > .02) { const a = H.side > 0 === front ? 'L' : 'R'; reach(h, a, fist, H.arm); if (H.mode === 'slam') reach(h, a === 'L' ? 'R' : 'L', fist, H.arm); }
    h.root.updateMatrixWorld(true); (h.eye || h.bones.head).getWorldPosition(eye);
    G.audio.enemyBoost?.('one-eye', eye, air ? .9 : .25);
    heat += (warm - heat) * damp(9, dt); power += ((H.stun > 0 ? 0 : 1) - power) * damp(6, dt); if (lane.on) pos(lane.kind === 'slam' ? lane.s : car.s + 6, lane.u, .3, _a); else _a.copy(model.root.position).setY(model.root.position.y + 1); look.lerp(_a, damp(lane.on ? 10 : 5, dt)); if (look.distanceTo(_a) > 60) look.copy(_a);
    const L = eye.distanceTo(look); light.draw(eye, look, L + 1, heat, power * .34, G.camera);
    for (const g of set.gates) if (!g.hit && H.s > g.s - 6 && H.mode !== 'off') { g.hit = true; const q = pos(g.s, 0, 5, V()); G.fx.spray(q, UP, 40, [5, 2.4, .8]); G.audio.impact(q, 'metal'); if (g.s === TOLL) { boom(q, 2.6); boom(pos(g.s + 3, 6, 4, V()), 1.6); dust(q, 11, 14); debris(q, 12); G.audio.collapse?.(q, 1, 1.4); } }
    void front;
  }
  function aimLane() { lane.on = 1; lane.kind = 'beam'; lane.half = 0; lane.u = clamp(car.u + car.w * .25, -6, 6); lane.t = 1.05; G.audio.sniperGlint?.(eye); }
  function event([, kind, n]) {
    if (kind === 'cars') spawnFoes(n);
    else if (kind === 'cannon') { lane.left = n; lane.next = .2; }
    else if (kind === 'leap') { H.mode = 'over'; H.k = 0; H.stun = 0; if (G.hound.eye) G.hound.eye.visible = true; lane.left = 0; lane.on = 0; H.side = 1; hop(n, -1.6, 1.9, 24, () => { H.mode = 'block'; H.wait = 0; }); }
    else if (kind === 'slam') { H.k = 0; H.stun = 0; if (G.hound.eye) G.hound.eye.visible = true; lane.left = lane.on = 0; H.mode = 'over'; hop(n, 0, 2.1, 27, () => { H.mode = 'slam'; H.k = 0; H.sink = 0; H.cave = false; }); }
    else if (kind === 'last') { H.mode = 'last'; H.stun = 0; lane.left = 0; }
  }

  // ---------------- 車頂機槍
  const spot = (n, r, off = 0) => { G.hound.bones[n]?.getWorldPosition(_c); _c.y += off; return { p: _c, r }; };
  function ballT(o, d, c, r, far) { _b.subVectors(c, o); const b = _b.dot(d), q = _b.lengthSq() - b * b; return b < 0 || q > r * r ? far : Math.min(far, b - Math.sqrt(r * r - q)); }
  function trace(o, d) {
    let far = 260, what = null; const test = (c, r, w) => { const k = ballT(o, d, c, r, far); if (k < far) { far = k; what = w; } };
    if (G.hound.root.visible) { for (const [n, r, y] of [['torso', 2.6, 2.4], ['pelvis', 1.8, 0], ['shoulderL', 1.5, 0], ['shoulderR', 1.5, 0], ['kneeL', 1.2, 0], ['kneeR', 1.2, 0], ['handL', 1, 0], ['handR', 1, 0]]) { const q = spot(n, r, y); test(q.p, q.r, { k: 'body' }); } const k = ballT(o, d, eye, 1.9, far + 2.4); if (k < far + 2.4 && H.stun <= 0) { far = k; what = { k: 'eye' }; } }
    for (const f of foes) if (f.live && !f.dead) test(_c.copy(f.m.root.position).setY(f.m.root.position.y + 1.1), 1.9, { k: 'foe', f });
    for (const x of set.list) if (x.live && x.s > car.s - 60 && x.s < car.s + 200) { pos(x.s, x.u, x.h * .5, _c); test(_c, x.kind === 't' ? 2.6 : 1.5, { k: 'thing', o: x }); }
    if (d.y < -.004) { const k = (_w.y - o.y) / d.y; if (k > 0 && k < far) { far = k; what = { k: 'road' }; } } return { t: far, what };
  }
  function gun(dt, input) {
    const K = input?.keys, cm = G.camera; fire -= dt; shotN = Math.max(0, shotN - dt * 6); if (!K) return;
    const o = _a.copy(cm.position).clone(), d = cm.getWorldDirection(V());
    // 準心附近的目標：輕輕吸過去
    let best = .05, snap = null; const near = (p, w = 1) => { const q = p.clone().sub(o), L = q.length(), a = Math.acos(clamp(q.dot(d) / L, -1, 1)) * w; if (a < best && L > 5) { best = a; snap = p.clone(); } };
    if (H.stun <= 0 && G.hound.root.visible) near(eye, .8); for (const f of foes) if (f.live && !f.dead) near(_c.copy(f.m.root.position).setY(f.m.root.position.y + 1.1)); for (const x of set.list) if (x.live && x.kind === 't' && Math.abs(x.s - car.s) < 160) near(pos(x.s, x.u, 1.8, _c));
    const r = trace(o, snap ? snap.clone().sub(o).normalize() : d); target = snap ? r.what?.k : null;
    if (snap) aim.copy(snap); else aim.copy(o).addScaledVector(d, r.t);
    if (!(K.has('M0') || K.has('Tfire')) || fire > 0 || car.fall || G.player.dead) return;
    fire = .078; shotN = 1; const m = model.muzzle.getWorldPosition(V()), dir = aim.clone().sub(m).normalize(); dir.x += rr(-.006, .006); dir.y += rr(-.006, .006); dir.z += rr(-.006, .006);
    const h = trace(m, dir), end = m.clone().addScaledVector(dir, h.t); G.fx.muzzle(m, dir, [6, 3, .9], true); G.fx.beams.push({ a: m.clone(), b: end.clone(), t: 0, life: .075, w: .034, c: [6, 3.4, 1] }); G.audio.mg?.(m); shake = Math.max(shake, .12); G.stats.shots++; G.lastShot = G.t;
    const w = h.what; if (!w) return; const nrm = dir.clone().negate(); if (w.k === 'road') { G.fx.impact(end, UP, 'concrete', [2, 1.2, .5], .8); return; }
    G.fx.impact(end, nrm, 'metal', w.k === 'eye' ? [6, 1.4, .4] : [4, 2, .7], w.k === 'eye' ? 1.8 : 1); if (Math.random() < .3) G.audio.hit(end, 'metal'); G.stats.hits++;
    if (w.k === 'eye') { G.hud.marker('head'); if ((H.hp -= 7) <= 0) stun(3.4, '打瞎了'); }
    else if (w.k === 'foe') { G.hud.marker('hit'); if ((w.f.hp -= 9) <= 0) wreckFoe(w.f); }
    else if (w.k === 'thing') { G.hud.marker('hit'); if (['c', 't'].includes(w.o.kind) && (w.o.hp -= 9) <= 0) { if (w.o.kind === 't') blow(w.o); else { boom(end, 1.5); set.toss(w.o, 4, rr(-3, 3), 1.3); } } } else G.hud.marker('armor');
  }

  // ---------------- 每一幀
  function step(dt, g, input) {
    const c = g.railInput || {}; t += dt; cam.yaw = wrap(cam.yaw - (c.lookX || 0)); cam.pitch = clamp(cam.pitch - (c.lookY || 0), -.42, .5); shake *= Math.exp(-4.5 * dt); hurtFx = Math.max(0, hurtFx - dt * 2);
    if (out) { ending(dt, g); return; }
    const K = input?.keys, dead = g.player.dead, ctl = dead ? { steer: 0, brake: true } : { steer: c.mx || 0, boost: !!(K && (K.has('ShiftLeft') || K.has('ShiftRight') || K.has('Tboost')) || c.sprint), brake: (c.my || 0) < -.3 };
    if (dropT > 0) { dropT -= dt; fade('#000', clamp(dropT * 4, 0, 1)); } else if (t < .6) fade('#000', 1 - t / .6); else if (!bootT) fade('#000', 0);
    let left = dt; while (left > 1e-4 && !out) {
      const h = Math.min(left, 1 / 60); left -= h; const e = drive(car, ctl, h, set.list, up);
      if (e.hit) crash(e.hit);
      if (e.scrape) { if (e.scrape > 6) { hurt(3, model.root.position); shake = Math.max(shake, .6); } scrape = .12; }
      if (e.jump) { slow = .38; slowT = .6; G.audio.jump?.(); }
      if (e.land > 1) { const p = pos(car.s, car.u, .2, V()); shake = Math.max(shake, e.land / 10); G.audio.impact(p, 'metal'); G.audio.explosion(p, .22); G.fx.spray(p, UP, 26, [5, 2.4, .7]); dust(p, 4, 8); }
      if (e.drop) { hurt(34, model.root.position); if (!g.player.dead) { let s = car.s + 12; while (deck(s, 0, up) === null || deck(s + 26, 0, up) === null || deck(s, 0, up) > 0) s += 6; const v = newCar(s, 0); v.v = 30; car = v; dropT = .55; for (const o of set.list) if (o.live && o.s > s - 8 && o.s < s + 45) set.remove(o); H.gap = Math.max(H.gap, 48); H.s = Math.min(H.s, s - 48); H.hop = null; cam.yaw = 0; cam.pitch = -.12; } }
    }
    if (dead && car.v > 1) car.v *= Math.exp(-1.6 * dt);
    place(dt); while (beat >= 0 && beat < BEATS.length && car.s > BEATS[beat][0]) event(BEATS[beat++]);
    hound(dt); foes.forEach((f, i) => { if (f.live) foe(f, dt, i); }); set.tick(dt, broke); effects(dt, ctl); gun(dt, input);
    strip.visible = lane.on > 0; if (strip.visible) band();
    if (check < CHECKS.length - 1 && car.s > CHECKS[check + 1] && !car.air) { check++; g.journeyState.road = check; keep(g); }
    if (car.s >= END - 1 && !g.player.dead) { out = .001; car.air = true; car.vy = Math.max(car.vy, 11); car.v = Math.max(car.v, 38); lane.on = 0; strip.visible = false; slow = .3; }
    // 慢動作
    if (slowT > 0) slowT -= dt / Math.max(.2, slow); else slow += (1 - slow) * damp(5, dt);
  }
  // 存檔時主角記在停車的地方，讀檔才不會落在地圖外
  function keep(g) { const p = g.player.pos, x = p.x, y = p.y, z = p.z; p.set(PARK[0] - 3, PARK[2], PARK[1]); g.saveJourney(); p.set(x, y, z); }
  function band() {
    const m = strip.material.uniforms; m.t.value = t; m.k.value = lane.kind === 'slam' ? .9 : .5 + .5 * Math.sin(t * 26) * clamp(1 - lane.t, 0, 1); const a = strip.geometry.attributes.position, w = lane.kind === 'slam' ? 4 : 2.1; let i = 0;
    for (let k = 0; k <= 24; k++) for (const s of [-1, 1]) { const q = lane.s + (k / 24 - .5) * lane.len; at(q, clamp(lane.u + s * -w, -7.6, 7.6), _o); a.setXYZ(i++, _o.x, _o.y + .07 + (deck(q, lane.u, up) || 0), _o.z); } a.needsUpdate = true;
  }
  function effects(dt, ctl) {
    const p = model.root.position, back = pos(car.s - 2.2, car.u, .3 + car.y, _a);
    if (!car.air && (Math.abs(car.w) > 9 || ctl.brake || car.boosting) && Math.random() < dt * 40) G.fx.smoke.add({ p: back.clone().add(V(rr(-.8, .8), 0, rr(-.8, .8))), v: V(rr(-1, 1), rr(.3, 1), rr(-1, 1)), t: 0, life: rr(.5, 1), s0: .25, s1: rr(1, 1.8), a: .26, c: new THREE.Color(.62, .6, .56), drag: 2, rise: .3 });
    if (car.boosting) for (let i = 0; i < 2; i++) { pos(car.s - 2.6, car.u + (i ? .5 : -.5), .55 + car.y, _a); G.fx.flare(_a, new THREE.Color(1, 2.6, 5), .42, .07); }
    if (scrape > 0) { scrape -= dt; const s = Math.sign(car.u); pos(car.s + rr(-2, 2), s * 7.7, .7, _a); G.fx.spray(_a, V(0, 1, 0), 5, [5, 2.6, .8]); if (Math.random() < dt * 8) G.audio.impact(_a, 'metal'); }
    // 迎面的風絲
    if (car.v > 40 && (windT -= dt) < 0) { windT = .03; const a = rr(0, 6.283), r = rr(3, 7); pos(car.s + rr(16, 34), car.u + Math.cos(a) * r, 2.4 + Math.abs(Math.sin(a)) * r * .7, _a); _b.set(-Math.sin(_w.yaw), 0, -Math.cos(_w.yaw)).multiplyScalar(car.v * .9); G.fx.spark(_a, _b.clone(), .22, .012, [.55, .62, .7], 0, 0); }
    G.audio.vehicleLoop?.('escape', p, 'apc', clamp(.35 + car.v / 60 + (car.boosting ? .3 : 0), 0, 1)); if (car.boosting) G.audio.vehicleLoop?.('escape-b', p, 'jet', .35);
    // 城裡還在打：遠處一直有東西炸開
    if ((boomT -= dt) < 0) { boomT = rr(1.6, 3.6); const s = car.s + rr(120, 320), side = car.s > 2700 ? (Math.random() < .5 ? -1 : 1) * rr(70, 160) : -rr(60, 170); pos(s, side, 0, _a); _a.y = Math.max(1, G.world.height(_a.x, _a.z)) + (car.s > 2700 ? 0 : rr(4, 26)); if (s < END) { G.fx.explode(_a.clone(), rr(3, 6)); G.audio.explosion(_a, .5); } }
    if (Math.random() < dt * 5) for (const o of set.list) if (o.live && o.kind === 'c' && o.at % 3 === 0 && o.s > car.s && o.s < car.s + 140) { pos(o.s + 1.4, o.u, 1.1, _a); G.fx.smoke.add({ p: _a.clone(), v: V(rr(.4, 1.2), rr(1.4, 2.4), rr(-.4, .4)), t: 0, life: rr(1.6, 2.6), s0: .3, s1: rr(1.6, 2.6), a: .5, c: new THREE.Color(.07, .065, .06), heat: Math.random() < .3, drag: .6, rise: 1.2 }); }
  }
  // 最後一跳：慢動作、從側面看，獨眼撲空掉進海裡
  function ending(dt, g) {
    const was = out; out += dt / Math.max(.2, slow); slow += ((out < 2.7 ? .3 : 1) - slow) * damp(6, dt); const h = G.hound;
    if (was < .01) { H.hop = null; H.stun = 0; if (h.eye) h.eye.visible = true; H.from = pos(Math.max(H.s, END - 62), H.u * .3, 0, V()); H.fly = 0; for (let i = Math.floor(END / SPAN) - 5; i <= Math.floor(END / SPAN); i++) set.drop(i, .1 + (i % 5) * .12); }
    car.vy -= CAR.g * .8 * dt; car.y += car.vy * dt; car.s += car.v * dt; place(dt); set.tick(dt, broke); effects(dt, {});
    H.fly += dt; const k = H.fly / 1.05, reachK = clamp((H.fly - .1) * 2.4, 0, 1) * clamp((1.15 - H.fly) * 5, 0, 1); const e = pos(car.s - 8.5, car.u * .5, 0, _d); const p = V().lerpVectors(H.from, e, Math.min(k, 1)); p.y = lerp(H.from.y, model.root.position.y - 13.5, Math.min(1, k)) + 9 * 4 * Math.min(1, k) * (1 - Math.min(1, k)) * .4 - Math.max(0, H.fly - 1.0) ** 2 * 15;
    vel.subVectors(p, h.root.position).divideScalar(Math.max(dt, .001)); if (vel.length() > 60) vel.setLength(60); h.root.position.copy(p);
    h.animate(dt, { vel, grounded: false, boost: .8, torsoYaw: _w.yaw, pitch: .3, thrust: H.fly < .8 ? 1 : 0, aim: null, lookAt: G.playerEye, lean: .35 }); fist.copy(model.root.position); fist.y -= .6; if (reachK > .01) { reach(h, 'R', fist, reachK); }
    h.root.updateMatrixWorld(true); (h.eye || h.bones.head).getWorldPosition(eye); light.draw(eye, look.copy(model.root.position), eye.distanceTo(model.root.position), 1, 1, G.camera);
    fade('#fff', clamp((out - 3) / .5, 0, 1)); if (out > 3.7) land2(g);
  }
  function land2(g) {
    show(false); live = false; out = 0; slow = 1; light.off(); G.hound.root.visible = false; H.mode = 'off'; g.player.frozen = false; g.player.reset?.(V(YARD[0], 0, YARD[1]), Math.PI * 1.12); g.playerEye.copy(g.player.eye || g.player.pos); finished = true; delete g.journeyState.road; gone = .001; yard();
    const p = V(WRECK[0], .8, WRECK[1]); boom(p, 1.5); G.shake(1.2); G.audio.collapse?.(p, .8, 1.2);
  }
  function update(dt, g, done, input) {
    G = g; checkS = 0;
    if (!set) { if (done.has('J1') && !done.has('J3') && !finished) { g.player.reset(V(YARD[0], 0, YARD[1]), Math.PI); finished = true; } return; }   // 畫不出來的環境直接到貨場
    if (bootT) { bootT += dt; fade('#000', clamp(bootT * 3, 0, 1)); if (bootT > .55) { bootT = 0; light.off(); start(0); } return; }
    if (live) { step(dt, g, input); return; }
    if (!done.has('J1')) bridge(dt, done);
    if (gone) { gone += dt; fade('#fff', clamp(1.3 - gone * .9, 0, 1)); if (gone > 1.6) { gone = 0; fade('#fff', 0); g.hud.say(ME, '……活著。', 1.8, true); } }
    if (wreck?.root.visible && Math.random() < dt * 9 && g.player.pos.distanceTo(wreck.root.position) < 50) g.fx.smoke.add({ p: V(WRECK[0] + rr(-.6, .6), 1.2, WRECK[1] + rr(-.6, .6)), v: V(rr(.2, .7), rr(1.2, 2.2), 0), t: 0, life: rr(1.6, 2.8), s0: .3, s1: rr(1.5, 2.6), a: .5, c: new THREE.Color(.07, .065, .06), heat: Math.random() < .35, drag: .7, rise: 1.1 });
  }
  // ---- 鏡頭：車尾後上方；最後一跳換到側面
  const camP = V(), camL = V();
  function camera(c, dt) {
    if (!live) return; const m = model.root.position, yaw = _w.yaw + cam.yaw, sp = clamp((car.v - 20) / 30, 0, 1);
    if (out) { const k = clamp(out / .5, 0, 1), a = _w.yaw + Math.PI - .95 * k - out * .1; camP.set(m.x + Math.sin(a) * 15, m.y + 1.5 + k, m.z + Math.cos(a) * 15); c.position.lerp(camP, k < 1 ? damp(9, dt) : 1); camL.copy(m).lerp(eye, .34); c.lookAt(camL); c.fov += (58 - c.fov) * damp(5, dt); c.updateProjectionMatrix(); c.updateMatrixWorld(); return; }
    const cp = Math.cos(cam.pitch), dist = 7.9 + sp * .9; camL.set(Math.sin(yaw) * cp, Math.sin(cam.pitch), Math.cos(yaw) * cp); camP.copy(m); camP.y += 2.95; camP.addScaledVector(camL, -dist); const f = deck(car.s - 8, car.u, up); camP.y = Math.max(camP.y, _w.y + (f || 0) + .7);
    const j = shake * .11 + sp * .012; c.position.set(camP.x + rr(-j, j), camP.y + rr(-j, j), camP.z + rr(-j, j)); c.up.set(0, 1, 0); c.lookAt(camP.x + camL.x * 10, camP.y + camL.y * 10, camP.z + camL.z * 10); c.rotateZ(-roll * .35 + rr(-1, 1) * shake * .008);
    const fov = 64 + sp * 8 + (car.boosting ? 9 : 0); c.fov = dt ? c.fov + (fov - c.fov) * damp(5, dt) : fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  // ---- 後照鏡：每兩幀畫一次
  function mirror(renderer, scene) {
    if (!glass) return; const on = live && !out && Math.cos(cam.yaw) > -.2 && !G.player.dead; glass.visible = on; if (!on || frame++ % 2) return;
    pos(car.s - 1.6, car.u, car.y + 3.1, mirrorCam.position); mirrorCam.lookAt(pos(car.s - 50, 0, 9.2, _a)); mirrorCam.updateMatrixWorld(); const back = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; model.root.visible = false; const w = strip.visible; strip.visible = false;
    try { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mirrorCam); } finally { renderer.setRenderTarget(back); renderer.shadowMap.autoUpdate = au; model.root.visible = true; strip.visible = w; }
  }
  // 速度感：畫面邊緣拉出一點模糊
  const blur = () => live && !out ? clamp((car.v - 30) / 90, 0, .1) + (car.boosting ? .2 : 0) : out ? .06 : 0;
  // ---- 畫面：準心、衝刺條。沒有字
  function draw(hud, W, HH, dt) {
    const x = hud.x, cx = W / 2, cy = HH / 2; if (out || G.player.dead) return; const on = target === 'eye' || target === 'foe' || target === 'thing', g = 7 + shotN * 5;
    x.save(); x.lineWidth = 2; x.strokeStyle = on ? '#ff6a3d' : 'rgba(240,248,250,.92)'; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 3; x.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(cx + a * g, cy + b * g); x.lineTo(cx + a * (g + 9), cy + b * (g + 9)); } x.stroke(); x.fillStyle = x.strokeStyle; x.fillRect(cx - 1.2, cy - 1.2, 2.4, 2.4);
    const w = 190, bx = cx - w / 2, by = HH - (hud.touchLayout ? 20 : 34); x.shadowBlur = 0; x.fillStyle = 'rgba(4,9,12,.55)'; x.fillRect(bx - 2, by - 2, w + 4, 9); x.fillStyle = car.boosting ? '#ffb347' : car.boost > .12 ? '#7ff3ff' : '#69767c'; x.fillRect(bx, by, w * car.boost, 5);
    if (t < 9 && check === 0) { x.globalAlpha = clamp(9 - t, 0, 1) * clamp(t * 2, 0, 1); x.font = '600 17px "Zen Kaku Gothic New","Noto Sans TC",sans-serif'; x.textAlign = 'center'; x.shadowBlur = 4; x.fillStyle = '#f1f6f7'; x.fillText('A D 閃　Shift 衝　左鍵 開槍', cx, by - 16); }
    x.restore(); if (hud.hit > 0) hud._confirm(cx, cy); hud.hit = Math.max(0, hud.hit - dt); 
  }
  const api = { reset, hide, prepare, prime, update, camera, mirror, blur, draw, board, get active() { return live; }, get booting() { return bootT > 0; }, get timeScale() { return live ? slow : 1; }, get finished() { return finished; }, get car() { return car; }, get set() { return set; }, get hound() { return H; }, get foes() { return foes; }, get lane() { return lane; }, get up() { return up; }, seek(s) { start(Math.max(0, CHECKS.filter((c) => c <= s).length - 1)); car.s = s; car.v = 36; H.s = s - 50; beat = BEATS.findIndex((b) => b[0] > s); if (beat < 0) beat = BEATS.length; for (const o of set.list) if (o.s < s) set.remove(o); set.tick(0, () => {}); } };
  return api;
}
