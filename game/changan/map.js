import { climbTarget, dist, pathClear } from './traversal.js';
import { openRoad, outerStops } from './outer.js';
import { stops } from './fieldbook.js';
import { available, chapterName, chapters, checked } from './campaign.js';

// Land on the approach, never behind a closed door or on top of an exhibit.
// A roof or wall still needs a real mantle, verified against this scene.
export function approach(world,q){
  const [dx,dz]=q.y?[0,q.y>3?6.5:1.65]:
    Math.abs(q.z)>46||q.x===21?[0,1.6]:
    q.x>30?[-1.65,0]:q.z===7.5?[0,-1.55]:
    q.x===0?[0,1.75]:[-Math.sign(q.x)*1.65,0];
  for(const t of [1,.65,.25]){
    const point={x:q.x+dx*t,y:.03,z:q.z+dz*t,yaw:Math.atan2(-dx,dz)};
    if(pathClear(world,point,point,.34)&&(!q.y||climbTarget(world,point,0,-1)))return point;
  }
  return null;
}

const clueHints=['在帛旗下查看昨日的署名','進入東北曲巷，靠近井口','攀上北大街西段的灰瓦','帶著三道回聲前往北門'];
const journeyHints=['翻到帳背，擦掉姓名上的泥','爬上屋脊，對齊水中倒影','轉動木牌，讓朱記合圓','取一件憑據推開倉門','翻單應燈，決定名冊去處'];

export function showMap(pages,display,state,travel){
  const {world,s,outerTrack=-1,outerSeen=new Set()}=state;
  const open=openRoad(world,s);
  function draw(outside,focus=false){
    const switcher=open?'<nav class="map-areas" aria-label="切換輿圖">'+
      '<button data-area="inside" aria-pressed="'+!outside+'">西市</button>'+
      '<button data-area="outside" aria-pressed="'+outside+'">北門外 <small>'+outerSeen.size+' / '+outerStops.length+'</small></button>'+
      (!s.dead?'<button data-north>北門外落腳</button>':'')+'</nav>':'';
    renderMap(pages,display,state,travel,outside,switcher);
    if(!open)return;
    for(const b of pages.querySelectorAll('[data-area]')){
      b.onclick=()=>{if(b.getAttribute('aria-pressed')!=='true')draw(b.dataset.area==='outside',true);};
      if(focus&&b.getAttribute('aria-pressed')==='true')b.focus({preventScroll:true});
    }
    const jump=pages.querySelector('[data-north]');
    if(jump)jump.onclick=()=>travel(0,outerStops[0],{x:0,y:.03,z:-59,yaw:0},'outer');
  }
  draw(open&&(s.p.z< -55||outerTrack>=0));
}

function renderMap(pages,display,{world,s,yaw,track,notes,clues,outerTrack=-1,outerSeen},travel,outside,switcher){
  const guide=!outside&&(s.study||track>=0),r=s.river,part=r&&chapters[r.chapter];
  const points=outside?outerStops:guide?stops:r?part.points:clues;
  const active=outside?outerTrack:guide?track:r?r.selected:s.selected;
  const complete=i=>outside?outerSeen?.has(i):guide?notes.seen.has(points[i].id):r?checked(r,i):s.found.has(i)||!!s.ended;
  // In chapter two the old east gate marker lies inside the storehouse.
  const locked=i=>outside?false:guide?r?.chapter===2&&!r.open&&points[i].id==='gate':
    i===3&&(!r?s.found.size<3:r.chapter===2&&!r.found.length);
  const pursuit=s.threat||s.window||s.danger>0||(s.lead&&dist(s.lead.p,s.p)<9);
  const indexes=points.map((q,i)=>i).filter(i=>outside||guide||!r||available(r,i));
  const positions=new Map();
  const chapter=outside?'鏡中行記　／　坊巷':guide?'西市見聞':r?chapterName(r.chapter)+'　／　'+part.title:'第一章　／　空市';
  const info=outside?'按圖追蹤，靠近後按 E 或點選地名。':pursuit?'赤衣人就在近處。離開追逐後可就近落腳。':guide?
    '按圖追蹤，抵達後按 F 或點考察。':'按圖追蹤，抵達後按 E 或點調查。';
  const rows=indexes.map(i=>{
    const q=points[i],point=!outside&&approach(world,q);
    const room=outside?q.hint:guide?(locked(i)?'先查驗一件物證，再推開倉門':q.place):r?.chapter===2?journeyHints[i]:r?q.hint:clueHints[i];
    const label=locked(i)?'待開':outside&&active===i?'追蹤中':complete(i)?'已訪':i===active?'追蹤中':'';
    if(point&&!pursuit&&!locked(i)&&!s.dead)positions.set(i,point);
    const command=outside?'data-outer="'+i+'"':'data-command="'+(guide?'track':'pin')+i+'"';
    return '<div class="waypoint'+(i===active?' selected':'')+(complete(i)?' visited':'')+'">'+
      '<button '+command+' aria-label="追蹤'+q.title+'"><i>'+(i+1)+'</i>'+
      '<span><b>'+q.title+'</b> <em>'+label+'</em><small>'+room+'</small></span></button>'+
      (positions.has(i)?'<button data-travel="'+i+'" aria-label="前往'+q.title+'附近">就近落腳</button>':'')+'</div>';
  }).join('');
  const where=outside?(s.p.z>=-55?'人在西市':'▲ 所在'):s.p.z< -55?'人在北門外':'▲ 所在';
  display('<section class="journal wayfinder"><div class="map-title"><div class="loc">'+chapter+'</div>'+
    '<header><h2>'+(outside?'北門外':'西市')+'輿圖</h2><em>'+(outside?'坊巷':'東北')+'</em></header></div>'+
    '<div class="map-frame"><canvas id="chart" width="1280" height="1280" aria-label="'+(outside?'北門外街道':'西市東北十字街')+'，北方朝上。亦可從地點列表追蹤。"></canvas>'+
    '<div class="map-key"><span>'+where+'</span><span>◇ 追蹤</span><span>● 已訪</span>'+(!outside&&s.echoes.some(e=>e.alive)?'<span>◆ 赤衣人</span>':'')+'</div></div>'+
    '<div class="map-nav">'+switcher+'<p>'+info+'</p><div class="routes" aria-label="可追蹤的地點">'+rows+'</div><footer>'+
    (guide||outside&&s.study?'<button data-command="journal">西市見聞</button>'+(s.study?'':'<button data-command="unpin">回到劇情</button>'):
      '<button data-command="log">查看行記</button>')+
    '<button data-command="resume">回街上</button></footer></div></section>');
  const canvas=pages.querySelector('#chart');
  if(outside)paintNorth(canvas,s.p,yaw,active,complete);
  else paintMap(canvas,world,s,yaw,points,indexes,active,complete);
  for(const b of pages.querySelectorAll('[data-outer]')){
    const i=Number(b.dataset.outer);
    b.onclick=()=>travel(i,points[i],null,'outer');
  }
  for(const button of pages.querySelectorAll('[data-travel]')){
    const i=Number(button.dataset.travel);
    button.onclick=()=>travel(i,points[i],positions.get(i),guide);
  }
  const routes=pages.querySelector('.routes');
  const focus=routes.querySelector('.selected');
  if(focus)routes.scrollTop=focus.offsetTop-(routes.clientHeight-focus.offsetHeight)/2;
  canvas.onclick=e=>{
    const box=canvas.getBoundingClientRect(),scale=(outside?northSize:128)/Math.min(box.width,box.height);
    const v={x:(e.clientX-box.left-box.width/2)*scale,z:(e.clientY-box.top-box.height/2)*scale+(outside?northCentre:0)};
    const index=indexes.reduce((best,i)=>dist(points[i],v)<(best<0?(outside?4:7):dist(points[best],v))?i:best,-1);
    if(index>=0)routes.querySelector(outside?'[data-outer="'+index+'"]':'[data-command="'+(guide?'track':'pin')+index+'"]').click();
  };
}

function pen(c,weight=.17){
  return (d,fill,stroke,width=weight)=>{
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
  };
}

function paintMap(canvas,world,s,yaw,points,indexes,active,complete){
  const c=canvas.getContext('2d');
  c.translate(640,640);c.scale(10,10);c.lineJoin='round';
  const path=pen(c);
  function text(t,x,z,size,color){
    c.fillStyle=color;c.font=size+'px Clerk,"Kaiti TC",serif';
    c.textBaseline='middle';c.textAlign='center';c.fillText(t,x,z);
  }
  const wash=c.createRadialGradient(0,0,3,0,0,90);
  wash.addColorStop(0,'#344a48');wash.addColorStop(1,'#0b2227');
  c.fillStyle=wash;c.fillRect(-56,-56,112,112);
  c.strokeStyle='#cea9778a';c.lineWidth=.18;
  c.strokeRect(-56,-56,112,112);c.strokeRect(-57,-57,114,114);
  for(let t=-55;t<=55;t+=5){
    path('M'+t+' -56v112M-56 '+t+'h112',null,'#f5d99d17');
    for(let i=0;i<4;i++){path('M'+t+' -57v'+(t%10?-.64:-1.15),null,'#cfb385b8');c.rotate(Math.PI/2);}
  }
  c.fillStyle='#a583564d';c.fillRect(-8,-56,16,112);c.fillRect(-56,-8,112,16);
  for(let i=0;i<4;i++){
    path('M-56 -7.5H-7.5V-56',null,'#7cbaaf9e',.46);
    path('M-57 -57h6v1h-5v5h-1Z','#dbbb80');
    c.rotate(Math.PI/2);
  }
  text('北',0,-61,4.5,'#edcc94');text('南',0,61,3.8,'#b09c75');
  text('西',-61,0,3.8,'#b09c75');text('東',61,0,3.8,'#b09c75');
  for(const b of world.blocks){
    if(b.z< -55)continue;
    c.save();c.translate(b.x,b.z);
    if(b.kind==='tree'){
      c.beginPath();c.arc(0,0,1.15,0,Math.PI*2);c.fillStyle='#759a75';c.fill();
    }else{
      const across=b.hz>b.hx;
      if(across)c.rotate(Math.PI/2);
      const u=across?b.hz:b.hx,v=across?b.hx:b.hz;
      c.fillStyle=b.roof?'#17282b':'#735a3f';c.fillRect(-u,-v,2*u,2*v);
      c.strokeStyle=b.roof?'#d7b783b8':'#cca06c85';c.lineWidth=.14;
      c.strokeRect(-u,-v,2*u,2*v);
      if(b.roof&&v>1.5){
        path('M-'+u+' -'+v+'H'+u+'L'+(u-v*.56)+' 0H'+(v*.56-u)+'Z','#6e6b51','#c0a675b3');
        path('M-'+u+' '+v+'L'+(v*.56-u)+' 0H'+(u-v*.56)+'L'+u+' '+v,null,'#c0a675b3');
        for(let k=-u+v*.6;k<u-v*.6;k+=.65)path('M'+k+' '+(-v)+'v'+(v*2),null,'#dec18734',.12);
      }
      if(b.passage){c.fillStyle='#41493f';c.fillRect(-2.4,-v,4.8,2*v);}
    }
    c.restore();
  }
  text('北 大 街',-37,1,3.35,'#e1d4b6c2');
  for(let i=0;i<3;i++)text('東大街'[i],0,33+4*i,3.35,'#e1d4b6c2');
  for(const e of s.echoes)if(e.alive){
    c.save();c.translate(e.p.x,e.p.z);path('M0 -2L1.4 0 0 2 -1.4 0Z','#d55f44','#eaa779');c.restore();
  }
  placeMarks(c,s.p,yaw,points,indexes,active,complete,1,s.p.z>=-55);
}

function placeMarks(c,player,yaw,points,indexes,active,complete,scale,onSheet){
  const path=pen(c);
  for(const i of indexes){
    const q=points[i],here=onSheet&&dist(q,player)<2.5&&Math.abs(q.y-player.y)<1.15;
    c.save();c.translate(q.x,q.z);c.scale(scale,scale);
    if(i===active)path('M0 -4.4L4.4 0 0 4.4 -4.4 0Z','#a13b22','#ffe69d',.32);
    c.beginPath();c.arc(0,0,2.54,0,Math.PI*2);
    c.fillStyle=complete(i)?'#2b756b':i===active?'#953f27':'#40291c';c.fill();
    c.strokeStyle=i===active?'#ffdb86':'#ead2a3';c.lineWidth=.28;c.stroke();
    if(!here){
      c.fillStyle='#ffefce';c.font='bold 3.48px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillText(i+1,0,.23);
    }
    c.restore();
  }
  if(!onSheet)return;
  c.translate(player.x,player.z);c.scale(scale,scale);c.rotate(yaw);
  path('M0 -3.45L2.35 2.3 0 1.26 -2.35 2.3Z','#fff7dc','#1c2323',.45);
}

// A second, larger-scale sheet keeps the well and the adjacent east gate
// individually selectable even on a phone. Coordinates are world x and z.
const northCentre=-83,northSize=70;
// Project each end onto its own street first. A direct line from the well
// to the tower would cut through a wall instead of taking the side lane.
function northRoute(a,b){
  const well=q=>q.x>9&&q.z< -91.35;
  const main=q=>Math.abs(q.x)<=6.8;
  const lane=q=>main(q)?[0,q.z]:[well(q)?12.5:q.x,-88.5];
  const ends=[[a.x,a.z],lane(a)];
  if(main(a)!==main(b))ends.push([0,-88.5]);
  ends.push(lane(b),[b.x,b.z]);
  return 'M'+ends.map(pair=>pair.join(' ')).join('L');
}
function paintNorth(canvas,p,yaw,active,complete){
  const c=canvas.getContext('2d');
  c.translate(canvas.width/2,canvas.height/2);
  c.scale(canvas.width/northSize,canvas.height/northSize);
  c.translate(0,-northCentre);c.lineJoin='round';c.lineCap='round';
  const gold='#dcb97d',edge='#c79e60',ash='#152d31';
  const path=pen(c,.12);
  function word(text,x,z,size=2.3,color='#f7dfb1'){
    c.font=size+'px Clerk,"Kaiti TC",serif';c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;c.fillText(text,x,z);
  }
  const wash=c.createRadialGradient(0,-85,2,0,-85,44);
  wash.addColorStop(0,'#39504a');wash.addColorStop(1,'#0c2429');
  c.fillStyle=wash;c.fillRect(-32,-115,64,64);
  c.strokeStyle=edge;c.lineWidth=.12;
  c.strokeRect(-32,-115,64,64);c.strokeRect(-32.62,-115.62,65.24,65.24);
  for(let i=-30;i<=30;i+=5)path('M'+i+' -115v64M-32 '+(northCentre+i)+'h64',null,'#eedaa11a');
  for(let i=0;i<4;i++){
    c.save();c.translate(0,northCentre);c.rotate(i*Math.PI/2);
    path('M-33 -33h5v.7h-4.3v4.3h-.7Z',gold);c.restore();
  }
  word('北',26,-111,2.5,gold);path('M26 -109l1.3 4.8 -1.3 -.9 -1.3 .9Z',gold);
  // Boundaries match the stepped pagoda, the junction and the well lane.
  path('M-6.8 -55V-85.65H-18V-91.35H-6.8V-95.6H-4.4V-110.3H-6.8V-113H6.8V-91.35H10.37V-99.2H14.66V-91.35H18V-85.65H6.8V-55Z','#746247',gold,.22);
  path('M-5.8 -55V-84.9M5.8 -55V-84.9M5.8 -92V-113M-3.7 -97V-109M-17 -87H-6M6 -87H17',null,'#98c7bd',.25);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    for(let j=0;j<8;j++){
      c.save();c.translate(8.8,-58.7-j*3.47);c.rotate(j*1.73);
      path('M-1.1 .6Q-2 -.33 -.62 -1Q.35 -2 1 -.8Q2.1 .3 1 .8Q0 1.9 -1.1 .6Z','#406354','#829173');
      path('M-.84 .69L.7 -.7M0 0L.77 .52M-.31 .07V-.69',null,'#81986d');c.restore();
    }
    path('M17.9 -92.4h2.5v7.8h-2.5ZM18.2 -92L19 -90.7v4.6l-.8 1.2M20 -92L19 -90.7M20 -85L19 -86.1',ash,gold);
    path('M2.5 -55.3H31M2.5 -54.7H31',null,edge,.22);
    c.restore();
  }
  // Roof plan of the stepped tower; the road runs along its east edge.
  c.save();c.translate(-12,-103);
  for(let j=7;j>=2;j-=1.62){
    c.fillStyle=j>4?ash:'#596550';c.fillRect(-j,-j,2*j,2*j);
    c.lineWidth=.19;c.strokeStyle=edge;c.strokeRect(-j,-j,2*j,2*j);
  }
  path('M-7 -7L7 7M-7 7L7 -7',null,edge,.19);
  path('M0 -1.6L1.6 0 0 1.6 -1.6 0Z',gold);c.restore();
  path('M-6 -56H6V-52H-6ZM-6 -56L-4 -54H4L6 -56M-6 -52L-4 -54M6 -52L4 -54',ash,gold);
  path('M-1.6 -56H1.6V-52H-1.6Z','#7f6543',edge);
  word('西坊門',-26,-88.5);word('東坊門',26,-88.5);
  word('井',17.8,-97);word('塔',-22.9,-103);
  word('貨車',14,-74);word('北門',-14,-57.9);word('西市',14,-57.9);
  if(active>=0&&outerStops[active]&&dist(p,outerStops[active])>=3.1){
    const start=p.z< -55?p:{x:0,z:-56.55};
    c.setLineDash([.56,.78]);
    path(northRoute(start,outerStops[active]),null,'#ffdc85',.29);c.setLineDash([]);
  }
  placeMarks(c,p,yaw,outerStops,outerStops.map((_,i)=>i),active,complete,.67,p.z< -55);
}
