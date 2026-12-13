// 隼的轉送記錄。只有玩家放下紙片、選好關聯或停止調音時才保存，不逐幀寫入。
import { action, alert, change, circle, clamp, complete, fade, gold, grey, hit, ice, ink, label, line, pressed, rect, red, side, text, white } from './trace-ink.mjs';

const sheets=[
  {name:'車輛出勤單',date:'17:36',n:3,order:[-4,1,6,-2,5,3],stage:'找到出勤車號',
    rows:[['救護車','東庫 12 號'],['目的地','北野臨時站'],['隨車人員','駕駛員 1 名'],['交班備註','回程無乘客']],clue:'東庫 12 號只載器材。'},
  {name:'隨車物品清冊',date:'18:02',n:4,order:[-5,8,2,7,1,-6,-4,3],stage:'核對車上物品',
    rows:[['車輛','東庫 12 號'],['封條編號','K–42'],['交接內容','摺疊擔架 2 副'],['備註','床位保留至夜班']],clue:'封條 K–42 沒有拆過。'},
  {name:'病患轉送簽收單',date:'18:15',n:3,order:[6,-3,9,8,-7,1,2,5,-4],stage:'確認簽收人',
    rows:[['來源','市立醫院'],['轉送編號','K–42'],['擬轉送者','飛行班　隼'],['接收人簽名','']],clue:'簽收欄空白，隼沒上山。'}
];
const paperX=26,paperY=27,paperW=780,paperH=480;
function receipt(c,p){
  const w=paperW,h=paperH;
  fade(c,0,0,w,h,['#b9ac93','#f9f2d7','#e6d5a9','#fbf4d8'],false);
  for(let i=0;i<117;i++){
    const x=(i*383.614)%w,y=(i*i*72.133)%h;
    line(c,x,y,x+13,y+1,'#6e553014',1);
  }
  for(let i=0;i<15;i++)circle(c,14,17+i*32,5,'#746958','#eadcbf',2);
  const color='#244250';
  rect(c,34,18,w-57,445,'#d3cab013',color,3);
  rect(c,35,19,721,59,color,null,1);
  text(c,'神戶　　北區聯合接應處',55,49,28,white);
  text(c,'夜班　／　'+p.date,728,49,25,'#e1e3c9','right');
  text(c,p.name,390,123,39,color,'center',800);
  for(let i=0;i<4;i++){
    const y=162+i*62;
    line(c,35,y,756,y,color,1.5);
    line(c,246,y,246,y+62,color,1.5);
    text(c,p.rows[i][0],65,y+32,27,color);
    text(c,p.rows[i][1],270,y+32,30,'#194378','left',650,452);
  }
  line(c,35,410,755,410,color,1.3);
  text(c,'正本留存　　複寫聯送交市立醫院',58,437,23,color);
  c.save();c.translate(659,161);c.rotate(-.17);
  for(const r of [50,44])circle(c,0,0,r,'#0000','#a94735b8',2);
  text(c,'存根',0,0,28,'#a94735','center',750);
  c.restore();
}
function torn(c,col,row,n,m,w,h){
  // 每道撕痕在相鄰兩片上共用同一條邊，轉正後才會吻合。
  c.beginPath();c.moveTo(0,0);
  function edge(x,y,dx,dy,seed,outer,reverse){
    for(let j=1;j<=21;j++){
      const k=reverse?21-j:j;
      const a=outer||j===21?0:Math.sin(seed*17+k*4.4)*4.2+Math.sin(k*1.18+seed)*3;
      c.lineTo(x+j*dx/21+(dy?a:0),y+j*dy/21+(dx?a:0));
    }
  }
  edge(0,0,w,0,row*9+col,row===0,false);
  edge(w,0,0,h,col*5+row+14,col===n-1,false);
  edge(w,h,-w,0,row*9+9+col,row===m-1,true);
  edge(0,h,0,-h,col*5+row+9,col===0,true);c.closePath();
}
export function paper(api){
  const d=api.data;
  let focus=-1,held=null,cached=null,verified=false;
  if(!d.tiles){d.i=0;d.tiles=[...sheets[0].order];}
  const correct=()=>d.tiles.every((v,j)=>v===j+1);
  const at=(x,y)=>{
    if(!hit(x,y,paperX,paperY,paperW-.01,paperH-.01))return -1;
    const n=sheets[d.i].n;
    return Math.floor((x-paperX)*n/paperW)+n*Math.floor((y-paperY)*d.tiles.length/n/paperH);
  };
  function check(){
    verified=true;
    if(!correct()){alert(api,'綠角是正確位置，對照印章和撕痕重排。');return;}
    if(d.i===2){api.finish('確認出勤車號和空白簽收欄。',{traceSlip:'K42'});return;}
    const clue=sheets[d.i].clue;
    focus=-1;verified=false;cached=null;
    d.i++;d.tiles=[...sheets[d.i].order];complete(api,clue);
  }
  function swap(i,j){
    [d.tiles[i],d.tiles[j]]=[d.tiles[j],d.tiles[i]];
    focus=-1;change(api);
  }
  return {
    draw(c){
      const p=sheets[d.i],n=p.n,m=d.tiles.length/n,w=paperW/n,h=paperH/m;
      fade(c,6,8,818,522,['#514038','#241e1c','#372c27']);
      for(let k=0;k<18;k++)line(c,6,k*30+15,820,k*30+32,'#151d2422',2);
      if(!cached&&typeof document!=='undefined'){
        cached=document.createElement('canvas');cached.width=paperW;cached.height=paperH;
        receipt(cached.getContext('2d'),p);
      }
      function tile(j,x,y,s){
        const v=d.tiles[j],index=Math.abs(v)-1,row=Math.floor(index/n),col=index%n;
        c.save();c.translate(x,y);c.scale(s,s);if(v<0)c.rotate(Math.PI);
        c.translate(-w/2,-h/2);torn(c,col,row,n,m,w,h);
        c.save();c.clip();
        if(cached)c.drawImage(cached,-col*w,-row*h);
        else {c.translate(-col*w,-row*h);receipt(c,p);}
        c.restore();
        c.strokeStyle=j===focus?'#ffb44e':'#a18d72';c.lineWidth=j===focus?5:1;c.stroke();c.restore();
        if(verified&&v===j+1)circle(c,x-w*.414,y-h*.39,9,'#14745b',white,2);
      }
      for(let j=0;j<d.tiles.length;j++){
        if(j===held?.i&&held.moved)continue;
        tile(j,paperX+(j%n+.5)*w,paperY+(Math.floor(j/n)+.5)*h,correct()?1:.93);
      }
      if(held?.moved)tile(held.i,held.x,held.y,.97);
      side(c,d.i,3,p.name,[p.stage,'拖曳兩片交換位置。','點一片，再點另一片','也可以交換。','連點同一片可轉正。'],gold);
      text(c,correct()?p.clue:'注意章印、時間和頁框。',859,365,23,correct()?ice:grey,'left',600,306);
      action(c,1,'旋轉選取的紙片',false,focus<0);
      action(c,0,correct()?(d.i===2?'回報白鷺':'檢視下一份資料'):'核對接縫',true);
    },
    pointer(type,x,y){
      const i=at(x,y);
      if(type==='cancel'){held=null;return;}
      if(type==='down'){
        if(pressed(x,y,0)){check();return;}
        if(pressed(x,y,1)&&focus>=0){d.tiles[focus]*=-1;focus=-1;change(api);return;}
        if(i>=0)held={i,x,y,x0:x,y0:y,moved:false};
      }else if(held&&type==='move'){
        held.moved||=Math.hypot(x-held.x0,y-held.y0)>12;held.x=x;held.y=y;
      }else if(type==='up'&&held){
        const from=held.i;held=null;
        if(i<0)return;
        if(i!==from)swap(from,i);
        else if(focus===i){d.tiles[i]*=-1;focus=-1;change(api);}
        else if(focus>=0)swap(focus,i);
        else {focus=i;api.sound('tap');}
      }
    },
    hint(){
      verified=true;
      const i=d.tiles.findIndex((v,j)=>v!==j+1),j=d.tiles.findIndex(v=>Math.abs(v)===i+1);
      if(i<0)return '接縫都吻合了，核對後查看下一頁。';
      focus=j;
      const n=sheets[d.i].n;
      return i===j?'選取的這張上下顛倒，再點一次轉正。':'選取的這張放到第 '+(Math.floor(i/n)+1)+' 排、第 '+(i%n+1)+' 格。';
    }
  };
}

// 三本紀錄故意出現重複的車號、值班人和時間。只有同一列的兩個欄位都接得起來才算完整。
const runs=[
  {title:'失蹤的擔架',clue:'東庫 12 號在 18:02 出勤',headers:['出勤車　／　封條','封條　／　運單','運單　／　接收處'],
    a:['08   17:25｜J13','12   18:02｜K42','09   18:02｜K24','12   17:46｜L08'],
    b:['L08｜交班  204','K24｜交班  251','J13｜交班  208','K42｜交班  215'],
    c:['215｜器材庫','251｜東側病房','208｜急診室','204｜接應區'],answer:'130',detail:'215 號只交到器材庫。'},
  {title:'消失的掛號人',clue:'追查飛行班的綠色手環',headers:['來源　／　手環','手環　／　掛號','掛號　／　病棟'],
    a:['地勤　綠｜19','飛行　白｜27','飛行　綠｜71','急診　白｜17','飛行　藍｜91'],
    b:['27｜22 號','71｜62 號','91｜98 號','19｜26 號','17｜89 號'],
    c:['26 號｜西棟','89 號｜南棟','98 號｜南棟','62 號｜北棟','22 號｜北棟'],answer:'213',detail:'夜班紀錄，北棟 62 號。'},
  {title:'重複床位',clue:'62 號的夜班紀錄在哪裡？',headers:['掛號　／　交班人','交班人　／　時間','時間　／　處理'],
    a:['62　早｜青木','26　夜｜林','26　早｜深田','89　夜｜川村','62　夜｜北原'],
    b:['北原｜22:05','林｜22:50','川村｜20:32','青木｜08:05','深田｜06:40'],
    c:['06:40｜轉病房','22:50｜撤銷','22:05｜留床','20:32｜出院','08:05｜待轉'],answer:'402',detail:'床位沒撤銷，往回查錄音。'}
];
export function ward(api){
  const d=api.data;
  if(!d.links){d.i=0;d.links=[-1,-1,-1];}
  let drag=null,wrong=-1;
  const cols=[38,304,570],pos=(i,j)=>[cols[i],110+j*80];
  function select(i,j){
    d.links[i]=j;wrong=-1;change(api);
  }
  function confirm(){
    const r=runs[d.i];
    wrong=d.links.findIndex((row,i)=>row!==+r.answer[i]);
    if(wrong>=0){alert(api,'紅框的資料與上一條線索對不上。');return;}
    if(d.i===2){api.finish('62 號病床沒有撤銷，交班時間 22:05。',{tracePatient:62});return;}
    d.i++;d.links=[-1,-1,-1];complete(api,r.detail);
  }
  function itemAt(x,y){
    for(let i=0;i<3;i++)for(let j=0;j<runs[d.i].a.length;j++)if(hit(x,y,...pos(i,j),218,64))return [i,j];
  }
  return {
    draw(c){
      const r=runs[d.i],all=d.links.every(j=>j>=0);
      fade(c,9,10,810,520,['#173848','#17232c']);
      for(let i=0;i<14;i++)line(c,10,10+i*40,818,10+i*40,'#44677544',1);
      for(let i=0;i<3;i++){
        const x=cols[i];
        rect(c,x,38,218,56,'#31556b','#598594',3);rect(c,x+6,25,95,22,'#31556b',null,4);
        text(c,r.headers[i],x+109,66,23,white,'center',650,204);
        for(let j=0;j<r.a.length;j++){
          const [,y]=pos(i,j),on=d.links[i]===j,col=on?wrong===i?red:gold:grey;
          rect(c,x+4,y+5,218,64,'#071620',null,4);
          rect(c,x,y,218,64,on?wrong===i?'#532d29':'#ead9b5':'#263f51',col,4);
          text(c,[r.a,r.b,r.c][i][j],x+109,y+33,23,on&&wrong!==i?ink:white,'center',600,195);
          if(i>0)circle(c,x,y+32,6,col,ink,1);
          if(i<2)circle(c,x+218,y+32,6,col,ink,1);
        }
        if(i>0&&d.links[i-1]>=0&&d.links[i]>=0){
          const y1=pos(i-1,d.links[i-1])[1]+32,y2=pos(i,d.links[i])[1]+32;
          c.beginPath();c.moveTo(x-48,y1);c.bezierCurveTo(x-5,y1,x-43,y2,x,y2);
          c.strokeStyle=gold;c.lineWidth=4;c.stroke();
        }
      }
      if(drag)line(c,cols[drag.i]+218,pos(drag.i,drag.j)[1]+32,drag.x,drag.y,gold,3);
      side(c,d.i,3,r.title,[r.clue,'先依線索挑左邊的紀錄。','同一張卡的右欄，就是','下一本要找的左欄。','每本選一張即可。']);
      text(c,all?'核對三本紀錄':'已連接 '+d.links.filter(j=>j>=0).length+' ／ 3 本',860,364,23,gold);
      action(c,1,'清除連線');action(c,0,'比對交班資料',true,!all);
    },
    pointer(type,x,y){
      if(type==='cancel'){drag=null;return;}
      const pick=itemAt(x,y);
      if(type==='down'){
        if(pressed(x,y,0)&&d.links.every(j=>j>=0))confirm();
        else if(pressed(x,y,1)){d.links.fill(-1);wrong=-1;change(api);}
        else if(pick){select(...pick);drag={i:pick[0],j:pick[1],x,y};}
      }else if(type==='move'&&drag){drag.x=x;drag.y=y;}
      else if(type==='up'&&drag){
        if(pick&&pick[0]!==drag.i)select(...pick);
        drag=null;
      }
    },
    hint(){
      const r=runs[d.i],i=d.links.findIndex((v,j)=>v!==+r.answer[j]);
      return i<0?'三條線索吻合，請比對資料。':'第 '+(i+1)+' 本尋找「'+[r.a,r.b,r.c][i][+r.answer[i]].split('｜')[0].trim()+'」。';
    }
  };
}

const reels=[
  {name:'18:02　派車台',knobs:[14,6,11],quote:['「車上只有空擔架，','把東庫的封條留下。」']},
  {name:'19:48　掛號室',knobs:[5,17,7],quote:['「把他的名字劃掉。','還有，別動那張床。」']},
  {name:'22:05　北棟',knobs:[17,12,15],quote:['「飛行服留在床下。','護理站有一條專線。」']}
];
function spool(c,x,y,t){
  c.save();c.translate(x,y);c.rotate(t);
  circle(c,0,0,63,'#132830','#8fa5ac',3);circle(c,0,0,54,'#453634','#01070a',4);
  for(let i=0;i<5;i++){
    c.rotate(2*Math.PI/5);rect(c,-10,-55,20,51,'#9eb8bc','#bac8ce',6);
    circle(c,0,-40,6,'#20303a');
  }
  circle(c,0,0,20,'#bac8cf','#5c7f80',3);circle(c,0,0,10,'#283f4b');
  c.restore();
}
export function tape(api){
  const d=api.data;
  if(!d.knobs){d.i=0;d.knobs=[10,10,10];}
  let moving=-1,active=0;
  const delta=i=>reels[d.i].knobs[i]-d.knobs[i];
  const match=()=>d.knobs.every((_,i)=>delta(i)===0);
  function confirm(){
    if(!match()){alert(api,'聲音仍有雜訊，三個滑桿的燈都要變成綠色。');return;}
    if(d.i===2){api.finish('22:05 的錄音指向北棟護理站。',{traceTape:true});return;}
    d.i++;active=0;complete(api,'已封存，正在讀取下一段。');
  }
  function set(i,val){
    const n=clamp(Math.round(val),0,20);
    if(d.knobs[i]===n)return;
    d.knobs[i]=n;
    if(!delta(i))api.sound('ok');
    api.save();
  }
  return {
    draw(c,t){
      fade(c,10,10,808,520,['#526671','#293c47','#14232d']);
      rect(c,27,28,774,197,'#05181e','#76828a',9);
      for(let i=0;i<27;i++)line(c,41+i*28.7,37,41+i*28.7,211,'#1c4045',1);
      for(let i=0;i<6;i++)line(c,40,51+i*30,785,51+i*30,i===2?'#398480':'#1c4045',1);
      const wave=(a,b,r,color,w)=>{
        c.beginPath();
        for(let x=0;x<=744;x+=3){
          const q=(x-372)*(.036+d.i*.004+a*.0015)+b*.172;
          const h=Math.sin(q)*.56+Math.cos(2.03*q+.7)*.29+Math.sin(4.08*q)*.15;
          c.lineTo(41+x,121+h*(62+r*2.2));
        }
        c.strokeStyle=color;c.lineWidth=w;c.stroke();
      };
      wave(0,0,0,'#56e6de88',6);wave(delta(0),delta(1),delta(2),match()?white:gold,2.8);
      const tx=48+(t*102)%722;line(c,tx,39,tx,210,'#c9fffa55',1);
      for(const [x,l,col]of [[142,'基準',ice],[242,'錄音',gold]]){
        line(c,x-89,202,x-62,202,col,4);text(c,l,x-58,202,22,col);
      }
      rect(c,27,241,326,265,'#0d1d28','#697989',6);
      line(c,60,380,318,380,'#8a8574',4);spool(c,116,324,t*.75);spool(c,264,324,t*-.85);
      const r=reels[d.i],locked=match();
      rect(c,42,402,297,88,locked?'#d1e4d1':'#202e37','#536375',5);
      if(locked)r.quote.forEach((s,i)=>text(c,s,190,428+i*34,23,ink,'center',650,278));
      else text(c,'訊號還原中',190,447,24,grey,'center');
      for(let i=0;i<3;i++){
        const y=285+i*89,value=d.knobs[i],x=476+value*14.2,color=!delta(i)?ice:active===i?gold:grey;
        text(c,['帶速','相位','音量'][i],377,y-1,24,color);
        circle(c,447,y,6,color);
        for(let j=0;j<=20;j++)line(c,476+14.2*j,y-25,476+14.2*j,y-(j%5?20:15),'#c6d4da',2);
        line(c,476,y,760,y,ink,9);line(c,476,y,760,y,'#a5bac355',2);
        rect(c,x-13,y-18,26,36,color,'#223744',3);line(c,x-10,y,x+10,y,'#16272e',3);
        text(c,delta(i)===0?'同步':delta(i)>0?'往右調 →':'← 往左調',760,y+30,22,color,'right');
      }
      side(c,d.i,3,r.name,['先調帶速，再調相位。','拖曳滑桿到「同步」。','三軌同步，左下角會','顯示還原的交班內容。'],gold);
      label(c,858,337,307,locked?'還原完成':'同步 '+d.knobs.filter((_,i)=>!delta(i)).length+' / 3',locked?ice:gold);
      action(c,1,'回到中間刻度');action(c,0,d.i===2?'確認護理站位置':'封存這段錄音',true,!locked);
    },
    pointer(type,x,y){
      if(type==='down'){
        if(pressed(x,y,0)){confirm();return;}
        if(pressed(x,y,1)){d.knobs.fill(10);change(api);return;}
        const i=Math.round((y-285)/89);
        if(x>452&&x<792&&i>=0&&i<3)active=moving=i;
      }
      if(type==='up'||type==='cancel'){moving=-1;return;}
      if(moving>=0)set(moving,(x-476)/14.2);
    },
    key(code,down){
      if(!down)return;
      if(code==='ArrowUp'||code==='ArrowDown')active=(active+(code==='ArrowUp'?2:1))%3;
      if(code==='ArrowLeft'||code==='ArrowRight')set(active,d.knobs[active]+(code==='ArrowLeft'?-1:1));
      if(code==='Enter')confirm();
    },
    hint(){
      const i=d.knobs.findIndex((_,j)=>delta(j)!==0);
      return i<0?'訊號已同步，封存這段錄音。':['帶速','相位','音量'][i]+(delta(i)>0?'向右':'向左')+Math.abs(delta(i))+' 格。方向鍵可以微調。';
    }
  };
}

// 走廊不能交錯。預先驗證的一條路線供提示使用，其他無衝突的走法也接受。
const wards=[
  {name:'北棟東翼',w:6,h:5,plan:[[1,2,3,4,5,11,17,16],[29,23,22,21,15,9,8,7,13,19],[27,26,25,24,18,12,6,0]]},
  {name:'低樓層病房',w:7,h:6,plan:[[28,21,22,15,8,9,10,11,12,13],[41,34,27,20,19,18,17,16],[33,26,25,24,23,30,37,36],[14,7,0,1,2,3,4,5,6]]},
  {name:'轉送大廳',w:8,h:6,plan:[[25,26,18,19,11,12,13,21,22,30],[44,45,46,38,39,31,23,15,7,6],[32,40,41,42,43,35,36,37,29],[24,16,17,9,10,2,3,4,5]]}
];
const colors=['#76e6df','#ffc673','#ddafff','#ff947a'];
function graph(w){
  const pitch=Math.min(790/w.w,490/w.h);
  return {pitch,x:(826-pitch*w.w)/2,y:(540-pitch*w.h)/2};
}
export function call(api){
  const d=api.data;
  let drag=false,prev=-1,show=-1;
  function load(i){
    d.i=i;d.paths=wards[i].plan.map(()=>[]);d.active=-1;show=-1;drag=false;
  }
  if(!d.paths)load(0);
  const stage=()=>wards[d.i],end=i=>stage().plan[i].at(-1);
  const count=()=>d.paths.filter((p,i)=>p.at(-1)===end(i)).length;
  function position(x,y){
    const w=stage(),g=graph(w);
    if(!hit(x,y,g.x,g.y,w.w*g.pitch,w.h*g.pitch))return -1;
    return Math.floor((y-g.y)/g.pitch)*w.w+Math.floor((x-g.x)/g.pitch);
  }
  function route(k,start){
    const w=stage(),i=w.plan.findIndex(p=>p[0]===k),j=d.paths.findIndex(p=>p.includes(k));
    if(start&&i!==-1){
      d.active=i;d.paths[i]=[k];drag=true;change(api);return;
    }
    if(start&&j!==-1){
      d.active=j;d.paths[j].length=d.paths[j].indexOf(k)+1;drag=true;change(api);return;
    }
    if(d.active<0||!w.plan.some(p=>p.includes(k)))return;
    const p=d.paths[d.active],last=p.at(-1);
    if(j===d.active){p.length=p.indexOf(k)+1;api.save();return;}
    if(i!==-1||j!==-1||w.plan.some((a,b)=>a.at(-1)===k&&b!==d.active))return;
    if(last===end(d.active))return;
    if(Math.abs(last%w.w-k%w.w)+Math.abs(Math.floor(last/w.w)-Math.floor(k/w.w))!==1)return;
    p.push(k);drag=true;api.save();if(k===end(d.active))api.sound('ok');
  }
  function confirm(){
    if(count()<stage().plan.length){alert(api,'還有病床沒到出口。點路線上的格子可以收回後段。');return;}
    if(d.i<2){load(d.i+1);complete(api,'擔架已通過。下一區有四組人員待命。');}
    else {d.choice=true;change(api);}
  }
  return {
    draw(c,t){
      const w=stage(),g=graph(w),z=g.pitch;
      const pt=k=>[g.x+z*(k%w.w+.5),g.y+z*(Math.floor(k/w.w)+.5)];
      fade(c,10,10,807,520,['#183744','#0b1d28']);
      for(let k=0;k<w.w*w.h;k++){
        const [x,y]=pt(k);
        if(!w.plan.some(p=>p.includes(k))){
          rect(c,x-z*.48,y-z*.48,z*.96,z*.96,'#0c1a22','#29394b',2);
          for(let i=-2;i<=2;i++)line(c,x-z*.29,y+i*9,x+z*.29,y+i*9,'#1c303d',5);
          continue;
        }
        rect(c,x-z*.48,y-z*.48,z*.96,z*.96,'#233e4a','#45616b',5);
        if(k%3===0)line(c,x-z*.4,y-z*.39,x-z*.24,y-z*.39,'#829ea0',2);
      }
      c.save();c.lineCap='round';c.lineJoin='round';
      d.paths.forEach((p,i)=>{
        c.beginPath();p.forEach(k=>c.lineTo(...pt(k)));c.strokeStyle=colors[i];c.lineWidth=11;c.stroke();
        if(i===d.active&&p.at(-1)!==end(i))circle(c,...pt(p.at(-1)),11,white,colors[i],4);
      });
      if(show>=0){
        c.setLineDash([8,9]);c.beginPath();w.plan[show].forEach(k=>c.lineTo(...pt(k)));
        c.strokeStyle='#fff';c.lineWidth=4;c.stroke();
      }
      c.restore();
      w.plan.forEach((route,i)=>{
        const [x,y]=pt(route[0]),[u,v]=pt(end(i)),color=colors[i];
        for(const dx of [-17,17])for(const dy of [-25,25])circle(c,x+dx,y+dy,5,ink,color);
        rect(c,x-22,y-27,44,54,color,white,6);
        rect(c,x-15,y-22,30,10,white,null,2);
        text(c,i+1+'',x,y+8,24,ink,'center',800);
        circle(c,u,v,27,ink,color,4);text(c,i+1+'',u,v,26,color,'center',800);
        if(d.paths[i].at(-1)===end(i))circle(c,u+18,v-19,6,white);
      });
      side(c,d.i,3,d.choice?'決定最後出口':w.name,d.choice?['十一組病床都撤出來了。','後院能避開外圍巡邏隊。','西梯能讓救護車上橋，','引開追蹤的獵犬。']:['從病床拖到同號圓圈。','只能上下左右移動。','避開格柵與其他擔架。','點舊路線可退回該格。','也可以逐格點選。']);
      label(c,858,332,307,d.choice?'護理站等待回覆':'已通行 '+count()+' / '+w.plan.length);
      action(c,1,d.choice?'西梯・派救護車上橋':'清除本區路線');
      action(c,0,d.choice?'後院・靜默離院':d.i===2?'選擇撤離路線':'放行下一區',true,!d.choice&&count()!==w.plan.length);
    },
    pointer(type,x,y){
      if(d.choice){
        if(type==='down'&&pressed(x,y,0))api.finish('後院警報已關閉，外圍巡邏隊不會被引來。',{silentExit:true,traceRescued:11});
        if(type==='down'&&pressed(x,y,1))api.finish('救護車已上橋，警示燈會引開獵犬。',{ambulance:true,traceRescued:11});
        return;
      }
      if(type==='up'||type==='cancel'){drag=false;prev=-1;return;}
      if(type==='down'&&pressed(x,y,0)){confirm();return;}
      if(type==='down'&&pressed(x,y,1)){load(d.i);change(api);return;}
      const k=position(x,y);
      if(k<0)return;
      if(type==='down'){drag=false;route(k,true);prev=k;}
      if(type==='move'&&drag&&k!==prev){
        const w=stage().w;
        if(prev>=0&&(prev%w===k%w||Math.floor(prev/w)===Math.floor(k/w))){
          const delta=Math.sign(k-prev)*(prev%w===k%w?w:1);
          for(let a=prev+delta;a!==k;a+=delta)route(a,false);
        }
        route(k,false);prev=k;
      }
    },
    hint(){
      if(d.choice)return '兩條路都能救人。後院可避開封鎖，西梯能換取車隊支援。';
      show=d.paths.findIndex((p,i)=>p.at(-1)!==end(i));
      return show<0?'全部接通，按下放行。':'白色虛線提供第 '+(show+1)+' 床的一條走法，若擋住了可以點舊路線退回。';
    }
  };
}
