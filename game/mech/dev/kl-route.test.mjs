import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {KL_STAGES} from '../kl/campaign.mjs';
import {buildKL} from '../kl/district.mjs';
import {parse} from '../encounter.js';
import {World} from '../env.js';
import {ConvoyRun} from '../kl/convoy-run.mjs?v=1';
import {PLANS} from '../kl/convoy-stages.mjs?v=1';
import {linkKey,streetMap} from '../kl/convoy-map.mjs?v=1';

function build(route){
  const world=Object.create(World.prototype),root=new Group();
  Object.assign(world,{A:{},fieldRoute:route,height:()=>0,boxes:[],grid:new Map(),cellSize:60});
  buildKL(world,root);
  return {root,world,convoy:world.klConvoy};
}

test('eight routes name each point, keep multiple wave battles and allow strike or rolling sections',()=>{
  let paths=0;
  for(const [i,{route}] of KL_STAGES.entries()){
    const {convoy}=build(route);
    for(const alternate of route.fork?[false,true]:[false]){
      const course=convoy.setCourse(alternate),{secs}=parse(course,i+1);
      assert.equal(new Set(secs.map(s=>s.advance)).size,7);
      assert.ok(secs.every(s=>s.advance && !s.hold && (!s.altitude||s.flight)));
      assert.ok(secs.some(s=>s.strike && s.boss));
      assert.ok(secs.filter(s=>!s.through&&!s.strike&&s.waves.length>=2).length>=4,route.district);
      for(const s of secs.filter(s=>s.through)){
        assert.equal(s.waves.length,1);
        assert.ok(!s.posts && !s.boss);
      }
      if(alternate){
        const fork=route.fork;
        assert.equal(secs[fork.sector].advance,fork.detour);
        assert.notDeepEqual(course.secs[fork.sector+1],route.secs[fork.sector+1]);
        assert.notDeepEqual(course.secs.at(-1).boss,route.secs.at(-1).boss);
        assert.deepEqual(convoy.setCourse(false),route);
      }
      paths++;
    }
  }
  assert.equal(paths,8);   // 岔路改由任務裡的選路處理
});

test('all four buses steer around corners without snapping and stay clear of buildings on all eight paths',()=>{
  const mat=new Matrix4(),pos=new Vector3();
  for(const {route} of KL_STAGES){
    const {root,world,convoy}=build(route),fleet=root.getObjectByName('末班車隊');
    const previous=[];
    for(const alternate of route.fork?[false,true]:[false]){
      convoy.setCourse(alternate);convoy.reset(0);
      for(let i=0;i<1700;i++){
        convoy.update(.10,7,true);
        for(let bus=0;bus<4;bus++){
          fleet.getMatrixAt(bus,mat);pos.setFromMatrixPosition(mat);
          const heading=Math.atan2(mat.elements[2],mat.elements[0]),diff=heading-previous[bus];
          assert.ok(Number.isFinite(heading) && (!i||Math.abs(Math.atan2(Math.sin(diff),Math.cos(diff)))<.24),route.district);
          assert.ok(!world.collide(pos,1.4,0),route.district);
          previous[bus]=heading;
        }
      }
    }
  }
});

test('traffic signals and moving monorail rewind with the campaign checkpoint without extra lights',()=>{
  const {root,convoy}=build(KL_STAGES[5].route);
  const train=root.getObjectByName('train'),start=train.position.x,signals=root.getObjectByName('signal');
  const first=signals.instanceColor.array.slice();
  convoy.update(1,2,false);
  assert.notEqual(train.position.x,start);
  assert.notDeepEqual(signals.instanceColor.array,first);
  convoy.reset(0);
  assert.equal(train.position.x,start);
  assert.deepEqual(signals.instanceColor.array,first);
  root.traverse(node=>assert.ok(!node.isLight));
});

test('任務可以走的街都沒有柱子或攤位擋住巴士，每段終點仍然開得到',()=>{
  for(const {route} of KL_STAGES){
    const {world}=build(route),P=PLANS[route.district],open=streetMap(route.district),shut=new Set();
    const probe={C:{world}};
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)for(const m of open.near([i,j]))if(ConvoyRun.prototype.jammed.call(probe,[i,j],m))shut.add(linkKey([i,j],m));
    const map=streetMap(route.district,shut);
    let at=P.start;for(const L of P.legs){if(L.type==='drive'){assert.ok((map.reach(L.to).get(at.join())??99)<=8,`${route.district} ${L.name} 封住 ${shut.size}`);at=L.to;}if(L.type==='boss')assert.ok(map.near(at).some(n=>n.join()===L.exit.join()),route.district+' 出口');}
    assert.ok(shut.size<=22,`${route.district} 封住 ${shut.size}`);
  }
});
