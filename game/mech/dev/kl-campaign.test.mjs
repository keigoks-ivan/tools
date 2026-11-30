import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Matrix4} from 'three';
import {KL_STAGES} from '../kl/campaign.mjs';
import {buildKL} from '../kl/district.mjs';
import {prepareStages} from '../combat.js';
import {World} from '../env.js';

test('all eight campaign routes have seven reachable sectors and a convoy that resumes at checkpoints',()=>{
  const stages=prepareStages(KL_STAGES);
  assert.equal(new Set(stages.map(s=>s.route.district)).size,8);
  for(const stage of stages){
    const route=stage.route,enc=stage.enc,world=Object.create(World.prototype),root=new Group();
    Object.assign(world,{A:{},fieldRoute:route,height:()=>0,boxes:[],grid:new Map(),cellSize:60});
    buildKL(world,root);
    assert.ok(enc.len>=1500,stage.name);
    assert.equal(enc.secs.length,7);assert.deepEqual(enc.cp,[2,4,6]);
    assert.ok(enc.secs.every((s,i)=>s.waves.length && (!i || s.s>enc.secs[i-1].s)));
    assert.equal(enc.secs.at(-1).s,enc.len);
    assert.ok(root.children.length<32,stage.name+' static draw budget');
    for(let i=1;i<route.pts.length;i++){
      const [a,b]=route.pts[i-1],[x,z]=route.pts[i],steps=Math.ceil(Math.hypot(x-a,z-b)/4);
      for(let j=0;j<=steps;j++){
        const v=new Vector3(a+(x-a)*j/steps,0,b+(z-b)*j/steps);
        assert.ok(!world.collide(v,3,0),stage.name+' obstructed at '+v.toArray());
      }
    }
    const fleet=root.getObjectByName('末班車隊'),m=new Matrix4();
    assert.equal(fleet.count,4);fleet.getMatrixAt(0,m);const start=m.clone();
    world.klConvoy.update(12,0,false);fleet.getMatrixAt(0,m);assert.ok(m.equals(start));
    world.klConvoy.update(12,1,false);fleet.getMatrixAt(0,m);assert.ok(!m.equals(start));
    world.klConvoy.reset(0);fleet.getMatrixAt(0,m);assert.ok(m.equals(start));
  }
});

test('command mechs patrol open ground or air in each district and the park approach stays driveable',()=>{
  for(const stage of prepareStages(KL_STAGES)){
    const world=Object.create(World.prototype),root=new Group(),route=stage.route;
    Object.assign(world,{A:{},fieldRoute:route,height:()=>0,boxes:[],grid:new Map(),cellSize:60});
    buildKL(world,root);
    const signals=stage.enc.secs.flatMap(sec=>sec.posts??[]).filter(p=>p.call);
    assert.ok(signals.length,stage.name);
    for(const p of signals){
      assert.ok(p.call.wave.length>0 && p.call.after>4);
      for(const n of [-1,-.5,0,.5,1]){
        const pos=new Vector3(p.x+(p.slide||0)*n,p.y||0,p.z+(p.travelZ||0)*n);
        assert.ok(!world.collide(pos,2,pos.y),p.name+' obstructed at '+pos.toArray());
      }
    }
    if(route.district==='klcc'){
      assert.ok(root.getObjectByName('tasik').isMesh);
      assert.equal(root.getObjectByName('jet').count,30);
      assert.ok(root.getObjectByName('吉隆坡商業立面').geometry.index.count>1000);
      const fleet=root.getObjectByName('末班車隊'),matrix=new Matrix4(),pos=new Vector3();
      for(let i=0;i<450;i++){
        world.klConvoy.update(.5,7,true);
        for(let j=0;j<4;j++){
          fleet.getMatrixAt(j,matrix);pos.setFromMatrixPosition(matrix);
          assert.ok(!world.collide(pos,1.4,0),'bus intersects a building at '+pos.toArray());
        }
      }
    }
  }
});

test('two radio operators can both be silenced, or the survivor makes exactly one reserve call',async()=>{
  const {Encounter}=await import('../encounter.js');
  const sector=prepareStages(KL_STAGES)[1].enc.secs.find(s=>s.posts?.length===2);
  const setup=()=>{
    const sent=[],enc=Object.create(Encounter.prototype);
    Object.assign(enc,{dispatchers:sector.posts.map(station=>({label:station.name,frontActor:{station}})),state:'move',fightT:0,
      C:{lines(){},note(){}},reinforce:wave=>sent.push(wave)});
    return {enc,sent};
  };
  for(const first of [0,1]){
    const {enc,sent}=setup(),other=1-first;
    enc.dispatchers[first].dead=true;enc.updateDispatch();
    enc.state='fight';enc.updateDispatch();
    enc.fightT=3.9;enc.updateDispatch();assert.equal(sent.length,0);
    enc.fightT=4;enc.updateDispatch();enc.updateDispatch();assert.deepEqual(sent,[sector.posts[other].call.wave]);
  }
  const {enc,sent}=setup();
  enc.dispatchers.forEach(e=>e.dead=true);enc.state='fight';enc.fightT=30;enc.updateDispatch();assert.equal(sent.length,0);
  const overdue=setup();overdue.enc.state='fight';overdue.enc.fightT=40;overdue.enc.updateDispatch();assert.equal(overdue.sent.length,2);
});

test('the two bus diversions use distinct streets and opposition, then rejoin clear of buildings',()=>{
  for(const stage of KL_STAGES.filter(s=>s.route.fork)){
    const world=Object.create(World.prototype),root=new Group(),route=stage.route,fork=route.fork;
    Object.assign(world,{A:{},fieldRoute:route,height:()=>0,boxes:[],grid:new Map(),cellSize:60});
    buildKL(world,root);
    const convoy=world.klConvoy,fleet=root.getObjectByName('末班車隊'),m=new Matrix4(),pos=new Vector3(),ends=[];
    assert.equal(convoy.gates.length,2);
    for(const detour of [false,true]){
      const course=convoy.setCourse(detour);
      assert.deepEqual(course.pts[fork.via],detour?fork.alternate:route.pts[fork.via]);
      assert.equal(course.secs[fork.sector].amb,detour?fork.amb:route.secs[fork.sector].amb);
      convoy.reset(fork.sector);
      let nearest=Infinity;
      for(let i=0;i<200;i++){
        convoy.update(.35,fork.sector+1,false);
        for(let bus=0;bus<4;bus++){
          fleet.getMatrixAt(bus,m);pos.setFromMatrixPosition(m);
          assert.ok(Number.isFinite(pos.x) && !world.collide(pos,1.4,0),stage.name+' bus at '+pos.toArray());
          const [x,z]=course.pts[fork.via];nearest=Math.min(nearest,Math.hypot(pos.x-x,pos.z-z));
        }
      }
      assert.ok(nearest<14);
      convoy.reset(fork.sector+3);fleet.getMatrixAt(0,m);ends.push(m.clone());
    }
    assert.deepEqual(ends[0].elements,ends[1].elements);
  }
});

test('KL street flankers enter on opposite ground lanes and pick the open lane if one is blocked',async()=>{
  const {Encounter}=await import('../encounter.js');
  const stage=prepareStages(KL_STAGES)[0],enc=Object.create(Encounter.prototype);
  const world={height:()=>0,collide:()=>false};
  Object.assign(enc,{E:stage.enc,sec:0,C:{def:stage,world,player:{pos:new Vector3(-480,0,-160)}}});
  const v=enc.E.pts[enc.cur.at];
  const side=k=>enc.pSide({k,kind:'grunt'},enc.cur.s,v);
  assert.equal(side(0).ground,true);assert.equal(side(0).z-v.z,v.z-side(1).z);
  world.collide=p=>p.z<v.z;
  assert.ok(side(0).z>v.z);
  world.collide=()=>true;
  assert.equal(side(0),null);
});

test('Penang separates the waterfront and inland streets, and all eight chapters have overlapping waves',()=>{
  const stages=prepareStages(KL_STAGES);
  assert.equal(stages[3].route.district,'penang');assert.equal(stages.at(-1).route.district,'klcc');
  for(const stage of stages){
    const E=stage.enc;
    assert.ok(E.waveDeadline>=8 && E.waveDeadline<=14);
    assert.ok(E.over>=2 && E.secs.filter(s=>s.waves.length>=2).length>=4);
  }
  const route=stages[3].route,world=Object.create(World.prototype),root=new Group();
  Object.assign(world,{A:{},fieldRoute:route,height:()=>0,boxes:[],grid:new Map(),cellSize:60});
  buildKL(world,root);
  assert.ok(root.getObjectByName('檳城海峽')?.isMesh);
  assert.equal(root.getObjectByName('star'),undefined,'KL twin towers are absent on the island');
  assert.ok(world.support(365,160,1,4)>2,'covered ferry pier supports the mech');
  const fleet=root.getObjectByName('海峽接駁船'),matrix=new Matrix4();
  const pose=i=>{fleet.getMatrixAt(i,matrix);return matrix.clone();};
  const first=pose(0),second=pose(1);
  world.klConvoy.update(5,5,false);assert.deepEqual(pose(0),first);
  world.klConvoy.update(5,6,false);assert.notDeepEqual(pose(0),first);assert.deepEqual(pose(1),second);
  world.klConvoy.update(5,6,true);assert.notDeepEqual(pose(1),second);
  world.klConvoy.reset(0);assert.deepEqual(pose(0),first);assert.deepEqual(pose(1),second);
});

test('an active shield escort reduces damage and stagger until the player destroys it',async()=>{
  const {Combat}=await import('../combat.js');
  const C=Object.create(Combat.prototype),escort={dead:false};
  const boss={shieldEscort:escort,stag:0,stagT:0,K:{stag:500},ap:500,apMax:500,m:{impact(){}}};
  Object.assign(C,{stats:{hits:0,score:0},od:{active:true},quiet:true});
  const pos=new Vector3();
  C.damageEnemy(boss,100,60,pos,pos);assert.equal(boss.ap,465);assert.equal(boss.stag,21);
  escort.dead=true;
  C.damageEnemy(boss,100,60,pos,pos);assert.equal(boss.ap,365);assert.equal(boss.stag,81);
});
