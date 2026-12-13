import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { toonVroidHero } from '../3d-next/battle.js?v=20261213j';
import { createHeroEquipment } from '../3d-next/hero-equipment.js?v=20261213j';
import { createHeroMovement, createMotionBlend } from '../3d-next/motion-flow.js?v=20261213d';
import { createGreatswordClips, createDualBladeClips, createArcherClips } from '../3d-next/hero-motion.js?v=20261213d';
import { createHeroEnvironment } from '../3d-next/hero-hair.js?v=20261213h';
import { prepareRiggedOni, createRiggedOni } from '../3d-next/oni.js?v=20261213d';
import { createArrowFx } from '../3d-next/hero-bow.js?v=20261002w';
import { createHeroSpecialFx } from '../3d-next/hero-special-fx.js?v=20261213a';
import { X,Z,point } from './director.js';
import { regions } from './regions.js';
import { demonRig } from './demons.js';
import { steed } from './steed.js';

function warrior(gltf,root){
  const heroModel=gltf.scene,hero=new THREE.Group();
  const look=toonVroidHero(heroModel);
  root.add(hero);
  const sourceBounds = new THREE.Box3().setFromObject(heroModel);
  const scale = 1.78 / sourceBounds.getSize(new THREE.Vector3()).y;
  heroModel.scale.setScalar(scale);
  heroModel.position.y = -sourceBounds.min.y * scale;
  hero.add(heroModel);
  const mixer = new THREE.AnimationMixer(heroModel);
  const SWING_WINDOWS = { slash1: [0.36, 0.95], slash2: [0.42, 0.98], slash3: [0.58, 1.15], heavy: [0.68, 1.58], heavyfin: [0, 0.8] };
  const clips = gltf.animations.map(clip => {
    const window = SWING_WINDOWS[clip.name];
    if (!window) return clip;
    const cut = THREE.AnimationUtils.subclip(clip, clip.name, Math.round(window[0] * 24), Math.round(window[1] * 24), 24);
    return cut;
  });
  clips.push(...createGreatswordClips(THREE, heroModel, gltf.animations), ...createDualBladeClips(THREE, heroModel), ...createArcherClips(THREE,heroModel,gltf.animations));
  const actions = new Map(clips.map(clip => [clip.name, mixer.clipAction(clip)]));
  for (const clip of clips) for (const track of clip.tracks) {
    if (/^(azure|jade)/.test(clip.name) || !/Hips\.position$/i.test(track.name)) continue;
    const x = track.values[0], z = track.values[2];
    for (let i = 0; i < track.values.length; i += 3) { track.values[i] = x; track.values[i + 2] = z; }
  }
  let currentAction = null;
  let currentName = '';
  const motionBlend = createMotionBlend(THREE, mixer);
  const moveHero = createHeroMovement(THREE, hero, heroModel, motionBlend);
  function play(name, duration = 0) {
    if (currentName === name && duration === 0) return;
    const loop = duration === 0;
    const blend = loop ? (/idle$/i.test(name) ? .18 : .115) : name.startsWith('azure') ? .14 : .08;
    const next = motionBlend.begin(actions.get(name) || actions.get('idle'), blend, loop);
    next.setEffectiveTimeScale(loop ? 1 : next.getClip().duration / duration);
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    currentAction = next;
    currentName = name;
  }
  play('idle');
  const equipment=createHeroEquipment(THREE,heroModel,heroModel.getObjectByName('Hero_sword'),true);
  const mount=steed(root,heroModel);
  const dyes=[null,[0x111527,0xe6b35f],[0xb02624,0xffbf70],[0xe9eeff,0x6cb1cf]];
  const originals=new Map(),panels=new Map();
  function recolor(panel,outfit){
    if(!panels.has(panel)){
      const compile=panel.onBeforeCompile;
      const state={};
      panel.onBeforeCompile=function(shader,builder){
        compile.call(this,shader,builder);
        const {thread,silk,backing}=shader.uniforms;
        if(!thread||!silk||!backing)return;
        const saved=[thread,silk,backing].map(u=>u.value.clone());
        state.update=()=>{
          if(!state.outfit){
            [thread,silk,backing].forEach((u,i)=>u.value.copy(saved[i]));
            return;
          }
          const [base,trim]=dyes[state.outfit];
          thread.value.setHex(trim);silk.value.setHex(base);backing.value.setHex(base);
        };
        state.update();
      };
      panels.set(panel,state);
    }
    const state=panels.get(panel);
    if(state.outfit!==outfit){
      state.outfit=outfit;
      state.update?.();
    }
  }
  function dress(profile,outfit){
    for(const [material,color] of originals)material.color.copy(color);
    originals.clear();
    equipment.apply(profile);
    heroModel.traverseVisible(o=>{
      for(const m of [].concat(o.material||[])){
        if(!m.color)continue;
        const panel=/_(cape|tabard|sash)/.test(o.name);
        if(panel)recolor(m,outfit);
        if(!outfit)continue;
        const [base,trim]=dyes[outfit];
        if(!originals.has(m))originals.set(m,m.color.clone());
        if(panel||/Charcoal pinstripe|Plum damask|Bottoms_01/.test(m.name))m.color.setHex(base);
        if(/Lavender binding|Brushed brass/.test(m.name))m.color.setHex(trim);
      }
    });
    currentName='';
  }
  function event(e,a){
    const p=a.heroProfile,id=p.id;
    switch(e.type){
      case 'slash':play(a.attack?.clip||(e.kind==='heavy'?'charge':'combo'+e.combo),a.attack?.duration||.5);break;
      case 'dodge':play(p.dodge?.clip||'roll',p.dodge?.duration||.42);break;
      case 'special':play(id==='violet'?'charge':id+'Ult',id==='violet'?.72:p.flurry.standard.duration);break;
      case 'swing':if(e.flurry&&id==='violet')play('slash'+(e.index%3+1),.5);break;
      case 'musouFinish':if(id==='violet')play('musouFinish',.62);break;
      case 'jump':play(id==='jade'?'jadeIdle':'jump',e.duration||.8);break;
      case 'plunge':play(id==='jade'?'jadeIdle':'plunge',.5);break;
      case 'airAttackStart':play(e.clip,e.duration);break;
      case 'airSlash':if(id!=='jade')play('airSlash',.32);break;
      case 'hurt':play('hurt',.38);break;
      case 'dead':play('death',1);break;
    }
  }
  function update(a,dt,reset){
    const h=a.hero,id=a.heroProfile.id;
    const action=a.mounted&&h.action==='run'?'idle':h.action;
    if(!a.climbing&&['idle','run'].includes(action))play(['azure','jade'].includes(id)?id+(action==='run'?'Run':'Idle'):action);
    hero.position.set(X(h.x),h.ground+(h.height||0),Z(h.y));
    moveHero(h,Math.PI/2-h.facing,dt,currentAction,a.heroProfile,reset);
    mount.update(a,hero,dt);
    hero.updateMatrixWorld(true);
    equipment.update(h,dt);
    look.update(a.time);
  }
  return {dress,event,update,hero};
}

export async function actors(renderer,small){
  const loader=new GLTFLoader();
  const [human,oni]=await Promise.all(['heroes/swordswoman-v4','enemies/oni-v2'].map(s=>loader.loadAsync('../assets/'+s+'.glb')));
  const shared=prepareRiggedOni(THREE,oni),root=new THREE.Group();
  const environment=createHeroEnvironment(THREE,renderer);
  const player=warrior(human,root);
  const units=new Map(),fallen=[];
  let area;
  const ground=(x,z)=>area.world.floor(x,z);
  const arrows=createArrowFx(THREE,root,ground);
  const flare=createHeroSpecialFx(THREE,root,ground,{capacity:small?48:96});
  const pos=new THREE.Vector3();
  function dress(a){
    player.dress(a.heroProfile,a.save.outfits[a.heroProfile.id]);
    flare.setStyle(a.heroProfile.id);
  }
  function enter(a){
    area=a;
    for(const actor of [...units.values(),...fallen])actor.dispose();
    units.clear();fallen.length=0;
    a.world.scene.add(root);
    a.world.scene.environment=environment.texture;
    arrows.reset();dress(a);
    update(a,0,true);
  }
  function event(e,a){
    player.event(e,a);
    arrows.onEvent(e);
    const x=X(e.x??a.hero.x),z=Z(e.y??a.hero.y);
    flare.onEvent(e,pos.set(x,ground(x,z),z));
    const actor=units.get(e.enemyId);
    if(actor&&e.type==='telegraph')actor.onTelegraph(e.duration);
    if(actor&&e.type==='hit')actor.onHit(e.source,e.hp>0);
  }
  function renderUnit(a,e,k,dt,ally=false){
    let actor=units.get(k);
    const p=ally?e:point(e);
    if(!actor){
      const style=ally?'ally':e.role==='elite'?'captain':e.role;
      actor=createRiggedOni(THREE,ally?shared:demonRig(shared,e,a.area),ally?'grunt':e.role,clone,
        {style,appearance:e.id,chapter:e.secret?4:regions.indexOf(a.area)%5});
      if(!ally){
        actor.root.traverse(o=>{if(o.material===shared.outline)o.visible=false});
      }
      units.set(k,actor);root.add(actor.root);
      actor.root.rotation.y=ally?0:Math.PI/2-e.facing;
      actor.root.position.set(p.x,p.y,p.z);
      actor.onSpawn();
    }
    const m=actor.root;
    if(ally){
      m.rotation.y=Math.atan2(X(a.hero.x)-p.x,Z(a.hero.y)-p.z);
      actor.update(e.cast-a.time>1.2?'attack':'idle',a.time,dt);
      return;
    }
    const yaw=Math.PI/2-e.facing-m.rotation.y;
    m.rotation.y+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*Math.min(1,dt*12);
    m.position.set(p.x,p.y+(e.lift||0),p.z);
    actor.update(e.action,e.actionTime,dt,e);
  }
  function update(a,dt,reset=false){
    player.update(a,dt,reset);
    const live=new Set();
    for(const e of a.enemies){live.add(e.id);renderUnit(a,e,e.id,dt)}
    for(const ally of a.allies){live.add(ally);renderUnit(a,ally,ally,dt,true)}
    for(const [id,actor] of units)if(!live.has(id)){
      units.delete(id);actor.onKill();fallen.push(actor);
    }
    for(let i=fallen.length-1;i>=0;i--){
      const actor=fallen[i];
      actor.update('dead',0,dt);
      if(actor.finished()||fallen.length>14){actor.dispose();fallen.splice(i,1)}
    }
    arrows.update(dt,a.projectiles);
    flare.update(dt);
  }
  return {root,enter,dress,update,event};
}
