import test from 'node:test';
import assert from 'node:assert/strict';
import { Crane, CRANE, homing, fall, fallTime } from '../crane.mjs';
import { RACE, pace, WAVES, GANTRY, CRUSHER, CARS, BALES, BOSS } from '../yard-plan.mjs';
import { LINES } from '../script.mjs';
const rig = (loads) => { const log = []; return [new Crane({ x: 19, z0: 14, z1: 66 }, { loads: () => loads, floor: () => 0, onGrab: (l) => log.push(['grab', l]), onDrop: (l) => log.push(['drop', l]), onSlam: (...a) => log.push(['slam', a]) }), log]; };
const run = (c, t, k, on) => { for (let i = 0; i < t * 60; i++) { c.update(1 / 60, k); on?.(); } };
test('按住就吸住下面的東西並吊起來，放開就丟下去', () => {
  const car = { p: { x: 1.5, y: 0, z: 40 }, r: 1.9, h: 1.45, mass: 1.5 }, [c, log] = rig([car]); c.reset(0, 40);
  run(c, 1.6, { x: 0, z: 0, hold: true }); assert.equal(c.held, car); assert.ok(car.p.y > 4, '吊到空中'); assert.ok(log.some((l) => l[0] === 'slam'));
  run(c, .1, { x: 0, z: 0, hold: false }); assert.equal(c.held, null); assert.ok(car.air && car.v.y < 0);
});
test('空抓會自己收回來，不會卡在地上', () => { const [c] = rig([]); c.reset(0, 40); run(c, .5, { x: 0, z: 0, hold: true }); run(c, 1.5, { x: 0, z: 0, hold: true }); assert.ok(c.y > CRANE.high - .3); });
test('不會開出軌道，也不會越晃越大', () => { const [c] = rig([]); c.reset(0, 40); let max = 0; for (let i = 0; i < 40; i++) run(c, .5, { x: i % 2 ? 1 : -1, z: i % 3 ? 1 : -1, hold: false }, () => { max = Math.max(max, Math.hypot(c.ox, c.oz)); assert.ok(Math.abs(c.x) <= 19 && c.z >= 14 && c.z <= 66); }); assert.ok(max <= CRANE.swing + 1e-6); run(c, 14, { x: 1, z: 1 }); assert.ok(Math.hypot(c.ox, c.oz) < .5, '頂著軌道盡頭也要垂直'); run(c, 14, { x: 0, z: 0 }); assert.ok(Math.hypot(c.ox, c.oz) < .5); });
test('丟出去會偏向落點附近的敵人', () => { const p = { x: 0, y: 6, z: 0 }, v = { x: 4, y: -CRANE.fall, z: 0 }, T = fallTime(6, CRANE.fall), a = homing(p, v, [{ x: 4 * T + 2, z: 1 }], T); v.x += a.x; v.z += a.z; const l = { p, v }; let hit = 0; while (!hit) hit = fall(l, 1 / 120, 0); assert.ok(Math.hypot(p.x - (4 * T + 2), p.z - 1) < .5); assert.equal(homing({ x: 0, z: 0 }, { x: 0, z: 0 }, [{ x: 30, z: 0 }], .5).x, 0); });
test('賽跑：路線連得起來，黑犬不會甩掉玩家也不會站著等', () => { assert.ok(pace(20) < pace(0) && pace(0) < pace(-10)); assert.ok(pace(20) > 2 && pace(-10) < 8.2); for (const [i, n] of RACE.dog.entries()) if (i) { const a = RACE.dog[i - 1].p, b = n.p; assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) < 16); if (Math.abs(a[1] - b[1]) > .5) assert.ok(n.ramp || n.hop); } for (const P of RACE.parts) { const d = RACE.dog[P.at].p; assert.ok(Math.hypot(d[0] - P.p[0], d[2] - P.p[2]) < 5.2, P.name); } });
test('彈藥和壓車機都在吊車搆得到的地方', () => { const near = [...CARS, ...BALES].filter(([x, z]) => Math.abs(x) <= GANTRY.xMax + 2 && z >= GANTRY.zMin - 2 && z <= GANTRY.zMax + 2); assert.ok(near.length >= 15); assert.ok(CRUSHER.x < GANTRY.xMax && CRUSHER.z < GANTRY.zMax); assert.ok(BOSS.layers === 3); });
test('一波最多九個人，台詞最多六句', () => { for (const w of [...WAVES.ground, ...WAVES.crane]) assert.ok(w.foes.length <= 9); assert.ok(["race", "hand", "crane", "boss", "win", "end"].every((k) => LINES[k][1].length <= 12)); assert.equal(Object.keys(LINES).length, 24); });
