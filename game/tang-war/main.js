import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { War, TANG, YAN, turn } from './war.js';
import { arena, equip, finishArena, modes } from './pass.js';
import { begin } from './mission.js';
import { battles, byId } from './battles.js';
import { cast } from './cast.js';
import { arts } from './arts.js';
import { musou, tempo } from './musou.js';
import { loadRig } from './rig.js';
import { createTroops } from './troops.js';
import { weapon, earned, edge } from './smith.js';
import { createGeneral } from './generals.js';
import { prepare, sculpted, isReady } from './sculpt.js';
import { spearLands } from './spear.js';
import { loadHeroine } from './heroine.js';
import { reflections, height } from './land.js';
import { createPlace } from './places.js';
import { createProps } from './props.js';
import { createAtlas } from './atlas.js';
import * as saves from './save.js';
import { createEffects } from './effects.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { breeze } from './forge.js';
import { surfaces } from '../changan-demons/sculpt.js';
import { createSound } from './sound.js';
import { kit } from './foley/kit.js';
import { score } from './score/tracks.js';
import { createDrama } from './drama.js';
import { createFlames } from './flames.js';
import { scenes } from './scenes.js';
import { books } from './voice/lines.js';

const $=id=>document.getElementById(id),{sin,cos,PI,min,max,hypot,atan2,random,floor}=Math;
const query=new URLSearchParams(location.search);
const small=matchMedia('(pointer:coarse)').matches||query.has('mobile'),quality=small?.6:1;
const store={get(k){try{return localStorage.getItem('tang-war.'+k)}catch{return null}},set(k,v){try{localStorage.setItem('tang-war.'+k,v)}catch{}}};
const audio=createSound({kit,score,small,storage:{getItem:k=>store.get('sound.'+k),setItem:(k,v)=>store.set('sound.'+k,v)}});

$('loadtext').textContent='啟動 3D 畫面……';
const renderer=new T.WebGLRenderer({canvas:$('field'),antialias:false,powerPreference:'high-performance'});
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
let ratio=min(devicePixelRatio||1,small?1.25:1.5);
// People, weapons and sparks live on the stage. The stage is carried into whichever place we fight in.
let scene=new T.Scene();const stage=new T.Group(),camera=new T.PerspectiveCamera(50,1,.1,600),shine=reflections(renderer);scene.add(stage);
const target=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,samples:small?2:4}),composer=new EffectComposer(renderer,target);
const view=new RenderPass(scene,camera);composer.addPass(view);
const bloom=new UnrealBloomPass(new T.Vector2(8,8),.34,.5,.92);if(!small)composer.addPass(bloom);composer.addPass(new OutputPass());
function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);composer.setPixelRatio(ratio);composer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener('resize',resize);

let flames,drama,owed=null,rig,troops,place,placeId=null,fx,hud,war,horseMat,hero,input,props,atlas,battle=null,mode='loading',page=0,pages=[],after=null;
let save=saves.read(store);const keepSave=()=>saves.write(store,save);const women={};
const actors=new Map(),portraits={};
const eye={yaw:0,pitch:.23,radius:6.7,free:0,shake:0,x:0,y:2,z:50,fov:50,close:null};
// How long after a captured clip begins the blade lands. Used to line up picture and blow.
const lands={azureSweep:.28,azureRise:.26,azureSlam:.66,moSpin:.21,moLeap:.47,combo1:.33,combo2:.33,combo3:.24,combo4:.36,heavy:.49,heavyfin:.28,slash1:.24,slash2:.19,slash3:.19,
  amberCut1:.19,amberCut2:.11,amberCut3:.16,amberCut4:.16,amberCut5:.11,amberCut6:.17,amberStab:.28,amberFlip:.26,amberHeavy:.14,jadeShot:.24,jadeDouble:.24,jadeFan:.36,jadeBurst:.24,jadePierce:.64,jadeSpread:.36,...spearLands};
const setMode=m=>{mode=m;document.body.className=m};

function shoot(){
  // Faces for the panels come from the men themselves.
  const s=new T.Scene();s.background=new T.Color(0x4a2c1c);s.environment=shine;s.environmentIntensity=.6;
  const l=new T.DirectionalLight(0xffd9a8,3);l.position.set(2,3,3);s.add(l,new T.HemisphereLight(0xbfd0ee,0x6b4a30,1));
  const c=new T.PerspectiveCamera(22,1,.1,20),rt=180;renderer.setPixelRatio(1);renderer.setSize(rt,rt,false);
  for(const id of Object.keys(cast)){if(portraits[id])continue;
    const a=createGeneral(s,rig,id,horseMat);a.play('idle',{loop:true});a.update({x:0,z:0,flash:0},.01,{action:'idle',yaw:0,reset:true});a.update({x:0,z:0,flash:0},.4,{action:'idle',yaw:0});
    s.updateMatrixWorld(true);const p=rig.bone(a.model,'C_Head').getWorldPosition(new T.Vector3());
    const q=rig.bone(a.model,'C_Head').getWorldQuaternion(new T.Quaternion()),d=new T.Vector3(cast[id].side==='tang'?.28:-.28,.02,1).normalize().applyQuaternion(q);
    s.background.set(cast[id].side==='tang'?0x5a2418:0x26303d);
    c.position.copy(p).addScaledVector(d,1.45);c.position.y+=.05;c.lookAt(p.x,p.y+.085,p.z);
    renderer.setRenderTarget(null);renderer.render(s,c);portraits[id]=renderer.domElement.toDataURL('image/jpeg',.85);a.dispose();
  }
}
// Everybody a battle calls on, read off its own script, so their bodies are there before they are.
// Are there townspeople in this battle?
const crowd=x=>typeof x==='function'?/\.(folk|convoy)\(/.test(String(x)):!!x&&typeof x==='object'&&Object.values(x).some(crowd);
const calls=(x,seen=new Set())=>{if(typeof x==='function'||typeof x==='string'){for(const m of String(x).matchAll(/[a-z]+\d?/g)){const b=cast[m[0]]?.like||m[0];if(sculpted[b])seen.add(b)}}else if(x&&typeof x==='object')for(const k in x)calls(x[k],seen);return seen};
// Faces in the panels are cut from the same drawings the bodies were made from.
const drawn='po su yancap nan yao zanmo guo li bi pugu wang xun bai cheng nanj lei cuig malin luo cui tian anshou lirg sun shi hong chuan qi yue yehu menwu gai linghu cai zhang yang mazh antq zhou xud chaoyi longx kid dreamer kang baba digger doc helan wangda quanx riyueb gaohui hunj'.split(' ');
function faces(){for(const id of drawn)portraits[id]='art/faces/'+id+'.webp'}
function clearField(){for(const a of actors.values())a.dispose();actors.clear();hero?.dispose();hero=null}
const person=id=>{if(women[id]){const w=women[id];w.enter(stage);return w}return createGeneral(stage,rig,id,horseMat)};

let saved=null;
let free=false;// 自由模式: any battle, any fighter, nothing written in the story's record
function keep(){const s=war.script;if(s.arena||s.index<1||!s.battle)return saved=null;
  saved={id:battle.id,school:war.schoolIndex,hero:war.hero.id,hard:war.hard,from:s.index,taken:[...s.taken],stats:{...war.stats},power:war.hero.power,real:war.real};if(!free){save.mid=saved;keepSave()}}
let loadingWar=0,sky={to:'',k:0,want:0};
// The words a battle uses for the hour, and whose sky that is.
const hours={night:'night',dawn:'dawn',smoke:'smoke',curfew:'curfew'};
async function newWar(id,heroId,again,challenge){
  const ticket=++loadingWar;clearField();battle=byId[id];saved=again||null;
  await Promise.all([prepare([heroId,...calls(battle)]),troops.ready(battle.side,crowd(battle.parts))]);if(ticket!==loadingWar)return false;
  const b=battle,random=Math.random;
  const E=edge(weapon(save.arms[heroId],cast[heroId].weaponName).level),B=free||challenge?saves.freeBoost(b):saves.boost(save,b);
  const w=new War({hero:heroId,hard:again?again.hard:save.hard,crowd:small?120:210,field:b.field,boost:{...B,power:B.power*E.power,edge:E.level},random});
  if(again){Object.assign(w.stats,again.stats);w.hero.power=again.power;w.real=again.real;w.hero.gauge=100}
  // The place first: its walls decide where men may stand.
  if(placeId!==b.place||place?.camps){scene.remove(stage);place?.dispose();const probe={field:b.field,solids:[],side:b.side,tents:b.tents,bases:(b.camps||[]).map(c=>({...c,r:c.r||9,flag:1})),walls:null};
    const p=await createPlace(b.place,probe,renderer,{quality,small});if(ticket!==loadingWar)return false;place=p;place.probe=probe;placeId=b.place;place.camps=probe.bases.length>0;
    scene=place.scene;view.scene=scene;scene.environment??=shine;if(place.reserve)scene.environmentIntensity=place.theme.stars?.25:.5;scene.add(stage)}
  sky={to:'',k:0,want:0};place.mood?.('night',0);(place.ward||place.siege)?.doors(0,true);
  w.solids=place.probe.solids;w.walls=place.probe.walls;war=w;
  if(id==='tongguan'){
    w.schoolIndex=again?.school??save.schools[heroId];equip(w,w.schoolIndex);
  }
  if(challenge)arena(w,b,challenge);
  else begin(w,b,{from:again?.from||0,taken:again?.taken,mates:b.heroes});
  place.probe.bases.forEach((c,i)=>Object.defineProperty(c,'flag',{configurable:true,get:()=>war.bases[i]?.flag??1,set(){}}));
  hero=person(heroId);hero.play(arts[heroId].idle,{loop:true});hero.edge?.(E.level,cast[heroId].tint??0xffffff);
  audio.lines(books[b.id]);{const L=books[b.id];if(L)for(const p of b.parts)for(const s of scenes[p.scene]?.shots||[]){for(const u of [s.art&&`art/${s.art}.webp`,s.line&&faceOf(s.line[0],s.line[2])])if(u){const i=new Image();i.src=u}}}
  props.reset();w.rear=troops.stand(!challenge&&place.reserve?reserves(b):[]);if(w.rear.length)w.reach.n=b.field.n-14;hud.start(w,cast[heroId]);
  Object.assign(eye,{yaw:0,pitch:.23,free:0,shake:0,kick:0,snap:undefined,close:null,was:false,x:w.hero.x,z:w.hero.z,near:undefined});
  camera.far=place.reserve?600:420;camera.updateProjectionMatrix();
  return true;
}
function reserves(b){
  const F=b.field,k=small?.5:1,L=[];if(F.clip||/canyon|ward|shoal/.test(b.place))return L;
  for(const x of [-.72,-.26,.26,.72].map(v=>v*F.w)){if(!place.theme.wall&&!place.theme.siege)L.push({side:0,x,z:F.s+10,cols:Math.round(11*k)+1,rows:small?2:4,kind:Math.abs(x)<20?'blade':'spear'});if(place.theme.river!=='north')L.push({side:1,x,z:F.n-12,cols:Math.round(12*k)+1,rows:small?2:4})}
  return L;
}

// ---- pictures of people ----------------------------------------------
// How he stands behind his weapon, and the blows a 大招 is made of when his everyday ones will not do.
const glowing=()=>war.hero.state==='special'?musou[war.hero.art.special.kind].glow:null;
const stands=A=>A.far?'gong':({spear:'qiang',chuan:'mo',hong:'shuang'})[A.kit]||'dao';
const acts={shatter:['azureSlam','moLeap'],pits:['qiangSlam','qiangPlunge'],pierce:['qiangLunge'],snipe:['jadePierce'],storm:['amberCut6'],give:['combo4'],ring:['slash3','heavy'],part:['azureSweep','slash3']};
const vb=new T.Vector3(),vt=new T.Vector3();
function showHero(dt,real){
  const h=war.hero,A=h.art;let action='act',yaw=h.yaw;
  const key=h.state+h.swing;
  if(h.mounted){
    action=h.speed>1?'run':'idle';
    const s=war.time-(h.rideSwing??-9);
    if(s<.34)hero.play(A.kit==='spear'?'qiangSweep':'slash1',{key:'ride'+h.rideSwing,rate:1.7,fade:.05});else hero.play('idle',{loop:true,fade:.14});
  }else switch(h.state){
    case 'idle':action='idle';if(hero.travel)hero.travel(0,A.idle);else hero.play(A.idle,{loop:true,fade:.16});break;
    case 'run':action='run';if(hero.travel)hero.travel(h.speed,A.run);else hero.play(A.run,{loop:true,rate:max(.72,min(1.25,h.speed/A.speed)),fade:.095});break;
    case 'move':{
      const m=h.move,clip=m.clip==='land'?'heavyfin':m.clip,rate=(m.clip==='land'?1.4:(lands[clip]||.2)/m.hits[0])*h.quick;
      hero.play(clip,{key,rate,fade:min(m.heavy?.1:.068,m.hits[0]*.6/h.quick),from:m.clip==='land'?.26:0});
      if(m.loopSpin&&h.t<m.hits.at(-1))yaw+=h.t*19;
      break;
    }
    case 'guard':{
      const w=stands(A),s=war.time-(h.parried??-9),k='guard'+(h.blocks||0);
      if(s<.46)hero.play(w+'Parry',{key:'parry'+h.blocks,rate:1.1,fade:.03});
      else if(h.struckAt&&war.time-h.struckAt<.3)hero.play(w+'Block',{key:k,rate:1,fade:.02});
      else hero.play(w+'Guard',{loop:true,fade:.07});
      break;
    }
    case 'dodge':hero.play('roll',{key:'dodge'+h.roll,rate:2.5,from:.1,fade:.04});break;
    case 'jump':hero.play('jump',{key:'jump',rate:1.1,fade:.06});break;
    case 'plunge':hero.play(h.big&&A.kit!=='spear'?'heavyfin':A.air,{key:'plunge',rate:1,fade:.05});break;
    case 'hurt':hero.play('hurt',{key:'hurt'+h.hp,rate:1.3,fade:.04});break;
    case 'down':hero.play('death',{key:'down'+h.hp,rate:2,fade:.05});break;
    case 'dead':hero.play('death',{key:'dead',rate:1,fade:.06});break;
    case 'special':{
      const kind=A.special.kind,{beats:many,beat}=tempo(A,h.grand),b=Math.floor((h.t-.55)/beat),P=acts[kind]||A.chain.filter(c=>!c.heavy).map(c=>c.clip);
      if(h.t<.55)hero.play(A.kit==='luo'?'jadeGuard':A.kit==='spear'?'qiangRoar':'moRoar',{key:'roar',rate:A.kit==='spear'?2:1.5,fade:.08});
      else if(b<many){
        if(kind==='stand'||kind==='give'&&b<many/2){const w=stands(A),s=h.t-.55-b*beat;hero.play(w+(s>.2?'Block':'Guard'),{key:(s>.2?'take':'hold')+b,loop:s<=.2,fade:.05})}
        else{const c=P[b%P.length];hero.play(c,{key:'beat'+b,rate:(lands[c]||.24)/(h.grand?.21:.26),fade:.07})}
        if(musou[kind].spin)yaw+=h.t*musou[kind].spin;
      }
      else{const c={chuan:'azureSlam',luo:'jadePierce',spear:'qiangSlam'}[A.kit]||'heavyfin';hero.play(c,{key:'final',rate:lands[c]/.62,fade:.08})}
      break;
    }
  }
  hero.root.visible=true;
  // 大漠旋風: the sand goes round with her.
  if(h.state==='special'&&A.special.kind==='storm'&&h.t>.5&&dt)for(let i=0;i<(small?3:7);i++){const r=1.2+random()*8,a=h.t*7-r*.55+i*2.1,x=h.x+sin(a)*r,z=h.z+cos(a)*r;fx.dust(x,z,1,{r:.2,up:3+r*.5,speed:3.5,size:.7+r*.12,grow:2.6,life:.8,alpha:.42,color:[.78,.58,.34]});if(i%3===0)fx.ember(x,.4+random()*3,z)}
  hero.update({x:h.x,z:h.z,flash:h.hurtT},dt,{action,yaw,mounted:h.mounted,height:h.y});
  if(hero.stamp>.45)fx.dust(h.x,h.z,5,{r:.35,speed:1.6,size:.35,life:.7});
  const hot=!A.far&&(h.state==='move'||h.state==='special'&&h.t>.5||h.state==='plunge'||h.mounted&&war.time-(h.rideSwing??-9)<.4);
  hero.hands.forEach((_,i)=>{
    hero.blade(i,vb,vt);const t=fx.trail('hero'+i);const k=(h.state==='special'?1.5:h.move?.heavy&&h.state==='move'?1.25:.85)*(1+.07*(h.edge-1));
    t.material.uniforms.power.value=k;const c=h.edge>=5?0x8fc4ff:h.edge>=4?0xff8a3a:cast[h.id].tint;const glow=h.state==='special'&&musou[A.special.kind].glow;glow?t.material.uniforms.color.value.setRGB(...glow):t.material.uniforms.color.value.set(c);t.push(vb,vt,dt||.0001,hot);
    // A fine blade shows it.
    if(h.edge>=3&&random()<(h.edge-1)*.10){const k=.25+random()*.75,x=vb.x+(vt.x-vb.x)*k,y=vb.y+(vt.y-vb.y)*k,z=vb.z+(vt.z-vb.z)*k;if(h.edge===4)fx.ember(x,y,z);fx.flash(x,y,z,.16,h.edge>=5?[.5,.75,1]:h.edge===4?[1,.5,.15]:[.8,.9,1],.16)}
    if(hot&&h.state==='special'&&random()<.7)fx.aura(vt.x,vt.y-.4,vt.z);
  });
}
function showOfficers(dt){
  for(const o of war.officers){
    let a=actors.get(o.id);
    if(o.gone){if(a){a.dispose();actors.delete(o.id)}continue}
    if(!a){actors.set(o.id,a=person(o.who));a.play(o.style.idle,{loop:true})}
    const S=o.style;let action='act';
    if(o.held)a.play('death',{key:'held',rate:3,fade:.08});
    else if(o.mounted&&(o.state==='run'||o.state==='flee')){action='run';a.play('idle',{loop:true,fade:.15})}
    else switch(o.state){
      case 'idle':action='idle';a.travel(0,S.idle);break;
      case 'run':action='run';a.travel(o.gait||5,S.run);break;
      case 'tell':a.play(o.move.clip,{key:'tell'+o.move.clip+o.lastTell,rate:(lands[o.move.clip]||.3)*.45/o.move.tell,fade:.12});break;
      case 'attack':{const L=lands[o.move.clip]||.3;a.play(o.move.clip,{key:'atk'+o.id+Math.round((war.time-o.t)*10),rate:L*.6/o.move.hit+.12,from:L*.40,fade:.03});break}
      case 'hit':a.play('hurt',{key:'hit'+Math.round((war.time-o.t)*20),rate:1.6,fade:.04});break;
      case 'broken':a.play('hurt',{key:'broken'+Math.round((war.time-o.t)*4)+(o.flinch||0),rate:.42,fade:.1});break;
      case 'fallen':a.play('death',{key:'fallen',rate:.9,fade:.06});break;
      case 'flee':action='run';a.play(S.run,{loop:true});
    }
    a.update(o,dt,{action,yaw:o.yaw,height:o.held?o.y:0,mounted:!!o.mounted&&(o.state==='run'||o.state==='flee')});
    if(o.risen&&o.alive&&dt&&random()<.6)fx.aura(o.x,.1,o.z,[1,.22,.1]);
    const hot=o.state==='attack'&&o.t<o.move.dur*.75;
    a.hands.forEach((_,i)=>{a.blade(i,vb,vt);const t=fx.trail(o.id+'-'+i);t.material.uniforms.color.value.set(!o.side?0xffc070:o.state==='attack'&&o.move.hard?0xff4a30:0xb9c8e6);t.material.uniforms.power.value=.8;t.push(vb,vt,dt||.0001,hot);
      if((o.state==='tell'||o.onPhase&&o.state==='attack'&&!o.struck)&&o.move.hard&&o.side&&o.target===war.hero){
        const k=random(),strike=o.onPhase&&o.state==='attack'&&o.move.hit-o.t<.24;
        fx.flash(vb.x+(vt.x-vb.x)*k,vb.y+(vt.y-vb.y)*k,vb.z+(vt.z-vb.z)*k,strike?1.18:.5,[1,.12,.06],.14)}
      if(o.state==='broken'&&random()<.3)fx.flash(o.x+random()-.5,2.1+random()*.3,o.z+random()-.5,.22,[1,.9,.4],.25)});
  }
}

// ---- spoken words ------------------------------------------------------
const bare=t=>t.replace(/[^\p{L}\p{N}]/gu,''),book=()=>books[battle?.id];
const lineOf=(who,text)=>book()?.said[who+'|'+bare(text)];
const faceOf=(who,mood)=>mood&&book()?.faces.includes(who)?`art/faces/mood/${who}-${mood}.webp`:portraits[who];
// One line under the picture; returns how long it takes to say.
function caption(who,text,mood=0,wait=0){
  const box=$('drsay');clearTimeout(caption.later);box.className='';if(!who)return 0;
  const on=()=>{$('drname').textContent=cast[who].name;$('drtext').textContent=text;$('drface').style.backgroundImage=`url(${faceOf(who,mood)})`;box.className='on'+(battle.id==='tongguan'||$('drart').classList.contains('on')?' bare':'');if(c)audio.speak(c,{under:.4})};
  const c=lineOf(who,text)?.clip;if(wait)caption.later=setTimeout(on,wait*1000);else on();return c?c[1]:.9+bare(text).length*.2;
}
// Events that came after the call for a scene wait until it is over.
function act(id,rest){
  const s=scenes[id];if(!s||free||window.__noscene||window.__blind)return hear(rest);
  owed=rest;hero.show?.(false);for(const a of actors.values())a.show(false);for(const k of [...$('feed').children])k.remove();input.reset();audio.heat=0;
  if(s.music)tune(s.music);setMode('scene');
  drama.play(s,()=>{setMode('play');hero.show?.(true);for(const a of actors.values())a.show(true);const h=war.hero;Object.assign(eye,{yaw:0,free:0,shake:0,close:null,was:false,x:h.x,z:h.z,near:undefined});camera.position.set(h.x,3,h.z+8);camera.fov=50;camera.updateProjectionMatrix();input.reset();music='';
    if(war.script.index===0)hud.banner(battle.title,battle.sub+'　'+battle.year+' 年'+battle.date,'big',3);const e=owed;owed=null;hear(e);follow()});
}

// ---- what just happened ----------------------------------------------
const shake=v=>{eye.shake=min(1,max(eye.shake,v))};
const pan=(x,z)=>{const h=war.hero,d=hypot(x-h.x,z-h.z);return 1/(1+(d/14)**2)};
let koMark=0,music='';
function tune(n,o){if(music!==n){music=n;audio.playMusic(n,o)}}
// Three pieces a battle: the fight, the moment everyone comes at once, the last general.
const songs={tongguan:['theme','themeC','final'],changan:['arms','battle','steel'],yongqiu:['fearless','brave','knight'],baisha:['theme','themeC','steel'],liangzhou:['silk','arms','final'],taiyuan:['orch','battle','steel'],
  haojian:['fearless','tropic','slave'],suiyang:['theme','themeC','battle'],xiangji:['brave','arms','final'],luoyang:['arms','tropic','steel'],yecheng:['knight','brave','slave'],muma:['silk','brave','battle'],
  heyang:['arms','knight','steel'],zhaojue:['fearless','brave','battle'],xueye:['orch','tropic','knight'],lantian:['theme','themeC','final'],fengtian:['knight','battle','slave'],jingyang:['theme','themeC','steel']};
const finale=()=>war.script.index===battle.parts.length-1;
let peak=0,desperate=false;
function tunes(){
  const [a,b,c]=songs[battle.id]||['theme','themeC','steel'],P=war.script.part||{};
  if(war.script.phase==='walk')return 'map';
  if(desperate)return c==='steel'?'themeC':'steel';
  if((P.sneak&&!P.rush||war.peace)&&peak<1)return 'night';
  // The theme has a second voice: the same tune with a singer, for when she loses her temper.
  if(a==='theme'&&!finale()&&war.hero.rage>0)return 'themeC';
  return finale()?c:P.hold||P.rush||peak>0?b:a;
}
// The music follows the fight: at the next bar it turns into what tunes() asks for.
function follow(){
  const [a,b,c]=songs[battle.id]||[];audio.expect(finale()?[c,c==='steel'?'themeC':'steel']:war.script.index===battle.parts.length-2?[b,c,a]:[a,b,c]);
  tune(tunes(),{cue:true});
}
// Her own voice, now and then. Nobody shouts at every blow.
const throat=()=>'v_'+(['chuan','yue','hong','luo'].includes(war.hero.id)?war.hero.id:'man');
let shouted=0,links=0,full=0;
const shout=(kind,odds,gap=1.2,o={})=>{if(war.time-shouted<gap&&war.time>=shouted||random()>odds)return;if(audio.play(throat()+kind,{gain:.55,...o}))shouted=war.time};
// What her weapon says as it goes through the air: each link of the chain a little higher.
const heft={chuan:.82,li:.82,malin:.82,hong:1.14,pugu:1.1,bi:.95,wang:.95,bai:.95,lei:.95};
function whoosh(e){
  const h=war.hero,k=heft[h.id]||1,up=1+.035*((e.stage||1)-1);
  if(h.art.far){audio.play('bow',{gain:e.heavy?1:.85,rate:(e.heavy?.8:1)*up});if(e.heavy)audio.play('whoom',{gain:.4,rate:1.3})}
  else{audio.play(e.heavy?'whoom':'swing',{gain:e.heavy?.9:.7,rate:k*up});audio.play('shing',{gain:e.heavy?.6:.4,rate:k*up*(e.heavy?.85:1),delay:.02})}
  e.heavy?shout('_big',.4,2.6):shout('',(e.stage||1)>3?.25:.07,4);
}
// Every fifty blows the drums step up; a full bar of the great blow rings once.
function pulse(){
  const h=war.hero,step=floor(h.combo/50);
  if(step>links){audio.play('taiko',{gain:1,rate:1+min(6,step)*.04});audio.play('bo',{gain:.55});if(step%2===0)audio.play('hey',{gain:.9,delay:.08})}
  links=step;
  const bars=h.gauge>=100?2:h.gauge>=50?1:0;if(bars>full)audio.play('ready',{gain:bars>1?.6:.4,rate:bars>1?1.122:1});full=bars;
  audio.heat=war.over||mode!=='play'?0:h.rage>0?3:h.combo>=120?2:h.combo>=50?1:0;
}
function hear(events){
  let ko=0,captain=false;
  const cue=events.findIndex(e=>e.type==='scene');if(cue>=0){const rest=events.slice(cue+1);hear(events.slice(0,cue));return act(events[cue].id,rest)}
  for(const e of events)switch(e.type){
    case 'swing':whoosh(e);break;
    case 'hit':{
      if(e.heavy&&!e.at){
        eye.kick=.2;fx.dust(e.x,e.z,min(10,e.n+3),{speed:4,life:.36,size:.34,grow:1.25});
      }
      const n=e.n;audio.play(e.at?'arrow':e.heavy?'chop':'cut',{gain:min(1,.62+n*.05)});if(!e.at)audio.play('thump',{gain:min(1,.5+n*.06),rate:e.heavy?.8:1});else if(n>2)audio.play('arrow',{gain:.8,delay:.04,rate:.9});
      if(n>3)audio.play('cut',{gain:.6,delay:.03,rate:.92});if(n>6&&!e.at)audio.play('thump',{gain:.8,delay:.05,rate:.9});if(e.heavy&&n>2)audio.play('boom',{gain:min(.95,.35+n*.05)});
      if(e.kills>4)audio.play('taiko',{gain:min(1,.5+e.kills*.05),delay:.02});if(e.kills>11){audio.play('slam',{gain:.6});audio.play('bo',{gain:.5,delay:.03})}
      shake(e.heavy?.22+min(.35,n*.02):.07+min(.12,n*.012));
      const y=1.1;
      // Arrows bite where the men stand, not at the bow.
      if(e.at)for(const [x,z] of e.at){fx.sparks(x,y+random()*.4,z,e.heavy?9:6,{speed:e.heavy?10:8});fx.flash(x,y+random()*.4,z,e.heavy?1.7:1.15,[.75,1,.7])}
      else for(let i=0;i<min(5,n);i++){const a=random()*6.28,r=random()*1.4;fx.sparks(e.x+sin(a)*r,y+random()*.5,e.z+cos(a)*r,e.heavy?9:5,{speed:e.heavy?10:7});fx.flash(e.x+sin(a)*r,y+random()*.5,e.z+cos(a)*r,e.heavy?1.5:.95)}
      break;
    }
    case 'ko':ko++;captain||=e.captain;if(random()<.5)fx.blood(e.x,1,e.z,4);break;
    case 'clash':audio.play('clash',{gain:e.far?.18:.6});fx.sparks(e.x,1.2,e.z,e.far?4:10);break;
    case 'thud':if(random()<.5){audio.play('fall',{gain:.45*pan(e.x,e.z)});fx.dust(e.x,e.z,2,{life:.6,alpha:.22})}break;
    case 'quake':fx.quake(e.x,e.z,e.r,{foe:e.foe,heavy:e.heavy!==false,color:glowing()});audio.play('boom',{gain:.95*pan(e.x,e.z)});audio.play('stone',{gain:.5*pan(e.x,e.z)});shake((e.foe?.5:.42)*pan(e.x,e.z)*min(1.4,e.r/5));break;
    case 'rift':fx.pillar(e.x,e.z,{r:1,tall:4.2,life:.45,color:glowing()||undefined});fx.dust(e.x,e.z,5,{size:.7,grow:2.2});audio.play('stone',{gain:.6,rate:1+e.i*.05});shake(.2);break;
    case 'art':hud.art(e.name);shout('_big',.85,.7);break;
    case 'guard':audio.play('armour',{gain:.35,rate:1.3});break;
    case 'block':{const x=e.x+sin(e.yaw)*.7,z=e.z+cos(e.yaw)*.7;war.hero.struckAt=war.time;audio.play('clash',{gain:e.hard?.95:.65,rate:e.hard?.8:1+random()*.2});audio.play('armour',{gain:.4});if(e.hard)audio.play('boom',{gain:.45,rate:1.3});fx.sparks(x,1.25,z,e.hard?22:9,{dir:e.yaw,speed:e.hard?9:6});fx.flash(x,1.25,z,e.hard?1.6:.8,[1,.85,.5]);shake(e.hard?.42:.12);if(e.hard){fx.dust(e.x,e.z,8,{speed:3});hud.art('擋住！')}break}
    case 'parry':{const x=e.x+sin(e.yaw)*.7,z=e.z+cos(e.yaw)*.7;audio.play('parry',{gain:1});audio.play('taiko',{gain:.8,delay:.02});if(e.hard){audio.play('bo',{gain:.6,delay:.04});audio.duck(.6,.2,.6)};fx.sparks(x,1.3,z,34,{speed:11,color:[1,.9,.6]});fx.flash(x,1.3,z,2.6,[1,.95,.75],.16);fx.quake(e.x,e.z,3.4,{heavy:false});hud.art('彈開！');shake(e.hard?.6:.4);break}
    case 'lance':for(let i=0;i<e.len;i+=.9){const x=e.x+sin(e.yaw)*i,z=e.z+cos(e.yaw)*i;fx.flash(x,1.2,z,1.5-.5*i/e.len,[1,.75,.35],.2);if(i%2<.9)fx.dust(x,z,2,{speed:4,size:.6,grow:2})}audio.play('whoom',{gain:.9,rate:1.3});break;
    case 'sink':fx.dust(e.x,e.z,9,{r:1.6,speed:2,up:4,size:1,grow:3.2,life:1.2,alpha:.5,color:[.36,.27,.18]});break;
    case 'dodge':audio.play('swing',{gain:.6,rate:.74});fx.dust(e.x,e.z,4,{life:.6});break;
    case 'breach':
      hud.art('破陣');fx.dust(e.x,e.z,14,{life:.6,speed:6});audio.play('clash',{gain:.8});break;
    case 'counter':
      hud.art('回身一擊');audio.play('parry',{gain:.78,rate:.85});eye.kick=.24;
      fx.sparks(e.x,1.2,e.z,26,{speed:9,color:[1,.83,.4]});break;
    case 'slip':eye.kick=.14;audio.play('rise',{gain:.5,rate:1.6});audio.play('jade',{gain:.6,rate:1.2});fx.burst(e.x,e.z,[.4,.75,1]);hud.art('完美閃避');break;
    case 'jump':audio.play('step',{gain:.5});audio.play('swing',{gain:.35,rate:.9});shout('',.25,2);break;
    case 'land':audio.play('step',{gain:.6,rate:.8});fx.dust(e.x,e.z,5,{life:.5});break;
    case 'mount':audio.play('neigh',{gain:.8});fx.dust(e.x,e.z,12,{speed:4});break;
    case 'dismount':audio.play('step',{gain:.6});break;
    case 'trample':audio.play('thump',{gain:.8,rate:.8});shake(.12);fx.dust(e.x,e.z,4,{speed:4});break;
    case 'hurt':if(!eye.shown&&mode==='play'&&!war.hero.mounted&&war.stats.damage>30){eye.shown=true;hud.hint(small?'按住「擋」，前面打來的都擋得住':'按住 E，前面打來的都擋得住')}if(e.hard||e.dmg>14)shout('_hurt',e.hard?1:.5,.9);audio.play('thump',{gain:.95,rate:.8});if(e.hard)audio.play('boom',{gain:.7});audio.play('armour',{gain:.6});hud.hurt(e.hard?1:min(.7,.18+e.dmg*.022));shake(e.hard?.65:.28);fx.sparks(war.hero.x,1.2,war.hero.z,8,{color:[1,.3,.2]});break;
    case 'heal':audio.play('heal',{gain:.8});fx.heal(e.x,e.z);break;
    case 'nogauge':audio.play('deny',{gain:.8});break;
    case 'special':
      hud.banner(e.name,e.line,'art',1.3);audio.duck(.5,.5,.6);audio.play('rise',{gain:.7,rate:1.4});audio.play('gong',{gain:.8});audio.play('taiko',{gain:1});audio.play('taiko',{gain:.8,delay:.14});audio.play(throat()+'_big',{gain:1,delay:.12,rate:.96});shouted=war.time;audio.play('hey',{gain:.8,delay:.4});fx.burst(e.x,e.z,musou[e.kind].glow);shake(.4);break;
    case 'pop':fx.quake(e.x,e.z,e.r,{heavy:false,color:glowing()||[.5,1,.55]});fx.pillar(e.x,e.z,{r:1,tall:4.5,life:.35,color:glowing()||[.5,1,.55]});fx.dust(e.x,e.z,6,{speed:5,size:.6,grow:2.4});fx.sparks(e.x,.8,e.z,10,{speed:10});audio.play('boom',{gain:.6*pan(e.x,e.z),rate:1.25});shake(.22*pan(e.x,e.z));break;
    case 'sweep':fx.quake(e.x,e.z,e.r*.75,{heavy:false,color:glowing()||[.5,1,.55]});audio.play('whoom',{gain:.6,rate:1.2});break;
    case 'flare':fx.pillar(e.x,e.z,{r:1.5,tall:4.5,life:.45,color:[1,.45,.12]});for(let i=0;i<10;i++)fx.ember(e.x+random()*3-1.5,.4+random(),e.z+random()*3-1.5);audio.play('charge',{gain:.45,rate:1.3});break;
    case 'riders':audio.play('charge',{gain:.9});audio.play('taiko',{gain:.9});audio.play(e.foot?'cheer':'horn',{gain:.6});break;
    case 'mend':fx.heal(e.x,e.z);if(e.quiet)break;hud.art('回血');audio.play('heal',{gain:.7});break;
    case 'duo':{
      const a=cast[war.hero.id],b=cast[e.o.who];hud.duo(war.hero.id,e.o.who,a.name,b.name);audio.play('gong',{gain:1});audio.play('taiko',{gain:1});audio.duck(.2,1.3,1);audio.play('hey',{gain:1,delay:.12});audio.play('roar',{gain:.9,delay:.4});audio.play('charge',{gain:1,delay:.3});
      fx.burst(e.x,e.z,[1,.8,.3]);fx.pillar(e.x,e.z,{r:2.6,tall:12,life:1});fx.pillar(e.o.x,e.o.z,{r:2.6,tall:12,life:1});shake(.7);break}
    case 'duoEnd':fx.quake(e.x,e.z,15);for(let i=0;i<12;i++){const a=i*PI/6;fx.pillar(e.x+sin(a)*7,e.z+cos(a)*7,{r:1.1,tall:9,life:.7,color:[1,.6,.2]});fx.dust(e.x+sin(a)*5,e.z+cos(a)*5,8,{size:.9,grow:3,speed:6})}hud.art('合體！');audio.play('slam',{gain:1,rate:.85});audio.play('bo',{gain:.8});audio.play('cheer',{gain:1,delay:.3});shake(1);break;
    case 'beat':{
      audio.play('whoom',{gain:.8,rate:.9});audio.play('chop',{gain:1});audio.play('taiko',{gain:.9,rate:1+e.beat*.04});if(e.beat%3===2)audio.play('hey',{gain:.55});shake(.34);
      const w=e.kind==='wall'?8.5:e.kind==='charge'?6:2.5,rx=cos(e.yaw),rz=-sin(e.yaw);
      for(let i=-3;i<=3;i++){const x=e.x+rx*i*w/3,z=e.z+rz*i*w/3;fx.sparks(x,1.2,z,6,{speed:9,dir:e.yaw});fx.dust(x,z,3,{speed:4,size:.6,grow:2.2});fx.flash(x,1.2,z,1.5,musou[e.kind].glow,.14)}
      break;
    }
    case 'bolt':fx.pillar(e.x,e.z,{r:.5,tall:9,life:.3,color:[1,.5,.15]});fx.quake(e.x,e.z,1.8,{heavy:false});audio.play('arrow',{gain:.5});break;
    case 'specialEnd':{const color=musou[e.kind].glow;fx.quake(e.x,e.z,9,{color});fx.burst(e.x,e.z,color);fx.pillar(e.x,e.z,{r:5,tall:10,life:.9,color});audio.duck(.4,.3,.8);audio.play('slam',{gain:1});audio.play('bo',{gain:.8,delay:.02});audio.play('gong',{gain:.8});audio.play('cheer',{gain:.7,delay:.4});shake(1);break}
    case 'tell':if(e.hard){audio.play('clap',{gain:.9,rate:.8});audio.play('rise',{gain:.4,rate:1.7})};break;
    case 'officerSwing':audio.play('whoom',{gain:.8*pan(e.o.x,e.o.z),rate:.9});break;
    case 'broken':hud.art('破綻！');audio.play('parry',{gain:.8,rate:.8});audio.play('boom',{gain:.8});audio.play('bo',{gain:.6,delay:.05});audio.duck(.4,.3,.8);audio.play('gong',{gain:.5,rate:1.3});fx.burst(e.x,e.z,[1,.85,.3]);shake(.4);break;
    case 'calm':follow();break;
    case 'rage':follow();hud.banner('狂！','砍更快，打更痛，停不下來','art',1.5);audio.play(throat()+'_big',{gain:1,rate:.94});shouted=war.time;audio.play('slam',{gain:.8});audio.play('roar',{gain:.8,delay:.15});audio.play('bo',{gain:.8});fx.burst(e.x,e.z,[1,.8,.3]);fx.pillar(e.x,e.z,{r:2.2,tall:9,life:.8});fx.quake(e.x,e.z,6,{heavy:false});shake(.7);break;
    case 'surge':hud.banner(e.text,'別數了，全部打飛！','big',2.6);peak=1;follow();audio.play('horn',{gain:1,rate:.8});audio.play('horn',{gain:.9,rate:1.1,delay:.5});audio.play('taiko',{gain:1});audio.play('taiko',{gain:1,delay:.3});audio.play('charge',{gain:1,delay:.2});break;
    case 'wave':hud.banner(e.text,e.small||'',e.last?'big':'foe',2.2);if(e.last){peak=1;follow()}audio.play('horn',{gain:1,rate:.8+e.n*.08});audio.play('taiko',{gain:1});audio.play('taiko',{gain:1,delay:.25});if(e.last){audio.play('charge',{gain:1,delay:.3});audio.play('roar',{gain:.8});shake(.4)}break;
    case 'generalLow':if(e.o.chief){hud.banner('主將危險！','快去救'+e.o.name+'，他倒下這一仗就輸了','foe',2.6);audio.play('horn',{gain:.9,rate:.9});audio.play('taiko',{gain:.9})}else hud.feed(e.o.name+'快撐不住了','foe');break;
    case 'allyRout':hud.banner(e.o.name+'敗走','我軍氣勢大跌','foe',2.4);audio.play('horn',{gain:.8,rate:.75});break;
    case 'relief':hud.banner('援軍到了！','一起衝','big',2.6);audio.play('horn',{gain:.8,rate:1.12});audio.play('cheer',{gain:1});audio.play('taiko',{gain:1});audio.play('taiko',{gain:1,delay:.2});audio.play('charge',{gain:1,delay:.1});shake(.6);break;
    case 'turning':
      desperate=!e.duel;follow();audio.play('gong',{gain:.8});audio.play('taiko',{gain:.9,delay:.12});
      fx.quake(e.x,e.z,5,{foe:true});fx.dust(e.x,e.z,16,{speed:6,life:.6});shake(.38);
      hud.banner(e.duel?'對刀':'斷後',e.duel?'燕軍退開，留神慢刀':'兩翼來騎，守住中路','foe',1.55);break;
    case 'rise':hud.banner(e.o.name+' 發狠了','只剩一半血，他要拚命','foe',2.6);desperate=true;follow();audio.play('v_man_big',{gain:1,rate:.8});audio.play('slam',{gain:.9});audio.play('bo',{gain:.8});audio.play('taiko',{gain:1});audio.play('boom',{gain:.9,rate:.8});fx.quake(e.x,e.z,7,{foe:true});fx.pillar(e.x,e.z,{r:2.4,tall:10,life:.9,color:[1,.2,.1]});shake(.9);break;
    case 'raider':hud.banner(e.o.name,'帶兵殺過來了','foe',1.8);hud.feed(e.o.name+' 殺進來了');audio.play('horn',{gain:.8,rate:.9});audio.play('taiko',{gain:.9});break;
    case 'officerDown':if(e.o.minor){hud.art('打倒'+e.o.name+'！');hud.feed('大招加滿一些，敵兵嚇跑了');audio.play('gong',{gain:.8,rate:1.2});audio.play('cheer',{gain:.9,delay:.2});fx.burst(e.x,e.z);fx.quake(e.x,e.z,5);shake(.6);break}else{
      const n=e.o.name,by=e.by?.hero?cast[war.hero.id].name:e.by?.name||'唐軍';
      hud.banner('敵將敗走',n,'big',3);hud.feed(by+' 打敗了 '+n);
      audio.duck(.12,1.1,1.4);audio.play('slam',{gain:.9});audio.play('v_man_big',{gain:.8,rate:.82,delay:.05});audio.play('gong',{gain:.9});audio.play('taiko',{gain:1});audio.play('taiko',{gain:1,delay:.2});audio.play('cheer',{gain:1,delay:.7});fx.burst(e.x,e.z);fx.quake(e.x,e.z,6);shake(.9);
      if(e.by?.hero)eye.close={t:1.55,x:e.x,z:e.z};break;
    }
    case 'allyDown':hud.feed(e.o.name+' 倒下了','foe');break;
    case 'retreat':hud.banner(e.o.name+' 撤退','','',2);audio.play('horn',{gain:.7});audio.play('neigh',{gain:.7});break;
    case 'officer':hud.banner(e.o.name,e.o.title,e.o.side?'foe':'',2.8);audio.play('taiko',{gain:1});audio.play('taiko',{gain:1,delay:.16});audio.play('bo',{gain:.8,delay:.32});audio.play('horn',{gain:.8,delay:.1});break;
    case 'say':hud.say(e,cast);break;
    case 'save':keep();break;
    case 'goal':if(e.phase!=='won'){keep();peak=0;desperate=false;audio.play('drum',{gain:.7});audio.play('pluck',{gain:.7,delay:.12});follow()}if(battle.id!=='tongguan')hud.feed('目標：'+e.text);break;
    case 'part':fx.heal(war.hero.x,war.hero.z);hud.feed('喘口氣，體力恢復了');break;
    case 'volley':props.volley(e);if(e.mate)audio.play('bow',{gain:.4*pan(e.x,e.z)});break;
    case 'blink':fx.pillar(e.x0,e.z0,{r:.6,tall:3,life:.3,color:[.7,.5,1]});fx.burst(e.x,e.z,[.75,.6,1]);for(let i=0;i<9;i++){const k=i/8;fx.flash(e.x0+(e.x-e.x0)*k,1.2,e.z0+(e.z-e.z0)*k,1.1,[.7,.55,1],.22)}audio.play('whoom',{gain:.8,rate:1.3});break;
    case 'crack':audio.play(e.kind==='flag'?'cut':'wood',{gain:.55,rate:.8+random()*.2});fx.sparks(e.x,1.4,e.z,4,{color:[1,.8,.5]});fx.dust(e.x,e.z,1);break;
    case 'smashed':audio.play('chop',{gain:1,rate:.7});audio.play('boom',{gain:.7});audio.play('wood',{gain:1,rate:.6});shake(.5);fx.quake(e.x,e.z,4,{heavy:false});fx.dust(e.x,e.z,14,{size:.9,grow:3,speed:4});if(e.kind==='grain'||e.kind==='ship')fx.pillar(e.x,e.z,{r:2.4,tall:7,life:.8,color:[1,.45,.1]});
      hud.art({cage:'開了！',grain:'燒起來了！',tower:'倒了！',ship:'沉了！',flag:'旗倒了！'}[e.kind]||'破！');break;
    case 'roll':audio.play('stone',{gain:.6*pan(e.x*.6,e.z)});break;
    case 'peace':hud.hint('刀先收起來。慢慢走');break;
    case 'arrived':fx.heal(e.u.x,e.u.z);if(random()<.4)audio.play('jade',{gain:.5});break;
    case 'doors':(place.ward||place.siege)?.doors(e.v,e.now);break;
    case 'sky':if(place.mood){const to=hours[e.to];if(to)sky.to=to;sky.want=to?1:0;place.gorge?.burning(to==='smoke');if(e.fast){sky.k=sky.want;place.mood(sky.to||'night',sky.k)}else if(!to||to==='dawn')hud.feed('天亮了');else hud.feed(to==='smoke'?'煙把太陽遮住了':'天黑了')}break;
    case 'drum':fx.quake(e.x,e.z,e.r*.6,{color:[1,.7,.25]});fx.dust(e.x,e.z,10,{speed:7,size:.8,grow:3});audio.play('taiko',{gain:1});audio.play('taiko',{gain:1,rate:.7,delay:.04});audio.play('boom',{gain:.7});shake(.5);break;
    case 'lit':fx.pillar(e.x,e.z,{r:1.3,tall:8,life:.8,color:[1,.45,.12]});for(let i=0;i<14;i++)fx.ember(e.x+random()-.5,1+random()*2,e.z+random()-.5);audio.play('boom',{gain:.4,rate:1.5});hud.feed('點著了');break;
    case 'doused':fx.smoke(e.x,1,e.z);fx.smoke(e.x,2,e.z);hud.feed('一堆火被滅掉了','foe');break;
    case 'neigh':audio.play('neigh',{gain:.8*(.6+random()*.4),rate:.9+random()*.25});break;
    case 'alarm':hud.art('被看到了！');audio.play('gong',{gain:.9,rate:1.4});shake(.3);break;
    case 'sprung':if(e.struck)hud.banner('埋伏！','他們嚇呆了，快打！','big',2);audio.play('charge',{gain:1});audio.play('roar',{gain:.8});shake(.5);break;
    case 'grab':hud.art('抓到了！');audio.play('cheer',{gain:1});audio.play('gong',{gain:.8});audio.play('neigh',{gain:.8});fx.burst(e.x,e.z,[1,.85,.3]);shake(.5);break;
    case 'glint':fx.flash(e.x,2,e.z,1.1,[1,.9,.5],.3);fx.aura(e.x,1.4,e.z,[1,.85,.3]);break;
    case 'storm':hud.banner('大風來了','天黑了','foe',2.6);audio.play('boom',{gain:.8,rate:.6});break;
    case 'pit':props.pit(e);fx.dust(e.x,e.z,40,{r:9,speed:8,size:1.6,grow:6,life:2.4,alpha:.5});audio.play('stone',{gain:1,rate:.6});audio.play('boom',{gain:1,rate:.7});shake(1);break;
    case 'rally':hud.banner(e.text,'','',2.6);audio.play('horn',{gain:.9});audio.play('charge',{gain:.9,delay:.3});break;
    case 'cheer':audio.play('cheer',{gain:.9});break;
    case 'horn':audio.play('horn',{gain:.95,rate:e.foe?.82:1});break;
    case 'lock':eye.free=0;audio.play('lock',{gain:e.on?1:.6,rate:e.on?1:.84});$('lock').classList.toggle('fresh',e.on);hud.hint(e.on?'鎖定'+(war.hero.lock?.name||'')+'。再按一次放開':'放開鎖定');break;
    case 'face':eye.snap=war.hero.yaw+PI;eye.free=0;break;
    case 'hint':hud.hint(small?e.touch:e.text);break;
    case 'camp':hud.banner(e.base.name,'打倒守兵，逼守將出來','foe',2);audio.play('drum',{gain:.9});break;
    case 'captain':hud.hint('守將出來了！');audio.play('horn',{gain:.8,rate:.9});break;
    case 'captured':hud.banner('攻下'+e.base.name,'體力恢復','',2.6);audio.play('horn',{gain:.9});audio.play('cheer',{gain:1,delay:.2});fx.burst(e.base.x,e.base.z);break;
    case 'won':tune('victory');audio.play('cheer',{gain:1});break;
    case 'arrow':if(random()<.4)audio.play('bow',{gain:.4*pan(e.x,e.z)});break;
  }
  if(ko){if(ko>1||random()<.5)audio.play('death',{gain:.32});if(ko>3)audio.play('grunt',{gain:.4,delay:.06});
    const n=war.stats.ko,k=Math.floor(n/100);if(k>koMark){koMark=k;if(k<10||k%5===0)hud.banner(k*100+' 人擊破',k<10?'體力、大招都補了一些':'',k%5?'':'big',1.8);audio.play('gong',{gain:.8});audio.play('bo',{gain:.7});audio.play(k%5?'hey':'cheer',{gain:.9,delay:.1})}}
}

// ---- the marker -------------------------------------------------------
const mv=new T.Vector3();
function showMarker(){
  const m=war.script.mark,el=$('marker'),h=war.hero;
  if(!m||mode!=='play'||war.over){el.style.display='none';return}
  const d=hypot(m.x-h.x,m.z-h.z);mv.set(m.x,m.tall?m.tall+1:m.r>3?7:m.kind?4.2:3.1,m.z).project(camera);
  let x=mv.x,y=mv.y;const behind=mv.z>1;if(behind){x=-x;y=-.85}
  const a=war.script.arena?.74:.90,b=y>0?.46:.62;if(behind||Math.abs(x)>a||Math.abs(y)>b){const k=max(Math.abs(x)/a,Math.abs(y)/b);if(k>1){x/=k;y/=k}}
  el.style.display=(d<3&&!m.r||m.onPhase&&!behind&&d<9&&Math.abs(mv.x)<.85)?'none':'block';el.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px) translate(-50%,-100%)`;
  el.lastChild.textContent=Math.round(d)+' 步';
}

// ---- camera -----------------------------------------------------------
const look=new T.Vector3(),at=new T.Vector3(),lockAt=new T.Vector3();
function film(dt,real){
  if(mode!=='play'&&mode!=='paused'&&mode!=='result')return;
  const h=war.hero;
  eye.free=max(0,eye.free-real);
  const speed=h.speed||0;
  const foe=war.officers.filter(o=>o.alive&&!o.gone&&o.side&&o.engaged).sort((a,b)=>hypot(a.x-h.x,a.z-h.z)-hypot(b.x-h.x,b.z-h.z))[0];
  const lock=h.lock;
  if(foe&&!lock&&!eye.told&&mode==='play'&&hypot(foe.x-h.x,foe.z-h.z)<16){eye.told=true;hud.hint(small?'按「鎖」鎖定他，鏡頭會一直對著他':'按 Q 鎖定他，鏡頭會一直對著他')}
  if(lock){const t=turn(atan2(lock.x-h.x,lock.z-h.z)+PI+.24-eye.yaw);if(hypot(lock.x-h.x,lock.z-h.z)>.85)eye.yaw+=Math.sign(t)*min(Math.abs(t)*(1-Math.exp(-real*8)),real*4.6);eye.snap=undefined}
  else if(eye.snap!==undefined){const t=turn(eye.snap-eye.yaw);eye.yaw+=t*min(1,real*13);if(Math.abs(t)<.03||eye.free>0)eye.snap=undefined}
  else if(eye.free<=0){
    if(foe&&h.state!=='dodge'&&h.state!=='run'&&hypot(foe.x-h.x,foe.z-h.z)<14&&hypot(foe.x-h.x,foe.z-h.z)>1.2){const t=turn(atan2(foe.x-h.x,foe.z-h.z)+PI-eye.yaw);if(Math.abs(t)<1.8)eye.yaw+=t*(1-Math.exp(-real*1.55))}
    else if(speed>2&&(h.state==='run')){const t=turn(h.yaw+PI-eye.yaw);if(Math.abs(t)<1.32)eye.yaw+=t*min(1,real*(h.mounted?1.7:.75))}
  }
  if(h.duo&&!lock)eye.yaw+=real*.45;
  if(!eye.paired&&mode==='play'&&h.gauge>=100&&war.partner()){eye.paired=true;hud.hint(small?'大招滿了！站在自己人旁邊按「大招」，兩人一起放':'大招滿了！站在自己人旁邊按 L，兩人一起放')}
  const special=h.state==='special',near=foe&&hypot(foe.x-h.x,foe.z-h.z)<9;
  const want=special?(h.duo?10.8:9.6):h.mounted?8.2:near?6.5:6.7,wide=innerWidth<innerHeight?1.18:1;
  eye.radius+=((want*wide)-eye.radius)*min(1,real*3.2);
  const fov=(innerWidth<innerHeight?64:50)+(special?7:0)+(h.mounted&&speed>8?8:0);eye.fov+=(fov-eye.fov)*min(1,real*4);
  const k=1-Math.exp(-real*13);eye.x+=(h.x-eye.x)*k;eye.z+=(h.z-eye.z)*k;eye.y+=((1.62+h.y*.55+(h.mounted?.7:0))-eye.y)*min(1,real*9);
  eye.kick=max(0,(eye.kick||0)-real*1.65);
  let r=eye.radius-eye.kick,pitch=max(eye.pitch,lock?.30:near?.255:0)+(special?.10:0),yaw=eye.yaw,cx=eye.x,cz=eye.z;
  if(eye.close){eye.close.t-=real;const c=eye.close;cx=(h.x+c.x)/2;cz=(h.z+c.z)/2;r=4.3;pitch=.10;yaw=eye.yaw+.75;if(c.t<=0)eye.close=null}
  // Slide in front of a tent rather than look through it.
  for(const o of war.solids)if(o.r>1){const px=o.x-cx,pz=o.z-cz,f=px*sin(yaw)+pz*cos(yaw),s=Math.abs(px*cos(yaw)-pz*sin(yaw));if(f>0&&f<r*cos(pitch)+o.r&&s<o.r+.95)r=min(r,max(2.6,(f-Math.sqrt(max(0,(o.r+.95)**2-s*s)))/cos(pitch)))}
  // In a borrowed street, walls and crowns of trees hide her too.
  if(place.sees){look.set(cx,eye.y+.3,cz);for(let i=0;i<5;i++){at.set(cx+sin(yaw)*cos(pitch)*r,eye.y+.35+sin(pitch)*r,cz+cos(yaw)*cos(pitch)*r);if(r<3||place.sees(look,at))break;r*=.84}}
  eye.near=eye.near===undefined||r<eye.near?r:eye.near+(r-eye.near)*min(1,real*3);r=eye.near;
  at.set(cx+sin(yaw)*cos(pitch)*r,eye.y+.35+sin(pitch)*r,cz+cos(yaw)*cos(pitch)*r);
  // Nowhere left to slide to: look down over the roof instead.
  for(const o of war.solids)if(o.r>1){const d=hypot(at.x-o.x,at.z-o.z),k=min(1,max(0,(o.r+1.9-d)/.9)),top=o.r*1.53+.9;if(k&&at.y<top)at.y+=(top-at.y)*k*k*(3-2*k)}
  if(eye.close)camera.position.lerp(at,1-Math.exp(-real*9));
  else if(eye.was){camera.position.lerp(at,1-Math.exp(-real*9));if(camera.position.distanceTo(at)<.3)eye.was=false}else camera.position.copy(at);
  if(eye.close)eye.was=true;
  camera.position.y=max(camera.position.y,height(camera.position.x,camera.position.z)+.5);
  // Look a little past him, so what he is walking into fills the screen.
  look.set(cx-sin(yaw)*1.4,eye.y+.18,cz-cos(yaw)*1.4);camera.lookAt(look);
  eye.shake=max(0,eye.shake-real*2.3);const s=eye.shake**2*.28,t=performance.now();
  camera.position.x+=sin(t*.071)*s;camera.position.y+=sin(t*.093+1)*s;camera.rotation.z+=sin(t*.083+2)*s*.055;
  const L=$('lock');L.classList.toggle('on',!!lock&&!eye.close);
  if(lock){camera.updateMatrixWorld();lockAt.set(lock.x,(lock.y||0)+1.15,lock.z).project(camera);const k=min(1.5,max(.45,7/hypot(camera.position.x-lock.x,camera.position.z-lock.z)));
    L.style.transform=`translate(${(lockAt.x*.5+.5)*innerWidth}px,${(.5-lockAt.y*.5)*innerHeight}px) scale(${k})`}
  tags();
  if(Math.abs(camera.fov-eye.fov)>.02){camera.fov=eye.fov;camera.updateProjectionMatrix()}
}

// ---- ambient ----------------------------------------------------------
let ambientT=0;
function ambient(real){
  ambientT+=real;place.gorge?.battle(war,real);if(sky.k!==sky.want&&place.mood){sky.k+=Math.sign(sky.want-sky.k)*min(Math.abs(sky.want-sky.k),real/5);place.mood(sky.to||'night',sky.k)}
  const f=war.hero,n=small?.4:1,air=place.theme.air,wind=war.wind;
  if(battle.id==='tongguan'&&sky.to==='smoke'&&mode==='play'){
    if(random()<real*10*n)fx.ember(f.x-9+random()*18,.4+random()*4,f.z-10+random()*20);
    for(const a of war.fires)if(random()<real*1.8*n&&hypot(f.x-a.x,f.z-a.z)<35)fx.smoke(a.x,2.3,a.z);
  }
  if(air==='leaf'&&random()<real*14*n)fx.leaf(f.x-18+random()*30,4+random()*6,f.z-16+random()*28);
  if((air==='leaf'||air==='ember')&&random()<real*(air==='ember'?16:9)*n)fx.ember(f.x-14+random()*28,.5+random()*3,f.z-14+random()*28);
  if(random()<real*(air==='dust'||air==='sand'?7:1.5)*n)fx.dust(f.x-16+random()*32,f.z-18+random()*30,1,{life:3,size:1,grow:5,alpha:.13});
  if(air==='snow')for(let i=0;i<(small?1:3);i++)if(random()<real*60)fx.flake(f.x-18+random()*34,3+random()*7,f.z-18+random()*32);
  if(wind||air==='sand'){const k=wind?1:.25;if(random()<real*60*n*k)fx.dust(f.x-Math.sign(wind?.x||1)*14+random()*10,f.z-16+random()*30,2,{life:1.6,size:1.6,grow:7,alpha:wind?.34:.16,speed:wind?9:4,up:2})}
  if(scene.fog&&place.reserve){const G=scene.fog,want=wind?.34:1;place.fog??=[G.near,G.far];G.near+=(place.fog[0]*want-G.near)*min(1,real*.8);G.far+=(place.fog[1]*want-G.far)*min(1,real*.8)}
  if(place.reserve&&random()<real*2.2)for(const s of [-1,1])fx.smoke(s*(war.field.w-5)+random(),1,war.field.n+12+random());
  for(const u of war.units){if(u.k.horse&&u.alive&&u.gait>5&&random()<real*5*n)fx.dust(u.x,u.z,1,{life:1.1,size:.7,grow:2.6})}
  const h=war.hero;if(h.mounted&&h.speed>6&&random()<real*26)fx.dust(h.x-sin(h.yaw),h.z-cos(h.yaw),1,{life:1,size:.7,grow:2.6});
  if(h.gauge>=50&&mode==='play'&&random()<real*9)fx.aura(h.x,.2,h.z);
}

// ---- pages ------------------------------------------------------------
const paged=(b,kind,where)=>(p,i)=>({...p,where,voice:books[b.id]&&[b.id,kind+i]});
function storyPage(){const p=pages[page];$('picture').style.backgroundImage=`url(art/${p.art}.webp), url(art/four.webp)`;$('picture').style.animation='none';void $('picture').offsetWidth;$('picture').style.animation='';
  $('storywhere').textContent=p.where||'';$('storyhead').textContent=p.head;$('storytext').textContent=p.text;audio.hush();clearTimeout(storyPage.later);for(const c of [p.voice&&books[p.voice[0]]?.pages[p.voice[1]]])if(c){const say=n=>{if(mode==='story'&&!audio.speak(c,{under:.45})&&n)storyPage.later=setTimeout(()=>say(n-1),250)};storyPage.later=setTimeout(()=>say(20),350)};$('next').textContent=page===pages.length-1?after.word:'下一步'}
function tell(list,word,run){audio.lines(books[list[0].voice?.[0]]);pages=list;page=0;after={word,run};storyPage();setMode('story');const n=new Set(list.map(p=>p.art));for(const a of n){const i=new Image();i.src='art/'+a+'.webp'}}
const busy=async(text,run)=>{$('loadtext').textContent=text;$('loading').classList.remove('gone');setMode('loading');await new Promise(r=>setTimeout(r,40));try{await run()}finally{$('loading').classList.add('gone')}};
async function enter(id,heroId,again,challenge){
  await busy('走到'+byId[id].title+'……',async()=>{await newWar(id,heroId,again,challenge);const h=war.hero;camera.position.set(h.x,3,h.z+8);camera.lookAt(h.x,1,h.z);camera.updateMatrixWorld();troops.warm(h.x,h.z-3);if(!window.__blind)composer.render(0)});start(!!again);
}
function start(again){setMode('play');koMark=Math.floor(war.stats.ko/100);input.reset();audio.reset();music='';peak=0;desperate=false;links=0;full=2;shouted=0;follow();audio.play('horn',{gain:.7});audio.play('charge',{gain:.5,delay:.5});over=0;
  if(!war.script.arena&&!again&&(free||!battle.parts[0].scene))hud.banner(battle.title,battle.sub+'　'+battle.year+' 年'+battle.date,'big',3);camera.position.set(war.hero.x,3,war.hero.z+8)}
function title(){setMode('title');music='';tune('title');const any=Object.keys(save.won).length||save.mid;$('go').textContent=any?'繼續':'開始';$('fresh').style.display=any?'':'none';$('sure').classList.remove('on')}
function map(id){setMode('atlas');tune('map');
  atlas.show({save,free,arena:(id,kind)=>enter('tongguan',id,null,kind),keep:keepSave,tick:()=>{audio.unlock();audio.ui()},title,fight(id,how){
    audio.play('seal');const b=byId[id];if(free)return enter(id,save.freeHero);
    if(how==='story'){
      const pages=b.pages.map(paged(b,'pages',b.act+'　'+b.title));
      if(id==='tongguan'&&save.won[id])pages.push(...b.after.map(paged(b,'after','潼關　戰後')));
      return tell(pages,'回地圖',()=>map(id));
    }
    if(how==='fight'&&save.mid?.id===id)return enter(id,save.mid.hero,save.mid);
    save.mid=null;keepSave();const go=()=>{save.seen[id]=1;keepSave();enter(id,save.hero)};
    if(save.seen[id]&&save.won[id]||how==='fresh')go();else tell(b.pages.map(paged(b,'pages',b.act+'　'+b.title)),'開戰',go);
  }},id)}
let first=false;
function result(){
  const s=war.stats,won=war.over==='won',m=Math.floor(war.real/60),sec=Math.floor(war.real%60),mark=war.script.arena?0:saves.grade(war,won);
  const kind=war.script.arena,run=kind?finishArena(save,war):null;
  if(run||won&&free)first=false;else if(won){const old=save.won[battle.id];first=!old;save.won[battle.id]={ko:max(old?.ko||0,s.ko),time:old?min(old.time,Math.round(war.real)):Math.round(war.real),mark:max(old?.mark||0,mark)};save.mid=saved=null;keepSave()}
  const record=!run&&battle.id==='tongguan'?saves.settleTrials(save,war,won):null;
  $('medals').textContent=record&&won?record.marks.map(t=>(t.done?t.had?'◆ ':'新 ◆ ':'◇ ')+t.name).join('　')+(record.bonus?'　兵器 +'+record.bonus:''):'';
  const id=war.hero.id,name=cast[id].weaponName,was=weapon(save.arms[id],name),got=run?run.bonus:earned(won,mark,war.hard)+(record?.bonus||0);save.arms[id]=(save.arms[id]||0)+got;keepSave();const now=weapon(save.arms[id],name),up=now.level>was.level;
  $('forge').className=up?'up':'';$('forge').innerHTML=up?`<em>新武器！</em><b class="brush">${now.name}</b><span>${now.say}</span>`:`<b>${now.name}</b><i><u style="width:${Math.round(now.part*100)}%"></u></i><span>${now.next?`兵器 +${got}，再 ${now.left} 點換成${now.next}`:'最好的兵器'}</span>`;
  $('resulthead').textContent=won?battle.won:war.script.lost?'沒守住':'你倒下了';
  $('resulttext').textContent=won?(mark===3?'幾乎沒受傷，太厲害了！':mark===2?'打得好！少受點傷，就有三顆星。':'贏了！看到紅光就閃，會更輕鬆。'):war.script.lost||'被圍住就按住「擋」。敵將舉刀發紅光時，按閃避，或剛好擋住，他會露出破綻。';
  $('score').innerHTML=[[s.ko,'擊破'],[s.best,'最高連擊'],[m+':'+String(sec).padStart(2,'0'),'時間'],[won?'★'.repeat(mark)+'☆'.repeat(3-mark):'—','評價']].map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('');
  $('fact').textContent=won?battle.fact:'';$('again').textContent=won?(free?'再打一次':first?'下一步':'看故事'):saved?'從這裡再打':'再打一次';
  if(run){
    $('score').lastElementChild.innerHTML='<b>'+s.officers+'</b>擊敗敵將';
    $('resulthead').textContent=modes[kind].name+' · '+war.script.cleared+' 關';
    $('resulttext').textContent=(run.best?'刷新紀錄！':'')+(war.script.lost||(won?'全數突破':war.over==='retired'?'收兵回營':'力戰至此'));
    $('medals').textContent=cast[id].name+' · '+war.hero.school.name+'　最佳 '+run.record.waves+' 關　'+run.record.time+' 秒';
    $('fact').textContent='';$('again').textContent='再試一次';
  }else if(won&&battle.id==='tongguan'){
    $('resulttext').textContent='達成 '+record.marks.filter(t=>t.done).length+' 項戰功，累計受傷 '+(s.damage/war.hero.max).toFixed(2)+' 條血。'+(mark===3?'三星！':'三星需兩項戰功且受傷低於 1.6 條血。');
  }
  setMode('result');audio.play('open');for(let i=0;i<(won?mark:0);i++)audio.play('press',{delay:.5+i*.3,rate:1+i*.122});if(up)audio.play('sharpen',{delay:1.5});else if(won)audio.play('seal',{delay:1.5});if(!won)tune('defeat');
}
function pause(){if(mode==='play'&&!war.over){audio.hush();setMode('paused');audio.setPaused(true);audio.play('open');const A=arts[war.hero.id];
  const s=war.stats;
  $('tracking').textContent=battle.id==='tongguan'?`潼關戰功　救回 ${s.rescued||0}/18　連擊 ${s.best}/500　精擋或閃過崔乾祐 ${s.ripostes||0}/2　大招 ${s.musou} 次（目標 0）`:'';
  if(war.script.arena)$('tracking').textContent=modes[war.script.arena].name+' · 已過 '+war.script.cleared+' 關';
  if(war.hero.school)$('tracking').textContent+='　'+war.hero.school.name+' · '+war.hero.school.desc;
  $('moves').innerHTML=A.charge.map((c,i)=>`<tr><td>${'砍'.repeat(i)}${i?'→':''}重</td><td>${c.name}</td><td>${c.say||(A.far?['射穿一排人，落地炸開','把人射上天','連射三箭，最後炸開','轉圈射，把人捲進來','地裂，往前一條線','射滿全場，到處炸開']:['劈開身邊的人','把人挑上天','往前衝，一路砍','轉圈，把人吸過來','地裂，往前一條線','最大的一圈'])[i]}</td></tr>`).join('')+`<tr><td>大招</td><td>${A.special.name}</td><td>${A.special.say}。金條滿一格就能用</td></tr><tr><td>${small?'按住':'按住 E'}</td><td>擋</td><td>前面打來的都擋住。剛好擋到，把人彈開</td></tr>`;
  $('credits').innerHTML='音樂：'+[...new Map(Object.values(score).map(t=>[t.work,t])).values()].map(t=>`<a href="${t.page}" target="_blank" rel="noopener">${t.work}</a>（${t.by}，${t.licence}，有剪輯）`).join('、')+'。音效：CC0 錄音。配音：電腦合成（Qwen3-TTS，Apache-2.0）。字型：Yuji Boku（OFL）。';
  $('mute').textContent=audio.state().muted?'開聲音':'關聲音';$('volmusic').value=audio.state().music*100;$('volsfx').value=audio.state().sfx*100}
  else if(mode==='paused'){setMode('play');audio.setPaused(false);audio.play('back');input.reset()}}
function supply(){
  const panel=$('supply'),s=war.script,h=war.hero;
  input.reset();setMode('supply');audio.setPaused(true);
  panel.innerHTML=`<h2 id="supplyTitle">第 ${s.cleared} 波已過 · 擇一整備</h2>
    <p>體力 ${Math.ceil(h.hp)} / ${h.max}　氣 ${floor(h.gauge)} / 100　強化僅限本局</p>
    <section>${s.options.map(([name,desc],i)=>`<button data-boon="${i}"><b>${name}</b>${desc}</button>`).join('')}</section>
    <button data-finish>收兵結算</button>`;
  panel.oncancel=e=>e.preventDefault();
  panel.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;panel.close();audio.setPaused(false);input.reset();
    if(b.dataset.finish!==undefined){war.over='retired';result();return}
    s.choose(Number(b.dataset.boon));setMode('play');audio.play('seal');
  };
  panel.showModal();
}
function wire(){
  atlas=createAtlas($('atlas'),portraits);
  $('go').onclick=()=>{free=false;audio.unlock();audio.play('seal');map(save.mid?.id)};
  $('free').onclick=()=>{free=true;audio.unlock();audio.play('seal');map(save.freeAt)};
  $('fresh').onclick=()=>{audio.ui();if(!$('sure').classList.contains('on'))return $('sure').classList.add('on');const hard=save.hard;store.set('save','{}');save=saves.read(store);save.hard=hard;keepSave();title()};
  const on=()=>{audio.play('open');if(++page<pages.length)storyPage();else{audio.hush();after.run()}};
  $('drama').onclick=()=>drama.next();$('drskip').onclick=e=>{e.stopPropagation();audio.play('back');drama.skip()};
  $('next').onclick=on;$('skip').onclick=()=>{audio.hush();audio.play('back');after.run()};$('picture').onclick=on;
  $('resume').onclick=$('pausebtn').onclick=pause;const leave=()=>{audio.setPaused(false);audio.play('back');map(battle.id)};$('quit').onclick=leave;$('back').onclick=()=>{audio.play('back');if(war.over==='won'&&first)return $('again').click();map(battle.id)};
  $('restart').onclick=()=>{audio.setPaused(false);audio.play('seal');if(!free&&!war.script.arena)save.mid=null;enter(battle.id,war.hero.id,null,war.script.arena)};
  $('volmusic').oninput=e=>audio.setVolume({music:e.target.value/100});$('volsfx').oninput=e=>audio.setVolume({sfx:e.target.value/100});$('volsfx').onchange=()=>audio.ui();
  $('mute').onclick=()=>{audio.toggleMuted();audio.ui();$('mute').textContent=audio.state().muted?'開聲音':'關聲音'};
  $('again').onclick=()=>{audio.play('seal');if(war.script.arena)return enter(battle.id,war.hero.id,null,war.script.arena);if(war.over!=='won')return enter(battle.id,war.hero.id,saved);if(free)return enter(battle.id,war.hero.id);const i=battles.indexOf(battle),n=battles[i+1];
    tell(battle.after.map(paged(battle,'after',battle.title+'　打完以後')),'回地圖',()=>map(first&&n?n.id:battle.id))};
  // A light knock as the mouse comes onto a button.
  document.addEventListener('pointerover',e=>{const b=e.pointerType==='mouse'&&mode!=='play'&&e.target.closest?.('button');if(b&&!b.disabled&&!b.contains(e.relatedTarget))audio.play('tick')});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()});
  input=createInput($,{playing:()=>mode==='play',pause,mute:()=>audio.toggleMuted(),rotate(x,y){if(!x&&!y)return;eye.yaw-=x;eye.pitch=min(.75,max(.04,eye.pitch+y));eye.free=2.4},
    confirm(e){if(mode==='atlas'){e.preventDefault();return atlas.confirm()}const b={title:$('go'),story:$('next'),result:$('again'),scene:$('drama')}[mode];if(b){e.preventDefault();b.click()}}});
}

// ---- the clock --------------------------------------------------------
let last=0,over=0,slowFrames=0;
// Our generals carry their blood over their heads; the one who must not fall wears gold.
const tagAt=new T.Vector3(),tagEls=new Map();
function tags(){
  const box=$('tags'),seen=new Set();
  if(war&&!drama?.on&&!eye.close)for(const o of war.officers){
    if(!o.general||!o.alive||o.gone||o.routed)continue;const d=hypot(camera.position.x-o.x,camera.position.z-o.z);if(d>60)continue;
    tagAt.set(o.x,(o.y||0)+2.5,o.z).project(camera);if(tagAt.z>1||Math.abs(tagAt.x)>1.1||Math.abs(tagAt.y)>1.1)continue;
    let el=tagEls.get(o.id);if(!el){el=document.createElement('div');el.className='tag'+(o.chief?' chief':'');el.innerHTML=`<b>${o.chief?'主將・':''}${o.name}</b><div><i></i></div>`;box.append(el);tagEls.set(o.id,el)}
    seen.add(o.id);const k=Math.max(0,o.hp/o.max);el.querySelector('i').style.width=k*100+'%';el.classList.toggle('low',k<.4);
    el.style.transform=`translate(${(tagAt.x*.5+.5)*innerWidth}px,${(.5-tagAt.y*.5)*innerHeight}px) translate(-50%,-100%) scale(${min(1.1,max(.62,16/d))})`}
  for(const [id,el] of tagEls)if(!seen.has(id)){el.remove();tagEls.delete(id)}
}
export function frame(real,command){
  breeze.value+=real;
  if(mode==='play'){
    const i=command||input.read(eye.yaw,real);
    const before=war.time;war.view=eye.yaw;war.step(real,i);const dt=war.time-before;
    hear(war.drain());pulse();showHero(dt,real);showOfficers(dt);hud.update(war,real);
    fx.update(dt+(war.freeze>0?real*.15:0));troops.tick(dt);war.host?.tick(dt);
    if(war.script.options&&!war.over)return supply();
    if(war.over){over+=real;if(over>(war.over==='won'?4.2:2.6))result()}else over=0;
    document.body.classList.toggle('cine',!!eye.close);document.body.classList.toggle('rage',war.hero.rage>0);
    if(war.hero.rage>0){const h=war.hero;for(let i=0;i<3;i++)fx.aura(h.x,h.y+.1,h.z,[1,.72,.22]);if(random()<.5)fx.ember(h.x+random()-.5,h.y+1,h.z+random()-.5)}
    props.update(war,dt);
    // The ground she has to hold, drawn in sparks.
    if((war.script.part?.hold||war.script.part?.ring)&&war.script.mark&&dt)for(let i=0;i<4;i++){const c=war.script.mark,t=random()*6.283;fx.aura(c.x+sin(t)*(c.r+3),.1,c.z+cos(t)*(c.r+3),[1,.3,.12])}
  }else if(mode==='scene'){
    drama.update(real);fx.update(real);troops.tick(real);
  }else if(mode==='result'){
    const h=war.hero;if(war.over==='won'){hero.play(arts[h.id].idle,{loop:true});hero.update({x:h.x,z:h.z,flash:0},real,{action:'idle',yaw:h.yaw})}else hero.update({x:h.x,z:h.z,flash:0},real,{action:'act',yaw:h.yaw});
    for(const u of war.units)u.t+=real*.6;fx.update(real);troops.tick(real);props.update(war,0);
  }else{audio.update(real,1,{place:'',crowd:0,speed:0,mounted:false,quiet:true,air:false});if(mode!=='paused')return}
  if(mode!=='paused')ambient(real);
  film(0,real);camera.updateMatrixWorld();showMarker();
  const acting=drama.on;troops.update(acting?drama.field:war,camera);flames.update(acting?[...drama.fires,...(place.fires||[])]:[...(place.fires||[]),...war.fires,...war.targets.filter(g=>g.fire&&!g.broken).map(g=>({x:g.x,z:g.z,y:height(g.x,g.z)+(g.kind==='pyre'?.7:.5),r:1.1}))],height);place.update(acting?drama.who:war.hero,camera,real);
  if(mode!=='paused')audio.update(real,war.slow,{place:battle.place,crowd:mode==='play'?war.units.length*.12:0,speed:war.hero.speed||0,mounted:war.hero.mounted,quiet:mode!=='play',air:war.hero.y>0});
  if(!window.__blind)composer.render(real);
}
function loop(now){
  const real=min(.05,(now-last)/1000||0);last=now;
  if(!window.__manual)frame(real);
  // Trade sharpness for smoothness on slower machines.
  if(real>.024)slowFrames++;else slowFrames=max(0,slowFrames-.5);
  if(slowFrames>70&&ratio>.8&&mode==='play'){ratio=max(.75,ratio*.85);slowFrames=0;resize()}
  requestAnimationFrame(loop);
}
async function boot(){
  // The cover is a picture: show it at once, and muster the army behind it.
  faces();hud=createHud(portraits);
  $('loadtext').textContent='載入動作與材質……';
  const [r,skin]=await Promise.all([loadRig(),surfaces()]);rig=r;horseMat=skin.material;
  $('loadtext').textContent='準備戰場……';await new Promise(r=>setTimeout(r,30));
  shoot();fx=createEffects(stage,{height,quality});flames=createFlames(stage,{size:small?48:110});drama=createDrama({stage,rig,horseMat,camera,audio,fx,say:caption,rocks:()=>place.gorge,open:(v,now)=>(place.ward||place.siege)?.doors(v,now),mood(to,fast){hear([{type:'sky',to,fast}])}});
  hud.voice=q=>{const c=lineOf(q.who,q.text)?.clip;if(!c)return 0;audio.speak(c,{under:.5,gain:q.who==='chuan'?1.4:1.15});return c[1]+.5};hud.face=q=>faceOf(q.who,lineOf(q.who,q.text)?.mood);props=createProps(stage,fx);
  troops=createTroops(stage,rig,horseMat,{size:small?170:300,quality});
  $('loadtext').textContent='載入四位主角……';const four=['yue','chuan','hong','luo'];await prepare(four);for(const id of four)if(!isReady(id))women[id]=await loadHeroine(id,horseMat);
  resize();wire();title();
  $('loading').classList.add('gone');requestAnimationFrame(loop);
  const look=(p,l,f=50)=>{camera.position.set(...p);camera.lookAt(...l);camera.fov=f;camera.updateProjectionMatrix();camera.updateMatrixWorld();troops.update(war,camera);place.update({x:l[0],z:l[2]},camera,.016);composer.render(.016)};// for test pictures
  Object.assign(window,{game:{look,drama,act:id=>act(id,[]),get war(){return war},get place(){return place},get scene(){return scene},get hero(){return hero},get save(){return save},frame,start,newWar,enter,map,tell,result,audio,eye,renderer,camera,get mode(){return mode},troops,women,portraits,battles,get free(){return free},set free(v){free=v}}});
}
export const ready=boot();
