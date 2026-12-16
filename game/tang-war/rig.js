import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createGreatswordClips, createDualBladeClips, createArcherClips, longbladeClips } from './motion.js';
import { joints, frame } from './wardrobe.js';
import { spearClips } from './spear.js';

// The captured moves come from an older heroine of ours. Keep her skeleton, broaden it at the
// shoulder and hip, and hang a soldier on it. Only rotations are animated, so the new
// proportions survive every clip.
const full=n=>'J_Bip_'+n;
const windows={slash1:[.36,.95],slash2:[.42,.98],slash3:[.58,1.15],heavy:[.68,1.58],heavyfin:[0,.8]};

export async function loadRig(){
  const gltf=await new GLTFLoader().loadAsync(new URL('../assets/heroes/swordswoman-v4.glb',import.meta.url).href);
  const model=gltf.scene;
  const drop=[];
  model.traverse(o=>{if(o.isMesh||/^J_Sec|Bust/.test(o.name))drop.push(o)});
  // The blade clips are authored against the untouched rig.
  const clips=[...gltf.animations.map(c=>windows[c.name]?T.AnimationUtils.subclip(c,c.name,Math.round(windows[c.name][0]*24),Math.round(windows[c.name][1]*24),24):c),
    ...createGreatswordClips(T,model,gltf.animations),...createDualBladeClips(T,model),...createArcherClips(T,model,gltf.animations),...longbladeClips(T,model)];
  for(const o of drop)o.removeFromParent();
  const bone=n=>model.getObjectByName(full(n));
  model.updateMatrixWorld(true);
  const put=(n,x)=>{const b=bone(n),p=b.getWorldPosition(new T.Vector3());p.x=x;b.position.copy(b.parent.worldToLocal(p));b.updateMatrixWorld(true)};
  for(const [S,s] of [['L',1],['R',-1]]){
    put(S+'_Shoulder',s*.03);put(S+'_UpperArm',s*frame.shoulder);put(S+'_LowerArm',s*frame.elbow);put(S+'_Hand',s*frame.hand);
    put(S+'_UpperLeg',s*frame.leg);put(S+'_LowerLeg',s*frame.leg);put(S+'_Foot',s*frame.leg);put(S+'_ToeBase',s*frame.leg);
  }
  const keep=new Set(joints.map(full));
  const ready=new Map(),home=bone('C_Hips').position.clone();
  for(const c of clips){
    const free=/^(azure|jade|mo)/.test(c.name);
    const tracks=c.tracks.filter(t=>{
      const [name,prop]=t.name.split('.');
      return keep.has(name)&&(prop==='quaternion'||prop==='position'&&name===full('C_Hips'));
    }).map(t=>t.clone());
    if(!free)for(const t of tracks)if(t.name.endsWith('.position')){const x=t.values[0]-home.x,z=t.values[2]-home.z,far=Math.hypot(x,z)>.2?.2/Math.hypot(x,z):1;const X=home.x+x*far,Z=home.z+z*far;for(let i=0;i<t.values.length;i+=3){t.values[i]=X;t.values[i+2]=Z}}
    ready.set(c.name,new T.AnimationClip(c.name,c.duration,tracks));
  }
  model.updateMatrixWorld(true);
  const inverses=joints.map(n=>bone(n).matrixWorld.clone().invert());
  const rig={model,clips:ready,inverses,make:()=>clone(model),bone:(m,n)=>m.getObjectByName(full(n))};
  for(const c of spearClips(rig))ready.set(c.name,c);
  return rig;
}

// Sample every clip into rows of bone matrices: three texels a bone, one row a frame.
export function bake(rig,takes,fps=24){
  const model=rig.make(),mixer=new T.AnimationMixer(model),bones=joints.map(n=>rig.bone(model,n));
  const rows=[],moves={},m=new T.Matrix4();
  for(const [name,{clip,from=0,to,rate=1,loop=false}] of Object.entries(takes)){
    const source=rig.clips.get(clip);if(!source)throw new Error('no clip '+clip);
    const end=to??source.duration,count=Math.max(2,Math.ceil((end-from)*fps));
    mixer.stopAllAction();
    const action=mixer.clipAction(source);action.reset().setLoop(T.LoopOnce,1).play();action.clampWhenFinished=true;
    moves[name]={start:rows.length,count,duration:(end-from)/rate,loop};
    for(let i=0;i<=count;i++){
      action.time=from+(end-from)*i/count;action.paused=false;mixer.update(0);
      model.updateMatrixWorld(true);
      const row=new Float32Array(joints.length*12);
      bones.forEach((b,j)=>{m.multiplyMatrices(b.matrixWorld,rig.inverses[j]);const e=m.elements;
        for(let r=0;r<3;r++)for(let c=0;c<4;c++)row[j*12+r*4+c]=e[c*4+r]});
      rows.push(row);
    }
  }
  const width=joints.length*3,data=new Float32Array(width*4*rows.length);
  rows.forEach((r,i)=>data.set(r,i*width*4));
  const texture=new T.DataTexture(data,width,rows.length,T.RGBAFormat,T.FloatType);
  texture.minFilter=texture.magFilter=T.NearestFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  return {texture,moves};
}
// Which two frames, and how far between them.
export function frameAt(move,t,out){
  const f=move.loop?((t/move.duration)%1+1)%1*move.count:Math.min(1,Math.max(0,t/move.duration))*move.count;
  const i=Math.min(move.count-1,Math.floor(f));
  out[0]=move.start+i;out[1]=move.start+i+1;out[2]=f-i;
  return out;
}
