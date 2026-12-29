import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MechFeel, KICK, LAG, Early, assistGrip } from '../mech-feel.mjs';
import { Player, P, WEIGHT } from '../player.js';
import { FLIGHT } from '../flight.mjs';

const still = { x: 0, y: 0, z: 0 }, dt = 1 / 80;
const run = (F, s, vel = still, step = dt) => { let top = 0; for (let t = 0; t < s; t += step) { F.update(step, vel, 0); top = Math.max(top, Math.abs(F.P.x)); } return top; };
test('後座看得出來，而且會回到原位', () => {
  for (const k of Object.keys(KICK)) { const F = new MechFeel(() => .5); F.fire(k); const top = run(F, .3); assert(top > KICK[k][0] * .6 && top < KICK[k][0] * 1.6, `${k} ${top}`); run(F, 1.5); assert(Math.abs(F.p) + Math.abs(F.y) + Math.abs(F.r) < 2e-4, k); assert(Math.abs(F.fov) < .02 && Math.abs(F.back) < .02); }
});
test('連射一個彈匣，鏡頭不會一路往上飄', () => {
  const F = new MechFeel(); for (let i = 0; i < 40; i++) { F.fire('rifle'); run(F, .135); assert(Math.abs(F.p) < .035 && Math.abs(F.y) < .03, `${i} ${F.p}`); }
});
test('不同更新率手感一樣；鏡頭晃動關掉就完全不動', () => {
  const top = [30, 60, 82.5, 120].map((f) => { const F = new MechFeel(() => .5); F.fire('rifle'); return run(F, .3, still, 1 / f); }); assert(Math.max(...top) / Math.min(...top) < 1.25, top.join());
  const F = new MechFeel(); F.on = false; F.fire('cannon'); F.kick('hit', 1.5); F.dash(1, 0); F.update(dt, { x: 90, y: 0, z: 0 }, 0); assert.deepEqual([F.p, F.y, F.r, F.fov, F.back], [0, 0, 0, 0, 0]);
});
test('急加速時鏡頭慢半拍，跟得上也有上限', () => {
  const F = new MechFeel(), out = new THREE.Vector3(); F.update(dt, still, 0); let back = 0;
  for (let t = 0; t < .5; t += dt) { F.update(dt, { x: 0, y: 0, z: Math.min(132, t * 400) }, 0); back = Math.min(back, F.offset(out, 0).z); assert(Math.abs(out.z) <= LAG.along + 1e-6); }
  assert(back < -1, `${back}`); for (let t = 0; t < 2; t += dt) F.update(dt, { x: 0, y: 0, z: 132 }, 0); assert(F.offset(out, 0).length() < .05);
});
test('瞄準輔助：往外拉就放手，停手或往目標拉照常吸', () => {
  assert.equal(assistGrip(.1, 0, 0, 0, dt), 1); assert(assistGrip(.1, 0, -.02, 0, dt) < .2); assert(assistGrip(.1, 0, .02, 0, dt) > .95); assert.equal(new Early(.2).want(false, dt), false);
});

const world = { height: () => 0, support: () => 0, collide: () => false, stomp() {}, raycast: () => -1 };
const idle = { mx: 0, my: 0, lookX: 0, lookY: 0, boost: false, qb: false, jump: false, hover: false, descend: false, flight: false, flightBlocked: false };
const mk = (w = world, hooks = {}) => new Player({ root: new THREE.Group(), legYaw: 0 }, w, hooks, { heavy: true });
const go = (p, s, inp, step = 1 / 60) => { for (let t = 0; t < s - 1e-9; t += step) p.update(step, { ...idle, ...inp }); };
test('衝刺反向 1.1 秒內就是全速往回跑', () => {
  const p = mk(); go(p, 1.5, { my: 1, boost: true }); assert(p.vel.z > P.boost - 1); go(p, 1.1, { my: -1, boost: true }); assert(p.vel.z < -P.boost + 6, `${p.vel.z}`);
});
test('閃避冷卻快好時先按，好了就閃；太早按不算', () => {
  let n = 0; const p = mk(world, { qb: () => n++ }); go(p, 1 / 60, { qb: true }); go(p, .3, {}); go(p, 1 / 60, { qb: true }); go(p, .2, {}); assert.equal(n, 2);
  const q = mk(world, { qb: () => n++ }); go(q, 1 / 60, { qb: true }); go(q, .1, {}); go(q, 1 / 60, { qb: true }); go(q, .5, {}); assert.equal(n, 3);
});
test('按住衝刺落地會滑出去，不按才有硬直；踩空一瞬間還能起跳', () => {
  const drop = (inp) => { const p = mk(); go(p, 1, { my: 1, boost: true }); p.pos.y = 30; p.grounded = false; p.airT = 1; p.vel.y = -40; let lock = 0; for (let i = 0; i < 120 && !p.grounded; i++) { p.update(1 / 60, { ...idle, ...inp, flightBlocked: true }); lock = Math.max(lock, p.lockMove); } return [p, lock]; };
  const [a, la] = drop({ my: 1 }), [b, lb] = drop({ my: 1, boost: true }); assert(la > .25, `${la}`); assert(lb <= WEIGHT.slide && b.speed > P.boost - 8, `${lb} ${b.speed}`);
  let floor = 20; const w = { ...world, support: () => floor }, p = mk(w); p.pos.y = 20; go(p, .1, { my: 1 }); floor = 0; go(p, .06, { my: 1 }); assert(!p.grounded); go(p, 1 / 60, { my: 1, jump: true }); assert(p.vel.y > 15, `${p.vel.y}`);
});
test('空中急轉更俐落，直飛的速度不變', () => {
  const p = mk(); p.pos.y = 60; p.grounded = false; p.flying = true; p.flightAltitude = 60; p.airT = 2; p.odT = 99; go(p, 3, { my: 1, boost: true }); assert(Math.abs(p.speed - FLIGHT.boost) < 1);
  p.yaw = Math.PI / 2; go(p, 1.6, { my: 1, boost: true }); assert(p.vel.x > FLIGHT.boost * .9 && Math.abs(p.vel.z) < 30, `${p.vel.x} ${p.vel.z}`);
});
