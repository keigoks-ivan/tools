import { investigate, riverPlaces, riverPanel } from './river.js';
import { autograph } from './handwriting.js';

const go=(command,label,extra='')=>'<button data-command="'+command+'"'+extra+'>'+label+'</button>';
const pin=(id,label)=>go('pin'+id,label);
const step=(id,label)=>go('story-'+id,label);
const say=(who,text)=>'<blockquote><small>'+who+'</small>「'+text+'」</blockquote>';
const p=text=>'<p>'+text+'</p>';
const trail=text=>'<p class="trail">'+text+'</p>';
const note=text=>'<details><summary>史實與虛構</summary><p class="boundary">'+text+'</p></details>';
const wrap=page=>({...page,body:'<div class="last-leaf">'+page.body+'</div>'});
const tau=Math.PI*2;
const ink='取鏡的是我。西市無人允我作抵。';
const market=r=>r.ending==='market';
const stayed=r=>r.origin==='stay';
const hint=(list,i)=>pin(i,'循跡 · '+list[i].title);
const art=(alt,height=360,touch=false)=>'<canvas class="last-art" width="960" height="'+height+'" '+
  (touch?'tabindex="0" role="button"':'role="img"')+' aria-label="'+alt+'"></canvas>';
const progress='<output aria-live="polite"></output>';
const control=(root,id)=>root.querySelector('[data-command="story-'+id+'"]');

// Draw the same two loose ribbon ends on the rubbing and on the mirror
// at the gate. The applied repair is a different layer, never part of the die.
function mirror(c,gap,light=.5){
  const sky=c.createRadialGradient(205+550*light,50,4,480,210,530);
  sky.addColorStop(0,'#846840');sky.addColorStop(.41,'#28413b');sky.addColorStop(1,'#071517');
  c.fillStyle=sky;c.fillRect(0,0,960,360);
  c.save();c.translate(480,283);
  const face=new Path2D();
  for(let i=0;i<360;i++){
    const a=tau*i/360,r=355+12*Math.cos(8*a);
    face.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  face.closePath();
  c.fillStyle='#1b3835';c.fill(face);
  c.strokeStyle='#976733';c.lineWidth=14;c.stroke(face);
  const gold=c.createLinearGradient(-320,-80,310,-204);
  for(const [i,color] of ['#94653c','#f7d999','#ab7548','#ffd890','#8c6a4a'].entries())gold.addColorStop(i/4,color);
  c.lineWidth=5;c.strokeStyle=gold;c.stroke(face);
  c.shadowBlur=6;c.shadowColor='#0d110b';c.shadowOffsetY=6;c.lineCap='round';
  for(const turn of [-1,1]){
    c.save();c.scale(turn,1);
    c.fillStyle=gold;
    c.fill(new Path2D('M65 -144C100 -163 91 -217 150 -198Q195 -180 167 -85Q152 -27 250 -120Q233 -15 134 -17Q70 -17 121 -116Q146 -198 111 -154Z'));
    for(let i=0;i<4;i++){
      c.stroke(new Path2D('M128 -52Q205 -52 213 -132Q221 -195 174 -215Q170 -165 184 -153Q217 -131 188 -91'));
      c.translate(17,15);c.rotate(.036);
    }
    c.restore();
    c.save();c.scale(turn,1);
    c.stroke(new Path2D('M79 -151Q104 -120 65 -103Q40 -92 12 -119M73 -148Q89 -131 60 -113Q39 -102 12 -127M98 -181Q90 -212 60 -207Q81 -177 122 -197'));
    c.fillStyle='#1b2726';c.beginPath();c.arc(121,-182,6,0,tau);c.fill();
    c.restore();
  }
  c.lineWidth=18;c.stroke(new Path2D('M-9 -8Q0 -53 9 -8'));
  if(!gap){
    c.lineWidth=10;c.strokeStyle='#e9bb82';c.stroke(new Path2D('M-13 -123Q0 -138 13 -123'));
  }
  c.restore();
  c.fillStyle='#ffdf9829';
  for(let j=0;j<1200;j++)c.fillRect((243*j)%959,(117*j*j)%359,j%7+1,1);
}

// Each station accepts a finger, a mouse stroke or one Space key per mark.
// The button is enabled only once the player has worked all the way across.
function trace(root,id,marks,render,instruction){
  const canvas=root.querySelector('canvas'),c=canvas.getContext('2d');
  const output=root.querySelector('output'),button=control(root,id);
  let n=0;
  function paint(){
    render(c,n);
    const next=marks[n];
    if(next){
      c.strokeStyle='#fff4c3';c.lineWidth=5;c.shadowColor='#8c3f09';c.shadowBlur=12;
      c.beginPath();c.arc(next[0],next[1],35,0,tau);c.stroke();c.shadowBlur=0;
    }
    button.disabled=!!next;output.textContent=instruction(n)+'　'+n+' / '+marks.length;
  }
  function touch(e){
    const b=canvas.getBoundingClientRect(),m=marks[n];
    if(m&&Math.hypot((e.clientX-b.left)*canvas.width/b.width-m[0],(e.clientY-b.top)*canvas.height/b.height-m[1])<84){
      n++;paint();
    }
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);touch(e);};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))touch(e);};
  canvas.onkeydown=e=>{
    if(e.key!==' '&&e.key!=='Enter')return;
    e.preventDefault();
    if(marks[n]&&!e.repeat){n++;paint();}
  };
  paint();
}

function ledger(c,n){
  const bg=c.createLinearGradient(0,0,960,220);
  bg.addColorStop(0,'#ae7f46');bg.addColorStop(.48,'#f8e1ae');bg.addColorStop(1,'#ce9f5f');
  c.fillStyle=bg;c.fillRect(0,0,960,400);
  c.fillStyle='#56280325';
  for(let i=0;i<900;i++)c.fillRect((i*359)%959,(i*37)%389,i%13+1,.7);
  for(let x=55;x<960;x+=170)c.fillRect(x,20,2,352);
  c.textAlign='center';c.textBaseline='middle';c.font='64px Clerk,serif';
  for(const [i,line] of ['取鏡的是我','西市無人','允我作抵'].entries()){
    for(const [k,glyph] of [...line].entries()){
      c.fillStyle=n>i*2+Math.floor(k/3)?'#27170d':'#422d1f35';
      c.fillText(glyph,820-i*170+Math.sin(k)*4,62+k*65);
    }
  }
  c.fillStyle=n>=7?'#171307':'#422d1f3a';autograph(c,312,98,128,true);
  if(n>=7){
    c.strokeStyle='#903517';c.lineWidth=5;c.strokeRect(96,260,87,83);
    c.fillStyle='#903517';c.font='57px Clerk,serif';c.fillText('沈',141,304);
  }
}
function sign(){
  return {
    body:p('「'+ink+'」沿光點從右往左落筆。點按、拖曳，或選取帳頁按空白鍵。')+
      art('在帳上親筆認下昨日的錯帳',390,true)+progress,
    paint:root=>trace(root,'ink',[[822,76],[822,294],[650,86],[650,260],[477,93],[477,257],[316,182]],ledger,
      n=>n<6?'沿著淡墨，一行一行寫回去。':n===6?'最後，落上自己的名字。':'硯字底下又多了一點。')
  };
}

// 21–26 · The same window holds the rubbing, the knots and the written
// admission. Only the object for the current visit may answer the player.
const windowShot=[-6.78,1.81,24.29,-8.55,1.94,24.52,40];
const ledgerShot=[-7.36,1.71,24.33,-8.209,1.044,24.55,32];
const shop={x:-6.8,y:0,z:24.5,area:'絹行'};
const north={x:0,y:0,z:-46.8,area:'北門'};
const fourth=[
  {...shop,title:'沿鏡背拓紋',hint:'靠近絹行窗紙，照著雙鸞帶尾描下去。',enabled:r=>!r.thread,checked:r=>r.rubbed},
  {x:21,y:0,z:-27.3,title:'工作臺的錄音',area:'井中倒影',hint:'從東北窄巷到水井，沿著聲紋重讀留言。',enabled:r=>r.thread==='tape'&&!r.memory,checked:r=>r.memory},
  {...shop,title:'兩個結',hint:'窗紙穿出一條細線。把兩個結輕輕拉近。',enabled:r=>r.thread==='knot'&&!r.memory,checked:r=>r.memory},
  {...north,title:'借來的一晚',hint:'循紅布往北門，拼回昨天散落的手記。',enabled:r=>r.memory&&!r.remembered,checked:r=>r.remembered},
  {...shop,title:'昨日末筆',hint:'回絹行取筆，決定帳上的空白留給誰。',enabled:r=>r.remembered,checked:r=>r.done}
];
function startFourth(r){
  Object.assign(r,{rubbed:false,thread:null,memory:false,remembered:false,signed:false,done:false,selected:0});
}
function fourthVisit(r){
  if(r.remembered)return 4;
  if(r.memory)return 3;
  return r.thread==='tape'?1:r.thread==='knot'?2:0;
}
function fourthLog(r,arrival){
  const i=fourthVisit(r);
  let body=p(stayed(r)?'阿綾把窗紙揭起一角。你攤開留下來的半張貨單，紙背洇出兩道彎彎的舊痕。':
    '你從井邊帶回來的拓片透了光。缺口兩邊都磨得圓潤，還看得見原先的刀痕。');
  if(!r.rubbed)body+=say('阿綾','阿滿總用指甲去摸那兩根帶子。他說，要摸兩回，才算摸完。');
  else body+=p('鸞鳥的帶尾本來就隔著一線。是我補了那一筆。');
  if(r.memory)body+=p('妹妹說，父親那天還認得人。我跟阿滿借了一晚。');
  if(r.remembered)body+=p('昨天拿西市作抵的是我。爬上屋頂寫下警告的，也是我。');
  if(r.done)body+=p(r.signed?ink:'帳上還空著一行。筆在我袖裡。');
  return {title:arrival?'誰補了這一筆':'沈硯行記',where:'絹行　·　昨日手記',
    body:body+(r.done?'':trail(fourth[i].hint)),actions:r.done?'':hint(fourth,i)};
}
function rubbing(r,action){
  const where='鏡中　·　修復臺';
  if(action==='expose')r.rubbed=true;
  if(!r.rubbed){
    const marks=[[265,243],[332,112],[401,145],[480,160],[560,145],[630,110],[698,241]];
    return {title:'兩隻鸞鳥',where,
      body:p((stayed(r)?'貼好貨單，':'展開拓片，')+'從左向右追著光點，描出兩隻鸞鳥之間的舊痕。也能選取鏡背，按空白鍵逐筆描。')+
        art('沿雙鸞的帶尾描出舊痕',360,true)+progress,
      actions:step('expose','翻開拓紙下的交件單'),
      paint:root=>trace(root,'expose',marks,(c,n)=>{
        mirror(c,n>3,n/7);
        c.lineCap='round';c.strokeStyle='#fff2c3';c.lineWidth=6;c.shadowColor='#fdb55a';c.shadowBlur=12;
        c.beginPath();
        for(let j=0;j<n;j++)if(j===3||j===4)c.moveTo(...marks[j]);else c.lineTo(...marks[j]);
        c.stroke();c.shadowBlur=0;
      },n=>n===7?'兩端光滑。這道縫，原先就有。':n>=4?'光從兩根帶子的縫裡透出來了。':'刀痕還在，順著它描。')};
  }
  if(action==='tape'||action==='knot'){
    r.thread=action;r.selected=fourthVisit(r);
    if(action==='knot')return listening(r,'knot');
    return {title:'檯燈亮了',where:'修復臺　·　昨夜',
      body:p('檯燈倒映在井裡，水底一點紅光正一明一滅。')+trail(fourth[1].hint),actions:hint(fourth,1),sound:'drop'};
  }
  return {title:'取件人是我',where,
    body:p('兩隻鸞鳥銜著的帶尾，原來就隔著一線。你昨天把這道空白當成殘損，補成一圈。')+
      say('沈硯','我把兩邊封死了。')+p('紙底滑出一張填好日期的交件單。明早九點。領件人，沈硯。')+
      note('唐代雙鸞銅鏡、八瓣形鏡各有實物。本作綜合兩種造型，帶尾缺口、寄物規則均屬虛構。'+
        '<br><a href="https://www.chnmuseum.cn/zp/zpml/csp/202008/t20200826_247453.shtml" target="_blank" rel="noopener">中國國家博物館 · 雙鸞銅鏡 ↗</a>　'+
        '<a href="https://www.dpm.org.cn/collection/bronze/233249.html" target="_blank" rel="noopener">故宮博物院 · 月宮鏡 ↗</a>'),
    actions:step('tape','去井邊翻看工作紀錄')+step('knot','對照絹上的鳥紋'),sound:action?'glimpse':null};
}

function pull(root,id,render){
  const c=root.querySelector('canvas').getContext('2d');
  const range=root.querySelector('input'),output=root.querySelector('output'),button=control(root,id);
  function update(){
    const v=range.valueAsNumber/100;
    button.disabled=v<1;
    output.textContent=render(c,v);
    range.setAttribute('aria-valuetext',output.textContent);
  }
  range.oninput=update;update();
}
function soundline(c,v){
  c.fillStyle='#102121';c.fillRect(0,0,960,224);
  for(let i=0;i<146;i++){
    const a=.5+.5*Math.cos(i*.25),b=Math.abs(Math.sin(i*1.71)+Math.sin(i*7)*.4);
    const d=3+a*b*66;
    c.fillStyle=i<146*v?'#fcd892':'#44635d';
    c.fillRect(44+6*i,108-d,4,2*d);
  }
  c.fillStyle='#fef4d4';c.fillRect(43+875*v,12,3,188);
}
function knots(c,v){
  const gold=c.createLinearGradient(0,0,950,0);
  gold.addColorStop(0,'#727949');gold.addColorStop(.53,'#ece0a5');gold.addColorStop(1,'#673313');
  c.fillStyle=gold;c.fillRect(0,0,960,224);
  c.globalAlpha=.09;c.fillStyle='#141513';
  for(let j=0;j<960;j+=9)c.fillRect(j,0,3,224);
  c.globalAlpha=1;
  for(const sign of [-1,1]){
    c.save();c.translate(480+sign*(250-203*v),99);c.scale(sign,sign);
    c.lineWidth=15;c.strokeStyle=sign<0?'#80461e':'#123e4e';
    const rope=new Path2D('M-33 131Q9 53 7 -16C4 -71 -68 -17 -10 29C53 76 75 -51 17 -16Q-54 31 0 31L61 1Q189 21 480 -24');
    c.shadowColor='#412012';c.shadowBlur=9;c.shadowOffsetY=9;c.stroke(rope);
    c.lineWidth=3;c.strokeStyle=sign<0?'#e8b367':'#74b4cd';c.stroke(rope);
    c.restore();
  }
}
function listening(r,action){
  const tape=r.thread==='tape',where=tape?'修復臺　·　昨夜的錄音':'絹行　·　燈下';
  if(action==='hear'){r.memory=true;r.selected=3;}
  if(r.memory)return {title:'借來的一晚',where,
    body:(tape?p('簾子被拉上的聲音。你聽見病床旁的妹妹在留言。'):say('阿綾','他說，修鏡人跟他借一晚。答應我弟弟的是你嗎？'))+
      say('妹妹','哥，爸今天認得人了。一直問你怎麼還沒來。你別說明天。醫生也不知道明天他還記不記得。')+
      say('昨日的沈硯',tape?'我知道寫的是一市。讓我走一晚。明天我一定把人都放出來。':'把西市押上，能讓我走一晚嗎？')+
      p(tape?'錄音停了。你想起那時阿滿一直在拍櫃板。':'線從掌中慢慢滑回窗紙後。手裡留下了一點墨。'),
    actions:hint(fourth,3),sound:'echo'};
  const title=tape?'工作臺的錄音':'兩個結';
  return {title,where,shot:finale[4].shots[r.selected],body:(tape?p('手指沿聲紋往右推。妹妹的留言後面，還疊著你自己的聲音。'):
    p('一段線穿過窗紙。把下方的線慢慢往右拉，讓兩個結扣在一起。'))+
    art(title,224)+'<input type="range" min="0" max="100" value="0" aria-label="'+(tape?'把留言讀到最後':'收緊兩端的結')+'">'+progress,
    paint:root=>pull(root,'hear',(c,v)=>{
      (tape?soundline:knots)(c,v);
      return v<.21?(tape?'簾子拉上了。再往右一點。':'阿綾把線的另一頭繫在了窗上。'):
        v<.57?'「哥，爸今天認得人了。」':v<.88?'「你快來。明天他還能不能認得，誰都不知道。」':
        v<1?'快到盡頭了。還有一句。':tape?'「我知道寫的是一市。」':'「把西市押上，能讓我走一晚嗎？」';
    }),actions:step('hear',tape?'聽完自己的答話':'鬆開手，讓線退回去'),sound:action?'loom':null};
}

function mendSlips(root){
  const row=root.querySelector('.scraps'),out=root.querySelector('output'),save=control(root,'remember');
  let picked=null;
  function pick(b){
    if(!picked){
      picked=b;b.setAttribute('aria-pressed','true');out.textContent='再點另一張，調換兩片的位置。';return;
    }
    if(picked!==b){
      const placeholder=document.createComment('slip');
      picked.replaceWith(placeholder);b.replaceWith(picked);placeholder.replaceWith(b);
    }
    picked.setAttribute('aria-pressed','false');picked=null;
    save.disabled=[...row.children].some((el,i)=>Number(el.dataset.order)!==i);
    out.textContent=save.disabled?'由濃到淡，讓四片紙上的紅線相接。':'墨色接上了。你終於記清昨天的先後。';
    b.focus({preventScroll:true});
  }
  save.disabled=true;out.textContent='左深右淺。點兩張紙調換位置。';
  for(const b of row.children)b.onclick=()=>pick(b);
}
function memory(r,action){
  const where='西市　·　北門下';
  if(action==='remember'){
    r.remembered=true;r.selected=4;
    return {title:'借來的一晚',where,
      body:p('你昨天來過。正午剛過，阿滿抱著摔裂的鏡子。你答應替他補好。')+
        p('井中穿灰藍袍的人就是你。聽完妹妹的留言，你按下手印，簽下「取鏡」，拿西市作抵，換回病床旁的一晚。')+
        p('阿滿先從你眼前消失。餅鋪裡響了三下。你沒答。趁鏡子收走這段記憶以前，你爬上屋頂，給自己留了警告。')+
        say('阿綾','你說明日。我家阿滿，連今日都還沒過完。'),
      actions:pin(4,'回絹行補帳'),sound:'witness'};
  }
  return {title:'破紙上的昨天',where,
    body:p('門下拾到四張手記，紅墨從第一張一路滲到最後。從左往右拼好，接回那一晚。')+
      '<div class="scraps">'+[2,0,3,1].map(i=>'<button aria-pressed="false" data-order="'+i+'" style="--rank:'+i+'">'+
        ['阿滿托鏡','妹妹留言','按印取鏡','屋頂留字'][i]+'</button>').join('')+'</div>'+progress,
    actions:step('remember','按平紙縫，讀完手記'),paint:mendSlips};
}
function account(r,action){
  const where='絹行　·　昨日末筆';
  if(action==='ink'||action==='blank'){
    r.signed=action==='ink';r.done=true;
  }
  if(!r.done)return {title:'空著的一行',where,...sign(),actions:step('ink','留下手書')+step('blank','把筆擱下，留給阿綾')};
  return {title:r.signed?'那個多餘的點':'空著的一行',where:'絹行　·　第四章終',
    body:r.signed?p('你寫下「'+ink+'」那一點墨落在硯字底下。這次，你沒擦。')+
      say('阿綾','這回寫對了？')+say('沈硯','沒有。他看見這一點，就知道是我。')+p('門外，有個人把一直捏在手裡的紅布慢慢放低。'):
      p('你把筆擱在窗臺上。隔了很久，它滾回腳邊。')+say('阿綾','我記了半天別人的名字。這一行，你自己來。')+
      p('你把筆收進袖裡。北門外的腳步聲忽然密了起來。'),sound:action?'loom':null};
}
function fourthPanel(r,view,action=''){
  const i=fourthVisit(r);
  // The knots emerge while the window close-up is still open.
  if(view!==i&&!(view===0&&i===2))return wrap(fourthLog(r,view==='arrival'));
  return wrap(i===0?rubbing(r,action):i<3?listening(r,action):i===3?memory(r,action):account(r,r.done?'':action));
}
function readFourth(r,v){
  startFourth(r);
  r.rubbed=v.rubbed===true;
  if(r.rubbed&&['tape','knot'].includes(v.thread)){
    r.thread=v.thread;r.memory=v.memory===true;
    r.remembered=r.memory&&v.remembered===true;
    r.done=r.remembered&&(r.chapter>4||v.done===true);
    r.signed=r.done&&v.signed===true;
  }
  r.selected=fourthVisit(r);
}
export const finale={
  4:{title:'誰補了這一筆',points:fourth,init:startFourth,panel:fourthPanel,
    spawn:r=>fourthVisit(r)===1?{x:20,y:.03,z:-23.6,yaw:.2}:fourthVisit(r)===3?{x:0,y:.03,z:-41,yaw:0}:{x:-2,y:.03,z:24.5,yaw:-Math.PI/2},
    shots:[windowShot,[21,2.23,-27.95,21,.59,-29,31],[-7.21,1.64,24.39,-8.279,1.57,24.54,36],
      [0,1.55,-44.94,0,1.94,-49.82,41],ledgerShot]}
};

export function restoreFinale(r,value){
  readFourth(r,value);
  if(r.chapter>=5)readFifth(r,value);
  if(r.chapter===6)readSixth(r,value);
}

// 27–32 · Unfold the cloth, turn between the two echoes, then decide
// which leads to follow. A visit to an old exhibit never restarts its scene.
const threshold=[0,1.386,-46.48,0,.894,-48.922,35];
const returns=[
  {x:6.8,y:0,z:24.5,title:'隔板回敲',area:'餅鋪櫃底',hint:'回到餅家，蹲在木板旁，等他敲完三下。',checked:r=>r.knocked},
  {...shop,title:'補上手書',hint:'帳簿還在老地方。取出袖裡的筆，到絹行補寫。',checked:r=>r.signed},
  ...riverPlaces.slice(0,3).map((q,i)=>({...q,checked:r=>r.found.includes(i)}))
].map(q=>({...q,enabled:r=>r.openLedger&&!r.done&&!r.finale&&!q.checked(r)}));
const returnShots=[
  [6.76,.91,24.55,8.19,.46,24.52,42],ledgerShot,
  [-2.72,1.65,-18.54,-4.25,1.27,-19.39,42],
  [23.51,7.14,-13.96,26.02,6.56,-13.8,45],
  [12.2,1.33,6,12.72,.45,7.35,43]
];
const fifth=[{...north,title:'展開紅布',hint:'在北門下，沿紅布從左往右，一道一道揭開摺痕。',checked:r=>r.done,enabled:()=>true},...returns];
const proof=r=>r.knocked&&r.signed&&r.found.length>=2;
function startFifth(r){
  Object.assign(r,{fold:0,drum:false,chime:false,openLedger:false,waiting:false,selected:0,done:false});
}
function atGate(r){
  if(r.selected>0&&returns[r.selected-1]){
    const q=returns[r.selected-1];
    if(q.x===24.5)return {x:24.5,z:-7.3,y:.03,yaw:0};
    return q.z===7.5?{x:12.8,y:.03,z:5.45,yaw:Math.PI}:{x:q.x-Math.sign(q.x)*2,y:.03,z:q.z,yaw:Math.sign(q.x)*Math.PI/2};
  }
  return {x:.1,y:.03,z:-42,yaw:0};
}
const historicalChime=()=>note('《唐六典》卷二十記載，兩京市場正午擊鼓聚眾，日落前七刻擊鉦散市，各三百聲。未時的鼓是劇中回聲。市署散市與宵禁、關城門分屬不同事情。'+
  '<br><a href="https://zh.wikisource.org/wiki/唐六典_(四庫全書本)/卷20" target="_blank" rel="noopener">《唐六典》卷二十 · 兩京諸市署 ↗</a>');

function unfold(r){
  const objects=['小餅袋','半截紅線','一點燈油','一片碎瓦','一把麵粉','六隻手印'];
  const fold=r.fold;
  const cloth=objects.map((item,i)=>go('story-fold'+i,
    '<span>'+(i<fold?item:i===fold?'揭開':'')+'</span>',(i===fold?'':' disabled')+
    ' aria-label="第'+(i+1)+'摺，'+(i<fold?item:'掀開布面')+'" class="'+(i<fold?'revealed':'')+'"')).join('');
  return {title:'一匹紅布',where:'北門　·　斜陽',
    body:p(fold?'你把布角往旁邊移了一點。每道摺裡，都站起一個赤衣人。':'門前的紅布起了六道摺。第一道摺裡，有人把袖口翻了過來。')+
      '<div class="creases">'+cloth+'</div>'+
      trail((fold?'領頭人的袖子上，縫著一塊小小的餅袋。':'從左向右，逐一揭開布摺。')+'　'+fold+' / 6'),
    paint:root=>control(root,'fold'+fold).focus({preventScroll:true}),sound:fold?'paper':null};
}
function turnMirror(root){
  const c=root.querySelector('canvas').getContext('2d'),range=root.querySelector('input');
  const button=control(root,'turn'),status=root.querySelector('output');
  function update(){
    const t=range.valueAsNumber/100;
    c.fillStyle='#132729';c.fillRect(0,0,960,265);
    for(const side of [-1,1]){
      const x=480+side*320;
      c.save();c.translate(x,133);
      const active=t*side>0;
      c.strokeStyle=active?'#fdd799':'#938269';c.lineWidth=4;
      c.fillStyle=side<0?'#76372d':'#8d6b39';
      if(active){c.shadowColor='#ffe081';c.shadowBlur=18;}
      for(const radius of [69,56,side<0?51:17]){
        c.beginPath();c.arc(0,0,radius,0,tau);c.fill();c.stroke();
      }
      c.shadowBlur=0;
      for(let j=0;j<5;j++){
        const radius=(j+1)*30;
        c.beginPath();c.arc(-side*69,0,radius,side<0?-.6:Math.PI-.6,side<0?.6:Math.PI+.6);
        c.lineWidth=active?2+Math.abs(t)*3:1;c.stroke();
      }
      c.restore();
    }
    c.save();c.translate(480,134);c.rotate(t*1.13);
    c.strokeStyle='#f5d592';c.lineWidth=8;
    c.fillStyle='#726343';c.beginPath();c.ellipse(0,0,88,31,0,0,tau);c.fill();c.stroke();
    c.fillStyle='#ffe1a2';c.beginPath();c.moveTo(0,-89);c.lineTo(-10,-21);c.lineTo(10,-21);c.fill();c.restore();
    const tuned=Math.abs(t)>.72;
    button.disabled=!tuned;
    button.dataset.command='story-'+(tuned?t<0?'drum':'chime':'turn');
    button.textContent=tuned?t<0?'把鏡面轉向鼓聲':'把鏡背轉向鉦聲':'循聲轉鏡';
    status.textContent=tuned?t<0?'低鼓。餅爐裡的火又旺了。':'清鉦。指尖貼著門，門板在顫。':'移動下方的鏡鈕，向左循低鼓，向右追清鉦。';
  }
  range.oninput=update;update();
}
function father(){
  return {title:'六個守門人',where:'北門　·　斜陽',sound:'witness',
    body:say('陸七','那天我拉住鏡框，五個街坊上來幫忙。一匹紅布纏了六雙手。人進去了，這六道影子倒還能在外頭走。')+
      say('阿綾','阿爹。')+say('陸七','綾兒，你先別替他說話。沈家郎君，鏡子要你答一聲，昨兒的帳，今天認不認？')+
      art('左邊是低鼓，右邊是清鉦',265)+'<input type="range" min="-100" max="100" value="0" aria-label="朝左轉向鼓聲，朝右轉向鉦聲">'+progress,
    paint:turnMirror,actions:step('turn','循聲轉鏡')};
}
function gate(r,action){
  if(r.fold<6){
    if(action==='fold'+r.fold)r.fold++;
    if(r.fold<6)return unfold(r);
  }
  if(!r.chime){
    if(action==='drum')r.drum=true;
    if(action==='chime')r.chime=true;
    if(!r.chime){
      if(!r.drum)return father();
      return {title:'日頭又高了',where:'東北十字街　·　舊回聲',shot:[6.94,1.98,24.56,8.245,1,24.52,41],
        body:p('同一張餅又冒起熱氣。低頭一看，方才掉在地上的餅屑都回到了餅邊。')+
          say('陸七','我每回都聽這一通。鼓把人喊來。再聽一百遍，也送不了一個人回家。')+
          p('你一摸衣袖，筆還在，行記也還在。紅影伸手扶了你一把。')+historicalChime(),
        actions:step('chime','等鼓聲過去，循鉦聲回去'),sound:'drum'};
    }
  }
  if(action==='account')r.openLedger=true;
  if(!r.openLedger)return {title:'還差一聲',where:'北門　·　散市前',sound:'gong',
    body:p('金屬的顫音沿門板傳到手心。第二百九十九聲散盡，四周只剩兩個人的呼吸。最後一下被紅布裹住。')+
      say('陸七','你帶鏡走，這一市就永遠停在這兒。你替我們留下，孩子們都能回家。這條街，往後只剩你一個。')+
      say('沈硯','若讓原先寄鏡的人來領呢？')+
      say('陸七','得有人認下錯帳，還要有兩頭對得上的憑據。最難的是讓他自己伸手。昨天他朝你伸了那麼久。')+
      say('陸七','我不敢拿他們的命再押一回。寫你自己的名吧。求你了。')+historicalChime(),
    actions:step('account','趁還有時間，攤開證物')};
  if(action==='place'){r.done=true;r.selected=0;}
  return r.done?fifthEnd(r):dossier(r);
}

function dossier(r){
  let body='';
  const evidence=['車單上，阿滿的名字排在你前面。','簷下的描樣保留了雙鸞，還有孩子的指印。','溝裡的木牌寫著阿滿寄鏡待補。'];
  body+=r.found.map(i=>p('<b>'+riverPlaces[i].area+'</b>　'+evidence[i])).join('');
  body+=say('沈硯',r.found.length>=2?'兩處都對得上。阿滿才是原先的領鏡人，我只能代他保管。':'手上只有一件憑據。再找一件對得上的，就能證明鏡子是誰的。');
  body+=p(r.knocked?'那半片藍絹在掌心一緊。另一半還在阿滿手裡。':'餅鋪的櫃板後響了三下。這回，他等著。')+
    p(r.signed?'昨日的取鏡人已經認了錯帳。':'還有一行字，阿綾等你親手寫。');
  const list=returns.flatMap((q,k)=>q.enabled(r)?[pin(k+1,'<span>'+q.area+'</span>'+q.title)]:[]);
  if(list.length)body+='<div class="choices">'+list.join('')+'</div>';
  body+=trail(proof(r)?'兩路物證、藍絹和手書都在。可以請阿滿來領鏡了。':
    '已查 '+r.found.length+' 路　·　'+(r.knocked?'已回敲':'未回敲')+'　·　'+(r.signed?'已認帳':'未認帳')+'。此刻也可以先放鏡，解開紅布前都能回頭。');
  return {title:'把帳攤開',where:'西市　·　北門內',body,shot:threshold,
    actions:(r.chapter===5?step('place','把銅鏡放到門檻上'):step('resolve','回到門檻'))+
      (list.length?go('map','輿圖 · 就近落腳'):'')};
}

function returnToBread(r,action){
  const where='餅鋪　·　他還沒睡';
  if(action==='knock')r.waiting=true;
  if(!r.waiting)return {title:'他還沒睡',where,sound:'knock3',
    body:p('你坐在地上，背靠櫃板，和另一頭的人一樣高。')+
      '<div class="ash-knocks"><span aria-hidden="true"><i></i><i></i><i></i></span>木板後，三下。</div>',
    actions:step('knock','輕輕回他一下')};
  if(action==='silk'){
    r.waiting=false;r.knocked=true;r.bread=3;r.selected=0;
    return {title:'藍絹的另一頭',where,sound:'loom',
      body:p('你沒拉。直到那一頭輕輕扯了一下，才把領憑接到掌心。')+
        p('阿滿的小指頭在木縫裡停了一會兒，慢慢縮了回去。'),actions:pin(0,'帶著領憑回北門')};
  }
  return {title:'等他鬆手',where,sound:action?'knock1':null,
    body:say('阿滿','你剛才掀得太快啦。我餅都掉了。')+say('沈硯','對不住。這回我等你。')+
      art('藍絹慢慢從櫃板下伸出',224)+'<input type="range" value="0" aria-label="等他將藍絹慢慢遞過來">'+progress,
    paint:root=>pull(root,'silk',(c,v)=>{
      c.fillStyle='#44210f';c.fillRect(0,0,960,224);
      for(let i=0;i<970;i++){
        c.fillStyle=i%2?'#c6833b33':'#2d190b77';
        c.fillRect(0,(i*73)%223,(i*37)%900,1);
      }
      c.fillStyle='#120b06';c.fillRect(0,85,960,20);
      c.save();c.translate(480,92);c.scale(1,.15+v);
      c.fillStyle='#2a666b';c.fillRect(-161,0,322,96);
      c.strokeStyle='#e5be6b';c.lineWidth=3;c.strokeRect(-149,1,298,88);
      c.fillStyle='#eee2b2';c.font='64px Clerk,serif';c.fillText('滿',-31,66);c.restore();
      return v===1?'線頭一動。他鬆手了。':'慢慢推進，等他遞出來。';
    }),actions:step('silk','接住藍絹')};
}
function returnToShop(r,action){
  const where='絹行　·　櫃前';
  if(action!=='ink')return {title:'留著給他改',where,...sign(),actions:step('ink','等阿綾按下手印')};
  r.signed=true;r.selected=0;
  return {title:'留著給他改',where,sound:'witness',body:say('阿綾','硯字底下，多了一點。')+
    say('沈硯','留著吧。有個人看見會替我改。')+p('阿綾把帳簿推回來。這一次，紙上也有她的手印。'),
    actions:pin(0,'帶著手書回北門')};
}
function revisit(r,i,action){
  if(i===1)return returnToBread(r,action);
  if(i===2)return returnToShop(r,action);
  const j=i-3;
  let wrong=false,stage='';
  if(action==='back')stage='back';
  if(/^turn[0-3]$/.test(action))stage=action.slice(4);
  if(action.startsWith('solve')){
    const answer=action.slice(5);
    wrong=!investigate(r,j,answer);
    if(!wrong)r.selected=0;
    else if(j===2&&/^[0-3]$/.test(answer))stage=answer;
  }
  const page=riverPanel(r,j,stage,wrong);
  if(r.found.includes(j)){
    page.actions=pin(0,'帶著物證回北門');page.sound='echo';
  }else page.sound=wrong?'page':action?'drop':null;
  return page;
}
function gateLog(r){
  return {title:'沈硯行記',where:'北門　·　斜陽',
    body:p(r.signed?'帳上有我親手認下的一筆。':'阿綾把筆推還給我。它還在袖子裡。')+
      p(r.knocked?'我手裡的半截絹，另一頭還在孩子手裡。':'餅鋪的櫃板後，還欠阿滿一聲。')+
      trail(r.chime?'還差最後一聲。靠近北門聽陸七把話說完。':r.drum?'鼓聲讓所有人又回到原地。回北門找陸七。':'北門有一匹紅布。捏住布角的人，袖口上縫著一隻餅袋。'),
    actions:hint(fifth,0)};
}
function fifthEnd(r){
  return {title:'門檻上',where:'北門　·　第五章終',shot:threshold,
    body:p('銅鏡碰上門檻，發出很輕的一聲。陸七把紅布的末端交給你。')+
      (proof(r)?p('門縫底下，藍絹的另一半探出個角。'):p('還來得及。你沒鬆手，誰也沒有催。'))};
}
function fifthPanel(r,view,action=''){
  if(r.done)return wrap(fifthEnd(r));
  if(view===0)return wrap(gate(r,action));
  if(Number.isInteger(view)&&fifth[view]?.enabled(r))return wrap(revisit(r,view,action));
  if(r.openLedger){
    const page=dossier(r);
    page.actions=pin(0,'回門檻放鏡');
    return wrap(page);
  }
  return wrap(gateLog(r));
}
function readFifth(r,v){
  startFifth(r);
  if(Number.isInteger(v.fold))r.fold=Math.max(0,Math.min(6,v.fold));
  r.drum=r.fold===6&&v.drum===true;
  r.chime=r.fold===6&&v.chime===true;
  r.openLedger=r.chime&&v.openLedger===true;
  r.waiting=r.openLedger&&!r.knocked&&v.waiting===true;
  r.done=r.openLedger&&(r.chapter>5||v.done===true);
  if(!r.done&&Number.isInteger(v.selected)&&fifth[v.selected]?.enabled(r))r.selected=v.selected;
}
finale[5]={title:'六個守門人',points:fifth,init:startFifth,panel:fifthPanel,
  spawn:atGate,shots:[[0,1.47,-43.37,0,1.784,-49.21,47],...returnShots]};

// 33–38 · Looking at a price is reversible. Only the last gesture commits
// the ending. A replay at the threshold keeps the evidence just recovered.
const sixth=[{...north,title:'第三百聲',hint:'到北門的門檻前。最後一響之前，仍然能回街上補查。',checked:r=>r.done,enabled:()=>true},...returns];
const silkShot=[.173,1.912,-47.252,0,.872,-48.836,30];
const breadShot=[7.27,1.72,24.412,8.284,1.079,24.733,41];
const again=()=>step('again','回到第三百聲前重選');
const rethink=()=>step('backToGate','先不解開紅布');
function startSixth(r){
  Object.assign(r,{openLedger:true,choice:null,finale:null,taps:0,detached:false,review:false,selected:0,done:false});
}
function lastVisit(r){
  return {title:'第三百聲',where:'北門　·　門檻',shot:threshold,
    body:p(market(r)?'城裡的燈一盞接一盞，從餅家窗下亮到你腳邊。每盞都有人等。':
      '你把白籤翻到背面。被你墊住的那個「滿」字，在斜光下還看得見。')+
      p(stayed(r)?'七秒的錄音終於放完。父親叫了你一聲「小硯」，又笑你怎麼長這麼大，還把自己的名字寫錯。':
      '空白的錄音走完七秒。窗紙上浮出昨夜的病房筆記。「他喊我小硯。笑我字還寫錯。」')+
      say('陸七','一響就落定了。想好了，你自己解開。')+
      (proof(r)?p('另一半絹從門縫裡伸了出來。兩隻鳥隔著一道細縫相望。'):
        trail('若想讓阿滿自己來領，還缺'+[r.found.length<2?'第二路物證':'',r.knocked?'':'櫃板下的回聲',r.signed?'':'認帳的手書'].filter(Boolean).join('、')+'。')),
    actions:step('home','取鏡回家')+step('stay','以身替押')+(proof(r)?step('release','讓阿滿來領 · 先聽清代價'):'')+step('review','回頭補查')};
}

function tieTag(c,n){
  mirror(c,false,.28+n*.08);
  c.fillStyle='#e7d6a5';c.fillRect(72,26,116,302);
  c.strokeStyle='#875128';c.lineWidth=3;c.strokeRect(77,32,106,290);
  c.fillStyle='#331a0b';c.font='51px Clerk,serif';c.textAlign='center';
  for(const [i,glyph] of [...'明日取鏡'].entries())c.fillText(glyph,130,84+i*51);
  c.beginPath();c.arc(130,286,11,0,tau);c.fill();
  c.strokeStyle='#b1361b';c.lineWidth=12;c.shadowColor='#2c0904';c.shadowBlur=6;
  const cord=new Path2D('M40 352L130 286');
  if(n>1)cord.quadraticCurveTo(224,307,295,277);
  if(n>2)cord.bezierCurveTo(386,242,455,343,480,272);
  if(n>3)cord.bezierCurveTo(578,108,658,335,499,288);
  if(n>4)cord.bezierCurveTo(335,264,466,155,487,265);
  if(n>5)cord.bezierCurveTo(510,310,575,332,644,316);
  c.stroke(cord);c.shadowBlur=0;
}
function pledge(c,n){
  const bg=c.createLinearGradient(0,170,960,190);
  bg.addColorStop(0,'#97683d');bg.addColorStop(.43,'#f2dba5');bg.addColorStop(1,'#bd925e');
  c.fillStyle=bg;c.fillRect(0,0,960,360);
  c.fillStyle='#5d39152f';
  for(let x=30;x<960;x+=150)c.fillRect(x,18,2,324);
  c.fillStyle='#371607';c.font='72px Clerk,serif';c.textAlign='center';
  for(const [i,glyph] of [...'作抵'].entries())c.fillText(glyph,709,142+i*99);
  for(const [i,glyph] of [...'西市'].entries()){
    c.globalAlpha=n>i?.095:1;c.fillText(glyph,557,132+i*107);
  }
  c.globalAlpha=1;c.fillStyle=n>=4?'#241207':'#4132212c';autograph(c,402,114,121,true);
  if(n===3){
    c.fillStyle='#241207';c.font='104px Clerk,serif';c.fillText('沈',404,150);
  }
}
function soleChoice(r){
  const home=r.choice==='home',marks=home?[[130,286],[295,277],[480,272],[568,217],[437,218],[644,316]]:[[557,108],[557,224],[402,115],[402,249]];
  return {title:home?'那張白籤':'獨留鏡中',where:'門檻　·　取捨',shot:threshold,
    body:p(home?'把白籤繫回鏡鈕，你能帶著昨夜回西安。西市會永遠停在未時。':
      '抵物欄裡寫著一整座西市。抹掉那兩個字，換上你的名字。門外的人都能回家，你會留在這裡。')+
      art(home?'穿過白籤，繞鏡鈕打結':'抹去西市，再署名沈硯',360,true)+progress,
    paint:root=>trace(root,'commit',marks,home?tieTag:pledge,n=>n===marks.length?(home?'白籤已繫妥。':'抵物欄裡只剩一個名字。'):
      (home?'沿光點牽動紅線，或按空白鍵。':n<2?'沿光點擦掉西市，或按空白鍵。':'沿光點填入自己的名字。')),
    actions:step('commit',home?'收起銅鏡，解開紅布':'按下手印，替他們留下')+rethink()};
}
function price(r){
  return {title:'把昨天還回去',where:'門檻　·　鏡背',shot:silkShot,
    body:say('陸七','退了這筆，借來的也得還。你能回自己的年月。可你爹認得你的那一晚，你會忘乾淨。連記下來的字、錄下來的聲音，都得留下。')+
      p(stayed(r)?'錄音裡，父親在笑。你終於聽清第七秒的聲音。那是你自己也跟著笑了。':'你記不起父親怎麼笑了。但你還記得自己坐在床沿聽，兩隻鞋很濕，暖氣很足。')+
      say('阿滿','沈家哥哥，你再坐一會兒。我等得住。')+
      art('拉開兩截絹，讓補過的線重新透光')+'<input type="range" aria-label="將兩端藍絹各退半分" value="0">'+progress,
    paint:root=>pull(root,'loosen',(c,v)=>{
      mirror(c,v>.83,.43+.14*v);
      for(const sign of [-1,1]){
        c.save();c.translate(480+sign*v*140,158);c.scale(sign,1);
        c.fillStyle='#2f666cda';c.fillRect(0,-20,510,42);
        c.fillStyle='#f5d891';c.fillRect(0,-15,510,2);c.fillRect(0,15,510,2);c.restore();
      }
      c.save();c.globalAlpha=v*v;c.shadowColor='#ffffd8';c.shadowBlur=36;c.fillStyle='#fffbe6';c.fillRect(476,75,8,160);c.restore();
      return v===1?'那一晚的白光從縫裡透了出來。':'慢慢拉開兩截絹，退去昨天的補筆。';
    }),actions:step('loosen','讓出那一線空白')+step('backToGate','把兩截絹分開，再想想')};
}
function knockAtGate(r,action){
  if(r.taps<3&&action==='rap'+r.taps)r.taps++;
  const beats=[0,1,2].map(i=>'<i class="'+(i<r.taps?'lit':'')+'"></i>').join('');
  const taps=r.taps;
  return {title:'掌心底下',where:'門檻　·　餅鋪的暗號',shot:silkShot,
    body:p('你把鏡子平放在兩截藍絹上。這回，由你先敲三下。')+
      (taps<3?'<div class="last-call">'+step('rap'+taps,'<span>'+beats+'</span>輕敲鏡背　'+taps+' / 3')+'</div>':
        '<div class="last-call"><span>'+beats+'</span></div>'+p('很久都沒人回應。那隻手還在等你鬆開。'))+
      trail('若讓阿滿領回鏡子，父親認得你的那一晚也會還回去。'),
    paint:root=>control(root,taps===3?'answer':'rap'+taps).focus({preventScroll:true}),
    actions:(taps===3?step('answer','鬆手，等他來領'):'')+rethink(),sound:action.startsWith('rap')?'knock1':null};
}
function tomorrow(r){
  return {title:'明日取鏡',where:'結局一　·　西安',shot:threshold,
    body:p('你把白籤繫回鏡鈕。第三百聲響起，修復室的門自動開了。')+
      p(stayed(r)?'手機裡那個熟悉的聲音還在。你戴上耳機，按了一遍，又一遍。':
        '錄音仍舊空白。你照著筆記，一字一字把父親昨晚說的話打進手機。')+
      p('早上九點，交件簿上有你的簽名。你把筆帽扣好。樓下賣餅的打來，問今天怎麼又多訂了一份。')+
      p(r.knocked?'聽筒裡響了三下。你把手指貼在桌面上，始終沒能落下去。':'你下樓拿餅。留給另一個人的那一半，到了晚上還在冒熱氣。')+
      trail('全劇終'),actions:again()};
}
function guest(r){
  return {title:'長安留客',where:'結局二　·　鏡裡的西市',shot:threshold,
    body:p('第三百聲落下。街對面有人用力咳嗽，有人捲起簾子，抱怨買賣才剛開張，怎麼就要收攤。')+
      p('你跨過門檻，卻又走回同一條空街。聲音都在門外。')+
      p(market(r)?'那些燈一盞盞熄了。最後一盞滅前，有人把一張餅從窗縫送進來。':'白籤上的名字一個個淡了。最後只剩你的名字。紙背慢慢沁出一圈餅油。')+
      p(stayed(r)?'你靠著門柱，把父親那段錄音放給門外的人聽。':'你照著病房筆記，一個字一個字，念給門外的人聽。')+
      say('阿滿','你那個硯字，我阿姊也說錯了。')+
      p('這回是你先敲了三下。外頭六雙手搶著回你，敲得亂七八糟。')+trail('全劇終'),actions:again()};
}
function breakfast(){
  return {title:'餅還是熱的',where:'結局三　·　西市散場',shot:breadShot,
    body:p('第四下，從你掌心底下傳來。')+say('阿滿','我來領。')+
      p('手上一輕。第三百聲響起，萬千腳步從四面湧來。')+
      p('餅鋪的空櫃上，半張大的被拿走，只剩半張小的。又過了一會兒，一小角從窗外遞回來，湊在小的那邊。')+
      say('阿綾','好了。這下你大，我小。'),
    actions:step('wake','睜開眼睛')};
}
function today(r){
  return {title:'今天',where:'尾聲　·　西安病房',finalImage:true,
    body:p('病房裡的鐘走得很準。你不知道自己昨天有沒有來過。你拿著兩份早飯，輕手輕腳地坐下。')+
      p(market(r)?'你把床頭的小燈開了。隔簾的床也亮起一盞。':'你翻過白籤。上面什麼也沒寫。你用它墊住了總在晃的床頭桌。')+
      say('父親','你哪位？')+p('你照例想報上名字。話到了嘴邊，先把餅掰開了。')+
      say('沈硯','我姓沈。您吃大的還是小的？')+say('父親','大的給我。小的涼得快，你先吃。')+
      p('你把椅子拖近些。這次，沒有人催你走。')+trail('全劇終'),actions:again()};
}
function curtain(r,action){
  if(r.finale==='release'&&action==='wake')r.done=true;
  const page=r.finale==='home'?tomorrow(r):r.finale==='stay'?guest(r):r.done?today(r):breakfast();
  if(action==='commit'||action==='answer')page.sound='gong';
  if(action==='wake')page.sound='hushBell';
  return page;
}
function finalGate(r,action){
  if(action==='backToGate'||action==='resolve')startSixth(r);
  if(action==='review'&&!r.choice)r.review=true;
  if(r.review)return dossier(r);
  if(!r.choice){
    if(action==='home'||action==='stay'||(action==='release'&&proof(r)))r.choice=action;
    else return lastVisit(r);
  }
  const release=r.choice==='release';
  if(release&&action==='loosen')r.detached=true;
  if((!release&&action==='commit')||(release&&r.taps===3&&action==='answer'&&proof(r))){
    r.finale=r.choice;r.done=!release;
    return curtain(r,action);
  }
  return !release?soleChoice(r):r.detached?knockAtGate(r,action):price(r);
}
function sixthPanel(r,view,action=''){
  if(r.done&&action==='again')startSixth(r);
  if(r.finale)return wrap(curtain(r,action));
  if(view===0)return wrap(finalGate(r,action));
  if(Number.isInteger(view)&&sixth[view]?.enabled(r))return wrap(revisit(r,view,action));
  return wrap({title:view==='arrival'?'第三百聲':'沈硯行記',where:'北門　·　鏡鈕上的紅布',
    body:p('紅布裹住了最後一聲。取回鏡子，那一市就永遠停在未時。留下自己，門外的人都能回家。')+
      p(proof(r)?'門縫下露出一角藍絹。阿滿就在另一頭。':'阿滿還在餅鋪等著。放手之前，隨時能循地圖回頭補查。')+
      trail(sixth[r.selected].hint),actions:hint(sixth,r.selected)});
}
function readSixth(r,v){
  startSixth(r);
  if(['home','stay'].includes(v.choice)||(v.choice==='release'&&proof(r)))r.choice=v.choice;
  if(r.choice==='release'&&v.detached===true){
    r.detached=true;
    if([1,2,3].includes(v.taps))r.taps=v.taps;
  }
  if(r.choice&&v.finale===r.choice&&(r.choice!=='release'||r.taps===3)){
    r.finale=r.choice;r.done=r.finale!=='release'||v.done===true;
  }
  r.review=!r.choice&&v.review===true;
  if(Number.isInteger(v.selected)&&sixth[v.selected]?.enabled(r))r.selected=v.selected;
}
finale[6]={title:'第三百聲',points:sixth,init:startSixth,panel:sixthPanel,spawn:atGate,shots:[threshold,...returnShots]};
