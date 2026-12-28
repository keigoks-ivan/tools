// 斑鳩外傳的玩法：潛伏狙擊。
//   自己挑屋頂開槍。沒被發現時的第一槍（冷槍）威力加倍；開槍後幾秒，反擊砲火會落在你開槍的位置，要先換地方。
//   五種段落：pick 清除哨兵、pair 同時擊破、column 攔截縱隊、siege 反包圍、duel 對手狙擊手。
import * as THREE from 'three';
import {Mission,rand,damp,V,clamp} from '../mission-kit.mjs?v=2';
import {PLANS} from './stalk-stages.mjs?v=1';

export const STALK={
  cold:2,                                       // 冷槍的威力倍率
  strike:{t:6.4,min:.9,rush:1.3,r:34,safe:46,dmg:640,shells:6},   // 反擊砲火：幾秒後落下、原地連開每槍縮短、傷害半徑、離開多遠算甩開
  sight:{r:150,fly:240,high:760,fill:.75,fade:.3},   // 被哨兵看見的距離（站著、飛行、飛得比屋頂高很多）、填滿與消退的速度
  hunter:{n:3,ap:3600,v:66,lost:12,rest:20},      // rest：一批來過之後至少隔幾秒
  pair:10,column:12,
  duel:{aim:[3.5,2.9,2.4],rest:2.3,lag:.3,miss:5.2,dmg:820,v:96},
};
// 對手開槍時，瞄的是你 lag 秒前的位置；橫移夠遠就會打空
export const beamMiss=(eye,aim,chest)=>{
  const dx=aim.x-eye.x,dy=aim.y-eye.y,dz=aim.z-eye.z,L=Math.hypot(dx,dy,dz)||1,x=chest.x-eye.x,y=chest.y-eye.y,z=chest.z-eye.z;
  return Math.hypot(y*dz-z*dy,z*dx-x*dz,x*dy-y*dx)/L;
};
// 可以站的高處：夠大的屋頂、橋面、吊臂平台。彼此至少隔 24 公尺
export function roofs(world,min=11){
  const out=[],add=(x,y,z,half,b=null)=>{if(!out.some(o=>Math.hypot(o.x-x,o.z-z)<24))out.push({x,y,z,half,b});};
  for(const b of world.blds||[]){
    const half=Math.min(b.x1-b.x0,b.z1-b.z0)/2;
    if(b.st===0&&half>=5&&b.box.top-b.gy>=min)add(b.cx,b.box.top,b.cz,half,b);
  }
  const S=(x,z)=>world.support(x,z,2,1e4);
  for(let x=-620;x<=620;x+=15)for(let z=-620;z<=620;z+=15){
    const y=S(x,z);
    if(y-world.height(x,z)<min)continue;
    if([[6,0],[-6,0],[0,6],[0,-6]].every(([a,b])=>Math.abs(S(x+a,z+b)-y)<1.2))add(x,y,z,6);
  }
  return out;
}

const _p=V(),_q=V(),_r=V(),_o=new THREE.Object3D(),UP=V(0,1,0);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const GLINTS=4;

export class Stalk extends Mission {
  constructor(C,enc,plan){
    super(C,enc,plan.legs);
    this.plan=plan;this.sites=[];this.strikes=[];this.shells=[];this.hunters=[];this.prey=[];this.past=[];
    this.seen=0;this.count=0;this.fired=0;this.evaded=0;this.chain=0;this.navT=0;this.rival=null;this.decoys=[];this.alarm=0;
    this.intel=V();this.calm=0;
  }
  get steady(){return !this.C.player.flying&&(this.C.player.grounded||this.C.player.airT<.35);}   // 站穩了才打得準
  get hidden(){return this.steady&&!this.strikes.length&&this.seen<.6;}
  get drive(){return this.phase==='play'&&this.C.precisionFrame?this.steady?this.hidden?STALK.cold:1:.6:1;}
  grade(r,S){
    const E=this.C.def.enc,time=clamp((this.plan.par*1.9-S.time)/(this.plan.par*.9),0,1);
    const hurt=clamp(1-S.dmgTaken/(this.C.player.apMax*1.5),0,1),slip=S.strikes?(S.evaded||0)/S.strikes:1;
    return E?.3*time+.35*hurt+.35*slip:r;
  }
  prepare(){
    this.sites=roofs(this.C.world);if(this.sites.length<26)this.sites=roofs(this.C.world,6.5);   // 碼頭沒有高樓，貨櫃頂也算
    const tops=this.sites.map(s=>s.y).sort((a,b)=>a-b);this.skyline=tops[Math.floor(tops.length*.8)]??30;
    const glow=(r,g,b,o=1)=>new THREE.MeshBasicMaterial({color:new THREE.Color(r,g,b),transparent:true,opacity:o,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
    this.glint=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),glow(9,2.2,.8),GLINTS);
    this.glint.count=0;
    this.laser=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,5,1,true).rotateX(Math.PI/2).translate(0,0,.5),glow(5,.35,.2,.6));
    this.laser.scale.set(.0001,.0001,.0001);
    for(const m of [this.glint,this.laser]){m.frustumCulled=false;this.C.scene.add(m);}
  }
  pilot(dt,input){return this.phase==='play'&&!this.C.dead?this.glide(dt,input):input;}

  // ---- 開槍：記住位置，倒數反擊
  onShot(precision){
    if(!precision||this.phase!=='play')return;
    const C=this.C,p=C.player,S=STALK.strike,cold=this.shotCold;
    C.stats.cold=(C.stats.cold||0)+(cold?1:0);
    this.alarm=7;this.intel.copy(p.pos);
    for(const e of this.prey)e.frontActor.fire=Math.min(e.frontActor.fire,rand(1.6,3));
    if(this.rival){this.rival.tracked=Math.max(this.rival.tracked,.55);return;}
    if(this.cur.type==='siege')return;
    const same=this.strikes.find(s=>flat(s,p.pos)<S.safe);
    if(same){if(!same.falling)same.t=Math.max(S.min,same.t-S.rush);return;}
    this.strikes.push({x:p.pos.x,y:p.pos.y,z:p.pos.z,t:this.cur.react??S.t,falling:0});
    C.stats.strikes=(C.stats.strikes||0)+1;C.audio.alert('lock');
  }
  recordImpact(e,dmg){
    // 冷槍擊破：短暫慢動作、覺醒加量
    if(this.C.precisionFrame&&this.shotCold&&dmg>=e.ap&&!e.frontActor?.hunter){
      this.chain++;this.C.slowmo=Math.max(this.C.slowmo,.3);this.C.od.gauge=Math.min(1,this.C.od.gauge+.08);
      this.C.note(this.chain>1?`冷槍　×${this.chain}`:'冷槍','am');
    }
  }
  get shotCold(){return this._cold;}
  beforeShot(){this._cold=this.hidden;}
  strikeStep(dt){
    const C=this.C,p=C.player,w=C.world,S=STALK.strike;
    if(this.strikes.length&&p.flying)p.en=Math.min(100,p.en+13*dt);      // 撤離時能量不會先見底
    this.strikes=this.strikes.filter(s=>{
      s.t-=dt;
      if(s.t>0)return true;
      if(!s.falling){
        s.falling=1;s.next=0;s.n=0;
        for(let i=0;i<S.shells;i++){
          const a=i*2.4,r=i?rand(6,22):0,x=s.x+Math.cos(a)*r,z=s.z+Math.sin(a)*r,d=i*.17;
          this.shells.push({t:-d,to:V(x,w.support(x,z,1,s.y+4),z),shown:false});
        }
        const away=flat(s,p.pos)>S.safe;
        if(away){this.evaded++;C.stats.evaded=(C.stats.evaded||0)+1;C.note('甩開反擊','gr');p.en=Math.min(100,p.en+30);}
        else{this.chain=0;this.callHunters(this.cur.hunters??2);}
        this.past.push({x:s.x,z:s.z});if(this.past.length>4)this.past.shift();
      }
      return s.t>-1.4;
    });
    this.shells=this.shells.filter(b=>{
      b.t+=dt;
      if(b.t<0)return true;
      if(!b.shown){b.shown=true;C.fx.shellTracer(_p.copy(b.to).add(_q.set(60,210,40)),b.to,620);}
      if(b.t<.36)return true;
      C.fx.explosion(b.to,1.9);C.audio.explosion(b.to,1.7);
      w.blast(b.to,13,4.2);
      const d=b.to.distanceTo(this.chest(_p));
      if(d<S.r)C.hurt(S.dmg*(1-d/S.r),b.to,'blast');
      return false;
    });
  }

  // ---- 選位置：從哪裡看得到誰
  clear(a,ay,b,by){
    return this.C.world.raycast(_p.set(a.x,ay,a.z),_q.set(b.x,by,b.z),null)<0;
  }
  nest(){
    const p=this.C.player,T=this.live().map(e=>e.pos),B=this.best;
    if(!T.length)return null;
    if(this.cur.type==='pair'&&B&&!(B.b&&B.b.st!==0)&&!this.strikes.some(o=>flat(o,B)<78)&&flat(B,p.pos)>14)return B;
    const list=[];
    for(const s of this.sites){
      if(s.b&&s.b.st!==0)continue;
      const d=flat(s,p.pos);
      if(d<34||d>420||this.strikes.some(o=>flat(o,s)<78)||this.past.some(o=>flat(o,s)<42))continue;
      let near=1e9;for(const t of T)near=Math.min(near,flat(t,s));
      if(near>120&&near<640)list.push({s,k:d+Math.abs(near-330)*.25-Math.min(s.y,60)*3});
    }
    list.sort((a,b)=>a.k-b.k);
    for(const {s} of list.slice(0,26))for(const t of T)if(flat(t,s)<660&&this.clear(s,s.y+13,t,t.y+10))return s;
    return list[0]?.s||null;
  }
  live(){return this.rival?.e&&!this.rival.e.dead?[this.rival.e]:this.prey.filter(e=>!e.dead&&!e.gone);}
  guide(dt){
    // 一直沒有射角：剩下的哨兵自己換到看得見的地方
    this.lostSight=this.open||this.strikes.length||this.cur.type==='column'||this.rival?0:(this.lostSight||0)+dt;
    if(this.lostSight>16&&this.prey.length){
      this.lostSight=6;
      const e=this.prey[0],s=this.posts(1,{lo:170,hi:430})[0];
      if(s&&!e.frontActor.air){Object.assign(e.frontActor,{post:s,amp:s.b||s.half<9?Math.max(0,s.half-4):this.lane(s),y:s.y});e.pos.set(s.x,s.y,s.z);}
    }
    if((this.navT-=dt)<=0){
      this.navT=.6;
      const eye=this.chest(V()),T=this.live().sort((a,b)=>a.pos.distanceToSquared(eye)-b.pos.distanceToSquared(eye));
      this.open=T.find(e=>e.pos.distanceTo(eye)<900&&this.C.world.raycast(eye,e.chest(_q),null)<0)||null;
      const p=this.C.player,hot=this.strikes.some(s=>flat(s,p.pos)<STALK.strike.safe),keep=this.site&&!(this.site.b&&this.site.b.st!==0)&&!this.strikes.some(s=>flat(s,this.site)<78);
      const cross=this.cur.type==='pair'&&this.count===0&&this.best&&flat(this.best,p.pos)>16&&!this.strikes.length;
      this.site=hot||p.flying||!this.open||cross?keep&&flat(this.site,p.pos)>14?this.site:p.flying&&keep?this.site:this.nest():null;
    }
    const L=this.cur;
    if(this.site){
      this.mark(this.site.x,this.site.y+6,this.site.z);
      this.hint=this.strikes.some(s=>!s.falling&&flat(s,this.C.player.pos)<STALK.strike.safe)?'換地方！':flat(this.site,this.C.player.pos)<30?this.C.player.flying||this.C.player.pos.y>this.site.y-5?'降落，站穩再開槍':'飛上屋頂':'到標記的高處';
    }else if(this.open&&!this.open.dead){
      const e=this.open;this.mark(e.pos.x,e.pos.y+(e===this.rival?.e?22:17),e.pos.z);this.hint=L.tip;
    }else{this.marker=null;this.hint=L.tip;}
    this.waypoints=this.live().filter(e=>e!==this.open&&e.pos.distanceTo(this.C.player.pos)<900).slice(0,4).map(e=>({name:'',position:_r.clone().copy(e.pos).setY(e.pos.y+10)}));
  }
  spread(list,n,test){
    const out=[],pool=list.slice().sort(()=>Math.random()-.5);
    for(const gap of [150,95,50])for(const s of pool){
      if(out.length>=n)return out;
      if(out.includes(s)||out.some(o=>flat(o,s)<gap)||!test(s))continue;
      out.push(s);
    }
    return out;
  }
  // 哨位：離你 lo～hi 公尺，而且附近至少有兩個高處打得到
  posts(n,{lo=220,hi=500,ground=false}={}){
    const p=this.C.player.pos,taken=this.prey.map(e=>e.pos),w=this.C.world;
    const reach=s=>{
      let ok=0,tries=0;
      for(const v of this.sites){
        const d=flat(v,s);if(v===s||d<130||d>560)continue;
        if(++tries>22)break;
        if(this.clear(v,v.y+13,s,s.y+10)&&++ok>1)return true;
      }
      return this.clear({x:p.x,z:p.z},p.y+12,s,s.y+10);
    };
    const near=(s,a,b)=>{const d=flat(s,p);return d>a&&d<b&&!taken.some(o=>flat(o,s)<60)&&Math.abs(s.x)<600&&Math.abs(s.z)<600;};
    let list=ground||this.sites.length<14?this.streets().concat(ground?[]:this.sites):this.sites.filter(s=>!s.b||s.b.st===0);
    let out=this.spread(list,n,s=>near(s,lo,hi)&&reach(s));
    if(out.length<n)out=out.concat(this.spread(list.filter(s=>!out.includes(s)),n-out.length,s=>near(s,110,900)));
    return out;
  }
  streets(){
    if(this.lanes)return this.lanes;
    const w=this.C.world,out=[];
    for(let x=-560;x<=560;x+=40)for(let z=-560;z<=560;z+=40){
      const y=w.height(x,z);
      if(y>-1.2&&Math.abs(w.support(x,z,9,1e4)-y)<.6)out.push({x,y,z,half:9,b:null});
    }
    return this.lanes=out;
  }

  // ---- 每一段
  onEnter(L){
    for(const e of this.prey)this.discard(e);
    this.prey=[];this.count=0;this.told=false;this.pairT=0;this.pairs=0;this.misses=0;this.navT=0;this.waveT=0;this.rival=null;this.seen=0;this.lost=0;
    if(L.type==='siege'){this.strikes=[];this.killed=0;}
    if(L.type==='duel')this.openDuel(L);
    if(L.type==='column')this.sendColumn(L);
  }
  onLeave(L){
    this.marker=null;this.waypoints=[];
    if(L.type==='duel'){this.rival=null;this.glint.count=0;this.laser.scale.set(.0001,.0001,.0001);}
  }
  tick(dt,L){
    const C=this.C;
    this.alarm=Math.max(0,this.alarm-dt);
    this.strikeStep(dt);
    for(const e of this.prey)if(e.dead&&!e.frontActor.paid){e.frontActor.paid=true;this.count++;this.onKill?.(e);this.navT=0;}
    this.prey=this.prey.filter(e=>!e.dead&&!e.gone);
    for(const e of this.prey)this.guard(e,dt,L);
    this.hunt(dt);
    this.watch(dt);
    let done=false;
    if(L.type==='pick'){
      if(this.prey.length<Math.min(L.wave??3,L.n-this.count)&&(this.waveT-=dt)<=0){this.waveT=.8;this.deploy(L,this.prey.length?1:Math.min(L.wave??3,L.n-this.count));}
      this.title=`${L.name}　${Math.min(this.count,L.n)}／${L.n}`;done=this.count>=L.n;
    }else if(L.type==='pair')done=this.pairStep(dt,L);
    else if(L.type==='column')done=this.columnStep(dt,L);
    else if(L.type==='siege')done=this.siegeStep(dt,L);
    else if(L.type==='duel')done=this.duel(dt,L);
    if(L.type!=='siege')this.guide(dt);else{const e=this.hunters.slice().sort((a,b)=>a.pos.distanceToSquared(C.player.pos)-b.pos.distanceToSquared(C.player.pos))[0];if(e)this.mark(e.pos.x,e.pos.y+16,e.pos.z);else this.marker=null;this.hint=L.tip;this.waypoints=[];}
    this.panel();
    return done;
  }
  panel(){
    const s=this.strikes.filter(o=>!o.falling).sort((a,b)=>a.t-b.t)[0],p=this.C.player;
    this.enc.warn=s?[{x:s.x,y:s.y+8,z:s.z}]:[];
    if(this.cur.type==='siege'){this.gauges=[];return;}
    if(s){
      const d=flat(s,p.pos),safe=d>STALK.strike.safe;
      this.gauges=[{label:safe?'已離開':'反擊砲火',v:s.t/(this.cur.react??STALK.strike.t),col:safe?'gr':'rd',sub:`${Math.max(0,s.t).toFixed(1)} 秒`,alert:!safe}];
    }else if(this.rival){
      const R=this.rival;
      this.gauges=[{label:R.state==='aim'?'被瞄準':'對手',v:R.state==='aim'?1-R.t/R.T:0,col:R.state==='aim'?'rd':'cy',sub:R.state==='aim'?'橫移':R.state==='rest'?'露出破綻':'移動中',alert:R.state==='aim'&&R.t<1}];
    }else this.gauges=[{label:this.seen>.05?'快被發現':'隱蔽',v:this.seen>.05?this.seen:1,col:this.seen>.6?'rd':this.seen>.05?'am':'cy',sub:this.hidden?`冷槍 ×${STALK.cold}`:'',alert:this.seen>.6}];
  }

  // ---- 哨兵
  deploy(L,n){
    const kinds=L.kinds??['grunt'];
    for(const s of L.type==='pair'?this.crossing(L):this.posts(n,L)){
      const kind=kinds[(this.dealt=(this.dealt??-1)+1)%kinds.length],air=!!L.air&&this.dealt%L.air===0;
      const at=V(s.x,s.y+(air?26:0),s.z),e=this.spawn(kind,at,{name:air?'巡空機':kind==='heavy'?'重裝哨':'哨兵',ap:L.ap??3000,face:rand(0,6.28)});
      const a=rand(0,6.28),amp=air?48:s.b||s.half<9?Math.max(0,s.half-4):this.lane(s);
      Object.assign(e.frontActor,{post:s,air,ax:s.along==='x'?1:s.along==='z'?0:Math.cos(a),az:s.along==='x'?0:s.along==='z'?1:Math.sin(a),amp,w:air?.32:amp>12?6/amp:.3,y:at.y,fire:rand(2,4)});
      this.prey.push(e);
    }
  }
  // 街上哨兵沿著比較長的方向來回走
  lane(s){
    if(s.run!==undefined)return s.run;
    const w=this.C.world,free=(dx,dz)=>{let r=0;while(r<48&&Math.abs(w.support(s.x+dx*(r+8),s.z+dz*(r+8),5,1e4)-s.y)<.8)r+=8;return r;};
    const x=Math.min(free(1,0),free(-1,0)),z=Math.min(free(0,1),free(0,-1));
    s.along=x>z?'x':'z';return s.run=Math.max(x,z);
  }
  guard(e,dt,L){
    const S=e.frontActor,C=this.C,w=C.world,s=S.post,p=C.player;
    if(S.path)return;
    e.warn=0;
    const alert=this.alarm>0&&e.los&&e.pos.distanceTo(p.pos)<640;
    if(!alert&&e.stagT<=0)S.go=(S.go??rand(0,6))+dt*S.w;
    const k=Math.sin(S.go??0)*S.amp,x=s.x+S.ax*k,z=s.z+S.az*k;
    const y=S.air?s.y+26+3*Math.sin(S.age*1.1+S.phase):w.support(x,z,2,e.pos.y+1.5);
    // 腳下的樓垮了就跟著掉下去
    if(!S.air&&S.y-y>7){C.fx.explosion(e.chest(_p),1.4);C.damageEnemy(e,e.ap+1,0,e.chest(V()),UP);C.note('連樓一起打垮','am');return;}
    S.y=S.air?y:Math.max(y,S.y-24*dt);
    _r.set(x,S.y,z);
    const vx=S.ax*Math.cos(S.go??0),vz=S.az*Math.cos(S.go??0),face=alert?Math.atan2(p.pos.x-x,p.pos.z-z):Math.atan2(vx,vz);
    if(S.air)this.fly(e,dt,_r,face,{aim:alert?this.chest(V()):null,boost:.5});
    else this.walk(e,dt,_r,face,alert?this.chest(V()):null);
    this.shootBack(e,dt,alert,170);
  }
  shootBack(e,dt,ready,dmg,gap=[2.6,4]){
    const S=e.frontActor,C=this.C;
    if(!ready||C.dead||e.stagT>0)return;
    S.fire-=dt;if(S.fire<.7)e.warn=1;
    if(S.fire<=0){S.fire=rand(...gap)*C.tier.fire;C.shell(e,this.muzzle(e),this.chest(V()),260,dmg);}
  }
  walk(e,dt,pos,face,aim){
    const S=e.frontActor;
    e.vel.subVectors(pos,e.pos).divideScalar(Math.max(dt,.001));if(e.vel.lengthSq()>900)e.vel.setLength(30);
    e.pos.copy(pos);e.grounded=true;e.airborne=false;
    e.face+=Math.atan2(Math.sin(face-e.face),Math.cos(face-e.face))*(1-Math.exp(-4*dt));
    e.stagT=Math.max(0,e.stagT-dt);e.lastHit+=dt;this.see(e,dt);S.age+=dt;e.thrust=0;
    e.m.animate(dt,{vel:e.vel,grounded:true,clearance:0,boost:0,torsoYaw:e.face,pitch:0,thrust:0,lookAt:aim,aim,lean:.1,stagger:e.stagT,groundAt:e.groundAt});
  }
  // 太靠近、或在空中飛得太顯眼就會被看見
  watch(dt){
    const C=this.C,p=C.player,K=STALK.sight;
    if(this.cur.type==='siege'||this.cur.type==='duel'){this.seen=0;return;}
    let worst=0;
    const above=p.flying&&p.pos.y-C.world.support(p.pos.x,p.pos.z,8,1e4)>34&&p.pos.y>this.skyline+14;      // 比樓頂高很多：全城都看得到
    const R=above?K.high:p.flying||p.speed>45?K.fly:K.r;
    for(const e of this.prey)if(e.los){const d=e.pos.distanceTo(p.pos);if(d<R)worst=Math.max(worst,.25+.75*(1-d/R));}
    this.seen=worst>0?Math.min(1,this.seen+worst*K.fill*dt):Math.max(0,this.seen-K.fade*dt);
    if(this.seen>=1&&!this.told){
      this.told=true;this.alarm=9;this.intel.copy(p.pos);C.audio.alert('lock');C.note('被發現了','rd');this.callHunters(this.cur.hunters??2);
    }
    if(this.seen<.2)this.told=false;
  }

  // ---- 獵隊：往最後知道的位置搜索，看到你才開火
  callHunters(n){
    const C=this.C,p=C.player,had=this.hunters.length;
    if(this.cur.type!=='siege'){if(this.clock<(this.quiet||0))return;this.quiet=this.clock+STALK.hunter.rest;}
    n=Math.min(n,STALK.hunter.n-had);
    for(let i=0;i<n;i++){
      const a=p.yaw+Math.PI+(i-(n-1)/2)*.9+rand(-.3,.3),x=clamp(p.pos.x+Math.sin(a)*330,-650,650),z=clamp(p.pos.z+Math.cos(a)*330,-650,650);
      const e=this.spawn(i%2?'brawler':'ace',V(x,Math.max(C.world.support(x,z,5,1e4),0)+40,z),{name:'獵隊',ap:STALK.hunter.ap,face:a+Math.PI});
      Object.assign(e.frontActor,{hunter:true,side:i%2?1:-1,blind:0,fire:rand(1.5,3)});this.hunters.push(e);
    }
    if(n>0)C.note(`獵隊 ×${n}`,'rd');
  }
  hunt(dt){
    const C=this.C,p=C.player,H=STALK.hunter,siege=this.cur.type==='siege';
    for(const e of this.hunters)if(e.dead&&!e.frontActor.paid){e.frontActor.paid=true;this.killed=(this.killed||0)+1;p.en=Math.min(100,p.en+25);}
    this.hunters=this.hunters.filter(e=>!e.dead&&!e.gone);
    for(const e of this.hunters){
      const S=e.frontActor,d=e.pos.distanceTo(p.pos),sees=e.los&&d<430;
      if(sees||siege){this.intel.copy(p.pos);S.blind=0;}else S.blind+=dt;
      if(S.blind>H.lost&&d>160&&!e.los){this.discard(e);C.note('甩掉獵隊','gr');continue;}
      // 繞著目標點盤旋，保持在屋頂上方
      const a=S.phase+S.age*.55*S.side,r=S.blind>2?46:78+16*Math.sin(S.age*.8);
      _r.set(this.intel.x+Math.sin(a)*r,0,this.intel.z+Math.cos(a)*r);
      _q.subVectors(_r,e.pos).setY(0);
      const go=_q.length(),step=Math.min(go,H.v*dt*(e.stagT>0?.3:1));
      if(go>.01)_q.multiplyScalar(step/go);
      const x=e.pos.x+_q.x,z=e.pos.z+_q.z,roof=Math.max(C.world.support(x,z,6,1e4),C.world.support(x+_q.x/Math.max(step,.01)*24,z+_q.z/Math.max(step,.01)*24,6,1e4));
      _r.set(x,damp(e.pos.y,Math.max(roof+9,this.intel.y+(sees?7:20)+5*Math.sin(S.age+S.phase)),roof+6>e.pos.y?5:1.5,dt),z);
      this.fly(e,dt,_r,sees?Math.atan2(p.pos.x-x,p.pos.z-z):Math.atan2(_q.x,_q.z),{aim:sees?this.chest(V()):null,boost:.8});
      e.warn=0;this.shootBack(e,dt,sees,130,[2.8,4.2]);
    }
    this.hunters=this.hunters.filter(e=>!e.gone);
  }

  // 兩台都打得到的高處，和那兩個哨位
  crossing(L){
    const p=this.C.player,V0=this.sites.filter(s=>(!s.b||s.b.st===0)&&flat(s,p.pos)<420&&!this.strikes.some(o=>flat(o,s)<78)&&!this.past.some(o=>flat(o,s)<42))
      .sort((a,b)=>flat(a,p.pos)-Math.min(a.y,60)*3-flat(b,p.pos)+Math.min(b.y,60)*3);
    for(const v of V0.slice(0,14)){
      const seen=[];
      for(const s of this.sites.slice().sort(()=>Math.random()-.5)){
        const d=flat(s,v);
        if(d<150||d>470||s.b&&s.b.st!==0||flat(s,p.pos)<110||seen.some(o=>flat(o,s)<55)||!this.clear(v,v.y+13,s,s.y+10))continue;
        seen.push(s);if(seen.length===2){this.best=v;return seen;}
      }
    }
    this.best=null;return this.posts(2,L);
  }
  // ---- 同時擊破：打掉一台後幾秒內要打掉另一台
  pairStep(dt,L){
    const C=this.C;
    if(!this.prey.length&&this.count===0&&(this.waveT-=dt)<=0){this.waveT=2;this.deploy(L,2);this.navT=0;}
    if(this.count===1&&this.prey.length===1){
      if(this.pairT<=0){this.pairT=(L.window??STALK.pair)+Math.min(8,(this.misses||0)*4);C.note('另一台！','am');}
      this.pairT-=dt;
      if(this.pairT<=0){
        // 太慢：另一台呼叫獵隊、換地方，這一組重來
        for(const e of this.prey)this.discard(e);
        this.misses=(this.misses||0)+1;   // 失手一次，下一組就多給四秒
        this.prey=[];this.count=0;this.waveT=1.5;this.callHunters(2);C.note('目標跑了','rd');
      }
    }else if(!this.prey.length&&this.count>0){this.pairs++;this.count=0;this.pairT=0;this.waveT=1.4;C.note(`同時擊破　${this.pairs}／${L.n}`,'gr');}
    this.title=this.count===1?`另一台　${Math.max(0,this.pairT).toFixed(1)} 秒`:`${L.name}　${this.pairs}／${L.n}`;
    return this.pairs>=L.n;
  }

  // ---- 攔截縱隊：沿街行進，到終點就跑掉
  sendColumn(L){
    const P=this.enc.E.pts,p=this.C.player.pos,far=flat(P[0],p)>flat(P[P.length-1],p)?P.slice():P.slice().reverse();
    this.track=[];let s=0;
    far.forEach((q,i)=>{if(i)s+=flat(q,far[i-1]);this.track.push({x:q.x,z:q.z,s});});
    for(let i=0;i<L.n;i++){
      const kind=(L.kinds??['grunt'])[i%(L.kinds?.length??1)],s0=(L.n-1-i)*46,at=this.on(s0,V());
      const e=this.spawn(kind,at,{name:'縱隊',ap:L.ap??3600,face:0});
      Object.assign(e.frontActor,{path:true,s:s0,fire:rand(2,4)});this.prey.push(e);
    }
  }
  on(s,out){
    const T=this.track;let i=1;while(i<T.length-1&&T[i].s<s)i++;
    const a=T[i-1],b=T[i],k=clamp((s-a.s)/Math.max(1,b.s-a.s),0,1);
    out.set(a.x+(b.x-a.x)*k,0,a.z+(b.z-a.z)*k);out.y=this.C.world.support(out.x,out.z,2,this.C.world.height(out.x,out.z)+14);
    this.head=Math.atan2(b.x-a.x,b.z-a.z);return out;
  }
  columnStep(dt,L){
    const C=this.C,end=this.track[this.track.length-1].s;let lead=0;
    for(const e of this.prey){
      const S=e.frontActor;e.warn=0;
      if(e.stagT<=0)S.s+=STALK.column*(L.pace??1)*(this.alarm>0?1.5:1)*dt;
      lead=Math.max(lead,S.s);this.on(S.s,_r);
      const alert=this.alarm>0&&e.los&&e.pos.distanceTo(C.player.pos)<600;
      this.walk(e,dt,_r,alert?Math.atan2(C.player.pos.x-e.pos.x,C.player.pos.z-e.pos.z):this.head,alert?this.chest(V()):null);
      this.shootBack(e,dt,alert,170);
      if(S.s>=end){this.discard(e);this.lost++;C.stats.escaped=(C.stats.escaped||0)+1;C.note('跑掉一台','rd');this.callHunters(1);}
    }
    this.prey=this.prey.filter(e=>!e.gone);
    this.title=`${L.name}　${this.count}／${L.n}　${Math.max(0,Math.round(end-lead))} m`;
    return !this.prey.length;
  }

  // ---- 反包圍：獵隊全衝過來，用平射打近戰
  siegeStep(dt,L){
    const left=L.n-(this.killed||0);
    if(this.hunters.length<Math.min(L.wave??3,left)&&(this.waveT-=dt)<=0){this.waveT=2.2;this.callHunters(Math.min(L.wave??3,left)-this.hunters.length);}
    this.title=`${L.name}　${Math.min(this.killed||0,L.n)}／${L.n}`;
    if(left>0)return false;
    this.killed=0;for(const e of this.hunters)this.discard(e);this.hunters=[];return true;
  }

  // ---- 對手狙擊手：瞄準（紅線）→開火→露出破綻→換樓
  openDuel(L){
    const at=this.perch(L)||{x:0,y:40,z:0};
    const e=this.spawn(L.kind??'ace',V(at.x,at.y,at.z),{name:L.target,ap:L.ap,boss:true,face:0});
    e.K={...e.K,stag:9e9};
    this.rival={e,at,state:'aim',t:4.4,T:4.4,act:0,tracked:0,trail:[],blind:0,shots:0};
    this.fakes=[];
  }
  perch(L,avoid=[]){
    const p=this.C.player.pos,list=(this.sites.length>=14?this.sites:this.sites.concat(this.streets())).filter(s=>{
      const d=flat(s,p);return (!s.b||s.b.st===0)&&d>210&&d<540&&Math.abs(s.x)<610&&Math.abs(s.z)<610&&!avoid.some(o=>flat(o,s)<90);
    }).sort(()=>Math.random()-.5);
    for(const s of list.slice(0,40))if(this.clear(p,p.y+12,s,s.y+11))return s;
    return list[0]||this.sites.find(s=>s!==avoid[0]);
  }
  relocate(L){
    const R=this.rival,C=this.C;
    R.state='move';R.to=this.perch(L,[R.at])||R.at;R.blind=0;
    this.fakes=[];
    if(R.act>0)for(let i=0;i<R.act;i++){const s=this.perch(L,[R.to,R.at,...this.fakes]);if(s)this.fakes.push(s);}
    C.fx.dust(_p.copy(R.e.pos),2.2);C.audio.enemyBoost(R.e.id,R.e.pos,1);
  }
  duel(dt,L){
    const C=this.C,R=this.rival,e=R?.e,p=C.player,K=STALK.duel;
    if(!e||e.dead)return true;
    const chest=this.chest(V());
    R.trail.push({t:this.clock,p:chest});while(R.trail.length>2&&this.clock-R.trail[0].t>K.lag)R.trail.shift();
    const act=e.ap<e.apMax*.34?2:e.ap<e.apMax*.67?1:0;
    if(act>R.act){
      R.act=act;C.say(`${L.target}・第 ${act+1} 段`,act===1?'假光點混在裡面':'連開兩槍',2.4,'rd');C.audio.alert('lock');
      if(L.escort)this.callHunters(act);
      this.relocate(L);
    }
    if(R.ap!==undefined&&e.ap<R.ap-600&&R.state!=='move')this.relocate(L);      // 吃到精準砲就換位置
    R.ap=e.ap;R.tracked=Math.max(0,R.tracked-dt*.3);
    e.warn=0;
    const d=e.pos.distanceTo(p.pos),face=Math.atan2(p.pos.x-e.pos.x,p.pos.z-e.pos.z);
    let charge=0;
    if(R.state==='move'){
      const to=_r.set(R.to.x,R.to.y,R.to.z),go=_q.subVectors(to,e.pos).setY(0),far=go.length(),step=K.v*(L.speed??1)*dt;
      if(far<=step+.5){
        e.pos.y=damp(e.pos.y,to.y,6,dt);this.fly(e,dt,_p.set(to.x,damp(e.pos.y,to.y,7,dt),to.z),face,{boost:.4});
        if(Math.abs(e.pos.y-to.y)<1){R.at=R.to;R.state='aim';R.T=R.t=K.aim[R.act]*(L.pace??1)+.9;R.blind=0;}
      }else{
        go.multiplyScalar(step/far);
        const roof=C.world.support(e.pos.x+go.x*9,e.pos.z+go.z*9,6,1e4),want=Math.max(roof+10,to.y+Math.min(34,far*.25));
        this.fly(e,dt,_p.set(e.pos.x+go.x,damp(e.pos.y,want,4,dt),e.pos.z+go.z),Math.atan2(go.x,go.z),{boost:1});
        if((R.puff=(R.puff||0)-dt)<=0){R.puff=.06;C.fx.trail(e.chest(_p));}
      }
      if(R.to.b&&R.to.b.st!==0)R.to=this.perch(L,[R.at])||R.at;
    }else{
      const y=C.world.support(R.at.x,R.at.z,2,e.pos.y+1.5);
      if(e.pos.y-y>7){this.relocate(L);return false;}        // 樓被打垮
      this.walk(e,dt,_p.set(R.at.x,y,R.at.z),face,e.los?chest:null);
      if(R.state==='aim'){
        if(e.los){R.t-=dt*(1+R.tracked);R.blind=0;}else{R.t=Math.min(R.T,R.t+dt*1.5);R.blind+=dt;}
        charge=e.los?clamp(1-R.t/R.T,0,1):0;e.warn=charge>.55?1:0;
        if(R.blind>4.5)this.relocate(L);
        else if(R.t<=0){
          const from=this.muzzle(e,V()),aim=R.trail[0].p.clone(),off=beamMiss(from,aim,chest),to=aim.clone().sub(from).normalize();
          C.fx.beam(from,from.clone().addScaledVector(to,off<K.miss?d:d+160),'enemy');C.audio.enemyBeam(e.pos);e.m.recoil=1.2;
          if(off<K.miss)C.hurt(L.dmg??K.dmg,e.pos,'beam');else{C.note('閃開','gr');p.en=Math.min(100,p.en+15);}
          if(R.act===2&&!R.shots){R.shots=1;R.T=R.t=1.15;}else{R.shots=0;R.state='rest';R.t=K.rest;}
        }
      }else if((R.t-=dt)<=0)this.relocate(L);
    }
    this.showGlints(R,charge,chest);
    this.title=`${L.name}　${Math.round(d)} m`;
    return false;
  }
  showGlints(R,charge,chest){
    // 對手鏡片的反光；第二段起混進假光點（假的不會有紅線）
    const pts=[];
    if(R.state!=='move')pts.push(R.e.chest(V()).add(V(0,3,0)));
    for(const s of this.fakes)pts.push(V(s.x,s.y+13,s.z));
    const eye=this.C.camera?.getWorldPosition(_q)||chest;
    pts.slice(0,GLINTS).forEach((q,i)=>{
      const d=q.distanceTo(eye),k=(.006+.006*Math.max(0,Math.sin(this.clock*(5+i)+i*2)))*d*(i===0?1+charge:1);
      _o.position.copy(q);_o.rotation.set(0,this.clock*2,.6);_o.scale.setScalar(Math.max(.4,k));_o.updateMatrix();this.glint.setMatrixAt(i,_o.matrix);
    });
    this.glint.count=Math.min(GLINTS,pts.length);this.glint.instanceMatrix.needsUpdate=true;
    if(charge>.02){
      const from=this.muzzle(R.e,_p),to=R.trail[0].p,d=from.distanceTo(to),w=.05+.22*charge*charge;
      this.laser.position.copy(from);this.laser.lookAt(to);this.laser.scale.set(w,w,d);this.laser.material.opacity=.25+.6*charge;
    }else this.laser.scale.set(.0001,.0001,.0001);
  }
  // 檢查點：附近的空地，不會卡在屋頂或樓裡
  spot(){
    const p=this.C.player,L=this.streets().slice().sort((a,b)=>flat(a,p.pos)-flat(b,p.pos))[0]||p.pos;
    return {x:L.x,z:L.z,yaw:p.yaw};
  }
  dispose(){
    this.enc.warn=[];
    for(const m of [this.glint,this.laser])if(m){m.removeFromParent();m.geometry.dispose();m.material.dispose();m.dispose?.();}
    this.glint=this.laser=null;super.dispose();
  }
}
export const stalk=district=>(C,enc)=>new Stalk(C,enc,PLANS[district]);
