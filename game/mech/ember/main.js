// 鋼鐵黃昏 回憶篇：主程式。槍、人、敵人的腦袋都用前傳的模組；每一章自己蓋場景、自己管玩法（ch1.mjs …）
//   除錯：?ch=1 直接開章、?at=段落、?mute 靜音、?god 無敵、?fps=0 不限格數
import * as THREE from 'three';
import { titleScreen, titleType } from '../title-screen.mjs?v=5';
import { han, warmTitles } from '../chapter-card.mjs?v=4';
import { qualityLevel, pixelRatio, FrameGate } from '../runtime.js';
import { RefreshGate } from '../frame-rate.mjs';
import { releaseOnLeave } from '../leave-page.mjs';
import { LiteMode } from '../lite-mode.mjs';
import { ImageRelease } from '../image-release.mjs';
import { autoQuality, builtInGPU, gpuName } from '../auto-quality.mjs';
import { Input } from '../input.js';
import { Post } from '../post.js';
import { loadSurfaces, Solid } from '../zero/kit.js';
import { HumanKit, wrap } from '../zero/human.js';
import { ViewModel } from '../zero/viewmodel.js';
import { FXL } from '../zero/fxl.js';
import { HUD } from '../zero/hud.js';
import { Pilot } from '../zero/player.js';
import { Trooper, hearNoise } from '../zero/ai.js';
import { Contacts } from '../zero/recon.js';
import { Destruct } from '../zero/destruct.js';
import { Brawl } from '../zero/brawl.mjs?v=3';
import { Guard, Shield, ShieldYard } from '../zero/shield.mjs';
import { GunFeel } from '../zero/gunfeel.mjs';
import { ContactShadows } from '../zero/contact.mjs';
import { Models, Placer } from '../zero/models.js';
import { memoryGrade } from './stage.mjs';
import { createShots } from './shots.mjs';
import * as S from './script.mjs';

const cdn = await import('../cdn.js').then((m) => m.useCDN()).catch(() => null); if (cdn) THREE.DefaultLoadingManager.setURLModifier(cdn);
const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const key = (k) => S.SAVE_KEY + '.' + k, store = { get(k, d) { try { const v = localStorage.getItem(key(k)), n = v === null ? d : +v; return Number.isFinite(n) ? n : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(key(k), v); } catch {} } };
const loading = titleScreen(); let prog = 0; const step = (k) => { prog = Math.min(1, prog + k); loading.step(prog * .8); };

// ---------------------------------------------------------------- 畫面
const canvas = $('gl'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
releaseOnLeave(renderer, () => [scene, vScene]);
const lowGPU = builtInGPU(gpuName(renderer.getContext()), navigator.userAgent), spare = new ImageRelease(renderer, () => [scene, vScene]).early(lowGPU ? 512 : 0);
renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const FOV = 72, scene = new THREE.Scene(), vScene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, .05, 4000), vCam = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, .01, 10); camera.rotation.order = 'YXZ';
const Audio = await import('../zero/sfx.js').then((m) => m.ZeroAudio).catch((e) => { console.warn('[ember] 音效載入失敗', e); return null; });
const [surf, models, kit] = await Promise.all([
  loadSurfaces(renderer, () => step(.012)), Models.load(() => step(.008), Math.min(8, renderer.capabilities.getMaxAnisotropy())), HumanKit.load(new URL('../zero/assets/soldier.glb', import.meta.url).href).then((k) => { step(.1); return k; }),
  import('../zero/guns.js').then((m) => m.loadGuns()), import('../zero/arms.js').then((m) => m.loadArms()), import('../zero/car-models.js').then((m) => m.loadCars()), import('../zero/props.js').then((m) => m.loadPlumes()),
]);
const solid = new Solid(), fx = new FXL(scene), mute = new Proxy({}, { get: (_, k) => (k === 'ready' ? false : () => {}) }), audio = Audio ? new Audio() : mute;
const hud = new HUD($('hud'), camera), input = new Input(canvas), player = new Pilot(solid), vm = new ViewModel(kit, vScene, audio, fx, { viewCamera: vCam }), feel = new GunFeel();
const post = new Post(renderer, scene, camera, vScene, vCam), memory = memoryGrade(post);
post.aoFade?.set(28, 75); post.gtao.updateGtaoMaterial({ radius: .9, distanceExponent: 1.5, thickness: .8, scale: 1.1, distanceFallOff: 1 }); post.gtao.updatePdMaterial({ radius: 4, rings: 2, samples: 12 });

// ---------------------------------------------------------------- 遊戲狀態（敵人也讀這個）
const NADES = 3, NADE_MAX = 5;
const idleScout = { active: false, escort: false, flying: false, locked: true, exposed: 0, hitTest: () => -1 };   // 這個年代還沒有無人機
const G = {
  touch: input.touch, scene, solid, kit, audio, fx, player, vm, hud, camera, feel, scout: idleScout, t: 0, nextId: 1, enemies: [], bolts: [], grenades: [], loot: [], nadeN: NADES, playing: false,
  playerEye: V(), aimDir: V(0, 0, 1), ads: 0, diff: { acc: 1, dmg: 1 }, chapterTag: '', objText: '', objSub: '', lastHit: -99, lastShot: -99, graceT: -99, scopeRange: 0,
  stats: { shots: 0, hits: 0, kills: 0, heads: 0, taken: 0, time: 0 }, contacts: new Contacts(), fight: { at: -99, asked: -99 }, shake: (k) => feel.jolt(k),
  reconSees(a, b) { const d = b.clone().sub(a), L = d.length(); return L < .05 || !shots.ray(a, d.divideScalar(L), L - .05); },
  // 剛接觸先一個人開火，之後同時最多三個
  canShoot(e) { const f = G.fight; if (G.t < f.asked || G.t - f.asked > 7) f.at = G.t; f.asked = G.t; let n = 0; for (const o of G.enemies) if (o !== e && !o.dead && o.burst > 0 && o.sees && (!o.s || o.s.mode === 'aim')) n++; return n < (G.t - f.at < 3 ? 1 : 3); },
  bolt(p, d, speed, dmg, owner) { G.bolts.push({ p: p.clone(), dir: d.clone(), speed, dmg, owner, len: Math.min(1.85, speed * .024), w: .024, c: [4.8, 1.5, .32], life: 3, whiz: false }); },
  spawn(def) { const e = new Trooper(G, def); G.enemies.push(e); return e; }, hurt: hurtPlayer, input,
};
const yard = (G.shieldYard = new ShieldYard(scene, solid)), guard = (G.guard = new Guard({ player, vm, vScene, hud, audio, fx, yard })), brawl = (G.brawl = new Brawl({ G, player, vm, audio, fx, hud, shake: G.shake, noise: (p, r, k) => hearNoise(G, p, r, k) }));
G.onDown = (e, part) => brawl.down(e, part); const D = (G.destruct = new Destruct(G)), shots = createShots(G, { camera, models, wrap }); G.shotRay = shots.ray;
Object.assign(window, { __G: G, __renderer: renderer, __post: post, __scene: scene, __solid: solid, __memory: memory });

// ---------------------------------------------------------------- 設定
let quality = 1, stage = null; const lightest = new LiteMode(scene, { far: 220, haze: .002, grain: .08 });
function setQuality(v) {
  const level = qualityLevel(v); store.set('q', level); quality = Math.max(0, level); const sun = stage?.sun; if (sun) lightest.set(level < 0, sun);
  renderer.setPixelRatio(pixelRatio(innerWidth, innerHeight, devicePixelRatio, level)); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); post.setQuality(quality); post.bloom.enabled = level >= 0; post.gtao.enabled = quality > 1;
  if (sun) { sun.shadow.mapSize.setScalar([1024, 2048, 4096][quality]); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.needsUpdate = true; }
  renderer.shadowMap.type = quality > 0 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; fx.quality = quality;
  document.querySelectorAll('[data-q]').forEach((b) => { b.style.background = b.dataset.q === String(Math.max(-1, level)) ? 'rgba(255,214,160,.25)' : ''; });
}
const vol = $('vol'), mvol = $('mvol'), sens = $('sens'); input.sens = store.get('sens', 1); sens.value = input.sens; vol.value = store.get('vol', .8); mvol.value = store.get('mvol', .7);
const applyVol = () => { audio.setVolume(q.has('mute') ? 0 : +vol.value); audio.setMusicVolume(+mvol.value); $('volN').textContent = Math.round(vol.value * 100) + '%'; $('mvolN').textContent = Math.round(mvol.value * 100) + '%'; };
sens.addEventListener('input', () => { input.sens = +sens.value; store.set('sens', sens.value); }); vol.addEventListener('input', () => { store.set('vol', vol.value); applyVol(); }); mvol.addEventListener('input', () => { store.set('mvol', mvol.value); applyVol(); }); applyVol();
const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement, de = document.documentElement;
document.querySelectorAll('.fs').forEach((b) => { if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) b.style.display = 'none'; b.addEventListener('click', () => { try { (fsOn() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' }))?.catch?.(() => {}); } catch {} }); });
document.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.q === 'auto') speed.reset?.(); else setQuality(+b.dataset.q); }));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('blur', () => pause());
addEventListener('resize', () => { renderer.setPixelRatio(pixelRatio(innerWidth, innerHeight, devicePixelRatio, store.get('q', 1))); renderer.setSize(innerWidth, innerHeight); camera.aspect = vCam.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); vCam.updateProjectionMatrix(); post.setSize(innerWidth, innerHeight); });

// ---------------------------------------------------------------- 章節
let state = 'title', dead = false, chapter = null, chN = 0, dmgFlash = 0, titleT = 0;
const modules = { 1: () => import('./ch1.mjs'), 2: () => import('./ch2.mjs'), 3: () => import('./ch3.mjs'), 4: () => import('./ch4.mjs'), 5: () => import('./ch5.mjs') };
async function build(n) {
  if (chN === n && chapter) return; const m = await modules[n](), placer = new Placer(models, solid);
  chapter = await m.build({ G, THREE, renderer, scene, solid, surf, models: placer, kit, camera, fade: (v) => { $('fade').style.opacity = v; }, step: (k) => step(k), base: import.meta.url, vScene, post, end: finish });
  stage = chapter.stage; chN = n; placer.build(scene); for (const r of placer.reg) D.register(r.name, r.h, r.box); G.placer = placer;
  vScene.environment = stage.env.texture; fx.setFog(scene.fog.color, scene.fog.density); if (memory && chapter.memory) { memory.memTint.value.setRGB(...chapter.memory.tint); memory.memFade.value = chapter.memory.fade; }
  setQuality(store.get('q', 1)); window.__chapter = chapter;
}
function clear() {
  G.contacts.reset(); G.lastShot = G.lastHit = -99; hud.dmg.length = hud.subQ.length = hud.notes.length = hud.pins.length = 0; hud.hit = 0; hud.sub = hud.prompt = hud.obj = null; hud.clearTitle(); G.objText = G.objSub = ''; dmgFlash = 0; feel.reset(); fx.clear();
  for (const e of G.enemies) e.dispose(); for (const g of G.grenades) scene.remove(g.m); for (const L of G.loot) scene.remove(L.m);
  G.enemies.length = G.bolts.length = G.grenades.length = G.loot.length = fx.bolts.length = 0; yard.clear(); guard.clear(); brawl.reset(); crouch = false; dead = false; player.frozen = false; G.nadeN = Math.max(G.nadeN, NADES); vm.refill();
}
function begin(n, at = null) {
  clear(); G.stats = { shots: 0, hits: 0, kills: 0, heads: 0, taken: 0, time: 0 }; const C = S.CHAPTERS[n - 1];
  chapter.enter(at); G.playerEye.copy(player.eye); G.graceT = G.t + 2; if (!at) hud.title(`第 ${n} 章　${C.name}`, '', 4, true);
  state = 'play'; G.playing = true; input.enabled = true; if (!input.touch.on) input.lock(); $('touch').style.display = input.touch.on ? 'block' : 'none'; $('fade').style.opacity = 0;
}
function hurtPlayer(dmg, from) {
  if (q.has('god') || player.dead || state !== 'play') return; if (G.t < G.graceT) dmg *= .2; if (chapter.armor) dmg *= chapter.armor();
  const hp = player.damage(dmg), a = -wrap(Math.atan2(from.x - player.pos.x, from.z - player.pos.z) - player.yaw); G.stats.taken += dmg; hud.hurt(a, player.yaw, hp <= 0); dmgFlash = Math.min(1, dmgFlash + dmg / 30 + (hp > 0 ? .2 : 0)); audio.hurt(clamp(dmg / 20, .2, 1), Math.sin(a)); G.shake(.15);
  if (player.dead) { dead = true; audio.music('fail'); audio.lowHealth(false); setTimeout(() => { if (!dead) return; input.unlock(); $('resTitle').textContent = '陣亡'; $('result').style.display = 'flex'; }, 1500); }
}
function respawn() { $('result').style.display = 'none'; begin(chN, chapter.checkpoint || 'start'); }
function finish() {   // 這一章打完：存進度，淡出，回到選關
  store.set('ch', Math.max(store.get('ch', 1), Math.min(S.CHAPTERS.length, chN + 1))); $('fade').style.opacity = 1; setTimeout(() => { toTitle(); $('fade').style.opacity = 0; }, 900);
}
function pause() { if (state !== 'play') return; state = 'paused'; $('pause').style.display = 'flex'; audio.setPaused(true); input.reset(); }
function resume() { $('pause').style.display = 'none'; audio.setPaused(false); if (!input.touch.on) input.lock(); state = 'play'; clock.getDelta(); }
function toTitle() { $('pause').style.display = $('result').style.display = 'none'; audio.setPaused(false); audio.lowHealth(false); input.unlock(); input.enabled = false; $('touch').style.display = 'none'; clear(); chapter.leave?.(); G.playing = false; state = 'title'; renderChapters(); audio.music('eTheme'); $('title').inert = false; $('title').classList.remove('hide'); }
player.onShieldBreak = () => audio.shieldBreak(); player.onRecharge = () => audio.shieldRecharge(); player.onJump = () => audio.jump(); player.onLand = (k) => { audio.land(k); vm.land(k * .5); feel.land(k); G.shake(k * .08); };
player.onStep = (k) => { audio.step(chapter?.ground?.(player.pos) || 'gravel', k); hearNoise(G, player.pos, player.crouchK > .5 ? 3 : player.sprint ? 14 : 8, player.crouchK > .5 ? .08 : .18); }; player.onSlide = () => { audio.slide(); vm.land(.5); feel.jolt(.1); };

// ---------------------------------------------------------------- 主迴圈
const clock = new THREE.Clock(), frameGate = new FrameGate(), pace = new RefreshGate(), FPS = q.has('fps') ? +q.get('fps') : 60, grounded = new ContactShadows(scene, solid);
const speed = autoQuality({ gl: renderer.getContext(), store, set: setQuality, level: () => store.get('q', 1), playing: () => state === 'play', limit: FPS || 60 }), _w = V(); window.__pace = pace;
let crouch = false, slideK = 0, fov = FOV, firing = 0;
function frame(now = performance.now()) {
  requestAnimationFrame(frame);
  if (document.hidden || state === 'paused') { clock.getDelta(); input.endFrame(); return; }
  if (state === 'title' || q.has('fps') ? !frameGate.ready(now, state === 'title' ? 30 : FPS) : !pace.ready(now)) return;
  speed.frame(now, renderer.info); spare.tick(now); grounded.tick(.016, camera.position);
  const rdt = Math.min(.05, clock.getDelta()), dt = rdt * (state === 'play' ? brawl.scale(rdt) * (chapter.timeScale ?? 1) : 1); G.t += dt;
  if (state === 'title') { titleT += dt; chapter.title(camera, titleT, dt); vm.holder.visible = vm.arms.root.visible = false; stage.follow(camera.position, camera.getWorldDirection(_w)); fx.update(dt); post.render(clock.elapsedTime); hud.draw(dt, null); input.endFrame(); return; }
  const c = input.state(dt), K = input.keys, P = input.pressed.bind(input); if (c.pause) { pause(); input.endFrame(); return; }
  if (P('KeyC') || P('Tod') || P('ControlLeft') && player.sprintK > .5) { const low = player.slide(); crouch = P('ControlLeft') ? false : low || !crouch; }
  const run = K.has('ShiftLeft') || K.has('ShiftRight') || K.has('Tboost'); if (run && c.my > .3 && player.slideT <= 0) crouch = false;
  const trigger = K.has('M0') || K.has('Tfire') || P('M0') || P('Tfire'); firing = trigger ? .3 : firing - dt; const lookK = vm.scoped ? vm.scopeFov / FOV * 1.1 : 1 - vm.ads * .3;
  let ctl = { mx: c.mx, my: c.my, lookX: c.lookX * lookK, lookY: c.lookY * lookK, jump: c.jump, sprint: run && !vm.scoped && (firing <= 0 || !chapter.armed), crouch: crouch || K.has('ControlLeft'), ads: chapter.armed && (K.has('M2') || K.has('Tmsl')), fire: trigger };
  if (window.__botCtl) ctl = { mx: 0, my: 0, lookX: 0, lookY: 0, jump: false, sprint: false, crouch: false, ads: false, fire: false, ...window.__botCtl }; if (guard.up) { ctl.slow = guard.slow; ctl.sprint = false; }
  hud.prompt = null; const alive = !player.dead; if (alive) G.stats.time += dt;
  chapter.update(dt, ctl); const seat = chapter.seat;   // seat＝坐在機器上：身體不動、武器收起來，鏡頭由那一章管
  if (alive && !seat) { player.update(dt, ctl); player.pitch = clamp(player.pitch + feel.update(dt), -1.45, 1.45); } else feel.update(dt);
  // ---- 鏡頭
  const eyeY = player.pos.y + player.eyeH, bob = player.grounded && !seat ? Math.sin(player.stepPh * Math.PI * 2) * .025 * Math.min(1, player.moveK) * (1 - vm.ads * .8) : 0; let yaw = player.yaw + feel.y, pitch = player.pitch + feel.p;
  if (vm.scoped) { const k = vm.holding ? .1 : 1 + player.stam; yaw += Math.sin(G.t * .9) * .0035 * k; pitch += Math.sin(G.t * 1.3) * .003 * k; }
  slideK += ((player.slideT > 0 ? 1 : 0) - slideK) * (1 - Math.exp(-dt * 12)); camera.position.set(player.pos.x, eyeY + Math.abs(bob) + feel.dip, player.pos.z);
  camera.rotation.set(pitch + feel.noise(0), yaw + Math.PI + feel.noise(1), bob * .3 + (vm.camRoll || 0) + player.vaultLean * .038 + feel.roll + slideK * .045 + feel.noise(2) * .6); G.playerEye.set(player.pos.x, eyeY, player.pos.z);
  if (!alive) { camera.position.y = player.pos.y + .35; camera.rotation.z = .7; }
  const W = vm.W, want = lerp(FOV, vm.scoped ? vm.scopeFov : W.fov, vm.cur === 'rifle' ? (vm.scoped ? 1 : vm.ads * .2) : vm.ads) + player.sprintK * 4 + slideK * 6; fov = vm.scoped ? want : lerp(fov, want, 1 - Math.exp(-dt * 18)); camera.fov = fov + feel.fov;
  chapter.camera?.(camera, dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  // ---- 武器
  const armed = chapter.armed && alive && !seat && !chapter.film;
  if (armed) {
    if (!player.vault && (P('KeyG') || P('Tnade'))) { if (G.nadeN <= 0) hud.note('沒有手榴彈了', '#b7a48c'); else if (vm.throwNade()) audio.throw(); }
    if (P('Digit4') || P('Tguard')) { if (guard.shield) guard.toggle(); else hud.note('打倒拿盾的敵人就能撿盾牌', '#b7a48c'); }
    guard.update(dt); const strike = brawl.update(dt, P('M0') || P('Tfire'), !player.vault && vm.nadeT < 0 && vm.swapT < 0 && !vm.scoped);
    const shot = vm.update(dt, { interact: !!hud.prompt && (K.has('KeyE') || K.has('Tlock')), fire: !player.vault && ctl.fire && !strike, ads: !player.vault && ctl.ads, reload: c.reload || P('Tshield'), swap: P('KeyQ') || P('Tcannon'), swapTo: P('Digit1') ? 'rifle' : P('Digit2') ? 'pistol' : P('Digit3') ? 'smg' : null, hold: run }, player, { x: c.lookX, y: c.lookY });
    if (shot) shots.fire(shot); if (vm.nadeGo) shots.throwNade();
  } else { vm.holder.visible = vm.arms.root.visible = false; vm.scoped = false; vm.ads = 0; }
  if (guard.shield && !vm.arms.root.visible) guard.shield.root.visible = false; $('tGuard').style.display = guard.shield ? '' : 'none'; yard.tick(dt);
  if (vm.scoped) { const h = shots.ray(G.playerEye, camera.getWorldDirection(V()), 400); G.scopeRange = h ? h.t : 0; }
  camera.getWorldDirection(G.aimDir); G.ads = vm.ads;
  for (const e of G.enemies) { const far = !e.dead && e.state !== 'combat' && e.pos.distanceTo(player.pos) > 60 ? .1 : 0; e.lag = (e.lag || 0) + dt; if (e.lag >= far) { e.update(e.lag); e.lag = 0; } }
  shots.update(dt); D.update(dt); G.placer.update(camera, now / 1000); if (armed) shots.pickup(input);
  if (input.touch.on && hud.prompt) hud.prompt = hud.prompt.replace('按住 E', '按住互動').replace('按 E', '點互動');
  // ---- 收尾
  dmgFlash *= Math.exp(-dt * 4); post.u.damage.value = Math.min(1, dmgFlash * .8); post.u.danger.value = player.hp < 35 && alive ? .6 : 0; audio.lowHealth(player.hp < 35 && alive); audio.setListener(camera.position, camera.getWorldDirection(_w)); audio.breath(player.stam);
  const threat = player.hurtT < 2 || G.enemies.some((e) => !e.dead && (e.state === 'combat' || e.sees)); if (alive) audio.music(chapter.music?.() || 'zFall'); audio.setIntensity(chapter.intensity?.() ?? (threat ? 1 : .3));
  stage.follow(camera.position, _w); fx.update(dt, true); vm.light(camera, stage.lightDir, null, !!solid.ray(G.playerEye, stage.lightDir, 80), dt); lightest.update(camera.position); post.render(clock.elapsedTime); G.contacts.update(dt, G, camera);
  hud.pins = chapter.pins?.() || hud.pins; if (chapter.film) hud.blank(); else hud.draw(dt, G); chapter.hud?.(hud); input.endFrame();
}

// ---------------------------------------------------------------- 標題
const open = () => q.has('all') ? S.CHAPTERS.length : clamp(store.get('ch', 1), 1, S.CHAPTERS.length);
function renderChapters() { const n = open(); $('chapters').innerHTML = S.CHAPTERS.filter((C) => C.ready).map((C) => `<button class="chp${C.n > n ? ' lock' : C.n === n ? ' next' : ''}" data-c="${C.n}"${C.n > n ? ' disabled' : ''}><b>${han(C.n)}</b><span>${C.name}</span></button>`).join(''); }
async function launch(n, at = null) { audio.unlock(); $('title').inert = true; $('title').classList.add('hide'); if (chN !== n) { store.set('go', n); location.search = '?ch=' + n; return; } begin(n, at); }
$('chapters').addEventListener('click', (ev) => { const b = ev.target.closest('.chp'); if (b && !b.disabled) launch(+b.dataset.c); });
document.addEventListener('mouseover', (ev) => { const b = ev.target.closest('.chp:not(.lock), .btn'); if (b && !b.contains(ev.relatedTarget)) audio.ui('hover'); }); document.addEventListener('click', (ev) => { if (ev.target.closest('.btn, .chp')) audio.ui('click'); });
for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => audio.unlock(), { once: true });
$('resume').addEventListener('click', resume); $('quit').addEventListener('click', toTitle); $('menu').addEventListener('click', toTitle); $('cont').addEventListener('click', respawn); $('touchPause').onpointerdown = (e) => { e.preventDefault(); pause(); };
input.onLockChange = (locked) => { if (!locked && state === 'play' && !input.touch.on && !dead) pause(); };

const first = clamp(q.has('ch') ? +q.get('ch') || 1 : 1, 1, S.CHAPTERS.filter((C) => C.ready).length);
await build(first); await loading.step(.96, '準備畫面'); warmTitles(S.CHAPTERS.map((c) => c.name)); titleType(S.CHAPTERS.map((c) => c.name), '繼續陣亡暫停');
// 著色器先編好：每種敵人各擺一個一起編
if (!q.has('nowarm')) {
  const before = new Set(scene.children), cast = (chapter.cast || ['trooper', 'officer', 'shield']).map((type) => new Trooper(G, { type, x: 0, z: 0 })), extra = scene.children.filter((o) => !before.has(o)), riot = new Shield(1); riot.glass.material = guard.clearM; vScene.add(riot.root);
  const back = renderer.getRenderTarget(); renderer.setRenderTarget(post.composer.renderTarget1); scene.traverse((o) => { const g = o.isMesh && !o.material.transparent && !o.material.flatShading && o.geometry; if (g?.attributes?.position && !g.attributes.normal) g.computeVertexNormals(); });
  const jobs = [renderer.compileAsync(scene, camera), renderer.compileAsync(vScene, vCam)]; renderer.setRenderTarget(back); await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 15000))]); scene.remove(...extra); vScene.remove(riot.root); window.__warm = cast;
}
spare.arm(); renderChapters(); loading.ready(); $('chapters').style.display = 'flex'; audio.music('eTheme'); frame(); if (q.has('ch')) launch(first, q.get('at'));
