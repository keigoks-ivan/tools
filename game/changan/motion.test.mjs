import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three.module.js';
import { createActor } from './actor.js';
import { sampleGait, sampleIdle } from './mocap.js';
import { scoreBar } from './score.js';

test('CMU movements loop, including intermediate walk/run blends',()=>{
  const coords=pose=>Object.values(pose).flat(2);
  for(const blend of [0,.5,1]){
    const a=coords(sampleGait(blend,0));
    const b=coords(sampleGait(blend,2*Math.PI-.000001));
    assert.ok(a.every((v,i)=>Math.abs(v-b[i])<.00001));
  }
  assert.deepEqual(sampleIdle(0),sampleIdle(3.7));
});

test('running alternates feet faster and hand sockets follow the pose',()=>{
  const actor=createActor(T,{});
  let time=0;
  const cycle=speed=>{
    let previous=false,contacts=0;
    for(let i=0;i<240;i++){
      const phase=actor.update(time+=1/60,speed,'walk');
      assert.ok(phase>=0&&phase<2*Math.PI);
      if((phase<Math.PI)!==previous)contacts++;
      previous=phase<Math.PI;
    }
    return contacts;
  };
  const walk=cycle(2.1),run=cycle(5.4);
  assert.ok(walk>=9&&walk<=12&&run>walk&&run<=17);
  for(const [joint,move] of [[actor.rightHand,'slash'],[actor.leftHand,'cast']]){
    const here=joint.getWorldPosition(new T.Vector3());
    for(let i=0;i<15;i++)actor.update(time+=1/60,0,move,i/30);
    assert.ok(joint.getWorldPosition(new T.Vector3()).distanceTo(here)>.25);
  }
});

test('all musical cues fit a repeating, finite audio timeline',()=>{
  let events=0;
  const voice={};
  for(const name of ['string','flute','pad','tap','drum','bell','wind']){
    voice[name]=(...args)=>{
      assert.ok(args.every(Number.isFinite));
      assert.ok(args[0]>=0);
      events++;
    };
  }
  for(const scene of ['title','explore','combat','down','stay','return']){
    for(let i=0;i<32;i++){
      events=0;
      const duration=scoreBar(voice,scene,i);
      assert.ok(duration>0&&Number.isFinite(duration)&&events>0);
    }
  }
});
