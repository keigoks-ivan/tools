import {station,text,rect,line,button,hit,centers,disc,gleam,shade,badge,person,chevron,mint,sun,cyan,red,pale,ink,clamp} from './relief-kit.mjs';

const smoke=[
  {w:7,h:4,k:4,walls:[5,6,15,17,25],route:[0,23,12,20]},
  {w:8,h:5,k:6,walls:[2,17,20,22,27,31,39],route:[9,7,18,33,29,32]},
  {w:9,h:5,k:7,walls:[4,8,10,14,17,27,31,40],route:[6,18,2,37,12,34,41]},
];
function covered(f,n){
  const {w,h,walls}=smoke[n],air=new Set(f.fans);
  for(const j of f.fans)for(const d of [1,-1,w,-w]){
    for(let k=j+d;k>=0&&k<w*h&&!walls.includes(k)&&(Math.abs(d)===w||Math.floor(k/w)===Math.floor(j/w));k+=d)air.add(k);
  }
  return air;
}
function dirty(f,n){
  const {w,h,walls}=smoke[n];
  return w*h-walls.length-covered(f,n).size;
}
function extractor(c,x,y,t){
  disc(c,x,y,29,'#101f27','#5fc4c4');
  c.save();c.translate(x,y);c.rotate(t*2.4);
  for(let i=0;i<6;i++){
    c.rotate(Math.PI/3);
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(8,-30,22,-12);c.quadraticCurveTo(20,-3,0,0);c.fillStyle='#88dfd2';c.fill();
  }
  disc(c,0,0,6,'#204552','#dcebee');c.restore();
}
const smokeBay={
  names:['01　鈑金工位','02　塗裝間','03　零件倉庫'],
  setup:()=>({fans:[]}),clear:(f,n)=>dirty(f,n)===0,
  done:'西工場排煙完成，屋頂樓梯已能通行。',flags:{reliefVented:true},confirm:'解除樓梯間警報',
  pending:({f,n})=>'還有 '+dirty(f,n)+' 格積煙',
  hint({n,f}){
    const {w,route}=smoke[n],i=route.find(i=>!f.fans.includes(i));
    return '其中一個解法可在第 '+(1+Math.floor(i/w))+' 排、第 '+(i%w+1)+' 格啟動一台。優先處理視線最短的角落。';
  },
  draw(c,t,{n,f}){
    const {w,h,walls}=smoke[n],sw=770/w,sh=455/h,air=covered(f,n);
    shade(c,25,19,784,502,'#37454d','#111b21');
    for(let i=0;i<w*h;i++){
      const a=31+i%w*sw,b=40+Math.floor(i/w)*sh,x=a+sw/2,y=b+sh/2;
      if(walls.includes(i)){
        rect(c,a+2,b+2,sw-4,sh-4,'#0b141a','#718089',2);
        for(let k=0;k<6;k++)line(c,a+10,b+sh*(.2+k*.12),a+sw-10,b+sh*(.2+k*.12),'#33434d',6);
        for(let k=0;k<5;k++)line(c,a+8+k*12,b+11,a+13+k*12,b+6,sun,4);
        continue;
      }
      const on=air.has(i),installed=f.fans.includes(i);
      rect(c,a+1,b+2,sw-3,sh-3,on?'#18454b':'#4d302b',on?'#427e81':'#7a5845',3);
      if(installed){gleam(c,x,y,55,mint);extractor(c,x,y,t);continue;}
      if(!on){
        for(let k=0;k<6;k++){
          const angle=k*1.1+i;
          disc(c,x+Math.cos(angle)*18,y+Math.sin(angle)*13+Math.sin(i+t*2+k)*3,17+k%3*3,'rgba(175,140,119,.24)');
        }
        for(let k=0;k<3;k++){
          const q=(t*.36+k*.31+i*.175)%1;
          disc(c,x+Math.sin(t+k*3+i)*25,y+30-q*62,1.6,'rgba(255,176,89,'+(1-q)+')');
        }
        for(const j of [-1,0,1]){
          c.beginPath();c.moveTo(x+j*10,y+12);c.bezierCurveTo(x-15+j*10,y+3,x+14+j*10,y-3,x+j*10,y-14);
          c.strokeStyle='#ffe2bc';c.lineWidth=3;c.stroke();
        }
      }else{
        const vertical=f.fans.find(j=>j%w===i%w&&!walls.some(b=>b%w===i%w&&(b-j)*(b-i)<0));
        const horizontal=f.fans.find(j=>Math.floor(j/w)===Math.floor(i/w)&&!walls.some(b=>(b-j)*(b-i)<0));
        const d=vertical!=null?(vertical>i?1:3):(horizontal>i?0:2);
        const offset=5*Math.sin(t*3)*(d>=2?-1:1);
        for(let j=-1;j<=1;j++)chevron(c,x+(d%2?0:j*15+offset),y+(d%2?j*14+offset:0),d,'#5fbbad',7);
      }
    }
    for(let i=0;i<w;i++)line(c,37+i*sw,511,22+(i+1)*sw,511,'#a8b9bc',3);
  },
  details(c,{n,f},x,m){
    const {k}=smoke[n],remaining=k-f.fans.length;
    centers(c,'可用排煙機',m,116,23,pale);
    centers(c,remaining+' / '+k,m,164,40,remaining?cyan:sun);
    for(let i=0;i<k;i++)disc(c,m+(i-(k-1)/2)*36,209,10,i<remaining?mint:'#2a434c');
    centers(c,'點選積煙區架設排煙機',m,256,23);
    centers(c,'風會沿十字方向通過',m,290,23,mint);
    centers(c,'遇到鋼隔牆就會停下',m,322,23,sun);
    centers(c,'再點風扇可回收',m,355,23);
  },
  pointer(h,type,x,y){
    if(type!=='down'||!hit(x,y,31,40,770,455))return;
    const {w,h:rows,k,walls}=smoke[h.n],f=h.f.fans;
    const i=Math.floor((x-31)*w/770)+w*Math.floor((y-40)*rows/455);
    if(walls.includes(i))return h.fail('隔牆上無法裝設。');
    if(!f.includes(i)&&f.length>=k)return h.fail('排煙機用完了。點一下風扇，就能收回重放。');
    h.before();
    if(f.includes(i))f.splice(f.indexOf(i),1);else f.push(i);
    h.commit();
  },
};

// 失真的通話先對準頻譜，再用兩處電台的方位線定位。資訊全部看得見，靜音也能遊玩。
const calls=[
  ['市場巡查員','紅色招牌倒下來了。請把人往商店街帶！',[32,71,58],[210,174]],
  ['車站夜班','兩個車庫同事還在中途月台。先送電！',[76,36,82],[518,295]],
  ['北區救護隊','隼的名單還在轉院車上。不要關掉頻道！',[56,88,23],[345,361]],
];
const lock=(f,n)=>calls[n][2].every((v,i)=>Math.abs(f.tune[i]-v)<=4);
const dial=['調頻','相位','增益'],bases=[[100,445],[687,125]];
const bearing=(n,i)=>Math.atan2(calls[n][3][1]-bases[i][1],calls[n][3][0]-bases[i][0]);
function guide(c,f,n,t){
  rect(c,29,26,772,278,'#071e23','#3d7b7d');
  for(let i=0;i<=26;i++)line(c,45+i*28,45,45+i*28,284,'#16404a',1);
  for(let j=0;j<10;j++)line(c,45,48+j*26,778,48+j*26,'#16404a',1);
  const goal=calls[n][2];
  for(const [a,col]of [[goal,sun],[f.tune,cyan]]){
    c.beginPath();
    for(let j=0;j<=374;j++){
      const x=43+j*1.994,p=j*(.016+a[0]*.001)+a[1]*.066;
      const y=154+(Math.sin(p)*.8+.19*Math.sin(p*2.1))*(28+.94*a[2]);
      if(!j)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.strokeStyle=col;c.lineWidth=a===goal?5:3;c.stroke();
  }
  line(c,45+t*119%720,42,45+t*119%720,281,'#94f6ce44',3);
  for(let i=0;i<3;i++){
    const y=345+i*67;
    centers(c,dial[i],86,y,25,pale);
    for(let j=0;j<=20;j++)line(c,157+28*j,y-16,157+28*j,y-(j%5?10:6),'#65818a',2);
    line(c,157,y,717,y,'#536878',6);
    const gx=157+5.6*goal[i],px=157+5.6*f.tune[i];
    rect(c,gx-22.4,y-7,44.8,14,'#b08742',null,3);
    line(c,gx,y-20,gx,y+21,sun,3);
    rect(c,px-12,y-23,24,46,Math.abs(goal[i]-f.tune[i])<=4?mint:cyan,ink,5);
    line(c,px,y-14,px,y+13,ink,3);
    centers(c,f.tune[i],761,y,24,cyan);
  }
}
function sector(c,n,f,t){
  c.save();c.beginPath();c.rect(26,24,780,494);c.clip();
  shade(c,26,24,780,494,'#20353e','#0c242e');
  for(let i=0;i<15;i++)for(let j=0;j<10;j++){
    const x=26+i*56,y=24+j*54;
    const color=(i*3+j)%7<2?'#324b55':'#2b434d';
    rect(c,x+4,y+4,44,18,color,null,1);
    rect(c,x+4,y+25,24,24,color,null,1);
    rect(c,x+31,y+25,17,24,color,null,1);
  }
  line(c,-12,215,780,465,'#47636c',19);line(c,-12,215,780,465,'#203644',13);
  line(c,322,24,460,540,'#315d66',35);line(c,322,24,460,540,'#102c38',26);
  for(let j=0;j<18;j++){
    const x=(j*137+50)%690+55,y=(j*149+80)%400+50;
    line(c,x-3,y,x+5,y,'#c7c58e',2);
    if(j%3===1)disc(c,x+12,y,1.7,'#eee6a5');
  }
  for(const [i,p] of bases.entries()){
    const [x,y]=p,a=f.headings[i],dist=850,col=i?sun:cyan;
    for(let j=1;j<=5;j++){const r=(t*52+j*75)%360;disc(c,x,y,r,'#0000','#88cad81c');}
    line(c,x,y,x+dist*Math.cos(a),y+dist*Math.sin(a),col,3);
    disc(c,x,y,29,ink,col);centers(c,i?'乙':'甲',x,y,24,col);
    disc(c,x+61*Math.cos(a),y+61*Math.sin(a),13,col,ink);
  }
  if(f.sent){
    const [x,y]=calls[n][3];disc(c,x,y,30,ink,mint);person(c,x,y,.87,mint);
  }
  c.restore();
}
const aligned=(f,n,i)=>Math.abs(f.headings[i]-bearing(n,i))<.048;
const radio={
  names:['01　嘈雜的市場','02　最後一班車','03　消失的名單'],
  setup:(n,s)=>({tune:[12,16,12],headings:[s.reliefVented&&!n?bearing(n,0):-.32,2.19],sent:false,locate:false,source:s.reliefVented&&!n?1:0}),
  clear:f=>f.sent,
  done:'白鷺收到了三處回報，已將復電圖傳給地下站。',flags:{reliefRadio:true},confirm:'接通北區通話',
  pending:({f,n})=>f.locate?'定位中':lock(f,n)?'點選上方的定位鍵':'搜尋求救訊號',
  hint:({f})=>!f.locate?'拖動三個藍色滑塊，讓指針落在窄黃帶上。':'選擇甲或乙台，拖曳地圖調整該台的角度。訊號到 100% 後點兩線交會處。',
  draw(c,t,{n,f}){if(f.locate)sector(c,n,f,t);else guide(c,f,n,t);},
  details(c,h,x,m){
    const {n,f}=h;
    if(f.sent){
      centers(c,calls[n][0],m,139,27,mint);
      const rows=calls[n][1].match(/[^。！]+[。！]?/g);
      rows.forEach((r,i)=>centers(c,r,m,206+i*40,25));
      badge(c,x,320,312,'座標送達',true);
    }else if(!f.locate){
      centers(c,'救護頻道　｜　接收機',m,123,24);
      centers(c,'參考波形',m-77,184,23,sun);
      centers(c,'接收波形',m+77,184,23,cyan);
      centers(c,'將三根推桿滑向黃線',m,241,24);
      centers(c,'波形重合後切換定位',m,278,24);
      button(c,'切換定位',x,308,312,58,lock(f,n),!lock(f,n));
    }else{
      centers(c,'選電台，拖地圖調方位',m,111,23);
      if(!n&&h.story.reliefVented)centers(c,'西工場回報甲台方位',m,359,22,mint);
      for(const i of [0,1]){
        const value=aligned(f,n,i)?100:Math.max(0,Math.round(100-Math.abs(f.headings[i]-bearing(n,i))*66));
        button(c,(i?'乙台　':'甲台　')+value+'%',x,146+i*70,312,56,f.source===i);
      }
      const both=aligned(f,n,0)&&aligned(f,n,1);
      centers(c,both?'點兩線的交會處':'兩台都要達到 100%',m,322,24,both?mint:sun);
    }
  },
  action(h,x,y){
    const f=h.f;
    if(f.sent)return;
    if(!f.locate&&hit(x,y,862,308,312,58)){
      if(!lock(f,h.n))return h.fail('有推桿還沒落在黃帶內。');
      h.before();f.locate=true;h.commit('ok');
    }else if(f.locate)for(let i=0;i<2;i++)if(hit(x,y,862,146+i*70,312,56)){f.source=i;h.commit();}
  },
  pointer(h,type,x,y){
    const f=h.f,n=h.n;
    if(f.sent)return;
    if(type==='down'){
      if(!f.locate){
        const i=Math.round((y-345)/67);
        if(i<0||i>2||x<120)return;
        h.drag={i};
      }else{
        if(aligned(f,n,0)&&aligned(f,n,1)){
          if(Math.hypot(x-calls[n][3][0],y-calls[n][3][1])>50)return h.fail('點在兩條方位線相交的地方。');
          h.before();f.sent=true;h.commit();return;
        }
        h.drag={i:f.source};
      }
      h.before();
    }
    if(!h.drag)return;
    const i=h.drag.i;
    if(!f.locate)f.tune[i]=clamp(Math.round((x-157)/5.6),0,100);
    else{
      const [u,v]=bases[i];
      f.headings[i]=i?Math.atan2(Math.max(0,y-v),Math.min(-1,x-u)):Math.atan2(Math.min(0,y-v),Math.max(1,x-u));
      if(aligned(f,n,i))f.headings[i]=bearing(n,i);
    }
    if(type==='up')h.commit(f.locate&&aligned(f,n,i)?'ok':'tap');
  },
};

// 配電盤由一棵連通樹生成，每塊組件的接點數固定，無需隨機重試才有解。
function grid(w,rows,seed){
  const count=w*rows,masks=Array(count).fill(0),seen=new Set([0]);
  function branch(i){
    const dx=i%w,y=Math.floor(i/w);
    if(dx<w-1)edges.push([i,0,i+1]);
    if(y<rows-1)edges.push([i,1,i+w]);
    if(dx>0)edges.push([i,2,i-1]);
    if(y>0)edges.push([i,3,i-w]);
  }
  const edges=[];
  branch(0);
  while(edges.length){
    seed=(seed*16807)%2147483647;
    const [i,d,j]=edges.splice(seed%edges.length,1)[0];
    if(seen.has(j))continue;
    seen.add(j);masks[i]|=1<<d;masks[j]|=1<<((d+2)%4);branch(j);
  }
  return {w,rows,masks};
}
const layouts=[grid(5,3,31),grid(6,4,13),grid(7,4,123)];
const turn=m=>((m&7)<<1)|(m>>3);
function powered(f,n){
  const {w}=layouts[n],wire=f.wire,seen=new Set([0]);
  for(const i of seen){
    [1,w,-1,-w].forEach((step,d)=>{
      if(!d&&i%w===w-1||d===2&&! (i%w))return;
      const j=i+step;
      if((wire[i]&(1<<d))&&(wire[j]&(1<<((d+2)%4))))seen.add(j);
    });
  }
  return seen;
}
function lampSetup(n,s){
  const {w,masks}=layouts[n];
  const wire=masks.map((m,i)=>{
    if(s.reliefRadio&&i%w===0)return m;
    for(let k=0;k<1+((i*2+n)%3);k++)m=turn(m);
    return m;
  });
  return {wire};
}
function rotate(h,i){
  if(h.story.reliefRadio&&i%layouts[h.n].w===0)return h.note('電台送來的左列接線已經正確。');
  h.before();h.f.wire[i]=turn(h.f.wire[i]);h.commit();
}
const power={
  names:['01　隧道照明','02　通風與道岔','03　檢修車供電'],
  setup:lampSetup,clear:(f,n)=>powered(f,n).size===f.wire.length,
  done:'沿線送電完成，駕駛室門口的燈亮了。',flags:{reliefLight:true},confirm:'送電到西月台',
  pending:({f,n})=>'未供電　'+(f.wire.length-powered(f,n).size)+' 組',
  hint({n,f}){
    const {w,masks}=layouts[n],i=masks.findIndex((m,i)=>m!==f.wire[i]);
    let k=0,m=f.wire[i];
    while(m!==masks[i]&&k<4){m=turn(m);k++;}
    return '可先把第 '+(Math.floor(i/w)+1)+' 排、第 '+(i%w+1)+' 組順時針轉 '+k+' 次。';
  },
  draw(c,t,{f,n,story}){
    const on=powered(f,n),{w,rows}=layouts[n],dx=764/w,dy=450/rows;
    f.wire.forEach((mask,i)=>{
      const x=34+dx*(i%w+.5),y=45+dy*(Math.floor(i/w)+.5),live=on.has(i);
      rect(c,x-dx/2+3,y-dy/2+3,dx-6,dy-6,live?'#173f40':'#27333b',live?'#3f746d':'#56646d');
      for(const a of [-1,1])for(const b of [-1,1])disc(c,x+(dx/2-13)*a,y+(dy/2-13)*b,3,'#6b7981');
      for(let d=0;d<4;d++)if(mask&(1<<d)){
        const u=x+[dx,0,-dx,0][d]/2,v=y+[0,dy,0,-dy][d]/2;
        line(c,x,y,u,v,ink,19);
        line(c,x,y,u,v,live?mint:'#9ba6a6',11);
        line(c,x,y,u,v,live?'#d2fff0':'#697885',3);
        if(live)disc(c,x+(u-x)*(t%1),y+(v-y)*(t%1),3,'#fff');
      }
      if(live)gleam(c,x,y,42,mint);
      disc(c,x,y,20,ink,live?mint:'#78919a');
      if(i===0)centers(c,'源',x,y,24,sun);
      else if(story.reliefRadio&&i%w===0)centers(c,'✓',x,y,25,mint);
      else disc(c,x,y,10,live?mint:'#c59e74');
    });
  },
  details(c,{f,n,story},x,m){
    const on=powered(f,n).size;
    centers(c,'西站緊急饋線',m,116,24,pale);
    centers(c,on+' / '+f.wire.length,m,168,39,mint);
    centers(c,'點組件，順時針轉向',m,233,24);
    centers(c,'從左上角將電流',m,270,24);
    centers(c,'接到每一個圓形端子',m,304,24);
    if(story.reliefRadio)badge(c,x,328,312,'電台支援・左列已固定',true);
  },
  pointer(h,type,x,y){
    if(type!=='down'||!hit(x,y,34,45,764,450))return;
    const {w,rows}=layouts[h.n];
    rotate(h,Math.floor((x-34)*w/764)+w*Math.floor((y-45)*rows/450));
  },
};

// 一組牽引車最多拖兩台軌道推床。回程也需一位操作員，耗電取決於較重的一台。
const transfers=[
  {cost:[1,2,5],charge:8,groups:['站務','工班','推床']},
  {cost:[1,2,5,9],charge:16,groups:['站務','工班','推床','擔架']},
  {cost:[1,3,6,9,14],charge:35,groups:['站務','工班','推床','擔架','病床']},
];
function cross(h){
  const f=h.f,{cost}=transfers[h.n],use=Math.max(0,...f.pick.map(i=>cost[i]));
  if(!use)return h.fail('先點一到兩組人員。');
  if(f.energy<use)return h.fail('牽引電池不足。可以撤回前一步或重排本段。');
  h.before();
  for(const i of f.pick)f.across[i]=!f.across[i];
  f.energy-=use;f.east=!f.east;f.pick=[];h.commit();
}
const peopleColors=[sun,cyan,mint,'#f6a9a4','#d3b6ff'];
const east={
  names:['01　轉運演練','02　東側留置線','03　末班急救班'],
  setup:(n,s)=>({across:transfers[n].cost.map(()=>false),pick:[],energy:transfers[n].charge+(s.reliefLight?1:0),east:false}),
  clear:f=>f.across.every(Boolean),
  done:'三批人員已從東出口撤離。工班把拖車的鑰匙留給你。',flags:{reliefEast:true},confirm:'開啟東口安全門',
  pending:({f})=>'尚有 '+f.across.filter(a=>!a).length+' 組未過線',
  hint:({n})=>n===0?'先讓站務帶工班過線，接著讓站務單獨回來。':'先讓最輕兩組一起過去，站務帶車回來，再把最重兩組一起送過去，工班負責回程。',
  draw(c,t,{n,f}){
    const {groups,cost}=transfers[n];
    shade(c,25,20,784,500,'#12212c','#283944');
    for(const side of [0,1]){
      const x=32+520*side;
      rect(c,x,27,247,488,'#243640','#647985');
      centers(c,side?'東口避難站':'轉乘月台',x+123,60,26,side===+f.east?sun:pale);
      for(let i=0;i<14;i++)line(c,x+(side?9:229),90+i*29,x+(side?16:237),76+i*29,'#c6b065',6);
    }
    for(let j=0;j<14;j++)line(c,298+j*18,201,298+j*18,340,'#141f24',8);
    for(const y of [227,312])line(c,280,y,552,y,'#819493',8);
    for(let i=0;i<cost.length;i++){
      const x=f.across[i]?579:44,y=101+i*80,col=peopleColors[i],sel=f.pick.includes(i);
      rect(c,x,y,208,68,sel?'#365645':'#11212b',sel?mint:'#537381');
      person(c,x+29,y+37,1,col);text(c,groups[i],x+58,y+35,24,col);
      disc(c,x+171,y+34,23,'#2d3d49');centers(c,cost[i],x+171,y+34,25,sun);
    }
    const carX=f.east?416:288;
    for(const dx of [22,105])for(const dy of [214,320])disc(c,carX+dx,dy,12,'#0a1820','#889698');
    rect(c,carX,213,127,111,'#a46031','#f4b771',8);
    rect(c,carX+12,220,103,95,'#473a31','#d79a57',5);
    for(const y of [236,300]){
      const x=carX+(f.east?4:123);
      gleam(c,x,y,23,sun);disc(c,x,y,4,'#fff2de');
    }
    for(const j of [0,1]){
      const x=carX+39+j*51;rect(c,x-21,230,41,74,'#0d202a','#767e75',5);
      if(f.pick[j]!=null)person(c,x,268,1,peopleColors[f.pick[j]]);
    }
    chevron(c,415,131,f.east?2:0,mint,22);
    centers(c,f.east?'回程':'去程',415,175,24,mint);
    const use=Math.max(0,...f.pick.map(i=>cost[i]));
    centers(c,'本趟耗電　'+use,414,378,24,use>f.energy?red:pale);
    button(c,f.east?'帶車返回':'發車',300,418,230,67,!!use,!use);
  },
  details(c,{f,story},x,m){
    centers(c,'可用電量',m,118,23);
    centers(c,f.energy,m,165,41,f.energy?mint:red);
    centers(c,'點一到兩組人員上車',m,214,23);
    centers(c,'耗電看較大的數字',m,249,23,sun);
    centers(c,'車上至少要有一組',m,284,23);
    centers(c,'回程也會消耗電量',m,318,23);
    if(story.reliefLight)centers(c,'照明迴路補入 1 格電',m,353,22,mint);
  },
  pointer(h,type,x,y){
    if(type!=='down'||h.ready)return;
    if(hit(x,y,300,418,230,67))return cross(h);
    const f=h.f,i=Math.floor((y-101)/80);
    if(i<0||i>=f.across.length||!hit(x,y,f.across[i]?579:44,101+i*80,208,68))return;
    if(f.across[i]!==f.east)return h.fail('請選牽引車所在月台的人員。');
    if(f.pick.includes(i))f.pick.splice(f.pick.indexOf(i),1);
    else if(f.pick.length<2)f.pick.push(i);
    else return h.fail('最多兩組，點選已上車的人員可下車。');
    h.commit();
  },
  key(h,code){if(!h.ready&&code==='Enter')cross(h);},
};

export const rescueStations=[
  station('Vented',1,'A','從車架左後方上樓','西工場・火線排煙','調動天花板的排煙機，讓三個工區都能撤離。',smokeBay),
  station('Radio',1,'C2','切到救護頻道','微弱的呼號','對準波形，從甲、乙兩台的訊號找出求救者。',radio),
  station('Light',1,'C3','切換檢修車的備用電源','地下街・黑啟動','旋轉配電盤的接點，讓每個端子重新亮起。',power),
  station('East',1,'C3','打開安全門，接通東口通道','最後一班牽引車','共用一輛牽引車，把所有人從轉乘月台送到東口。',east),
];
