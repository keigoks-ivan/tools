import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid, SURFACES } from '../kit.js';
import { createIndustrialDistrict } from '../industrial-district.mjs';
import { createFootOperation } from '../zero-ops.mjs';
import { ENCOUNTERS } from '../script.js';

const noop=()=>{},mission=id=>ENCOUNTERS.find(e=>e.id===id);
function setup(breach) {
  const keys=[...SURFACES,'lamp','hazard','paint','painted','paint2','void'];
  const mats=Object.fromEntries(keys.map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
  const solid=new Solid(),root=new THREE.Group(),district=createIndustrialDistrict(root,solid,mats);
  const s={breach},done=new Set(),pos=new THREE.Vector3(-49,0,-41.4),saves=[];
  const G={journeyState:s,player:{pos},ground:{},map:{journey:district},routeObj:r=>r,
    saveJourney:()=>saves.push({...s}),audio:{radio:noop,door:noop},fx:{},
    hud:{pins:[],note:noop,say:noop},patrols:{records:[]}};
  const input={keys:new Set(),pressed:key=>input.keys.has(key)};
  district.reset(G,done);
  const steps=id=>mission(id).operation.steps(G);
  function drive(x,speed=4,z=-41.4) {
    G.ground.occupied=true;G.ground.vehicle={id:'zero-breach',pos:pos.set(x,0,z),speed};
    district.update(.05,G,done);
  }
  return {solid,root,s,done,pos,G,input,saves,district,steps,drive};
}
function triangleCount(root) {
  let sum=0;
  root.traverse(o=>{if(o.geometry)sum+=(o.geometry.index||o.geometry.attributes.position).count/3;});
  return sum;
}

test('工廠地板開關有實際升降、供電支線可略過巡邏警戒和手動拉門',()=>{
  for(const side of [false,true]){
    const {G,s,input,solid,district,pos,steps,done,saves}=setup('factory');
    const op=createFootOperation(mission('D'),G,input),alerts=[];
    G.patrols.records.push({E:{id:'D0'},actor:{pos:new THREE.Vector3(-25,0,-55),alert:p=>alerts.push(p)}});
    const clear=()=>solid.sees(new THREE.Vector3(-25,1,-55.3),new THREE.Vector3(-22,1,-55.3));
    pos.set(-31,0,-49.8);district.update(.016,G,done);
    if(side){
      input.keys.add('KeyE');op.update(.016);input.keys.clear();
      assert.equal(s.rewire,true);assert.equal(op.task.index,0);
    }
    assert.equal(clear(),false);pos.set(-29,0,-55.5);op.update(.016);
    assert.equal(s.hoist,true);assert.equal(saves.at(-1).trail.next,1);
    assert.equal(createFootOperation(mission('D'),G,input).task.index,1);
    assert.equal(alerts.length,side?0:1);
    district.update(.05,G,done);assert.equal(clear(),false);
    district.update(.92,G,done);assert.equal(clear(),true);
    assert.equal(steps('D2')[0].event,side?undefined:'bypass');
    district.reset(G,done);assert.equal(clear(),true);
  }
});

test('支線可用觸控開啟，存檔保留店長與車擋，離章時關閉所有臨時碰撞',()=>{
  const {G,s,input,solid,district,pos,done,root}=setup('arcade');
  input.touch={on:true};
  const op=createFootOperation(mission('D'),G,input);
  const clear=()=>solid.sees(new THREE.Vector3(-32.6,1,-12),new THREE.Vector3(-32.6,1,-9.4));
  const road=()=>solid.sees(new THREE.Vector3(-3,.95,-41.4),new THREE.Vector3(0,.95,-41.4));
  pos.set(-33,0,-19);op.update(.016);
  assert.equal(op.task.index,1);assert.equal(clear(),false);assert.equal(road(),true);
  pos.set(-32.6,0,-11.75);district.update(.016,G,done);op.update(.016);
  assert.match(G.hud.prompt,/點互動.*店長/);
  G.scout={active:true};input.keys.add('Tlock');op.update(.016);assert.equal(s.cashier,undefined);
  G.scout.active=false;op.update(.016);input.keys.clear();
  assert.equal(s.cashier,true);assert.equal(op.task.index,1);
  district.update(.14,G,done);assert.equal(clear(),false);assert.equal(road(),true);
  district.update(1.12,G,done);assert.equal(clear(),true);assert.equal(road(),false);
  assert.equal(createFootOperation(mission('D'),G,input).task.index,1);
  const count=triangleCount(root);
  district.hide();assert(solid.list.every(b=>b.dead));assert.equal(road(),true);
  district.reset(G,done);assert.equal(road(),false);assert.equal(clear(),true);
  assert.equal(triangleCount(root),count);
});

test('感應門以實際通過順序、車速與位置核准北門，失敗或只經第二道時保留原崗亭路線',()=>{
  for(const [start,speed,z,success]of [[-37,4,-41.4,true],[-37,5,-41.4,false],[-37,4,-39,false],[-20,4,-41.4,false]]){
    const {drive,s,steps}=setup('vehicle');
    for(let x=start;x<-9;x+=.16)drive(x,speed,z);
    assert.equal(!!s.transit,success);
    assert.equal(steps('D1')[0].event,success?undefined:'jam');
    assert.equal(steps('D2')[0].event,success?undefined:'booth');
    assert.equal(steps('D3')[0].via.some(([x])=>x>0),!success);
  }
});

test('分區接近才建構，離開後隱藏，重走不增加網格或碰撞',()=>{
  const {G,root,district,pos,done,solid}=setup();
  const before=solid.list.length;
  assert.equal(triangleCount(root.getObjectByName('生鮮市場')),0);
  assert.equal(triangleCount(root.getObjectByName('鋼捲工場')),0);
  let count;
  for(let i=0;i<2;i++){
    for(const z of [-54,-19,-41.4]){pos.set(-29,0,z);district.update(.016,G,done);}
    assert.equal(root.getObjectByName('生鮮市場').visible,false);
    assert.equal(root.getObjectByName('鋼捲工場').visible,false);
    if(i===0)count=triangleCount(root);
    assert(count<6000);assert.equal(triangleCount(root),count);assert.equal(before,solid.list.length);
  }
});
