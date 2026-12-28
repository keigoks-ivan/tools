// 第三章停電醫院：暗處的視線距離、關燈就看不到、隔間不會擋住路線、獨眼窗邊的範圍
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { darkSight, inDark, WALLS, BLOCKS, SCREENS, HIDE, HOLE, F2, RACKS, RIOT } from '../zero/blackout.mjs';
import { BEAM } from '../zero/torches.mjs';
import { atWindows, LOCK, STREET } from '../zero/window-watch.mjs';
import { ENCOUNTERS, CHAPTERS } from '../zero/script.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), E = (id) => ENCOUNTERS.find((e) => e.id === id);
test('關燈站在暗處，敵人走很近才看得到；被手電筒照到會看得比較遠', () => {
  assert.equal(darkSight(true, .5, 60), 60); assert.equal(darkSight(false, .5, 60), HIDE); assert.equal(darkSight(false, .97, 60), BEAM);
  assert(darkSight(false, .5, 3) === 3 && HIDE < BEAM);
});
test('整棟醫院都是暗區，街上與後院不是', () => {
  assert(inDark(V(-52, 0, 12)) && inDark(V(-40, 4.3, 30)) && inDark(V(-57, 4.3, 25)));
  assert(!inDark(V(-46, 0, -1)) && !inDark(V(-34, 0, 28)) && !inDark(V(-50, 9, 20)));
});
test('第三章每一段的路線都不會穿過新蓋的隔間', () => {
  const G = { map: { journey: { ward: { wallOpen: () => true } } }, journeyState: {} };
  const up = [...WALLS, ...BLOCKS.map((b) => b.slice(0, 4))], down = SCREENS.map((b) => b.slice(0, 4));
  for (const id of ['H2', 'I0', 'I1', 'I2']) for (const s of E(id).operation.steps(G)) {
    const path = [...(s.via || []), s.at];
    for (let i = 1; i < path.length; i++) { const [ax, az, ay = 0] = path[i - 1], [bx, bz, by = 0] = path[i]; if (Math.abs(ay - by) > .5) continue;
      for (let k = 0; k <= 60; k++) { const x = ax + (bx - ax) * k / 60, z = az + (bz - az) * k / 60; for (const [x0, x1, z0, z1] of ay > 2 ? up : down) assert(!(x > x0 && x < x1 && z > z0 && z < z1), `${id} ${path[i - 1]} → ${path[i]} 撞到 ${[x0, x1, z0, z1]}`); } }
  }
});
test('敵人站的位置不會卡在牆裡，第一段離起點夠遠', () => {
  for (const id of ['H2', 'I0', 'I1', 'I2']) for (const e of E(id).enemies) for (const [x0, x1, z0, z1] of (e.y || 0) > 2 ? [...WALLS, ...BLOCKS.map((b) => b.slice(0, 4))] : SCREENS.map((b) => b.slice(0, 4)))
    assert(!(e.x > x0 - .3 && e.x < x1 + .3 && e.z > z0 - .3 && e.z < z1 + .3), `${id} ${e.type} ${e.x},${e.z}`);
  for (const e of E('H1').enemies) assert(Math.hypot(e.x + 10, e.z + 30) > 25, `${e.x},${e.z}`);
});
test('每段最多一句對白；拿到鑰匙後守住一段時間，牆才會打開', () => {
  const lines = ENCOUNTERS.filter((e) => e.ch === 3).flatMap((e) => [...(e.lines || []), ...(e.done || [])]); assert(lines.length <= 3);
  assert.equal(E('I2').after, 'KEY'); assert(HOLE.hold > 15 && HOLE.hold < 40); assert(CHAPTERS[2].end.at(V(-32.6, 0, 25)));
  assert(LOCK > 1); assert(atWindows(V(-52, F2, 12)) && !atWindows(V(-52, 0, 12)) && !atWindows(V(-45, F2, 17))); assert(STREET.x0 < -50 && STREET.x1 > -50);
  assert(RACKS.every(([x, z]) => inDark(V(x, 1, z))) && !inDark(V(RIOT[0], 0, RIOT[1])));
});
