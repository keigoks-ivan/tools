import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Collapse, COLLAPSE, crater, plate, teeth } from '../collapse.mjs';
import { Brawl, BRAWL } from '../brawl.mjs';
import { Solid } from '../kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), noop = () => {};
const dice = (s = 7) => () => ((s = s * 16807 % 2147483647) / 2147483647);
const world = () => {
  const solid = new Solid(), G = { t: 0, solid, enemies: [], scene: new THREE.Scene(), player: { pos: V(0, 0, 0), vel: V(0, 0, 0), yaw: 0 }, stats: { hits: 0, shots: 0, kills: 0 }, fx: { puff: noop }, audio: {}, destruct: { debris: { spawn: noop } } };
  return G;
};
const ok = (g) => { const p = g.attributes.position.array; assert(p.length > 0 && p.length % 9 === 0); for (const k of ['position', 'normal', 'uv', 'color']) assert(g.attributes[k].array.every(Number.isFinite), k); };

test('broken slabs, craters and hole rims are complete geometry in every size', () => {
  for (let s = 1; s < 40; s++) { ok(plate(dice(s), .5, .15, 7 + s % 3)); ok(crater(dice(s), 1.1)); ok(teeth(dice(s), .5 + s * .06, .5 + s * .04, .25)); }
});

test('a ceiling hit drops slabs that crush soldiers below once and come to rest', () => {
  const G = world(), hits = []; G.solid.add({ x0: -6, x1: 6, z0: -6, z1: 6, y0: 3.2, y1: 3.5, mat: 'concrete' });
  const C = new Collapse({ G, mats: { concrete: new THREE.MeshBasicMaterial() }, onCrush: (e) => hits.push(e) });
  const e = { pos: V(0, 0, 0), dead: false, damage(d) { this.dead = d > 60; return this.dead; } }; G.enemies.push(e);
  assert.equal(C.blast(V(0, .3, 0), 1), 'ceiling'); assert(C.wait.length >= 4);
  C.drop(V(0, 3, 0), V(0, 0, 0), 1); for (let i = 0; i < 300; i++) { G.t += 1 / 60; C.update(1 / 60); }
  assert.deepEqual(hits, [e]); assert(C.slabs.length > 0 && C.slabs.every((b) => b.rest && b.p.y < .3)); assert.equal(C.marks.length, 1);
  for (let i = 0; i < 40; i++) C.blast(V(0, .3, 0), 1); for (let i = 0; i < 200; i++) C.update(1 / 60);
  assert(C.marks.length <= COLLAPSE.scars && C.slabs.length <= COLLAPSE.slabs); C.clear(); assert.equal(C.slabs.length, 0);
});

test('fire at arm’s length becomes one strike; distance, walls and side angles keep the gun', () => {
  const make = (x, z, wall) => {
    const G = world(), log = []; if (wall) G.solid.add({ x0: -2, x1: 2, z0: .7, z1: .9, y0: 0, y1: 3, mat: 'wall' });
    const e = { pos: V(x, 0, z), type: 'trooper', dead: false, s: { chestPos: (o) => o.set(x, 1.3, z), aimYaw: 0 }, damage(d, dir, part) { log.push([d, part]); this.dead = true; return true; } }; G.enemies.push(e);
    return { e, log, b: new Brawl({ G, player: G.player, vm: { strike: noop }, audio: { hit: noop, hitmark: noop }, fx: { impact: noop }, hud: { marker: noop, note: noop }, shake: noop }) };
  };
  for (const [x, z, wall] of [[0, 3, false], [1.6, .2, false], [0, 1.6, true]]) { const m = make(x, z, wall); assert.equal(m.b.update(1 / 60, true), false); }
  const m = make(0, 1.6, false); assert.equal(m.b.update(1 / 60, false), false); assert.equal(m.b.update(1 / 60, true), true);
  for (let i = 0; i < 40; i++) m.b.update(1 / 60, false);
  assert.deepEqual(m.log, [[BRAWL.dmg, 'melee']]);
});

test('slow motion always ends on the real clock and only marks the last enemy of a fight', () => {
  const G = world(), b = new Brawl({ G }); const other = { type: 'trooper', state: 'combat', dead: false }, e = { type: 'trooper' }; G.enemies.push(other, e);
  b.real = 20; for (let i = 0; i < 4; i++) b.down(e, 'chest'); assert.equal(b.scale(1 / 60), 1);
  other.dead = true; b.down(e, 'chest'); assert(b.scale(1 / 60) < .4); for (let i = 0; i < 60; i++) b.scale(1 / 60); assert.equal(b.scale(1 / 60), 1); assert.equal(b.slow.length, 0);
});
