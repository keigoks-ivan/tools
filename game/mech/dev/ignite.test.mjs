// 第三章：開機守備的進度規則、波次、鐵捲門。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid } from '../zero/kit.js';
import { BOOT, GIANT, WAVES, bootStep, createIgnite } from '../lastline/ignite.mjs';
import { GATE, createShutter } from '../lastline/shutter.mjs';
import { KEELS, POWER, ROPES } from '../lastline/ignite-yard.mjs';

test('開機只在人待在棚內時前進，敵機沒倒不會開滿', () => {
  assert.equal(bootStep(.4, 1, false, false), .4);
  assert(bootStep(.4, 1, true, false) > .4);
  let p = 0; for (let i = 0; i < BOOT.time * 60 * 2; i++) p = bootStep(p, 1 / 60, true, true);
  assert.equal(p, BOOT.hold);
  for (let i = 0; i < BOOT.time * 60; i++) p = bootStep(p, 1 / 60, true, false);
  assert.equal(p, 1);
});
test('波次照進度排好；能叫蒼焰開火之後才來最大一波和敵機；三輪掃射打倒敵機', () => {
  for (let i = 1; i < WAVES.length; i++) assert(WAVES[i][0] > WAVES[i - 1][0]);
  assert(BOOT.gun < BOOT.big && BOOT.big < BOOT.hold);
  assert(WAVES.filter((w) => w[0] < BOOT.gun).every((w) => w[2].length <= 4));
  assert(WAVES.every((w) => w[2].length <= BOOT.cap));
  assert(GIANT.sweep * 3 >= 1 && GIANT.sweep * 2 < 1);
});
test('垂降點不落在龍骨墩或發電機上', () => {
  for (const [x, z] of ROPES) {
    assert(Math.abs(x - POWER.x) > 3.4 || Math.abs(z - POWER.z) > 1.7);
    for (const [a, c, turn] of KEELS) assert(Math.abs(x - a) > (turn ? .9 : 1.9) || Math.abs(z - c) > (turn ? 1.9 : .9), `${x},${z}`);
  }
});
test('鐵捲門：砸下來才有碰撞，撞破後讓路，碎片全部落在門外地上', () => {
  const solid = new Solid(), g = createShutter(new THREE.Scene(), solid); let slams = 0;
  assert(g.wall.dead); g.slam(() => slams++); for (let i = 0; i < 180; i++) g.update(1 / 60);
  assert.equal(slams, 1); assert.equal(g.state, 'shut'); assert(!g.wall.dead);
  assert(g.smash(new THREE.Vector3(40, 9, 52.7))); assert(!g.smash(new THREE.Vector3(40, 9, 52.7))); assert(g.wall.dead);
  for (let i = 0; i < 600; i++) g.update(1 / 60);
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  for (const mesh of g.root.children) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); assert(p.y < 1 && p.z < GATE.z + .1, p.toArray().join()); }
});
test('接電、開機、門關上，重來時接回同一段', () => {
  const scene = new THREE.Scene(), solid = new Solid(), ig = createIgnite(scene, solid, null), done = new Set(['F']), V = THREE.Vector3;
  const none = () => {}, any = new Proxy({}, { get: () => none }), mech = () => ({ root: new THREE.Group(), glows: [new THREE.Object3D()], muzzle: new THREE.Object3D(), bones: { ankleL: new THREE.Object3D(), ankleR: new THREE.Object3D() }, animate: none });
  const G = { journeyState: {}, enemies: [], solid, hero: mech(), hound: mech(), player: { pos: new V(40, 0, 86), dead: false }, playerEye: new V(40, 1.6, 86), aimDir: new V(0, 0, -1), audio: any, hud: any, stats: { kills: 0 }, t: 0, shake: none, bolt: none, saveJourney() { saves++; }, spawnFoe: (d) => { const e = { pos: new V(d.x, d.y || 0, d.z), dead: false, s: { vel: new V() }, damage() { this.dead = true; return true; } }; G.enemies.push(e); return e; },
    fx: new Proxy({ smoke: { add: none }, bolts: [] }, { get: (o, k) => o[k] ?? none }) };
  let saves = 0; const run = (s) => { for (let i = 0; i < s * 60; i++) { ig.update(1 / 60, null); ig.fly(1 / 60); for (const e of G.enemies) if (!e.held) e.dead = true; } };
  ig.reset(G, 3, done); assert(!G.hero.glows[0].visible); ig.act('power'); done.add('F2'); run(BOOT.time * .56); assert(saves >= 1); assert(ig.ready);
  run(BOOT.time); assert.equal(G.journeyState.boot, BOOT.hold); assert(ig.giant.hp > 0); assert(!ig.full);
  G.journeyState.boot = .7; ig.reset(G, 3, done); assert.equal(G.journeyState.boot, BOOT.save); assert.equal(ig.giant, null);
  run(BOOT.time * .3); ig.giant.hp = 0; ig.giant.t = 0; ig.giant.boom = 0; run(BOOT.time * .6); assert(G.journeyState.booted); assert(ig.full); assert(G.hero.glows[0].visible);
  done.add('G1'); ig.reset(G, 3, done); assert(ig.full); ig.reset(G, 1, new Set()); assert(!ig.on && ig.gate.wall.dead);
});
