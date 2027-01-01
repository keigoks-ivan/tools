import { BattleLine } from './battle-line.mjs?v=10';
import { LANDING, landingShore } from './landing-layout.mjs?v=7';

import { BASE_OPS } from './base-layout.mjs';
import { BREAK_IN } from './landing-ingress.mjs';

const COMMAND = '白鷺（指揮所）';
const DOG = '鐵獒（獵犬軍團）';
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
const lanes={left:LANDING.northGap,right:LANDING.southGap};
const cleared=units=>units.every(u=>u.entity.dead);
const barrage=[
  [.34,-395,32],[.97,-395,-34],[1.82,-374,70],[2.65,-324,-38],
  [3.6,-291,39],[4.63,-345,29],[5.7,-302,-54],[6.75,-357,-35],
  [7.54,-320,43],[8.46,-280,64],[9.52,-280,-52],[10.7,-245,45],
];

export class LandingFront extends BattleLine {
  constructor(combat, encounter) {
    super(combat, encounter);
    this.leftWingPilot=combat.def?.pilot==='斑鳩';
    this.travel=0;
    this.lower=0;
    this.ashore=Boolean(combat.cp?.sec);
    this.lane=combat.cp?.lane??null;
    this.approach=combat.cp?.approach??null;
    this.secured=[...(combat.cp?.secured??[])];
    this.defenders=[];
    this.boss=null;
    this.barrageTime=0;this.nextBurst=0;this.bursts=[];
    this.escortGun={friendly:true,hits:0};
    this.escortRounds=6;this.escortNext=0;this.relayShot=null;
  }

  prepare() {
    this.site=this.C.world.landingSite;
    this.groundRoute=this.C.cp?.groundRoute??this.C.groundRoute;
    // The ship has already landed in the playable infantry chapter. The
    // original approach still serves Ikaruga, the demo and the loader fallback.
    if(this.groundRoute)this.ashore=true;
    this.site.doors.reset(this.secured);
    this.site.seals?.reset(this.secured,this.C.cp?.z??-1e9);
    this.site.fleetReleased=this.ashore;
    this.site.fleetRun=this.ashore?1:0;
    this.wallMarkers=[{name:'左側・攔截機',position:this.point(LANDING.seawall,lanes.left)},
      {name:'右側・裝甲車',position:this.point(LANDING.seawall,lanes.right)}];
    this.wallMarkers.forEach(m=>{m.position.y+=12;});
    if(this.ashore) {
      this.travel=LANDING.travel; this.lower=1;
      this.site.setPose(1,1);
    } else {
      this.phase='inbound';
      this.site.setPose(0,0);
      this.carryPilot();
      this.deployAllies(0);
    }
  }

  carryPilot() {
    const pilot=this.C.player,x=this.site.ship.position.x+LANDING.offset,y=LANDING.deck+this.site.ship.position.y;
    const z=this.leftWingPilot?-11:0;
    this.C.hero?.motion?.carry(x-pilot.pos.x,y-pilot.pos.y,z-pilot.pos.z);
    pilot.pos.set(x,y,z);
    pilot.vel.set(0,0,0);
    pilot.grounded=true;
  }

  shoreFire(dt) {
    const { C }=this;
    this.barrageTime+=dt;
    while(this.nextBurst<barrage.length&&this.barrageTime>=barrage[this.nextBurst][0]){
      const [,x,z]=barrage[this.nextBurst++];
      const water=x<landingShore(z);
      const hit=this.point(x,z);
      hit.y=water?.10:hit.y+.25;
      const streak=this.point(-118,z*.7+39);
      streak.y+=34;
      C.fx.shellTracer(streak,hit,390);
      this.bursts.push({hit,water,delay:streak.distanceTo(hit)/390});
    }
    for(let i=this.bursts.length-1;i>=0;i--){
      const b=this.bursts[i];
      b.delay-=dt;
      if(b.delay>0)continue;
      if(b.water)C.fx.waterImpact?.(b.hit);
      else C.fx.explosion(b.hit,.74);
      C.audio.explosion(b.hit,b.water?.42:.57);
      this.bursts.splice(i,1);
    }
  }

  // 接岸時保留瞄準和武器。跳板完全放平時恢復原本的地面與飛行操作。
  pilot(dt, input) {
    if(!this.site)return input;
    if(!this.C.cp&&this.phase!=='done'&&(this.nextBurst<barrage.length||this.bursts.length))this.shoreFire(dt);
    if(this.phase==='inbound') {
      this.travel=Math.min(LANDING.travel,this.travel+dt);
      if(this.travel>=LANDING.travel) {
        this.phase='ramp';
        this.C.say('登陸艇已接岸','跳板正在放下',1.8,'cy');
        this.C.audio.ui('confirm');
      }
    } else if(this.phase==='ramp') this.lower=Math.min(1,this.lower+dt*.68);
    const p=this.travel/LANDING.travel;
    const position=p*p*(3-2*p);
    const open=this.lower*this.lower*(3-2*this.lower);
    this.site.setPose(position,open,dt);
    if(this.C.dead||this.ashore)return input;
    this.carryPilot();
    for(const ally of this.allies) {
      const x=this.site.ship.position.x-21,y=LANDING.deck+this.site.ship.position.y;
      ally.mech.motion.carry(x-ally.pos.x,y-ally.pos.y,0);
      ally.pos.set(x,y,ally.pos.z);
      ally.goal.copy(ally.pos);
    }
    if(this.phase==='ramp'&&this.lower>=1) {
      this.ashore=true;this.enterBeach();
      return input;
    }
    return {...input,mx:0,my:0,qb:false,boost:false,jump:false,hover:false,flight:false,descend:false,flightBlocked:true};
  }

  floor(actor,x,z) {
    if(actor.friendly&&this.site) {
      const deck=this.site.floorAt(x,z,actor.pos.y+1.0);
      if(Number.isFinite(deck))return Math.max(deck,this.C.world.height(x,z));
    }
    return super.floor(actor,x,z);
  }

  deployAllies(checkpoint) {
    const restored=this.C.cp;
    const pair=checkpoint>=3?[[restored.x-12,restored.z-12],[restored.x+12,restored.z-12]]
      :checkpoint===2&&this.groundRoute&&this.lane?[[121,-18],[126,19]]
      :checkpoint===2?[[54,-45],[52,48]]
      :this.groundRoute&&this.lane?[[75,-29],[78,28]]
      :checkpoint===1?[[-159,-46],[-175,51]]
      :this.groundRoute?[[43,-17],[43,17]]
        :[[this.site.ship.position.x-21,this.leftWingPilot?0:-12],[this.site.ship.position.x-21,12]];
    this.ikaru=this.unit('ally',...pair[0],true,'blue',{name:this.leftWingPilot?'蒼焰':'斑鳩',tanks:true});
    this.hayabusa=this.unit('ally',...pair[1],true,'blue',{name:'白隼',aggressors:true});
    for(const [i,a] of this.allies.entries()) {
      if(!checkpoint&&!this.groundRoute)a.pos.y=LANDING.deck+this.site.ship.position.y;
      a.ap=a.maxAP=6000;
      a.weapon={...a.weapon,speed:26,cool:i===0?1.34:1.17,damage:i===0?390:300};
      a.cool=.35+i*.19;
      a.goal.copy(a.pos);
      a.mech.animate(1/60,{...a.pose,torsoYaw:a.face});
    }
  }

  begin() {
    const C=this.C;
    if(!this.site)this.prepare();
    const checkpoint=this.enc.sec;
    if(!this.ikaru)this.deployAllies(checkpoint);
    if(checkpoint>=3) {
      if(this.approach==='column')this.deployArmor(this.C.cp.x,this.C.cp.z);
      this.nextBase();return;
    }
    if(checkpoint===2) { this.enterYard(false);return; }
    if(checkpoint===1) {
      if(this.groundRoute&&this.lane)this.holdJunction(false);
      else this.enterSeawall(false);
      return;
    }
    if(this.groundRoute){this.takeQuay();return;}
    this.phase='inbound';
    const guard=this.unit('grunt',-224,21,false,'beach');
    // The flank gun must be visible over the low port rail while the bow gate is raised.
    const cannon=this.unit('heavy',-179,this.leftWingPilot?-112:-44,false,'beach');
    const tank=this.unit('tank',-195,59,false,'beach');
    cannon.entity.ap=cannon.entity.apMax=5600;
    cannon.entity.label='岸防重裝機'; guard.entity.label='灘岸反應機';
    tank.entity.ap=tank.entity.apMax=1750;
    this.defenders=[cannon,guard,tank];
    this.shoreCannon=cannon;
    this.order(guard,[-250,20],[-246,38]);
    this.order(tank,[-219,61],[-226,60]);
    C.say('神戶外港・登陸','斑鳩、白隼，與蒼焰同艇進場',3,'cy');
  }

  waypoint(x,z) {
    this.marker=this.point(x,z);
    this.marker.y+=13;
  }

  enterBeach() {
    this.phase='beach';
    this.waypoint(-203,-1);
    this.ikaru.mech.motion.signalAdvance();
    this.order(this.ikaru,[-324,-14],[-274,-21],[-230,-16]);
    this.order(this.hayabusa,[-324,13],[-268,24],[-230,18]);
    this.C.say('第一波・跳板放下','穿過濕灘，擊破岸防火力',2.6,'cy');
    this.C.lines([['三號艇','我看得到你們的跳板。岸砲還在，我這一列靠不進去。'],['斑鳩','蒼焰，左前方那台重裝機。讓後面的艇也能上岸。']],true,2.7);
  }

  // Replace the original four beach waves, keeping the same reinforcement
  // pool and checkpoint budget. Advance along the quay, turn down the chosen
  // service road, then break back through the centre into the container yard.
  takeQuay() {
    this.lane=this.groundRoute;
    this.phase='quay';
    this.waypoint(75,0);
    this.ikaru.mech.motion.signalAdvance();
    this.order(this.ikaru,[72,-26]);this.order(this.hayabusa,[74,29]);
    const leader=this.unit('heavy',184,0,false,this.phase);
    const screen=this.unit('grunt',124,17,false,this.phase);
    const tank=this.unit('tank',139,-27,false,this.phase);
    leader.entity.label='外港守備隊長';leader.entity.ap=leader.entity.apMax=5600;
    this.defenders=[leader,screen,tank];
    this.order(screen,[96,8]);this.order(tank,[109,-22]);this.order(leader,[151,0]);
    const north=this.lane==='left';
    this.C.say('第一波・外港聯絡道',north?'艦隊已接通，北側攔截機遭壓制':'車庫已封鎖，南側戰車無法出動',3,'cy');
    this.C.lines([['先遣隊','聯絡道打開了。機甲部隊可以直達港區。'],['白隼',north?'三號艇到了，艦隊會幫忙掩護。':'車庫門關了，我們從南側繞過去！']],true,2.6);
  }
  flankQuay() {
    this.phase='flank';
    const s=this.lane==='left'?-1:1;
    this.waypoint(79,s*69);
    this.order(this.ikaru,[75,-41],[79,-74]);this.order(this.hayabusa,[70,38],[82,68]);
    const escort=this.unit('grunt',146,s*96,false,this.phase);
    const fast=this.unit('brawler',173,-s*85,false,this.phase);
    const gun=this.unit('heavy',224,s*27,false,this.phase);
    this.order(escort,[112,s*93]);this.order(fast,[110,-s*90],[71,-s*57]);
    this.order(gun,[171,s*22]);
    this.defenders=[escort,fast,gun];
    this.platoon('grunt tank grunt',[211,s*95],this.phase,[112,s*95]);
    this.platoon('brawler grunt tank',[186,-s*91],this.phase,[109,-s*87]);
    this.C.say('第二波・貨櫃夾擊',s<0?'沿北側車道繞過掩體，白隼掩護南路':'沿南側車道前進，斑鳩接應北路',3,'am');
  }
  holdJunction(save=true) {
    this.phase='junction';this.enc.sec=1;
    const s=this.lane==='left'?-1:1;
    this.waypoint(128,s*89);
    if(save)this.checkpoint(1,79,s*70);
    this.regroup();
    this.order(this.ikaru,[78,-87],[127,-89]);this.order(this.hayabusa,[77,87],[129,88]);
    const a=this.unit('grunt',221,s*95,false,this.phase);
    const b=this.unit('tank',232,s*85,false,this.phase);
    const reserve=this.unit(s<0?'tank':'brawler',196,-s*22,false,this.phase);
    this.order(a,[166,s*90]);this.order(b,[194,s*91]);
    this.order(reserve,[139,2],[132,s*41]);
    this.defenders=[a,b,reserve];
    this.C.say('第三波・突破港區岔路',s<0?'北路少了攔截機，當心中路的戰車':'南側戰車被攔住了，注意中路的突擊機',3,'am');
  }
  turnInland() {
    this.phase='inland';
    this.waypoint(134,1);
    this.order(this.ikaru,[132,-53],[136,-20]);this.order(this.hayabusa,[134,49],[137,23]);
    const guard=this.unit('grunt',217,12,false,this.phase);
    const other=this.unit(this.lane==='left'?'brawler':'tank',236,-3,false,this.phase);
    this.order(guard,[170,7]);this.order(other,[194,-22]);
    this.defenders=[guard,other];
    this.platoon('grunt tank brawler',[253,1],this.phase,[180,3]);
    this.C.say('第四波・往內港轉進','從貨櫃間切回中央車道，與雙翼會合',3,'cy');
  }

  // The north relay lets the fleet cover the inner harbour. Split the visual
  // trajectory at the crest so the raised seawall still blocks direct fire.
  relayFire(dt) {
    if(this.relayShot){
      const shot=this.relayShot;
      shot.delay-=dt;
      if(shot.delay>0)return;
      this.relayShot=null;
      if(this.shots.length>=14||!this.canFight(shot.target))return;
      const end=shot.target.pos.clone();end.y+=shot.target.vehicle?2.3:11;
      const from=shot.crest;
      if(this.C.world.raycast(from,end,null)>=0)return;
      this.C.fx.shellTracer(from,end,255);
      this.shots.push({from,end,target:shot.target,shell:true,t:from.distanceTo(end)/255,damage:820,actor:this.escortGun});
      this.actualShots.ally++;
      return;
    }
    if(this.clock<this.escortNext||!this.escortRounds)return;
    const target=this.foes.find(a=>this.canFight(a));
    if(!target)return;
    const from=this.site.flotilla.position.clone();from.x-=29;from.z-=82;from.y+=7.2;
    const crest=this.point(-62,-36);crest.y+=76;
    this.C.fx.shellTracer(from,crest,255);this.C.audio.cannon(from);
    this.relayShot={target,crest,delay:from.distanceTo(crest)/255};
    this.escortRounds--;this.escortNext=this.clock+3.2;
  }

  escortFire() {
    if(!this.site.fleetReleased){
      const e=this.shoreCannon.entity;
      if(!e.dead && !(this.leftWingPilot && e.components?.cannon?.disabled))return;
      this.site.fleetReleased=true;
      this.C.lines([['三號艇','岸砲停了！全隊跟上。白隼，你右邊那條灘我看得到。']],true,3);
    }
    if(this.site.fleetRun<.16||!this.escortRounds||this.clock<this.escortNext||this.shots.length>=14)return;
    this.escortNext=this.clock+.7;
    const north=this.escortRounds%2===0;
    const from=this.site.flotilla.position.clone();
    from.x+=north?-29:-7;from.y+=7.2;from.z+=north?-82:89;
    for(const target of this.foes){
      if(!this.canFight(target))continue;
      const end=target.pos.clone();end.y+=target.vehicle?2.3:11;
      if(this.C.world.raycast(from,end,null)>=0)continue;
      this.C.fx.shellTracer(from,end,255);this.C.audio.cannon(from);
      this.shots.push({from,end,target,shell:true,t:from.distanceTo(end)/255,damage:820,actor:this.escortGun});
      this.actualShots.ally++;
      this.escortRounds--;this.escortNext=this.clock+2.8;
      break;
    }
  }

  shoreCleared() {
    return cleared(this.defenders)&&!this.reinforcements.pending.length&&
      !this.foes.some(a=>a.post===this.phase&&this.canFight(a));
  }

  checkpoint(sec,x,z) {
    const C=this.C;
    if(C.cp?.sec===sec)return;
    C.cp={sec,x,z,yaw:Math.PI/2,groundRoute:this.groundRoute,lane:this.lane,stats:{...C.stats},used:0};
    C.player.ap=Math.min(C.player.apMax,C.player.ap+1850);
    C.rifle.ammo=C.rifle.mag; C.rifle.reload=-1;
    C.note('檢查點・重整彈藥','gr');
  }

  regroup() {
    for(const a of this.allies) {
      if(a.fallback)a.ap=Math.ceil(a.maxAP*.57);
      a.fallback=false;
    }
  }

  beachCounter() {
    this.phase='beachCounter';
    this.waypoint(-167,-9);
    this.order(this.ikaru,[-220,-24],[-181,-31]);
    this.order(this.hayabusa,[-218,24],[-176,38]);
    const left=this.unit('grunt',-155,-81,false,'beachCounter');
    const right=this.unit('brawler',-139,67,false,'beachCounter');
    const gun=this.unit('heavy',-123,-18,false,'beachCounter');
    left.entity.label='灘岸側擊機';right.entity.label='岸防快速反應機';gun.entity.label='岸防預備隊';
    this.order(left,[-183,-66],[-201,-52]);this.order(right,[-158,54],[-193,49]);
    this.order(gun,[-143,-14]);
    this.defenders=[left,right,gun];
    this.platoon('grunt tank grunt',[-126,-85],this.phase,[-189,-53]);
    this.platoon('brawler grunt tank',[-113,86],this.phase,[-171,42]);
    this.C.say('第二波・灘岸反擊','敵機正在兩側出現，與僚機一起清出前路',3,'am');
  }

  retire(positions) {
    for(const e of this.foes) if(this.canFight(e)){
      const z=e.pos.z<0?LANDING.northGap:LANDING.southGap;
      e.leave=true;e.target=null;
      this.order(e,...positions(e,z));
    }
  }

  enterSeawall(save=true) {
    this.phase='seawall';
    this.enc.sec=1;
    this.marker=null;
    this.regroup();
    if(save) {
      this.checkpoint(1,-171,0);
      this.retire((e,z)=>[[e.pos.x+32,z],[-85,z],[6,z],[143,z]]);
    }
    this.order(this.ikaru,[-187,-31],[-129,-55],[-75,-61],[-13,-61]);
    this.order(this.hayabusa,[-188,29],[-126,55],[-75,63],[-10,63]);
    const open=this.groundRoute;
    const north=open==='left'?null:this.unit('brawler',-16,-61,false,'seawall');
    const northSupport=this.unit('grunt',9,-78,false,'seawall');
    const south=open==='right'?null:this.unit('tank',-16,63,false,'seawall');
    const southSupport=this.unit('tank',21,62,false,'seawall');
    if(north){
      north.entity.label='左側反擊機';north.entity.ap=north.entity.apMax=3850;
      this.order(north,[-27,-61],[-62,-61]);
    }
    if(south){
      south.entity.label='右側岸防戰車';south.entity.ap=south.entity.apMax=2550;
      this.order(south,[-25,63]);
    }
    this.order(northSupport,[-19,-62]);this.order(southSupport,[4,64]);
    this.wallGuards={left:[north,northSupport].filter(Boolean),right:[south,southSupport].filter(Boolean)};
    if(open){
      const side=open==='left'?'左側北閘':'右側南閘';
      this.wallMarkers[open==='left'?0:1].name=side+'・先遣隊通道';
      this.C.say('第三波・'+side+'已開放','守軍只剩一台，仍可改走另一翼',3,'cy');
      this.C.lines([['先遣隊',side+'已經交給你們了。注意門口的守軍！']],true,3.2);
      return;
    }
    this.C.say('第三波・兩翼破口',this.leftWingPilot?'擊退左側攔截機，替後方登陸艇打開左翼通道':'左側是攔截機，右側是戰車。選一側打穿海堤',3,'cy');
    this.C.lines([[COMMAND,this.leftWingPilot?'斑鳩，左側缺口交給你。蒼焰跟你走，白隼從右側壓上。堤內會合。':'斑鳩從左側攔截機那邊走，白隼去對付右側的戰車。蒼焰，選一側跟上。']],true,3.2);
  }

  crossWall(lane) {
    this.lane=lane;
    this.phase='crossing';
    const z=lanes[lane], lead=lane==='left'?this.ikaru:this.hayabusa;
    this.waypoint(48,z);
    this.retire((e,ez)=>[[Math.max(e.pos.x+24,12),ez],[145,ez]]);
    this.order(lead,[-15,z],[24,z],[66,z*.73]);
    const guard=this.unit('grunt',55,z*.58,false,'crossing');
    const reserve=this.unit(lane==='left'?'brawler':'tank',75,z*1.49,false,'crossing');
    this.order(guard,[35,z*.79],[21,z*.67]);this.order(reserve,[47,z*1.13]);
    this.defenders=[guard,reserve];
    this.platoon(lane==='left'?'brawler grunt brawler':'tank grunt tank',[82,z*1.18],this.phase,[33,z]);
    this.C.say('第四波・海堤後方反擊','擊退內側預備隊，往裝卸區推進',3,'am');
  }

  enterYard(save=true) {
    this.phase='yard';
    this.enc.sec=2;
    this.waypoint(LANDING.yard,4);
    const inland=this.groundRoute&&this.lane;
    const shift=inland?60:0;
    this.regroup();
    if(save) {
      this.checkpoint(2,inland?135:52,6);
      this.retire((e,z)=>[[Math.max(e.pos.x+22,35),z],[191,z],[345,z]]);
    }
    if(inland){
      this.order(this.ikaru,[160,-16],[184,-28]);
      this.order(this.hayabusa,[158,22],[191,29]);
    }else{
      this.order(this.ikaru,[41,-61],[95,-48],[161,-22]);
      this.order(this.hayabusa,[43,65],[96,56],[166,35]);
    }
    const guard=this.unit('heavy',175+shift,-8,false,'yard');
    const screen=this.unit('grunt',151+shift,22,false,'yard');
    const tank=this.unit('tank',195+shift,46,false,'yard');
    this.order(guard,[152,-5]);this.order(screen,[118,18],[136,41]);
    this.order(tank,[160,39]);
    this.defenders=[guard,screen,tank];
    this.platoon('tank grunt heavy',[197+shift,-58],this.phase,[142+shift,-37]);
    this.platoon('brawler grunt',[208+shift,61],this.phase,[156+shift,35]);
    this.C.say('第五波・裝卸區防線','穿過貨櫃通道，打掉鐵獒的前衛',3,'am');
  }

  beginBoss() {
    this.phase='boss';
    this.waypoint(234,4);
    const boss=this.boss=this.unit('heavy',236,4,false,'boss');
    boss.boss=true;
    boss.entity.bossName='鐵獒';
    boss.maxAP=12300; boss.entity.ap=boss.entity.apMax=boss.maxAP;
    boss.weapon={...boss.weapon,damage:750,cool:2.55,range:390,speed:14};
    this.C.boss=boss.entity;
    const screen=this.unit('grunt',204,this.lane==='right'?-52:56,false,'boss');
    this.order(screen,[190,this.lane==='right'?-31:30]);
    this.defenders=[screen];
    this.C.say('第六波・鐵獒迎擊','小心重砲，兩台僚機會分頭牽制',3,'am');
    this.C.lines([[DOG,'都到海堤了？那就讓我看看，你們打算從哪裡過去。']],true,3.5);
  }

  bossReserve() {
    const boss=this.boss;
    boss.shifted=true;
    boss.weapon={...boss.weapon,damage:900,cool:1.65,speed:18};
    this.order(boss,[257,0],[287,-26]);
    const side=this.lane==='right'?-1:1;
    const reserve=this.unit('brawler',267,side*65,false,'boss');
    this.order(reserve,[238,side*47],[204,side*27]);
    this.defenders.push(reserve);
    this.platoon('grunt tank brawler',[269,-side*67],'boss',[215,-side*38]);
    this.C.say('第七波・港區最後反撲','護衛機從側面進場，清出最後通道',3,'am');
    if(!boss.entity.dead)this.C.lines([[DOG,'主路交給支援組。我換陣地。']],true,2.8);
  }

  enterLink() {
    this.phase='link';this.marker=null;
    this.retire((e,z)=>[[e.pos.x+25,e.pos.z],[361,z]]);
    this.ingress=BREAK_IN.map(({x,z,height,name})=>{
      const position=this.point(x,z);position.y+=height||12;
      return {name,position};
    });
    this.order(this.ikaru,[247,89],[255,144]);
    this.order(this.hayabusa,[273,63],[257,137]);
    this.C.say('鐵獒倒下・選擇進攻路線','沿地面會合裝甲連，或升上橘色吊臂突襲南門',4,'cy');
  }
  deployArmor(x,z) {
    this.armor=this.unit('tank',x,z-8,true,'column');
    this.armor.weapon={...this.armor.weapon,speed:23};
  }
  saveBase(sec,x,z,commandDuel=false) {
    this.setCheckpoint(sec,x,z,0,{groundRoute:this.groundRoute,lane:this.lane,approach:this.approach,secured:[...this.secured],commandDuel});
  }
  advanceLink(p) {
    const [road,crane,gate]=BREAK_IN;
    const above=({x,z,height})=>this.C.player.flying&&p.y-this.C.world.height(x,z)>=height-6&&Math.hypot(p.x-x,p.z-z)<31;
    if(this.phase==='link'&&above(crane)){
      this.phase='overflight';this.marker=this.ingress[2].position;
      this.C.player.en=100;
      this.C.say('岸橋航標已通過','飛越南門偵察天線，從上方干擾基地調度',3,'cy');
      return;
    }
    if(this.phase==='overflight'&&above(gate)){
      this.approach='air';
      this.C.lines([['白隼','南門哨機還在等命令。趁現在切進去，指揮塔也叫不到後備隊了。']],true,3.1);
    }else if(this.phase==='link'&&this.C.player.grounded&&this.nearby(p,[road.x,road.z],24)){
      this.approach='column';
      this.deployArmor(255,109);
      this.C.lines([['第三裝甲連','三號艇的戰車到位了。我們跟你們一路打到指揮塔。']],true,3);
    }else return;
    this.saveBase(3,252,146);
    this.resupply(2400);
    this.nextBase();
  }
  nextBase() {
    const open=BASE_OPS.filter(op=>!this.secured.includes(op.id));
    this.enc.sec=3+this.secured.length;
    if(this.enc.frontExtra?.(this.enc.sec,()=>this.nextBase()))return;
    if(open[0].id==='power'&&open[1]?.id==='motor'){
      this.phase='wings';this.marker=null;
      this.options=open.slice(0,2);
      this.baseMarkers=this.options.map(op=>({name:op.name,position:this.point(...op.point)}));
      this.baseMarkers.forEach(m=>m.position.y+=21);
      this.C.say('機庫兩翼','先斷電可停掉修復，先奪車庫可截斷增援戰車',4,'cy');
    }else this.beginBase(open[0]);
  }
  beginBase(op) {
    const duel=op.id==='hq'&&this.C.cp?.commandDuel;
    const airborne=this.approach==='air'&&op.id==='gate';
    this.phase='base';this.op=op;this.wave=duel?op.waves.length-1:airborne?1:0;this.sideSupport=false;this.bayOpen=false;
    this.boss=null;this.focusTarget=null;this.C.boss=null;
    this.repairAt=this.clock+8;
    const [x,z]=op.point;
    this.waypoint(x,z);
    this.order(this.ikaru,[x-16,z-25],[x-16,z-6]);
    this.order(this.hayabusa,[x+16,z-25],[x+16,z-6]);
    if(this.armor)this.order(this.armor,[x,z-18]);
    this.baseWave();
    if(!duel)this.C.say(op.name,airborne?'首批守衛尚未出動，從上方壓制南門，降落接管':op.hint,3,'cy');
    if(op.id==='hq'&&!duel)this.C.lines([['白隼','我看到指揮塔了。從海上看，它只有一根火柴那麼小。'],['斑鳩','三號艇還在聽。把頻道開著吧。']],true,2.8);
  }
  baseWave() {
    const op=this.op,index=this.wave++;
    const list=op.waves[index].split(' ');
    const [x,z]=op.point, swap=index%2;
    const mid=Math.ceil(list.length/2);
    this.platoon(list.slice(0,mid).join(' '),op.entries[swap],op.id,[x-13,z-8]);
    const second=op.bay&&this.bayOpen?op.bay.inside:[x+13,z+3];
    this.platoon(list.slice(mid).join(' '),op.entries[1-swap],op.id,second);
    if(op.id==='hq'&&this.wave===op.waves.length){
      const boss=this.boss=this.unit('heavy',x,z+19,false,'command');
      boss.boss=true;boss.entity.bossName='基地司令機・白夜';
      boss.maxAP=18500;boss.entity.ap=boss.entity.apMax=boss.maxAP;
      boss.weapon={...boss.weapon,damage:840,cool:2.25,range:405,speed:16};
      this.C.boss=boss.entity;
      this.C.say('司令機・白夜出擊','近衛列隊，司令機正從塔下接近',3,'am');
    }
  }
  // 全隊走過隔牆就關門，退路封住
  sealBehind(p) {
    for(const d of this.site?.seals?.gates??[]) {
      if(d.want||p.z<d.z+26||!d.after.every(id=>this.secured.includes(id)))continue;
      if([...this.allies,this.armor].some(u=>u&&this.canFight(u)&&u.pos.z<d.z+8)&&p.z<d.z+110)continue;
      this.site.seals.close(d);
      for(const u of [...this.allies,this.armor])if(u&&this.canFight(u)&&u.pos.z<d.z+8)u.pos.set(240,this.C.world.height(240,d.z+12),d.z+12);
      this.C.note('隔牆閘門已關閉','cy');
    }
  }
  baseUpdate() {
    const {op}=this,live=this.foes.filter(u=>this.canFight(u));
    const [x,z]=op.point,near=this.nearby(this.C.player.pos,op.point,93);
    if(op.id==='motor'&&!this.secured.includes('power')&&this.clock>=this.repairAt) {
      this.repairAt=this.clock+8;
      const damaged=live.find(u=>u.entity.ap<u.entity.apMax*.9&&this.nearby(u.pos,op.point,58));
      if(damaged){
        damaged.entity.ap=Math.min(damaged.entity.apMax,damaged.entity.ap+damaged.entity.apMax*.20);
        this.C.note('西翼供電中・守軍裝甲修復','am');
      }
    }
    if(!this.sideSupport&&op.id==='power'&&!this.secured.includes('motor')&&near) {
      this.sideSupport=true;
      this.platoon('tank tank tank',op.entries[1],op.id,[x+18,z-6]);
      this.C.note('東翼車輛庫派出增援','am');
    }
    if(this.boss&&!this.boss.shifted&&this.boss.entity.ap<this.boss.maxAP*.55) {
      this.boss.shifted=true;this.boss.weapon={...this.boss.weapon,cool:1.52};
      this.order(this.boss,[x-29,z+7],[x-34,z-14]);
      if(this.approach==='air')this.C.note('南門干擾仍有效・後備隊未能出動','gr');
      else{
        this.platoon('brawler heavy brawler',op.entries[0],op.id,[x-16,z+3]);
        this.platoon('tank grunt brawler',op.entries[1],op.id,[x+16,z+3]);
      }
      this.regroup();
      this.order(this.ikaru,[x-37,z-20],[x-26,z+2]);
      this.order(this.hayabusa,[x+39,z-13],[x+19,z+12]);
      this.C.say('白夜啟動備用驅動','斑鳩與白隼向指揮塔合流',2.8,'am');
      this.C.lines([['斑鳩','我到塔下了。白隼，還聽得到嗎？'],['白隼','抬頭，我在另一邊。蒼焰，我們三台都到了。']],true,2.5);
    }
    if(this.reinforcements.pending.length)return false;
    if(op.bay&&!this.bayOpen&&this.wave===2&&live.length<=2&&near) {
      this.bayOpen=true;this.site.doors.open(op.id);
      const [ix,iz]=op.bay.inside;
      this.waypoint(ix,iz);
      this.order(this.ikaru,[ix-9,iz+4]);this.order(this.hayabusa,[ix+9,iz]);
      this.C.say('機庫捲門開啟','進入機庫，接管整備架',2.5,'cy');
    }
    const capture=op.bay?op.bay.inside:op.point;
    const beforeDuel=op.id==='hq'&&this.wave===op.waves.length-1;
    if(this.wave<op.waves.length&&near&&live.length<=(beforeDuel?0:2)) {
      if(beforeDuel){
        this.resupply(2200);
        this.saveBase(this.enc.sec,x,z-31,true);
      }
      this.baseWave();this.C.note(op.name+'・第 '+this.wave+' 梯隊','am');
    }else if(this.wave===op.waves.length&&!live.length&&this.nearby(this.C.player.pos,capture,op.bay?14:30)){
      this.secured.push(op.id);
      if(op.id==='hq'){
        this.phase=this.enc.state='done';this.marker=null;
        this.C.lines([['白隼','三號艇，指揮塔聽得見。你們到了嗎？']],true);
        return true;
      }
      this.resupply(2000);
      this.saveBase(3+this.secured.length,x,z);
      if(op.id==='transfer')this.C.lines([['三號艇','剛才同艇的小隊都上岸了。海上看得見你們走過的整條路。']],true,3);
      else if(op.id!=='launch')this.C.lines([['斑鳩',op.name+'已接管。白隼，我們往下一區。']],true,2.5);
      this.nextBase();
    }
    return false;
  }

  pick(actor) {
    const boss=this.focusTarget;
    if(actor.friendly && boss && this.canFight(boss) && actor.pos.distanceTo(boss.pos)<actor.weapon.range){
      const from=actor.pos.clone(),to=boss.pos.clone();from.y+=11;to.y+=11;
      if(this.C.world.raycast(from,to,null)<0)return boss;
    }
    return super.pick(actor);
  }
  react(actor) {
    if(actor.kind==='brawler'&&actor.post==='seawall'&&!actor.leave&&actor.target&&actor.target.pos.z<-33) {
      actor.goal.copy(this.point(clamp(actor.target.pos.x+36,-100,-14),lanes.left));
    }

  }

  idle(dt) { this.stepBattle(dt); }   // 加場戰期間：僚機照常跟著打
  update(dt) {
    const p=this.C.player.pos;
    if(this.phase==='beach'||this.phase==='beachCounter'||(this.leftWingPilot&&this.shoreCannon&&!this.ashore))this.escortFire();
    if(this.leftWingPilot && this.boss?.entity.components?.booster?.disabled && !this.boss.entity.dead && !this.focusTarget){
      this.focusTarget=this.boss;
      this.C.lines([['白隼','推進器停了！蒼焰跟我一起，集中射擊。']],true,2.5);
    }
    if(this.relayShot||this.lane==='left'&&(this.phase==='quay'||this.phase==='flank'))this.relayFire(dt);
    const side=this.lane==='left'?-1:1;
    if(this.phase==='quay'&&p.x>54&&this.shoreCleared())this.flankQuay();
    else if(this.phase==='flank'&&p.x>48&&p.z*side>36&&this.shoreCleared())this.holdJunction();
    else if(this.phase==='junction'&&p.x>110&&p.z*side>53&&this.shoreCleared())this.turnInland();
    else if(this.phase==='inland'&&p.x>102&&Math.abs(p.z)<36&&this.shoreCleared())this.enterYard();
    else if(this.phase==='beach'&&p.x>-261&&Math.abs(p.z)<115&&cleared(this.defenders))this.beachCounter();
    else if(this.phase==='beachCounter'&&p.x>-212&&this.shoreCleared())this.enterSeawall();
    else if(this.phase==='seawall'&&p.x>-78){
      const lane=p.z<0?'left':'right';
      if((!this.leftWingPilot||lane==='left')&&Math.abs(p.z-lanes[lane])<29&&cleared(this.wallGuards[lane]))this.crossWall(lane);
    } else if(this.phase==='crossing'&&p.x>20&&Math.abs(p.z)<116&&this.shoreCleared())this.enterYard();
    else if(this.phase==='yard'&&p.x>(this.groundRoute?178:91)&&Math.abs(p.z)<116&&this.shoreCleared())this.beginBoss();
    if(this.phase==='boss'&&!this.boss.shifted&&this.boss.entity.ap<this.boss.maxAP*.55)this.bossReserve();
    if(this.phase==='boss'&&this.boss.entity.dead&&this.shoreCleared())this.enterLink();
    if(this.phase==='wings'||this.phase==='base')this.sealBehind(p);
    if(this.phase==='link'||this.phase==='overflight')this.advanceLink(p);
    else if(this.phase==='wings') {
      for(const op of this.options)if(this.nearby(p,op.point,70)){this.beginBase(op);break;}
    } else if(this.phase==='base'&&this.baseUpdate())return true;
    this.stepBattle(dt);
    return false;
  }

  get objective() {
    if(this.phase==='inbound')return {title:'近岸登陸',hint:this.leftWingPilot?'開鏡射擊岸防重裝肩砲，可提前放行第二列':'可瞄準與開火，準備跨過跳板'};
    if(this.phase==='ramp')return {title:'接岸',hint:'艏部跳板正在下降'};
    if(this.phase==='quay')return {title:'接應先遣隊',hint:'突破聯絡道口的外港守備隊'};
    if(this.phase==='flank')return {title:'貨櫃夾擊',hint:this.lane==='left'?'擊退反擊部隊，轉進北側車道':'擊退反擊部隊，轉進南側車道'};
    if(this.phase==='junction')return {title:'突破港區岔路',hint:'沿側道向前，打穿第一排貨櫃後方的防線'};
    if(this.phase==='inland')return {title:'往內港轉進',hint:'穿過貨櫃間的缺口，回到中央車道'};
    if(this.phase==='beach')return {title:'為第二列登陸艇開路',hint:this.site.fleetReleased?'艇隊正在靠岸，清除灘頭守軍':(this.leftWingPilot?'擊破肩砲或重裝機，讓艇隊駛入':'擊破左前方的岸防重裝機，讓艇隊駛入')};
    if(this.phase==='beachCounter')return {title:'灘岸反擊',hint:'擊退第二線的預備隊，往海堤靠近'};
    if(this.phase==='seawall'&&this.leftWingPilot)return {title:'打開左翼通道',hint:'擊破左側攔截機，與蒼焰穿過缺口'};
    if(this.phase==='seawall'&&this.groundRoute)return {title:this.groundRoute==='left'?'左側北閘已開放':'右側南閘已開放',hint:'先遣隊已清出通道，擊退守軍後穿越海堤'};
    if(this.phase==='seawall')return {title:'選一側突破海堤',hint:'左側攔截機　／　右側岸防戰車'};
    if(this.phase==='crossing')return {title:'海堤內側反擊',hint:'清掉缺口後方的預備隊'};
    if(this.phase==='yard')return {title:'攻入外港裝卸區',hint:'擊破鐵獒的前衛再往前推'};
    if(this.phase==='boss')return {title:'奪回外港裝卸區',hint:this.leftWingPilot?'擊破鐵獒推進器，讓蒼焰與白隼集火':'擊退鐵獒和護衛機'};
    if(this.phase==='link')return {title:'進攻基地・選擇路線',hint:'走聯絡道帶戰車同行，或起飛到橘色岸橋上方，截斷敵軍增援'};
    if(this.phase==='overflight')return {title:'空中突襲・飛越南門',hint:'維持飛行，從橘色天線上方越過圍牆，高度至少 40 公尺'};
    if(this.phase==='wings')return {title:'選擇先奪取的設施',hint:'西翼供電所支援裝甲修復，東翼車輛庫派出增援'};
    if(this.phase==='base')return {title:'機甲基地 '+(this.secured.length+1)+'/8　'+this.op.name,hint:(this.bayOpen?'進入已開門的機庫，清除守軍並接管整備架':this.op.hint)+'　'+this.wave+'/'+this.op.waves.length};
    return null;
  }

  get waypoints() {
    if(this.phase==='seawall')return this.leftWingPilot?[this.wallMarkers[0]]:this.wallMarkers;
    if(this.phase==='link')return this.ingress.slice(0,2);
    if(this.phase==='overflight')return [this.ingress[2]];
    if(this.phase==='wings')return this.baseMarkers;
    if(this.phase==='base'&&this.wave>=this.op.waves.length-(this.op.id==='hq'?1:0))return this.lastDefenders();
    return ['quay','flank','junction','inland','beachCounter','crossing','yard','boss'].includes(this.phase)?this.lastDefenders():[];
  }
  get scorePart() {
    if(this.phase==='idle'&&this.C.cp?.commandDuel)return 4;
    if(this.op?.id==='hq'&&(this.boss||this.phase==='done'))return 4;
    if(this.phase==='link'||this.phase==='overflight'||this.phase==='wings')return 2;
    if(this.enc.sec>=3)return 3;
    if(this.enc.sec||this.ashore)return 1;
    return 0;
  }
  // 兩台僚機沿用 Combat 的雷達標記。
  radar(out) {
    if(this.armor&&this.canFight(this.armor))out.push({x:this.armor.pos.x,z:this.armor.pos.z,kind:'ally'});
  }
}
