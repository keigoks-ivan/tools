import {Vector3 as V} from '../../game/lib/three.module.js';

const $=id=>document.getElementById(id);
const markers=$('markers'), ctx=markers.getContext('2d');
const direction=new V(), camSpace=new V();
const red='#ff744f', gold='#ffca70', cyan='#9cefff';
const circle=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke()};
const line=(x,y,x2,y2)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()};
const small=()=>innerWidth<670||innerHeight<480;

export function resizeHud() {
  const ratio=Math.min(devicePixelRatio,2);
  markers.width=innerWidth*ratio;
  markers.height=innerHeight*ratio;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.shadowBlur=3;
  ctx.shadowColor='#000d';
  ctx.font='500 '+(small()?11:13)+'px "Sortie Mono",monospace';
}
function meter(id,value){
  const el=$(id);
  const label=el.querySelector('b');
  if(label.textContent!==String(Math.ceil(value))) label.textContent=Math.ceil(value);
  el.querySelector('i').style.transform='scaleX('+value/100+')';
}
function targetMark(x,y,size,active,focus,f) {
  ctx.strokeStyle=active ? cyan : f.big||f.elite ? gold : red;
  ctx.lineWidth=focus ? 2:1.6;
  const len=focus?size*.45:size*.24;
  for(const i of [-1,1]) for(const j of [-1,1]) {
    ctx.beginPath();
    ctx.moveTo(x+i*(size-len),y+j*size);
    ctx.lineTo(x+i*size,y+j*size);
    ctx.lineTo(x+i*size,y+j*(size-len));
    ctx.stroke();
  }
  if(focus || f.big) {
    const width=Math.max(size*2,38);
    ctx.fillStyle='#0309128f';
    ctx.fillRect(x-width/2,y-size-9,width,3);
    ctx.fillStyle=ctx.strokeStyle;
    ctx.fillRect(x-width/2,y-size-9,width*f.hp/f.max,3);
    ctx.textAlign='center';
    ctx.fillStyle='#fff';
    ctx.fillText(Math.round(f.dist)+' m',x,y+size+16);
  }
}
export function hud(view,b,tr,touch) {
  const w=view.width,h=view.height, cx=w*.5,cy=h*.5;
  const {camera}=view;
  const k=small()?.77:1;
  ctx.clearRect(0,0,w,h);
  const edge=Math.min(w,h)*.32;
  const tracked=b.target?.foe;
  let threat=false;
  for(const s of b.shots) {
    if(!s.enemy) continue;
    direction.subVectors(b.p,s.p);
    const range=direction.length();
    if(range<140 && direction.normalize().dot(s.v)/s.v.length()>.94) threat=true;
  }
  for(const f of b.foes) {
    const focus=tracked===f;
    direction.subVectors(f.p,view.eye);
    camSpace.copy(direction).applyMatrix4(camera.matrixWorldInverse);
    direction.project(camera);
    const x=(1+direction.x)*cx, y=(1-direction.y)*cy;
    if(camSpace.z>0 || x<19 || x>w-19 || y<27 || y>h-34) {
      const angle=Math.atan2(-camSpace.y,camSpace.x);
      const len=focus?11:7;
      ctx.save();
      ctx.translate(cx,cy);
      ctx.rotate(angle);
      ctx.translate(edge,0);
      ctx.beginPath();
      ctx.moveTo(len,0);
      ctx.lineTo(-len*.44,-len*.76);
      ctx.lineTo(-len*.44,len*.76);
      ctx.closePath();
      ctx.fillStyle=focus?gold:red;
      ctx.globalAlpha=focus?1:.62;
      ctx.fill();
      ctx.restore();
      continue;
    }
    const size=Math.max((focus?17:11)*k,Math.min(f.big?110:57,(f.big?27:7)*h/Math.max(25,-camSpace.z)));
    targetMark(x,y,size,b.locked&&focus,focus,f);
    if(b.arcs.some(a=>a.foe===f && !a.done)){
      ctx.strokeStyle=gold;
      ctx.lineWidth=1.9;
      for(let i=0;i<2;i++){
        const a=.21*Math.sin(b.time*8)+i*Math.PI-.49;
        ctx.beginPath();
        ctx.arc(x,y,size*1.37+7*b.flare,a,a+.98);
        ctx.stroke();
      }
    }
  }
  direction.set(0,0,-260).applyQuaternion(b.q).add(b.p).sub(view.eye).project(camera);
  const x=(1+direction.x)*cx, y=(1-direction.y)*cy;
  const aim=20*k;
  ctx.lineWidth=1.5;
  ctx.strokeStyle=b.hitTime?'#ffcf78':'#e3f8ff';
  circle(x,y,aim*.59);
  circle(x,y,1.35);
  for(const side of [-1,1]) {
    line(x+side*aim,y,x+side*aim*.78,y);
    line(x,y+side*aim,x,y+side*aim*.78);
    if(b.hitTime) for(const s of [-1,1]) line(x+side*6,y+s*6,x+side*11,y+s*11);
  }
  const low=b.hp<30;
  const salvo=$('salvo'), armed=b.charge>=100;
  const label=armed?tr('R  發動','R  FIRE'):Math.floor(b.charge)+'%';
  salvo.classList.toggle('armed',armed);
  salvo.querySelector('.charge').style.strokeDashoffset=100-b.charge;
  const title=salvo.querySelector('small');
  if(title.textContent!==label) title.textContent=label;
  const alpha=Math.max(b.shock*1.6,low?.16+.065*Math.sin(b.time*7):0);
  if(alpha>0){
    const g=ctx.createRadialGradient(cx,cy,Math.min(cx,cy)*.5,cx,cy,Math.hypot(cx,cy));
    g.addColorStop(0,'#ff320000');
    g.addColorStop(1,'rgba(255,52,8,'+alpha+')');
    ctx.fillStyle=g;
    ctx.fillRect(0,0,w,h);
  }

  $('health').style.color=low?red:'';
  meter('health',b.hp);
  meter('energy',b.fuel);
  const wave=tr(...b.mission.name)+'   '+b.wave+' / '+b.mission.waves.length;
  const points=String(b.score).padStart(6,'0')+(b.combo>1?'   ×'+b.combo:'');
  if($('wave').textContent!==wave) $('wave').textContent=wave;
  if($('points').textContent!==points) $('points').textContent=points;
  $('roll').classList.toggle('wait',b.rollWait>0);
  const hint=$('guidance');
  hint.style.color=threat||b.flare>.15||b.perfect>0?gold:'#fff';
  let text='';
  if(b.flare>.15) text=tr('星弧齊射','STARBURST');
  else if(b.perfect>0) text=tr('完美閃避','PERFECT EVADE');
  else if(b.delay>0) text=b.wave===b.mission.waves.length ? tr('空域已淨空','Sector clear') : tr('本波擊退，護盾補給中','Wave clear · Recharging');
  else if(threat && !b.rollWait) text=touch ? tr('敵火接近，點翻滾','Incoming! Tap Roll') : tr('敵火接近，按 Q 或 E 翻滾','Incoming! Roll with Q or E');
  else if(b.time<5 && !b.kills) text=touch ? tr('左側搖桿轉向，按住射擊','Drag the stick · Hold Fire') : tr('WASD 轉向，按住空白鍵射擊','WASD to steer · Hold Space to fire');
  else if(tracked && !b.tracking && b.target.r.z>-.935) text=touch ? tr('點追擊，轉向敵機','Tap Track to turn') : tr('按 F 轉向敵機','Press F to pursue');
  else if(b.boss && b.foes.some(f=>f.big)) text=tr('擊破敵方旗艦','Destroy the flagship');
  if(text!==hint.textContent) hint.textContent=text;
}
