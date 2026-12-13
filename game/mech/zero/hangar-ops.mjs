// 第七機庫的檢修台。各工作保留自己的幾何、進度和復歸方式；救出的維修員與電工能提供校準工具。
import { text, rect, line, button, hit } from './console-art.mjs';
import { disc, clamp, copy } from './relief-kit.mjs';
const ice='#9fe8fc',gold='#ffba60',white='#eff7f7',green='#81ffcb',red='#ff7966',dim='#89a8b9',ink='#09141f';
const tau=2*Math.PI,mod=(v,n)=>(v%n+n)%n;
const center=(c,s,x,y,size,color=white,w=340)=>text(c,s,x,y,size,color,'center',700,w);
const aided=s=>s.engineer||s.traceRiders>=3;
const crew=s=>Number(!!s.engineer)+Number(s.traceRiders>=3)+Number(!!s.trainRescue);
function alloy(c,x,y,w,h,stops,r=5){
  const g=c.createLinearGradient(x,y,x+w*.1,y+h);
  stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
  rect(c,x,y,w,h,g,'#050f17',r);
  line(c,x+r+1,y+1,x+w-r-1,y+1,'#ffffff50',1.4);
}
function screw(c,x,y,r=6){
  disc(c,x,y+1,r+2,'#060c14');disc(c,x,y,r,'#8999a4','#45535f');
  line(c,x-r*.7,y+r*.45,x+r*.7,y-r*.45,'#213147',r*.44);
}
const bezel=['#738795','#344554','#233440','#0e1a24'];
const copper=['#efbd85','#ba6743','#a5583d','#633329'];
const flat=['#364555','#1b2d39','#101c25'];
const letters='ABCDEFGH';
const palette=['#ea935c','#58c6bf','#779fe4','#e6c561','#b499df','#99c57c','#e6809a','#78b9cf'];
function casing(c){
  alloy(c,6,5,818,529,bezel,20);rect(c,20,19,790,502,'#101a23','#6c7983',10);
  for(let i=0;i<33;i++)line(c,26,30+i*15,805,30+i*15,'#96bac30c',1);
  for(const x of [23,807])for(const y of [20,519])screw(c,x,y);
  rect(c,836,6,358,528,'#0e1f2b','#355163',13);
  for(let i=0;i<7;i++)line(c,1101+i*10,19,1109+i*10,32,'#394e58',4);
}
function station(id,encounter,match,title,objective,work){
  return {id,ch:5,encounter,match,title,objective,create(api){
    const d=api.data,s=api.story;
    d.n??=0;d.unit??=work.start(d.n,s);
    let history=[],drag;
    const h={
      get f(){return d.unit;},get n(){return d.n;},s,
      get drag(){return drag;},set drag(v){drag=v;},
      get ok(){return work.check(h.f,h.n);},
      before(){history.push(copy(d.unit));if(history.length>35)history.shift();},
      commit(){api.sound(h.ok?'ok':'tap');api.save();},
      warn(msg){api.note(msg,true);api.sound('error');}
    };
    function undo(){
      drag=null;if(!history.length)return;
      d.unit=history.pop();h.commit();
    }
    function reset(){
      h.before();drag=null;d.unit=work.start(d.n,s);h.commit();
    }
    function accept(){
      if(!h.ok)return;
      if(d.n+1===work.names.length){
        const flags={[id]:true};
        if(id==='inspection'){
          flags.sortieAid={crew:crew(s),charge:1+Number(!!s.diagnostic)+Number(!!s.relayOff||!!s.reliefConvoy)};
        }
        const aid=flags.sortieAid;
        api.finish(work.result+(aid?'　救援班 '+aid.crew+' ／ 電力 '+aid.charge:''),flags);return;
      }
      d.n++;d.unit=work.start(d.n,s);drag=null;history=[];h.commit();
    }
    return {
      draw(c,t){
        casing(c);c.save();c.lineCap='round';c.lineJoin='round';
        work.draw(c,h,t);c.restore();
        const n=work.names.length;
        text(c,'M–07    /    0'+(d.n+1)+'   ·   0'+n,858,34,20,dim);
        text(c,work.names[d.n],858,75,30,white,'left',700,310);
        for(let i=0;i<n;i++)rect(c,858+i*315/n,103,310/n-5,5,i<d.n?green:i===d.n?gold:'#354d59',null,2);
        work.readout(c,h);
        button(c,'撤回',858,384,145,56,false,!history.length);
        button(c,'本段重置',1018,384,150,56);
        const ok=h.ok;
        button(c,ok?(d.n+1===n?work.finish:'裝配下一組  →'):work.status(h),858,452,310,60,ok,!ok);
      },
      pointer(kind,x,y){
        if(kind==='cancel'){drag=null;return;}
        if(kind==='down'){
          if(hit(x,y,858,384,145,56))return undo();
          if(hit(x,y,1018,384,150,56))return reset();
          if(hit(x,y,858,452,310,60))return accept();
        }
        work.input(h,kind,x,y);
      },
      key(k,down){
        if(!down)return;
        if(k==='Enter')accept();
        else if(k==='KeyZ'||k==='Backspace')undo();
        else if(k==='KeyR')reset();
        else work.key?.(h,k);
      },
      hint(){return work.hint(h);}
    };
  }};
}

// 校板上只有鉚釘孔不可佔用。每件板材可獨立轉向，左上定位銷是放置基準。
export const patterns=[
  ['AABB','ACCB','DCCB','DDDD'],
  ['AABBB','AC##B','ACDDB','ECDFF','EEFFF'],
  ['AAABCC','A#BB#C','ADBBEC','DDFFEE','GD#FFE','GGHHHH']
];
function shape(cells,rot){
  let pts=cells;
  for(let k=0;k<rot;k++)pts=pts.map(([x,y])=>[-y,x]);
  const l=Math.min(...pts.map(p=>p[0])),t=Math.min(...pts.map(p=>p[1]));
  return pts.map(([x,y])=>[x-l,y-t]);
}
const pieces=patterns.map(rows=>{
  const parts=[];
  rows.forEach((row,y)=>[...row].forEach((ch,x)=>{
    if(ch!=='#')(parts[letters.indexOf(ch)]??=[]).push([x,y]);
  }));
  return parts;
});
function fit(f,n,i,x,y){
  const slots=new Set();
  for(let j=0;j<f.parts.length;j++)if(j!==i){
    const q=f.parts[j];if(!q.at)continue;
    for(const [dx,dy]of shape(pieces[n][j],q.r))slots.add((q.at[1]+dy)*10+q.at[0]+dx);
  }
  return shape(pieces[n][i],f.parts[i].r).every(([dx,dy])=>{
    const u=x+dx,v=y+dy,ch=patterns[n][v]?.[u];
    return !!ch&&ch!=='#'&&!slots.has(10*v+u);
  });
}
function plate(c,part,k,l,t,p,color,alpha=1){
  c.save();c.globalAlpha=alpha;
  for(const [x,y]of part){
    const a=l+x*p,b=t+y*p;
    alloy(c,a+1,b+1,p-2,p-2,[color,'#344959','#15222a'],5);
    rect(c,a+5,b+5,p-10,p-10,color+'63',null,4);
    if(p>36){screw(c,a+12,b+12,4);screw(c,a+p-12,b+p-12,4);}
  }
  for(const [x,y]of part)for(const [u,v]of [[1,0],[0,1]]){
    if(!part.some(([a,b])=>a===x+u&&b===y+v))continue;
    const cx=l+(x+.5+u*.5)*p,cy=t+(y+.5+v*.5)*p;
    line(c,cx-u*p*.28,cy-v*p*.28,cx+u*p*.28,cy+v*p*.28,color,p*.25);
  }
  if(p>36)center(c,letters[k],l+(part[0][0]+.5)*p,t+(part[0][1]+.5)*p,25);
  c.restore();
}
const size=n=>Math.floor(424/patterns[n].length);
const tray=i=>[505+i%2*144,43+Math.floor(i/2)*105];
function rotate(h){
  const f=h.f,i=f.sel;if(i<0)return;
  h.before();const q=f.parts[i];q.r=(q.r+1)%4;
  if(q.at&&!fit(f,h.n,i,...q.at))q.at=null;
  h.commit();
}
const jig={
  names:['絕緣底座','隔熱襯片','電源接合板'],finish:'控制盤解鎖',
  result:'修復供電控制盤，營房的封鎖已解除。',
  start(n,s){
    const parts=pieces[n].map((p,i)=>({r:1+(i+n)%3,at:null}));
    if(aided(s)&&n>0)parts[0]={r:0,at:[0,0]};
    return {parts,sel:parts.findIndex(q=>!q.at)};
  },
  check:f=>f.parts.every(p=>p.at),
  status:h=>'待嵌入  '+h.f.parts.filter(p=>!p.at).length+'  件',
  draw(c,{f,n,drag}){
    const p=size(n);
    alloy(c,41,40,449,452,bezel,9);
    for(let y=0;y<patterns[n].length;y++)for(let x=0;x<patterns[n].length;x++){
      const l=54+x*p,t=54+y*p;
      rect(c,l,t,p-2,p-2,'#08151c','#394850',3);
      if(patterns[n][y][x]==='#')screw(c,l+p/2,t+p/2,17);
      else{
        line(c,l+p*.35,t+p/2,l+p*.65,t+p/2,'#354955');
        line(c,l+p/2,t+p*.35,l+p/2,t+p*.65,'#354955');
      }
    }
    f.parts.forEach((q,i)=>{
      const [x,y]=tray(i),sel=f.sel===i,part=shape(pieces[n][i],q.r);
      rect(c,x,y,135,96,sel?'#304552':'#162631',sel?gold:'#495c60');
      text(c,letters[i],x+8,y+21,23,palette[i]);
      const w=Math.max(...part.map(a=>a[0]))+1,h=Math.max(...part.map(a=>a[1]))+1;
      const k=Math.min(23,86/h,96/w);
      if(q.at){
        center(c,'已裝',x+75,y+51,23,green);
        plate(c,part,i,54+q.at[0]*p,54+q.at[1]*p,p,palette[i]);
      }else plate(c,part,i,x+82-w*k/2,y+48-h*k/2,k,palette[i]);
    });
    if(drag?.moved&&drag.x<500&&f.sel>=0){
      const q=f.parts[f.sel],x=Math.floor((drag.x-54)/p),y=Math.floor((drag.y-54)/p);
      plate(c,shape(pieces[n][f.sel],q.r),f.sel,54+x*p,54+y*p,p,fit(f,n,f.sel,x,y)?green:red,.76);
    }
    center(c,'定位銷對準板材外框左上角',648,484,20,dim);
  },
  readout(c,h){
    center(c,h.f.sel<0?'控制盤已就位':'選定板材  '+letters[h.f.sel],1013,146,25,ice);
    for(const [i,t]of ['選料後點左側格子，或拖曳','點已裝板材可取回','大螺栓不可覆蓋'].entries())center(c,t,1013,197+i*34,22,white,310);
    button(c,'轉向 90°    ↻',858,302,310,63,false,h.f.sel<0);
  },
  input(h,kind,x,y){
    const {f,n}=h,p=size(n),a=Math.floor((x-54)/p),b=Math.floor((y-54)/p);
    if(kind==='down'){
      if(hit(x,y,858,302,310,63))return rotate(h);
      const i=f.parts.findIndex((q,i)=>hit(x,y,...tray(i),135,96));
      if(i>=0){f.sel=i;h.drag={x,y};return;}
      if(x<54||x>=54+p*patterns[n].length||y<54||y>=54+p*patterns[n].length)return;
      const k=f.parts.findIndex((q,j)=>q.at&&shape(pieces[n][j],q.r).some(([u,v])=>u+q.at[0]===a&&v+q.at[1]===b));
      if(k>=0&&(f.sel<0||f.parts[f.sel].at||!fit(f,n,f.sel,a,b))){h.before();f.sel=k;f.parts[k].at=null;h.commit();return;}
    }else if(kind==='move'&&h.drag){h.drag={x,y,moved:true};return;}
    else if(kind==='up'&&h.drag){h.drag=null;if(x>490)return;}
    else return;
    if(f.sel<0||f.parts[f.sel].at)return;
    if(!fit(f,n,f.sel,a,b))return h.warn('這個角度放不下。換一個位置，或轉動板材。');
    h.before();f.parts[f.sel].at=[a,b];f.sel=f.parts.findIndex(q=>!q.at);h.commit();
  },
  key(h,k){if(k==='Space')rotate(h);},
  hint({f,n}){
    if(f.parts.every(p=>p.at))return '都裝好了，按右下角亮鍵繼續。';
    const i=f.sel>=0&&!f.parts[f.sel].at?f.sel:f.parts.findIndex(p=>!p.at);
    const cells=pieces[n][i],p=f.parts[i];
    const x=Math.min(...cells.map(a=>a[0])),y=Math.min(...cells.map(a=>a[1]));
    return '參考配置　'+letters[i]+' 板轉到 0°，左上角對第 '+(y+1)+' 排第 '+(x+1)+' 格。'+(p.r?'再轉 '+(4-p.r)+' 次。':'');
  }
};

export const stations=[
  station('panelJig','F','在營房解除控制室','工場的最後一套備料','把板材嵌進槽位，讓整塊絕緣框剛好填滿。',jig)
];

// 將交錯的纜索移回導輪。輪緣固定的孔位讓「纜線沒有相交」等同於弦端點不交錯。
const cables=[
  {p:[0,4,2,5,1,3],extra:[[0,2],[0,4]]},
  {p:[0,6,3,2,7,4,1,5],extra:[[1,4],[1,7],[4,7]]},
  {p:[0,4,6,1,8,5,9,7,3,2],extra:[[0,3],[0,8],[3,5],[5,8]]},
];
const ring=(i,N)=>[414+315*Math.sin(i*tau/N),269-202*Math.cos(i*tau/N)];
function tangles(p,n){
  const N=p.length,edges=cables[n].extra.concat(p.map((_,i)=>[i,(i+1)%N]));
  const chords=edges.map(pair=>pair.map(i=>p.indexOf(i)).sort((a,b)=>a-b));
  const crossed=new Set();
  let count=0;
  chords.forEach(([a,b],i)=>{
    for(let j=0;j<i;j++){
      const [u,v]=chords[j];
      if(a<u&&u<b&&b<v||u<a&&a<v&&v<b){crossed.add(i);crossed.add(j);count++;}
    }
  });
  return {chords,crossed,count};
}
function anchor(h,i){return i===0||i===h.f.p.length/2&&aided(h.s)&&h.n===2;}
function swapCable(h,i,j){
  if(i===j||i<0||j<0||anchor(h,i)||anchor(h,j))return;
  h.before();const p=h.f.p;
  [p[i],p[j]]=[p[j],p[i]];
  h.f.sel=-1;h.commit();
}
const cable={
  names:['肩部吊索','腰部平衡索','腳踝的最後一道索扣'],finish:'鬆開拖吊索',
  result:'索扣解除。終於能把蒼焰從拖車上卸下來。',
  start:n=>({p:[...cables[n].p],sel:-1}),
  check:(f,n)=>tangles(f.p,n).count===0,
  status:h=>'仍有 '+tangles(h.f.p,h.n).count+' 處交叉',
  draw(c,h,t){
    const p=h.f.p,N=p.length,{chords,crossed}=tangles(p,h.n);
    for(let i=0;i<3;i++){
      c.beginPath();c.ellipse(414,269,315+i*8,202+i*8,0,0,tau);c.lineWidth=i===1?9:3;c.strokeStyle=i===1?'#71818e':'#142931';c.stroke();
    }
    for(let k=0;k<3;k++){
      alloy(c,292,165+k*83,245,55,flat);
      for(let i=0;i<17;i++)line(c,309+i*13,173+k*83,302+i*13,212+k*83,'#07151c',6);
    }
    chords.forEach(([a,b],j)=>{
      const u=ring(a,N),v=ring(b,N);
      line(c,...u,...v,'#050c12',13);
      line(c,...u,...v,crossed.has(j)?'#aa4532':'#297977',9);
      line(c,...u,...v,crossed.has(j)?'#ff9873':green,3);
    });
    for(let i=0;i<N;i++){
      const [x,y]=ring(i,N),color=anchor(h,i)?gold:h.f.sel===i?white:ice;
      disc(c,x,y,39,'#07121a',h.f.sel===i?gold:'#45637a');
      for(let a=0;a<18;a++){
        const u=a*tau/18;line(c,x+30*Math.sin(u),y+30*Math.cos(u),x+35*Math.sin(u),y+35*Math.cos(u),color+'a0',4);
      }
      disc(c,x,y,24,h.f.sel===i?'#47757e':'#152834',color);
      center(c,p[i]+1,x,y,27,color);
    }
    if(h.drag?.moved)line(c,...ring(h.drag.i,N),h.drag.x,h.drag.y,ice,4);
  },
  readout(c,h){
    center(c,h.ok?'所有纜索已分離':'導輪換位',1013,158,30,h.ok?green:white);
    ['先點一個輪，再點另一個','兩個輪會連同纜索換位','橘色導輪已經固定','紅索不能跟其他纜索交叉'].forEach((s,i)=>center(c,s,1013,217+i*41,23,i===2?gold:i===3?red:white,314));
  },
  input(h,type,x,y){
    const p=h.f.p,N=p.length;
    const i=p.findIndex((_,j)=>{const [u,v]=ring(j,N);return Math.hypot(x-u,y-v)<46;});
    if(type==='down'&&i>=0){
      if(anchor(h,i))return h.warn('橘色導輪已固定，請交換旁邊的導輪。');
      if(h.f.sel>=0&&h.f.sel!==i)return swapCable(h,h.f.sel,i);
      h.f.sel=h.f.sel===i?-1:i;h.drag={i,x,y};
    }else if(type==='move'&&h.drag)h.drag={i:h.drag.i,x,y,moved:true};
    else if(type==='up'&&h.drag){swapCable(h,h.drag.i,i);h.drag=null;}
  },
  hint:h=>'一號輪不動。從它旁邊開始，把相鄰編號排在一起。'
};
stations.push(station('cableRun','G1','鎖住絞盤','拆除牽引纜','交換兩個導輪的位置，讓紅色纜線不再交叉。',cable));

// 軸心的離合器可以分段接合。只記齒位，不以幀數判斷是否校準。
const shafts=[
  {init:[4,6,2],links:[[1,-1,0],[0,1,-1],[0,0,1]]},
  {init:[5,2,7],links:[[1,-1,0],[-1,1,-1],[0,-1,1]]},
  {init:[1,6,5,7],links:[[1,-1,0,1],[0,1,1,0],[1,0,1,-1],[0,0,0,1]]}
];
// 每組用可達的起始偏移，不要求玩家把機構逼近浮點數的零。
export function shaftStart(n){
  const {init,links}=shafts[n];
  return init.map((_,j)=>mod(links.reduce((v,row,i)=>v+row[j]*init[i],0),8));
}
function turn(h,k,dir){
  if(k<0||k>=h.f.slots.length)return;
  h.before();h.f.k=k;
  h.f.slots=h.f.slots.map((v,i)=>mod(v+shafts[h.n].links[k][i]*dir,8));
  h.commit();
}
function gear(c,x,y,r,angle,locked,selected){
  c.save();c.translate(x,y);
  const color=locked?green:selected?gold:ice;
  disc(c,0,0,r+13,'#0b0d10','#69777c');
  for(let i=0;i<8;i++){
    c.rotate(tau/8);line(c,0,-r-9,0,-r+3,i===7?green:'#81909a',i===7?7:3);
  }
  c.rotate(angle*tau/8);
  for(let i=0;i<24;i++){
    c.rotate(tau/24);alloy(c,-7,-r,14,r*.29,bezel,2);
  }
  disc(c,0,0,r*.87,'#31404d','#8e9ba4');disc(c,0,0,r*.72,ink,'#18232c');
  for(let i=0;i<6;i++){
    c.rotate(tau/6);alloy(c,-9,-r*.79,18,r*.69,bezel,2);screw(c,0,-r*.63,4);
  }
  disc(c,0,0,r*.35,'#243542','#8297a2');disc(c,0,0,r*.22,'#061018','#91b8c8');
  line(c,0,-r*.45,0,-r*.92,color,9);
  c.restore();
  line(c,x-8,y-r-23,x,y-r-17,green,4);line(c,x,y-r-17,x+8,y-r-23,green,4);
}
const shaft={
  names:['輔助泵同步','反向連桿','主軸重合'],finish:'分離牽引軸',
  result:'同步完成。牽引機已脫開，北門可以通行。',
  start:n=>({slots:shaftStart(n),k:0}),
  check:f=>f.slots.every(v=>v===0),
  status:h=>'還有 '+h.f.slots.filter(Boolean).length+' 根軸未校正',
  draw(c,h){
    const slots=h.f.slots,N=slots.length,w=756/N;
    alloy(c,30,194,769,81,bezel,10);
    for(let i=0;i<7;i++)line(c,40,202+i*10,784,202+i*10,'#080f18aa',3);
    slots.forEach((v,i)=>{
      const x=36+w*(i+.5),sel=i===h.f.k;
      center(c,'軸 '+letters[i]+'   '+v+' / 8',x,65,25,!v?green:sel?gold:white);
      gear(c,x,230,Math.min(96,w*.39),v,!v,sel);
      const delta=shafts[h.n].links[h.f.k][i];
      center(c,delta<0?'逆轉':delta>0?'順轉':'空檔',x,370,22,delta?gold:dim);
      button(c,'−',x-w*.42,408,w*.37,72);
      button(c,'＋',x+w*.05,408,w*.37,72,sel);
    });
  },
  readout(c,h){
    center(c,'選取軸  '+letters[h.f.k],1013,157,28,gold);
    ['先點齒輪，查看連動方向','按 ＋ 順轉、按 − 反轉','每八格轉一圈','全部對齊上方綠色標記'].forEach((s,i)=>center(c,s,1013,210+40*i,22,i===3?green:white,309));
  },
  input(h,type,x,y){
    if(type!=='down'||x<36||x>=792)return;
    const w=756/h.f.slots.length,i=Math.floor((x-36)/w);
    if(y>=408&&y<480)turn(h,i,x<36+w*(i+.5)?-1:1);
    else h.f.k=i;
  },
  key(h,k){
    if(k==='ArrowRight'||k==='ArrowLeft')turn(h,h.f.k,k==='ArrowRight'?1:-1);
    if(/^Digit[1-4]$/.test(k)&&+k[5]<=h.f.slots.length)h.f.k=+k[5]-1;
  },
  hint(h){
    // 最短的下一步用反向搜尋求出；遇到無解的手動輸入也可直接復歸。
    const links=shafts[h.n].links,queue=[[h.f.slots,null]],seen=new Set();
    for(const [v,action]of queue){
      if(!v.some(Boolean))return action||'所有軸心已到定位。';
      for(let i=0;i<links.length;i++)for(const d of [1,-1]){
        const q=v.map((z,j)=>mod(z+links[i][j]*d,8)),id=q.join('');
        if(seen.has(id))continue;
        seen.add(id);queue.push([q,action||'建議先轉動 '+letters[i]+' 軸，按一次「'+(d>0?'＋':'−')+'」。']);
      }
    }
    return '用本段重置復原連桿。';
  }
};
stations.push(station('driveShaft','G3','鬆開東側牽引軸','牽引軸校準','點選齒輪查看連動方向，讓所有指針對準十二點。',shaft));

// 白色監測窗只讀上下左右。各盤都能由局部讀數逐步排除，無須猜測或反覆試錯。
export const breakers=[
  [6,4,[7,21,4,16,12,11]],
  [7,5,[28,14,34,18,8,22,30,4,24]],
  [8,6,[34,36,27,20,32,6,41,2,31,9,38,15]]
].map(([w,h,failed])=>{
  const windows=[],cells=[],size=Math.floor(450/h),left=415-size*w/2;
  for(let i=0;i<w*h;i++){
    const x=i%w,y=Math.floor(i/w);
    if((x+y)%2===0)cells.push(i);
    else{
      const sides=[x?i-1:-1,x<w-1?i+1:-1,i-w,i+w].filter(j=>j>=0&&j<w*h);
      windows.push({i,sides,count:sides.filter(k=>failed.includes(k)).length});
    }
  }
  return {w,h,failed,windows,cells,size,left};
});
function reading(f,{sides,count}){
  const open=sides.filter(k=>!f.set[k]),left=count-sides.filter(k=>f.set[k]===1).length;
  return {open,left,bad:left<0||left>open.length};
}
function statusOf(f,n){
  return breakers[n].windows.every(w=>{const r=reading(f,w);return !r.open.length&&!r.bad;});
}
function mark(h,i){
  const f=h.f;if(f.lock.includes(i))return;
  h.before();f.set[i]=f.set[i]===f.mode?0:f.mode;h.commit();
}
const breaker={
  names:['升降台供電','備援冷卻','胸甲維修橋'],finish:'閉合斷路器',
  result:'三路供電正常。維修電池接入蒼焰，出擊時可補充能量。',
  start(n,s){
    const {cells,failed}=breakers[n],set={},lock=aided(s)?cells.slice(0,n+2):[];
    for(const i of lock)set[i]=failed.includes(i)?1:2;
    return {set,lock,mode:1};
  },
  check:statusOf,
  status:({n,f})=>'未檢測　'+breakers[n].cells.filter(j=>!f.set[j]).length,
  draw(c,{f,n}){
    const {cells,windows,size:p,left:l,w,h}=breakers[n];
    alloy(c,l-12,29,p*w+24,p*h+25,bezel);
    for(const i of cells){
      const x=l+(i%w)*p,y=42+Math.floor(i/w)*p,k=f.set[i];
      const col=k===1?gold:k===2?green:'#acc1cb';
      alloy(c,x+2,y+2,p-5,p-5,flat);
      for(const z of [.21,.79])screw(c,x+p*z,y+p*.2,4);
      rect(c,x+p*.25,y+p*.17,p*.5,p*.49,ink,'#496677',3);
      rect(c,x+p*.3,y+p*(k===1?.2:k===2?.43:.32),p*.4,p*.19,col,'#708797',4);
      center(c,k===1?'切離':k===2?'接通':'？',x+p*.5,y+p*.8,Math.min(23,p*.275),col);
      if(f.lock.includes(i))line(c,x+p*.1,y+p*.09,x+p*.9,y+p*.09,ice,4);
    }
    for(const window of windows){
      const {i,count}=window,r=reading(f,window),x=l+(i%w+.5)*p,y=42+(Math.floor(i/w)+.5)*p;
      const col=r.bad?red:r.open.length?white:green;
      rect(c,x-p*.47,y-p*.47,p*.94,p*.94,r.bad?'#491e18':'#091825',col+'6e',5);
      for(const k of window.sides){
        const dx=clamp(k-i,-1,1)*(Math.abs(k-i)===1?1:0),dy=Math.trunc((k-i)/w);
        line(c,x+dx*p*.29,y+dy*p*.29,x+dx*p*.4,y+dy*p*.4,f.set[k]===1?gold:f.set[k]===2?green:'#557586',4);
      }
      center(c,count,x,y,Math.min(p*.47,39),col);
    }
  },
  readout(c,h){
    const f=h.f;
    button(c,'切離',858,139,146,56,f.mode===1);
    button(c,'接通',1015,139,153,56,f.mode===2);
    ['數字是上下左右故障總數','故障切離，正常接通','紅色讀數代表設定矛盾',f.lock.length?'藍線是電工預檢，不可改':'再次點選可清除標記'].forEach((s,i)=>center(c,s,1013,226+i*38,22,i===2?red:white,309));
  },
  input(h,type,x,y){
    if(type!=='down')return;
    if(hit(x,y,858,139,310,56)){h.f.mode=x<1010?1:2;return;}
    const {w,h:depth,cells,size,left}=breakers[h.n],u=Math.floor((x-left)/size),v=Math.floor((y-42)/size);
    if(u>=0&&u<w&&v>=0&&v<depth&&cells.includes(u+v*w))mark(h,u+v*w);
  },
  hint({n,f}){
    const {w,cells,failed,windows}=breakers[n],loc=i=>'第 '+(Math.floor(i/w)+1)+' 排第 '+(i%w+1)+' 格';
    const wrong=cells.find(k=>f.set[k]&&(f.set[k]===1)!==failed.includes(k));
    if(wrong!==undefined)return loc(wrong)+' 的繼電器需要重新檢查。';
    for(const win of windows){
      const {open,left}=reading(f,win);
      if(open.length&&(left===0||left===open.length))return loc(win.i)+' 旁邊剩餘的開關都要'+(left?'切離':'接通')+'。';
    }
    return '各迴路一致，可以繼續送電。';
  }
};
stations.push(station('diagnostic','G3','使西側斷路器復歸','找出短路的分支','切離故障迴路。每個數字記錄相鄰四方的故障數。',breaker));

// 雙節檢修臂。從基座與肘軸的真實角度解出末端位置，轉動時工具和兩節臂一起運動。
const arms=[
  [[-38,78],[27,61],[8,103]],
  [[-61,57],[-21,113],[4,61],[15,119]],
  [[16,78],[-47,59],[-77,105],[8,117],[-9,70]]
];
const limits=[[-82,38],[40,130]];
export function reach(a,b){
  const arc=(deg,r)=>[Math.sin(deg*tau/360)*r,-Math.cos(deg*tau/360)*r];
  const l=arc(a,194),r=arc(a+b,176);
  return [[390+l[0],470+l[1]],[390+l[0]+r[0],470+l[1]+r[1]]];
}
function capsule(c,x,y,u,v,w){
  c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));
  const d=Math.hypot(u-x,v-y);
  alloy(c,0,-w/2,d,w,bezel,7);
  for(const f of [-1,1]){
    alloy(c,14,f*w*.32-4,d-22,8,['#b6c3c8','#25303a','#9dadb8'],3);
    rect(c,d*.13,f*w*.32-4,d*.34,8,'#774532','#392522',1);
  }
  alloy(c,d*.29,-w*.23,d*.4,w*.46,copper);
  for(let i=0;i<6;i++)line(c,d*(.34+i*.05),-5,d*(.34+i*.05)-4,5,ink,3);
  c.restore();
}
function wrist(c,x,y,r){
  disc(c,x+2,y+5,r+4,'#0007');disc(c,x,y,r,'#253846','#9fb0b4');
  disc(c,x,y,r*.71,'#080e16','#587683');
  for(let i=0;i<6;i++)screw(c,x+Math.cos(i*tau/6)*r*.85,y+Math.sin(i*tau/6)*r*.85,3);
  disc(c,x,y,r*.44,'#455464',ice);
}
function atWork(h){
  const {n,f}=h,next=arms[n][f.done];
  if(!next)return true;
  const [x,y]=reach(...next)[1],[u,v]=reach(...f.angles)[1];
  return Math.hypot(x-u,y-v)<(aided(h.s)?23:17);
}
function ratchet(h,i,delta){
  if(h.ok)return;
  h.before();const a=h.f.angles;
  a[i]=clamp(a[i]+delta,...limits[i]);h.commit();
}
function latch(h){
  if(!atWork(h)||h.ok)return h.warn('讓機械臂的光點落在閃動的插座內。');
  h.before();h.f.done++;h.commit();
}
const arm={
  names:['鎖定升降台','接通液壓鉗','解開最後一道鎖'],finish:'升到駕駛艙',
  result:'檢修橋接合。沿著平台的燈走到蒼焰胸前，用隼的金鑰啟動。',
  start:()=>({angles:[-67,123],done:0}),check:(f,n)=>f.done===arms[n].length,
  status:h=>h.f.done+' ／ '+arms[h.n].length+'  個接點',
  draw(c,h,t){
    const {n,f}=h;
    for(let i=0;i<8;i++){
      const x=40+i*94;
      alloy(c,x,37,91,468,flat);
      for(let j=0;j<13;j++)line(c,x+16,64+j*34,x+75,64+j*34,'#0b1622',5);
      for(const y of [49,490])screw(c,x+11,y,5);
    }
    const [elbow,tip]=reach(...f.angles);
    arms[n].forEach((pair,i)=>{
      const [x,y]=reach(...pair)[1],active=i===f.done,col=i<f.done?green:active?gold:dim;
      disc(c,x,y,24,'#0b1820',col);
      center(c,i<f.done?'✓':i+1,x,y,24,col);
      if(active){
        c.beginPath();c.arc(x,y,32+4*Math.sin(t*6),0,tau);c.lineWidth=3;c.strokeStyle=atWork(h)?green:gold;c.stroke();
      }
    });
    capsule(c,390,470,...elbow,56);capsule(c,...elbow,...tip,41);
    wrist(c,390,470,42);wrist(c,...elbow,29);
    const color=atWork(h)?green:ice;
    disc(c,...tip,15,'#102530',color);disc(c,...tip,5,color);
    if(!h.ok){
      const [x,y]=reach(...arms[n][f.done])[1];
      c.setLineDash([7,8]);line(c,...tip,x,y,'#fac682bc',2);c.setLineDash([]);
      c.beginPath();c.arc(x,y,21,0,tau);c.lineWidth=3;c.strokeStyle=atWork(h)?green:gold;c.stroke();
    }
  },
  readout(c,h){
    for(let i=0;i<2;i++){
      const y=171+102*i,a=h.f.angles[i],[lo,hi]=limits[i];
      text(c,i?'肘軸　← →':'基座　A D',865,y-35,22,ice);
      text(c,a+'°',1163,y-35,23,white,'right');
      button(c,'−',857,y-12,52,53);button(c,'＋',1110,y-12,59,53);
      line(c,924,y+15,1096,y+15,'#5a707a',9);
      disc(c,924+172*(a-lo)/(hi-lo),y+15,13,ice,ink);
    }
    button(c,atWork(h)?'接合　空白鍵':'對準閃動插座',858,324,310,50,atWork(h),!atWork(h));
  },
  input(h,type,x,y){
    if(h.ok)return;
    if(type==='down'){
      if(hit(x,y,858,324,310,50))return latch(h);
      for(let i=0;i<2;i++){
        const row=159+102*i;
        if(hit(x,y,857,row,52,53))return ratchet(h,i,-2);
        if(hit(x,y,1110,row,59,53))return ratchet(h,i,2);
        if(hit(x,y,910,row,199,53)){h.before();h.drag={i};break;}
      }
    }
    if(h.drag){
      const i=h.drag.i,[lo,hi]=limits[i];
      h.f.angles[i]=Math.round(lo+(hi-lo)*clamp((x-924)/172,0,1));
      if(type==='up'){h.drag=null;h.commit();}
    }
  },
  key(h,k){
    if(k==='Space')latch(h);
    else if(['KeyA','KeyD','ArrowRight','ArrowLeft'].includes(k))ratchet(h,k.startsWith('Key')?0:1,k==='KeyA'||k==='ArrowLeft'?-2:2);
  },
  hint(h){
    const [a,b]=arms[h.n][h.f.done]||[];
    return h.ok?'接合成功。啟動升降機。':'先拖動滑桿，再用加減鍵微調。基座約 '+a+'°，肘軸約 '+b+'°。';
  }
};
stations.push(station('inspection','G4','啟動升降台','胸甲維修臂','拖曳兩道滑桿調整機械臂，依序對接閃動的插座。',arm));
