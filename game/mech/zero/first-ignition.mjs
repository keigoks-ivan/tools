// 駕駛員離開維修橋後才載入。儀表疊在同一個實景與 HUD 上，沒有第二個渲染目標。
import { BODY, MONO } from '../typography.mjs';
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>t*t*(3-2*t);
export function ignition() {
  return {seat:0,key:0,power:0,ready:0,released:false,yaw:0,pitch:0};
}
export function advanceIgnition(s,dt,forward,interact) {
  if(s.seat<1) {
    s.seat=clamp(s.seat+dt*(forward || interact?1/1.85:0));
    if(s.seat===1){s.released=!interact;return 'seated';}
  } else if(s.key<1) {
    if(!interact)s.released=true;
    if(s.released)s.key=clamp(s.key+dt*(interact?1.12:-.4));
    if(s.key===1){s.released=!forward;return 'key';}
  } else if(s.power<1) {
    if(!forward)s.released=true;
    if(s.released&&forward)s.power=clamp(s.power+dt*.63);
    if(s.power===1)return 'power';
  } else {
    s.ready+=dt;
    if(s.ready>1.42)return 'launch';
  }
}
export function ignitionView(s,F,camera,controls) {
  const a=smooth(clamp(s.seat*1.42)),b=smooth(clamp((s.seat-.53)/.47));
  const pivot=F.to,from=F.from;
  if(s.seat<1) {
    camera.position.copy(from).lerp(pivot,a);
    camera.position.z+=b*.81;
    camera.position.y+=.22*Math.sin(a*Math.PI);
    const angle=Math.atan2(Math.sin(F.yaw),Math.cos(F.yaw));
    camera.rotation.set(F.pitch*(1-a)-.11*a,Math.PI+angle*(1-a),.044*Math.sin(b*Math.PI));
  }else{
    s.yaw=Math.max(-1,Math.min(1,s.yaw-controls.lookX));
    s.pitch=Math.max(-.49,Math.min(.68,s.pitch-controls.lookY));
    camera.position.copy(pivot);
    camera.position.z+=.8;
    camera.position.y+=s.power*.5;
    camera.rotation.set(s.pitch-.16,s.yaw,.002*Math.sin(s.power*47));
  }
}
export function drawIgnition(hud,s,touch) {
  const x=hud.x,W=hud.c.width/hud.d,H=hud.c.height/hud.d;
  const seated=s.seat===1,authorized=s.key===1,live=s.power===1;
  const w=Math.min(W*.85,600,H*1.1,touch?Math.max(218,W-392):W),unit=Math.max(.71,Math.min(1.32,w/452));
  const k=seated?1:smooth(clamp((s.seat-.76)/.21));
  const cyan='#9cfcfa',warm='#ffc675',white='#edf8fc';
  const label=(text,px,py,sz,col=white,font=BODY,max=w)=>{
    x.font='700 '+sz*unit+'px '+font;x.fillStyle=col;x.textAlign='center';x.fillText(text,px,py,max);
  };
  x.save();x.setTransform(hud.d,0,0,hud.d,0,0);x.clearRect(0,0,W,H);
  x.textBaseline='middle';
  if(k>0) {
    x.fillStyle='rgba(1,7,13,'+(seated?Math.max(.07,.86-s.key*.28-s.power*.51):k)+')';
    x.fillRect(0,0,W,H);
  }
  x.translate(W/2,0);
  if(seated) {
    const glow=x.createRadialGradient(0,H*.45,0,0,H*.45,Math.hypot(W,H)*.52);
    glow.addColorStop(0,'rgba(0,20,30,0)');glow.addColorStop(1,'rgba(0,4,9,.94)');
    x.fillStyle=glow;x.fillRect(-W*.5,0,W,H);
    const u=unit,cy=H*.413,r=Math.min(86*u,H*.148);
    for(const side of [-1,1]) {
      x.save();x.scale(side,1);
      x.beginPath();x.moveTo(W*.5,0);x.lineTo(W*.5,H);x.lineTo(W*.32,H);
      x.lineTo(W*.43,H*.74);x.lineTo(W*.455,H*.33);x.lineTo(W*.32,0);x.closePath();
      x.fillStyle='#08121c';x.fill();x.strokeStyle='#384652';x.lineWidth=3;x.stroke();x.restore();
    }
    label('M-07    /    蒼 焰',0,H*.107,20,white,MONO);
    label(authorized?'隼　／　備援授權已保留':'隼　／　啟動金鑰',0,H*.18,16,authorized?cyan:warm);
    x.save();x.translate(0,cy);
    for(let i=0;i<56;i++){
      const on=i/56<(authorized?s.power:s.key);
      x.rotate(Math.PI*2/56);x.fillStyle=on?(authorized?cyan:warm):'#3e5d68';
      x.fillRect(-1.35,-r,i%7?2:3,i%7?r*.065:r*.132);
    }
    if(!authorized) {
      x.rotate(-1.06+1.83*smooth(s.key));
      x.fillStyle='#03101a';x.strokeStyle='#7695a6';x.lineWidth=2;
      x.beginPath();x.arc(0,0,r*.63,0,Math.PI*2);x.fill();x.stroke();
      x.fillStyle='#273b4a';x.fillRect(-r*.17,-r*.57,r*.34,r*1.14);
      x.fillStyle=warm;x.fillRect(-r*.045,-r*.46,r*.09,r*.44);
    } else label(Math.round(s.power*100)+'%',0,0,26,cyan,MONO,r*1.4);
    x.restore();
    for(const [i,name]of ['電力','姿態','視覺','傳動'].entries()){
      const px=(i-1.5)*w*.234,charge=clamp(s.power*4-i);
      x.fillStyle='#234352';x.fillRect(px-w*.096,H*.665,w*.192,3);
      x.fillStyle=cyan;x.fillRect(px-w*.096,H*.665,w*.192*charge,3);
      label(name,px,H*.622,17,charge===1?cyan:'#a1afbe');
    }
  }
  const key=touch?'互動':'E',move=touch?'左側搖桿向前推':'按住 W';
  const text=!seated?move+'　進入駕駛座':!authorized?(s.released?'按住 '+key+'　轉動金鑰':'放開 '+key+'　插入金鑰')
    :live?'系統就緒　／　解除固定':s.released?move+'　啟動蒼焰':'放開前進鍵　接通電源';
  const y=H*(seated?.804:.69);
  x.fillStyle='rgba(3,15,23,.88)';x.fillRect(-w/2,y-23*unit,w,46*unit);
  label(text,0,y,21,live?cyan:white,BODY,w-16);
  x.fillStyle=authorized?cyan:warm;x.fillRect(-w/2,y+23*unit,w*(!seated?s.seat:authorized?s.power:s.key),2);
  x.restore();
}
