import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {STAGE_DATA} from '../stages.js';
import {BAY,fieldHeight,fieldLayout} from '../battlefields.js';
import {buildBayCrossing} from '../airfield-bay.mjs';
import {World,FACADES} from '../env.js';

const route=STAGE_DATA[7].route;
test('第八關兩岸與水域高度固定，舊航空基地仍使用原地形',()=>{
  assert.equal(route.bayCrossing,true);
  for(const z of [-800,0,340,800])for(const sign of [-1,1]){
    assert.equal(fieldHeight(sign*220,z,'airfield',route,55),0);
    assert.equal(fieldHeight(sign*219.9,z,'airfield',route,55),-8);
  }
  assert.equal(fieldHeight(0,340,'airfield',{...route,bayCrossing:false},55),0);
  assert(BAY.bed<BAY.level&&BAY.level<0);
});

test('神戶港至西岸跑道的全程可通行，兩岸建物與海面不阻擋目標',()=>{
  const layout=fieldLayout('airfield',route);
  const world=Object.assign(Object.create(World.prototype),{fieldRoute:route,battlefield:'airfield',terrain:{height:()=>0},boxes:[],grid:new Map(),cellSize:60,cityFacadeMaterials:[]});
  const group=new Group();
  // 只接收合併網格的頂點，無須在 Node 建立畫布或載入貼圖。
  let faces=0;
  const bucket=()=>({p:[],quad(a,b,c,d,n){
    for(const p of [a,b,c,d,n])assert(p.every(Number.isFinite));
    faces++;
  }});
  const site=world.baySite=buildBayCrossing(world,group,layout.structures,{bucket,box(){},walls(){},architecture(){},put(){},facades:FACADES,rng:()=>()=>.45});
  assert(site.buildings.length>95);
  assert(faces>1000 && faces<12000);
  const sea=group.getObjectByName('kobe-bay');
  assert.equal(sea.position.y,-1.5);
  assert.equal(sea.geometry.index.count,6);
  assert.equal(world.height(0,340),BAY.bed);
  assert.equal(world.height(-220,340),0);
  for(const s of layout.structures){
    const w=(s.width||30)/2,d=(s.depth||32)/2;
    if(s.target)assert(!world.boxes.some(b=>s.x+w>b.x0&&s.x-w<b.x1&&s.z+d>b.z0&&s.z-d<b.z1),s.name);
    world.addCollider({x0:s.x-w,x1:s.x+w,z0:s.z-d,z1:s.z+d,top:20});
  }
  for(let i=1;i<route.pts.length;i++){
    const [a,b]=route.pts[i-1],[x,z]=route.pts[i],n=Math.ceil(Math.hypot(x-a,z-b)/2);
    for(let j=0;j<=n;j++){
      const p=new Vector3(a+(x-a)*j/n,0,b+(z-b)*j/n);
      assert(!world.collide(p,12,0),'第 '+i+' 段動線受阻');
    }
  }
  for(let z=-750;z<=750;z+=8)assert(!world.collide(new Vector3(-420,0,z),42,0),'跑道有障礙物');
  site.dispose();
});
