import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Reserve, Calm, SQUAD, reserveCount } from '../zero/muster.mjs';
import POSTS from '../zero/muster-posts.mjs';
import { Patrols } from '../zero/patrol.js';
import { ENCOUNTERS as ZERO } from '../zero/script.js';
import { ENCOUNTERS as LAST, lastLineEncounters } from '../lastline/script.js';
const START = { zero: { 1: [-107.6, -89.7], 2: [-52, -42], 3: [-10, -30], 4: [-33, 27], 5: [28, 14] }, lastline: { 1: [-180, -232], 2: [-105, -100], 3: [0, 5] } };

test('多出來的駐軍都離該章起點夠遠，彼此不重疊，兩條續集開場也有', () => {
  for (const [k, list] of [['zero', ZERO], ['lastline', LAST]]) {
    let n = 0;
    for (const [id, add] of Object.entries(POSTS[k])) {
      const E = list.find(e => e.id === id), [sx, sz] = START[k][E.ch]; n += add.length;
      assert(E.enemies.length >= add.length + 2, id);
      for (const [type, x, z, yaw, , patrol] of add) {
        assert(['trooper', 'shield', 'officer'].includes(type)); assert(Number.isFinite(yaw));
        for (const [a, b] of [[x, z], ...(patrol || [])]) assert(Math.hypot(a - sx, b - sz) > 29, `${id} 太靠近起點`);
        assert.equal(E.enemies.filter(d => Math.hypot(d.x - x, d.z - z) < 1.5 && Math.abs((d.y || 0) - (E.enemies.find(q => q.x === x && q.z === z).y || 0)) < 2).length, 1, id);
      }
    }
    assert(n >= (k === 'zero' ? 30 : 45), k);   // 前傳第五章的敵人都在拖車上，由 hauler-plan 擺
  }
  for (const relay of ['intact', 'damaged']) assert.equal(lastLineEncounters(relay).find(e => e.id === 'D').enemies.length, LAST.find(e => e.id === 'D').enemies.length);
});

test('選關時前面章節的守軍不會站在新起點旁，自然走到下一章則保留', () => {
  const G = { enemies: [], nextId: 1, solid: { floorAt: () => 0, pushOut: () => false } }, op = { bypass: true };
  const P = new Patrols(G, [{ id: 'old', ch: 1, operation: op, enemies: [{ x: 0, z: 0 }] }, { id: 'now', ch: 2, operation: op, enemies: [{ x: 9, z: 0 }] }, { id: 'FREE', enemies: [{ x: 50, z: 0 }] }], () => null);
  P.reset(new Set(['old']), [], 2); assert.deepEqual(P.records.map(r => r.dead), [true, false, false]);
  const saved = JSON.parse(JSON.stringify(P.snapshot())); P.reset(new Set(['old']), saved); assert.deepEqual(P.records.map(r => r.dead), [true, false, false]);
  P.reset(new Set(['old'])); assert.equal(P.records[0].dead, false);
});

test('後備隊只在交火且人變少時一隊一隊來，總數固定', () => {
  const E = { id: 'X', ch: 2, enemies: [{ type: 'trooper', x: 30, z: 0 }, { type: 'trooper', x: 40, z: 5, y: 6 }, { type: 'drone', x: 5, z: 0 }] }, R = new Reserve(E), at = { x: 0, z: 0 };
  const guard = { dead: false, state: 'patrol' }, foes = [guard];
  assert.equal(R.total, 9);
  for (let t = 0; t < 60; t++) assert.equal(R.tick(t, foes, 0, at), null);   // 沒被發現就不來
  guard.state = 'combat'; const got = [];
  for (let t = 60; t < 160; t++) { const s = R.tick(t, foes, 0, at); if (s) got.push([t, s]); }
  assert.deepEqual(got.map(g => g[1].length), [3, 3, 3]); assert(got[0][0] >= 65);
  for (let i = 1; i < got.length; i++) assert(got[i][0] - got[i - 1][0] >= SQUAD.gap);
  for (const d of got.flatMap(g => g[1])) { assert.notEqual(d.type, 'heavy'); assert(E.enemies.some(p => p.type !== 'drone' && p.x === d.x && p.z === d.z)); }
  assert.equal(R.left, 0);
  const busy = new Reserve(E), many = Array.from({ length: 5 }, () => ({ dead: false, state: 'combat' }));
  for (let t = 0; t < 60; t++) assert.equal(busy.tick(t, many, 0, at), null);
  for (const e of many) e.dead = true; assert(busy.tick(61, many, 0, at)); assert.equal(busy.tick(80, many, 0, at), null);   // 全倒後不會無止盡補人
});

test('開場、潛入與護送不派大隊', () => {
  assert.equal(reserveCount(ZERO.find(e => e.id === 'A')), 0); assert.equal(reserveCount(ZERO.find(e => e.id === 'B')), 0); assert.equal(reserveCount(LAST[0]), 0);
  for (const E of [...ZERO, ...LAST]) if (E.stealth || E.operation?.kind === 'escort') assert(reserveCount(E) <= 3, E.id);
});

test('剛進關遠處敵人先不發現玩家，走開、開火、放無人機或時間到就結束', () => {
  const base = () => ({ t: 0, lastShot: -99, grenades: [], scout: { flying: false }, player: { pos: new THREE.Vector3() } });
  for (const act of [G => { G.t = 26; }, G => { G.player.pos.x = 10; }, G => { G.lastShot = 1; }, G => { G.scout.flying = true; }]) {
    const G = base(), C = new Calm(G.player.pos, 0); C.update(G); assert(C.on); act(G); C.update(G); assert(!C.on);
  }
});
