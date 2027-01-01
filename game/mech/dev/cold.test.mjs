// 第二章「冷凍庫」：路走得通、凍住與打碎、總閥凍住全場、躲在鋼門後面推進、讀檔接得回來。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid, SURFACES } from '../zero/kit.js';
import { Pilot } from '../zero/player.js';
import { buildMap } from '../lastline/map.js';
import { ENCOUNTERS, CHAPTERS, LINES } from '../lastline/script.js';
import { createCold, firing, pushStep, FREEZE, PUSH } from '../lastline/cold.mjs';
import { slot, offAim } from '../lastline/ally.mjs';
import { RISERS, CELL, VALVE, LANE, NEST, inHall } from '../lastline/cold-store.mjs';

const V = (x, y, z) => new THREE.Vector3(x, y, z), noop = () => {}, E = (id) => ENCOUNTERS.find((e) => e.id === id), dt = 1 / 60;
const solid = new Solid(), scene = new THREE.Scene(), mats = Object.fromEntries(SURFACES.map((k) => [k, new THREE.MeshStandardMaterial({ vertexColors: true })]));
const map = buildMap(scene, mats, solid, { add: () => null }, { rockN: null });
const anything = () => new Proxy(noop, { get: (t, k) => k === 'sub' ? null : anything(), apply: () => undefined });

function trip(n = 2, done = new Set(), at = [-105, 0, -100]) {
  const player = new Pilot(solid), said = [], bolts = [];
  const G = { map, scene, solid, player, playerEye: player.pos.clone().setY(1.6), enemies: [], operationProps: {}, journeyState: {}, scout: {}, ground: {}, hero: { root: new THREE.Group() }, t: 0, diff: { dmg: 1 }, routeObj: (r) => r,
    hud: { note: noop, say: (w, t) => said.push(w + t), pins: [] }, audio: anything(), fx: anything(), shake: noop, saveJourney: noop, bolt: (...a) => bolts.push(a), spawnFoe: noop };
  map.journey.reset(n, done, G); player.reset(V(...at), 0); return { G, done, player, said, bolts, cold: map.journey.cold };
}
const grid = (e) => ({ pos: V(e.x, e.y || 0, e.z) });

test('每一條路線都走得通：進冷庫、冷凍艙、總閥、貨櫃巷、船塢', () => {
  const { player, G, done } = trip(); map.journey.cold.act('cell');
  const go = ([x, z]) => { for (let i = 0; i < 900 && Math.hypot(player.pos.x - x, player.pos.z - z) > .4; i++) { player.yaw = Math.atan2(x - player.pos.x, z - player.pos.z); player.update(dt, { mx: 0, my: 1, lookX: 0, lookY: 0 }); } assert(Math.hypot(player.pos.x - x, player.pos.z - z) < .5, `卡在 ${player.pos.toArray().map((n) => n.toFixed(1))} → ${x},${z}`); };
  for (const p of [[-94, -103], [-88, -103], [-80, -101.6], [-70, -107]]) go(p);
  for (const id of ['K2', 'K3', 'K4', 'K5']) { if (id === 'K5') { player.pos.set(-1, 0, -103.2); } for (const s of E(id).operation.steps(G)) for (const p of [...(s.via || []), s.at]) { if (id === 'K2' && p[1] > -118 && s.auto) continue; if (id === 'K4' && s.auto && p[0] > -10) continue; go(p); } }
  go([0, 5]); assert(CHAPTERS[1].end.at(player.pos)); assert.equal(CHAPTERS[1].end.after, 'K6'); void done;
});

test('敵人站得住、不擠在玩家起點旁邊、氮氣管附近有人可凍', () => {
  for (const id of ['K1', 'K4', 'K5']) for (const e of E(id).enemies) {
    const p = grid(e).pos, q = p.clone(); if (e.type !== 'drone' && !e.gunner) { solid.pushOut(q, .36, p.y, p.y + 1.7, .45); assert(q.distanceTo(p) < .05, `${id} ${p.toArray()} 卡在東西裡`); assert(Math.abs(solid.floorAt(p.x, p.z, p.y + .5) - p.y) < .1, `${id} ${p.toArray()} 沒站在地上`); }
  }
  assert(E('K1').enemies.every((e) => Math.hypot(e.x + 105, e.z + 100) > 22));
  assert(E('K1').enemies.filter((e) => RISERS.some(([x, z]) => Math.hypot(e.x - x, e.z - z) < FREEZE.reach)).length >= 6);
  for (const [x, z] of RISERS) assert(inHall({ x, z, y: 0 })); assert(inHall(V(VALVE.x, 0, VALVE.z))); assert(CELL.z1 < -118);
});

test('打破管子凍住旁邊的人；凍住的人挨一下就碎，時間到會自己解凍', () => {
  const { G, cold } = trip(); const look = {}, m = new THREE.MeshStandardMaterial(), kit = { material: () => ({ body: m, visor: m }) };
  const foe = (x, z, id) => ({ id, type: 'trooper', pos: V(x, 0, z), hp: 100, def: {}, coverT: 0, s: { kit, look, meshes: [], eye: {}, contacts: {}, vel: V(0, 0, 0), root: new THREE.Group(), weapon: new THREE.Group(), chestPos: (v) => v.set(x, 1.2, z) } });
  const [x, z] = RISERS[1], near = foe(x + 2, z, 1), far = foe(x + 12, z, 2), gun = foe(x + 1, z, 3); gun.def.gunner = true; G.enemies.push(near, far, gun);
  cold.burst(1); assert(near.iced > 5); assert(!far.iced); assert(!gun.iced, '機槍手不會被凍住');
  assert(cold.shatter(near, V(1, 0, 0))); assert(near.dead);
  cold.freeze(far, .3); for (let i = 0; i < 30; i++) cold.update(dt, new Set()); assert.equal(far.iced, 0); assert(!far.dead);
  assert(cold.pipes[1].dead > 0); for (let i = 0; i < 60 * FREEZE.refill; i++) cold.update(dt, new Set()); assert(!(cold.pipes[1].dead > 0), '管子會重新充滿');
});

test('開總閥：白霜掃過全場、放慢一下、沒打碎的也會自己裂開，不會卡關', () => {
  const { G, cold, said } = trip(2, new Set(['K1', 'K2']), [-54, 0, -113]); const m = new THREE.MeshStandardMaterial(), kit = { material: () => ({ body: m, visor: m }) };
  for (const [i, [x, z]] of [[-70, -107], [-90, -103], [-60, -90], [-36, -103]].entries()) { const root = new THREE.Group(); scene.add(root); G.enemies.push({ id: i, type: 'trooper', pos: V(x, 0, z), hp: 100, def: {}, s: { kit, look: {}, meshes: [], eye: {}, contacts: {}, root, weapon: new THREE.Group(), chestPos: (v) => v.set(x, 1.2, z) } }); }
  assert(!cold.cleared); cold.act('valve'); let slow = 1; for (let i = 0; i < 60 * 6; i++) { cold.update(dt, new Set(['K1', 'K2'])); slow = Math.min(slow, cold.timeScale); }
  assert(slow < .5); assert(said.includes('黑犬全部凍起來。')); assert(G.enemies.every((e) => e.iced > 0 || e.dead)); assert(G.journeyState.flooded);
  for (let i = 0; i < 60 * 14; i++) cold.update(dt, new Set(['K1', 'K2'])); assert(G.enemies.every((e) => e.dead)); assert(cold.cleared); assert.equal(cold.timeScale, 1);
});

test('躲在鋼門後面：跟上才走、落後或跑到前面就停、停在機槍前面', () => {
  assert(pushStep(-30, V(-33, 0, LANE.z), 1) > -30); assert.equal(pushStep(-30, V(-40, 0, LANE.z), 1), -30); assert.equal(pushStep(-30, V(-20, 0, LANE.z), 1), -30); assert.equal(pushStep(-30, V(-32, 0, LANE.z + 8), 1), -30);
  assert(pushStep(-30, V(-60, 0, 0), 1, true) > -30, '機槍沒人了就自己走完'); assert.equal(pushStep(NEST.x - PUSH.stop - .1, V(NEST.x - 8, 0, LANE.z), 9), NEST.x - PUSH.stop);
  let on = 0; for (let i = 0; i < 230; i++) on += firing(i * .01); assert(on > 150 && on < 190);
});

test('讀檔：每個檢查點接回來，門、總閥、機槍都在對的狀態；換章節會收乾淨', () => {
  let c = trip(2, new Set(['K1'])); assert(!c.G.journeyState.dog); c = trip(2, new Set(['K1', 'K2'])); assert(c.cold.freed); assert(!c.cold.cleared);
  c = trip(2, new Set(['K1', 'K2', 'K3', 'K4'])); assert(c.cold.on); map.journey.reset(1, new Set(), c.G); assert(!c.cold.on);
});

test('黑犬站在側前方，不在準心上；台詞不超過六句', () => {
  const P = V(0, 0, 0); for (const yaw of [0, 1, 2.5, -2]) for (const side of [-1, 1]) { const p = slot(P, yaw, side); assert(offAim(P, yaw, p) > .6); assert(p.length() < 4); }
  const own = ENCOUNTERS.filter((e) => e.ch === 2).flatMap((e) => e.lines || []); assert((LINES.ch2 || []).length + own.length + 4 <= 6);
});
