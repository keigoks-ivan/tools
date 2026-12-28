// 外傳馬來西亞：帶車隊突圍。四輛末班巴士自己開，你飛到哪條街，車隊就跟到哪條街。
//   每條路先標出內容：路障、空襲、追兵、有人等車、安全。救到多少乘客就是成績。
//   段落：drive 選路前進、hold 守住停靠的車隊、boss 打開出口。
import * as THREE from 'three';
import {Mission,V,clamp,damp,rand} from '../mission-kit.mjs';
import {trimLook} from '../side-look.mjs?v=3';
import {BLOCK,Trail,choices,deal,linkKey,same,streetMap} from './convoy-map.mjs?v=1';

export const RUN={
  bus:{n:4,pax:24,seats:44,gap:17,hp:100,lane:6,repair:32},
  v:{cruise:14,rush:19,acc:7},
  pick:{look:142,commit:64},                       // 離路口多遠開始看路、多遠定案
  rocket:{v:74,dmg:12,guard:27,aim:1.15,gap:[5,7.5],self:240},
  stop:{t:8,pax:14},
  foe:{ap:7000,tier:450,boss:6.5,live:6,stay:24},
  boss:{gap:6.4,charge:2.9,dmg:46,cut:.055},
  save:.6,                                         // 車毀時換到別輛的比例
};
export const ROAD={
  block:{name:'路障',col:'rd',hex:0xff5a3c},
  air:{name:'空襲',col:'am',hex:0xffb04a},
  chase:{name:'追兵',col:'am',hex:0xffb04a},
  people:{name:'等車的人',col:'gr',hex:0x6dffa0},
  clear:{name:'安全',col:'cy',hex:0x7fdfff},
};
const _p=V(),_q=V(),_r=V(),_at={},_m=new THREE.Matrix4(),_o=new THREE.Object3D(),UP=V(0,1,0);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const node=(n)=>({x:n[0]*BLOCK,z:n[1]*BLOCK});

// 線段 a→b 上離 p 最近的距離
export function lineGap(a,b,p){
  const ab=_q.subVectors(b,a),t=clamp(_r.subVectors(p,a).dot(ab)/Math.max(.001,ab.lengthSq()),0,1);
  return _r.copy(a).addScaledVector(ab,t).distanceTo(p);
}
// 一輛車毀了：六成的人換到還有座位的車上
export function transfer(buses,lost){
  let room=Math.round(lost.pax*RUN.save),moved=0;
  for(const b of buses.filter(b=>b.live&&b!==lost).sort((a,c)=>a.pax-c.pax)){const k=Math.min(room,RUN.bus.seats-b.pax);if(k>0){b.pax+=k;room-=k;moved+=k;}}
  const gone=lost.pax-moved;lost.pax=0;return {moved,gone};
}

export class ConvoyRun extends Mission {
  constructor(C,enc,plan){
    super(C,enc,plan.legs);
    this.plan=plan;this.tier=C.def.tier??1;
    this.map=streetMap(plan.district);
    const save=C.cp?.convoy;
    this.buses=Array.from({length:RUN.bus.n},(_,i)=>({i,x:0,z:0,dx:1,dz:0,turn:0,hp:save?.hp[i]??RUN.bus.hp,pax:save?.pax[i]??RUN.bus.pax,live:save?save.live[i]:true,burn:0,flash:0,tilt:0}));
    this.offers=save?.offers??0;this.lost=save?.lost??0;
    this.raid=[];this.rockets=[];this.v=0;this.s=0;this.stopAt=null;this.state='roll';
    this.from=save?.from??plan.from;this.at=save?.at??plan.start;this.next=null;
    this.marks={x:0,z:0};
  }
  get pax(){return this.buses.reduce((n,b)=>n+(b.live?b.pax:0),0);}
  get alive(){return this.buses.filter(b=>b.live);}
  // 車隊快撐不住時，敵人慢一點、輕一點：緊張但救得回來
  get mercy(){const n=this.buses.reduce((k,b)=>k+b.hp,0)/(RUN.bus.hp*RUN.bus.n);return n<.25?.3:n<.5?.5:n<.75?.8:1;}
  get lead(){return this.alive[0]??this.buses[0];}
  get resultRows(){return [['救到的乘客',`${this.pax} 人`],['巴士',`${this.alive.length}／${RUN.bus.n} 輛`]];}
  grade(r,S){
    const all=RUN.bus.n*RUN.bus.pax+RUN.stop.pax*Math.max(2,Math.min(4,this.offers)),time=clamp((this.plan.par*1.9-S.time)/(this.plan.par*.9),0,1);
    return .76*Math.min(1,this.pax/all)+.12*time+.12*clamp(1-S.dmgTaken/(this.C.player.apMax*1.5),0,1);
  }
  pilot(dt,input){return this.phase==='play'&&!this.C.dead?this.glide(dt,input):input;}

  prepare(){
    const C=this.C,w=C.world;
    this.convoy=w.klConvoy;if(this.convoy)this.convoy.free=true;
    // 行車線被柱子或攤位擋住的街不開
    const shut=new Set();
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)for(const m of this.map.near([i,j]))if(this.jammed([i,j],m))shut.add(linkKey([i,j],m));
    this.map=streetMap(this.plan.district,shut);
    this.build();this.begin0();
  }
  jammed(a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],w=this.C.world;
    for(let q=4;q<BLOCK;q+=6)for(const k of [-1.1,1.1]){
      const x=a[0]*BLOCK+dx*q+dz*(RUN.bus.lane+k),z=a[1]*BLOCK+dz*q-dx*(RUN.bus.lane+k);
      if(w.support(x,z,.6,6)>1.1)return true;
    }
    return false;
  }
  build(){
    const scene=this.C.scene,g=this.stuff=new THREE.Group();g.name='車隊任務';scene.add(g);
    // 選路箭頭：貼在路面上，往前流動
    const tri=new THREE.BufferGeometry();
    tri.setAttribute('position',new THREE.Float32BufferAttribute([-4,0,-1.6, 0,0,1.8, 0,0,.2, 0,0,1.8, 4,0,-1.6, 0,0,.2, -4,0,-1.6, 0,0,.2, -4,0,-3.1, 4,0,-1.6, 4,0,-3.1, 0,0,.2],3));
    this.arrows=new THREE.InstancedMesh(tri,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.92,side:THREE.DoubleSide,depthWrite:false,toneMapped:false}),40);
    this.arrows.count=0;
    // 瞄準巴士的紅線
    this.lasers=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,5,1,true).rotateX(Math.PI/2).translate(0,0,.5),new THREE.MeshBasicMaterial({color:new THREE.Color(5,.35,.2),transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}),8);
    this.lasers.count=0;
    // 路障：水泥護欄、拒馬、砂包、翻倒的貨櫃
    const cube=new THREE.BoxGeometry(),wall=this.wall=new THREE.InstancedMesh(cube,trimLook(new THREE.MeshStandardMaterial({roughness:.84,metalness:.06}),this.C.world.A||{}),96);
    let n=0;const c=new THREE.Color(),put=(x,y,z,w,h,d,hex,ry=0,rz=0,rx=0)=>{_o.position.set(x,y,z);_o.rotation.set(rx,ry,rz);_o.scale.set(w,h,d);_o.updateMatrix();wall.setMatrixAt(n,_o.matrix);wall.setColorAt(n++,c.setHex(hex));};
    for(let i=0;i<8;i++){const x=-12.2+i*3.5,y=(i%3-1)*.10;put(x,.22,y,3.2,.44,1.0,0x9b9789,y);put(x,.80,y,3.2,.80,.42,0xaba798,y);put(x,1.06,y+.22,2.2,.20,.03,i%2?0xb8452c:0xd9d2bf,y);}
    for(const [x,z,a] of [[-8,4.4,.3],[-1.5,5,1.1],[6,4.2,.7],[11,5.2,.2]])for(const k of [0,1,2])put(x,1.0,z,.20,2.9,.20,0x5d4a3e,a+k*2.09,.9);
    for(let i=0;i<9;i++)put(-6+i*1.15,.24+(i%2)*.38,-2.4,1.05,.4,.62,[0x8a7d62,0x7c705a,0x94866a][i%3],.1*(i%3));
    put(9.4,1.32,-3.6,6.1,2.5,2.44,0x7e3a2c,.42);for(let i=0;i<7;i++)put(9.4+Math.cos(.42)*(-2.6+i*.87)+Math.sin(.42)*1.24,1.32,-3.6-Math.sin(.42)*(-2.6+i*.87)+Math.cos(.42)*1.24,.14,2.3,.08,0x5f2b21,.42);
    put(-10.4,.95,-3,4.4,1.1,1.8,0x3c4448,-.5,.08);put(-10.5,1.7,-3,2.3,.75,1.6,0x23282a,-.5,.08);
    // 後排：兩公尺寬的混凝土擋牆與疊起來的貨櫃，遠遠就看得到路斷了
    for(let i=0;i<7;i++){const x=-7.2+i*2.05;put(x,2.1,-6.4,1.92,4.2,.34,0xa9a598,0);put(x,.28,-6.4,1.92,.56,1.5,0x8f8b7e,0);}
    for(const [x,y,z,a,hex] of [[-11.2,1.32,-8.6,1.35,0x2f5560],[11.3,1.32,-8.4,1.72,0x80502c],[10.9,3.9,-8.2,1.5,0x4c5a49]]){put(x,y,z,6.1,2.55,2.44,hex,a);for(let i=0;i<9;i++){const q=-2.7+i*.68,c=Math.cos(a),s=Math.sin(a);put(x+c*q,y,z-s*q,.12,2.4,2.56,new THREE.Color(hex).multiplyScalar(.72).getHex(),a);}}
    wall.count=n;wall.visible=false;wall.castShadow=wall.receiveShadow=true;
    // 等車的人
    this.crowd=new THREE.InstancedMesh(person(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),RUN.stop.pax);
    this.crowd.visible=false;this.crowd.castShadow=true;
    for(const m of [this.arrows,this.lasers,wall,this.crowd]){m.frustumCulled=false;g.add(m);}
  }
  begin0(){
    this.trail=new Trail(RUN.bus.lane);this.trail.start(this.from,this.at);
    this.s=this.trail.length;this.edge=this.trail.length;this.used??=new Set([linkKey(this.from,this.at)]);
    this.pose(0);
  }

  // ---- 段落
  onEnter(L,first){
    this.goal=L.to??this.at;this.slack=L.slack??2;this.people=L.people??1;this.stopAt=null;this.sent=0;this.killed=0;this.waveT=1;this.hero=null;this.leaving=0;
    this.used=new Set([linkKey(this.from,this.at)]);this.opts=null;this.choice=null;
    this.state=L.type==='drive'?'roll':L.type;
    if(L.type==='drive')this.plot();
    if(L.type==='boss')this.openBoss(L);
  }
  onLeave(L){
    for(const b of this.alive)b.hp=Math.min(RUN.bus.hp,b.hp+RUN.bus.repair);
    if(L.type==='drive')for(const e of this.raid)if(e.frontActor.role!=='air')e.frontActor.late=true;
  }
  checkpoint(){
    super.checkpoint({convoy:{from:this.from,at:this.at,hp:this.buses.map(b=>b.hp),pax:this.buses.map(b=>b.pax),live:this.buses.map(b=>b.live),offers:this.offers,lost:this.lost}});
  }
  // 續玩時站在車隊旁邊的路口
  spot(){const a=node(this.at),b=node(this.from);return {x:a.x,z:a.z,yaw:Math.atan2(a.x-b.x,a.z-b.z)};}
  tick(dt,L){
    this.roll(dt);this.flyRockets(dt);
    this.raid=this.raid.filter(e=>{if(e.dead&&!e.frontActor.paid){e.frontActor.paid=true;this.killed++;this.C.player.en=Math.min(100,this.C.player.en+18);}return !e.dead&&!e.gone;});
    for(const e of this.raid)this.act(e,dt);
    let done=false;
    if(L.type==='drive')done=this.driveStep(dt,L);
    else if(L.type==='hold')done=this.holdStep(dt,L);
    else done=this.bossStep(dt,L);
    this.show(dt,L);
    if(!this.alive.length&&!this.C.dead){
      const C=this.C;C.dead=true;C.say('車隊全滅','再帶他們走一次',4,'rd');C.audio.alert('danger');
      C.events.push({t:2.2,fn:()=>C.onEnd(false)});
    }
    return done&&!this.C.dead;
  }

  // ---- 車隊行駛
  roll(dt){
    const L=this.cur,rush=this.raid.some(e=>e.frontActor.role==='chase'),want=this.halted?0:rush?RUN.v.rush:RUN.v.cruise;
    let v=want;
    if(this.stopAt!==null)v=Math.min(v,Math.sqrt(Math.max(0,2*RUN.v.acc*.8*(this.stopAt-this.s))));
    v=Math.min(v,Math.sqrt(Math.max(0,2*RUN.v.acc*(this.trail.length-this.s))));
    this.v+=clamp(v-this.v,-RUN.v.acc*1.6*dt,RUN.v.acc*.7*dt);
    this.s=Math.min(this.trail.length,this.s+Math.max(0,this.v)*dt);
    this.pose(dt);
  }
  pose(dt){
    let k=0;
    for(const b of this.buses){
      if(!b.live){b.burn-=dt;if(b.burn<0){b.burn=.12;this.C.fx.trail(_p.set(b.x+rand(-3,3),2.6,b.z+rand(-1,1)));}continue;}
      this.trail.at(this.s-k*RUN.bus.gap-6,_at);k++;
      const px=b.x,pz=b.z,cross=b.dx*_at.dz-b.dz*_at.dx;
      b.x=_at.x;b.z=_at.z;b.dx=_at.dx;b.dz=_at.dz;
      b.v=dt>0?Math.hypot(b.x-px,b.z-pz)/dt:0;
      b.turn=this.halted&&this.v<.5?2:this.turning??0;
      b.flash=Math.max(0,b.flash-dt);b.tilt=damp(b.tilt,clamp(cross*3,-.03,.03),4,dt||.016);
      if(b.hp<55&&(b.burn-=dt)<0){b.burn=b.hp<28?.09:.22;this.C.fx.trail(_p.set(b.x-b.dx*4,3.4,b.z-b.dz*4));}
    }
    this.convoy?.place(this.buses,dt);
  }

  // ---- 選路
  plot(){
    // 前面路口能走哪些街
    this.choice=null;this.opts=null;
    if(same(this.at,this.goal))return;
    this.opts=deal(choices(this.map,this.from,this.at,this.goal,this.used,this.slack),{people:this.people,deck:this.cur.deck});
    this.opts.forEach(o=>{o.ang=Math.atan2(o.n[0]-this.at[0],o.n[1]-this.at[1]);});
    this.choice=this.opts[0]??null;
  }
  driveStep(dt,L){
    const C=this.C,p=C.player,a=node(this.at),gone=this.trail.length-this.s;       // trail 尾端＝路口前 14 公尺
    if(this.job)this.jobStep(dt);
    if(same(this.at,this.goal)){
      this.stopAt=this.trail.length;
      return !this.job&&gone<26;
    }
    if(!this.opts)this.plot();
    if(this.opts.length>1&&gone<RUN.pick.look+30){
      let best=null,score=1e9;
      for(const o of this.opts){
        const mx=a.x+(o.n[0]-this.at[0])*82,mz=a.z+(o.n[1]-this.at[1])*82,d=Math.hypot(p.pos.x-mx,p.pos.z-mz)-(o===this.choice?14:0);
        if(d<score){score=d;best=o;}
      }
      // 還留在車隊後面就維持原案
      if(best&&best!==this.choice&&Math.hypot(p.pos.x-a.x,p.pos.z-a.z)<250){this.choice=best;C.audio.ui('move');}
    }
    if(gone<RUN.pick.commit&&this.choice)this.commit(this.choice);
    return false;
  }
  commit(o){
    const C=this.C,at=this.at,into=[o.n[0]-at[0],o.n[1]-at[1]],was=[at[0]-this.from[0],at[1]-this.from[1]];
    this.trail.turn(this.from,at,o.n);
    this.used.add(linkKey(at,o.n));this.slack-=Math.max(0,o.d-(this.opts[0]?.d??o.d));
    this.turning=Math.sign(was[0]*into[1]-was[1]*into[0]);C.events.push({t:6,fn:()=>{this.turning=0;}});
    if(this.opts.some(q=>q.kind==='people'))this.offers++;
    this.from=at;this.at=o.n;this.opts=null;this.choice=null;
    this.job={kind:o.kind,end:this.trail.length,mid:this.trail.length-66,t:0,on:false};
    if(o.kind==='people')this.people--;
    if(o.kind!=='clear')C.note(ROAD[o.kind].name,ROAD[o.kind].col);
    C.audio.ui('confirm');this.openJob();
  }
  openJob(){
    const J=this.job,n=2+Math.min(2,Math.floor(this.tier/2));
    this.trail.at(J.mid,_at);const x=_at.x-_at.dz*RUN.bus.lane,z=_at.z+_at.dx*RUN.bus.lane,dx=_at.dx,dz=_at.dz;   // 路中央
    Object.assign(J,{x,z,dx,dz});
    if(J.kind==='block'){
      this.stopAt=J.mid-34;this.wall.visible=true;this.wall.position.set(x,.16,z);this.wall.rotation.y=Math.atan2(dx,dz)+Math.PI;
      const kinds=['heavy','grunt','brawler'];
      for(let i=0;i<n;i++)this.raider(kinds[i%3],[x+dx*(13+i*11)+dz*(i%2?8:-8),z+dz*(13+i*11)-dx*(i%2?8:-8)],'guard',{delay:i*.35});
    }else if(J.kind==='air'){
      for(let i=0;i<n;i++)this.raider(i%2?'grunt':'ace',[x+dx*(150+i*30)+dz*40*(i-1),z+dz*(150+i*30)-dx*40*(i-1)],'air');
    }else if(J.kind==='chase'){
      for(let i=0;i<n;i++){this.trail.at(this.s-120-i*26,_at);this.raider(i%2?'brawler':'grunt',[_at.x,_at.z],'chase',{slot:i,back:120+i*26});}
    }else if(J.kind==='people'){
      this.stopAt=J.mid;this.crowd.visible=true;J.left=RUN.stop.pax;
      for(let i=0;i<n-1;i++)this.raider(i%2?'brawler':'grunt',[x+dx*(74+i*14)+dz*(i%2?9:-9),z+dz*(74+i*14)-dx*(i%2?9:-9)],'guard',{delay:1.5+i*2.5});
      this.seat(1);
    }
  }
  jobStep(dt){
    const J=this.job,C=this.C;J.t+=dt;
    if(J.kind==='block'){
      // 剩一台時第二批從路障後面補上
      const left=this.raid.filter(e=>e.frontActor.role==='guard').length;
      if(!J.more&&left<=1&&J.t>1.2){J.more=true;const n=1+Math.min(2,Math.floor(this.tier/2));for(let i=0;i<n;i++)this.raider(i%2?'grunt':'brawler',[J.x+J.dx*(20+i*12)-J.dz*(i%2?9:-9),J.z+J.dz*(20+i*12)+J.dx*(i%2?9:-9)],'guard',{delay:i*.4});}
      if(!this.raid.some(e=>e.frontActor.role==='guard')&&J.t>1.2){
        for(let i=0;i<4;i++)C.events.push({t:i*.12,fn:()=>{const k=i*8-12;C.fx.explosion(_p.set(J.x+J.dz*k,1.6,J.z-J.dx*k).clone(),1.5);}});
        C.audio.explosion(_p.set(J.x,2,J.z),1.6);C.events.push({t:.3,fn:()=>{this.wall.visible=false;}});
        C.note('路開了','gr');this.stopAt=null;this.job=null;
      }
    }else if(J.kind==='people'){
      if(this.v<.4&&J.mid-this.s<4){
        J.on=(J.on||0)+dt;const inside=Math.floor(clamp(J.on/RUN.stop.t,0,1)*RUN.stop.pax);
        while(RUN.stop.pax-J.left<inside){J.left--;this.board();}
        this.seat(1-inside/RUN.stop.pax);
        if(J.left<=0){C.note(`上車　+${RUN.stop.pax}`,'gr');C.audio.ui('confirm');this.crowd.visible=false;this.stopAt=null;this.job=null;}
      }
    }else if(this.s>J.end-30||!this.raid.length&&J.t>2)this.job=null;
  }
  board(){const b=this.alive.filter(b=>b.pax<RUN.bus.seats).sort((a,c)=>a.pax-c.pax)[0];if(b)b.pax++;}
  // 站牌旁排隊的人，越來越少
  seat(k){
    const J=this.job,n=Math.round(RUN.stop.pax*k);
    for(let i=0;i<n;i++){
      const q=-9+i*1.35,side=RUN.bus.lane+9.6+(i%3)*.5;
      _o.position.set(J.x+J.dx*q+J.dz*side,.36,J.z+J.dz*q-J.dx*side);_o.rotation.set(0,Math.atan2(-J.dz,J.dx)+(i%5-2)*.3,0);_o.scale.setScalar(.92+(i*7%5)*.04);_o.updateMatrix();this.crowd.setMatrixAt(i,_o.matrix);
      this.crowd.setColorAt(i,new THREE.Color([0xb9a58c,0x6f8799,0x9c5a4c,0xc9c4b4,0x55624e,0x7b6a8c][i*5%6]));
    }
    this.crowd.count=n;this.crowd.instanceMatrix.needsUpdate=true;if(this.crowd.instanceColor)this.crowd.instanceColor.needsUpdate=true;
  }

  // ---- 守車站
  holdStep(dt,L){
    this.halted=true;
    const live=this.raid.filter(e=>!e.frontActor.late).length,n=L.n;
    this.sent??=0;
    if((this.waveT-=dt)<=0&&this.sent<n&&live<(L.live??3)){
      this.waveT=L.gap??2.2;
      const roads=this.map.near(this.at),r=roads[this.sent%roads.length],a=node(this.at),dx=r[0]-this.at[0],dz=r[1]-this.at[1],side=this.sent%2?7:-7;
      const kinds=L.kinds??['grunt','brawler','ace'],kind=kinds[this.sent%kinds.length],air=kind==='ace';
      if(air)this.raider(kind,[a.x+dx*170,a.z+dz*170],'air');
      else this.raider(kind,[a.x+dx*76+dz*side,a.z+dz*76-dx*side],'guard',{reach:150});
      this.sent++;
    }
    const over=this.sent>=n&&!this.raid.length;
    if(over)this.halted=false;
    return over;
  }

  // ---- 出口的頭目：蓄力時打斷，或用護盾擋在前面
  openBoss(L){
    const a=node(this.at),out=L.exit,dx=out[0]-this.at[0],dz=out[1]-this.at[1];
    this.halted=true;this.exit=out;this.axis={x:dx,z:dz};this.gate={x:a.x+dx*92,z:a.z+dz*92};
    const e=this.raider(L.kind,[this.gate.x,this.gate.z],'boss',{});
    e.label=L.boss;e.bossName=L.boss;e.ap=e.apMax=L.ap*RUN.foe.boss;this.C.boss=e;
    Object.assign(e.frontActor,{cool:4,charge:0,help:0});this.hero=e;
  }
  bossStep(dt,L){
    const C=this.C,e=this.hero;
    if(e&&!e.dead&&!e.gone)return false;
    if(!this.leaving){
      this.leaving=.01;this.halted=false;this.stopAt=null;C.note('出口打開了','gr');
      this.trail.turn(this.from,this.at,this.exit);this.aimBus=null;
      for(const o of this.raid)this.C.damageEnemy(o,o.ap+1,0,o.chest(V()),UP);
    }
    this.leaving+=dt;
    return this.leaving>6.5;
  }
  bossAct(e,dt){
    const S=e.frontActor,C=this.C,K=RUN.boss,G=this.gate,ax=this.axis,L=this.cur,rage=e.ap<e.apMax*.5;
    S.go=(S.go??0)+dt*(S.charge>0?0:rage?.62:.45);
    const side=Math.sin(S.go)*26,lift=L.kind==='ace'?16+4*Math.sin(S.go*1.7):0;
    const x=G.x+ax.z*side*.36+ax.x*Math.cos(S.go*.7)*16,z=G.z-ax.x*side*.36+ax.z*Math.cos(S.go*.7)*16,y=C.world.support(x,z,3,12)+lift;
    const b=S.bus?.live?S.bus:this.lead,to=_q.set(b.x,2,b.z),face=S.charge>0?Math.atan2(b.x-x,b.z-z):Math.atan2(C.player.pos.x-x,C.player.pos.z-z),aim=S.charge>0?to.clone():this.chest(V());
    _p.set(x,y,z);
    if(lift)this.fly(e,dt,_p,face,{aim,boost:.6});else this.walk(e,dt,_p,face,aim);
    if(rage&&S.help<1){S.help=1;this.C.note('護衛來了','rd');for(const k of [-1,1])this.raider(k>0?'brawler':'grunt',[G.x+ax.z*k*10-ax.x*20,G.z-ax.x*k*10-ax.z*20],'guard',{});}
    if(S.charge>0){
      S.charge-=dt;e.warn=1;this.aimAtBus(e,b,1-S.charge/K.charge);
      if(S.mark-e.ap>e.apMax*K.cut||e.stagT>0){S.charge=0;S.cool=K.gap*.75;C.note('打斷','gr');C.slowmo=Math.max(C.slowmo,.25);C.od.gauge=Math.min(1,C.od.gauge+.1);return;}
      if(S.charge<=0){
        S.cool=K.gap*(rage?.72:1);const from=this.muzzle(e),end=V(b.x,2,b.z);
        const shield=C.shield.active&&lineGap(from,end,this.chest(_p))<13;
        if(shield)end.copy(this.chest(_p));
        C.fx.beam(from,end,'enemy');C.audio.enemyBeam(e.pos);
        if(shield){C.note('擋下主砲','gr');C.od.gauge=Math.min(1,C.od.gauge+.2);C.hurt(500,from,'beam',e);}
        else this.strike(b,K.dmg);
      }
      return;
    }
    e.warn=0;S.cool-=dt;
    if(S.cool<=0&&this.alive.length){S.charge=K.charge;S.mark=e.ap;S.bus=this.alive[Math.floor(Math.random()*this.alive.length)];C.audio.alert('lock');return;}
    this.shootBack(e,dt,e.los&&S.cool>1,300,[2,3]);
  }

  // ---- 敵機：role＝guard 擋路、air 繞著車隊、chase 從後面追、boss
  raider(kind,[x,z],role,{delay=0,slot=0,back=0}={}){
    if(this.raid.length>=RUN.foe.live&&role!=='boss')return null;
    const w=this.C.world,air=role==='air',y=air?Math.max(w.support(x,z,6,1e4)+14,40):w.support(x,z,3,12);
    const e=this.spawn(kind,V(x,y+(air?0:150),z),{ap:Math.round((RUN.foe.ap+RUN.foe.tier*this.tier)*(kind==='heavy'?1.5:1)),name:{guard:'攔路機',air:'空襲機',chase:'追兵',boss:''}[role]});
    Object.assign(e.frontActor,{role,home:{x,z},drop:role==='guard'||role==='boss'?-delay:9,slot,back,fire:rand(1,2.4),go:rand(0,6)});
    this.raid.push(e);return e;
  }
  act(e,dt){
    const S=e.frontActor,C=this.C,w=C.world,p=C.player;
    if(S.drop<.85){
      // 從天上降下來
      S.drop+=dt;const g=w.support(S.home.x,S.home.z,3,12),k=clamp(S.drop/.85,0,1);
      _p.set(S.home.x,g+150*(1-k)**1.6,S.home.z);this.fly(e,dt,_p,Math.atan2(this.lead.x-S.home.x,this.lead.z-S.home.z),{boost:1});
      if(S.drop>=.85){C.fx.dust(_p.clone(),1.6);C.audio.impact(_p,'armor');}
      return;
    }
    if(S.role==='boss')return this.bossAct(e,dt);
    const bus=this.pickBus(e),face=Math.atan2((bus?.x??p.pos.x)-e.pos.x,(bus?.z??p.pos.z)-e.pos.z);
    if(S.role==='air'){
      const c=this.alive[S.slot%Math.max(1,this.alive.length)]??this.lead,a=S.phase+S.age*.62*(S.phase>3?1:-1),r=62+12*Math.sin(S.age*.8);
      _r.set(c.x+Math.sin(a)*r,0,c.z+Math.cos(a)*r);
      const dx=_r.x-e.pos.x,dz=_r.z-e.pos.z,go=Math.hypot(dx,dz),step=Math.min(go,74*dt*(e.stagT>0?.3:1)),k=go>.01?step/go:0,x=e.pos.x+dx*k,z=e.pos.z+dz*k;
      const roof=Math.max(w.support(x,z,6,1e4),w.support(x+dx*k*24,z+dz*k*24,6,1e4));
      _p.set(x,damp(e.pos.y,Math.max(roof+9,30+4*Math.sin(S.age+S.phase)),roof+6>e.pos.y?5:1.6,dt),z);
      this.fly(e,dt,_p,face,{aim:bus?_q.set(bus.x,2,bus.z).clone():null,boost:.8});
    }else if(S.role==='chase'){
      S.back=Math.max(34+S.slot*15,S.back-dt*(this.v>6?7:15));
      const tail=(this.alive.length-1)*RUN.bus.gap+12;
      this.trail.at(this.s-tail-S.back,_at);const o=(S.slot%2?1:-1)*4.5-RUN.bus.lane+Math.sin(S.age*1.1)*1.5;
      _p.set(_at.x+_at.dz*o,0,_at.z-_at.dx*o);_p.y=w.support(_p.x,_p.z,3,e.pos.y+4);
      if(e.pos.y>_p.y+30)e.pos.y=_p.y;
      this.walk(e,dt,_p,Math.atan2(_at.dx,_at.dz),bus?_q.set(bus.x,2,bus.z).clone():null);
    }else{
      // 擋路的在原地左右晃；車隊走遠了就跟上去
      S.go+=dt*(e.stagT>0?0:.8);const h=S.home,far=flat(h,this.lead);
      if(far>120&&!this.job&&this.cur.type==='drive'){const k=dt*15/far;h.x+=(this.lead.x-h.x)*k;h.z+=(this.lead.z-h.z)*k;}
      const k=Math.sin(S.go)*3.2;_p.set(h.x+k*Math.cos(face),0,h.z-k*Math.sin(face));_p.y=w.support(_p.x,_p.z,3,e.pos.y+4);
      this.walk(e,dt,_p,face,bus?_q.set(bus.x,2,bus.z).clone():this.chest(V()));
    }
    // 空襲機打一陣子就走；追兵追過下一個路口就放棄
    if((S.role==='air'||S.role==='chase')&&this.cur.type==='drive'&&S.age>RUN.foe.stay&&!(S.aim>0)){this.discard(e);C.note(S.role==='air'?'空襲機撤了':'甩掉追兵','gr');return;}
    if(flat(e.pos,this.lead)>420){this.discard(e);return;}
    this.attack(e,dt,bus);
  }
  pickBus(e){
    const S=e.frontActor;
    if((S.look=(S.look??0)-dt0)<=0||!S.bus?.live){
      S.look=1.6;let best=null,d=230;for(const b of this.alive){const q=flat(b,e.pos)+rand(0,30);if(q<d){d=q;best=b;}}S.bus=best;
    }
    return S.bus;
  }
  attack(e,dt,bus){
    const S=e.frontActor,C=this.C,K=RUN.rocket;
    if(C.dead)return;
    if(e.stagT>0){if(S.aim>0){S.aim=0;S.fire=rand(2.5,4);C.note('打斷','gr');}e.warn=0;return;}
    S.fire-=dt;
    if(S.aim>0){
      e.warn=1;S.aim-=dt;
      if(!S.tgt?.live){S.aim=0;return;}
      this.aimAtBus(e,S.tgt,1-S.aim/S.T);
      if(S.aim<=0){this.launch(e,S.tgt);S.fire=rand(...K.gap)*C.tier.fire/this.mercy;}
      return;
    }
    e.warn=0;
    if(S.fire>0)return;
    // 車隊同時只會被兩台瞄準；其餘的打你
    const busy=this.raid.filter(o=>o.frontActor.aim>0).length,near=e.pos.distanceTo(C.player.pos)<90;
    if(bus&&busy<2&&!(near&&Math.random()<.5)){S.aim=S.T=K.aim+Math.max(0,4-this.tier)*.16;S.tgt=bus;}
    else if(e.los){C.shell(e,this.muzzle(e),this.chest(V()),250,190);S.fire=rand(2.6,4)*C.tier.fire;}
    else S.fire=.6;
  }
  aimAtBus(e,b,k){(this.beams??=[]).push({a:this.muzzle(e),b:V(b.x,2,b.z),k});b.flash=.2;}
  launch(e,bus){
    const C=this.C,p=this.muzzle(e),v=_q.set(bus.x-p.x,8-p.y+6,bus.z-p.z).normalize().multiplyScalar(RUN.rocket.v);
    this.rockets.push({pos:p,vel:v.clone(),bus,t:0,h:C.fx.missile('enemy')});C.audio.missileLaunch3d(p);C.fx.muzzle(p,v,'cannon');
  }
  flyRockets(dt){
    const C=this.C,K=RUN.rocket,me=this.chest(V());
    this.rockets=this.rockets.filter(r=>{
      r.t+=dt;const b=r.bus,to=_q.set(b.x+b.dx*(b.v||0)*.15,1.8,b.z+b.dz*(b.v||0)*.15).sub(r.pos),d=to.length();
      r.vel.lerp(to.multiplyScalar(K.v/Math.max(d,.1)),1-Math.exp(-4.5*dt)).setLength(K.v);
      const was=r.pos.clone();r.pos.addScaledVector(r.vel,dt);r.h.pos.copy(r.pos);r.h.dir.copy(r.vel).normalize();
      const end=(big=1)=>{C.fx.missileEnd(r.h);C.fx.explosion(r.pos.clone(),big);C.audio.explosion(r.pos,big);return false;};
      const gap=r.pos.distanceTo(me);
      if(C.shield.active&&gap<K.guard){C.note('擋下','gr');C.stats.blocked=(C.stats.blocked||0)+1;C.od.gauge=Math.min(1,C.od.gauge+.06);C.hero.shieldField?.hit(r.pos);return end(1);}
      if(gap<7){C.hurt(K.self,was,'missile');return end(1.1);}
      if(d<4.5||r.pos.y<.6){if(b.live&&flat(b,r.pos)<8)this.strike(b,K.dmg);return end(1.3);}
      if(r.t>.25&&C.world.raycast(was,r.pos,null)>=0||r.t>8)return end(1);
      return true;
    });
  }
  strike(b,dmg){
    if(!b.live)return;
    const C=this.C;
    b.hp-=dmg*C.tier.dmg*this.mercy;b.flash=.8;
    if(b.hp>0){if(b.hp<30&&!b.told){b.told=true;C.note(`${b.i+1} 號車快撐不住`,'rd');C.audio.alert('danger');}return;}
    b.hp=0;b.live=false;b.tilt=.07;
    const {moved,gone}=transfer(this.buses,b);this.lost+=gone;
    C.fx.explosion(V(b.x,2,b.z),2.6);C.audio.explosion(V(b.x,2,b.z),2.4);
    C.say(`${b.i+1} 號車沒了`,`${moved} 人換車`,2.6,'rd');
    // 後面的車補上來：前進距離跟著改，畫面不跳
    const k=this.buses.filter(o=>o.live&&o.i<b.i).length;if(k===0&&this.alive.length)this.s-=RUN.bus.gap;
  }

  // ---- 畫面提示
  show(dt,L){
    const C=this.C,T=this.clock,a=node(this.at);
    // 紅線
    let n=0;for(const q of this.beams??[]){if(n>=8)break;_m.lookAt(q.b,q.a,UP);_o.position.copy(q.a);_o.quaternion.setFromRotationMatrix(_m);const r=.05+.16*q.k;_o.scale.set(r,r,q.a.distanceTo(q.b));_o.updateMatrix();this.lasers.setMatrixAt(n++,_o.matrix);}
    _o.quaternion.identity();this.lasers.count=n;this.lasers.instanceMatrix.needsUpdate=true;
    this.enc.warn=(this.beams??[]).map(q=>({x:q.a.x,y:q.a.y+6,z:q.a.z}));this.beams=[];
    // 路面箭頭與各條路的標籤
    this.waypoints=[];n=0;
    if(this.opts?.length&&L.type==='drive')for(const o of this.opts){
      const on=o===this.choice,dx=o.n[0]-this.at[0],dz=o.n[1]-this.at[1],R=ROAD[o.kind];
      if(this.opts.length>1||on)this.waypoints.push({name:o.kind==='people'?`+${RUN.stop.pax} 人`:R.name,col:R.col,on,position:V(a.x+dx*(on?64:52),on?17:13,a.z+dz*(on?64:52))});
      if(!on)continue;
      const col=new THREE.Color(R.hex).multiplyScalar(1.5);
      for(let i=0;i<14;i++){const q=18+((i*9+T*17)%126);_o.position.set(a.x+dx*q,.42,a.z+dz*q);_o.rotation.set(0,Math.atan2(dx,dz),0);_o.scale.setScalar(1.15);_o.updateMatrix();this.arrows.setMatrixAt(n,_o.matrix);this.arrows.setColorAt(n++,col);}
    }
    this.arrows.count=n;this.arrows.instanceMatrix.needsUpdate=true;if(this.arrows.instanceColor)this.arrows.instanceColor.needsUpdate=true;
    // 標題與標記
    const c=this.lead,far=flat(c,C.player.pos),J=this.job;
    this.title=`末班車隊　${this.pax} 人`;
    this.hint=far>330?'車隊落在後面，回去':J?.kind==='block'?'打掉路障':J?.kind==='people'&&this.v<.5?`上車中　${RUN.stop.pax-J.left}／${RUN.stop.pax}`:L.type==='hold'?`守住車隊　${Math.max(0,L.n-this.killed)}`:L.type==='boss'?this.leaving?'跟車隊出城':this.hero?.frontActor.charge>0?'打斷它，或開盾擋在前面':'打開出口':this.opts?.length>1?'飛到哪條街，車隊就跟到哪':L.tip;
    if(J?.kind==='block')this.mark(J.x,12,J.z);
    else if(far>200)this.mark(c.x,9,c.z);
    else if(L.type==='drive'){const g=node(this.goal);this.mark(g.x,14,g.z);}
    else if(this.hero&&!this.hero.dead)this.mark(this.hero.pos.x,this.hero.pos.y+20,this.hero.pos.z);
    else this.marker=null;
    this.gauges=this.buses.map(b=>({label:`${b.i+1} 號車`,sub:b.live?`${b.pax} 人`:'—',v:b.hp/RUN.bus.hp,col:!b.live||b.hp<30?'rd':b.hp<60?'am':'gr',alert:b.live&&b.flash>.01}));
    this.chart={at:this.at,from:this.from,goal:this.goal,opts:this.opts,choice:this.choice,near:this.map.near,buses:this.buses,foes:this.raid,me:C.player};
  }
  radar(out){for(const b of this.buses)if(b.live)out.push({x:b.x,z:b.z,kind:'ally'});}
  dispose(){
    for(const r of this.rockets)this.C.fx.missileEnd(r.h);this.rockets=[];
    if(this.convoy)this.convoy.free=false;
    if(this.stuff){this.stuff.removeFromParent();this.stuff.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.();});this.stuff=null;}
    super.dispose();
  }
}
const dt0=1/60;
// 站著等車的人：頭、軀幹、手、腿、背包，衣服顏色由實例決定
function person(){
  const parts=[],add=(g,x,y,z,k)=>{const n=g.toNonIndexed().translate(x,y,z),c=new Float32Array(n.attributes.position.count*3);for(let i=0;i<c.length;i+=3){c[i]=k[0];c[i+1]=k[1];c[i+2]=k[2];}n.setAttribute('color',new THREE.BufferAttribute(c,3));n.deleteAttribute('uv');parts.push(n);};
  const skin=[.62,.42,.31],cloth=[1,1,1],dark=[.16,.17,.2];
  add(new THREE.SphereGeometry(.115,10,8).scale(1,1.2,1.05),0,1.60,0,skin);add(new THREE.SphereGeometry(.125,10,6,0,6.3,0,1.7).scale(1,1.15,1.1),0,1.63,-.015,[.07,.06,.06]);
  add(new THREE.CapsuleGeometry(.17,.34,4,10).scale(1.12,1,.72),0,1.18,0,cloth);add(new THREE.CylinderGeometry(.05,.06,.12,8),0,1.47,0,skin);
  for(const s of [-1,1]){add(new THREE.CapsuleGeometry(.05,.46,3,7).rotateZ(s*.10),s*.235,1.10,0,cloth);add(new THREE.SphereGeometry(.05,7,6),s*.262,.80,.02,skin);add(new THREE.CapsuleGeometry(.075,.66,3,8),s*.09,.45,0,dark);add(new THREE.BoxGeometry(.10,.08,.25),s*.09,.05,.04,[.09,.08,.08]);}
  add(new THREE.BoxGeometry(.26,.36,.15),0,1.20,-.18,[.24,.22,.2]);
  let n=0;for(const p of parts)n+=p.attributes.position.count;
  const g=new THREE.BufferGeometry();
  for(const name of ['position','normal','color']){const a=new Float32Array(n*3);let o=0;for(const p of parts){a.set(p.attributes[name].array,o);o+=p.attributes[name].array.length;}g.setAttribute(name,new THREE.BufferAttribute(a,3));}
  for(const p of parts)p.dispose();return g;
}
export const convoyRun=(plan)=>(C,enc)=>new ConvoyRun(C,enc,plan);
