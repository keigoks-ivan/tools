import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid, SURFACES } from '../kit.js';
import { createRescueLine } from '../rescue-line.mjs';

function set(){
  const root=new THREE.Group(),solid=new Solid(),s={};
  const mats=Object.fromEntries([...SURFACES,'canvas','landmarkPaint','lamp','hazard','corr','glass','void','painted','paint2','red'].map(k=>[k,new THREE.MeshStandardMaterial()]));
  const cars=[new THREE.Group(),new THREE.Group()];
  const bridge=createRescueLine(root,mats,solid,cars);
  const G={journeyState:s,player:{pos:new THREE.Vector3(),hp:13},vm:{refill(){G.refills++;}},refills:0,
    audio:{radio(){}},hud:{note(){}},saveJourney(){}};
  const done=new Set(),get=name=>root.getObjectByName(name);
  return {get,G,bridge,done,s,cars,solid};
}

test('乘車燈反映接回人數，吊籃與跨線橋有連續行程，切章會熄掉借用車輛的燈',()=>{
  const {get,G,bridge,done,s,cars,solid}=set();
  bridge.reset(4,G,done);
  const lamps=cars[0].getObjectByName('接應車轉向燈'),people=get('救護員乘車記錄'),bed=get('卸貨棚救援吊籃'),weights=get('跨線橋配重');
  const count=solid.list.length,start=weights.position.y;
  assert(!lamps.visible&&!people.visible&&bed.position.y>1);
  s.traceLanes=true;s.traceRiders=3;s.traceLift=true;
  bridge.update(.12,G,done);assert(lamps.visible&&people.visible);
  const seats=people.children[0].geometry;
  assert.equal(seats.drawRange.count,seats.attributes.position.count*.75);
  bridge.update(2,G,done);assert(bed.position.y>0&&bed.position.y<1.5);
  s.span=true;s.traceSpan=true;
  bridge.update(.3,G,done);assert(weights.position.y>start);
  bridge.update(1,G,done);assert(bed.position.y<.01);
  assert.equal(solid.floorAt(54,16,5),4.6);
  const last=weights.position.y;
  bridge.reset(4,G,done);assert.equal(weights.position.y,last);
  assert.equal(solid.list.length,count);assert.equal(cars[0].children.length,2);
  bridge.hide();assert(cars.every(v=>v.children.every(p=>!p.visible)));
});
