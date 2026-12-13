import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid } from '../kit.js';
import { Pilot } from '../player.js';
import { belowStreet, railLevel } from '../service-levels.mjs';
import { buildNightTrain, railMotion } from '../night-train.mjs';
import { createFootOperation } from '../zero-ops.mjs';
import { ENCOUNTERS } from '../script.js';

const fresh=()=>({train:{x:-102,speed:0,docked:false}});
const route=ENCOUNTERS.find(e=>e.id==='C3');

test('automatic transfer reaches the rescue platform at 20, 30, 60 and 120 Hz and stopping a second time cannot duplicate the rescue',()=>{
  for(const fps of [20,30,60,120]){
    const s=fresh(),events=[];
    for(let i=0;i<fps*23;i++){
      const event=railMotion(s,1/fps);
      if(event)events.push(event);
      if(event==='rescue'){
        assert(Math.abs(s.train.x+18)<1);
        assert.equal(s.train.speed,0);
      }
    }
    assert.deepEqual(events,['rescue','dock']);
    assert.deepEqual(s.train,{x:73,speed:0,docked:true});
  }
});

test('past the pickup, an old save continues east without retracing the route',()=>{
  const s=fresh(),events=[];
  s.train.x=-5;
  for(let i=0;i<300;i++){
    const event=railMotion(s,1/30);
    if(event)events.push(event);
  }
  assert.deepEqual(events,['dock']);
  assert.equal(!!s.trainRescue,false);
});

test('street collision remains continuous across the tunnel except for the two public stairways',()=>{
  const solid=new Solid(),scene=new THREE.Scene();
  solid.lowerLevels=[railLevel];
  buildNightTrain(scene,{lights:[]},solid,{});
  for(const x of [-111,-90,-80,-12,10,62,78]){
    assert.equal(solid.floorAt(x,-59,.5),0);
    assert.equal(solid.ceilAt(x,-101,-5,.2),-.32);
  }
  for(const [x,z]of [[-57,-62],[-48.4,-75]]){
    assert.equal(solid.floorAt(x,z,.4),-2.8);
    assert(solid.ceilAt(x,z,-2,.2)>5);
  }
  assert(belowStreet(-18,-5.6,-101));
  assert(!belowStreet(-18,-7,-101));
});

test('hands-free transfer, reload at the rescue stop and exit on foot through the actual C3 operation',()=>{
  const solid=new Solid(),scene=new THREE.Scene(),player=new Pilot(solid);
  const train=buildNightTrain(scene,{lights:[]},solid,{});
  const input={touch:{on:true},keys:new Set()},say=()=>{};
  let cp;
  const G={player,journeyState:{railSupply:true},map:{journey:{train,act:train.act}},
    saveJourney(){cp=structuredClone(G.journeyState);},audio:{door:say},hud:{say},routeObj:()=>({}),shake:say};
  const step=route.operation.steps(G).findIndex(s=>s.auto);
  train.act('railBoard',G);
  G.journeyState.trail={id:'C3',next:step};
  let op=createFootOperation(route,G,input);
  for(let i=0;i<360&&!cp;i++){
    op.update(1/30);
  }
  assert.equal(G.hud.prompt,null);
  assert(player.frozen&&cp.trainRescue);
  assert.equal(cp.trail.next,step);
  player.reset(player.pos.clone(),player.yaw);
  G.journeyState=cp;train.reset(G,1,new Set());
  op=createFootOperation(route,G,input);
  G.railInput={my:0,lookX:0,lookY:0};
  for(let i=0;i<360&&op.task.index===step;i++)op.update(1/30);
  assert.equal(op.task.index,step+1);
  assert(!player.frozen);
  assert.deepEqual(player.pos.toArray(),[73,-5.6,-101]);
  assert.equal(cp.trail.next,step+1);
  assert(cp.trainRescue);
});
