import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Trooper } from '../ai.js';
import { Solid } from '../kit.js';
import { Pilot } from '../player.js';
import { HumanKit, Soldier } from '../human.js';
import { Patrols, arrivalPoint, updateInfantry } from '../patrol.js';

const V=(...args)=>new THREE.Vector3(...args);
const material=new THREE.MeshStandardMaterial({vertexColors:true});
const loader=new GLTFLoader().register(()=>({name:'noTextures',loadMaterial:async()=>material}));
async function load(name){
  const bytes=await readFile(new URL('../assets/'+name+'.glb',import.meta.url));
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
}
class Kit extends HumanKit {
  _prepMasks(){}
  material(){return {body:material,visor:material,eye:material};}
}
const [body,tracks]=await Promise.all([load('soldier'),load('soldier-motion')]);
body.animations.push(...tracks.animations);
const kit=new Kit(body);
function city(){
  const notes=[],materials=Object.fromEntries(['carMetal','carGlass','carDark','carPaint','carLights'].map(k=>[k,material]));
  const G={t:0,kit,enemies:[],player:{pos:V(0,0,-12),dead:true},playerEye:V(0,1.6,-12),ground:{campaign:'zero',materials},
    nextId:1,scene:new THREE.Scene(),solid:new Solid(),audio:{trooperStep(){},radio(){}},grenades:[],hud:{note(t){notes.push(t);}}};
  const spawn=opt=>{const e=new Trooper(G,opt);G.enemies.push(e);e.s.update(.01);return e;};
  function step(seconds,hz=30){
    for(let i=0;i<Math.round(seconds*hz);i++){
      G.t+=1/hz;
      G.patrols?.update(1/hz);
      updateInfantry(G,1/hz);
    }
  }
  return {G,spawn,step,notes};
}

test('兩名駐軍真正走近、交談、回覆，受驚時停止並搜尋，隔牆和任務字幕不被打斷',()=>{
  const {G,spawn,step,notes}=city();
  G.player.dead=false;
  const a=spawn({x:-3,z:0}),b=spawn({x:3,z:0,post:true});
  a.resident={E:{id:'B2'}};
  // 玩家在廣場另一側，模擬兩人尚未目擊玩家的期間。
  a.losT=b.losT=30;
  step(6.7);
  assert.equal(a.partner,b);assert.equal(b.partner,a);
  assert(a.pos.distanceTo(b.pos)<2.65);
  assert.equal(b.pos.x,3);
  assert.equal(notes.length,2);assert.match(notes[0],/修車行/);assert.match(notes[1],/手輪/);
  b.alert(V(4,0,1),.4);step(.1);
  assert(!a.partner&&!b.partner);assert(b.searchT>0);assert(!a.s.signal&&!b.s.signal);
  for(const wall of [false,true]){
    const c=city();
    c.G.player.dead=false;
    if(wall)c.G.solid.add({x0:-.14,x1:.14,y0:0,y1:2.1,z0:-5,z1:3});
    else c.G.hud.sub={text:'故事'};
    const l=c.spawn({x:-1,z:0}),r=c.spawn({x:1,z:0});
    l.losT=r.losT=12;
    c.step(4);
    assert.equal(c.notes.length,0);
    if(wall)assert(!l.partner&&!r.partner);
  }
});
test('原地哨兵看環境、半蹲歇腳及接聽通訊時不移位，遠處不建立日常動作',()=>{
  const {spawn,step}=city();
  const guards=[0,-9,9,52].map(x=>spawn({x,z:0,post:true}));
  step(2.2);
  assert(guards[0].s.listenK>.55);
  assert(guards[1].s.crouch>.44);
  assert(Math.abs(guards[2].s.glanceK)>.02);
  assert.equal(guards[3].duty,undefined);
  assert.deepEqual(guards.map(e=>e.pos.x),[0,-9,9,52]);
});
test('街口增援從道路走向報到點，中途收到現場警報即停止行軍',()=>{
  const {G,spawn,step}=city();
  G.player.pos.set(-70,0,-50);G.playerEye.set(-70,1.6,-50);G.aimDir=V(0,0,1);
  const at=arrivalPoint(G,{x:-83,z:-45,alert:true,lastSeen:V(-77,0,-53)});
  assert.deepEqual([at.x,at.z],[-91,-52]);assert.deepEqual(at.entry.toArray(),[-83,0,-45]);
  const e=spawn(at);const d=e.pos.distanceTo(e.entry);
  step(.95);assert(e.entry && e.pos.distanceTo(e.entry)<d-2);
  e.stagger=.1;e.stagV=V();e.nades=0;
  step(.1);assert.equal(e.entry,null);
});
test('短駁車從醫療站載原本的巡邏兵，沿途可擋停，重試不會複製乘員或碰撞體',()=>{
  for(const block of [false,true]){
    const {G,spawn,step}=city();
    const S=G.solid;
    G.ground.campaign='lastline';
    G.player.pos.set(-180,0,-232);G.playerEye.set(-180,1.6,-232);
    const P=G.patrols=new Patrols(G,[{id:'B',enemies:[{x:-178,z:-210,yaw:Math.PI/2,patrol:[[-178,-210],[-169,-210]]}]}],spawn);
    P.reset(new Set());P.update(0,true);
    const e=G.enemies[0],ride=P.ride;
    assert(ride);assert.equal(ride.rider,e);
    step(4);
    assert.equal(ride.phase,'travel');assert.equal(e.pos.y,.64);
    const x=ride.car.root.position.x;
    assert(x>-175 && x< -157);assert.equal(e.pos.x,x-1.15);
    assert(S.pushOut(V(x,0,-210),.3,0,1.7,.45));
    assert(S.ray(V(x+4,1,-210),V(-1,0,0),3));
    const saved=P.snapshot();
    assert.equal(saved[0].p[1],0);
    assert.equal(saved[0].tookRide,1);
    if(block)G.player.pos.set(x+3.1,0,-210);
    step(6);
    assert.equal(ride.phase,'parked');assert.equal(e.riding,null);assert.equal(e.s.world,S);
    assert.equal(G.enemies.length,1);assert.equal(e.pos.y,0);
    if(block)assert.equal(ride.car.root.position.x,x);
    else assert(Math.abs(ride.car.root.position.x+157)<.04);
    const n=S.list.length;
    P.clearRide();assert(ride.boxes.every(b=>b.dead));assert(!ride.car.root.parent);
    G.enemies.pop().dispose();
    P.reset(new Set(),saved);P.update(0,true);
    assert(!P.ride);assert.equal(G.enemies[0].id,e.id);
    P.reset(new Set());G.enemies.pop().dispose();P.update(0,true);assert.equal(S.list.length,n);
    P.clearRide();
  }
});
test('地下樓層只還原落在實際同一樓層範圍的紀錄',()=>{
  const {G,spawn}=city();
  G.solid.lowerLevels=[{x0:-10,x1:-2,z0:-10,z1:-2,y:-6}];
  const P=new Patrols(G,[{id:'A',enemies:[{x:2,z:2}]}],spawn);
  for(const [p,y] of [[[-6,-6,-6],-6],[[-6,-7,-6],0],[[10,-6,-6],0]]){
    P.reset(new Set(),[{key:'A:0',p}]);assert.equal(P.records[0].pos.y,y);
  }
});
test('同一段低牆及寬平台，玩家、巡邏兵、友軍與疏散人員共用落點',()=>{
  for(const wide of [false,true]){
    const {G,spawn}=city(),S=G.solid;
    S.add({x0:-1,x1:1,y0:0,y1:1.1,z0:.7,z1:wide?3:1.1});
    const expected=new Pilot(S).vaultPath(V(0,0,1));
    assert.equal(expected.climb,wide);
    const soldiers=[spawn({x:0,z:0}).s,new Soldier(kit,'pilot',{world:S,weapon:new THREE.Group()}),new Soldier(kit,'pilot',{world:S,scale:.9})];
    for(const s of soldiers){
      s.update(.05);assert(s.tryTraverse(V(0,0,1)));
      let knee=0;
      while(s.traverse){
        s.stepTraverse(1/30);
        const height=s.B.LeftFoot.getWorldPosition(V()).y;
        knee=Math.max(knee,height-s.pos.y);
        assert(Number.isFinite(height));
      }
      assert(knee>.23);
      assert(s.pos.distanceTo(expected.end)<.02);
      s.impact(V(1,0,0),1,false,true);
      s.update(.12);
      assert(s.injuryK>.5);
    }
  }
});
test('樓梯上抬膝並順坡前傾，下樓反向，急停雙腳回到當層',()=>{
  const {G,spawn}=city();
  G.solid.add({x0:-2,x1:2,z0:0,z1:6,y0:0,y1:2.4,ramp:{axis:'z',dir:1}});
  for(const s of [spawn({x:0,z:.5}).s,new Soldier(kit,'pilot',{world:G.solid,scale:.94})]){
    s.pos.z=.5;s.pos.y=.2;
    for(const sign of [1,-1]){
      s.vel.z=1.52*sign;
      for(let i=0;i<75;i++){
        s.pos.addScaledVector(s.vel,1/30);
        s.pos.y=G.solid.floorAt(s.pos.x,s.pos.z,s.pos.y+.5);
        s.update(1/30);
        if(i>25)assert(s.grade*sign>.31);
        for(const side of ['Left','Right']){
          const f=s.feet[side],ankle=s.B[side+'Foot'].getWorldPosition(V());
          assert(Number.isFinite(ankle.y));
          if(f.planted&&s.footBlend===1){
            assert(Math.abs(ankle.y-f.ground)<.22);
            assert(ankle.distanceTo(f.ankle)<.017,'樓梯支撐腳離開落點 '+ankle.distanceTo(f.ankle));
          }
        }
      }
      s.vel.z=0;s.update(1/30);assert(s.brakeK>.5);
      for(let i=0;i<30;i++)s.update(1/30);
      assert(s.feet.Left.planted&&s.feet.Right.planted);
      assert(Math.abs(s.grade)<.001);
    }
  }
});
