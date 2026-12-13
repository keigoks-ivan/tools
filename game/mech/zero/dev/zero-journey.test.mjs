import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Models, Placer, PROPS } from '../models.js';
import { buildMap } from '../map.js';
import { Pilot } from '../player.js';
import { Solid, SURFACES } from '../kit.js';
import { CHAPTERS, ENCOUNTERS, MECH6 } from '../script.js';
import { createFootOperation } from '../zero-ops.mjs';
import { sweepVehiclePose } from '../ground-vehicle.mjs';

// Read the shipped geometry without a WebGL renderer or the GLB texture payloads.
async function fixture() {
  const previous=globalThis.document,gradient={addColorStop(){}};
  const ctx=new Proxy({measureText:s=>({width:String(s).length*12}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},
    {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
  globalThis.document={createElement:()=>({width:512,height:512,getContext:()=>ctx}),fonts:{load:()=>Promise.resolve()}};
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
  nextId:1,patrols:{spawn:()=>{const e={pos:new THREE.Vector3(),lastSeen:new THREE.Vector3(),home:new THREE.Vector3(),dispose:noop,id:G.nextId++};G.enemies.push(e);return e;}},hud:{pins:[],title:noop,say:noop,note:noop},audio:{radio:noop,door:noop,explosion:noop,mechBoot:noop},
  routeObj:route=>({route}),ground:{ensureTransport:noop},shake:noop,fx:{explode:noop}};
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
      const frames=id==='C3'&&step.auto?20/dt:260;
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
  play(['B','B2','C','C2','C3'],1,[-91.6,-91.6]);
  walk([[-48.4,-42],[-52,-42]],'store');
  assert(CHAPTERS[0].end.at(player.pos));
});
test('the armoured transport can cross the industrial street continuously',()=>{
  const from={x:-37,z:-41.4,y:0,yaw:Math.PI/2};
  const result=sweepVehiclePose(solid,from,{...from,x:-7},'apc');
  assert(result.ok,JSON.stringify(result.pose));
});
test('the northern arcade and the workshop offer different traversable routes',()=>{
  for(const start of [[-33,-30],[-33.3,-50.5]]) {
    play(['D','D1','D2','D3'],2,start,{breach:start[0]===-33?'arcade':'factory'});
    walk([[-10,-27]],'mall');
    assert(CHAPTERS[1].end.at(player.pos));
  }
});
test('the checkpoint booth and the vehicle route lead into the mall',()=>{
  play(['D1','D2','D3'],2,[-9,-39.5],{breach:'vehicle',crossed:true});
  walk([[-10,-27]],'mall');
  assert(CHAPTERS[1].end.at(player.pos));
});
test('transfer to Kitano, hospital upper ward and pursuit return to street level',()=>{
  play(['H1','H3','H2','I0','I1','KEY','I2'],3,[-10,-30]);
  assert(G.journeyState.returned&&G.journeyState.clinic);
  assert(CHAPTERS[2].end.at(player.pos));
});
test('bridge, ramp and service yard lead to hangar gate',()=>{
  play(['J1','J3','J4','J2','E0','E'],4,[-33,27]);
  walk([[28,23]],'gate');
  assert(CHAPTERS[3].end.at(player.pos));
});
test('lift carries the pilot and remains docked on reload',()=>{
  const done=play(['F','F2','G1','G3','G4','G2'],5,[28,14]);
  assert(map.journey.docked&&!player.frozen);
  map.journey.reset(5,done,G);
  assert.equal(solid.floorAt(16.5,85,13),12.4);
  walk([[40,98.3,12.4]],'hatch');
  assert(player.pos.distanceTo(map.marks.hatch)<3);
});

test('the garage shutter moves with its collider and closes on checkpoint reset',()=>{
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
  map.journey.reset(1,new Set(['B']),G);
  assert(panel.visible&&blocks());
  map.journey.reset(1,new Set(['B','B2']),G);
  assert(!panel.visible&&!blocks());
});
test('the fork records which entrance the pilot actually used, including a mounted crossing',()=>{
  for(const [branch,route]of [['factory',[[-43,-42],[-41.6,-46],[-33.3,-46],[-33.3,-50.5]]],['arcade',[[-43,-42],[-41.6,-37.5],[-33,-37.5],[-33,-30]]],['vehicle',[]]]){
    G.journeyState={};
    G.ground.occupied=false;
    const done=new Set();
    map.journey.reset(2,done,G);player.reset(map.marks.ch2,Math.PI/2);
    const op=createFootOperation(E('D0'),G,input);
    tick=()=>{map.journey.update(dt,G,2,done);op.update(dt);};
    if(route.length)walk(route,branch);
    else{
      G.ground.vehicle={id:'zero-breach'};G.ground.occupied=true;
      player.pos.set(-9,0,-41.4);
      map.journey.update(dt,G,2,done);G.ground.occupied=false;
      assert(G.journeyState.crossed);
    }
    op.update(dt);assert(op.done);op.complete();
    assert.equal(G.journeyState.breach,branch);
  }
});
test('reloading after verifying the Kitano ledger keeps the shuttle and does not repeat the visit',()=>{
  const done=new Set(ENCOUNTERS.filter(e=>e.ch<3).map(e=>e.id));
  G.journeyState={kitano:true,returned:false,clinic:true};
  map.journey.reset(3,done,G);
  const [x,y,z]=map.kitano.routes.kazamidori.at(-1);
  player.reset(new THREE.Vector3(x,y,z),0);
  const op=createFootOperation(E('H1'),G,input);
  const van=scene.getObjectByName('zero-救護車');
  const station=scene.getObjectByName('zero-北野接應站');
  tick=()=>map.journey.update(dt,G,3,done);tick();
  assert(van.visible&&station.visible&&station.position.distanceTo(player.pos)<2);
  const steps=E('H1').operation.steps(G);
  assert.equal(steps[0].event,'return');
  walk([...steps[0].via,steps[0].at],'shuttle');
  for(let i=0;i<50;i++)op.update(dt);
  assert(G.journeyState.returned&&!station.visible);
  assert.equal(E('H1').operation.steps(G).length,1);
});
test('a remote bridge release leaves the yard gate to be operated by hand',()=>{
  G.journeyState={};
  map.journey.reset(4,new Set(),G);
  const jam=map.targets.jamC;
  const prev=jam.obj;
  try{
    jam.obj={alive:false};
    player.reset(at([-30.75,41,6]),0);
    const op=createFootOperation(E('J3'),G,input);
    op.update(dt);assert(op.done);op.complete();
    assert.equal(G.journeyState.convoyRoute,'alternate');
    assert.equal(E('E').operation.steps(G)[0].event,'gate');
    assert(E('E').operation.steps(G)[0].use>0);
    G.journeyState.convoyRoute='manual';
    assert.equal(E('E').operation.steps(G)[0].use,undefined);
  }finally{jam.obj=prev;}
});

test('if the pilot falls after the lift, the old stairs still reach the hatch',()=>{
  const done=new Set(ENCOUNTERS.filter(e=>e.id!=='G2').map(e=>e.id));
  G.journeyState={};
  map.journey.reset(5,done,G);
  player.reset(at([15,81]),0);
  const op=createFootOperation(E('G2'),G,input);
  op.update(dt);
  assert(G.hud.obj.recovery);
  tick=()=>map.journey.update(dt,G,5,done);
  walk(G.hud.obj.route,'recovery');
  op.update(dt);assert(op.done);
});

test('蒼焰折返市場和封鎖線時，重試落點在目標區內，周圍留出機甲空間',()=>{
  const buildings=solid.list.filter(b=>!b.dead&&!b.noRay&&b.y0<1.5&&b.y1>=3.35);
  for (const [wave,area] of [[1,'C'],[2,'D2']]) {
    const {go,cp}=MECH6.waves[wave];
    const [x,z]=cp;
    assert(Math.hypot(x-go[0],z-go[1])<go[2]);
    const [ax,az]=E(area).guide;
    assert(Math.hypot(x-ax,z-az)<go[2]);
    for(const b of buildings)assert(Math.hypot(Math.max(0,b.x0-x,x-b.x1),Math.max(0,b.z0-z,z-b.z1))>4.6);
  }
});

test('the alternate convoy choice leaves a walkable manual gate route',()=>{
  play(['E'],4,[35.5,3.1],{convoyRoute:'alternate',diverted:'shock'});
  walk([[28,23]],'gate');
  assert(CHAPTERS[3].end.at(player.pos));
});
test('the east winch checkpoint resumes underground and leads through the opened door',()=>{
  const done=new Set(ENCOUNTERS.filter(e=>e.ch<5).map(e=>e.id).concat(['F','F2','G1']));
  G.journeyState={east:true,trail:{id:'G3',next:2}};
  map.journey.reset(5,done,G);
  player.reset(at([50,95.4,-6]),0);
  const op=createFootOperation(E('G3'),G,input);
  assert.equal(op.task.index,2);
  tick=()=>map.journey.update(dt,G,5,done);
  for (const step of E('G3').operation.steps(G).slice(2)) {
    walk([...(step.via||[]),step.at],step.label);
    const i=op.task.index;
    for(let t=0;t<120&&i===op.task.index;t++){tick();op.update(dt);}
    assert.equal(op.task.index,i+1);
  }
  assert(G.journeyState.west&&op.done);
  op.complete();
  assert(!G.journeyState.trail);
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
