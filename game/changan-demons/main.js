import { commander, readiness, requiredHero } from './deployment.js';
import { chronicle } from './chronicle.js';
import { profile, stats, costs, required } from './growth.js';
import { cities, relocate, peace, openingTrip, withdraw } from './journey.js';
import { travelScreen, bindAtlas, encounterScreen } from './travel-screen.js';
import { record, loadRecord, records, checkpoint, hasProgress, resumeProfile } from './records.js';
import { Ambush, roadside } from './ambush.js';
import { taleScreen, taleReport, rescue, passBy, reunite } from './tale.js';
import { Liangzhou, liang, caravan } from './liangzhou.js';
import { Dunhuang, dun, grotto } from './dunhuang.js';
import { Taiyuan, jin, muster } from './taiyuan.js';
import { rulings, badges } from './rulings.js';
import { Luoyang, capital, mandate } from './luoyang.js';
import { chapters, restore, startChapter, completeChapter, fieldReport, reinforcements } from './campaign.js';
import { prologue } from './prologue.js?v=2';
import { briefing, debrief } from './briefing.js';
import { choose, formPicker } from './forms.js';
import { bestiary } from './bestiary.js';
import * as T from 'three';
import { score } from './score/tracks.js?v=8';
import { soundMenu } from './sound-menu.js?v=8';
import { Thousand, thousand, elapsed, honours, firstBonus } from './thousand.js';
import { honoursShow } from './honours.js?v=2';
import { Siege, siege } from './siege.js';
import { Battle, point } from './director.js';
import { poiseOf } from './melee.js';
import { regions, readSave, saveKey, styles } from './regions.js';
import { roster, heroFor } from './roster.js';
import { atlas, scenery } from './scenery.js';
import { actors } from './actors.js';
import { effects } from './fx.js';
import { controls } from './controls.js?v=3';
import { chaseCamera, framing } from './camera.js';
import { display } from './hud.js';
import { coach } from './coach.js';
import { createSound } from './sound.js';
import { kit } from './foley/kit.js';
import { scorecard, laurel, herald } from './triumph.js';

const $=id=>document.getElementById(id);
const small=matchMedia('(pointer:coarse)').matches||innerWidth<900;
let storage;
try{storage=localStorage}catch{}
const save=readSave(storage),ids=Object.keys(roster),hud=display($);
const scores=scorecard();
const audio=createSound({kit,score,storage:{
  getItem:k=>storage?.getItem(saveKey+k),setItem:(k,v)=>storage?.setItem(saveKey+k,v)
}});
const camera=new T.PerspectiveCamera(54,1,.07,650);
let renderer,team,fx,a,mode='cover',yaw=0,pitch=.31,last=0,freeze=0,shake=0,clock=0;
let flyover=0,reveal=0,met,card,show;
let pending,toastEnd=0,ending=0,queuedHero;
const playing=()=>mode==='play'&&!show?.active;
let status='';
function persist(){
  if(!a&&!inWorld&&!hasProgress(save))return;
  checkpoint(a);
  try{storage.setItem(saveKey,JSON.stringify(save))}catch{status='暫時無法儲存進度';$('resume').textContent=status}
}
const titles=$('titles');
function intro(){
  const active=hasProgress(save),p=resumeProfile(save);
  $('start').disabled=!active;
  $('resume').textContent=status||(active?cities[save.trip.city][0]+'　／　'+p.name+'　Lv.'+p.level:'');
  for(const b of titles.children)b.classList.toggle('current',b===$(active?'start':'fresh'));
}
intro();
for(let i=0;i<32;i++){
  const speck=document.createElement('i');
  speck.style.cssText='left:'+Math.random()*100+'%;animation-delay:-'+Math.random()*13+'s;animation-duration:'+(7+Math.random()*8)+'s';
  $('embers').append(speck);
}
titles.addEventListener('focusin',e=>{
  for(const b of titles.children)b.classList.toggle('current',b===e.target);
});
addEventListener('keydown',e=>{
  if(mode!=='cover'||e.altKey||e.ctrlKey||e.metaKey)return;
  const options=[...titles.querySelectorAll('button:enabled')];
  const i=options.indexOf(titles.querySelector('.current'));
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();options[(i+options.length+(e.key==='ArrowUp'?-1:1))%options.length].focus();
  }else if(e.key==='Enter'&&document.activeElement===document.body&&!e.repeat)options[i]?.click();
});
function titleTheme(){
  if(!audio.state().unlocked)audio.unlock();
  audio.playMusic('title',{fadeIn:.47});
}
function resumeGame(){
  const c=save.checkpoint;
  if(save.trip.pending!==null||save.onRoad)return menu('journey');
  if(c)return enter(c.id,chapters.find(ch=>ch.id===c.id),c);
  menu('journey');
}
$('start').onclick=resumeGame;
// A new story opens on the battlefield. The road and the map come after the first victory.
$('fresh').onclick=()=>{
  if(mode!=='cover')return;
  if(hasProgress(save)){
    if(!confirm('將目前的自動存檔備份為「上次旅程」並重新開始？原有的「上次旅程」會被取代，三個手動存檔均會保留。'))return;
    try{record(storage,'previous',save)}
    catch{$('resume').textContent='無法備份，原進度已保留。請先檢查儲存空間。';return}
  }
  const fresh=readSave(),{trip}=save;
  Object.assign(trip,openingTrip(),{seal:'capital'});
  Object.assign(save,fresh,{trip,follow:save.follow,wide:save.wide,started:true});
  persist();intro();audio.ui();
  enter(chapters[0].id,chapters[0]);
};
function toast(s,seconds=2){
  $('toast').textContent=s;
  toastEnd=clock+seconds;
}
let reportEnd=0,promotionEnd=0;
function report(){
  if(!a.chapter||clock<reportEnd)return;
  const box=$('dispatch'),line=fieldReport(a);
  box.hidden=!line;
  if(!line)return;
  const [speaker,text]=line;
  box.dataset.cast=speaker;
  box.querySelector('b').textContent=roster[speaker]?.name||speaker;
  box.querySelector('span').textContent=text;
  reportEnd=clock+4.3;
}
function resize(){
  if(!renderer)return;
  camera.aspect=innerWidth/innerHeight;
  camera.fov=framing(save.wide,camera.aspect<1,false).fov;
  $('hud').classList.toggle('wide',save.wide);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt((small?810000:1950000)/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);
  if(mode==='decision')draw(0);
}
addEventListener('resize',resize);

function activeHero(){
  return queuedHero||a?.heroProfile.id||save.hero;
}
function outfit(){
  document.documentElement.style.setProperty('--tint',heroFor(activeHero()).color);
  if(a){team.dress(a);hud.portrait(a.heroProfile.id)}
  if(inWorld)roam.dress();
  persist();intro();
}
function swap(id){
  if(a?.fixedHero){
    queuedHero=null;
    toast('本戰由'+a.heroProfile.name+'出陣，勝利後可自由選將。');
    return;
  }
  if(a&&!a.change(id)){
    queuedHero=id;toast('收招後換將　'+heroFor(id).name);return;
  }
  queuedHero=null;save.hero=id;
  outfit();
  if(a)toast(a.heroProfile.name+'　'+a.heroProfile.style);
}
const marker=$('mark'),markPoint=new T.Vector3();
let tracked=null,shoulder=0;
function markEnemy(){
  const e=a.locked;
  if(tracked!==e){
    $('hud').classList.toggle('locked',!!e);
    tracked=e;
    $('lock').firstElementChild.textContent=e?'解鎖':'鎖定';
    $('lock').setAttribute('aria-pressed',String(!!e));
    $('cycle').hidden=!e;
    if(e)marker.firstElementChild.textContent=e.label||({elite:'妖將',runner:'疾妖'})[e.role]||'妖兵';
  }
  marker.hidden=!e;
  if(!e)return;
  const p=point(e);
  markPoint.set(p.x,p.y+(e.lift||0)+(e.role==='boss'?3.24:e.role==='elite'?2.38:1.96),p.z).project(camera);
  marker.hidden=Math.abs(markPoint.z)>1||Math.abs(markPoint.x)>1||Math.abs(markPoint.y)>1;
  marker.style.left=(50+markPoint.x*50)+'%';
  marker.style.top=(50-markPoint.y*50)+'%';
  marker.lastElementChild.style.transform='scaleX('+e.hp/e.maxHp+')';
}
// Stance bars float over the captains in reach. A broken one becomes the cue to finish it.
const stances=[...$('stances').children];
function markStances(){
  const h=a.hero;
  const near=a.enemies.filter(e=>(e.role==='elite'||e.role==='boss')&&e.hp>0&&!e.hidden&&!e.prop&&!e.intangible&&(e.poise!==undefined)&&Math.hypot(e.x-h.x,e.y-h.y)<720)
    .sort((l,r)=>(r.broken>a.time)-(l.broken>a.time)||Math.hypot(l.x-h.x,l.y-h.y)-Math.hypot(r.x-h.x,r.y-h.y));
  stances.forEach((el,i)=>{
    const e=near[i];
    if(e){
      const p=point(e);
      markPoint.set(p.x,p.y+(e.lift||0)+(e.role==='boss'?3.5:2.56),p.z).project(camera);
    }
    el.hidden=!e||Math.abs(markPoint.z)>1||Math.abs(markPoint.x)>.95||Math.abs(markPoint.y)>.92;
    if(el.hidden)return;
    el.style.left=(50+markPoint.x*50)+'%';
    el.style.top=(50-markPoint.y*50)+'%';
    el.classList.toggle('broken',e.broken>a.time);
    el.lastElementChild.style.transform='scaleX('+Math.max(0,e.broken>a.time?1:e.poise/poiseOf(e))+')';
  });
}
const lessons=coach($('coach'),matchMedia('(pointer: coarse)').matches);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let loft=0,punch=0,feat=0,cutEnd=0;
const replay=el=>{el.classList.remove('go');void el.offsetWidth;el.classList.add('go')};
const numerals=['','一','二','三','四','五','六','七','八','九','十'];
const spell=n=>n<11?numerals[n]:n<20?'十'+numerals[n-10]:numerals[Math.floor(n/10)]+'十'+numerals[n%10];
// Weight follows the size of the blow: one man barely registers, a whole rank stops the frame.
function weigh(events){
  let hits=0,kills=0,heavy=false;
  // The storm keeps its rhythm. Only the last blow stops the frame.
  const storm=a.attack?.flurry&&!a.attack.finished;
  for(const e of events){
    if(e.type==='hit'&&e.source!=='art'){hits++;heavy||=e.source!=='attack'}
    if(e.type==='kill')kills++;
  }
  if(!hits&&!kills)return;
  if(hits&&storm)freeze=Math.max(freeze,.02);
  else if(hits)freeze=Math.max(freeze,Math.min(heavy?.12:.07,.03+kills*.006+hits*.002));
  shake=Math.max(shake,reduced.matches?.03:storm?.07:Math.min(heavy?.26:.1,.035+kills*.013+hits*.004));
  if(!reduced.matches)punch=Math.max(punch,Math.min(1.05,kills*.085));
  if(!kills)return;
  replay($('tally'));
  if(kills>=5){
    $('cleave').textContent='一擊'+spell(Math.min(99,kills))+'斬';
    $('cleave').classList.toggle('great',kills>=10);
    replay($('cleave'));
  }
  const mark=Math.floor(a.kills/50);
  if(mark>feat&&!a.area.rush){
    $('feat').textContent=mark*50+' 人斬';
    replay($('feat'));audio.play('officer_appear',{gain:.55});
  }
  feat=Math.max(feat,mark);
}
function lock(cycle=false){
  if(!playing())return;
  flyover=0;
  const previous=a.locked;
  const halfView=Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov*.5))*camera.aspect);
  a.lock(yaw,cycle,halfView);
  view.look(0);
  if(!a.locked&&!previous)toast('附近沒有可鎖定的對手',1.1);
}
$('lock').onclick=()=>lock();
$('cycle').onclick=()=>lock(true);
const view=chaseCamera();
function recenter(){
  if(!playing())return;
  a.locked=null;flyover=0;view.recenter();
}
function toggleView(){
  save.wide=!save.wide;
  persist();resize();
  if(playing())toast(save.wide?'開闊視野':'近身視野',1);
}
function follow(){
  save.follow=!save.follow;
  persist();
  if(save.follow)view.recenter();
  else view.look(0);
  if(playing())toast(save.follow?'視角自動跟隨':'視角自由轉動',1.1);
}
$('recenter').onclick=recenter;
const keys=controls($,{playing:()=>playing()||mode==='roam',
  recenter:()=>mode==='roam'?roam.recenter():recenter(),follow:()=>{if(playing())follow()},lock,
  heading:(yaw,x,z)=>mode==='roam'||a.locked?yaw:view.heading(yaw,x,z,save.follow),
  rotate:(x,y)=>{
    if(mode==='roam')return roam.rotate(x,y);
    if(show?.active||!x&&!y)return;
    if(a.locked)return;
    view.look(save.wide?3.5:1.35);
    yaw+=x;pitch=T.MathUtils.clamp(pitch+y,-.08,.86);
  },
  ride:()=>mode==='roam'?roam.ride():a.ride(),switch:i=>swap(ids[i]),
  pause:()=>mode==='roam'?menu('atlas'):mode==='play'?menu('system'):close(),
  map:()=>mode==='roam'?menu('atlas'):mode==='play'?menu('places'):close()});
function prepareRenderer(){
  if(!renderer){
    renderer=new T.WebGLRenderer({canvas:$('field'),antialias:!small,powerPreference:'high-performance'});
    resize();
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.03;
    fx=effects(small);
    pending=Promise.all([atlas(),actors(renderer,small,camera)]).then(([,units])=>units);
    pending.catch(()=>{});
  }
}

let preview;
function dismissPreview(keep=false){
  if(!preview)return;
  const {show,world}=preview;
  preview=null;
  show?.dispose();
  if(!keep&&world&&world!==a?.world)world.dispose();
  if(keep)return world;
}
async function screenChapter(chapter){
  const el=$('content').querySelector('.sortie');
  const job=preview={el};
  try{
    prepareRenderer();
    const [units,world]=await Promise.all([pending,scenery(chapter.region,renderer,small)]);
    if(job!==preview){
      if(world!==a?.world)world.dispose();
      return;
    }
    job.world=world;
    fx.root.removeFromParent();
    team=units;
    job.show=prologue(el,chapter,save,world,team,renderer,small,audio);
    el.classList.add('live');
  }catch(error){
    if(job!==preview)return;
    console.error(error);
    el.dataset.mode='orders';
    el.querySelector('[data-film=replay]').hidden=true;
  }
}
let roam,inWorld=false;
function resumeTravel(reset=false){
  $('cover').hidden=$('menu').hidden=$('wait').hidden=$('hud').hidden=true;
  $('roam').hidden=false;
  $('roam').append($('stick'));
  mode='roam';inWorld=true;save.onRoad=true;
  keys.reset();last=performance.now();
  audio.setPaused(false);audio.hush();audio.playMusic('roam',{fadeIn:1.2});
  if(reset){roam.show();persist()}
}
async function walkWorld(){
  if(mode==='loading')return;
  if(inWorld)return resumeTravel(true);
  if(a){
    persist();
    leaveBattle();
  }
  mode='loading';keys.reset();queuedHero=null;
  $('menu').hidden=true;$('wait').hidden=false;
  $('loading').textContent='大唐行旅';
  $('lore').textContent=save.trip.seal==='approach'?'序　驛路無人　／　循著車轍前往長安，抵達城門後按 F 或點「進入長安」。':'循驛道訪城，遇妖軍可接戰或繞行。按 R 騎馬，M 展開輿圖。';
  titleTheme();
  try{
    await new Promise(requestAnimationFrame);
    prepareRenderer();
    const [units,mats,{overworld}]=await Promise.all([pending,atlas(),import('./roaming.js')]);
    team=units;
    roam??=overworld($,save,mats,team,renderer,small,{menu,persist});
    resumeTravel(true);
  }catch(error){
    console.error(error);
    inWorld=false;mode='cover';
    $('cover').hidden=false;$('roam').hidden=$('wait').hidden=true;
    menu('atlas');
    $('heading').textContent='行旅載入失敗　請重新整理';
  }
}
function interact(action){
  if(mode!=='roam')return;
  if(action==='interact')roam.use();
  else if(action==='ride')roam.ride();
  else if(action==='aim')roam.recenter();
  else roam.zoom(action==='in'?-3:3);
}
for(const b of document.querySelectorAll('[data-world]'))b.onclick=()=>interact(b.dataset.world);
addEventListener('keydown',e=>{
  if(mode!=='roam'||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
  if(e.code==='KeyF'||e.code==='Enter')interact('interact');
  if(e.code==='Equal'||e.code==='Minus')interact(e.code==='Equal'?'in':'out');
});
$('field').addEventListener('wheel',e=>{
  if(mode!=='roam')return;
  e.preventDefault();roam.zoom(e.deltaY*.02);
},{passive:false});

function close(){
  if(mode!=='menu')return;
  if(inWorld&&$('menu').dataset.screen==='encounter'){
    withdraw(save.trip);
    persist();
  }
  const layer=$('content').querySelector('.sheet:not([hidden])');
  if(layer){layer.hidden=true;return}
  const hadPreview=!!preview;
  dismissPreview();
  if(inWorld){resumeTravel(hadPreview);return}
  if(a?.state==='dead'){menu('dead');return}
  if(a?.state==='won'&&!show?.active){menu('clear');return}
  $('menu').hidden=true;keys.reset();
  mode=a?'play':'cover';
  if(!a)intro();
  audio.setPaused(false);
  audio.playMusic(a?.state==='won'?'victory':a?.area.music||a?.area.id||'title',{fadeIn:.42});
  last=performance.now();
}
function leaveBattle(){
  team.root.removeFromParent();fx.root.removeFromParent();a.world.dispose();
  a=null;$('hud').hidden=true;$('cover').hidden=false;intro();
  audio.hush();audio.setPaused(false);titleTheme();
}
const sections={atlas:'輿圖',volumes:'任務',heroes:'武將',gear:'行裝',skills:'技能',book:'異聞錄',system:'系統'};
const emblems={
  atlas:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15M15 6v15',
  volumes:'M5 22V2m0 3c6-6 9 4 16-1l-3 5 3 5c-7 5-10-5-16 1',
  heroes:'M4 21v-2l6-4v-2L7 9l1-5 4-2 4 2 1 5-3 4v2l6 4v2ZM7 7h10',
  gear:'M3 9h18v11H3ZM2 5h20v4H2Zm8 4v4h4V9M8 5V3h8v2',
  skills:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3ZM5 5l2 2m12-2-2 2m2 12-2-2M5 19l2-2',
  book:'M2 4q6-1 10 2 4-3 10-2v15q-6-1-10 2-4-3-10-2ZM12 6v15M5 8l4 1m6 0 4-1',
  system:'M2 6h4m4 0h12M2 12h12m4 0h4M2 18h4m4 0h12M6 4h4v4H6ZM14 10h4v4h-4ZM6 16h4v4H6Z'
};
$('tabs').onclick=e=>{
  const id=e.target.closest('button')?.dataset.tab;
  if(id)menu(id);
};
function promotionTable(p){
  const next=costs[p.level];
  const progress=p.need?'Lv.'+p.level+' → '+(p.level+1)+'　還差 '+(p.need-p.exp)+' 點'+
    (next?'　下一階需 '+next+' 點':''):'已達最高等級';
  return '<details class="promotions"><summary>'+progress+'　｜　各級經驗表</summary>'+
    '<div><table><thead><tr><th>等級</th><th>本階所需</th><th>累計經驗</th></tr></thead><tbody>'+
    costs.map((cost,i)=>'<tr'+(p.level===i+1?' aria-current="step"':'')+'><td>'+ (i+1)+' → '+(i+2)+
      '</td><td>'+cost+'</td><td>'+required(i+2)+'</td></tr>').join('')+'</tbody></table></div></details>';
}
function menu(tab,index=0,full=false){
  if(mode==='loading')return;
  dismissPreview();
  if(tab==='journey'&&a?.state!=='play'){
    if(save.trip.pending===null)return walkWorld();
    tab='encounter';
  }
  $('roam').hidden=true;
  mode='menu';keys.reset();
  if(!a&&tab!=='briefing')titleTheme();
  audio.setPaused(!!a&&!['sound','clear','dead'].includes(tab));
  $('menu').hidden=false;
  $('menu').dataset.screen=tab;
  $('close').hidden=tab==='dead'||tab==='clear'&&a?.state==='won';
  $('eyebrow').textContent='鎮守 '+save.cleared.length+' / 6　月印 '+save.relics.length+' / 6　擊破 '+save.kills;
  const tabs=$('tabs');
  tabs.hidden=!(a||inWorld)||['briefing','clear','dead','encounter','journey','tale'].includes(tab);
  const current=({places:'atlas',help:'system',records:'system',sound:'system',city:'volumes',garrison:'volumes',east:'volumes',hexi:'volumes',sand:'volumes',north:'volumes',station:'volumes'})[tab]||tab;
  tabs.innerHTML=Object.entries(sections).map(([id,name])=>'<button data-tab="'+(id==='atlas'&&a?'places':id)+'" aria-pressed="'+(id===current)+'"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+emblems[id]+'"/></svg>'+name+'</button>').join('');
  const content=$('content');
  const heading=$('heading');
  const button=(text,key)=>'<button data-link="'+key+'">'+text+'</button>';
  if(tab==='journey'){
    heading.textContent='返回大唐行旅';
    content.innerHTML='<p>離開會結束本場戰鬥，保留已得經驗與戰役檢查點。</p><div class="choices">'+button('繼續戰鬥','close')+button('離開戰場','retreat')+'</div>';
  }else if(tab==='atlas'){
    heading.textContent='大唐輿圖';
    content.innerHTML=travelScreen(save);
    bindAtlas(content,save,()=>audio.ui());
  }else if(tab==='encounter'){
    heading.textContent='驛路遇妖';
    content.innerHTML=encounterScreen(save.trip);
  }else if(tab==='tale'){
    heading.textContent=save.trip.silk.step===2?'襄陽再會':'商隊遇襲';
    content.innerHTML=taleScreen(save.trip);
  }else if(tab==='city'){
    heading.textContent='長安卷　／　萬影歸城';
    const next=chapters[Math.min(save.story,chapters.length-1)];
    content.innerHTML='<p>'+next.dispatch+'</p><div class="choices">'+
      (save.checkpoint?'<button data-continue>接續軍令</button>':'')+
      '<button class="gold" data-brief="'+next.index+'">'+(save.story===7?'戰役回顧':'第'+next.number+'戰　'+next.title)+'</button>'+
      button('六境討伐','places')+button('城外軍營','garrison')+'</div>'+
      '<button class="defense" data-travel="siege"><b>長安守城戰</b><span>丹鳳門　／　三路守禦 · 三波妖潮'+
      (save.siegeBest?'　最佳耐久 '+save.siegeBest+'%':'')+'　↗</span></button>';
  }else if(tab==='garrison'){
    heading.textContent='長安軍營';
    content.innerHTML='<p>城外烽煙再起，千軍已至丹鳳門。守到最後，迎戰萬軍妖帥。</p>'+
      '<p class="note">只在達標時給當前武將經驗。'+honours.map(m=>m.title+' +'+m.xp).join('　')+
      (save.rushTime?'　首勝獎勵已領取':'　首次通關再加 '+firstBonus)+'</p>'+
      formPicker(save,save.hero,profile(save).level)+
      '<button class="defense" data-travel="thousand"><b>千人斬</b><span>擊破一千'+
      (save.rushTime?'　最快 '+elapsed(save.rushTime):'')+'　↗</span></button>';
  }else if(tab==='station'){
    if(save.trip.city==='xiangyang'&&save.trip.silk.step===2)return menu('tale');
    heading.textContent=cities[save.trip.city][0]+'驛';
    content.innerHTML='<p>已登記驛站，可由輿圖快速返回。此地太平 '+peace(save.trip,save.trip.city)+'%。平定周邊驛路上的妖軍可提高太平值。</p><p class="note">本城主線籌備中，現可自由行旅與討伐。</p><div class="choices">'+button('繼續行旅','close')+button('展開輿圖','atlas')+button('天下紀事','volumes')+'</div>';
  }else if(tab==='volumes'){
    heading.textContent='天下紀事';
    const order=a?.chapter?'<button data-brief="'+a.chapter.index+'">檢視本戰軍令</button>':'';
    content.innerHTML=order+chronicle(save);
  }else if(tab==='records'){
    const loadOnly=!a&&!inWorld;
    heading.textContent=loadOnly?'讀取存檔':'行旅存檔';
    if(!loadOnly)persist();
    content.innerHTML=records(storage,save,status,loadOnly,a?.heroProfile);
    status='';
  }else if(tab==='sand'){
    heading.textContent=dun.name;
    content.innerHTML=grotto(save);
  }else if(tab==='hexi'){
    heading.textContent=liang.name;
    content.innerHTML=caravan(save);
  }else if(tab==='north'){
    heading.textContent='太原晉陽';
    content.innerHTML=muster(save);
  }else if(tab==='east'){
    heading.textContent='東都洛陽';
    content.innerHTML=mandate(save);
  }else if(tab==='briefing'){
    const chapter=chapters[index],review=a?.state==='play'&&a.chapter===chapter;
    heading.textContent='軍情簡介';
    content.innerHTML=briefing(chapter,save,review);
    if(!audio.state().unlocked)audio.unlock();
    audio.setPaused(false);
    audio.playMusic(chapter.id,{fadeIn:.68});
    if(content.querySelector('.reel'))screenChapter(chapter);
  }else if(tab==='sound'){
    heading.textContent='遊戲設定';
    soundMenu(content,audio,[...regions,siege,thousand,capital,jin,liang,dun],a?.area.music||a?.area.id||'title');
  }else if(tab==='book'){
    heading.textContent='大唐異聞錄';
    content.innerHTML=bestiary(index,full);
  }else if(tab==='places'){
    heading.textContent='長安六境';
    content.innerHTML='<div class="grid">'+regions.map(r=>{
      const file='views/'+r.id+'.jpg?v=2';
      return '<button class="'+(r.id===save.place?'selected':'')+'" data-travel="'+r.id+'" style="--place:url('+file+')"><b>'+r.name+'</b><span>'+(save.cleared.includes(r.id)?'已鎮守 · ':r.id===a?.area.id?'重開 · ':'')+r.boss+'</span></button>';
    }).join('')+'</div><p class="note">六境可自由走訪。靠近旗陣、出招或鎖定便會驚動群妖。進入戰場會重置當地戰鬥，保留鎮守紀錄和月印。每枚月印增加 4% 傷害。'+
      (save.relics.length===6&&!save.secret?'蝕月獸未滅，可回西市再戰。':'')+'</p>';
  }else if(tab==='heroes'){
    heading.textContent='四方鎮妖使';
    const chosen=activeHero();
    content.innerHTML='<div class="grid heroes">'+Object.values(roster).map((p,i)=>
      '<button data-hero="'+p.id+'" '+(a?.fixedHero&&p.id!==chosen?'disabled':'')+' class="'+(chosen===p.id?'selected':'')+'" aria-pressed="'+(chosen===p.id)+'" style="--tint:'+p.color+'"><b><kbd>'+(i+1)+'</kbd>'+p.name+' Lv.'+profile(save,p.id).level+'</b>'+p.weapon+' · '+p.special+'<span>'+p.description+'</span></button>').join('')+
      '</div><p class="note">'+stats(profile(save,chosen))+'</p><p class="note">'+
      (a?.fixedHero?'本戰由'+a.heroProfile.name+'出陣。勝利後重戰可自由選將。':'按 1 至 4 換將。'+(queuedHero?'回到戰場收招後換將。':''))+
      '</p>'+button(a?.fixedHero?'返回戰場':'確認人選','close');
  }else if(tab==='gear'||tab==='skills'){
    const chosen=activeHero(),p=profile(save,chosen);
    heading.textContent=p.name+'　／　'+sections[tab];
    content.innerHTML='<p>'+p.weapon+'　・　'+p.special+'</p><p class="note">'+stats(p)+'</p>'+(tab==='skills'?formPicker(save,chosen,p.level):'')+
      (tab==='skills'?promotionTable(p)+'<p class="note">一般戰役每場前 40 斬給全額經驗，41 至 100 斬減半，之後為四分之一。頭目不受斬數影響。自由出戰高出戰場 4 級或 8 級時，擊破經驗再降至一半或四分之一。長安以 Lv.6 計。</p>':'')+
      (tab==='skills'?p.arts.map(m=>'<p class="'+(m.unlocked?'learned':'note')+'">Lv.'+m.level+'　'+m.name+'　／　攻 × '+m.lights+' 接重　'+(m.unlocked?'已習得':'未解鎖')+'</p>').join(''):
        '<div class="choices">'+styles.map((s,i)=>{
          const lock=i===2&&!save.cleared.length||i===3&&!save.secret;
          return '<button data-dye="'+i+'" class="'+(save.outfits[chosen]===i?'selected':'')+'" '+(lock?'disabled':'')+'>'+s+(lock?(i===2?' · 鎮守一境':' · 擊破蝕月獸'):'')+'</button>';
        }).join('')+'</div>')+button('返回','close');
  }else if(tab==='system'){
    heading.textContent='系統';
    content.innerHTML='<div class="choices">'+button('繼續','close')+button('存檔／讀檔','records')+button('音樂與音效','sound')+
      button('操作說明','help')+(a?button('離開戰場','journey'):'')+button('回封面','home')+'</div>'+
      '<div class="choices"><button data-link="follow" aria-pressed="'+save.follow+'">自動跟隨　'+(save.follow?'開':'關')+'</button><button data-link="wide" aria-pressed="'+save.wide+'">開闊視野　'+(save.wide?'開':'關')+'</button></div>';
  }else if(tab==='help'){
    heading.textContent='鎮妖要訣';
    const tips=a?.area===dun?'往北走，沙道、窟前、大像閣各會暫停一次讓你選。執筆使在沙上畫畫，踩過墨線他就得回頭補，補筆時才打得痛。傳燈時從亮的燈取火，被打到火就滅。打銅鏡會轉方向，把日光送進洞窟。補壁時先踩顏料碗，再射同色的缺口。倒影跟你反著走，把他引進光柱。合畫時沿著線一路跑，別讓墨影追上。借相夫人分身時，頭上寶相花八瓣都在的才是真身，少一瓣的是假的。':a?.area===liang?'往北走，渠南、驛市、關城各會暫停一次讓你選。收鈴使看不見，地上一圈圈波紋就是他的位置。駝隊不會等人，先去前面清路，聽到起風就跑回駱駝旁。奪聲使要先染上顏色才砍得動。著火的攤子，站過去就能把火收掉。風眼要趁風停時打。記鈴時先看亮的順序，再照著踏。駝王封聲時，照雷達上的日月星順序跑進旗陣。':a?.area===jin?'往北走，南營、中營、北營各會暫停一次讓你選。攔斥候和燒營都要按 R 騎馬。擂鼓時站在鼓前，外圈紅線縮到最小再出招，亂打會斷拍。認人時走近聽他說話，喊「石頭」又不叫將軍的是舊部，站近一會兒他就歸隊，假的要打。三名白面校尉要在幾秒內一起打倒。守旗時，亮線就是鐵騎的來路。都尉借名時，跑進喊「石頭」的那面旗。':a?.road?a.area.tale:a?.area.capital?'往北走，天街、洛水、端門各會暫停一次讓你選。糧車要有人走在旁邊才動。渡口兩處都會被攻，按 R 騎馬來回。玄甲將砍不動時，先順著地上的光打碎陣眼。念名時站進青圈，別出招。每段完成後自動存檔，斷籍侯腳邊有掌印使時先打掌印使。':a?.chapter?.id==='zhuque'?'破兩陣後戰鬥暫停。追將時按 R 騎馬，提前擊中焚冊使可阻止增援，再取火印破甲。救援時擊敗兩輛車旁的縛魂校尉，守軍會壓制火陣。見到火紋就離開。':a?.chapter?.id==='hanyuan'?'沿御道走，戰鬥會暫停。碎碑時，刀砍不動石碑，站到碑旁，等腳下亮起紅圈再閃開，讓天罰砸中石碑，每塊三次。天罰也會劈到影兵。點名時，站進日光裡就會念名字，光每七秒換一處，要跟著跑，光裡的影兵走得慢。':a?.chapter?.id==='daming'?'往宮門走，戰鬥會暫停。斬鼓時，盾陣正面打不動，它轉身慢，從兩端繞過去砍鼓手，鼓一破盾陣就散。舉令時站進青圈，別出招，用 Shift 閃開攻擊，被打中會退一段。':a?.chapter?.id==='qujiang'?'往東走，戰鬥會暫停。截斷點名時，四名點名使一起喊，停掉一個就慢一些，點滿即敗，可按 R 騎馬趕路。帶人時走近水邊的軍士，他們會排在身後。水線變紅就往岸上退，碰到潮水的人會回到水邊。':a?.chapter?.id==='pingkang'?'進院後戰鬥會暫停。辨影時看腳下，打中有影子的琴師才會現出真身，打錯會引來狐妖。抱琴時每挨一擊，琴就落地並斷一弦，走近可以拾回，七弦全斷即敗。剩下的弦會在狐君戰派上用場。':a?.chapter?.id==='market'?'突圍時戰場會暫停，點選軍令或用方向鍵選擇、Enter 確認。護車守三波可獲金吾衛助戰。追擊時命中奪冊使能截停他，擊敗他可封住市鬼錢雨。':a?.chapter&&!a.area.defense?'破兩旗後，按小地圖上的「守」或「斬」方向進入青圈。先守陣每八秒回復 8 生命，先斬將增加 15 攻擊。軍令全成後再取王旗。':a?.area.rush?'迎擊九百九十九名妖兵，再擊敗萬軍妖帥。每三斬回復 1 點體力。百人斬、五百人斬各回復 40 點體力與全部靈力。換將不會中斷計數。只在百斬、五百斬與千斬時給當前武將經驗。':a?.area.defense?'攔下'+a.waveCount+'波妖潮，守住丹鳳門。三門共用耐久，紅色門號代表敵軍逼近。按 Q 或點「轉向急援」轉向威脅，騎馬可快速換路。每波結束恢復 25 點體力與全部靈力。':'可先遊覽。靠近旗陣、出招或鎖定會引出妖兵。擊破兩旗守軍，再靠近王旗迎戰妖王。金色月印能恢復體力。紅圈亮起時，跳躍或閃避。';
    content.innerHTML='<p>'+tips+'</p><p>妖將與妖王會反制連續普攻。看見金圈，按 K 重擊破招回復 12 點靈力，或按 Shift 閃出紅圈。手機點「重」或「閃」。</p><p>WASD 移動，拖曳畫面或方向鍵轉動視角。Tab 鎖定或解除，E 換敵，C 解除鎖定並回正，V 切換自動跟隨，H 切換遠近視野。按住 J 連擊，中途接 K 變招，L 施放絕技。Shift 閃避後接 J 反擊。<br>R 上下馬。空白鍵跳躍，空中按 K 俯衝，在西市面向屋簷跳躍能攀上鋪頂。手機用左側搖桿，右手滑動畫面轉向。</p><p class="note">架空唐代奇譚　人物與妖變為虛構。進度只存於此瀏覽器。</p><div class="choices">'+button('繼續','close')+(a?.chapter?'<button data-brief="'+a.chapter.index+'">軍情簡介</button>':'')+'</div>';
  }else if(a?.area===dun){
    heading.textContent=a.done?'歸人回家':'筆還沒停';
    content.innerHTML='<p>'+(a.done?'牆上那隊軍士一個個淡去，城裡的影子都回來了。蘇青蘿從畫上揭下燕飛紅的母親，摺進她手裡。畫背露出細密的經緯，織的全是人名。她認得那種錦。成都。':'畫裡的人還沒回家。已完成的戰段會保留，從這一段的開頭再打。')+'</p><div class="choices">'+
      (a.done?'':button('再戰','retry'))+button('回封面','home')+'</div>';
  }else if(a?.area===liang){
    heading.textContent=a.done?'一鈴西去':'商道未通';
    content.innerHTML='<p>'+(a.done?'兩隊平安入城。燕飛紅搖了搖駝鈴，鈴裡掉出一小片壁畫。畫中女子牽著她，正把她的手按在一面石壁上。她想叫出娘的名字，嘴唇動了幾回，只說得出畫上的地名。敦煌。':'駝鈴還沒響。已完成的戰段會保留，從這一段的開頭再打。')+'</p><div class="choices">'+
      (a.done?'':button('再戰','retry'))+button('回封面','home')+'</div>';
  }else if(a?.area===jin){
    heading.textContent=a.done?'三百人歸隊':'鼓聲未歇';
    content.innerHTML='<p>'+(a.done?'面具落地，三座營裡傳來三百聲「到」。裴行川在最後一雙軍靴裡摸到一枚駝鈴。燕飛紅接過去搖了兩下，臉色忽然變了。「這是我娘的鈴，怎麼沒了聲音？」鈴底只刻著兩個字。涼州。':'已完成的戰段會保留，從這一座營的開頭再打。')+'</p><div class="choices">'+
      (a.done?'':button('再戰','retry'))+button('回封面','home')+'</div>';
  }else if(a?.road||a?.area.capital){
    const east=a.area.capital;
    heading.textContent=a.done?(east?'洛水重明':a.tale==='raid'?'商隊得救':a.tale==='den'?'絹貨追回':a.field?'驛路重開':'抵達'+cities[save.trip.city][0]):'整軍再戰';
    content.innerHTML='<p>'+(east?(a.done?'斷籍侯倒下，糧簿上浮出一行小字。「太原，生兵三百，歸營無一。」名冊最末，阿七親手按下的指印還沒有乾。':'已完成的軍令會保留，可從上一段繼續。'):a.done?(taleReport(a)||a.area.boss+'已除，商隊重新上路。')+(a.blessing?'地方太平，百姓相謝。額外經驗 +'+a.blessing+'。':''):a.cart&&!a.cart.progress?'絹車被搬空了。站在車旁，先打靠近的妖兵。':'伏兵尚在，已得經驗保留。')+'</p><div class="choices">'+
      (a.done?'':button('再戰','retry'))+(save.trip.city==='luoyang'&&!east&&a.done&&!a.field?button('東都大戰','east'):'')+button('回封面','home')+'</div>';
  }else if(a?.chapter){
    audio.playMusic(a.done?'victory':'defeat');
    const c=a.chapter;
    $('eyebrow').textContent='第'+c.number+'戰　／　'+a.area.name+'　／　'+(a.done?'大捷':'失利');
    heading.textContent=a.done?c.title:a.gate===0?'丹鳳門失守':'再整旗鼓';
    content.innerHTML=debrief(a);
  }else{
    if(a.area.rush){
      heading.textContent=a.done?'千人斬　天下無雙':'再整旗鼓';
      content.innerHTML='<p>'+a.heroProfile.name+'　／　擊破 '+a.kills+' / 1,000　／　戰場時間 '+elapsed(a.time)+'</p>'+
        '<p class="note">'+(a.done?'萬軍妖帥伏誅，丹鳳門前重歸平靜。':'妖軍合圍時，試試騎馬突圍。靈力蓄滿就能施放絕技。')+
        (save.rushTime?'　最快紀錄 '+elapsed(save.rushTime):'')+'</p>'+
        '<p class="note">本戰經驗 +'+a.earned+'　'+(a.rewards.length?a.rewards.map(r=>
          r.title+'・'+r.name+' +'+r.xp+(r.bonus?'（含首勝）':'')).join('　'):'達到百斬開始獲得經驗')+'</p>'+
        '<p class="note">'+a.heroProfile.name+'　'+stats(a.heroProfile)+'</p><div class="choices">'+button('再戰千軍','retry')+button('其他戰場','places')+button('大唐行旅','journey')+button('回封面','home')+'</div>';
      $('menu').querySelector('.panel').scrollTop=0;
      return;
    }
    if(a.area.defense){
      heading.textContent=a.done?'長安無恙':a.gate?'守將力竭':'丹鳳門失守';
      const tale=a.done?'晨鼓響過三通，群妖盡退。丹鳳門前，三面軍旗仍在風中。':a.gate?'城門猶在。妖兵合圍時，閃避後接反擊。':'門印已碎。紅色門號亮起時，轉向急援，先清門前妖兵。';
      content.innerHTML='<p>'+tale+'</p><p>第 '+a.waveIndex+' 波　／　擊破 '+a.kills+'　／　城門耐久 '+a.gate+'%</p><p class="note">最佳守城紀錄　'+(save.siegeBest?save.siegeBest+'%':'尚未通關')+'</p><div class="choices">'+button('再守一回','retry')+button('其他戰場','places')+button('大唐行旅','journey')+button('回封面','home')+'</div>';
      $('menu').querySelector('.panel').scrollTop=0;
      return;
    }
    const dead=tab==='dead',complete=save.cleared.length===6;
    heading.textContent=dead?'此戰失利':complete?'月落長安':a.area.name+'　封印復明';
    content.innerHTML='<p>'+(dead?'旗火猶在，整軍後可再入戰場。':complete?'六境的更鼓依次響起。含元殿上，血色從月輪退去。坊門重開時，四人的名字已寫入鎮妖錄。':a.area.boss+'伏誅。長安還有 '+(6-save.cleared.length)+' 道封印等待修復。')+'</p><p>此戰擊破　'+a.kills+'　／　'+a.heroProfile.name+'</p><div class="choices">'+button(dead?'再戰':'自由討伐',dead?'retry':'close')+button('其他戰場','places')+button('大唐行旅','journey')+button('回封面','home')+'</div>';
  }
  if(tab==='clear'||tab==='dead'){
    if(a.done)audio.hush();
    if(a.done&&(a.chapter||a.area.capital)){
      const choices=content.querySelector('.choices');
      choices.insertAdjacentHTML('afterend',(a.fixedHero?'<p class="note">本戰已解鎖自由選將</p>':'')+commander(save,a.chapter||a.area));
      if(a.area.capital){
        $('eyebrow').textContent=a.area.name+'　／　大捷';
        choices.insertAdjacentHTML('afterbegin','<button class="gold" data-link="journey">繼續上路 ›</button>'+button('再打一次，拿更高評價','retry'));
      }
    }
    const travel=content.querySelector('[data-link=journey]')?'':button('大唐行旅','journey');
    content.insertAdjacentHTML('beforeend','<p class="note">本戰經驗 +'+a.earned+(a.shared?'（其餘三將各 +'+a.shared+'）':'')+'　'+a.heroProfile.name+'　'+stats(a.heroProfile)+'</p>'+travel+button('存檔／讀檔','records'));
    if(a.done&&card&&(a.chapter||a.area.capital))crown(content);
  }
  $('menu').querySelector('.panel').scrollTop=0;
}
// The victory page shows the hero, the verdict and the way on. The rest folds away.
function crown(content){
  const story=content.querySelector('p'),ahead=content.querySelector('.ahead'),gain=content.querySelectorAll('.gain'),choices=content.querySelector('.choices');
  story.classList.add('afterword');
  const keep=[story,ahead,...gain,choices].filter(Boolean);
  const more=document.createElement('details');
  more.className='more';more.innerHTML='<summary>換武將重戰、存檔、戰場對話</summary>';
  const extra=document.createElement('div');extra.className='choices';
  extra.append(...[...choices.children].slice(2));
  for(const el of [...content.children])if(!keep.includes(el))more.append(el);
  more.append(extra);
  content.innerHTML=laurel(a,card,card.previous);
  content.append(...keep,more);
  if(reduced.matches)return;
  audio.play('rank',{delay:.95});
  const from=performance.now();
  const counts=[...content.querySelectorAll('[data-count]')];
  (function roll(now){
    const t=Math.min(1,(now-from)/950);
    for(const el of counts)el.textContent=Math.round(el.dataset.count*(1-(1-t)**3));
    if(t<1&&content.isConnected)requestAnimationFrame(roll);
  })(from);
}
$('close').onclick=close;
for(const b of document.querySelectorAll('[data-menu]'))b.onclick=()=>menu(b.dataset.menu);
$('content').onchange=e=>{
  const select=e.target;
  if(!select.dataset.deploy||!ids.includes(select.value))return;
  const card=select.closest('.commander');
  card.dataset.cast=select.value;
  card.querySelector('b').textContent=roster[select.value].name;
  const info=$('content').querySelector('[data-readiness]');
  if(info){
    const city=[capital,jin,liang,dun].find(c=>c.id===select.dataset.deploy);
    info.innerHTML=readiness(save,city,select.value);
  }
  preview?.show?.select(select.value);
  refitted(select.value);
  audio.ui();
};
// Redraw only the cards, so a page around them keeps its place.
function refitted(id){
  const box=$('content').querySelector('[data-forms]');
  if(box)box.outerHTML=formPicker(save,id,profile(save,id).level);
}
$('content').onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.form){
    const id=b.closest('[data-forms]').dataset.forms;
    if(choose(save,id,b.dataset.form,profile(save,id).level)){
      refitted(id);persist();audio.ui();
      $('content').querySelector('[data-form="'+b.dataset.form+'"]').focus();
      if(a?.state==='play'&&a.heroProfile.id===id){a.mastery.refit();hud.refit()}
    }
    return;
  }
  if(b.dataset.pick){pick(b.dataset.pick);audio.ui();return}
  if(b.hasAttribute('data-accept'))return acceptHero();
  const {hero,travel,link,dye}=b.dataset;
  const {brief,march,aid,film,layer}=b.dataset;
  const {trip,write,read,jump,track}=b.dataset;
  if(save.trip.seal&&(jump||track)&&(jump||track)!=='changan')return;
  if(jump||track){
    if(jump&&!relocate(save.trip,jump))return;
    save.trip.target=track||null;
    persist();audio.ui();return menu('journey');
  }
  if(trip!==undefined){
    if(trip==='fight')return enter('ambush');
    withdraw(save.trip);
    persist();intro();audio.ui();return menu('journey');
  }
  if(b.dataset.tale){
    const t=save.trip,key=b.dataset.tale;
    audio.ui();
    if(key==='help')return rescue(t,t.pos)?enter('ambush'):menu('journey');
    if(key==='skip')passBy(t);
    if(key==='thanks')reunite(save);
    persist();return menu('journey');
  }
  if(write){
    if(loadRecord(storage,write)&&!confirm('覆寫卷 '+write+' 的舊存檔？'))return;
    try{record(storage,write,save);status='卷 '+write+' 已儲存'}
    catch{status='儲存失敗，請檢查瀏覽器可用空間。'}
    return menu('records');
  }
  if(read){
    const data=loadRecord(storage,read);
    if(!data||!confirm('讀取'+(read==='previous'?'上次旅程':'卷 '+read)+'並取代目前的自動存檔？'))return;
    try{storage.setItem(saveKey,JSON.stringify(data.save))}
    catch{status='讀檔失敗，目前進度未變。';return menu('records')}
    if(a)leaveBattle();
    inWorld=false;queuedHero=null;
    $('cover').hidden=false;$('touch').prepend($('stick'));
    // The cached landscape and its party keep a reference to this trip.
    Object.assign(save.trip,data.save.trip);
    Object.assign(save,data.save,{trip:save.trip});intro();
    return resumeGame();
  }
  if(b.hasAttribute('data-continue')&&save.checkpoint){
    const c=save.checkpoint;
    return enter(c.id,chapters.find(ch=>ch.id===c.id),c);
  }
  if(link==='retreat'){
    if(a.road){withdraw(save.trip)}
    persist();
    leaveBattle();return menu('journey');
  }
  if(film){
    if(preview?.show)preview.show.action(film);
    else if(film==='skip'&&preview)preview.el.dataset.mode='orders';
    return;
  }
  if(layer){
    const sheet=$('content').querySelector('.sheet');
    sheet.hidden=layer==='back';
    sheet.querySelector('.chart').hidden=layer!=='chart';
    sheet.querySelector('.missions').hidden=layer!=='missions';
    sheet.scrollTop=0;
    audio.ui();return;
  }
  if(brief!==undefined&&chapters[brief]&&Number(brief)<=save.story)return menu('briefing',Number(brief));
  if(march!==undefined&&chapters[march]&&Number(march)<=save.story)return enter(chapters[march].id,chapters[march]);
  if(aid&&reinforcements[aid]&&!b.disabled){
    save.reinforcement=aid;
    for(const item of $('content').querySelectorAll('[data-aid]'))item.setAttribute('aria-pressed',String(item===b));
    persist();audio.ui();return;
  }
  if(b.dataset.book!==undefined)return menu('book',Number(b.dataset.book));
  if(b.dataset.view!==undefined)return menu('book',Number(b.dataset.view),b.dataset.full==='1');
  if(travel){
    if(a?.state==='play'){
      if(!confirm('切換戰場將結束目前戰鬥，保留成長與主線檢查點。確定離開？'))return;
      if(a.road){withdraw(save.trip)}
      persist();
    }
    return enter(travel);
  }
  if(hero){swap(hero);menu('heroes');return}
  if(dye!==undefined){save.outfits[activeHero()]=Number(dye);outfit();menu('gear');return}
  if(link==='close')close();
  else if(link==='home')location.reload();
  else if(link==='retry')enter(a.road?'ambush':a.area.id,a.chapter,a.chapter?save.checkpoint:null);
  else if(link==='wide'){
    toggleView();
    b.textContent='開闊視野　'+(save.wide?'開':'關');
    b.setAttribute('aria-pressed',String(save.wide));
  }else if(link==='follow'){
    follow();
    b.textContent='自動跟隨　'+(save.follow?'開':'關');
    b.setAttribute('aria-pressed',String(save.follow));
  }else if(link)menu(link);
};
function faceThreat(){
  if(!playing()||!a.area.defense)return;
  const goal=a.objective(),p=point(a.hero);
  if(goal){a.locked=null;view.look(2);yaw=Math.atan2(goal.x-p.x,p.z-goal.z)}
}
$('turn').onclick=faceThreat;
addEventListener('keydown',e=>{
  if(!playing()||e.altKey||e.metaKey||e.ctrlKey)return;
  flyover=0;
  if(e.code==='KeyQ'&&!e.repeat)faceThreat();
  if(e.code==='KeyH'&&!e.repeat)toggleView();
});
addEventListener('pointerdown',()=>{if(playing())flyover=0},true);
addEventListener('blur',()=>{if(mode==='play')menu('help');if(mode==='roam')keys.reset()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')menu('help')});
addEventListener('pagehide',persist);

async function enter(id,chapter=null,resume=null){
  if(id==='ambush'&&save.trip.pending===null)return menu('journey');
  if((id==='luoyang'||id==='taiyuan'||id==='liangzhou'||id==='dunhuang')&&(save.trip.seal||save.trip.city!==id||save.trip.pending!==null))return menu('journey');
  if(mode==='loading')return;
  const ready=dismissPreview(!!chapter);
  if(inWorld){
    $('touch').prepend($('stick'));
    $('roam').hidden=true;
    inWorld=false;
  }
  mode='loading';keys.reset();queuedHero=null;
  const region=id==='dunhuang'?dun:id==='liangzhou'?liang:id==='taiyuan'?jin:id==='luoyang'?capital:id==='ambush'?roadside(save.trip):id===thousand.id?thousand:id===siege.id?siege:regions.find(r=>r.id===id);
  const site=region.rush?regions.find(r=>r.id==='daming'):region;
  show?.clear();
  if(fx)fx.stage.visible=true;
  document.documentElement.style.setProperty('--vista','url("views/'+(site.capital?site.id:site.music||site.id)+'.jpg?v=2")');
  $('loading').textContent=chapter?region.name+'　·　'+chapter.title:region.name;
  const debut=!!chapter&&!chapter.index&&!save.story&&!resume;
  $('lore').textContent=debut?'驛路上空無一人。兩行車轍，直通長安西市。':chapter?.order||region.tale;
  $('wait').hidden=false;$('menu').hidden=true;
  audio.unlock();audio.reset();audio.setPaused(false);
  audio.playMusic(region.music||region.id,{fadeIn:.66});
  try{
    await new Promise(requestAnimationFrame);
    prepareRenderer();
    const [units,world]=await Promise.all([pending,ready||scenery(site,renderer,small)]);
    team=units;
    if(a){
      team.root.removeFromParent();fx.root.removeFromParent();
      if(a.world!==world)a.world.dispose();
    }
    if(region.rush&&!show)show=honoursShow($('honour'),audio,small);
    if(show)fx.root.add(show.root);
    const chosen=$('content').querySelector('[data-deploy]');
    if(chosen?.dataset.deploy===id&&ids.includes(chosen.value)&&!requiredHero(save,chapter||region))
      save.hero=chosen.value;
    a=id==='dunhuang'?new Dunhuang(world,save,small):id==='liangzhou'?new Liangzhou(world,save,small):id==='taiyuan'?new Taiyuan(world,save,small):id==='luoyang'?new Luoyang(world,save,small):id==='ambush'?new Ambush(region,world,save,small):chapter?startChapter(chapter,world,save,small):region.rush?new Thousand(world,save,small):region.defense?new Siege(world,save,small):new Battle(region,world,save,small);
    save.started=true;save.onRoad=false;
    if(chapter){
      save.checkpoint=null;
      if(resume)restore(a,resume);
    }
    if(!chapter&&!region.defense&&!region.rush&&!region.land)save.place=id;
    persist();
    $('hud').classList.toggle('rushing',!!region.rush);
    $('hud').classList.toggle('defending',!!region.defense);
    scores.start();card=null;reveal=0;met=null;$('herald').hidden=true;$('hud').classList.remove('revealing');
    flyover=!reduced.matches&&(region.defense&&!chapter||debut)?3.6:0;
    lessons.start(!!chapter&&!chapter.index&&!save.story);
    if(debut)lessons.ask('light');
    world.scene.add(fx.root);
    fx.clear();team.enter(a);
    // Effects that wait for their moment are built now, so the first musou does not stutter.
    renderer.compile(fx.root,camera,world.scene);
    document.documentElement.style.setProperty('--tint',a.heroProfile.color);
    yaw=a.hero.facing+Math.PI/2;
    pitch=({zhuque:.096,qujiang:.086,market:.095,pingkang:.118,daming:.08,hanyuan:.043})[id]??.17;
    shoulder=0;view.reset(pitch);
    clock=freeze=shake=ending=punch=loft=cutEnd=0;
    feat=Math.floor(a.kills/50);
    $('cutin').hidden=true;$('hud').classList.remove('finale');
    for(const el of stances)el.hidden=true;
    reportEnd=.7;promotionEnd=0;$('promotion').textContent='';
    $('dispatch').hidden=true;
    draw(0);
    $('hud').hidden=false;$('cover').hidden=true;$('wait').hidden=true;
    audio.preload('victory');audio.preload('defeat');
    toast(chapter?.id==='zhuque'&&a.orderIndex?(a.mission?.hint||'迎戰朱鬣鎮獸'):chapter?.id==='market'?(a.orderIndex===2?'往北迎戰百相市鬼':a.mission.hint):chapter?.id==='pingkang'?(a.mission?.hint||'迎戰九尾狐君'):chapter?.id==='qujiang'?(a.mission?.hint||'迎戰曲江龍女'):chapter?.id==='daming'?(a.mission?.hint||'迎戰鬼門都尉'):chapter?.id==='hanyuan'?(a.mission?.hint||'迎戰蝕日獸尊'):region.rush?'千軍壓境　斬將破陣':region.defense?'丹鳳門　守住'+a.waveCount+'波妖潮':region.capital&&a.act?{luoyang:'東都',taiyuan:'太原',liangzhou:'涼州',dunhuang:'敦煌'}[id]+'續戰　'+(a.mission?.label||region.boss):region.incident,3);
    mode='play';last=performance.now();
    if(a.choosing)askOrder();
  }catch(err){
    console.error(err);
    $('lore').textContent='無法載入戰場，請確認網路與 WebGL 2 支援。';
    const retry=document.createElement('button');retry.textContent='重新載入';retry.className='gold';
    retry.onclick=()=>location.reload();$('lore').append(retry);
  }
}
// The stage around a musou: portrait and name first, then nothing but the field.
function curtain(e){
  const box=$('cutin'),p=a.heroProfile;
  if(e.phase==='start'){
    box.className='';box.hidden=true;void box.offsetWidth;
    box.querySelector('b').innerHTML=[...(e.true?'真':'')+p.special].map((c,i)=>'<span style="--i:'+i+'">'+c+'</span>').join('');
    box.querySelector('em').innerHTML='連按'+(small?'「攻」':' J ')+'追擊';
    box.hidden=false;cutEnd=clock+6;$('hud').classList.add('finale');
  }else if(e.phase==='hold')box.classList.add('breath');
  else{
    box.classList.remove('breath');box.classList.add('struck');cutEnd=clock+1.1;
    if(!reduced.matches){shake=Math.max(shake,.34);punch=0}
  }
}
function event(e){
  if(e.type==='honour'){
    freeze=shake=0;
    $('honour').firstElementChild.setAttribute('aria-label',e.medal.title+'　'+e.medal.name);
    show.start(e.medal);
    show.update(0,point(a.hero),yaw,a.mounted);
    return;
  }
  if(e.type==='drumbeat'&&!e.soft)shake=Math.max(shake,.07);
  lessons.event(e,a);
  if(e.type==='lesson')lessons.ask(e.id);
  team.event(e,a);fx.event(e,a);audio.onEvent(e);
  if(e.type==='cleared'){
    card={...scores.result(a),previous:save.marks[a.area.id]??-1};
    if(a.chapter||a.area.capital)save.marks[a.area.id]=Math.max(card.previous,card.rank);
    if(a.chapter)completeChapter(a);
    persist();
    audio.playMusic('victory');
  }
  if(e.type==='dead'||e.type==='breached')audio.playMusic('defeat');
  if(e.type==='message')toast(e.text);
  if(e.type==='level'){$('promotion').textContent=e.text;promotionEnd=clock+3}
  if(e.type==='save')persist();
  if(e.type==='broken')toast(e.role==='boss'?'妖王外功已破　按 K 突擊':'外功已破　按 K 突擊',1.6);
  if(e.type==='finale')curtain(e);
  if(e.type==='swing'&&e.extra){
    const tally=$('cutin').querySelector('em');
    tally.innerHTML='追擊 <b>'+a.attack.presses+'</b>';replay(tally);
  }
  if(e.type==='musouEnd')cutEnd=Math.min(cutEnd,clock+.55);
  if(e.type==='hitstop'&&!(a.attack?.flurry&&!a.attack.finished)||e.type==='musouFreeze')freeze=Math.max(freeze,e.real||e.duration);
  if(e.type==='hit'&&e.source!=='art'||e.type==='hurt'||e.type==='musouFinish')shake=Math.max(shake,e.type==='hit'?.042:.14);
  if(e.type==='slash'&&e.name)toast(e.name,.7);
  if(e.type==='dead'||e.type==='breached'||e.type==='cleared')ending=clock+1.05;
}
let trod={x:0,y:0};
function surround(real=0){
  const h=a.hero,speed=real>0?Math.min(14,Math.hypot(h.x-trod.x,h.y-trod.y)/60/real):0,crowd=a.enemies.reduce((n,e)=>n+(!e.prop&&e.hp>0&&Math.hypot(e.x-h.x,e.y-h.y)<900),0);
  trod={x:h.x,y:h.y};
  return {eye:a.eye,crowd,calm:!crowd&&!a.boss&&!a.secret,mounted:a.mounted,air:!!a.air,speed,
    place:a.area.capital?a.area.id:a.area.rush?'thousand':a.area.defense?'siege':a.area.id,hall:a.area.id==='hanyuan',storm:['天罰'].includes(a.area.hazard)};
}
function announce(lord){
  const h=herald(a),box=$('herald');
  audio.play('boss_intro');
  if(a.area.boss&&score[a.area.music||a.area.id]?.boss)audio.playMusic(score[a.area.music||a.area.id].boss,{fadeIn:.5});
  box.querySelector('small').textContent=h.line;box.querySelector('b').textContent=h.name;
  box.hidden=false;
  // On a wide field full of soldiers only the name is shown, and nobody loses control.
  if(a.area.rush||a.area.defense||reduced.matches){setTimeout(()=>{box.hidden=true},2500);return}
  reveal=2.5;flyover=0;a.locked=null;$('hud').classList.add('revealing');
}
const focus=new T.Vector3(),eye=new T.Vector3();
function draw(dt){
  const h=a.hero,w=a.world;
  let p=point(h);
  w.update(a.time,{step:0,posts:a.posts,gate:a.gate,caravans:a.caravans,bells:a.bells,dusk:a.dusk||0,act:a.act||0},p);w.cycle(a.area.defense?a.time*.42:a.time);
  if(dt)team.update(a,dt);
  fx.stage.visible=!show?.active;
  if(dt||!show?.active)fx.update(a,dt,p,yaw);
  const shot=show?.active?show.shot:fx.shot;
  renderer.toneMappingExposure=1.03-shot.shade;
  const intro=T.MathUtils.smootherstep(flyover,0,3.6);
  // The first battle drifts down from above the street. A siege circles the gate.
  const high=a.area.defense?0:intro;
  const angle=yaw+shot.turn-Math.PI*(intro-high);
  const r=framing(save.wide,camera.aspect<1,a.mounted).radius+shot.pull+(intro-high)*33+high*9+loft*1.15-punch;
  // The view climbs as the crowd closes in, so the hero is never buried in it.
  // Willows and eaves hang low in two of the wards, so it stays down there.
  const pressed=show?.active||a.area.defense?0:a.enemies.filter(e=>!e.prop&&Math.hypot(e.x-h.x,e.y-h.y)<400).length;
  loft=T.MathUtils.damp(loft,T.MathUtils.smoothstep(pressed,4,17)*({qujiang:.1,pingkang:.5}[a.area.id]??1),2.1,dt);
  const slope=pitch+loft*.2;
  a.eye=Math.atan2(Math.cos(angle),-Math.sin(angle));
  const home=shot.home;
  if(home)p={x:home.x,y:home.y,z:home.z};
  const height=p.y+1.28+(h.height||0)*.64+(a.mounted?.74:0);
  focus.set(p.x,height,p.z);
  eye.set(p.x-r*Math.sin(angle)*Math.cos(slope),Math.max(p.y+.48,height+r*Math.sin(slope)+.36+shot.lift+high*6+(save.wide?.49:0)),p.z+r*Math.cos(angle)*Math.cos(slope));
  shoulder=T.MathUtils.damp(shoulder,a.locked?1.48:0,9,dt);
  eye.x+=shoulder*Math.cos(angle);eye.z+=shoulder*Math.sin(angle);
  while(!w.visible(focus,eye)&&eye.distanceToSquared(focus)>1.3)eye.lerp(focus,.16);
  camera.position.copy(eye);
  camera.position.y+=shake*(Math.random()-.5);
  camera.position.x+=shake*(Math.random()-.5);
  const clearance=T.MathUtils.smoothstep(Math.hypot(eye.x-p.x,eye.z-p.z),1.7,4.24);
  focus.x+=Math.sin(angle)*1.7*clearance;focus.z-=Math.cos(angle)*1.7*clearance;
  focus.x+=shoulder*Math.cos(angle)*clearance*.56;
  focus.z+=shoulder*Math.sin(angle)*clearance*.56;
  focus.y+=.16-.38*(1-clearance)+(save.wide?.18*clearance:0);
  focus.y+=(intro-high)*4.1+shot.aim;
  if(reveal>0&&met){
    // Low and close, drifting in, with the hero's side of the field at our back.
    const b=point(met),y=met.ground||0,big=met.scale||1,t=1-reveal/2.5;
    const way=Math.atan2(p.z-b.z,p.x-b.x)+.42-.16*t,d=(5.6-1.5*t)*big;
    focus.set(b.x,y+1.75*big,b.z);eye.set(b.x+Math.cos(way)*d,y+.78*big,b.z+Math.sin(way)*d);
    while(!w.visible(focus,eye)&&eye.distanceToSquared(focus)>6)eye.lerp(focus,.12);
    camera.position.copy(eye);focus.y+=.35;
    a.portrait={x:b.x,z:b.z,ex:Math.cos(way),ez:Math.sin(way)};
  }else a.portrait=null;
  camera.lookAt(focus);
  fx.sight(eye,p);
  renderer.render(w.scene,camera);
  hud.update(a,p,angle);
  markEnemy();
  markStances();
}
const orders=$('field-order');
const orderLines=[...orders.querySelectorAll('.order-pause,h2,p,strong,small,em')];
const marketLines=orderLines.map(el=>el.textContent);
const avenueLines=['朱雀大街急報　／　戰鬥暫停','烈火焚書','「焚冊使帶著火印逃了！東面還有兩車守軍受困！」',
  '追奪火印','騎馬截將，穿過御道火線','破甲　普攻可打斷鎮獸',
  '馳援雙車','解救兩輛車上的守軍','壓陣　火陣縮至一處'];
const courtLines=['平康坊急報　／　戰鬥暫停','曲中有人','「院裡有好幾個阿七在彈琴！狐妖要來砸那張琴了！」',
  '辨影尋狐','看腳下，找出有影子的真身','斷影　狐君不再暴走',
  '抱琴正音','抱琴走三處弦位，別讓琴落地','定影　琴聲定住狐君'];
const lakeLines=['曲江急報　／　戰鬥暫停','水底有人','「水底的人都在搖頭！岸上還有人在喊他們的名字！」',
  '截斷點名','擊敗四名點名使，別讓名冊點滿','孤軍　龍女沒有援兵',
  '帶人回岸','領五名軍士上岸，避開漲潮','回潮　暗潮會困住龍女'];
const palaceLines=['丹鳳門急報　／　戰鬥暫停','一樣的令牌','「將軍，他們認得令牌！鼓還在響，盾陣又往前壓了！」',
  '穿陣斬鼓','繞到盾陣背後，砍倒三名鼓手','落空　都尉下令時會露出破綻',
  '舉令散兵','在三處令臺舉起令牌，只閃不打','反戈　都尉的援兵會站到你這邊'];
const hallLines=['含元殿急報　／　戰鬥暫停','天又暗了','「阿姊，他們聽不見自己的名字。有碑壓著，有影子蓋著。」',
  '引罰碎碑','站到碑旁引天罰，紅圈一亮就閃','碎碑　獸尊少四成體力',
  '追光點名','跟著日光跑，在光裡念名字','破曉　日光會定住獸尊'];
const orderIcons=[...orders.querySelectorAll('svg')];
const lakeIcons=['<path d="M14 26v12h10l18 12V14L24 26zM24 26v12M49 24q6 8 0 16m6-22q11 14 0 28M17 38l3 14h7l-3-12"/>',
  '<circle cx="17" cy="16" r="5"/><circle cx="34" cy="20" r="5"/><circle cx="50" cy="25" r="5"/><path d="M10 40l2-15q5-5 10 0l2 15M28 42l1-13q5-5 10 0l1 13M45 43l1-9q4-4 8 0l1 9M4 52q7-7 14 0t14 0 14 0 14 0"/>'];
const palaceIcons=['<ellipse cx="32" cy="24" rx="19" ry="9"/><path d="M13 24v17q19 17 38 0V24M20 31l5 16M44 31l-5 16M32 33v17M20 8l9 12M45 7l-8 13"/>',
  '<path d="M23 8h18l3 7v33q-12 12-24 0V15zM32 8V2M27 22h10M32 22v18M26 33h12"/><path d="M8 22l6 4M6 36h7M56 22l-6 4M58 36h-7"/>'];
const hallIcons=['<path d="M18 56V18q0-8 14-8t14 8v38M11 56h42M25 26h14M25 35h6"/><path d="M37 2L27 28h9l-7 22" fill="none"/>',
  '<circle cx="32" cy="22" r="9"/><path d="M32 4v5M13 22h5M46 22h5M18 9l4 4M46 9l-4 4M22 36L12 58M42 36l10 22M32 37v10M20 58h24"/>'];
const roadIcons=orderIcons.map(el=>el.innerHTML);
const courtIcons=['<path d="M24 12a8 8 0 1 1 16 0a8 8 0 1 1-16 0M17 45l4-19q11-8 22 0l4 19M26 44V30m12 14V30"/><ellipse cx="32" cy="52" rx="23" ry="6" fill="currentColor"/>',
  '<path d="M7 41L50 9q8 0 7 8L14 50q-8 0-7-9zM12 41L52 12m-38 32L54 15M16 47L56 18M22 30l7 10m5-19l7 10"/>'];
const capitalLines=[
  ['天街急報　／　戰鬥暫停','兩本糧簿','「有人抱著糧簿往橋頭跑！後頭的糧車裝滿了，沒人護！」',
    '追截驛使','騎馬追上假驛使，別讓他到橋頭','奪簿　掌印使少一名',
    '護送糧車','走在車旁北上，擋住搶糧的妖兵','軍醫　之後持續回復生命'],
  ['洛水急報　／　戰鬥暫停','一河兩岸','「橋上全是他的旗，兩邊渡口的人也快撐不住了！」',
    '強渡天津橋','上橋砍倒三名旗將','斷旗　斷籍侯召不到援兵',
    '救援渡口','騎馬來回，守住東西兩渡','守軍　渡口弟兄過河助戰'],
  ['端門急報　／　戰鬥暫停','黑甲裡的人','「那些黑甲底下，是簿子上的人！阿姊，他們還會應聲！」',
    '破玄甲陣','順著地上的光，打碎三處陣眼','裂甲　斷籍侯少兩成體力',
    '展簿念名','在東西兩階念名，別出招','無名　追魂印不再出現']
];
const capitalIcons=[
  ['<path d="M9 44q9-17 24-14l9-13 4 8 9 5-3 7-9-1q-2 11 3 20M15 37l-4 19M31 41l3 15M4 24h14M2 32h9"/>',roadIcons[1]],
  ['<path d="M4 46q28-26 56 0M4 54q28-26 56 0M18 39v10M32 34v11M46 39v10M32 32V5h19l-5 7 5 7H32"/>',
    '<path d="M12 36l3-18h8l3 18zM38 36l3-18h8l3 18zM19 18q-7-7 0-14 7 7 0 14M45 18q-7-7 0-14 7 7 0 14M4 46q7-7 14 0t14 0 14 0 14 0M4 55q7-7 14 0t14 0 14 0 14 0"/>'],
  ['<path d="M32 5l22 8v17q0 19-22 29Q10 49 10 30V13zM32 5l-7 17 12 8-10 12 5 17"/>',
    '<path d="M32 15Q20 7 6 12v38q14-5 26 3 12-8 26-3V12q-14-5-26 3zM32 15v38M13 22h11M13 30h11M13 38h11M40 22h11M40 30h11M40 38h11"/>']
];
function askOrder(){
  const id=a.chapter?.id;
  const lines=!id?(rulings[a.area.id]||capitalLines)[a.act]:{pingkang:courtLines,qujiang:lakeLines,daming:palaceLines,hanyuan:hallLines,zhuque:avenueLines}[id]||marketLines;
  const icons=!id?(badges[a.area.id]||capitalIcons)[a.act]:{pingkang:courtIcons,qujiang:lakeIcons,daming:palaceIcons,hanyuan:hallIcons}[id]||roadIcons;
  orderIcons.forEach((el,i)=>el.innerHTML=icons[i]);
  orderLines.forEach((el,i)=>el.textContent=lines[i]);
  mode='decision';
  keys.reset();
  audio.setPaused(true);
  orders.showModal();
}
orders.oncancel=e=>e.preventDefault();
orders.onkeydown=e=>{
  if(e.repeat){e.preventDefault();return}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    orders.querySelector(e.key==='ArrowLeft'?'[data-order=hunt]':'[data-order=hold]').focus();
  }
};
orders.onclick=e=>{
  const choice=e.target.closest('[data-order]');
  if(!choice||mode!=='decision'||!a.chooseRoute(choice.dataset.order))return;
  orders.close();
  keys.reset();
  audio.setPaused(false);audio.ui();
  mode='play';last=performance.now();
  for(const pending of a.drainEvents())event(pending);
  // Turn to face the new errand, which may well lie behind.
  const goal=a.objective(),p=point(a.hero);
  if(goal&&!a.attack){a.hero.facing=Math.atan2(goal.z-p.z,goal.x-p.x);view.recenter()}
};
function frame(now){
  requestAnimationFrame(frame);
  if(mode==='roam'){
    const dt=Math.min(.1,Math.max(0,(now-last)/1000));
    last=now;
    roam.update(dt,keys.read(roam.heading(),dt));
    audio.update(dt,1,null,roam.around());
    return;
  }
  if(mode!=='play')return;
  const real=Math.max(0,Math.min(.1,(now-last)/1000));
  last=now;clock+=real;
  if(clock>=promotionEnd)$('promotion').textContent='';
  if(clock>=toastEnd)$('toast').textContent='';
  if(clock>=cutEnd&&!$('cutin').hidden){$('cutin').hidden=true;$('hud').classList.remove('finale')}
  if(ending&&clock>ending){ending=0;menu(a.state==='dead'?'dead':'clear');return}
  if(show?.active){
    if(show.update(real,point(a.hero),yaw,a.mounted)){
      draw(0);
      return;
    }
    if(a.done){menu('clear');return}
  }
  if(freeze>0){freeze-=real;return}
  const dt=real*a.timeScale()*(ending ? .54 : 1);
  if(dt<=0)return;
  // The lord of the field is seen before the fight goes on.
  if(reveal>0){
    reveal-=real;
    if(reveal<1.3&&keys.read(yaw,0).attack)reveal=0;
    audio.update(real,1,a.hero,{...surround(),quiet:true});
    if(reveal<=0){$('herald').hidden=true;$('hud').classList.remove('revealing')}
    draw(real);return;
  }
  if(flyover>0){
    flyover=Math.max(0,flyover-real);
    draw(real);
    return;
  }
  shake*=Math.exp(-11*real);punch*=Math.exp(-6.5*real);
  const input=keys.read(yaw,dt);
  if(queuedHero&&!a.attack&&!a.air&&!a.climbing&&a.state==='play')swap(queuedHero);
  if(input.special&&a.hero.energy<100)toast('靈力不足　連擊蓄力');
  a.step(dt,input);
  const events=a.drainEvents();
  for(const e of events)event(e);
  scores.read(events,a);weigh(events);
  const lord=a.secret||a.boss;
  if(lord&&lord!==met&&a.state==='play'){met=lord;announce(lord)}
  lessons.update(a);
  $('hud').classList.toggle('seasoned',a.time>14&&!lessons.busy?.());
  report();
  ({yaw,pitch}=view.update(yaw,pitch,a.hero.facing,real,save.follow,keys.dragging(),a.locked&&point(a.locked),a.locked&&point(a.hero),save.wide&&!!a.attack));
  audio.update(real,dt/real,a.hero,surround(real));
  draw(dt);
  if(a.choosing)askOrder();
}
requestAnimationFrame(frame);
