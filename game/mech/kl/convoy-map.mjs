// 車隊突圍的街道圖：路口＝160 公尺一格的整數座標 (i,j)，街道＝相鄰兩個路口。純計算，不碰畫面。
export const BLOCK=160,EDGE=3;
const DIRS=[[1,0],[0,1],[-1,0],[0,-1]];
export const key=(a)=>a[0]+','+a[1];
export const same=(a,b)=>!!a&&!!b&&a[0]===b[0]&&a[1]===b[1];
export const linkKey=(a,b)=>[key(a),key(b)].sort().join('|');

// 湖面、公園和海邊沒有路（跟 district.mjs 鋪路的條件一致）
function paved(id,i,j,east){
  if(id==='penang'&&(i>2||east&&i===2))return false;
  const lake=id==='titiwangsa'&&i>=-1&&i<2&&j>=-1&&j<2,park=id==='klcc'&&i>=0&&i<2&&j>=0&&j<2;
  if(lake)return east?j===-1:i===-1;
  if(park)return east?j===0:i===0;
  return true;
}
export function streetMap(id,shut=new Set()){
  const near=(n)=>DIRS.map(([di,dj])=>[n[0]+di,n[1]+dj]).filter(m=>{
    if(Math.abs(m[0])>EDGE||Math.abs(m[1])>EDGE)return false;
    const i=Math.min(n[0],m[0]),j=Math.min(n[1],m[1]);
    return paved(id,i,j,n[0]!==m[0])&&!shut.has(linkKey(n,m));
  });
  // 每個路口到終點還有幾條街
  function reach(goal,used=null){
    const far=new Map([[key(goal),0]]),list=[goal];
    for(let k=0;k<list.length;k++){const n=list[k],d=far.get(key(n))+1;for(const m of near(n))if(!far.has(key(m))&&!(used&&used.has(linkKey(n,m)))){far.set(key(m),d);list.push(m);}}
    return far;
  }
  return {near,reach};
}

// 下一個路口可以走的路：不回頭、不重走；繞路要還有餘裕。每條附上到終點的街數
export function choices(map,from,at,goal,used,slack){
  if(same(at,goal))return [];
  const next=map.near(at).filter(n=>!same(n,from)&&!used.has(linkKey(at,n)));
  // 走過去之後還有沒走過的街通到終點，才算一條路，所以不會繞圈
  let list=next.map(n=>({n,d:map.reach(goal,new Set([...used,linkKey(at,n)])).get(key(n))})).filter(o=>o.d!==undefined);
  // 沒有這種路（只剩原路）才准重走
  if(!list.length)list=map.near(at).filter(n=>!same(n,from)).map(n=>({n,d:map.reach(goal,new Set([linkKey(at,n)])).get(key(n))??99}));
  list.sort((a,b)=>a.d-b.d);
  const best=list[0]?.d??0;
  return list.filter(o=>o.d-best<=slack);
}
// 每條路放什麼：至少兩條時一定不一樣；繞路的才有安全和載人
export function deal(opts,{people=1,deck=['block','air','chase'],random=Math.random}={}){
  if(!opts.length)return opts;
  const bag=deck.slice(),draw=()=>bag.length?bag.splice(Math.floor(random()*bag.length),1)[0]:deck[Math.floor(random()*deck.length)];
  const best=opts[0].d;
  if(opts.length===1){opts[0].kind=people>0&&random()<.35?'people':random()<.2?'clear':draw();return opts;}
  const kind=people>0&&random()<.72?Math.floor(random()*opts.length):-1;
  let calm=false;
  opts.forEach((o,i)=>{
    if(i===kind)o.kind='people';
    else if(!calm&&o.d>best&&random()<.7){o.kind='clear';calm=true;}
    else o.kind=draw();
  });
  return opts;
}

// 行車線：靠左行駛，路口用曲線接起來，每公尺一個點。lane＝離路中央幾公尺
export class Trail {
  constructor(lane=6){this.lane=lane;this.pts=[];}
  get length(){return this.pts.length-1;}
  push(x,z){
    const last=this.pts.at(-1);
    if(!last){this.pts.push({x,z,dx:0,dz:0});return;}
    const dx=x-last.x,dz=z-last.z,n=Math.hypot(dx,dz);
    for(let k=1;k<=n;k++)this.pts.push({x:last.x+dx*k/n,z:last.z+dz*k/n,dx:dx/n,dz:dz/n});
    if(this.pts.length>1&&!this.pts[0].dx&&!this.pts[0].dz){this.pts[0].dx=dx/n;this.pts[0].dz=dz/n;}
  }
  start(from,at){const [d,x,z]=line(from,at,this.lane);this.push(x-d[0]*0,z-d[1]*0);this.to(from,at,14);}
  // 沿 from→at 開到離路口 back 公尺
  to(from,at,back){const [d,,,ex,ez]=line(from,at,this.lane);this.push(ex-d[0]*back,ez-d[1]*back);}
  turn(from,at,next){
    const a=line(from,at,this.lane),b=line(at,next,this.lane),p0=this.pts.at(-1),r=14;
    const x1=b[1]+b[0][0]*r,z1=b[2]+b[0][1]*r,straight=a[0][0]===b[0][0]&&a[0][1]===b[0][1];
    if(!straight){
      const cx=at[0]*BLOCK+a[0][1]*this.lane+b[0][1]*this.lane,cz=at[1]*BLOCK-a[0][0]*this.lane-b[0][0]*this.lane;
      for(let k=1;k<16;k++){const t=k/16,u=1-t;this.push(u*u*p0.x+2*u*t*cx+t*t*x1,u*u*p0.z+2*u*t*cz+t*t*z1);}
    }
    this.push(x1,z1);this.to(at,next,14);
  }
  at(s,out={}){
    const i=Math.max(0,Math.min(this.pts.length-1,s)),k=Math.floor(i),a=this.pts[k],b=this.pts[Math.min(this.pts.length-1,k+1)],t=i-k;
    out.x=a.x+(b.x-a.x)*t;out.z=a.z+(b.z-a.z)*t;out.dx=a.dx+(b.dx-a.dx)*t;out.dz=a.dz+(b.dz-a.dz)*t;
    // 起點之前：往後直線延伸
    if(s<0){out.x+=a.dx*s;out.z+=a.dz*s;}
    const n=Math.hypot(out.dx,out.dz)||1;out.dx/=n;out.dz/=n;return out;
  }
}
// 一條街靠左車道的方向、起點與終點
function line(a,b,lane){
  const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.abs(dx)+Math.abs(dz)||1,d=[dx/n,dz/n],ox=d[1]*lane,oz=-d[0]*lane;
  return [d,a[0]*BLOCK+ox,a[1]*BLOCK+oz,b[0]*BLOCK+ox,b[1]*BLOCK+oz];
}
