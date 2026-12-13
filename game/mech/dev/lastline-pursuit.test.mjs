// 以正式角色碰撞、任務和港區模型測試分支，無需啟動音效或 WebGL。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid,SURFACES } from '../zero/kit.js';
import { Pilot } from '../zero/player.js';
import { buildMap } from '../lastline/map.js';
import { createFootOperation } from '../lastline/foot-ops.js';
import { ENCOUNTERS, MECH_CONFIGS } from '../lastline/script.js';
import { applyEscortSupport, escortSupport } from '../lastline/campaign-support.mjs';
import { BRAKE, BERTH_Z, START_Z } from '../lastline/port-side.mjs';

const solid=new Solid(),scene=new THREE.Scene();
const mats=Object.fromEntries(SURFACES.map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
const map=buildMap(scene,mats,solid,{add:()=>null},{rockN:null});
const dt=1/60;
const noop=()=>{};
function scenario(n,xyz,finished=[],state={}) {
  const player=new Pilot(solid),p=player.pos,done=new Set(finished),input={keys:new Set(),touch:{on:true}},saves=[];
  const G={solid,map,player,operationProps:map.operationProps,journeyState:{...state},scout:{},ground:{},hero:{root:new THREE.Group()},
    audio:{door:noop},hud:{note:noop,pins:[],say:noop},routeObj:r=>r,saveJourney(){saves.push({...G.journeyState});}};
  map.journey.reset(n,done,G);
  player.reset(new THREE.Vector3(...xyz),0);
  let active=[];
  const start=id=>{
    const E=ENCOUNTERS.find(e=>e.id===id),op=createFootOperation(E,G,input);
    active=[{E,operation:op}];
    return op;
  };
  function tick(count=1,ctl={}){
    for(let i=0;i<count;i++){
      map.journey.update(dt,G,n,done,input,active);
      player.update(dt,{mx:0,my:0,lookX:0,lookY:0,...ctl});
      G.hud.pins.length=0;active[0]?.operation.update(dt);
    }
  }
  function walk(x,z,crouch=false){
    for(let i=0;i<1400&&Math.hypot(p.x-x,p.z-z)>.13;i++){
      player.yaw=Math.atan2(x-p.x,z-p.z);tick(1,{my:1,crouch});
    }
    assert(Math.hypot(p.x-x,p.z-z)<.16,'卡在 '+p.toArray()+' → '+[x,z]);
  }
  const hold=t=>{input.keys.add('Tlock');tick(t);input.keys.clear();};
  return {G,p,done,saves,tick,start,walk,hold};
}

test('海關夾層可繞進辦公室，操作中途放開會中斷，讀檔不須重做支線',()=>{
  const c=scenario(1,[-169,3.6,-177],['B3'],{customs:'archive'});
  const op=c.start('B4');
  c.walk(-169,-171);c.walk(-160,-171);
  assert.equal(c.p.y,3.6);
  c.hold(25);
  assert.match(c.G.hud.prompt,/按住互動/);
  assert(scene.getObjectByName('reader-scan').visible);
  c.tick(4);assert(!c.G.journeyState.roster);
  c.hold(38);assert(!c.G.journeyState.roster);
  c.hold(25);assert.equal(c.saves.length,1);assert(c.saves[0].roster);
  assert(!scene.getObjectByName('night-register').visible);assert(!op.done);
  const reload=scenario(1,c.p.toArray(),['B3'],c.saves[0]);
  const b4=reload.start('B4');
  reload.walk(-169,-171);reload.walk(-169,-158);reload.hold(85);
  assert(b4.done);assert.equal(reload.saves.length,0);
});

test('冷庫負載分流必須通過兩端感應架和低通道；正門仍可直接走',()=>{
  const c=scenario(2,[-90,0,-110]);
  const op=c.start('D0');
  c.walk(-85,-110);c.tick(90,{my:1});
  assert(c.p.x<-79.5);assert(!c.G.journeyState.plasma);
  c.walk(-51,-110,true);assert(c.G.journeyState.plasma);
  c.walk(-45,-110);c.walk(-44,-104);c.walk(-35.5,-104);
  assert(op.done);c.tick(100);assert(!scene.getObjectByName('blood-coolers').visible);
  const direct=scenario(2,[-90,0,-101]);
  const d0=direct.start('D0');
  direct.walk(-44,-101);direct.walk(-35.5,-104);
  assert(d0.done);assert(!direct.G.journeyState.plasma);
});

test('追上滑車後玩家確實被帶動，離開再踏上時重新同步，離線檢查點保留停靠位置',()=>{
  const c=scenario(3,[39,0,50],['F3']);
  c.start('G1');
  for(let i=0;i<160&&c.p.y===0;i++)c.tick(1,{my:1,sprint:true});
  c.tick(18);assert(c.G.journeyState.ride>0);
  c.tick(26,{mx:1});assert.equal(c.G.journeyState.ride,0);
  c.walk(39,c.p.z);c.G.player.yaw=0;
  for(let i=0;i<100&&c.p.y!==.37;i++)c.tick(1,{my:1,sprint:true});
  c.tick(4);
  assert.equal(c.p.y,.37);
  const z=c.p.z;c.tick(100);assert(c.p.z>z+3.5);assert(!c.G.journeyState.braked);
  c.tick(90);assert(c.G.journeyState.braked);assert(!c.G.journeyState.aground);
  const locked=c.G.journeyState.towZ;
  const reload=scenario(3,c.p.toArray(),['F3'],c.G.journeyState);
  const retry=reload.start('G1');reload.tick(40);assert(retry.done);assert.equal(reload.G.hero.root.position.z,locked);
  reload.done.add('G1');reload.tick(1200);
  assert.deepEqual(reload.G.hero.root.position.toArray(),[40,.37,BERTH_Z]);
  assert(Math.abs(reload.p.x-33)<1.11);assert(Math.abs(reload.p.z-BERTH_Z)<3);
});

test('牽引電力減半會減速。若錯過整段拖行，必須通過實體東廊止退鎖，不能隔樓層操作',()=>{
  const c=scenario(3,[35,0,60],['F3']);
  c.tick(120);
  const fast=c.G.journeyState.towZ-START_Z;
  map.targets.tow1.obj={alive:false};c.tick(120);
  assert(c.G.journeyState.towZ-START_Z-fast<fast*.6);
  delete map.targets.tow1.obj;
  c.tick(1350);assert(c.G.journeyState.aground);
  assert.equal(c.G.journeyState.towZ,BERTH_Z);assert(BERTH_Z-START_Z>=45);
  const late=scenario(3,[62,0,62],['F3','G1'],c.G.journeyState);
  const op=late.start('G3');late.hold(60);
  assert.equal(op.task.point,BRAKE);
  late.walk(63,82);late.walk(66,82);late.hold(80);
  assert.equal(op.task.point,BRAKE);
  late.walk(63,82);late.walk(63,63);late.walk(66,63);late.walk(66,82);
  assert.equal(late.p.y,4.2);late.hold(85);
  assert(late.G.journeyState.unlocked);assert(late.saves.at(-1).unlocked);
  late.walk(66,99);late.walk(63,97);late.walk(63,88);late.hold(70);
  assert(op.done);assert.equal(late.G.hero.root.position.x,40);
  const retry=scenario(3,[66,4.2,82],['F3','G1'],late.saves.at(-1));
  assert.equal(retry.start('G3').task.index,3);
  assert.equal(ENCOUNTERS.find(e=>e.id==='G3').operation.points.length,3);
});

test('選擇繞道獲得的額外支援會改變機甲戰，舊檢查點不繼承後來的選擇',()=>{
  const ledger={roster:true,plasma:true,winch:true};
  const plan=k=>applyEscortSupport(MECH_CONFIGS[k],escortSupport(ledger));
  assert.deepEqual(escortSupport(ledger,{}),{});
  assert(plan(4).waves[2].repair>MECH_CONFIGS[4].waves[2].repair);
  assert.equal(plan(5).waves[0].reinforce.length,1);
  assert.equal(plan(7).waves[0].intercept.list.length,1);
  assert.equal(plan(7).waves[1].operation.points[0].seconds,25);
  assert.equal(MECH_CONFIGS[7].waves[0].intercept.list.length,2);
});

test('遠離冷庫會略去室內細節，切換無人機視野會恢復，碰撞全程有效',()=>{
  const c=scenario(2,[92,0,-12]);
  const fridge=scene.getObjectByName('refrigeration-line'),yard=scene.getObjectByName('transfer-lane');
  c.tick(12);
  assert(!fridge.visible&&yard.visible);assert.equal(solid.floorAt(-85,-101,.36),.28);
  c.G.scout.active=true;c.G.camera={position:new THREE.Vector3(-87,4,-105)};
  c.tick(12);
  assert(fridge.visible&&!yard.visible);assert.equal(solid.floorAt(-85,-101,.36),.28);
});

test('胸前空橋要等蒼焰實際對準；錯誤的拖吊進度不能污染角色座標',()=>{
  const c=scenario(3,[31.8,12.4,104],['F3','G1','G3'],{towX:44,towZ:BERTH_Z});
  const gate=c.start('G2');c.tick(20);assert(!gate.done);
  c.tick(140);assert(gate.done);assert.equal(c.G.hero.root.position.x,40);
  const bad=scenario(3,[40,0,50],['F3'],{towX:NaN,towZ:Infinity});
  assert.equal(bad.G.hero.root.position.z,START_Z);
  assert(bad.G.hero.root.position.toArray().every(Number.isFinite));
});
