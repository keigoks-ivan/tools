// 第四章的山路：坡度、寬度、波次、村子的站位；不開瀏覽器就能檢查的部分
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../road-plan.mjs';
import { CHAPTERS } from '../script.mjs';

test('整條路開得過去：彎不急、坡不陡，路面是平的', () => {
  for (let z = -200; z < 3200; z += 2) {
    assert.ok(Math.abs(P.slopeX(z)) < .42, `彎 z=${z} ${P.slopeX(z)}`); assert.ok(Math.abs(P.slopeY(z)) < .13, `坡 z=${z} ${P.slopeY(z)}`);
    for (const d of [-4, 0, 4]) assert.ok(Math.abs(P.height(P.cx(z) + d, z) - P.gy(z)) < .12, `路面 z=${z} d=${d}`);
  }
});
test('懸崖段一邊是山、一邊往下掉', () => {
  for (let z = 1120; z < 2850; z += 40) { assert.ok(P.shape(30, z) > 10, `山 z=${z}`); assert.ok(P.shape(-30, z) < -12, `崖 z=${z}`); }
});
test('追兵一次不會太多，波次一直往前', () => {
  let last = 0; for (const w of P.WAVES) { assert.ok(w.z > last); last = w.z; assert.ok((w.cars?.length || 0) + (w.air || 0) <= 4); } assert.ok(last < 2800);
});
test('村子裡的人不會卡在牆裡，弟兄都來得及上車', () => {
  const box = P.VILLAGE.houses.map(([, d, z]) => [d, z]); for (const [d, z] of [...P.VILLAGE.foes, ...P.VILLAGE.men]) for (const [a, b] of box) assert.ok(Math.abs(d - a) > 5 || Math.abs(z - b) > 5, `${d},${z}`);
  for (const [, , t] of P.VILLAGE.men) assert.ok(t < P.VILLAGE.leave - 5);
});
test('第四章已開放；模型檔有要用的零件', () => {
  const b = readFileSync(new URL('../assets/road.bin', import.meta.url)), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString());
  for (const k of ['truck', 'wheel', 'tBase', 'tGun', 'car', 'carWheel', 'carGun', 'flyer', 'rotor', 'pine0', 'pineFar', 'rail', 'tanker', 'house0', 'portal', 'tube', 'boulder', 'crag0']) assert.ok(h[k], k);
  assert.ok(CHAPTERS.find((c) => c.n === 4).ready);
});
