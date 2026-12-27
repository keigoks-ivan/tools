// 戰術地圖：分得出牆、掩體、樓梯和別層樓；開圖時自己和目標都在畫面內；岔路選了就帶過去
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { layer, frame } from '../field-map.mjs';
import { createFootOperation } from '../zero-ops.mjs';
import { ENCOUNTERS, PLACES, FIELD_BOUNDS } from '../script.js';
const box = (y0, y1, more) => ({ x0: 0, x1: 1, z0: 0, z1: 1, y0, y1, ...more });

test('只畫玩家這一層', () => {
  assert.equal(layer(box(0, 3), 0), 'wall'); assert.equal(layer(box(0, 1), 0), 'cover'); assert.equal(layer(box(-.2, 0), 0), null);
  assert.equal(layer(box(0, 3), 4.3), null); assert.equal(layer(box(4, 7), 4.3), 'wall'); assert.equal(layer(box(-5.6, -2), 0), null);
  assert.equal(layer(box(0, 4, { ramp: { axis: 'x', dir: 1 } }), 0), 'stair'); assert.equal(layer(box(0, 3, { dead: true }), 0), null);
});
test('開圖時每個點都在畫面內，縮放有上下限', () => {
  for (const pts of [[[0, 0]], [[0, 0], [70, 10]], [[-20, 5], [10, 60]]]) {
    const v = frame(pts.map(([x, z]) => ({ x, z })), 940, 720); assert(v.s >= 1.6 && v.s <= 13);
    for (const [x, z] of pts) { assert(Math.abs((x - v.x) * v.s) < 470); assert(Math.abs((z - v.z) * v.s) < 360); }
  }
});
test('地名都在戰區內', () => { for (const [n, x, z] of PLACES) assert(x > FIELD_BOUNDS[0] && x < FIELD_BOUNDS[1] && z > FIELD_BOUNDS[2] && z < FIELD_BOUNDS[3], n); });
test('岔路四條都有路線，選了就改帶那條', () => {
  const E = ENCOUNTERS.find(e => e.id === 'D0'), hud = { obj: null, pins: [], say() {} }, P = ([x, z, y = 0]) => new THREE.Vector3(x, y, z);
  const G = { map: { journey: { act() {} }, targets: {}, items: {} }, journeyState: {}, hud, player: { pos: P([-46, -42]), dead: false }, routeObj: pts => ({ route: pts.map(P), i: 0 }), audio: {}, saveJourney() {} };
  const op = createFootOperation(E, G, { keys: new Set() }), ids = op.choices.map(c => c.id); assert.deepEqual(ids, ['arcade', 'vehicle', 'factory', 'street']);
  assert.equal(new Set(op.choices.map(c => c.pts.at(-1).toArray().join())).size, 4);
  for (const c of op.choices) { op.pick(c.id); op.update(.1); assert.equal(op.chosen, c.id); assert(hud.obj.route.at(-1).equals(c.pts.at(-1))); }
});
