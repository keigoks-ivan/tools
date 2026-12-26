import test from 'node:test';
import assert from 'node:assert/strict';
import {STAGE_DATA} from '../stages.js';
import {BAY,inBay,routeDistance} from '../battlefields.js';
import {BAYSIDE,BAYSIDE_TARGETS,baysidePlan} from '../bayside.mjs';
import {RUNWAY} from '../runway.mjs';
import {World} from '../env.js';

const route=STAGE_DATA[7].route;
test('航道與兩岸高度固定，只有第八關的長街有海床',()=>{
  const world=Object.assign(Object.create(World.prototype),{baySite:{},terrain:{height:()=>0}});
  for(const z of [-600,0,340,800])for(const s of [-1,1]){
    assert.equal(world.height(s*BAY.shore,z),0);
    assert.equal(world.height(s*(BAY.shore-.1),z),BAY.bed);
  }
  assert.equal(world.height(0,BAY.z0),0);
  world.baySite=null;assert.equal(world.height(0,340),0);
  assert(BAY.bed<BAY.level&&BAY.level<0);
});

test('任務目標都有對應設施，離行進路線夠遠',()=>{
  const goals=route.secs.flatMap(s=>s.targets||[]);
  for(const t of goals){
    const S=BAYSIDE_TARGETS.find(b=>Math.abs(b.x-t.x)<b.w/2&&Math.abs(b.z-t.z)<b.d/2);
    if(!S)assert.equal(t.name,'封鎖控制樓');
    else {
      for(const x of [S.x-S.w/2,S.x+S.w/2])for(const z of [S.z-S.d/2,S.z+S.d/2]){assert(routeDistance(x,z,route.pts)>14,t.name);assert(!inBay(x,z));}
    }
    assert(t.x>BAYSIDE.bounds.x0&&t.x<BAYSIDE.bounds.x1&&t.z>BAYSIDE.bounds.z0&&t.z<BAYSIDE.bounds.z1);
  }
  assert.equal(goals.length,BAYSIDE_TARGETS.length+1);
});

test('街區只蓋在東岸與機場邊緣，航道、跑道與推進路線留空',()=>{
  const plan=baysidePlan();
  for(const [i,j] of plan.cells){
    const x=(i+.5)*120,z=(j+.5)*120;
    assert(Math.abs(x)>BAY.shore&&(x>0||z<-240),'街廓落在航道或停機坪');
  }
  for(let x=RUNWAY.x0;x<=RUNWAY.x1;x+=20)assert(!inBay(x,RUNWAY.z)&&plan.reserve(x-1,x+1,RUNWAY.z-1,RUNWAY.z+1));
  for(let z=-600;z<200;z+=50)assert(plan.reserve(-1,1,z,z+1));
});
