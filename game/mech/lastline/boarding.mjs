// 第六章「跳船」：看準了按空白，跳過去踩爛砲塔、彈藥庫、整艘船。驅逐艦 → 兩艘巡洋艦互撞 → 航空母艦的彈射器 → 旗艦「鐵幕」→ 艦長。
import * as THREE from 'three';
import { buildFleet } from './boarding-set.mjs';
import { ColossusHand } from './colossus-hand.mjs';
import { Prey } from './dash-foes.mjs';
import { deckAt } from './fleet.mjs';
import { SkyRoad } from './boarding-sky.mjs';
import { pin, hopMark } from './mech-pin.mjs';
import { X0, SEA, LEAP, SEAHIT, CIWS, RAM, HATCH, PAD, LAUNCH, BRIDGE, CAT, GUN, POD, LEGS, BOSS, AIR, IRON, LAST, leapOf, leapAt, toShip, toWorld } from './boarding-plan.mjs';

const read = (k) => { try { return JSON.parse(localStorage.getItem('lastline.' + k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem('lastline.' + k, JSON.stringify(v)); } catch {} };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), smooth = THREE.MathUtils.smoothstep, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _a = V(), _b = V(), _c = V(), page = new URL('./', import.meta.url), NAME = { gun: '砲塔', hatch: '彈藥庫', pod: '飛彈箱', bridge: '艦橋', jet: '飛機', cat: '彈射器', foe: '敵機', plane: '運輸機', engine: '引擎', exit: '鐵幕' }, WEIGHT = { gun: .8, hatch: .55, pod: .8, bridge: .5, jet: .95, cat: .5, foe: 1, plane: .6, engine: .45, exit: .4 };

export function createMission({ scene, world, camera, player, hero, fx, config, combat, input, audio, zhud, resumeSave, saveChapter }) {
  const set = buildFleet(scene, world), ships = set.ships, [D1, , , C1, C2, CV, BB] = ships; for (const n of ['lastline-sea']) { const o = scene.getObjectByName(n); if (o) o.visible = false; }
  const keep = new Set([set.root, hero.root]), port = scene.children.filter((o) => !keep.has(o) && /^(lvl-|harbor|port|lastline-)/.test(o.name)); for (const o of port) o.visible = false;
  const box = new THREE.Box3(), size = V(); let known = 0, ready = false;
  function tuck() { if (scene.children.length === known) return; known = scene.children.length; for (const o of scene.children) { if (!o.visible || o.userData.dash || keep.has(o) || o.isMesh && !o.frustumCulled) continue; o.userData.dash = 1; if (!o.isMesh && (ready || !o.isGroup)) continue; box.setFromObject(o); if (box.isEmpty()) continue; box.getSize(size); if (box.max.x < 1400 && Math.max(size.x, size.z) < 1600) o.visible = false; } }
  const height0 = world.height.bind(world); world.height = (x, z) => { if (Math.abs(x - X0) > 1200 || Math.abs(z) > 3400) return height0(x, z); let y = SEA; for (const s of ships) { const h = s.height(x, z); if (h > y) y = h; } if (sky) { const h = sky.height(x, z); if (h > y) y = h; } return y; }; let sky = null;
  world.bounds = { x0: X0 - 260, x1: X0 + 520, z0: -2060, z1: 180 }; fx.wind?.set(0, 0, 9);
  const light = { sun: world.sun.intensity, hemi: world.hemi.intensity, fog: scene.fog.density }; scene.fog.density = Math.min(light.fog, .00055); world.sun.color.setRGB(1, .72, .5);

  const S = { leg: 0, active: false, over: false, t: 0, open: new Set(), cur: 0, hop: null, lock: null, eat: false, chain: 0, chainT: 0, away: 0, awayT: 0, awayTold: false, flash: 0, gunT: 2, queue: [], ram: false, cat: false, launch: false, bridge: 0, split: 0, boss: null, flee: null, sky: 0, shake: 0, fov: 0, kills: 0 };
  let film = null, finished = false, stopped = false, kills = 0, time = 0, checkpoint = null, startWave = 0, clock = 0, homing = 0;
  const jump = +new URLSearchParams(globalThis.location?.search || '').get('wave') || 0, saved = jump ? { chapter: 6, wave: jump, hp: 100 } : resumeSave ? read('checkpoint') : null;   // wave＝測試用：直接從第幾段開始
  if (saved?.chapter === 6 && Number.isInteger(saved.wave) && saved.wave > 0 && saved.wave < LEGS.length) { startWave = saved.wave; kills = +saved.kills || 0; time = +saved.time || 0; checkpoint = { ...saved }; }
  const later = (t, fn) => S.queue.push({ t, fn }), flash = (k) => { S.flash = Math.max(S.flash, k); };
  function boom(p, k, loud = k) { fx.explosion(p.clone(), k); audio.explosion(p.clone(), Math.min(2.4, loud)); const d = p.distanceTo(player.pos); if (d < 190 && combat()) combat().cockpit.kick('hit', (1 - d / 190) * Math.min(1.1, k * .4), 0); }
  const foes = () => combat().enemies.filter((e) => !e.dead && !e.gone && !e.part), ground = (x, z, y = 1e4) => world.support(x, z, 2, y);

  // ---------------------------------------------------------------- 船上打得壞的東西
  const parts = [];   // 砲塔與飛彈箱：鎖得到、打得到，踩上去直接爛
  function prey(o, at, onKilled) { const C = combat(), e = new Prey(C.nextId++, { label: o.label, ap: o.ap, score: 200, r: o.r, half: 2.5, scale: .8, onKilled }); e.part = true; e.big = true; e.K.dead = 0; e.pos.copy(at); parts.push(e); C.enemies.push(e); return e; }
  function arm(v) {
    for (const q of v.guns) if (!q.dead) { const [x, y, z, s] = v.S.guns[q.n], e = prey({ label: '砲塔', ap: GUN.ap, r: 4.4 * s * v.k }, v.at(x, y + 3.4 * s, z), () => wreckGun(v, q)); Object.assign(e, { v, q, top: v.at(x, y, z), kind2: 'gun', charge: 0, halo: q.halo ??= halo(q.g.g) }); }
    if (v === BB) for (const p of set.pods) if (!p.dead) { const e = prey({ label: '飛彈箱', ap: POD.ap, r: 7 }, v.at(p.x, p.y + 4.5, p.z), () => wreckPod(p)); Object.assign(e, { v, p, top: v.at(p.x, p.y, p.z), kind2: 'pod', cd: 2.5 + p.i * 1.3 }); }
  }
  let haloM = null; function halo(g) { if (!haloM) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), k = x.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, '#fff'); k.addColorStop(.16, 'rgba(255,255,255,.42)'); k.addColorStop(.45, 'rgba(255,255,255,.07)'); k.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = k; x.fillRect(0, 0, 64, 64); haloM = new THREE.SpriteMaterial({ color: new THREE.Color(6, 1.3, .35), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, map: new THREE.CanvasTexture(c) }); } const m = new THREE.Sprite(haloM); m.position.set(0, 5, -9); m.visible = false; m.userData.noAO = true; g.add(m); return m; }
  function wreckGun(v, q) {
    const C = combat(), [x, y, z, s] = v.S.guns[q.n], at = v.at(x, y + 2 * s, z); if (q.dead) return; v.squash(q); if (q.halo) q.halo.visible = false; v.ship.rock = 1; boom(at, 2.4, 1.8); set.sparks(at, 1.6); fx.smokeColumn(at.clone(), 18); for (let i = 0; i < 3; i++) later(.12 + i * .14, () => boom(at.clone().add(V(rr(-6, 6), rr(0, 6), rr(-6, 6))), rr(1.1, 1.9)));
    if (v.hatch && v.guns.every((g) => g.dead) && !(v === C1)) { later(.5, () => { if (v.ship.dead) return; v.hatch.open(1); audio.servo?.(1); C.note('彈藥庫開了', 'am'); }); } S.kills++;
  }
  function wreckPod(p) { if (p.dead) return; p.dead = true; p.box.top = -1e4; p.m.visible = false; const at = BB.at(p.x, p.y + 4, p.z); boom(at, 3, 2); set.sparks(at, 2.6); BB.ship.rock = 1; fx.smokeColumn(at.clone(), 60); for (let i = 0; i < 5; i++) later(.1 + i * .12, () => boom(at.clone().add(V(rr(-8, 8), rr(0, 9), rr(-8, 8))), rr(1.4, 2.4))); S.kills++; const n = set.pods.filter((q) => !q.dead).length; combat().note(n ? `飛彈箱剩 ${n} 座` : '艦橋空了', 'am'); if (!n) S.bridge = Math.max(S.bridge, 1); }
  const damage = world._dmg.bind(world); world._dmg = (b, dmg, p, n, big) => { if (!set.planes.includes(b)) return damage(b, dmg, p, n, big); if (b.st || !(dmg > 0)) return; b.hp -= dmg; if (b.hp <= 0) wreckJet(b); };
  function wreckJet(b) { if (b.st) return; b.st = 1; b.k = 0; b.box.top = -1e4; const at = V(b.cx, b.gy + 3, b.cz); boom(at, 2.6, 1.8); set.sparks(at, 2); fx.smokeColumn(at.clone(), 14); area(at, 24, 4300, 0); later(.35, () => { for (const o of set.planes) if (!o.st && Math.hypot(o.cx - b.cx, o.cz - b.cz) < 27) wreckJet(o); }); }
  function area(at, r, foe, up = 0) { const C = combat(); for (const e of C.enemies.slice()) { if (e.dead || e.gone || e.part || e.captain) continue; const d = Math.hypot(e.pos.x - at.x, e.pos.z - at.z); if (d > r + 3 || Math.abs(e.pos.y - at.y) > 30) continue; C.damageEnemy(e, foe * (1 - .45 * d / r), 700, e.chest?.(V()) || e.pos.clone(), V(0, 1, 0), true); if (up && !e.dead) { e.vel.x += (e.pos.x - at.x) / Math.max(3, d) * 20; e.vel.z += (e.pos.z - at.z) / Math.max(3, d) * 20; } } }

  // 整艘船炸斷：開始沉，下一艘才跳得過去
  function blow(v, next = v.i + 1) {
    const C = combat(); if (v.ship.dead) return; v.hatch?.open(1); C.slowmo = Math.max(C.slowmo, .45); flash(1.4); v.ship.rock = 2; for (const e of parts) if (e.v === v && !e.dead) { e.dead = e.gone = true; } C.enemies = C.enemies.filter((e) => !(e.part && e.dead));
    const L = v.S.L; for (let i = 0; i < 12; i++) later(i * .09, () => { const at = v.at(rr(-5, 5), rr(v.S.deck, v.S.deck + 12), (i % 2 ? 1 : -1) * i * L * .034); boom(at, i % 3 ? rr(1.6, 2.6) : rr(3.4, 5), 2); set.sparks(at, 2.4); });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) later(.25 + i * .12, () => { const [x, z] = toWorld(v, s * v.S.W * .55, (i - 1.5) * 9); set.spray(x - X0, z, 2.2); }); later(.75, () => { v.ship.dead = true; v.ship.sink = 0; audio.collapse?.(v.at(0, 10, 0), 2.4, 4); audio.groan?.(v.at(0, 10, 0), 1.4); C.cockpit.kick('land', 1.8); }); later(2.1, () => v.solids(false));
    S.flee = v; if (next !== null) { S.cur = next; later(.9, () => { enter(next); C.note('要沉了　跳！', 'rd'); }); }
  }
  // 換到下一艘：砲塔開始瞄人、敵機過來
  function enter(i) { const v = ships[i]; if (S.open.has(i)) return; S.open.add(i); S.cur = i; const next = LEGS.findIndex((l, n) => n > S.leg && !l.boss && !l.sky && l.ship === i); if (next > 0 && S.active) save(next); if (i === 4 || i === 6) v.solids(true); arm(v); S.gunT = 2; const L = LEGS[S.leg]; for (const [kind, x, z, t, n] of [...LEGS.flatMap((l) => [...l.foes, ...l.more || []])]) if (n === i) drop(v, kind, x, z, t); void L; }
  function drop(v, kind, x, z, t) { S.queue.push({ t, foe: true, fn() { if (foes().length >= 5) { S.queue.push({ ...this, t: 1.5 }); return; } const C = combat(), [wx, wz] = toWorld(v, x, z), e = C.spawn(kind, 0, 1, { x: wx, z: wz, tx: player.pos.x, tz: player.pos.z }); e.deck = v; } }); }

  sky = new SkyRoad({ set, fx, audio, player, combat, boom, drop, foes, leap, flash, exit: () => { const n = set.pods[0]; return BB.at(n.x, n.y, n.z); } });

  // ---------------------------------------------------------------- 跳
  function targets() {
    const out = [], add = (kind, p, o) => out.push({ kind, p, ...o }); sky.targets(add); for (const e of parts) if (!e.dead && S.open.has(e.v.i)) add(e.kind2, e.top, { e }); for (const i of S.open) { const v = ships[i]; if (v.hatch && v.hatch.want && !v.ship.dead) { const [x, y, z] = HATCH[v.kind]; add('hatch', v.at(x, y + 1.2, z), { v }); } }
    if (S.open.has(5)) { for (const b of set.planes) if (!b.st) add('jet', V(b.cx, b.gy, b.cz), { b }); if (S.cat && !S.launch) add('cat', CV.at(CAT[0], CAT[1], CAT[2] + 24), {}); } if (S.bridge === 1) add('bridge', BB.at(...BRIDGE), {}); for (const e of combat().enemies) if (!e.dead && !e.gone && !e.part && !e.dropping) add('foe', V(e.pos.x, e.pos.y, e.pos.z), { e }); return out;
  }
  function seek() {
    const d = camera.getWorldDirection(_c), o = camera.position; let best = null, bs = 1e9, near = null, nb = 1e9; for (const T of targets()) { const h = Math.hypot(T.p.x - player.pos.x, T.p.z - player.pos.z), rise = T.p.y - player.pos.y; if (h < LEAP.near && Math.abs(rise) < 8 || h > LEAP.far * (S.flee ? 1.6 : 1)) continue; const q = _a.copy(T.p).setY(T.p.y + 4).sub(o), L = q.length(), a = Math.acos(clamp(q.dot(d) / L, -1, 1)), s = a * WEIGHT[T.kind] + h * .00022; if (a < LEAP.cone && s < bs) { bs = s; best = T; } if (T.kind !== 'foe' && T.kind !== 'jet' && a + h * .002 < nb) { nb = a + h * .002; near = T; } }
    S.near = near; S.lock = best || (S.flee && S.flee.ship.sink > 1.2 ? near : null);
  }
  function steer(inp) {
    if (S.eat) { if (!inp.hover && !inp.jump) S.eat = false; else inp = Object.assign({}, inp, { jump: false, hover: false }); } if (S.hop) return inp; if (inp.jump && S.lock && !player.act?.lock && !combat().dead && player.lockMove <= .1) { leap(S.lock); S.eat = true; inp = Object.assign({}, inp, { jump: false, hover: false }); } return inp;
  }
  function leap(T, over = {}) {
    const a = player.pos.clone(), b = T.p.clone(); if (T.kind === 'foe') { const d = _a.set(b.x - a.x, 0, b.z - a.z), L = d.length() || 1; b.addScaledVector(d, -Math.min(6, L * .4) / L); b.y = Math.max(b.y, ground(b.x, b.z, b.y + 4)); } const m = leapOf(Math.hypot(b.x - a.x, b.z - a.z), b.y - a.y); S.hop = { a, b, t: 0, target: T, last: a.clone(), ...m, ...over }; player.flying = true; player.grounded = false; player.lockMove = 0; player.dashT = 0; S.away = 0; if (!over.soft) { audio.jump?.(); audio.quickBoost?.(); fx.dust(a.clone(), 2); combat().cockpit.kick('qb', 1.2); }
  }
  function fly(dt, inp) {
    const H = S.hop, p = player.pos; H.t += dt; player.yaw -= inp.lookX; player.pitch = clamp(player.pitch - inp.lookY, -1.2, 1.2); const k = Math.min(1, H.t / H.T); if (H.target.kind === 'foe' && !H.target.e.dead && k < .8) { const e = H.target.e.pos; H.b.x = damp(H.b.x, e.x, 4, dt); H.b.z = damp(H.b.z, e.z, 4, dt); }
    H.last.copy(p); leapAt(H.a, H.b, H.apex, k, p); player.vel.subVectors(p, H.last).divideScalar(Math.max(dt, .001)); if (player.vel.length() > 260) player.vel.setLength(260); player.grounded = false; player.flying = true; player.airT = 1; player.thrust = 1; player.boosting = 1; player.speed = Math.hypot(player.vel.x, player.vel.z); player.flightAltitude = p.y; player.en = 100; player.overheat = 0; player.clearance = 30; player.weaponReadyT = inp.fire || inp.lockHold ? .85 : Math.max(0, player.weaponReadyT - dt); if (k > .72 && !H.whiz) { H.whiz = true; audio.whiz?.(p.clone()); }
    if (k >= 1) land(H);
  }
  function land(H) {
    const C = combat(), p = player.pos, T = H.target; S.hop = null; p.copy(H.b); player.vel.set(0, 0, 0); player.boosting = 0; const hit = T.kind !== 'pad'; if (hit) { crush(T, H); C.hitstop = Math.max(C.hitstop || 0, .075); player.ap = Math.min(player.apMax, player.ap + LEAP.heal); S.chain = S.chainT > 0 ? S.chain + 1 : 1; S.chainT = 4.5; if (S.chain > 1) C.note(`連踩 ${S.chain}`, 'am'); }
    p.y = Math.max(ground(p.x, p.z, p.y + 9), SEA); const top = p.y; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; set.dust.emit(p.x - X0 + Math.cos(a) * 4, top + .8, p.z + Math.sin(a) * 4, Math.cos(a) * rr(18, 34), rr(2, 9), Math.sin(a) * rr(18, 34), rr(3, 5.5), rr(.5, 1)); } set.sparks(p, 1.1); fx.dust(p.clone(), 3.4); audio.land?.(1.9); audio.impact?.(p.clone(), 'armor'); C.cockpit.kick('land', 1.8); hero.landV = (hero.landV || 0) + 10; S.shake = 1; flash(.35);
    if (hit) area(p, LEAP.r, LEAP.foe, 1); player.flying = false; player.flightCut = false; player.hovering = 0; player.airT = 0; player.lockMove = 0; if (hit && T.kind !== 'cat') { player.grounded = false; player.vel.y = 9; } else player.grounded = true;
  }
  function crush(T, H) {
    const C = combat(); if (T.kind === 'gun' || T.kind === 'pod') { if (T.e && !T.e.dead) C.damageEnemy(T.e, 1e6, 0, T.e.pos.clone(), V(0, -1, 0), true); if (T.pod && !T.pod.dead) wreckPod(T.pod); } else if (T.kind === 'jet') wreckJet(T.b); else if (T.kind === 'hatch') { if (!T.v.ship.dead) blow(T.v); } else if (T.kind === 'foe') { if (!T.e.dead && !T.e.gone) C.damageEnemy(T.e, T.e.captain ? BOSS.stomp : LEAP.stomp, T.e.captain ? 260 : 1400, T.e.chest(V()), V(0, -1, 0), true); } else if (T.kind === 'plane' || T.kind === 'engine') sky.land(T); else if (T.kind === 'exit') { sky.on = false; const q = set.pods[0]; if (!q.dead) wreckPod(q); enter(6); } else if (T.kind === 'cat') startFilm('launch'); else if (T.kind === 'bridge') { S.bridge = 2; const at = BB.at(...BRIDGE); for (let i = 0; i < 8; i++) later(i * .08, () => boom(at.clone().add(V(rr(-14, 14), rr(-26, 8), rr(-14, 14))), rr(2, 3.6), 2)); set.sparks(at, 5); later(.5, () => startFilm('captain')); } if (H.arrive) H.arrive();
  }

  // ---------------------------------------------------------------- 船上的砲、飛彈
  function guns(dt, C) {
    const pc = hero.bones.torso.getWorldPosition(V()); for (const i of S.open) { const v = ships[i]; if (!v.ship.dead && !v.gone) v.aim(pc, dt); } if (film || C.dead) { for (const e of parts) if (e.halo) e.halo.visible = false; return; } let hot = null; for (const e of parts) if (!e.dead && e.kind2 === 'gun') { e.pos.copy(e.v.at(...e.v.S.guns[e.q.n].slice(0, 3))).setY(e.pos.y); if (e.charge > 0) hot = e; }
    if (hot) { hot.charge += dt; const k = hot.charge / GUN.charge; hot.halo.visible = true; hot.halo.scale.setScalar((2.4 + 6.5 * k) * (1 + .15 * Math.sin(clock * (10 + 26 * k)))); if (k >= 1) { hot.charge = 0; hot.halo.visible = false; S.gunT = GUN.rest * (S.leg ? 1 : 1.5); const m = hot.v.ship.muzzle(hot.q.n), n = hot.q.g.n; hot.q.g.kick = 1; fx.explosion(m.clone(), 1.1); C.shell(hot, m, pc.clone(), GUN.speed, GUN.dmg); void n; hot.warn = 1; } }
    else if ((S.gunT -= dt) <= 0 && !S.hop) { const L = parts.filter((e) => !e.dead && e.kind2 === 'gun' && S.open.has(e.v.i) && !e.v.ship.dead && e.pos.distanceTo(pc) < GUN.reach && e.pos.distanceTo(pc) > 26); if (L.length) { L[Math.floor(Math.random() * L.length)].charge = .01; audio.alert('lock'); } else S.gunT = .5; }
    for (const e of parts) if (!e.dead && e.kind2 === 'pod' && S.open.has(6) && (e.cd -= dt) <= 0) { e.cd = rr(...POD.rest); if (e.pos.distanceTo(pc) > 420) continue; const f = V(0, .62, -1).applyQuaternion(e.p.m.getWorldQuaternion(new THREE.Quaternion())); for (let n = 0; n < POD.n; n++) later(n * .16, () => { if (e.dead || C.dead || film) return; const p = e.p.m.localToWorld(V((n % 3 - 1) * 2.5, 6, -5)); C.missiles.push({ own: 'enemy', pos: p, vel: f.clone().multiplyScalar(60).add(V(rr(-9, 9), rr(0, 9), rr(-9, 9))), target: 'player', t: 0, speed: 60, vmax: 118, acc: 70, turn: 1.7, dmg: POD.dmg, h: fx.missile('enemy'), life: 5.5, from: p.clone() }); audio.missileLaunch3d(p); fx.explosion(p.clone(), .6); }); }
  }
  // 艦長也會這一招：先標出落點，再從天上砸下來；砸完會喘一下
  let mark = null; function captain(dt, C) {
    const e = S.boss, K = BOSS.slam, q = S.slam; if (!e || S.leg !== LAST || film || C.dead || e.dead) { if (mark) mark.visible = false; if (e) e.prop = false; return; } if (e.dropping) return; if (!mark) { mark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ float r = length(v); if (r > 1.) discard; float a = smoothstep(.05, .0, abs(r - .96)) + step(r, k) * (.2 + .25 * r); gl_FragColor = vec4(3.2, .5, .12, a * .8); }' })); mark.userData.noAO = true; mark.scale.set(K.r, 1, K.r); set.root.add(mark); }
    if (!q.t) { mark.visible = false; e.prop = false; if ((q.cd -= dt) > 0 || e.stagT > 0) return; const p = player.pos, [lx, lz] = toShip(BB, p.x, p.z), [x, z] = toWorld(BB, clamp(lx, -18, 18), clamp(lz, 66, 150)); q.t = .001; q.a = e.pos.clone(); q.b = V(x, ground(x, z, 60), z); audio.alert('lock'); audio.missileLaunch3d?.(e.pos.clone()); fx.dust(e.pos.clone(), 3); }
    q.t += dt; const k = Math.min(1, q.t / K.up); e.prop = true; leapAt(q.a, q.b, 58, k, e.pos); e.vel.set(0, k < .5 ? 30 : -50, 0); e.grounded = false; mark.visible = true; mark.position.set(q.b.x - X0, q.b.y + .4, q.b.z); mark.rotation.x = Math.sign(q.b.z - BB.z) * BB.list; mark.material.uniforms.k.value = k;
    if (k >= 1) { q.t = 0; q.cd = K.every * (e.ap / e.apMax < BOSS.steep ? .62 : 1); e.prop = false; e.vel.set(0, 0, 0); e.stagT = Math.max(e.stagT || 0, K.stun); boom(q.b.clone().setY(q.b.y + 3), 2, 2); set.sparks(q.b, 2.6); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; set.dust.emit(q.b.x - X0 + Math.cos(a) * 5, q.b.y + 1, q.b.z + Math.sin(a) * 5, Math.cos(a) * 34, rr(2, 9), Math.sin(a) * 34, rr(4, 6), rr(.6, 1.1)); } S.shake = 1.2; const d = Math.hypot(player.pos.x - q.b.x, player.pos.z - q.b.z); if (d < K.r && player.pos.y - q.b.y < 16 && !S.hop) { C.hurt(K.dmg * (1 - .4 * d / K.r), q.b, 'blast'); player.vel.y = 14; player.grounded = false; } }
  }
  // 自己慢慢飛過去會被防空砲打；掉進海裡會被彈回船上
  function air(dt, C) {
    if (sky.on) { S.away = 0; return; }
    const p = player.pos, over = ships.some((s) => s.height(p.x, p.z) > SEA); if (S.hop || film || C.dead || over) { S.away = 0; if (!S.hop && !over) return; if (over || S.hop) return; }
    if (p.y < SEA + 3.5) { set.spray(p.x - X0, p.z, 1.8); audio.explosion(p.clone(), .8); C.hurt(SEAHIT, p.clone().setY(p.y - 5), 'blast'); if (!C.dead) rescue(); return; }
    S.away += dt; if (S.away < CIWS.grace) return; if (!S.awayTold) { S.awayTold = true; C.note('用跳的', 'rd'); } if ((S.awayT -= dt) > 0) return; S.awayT = CIWS.every; const v = ships[S.cur], from = v.at(rr(-6, 6), v.S.deck + 6, rr(-40, 40)); set.tracer(from, p.clone().add(V(rr(-3, 3), 8 + rr(-3, 3), rr(-3, 3)))); C.hurt(CIWS.dmg, from, 'bullet');
  }
  function rescue() { const v = ships[S.cur], [x, y, z] = PAD[v.kind]; player.pos.y = Math.max(player.pos.y, SEA + 1); leap({ kind: 'pad', p: v.at(x, y, z) }); }
  function flakSky(dt) { if ((S.sky -= dt) > 0) return; S.sky = rr(.05, .3); const P = player.pos, i = Math.floor(Math.random() * set.far.length), s = set.far[i], a = s.root.localToWorld(V(rr(-5, 5), 14, rr(-50, 50))); if (Math.random() < .75) { const b = V(P.x + rr(-260, 260), P.y + rr(70, 260), P.z + rr(-320, 200)); for (let n = 0; n < 4; n++) later(n * .07, () => set.tracer(a, b)); } if (Math.random() < .06) fx.explosion(V(P.x + rr(-300, 300), P.y + rr(110, 220), P.z - rr(120, 420)), rr(1, 2)); }

  // ---------------------------------------------------------------- 一段一段
  function save(k) { checkpoint = { chapter: 6, wave: k, hp: 100, kills, time, customsClue: null, support: config.support }; write('checkpoint', checkpoint); saveChapter(6); }
  function begin(k) {
    if (k === LAST) S.queue = S.queue.filter((q) => !q.foe);
    const L = LEGS[k], C = combat(); Object.assign(S, { leg: k, active: true, t: 0 }); kills += C.stats.kills; C.stats.kills = 0; save(k); if (k < LAST && !L.sky) enter(L.ship);
    if (k === LAST) { S.open.add(6); const p = BB.at(0, 15, 142), e = C.spawn('ace', 0, 1, { x: p.x, z: p.z, tx: player.pos.x, tz: player.pos.z }); e.ap = e.apMax = Math.round(e.apMax * BOSS.ap); e.label = '艦長'; e.deck = BB; e.captain = true; S.boss = e; S.slam = { t: 0, cd: 4 }; }
  }
  function done() { if (!S.active) return true; if (S.leg === 0) return ships[2].ship.dead; if (S.leg === 1) return C2.ship.dead; if (S.leg === 2) return S.launch; if (S.leg === AIR) return S.open.has(6); if (S.leg === IRON) return S.bridge === 3; return !!S.boss?.dead; }
  function scenery(k) {
    S.queue.length = 0; parts.length = 0; set.clear(); const first = LEGS[k].ship; Object.assign(S, { leg: k, active: false, t: 0, want: 0, endT: 0, slam: { t: 0, cd: 7 }, hop: null, lock: null, eat: false, chain: 0, chainT: 0, away: 0, flash: 0, ram: k > 1, cat: k > 2, launch: k > 2, bridge: k > IRON ? 3 : 0, split: 0, boss: null, flee: null, cur: first, gunT: 2, shake: 0 }); S.open = new Set(); film = null; homing = 0; ships.forEach((v, i) => v.reset(i < first || i === 5 && k > 2)); if (k < 2) { C2.u = RAM.from; C2.solids(false); for (const q of C2.guns) q.box.top = -1e4; C2.place(); }
    for (const p of set.planes) { p.st = k > 2 ? 1 : 0; p.k = 0; p.hp = 4; p.box.top = k > 2 ? -1e4 : p.up; set.drawJet(p); } for (const p of set.pods) { p.dead = k > IRON; p.m.visible = !p.dead; p.box.top = p.dead ? -1e4 : p.box.up; } if (hand) hand.root.visible = false; sky.reset(k === 2 || k === AIR, k === AIR); put(ships[first], k);
  }
  function put(v, k) {
    if (k === AIR) { player.pos.copy(sky.spot(sky.planes[0])); player.vel.set(0, 0, 0); player.yaw = Math.PI * .7; player.pitch = 0; player.grounded = true; player.flying = false; return; }
    const [x, y, z] = k === LAST ? [0, 15, 78] : PAD[v.kind], p = v.at(x, y, z); player.pos.set(p.x, ground(p.x, p.z), p.z); player.vel.set(0, 0, 0); player.yaw = k === LAST ? 0 : Math.PI; player.pitch = -.08; player.grounded = true; player.flying = false; }
  function lights(dt) { S.flash = Math.max(0, S.flash - dt * 2.6); world.hemi.intensity = light.hemi * (.86 + S.flash * 2); }

  // ---------------------------------------------------------------- 電影鏡頭
  const FILM = { intro: 7, ram: 5.4, launch: 2.5, captain: 4.6, end: 11.5 }; let hand = null, glow = null;
  const look = (x, y, z, a, b, c, fov = 56) => { camera.position.set(X0 + x, y, z); camera.up.set(0, 1, 0); camera.lookAt(X0 + a, b, c); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } };
  const mechAt = (p, yaw, fly = true) => { player.pos.copy(p); player.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = 0; player.flying = fly; player.grounded = !fly; player.flightAltitude = p.y; player.thrust = fly ? 1 : 0; player.boosting = 0; };
  function startFilm(kind) { if (film) return; film = { kind, t: 0, n: 0, from: player.pos.clone() }; S.hop = null; const C = combat(); if (C && kind !== 'intro') { C.missiles.forEach((M) => { M.life = 0; }); if (kind !== 'ram' && kind !== 'launch') S.queue = S.queue.filter((q) => !q.foe); } if (kind === 'end' || kind === 'captain') for (const e of foes()) if (!e.captain) { e.gone = true; e.dead = true; e.root?.removeFromParent?.(); e.m?.root?.removeFromParent?.(); } }
  function endFilm() {
    const k = film.kind; film = null; if (k === 'intro') put(D1, 0); if (k === 'ram') { C2.u = C2.u0; C2.place(); C2.solids(true); for (const q of C2.guns) q.box.top = q.box.up; put(C1, 1); player.yaw = Math.PI * .82; blow(C1, 4); }
    if (k === 'launch') { S.launch = true; sky.start(); player.yaw = Math.PI; leap({ kind: 'plane', i: 0, p: sky.spot(sky.planes[0]) }, { T: 2.5, apex: 34 }); player.pitch = -.04; audio.boost?.(1); for (let i = 0; i < 26; i++) later(.1 + i * .13, () => { const P = player.pos; fx.explosion(P.clone().add(V(rr(-70, 70), rr(-10, 60), -rr(60, 190))), rr(.8, 1.7)); set.tracer(BB.at(rr(-14, 14), 28, rr(-70, 90)), P.clone().add(V(rr(-24, 24), rr(-8, 28), rr(-60, 20)))); if (i % 3 === 0) audio.explosion(P.clone(), .8); }); for (const p of set.planes) later(rr(.2, 1.4), () => { if (!p.st) wreckJet(p); }); for (let i = 0; i < 14; i++) later(.3 + i * .12, () => { const at = CV.at(rr(-26, 24), 26, -130 + i * 21); boom(at, rr(2.4, 4.6), 2); set.sparks(at, 3); }); later(1.1, () => { CV.ship.dead = true; CV.ship.sink = 0; CV.solids(false); flash(1.4); S.kills++; }); }
    if (k === 'captain') { S.bridge = 3; put(BB, LAST); } if (k === 'end') { S.leg = 9; S.active = false; S.over = true; homing = .001; }
  }
  const cue = (t, n, fn) => { if (film.n === n && film.t >= t) { film.n++; fn(); } };
  function frame(dt) {
    tuck(); if (!film) { if (homing) { homing += dt; endShot(FILM.end + homing); } return; } const t = film.t += dt, sh = (k) => rr(-k, k);
    if (film.kind === 'intro') {
      const e = D1.at(...PAD.destroyer), k = smooth(t, 3.6, 5.5), P = V(X0 + lerp(-150, e.x - X0, k), lerp(150, e.y, k ** 1.5), lerp(300, e.z, k)); mechAt(t < 3.6 ? V(X0 - 150 + t * 0, 150, 300) : P, Math.PI, t < 5.5); cue(5.5, 0, () => { fx.dust(e.clone(), 4); set.sparks(e, 1.4); audio.land?.(1.8); D1.ship.rock = 1; audio.impact?.(e, 'armor'); });
      if (t < 2.1) { const q = t / 2.1; look(lerp(-96, -80, q), lerp(9, 13, q), lerp(-430, -396, q), lerp(-20, 10, q), 26, -240, 52); } else if (t < 3.9) { const q = (t - 2.1) / 1.8; look(-150 + lerp(-24, -9, q), 150 + lerp(6, 25, q), 300 + lerp(20, 40, q), lerp(-120, 40, q), lerp(150, 0, q), lerp(280, -300, q), 62); } else { const q = smooth(t, 5.4, 6.9), f = smooth(t, 3.9, 5.5); if (t < 4.7) look(P.x - X0 - 14, P.y + 27, P.z + 44, lerp(P.x - X0, 10, .5), lerp(P.y, 10, .55), lerp(P.z, -120, .5), 66); else look(lerp(24, 9, q), lerp(e.y + 5, e.y + 23, q), lerp(e.z - 46, e.z + 52, q * q), lerp(P.x - X0, 0, q), lerp(P.y + 9, e.y + 13, q), lerp(P.z, e.z - 12, q), lerp(60, 66, q)); void f; }
    } else if (film.kind === 'ram') {
      const hitT = 2.7, k = Math.min(1, t / hitT), q = k * k * .75 + k * .25; C2.u = lerp(RAM.from, C2.u0, q); if (t > hitT) C2.u = C2.u0 + Math.max(0, 7 - (t - hitT) * 9); C2.place(); mechAt(C1.at(...PAD.cruiser), Math.PI * .8, false); const bow = C2.u - C2.S.L * C2.k / 2; if (Math.random() < .8) set.spray(bow + rr(0, 14), C2.z + rr(-9, 9), .9);
      cue(.05, 0, () => { audio.alert('lock'); audio.groan?.(C2.at(0, 20, 0), 1.2); }); cue(hitT, 1, () => { flash(1.5); S.shake = 2; combat().cockpit.kick('land', 2); audio.collapse?.(V(X0 + bow, 12, C2.z), 2.6, 3); C1.ship.rock = 3; C2.ship.rock = 2; for (let i = 0; i < 9; i++) later(i * .08, () => { const at = V(X0 + bow + rr(-9, 9), rr(6, 34), C2.z + rr(-14, 14)); boom(at, i % 3 ? rr(2.4, 3.6) : rr(4.6, 6.4), 2); set.sparks(at, 4); set.spray(bow, C2.z + rr(-24, 24), 3); }); });
      if (t < hitT - .25) { const a = t / hitT; look(lerp(70, 82, a), lerp(64, 50, a), lerp(-712, -700, a), lerp(330, 190, a), lerp(20, 16, a), -642, lerp(46, 60, a)); } else { const a = smooth(t, hitT - .25, 5.4), j = Math.max(0, 1 - (t - hitT) * 1.1) * (t > hitT ? 1.6 : 0); look(lerp(4, -26, a) + sh(j), lerp(44, 60, a) + sh(j), lerp(-706, -742, a), lerp(130, 120, a), lerp(16, 12, a), -640, 60); }
    } else if (film.kind === 'launch') { const c = CV.at(CAT[0], CAT[1] + .3, CAT[2] + 24), k = smooth(t, 1.5, 2.5); mechAt(c.clone().add(V(0, 0, -k * k * 60)), Math.PI, false); cue(.05, 0, () => { audio.servo?.(1); audio.ui('confirm'); player.act = null; }); cue(1.5, 1, () => { audio.quickBoost?.(); fx.muzzle(c.clone().add(V(0, 3, 14)), V(0, .1, 1), 'cannon'); flash(.6); }); if (Math.random() < .6) set.dust.emit(c.x - X0 + rr(-3, 3), c.y + 1, c.z + rr(-6, 20), rr(-6, 6), rr(3, 9), rr(4, 20), rr(3, 6), rr(.6, 1.2)); const P = player.pos; look(c.x - X0 - lerp(17, 12, k) + sh(k * .3), c.y + lerp(4.5, 7, k), c.z + lerp(-22, 26, smooth(t, 0, 1.6)), P.x - X0, P.y + 9, P.z - k * 40, lerp(54, 74, k)); }
    else if (film.kind === 'captain') {
      const top = BB.at(0, 60, -30), dk = BB.at(0, 15, 142); mechAt(BB.at(0, 15, 78), 0, false); cue(.05, 0, () => { for (let i = 0; i < 9; i++) later(i * .13, () => { const at = BB.at(rr(-12, 12), rr(30, 58), rr(-44, -16)); boom(at, rr(2.4, 4.4), 2); set.sparks(at, 3); }); fx.smokeColumn(BB.at(0, 44, -28), 90); audio.collapse?.(top, 2, 3); });
      cue(1.9, 1, () => { const C = combat(), e = film.cap = C.spawn('ace', 0, 1, { x: top.x, z: top.z, tx: player.pos.x, tz: player.pos.z }); e.captain = true; e.dropping = false; e.prop = true; }); const e = film.cap; if (e) { const k = smooth(t, 1.9, 3.5); e.pos.lerpVectors(top, dk, k); e.pos.y += Math.sin(Math.PI * k) * 46; e.vel.set(0, k < .5 ? 20 : -30, k < 1 ? 60 : 0); e.yaw = e.face = k > .9 ? Math.PI : 0; e.m?.animate?.(dt, { vel: e.vel, grounded: k >= 1, boost: k < 1 ? 1 : 0, flight: k < 1 ? 1 : 0, torsoYaw: k > .9 ? Math.PI : 0, pitch: 0, thrust: k < 1 ? 1 : 0, aim: null, lean: 0 }); if (k >= 1 && !film.land) { film.land = true; S.shake = 1; fx.dust(dk.clone(), 3); set.sparks(dk, .8); audio.land?.(2); audio.impact?.(dk, 'armor'); BB.ship.rock = 1; } }
      if (t < 3.05) { const k = smooth(t, 0, 2), q = smooth(t, 1.9, 3.05); look(BB.u - lerp(112, 150, q) + k * 10, lerp(64, 58, k), BB.z + lerp(76, 120, q), BB.u, lerp(66, 78, q), BB.z + lerp(-34, 34, q), lerp(54, 58, q)); } else { const k = smooth(t, 3.05, 4.4), g = film.cap?.pos || dk; look(BB.u - 17, dk.y + lerp(4, 7, k), BB.z + 84 * 1.25, g.x - X0, g.y + lerp(12, 11, k), g.z, lerp(58, 50, k)); }
    } else endShot(t);
    if (film && t > FILM[film.kind]) { if (film.cap) { film.cap.gone = film.cap.dead = true; film.cap.root?.removeFromParent?.(); film.cap.m?.root?.removeFromParent?.(); } endFilm(); }
  }
  // 旗艦斷成兩截，海底下的東西醒了：巨手抓住船尾往下拖
  function endShot(t) {
    const hx = BB.u + 8, hz = BB.z + 224, P = V(X0 - 186, 34 + Math.sin(t * 1.2) * 1.5, BB.z + 262), sh = (k) => rr(-k, k); if (film) { cue(.1, 0, () => { flash(1.4); for (let i = 0; i < 16; i++) later(i * .1, () => { const at = BB.at(rr(-14, 14), rr(16, 40), rr(-80, 90)); boom(at, rr(2.4, 5), 2); set.sparks(at, 3); }); S.split = 3; later(.6, () => { BB.ship.dead = true; BB.ship.sink = 0; BB.solids(false); audio.collapse?.(BB.at(0, 10, 0), 3, 6); }); });
      cue(4.2, 1, () => { audio.groan?.(V(X0 + hx, 0, hz), 1.5); zhud?.say?.('黑犬', '……海底下有東西。', 3, true); }); cue(5.7, 2, () => { hand ??= new ColossusHand(set.root, set.mat); hand.root.visible = true; audio.collapse?.(V(X0 + hx, 20, hz), 3, 5); S.shake = 2; for (let i = 0; i < 34; i++) later(i * .05, () => set.spray(hx + rr(-34, 34), hz + rr(-34, 34), rr(3.4, 5.4))); }); cue(8.42, 3, () => { S.shake = 2.4; audio.impact?.(V(X0 + hx, 30, hz), 'armor'); audio.explosion(V(X0 + hx - 40, 20, hz), 2.2); for (let i = 0; i < 8; i++) later(i * .07, () => { set.sparks(V(X0 + BB.u + rr(-24, 24), 44, hz - 120 + rr(-24, 24)), 4); boom(V(X0 + BB.u + rr(-20, 20), 40, hz - 120 + rr(-30, 30)), rr(2, 3.4), 1.6); set.spray(BB.u + rr(-50, 50), hz - 110 + rr(-50, 50), 4); }); }); }
    if (BB.ship.dead) BB.ship.sink = Math.min(BB.ship.sink, t < 8.3 ? 4.6 : 4.6 + (t - 8.3) * .5); BB.ship.root.position.y = SEA - smooth(t, 9, 17) * 90; mechAt(P, 2.02, true);
    if (hand?.root.visible) { const up = 1 - (1 - smooth(t, 5.7, 7.5)) ** 1.6, g0 = clamp((t - 7.95) / .5, 0, 1), grab = g0 * g0, pull = smooth(t, 9, 17); hand.root.scale.setScalar(1.65); hand.root.position.set(hx, lerp(-270, -14, up) - pull * 90, hz); hand.root.rotation.x = lerp(.16, -.74, grab); hand.pose(grab > .8 ? lerp(0, .62, (grab - .8) * 5) : .02, lerp(.22, -.95, grab)); if (Math.random() < .6) set.spray(hx + rr(-30, 30), hz + rr(-30, 30), 2.2); }
    glow ??= (() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ float a = exp(-dot(v - vec2(.0, .28), v - vec2(.0, .28)) * 22.) + exp(-dot(v + vec2(.0, .28), v + vec2(.0, .28)) * 22.) + .16 * exp(-dot(v, v) * 4.); gl_FragColor = vec4(vec3(3.2, .34, .08) * a * k, a * k); }' })); m.scale.set(230, 1, 330); m.position.set(hx + 30, SEA + .5, hz - 10); m.userData.noAO = true; m.renderOrder = 2; set.root.add(m); return m; })(); glow.material.uniforms.k.value = smooth(t, 3.4, 5.6) * (1 - .55 * smooth(t, 6.2, 8)); glow.visible = t > 3.3;
    const j = Math.min(1.4, S.shake) * .5; if (t < 3.6) { const k = smooth(t, 0, 3.6); look(lerp(-120, -238, k) + sh(j), lerp(30, 46, k) + sh(j), BB.z + lerp(170, 334, k), BB.u, lerp(24, 40, k), BB.z + lerp(10, 130, k), 58); } else { const k = smooth(t, 3.6, 9.5); look(lerp(-238, -228, k) + sh(j), lerp(46, 24, k) + sh(j), BB.z + lerp(334, 326, k), BB.u, lerp(40, 98, smooth(t, 5.7, 7.2)) - smooth(t, 8.1, 9) * 48, BB.z + lerp(130, 150, k), lerp(58, 68, k) - smooth(t, 8.2, 9.2) * 16); }
  }

  const panel = document.createElement('section'); panel.className = 'campaign-panel'; panel.hidden = true; document.body.append(panel);
  const close = () => { panel.hidden = true; stopped = false; input.reset(); if (!input.touch.on) input.lock(); };
  panel.addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) { close(); combat().missionRetry(); } });
  if (startWave) config.start = { ...config.start, lines: [] };
  tuck(); ready = true; scenery(startWave); if (!startWave) startFilm('intro');

  return {
    quiet: true, kinds: ['grunt', 'brawler', 'ace', 'heavy'], state: S, set, ships, parts, panel, targets,
    warm: [[V(X0 - 60, 60, 220), V(X0, 10, -60), () => { set.spray(20, 60, 1); set.sparks(V(X0, 20, 0), 1); set.dust.emit(0, 20, 0, 0, 0, 0, 4, 1); set.tracer(V(X0 - 60, 40, 100), V(X0, 60, -60)); ships[0].hatch.open(1, true); }], [V(X0 - 10, 70, -420), V(X0 + 180, 10, -640), () => { C2.u = C2.u0; C2.place(); }], [V(X0 + 40, 90, -740), V(X0 + 110, 20, -1050)], [V(X0 - 90, 90, -1450), V(X0 + 20, 20, -1760), () => { hand ??= new ColossusHand(set.root, set.mat); hand.root.visible = true; hand.root.position.set(0, -20, -1650); }]],
    warmed() { scenery(startWave); if (!startWave) startFilm('intro'); }, get startWave() { return startWave; }, get hasCheckpoint() { return checkpoint !== null; }, get blocked() { return stopped || finished; }, get rush() { return !film && S.active && S.leg < LAST && done(); }, get waveComplete() { return !film && done(); }, get film() { return !!film || homing > 0; }, get filmKind() { return film?.kind; }, frame,
    skip() { if (film && film.t > .8 && film.kind !== 'end') film.t = Math.max(film.t, FILM[film.kind] - .01); },
    steer, fly, get hop() { return S.hop; },
    lens(cam) { S.fov = damp(S.fov, S.hop ? 1 : 0, 5, 1 / 60); const j = Math.min(1, S.shake) * .5; if (j > .01) { cam.position.y += rr(-j, j); cam.position.x += rr(-j, j) * .6; } const f = 70 + S.fov * 15; if (Math.abs(cam.fov - f) > .05) { cam.fov = f; cam.updateProjectionMatrix(); } },
    ready() { return !this.blocked && !film; }, onWave(k) { begin(k); },
    restart() { close(); finished = false; const k = checkpoint?.wave ?? 0; for (const e of parts) e.dead = e.gone = true; scenery(k); return k; },
    tick(dt) {
      tuck(); clock += dt; if (stopped) return; const C = combat(); S.t += dt; S.chainT -= dt; S.shake *= Math.exp(-4 * dt); if (!C.dead && C.phase === 'fight') time += dt;
      for (let i = S.queue.length - 1; i >= 0; i--) { const q = S.queue[i]; if (!q) continue; if (film && q.foe) continue; if ((q.t -= dt) <= 0) { S.queue.splice(i, 1); if (!(C.dead && q.foe)) q.fn(); } }
      if (S.active && !film) seek(); else S.lock = null; guns(dt, C); captain(dt, C); air(dt, C); flakSky(dt); set.tick(dt, clock); lights(dt); if (sky.tick(dt, foes().length + S.queue.filter((q) => q.foe).length > 1, !!film) === 'lost' && !S.hop) { C.hurt(SEAHIT, player.pos.clone().setY(player.pos.y - 6), 'blast'); if (!C.dead) sky.rescue(); }
      // 敵機不會走出甲板；船沉了就跟著下去
      for (const e of C.enemies) { if (e.dead || e.gone || e.part || e.prop) continue; const v = e.deck || ships[S.cur]; if (v.ship.dead && v.ship.sink > 2.4) { C.damageEnemy(e, 1e6, 0, e.chest(V()), V(0, 1, 0), true); continue; } const [lx, lz] = toShip(v, e.pos.x, e.pos.z), w = (v.kind === 'carrier' ? 28 : v.S.W / 2 - 3), l = v.S.L * .36, cx = clamp(lx, -w, w), cz = clamp(lz, -l, l); if (cx !== lx || cz !== lz) { const [x, z] = toWorld(v, cx, cz); e.pos.x = damp(e.pos.x, x, 9, dt); e.pos.z = damp(e.pos.z, z, 9, dt); } }
      // 船要沉了還不走：最後會被爆炸推出去
      if (S.flee) { const v = S.flee, on = v.height(player.pos.x, player.pos.z) > SEA; if (v.ship.sink > 6 && on && !S.hop && !film && !C.dead) { boom(player.pos.clone(), 3, 2); C.hurt(SEAHIT, player.pos.clone().setY(player.pos.y - 6), 'blast'); if (!C.dead) rescue(); } if (v.gone) S.flee = null; }
      if (S.active && !film && !C.dead) {
        const busy = foes().length + S.queue.filter((q) => q.foe).length; if (S.leg === 1 && !S.ram && S.open.has(3)) { const n = C1.guns.filter((g) => !g.dead).length; if ((n <= RAM.left || S.t > RAM.wait) && !S.hop) { S.ram = true; zhud?.say?.('黑犬', '右邊！要撞上來了！', 2.6, true); startFilm('ram'); } }
        if (S.leg === 2 && !S.cat && S.t > 3 && !busy) { S.cat = true; C.note('彈射器', 'cy'); }
        if (S.leg === LAST && S.boss) { const h = S.boss.ap / S.boss.apMax, want = S.boss.dead ? BOSS.tilt[1] : h < BOSS.steep ? BOSS.tilt[1] : h < BOSS.split ? BOSS.tilt[0] : 0; if (want > (S.want || 0) + .001) { S.want = want; audio.groan?.(BB.at(0, 10, 0), 1.5); audio.collapse?.(BB.at(0, 10, 0), 2, 3); S.shake = 1.4; flash(1); C.note('船要斷了', 'rd'); for (let i = 0; i < 8; i++) later(i * .1, () => { const at = BB.at(rr(-20, 20), 18, rr(-8, 22)); boom(at, rr(2, 4), 2); set.sparks(at, 3); }); } BB.list += clamp((S.want || 0) - BB.list, -dt * .03, dt * .03); if (S.boss.dead && !S.over && S.boss.dying !== undefined) { S.endT = (S.endT || 0) + dt; if (S.endT > 1.4) startFilm('end'); } }
      } if (S.leg !== LAST && BB.list && !film) BB.list = 0; if (S.leg !== LAST) { S.want = 0; S.endT = 0; }
      if (BB.list > .01 && player.grounded && !S.hop && !film && BB.height(player.pos.x, player.pos.z) > SEA) { const s = Math.sign(player.pos.z - BB.z); player.pos.z -= s * BB.list * 34 * dt; }
      if (Math.random() < dt * 4 * (S.leg === LAST ? 1 : 0)) set.sparks(BB.at(rr(-20, 20), 16, rr(-10, 30)), 1.4);
    },
    cinematic() {},
    draw(h) {
      const C = combat(); if (film || homing || C.dead) return; const X = h.x, s = Math.max(.85, h.s), L = S.lock; if (L) hopMark(h, camera, _b.copy(L.p).setY(L.p.y + (L.kind === 'foe' ? 11 : 5)), L.kind === 'foe' && L.e.label === '艦長' ? '艦長' : NAME[L.kind], input.touch.on ? '跳' : '空白', L.kind === 'foe' ? 1.2 : 1);
      if (S.near && S.near !== L && (!L || L.kind === 'foe' || L.kind === 'jet') && !S.hop) pin(h, camera, _b.copy(S.near.p).setY(S.near.p.y + 16), NAME[S.near.kind]);
      X.save(); X.globalAlpha = 1; const cx = h.w / 2, y = h.h * .245; if (S.leg < LAST) for (let i = 0; i < ships.length; i++) { const v = ships[i], x = cx + (i - 3) * 34 * s, off = v.gone || v.ship.dead; X.fillStyle = off ? 'rgba(120,140,148,.35)' : i === S.cur ? '#ffc46b' : '#e2604c'; X.beginPath(); X.moveTo(x - 13 * s, y - 3 * s); X.lineTo(x + 13 * s, y - 3 * s); X.lineTo(x + 9 * s, y + 5 * s); X.lineTo(x - 9 * s, y + 5 * s); X.closePath(); X.fill(); X.fillRect(x - 4 * s, y - 9 * s, 8 * s, 6 * s); }
      else if (S.boss) { const bw = 420 * s, bx = cx - bw / 2; X.fillStyle = 'rgba(5,13,18,.6)'; X.fillRect(bx, y, bw, 7 * s); X.fillStyle = '#e2604c'; X.fillRect(bx, y, bw * clamp(S.boss.ap / S.boss.apMax, 0, 1), 7 * s); X.font = `700 ${Math.max(15, 16 * s)}px "Zen Kaku Gothic New","Noto Sans TC",sans-serif`; X.textBaseline = 'middle'; X.textAlign = 'right'; X.fillStyle = '#e6eef2'; X.fillText('艦長', bx - 10 * s, y + 4 * s); } X.restore(); h._f = null;
    },
    onEnd(ok) {
      if (!ok) { stopped = true; S.hop = null; panel.hidden = false; input.reset(); input.unlock(); panel.innerHTML = `<div class="campaign-card"><small>跳船</small><h2>蒼焰倒了</h2><button class="btn" data-retry>再來一次</button><a class="btn" href="${page.href}">回標題</a></div>`; return; }
      if (finished) return; finished = true; homing ||= .001; kills += combat().stats.kills;
    },
    finish() { saveChapter(config.next); write('checkpoint', { chapter: config.next }); location.href = new URL('?ch=' + config.next + (new URLSearchParams(location.search).has('mute') ? '&mute' : ''), page).href; },
  };
}
