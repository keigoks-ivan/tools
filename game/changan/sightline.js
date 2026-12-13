import { voices } from './adventure.js';
import { stops } from './fieldbook.js';
import { bowls } from './bowls.js';

const clearView=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const angles=(pos,x,z,yaw)=>Math.atan2(x-pos.x,pos.z-z)-yaw;
const cakeStand=stops.find(q=>q.id==='cash');
const bowlStand=stops.find(q=>q.id==='wares');

export function sightline({hud,book,pages,display,sound,state:s,visitPool,canVisitPool}){
  const small=matchMedia('(pointer:coarse)').matches;
  const add=(id,tag='div')=>{
    const el=document.createElement(tag);
    el.id=id;hud.append(el);return el;
  };
  const lens=add('nearLens'),focus=add('inspectZoom','button'),cue=add('redEcho','button');
  const ring=add('mirrorRing'),voice=add('echoWords'),errand=add('sideStreet','button');
  const rally=add('rally'),last=add('lastEcho');
  rally.hidden=last.hidden=true;
  rally.innerHTML='<small></small><b></b><span></span>';
  last.innerHTML='<b></b><small>點一下略過</small>';
  const saveKey='changan.bowls.v1';
  let saved=false;
  try{saved=localStorage.getItem(saveKey)==='1';}catch{}
  let eye=0,held=false,zoom=0,haveMark=false,offer=false;
  focus.textContent='細看';focus.title='按住 V、右鍵或這裡細看';
  cue.hidden=voice.hidden=ring.hidden=errand.hidden=lens.hidden=true;
  voice.setAttribute('role','status');
  const listen=()=>{
    display('');
    bowls(pages,sound,()=>book.close(),()=>{
      saved=true;
      try{localStorage.setItem(saveKey,'1');}catch{}
      s.hp=s.qi=100;
    });
  };
  errand.onclick=()=>{if(offer==='cake')visitPool();else if(offer)listen();};
  focus.onpointerdown=e=>{
    if(s.battle.active)return;
    focus.setPointerCapture(e.pointerId);held=true;
  };
  focus.onlostpointercapture=focus.onpointerup=focus.onpointercancel=()=>{held=false;};
  focus.oncontextmenu=e=>e.preventDefault();
  // Tilt the glint towards the source of the sound, including off-screen.
  function showThreat(yaw,act){
    const e=s.threat,ready=s.window>0,alert=!s.dead&&(ready||!!e);
    const remaining=s.voiceTime;
    cue.hidden=!alert;
    voice.hidden=s.dead||remaining<=0||alert;
    if(!voice.hidden){
      voice.textContent='「'+s.voice+'」';
      voice.style.opacity=Math.min(1,remaining*2.5);
    }
    ring.hidden=!(alert||s.afterglow>0);
    if(!ring.hidden){
      const other=ready?s.reflection:e;
      const theta=other?angles(s.p,other.p.x,other.p.z,yaw):0;
      const angle=Math.atan2(Math.sin(theta),Math.cos(theta));
      ring.className=ready?'clear':alert?'warning':'bright';
      ring.style.setProperty('--bearing',angle+'rad');
      ring.style.opacity=alert?1:Math.min(1,s.afterglow);
      const key=ready?'KeyR':'KeyK';
      const label=ready?'照影':Math.abs(angle)>2.37?'身後 · 閃':angle<-.64?'左側 · 閃':angle>.64?'右側 · 閃':'閃避';
      const txt=small?label:label+'　'+key[3];
      if(cue.textContent!==txt)cue.textContent=txt;
      cue.className=ready?'clear':'';
      cue.onclick=()=>act(key);
    }
    hud.classList.toggle('warn',alert);
    hud.classList.toggle('glimpse',ready);
    const tap=hud.querySelector('[data-key=KeyR]');
    if(tap)tap.textContent=ready?'照':'絕';
  }
  function step(dt,yaw,keyHeld){
    const looking=!s.battle.active&&(held||keyHeld)&&!s.holding&&!s.dead&&s.action!=='climb'&&!s.threat&&!s.window;
    zoom+=((looking?1:0)-zoom)*(clearView()?1:1-Math.exp(-dt*11));
    eye=yaw;
    lens.hidden=!looking;
    focus.classList.toggle('active',looking);
    return zoom;
  }
  function near(){
    let best=Infinity,index=-1;
    for(let i=0;i<stops.length;i++){
      const q=stops[i],p=s.p,d=Math.hypot(p.x-q.x,p.z-q.z);
      if(d>=2.55||Math.abs(p.y-q.y)>=1.05)continue;
      const score=d*(1.22-.76*Math.cos(angles(p,q.x,q.z,eye)));
      if(score<best){index=i;best=score;}
    }
    return index;
  }
  function update(yaw,act,station){
    const p=s.p,dist=Math.hypot(p.x-bowlStand.x,p.z-bowlStand.z);
    const cakes=Math.hypot(p.x-cakeStand.x,p.z-cakeStand.z)<3.55;
    offer=p.y<1&&canVisitPool()&&(cakes?'cake':dist<3.55&&!s.river?'bowl':false);
    if(offer&&errand.hidden)sound(offer==='cake'?'hushBell':'bowl0');
    errand.hidden=!offer;
    if(offer)errand.textContent=(offer==='cake'?'小海池 · 擲瓦贏餅':saved?'再敲一曲':'隔牆的碗聲')+(small?'':'　B');
    showThreat(yaw,act);
    const b=s.battle,final=b.finish;
    hud.classList.toggle('inBattle',b.active);
    hud.classList.toggle('ending',!!final);
    const title=b.active?(small?'換人':'換人  Tab'):'細看';
    if(title!==focus.textContent){
      focus.textContent=title;
      focus.title=b.active?'切換對手':'按住 V、右鍵或這裡細看';
      focus.onclick=b.active?()=>act('Tab'):null;
    }
    rally.hidden=!b.active||!!final;
    if(!rally.hidden){
      rally.firstElementChild.textContent=b.count+' 道赤影';
      rally.children[1].textContent=b.hits?b.hits+' 連擊':'';
      rally.lastElementChild.textContent=b.subtitleTime>0?b.subtitle:s.window>0&&s.mode==='blade'?(small?'斬 · 反擊':'J · 回身反擊'):s.qi>=100?'鏡光已滿':'';
    }
    last.hidden=!final;
    if(final){
      last.firstElementChild.textContent=final.mirror?'照見':'散影';
      last.style.setProperty('--reveal',String(Math.min(1,final.age*4,(final.duration-final.age)*4)));
    }
    haveMark=zoom>.25&&station>=0;
    if(haveMark)lens.dataset.name=stops[station].title;
    else lens.dataset.name='';
  }
  function action(code){
    if(code==='KeyB'&&offer){errand.onclick();return true;}
    if(code==='KeyE'&&haveMark&&s.near<0){return 'observe';}
    return false;
  }
  function journal(){
    const text=[...s.memories].map(i=>'<p>「'+voices[i]+'」</p>').join('');
    return (text?'<h3>鏡裡的人　·　'+s.memories.size+' / 6</h3>'+text:'')+
      (saved?'<h3>隔牆的碗聲</h3><p>黃貓銜來一尾魚，留在磚縫前。隔牆有人等著開飯，原來是雙小爪子。</p>':'<p>走過東大街北段的陶鋪時，留意隔牆傳來的碗聲。</p>');
  }
  return {action,near,step,update,journal,release(){held=false;zoom=0;offer=haveMark=false;},
    sensitivity:()=>1-.52*zoom};
}
