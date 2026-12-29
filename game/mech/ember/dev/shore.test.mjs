// 第三章的地形、掩護點、岸防砲：不開瀏覽器就能檢查的部分
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../shore-plan.mjs';
import { CHAPTERS } from '../script.mjs';

test('沙灘從水裡一路往上，沒有突然的坎', () => {
  for (let z = -30; z < 70; z += .5) assert.ok(P.height(60, z + .5) - P.height(60, z) > -.05 && P.height(60, z + .5) - P.height(60, z) < .35, `z=${z}`);
  assert.ok(P.height(60, -14) < P.SEA && P.height(60, 6) > P.SEA);
});
test('三段掩護：越跑越前面，每段都對著一挺還在的機槍', () => {
  let last = 0; P.LEGS.forEach((l, i) => { assert.ok(l.you[1] > last); last = l.you[1]; assert.ok(P.NESTS[l.nest]); assert.ok(P.FRONT[i + 1] > P.FRONT[i]); });
});
test('壕溝走得通：從缺口到砲台，每一步高低差都跨得過去', () => {
  const way = [[0, 70], [0, 89.4], [-15.4, 89.4], [-15.4, 106.2], [0, 106.2], [0, 130]];
  for (let i = 1; i < way.length; i++) { const [a, b] = [way[i - 1], way[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .3); let y = P.height(...a); for (let k = 1; k <= n; k++) { const q = P.height(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); assert.ok(Math.abs(q - y) < .4, `${i}:${k} ${y}→${q}`); y = q; } }
});
test('壕溝裡的敵人站在溝底，而且一次不會超過 9 個', () => {
  for (const w of P.FIGHTS) { assert.ok(w.foes.length <= 7); for (const [, x, z] of w.foes) assert.ok(P.inTrench(x, z), `${x},${z}`); }
});
test('從砲台看得到整片海灘；模型檔有第三章要的零件', () => {
  assert.ok(P.TOP > P.LAND + 3); const b = readFileSync(new URL('../assets/shore.bin', import.meta.url)), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString());
  for (const k of ['mTorso', 'mCannon', 'eTorso', 'eHead', 'sBody', 'craft', 'ramp', 'ship', 'hedge', 'bunker', 'seaWall', 'gap', 'bags', 'planks', 'gunBase', 'gunBarrel']) assert.ok(h[k], k);
  assert.ok(CHAPTERS.find((c) => c.n === 3).ready);
});
