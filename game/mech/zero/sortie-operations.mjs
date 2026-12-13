// 蒼焰出擊後的民間救援。存檔只保存解題資料和作業段落，不保存場景或外部座標。
export const jobs = {
  1: { id:'lift', title:'市場屋頂 • 空中吊運', count:3, brief:'市場出口被壓住了！從屋頂吊走救援艙，運到西側收容所。' },
  2: { id:'yard', title:'商店街 • 重物移位', count:3, brief:'升降機旁的救護車全被卡住了。接上門式起重機，讓出東邊的通道。' },
  4: { id:'dock', title:'東牆上空 • 編隊引航', count:3, brief:'救援機失去導航，飛進機腹下的導引圈，保持連線、跟著轉彎，把他們帶進城！' },
  5: { id:'water', title:'東區 • 空中消防', count:3, brief:'那幾棟屋頂下有人。從消防水槽取水。看準落水點再灑，缺水就找身後的救援機！' },
  6: { id:'power', title:'公園 • 緊急供電', count:3, brief:'醫療站的備用電源斷了。轉動接線盤，讓電從左上角送到每個接點。' }
};
const plans=[
  '02H2 34H3 45H2 13H2 42V2 21H2 41H2 14V2 30H2 03V2',
  '02H2 30V3 03V2 21V2 23V2 54V2 33H2 50V2 13V2 15H2 00H3',
  '02H2 31V2 22V2 04V2 41H2 44H2 14V2 42V2 10H2 30H2 11H2 25H3 03H2 24H2 52V2'
];

export function yard(level) {
  return plans[level].split(' ').map(s=>({x:+s[0],z:+s[1],dx:+(s[2]==='H'),dz:+(s[2]==='V'),n:+s[3]}));
}
export function occupier(pieces,x,z) {
  return pieces.findIndex(t=>x>=t.x&&z>=t.z&&x<=t.x+t.dx*(t.n-1)&&z<=t.z+t.dz*(t.n-1));
}
export function slide(pieces,index,step) {
  const t=pieces[index];
  if(!t||Math.abs(step)!==1)return false;
  const r=step===1?t.n:-1;
  const x=t.x+t.dx*r,z=t.z+t.dz*r;
  if(x<0||z<0||x>=6||z>=6||occupier(pieces,x,z)>=0)return false;
  t.x+=t.dx*step;t.z+=t.dz*step;
  return true;
}
// 求最短「挪動幾件貨物」的第一步。僅在玩家要求提示時執行。
export function yardHint(pieces) {
  const key=q=>q.map(t=>t.x+t.z*6).join(',');
  const seen=new Set([key(pieces)]), queue=[{q:pieces}];
  for(const {q,first} of queue){
    for(let i=0;i<q.length;i++)for(const step of [-1,1]){
      const next=q.slice();next[i]={...q[i]};
      for(let n=1;slide(next,i,step);n++){
        const id=key(next);
        if(seen.has(id))continue;
        seen.add(id);
        const move=first||{index:i,step,n};
        if(next[0].x===4)return move;
        const copy=next.slice();copy[i]={...next[i]};
        queue.push({q:copy,first:move});
      }
    }
  }
  return null;
}
export const turn=mask=>((mask<<1)&15)|(mask>>3);
const dx=[0,1,0,-1],dz=[-1,0,1,0];
export function liveCells(mask,n) {
  const live=new Set([0]);
  for(const i of live)for(let k=0;k<4;k++){
    const x=i%n+dx[k],z=Math.floor(i/n)+dz[k],j=z*n+x;
    if(x>=0&&x<n&&z>=0&&z<n&&mask[i]&(1<<k)&&mask[j]&(1<<((k+2)%4)))live.add(j);
  }
  return live;
}
// 先生成一棵連到每個端子的樹，再打亂各接頭的方向。每盤都能還原，接受所有等價解。
export function circuit(level) {
  const n=4+level, solution=Array(n*n).fill(0), order=[0];
  let seed=1976+level*147;
  const pick=m=>{seed=(seed*16807)%2147483647;return Math.floor(seed/2147483647*m);};
  while(order.length<n*n) {
    const i=order[pick(order.length)], k=pick(4);
    const x=i%n+dx[k],z=Math.floor(i/n)+dz[k],j=z*n+x;
    if(x<0||x>=n||z<0||z>=n||j===0||solution[j])continue;
    solution[i]|=1<<k;solution[j]|=1<<((k+2)%4);order.push(j);
  }
  const mask=solution.map((t,i)=>{
    for(let j=i===0?0:pick(4);j>0;j--)t=turn(t);
    return t;
  });
  return {n,solution,mask,order};
}

export function boardFor(id,level) {
  return id==='yard'?{n:6,pieces:yard(level)}:circuit(level);
}

export function boardAction(board,token) {
  if(!Number.isInteger(token))return false;
  if(board.pieces)return slide(board.pieces,Math.abs(token)-1,Math.sign(token));
  if(!token||Math.abs(token)>board.mask.length)return false;
  const i=Math.abs(token)-1,t=board.mask[i];
  if(t===15)return false;
  board.mask[i]=token>0?turn(t):turn(turn(turn(t)));
  return true;
}

export function boardCleared(b) {
  return b.pieces?b.pieces[0].x===4:liveCells(b.mask,b.n).size===b.mask.length;
}

export function readLevel(wave,record) {
  const job=jobs[wave];
  const valid=job&&record?.id===job.id&&Number.isInteger(record.level)&&record.level>=0&&record.level<=job.count;
  const level=valid?record.level:0;
  const data={id:job?.id,level,moves:[]};
  if(valid&&job.id==='water'){
    if(Number.isFinite(record.reserve))data.reserve=Math.min(1,Math.max(0,record.reserve));
    if(record.refilled===true)data.refilled=true;
    if(Number.isInteger(record.extinguished)&&record.extinguished>0&&record.extinguished<=level)
      data.extinguished=record.extinguished;
  }
  if(job&&level<job.count&&(job.id==='yard'||job.id==='power')){
    const board=boardFor(job.id,level);
    if(valid&&Array.isArray(record.moves)){
      for(const m of record.moves.slice(0,1024)) {
        if(!boardAction(board,m))break;
        data.moves.push(m);
        if(boardCleared(board)){data.level++;data.moves=[];break;}
      }
    }
  }
  return data;
}

export function aidLevels(source) {
  const value=k=>Number.isInteger(source?.[k])?Math.min(3,Math.max(0,source[k])):0;
  return {crew:value('crew'),charge:value('charge')};
}

// 懸吊負載保留平移慣性。接近樓緣時絞車自動收短，重新懸停後再逐步放低。
export function stepLoad(load,p,v,dt,floor) {
  const k=Math.min(.05,dt), y=Math.max(p.y-9,Math.min(p.y+6,floor+1.6));
  load.vx+=((p.x-load.x)*7-load.vx*3.7)*k;
  load.vz+=((p.z-load.z)*7-load.vz*3.7)*k;
  load.x+=load.vx*k;load.z+=load.vz*k;
  load.y+=(y-load.y)*(1-Math.exp(-7*k));
  if(Math.hypot(load.x-p.x,load.z-p.z)>9){
    load.vx=v.x;load.vz=v.z;
    const angle=Math.atan2(load.z-p.z,load.x-p.x);
    load.x=p.x+Math.cos(angle)*9;load.z=p.z+Math.sin(angle)*9;
  }
}

export function rendezvous(level,t,out) {
  const u=t*[.184,.211,.258][level]+level*1.2;
  out.x=190+Math.sin(u)*[20,33,43][level];
  out.z=-68+Math.cos(u)*[32,45,42][level];
  out.y=[58,91,69][level]+Math.sin(u*2.1)*[1,5,11][level];
  return out;
}
export function waterImpact(p,v,t,height,out) {
  // 以拋物線預測落點。水會沿機體慣性前進，東風在上升氣流附近逐漸轉向。
  const fall=Math.sqrt(2*Math.max(0,p.y+6-height)/18);
  out.x=p.x+(v.x*.7+3*Math.cos(.27*t))*fall;
  out.z=p.z+(v.z*.7+2*Math.sin(.38*t))*fall;
  out.y=height;
  return out;
}
