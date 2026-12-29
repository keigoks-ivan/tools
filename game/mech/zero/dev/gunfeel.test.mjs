import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GunFeel, RECOIL } from '../gunfeel.mjs';
import { Pilot, SLIDE, P } from '../player.js';
import { ViewModel, WEAPONS } from '../viewmodel.js';

const peak = (kind, scoped, fps = 60) => { const F = new GunFeel(); let m = 0, c = 0; F.fire(kind, scoped); for (let i = 0; i < fps; i++) { c += F.update(1 / fps); m = Math.max(m, F.p); } return { m, c, end: Math.abs(F.p) + Math.abs(F.y) + F.fov }; };
test('後座：長槍最重，每把都會回正；狙擊鏡裡準心完全回到原位', () => {
  const r = peak('rifle'), p = peak('pistol'), s = peak('smg'); assert(r.m > p.m * 2 && p.m > s.m); assert(r.m > .015 && r.m < .05); for (const q of [r, p, s]) assert(q.end < .0005 && q.c < .012);
  assert.equal(peak('rifle', true).c, 0); assert.deepEqual(Object.keys(RECOIL), Object.keys(WEAPONS));
});
test('後座在 60 格和 165 格幾乎一樣；連射不會無限往上飄', () => {
  for (const k in RECOIL) assert(Math.abs(peak(k).m / peak(k, false, 165).m - 1) < .06);
  const F = new GunFeel(); let m = 0; for (let i = 0; i < 180; i++) { if (i % 6 === 0) F.fire('smg'); F.update(1 / 60); m = Math.max(m, F.p); } assert(m < .04 && Math.abs(F.y) < .02);
});
test('震動連續、有上限、會停', () => {
  const F = new GunFeel(); for (let i = 0; i < 9; i++) F.jolt(1); let last = F.noise(0); for (let i = 0; i < 240; i++) { F.update(1 / 120); const n = F.noise(0); assert(Math.abs(n) < .02 && Math.abs(n - last) < .012); last = n; } assert(Math.abs(last) < .0001);
});
const flat = { pushOut: () => false, floorAt: () => 0, ceilAt: () => 99 }, idle = { mx: 0, my: 0, lookX: 0, lookY: 0 }, run = { ...idle, my: 1, sprint: true };
const go = (p, c, s, dt = 1 / 60) => { for (let i = 0; i < Math.round(s / dt); i++) p.update(dt, c); };
test('滑鏟：衝刺中才滑得出去，比跑步遠，結束後可以接著跑，也能中途跳起', () => {
  const p = new Pilot(flat); assert(!p.slide()); go(p, { ...idle, my: 1 }, 1); assert(!p.slide()); go(p, run, 1);
  const z = p.pos.z; assert(p.slide()); assert(!p.slide()); go(p, run, .2); assert(p.crouchK > .9); go(p, run, SLIDE.t - .2); const far = p.pos.z - z; assert(far > P.run * SLIDE.t * 1.05 && far < 7, String(far));
  assert(!p.slide()); go(p, run, .7); assert(p.crouchK < .05 && p.slide()); go(p, run, .2); p.update(1 / 60, { ...run, jump: true }); assert(p.vel.y > 4 && p.slideT === 0);
});
test('跳：落地前早一點按、踩空後晚一點按都算；一次只跳一下', () => {
  const p = new Pilot(flat); p.update(1 / 60, { ...idle, jump: true }); assert(p.vel.y > 4); let n = 0; p.onJump = () => n++;
  while (p.vel.y > 0 || p.pos.y > .35) p.update(1 / 60, idle); p.update(1 / 60, { ...idle, jump: true }); go(p, idle, .12); assert.equal(n, 1);
  const hole = { ...flat, floorAt: (x, z) => z > 1 ? -9 : 0 }, q = new Pilot(hole); q.onJump = () => n++; while (q.grounded) q.update(1 / 60, { ...idle, my: 1 }); go(q, idle, .05); q.update(1 / 60, { ...idle, jump: true }); assert.equal(n, 2); go(q, { ...idle, jump: true }, .3); assert.equal(n, 2);
});
