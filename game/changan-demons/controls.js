export function controls($,actions){
  // These surfaces are driven by pointer events. Suppress WebKit's native
  // tap gestures here, leaving click-driven menus and scroll panels alone.
  const suppress=e=>{if(e.cancelable)e.preventDefault()};
  for(const el of document.querySelectorAll('#field,#stick,[data-do]')){
    el.addEventListener('touchstart',suppress,{passive:false});
    el.addEventListener('touchend',suppress,{passive:false});
  }
  for(const el of [$('field'),$('hud'),$('roam')]){
    el.addEventListener('gesturestart',suppress,{passive:false});
  }
  const keys=new Set(),held=new Set(),tap=new Set();
  let drag,stick,sx=0,sy=0;
  const map={KeyJ:'attack',KeyK:'heavy',KeyL:'special',ShiftLeft:'dodge',ShiftRight:'dodge',Space:'jump',KeyR:'ride'};
  function reset(){
    keys.clear();held.clear();tap.clear();drag=stick=null;sx=sy=0;
    $('stick').firstElementChild.style.transform='';
  }
  function press(name){
    if(name==='ride')actions.ride();
    else tap.add(name);
  }
  addEventListener('keydown',e=>{
    const k=e.code;
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(k==='Tab'&&actions.playing())e.preventDefault();
    if(e.repeat)return;
    if(k==='Escape')return actions.pause();
    if(k==='KeyM')return actions.map();
    if(!actions.playing())return;
    e.preventDefault();
    if(k==='Tab'||k==='KeyE')return actions.lock(k==='KeyE');
    if(k==='KeyC')return actions.recenter();
    if(k==='KeyV')return actions.follow();
    if(/^Digit[1-4]$/.test(k))return actions.switch(Number(k[5])-1);
    keys.add(k);
    if(map[k])press(map[k]);
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  for(const b of document.querySelectorAll('[data-do]')){
    const name=b.dataset.do;
    b.onpointerdown=e=>{
      b.setPointerCapture(e.pointerId);press(name);held.add(name);
    };
    b.onlostpointercapture=()=>held.delete(name);
  }
  const field=$('field');
  field.oncontextmenu=e=>e.preventDefault();
  field.onpointerdown=e=>{
    if(!actions.playing())return;
    field.setPointerCapture(e.pointerId);
    if(e.button===2){press('heavy');return}
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,d:0};
  };
  field.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    drag.x=e.clientX;drag.y=e.clientY;drag.d+=Math.hypot(x,y);
    actions.rotate(x*.006,y*.004);
  };
  field.onpointerup=e=>{
    if(drag?.id===e.pointerId&&drag.d<7)press('attack');
  };
  field.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
  const pad=$('stick');
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick=e.pointerId;pad.onpointermove(e)};
  pad.onpointermove=e=>{
    if(stick!==e.pointerId)return;
    const b=pad.getBoundingClientRect(),r=b.width*.36;
    const x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2;
    const scale=Math.max(r,Math.hypot(x,y));
    sx=x/scale;sy=y/scale;
    pad.firstElementChild.style.transform='translate('+sx*r+'px,'+sy*r+'px)';
  };
  pad.onlostpointercapture=()=>{stick=null;sx=sy=0;pad.firstElementChild.style.transform=''};
  function read(yaw,dt){
    const down=k=>Number(keys.has(k));
    const dx=sx+down('KeyD')-down('KeyA'),dz=sy+down('KeyS')-down('KeyW');
    actions.rotate((down('ArrowRight')-down('ArrowLeft'))*dt*2.7,(down('ArrowDown')-down('ArrowUp'))*dt);
    const move=actions.heading(yaw,dx,dz);
    const c=Math.cos(move),s=Math.sin(move);
    const data={x:dx*c-dz*s,y:dx*s+dz*c,attack:keys.has('KeyJ')||held.has('attack')};
    for(const name of tap)data[name]=true;
    tap.clear();
    return data;
  }
  return {read,reset,dragging:()=>!!drag&&drag.d>=7};
}
