import test from 'node:test';
import assert from 'node:assert/strict';
import { createFootOperation } from '../zero-ops.mjs';
import { ENCOUNTERS } from '../script.js';
import { watchLog,logPanel } from '../watch-log.mjs';

function setup(id,story={}){
  const e=ENCOUNTERS.find(e=>e.id===id),events=[];
  const input={touch:{},keys:new Set()},noop=()=>{};
  const G={journeyState:story,map:{journey:{operate:noop,act:event=>events.push(event)},targets:{}},
    hud:{pins:[],say:noop,note:noop},player:{pos:{}},saveJourney:noop,routeObj:()=>({}),audio:{radio:noop,door:noop}};
  return {e,G,input,events};
}

test('legacy work and result checkpoints resume the original event once and preserve the selected route',()=>{
  for(const [id,event] of [['C3','railSupply'],['D3','dispatch'],['I1','nurseCall'],['J3','split'],['G3','east'],['G4','lift']]){
    const {e,G,input,events}=setup(id),steps=e.operation.steps(G);
    const i=steps.findIndex(step=>step.event===event);
    assert(i>=0);
    const s=G.journeyState;
    s.work={encounter:id,label:steps[i].label,selected:'alternate',data:{round:1}};
    if(id==='I1')s.work.result={flags:{silentExit:true}};
    const op=createFootOperation(e,G,input);
    op.update(.01);
    assert.equal(op.task.index,i+1);
    assert.deepEqual(events,[event]);
    assert(!s.work);
    if(id==='I1')assert(s.silentExit);
    if(id==='J3'){op.complete();assert.equal(s.convoyRoute,'alternate');}
  }
});

test('a single interaction or a destroyed target immediately opens the convoy route',()=>{
  for(const key of ['KeyE','Tlock','alternate']){
    const {e,G,input,events}=setup('J3');
    G.player.pos={x:-19.5,y:6,z:41.3};
    input.pressed=k=>k===key;
    if(key==='alternate')G.map.targets.jamC={obj:{alive:false}};
    const op=createFootOperation(e,G,input);
    op.update(.01);
    assert(op.done);
    op.complete();
    assert.deepEqual(events,['split']);
    assert.equal(G.journeyState.convoyRoute,key==='alternate'?'alternate':'manual');
  }
});

test('foreground play log excludes pauses and idle time, and preserves previous chapters on resume',()=>{
  let saved;
  const log=watchLog(()=>saved,rows=>{saved=JSON.parse(JSON.stringify(rows));});
  log.start(false,0);
  for(let i=1;i<=60;i++)log.tick(i*1000,1,'operation',false);
  log.tick(65000,1,'travel',true);
  log.tick(66000,1,'combat',true);
  log.tick(67000,1,null,true);
  log.flush();log.start(true,90000);log.tick(91000,2,'rescue',true);
  assert.deepEqual(log.rows[0],{travel:0,operation:45,combat:1,rescue:0});
  assert.match(logPanel(log,2),/本輪累計 0 分 47 秒/);
  log.start(false,100000);
  assert.equal(log.rows[1].rescue,0);
});

test('supply traffic restores the bay at the saved height and lights only the available route',async()=>{
  const THREE=await import('three');
  const {Solid,SURFACES}=await import('../kit.js');
  const {createIndustrialDistrict}=await import('../industrial-district.mjs');
  const mats=Object.fromEntries([...SURFACES,'lamp','hazard','paint','painted','paint2','void'].map(k=>[k,new THREE.MeshStandardMaterial()]));
  const solid=new Solid(),root=new THREE.Group(),district=createIndustrialDistrict(root,solid,mats);
  const s={breach:'street'},done=new Set(),G={journeyState:s,player:{pos:new THREE.Vector3(5,0,-42)},ground:{}};
  district.reset(G,done);
  const deck=root.getObjectByName('荷役車・昇降台'),guide=root.getObjectByName('東側車庫・誘導灯');
  const high=deck.position.y;
  assert.equal(guide.visible,false);
  s.reliefTow=true;
  district.update(.5,G,done);
  assert(deck.position.y<high);
  const partial=deck.position.y;
  district.update(1,G,done);
  const low=deck.position.y;
  assert(low<partial);
  assert.equal(guide.visible,false);
  s.reliefRail=true;
  district.reset(G,done);
  assert.equal(deck.position.y,low);
  assert.equal(guide.visible,true);
  s.reliefTow=s.reliefRail=false;
  district.reset(G,done);
  assert.equal(deck.position.y,high);
  assert.equal(guide.visible,false);
});
