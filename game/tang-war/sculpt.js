import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { joints, frame, arm } from './wardrobe.js';
import { armourMaterial, forge } from './forge.js';
import { drape, tailor } from './drape.js';
import { regalia } from './regalia.js';
import { createCape } from './cape.js';
import { makeWeapon } from './blades.js';

// Sculpted men. Each file in men/ is one skinned body standing with its arms a little out, plus
// where its joints are. The shared skeleton is stretched to those joints, so every clip still fits.
export const sculpted={guo:{tall:1.1},qi:{tall:1.06},li:{tall:1.18},bi:{tall:1.1},pugu:{tall:1.12},yue:{tall:1.02},chuan:{tall:1.05},hong:{tall:1.02},luo:{tall:1.01},wang:{tall:1.12},xun:{tall:1.08},bai:{tall:1.1},cheng:{tall:1.07},nanj:{tall:1.1},lei:{tall:1.12},cuig:{tall:1.07},malin:{tall:1.12},
  tspear:{tall:1},tguard:{tall:1.03},tarcher:{tall:1},yspear:{tall:1},yblade:{tall:1.03},tibman:{tall:1.01},folkm:{tall:.99},folkw:{tall:.94}};
const ready=new Map(),loader=new GLTFLoader();
export const isReady=id=>ready.has(id);
export async function prepare(ids){
  await Promise.all([...new Set(ids)].filter(id=>sculpted[id]&&!ready.has(id)).map(async id=>{
    const gltf=await loader.loadAsync(new URL(`men/${id}.glb?v=8`,import.meta.url).href);
    const all=[];gltf.scene.traverse(o=>{if(o.isMesh)all.push(o)});const mesh=all[0];
    for(const m of ['map','normalMap','roughnessMap'])if(mesh.material[m])mesh.material[m].anisotropy=4;
    ready.set(id,{geometry:mesh.geometry,lighter:all.slice(1).map(o=>o.geometry),skin:mesh.material,joints:mesh.userData.joints});
  }));
}

const parents={C_Spine:'C_Hips',C_Chest:'C_Spine',C_UpperChest:'C_Chest',C_Neck:'C_UpperChest',C_Head:'C_Neck'};
// Which way each bone looks: from itself to the next joint down the limb.
const next={L_Shoulder:'L_UpperArm',L_UpperArm:'L_LowerArm',L_LowerArm:'L_Hand',L_Hand:'L_Fist',L_UpperLeg:'L_LowerLeg',L_LowerLeg:'L_Foot'};
for(const k of Object.keys(next))next['R'+k.slice(1)]='R'+next[k].slice(1);
const key=new Map();
export const skinOf=id=>ready.get(id).skin;
export function fit(rig,id){
  if(key.has(id))return key.get(id);
  const j=ready.get(id).joints,S=.9725/j.L_UpperLeg[1],at=n=>new T.Vector3(...j[n]).multiplyScalar(S);
  const rest=rig.make();rest.updateMatrixWorld(true);
  const was={},turn={};
  for(const n of joints){const b=rig.bone(rest,n);was[n]={p:b.getWorldPosition(new T.Vector3()),q:b.getWorldQuaternion(new T.Quaternion())}}
  for(const s of ['L','R'])was[s+'_Fist']={p:was[s+'_Hand'].p.clone().add(new T.Vector3(s==='L'?.1:-.1,0,0))};
  const model=rig.make(),m=new T.Matrix4(),q=new T.Quaternion(),set={},inverses=[];
  model.updateMatrixWorld(true);
  for(const n of joints){
    const b=rig.bone(model,n),p=at(n),to=next[n];
    turn[n]=new T.Quaternion();
    if(to)turn[n].setFromUnitVectors(was[to].p.clone().sub(was[n].p).normalize(),at(to).sub(p).normalize());
    const want=turn[n].clone().multiply(was[n].q);
    b.parent.updateWorldMatrix(true,false);
    b.position.copy(p).applyMatrix4(m.copy(b.parent.matrixWorld).invert());
    b.quaternion.copy(b.parent.getWorldQuaternion(q).invert().multiply(want));
    b.updateWorldMatrix(false,false);
    set[n]=b.position.clone();inverses.push(b.matrixWorld.clone().invert());
  }
  // The weapon is made for the old fist. Carry it to the new one.
  const grip={};
  for(const [S_,s] of [['L',1],['R',-1]]){
    const i=joints.indexOf(S_+'_Hand'),old=new T.Vector3(s*(frame.hand+.045),frame.arm-.012,0).applyMatrix4(rig.inverses[i]);
    grip[S_]=at(S_+'_Fist').applyMatrix4(inverses[i]).sub(old);
  }
  const sole={ankle:at('L_Foot').y,toe:at('L_ToeBase').y};
  const geometry=ready.get(id).geometry.clone();geometry.scale(S,S,S);const lighter=ready.get(id).lighter.map(g=>g.clone().scale(S,S,S));
  // Where a cape hangs: just behind the back at shoulder height.
  const high=at('L_UpperArm').y+.035,p=geometry.attributes.position;let back=0;
  for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<.09&&Math.abs(p.getY(i)-high+.05)<.05)back=Math.min(back,p.getZ(i));
  const cape={half:at('L_UpperArm').x*.98,top:high,back:back-.015,bind:inverses[joints.indexOf('C_UpperChest')]};
  const out={cape,set,inverses,grip,geometry,lighter,sole};key.set(id,out);return out;
}

const arms=new Map();
function weapon(rig,kind,hand,opt){
  const k=kind+hand+JSON.stringify(opt);
  if(!arms.has(k)){const g=forge(joints);arm(g,kind,{...opt,hand});const x=g.finish();x.applyMatrix4(rig.inverses[joints.indexOf(hand+'_Hand')]);arms.set(k,x)}
  return arms.get(k);
}

// The four heroines carry their weapons a size up, as a hero should.
export const BIG={yue:1.19,chuan:1.08,hong:1.12,luo:1.05};
export function body(rig,id,look,team){
  const {cape,set,inverses,grip,geometry,sole}=fit(rig,id),src=ready.get(id).skin;
  const model=rig.make();
  for(const n of joints)if(n!=='C_Hips')rig.bone(model,n).position.copy(set[n]);
  const material=src.clone();material.hurt={value:0};material.envMapIntensity=1.15;
  material.onBeforeCompile=s=>{s.uniforms.hurt=material.hurt;
    s.fragmentShader='uniform float hurt;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float face=dot(normalize(vViewPosition),normal),edge=smoothstep(0.,.12,face)*pow(1.-clamp(face,0.,1.),3.2);
      outgoingLight+=edge*diffuseColor.rgb*vec3(1.6,1.25,.9)*(.25+.5*max(normal.y,0.));outgoingLight=mix(outgoingLight,vec3(1.,.25,.15),hurt);
      #include <opaque_fragment>`);
    // An old head: what is dark above the chin turns grey.
    if(look.grey){s.vertexShader='varying float tall;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntall=position.y;');s.fragmentShader='varying float tall;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float dk=1.-smoothstep(.03,.16,dot(diffuseColor.rgb,vec3(.33)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.33,.32)+diffuseColor.rgb*1.6,dk*smoothstep(${look.grey.toFixed(2)},${(look.grey+.05).toFixed(2)},tall)*.85);`)}};
  material.customProgramCacheKey=()=>'tang-sculpt'+(look.grey||'');
  const mesh=new T.SkinnedMesh(geometry,material);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;model.add(mesh);
  const kit=regalia(id),bones=joints.map(n=>rig.bone(model,n)),bind=inverses.slice();
  const cloth=kit?drape(bones,bind):null;
  if(kit){tailor(geometry);tailor(kit,true)}
  mesh.bind(new T.Skeleton(bones,bind),new T.Matrix4());
  const steel=armourMaterial(team);steel.hurt=material.hurt;const blades=[];
  if(kit){
    const layer=new T.SkinnedMesh(kit,steel);
    layer.castShadow=layer.receiveShadow=true;layer.frustumCulled=false;
    model.add(layer);layer.bind(mesh.skeleton,new T.Matrix4());
  }
  for(const [S,w] of [[look.weapon==='bow'?'L':'R',look.weapon],['L',look.off]])if(w){
    const x=makeWeapon(w,S,rig.inverses[joints.indexOf(S+'_Hand')],{trim:look.trim,tassel:look.tassel??look.crest,big:BIG[id]||1,sig:id,hips:rig.bone(model,"C_Hips")});x.position.copy(grip[S]);rig.bone(model,S+'_Hand').add(x);blades.push(x);
  }
  model.scale.setScalar(sculpted[id].tall);
  const settle=limbs(rig,model,{grip,sole,both:twoHands.has(look.weapon)&&!look.off,long:look.weapon==='shuo'?.66:.36});
  const cloak=look.cape?createCape({chest:rig.bone(model,'C_UpperChest'),hips:rig.bone(model,'C_Hips'),half:cape.half,top:cape.top,back:cape.back,length:cape.top-.36,color:look.cape,trim:look.trim}):null;
  return {model,mesh,material,blades,grip,settle,cloak,cloth,bindChest:cape.bind,edge(l,c){for(const b of blades)b.edge(l,c)},dispose(){cloak?.dispose();material.dispose();steel.dispose();for(const b of blades)b.dispose()}};
}

// After the clip has had its say: the second hand closes on the shaft, and the boots meet the ground.
const twoHands=new Set(['modao','shuo','glaive']);
const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3(),E=new T.Vector3(),F=new T.Vector3(),G=new T.Vector3(),Q=new T.Quaternion(),P=new T.Quaternion();
const spin=(bone,q)=>{bone.parent.getWorldQuaternion(P);bone.getWorldQuaternion(Q).premultiply(q);bone.quaternion.copy(P.invert().multiply(Q));bone.updateWorldMatrix(false,true)};
const qa=new T.Quaternion();
function limbs(rig,model,{grip,sole,both,long=.36}){
  const b=n=>rig.bone(model,n),up=b('L_UpperArm'),low=b('L_LowerArm'),hand=b('L_Hand'),right=b('R_Hand'),feet=['L','R'].map(s=>[b(s+'_Foot'),b(s+'_ToeBase')]);
  const fist=S=>{const i=joints.indexOf(S+'_Hand'),s=S==='L'?1:-1;return z=>new T.Vector3(s*(frame.hand+.045),frame.arm-.012,z).applyMatrix4(rig.inverses[i]).add(grip[S])};
  const mine=fist('L')(.025),r0=fist('R')(.025),r1=fist('R')(1.025);
  let hold=0,lift=0;
  return (dt,reset,grounded)=>{
    const k=model.matrixWorld.getMaxScaleOnAxis();
    if(both){
      right.updateWorldMatrix(true,false);hand.updateWorldMatrix(true,false);
      A.copy(r0).applyMatrix4(right.matrixWorld);B.copy(r1).applyMatrix4(right.matrixWorld).sub(A).normalize();
      C.copy(mine).applyMatrix4(hand.matrixWorld);
      let s=D.copy(C).sub(A).dot(B)/k;s=s>0?Math.min(long,Math.max(.13,s)):Math.max(-.5,Math.min(-.13,s));
      D.copy(A).addScaledVector(B,s*k);const gap=D.distanceTo(C)/k,want=1-T.MathUtils.smoothstep(gap,.30,.52);
      hold=reset?want:hold+(want-hold)*(1-Math.exp(-dt*18));
      if(hold>.01){
        // D = where the wrist has to be
        hand.getWorldPosition(E);D.sub(C).multiplyScalar(hold).add(E);
        up.getWorldPosition(A);low.getWorldPosition(B);const a=A.distanceTo(B),c=B.distanceTo(E),d=T.MathUtils.clamp(A.distanceTo(D),Math.abs(a-c)+.01,(a+c)*.998),now=A.distanceTo(E);
        const bend=(x)=>Math.acos(T.MathUtils.clamp((a*a+c*c-x*x)/(2*a*c),-1,1));
        F.copy(A).sub(B);G.copy(E).sub(B);F.cross(G);if(F.lengthSq()>1e-10){F.normalize();spin(low,qa.setFromAxisAngle(F,bend(d)-bend(now)))}
        hand.getWorldPosition(E);E.sub(A).normalize();F.copy(D).sub(A).normalize();spin(up,qa.setFromUnitVectors(E,F));
      }
    }
    let dip=9;const y0=model.getWorldPosition(A).y;
    for(const [f,t] of feet){f.updateWorldMatrix(true,true);dip=Math.min(dip,(f.getWorldPosition(B).y-y0)/k-sole.ankle,(t.getWorldPosition(B).y-y0)/k-sole.toe)}
    // below the ground: up at once. a little above it: settle down. far above: he jumped.
    const want=dip<0?-dip:-dip*(1-T.MathUtils.smoothstep(dip,.07,.16));lift=reset||want>lift?want:lift+(want-lift)*(1-Math.exp(-dt*16));
    return lift*k;
  };
}
