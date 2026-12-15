import { cities, roads, visit } from './journey.js';

const {sin,cos,hypot,abs,min,max,floor}=Math;
const clamp=t=>max(0,min(1,t));
export const blend=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const dist=(p,q)=>hypot(p.x-q.x,p.z-q.z);
export const bounds=[-185,225,-97,108];
export const towns=Object.entries(cities).map(([id,[name,x,y]])=>({id,name,x:(x-400)*.5,z:(y-244)*.5,type:'town'}));
// The gate is the point of interaction. Raise the city behind it, clear of the roads.
const directions={changan:0,luoyang:1.7,taiyuan:0,xiangyang:6,chengdu:6,liangzhou:0,dunhuang:0,guangling:6};
export const forts=towns.map(t=>{
  const yaw=-directions[t.id]*Math.PI/6;
  return {...t,x:t.x-10*sin(yaw),z:t.z-(t.id==='changan'?13:10)*cos(yaw),yaw};
});
export const gate=id=>towns.find(c=>c.id===id);
export const shrines=[
  {x:-41,z:-6,name:'秦嶺山寺',story:'山僧收留的驛馬，鞍下繫著半封未寄的家書。'},
  {x:109,z:11,name:'白雲精舍',story:'漕夫托僧人抄錄了船上的名字。三百個人，同一天生。'},
  {x:-115,z:-69,name:'沙磧石窟',story:'壁上商隊走向東方，腳下的影子卻一律向西。'}
].map((s,i)=>({...s,i,type:'shrine'}));
export const tracks=roads.map(([a,b],i)=>{
  const start=gate(a),end=gate(b);
  const dx=end.x-start.x,dz=end.z-start.z,d=hypot(dx,dz);
  return {i,start,end,dx,dz,d,ax:dx/d,az:dz/d};
});
export function along(r,t){
  return {x:r.start.x+r.dx*t,z:r.start.z+r.dz*t};
}
export function roadDistance(x,z){
  let nearest=1e6;
  for(const r of tracks){
    const u=x-r.start.x,v=z-r.start.z;
    const t=max(0,min(r.d,u*r.ax+v*r.az));
    nearest=min(nearest,(u-r.ax*t)**2+(v-r.az*t)**2);
  }
  return Math.sqrt(nearest);
}
export const camps=tracks.map((r,i)=>({...along(r,i===1?.65:i===2?.36:i===4?.65:i===10?.72:.53),i,type:'camp',name:roads[i][3]}));
export const garrison={x:-10,z:0,name:'長安軍營',type:'garrison'};
export const sites=[...towns,...shrines,...camps,garrison];

// River channels are cut into the same elevation field used by the walker.
// The road deck stays at the height of both banks.
export function channel(x,z){
  const main=abs(x-24-5*sin(z*.096)-3*sin(z*.242));
  const west=max(x-24,abs(z+20+6*max(0,1-abs(x)/25)+4*sin(x*.111)+2*sin(x*.33)));
  const coast=215-x+5*sin(z*.12)+4*sin(z*.25);
  return min(main-4.8,west-2.9,coast);
}
function hash(x,z){
  let k=Math.imul(x,374761393)+Math.imul(z,668265263);
  k=Math.imul(k^(k>>>13),1274126177);
  return ((k^(k>>>16))>>>0)/4294967296;
}
function noise(x,z){
  const i=floor(x),j=floor(z),u=blend(0,1,x-i),v=blend(0,1,z-j);
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
}
export function relief(x,z){
  const road=roadDistance(x,z),water=channel(x,z);
  let town=1e4;
  for(const c of forts)town=min(town,hypot(x-c.x,z-c.z)-8.4);
  for(const c of towns)town=min(town,hypot(x-c.x,z-c.z)-6);
  for(const s of shrines)town=min(town,max(abs(x-s.x),abs(z-s.z))-3);
  town=min(town,hypot(x-garrison.x,z-garrison.z)-3);
  const clearing=blend(0,6,town)*blend(1.4,13,road);
  const low=noise(x*.041+13,z*.041-8),rough=noise(x*.29,z*.29),b=noise(x*.13,z*.13);
  const fold=noise(x*.16,z*.19);
  const ridge=1-abs(noise(x*.068+fold*.22,z*.081+rough*.16)-.5)*2;
  const spine=1-abs(noise(x*.245+ridge*.4,z*.19)-.5)*2;
  const desert=blend(-49,-134,x)*blend(18,-28,z);
  const size=(2+19*blend(.34,.78,low)+9*blend(7,28,road))*(1-.52*desert);
  const rise=blend(7,21,hypot(x,z-4))*size*(.08+.68*ridge**2+.16*spine+.18*rough+.13*b)*clearing;
  const h=.48+rise*blend(.5,6,water)-1.85*(1-blend(-1.25,.9,water));
  return {h,road,water,town,desert,rough,b};
}
export function walkable(x,z){
  if(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3])return false;
  for(const c of forts){
    const a=x-c.x,b=z-c.z;
    if(abs(a*cos(c.yaw)-b*sin(c.yaw))<5.9&&abs(a*sin(c.yaw)+b*cos(c.yaw))<5.3)return false;
  }
  const g=relief(x,z);
  if(g.road<1.55)return true;
  if(g.water<.44||g.h>3.65)return false;
  return true;
}
export const cordon=68;
export function start(t){
  if(t.pos&&(!t.seal||hypot(t.pos.x,t.pos.z)<=cordon)&&walkable(t.pos.x,t.pos.z))return {...t.pos};
  if(t.seal==='approach')return along(tracks[0],.32);
  const town=gate(t.city);
  return {x:town.x,z:town.z};
}
export function step(p,dx,dz,limit=Infinity){
  const pass=(x,z)=>hypot(x,z)<=limit&&walkable(x,z);
  const n=max(1,Math.ceil(hypot(dx,dz)/.24));
  for(let i=0;i<n;i++){
    const x=p.x+dx/n,z=p.z+dz/n;
    if(pass(x,z)){p.x=x;p.z=z}
    else if(dx&&pass(x,p.z))p.x=x;
    else if(dz&&pass(p.x,z))p.z=z;
  }
}
export function nearby(p){
  return sites.find(s=>dist(s,p)<(s.type==='town'?8:s.type==='camp'?5:4.5));
}
export function discover(t,p){
  const city=towns.find(c=>dist(c,p)<8);
  if(t.seal&&city?.id!=='changan')return;
  if(city&&(t.city!==city.id||t.target===city.id)){
    if(t.seal==='approach')t.seal='capital';
    visit(t,city.id);
    t.pos={...p};
    return city;
  }
}
export function challenge(t,p){
  const site=nearby(p);
  if(t.pending!==null||site?.type!=='camp')return false;
  t.pending=site.i;
  t.field=true;
  t.quest=false;
  t.pos={...p};
  t.pack=(site.i+t.won[site.i])%3;
  return true;
}

// Cost from every gate to the selected destination along the eleven roads.
function distancesTo(goal){
  const cost=new Map(towns.map(c=>[c,c===goal?0:Infinity]));
  for(let pass=1;pass<towns.length;pass++){
    for(const {start:a,end:b,d} of tracks){
      cost.set(a,min(cost.get(a),d+cost.get(b)));
      cost.set(b,min(cost.get(b),d+cost.get(a)));
    }
  }
  return cost;
}
const routeCosts=new Map(towns.map(c=>[c,distancesTo(c)]));
function nextGate(town,cost){
  const r=tracks.find(r=>r.start===town&&cost.get(r.end)+r.d<=cost.get(town)+.001||
    r.end===town&&cost.get(r.start)+r.d<=cost.get(town)+.001);
  return r.start===town?r.end:r.start;
}
export function guide(p,goal,trace=false){
  if(!goal)return null;
  const cost=routeCosts.get(goal);
  let nearest=Infinity,at,road;
  for(const r of tracks){
    const u=clamp(((p.x-r.start.x)*r.ax+(p.z-r.start.z)*r.az)/r.d);
    const gap=dist(p,along(r,u));
    if(gap<nearest){nearest=gap;road=r;at=u}
  }
  const {start:a,end:b,d}=road;
  const forward=cost.get(b)+(1-at)*d<cost.get(a)+at*d;
  const town=forward?b:a;
  let via=town;
  if(town!==goal&&dist(town,p)<1.1){
    via=nextGate(town,cost);
  }else if(nearest>1)via=along(road,clamp(at+(forward?1:-1)*min(nearest,3)/d));
  const result={via,remaining:nearest+abs(at-(forward?1:0))*d+cost.get(town)};
  if(trace){
    const path=[p];
    if(nearest>1&&via!==town&&!via.id)path.push(via);
    for(let node=town;node!==goal;node=nextGate(node,cost))path.push(node);
    path.push(goal);
    result.path=path;
  }
  return result;
}
