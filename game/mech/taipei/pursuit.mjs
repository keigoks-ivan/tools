// 白隼外傳的玩法：高速追擊。
//   一直飛。速度越快火力越強（drive）；慢下來，後面的追兵（獵隊）就會咬上來。
//   目標沿環狀航道逃走，貼著它的尾流飛會補能量。攔截機擋在前方，放過的會加入後面的獵隊。
import * as THREE from 'three';
import {Mission,V,clamp,rand,damp} from '../mission-kit.mjs?v=1';

export const CHASE={
  slow:58,fast:124,min:.6,max:2.2,          // 速度（公尺／秒）→ 火力倍率
  gap:{start:380,max:520,warn:170,reset:300},// 獵隊離你幾公尺（沿著你飛過的路）
  hunter:[88,104],                 // 獵隊速度：遠的時候慢、近的時候快
  bite:.13,rest:16,                          // 被咬到扣多少耐久；打光獵隊後幾秒才有新的一批
  wake:{r:42,lo:40,hi:330,en:17},            // 尾流：離目標航跡多近、目標在前方多少公尺內、每秒補多少能量
  hold:2.1,kill:32,                          // 保持高速每秒回收的能量；擊落一台補的能量
  runner:{base:116,near:130,far:96,lost:74,corner:165},
  buoy:{r:40,step:255,pace:88,spare:9,en:12},  // 電波接力：浮標的感應半徑、間距、標準速度、多給幾秒、每個補的能量
  mine:{r:19,dmg:380,life:10},
  tough:{runner:9,block:2.4,hunter:2},     // 關卡表上的耐久乘上這個倍率
};
export const drive=(speed)=>CHASE.min+(CHASE.max-CHASE.min)*clamp((speed-CHASE.slow)/(CHASE.fast-CHASE.slow),0,1)**1.25;
// 獵隊靠近多少：你往前飛的速度減掉獵隊的速度
export function gapStep(gap,speed,dt,pace=1){
  const G=CHASE.gap,[far,near]=CHASE.hunter,own=(near+(far-near)*clamp((gap-G.warn)/(G.max-G.warn),0,1))*pace;
  return Math.min(G.max,gap+(speed-own)*dt);
}

// ---- 環狀航道：控制點 [x, z, 離地高度] 的封閉曲線，每 10 公尺取一點；會自動抬高越過建築
export function course(points,world){
  const n=points.length,P=[],cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  for(let i=0;i<n;i++){
    const [a,b,c,d]=[-1,0,1,2].map(k=>points[(i+k+n)%n]),m=Math.max(2,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/10));
    for(let k=0;k<m;k++){const t=k/m;P.push({x:cr(a[0],b[0],c[0],d[0],t),z:cr(a[1],b[1],c[1],d[1],t),agl:cr(a[2],b[2],c[2],d[2],t)});}
  }
  const N=P.length;
  for(const p of P){
    p.ground=Math.max(0,world.height(p.x,p.z));
    const top=world.support(p.x,p.z,9,1e4);
    p.y=Math.max(p.ground+Math.max(14,p.agl),top>p.ground+4?top+15:0);
  }
  // 爬升與下降都不超過 0.42 的坡度，屋頂前就會先拉起來
  const wrap=i=>(i%N+N)%N,len=i=>Math.hypot(P[wrap(i+1)].x-P[i].x,P[wrap(i+1)].z-P[i].z);
  for(let r=0;r<2;r++){
    for(let i=N*2-1;i>=0;i--){const a=wrap(i),b=wrap(i+1);P[a].y=Math.max(P[a].y,P[b].y-.42*len(a));}
    for(let i=0;i<N*2;i++){const a=wrap(i),b=wrap(i+1);P[b].y=Math.max(P[b].y,P[a].y-.42*len(a));}
  }
  let s=0;
  for(let i=0;i<N;i++){P[i].s=s;s+=len(i);}
  // 彎道半徑：取前後 40 公尺的夾角
  for(let i=0;i<N;i++){
    const a=P[wrap(i-4)],b=P[i],c=P[wrap(i+4)];
    const h=Math.atan2(c.x-b.x,c.z-b.z)-Math.atan2(b.x-a.x,b.z-a.z);
    b.r=Math.hypot(c.x-a.x,c.z-a.z)/2/Math.max(.02,Math.abs(Math.atan2(Math.sin(h),Math.cos(h))));
  }
  return {P,len:s};
}
export function along(K,s,out={}){
  const {P,len}=K;s=(s%len+len)%len;
  let lo=0,hi=P.length-1;
  while(lo<hi){const m=lo+hi+1>>1;if(P[m].s<=s)lo=m;else hi=m-1;}
  const a=P[lo],b=P[(lo+1)%P.length],L=(lo+1<P.length?b.s:len)-a.s,t=(s-a.s)/Math.max(.01,L);
  out.x=a.x+(b.x-a.x)*t;out.z=a.z+(b.z-a.z)*t;out.y=a.y+(b.y-a.y)*t;out.r=a.r;
  const h=Math.max(.01,Math.hypot(b.x-a.x,b.z-a.z));out.dx=(b.x-a.x)/h;out.dz=(b.z-a.z)/h;
  return out;
}
export function nearest(K,x,z){
  let best=null,d=1e9;
  for(const p of K.P){const q=Math.hypot(p.x-x,p.z-z);if(q<d){d=q;best=p;}}
  return {s:best.s,d};
}

const MINES=14,_p=V(),_q=V(),_t={},_o=new THREE.Object3D();
export class Pursuit extends Mission {
  constructor(C,enc,plan){
    super(C,enc,plan.legs);
    this.plan=plan;
    this.gap=CHASE.gap.start;this.rest=6;this.hunters=[];this.trail=[];this.trod=0;
    this.runner=null;this.rail=null;this.dir=1;this.mines=[];this.bites=0;this.shot=0;
    this.blocks=[];this.count=0;this.wakeT=0;this.liftT=0;
  }
  get odGain(){return .3;}                    // 火力已經跟著速度加倍，覺醒照比例慢慢累積
  get drive(){return this.phase==='play'?drive(this.C.player.speed):1;}
  prepare(){
    this.loops=this.plan.loops.map(L=>course(L,this.C.world));
    // 浮雷：外殼與發亮的感應環，全部用同一組網格，開機時就畫一次
    const shell=new THREE.MeshStandardMaterial({color:0x2b2f33,metalness:.7,roughness:.45});
    this.mineGlow=new THREE.MeshBasicMaterial({color:new THREE.Color(7,1.1,.35)});
    this.mineShell=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7,1),shell,MINES);
    this.mineRing=new THREE.InstancedMesh(new THREE.TorusGeometry(2.3,.17,6,24),this.mineGlow,MINES);
    this.buoys=new THREE.InstancedMesh(new THREE.OctahedronGeometry(2.6,0),new THREE.MeshBasicMaterial({color:new THREE.Color(1.6,4.4,3.7)}),3);
    for(const m of [this.mineShell,this.mineRing,this.buoys]){m.frustumCulled=false;m.count=0;this.C.scene.add(m);}
  }
  begin(){
    // 自動起飛：一開始就在天上往前衝，接著交給玩家
    const p=this.C.player,yaw=p.yaw;
    p.flying=true;p.grounded=false;p.airT=0;p.en=100;p.flightAltitude=p.pos.y+44;this.liftT=1.5;
    p.vel.set(Math.sin(yaw)*74,20,Math.cos(yaw)*74);
    super.begin();
    if(!this.C.cp)this.C.events.push({t:4.4,fn:()=>this.C.say('全速追擊','按住衝刺：越快，火力越強。慢下來就會被獵隊追上',4,'am')});
  }
  pilot(dt,input){
    if(this.liftT>0&&this.phase==='play'){this.liftT-=dt;return {...input,mx:0,my:1,boost:true,flight:false,descend:false,hover:this.liftT>.5};}
    if(this.phase!=='play'||this.C.dead)return input;
    return this.glide(dt,input);
  }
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

  // ---- 每一段
  onEnter(L){
    this.count=0;this.blockT=1.2;this.calls=0;
    this.rail=this.loops[L.loop??0];this.site=null;
    if(L.type==='strike'&&this.enc.tg.length)this.rail=this.loops.slice().sort((a,b)=>nearest(a,this.enc.tg[0].x,this.enc.tg[0].z).d-nearest(b,this.enc.tg[0].x,this.enc.tg[0].z).d)[0];
    if(L.type==='hunt')this.release(L);
    if(L.type==='relay')this.layBuoys(L);
    if(L.type==='shake'){this.gap=Math.min(this.gap,170);this.rest=0;this.callHunters(3);this.C.audio.alert('lock');}
  }
  onLeave(L){
    if(this.buoys)this.buoys.count=0;
    if(L.type!=='shake')return;
    for(const h of this.hunters)this.discard(h);
    this.hunters=[];this.rest=CHASE.rest;this.gap=CHASE.gap.max;
  }
  tick(dt,L){
    const C=this.C,p=C.player,A=this.actors;
    p.en=Math.min(100,p.en+(p.speed>88&&p.flying?CHASE.hold*dt:0));
    this.record(p);
    this.hunt(dt,L);
    this.updateMines(dt);
    this.updateBlocks(dt,L);
    for(const e of [...this.hunters,...this.blocks,this.runner])if(e?.dead&&!e.frontActor.paid){
      e.frontActor.paid=true;p.en=Math.min(100,p.en+CHASE.kill);this.gap=Math.min(CHASE.gap.max,this.gap+90);
      if(this.blocks.includes(e))this.count++;
      if(this.hunters.includes(e)&&this.hunters.every(h=>h.dead)){this.rest=CHASE.rest;C.note('獵隊清空・短暫喘息','gr');}
    }
    this.blocks=this.blocks.filter(e=>!e.dead&&!e.gone);this.hunters=this.hunters.filter(e=>!e.dead&&!e.gone);
    let done=false;
    if(L.type==='hunt')done=this.chase(dt,L);
    else if(L.type==='break'){
      const e=this.blocks[0];
      this.title=`${L.name}　${Math.min(this.count,L.n)}／${L.n}`;this.hint=L.tip;
      this.lead(e?e.chest(_p):null);
      done=this.count>=L.n;
    }else if(L.type==='strike'){
      const left=this.enc.tg.filter(t=>t.b.st===0);
      this.title=`${L.name}　${this.enc.tg.length-left.length}／${this.enc.tg.length}`;this.hint=L.tip;
      left.sort((a,b)=>Math.hypot(a.b.cx-p.pos.x,a.b.cz-p.pos.z)-Math.hypot(b.b.cx-p.pos.x,b.b.cz-p.pos.z));
      const b=left[0]?.b;this.site=null;
      if(b){
        _q.set(b.cx,Math.min(b.box.top-1,b.gy+7),b.cz);
        this.site=_q.distanceTo(p.pos)<520&&this.open(_q,b)?b:null;
        // 看得到設備才指向它；還被樓擋著就沿航道帶你繞過去
        if(this.site)this.mark(_q.x,_q.y,_q.z);else this.lead(null);
      }
      done=!left.length;
    }else if(L.type==='relay'){
      this.title=`${L.name}　${this.gate}／${this.gates.length}　${Math.max(0,this.relayT).toFixed(0)} 秒`;this.hint=L.tip;
      done=this.relay(dt);
    }else if(L.type==='shake'){
      const G=CHASE.gap,k=clamp((this.gap-120)/(G.max-20-120),0,1);
      this.title=`${L.name}　${Math.round(k*100)}%`;this.hint=L.tip;this.lead(null);
      done=this.t>9&&(k>=1||!this.hunters.length);
    }
    this.dash(L);
    return done;
  }
  open(at,b){
    const from=this.chest(_p),hit=this.C.world.raycast(from,at,null);
    return hit<0||hit*from.distanceTo(at)>from.distanceTo(at)-Math.max(b.x1-b.x0,b.z1-b.z0)*.5-7;
  }
  // 準星靠近設備時吸附上去，高速掠過也打得到
  aimAt(out,eye,dir){
    const b=this.phase==='play'&&this.cur.type==='strike'?this.site:null;
    if(!b||b.st!==0)return false;
    _o.position.set(b.cx,Math.min(b.box.top-1,b.gy+7),b.cz).sub(eye);
    if(_o.position.normalize().dot(dir)<.982)return false;
    out.set(b.cx,Math.min(b.box.top-1,b.gy+7),b.cz);return true;
  }
  // 前方航道的指示點：沿航道往前 220 公尺
  lead(at){
    if(at){this.mark(at.x,at.y,at.z);return;}
    const p=this.C.player,n=nearest(this.rail,p.pos.x,p.pos.z);
    along(this.rail,n.s,_t);
    const d=_t.dx*Math.sin(p.yaw)+_t.dz*Math.cos(p.yaw)>=0?1:-1;
    along(this.rail,n.s+d*220,_t);this.mark(_t.x,_t.y,_t.z);
  }
  dash(){
    const p=this.C.player,k=this.drive,G=CHASE.gap,near=this.gap<G.warn,live=this.hunters.length>0;
    this.gauges=[
      {label:`火力 ×${k.toFixed(1)}`,v:(k-CHASE.min)/(CHASE.max-CHASE.min),col:k>1.7?'am':k<.95?'rd':'cy',sub:`${Math.round(p.speed*3.6)} km/h`},
      {label:live?(near?'追兵逼近':'追兵'):'追兵已甩開',v:live?1-this.gap/G.max:0,col:near&&live?'rd':'cy',sub:live?`${Math.round(this.gap)} m`:'—',alert:near&&live},
    ];
  }

  // ---- 獵隊：沿著你飛過的路追
  record(p){
    const T=this.trail,last=T[T.length-1],q=p.pos;
    const d=last?Math.hypot(q.x-last.x,q.y-last.y,q.z-last.z):99;
    if(d<7)return;
    this.trod+=last?d:0;T.push({x:q.x,y:q.y,z:q.z,s:this.trod});
    while(T.length>140)T.shift();
  }
  behind(d,out){
    const T=this.trail,s=this.trod-d;
    if(!T.length)return out.copy(this.C.player.pos);
    let i=T.length-1;while(i>0&&T[i].s>s)i--;
    const a=T[i],b=T[Math.min(T.length-1,i+1)],L=b.s-a.s,t=L>0?clamp((s-a.s)/L,0,1):0;
    return out.set(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t);
  }
  callHunters(n){
    const names=['獵隊一號','獵隊二號','獵隊三號'];
    while(this.hunters.length<n){
      const i=this.hunters.length;this.behind(this.gap+i*26,_p);
      const e=this.spawn(this.plan.hunter??'grunt',_p.clone(),{name:names[i],ap:(this.plan.hunterAP??5200)*CHASE.tough.hunter,face:this.C.player.yaw});
      e.frontActor.slot=i;this.hunters.push(e);
    }
    this.C.note('獵隊從後方接近','rd');
  }
  hunt(dt,L){
    const C=this.C,p=C.player,shake=L.type==='shake';
    if(!this.hunters.length){
      this.rest-=dt;
      if(this.rest<=0&&!shake&&!L.calm){this.gap=CHASE.gap.start;this.callHunters(this.plan.hunters??2);}
      return;
    }
    // 沿自己的方向前進才算拉開；原地繞圈一樣會被追上
    this.gap=gapStep(this.gap,p.speed,dt,(shake?1.1:1)*(L.pace??1));
    const near=this.gap<CHASE.gap.warn;
    this.hunters.forEach((e,i)=>{
      const S=e.frontActor,w=Math.sin(S.age*1.3+S.phase);
      this.behind(this.gap+i*24,_p);
      const side=(i%2?1:-1)*(9+6*i),y=p.yaw;
      _p.x+=Math.cos(y)*(side+4*w);_p.z-=Math.sin(y)*(side+4*w);_p.y+=6+3*w;
      _p.y=Math.max(_p.y,C.world.support(_p.x,_p.z,5,_p.y+30)+6);
      _q.copy(e.pos).lerp(_p,1-Math.exp(-6*dt));
      this.fly(e,dt,_q,Math.atan2(p.pos.x-_q.x,p.pos.z-_q.z),{aim:near?this.chest(V()):null});
      e.warn=0;S.fire-=dt;
      if(this.gap<300&&e.los&&!C.dead){
        if(S.fire<.7)e.warn=1;
        if(S.fire<=0&&e.stagT<=0){
          S.fire=near?rand(2.4,3.4):rand(4.2,5.8);
          if(i===0||shake)this.missile(e,{dmg:210,turn:1.25});else C.shell(e,this.muzzle(e),this.chest(V()),270,190);
        }
      }
    });
    if(near&&!this.told){this.told=true;C.audio.alert('lock');C.note('太慢了・獵隊要追上了','rd');}
    if(!near)this.told=false;
    if(this.gap<=26){
      this.bites++;this.gap=CHASE.gap.reset;
      const e=this.hunters[0];
      C.fx.beam(this.muzzle(e),this.chest(_p),'enemy');C.audio.enemyBeam(e.pos);
      C.hurt(p.apMax*CHASE.bite/C.tier.dmg,e.pos,'beam');
      C.say('被獵隊咬住','按住衝刺，把速度拉回來',2.2,'rd');
      p.en=Math.max(p.en,60);p.overheat=0;       // 被咬完一定有能量再衝
    }
  }

  // ---- 攔截機：擋在前方航道上，迎面交錯
  updateBlocks(dt,L){
    const C=this.C,p=C.player,quota=L.type==='break'?(L.wave??3):L.type==='shake'?1:(L.guard??0);
    this.blockT-=dt;
    if(this.blockT<=0&&this.blocks.length===0&&quota>0&&(L.type!=='break'||this.count<L.n)){
      this.blockT=L.type==='break'?1.4:rand(9,14);
      const n=nearest(this.rail,p.pos.x,p.pos.z);along(this.rail,n.s,_t);
      const d=_t.dx*Math.sin(p.yaw)+_t.dz*Math.cos(p.yaw)>=0?1:-1,kinds=L.kinds??['grunt','brawler','ace'];
      for(let i=0;i<quota;i++){
        along(this.rail,n.s+d*(560+i*85),_t);
        const side=((i%3)-1)*19;
        const at=V(_t.x+_t.dz*side,_t.y+7*(i%2),_t.z-_t.dx*side),kind=kinds[(this.calls++)%kinds.length];
        const e=this.spawn(kind,at,{name:'攔截機',ap:Math.round((L.ap??3400)*CHASE.tough.block*(kind==='ace'?1.5:1)),face:Math.atan2(p.pos.x-at.x,p.pos.z-at.z)});
        e.frontActor.home=at;this.blocks.push(e);
      }
      C.note(`前方攔截線 ×${quota}`,'am');
    }
    for(const e of this.blocks){
      if(e.dead)continue;
      const S=e.frontActor,h=S.home,dx=h.x-p.pos.x,dz=h.z-p.pos.z,dist=Math.hypot(dx,dz);
      const sway=Math.sin(S.age*1.1+S.phase)*13;
      const ux=dz/Math.max(1,dist),uz=-dx/Math.max(1,dist);
      _q.set(h.x+ux*sway,h.y+3*Math.sin(S.age*1.7+S.phase),h.z+uz*sway);
      _p.copy(e.pos).lerp(_q,1-Math.exp(-4*dt));
      this.fly(e,dt,_p,Math.atan2(-dx,-dz),{aim:dist<560?this.chest(V()):null,boost:.6});
      S.fire-=dt;e.warn=dist<560&&S.fire<.8&&e.los?1:0;
      if(S.fire<=0&&e.los&&dist<560&&dist>45&&e.stagT<=0&&!C.dead){
        S.fire=rand(2.2,3.4)*C.tier.fire;
        C.shell(e,this.muzzle(e),this.chest(V()),250,e.kind==='ace'?300:210);
      }
      // 飛過頭：放過的攔截機會掉頭，加入後面的獵隊
      if(dist>130&&dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)<-90){
        e.warn=0;
        if(this.hunters.length&&this.hunters.length<3){
          S.slot=this.hunters.length;this.hunters.push(e);e.label='追兵';C.note('放過的攔截機加入追兵','am');
        }else this.discard(e);
        S.turned=true;
      }
    }
    this.blocks=this.blocks.filter(e=>!e.gone&&!e.frontActor.turned);
  }

  // ---- 電波接力：限時依序掠過空中的通訊浮標
  layBuoys(L){
    const B=CHASE.buoy,p=this.C.player,n=nearest(this.rail,p.pos.x,p.pos.z);
    along(this.rail,n.s,_t);
    const d=_t.dx*Math.sin(p.yaw)+_t.dz*Math.cos(p.yaw)>=0?1:-1;
    this.gates=Array.from({length:L.n},(_,i)=>{
      along(this.rail,n.s+d*(260+i*B.step),_t);
      const side=((i*7)%5-2)*9;
      return {x:_t.x+_t.dz*side,y:_t.y+((i*3)%4)*4,z:_t.z-_t.dx*side,dx:_t.dx*d,dz:_t.dz*d};
    });
    this.gate=0;this.relayT=L.n*B.step/B.pace+B.spare;
  }
  relay(dt){
    const C=this.C,p=C.player,B=CHASE.buoy,g=this.gates[this.gate];
    this.relayT-=dt;
    const c=this.chest(_p),d=Math.hypot(c.x-g.x,c.y-g.y,c.z-g.z),past=(p.pos.x-g.x)*g.dx+(p.pos.z-g.z)*g.dz;
    if(d<B.r){this.gate++;p.en=Math.min(100,p.en+B.en);C.audio.ui('confirm');C.note(`浮標接通　${this.gate}／${this.gates.length}`,'gr');}
    else if(past>70&&Math.hypot(p.pos.x-g.x,p.pos.z-g.z)<260){this.gate++;this.relayT-=2;this.gap=Math.max(60,this.gap-90);C.note('錯過一座浮標・追兵更近了','rd');}
    if(this.relayT<=0){this.relayT=12;this.gap=Math.min(this.gap,40);C.note('訊號逾時・獵隊鎖定你的位置','rd');}
    if(this.gate>=this.gates.length){this.buoys&&(this.buoys.count=0);return true;}
    const next=this.gates[this.gate];this.mark(next.x,next.y,next.z);
    if(this.buoys){
      const n=Math.min(3,this.gates.length-this.gate);
      for(let i=0;i<n;i++){const o=this.gates[this.gate+i];_o.position.set(o.x,o.y,o.z);_o.rotation.set(0,this.clock*1.6,0);_o.scale.setScalar(i?.8:1.25+.2*Math.sin(this.clock*7));_o.updateMatrix();this.buoys.setMatrixAt(i,_o.matrix);}
      _o.scale.setScalar(1);this.buoys.count=n;this.buoys.instanceMatrix.needsUpdate=true;
    }
    return false;
  }

  // ---- 逃走的目標
  release(L){
    const C=this.C,p=C.player,n=nearest(this.rail,p.pos.x,p.pos.z);
    along(this.rail,n.s,_t);
    this.dir=_t.dx*Math.sin(p.yaw)+_t.dz*Math.cos(p.yaw)>=0?1:-1;
    this.s=n.s+this.dir*300;along(this.rail,this.s,_t);
    const e=this.runner=this.spawn(L.kind??'ace',V(_t.x,_t.y+30,_t.z),{name:L.target,ap:L.ap*CHASE.tough.runner,boss:true,face:Math.atan2(_t.dx*this.dir,_t.dz*this.dir)});
    e.K={...e.K,stag:L.stag??430};
    this.v=CHASE.runner.base;this.act=0;this.surge=0;this.lostT=0;this.fireT=3;this.mineT=5;this.switchT=9;
  }
  chase(dt,L){
    const C=this.C,p=C.player,e=this.runner,R=CHASE.runner;
    if(!e||e.dead)return this.runner=null,true;
    const dist=e.pos.distanceTo(p.pos),S=e.frontActor;
    // 換打法：打到三分之二、三分之一時加速逃開
    const act=e.ap<e.apMax*.34?2:e.ap<e.apMax*.67?1:0;
    if(act>this.act){
      this.act=act;this.surge=2.6;e.stag=0;e.stagT=0;
      C.fx.explosion(e.chest(_p),1.4);C.audio.alert('lock');
      C.say(`${L.target}・${act===1?'第二段':'最後一段'}`,(L.acts??['沿路投放浮雷，跟在旁邊飛','全速脫離，貼著尾流追'])[act-1],2.8,'rd');
      C.lines(L.half?.[act-1],true);this.blockT=Math.min(this.blockT,2);
    }
    let want=dist<95?142:dist<150?R.near:dist>420?R.far:R.base;
    if(dist>620)want=R.lost;
    if(this.surge>0){this.surge-=dt;want=150;}
    along(this.rail,this.s+this.dir*50,_t);
    want=Math.min(want,Math.max(86,Math.sqrt(R.corner*_t.r)));
    if(e.components?.booster?.disabled)want*=.86;
    if(e.stagT>0)want*=.6;
    this.v=damp(this.v,want*(L.speed??1),1.7,dt);
    this.s+=this.dir*this.v*dt;
    // 兩條航道交會時偶爾換線
    this.switchT-=dt;
    if(this.switchT<=0&&this.loops.length>1&&this.surge<=0){
      along(this.rail,this.s,_t);
      const other=this.loops[(this.loops.indexOf(this.rail)+1)%this.loops.length],n=nearest(other,_t.x,_t.z);
      if(n.d<48){
        const h=along(other,n.s,{}),dot=(h.dx*_t.dx+h.dz*_t.dz)*this.dir;
        if(Math.abs(dot)>.55){this.rail=other;this.s=n.s;this.dir=dot>0?1:-1;}
      }
      this.switchT=n.d<48?13:1.2;
    }
    along(this.rail,this.s,_t);
    const weave=Math.sin(S.age*(act===2?1.9:1.1))*(act?17:9);
    _q.set(_t.x+_t.dz*weave,_t.y+(act?8:4)*Math.sin(S.age*.9),_t.z-_t.dx*weave);
    _p.copy(e.pos).lerp(_q,1-Math.exp(-4.6*dt));
    this.fly(e,dt,_p,Math.atan2(_t.dx*this.dir,_t.dz*this.dir));
    if((this.puff=(this.puff||0)-dt)<=0){this.puff=.07;C.fx.trail(e.chest(_p));}
    // 尾流
    const ahead=(e.pos.x-p.pos.x)*Math.sin(p.yaw)+(e.pos.z-p.pos.z)*Math.cos(p.yaw);
    const vx=e.vel.x,vz=e.vel.z,vl=Math.hypot(vx,vz)||1,off=Math.abs((p.pos.x-e.pos.x)*vz/vl-(p.pos.z-e.pos.z)*vx/vl);
    const W=CHASE.wake;this.inWake=p.flying&&ahead>W.lo&&dist<W.hi&&off<W.r&&Math.abs(p.pos.y-e.pos.y)<W.r;
    if(this.inWake)p.en=Math.min(100,p.en+W.en*dt);
    // 往後開火、投雷、放飛彈
    this.fireT-=dt;this.mineT-=dt;e.warn=e.los&&dist<520&&this.fireT<.8?1:0;
    if(this.fireT<=0&&e.los&&dist<520&&dist>50&&e.stagT<=0){
      this.fireT=rand(2,3)*C.tier.fire*(act===2?.75:1);
      if(L.missiles&&act>0&&Math.random()<.5){this.missile(e,{dmg:230});this.missile(e,{dmg:230});}
      else C.shell(e,this.muzzle(e),this.chest(V()),245,L.dmg??270);
    }
    if(act>0&&this.mineT<=0&&dist<420){this.mineT=act===2?1.5:2.3;this.drop(e.pos);}
    // 追丟：目標放慢、修復一點，等你回來
    this.lostT=dist>680?this.lostT+dt:0;
    if(this.lostT>5){this.lostT=-20;e.ap=Math.min(e.apMax,e.ap+e.apMax*.06);C.note('目標拉遠・正在自我修復','rd');}
    this.title=`${L.name}　${Math.round(dist)} m`;
    this.hint=this.inWake?'在尾流裡・能量回充中':e.stagT>0?'目標失衡減速・全力輸出':dist>420?'目標拉遠・按住衝刺追上去':L.tip;
    this.mark(e.pos.x,e.pos.y+11,e.pos.z);
    return false;
  }

  // ---- 浮雷：目標沿路丟下，靠近就爆
  drop(at){
    const C=this.C;
    if(this.mines.length>=MINES)this.mines.shift();
    this.mines.push({pos:at.clone().add(V(rand(-5,5),rand(5,13),rand(-5,5))),t:0});
    if(!this.mineTold){this.mineTold=true;C.note('目標投放浮雷・離開它的正後方','am');}
  }
  updateMines(dt){
    const C=this.C,M=CHASE.mine,c=this.chest(_p);
    this.mines=this.mines.filter(m=>{
      m.t+=dt;
      const d=m.pos.distanceTo(c),hit=m.t>.5&&d<M.r;
      if(hit||m.t>M.life){
        if(hit){C.fx.explosion(m.pos,1.5);C.audio.explosion(m.pos,1.4);C.hurt(M.dmg*(1-d/(M.r*2)),m.pos,'blast');}
        return false;
      }
      return true;
    });
    if(!this.mineShell)return;
    this.mines.forEach((m,i)=>{
      _o.position.copy(m.pos);_o.position.y+=Math.sin(m.t*3)*.8;_o.rotation.set(m.t*1.1,m.t*1.7,0);_o.updateMatrix();
      this.mineShell.setMatrixAt(i,_o.matrix);this.mineRing.setMatrixAt(i,_o.matrix);
    });
    this.mineShell.count=this.mineRing.count=this.mines.length;
    this.mineShell.instanceMatrix.needsUpdate=this.mineRing.instanceMatrix.needsUpdate=true;
    const b=.55+.45*Math.sin(this.clock*11);this.mineGlow.color.setRGB(1.5+6*b,.3+b,.12+.3*b);
  }
  spot(){
    // 檢查點放在航道下方的地面，重來時會再自動起飛
    const p=this.C.player,K=this.loops[0],n=nearest(K,p.pos.x,p.pos.z);
    let s=n.s;along(K,s,_t);
    for(let i=0;i<60&&(this.C.world.support(_t.x,_t.z,6,1e4)>this.C.world.height(_t.x,_t.z)+1||this.C.world.height(_t.x,_t.z)<-1);i++)along(K,s+=14,_t);
    return {x:_t.x,z:_t.z,yaw:Math.atan2(_t.dx,_t.dz)};
  }
  dispose(){
    this.mines=[];
    for(const m of [this.mineShell,this.mineRing,this.buoys])if(m){m.removeFromParent();m.geometry.dispose();m.material.dispose();m.dispose();}
    this.mineShell=this.mineRing=this.buoys=null;
    super.dispose();
  }
}
