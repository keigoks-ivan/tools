// Crowd combat on top of the shared arena. Soldiers press in shoulder to
// shoulder, fly when they are struck, and officers lose their stance bar
// until they can be finished with an assault that clears the ground.
const {PI,cos,sin,atan2,hypot,min,max,sqrt,floor}=Math;
const G=22;
export const poiseOf=e=>e.role==='boss'?10:3;
const officer=e=>e.role==='elite'||e.role==='boss';
const free=e=>e.hp>0&&!e.fixed&&!e.intangible&&!e.prop&&e.ai!=='external';

// Neighbouring cells only, so a hundred soldiers stay cheap.
export function separate(enemies){
  const cells=new Map();
  for(const e of enemies){
    if(e.action==='dead'||e.prop||e.lift>.6)continue;
    const key=floor(e.x/130)+floor(e.y/130)*256;
    for(const off of [-257,-256,-255,-1,0,1,255,256,257]){
      const near=cells.get(key+off);
      if(!near)continue;
      for(const o of near){
        const x=e.x-o.x,y=e.y-o.y,square=x*x+y*y;
        const gap=e.role==='boss'||o.role==='boss'?124:officer(e)||officer(o)?91:70;
        if(square>=gap*gap||e.fixed&&o.fixed)continue;
        const d=sqrt(square),push=(gap-d)*.94,dx=d?x/d:1,dy=d?y/d:0;
        const a=e.fixed?0:o.fixed?1:.5,b=o.fixed?0:1-a;
        e.x+=dx*push*a;e.y+=dy*push*a;o.x-=dx*push*b;o.y-=dy*push*b;
      }
    }
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(e);
  }
}

// Waiting soldiers close into rings around the hero instead of holding back.
// The arena still decides who may strike, so a thicker crowd is not a deadlier one.
export function surround(b,waiting,dt){
  const h=b.hero;
  waiting.sort((l,r)=>l.d-r.d);
  waiting.forEach(({e,x,y,d},i)=>{
    if(e.engaged||e.action!=='chase')return;
    const ring=i<9?1:i<23?2:3,r=(1.3+ring*.98)*60+(e.id%5)*5;
    const now=atan2(y-h.y,x-h.x),goal=e.id*2.4;
    const turn=atan2(sin(goal-now),cos(goal-now));
    let a=now+max(-.5,min(.5,turn));
    // Nobody lingers between the camera and the hero. They drift to either side.
    if(b.eye!==undefined){
      const off=atan2(sin(a-b.eye),cos(a-b.eye)),lane=ring>1?.62:.95;
      if(Math.abs(off)<lane)a=b.eye+(off<0||!off&&e.id%2?-1:1)*(lane+.04);
    }
    const tx=h.x+r*cos(a)-x,ty=h.y+r*sin(a)-y,gap=hypot(tx,ty);
    const go=min(gap,(e.speed||78)*(d>r+40?1.12:.55)*dt);
    e.x=x;e.y=y;
    if(gap>14){e.x+=tx/gap*go;e.y+=ty/gap*go}
    e.facing=atan2(h.y-e.y,h.x-e.x);
  });
}

// Metres per second, outward and up.
const throwOf={attack:[2.4,2.3],heavy:[6.6,6.4],special:[4.2,5.2],finish:[11,8.2],assault:[12.5,8.8]};
export function toss(b,e,kind,from){
  if(e.prop||e.fixed||e.ai==='external'&&e.hp>0)return;
  const dead=!e.hp,big=officer(e);
  let [out,up]=throwOf[kind];
  if(!dead){
    if(e.role==='boss'){up=0;out*=.17}
    else if(big){up*=.45;out*=.45}
    else if(kind==='attack'){up=0;out=1.5}
  }else if(big){out*=.75;up*=.85}
  const v=.78+b._rand()*.5,spread=(b._rand()-.5)*.7;
  const ox=from?640+from.x*60:b.hero.x,oy=from?500+from.z*60:b.hero.y;
  const a=atan2(e.y-oy,e.x-ox)+spread;
  const body={vx:cos(a)*out*v,vz:sin(a)*out*v,vy:up*v};
  if(dead){b._emit('toss',{enemyId:e.id,x:e.x,y:e.y,ground:e.ground||0,lift:e.lift||0,dead,role:e.role,facing:e.facing,...body});return}
  e.shove={vx:body.vx,vz:body.vz};
  if(!body.vy)return;
  e.lift=max(.01,e.lift||0);e.rise=max(e.rise||0,body.vy);
  e.hitStun=max(e.hitStun||0,2*e.rise/G+.75);
}

export function flight(b,dt){
  for(const e of b.enemies){
    const s=e.shove;
    if(s){
      e.x+=s.vx*60*dt;e.y+=s.vz*60*dt;
      const drag=Math.exp(-dt*(e.lift>0?1.2:8));
      s.vx*=drag;s.vz*=drag;
      if(hypot(s.vx,s.vz)<.25)e.shove=null;
    }
    if(e.rise===undefined)continue;
    e.rise-=G*dt;e.lift+=e.rise*dt;
    if(e.lift<=0){e.lift=0;e.rise=undefined}
  }
}

// An officer's stance. Light cuts chip it, charged blows and answered counters crack it.
const chip={attack:.22,heavy:1,special:.45,finish:2.2};
export function strain(b,e,amount){
  if(!officer(e)||!free(e)||e.broken>b.time||e.hpFloor&&e.hp<=e.hpFloor)return;
  e.poise=(e.poise??poiseOf(e))-amount;
  if(e.poise>0)return;
  const seconds=e.role==='boss'?3.4:3;
  e.broken=b.time+seconds;e.poise=0;
  b.stagger(e,seconds);
  if(b.riposte?.owner===e)b.riposte=null;
  b._emit('guardBreak',{x:e.x,y:e.y,enemyId:e.id,duration:seconds,source:'heavy'});
  b._emit('broken',{x:e.x,y:e.y,enemyId:e.id,role:e.role});
}
export const chipOf=(source,finish)=>chip[finish?'finish':source]||0;

export function recoverStance(b){
  for(const e of b.enemies)if(e.broken&&e.broken<=b.time){e.broken=0;e.poise=poiseOf(e)}
}

export function exposed(b){
  const h=b.hero;
  let best=null,reach=6.5*60;
  for(const e of b.enemies){
    if(!(e.broken>b.time)||e.intangible||!e.hp)continue;
    const d=hypot(e.x-h.x,e.y-h.y);
    if(d<reach&&b.clear(h,e)){reach=d;best=e}
  }
  return best;
}

// A leap into the exposed officer, using the hero's strongest charged take.
export function assault(b,e){
  const h=b.hero,base=b.heroProfile.charges.at(-1);
  const land=min(base.hits.at(-1),base.duration*.6,.62);
  const d=hypot(e.x-h.x,e.y-h.y);
  h.facing=atan2(e.y-h.y,e.x-h.x);
  h.action='heavy';h.actionTime=0;
  h.invulnerable=max(h.invulnerable,base.duration+.35);
  b.inputBuffer=null;b.comboUntil=-Infinity;
  b.attack={...base,kind:'heavy',name:'突擊',projectile:undefined,hits:[land],hitIndex:0,cancel:Infinity,
    radius:6.4*60,arc:PI*2,damage:24,finisher:24,dash:max(0,d-92)/land,serial:++b.attackSerial,
    branch:true,musou:true,charge:h.combo+1||2,counter:false,assault:e};
  e.broken=b.time+2;b.stagger(e,2);
  b._emit('slash',{x:h.x,y:h.y,facing:h.facing,kind:'heavy',combo:h.combo,branch:true,charge:2,name:'突擊'});
}

// A whole rank falling at once makes the men behind it flinch.
export function daunt(b){
  const now=b.time;
  b.falls=b.falls.filter(t=>now-t<.45);
  if(b.falls.length<6||now<b.nextDaunt)return;
  b.nextDaunt=now+3;
  for(const e of b.enemies){
    if(officer(e)||!free(e)||e.action!=='chase')continue;
    if(hypot(e.x-b.hero.x,e.y-b.hero.y)<420)b.stagger(e,.6+b._rand()*.4);
  }
}
