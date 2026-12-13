import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Arena, MUSOU_FLURRY } from '../2d/combat.js';
import { createCombatFx, koGrade, swingHitstop, QUALITY } from '../3d-next/combat-fx.js';
import { HEROES } from '../3d-next/heroes.js';

const STEP = 1 / 60;

// ---------------------------------------------------------------------------------------------
// 1a. Spin fix: freezing the camera-yaw basis used for camera-relative input during the musou breaks the
// hero-facing <-> camera-yaw feedback loop described in battle.js (syncCamera / the frame() input transform).
// This mirrors that small piece of battle.js math directly (battle.js itself cannot be imported standalone: it
// touches `location`/`document` at module scope) against the real Arena flurry simulation.
// ---------------------------------------------------------------------------------------------

const yawFromFacing = facing => Math.PI / 2 - facing;
const turnToward = (from, to, rate) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * rate;

function simulateHeldDirection({ lockDuringMusou }) {
  const arena = new Arena({
    seed: 5, warriorMode: true, musou: true, director: true, jump: true, musouFlurry: true,
    bounds: { minX: -4000, maxX: 4000, minY: -4000, maxY: 4000 },
  });
  arena.drainEvents();
  arena.hero.energy = 100;
  let cameraYaw = Math.PI, musouYawLock = null, started = false;
  let baseFacing = null, maxDelta = 0;
  const total = MUSOU_FLURRY.standard.duration + 0.5;
  for (let t = 0; t < total; t += STEP) {
    const inMusou = !!(arena.attack?.flurry && arena.hero.action === 'special');
    if (inMusou && baseFacing === null) baseFacing = arena.hero.facing;   // facing right as the flurry takes over
    const yawBasis = lockDuringMusou ? (musouYawLock ?? cameraYaw) : cameraYaw;
    if (lockDuringMusou) musouYawLock = inMusou ? (musouYawLock ?? cameraYaw) : null;
    const fx = Math.sin(yawBasis), fz = Math.cos(yawBasis);
    // player holds a single fixed physical direction the whole time (inputX = 1, inputY = 0)
    const moveX = fx * -0 + -fz * 1, moveZ = fz * -0 + fx * 1;
    const input = { x: moveX, y: moveZ };
    if (!started) { input.special = true; started = true; }
    arena.update(STEP, input);
    arena.drainEvents();
    if (!(lockDuringMusou && inMusou)) {
      cameraYaw = turnToward(cameraYaw, yawFromFacing(arena.hero.facing), Math.min(1, STEP * 1.6));
    }
    // only the spin *during* the musou is the bug being fixed; ordinary camera-relative steering resumes
    // (and legitimately turns the hero) once control returns to the player.
    if (inMusou && baseFacing !== null) {
      const wrapped = ((arena.hero.facing - baseFacing + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      maxDelta = Math.max(maxDelta, Math.abs(wrapped));
    }
  }
  return maxDelta * 180 / Math.PI;
}

test('musou camera-yaw lock stops the hero spinning while a direction is held through the whole flurry', () => {
  const locked = simulateHeldDirection({ lockDuringMusou: true });
  const unlocked = simulateHeldDirection({ lockDuringMusou: false });
  assert.ok(locked < 45, `locked facing drift ${locked.toFixed(1)}°`);
  assert.ok(unlocked > locked + 20, `unlocked (${unlocked.toFixed(1)}°) should drift far more than locked (${locked.toFixed(1)}°)`);
});

// ---------------------------------------------------------------------------------------------
// leapAt / sweeps: opt-in MUSOU_FLURRY fields, only surfaced through musouStart / swing events; the 2.5D game
// and any Arena without musouFlurry must never see them.
// ---------------------------------------------------------------------------------------------

function arena3d(options = {}) {
  const arena = new Arena({
    seed: 9, warriorMode: true, musou: true, director: true, jump: true, musouFlurry: true,
    bounds: { minX: -2000, maxX: 4000, minY: -2000, maxY: 3000 }, ...options,
  });
  arena.drainEvents();
  return arena;
}
function run(arena, seconds, input = {}) {
  const events = [];
  for (let t = 0; t < seconds - 1e-9; t += STEP) { arena.update(STEP, input); events.push(...arena.drainEvents()); }
  return events;
}

test('musouStart carries leapAt/sweeps (opt-in) and the named swings are flagged sweep:true', () => {
  for (const [isTrueHp, F] of [[100, MUSOU_FLURRY.standard], [30, MUSOU_FLURRY.true]]) {
    const arena = arena3d();
    arena.hero.energy = 100;
    arena.hero.hp = isTrueHp;
    const events = run(arena, F.duration + 0.1, { special: true });
    const start = events.find(event => event.type === 'musouStart');
    assert.equal(start.leapAt, F.leapAt);
    assert.deepEqual(start.sweeps, F.sweeps);
    const swings = events.filter(event => event.type === 'swing' && event.flurry);
    assert.equal(swings.length, F.swings);
    for (const swing of swings) assert.equal(swing.sweep, F.sweeps.includes(swing.index + 1), `swing ${swing.index + 1} sweep flag`);
    assert.equal(swings.filter(event => event.sweep).length, F.sweeps.length);
  }
});

test('a plain musou special (no musouFlurry) never emits musouStart, leapAt or sweeps', () => {
  const arena = new Arena({ seed: 1, warriorMode: true, musou: true, director: true });   // musouFlurry: false
  arena.hero.energy = 100;
  const events = run(arena, 2.2, { special: true });
  assert.equal(events.some(event => event.type === 'musouStart'), false);
  const special = events.find(event => event.type === 'special');
  assert.ok(special);
  assert.equal('leapAt' in special, false);
  assert.equal(events.some(event => 'sweep' in event), false);
});

test('the 2.5D game (default Arena) has no musouFlurry state at all', () => {
  const arena = new Arena({ seed: 17, warriorMode: true });   // game/2d/main.js's exact construction
  assert.equal(arena.musouFlurry, false);
  arena.hero.energy = 999;
  const events = run(arena, 1.5, { special: true });
  assert.equal(events.some(event => event.type === 'musouStart'), false);
});

// ---------------------------------------------------------------------------------------------
// Pure helpers: KO grade stamp and the data-driven, accelerating hit-stop schedule.
// ---------------------------------------------------------------------------------------------

test('koGrade: 撃/斬/破/天 thresholds, highest one at or below the count wins', () => {
  assert.equal(koGrade(0), '撃');
  assert.equal(koGrade(5), '撃');
  assert.equal(koGrade(6), '斬');
  assert.equal(koGrade(11), '斬');
  assert.equal(koGrade(12), '破');
  assert.equal(koGrade(19), '破');
  assert.equal(koGrade(20), '天');
  assert.equal(koGrade(999), '天');
});

test('swingHitstop starts longer and shortens toward the last swing', () => {
  const first = swingHitstop(0, 10), last = swingHitstop(9, 10);
  assert.ok(first > last, `first ${first} should be longer than last ${last}`);
  assert.ok(first <= 0.06 && last >= 0.02, 'stays inside a sane hit-stop range');
  let prev = Infinity;
  for (let i = 0; i < 10; i++) { const v = swingHitstop(i, 10); assert.ok(v <= prev + 1e-9, `swing ${i} did not shorten monotonically`); prev = v; }
});

// ---------------------------------------------------------------------------------------------
// combat-fx rig shared by the draw-budget / allocation / occlusion tests below.
// ---------------------------------------------------------------------------------------------

function makeHero() {
  const bones = [new THREE.Bone(), new THREE.Bone()];
  bones[0].name = 'Hips'; bones[1].name = 'J_Bip_R_Hand';
  bones[1].position.y = 1;
  bones[0].add(bones[1]);
  const skinned = (geometry, name) => {
    const count = geometry.attributes.position.count;
    const index = new Uint16Array(count * 4), weight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) { index[i * 4] = geometry.attributes.position.getY(i) > 0.5 ? 1 : 0; weight[i * 4] = 1; }
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshToonMaterial({ color: 0x8866ff }));
    mesh.name = name;
    return mesh;
  };
  const model = new THREE.Group();
  const body = skinned(new THREE.BoxGeometry(0.4, 1.6, 0.3, 1, 4, 1).translate(0, 0.8, 0), 'Body');
  const sword = skinned(new THREE.BoxGeometry(0.05, 0.05, 1.0).translate(0, 1, 0.6), 'Hero_sword');
  model.add(bones[0], body, sword);
  const skeleton = new THREE.Skeleton(bones);
  model.updateMatrixWorld(true);
  body.bind(skeleton); sword.bind(skeleton);
  const hero = new THREE.Group();
  hero.add(model);
  return { hero, model, sword };
}
function fakeRenderer() {
  return { compile() {}, domElement: { width: 1280, height: 720 }, copyFramebufferToTexture() {} };
}
function makeFx(quality = 'desktop') {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
  camera.position.set(0, 2.5, 4);
  camera.lookAt(0, 1, 0);
  const rig = makeHero();
  scene.add(rig.hero);
  const target = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.6), new THREE.MeshStandardMaterial({ color: 0x333333 }));
  target.position.set(0, 0, -1.5);
  scene.add(target);
  const renderer = fakeRenderer();
  const fx = createCombatFx({ THREE, scene, camera, renderer, hero: rig.hero, heroModel: rig.model, sword: rig.sword, quality, seed: 5 });
  return { fx, scene, camera, rig, target, renderer };
}

const at = new THREE.Vector3(0, 0, -1.5);

/** Drives one full 天刃 long-form musou (real MUSOU_FLURRY timing, sweeps and leapAt) through combat-fx, calling
 * cameraPre/cameraPost every step (like battle.js) so the post-cleave screen split actually captures. Returns the
 * highest fx.stats() seen from the finisher through a short recovery window. */
function runLongMusou(fx, camera, target, { isTrue = false, enemies, flurry = MUSOU_FLURRY } = {}) {
  const F = isTrue ? flurry.true : flurry.standard;
  const every = (F.swingEnd - F.swingStart) / (F.swings - 1);
  const swingTimes = Array.from({ length: F.swings }, (_, i) => F.swingStart + i * every);
  fx.onEvent({
    type: 'musouStart', true: isTrue, duration: F.duration, radius: F.radius, finishRadius: F.finishRadius,
    swings: swingTimes, impact: F.impact, timeScale: F.timeScale, freezes: F.freezes, leapAt: F.leapAt, sweeps: F.sweeps, facing: 0,
  }, at, target);
  const frame = () => { fx.update(STEP, STEP * fx.timeScale(), { heroAction: 'special', enemies }); fx.cameraPre(camera); fx.cameraPost(camera); };
  let game = 0, swing = 0, guard = 0;
  while (game < F.impact - 1e-6 && guard++ < 3000) {
    if (swing < F.swings && game >= swingTimes[swing] - 1e-9) {
      fx.onEvent({ type: 'swing', kind: 'special', index: swing, last: swing === F.swings - 1, radius: F.radius, true: isTrue, sweep: F.sweeps.includes(swing + 1) }, at, target);
      fx.onEvent({ type: 'hitstop', duration: 0.06 }, at);
      swing++;
    }
    game += STEP * fx.timeScale();
    frame();
  }
  fx.onEvent({ type: 'musouFinish', radius: F.finishRadius, true: isTrue }, at, target);
  frame();
  let peak = fx.stats();
  for (let i = 0; i < 20; i++) { frame(); const s = fx.stats(); if (s.drawCalls > peak.drawCalls) peak = s; }
  return peak;
}

// ---------------------------------------------------------------------------------------------
// Draw-call budget at the 天刃 finale's peak, both quality tiers.
// ---------------------------------------------------------------------------------------------

for (const quality of ['desktop', 'mobile']) {
  test(`天刃 finale draw-call budget at peak (${quality})`, () => {
    const { fx, camera, target } = makeFx(quality);
    const base = 2 + 1 + QUALITY[quality].ghosts + 1;   // 2 particle pools + 1 strip batch + ghosts + aura
    const peak = runLongMusou(fx, camera, target, { isTrue: true });
    // +5: spirit blade, flame shroud, split quad, ground shockwave, finisher blast wall
    assert.ok(peak.cinematicDraws <= 5, `cinematic draws ${peak.cinematicDraws} exceed the +5 budget`);
    assert.ok(peak.drawCalls <= base + 5, `peak draws ${peak.drawCalls} exceed ${base + 5} (${quality})`);
    fx.dispose();
  });
}

// ---------------------------------------------------------------------------------------------
// Round 8: "something white stays on screen after the ultimate" (live bug report). Root cause: once musou.active
// flipped false, updateMusou()'s early return stopped calling updateSpirit() at all -- the only place that
// force-hides the spirit blade / flame shroud -- so whatever visible/opacity state they happened to be in at that
// exact instant froze forever. Compounding it, updateSpirit()'s 'hidden'->'growing' trigger didn't check
// musou.impactT, so if the blade finished a full cleave->fade->hidden cycle while still inside the post-impact
// recovery window (musou.active not false yet), it immediately restarted growing, which the impactT>=0 block then
// forced straight back into 'cleaving' -- an infinite regrow loop that could freeze mid-cycle, mesh visible, the
// moment musou.active finally went false. Must fully clear within a few seconds of musouEnd, every quality/form.
// ---------------------------------------------------------------------------------------------

for (const quality of ['desktop', 'mobile']) {
  for (const isTrue of [false, true]) {
    test(`musou aftermath (${quality}, ${isTrue ? 'true' : 'std'}): every cinematic mesh/item/draw call is gone 3s after musouEnd`, () => {
      const { fx, camera, target } = makeFx(quality);
      runLongMusou(fx, camera, target, { isTrue });
      // Step in CHUNKY ~0.08s steps like the real game's slow-render frame times (not fine 1/60 steps) -- that
      // irregular, coarse dt is what actually lands a frame inside the exact window where the round-8 bug's re-grow
      // loop could get interrupted mid-cycle; fine-grained steps mostly missed it. Track real time since musouEnd
      // to also check the round-9 "ground crack/dust must be gone by +1.6s" deadline along the way.
      const chunk = 0.08;
      let sinceEnd = null, checked1_6 = false;
      for (let i = 0; i < Math.ceil(3 / chunk); i++) {
        // gameDt = realDt * timeScale(), same as battle.js -- a flat chunk for both real and game time would skip
        // right past the round-9 bug entirely (it's specifically about game time lagging real time during the
        // finisher's own slow-mo).
        fx.update(chunk, chunk * fx.timeScale(), { heroAction: 'idle' }); fx.cameraPre(camera); fx.cameraPost(camera);
        const mid = fx.debugAftermath();
        if (sinceEnd === null && !mid.musou.active) sinceEnd = 0; else if (sinceEnd !== null) sinceEnd += chunk;
        if (sinceEnd !== null && sinceEnd >= 1.6 && !checked1_6) {
          checked1_6 = true;
          // (round 9) "something white stays" part 2: the finisher's ground crack/scorch/burst decals and dust/
          // colour rings used to age on the slow-mo-biased fxDt, so a nominal ~1.6-1.8s life could take several
          // real seconds to actually fade out. They now age on real time (see writeItems), so by musouEnd + 1.6s
          // every one of them (and the finisher's own short-lived particles) must be fully gone.
          assert.equal(mid.items.length, 0, `musou items (ground crack/dust/rings) gone by musouEnd+1.6s (${quality}, ${isTrue ? 'true' : 'std'})`);
          assert.equal(mid.particlesAlive, 0, `finisher particles dead by musouEnd+1.6s (${quality}, ${isTrue ? 'true' : 'std'})`);
        }
      }
      assert.ok(checked1_6, 'musou actually ended within the 3s window, so the +1.6s checkpoint ran');
      const a = fx.debugAftermath();
      assert.equal(a.musou.active, false, 'musou has ended');
      assert.equal(a.spiritPhase, 'hidden', 'spirit phase machine settled back to hidden, not stuck mid-cycle');
      assert.equal(a.spiritBlade.visible, false, 'spirit blade mesh hidden');
      assert.equal(a.flameShroud.visible, false, 'flame shroud mesh hidden');
      assert.equal(a.splitOverlay.visible, false, 'split overlay hidden');
      assert.equal(a.shockwave.visible, false, 'shockwave hidden');
      assert.equal(a.stripSlotsUsed, 0, 'no strip items (decals/crater/crack/rings) still drawing');
      assert.equal(a.items.length, 0, 'item pool fully drained');
      assert.equal(fx.stats().drawCalls, 0, 'combat-fx is fully idle');
      fx.dispose();
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Pool bounds: a full 真・無雙 天刃 run (10-12 swings incl. 3 sweeps, leap, cleave, split, shockwave) must not
// allocate any new GPU resource once its pooled meshes/materials/texture already exist (created once, reused).
// ---------------------------------------------------------------------------------------------

test('天刃 event storm allocates nothing on a second run: materials/geometries/textures stay bounded', () => {
  const { fx, camera, target, scene } = makeFx('desktop');
  const enemyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 0.5), new THREE.MeshStandardMaterial({ color: 0x664488 }));
  enemyMesh.position.set(0, 1, 2);   // roughly between the camera (0,2.5,4) and the hero chest (0,1.02,0)
  scene.add(enemyMesh);
  const enemies = new Map([[1, { root: enemyMesh }]]);
  // warm-up: creates every pooled clone once (enemy flash, occlusion dither, split framebuffer texture)
  runLongMusou(fx, camera, target, { isTrue: true, enemies });
  for (let i = 0; i < 60; i++) { fx.update(STEP, STEP, { heroAction: 'idle', enemies }); fx.cameraPre(camera); fx.cameraPost(camera); }
  fx.reset();
  const probe = () => ({ material: new THREE.Material().id, geometry: new THREE.BufferGeometry().id, texture: new THREE.Texture().id });
  const before = probe();
  runLongMusou(fx, camera, target, { isTrue: true, enemies });
  for (let i = 0; i < 60; i++) { fx.update(STEP, STEP, { heroAction: 'idle', enemies }); fx.cameraPre(camera); fx.cameraPost(camera); }
  const after = probe();
  assert.equal(after.material - before.material, 1, `materials allocated during the second run: ${after.material - before.material - 1}`);
  assert.equal(after.geometry - before.geometry, 1, `geometries allocated during the second run: ${after.geometry - before.geometry - 1}`);
  assert.equal(after.texture - before.texture, 1, `textures allocated during the second run: ${after.texture - before.texture - 1}`);
  fx.dispose();
});

// ---------------------------------------------------------------------------------------------
// Enemy occlusion (dither-fade between camera and hero during any musou; not just the long-form finale).
// ---------------------------------------------------------------------------------------------

test('the special close-up fades blockers on the side facing the new camera', () => {
  const { fx, camera, target } = makeFx();
  const front = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  front.position.set(-.7, 0, -1.45);
  const back = front.clone();
  back.position.multiplyScalar(-1);
  const enemies = new Map([[1, { root: front }], [2, { root: back }]]);
  const original = front.material;
  fx.onEvent({ type: 'musouStart', facing: -Math.PI / 2, duration: 3 }, at, target);
  for (let i = 0; i < 12; i++) {
    fx.update(1 / 60, 1 / 60, { heroAction: 'special', enemies });
    fx.cameraPre(camera);
    fx.cameraPost(camera);
  }
  assert.equal(fx.debugMusou().cut, 'cut1');
  assert.equal(front.material.alphaHash, true);
  assert.equal(back.material, original);
  assert.equal(camera.position.z, 4);
  fx.dispose();
});

test('enemy occlusion: dither-fades an enemy between the camera and the hero during a musou, restores after', () => {
  const { fx, scene, target } = makeFx('desktop');
  const enemy = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 0.5), new THREE.MeshStandardMaterial({ color: 0x664488 }));
  enemy.position.set(0, 1.3, 2);   // sits on the camera(0,2.5,4) -> hero-chest(0,1.02,0) line, well inside it
  scene.add(enemy);
  const enemies = new Map([[1, { root: enemy }]]);
  const original = enemy.material;
  fx.update(STEP, STEP, { heroAction: 'idle', enemies });
  assert.equal(enemy.material, original, 'no musou yet: left untouched');
  fx.onEvent({ type: 'special', radius: 280 }, at, target);   // short-form special: occlusion still applies
  for (let i = 0; i < 30; i++) fx.update(STEP, STEP, { heroAction: 'special', enemies });
  assert.notEqual(enemy.material, original, 'occluded while the musou is active');
  assert.equal(enemy.material.alphaHash, true);
  assert.ok(enemy.material.opacity < 1 && enemy.material.opacity > 0, 'dithered, not fully invisible');
  for (let i = 0; i < 150; i++) fx.update(STEP, STEP, { heroAction: 'idle', enemies });
  assert.equal(enemy.material, original, 'restored once the musou (and its fade-out) has ended');
  fx.dispose();
});

// ---------------------------------------------------------------------------------------------
// Round 7, item 1: hit-flash and enemy-occlusion both swap mesh.material; each used to cache whatever it first read
// as "the original" independently. If a hit landed the same frame an enemy entered occlusion, occlusion could
// capture the hit's hot flash clone as its "original" -- the enemy would then stay lit forever once the musou (and
// its dither fade) ended, since "restoring" meant reapplying that wrong clone.
// ---------------------------------------------------------------------------------------------

test('hit-flash and enemy occlusion racing in the same frame do not corrupt the true original material', () => {
  const { fx, scene, target } = makeFx('desktop');
  const enemy = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 0.5), new THREE.MeshStandardMaterial({ color: 0x664488 }));
  enemy.position.set(0, 1.3, 2);   // same "blocks the hero" spot as the occlusion test above
  scene.add(enemy);
  const enemies = new Map([[1, { root: enemy }]]);
  const original = enemy.material;
  fx.onEvent({ type: 'special', radius: 280 }, at, target);          // activates a (short-form) musou
  fx.onEvent({ type: 'hit', source: 'special' }, at, enemy);         // a hit lands on this same enemy, same frame
  // one update: updateFlashes swaps to the hot clone, then updateOcclusion (same frame, same enemy) sees this root
  // for the first time and must not capture that hot clone as "the original".
  fx.update(STEP, STEP, { heroAction: 'special', enemies });
  assert.notEqual(enemy.material, original, 'showing the flash and/or the occluded look right now');
  // let the flash finish, then the whole musou (plus its recovery and fade-out) fully end
  for (let i = 0; i < 200; i++) fx.update(STEP, STEP, { heroAction: i < 5 ? 'special' : 'idle', enemies });
  assert.equal(enemy.material, original, 'restored to the TRUE original, not stuck on the flash clone');
  fx.dispose();
});

// ---------------------------------------------------------------------------------------------
// Round 7, item 2: battle.js deletes a killed rigged enemy from its `enemies` Map immediately, which could leave
// that enemy's occlusion record stuck in occlusionActive (a Set holding a strong reference) forever if it was
// mid-fade -- a leak repeating every wave. Occlusion clones are now cached per SOURCE material (like flashCache),
// shared by every enemy using that material, instead of one set of clones per enemy.
// ---------------------------------------------------------------------------------------------

test('occlusion cleanup: removing an enemy mid-fade drops it from occlusionActive, and clones are shared (not per-enemy) across waves', () => {
  const { fx, scene, target } = makeFx('desktop');
  fx.onEvent({ type: 'special', radius: 280 }, at, target);
  const sharedMaterial = new THREE.MeshStandardMaterial({ color: 0x664488 });   // every wave's enemy reuses this
  let cacheSizeAfterFirstWave = null;
  for (let wave = 0; wave < 4; wave++) {
    const enemy = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 0.5), sharedMaterial);
    enemy.position.set(0, 1.3, 2);
    scene.add(enemy);
    const enemies = new Map([[wave, { root: enemy }]]);
    for (let i = 0; i < 10; i++) fx.update(STEP, STEP, { heroAction: 'special', enemies });
    assert.notEqual(enemy.material, sharedMaterial, `wave ${wave}: occluded`);
    assert.ok(fx.debugOcclusion().activeCount >= 1, `wave ${wave}: tracked as active`);
    enemies.delete(wave);   // battle.js deletes a killed rigged enemy immediately, mid-fade
    scene.remove(enemy);
    fx.update(STEP, STEP, { heroAction: 'special', enemies });   // enemies map no longer has this root
    assert.equal(fx.debugOcclusion().activeCount, 0, `wave ${wave}: dropped from occlusionActive once removed`);
    if (wave === 0) cacheSizeAfterFirstWave = fx.debugOcclusion().cacheSize;
    else assert.equal(fx.debugOcclusion().cacheSize, cacheSizeAfterFirstWave, `wave ${wave}: clone cache did not grow (shared per source material)`);
  }
  fx.dispose();
});

// ---------------------------------------------------------------------------------------------
// The real Arena emits 'special' first and 'musouStart' right after. combat-fx starts the musou on the first one,
// so leapAt (only on musouStart) must be merged in — otherwise the leap camera cut never runs in the real game.
// ---------------------------------------------------------------------------------------------

test('real Arena event order (special → musouStart) still gives combat-fx the leapAt and reaches the leap cut', () => {
  const { fx } = makeFx('desktop');
  const arena = new Arena({
    seed: 5, warriorMode: true, musou: true, director: true, jump: true, musouFlurry: true,
    bounds: { minX: -4000, maxX: 4000, minY: -4000, maxY: 4000 },
  });
  arena.drainEvents();
  arena.hero.energy = 100;
  let sawLeapCut = false, first = true;
  for (let t = 0; t < MUSOU_FLURRY.standard.duration; t += STEP) {
    arena.update(STEP * fx.timeScale(), first ? { special: true } : {});
    first = false;
    for (const event of arena.drainEvents()) fx.onEvent(event, at);
    fx.update(STEP, STEP * fx.timeScale(), { heroAction: arena.hero.action });
    if (fx.debugMusou().cut === 'leap') sawLeapCut = true;
  }
  assert.equal(fx.debugMusou().leapAt ?? MUSOU_FLURRY.standard.leapAt, MUSOU_FLURRY.standard.leapAt);
  assert.ok(sawLeapCut, 'the leap camera cut never engaged with the real Arena event order');
  fx.dispose();
});

// ---------------------------------------------------------------------------------------------
// Hero themes: 蒼鋒／金燕／翠翎 reuse the long-form staging (camera cuts, slow motion, finisher blast) in their own
// colours. Only 蒼鋒 grows the giant spirit blade; the theme never leaks back into 紫刃's default 天刃 look.
// ---------------------------------------------------------------------------------------------
for (const id of ['azure', 'amber', 'jade']) {
  test(`${id} ultimate uses its own theme with the long-form staging and cleans up`, () => {
    const { fx, camera, target } = makeFx('desktop'), theme = HEROES[id].musouTheme;
    fx.setTheme(theme);
    let bladeSeen = false, cutSeen = new Set();
    const F = HEROES[id].flurry.standard, every = (F.swingEnd - F.swingStart) / (F.swings - 1);
    fx.onEvent({ type: 'musouStart', duration: F.duration, radius: F.radius, finishRadius: F.finishRadius, swings: Array.from({ length: F.swings }, (_, i) => F.swingStart + i * every),
      impact: F.impact, timeScale: F.timeScale, freezes: F.freezes, facing: 0 }, at, target);
    let game = 0, swing = 0;
    while (game < F.impact) {
      if (swing < F.swings && game >= F.swingStart + swing * every) { fx.onEvent({ type: 'swing', kind: 'special', flurry: true, index: swing, radius: F.radius }, at, target); swing++; }
      fx.update(STEP, STEP * fx.timeScale(), { heroAction: 'special' }); fx.cameraPre(camera); fx.cameraPost(camera);
      game += STEP * fx.timeScale();
      const d = fx.debugMusou(); if (d.cut) cutSeen.add(d.cut); if (fx.debugAftermath().spiritBlade.visible) bladeSeen = true;
    }
    fx.onEvent({ type: 'musouFinish', radius: F.finishRadius }, at, target);
    for (let i = 0; i < 10; i++) { fx.update(STEP, STEP * fx.timeScale(), { heroAction: 'special' }); fx.cameraPre(camera); fx.cameraPost(camera); const d = fx.debugMusou(); if (d.cut) cutSeen.add(d.cut); }
    assert.equal(swing, F.swings);
    assert.ok(cutSeen.has('cut1') && cutSeen.has('cut2') && cutSeen.has('cut3'), `${id}: camera cuts ${[...cutSeen]}`);
    assert.equal(bladeSeen, !!theme.spiritBlade, `${id}: spirit blade ${bladeSeen ? 'shown' : 'missing'}`);
    for (let i = 0; i < 60; i++) { fx.update(.08, .08 * fx.timeScale(), { heroAction: 'idle' }); fx.cameraPre(camera); fx.cameraPost(camera); }
    const after = fx.debugAftermath();
    assert.equal(after.musou.active, false); assert.equal(after.spiritBlade.visible, false);
    fx.dispose();
  });
}

test('clearing the theme restores the violet 天刃 colours', () => {
  const { fx, camera, target } = makeFx('desktop');
  const blast = () => { const c = fx.objects.at(-1).material.uniforms.uColor.value; return [c.r, c.g, c.b].map(v => +v.toFixed(3)); };
  runLongMusou(fx, camera, target); const violet = blast();
  fx.setTheme(HEROES.amber.musouTheme); runLongMusou(fx, camera, target, { flurry: HEROES.amber.flurry }); const amber = blast();
  fx.setTheme(null); runLongMusou(fx, camera, target); const again = blast();
  assert.ok(amber[0] > amber[2] && violet[2] > violet[0], `blast colours ${amber} / ${violet}`);
  assert.deepEqual(again, violet);
  fx.dispose();
});

test('each hero has a distinct tracking shot, matching light and a reversible camera cut', () => {
  const { fx, camera } = makeFx();
  const positions = new Set();
  const original = camera.position.clone();
  for (const id of ['azure', 'amber', 'jade', 'violet']) {
    fx.reset();
    fx.setTheme(HEROES[id].musouTheme, id);
    const uniforms = name => fx.objects.find(o => o?.name === name).material.uniforms;
    const tint = HEROES[id].musouTheme?.wisp || [1.2, .75, 2.2];
    assert.deepEqual(uniforms('combat-fx-shockwave').uColor.value.toArray(), tint);
    fx.onEvent({ type: 'special', flurry: true, duration: 3 }, at);
    fx.onEvent({ type: 'musouStart', flurry: true, duration: 3, facing: 0, timeScale: [[0, 1]] }, at);
    for (let i = 0; i < 75; i++) fx.update(STEP, STEP, { heroAction: 'special' });
    fx.cameraPre(camera);
    assert.equal(fx.debugMusou().cut, 'cut2');
    positions.add(camera.position.toArray().map(v => v.toFixed(1)).join());
    fx.cameraPost(camera);
    assert.ok(camera.position.distanceTo(original) < 1e-8);
  }
  assert.equal(positions.size, 4);
  fx.dispose();
});

test('regular crowd fades restore after a blocker leaves, even during its death clip', () => {
  const { fx, target } = makeFx();
  const before = target.material;
  target.position.set(0, 0, 1.75);
  const grunt = { root: target, role: 'grunt' };
  const enemies = new Map([[1, grunt]]);
  const tick = (crowdView, corpses) => fx.update(STEP, STEP, { heroAction: 'idle', enemies, crowdView, corpses });
  for (let i = 0; i < 18; i++) tick(1);
  assert.notEqual(target.material, before);
  assert.ok(target.material.opacity > .5);
  enemies.clear();
  tick(1, [grunt]);
  assert.notEqual(target.material, before);
  tick(0, []);
  assert.equal(target.material, before);
  fx.dispose();
});
