import { autograph } from './handwriting.js';

// The damp layer is separate from the writing. Crossing each name with the
// cloth clears just that patch of silt and exposes the original hand.
function wipeBill(root){
  const paper=root.querySelector('.river-bill canvas'),ink=paper.getContext('2d');
  const w=paper.width,h=paper.height;
  const fog=document.createElement('canvas');fog.width=w;fog.height=h;
  const mud=fog.getContext('2d');
  let seed=742;
  const grain=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const names=[[399,175],[234,134],[229,228]];
  for(const [x,y] of names){
    for(let a=0;a<310;a++){
      const s=grain()*6.283,r=grain()*87;
      mud.beginPath();mud.arc(x+r*Math.sin(s),y+r*Math.cos(s),3+grain()*22,0,6.283);
      mud.fillStyle=['#422a1b67','#8d683b6e','#66452e87'][a%3];mud.fill();
    }
  }
  mud.globalCompositeOperation='destination-out';
  function draw(){
    ink.clearRect(0,0,w,h);
    ink.lineWidth=1;ink.strokeStyle='#6b420955';
    for(let j=58;j<w;j+=163){ink.beginPath();ink.moveTo(j,22);ink.lineTo(j-2,h-21);ink.stroke();}
    ink.fillStyle='#42301c';ink.font='80px Clerk,serif';ink.textAlign='center';ink.textBaseline='middle';
    ink.fillText('領',619,98);ink.fillText('者',611,182);
    ink.fillStyle='#55361c';ink.font='103px Clerk,serif';ink.fillText('滿',399,176);
    ink.fillStyle='#171814';autograph(ink,232,131,96,true);
    ink.drawImage(fog,0,0);
  }
  draw();
  const progress=root.querySelector('.river-bill output');
  const save=root.querySelector('[data-command="river-solverub"]');
  save.disabled=true;
  const traced=new Set();
  function rub(x,y){
    const edge=mud.createRadialGradient(x,y,27,x,y,86);
    edge.addColorStop(0,'#000');edge.addColorStop(1,'#0000');
    mud.fillStyle=edge;mud.fillRect(x-86,y-86,172,172);
    names.forEach(([a,b],i)=>{if(Math.hypot(a-x,b-y)<55)traced.add(i);});
    if(traced.size===3){
      mud.clearRect(0,0,w,h);save.disabled=false;
      progress.textContent='新舊兩筆，登記的是同一面鏡。';
    }else progress.textContent='已顯字跡　'+traced.size+' / 3';
    draw();
  }
  const touch=e=>{
    const b=paper.getBoundingClientRect();
    rub((e.clientX-b.left)*w/b.width,(e.clientY-b.top)*h/b.height);
  };
  paper.onpointerdown=e=>{paper.setPointerCapture(e.pointerId);touch(e);};
  paper.onpointermove=e=>{if(paper.hasPointerCapture(e.pointerId))touch(e);};
  paper.onkeydown=e=>{
    if(!['Enter',' '].includes(e.key))return;
    e.preventDefault();
    const next=names.find((_,i)=>!traced.has(i));
    if(next)rub(...next);
  };
}
function alignEaves(root){
  const range=root.querySelector('.river-glass input'),svg=root.querySelector('.river-glass svg');
  const save=root.querySelector('[data-command="river-solvealign"]');
  const aim=Number(range.dataset.aim);
  function align(){
    const shift=range.valueAsNumber-aim;
    const locked=Math.abs(shift)<=3;
    svg.querySelector('.water').setAttribute('transform','translate('+(locked?0:shift*1.55)+' 0)');
    svg.classList.toggle('locked',locked);
    root.querySelector('.river-glass output').textContent=locked?'第四座，水裡只有兩截絹。':
      '將兩側的金線對齊，再看哪座倉沒有倒影。';
    save.disabled=!locked;
  }
  range.oninput=align;align();
}
function reflections(r){
  const roof='<path d="M4 54Q32 52 41 25L45 18 50 25Q60 52 86 54L79 59H11Z M11 60H79V86H11Z"/>'+
    '<path fill="none" stroke="#202423" stroke-width="4" d="M20 83V64M69 83V64M32 83V64H57V83M4 53H85"/>';
  const facades=Array.from({length:6},(_,i)=>'<g transform="translate('+(32+98*i)+' 0)">'+roof+'</g>');
  return '<div class="river-glass"><svg viewBox="0 0 644 198" aria-hidden="true"><g fill="#e5bd81">'+facades.join('')+
    '<path d="M23 11H26V97H23ZM617 11H620V97H617Z"/></g><path d="M0 98H644" stroke="#b8dad9"/>'+
    '<g class="water"><g transform="translate(0 196) scale(1 -1)" fill="#6b9fa7">'+facades.map((roof,i)=>i===3?
      '<path class="gap" d="M347 48L374 51L362 86L385 78L389 50L406 47L397 90L344 89Z"/>':roof).join('')+
    '<path stroke="#edc786" stroke-width="3" d="M24.5 11V98M618.5 11V98"/></g></g></svg>'+
    '<input aria-label="平移水影，比對兩邊的金線" type="range" min="0" max="100" data-aim="'+(r.origin==='stay'?62:38)+'" value="'+(r.origin==='stay'?14:86)+'">'+
    '<output aria-live="polite"></output></div>'+action('描下斷口','solvealign');
}

// The branch, physical evidence, door and lamps are shared by the map,
// the 3D scene and the checkpoint. Route numbers also index the map pins.
export const riverPlaces=[
  {x:-5.1,z:-19,y:0,title:'查驗貨車',area:'街面',hint:'沿東大街往北，查左手邊沾泥的貨車。',proof:'一鏡兩領',note:'車上的帳，領者本是「滿」。我自己的名字擠在他下面。'},
  {x:24.5,z:-13.8,y:5.56,title:'比對水影',area:'屋脊',hint:'沿北大街往東，在香鋪前面向屋簷按空白或「攀」，再走上屋脊。',proof:'兩半領憑',note:'沒倒影的倉，簷下掛著兩截絹。雙鸞各銜半個小手印。'},
  {x:12.8,z:7.5,y:0,title:'拼合木牌',area:'溝岸',hint:'十字街口向東，沿右手邊的藍絹，找纏線的木樁。',proof:'先寄後取',note:'阿滿先寄，沈硯後領。我來之前，鏡子就有主了。'},
  {x:35,z:0,y:0,title:'推開倉門',area:'無影倉',hint:'沿北大街向東，走到兩扇封著泥印的倉門前。'},
  {x:44,z:0,y:0,title:'翻看貨單',area:'倉內',hint:'穿過倉門，走近秤盤。每翻一張，念出一個名字。'}
];
export const makeRiver=origin=>({chapter:2,origin,done:false,started:false,found:[],selected:origin==='stay'?2:1,open:false,lights:0,ending:null});
export function decodeRiver(text){
  let value;
  try{value=JSON.parse(text);}catch{return null;}
  if(!['stay','return'].includes(value?.origin))return null;
  const r=makeRiver(value.origin);
  if(value.started!==true)return r;
  r.started=true;
  if(Array.isArray(value.found))r.found=[...new Set(value.found.filter(i=>[0,1,2].includes(i)))];
  r.open=!!r.found.length&&value.open===true;
  if(r.open&&[1,2,3].includes(value.lights))r.lights=value.lights;
  if(r.lights===3&&['market','studio'].includes(value.ending))r.ending=value.ending;
  r.selected=Number.isInteger(value.selected)&&value.selected>=0&&value.selected<=(r.open?4:3)?
    value.selected:r.open?4:r.found.length?3:r.selected;
  r.done=!!r.ending;
  return r;
}
export function riverSpawn(r){
  if(r.open)return {x:38,z:0,y:.03,yaw:Math.PI/2};
  const previous=r.found.at(-1);
  if(previous===0)return {x:-3.25,z:-19,y:.03,yaw:2.96};
  if(previous===1)return {x:24.5,z:-13.8,y:5.78,yaw:2.24};
  if(previous===2)return {x:12.8,z:6,y:.03,yaw:1.31};
  return r.origin==='stay'?{x:-19,z:23.5,y:.03,yaw:0}:{x:20,z:-26.5,y:.03,yaw:3.25};
}
export const names=['羅三娘','何六','安小乙'];
export function investigate(r,i,choice){
  if(i===3){
    if(choice!=='open'||!r.found.length||r.open)return false;
    r.open=true;r.selected=4;
  }else if(i===4){
    if(!r.open||r.ending)return false;
    if(r.lights<3){
      if(choice!=='flip')return false;
      r.lights++;
    }else{
      if(choice!=='market'&&choice!=='studio')return false;
      r.ending=choice;r.done=true;
    }
  }else{
    if(![0,1,2].includes(i)||r.found.includes(i)||choice!==['rub','align','0'][i])return false;
    r.found.push(i);r.selected=r.open?4:3;
  }
  return true;
}

const prompts=['收了誰的錢','缺了一座屋頂','水裡的昨天','門上的月牙','一盞一盞'];
const branch={
  stay:['織機響了','絹行後院','織機底下滑出半張貨單，撕口旁留著一個「滿」字。紙背有一行囑託。','我家阿滿若來，勞你替他把餅分開。他嫌燙，又不肯等。　綾'],
  return:['明日取鏡','後坊井邊','你抓緊那根藍線，從井邊上了岸。疊起白籤與拓片，才看見自己填平了雙鸞之間的縫。','拓片夾著一絲絹。和路溝裡那匹逆水而上的藍絹，一模一樣。']
};
const history=[
  '開元二十年敕令允許錢帛兼用。這筆絹與鏡的交易為故事虛構。',
  '西市北大街呈東西走向。六座倉、兩截青絹和消失的水影是劇中的線索。',
  '西市東北十字街較早的路溝以木板、立柱護壁。木牌和逆流的絹是為故事設計的。'
];
const reference=[
  ['https://zh.wikisource.org/wiki/唐會要/卷088','《唐會要》卷八十八'],
  ['https://www.sxhm.com/info/industry/detail/13160.html','陝西歷史博物館 · 西市遺址'],
  ['https://www.sxhm.com/info/industry/detail/13160.html','陝西歷史博物館 · 西市路溝']
];
const delivery={
  market:['誰家沒有燈','名冊順著水光漂回西市。水面上映出街口，天色漸暗。','絹行的窗紙上，慢慢洇出一個「綾」字。'],
  studio:['紙上最早的一筆','你把名冊送入水盆。修復臺上的紙一張張褪去墨色，只剩最早落筆的那一行。','一個名字被雨水泡散，還能看清開頭的三點水。']
};
const action=(label,id)=>'<button data-command="river-'+id+'">'+label+'</button>';
const choices=items=>'<div class="choices">'+items.join('')+'</div>';
const proof=i=>'<p><b>'+riverPlaces[i].proof+'</b>　'+riverPlaces[i].note+'</p>';
const routes=r=>choices(riverPlaces.slice(0,3).map((q,i)=>action(
  '<span>'+q.area+'</span>'+['循車轍，查誰領了鏡','登屋脊，辨倉頂的倒影','沿藍絹，拼木牌上的殘字'][i]+(r.found.includes(i)?'　✓':''),'pin'+i)));
const truth=r=>r.found.length===3?'車帳、水影和木牌都對上了。先寄鏡的是阿滿，後來代領的人是我。':
  r.found.length===2?'兩條線索指向同一件事。有一個人替另一個人領了鏡。':'還有兩處沒查。若有疑問，隨時可以回街上。';

export function riverPanel(r,i,step='',wrong=false){
  const [lead,place,scene,note]=branch[r.origin];
  let title=prompts[i],where=riverPlaces[i]?.area,body='',actions='',paint;
  if(i==='arrival'||i==='log'){
    const log=i==='log';
    title=log?'沈硯行記':'水上來書';where=place+'　·　'+lead;
    body='<p>'+scene+'</p><blockquote>'+note+'</blockquote>';
    if(log){
      body+=r.found.map(j=>proof(j)).join('');
      if(r.lights)body+='<p>已應燈　'+names.slice(0,r.lights).join('、')+'</p>';
      if(r.ending)body+='<p>名冊已送往'+(r.ending==='market'?'西市':'修復臺')+'。'+delivery[r.ending][1]+'</p>';
    }
    body+='<p class="trail">'+(r.ending?'回到街上，仍然可以查驗其餘物證。':r.open?'倉門已開。仍可到街上查驗。':r.found.length?'倉門的封泥已裂。現在能進倉，也能再查一處。':'藍絹逆水往東。任查一處，就能找到可以入倉的憑據。')+'</p>'+routes(r);
    if(r.found.length&&!r.ending)actions=action(r.open?'回到倉內秤盤':'追蹤無影倉','pin'+(r.open?4:3));
  }else if(i<3){
    if(r.found.includes(i)){
      body=proof(i)+'<p>「'+['拿絹付的帳。那這面鏡子，怎麼又有人來領？','原來要分開，才能一人拿一半。','我來以前，它已經有主了。'][i]+'」</p>'+
        '<details><summary>史實與虛構</summary><p class="boundary">'+history[i]+'</p><a href="'+reference[i][0]+'" target="_blank" rel="noopener">'+reference[i][1]+' ↗</a></details>';
      actions=action(r.open?'去秤盤翻單':'前往無影倉','pin'+(r.open?4:3));
      if(r.found.length<3)actions+=action('再查一處','log');
    }else if(i===0){
      if(!step)body='<p>車已卸空，帳上沒有一文錢。細看這一進一出，絹竟是付鏡的貨價。</p>'+
        '<div class="manifest">入　青絹一匹<br>出　八花鏡一面</div>'+action('翻到背面，查領貨人','back');
      else{
        body='<p>紙背沾了濕泥。在泥痕上來回擦拭，或選取帳紙按空白鍵，一筆一筆看清領貨人。</p>'+
          '<div class="river-bill"><canvas width="766" height="352" tabindex="0" role="button" aria-label="擦去帳上的濕泥"></canvas>'+
          '<output aria-live="polite">已顯字跡　0 / 3</output></div>'+action('收好車帳','solverub');
        paint=wipeBill;
      }
    }else if(i===1){
      body='<p>屋脊上掛著斷絹。斷口朝東，直指一排倉頂。移動下方的滑桿，讓水裡的屋簷和岸上重合。</p>'+reflections(r);
      paint=alignEaves;
    }else{
      const angle=step===''?(r.origin==='stay'?1:3):Number(step);
      body='<p>木牌上只剩半行。轉動牌面，讓水線兩邊的朱記合圓，再讀上下兩行字。</p>'+
        '<div class="join"><div style="transform:rotate('+angle*90+'deg)">先收　阿滿寄鏡</div><div>後領　沈硯取鏡</div></div>'+
        '<div class="turn">'+action('↶ 左轉','turn'+((angle+3)%4))+action('↷ 右轉','turn'+((angle+1)%4))+action('合讀','solve'+angle)+'</div>';
      if(wrong)body+='<p class="retry" role="status">朱記還缺一半，再轉一轉。</p>';
    }
  }else if(i===3){
    if(!r.found.length)body='<p>門上封泥完好。先查一處，找到這間倉收過貨的憑據。</p>'+routes(r);
    else{
      body='<p>'+['車底的泥片嵌進門上的月牙形缺口。','雙鸞和門上兩截絹正好拼成一對。','木牌在門上輕叩三下，裂紋從泥印中央展開。'][r.found.at(-1)]+'</p>'+r.found.map(j=>proof(j)).join('');
      actions=action('推開倉門','open');
    }
  }else if(!r.ending){
    body='<p>秤盤上壓著三張貨單。每翻過一張，就把背面的人名念出來。</p>';
    if(r.lights)body+='<div class="manifest">'+names.slice(0,r.lights).join('　')+'</div><p>「'+names[r.lights-1]+'。」　窗外亮起第'+['一','二','三'][r.lights-1]+'盞燈。</p>';
    if(r.lights<3)actions=action('翻第'+['一','二','三'][r.lights]+'張貨單','flip');
    else{
      body+='<blockquote>「慢些念。我得知道是哪一家答的。」</blockquote><p>窗下的水盆裡，映出修復臺。最早那一張紙上，名字只剩個三點水。</p><p class="trail">'+truth(r)+'</p>';
      actions=action('送回西市，逐戶點燈','market')+action('送往修復臺，查最早的墨跡','studio');
    }
  }else{
    const [heading,scene,detail]=delivery[r.ending];
    title=heading;where='終　·　'+(r.ending==='market'?'西市':'修復臺');
    body='<p>'+scene+'</p><blockquote>'+detail+'</blockquote><p class="trail">第二章完　·　第三章　小的那一半</p>';
    actions=action('重看行記','log');
  }
  return {title,where,body,actions,paint};
}
