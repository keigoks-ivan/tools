// 第五章「砲火」的數字：彈幕一定躲得掉、門開得了、砲口轉得到、台詞夠短。
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHELL, FLAK, GATES, WALL, BUNKERS, FORT, GUNS, GUN, LEGS, LINE, LANES, SHIP, FLAG, CRATERS, SEA, ground, shore, salvo, clampAim, lead, wrap } from '../lastline/barrage-plan.mjs';
import { MECH_CONFIGS } from '../lastline/script.js';

const seeded = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
test('每一種彈幕，用走的就躲得開', () => {
  for (const kind of ['lead', 'line', 'creep', 'fan']) for (let k = 1; k < 60; k++) {
    const R = seeded(k * 97 + 1), p = { u: -110 + R() * 130, z: 400 }, hits = salvo(kind, p, { u: 0, z: 0 }, R); assert(hits.length && hits.every((h) => h.every(Number.isFinite)));
    const free = (u, z, t) => hits.every(([a, b, w]) => Math.abs(w + SHELL.fly - t) > .35 || Math.hypot(a - u, b - z) > SHELL.r);
    let ok = false; for (let a = 0; a < 24 && !ok; a++) { const x = Math.cos(a / 24 * 6.283), y = Math.sin(a / 24 * 6.283); ok = true; for (let t = .5; t < 6 && ok; t += .1) { const d = Math.min(46 * (t - .4), 70), u = p.u + x * d, z = p.z + y * d; if (u < -138 || u > 55 || !free(u, z, t)) ok = false; } }
    assert(ok, `${kind} ${k} 躲不掉`);
  }
});
test('地形：路走得過去、海岬是平的、門前沒有大坑', () => {
  for (const G of GATES) for (let u = WALL.at - 20; u <= WALL.at + 20; u += 5) for (const d of [-12, 0, 12]) assert(ground(u, G.z + d) > 2 && ground(u, G.z + d) < 14, `${G.z} ${u}`);
  for (const [u, z] of GUNS) for (let a = 0; a < 6.2; a += .5) assert(Math.abs(ground(u + 18 * Math.cos(a), z + 18 * Math.sin(a)) - FORT.y) < .6);
  for (const [u, z] of BUNKERS) assert(ground(u, z) > SEA + .8 && u < shore(z)); assert(CRATERS.length > 25); assert(ground(shore(300) + 40, 300) < SEA - 3);
});
test('三門砲打得到整支艦隊；提前量算得準', () => {
  const y = Math.atan2; for (const [, u, z] of LINE) for (const s of [-SHIP.turn, SHIP.turn]) { const a = y(u - GUNS[1][0], s); assert(Math.abs(wrap(clampAim(a, 0).yaw - a)) < 1e-9, `${u} ${z}`); } for (const [u] of LANES) assert(Math.abs(wrap(y(u - GUNS[1][0], SHIP.turn) - GUN.yaw)) < GUN.swing); assert(Math.abs(y(80, FLAG.u) ) < GUN.swing);
  const L = lead({ x: 0, y: 0, z: 0 }, { x: 600, y: 10, z: 0 }, 15); assert(Math.abs(L.z - 15 * L.t) < .5); assert(SHIP.charge > GUN.reload * 1.5, '開砲之前來得及打斷');
});
test('五段都有自己的檢查點；台詞最多六句；接第六章', () => {
  const c = MECH_CONFIGS[5]; assert.equal(c.waves.length, LEGS.length); assert.equal(LEGS.length, 6); assert(LEGS[4].hold && LEGS[5].boss); assert.equal(c.next, 6); assert(c.dash && FLAK.h > 40);
  const n = c.start.lines.length + c.waves.reduce((a, w) => a + w.lines.length, 0) + c.end.length; assert(n <= 6, `${n} 句`); for (const w of c.waves) assert(w.cp?.every(Number.isFinite));
  for (const L of LEGS) for (const [, u, z] of L.foes || []) assert(u < shore(z) + 5 && u > -138);
});
