// 第五章「砲火」：衝過艦砲的彈幕 → 引砲彈炸開他們的海牆和碉堡 → 搶下海岬砲台 → 三門巨砲轟艦隊 → 旗艦「鐵幕」。
import * as THREE from 'three';
import { buildBarrage } from './barrage-set.mjs';
import { GunSeat } from './barrage-gun.mjs';
import { Prey } from './dash-foes.mjs';
import { X0, SEA, START, SHELL, FLAK, GATES, WALL, BUNKER, FORT, GUNS, GUN, LEGS, FLAGSHIP, ground, shore, salvo } from './barrage-plan.mjs';

const read = (k) => { try { return JSON.parse(localStorage.getItem('lastline.' + k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem('lastline.' + k, JSON.stringify(v)); } catch {} };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rr = (a, b) => a + Math.random() * (b - a), smooth = THREE.MathUtils.smoothstep;
const _a = V(), _b = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), none = new THREE.Matrix4().makeScale(0, 0, 0), Zf = V(0, 0, 1), page = new URL('./', import.meta.url);
const BEGIN = [[-40, 612], [-36, 206], [-36, -178], [GUNS[1][0] - GUN.seat, GUNS[1][1]], [GUNS[1][0] - GUN.seat, GUNS[1][1]], [GUNS[1][0] - GUN.seat, GUNS[1][1]]];   // 每一段從哪裡重來

export function createMission({ scene, world, camera, player, hero, fx, config, combat, input, audio, resumeSave, saveChapter }) {
  const set = buildBarrage(scene, world); for (const n of ['lastline-sea']) { const o = scene.getObjectByName(n); if (o) o.visible = false; }
  const keep = new Set([set.root, hero.root, ...set.guns.map((g) => g.root)]), port = scene.children.filter((o) => !keep.has(o) && /^(lvl-|harbor|port|lastline-)/.test(o.name)); for (const o of port) o.visible = false;
  const box = new THREE.Box3(), size = V(); let known = 0, ready = false;
  function tuck() { if (scene.children.length === known) return; known = scene.children.length; for (const o of scene.children) { if (!o.visible || o.userData.dash || keep.has(o) || o.isMesh && !o.frustumCulled) continue; o.userData.dash = 1; if (!o.isMesh && (ready || !o.isGroup)) continue; box.setFromObject(o); if (box.isEmpty()) continue; box.getSize(size); if (box.max.x < 1400 && Math.max(size.x, size.z) < 1600) o.visible = false; } }
  const height0 = world.height.bind(world); world.height = (x, z) => (Math.abs(x - X0) > 700 || Math.abs(z) > 1500 ? height0(x, z) : Math.max(SEA + .5, ground(x - X0, z)));
  world.bounds = { x0: X0 - 140, x1: X0 + 60, z0: GATES[0].z + 14, z1: 640 }; fx.wind?.set(2, 0, 3);
  const light = { sun: world.sun.intensity, hemi: world.hemi.intensity, fog: scene.fog.density }; scene.fog.density = Math.min(light.fog, .00062);

  // 房子、油槽被打壞
  const damage = world._dmg.bind(world); world._dmg = (b, dmg, p, n, big) => { if (!set.props.includes(b)) return damage(b, dmg, p, n, big); if (b.st || !(dmg > 0)) return; b.hp -= dmg; if (b.hp <= 0) wreck(b); };
  function wreck(b) {
    if (b.st) return; b.st = 1; b.k = 0; b.box.top = b.gy + (b.kind === 'tower' ? .5 : 1.4); const at = V(b.cx, b.gy + 5, b.cz), oil = b.kind === 'tank'; boom(at, oil ? 3.4 : 1.3); set.fire(b.u, b.z, oil ? 17 : 9); fx.smokeColumn(at.setY(b.gy + 2), oil ? 60 : 26);
    if (oil) { for (let i = 0; i < 5; i++) combat().events.push({ t: .08 + i * .1, fn: () => boom(V(b.cx + rr(-9, 9), b.gy + rr(2, 14), b.cz + rr(-9, 9)), rr(1.8, 3)) }); area(b.u, b.z, 26, 4200, 700); }
  }

  const S = { leg: 0, active: false, t: 0, next: 3, n: 0, flakT: 0, flakTold: false, flash: 0, near: 0, gateTold: false, shells: [], foesLeft: 0 };
  let film = null, finished = false, stopped = false, kills = 0, time = 0, checkpoint = null, startWave = 0, clock = 0, homing = 0;
  const jump = +new URLSearchParams(globalThis.location?.search || '').get('wave') || 0, saved = jump ? { chapter: 5, wave: jump, hp: 100 } : resumeSave ? read('checkpoint') : null;   // wave＝測試用：直接從第幾段開始
  if (saved?.chapter === 5 && Number.isInteger(saved.wave) && saved.wave > 0 && saved.wave < LEGS.length) { startWave = saved.wave; kills = +saved.kills || 0; time = +saved.time || 0; checkpoint = { ...saved }; }
  const seat = new GunSeat({ set, fx, audio, player, hero, C: combat, film: () => film, flash: (k) => { S.flash = Math.max(S.flash, k); } });
  const gy = (u, z) => Math.max(SEA, ground(u, z));
  function boom(p, k, loud = k) { fx.explosion(p.clone(), k); audio.explosion(p.clone(), Math.min(2.2, loud)); const d = p.distanceTo(player.pos); if (d < 190 && combat()) combat().cockpit.kick('hit', (1 - d / 190) * Math.min(1.1, k * .4), 0); }
  // 爆炸範圍：自己、敵人、碉堡、房子都一樣會受傷
  function area(u, z, r, foe, self, naval = false) {
    const C = combat(), p = player.pos, h = ground(u, z), at = V(X0 + u, h + 3, z); for (const e of C.enemies.slice()) { if (e.dead || e.gone) continue; const R = e.bunker ? r + 9 : r + 3, d = Math.hypot(e.pos.x - X0 - u, e.pos.z - z); if (d > R || e.pos.y - h > 34) continue; const was = e.dead; C.damageEnemy(e, e.bunker ? naval ? 1e6 : 900 : foe * (1 - .45 * d / R), 500, e.chest?.(V()) || e.pos.clone(), V(0, 1, 0), true); if (!was && e.dead && naval) C.note('被自己人炸爛', 'am'); }
    for (const b of set.props) if (!b.st && Math.hypot(b.u - u, b.z - z) < r + 5) wreck(b);
    const d = Math.hypot(p.x - X0 - u, p.z - z), up = p.y - h; if (self && d < r && up < 30 && !C.dead && !film) { C.hurt(self * (1 - .4 * d / r), at, 'shell'); player.vel.y = Math.max(player.vel.y, 14); }
  }

  // ---------------------------------------------------------------- 艦砲
  function fire(u, z, wait = 0) { if (S.shells.length >= 34) return; const far = seat.ships.filter((s) => !s.dead), s = far[Math.floor(Math.random() * far.length)], a = s ? s.muzzle(Math.floor(Math.random() * 2)) : V(X0 + 700, 10, z); S.shells.push({ u, z, y: ground(u, z), t: -wait, T: SHELL.fly, a: [a.x - X0, a.y, a.z], shot: false, s }); }
  function burst(q) {
    const { u, z } = q, y = q.y, wet = y < SEA; if (wet) { seat.splash(u, z, 1.1); audio.explosion(V(X0 + u, SEA, z), .7); area(u, z, SHELL.r * .8, SHELL.foe * .5, SHELL.dmg * .6, true); return; }
    const at = V(X0 + u, y + 2, z); boom(at, 1.55, 1.7); set.fire(u, z, SHELL.r * rr(.78, .95)); S.flash = Math.max(S.flash, clamp(1 - at.distanceTo(player.pos) / 160, 0, .8));
    for (let i = 0; i < 24; i++) { const a = rr(0, 6.28), r = rr(0, 5), k = i < 15 ? 1 : 2.1; set.dirt.emit(u + Math.cos(a) * r, y + 1, z + Math.sin(a) * r, Math.cos(a) * rr(2, 9) * k, rr(20, 50) / k, Math.sin(a) * rr(2, 9) * k, rr(3.4, 7.5), rr(1.1, 2.2), 2.5); }
    area(u, z, SHELL.r, SHELL.foe, SHELL.dmg, true); set.gates.forEach((g, i) => { if (!g.open && g.need && S.leg === i && Math.abs(z - g.z) < SHELL.r + 9 && Math.abs(u - WALL.at) < WALL.half + SHELL.r * .6) hitGate(g); });
  }
  function hitGate(g) { const C = combat(); g.hits++; const at = V(X0 + WALL.at, g.gy + 14, g.z + 4); boom(at, 2); audio.impact(at, 'armor'); audio.groan?.(at, .8); if (g.hits >= g.need) openGate(g); else C.note(`鐵門　${g.hits}／${g.need}`, 'am'); }
  function openGate(g) { if (g.open) return; const C = combat(); g.open = true; g.t = 0; g.box.top = -1e4; C.slowmo = Math.max(C.slowmo, .35); C.note('門開了', 'cy'); audio.collapse?.(V(X0 + WALL.at, g.gy, g.z), 1.4, 1.6); for (let i = 0; i < 6; i++) C.events.push({ t: i * .13, fn: () => boom(V(X0 + WALL.at + rr(-20, 20), g.gy + rr(4, 34), g.z + 4), rr(1.4, 2.6)) }); C.events.push({ t: 1.45, fn: () => { for (let i = 0; i < 40; i++) set.dirt.emit(WALL.at + rr(-24, 24), g.gy + 1, g.z - rr(0, 38), rr(-22, 22), rr(2, 12), rr(-12, 12), rr(6, 11), rr(1.4, 2.6), 2.2); C.cockpit.kick('land', 1.6); audio.land?.(1.6); } }); }
  function shells(dt) {
    let m = 0, k = 0; const M = set.U.marks.value; for (let i = S.shells.length - 1; i >= 0; i--) {
      const q = S.shells[i]; q.t += dt; if (q.t < 0) continue; if (!q.shot) { q.shot = true; if (q.s && !q.s.dead) { const g = q.s.guns[Math.floor(Math.random() * q.s.guns.length)]; g.kick = 1; const p = V(X0 + q.a[0], q.a[1], q.a[2]); fx.muzzle(p, V(-1, .3, 0), 'cannon'); fx.explosion(p, 2.6); if (Math.random() < .5) audio.explosion(p, 1); } }
      const f = q.t / q.T; if (f > .62 && !q.whiz) { q.whiz = true; if (Math.hypot(q.u - (player.pos.x - X0), q.z - player.pos.z) < 46) audio.whiz?.(V(X0 + q.u, q.y + 10, q.z)); } if (f >= 1) { S.shells.splice(i, 1); if (!film || film.kind === 'intro') burst(q); continue; }
      if (m < M.length && q.y > SEA - .5) M[m++].set(q.u, q.z, SHELL.r, clamp(f, .02, 1)); arc(q, f, _a); arc(q, Math.max(0, f - .024), _b); streak(k++, _b, _a, 1.1);
    }
    for (; m < M.length; m++) M[m].z = 0; for (const q of seat.shots) if (k < 46) { const f = clamp(q.t / q.T, 0, 1); seat.spot(q, f, _a); seat.spot(q, Math.max(0, f - (q.foe ? .05 : .09)), _b); _a.x -= X0; _b.x -= X0; streak(k++, _b, _a, q.foe ? 1.5 : 1.9); }
    for (let i = k; i < (S.drawn || 0); i++) set.shells.setMatrixAt(i, none); S.drawn = k; set.shells.count = Math.max(1, k); if (!k) set.shells.setMatrixAt(0, none); set.shells.instanceMatrix.needsUpdate = true;
  }
  const arc = (q, f, o) => o.set(lerp(q.a[0], q.u, f), lerp(q.a[1], Math.max(q.y, SEA), f) + Math.sin(Math.PI * f) * SHELL.apex, lerp(q.a[2], q.z, f));
  const streak = (i, a, b, w) => { const L = a.distanceTo(b); if (L < .01) { set.shells.setMatrixAt(i, none); return; } set.shells.setMatrixAt(i, _m.compose(_s.addVectors(a, b).multiplyScalar(.5).clone(), _q.setFromUnitVectors(Zf, b.clone().sub(a).normalize()), V(w, w, L))); };
  function gunnery(dt) {
    const L = LEGS[S.leg]; if (!S.active || !L?.salvos?.length || film) return; if ((S.next -= dt) > 0) return; const p = player.pos, u = p.x - X0; S.next = L.gap * rr(.88, 1.12); let kind = L.salvos[S.n++ % L.salvos.length]; const g = set.gates[S.leg]; if (g?.need && !g.open && p.z - g.z < 50) kind = 'lead';   // 站到門前：砲彈就往門口來
    // 站在門前或碉堡旁邊：一定有一發打歪，砸到他們自己
    if (g?.need && !g.open && p.z - g.z < 46) fire(WALL.at + rr(-14, 14), g.z + 7, .3); const pill = S.leg === 1 && pills.find((e) => !e.dead && Math.hypot(e.b.u - u, e.b.z - p.z) < 48); if (pill) fire(pill.b.u + rr(-6, 6), pill.b.z + rr(0, 9), .35);
    for (const [x, z, t] of salvo(kind, { u, z: p.z }, { u: player.vel.x, z: player.vel.z })) fire(x, z, t);
  }
  function flak(dt, C) {
    const p = player.pos, up = p.y - gy(p.x - X0, p.z); if (seat.on || film || C.dead || S.leg > 1 || up < FLAK.h) { S.flakT = .5; return; } if (!S.flakTold) { S.flakTold = true; C.note('飛低一點', 'rd'); } if ((S.flakT -= dt) > 0) return; S.flakT = FLAK.every; const q = p.clone().add(V(rr(-16, 16), rr(0, 22), rr(-16, 16))); fx.explosion(q, .7); audio.explosion(q, .7); C.hurt(FLAK.dmg, q, 'blast');
  }

  // ---------------------------------------------------------------- 碉堡
  const pills = [];
  function arm() { const C = combat(); pills.length = 0; set.bunkers.forEach((b, i) => { b.set(true); const e = new Prey(C.nextId++, { label: '碉堡', ap: BUNKER.ap, score: 300, r: BUNKER.r, half: 2, scale: .8, onKilled: () => { b.set(false); const at = V(X0 + b.u, b.y + 6, b.z); boom(at, 3); for (let k = 0; k < 5; k++) C.events.push({ t: .1 + k * .12, fn: () => boom(at.clone().add(V(rr(-9, 9), rr(0, 7), rr(-7, 7))), rr(1.6, 2.8)) }); set.fire(b.u, b.z, 18); fx.smokeColumn(at, 70); if (pills.every((q) => q.dead) && !set.gates[1].open) C.events.push({ t: .9, fn: () => openGate(set.gates[1]) }); } }); e.bunker = true; e.big = true; e.b = b; e.i = i; e.K.dead = 0; e.pos.set(X0 + b.u, b.y + 6.5, b.z + 3); e.fireCd = 3 + i; pills.push(e); C.enemies.push(e); }); }
  function pillbox(dt, C) {
    for (const e of pills) { if (e.dead) continue; const b = e.b, pc = hero.bones.torso.getWorldPosition(V()), d = pc.distanceTo(e.pos), yaw = Math.atan2(pc.x - X0 - b.u, pc.z - b.z - 7); b.c.rotation.y += (clamp(yaw, -1.05, 1.05) - b.c.rotation.y) * (1 - Math.exp(-dt * 3)); b.c.rotation.x = -clamp(Math.atan2(pc.y - b.y - 6, d), -.2, .5); if (film || C.dead || d > 330 || Math.abs(yaw) > 1.2) continue; if ((e.fireCd -= dt) <= 0) { e.fireCd = rr(3.4, 5); e.warn = 1; const m = b.c.localToWorld(V(0, 0, 9)); fx.muzzle(m, pc.clone().sub(m).normalize(), 'cannon'); audio.cannon(m); C.shell(e, m, pc.clone(), 230, 420); } }
  }

  // ---------------------------------------------------------------- 一段一段
  function begin(k) {
    const L = LEGS[k], C = combat(); Object.assign(S, { leg: k, active: true, t: 0, next: k ? 2.2 : 1.2, n: 0 }); kills += C.stats.kills; C.stats.kills = 0; checkpoint = { chapter: 5, wave: k, hp: 100, kills, time, customsClue: null, support: config.support }; write('checkpoint', checkpoint); saveChapter(5); bounds();
    for (const [kind, u, z, t] of L.foes || []) C.events.push({ spawn: true, t, fn: () => { const e = C.spawn(kind, 0, 1, { x: X0 + u, z, tx: player.pos.x, tz: player.pos.z, ground: kind === 'tank' }); if (k === 2 && kind === 'ace') { e.ap = e.apMax *= 1.5; e.label = '砲台守將'; } } });
    if (k === 1) arm(); if (L.hold) { seat.leave(); C.note('他們搶上來了', 'rd'); } if (L.gun) { seat.begin(k); if (L.boss) startFilm('flag'); }
  }
  const alive = () => { const C = combat(); return C.enemies.some((e) => !e.dead && !e.gone && !e.bunker) || C.events.some((e) => e.spawn); };
  function done() { if (!S.active) return true; if (S.leg === 0) return set.gates[0].open; if (S.leg === 1) return set.gates[1].open; return S.leg === 2 || LEGS[S.leg]?.hold ? !alive() : seat.done; }
  function bounds() { const B = world.bounds; B.z0 = !set.gates[0].open ? GATES[0].z + 14 : !set.gates[1].open ? GATES[1].z + 14 : FORT.z - FORT.hz + 6; B.x0 = X0 - 140; B.x1 = X0 + (player.pos.z < -260 ? FORT.u + FORT.hu : shore(player.pos.z) + 26); B.z1 = S.leg >= 2 && S.active ? -210 : 640; }
  function scenery(k) {   // 從檢查點開始：前面的門已經開了、碉堡已經垮了
    const C = combat(); S.shells.length = 0; pills.length = 0; set.clear(); Object.assign(S, { leg: k, active: false, t: 0, flakT: 0, flash: 0, near: 0 }); film = null; homing = 0; set.gates.forEach((g, i) => g.reset(k > i)); set.bunkers.forEach((b) => b.set(k < 2)); for (const p of set.props) { p.st = 0; p.k = 0; p.hp = p.hpMax; p.box.top = p.gy + set.KIND[p.kind].h; set.drawProp(p); }
    seat.reset(); if (k < 4) seat.far(k); S.near = 0; if (k >= 3) { const [u, z] = BEGIN[3]; player.pos.set(X0 + u, FORT.y + .3, z); seat.fresh = true; } void C; bounds();
  }
  function lights(dt) { S.flash = Math.max(0, S.flash - dt * 2.6); world.hemi.intensity = light.hemi * (1 + S.flash * 2.2); }

  // ---------------------------------------------------------------- 電影鏡頭
  const FILM = { intro: 7.4, flag: 5.4, end: 9.6 };
  const look = (x, y, z, a, b, c, fov = 56) => { camera.position.set(X0 + x, y, z); camera.up.set(0, 1, 0); camera.lookAt(X0 + a, b, c); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } };
  const mechAt = (u, y, z, yaw, fly = true) => { player.pos.set(X0 + u, y, z); player.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = 0; player.flying = fly; player.grounded = !fly; player.flightAltitude = y; player.thrust = fly ? 1 : 0; };
  function startFilm(kind) { film = { kind, t: 0, n: 0 }; const C = combat(); if (C && kind !== 'intro') { C.missiles.forEach((M) => { M.life = 0; }); C.events = C.events.filter((e) => !e.spawn); } }
  function endFilm() { const k = film.kind; film = null; if (k === 'intro') { mechAt(START.x - X0, ground(START.x - X0, START.z), START.z, START.yaw, false); player.pitch = -.06; } if (k === 'flag') { player.yaw = GUN.yaw; player.pitch = -.05; } if (k === 'end') { S.leg = 9; S.active = false; S.over = true; homing = .001; } }
  const cue = (t, n, fn) => { if (film.n === n && film.t >= t) { film.n++; fn(); } };
  function frame(dt) {
    tuck(); if (!film) { if (homing) home(dt); return; } const t = film.t += dt, sh = (k) => rr(-k, k);
    if (film.kind === 'intro') {
      const gyy = ground(-40, START.z), k = smooth(t, 4.9, 6.5); mechAt(lerp(-64, -40, k), lerp(gyy + 74, gyy, k * k), lerp(690, START.z, k), START.yaw, t < 6.4); if (t > 6.4 && !film.land) { film.land = true; fx.dust(player.pos.clone(), 3); audio.land?.(1.3); }
      const sp = seat.ships; cue(.7, 0, () => { for (let i = 0; i < 12; i++) fire(-104 + (i * 37) % 120, 560 - i * 21, i * .13); });
      const s = sp[4]; if (t < 2.3 && s) { const q = s.root.position; look(q.x - 74 + t * 5, 15, q.z - 150 + t * 7, q.x - 4, 24, q.z - 40, 50); } else if (t < 4.7) { const q = smooth(t, 2.3, 4.7); look(lerp(-20, -34, q) + sh(.14), lerp(9, 12, q) + sh(.14), 640, lerp(20, -50, q), lerp(16, 9, q), lerp(470, 440, q), 62); } else { const q = smooth(t, 4.7, 7.3); look(lerp(-22, -40, q), lerp(gyy + 5, gyy + 24, q), lerp(590, START.z + 38, q), lerp(-62, -40, q), lerp(gyy + 50, gyy + 15, q), lerp(690, 560, q), 64); }
    } else if (film.kind === 'flag') { const s = seat.flag, q = s.root.position, k = smooth(t, 0, 5.4); mechAt(...seatAt(), GUN.yaw, false); look(q.x - lerp(150, 210, k), lerp(9, 46, k), q.z - lerp(170, 60, k), q.x, lerp(22, 28, k), q.z - lerp(60, 0, k), 54); }
    else {   // 旗艦最後一輪齊射：砲台沒了，蒼焰跳出去
      const s = seat.flag, F = FORT; cue(.2, 0, () => { for (const g of s.guns) g.g.visible = false; for (let i = 0; i < 9; i++) combat().events.push({ t: i * .11, fn: () => { const p = s.root.localToWorld(V(i % 2 ? 10 : -10, 28, -20 + i * 8)); fx.missile && combat().missiles.push({ own: 'enemy', pos: p, vel: V(-20, 48, rr(-8, 8)), target: null, t: 0, speed: 50, vmax: 170, acc: 100, turn: 0, dmg: 0, h: fx.missile('enemy'), life: 2.2, from: p.clone() }); fx.explosion(p, 1.6); audio.missileLaunch3d(p); } }); });
      cue(3.0, 1, () => { [0, 2, 1].forEach((i, n) => combat().events.push({ t: n * .55, fn: () => { const g = set.guns[i]; g.wreck(); const at = g.pivot.clone(); boom(at, 4.4, 2.2); S.flash = 1.4; for (let k = 0; k < 6; k++) combat().events.push({ t: .08 + k * .1, fn: () => boom(at.clone().add(V(rr(-20, 14), rr(-8, 12), rr(-16, 16))), rr(2, 3.8)) }); fx.smokeColumn(at, 90); } })); });
      const j = smooth(t, 3.7, 8.6), y0 = F.y; if (t < 3.7) mechAt(...seatAt(), GUN.yaw, false); else { if (!film.go) { film.go = true; seat.on = false; audio.boost?.(1); fx.dust(player.pos.clone(), 4); } mechAt(lerp(26, 250, j ** 1.6), y0 + Math.sin(Math.min(1, j * 1.5) * Math.PI * .5) * 34 - j * j * 26, F.z + j * 14, GUN.yaw); }
      const q = s.root.position; if (t < 2.7) look(q.x - 180, 34 + t * 5, q.z + 120 - t * 10, q.x - 10, 30 + t * 9, q.z, 56); else if (t < 5.4) { const k = smooth(t, 2.7, 5.4); look(lerp(112, 126, k) + sh(.2), y0 + lerp(10, 16, k) + sh(.2), F.z - lerp(66, 78, k), lerp(34, 70, k), y0 + lerp(8, 22, k), F.z, 62); } else { const P = player.pos, k = smooth(t, 5.4, 9.4); look(P.x - X0 - lerp(34, 46, k), P.y + lerp(12, 20, k), P.z + lerp(16, 6, k), P.x - X0 + 60, P.y + 2, P.z - 4, 60); }
    }
    if (t > FILM[film.kind]) endFilm();
  }
  const seatAt = () => [GUNS[1][0] - GUN.seat, FORT.y + .3, GUNS[1][1]];
  function home(dt) { homing += dt; const t = homing; mechAt(250 + t * 34, FORT.y + 8 + Math.sin(t) * 2, FORT.z + 14, GUN.yaw); const P = player.pos; look(P.x - X0 - 46, P.y + 20, P.z + 6, P.x - X0 + 60, P.y + 2, P.z - 4, 60); }

  const panel = document.createElement('section'); panel.className = 'campaign-panel'; panel.hidden = true; document.body.append(panel);
  const close = () => { panel.hidden = true; stopped = false; input.reset(); if (!input.touch.on) input.lock(); };
  panel.addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) { close(); combat().missionRetry(); } });
  if (startWave) config.start = { ...config.start, lines: [] };
  tuck(); ready = true; scenery(startWave); if (!startWave) startFilm('intro');

  // HUD 上的目標：畫面外就貼在邊上
  function pin(h, p, name, sub = '') {
    const X = h.x, s = Math.max(.85, h.s), q = _a.copy(p).project(camera), back = q.z > 1; let x = (q.x * .5 + .5) * h.w, y = (.5 - q.y * .5) * h.h; if (back) { x = h.w - x; y = h.h * .8; } const out = back || x < 60 || x > h.w - 60 || y < 90 || y > h.h - 130; x = clamp(x, 60 * s, h.w - 60 * s); y = clamp(y, 120 * s, h.h - 170 * s);
    X.save(); X.globalAlpha = 1; X.fillStyle = '#ffc46b'; X.strokeStyle = 'rgba(5,12,16,.85)'; X.lineWidth = 3 * s; X.beginPath(); X.moveTo(x, y + 13 * s); X.lineTo(x - 11 * s, y - 3 * s); X.lineTo(x + 11 * s, y - 3 * s); X.closePath(); X.stroke(); X.fill(); X.font = `700 ${Math.max(15, 16 * s)}px "Zen Kaku Gothic New","Noto Sans TC",sans-serif`; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.strokeText(name, x, y - 11 * s); X.fillText(name, x, y - 11 * s); if (sub && !out) { X.strokeText(sub, x, y - 31 * s); X.fillStyle = '#fff'; X.fillText(sub, x, y - 31 * s); } X.restore(); h._f = null;
  }
  return {
    quiet: true, kinds: ['grunt', 'brawler', 'ace', 'heavy', 'tank'], state: S, set, battery: seat, panel, get seat() { return seat.on; },
    warm: [
      [V(X0 - 40, 26, 640), V(X0 - 30, 6, 500), () => { for (let i = 0; i < 4; i++) set.U.marks.value[i].set(-60 + i * 24, 540, 15, .6); set.fire(-40, 520, 14); seat.splash(20, 500, 1); }], [V(X0 - 30, 30, 200), V(X0 - 36, 10, 0), () => { set.bunkers[0].set(false); wreck(set.props[3]); }],
      [V(X0 - 30, 54, -300), V(X0 + 60, 36, -470), () => { set.bunkers[0].set(true); }], [V(X0 + 10, 70, -470), V(X0 + 700, 10, -300), () => { const s = seat.ships[1]; if (!s) return; s.charge = 1; seat.glow(s); s.charge = 0; }], [V(X0 + 400, 40, -500), V(X0 + 20, 36, -470)],
    ],
    warmed() { scenery(startWave); if (!startWave) startFilm('intro'); }, get startWave() { return startWave; }, get hasCheckpoint() { return checkpoint !== null; }, get blocked() { return stopped || finished; }, get waveComplete() { return !film && done(); }, get film() { return !!film || homing > 0; }, frame,
    skip() { if (film && film.t > .8 && film.kind !== 'end') film.t = Math.max(film.t, FILM[film.kind] - .01); },
    pilot: (inp) => seat.pilot(inp), eye: (dt, cam) => seat.eye(dt, cam),
    ready(k) {
      if (this.blocked || film) return false; const p = player.pos; if (k === 0) return true; if (k === 1) return set.gates[0].open && p.z < GATES[0].z - 14; if (k === 2) return set.gates[1].open && p.z < GATES[1].z - 14;
      if (k === 3 || k === FLAGSHIP) { if (startWave === k && !S.active || seat.fresh) return true; S.near = 1; return Math.hypot(p.x - X0 - GUNS[1][0], p.z - GUNS[1][1]) < 27 && p.y < FORT.y + 60; } return true;
    },
    onWave(k) { begin(k); },
    restart() { close(); finished = false; const k = checkpoint?.wave ?? 0; scenery(k); return k; },
    tick(dt) {
      tuck(); clock += dt; if (stopped) return; const C = combat(); S.t += dt; if (!C.dead && C.phase === 'fight') time += dt; bounds(); if (set.gates[S.leg]?.open && S.active && S.leg < 2) S.active = false;
      gunnery(dt); seat.tick(dt); shells(dt); if (S.leg === 1) pillbox(dt, C); flak(dt, C); set.tick(dt, clock); lights(dt);
      if (S.leg === FLAGSHIP && seat.done && !film && !S.over && !C.dead) startFilm('end');
      if (S.leg >= 2 && S.active && !seat.on) { const n = C.enemies.filter((e) => !e.dead && !e.gone).length, w = C.events.filter((e) => e.spawn && !e.now); if (w.length && n < 2) { const t = Math.min(...w.map((e) => e.t)) - .8; if (t > 0) for (const e of w) e.t -= t; } else if (n >= 7) for (const e of w) e.t += dt; }   // 打得快就早點來下一批
      if (S.leg < 2 && S.active) { const n = C.enemies.filter((e) => !e.dead && !e.gone).length, w = C.events.filter((e) => e.spawn && !e.now); if (w.length && n - pills.filter((e) => !e.dead).length < 1) { const t = Math.min(...w.map((e) => e.t)) - 1.4; if (t > 0) for (const e of w) e.t -= t; } if (!w.length && n < 2 + pills.filter((e) => !e.dead).length && S.t > 40) { S.t = 20; const z = Math.max(GATES[S.leg].z + 40, player.pos.z - 130); C.events.push({ spawn: true, t: 1, fn: () => C.spawn('grunt', 0, 1, { x: X0 - 60, z, tx: player.pos.x, tz: player.pos.z }) }); } }
    },
    cinematic() {},
    draw(h) {
      const C = combat(); if (film || homing || C.dead) return; const X = h.x, W = h.w, s = Math.max(.85, h.s);
      const g = set.gates[S.leg]; if (S.active && g && !g.open) { if (g.need) pin(h, V(X0 + WALL.at, g.gy + 30, g.z), player.pos.z - g.z < 46 ? '等砲彈' : '到門前', g.hits ? `${g.hits}／${g.need}` : ''); } else if (!S.active && S.leg < 2 && g?.open) pin(h, V(X0 + WALL.at, g.gy + 20, g.z - 20), '往前');
      else if ((S.leg === 2 || LEGS[S.leg]?.hold) && !seat.on && C.phase === 'fight' && !alive()) pin(h, _b.copy(set.guns[1].pivot).setY(FORT.y + 24), '跳上巨砲'); else if (S.leg === 2 && player.pos.z > -330) pin(h, V(X0 + 30, FORT.y + 26, FORT.z), '砲台');
      if (!seat.on) return; X.save(); X.globalAlpha = 1; const cx = W / 2, cy = h.h / 2, r = clamp(1 - seat.cd / GUN.reload, 0, 1);
      // 準心：裝填的弧；鎖到的船畫框
      X.lineCap = 'butt'; X.strokeStyle = 'rgba(8,16,20,.6)'; X.lineWidth = 7 * s; X.beginPath(); X.arc(cx, cy, 46 * s, Math.PI * .75, Math.PI * 2.25); X.stroke(); X.strokeStyle = r >= 1 ? '#8ff0c4' : '#ffc46b'; X.lineWidth = 4 * s; X.beginPath(); X.arc(cx, cy, 46 * s, Math.PI * .75, Math.PI * (.75 + 1.5 * r)); X.stroke(); X.lineWidth = 2 * s; for (const [a, b] of [[-1, 0], [1, 0], [0, 1]]) { X.beginPath(); X.moveTo(cx + a * 14 * s, cy + b * 14 * s); X.lineTo(cx + a * 32 * s, cy + b * 32 * s); X.stroke(); } X.fillStyle = '#fff'; X.fillRect(cx - 1.5 * s, cy - 1.5 * s, 3 * s, 3 * s);
      const L = seat.lock; if (L) { const q = _a.copy(L.p).project(camera), x = (q.x * .5 + .5) * W, y = (.5 - q.y * .5) * h.h, k = 20 * s, hot = L.kind === 'mag'; X.strokeStyle = hot ? '#ff6659' : '#ffc46b'; X.lineWidth = 3 * s; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { X.beginPath(); X.moveTo(x + a * k, y + b * k * .5); X.lineTo(x + a * k, y + b * k); X.lineTo(x + a * k * .5, y + b * k); X.stroke(); } }
      // 哪一艘要開砲：畫面外也看得到
      for (const q of seat.ships) if (!q.dead && q.charge > 0) { const P = _b.copy(q.guns[q === seat.flag ? q.which : 0].g.getWorldPosition(V())).project(camera), f = q.charge / (q === seat.flag ? 4.2 : 3.4), x = clamp((P.x * .5 + .5) * W, 50 * s, W - 50 * s), y = clamp((.5 - P.y * .5) * h.h - 34 * s, 130 * s, h.h - 180 * s); X.fillStyle = 'rgba(8,14,18,.72)'; X.fillRect(x - 27 * s, y - 4 * s, 54 * s, 8 * s); X.fillStyle = '#ff5a48'; X.fillRect(x - 25 * s, y - 2 * s, 50 * s * f, 4 * s); }
      X.font = `700 ${Math.max(15, 16 * s)}px "Zen Kaku Gothic New","Noto Sans TC",sans-serif`; X.textBaseline = 'middle'; if (seat.mode === 'fleet') { X.textAlign = 'center'; X.fillStyle = '#e6eef2'; const y = h.h * .245; for (let i = 0; i < seat.total; i++) { const x = cx + (i - (seat.total - 1) / 2) * 34 * s, off = i < seat.sunk; X.fillStyle = off ? 'rgba(120,140,148,.35)' : '#e2604c'; X.beginPath(); X.moveTo(x - 13 * s, y - 3 * s); X.lineTo(x + 13 * s, y - 3 * s); X.lineTo(x + 9 * s, y + 5 * s); X.lineTo(x - 9 * s, y + 5 * s); X.closePath(); X.fill(); X.fillRect(x - 4 * s, y - 9 * s, 8 * s, 6 * s); } }
      else if (seat.flag) { const bw = 420 * s, bx = cx - bw / 2, by = h.h * .245; X.fillStyle = 'rgba(5,13,18,.6)'; X.fillRect(bx, by, bw, 7 * s); X.fillStyle = '#e2604c'; X.fillRect(bx, by, bw * clamp(seat.life, 0, 1), 7 * s); X.textAlign = 'right'; X.fillStyle = '#e6eef2'; X.fillText('鐵幕', bx - 10 * s, by + 4 * s); }
      X.restore(); h._f = null;
    },
    onEnd(ok) {
      if (!ok) { stopped = true; panel.hidden = false; input.reset(); input.unlock(); panel.innerHTML = `<div class="campaign-card"><small>砲火</small><h2>蒼焰倒了</h2><button class="btn" data-retry>再來一次</button><a class="btn" href="${page.href}">回標題</a></div>`; return; }
      if (finished) return; finished = true; homing ||= .001; kills += combat().stats.kills;
    },
    finish() { saveChapter(config.next); write('checkpoint', { chapter: config.next }); location.href = new URL('?ch=' + config.next + (new URLSearchParams(location.search).has('mute') ? '&mute' : ''), page).href; },
  };
}
