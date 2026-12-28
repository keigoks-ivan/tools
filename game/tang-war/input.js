// Two buttons do the fighting. Holding the light one keeps the chain going.
export function createInput($,actions){
  const keys=new Set(),held=new Set();let presses=[];const tap={add(n){presses.push(n)},clear(){presses=[]},has:n=>presses.includes(n)};let drag=null,stick=null,sx=0,sy=0;
  const map={KeyJ:'attack',KeyK:'heavy',KeyL:'special',ShiftLeft:'dodge',ShiftRight:'dodge',Space:'jump',KeyR:'ride',KeyQ:'lock'};
  const stop=e=>{if(e.cancelable)e.preventDefault()};
  for(const el of document.querySelectorAll('#field,#stick,[data-do]')){el.addEventListener('touchstart',stop,{passive:false});el.addEventListener('touchend',stop,{passive:false})}
  addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
    if(e.code==='Escape'||e.code==='KeyP')return actions.pause();
    if(e.code==='KeyM')return actions.mute();
    if(!actions.playing()){if(e.code==='Enter'||e.code==='Space'||e.code==='KeyJ')actions.confirm(e);return}
    e.preventDefault();keys.add(e.code);if(map[e.code])tap.add(map[e.code]);if(e.code==='KeyE')tap.add('guard');
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  const reset=()=>{keys.clear();tap.clear();held.clear();drag=stick=null;sx=sy=0;$('knob').style.transform=''};
  addEventListener('blur',reset);
  for(const b of document.querySelectorAll('[data-do]')){
    const n=b.dataset.do;
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);tap.add(n);held.add(n);b.classList.add('on')};
    b.onlostpointercapture=()=>{held.delete(n);b.classList.remove('on')};
  }
  const f=$('field');
  f.oncontextmenu=e=>e.preventDefault();
  f.onpointerdown=e=>{
    if(!actions.playing())return;
    f.setPointerCapture(e.pointerId);
    if(e.pointerType==='mouse'){if(e.button===0){tap.add('attack');held.add('mouse')}if(e.button===2)tap.add('heavy');if(e.button===1){e.preventDefault();tap.add('lock')}}
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,mouse:e.pointerType==='mouse',active:false};
  };
  f.onpointermove=e=>{if(drag?.id!==e.pointerId)return;if(!drag.active&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<(drag.mouse?3:6))return;drag.active=true;actions.rotate((e.clientX-drag.x)*.0062,(e.clientY-drag.y)*.004);drag.x=e.clientX;drag.y=e.clientY};
  f.onlostpointercapture=e=>{held.delete('mouse');if(drag?.id===e.pointerId)drag=null};
  const pad=$('stick');
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick=e.pointerId;pad.onpointermove(e)};
  pad.onpointermove=e=>{
    if(stick!==e.pointerId)return;const b=pad.getBoundingClientRect(),r=b.width*.36,x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2,k=Math.max(r,Math.hypot(x,y));
    const length=Math.hypot(x,y)/k,gain=length>.14?(length-.14)/(.86*length):0;
    sx=x/k*gain;sy=y/k*gain;$('knob').style.transform=`translate(${sx*r}px,${sy*r}px)`;
  };
  pad.onlostpointercapture=()=>{stick=null;sx=sy=0;$('knob').style.transform=''};
  return {reset,read(yaw,dt){
    const d=k=>keys.has(k)?1:0;
    actions.rotate((d('ArrowRight')-d('ArrowLeft'))*dt*2.6,(d('ArrowDown')-d('ArrowUp'))*dt);
    const x=sx+d('KeyD')-d('KeyA'),y=sy+d('KeyS')-d('KeyW'),c=Math.cos(yaw),s=Math.sin(yaw);
    const out={x:x*c+y*s,z:-x*s+y*c,hold:keys.has('KeyJ')||held.has('attack')||held.has('mouse')};
    out.walk=keys.has('KeyC');
    out.guard=keys.has('KeyE')||held.has('guard')||tap.has('guard');
    out.presses=presses.filter(n=>n!=='guard'&&n!=='lock');out.lockNow=tap.has('lock');tap.clear();return out;
  }};
}
