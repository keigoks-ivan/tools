import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ENCOUNTERS } from '../script.js';
import { createOverwatch, SQUAD, LANES } from '../overwatch.mjs';
import { ROOFS, createRooftops } from '../rooftops.mjs';

const E = (id) => ENCOUNTERS.find((e) => e.id === id), foe = (o) => ({ dead: false, s: {}, state: 'idle', pos: new THREE.Vector3(), def: {}, alert() { this.state = 'combat'; }, ...o });
const world = () => ({ enemies: [], roofs: { on: { id: 'gate' } }, hud: { note() {} }, brawl: { hold() {} }, vm: { suppress(k) { this.quiet = k; } }, audio: { radio() {} } });

test('狙擊在拿到無人機之前：哨兵、對狙、突擊隊，清完才開放無人機', () => {
  const ids = ENCOUNTERS.filter((e) => e.ch === 2).map((e) => e.id); assert.deepEqual(ids.slice(0, 5), ['S0', 'S1', 'S2', 'D0', 'D']);
  assert.equal(E('S1').after, 'S0'); assert.equal(E('S2').after, 'S1'); assert.equal(E('D').after, 'D0');
  assert(E('S1').enemies.every((e) => e.type === 'sniper' && e.perch && e.from)); assert(E('S2').enemies.filter((e) => e.squad).length > SQUAD.need);
  const up = E('S0').operation.steps({})[0]; assert(!up.auto({ roofs: { on: null } })); assert(up.auto({ roofs: { on: { id: 'gate' } } }));
});
test('沒被發現時槍聲不驚動人；打在旁邊半秒後全面開戰，離開關卡會還原', () => {
  const G = world(), O = createOverwatch(), a = foe({ id: 1, pos: new THREE.Vector3(2, 0, 0) }), b = foe({ id: 2, pos: new THREE.Vector3(30, 0, 0) }); G.enemies = [a, b];
  O.reset(G, 2, new Set()); assert(G.hushed && G.loud === 0 && G.vm.quiet && G.dark.sight(a, 1, 60) === 0);
  G.roofs.on = null; assert.equal(G.dark.sight(a, 1, 60), 12); G.roofs.on = { id: 'gate' };
  O.near(new THREE.Vector3(), G); assert.equal(a.state, 'combat'); assert.equal(b.state, 'idle');
  O.update(.3, G, 2, new Set()); assert(G.hushed); O.update(.3, G, 2, new Set()); assert(!G.hushed && O.loud && G.loud === undefined && !G.dark);
  O.reset(G, 2, new Set()); O.hide(G); assert(!G.hushed && !G.vm.quiet); O.reset(G, 2, new Set(['S0'])); assert(!G.hushed); O.reset(G, 3, new Set()); assert(!G.hushed);
});
test('突擊隊一段一段往前，倒下七個就算守住', () => {
  const G = world(), O = createOverwatch(), done = new Set(['S0', 'S1']); O.reset(G, 2, done);
  const e = foe({ id: 0, def: { squad: true }, state: 'combat', phase: 'move', pos: new THREE.Vector3(20, 0, -42) }); G.enemies = [e]; const xs = [];
  for (let i = 0; i < 400; i++) { O.update(.1, G, 2, done); if (xs.at(-1) !== e.cover.x) xs.push(e.cover.x); const d = e.cover.clone().sub(e.pos); if (d.length() > .4) e.pos.addScaledVector(d.normalize(), .4); }
  assert.deepEqual(xs, LANES[0].map((p) => p[0]));
  G.enemies = Array.from({ length: SQUAD.need }, (_, i) => foe({ id: 10 + i, dead: i > 0, def: { squad: true } })); O.update(.1, G, 2, done); assert(!O.squadDown()); G.enemies[0].dead = true; O.update(.1, G, 2, done); assert(O.squadDown());
});
test('對面的敵方屋頂沒有爬梯；屋頂上長槍一發一個', () => {
  const r = ROOFS.zero.find((q) => q.id === 'street'); assert(r.foe); assert(!r.ch.includes(3));
  const roofs = createRooftops(null, null, {}, { campaign: 'demo' }), t = { s: {} }; assert.equal(roofs.shot(t, 125, 'rifle'), 125);
});
