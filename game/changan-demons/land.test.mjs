import test from 'node:test';
import assert from 'node:assert/strict';
import { readSave } from './regions.js';
import { journey, openingTrip, peace, relocate, arrive, depart } from './journey.js';
import { towns, camps, shrines, garrison, cordon, along, gate, tracks, step, guide, start, dist, walkable, discover, nearby, challenge } from './land.js';
import { chronicle } from './chronicle.js';
import { inkRoad } from './ink-map.js';
import { travelScreen } from './travel-screen.js';
import { Ambush, roadside } from './ambush.js';

test('every gate pair has a walkable course over the actual relief and bridges',()=>{
  for(const town of towns){
    const p=start(journey({city:town.id}));
    assert.equal(nearby(p),town);
    assert.ok(walkable(p.x,p.z));
    for(const goal of towns){
      if(goal===town)continue;
      const here={...p};
      for(let n=0;n<1500&&dist(here,goal)>4;n++){
        const {via}=guide(here,goal);
        const length=dist(here,via);
        step(here,.45*(via.x-here.x)/length,.45*(via.z-here.z)/length);
      }
      assert.ok(dist(here,goal)<=4,town.id+' to '+goal.id);
    }
  }
});

test('every road is open for bypass and has an optional encounter',()=>{
  for(const road of tracks){
    const t=journey({city:road.start.id}),p=along(road,0);
    assert.equal(challenge(t,p),false);
    step(p,road.dx,road.dz);
    assert.ok(dist(p,road.end)<.01);
    discover(t,p);
    assert.equal(t.pending,null);
    assert.equal(t.won[road.i],0);
    assert.equal(t.city,road.end.id);
    assert.ok(relocate(t,road.start.id));
    const q=camps[road.i];
    assert.equal(nearby(q),q);
    assert.ok(challenge(t,q));
    assert.equal(relocate(t,road.start.id),false);
    const loaded=journey(t);
    assert.equal(loaded.pending,road.i);
    arrive(loaded,road.i);
    assert.equal(loaded.city,road.start.id);
    assert.equal(loaded.won[road.i],1);
    assert.ok(dist(start(loaded),q)<.001);
  }
});

test('manual saves retain field position, selected target, mount and discovered shrines',()=>{
  const t=journey({city:'luoyang',pos:{x:5.2,z:0},target:'taiyuan',mounted:true,shrines:[1,1,2,4]});
  assert.equal(relocate(t,'dunhuang'),false);
  const saved=readSave({getItem:()=>JSON.stringify({trip:t})});
  assert.deepEqual(saved.trip,t);
  assert.deepEqual(saved.trip.shrines,[1,2]);
  assert.equal(relocate(saved.trip,'changan'),true);
  assert.equal(dist(start(saved.trip),gate('changan')),0);
  assert.equal(dist(start(journey({pos:{x:999,z:-1}})),gate('changan')),0);
  for(const s of shrines)assert.equal(nearby(s),s);
});

test('a field ambush away from the last station returns to the same encounter and credits the region',()=>{
  const save=readSave(),t=save.trip;
  const world={bounds:[-65,65,-120,190],floor:()=>0,pass:()=>true,visible:()=>true,
    move(p,x,z){p.x+=x;p.z+=z}};
  assert.ok(challenge(t,camps[8]));
  const a=new Ambush(roadside(t),world,save,true);
  for(let k=0;k<8&&a.state==='play';k++){
    for(const e of a.enemies)a._damageEnemy(e,9999,'heavy');
    a.step(.1,{});
  }
  assert.equal(a.state,'won');
  assert.equal(peace(t,'dunhuang'),100);
  assert.equal(a.blessing,200);
  assert.equal(peace(t,'liangzhou'),50);
  assert.equal(t.city,'changan');
  assert.equal(t.field,false);
  assert.equal(dist(start(t),camps[8]),0);
  assert.ok(!t.visited.includes('dunhuang'));
});

test('legacy arrivals still reach their destination and unlock previously travelled stations',()=>{
  const t=journey({city:'changan',won:[1]});
  assert.equal(relocate(t,'luoyang'),true);
  depart(t,0,()=>.99);
  const restored=journey(t);
  arrive(restored,0);
  assert.equal(restored.city,'changan');
  assert.equal(restored.won[0],2);
  assert.equal(journey({field:true,pending:500}).pending,null);
});

test('the training camp is reachable on foot without triggering the Chang’an gate',()=>{
  const p=start(journey());
  step(p,garrison.x-p.x,garrison.z-p.z);
  assert.equal(nearby(p),garrison);
  assert.equal(challenge(journey(),p),false);
});

test('new travellers walk in from the bridge and cannot skip the Chang’an approach',()=>{
  const save=readSave(),t=save.trip=openingTrip(),p=start(t);
  assert.ok(walkable(p.x,p.z));
  assert.equal(nearby(p),undefined);
  assert.equal(relocate(t,'changan'),false);
  assert.equal(journey({...t,target:'luoyang'}).target,'changan');
  assert.match(chronicle(save),/驛路無人/);
  assert.doesNotMatch(chronicle(save),/洛水雙簿/);
  const html=travelScreen(save);
  assert.equal((html.match(/disabled title=/g)||[]).length,7);
  assert.doesNotMatch(html,/data-jump|data-track="luoyang"/);
  step(p,-p.x,-p.z,cordon);
  assert.equal(discover(t,p),gate('changan'));
  assert.equal(journey(t).seal,'capital');
  assert.match(chronicle(save),/第一戰　白日百鬼行/);
  assert.equal(relocate(t,'changan'),true);
  assert.equal(relocate(t,'luoyang'),false);
  for(const town of towns){
    if(town.id==='changan')continue;
    const q=start(t);
    step(q,town.x,town.z,cordon);
    assert.ok(Math.hypot(q.x,q.z)<=cordon);
    assert.notEqual(nearby(q),town);
    assert.equal(discover(t,town),undefined);
  }
  assert.deepEqual(t.visited,['changan']);
  const old=journey({visited:['changan','luoyang']});
  assert.equal(relocate(old,'luoyang'),true);
});

test('atlas previews follow the same roads as walking without changing the tracked city',()=>{
  const save=readSave();
  save.trip=journey({target:'luoyang',pos:along(tracks[0],.32)});
  const p=start(save.trip),goal=gate('dunhuang');
  const {path,remaining}=guide(p,goal,true);
  assert.deepEqual(path,[p,gate('changan'),gate('liangzhou'),goal]);
  const html=travelScreen(save,'dunhuang');
  assert.ok(html.includes(Math.ceil(remaining)+' 步'));
  assert.match(html,/此處 › 長安 › 涼州 › 敦煌/);
  assert.match(html,/追蹤中 · 洛陽/);
  assert.doesNotMatch(html,/data-jump="dunhuang"/);
  assert.equal(save.trip.target,'luoyang');
  assert.match(travelScreen(save),/data-track="luoyang"/);
});

test('all atlas routes end at the requested gate with matching travel distances',()=>{
  for(const from of towns)for(const to of towns){
    const {path,remaining}=guide(from,to,true);
    assert.equal(path[0],from);
    assert.equal(path.at(-1),to);
    const length=path.slice(1).reduce((sum,p,i)=>sum+dist(p,path[i]),0);
    assert.ok(Math.abs(length-remaining)<.001);
  }
});

test('ink roads match the red route in either direction and terminate at the actual gates',()=>{
  for(const {start:a,end:b} of tracks){
    const points=inkRoad(a,b).slice(1).split('L');
    assert.equal(points[0],[400+2*a.x,244+2*a.z].join(','));
    assert.equal(points.at(-1),[400+2*b.x,244+2*b.z].join(','));
    assert.deepEqual(points,inkRoad(b,a).slice(1).split('L').reverse());
    assert.doesNotMatch(inkRoad(a,a),/NaN|Infinity/);
  }
});
