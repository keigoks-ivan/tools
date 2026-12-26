import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Encounter, parse, pointAt, edgeKey } from '../encounter.js';
import { STAGE_DATA } from '../stages.js';
import { Vehicles } from '../vehicles.js';
import { AVENUE } from '../avenue.mjs';
import { WANGAN } from '../wangan.mjs';
import { BAYSIDE } from '../bayside.mjs';
import { inRiver } from '../battlefields.js';

const route = n => STAGE_DATA[n - 1].route;
function fixture(R, sec = 0) {
  const E = parse(R, 1), p = new Vector3();
  const C = {
    player: { pos: p, ap: 50, apMax: 100, yaw: 0 }, def: { route: R }, stats: {}, events: [], enemies: [],
    parts: {}, rifle: { mag: 40 }, audio: { ui() {} }, lines() {}, note() {}, say() {}, spawn() {
      return { id:1, apMax:100, stagT:0, pos:new Vector3(),vel:new Vector3(),m:{animate(){}},chest(out){return out.copy(this.pos);} };
    },
    world: { height: () => 0, collide: () => false, support: () => 0, nearBoxes: () => [], raycast:()=>1, blocked: E.blocked },
  };
  const e = new Encounter(C, E, sec);
  e.state = 'move';
  const move = s => {
    const pt = pointAt(E, s);
    p.set(pt.x, C.player.flying ? e.cur.altitude || 42 : 0, pt.z);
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
      C.player.flying=!!c.flight;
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
  assert.equal(e.holdLeft, null);
  assert.equal(e.cur.posts.length, 3);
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
    for (let j = -5; j <= 5; j++) assert(E.blocked.has(edgeKey(side*4, j, side*3, j)));
    const vehicles = Object.assign(Object.create(Vehicles.prototype), { C });
    for (const kind of ['heavy', 'tank']) {
      const spot = e.shorePosition({x: 0, z: 300}, kind);
      assert(spot.x * side >= 450 && Number.isFinite(spot.z));
      if (kind === 'tank') for (const at of [spot, e.tankSpot()]) {
        const v = {pos: new Vector3()};
        vehicles.placeTank(v, 0, 1, true, at);
        assert(v.pos.x * side >= 450 && v.ni * side >= 4);
      }
    }
  }
});

test('the first sortie keeps moving east through a street longer than three kilometres', () => {
  const E = parse(route(1), 1), first = E.pts[0], last = E.pts.at(-1);
  for (const R of [E, E.fork.alt]) for (let i = 1; i < R.pts.length; i++) assert(R.pts[i].x >= R.pts[i - 1].x, 'never doubles back');
  assert(E.len > 3000 && E.len < 4000);
  assert(Math.hypot(last.x - first.x, last.z - first.z) / E.len > .8);
  for (const p of E.pts) {
    assert(p.x > AVENUE.bounds.x0 && p.x < AVENUE.bounds.x1 && p.z > AVENUE.bounds.z0 && p.z < AVENUE.bounds.z1);
    if (p !== first) assert(p.x / 120 >= AVENUE.roads.i0 && p.x / 120 <= AVENUE.roads.i1 && Math.abs(p.z) <= 120);
  }
});

test('the expressway sortie runs west for more than three kilometres and ends in the open plaza', () => {
  const R = route(2), E = parse(R, 2), first = E.pts[0], last = E.pts.at(-1);
  for (let i = 1; i < E.pts.length; i++) assert(E.pts[i].x <= E.pts[i - 1].x, 'never doubles back');
  assert(E.len > 3000 && E.len < 4000 && Math.hypot(last.x - first.x, last.z - first.z) / E.len > .85);
  assert.deepEqual([last.x, last.z], [WANGAN.plaza.x, WANGAN.plaza.z]);
  for (const p of E.pts) assert(p.x > WANGAN.bounds.x0 && p.x < WANGAN.bounds.x1 && Math.abs(p.z) <= 120);
  for (const c of R.secs) for (const q of c.posts || []) assert(Math.hypot(q.x - last.x, q.z - last.z) < R.arena);
});

test('the bay sortie crosses the harbour once, heading west from the shopping streets to the command post', () => {
  const R = route(8), E = parse(R, 8), first = E.pts[0], last = E.pts.at(-1);
  for (let i = 1; i < E.pts.length; i++) assert(E.pts[i].x <= E.pts[i - 1].x, 'never doubles back');
  assert(R.seal && E.len > 3300 && E.len < 4000 && (first.x - last.x) / E.len > .85);
  for (const p of E.pts) assert(p.x > BAYSIDE.bounds.x0 && p.x < BAYSIDE.bounds.x1 && p.z > BAYSIDE.bounds.z0 && p.z < BAYSIDE.bounds.z1);
});

test('a cleared street closes only behind a pilot who has moved on and looked away', () => {
  const { e, C, p } = fixture(route(1), 6);
  const box = { top: -1e4, on: 5 }, seal = { sec: 5, s: 1500, x: -540, z: 0, k: 7, boxes: [box], group: { visible: false } };
  e.R = { seals: [seal] }; C.world.blocked = new Set(); C.fx = { dust() {}, explosion() {} }; C.audio.explosion = () => {};
  const at = (x, yaw, travel) => { p.set(x, 0, 0); C.player.yaw = yaw; e.travel = travel; e.sealBehind(); };
  at(-500, Math.PI / 2, 1540); assert(!seal.on, 'still beside it');
  at(-400, -Math.PI / 2, 1640); assert(!seal.on, 'looking back at it');
  e.operation = { tail: 1480 }; at(-400, Math.PI / 2, 1640); assert(!seal.on, 'the convoy has not passed');
  e.operation.tail = 1560; at(-400, Math.PI / 2, 1640);
  assert(seal.on && seal.group.visible && box.top === 5 && C.world.blocked.has(7));
});

test('the two rescue streets are open and the repair choice survives retry',()=>{
  for (const which of [0,1]) {
    const {E,e,C,p,clear}=fixture(route(1),2);
    const {alt,gates}=E.fork;
    const goal=gates[which];
    for(const path of [E,alt])for(const k of path.edges) assert(!E.blocked.has(k));
    p.set(goal.x,0,goal.z);
    e.update(.05);
    assert.equal(e.state,'fight');
    assert.equal(e.forkChoice,which);
    assert.equal(e.cur.advance,goal.name);
    assert.equal(e.cur.waves[0][0].kind,which?'heli':'grunt');
    clear();
    assert.equal(C.player.ap,which?78:68);
    p.set(-1200,0,0);
    e.update(.05);e.update(.05);
    assert.equal(C.cp.forkChoice,which);
    const retry=new Encounter(C,E,C.cp.sec);
    assert.equal(retry.forkChoice,which);
    assert.equal(retry.E,which?alt:E);
    assert.equal(retry.cur.at,5);
  }
});

test('expressway leader crosses the exit once and calls reinforcements only if it gets there',()=>{
  for(const early of [true,false]){
    const {e,move}=fixture(route(2),2);
    e.stock();
    const leader=e.bossE;
    const before=leader.pos.x;
    e.update(.1);
    assert.equal(leader.pos.x,before);
    move(e.cur.s);
    e.fightT=6;e.update(.01);
    assert(leader.pos.x<before-100);
    const waves=[];
    e.reinforce=list=>waves.push(list.map(q=>q.kind));
    if(early)leader.dead=true;
    e.fightT=12.1;
    e.update(.02);e.update(.02);
    assert.deepEqual(waves,early?[]:[['heli','heli','grunt']]);
    if(!early) assert.equal(leader.pos.x,362);
  }
});

test('through sectors dispatch on approach and surviving troops can chase into the next area',()=>{
  const {e,C,move}=fixture(route(1),3);
  C.enemies.push({dead:false});
  move(e.cur.s-85);assert(e.queue.length>0);
  const count=e.queue.length;
  move(e.cur.s-65);assert.equal(e.queue.length,count);
  move(e.cur.s);e.update(.05);
  assert.equal(e.sec,4);assert.equal(C.enemies.length,1);
  assert.equal(e.queue.length,0);
});

test('the skyline must actually be flown over, and going past at street level does not count',()=>{
  for(const sec of [6,7,8]){
    const {e,C,p,E}=fixture(route(10),sec);
    const point=E.pts[e.cur.at],y=e.cur.altitude;
    p.set(point.x,0,point.z);e.update(.05);e.fx(.05);
    assert.equal(e.state,'move');assert.match(e.deviceHint,/起飛/);
    C.player.flying=true;
    p.y=y-1;e.update(.05);assert.equal(e.state,'move');
    p.y=y+4;e.update(.05);assert.equal(e.state,'fight');
  }
});

test('dispatch crosses the sector boundary if the leader falls after sending orders',()=>{
  const {e,move}=fixture(route(2),2);
  e.stock();move(e.cur.s);
  e.fightT=12.1;e.update(.01);
  assert.equal(e.queue.filter(q=>q.dispatched).length,3);
  e.bossE.dead=true;e.update(.05);
  assert.equal(e.sec,3);
  assert.deepEqual(e.queue.map(q=>q.kind),['heli','heli','grunt']);
  assert(e.queue.every(q=>q.dispatched));
});

test('運河上的三座橋都走得過去，辦公街口對戰車封死',()=>{
  const E=parse(route(10),10);
  for(let j=-1;j<=1;j++){
    assert(E.blocked.has(edgeKey(1,j,2,j)));
    assert(!E.blocked.has(edgeKey(6,j,7,j)));
    assert(!inRiver(780,j*120)&&!inRiver(780,j*120+15));
    assert(inRiver(780,j*120+30));
  }
  // 整條路線（含運河大道）都踩在陸地或橋面上
  for(let s=0;s<E.len;s+=4){const p=pointAt(E,s);assert(!inRiver(p.x,p.z),s);}
});
