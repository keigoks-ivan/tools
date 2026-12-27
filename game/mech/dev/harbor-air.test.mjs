import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CloseCombat } from '../close-quarters.mjs?v=1';
import { Combat, W } from '../combat.js';
import { Mech, initMechMaterials } from '../mechs.js';
import { HarborAirBattle, HARBOR_BOSS } from '../harbor-air.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const noop = () => {};
const silent = new Proxy({}, { get: () => noop });

function fixture(relay) {
  // The production mech needs a small CanvasTexture for the eye. Geometry and
  // motion are kept real; the test only replaces the render/audio environment.
  globalThis.document ||= { createElement: () => ({ getContext: () => ({
    createRadialGradient: () => ({ addColorStop: noop }), fillRect: noop,
  }) }) };
  initMechMaterials({});
  const world = { height: () => 0, support: () => 0, raycast: () => -1, collide: () => false, hitBuilding: noop, blast: noop, stomp: noop };
  const player = { pos: V(0, 32, 88), vel: V(), grounded: false, speed: 0, qbT: 0, yaw: 0, dashT: 0 };
  const hero = new Mech('hero'); hero.root.position.copy(player.pos);
  const scene = new THREE.Scene(); scene.add(hero.root);
  const combat = Object.assign(Object.create(Combat.prototype), { scene, world, player, hero, audio: silent, fx: silent, cockpit: silent, stage: 10,
    phase: 'done', events: [], enemies: [], debris: [], missiles: [], notes: [], nextId: 1, od: { gauge: 0 }, hitstop: 0,
    stats: { time: 0, hits: 0, kills: 0, score: 0, chain: 0, maxChain: 0, lastKill: -99 }, rifle: { reload: -1 },
    shield: { active: false }, cannon: {}, msl: { locks: [] }, hurt: noop,
  });
  const battle = new HarborAirBattle({ combat, player, world, relay });
  const tick = (seconds, until) => {
    const dt = 1 / 60;
    for (let i = 0; i < seconds * 60; i++) {
      combat.stats.time += dt;
      combat.updateEnemies(dt);
      battle.update();
      if (until?.()) break;
    }
  };
  const hit = (e, damage) => combat.damageEnemy(e, damage, 0, e.pos.clone(), V(0, 0, 1), true);
  return { battle, combat, player, tick, hit };
}

test('a beam caught in the first moment of a shield returns to its sender', t => {
  t.mock.method(Math,'random',()=>.9);
  const { combat, battle }=fixture(), boss=battle.startBoss(), full=boss.ap;
  combat.hurt=Combat.prototype.hurt; combat.cq=new CloseCombat(combat);
  function beam(remaining) {
    Object.assign(combat.shield,{active:true, remaining, hp:W.shield.capacity, feedback:0});
    boss.charge=.01; boss.los=true; boss.stagT=0; combat.cq.safeT=0;
    combat.enemyFire(boss,.025,120,combat.player.pos);
  }
  beam(1.6); assert.equal(boss.ap,full);
  assert(combat.shield.hp<W.shield.capacity,'太早開只是普通格擋，會扣防護罩');
  beam(2.4); assert.equal(boss.ap,full-760); assert.equal(combat.shield.hp,W.shield.capacity);
  combat.pursuit={ready:false};
  beam(1.6); assert.equal(boss.ap,full-760); assert.equal(combat.pursuit.ready,true);
  combat.world.raycast=()=>.4;
  beam(2.4); assert.equal(boss.ap,full-760,'被掩體擋住的光束不算格擋');
});

test('two local interceptors stay airborne when the pilot lands or is hidden, and the boss does not overlap their wave', () => {
  const { battle, combat, player, tick, hit } = fixture();
  assert.equal(battle.start(), 'interceptors');
  assert.deepEqual(combat.alive.map(e => e.airborne), [true, true]);
  assert.equal(battle.startBoss(), null);
  player.grounded = true; player.pos.y = 0; combat.hero.root.position.y = 0;
  combat.world.raycast = () => 0;
  tick(8);
  assert.ok(combat.alive.every(e => e.airborne && !e.grounded && e.pos.y > 23 && !e.los));
  hit(combat.alive[0], 1e5); assert.equal(battle.update(), 'interceptors');
  hit(combat.alive[0], 1e5); assert.equal(battle.update(), 'awaitingBoss');
  assert.equal(combat.phase, 'done');
  const boss = battle.startBoss();
  assert.equal(combat.alive.length, 1); assert.equal(boss, battle.focus); assert.equal(boss.bossName, HARBOR_BOSS);
});

test('boss changes its attack, warns before launching a single capped volley, and takes extra recovery damage', () => {
  const { battle, combat, tick, hit } = fixture();
  const e = battle.startBoss();
  let beams = 0;
  combat.fx = new Proxy({ beam: () => beams++ }, { get: (o, k) => o[k] || noop });
  tick(5, () => beams >= 1);
  assert.ok(beams > 0, 'first stage fires the charged beam');
  assert.equal(combat.missiles.length, 0);
  hit(e, 1e5);
  assert.equal(battle.update(), 'boss2'); assert.equal(e.ap, e.apMax * .55);
  tick(6, () => e.volley > 0);
  assert.equal(e.volley, 4); assert.ok(e.warn > 0 && combat.missiles.length === 0, 'warning precedes the volley');
  tick(10);
  assert.equal(combat.missiles.length, 4, 'never queue another volley while a live one remains');
  assert.ok(combat.missiles.every(m => m.target === 'player' && m.harbor && m.own === 'enemy' && m.turn > 0 && m.vel.length() > 10));
  combat.missiles.length = 0;
  tick(7, () => e.harborAir.exposed > 0);
  assert.ok(e.harborAir.exposed > 0);
  const armor = e.ap; hit(e, 1000); assert.equal(armor - e.ap, 1250);
  hit(e, 1e5); assert.equal(battle.update(), 'won');
  assert.equal(combat.missiles.length, 0); assert.equal(combat.phase, 'done');
});

function reachRelayCharge({ battle, combat, tick, hit }) {
  const boss = battle.startBoss();
  hit(boss, 1e5);
  tick(8, () => combat.missiles.length === 4);
  assert.equal(combat.missiles.length, 4, 'player faces the first missile salvo before the relay is targeted');
  assert.equal(battle.relayState, 'intact');
  tick(5);
  assert.equal(battle.relayState, 'intact', 'no relay charge while enemy missiles are still live');
  combat.missiles.length = 0;
  tick(7, () => battle.relayState === 'charging');
  assert.equal(battle.relayState, 'charging');
  assert.equal(battle.relaySeconds, 5);
  return boss;
}

test('real damage can break the one relay charge without making the boss invulnerable or spawning help', () => {
  const game = fixture(V(10, 5, 160));
  const { battle, combat, hit, tick } = game;
  const boss = reachRelayCharge(game);
  const armor = boss.ap;
  hit(boss, 650); tick(1);
  assert.equal(battle.relayState, 'charging');
  assert.ok(battle.relaySeconds > 3.9 && battle.relaySeconds < 4.1);
  assert.equal(battle.relayProgress, 650 / 1200);
  hit(boss, 550);
  assert.equal(boss.ap, armor - 1200);
  assert.equal(battle.relayState, 'saved');
  assert.equal(battle.relayProgress, 1);
  assert.equal(battle.relaySeconds, 0);
  assert.equal(combat.alive.length, 1);
  tick(10);
  assert.equal(battle.relayState, 'saved');
  assert.ok(combat.missiles.length > 0, 'missile combat resumes but the relay attack does not');
});

test('uninterrupted relay beam visibly connects and marks the backup disabled, but combat continues', () => {
  const target = V(10, 5, 160), game = fixture(target);
  const { battle, combat, tick, hit } = game;
  const boss = reachRelayCharge(game), beams = [], explosions = [];
  combat.fx = new Proxy({ beam: (from, to) => beams.push({ from, to }), explosion: (p) => explosions.push(p) }, { get: (o, k) => o[k] || noop });
  tick(6, () => battle.relayState === 'disabled');
  assert.equal(battle.relayState, 'disabled');
  assert.equal(battle.status, 'boss2');
  assert.equal(beams.length, 1);
  assert.ok(beams[0].from.y > target.y + 10 && beams[0].to.equals(target));
  assert.ok(explosions[0].equals(target));
  assert.equal(combat.alive.length, 1);
  hit(boss, 1e5);
  assert.equal(battle.update(), 'won');
  assert.equal(battle.relayState, 'disabled');
});
