import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {IKARUGA_STAGES} from '../ikaruga/campaign.mjs';
import {buildTokyo} from '../ikaruga/tokyo.mjs';
import {World} from '../env.js';
import {parse,Encounter,pointAt} from '../encounter.js';
import {fieldHeight} from '../battlefields.js';

const tokyo=IKARUGA_STAGES.slice(0,6);
function build(stage){
  const route=stage.route,world=Object.create(World.prototype),group=new Group();
  Object.assign(world,{A:{},fieldRoute:route,height:(x,z)=>fieldHeight(x,z,'tokyo',route),boxes:[],grid:new Map(),cellSize:60,battlefield:'tokyo'});
  buildTokyo(world,group);
  return {world,group,traffic:world.tokyoTraffic};
}

test('東京六區路面淨空，進場地點、判定高度、檢查點與呼援隊列一致',()=>{
  for(const stage of tokyo){
    const r=stage.route,E=parse(r,1),{world,traffic,group}=build(stage);
    assert.equal(new Set(r.advance).size,E.secs.length);
    assert(E.secs.some(c=>c.through));
    assert(E.secs.some(c=>c.posts?.some(p=>p.call)));
    assert(group.getObjectByName('東京・接地陰影'));
    assert.equal(group.getObjectByName('東京・mark').geometry.index.count,6);
    for(let s=0;s<=E.len;s+=3){
      const {x,z}=pointAt(E,s),y=world.support(x,z,1,3);
      assert(y>=0 && !world.collide(new Vector3(x,y,z),3,y),r.district+' '+s);
    }
    for(const c of E.secs){
      assert.equal(c.advance,r.advance[c.i]);
      if(c.through)assert(!c.posts&&!c.boss&&!c.strike);
      if(c.flight)assert(c.altitude>0&&c.altitude<100);
      for(const post of c.posts||[])if(post.call){
        assert(!c.strike&&!c.through);
        assert(post.call.wave.length&&post.call.after>0);
      }
    }
    const hull=traffic.root.children[0];
    for(const cp of E.cp){
      traffic.reset(cp);const saved=hull.instanceMatrix.array.slice();
      assert(saved.every(Number.isFinite));
      for(let i=0;i<45;i++)traffic.update(.05,cp+1,false);
      traffic.reset(cp);
      assert.deepEqual(hull.instanceMatrix.array,saved);
    }
  }
});

test('閘門升起後三號艇才到，重試時閘板與回訊窗同步回到檢查點',()=>{
  const {group,traffic}=build(tokyo[0]),gate=group.getObjectByName('扇橋閘門・東扉');
  const pose=new Matrix4();
  traffic.reset(3);
  assert.equal(gate.position.y,0);
  for(let i=0;i<260;i++){
    traffic.update(.05,4,false);traffic.root.children[0].getMatrixAt(0,pose);
    if(Math.abs(pose.elements[12]-53)<4)assert(gate.position.y>=9.7);
  }
  assert(pose.elements[12]>80);
  traffic.reset(3);assert.equal(gate.position.y,0);
  const river=build(tokyo[1]),lamps=river.group.getObjectByName('佃・四船回訊');
  assert.equal(river.traffic.root.children[0].count,4);
  let previous=0;
  for(const sec of [2,3,5,6]){
    river.traffic.reset(sec);
    const lit=lamps.instanceColor.array.filter(v=>v>1).length;
    assert(lit>previous);previous=lit;
  }
  river.traffic.reset(0);assert(!lamps.instanceColor.array.some(v=>v>1));
});

test('豐洲的第二台抄錄機會接替第一台，也可以截斷兩路增援',()=>{
  const pair=parse(tokyo[2].route,3).secs[4].posts;
  for(const cancel of [false,true]){
    const sent=[];
    const actors=pair.map(station=>({frontActor:{station}}));
    const e={dispatchers:actors,C:{note(){},lines(){}},state:'fight',fightT:1,reinforce:wave=>sent.push(wave)};
    actors[0].dead=true;
    Encounter.prototype.updateDispatch.call(e);
    assert.deepEqual(sent,[]);
    e.fightT=5;actors[1].dead=cancel;
    Encounter.prototype.updateDispatch.call(e);
    Encounter.prototype.updateDispatch.call(e);
    assert.deepEqual(sent,cancel?[]:[pair[1].call.wave]);
  }
});
