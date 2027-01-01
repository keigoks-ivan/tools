// 第六章「跳船」的數字：每一跳都到得了、落點站得住、目標沒藏在牆裡、台詞夠短。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FLEET, LEAP, LEGS, HATCH, PAD, LAUNCH, BRIDGE, CAT, JETS, SOLID, SCALE, BOSS, SEA, GUN, SKY, AIR, IRON, LAST, leapOf, leapAt, toWorld, toShip } from '../lastline/boarding-plan.mjs';
import { SHIPS, beam, deckAt } from '../lastline/fleet.mjs';
import { MECH_CONFIGS } from '../lastline/script.js';

const ship = (i) => ({ kind: FLEET[i][0], u: FLEET[i][1], z: FLEET[i][2], ry: FLEET[i][3], k: SCALE[FLEET[i][0]], S: SHIPS[FLEET[i][0]] });
const V3 = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); return this; } });
const onDeck = (v, x, z) => v.kind === 'carrier' ? Math.abs(x) < 30 && Math.abs(z) < v.S.L / 2 : Math.abs(x) < beam(z / v.S.L + .5, v.S.W, v.S.fine) && Math.abs(z) < v.S.L / 2;
const guns = (v) => v.S.guns.map(([x, y, z]) => toWorld(v, x, z));

test('從任何一艘的彈藥庫，都跳得到下一艘的砲塔', () => {
  for (let i = 0; i < 5; i++) {
    const v = ship(i), h = HATCH[v.kind]; assert(h, v.kind); const [a, b] = toWorld(v, h[0], h[2]), n = i === 3 ? 4 : i + 1, w = ship(n), T = n === 5 ? JETS.map(([x, z]) => toWorld(w, x, z)) : guns(w);
    const d = Math.min(...T.map(([x, z]) => Math.hypot(x - a, z - b))); assert(d < LEAP.far && d > LEAP.near, `${i}→${n} ${d.toFixed(0)}`);
  }
});
test('弧線：頭尾對得上、中間一定比兩端高、時間不拖', () => {
  for (const [d, dy] of [[12, 0], [80, 20], [200, -30], [320, 45]]) { const m = leapOf(d, dy), a = { x: 0, y: 10, z: 0 }, b = { x: d, y: 10 + dy, z: 0 }, o = V3(); assert(m.T >= LEAP.min && m.T <= LEAP.max); leapAt(a, b, m.apex, 0, o); assert(Math.abs(o.y - a.y) < 1e-6); leapAt(a, b, m.apex, 1, o); assert(Math.abs(o.y - b.y) < 1e-6 && Math.abs(o.x - d) < 1e-6); leapAt(a, b, m.apex, .5, o); assert(o.y > Math.max(a.y, b.y) - 1, `${d} ${dy} ${o.y}`); }
});
test('起點、敵人、彈藥庫、飛彈箱都站在甲板上，沒有塞進艙房裡', () => {
  const free = (v, x, z, y, m) => SOLID[v.kind].every(([x0, x1, z0, z1, top]) => top <= y + 1.5 || x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m);
  FLEET.forEach((_, i) => { const v = ship(i), [x, y, z] = PAD[v.kind]; assert(onDeck(v, x, z)); assert(free(v, x, z, y, 1), `${v.kind} 起點`); });
  LEGS.forEach((L) => { for (const [kind, x, z, , i] of [...L.foes, ...L.more || []]) { const v = ship(i); assert(onDeck(v, x, z), `${kind} ${i} ${x},${z}`); } });
  const b = ship(6); for (const [x, y, z] of LAUNCH) assert(onDeck(b, x, z) && y >= deckAt(b.S, z) - 8); assert(BRIDGE[1] > 40 && CAT[1] > 20 && SEA < 0);
});
test('天上那條路：每一架都跳得到、站得住，母機下得來', () => {
  const R = SKY.road; for (let i = 1; i < R.length; i++) { const d = Math.hypot(R[i][0] - R[i - 1][0], R[i][2] - R[i - 1][2]); assert(d > 90 && d < 220, `${i} ${d.toFixed(0)}`); assert(leapOf(d, R[i][1] - R[i - 1][1]).T < SKY.fuse - 1.5); }
  const m = R.at(-1), b = ship(6), [x, z] = toWorld(b, LAUNCH[0][0], LAUNCH[0][2]); assert(Math.hypot(x - 2600 - m[0], z - m[2] + 60 * m[3]) < LEAP.far); assert.deepEqual([...SKY.pairs[1], ...SKY.pairs[2]].sort(), [0, 1, 2, 3]);
  for (const w of SKY.waves) for (const [, lx, lz] of w) assert(Math.abs(lx) < 46 && Math.abs(lz) < 24);
});
test('座標換算來回一致；砲塔開火前看得到', () => {
  for (let i = 0; i < 7; i++) { const v = ship(i), [x, z] = toWorld(v, 7, -33), [a, b] = toShip(v, x, z); assert(Math.abs(a - 7) < 1e-6 && Math.abs(b + 33) < 1e-6); } assert(GUN.charge >= 1.2 && BOSS.slam.up >= 1.2 && BOSS.split > BOSS.steep);
});
test('五段都有自己的檢查點；台詞最多六句；接第七章；配樂在', () => {
  const c = MECH_CONFIGS[6]; assert.equal(c.waves.length, LEGS.length); assert.equal(LEGS.length, 6); assert(LEGS[AIR].sky && LEGS[IRON].ship === 6 && LEGS[LAST].boss); assert.equal(c.next, 7); assert(c.dash); for (const w of c.waves) assert(w.cp?.every(Number.isFinite));
  const live = (readFileSync(new URL('../lastline/boarding.mjs', import.meta.url), 'utf8').match(/zhud\?\.say/g) || []).length, n = c.start.lines.length + c.waves.reduce((a, w) => a + w.lines.length, 0) + c.end.length + live; assert(n <= 6, `${n} 句`);
  for (const k of ['calm', 'drive', 'full']) assert(readFileSync(new URL(`../assets/music/lLeap-${k}.mp3`, import.meta.url)).length > 100000);
});
