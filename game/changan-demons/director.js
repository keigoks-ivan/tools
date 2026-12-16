import { requiredHero } from './deployment.js';
import { streets } from './streets.js';
import { Arena } from '../2d/combat.js?v=20261002j';
import { profile as trained, earn } from './growth.js';
import { regions } from './regions.js';
import { Mastery } from './mastery.js';
import { begin, advance, press, release, withhold } from './finale.js';
import { separate, surround, toss, flight, strain, chipOf, recoverStance, exposed, assault, daunt } from './melee.js';

export const X=x=>(x-640)/60, Z=y=>(y-500)/60;
const u=x=>640+x*60, v=z=>500+z*60;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const moveTo=(unit,p)=>{unit.x=u(p.x);unit.y=v(p.z)};
export const point=unit=>({x:X(unit.x),z:Z(unit.y),y:unit.ground||0});

export class Battle extends Arena {
  constructor(region,world,save,small=false,stage=region){
    const fixed=requiredHero(save,stage);
    const [w,e,n,s]=world.bounds;
    super({director:true,warriorMode:true,musou:true,jump:true,musouFlurry:true,
      maxAttackers:3,heroProfile:trained(save,fixed||save.hero),
      bounds:{minX:u(w),maxX:u(e),minY:v(n),maxY:v(s)}});
    this.fixedHero=fixed;
    this.area=region;
    this.world=world;
    this.routes=streets(world,region.id==='pingkang'?.38:region.id==='market'?.63:1);
    this.routeAt=0;
    this.save=save;
    this.earned=0;
    this.limit=small?52:96;
    // Story squads are written as patrol sizes. The field fills them out to a crowd.
    this.horde={pingkang:1.4,qujiang:1.2}[region.id]||1.8;
    this.size=region.count;
    this.falls=[];
    this.nextDaunt=0;
    this.gainAt=this.gains=0;
    this.mounted=false;
    this.locked=null;
    this.hazards=[];
    this.allies=[];
    this.patrol=12;
    this.lastHit=-10;
    this.streak=0;
    this.riposte=null;
    this.nextRiposte=0;
    this.started=false;
    this.mastery=new Mastery(this);
    const origin=this.near(...region.start);
    moveTo(this.hero,origin);
    this.hero.ground=world.floor(origin.x,origin.z);
    this.hero.energy=100;
    this.posts=region.flags.map(([x,z],i)=>({...this.near(x,z),label:['壹','貳','參'][i]+'陣',active:false,taken:false}));
    this.throne={...this.near(...region.throne),label:region.boss};
    this.relic=!region.relic||save.relics.includes(region.id)?null:{...this.near(...region.relic),label:'月印'};
    this.hero.facing=Math.atan2(this.posts[0].z-origin.z,this.posts[0].x-origin.x);
    this.routes.update(origin);
    this.arriving=!region.defense&&!region.rush;
    this.drainEvents();
  }

  near(x,z){
    const [w,e,n,s]=this.world.bounds;
    for(let i=0;i<450;i++){
      const r=.4*Math.sqrt(i),a=2.4*i;
      const p={x:clamp(x+r*Math.sin(a),w+.4,e-.4),z:clamp(z+r*Math.cos(a),n+.4,s-.4)};
      if(this.world.pass(p.x,p.z))return p;
    }
    throw new Error('找不到可通行的街道');
  }

  message(text){this._emit('message',{text})}

  change(id){
    if(this.fixedHero)return false;
    const h=this.hero,profile=trained(this.save,id);
    if(h.action==='dead'||this.air||this.attack||this.climbing)return false;
    h.hp=Math.ceil(h.hp*profile.maxHp/h.maxHp);
    h.maxHp=profile.maxHp;
    h.combo=0;
    this.inputBuffer=null;
    this.heroProfile=profile;
    this.save.hero=profile.id;
    this.mastery.refit();
    return true;
  }

  squad(center,count,post=null){
    const h=point(this.hero);
    if(count>3)count=Math.round(count*this.horde);
    for(let i=0;i<count&&this.enemies.length<this.limit;i++){
      const r=1+Math.sqrt(i)*.87,a=2.4*i;
      const p=this.near(center.x+r*Math.sin(a),center.z+r*Math.cos(a));
      const role=i%16===0?'elite':i%5===1?'runner':'grunt';
      const captain=role==='elite',fast=role==='runner';
      const enemy=this.spawn(role,u(p.x),v(p.z),{post,hp:captain?24:fast?7:5,
        guard:captain||this.area.id==='daming'&&i%5===2,evade:fast?.12:0,
        damage:captain?11:6,speed:fast?145:80+this._rand()*32,
        facing:Math.atan2(h.z-p.z,h.x-p.x),ground:this.world.floor(p.x,p.z)});
      enemy.cooldown+=i*.03;
    }
  }

  begin(post){
    if(this.arriving){
      this.arriving=false;
      this.patrol=this.time+12;
    }
    post.active=true;post.alarm=this.time;
    this.squad(post,this.size,post);
    this.message(post.label+'妖兵現身　奪下軍旗');
  }

  alliesStep(){
    for(const ally of this.allies){
      const target=this.enemies.find(e=>distance(point(e),ally)<6&&e.hp>1);
      if(target&&this.time>ally.cast){
        ally.cast=this.time+1.6;
        target.hp=Math.max(1,target.hp-4);
        this.stagger(target,.35);
        this._emit('aid',{ally,target:point(target)});
      }
    }
  }

  // Raiders make for a cart unless the hero is close. Each pulse they strip some cargo.
  raidCart(cart,dt,advance){
    const march=[],hero=point(this.hero);
    for(const e of this.enemies){
      if(e.action!=='chase'||e.engaged||distance(point(e),cart)<2.4||distance(point(e),hero)<3)continue;
      e.ai='external';march.push(e);
    }
    advance();
    for(const e of march){
      delete e.ai;
      const p=point(e);
      e.facing=Math.atan2(cart.z-p.z,cart.x-p.x);
      e.x+=Math.cos(e.facing)*e.speed*dt;e.y+=Math.sin(e.facing)*e.speed*dt;
    }
  }

  stripCart(cart){
    const nearby=this.enemies.filter(e=>e.hp>0&&distance(point(e),cart)<cart.radius);
    if(!nearby.length||this.time<cart.next)return true;
    cart.next=this.time+1.5;
    const pull=cart.pull||3;
    cart.progress=Math.max(0,cart.progress-Math.min(4*pull,pull*nearby.length));
    this._emit('blast',{x:cart.x,z:cart.z,radius:cart.radius});
    if(cart.progress)return true;
    this.state='dead';this._emit('breached',{});
    return false;
  }

  summon(secret=false){
    const end=this.area.id==='hanyuan',p=secret?this.relic:this.throne;
    const strength=end?regions.filter(r=>r.id!==this.area.id&&!this.save.cleared.includes(r.id)).length:0;
    const boss=this.spawn('boss',u(p.x),v(p.z),{hp:secret?220:end?300+strength*45:156,
      damage:secret||end?19:15,armor:true,range:126,speed:104,specialScale:.68,ground:this.world.floor(p.x,p.z)});
    boss.label=secret?'蝕月獸':this.area.boss;
    boss.secret=secret;
    boss.cast=this.time+3;
    if(secret)this.secret=boss;
    else{this.boss=boss;this.started=true}
    this.squad(p,6);
    this.message(boss.label+'　現身');
    this._emit('segment',{index:3});
  }

  curse(boss,p){
    if(boss.hp<boss.maxHp*.52&&!boss.rage&&!boss.calm){
      boss.rage=true;
      boss.speed=155;
      boss.damage+=4;
      this.squad(point(boss),7);
      this.message(boss.label+'　妖力暴走');
    }
    if(boss.cast>this.time||this.riposte?.owner===boss||distance(point(boss),p)>13)return;
    const type=boss.secret?'天罰':this.area.hazard;
    const number=({火陣:3,錢雨:6,幻影:2,暗潮:1,軍令:2,天罰:5,沙暴:4,墨雨:4})[type];
    boss.cast=this.time+(boss.rage?3.5:5);
    if(type==='幻影'||type==='軍令')this.squad(point(boss),3);
    for(let i=0;i<number;i++){
      const angle=i*Math.PI*2/Math.max(1,number-1)+this.time;
      const r=i?3.6:0,x=p.x+Math.sin(angle)*r,z=p.z+Math.cos(angle)*r;
      this.hazards.push({x,z,radius:type==='暗潮'?4.2:type==='錢雨'?1.6:2.15,
        until:this.time+1.35+i*.12,owner:boss});
    }
    this.message(type+'　跳躍或閃避');
  }

  objective(){
    const p=point(this.hero);
    const pending=this.posts.filter(f=>!f.taken);
    if(pending.length)return pending.sort((a,b)=>distance(a,p)-distance(b,p))[0];
    if(this.boss)return {...point(this.boss),label:this.boss.label};
    return this.done?null:this.throne;
  }

  // The combat engine works on a flat plane. Reject hits through eaves and walls.
  clear(a,b){
    if(Math.abs((a.ground||0)-(b.ground||0))>1.9)return false;
    const p=point(a),q=point(b);
    p.y+=1;q.y+=1;
    return this.world.visible(p,q);
  }
  _hurtHero(e){
    if(e.x!==undefined&&!this.clear(e,this.hero))return;
    const damage=e.damage??(e.role==='boss'?18:e.role==='elite'?12:e.role==='runner'?7:9);
    super._hurtHero({...e,damage:Math.max(1,Math.round(damage*(1-this.heroProfile.defense/100)*this.mastery.guard))});
  }

  // A single commander can read two consecutive light hits. Commit to the
  // marked spot and let the normal telegraph animation time the response.
  brace(e){
    if(this.riposte||this.time<this.nextRiposte||e.ai||e.battering||
       e.action!=='chase'||this.time<e.guardRearmUntil||this.hazards.some(z=>z.owner===e))return false;
    if(Math.cos(e.facing)*(this.hero.x-e.x)+Math.sin(e.facing)*(this.hero.y-e.y)<0)return false;
    const previous=e.checkedAt;
    e.checkedAt=this.time;
    if(previous===undefined||this.time-previous>1.6)return false;
    const p=point(this.hero),boss=e.role==='boss',duration=boss?1.02:1.15;
    this.riposte={owner:e,x:p.x,z:p.z,radius:boss?3.1:2.55,duration,until:this.time+duration};
    this.nextRiposte=this.time+(boss?3.35:4.8);
    e.action='telegraph';e.actionTime=0;e.attackResolved=false;
    e.telegraph=duration+(this.stepDt||0);
    this._emit('telegraph',{x:e.x,y:e.y,enemyId:e.id,role:e.role,facing:e.facing,duration});
    if(!boss)this._emit('groundTelegraph',{x:e.x,y:e.y});
    return true;
  }

  resolveRiposte(p){
    const r=this.riposte;
    if(!r)return;
    const e=r.owner;
    if(e.action==='telegraph')return;
    this.riposte=null;
    if(e.action!=='attack')return;
    // Consume the strike once, replacing the ordinary contact check.
    e.attackResolved=true;
    this._emit('blast',{x:r.x,z:r.z,radius:r.radius});
    if(distance(p,r)<r.radius&&this.clear(e,this.hero)){
      const hit=this.hurtHero((e.damage??10)+6,{id:e.id,ground:true});
      if(hit&&e.role==='boss'&&e.hp<e.maxHp*.5){
        this.nextRiposte=this.time+.42;
        e.checkedAt=undefined;
      }
    }
  }

  _startDodge(x,y){
    // The hero cannot be hurt during a musou, so a dodge would only throw the blow away.
    if(this.attack?.flurry&&!this.attack.finished)return;
    const from=point(this.hero);
    super._startDodge(x,y);
    if(this.hero.action==='dodge')this.mastery.dodge(from);
  }

  _startSpecial(){
    // A full gauge in the middle of a musou waits for the blow to land.
    if(this.attack?.flurry&&!this.attack.finished)return;
    super._startSpecial();
    begin(this);
  }
  _advanceFlurry(dt){advance(this,dt)}
  _startAttack(kind,branch){
    super._startAttack(kind,branch);
    this.mastery.attack(this.attack);
  }

  _fireArrows(attack,damage,source,index){
    // Preserve which input released a finisher even if another move is
    // active when the projectile lands.
    const shot={source,kind:attack.kind,counter:attack.counter,finisher:source==='heavy'};
    super._fireArrows(attack,damage,shot,index);
  }

  rewardKill(role){
    // The counter belongs to the battle. Changing heroes cannot reset the rates.
    const base=role==='boss'?100:role==='elite'?16:4;
    const wave=role==='boss'||this.kills<=40?1:this.kills<=100?2:4;
    const gap=this.heroProfile.level-(this.area.rank||6);
    const over=this.fixedHero||gap<4?1:gap<8?2:4;
    earn(this,Math.max(1,Math.floor(base/(wave*over))));
  }

  _damageEnemy(e,damage,hit,push){
    if(e.action==='dead'||!this.clear(e,this.hero))return;
    const move=typeof hit==='string'?this.attack:hit;
    let source=typeof hit==='string'?hit:hit.source;
    const art=source==='art';
    if(!art&&(e.role==='elite'||e.role==='boss')){
      // The last hit of a held light chain also carries the engine's heavy
      // damage tag. A deliberate heavy branch or dodge counter breaks stance.
      const automatic=source==='heavy'&&move?.kind==='attack'&&move.finisher;
      const light=(source==='attack'||automatic)&&!move?.counter;
      if(light&&(this.riposte?.owner===e||source==='attack'&&this.brace(e))){
        this._emit('guard',{x:e.x,y:e.y,enemyId:e.id,damage:0,source,hp:e.hp});
        return;
      }
      if(!light){
        e.checkedAt=undefined;
        if(this.riposte?.owner===e){
          this.riposte=null;
          this.stagger(e,1.15);strain(this,e,1.2);
          this.hero.energy=Math.min(100,this.hero.energy+12);
          this.message('破招　靈力 +12');
          if(move?.counter)source='heavy';
        }
      }
    }
    const before=e.hp,finish=move?.assault||push?.[0]>20;
    const bonus=this.heroProfile.attack/100+(this.support==='hunt'?.15:0)+.04*this.save.relics.length+(this.mounted?.18:0);
    // A first visit also fixes the hero, so the level penalty stops at three.
    const gap=Math.min(this.fixedHero?3:60,Math.max(0,(this.area.rank||1)-this.heroProfile.level));
    let power=Math.ceil(damage*this.mastery.power(e)*bonus/(1+gap*(e.role==='boss'?.16:.06)));
    if(move?.assault===e)power=Math.max(power,Math.ceil(e.maxHp*(e.role==='boss'?.16:.45)));
    power+=this.settling||0;
    const wanted=power,flurry=source==='special'&&this.attack?.flurry&&!this.attack.finished;
    if(flurry)power=withhold(this,e,power);
    this.quiet=art;
    super._damageEnemy(e,e.hpFloor?Math.min(power,before-e.hpFloor):power,source,push);
    this.quiet=false;
    if(e.hp<before||power<wanted){
      if(e.hp===0&&!e.prop)this.rewardKill(e.role);
      this.streak=this.time-this.lastHit>2.3?1:this.streak+1;
      this.lastHit=this.time;
      if(!e.hp&&!e.prop)this.falls.push(this.time);
      if(!e.held&&(!e.hp||e.action==='hit'))toss(this,e,art?hit.lift:move?.assault?'assault':finish?'finish':source,art?hit.from:null);
      if(!art)this.mastery.struck(e,source,!e.hp,move);
      if(move?.assault!==e)strain(this,e,chipOf(source,finish)*(flurry?3/this.attack.swingTimes.length:1));
    }
  }

  _advanceEnemies(dt){
    const at=point(this.hero);
    if(this.time>=this.routeAt){
      this.routes.update(at);
      this.routeAt=this.time+.33;
      for(const e of this.enemies){
        const next=this.routes.toward(point(e),at);
        e.turn=next===at?null:next;
      }
    }
    // Two free runners peel off to the player's shoulders. Once committed
    // they use the same attack slots and warning time as the front line.
    const flank=[],reroute=[],waiting=[];
    for(const e of this.enemies){
      if(flank.length===2)break;
      if(e.role!=='runner'||e.ai||e.turn||e.engaged||e.action!=='chase')continue;
      const here=point(e),d=distance(here,at);
      if(d>3&&d<10)flank.push([e,here]);
    }
    for(const e of this.enemies){
      if(e.ai==='external'||e.action!=='chase')continue;
      if(e.turn){
        reroute.push([e,point(e)]);
        e.engaged=false;
      }else if(e.role!=='boss'&&!flank.some(([f])=>f===e)){
        const d=Math.hypot(e.x-this.hero.x,e.y-this.hero.y);
        if(d<840)waiting.push({e,x:e.x,y:e.y,d});
      }
    }
    this.mastery.lure(dt,()=>super._advanceEnemies(dt));
    surround(this,waiting,dt);
    for(const [i,[e,here]] of flank.entries()){
      if(e.engaged||e.action!=='chase')continue;
      const a=this.hero.facing+(i?2.05:-2.05);
      const x=at.x+Math.cos(a)*2.5-here.x,z=at.z+Math.sin(a)*2.5-here.z;
      const scale=Math.min(1,e.speed*dt/(60*Math.hypot(x,z)));
      e.x=u(here.x+x*scale);e.y=v(here.z+z*scale);
      e.facing=Math.atan2(z,x);
    }
    for(const [e,here] of reroute){
      if(e.action!=='chase')continue;
      const d=distance(e.turn,here),step=Math.min(d,e.speed*dt/60);
      e.facing=Math.atan2(e.turn.z-here.z,e.turn.x-here.x);
      e.x=u(here.x+Math.cos(e.facing)*step);
      e.y=v(here.z+Math.sin(e.facing)*step);
      e.engaged=false;
    }
    separate(this.enemies);
  }

  // The base arena spaces duellists far apart. Crowds are packed after they move.
  _separateEnemies(){}

  // One sweep through a crowd should not refill the whole gauge.
  _gainEnergy(amount){
    if(this.gainAt!==this.time){this.gainAt=this.time;this.gains=0}
    super._gainEnergy(this.gains++<3?amount:amount*.2);
  }

  // A crowd struck at once produces far more events than the arena's own cap.
  _emit(type,values={}){
    // Forms strike often. Only the weapon may stop the clock.
    if(this.quiet&&type==='hitstop')return;
    if(this.events.length===1400)this.events.shift();
    this.events.push({type,...values});
  }

  // Project the simulation back onto the walkable geometry after each short step.
  resolve(unit,old,dt){
    const w=this.world,player=unit===this.hero;
    w.move(old,X(unit.x)-old.x,Z(unit.y)-old.z);
    moveTo(unit,old);
    let floor=w.floor(old.x,old.z);
    if(player&&w.roof&&old.y>0){
      floor=Math.max(floor,w.roof(old.x,old.z,old.y+.46));
      if(old.y>floor+.5){
        this.falling=(this.falling||0)+24*dt;
        floor=Math.max(floor,old.y-this.falling*dt);
      }else this.falling=0;
    }
    unit.ground=floor;
  }

  canLock(e){
    return e.hp>0&&e.action!=='dead'&&!e.intangible&&!e.prop&&
      distance(point(e),point(this.hero))<=30&&this.clear(this.hero,e);
  }

  lock(yaw,cycle=false,halfView=1.15){
    if(this.arriving&&!this.enemies.length)this.begin(this.objective());
    if(this.locked&&!cycle){this.locked=null;return}
    const visible=this.enemies.filter(e=>this.canLock(e));
    if(!visible.length){this.locked=null;return}
    if(cycle&&this.locked){
      const i=visible.indexOf(this.locked);
      this.locked=visible[(i+1)%visible.length]||null;
      return;
    }
    const h=this.hero;
    let best=Infinity;
    this.locked=null;
    for(const e of visible){
      const x=(e.x-h.x)/60,z=(e.y-h.y)/60;
      const angle=Math.atan2(x,-z)-yaw;
      const offset=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)));
      const rank=e.role==='boss'?0:e.role==='elite'?1:2;
      const score=(offset>halfView?180:0)+rank*48+Math.hypot(x,z)+offset*6;
      if(score<best){best=score;this.locked=e}
    }
  }

  // Let the shared combat engine handle movement, cancels and dodge direction.
  // Redirect the wind-up only. Released projectiles and hit ranges stay unchanged.
  _readInput(input){
    super._readInput(input);
    const e=this.locked,h=this.hero;
    if(!e||this.climbing||this.air)return;
    const attack=h.action==='attack'||h.action==='heavy';
    if(attack||h.action==='idle'||h.action==='run'&&!this.mounted){
      h.facing=Math.atan2(e.y-h.y,e.x-h.x);
    }
    if(attack){
      this.moveInput.x=this.moveInput.y=0;
      if(this.attack?.projectile)this.attack.targetId=e.id;
    }
  }

  ride(){
    if(!['idle','run'].includes(this.hero.action)||this.climbing||this.hero.ground>1&&this.world.roof)return;
    this.mounted=!this.mounted;
    this.message(this.mounted?'踏風　騎乘中':'下馬');
  }

  step(dt,input){
    if(this.state!=='play')return;
    const h=this.hero,p=point(h),w=this.world;
    if(input.jump&&this.mounted)this.mounted=false;
    if(input.jump&&w.climb&&!this.climbing&&['idle','run'].includes(h.action)){
      const facing=Math.hypot(input.x,input.y)>.1?Math.atan2(input.y,input.x):h.facing;
      const target=w.climb(p,Math.cos(facing),Math.sin(facing));
      if(target){h.facing=facing;this.climbing={from:p,target,t:0};h.invulnerable=1;this._emit('jump',{duration:.84})}
    }
    if(this.arriving&&!this.enemies.length&&(input.attack||input.heavy||input.special))this.begin(this.objective());
    const old=new Map(this.enemies.map(e=>[e,point(e)]));
    recoverStance(this);
    if(input.heavy&&!this.climbing&&!this.air&&['idle','run','attack','heavy'].includes(h.action)&&!this.attack?.assault){
      const open=exposed(this);
      if(open){assault(this,open);input={}}
    }
    if(this.attack?.assault)input={};
    if(this.attack?.flurry){if(input.attack||input.heavy)press(this)}
    else if(this.enemies.some(e=>e.held))release(this);
    if(this.locked&&!this.canLock(this.locked))this.locked=null;
    super.update(dt,this.climbing?{}:input);
    if(this.climbing){
      const c=this.climbing,to=c.target;
      c.t=Math.min(1,c.t+dt/.84);
      const a=c.t*c.t*(3-2*c.t),b=c.from;
      moveTo(h,{x:b.x+(to.x-b.x)*a,z:b.z+(to.z-b.z)*a});
      h.ground=b.y+(to.y-b.y)*a+Math.sin(c.t*Math.PI)*1.2;
      if(c.t===1)this.climbing=null;
    }else{
      if(this.mounted&&h.action==='run'){
        h.x+=1.25*(h.x-u(p.x));h.y+=1.25*(h.y-v(p.z));
      }
      // Leave space for the two silhouettes when a locked combo advances.
      // Keep inside the opponent's reach and still resolve against the street.
      if(this.locked?.hp>0&&['attack','heavy','run'].includes(h.action)){
        const e=this.locked,dx=h.x-e.x,dy=h.y-e.y,d=Math.hypot(dx,dy);
        const gap=Math.min(.88*e.range,this.mounted?122:78);
        if(d<gap){
          const angle=d>.01?Math.atan2(dy,dx):h.facing+Math.PI;
          h.x=e.x+gap*Math.cos(angle);h.y=e.y+gap*Math.sin(angle);
        }
      }
      this.resolve(h,p,dt);
    }
    flight(this,dt);
    daunt(this);
    for(const e of this.enemies)this.resolve(e,old.get(e),dt);
    if(this.locked&&(this.state!=='play'||!this.enemies.includes(this.locked)||!this.canLock(this.locked)))this.locked=null;
    const at=point(h);
    if(this.time-this.lastHit>2.3)this.streak=0;
    const fallen=this.kills-(this.lastKills||0);
    if(fallen){
      const healing=this.area.rush?Math.floor(this.kills/3)-Math.floor((this.lastKills||0)/3):fallen;
      this.lastKills=this.kills;
      this.save.kills+=fallen;
      h.hp=Math.min(h.maxHp,h.hp+healing);
      this._emit('save',{});
    }
    if(this.state!=='play')return;
    this.resolveRiposte(at);
    this.mastery.step();
    if(this.state==='play')this.encounter(at);
  }

  // A decision waits until the field is won and the last of them has hit the ground.
  routed(past){
    const left=this.enemies.filter(e=>e.hp>0&&!e.prop&&!e.hidden).length;
    // Stragglers behind a wall must not hold up the story for someone who has moved on.
    this.passed=past?this.passed||this.time:0;
    if(this.passed&&this.time-this.passed>7){this.passed=0;return true}
    if(left>(past?6:2)){this.quiet=0;return false}
    this.quiet||=this.time;
    return this.time-this.quiet>1.1;
  }

  hazardsStep(at){
    for(const e of this.enemies)if(e.role==='boss')this.curse(e,at);
    this.hazards=this.hazards.filter(zone=>{
      if(zone.owner.hp<=0)return false;
      if(zone.until>this.time)return true;
      if(distance(at,zone)<zone.radius)this.hurtHero(zone.owner.damage,{ground:true});
      this._emit('blast',{...zone});
      return false;
    });
  }

  encounter(at){
    const h=this.hero,w=this.world;
    const reach=this.area.id==='pingkang'?4.3:this.area.id==='qujiang'?5:7;
    for(const post of this.posts){
      if(!post.active&&distance(at,post)<reach)this.begin(post);
      if(post.active&&!post.taken&&!this.enemies.some(e=>e.post===post)){
        post.taken=true;
        if(this.chapter)this._emit('save',{});
        h.energy=100;
        this.allies.push({...post,y:w.floor(post.x,post.z),cast:this.time});
        this.message(post.label+'已收復　援軍抵達');
      }
    }
    if(this.posts.every(f=>f.taken)&&!this.mission&&!this.started&&distance(at,this.throne)<14)this.summon();
    if(!this.chapter&&this.save.relics.length===regions.length&&!this.save.secret&&!this.secret&&!this.relic&&this.area.id==='market'){
      this.relic={...this.near(...this.area.relic),label:'蝕月獸'};
    }
    if(this.relic&&distance(at,this.relic)<1.8){
      if(!this.save.relics.includes(this.area.id))this.save.relics.push(this.area.id);
      h.hp=h.maxHp;
      this.message('月印入手　全隊傷害提升');
      if(!this.chapter&&this.save.relics.length===regions.length&&!this.save.secret)this.summon(true);
      this.relic=null;
      this._emit('save',{});
    }
    this.alliesStep();
    this.hazardsStep(at);
    if(this.boss?.hp===0){
      this.done=true;
      this.boss=null;
      if(!this.save.cleared.includes(this.area.id))this.save.cleared.push(this.area.id);
      this._emit('save',{});
      this._emit('cleared',{});
    }
    if(this.secret?.hp===0){this.save.secret=true;this.secret=null;this.message('蝕月獸伏誅　月白流雲解鎖');this._emit('save',{})}
    if(!this.arriving&&!this.mission&&this.time>this.patrol){
      this.patrol=this.time+16;
      if(this.enemies.length<12){
        const a=h.facing+this._rand()-.5;
        this.squad(this.near(at.x+Math.cos(a)*9,at.z+Math.sin(a)*9),this.done?12:7);
        this.message('妖兵來襲');
      }
    }
  }
}
