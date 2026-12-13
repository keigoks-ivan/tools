// Coordinates are in the mech battlefield. The crew and player use the same exits.
import { LANDING } from './landing-layout.mjs?v=4';

export const STREETS = {
  start:[-338, 0],
  shelter:[-299,-6],
  breach:[-240,0],
  forks:[
    {id:'ridge',name:'診所山道',panel:[-187,-7],exit:[-153,-7],benefit:'醫療組隨行，車隊耐久加一'},
    {id:'road',name:'裝甲公路',panel:[-187,7],exit:[-153,7],benefit:'開通公路，多一輛友軍戰車'},
  ],
  patrols:[[-281,5,-273,-2],[-250,-6,-239,-6],[-224,4,-233,8],[-196,-6,-208,-2],[-163,4,-147,5]],
};
export const BEACH = {
  start:[LANDING.departure-29,0],
  relay:[-246,4],
  breach:[-134,0],
  forks:[
    {id:'left',name:'北閘',panel:[-74,LANDING.northGap],exit:[-16,LANDING.northGap],benefit:'開啟北閘，攔截機無法進場',shoot:true},
    {id:'right',name:'南閘',panel:[-74,LANDING.southGap],exit:[-16,LANDING.southGap],benefit:'開啟南閘，岸防戰車無法進場'},
  ],
  patrols:[[-267,10,-252,14],[-243,-9,-232,0],[-212,6,-199,-7],[-175,-9,-163,4],[-146,12,-132,15],
    [-93,-55,-117,-45],[-88,58,-105,50],[-27,-66,-21,-52],[-25,58,-14,70]],
};

// Keep both tracks clear of concrete, the shutter frame, stacked crates and
// the switch in front of each exit. The approach ends before the fork.
export function crewPath(landing,s,fork){
  if(!fork){
    return landing?[[-349,s*2],[-317,s*2],[-282,s*1.3],[-250,s*1.3],[-229,-1+s*.6],[-211,-1+s*.6],[-147,s*1.4]]
      :[[-299,-3+s*.64],[-299,1.55+s*.48],[-293,1.34+s*.43],[-272,s*.72],[-244,s*.72],[-209,s*.8]];
  }
  const [x,z]=fork.exit;
  const path=landing?[[-137,s*.91],[-132,z*.68+s*.49],[-110,z*.9+s*.62],[-92,z+s],[-70,z+s*1.8],[-52,z+s*1.8]]
    :[[-202,z*.86+s*.36],[-196,z*.94+s*.48],[-190,z+s*1.68],[-174,z+s*1.68]];
  return [...path,[x+1,z+s*.66]];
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
  }
  get goals() {
    const map=this.map;
    if(!this.step)return this.landing?[marker(map.relay,'灘岸干擾器',0,'shoot')]:[marker(map.shelter,'避難所捲門',3,'use')];
    if(this.step===1)return [marker(map.breach,this.landing?'引導先遣隊穿越濕灘':'帶居民穿過倒塌的騎樓',this.landing?20:10)];
    if(this.step===2)return map.forks.map(f=>marker(f.panel,f.name,3,f.shoot?'shoot':'use'));
    return [marker(this.fork.exit,this.landing?'接應機甲部隊':'送居民到接駁站',5)];
  }
  // Progress comes from physical interactions, passage and the crew's arrival.
  // A failed attempt never rewinds a gate or changes the selected route.
  advance(pos,use,hit,arrived) {
    if(this.step>=4)return false;
    const goals=this.goals;
    const i=goals.findIndex(g=>g.action==='shoot'?hit===g.point:
      distance(pos,g.point)<=g.radius&&(g.action!=='use'||use));
    if(i<0||this.step===3&&!arrived)return false;
    if(this.step===2)this.fork=this.map.forks[i];
    const [x,z]=goals[i].point;
    // Remote shots must never teleport the player forward on a retry.
    if(goals[i].action!=='shoot')this.respawn=[x-3,z];
    else if(!this.step)this.respawn=[-312,0];
    this.step++;
    return true;
  }
}
