import { customsArt, coldArt, drydockArt } from './port-scenery.mjs';
import { createNight } from './night.mjs';
import { BRAKE, BERTH_Z, restoreTow, towStep, recordSupport } from './port-side.mjs';

const approach=(x,target,delta)=>x+Math.max(-delta,Math.min(delta,target-x));
const ease=x=>x*x*(3-2*x);
const factories=[null,customsArt,coldArt,drydockArt];
const transport='lastline-cold';
const route=[[79,-12],[96,-12],[106,-8],[109,1],[105,10],[96,14],[65,14],[22,14],[10,6]];
function dispatch(G){
  if(!G.ground.vehicle&&!G.ground.story.active)G.ground.ensureTransport('apc',transport,[36,0,-12],Math.PI/2);
}
// 逐章載入，重生時重用幾何；可動面的高度與所在進度同時還原。
export function portJourney(scene,solid,mats,M){
  const night=createNight(scene,solid,M.lights);
  let chapter=0,art,guide='',shutter,freight,door,lift,bridge,travel=0,dispatchK=0,lod=0;
  const cache=[];
  function reset(n,done,G){
    if(chapter!==n)art?.visible(false);
    chapter=n;
    art=cache[n]??=factories[n](scene,solid,mats);
    M.showOpeningConvoy(false);night.reset(G,n,done);
    art.visible(true);guide='';travel=0;lod=0;
    art.feedback();
    G.hero.root.position.set(40,0,BERTH_Z);
    const state=G.journeyState;
    if(n===1){
      art.gate(1,false);
    }
    if(n===2){
      freight=done.has('D2')?1:0;
      shutter=state.coldAlarm&&!state.plasma&&!done.has('D0')?1.35:4.58;
      dispatchK=state.plasma?1:0;
      art.step(0,shutter,freight,dispatchK);
      if(done.has('D3'))dispatch(G);
    }
    if(n===3){
      lift=Number.isFinite(state.liftProgress)?Math.max(0,Math.min(1,state.liftProgress)):state.liftUp?1:0;
      bridge=done.has('G2')||state.liftUp?1:Math.max(0,(lift-.17)/.83);
      restoreTow(state,done);
      G.hero.root.position.set(state.towX,.37,state.towZ);
      art.move(state.towX,state.towZ,.08+12.32*ease(lift),ease(bridge),state.unlocked);
    }
  }
  function show(G,key,text,points){
    if(guide===key)return;
    guide=key;G.objText=text;G.hud.obj=G.routeObj(points);
  }
  function pursuit(G){
    const v=G.ground.vehicle,state=G.journeyState,p=G.player.pos;
    if(!v||v.id!==transport||v.destroyed||!v.occupied){
      if(state.detour)return show(G,'leave','帶隊進入修船場',[[0,5]]);
      if(!v||v.id!==transport||v.destroyed||p.x<17)return show(G,'walk','沿北側維修道進入修船場',p.z<0?[[0,-13],[0,5]]:[[0,5]]);
      const x=v.pos.x,z=v.pos.z;
      show(G,'drive','向東上車引開追兵，或往西徒步撤離',[[x,z]]);
      return;
    }
    if(state.detour)return show(G,'park','追兵已甩開．停車下車，前往修船場',[[0,5]]);
    let i=Number.isInteger(state.turn)&&state.turn>=0&&state.turn<route.length?state.turn:0;
    const [x,z]=route[i];
    if(Math.hypot(p.x-x,p.z-z)<8.5){
      i++;
      if(i===route.length){
        state.detour=true;
        recordSupport('decoy');
        G.hud.say('米拉','他們全去追你了！兩輛車都已經進入安全區。',4,true);
        G.hud.note('車隊已脫離追兵．後續貨櫃區敵援減少','#96f3ce');
        G.saveJourney();
        return;
      }
      state.turn=i;
      if(i===1||i===6){
        G.hud.say('白鷺',i===1?'沿反光柱向右迴轉，讓他們看見車燈。':'綠燈那條車道通往修船場，甩開最後幾架。',4,true);
        G.saveJourney();
      }
    }
    show(G,'turn'+i,i<2?'沿藍燈車道引開追兵':i<6?'繞過轉運區，向右迴轉':'沿綠燈車道撤回修船場',[route[i]]);
  }
  function cold(dt,G,done,active){
    const p=G.player.pos,state=G.journeyState;
    const alert=active.some(a=>a.E.id==='D0'&&a.spotted);
    if(alert&&!state.coldAlarm){
      state.coldAlarm=true;G.hud.note('出貨門下降．蹲下通過或走側門','#ffbd76');
      G.audio.door(p);
    }
    const blocked=Math.abs(p.x+40.5)<.72&&Math.abs(p.z+103.2)<5.48;
    if(!blocked)shutter=approach(shutter,state.coldAlarm&&!state.plasma&&!done.has('D0')?1.35:4.58,dt*1.8);
    freight=approach(freight,done.has('D2')?1:0,dt*.85);
    const speed=done.has('D2')?0:2.36;
    travel+=dt*speed;
    dispatchK=approach(dispatchK,state.plasma?1:0,dt*.68);
    art.step(travel,shutter,freight,ease(dispatchK));
    if(G.player.grounded&&!G.ground.occupied&&Math.abs(p.z+101)<1.54&&p.x>-91.5&&p.x<-43.5&&Math.abs(p.y-.28)<.12){
      p.x+=speed*dt;G.solid.pushOut(p,.34,p.y,p.y+G.player.eyeH+.14,.48);
    }
    if(done.has('D3')){dispatch(G);pursuit(G);}
  }
  function drydock(dt,G,done,op){
    const p=G.player.pos,state=G.journeyState;
    towStep(dt,G,done);
    if(done.has('G4B')||done.has('G2')){
      const center=Math.abs(p.x-16)<1.78&&Math.abs(p.z-75)<1.67;
      const aboard=Math.abs(p.x-16)<2.42&&Math.abs(p.z-75)<2.38;
      const height=.08+12.32*ease(lift);
      const ride=aboard&&Math.abs(p.y-height)<.36&&G.player.grounded;
      if(!lift&&center&&ride&&!G.scout.active&&!G.ground.occupied){
        state.lifting=true;
        G.audio.door(p);G.hud.say('楠','站穩。送你上去！',2,true);
      }
      if(state.lifting){
        lift=approach(lift,1,dt/5.2);
        bridge=Math.max(bridge,(lift-.17)/.83);
        if(ride)p.y=.08+12.32*ease(lift);
        if(lift===1){
          state.liftProgress=lift;state.liftUp=true;state.lifting=false;G.audio.door(p);
          if(ride){G.hud.note('吊橋已鎖定．直行後右轉前往胸艙','#8eeed6');G.saveJourney();}
        }
      }else if(state.liftUp&&p.y<1.5&&!abovePlatform(p)){
        // 跌落後平台回到地面。吊橋留在上層，不會抽走玩家腳下的路面。
        lift=approach(lift,0,dt/2.9);
        if(!lift)state.liftUp=false;
      }
      state.liftProgress=lift;
      if(done.has('G2')){
        if(p.x>=10&&p.z>50&&p.y<1.5&&state.liftUp)show(G,'wait','退到黃線外，讓平台降回地面',[[16,71]]);
        else if(p.x>=10&&p.z>50&&p.y<1.5)show(G,'return','回到升降台，搭上空橋',[[16,75]]);
        else if(guide==='return'&&p.y>11.8)show(G,'cross','沿空橋前往胸艙',[[16,104,12.4],[32,104,12.4],[32,99.8,12.4],[40,99.8,12.4]]);
      }
    }
    art.move(state.towX,state.towZ,.08+12.32*ease(lift),ease(bridge),state.unlocked,op?.task?.point===BRAKE?op.scan:0);
  }
  const abovePlatform=p=>Math.abs(p.x-16)<2.55&&Math.abs(p.z-75)<2.58;
  return {
    reset,
    update(dt,G,n,done,input,active){
      if(chapter!==n)reset(n,done,G);
      night.update(dt,G,n,done);
      if(G.player.dead)return;
      if((lod-=dt)<=0){
        art.detailAt(G.scout.active&&G.camera?G.camera.position:G.player.pos);
        lod=.18;
      }
      const op=active[0]?.operation;
      art.feedback(op?.scan,op?.reader);
      if(n===1){
      }else if(n===2)cold(dt,G,done,active);
      else if(n===3)drydock(dt,G,done,op);
    },
    night,
    act(event,G){
      night.act(event);
      if(event==='radio'){G.hud.say('黑犬','修機器的？來得真慢。',2.2,true);G.hud.say('零號','你怎麼在裡面？',1.7);G.hud.say('黑犬','幫了你，被抓了。冷凍庫。快。',2.8);}
    },
    operate(){},
    assist(dt,G,input){night.assist(input);},
    hide(){art?.visible(false);night.hide();chapter=0;},
  };
}
