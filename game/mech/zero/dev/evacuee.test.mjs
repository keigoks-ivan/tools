// 靜音：載入出貨版網格、骨架和動捕，省略貼圖及 WebGL。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HumanKit, Soldier } from '../human.js';
import { dressEvacuee } from '../evacuee.mjs';

const material=new THREE.MeshStandardMaterial();
const loader=new GLTFLoader().register(()=>({name:'noTextures',loadMaterial:async()=>material}));
async function load(name){
  const bytes=await readFile(new URL('../assets/'+name+'.glb',import.meta.url));
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
}
class Kit extends HumanKit {
  _prepMasks(){}
  material(){return {body:material,visor:material,eye:material};}
}
const [body,tracks]=await Promise.all([load('soldier'),load('soldier-motion')]);
body.animations.push(...tracks.animations);
const kit=new Kit(body);
function evacuee(index=0,medic=false){
  const s=new Soldier(kit,'pilot',{scale:.94});
  dressEvacuee(s,index,medic);
  s.phase=s.idleT=0;
  return s;
}
const vest=s=>s.root.getObjectByName('避難雨衣與背包');

test('居民只共用衣片，沿用自己的骨架，不改動軍人幾何和材質',()=>{
  const soldier=new Soldier(kit,'trooper'),original=soldier.meshes[0].geometry;
  const a=evacuee(),b=evacuee(),medic=evacuee(1,true);
  assert.notEqual(a.meshes[0].geometry,original);
  assert.equal(soldier.meshes[0].geometry,original);
  assert.equal(soldier.meshes[0].material,material);
  assert.equal(a.meshes[0].geometry,b.meshes[0].geometry);
  assert.notEqual(vest(a).geometry,vest(medic).geometry);
  assert.equal(vest(a).geometry,vest(b).geometry);
  assert.equal(vest(a).skeleton,a.meshes[0].skeleton);
  assert.notEqual(vest(a).skeleton,vest(b).skeleton);
  const weights=vest(a).geometry.getAttribute('skinWeight');
  for(let i=0;i<weights.count;i++){
    assert(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)-1)<1e-5);
  }
});

// 在胸骨空間檢查實際變形後的頂點。主衣片是開放的筒形，測量時補上領口、
// 下襬兩片。軀幹中心區每個頂點的前、後兩側都必須有衣料遮蔽。
function checkFit(actor,label){
  const suit=vest(actor),mesh=actor.meshes[0];
  const {skinIndex,skinWeight}=mesh.geometry.attributes;
  actor.root.updateMatrixWorld(true);
  const inv=actor.B.Spine2.matrixWorld.clone().invert(),v=new THREE.Vector3();
  const vertex=(m,i,out=new THREE.Vector3())=>m.getVertexPosition(i,out).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
  const {ringSize:n,rings}=suit.geometry.userData.shell;
  const pts=Array.from({length:rings*n},(_,i)=>vertex(suit,i));
  const ids=Array.from(suit.geometry.index.array.slice(0,(rings-1)*n*6));
  for(const offset of [0,(rings-1)*n])for(let k=1;k<n-1;k++)ids.push(offset,offset+k,offset+k+1);
  let tested=0;
  for(let i=0;i<skinIndex.count;i++){
    const bone=mesh.skeleton.bones[skinIndex.getX(i)];
    if(!/Spine/.test(bone.name)||skinWeight.getX(i)<.3)continue;
    const p=vertex(mesh,i,v);
    if(p.y>6||p.y< -24||Math.abs(p.x)>21)continue;
    tested++;
    let front=false,back=false;
    for(let j=0;j<ids.length;j+=3){
      const a=pts[ids[j]],b=pts[ids[j+1]],c=pts[ids[j+2]];
      if(p.y<Math.min(a.y,b.y,c.y)||p.y>Math.max(a.y,b.y,c.y)||p.x<Math.min(a.x,b.x,c.x)||p.x>Math.max(a.x,b.x,c.x))continue;
      const det=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
      if(Math.abs(det)<1e-6)continue;
      const u=((b.y-c.y)*(p.x-c.x)+(c.x-b.x)*(p.y-c.y))/det;
      const w=((c.y-a.y)*(p.x-c.x)+(a.x-c.x)*(p.y-c.y))/det;
      if(u<0||w<0||u+w>1)continue;
      const z=u*a.z+w*b.z+(1-u-w)*c.z;
      if(z>=p.z)front=true;if(z<=p.z)back=true;
      if(front&&back)break;
    }
    assert(front&&back,label+' 軀幹穿出 '+i);
  }
  assert(tested>500);
}

for(const [label,speed,crouch,slope]of [
  ['站立',0,0,0],['步行',1.5,0,0],['慢跑',3.68,0,0],['奔跑',4.1,0,0],
  ['上樓',2.83,0,.57],['下樓',2.83,0,-.57],['蹲低',0,.89,0]
]){
  test(label+'：雨衣包覆軀幹，手肘和手腕留在衣外，支撐腳無水平滑動',()=>{
    const s=evacuee(),last={},dt=1/60;
    s.crouchT=crouch;s.vel.set(0,0,speed);s.pos.y=10;
    s.world={floorAt:(x,z)=>10+slope*z};s.mode=speed>2?'run':'patrol';
    let samples=0,total=0;
    for(let tick=0;tick<180;tick++){
      s.pos.z+=dt*speed;s.pos.y=10+slope*s.pos.z;
      s.update(dt);
      if(tick<60)continue;
      if(tick%15===0)checkFit(s,label+' '+tick);
      for(const side of ['Left','Right']){
        for(const name of ['Hand','ForeArm']){
          const p=s.B.Spine2.worldToLocal(s.B[side+name].getWorldPosition(new THREE.Vector3()));
          if(p.y> -31&&p.y<7)assert(Math.hypot(p.x,p.z)>25);
        }
        const f=s.feet[side],ankle=s.B[side+'Foot'].getWorldPosition(new THREE.Vector3());
        if(f.planted&&last[side]?.planted){
          assert(f.lock.distanceTo(last[side].lock)<1e-5);
          total+=ankle.distanceTo(last[side].ankle);samples++;
        }
        last[side]={ankle,planted:f.planted,lock:f.lock.clone()};
      }
    }
    // 腳掌滾動時，腳踝可繞腳跟及腳尖移動。
    assert(samples>35&&total/samples<.006);
  });
}
