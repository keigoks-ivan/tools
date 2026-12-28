import { customsArt, drydockArt } from './port-scenery.mjs';
import { coldArt } from './cold-store.mjs';
import { createCold } from './cold.mjs';
import { createNight } from './night.mjs';
import { createIgnite } from './ignite.mjs';
import { BERTH_Z } from './port-side.mjs';

const approach=(x,target,delta)=>x+Math.max(-delta,Math.min(delta,target-x));
const ease=x=>x*x*(3-2*x);
const factories=[null,customsArt,coldArt,drydockArt];
// 逐章載入，重生時重用幾何；可動面的高度與所在進度同時還原。
export function portJourney(scene,solid,mats,M){
  const night=createNight(scene,solid,M.lights),cold=createCold(scene,solid),ignite=createIgnite(scene,solid,mats.metal?.normalMap||null);
  let chapter=0,art,guide='',lift,bridge,lod=0;
  const cache=[];
  function reset(n,done,G){
    if(chapter!==n)art?.visible(false);
    chapter=n;
    art=cache[n]??=factories[n](scene,solid,mats);
    M.showOpeningConvoy(false);night.reset(G,n,done);
    art.visible(true);guide='';lod=0;
    if(n===2)cold.attach(art);cold.reset(G,n,done);
    art.feedback();
    G.hero.root.position.set(40,0,BERTH_Z);
    const state=G.journeyState;
    if(n===1){
      art.gate(1,false);
    }
    if(n===3){
      lift=Number.isFinite(state.liftProgress)?Math.max(0,Math.min(1,state.liftProgress)):state.liftUp?1:0;
      bridge=done.has('G2')||state.liftUp?1:Math.max(0,(lift-.17)/.83);
      G.hero.root.position.set(40,.37,BERTH_Z);
      art.move(40,BERTH_Z,.08+12.32*ease(lift),ease(bridge),true);ignite.attach(art.yard);
    }
    ignite.reset(G,n,done);
  }
  function show(G,key,text,points){
    if(guide===key)return;
    guide=key;G.objText=text;G.hud.obj=G.routeObj(points);
  }
  function drydock(dt,G,done,op){
    const p=G.player.pos,state=G.journeyState;
    if(done.has('G1')||done.has('G2')){
      const center=Math.abs(p.x-16)<1.78&&Math.abs(p.z-75)<1.67;
      const aboard=Math.abs(p.x-16)<2.42&&Math.abs(p.z-75)<2.38;
      const height=.08+12.32*ease(lift);
      const ride=aboard&&Math.abs(p.y-height)<.36&&G.player.grounded;
      if(!lift&&center&&ride&&!G.scout.active&&!G.ground.occupied){
        state.lifting=true;
        G.audio.door(p);
      }
      if(state.lifting){
        lift=approach(lift,1,dt/5.2);
        bridge=Math.max(bridge,(lift-.17)/.83);
        if(ride)p.y=.08+12.32*ease(lift);
        if(lift===1){
          state.liftProgress=lift;state.liftUp=true;state.lifting=false;G.audio.door(p);
          if(ride){G.saveJourney();}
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
    art.move(40,BERTH_Z,.08+12.32*ease(lift),ease(bridge),true);
  }
  const abovePlatform=p=>Math.abs(p.x-16)<2.55&&Math.abs(p.z-75)<2.58;
  return {
    reset,
    update(dt,G,n,done,input,active){
      if(chapter!==n)reset(n,done,G);
      night.update(dt,G,n,done);cold.update(dt,done);
      ignite.update(dt,input);
      if(G.player.dead)return;
      if((lod-=dt)<=0){
        art.detailAt(G.scout.active&&G.camera?G.camera.position:G.player.pos);
        lod=.18;
      }
      const op=active[0]?.operation;
      art.feedback(op?.scan,op?.reader);
      if(n===3)drydock(dt,G,done,op);
    },
    night,cold,ignite,
    get hunt(){return ignite.big;},
    act(event,G){
      night.act(event);cold.act(event);ignite.act(event);
      if(event==='radio'){G.hud.say('黑犬','修機器的？來得真慢。',2.2,true);G.hud.say('零號','你怎麼在裡面？',1.7);G.hud.say('黑犬','幫了你，被抓了。冷凍庫。快。',2.8);}
    },
    operate(){},
    assist(dt,G,input){night.assist(input);ignite.fly(dt);},
    hide(){art?.visible(false);night.hide();cold.hide();ignite.hide();chapter=0;},
  };
}
