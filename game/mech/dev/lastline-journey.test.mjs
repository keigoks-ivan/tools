import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Solid, SURFACES } from '../zero/kit.js';
import { Pilot } from '../zero/player.js';
import { Models, Placer } from '../zero/models.js';
import { GroundVehicle } from '../zero/ground-vehicle.mjs';
import { buildMap } from '../lastline/map.js';
import { createFootOperation } from '../lastline/foot-ops.js';
import { ENCOUNTERS, HATCH_ROUTE, MECH_CONFIGS, lastLineEncounters, customsConvoyConfig } from '../lastline/script.js';
import { applyEscortSupport, escortSupport } from '../lastline/campaign-support.mjs';

// 用實際 GLB 邊界和碰撞，不開 WebGL 或音效。
const material=new THREE.MeshStandardMaterial(),models=new Models();
const loader=new GLTFLoader().register(()=>({name:'flat',loadMaterial:async()=>material}));
for(const name of ['steel_frame_shelves_01','wooden_military_crate','hand_truck','metal_office_desk','tool_cart','plastic_crate_02','barrel_03','concrete_road_barrier_02','portable_generator','utility_box_02','propane_tank']){
  const file=await readFile(new URL('../zero/assets/models/'+name+'.glb',import.meta.url));
  const gltf=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
  models._add(name,gltf.scene,1);
}
const scene=new THREE.Scene(),solid=new Solid(),mats=Object.fromEntries(SURFACES.map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
const map=buildMap(scene,mats,solid,new Placer(models,solid),{rockN:null});
const pilot=new Pilot(solid),pos=pilot.pos;
const input={keys:new Set(['KeyE'])},dt=1/60;
const idle={mx:0,my:0,lookX:0,lookY:0};
const objective=id=>ENCOUNTERS.find(e=>e.id===id);
function run(n,start,finished=[],state={}){
  const done=new Set(finished),saved=[];
  const G={map,scene,solid,player:pilot,scout:{active:false},enemies:[],operationProps:map.operationProps,journeyState:{...state},hero:{root:new THREE.Group()},
    hud:{note(){},say(){},pins:[]},audio:{door(){}},routeObj:r=>r,
    saveJourney(){saved.push({state:{...this.journeyState},pos:pos.toArray(),vehicle:this.ground.vehicle?.snapshot()});},
    ground:{story:{},ensureTransport(type,id,location,yaw){this.vehicle=new GroundVehicle({id,type,pos:location,yaw,solid});}}};
  map.journey.reset(n,done,G);pilot.reset(new THREE.Vector3(...start),0);
  function tick(ctl=idle,active=[]){
    map.journey.update(dt,G,n,done,input,active);
    pilot.update(dt,ctl);G.hud.pins.length=0;
  }
  function walk(route,crouch=false){
    for(const [x,z,y=0] of route){
      let frames=0;
      while(Math.hypot(pos.x-x,pos.z-z)>.15&&frames++<1800){
        pilot.yaw=Math.atan2(x-pos.x,z-pos.z);
        tick({...idle,my:1,crouch});
      }
      assert(frames<1800,'blocked '+pos.toArray()+' toward '+[x,z]);
      assert(Math.abs(y-pos.y)<.36,'unsupported '+pos.toArray());
    }
  }
  return {G,done,saved,tick,walk};
}
function operate(G,id){
  const op=createFootOperation(objective(id),G,input);
  for(let i=0;i<120&&!op.done;i++)op.update(dt);
  assert(op.done,'unfinished '+id+' at '+pos.toArray());
  op.complete();op.dispose();
}

test('海關檔案室雙向階梯、分歧記憶與西翼柵門',()=>{
  const trip=run(1,[-180,0,-196]);
  trip.walk([[-169,-193],[-169,-183,3.6],[-169,-177,3.6]]);
  operate(trip.G,'B3');assert.equal(trip.G.journeyState.customs,'archive');
  const restored=run(1,pos.toArray(),['B3'],trip.G.journeyState);
  assert.equal(pos.y,3.6);
  restored.walk([[-169,-158,3.6]]);
  operate(restored.G,'B4');
  restored.walk([[-169,-145,3.6],[-169,-135],[-180,-133],[-180,-125]]);
  operate(restored.G,'B5');
  const west=run(1,[-214,0,-181]);
  west.walk([[-214,-178]]);
  const task=createFootOperation(objective('B3'),west.G,input);
  for(let i=0;i<60;i++)task.update(dt);
  west.walk([[-215,-166]]);
  for(let i=0;i<90;i++)task.update(dt);
  assert(task.done);task.complete();assert.equal(west.G.journeyState.customs,'rescue');
  assert(!solid.sees(new THREE.Vector3(-214,1,-162),new THREE.Vector3(-214,1,-160)));
  west.done.add('B4');
  for(let i=0;i<75;i++)west.tick();
  west.walk(objective('B5').operation.route);
  west.walk([[-170,-105],[-153,-100],[-146,-100]]);
  operate(west.G,'C');
  west.walk([[-135,-106],[-132,-112],[-120,-110],[-135,-100]]);
  west.walk(objective('C5').operation.route);
});
test('從海關兩端轉進西翼，繞過隔離柵門和貨運列車',()=>{
  for(const start of [[-187,0,-201],[-187,0,-191],[-187,0,-136]]){
    const trip=run(1,start);
    const op=createFootOperation(objective('B3'),trip.G,input);
    op.update(dt);
    trip.walk(trip.G.hud.obj);
    for(let i=0;i<50;i++)op.update(dt);
    assert.equal(op.task.index,1);
  }
});
test('海關兩路改變第四章車隊支援，連動本篇則尊重既有中繼台結果',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const record=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>record.get(key)||null,setItem:(key,data)=>record.set(key,data)}});
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;});
  for(const [relay,customs,clue] of [[null,'archive','shift-log'],[null,'rescue','fax-copy'],['intact','rescue','shift-log'],['damaged','archive','fax-copy']]){
    record.clear();
    const trip=run(1,[-132,0,-112],['B3','B4','B5'],{customs});
    const op=createFootOperation(lastLineEncounters(relay).find(e=>e.id==='C4'),trip.G,input);
    for(let i=0;i<60;i++)op.update(dt);
    trip.walk([[-120,-110]]);
    for(let i=0;i<90;i++)op.update(dt);
    assert(op.done);op.complete();
    const saved=JSON.parse(record.get('lastline.operations'));
    assert.equal(saved.customsClue,clue);
    const convoy=customsConvoyConfig(MECH_CONFIGS[4],saved.customsClue);
    if(clue==='shift-log')assert.deepEqual(convoy.route[2],[600,-120]);
    else assert.equal(convoy.waves[2].operation.convoyRepair,25);
  }
});
test('冷庫輸送帶長距離推進，警報後站立被擋而蹲姿可過',()=>{
  const trip=run(2,[-90,0,-101]);
  for(let i=0;i<180;i++)trip.tick(idle,[{E:objective('D0'),spotted:true}]);
  assert(trip.G.journeyState.coldAlarm);
  assert(Math.abs(pos.x+90-2.36*3)<.12);
  for(let i=0;i<830;i++){pilot.yaw=Math.PI/2;trip.tick({...idle,my:1});}
  assert(pos.x< -40.6 && pos.x> -42);
  const op=createFootOperation(objective('D0'),trip.G,input);
  op.update(dt);assert(!op.done);
  trip.walk([[-39,-101],[-35.5,-104]],true);
  op.update(dt);assert(op.done&&op.escaped);
  trip.done.add('D0');trip.walk([[-31,-100],[-31,-78],[-34,-65],[-34,-45],[-12,-43],[-3,-40]]);
  trip.done.add('D2');
  trip.walk(objective('D2B').operation.route);
  trip.walk([[0,-56],[23,-56],[23,-42],[30,-31],[25,-37],[23,-21],[23,-15],[0,-13],[0,5]]);
});
test('裝甲車沿轉運區迴轉並復原途中檢查點，直接步行保留原車隊配置',()=>{
  let trip=run(2,[36,0,-14],['D3','D2']);
  let v=trip.G.ground.vehicle;
  assert(v.enter(pos));trip.tick();
  let resumed=false;
  for(let i=0;i<4800&&!trip.G.journeyState.detour;i++){
    const [x,z]=trip.G.hud.obj[0];
    const error=v.yaw-Math.atan2(x-pos.x,z-pos.z);
    v.update(dt,{throttle:1,steer:Math.max(-1,Math.min(1,Math.atan2(Math.sin(error),Math.cos(error))*2.25))});
    pos.copy(v.pos);trip.tick();
    assert(!v.lastBlock,v.lastBlock+' at '+v.pos.toArray());
    if(trip.saved.length&&!resumed){
      const cp=trip.saved[0];
      trip=run(2,cp.pos,['D3','D2'],cp.state);v=trip.G.ground.vehicle;
      assert(v.reset(cp.vehicle));assert(v.enter(pos));trip.tick();resumed=true;
    }
  }
  assert(resumed&&trip.G.journeyState.detour,'detour incomplete at '+pos.toArray());
  const base=MECH_CONFIGS[4];
  assert.equal(applyEscortSupport(base,escortSupport({decoy:true})).waves[1].reinforce.length,base.waves[1].reinforce.length-1);
  assert.equal(applyEscortSupport(base,{}).waves[1].reinforce.length,base.waves[1].reinforce.length);
});
test('修船棚滑車、升降台、空橋登艙和西側樓梯，死亡後不掉至地面',()=>{
  const trip=run(3,[0,0,5]);
  trip.walk([[4,15],[5,24],[8,30],[14,37],[19,40],[5,40],[8,47]]);
  trip.done.add('F3');trip.walk([[40,45],[40,60]]);
  assert(trip.G.hero.root.position.x>40&&trip.G.hero.root.position.x<52);
  trip.done.add('G1');
  trip.walk([[62,62],[63,88],[60,83],...objective('G4').operation.points]);
  trip.walk(objective('G4B').operation.route);
  trip.done.add('G4B');trip.walk([[16,75]]);
  for(let i=0;i<400;i++)trip.tick();
  assert.equal(trip.G.hero.root.position.x,40);
  const cp=trip.saved.at(-1);assert(cp?.state.liftUp);assert(Math.abs(pos.y-12.4)<.01);
  const retry=run(3,cp.pos,['F3','G1','G4B'],cp.state);assert(Math.abs(pos.y-12.4)<.01);
  retry.walk([[16,104,12.4],[31.8,104,12.4]]);
  operate(retry.G,'G2');retry.walk(HATCH_ROUTE.slice(-2));
  const fall=run(3,[16,0,70],['G4B','G1','G2'],cp.state);
  for(let i=0;i<185;i++)fall.tick();
  fall.walk([[16,75]]);for(let i=0;i<400;i++)fall.tick();
  assert(Math.abs(pos.y-12.4)<.01);
  fall.walk(fall.G.hud.obj);
  const stairs=run(3,[4,0,60],['G4B','G1']);
  stairs.walk(HATCH_ROUTE.slice(0,-2));operate(stairs.G,'G2');stairs.walk(HATCH_ROUTE.slice(-2));
});
test('章節切換只保留一組動態景物和碰撞，重玩不重複配置',()=>{
  for(const n of [1,2,3])run(n,[0,0,0]);
  const count=solid.list.length;
  for(const n of [1,2,3,1,2,3]){
    run(n,[0,0,0]);const sections=scene.children.filter(o=>o.name.startsWith('harbor-foot-')&&o.visible);
    assert.equal(sections.length,1);
    let triangles=0,calls=0;
    sections[0].traverse(o=>{assert(!o.isLight);if(o.isMesh){calls++;triangles+=o.geometry.attributes.position.count/3;}});
    assert(triangles<(n===3?8500:5500)&&calls<=12,'extra geometry '+triangles+' calls '+calls);
  }
  assert.equal(solid.list.length,count);
  map.journey.hide();
  assert(!scene.children.some(o=>o.name.startsWith('harbor-foot-')&&o.visible));
});
