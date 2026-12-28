import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Solid, SURFACES } from '../zero/kit.js';
import { Pilot } from '../zero/player.js';
import { Models, Placer } from '../zero/models.js';
import { buildMap } from '../lastline/map.js';
import { createFootOperation } from '../lastline/foot-ops.js';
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
  const G={map,scene,solid,player:pilot,scout:{active:false},enemies:[],operationProps:map.operationProps,journeyState:{...state},hero:{root:new THREE.Group()},
    hud:{note(){},say(){},pins:[]},audio:{door(){}},routeObj:r=>r,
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
function operate(G,id){
  const op=createFootOperation(objective(id),G,input);
  for(let i=0;i<120&&!op.done;i++)op.update(dt);
  assert(op.done,'unfinished '+id+' at '+pos.toArray());
  op.complete();op.dispose();
}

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
    assert(triangles<(n===2?34000:n===3?8500:5500)&&calls<=(n===2?30:12),'extra geometry '+triangles+' calls '+calls);
  }
  assert.equal(solid.list.length,count);
  map.journey.hide();
  assert(!scene.children.some(o=>o.name.startsWith('harbor-foot-')&&o.visible));
});
