import * as T from 'three';
import { pool } from './pool.js';
import { beat, fairOrder, resolveToss } from './fair-rule.js';

const record='changan.pool.v1';
export function bestToss(){
  try{
    const n=Number(localStorage.getItem(record));
    if(Number.isSafeInteger(n)&&n>=3)return n;
  }catch{}
  return 0;
}

// Play in the same WebGL scene. The walker's position and camera stay intact.
export function fair(scene,mats,sound,finish){
  const stage=pool(scene,mats),cam=new T.PerspectiveCamera(42,1,.045,340);
  const tile=new T.Mesh(new T.CylinderGeometry(.068,.074,.025,7),
    new T.MeshStandardMaterial({color:0x805239,roughness:.89}));
  tile.castShadow=true;
  stage.root.add(tile);
  const menu=document.createElement('section');
  menu.id='poolGame';menu.hidden=true;menu.setAttribute('aria-label','小海池擲瓦');
  menu.innerHTML='<header><div><small>西市逸聞　／　鏡中小海池</small><h2>擲瓦贏餅</h2></div>'+
    '<button class="return">回街上 <kbd>Esc</kbd></button></header>'+
    '<div class="rounds"></div><div class="poolFocus"><i></i><b></b></div>'+
    '<div class="call" role="status"></div><div class="poolScore"></div>'+
    '<div class="poolEnd" hidden><div><small>小海池　·　得彩</small><h2>一餅一團</h2>'+
    '<p class="score"></p><p>孩子們贏走了煎餅和團子，瓦礫卻留在池裡。等到小海池填平，商人就在這裡蓋起了鋪子。</p>'+
    '<a href="./history.html#pool" target="_blank" rel="noopener">讀西市小海池的故事 ↗</a>'+
    '<footer><button class="retry">再玩一局</button><button class="leave">帶餅回街上</button></footer></div></div>';
  document.body.append(menu);
  const find=selector=>menu.querySelector(selector);
  const ring=find('.poolFocus'),status=find('.call'),score=find('.poolScore'),end=find('.poolEnd');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pads=stage.targets.map((_,i)=>{
    const b=document.createElement('button');
    b.type='button';b.className='poolFlag';b.ariaLabel=['左幡','中幡','右幡'][i];
    b.innerHTML='<kbd>'+(i+1)+'</kbd>';
    b.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();
      if(begin(i,e.pointerId))b.setPointerCapture(e.pointerId);
    };
    b.onpointerup=e=>release(e.pointerId);
    b.onpointercancel=b.onlostpointercapture=e=>cancel(e.pointerId);
    b.oncontextmenu=e=>e.preventDefault();
    menu.insertBefore(b,ring);
    return b;
  });
  let order,count,attempts,misses,t,hold,flight,hit,closed,returnTime,won;
  const aim=new T.Vector3();
  const say=s=>{if(status.textContent!==s)status.textContent=s;};
  function hint(){
    say('按住亮起的幡，金圈合攏時放開');
    score.textContent='第 '+(count+1)+' 幡　·　已擲 '+attempts+' 次';
  }
  function reset(){
    order=fairOrder();count=attempts=misses=returnTime=t=0;
    hold=flight=hit=null;closed=won=false;end.hidden=true;
    menu.classList.remove('complete','ready','held');
    menu.hidden=tile.visible=false;
    stage.root.visible=true;
    find('.rounds').innerHTML='<i></i><i></i><i></i>';
    hint();sound('poolOpen');
  }
  function cancel(id){
    if(hold&&(id==null||hold.id===id)){hold=null;hint();}
  }
  function begin(index,id){
    if(closed||won||hold||flight||t<returnTime||count>=3)return false;
    if(index!==order[count]){say('找金圈亮起的那面幡');return false;}
    hold={index,id,start:t};
    return true;
  }
  function release(id){
    if(!hold||hold.id!==id)return;
    const {index,start}=hold;
    hold=null;
    const result=resolveToss(index,order,t-start,count,misses);
    const to=stage.targets[index].clone(),from=new T.Vector3(.32,-.7,.5).unproject(cam);
    from.sub(cam.position).normalize().multiplyScalar(.63).add(cam.position);
    if(result!=='hit'){
      to.z=result==='early'?26.36:21.41;
      to.x+=result==='early'?-.42:.66;
      to.y=.068;
    }
    flight={index,from,to,result,start:t,duration:result==='early'?.47:result==='late'?.81:.64};
    attempts++;tile.visible=true;
    sound('tileToss',.24);say('');
  }
  function land(){
    const {index,result,to}=flight,success=result==='hit';
    tile.visible=false;flight=null;
    hit={x:to.x,y:to.y,z:to.z,index:success?index:-1,age:0};
    returnTime=t+(success?.74:.54);
    sound(success?'flagHit'+index:'tileSplash',to.x*.42);
    if(success){
      find('.rounds').children[count++].className='earned';
      misses=0;
      say(count===3?'三幡皆中':'中了！');
    }else{
      misses++;say(result==='early'?'早了，等金圈收攏':'晚了，看到「放」就鬆手');
    }
    score.textContent='中 '+count+' 幡　·　擲 '+attempts+' 次';
  }
  function reward(){
    won=true;end.hidden=false;menu.classList.add('complete');
    const best=Math.min(bestToss()||attempts,attempts);
    let note='';
    try{localStorage.setItem(record,String(best));note='　·　最佳 '+best+' 擲';}catch{}
    find('.score').textContent=attempts+' 擲中三幡'+note+'　·　體力與鏡光已滿';
    sound('cakeWin');finish(true);
  }
  function leave(){
    if(closed)return;
    closed=menu.hidden=true;stage.root.visible=tile.visible=false;
    hold=flight=null;
    finish(false);
  }
  find('.return').onclick=find('.leave').onclick=leave;
  find('.retry').onclick=reset;
  function key(code,down){
    if(code==='Escape'&&down){leave();return;}
    if(won)return;
    const i=['Digit1','Digit2','Digit3'].indexOf(code);
    if(i<0&&code!=='Space')return;
    if(down)begin(i<0?order[count]:i,code);
    else release(code);
  }
  function draw(now,dt,aspect){
    t+=dt;
    cam.aspect=aspect;cam.fov=Math.max(42,2*Math.atan(.38/aspect)*180/Math.PI);
    cam.position.set(0,1.57,30.5);cam.lookAt(0,1.29,24.4);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    if(hit)hit.age+=dt;
    if(!won&&!flight&&t>=returnTime&&returnTime){
      returnTime=0;
      if(count===3)reward();
      else hint();
    }
    const active=!flight&&!returnTime&&!won?order[count]:-1;
    stage.update(now,active,hit,count);
    if(flight){
      const u=Math.min(1,(t-flight.start)/flight.duration);
      tile.position.lerpVectors(flight.from,flight.to,u);
      tile.position.y+=3.65*u*(1-u);
      tile.rotation.set(1.18+5.72*u,2.71*u,1.09*u);
      if(u===1)land();
    }
    const focal=innerHeight*.5/Math.tan(cam.fov*Math.PI/360);
    ring.hidden=active<0;
    menu.classList.toggle('held',!!hold);
    let ready=false;
    stage.targets.forEach((p,i)=>{
      const b=pads[i];
      aim.copy(p).project(cam);
      const x=(aim.x+1)*50+'%',y=(1-aim.y)*50+'%';
      const span=focal/(30.5-p.z);
      b.style.left=x;b.style.top=y;b.style.width=Math.max(56,span*1.12)+'px';
      b.style.height=Math.max(88,span*1.57)+'px';
      b.classList.toggle('lit',i===active);
      b.disabled=active<0;
      if(i!==active)return;
      ring.style.left=x;ring.style.top=y;ring.style.width=Math.max(35,span*.62)+'px';
      const pulse=beat(hold?t-hold.start:0,count,misses);
      ready=!!hold&&pulse.ready;
      const reach=hold?(reduced.matches?1:1+Math.max(0,pulse.wave-.25)*1.21):1.32;
      ring.style.setProperty('--reach',String(reach));
      ring.lastElementChild.textContent=ready?'放':'';
      if(hold)say(ready?'放開！':'等金圈合攏');
    });
    menu.classList.toggle('ready',ready);
    return cam;
  }
  return {reset,draw,key,cancel};
}
