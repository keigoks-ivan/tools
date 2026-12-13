import {station,text,rect,line,button,hit,centers,disc,shade,badge,chevron,mint,sun,cyan,red,pale,ink,clamp} from './relief-kit.mjs';

// 以兩側護欄為地圖邊界，放置貨棧後仍可迴轉。移動只沿通道，禁止推整排或穿牆。
const yards=[
  {p:28,c:[33,44],bays:[23,45],walls:[22,25]},
  {p:46,c:[32,37,43],bays:[25,42,48],walls:[24,34]},
  {p:47,c:[25,27,37],bays:[12,21,22],walls:[13,35,41,42,44]},
];
const routes=['LLDLDLLULLDRRR','LLLUULLDDRRUULDRDRRRRURULL','LUULLLLRRRRURRDLLLLLDLURRRRDDRURULLLLL'];
const dir=[1,10,-1,-10];
const inside=(n,i)=>i>10&&i<49&&i%10>0&&i%10<9&&!yards[n].walls.includes(i);
function forklift(h,d){
  const f=h.f,k=dir.indexOf(d),at=f.p+d,i=f.c.indexOf(at);
  if(h.ready||k<0)return;
  if(!inside(h.n,at)||i>=0&&(!inside(h.n,at+d)||f.c.includes(at+d)))return h.fail('前方沒有空位，試著從側面推。');
  h.before();f.p=at;f.face=k;if(f.trail.length<45)f.trail+='RDLU'[k];
  if(i>=0)f.c[i]+=d;
  h.commit(i>=0&&yards[h.n].bays.includes(at+d)?'ok':'tap');
}
function walk(h,dest){
  if(!inside(h.n,dest))return;
  const {p,c}=h.f;
  if(dir.includes(dest-p))return forklift(h,dest-p);
  if(c.includes(dest))return h.note('先點貨盤旁的空地，再點相鄰的貨盤。');
  const q=[p],seen=new Set(q);
  for(const v of q)for(const d of dir){
    const w=v+d;
    if(inside(h.n,w)&&!seen.has(w)&&!c.includes(w)){
      if(w===dest){h.before();h.f.p=dest;h.f.face=dir.indexOf(d);h.f.trail='.';h.commit();return;}
      seen.add(w);q.push(w);
    }
  }
  h.fail('通路被貨盤擋住了。');
}
function rig(c,x,y,d){
  c.save();c.translate(x,y);c.rotate(d*Math.PI/2);
  for(const side of [-1,1]){
    rect(c,10,side*29-8,23,16,'#0b1218','#35424b',5);
    rect(c,-31,side*25-6,21,13,'#0b1218','#35424b',4);
    line(c,24,side*16,44,side*16,'#c7d9d9',6);
    line(c,23,side*17,46,side*17,'#445758',2);
  }
  rect(c,-34,-26,62,52,'#bb7222','#ffcc71',9);
  rect(c,-30,-22,9,44,'#ffd978','#87581a',3);
  rect(c,-15,-21,34,42,'#223a4b','#eea73f',5);
  rect(c,4,-17,10,34,'#588aa2',null,3);
  line(c,23,-28,23,28,'#8c9c9c',5);
  disc(c,-5,0,7,sun,'#8c6537');
  c.restore();
}
const steer=[[1020,194,3],[941,259,2],[1099,259,0],[1020,324,1]];
const matches=(f,n)=>f.c.filter(i=>yards[n].bays.includes(i)).length;
const forkliftScene={
  names:['01　轉運場','02　冷藏月台','03　北區聯絡道'],
  setup:n=>({p:yards[n].p,c:[...yards[n].c],face:2,trail:''}),
  clear:(f,n)=>matches(f,n)===f.c.length,
  done:'路面貨盤已回庫。調車員能從空出的車道切換道岔。',flags:{reliefTow:true},confirm:'交還堆高機',
  pending:({n,f})=>'貨盤就位　'+matches(f,n)+' / '+f.c.length,
  hint({f,n}){
    const a=routes[n],glyph={U:'↑',D:'↓',L:'←',R:'→'};
    return (a.startsWith(f.trail)?'從這裡依序操作方向鍵　':'可按本段重來，再按方向鍵　')+[...a.slice(a.startsWith(f.trail)?f.trail.length:0)].slice(0,10).map(d=>glyph[d]).join(' ');
  },
  draw(c,t,{f,n}){
    const {walls,bays}=yards[n];
    shade(c,22,22,789,496,'#293b40','#394b51');
    for(let i=11;i<49;i++){
      if(!i||!(i%10)||i%10===9)continue;
      const x=91+(i%10-1)*93,y=127+(Math.floor(i/10)-1)*94;
      const target=bays.includes(i),loaded=f.c.includes(i);
      rect(c,x-46,y-46,92,92,'#2a3b42','#52636a',1);
      if(walls.includes(i)){
        rect(c,x-44,y-43,89,89,'#0d161d','#647378',4);
        for(let j=0;j<6;j++)line(c,x-34,y-27+10*j,x+34,y-27+10*j,'#2f4148',7);
        for(let j=0;j<4;j++)line(c,x-36+j*19,y+36,x-29+j*19,y+28,sun,4);
        continue;
      }
      if(target){
        rect(c,x-42,y-42,84,84,'#164e53',loaded?mint:cyan,5);
        disc(c,x,y,29,'#163c49',cyan);centers(c,'停',x,y,26,cyan);
      }
      if(loaded){
        rect(c,x-34,y-31,73,72,'#0d1820',null,3);
        for(let k=0;k<6;k++)rect(c,x-35+k*12,y-35,11,70,target?'#4b9c86':k%2?'#c59054':'#b47b46','#5c4a3c',1);
        for(const u of [-1,1])line(c,x-36,y+u*20,x+36,y+u*20,target?mint:'#f3d193',6);
        rect(c,x-17,y-13,34,26,ink,null,1);centers(c,target?'✓':'箱',x,y,22,target?mint:sun);
      }
      if(f.p===i)rig(c,x,y,f.face);
    }
    for(const y of [49,492]){
      for(let i=0;i<10;i++){
        const x=47+i*74;
        line(c,x,y,x+62,y,'#8c8c72',5);
        if(!(i%3))disc(c,x,y,5,cyan);
      }
    }
  },
  details(c,{n,f,story},x,m){
    centers(c,'點空地移車，點相鄰貨盤推動',m,110,22,pale,307);
    const next=routes[n].startsWith(f.trail)&&routes[n][f.trail.length];
    const cue=next&&story.reliefEast?'工班指引　下一步往'+({U:'上 ↑',L:'左 ←',D:'下 ↓',R:'右 →'})[next]:'一次只推一箱，不能拉回';
    centers(c,cue,m,142,22,sun);
    for(const [x,y,d]of steer){
      button(c,'',x-36,y-30,72,60,false);
      chevron(c,x,y,d,cyan);
    }
    centers(c,'行',m,259,24,sun);
  },
  action(h,x,y){
    for(const [cx,cy,d]of steer)if(hit(x,y,cx-36,cy-30,72,60))forklift(h,dir[d]);
  },
  pointer(h,type,x,y){
    if(type==='down'&&hit(x,y,44.5,80,744,376))walk(h,11+Math.floor((x-44.5)/93)+10*Math.floor((y-80)/94));
  },
  key(h,code){
    const d={ArrowUp:-10,KeyW:-10,ArrowLeft:-1,KeyA:-1,ArrowDown:10,KeyS:10,ArrowRight:1,KeyD:1}[code];
    if(d)forklift(h,d);
  },
};

const programs=[[1,3,0,2],[0,2,3,1,0,3],[3,1,2,0,1,2,3,0]];
const channels=['一','二','三','四'],paint=[cyan,sun,mint,'#ffaaa5'];
const points=[[236,267],[480,157],[480,377]],outY=[90,224,310,444];
function shunt(h,i){
  const f=h.f;
  h.before();f.switches[i]^=1;h.commit();
}
function running(h){
  if(h.ready)return;
  h.f.running=!h.f.running;h.commit();
}
function arrivals(h,dt){
  const f=h.f;
  if(!f.running)return;
  // 狀態以車軸是否通過道岔為準。後方換線不會牽動已經通過該處的車輛。
  f.timer-=dt;
  if(f.timer<=0&&f.queue.length){
    f.cars.push({to:f.queue.shift(),x:42});f.timer=[2.9,2.4,2.1][h.n];
  }
  for(const car of f.cars){
    const x=car.x+=dt*[115,130,146][h.n];
    if(x>=236&&car.branch==null)car.branch=f.switches[0];
    if(x>=480&&car.dest==null)car.dest=2*car.branch+f.switches[1+car.branch];
    if(x>=730){
      if(car.dest===car.to){f.served++;h.note('第'+channels[car.to]+'線進站。');}
      else{f.queue.push(car.to);h.fail('車次改走回送線，只重排錯過的班次。');}
      f.cars.shift();h.commit(car.dest===car.to?'ok':null);break;
    }
  }
  if(h.ready)f.running=false;
  if((f.snap-=dt)<=0){h.commit(null);f.snap=1;}
}
function trainY(car){
  if(car.x<236)return 267;
  const middle=points[1+car.branch][1];
  if(car.x<480)return 267+(middle-267)*clamp((car.x-236)/175,0,1);
  return middle+(outY[car.dest]-middle)*clamp((car.x-480)/162,0,1);
}
const railway={
  names:['01　救援調車','02　交錯到站','03　最後八班'],
  setup:n=>({queue:[...programs[n]],cars:[],served:0,switches:[0,0,1],running:false,timer:0,snap:1}),
  clear:(f,n)=>f.served===programs[n].length,
  done:'四線交通恢復。第一批拖車已經將貨櫃送到接駁庫。',flags:{reliefRail:true},confirm:'開放聯絡線',
  pending:({f,n})=>'進站　'+f.served+' / '+programs[n].length,
  hint:()=> '左側道岔往上是一、二線，往下是三、四線。可先暫停調車，排好迎面車次的路徑再開動。',
  tick:arrivals,
  draw(c,t,{f,story}){
    shade(c,22,21,789,498,'#142b33','#0f1a24');
    for(let i=0;i<26;i++)line(c,30+i*31,23,30+i*31,510,'#1d373f',1);
    for(const y of [38,488]){
      line(c,35,y,793,y,'#526166',3);
      for(let j=0;j<6;j++)rect(c,76+115*j,y-4,59,8,'#67777c',null,1);
    }
    line(c,35,267,237,267,'#547478',16);line(c,35,267,237,267,mint,4);
    for(const [i,[x,y]]of points.entries()){
      for(let j=0;j<2;j++){
        const endX=i?720:480,endY=i?outY[(i-1)*2+j]:points[j+1][1],elbow=x+(i?162:175);
        for(const [v,w]of [['#4a606a',17],['#1a303f',11],[f.switches[i]===j?mint:'#8d9da3',4]]){
          line(c,x,y,elbow,endY,v,w);line(c,elbow,endY,endX,endY,v,w);
        }
      }
      disc(c,x,y,41,'#07161d',mint);chevron(c,x,y,f.switches[i]?1:3,mint,15);
    }
    for(let i=0;i<4;i++){
      rect(c,715,outY[i]-32,74,64,'#1a2f39',paint[i],5);centers(c,channels[i],752,outY[i],30,paint[i]);
    }
    for(const car of f.cars){
      const x=car.x,y=trainY(car),col=paint[car.to];
      rect(c,x-35,y+7,69,25,col,ink,6);
      for(let k=0;k<3;k++)rect(c,x-29+k*19,y+12,13,9,ink,null,1);
      disc(c,x+24,y+24,5,'#fff');
      rect(c,x-25,y-43,50,44,ink,col,7);centers(c,channels[car.to],x,y-22,25,col);
    }
    const next=f.cars.find(a=>a.dest==null);
    if(story.reliefTow&&next){
      const i=next.branch==null?0:1+next.branch,[x,y]=points[i];
      disc(c,x,y,49+2*Math.sin(t*5),'#0000',sun);
    }
  },
  details(c,{f,story},x,m){
    centers(c,'後續車次',m,110,23);
    f.queue.slice(0,5).forEach((i,j)=>badge(c,x+63*j,133,57,channels[i],true,paint[i]));
    centers(c,'點圓形道岔改變方向',m,215,24);
    centers(c,'將車送到同號月台',m,247,24);
    if(story.reliefTow)centers(c,'黃圈標出下一個道岔',m,282,22,sun);
    button(c,f.running?'暫停調車':'開始調車',x,308,312,58,!f.running);
  },
  action(h,x,y){if(hit(x,y,862,308,312,58))running(h);},
  pointer(h,type,x,y){
    if(type==='down')for(const [i,[u,v]]of points.entries())if(Math.hypot(x-u,y-v)<=59)shunt(h,i);
  },
  key(h,code){
    if(code==='Space')running(h);
    for(let i=0;i<3;i++)if(code==='Digit'+(i+1))shunt(h,i);
  },
};

// 每堆上限四層。只提最上方一箱，錯開次序就必須利用空位翻箱。
const manifests=[
  [[1,4,3],[2,5],[6],[]],
  [[2,8,7],[3,6],[1,9,4],[5]],
  [[1,11,6],[2,9,10],[3,8,7],[4,5]],
];
function gantry(h,i){
  const f=h.f;
  if(h.ready)return;
  const j=f.sel;
  if(i===4){
    if(j<0)return h.fail('先點取一堆貨櫃的頂箱。');
    if(f.piles[j].at(-1)!==f.next)return h.fail('這一箱還不能上車。先把它暫放在另一堆。');
    h.before();f.piles[j].pop();f.next++;f.sel=-1;f.motion=[j,4,f.next-1];h.commit('ok');return;
  }
  if(j===i||j<0){
    if(!f.piles[i].length)return;
    f.sel=i===j?-1:i;f.motion=null;h.commit();return;
  }
  if(f.piles[i].length===4)return h.fail('只能疊四層，先挪開另一堆。');
  h.before();const box=f.piles[j].pop();f.piles[i].push(box);f.sel=-1;f.motion=[j,i,box];h.commit();
}
function shipping(c,x,y,num,target,high){
  const body=target?'#20776d':['#9a5637','#2b566c','#654858'][num%3],col=target?mint:high?sun:'#a8bec6';
  rect(c,x-65,y+3,132,73,'#081519',null,3);
  rect(c,x-66,y,132,71,body,col,3);
  for(let k=0;k<12;k++)line(c,x-60+k*11,y+5,x-60+k*11,y+66,'#10182050',4);
  for(const j of [-1,1])for(const d of [8,62])rect(c,x+57*j-4,y+d-4,8,8,col,null,1);
  rect(c,x-28,y+11,56,48,ink,col,3);centers(c,num,x,y+35,27,col);
}
const cargo={
  names:['01　急救包','02　照明設備','03　活動病床'],
  setup:(n,s)=>{
    const piles=manifests[n].map(a=>[...a]);
    if(s.reliefRail&&n===2)piles[0].push(piles[0].shift());
    return {piles,sel:-1,next:1};
  },
  clear:f=>f.piles.every(a=>a.length===0),
  done:'最後一批活動病床已裝車，三輛車都能接應。',flags:{reliefCargo:true},confirm:'收回吊具',
  pending:({f})=>'下一箱　'+f.next,
  hint:({f})=>{
    const i=f.piles.findIndex(a=>a.includes(f.next));
    if(f.piles[i]?.at(-1)===f.next)return '點第 '+(i+1)+' 堆，再點下方的黃色裝車線。';
    return '先將第 '+(i+1)+' 堆上方的貨櫃移開，盡量讓編號相近的箱子由上到下排列。';
  },
  draw(c,t,{f},recent){
    shade(c,20,18,789,502,'#23394a','#765344');
    for(let j=0;j<16;j++)rect(c,25+j*48,190+(j%4)*32,50,207,'#243a42',null,1);
    for(const x of [63,771]){
      rect(c,x-14,45,28,360,'#673f25',sun);
      for(let j=0;j<8;j++)line(c,x-13,77+40*j,x+13,46+40*j,sun,3);
    }
    rect(c,42,37,749,26,'#4b3728','#cca04f',3);
    for(let i=0;i<30;i++)line(c,53+i*24,43,65+i*24,56,'#eda947',6);
    const motion=recent&&f.motion;
    const xAt=i=>162+170*i,yAt=count=>396-count*77;
    for(let i=0;i<4;i++){
      const x=xAt(i),pile=f.piles[i],held=f.sel===i;
      rect(c,x-78,87,156,315,held?'#d5933340':'#0f242ebb',held?sun:'#94a8ac',4);
      pile.forEach((num,k)=>{
        if(motion&&motion[1]===i&&k===pile.length-1)return;
        shipping(c,x,yAt(k+1),num,num===f.next,k===pile.length-1);
      });
    }
    rect(c,82,418,666,78,'#2a2721',sun,5);
    for(let j=0;j<6;j++)for(const a of [-1,1])line(c,415+a*(220+17*j),441,415+a*(204+17*j),474,sun,5);
    centers(c,'裝車線　→　'+(hOrder(f)),415,457,26,sun);
    let hookX=xAt(f.sel<0?1:f.sel),hookY=f.sel<0?89:yAt(f.piles[f.sel].length);
    if(motion){
      const u=1-clamp(recent/.35,0,1),dest=motion[1];
      hookX=xAt(motion[0])*(1-u)+(dest===4?415:xAt(dest))*u;
      hookY=Math.max(81,yAt(f.piles[motion[0]].length+1)*(1-u)+(dest===4?416:yAt(f.piles[dest].length))*u-90*Math.sin(Math.PI*u));
      shipping(c,hookX,hookY,motion[2],true,true);
    }
    for(const a of [-1,1])line(c,hookX+a*39,62,hookX+a*51,hookY,'#acb5b8',3);
    rect(c,hookX-65,hookY-11,130,13,'#e3a33a',ink,2);rect(c,hookX-38,30,76,39,'#c88023',ink,4);
    for(const a of [-1,1])disc(c,hookX+a*24,49,10,ink,pale);
  },
  details(c,{f,n,story},x,m){
    centers(c,'裝車序號',m,120,23);
    centers(c,hOrder(f),m,172,37,mint);
    centers(c,'先點一堆貨櫃的頂箱',m,226,23);
    centers(c,'再點另一堆或裝車線',m,260,23);
    centers(c,'按編號依序裝車',m,294,23,sun);
    centers(c,story.reliefRail&&n===2?'工班已把一號箱放到最上層':'每堆上限四層',m,339,23);
  },
  pointer(h,type,x,y){
    if(type!=='down')return;
    if(hit(x,y,82,418,666,78))return gantry(h,4);
    if(hit(x,y,77,82,680,325))gantry(h,Math.floor((x-77)/170));
  },
  key(h,code){
    for(let i=0;i<=4;i++)if(code==='Digit'+(i+1))gantry(h,i);
  },
};
const hOrder=f=>f.piles.some(a=>a.length)?String(f.next).padStart(2,'0'):'完成';

// 編排救護車隊的上路時刻。不同車種到達橋梁與水閘的耗時不同，不能共用同一個通行窗。
const charts=[
  {paths:[[0,1,5],[0,2,4],[0,1,4]],closed:[[1,3],[2,6]],example:[0,3,5]},
  {paths:[[0,1,4],[0,2,4],[0,2,5],[0,2,5]],closed:[[1,6],[2,9],[0,2]],example:[0,1,3,5]},
  {paths:[[0,2,4],[0,2,4],[0,1,5],[0,3,5],[0,2,5]],closed:[[1,3],[2,7],[0,1]],example:[0,2,4,3,5]},
];
const fleet=['救護','拖車','工班','醫療','接駁'],lane=['庫','橋','閘'];
function conflicts(f,n){
  const {paths,closed}=charts[n];
  return paths.map((r,i)=>r.map((dt,j)=>{
    const t=f.slots[i]+dt;
    return closed.some(([p,u])=>p===j&&u===t)||paths.some((b,k)=>k!==i&&f.slots[k]+b[j]===t);
  }));
}
const gridX=178,gridY=104,stride=58,laneH=75;
function dispatch(h,i,value,drag=false){
  h.f.sel=i;
  if(!drag)h.before();
  h.f.slots[i]=clamp(value,0,5);
  if(!drag)h.commit();
}
const convoy={
  names:['01　撤出管制區','02　越過河岸','03　北區接應'],
  setup:(n,s)=>({sel:0,slots:charts[n].paths.map((_,i)=>i===0&&s.reliefCargo?0:1)}),
  clear:(f,n)=>!conflicts(f,n).flat().some(Boolean),
  done:'救護車隊全數放行，北區接應站已收到通行表。',flags:{reliefConvoy:true},confirm:'送出通行表',
  pending:({f,n})=>'衝突　'+conflicts(f,n).flat().filter(Boolean).length+' 處',
  hint:({n,f})=>{
    const {example}=charts[n],i=example.findIndex((v,i)=>v!==f.slots[i]);
    return '先試著把'+fleet[i]+'車的「庫」移到第 '+(example[i]+1)+' 格。不同通道可以同時通過。';
  },
  draw(c,t,{n,f}){
    const {paths,closed}=charts[n],alerts=conflicts(f,n);
    const colors=[cyan,sun,mint];
    for(let j=0;j<11;j++){
      const x=gridX+j*stride;
      rect(c,x-27,36,54,435,j%2?'#152a35':'#1b343f',null,3);
      centers(c,j+1,x,62,23,j<6?pale:'#7b98a3');
    }
    centers(c,'班次',87,62,23,sun);
    for(let i=0;i<paths.length;i++){
      const y=gridY+i*laneH+30;
      rect(c,34,y-30,758,60,i===f.sel?'#284357':'#0e1d2644',i===f.sel?'#93b6c6':'#385563');
      centers(c,fleet[i],86,y,24,pale);
      const x=gridX+f.slots[i]*stride;
      line(c,x,y,x+paths[i][2]*stride,y,alerts[i].some(Boolean)?'#92503f':'#82a7b3',5);
      paths[i].forEach((v,j)=>{
        const col=alerts[i][j]?red:colors[j],cx=x+v*stride;
        disc(c,cx,y,24,col,ink);centers(c,lane[j],cx,y,23,ink);
        if(alerts[i][j])disc(c,cx,y,28,'#0000',red);
      });
    }
    centers(c,'封閉',87,490,23,red);
    for(const [p,t]of closed)badge(c,gridX+t*stride-26,468,52,lane[p],true,red);
  },
  details(c,{n,f},x,m){
    centers(c,'左右拖動每一車的班次',m,109,23);
    centers(c,'同字不能在同一欄',m,148,23,sun);
    centers(c,'避開下方封閉格',m,184,23,sun);
    centers(c,'紅圈代表衝突',m,220,23,red);
    centers(c,fleet[f.sel]+'車　出庫第 '+(f.slots[f.sel]+1)+' 格',m,268,24,cyan);
    button(c,'提前',x,308,148,58,false,!f.slots[f.sel]);
    button(c,'延後',x+163,308,148,58,false,f.slots[f.sel]===5);
  },
  action(h,x,y){
    if(hit(x,y,862,308,312,58))dispatch(h,h.f.sel,h.f.slots[h.f.sel]+(x<1019?-1:1));
  },
  pointer(h,type,x,y){
    const f=h.f;
    if(type==='down'){
      const i=Math.floor((y-gridY)/laneH);
      if(i<0||i>=f.slots.length)return;
      f.sel=i;h.before();h.drag={start:x,slot:f.slots[i]};
    }
    if(!h.drag)return;
    dispatch(h,f.sel,h.drag.slot+Math.round((x-h.drag.start)/stride),true);
    if(type==='up')h.commit();
  },
  key(h,code){
    const f=h.f;
    if(code==='ArrowUp'||code==='ArrowDown')f.sel=clamp(f.sel+(code==='ArrowUp'?-1:1),0,f.slots.length-1);
    if(code==='ArrowLeft'||code==='ArrowRight')dispatch(h,f.sel,f.slots[f.sel]+(code==='ArrowLeft'?-1:1));
  },
};

export const worksStations=[
  station('Tow',2,'D1',/^(用車輛通行訊號|向南返回商店通廊|找出北區的訊號|關閉控制台)/,'北區・遙控堆高機','將所有貨盤推回藍色停放區，清出維修通道。',forkliftScene),
  station('Rail',2,'D2',/^(走商場東南門|通行訊號已確認|電力已恢復|用備用電源|進入崗亭)/,'臨港線・道岔聯鎖','按圓形道岔切換方向。讓每一班車進入同號月台。',railway),
  station('Cargo',2,'D3','沿貨櫃南側越過崗亭','接駁庫・跨列吊運','移開上層貨櫃，從 01 號開始依序裝車。',cargo),
  station('Convoy',2,'D3','搭車，或先在南側車台','北區車隊・錯車簽派','錯開出庫、過橋與過閘時刻，排除所有紅圈。',convoy),
];
