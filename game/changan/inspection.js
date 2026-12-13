import { stops } from './fieldbook.js';
import { autograph, ledgerInk } from './handwriting.js';

// Markers use a 480 × 270 reference frame of each in-game view.
const details={
  robe:[[319,48,'幞頭','布巾裹髮，兩帶垂在頸後。'],[329,139,'圓領','領緣圍頸，內露一線白襯。']],
  drain:[[266,111,'護壁','順著水流，木板擋住兩側泥土。'],[380,139,'木樁','短樁貼著護壁，木朽後仍會留下柱洞。']],
  gate:[[266,176,'朱柱','柱根落在石礎上，朱色一路延伸至簷下。'],[394,111,'橫木','屋簷向外探出，重疊的木構托住屋頂。']],
  well:[[277,160,'井口','順著井口往下，井壁埋在土裡。'],[315,59,'木架','木架立在地面，今天的樣式屬於想像復原。']]
};

const pieces={
  silk:['移動朱色摹本','筆畫',signature],
  ruts:['調整兩輪間距','車轍',wheelbase],
  price:['移動市署印','中價欄',stamp],
  grid:['移動下半張市圖','街道',streets],
  tiles:['放下瓦當','簷口',tiles],
  wares:['拼合罐身','弦紋',vessel]
};

const traces={
  cash:['拓錢','兩枚方孔錢',coins,[[287,198,128,150],[675,198,128,150]]],
  gems:['拂塵','寶石與水晶',minerals,[[313,218,106,92],[639,200,109,139]]],
  yard:['清理','骨器與廢屑',workshop,[[339,213,174,78],[686,186,119,111]]],
  date:['拂灰','帳上的紀年',dateColumn,[[668,115,64,98],[668,280,64,82]]]
};

export function bindInspection(pages,i,notes,sound,advance){
  const q=stops[i],id=q.id,desk=pages.querySelector('.study'),finding=pages.querySelector('.finding');
  function record(){
    finding.innerHTML='<b>已取證</b>'+q.finding;
  }
  if(notes.collected.has(id))record();
  function solve(){
    if(!notes.seen.has(id))return;
    desk.classList.add('solved');
    if(id!=='bell')sound('echo');
    if(!notes.collected.has(id)){
      notes.collect(i);
      advance();
      record();
      pages.querySelector('footer').innerHTML=notes.actions(i);
    }
  }
  desk.innerHTML='<div class="sample"></div><output></output>';
  const frame=desk.firstElementChild,hint=desk.lastElementChild;
  if(details[id])look(frame,hint,id,sound,solve);
  else if(pieces[id])slide(frame,hint,pieces[id],solve);
  else if(traces[id])brush(frame,hint,traces[id],sound,solve);
  else strike(frame,hint,sound,solve);
  frame.querySelector('button,input')?.focus({preventScroll:true});
}

function look(frame,hint,id,sound,solve){
  const targets=details[id],article=frame.closest('article');
  const view=article.querySelector('.vista');
  view.className='';
  frame.classList.add('lens');
  frame.innerHTML=targets.map(([tx,ty,name])=>'<button aria-pressed="false" aria-label="'+name+'" style="left:'+tx/4.8+'%;top:'+ty/2.7+'%"><i></i></button>').join('');
  frame.prepend(view);article.prepend(frame);
  hint.textContent='點亮兩處標記　·　近看細節';
  const buttons=[...frame.querySelectorAll('button')];
  buttons.forEach((b,j)=>{
    b.onclick=()=>{
      const [, ,name,note]=targets[j];
      hint.innerHTML='<b>'+name+'</b>　'+note;
      const found=b.getAttribute('aria-pressed')==='true';
      b.setAttribute('aria-pressed','true');
      if(!found&&buttons.every(el=>el.getAttribute('aria-pressed')==='true'))solve();
      else sound('page');
    };
  });
}

function canvas(parent,w=960,h=400){
  const el=document.createElement('canvas');
  el.width=w;el.height=h;parent.append(el);
  return el.getContext('2d');
}

function slide(frame,hint,[instruction,piece,draw],solve){
  const c=canvas(frame);
  const rail=document.createElement('input');
  rail.type='range';rail.min='-36';rail.max='15';rail.step='1';rail.value='-33';
  rail.setAttribute('aria-label',instruction);
  frame.append(rail);
  const texture=paper();
  let done=false;
  function paint(){
    if(done)rail.value='0';
    const value=Number(rail.value),aligned=Math.abs(value)<=2;
    if(aligned)rail.value='0';
    const msg=aligned?piece+'已對齊':Math.abs(value)<8?'再挪一點　·　'+(value<0?'向右微調':'向左微調'):'拖動畫面或滑桿　·　← → 微調';
    rail.setAttribute('aria-valuetext',msg);hint.textContent=msg;
    c.drawImage(texture,0,0);c.save();draw(c,aligned?0:-value*8);c.restore();
    if(aligned&&!done){done=true;solve();}
  }
  // Drag the illustration directly. Keep the native range for fine adjustments.
  const vertical=draw===tiles,reverse=draw===vessel?1:-1;
  let last,start;
  function along(e){return vertical?e.clientY:e.clientX;}
  c.canvas.onpointerdown=e=>{
    c.canvas.setPointerCapture(e.pointerId);
    last=along(e);start=Number(rail.value);
  };
  c.canvas.onpointermove=e=>{
    if(!c.canvas.hasPointerCapture(e.pointerId))return;
    rail.value=String(start-reverse*(along(e)-last)*120/c.canvas.clientWidth);
    paint();
  };
  rail.oninput=paint;
  paint();
  document.fonts.ready.then(()=>{if(frame.isConnected)paint();});
}

function brush(frame,hint,[action,object,draw,bounds],sound,solve){
  const c=canvas(frame),mask=canvas(frame),veil=mask.canvas;
  c.canvas.setAttribute('aria-label',object);c.canvas.setAttribute('role','img');
  const texture=paper();
  function paint(){
    c.drawImage(texture,0,0);c.save();draw(c);c.restore();
  }
  paint();
  document.fonts.ready.then(()=>{if(frame.isConnected)paint();});
  mask.drawImage(texture,0,0);
  mask.fillStyle=draw===coins?'#81714cc9':'#705334c9';mask.fillRect(0,0,960,400);
  const groups=bounds.map(([x,y,w,h])=>{
    const dots=[];
    for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++)dots.push([x+j*w/3,y+k*h/3]);
    const halo=mask.createRadialGradient(x,y,0,x,y,Math.max(w,h)*1.72);
    halo.addColorStop(0,'#f5cf8c9c');halo.addColorStop(1,'#efc18900');
    mask.fillStyle=halo;mask.fillRect(0,0,960,400);
    return dots;
  });
  const sweep=document.createElement('button');
  sweep.textContent='拂過一遍';frame.append(sweep);
  mask.globalCompositeOperation='destination-out';
  let previous=null,done=false,pass=0;
  function wipe(x,y){
    if(done)return;
    if(!previous)sound('page');
    const [x0,y0]=previous||[x,y],steps=Math.max(1,Math.ceil(Math.hypot(x-x0,y-y0)/32));
    for(let step=1;step<=steps;step++){
      const px=x0+(x-x0)*step/steps,py=y0+(y-y0)*step/steps;
      const tip=mask.createRadialGradient(px,py,48,px,py,93);
      tip.addColorStop(0,'#000');tip.addColorStop(1,'#0000');
      mask.fillStyle=tip;mask.fillRect(px-94,py-94,188,188);
      for(const dots of groups){
        for(let i=dots.length-1;i>=0;i--){
          const [a,b]=dots[i];
          if((a-px)**2+(b-py)**2<69**2)dots.splice(i,1);
        }
      }
    }
    previous=[x,y];
    const progress=groups.reduce((sum,pts)=>sum+Math.min(25,49-pts.length),0);
    hint.textContent=action+'　'+progress*2+'%　·　輕擦兩處亮光';
    if(progress===50){
      done=true;mask.clearRect(0,0,960,400);
      hint.textContent=object+'　·　已顯現';
      sweep.hidden=true;solve();
    }
  }
  function track(e){
    const rect=veil.getBoundingClientRect();
    wipe((e.clientX-rect.left)*960/rect.width,(e.clientY-rect.top)*400/rect.height);
  }
  veil.onpointerdown=e=>{veil.setPointerCapture(e.pointerId);previous=null;track(e);};
  veil.onpointermove=e=>{if(veil.hasPointerCapture(e.pointerId))track(e);};
  sweep.onclick=()=>{
    const y=113+96*pass++;previous=null;wipe(42,y);wipe(920,y);
  };
  hint.textContent=action+'　·　輕擦兩處亮光，或按空白';
}

function strike(frame,hint,sound,solve){
  frame.classList.add('signals');
  hint.textContent='輕敲兩件樂器　·　聽見不同的時刻';
  const played=new Set();
  for(const [name,label,caption] of [['drum','擊鼓','低沉鼓聲　·　日午聚市'],['gong','鳴鉦','金屬餘響　·　日落前七刻散市']]){
    const b=document.createElement('button');frame.append(b);
    b.setAttribute('aria-pressed','false');
    instrument(canvas(b,480,350),name==='drum');
    b.append(label);
    b.onclick=()=>{
      sound(name);hint.textContent=caption;
      b.setAttribute('aria-pressed','true');
      b.firstChild.animate([{transform:'scale(.94)'},{transform:'scale(1)'}],{duration:240});
      if(!played.has(name)){played.add(name);if(played.size===2)solve();}
    };
  }
}

// A single sheet at manuscript resolution. Geometry is in these same units so
// the drawings remain sharp on touch screens and moving parts never jitter.
function paper(){
  const c=document.createElement('canvas').getContext('2d');
  c.canvas.width=960;c.canvas.height=400;
  c.fillStyle=wash(c,0,0,960,175,'#aa7543','#e7c797','#f3dcae','#c4955c');
  c.fillRect(0,0,960,400);
  for(let i=0;i<14000;i++){
    c.fillStyle=i%2?'#77472c16':'#fffae42b';
    c.fillRect(Math.random()*960,Math.random()*400,1+Math.random()*5,1+Math.random()*2);
  }
  return c.canvas;
}
function wash(c,x,y,x1,y1,...colors){
  const fill=c.createLinearGradient(x,y,x1,y1);
  colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
  return fill;
}
function path(c,shape,fill,stroke,width=3){
  const p=new Path2D(shape);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
}
function disk(c,x,y,r,fill,stroke,width=3){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function label(c,text,x,y,color='#5b3726',size=33){
  c.font=size+'px Clerk,"Kaiti TC",serif';
  c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;
  c.fillText(text,x,y);
}

function signature(c,d){
  for(let x=88;x<930;x+=140)path(c,'M'+x+' 16v368',null,'#95513455',2);
  // Use the original ledger strokes, including the uneven final flick.
  c.save();c.translate(392,-52);c.scale(.9,.9);
  c.beginPath();c.rect(328,50,236,455);c.clip();ledgerInk(c);c.restore();
  c.save();c.translate(460,0);
  c.fillStyle='#2f2117';autograph(c,0,122,136,true);
  c.fillStyle='#a52e1ba8';autograph(c,-d,122,136,true);
  c.restore();
}

function wheelbase(c,d){
  c.fillStyle='#905a3440';c.fillRect(0,0,960,400);
  const spokes=wash(c,0,142,0,224,'#3b2112','#99522a','#432519');
  path(c,'M160 202H800',null,'#6f472bb0',2);
  for(let x=160;x<=801;x+=16)path(c,'M'+x+' 188v'+(x%80===0?28:14),null,'#4d372496',2);
  for(const side of [-1,1]){
    const shift=side*(238-d*.62);
    c.save();c.translate(480,0);c.scale(side,1);
    path(c,'M225 -4Q210 85 228 148T224 402L252 402Q266 325 249 205T256 -2Z','#3f281bae','#73482d',6);
    path(c,'M259 -4Q241 117 255 195T256 404',null,'#ffe1aab0',6);
    c.restore();
    c.save();c.translate(480+shift,0);
    path(c,'M0 218l'+(-shift)+' 0',null,'#331e15',35);
    path(c,'M0 208l'+(-shift)+' 0',null,'#9e592c',8);
    c.shadowColor='#3e241492';c.shadowBlur=13;c.shadowOffsetX=11;c.shadowOffsetY=13;
    c.fillStyle=wash(c,-24,0,24,0,'#231712','#85422b','#a05e38','#391c0f');
    c.fillRect(-24,70,48,267);c.shadowColor='transparent';
    for(let j=0;j<4;j++)path(c,'M-24 '+(81+j*78)+'h48',null,'#382519',9);
    path(c,'M-43 198H43V237H-43Z',spokes,'#281913');
    path(c,'M-43 210H43',null,'#ca8553',5);c.restore();
  }
}

function stamp(c,d){
  c.save();c.translate(0,22);
  for(let i=0;i<=3;i++)path(c,'M'+(169+207*i)+' 0v350',null,'#8853329e');
  path(c,'M168 0h622M168 350h622M168 111h622M168 118h622',null,'#8853329e');
  ['下','中','上'].forEach((t,i)=>{
    label(c,t+'價',273+207*i,62,'#21170e',59);
    for(let j=0;j<4;j++)path(c,'M'+(198+207*i)+' '+(152+j*54)+'h'+(100+(j*i)%3*21),null,'#5134203b',5);
  });
  c.translate(480-d,232);c.rotate(-.052);
  c.strokeStyle='#94271fc4';c.lineWidth=8;c.strokeRect(-72,-72,144,144);
  c.lineWidth=3;c.strokeRect(-83,-83,166,166);
  ['市','署','之','印'].forEach((t,i)=>label(c,t,30-60*Math.floor(i/2),i%2===0?-32:32,'#912a1e',59));
  c.restore();
}

function streets(c,d){
  for(const [row,offset] of [[0,0],[1,-d]]){
    c.save();c.translate(464+offset,9);
    c.beginPath();c.rect(-350,row*191,700,191);c.clip();
    c.fillStyle='#e9cc97';c.fillRect(-184,1,368,378);
    c.strokeStyle='#462e19';c.lineWidth=8;c.strokeRect(-177,8,354,365);
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      const x=i*117-164,y=24+j*119;
      c.strokeStyle='#63452a';c.lineWidth=3;c.strokeRect(x,y,94,94);
      c.fillStyle='#4d3825a6';
      for(let v=0;v<4;v++)for(let u=0;u<4;u++)c.fillRect(x+5+u*22,y+6+v*22,17,15);
    }
    path(c,'M-181 130H180M-181 250H180M-60 0V384M58 0V384',null,'#a8432ab3',7);
    disk(c,58,130,20,'#952f1b','#fbe0ac',6);
    c.restore();
  }
  path(c,'M108 200H850',null,'#45321e8e',2);
  label(c,'北',800,70);
  path(c,'M800 100l-17 54 17-11 17 11Z','#473720');
  label(c,'西市',808,278);label(c,'示意',808,319);
}

function tiles(c,d){
  c.translate(480,0);
  for(let j=-4;j<4;j++){
    c.save();c.translate(j*120,0);
    const clay=wash(c,0,0,120,0,'#292525','#9c9181','#6a6560','#302c2b');
    path(c,'M0 0H120V311Q60 366 0 311Z',clay,'#23201e',3);
    for(let y=36;y<=280;y+=74)path(c,'M0 '+y+'q60 45 120 0',null,'#302d2a',6);
    c.restore();
  }
  for(let j=-4;j<=4;j++){
    c.save();c.translate(j*120,0);
    const ridge=wash(c,-43,0,43,0,'#2d2726','#7a756d','#99988e','#413e3c');
    path(c,'M-39 0H39V303H-39Z',ridge,'#272423');
    for(let y=10;y<=280;y+=74)path(c,'M-39 '+y+'q39 -29 78 0',null,'#34302e',4);
    disk(c,0,304,44,'#242321','#56504b',5);
    c.translate(0,j?304:304-d*.91);
    disk(c,0,0,45,ridge,j?'#36302d':'#fadb8a',6);
    disk(c,0,0,35,'#4c4842','#181817');
    for(let k=0;k<8;k++){
      c.rotate(Math.PI/4);
      path(c,'M0 7Q-18 17 0 32Q18 17 0 7','#aaa492','#292624',2);
    }
    disk(c,0,0,6,'#beaa83','#393330');
    c.restore();
  }
}

function vessel(c,d){
  const crack='M372 22L364 96L408 146L349 174L390 199L369 281L386 300L351 370';
  for(const half of [0,1]){
    c.save();c.translate(half?d:0,0);
    c.clip(new Path2D(crack+'H'+(half?780:0)+'V22Z'));
    const glaze=wash(c,156,0,576,0,'#371c11','#a35b34','#d89156','#8d4924','#321910');
    path(c,'M260 43Q366 25 473 43V88C606 116 594 268 474 349Q369 365 256 348C151 291 127 141 258 88Z',glaze,'#522610',5);
    path(c,'M250 46Q364 69 484 46L483 29Q370 14 250 29Z','#9a5837','#5b2c17',5);
    path(c,'M257 87Q365 109 474 87M195 143Q365 172 539 143M182 162Q369 199 552 162M245 332Q366 355 487 332',null,'#602c12',8);
    path(c,crack,null,'#e2bc76',5);
    c.restore();
  }
}

function coins(c){
  for(const [x,title] of [[283,'開元通寶'],[677,'乾元重寶']]){
    c.save();c.translate(x,198);
    const patina=wash(c,-155,-155,132,149,'#3c4032','#aba365','#697858','#394534','#58533c');
    disk(c,5,8,162,'#462e23a0');
    disk(c,0,0,163,patina,'#3a3426',8);
    disk(c,0,0,146,null,'#302c22',9);
    disk(c,-2,-3,150,null,'#d1b56f',4);
    c.strokeStyle='#2b2d22';c.lineWidth=14;c.strokeRect(-37,-37,74,74);
    c.fillStyle='#d2b680';c.fillRect(-34,-34,68,68);
    c.strokeStyle='#d4ae65';c.lineWidth=6;c.strokeRect(-38,-39,76,76);
    [[0,-90],[0,94],[94,0],[-94,0]].forEach(([x1,y],i)=>{
      label(c,title[i],x1+3,y+3,'#161e18',76);label(c,title[i],x1,y,'#dac687',76);
    });
    c.restore();
  }
}

function minerals(c){
  c.fillStyle=wash(c,0,0,930,0,'#423225','#5e4c37','#4e3525');c.fillRect(0,0,960,400);
  for(const [x,y,colors] of [[326,209,['#23468a','#567ec5','#8db3da','#141e49']],[633,198,['#5e3778','#87548a','#dab9eb','#261a37']]]){
    c.save();c.translate(x,y);c.rotate(x<500?-.38:.17);
    c.shadowColor='#1a120eac';c.shadowBlur=18;c.shadowOffsetY=13;
    const blue=x<500;
    path(c,blue?'M-135 26L-97 -61L15 -98L121 -54L143 24L62 104L-65 115Z':'M-102 -86L-32 -158L64 -110L109 91L-24 144L-71 94Z',colors[3]);
    c.shadowColor='transparent';
    path(c,blue?'M-135 26L-97 -61L15 -98L-53 -37L-62 40L-65 115Z':'M-102 -86L-18 -48L20 118L-71 94Z',colors[0]);
    path(c,blue?'M-53 -37L15 -98L121 -54L51 -6L-62 40Z':'M-18 -48L64 -110L104 83L20 118Z',colors[1]);
    path(c,blue?'M121 -54L143 24L62 104L51 -6Z':'M-102 -86L-32 -158L64 -110L-18 -48Z',colors[2]);
    path(c,blue?'M-135 26L-53 -37L15 -98L-97 -61Z':'M-102 -86L-32 -158L-18 -48Z','#fff7f68f');
    path(c,blue?'M-62 40L51 -6L62 104L-65 115Z':'M-18 -48L64 -110L-9 -36L16 104Z','#ffffff20','#ffffff65');
    c.restore();
  }
}

function workshop(c){
  c.fillStyle=wash(c,0,0,940,143,'#513c2f','#806047','#553521');c.fillRect(0,0,960,400);
  c.save();c.translate(322,212);c.rotate(-.31);
  const bone=wash(c,0,-26,0,27,'#9a7853','#fff0c7','#c7a372');
  c.shadowColor='#2e2115';c.shadowBlur=9;c.shadowOffsetY=7;
  path(c,'M-214 -24L-124 -28L-110 -16L188 -8L240 0L179 9L-110 16L-124 27L-214 21Z',bone,'#59402e');
  disk(c,-208,-1,48,bone,'#7e6041',4);
  c.shadowColor='transparent';
  disk(c,-208,-1,17,'#5f4430','#81643e');
  for(let j=-172;j<=-130;j+=12)path(c,'M'+j+' -20v40',null,'#836c4b',4);
  c.restore();
  for(let k=0;k<34;k++){
    c.save();c.translate(688+Math.sin(k*11)*126,209+Math.cos(k*3.8)*127);c.rotate(k*1.2);
    path(c,'M-11 -18L10 -25L14 16L-2 11L-12 28Z',k%3?'#d6b992':'#f5dbb3','#745135');
    path(c,'M3 -21L1 5',null,'#79553879',3);
    c.restore();
  }
}

function dateColumn(c){
  c.save();
  for(let x=12;x<960;x+=132)path(c,'M'+x+' 0v400',null,'#6e3c2b63',2);
  c.translate(32,0);c.scale(.735,.735);
  c.beginPath();c.rect(319,0,650,541);c.clip();ledgerInk(c);
  c.restore();
}

function instrument(c,drum){
  c.translate(240,176);
  const bronze=wash(c,-124,-101,117,115,'#382314','#d0a15d','#795327','#f7d795','#764921','#6e4624');
  const hide=wash(c,-130,-82,100,92,'#947148','#fce2ac','#d8a973');
  if(drum){
    disk(c,0,0,143,bronze,'#542515',6);
    disk(c,0,0,133,'#853326','#ac8249',5);
    for(let j=0;j<24;j++){
      c.rotate(Math.PI/12);disk(c,0,121,5,'#eac076','#563921',2);
    }
    disk(c,0,0,105,hide,'#603622',3);disk(c,0,0,92,null,'#ba8950',3);
    disk(c,0,0,23,null,'#ae7044',5);
  }else{
    disk(c,0,0,135,bronze,'#35241c',5);
    disk(c,0,0,115,null,'#674a2b',4);
    for(let r=44;r<110;r+=9)disk(c,0,0,r,null,'#3d240e44',2);
    disk(c,0,0,40,bronze,'#62411e',5);
  }
}
