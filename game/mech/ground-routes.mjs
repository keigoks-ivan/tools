// Coordinates are in the mech battlefield. The crew and player use the same exits.
import { LANDING } from './landing-layout.mjs?v=4';

export const STREETS = {
  start:[-338, 0],
  shelter:[-299,-6],
  breach:[-240,0],
  siren:[-228,-6],
  forks:[
    {id:'ridge',name:'診所山道',panel:[-187,-7],exit:[-153,-7],benefit:'醫療組隨行，車隊耐久加一'},
    {id:'road',name:'裝甲公路',panel:[-187,7],exit:[-153,7],benefit:'開通公路，多一輛友軍戰車'},
  ],
  patrols:[[-281,5,-273,-2],[-250,-6,-239,-6],[-224,4,-233,8],[-196,-6,-208,-2],[-163,4,-147,5]],
};
export const BEACH = {
  start:[LANDING.departure-29,0],
  relay:[-246,4],
  hurdle:[-274,-1.4],
  bypass:[[-275.1,-1.3],[-275.1,-3.17],[-272.7,-3.17],[-272.7,-1.3]],
  breach:[-134,0],
  forks:[
    {id:'left',name:'北閘',panel:[-74,LANDING.northGap],cross:[-6,LANDING.northGap],approach:[7,-18],
      console:[26,-18],level:3,exit:[66,-8],benefit:'北閘開放。上瞭望台，接通艦隊。',shoot:true},
    {id:'right',name:'南閘',panel:[-74,LANDING.southGap],cross:[-6,LANDING.southGap],approach:[7,18],
      console:[26,18],level:0,exit:[66,8],benefit:'南閘開放。穿過管廊，切斷車庫調度。'},
  ],
  patrols:[[-267,10,-252,14],[-243,-9,-232,0],[-212,6,-199,-7],[-175,-9,-163,4],[-146,12,-132,15],
    [-93,-55,-117,-45],[-88,58,-105,50],[-27,-66,-21,-52],[-25,58,-14,70],
    [4,-40,0,-24],[5,43,3,28],[32,-8,35,8],[51,11,59,5],[70,-6,73,-17]],
};

// Keep both tracks clear of concrete, the shutter frame, stacked crates and
// the switch in front of each exit. The approach ends before the fork.
export function crewPath(landing,s,fork){
  if(!fork){
    return landing?[[-349,s*2],[-317,s*2],[-282,s*1.3],...(s<0?BEACH.bypass:[]),[-250,s*1.3],[-229,-1+s*.6],[-211,-1+s*.6],[-137,s*.91]]
      :[[-299,-3+s*.64],[-299,1.55+s*.48],[-293,1.34+s*.43],[-272,s*.72],[-252,s*.72],[-244,s*.72],[-209,s*.8]];
  }
  const [x,z]=fork.exit;
  if(!landing)return [[-202,z*.86+s*.36],[-196,z*.94+s*.48],[-190,z+s*1.68],[-174,z+s*1.68],[x+1,z+s*.66]];
  const gap=fork.panel[1];
  return [[-132,gap*.68+s*.49],[-110,gap*.9+s*.62],[-92,gap+s],[-70,gap+s*1.8],[-52,gap+s*1.8],
    [-5,gap+s],[2+s,gap*.73],[7+s,z*1.25],[33,z+s],[38,z+s],[x+1,z+s*.66]];
}

const marker=(point,name,radius,action='walk')=>({point,name,radius,action});
export const distance=(pos,[x,z])=>Math.hypot(pos.x-x,pos.z-z);

export class GroundRoute {
  constructor(landing) {
    this.landing=landing;
    this.map=landing?BEACH:STREETS;
    this.step=0;
    this.fork=null;
    this.respawn=this.map.start;
    this.signal=null;
    this.total=landing?7:5;
    this.lock=0;
  }
  get done(){return this.step===this.total;}
  get selecting(){return this.step===(this.landing?2:3);}
  get rescue(){return !this.landing&&this.step===2;}
  get final(){return this.step===this.total-1;}
  get goals() {
    const {map,fork}=this;
    if(this.done)return [];
    if(!this.step)return this.landing?[marker(map.relay,'灘岸干擾器',0,'shoot')]:[marker(map.shelter,'避難所捲門',3,'use')];
    if(this.step===1)return [marker(map.breach,this.landing?'引導先遣隊穿越濕灘':'帶居民穿過倒塌的騎樓',this.landing?20:10)];
    if(this.rescue)return [marker(map.siren,'啟動誘導警笛',2.8,'use')];
    if(this.selecting)return map.forks.map(f=>marker(f.panel,f.name,3,f.shoot?'shoot':'use'));
    if(this.final)return [marker(fork.exit,this.landing?'接應機甲部隊':'送居民到接駁站',5)];
    if(this.step===3)return [marker(fork.cross,'穿越海堤',7)];
    if(this.step===4)return [marker(fork.approach,fork.level?'瞭望台樓梯':'管線維修廊',5)];
    return [marker(fork.console,fork.level?'接通艦隊':'切斷車庫調度',3,'use')];
  }
  // The sight must stay on a visible moving target. A brief tremor on a
  // touch screen bleeds progress instead of instantly resetting the lock.
  designate(dt,tracking){
    if(!this.rescue)return;
    this.lock=Math.min(1,Math.max(0,this.lock+dt*(tracking?1.2:-1.8)));
  }
  // Progress comes from physical interactions, passage and the crew's arrival.
  // A failed attempt never rewinds a gate or changes the selected route.
  advance(pos,use,hit,arrived,level=0) {
    if(this.done)return false;
    const goals=this.goals,marked=this.rescue&&this.lock>=1;
    const i=goals.findIndex(g=>g.action==='shoot'?hit===g.point:
      distance(pos,g.point)<=g.radius&&(g.action!=='use'||use));
    if((!marked&&i<0)||(this.final&&!arrived))return false;
    if(this.landing&&this.step===5&&Math.abs(this.fork.level-level)>.65)return false;
    if(this.selecting)this.fork=this.map.forks[i];
    if(this.rescue)this.signal=marked?'marked':'decoy';
    if(!marked){
      const [x,z]=goals[i].point;
      // Remote shots must never teleport the player forward on a retry.
      if(goals[i].action!=='shoot')this.respawn=[x-3,z];
      else if(!this.step)this.respawn=[-312,0];
      if(this.landing&&this.step===5)this.respawn=[34,this.fork.exit[1]];
    }
    this.step++;
    return true;
  }
}
