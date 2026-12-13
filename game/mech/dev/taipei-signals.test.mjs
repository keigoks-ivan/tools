import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {prepareStages} from '../combat.js';
import {Encounter} from '../encounter.js';
import {TAIPEI_STAGES} from '../taipei/campaign.mjs';
import {FalconCombat} from '../taipei/falcon.mjs';
import {installFerries} from '../taipei/district.mjs';
import {installReplyLights} from '../taipei/xinyi.mjs';

const stages=prepareStages(TAIPEI_STAGES);
test('each Rain Line chapter advances to named locations, without skipping targets in running fights',()=>{
  for(const {route,enc} of stages){
    assert.equal(new Set(route.advance).size,enc.secs.length);
    assert.ok(enc.secs.some(c=>c.through||c.posts?.length||c.boss?.post||c.flight));
    for(const c of enc.secs){
      assert.match(c.advance,/\p{Script=Han}/u);
      assert.ok(c.s>0 && Number.isFinite(c.s));
      if(c.through)assert.ok(!c.last&&!c.targets&&!c.posts&&!c.boss&&c.waves.length===1);
      if(c.flight)assert.ok(c.altitude>0&&c.altitude<100);
    }
  }
  const river=stages[1].enc;
  assert.equal(river.secs.findIndex(s=>s.releaseFerry)+1,river.cp.at(-1));
  assert.ok(river.secs.at(-1).altitude>57);
  assert.ok(river.secs.at(-1).boss.post.air);
});

test('Guandu, Qingtiangang and Xinyi cannot be cleared by walking under airborne gates',()=>{
  for(const {enc:E} of stages)for(const c of E.secs.filter(s=>s.flight)){
    const {x,z}=E.pts[c.at],player={pos:new THREE.Vector3(x,140,z),flying:false};
    const e=Object.assign(Object.create(Encounter.prototype),{
      E,sec:c.i,baseRoute:E,state:'move',prog:c.s,travel:c.s,tg:[],mine:[],queue:[],C:{world:{height:()=>140},player,enemies:[]},
      ambush(){this.state='fight';},
    });
    e.update(.016);assert.equal(e.state,'move');
    player.flying=true;player.pos.y+=c.altitude-1;e.update(.016);assert.equal(e.state,'move');
    player.pos.y++;e.update(.016);assert.equal(e.state,'fight');
  }
});

test('only Taipei relay strikes recharge the array, and light banks restore from a checkpoint',()=>{
  const group=new THREE.Group();
  const lights=installReplyLights(group,{piece(){},course(){},trim:null,paint:x=>x});
  const [strip]=group.children;
  const lit=()=>Array.from({length:7},(_,i)=>strip.instanceColor.getY(i)>1).filter(Boolean).length;
  lights.set(0);assert.equal(lit(),0);
  const c=Object.create(FalconCombat.prototype);
  Object.defineProperty(c,'def',{value:{battlefield:'taipei'}});
  Object.assign(c,{world:{replyLights:lights},cannon:{cd:.1},note(){}});
  const relay=stages.at(-1).enc.secs[1];
  c.reconnect(relay,2);assert.equal(c.cannon.cd,.6);assert.equal(lit(),1);
  c.reconnect({},3);assert.equal(c.cannon.cd,.6);
  c.reconnect(relay,7);assert.equal(c.cannon.cd,1);assert.equal(lit(),3);
  lights.set(14);assert.equal(lit(),7);
  lights.set(12);assert.equal(lit(),6);
  lights.set(0);assert.equal(lit(),0);
  c.def.battlefield='kl';c.cannon.cd=.22;c.reconnect(relay,2);
  assert.equal(c.cannon.cd,.22);assert.equal(lit(),0);
});

test('red pilot boat casts off past the empty boat, passes between the piers and resets the wake',()=>{
  const group=new THREE.Group(),world={};
  installFerries(group,world);
  assert.equal(group.children.length,3);
  const [active,empty,wake]=group.children,mooring=active.position.clone();
  const {tick,reset}=world.taipeiRiver;
  tick(12,false);assert.equal(active.position.x,mooring.x);assert.equal(wake.visible,false);
  for(let i=0;i<20;i++){
    tick(1,true);
    assert.ok(active.position.distanceTo(empty.position)>12);
    if(Math.abs(active.position.x-481)<12)assert.ok(active.position.z>211&&active.position.z<338);
  }
  assert.ok(active.position.x>481&&wake.visible);
  reset(true);assert.ok(active.position.x>mooring.x);
  reset(false);assert.equal(active.position.x,mooring.x);assert.equal(wake.visible,false);
});
