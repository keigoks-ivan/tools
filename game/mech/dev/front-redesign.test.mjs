import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { HillsideFront } from '../hillside-front.mjs';
import { buildHillside } from '../hillside-art.mjs';
import { hx } from '../hillside-layout.mjs';
import { LandingFront } from '../landing-front.mjs';
import { BREAK_IN } from '../landing-ingress.mjs';
import { BASE_OPS } from '../base-layout.mjs';
import { HarborAirBattle } from '../harbor-air.mjs';
import { CODA_CHASE, codaStations } from '../harbor-coda.js';

const silent=()=>{};
function fixture(){
  const world={height:()=>0,support:()=>0,addCollider:silent,collide:()=>false};
  const player={pos:new Vector3(),ap:2000,apMax:9000};
  return {world,player,say:silent,note:silent,lines:silent,audio:{alert:silent,ui:silent},rifle:{mag:48},msl:{locks:[]},
    missiles:[],stopShield:silent,cannon:{},spawn:()=>({m:{animate:silent},stagT:0})};
}
const friend=()=>({entity:{},pos:new Vector3(),goal:new Vector3(),weapon:{},ap:1500,maxAP:3500});
test('守水塔的決定會改派斑鳩，只有整段未失守的北翼能讓醫療組回復車隊',()=>{
  const C=fixture(),root=new Group(),site=C.world.hillsideSite=buildHillside(C.world,root);
  const car=root.getObjectByName('山麓醫療纜車');
  for(const [side,breached,integrity] of [[0,false,2],[1,false,3],[1,true,2]]){
    const f=new HillsideFront(C,{sec:3});
    f.tanks=[friend(),friend()];f.wing=friend();f.integrity=2;
    f.stepBattle=()=>true;
    site.reset(3);f.startLine(3);
    const [post,other]=[f.posts[side],f.posts[1-side]];
    C.player.pos.set(post.x,0,post.z);
    f.update(.3);assert.equal(f.leadPost,side);
    assert(Math.abs(f.wing.goal.z-other.z)<9);
    site.update(10);assert.equal(car.position.x<hx(480),side===1);
    if(breached){
      const enemy={...friend(),entity:{},post:1,active:true,marchSpeed:10};
      enemy.pos.copy(C.player.pos);
      f.react(enemy);assert(enemy.through);
      site.update(15);assert.equal(car.position.x,hx(486));
    }
    f.reinforcements.pending.length=0;f.echelon=3;f.pressure();
    assert.equal(C.cp.sec,4);assert.equal(C.cp.integrity,integrity);
  }
  site.dispose();
});

test('赤嶺在半血時只換翼一次，改從另一側突破',()=>{
  const C=fixture();C.world.hillsideSite={signal:silent};
  const f=new HillsideFront(C,{sec:5});
  f.tanks=[friend(),friend()];f.wing=friend();f.startLine(5);f.deploy(f.posts[0]);
  const boss={...friend(),boss:true,entity:{ap:1000},active:true,post:0,marchSpeed:10};
  f.react(boss);f.react(boss);
  assert.equal(boss.post,1);assert.equal(boss.marchSpeed,16.5);assert.equal(boss.route[0].z,f.posts[1].z);
});

test('登陸後越頂需依序飛過兩地，地面車隊與空中調度干擾都能從指揮庭重試',()=>{
  for(const air of [false,true]){
    const C=fixture(),f=new LandingFront(C,{sec:2}),[road,crane,gate]=BREAK_IN;
    const setup=g=>{g.unit=friend;g.ikaru=friend();g.hayabusa=friend();};
    setup(f);f.enterLink();
    function go(o,h){C.player.pos.set(o.x,h,o.z);C.player.grounded=!C.player.flying;f.advanceLink(C.player.pos);}
    C.player.flying=true;go(road,12);assert.equal(f.phase,'link');
    go(gate,60);assert.equal(f.phase,'link');
    go(crane,34);assert.equal(f.phase,'link');
    if(air){
      go(crane,74);assert.equal(f.phase,'overflight');
      C.player.flying=false;go(gate,49);assert.equal(f.phase,'overflight');
      C.player.flying=true;go(gate,49);
    }else {C.player.flying=false;go(road,0);}
    assert.equal(f.wave,air?2:1);assert.equal(Boolean(f.armor),!air);
    assert.equal(C.cp.approach,air?'air':'column');
    const hq=BASE_OPS.at(-1);
    f.secured=BASE_OPS.slice(0,-1).map(op=>op.id);
    f.saveBase(10,hq.point[0],hq.point[1]-31,true);
    const replay=new LandingFront(C,{sec:10});
    replay.site={};setup(replay);replay.begin();
    assert.equal(Boolean(replay.armor),!air);
    assert.equal(replay.boss.entity.bossName,'基地司令機・白夜');
    const initial=replay.reinforcements.pending.length;
    replay.boss.entity.ap=1500;replay.baseUpdate();
    assert.equal(replay.reinforcements.pending.length-initial,air?0:6);
  }
});

test('港區追擊必須逐段飛越並擊退攔截隊，提前經過或只清敵不能跳段',()=>{
  const combat=fixture(),{player,world}=combat;
  const root=new Group(),site=codaStations(root,world);
  site.show(2,false);
  const make=()=>new HarborAirBattle({combat,player,world,route:CODA_CHASE});
  const air=make();
  air.start();air.interceptors.forEach(e=>e.dead=true);
  assert.equal(air.update(),'pursuit');
  for(const [i,point] of CODA_CHASE.entries()){
    assert.equal(air.leg,i);assert.equal(air.startBoss(),null);assert.equal(air.interceptors.length,2);
    const retry=make();assert(retry.startPursuit(i));assert.equal(retry.beacon,point);
    assert.equal(retry.startPursuit(i+1),false);
    player.pos.set(point.x,point.height,point.z);player.flying=false;
    site.track(air.beacon,player);air.update();assert.equal(air.linked,false);
    player.flying=true;player.pos.y+=37;
    if(i===0)air.interceptors.forEach(e=>e.dead=true);
    air.update();assert.equal(air.beacon,point);
    player.pos.y=point.height;air.update();assert.equal(player.en,100);
    if(i!==0){
      assert(air.interceptors.every(e=>e.stagT>=3));assert.equal(air.beacon,null);
      air.interceptors.forEach(e=>e.dead=true);air.update();
    }
  }
  assert.equal(air.status,'awaitingBoss');assert(air.startBoss());
  assert.equal(air.status,'boss1');site.track(air.beacon,player);site.hide();assert(!root.children[0].visible);
});

test('山線與港區天線沿用靜態繪製，計入實例後仍維持輕量',()=>{
  for(const [kind,limit,meshes] of [['hill',235000,56],['air',5600,43]]){
    const root=new Group(),world=fixture().world;
    const site=kind==='hill'?buildHillside(world,root):codaStations(root,world);
    let triangles=0,count=0;
    root.traverse(o=>{
      assert(!o.isLight);
      if(!o.isMesh)return;
      count++;
      const g=o.geometry;
      assert(g.attributes.position.array.every(Number.isFinite),o.name);
      triangles+=(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
    });
    assert(triangles<limit,kind+' '+triangles);
    assert(count<=meshes,kind+' '+count);
    if(kind==='air')assert(root.getObjectByName('mast')?.castShadow);
    else assert(root.getObjectByName('kobe-autumn-trees')?.isInstancedMesh);
    site.dispose?.();
  }
});
