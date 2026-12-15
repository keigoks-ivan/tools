import { X,Z,point,distance } from './director.js';
import { equipped } from './forms.js';
import { strain } from './melee.js';

const {PI,cos,sin,atan2,max,min,hypot}=Math;
// Scripted figures keep their own rules: impostors, seals, couriers and shield walls.
const fair=e=>e.hp>0&&!e.intangible&&!e.prop&&!e.guise&&!e.hidden&&!e.ghost&&e.ai!=='external';

export class Mastery {
  constructor(battle){this.b=battle;this.refit()}

  refit(){
    const p=this.b.heroProfile,before=this.hero===p.id?this.list:null;
    this.hero=p.id;
    this.list=equipped(this.b.save,p.id,p.level);
    const same=before&&before.length===this.list.length&&before.every((f,i)=>f===this.list[i]);
    if(!same){
      this.queue=[];this.echoes=[];this.decoy=this.ward=this.dash=null;
      this.count=this.fallen=this.chain=0;this.ready=false;
      this.next=0;this.lastDodge=-9;
    }
    return before?this.list.find(f=>!before.includes(f)):null;
  }
  has(id){return this.list.some(f=>f.id===id)}
  after(seconds,run){this.queue.push({at:this.b.time+seconds,run})}
  show(form,p,radius,more){this.b._emit('form',{form,x:p.x,z:p.z,radius,...more})}

  // A blow that comes from the form rather than the weapon.
  burst(form,p,radius,damage,{lift='heavy',crack=0,stun=0}={}){
    const b=this.b;
    let n=0;
    for(const e of [...b.enemies]){
      if(!fair(e)||distance(point(e),p)>radius)continue;
      n++;
      b._damageEnemy(e,damage,{source:'art',lift,from:p},[0,0]);
      if(!e.hp)continue;
      if(crack)strain(b,e,crack);
      if(stun&&!(e.broken>b.time))b.stagger(e,e.role==='boss'?stun*.4:stun);
    }
    this.show(form,p,radius,{hits:n});
    return n;
  }

  dodge(from){
    const b=this.b,h=b.hero;
    if(this.has('echo')){
      const echo={...from,born:b.time,until:b.time+.5,facing:h.facing};
      this.echoes.push(echo);
      this.after(.5,()=>this.burst('echo',echo,3.3,9));
    }
    if(this.has('rebound')&&this.threat(from)){
      this.burst('rebound',from,4.6,3,{crack:1.6,stun:1.6});
      h.energy=min(100,h.energy+10);
    }
    if(this.has('swallow')){
      this.chain=b.time-this.lastDodge<1.3?this.chain+1:0;
      this.dash={struck:new Set(),last:from};
    }
    if(this.has('decoy')&&!this.decoy&&b.time>=this.next){
      this.next=b.time+4.5;
      const d=this.decoy={...from,born:b.time,until:b.time+2.4};
      this.show('decoySet',d,1);
      this.after(2.4,()=>{if(this.decoy===d)this.decoy=null;this.burst('decoy',d,3.2,9)});
    }
    this.lastDodge=b.time;
  }

  // Only a blow that was really on its way counts as a well-timed dodge.
  threat(p){
    const b=this.b;
    if(b.riposte&&distance(b.riposte,p)<b.riposte.radius)return true;
    if(b.hazards.some(z=>z.until-b.time<.7&&distance(z,p)<z.radius))return true;
    return b.enemies.some(e=>e.hp>0&&(e.action==='telegraph'||e.action==='attack'&&!e.attackResolved)&&
      distance(point(e),p)<(e.range||100)/60+.9);
  }

  attack(move){
    if(!move||move.kind!=='heavy')return;
    const b=this.b,h=b.hero,hit=move.hits.at(-1);
    if(this.has('moon')&&this.ready){
      this.ready=false;this.count=0;
      move.radius*=1.7;move.arc=PI*2;move.damage*=1.7;
      if(move.finisher)move.finisher*=1.7;
      this.after(hit,()=>{this.show('moon',point(h),move.radius/60);if(h.hp>0)h.hp=Math.min(h.maxHp,h.hp+4)});
    }
    if(this.has('rift'))this.after(hit,()=>{
      const p=point(h),a=h.facing;
      for(let i=0;i<4;i++)this.after(.06+i*.075,()=>{
        const q={x:p.x+cos(a)*(3.2+i*2.3),z:p.z+sin(a)*(3.2+i*2.3)};
        this.burst('rift',q,1.75,8,{crack:.5});
      });
    });
    if(this.has('ember'))this.after(hit,()=>this.ignite());
    if(this.has('flock'))this.after(hit,()=>this.flock());
  }

  ignite(){
    const b=this.b,p=point(b.hero);
    let gained=0;
    for(const e of [...b.enemies]){
      if(!e.flame||!fair(e)||distance(point(e),p)>10)continue;
      const n=e.flame,q=point(e);
      e.flame=0;gained+=n;
      b._damageEnemy(e,5*n,{source:'art',lift:n>1?'heavy':'attack',from:p},[0,0]);
      if(e.hp)strain(b,e,.2*n);
      this.show('ember',q,.7+.25*n);
    }
    b.hero.energy=min(100,b.hero.energy+min(36,gained*3));
  }

  flock(){
    const b=this.b,p=point(b.hero);
    let pool=b.enemies.filter(e=>fair(e)&&distance(point(e),p)<12&&b.clear(b.hero,e)).map(point);
    for(let i=0;i<3&&pool.length;i++){
      let best=pool[0],most=0;
      for(const q of pool){
        const n=pool.reduce((s,r)=>s+(distance(q,r)<2.1),0);
        if(n>most){most=n;best=q}
      }
      pool=pool.filter(q=>distance(q,best)>2.6);
      this.show('flockAim',best,2.1);
      this.after(.42+i*.13,()=>this.burst('flock',best,2.1,7));
    }
  }

  // Called for the hero's own weapon only.
  struck(e,source,killed,move){
    const b=this.b;
    if(this.has('moon')&&!this.ready&&!move?.assault&&++this.count>=14){
      this.ready=true;this.show('moonReady',point(b.hero),1.4);
    }
    if(this.has('bind')&&e.bound>b.time){
      // A soul taken while bound feeds the next musou. Bosses pay by the blow.
      const gain=killed?7:e.role==='boss'?3:0;
      b.hero.energy=Math.min(100,b.hero.energy+gain);
    }
    if(this.has('wildfire')&&killed&&!e.prop&&++this.fallen%3===0){
      const p=point(e);
      this.after(.12,()=>this.burst('wildfire',p,2.3,7));
    }
    if(this.has('ember')&&source==='attack'&&!killed&&fair(e))e.flame=min(e.role==='boss'?5:3,(e.flame||0)+1);
  }
  // The musou clears the middle. The form pins whoever is still standing further out.
  pin(p){
    const b=this.b;
    let n=0;
    for(const e of b.enemies){
      if(!fair(e)||distance(point(e),p)>11||!b.clear(e,b.hero))continue;
      const seconds=e.role==='boss'?2.4:4;
      if(b.stagger(e,seconds)){e.bound=b.time+seconds;n++}
    }
    this.show('bind',p,11,{hits:n});
  }
  power(e){return e.bound>this.b.time?2:1}
  get guard(){return this.ward?.set?.5:1}

  // Soldiers near a paper figure lose sight of the hero and crowd around it.
  lure(dt,advance){
    const d=this.decoy,march=[];
    if(d)for(const e of this.b.enemies){
      if(e.role==='boss'||e.ai||e.engaged||e.fixed||e.action!=='chase')continue;
      const p=point(e);
      if(distance(p,d)<9&&this.b.clear(e,{x:640+d.x*60,y:500+d.z*60,ground:e.ground})){e.ai='external';march.push(e)}
    }
    advance();
    for(const e of march){
      delete e.ai;
      const p=point(e),far=distance(p,d);
      e.facing=atan2(d.z-p.z,d.x-p.x);
      if(far<1.1)continue;
      e.x+=cos(e.facing)*e.speed*1.15*dt;e.y+=sin(e.facing)*e.speed*1.15*dt;
    }
  }

  step(){
    const b=this.b,h=b.hero,p=point(h);
    if(this.queue.length){
      const due=this.queue.filter(q=>q.at<=b.time);
      if(due.length){this.queue=this.queue.filter(q=>q.at>b.time);for(const q of due)if(b.state==='play')q.run()}
    }
    if(this.has('bind')&&this.casting&&h.action!=='special'&&h.hp>0)this.pin(p);
    this.casting=h.action==='special';
    this.echoes=this.echoes.filter(q=>q.until>b.time);
    if(this.dash){
      if(h.action!=='dodge')this.dash=null;
      else{
        for(const e of [...b.enemies]){
          if(!fair(e)||this.dash.struck.has(e.id)||distance(point(e),p)>1.6)continue;
          this.dash.struck.add(e.id);
          b._damageEnemy(e,6,{source:'art',lift:'attack',from:this.dash.last},[0,0]);
          this.show('swallow',point(e),1,{facing:h.facing});
        }
        // Two more dodges at most, so the hero has to land eventually.
        if(this.dash.struck.size>2&&this.chain<2)h.dodgeCooldown=0;
      }
    }
    if(this.has('bastion')){
      if(!this.ward||b.mounted||distance(this.ward,p)>3)this.ward=b.mounted?null:{x:p.x,z:p.z,since:b.time,next:0,set:false};
      const w=this.ward;
      if(w&&b.time-w.since>1.4&&b.enemies.length){
        if(!w.set){w.set=true;w.next=b.time;this.show('bastionSet',w,3)}
        if(b.time>=w.next){w.next=b.time+1.3;this.burst('bastion',w,3,3,{lift:'heavy',crack:.2,stun:.4})}
      }
    }
    if(this.has('gale')&&h.action==='run'&&!b.mounted&&b.time>=this.next&&b.projectiles.length<60){
      let best=null,reach=9.5;
      for(const e of b.enemies){
        if(!fair(e))continue;
        const d=distance(point(e),p);
        if(d<reach&&b.clear(h,e)){reach=d;best=e}
      }
      if(best){
        this.next=b.time+.36;
        const a=atan2(best.y-h.y,best.x-h.x),shot={id:b.nextProjectileId++,x:h.x+cos(a)*20,y:h.y+sin(a)*20,facing:a,speed:1250,remaining:620,
          width:16,pierce:2,damage:6,source:{source:'art',lift:'attack',from:p},height:0,fxTier:1,struck:new Set()};
        b.projectiles.push(shot);
        b._emit('arrow',{id:shot.id,x:shot.x,y:shot.y,facing:a,speed:shot.speed,range:shot.remaining,pierce:2,height:0,fxTier:1,combo:0,last:true});
      }
    }
  }

  // A short line for the HUD: how close the next one is.
  status(f){
    const b=this.b;
    if(f.id==='moon')return this.ready?1:this.count/14;
    if(f.id==='bastion')return this.ward?min(1,(b.time-this.ward.since)/1.4):0;
    if(f.id==='decoy')return this.decoy?0:min(1,1-(this.next-b.time)/4.5);
    if(f.id==='wildfire')return (this.fallen%3)/2;
    if(f.id==='bind')return b.hero.energy/100;
    return 1;
  }
}
