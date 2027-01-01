import { LANES } from '../overwatch.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Models, Placer, PROPS } from '../models.js';
import { buildMap } from '../map.js';
import { Pilot } from '../player.js';
import { Solid, SURFACES } from '../kit.js';
import { CHAPTERS, ENCOUNTERS, MECH6, ASSAULTS } from '../script.js';
import { Assault } from '../assault.mjs';
import { START } from '../eye-plan.mjs';
import { createFootOperation } from '../zero-ops.mjs';
import { sweepVehiclePose } from '../ground-vehicle.mjs';

// Read the shipped geometry without a WebGL renderer or the GLB texture payloads.
let paper;
async function fixture() {
  const previous=globalThis.document,gradient={addColorStop(){}};
  const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*12}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},
    {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
  globalThis.document={createElement:()=>({width:512,height:512,getContext:()=>ctx}),fonts:{load:()=>Promise.resolve()}};
  paper=globalThis.document;
  try {
    const scene=new THREE.Scene(),solid=new Solid(),mats=Object.fromEntries(SURFACES.map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
    const models=new Models(),loader=new GLTFLoader();
    for (const id of PROPS) {
      const data=await readFile(new URL('../assets/models/'+id+'.glb',import.meta.url));
      const len=data.readUInt32LE(12),json=JSON.parse(data.subarray(20,len+20));
      json.materials=json.materials?.map(()=>({}));
      const bin=data.subarray(28+len);
      json.buffers[0].uri='data:application/octet-stream;base64,'+bin.toString('base64');
      models._add(id,(await loader.parseAsync(JSON.stringify(json),'')).scene,1);
    }
    const map=buildMap(scene,mats,solid,new Placer(models,solid));
    return {map,solid,scene};
  } finally {
    if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
  }
}
globalThis.ProgressEvent ??= class {};
const {map,solid,scene}=await fixture();
const noop=()=>{};
const player=new Pilot(solid),dt=1/60;
const input={keys:new Set(['KeyE'])};
const G={map,solid,scene,player,playerEye:new THREE.Vector3(),journeyState:{},contacts:{reset:noop},saveJourney:noop,
  nextId:1,assault:{run:()=>true,units:[]},patrols:{spawn:()=>{const e={pos:new THREE.Vector3(),lastSeen:new THREE.Vector3(),home:new THREE.Vector3(),dispose:noop,id:G.nextId++};G.enemies.push(e);return e;}},hud:{pins:[],title:noop,say:noop,note:noop},audio:{radio:noop,door:noop,explosion:noop,mechBoot:noop},
  routeObj:route=>({route}),ground:{ensureTransport:noop},shake:noop,fx:{explode:noop,flash:noop,puff:noop,flare:noop,smoke:{add:noop},sparks:{add:noop},add:{add:noop}},destruct:{explode:noop,smash:(p,d,half)=>{for(const b of solid.list)if(b.x0<p.x+.3&&b.x1>p.x-.6&&b.x1-b.x0<1&&b.z0<p.z+half&&b.z1>p.z-half)b.dead=true;},surfaces:[],debris:{spawn:noop}},camera:new THREE.PerspectiveCamera(),shieldYard:{items:[]},guard:{carry(s){this.shield=s;this.up=true;}},scout:{}};
const at=([x,z,y=0])=>new THREE.Vector3(x,y,z);
const E=id=>ENCOUNTERS.find(e=>e.id===id);

let tick=noop;
function walk(pts,label,allowed=.24) {
  for(const w of pts) {
    const [x,z,y=0]=w;
    let n=Math.ceil(player.pos.distanceTo(at(w))*15)+120;
    while (Math.hypot(player.pos.x-x,player.pos.z-z)>allowed&&--n>0) {
      tick();
      player.yaw=Math.atan2(x-player.pos.x,z-player.pos.z);
      player.update(dt,{mx:0,my:1,lookX:0,lookY:0,sprint:true});
    }
    assert(n>0&&Math.abs(player.pos.y-y)<.55,label+' → '+w+' stopped at '+player.pos.toArray());
    player.vel.set(0,0,0);
  }
}

function play(ids,chapter,start,opts={}) {
  const done=new Set(ENCOUNTERS.filter(e=>e.ch<chapter).map(e=>e.id));
  G.journeyState={...opts};G.enemies=[];
  map.journey.reset(chapter,done,G);
  tick=()=>map.journey.update(dt,G,chapter,done);
  player.reset(at(start),0);
  for(const id of ids) {
    const e=E(id),steps=e.operation?.steps(G)||[];
    if(!steps.length)walk([...(e.route||[]),e.guide],id);
    const op=e.operation&&createFootOperation(e,G,input);
    for(const [index,step]of steps.entries()) {
      if(!step.auto)walk([...(step.via||[]),step.at],id);
      const frames=step.auto?{C3:20,I2:34}[id]/dt||260:260;
      for(let i=0;i<frames&&index===op.task.index;i++){
        map.journey.update(dt,G,chapter,done);
        op.update(dt);
      }
      assert(op.task.index>index,id+' stalled '+step.label);
    }
    if(op){assert(op.done,id);op.complete();}
    done.add(id);
    map.journey.update(dt,G,chapter,done);
  }
  return done;
}

test('west workshop opens into the flats, fire stairs and diner before the alley',()=>{
  play(['A','B'],1,map.marks.start.toArray().filter((_,i)=>i!==1));
  assert(player.pos.x> -88 && player.grounded);
});
test('chapter one reaches the store via physical shutters and ticket gates',()=>{
  play(['B','B2','C','C2','C3','C4'],1,[-91.6,-91.6]);
  assert(CHAPTERS[0].end.at(player.pos));
});
test('the armoured transport can cross the industrial street continuously',()=>{
  const from={x:-37,z:-41.4,y:0,yaw:Math.PI/2};
  const result=sweepVehiclePose(solid,from,{...from,x:-7},'apc');
  assert(result.ok,JSON.stringify(result.pose));
});
test('搶到無人機後，沿街走到被撞開的北門再進商店街',()=>{
  play(['D0'],2,[-42.9,-35.4]);
  assert(G.journeyState.drone);
  G.journeyState={armor:['west','east'],heliDown:true,drone:true};
  const done=new Set(ENCOUNTERS.filter(e=>e.ch<2).map(e=>e.id).concat(['S0','S1','S2','D0','D','D1']));
  map.journey.reset(2,done,G);tick=()=>map.journey.update(dt,G,2,done);
  for(const id of ['D2','D3'])for(const s of E(id).operation.steps(G))walk([...s.via,s.at],id);
  walk([[-10,-27]],'mall');
  assert(CHAPTERS[1].end.at(player.pos));
});
test('停電醫院：拿盾牌、上二樓、穿過病房、拿鑰匙，等牆打穿再走出去',()=>{
  globalThis.document=paper;
  play(['H1','H3','H2','I0','I1','KEY','I2','I3'],3,[-10,-30]);
  delete globalThis.document;
  assert(G.journeyState.dark&&G.journeyState.wallOpen);
  assert(CHAPTERS[2].end.at(player.pos));
});
test('上橋搶車、開到貨場，走到第七機庫',()=>{
  play(['J1','J3','E0','E'],4,[-33,27]);
  walk([[28,23]],'gate');
  assert(CHAPTERS[3].end.at(player.pos));
});
test('第七機庫：追上拖車、脫鉤、解三道鎖、爬上駕駛艙，每一段都走得到、死了也接得回來',()=>{
  globalThis.document={...paper,createElementNS:()=>({addEventListener:noop,removeEventListener:noop,style:{}})};
  try {
    const bone=()=>new THREE.Group(),bones=Object.fromEntries(['torso','head','shoulderL','elbowL','handL','shoulderR','elbowR','handR'].map(k=>[k,bone()]));
    const heroRoot=new THREE.Group();heroRoot.add(bones.torso);bones.torso.add(bones.head);for(const k of 'LR'){const sh=bones['shoulder'+k],el=bones['elbow'+k],ha=bones['hand'+k];sh.position.set(k==='L'?3:-3,12,0);el.position.y=ha.position.y=-3;bones.torso.add(sh);sh.add(el);el.add(ha);}
    Object.assign(G,{hero:{root:heroRoot,bones,hatchOpen:noop},hound:{root:new THREE.Group(),animate:noop},world:{height:()=>0},diff:{dmg:1},stats:{kills:0},t:10,hurtPlayer:noop,
      fx:new Proxy({smoke:{list:[],add:noop},glow:{list:[]}},{get:(o,k)=>o[k]||noop}),audio:new Proxy({},{get:()=>noop}),hud:{...G.hud,hush:noop,marker:noop,obj:null}});
    G.spawnFoe=o=>{const e={...o,pos:new THREE.Vector3(o.x,o.y,o.z),dead:false,damage(){this.dead=true;},dispose:noop,s:{vel:new THREE.Vector3(),clampLength:noop,update:noop}};G.enemies.push(e);return e;};
    const done=new Set(ENCOUNTERS.filter(e=>e.ch<5).map(e=>e.id).concat('F')),H=map.journey.hauler;
    G.journeyState={};G.enemies=[];map.journey.reset(5,done,G);player.reset(at([33,60]),0);
    const step=()=>{G.t+=dt;map.journey.update(dt,G,5,done);player.update(dt,{mx:0,my:0,lookX:0,lookY:0});},wait=(f,s,why)=>{for(let i=0;i<s*60;i++){if(f())return;step();}assert(f(),why);};
    const foes=()=>{for(const e of G.enemies)if(e.aboard||e.type==='jeep')e.dead=true;H.queue.length=0;};
    assert.equal(H.mode,'hangar');wait(()=>H.rolling,90,'拖車沒開');
    tick=()=>{};for(let i=0;i<60*20&&H.mode==='hangar';i++){G.t+=dt;map.journey.update(dt,G,5,done);player.yaw=Math.atan2(H.tail+3-player.pos.x,68-player.pos.z);if(!player.frozen)player.update(dt,{mx:0,my:1,lookX:0,lookY:0,sprint:true});}
    assert.equal(H.mode,'ride','跑得比拖車快，跳得上去');done.add('F2');wait(()=>!player.frozen,3);
    const run=id=>{const e=E(id),op=createFootOperation(e,G,input);for(const [i,st] of e.operation.steps(G).entries()){
      if(st.auto){wait(()=>{foes();step();op.update(dt);return op.task.index>i||op.done;},40,id+st.label);continue;}
      tick=()=>{foes();map.journey.update(dt,G,5,done);};walk([...(st.via||[]),st.at],id+' '+st.label);wait(()=>{step();op.update(dt);return op.task.index>i||op.done;},4,id+st.label);
    }done.add(id);};
    run('G1');const e=E('G3'),op=createFootOperation(e,G,input),lever=e.operation.steps(G)[0];tick=()=>{foes();map.journey.update(dt,G,5,done);};walk([...[[1.95,-27.6],[1.95,-25],[-2.3,-23.4]].map(([x,z])=>[620+z,1520-x,26.75]),...lever.via,lever.at],'拉桿');wait(()=>{op.update(dt);return op.task.index===1;},4,'脫鉤');
    assert(G.journeyState.cut);wait(()=>H.heli,30,'直升機沒來');H.heli.dead=true;wait(()=>G.journeyState.shot&&!H.swat,12,'直升機沒打下來');done.add('G3');step();assert.equal(H.stage,2);
    run('G4');assert.equal(G.journeyState.claws,3);run('G5');run('G2');
    assert(player.pos.distanceTo(H.hatch)<6&&Math.abs(player.pos.y-H.hatch.y)<.2);
    for(const [ids,stage] of [[['F2'],0],[['F2','G1'],1],[['F2','G1','G3'],2],[['F2','G1','G3','G4'],3]]){const d=new Set([...done].filter(k=>!['F2','G1','G3','G4','G2'].includes(k)).concat(ids));G.enemies=[];G.journeyState={};map.journey.reset(5,d,G);assert.equal(H.stage,stage);assert(!player.frozen||stage>=0);}
    map.journey.reset(1,new Set(),G);assert.equal(H.mode,'off');assert(!H.set.root.visible);assert.equal(G.haul,null);
  } finally {delete globalThis.document;map.journey.hauler.hide(G);G.hound=G.hero=undefined;G.enemies=[];}
});

const box=(x,z,y,r)=>!solid.list.some(b=>!b.dead&&!b.noWalk&&b.x0<x+r&&b.x1>x-r&&b.z0<z+r&&b.z1>z-r&&b.y0<y+1.6&&b.y1>y+.5);
test('突擊戰：車開得過去、人站的地方是空的、機槍前後都有位子',()=>{
  const bad=new Set(),ok=(v,s)=>{if(!v)bad.add(s);};
  for(const [id,P] of Object.entries(ASSAULTS)){
    assert(P.stages.length>=2,id);assert(ENCOUNTERS.filter(e=>e.ch===P.ch).some(e=>e.operation?.steps?.(G).some(s=>s.auto&&s.label===P.obj)),id+' 沒有排進流程');
    if(P.ride)continue;
    for(const k of P.stages.flat()){
      if(k[0]==='men')for(const [type,x,z,y=0] of k[2]){if(type==='drone')continue;ok(Math.abs(solid.floorAt(x,z,y+.6)-y)<.5,`${id} ${type} ${x},${z} 地板 ${solid.floorAt(x,z,y+.6)}`);ok(box(x,z,y,.3),`${id} ${type} ${x},${z} 卡在牆裡`);}
      if(k[0]!=='truck'&&k[0]!=='tank')continue;const p=k[2];
      for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<=L;s+=1){const x=a[0]+(b[0]-a[0])*s/L,z=a[1]+(b[1]-a[1])*s/L;ok(box(x,z,0,1),`${id} ${k[0]} 在 ${x.toFixed(1)},${z.toFixed(1)} 撞到東西`);}}
    }
    if(P.gun){const [x,z,y=0]=P.gun.at,w=P.gun.yaw;ok(box(x,z,y,.5),id+' 機槍');ok(box(x-Math.sin(w)*.98,z-Math.cos(w)*.98,y,.32),id+' 射手');}
  }
  assert.deepEqual([...bad],[]);
});
test('突擊戰：一波打完換下一波，打完就結束；重來從頭打',()=>{
  const g={enemies:[],player:{pos:new THREE.Vector3(),dead:false},playerEye:new THREE.Vector3(),hud:{pins:[],say:noop,note:noop},stats:{kills:0},fx:{quality:1},audio:{}};
  g.arriveFoe=o=>{const e={...o,dead:false};g.enemies.push(e);return e;};
  const A=new Assault({G:g,scene:new THREE.Scene(),mats:{},plans:{t:{ch:1,obj:'守住',slack:0,stages:[[['men',.1,[['trooper',0,0],['trooper',1,0]]]],[['men',.1,[['trooper',0,0]]]]]}}});
  const go=(s)=>{for(let i=0;i<s*60;i++){if(A.run('t'))return true;A.update(1/60);}return false;};
  A.enter(1);assert(!go(2));assert.equal(g.enemies.length,2);assert.match(A.status,/1／2/);for(const e of g.enemies)e.dead=true;
  assert(!go(2));assert.equal(g.enemies.length,3);assert.match(A.status,/2／2/);for(const e of g.enemies)e.dead=true;assert(go(2));assert(A.run('t'));
  A.enter(1);g.enemies.length=0;assert(!go(1));assert.equal(g.enemies.length,2,'重來要重新出兵');
});

test('the garage shutter moves with its collider and follows the checkpoint on reset',()=>{
  G.journeyState={};
  map.journey.reset(1,new Set(),G);
  const panel=scene.getObjectByName('zero-工場');
  const blocks=()=>!!solid.ray(at([-77,-63,1.4]),new THREE.Vector3(0,0,1),1.4);
  assert(blocks());
  map.journey.act('garage',G);
  map.journey.update(.25,G,1,new Set());
  assert(panel.visible&&panel.position.y>0&&panel.position.y<1.4&&blocks());
  map.journey.update(.65,G,1,new Set());
  assert(!panel.visible&&!blocks());
  // 開門後存的檔：門要照樣開著，不然任務叫人走出去、門卻關死
  const opened=JSON.parse(JSON.stringify(G.journeyState));
  G.journeyState={};map.journey.reset(1,new Set(['B']),G);
  assert(panel.visible&&blocks());
  G.journeyState=opened;map.journey.reset(1,new Set(['B']),G);
  assert(!panel.visible&&!blocks());
  G.journeyState={};
  map.journey.reset(1,new Set(['B','B2']),G);
  assert(!panel.visible&&!blocks());
});

test('the hangar gate stays open when the checkpoint was saved after opening it',()=>{
  const states=[{}, {controls:{gate:true}}], open=states.map(s=>{
    G.journeyState=s;map.journey.reset(4,new Set(['J1','J3']),G);
    return !solid.ray(at([28,20.5,1.4]),new THREE.Vector3(0,0,1),2);
  });
  G.journeyState={};
  assert.deepEqual(open,[false,true]);
});

test('蒼焰砸下來的地方和重試落點，周圍都留出機甲空間',()=>{
  const buildings=solid.list.filter(b=>!b.dead&&!b.noRay&&b.y0<1.5&&b.y1>=3.35);
  for (const {x,z} of [MECH6.start,MECH6.restart,{x:START[0],z:START[1]}])
    for(const b of buildings)assert(Math.hypot(Math.max(0,b.x0-x,x-b.x1),Math.max(0,b.z0-z,z-b.z1))>4.6,`${x},${z}`);
});


test('breaking an illuminated shop sign removes just its own two triangles',()=>{
  const board=scene.getObjectByName('zero-wayfinding');
  const pos=board.geometry.attributes.position;
  const before=pos.array.slice();
  const panel=map.b.breakables.find(b=>b.mat===board.material&&b.bounds.x0< -100);
  assert.equal(panel.kind,'glass');
  panel.hide();
  const changed=pos.array.reduce((n,value,i)=>n+(value!==before[i]),0);
  assert.equal(changed,18);
});
test('突擊隊的每一段落腳點都站得下，屋頂平台上看得到',()=>{
  const eye=new THREE.Vector3(-45.7,18.07,-33.3);
  for(const lane of LANES)for(const [x,z] of lane){
    const y=solid.floorAt(x,z,.5);assert(y<.4&&!solid.pushOut(new THREE.Vector3(x,y,z),.34,y,y+1.7,.45),`${x},${z}`);
    assert(solid.sees(eye,new THREE.Vector3(x,1.5,z)),`看不到 ${x},${z}`);
  }
});
