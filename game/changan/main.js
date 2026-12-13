import * as T from 'three';
import { createEnvironment, surfaces } from './environment.js';
import { district } from './district.js';
import { adventure, clues } from './adventure.js';
import { clamp, dist, eyeCeiling, pathClear } from './traversal.js';
import { cinema, prologue, prologueSeconds, encounters, encounterSeconds, entryYaw, eyeFov } from './cinema.js';
import { createStudio } from './studio.js';
import { roomView } from './workroom-view.js';
import { journeys } from './journey-view.js';
import { routes } from './journeys.js';
import { soundtrack } from './sound.js';
import { stickPace } from './stride.js';
import { fightCamera } from './fight-camera.js';
import { paperEcho } from './paper-echo.js';
import { fair, bestToss } from './fair.js';
import { sightline } from './sightline.js';
import { bindInspection } from './inspection.js';
import { fieldbook, stops } from './fieldbook.js';
import { showMap } from './map.js';
import { available, campaign, chapters, chapterName, newChapter, opening } from './campaign.js';
import { investigate, riverPanel } from './river.js';
import { riverScene } from './river-scene.js';
import { outerJourney, outerStops, openRoad, roadside } from './outer.js';

const $=id=>document.getElementById(id);
const canvas=$('view'),book=$('book'),pages=$('pages');
const small=matchMedia('(pointer:coarse)').matches;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(53,1,.045,340);
canvas.addEventListener('webglcontextcreationerror',()=>{
  $('loading').textContent='無法開啟 3D 場景。請確認瀏覽器已啟用 WebGL 2 與硬體加速。';
  $('start').textContent='無法進入序章';
});
const renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance'});
const worldTime=()=>performance.now()/1000;
const draw=cinema(renderer,small);
const keys=new Set(),drag=new Map();
const stick={x:0,y:0},tmp=new T.Vector3();
let viewGuide,rightHeld=false;
let yaw=0,pitch=0,zoom=0,filmStart,last=0,active='cover',audio,ctx,muted=false,noticeTime=0;
const notes=fieldbook();
const road=outerJourney(sound);
let outerTrack=-1;
let track=-1,revisit=false,selection=0,encounter=-1;
let lastForward=-1,doubleRun=false,followY,focusBlend=0;
let holdSource=null;
let musicLevel=80,effectLevel=90,preview=false,away=null;
let movie=null,resumeMovie=false,controlsUntil=0;
function resize(){
  renderer.setPixelRatio(Math.min(1.7,Math.max(.65,Math.sqrt((small?850000:2200000)/(innerWidth*innerHeight)))));
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
resize();window.addEventListener('resize',resize);
function sound(name,side){audio?.play(name,side);}
function enableAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  if(!ctx){
    ctx=new Audio();audio=soundtrack(ctx);
    audio.levels(musicLevel/100,effectLevel/100);audio.mute(muted);
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
}
function previewButton(){
  const on=preview&&!muted;
  $('listen').setAttribute('aria-pressed',String(on));
  $('listen').lastElementChild.textContent=on?'暫停配樂':'播放配樂';
}
$('listen').onclick=()=>{
  enableAudio();
  if(!audio){$('loading').textContent='此瀏覽器不支援音訊播放。';return;}
  preview=muted||!preview;
  muted=false;audio.mute(false);
  if(!musicLevel){musicLevel=80;audio.levels(.8,effectLevel/100);}
  if(preview)audio.update(null);else audio.silence();
  previewButton();
};
let theme,resumeTheme=false;
function stopTheme(){
  theme?.pause();theme=null;resumeTheme=false;
}
function playTheme(){
  audio?.silence();
  theme=new Audio('./assets/today.m4a');
  theme.volume=musicLevel/100;theme.muted=muted||!musicLevel;
  theme.play().catch(()=>{});
}
book.addEventListener('close',()=>{if(!book.open)stopTheme();});
function resumeAudio(){
  if(ctx&&ctx.state!=='running'&&!document.hidden)ctx.resume().catch(()=>{});
}
window.addEventListener('pointerdown',resumeAudio);
window.addEventListener('keydown',resumeAudio);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    away=worldTime();clearKeys();
    resumeMovie=movie&&!movie.paused;
    movie?.pause();
    resumeTheme=theme&&!theme.paused;
    theme?.pause();
    if(ctx?.state==='running')ctx.suspend().catch(()=>{});
  }else{
    if(away!==null&&active==='film')filmStart+=worldTime()-away;
    away=null;resumeAudio();
    if(movie&&resumeMovie)playMovie();
    if(theme&&resumeTheme)theme.play().catch(()=>{});
  }
});
function notify(text){
  $('notice').textContent=text;noticeTime=worldTime()+2.7;
}
function clearKeys(){
  if(active==='fair')activity.cancel();
  rightHeld=false;viewGuide?.release();
  if(holdSource!==null)endHold(holdSource,true);
  keys.clear();drag.clear();stick.x=stick.y=0;
  lastForward=-1;doubleRun=false;
  $('stick').firstElementChild.style.transform='';
}
function mode(value){
  clearKeys();active=document.body.dataset.state=value;
}
function heading(text,sub){return '<small>'+sub+'</small><h2>'+text+'</h2>';}
function button(label,id){return '<button data-command="'+id+'">'+label+'</button>';}
const archive='<a href="./history.html" target="_blank" rel="noopener">查閱歷史考證 ↗</a>';
function display(html,locked=false){
  stopTheme();clearKeys();pages.innerHTML=html;$('close').hidden=locked;
  if(!book.open)book.showModal();
  book.scrollTop=0;
}
function trackStop(i){
  outerTrack=-1;track=i;book.close();
  const q=stops[i];
  notify(q.route||q.place+'　·　'+q.title);
  if(q.route)noticeTime=worldTime()+5;
}
function selectPlace(i,keyboard=false){
  const atlas=pages.querySelector('.atlas');
  const entry=atlas.querySelector('[data-command="pick'+i+'"]');
  if(i!==selection){
    const last=atlas.querySelector('[aria-pressed=true]');
    last.tabIndex=-1;last.setAttribute('aria-pressed','false');
    entry.tabIndex=0;entry.setAttribute('aria-pressed','true');
    selection=i;
    const old=atlas.querySelector('.vista');
    old.insertAdjacentHTML('afterend',notes.scenery(i));
    old.remove();
    atlas.querySelector('.prospect').innerHTML=notes.preview(i,viewGuide.near(),track,dist(p,stops[i]));
    sound('page');
  }
  if(keyboard)entry.focus({preventScroll:true});
  entry.scrollIntoView({block:'nearest'});
}
function inspect(i){
  display(notes.article(i));
  bindInspection(pages,i,notes,sound,()=>{if(track===i)track=notes.next(i);});
}
function observe(){
  const i=viewGuide.near();
  if(s.action==='jump'||s.action==='climb')return;
  if(i<0){overlay('journal');return;}
  sound('open');selection=i;notes.visit(i);
  inspect(i);
}
function chapter(view,where,title,copy,detail,actions,locked=false){
  display('<article class="journal reading chapter">'+notes.scenery(view)+'<div class="leaf">'+
    '<div class="loc">'+where+'</div><header><h2>'+title+'</h2></header>'+
    copy.split('\n').map(line=>line.startsWith('「')?'<blockquote>'+line+'</blockquote>':'<p>'+line+'</p>').join('')+
    detail+'<footer>'+actions+'</footer></div></article>',locked);
}
let scenery,storyView,storyShot,puzzleStep='',viewStart=0,canSave=true;
const journal=campaign((()=>{try{return localStorage;}catch{return null;}})());
function remember(r){
  canSave=journal.save(r);
  showContinue();
}
function showContinue(){
  const r=journal.latest;
  $('continue').hidden=!r;
  if(r)$('continue').textContent=r.done&&chapters[r.chapter+1]?'接續'+chapterName(r.chapter+1):'續玩'+chapterName(r.chapter);
}
function continueStory(){
  const r=journal.latest;
  if(!r)return;
  if(r.done&&chapters[r.chapter+1])launchChapter(r.chapter+1,r);
  else start(!r.started,false,r);
}
function launchChapter(number,previous){
  const r=newChapter(number,previous);
  remember(r);start(true,false,r);
}
function titleScreen(){
  paper(null,0,worldTime());mode('cover');scenery?.visible(false);s.river=null;s.study=false;
  audio?.silence();previewButton();showContinue();
}
function storyPanel(view,action=''){
  const r=s.river,part=chapters[r.chapter];
  if(!action){puzzleStep='';viewStart=worldTime();}
  storyView=view;
  let panel;
  if(r.chapter===2){
    const i=view;
    let wrong=false;
    if(i===1&&!action)puzzleStep='water';
    if(action==='back'){puzzleStep='back';sound('paper');}
    if(action.startsWith('turn')){puzzleStep=action.slice(4);sound('drop');}
    if(action==='open'||action==='flip'||action==='market'||action==='studio'||action.startsWith('solve')){
      const choice=action.startsWith('solve')?action.slice(5):action;
      wrong=!investigate(r,i,choice);
      if(wrong)sound('page');
      else{
        sound(i===3?'gate':i===4?choice==='flip'?'chime':choice==='market'?'loom':'return':'echo');
        if(i===3){
          remember(r);track=-1;book.close();yaw=Math.PI/2;pitch=.055;
          notify('封泥脫落。走進倉內，靠近秤盤。');return;
        }
      }
    }
    panel=riverPanel(r,i,puzzleStep,wrong);
  }else panel=part.panel(r,view,action);
  storyShot=panel.shot;
  const curtain=r.chapter===6&&r.done;
  if(!curtain&&panel.sound)sound(panel.sound);
  if(view!=='log'){track=-1;outerTrack=-1;}
  remember(r);
  if(panel.close){book.close();return;}
  const next=r.chapter+1;
  let actions=panel.actions||'';
  if(!r.done&&!r.finale&&(view==='log'||view==='arrival'))actions+=button('輿圖 · 就近落腳','map');
  if(r.done){
    actions=(chapters[next]?button('進入'+chapterName(next)+' · '+chapters[next].title,'nextChapter'):'')+actions+
      button('從本章重選','retryChapter')+button('返回封面','cover');
  }
  if(r.chapter>=4&&(view==='log'||view==='arrival')&&canVisitPool())actions+=button('走進修復室','room');
  if(openRoad(world,s)&&(view==='log'||view==='arrival'||r.done)){
    actions+=button('走出北門','north');
  }
  if(r.chapter===3&&(view===3&&r.bread>=2||view==='log'||r.done)){
    actions+='<a href="./history.html#bread" target="_blank" rel="noopener">西市考記 · 唐人吃的餅 ↗</a>';
  }
  const message=canSave?'':'<p class="trail">此瀏覽器未開啟儲存。關閉分頁後，進度將會消失。</p>';
  const vista=panel.finalImage?'<img class="vista" src="./assets/today.webp" alt="西安病房的晨光落在父子分食的早點上">':'';
  display('<article class="journal reading chapter river">'+vista+'<div class="leaf"><div class="loc">'+
    chapterName(r.chapter)+'　／　'+panel.where+'</div><header><h2>'+panel.title+'</h2></header>'+
    panel.body+message+'<footer>'+actions+button(r.done?'自由探索':'繼續行旅','resume')+'</footer></div></article>');
  if(curtain)playTheme();
  panel.paint?.(pages);
}
function routeTo(i){
  const r=s.river;
  if(!available(r,i))return;
  outerTrack=-1;track=-1;revisit=r.done;r.selected=i;remember(r);book.close();
  notify(chapters[r.chapter].points[i].hint);noticeTime=worldTime()+5;
}
function chapterList(){
  display(heading('章回','長安逆旅　／　各章最近一次進度')+
    button('第一章　空市','reset')+[...journal.saves].map(([n,r])=>
      button(chapterName(n)+'　'+chapters[n].title+(r.done?'　✓':''),'load'+n)).join('')+
    '<p>章末可重選本章的決定。進入下一章時，新的分歧會接替該章原有的進度。</p>'+button('返回','resume'));
}
function read(i){
  if(s.river&&!s.dead){sound('paper');storyPanel(i);return;}
  if(s.trial&&s.dead){
    display(heading('鏡光散盡','西市試戰')+'<p>赤影腳下出現紅圈時可以閃避。閃過後，回身反擊或照影都能解圍。</p>'+
      button('再戰一次','trial')+button('返回封面','cover'),true);return;
  }
  if(i===4){
    display(heading('時辰重置','鏡中人已攔下你')+'<p>鼓聲再度響起。你回到方才走過的那條街。</p>'+button('重返西市','revive')+button('重新開始','reset'),true);return;
  }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){showClue(i);return;}
  sound(encounters[i].sound);beginFilm(i);
}
function showClue(i){
  const q=clues[i],gate=i===3;
  track=-1;
  const next=gate?'':clues[s.selected].title;
  const hint=gate?'':s.found.size===3?'三道回聲已齊。往北門去，看看鏡子裡還剩下什麼。':
    '赤影靠近時，視角會退到身後。閃開紅光後，可以回身反擊，也能用銅鏡聽見他的記憶。想避戰就跑上屋簷。';
  chapter(q.view,'第一章　空市　／　'+q.area,q.title,q.text,
    (gate?'':'<p class="trail">回聲 '+s.found.size+' / 3　·　'+hint+'</p>')+
    '<details><summary>'+(i===0?'比對筆跡與釋文':'史實與虛構')+'</summary><p class="boundary">'+q.record+'</p></details>',
    gate?button('收起銅鏡，留在長安','stay')+button('再照一次，回到現代','return'):
      button('繼續尋訪 · '+next,'resume')+button('打開輿圖','map'),gate);
  if(i===0){
    const detail=pages.querySelector('details');
    detail.querySelector('summary').insertAdjacentHTML('afterend','<figure class="handwriting"><figcaption><b>由右至左</b>　天寶元年七月｜西市絹行｜大練壹疋｜小練貳疋｜生絹壹疋｜沈硯　取鏡</figcaption></figure>');
    const sheet=pages.querySelector('.handwriting');
    world.ledger.setAttribute('aria-label','絹行帳卷原貌，硯字下有一點墨');
    const record=document.createElement('canvas');
    record.width=887;record.height=169;
    record.setAttribute('aria-label','現代修復室的紀錄欄，沈硯簽名下也有同一點墨');
    record.getContext('2d').drawImage(studio.record,67,740,887,169,0,0,887,169);
    sheet.prepend(world.ledger,record);
  }
  const evidence=pages.querySelector('details');
  const section=['script','street','tiles','tiles'][i];
  evidence.insertAdjacentHTML('beforeend',archive);
  evidence.querySelector('a').hash=section;
  evidence.ontoggle=()=>{if(evidence.open)evidence.scrollIntoView({block:'start'});};
}
function slider(id,label,value){
  return '<label>'+label+'<input id="'+id+'" type="range" min="0" max="100" value="'+value+'"><output>'+value+'%</output></label>';
}
pages.oninput=e=>{
  const input=e.target;
  if(input.id!=='musicLevel'&&input.id!=='effectLevel')return;
  if(input.id==='musicLevel')musicLevel=input.valueAsNumber;
  else effectLevel=input.valueAsNumber;
  input.nextElementSibling.textContent=input.value+'%';
  enableAudio();
  audio?.levels(musicLevel/100,effectLevel/100);
  if(active==='cover'&&input.id==='musicLevel'){preview=true;previewButton();}
};
pages.onchange=e=>{if(e.target.id==='effectLevel')sound('open');};
let activity;
function canVisitPool(){
  return active==='play'&&!s.battle.active&&!s.trial&&!s.dead&&!s.holding&&!s.window&&!s.threat&&!s.danger&&
    !(s.lead&&dist(s.lead.p,p)<9)&&s.action!=='climb'&&s.action!=='jump';
}
let room,street;
function visitRoom(){
  if(!canVisitPool())return;
  room??=roomView(T,mats,draw,sound,leaveRoom);
  if(book.open)book.close();
  street={yaw,pitch,place:p.z< -54?'北門外':'西市'};
  $('roomPlay').querySelector('.leave').firstChild.textContent='回到'+street.place+' ';
  mode('room');audio?.silence();
  ({yaw,pitch}=room.reset());
  canvas.setAttribute('aria-label','西安修復室，靠近工作桌後查看物品');
  sound('hushPaper');
}
function leaveRoom(){
  mode('play');audio?.silence();
  ({yaw,pitch}=street);
  canvas.setAttribute('aria-label','長安西市，可拖曳旋轉鏡頭');
  sound('hushBell');notify('回到'+street.place+'　·　行旅繼續');
}
function visitPool(){
  if(!canVisitPool())return;
  if(book.open)book.close();
  const previous=s.echoes.filter(e=>e.actor.root.visible);
  for(const e of previous)e.actor.root.visible=false;
  s.hero.root.visible=false;
  paper(null,0,worldTime());scenery.visible(false);
  mode('fair');
  activity??=fair(scene,mats,sound,finishPool);
  pausedEchoes=previous;
  activity.reset();
}
let pausedEchoes=[];
function finishPool(prize){
  if(prize){s.hp=s.qi=100;return;}
  for(const e of pausedEchoes)e.actor.root.visible=true;
  pausedEchoes=[];
  if(s.river)scenery.visible(true);
  else if(s.study)scenery.tour(true);
  scenery.roadside(road.seen,road.snapshot().delivered);
  mode('play');
  noticeTime=0;
}
function overlay(section){
  if(s.trial&&active==='play')section='guide';
  sound('open');
  if(section==='journal'||(s.study&&section==='log')){
    if(!book.open)selection=track>=0?track:viewGuide.near()>=0?viewGuide.near():Math.max(0,notes.next());
    display(notes.ledger(s.study,track,archive,selection,viewGuide.near(),dist(p,stops[selection])));
    selectPlace(selection,true);return;
  }
  if(section==='guide'){
    display(heading('行旅指南','長安逆旅　／　'+chapterName(s.river?.chapter||1))+
      '<div class="mix">'+slider('musicLevel','音樂',musicLevel)+slider('effectLevel','音效',effectLevel)+
      button(muted?'開啟聲音':'關閉聲音','mute')+'</div>'+
      (s.trial&&active==='play'?button('重試街戰','trial'):s.river?'<p>跟隨金色標記，抵達後按 E 或點選調查。輿圖可改換路線，行記可重讀線索。每次查驗後，進度會儲存在此瀏覽器。</p>':
        '<p>你是文物修復師沈硯。尋訪絹行、井欄和屋脊，三處不分先後。靠近金色標記按 E，調查後才會驚動赤衣人。</p>')+
      '<p><b>街戰</b>　赤影近身時鏡頭自動退到身後，遠離或登高就回到第一人稱。金紋圈住目前的對手，按 Tab 或點「換人」切換。紙影是分身，身帶金符的赤影多一層鏡印。</p>'+
      '<p><b>反擊與照影</b>　對手腳下泛紅時按 K 或點「閃」。閃過後按 J 回身破影，或按 R 照出記憶。連段和閃避都能積攢鏡光，收尾特寫可以略過。</p>'+
      '<p><b>細看</b>　按住右鍵、V 或畫面上的「細看」，轉向物件看清紋理。東大街北段陶鋪有碗聲，靠近按 B 或點提示回應。</p>'+
      (canVisitPool()?button('長安四境','trips')+button('走進修復室','room'):'')+
      (openRoad(world,s)?button('北門外落腳','north'):'')+
      (canVisitPool()?button('入鏡遊玩 · 小海池擲瓦','fair'):'')+
      '<p><b>擲瓦贏餅</b>　到餅鋪旁按 B，或在遊玩時由這裡入鏡。按住亮幡或空白鍵，金圈合攏時放開。三幡皆中，回滿體力與鏡光。</p>'+
      '<p><b>西市輿圖</b>　按 M 或點「輿圖」查看方向與線索。點地名可以追蹤，選「就近落腳」直接走到附近。牆頭與屋脊需要自行攀上去。赤衣人逼近時，先離開追逐。</p>'+
      '<p><b>西市見聞</b>　到達地點按 F 考察，按 H 開啟見聞，用上下鍵選地點，按 Enter 考察或追蹤。從封面進入「西市導覽」可以避開追兵。瀏覽器允許時，見聞進度會存在這部裝置。</p>'+
      '<p><b>第一人稱探索</b>　WASD 移動、按住 Shift 或連按兩次 W 並按住即可奔跑，拖曳畫面或用方向鍵環顧四周，滾輪調整視野。空白鍵起跳，助跑可跳得更遠。靠近院牆或店簷，朝向它按空白鍵攀上去。</p>'+
      '<p><b>月魄刃</b>　按 J 或輕點畫面拔刃，連按可接折月三式。停止出招後會自動收回。K 閃避，鏡光滿時按 R 發動破曉。</p>'+
      '<p><b>金烏弓</b>　按 Q 或點「金烏弓」切換。按住 J 或滑鼠左鍵拉弓，放開射箭。圓環蓄滿後命中可額外回復鏡光。輕點可速射。按 Q 切回月魄刃。</p>'+
      '<p><b>觸控</b>　左側搖桿輕推走路、推到底奔跑，右側滑動鏡頭。點「弓」後按住「拉弓」，拖曳可轉向，放開射箭。點「刃」切回近戰。西市導覽不會出現追兵，可從見聞錄開始劇情探索。</p>'+
      button(active==='play'?'繼續行旅':'返回','resume')+
      (active==='play'&&s.trial?button('返回封面','cover'):active==='play'?button(s.river?'回到落腳處':'回到街口','rescue')+button(s.river?'重看本章片頭':'重看序章','restart')+
        button('返回封面','cover'):'')+(journal.latest?button('選擇章回','chapterList'):'')+archive);
  }
  if(section==='map')showMap(pages,display,{world,s,yaw,track,notes,clues,outerTrack,outerSeen:road.seen},travel);
  if(section==='log'){
    if(s.river){storyPanel('log');return;}
    display(heading('沈硯行記','初秋　未時　／　'+s.found.size+' 道回聲')+
      '<p>翻開銅鏡前，手機裡還停著爸給我的七秒語音。我得弄清楚，這到底是第幾次來長安。</p>'+
      clues.slice(0,3).map((q,i)=>'<h3>'+q.title+'</h3><p>'+(s.found.has(i)?q.text:q.area+'　·　尚待尋訪')+'</p>').join('')+
      viewGuide.journal()+(bestToss()?'<h3>小海池　·　最佳 '+bestToss()+' 擲</h3><p>孩子贏了餅。那個收瓦片的人，贏下了整塊地。</p><a href="./history.html#pool" target="_blank" rel="noopener">重讀小海池逸聞 ↗</a>':'')+(s.ended?'<h3>北門　·　'+(s.ending==='stay'?'留唐':'歸途')+'</h3><p>'+s.ended+'</p>'+button('進入第二章 · 水上來書','river')+button('西市見聞','journal'):button('追蹤線索','map'))+archive);
  }
}
function goNorth(){
  if(openRoad(world,s))travel(0,outerStops[0],{x:0,y:.03,z:-59,yaw:0},'outer');
}
function travel(i,q,point,guide){
  outerTrack=-1;road.clear();
  if(guide==='outer'){
    if(!openRoad(world,s))return;
    if(point){game.relocate(point);resetCamera();yaw=point.yaw;}
    track=-1;outerTrack=i;
    book.close();sound('page');notify(q.hint);noticeTime=worldTime()+4;
    return;
  }
  if(guide)track=i;
  else if(s.river){revisit=s.river.done;s.river.selected=i;remember(s.river);}
  else if(!s.found.has(i)&&!s.ended)s.selected=i;
  game.relocate(point);
  resetCamera();yaw=point.yaw;
  book.close();sound('page');
  const clue=q.y?'按空白或「攀」，翻上去再往標記走':guide||(!s.river&&(s.found.has(i)||s.ended))?
    '按 F 或點「考察」':'按 E 或點「'+q.title+'」';
  notify(q.title+'　·　'+clue);noticeTime=worldTime()+4.5;
}
function pin(i){
  if(s.river){routeTo(i);return;}
  if(i===3&&s.found.size<3){notify('先找齊三道回聲');}
  else if(!s.found.has(i)&&!s.ended)s.selected=i;
  else notify('已收錄於行記');
  book.close();
}
book.addEventListener('keydown',e=>{
  if(!book.open)return;
  if(e.code==='KeyM'&&pages.querySelector('.wayfinder')&&!e.metaKey&&!e.ctrlKey){e.preventDefault();book.close();return;}
  if(!pages.querySelector('.atlas')||e.altKey||e.metaKey||e.ctrlKey)return;
  const move={ArrowUp:-1,KeyW:-1,ArrowDown:1,KeyS:1,PageDown:5,PageUp:-5};
  if(e.code in move){
    e.preventDefault();
    selectPlace(clamp(selection+move[e.code],0,stops.length-1),true);
  }else if(e.code==='Enter'&&e.target.closest('.register')){
    e.preventDefault();
    if(!e.repeat)pages.querySelector('.affirm').click();
  }else if(e.code==='KeyH'){e.preventDefault();book.close();}
});
book.oncancel=e=>{if($('close').hidden)e.preventDefault();};
$('close').onclick=()=>book.close();
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>overlay(b.dataset.open));
pages.onclick=e=>{
  const id=e.target.closest('button')?.dataset.command;
  if(!id)return;
  if(id==='trial'){book.close();trial();return;}
  if(id==='cover'){book.close();titleScreen();return;}
  if(id==='fair'){visitPool();return;}
  if(id==='north'){goNorth();return;}
  if(id==='room'){visitRoom();return;}
  if(id==='trips'){trips.album();return;}
  if(id==='chapterList'){chapterList();return;}
  if(id.startsWith('load')){
    const r=journal.saves.get(Number(id.slice(4)));
    book.close();start(!r.started,false,r);return;
  }
  if(id==='river'){book.close();continueStory();return;}
  if(id==='nextChapter'||id==='retryChapter'){
    const n=s.river.chapter+(id==='nextChapter'?1:0);
    const previous=id==='retryChapter'&&n>=4?journal.saves.get(n-1):null;
    book.close();launchChapter(n,previous?.done?previous:s.river);return;
  }
  if(id==='river-log'){storyPanel('log');return;}
  if(id.startsWith('river-pin')){routeTo(Number(id.slice(9)));return;}
  if(id.startsWith('river-')||id.startsWith('story-')){storyPanel(storyView,id.slice(6));return;}
  if(id==='journal'){overlay('journal');return;}
  if(id.startsWith('pick')){selectPlace(Number(id.slice(4)));return;}
  if(id==='story'){book.close();start(true);return;}
  if(id==='unpin'){
    track=-1;book.close();notify(s.ended?'自由探索':'回到劇情線索');return;
  }
  if(id.startsWith('track')){trackStop(Number(id.slice(5)));return;}
  if(id.startsWith('note')){
    const i=Number(id.slice(4));
    if(!notes.seen.has(stops[i].id)&&viewGuide.near()===i)notes.visit(i);
    sound('open');inspect(i);return;
  }
  if(id.startsWith('pin')){pin(Number(id.at(-1)));return;}
  if(id==='map'){overlay('map');return;}
  if(id==='mute'){
    muted=!muted;enableAudio();audio?.mute(muted);
    if(!muted)sound('open');
    e.target.textContent=muted?'開啟聲音':'關閉聲音';previewButton();return;
  }
  if(id==='stay'||id==='return'){
    game.finish();s.ending=id;sound(id==='stay'?'loom':'return');
    const stay=id==='stay';
    s.ended=stay?'你把銅鏡翻扣。語音回到七秒。無人的絹行裡，織機響了。半張貨單從機下滑出來。\n「我家阿滿若來，勞你替他把餅分開。他嫌燙，又不肯等。　綾」\n一匹藍絹正沿著路溝逆水而上。絹端縫著你在修復室用的白籤。交件日期是明天。':
      '你回到修復臺前。手機裡，爸的七秒語音只剩沙沙聲。你記得昨晚去過醫院，卻想不起他最後說了什麼。\n「沈硯，明日取鏡。」\n鏡背的墨跡還沒乾。一根藍線從鏡中探出，勾住你的交件籤。你伸出手，讓它在指上繞了第二圈。';
    remember(newChapter(2,{origin:id}));
    chapter(stay?'yard':'well','第一章　終　／　'+(stay?'留唐':'歸途'),stay?'織機響了':'明日取鏡',s.ended,
      '<p class="trail">第一章完　·　'+(canSave?'已記下你的選擇':'本頁暫存進度')+'</p>',button('進入第二章 · 水上來書','river')+
        button('回到空市自由探索','resume')+button('重玩本章','reset'));return;
  }
  book.close();
  if(id==='revive'&&s.trial){trial();return;}
  if(id==='revive'||id==='rescue'){outerTrack=-1;road.clear();game.recover();resetCamera();notify(s.river?'已回到落腳處':'已回到街口');}
  if(id==='restart')start(true,false,s.river);
  if(id==='reset')start(true);
};
function trial(){
  start(false);
  game.trial();yaw=pitch=0;followY=p.y;
  noticeTime=0;
}
function resetCamera(){
  rig.reset();
  yaw=s.river?chapters[s.river.chapter].spawn(s.river).yaw:entryYaw(camera.aspect);pitch=.065;zoom=focusBlend=0;followY=p.y;
}
function start(withMovie,study=false,r=null){
  outerTrack=-1;road.clear();
  paper(null,0,worldTime());rig.reset();
  enableAudio();preview=false;audio?.silence();
  scenery??=riverScene(scene,world,mats);
  scenery.visible(false);
  if(study)scenery.tour(true);
  if(r){
    scenery.visible(true);scenery.update(worldTime(),r);
  }
  scenery.roadside(road.seen,road.snapshot().delivered);
  s.hero.firstPerson(false);s.hero.root.visible=!r;game.reset(r);s.study=study;revisit=false;track=study?Math.max(0,notes.next()):-1;
  $('time').textContent=r?chapterName(r.chapter)+'　'+chapters[r.chapter].title:'天寶元年　未時';
  if(withMovie){beginFilm(-1);openMovie();}
  else enter();
}
function revealControls(){
  controlsUntil=worldTime()+3;
  $('filmControls').classList.remove('faded');
}
$('film').onpointermove=$('film').onpointerdown=revealControls;
// The movie has its own score and captions. Only request it on story entry.
function openMovie(){
  const video=movie=document.createElement('video');
  video.playsInline=true;
  video.setAttribute('aria-label',s.river?chapters[s.river.chapter].title:'長安逆旅　序章');
  video.muted=muted;
  video.volume=(musicLevel+effectLevel)/200;
  video.onerror=()=>fallback(video);
  video.ontimeupdate=()=>{
    filmStart=worldTime();
    if(!video.paused&&filmStart>controlsUntil)$('filmControls').classList.add('faded');
  };
  video.onwaiting=()=>{revealControls();$('buffering').hidden=false;};
  video.onplaying=()=>{revealControls();$('buffering').hidden=true;};
  video.onpause=()=>{revealControls();$('filmPause').textContent='繼續';};
  $('film').prepend(video);
  $('filmPause').hidden=$('filmSound').hidden=$('buffering').hidden=false;
  $('filmSound').textContent=muted?'開啟聲音':'靜音';
  audio?.mute(true);
  video.src=opening(s.river);
  playMovie();
}
function playMovie(){
  const video=movie;
  $('filmPause').textContent='暫停';
  video.play().catch(error=>{
    if(error.name!=='AbortError')fallback(video);
  });
}
function closeMovie(){
  const video=movie;
  movie=null;revealControls();
  video.onpause=video.onwaiting=video.onplaying=video.ontimeupdate=video.onerror=null;
  video.pause();video.removeAttribute('src');video.load();video.remove();
  $('filmPause').hidden=$('filmSound').hidden=$('buffering').hidden=true;
  audio?.mute(muted);
}
function fallback(video){
  if(video!==movie)return;
  closeMovie();
  if(!s.river)audio?.intro();
  filmStart=away??worldTime();
}
$('filmPause').onclick=()=>{
  if(movie.paused)playMovie();else movie.pause();
};
$('filmSound').onclick=()=>{
  muted=movie.muted=!muted;
  $('filmSound').textContent=muted?'開啟聲音':'靜音';
};
function beginFilm(i){
  mode('film');encounter=i;
  $('location').textContent=$('caption').textContent='';
  delete $('location').dataset.place;
  $('skip').textContent=i>=0?'略過特寫　›':s.river?'略過片頭　›':'略過序章　›';
  filmStart=worldTime();
}
function endFilm(){
  if(movie){
    closeMovie();
    $('shade').animate({backgroundColor:['#000','transparent']},580);
  }
  if(encounter<0){enter();return;}
  const i=encounter;encounter=-1;
  mode('play');showClue(i);
}
function enter(){
  mode('play');audio?.stopIntro();camera.clearViewOffset();
  resetCamera();s.hero.firstPerson(true);s.hero.root.visible=false;
  if(s.river){
    const arrival=!s.river.started;s.river.started=true;
    storyPanel(arrival?'arrival':'log');return;
  }
  if(s.study){notify(small?'導覽無追兵　·　點見聞可切換劇情':'導覽無追兵　·　按 H 開啟見聞可切換劇情');return;}
  notify(small?'靠近金色標記調查，赤衣人就會出現':'靠近金色標記按 E 調查，赤衣人就會出現');
}
function vector(){
  const strength=Math.hypot(stick.x,stick.y);
  const pace=stickPace(strength);
  const ratio=strength?pace/((strength>.65?5.4:2.1)*strength):0;
  let a=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stick.x*ratio;
  let b=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))-stick.y*ratio;
  const f=Math.max(1,Math.hypot(a,b));
  return [(a*Math.cos(yaw)+b*Math.sin(yaw))/f,(a*Math.sin(yaw)-b*Math.cos(yaw))/f];
}
function endHold(source,cancel=false){
  if(source!==holdSource)return;
  game.releaseCharge(cancel);holdSource=null;
}
function command(code,source=null){
  if(book.open)return;
  if(active==='film'){if(code==='Escape'||code==='Space'||code==='Enter'||code==='KeyE')endFilm();return;}
  if(active==='room'){room.command(code);return;}
  if(active==='city'){trips.command(code);return;}
  if(active!=='play'){if(code==='Enter'&&!$('start').disabled)start(true);return;}
  if(s.battle.finish){
    game.command(code==='KeyE'||code==='Enter'?'Space':code,yaw);return;
  }
  if((code==='KeyE'||code==='KeyF')&&openRoad(world,s)){
    const i=roadside(p);
    if(i>=0){
      track=-1;noticeTime=0;
      outerTrack=road.touch(i,t=>scenery.roadside(road.seen,road.snapshot().delivered,t));return;
    }
  }
  const guidedAction=viewGuide.action(code);
  if(guidedAction){if(guidedAction==='observe')observe();return;}
  if(code==='KeyH'){overlay('journal');return;}
  if(code==='KeyF'||(s.study&&code==='KeyE')){if(!s.dead)observe();return;}
  if(code==='KeyM'||code==='KeyN'||code==='Escape'){overlay(code==='KeyM'?'map':code==='KeyN'?'log':'guide');return;}
  if(s.study&&(code==='KeyJ'||code==='KeyQ')){
    notify('導覽無追兵　·　從「見聞」開始劇情探索');return;
  }
  if(code==='KeyQ'&&holdSource!==null)endHold(holdSource,true);
  if(code==='KeyJ'&&holdSource!==null)return;
  if(game.command(code,yaw,...vector(),source!==null)&&s.holding)holdSource=source;
}
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||book.open||e.metaKey||e.ctrlKey||e.altKey)return;
  if(active==='fair'){
    if(['Escape','Digit1','Digit2','Digit3','Space'].includes(e.code)){
      e.preventDefault();if(!e.repeat)activity.key(e.code,true);
    }
    return;
  }
  if(active==='film'){
    if((e.code==='Space'||e.code==='Enter')&&e.target.closest?.('#filmControls button'))return;
  }else if((active==='cover'||e.code==='Enter')&&e.target.closest?.('button,a'))return;
  if(e.code==='Escape'||e.code==='Space'||e.code==='Enter'||e.code.startsWith('Arrow')||
     (e.code==='Tab'&&s.battle.active))e.preventDefault();
  if(e.repeat)return;
  if(active==='play'&&e.code==='KeyW'){
    const now=worldTime();
    doubleRun=now-lastForward<.31;
    lastForward=now;
  }
  keys.add(e.code);command(e.code,e.code==='KeyJ'?'key':null);
});
window.addEventListener('keyup',e=>{
  if(active==='fair'){activity.key(e.code,false);return;}
  if(e.code==='KeyJ')endHold('key');
  keys.delete(e.code);if(e.code==='KeyW')doubleRun=false;
});
window.addEventListener('blur',clearKeys);
document.querySelectorAll('[data-key]').forEach(b=>{
  if(b.dataset.key!=='KeyJ'){b.onclick=()=>command(b.dataset.key);return;}
  b.onpointerdown=e=>{
    if(e.button!==0)return;
    b.setPointerCapture(e.pointerId);
    command('KeyJ',e.pointerId);
    if(holdSource===e.pointerId)drag.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0});
  };
  b.onpointermove=panView;
  b.onpointerup=e=>{endHold(e.pointerId);drag.delete(e.pointerId);};
  b.onlostpointercapture=b.onpointercancel=cancelPointer;
  b.oncontextmenu=e=>e.preventDefault();
  b.onclick=e=>{if(!e.detail)command('KeyJ');};
});
const joy=$('stick');
function pointer(e){
  const r=joy.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const f=Math.max(34,Math.hypot(x,y));
  stick.x=x/f;stick.y=y/f;
  joy.firstElementChild.style.transform='translate('+stick.x*33+'px,'+stick.y*33+'px)';
}
joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);pointer(e);};
joy.onpointermove=e=>{if(joy.hasPointerCapture(e.pointerId))pointer(e);};
joy.onlostpointercapture=()=>{stick.x=stick.y=0;joy.firstElementChild.style.transform='';};
function panView(e){
  const a=drag.get(e.pointerId);if(!a)return;
  const x=e.clientX-a.x,y=e.clientY-a.y;a.moved+=Math.abs(x)+Math.abs(y);
  if(active==='room'&&room.looking()||active==='city'&&!trips.canMove())return;
  const scale=active==='play'?viewGuide.sensitivity():1;
  yaw+=x*.005*scale;pitch=clamp(pitch+y*.004*scale,-1.25,1.34);a.x=e.clientX;a.y=e.clientY;
}
function cancelPointer(e){
  if(drag.get(e.pointerId)?.lens)rightHeld=false;
  endHold(e.pointerId,true);drag.delete(e.pointerId);
}
canvas.onpointerdown=e=>{
  if(book.open)return;
  if(active==='room'||active==='city'){
    if(e.button===0){canvas.setPointerCapture(e.pointerId);drag.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0,tap:true});}
    return;
  }
  if(active!=='play')return;
  if(s.battle.finish){command('Space');return;}
  canvas.setPointerCapture(e.pointerId);
  if(e.button===2)rightHeld=true;
  const charge=e.button===0&&e.pointerType==='mouse'&&s.mode==='bow';
  // Let an immediate drag rotate the view without starting a cast.
  drag.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0,lens:e.button===2,tap:e.button===0,
    chargeAt:charge?worldTime()+.11:0});
};
canvas.onpointermove=panView;
canvas.onpointerup=e=>{
  const a=drag.get(e.pointerId);
  endHold(e.pointerId);
  if(a?.lens)rightHeld=false;
  if(a?.tap&&a.moved<7&&(active==='city'||active==='room'||!s.study))command('KeyJ');
  drag.delete(e.pointerId);
};
canvas.onlostpointercapture=canvas.onpointercancel=cancelPointer;
canvas.onwheel=e=>{if(active==='play'&&!book.open)zoom=clamp(zoom-e.deltaY*.032,0,18);};
canvas.oncontextmenu=e=>e.preventDefault();

function screen(node,x,y,z){
  tmp.set(x,y,z).project(camera);
  node.hidden=!(Math.abs(tmp.z)<=1&&Math.abs(tmp.x)<=1&&Math.abs(tmp.y)<=1);
  if(node.hidden)return;
  node.style.left=(tmp.x*.5+.5)*100+'%';node.style.top=(.5-tmp.y*.5)*100+'%';
}
function hud(){
  const outside=p.z<-54,near=outside?roadside(p):-1;
  const station=s.trial?-1:viewGuide.near(),guided=s.study||track>=0;
  viewGuide.update(yaw,command,station);
  const r=s.river,points=r?chapters[r.chapter].points:clues;
  const selected=r?r.selected:s.selected;
  const q=outerTrack>=0?outerStops[outerTrack]:track>=0?stops[track]:points[selected], d=dist(p,q), angle=Math.atan2(q.x-p.x,p.z-q.z)-yaw;
  $('hud').classList.toggle('study',s.study);
  $('hud').classList.toggle('tracking',guided);
  if(revisit&&s.near===selected)revisit=false;
  $('target').hidden=outerTrack<0&&track<0&&(s.study||!!s.ended||r?.done&&!revisit);
  const arrived=outerTrack>=0?outerTrack===near:guided?track===station&&station>=0:s.near===selected;
  $('bearing').textContent=arrived?'◇':'↑';$('bearing').style.transform='rotate('+(arrived?0:angle)+'rad)';
  $('objective').textContent=q.title+(q.y>p.y+1.1?' ↑':q.y<p.y-1.1?' ↓':'');
  $('metres').textContent=arrived?'已抵達':Math.ceil(d)+' m';
  $('hud').classList.toggle('running',s.running);
  $('place').firstElementChild.textContent=outside?'長安':'西市';
  $('area').textContent=outside?(p.x>8?p.z<-92?'井巷':'東坊門':p.x< -8?'西坊門':p.z< -97?'塔下':'北門外'):r?.chapter===2&&p.x>35&&p.x<49&&Math.abs(p.z)<6.5?'無影倉':p.y>1.8?(p.y<2.6?'院牆':'屋脊'):Math.abs(p.x)<9?(Math.abs(p.z)<9?'十字街':'東大街'):Math.abs(p.z)<9?'北大街':'後坊曲巷';
  $('hp').firstElementChild.style.width=s.hp+'%';$('qi').firstElementChild.style.width=s.qi+'%';
  $('mode').textContent=s.study?'西市導覽':s.mode==='bow'?'金烏弓':'月魄刃';
  const bow=s.mode==='bow',ready=s.charge>=1;
  $('hud').classList.toggle('focus',s.holding);
  $('hud').classList.toggle('performing',s.combo>0||s.action==='draw'||s.action==='cast');
  $('hud').classList.toggle('ready',ready);
  $('swap').firstElementChild.textContent=bow?'月魄刃':'金烏弓';
  $('invoke').firstElementChild.textContent=bow?s.holding?'放開射箭':'按住拉弓':'連斬';
  $('swapTouch').textContent=bow?'刃':'弓';
  $('swapTouch').setAttribute('aria-label',bow?'切換月魄刃':'切換金烏弓');
  $('go').firstElementChild.textContent=bow?s.holding?'射箭':'拉弓':'斬';
  $('go').lastElementChild.textContent=bow?s.holding?'放開':'按住':'';
  $('focusCue').hidden=!s.holding;
  $('focusCue').textContent=ready?'蓄滿　·　放開射箭':'蓄力中　·　放開射箭';
  $('glow').style.strokeDashoffset=100*(1-s.charge);
  $('counter').textContent=outside?'門外聞聲　'+road.seen.size+' / '+outerStops.length:s.study?'踏查　'+notes.seen.size+' / '+stops.length:r?r.chapter===2?'查驗　'+r.found.length+' / 3':chapters[r.chapter].title:'回聲　'+s.found.size+' / 3';
  $('notice').style.opacity=worldTime()<noticeTime?1:0;
  $('hud').style.setProperty('--danger',s.danger);
  const prompt=$('interact');
  prompt.hidden=near<0&&s.near<0&&!s.climb;
  prompt.dataset.key=near>=0||s.near>=0?'KeyE':'Space';
  const hint=near>=0?'<kbd>E</kbd> '+road.label(near):s.near>=0?'<kbd>E</kbd> '+points[s.near].title:'<kbd>空白</kbd> '+(s.climb?.wall?'翻上院牆':'攀上屋簷');
  if(prompt.innerHTML!==hint)prompt.innerHTML=hint;
  const note=$('observe');
  note.hidden=station<0||s.dead||s.action==='climb'||s.action==='jump';
  if(!note.hidden){
    const label='<kbd>F</kbd> 考察 · '+stops[station].title;
    if(note.innerHTML!==label)note.innerHTML=label;
  }
  if(!$('target').hidden&&!arrived){
    if(guided||r)screen($('marker'),q.x,q.y+1.6,q.z);
    else{
      const [x,y,z]=encounters[s.selected].anchor;
      screen($('marker'),x,Math.max(q.y+1.05,y+.22),z);
    }
  }
  else $('marker').hidden=true;
  const ret=$('reticle');
  if(s.target)screen(ret,s.target.p.x,1.2,s.target.p.z);
  if(!s.target||ret.hidden){ret.hidden=s.mode!=='bow';ret.style.left='50%';ret.style.top='50%';}
  for(const e of s.echoes){
    if(!e.alive||dist(e.p,p)>25||!pathClear(world,camera.position,tmp.copy(e.p).setY(1.62))){e.bar.hidden=true;continue;}
    screen(e.bar,e.p.x,2.06,e.p.z);
    e.bar.classList.toggle('calling',s.threat===e);
    e.bar.classList.toggle('chosen',e===s.battle.target);
    e.bar.dataset.role=e.ward?'護印 ◆':e.role;
    e.bar.firstElementChild.style.width=e.hp/e.max*100+'%';
  }
}
function turn(dt){
  yaw+=dt*2.3*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')));
  pitch=clamp(pitch+dt*1.5*(Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'))),-1.25,1.34);
}
function cameraRig(dt){
  if(camera.view?.enabled)camera.clearViewOffset();
  turn(dt);
  // Follow the traveller's feet, never the animated neck or the direction of a dodge.
  followY=clamp(followY+(p.y-followY)*(1-Math.exp(-dt*18)),p.y-.11,p.y+.11);
  const ceiling=s.action==='jump'&&p.y<1?eyeCeiling(world,p):Infinity;
  camera.position.set(p.x,Math.min(ceiling,followY+1.59),p.z);
  camera.rotation.set(-pitch,-yaw,0,'YXZ');
  const focus=s.holding?T.MathUtils.smoothstep(s.charge,.07,.45):0;
  focusBlend+=(focus-focusBlend)*(1-Math.exp(-dt*8));
  const close=viewGuide.step(dt,yaw,rightHeld||keys.has('KeyV'));
  camera.fov=(eyeFov(camera.aspect)-zoom-9*focusBlend)*(1-.46*close);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  ({yaw,pitch}=rig.update(camera,s,dt,yaw,pitch,worldTime()));
  const outside=rig.blend>.24;
  s.hero.firstPerson(!outside);
  s.hero.root.visible=outside||s.action==='climb'||s.drawn||s.mode==='bow'||s.action==='draw'||s.action==='burst';
}

await Promise.all([document.fonts.load('72px MarketBrush'),document.fonts.load('72px JourneyInk','長安四境'),document.fonts.load('72px Clerk','長餅穀'),
  document.fonts.load('96px Restorer','沈硯')]);
const mats=await surfaces().catch(err=>{$('loading').textContent='材質載入失敗，請重新整理。';throw err;});
const world=district(scene,mats);
let home;
const trips=journeys({mats,small,sound,display,draw,
  enter(){
    home={active,yaw,pitch};
    mode('city');enableAudio();preview=false;previewButton();audio?.silence();
  },
  leave(){
    mode(home.active);yaw=home.yaw;pitch=home.pitch;audio?.silence();
    canvas.setAttribute('aria-label','長安西市，可拖曳旋轉鏡頭');
  },
  turnTo(a,b){yaw=a;pitch=b;}
});
const lighting=createEnvironment(scene,renderer,mats,world.trees,small);
function light(player,time){world.wind.value=time;lighting(player,time,s);}
const game=adventure(scene,mats,world,sound,notify,read);
const rig=fightCamera(world),paper=paperEcho(scene);
const s=game.state,p=s.p,studio=createStudio(T,mats);
viewGuide=sightline({hud:$('hud'),book,pages,display,sound,state:s,visitPool,canVisitPool});
const renderFilm=await prologue({studio,camera,scene,draw,light,hero:s.hero});
// A short camera move through the actual chapter if the movie is unavailable.
function chapterOpening(t){
  const r=s.river,n=r.chapter;
  const returned=n===2&&r.origin==='return';
  const first=returned||(n===3&&r.ending==='studio')||n===4;
  const cut=3.8,length=8.2;
  const k=t<cut?t/cut:(t-cut)/(length-cut);
  const fade=1-T.MathUtils.smoothstep(k,0,.19)*T.MathUtils.smoothstep(1-k,0,.18);
  if(t<cut&&first){
    const lens=studio.camera;
    lens.aspect=camera.aspect;studio.frame(9.1+2.8*k);lens.updateProjectionMatrix();
    draw(studio.scene,lens,t,lens.userData.focus,8,fade);
  }else{
    const q=chapters[n].points[r.selected];
    const [x,y,z]=t<cut?[p.x,p.y,p.z]:[q.x,q.y,q.z];
    const a=t<cut?chapters[n].spawn(r).yaw:k*.46-.7;
    const d=t<cut?3-k:10-4*k;
    camera.position.set(x-d*Math.sin(a),y+(t<cut?2.2+k:10-4*k),z+d*Math.cos(a));
    camera.lookAt(x,y+1,z);camera.fov=camera.aspect<1?66:48;camera.updateProjectionMatrix();
    light(p,t);draw(scene,camera,t,d,3,fade);
  }
  const lines=['','',returned?'那根線，從鏡背一直通到井底。':'織機響了。有人把半張貨單塞到了機下。',
    '爐邊兩個油印，一大一小。','雙鸞銜著的帶子，本來就沒有相連。','一匹紅布，牽住六個人。','還差最後一聲。'];
  return {place:t>cut+.3?chapterName(n)+'　'+chapters[n].title:'',date:'',caption:t>.55&&t<cut-.2?lines[n]:''};
}

// Keep the scale, windows and water in motion while the player examines them.
const evidenceShots=[
  [-2.72,1.65,-18.54,-4.25,1.27,-19.39,42],
  [23.51,7.14,-13.96,26.02,6.56,-13.8,45],
  [12.2,1.33,6,12.72,.45,7.35,43],
  [30,1.6,0,35,1.85,0,48],
  [41,1.75,0,44,1.43,0,48]
];
const breadShots=[
  [-6.41,1.64,14.1,-8.27,1.5,14.5,47],
  [6.41,1.64,14.1,8.27,1.5,14.5,47],
  [21,1.93,-27.8,21,.72,-29,47],
  [6.94,1.98,24.56,8.245,1,24.52,41],
  [-6.47,1.477,24.21,-8.65,2.064,24.605,44]
];
function evidenceView(now){
  const r=s.river;
  const i=storyView,age=now-viewStart;
  let shot=r.chapter===2?evidenceShots[i]:r.chapter===3?breadShots[i]:storyShot||chapters[r.chapter].shots[i==='arrival'?r.selected:i];
  if(r.chapter===2){
    if(i===1&&puzzleStep==='water')shot=[28.1,3.93,0,31.85,0,0,52];
    if(i===1&&r.found.includes(1))shot=[30,4.65,-6.1,34.67,2.23,-4.29,43];
    if(i===4&&(r.ending==='studio'||(!r.ending&&r.lights===3&&age>2.8)))shot=[45.37,1.77,.97,46.05,.82,1.19,54];
    if(i==='arrival')shot=r.origin==='stay'?[-19,1.62,23.5,-20.75,1.2,20.8,46]:[21,1.93,-27.8,21,.72,-29,47];
  }else if(r.chapter===3&&i===3&&r.bread>=1)shot=[6.76,.91,24.55,8.19,.46,24.52,42];
  if(shot){
    const [x,y,z,u,v,w,fov]=shot;
    camera.position.set(x,y+.04*Math.sin(age*.53),z);camera.lookAt(u,v,w);
    const portrait=camera.aspect<.96;
    const shift=innerHeight<580?.31:.204;
    camera.fov=(portrait?fov*1.85:fov)-2*T.MathUtils.smoothstep(age,0,3);
    camera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*shift,portrait?innerHeight*.338:0,innerWidth,innerHeight);
    s.hero.root.visible=false;
  }else cameraRig(0);
  light(p,now);draw(scene,camera,now);
}
function tick(ms){
  requestAnimationFrame(tick);
  const now=ms/1000,dt=clamp(now-last,.0001,.052);last=now;
  if(document.hidden)return;
  if(active==='cover'){
    if(preview)audio?.update(null,book.open);
    return;
  }
  if(active==='fair'){
    audio?.update(s);
    const lens=activity.draw(now,dt,camera.aspect);
    light(lens.position,now);draw(scene,lens,now);return;
  }
  if(active==='city'){
    if(trips.canMove())turn(dt);
    audio?.journey(trips.id(),book.open);
    trips.update(now,dt,camera.aspect,yaw,pitch,...vector(),
      keys.has('ShiftLeft')||keys.has('ShiftRight')||Math.hypot(stick.x,stick.y)>.65,keys.has('KeyV'));
    return;
  }
  if(active==='room'){
    if(!room.looking())turn(dt);
    audio?.workroom();
    room.update(now,dt,camera.aspect,yaw,pitch,...vector());return;
  }
  if(s.river&&!movie)scenery.update(now,s.river);
  if(book.open){
    if(!theme)audio?.update(s,true);
    if(s.river&&pages.querySelector('.river'))evidenceView(now);
    return;
  }
  if(movie){
    if(movie.ended){endFilm();if(book.open)return;}
    else{
      if(movie.paused)filmStart=now;
      else if(now-filmStart>8)fallback(movie);
      return;
    }
  }
  if(active==='film'){
    const t=now-filmStart;
    const length=s.river?8.2:encounter<0?prologueSeconds:encounterSeconds;
    if(t<length){
      if(s.river||encounter>=0)audio?.update(s,true);
      const {place,date,caption}=s.river?chapterOpening(Math.max(0,t)):renderFilm(Math.max(0,t),encounter);
      if($('location').dataset.place!==place){
        $('location').dataset.place=place;
        $('location').innerHTML=place+'<small>'+date+'</small>';
      }
      $('film').style.setProperty('--matte',1-T.MathUtils.smoothstep(t,length-1.1,length));
      $('caption').textContent=caption;
      return;
    }
    endFilm();
    if(book.open)return;
  }
  for(const [id,touch] of drag){
    if(touch.chargeAt&&touch.moved<7&&now>=touch.chargeAt){
      touch.chargeAt=0;touch.tap=false;
      if(s.mode==='bow')command('KeyJ',id);
    }
  }
  const [dx,dz]=vector();
  const run=doubleRun||keys.has('ShiftLeft')||keys.has('ShiftRight')||Math.hypot(stick.x,stick.y)>.65;
  game.update(dt,dx,dz,run,yaw);
  road.update(dt,p);
  if(!s.holding)holdSource=null;
  audio?.update(s,book.open);
  cameraRig(dt);light(p,now);
  paper(s,dt,now);
  const ending=s.battle.finish;
  if(ending&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const focus=camera.position.distanceTo(tmp.copy(ending.enemy.p).setY(1.16));
    draw(scene,camera,now,focus,3.6,0,.029*Math.exp(-(((ending.age-.86)*10)**2)));
  }else draw(scene,camera,now);
  hud();
  if(s.trial&&s.trialTime&&rig.blend===0&&!s.dead){
    display(heading(s.trialTime===1?'赤影已散':'脫離追逐','西市試戰　／　鏡中演武')+
      '<p>驅散 '+s.defeated+' 道赤影，聽見 '+s.memories.size+' 段記憶。這次試戰不影響章節存檔。</p>'+
      button('再戰一次','trial')+button('返回封面','cover'),true);
  }
}
showContinue();$('continue').onclick=continueStory;
$('trial').disabled=false;$('trial').onclick=trial;
const practiceLink=new URLSearchParams(location.search).has('battle');
const walkLink=new URLSearchParams(location.search).get('walk');
$('start').textContent=practiceLink?'開始街戰':walkLink==='north'?'走出北門':walkLink==='room'?'走進修復室':'進入序章';
if(practiceLink){
  document.querySelector('#cover p').innerHTML='西市試戰　·　赤影圍街<br>'+(small?'連點「斬」，紅光亮起時點「閃」，再點「斬」反擊或點「照」聽記憶。':'連按 J 出招，紅光亮起按 K 閃避，再按 J 反擊或 R 照影。');
  $('trial').textContent='進入序章';$('trial').onclick=()=>start(true);
}
const destination=new URLSearchParams(location.search).get('place');
const visitSite=Object.hasOwn(routes,destination);
if(visitSite&&!practiceLink){
  $('start').textContent='前往'+routes[destination].name;
  document.querySelector('#cover p').innerHTML='四地，四段留在鏡中的心願。<br>走進'+routes[destination].name+'，聽聽誰還在等候。';
}
$('journey').disabled=$('tour').disabled=$('direct').disabled=$('start').disabled=false;
$('journey').onclick=()=>{enableAudio();trips.album();};
$('tour').onclick=()=>start(false,true);
$('start').onclick=()=>{
  if(practiceLink)trial();
  else if(visitSite){enableAudio();trips.visit(destination);}
  else if(walkLink==='north'||walkLink==='room'){
    start(false,true);
    if(walkLink==='north')goNorth();else visitRoom();
  }else start(true);
};
$('direct').onclick=()=>start(false);
$('skip').onclick=endFilm;
requestAnimationFrame(tick);
