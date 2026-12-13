import { createWorkroom } from './workroom.js';

const captions=[
  ['菱花雙鸞鏡','兩隻鸞鳥隔著鏡鈕相望。裂痕恰好穿過牠們之間，從燈下看，像一條街。'],
  ['第七四二號　·　待修','明早九點交件。紙背有兩行淺淺的筆痕。第一行寫著取鏡，第二行只寫了個「等」。'],
  ['爸　·　七秒','雨點落在病房的窗上。那頭傳來一把椅子挪近的聲音。我把音量又調高一格。']
];

export function roomView(T,mats,draw,sound,leave){
  const room=createWorkroom(T,mats);
  const eye=new T.PerspectiveCamera(61,1,.012,28);
  const lens=new T.PerspectiveCamera();
  const hud=document.getElementById('roomPlay');
  const hint=hud.querySelector('.roomHint'),line=hud.querySelector('.roomLine');
  const picks=[...hud.querySelectorAll('[data-look]')];
  const up=hud.querySelector('.stand');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const point=new T.Vector3(),source=new T.Vector3(),orient=new T.Quaternion();
  const p={};
  let near=false,choice=-1,focus=-1,elapsed=0,pace=0,blending=false,fromFov;
  function reset(){
    Object.assign(p,room.spawn);
    pace=0;near=blending=false;focus=choice=-1;
    hud.classList.remove('detail');line.hidden=up.hidden=true;
    return p;
  }
  function frame(i){
    if(i===focus||i>=0&&!near)return;
    source.copy(eye.position);orient.copy(eye.quaternion);fromFov=eye.fov;
    blending=true;elapsed=0;focus=i;
    hud.classList.toggle('detail',i>=0);
    line.hidden=up.hidden=i<0;
    if(i>=0){
      line.querySelector('b').textContent=captions[i][0];
      line.querySelector('span').textContent=captions[i][1];
      sound(['hushBell','hushPaper','glimpse'][i]);
    }else sound('cloth');
  }
  function command(code){
    if(code==='Escape'){if(focus>=0)frame(-1);else leave();return;}
    if(code==='KeyE'||code==='Enter'||code==='Space'||code==='KeyJ'){
      frame(focus<0?choice:-1);
    }else if(['Digit1','Digit2','Digit3'].includes(code))frame(Number(code.at(-1))-1);
  }
  up.onclick=()=>frame(-1);
  hud.querySelector('.leave').onclick=leave;
  for(const el of picks)el.onclick=()=>frame(Number(el.dataset.look));
  function update(t,dt,aspect,yaw,pitch,dx,dz){
    room.update(t);
    if(focus<0){
      const x=p.x,z=p.z;
      room.move(p,dx*dt*1.32,dz*dt*1.32);
      pace+=Math.hypot(x-p.x,z-p.z);
      if(pace>.61){pace-=.61;sound('step');}
      near=Math.hypot(p.x,p.z)<1.28;
      lens.position.set(p.x,1.58+(reduced?0:.009*Math.sin(pace*10.3)),p.z);
      lens.rotation.set(-pitch,-yaw,0,'YXZ');
      lens.fov=aspect<.96?74:61;
      let score=Infinity;
      choice=-1;
      if(near){
        lens.updateMatrixWorld();
        room.places.forEach((q,i)=>{
          point.copy(q).applyMatrix4(lens.matrixWorldInverse);
          const error=Math.hypot(point.x,point.y)/-point.z;
          if(point.z<0&&error<score){choice=i;score=error;}
        });
      }
    }else{
      const q=room.places[focus],phone=focus===2;
      const distance=[.318,.218,.264][focus];
      const theta=phone?.185:0,tilt=focus===0?.39:.16;
      lens.position.set(q.x+distance*Math.sin(tilt)*Math.sin(theta),
        q.y+distance*Math.cos(tilt),q.z+distance*Math.sin(tilt)*Math.cos(theta));
      lens.lookAt(q.x,q.y,q.z);
      lens.fov=aspect<.96?(phone?54:66):46;
    }
    hint.hidden=near;
    for(const el of picks){
      el.hidden=!near;
      const selected=Number(el.dataset.look)===(focus<0?choice:focus);
      if((el.getAttribute('aria-pressed')==='true')!==selected)el.setAttribute('aria-pressed',String(selected));
    }
    elapsed+=dt;
    const mix=blending&&!reduced?T.MathUtils.smoothstep(elapsed,0,.66):1;
    if(mix>=1)blending=false;
    eye.aspect=aspect;
    eye.position.copy(lens.position);eye.quaternion.copy(lens.quaternion);eye.fov=lens.fov;
    if(blending){
      eye.position.lerp(source,1-mix);eye.quaternion.slerp(orient,1-mix);
      eye.fov=T.MathUtils.lerp(fromFov,eye.fov,mix);
    }
    eye.updateProjectionMatrix();
    draw(room.scene,eye,t);
  }
  return {reset,command,update,looking:()=>focus>=0};
}
