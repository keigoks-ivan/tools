import * as T from 'three';
import { streetFight, summon } from './street-fight.js';
import { campaignNear, chapters } from './campaign.js';
import { createActor } from './actor.js';
import { createRelics } from './relic.js';
import { moonCuts, moonTravel } from './moon-motion.js';
import { groundStride } from './stride.js';
import { clamp, dist, pathClear, roofBelow, slide, traveller, climbTarget } from './traversal.js';

export const clues=[
  {x:-7.32,z:24.5,y:0,title:'絹行帳簿',area:'東大街',view:'silk',text:'昨日的帳簿，末行只有四個字。\n「沈硯，取鏡。」\n硯字底下多了一點。小時候你總這麼寫，爸笑你，再多點一下，硯臺就要漏了。',record:'上圖是絹行帳卷，下圖是修復紀錄。留意兩個「硯」字底下的墨點。「壹疋」即一匹，用字參考交河文書。唐人會用毛筆在紙上書寫。這兩份筆跡都為故事設計。',guards:[[-3.25,18.8],[.75,22.3]]},
  {x:21,z:-27.4,y:0,title:'井底殘鏡',area:'東北曲巷',view:'well',text:'井水裡是一排博物館的玻璃展櫃。你沒動，倒影卻伸手按住了玻璃。那隻手的小指，和你一樣彎不直。\n展櫃下的標籤多了一行字。\n「以一市，易一人。」',record:'西市發現多口水井，部分在後坊。井口殘缺，木架、提水方式與井的位置均為推演。',guards:[[20,-38],[20,-20]]},
  {x:-24.5,z:-13.8,y:5.56,title:'脊上的銅鈴',area:'北大街屋脊',view:'tiles',text:'鈴舌上繫著一根紅繩。你順著繩子往下看，兩個赤衣人正死死拽住另一頭。瓦背上，又是你的字。\n「赤衣人是在攔我。天黑以前，千萬別照鏡。」\n字旁留著半枚小小的掌印。',record:'西市出土過板瓦、筒瓦和瓦當。瓦片能說明屋面的做法，屋脊的高度、銅鈴與紅繩則為故事設計。',guards:[[-28,-5],[-18,-4]]},
  {x:0,z:-49,y:0,title:'重照古鏡',area:'北門',view:'gate',text:'一張收據飄到腳邊。「留抵」下面，是你親筆寫的「西市」。你想起來了。昨天，為了回家，你把滿街的人押給了這面鏡子。\n「要是我明天就回來呢？」\n鏡裡亮起你的手機。爸留的七秒語音，隨著你靠近鏡面，一秒一秒地變短。',record:'門樓的朱色木構與斗栱參考唐墓壁畫中的闕樓。這座門的位置與外形、抵押西市的收據都是故事設計。'}
];
export const spawn={x:-4.1,y:.03,z:29.5};
const raised=(p,h=1)=>new T.Vector3(p.x,p.y+h,p.z);
const towards=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
const steer=(root,a,k)=>{root.rotation.y+=Math.atan2(Math.sin(a-root.rotation.y),Math.cos(a-root.rotation.y))*k;};
export const voices=[
  '客人，別把那個名字再寫一遍。',
  '你昨日答應過，散市前就回來。',
  '井裡那邊的聲音，怎麼跟你一樣？',
  '我拉了他一把，怎麼連手也沒了？',
  '那孩子還沒回家。鈴不能停。',
  '你走了，誰把西市還給我們？'
];
const activeRange=(p,q)=>dist(p,q)<2.45&&Math.abs(p.y-q.y)<1.45;

export function adventure(scene,mats,world,sound,notify,read){
  const hero=createActor(T,mats);
  scene.add(hero.root);
  const p=hero.root.position,feet=traveller(world,p),fx=createRelics(T,scene,hero,mats);
  const echoes=[],bolts=[];
  for(let i=0;i<9;i++){
    const actor=createActor(T,mats,i>=6?3:i%2?2:1);
    actor.root.visible=false;scene.add(actor.root);
    const bar=document.createElement('div');
    bar.innerHTML='<i></i>';document.querySelector('#enemy').append(bar);
    echoes.push({actor,bar,index:i,p:actor.root.position,alive:false});
  }
  const state={p,hero,echoes,found:new Set(),clock:0,steps:0};
  const sight=(a,b)=>pathClear(world,raised(a,1.35),raised(b,1.1));
  const fight=streetFight(state,world,sound,sight),battle=fight.state;
  const drawTime=.245;
  let motion=null,cool=0,inv=0,chain=0,chainUntil=0,queued=0,putAway=0;
  function clearForm(){
    state.drawn=false;state.holding=false;state.charge=0;
    chain=chainUntil=queued=putAway=0;
  }
  const body={vx:0,vz:0,yaw:0,spin:0};
  let lastFoot=null,footTravel=0;
  let turnDelay=0;
  function clearThreat(){
    fight.reset();
    state.threat=state.reflection=state.lead=null;
    state.window=state.afterglow=state.voiceTime=0;
    turnDelay=0;
  }
  function resetFeet(){
    clearThreat();feet.reset();body.vx=body.vz=body.spin=0;lastFoot=null;footTravel=0;
    clearForm();state.pulse=0;state.combo=0;
    state.running=false;state.speed=0;state.action='idle';state.stage=null;
  }
  function landing(){return state.river?chapters[state.river.chapter].spawn(state.river):spawn;}
  function reset(river=null){
    Object.assign(state,{trial:false,trialTime:0,river,hp:100,qi:100,mode:'blade',ending:null,ended:false,danger:0,defeated:0,selected:0,dead:false});
    state.memories=new Set();state.found.clear();p.copy(landing());hero.root.rotation.y=Math.PI;
    resetFeet();motion=null;cool=inv=0;bolts.length=0;
    hero.update(state.clock,0,'idle');
    fx.update(2);
    for(const e of echoes){e.alive=e.actor.root.visible=false;e.bar.hidden=true;}
  }
  reset();
  function targets(range,angle){
    return echoes.filter(e=>e.alive&&dist(p,e.p)<range&&
      Math.cos(towards(p,e.p)-angle)>(range<4?-.3:.64)&&sight(p,e.p)).sort((a,b)=>dist(a.p,p)-dist(b.p,p));
  }
  function hurt(e,n) {
    if(!e.alive)return;
    n=fight.strike(e,n,towards(p,e.p));
    e.hp=Math.max(0,e.hp-n); e.timer=.36; e.action='hurt'; e.wait=.68;
    fx.hit(raised(e.p));sound('hit');
    if(!e.hp){e.alive=false;e.timer=1.4;e.action='down';if(!e.copy)state.defeated++;fight.end(e,false);}
    state.qi=Math.min(100,state.qi+9);
  }
  function begin(action,duration,angle) {
    if(action==='down'||action==='hurt'||action==='burst')clearForm();
    motion={action,duration,angle,time:0,applied:false};
  }
  function startCut(face,angle,counter=false){
    const focus=battle.target;
    const canFace=focus?.alive&&Math.cos(towards(p,focus.p)-face)>.41;
    const lock=battle.active&&focus?.alive&&sight(p,focus.p)&&(counter||canFace&&dist(p,focus.p)<3.32)?
      focus:targets(3.32,face).find(e=>Math.cos(towards(p,e.p)-face)>.46);
    chain=state.drawn&&state.clock<chainUntil?chain%3+1:1;
    state.drawn=true;
    const cut=moonCuts[chain-1];
    begin('slash',cut.duration,lock?towards(p,lock.p):angle);
    motion.peak=cut.peak;
    motion.travel=moonTravel(chain,0);
    motion.lock=lock;
    motion.close=lock&&battle.active?clamp(dist(p,lock.p)-2.18,0,counter?1.64:.64):0;
    // A double breaks away from a telegraphed approach. A committed echo
    // cannot dodge, and after a slip it stays vulnerable for a full combo.
    if(lock&&!counter&&lock.timer<=0&&lock.slip<=0&&state.window<=0&&
       (lock.copy||lock.style===1&&dist(p,lock.p)>2.12)&&lock.wait<=.74){
      lock.action='dodge';lock.timer=.41;lock.wait=.98;lock.slip=3.6;
      lock.side=towards(lock.p,p)+(lock.turns%2?1:-1)*1.73;
      sound('dodge');fight.announce(lock.copy?'移形':'側閃',.54);
    }
    if(motion.close>.8)sound('rush');
    chainUntil=state.clock+motion.duration+.42;
    putAway=state.clock+motion.duration+2.3;
  }
  function releaseCharge(cancel=false){
    if(motion?.action!=='cast'||motion.applied)return;
    if(cancel){
      motion=null;state.charge=0;
    }else motion.full=motion.time>=.56;
    state.holding=false;
  }
  function switchMode(){
    clearForm();
    state.mode=state.mode==='blade'?'bow':'blade';
    sound('switch');notify(state.mode==='bow'?'金烏弓　·　按住拉弓，放開射箭':'月魄刃　·　連按使出折月三式');
  }
  function interact(){
    if(state.ended||state.study||state.trial)return;
    if(state.river){
      const i=campaignNear(state.river,p);
      if(i>=0&&feet.grounded)read(i);
      return;
    }
    const i=clues.findIndex((q,j)=>!state.found.has(j)&&activeRange(p,q));
    if(i<0)return;
    if(i===3&&state.found.size<3){notify('鏡中還缺 '+(3-state.found.size)+' 道回聲');return;}
    if(i<3){
      state.found.add(i);
      clues[i].guards.forEach(([x,z],j)=>{
        const e=echoes[2*i+j];
        summon(e,x,z,towards({x,z},p));
      });
      state.selected=clues.findIndex((_,k)=>!state.found.has(k));
    }
    sound('echo');read(i);
  }
  function reflect(e){
    const i=e.index;
    if(!e.copy)state.memories.add(i);
    state.voice=e.copy?'紙背沒有名字。這是一道重影。':voices[i];state.voiceTime=3.35;
    state.afterglow=1.2;state.window=0;state.reflection=null;
    // This echo has been heard. The encounter ends without a defeat.
    e.alive=false;e.actor.root.visible=false;e.bar.hidden=true;
    fx.burst(e.p);sound('witness');fight.end(e,true);
    turnDelay=2.75;inv=2.35;state.qi=Math.min(100,state.qi+25);
    for(const other of echoes)if(other.alive)other.wait=Math.max(other.wait,2.55);
  }
  function command(key,yaw,dx=0,dz=0,hold=false){
    if(battle.finish){
      if((key==='Space'||key==='Escape')&&battle.finish.age>.25)battle.finish.age=battle.finish.duration;
      return;
    }
    if(battle.active&&key==='Tab'){fight.cycle();return;}
    if(state.dead||(state.study&&key!=='Space'))return;
    const face=Math.PI-yaw, angle=dx||dz?Math.atan2(dx,dz):face;
    if(key==='KeyE'&&!feet.climbing){interact();return;}
    if(key==='KeyR'&&state.window>0&&state.reflection?.alive){
      reflect(state.reflection);return;
    }
    if(key==='KeyQ'){
      if(motion?.action==='cast'&&!motion.applied)releaseCharge(true);
      if(motion&&['draw','slash','sheathe','cast'].includes(motion.action)){
        motion.switch=!motion.switch;queued=0;
      }else if(!motion)switchMode();
      return;
    }
    if(feet.climbing)return;
    if(key==='KeyJ'&&state.window>0&&state.reflection?.alive&&state.mode==='blade'){
      battle.target=state.reflection;
      state.reflection=null;state.window=0;
      state.drawn=true;chain=2;chainUntil=state.clock+1;queued=0;
      startCut(face,angle,true);
      motion.counter=true;motion.duration*=.77;
      inv=.84;fight.announce('回身破影');return;
    }
    if(key==='KeyJ'&&motion&&!motion.switch){
      // Buffer the next taps without restarting the animation mid-frame.
      if(motion.action==='draw'||motion.action==='slash'){
        queued=Math.min(queued+1,motion.action==='draw'?2:3-chain);return;
      }
      if(motion.action==='sheathe'){
        const progress=motion.time/motion.duration;
        begin('draw',drawTime,angle);motion.time=(1-progress)*motion.duration;
        return;
      }
    }
    // A warning takes priority over a queued movement, even on touch.
    if(key==='KeyK'&&state.threat&&cool<=0&&feet.grounded){
      if(motion){motion=null;clearForm();}
      const e=state.threat;
      state.reflection=e;state.threat=null;state.window=1.9;
      e.struck=true;turnDelay=2.2;
      state.qi=Math.min(100,state.qi+22);sound('glimpse');
      begin('dodge',.36,dx||dz?angle:towards(e.p,p));
      inv=1.92;cool=.84;return;
    }
    if(motion)return;
    if(key==='Space'&&feet.grounded){
      clearForm();feet.jump(Math.sin(yaw),-Math.cos(yaw),Math.hypot(body.vx,body.vz));
    }
    if(key==='KeyK'&&cool<=0&&feet.grounded){begin('dodge',.36,battle.active&&!dx&&!dz?face+Math.PI:angle);inv=.48;cool=.84;sound('dodge');}
    if(key==='KeyR'){
      if(state.qi<100){notify('鏡光尚未聚滿');return;}
      state.qi=0;begin('burst',.85,angle);inv=.88;
    }
    if(key==='KeyJ'){
      if(state.mode==='bow'){
        begin('cast',1,face);motion.peak=.62;
        state.holding=hold;state.charge=0;sound('gather');
        return true;
      }
      if(state.drawn)startCut(face,angle);
      else {begin('draw',drawTime,angle);sound('draw');}
    }
  }
  function animateCast(m,dt,yaw){
    if(!m.applied){
      const face=Math.PI-yaw;
      m.lock=battle.active&&battle.target?.alive&&sight(p,battle.target.p)?battle.target:targets(34,face)[0];
      m.angle=m.lock?towards(p,m.lock.p):face;
    }
    // Map quick taps and sustained input onto the same authored poses.
    if(state.holding){
      const wasReady=m.time===.56;
      m.time=Math.min(.56,m.time+dt*.56/.62);
      if(!wasReady&&m.time===.56)sound('ready');
    }else m.time+=dt*(m.time<.56?2.35:1.25);
    state.charge=state.holding?m.time/.56:0;
  }
  function endMotion(yaw){
    const m=motion;
    motion=null;
    if(m.switch){switchMode();return;}
    if(m.action==='draw'||(m.action==='slash'&&queued)){
      if(m.action==='slash')queued--;
      startCut(Math.PI-yaw,m.angle);
    }else if(m.action==='sheathe')clearForm();
  }
  function release(m){
    if(m.action==='cast'){
      const start=raised(p,1.26), e=m.lock;
      const end=e?raised(e.p):start.clone().add(new T.Vector3(Math.sin(m.angle),0,Math.cos(m.angle)).multiplyScalar(28));
      if(!e)for(let j=1;j<=28;j++){
        end.set(start.x+j*Math.sin(m.angle),start.y,start.z+j*Math.cos(m.angle));
        if(!pathClear(world,start,end))break;
      }
      const flight=start.distanceTo(end)/38;
      fx.fly(start,end,flight);bolts.push({end,e,flight,full:m.full});sound('cast');
    }
    if(m.action==='slash'){
      const group=echoes.filter(e=>e.alive&&dist(p,e.p)<(m.counter?2.83:chain===3?2.56:2.24)&&
        Math.abs(e.p.y-p.y)<1.65&&Math.cos(towards(p,e.p)-m.angle)>(chain===3?.13:.56)&&sight(p,e.p));
      group.sort((a,b)=>a===m.lock?-1:b===m.lock?1:dist(p,a.p)-dist(p,b.p));
      for(const [i,e] of group.slice(0,chain===3?2:1).entries()){
        if(e.action==='dodge'&&e.timer>.09&&!m.counter)continue;
        hurt(e,i?16:m.counter?74:chain===3?46:27);
      }
    }
    if(m.action==='burst'){
      fx.burst(p);sound('burst');
      for(const e of echoes)if(e.alive&&dist(p,e.p)<6.1&&sight(p,e.p))hurt(e,85);
    }
  }
  function guard(e,dt){
    if(!e.actor.root.visible)return;
    const d=dist(e.p,p), root=e.actor.root;
    e.wait-=dt;e.timer-=dt;e.slip-=dt;
    let pace=0,phase=0;
    if(!e.alive){
      if(battle.finish?.enemy===e){
        const f=battle.finish;
        if(f.age>=.86){root.visible=false;return;}
        e.actor.update(state.clock,0,f.mirror?'look':'down',Math.min(1,f.age*(f.mirror?.95:.57)));
        return;
      }
      if(e.timer<=0){root.visible=false;return;}
      root.position.y=.03-Math.max(0,.45-e.timer)*4;
      phase=Math.min(1,1.4-e.timer);
    }else if(e.timer>0){
      phase=1-e.timer/(e.action==='slash'?e.attackLength:e.action==='dodge'?.41:.36);
      if(e.action==='dodge'){
        const step=dt*5.35*Math.sin(phase*Math.PI);
        slide(world,e.p,Math.sin(e.side)*step,Math.cos(e.side)*step);
      }
      if(e.action==='hurt'&&e.recoil>0){
        slide(world,e.p,Math.sin(e.push)*dt*e.recoil,Math.cos(e.push)*dt*e.recoil);
        e.recoil*=Math.exp(-dt*11);
      }
      if(e.action==='slash'){
        e.windup=clamp(phase/.53,0,1);
        if(!e.struck&&d>1.48&&e.rushing&&phase>.3&&phase<.56){
          const a=towards(e.p,p),step=Math.min(d-1.48,dt*6.32);
          slide(world,e.p,Math.sin(a)*step,Math.cos(a)*step);
        }
      }
      if(e.action==='slash'&&!e.struck&&phase>.53){
        e.struck=true;
        if(d<2.18&&p.y<1.45&&inv<=0&&sight(e.p,p)){
          battle.hits=battle.hold=0;
          state.hp=Math.max(0,state.hp-(e.copy?8:e.style===3?19:16));inv=.55; state.danger=.5;
          sound('hit');fx.hit(raised(p));
          if(!state.hp){state.dead=true;sound('fall');begin('down',1.24,hero.root.rotation.y);}
          // The opening handoff is brief. Keep the input and the pose intact
          // while applying damage and its feedback on the usual frame.
          else if(!feet.climbing&&motion?.action!=='draw')begin('hurt',.27,hero.root.rotation.y);
        }
      }
    }else{
      e.action='idle';
      if(d<26&&sight(e.p,p)){
        const angle=towards(e.p,p);
        steer(root,angle,Math.min(1,dt*10));
        const charge=e.style===2||e.turns%3===2;
        if(d<(charge?2.88:1.8)&&p.y<1.4&&e.wait<=0&&e===state.lead&&turnDelay<=0){
          e.attackLength=charge?1.15:e.style===3?1.36:.92;
          e.rushing=charge;e.turns++;
          turnDelay=e.attackLength+.11;sound(charge?'rush':e.ward?'ward':'cloth');
          e.action='slash';e.struck=false;e.windup=0;e.wait=e.attackLength+.86;e.timer=e.attackLength;
        }else{
          // One approaches, the other echoes give ground or circle the pair.
          const lead=e===state.lead;
          const offset=lead?(charge?2.34:1.49):3.08+.36*(e.index%3);
          const drift=lead||d>5?0:(e.index%2?-1.12:1.12);
          const s=Math.sin(angle),c=Math.cos(angle);
          const step=clamp((d-offset)*3.8,-1.75,lead?2.85:2.38);
          let dx=s*step+c*drift,dz=c*step-s*drift;
          for(const o of echoes) if(o!==e&&o.alive&&dist(o.p,e.p)<1.23){
            dx+=(e.p.x-o.p.x)*2.1;dz+=(e.p.z-o.p.z)*2.1;
          }
          pace=slide(world,e.p,dx*dt,dz*dt)/dt;
          if(pace>.1)e.action='walk';
        }
      }
    }
    e.actor.update(state.clock,pace,e.action,phase,'blade',e.rushing?2:e.style,{alert:battle.active});
  }
  function encounter(dt,yaw){
    state.window=Math.max(0,state.window-dt);
    state.afterglow=Math.max(0,state.afterglow-dt);
    state.voiceTime=Math.max(0,state.voiceTime-dt);
    if(!state.reflection?.alive||!state.window){state.window=0;state.reflection=null;}
    turnDelay-=dt;
    let best=27,lead=null;
    const current=state.lead;
    for(const e of echoes){
      if(!e.alive)continue;
      const d=dist(e.p,p);
      if(d>26||!sight(e.p,p))continue;
      const inView=Math.cos(towards(p,e.p)-(Math.PI-yaw));
      const rank=d+(e.wait>0?2.9:0)-(e===current?.48:0)-.72*inView;
      if(rank<best){lead=e;best=rank;}
    }
    state.lead=lead;
    // Slow the echoes while the mirror is open. Player control stays live.
    const pace=state.window>0 ? .17 : state.afterglow>.74 ? .38 : 1;
    for(const e of echoes)guard(e,dt*pace);
    state.threat=echoes.find(e=>e.alive&&e.action==='slash'&&!e.struck&&
      e.timer>0&&dist(e.p,p)<(e.rushing?3.12:2.2)&&p.y<1.45&&sight(e.p,p))||null;
  }
  function update(dt,dx,dz,run,yaw){
    dt=fight.pace(dt,yaw);
    if(battle.finish){dx=dz=0;queued=0;run=false;}
    state.clock+=dt;cool-=dt;inv-=dt;
    state.danger=Math.max(0,state.danger-dt);
    state.qi=Math.min(100,state.qi+dt*(battle.active?1.25:3.6));
    let speed=run?5.4:2.1;
    state.pulse=Math.max(0,state.pulse-dt*6);
    if(battle.active&&state.drawn)putAway=state.clock+.77;
    if(!motion&&state.drawn&&feet.grounded&&state.clock>=putAway){
      begin('sheathe',.35,hero.root.rotation.y);sound('sheathe');
    }
    let advanceX=0,advanceZ=0;
    if(motion){
      if(motion.action==='cast')animateCast(motion,dt,yaw);
      else motion.time+=dt;
      const stage=motion.time/motion.duration;
      const face=motion.action==='dodge'&&battle.target?towards(p,battle.target.p):motion.angle;
      steer(hero.root,face,1-Math.exp(-(motion.action==='draw'?11:19)*dt));
      if(motion.action==='slash'){
        if(!motion.sounded&&motion.time>=motion.peak*motion.duration-.093){
          motion.sounded=true;sound('swish');
        }
        // Feed only the new travel into the same collision pass as walking.
        // Discard blocked travel so it can't accumulate and jump later.
        const travel=moonTravel(chain,Math.min(1,stage))+motion.close*T.MathUtils.smoothstep(stage,0,motion.peak);
        const room=motion.lock?.alive ? Math.max(0,dist(p,motion.lock.p)-1.24):Infinity;
        const step=Math.min(room,Math.max(0,travel-motion.travel));
        motion.travel=travel;
        if(feet.grounded&&step>0){
          const x=step*Math.sin(motion.angle),z=step*Math.cos(motion.angle);
          if(p.y-roofBelow(world,p.x+x,p.z+z,p.y+.37)<.44){
            advanceX=x;advanceZ=z;
          }
        }
      }
      if(!motion.applied&&stage>=(motion.peak??.42)){
        motion.applied=true;
        if(motion.action==='slash'||motion.action==='cast')state.pulse=chain===3?1:.6;
        release(motion);
      }
      if(motion.action==='dodge'){
        speed=11*Math.sin(Math.PI*Math.min(1,motion.time/motion.duration));dx=Math.sin(motion.angle);dz=Math.cos(motion.angle);
      }else speed*=motion.action==='down'||motion.action==='hurt'||motion.action==='slash'?0:.24;
      if(motion.time>=motion.duration&&!state.dead)endMotion(yaw);
    }
    const climbing=feet.climbing,airborne=!feet.grounded&&!climbing;
    let stride;
    if(!motion&&feet.grounded){
      body.yaw=hero.root.rotation.y;
      stride=groundStride(body,dx,dz,speed,dt);
      hero.root.rotation.y=body.yaw;
    }else{
      body.spin=0;
      // Leave in-air momentum intact when the movement key is released.
      const follow=1-Math.exp(-dt*(motion?36:dx||dz?2.7:.85));
      body.vx+=(dx*speed-body.vx)*follow;body.vz+=(dz*speed-body.vz)*follow;
      if(climbing||Math.hypot(body.vx,body.vz)<.035)body.vx=body.vz=0;
    }
    const x0=p.x,z0=p.z;
    const step=feet.advance(dt,body.vx*dt+advanceX,body.vz*dt+advanceZ);
    // A final few centimetres of clip travel aren't a new walking stride.
    if(!motion&&step.move==='walk'&&(advanceX||advanceZ)&&!body.vx&&!body.vz){
      step.move='idle';step.speed=0;
    }
    step.turn=stride?.turn||0;step.accel=stride?.accel||0;
    if(step.angle!==undefined)steer(hero.root,step.angle,1-Math.exp(-18*dt));
    else if(airborne&&!motion&&(dx||dz))steer(hero.root,Math.atan2(body.vx,body.vz),1-Math.exp(-5*dt));
    if(stride&&step.move==='walk'&&step.speed<Math.hypot(body.vx,body.vz)-.001){
      // A diagonal input at the edge of a stall should follow the open axis.
      body.vx=(p.x-x0)/dt;body.vz=(p.z-z0)/dt;
      const tangent=Math.atan2(body.vx,body.vz);
      const difference=tangent-hero.root.rotation.y;
      hero.root.rotation.y+=clamp(Math.atan2(Math.sin(difference),Math.cos(difference)),-dt*13,dt*13);
      body.spin=0;
      step.turn=0;
    }
    const move=motion?.action||step.move;
    state.stage=step.stage;
    const progress=motion?Math.min(1,motion.time/motion.duration):step.progress??0;
    if(!motion&&move==='jump'&&state.drawn)clearForm();
    if(!motion&&battle.active&&battle.target&&step.move==='idle'){
      steer(hero.root,towards(p,battle.target.p),1-Math.exp(-9*dt));
    }
    step.alert=battle.active;
    step.drawn=state.drawn;
    state.combo=move==='slash'?chain:0;
    const phase=hero.update(state.clock,step.speed,move,progress,state.mode,chain||1,step);
    state.speed=step.speed;
    if(move!=='jump')state.running=move==='walk'&&step.speed>3.25;
    if(step.event==='takeoff')sound('jump');
    if(step.event==='grip')sound('grip');
    if(step.event==='push')sound('climb');
    if(step.event==='land')sound(p.y>1.8?'tile':'land');
    if(move==='walk'&&step.speed>.5){
      const foot=phase<Math.PI;
      footTravel+=step.speed*dt;
      if(foot!==lastFoot&&step.event!=='land'&&footTravel>.19){
        state.steps++;footTravel=0;
        sound(p.y>1.8?'tile':state.running?'run':'step');
      }
      if(lastFoot!==null||step.event==='land'||footTravel===0)lastFoot=foot;
    }else {lastFoot=null;footTravel=0;}
    fx.update(dt,state.mode,move,progress,chain||1,state.drawn);
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i]; b.flight-=dt;
      if(b.flight<=0){
        if(b.e?.alive&&dist(b.end,b.e.p)<2.5){
          hurt(b.e,39);
          if(b.full)state.qi=Math.min(100,state.qi+12);
        }
        else fx.hit(b.end);
        bolts.splice(i,1);
      }
    }
    if(!state.dead)encounter(dt,yaw);
    else if(progress>=1)read(4);
    if(state.trial&&!battle.active&&!state.dead){
      state.trialTime=echoes.some(e=>e.alive)?2:1;
    }
    state.near=state.ended||state.trial||state.study||feet.climbing?-1:
      state.river?(feet.grounded?campaignNear(state.river,p):-1):clues.findIndex((q,j)=>!state.found.has(j)&&activeRange(p,q));
    state.climb=!motion&&feet.grounded&&climbTarget(world,p,Math.sin(yaw),-Math.cos(yaw));
    state.action=move;
    state.target=state.mode==='bow'?(battle.active?battle.target:targets(34,Math.PI-yaw)[0]):null;
  }
  function trial(){
    state.trial=true;
    p.set(0,.03,10.12);
    summon(echoes[0],-2.68,4.56,.3);
    summon(echoes[1],2.51,5.65,-.34);
  }
  function finish(){
    state.ended=true;motion=null;clearForm();clearThreat();
    for(const e of echoes){e.alive=e.actor.root.visible=false;e.bar.hidden=true;}
    state.hp=100;state.qi=100;state.target=null;
  }
  function recover(){
    p.copy(landing());resetFeet();hero.root.rotation.y=Math.PI;
    state.hp=state.qi=100;state.dead=false;state.danger=0;
    inv=3;cool=0;motion=null;
  }
  function relocate(point){
    p.copy(point);resetFeet();motion=null;
    hero.root.rotation.y=Math.PI-point.yaw;
  }
  return {state,trial,command,releaseCharge,update,reset,finish,recover,relocate};
}
