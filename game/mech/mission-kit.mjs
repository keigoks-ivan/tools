// 外傳任務共用的骨架：關卡定義帶 front 工廠時，由 encounter.js 建立，取代逐區遭遇戰。
//   legs＝一段一段的任務；每段有 enter／tick／leave，tick 回傳 true 就進下一段並記檢查點。
//   敵機由任務自己駕駛（frontActor），combat.js 只管傷害、擊毀與畫面。
import * as THREE from 'three';

const clamp=THREE.MathUtils.clamp;
export const rand=(a,b)=>a+Math.random()*(b-a);
export const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const _a=V(),_b=V(),_m=V();

export class Mission {
  constructor(C,enc,legs){
    this.C=C;this.enc=enc;this.legs=legs;
    this.leg=clamp(C.cp?.leg??0,0,legs.length-1);
    this.phase='idle';this.t=0;this.clock=0;this.marker=null;
    this.title='';this.hint='';this.gauges=[];this.waypoints=[];
    this.actors=[];
    this.noRing=true;      // 目標只用 HUD 菱形標，地上不畫光圈
  }
  get cur(){return this.legs[this.leg];}
  get objective(){return this.title?{title:this.title,hint:this.hint}:null;}
  prepare(){}
  begin(){
    const C=this.C,D=C.def;
    C.say(`STAGE ${C.stage}　${D.name}`,C.cp?`從檢查點繼續——第 ${this.leg+1}／${this.legs.length} 段`:D.tip,4,'cy');
    C.audio.ui('wave');
    this.phase='play';this.enter(this.leg,true);
  }
  enter(index,first=false){
    this.leg=index;this.t=0;
    const L=this.cur;
    if(L.sec!==undefined)this.enc.sec=L.sec;
    this.enc.fightT=0;
    this.enc.tg=(L.targets||[]).map(name=>this.target(name)).filter(Boolean);
    if(!first)this.C.say(L.name,L.tip,3,L.boss?'am':'cy');
    this.C.lines(L.go);
    this.onEnter?.(L,first);
  }
  target(name){
    const b=this.C.world.blds?.find(o=>o.box.missionTarget===name);
    return b?{name,b,x:b.cx,z:b.cz}:null;
  }
  targetsDown(){return this.enc.tg.every(t=>t.b.st!==0);}
  finishLeg(){
    const L=this.cur,C=this.C;
    this.onLeave?.(L);
    C.lines(L.clear,true);C.audio.ui('confirm');
    if(this.leg+1>=this.legs.length){this.phase='done';this.title='';this.hint='';this.gauges=[];this.enc.state='done';return true;}
    this.resupply(L.heal??.14);
    this.enter(this.leg+1);
    this.checkpoint();
    return false;
  }
  resupply(k){
    const C=this.C,p=C.player,add=Math.floor(Math.min(p.apMax-p.ap,p.apMax*k));
    if(add>0){p.ap+=add;C.stats.healed=(C.stats.healed||0)+add;C.note(`應急修復　AP +${add}`,'gr');}
    for(const key in C.parts)C.parts[key]=Math.min(1,C.parts[key]+.3);
    C.rifle.ammo=C.rifle.mag;C.rifle.reload=-1;p.en=100;
  }
  spot(){const p=this.C.player;return {x:p.pos.x,z:p.pos.z,yaw:p.yaw};}
  checkpoint(extra){
    this.C.cp={sec:this.enc.sec,leg:this.leg,...this.spot(),...extra,stats:JSON.parse(JSON.stringify(this.C.stats)),used:0};
    this.C.note('CHECKPOINT　檢查點','am');
  }
  update(dt){
    if(this.C.dead||this.phase!=='play')return this.phase==='done';
    this.t+=dt;this.clock+=dt;this.enc.fightT+=dt;
    this.actors=this.actors.filter(e=>!e.gone&&!e.dead);
    const over=this.tick(dt,this.cur);
    return over?this.finishLeg():false;
  }
  radar(){}
  // 高速自動越障：前方有牆就先拉起來；停在地上按衝刺會直接升空。速度不會因為擦到屋簷就斷掉
  glide(dt,input){
    const p=this.C.player,w=this.C.world,q=p.pos;
    if(!input.boost||input.descend){this.stuck=0;return input;}
    if(!p.flying){
      this.stuck=(this.stuck||0)+dt;
      if(this.stuck>.22&&p.overheat<=0&&p.lockMove<=0&&p.en>10){
        this.stuck=0;p.flying=true;p.flightCut=false;p.grounded=false;p.airT=.1;p.vel.y=Math.max(p.vel.y,24);p.flightAltitude=q.y+20;
      }
      return input;
    }
    const sp=p.speed;
    // 撞著牆推不動：貼牆往上爬到屋頂
    this.stuck=sp<34?(this.stuck||0)+dt:0;
    let rise=this.stuck>.25?60:0;
    if(sp>30)for(const t of [.25,.5,.8,1.1]){
      const top=w.support(q.x+p.vel.x*t,q.z+p.vel.z*t,4.5,1e4),need=top+5-q.y;
      if(need>0&&need<95)rise=Math.max(rise,need/t);
    }
    if(rise>0){
      p.vel.y=Math.max(p.vel.y,Math.min(92,rise));p.flightAltitude=Math.max(p.flightAltitude,q.y+p.vel.y*.2);
      return {...input,hover:true};
    }
    return input;
  }

  // ---- 敵機
  spawn(kind,pos,{name,ap,boss,face=0}={}){
    const C=this.C,e=C.spawn(kind,0,1,{x:pos.x,z:pos.z,ground:true});
    e.frontActor={age:0,scan:Math.random()*.3,fire:rand(1.4,2.8),roll:0,phase:Math.random()*6.28};
    e.pos.copy(pos);e.vel.set(0,0,0);e.dropping=false;e.boostT=0;e.entry=null;e.face=face;
    e.grounded=false;e.airborne=true;e.thrust=1;e.los=false;
    if(name)e.label=name;
    if(ap)e.ap=e.apMax=ap;
    if(boss){e.bossName=name;C.boss=e;}
    this.actors.push(e);
    return e;
  }
  discard(e){
    if(!e||e.gone)return;
    e.gone=e.remove=true;e.m?.root?.removeFromParent();
    if(this.C.lockTarget===e)this.C.lockTarget=null;
    if(this.C.boss===e)this.C.boss=null;
  }
  // 把敵機放到指定位置並擺飛行姿勢；速度由位移算出，瞄準補正才會準
  fly(e,dt,pos,face,{aim=null,boost=1}={}){
    const S=e.frontActor;
    e.vel.subVectors(pos,e.pos).divideScalar(Math.max(dt,.001));
    if(e.vel.lengthSq()>4e4)e.vel.setLength(200);
    e.pos.copy(pos);
    const turn=Math.atan2(Math.sin(face-e.face),Math.cos(face-e.face));
    e.face+=turn*(1-Math.exp(-7*dt));
    e.stagT=Math.max(0,e.stagT-dt);e.lastHit+=dt;
    if(e.lastHit>1.3&&e.stagT<=0)e.stag=Math.max(0,e.stag-e.K.stag*.12*dt);
    this.see(e,dt);S.age+=dt;
    e.thrust=boost;
    e.m.animate(dt,{vel:e.vel,grounded:false,boost,flight:1,torsoYaw:e.face,pitch:0,thrust:boost,lookAt:aim,aim,lean:.15,stagger:e.stagT,groundAt:e.groundAt});
  }
  // 對玩家開火；ready＝這一刻可以打
  shootBack(e,dt,ready,dmg,gap=[2.6,4]){
    const S=e.frontActor,C=this.C;
    if(!ready||C.dead||e.stagT>0)return;
    S.fire-=dt;if(S.fire<.7)e.warn=1;
    if(S.fire<=0){S.fire=rand(...gap)*C.tier.fire;C.shell(e,this.muzzle(e),this.chest(V()),260,dmg);}
  }
  // 在地面走到指定位置
  walk(e,dt,pos,face,aim){
    const S=e.frontActor;
    e.vel.subVectors(pos,e.pos).divideScalar(Math.max(dt,.001));if(e.vel.lengthSq()>900)e.vel.setLength(30);
    e.pos.copy(pos);e.grounded=true;e.airborne=false;
    e.face+=Math.atan2(Math.sin(face-e.face),Math.cos(face-e.face))*(1-Math.exp(-4*dt));
    e.stagT=Math.max(0,e.stagT-dt);e.lastHit+=dt;this.see(e,dt);S.age+=dt;e.thrust=0;
    e.m.animate(dt,{vel:e.vel,grounded:true,clearance:0,boost:0,torsoYaw:e.face,pitch:0,thrust:0,lookAt:aim,aim,lean:.1,stagger:e.stagT,groundAt:e.groundAt});
  }
  see(e,dt){
    const S=e.frontActor,C=this.C;
    if((S.scan-=dt)>0)return;
    S.scan=.28;
    const chest=C.hero.bones.torso.getWorldPosition(_a);
    e.los=C.world.raycast(e.chest(_b),chest,null)<0;
    if(e.los)e.lastSeen?.copy(C.player.pos);
  }
  chest(out=V()){return this.C.hero.bones.torso.getWorldPosition(out);}
  muzzle(e,out=V()){return (e.components?.cannon?.muzzle||e.m.muzzle).getWorldPosition(out);}
  missile(e,{dmg=240,turn=1.35,life=6,vmax=120}={}){
    const C=this.C,p=this.muzzle(e),v=C.player.pos.clone().sub(p).normalize().multiplyScalar(46).add(e.vel).add(V(rand(-9,9),14,rand(-9,9)));
    C.missiles.push({own:'enemy',pos:p,vel:v,target:'player',t:0,speed:v.length(),vmax,acc:90,turn,dmg,h:C.fx.missile('enemy'),life,from:e.pos.clone()});
    C.audio.missileLaunch3d(p);
  }
  mark(x,y,z){this.marker??=V();this.marker.set(x,y,z);return this.marker;}
  dispose(){for(const e of this.actors)this.discard(e);this.actors=[];}
}
export {V,clamp,_m};
