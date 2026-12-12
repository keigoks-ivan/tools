import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Encounter, parse, pointAt, edgeKey } from '../encounter.js';
import { STAGE_DATA } from '../stages.js';
import { Vehicles } from '../vehicles.js';

const route = n => STAGE_DATA[n - 1].route;
function fixture(R, sec = 0) {
  const E = parse(R, 1), p = new Vector3();
  const C = {
    player: { pos: p, ap: 50, apMax: 100, yaw: 0 }, def: { route: R }, stats: {}, events: [], enemies: [],
    parts: {}, rifle: { mag: 40 }, audio: { ui() {} }, lines() {}, note() {}, say() {}, spawn() { return {}; },
    world: { height: () => 0, collide: () => false, support: () => 0, nearBoxes: () => [], blocked: E.blocked },
  };
  const e = new Encounter(C, E, sec);
  e.state = 'move';
  const move = s => {
    const pt = pointAt(E, s);
    p.set(pt.x, 0, pt.z);
    e.update(.05); e.fx(.05);
  };
  const clear = () => {
    e.queue.length = 0;
    e.clear(e.cur); e.fx(.05);
  };
  return { e, C, E, p, move, clear };
}

test('Kobe streets advance at their named anchors and restore existing checkpoints', () => {
  for (const n of [1, 2, 4, 5, 6, 9, 10]) {
    const { e, E, C, move, clear } = fixture(route(n));
    const saved = [];
    for (const c of E.secs) {
      assert(c.advance);
      move(c.s - 42);
      assert.equal(e.state, 'move', n + ' ' + c.advance);
      assert(e.deviceHint.includes(c.advance) && e.wp);
      assert.deepEqual(e.ahead.slice(-2), [E.pts[c.at].x, E.pts[c.at].z]);
      move(c.s);
      assert.equal(e.state, 'fight');
      clear();
      if (!c.last && C.cp?.sec === e.sec) {
        saved.push(C.cp.sec);
        const { e: retry, move: arrive } = fixture(route(n), C.cp.sec);
        arrive(c.s + 5);
        assert.equal(retry.state, 'move');
        assert.equal(retry.cur.advance, e.cur.advance);
        assert(Number.isFinite(C.cp.yaw) && retry.dist > 0);
      }
    }
    assert.equal(e.state, 'done');
    assert.deepEqual(saved, E.cp);
  }
  for (const n of [3, 7]) assert.equal(route(n).advance, undefined);
});

test('fighting past a turn cannot bank the next fight; HUD and reinforcements face the new road', () => {
  const { e, E, p, move, clear } = fixture(route(1));
  move(180);
  assert.equal(e.state, 'fight');
  e.queue.length = 0;
  move(400); move(460);
  assert.equal(e.prog, 180);
  clear();
  const next = e.wp;
  for (let i = 0; i < 50; i++) move(460);
  assert.equal(e.state, 'move');
  assert.deepEqual(e.wp, next);
  assert.equal(e.dist, 80);
  assert(e.wp.z > p.z);
  move(526);
  assert.equal(e.state, 'fight');
  const at = e.place({ kind: 'tank', where: 'side', k: 0 });
  assert(at.x > E.pts[3].x && at.z === E.pts[3].z);
});

test('navigation marks the next bend with the actual remaining distance; reversing does not prepay a sector', () => {
  const { e, E, p, move, clear } = fixture(route(2), 3);
  move(E.secs[3].s); clear();
  const turn = E.pts[5];
  assert.deepEqual([e.wp.x, e.wp.z], [turn.x, turn.z]);
  assert.equal(e.dist, Math.hypot(turn.x - p.x, turn.z - p.z));
  move(turn.s); move(turn.s - 50);
  assert.equal(e.state, 'move');
  assert.equal(e.dist, 50);
  assert.equal(e.ahead.at(-1), E.pts[e.cur.at].z);
});

test('a rush into the final arena can regroup within one street without looping in place', () => {
  const { e, E, move, clear } = fixture(route(2), 9);
  move(e.cur.s); e.queue.length = 0; move(E.len); clear();
  move(E.len);
  assert.equal(e.state, 'move');
  assert(e.dist > 32 && e.dist < 120);
  move(e.gate.s);
  assert.equal(e.state, 'fight'); clear();
  move(E.len);
  assert.equal(e.state, 'fight');
  assert.equal(e.holdLeft, 75);
});

const bay = route(8);
test('the bay has two distinct airborne crossings, with a touch-friendly prompt', () => {
  const { e, C, move, clear } = fixture(bay, 5);
  for (const sec of [5, 6]) {
    assert.equal(e.sec, sec);
    C.player.flying = false;
    move(e.cur.s);
    assert.equal(e.state, 'move');
    assert.match(e.deviceHint, /起飛跨海/);
    C.player.flying = true;
    move(e.cur.s);
    assert.equal(e.state, 'fight');
    clear();
    assert(e.dist > 0);
  }
});

test('the bay keeps heavy units on land before and after the vehicle road snap', () => {
  for (const sec of [3, 4, 7, 11]) {
    const { e, E, C, move } = fixture(bay, sec), side = sec < 5 ? 1 : -1;
    move(e.cur.s);
    assert.equal(E.bars.length, 0);
    for (let j = -5; j <= 5; j++) assert(E.blocked.has(edgeKey(side*2, j, side, j)));
    const vehicles = Object.assign(Object.create(Vehicles.prototype), { C });
    for (const kind of ['heavy', 'tank']) {
      const spot = e.shorePosition({x: 0, z: 300}, kind);
      assert(spot.x * side >= 250 && Number.isFinite(spot.z));
      if (kind === 'tank') for (const at of [spot, e.tankSpot()]) {
        const v = {pos: new Vector3()};
        vehicles.placeTank(v, 0, 1, true, at);
        assert(v.pos.x * side >= 250 && v.ni * side >= 2);
      }
    }
  }
});
