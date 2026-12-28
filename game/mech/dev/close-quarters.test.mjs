import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CloseCombat, CQ } from '../close-quarters.mjs?v=1';
import { planEntry, stepEntry } from '../enemy-entry.mjs?v=1';
import { Combat } from '../combat.js';
import { Mech, initMechMaterials } from '../mechs.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), noop = () => {};
const silent = new Proxy({}, { get: () => noop });
globalThis.document ||= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop: noop }), fillRect: noop }) }) };
initMechMaterials({});

function fixture({ tall = 0, ground = 0 } = {}) {
  // tall：路線中間那排房子的高度；ground：地面高度
  const world = { height: () => ground, support: (x, z, r, top = 1e9) => (tall && Math.abs(z - 60) < 30 && top > tall ? tall : ground), raycast: () => -1, collide: () => false, hitBuilding: noop, blast: noop, stomp: noop };
  const player = { pos: V(0, ground, 0), vel: V(), grounded: true, speed: 0, qbT: 0, yaw: 0, pitch: 0, dashT: 0, ap: 9000, act: {} };
  const hero = new Mech('hero'), scene = new THREE.Scene(); scene.add(hero.root);
  const C = Object.assign(Object.create(Combat.prototype), { scene, world, player, hero, audio: silent, fx: silent, cockpit: silent, stage: 5,
    phase: 'fight', events: [], enemies: [], debris: [], missiles: [], notes: [], dmgDirs: [], nextId: 1, od: { gauge: 0 }, hitstop: 0,
    stats: { time: 100, hits: 0, kills: 0, score: 0, chain: 0, maxChain: 0, lastKill: -99, dmgTaken: 0 }, rifle: { reload: -1 }, shield: { active: false }, cannon: {}, msl: { locks: [] } });
  C.cq = new CloseCombat(C);
  return { C, world, player };
}
const fake = (kind) => ({ kind, scale: kind === 'heavy' ? 1.2 : 1, pos: V(), vel: V(), face: 0, strafe: 1, groundAt: () => 0, m: { root: new THREE.Group(), animate: noop, impact: noop } });

for (const kind of ['grunt', 'brawler', 'ace', 'heavy']) test(`${kind} 出場：每種飛法都落在指定的地方，而且不鑽進地面或房子`, () => {
  const { C, world } = fixture({ tall: 40, ground: 6 });
  const seen = new Set();
  for (let n = 0; n < 40; n++) {
    C.flyoverAt = -99;
    const e = fake(kind); e.entry = planEntry(C, e, 10, 6, 150);
    if (!e.entry) continue;
    seen.add(e.entry.style); e.pos.copy(e.entry.a); e.dropping = true;
    let t = 0, landed = false;
    while (!landed && t < 6) {
      landed = stepEntry(C, e, 1 / 60); t += 1 / 60;
      assert.ok(e.pos.y >= 6 - 1e-6, '低於地面');
      if (Math.abs(e.pos.z - 60) < 28) assert.ok(e.pos.y > 40, '穿過房子');
    }
    assert.ok(landed && t < 4.5, `落地花了 ${t}`);
    assert.ok(e.pos.distanceTo(V(10, 6, 150)) < .01); assert.equal(e.dropping, false); assert.equal(e.m.root.rotation.x, 0);
  }
  assert.ok(seen.size >= (kind === 'heavy' ? 1 : 2), `只有 ${[...seen]}`);
});
test('落點高度給錯也會落在地面上；屋簷底下不硬飛', () => {
  const { C, world } = fixture({ ground: 9 });
  assert.equal(planEntry(C, fake('grunt'), 0, 0, 160).d.y, 9);
  world.support = () => 30;
  assert.equal(planEntry(C, fake('grunt'), 0, 9, 160), null);
});
test('極限閃避只在剛噴射時成立，並給下一發重擊', () => {
  const { C } = fixture(), q = C.cq;
  q.qbAge = 1; assert.equal(q.dodged(null, 'missile'), false);
  q.qbAge = .1; assert.equal(q.dodged(null, 'missile'), true);
  assert.equal(q.takeCrit(), CQ.dodge); assert.equal(q.takeCrit(), null);
  assert.equal(q.dodged(null, 'missile'), false, '有冷卻');
});
test('機甲爆掉後，碎片在原地垮下，不會飛走', () => {
  for (const kind of ['grunt', 'ace', 'heavy']) {
    const { C, world } = fixture(); C.hurt = noop;
    const m = new Mech(kind), e = { kind, m, pos: V(0, 0, 90), vel: V(30, 40, 0), chest: (o) => o.set(0, 10, 90) };
    C.scene.add(m.root); m.root.position.copy(e.pos); m.root.updateMatrixWorld(true); C.boom(e);
    assert.ok(C.debris.length > 3 && e.gone);
    assert.equal(new Set(C.debris.map((d) => d.vel)).size, C.debris.length, '每片各有自己的速度');
    for (const d of C.debris) { assert.ok(d.vel.y <= 3.01 && !d.burn); assert.ok(Math.hypot(d.vel.x, d.vel.z) < 16); }
  }
});
for (const solid of [true, false]) test(`光劍衝刺中間隔著矮房：${solid ? '撞不壞的就翻過去' : '撞得壞的直接撞穿'}，一定砍得到`, () => {
  const { C, world, player } = fixture(), box = { x0: -8, x1: 8, z0: 6, z1: 18, top: 6, bld: solid ? undefined : { st: 0 } };
  world.nearBoxes = () => box.gone ? [] : [box]; world.hitBuilding = () => { box.bld.st = 1; box.gone = true; };
  player.dashV = V(); C.eye = V(0, 14, 0); C.stopShield = noop; C.shield = { cooldown: 0 }; C.hero.swing = 0; C.hero.root.updateMatrixWorld(true);
  const e = { kind: 'ace', scale: 1, pos: V(0, 0, 30), vel: V(), stagT: 3, ap: 1e5, apMax: 1e5, los: true, bossName: 'x', m: { bones: {}, impact: noop }, chest: (o) => o.set(0, 10, 30) };
  C.enemies = [e]; let hits = 0; C.damageEnemy = () => hits++;
  C.cq.begin(e);
  for (let t = 0; t < 2.5 && !hits && C.cq.exec; t += 1 / 60) {
    C.cq.step(1 / 60);
    if (player.dashT > 0) {
      const y = Math.max(0, player.pos.y + player.dashV.y / 60), z = player.pos.z + player.dashV.z / 60;
      const inside = !box.gone && y < box.top && z + 3 > box.z0 && z - 3 < box.z1;
      player.pos.y = y; if (!inside) player.pos.z = z; player.dashT -= 1 / 60;
    }
  }
  assert.equal(hits, 1); assert.equal(!!box.gone, !solid);
});
