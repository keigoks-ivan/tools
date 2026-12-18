// 大招. Sixteen people, sixteen different ones. Pure rules, no drawing: what each beat does to the
// field. tempo says how often they land; go is how fast he walks while it lasts; turn how fast he
// can be steered, bite how much of it a general feels, glow its colour. hit runs once a beat (last = the great one), step every frame.
const {sin,cos,hypot,atan2,PI,min,max,abs}=Math,YAN=1,TANG=0;
const wrap=a=>atan2(sin(a),cos(a));
const foes=w=>w.officers.filter(o=>o.alive&&!o.gone&&o.side===YAN);

// Everyone in a straight strip of ground: from..to metres ahead, half wide. side throws them apart.
function strip(w,x,z,yaw,from,to,half,dmg,{push=6,side=0,up=5,named=1}={}){
  const fx=sin(yaw),fz=cos(yaw),h=w.hero;let n=0;
  const at=v=>{const dx=v.x-x,dz=v.z-z,f=dx*fx+dz*fz,s=dx*fz-dz*fx;return f>from&&f<to&&abs(s)<half+(v.named?.5:0)?(s>=0?1:-1):0};
  w.meet(x,z,hypot(to,half),at);
  for(const u of w.units)if(u.alive&&u.side===YAN){const s=at(u);if(s){n++;w.harm(u,dmg,fx*push+fz*side*s+w.r(-1.5,1.5),fz*push-fx*side*s+w.r(-1.5,1.5),up*w.r(.75,1.2),h)}}
  for(const g of w.targets)if(!g.broken&&at(g)){n++;w.smash(g,dmg)}
  for(const o of foes(w))if(at(o)){n++;w.wound(o,dmg*.7*named,{push:4,heavy:true,up:0},h)}
  if(n){w.credit(n,false);w.stop(.04)}
  return n;
}
// The heading with the most of them in it. A general in reach settles the matter.
function crowded(w,len,half,seek){
  const h=w.hero;let boss=seek&&h.lock&&hypot(h.lock.x-h.x,h.lock.z-h.z)<seek?h.lock:null,bd=seek;
  if(!boss)for(const o of foes(w)){const d=hypot(o.x-h.x,o.z-h.z);if(d<bd){bd=d;boss=o}}
  if(boss)return {yaw:atan2(boss.x-h.x,boss.z-h.z),d:hypot(boss.x-h.x,boss.z-h.z),boss};
  let best=h.yaw,bs=-1;
  for(let i=0;i<16;i++){const a=i*PI/8,fx=sin(a),fz=cos(a);let n=0;for(const u of w.units)if(u.alive&&u.side===YAN){const dx=u.x-h.x,dz=u.z-h.z,f=dx*fx+dz*fz;if(f>0&&f<len&&abs(dx*fz-dz*fx)<half)n++}
    n-=abs(wrap(a-h.yaw))*.4;if(n>bs){bs=n;best=a}}
  return {yaw:best,d:len};
}
const heal=(w,k)=>{const h=w.hero;h.hp=min(h.max,h.hp+h.max*k);for(const o of w.officers)if(o.side===TANG&&o.alive&&!o.gone&&hypot(o.x-h.x,o.z-h.z)<15)o.hp=min(o.max,o.hp+o.max*k)};
const after=(w,t,run)=>w.strikes.push({at:w.time+t,run});
const arrowsDown=(w,n,r0,r1,dmg)=>{const h=w.hero;for(let i=0;i<n;i++){const a=w.r(PI*2),r=w.r(r0,r1),x=h.x+sin(a)*r,z=h.z+cos(a)*r;after(w,w.r(.35),()=>{w.emit('bolt',{x,z});w.burst(x,z,2.4,dmg,5,6)})}};
// Men who run in, do their share and are gone.
const runner=(w,kind,x,z,yaw,speed,left,dmg)=>{const u=w.spawn(TANG,kind,x,z,{state:'drill',size:1.02,ghost:1,hp:999,lane:1});u.yaw=yaw;u.drillT=.6+w.r(.2);u.rush={x:sin(yaw)*speed,z:cos(yaw)*speed,left,tick:0,dmg};w.ghosts.push(u)};
const rank=(w,kind,n,gap,more=()=>({}))=>{const h=w.hero;h.wall=[];for(let i=0;i<n;i++)h.wall.push(w.spawn(TANG,kind,h.x,h.z,{state:'drill',row:(i<n/2?i-n/2:i-n/2+1)*gap,size:1.02,ghost:1,hp:999,lane:1,...more(i)}))};
const sky=(w,G)=>{const h=w.hero;if(G)for(let i=0;i<14;i++){const a=i*2.4,r=4+i*.75,x=h.x+sin(a)*r,z=h.z+cos(a)*r;after(w,.08+i*.04,()=>{w.emit('bolt',{x,z,big:true});w.burst(x,z,3.6,60*h.power,9,11)})}};
const ahead=(w,{last,dmg,big})=>{const h=w.hero;w.burst(h.x+sin(h.yaw)*1.6,h.z+cos(h.yaw)*1.6,(last?9:5.6)*big,dmg,last?13:5,last?11:5)};

export const musou={
  // 裴行川: a rank of long blades, walking.
  wall:{glow:[.45,.75,1],bite:5,go:6.2,start:w=>rank(w,'blade',14,1.28),
    hit(w,e){w.front(10.2*e.big,(e.last?7:3.6)*e.big,e.dmg,e.last?13:6.5,e.last?11:4.6);if(e.last)sky(w,e.G)}},
  // 郭子儀: the horse of 朔方, knee to knee.
  charge:{glow:[1,.62,.16],bite:3,go:8,start:w=>rank(w,'rider',8,2.3),
    hit(w,e){ahead(w,e);if(e.last)sky(w,e.G);else w.front(10.2,4.5,e.dmg*.8,9,7)}},
  // 沈照月: she is simply where the next of them stands.
  moon:{glow:[.72,.45,1],bite:1.4,go:4.5,hit(w,e){
    const h=w.hero;if(e.last){ahead(w,e);return sky(w,e.G)}
    w.meet(h.x,h.z,6);let best=null,bd=1e9;for(const u of w.units)if(u.alive&&u.side===YAN){const d=hypot(u.x-h.x,u.z-h.z),s=abs(d-5.5);if(d<12&&s<bd){bd=s;best=u}}
    best=foes(w).find(o=>hypot(o.x-h.x,o.z-h.z)<12)||best;
    const x0=h.x,z0=h.z;if(best){h.yaw=atan2(best.x-h.x,best.z-h.z);const d=hypot(best.x-h.x,best.z-h.z);w.slide(h,sin(h.yaw)*max(0,d-1),cos(h.yaw)*max(0,d-1))}
    w.emit('blink',{x0,z0,x:h.x,z:h.z,yaw:h.yaw});w.burst(h.x,h.z,6*e.big,e.dmg*1.25,7,6)}},
  // 蘇青蘿: every bow on the wall.
  rain:{glow:[.4,1,.55],bite:1.7,go:4.5,hit(w,e){ahead(w,e);if(e.last)sky(w,e.G);else arrowsDown(w,e.G?11:7,3,13*e.big,30*w.hero.power)}},
  // 燕飛紅: the desert gets up and walks. It takes them in, carries them round, and lets go.
  storm:{glow:[1,.72,.34],bite:3,go:7.5,turn:4.5,spin:15,
    step(w,dt){const h=w.hero;for(const u of w.units)if(u.alive&&u.side===YAN){const dx=h.x-u.x,dz=h.z-u.z,d=hypot(dx,dz);if(d<13&&d>2.2){const v=min(9,20/d+4)*dt;u.x+=(dx/d+dz/d*.9)*v;u.z+=(dz/d-dx/d*.9)*v}}},
    hit(w,e){const h=w.hero;if(e.last){w.burst(h.x,h.z,12*e.big,e.dmg*1.05,15,17);w.emit('quake',{x:h.x,z:h.z,r:11});return}
      w.burst(h.x,h.z,5.8*e.big,e.dmg*.95,-2.2,6.5)}},
  // 李嗣業: no tricks. One blade, and each blow reaches further than the last.
  shatter:{glow:[1,.26,.08],bite:3.5,beats:[4,6],beat:[.80,.68],go:3,
    hit(w,e){const h=w.hero,r=(6+e.n*1.5)*e.big;
      if(e.last){w.burst(h.x,h.z,12*e.big,e.dmg*1.25,16,13);for(const d of [0,.1,.2])after(w,d,()=>w.emit('quake',{x:h.x,z:h.z,r:6+d*60}));return}
      strip(w,h.x,h.z,h.yaw,-1.5,r+3,3+e.n*.6,e.dmg*1.5,{push:9,side:4,up:7,named:1.35});
      w.emit('quake',{x:h.x+sin(h.yaw)*3.4,z:h.z+cos(h.yaw)*3.4,r:4+e.n});
      for(let i=1;i<=5;i++){const x=h.x+sin(h.yaw)*i*(r+3)/5,z=h.z+cos(h.yaw)*i*(r+3)/5;after(w,i*.035,()=>w.emit('rift',{x,z,i}))}}},
  // 李光弼: he dug for weeks. Now the ground goes, and it goes where they stand.
  pits:{glow:[.86,.5,.2],bite:0.9,go:1.6,hit(w,e){
    const h=w.hero,P=h.power;
    if(e.last){for(let k=1;k<=3;k++){const n=4+k*2;for(let i=0;i<n;i++){const a=i/n*PI*2+k,x=h.x+sin(a)*k*4*e.big,z=h.z+cos(a)*k*4*e.big;after(w,k*.13,()=>{w.burst(x,z,3.2,e.dmg*.8,3,14);w.emit('rift',{x,z,i})})}}w.burst(h.x,h.z,5,e.dmg,10,11);return}
    const near=w.units.filter(u=>u.alive&&u.side===YAN&&hypot(u.x-h.x,u.z-h.z)<16*e.big).sort(()=>w.rand()-.5),at=foes(w).filter(o=>hypot(o.x-h.x,o.z-h.z)<16).map(o=>({x:o.x,z:o.z}));
    for(const u of near)if(at.length<(e.G?8:6)&&at.every(s=>hypot(s.x-u.x,s.z-u.z)>3))at.push({x:u.x,z:u.z});
    at.forEach((s,i)=>after(w,i*.045,()=>{w.burst(s.x,s.z,3.3,e.dmg*1.05,-1,12);w.emit('rift',{x:s.x,z:s.z,i});w.emit('sink',{x:s.x,z:s.z})}));
    w.burst(h.x,h.z,4,20*P,6,5)}},
  // 僕固懷恩: his cousins ride in from the left, then from the right.
  cross:{glow:[.35,.62,1],bite:2.1,go:4.5,hit(w,e){
    const h=w.hero;ahead(w,{...e,dmg:e.dmg*(e.last?1:.7)});
    for(const s of e.last?[-1,1]:[e.n%2?1:-1])for(let i=0;i<(e.last?5:4);i++){const f=-3+i*2.6,x=h.x+cos(h.yaw)*s*-13+sin(h.yaw)*f,z=h.z-sin(h.yaw)*s*-13+cos(h.yaw)*f;runner(w,'rider',x,z,h.yaw+s*PI/2,21,1.25,20)}}},
  // 王思禮: a horseman. He gets on the horse.
  ride:{glow:[1,.38,.2],bite:4,go:14,turn:3.6,mounted:true,
    step(w,dt){const h=w.hero;h.rideT=1;h.tread=(h.tread||0)-dt;if(h.tread<=0){h.tread=.1;w.trample(h,44*h.power)}},
    hit(w,e){const h=w.hero;h.rideSwing=w.time-.12;if(e.last){h.mounted=false;w.burst(h.x,h.z,11*e.big,e.dmg*1.1,15,13);w.emit('quake',{x:h.x,z:h.z,r:10});return}
      strip(w,h.x,h.z,h.yaw,-8,13,7.5*e.big,e.dmg*1.6,{push:7,side:6,up:7});w.emit('quake',{x:h.x,z:h.z,r:4.5,heavy:false})}},
  // 張巡: first he lets them shoot. Then he gives it back, all of it, every way at once.
  give:{glow:[.5,1,.95],bite:1.2,go:0,hit(w,e){
    const h=w.hero,half=e.total/2;
    if(e.last){for(const d of [0,.12,.24])after(w,d,()=>{w.emit('volley',{x:h.x,z:h.z,yaw:d*3,n:26,reach:16,arc:7,heavy:true});w.burst(h.x,h.z,15*e.big,e.dmg*.45,9,8)});return}
    if(e.n<half){for(let i=0;i<14;i++){const a=w.r(PI*2),r=w.r(9,15),b=w.r(PI*2),q=w.r(1,2.6);w.arrows.push({x:h.x,z:h.z,y:1.5,x0:h.x+sin(a)*r,z0:h.z+cos(a)*r,x1:h.x+sin(b)*q,z1:h.z+cos(b)*q,t:0,dur:w.r(.3,.5),side:TANG,dmg:0,T:null,high:2})}w.burst(h.x,h.z,6*e.big,e.dmg*.9,6,5);return}
    w.emit('volley',{x:h.x,z:h.z,yaw:e.n*.2,n:22,reach:13,arc:7});w.burst(h.x,h.z,11*e.big,e.dmg*1.15,9,6)}},
  // 白孝德: straight through, turn, straight through again.
  pierce:{glow:[.85,.92,1],bite:1.3,go:0,step(w,dt){const h=w.hero;if(h.dashT>0){const k=min(dt,h.dashT);h.dashT-=k;w.slide(h,sin(h.yaw)*h.dashV*k,cos(h.yaw)*h.dashV*k);h.speed=12}},
    hit(w,e){const h=w.hero,to=crowded(w,12,3,e.n%2&&!e.last?0:17),len=to.boss?min(13,to.d+3):12;h.yaw=to.yaw;h.dashT=.16;h.dashV=len/.16;
      w.emit('lance',{x:h.x,z:h.z,yaw:h.yaw,len});strip(w,h.x,h.z,h.yaw,-1,len+1.5,(e.last?5:4.2)*e.big,e.dmg*(e.last?1.2:1.7),{push:5,side:6,up:7,named:1.7});
      if(e.last)after(w,.17,()=>{w.burst(h.x,h.z,9*e.big,e.dmg*.8,12,11);w.emit('quake',{x:h.x,z:h.z,r:8})})}},
  // 崔稱: the gate is open. Everybody in.
  swarm:{glow:[1,.5,.6],bite:2.4,go:5,hit(w,e){const h=w.hero;ahead(w,{...e,dmg:e.dmg*(e.last?1.1:1)});
    const n=e.last?12:5;for(let i=0;i<n;i++){const a=h.yaw+(e.last?i/n*PI*2:(i-2)*.24),r=e.last?1.5:-1.5;runner(w,'blade',h.x+sin(a)*r+cos(h.yaw)*(e.last?0:(i-2)*1.2),h.z+cos(a)*r-sin(h.yaw)*(e.last?0:(i-2)*1.2),a,11,1.15,30)}}},
  // 南霽雲: one at a time.
  snipe:{glow:[.3,.95,1],bite:1,beats:[4,7],beat:[.80,.62],go:0,hit(w,e){
    const h=w.hero,to=crowded(w,26,3,e.n%2&&!e.last?0:30),len=e.last?34:28;h.yaw=to.yaw;
    w.emit('volley',{x:h.x,z:h.z,yaw:h.yaw,n:e.last?5:1,reach:len,arc:.16,heavy:true});w.emit('lance',{x:h.x,z:h.z,yaw:h.yaw,len});
    strip(w,h.x,h.z,h.yaw,-1,len,(e.last?6:4.6)*e.big,e.dmg*(e.last?1.2:2.1),{push:15,side:3,up:5,named:2});w.burst(h.x,h.z,5.4,e.dmg*.9,8,5)}},
  // 雷萬春: he stands there. They shoot him. He stands there. The ring grows every time.
  stand:{glow:[1,.85,.4],bite:1.2,go:0,keep:3,hit(w,e){const h=w.hero;
    if(e.last){w.burst(h.x,h.z,14*e.big,e.dmg*1.2,16,14);for(const d of [0,.1,.2])after(w,d,()=>w.emit('quake',{x:h.x,z:h.z,r:5+d*55}));return}
    for(let i=0;i<7;i++){const a=w.r(PI*2);w.arrows.push({x:h.x,z:h.z,y:1.5,x0:h.x+sin(a)*13,z0:h.z+cos(a)*13,x1:h.x+sin(a)*.3,z1:h.z+cos(a)*.3,t:0,dur:.4,wall:1.2,side:TANG,dmg:0,T:null,high:1})}
    const r=(5+e.n*.8)*e.big;w.burst(h.x,h.z,r,e.dmg*1.15,8,6);w.emit('quake',{x:h.x,z:h.z,r,heavy:false});heal(w,.008)}},
  // 崔光遠: the people of the city make a ring round him and push.
  ring:{glow:[.55,1,.5],bite:1.3,go:2.2,start:w=>rank(w,'spear',14,0,i=>({ring:i/14*PI*2})),
    place(w,h){const R=2.6+min(1,max(0,(h.t-.5)/3.4))*(h.grand?7:5.4);for(const u of h.wall){const a=u.ring+h.t*.35;u.x=h.x+sin(a)*R;u.z=h.z+cos(a)*R;u.yaw=a;u.state='drill';u.drillT=h.t;u.vx=u.vz=0}h.ringR=R},
    hit(w,e){const h=w.hero;heal(w,e.last?.06:.014);w.emit('mend',{x:h.x,z:h.z,quiet:!e.last});
      w.burst(h.x,h.z,e.last?13*e.big:(h.ringR||3)+2.8,e.dmg*(e.last?1.1:1.1),e.last?15:8,e.last?11:5.5);
      if(e.last){w.emit('quake',{x:h.x,z:h.z,r:11});for(let i=0;i<3;i++)w.drops.push({x:h.x+sin(i*2.1)*3.4,z:h.z+cos(i*2.1)*3.4,kind:'bread',t:0})}}},
  // 馬璘: he walks at a hundred thousand men and they open like a door.
  part:{glow:[1,.2,.3],bite:4,go:3.8,hit(w,e){const h=w.hero,len=(e.last?22:15)*e.big,half=(e.last?9:5)*e.big,rx=cos(h.yaw),rz=-sin(h.yaw);
    strip(w,h.x,h.z,h.yaw,-2,len,half,e.dmg*(e.last?1.15:1.1),{push:3,side:e.last?19:14,up:e.last?10:5.5,named:1.2});
    for(let i=1;i<=(e.last?6:4);i++)for(const s of [-1,1]){const f=i*len/(e.last?6:4),k=s*(1+i*.45),x=h.x+sin(h.yaw)*f+rx*k,z=h.z+cos(h.yaw)*f+rz*k;after(w,i*.04,()=>w.emit('rift',{x,z,i}))}
    if(e.last)w.burst(h.x,h.z,11*e.big,e.dmg*.8,14,11)}}
};
export const tempo=(a,grand)=>{const k=musou[a.special.kind],g=grand?1:0;return {beats:(k.beats||[6,10])[g],beat:(k.beat||[.54,.44])[g],start:.55}};
