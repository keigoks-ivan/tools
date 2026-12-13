import * as THREE from 'three';
import { jobs, readLevel, rendezvous, stepLoad, waterImpact } from './sortie-operations.mjs';
import { makeSite } from './sortie-sites.mjs';
import { engineering } from './sortie-engineering.mjs';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const exits=['收容所・西','收容所・中央','收容所・東'];
const levelText={
  lift:['市場西棟','商店街','北側診療所'],
  yard:['救護班','手術班','新生兒轉運班'],
  dock:['一號機','二號機','三號機'],
  water:['北棟','南棟','東棟'],
  power:['照明','醫療設備','備援系統']
};

function flight({world,site,player,data,aid,audio,touch,change,next}){
  const id=data.id,level=data.level,p=player.pos,v=player.vel;
  const point=V(),rest=V(),drop=V();
  let t=0,step=0,action='',prompt='',target='',clearance=0,gap=0,capacity=0;
  let load,ropes,ship,basin,jet,pod,home,pickup,aim,focus;
  const fires=[],roofs=[],dest=[];
  const allowance=aid.crew*.95;
  const charge=9.2+aid.charge*1.35;
  const route=[43,86,135][level];
  // 離開原本航線後，救援機也能在火場上方補水，避免來回飛回消防站。
  const supply=V();
  let zone=data.extinguished||0;
  if(id==='lift'){
    const locations=[[-80,-27],[-47,-16],[-22,16]];
    for(let i=0;i<3;i++){
      const [x,z]=locations[i];
      roofs.push(site.pad(x,z,6.5,'救助 '+(i+1),'lift'));
      dest.push(site.pad(-98+i*18,36,7.1,'受入 '+(i+1),'base'));
      const object=site.pod((i<level?dest:roofs)[i].position,i);
      if(i===level)pod=object;
      roofs[i].halo.visible=i===level;
      dest[i].halo.visible=false;
    }
    pickup=roofs[level].position;home=dest[level].position;ropes=site.cables();
  }
  if(id==='dock')ship=site.transport();
  if(id==='water'){
    basin=site.pad(278,-111,12,'消防用水','fill');
    const districts=[[[172,-193]],[[285,-325],[306,-298]],[[424,-184],[426,-164],[424,-208]]];
    for(const [x,z]of districts[level])fires.push(site.fire(x,z));
    jet=site.shower();
    aim=site.group(0,0,0);
    site.ring(aim,5.8,.1,0x56ffff);site.ring(aim,.65,.1,0x56ffff);
    focus=fires[zone].position;
    capacity=clamp(Number(data.reserve)||0,0,1);
  }
  const actionKey=touch?'作業':'E',high=touch?'上升':'空白',low=touch?'下降':'C';
  function track(title,location,height,r,h,limit) {
    target=title;
    point.copy(location);point.y+=height;
    gap=distance(p,point);clearance=point.y-p.y;
    const dy=Math.round(Math.abs(clearance));
    if(gap>r){prompt='靠近 '+title;return false;}
    if(clearance>h||!player.flying){
      prompt='按住'+high+'上升 '+dy+' m';return false;
    }
    if(clearance< -h){prompt='按住 '+low+' 下降 '+dy+' m';return false;}
    if(player.speed>limit||Math.abs(v.y)>12){prompt='放開方向與升降，穩定機體';return false;}
    prompt='按住 '+actionKey+'　'+action;return true;
  }
  function advance(){audio.ui('confirm');next();}
  function lift(dt,pressed){
    if(!load){
      action='掛上吊索';
      if(track(levelText.lift[level],pickup,16,9+allowance,7,9+allowance)&&pressed){
        load={x:pod.position.x,y:pod.position.y,z:pod.position.z,vx:0,vz:0};
        roofs[level].halo.visible=false;dest[level].halo.visible=true;
        audio.ui('confirm');
      }
    }else{
      const floor=world.support(load.x,load.z,1.8,p.y+3);
      stepLoad(load,p,v,dt,floor);
      pod.position.copy(load);pod.rotation.z=clamp((load.x-p.x)*.034,-.24,.24);
      pod.rotation.x=clamp((p.z-load.z)*.034,-.24,.24);
      action='放下救援艙';
      const tolerance=6-level*.85+allowance;
      const inRange=track(exits[level],home,11,tolerance,4,7+allowance);
      if(inRange&&distance(load,home)>tolerance)prompt='讓吊艙回到青色圓圈';
      else if(inRange&&pressed)advance();
    }
    ropes(p,load);
  }
  function dock(dt,pressed){
    rendezvous(level,t,rest);
    rendezvous(level,t+.1,drop);
    ship(rest,t,Math.atan2(drop.x-rest.x,drop.z-rest.z));
    action='跟著導引圈飛行';
    const joined=track(levelText.dock[level],rest,0,13+allowance,10,22+allowance);
    // 僅連線並沿航路前進時累計里程，掉隊可再追上。懸停和反向飛行都不計。
    const dx=drop.x-rest.x,dz=drop.z-rest.z;
    const along=(v.x*dx+v.z*dz)/Math.hypot(dx,dz);
    if(joined&&pressed){
      step+=dt*clamp(along,0,Math.hypot(dx,dz)*15)*(1+aid.crew*.045);
      prompt=along<.8?'沿青色箭頭飛行，按住 '+actionKey:'編隊連線中，跟著轉彎';
    }
    if(step>=route)advance();
  }
  function water(dt,pressed){
    const height=focus.y+1.7;
    waterImpact(p,v,t,height,drop);
    const hit=distance(drop,focus)<8.1;
    const refill=!data.refilled||capacity<=0;
    if(refill&&data.refilled&&!ship){
      supply.set(focus.x+27,focus.y+43,focus.z+24);
      ship=site.transport();
    }
    if(ship)ship(supply,t,.3);
    const source=ship?supply:basin.position;
    const inBand=player.flying&&p.y>height+7&&p.y<height+54;
    const spraying=pressed&&!refill&&inBand&&capacity>0;
    aim.visible=!refill&&inBand;
    aim.position.copy(drop);
    jet(p,drop,t,spraying);
    if(refill){
      action='補充消防用水';
      if(track(ship?'救援機補水圈':'消防水槽',source,ship?0:17,14,9,16)&&pressed){
        capacity=1;data.refilled=true;data.reserve=1;audio.ui('confirm');change();
      }
    }else{
      action='灑水';
      track(levelText.water[level]+'火場 '+(zone+1)+' / '+fires.length,focus,31,22,22,16);
      if(gap<=22&&inBand)prompt=hit?'按住 '+actionKey+' 灑水':'讓青色落水圈對準火場';
      if(spraying){
        capacity=Math.max(0,capacity-dt/charge);
        if(hit)step=Math.min(1,step+dt*.88);
      }
    }
    fires.forEach((fire,i)=>fire.refresh(t,i<zone?0:i>zone?1:1-step));
    if(step>=1){
      data.reserve=capacity;
      if(zone+1===fires.length){delete data.extinguished;advance();}
      else{audio.ui('confirm');data.extinguished=++zone;step=0;focus=fires[zone].position;change();}
    }
  }
  function update(dt,control){
    t+=dt;
    if(id==='lift')lift(dt,control);
    if(id==='dock')dock(dt,control);
    if(id==='water')water(dt,control);
  }
  function assist(inp) {
    // 進入作業區後，小幅移動可精準對位。推進鍵仍保留全速脫離。
    if(!player.flying||inp.boost||gap>=30)return;
    const speed=id==='dock'?14+level*1.7:9+level*.65;
    const limit=THREE.MathUtils.lerp(speed/28,1,clamp((gap-13)/17,0,1));
    const length=Math.hypot(inp.mx,inp.my);
    if(length>limit){inp.mx*=limit/length;inp.my*=limit/length;}
  }
  function guide(){
    if(id==='dock')return [p,13+allowance,step/route];
    if(id==='lift')return [load||p,(load?6-level*.85:9)+allowance,null];
    return [aim.visible?drop:p,aim.visible?8.1:14,step];
  }
  function panel(){
    const delta=Math.round(Math.abs(clearance));
    const indicator=clearance>3?'↑ '+delta+' m':clearance< -3?'↓ '+delta+' m':'高度適合';
    const extra=id==='dock'?'引航 '+Math.floor(step)+' / '+route+' m':id==='lift'?(load?'已掛索':'待吊運'):
      '水量 '+Math.round(capacity*100)+'%　滅火 '+Math.round(step*100)+'%';
    const hint=touch?'按上升起飛':'按住空白起飛';
    return [target+'　'+Math.round(gap)+' m　'+indicator,(player.flying?prompt:hint)+'　·　'+extra];
  }
  return {update,panel,point,assist,guide,get state(){return {target,prompt,capacity,step,gap,clearance,loaded:!!load};}};
}

// 操作面板只替換原來的動作鍵，平板沿用左搖桿、右手拖曳與暫停。
function buttons($,board) {
  const restore=[];
  // 一拇指操作區放在右邊，避免原本的下降鍵在手機橫向時超出畫面。
  const layout=board?{tFire:[20,77],tShield:[105,25],tLock:[105,118]}:
    {tFire:[20,105],tBoost:[111,29],tJump:[20,24],tDescend:[111,113],tFlight:[20,194]};
  for(const b of $('touch').querySelectorAll('.tb')){
    const label=board?{tFire:'操作',tShield:'復原',tLock:'提示'}[b.id]:
      {tFire:'作業',tBoost:'推進',tJump:'上升',tDescend:'下降',tFlight:'飛行'}[b.id];
    const style=b.style.cssText,old=b.textContent;
    restore.push(()=>{b.style.cssText=style;b.textContent=old;});
    if(label){
      const [right,bottom]=layout[b.id];
      b.style.display='flex';b.textContent=label;
      b.style.right=right+'px';b.style.bottom=bottom+'px';
    }
    else b.style.display='none';
  }
  return ()=>restore.forEach(f=>f());
}

const font='"PingFang TC","Noto Sans TC",sans-serif';
export function createRescue({scene,world,camera,player,hero,zhud,audio,input,$,sortie,save}) {
  const touch=input.touch.on,aid=sortie.aid;
  const visibility=zhud.c?.style.visibility;
  let wave=-1,active=false,done=sortie.completed,site,task,data,board=false,restore,advance=false;
  let grace=0,elapsed=0,padTap,boardTap;
  function onPad(e){
    if(input.enabled&&input.touch.pad===e.pointerId)padTap={mx:input.touch.mx,my:input.touch.my};
  }
  function onBoard(e){
    if(!input.enabled||grace||!board||!['tLook','gl'].includes(e.target?.id))return;
    boardTap=[e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2];
  }
  const change=()=>save(data), next=()=>{advance=true;};
  function clear(){
    task?.dispose?.();site?.dispose();restore?.();
    if(board){
      hero.root.visible=true;if(zhud.c)zhud.c.style.visibility=visibility;
      if(touch){
        $('tPad').removeEventListener('pointerdown',onPad);
        document.removeEventListener('pointerdown',onBoard,true);
        boardTap=padTap=null;
      }
    }
    task=site=restore=null;board=false;active=false;
  }
  function start(k,record,continuing=false){
    clear();
    wave=k;data=readLevel(k,record);
    if(data.level===jobs[k].count){done=k;return;}
    active=true;advance=false;grace=.22;
    board=data.id==='power'||data.id==='yard';
    if(board){
      hero.root.visible=false;if(zhud.c)zhud.c.style.visibility='hidden';
      if(touch){
        $('tPad').addEventListener('pointerdown',onPad);
        document.addEventListener('pointerdown',onBoard,true);
      }
    }
    site=makeSite(scene,world);
    const ctx={world,scene,camera,site,player,data,aid,touch,audio,next,change};
    task=board?engineering(ctx):flight(ctx);
    if(touch)restore=buttons($,board);
    player.en=100;player.overheat=0;
    if(!board){if(!continuing)player.pitch=-.7;task.update(0,false);}
    if(!data.level&&!record){
      zhud.say('白鷺',jobs[k].brief,4.8,true);
    }
    change();
  }
  function begin(k){
    if(active||done>=k||!jobs[k])return;
    start(k,sortie.savedJob?.wave===k?sortie.savedJob:null);
  }
  function tick(dt,inp){
    if(!active)return;
    elapsed+=dt;grace=Math.max(0,grace-dt);
    if(!board){
      // 救援絞盤接上獨立供電，避免低空帶人時耗盡能源。衝刺仍需考慮剩餘 EN。
      player.en=Math.min(100,player.en+dt*(10+aid.charge));
      task.update(dt,!grace&&(inp.fire||inp.cannon||input.held('KeyE')));
      task.assist(inp);
    }else if(!grace){
      if(!inp.mx&&!inp.my&&padTap)Object.assign(inp,padTap);
      if(!inp.mx&&!inp.my&&input.pressed){
        inp.mx=Number(input.pressed('KeyD'))-Number(input.pressed('KeyA'));
        inp.my=Number(input.pressed('KeyW'))-Number(input.pressed('KeyS'));
      }
      if(boardTap)inp.point=boardTap;
      boardTap=padTap=null;
      task.update(dt,inp);
    }
    if(!advance)return;
    data.level++;data.moves=[];
    audio.ui('clear');
    if(data.level<jobs[wave].count) {
      start(wave,data,true);
    }else{
      done=wave;
      if(!board&&player.pitch===-.7)player.pitch=-.18;
      clear();change();
      player.ap=Math.min(player.apMax,player.ap+350+aid.charge*200);
      player.en=100;
      zhud.say('白鷺',['','三艙都到齊了！收起吊索，市場出現敵機。','救護車開出去了。回到封鎖線！','','三架都收到座標。地面隊可以進城了。','火勢壓下來了，水箱脫離。小心上空！','手術室亮了！零號，先把外頭的路打通。'][wave],3.6,true);
    }
  }
  const eye=V(),look=V();
  function view(third){
    if(!active)return;
    if(board){task.view();return;}
    if(!third||!player.flying)return;
    // 吊掛時提高追逐鏡頭，保持飛行方向和落點同時在畫面中。
    const yaw=player.yaw,alt=clamp(-player.pitch,.25,1.35);
    const lead=data.id==='dock';
    const distance=lead?52:34;
    eye.set(-Math.sin(yaw)*distance,(lead?21:29)+alt*24,-Math.cos(yaw)*distance).add(player.pos);
    look.set(Math.sin(yaw)*(.8-alt)*31,1,Math.cos(yaw)*(.8-alt)*31).add(player.pos);
    eye.y=Math.max(eye.y,world.support(eye.x,eye.z,3,1e4)+5);
    if(lead)look.y+=13;
    camera.position.copy(eye);camera.lookAt(look);camera.updateMatrixWorld();
  }
  function draw(h) {
    if(!active)return;
    h.clear();
    const W=h.w,H=h.h,x=h.x,small=W<850||H<520;
    const width=Math.min(W-(touch?128:36),board?590:575);
    const top=small?7:17;
    x.save();x.setTransform(h.d,0,0,h.d,0,0);x.globalAlpha=1;
    x.textAlign='center';x.textBaseline='middle';
    const size=small?14:17;
    const panel=(y,height)=>{x.fillStyle='rgba(4,18,27,.9)';x.fillRect((W-width)*.5,y,width,height);x.fillStyle='#65fff1';x.fillRect((W-width)*.5,y,3,height);};
    const line=(txt,y,s,col)=>{x.fillStyle=col;x.font='700 '+s+'px '+font;x.fillText(txt,W*.5,y,width-20);};
    const [main,action]=task.panel();
    panel(top,small?50:64);
    const heading=jobs[wave].title+'　'+(data.level+1)+' / 3　'+levelText[data.id][data.level];
    line(board&&zhud.sub?zhud.sub.who+'　'+zhud.sub.text:heading,top+(small?13:17),size,'#92edf0');
    line(main,top+(small?36:43),size+2,'#fafdfd');
    if(!board){
      const pos=task.point;
      camera.getWorldDirection(h.fwd);
      const q=h.proj(pos),dx=pos.x-player.pos.x,dz=pos.z-player.pos.z;
      const range=Math.hypot(dx,dz),angle=player.yaw-Math.atan2(dx,dz);
      if(range>(data.id==='dock'?13:7)){
        const outside=!q.front||q.x<32||q.x>W-32||q.y<top+84||q.y>H-95;
        const px=outside?W*.5+Math.sin(angle)*Math.min(W*.34,H*.41):q.x;
        const py=outside?H*.5-Math.cos(angle)*Math.min(H*.27,W*.36):q.y;
        x.save();x.translate(px,py);
        x.strokeStyle='#07191c';x.lineWidth=5;x.fillStyle='#60ffe0';
        x.beginPath();
        if(outside){x.rotate(angle);x.moveTo(0,-18);x.lineTo(11,10);x.lineTo(0,4);x.lineTo(-11,10);x.closePath();}
        else {x.moveTo(0,-12);x.lineTo(10,0);x.lineTo(0,12);x.lineTo(-10,0);x.closePath();}
        x.stroke();x.fill();x.restore();
      }
      // 靠近時顯示俯視對位表。黃點代表吊艙、機體或預測落水點，目標區以青圈表示。
      if(range<42){
        const [marker,radius,progress]=task.guide();
        const size=small?27:45;
        const u=W*.5-(touch||small?W*.23:220),v=H*.49;
        x.save();x.translate(u,v);
        x.fillStyle='rgba(3,15,21,.78)';x.beginPath();x.arc(0,0,size+6,0,Math.PI*2);x.fill();
        x.strokeStyle='#418290';x.lineWidth=1;
        x.beginPath();x.moveTo(-size,0);x.lineTo(size,0);x.moveTo(0,-size);x.lineTo(0,size);x.stroke();
        x.strokeStyle='#72fff1';x.lineWidth=2;
        x.beginPath();x.arc(0,0,size*.43,0,Math.PI*2);x.stroke();
        if(progress>0){
          x.strokeStyle='#ffcf76';x.lineWidth=4;x.beginPath();
          x.arc(0,0,size+2,-Math.PI*.5,(Math.min(1,progress)*2-.5)*Math.PI);x.stroke();
        }
        const mx=marker.x-pos.x,mz=marker.z-pos.z;
        const d=Math.min(size,Math.hypot(mx,mz)/radius*size*.43),a=player.yaw-Math.atan2(mx,mz);
        x.fillStyle=d<size*.43?'#72fff1':'#ffbe55';x.beginPath();x.arc(Math.sin(a)*d,-Math.cos(a)*d,5,0,Math.PI*2);x.fill();
        x.restore();
      }
      const support='救援班 '+aid.crew+'　電力 '+aid.charge+'　EN '+Math.round(player.en);
      x.fillStyle='rgba(3,15,21,.76)';x.fillRect(12,top+(small?56:75),185,25);
      x.fillStyle='#b9e7e6';x.textAlign='left';x.font='600 13px '+font;x.fillText(support,20,top+(small?69:88),170);x.textAlign='center';
    }
    const bottom=H-(small?41:61);
    const safe=touch?Math.min(width,Math.max(180,W-380)):width;
    x.fillStyle='rgba(4,18,27,.9)';x.fillRect((W-safe)*.5,bottom,safe,small?34:44);
    x.fillStyle='#ffe0a0';x.font='700 '+(size+1)+'px '+font;
    x.fillText(action,W*.5,bottom+(small?17:22),safe-12);x.restore();
  }
  return {begin,tick,view,draw,clear,get active(){return active;},get board(){return board;},
    needed:k=>!!jobs[k]&&done<k,finished:k=>!!jobs[k]&&done>=k,
    get progress(){return {wave,...data,elapsed};},get task(){return task;}};
}
