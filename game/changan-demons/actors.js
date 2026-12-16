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
import { createCombatFx, QUALITY } from '../3d-next/combat-fx.js?v=20261213b';
import { createBattleLight } from '../3d-next/battle-light.js';
import { X,Z,point } from './director.js';
import { createDemon } from './demons.js';
import { surfaces } from './sculpt.js';
import { formation } from './formation.js';
import { corpses } from './corpses.js';
import { steed } from './steed.js?v=2';

function warrior(gltf,root,assets){
  const heroModel=gltf.scene,hero=new THREE.Group();
  const look=toonVroidHero(heroModel);
  const edge={value:new THREE.Color()};
  heroModel.traverse(o=>{
    if(!o.isMesh)return;
    const paints=[].concat(o.material);
    o.castShadow=paints.some(m=>m.isMeshToonMaterial&&!m.transparent);
    for(const m of paints){
      if(!m.isMeshToonMaterial)continue;
      m.onBeforeCompile=shader=>{
        shader.uniforms.edge=edge;
        shader.fragmentShader='uniform vec3 edge;\n'+shader.fragmentShader
          .replace('#include <opaque_fragment>',`
            float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.9);
            outgoingLight+=rim*mix(edge,vec3(1.,.54,.21),.5+.5*normal.x)*(.14+.28*max(normal.y,0.));
            #include <opaque_fragment>`);
      };
      m.customProgramCacheKey=()=> 'changan-rim';
    }
  });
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
  const mount=steed(root,heroModel,assets.material);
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
    edge.value.setHex(profile.tint);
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
      case 'swing':if(e.flurry&&!e.extra&&id==='violet')play('slash'+(e.index%3+1),.4);break;
      case 'finale':if(id==='violet'&&e.phase==='hold')play('musouFinish',.62);break;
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
    mount.restore();
    moveHero(h,Math.PI/2-h.facing,dt,currentAction,a.heroProfile,reset);
    mount.update(a,hero,dt);
    hero.updateMatrixWorld(true);
    equipment.update(h,dt);
    look.update(a.time);
  }
  return {dress,event,update,hero,heroModel};
}

export async function actors(renderer,small,camera){
  const loader=new GLTFLoader();
  const [human,oni,assets]=await Promise.all([
    loader.loadAsync('../assets/heroes/swordswoman-v4.glb'),
    loader.loadAsync('../assets/enemies/oni-v2.glb'),surfaces()
  ]);
  const shared=prepareRiggedOni(THREE,oni),root=new THREE.Group();
  const environment=createHeroEnvironment(THREE,renderer);
  const player=warrior(human,root,assets);
  const units=new Map(),fallen=[];
  const ranks=formation(root,assets,small),bodies=corpses(small);
  let area;
  const ground=(x,z)=>area.world.floor(x,z);
  const arrows=createArrowFx(THREE,root,ground);
  // The arena already controls slow motion. Only borrow hit reactions,
  // motion echoes and the short swing effects from the shared renderer.
  const combat=createCombatFx({THREE,scene:root,camera,hero:player.hero,heroModel:player.heroModel,
    sword:player.heroModel.getObjectByName('Hero_sword'),groundAt:ground,timing:'game',
    quality:{...QUALITY[small?'mobile':'desktop'],haptics:false}});
  await combat.ready;
  const light=createBattleLight(THREE,root,ground);
  let tint;
  const pos=new THREE.Vector3();
  function dress(a){
    player.dress(a.heroProfile,a.save.outfits[a.heroProfile.id]);
    tint=new THREE.Color(a.heroProfile.tint).toArray();
    combat.setTheme(a.heroProfile.musouTheme,a.heroProfile.id);
  }
  function enter(a){
    area=a;
    for(const actor of [...units.values(),...fallen])actor.dispose();
    units.clear();fallen.length=0;bodies.clear();
    a.world.scene.add(root);
    a.world.scene.environment=environment.texture;
    arrows.reset();light.reset();combat.reset();dress(a);
    update(a,0,true);
  }
  function event(e,a){
    player.event(e,a);
    arrows.onEvent(e.type==='arrow'&&a.mounted?{...e,height:(e.height||0)+.75}:e);
    const x=X(e.x??a.hero.x),z=Z(e.y??a.hero.y);
    pos.set(x,ground(x,z),z);
    light.onEvent(e,pos,a.heroProfile.tint);
    const bow=a.heroProfile.id==='jade'&&['slash','swing','airSlash'].includes(e.type);
    if(!bow&&!e.flurry&&!e.type.startsWith('musou')){
      combat.onEvent(e.type==='hit'?{...e,tint}:e,pos);
    }
    const actor=units.get(e.enemyId);
    if(actor&&e.type==='telegraph')actor.onTelegraph(e.duration);
    if(actor&&e.type==='hit'){
      const source=e.source==='art'?'heavy':e.source;
      actor.onHit(source==='attack'||e.hp<=0||a.enemies.some(q=>q.id===e.enemyId&&q.rise>0)?source:'attack',e.hp>0);
    }
    if(e.type==='toss'){
      units.delete(e.enemyId);
      if(actor)fallen.push(actor);
      bodies.add(e,actor,ground(x,z));
    }
  }
  function renderUnit(a,e,k,dt,ally=false){
    let actor=units.get(k);
    const p=ally?e:point(e);
    if(!actor){
      actor=ally?createRiggedOni(THREE,shared,'grunt',clone,{style:'ally'}):createDemon(shared,assets,e,a.area);
      if(!small&&(!e.guise||e.truth))actor.root.traverse(o=>{if(o.isSkinnedMesh&&o.material===assets.material)o.castShadow=true});
      actor.image=!!e.image;
      units.set(k,actor);root.add(actor.root);
      actor.root.rotation.y=ally?0:Math.PI/2-e.facing;
      actor.root.position.set(p.x,p.y,p.z);
      actor.onSpawn();
    }
    const m=actor.root;
    if(ally){
      m.rotation.y=Math.atan2(X(a.hero.x)-p.x,Z(a.hero.y)-p.z);
      // Soldiers still under the spell shake their heads at the water's edge.
      if(e.state==='wait')m.rotation.y+=.55*Math.sin(a.time*5+e.origin.x);
      m.position.set(p.x,p.y,p.z);
      actor.update(e.state&&e.state!=='stand'?'chase':e.cast-a.time>1.2?'attack':'idle',a.time,dt);
      return;
    }
    const yaw=Math.PI/2-e.facing-m.rotation.y;
    m.rotation.y+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*Math.min(1,dt*12);
    m.rotation.x=e.tumble?.x||0;m.rotation.z=e.tumble?.z||0;
    m.position.set(p.x,p.y+(e.lift||0)+(e.tumble?.35:0),p.z);
    actor.update(e.action,e.actionTime,dt,e,e.rise!==undefined?{y:e.lift,vy:e.rise}:e.held&&e.lift>.2?{y:e.lift,vy:.4}:null);
  }
  function update(a,dt,reset=false){
    assets.time.value=a.time;
    player.update(a,dt,reset);
    // A soldier pressed against the lens would hide the whole field.
    const hx=X(a.hero.x),hz=Z(a.hero.y);
    let ex=camera.position.x-hx,ez=camera.position.z-hz;
    const reach=Math.hypot(ex,ez)||1;
    ex/=reach;ez/=reach;
    const clear=p=>{
      // While a lord is presented, the guards in front step out of the picture.
      if(a.portrait){
        const q=a.portrait,x=p.x-q.x,z=p.z-q.z,along=x*q.ex+z*q.ez;
        return along<.6||Math.abs(x*q.ez-z*q.ex)>1.5-.1*along;
      }
      const x=p.x-hx,z=p.z-hz,along=x*ex+z*ez;
      if(along<1.5)return true;
      if(along>reach+2)return true;
      return Math.abs(x*ez-z*ex)>.5+.62*along/reach;
    };
    const live=new Set();
    bodies.update(dt,ground,p=>combat.onEvent({type:'sidestep'},pos.copy(p)));
    const near=ranks(a,units,bodies.loose,clear);
    for(const e of a.enemies){
      // Ritual objects take blows like a foe, but the scene effects draw them.
      if(e.prop||e.hidden)continue;
      live.add(e.id);
      if(near.has(e.id)){
        renderUnit(a,e,e.id,dt);
        const {root}=units.get(e.id);
        root.visible=e.role==='boss'||e.image||clear(root.position);
      }
      else if(units.has(e.id)){units.get(e.id).dispose();units.delete(e.id)}
    }
    for(const ally of [...a.allies,...(a.lost||[])]){live.add(ally);renderUnit(a,ally,ally,dt,true)}
    for(const [id,actor] of units)if(!live.has(id)){
      units.delete(id);
      // A false likeness, or one who has slipped out of sight, leaves no body.
      if(actor.image||a.enemies.some(e=>e.id===id&&e.hidden)){actor.dispose();continue}
      actor.onKill();fallen.push(actor);
    }
    for(let i=fallen.length-1;i>=0;i--){
      const actor=fallen[i];
      if(!bodies.pose(actor,dt))actor.update('dead',0,dt);
      actor.root.visible=clear(actor.root.position);
      if(actor.finished()||i<fallen.length-(small?16:38)){bodies.drop(actor);actor.dispose();fallen.splice(i,1)}
    }
    arrows.update(dt,a.projectiles);
    light.update(dt);
    combat.update(dt,dt,{heroAction:a.hero.action,heroTint:tint,attacking:a.heroProfile.id==='jade'?false:undefined});
  }
  return {root,enter,dress,update,event};
}
