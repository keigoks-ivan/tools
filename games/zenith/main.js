import {Battle,missions} from './battle.mjs?v=vector-1';
import {View} from './view.js?v=vector-1';
import {hud,resizeHud} from './hud.js?v=vector-1';
import {FlightAudio} from './audio.js?v=vector-1';

const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
function read(key){try{return localStorage.getItem(key)}catch{return null}}
function save(key,value){try{localStorage.setItem(key,String(value))}catch{}}
let english=read('lang')==='en';
const tr=(zh,en)=>english?en:zh;
const sound=new FlightAudio();
const panel=$('panel');
const coarse=matchMedia('(pointer:coarse), (max-width:720px)');
const input={x:0,y:0,fire:false,boost:false,roll:0,track:false,salvo:false};
const held=new Set();
let mode='menu', mission=0, game, view, modal='', time=0, last=0, accumulator=0;
let mouseDown=false, stick=null, originX=0, originY=0, mouseX=0, mouseY=0;
const storeKey=()=> 'zenith_best_'+mission;

function selection(index) {
  mission=(index+missions.length)%missions.length;
  view.select(mission);
  const best=Number(read(storeKey()));
  $('sector').textContent='MISSION  '+pad(mission+1)+' / '+pad(missions.length);
  $('record').textContent=best?tr('最佳 ','BEST ')+best:'';
  $('location').textContent=tr(...missions[mission].name);
  Array.from($('ticks').children).forEach((e,i)=>{
    e.setAttribute('aria-current',String(i===mission));
    e.title=e.ariaLabel=pad(i+1)+' '+tr(...missions[i].name);
  });
}
function audioLabel() {
  $('audio').setAttribute('aria-pressed',String(sound.enabled));
  $('audio').title=$('audio').ariaLabel=sound.enabled?tr('靜音','Mute'):tr('開啟音樂與音效','Enable music and sound');
}
function language(){
  document.documentElement.lang=tr('zh-Hant','en');
  $('lang').textContent=tr('EN','中文');
  document.querySelectorAll('[data-en]').forEach(el=>{
    el.dataset.zh??=el.textContent;
    el.textContent=tr(el.dataset.zh,el.dataset.en);
  });
  const names={prev:['上一關','Previous mission'],next:['下一關','Next mission'],pause:['暫停','Pause'],
    screen:['切換全螢幕','Toggle fullscreen'],close:['關閉','Close'],picker:['任務','Missions']};
  for(const [id,labels] of Object.entries(names)) $(id).title=$(id).ariaLabel=tr(...labels);
  audioLabel();
  selection(mission);
}
function clearInput(){
  held.clear();
  mouseX=mouseY=0;
  input.x=input.y=input.roll=0;
  input.fire=input.boost=input.track=input.salvo=mouseDown=false;
  stick=null;
  $('pad').firstElementChild.style.transform='';
  document.querySelectorAll('.pressed').forEach(e=>e.classList.remove('pressed'));
}
function state(next){
  clearInput();
  if(panel.open) panel.close();
  document.activeElement?.blur();
  document.body.dataset.mode=mode=next;
  sound.setState(next==='flight'&&game.boss?'boss':next);
  last=performance.now();
  accumulator=0;
}
function event(name,p,v,big,arc){
  if(name==='hit'||name==='boom') view.burst(p,v,big,name==='hit',arc);
  sound.fx(name);
}
function launch(){
  if($('start').disabled) return;
  game=new Battle(mission,event);
  view.start();
  state('flight');
  view.display(time,0,game);
  hud(view,game,tr,coarse.matches);
  sound.fx('launch');
}
function menu(){
  state('menu');
  game=null;
  selection(mission);
}
function instructions(){
  const rows=coarse.matches?[
    [tr('轉向','Steer'),tr('拖曳左側搖桿','Drag left stick')],
    [tr('連射','Fire'),tr('按住射擊','Hold Fire')],
    [tr('轉向目標','Turn to a target'),tr('點追擊','Tap Track')],
    [tr('閃避','Evade'),tr('點翻滾','Tap Roll')],
    [tr('星弧齊射','Starburst'),tr('點星弧','Tap Arc')],
    [tr('加速','Boost'),tr('按住加速','Hold Boost')]
  ]:[
    [tr('轉向','Steer'),tr('WASD、方向鍵或拖曳','WASD, arrows or drag')],
    [tr('連射','Fire'),tr('空白鍵或滑鼠左鍵','Space or left click')],
    [tr('轉向目標','Turn to target'),tr('F 或滑鼠右鍵','F or right click')],
    [tr('翻滾閃避','Evade'),'Q / E'],
    [tr('星弧齊射','Starburst'),'R'],
    [tr('加速','Boost'),'Shift'],
    [tr('暫停','Pause'),'Esc / P']
  ];
  return '<p>'+tr('擊退所有波次。讓敵機靠近準星，按住射擊就會自動微調瞄準。星弧齊射能同時追擊最多四架敵機。命中與擊落能加快充能，貼近敵火時翻滾可額外補充 25% 星弧能量。',
    'Clear every wave. Keep a target near the reticle and hold fire for aim assist. Starburst tracks up to four enemies. Hits and kills recharge it. Roll just as a shot passes to gain 25% charge.')+'</p>'+rowsHtml(rows);
}
function rowsHtml(rows){
  return rows.map(([a,b])=>'<div><span>'+a+'</span><b>'+b+'</b></div>').join('');
}
function dialog(kind){
  modal=kind;
  const help=kind==='help', pause=kind==='pause', win=kind==='win';
  if(!help) state(kind);
  if(win) save(storeKey(),Math.max(game.score,Number(read(storeKey()))||0));
  $('eyebrow').textContent='ZENITH   /   '+(help?'FLIGHT MANUAL':'MISSION '+pad(mission+1));
  const finale=win && mission===missions.length-1;
  $('dialogTitle').textContent=help?tr('飛行指南','Flight controls'):pause?tr('暫停','Paused'):
    win?(finale?tr('天頂決戰勝利','Zenith secured'):tr('任務完成','Mission complete')):tr('戰機失聯','Signal lost');
  $('details').innerHTML=help||pause?instructions():rowsHtml([
    [tr('任務','Mission'),tr(...game.mission.name)],
    [tr('擊落','Destroyed'),game.kills],
    [tr('飛行時間','Flight time'),Math.floor(game.time/60)+':'+pad(Math.floor(game.time%60))],
    [tr('得分','Score'),game.score]
  ]);
  $('continue').textContent=help?tr('知道了','Got it'):pause?tr('繼續飛行','Resume'):win&&!finale?tr('下一關','Next mission'):tr('重新出擊','Retry');
  $('home').hidden=help;
  $('close').hidden=!(help||pause);
  panel.setAttribute('aria-labelledby','dialogTitle');
  panel.showModal();
  panel.scrollTop=0;
}
function closePanel(){
  if(modal==='help') panel.close();
  else if(modal==='pause') state('flight');
  else menu();
}
$('continue').onclick=()=>{
  if(modal==='help'||modal==='pause') return closePanel();
  if(modal==='win' && mission<missions.length-1) selection(mission+1);
  launch();
};
$('close').onclick=closePanel;
panel.oncancel=e=>{e.preventDefault();closePanel()};
$('home').onclick=menu;
$('start').onclick=launch;
$('pause').onclick=()=>dialog('pause');
$('help').onclick=()=>dialog('help');
$('lang').onclick=()=>{english=!english; save('lang',tr('zh','en')); language()};
$('audio').onclick=async()=>{
  if(sound.enabled) sound.mute();
  else if(!await sound.enable()) {
    $('ready').textContent=tr('瀏覽器目前無法播放聲音','Audio unavailable in this browser');
    $('ready').hidden=false;
    setTimeout(()=>$('ready').hidden=true,2500);
  }
  audioLabel();
  $('audio').blur();
};
$('screen').hidden=!document.fullscreenEnabled;
$('screen').onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{}
  $('screen').blur();
};
$('prev').onclick=()=>selection(mission-1);
$('next').onclick=()=>selection(mission+1);
missions.forEach((_,index)=>{
  const tick=document.createElement('button');
  tick.onclick=()=>selection(index);
  $('ticks').append(tick);
});

function pauseOnLeave(){if(mode==='flight') dialog('pause')}
window.addEventListener('blur', pauseOnLeave);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) pauseOnLeave();
  if(sound.enabled) sound.setState(document.hidden?'pause':mode);
});
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||panel.open) return;
  if(mode==='menu'){
    if(e.code==='ArrowLeft') selection(mission-1);
    if(e.code==='ArrowRight') selection(mission+1);
    if(e.code==='Enter' && !e.repeat && e.target===document.body) launch();
    return;
  }
  if(mode!=='flight') return;
  if(e.code==='Escape'||e.code==='KeyP') {
    // Open after the key event so WebKit doesn't dismiss the new dialog with the same Escape.
    e.preventDefault();
    if(!e.repeat) requestAnimationFrame(pauseOnLeave);
    return;
  }
  if(e.code==='Space'||e.code.startsWith('Arrow')) e.preventDefault();
  if(e.repeat) return;
  held.add(e.code);
  if(e.code==='KeyQ'||e.code==='KeyE') input.roll=e.code==='KeyQ'?-1:1;
  if(e.code==='KeyF') input.track=true;
  if(e.code==='KeyR') input.salvo=true;
});
window.addEventListener('keyup',e=>held.delete(e.code));
$('space').oncontextmenu=e=>e.preventDefault();
$('space').onpointerdown=e=>{
  if(mode!=='flight') return;
  if(e.button===2) input.track=true;
  if(e.button===0 && e.pointerType==='mouse') {
    originX=e.clientX;
    originY=e.clientY;
    mouseDown=true;
    $('space').setPointerCapture(e.pointerId);
  }
};
$('space').onpointermove=e=>{
  if(!mouseDown || e.pointerType!=='mouse') return;
  const steer=d=>Math.sign(d)*Math.min(1,Math.max(0,(Math.abs(d)-8)/100));
  mouseX=steer(e.clientX-originX);
  mouseY=steer(originY-e.clientY);
};
$('space').onlostpointercapture=()=>{mouseX=mouseY=0;mouseDown=false};
const padArea=$('pad');
function drag(e) {
  if(stick!==e.pointerId) return;
  const r=padArea.getBoundingClientRect();
  let x=(e.clientX-r.x-r.width/2)/(.39*r.width), y=(r.y+r.height/2-e.clientY)/(.39*r.height);
  const d=Math.max(1,Math.hypot(x,y));
  x/=d; y/=d;
  input.x=Math.abs(x)>.095?x:0;
  input.y=Math.abs(y)>.095?y:0;
  padArea.firstElementChild.style.transform='translate('+x*76+'%,'+(-y*76)+'%)';
}
padArea.onpointerdown=e=>{stick=e.pointerId;padArea.setPointerCapture(stick);drag(e)};
padArea.onpointermove=drag;
padArea.onlostpointercapture=e=>{
  if(stick!==e.pointerId) return;
  input.x=input.y=0;
  stick=null;
  padArea.firstElementChild.style.transform='';
};
$('salvo').onpointerdown=()=>{if(mode==='flight') input.salvo=true};
$('salvo').onclick=e=>{if(!e.detail && mode==='flight') input.salvo=true};
for(const key of ['fire','boost','track','roll']){
  const el=$(key);
  el.onpointerdown=e=>{
    el.setPointerCapture(e.pointerId);
    el.classList.add('pressed');
    if(key==='roll') input.roll=input.x<0?-1:1;
    else input[key]=true;
  };
  el.onlostpointercapture=()=>{
    el.classList.remove('pressed');
    if(key==='fire'||key==='boost') input[key]=false;
  };
}
function controls(){
  const down=(a,b)=>Number(held.has(a)||held.has(b));
  const c={...input};
  c.x ||= mouseX || down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
  c.y ||= mouseY || down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
  c.fire ||= held.has('Space')||mouseDown;
  c.boost ||= down('ShiftLeft','ShiftRight');
  input.roll=0;
  input.salvo=input.track=false;
  return c;
}
function frame(now) {
  const dt=Math.min(.1,Math.max(0,(now-last)/1000));
  last=now;
  if(mode==='flight'){
    const step=dt*(game.perfect>.72 ? .48:1);
    time+=step;
    accumulator+=step;
    while(accumulator>=1/90 && !game.outcome){
      game.step(1/90,controls());
      accumulator-=1/90;
    }
    if(game.boss) sound.setState('boss');
    sound.setBoost(game.boost);
    view.display(time,step,game);
    hud(view,game,tr,coarse.matches);
    if(game.outcome) dialog(game.outcome);
  } else if(mode==='menu' && !panel.open) {
    time+=dt;
    view.display(time,dt,null);
  }
  requestAnimationFrame(frame);
}
try{
  view=new View($('space'),()=>{
    $('start').disabled=false;
    $('ready').hidden=true;
  });
  language();
  resizeHud();
  window.addEventListener('resize',()=>{
    view.resize();
    resizeHud();
    view.display(time,0,game);
  });
  requestAnimationFrame(frame);
}catch(error){
  $('ready').textContent=tr('無法啟動 3D 畫面，請開啟 WebGL 2 或換用其他瀏覽器。','Enable WebGL 2 or switch browsers to play.');
  console.error(error);
}
