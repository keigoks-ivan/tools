import { BattleLine } from './battle-line.mjs?v=10';
import { HILL_LINES, HILL_EXIT, HILL_ALLEY, HILL_VANGUARD, HILL_RAID, HILL_RELIEF, hx } from './hillside-layout.mjs';

const COMMAND='白鷺（指揮所）';
const TANKS='第三裝甲連';
const WAVES=['先遣隊接近','主力下坡','側翼突擊','最後梯隊'];

export class HillsideFront extends BattleLine {
  constructor(combat,encounter) {
    super(combat,encounter);
    this.site=combat.world.hillsideSite;
    this.reinforcements.gap=2.1;
  }
  begin() {
    const {sec}=this.enc, start=this.C.cp;
    const x=start?.x??-550,z=start?.z??10;
    this.route=start?.groundRoute??this.C.groundRoute;
    this.signal=start?.groundSignal;
    this.capacity=this.route==='ridge'?4:3;
    this.integrity=start?.integrity??this.capacity;
    this.wing=this.unit('ally',x-10,z-16,true);
    this.tanks=[this.unit('tank',x+9,z+13,true),this.unit('tank',x-18,z+21,true)];
    if(this.route==='road')this.tanks.push(this.unit('tank',x-30,z+14,true));
    this.site.reset(sec,this.route);
    for(let i=0;i<sec;i++)for(let j=0;j<2;j++)this.site.signal(i,j,true);
    this.startLine(sec);
  }
  startLine(sec) {
    this.enc.sec=sec;
    this.line=HILL_LINES[sec];
    this.phase='deploy';this.echelon=-1;this.boss=null;this.leadPost=null;
    this.posts=this.line.posts.map(([x,z,name],i)=>{
      const position=this.point(x,z);position.y+=16;
      this.site.signal(sec,i,true);
      return {x,z,name,i,breached:false,cut:false,waypoint:{name,position}};
    });
    const [road,path]=this.posts;
    this.order(this.tanks[0],[road.x-10,road.z+6]);
    this.order(this.tanks[1],[path.x-10,path.z-5]);
    if(this.tanks[2])this.order(this.tanks[2],[road.x-29,road.z-7]);
    this.order(this.wing,[path.x-40,path.z+4]);
    this.marker=null;
    if(!sec){
      this.deploy(this.route==='ridge'?path:road);
      if(this.route)this.C.lines([['山麓救援隊',this.route==='ridge'?'居民已上車。醫療組走診所山道，車隊多一格耐久。':'公路打通了。第三輛戰車跟著你們上山。']],true,3);
    }
    else this.C.say(this.line.name,sec===3?'守住北側水塔，纜車就能送來醫療組':'先靠近任一翼接防，斑鳩掩護另一翼',3,'cy');
  }
  deploy(post) {
    this.leadPost=post.i;
    const opposite=this.posts[1-post.i];
    this.order(this.wing,[opposite.x-10,opposite.z+(opposite.i?6:-6)]);
    if(this.enc.sec)this.C.lines([['斑鳩','你守'+post.name+'，我和裝甲連去'+opposite.name+'。']],true,2.2);
    if(this.enc.sec===3&&post.i===1)this.site.dispatchMedics?.();
    this.attack();
  }
  attack() {
    this.phase='line';this.marker=null;this.echelon++;
    const wave=this.echelon;
    const kinds=[HILL_VANGUARD,this.line.reserves,HILL_RAID,HILL_RELIEF][wave];
    const lead=wave===2 ? Number(this.posts[0].waypoint.position.distanceToSquared(this.C.player.pos)<
      this.posts[1].waypoint.position.distanceToSquared(this.C.player.pos)) : (wave+this.leadPost)%2;
    const streetWing=this.enc.sec===1&&wave===1?0:this.enc.sec===1&&wave===2?1:-1;
    if(this.signal==='decoy'&&this.enc.sec===1&&wave===0){
      // The machine drawn away by the siren survived and rejoins the climb.
      this.platoon('grunt',[hx(-119)+23,-5],1,this.line.posts[1],[HILL_ALLEY[2],HILL_ALLEY[1]]);
      this.C.lines([['斑鳩','剛才被警笛引開的那台回來了！它從商店街往診所走。']],true,3);
    }
    for(const lane of [lead,1-lead]){
      const p=this.posts[lane],depth=[204,184,154,211][wave];
      if(lane===streetWing)this.platoon(kinds[lane],[hx(-119)+39,0],lane,[p.x,p.z],[HILL_ALLEY[2],HILL_ALLEY[1]]);
      else if(wave===2&&lane===lead&&this.enc.sec>=2){
        // 突擊隊偵察兩翼後，沿橋間、配水場或林道中央切向主角較遠的一翼。
        this.platoon(kinds[lane],[p.x+depth,0],lane,[p.x,p.z],[[p.x+49,0],[p.x+36,p.z*.72]]);
      }
      else this.platoon(kinds[lane],[p.x+depth,p.z+(lane?-1:1)*(wave===2?28:8)],lane,[p.x,p.z]);
    }
    this.C.say(this.line.name+'・'+WAVES[wave],streetWing>=0?'敵機進入商店街，正往'+this.posts[streetWing].name+'轉進':
      wave===2&&this.enc.sec>=2?'中央出現突擊隊，正轉向'+this.posts[lead].name:this.posts[lead].name+'先接敵，留意另一翼',2.6,'am');
  }
  entryPoint(x,z,kind) {
    // 先找到整台機體都容得下的入口，並留出下坡的第一步。只在增援進場時查詢。
    const w=this.C.world,r=kind==='tank'?2.6:4.2;
    const spot=this.point(x,z);
    for(const side of [0,18,-18])for(let step=0;step<=8;step++){
      const px=Math.min(HILL_EXIT[0]+66,x)-step*7,pz=z+side;
      spot.set(px-7,w.height(px-7,pz),pz);
      if(w.collide(spot,r,spot.y))continue;
      spot.set(px,w.height(px,pz),pz);
      if(!w.collide(spot,r,spot.y))return spot;
    }
    return spot;
  }
  unit(kind,x,z,friendly,post,assignment) {
    if(!friendly){const entry=this.entryPoint(x,z,kind);x=entry.x;z=entry.z;}
    const u=super.unit(kind,x,z,friendly,post,assignment);
    if(!friendly){u.marchSpeed=u.weapon.speed;u.weapon={...u.weapon};}
    if(!friendly&&kind==='heavy'&&this.enc.sec===HILL_LINES.length-1&&this.echelon===3&&!this.boss){
      this.boss=u;u.boss=true;u.maxAP=11200;u.entity.ap=u.entity.apMax=u.maxAP;
      u.entity.bossName='突擊隊長・赤嶺';this.C.boss=u.entity;
    }
    return u;
  }
  pick(actor) {
    const target=super.pick(actor);
    if(this.enc.sec!==1||(!actor.vehicle&&actor.kind!=='heavy'))return target;
    if(target){
      const last=actor.lastSight??=actor.pos.clone();
      last.copy(target.pos);last.y+=target.vehicle?2.3:11;
      const vel=target.player?this.C.player.vel:target.vel;
      if(vel)last.addScaledVector(vel,.34);
      actor.seenAt=this.clock;
      return target;
    }
    if(!actor.lastSight||this.clock-actor.seenAt>4.5)return null;
    // 失去視線後只朝最後看見的位置補射。能命中的必須是眼前實際遮住那條射線的街屋。
    const w=this.C.world,from=this.aim.copy(actor.pos);from.y+=actor.vehicle?2.3:11;
    const t=w.raycast(from,actor.lastSight,null);
    if(t<0||!w.bldAt(this.dir.lerpVectors(from,actor.lastSight,t),.5)?.alley)return null;
    actor.wallTarget??={wall:true,active:true,entity:{},pos:this.point(0,0)};
    actor.wallTarget.pos.copy(actor.lastSight);
    return actor.wallTarget;
  }
  react(a) {
    if(this.phase!=='line'||a.friendly||!this.canFight(a))return;
    const p=this.posts[a.post],convoy=this.site.convoyPosition;
    if(a.boss&&!a.through&&!a.rush&&a.entity.ap<a.maxAP*.52){
      a.rush=true;a.marchSpeed*=1.65;
      const flank=this.posts[1-a.post];
      a.post=flank.i;
      this.order(a,[flank.x+42,(p.z+flank.z)/2],[flank.x,flank.z]);
      this.C.say('赤嶺強行換翼','敵隊長加速直撲'+flank.name+'，攔住它！',3,'rd');
      return;
    }
    a.weapon.speed=a.marchSpeed*(a.entity.stagT>0?.22:a.target&&!a.through?.72:.9);
    if(!a.through&&this.nearby(a.pos,[p.x,p.z],21)){
      a.through=true;a.maneuver=null;
      if(!p.breached)this.C.say(p.name+'被突破','攔下越線敵機，救護車在後方！',3,'rd');
      p.breached=p.cut=true;this.site.signal(this.enc.sec,p.i,false);
      if(this.enc.sec===3&&p.i===1)this.site.cancelMedics?.();
      this.order(a,[convoy.x,convoy.z]);
    }
    if(!a.through||a.struck)return;
    if(!a.maneuver&&Math.hypot(a.goal.x-convoy.x,a.goal.z-convoy.z)>12)this.order(a,[convoy.x,convoy.z]);
    if(!this.nearby(a.pos,[convoy.x,convoy.z],19))return;
    // 進入車列、而且地物沒有隔開，才算實際突入。每個敵人只造成一次損失。
    this.aim.copy(convoy);this.aim.y+=2;
    this.dir.copy(a.pos);this.dir.y+=a.vehicle?2.3:11;
    if(this.C.world.raycast(this.dir,this.aim,null)>=0)return;
    a.struck=true;this.integrity--;
    if(this.integrity>0)this.C.say('救護車遭突入',this.integrity===1?'最後警戒！再被突入一次就會失守':'車列仍能移動，立即截擊後續敵機',3,'rd');
    else {
      this.phase='lost';this.C.phase='done';
      this.C.say('疏散線失守','敵機已切斷車列，傷員無法撤離',4,'rd');
      this.C.events.push({t:2.2,fn:()=>this.C.onEnd(false)});
    }
  }
  pressure() {
    const live=this.foes.filter(a=>this.canFight(a));
    for(const p of this.posts){
      const broken=live.some(a=>a.post===p.i&&a.through&&!a.struck);
      if(p.breached!==broken)this.site.signal(this.enc.sec,p.i,!broken);
      p.breached=broken;
      p.waypoint.name=p.name+(broken?'・追擊越線敵機':'・防線');
    }
    if(this.reinforcements.pending.length)return;
    if(this.echelon<3){
      if(live.length<=2)this.attack();
      return;
    }
    if(live.length)return;
    const sec=this.enc.sec+1;
    if(sec===4&&this.leadPost===1&&!this.posts[1].cut){
      const repaired=this.integrity<(this.capacity??3);
      this.integrity=Math.min(this.capacity??3,this.integrity+1);
      this.C.lines([['醫療組',repaired?'纜車已到站，傷員由我們接手。車隊耐久恢復一格。':'醫療組到站，所有救護車都已通過。']],true,3);
    }
    this.resupply(2100);this.site.advance(sec);
    if(sec===HILL_LINES.length){
      this.phase='evacuate';this.marker=this.point(...HILL_EXIT);this.marker.y+=13;
      this.C.say('敵軍撤退','最後一段已安全，去隧道口接應救護車',3,'gr');
    }else{
      const [x,z]=this.line.posts[0];
      this.setCheckpoint(sec,x-16,z,Math.PI/2,{integrity:this.integrity,...(this.route?{groundRoute:this.route,groundSignal:this.signal}:{})});
      this.C.lines([[TANKS,'這一段守住了。讓救護車先走，我們到下一翼接防。']],true,2.3);
      this.startLine(sec);
    }
  }
  update(dt) {
    if(this.C.dead||this.phase==='lost')return false;
    const planning=this.stepBattle(dt);
    if(this.phase==='deploy'&&planning){
      const post=this.posts.find(p=>this.nearby(this.C.player.pos,[p.x,p.z],45));
      if(post)this.deploy(post);
    }
    else if(this.phase==='line'&&planning)this.pressure();
    if(this.phase==='evacuate'){
      if(this.nearby(this.C.player.pos,HILL_EXIT,39))this.site.advance(HILL_LINES.length+2);
      if(this.site.evacuated){
        this.phase=this.enc.state='done';this.marker=null;
        this.C.lines([[COMMAND,'車隊已過隧道。山腳醫院回報，最後一輛也到了。']],true);
        return true;
      }
    }
    if(planning)this.closeBehind();
    this.site.update(dt);return false;
  }
  // 車隊、友軍和玩家都離開上一段，而且玩家沒有回頭看，落石才封住來路。
  closeBehind() {
    // 車隊晚一段才跟上，所以每次都從頭檢查還沒封的那幾道。
    for(let k=0;k<this.enc.sec;k++)if(this.site.slides?.[k]&&!this.site.slides[k].on)this.closeSlide(k);
  }
  closeSlide(k) {
    const s=this.site.slides[k],P=this.C.player;
    if(P.pos.x<s.x+60||this.site.convoyPosition.x<s.x+30)return;
    if([...this.tanks,this.wing].some(u=>u&&this.canFight(u)&&u.pos.x<s.x+18))return;
    const d=P.pos.x-s.x;
    if(d<420&&-Math.sin(P.yaw)>-.2)return;
    this.site.slide(k,true);
    if(d<420){const at=this.point(s.x,P.pos.z);this.C.fx.dust(at,4);at.y+=3;this.C.fx.explosion(at,1.4);this.C.audio.explosion(at,1);}
  }
  get objective() {
    if(this.phase==='evacuate')return {title:'山麓防線守住了',hint:'到隧道入口接應最後一輛救護車'};
    if(this.phase==='deploy')return {title:this.line.name+'・選擇防區',hint:this.enc.sec===3?'到北側水塔接防並守住不讓敵軍越線，車隊耐久可回復一格':'靠近任一翼燈號，斑鳩會帶戰車守另一翼'};
    if(this.phase!=='line')return null;
    const threat=this.posts.find(p=>p.breached);
    return {title:(this.enc.sec+1)+'/6　'+this.line.name+'　車隊 '+this.integrity+'/'+(this.capacity??3),
      hint:threat?threat.name+'已破，攔下標記敵機':this.enc.sec===3&&this.leadPost===1&&!this.posts[1].cut?'纜車載著醫療組，別讓敵機越過北側水塔':
        this.enc.sec===1&&(this.echelon===1||this.echelon===2)?'敵機穿過商店街，攔截轉角來敵':WAVES[this.echelon]+'　守住公路和山側'};
  }
  get waypoints(){
    if(this.phase==='deploy')return this.posts.map(p=>p.waypoint);
    if(this.phase!=='line')return [];
    const threats=this.foes.filter(a=>this.canFight(a)&&a.through&&!a.struck);
    if(threats.length)return threats.map(a=>({name:'攔截',position:a.pos}));
    const last=this.echelon===3?this.lastDefenders():[];
    return last.length?last.map(p=>({...p,name:p.name==='指揮機'?p.name:'殘存敵軍'})):this.posts.map(p=>p.waypoint);
  }
  radar(out){for(const t of this.tanks??[])if(this.canFight(t))out.push({x:t.pos.x,z:t.pos.z,kind:'ally'});}
}
