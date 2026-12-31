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
test('遠處的人跑步時腳踩在地上：髖部跟著最低的那隻腳走，步伐接得起來', async () => {
  const src = readFileSync(new URL('../crowd.mjs', import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '').split('export function clothMaterial')[0], cut = src.slice(src.indexOf('const GAIT'), src.indexOf('const STRIDE')), { gait, reach } = new Function(cut + 'return { gait, reach };')();
  for (let p = 0; p < 1; p += .02) { const [a, b] = [gait(p), gait(p + .5)], h = Math.max(reach(-a[0], a[1]), reach(-b[0], b[1])); assert.ok(h > .7 && h < 1.02, `${p}: ${h}`); }
  const a = gait(.9999), b = gait(0); assert.ok(Math.abs(a[0] - b[0]) < .01 && Math.abs(a[1] - b[1]) < .01);
});
test('跨壕溝是跳過去，不會停在半空', () => {
  assert.equal(P.leap(0, 80), 0); assert.ok(P.leap(0, 89.4) > .4); for (let z = 80; z < 112; z += .5) assert.equal(P.leap(0, P.standAt(0, z)), 0, `z=${z}`); for (const x of P.LADDERS.at) assert.ok(!P.inTrench(x, 100, .3) || x === -16.2, `${x}`);
});
test('後半段一直有仗打：壕溝五波、反攻一百多人、坦克分批來', () => {
  assert.ok(P.FIGHTS.length >= 5 && P.FIGHTS.some((w) => w.held)); assert.ok(P.HOLD.n > 100 && P.HOLD.to[1] < P.HOLD.x && P.HOLD.from[1] < P.HOLD.to[0]); assert.ok(P.TRENCHES.some((t) => P.HOLD.x + 2 > t[0] && P.HOLD.x + 2 < t[1] && P.HOLD.z > t[2] && P.HOLD.z < t[3]));
  const packs = new Set(P.ARMOR.at.map((a) => a[2])); assert.deepEqual([...packs].sort(), [0, 1, 2, 3]); for (const [x, z] of P.ARMOR.at) { const a = Math.atan2(x - P.GUN.x, z - P.GUN.z); assert.ok(a > 1 && a < 2.8 && Math.hypot(x, z - P.GUN.z) > 40, `${x},${z}`); }
});
