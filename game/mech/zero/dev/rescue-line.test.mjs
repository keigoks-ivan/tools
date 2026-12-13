// 靜音檢查跨線橋、援助分支與存檔。完整地圖的連續步行另由 zero-journey.test 驗證。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid, SURFACES } from '../kit.js';
import { createRescueLine } from '../rescue-line.mjs';
import { createFootOperation } from '../zero-ops.mjs';
import { createPursuit } from '../hound-chase.mjs';
import { ENCOUNTERS } from '../script.js';

const noop=()=>{},mission=id=>ENCOUNTERS.find(e=>e.id===id);
function fixture(n,s={},done=new Set()) {
  const root=new THREE.Group(),solid=new Solid();
  const mats=Object.fromEntries([...SURFACES,'lamp','hazard','void','painted','paint2','red'].map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
  const line=createRescueLine(root,mats,solid);
  const pos=new THREE.Vector3(),G={journeyState:s,solid,player:{pos,grounded:true,vel:pos.clone()},playerEye:pos.clone(),
    map:{journey:line,targets:{},items:{panel2:{h:{install(){G.unlocked=true;}}}}},saveJourney:noop,routeObj:r=>r,
    hud:{pins:[],note:noop,say:noop},shake:noop,fx:{flash:noop},audio:{door:noop,radio:noop,mechBoot:noop}};
  const input={keys:new Set(),pressed:key=>input.keys.has(key)};
  line.reset(n,G,done);
  return {root,solid,line,pos,G,input,done,s};
}

test('跨線橋放下前由上岸側擋人，放下後橋面和側欄有碰撞；切章不留下懸空地板',()=>{
  const {line,solid,G,done,root}=fixture(4);
  const bridge=root.getObjectByName('岸壁連絡橋');
  const pass=()=>solid.sees(new THREE.Vector3(59.3,5.7,16),new THREE.Vector3(56,5.7,16));
  const floor=()=>solid.floorAt(54,16,5);
  assert.equal(floor(),0);assert(!pass());assert(bridge.rotation.z<-1);
  line.act('span',G);line.update(.22,G,done);
  assert(bridge.rotation.z<0&&bridge.rotation.z>-1.49);assert(!pass());
  line.update(.8,G,done);assert(pass());assert.equal(floor(),4.6);
  assert(Math.abs(solid.floorAt(53.7,-9,5)-2.3)<1e-6);
  const count=solid.list.length;
  line.hide();assert.equal(floor(),0);assert(solid.list.every(b=>b.dead));
  line.reset(4,G,done);assert.equal(floor(),4.6);assert.equal(solid.list.length,count);
  line.reset(5,G,done);assert.equal(floor(),0);
});

test('中繼站可以中斷已亮起的追蹤圈，停機後不再反覆標記棧橋',()=>{
  const {root,line,G,pos,done}=fixture(4);done.add('J2');
  pos.set(26,0,-10.25);G.playerEye.copy(pos);G.playerEye.y+=1.6;
  G.hound={root:new THREE.Group(),animate:noop};
  const hunt=createPursuit(root);hunt.start(G,true);
  for(let i=0;i<180;i++)hunt.update(G,1/60,done);
  const marker=root.getObjectByName('獵犬・衝擊位置');assert(marker.visible);
  line.act('relayOff',G);
  for(let i=0;i<360;i++)hunt.update(G,1/60,done);
  assert(!marker.visible&&hunt.active);
  done.add('E');hunt.update(G,.01,done);assert(!hunt.active);
});

test('維修員支線真的改變檢修層與聯鎖作業，東側控制室只在解除封鎖後可通行',()=>{
  const {line,G,s,pos,input,solid,done}=fixture(5);
  const through=()=>solid.sees(new THREE.Vector3(32,1,43),new THREE.Vector3(36,1,43));
  assert(!through());
  const steps=id=>mission(id).operation.steps(G);
  assert(steps('G3').some(p=>p.event==='vent'&&p.use));
  assert.equal(steps('G4')[0].event,'coupler');
  const op=createFootOperation(mission('F'),G,input);
  const [x,z]=steps('F')[0].spur.at;
  input.keys.add('Tlock');pos.set(x,0,z);op.update(.02);
  assert(s.engineer);assert.equal(op.task.index,0);
  assert(steps('G3').some(p=>p.event==='vent'&&!p.use));
  assert.equal(steps('G4')[0].event,'lift');
  line.act('barracks',G);line.update(.98,G,done);assert(through());
  line.reset(5,G,done);assert(through());
  line.act('coupler',G);assert(G.unlocked);
});

test('沿用舊機庫西側母線的存檔，不要求回東牆再開一次閥',()=>{
  const {G,input}=fixture(5,{east:true,west:true,trail:{id:'G3',next:3}});
  const op=createFootOperation(mission('G3'),G,input);
  assert.equal(op.task.index,3);
  assert(op.task.point[0]<20&&op.task.point[2]===-6);
});
