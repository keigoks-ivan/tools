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
}
