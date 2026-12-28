// 第一章：夜裡潛入港口。背後貼近＝無聲解決；解決一個後時間變慢，趁還沒人發現把旁邊的一起打掉。
// 這裡管：倉庫斷電、手電筒、探照燈、誰看得到你、無聲解決的動作、連殺、無線電後的警報。
import * as THREE from 'three';
import { createTorches, BEAM } from '../zero/torches.mjs';
import { TOWER, FUSE } from './night-yard.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const _a = V(), _b = V(), _c = V();
export const WARE = { x0: -208.4, x1: -151.6, z0: -205.4, z1: -129.6 };           // 倉庫：關燈的範圍
export const CHAIN = { t: 2.3, more: 1.3, cap: 2.8, slow: .16, range: 34 };        // 連殺：幾秒、每多一個加幾秒、時間多慢、多遠
export const TAKE = { range: 2.5, grab: .3, snap: .5, end: .78 };                  // 無聲解決：多近、抓住、下手、放手
export const inWare = (p) => p.x > WARE.x0 && p.x < WARE.x1 && p.z > WARE.z0 && p.z < WARE.z1 && p.y < 8;
// 敵人看得到多遠：lit＝玩家站在燈下，dark＝在斷電的倉庫裡，front＝在他正前方（手電筒照得到）
export const nightSight = ({ lit, dark, crouch, front, combat }) => combat ? 48 : lit ? (crouch ? 17 : 26) : front ? (crouch ? 9 : BEAM) : dark ? (crouch ? 2.6 : 5) : crouch ? 5.5 : 11;
// 探照燈一路照過去的點 [x, z, 停幾秒]
export const SWEEP = [[-181, -124, 1.1], [-196, -112, .8], [-181.5, -103, 1.2], [-170, -92, .8], [-188, -91, 1.2], [-171, -114, .9]];

function searchlight(scene) {
  const lamp = new THREE.SpotLight(0xdfeaff, 0, 95, .15, .38, 1.35); lamp.name = '探照燈'; lamp.visible = false; lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.camera.near = 2; lamp.shadow.camera.far = 95; lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .03; lamp.shadow.autoUpdate = false;
  scene.add(lamp, lamp.target);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } },
    vertexShader: 'varying float vL;varying float vF;varying vec3 vW;void main(){vL=position.z;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 p=viewMatrix*w;vec3 n=normalize(mat3(modelViewMatrix)*vec3(position.xy,0.));vF=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float vL;varying float vF;varying vec3 vW;uniform float k,t;void main(){float m=.82+.18*sin(vW.x*.7+t*.6)*sin(vW.z*.5-t*.4);float a=k*.34*pow(vF,1.7)*mix(1.,.16,sqrt(vL))*smoothstep(1.,.86,vL)*m;gl_FragColor=vec4(vec3(.8,.9,1.)*a,a);}' });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1, .16, 1, 36, 6, true).rotateX(Math.PI / 2).translate(0, 0, .5), mat); cone.name = '探照燈光束'; cone.frustumCulled = false; cone.userData.noAO = true; cone.renderOrder = 6; cone.visible = false;
  // 燈頭：鼓形外殼、鏡面、支架
  const head = new THREE.Group(), shell = new THREE.MeshStandardMaterial({ color: 0x1c2326, roughness: .5, metalness: .65 }), glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 11, 13) });
  const add = (g, m, f = (o) => o) => { const o = f(new THREE.Mesh(g, m)); head.add(o); return o; };
  add(new THREE.CylinderGeometry(.46, .34, .62, 28).rotateX(Math.PI / 2), shell); add(new THREE.TorusGeometry(.46, .035, 8, 28), shell, (o) => { o.position.z = .31; return o; });
  for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(.02, .5, .03), shell, (o) => { o.position.set(i * .16, 0, .33); return o; });
  add(new THREE.BoxGeometry(.05, .8, .12), shell, (o) => { o.position.set(-.52, -.2, 0); return o; }); add(new THREE.BoxGeometry(.05, .8, .12), shell, (o) => { o.position.set(.52, -.2, 0); return o; });
  const lens = add(new THREE.CircleGeometry(.43, 28), glass, (o) => { o.position.z = .315; return o; });
  head.position.set(TOWER.lx, TOWER.lamp, TOWER.lz); scene.add(head, cone);
  return { lamp, cone, head, lens, mat };
}

export function createNight(scene, solid, lights) {
  const crew = createTorches(scene, lights), beam = searchlight(scene), mine = lights.filter((L) => inWare(L.p)).map((L) => [L, L.i]);
  const at = V(-181, 0, -124), aim = V(-181, 0, -124), watch = [];
  let G = null, on = false, level = 0, want = 0, flick = 0, t = 0, leg = 0, hold = 0, caught = 0, power = 0, take = null, chain = null, lampBox = null, broken = false, shown = false, streak = 0;
  const st = () => G.journeyState;
  // 貼圖插槽有限：探照燈要有影子，這一章月光就不投影
  function spot(g, k) { beam.lamp.visible = k; if (g?.world?.sun) g.world.sun.castShadow = !k; }
  const quiet = () => on && !st().alarm;
  const operator = () => G.enemies.find((e) => !e.dead && e.def?.lamp);
  // 站在燈下：探照燈照著，或工作燈五公尺內
  function lit() {
    const p = G.player.pos; if (caught > .12) return true; if (level > .5 && inWare(p)) return false;
    if (p.x > -149 && p.x < -113 && p.z > -122 && p.z < -78) return true;
    for (const L of lights) if (L.i > 30 && Math.hypot(L.p.x - p.x, L.p.z - p.z) < 5) return true;
    return false;
  }
  function sight(e, dot, range) {
    if (!quiet()) return range; if (take || chain || e.held) return 0;
    return Math.min(range, nightSight({ lit: isLit, dark: level > .5 && inWare(G.player.pos), crouch: G.player.crouchK > .5, front: dot > .9, combat: e.state === 'combat' }));
  }
  let isLit = false, litT = 0;
  const box = (k) => { const v = G.lightVolume; if (v?.knob) { Object.assign(v.dark, { x: WARE.x0, y: WARE.x1, z: WARE.z0, w: WARE.z1 }); v.knob.z = k * .5; } for (const [L, i] of mine) L.i = i * (1 - k); };

  function reset(g, n, done) {
    G = g; if (on) hide(); if (n !== 1) return; on = true; spot(g, true); const s = st();
    level = want = s.dark ? 1 : 0; box(level); t = flick = caught = hold = leg = streak = 0; take = chain = null; broken = !!s.lampOut; power = broken || s.alarm ? 0 : 1; shown = false; watch.length = 0;
    beam.head.visible = true; beam.lens.visible = power > 0; G.dark = { sight, dazzle: () => 1 }; G.vm?.suppress(true); hush(!s.alarm);
    if (!lampBox) lampBox = solid.add({ x0: TOWER.lx - .5, x1: TOWER.lx + .5, y0: TOWER.lamp - .45, y1: TOWER.lamp + .45, z0: TOWER.lz - .5, z1: TOWER.lz + .5, mat: 'glass', noMove: true, noFloor: true });
    lampBox.dead = false; lampBox.obj = null;
  }
  function hush(k) { G.loud = k ? 6 : undefined; G.audio.hushed = k; }
  function hide() {
    if (!on) return; on = false; spot(G, false); level = want = 0; box(0); crew.off(); beam.cone.visible = beam.head.visible = false; beam.lamp.intensity = 0; beam.lamp.shadow.autoUpdate = false;
    if (lampBox) lampBox.dead = true; if (take) release(); chain = null; G.dark = null; G.loud = undefined; G.audio.hushed = false; G.vm?.suppress(false); watch.length = 0;
  }
  function act(event) {
    const s = st();
    if (event === 'lightsOff' && !s.dark) {
      s.dark = true; want = 1; flick = .7; const p = V(FUSE[0], 1.3, FUSE[1]); G.audio.door(p); G.audio.shieldBreak?.(); G.fx.flash(p.clone().add(V(0, .4, .5)), new THREE.Color(.5, .8, 1), 60, 9, .25); G.shake(.2);
      // 最近的兩個走過來看
      const near = G.enemies.filter((e) => !e.dead && inWare(e.pos) && e.pos.y < 2).sort((a, b) => a.pos.distanceToSquared(p) - b.pos.distanceToSquared(p)).slice(0, 2);
      near.forEach((e, i) => e.alert(V(p.x + 2 + i * 2.5, 0, p.z + 3.2 + i * 3), .45));
    }
    if (event === 'radio' && !s.alarm) { s.alarm = true; hush(false); power = 0; }
  }

  // ---- 背後貼近：抓住、下手、放下
  const unaware = (e) => e.s && !e.dead && !e.held && e.state !== 'combat' && !e.riding;
  function ready() {
    if (!quiet() || take || G.scout?.active || G.player.dead) return null;
    const P = G.player, sx = Math.sin(P.yaw), sz = Math.cos(P.yaw); let best = null, bd = TAKE.range;
    for (const e of G.enemies) {
      if (!unaware(e) || Math.abs(e.pos.y - P.pos.y) > 1.1) continue; const x = e.pos.x - P.pos.x, z = e.pos.z - P.pos.z, d = Math.hypot(x, z); if (d > bd || d > .01 && (x * sx + z * sz) / d < .72) continue;
      // 從正面走過去、他已經起疑：不算
      if (e.sees && e.aware > .45 && Math.cos(e.s.aimYaw) * -z + Math.sin(e.s.aimYaw) * -x > d * .5) continue;
      if (d > .5 && G.solid.ray(_a.set(P.pos.x, P.pos.y + 1.2, P.pos.z), _b.set(x / d, 0, z / d), d - .3)) continue;
      bd = d; best = e;
    }
    return best;
  }
  function silent() {   // Brawl 按下開火時先問這裡
    const e = ready(); if (!e) return false;
    take = { e, t: 0, done: false }; e.held = true; e.sees = false; e.aware = 0; G.player.frozen = true; G.player.vel.set(0, 0, 0); G.vm?.hush(TAKE.end); chain = null; G.audio.throw?.(); return true;
  }
  function release() { if (!take) return; if (take.e && !take.e.dead) take.e.held = false; take = null; G.player.frozen = false; }
  function stepTake(dt) {
    const { e } = take, P = G.player, q = take; if (P.dead) return release(); const t0 = q.t; q.t += dt;
    const x = e.pos.x - P.pos.x, z = e.pos.z - P.pos.z, d = Math.hypot(x, z) || 1, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), k = 1 - Math.exp(-15 * dt);
    P.yaw += wrap(Math.atan2(x, z) - P.yaw) * k; P.pitch += (-.1 - P.pitch) * k;
    if (!e.dead) {
      const r = q.t < TAKE.grab ? .78 : .6; e.pos.x += (P.pos.x + x / d * r - e.pos.x) * k; e.pos.z += (P.pos.z + z / d * r - e.pos.z) * k; e.pos.y = P.pos.y;
      e.s.vel.set(0, 0, 0); e.s.yaw = e.s.aimYaw = e.s.aimYaw + wrap(P.yaw + .12 - e.s.aimYaw) * k; e.s.aimPitch = Math.min(.5, q.t * 1.3); e.s.mode = 'patrol'; e.s.crouchT = q.t > TAKE.grab ? .34 : .1;
    }
    if (t0 < TAKE.grab && q.t >= TAKE.grab) { G.audio.hit(e.s.headPos(V()), 'body'); G.shake(.14); }
    if (!q.done && q.t >= TAKE.snap) {
      q.done = true; e.held = false; G.audio.hitmark('kill'); G.audio.hit(e.s.headPos(V()), 'head'); G.shake(.32); G.stats.kills++; G.stats.hits++; G.stats.shots++; G.lastHit = G.t; G.hud.marker('kill');
      e.damage(9999, _a.set(x / d * .12 + Math.cos(P.yaw) * .1, -.4, z / d * .12 - Math.sin(P.yaw) * .1).clone(), 'head', P.pos);
    }
    if (q.t >= TAKE.end) { release(); streak = 1; const m = marks(); if (m.length) { chain = { t: CHAIN.t, marks: m }; G.audio.heartbeat?.(G.playerEye.clone()); } }
  }
  // 連殺時標出來的人：還沒發現你、這個位置打得到
  function marks() {
    const out = []; for (const e of G.enemies) { if (!unaware(e)) continue; const h = e.s.headPos(V()); if (h.distanceTo(G.playerEye) < CHAIN.range && G.solid.sees(G.playerEye, h)) out.push(e); }
    return out;
  }
  // 子彈：連殺中往標出來的頭靠；沒發現你的人一槍倒
  function aimAt(d, eye) {
    if (!chain) return; let best = null, bd = Math.cos(.115); for (const e of chain.marks) { if (e.dead) continue; const h = e.s.headPos(_a).sub(eye).normalize(), c = h.dot(d); if (c > bd) { bd = c; best = _c.copy(h); } } if (best) d.copy(best);
  }
  function sneak(e, dmg, part) { return quiet() && e.s && e.state !== 'combat' ? part === 'limb' && !chain ? dmg * 1.6 : 9999 : dmg; }
  function killed(e) {
    if (!on || !e.s) return; if (chain) { streak++; chain.t = Math.min(CHAIN.cap, chain.t + CHAIN.more); G.hud.note('連殺 ×' + streak, '#ff6a4a'); chain.marks = marks(); if (!chain.marks.length) chain.t = Math.min(chain.t, .5); }
  }

  // ---- 探照燈：有人操作才會動；照到你超過半秒就全場發現
  function sweep(dt) {
    const s = st(), man = operator(), running = power > 0 && !broken; let k = running ? 1 : 0;
    beam.lamp.intensity += ((running ? 2600 : 0) - beam.lamp.intensity) * (1 - Math.exp(-9 * dt)); if (beam.lamp.intensity < 2) beam.lamp.intensity = 0;
    const near = G.player.pos.z > -133 || G.scout?.active; beam.lamp.shadow.autoUpdate = beam.lamp.intensity > 0 && near; beam.lens.visible = running;
    if (man) {
      const w = SWEEP[leg % SWEEP.length], hot = man.state === 'combat';
      if (hot) aim.copy(man.lastSeen); else if (caught > .1) aim.lerp(G.player.pos, 1 - Math.exp(-3 * dt));
      else { aim.set(w[0], 0, w[1]); if (at.distanceTo(aim) < .8 && (hold += dt) > w[2]) { hold = 0; leg++; } }
      _a.subVectors(aim, at).setY(0); const d = _a.length(), v = hot ? 16 : caught > .1 ? 7 : 5.6; if (d > .02) at.addScaledVector(_a.divideScalar(d), Math.min(d, v * dt));
    } else if (running && G.t - bornT > 1 && G.enemies.every((e) => !e.def?.lamp || e.dead)) at.lerp(_a.set(-222, 0, -60), 1 - Math.exp(-.5 * dt));   // 沒人顧：燈自己歪掉
    const from = beam.head.position; _b.set(at.x, .2, at.z).sub(from); const L = _b.length(); _b.divideScalar(L); beam.head.lookAt(at.x, .2, at.z);
    beam.lamp.position.copy(from).addScaledVector(_b, .4); beam.lamp.target.position.set(at.x, .2, at.z); beam.lamp.target.updateMatrixWorld();
    const h = G.solid.ray(_c.copy(from).addScaledVector(_b, 1), _b, L + 6), len = h ? h.t + 1 : L; const r = Math.tan(.15) * len;
    beam.cone.position.copy(from).addScaledVector(_b, .33); beam.cone.quaternion.copy(beam.head.quaternion); beam.cone.scale.set(r, r, len); beam.mat.uniforms.k.value = beam.lamp.intensity / 2600; beam.mat.uniforms.t.value = t; beam.cone.visible = beam.lamp.intensity > 0;
    // 照到玩家了嗎
    const P = G.player; _a.set(P.pos.x, P.pos.y + (P.crouchK > .5 ? .8 : 1.3), P.pos.z).sub(from); const D = _a.length(); _a.divideScalar(D);
    const hit = running && man && !take && !chain && !P.dead && _a.dot(_b) > Math.cos(.135) && G.solid.sees(_c.copy(from).addScaledVector(_a, 1.2), P.crouchK > .5 ? V(P.pos.x, P.pos.y + .8, P.pos.z) : G.playerEye);
    caught = clamp(caught + dt * (hit ? 1 : -1.6), 0, 1); if (caught > .1) watch.push({ x: from.x, z: from.z, k: caught / .62 });
    if (man && caught > .62 && man.state !== 'combat') { G.audio.alarm?.(true); setTimeout(() => { if (!st().alarm) G.audio.alarm?.(false); }, 2600); for (const e of G.enemies) if (!e.dead && e.pos.z > -131 && e.pos.x < -148) e.alert(P.pos, 1); }
  }
  let bornT = 0;

  function update(dt, g, n, done) {
    G = g; if (!on) return; const s = st(), P = G.player; t += dt; if (!bornT) bornT = G.t; flick = Math.max(0, flick - dt); watch.length = 0;
    level += (want - level) * (1 - Math.exp(-9 * dt)); box(flick > 0 ? clamp(want - (Math.sin(t * 53) > .1 ? .85 : 0), 0, 1) : level);
    if (lampBox.dead === false && !broken && !lampBox.obj && G.destruct) lampBox.obj = lampObj();
    litT -= dt; if (litT <= 0) { litT = .15; isLit = lit(); }
    if (take) stepTake(dt); else if (chain) { chain.t -= dt / CHAIN.slow; if (chain.t <= 0 || P.dead || G.scout?.active) { chain = null; } }
    sweep(dt);
    crew.update(dt, G, s.alarm ? .5 : 1, (e) => !e.held && e.type !== 'shield' && !e.def?.lamp);
    // 誰快發現你了：準心旁的短弧
    if (quiet()) for (const e of G.enemies) if (!e.dead && e.s && e.state !== 'combat' && e.sees && e.aware > .12) watch.push({ x: e.pos.x, z: e.pos.z, k: e.aware });
  }
  // 燈泡打得破
  const lampObj = () => ({ kind: 'surface', alive: true, hp: 1, pos: beam.head.position, box: lampBox, boxes: [lampBox], surface: { kind: 'glass', bounds: { x0: TOWER.lx - .4, x1: TOWER.lx + .4, y0: TOWER.lamp - .4, y1: TOWER.lamp + .4, z0: TOWER.lz - .4, z1: TOWER.lz + .4, mat: 'glass' }, hide() { broken = true; st().lampOut = true; G.fx.flash(beam.head.position, new THREE.Color(.8, .9, 1), 200, 20, .3); } } });
  function assist(input) {
    if (!quiet() || G.player.dead) return; const e = ready(); if (!e) return;
    G.hud.prompt = (input?.touch?.on ? '點射擊' : '左鍵') + '　無聲解決';
  }
  return {
    reset, update, hide, act, silent, assist, aim: aimAt, sneak, killed, ready, watch,
    get timeScale() { return chain ? CHAIN.slow : take && take.t > TAKE.grab ? .7 : 1; }, get gunTime() { return chain ? 3.2 : 1; },
    get chain() { return chain; }, get taking() { return !!take; }, get streak() { return streak; }, get level() { return level; }, get caught() { return caught; }, get on() { return on; }, get quiet() { return on && quiet(); }, beam, at,
    spot,
  };
}
