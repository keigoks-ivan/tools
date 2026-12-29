// 第五章的橋：通道接得起來、炸彈拿得到、守軍站在板子上、時間夠；對打的招式打得到。不開瀏覽器就能檢查的部分
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../bridge-plan.mjs';
import { MOVES, DUEL } from '../duel.mjs';
import { CHAPTERS, LINES } from '../script.mjs';

const onPlat = (x, z, m = 0) => P.PLATS.some((p) => Math.abs(z - p) <= 3.5 - m && Math.abs(x) <= 5 - m), onWalk = (x, z) => P.WALKS.some(([a, b]) => z >= a - .1 && z <= b + .1) && Math.abs(Math.abs(x) - P.LANE) < .9;
test('橋底的走道跟平台一段接一段，斷開的地方都有鋼索', () => {
  const parts = [...P.PLATS.map((z) => [z - 3.5, z + 3.5]), ...P.WALKS].sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < parts.length; i++) { const gap = parts[i][0] - parts[i - 1][1]; if (gap > .6) assert.ok(P.ZIPS.some((z) => z.z0 > parts[i - 1][0] && z.z0 < parts[i - 1][1] && z.z1 > parts[i][0] - 2 && z.z1 + 1.5 < parts[i][1]), `斷口 ${parts[i - 1][1]}→${parts[i][0]}`); }
  for (const h of [P.HATCH, P.UP]) assert.ok(onWalk(h.x, h.z), '梯子下面有走道');
});
test('四顆炸彈都在平台邊，守軍站在板子或吊籃上', () => {
  assert.equal(P.BOMBS.length, 4); for (const b of P.BOMBS) assert.ok(onPlat(b.x, b.z), `炸彈 ${b.z}`);
  let last = 0; for (const w of P.FOES) { assert.ok(w.at >= last && w.foes.length <= 6); last = w.at; for (const [, x, z] of w.foes) assert.ok(Math.abs(x) > 8 || onPlat(x, z) || onWalk(x, z), `站位 ${x},${z}`); }
  assert.ok(P.FOES[0].foes.every((f) => f[2] - P.HATCH.z > 24), '爬下來旁邊沒有人');
});
test('谷很深，兩頭接得上路', () => { assert.ok(P.height(0, 150) < P.DECK - 80); for (const z of [-20, P.L + 20]) assert.ok(Math.abs(P.height(0, z) - P.DECK) < .6, `橋頭 ${z} ${P.height(0, z)}`); });
test('對打：每招都有收手時間，黑犬的重招看得出來再擋', () => {
  for (const [k, m] of Object.entries(MOVES)) { assert.ok(m.hit < m.dur && m.reach > DUEL.near, k); if (!['jab', 'cross', 'hook'].includes(k)) assert.ok(m.hit - DUEL.parry > .18, `${k} 太快`); } assert.ok(DUEL.breaks[0] > DUEL.breaks[1] && DUEL.breaks[0] < DUEL.hp);
});
test('第五章開放，對白六句', () => { assert.ok(CHAPTERS.find((c) => c.id === 5 || c.name === '斷橋').ready); for (const k of ['order', 'above', 'last', 'mid', 'press', 'gone']) assert.ok(LINES[k]?.[1].length <= 12, k); });
