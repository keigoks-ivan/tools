import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Solid, SURFACES } from '../zero/kit.js';
import { Pilot } from '../zero/player.js';
import { Models, Placer } from '../zero/models.js';
import { buildMap } from '../lastline/map.js';
import { ENCOUNTERS, HATCH_ROUTE } from '../lastline/script.js';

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
  const G={map,scene,solid,player:pilot,scout:{active:false},enemies:[],operationProps:map.operationProps,journeyState:{...state},hero:{root:new THREE.Group()},shake(){},fx:new Proxy({},{get:()=>()=>{}}),spawnFoe:()=>({dead:true,pos:new THREE.Vector3()}),
    hud:{note(){},say(){},pins:[]},audio:new Proxy({},{get:()=>()=>{}}),routeObj:r=>r,
    saveJourney(){saved.push({state:{...this.journeyState},pos:pos.toArray(),});},
    ground:{story:{}}};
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

test('修船棚：走到發電機接電，升降台和空橋登艙，死亡後不掉至地面，西側樓梯也能上',()=>{
  const step=id=>objective(id).operation.steps({map}),path=id=>step(id).flatMap(s=>[...(s.via||[]),s.at]);
  const trip=run(3,[0,0,5]);
  trip.walk(path('F'));trip.done.add('F');trip.walk(path('F2'));trip.done.add('F2');
  assert.equal(trip.G.hero.root.position.x,40);
  trip.done.add('G1');trip.walk([[35.6,79],...step('G2')[0].via,[16,75]]);
  for(let i=0;i<400;i++)trip.tick();
  const cp=trip.saved.at(-1);assert(cp?.state.liftUp);assert(Math.abs(pos.y-12.4)<.01);
  const retry=run(3,cp.pos,['F','F2','G1'],cp.state);assert(Math.abs(pos.y-12.4)<.01);
  retry.walk([[16,104,12.4],[31.8,104,12.4]]);retry.done.add('G2');retry.walk(HATCH_ROUTE.slice(-2));
  const fall=run(3,[16,0,70],['F','F2','G1'],cp.state);
  for(let i=0;i<185;i++)fall.tick();
  fall.walk([[16,75]]);for(let i=0;i<400;i++)fall.tick();
  assert(Math.abs(pos.y-12.4)<.01);
  const stairs=run(3,[4,0,60],['F','F2','G1']);
  stairs.walk(HATCH_ROUTE);
});
test('章節切換只保留一組動態景物和碰撞，重玩不重複配置',()=>{
  for(const n of [1,2,3])run(n,[0,0,0]);
  const count=solid.list.length;
  for(const n of [1,2,3,1,2,3]){
    run(n,[0,0,0]);const sections=scene.children.filter(o=>o.name.startsWith('harbor-foot-')&&o.visible);
    assert.equal(sections.length,1);
    let triangles=0,calls=0;
    sections[0].traverse(o=>{assert(!o.isLight);if(o.isMesh){calls++;triangles+=o.geometry.attributes.position.count/3;}});
    assert(triangles<(n===2?34000:n===3?26000:5500)&&calls<=(n===2?30:n===3?17:12),'extra geometry '+triangles+' calls '+calls);
  }
  assert.equal(solid.list.length,count);
  map.journey.hide();
  assert(!scene.children.some(o=>o.name.startsWith('harbor-foot-')&&o.visible));
});
