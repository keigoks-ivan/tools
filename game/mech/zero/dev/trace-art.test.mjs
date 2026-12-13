import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid, SURFACES } from '../kit.js';
import { createNorthLink } from '../north-link.mjs';
import { createRescueLine } from '../rescue-line.mjs';

function set(){
  const root=new THREE.Group(),solid=new Solid(),s={};
  const mats=Object.fromEntries([...SURFACES,'canvas','landmarkPaint','lamp','hazard','corr','glass','void','painted','paint2','red'].map(k=>[k,new THREE.MeshStandardMaterial()]));
  const routes=Object.fromEntries(['kazamidori','moegi','villa_8','villa_9'].map((k,i)=>[k,[[180+10*i,3,26]]]));
  const north=createNorthLink(root,solid,mats,{kitano:{routes}});
  const cars=[new THREE.Group(),new THREE.Group()];
  const bridge=createRescueLine(root,mats,solid,cars);
  const G={journeyState:s,player:{pos:new THREE.Vector3(),hp:13},vm:{refill(){G.refills++;}},refills:0,
    audio:{radio(){}},hud:{note(){}},saveJourney(){}};
  const done=new Set(),get=name=>root.getObjectByName(name);
  return {get,G,north,bridge,done,s,cars,solid};
}

test('接駁庫實景吊運與接應站補給隨分支保存，重讀不會多領一次',()=>{
  const {get,G,north,done,s,solid}=set();
  G.player.pos.set(51,0,-40);north.reset(2,G,done);
  const box=get('接駁庫救援箱'),hits=solid.list.length;
  assert.equal(box.position.x,68);
  s.reliefCargo=true;north.update(1,G,done);
  assert(box.position.x>68&&box.position.x<76);
  north.update(5,G,done);assert.equal(box.position.x,76);
  assert(Math.abs(box.position.y-1.57)<.001);
  north.reset(2,G,done);assert.equal(solid.list.length,hits);
  assert.equal(box.position.z,-39);
  north.hide();G.player.pos.set(190,3,26);north.reset(3,G,done);
  const stock=get('接駁車隊醫療箱');assert(!stock.visible);
  s.reliefConvoy=true;north.update(.1,G,done);assert(stock.visible);
  north.act('moegi',G);north.update(.3,G,done);
  assert(get('醫療箱蓋').rotation.z< -1);
  north.hide();north.reset(3,G,done);north.act('moegi',G);
  assert.equal(G.player.hp,48);assert.equal(G.refills,1);
});

test('病歷索引與交班燈輪流指路，最後一張轉送床穿過東門，重讀接續原位',()=>{
  const {get,G,north,done,s,solid}=set();
  G.player.pos.set(-55,4.3,16.8);north.reset(3,G,done);
  const guide=get('北棟轉送索引'),route=get('北棟交班專線'),bed=get('北棟電動轉送床');
  assert(!guide.visible&&!route.visible&&!bed.visible);
  s.tracePatient=62;north.update(.3,G,done);
  assert(guide.visible&&get('交班錄音盤').rotation.x>0);
  s.traceTape=true;north.update(.3,G,done);
  assert(!guide.visible&&route.visible);
  G.player.pos.set(-50,0,24);s.traceRescued=11;s.nurseCall=true;
  const boxes=solid.list.length;
  north.update(3,G,done);assert(bed.visible&&!route.visible);
  const x=bed.position.x;north.reset(3,G,done);assert.equal(bed.position.x,x);
  north.update(6,G,done);assert(bed.position.x> -36);
  assert(bed.position.z>27.6&&bed.position.z<28.4);
  north.update(20,G,done);assert.equal(bed.position.x,-18.2);
  assert.equal(solid.list.length,boxes);
});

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
