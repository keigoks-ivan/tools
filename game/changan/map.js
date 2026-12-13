import { climbTarget, dist, pathClear } from './traversal.js';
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

export function showMap(pages,display,{world,s,yaw,track,notes,clues},travel){
  const guide=s.study||track>=0,r=s.river,part=r&&chapters[r.chapter];
  const points=guide?stops:r?part.points:clues;
  const active=guide?track:r?r.selected:s.selected;
  const complete=i=>guide?notes.seen.has(points[i].id):r?checked(r,i):s.found.has(i)||!!s.ended;
  // In chapter two the old east gate marker lies inside the storehouse.
  const locked=i=>guide?r?.chapter===2&&!r.open&&points[i].id==='gate':
    i===3&&(!r?s.found.size<3:r.chapter===2&&!r.found.length);
  const pursuit=s.threat||s.window||s.danger>0||(s.lead&&dist(s.lead.p,s.p)<9);
  const indexes=points.map((q,i)=>i).filter(i=>guide||!r||available(r,i));
  const positions=new Map();
  const chapter=guide?'西市見聞':r?chapterName(r.chapter)+'　／　'+part.title:'第一章　／　空市';
  const info=pursuit?'赤衣人就在近處。離開追逐後可就近落腳。':guide?
    '按圖追蹤，抵達後按 F 或點考察。':'按圖追蹤，抵達後按 E 或點調查。';
  const rows=indexes.map(i=>{
    const q=points[i],point=approach(world,q);
    const room=guide?(locked(i)?'先查驗一件物證，再推開倉門':q.place):r?.chapter===2?journeyHints[i]:r?q.hint:clueHints[i];
    const label=locked(i)?'待開':complete(i)?'已訪':i===active?'追蹤中':'';
    if(point&&!pursuit&&!locked(i)&&!s.dead)positions.set(i,point);
    const command=guide?'track'+i:'pin'+i;
    return '<div class="waypoint'+(i===active?' selected':'')+(complete(i)?' visited':'')+'">'+
      '<button data-command="'+command+'" aria-label="追蹤'+q.title+'"><i>'+(i+1)+'</i>'+
      '<span><b>'+q.title+'</b> <em>'+label+'</em><small>'+room+'</small></span></button>'+
      (positions.has(i)?'<button data-travel="'+i+'" aria-label="前往'+q.title+'附近">就近落腳</button>':'')+'</div>';
  }).join('');
  display('<section class="journal wayfinder"><div class="map-title"><div class="loc">'+chapter+'</div>'+
    '<header><h2>西市輿圖</h2><em>東北</em></header></div>'+
    '<div class="map-frame"><canvas id="chart" width="1280" height="1280" aria-label="西市東北十字街，北方朝上。亦可從地點列表追蹤。"></canvas>'+
    '<div class="map-key"><span>▲ 所在</span><span>◇ 追蹤</span><span>● 已訪</span>'+(s.echoes.some(e=>e.alive)?'<span>◆ 赤衣人</span>':'')+'</div></div>'+
    '<div class="map-nav"><p>'+info+'</p><div class="routes" aria-label="可追蹤的地點">'+rows+'</div><footer>'+
    (guide?'<button data-command="journal">西市見聞</button>'+(s.study?'':'<button data-command="unpin">回到劇情</button>'):
      '<button data-command="log">查看行記</button>')+
    '<button data-command="resume">回街上</button></footer></div></section>');
  const canvas=pages.querySelector('#chart');
  paintMap(canvas,world,s,yaw,points,indexes,active,complete);
  for(const button of pages.querySelectorAll('[data-travel]')){
    const i=Number(button.dataset.travel);
    button.onclick=()=>travel(i,points[i],positions.get(i),guide);
  }
  const routes=pages.querySelector('.routes');
  const focus=routes.querySelector('.selected');
  if(focus)routes.scrollTop=focus.offsetTop-(routes.clientHeight-focus.offsetHeight)/2;
  canvas.onclick=e=>{
    const box=canvas.getBoundingClientRect();
    const v={x:((e.clientX-box.left)/box.width-.5)*128,z:((e.clientY-box.top)/box.height-.5)*128};
    const index=indexes.reduce((best,i)=>dist(points[i],v)<(best<0?7:dist(points[best],v))?i:best,-1);
    if(index>=0)routes.querySelector('[data-command="'+(guide?'track':'pin')+index+'"]').click();
  };
}

function paintMap(canvas,world,s,yaw,points,indexes,active,complete){
  const c=canvas.getContext('2d');
  c.translate(640,640);c.scale(10,10);c.lineJoin='round';
  function path(d,fill,stroke,width=.17){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
  }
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
  for(const i of indexes){
    const q=points[i],here=dist(q,s.p)<2.5&&Math.abs(q.y-s.p.y)<1.15;
    c.save();c.translate(q.x,q.z);
    if(i===active)path('M0 -4.4L4.4 0 0 4.4 -4.4 0Z','#a13b22','#ffe69d',.32);
    c.beginPath();c.arc(0,0,2.54,0,Math.PI*2);
    c.fillStyle=complete(i)?'#2b756b':i===active?'#953f27':'#40291c';c.fill();
    c.strokeStyle=i===active?'#ffdb86':'#ead2a3';c.lineWidth=.28;c.stroke();
    if(!here){
      c.fillStyle='#ffefce';c.font='bold 3.48px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillText(i+1,0,.23);
    }
    c.restore();
  }
  c.translate(s.p.x,s.p.z);c.rotate(yaw);
  path('M0 -3.45L2.35 2.3 0 1.26 -2.35 2.3Z','#fff7dc','#1c2323',.45);
}
