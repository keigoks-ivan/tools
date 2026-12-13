import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three.module.js';
import { createActor } from './actor.js';
import { climbTarget, edge, eyeCeiling, pathClear, roofBelow, slide, traveller } from './traversal.js';

const shop={kind:'shop',x:0,z:0,hx:4.52,hz:3.9,eaveX:4.98,eaveZ:4.95,
  roof:(_,z)=>3.52+2.02*(1-Math.abs(z)/4.95)**1.38};
const world={blocks:[shop],cover:[shop]};
const dt=1/60;

test('the overhang allows walking underneath, the front wall blocks entry',()=>{
  assert.equal(roofBelow(world,0,4.6,2),0);
  assert.ok(roofBelow(world,0,4.6,6)>3.5);
  const p={x:0,y:.03,z:4.34};
  slide(world,p,.1,-.2);
  assert.deepEqual(p,{x:.1,y:.03,z:4.34});
  assert.equal(climbTarget(world,p,0,1),null);
});

test('climb from below an eave, walk over the ridge, then land on the street',()=>{
  const p={x:0,y:.03,z:4.34},feet=traveller(world,p);
  feet.jump(0,-1);
  assert.ok(feet.climbing);
  for(let i=0;i<145&&feet.climbing;i++){
    feet.advance(dt,0,0);
    if(p.y>1.8&&p.y<3.5)assert.ok(p.z>shop.eaveZ);
  }
  assert.ok(!feet.climbing&&feet.grounded);
  assert.ok(Math.abs(p.y-shop.roof(p.x,p.z)-.03)<.0001);
  let high=p.y;
  for(let i=0;i<100;i++){
    feet.advance(dt,0,-.07);
    high=Math.max(high,p.y);
    assert.ok(feet.grounded);
  }
  assert.ok(high>5.5);
  for(let i=0;i<35;i++)feet.advance(dt,0,-.07);
  assert.ok(!feet.grounded);
  for(let i=0;i<60;i++)feet.advance(dt,0,-.07);
  assert.equal(p.y,.03);
  assert.ok(feet.grounded);
});

test('jumping does not allow a second jump in midair, reset cancels a climb',()=>{
  const p={x:0,y:.03,z:10},feet=traveller(world,p);
  feet.jump(0,-1);
  for(let i=0;i<50;i++){feet.advance(dt,0,0);if(i===17)feet.jump(0,-1);}
  assert.ok(feet.grounded);
  p.z=6.2;feet.jump(0,-1);
  assert.ok(feet.climbing);
  feet.reset();
  assert.ok(feet.grounded&&!feet.climbing);
});

test('gate openings are traversable but the piers and the world edge are solid',()=>{
  const gate={x:0,z:-52,hx:8,hz:3.5,passage:'x',height:6};
  const w={blocks:[gate],cover:[]};
  for(const x of [0,4]) {
    const p={x,y:.03,z:-48};
    assert.equal(pathClear(w,p,{...p,z:-55}),x===0);
    for(let i=0;i<120;i++)slide(w,p,0,-.1);
    if(x===0)assert.equal(p.z,-edge);
    else assert.ok(p.z>-49);
  }
});

test('standing and running jumps wind up, fly and land once at different frame rates',()=>{
  for(const speed of [0,5.4])for(const rate of [30,60,120]){
    const p={x:0,y:.03,z:0},feet=traveller({blocks:[],cover:[]},p);
    feet.jump(0,1,speed);
    let height=0,load=0;
    const events=[];
    for(let i=0;i<rate;i++){
      const step=feet.advance(1/rate,0,speed/rate);
      if(step.stage==='load'){
        load++;
        assert.equal(p.y,.03);
      }
      if(step.event)events.push(step.event);
      height=Math.max(height,p.y);
      if(step.event==='land'){
        assert.equal(step.landing,0);
        assert.equal(p.y,.03);
        assert.ok(feet.grounded);
        feet.jump(0,1,speed);
        assert.ok(!feet.grounded);
        break;
      }
    }
    assert.deepEqual(events,['takeoff','land']);
    assert.ok(load>0);
    assert.ok(Math.abs(height-(speed ? .777:.641))<.004);
  }
});

const yard={kind:'wall',x:31,z:-22.6,hx:6,hz:.26,eaveX:6,eaveZ:.43,
  roof:(_,z)=>2.25-.49*Math.abs(z+22.6)};
const market={...shop,x:-24.5,z:-13.8,frontX:0,frontZ:1,variant:4,
  roof:(x,z)=>shop.roof(x,z+13.8)};
const stall={kind:'stall',x:-24.4,z:-8.87,hx:1.51,hz:.79,height:1.62};

test('the courtyard wall, eave and awning all hold both palms during the hang',()=>{
  const actor=createActor(T,{}),p=actor.root.position,tmp=new T.Vector3();
  for(const b of [yard,shop,market]){
    const w={blocks:b===market ? [market,stall]:[b],cover:[b]},feet=traveller(w,p);
    p.set(b===yard ? 30.8:b.x,.03,b.z+(b===market?6.52:b.hz+1.05));
    actor.root.rotation.y=Math.PI;
    feet.jump(0,-1);
    assert.ok(feet.climbing);
    let hang=0,secondStep=false;
    const events=[];
    for(let i=0;i<185&&feet.climbing;i++){
      const step=feet.advance(dt,0,0);
      actor.update(i*dt,0,step.move,step.progress,'blade',1,step);
      if(step.event)events.push(step.event);
      if(step.stage==='hang')hang++;
      if(step.rail>0)secondStep=true;
      if(step.stage==='hang'||step.stage==='pull'){
        for(const [i,palm] of [actor.rightHand,actor.leftHand].entries()){
          const miss=palm.getWorldPosition(tmp).distanceTo(step.ledge.hands[i]);
          assert.ok(miss<.002,b.kind+' grip error '+miss);
        }
      }
    }
    assert.deepEqual(events,['takeoff','grip','push','land']);
    assert.ok(hang>=7&&feet.grounded);
    assert.equal(secondStep,b===market);
    assert.ok(Math.abs(p.y-b.roof(p.x,p.z)-.03)<1e-6);
    if(b===yard){
      assert.equal(p.x,30.8);
      assert.equal(p.z,-22.6);
    }
    if(b===market){
      for(let i=0;i<80;i++)feet.advance(dt,0,-Math.min(.065,p.z-b.z));
      assert.deepEqual([p.x,p.z],[-24.5,-13.8]);
      assert.ok(p.y>5.5);
    }
  }
});

test('walking off the wall skips the jump impulse and plays a single landing',()=>{
  const p={x:30.8,y:2.28,z:-22.6},feet=traveller({cover:[yard],blocks:[yard]},p);
  const events=[];
  let falling=false;
  for(let i=0;i<80;i++){
    const step=feet.advance(dt,0,.046);
    if(step.stage==='drop') {
      assert.ok(step.vy<0);
      falling=true;
    }
    if(step.event)events.push(step.event);
  }
  assert.ok(falling&&feet.grounded);
  assert.deepEqual(events,['land']);
  assert.equal(p.y,.03);
});

test('a run over narrow tile seams stays grounded without a false landing',()=>{
  for(const gap of [.04,.1]){
    const covers=[-44.5,-34.5,-24.5].map(x=>({...shop,x,z:13.8,
      eaveX:5-gap/2,roof:(_,z)=>shop.roof(0,z-13.8)}));
    for(const rotate of [false,true]){
      const roofs=rotate ? covers.map(b=>({...b,x:b.z,z:b.x,hx:b.hz,hz:b.hx,
        eaveX:b.eaveZ,eaveZ:b.eaveX,roof:(x,z)=>b.roof(z,x)})):covers;
      const w={blocks:roofs,cover:roofs},height=covers[0].roof(0,13.2)+.03;
      const p={x:rotate ? 13.2:-41.7,z:rotate ? -41.7:13.2,y:height};
      const feet=traveller(w,p);
      for(let i=0;i<450;i++){
        const step=feet.advance(1/144,rotate ? 0:.0375,rotate ? .0375:0);
        assert.equal(step.move,'walk');
        assert.ok(feet.grounded&&!step.event&&!step.stage);
        assert.ok(Math.abs(p.y-height)<1e-6);
      }
    }
  }
});

test('real openings, mismatched roof heights and the street below remain separate',()=>{
  const a={...shop,x:-5};
  for(const b of [{...shop,x:5.4},{...shop,x:5,roof:()=>4.2}]){
    assert.equal(roofBelow({cover:[a,b]},0,0,6),0);
  }
  assert.equal(roofBelow({cover:[a,{...shop,x:5}]},0,0,1),0);
  assert.equal(roofBelow({cover:[a]},0,0,6),0);
});

test('the supporting forefoot stays planted during steady motion',()=>{
  for(const speed of [2.1,5.4]){
    const a=createActor(T,{}),bones=a.root.children.find(m=>m.isMesh).skeleton.bones;
    const previous=[null,null];
    let count=0,drift=0;
    for(let frame=0;frame<210;frame++){
      a.root.position.z+=speed*dt;
      a.update(frame*dt,speed,'walk');
      a.root.updateMatrixWorld(true);
      for(const [i,bone] of [9,12].entries()){
        const point=new T.Vector3(0,-.082,.098).applyMatrix4(bones[bone].matrixWorld);
        const last=previous[i];
        if(frame>60&&last.y<.007&&point.y<.007){
          drift+=Math.hypot(point.x-last.x,point.z-last.z);
          count++;
        }
        previous[i]=point;
      }
    }
    assert.ok(count>20&&drift/count<.001);
  }
});

test('a running takeoff and overhead reach do not teleport a shoe or wrist',()=>{
  for(const b of [null,yard,market]){
    const a=createActor(T,{}),p=a.root.position,blocks=b?[b]:[];
    const feet=traveller({blocks,cover:blocks},p),speed=b?0:5.4;
    const bones=a.root.children.find(m=>m.isMesh).skeleton.bones;
    const joints=b?[a.leftHand,a.rightHand]:[bones[9],bones[12]];
    p.set(b?.x||0,.03,b?b.z+b.hz+1.25:0);
    a.root.rotation.y=Math.PI;
    let prev,peak=0;
    for(let i=-60;i<150;i++){
      if(i===0)feet.jump(0,-1,speed);
      const step=feet.advance(dt,0,-speed*dt);
      a.update((i+60)*dt,step.speed,step.move,step.progress,'blade',1,step);
      const pose=joints.map(j=>j.getWorldPosition(new T.Vector3()));
      if(i>=0)for(let j=0;j<2;j++)peak=Math.max(peak,pose[j].distanceTo(prev[j]));
      prev=pose;
      if(i>=0&&feet.grounded)break;
    }
    assert.ok(peak<.29,'peak joint displacement was '+peak);
  }
});

test('the camera clears the valance only at the covered front bay',()=>{
  const cover=[{...shop,variant:0,frontX:0,frontZ:1}];
  const limit=(x,z)=>eyeCeiling({cover},{x,z});
  assert.equal(limit(0,5.43),2.1);
  assert.ok(limit(0,5.8)>2.1&&limit(0,5.8)<2.5);
  assert.equal(limit(0,6.1),Infinity);
  assert.equal(limit(3,5.43),Infinity);
  assert.equal(limit(0,-5.43),Infinity);
});

test('first person keeps the sleeves and hands, then restores the full costume for a replay',()=>{
  const hero=createActor(T,{});
  const parts=hero.root.children.filter(m=>m.isSkinnedMesh);
  hero.firstPerson(true);
  assert.deepEqual(parts.filter(m=>m.visible).map(m=>m.material.name).sort(),['Changan silk','Changan skin']);
  assert.ok(!hero.hipMount.visible&&!hero.backMount.visible);
  hero.firstPerson(false);
  assert.ok(parts.every(m=>m.visible)&&hero.hipMount.visible&&hero.backMount.visible);
});
