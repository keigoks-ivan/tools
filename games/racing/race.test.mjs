import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from './track.mjs';
import { VEHICLES } from './vehicles.mjs';
import { stepDriving } from './physics.mjs';
import { createRace, stepRace, standings } from './race.mjs';

const car = VEHICLES.porsche911gt3rs;

test('grid slots exclude the selected vehicle and hold until the lights turn green', () => {
  for (const chosen of Object.values(VEHICLES)) {
    const state = {}, race = createRace(TRACKS.taipei,state,chosen,'normal');
    const grid = standings(race);
    assert.equal(new Set(grid.map(entry => entry.id)).size,5);
    assert.equal(grid[4],race.player);
    for (let i = 0; i < 359; i++) stepRace(race,state,1/120);
    assert.equal(race.time,0);
    assert.ok(grid.every(driver => !driver.speed));
    assert.equal(state.lap,1);
    assert.equal(state._lastS,state.s);
  }
});

for (const track of Object.values(TRACKS)) test(track.id + ' rivals can lap a stationary player twice on damp roads', () => {
  const state = {}, race = createRace(track,state,VEHICLES.ferrari458,'normal',2,.85);
  let brakes = false;
  for (let i=0; i<60*290 && race.rivals.some(d => d.finish === null); i++) {
    stepRace(race,state,1/60);
    if (i%30) continue;
    for (const driver of race.rivals) {
      assert.ok(Number.isFinite(driver.x+driver.y+driver.z+driver.heading+driver.roadSlope));
      assert.ok(Math.abs(driver.offset) < track.width*.5 - 1);
      brakes ||= driver.brake > .4;
    }
  }
  assert.ok(brakes);
  assert.ok(race.rivals.every(d => d.finish > 0 && d.distance >= track.length*2));
  assert.equal(race.player.finish,null);
  assert.equal(standings(race).at(-1),race.player);
  assert.notEqual(standings(race)[0],race.rivals[0]);
});

test('difficulty and road grip affect time to finish', () => {
  function run(level,grip) {
    const state = {}, race = createRace(TRACKS.costa,state,car,level,1,grip);
    for (let i=0;i<60*170 && !standings(race)[0].finish;i++) stepRace(race,state,1/60);
    return standings(race)[0].finish;
  }
  const normal = run('normal',1);
  assert.ok(run('easy',1) > normal && normal > run('hard',1));
  assert.ok(run('normal',.72) > normal);
});

test('a physical two-lap drive must pass the grid and both complete circuits', () => {
  const state = {}, track = TRACKS.costa, race = createRace(track,state,car,'normal',2,.92);
  let crossed = 0;
  for (let i=0;i<120*255 && !race.player.finish;i++) {
    const target = track.sample(state.s + 6 + state.speed * .58);
    const a = Math.atan2(target.x-state.x, target.z-state.z) - state.heading;
    const steer = Math.atan2(Math.sin(a),Math.cos(a)) * 1.5;
    const throttle = state.speed < 16 ? 1 : 0;
    const input = {steer, throttle, brake: state.speed > 17 ? .2 : 0};
    const s = state.s;
    if (race.countdown<=0) stepDriving(state,input,1/120,track,car);
    stepRace(race,state,1/120);
    if (s-state.s > track.length/2) {
      crossed++;
      assert.equal(state.lap,crossed);
      if (crossed<3) assert.equal(race.player.finish,null);
    }
  }
  assert.equal(crossed,3);
  assert.ok(race.player.finish > 0);
  const time = race.time;
  stepRace(race,state,1/120);
  assert.equal(race.time,time);
});

test('a quicker player can overtake the field and finish before the rivals', () => {
  const track = TRACKS.costa, state = {}, race = createRace(track,state,car,'easy',1,.92);
  for (let i=0; i<120*120 && !race.player.finish; i++) {
    const target = track.sample(state.s + 6 + state.speed * .58);
    const a = Math.atan2(target.x-state.x,target.z-state.z) - state.heading;
    const steer = Math.atan2(Math.sin(a),Math.cos(a)) * 1.55;
    const limit = Math.min(46, race.speeds[Math.floor(state.s/track.spacing)]*.88);
    const input = {steer, throttle:state.speed<limit ? 1:0, brake:state.speed>limit+.5 ? .95:0};
    if (race.countdown<=0) stepDriving(state,input,1/120,track,car);
    stepRace(race,state,1/120);
  }
  assert.ok(race.player.finish>0);
  assert.equal(standings(race)[0],race.player);
  assert.ok(race.rivals.every(r => r.finish===null));
});

test('a backwards crossing cannot win, and finished cars keep their positions', () => {
  const state={}, track=TRACKS.taipei, race=createRace(track,state,car,'normal');
  race.countdown=0;
  for (const s of [2,track.length-1,2]) { state.s=s; stepRace(race,state,1/120); }
  assert.ok(race.player.distance < 3);
  assert.equal(race.player.finish,null);
  race.rivals[2].finish=80; race.rivals[0].finish=82;
  race.rivals[1].distance=track.length+200;
  assert.deepEqual(standings(race).slice(0,2),[race.rivals[2],race.rivals[0]]);
});

test('contact across the line separates cars without cancelling a lap', () => {
  const state = {}, track = TRACKS.costa, race = createRace(track,state,car,'normal',3);
  race.countdown=0; race.time=88;
  const rival = race.rivals[0]; rival.distance=track.length+race.player.distance-2;
  rival.speed=17;
  stepRace(race,state,1/120);
  assert.ok(race.contact>0);
  assert.ok(rival.distance > track.length-40);
  assert.ok(rival.speed < 1);
});
