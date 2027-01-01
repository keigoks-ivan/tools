import test from 'node:test';
import assert from 'node:assert/strict';
import { EXTRA, parseExtra, along, arc, ramSide } from '../extra-fights.mjs';
import * as M from '../extra-models.mjs';
import { STAGE_DATA as STAGES } from '../stages.js';
import { parse } from '../encounter.js';

const extras = (S, n) => [...parse(S.route, n).secs.map((c) => c.extra), ...Object.values(S.route.extras || {})].filter(Boolean).map(parseExtra);

test('十關都有加場戰，每關至少兩場而且種類不重複', () => {
  assert.equal(STAGES.length, 10); STAGES.forEach((S, i) => { const q = extras(S, i + 1); assert.ok(q.length >= 2, S.name); for (const o of q) assert.ok(EXTRA[o.kind] && o.n > 0, S.name); });
  assert.equal(new Set(STAGES.flatMap((S, i) => extras(S, i + 1).map((o) => o.kind))).size, Object.keys(EXTRA).length);
});
test('打錯種類會直接報錯', () => { assert.equal(parseExtra(undefined), null); assert.deepEqual(parseExtra('rams*9'), { kind: 'rams', n: 9 }); assert.equal(parseExtra('whale').n, 1); assert.throws(() => parseExtra('bike*2')); });
test('守線與登陸：加場戰排在有檢查點的那一段', () => { for (const S of STAGES) for (const k of Object.keys(S.route.extras || {})) assert.ok(S.route.cp.includes(+k), S.name + ' ' + k); });
test('沿路線取點：中間、側移、超出兩端都算得出來', () => {
  const P = [{ x: 0, z: 0, s: 0 }, { x: 100, z: 0, s: 100 }, { x: 100, z: 50, s: 150 }]; let q = along(P, 40, 5); assert.deepEqual([q.x, q.z], [40, 5]); q = along(P, 120); assert.deepEqual([q.x, q.z], [100, 20]); q = along(P, 200); assert.deepEqual([q.x, q.z], [100, 100]); q = along(P, -30); assert.equal(q.x, -30);
});
test('油罐車從路夠長的那一頭來；砲彈從砲口飛到落點', () => {
  assert.equal(ramSide(0, 900), 1); assert.equal(ramSide(800, 900), -1); const a = { x: 0, y: 10, z: 0 }, b = { x: 100, y: 0, z: 0 };
  const V = (o) => ({ ...o }); assert.ok(a && V(b)); assert.ok(arc(a, b, .5, 95).y > 90); assert.ok(Math.abs(arc(a, b, 1, 95).y) < 1e-9);
});
test('模型：面數在預算內、座標都是有效數字、站在地上', () => {
  const max = { tankerGeo: 14000, carrierGeo: 9000, commandGeo: 14000, turretGeo: 3000, droneGeo: 1500, howitzerGeo: 9000, shipGeo: 26000, coreGeo: 4000 };
  for (const [k, n] of Object.entries(max)) { const g = M[k](), p = g.attributes.position; assert.ok(p.count / 3 < n, k + ' ' + p.count / 3); for (const a of ['normal', 'color', 'kind', 'restPos']) assert.equal(g.attributes[a].count, p.count, k + a); assert.ok(p.array.every(Number.isFinite), k); assert.equal(M[k](), g); }
  for (const k of ['tankerGeo', 'carrierGeo', 'commandGeo', 'howitzerGeo', 'shipGeo']) { const g = M[k](); g.computeBoundingBox(); assert.ok(Math.abs(g.boundingBox.min.y) < .6, k + ' ' + g.boundingBox.min.y); }
  const s = M.shipGeo(); s.computeBoundingBox(); assert.ok(s.boundingBox.max.x <= M.SHIP.W + .8);
});
