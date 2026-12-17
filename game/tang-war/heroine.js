import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toonVroidHero } from '../3d-next/battle.js?v=20261213j';
import { createHeroEquipment } from '../3d-next/hero-equipment.js?v=20261213j';
import { HEROES } from '../3d-next/heroes.js?v=20261002w';
import { createMotionBlend, createHeroMovement } from '../3d-next/motion-flow.js?v=20261214b';
import { createGreatswordClips, createDualBladeClips, createArcherClips, longbladeClips } from './motion.js';
import { createStride } from './stride.js';
import { steed } from '../changan-demons/steed.js';
import { cast } from './cast.js';

// The four women. Same handle as createGeneral, so the rest of the game cannot tell them apart.
// Never pass realistic=true to the equipment: the owner does not want that face.
const windows={slash1:[.36,.95],slash2:[.42,.98],slash3:[.58,1.15],heavy:[.68,1.58],heavyfin:[0,.8]};
const weapons={violet:['violet_J_Bip_R_Hand_weapon'],azure:['azure_J_Bip_R_Hand_weapon'],amber:['amber_J_Bip_R_Hand_weapon','amber_J_Bip_L_Hand_weapon'],jade:['jade_J_Bip_L_Hand_weapon']};
const url=new URL('../assets/heroes/swordswoman-v4.glb',import.meta.url).href;

export async function loadHeroine(id,horseMaterial){
  const gltf=await new GLTFLoader().loadAsync(url),model=gltf.scene,profile=HEROES[cast[id].skin];
  const toon=toonVroidHero(model),root=new T.Group(),stable=new T.Group(),glow={value:0};
  model.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material)){o.castShadow=!!m.isMeshToonMaterial&&!m.transparent;
    if(m.isMeshToonMaterial){m.onBeforeCompile=s=>{s.uniforms.hurt=glow;s.fragmentShader='uniform float hurt;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.9);outgoingLight+=rim*vec3(1.,.62,.3)*(.12+.26*max(normal.y,0.));outgoingLight=mix(outgoingLight,vec3(1.,.25,.15),hurt);
      #include <opaque_fragment>`)};m.customProgramCacheKey=()=>'tang-war-rim'}}});
  const box=new T.Box3().setFromObject(model),scale=1.86/box.getSize(new T.Vector3()).y;
  model.scale.setScalar(scale);model.position.y=-box.min.y*scale;root.add(model);stable.add(root);stable.visible=false;
  const clips=[...gltf.animations.map(c=>windows[c.name]?T.AnimationUtils.subclip(c,c.name,Math.round(windows[c.name][0]*24),Math.round(windows[c.name][1]*24),24):c),
    ...createGreatswordClips(T,model,gltf.animations),...createDualBladeClips(T,model),...createArcherClips(T,model,gltf.animations),...longbladeClips(T,model)];
  for(const c of clips)if(!/^(azure|jade|mo)/.test(c.name))for(const t of c.tracks)if(/Hips\.position$/i.test(t.name)){const x=t.values[0],z=t.values[2];for(let i=0;i<t.values.length;i+=3){t.values[i]=x;t.values[i+2]=z}}
  const mixer=new T.AnimationMixer(model),blend=createMotionBlend(T,mixer),move=createHeroMovement(T,root,model,blend),stride=createStride(T,root,model);
  const actions=new Map(clips.map(c=>[c.name,mixer.clipAction(c)]));
  const equipment=createHeroEquipment(T,model,model.getObjectByName('Hero_sword'),false);
  await equipment.ready;equipment.apply(profile);
  const mount=steed(stable,model,horseMaterial);
  let current=null,name='',token=null,clock=0;
  function play(clip,{fade=.09,loop=false,rate=1,key=clip,from=0}={}){
    if(key===token){if(!loop)current.setEffectiveTimeScale(rate);return}token=key;
    const a=actions.get(clip);if(!a)throw new Error('clip '+clip);
    current=blend.begin(a,fade,loop);current.setLoop(loop?T.LoopRepeat:T.LoopOnce,Infinity);current.clampWhenFinished=!loop;
    current.setEffectiveTimeScale(rate);if(from)current.time=from;name=clip;
  }
  // The trail follows the two ends of whatever she holds.
  root.updateMatrixWorld(true);
  const inv=new T.Matrix4(),b=new T.Box3(),q=new T.Vector3();
  const hands=weapons[profile.id].map(n=>{
    const bone=model.getObjectByName(n)||model.getObjectByName('J_Bip_R_Hand');inv.copy(bone.matrixWorld).invert();b.makeEmpty();
    bone.traverse(o=>{const p=o.isMesh&&o.geometry.attributes.position;if(p)for(let i=0;i<p.count;i+=3)b.expandByPoint(q.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv))});
    if(b.isEmpty())b.set(new T.Vector3(),new T.Vector3(0,.8,0));
    const size=b.getSize(new T.Vector3()),mid=b.getCenter(new T.Vector3()),axis=size.x>size.y&&size.x>size.z?'x':size.y>size.z?'y':'z';
    const ends=[b.min[axis],b.max[axis]].sort((x,y)=>Math.abs(x)-Math.abs(y)),base=mid.clone(),tip=mid.clone();base[axis]=ends[1]*.25;tip[axis]=ends[1];
    return {bone,base,tip};
  });
  play('idle',{loop:true});
  return {id,root,model,hands:profile.id==='jade'?[]:hands,play,heroine:true,far:profile.id==='jade',
    get clip(){return name},
    grip(v){hands[0].bone.getWorldPosition(v);return v},
    blade(i,base,tip){const h=hands[i];h.bone.updateWorldMatrix(true,false);base.copy(h.base).applyMatrix4(h.bone.matrixWorld);tip.copy(h.tip).applyMatrix4(h.bone.matrixWorld)},
    update(o,dt,{action,yaw,mounted=false,height=0,reset=false}){
      clock+=dt;mount.restore();stride.restore();root.position.set(o.x,height,o.z);
      const state={action:mounted?'ride':action,height};
      move(state,yaw,dt,current,profile,reset);
      this.stamp=stride.update(dt,{on:!mounted&&!height&&action!=='run'&&!/^(roll|jump|death|ride)/.test(name),yaw,ground:height,reset:reset||mounted});
      mount.update({mounted,hero:{action}},root,dt);
      root.updateMatrixWorld(true);equipment.update({...state,attack:null,x:o.x*60,y:o.z*60,facing:Math.PI/2-yaw},dt);toon.update(clock);
      glow.value=Math.min(.4,o.flash*.4||0);
    },
    enter(stage){stage.add(stable);stable.visible=true;token=null},
    show(v){stable.visible=v},
    dispose(){stable.visible=false;stable.removeFromParent();token=null}
  };
}
