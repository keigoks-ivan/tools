import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { kitanoScenery } from '../../kobe-kitano.js';
import { Solid, SURFACES } from '../kit.js';
import { createNorthLink } from '../north-link.mjs';
import { createFootOperation } from '../zero-ops.mjs';
import { ENCOUNTERS } from '../script.js';

const noop=()=>{},mission=id=>ENCOUNTERS.find(e=>e.id===id);
const kitano=kitanoScenery({face:noop,solid:noop,floor:noop},{x:130,z:26,yaw:Math.PI/2,ground:0,detail:true});
function trip(ch,s){
  const mats=Object.fromEntries([...SURFACES,'canvas','landmarkPaint','lamp','hazard','corr','glass','void'].map(k=>[k,new THREE.MeshStandardMaterial()]));
  const solid=new Solid(),root=new THREE.Group(),map={kitano},pos=new THREE.Vector3(),saves=[];
  const link=createNorthLink(root,solid,mats,map);map.journey=link;
  const G={map,journeyState:s,player:{pos,vel:new THREE.Vector3(),eye:new THREE.Vector3()},contacts:{reset:noop},
    playerEye:new THREE.Vector3(),audio:{radio:noop,door:noop},hud:{say:noop,note:noop,title:noop,pins:[]},
    saveJourney(){saves.push(structuredClone(s));},shake:noop,routeObj:points=>({points})};
  const input={touch:{on:true},keys:new Set(),pressed:k=>input.keys.has(k)};
  const op=id=>createFootOperation(mission(id),G,input);
  const steps=id=>mission(id).operation.steps(G);
  link.reset(ch,G,new Set());
  function move([x,z,y=0],dt=.016){pos.set(x,y,z);link.update(dt,G,new Set());}
  return {root,solid,saves,link,G,input,move,op,steps};
}

test('檢修橋持續延伸、捲門與實際通行連動，重讀不複製碰撞',()=>{
  const {move,G,solid,link,root}=trip(2,{breach:'factory'});
  const surface=x=>solid.floorAt(x,-56,4);
  const open=()=>solid.sees(new THREE.Vector3(96,1.4,-43),new THREE.Vector3(96,1.4,-39));
  assert(!root.getObjectByName('東側檢修連橋'));
  move([85,-56,3.6]);const boxes=solid.list.length;
  assert.equal(surface(89),0);assert(!open());
  link.act('releaseTow',G);move([85,-56,3.6],.4);
  assert.equal(surface(89),3.6);assert.equal(surface(92),0);
  move([93,-56,3.6],.6);assert.equal(surface(92),3.6);
  link.act('depotDoor',G);move([102,-49],.1);assert(!open());
  move([96,-44],.6);assert(open());
  link.hide();assert(solid.list.every(b=>b.dead));
  link.reset(2,G,new Set());assert(open());assert.equal(solid.list.length,boxes);assert.equal(surface(92),3.6);
});

test('電車司機協助、工廠供電、救出店長與通行登記皆改變接駁庫任務和場景',()=>{
  for(const trainRescue of [true,false])for(const reward of ['rewire','cashier','transit',null]){
    const s={breach:'factory',trainRescue};if(reward)s[reward]=true;
    const {move,steps,solid}=trip(2,s);move([75,-44]);
    const events=steps('D3').map(t=>t.event);
    assert.equal(events.includes('releaseTow'),!trainRescue);
    assert.equal(events.includes('depotDoor'),!reward);
    assert.equal(solid.floorAt(90,-56,4),trainRescue?3.6:0);
    assert.equal(solid.sees(new THREE.Vector3(96,1,-43),new THREE.Vector3(96,1,-40)),!!reward);
  }
});

test('觸控預警改變山路接應，巷底備份可直接上樓，檢查點不重玩已完成的路段',()=>{
  const s={breach:'arcade',cashier:true,trainRescue:true};
  const {move,steps,op,input,saves}=trip(2,s);
  const route=steps('D3'),o=op('D3');
  for(const t of route.slice(0,-1)){move(t.at);o.update(.05);}
  assert(!o.done);move(route.at(-1).spur.at);
  input.keys.add('Tlock');o.update(.05);input.keys.clear();
  assert(saves.at(-1).hillWarning);assert.equal(o.task.index,op('D3').task.index);
  assert(!steps('H1').some(t=>t.event==='hillNurse'));
  const h={mountainRun:true,kitano:true,moegi:true,clinic:true,hillPost:true};
  const walk=trip(3,h);assert.equal(walk.steps('H1')[0].event,'hillNurse');
  h.hillNurse=true;
  const home=walk.steps('H1')[0];assert.equal(home.event,'return');assert(home.at[0]>350);
  walk.move(home.spur.at);walk.input.keys.add('Tlock');walk.op('H1').update(.05);
  assert(h.archiveLine);assert(!walk.steps('H2').some(t=>t.event==='wardLine'));
  assert.equal(trip(3,{kitano:true,clinic:true}).steps('H1')[0].at[0],266);
});
