// 屋頂狙擊點：爬得上去、滑得下來、走不出邊緣、手抓在橫桿上、按鍵不搶別人的
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ROOFS, ride, spots, hold, onRoof, grips, createRooftops, STEP, PARAPET, DECK, EDGE } from '../rooftops.mjs';
import { Solid } from '../kit.js';

const all = Object.values(ROOFS).flat(), V = (x, y, z) => new THREE.Vector3(x, y, z);
test('每一處：從地面爬到屋頂裡面、滑回原地，途中高度不跳', () => {
  for (const r of all) for (const up of [true, false]) {
    const { foot, top } = spots(r), end = ride(r, up, 99); assert.ok(end.done);
    assert.ok(end.p.distanceTo(up ? top : foot) < (up ? .01 : .2), r.id);
    let y = null; for (let t = 0; t <= end.all; t += 1 / 60) { const p = ride(r, up, t).p; if (y !== null) assert.ok(Math.abs(p.y - y) < .4, `${r.id} ${t}`); y = p.y; }
    assert.ok(end.all < 4, '爬太久');
    assert.ok(onRoof(r, top) && !onRoof(r, foot), r.id);
  }
});
test('走到哪個方向都留在屋頂上', () => {
  for (const r of all) for (const [x, z] of [[-1e3, 0], [1e3, 0], [0, -1e3], [0, 1e3]]) { const p = V(x, r.h, z); assert.ok(hold(r, p)); assert.ok(p.x > r.area[0] && p.x < r.area[1] && p.z > r.area[2] && p.z < r.area[3]); assert.equal(hold(r, p), false); }
});
test('平台在屋頂範圍裡、不壓到爬梯落腳處，每一階都踩得上去', () => {
  assert.ok(STEP >= PARAPET && STEP / 3 < .45);
  for (const r of all) for (const [x, z, ax] of r.nest || []) {
    const lo = ax === 'x' ? r.area[0] : r.area[2], hi = ax === 'x' ? r.area[1] : r.area[3], u = ax === 'x' ? x : z, t = spots(r).top;
    assert.ok(u - DECK > lo + EDGE - .05 && u + DECK < hi - EDGE + .05, r.id); assert.ok(Math.abs((ax === 'x' ? t.x : t.z) - u) > DECK + .3, r.id + ' 爬梯被平台擋住');
  }
});
test('往上爬時手抓在橫桿高度、右手在右邊，兩手不會同時放開', () => {
  for (const r of all) { const [ox, oz] = r.out, yaw = Math.atan2(-ox, -oz); for (let y = .2; y < r.h - 1; y += .07) {
    const g = grips(r, true, y, y + 1.62, yaw, 0); assert.ok(g[0].x > .1 && g[1].x < -.1);
    const off = g.map((q) => { const w = (q.y + y + 1.62 - .4) / .3; return Math.abs(w - Math.round(w)); }); assert.ok(Math.min(...off) < .01, `${r.id} ${y}`); assert.ok(g.every((q) => q.z < -.3 && q.y < .75 && q.y > -.6));
  } }
});
test('按 E 上去、再按 E 下來；換章收掉；別的提示優先', () => {
  const mats = new Proxy({}, { get: (_, k) => k === 'then' ? undefined : (mats0[k] ||= new THREE.MeshStandardMaterial()), ownKeys: () => NAMES, getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }), mats0 = {}, NAMES = ['metal', 'concrete', 'landmarkPaint', 'canvas', 'floor', 'void', 'lamp', 'hazard'];
  const scene = new THREE.Scene(), solid = new Solid(), R = createRooftops(scene, solid, mats, {}), r = ROOFS.zero.find((q) => q.id === 'yard'), P = { pos: spots(r).foot, vel: V(0, 0, 0), yaw: 0, pitch: 0, eyeH: 1.62, grounded: true, dead: false }, G = { player: P, hud: { prompt: null, note() {} }, vm: { cur: 'rifle' } };
  const run = (n, press) => { for (let i = 0; i < n; i++) { G.hud.prompt = null; R.update(1 / 60, G, 4, press && !i); } };
  G.hud.prompt = '別的'; R.update(1 / 60, G, 4, true); assert.equal(R.moving, false);
  run(1, false); assert.match(G.hud.prompt, /爬上屋頂/); assert.equal(R.pins.length, 1);
  run(1, true); assert.ok(R.moving && P.frozen && P.vault.ladder); run(260); assert.equal(R.on, r); assert.equal(P.pos.y, r.h); assert.equal(P.frozen, false); assert.equal(P.vault, null); assert.equal(R.pins.length, 0);
  assert.match(G.hud.prompt, /滑下去/); run(1, true); run(200); assert.equal(R.on, null); assert.ok(P.pos.y < .01);
  const live = solid.list.filter((b) => b.roof && !b.dead).length; assert.ok(live > 10); R.update(1 / 60, G, 1, false); assert.equal(solid.list.filter((b) => b.roof && !b.dead).length, 0); assert.equal(R.live.length, 0);
});
test('梯子爬到一半死掉或重來：玩家不會卡住', () => {
  const r = ROOFS.lastline[0], R = createRooftops(new THREE.Scene(), new Solid(), {}, { campaign: 'lastline' }), P = { pos: spots(r).foot, vel: V(0, 0, 0), yaw: 0, pitch: 0, eyeH: 1.62, grounded: true }, G = { player: P, hud: { prompt: null } };
  R.update(1 / 60, G, 1, true); assert.ok(R.moving); P.dead = true; R.update(1 / 60, G, 1, false); assert.equal(R.moving, false); assert.equal(P.frozen, false); assert.equal(P.vault, null);
});
