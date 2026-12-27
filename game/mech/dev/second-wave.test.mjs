// 第二批戰鬥：連殺升溫、打壞部位、頭目分階段
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Combat } from '../combat.js';
import { CloseCombat } from '../close-quarters.mjs?v=1';
import { Heat, HEAT } from '../heat.mjs?v=1';
import { PartDamage, PARTS } from '../mech-parts.mjs?v=1';
import { BossPhases, DUEL } from '../boss-phases.mjs?v=1';
import { Mech, initMechMaterials } from '../mechs.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), noop = () => {};
const silent = new Proxy({}, { get: () => noop });
globalThis.document ||= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop: noop }), fillRect: noop }) }) };
initMechMaterials({});

function fixture() {
  const world = { height: () => 0, support: () => 0, raycast: () => -1, collide: () => false, hitBuilding: noop, blast: noop, stomp: noop, bldAt: () => null };
  const player = { pos: V(), vel: V(), grounded: true, speed: 0, qbT: 0, yaw: 0, pitch: 0, dashT: 0, ap: 5000, apMax: 9000, act: {} };
  const hero = new Mech('hero'), scene = new THREE.Scene(); scene.add(hero.root);
  const C = Object.assign(Object.create(Combat.prototype), { scene, world, player, hero, audio: silent, fx: silent, cockpit: { kick: noop }, stage: 5,
    phase: 'fight', events: [], enemies: [], debris: [], missiles: [], notes: [], dmgDirs: [], nextId: 1, od: { gauge: 0 }, hitstop: 0, aimDir: V(0, 0, 1), eye: V(0, 12, 0),
    stats: { time: 100, hits: 0, kills: 0, score: 0, chain: 0, maxChain: 0, lastKill: -99, dmgTaken: 0 }, rifle: { reload: -1 }, shield: { active: false }, cannon: {}, msl: { locks: [] } });
  C.cq = new CloseCombat(C); C.heat = new Heat(C); C.wreck = new PartDamage(C); C.duel = new BossPhases(C);
  return { C, world, player };
}
function enemy(C, kind = 'grunt', z = 80) {
  const e = C.spawn(kind, 0, 1, { x: 0, z, y: 0 });
  e.entry = null; e.dropping = false; e.grounded = true; e.pos.set(0, 0, z); e.vel.set(0, 0, 0); e.face = Math.PI; e.los = true;
  e.m.root.rotation.y = Math.PI; e.m.root.updateMatrixWorld(true);
  return e;
}
const ray = (from, to) => to.clone().sub(from).normalize();

test('連殺升溫：擊破升級、射速與威力提高、停手逐級冷卻', () => {
  const { C, player } = fixture(), H = C.heat;
  assert.deepEqual([H.level, H.rof, H.power], [0, 1, 1]);
  const e = enemy(C);
  H.kill(e); H.kill(e);
  assert.equal(H.level, 2); assert.ok(H.rof < .9 && H.power > 1.1 && H.odGain > 1.2);
  const ap = player.ap; assert.ok(H.kill(e) > 0 && player.ap > ap, '升溫後擊破會回耐久');
  for (let i = 0; i < 9; i++) H.kill(e);
  assert.equal(H.level, HEAT.max);
  H.update(HEAT.hold - .1); assert.equal(H.level, 4);
  H.update(.2); assert.equal(H.level, 3);
  for (let t = 0; t < 30; t++) H.update(.5);
  assert.equal(H.level, 0);
  player.ap = player.apMax; H.value = 4; assert.equal(H.kill(e), 0, '滿血不會超過上限');
});
test('準心壓著哪裡就打哪裡：頭、武器、腿；胸口不算部位；背後推進器只有從後面打得到', () => {
  const { C } = fixture(), e = enemy(C), from = V(0, 12, 0);
  for (const key of ['head', 'arm', 'legs']) assert.equal(C.wreck.pick(e, from, ray(from, C.wreck.place(e, key, V()))), key);
  assert.equal(C.wreck.pick(e, from, ray(from, e.chest(V()))), null);
  assert.equal(C.wreck.pick(e, from, ray(from, V(40, 12, 80))), null);
  const back = C.wreck.place(e, 'back', V());
  assert.notEqual(C.wreck.pick(e, from, ray(from, back)), 'back');
  const rear = V(0, 14, 160); assert.equal(C.wreck.pick(e, rear, ray(rear, back)), 'back');
});
test('打壞部位：右臂掉槍、頭部瞄不準、腿部不能噴射，當下失衡可以處決', () => {
  for (const [key, check] of [['arm', (e) => e.components.cannon.disabled && !e.components.booster.disabled], ['head', (e) => e.blind], ['legs', (e) => e.lame && e.components.booster.disabled], ['back', (e) => e.components.booster.disabled && !e.lame]]) {
    const { C } = fixture(), e = enemy(C), size = C.wreck.size(e, key), n = e.m.meshes.filter((m) => m.visible).length;
    assert.equal(C.wreck.hit(e, key, size * .6), false); assert.equal(e.components, undefined);
    assert.equal(C.wreck.hit(e, key, size * .6), true); assert.ok(check(e), key);
    assert.ok(e.stagT > 2, '失衡'); assert.equal(C.heat.value, HEAT.gain.part);
    const hidden = n - e.m.meshes.filter((m) => m.visible).length;
    assert.equal(hidden > 0, key !== 'legs', key); assert.equal(C.debris.length, hidden);
    for (const d of C.debris) assert.ok(d.vel.length() < 8, '不往外飛走');
    assert.equal(C.wreck.hit(e, key, 1e6), false, '壞過就不再算');
  }
});
test('掉了槍就不再開槍；重裝還有肩部飛彈', () => {
  for (const [kind, armed] of [['grunt', false], ['heavy', true]]) {
    const { C } = fixture(), e = enemy(C, kind, 150);
    C.wreck.break(e, 'arm'); e.stagT = 0; e.fireCd = 0; e.altCd = 0;
    let shells = 0; C.shell = () => shells++;
    C.enemyFire(e, .1, 150);
    assert.equal(e.burst > 0 || e.volley > 0, armed); assert.equal(shells, 0);
  }
});
test('斑鳩、友軍、載具不掛共用部位', () => {
  const { C } = fixture();
  Object.defineProperty(C, 'ownParts', { value: true, configurable: true }); assert.equal(enemy(C).hull, undefined); delete C.ownParts;
  const e = enemy(C); e.frontFriendly = true; assert.equal(C.wreck.usable(e), false);
});
test('頭目換階段：一擊打不穿門檻，換階段時難以傷害，之後照常打完', () => {
  const { C } = fixture(), e = enemy(C, 'ace'); C.boss = e;
  const hit = (d) => C.damageEnemy(e, d, 0, e.chest(V()), V(0, 0, 1));
  hit(1e6); assert.equal(e.act, 1); assert.ok(Math.abs(e.ap / e.apMax - .66) < .01); assert.ok(e.shiftT > 0 && /第二階段/.test(C.banner.text));
  const ap = e.ap; hit(100); assert.ok(ap - e.ap <= 100 * DUEL.guard * 1.5);
  e.shiftT = 0; e.stagT = 0; hit(1e6); assert.equal(e.act, 2); assert.ok(Math.abs(e.ap / e.apMax - .33) < .01); assert.match(C.banner.text, /最終階段/);
  e.shiftT = 0; hit(1e6); assert.equal(e.dead, true);
});
test('會撤退的頭目：兩個階段都在撤退線以上', () => {
  const { C } = fixture(), e = enemy(C, 'ace'); C.boss = e; e.fleeAt = .3;
  assert.ok(C.duel.cut(e, 1) > .3 && C.duel.cut(e, 0) < 1);
  for (let i = 0; i < 2; i++) { C.damageEnemy(e, 1e6, 0, e.chest(V()), V(0, 0, 1)); e.shiftT = 0; }
  assert.equal(e.act, 2); assert.ok(!e.fled);
  C.damageEnemy(e, 1e6, 0, e.chest(V()), V(0, 0, 1)); assert.equal(e.fled, true);
});
test('一般敵機、陣地戰與空戰頭目不分階段；頭目的手臂過幾秒會恢復', () => {
  const { C } = fixture(), a = enemy(C), b = enemy(C, 'ace'), c = enemy(C, 'ace');
  b.bossName = '甲'; b.frontActor = {}; c.bossName = '乙'; c.harborAir = {};
  for (const e of [a, b, c]) assert.equal(C.duel.eligible(e), false);
  const boss = enemy(C, 'ace'); C.boss = boss; C.wreck.break(boss, 'arm');
  assert.ok(boss.components.cannon.disabled && boss.stagT === 0);
  assert.ok(boss.m.meshes.every((m) => m.visible), '頭目不斷手');
  for (let t = 0; t < PARTS.restore + .5; t += .5) C.wreck.update(.5);
  assert.equal(boss.components.cannon.disabled, false);
});
test('光劍連斬：第二階段多一刀，砍完露出破綻；極限閃避會打斷', () => {
  const { C } = fixture(), e = enemy(C, 'brawler'); C.boss = e; e.act = 1;
  const plan = () => ({ v: 80, t: .4 });
  C.duel.startCombo(e); C.duel.nextSlash(e, 30, plan);
  assert.ok(e.lunge > 0 && e.combo === 0);
  C.duel.nextSlash(e, 30, plan); assert.ok(e.openT > 0 && e.overT > 0);
  const e2 = enemy(C, 'brawler'); e2.bossName = '甲'; e2.act = 2; C.duel.startCombo(e2); C.cq.focusT = 1; C.duel.nextSlash(e2, 30, plan);
  assert.ok(e2.openT > 0 && !(e2.lunge > 0));
});
test('跳躍重擊：不穿進地面、落點預先鎖定；離開圈外或噴射就躲得掉，落地露出破綻', () => {
  for (const [name, move, hurt] of [['站著不動', noop, true], ['走出圈外', (p) => p.pos.set(80, 0, 0), false], ['噴射', (p) => { p.qbT = .2; }, false], ['在空中', (p) => { p.pos.y = 30; }, false]]) {
    const { C, player } = fixture(), e = enemy(C, 'heavy', 90); C.boss = e; e.act = 1; e.slamCd = 0;
    let hits = 0; C.hurt = () => { hits++; return false; };
    C.duel.trySlam(e, .01); assert.ok(e.slam, '起跳');
    let top = 0, t = 0;
    while (e.slam && t < 3) { if (DUEL.slam.T - e.slam.t < .3) move(player); C.duel.step(e, 1 / 60); t += 1 / 60; top = Math.max(top, e.pos.y); assert.ok(e.pos.y >= -1e-6); }
    assert.ok(Math.abs(t - DUEL.slam.T) < .05 && top > 25, `${t} ${top}`);
    assert.equal(hits, hurt ? 1 : 0, name); assert.ok(e.openT > 0 && e.grounded); assert.equal(C.duel.slam, null);
  }
});
