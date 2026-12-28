import * as T from 'three';
import { general, joints, frame } from './wardrobe.js';
import { armourMaterial } from './forge.js';
import { cast } from './cast.js';
import { body, isReady, BIG } from './sculpt.js';
import { createMotionBlend, createHeroMovement } from '../3d-next/motion-flow.js?v=20261220';
import { travelClips } from './travel.js';
import { createStride } from './stride.js';
import { steed } from '../changan-demons/steed.js';

const reach={modao:[.55,1.62],sabre:[.15,.92],scimitar:[.15,.80],shuo:[.9,1.62],glaive:[.62,1.48],bow:[-.4,.4]};
const geometries=new Map();
export const scale=1.14;
// rolling, falling and leaping clips look after their own feet
export const loose=/^(roll|jump|death|ride)/;
const nil=new T.Vector3();

// One named man: his own skeleton, weapon points for the trail, and a horse when he wants it.
export function createGeneral(scene,rig,id,horseMaterial){
  const {look,hero=false,skin}=cast[id],team=cast[id].side==='tang'?0xa3231a:0x2c3d52,who=cast[id].like||id,fine=isReady(who)?body(rig,who,look,team):null;
  const root=new T.Group();
  let model,mesh,material;
  if(fine)({model,mesh,material}=fine);
  else{
    if(!geometries.has(id))geometries.set(id,general(look));
    model=rig.make();material=armourMaterial(team);
    mesh=new T.SkinnedMesh(geometries.get(id),material);
    mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;model.add(mesh);
    mesh.bind(new T.Skeleton(joints.map(n=>rig.bone(model,n)),rig.inverses),new T.Matrix4());
    model.scale.setScalar(scale);
  }
  root.add(model);
  const stable=new T.Group();scene.add(stable);stable.add(root);
  if(fine?.cloak)stable.add(fine.cloak.mesh);
  const mixer=new T.AnimationMixer(model),blend=createMotionBlend(T,mixer),move=createHeroMovement(T,root,model,blend),stride=createStride(T,root,model);
  const actions=new Map(),travel=fine?travelClips(rig,id,model):null;
  const act=name=>{let a=actions.get(name);if(!a){const c=travel?.get(name)||rig.clips.get(name);if(!c)throw new Error('clip '+name);actions.set(name,a=mixer.clipAction(c))}return a};
  let mount=null,current='',currentAction=null,token=null;
  function play(name,{fade=.09,loop=false,rate=1,key=name,from=0}={}){
    if(key===token){if(!loop)currentAction.setEffectiveTimeScale(rate);return}
    const was=currentAction?.getClip(),phase=was?.strideLength?currentAction.time/was.duration:0;token=key;
    const a=act(name);a.setLoop(loop?T.LoopRepeat:T.LoopOnce,Infinity);a.clampWhenFinished=!loop;
    currentAction=blend.begin(a,fade,loop);
    if(phase&&a.getClip().strideLength)currentAction.time=phase*a.getClip().duration;
    currentAction.setLoop(loop?T.LoopRepeat:T.LoopOnce,Infinity);currentAction.clampWhenFinished=!loop;
    currentAction.setEffectiveTimeScale(rate);if(from)currentAction.time=from;current=name;
  }
  const hands=[[look.weapon==='bow'?'L':'R',hero&&look.weapon==='bow'?null:look.weapon],['L',look.off]].filter(h=>h[1]).map(([S,w])=>{
    const i=joints.indexOf(S+'_Hand'),s=S==='R'?-1:1,inv=rig.inverses[i];
    const at=z=>new T.Vector3(s*(frame.hand+.045),frame.arm-.012,z).applyMatrix4(inv).add(fine?fine.grip[S]:nil);
    const k=BIG[who]||1;return {bone:rig.bone(model,S+'_Hand'),base:at(reach[w][0]*k),tip:at(reach[w][1]*k)};
  });
  return {
    id,root,model,material,mesh,play,hands,
    travel(speed,fallback,armed=true){
      if(!travel)return play(fallback,{loop:true,fade:.14});
      const gait=speed===0?'rest':speed<(current==='walk'||current==='stroll'?3.35:2.85)?armed?'walk':'stroll':armed?'dash':'jog';
      play(gait,{loop:true,fade:speed===0?.18:.12});
    },
    get clip(){return current},
    blade(i,base,tip){const h=hands[i];h.bone.updateWorldMatrix(true,false);base.copy(h.base).applyMatrix4(h.bone.matrixWorld);tip.copy(h.tip).applyMatrix4(h.bone.matrixWorld)},
    update(o,dt,{action,yaw,mounted=false,height=0,reset=false}){
      o.poser?.restore();mount?.restore();stride.restore();
      root.position.set(o.x,height,o.z);
      const profile={id:hero?skin:look.weapon==='modao'?'azure':'x'};
      move({action:mounted?'ride':action,height},yaw,dt,currentAction,profile,reset);
      o.poser?.update(dt,o.pose,o.beat||0,reset);
      if(fine&&!mounted)root.position.y=height+fine.settle(dt,reset);
      this.stamp=stride.update(dt,{on:!o.pose&&!mounted&&!height&&action!=='run'&&!loose.test(current),yaw,ground:height,reset:reset||mounted});
      if(mounted&&!mount){mount=steed(stable,model,horseMaterial)}
      fine?.cloth?.(dt,reset,mounted);
      fine?.cloak?.update(dt,fine.bindChest,height,reset);
      if(mount)mount.update({mounted,hero:{action}},root,dt);
      material.hurt.value=Math.min(.6,o.flash*.55||0);
    },
    show(v){stable.visible=v},
    wield(v){for(const x of fine?.blades||[])x.visible=v},
    edge(l,c){fine?.edge(l,c)},
    dispose(){scene.remove(stable);mixer.stopAllAction();fine?.dispose()}
  };
}
