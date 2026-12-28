import { arts, duels } from './arts.js';
import { musou, tempo } from './musou.js';

// The battle itself: no drawing here, so a bot can fight it in node. Metres and seconds,
// north (toward 長安) is -z, east is +x. side 0 is 唐, side 1 is 燕.
const {sin,cos,hypot,atan2,PI,min,max,abs,floor,sqrt}=Math;
export const TANG=0,YAN=1;
export const turn=a=>atan2(sin(a),cos(a));
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const approach=(v,to,d)=>v<to?min(to,v+d):max(to,v-d);

export const plain={w:46,n:-74,s:66};
export const kinds={
  spear:{hp:34,speed:4.2,reach:2.5,dmg:5,wind:.34,dur:.82,mass:1},
  guard:{hp:50,speed:3.8,reach:1.9,dmg:5,wind:.30,dur:.74,mass:1.15,shield:true},
  blade:{hp:64,speed:3.8,reach:2.9,dmg:8,wind:.42,dur:.95,mass:1.2},
  archer:{hp:24,speed:4,reach:17,dmg:4,wind:.6,dur:1.1,mass:.9,far:true},
  rider:{hp:62,speed:9.4,reach:2.7,dmg:10,wind:.2,dur:.7,mass:1.6,horse:true},
  // People who never asked to be here. They walk where they are led and do not fight.
  folk:{hp:70,speed:3.5,reach:0,dmg:0,wind:1,dur:1,mass:.9,meek:true},
  // Horses without riders. Nobody strikes them; they run from whoever rides at them.
  horse:{hp:9999,speed:9.4,reach:0,dmg:0,wind:1,dur:1,mass:2,meek:true,horse:true,herd:true}
};
// How much a hero can take, over the numbers in arts.js.
const LIFE=1.8;
const G=24;

export class War{
  constructor({hero='yue',crowd=210,hard=false,random=Math.random,field=plain,boost={}}={}){
    this.field=field;this.boost=boost;this.walls=field.walls||null;this.targets=[];this.rollers=[];this.fires=[];this.wind=null;this.peace=false;this.hush=false;this.flock=null;this.tier=1;
    this.rand=random;this.crowd=crowd;this.hard=hard;
    this.time=0;this.real=0;this.units=[];this.officers=[];this.bases=[];this.arrows=[];this.drops=[];this.strikes=[];this.ghosts=[];this.solids=(field.solids||[]).map(s=>({...s}));
    this.events=[];this.next=1;this.rear=[];this.reach={w:field.w,n:field.n};this.morale=50;this.over=null;this.freeze=0;this.slow=1;this.slowFor=0;
    this.lanes=[-26,0,26].map(x=>({x,front:20,hold:false}));
    this.chasers=0;this.tokens=0;this.cells=new Map();this.calm=true;
    this.stats={ko:0,best:0,officers:0,bases:0,damage:0,musou:0};
    this.hero=this.makeHero(hero);
    this.ally=[0,0];
  }
  emit(type,data={}){this.events.push({type,...data})}
  drain(){const e=this.events;this.events=[];return e}
  r(a=1,b){return b===undefined?this.rand()*a:a+this.rand()*(b-a)}
  pick(list){return list[floor(this.rand()*list.length)]}

  makeHero(id){
    const hp=Math.round(arts[id].hp*LIFE*(this.boost.hp||1));
    return {id,art:arts[id],x:0,z:44,y:0,vy:0,yaw:PI,hp,max:hp,gauge:this.boost.gauge||60,state:'idle',t:0,move:null,stage:0,hit:0,
      queue:[],heldT:0,quick:1,combo:0,comboT:0,streak:0,hurtT:0,invuln:0,dodgeT:0,mounted:false,rideT:0,speed:0,side:TANG,
      power:this.boost.power||1,edge:this.boost.edge||1,rage:0,rageAt:150,grand:false,swing:0,airHit:false,struck:new Set(),idleT:0,hero:true};
  }

  // ---- people ---------------------------------------------------------
  spawn(side,kind,x,z,more={}){
    const k=kinds[kind],hp=k.hp*(side===YAN&&this.tough||1);[x,z]=this.clear(x,z);
    const u={id:this.next++,side,kind,k,x,z,y:0,vx:0,vz:0,vy:0,yaw:side?0:PI,hp,max:hp,state:'run',t:this.r(1),
      cd:this.r(.4,1.8),think:this.r(.5),target:null,lane:1,ox:this.r(-9,9),oz:this.r(1,11),spin:0,spinV:0,flash:0,size:this.r(.96,1.05),
      pace:this.r(.88,1.12),seed:this.r(10),alive:true,chase:false,done:false,fade:1,...more};
    this.units.push(u);return u;
  }
  squad(side,n,x,z,{lane=1,mix=['spear','spear','guard'],spread=5,chase=false,goal=null,...more}={}){
    const list=[];
    for(let i=0;i<n;i++)list.push(this.spawn(side,mix[i%mix.length],clamp(x+this.r(-spread,spread),-this.field.w+1,this.field.w-1),z+this.r(-spread,spread)*.6,{lane,chase,goal,...more}));
    return list;
  }
  officer(id,side,x,z,{hp=600,style='long',name,title,weight=1,power=1,...more}={}){
    [x,z]=this.clear(x,z);
    const o={id:this.next++,who:id,side,x,z,y:0,vy:0,vx:0,vz:0,yaw:side?0:PI,hp,max:hp,poise:100,style:duels[style],far:!!duels[style].far,name,title,power,weight,
      state:'idle',t:0,move:null,cd:1.2,think:0,alive:true,flash:0,orbit:this.rand()<.5?-1:1,hits:0,named:true,home:null,engaged:false,struck:false,size:1,...more};
    this.officers.push(o);return o;
  }
  // Every enemy in sight can be fought. The great armies (host.js) and the ranks waiting at the back (rear) are
  // only pictures until something of the hero's reaches them; from that moment they are men like the rest.
  meet(x,z,r,test){
    this.host?.meet(x,z,r,test);
    const L=this.rear;for(let i=L.length-1;i>=0;i--){const v=L[i];if(hypot(v.x-x,v.z-z)>r||test&&!test(v))continue;
      L.splice(i,1);this.enlist(this.spawn(YAN,v.kind,v.x,v.z,{chase:true}),v)}
  }
  // Findable at once, in the same frame, by whatever looks for neighbours.
  enlist(u,v){u.state='stand';u.yaw=v.yaw;u.size=v.size;const k=this.key(u.x,u.z),c=this.cells.get(k);if(c)c.push(u);else this.cells.set(k,[u]);return u}
  base(id,name,x,z,{owner=YAN,guards=18,r=9,garrison=12}={}){
    const b={id,name,x,z,r,owner,guards,left:guards,captain:null,flag:owner?1:0,garrison,open:owner===TANG,pulse:0,seen:false};
    this.bases.push(b);return b;
  }
  say(who,text,{side=TANG,hold=4.2}={}){this.emit('say',{who,text,side,hold})}

  // Houses, trees and walls of a borrowed street: a map of one-metre squares nobody can enter.
  shut(x,z){const g=this.walls;if(!g)return false;const i=floor(x-g.x),j=floor(z-g.z);return i>=0&&j>=0&&i<g.w&&j<g.h&&g.data[j*g.w+i]===1}
  keep(o,x,z){if(!this.walls||!this.shut(o.x,o.z)||this.shut(x,z))return;if(!this.shut(o.x,z))o.z=z;else if(!this.shut(x,o.z))o.x=x;else{o.x=x;o.z=z}}
  clear(x,z){if(this.shut(x,z))for(let r=1;r<14;r++)for(let a=0;a<12;a++){const X=x+sin(a*.5236)*r,Z=z+cos(a*.5236)*r;if(!this.shut(X,Z))return [X,Z]}return [x,z]}

  // ---- neighbours -----------------------------------------------------
  key(x,z){return (floor((x+200)/2.2)<<10)|floor((z+200)/2.2)}
  hash(){
    this.cells.clear();
    for(const u of this.units)if(u.alive&&u.y<1){const k=this.key(u.x,u.z);let c=this.cells.get(k);if(!c)this.cells.set(k,c=[]);c.push(u)}
  }
  near(x,z,r,fn){
    const a=floor((x-r+200)/2.2),b=floor((x+r+200)/2.2),c=floor((z-r+200)/2.2),d=floor((z+r+200)/2.2);
    for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){const list=this.cells.get((i<<10)|j);if(list)for(const u of list)fn(u)}
  }
  foeOf(u,range){
    let best=null,bd=range*range;
    this.near(u.x,u.z,range,v=>{if(v.side===u.side||v.k.herd||v.wary||u.wary)return;const d=(v.x-u.x)**2+(v.z-u.z)**2;if(d<bd){bd=d;best=v}});
    for(const o of this.officers)if(o.alive&&!o.gone&&o.side!==u.side){const d=(o.x-u.x)**2+(o.z-u.z)**2;if(d<bd){bd=d;best=o}}
    return best;
  }

  // ---- one frame ------------------------------------------------------
  step(real,input={}){
    real=min(real,.05);this.real+=real;
    if(this.freeze>0){this.freeze-=real;this.read(input,real);return}
    if(this.slowFor>0){this.slowFor-=real;if(this.slowFor<=0)this.slow=1}
    const dt=real*this.slow;this.time+=dt;
    this.hash();
    const P=this.script?.part;if(!this.peace&&!this.hush&&!P?.sneak&&!P?.talk&&this.hero.hp>0)this.meet(this.hero.x,this.hero.z,2.6);
    for(const u of this.ghosts)this.meet(u.x,u.z,1.9);
    this.read(input,real);
    this.stepHero(dt,input);
    if(this.ghosts.length)this.stepGhosts(dt);
    this.stepUnits(dt);
    for(const o of this.officers)if(!o.gone)this.stepOfficer(o,dt);
    this.stepTargets(dt);this.stepArrows(dt);this.stepStrikes(dt);this.stepDrops(dt);this.stepBases(dt);
    this.script?.step(dt);
    const h=this.hero;
    if(h.comboT>0&&(h.comboT-=dt)<=0){h.combo=0;h.rageAt=150}
    if(h.rage>0&&(h.rage-=dt)<=0){h.rage=0;h.rageAt=h.combo+150;h.cooled=this.time+14;this.emit('calm')}
    this.units=this.units.filter(u=>!u.done);
    if(h.hp<=0&&!this.over&&h.state!=='dead'){h.state='dead';h.t=0;this.emit('dead');this.over='fallen'}
  }
  stop(t){this.freeze=max(this.freeze,t)}
  crawl(scale,seconds){this.slow=scale;this.slowFor=seconds}

  // ---- the hero -------------------------------------------------------
  // Every press counts, in the order it came. A heavy blow takes the light ones still waiting with it:
  // 砍砍砍重 comes out as the third heavy at once, however fast the fingers are.
  read(input,real=1/60){
    const h=this.hero,Q=h.queue;if(input.lockNow)this.lockOn();
    // Raising the guard forgets the blows still waiting.
    if(input.guard&&!h.want)h.queue=Q.filter(q=>q.b!=='attack'&&q.b!=='heavy');
    h.want=!!input.guard;h.heldT=input.hold&&!input.guard?h.heldT+real:0;
    const list=input.presses||['special','heavy','attack','dodge','jump','ride'].filter(a=>input[a+'Now']);
    for(const b of list)if(!input.guard||h.mounted||!['attack','heavy'].includes(b)||h.state==='guard')this.press(b);
  }
  press(b){
    const h=this.hero,Q=h.queue,at=this.time,blow=b==='attack'||b==='heavy';
    if(b==='attack')h.heldT=0;
    // Stepping aside, leaping and the great blow never wait their turn.
    if(!blow){h.queue=[{b,at}];return}
    // Remember the charge sequence without committing the player to more swings.
    if(b==='attack'){
      const last=Q.at(-1);
      if(last?.b==='attack'){last.at=at;last.taps=min(5,last.taps+1)}
      else if(Q.length<2)Q.push({b,at,taps:1});
      return;
    }
    if(Q.some(q=>q.b==='heavy'))return;
    const chain=h.state==='move'||h.state==='idle'||h.state==='run'?h.stage:0;
    let n=0;while(Q.length&&Q.at(-1).b==='attack'){n+=Q.pop().taps}
    Q.push({b,at,n:min(5,chain+n+(h.extra||0))});
  }
  take(...names){
    const h=this.hero,q=h.queue[0];
    if(q&&names.includes(q.b)){h.queue.shift();h.charge=q.n;h.extra=q.b==='attack'&&h.stage<6?(h.extra||0)+q.taps-1:0;return q.b}
    // Holding the key keeps the chain going, at its own pace.
    if(!q&&!h.want&&h.heldT>.26&&names.includes('attack'))return 'attack';
    return null;
  }
  set(h,state){h.state=state;h.t=0}
  // Lean the blow toward whoever is nearest to where the player points.
  aim(range=5.5,input){
    const h=this.hero,want=input&&(input.x||input.z)?atan2(input.x,input.z):h.yaw;
    if(h.lock&&hypot(h.lock.x-h.x,h.lock.z-h.z)<max(12,range+3)){h.yaw=atan2(h.lock.x-h.x,h.lock.z-h.z);return h.lock}
    let best=null,bs=1e9;
    const look=v=>{
      const dx=v.x-h.x,dz=v.z-h.z,d=hypot(dx,dz);if(d>range)return;
      const off=abs(turn(atan2(dx,dz)-want)),s=d+off*2.6-(v.named?2:0);if(off<1.9&&s<bs){bs=s;best=v}
    };
    this.near(h.x,h.z,range,u=>{if(u.side===YAN)look(u)});
    for(const g of this.targets)if(!g.broken)look(g);
    for(const o of this.officers)if(o.alive&&!o.gone&&!o.fled&&!o.cage&&o.side===YAN)look(o);
    h.yaw=best?atan2(best.x-h.x,best.z-h.z):want;
    return best;
  }
  // One key: hold the eye on the nearest enemy general, or let go. Nobody near: look where the hero looks.
  lockOn(){
    const h=this.hero;if(h.lock){h.lock=null;return this.emit('lock',{on:false})}
    let best=null,bs=34;for(const o of this.officers)if(o.alive&&!o.gone&&!o.fled&&!o.cage&&o.side===YAN){const d=hypot(o.x-h.x,o.z-h.z)+(this.view===undefined?0:abs(turn(atan2(o.x-h.x,o.z-h.z)-this.view-PI))*3);if(d<bs){bs=d;best=o}}
    h.lock=best;this.emit(best?'lock':'face',{on:true});
  }
  begin(move,input){
    this.meet(this.hero.x,this.hero.z,3.4);
    const h=this.hero,foe=this.aim(move.far?move.reach:move.dash?9:5.5,input);
    h.move=move;h.hit=0;h.struck.clear();this.set(h,'move');
    if(move.act?.steady)h.invuln=max(h.invuln,move.act.steady);
    if(move.act?.hunt)this.hunt(move.act.hunt);
    // Close the gap, but never run through the man being struck.
    const d=foe?hypot(foe.x-h.x,foe.z-h.z):9;
    // Nobody there: half a step, so he does not skate about the field cutting air.
    h.lunge=move.dash?0:min(foe?min(move.step,max(0,d-1.5)):move.step*.5,10*move.hits[0])/max(.12,move.hits[0]);
    h.swing++;
    if(move.name)this.emit('art',{name:move.name});
    this.emit('swing',{heavy:!!move.heavy,stage:h.stage,x:h.x,z:h.z});
  }
  // What only one man can do. Called at every hit of a move that carries an act.
  signature(a,n,first,last){
    const h=this.hero;
    if(a.leech&&n){h.hp=min(h.max,h.hp+h.max*min(.03,a.leech*n))}
    if(a.arrows)for(let i=0;i<a.arrows/3;i++){const t=this.r(PI*2),r=this.r(1.5,7.5),x=h.x+sin(t)*r,z=h.z+cos(t)*r;this.strikes.push({at:this.time+this.r(.25),run:()=>{this.emit('bolt',{x,z});this.burst(x,z,2.2,24*h.power,4,6)}})}
    if(!last)return;
    if(a.heal){h.hp=min(h.max,h.hp+h.max*a.heal);for(const o of this.officers)if(o.side===TANG&&o.alive&&!o.gone&&hypot(o.x-h.x,o.z-h.z)<14)o.hp=min(o.max,o.hp+o.max*a.heal*2);this.emit('mend',{x:h.x,z:h.z})}
    if(a.pits){
      const near=this.units.filter(u=>u.alive&&u.side===YAN&&hypot(u.x-h.x,u.z-h.z)<15).sort((p,q)=>this.rand()-.5),spots=[];
      for(const u of near)if(spots.length<a.pits&&spots.every(s=>hypot(s.x-u.x,s.z-u.z)>3))spots.push({x:u.x,z:u.z});
      spots.forEach((s,i)=>this.strikes.push({at:this.time+.1+i*.07,run:()=>{this.burst(s.x,s.z,3.1,42*h.power,4,11);this.emit('rift',{x:s.x,z:s.z,i})}}));
    }
    if(a.riders){
      const fx=sin(h.yaw),fz=cos(h.yaw),w=a.foot?1.35:2.1;
      for(let i=0;i<a.riders;i++){const k=(i-(a.riders-1)/2)*w,u=this.spawn(TANG,a.foot?'blade':'rider',h.x+fz*k-fx*2.4,h.z-fx*k-fz*2.4,{state:'drill',size:1.02,ghost:1,hp:999,lane:1});
        u.yaw=h.yaw;u.drillT=.6+i*.07;u.rush={x:fx*(a.foot?7:15),z:fz*(a.foot?7:15),left:a.foot?1.5:1.15,tick:0};this.ghosts.push(u)}
      this.emit('riders',{x:h.x,z:h.z,foot:a.foot});
    }
  }
  // Straight to the enemy general, if there is one in reach.
  hunt(range){
    const h=this.hero;let best=h.lock&&hypot(h.lock.x-h.x,h.lock.z-h.z)<range+4?h.lock:null,bd=range;
    if(!best)for(const o of this.officers)if(o.alive&&!o.gone&&!o.fled&&!o.cage&&o.side===YAN){const d=hypot(o.x-h.x,o.z-h.z);if(d<bd){bd=d;best=o}}
    if(!best)return;const x0=h.x,z0=h.z,d=hypot(best.x-h.x,best.z-h.z);h.yaw=atan2(best.x-h.x,best.z-h.z);
    if(d>2.4){this.slide(h,sin(h.yaw)*(d-2),cos(h.yaw)*(d-2));this.emit('blink',{x0,z0,x:h.x,z:h.z,yaw:h.yaw})}
    h.invuln=max(h.invuln,.3);
  }
  stepGhosts(dt){
    const h=this.hero;
    for(const u of this.ghosts){
      const r=u.rush;r.left-=dt;r.tick-=dt;u.x+=r.x*dt;u.z+=r.z*dt;u.drillT+=dt;u.state='drill';u.vx=u.vz=0;
      if(r.tick<=0){r.tick=.14;let n=0;
        this.near(u.x,u.z,1.9,v=>{if(v.side===YAN&&v.alive&&v.state!=='air'){n++;this.harm(v,(r.dmg||26)*h.power,r.x*.55+this.r(-2,2),r.z*.55,5.5,h)}});
        for(const o of this.officers)if(o.alive&&!o.gone&&o.side===YAN&&hypot(o.x-u.x,o.z-u.z)<1.9)this.wound(o,12*h.power,{push:3},h);
        if(n)this.credit(n,false)}
      if(r.left<=0){u.alive=false;u.done=true}
    }
    if(this.ghosts.length)this.ghosts=this.ghosts.filter(u=>!u.done);
  }
  // 狂: a hundred blows without a pause and she stops feeling tired. Faster, harder, hard to stop.
  fury(seconds=9){const h=this.hero,fresh=!h.rage;h.rage=max(h.rage,seconds);if(fresh){this.emit('rage',{x:h.x,z:h.z});this.burst(h.x,h.z,6,12,9,5)}}
  stepHero(dt,input){
    const h=this.hero,A=h.art;
    if(!h.stage)h.extra=0;
    if(h.lock&&(h.lock.fled||!h.lock.alive||h.lock.gone||hypot(h.lock.x-h.x,h.lock.z-h.z)>46))h.lock=null;
    while(h.queue.length&&this.time-h.queue[0].at>(h.queue[0].b==='heavy'?.5:h.queue[0].b==='attack'?.18:.32))h.queue.shift();
    const chaining=h.queue.some(q=>q.b==='attack'||q.b==='heavy')||h.heldT>.26;
    h.quick=h.state!=='move'?1:(h.move.heavy?(chaining?1.35:1.1):(chaining?1.85:1.2))*(h.rage>0?1.22:1);
    const school=h.school;
    if(school&&h.state==='move'){
      if(school.flow&&h.combo>=40&&!h.move.heavy)h.quick*=school.flow;
      if(school.dash&&this.time<h.flying)h.quick*=school.dash;
    }
    h.t+=dt*h.quick;h.speed=0;
    h.invuln=max(0,h.invuln-dt);h.hurtT=max(0,h.hurtT-dt);h.dodgeT=max(0,h.dodgeT-dt);
    if(h.state==='dead'||this.over)return;
    const len=hypot(input.x||0,input.z||0),moving=len>.15,ix=moving?input.x/max(1,len):0,iz=moving?input.z/max(1,len):0;
    if(h.state==='special')return this.stepSpecial(dt,ix,iz);
    const free=h.state==='idle'||h.state==='run';
    if(h.y>0||h.vy>0||h.state==='jump')return this.stepAir(dt,ix,iz,input);
    if(h.state==='hurt'){
      if(h.t>.36){this.set(h,'idle');h.stage=0}
      this.slide(h,-sin(h.yaw)*3*max(0,.3-h.t)*dt*6,-cos(h.yaw)*3*max(0,.3-h.t)*dt*6);
      if(h.t>.16&&h.queue[0]?.b==='special'&&h.gauge>=50){this.take('special');this.unleash(input)}
      else if(h.t>.2&&h.want)this.raise(input);
      return;
    }
    if(h.state==='guard')return this.stepGuard(dt,ix,iz,input);
    if(h.state==='down'){if(h.t>1.0){this.set(h,'idle');h.invuln=.9}return}
    if(h.state==='dodge'){
      const v=13.5*max(0,1-h.t/.44);this.slide(h,sin(h.yaw)*v*dt,cos(h.yaw)*v*dt);h.speed=v;
      if(h.t>.12&&h.want)return this.raise(input);
      if(h.t>.14&&(h.queue[0]?.b!=='dodge'||h.t>.31)){const b=this.take('attack','heavy','special','dodge');if(b)return this.act(b,input)}
      if(h.t>.42)this.set(h,'idle');
      return;
    }
    if(h.state==='move'){
      const m=h.move,end=m.hits[m.hits.length-1],next=h.queue[0]?.b,qdt=dt*h.quick;
      if(m.dash&&h.t>m.dash[0]&&h.t<m.dash[1]){this.slide(h,sin(h.yaw)*m.dash[2]*qdt,cos(h.yaw)*m.dash[2]*qdt);h.speed=m.dash[2]}
      // An archer shoots as she walks.
      else if(m.far&&moving){const v=m.heavy?1.9:3.9;this.slide(h,ix*v*dt,iz*v*dt);h.speed=v}
      else if(h.t<m.hits[0])this.slide(h,sin(h.yaw)*h.lunge*qdt,cos(h.yaw)*h.lunge*qdt);
      while(h.hit<m.hits.length&&h.t>=m.hits[h.hit]){
        const last=h.hit===m.hits.length-1,power=last&&m.last?{...m,...m.last}:m;
        h.struck.clear();const done=this.cleave(power,last);if(m.act)this.signature(m.act,done.n,!h.hit,last);h.hit++;
      }
      // A light blow gives way to a heavy one as soon as it has bitten once. Dodge and 大招 cut anything short.
      const ready=h.t>=m.cancel||(next==='dodge'||next==='special'&&h.gauge>=50)||next==='heavy'&&!m.heavy&&h.hit>0&&h.t>m.hits[0]+.035||
        (next==='attack'||next==='heavy')&&h.t>end+(m.heavy?.13:.045)||next==='jump'&&h.t>end;
      if(ready){const b=this.take('attack','heavy','special','dodge','jump','ride');if(b)return this.act(b,input)}
      if(h.want&&!next&&(!m.heavy||h.t>end+.05))return this.raise(input);
      if(h.t>=m.cancel+.06&&moving){this.set(h,'run');if(h.stage>=6)h.stage=0;h.idleT=0}
      else if(h.t>=m.dur){this.set(h,'idle');h.idleT=0}
      return;
    }
    h.idleT+=dt;if(h.idleT>.55)h.stage=0;
    const b=this.take('attack','heavy','special','dodge','jump','ride');if(b)return this.act(b,input);
    if(h.want&&!h.mounted)return this.raise(input);
    if(h.mounted){
      const top=12.2*(h.school?.run||1);h.rideT=approach(h.rideT,moving?1:0,dt*(moving?1.5:3));
      if(moving){const t=atan2(ix,iz);h.yaw+=clamp(turn(t-h.yaw),-dt*5.2,dt*5.2)}
      h.speed=top*h.rideT;this.slide(h,sin(h.yaw)*h.speed*dt,cos(h.yaw)*h.speed*dt);
      h.state=h.rideT>.05?'run':'idle';
      if(h.speed>6)this.trample(h,16);
      return;
    }
    if(moving){
      if(h.state!=='run')this.set(h,'run');
      h.yaw=atan2(ix,iz);h.speed=(input.walk?1.65:A.speed*(school?.run||1))*min(1,len);
      this.slide(h,sin(h.yaw)*h.speed*dt,cos(h.yaw)*h.speed*dt);
    }else if(h.state!=='idle')this.set(h,'idle');
  }
  // 擋: hold the key. Everything from the front stops on the blade; the back stays open. Raised at the
  // very moment the blow lands, it throws him off instead.
  raise(input){
    const h=this.hero;this.aim(6,input);
    h.keen=this.time-(h.lowered??-9)>.35?.24+(h.school?.keen||0):0;h.stage=0;h.shove=0;this.set(h,'guard');this.emit('guard',{x:h.x,z:h.z});
  }
  stepGuard(dt,ix,iz,input){
    const h=this.hero,b=this.take('attack','heavy','special','dodge','jump','ride');
    if(b){h.lowered=this.time;return this.act(b,input)}
    if(!h.want&&h.t>.14){h.lowered=this.time;return this.set(h,'idle')}
    const o=h.lock||this.duel;
    if(o&&hypot(o.x-h.x,o.z-h.z)<9)h.yaw+=clamp(turn(atan2(o.x-h.x,o.z-h.z)-h.yaw),-dt*8,dt*8);
    if(h.shove>0){h.shove-=dt;this.slide(h,-sin(h.yaw)*h.shoveV*dt,-cos(h.yaw)*h.shoveV*dt);return}
    h.speed=(ix||iz)?(h.school?.guardSpeed||2.5):0;this.slide(h,ix*h.speed*dt,iz*h.speed*dt);
  }
  // True when the blade took it.
  block(dmg,x,z,hard,by){
    const h=this.hero;if(h.state!=='guard'||abs(turn(atan2(x-h.x,z-h.z)-h.yaw))>2)return false;
    h.yaw=atan2(x-h.x,z-h.z);h.blocks=(h.blocks||0)+1;
    if(h.t<h.keen){
      if(h.school?.mend)h.hp=min(h.max,h.hp+h.max*h.school.mend);
      h.gauge+=h.school?.charge||0;
      h.keen=0;h.parried=this.time;h.invuln=max(h.invuln,.45);h.gauge=min(100,h.gauge+(hard?16:8));this.crawl(.25,hard?.5:.3);
      this.later(0,()=>{const n=this.burst(h.x,h.z,3.6,12*h.power,9,5);if(n)this.credit(n,false)});
      if(by?.named&&by.alive&&!by.ward&&!by.duo){
        by.onDefended?.();
        by.engaged=true;by.lastHit=this.time;by.poise-=hard?100:40;by.move=null;by.cd=max(by.cd||0,.5);
        if(by.poise<=0){by.poise=0;this.set(by,'broken');this.emit('broken',{o:by,x:by.x,z:by.z})}else this.set(by,'hit');
      }
      this.emit('parry',{x:h.x,z:h.z,yaw:h.yaw,hard});return true;
    }
    h.shove=hard?.26:.09;h.shoveV=hard?9:3;h.invuln=max(h.invuln,hard?.4:.08);h.gauge=min(100,h.gauge+(hard?3:1));
    if(hard){const d=dmg*.22*(this.hard?2.5:1.4)*this.tier;h.hp=max(1,h.hp-d);this.stats.damage+=d}
    this.emit('block',{x:h.x,z:h.z,yaw:h.yaw,hard});return true;
  }
  act(b,input){
    const h=this.hero,A=h.art;
    if(this.peace&&b!=='dodge'&&b!=='jump')return this.emit('peace');
    if(b==='ride'){
      if(h.mounted){h.mounted=false;this.set(h,'idle');this.emit('dismount')}
      else{h.mounted=true;h.rideT=.2;this.set(h,'idle');this.emit('mount',{x:h.x,z:h.z});this.trample(h,10)}
      return;
    }
    if(b==='special'){
      if(h.gauge<50)return this.emit('nogauge');
      return this.unleash(input);
    }
    if(h.mounted){
      if(b==='attack'){
        if(h.cool>this.time)return;h.cool=this.time+.31;
        h.swing++;h.rideSwing=this.time;this.emit('swing',{heavy:false,stage:1,x:h.x,z:h.z});
        this.strikes.push({at:this.time+.15,run:()=>this.cleave({reach:3.9,arc:PI*2,dmg:26,push:8,up:5,heavy:true},true)});
        return;
      }
      if(b==='heavy'){h.mounted=false;h.vy=8.4;h.y=.05;h.leapV=9;this.set(h,'plunge');this.emit('dismount');return}
      if(b==='jump'){h.vy=7;h.y=.05;return}
      return;
    }
    if(b==='dodge'){
      const x=input.x||0,z=input.z||0;if(hypot(x,z)>.15)h.yaw=atan2(x,z);
      this.set(h,'dodge');h.roll=(h.roll||0)+1;h.flying=this.time+1;h.invuln=max(h.invuln,this.time<(h.nextRoll||0)?.08:.22);h.nextRoll=this.time+.31;h.dodgeT=min(.105,h.invuln);h.stage=0;this.emit('dodge',{x:h.x,z:h.z});return;
    }
    if(b==='jump'){h.vy=8.6;h.y=.05;h.leapV=h.speed||(hypot(input.x||0,input.z||0)>.15?5.5:0);this.set(h,'jump');this.emit('jump');return}
    if(b==='attack'){
      h.stage=h.stage>=6?1:h.stage+1;return this.begin(A.chain[h.stage-1],input);
    }
    if(b==='heavy'){const n=h.charge??min(5,h.stage);h.charge=undefined;h.stage=0;return this.begin(A.charge[n],input)}
  }
  stepAir(dt,ix,iz,input){
    const h=this.hero;
    const b=this.take('attack','heavy');
    if(b&&h.state!=='plunge'&&!h.mounted){this.set(h,'plunge');h.vy=b==='heavy'?5:2.6;this.aim(7,input);h.leapV=6;h.big=b==='heavy'}
    h.vy-=(h.state==='plunge'&&h.t>.2?58:22)*dt;h.y+=h.vy*dt;
    if(h.state!=='plunge'&&(ix||iz)){h.yaw=atan2(ix,iz);h.leapV=max(h.leapV||0,5.6)}
    const v=h.leapV||0;this.slide(h,sin(h.yaw)*v*dt,cos(h.yaw)*v*dt);
    if(h.y<=0){
      h.y=0;h.vy=0;
      if(h.state==='plunge'){
        h.struck.clear();const r=h.big?6.4:4.6;
        this.cleave({reach:r,arc:PI*2,dmg:h.big?46:30,push:9,up:8,heavy:true,quake:r},true);h.big=false;
        h.move={clip:'land',dur:.34,hits:[0],cancel:.2};h.hit=1;this.set(h,'move');h.stage=0;
      }else{this.set(h,'idle');this.emit('land',{x:h.x,z:h.z})}
    }
  }
  slide(o,dx,dz){
    const x0=o.x,z0=o.z;
    o.x=clamp(o.x+dx,-this.reach.w,this.reach.w);o.z=clamp(o.z+dz,this.reach.n,this.field.s);this.field.clip?.(o);
    for(const s of this.solids){const x=o.x-s.x,z=o.z-s.z,d=hypot(x,z),r=s.r+.5;if(d<r&&d>.001){o.x=s.x+x/d*r;o.z=s.z+z/d*r}}
    this.keep(o,x0,z0);
  }
  trample(h,dmg){
    let n=0;const fx=sin(h.yaw),fz=cos(h.yaw);
    this.near(h.x+fx*.9,h.z+fz*.9,2,u=>{
      if(u.side===h.side||u.state==='air'||u.state==='down')return;
      const x=u.x-h.x-fx*.9,z=u.z-h.z-fz*.9;if(x*x+z*z>2.9)return;
      const s=x*fz-z*fx>0?1:-1;n++;
      this.harm(u,dmg,fx*7+fz*s*3.4,fz*7-fx*s*3.4,5.5,h);
    });
    if(n&&h.hero){this.emit('trample',{x:h.x,z:h.z,n});this.credit(n,false)}
  }

  // A blow: everyone inside the arc, at once.
  cleave(m,last,by=this.hero){
    const hero=by.hero,wild=hero&&by.rage>0,power=(hero?by.power*by.art.power*(wild?1.35:1):1),list=[];
    const school=by.school,wideBlade=m.heavy&&school?.sweep||1;
    const face=by.yaw,half=m.arc/2*wideBlade,R=m.reach*wideBlade*(m.far&&school?.range||1)*(wild?1.2:1)*(hero&&by.edge>=3?1.06:1);
    // Whoever stands right beside an archer gets the bow itself, all the way round.
    const beside=hero&&m.far?(m.heavy?3.6:3.1):0;let swept=0;
    const inside=v=>{
      const dx=v.x-by.x,dz=v.z-by.z,d=hypot(dx,dz);
      if(d>R+(v.named?.35:.2)||(v.y||0)>4.2)return false;
      return half>=3||d<(beside||.9)||abs(turn(atan2(dx,dz)-face))<half+.25/max(.5,d);
    };
    if(hero)this.meet(by.x,by.z,R+.5,inside);
    for(const u of this.units)if(u.alive&&u.side!==by.side&&abs(u.x-by.x)<R+1&&abs(u.z-by.z)<R+1&&inside(u))list.push(u);
    let kills=0,n=0;
    for(const u of list){
      const dx=u.x-by.x,dz=u.z-by.z,d=max(.3,hypot(dx,dz));
      const wide=beside&&d<beside&&half<3&&abs(turn(atan2(dx,dz)-face))>half+.25/max(.5,d);if(wide)swept++;
      let k=(wide?max(6,m.push):m.push)*(m.heavy&&school?.push||1)*this.r(.8,1.25),kx=dx/d*k,kz=dz/d*k;
      if(m.pull&&!(last&&m.last)){kx=-dx*1.7;kz=-dz*1.7}
      // A shield turns a light blow aside until a heavy one splits it.
      const facing=u.k.shield&&!school?.pierce&&!(school?.ride&&by.mounted)&&!m.heavy&&u.state!=='hit'&&abs(turn(atan2(-dx,-dz)-u.yaw))<1&&(u.guard??=2)>0;
      if(facing){u.guard--;u.flash=.5;u.vx+=kx*.4;u.vz+=kz*.4;this.emit('clash',{x:u.x,z:u.z});n++;continue}
      const up=m.up?m.up*this.r(.75,1.15):0;
      const flank=school?.flank&&dx*sin(u.yaw)+dz*cos(u.yaw)>=0;
      if(this.harm(u,m.dmg*(wide?.85:1)*power*this.r(.9,1.12)*(flank?school.flank:1),kx,kz,up,by))kills++;
      else if(m.heavy&&school?.pin)u.stun=this.time+school.pin;
      n++;
    }
    for(const o of this.officers)if(o.alive&&!o.gone&&o.side!==by.side&&inside(o)){
      const counter=hero&&by.state==='move'&&o.counterUntil>this.time&&!o.ward;
      if(counter){o.counterUntil=0;this.emit('counter',{x:o.x,z:o.z})}
      this.wound(o,m.dmg*power*(m.named||1)*(counter?2:1),m,by);n++;
    }
    if(hero)for(const g of this.targets)if(!g.broken&&inside({...g,x:g.x-sin(atan2(g.x-by.x,g.z-by.z))*g.r,z:g.z-cos(atan2(g.x-by.x,g.z-by.z))*g.r,y:0})){this.smash(g,m.dmg*power);n++}
    if(hero){
      if(m.volley)this.emit('volley',{x:by.x,z:by.z,yaw:face,n:m.volley,reach:R,arc:m.arc,heavy:!!m.heavy});
      if(swept)this.emit('sweep',{x:by.x,z:by.z,r:beside});
      // The heavy arrows go off where they land: in the thick of them, or at the end of the flight.
      if(m.blast&&last)for(let i=0;i<(m.blasts||1);i++){
        const a=face+((m.blasts||1)>1?(i/(m.blasts-1)-.5)*min(m.arc,5.4):0);let r=R*.75,bd=1e9;
        for(const u of list){const d=hypot(u.x-by.x,u.z-by.z);if(abs(turn(atan2(u.x-by.x,u.z-by.z)-a))<.5&&d>3&&abs(d-7)<bd){bd=abs(d-7);r=d}}
        const x=by.x+sin(a)*r,z=by.z+cos(a)*r;this.strikes.push({at:this.time+r/62+i*.025,run:()=>{this.emit('pop',{x,z,r:m.blast});this.burst(x,z,m.blast,m.dmg*.6*power,7,7)}});
      }
      // A great blade leaves fire behind a heavy blow, the finest calls lightning.
      if(m.heavy&&last&&by.edge>=4){const x=by.x+sin(face)*(m.far?6:2),z=by.z+cos(face)*(m.far?6:2);this.strikes.push({at:this.time+.08,run:()=>{this.emit('flare',{x,z});this.burst(x,z,3.4,16*by.power,5,5)}});
        if(by.edge>=5)for(let i=0;i<3;i++){const a=face+this.r(-1.6,1.6),r=this.r(3,7.5),X=by.x+sin(a)*r,Z=by.z+cos(a)*r;this.strikes.push({at:this.time+.14+i*.07,run:()=>{this.emit('bolt',{x:X,z:Z});this.burst(X,Z,2.4,26*by.power,5,7)}})}}
      if(m.quake)this.emit('quake',{x:by.x+(half<3?sin(face)*2.2:0),z:by.z+(half<3?cos(face)*2.2:0),r:m.quake,heavy:!!m.heavy});
      if(m.rift)for(let i=1;i<=6;i++){
        const x=by.x+sin(face)*i*m.rift/6,z=by.z+cos(face)*i*m.rift/6;
        this.strikes.push({at:this.time+i*.055,run:()=>{this.burst(x,z,2.5,m.dmg*.7*power,7,9);this.emit('rift',{x,z,i})}});
      }
      if(n){
        this.credit(n);
        this.stop(m.heavy?min(.085,.055+n*.0025):min(.032,.014+n*.0015));
        this.emit('hit',{n,kills,heavy:!!m.heavy,x:by.x+sin(face)*1.6,z:by.z+cos(face)*1.6,at:m.far?list.slice(0,7).map(u=>[u.x,u.z]):null});
        if(m.slow&&n>5)this.crawl(.35,m.slow);
        else if(kills>11)this.crawl(.4,.22);
      }else this.emit('miss',{heavy:!!m.heavy});
    }
    return {n,kills};
  }
  burst(x,z,r,dmg,push,up){
    let n=0;this.meet(x,z,r+.3);
    for(const u of this.units)if(u.alive&&u.side===YAN){const dx=u.x-x,dz=u.z-z,d=hypot(dx,dz);if(d<r+.3){n++;this.harm(u,dmg,dx/max(.4,d)*push,dz/max(.4,d)*push,up*this.r(.8,1.1),this.hero)}}
    for(const o of this.officers)if(o.alive&&!o.gone&&o.side===YAN&&hypot(o.x-x,o.z-z)<r+.5){this.wound(o,dmg,{push,heavy:true,up:0},this.hero);n++}
    for(const g of this.targets)if(!g.broken&&hypot(g.x-x,g.z-z)<r+g.r){this.smash(g,dmg);n++}
    if(n)this.credit(n);
    return n;
  }
  // Carts, cages, engines, flags: anything the day asks us to break.
  target(kind,x,z,more={}){const g={id:this.next++,kind,x,z,r:1,hp:90,max:90,flash:0,vx:0,vz:0,broken:false,...more};g.max=g.hp;this.targets.push(g);return g}
  smash(g,dmg){
    if(g.broken||g.safe)return;
    // Things that answer a blow instead of breaking: a drum, a pile of straw.
    if(g.ring){if(this.time<(g.ringAt||0))return;g.ringAt=this.time+(g.gap||.5);g.flash=1;g.ring(g);return}
    g.hp-=dmg;g.flash=1;this.emit('crack',{x:g.x,z:g.z,kind:g.kind});
    if(g.hp<=0){g.broken=true;g.t=0;this.emit('smashed',{g,x:g.x,z:g.z,kind:g.kind});g.onBreak?.(g)}
  }
  stepTargets(dt){
    const h=this.hero;
    for(const g of this.targets){g.flash=max(0,g.flash-dt*6);g.t=(g.t||0)+dt;if(!g.broken){g.x+=g.vx*dt;g.z+=g.vz*dt;g.step?.(g,dt)}}
    // Stones come down the slope and do not care whose side anyone is on.
    for(const s of this.rollers){
      s.t+=dt;s.x+=s.vx*dt;s.z+=s.vz*dt;s.spin+=dt*hypot(s.vx,s.vz)/s.r;
      for(const u of this.units)if(u.alive&&u.state!=='air'&&hypot(u.x-s.x,u.z-s.z)<s.r+.5)this.harm(u,u.k.meek?16:70,s.vx*.8,s.vz*.8,6,s);
      if(!s.hit&&hypot(h.x-s.x,h.z-s.z)<s.r+.45&&h.y<s.r){s.hit=true;this.hurt(14,s.x,s.z,{hard:true,raw:true})}
      if(s.t>s.life)s.done=true;
    }
    this.rollers=this.rollers.filter(s=>!s.done);
    for(const f of this.fires){f.t+=dt;if(hypot(h.x-f.x,h.z-f.z)<f.r*.8&&h.y<.6&&(f.bite||0)<this.time){f.bite=this.time+.8;this.hurt(6,f.x,f.z,{raw:true})}}
    if(this.wind){
      const k=this.wind;
      if(h.state!=='special'&&!this.over)this.slide(h,k.x*dt,k.z*dt);
      for(const u of this.units)if(u.alive&&u.state!=='air'){u.x=clamp(u.x+k.x*dt*.7,-this.reach.w-3,this.reach.w+3);u.z+=k.z*dt*.7}
    }
  }
  roll(x,z,vx,vz,r=1){this.rollers.push({x,z,vx,vz,r,t:0,life:9,spin:0});this.emit('roll',{x,z})}
  credit(n,gauge=true){
    const h=this.hero;h.combo+=n;h.comboT=2.6;if(h.combo>=h.rageAt&&!h.rage&&this.time>(h.cooled||0))this.fury();this.stats.best=max(this.stats.best,h.combo);
    if(gauge&&h.state!=='special')h.gauge=min(100,h.gauge+min(5,.32*n+.35));
  }
  // Returns true when the man will not get up.
  // 氣勢: our side's attack and defence both run from .75 at 0 to 1.25 at 100, and the enemy's mirror them.
  // Holding a wall or a pass (battle.ground) adds to our defence. The player's own blows and wounds are left alone.
  power(side){return .75+(side===TANG?this.morale:100-this.morale)/200}
  guard(side){return this.power(side)*(side===TANG?this.ground||1:1)}
  harm(u,dmg,kx,kz,up,by){
    if(!u.alive)return false;
    if(u.k.herd)return false;
    if(by&&!by.hero&&by.named&&by.side!=null&&u.side!=null)dmg*=this.power(by.side)/this.guard(u.side);
    // A shield wall: whatever comes from its front only rings on the shields.
    if(u.shield&&by&&u.shield(by)){if(by.hero&&this.time-(u.rang||-9)>.25){u.rang=this.time;this.emit('block',{x:u.x,z:u.z,yaw:Math.atan2(by.x-u.x,by.z-u.z),hard:false})}return false}
    if(u.march)this.spring(by);
    // The undecided are not hurt by a stray blow; strike them three times and they fight.
    if(u.wary){u.wary.hurt?.(u,by);if(u.wary)return false}
    u.hp-=dmg;u.flash=1;u.chase=by?.hero||u.chase;u.claimed=false;u.stun=0;
    const dead=u.hp<=0;
    if(dead){up=max(up,3.6*this.r(.8,1.5));kx*=1.35;kz*=1.35}
    u.vx=kx/u.k.mass;u.vz=kz/u.k.mass;
    if(up>0||u.y>0){
      u.vy=max(up,u.y>0?2.6:0);u.state='air';u.t=0;u.spinV=(kx*-sin(u.yaw)+kz*-cos(u.yaw)>0?-1:1)*this.r(3,8)*(dead?1.5:1);
    }else{u.state='hit';u.t=0}
    if(dead)this.fell(u,by);
    return dead;
  }
  // A column on the road has been struck, or has seen her. Struck from hiding, they stand there gaping.
  spring(by){
    const struck=!!by;let n=0;for(const u of this.units)if(u.march){u.march=null;u.chase=true;n++;if(struck){u.stun=this.time+3.6+this.r(1);u.state='stand';u.t=u.seed}}
    if(n)this.emit('sprung',{struck,n});
  }
  // Somebody is keeping watch. He sees what is in front of him, not what is behind a tent.
  sentry(u,dt){
    const h=this.hero,W=u.watch,dx=h.x-u.x,dz=h.z-u.z,d=hypot(dx,dz)||.01,far=W.far||(h.mounted?13:9.5),off=abs(turn(atan2(dx,dz)-u.yaw));
    // Down in a tunnel mouth she cannot be seen at all.
    let sees=!h.hidden&&(d<far&&off<(W.wide||.62)||d<1.7);
    if(sees)for(const s of this.solids){const f=((s.x-u.x)*dx+(s.z-u.z)*dz)/d;if(f>0&&f<d&&abs((s.x-u.x)*dz-(s.z-u.z)*dx)/d<s.r){sees=false;break}}
    W.see=sees?min(1,W.see+dt*(d<4?2.2:1.25)):max(0,W.see-dt*.6);
    if(W.see>=1){u.watch=null;u.chase=true;u.cd=1;this.emit('alarm',{x:u.x,z:u.z});this.script?.alarm?.(u);return}
    const g=W.path[W.i%W.path.length],gx=g.x-u.x,gz=g.z-u.z,q=hypot(gx,gz);let yaw=u.yaw;
    if(W.see>.15)yaw=atan2(dx,dz);
    else if(W.rest>0){W.rest-=dt;yaw=W.look+sin(this.time*1.1+u.seed)*.8;if(W.rest<=0)W.i++}
    else if(q<.5){W.rest=1.6+u.seed%1.4;W.look=g.yaw??u.yaw}
    else{const v=min(1.7,q/dt);u.x+=gx/q*v*dt;u.z+=gz/q*v*dt;yaw=atan2(gx,gz);if(u.state!=='run'){u.state='run';u.t=u.seed}u.gait=1.8}
    if((W.rest>0||W.see>.15)&&u.state!=='stand'){u.state='stand';u.t=u.seed;u.gait=0}
    u.yaw+=clamp(turn(yaw-u.yaw),-dt*2.6,dt*2.6);
  }
  // Loose horses. They keep together, shy from riders, and go home when the gate is close.
  graze(u,dt){
    const h=this.hero,F=this.flock||{},P=F.pen;let x=0,z=0,hurry=0;
    if(u.home){const g=u.home[u.leg||0];if(!g){u.done=true;return}const dx=g.x-u.x,dz=g.z-u.z,d=hypot(dx,dz)||1;if(d<3)u.leg=(u.leg||0)+1;x=dx/d;z=dz/d;hurry=1}
    else{
      const shy=(o,R,k)=>{const dx=u.x-o.x,dz=u.z-o.z,d=hypot(dx,dz)||.1;if(d<R){const w=(1-d/R)*k;x+=dx/d*w;z+=dz/d*w;hurry=max(hurry,min(1,w*1.3))}};
      if(F.lead){
        // Each has a place of its own on either side of her and a little ahead, where she can see it.
        const i=(F.list||[]).indexOf(u),s=i%2?1:-1,a=s*(3.4+(i>>1)*1.5),b=7-(i>>1)*1.1,y=F.face=h.mounted&&h.speed>3?h.yaw:F.face??PI,S=sin(y),C=Math.cos(y),far=hypot(h.x-u.x,h.z-u.z);
        const dx=h.x+S*b+C*a-u.x,dz=h.z+C*b-S*a-u.z,d=hypot(dx,dz)||1;if(far<48&&d>1.4){x+=dx/d;z+=dz/d;hurry=min(1.45,d/7)}}
      else shy(h,h.mounted?14:9,1.7);
      for(const r of F.thieves||[])if(r.alive)shy(r,8,1.5);
      let cx=0,cz=0,n=0;for(const v of F.list||[])if(v!==u&&!v.done&&!v.home){const dx=v.x-u.x,dz=v.z-u.z,d=hypot(dx,dz);if(d<18){cx+=dx;cz+=dz;n++}if(d<1.9&&d>.01){x-=dx/d*(1.9-d)*.9;z-=dz/d*(1.9-d)*.9}}
      if(n&&!F.lead){const d=hypot(cx,cz)||1,w=min(.45,d/n*.04);x+=cx/d*w;z+=cz/d*w}
      if(P){const dx=P.x-u.x,dz=P.z-u.z,d=hypot(dx,dz)||1;if(d<P.r){u.home=P.home;u.leg=0;F.onHome?.(u)}else if(d<P.r*2.6){x+=dx/d*.8;z+=dz/d*.8;hurry=max(hurry,.5)}}
      const W=this.field.w-2,N=this.field.n+(F.out?-99:2),S=this.field.s-2;if(u.x<-W+6)x+=1;if(u.x>W-6)x-=1;if(u.z<N+6)z+=1;if(u.z>S-6&&!(P&&abs(u.x-P.x)<P.r+4))z-=1;
      if(F.out&&u.z<F.out){u.done=true;F.onLost?.(u);return}
    }
    const q=hypot(x,z),sp=q<.12?0:(1.6+(u.k.speed-1.6)*hurry)*u.pace,k=min(1,dt*3.2),tx=q>.01?x/q*sp:0,tz=q>.01?z/q*sp:0;
    u.vx+=(tx-u.vx)*k;u.vz+=(tz-u.vz)*k;u.x+=u.vx*dt;u.z+=u.vz*dt;
    for(const s of this.solids){const a=u.x-s.x,b=u.z-s.z,d=hypot(a,b),r=s.r+.9;if(d<r&&d>.01){u.x=s.x+a/d*r;u.z=s.z+b/d*r}}
    if(!u.home)u.x=clamp(u.x,-this.field.w-2,this.field.w+2);
    const v=hypot(u.vx,u.vz);u.gait=v;if(v>.5){if(u.state!=='run'){u.state='run';u.t=u.seed}u.yaw+=clamp(turn(atan2(u.vx,u.vz)-u.yaw),-dt*6,dt*6)}else if(u.state!=='stand'){u.state='stand';u.t=u.seed}
    u.y=F.wet&&u.z<F.wet?-1:0;
  }
  // Men walking down a road in ranks, looking at their feet.
  trudge(u,dt){
    const h=this.hero,M=u.march,g=M.path[M.i];if(hypot(h.x-u.x,h.z-u.z)<4.2&&h.state==='run'&&abs(turn(atan2(h.x-u.x,h.z-u.z)-u.yaw))<1.3)return this.spring(null);
    if(!g)return this.spring(null);
    const dx=g.x+u.ox-u.x,dz=g.z-u.z-u.oz,d=hypot(dx,dz)||1;if(d<1.2){M.i++;return}
    const v=2.7;u.x+=dx/d*v*dt;u.z+=dz/d*v*dt;if(u.state!=='run'){u.state='run';u.t=u.seed}u.gait=2.7;u.yaw+=clamp(turn(atan2(dx,dz)-u.yaw),-dt*5,dt*5);
  }
  fell(u,by){
    u.alive=false;u.dead=true;u.deadT=0;
    if(u.side===TANG&&!u.folk&&u.kind!=='folk')this.morale=max(0,this.morale-.04);
    if(u.side===YAN){
      if(by?.hero){
        const h=this.hero,s=this.stats;s.ko++;
        if(h.school?.heal&&s.ko%30===0)h.hp=min(h.max,h.hp+h.max*h.school.heal);
        this.morale=min(100,this.morale+.03*(1-this.morale/120));
        this.emit('ko',{x:u.x,z:u.z,ko:s.ko,captain:!!u.captain});
        // Every hundred men: a breath, and the blood is up. Not more than once in ten seconds: in the thick of a
        // great army a hundred fall at a stroke.
        if(s.ko%100===0){const fed=this.time>=(h.fed||0);if(fed){h.fed=this.time+10;h.hp=min(h.max,h.hp+h.max*.04);h.gauge=min(100,h.gauge+30)}this.emit('hundred',{ko:s.ko,fed})}
        if(u.captain||this.rand()<(u.joined?.003:.012))this.drops.push({x:u.x,z:u.z,kind:u.captain?'feast':'bread',t:0});
      }
      for(const b of this.bases)if(b.owner===YAN&&u.base===b&&!u.captain)b.left=max(0,b.left-1);
      if(u.captain)this.capture(u.base,TANG,by);
    }
    u.onFall?.(u,by);
  }

  // ---- the last resort ------------------------------------------------
  // 合體: with both gauges full and a friend close by, the two of them let go together.
  partner(){
    const h=this.hero;let best=null,bs=18;
    for(const o of this.officers)if(o.side===TANG&&o.alive&&!o.gone&&!o.cage&&!/fallen|flee/.test(o.state)){const d=hypot(o.x-h.x,o.z-h.z);if(d<18&&d-(o.mate?0:6)<bs){bs=d-(o.mate?0:6);best=o}}
    return best;
  }
  pair(dt){
    const h=this.hero,o=h.duo,s=h.duoSide,x=h.x+cos(h.yaw)*2.5*s,z=h.z-sin(h.yaw)*2.5*s,k=min(1,dt*(h.t<.55?9:14));
    o.x+=(x-o.x)*k;o.z+=(z-o.z)*k;o.yaw=h.yaw;o.mounted=false;o.gait=0;
  }
  unleash(input){
    const h=this.hero;this.aim(9,input);
    h.grand=h.gauge>=100;h.mounted=false;h.gauge-=h.grand?100:50;h.y=0;h.vy=0;h.beat=0;h.invuln=9;this.set(h,'special');this.stats.musou++;
    const mate=h.duo=h.grand?this.partner():null;
    if(mate){mate.duo=true;h.duoSide=(mate.x-h.x)*cos(h.yaw)-(mate.z-h.z)*sin(h.yaw)<0?-1:1;this.set(mate,'idle');this.stats.duo=(this.stats.duo||0)+1;this.emit('duo',{o:mate,x:h.x,z:h.z})}
    else
    this.emit('special',{name:h.art.special.name,line:h.art.special.line,kind:h.art.special.kind,grand:h.grand,x:h.x,z:h.z});
    this.crawl(mate?.13:.22,mate?1.15:.62);
    this.burst(h.x,h.z,h.grand?8:5,h.grand?20:8,9,3);
    const K=musou[h.art.special.kind];K.start?.(this);if(h.wall)this.placeWall(0);if(K.mounted){h.mounted=true;h.rideT=1}
  }
  placeWall(dt){
    const h=this.hero,rx=cos(h.yaw),rz=-sin(h.yaw),K=musou[h.art.special.kind];if(K.place)return K.place(this,h);
    for(const u of h.wall||[]){
      u.x=clamp(h.x+rx*u.row-sin(h.yaw)*abs(u.row)*.05,-this.reach.w-2,this.reach.w+2);u.z=h.z+rz*u.row-cos(h.yaw)*abs(u.row)*.05;u.yaw=h.yaw;u.state='drill';u.drillT=h.t;u.vx=u.vz=0;
    }
  }
  stepSpecial(dt,ix,iz){
    const h=this.hero,kind=h.art.special.kind,K=musou[kind];
    if(ix||iz){const t=turn(atan2(ix,iz)-h.yaw),v=K.turn||1.7;h.yaw+=clamp(t,-dt*v,dt*v)}
    const G=h.grand,big=G?1.35:1,{start,beat,beats}=tempo(h.art,G),fin=start+beats*beat+.62;
    if(K.go&&h.t>start&&h.t<fin-.3){const v=h.duo?min(8,K.go):K.go;this.slide(h,sin(h.yaw)*v*dt,cos(h.yaw)*v*dt);h.speed=v}
    if(h.t>start&&h.t<fin+.2)K.step?.(this,dt);
    if(h.wall)this.placeWall(dt);
    if(h.duo)this.pair(dt);
    const due=h.beat<beats?start+h.beat*beat+.26:fin;
    if(h.t>=due&&h.beat<=beats){
      const last=h.beat===beats,n=h.beat++;
      const dmg=(last?95:34)*h.power*(G?1.3:1);
      K.hit(this,{last,n,total:beats,dmg,G,big});
      const fx=sin(h.yaw),fz=cos(h.yaw);
      if(h.duo){
        const o=h.duo,all=o.style.moves,pool=all.filter(m=>!m.hard),m=last?all.find(m=>m.hard)||all[0]:pool[(h.beat-1)%pool.length];
        o.move={...m,hit:.26,dur:last?1.1:.4};o.struck=9;this.set(o,'attack');
        if(last){
          // Both blades in the ground at once. Nobody is left standing, generals least of all.
          for(const e of this.officers)if(e.alive&&!e.gone&&e.side===YAN&&hypot(e.x-h.x,e.z-h.z)<15)e.poise=min(e.poise,5);
          this.burst((h.x+o.x)/2,(h.z+o.z)/2,15,dmg*.9,16,14);this.emit('duoEnd',{x:(h.x+o.x)/2,z:(h.z+o.z)/2});
        }else{
          this.burst(o.x+fx*2.2,o.z+fz*2.2,5.6,dmg*.8,7,6);
          if(o.style.far)for(let i=0;i<5;i++){const a=this.r(PI*2),r=this.r(3,12),x=o.x+sin(a)*r,z=o.z+cos(a)*r;this.strikes.push({at:this.time+this.r(.3),run:()=>{this.emit('bolt',{x,z});this.burst(x,z,2.4,30*h.power,5,6)}})}
          this.emit('beat',{x:o.x+fx*2,z:o.z+fz*2,yaw:h.yaw,kind:'moon',beat:h.beat,grand:G});
        }
      }
      this.emit(last?'specialEnd':'beat',{x:h.x+fx*2,z:h.z+fz*2,yaw:h.yaw,kind,beat:h.beat,grand:G});
      if(last)this.crawl(.3,.5);
    }
    if(h.t>fin+.55){
      for(const u of h.wall||[]){u.state='run';u.ghost=0;u.hp=u.max;u.leave=this.time+6;u.row=null}
      if(h.duo){h.duo.duo=false;this.set(h.duo,'idle');h.duo=null}
      h.wall=null;h.mounted=false;h.invuln=K.keep||1;this.set(h,'idle');h.stage=0;
    }
  }
  // Everyone in front of a rank of blades, side to side.
  front(halfWidth,depth,dmg,push,up){
    const h=this.hero,fx=sin(h.yaw),fz=cos(h.yaw);let n=0;
    const hit=(v)=>{const dx=v.x-h.x,dz=v.z-h.z,f=dx*fx+dz*fz,s=dx*fz-dz*fx;return f>-1.6&&f<depth&&abs(s)<halfWidth};
    this.meet(h.x,h.z,hypot(halfWidth,depth),hit);
    for(const u of this.units)if(u.alive&&u.side===YAN&&hit(u)){n++;this.harm(u,dmg,fx*push+this.r(-2,2),fz*push+this.r(-2,2),up*this.r(.7,1.2),h)}
    for(const g of this.targets)if(!g.broken&&hit(g)){n++;this.smash(g,dmg)}
    for(const o of this.officers)if(o.alive&&!o.gone&&o.side===YAN&&hit(o)){n++;this.wound(o,dmg*.7,{push:4,heavy:true,up:0},h)}
    if(n){this.credit(n,false);this.stop(.05)}
    return n;
  }

  hurt(dmg,x,z,{hard=false,by=null,raw=false}={}){
    const h=this.hero;
    if(this.over||h.state==='dead')return false;
    if(h.dodgeT>0){
      if(!h.slipped||this.time-h.slipped>1.2){
        by?.onDefended?.();
        h.slipped=this.time;h.gauge=min(100,h.gauge+9);this.crawl(.3,.42);this.emit('slip',{x:h.x,z:h.z})}
      return false;
    }
    if(h.invuln>0)return false;
    if(!raw&&this.block(dmg,x,z,hard,by))return false;
    dmg*=(this.hard?2.5:1.4)*this.tier*(h.rage>0?.55:1)*(h.art.guard||1);h.hp=max(0,h.hp-dmg);this.stats.damage+=dmg;h.gauge=min(100,h.gauge+dmg*.16);
    const yaw=atan2(x-h.x,z-h.z),armour=h.rage>0||h.state==='move'&&!hard;
    this.emit('hurt',{dmg,x,z,hard});
    if(h.mounted&&!hard){h.invuln=.3;return true}
    if(armour){h.invuln=.22;return true}
    if(h.mounted){h.mounted=false;this.emit('dismount')}
    h.yaw=yaw;h.stage=0;h.y=0;h.vy=0;h.invuln=hard?.7:.5;this.set(h,hard?'down':'hurt');
    if(hard)this.slide(h,-sin(yaw)*1.6,-cos(yaw)*1.6);
    return true;
  }

  // ---- the ranks ------------------------------------------------------
  stepUnits(dt){
    const h=this.hero;
    let chasers=0,tokens=0;
    for(const u of this.units)if(u.alive&&u.side===YAN){if(u.hunting)chasers++;if(u.claimed)tokens++}
    this.chasers=chasers;this.tokens=tokens;
    const duel=this.officers.find(o=>o.alive&&!o.gone&&o.side===YAN&&o.engaged);this.duel=duel||null;
    const count=[0,0];
    for(const u of this.units){
      if(u.alive&&!u.k.meek)count[u.side]++;
      u.t+=dt;u.flash=max(0,u.flash-dt*6);
      if(u.state==='drill')continue;
      if(u.state==='air'){
        u.vy-=G*dt;u.y+=u.vy*dt;u.x+=u.vx*dt;u.z+=u.vz*dt;u.spin+=u.spinV*dt;
        if(u.y<=0&&u.vy<0){
          if(u.dead&&!u.bounced&&u.vy<-6){u.bounced=true;u.vy*=-.32;u.y=0;u.vx*=.55;u.vz*=.55;u.spinV*=.5;if(abs(u.x-h.x)+abs(u.z-h.z)<16)this.emit('thud',{x:u.x,z:u.z});continue}
          u.y=0;u.vy=0;u.state='down';u.t=0;u.spin=0;
        }
        continue;
      }
      if(u.state==='down'){
        u.x+=u.vx*dt;u.z+=u.vz*dt;const f=Math.exp(-dt*7);u.vx*=f;u.vz*=f;
        if(u.dead){u.deadT+=dt;if(u.deadT>2.6)u.fade=1-(u.deadT-2.6)/.9;if(u.deadT>3.5)u.done=true}
        else if(u.t>.7){u.state='rise';u.t=0}
        continue;
      }
      if(u.dead){u.state='down';u.t=0;continue}
      if(u.state==='rise'){if(u.t>.6){u.state='stand';u.t=0;u.cd=this.r(.5,1.4)}continue}
      if(u.state==='hit'){
        u.x+=u.vx*dt;u.z+=u.vz*dt;const f=Math.exp(-dt*9);u.vx*=f;u.vz*=f;
        if(u.t>.5){u.state='stand';u.t=0;u.cd=max(u.cd,.35)}
        continue;
      }
      if(u.k.herd){this.graze(u,dt);continue}
      if(u.stun>this.time){u.state='stand';continue}
      if(u.watch){this.sentry(u,dt);continue}
      if(u.march){this.trudge(u,dt);continue}
      // 勸降: men who have not made up their minds. They stand and watch her.
      if(u.wary){const dx=u.x-h.x,dz=u.z-h.z,d=hypot(dx,dz)||1;u.yaw=atan2(-dx,-dz);
        // When she fights close by they step back out of the way, still watching her.
        if(d<6&&(h.state==='attack'||h.state==='special')){u.state='run';u.x+=dx/d*3.2*dt;u.z+=dz/d*3.2*dt}else u.state='stand';continue}
      if(u.leave&&this.time>u.leave){u.state='run';u.yaw=u.side?PI:0;u.z+=(u.side?-1:1)*5*dt;u.fade-=dt*.8;if(u.fade<=0)u.done=true;continue}
      if(u.asleep){if(hypot(u.x-h.x,u.z-h.z)<u.asleep||u.chase){for(const v of this.units)if(v.asleep&&hypot(v.x-u.x,v.z-u.z)<5){v.asleep=0;if(v.state==='stand'){v.state='rise';v.t=0}}}else{u.state='stand';continue}}
      if(u.k.meek){this.walker(u,dt);continue}
      this.soldier(u,dt,h,duel);
    }
    this.ally=count;
  }
  soldier(u,dt,h,duel){
    u.cd-=dt;u.think-=dt;
    if(u.state==='attack'){
      const k=u.k,T=u.target;
      if(!u.landed&&u.t>=k.wind){
        u.landed=true;
        if(k.far){if(T)this.loose(u,T)}
        else if(T===h){
          if(hypot(h.x-u.x,h.z-u.z)<k.reach+(u.line&&!u.line.broken&&u.kind==='spear'?.9:.35)&&h.y<1.2)this.hurt(k.dmg*(u.captain?1.8:1),u.x,u.z,{by:u});
        }else if(T&&T.alive&&hypot(T.x-u.x,T.z-u.z)<k.reach+.6){
          if(T.named)this.wound(T,(T.general?(T.chief?3.6:4.8):2.2)*(this.melee?.25:1),{push:0},u);
          else if(this.rand()<.62){
            const edge=(u.side===TANG?(this.melee||1.2):1)*this.power(u.side)/this.guard(T.side);
            this.harm(T,this.r(5,11)*edge,(T.x-u.x)*.9,(T.z-u.z)*.9,0,u);
          }else if(this.rand()<.1&&abs(u.x-h.x)+abs(u.z-h.z)<18)this.emit('clash',{x:(u.x+T.x)/2,z:(u.z+T.z)/2,far:true});
        }
      }
      if(u.t>=k.dur){u.state='stand';u.t=0;u.cd=(this.melee&&T!==h?this.r(.35,1.2):this.r(1.1,2.6))*(u.captain?.6:1);u.claimed=false}
      return;
    }
    // Think a few times a second; the rest of the time just carry on.
    const hx=h.x-u.x,hz=h.z-u.z,hd=hypot(hx,hz);
    if(u.think<=0){
      u.think=this.r(.28,.6);
      const want=u.side===YAN&&h.state!=='dead'&&(u.chase||hd<(u.base?13:10))&&hd<(u.chase?60:17);
      u.hunting=want&&(this.chasers<(this.hard?34:28)||u.hunting||u.captain);
      if(u.hunting)u.target=h;
      else if(u.quarry?.alive&&!u.quarry.gone&&!u.quarry.arrived)u.target=u.quarry;
      else u.target=this.foeOf(u,u.k.far?16:this.melee?12:u.state==='stand'?6:8.5);
    }
    const k=u.k,T=u.target&&(u.target===h?h.state!=='dead':u.target.alive&&!u.target.gone)?u.target:null;
    let gx,gz,stop=1.2,face=null;
    const line=u.line;
    if(line&&!line.broken&&line.checked!==this.time){
      line.checked=this.time;
      const standing=line.guards.filter(g=>g.alive&&g.guard>0&&abs(g.z-line.z)<3&&g.state!=='air');
      if(standing.length<4||line.dir*(h.z-line.z)<-1||this.time>line.until){
        line.broken=true;
        if(this.time<=line.until){this.emit('breach',{x:line.x,z:line.z});for(const g of standing){g.guard=0;g.stun=this.time+1.1}}
      }
    }
    if(u.crossing&&(hd>k.reach||u.cd>0)){
      gx=u.x;gz=u.crossing+3;
    }else if(line&&!line.broken){
      gx=u.slot;gz=line.z-line.dir*u.depth;stop=.4;face=line.dir>0?0:PI;
      const reach=k.far?k.reach:k.reach+(u.depth?.9:0);
      if(hd<reach&&u.cd<=0&&(!k.far||hd>4)){
        u.target=h;return this.attack(u,atan2(hx,hz));
      }
    }else if(T){
      const dx=T.x-u.x,dz=T.z-u.z,d=hypot(dx,dz)||.01;face=atan2(dx,dz);
      if(T===h){
        // Only a few step in at once. The others press close and wait for an opening.
        const ring=duel&&hypot(duel.x-h.x,duel.z-h.z)<9;
        const turnOf=u.claimed||this.tokens<(ring?1:this.hard?5:4);
        if(k.far){if(d<k.reach&&u.cd<=0&&d>3)return this.attack(u,face);gx=T.x-dx/d*11;gz=T.z-dz/d*11;stop=1.5}
        else if(turnOf&&u.cd<=0&&!(h.invuln>1)){
          if(!u.claimed){u.claimed=true;this.tokens++}
          if(d<k.reach-.15)return this.attack(u,face);
          gx=T.x;gz=T.z;stop=k.reach-.35;
        }else{
          u.claimed=false;
          const want=ring?6.6+(u.seed%2):2.6+(u.seed%3)*.75,a=atan2(-dx,-dz)+sin(this.time*.35+u.seed*3)*.22*dt*8;
          gx=T.x+sin(a)*want;gz=T.z+cos(a)*want;stop=.45;
        }
      }else{
        if(d<(k.far?k.reach:k.reach-.1)&&u.cd<=0)return this.attack(u,face);
        gx=T.x;gz=T.z;stop=k.far?11:k.reach-.5;
      }
    }else if(u.goal){gx=u.goal.x+u.ox*.6;gz=u.goal.z+u.oz*.5-3;stop=1.4}
    else if(u.base&&u.side===u.base.owner){gx=u.base.x+sin(u.seed*7)*(3+u.seed%5);gz=u.base.z+cos(u.seed*7)*(3+u.seed%5);stop=.8}
    else{
      const L=this.lanes[u.lane],s=u.side===TANG?1:-1;
      gx=L.x+u.ox*1.15;gz=L.front+s*(1.2+u.oz);stop=.7;
    }
    const dx=gx-u.x,dz=gz-u.z,d=hypot(dx,dz);
    let vx=0,vz=0;
    if(d>stop||u.state==='run'&&d>stop*.6){
      const far=T?1:min(1.25,.75+d/20),sp=k.speed*u.pace*far*(T===h&&d>6?1.35:1)*(T===h&&d<2.2?.55:1);
      vx=dx/d*sp;vz=dz/d*sp;
      if(u.state!=='run'){u.state='run';u.t=u.seed}
    }else if(u.state!=='stand'){u.state='stand';u.t=u.seed}
    // Elbow room.
    let px=0,pz=0;const room=u.k.horse?1.5:.92;
    this.near(u.x,u.z,room,v=>{if(v===u)return;const x=u.x-v.x,z=u.z-v.z,q=x*x+z*z;if(q<room*room&&q>.0001){const w=(room-sqrt(q))/sqrt(q);px+=x*w;pz+=z*w}});
    if(hd<1.15&&h.y<1){px-=hx/max(.1,hd)*(1.15-hd)*1.6;pz-=hz/max(.1,hd)*(1.15-hd)*1.6}
    // Leave the general room to be seen: nobody crowds his back.
    if(u.side===TANG&&hd<6&&!h.mounted){const back=(hx*sin(this.view??0)+hz*cos(this.view??0));if(back<0&&hd>.01){const side=hx*cos(this.view??0)-hz*sin(this.view??0);const k=(6-hd)*.22*(side>0?-1:1);px+=cos(this.view??0)*k;pz-=sin(this.view??0)*k}}
    const x0=u.x,z0=u.z;u.x=clamp(u.x+(vx+clamp(px*6,-3,3))*dt,-this.reach.w-3,this.reach.w+3);u.z+=(vz+clamp(pz*6,-3,3))*dt;this.field.clip?.(u);
    for(const s of this.solids){const x=u.x-s.x,z=u.z-s.z,q=hypot(x,z),r=s.r+.3;if(q<r&&q>.001){u.x=s.x+x/q*r;u.z=s.z+z/q*r}}
    this.keep(u,x0,z0);
    const look=u.state==='run'&&!(T===h&&d<3)?atan2(vx,vz):face??(u.side?0:PI);
    u.yaw+=clamp(turn(look-u.yaw),-dt*9,dt*9);
    u.gait=u.state==='run'?hypot(vx,vz):0;
    if(u.k.horse&&u.state==='run'&&T===h&&hd<1.9&&u.cd<=.4){u.cd=1.6;this.hurt(9,u.x,u.z,{by:u})}
  }
  // Someone following a road. Never turns to fight, hurries when a blade is near.
  walker(u,dt){
    const g=u.path?.[u.leg||0];
    if(!g||u.wait){if(u.state!=='stand'){u.state='stand';u.t=u.seed}return}
    const gx=g.x+u.ox*(g.spread??.5),gz=g.z,dx=gx-u.x,dz=gz-u.z,d=hypot(dx,dz);
    if(d<1.6||abs(dz)<1.2&&abs(dx)<3){u.leg=(u.leg||0)+1;if(u.leg>=u.path.length){u.arrived=true;u.leave=this.time;this.emit('arrived',{u});u.onArrive?.(u)}return}
    let px=0,pz=0;this.near(u.x,u.z,1,v=>{if(v===u)return;const x=u.x-v.x,z=u.z-v.z,q=x*x+z*z;if(q<1&&q>.0001){const w=(1-sqrt(q))/sqrt(q);px+=x*w;pz+=z*w}});
    const sp=u.k.speed*u.pace;if(u.state!=='run'){u.state='run';u.t=u.seed}
    const vx=dx/d*sp+clamp(px*5,-2,2),vz=dz/d*sp+clamp(pz*5,-2,2),x0=u.x,z0=u.z;u.x=clamp(u.x+vx*dt,-this.reach.w-2,this.reach.w+2);u.z+=vz*dt;
    for(const s of this.solids){const x=u.x-s.x,z=u.z-s.z,q=hypot(x,z),r=s.r+.3;if(q<r&&q>.001){u.x=s.x+x/q*r;u.z=s.z+z/q*r}}
    this.keep(u,x0,z0);if(this.walls&&hypot(u.x-x0,u.z-z0)<sp*dt*.3)u.x+=(u.seed>5?1:-1)*sp*dt*.6;
    u.yaw+=clamp(turn(atan2(vx,vz)-u.yaw),-dt*8,dt*8);u.gait=sp;
  }
  attack(u,face){u.state='attack';u.t=0;u.landed=false;u.yaw=face;if(u.target===this.hero&&u.captain)this.emit('tell',{id:u.id,x:u.x,z:u.z})}
  loose(u,T){
    const d=hypot(T.x-u.x,T.z-u.z),t=.35+d/26,miss=T===this.hero?.55:.9;
    this.arrows.push({x:u.x,z:u.z,y:1.5,x0:u.x,z0:u.z,x1:T.x+this.r(-miss,miss),z1:T.z+this.r(-miss,miss),t:0,dur:t,side:u.side,dmg:u.k.dmg,T,high:d*.13});
    if(abs(u.x-this.hero.x)+abs(u.z-this.hero.z)<22)this.emit('arrow',{x:u.x,z:u.z});
  }
  stepArrows(dt){
    for(const a of this.arrows){
      a.t+=dt;const f=a.t/a.dur;
      if(f>=1){
        a.done=true;const h=this.hero;
        if(a.side===YAN&&hypot(h.x-a.x1,h.z-a.z1)<.75&&h.y<1.4)this.hurt(a.dmg,a.x0,a.z0);
        else if(a.T&&a.T!==h&&a.T.alive&&hypot(a.T.x-a.x1,a.T.z-a.z1)<.9){a.T.named?this.wound(a.T,2,{push:0},a):this.harm(a.T,12,0,0,0,a)}
      }
    }
    if(this.arrows.some(a=>a.done))this.arrows=this.arrows.filter(a=>!a.done);
  }
  stepStrikes(){
    const now=this.time,due=this.strikes.filter(s=>s.at<=now);
    if(due.length){this.strikes=this.strikes.filter(s=>s.at>now);for(const s of due)s.run()}
  }
  later(seconds,run){this.strikes.push({at:this.time+seconds,run})}
  stepDrops(dt){
    const h=this.hero;
    for(const d of this.drops){
      d.t+=dt;
      if(d.t>.4&&hypot(d.x-h.x,d.z-h.z)<(h.mounted?2.2:1.6)&&h.hp>0){d.done=true;const heal=(d.kind==='feast'?70:35)*LIFE;h.hp=min(h.max,h.hp+heal);this.emit('heal',{heal,x:h.x,z:h.z})}
      if(d.t>40)d.done=true;
    }
    this.drops=this.drops.filter(d=>!d.done);
  }

  // ---- camps ----------------------------------------------------------
  stepBases(dt){
    const h=this.hero;
    for(const b of this.bases){
      b.flag=approach(b.flag,b.owner?1:0,dt*.7);b.pulse=max(0,b.pulse-dt);
      if(b.owner===TANG||!b.open)continue;
      const d=hypot(h.x-b.x,h.z-b.z);
      if(d<b.r+6){
        if(!b.seen){b.seen=true;this.emit('camp',{base:b})}
        // Men keep coming out of the tents until the tally is spent.
        const alive=this.units.reduce((n,u)=>n+(u.alive&&u.base===b&&!u.captain?1:0),0);
        if(alive<min(b.garrison,b.left)&&this.rand()<dt*9){
          const a=this.r(-1.2,1.2)+PI;this.spawn(YAN,this.pick(['spear','spear','guard','blade','archer']),b.x+sin(a)*b.r*.9,b.z+cos(a)*b.r*.9,{base:b,chase:true});
        }
        if(b.left<=0&&!b.captain){
          b.captain=this.spawn(YAN,'blade',b.x,b.z-3,{base:b,captain:true,hp:b.boss||330,max:b.boss||330,size:1.22,chase:true,cd:.8});
          this.emit('captain',{base:b,unit:b.captain});
        }
      }
    }
  }
  capture(b,side,by){
    if(!b||b.owner===side)return;
    b.owner=side;b.captain=null;b.pulse=3;this.stats.bases++;this.morale=min(100,this.morale+7);
    for(const u of this.units)if(u.alive&&u.base===b&&u.side!==side){u.base=null;this.harm(u,999,(u.x-b.x)*.8,(u.z-b.z)*.8,6,by)}
    this.squad(side,12,b.x,b.z,{lane:b.lane??1,mix:['spear','guard','blade'],spread:b.r*.8});
    const h=this.hero;h.hp=min(h.max,h.hp+60*LIFE);
    this.crawl(.3,.7);this.emit('captured',{base:b});this.script?.captured?.(b);
  }

  // ---- named men ------------------------------------------------------
  wound(o,dmg,m,by){
    if(!o.alive||o.gone||o.ward||o.duo)return;
    const hero=by?.hero,open=o.state==='broken';
    // Some generals are not to be beaten down but caught, followed or told apart.
    if(o.tap){if(hero&&this.time>(o.tapAt||0)){o.tapAt=this.time+(o.tapGap||.45);o.flash=1;o.lastHit=this.time;o.tap(o,by)}return}
    if(o.entering)return;
    dmg*=(open?1.6:1)*(hero&&by.state==='special'?musou[by.art.special.kind].bite*1.4:1);
    // Friends wear him down, but the last of it belongs to the player.
    if(!hero&&o.side===YAN&&o.hp-dmg<o.max*.35)return;
    if(!hero&&by&&by.side!=null)dmg*=this.power(by.side)/this.guard(o.side);
    o.hp-=dmg;o.flash=1;o.lastHit=this.time;
    if(hero){
      o.engaged=true;
      if(!open){
        o.poise-=m.heavy?13+(by.school?.crush||0):4.5;
        if(o.poise<=0){o.poise=0;this.set(o,'broken');o.move=null;this.emit('broken',{o,x:o.x,z:o.z});this.crawl(.3,.35)}
        else if(m.heavy&&o.state!=='attack'&&o.state!=='tell'){this.set(o,'hit')}
        else if(o.state==='idle'||o.state==='run')this.set(o,'hit');
      }else{o.t=min(o.t,o.t);o.flinch=this.time}
      const dx=o.x-by.x,dz=o.z-by.z,d=max(.4,hypot(dx,dz)),k=(open?2.6:1.2)*(m.heavy?1.6:1);
      o.vx=dx/d*k*2;o.vz=dz/d*k*2;
    }
    if(o.onPhase&&o.threshold>0&&o.hp<=o.max*o.threshold){
      o.hp=o.max*o.threshold;o.poise=100;o.ward=true;o.move=null;o.cd=.85;o.big=this.time+1.1;
      this.set(o,'idle');this.later(.8,()=>{o.ward=false});o.onPhase(o);return;
    }
    if(o.onRise&&!o.risen&&o.hp>0&&o.hp<o.max*.5){
      const h=this.hero;o.risen=true;o.hp=o.max*.5;o.poise=100;o.power*=1.15;o.ward=true;this.later(1.1,()=>{o.ward=false});this.set(o,'idle');o.move=null;o.cd=1.2;o.big=this.time+2;
      this.emit('rise',{o,x:o.x,z:o.z});this.crawl(.25,.8);
      if(hypot(h.x-o.x,h.z-o.z)<9&&h.state!=='special'&&h.y<1){const a=atan2(h.x-o.x,h.z-o.z);this.slide(h,sin(a)*4,cos(a)*4);h.invuln=max(h.invuln,1)}
      o.onRise(o);return;
    }
    if(o.onPhase&&o.retreat&&o.hp<=0)o.hp=1;
    if(o.hp<=0){
      if(o.immortal){o.hp=1;return}
      // The one general who must stand: if he goes down, the battle is lost.
      if(o.side===TANG&&o.chief){o.hp=0;o.alive=false;this.set(o,'fallen');o.engaged=false;this.chiefDown=o;this.emit('allyDown',{o,chief:true});return}
      // Any other general is carried off the field, and the army's heart sinks with him.
      if(o.side===TANG&&o.general&&!o.routed){o.hp=1;o.routed=true;o.fled=true;o.engaged=false;o.ward=true;this.set(o,'flee');this.morale=max(0,this.morale-15);this.emit('allyRout',{o});this.script?.routed?.(o);return}
      if(o.side===TANG&&!o.canFall){o.hp=o.max*.3;return}
      o.hp=0;o.alive=false;this.set(o,'fallen');o.engaged=false;
      if(o.side===YAN){
        const h=this.hero,lesser=o.minor;this.stats.officers++;h.power+=lesser?.012:.08;this.morale=min(100,this.morale+9);
        this.freeze=.12;if(lesser){this.crawl(.25,.55);h.gauge=min(100,h.gauge+35)}else this.crawl(.16,1.5);h.invuln=max(h.invuln,1.5);
        this.emit('officerDown',{o,by,x:o.x,z:o.z});
        this.drops.push({x:o.x+1,z:o.z+1,kind:'feast',t:0});
        // Their men lose heart.
        for(const u of this.units)if(u.alive&&u.side===YAN&&!u.base&&hypot(u.x-o.x,u.z-o.z)<24&&this.rand()<.7){u.leave=this.time+this.r(.6);u.hunting=u.claimed=false;u.fade=1.6}
      }else this.emit('allyDown',{o});
      this.script?.fallen?.(o);o.onFall?.(o);
    }else if(o.retreat&&o.hp<o.max*o.retreat&&!o.fled){
      o.fled=true;o.engaged=false;o.ward=true;this.set(o,'flee');this.morale=min(100,this.morale+7);this.emit('retreat',{o});this.script?.retreated?.(o);
    }
  }
  stepOfficer(o,dt){
    o.t+=dt;
    // A general with the player beside him gets his breath back.
    if(o.general&&o.alive&&!o.routed&&o.hp<o.max&&hypot(this.hero.x-o.x,this.hero.z-o.z)<12)o.hp=min(o.max,o.hp+o.max*.02*dt);if(o.duo){if(this.hero.state==='special'&&!this.over){o.flash=0;return}o.duo=false;this.set(o,'idle')}
    o.flash=max(0,o.flash-dt*6);o.gait=0;
    const f=Math.exp(-dt*7);o.vx*=f;o.vz*=f;this.slide(o,o.vx*dt,o.vz*dt);
    if(o.state==='fallen'){if(o.t>3.2)o.gone=true;return}
    if(o.state==='flee'){const s=o.escape||(o.side?-1:1);o.yaw=s>0?0:PI;o.z+=s*9*dt;o.gait=9;o.mounted=true;if(o.z>this.field.s+14||o.z<this.field.n-14||o.t>7)o.gone=true;return}
    // Thrown across her saddle.
    if(o.held){const h=this.hero;o.x=h.x+sin(h.yaw)*.62;o.z=h.z+cos(h.yaw)*.62;o.y=h.y+(h.mounted?1.42:.95);o.yaw=h.yaw+PI/2;o.flash=0;o.mounted=false;return}
    if(o.still)return;
    if(o.route){
      const R=o.route,h=this.hero,g=R.path[R.i%R.path.length],dx=g.x-o.x,dz=g.z-o.z,d=hypot(dx,dz)||1,q=hypot(h.x-o.x,h.z-o.z);
      if(d<5)R.i++;
      const sp=(R.speed||10.6)*(q<7?1.04:q>46?.5:q>26?.78:1)*(this.time<(R.daze||0)?.45:1);R.v=approach(R.v||0,sp,dt*9);
      o.yaw+=clamp(turn(atan2(dx,dz)-o.yaw),-dt*3,dt*3);this.slide(o,sin(o.yaw)*R.v*dt,cos(o.yaw)*R.v*dt);o.gait=R.v;o.mounted=true;o.engaged=q<22;if(o.state!=='run')this.set(o,'run');return;
    }
    if(o.state==='broken'){if(o.t>2.6){o.poise=100;this.set(o,'idle');o.cd=.5}return}
    if(o.state==='hit'){if(o.t>.32)this.set(o,'idle');return}
    if(o.cage){o.state='idle';return}
    const h=this.hero;
    if(o.side===YAN)o.poise=min(100,o.poise+dt*(this.time-(o.lastHit||0)>2.5?22:3));
    else if(o.hp<o.max&&!o.canFall)o.hp=min(o.max,o.hp+dt*4);
    // Who is he fighting?
    o.think-=dt;
    if(o.think<=0){
      o.think=.3;
      const hd=hypot(h.x-o.x,h.z-o.z);
      if(o.side===YAN&&h.state!=='dead'&&(o.hunt||hd<14)&&(!o.prey||hd<9)){o.target=h;o.engaged=hd<16}
      else{o.engaged=false;o.target=o.prey?.alive?o.prey:this.peace||this.hush&&o.side===TANG?null:this.foeOf(o,o.far?15:9);if(o.follow&&o.target&&hypot(h.x-o.x,h.z-o.z)>17)o.target=null}
    }
    const T=o.target&&(o.target===h?h.state!=='dead':o.target.alive)?o.target:null;
    if(o.state==='tell'){
      if(T)o.yaw+=clamp(turn(atan2(T.x-o.x,T.z-o.z)-o.yaw),-dt*6,dt*6);
      if(o.t>=o.move.tell*(this.hard?.85:1)){this.set(o,'attack');o.struck=0;this.emit('officerSwing',{o})}
      return;
    }
    if(o.state==='attack'){
      const m=o.move;
      if(m.dash&&o.t<m.hit)this.slide(o,sin(o.yaw)*m.dash*dt,cos(o.yaw)*m.dash*dt);
      else if(m.leap&&T&&o.t<m.hit){const d=hypot(T.x-o.x,T.z-o.z),v=min(9,max(0,d-1.6)/max(.1,m.hit-o.t));this.slide(o,sin(o.yaw)*v*dt,cos(o.yaw)*v*dt)}
      else if(o.t<m.hit)this.slide(o,sin(o.yaw)*2.4*dt,cos(o.yaw)*2.4*dt);
      const due=o.struck===0?m.hit:o.struck===1&&m.again?m.again:Infinity;
      if(o.t>=due){o.struck++;this.officerBlow(o,m)}
      if(o.t>=m.dur){
        const n=m.next&&this.rand()<.65&&o.style.moves.find(x=>x.clip===m.next);
        if(n){o.move={...n,tell:.12};this.set(o,'tell')}
        else{this.set(o,'idle');o.cd=this.r(.7,1.5)*(this.hard?.7:1)*(o.side===TANG?1.5:1)}
      }
      return;
    }
    o.cd-=dt;
    let gx,gz,stop=1;
    if(T){
      const dx=T.x-o.x,dz=T.z-o.z,d=hypot(dx,dz)||.01,yaw=atan2(dx,dz);
      o.yaw+=clamp(turn(yaw-o.yaw),-dt*7,dt*7);
      if(o.cd<=0&&d<(T===h?4.6:o.far?13:3)){
        const list=o.style.moves.filter(m=>d<m.reach+(m.dash||m.leap?3.5:.2)&&(m.dash||m.leap||d>.2)&&m!==o.lastMove&&!m.hard),big=this.time>(o.big||=this.time+this.r(2,4))&&o.style.moves.filter(m=>m.hard&&d<m.reach+(m.leap?3.5:.2));
        const m=big?.length?this.pick(big):list.length?this.pick(list):null;
        if(m){if(m.hard)o.big=this.time+(o.bigGap||this.r(6,9))*(this.hard?.7:1);o.move=m;o.lastMove=m;this.set(o,'tell');if(T===h)this.emit('tell',{id:o.id,x:o.x,z:o.z,tell:m.tell,hard:m.hard,reach:m.reach,o});return}
      }
      if(o.cd>.25&&d<4.6&&T===h){
        const a=yaw+PI+o.orbit*.5;gx=T.x+sin(a)*3.6;gz=T.z+cos(a)*3.6;stop=.5;if(this.rand()<dt*.4)o.orbit*=-1;
      }else{gx=T.x;gz=T.z;stop=o.far?10:2.3}
    }else if(o.follow){
      const c=cos(h.yaw),s=sin(h.yaw);gx=h.x+c*o.follow.x+s*o.follow.z;gz=h.z-s*o.follow.x+c*o.follow.z;stop=2.2;
      // Never left behind: if the press is too thick she finds another way round.
      if(hypot(gx-o.x,gz-o.z)>46){o.x=h.x+(o.follow.x>0?1:-1)*9;o.z=clamp(h.z+16,this.field.n,this.field.s)}
    }else if(o.home){gx=o.home.x;gz=o.home.z;stop=1.5}
    else return void(o.state!=='idle'&&this.set(o,'idle'));
    const dx=gx-o.x,dz=gz-o.z,d=hypot(dx,dz);
    if(d>stop){
      const sp=d>14?9.5:T===h&&d<3?2.6:5.6;o.mounted=d>14&&!o.foot;o.gait=sp;
      this.slide(o,dx/d*sp*dt,dz/d*sp*dt);
      if(!T||d>4)o.yaw+=clamp(turn(atan2(dx,dz)-o.yaw),-dt*8,dt*8);
      if(o.state!=='run')this.set(o,'run');
    }else{o.mounted=false;if(o.state!=='idle')this.set(o,'idle')}
  }
  officerBlow(o,m){
    if(m.quake)this.emit('quake',{x:o.x,z:o.z,r:m.quake,foe:o.side===YAN});
    this.emit('officerHit',{o,m});
    if(m.volley)this.emit('volley',{x:o.x,z:o.z,yaw:o.yaw,n:m.volley,reach:m.reach,arc:m.arc,mate:true});
    const reach=v=>{const dx=v.x-o.x,dz=v.z-o.z,d=hypot(dx,dz);return d<m.reach+.2&&(m.arc>6||d<.9||abs(turn(atan2(dx,dz)-o.yaw))<m.arc/2)};
    const h=this.hero;
    if(o.side===YAN&&h.y<1.6&&reach(h))this.hurt(m.dmg*o.power*(m.hard?1.25:.62),o.x,o.z,{hard:!!m.hard,by:o});
    let n=0;
    for(const u of this.units)if(u.alive&&u.side!==o.side&&n<4&&reach(u)){n++;const dx=u.x-o.x,dz=u.z-o.z,d=max(.5,hypot(dx,dz));this.harm(u,30,dx/d*6,dz/d*6,m.hard?6:3,o)}
    for(const p of this.officers)if(p.alive&&!p.gone&&p.side!==o.side&&reach(p))this.wound(p,m.dmg*(p.side===TANG?.55:.7),{push:1},o);
  }
}
