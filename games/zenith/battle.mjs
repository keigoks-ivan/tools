import {Vector3 as V, Quaternion as Q} from '../../game/lib/three.module.js';

export const missions = [
  {name:['曙光防線','Daybreak'], waves:[4,5,6]},
  {name:['赤沙伏擊','Red Tempest'], waves:[5,6,5,6]},
  {name:['星環封鎖','Ring Blockade'], waves:[5,6,7,3], boss:true},
  {name:['極光追擊','Aurora Run'], waves:[6,7,7,8,7]},
  {name:['日蝕突圍','Total Eclipse'], waves:[6,7,8,7,5], boss:true},
  {name:['天頂決戰','Last Zenith'], waves:[7,8,8,8,8,6], boss:true}
];

const X = new V(1,0,0), Y = new V(0,1,0), Z = new V(0,0,1);
const clamp = (n,a,b) => Math.max(a,Math.min(n,b));
const damp = (a,b,k,dt) => a+(b-a)*(1-Math.exp(-k*dt));
const front = q => new V(0,0,-1).applyQuaternion(q);
const rot = new Q(), inv = new Q();
const fullTurn = Math.PI * 2;
export class Battle {
  constructor(index, emit) {
    this.index=index;
    this.mission=missions[index];
    this.emit=emit;
    this.time=this.wave=this.kills=this.score=this.combo=this.comboTimer=0;
    this.p=new V();
    this.q=new Q();
    this.speed=56;
    this.velocity=new V(0,0,-this.speed);
    this.hp=this.fuel=this.charge=100;
    this.flare=this.perfect=0;
    this.arcs=[];
    this.boost=this.roll=this.rollAge=this.rollWait=this.yaw=this.pitch=this.bank=0;
    this.cooldown=this.shock=this.hurt=this.grace=this.delay=this.hitTime=this.dry=0;
    this.shots=[];
    this.foes=[];
    this.outcome='';
    this.nextWave();
  }
  nextWave() {
    this.wave++;
    this.hp=Math.min(100,this.hp+35);
    this.boss=this.mission.boss && this.wave===this.mission.waves.length;
    const count=this.mission.waves[this.wave-1];
    for(let i=0;i<count+Number(!!this.boss);i++){
      const big=i===count;
      const elite=!big && this.index>0 && (i+this.wave)%Math.max(2,6-this.index)===0;
      const sign=i%2===1 ? -1 : 1;
      const dist=big? 495 : 189+i*39+this.wave*8;
      const x=big? .16 : i===0 ? -.046 : sign*(.185+(i%3)*.15);
      const y=big? .13 : i===0 ? .018 : Math.sin(1.27*i+this.wave)*.196;
      const p=new V(x*dist,y*dist,-dist).applyQuaternion(this.q).add(this.p);
      const hp=big ? 72+this.index*7 : (elite?10:5)+Math.floor(this.index*.6);
      const v=new V(sign*(big?13:6),0,big?-4:(i%3===0?-27:26)).applyQuaternion(this.q);
      this.foes.push({p,v,big,elite,hp,max:hp,id:i,dir:sign,seed:i*4.51+this.wave,
        cooldown:1.8+i*.55,burst:0,flash:0,dist,radius:big?22:elite?7:5.7});
    }
    this.emit('wave');
  }
  steer(dt,control) {
    // Flight orientation is unbounded. Bank is cosmetic, so a roll doesn't invert the controls.
    const {x,y,fire,boost,roll}=control;
    if (control.track) this.tracking=true;
    if (x || y) this.tracking=false;
    inv.copy(this.q).invert();
    let best=-Infinity, target=null;
    for(const foe of this.foes) {
      const r=foe.p.clone().sub(this.p).applyQuaternion(inv);
      foe.dist=r.length();
      r.normalize();
      const rank=-r.z - .00032*foe.dist + (foe===this.target?.foe ? .12:0);
      if(rank>best) {
        best=rank;
        target={foe,r};
      }
    }
    this.target=target;
    if (!target || target.r.z < -.996) this.tracking=false;
    const assist=this.tracking || (fire && !x && !y && target && -target.r.z>.936);
    let turn=x, rise=y;
    if(assist && target) {
      const r=target.r;
      turn=clamp(Math.atan2(r.x,-r.z)*3.8,-1,1);
      rise=clamp(Math.asin(clamp(r.y,-1,1))*3.8,-1,1);
    }
    this.yaw=damp(this.yaw,turn,assist?16:9,dt);
    this.pitch=damp(this.pitch,rise,assist?16:9,dt);
    const rate=dt*(1.85-.38*this.boost);
    this.q.multiply(rot.setFromAxisAngle(Y,-this.yaw*rate));
    this.q.multiply(rot.setFromAxisAngle(X,this.pitch*rate)).normalize();
    this.bank=damp(this.bank,-this.yaw*1.04,7.3,dt);
    this.rollWait=Math.max(0,this.rollWait-dt);
    if(roll && !this.rollWait) {
      this.rollAge=.72;
      this.rollSign=roll;
      this.rollWait=2.1;
      this.emit('roll');
    }
    if(this.rollAge>0) {
      this.rollAge=Math.max(0,this.rollAge-dt);
      const t=1-this.rollAge/.72;
      this.roll=-this.rollSign*fullTurn*t*t*(3-2*t);
      this.p.addScaledVector(X.clone().applyQuaternion(this.q),Math.sin(t*Math.PI)*this.rollSign*51*dt);
    } else this.roll=0;
    this.dry=Math.max(0,this.dry-dt);
    const sprint=boost && this.fuel>0 && !this.dry;
    this.fuel=clamp(this.fuel+(sprint?-29:13)*dt,0,100);
    if(this.fuel===0) this.dry=1.8;
    this.boost=damp(this.boost,sprint?1:0,6,dt);
    const near=assist && target && target.foe.dist<(target.foe.big?195:110);
    this.speed=damp(this.speed,(near ? (target.foe.big?12:30) : 58)+this.boost*91,3,dt);
    const forward=front(this.q);
    // Thrust turns the nose first. Momentum briefly carries the jet along
    // its previous heading, especially through a high-speed turn.
    this.velocity.lerp(front(this.q).multiplyScalar(this.speed),1-Math.exp(-dt*(9-3.5*this.boost)));
    this.p.addScaledVector(this.velocity,dt);
    const locked=target && -target.r.z>Math.cos(.105+Math.atan2(target.foe.radius,target.foe.dist)) && target.foe.dist<850;
    if(locked && !this.locked) this.emit('lock');
    this.locked=locked;
    this.cooldown-=dt;
    if(fire && this.cooldown<=0) {
      this.cooldown=.105;
      this.emit('fire');
      const aim=this.p.clone().addScaledVector(forward,260);
      if(locked) {
        const f=target.foe;
        aim.copy(f.p).addScaledVector(f.v,f.dist/740);
      }
      const start=new V(this.side?3.3:-3.3,0,-1.2).applyAxisAngle(new V(0,0,1),this.bank+this.roll).applyQuaternion(this.q).add(this.p);
      this.side=!this.side;
      this.shots.push({p:start,v:aim.sub(start).setLength(740),life:1.25});
    }
  }
  advanceFoe(f,dt) {
    const to=this.p.clone().sub(f.p), dist=to.length();
    to.normalize();
    const phase=this.time*.79+f.seed;
    // A close pass becomes an evasive turn, then a new run at the player.
    const flank=to.clone().cross(Y).normalize();
    const pace=f.big?18:f.elite?56:38;
    const catchup=Math.max(0,Math.min(1,(dist-460)/210));
    const closing=clamp((dist-(f.big ? 240:145))/115,-1,1);
    const desired=to.clone().multiplyScalar(closing*pace+catchup*121)
      .addScaledVector(flank,pace*f.dir*(.52+.27*Math.sin(phase)))
      .addScaledVector(Y,Math.cos(phase*.81)*pace*.32);
    f.v.lerp(desired,1-Math.exp(-dt*(f.big?.67:1.28)));
    f.p.addScaledVector(f.v,dt);
    f.flash=Math.max(0,f.flash-dt);
    f.cooldown-=dt;
    if(f.cooldown<=0 && dist<540 && dist>26) {
      const speed=f.big?215:155+this.index*8;
      const lead=dist/(speed-this.speed*front(this.q).dot(to)*.83);
      const aim=this.p.clone().addScaledVector(front(this.q),this.speed*Math.min(2.2,lead));
      const scatter=f.elite ? 2.8 : 6.6-this.index*.52;
      aim.addScaledVector(flank,Math.cos(phase*5.1)*scatter).addScaledVector(Y,Math.sin(phase*4.3)*scatter*.72);
      this.shots.push({p:f.p.clone(),v:aim.sub(f.p).setLength(speed),enemy:true,life:3.8});
      if(!f.burst) f.burst=(f.big?5:f.elite?3:1);
      f.cooldown=--f.burst>0?.2:(f.big?1.3:3.7-this.index*.25+.57*Math.sin(phase));
    }
  }
  damage() {
    if(this.rollAge>0 || this.grace>0 || this.outcome) return;
    this.hp=Math.max(0,this.hp-9-this.index*.84);
    this.shock=.42;
    this.hurt=3.6;
    this.grace=.89;
    this.combo=0;
    this.emit('damage');
    if(!this.hp) this.outcome='loss';
  }
  strike(foe,p,damage,arc=false){
    foe.hp=Math.max(0,foe.hp-damage);
    foe.flash=.085;
    this.hitTime=.1;
    this.charge=Math.min(100,this.charge+(arc?0:1.8)+(foe.hp?0:4));
    if(foe.hp>0){
      this.emit('hit',p,foe.v);
      return;
    }
    this.kills++;
    this.combo=Math.min(5,this.combo+1);
    this.comboTimer=5;
    this.score+=(foe.big?1500:foe.elite?250:100)*this.combo;
    this.emit('boom',foe.p,foe.v,foe.big,arc);
  }
  salvo(){
    if(this.charge<100 || !this.foes.length) return;
    const fwd=front(this.q);
    const rank=f=>f.p.clone().sub(this.p).normalize().dot(fwd)-.00035*f.dist;
    const targets=this.foes.slice().sort((a,b)=>rank(b)-rank(a)).slice(0,4);
    this.charge=0;
    this.flare=1;
    this.emit('salvo');
    for(let i=0;i<8;i++) {
      const foe=targets[i%targets.length];
      this.arcs.push({foe,i,age:-.049*i,tail:[]});
    }
  }
  advanceArcs(dt){
    for(const arc of this.arcs){
      arc.age+=dt;
      if(arc.age<=0) continue;
      const {i,foe,tail}=arc;
      if(!arc.origin){
        const side=i%2 ? -1 : 1;
        const pair=i>>1;
        const range=clamp(this.p.distanceTo(foe.p),70,350);
        const orient=v=>v.applyAxisAngle(Z,this.bank+this.roll).applyQuaternion(this.q);
        arc.origin=orient(new V(side*4.85,0,1.8)).add(this.p);
        arc.fan=orient(new V(side*(.176+.056*pair),.255-.132*pair,-.34)).multiplyScalar(range).add(this.p);
        arc.curve=orient(new V(side*.082,.26-.112*pair,.16)).multiplyScalar(range);
        arc.duration=.552+.00105*range;
        tail.push({p:arc.origin,t:0});
      }
      if(!arc.done){
        // Retain the previous world-space samples so the ribbon curves
        // through a turn instead of rotating with the player's camera.
        const u=Math.min(1,arc.age/arc.duration), v=1-u;
        const p=arc.origin.clone().multiplyScalar(v*v*v)
          .addScaledVector(arc.fan,3*v*v*u)
          .addScaledVector(foe.p,3*v*u*u+u*u*u)
          .addScaledVector(arc.curve,3*v*u*u);
        tail.push({p,t:arc.age});
        if(u>=1) {
          arc.done=true;
          if(foe.hp>0) this.strike(foe,p,3,true);
        }
      }
      while(tail.length && arc.age-tail[0].t>.37) tail.shift();
    }
    this.arcs=this.arcs.filter(a=>!a.done||a.tail.length);
  }
  advanceShots(dt) {
    this.advanceArcs(dt);
    const delta=new V();
    for(const s of this.shots) {
      s.life-=dt;
      // Use the swept segment so that a bolt cannot skip a small fighter.
      function intersects(p,r) {
        delta.subVectors(p,s.p);
        const t=clamp(delta.dot(s.v)/s.v.lengthSq(),0,dt);
        return delta.addScaledVector(s.v,-t).lengthSq()<=r*r;
      }
      if(s.enemy) {
        if(this.rollAge>0 && intersects(this.p,14)){
          s.life=0;
          if(!this.perfect){
            this.charge=Math.min(100,this.charge+25);
            this.perfect=.93;
            this.emit('evade');
          }
        } else if(intersects(this.p,4.4)) {
          s.life=0;
          this.damage();
        }
      } else {
        for(const f of this.foes) {
          if(f.hp<=0 || !intersects(f.p,f.radius)) continue;
          s.life=0;
          this.strike(f,s.p,1);
          break;
        }
      }
      s.p.addScaledVector(s.v,dt);
    }
    this.foes=this.foes.filter(f=>f.hp>0);
    this.shots=this.shots.filter(s=>s.life>0);
  }
  step(dt,control) {
    if(this.outcome) return;
    this.time+=dt;
    this.comboTimer=Math.max(0,this.comboTimer-dt);
    if(!this.comboTimer) this.combo=0;
    this.shock=Math.max(0,this.shock-dt);
    this.hitTime=Math.max(0,this.hitTime-dt);
    this.grace=Math.max(0,this.grace-dt);
    this.hurt=Math.max(0,this.hurt-dt);
    if(!this.hurt && this.hp<100) this.hp=Math.min(100,this.hp+dt*3.7);
    this.flare=Math.max(0,this.flare-dt);
    this.perfect=Math.max(0,this.perfect-dt);
    this.charge=Math.min(100,this.charge+dt*2.85);
    this.steer(dt,control);
    if(control.salvo) this.salvo();
    for(const f of this.foes) this.advanceFoe(f,dt);
    this.advanceShots(dt);
    if(!this.foes.length && !this.outcome) {
      if(!this.delay) {
        this.delay=2.55;
        this.shots=[];
      }
      this.delay-=dt;
      if(this.delay<=0) {
        this.delay=0;
        if(this.wave===this.mission.waves.length) this.outcome='win';
        else this.nextWave();
      }
    }
  }
}
