import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Combat } from '../combat.js';
import { ViewWheel, WHEEL } from '../view-wheel.mjs?v=1';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), noop = () => {};
const silent = new Proxy({}, { get: () => noop }), idle = {}, DT = 1 / 60;
const foe = (x, z) => ({ pos: V(x, 0, z), los: true, dead: false, locks: 0, chest(o) { return o.copy(this.pos); } });
function fixture(enemies = []) {
  const fired = [], C = Object.assign(Object.create(Combat.prototype), {
    player: { pos: V(), yaw: 0, pitch: 0, odT: 0 }, eye: V(), aimDir: V(0, 0, 1), enemies, audio: silent, cockpit: silent, notes: [], snapT: 0,
    rifle: { ammo: 40, mag: 40, reload: -1, cd: 0 }, msl: { cd: 1, locks: [] }, cannon: { cd: 1, phase: null }, od: { gauge: 0, active: false } });
  C.startCannon = () => { fired.push(C.od.active); C.cannon.phase = 'charge'; };
  C.updateCannon = C.say = noop; C.fireRifle = noop;
  return { C, fired, aim(yaw) { C.player.yaw = yaw; C.aimDir.set(Math.sin(yaw), 0, Math.cos(yaw)); } };
}
const run = (C, t, inp = idle) => { for (let i = 0; i < Math.round(t / DT); i++) C.playerWeapons(DT, inp); };

test('E：槽沒滿只放光波砲；滿了連覺醒一起放，光波砲吃到覺醒；光波砲還在冷卻也能覺醒', () => {
  let { C, fired } = fixture(); C.od.gauge = .9; C.playerWeapons(DT, { cannon: true });
  assert.deepEqual(fired, [false]); assert.equal(C.od.active, false);
  ({ C, fired } = fixture()); C.od.gauge = 1; C.playerWeapons(DT, { cannon: true });
  assert.deepEqual(fired, [true]); assert.equal(C.player.odT, 10);
  ({ C, fired } = fixture()); C.od.gauge = 1; C.cannon.cd = .2; C.playerWeapons(DT, { cannon: true });
  assert.deepEqual(fired, []); assert.equal(C.od.active, true);
  ({ C, fired } = fixture()); C.od.gauge = 1; C.playerWeapons(DT, { od: true });
  assert.deepEqual(fired, []); assert.equal(C.od.active, true);
});

test('自動換彈：停火一會兒、剩不到一半才換；換彈途中開火立刻中斷', () => {
  const { C } = fixture(); C.rifle.ammo = 15;
  run(C, 1); assert.equal(C.rifle.reload, -1);
  run(C, .8); assert.ok(C.rifle.reload >= 0);
  delete C.fireRifle; C.rifle.cd = 1; C.playerWeapons(DT, { fire: true });
  assert.equal(C.rifle.reload, -1); assert.equal(C.rifle.ammo, 15);
  C.fireRifle = noop; run(C, 4); assert.equal(C.rifle.ammo, 40);
  C.rifle.ammo = 30; run(C, 4); assert.equal(C.rifle.ammo, 30);
});

test('打空後的換彈不會被開火取消', () => {
  const { C } = fixture(); delete C.fireRifle; C.rifle.ammo = 0;
  run(C, 1, { fire: true }); assert.ok(C.rifle.reload > .3);
});

test('準心移到別台敵機就換鎖定；只是晃過去、或兩台都離準心一樣近不換', () => {
  const a = foe(0, 100), b = foe(35, 100), { C, aim } = fixture([a, b]);
  run(C, .1); assert.equal(C.lockTarget, a);
  aim(.3); run(C, .05); assert.equal(C.lockTarget, a);
  aim(0); run(C, .3); assert.equal(C.lockTarget, a);
  for (let i = 0; i < 15; i++) { aim(.31); C.playerWeapons(DT, idle); }
  assert.equal(C.lockTarget, b);
  for (let i = 0; i < 60; i++) { aim(.17); C.playerWeapons(DT, idle); }
  assert.equal(C.lockTarget, b);
});

test('滾輪：拉到最近再往前進駕駛艙，往後滾回到機體後方；一格誤觸和餘勁不換', () => {
  const w = new ViewWheel(9), notch = { deltaY: -100 }; let t = 0, tp = true, n = 0;
  while (tp && n < 20) { n++; if (w.scroll(notch, tp, t += .1)) tp = false; }
  assert.equal(tp, false); assert.ok(n >= 5 && n <= 8, String(n));
  for (let i = 0; i < 10; i++) assert.equal(w.scroll({ deltaY: 100 }, false, t += .05), false);
  t += 1; assert.equal(w.scroll({ deltaY: 100 }, false, t), false);
  t += 1; assert.equal(w.scroll({ deltaY: 100 }, false, t), false);
  assert.equal(w.scroll({ deltaY: 100 }, false, t += .1), true); assert.equal(w.distance, WHEEL.near);
  t += 1; for (let i = 0; i < 60; i++) assert.equal(w.scroll({ deltaY: 100 }, true, t += .1), false);
  assert.equal(w.distance, WHEEL.max);
});
