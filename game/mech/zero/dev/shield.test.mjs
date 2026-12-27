// 防彈盾：擋哪個方向、耐久度、打碎、撿起來之後的狀態
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const ctx = new Proxy({}, { get: (t, k) => t[k] ?? (/Gradient/.test(k) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => (t[k] = v, true) });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { Shield, ShieldYard, Guard, SHIELD, facesShot, guardStage } = await import('../shield.mjs');
const { Trooper, TYPES } = await import('../ai.js');
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const solid = { floorAt: () => 0 }, audio = { swap() {}, hit() {}, shieldBreak() { this.broke = true; } };
const setup = () => {
  const vm = { cur: 'rifle', swapTo: null, swapT: -1, nadeT: -1, bobT: 0, ads: 0, swap(t) { this.cur = t; } };
  const notes = [], player = { pos: V(0, 0, 0), yaw: 0, moveK: 0, vault: null, dead: false }, yard = new ShieldYard(new THREE.Scene(), solid);
  return { vm, notes, player, yard, guard: new Guard({ player, vm, vScene: new THREE.Scene(), hud: { note: t => notes.push(t) }, audio, yard }) };
};

test('盾只擋正面左右約六十度', () => {
  const from = a => V(-Math.sin(a), 0, -Math.cos(a));   // 從方位 a 打過來
  for (const a of [0, .9, -.9]) assert(facesShot(0, from(a)), a);
  for (const a of [1.3, -1.3, Math.PI]) assert(!facesShot(0, from(a)), a);
});
test('從前面打到盾，從背後和盾緣外打不到', () => {
  const s = new Shield(100);
  assert(Math.abs(s.ray(V(0, 0, 5), V(0, 0, -1), 50) - 5) < .1);
  assert.equal(s.ray(V(0, 0, -5), V(0, 0, 1), 50), null);
  assert.equal(s.ray(V(.5, 0, 5), V(0, 0, -1), 50), null);
  assert.equal(s.ray(V(0, 0, 5), V(0, 0, -1), 3), null);
});
test('耐久度往下掉：裂痕、缺角、碎掉', () => {
  const s = new Shield(100), seen = [];
  while (!s.hit(10)) seen.push(guardStage(s.k));
  assert.deepEqual([...new Set(seen)], [0, 1, 2]); assert(s.broken); assert.equal(s.ray(V(0, 0, 5), V(0, 0, -1), 50), null);
});
test('盾兵：子彈打盾不扣血，盾碎了才打得到人', () => {
  const T = TYPES.shield, e = Object.assign(Object.create(Trooper.prototype), { G: { audio }, T, type: 'shield', hp: T.hp, shield: new Shield(SHIELD.enemy), alert() {}, pos: V(0, 0, 0), s: { aimYaw: 0 } });
  e.s.shield = e.shield; let n = 0;
  while (e.shield) { assert.equal(e.damage(125, V(0, 0, -1), 'shield', V(0, 0, 5)), false); assert.equal(e.hp, T.hp); n++; }
  assert(n >= 4 && n <= 6, `長槍 ${n} 發打碎`); assert.equal(e.role, 'line'); assert.equal(e.s.shield, null);
});
test('撿起來：沿用磨損、改拿手槍、變慢；擋到碎為止', () => {
  const { vm, guard, player, yard, notes } = setup(), s = new Shield(SHIELD.enemy, SHIELD.enemy * .6);
  yard.drop(s, 0); for (let i = 0; i < 60; i++) yard.tick(1 / 60);
  assert(yard.near(player.pos)); guard.carry(yard.take(yard.near(player.pos)));
  assert.equal(vm.cur, 'pistol'); assert(Math.abs(guard.k - .6) < .01); assert(guard.slow < 1);
  assert(!guard.stops(9, V(0, 0, -1)), '還沒舉好');
  for (let i = 0; i < 60; i++) guard.update(1 / 60);
  assert(!guard.stops(9, V(0, 0, 1)), '背後擋不到');
  let n = 0; while (guard.stops(9, V(0, 0, -1))) n++;
  assert(n > 12 && n < 26, `${n} 發`); assert.equal(guard.shield, null); assert.equal(guard.slow, 1); assert(notes.includes('防彈盾碎了')); assert(yard.bits.length);
});
test('換成長槍就把盾收起來；快壞的盾撿起來至少還有四成', () => {
  const { vm, guard } = setup(); guard.carry(new Shield(SHIELD.enemy, 20)); assert(Math.abs(guard.k - .4) < .01);
  vm.cur = 'rifle'; guard.update(.1); assert(!guard.up); assert(guard.shield);
  guard.toggle(); assert(guard.up); assert.equal(vm.cur, 'pistol');
});
