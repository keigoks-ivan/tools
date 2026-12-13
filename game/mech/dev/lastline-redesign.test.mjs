import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../env.js';
import { Solid, SURFACES } from '../zero/kit.js';
import { buildMap } from '../lastline/map.js';
import { Operation } from '../lastline/operations.mjs';
import { MECH_CONFIGS, ENCOUNTERS } from '../lastline/script.js';
import { buildHarborSector, transmissionTowers } from '../lastline/harbor-sector.mjs';
import { createMission } from '../lastline/mission.js';

const noop = () => {};
const world = () => Object.assign(Object.create(World.prototype), {
  boxes: [], grid: new Map(), cellSize: 80, height: () => 0,
});

test('海關和冷藏站出口要實際解除封鎖，修船棚改成依序徒步穿過感應門', () => {
  const get = id => ENCOUNTERS.find(e => e.id === id);
  assert.deepEqual(get('C3').targets, ['westScrambler', 'eastScrambler']);
  assert.deepEqual(get('D3').targets, ['exitLock']);
  assert.equal(get('C3').hold, undefined);
  const op = new Operation(get('G4').operation);
  const [a, b, c] = op.def.points;
  for (const args of [{player:b}, {player:a,onFoot:false}, {player:a,altitude:7}]) op.step(.1,args);
  assert.equal(op.index, 0);
  for (const player of [a,b,c]) op.step(1/60, {player});
  assert.equal(op.done, true);
});

test('廣播須起飛、抵達正確高度並通過三站，完成站數可還原', () => {
  const def = MECH_CONFIGS[5].waves.at(-1).operation;
  const op = new Operation(def);
  const [a,b,c] = op.def.points;
  op.step(.1, {player:a, flying:false});
  op.step(.1, {player:a, flying:true, altitude:-a.altitude});
  assert.equal(op.index, 0);
  for (let i=0; i<320; i++) op.step(.1, {player:a, flying:true});
  assert.equal(op.index, 1);
  const retry = new Operation(def);
  assert.ok(retry.restore(op.snapshot()));
  for (const player of [b,c]) retry.step(1/60, {player, flying:true});
  assert.ok(retry.done);
});

test('四段機甲路線彼此銜接，車道通暢，每章港區新增靜態場景合併成一個網格', () => {
  for (const [k,c] of Object.entries(MECH_CONFIGS)) {
    if (k>4) assert.deepEqual(MECH_CONFIGS[k-1].route.at(-1),c.route[0]);
    const w = world(), scene = new THREE.Scene();
    const art = buildHarborSector(scene,w,c);
    assert.ok(art.geometry.attributes.position.count/3 < 10000);
    assert.equal(scene.children.length,1);
    for (let i=1; i<c.route.length; i++) {
      const [x,z] = c.route[i-1], [u,v] = c.route[i];
      for(const b of w.boxes) assert.ok(b.x1<Math.min(x,u)-4 || b.x0>Math.max(x,u)+4 ||
        b.z1<Math.min(z,v)-4 || b.z0>Math.max(z,v)+4, '車道障礙 ' + JSON.stringify({k,i,b}));
    }
  }
});

test('雙塔必須分別命中，重試保留破壞與碰撞狀態，最後一塔停用解除指揮機護盾', () => {
  const w = world(), scene = new THREE.Scene();
  const towers = transmissionTowers({scene,world:w,config:MECH_CONFIGS[7],fx:{explosion:noop},
    combat:()=>({note:noop, say:noop, audio:{explosion:noop}})});
  let saved;
  const boss = {stagT:0, chest:v=>v.set(560,12,-520)};
  towers.begin(2,null,ids=>saved=ids);
  const [a,b] = towers.active;
  const hit = t => w.hitBuilding(t.body.position.clone().setY(9),1,new THREE.Vector3(0,1,0));
  towers.link(boss);
  assert.equal(boss.shieldEscort,a);
  assert.ok(a.beam.visible && b.beam.visible);
  for(let i=0;i<5;i++) hit(a);
  assert.equal(a.dead,false);
  hit(a);
  assert.deepEqual(saved,[0]);
  towers.begin(2,saved,ids=>saved=ids);
  assert.ok(a.dead && a.box.top<0 && !a.body.visible);
  towers.link(boss);
  assert.equal(boss.shieldEscort,b);
  assert.ok(!a.beam.visible && b.beam.visible);
  for(let i=0;i<6;i++) hit(b);
  towers.link(boss);
  assert.ok(!b.beam.visible);
  assert.ok(towers.done && !boss.shieldEscort && boss.stagT>0);
  assert.deepEqual(saved,[0,1]);
});

test('後兩章舊存檔依安全路口接回新路線，保留耐久與分支', t => {
  const store = new Map();
  const globals = {
    document:{body:{append:noop},createElement:()=>({addEventListener:noop})},
    localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}, addEventListener:noop,
  };
  for(const [key,value] of Object.entries(globals)){
    const prev=Object.getOwnPropertyDescriptor(globalThis,key);
    globalThis[key]=value;
    t.after(()=>{if(prev)Object.defineProperty(globalThis,key,prev);else delete globalThis[key];});
  }
  for (const chapter of [6,7]) {
    const config=MECH_CONFIGS[chapter], wave=chapter-5;
    store.set('lastline.choice','"rescue"');
    store.set('lastline.checkpoint',JSON.stringify({chapter,wave,
      convoy:{index:wave,pos:config.previousRoute[wave],hp:61,choice:'rescue',time:45}}));
    const mission=createMission({config,resumeSave:true,scene:new THREE.Scene(),world:world()});
    assert.equal(mission.startWave,wave);
    assert.deepEqual(mission.convoy.pos,config.route[wave]);
    assert.equal(mission.convoy.hp,61);
    assert.equal(mission.convoy.choice,'rescue');
  }
});

test('機甲和步兵沿用同一份鋼板掃描與地面遮蔽圖，切換尺度時只重畫一次', () => {
  const scene = new THREE.Scene();
  const mats = Object.fromEntries(SURFACES.map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
  mats.metal.map = new THREE.Texture();
  mats.metal.normalMap = new THREE.Texture();
  const map = buildMap(scene,mats,new Solid(),{add:()=>null},{rockN:null});
  assert.ok(map.baseTriangles < 130000);
  const ground = scene.getObjectByName('lvl-portGround');
  const effect = {uniforms:{},vertexShader:'',fragmentShader:''};
  ground.material.onBeforeCompile(effect);
  const {yardAO, yardRect} = effect.uniforms;
  const texture=yardAO.value, before=texture.version;
  assert.equal(texture.image.data.length,512*512);
  assert.ok(texture.image.data.some(v=>v>0));
  assert.equal(yardRect.value.w,0);
  const art = buildHarborSector(scene,world(),MECH_CONFIGS[6]);
  assert.equal(art.material.map,mats.metal.map);
  assert.equal(art.material.normalMap,mats.metal.normalMap);
  assert.equal(art.geometry.attributes.seam.count,art.geometry.attributes.position.count);
  assert.equal(yardAO.value,texture);
  assert.equal(texture.version,before+1);
  assert.equal(yardRect.value.w,1);
  assert.ok(texture.image.data.some(v=>v>0));
});
