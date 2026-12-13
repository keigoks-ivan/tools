// 路肩絞盤、車隊、吊籃和橋面配重共用控制台。動作以玩家確認的格點或落腳點存檔。
import {action, alert, button, change, circle, clamp, complete, fade, gold, grey, hit, ice, ink, label, line, pressed, rect, red, side, text, white} from './trace-ink.mjs';

function car(c,x,y,width,height,tone,ambulance,t){
  c.save();c.translate(x,y);
  if(height>width){c.rotate(Math.PI*.5);[width,height]=[height,width];}
  c.scale(width/150,height/66);
  rect(c,-72,-28,153,65,'#040b13b3',null,14);
  for(const u of [-51,47])for(const v of [-33,26])rect(c,u-10,v,22,7,'#111821',null,2);
  rect(c,-74,-31,148,62,tone,'#c6d9d877',13);
  rect(c,-67,-27,114,54,'#123143','#172028',13);
  rect(c,-55,-22,84,44,tone,'#aac0c7',8);
  rect(c,-70,-28,134,6,'#fff6',null,3);
  rect(c,-70,21,134,7,'#00152663',null,4);
  for(const u of [-38,9])line(c,u,-30,u,30,'#081e2e55',1.5);
  for(const v of [-24,16]){
    rect(c,65,v,8,9,'#ffe0ac',null,3);rect(c,-74,v,6,9,'#ff6c4a',null,2);
    rect(c,25,v<0?-35:29,10,7,tone,ink,2);
  }
  line(c,35,-21,43,9,'#b4daec70',4);
  if(ambulance){
    rect(c,-69,-25,88,50,white,null,7);
    rect(c,-39,-5,30,10,'#c84039',null,1);rect(c,-29,-15,10,30,'#c84039',null,1);
    rect(c,17,-21,9,42,'#d9433d',null,3);
    circle(c,21,Math.cos(t*9)>0?-15:15,12,'#ff573750');circle(c,21,Math.cos(t*9)>0?-15:15,6,'#ffbc95');
  }else if(width>202){
    rect(c,-69,-28,99,56,tone,'#162735',6);
    for(let i=-61;i<24;i+=8)line(c,i,-24,i,24,'#112c3e66',2);
  }
  c.restore();
}
function road(c,t){
  fade(c,10,9,806,522,['#192a35','#42515b','#223541']);
  for(let i=0;i<48;i++){
    const x=12+(i*329%779),y=(i*89+t*56)%493+14;
    line(c,x,y,x-7,y+19,'#e0f5ff28',1);
  }
}
// 首欄為起點，1=橫向、6=直向，末欄為車長。第 0 台始終是救護車。
const lots=[
  [[12,1,2],[34,1,2],[9,6,3],[30,1,3],[18,1,2],[7,1,2],[20,6,2],[27,1,3]],
  [[12,1,2],[16,6,2],[19,6,2],[10,1,2],[2,6,3],[28,6,2],[0,1,2],[30,1,3],[4,1,2],[17,6,3],[6,1,2]],
  [[12,1,2],[1,1,2],[21,6,2],[18,1,2],[22,1,2],[26,6,2],[33,1,2],[8,1,2],[3,1,3],[11,6,2],[14,6,2],[29,6,2],[10,6,2]]
];
function limit(lot,p,i){
  const board=Array(36).fill(false);
  lot.forEach(([,s,l],j)=>{for(let a=0;a<l;a++)board[p[j]+s*a]=true;});
  const [,s,l]=lot[i],y=p[i];
  const free=k=>k>=0&&k<36&&!board[k]&&(s>1||Math.floor(k/6)===Math.floor(y/6));
  let lo=0,hi=0;
  while(free(y+(lo-1)*s))lo--;
  while(free(y+(hi+l)*s))hi++;
  return [lo,hi];
}
// 按提示才從當下格局尋路。沒有預設玩家的移動順序。
function nextCar(lot,start){
  const todo=[[start,null]],seen=new Set([start.join()]);
  for(let k=0;k<todo.length;k++){
    const [p,first]=todo[k];
    if(p[0]===16)return first;
    for(let i=0;i<p.length;i++){
      const [lo,hi]=limit(lot,p,i);
      for(let n=lo;n<=hi;n++){
        if(!n)continue;
        const q=p.slice();q[i]+=lot[i][1]*n;
        const key=q.join();
        if(seen.has(key))continue;
        seen.add(key);todo.push([q,first||[i,n]]);
      }
    }
  }
}
export function lanes(api){
  const d=api.data,pitch=82;
  let held=null,focus=-1;
  function start(i){d.i=i;d.cars=lots[i].map(a=>a[0]);d.history=[];focus=-1;held=null;}
  if(!d.cars)start(0);
  const open=()=>d.cars[0]===16;
  const coords=(i,n=0)=>{
    const [,s,l]=lots[d.i][i],k=d.cars[i];
    return [166+pitch*(k%6+(s===1?n:0)),24+pitch*(Math.floor(k/6)+(s===6?n:0)),pitch*(s===1?l:1),pitch*(s===6?l:1)];
  };
  function undo(){
    const h=d.history.pop();if(!h)return;
    d.cars[h[0]]=h[1];focus=h[0];change(api);
  }
  function move(i,n){
    const [lo,hi]=limit(lots[d.i],d.cars,i),steps=clamp(n,lo,hi);
    if(!steps)return;
    d.history.push([i,d.cars[i]]);
    if(d.history.length>64)d.history.shift();
    d.cars[i]+=steps*lots[d.i][i][1];change(api);
  }
  function proceed(){
    if(!open()){alert(api,'白色救護車的車頭還沒到右側綠燈。');return;}
    if(d.i===2){
      if(api.story.ambulance)api.finish('三台車全數通過。救護隊已替你打開誘導燈。',{beacon:true,traceLanes:true});
      else api.finish('三台車已抵達路肩。橋邊仍有備用燈可以接通。',{traceLanes:true});
      return;
    }
    start(d.i+1);complete(api,'路肩已清空，下個路口收到救援呼叫。');
  }
  return {
    draw(c,t){
      road(c,t);
      for(let i=0;i<7;i++){
        line(c,166,24+i*pitch,658,24+i*pitch,'#b7c8c650',2);
        line(c,166+i*pitch,24,166+i*pitch,516,'#b7c8c650',2);
      }
      for(const x of [149,671])for(let i=0;i<30;i++){
        if(x===671&&i>=10&&i<15)continue;
        rect(c,x-6,24+i*16.4,12,16,i%2?gold:'#222835',null,1);
      }
      rect(c,659,188,157,82,'#57b79f66',null,0);
      text(c,'出口 →',735,229,29,white,'center');
      for(let i=0;i<6;i++)label(c,33,45+i*82,98,(i+1)+' 號',i===2?gold:grey);
      lots[d.i].forEach(([,s],i)=>{
        const [x,y,w,h]=coords(i,held?.i===i?held.amount:0);
        if(i===focus)rect(c,x,y,w,h,'#f7c14780',gold,12);
        car(c,x+w/2,y+h/2,w-13,h-13,i===0?white:['#bd6946','#4d8297','#a4b7be','#47776d','#ce953f'][i%5],!i,t);
      });
      side(c,d.i,3,['西梯出入口','東側匝道','緊急車道'][d.i],['拖動車輛，清空第三排。','每台車只能前進或後退。','點選車輛後，也可以用','方向鍵移動。']);
      label(c,859,269+48,307,open()?'救援車已到出口':'出口在右側綠燈區',open()?ice:gold);
      action(c,1,'復原上一步',false,!d.history.length);
      action(c,0,d.i===2?'打開隔離門':'放行救護車',true,!open());
    },
    pointer(type,x,y){
      if(type==='cancel'){held=null;return;}
      if(type==='down'){
        if(pressed(x,y,1)){undo();return;}
        if(pressed(x,y,0)){proceed();return;}
        focus=d.cars.findIndex((_,i)=>hit(x,y,...coords(i)));
        if(focus>=0)held={i:focus,x,y,amount:0,range:limit(lots[d.i],d.cars,focus)};
      }else if(held){
        held.amount=clamp((lots[d.i][held.i][1]===1?x-held.x:y-held.y)/pitch,...held.range);
        if(type==='up'){move(held.i,Math.round(held.amount));held=null;}
      }
    },
    key(code,down){
      if(!down||held)return;
      if(code==='Enter'){proceed();return;}
      if(code==='KeyZ'){undo();return;}
      if(focus<0)return;
      const [a,b]=lots[d.i][focus][1]===1?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown'];
      if(code===a||code===b)move(focus,code===a?-1:1);
    },
    hint(){
      if(open())return '救護車已到綠燈區，可以放行。';
      const [i,n]=nextCar(lots[d.i],d.cars);
      focus=i;
      return '黃框車輛向'+(lots[d.i][i][1]===1?(n>0?'右':'左'):(n>0?'下':'上'))+'移動 '+Math.abs(n)+' 格。';
    }
  };
}

// 每段十格。後車永遠走在前車上一格，所以前車必須連下一回掃過的位置也避開。
const ramps=[
  {path:'2210122332',pick:4,name:'山麓入口'},
  {path:'2343210012',pick:6,name:'觀景匝道'},
  {path:'2101234432',pick:7,name:'斷橋南側'},
  {path:'2321012332',pick:4,name:'入庫引道'}
];
const unitX=80,unitY=74;
const cell=(x,y)=>[53+x*unitX,106+y*unitY];
function hazard(i,x,y){
  if(x===0)return 0;
  const k=+ramps[i].path[x];
  if(k===y)return 0;
  if(x===9)return 1;
  const n=(x*13+y*7+i*23+x*y*11)%11;
  if(n<3||Math.abs(y-k)>2)return 1;
  if(n<6)return 2;
  return n<8?3:0;
}
export function convoy(api){
  const d=api.data;
  let pulse=0,bad=-1;
  if(!d.trail){d.i=0;d.trail=[2];d.riders=0;}
  const picked=()=>d.trail[ramps[d.i].pick]===+ramps[d.i].path[ramps[d.i].pick];
  function step(y){
    const x=d.trail.length;
    if(x>9||y<0||y>4||Math.abs(y-d.trail.at(-1))>1)return;
    const h=hazard(d.i,x,y);
    if(h){bad=y;pulse=.8;alert(api,['','橋面已斷，這條路走不通。','探照燈會照到前車。','下一次掃描會照到後車。'][h]);return;}
    d.trail.push(y);pulse=0;
    if(x===ramps[d.i].pick&&picked())complete(api,'接到一名救護員。');
    else change(api);
  }
  function undo(){if(d.trail.length>1){d.trail.pop();pulse=0;change(api);}}
  function pass(){
    if(d.trail.length!==10)return;
    d.riders+=+picked();
    if(d.i===3){api.finish('車隊脫離探照燈，接回 '+d.riders+' 名救護員。'+(d.riders>=3?'機庫將收到支援。':''),{traceRiders:d.riders});return;}
    d.i++;d.trail=[2];pulse=0;complete(api,'兩車都通過了。下一段換你領路。');
  }
  return {
    draw(c,t){
      const n=d.trail.length,r=ramps[d.i],y=d.trail.at(-1);
      road(c,t);
      label(c,22,20,232,'接應 '+(d.riders+Number(picked()))+' / 4 人',gold);
      label(c,264,20,283,'前後車共用一條路');
      label(c,557,20,244,n===10?'抵達匝道':'接近第 '+(n+1)+' 格');
      for(let x=0;x<10;x++)for(let j=0;j<5;j++){
        const [a,b]=cell(x,j),h=hazard(d.i,x,j),next=x===n&&Math.abs(j-y)<=1;
        rect(c,a-37,b-34,74,68,h===1?'#10222d':h===2?'#7b4034':h===3?'#624c34':next?'#25665e':'#354957',next?white:'#495f6a',4);
        if(h===1){
          for(let k=0;k<4;k++)line(c,a-29+k*12,b+13,a-14+k*12,b-13,'#746b5b',6);
        }else if(h){
          const col=h===2?red:gold;
          const u=Math.cos(t*2+x)*24;
          line(c,a+u,b-28,a+u,b+28,col,2);
          text(c,h===2?'前':'後',a,b+1,23,white,'center');
        }else if(x===r.pick&&j===+r.path[r.pick]&&!picked()){
          circle(c,a,b,20,ice);line(c,a-12,b,a+12,b,ink,7);line(c,a,b-12,a,b+12,ink,7);
        }else if(next)text(c,'›',a,b-3,37,white,'center');
        if(pulse&&next&&j===bad)rect(c,a-36,b-33,72,66,'#ff816356',red,4);
      }
      d.trail.forEach((j,i)=>{
        const [a,b]=cell(i,j);
        if(i>0)line(c,...cell(i-1,d.trail[i-1]),a,b,ice,4);
      });
      for(let i=Math.max(0,n-2);i<n;i++)car(c,...cell(i,d.trail[i]),69,37,i===n-1?'#e6aa53':white,i<n-1,t);
      const safe=[y-1,y,y+1].some(j=>j>=0&&j<=4&&n<=9&&!hazard(d.i,n,j));
      side(c,d.i,4,r.name,['點白框，斜走或直走。','紅色「前」會照到前車。','橙色「後」會照到後車。','接到三人能支援機庫。','青色十字是救護員。']);
      label(c,858,331,307,n===10?'可以通行':safe?'方向鍵 ↑ → ↓ 也能移動':'前方封閉，先退一步',safe?ice:gold);
      action(c,1,'回到前一格',false,n===1);action(c,0,d.i===3?'離開高架':'通過這段匝道',true,n<10);
      for(let j=-1;j<=1;j++)button(c,['↗  切左','→  直行','↘  切右'][j+1],24+(j+1)*260,459,248,55,false,n===10||y+j<0||y+j>4);
    },
    tick(dt){pulse=Math.max(0,pulse-dt);},
    pointer(type,x,y){
      if(type!=='down')return;
      if(pressed(x,y,1)){undo();return;}
      if(pressed(x,y,0)){pass();return;}
      for(let j=-1;j<=1;j++)if(hit(x,y,24+(j+1)*260,459,248,55))step(d.trail.at(-1)+j);
      const n=d.trail.length;
      if(Math.abs(x-cell(n,0)[0])<38)step(Math.round((y-106)/unitY));
    },
    key(code,down){
      if(!down)return;
      if(code==='ArrowLeft')undo();
      if(code==='Enter')pass();
      if(['ArrowUp','ArrowRight','ArrowDown'].includes(code))step(d.trail.at(-1)+(code==='ArrowRight'?0:code==='ArrowDown'?1:-1));
    },
    hint(){
      const n=d.trail.length,p=ramps[d.i].path;
      if(n===10)return '可以放行。想接人也可以退回上一格。';
      const diff=+p[n]-d.trail.at(-1);
      return Math.abs(diff)>1?'回到前一格，朝十字標記靠近。':'下一格'+(diff===0?'直行':diff>0?'往右下':'往右上')+'，朝第 '+(+p[n]+1)+' 車道前進。';
    }
  };
}

const sheds=[
  {title:'西側維修班',floor:[[211,263,74],[588,252,70]],roof:[[404,205,68]]},
  {title:'東側檢查員',floor:[[302,177,52],[596,216,52]],roof:[[156,267,52],[449,246,52]]},
  {title:'失聯的電工',floor:[[130,188,38],[407,201,41],[668,173,41]],roof:[[266,270,42],[535,301,38]]}
];
const controls=['← 左移','→ 右移','↑ 升起','↓ 降下'];
const controlKeys=[['ArrowLeft','KeyA'],['ArrowRight','KeyD'],['ArrowUp','KeyW'],['ArrowDown','KeyS']];
function dock(c,x){
  rect(c,x-47,414,94,41,'#354652','#798e94',3);
  for(let i=-40;i<34;i+=18)line(c,x+i,430,x+i+9,416,gold,6);
  line(c,x-46,412,x+46,412,ice,4);
}
function warehouse(c,s,t){
  fade(c,10,10,807,448,['#324b67','#d78459','#f7c68e','#483947']);
  circle(c,597,158,60,'#ffe3af');circle(c,597,158,81,'#f9de9730');
  for(let i=0;i<25;i++){
    const y=198+(i*17)%77,x=10+i*32;
    rect(c,x,y,34,435-y,'#5e5253',null,1);
    for(let j=0;j<5;j++)if((i+j)%4===0)rect(c,x+9,y+8*j+5,12,4,'#f7c78d',null,1);
  }
  for(let k=0;k<2;k++){
    const x=143+k*465;
    line(c,x,200,x,90,'#3d4045',8);line(c,x-60,126,x+142,100,'#3d4045',8);line(c,x,82,x+137,101,'#3d4045');
    line(c,x+132,101,x+132,153,'#3d4045');
  }
  for(let i=0;i<8;i++){
    const x=16+i*113;
    rect(c,x,20,7,422,'#3c3d46',null,0);
    line(c,x+2,26,x+2,439,'#e1b08377');
  }
  for(let i=0;i<13;i++){
    const x=20+i*61;
    line(c,x,13,x+31,47,ink,9);line(c,x+31,47,x+61,13,ink,9);
  }
  rect(c,10,36,807,24,'#17242e',null,2);line(c,10,58,817,58,'#ad8c67',4);
  rect(c,10,420,807,37,'#1a2932',null,0);
  for(const [x,y,w]of s.floor){
    fade(c,x,y,w,420-y,['#563727','#91583e','#322f2f'],false);
    for(let j=6;j<w-3;j+=11)line(c,x+j,y+4,x+j,416,'#37212099',4);
    for(let j=y;j<420;j+=59)rect(c,x,j,w,6,'#34373a','#9a6946',1);
    line(c,x,y,x+w,y,gold,5);
  }
  for(const [x,y,w]of s.roof){
    rect(c,x,57,w,y-57,'#273946','#4b626b',1);
    for(let j=y-23;j>71;j-=29)line(c,x+6,j,x+w-6,j-21,'#182739',9);
    for(let j=4;j<w-8;j+=17)line(c,x+j,y,x+j+9,y-11,gold,5);
    circle(c,x+w/2,y-23,5,Math.cos(t*5)>0?red:'#813b25');
  }
  for(let i=0;i<38;i++){
    const x=24+i*20,y=(230*i+58*t)%390+42;
    line(c,x,y,x-5,y+13,'#ffeccf40',1.4);
  }
  dock(c,73);dock(c,754);label(c,696,313,110,'出口');
}
export function hoist(api){
  const d=api.data,keys=new Set();
  let vx=0,vy=0,sway=0,ds=0,held=-1,pick=false,goal=null,impact=0,save=0;
  function start(i){
    d.i=i;d.x=73;d.y=382;
    vx=vy=sway=ds=0;goal=null;pick=false;held=-1;keys.clear();
  }
  if(!Number.isInteger(d.i))start(0);
  const docked=()=>d.x>722&&d.y>366&&Math.hypot(vx,vy)<33;
  function blocked(x,y){
    const s=sheds[d.i];
    return s.floor.some(([l,t,w])=>x+32>l&&x-32<l+w&&y+29>t)
      ||s.roof.some(([l,t,w])=>x+32>l&&x-32<l+w&&y-28<t);
  }
  function proceed(){
    if(!docked()){alert(api,'將吊籃降至右下綠線，放開控制鍵煞停。');return;}
    if(d.i===2){d.choice=true;goal=null;keys.clear();change(api);return;}
    start(d.i+1);complete(api,'工人已經落地，切換下一座卸貨棚。');
  }
  function target(x,y){goal=[clamp(x,62,765),clamp(y,106,383)];}
  return {
    tick(dt){
      if(d.choice)return;
      const active=i=>Number(held===i||controlKeys[i].some(k=>keys.has(k)));
      const dx=goal?clamp((goal[0]-d.x)*5,-154,154):(active(1)-active(0))*154;
      const dy=goal?clamp((goal[1]-d.y)*5,-125,125):(active(3)-active(2))*125;
      const k=1-Math.exp(-dt*9),ax=(dx-vx)*k;
      vx+=ax;vy+=(dy-vy)*k;
      const oldX=d.x,oldY=d.y;
      const x=clamp(d.x+vx*dt,62,765),y=clamp(d.y+vy*dt,106,383);
      if(blocked(x,d.y)){vx=0;impact=.35;}else d.x=x;
      if(blocked(d.x,y)){vy=0;impact=.35;}else d.y=y;
      if(x===62||x===765)vx=0;
      if(y===106||y===383)vy=0;
      if(impact>0)impact-=dt;
      ds+=(-sway*48-ds*4.4)*dt-ax*.65;
      sway=clamp(sway+ds*dt,-16,16);
      if(goal&&Math.hypot(goal[0]-d.x,goal[1]-d.y)<1&&!blocked(...goal)){
        [d.x,d.y]=goal;vx=vy=0;goal=null;
      }
      if(oldX!==d.x||oldY!==d.y)save+=dt;
      if(save>.4||save>0&&Math.hypot(vx,vy)<1){save=0;api.save();}
    },
    draw(c,t){
      const s=sheds[d.i],x=d.x,y=d.y;
      warehouse(c,s,t);
      if(goal)circle(c,...goal,14,'#19394855',ice,3);
      rect(c,x-sway-37,34,74,48,'#bc8031',ink,4);
      for(const a of [-23,23]){circle(c,x-sway+a,48,9,ink,grey);line(c,x-sway+a,81,x+a,y-25,ink,3);}
      c.save();c.translate(x,y);c.rotate(sway*.006);
      rect(c,-32,-28,64,57,'#162c3a',impact>0?red:gold,3);
      for(const a of [-12,12]){
        circle(c,a,-12,7,'#c09a73');
        rect(c,a-9,-20,18,6,gold,null,4);rect(c,a-8,-5,16,24,'#94c9cb',null,4);
      }
      rect(c,-32,10,64,18,'#b87931',gold,3);
      line(c,-31,2,31,2,gold,3);c.restore();
      if(!d.choice){
        for(let i=0;i<4;i++)button(c,controls[i],20+199*i,466,188,54,held===i);
        side(c,d.i,3,s.title,['點選空位設定停靠點。','避開吊架與貨堆，繞至','右下方出口的綠線。','也可長按下方按鈕，','或用方向鍵移動。']);
        label(c,858,332,307,docked()?'已停穩':impact>0?'前方受阻，請繞行':'載人吊籃',impact>0?red:ice);
        action(c,1,'吊籃回到起點');
        action(c,0,'打開吊籃',true,!docked());
      }else{
        side(c,2,3,'電工的去向',['電工已經脫困。','他能切斷棧橋轉播台，','讓獵犬失去你的蹤跡。','也能護送同伴去機庫，','多一名救援人員。']);
        action(c,1,'護送同伴去機庫');action(c,0,'遠端切斷轉播台',true);
      }
    },
    pointer(type,x,y){
      if(d.choice){
        if(type==='down'&&pressed(x,y,0))api.finish('電工切斷轉播台，獵犬無法繼續追蹤。',{relayOff:true,traceLift:true});
        if(type==='down'&&pressed(x,y,1))api.finish('電工會帶人前往第七機庫。',{traceLift:true,traceRiders:(api.story.traceRiders||0)+1});
        return;
      }
      if(type==='cancel'||type==='up'){held=-1;pick=false;if(type==='cancel')goal=null;api.save();return;}
      if(type==='down'){
        if(pressed(x,y,0)){proceed();return;}
        if(pressed(x,y,1)){start(d.i);change(api);return;}
        for(let i=0;i<4;i++)if(hit(x,y,20+199*i,466,188,54)){held=i;goal=null;return;}
        pick=hit(x,y,10,10,807,446);
      }
      if(pick)target(x,y);
    },
    key(code,down){
      if(d.choice)return;
      if(code==='Enter'&&down){proceed();return;}
      if(!controlKeys.some(pair=>pair.includes(code)))return;
      if(down){keys.add(code);goal=null;}else keys.delete(code);
    },
    hint(){
      if(d.choice)return '已接到三名救護員時，機庫支援已就緒，可以請電工處理轉播台。';
      const s=sheds[d.i],next=[...s.floor,...s.roof].sort((a,b)=>a[0]-b[0]).find(([x,,w])=>x+w+32>d.x);
      if(!next)return '點右下方出口的綠線，吊籃會自動靠近。';
      return s.floor.includes(next)?'上升到貨堆上方，保持高度向右。':'降到吊架下方，再向右走。';
    }
  };
}

const spans=[
  {name:'西端接縫',solution:[2,1,3,4],start:[4,3,1,2]},
  {name:'中央支架',solution:[6,3,1,5,4,2],start:[3,2,5,1,4,6]},
  {name:'東端橋面',solution:[3,5,2,4,1,6],start:[2,4,6,3,5,1]}
];
function torque(weights,k){
  const n=weights.length/2;
  let sum=0;
  for(let i=0;i<n;i++)sum+=weights[k*n+i]*(i+1);
  return sum;
}
function bridgeView(c,d,t){
  const goal=spans[d.i].solution;
  fade(c,12,10,806,315,['#334655','#97674d','#ffc176','#4c6166']);
  circle(c,649,109,41,'#ffd59d');
  for(let i=0;i<33;i++){
    const h=40+i*31%48;rect(c,12+i*24,228-h,23,h,'#3c4447',null,0);
    for(let j=0;j<3;j++)rect(c,15+i*24,236-h+8*j,7,3,'#d19d65',null,1);
  }
  fade(c,12,218,806,104,['#4a514c','#23343d']);
  for(let i=0;i<45;i++){
    const x=18+713*((i*.617+t*.021)%1),y=225+i*13%90;
    line(c,x,y,x+30*Math.sin(1+i),y,'#e2cc943b',2);
  }
  for(let i=0;i<2;i++){
    const target=torque(goal,i),value=torque(d.masses,i),diff=value-target;
    const x=i?731:98;
    for(const a of [-16,16])line(c,x+a,78,x+a,232,ink,13);
    line(c,x,68,x,166,ink,21);
    line(c,x-38,77,x+38,77,gold,6);
    c.save();c.translate(x,179);c.scale(i?-1:1,1);c.rotate(clamp(-.019*diff,-.24,.22));
    rect(c,-78,-11,391,23,'#253746','#111c25',1);
    for(let j=0;j<15;j++)line(c,19*j,-8,19*j+14,8,'#94a1a4',3);
    line(c,-66,-12,311,-12,gold,3);c.restore();
    for(let j=1;j<=4;j++){
      const w=j*57*(i?-1:1);
      line(c,x,82,x+w,168+Math.abs(w)*clamp(-.019*diff,-.24,.22),'#172933',2);
    }
    const col=diff===0?ice:gold;
    label(c,i?439:51,251,340,(i?'東':'西')+'　'+value+' / '+target+(diff===0?'　已平衡':diff>0?'　減少 '+diff:'　增加 '+(-diff)),col);
  }
}
export function span(api){
  const d=api.data;
  let focus=-1,held=null;
  function load(i){d.i=i;d.masses=spans[i].start.slice();focus=-1;}
  if(!d.masses)load(0);
  const balanced=()=>[0,1].every(i=>torque(d.masses,i)===torque(spans[d.i].solution,i));
  const spot=i=>[58+(i>=d.masses.length/2?392:0)+(i%(d.masses.length/2))*121+(d.i===0?60:0),375,105,116];
  const find=(x,y)=>d.masses.findIndex((_,i)=>hit(x,y,...spot(i)));
  function swap(i,j){
    [d.masses[i],d.masses[j]]=[d.masses[j],d.masses[i]];
    focus=-1;change(api);
  }
  function confirm(){
    if(!balanced()){alert(api,'兩側都要達到目標。外側位置的配重影響更大。');return;}
    if(d.i===2){api.finish('三段橋面已校正，跨線橋可以放下。',{traceSpan:true});return;}
    load(d.i+1);complete(api,'橋面已落入支座。繼續校正下一段。');
  }
  return {
    draw(c,t){
      bridgeView(c,d,t);
      const n=d.masses.length/2;
      for(const a of [0,1])rect(c,35+392*a,333,371,180,'#1b3240','#789098',9);
      function mass(i,x,y){
        rect(c,x+3,y+5,105,106,'#071920',null,6);
        rect(c,x,y,105,106,focus===i?'#936132':'#486470',focus===i?gold:'#789396',7);
        line(c,x+7,y+4,x+98,y+4,'#d6e8e6',2);
        for(const a of [12,93])for(const b of [13,93])circle(c,x+a,y+b,4,'#0a2230',grey);
        text(c,String(d.masses[i]),x+52,y+44,42,white,'center',800);
        text(c,'配重',x+52,y+81,22,white,'center');
      }
      d.masses.forEach((_,i)=>{
        const [x,y]=spot(i);
        text(c,'× '+(1+i%n),x+52,355,24,gold,'center');
        if(!held||held.i!==i||!held.moving)mass(i,x,y);
      });
      if(held?.moving)mass(held.i,held.x-52,held.y-53);
      side(c,d.i,3,spans[d.i].name,['拖曳或點兩塊交換。','數字乘上方倍數，再把','同一邊的數字加起來。','讓西、東都剛好達標。','兩邊可以互換配重。']);
      label(c,858,333,307,balanced()?'可以落橋':'例如 4 × 3 算 12',balanced()?ice:gold);
      action(c,1,'重置本段配重');action(c,0,'落下這段橋面',true,!balanced());
    },
    pointer(type,x,y){
      const i=find(x,y);
      if(type==='cancel'){held=null;return;}
      if(type==='down'){
        if(pressed(x,y,0)){confirm();return;}
        if(pressed(x,y,1)){load(d.i);change(api);return;}
        if(i>=0)held={i,x,y,moving:false};
      }else if(held&&type==='move'){held.x=x;held.y=y;held.moving=true;}
      else if(held&&type==='up'){
        const from=held.i;held=null;
        if(i<0)return;
        if(i!==from)swap(from,i);
        else if(focus>=0&&focus!==i)swap(focus,i);
        else {focus=i===focus?-1:i;api.sound('tap');}
      }
    },
    hint(){
      if(balanced())return '兩側已達標，點落橋。';
      const solution=spans[d.i].solution,n=solution.length/2;
      const j=d.masses.findIndex((v,i)=>v!==solution[i]);focus=d.masses.indexOf(solution[j]);
      return '一種可行分配，將黃框配重放到'+(j<n?'西':'東')+'側的 × '+(j%n+1)+'。';
    }
  };
}
