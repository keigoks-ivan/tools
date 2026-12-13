import * as T from 'three';
import { paint, instances, random, swifts, trunkMaterial } from './environment.js';
import { createArchitecture } from './architecture.js';
import { createMarket } from './market.js';

const {sin,cos,PI,hypot}=Math,tau=PI*2,both=[-1,1];
const gold=0xe3b36c,bronze=0x936039,wood=0xad6433,dark=0x522d21,red=0xaa301b;

export const site={
  id:'daming',name:'大明宮',title:'缺字家書',subtitle:'丹鳳門外 · 雨後斜陽',reward:'雙雁封紙',
  intro:'天寶元年，有人上言在丹鳳門前見過神仙。宮門照舊緊閉，只有木車旁的小案壓著半封濕透的家書。杜葵託沈硯尋回雨水沖走的一個字。她怕阿耶讀錯了，天黑還坐在門外。',
  history:'《唐六典》記丹鳳門在大明宮正南。天寶元年正月，田同秀上言在門前看見玄元皇帝，《舊唐書》記的是他的說法。考古所見墩臺基座東西長 74.5 米、南北寬 33 米，五條門道各寬 8.5 米，與含元殿同軸。東西直連宮牆，未設雙闕。門樓設色參考懿德太子墓《闕樓圖》。車篷參考李震墓牛車圖。街溝與行樹借鑑唐長安其他街道，非此處出土原貌。樓高、坊牆距離及門下陳設為推演，雙雁家書為虛構。',
  sources:[
    ['《唐六典》卷七 · 尚書工部','https://zh.wikisource.org/wiki/%E5%94%90%E5%85%AD%E5%85%B8/%E5%8D%B707'],
    ['《舊唐書》卷九 · 玄宗下，天寶元年正月','https://zh.wikisource.org/zh/%E8%88%8A%E5%94%90%E6%9B%B8/%E5%8D%B79'],
    ['何歲利〈唐大明宮考古新成果與宮城建築布局〉，丹鳳門一節','https://img.dpm.org.cn/Uploads/file/2025/07/17/1752722606mrRKbMRSX218986.pdf#page=5'],
    ['龔國強〈有關隋唐長安城城門的幾個問題〉，轉載','https://www.sohu.com/a/298107916_199807'],
    ['陝西歷史博物館 · 懿德太子墓《闕樓圖》','https://www.sxhm.com/collections/detail/9972.html'],
    ['中國國家博物館 · 牛車伴遠行，李震墓壁畫','https://www.chnmuseum.cn/yj/xscg/xslw/201812/t20181224_33171.shtml'],
    ['〈從土地使用的觀點看唐長安城的空間結構〉，街溝與行樹','https://bp.ntu.edu.tw/001/Upload/1352/ckfile/fe87a208-99c7-4b78-9804-852ef668e1c6.pdf']
  ],
  spawn:{x:0,z:36,yaw:0,pitch:-.126},bounds:[-74.55,74.55,-48.7,42],
  opening:[6.53,2.07,31.52,0,8.86,-32,45],
  sky:{fog:0xe2bd95,density:.00412,sun:0xffdaac,power:4.18,hemisphere:0xbad8fa,earth:0xae7556,ambient:1.38,sky:0xffe9d4,angle:[-47,33,27]},
  points:[
    {x:-4.5,z:24.2,y:1.12,title:'車旁拾信',hint:'朝宮門走，到左前方的木車旁',radius:3.25,
      shot:[-4.565,1.965,24.851,-5.346,.873,23.721,36],
      text:'杜葵把家書夾進青絹裡躲雨。她說，阿耶每天背著竹笥在東邊等她收工。信上兩隻雁還在，中間卻白了一塊。',
      button:'展開濕信',sound:'hushPaper',
      result:'「阿耶，今夜　等我。」隔著紙摸到一道凹痕。杜葵說，寫字時墊的木板還在最西的門道下。'},
    {x:-22.8,z:-33.4,y:1.07,title:'西門下拓痕',hint:'面向宮門，到最左門道找木板',radius:3.55,
      shot:[-22.38,1.674,-33.658,-22.81,.996,-35.073,38],
      text:'舊筆痕壓在木紋裡。用指腹隔紙輕擦，找出兩隻雁的輪廓。',play:rub,sound:'paper',
      result:'雁翅中夾著一道墨影，顛倒著看不清。拿到門前淺水邊，借倒影讀一遍。'},
    {x:0,z:-7.9,y:.44,title:'水光補字',hint:'回到門前中央，找水窪邊的銅鏡',radius:3.56,
      shot:[.34,1.202,-8.145,0,.151,-9.85,40],
      text:'拖動金色的筆影，讓它與水中的墨痕疊合。也能用下方的方向鍵移動。',play:join,sound:'hushWater',
      result:'原來是個「莫」字。阿耶，今夜莫等我。紙背另有一行小字。「飯還熱，您先吃。」到最東的門道找竹笥。'},
    {x:22.8,z:-33.4,y:1.031,title:'東門下還信',hint:'到最右門道，把信放回竹笥',radius:3.55,
      shot:[23.076,2.137,-34.361,22.803,.974,-35.179,41],
      text:'笥裡只剩一雙箸。阿耶已把另一雙包在乾淨的絹裡，像是要留給晚歸的女兒。',
      button:'將信夾進絹裡',sound:'hushCloth',
      result:'門後傳來細細的咀嚼聲。竹笥輕輕一動，退回一張雙雁封紙。背面寫著「吃了，還熱」。'}
  ],build
};

function birds(c,x,y,scale,color){
  c.save();c.translate(x,y);c.scale(scale,scale);
  c.fillStyle=c.strokeStyle=color;c.lineCap=c.lineJoin='round';
  for(const d of both){
    c.save();c.scale(d,1);c.lineWidth=3;
    c.fill(new Path2D('M13 -22 Q26 -39 34 -29 Q41 -23 29 -12 Q21 -4 30 1 L69 -19 L89 -38 Q87 -9 56 7 L79 14 L53 16 L59 24 Q17 16 19 1 C20 -14 41 -28 13 -22'));
    c.stroke(new Path2D('M48 18 Q52 25 76 32 M43 20 Q47 31 63 34 M33 -1 Q58 -15 61 -37 Q66 -25 59 -13'));
    c.restore();
  }
  c.restore();
}

// The small bundled ledger font does not contain the complete letter.
// Each path is one brush stroke. The missing word uses the exact same
// impression on the paper, the bronze mirror and the alignment surface.
const script={
  阿:[
    'M11 16 Q26 14 33 10 Q37 9 41 15 L27 38 Q45 52 33 66 Q27 71 19 60 Q35 61 27 46 L22 39 L30 17 Q17 23 11 16',
    'M8 14 Q16 15 19 20 L16 81 Q14 98 10 92 Q8 88 10 73 Q13 28 8 14',
    'M37 16 Q50 16 83 9 Q89 8 96 14 Q94 17 67 18 L43 21 Z',
    'M39 35 Q44 35 47 40 L47 61 Q44 71 41 62 Z',
    'M43 38 L62 32 Q68 30 70 37 L63 54 L66 58 L45 61 L44 57 L58 54 L61 39 Q45 44 43 38',
    'M74 16 Q83 15 84 21 L82 81 Q80 94 72 95 L58 81 Q75 86 75 79 Q79 33 74 16'
  ],
  耶:[
    'M4 17 Q26 15 46 9 Q52 8 57 14 Q32 17 12 23 Z',
    'M13 19 Q20 18 22 23 L21 64 L15 67 Q17 31 13 19',
    'M18 34 Q30 30 39 29 L40 33 L19 39 Z M18 47 L40 41 L41 45 L20 52 Z',
    'M4 68 Q20 67 56 51 Q52 57 13 75 Q6 76 4 68',
    'M37 15 Q46 15 46 22 L43 85 Q39 98 37 88 Q40 34 37 15',
    'M56 21 L82 13 Q89 13 92 20 L74 44 Q102 67 83 77 Q79 79 68 67 Q86 73 83 62 L70 45 L81 21 L62 27 Z',
    'M53 19 Q61 18 63 25 L61 88 Q59 98 56 93 Q54 88 55 80 Q58 41 53 19'
  ],
  今:[
    'M45 5 Q57 8 54 14 Q22 49 3 51 Q37 23 45 5',
    'M51 14 Q68 28 97 39 Q85 47 77 43 Q58 27 51 14',
    'M38 36 Q55 36 56 48 Q49 52 38 36',
    'M23 61 Q40 60 62 53 Q70 52 73 60 Q66 64 49 87 Q41 97 38 94 Q40 87 60 61 Q41 66 31 68 Z'
  ],
  夜:[
    'M42 4 Q53 5 56 14 Q55 23 48 18 Z',
    'M10 26 Q45 23 83 17 Q89 16 94 22 L42 27 Q17 35 10 26',
    'M32 31 Q39 32 39 38 Q17 65 3 66 Q24 48 32 31',
    'M24 53 Q31 53 31 61 L29 88 Q26 100 23 90 Z',
    'M56 27 Q66 28 65 32 Q56 49 36 58 Q53 38 56 27',
    'M56 41 L75 36 Q83 35 84 42 Q63 86 32 91 Q60 76 74 43 Q60 48 56 41',
    'M51 51 Q62 50 62 60 Q54 62 51 51',
    'M42 57 Q60 73 97 81 Q86 91 75 87 Q54 75 42 57'
  ],
  莫:[
    'M8 18 Q35 17 79 10 Q86 9 92 15 Q87 16 64 17 Q34 20 18 24 Q12 24 8 18',
    'M26 7 Q36 6 37 13 Q40 32 36 29 Q32 27 26 7',
    'M63 3 Q74 5 70 12 Q64 23 54 28 Q62 13 63 3',
    'M23 31 Q31 30 33 35 L34 57 Q30 64 27 56 Z',
    'M29 32 Q51 30 67 25 Q74 24 78 31 L70 53 Q68 59 64 55 L31 59 L31 54 L63 50 L67 32 Q38 38 29 36 Z',
    'M32 43 Q48 40 57 39 Q61 39 62 43 L34 47 Z',
    'M7 70 Q43 67 81 60 Q87 59 94 66 Q84 68 61 68 L16 76 Q11 76 7 70',
    'M45 56 Q54 56 54 61 Q47 91 8 96 Q42 80 45 56',
    'M52 68 Q70 84 96 88 Q89 94 77 95 Q66 92 52 68'
  ],
  等:[
    'M25 4 Q34 6 32 11 Q19 28 5 30 Q19 18 25 4',
    'M24 17 Q41 10 47 15 Q46 19 25 22 Z M31 20 Q42 21 39 30 Q36 31 31 20',
    'M57 3 Q66 3 65 10 Q54 24 44 29 Q55 13 57 3',
    'M58 16 Q85 8 90 15 L60 21 Z M67 17 Q80 21 77 28 Q73 32 67 17',
    'M22 38 L71 29 Q76 29 79 35 L29 43 Z M44 25 Q54 25 54 32 L50 51 L45 53 Z',
    'M8 53 Q45 49 84 42 Q90 42 95 48 Q67 47 17 58 Z',
    'M14 68 L80 57 Q87 57 87 63 Q67 62 21 73 Z',
    'M58 50 Q67 49 67 57 L66 85 Q65 95 59 96 L46 85 Q58 88 59 83 Z',
    'M27 73 Q43 75 40 84 Q36 89 27 73'
  ],
  我:[
    'M33 11 Q45 10 45 17 Q26 25 10 26 Q26 19 33 11',
    'M6 41 L83 25 Q89 25 93 31 L16 47 Z',
    'M27 24 Q36 21 37 30 Q34 64 35 83 Q31 97 27 93 L15 81 Q27 85 28 80 Z',
    'M7 66 Q22 64 48 47 Q42 59 14 73 Z',
    'M46 6 Q56 4 56 13 Q58 66 86 81 L90 65 Q91 83 95 91 Q92 98 82 93 Q53 79 46 6',
    'M75 42 Q83 47 80 51 Q60 78 37 84 Q64 66 75 42',
    'M67 8 Q81 9 81 18 Q77 24 67 8'
  ]
};
function hand(c,letter,x,y,size=108){
  c.save();c.translate(x,y);c.scale(size/100,size/100);
  c.transform(1,-.026,-.043,1,-47,-47);
  for(const stroke of script[letter])c.fill(new Path2D(stroke));
  c.restore();
}

function station(el,label){
  const canvas=document.createElement('canvas');
  canvas.width=720;canvas.height=344;canvas.setAttribute('aria-label',label);
  canvas.style.cssText='width:100%;display:block;touch-action:none;cursor:crosshair;max-height:31dvh';
  const controls=document.createElement('div');controls.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:8px 0';
  const readout=document.createElement('div');readout.setAttribute('aria-live','polite');
  el.append(canvas,controls,readout);
  function button(text,fn){
    const node=document.createElement('button');node.type='button';node.textContent=text;
    node.style.cssText='flex:1;min-width:48px;padding:9px 6px;min-height:44px';
    node.onclick=fn;controls.append(node);
  }
  function drag(fn){
    function at(e){
      const b=canvas.getBoundingClientRect();
      fn(360*(e.clientX-b.left)/b.width,172*(e.clientY-b.top)/b.height);
    }
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);at(e);};
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))at(e);};
  }
  const c=canvas.getContext('2d');c.scale(2,2);
  return {c,button,drag,readout};
}

// A coarse occupancy grid works equally well with a fingertip or a mouse.
// Keyboard users can uncover one contiguous strip with each activation.
function rub(el,r,api){
  const {c,button,drag,readout}=station(el,'隔紙輕擦，顯出舊筆痕');
  const cells=new Set((Array.isArray(r.rub)?r.rub:[]).filter(n=>Number.isInteger(n)&&n>=0&&n<72));
  let finished=false;
  // Keep the grain fixed while the rubbing spreads under the fingertip.
  const paper=document.createElement('canvas');
  paper.width=720;paper.height=344;
  const g=paper.getContext('2d');
  g.scale(2,2);
  const wash=g.createRadialGradient(172,74,27,180,92,224);
  wash.addColorStop(0,'#f7e6bc');wash.addColorStop(.71,'#dabb85');wash.addColorStop(1,'#95633d');
  g.fillStyle='#6c4026';g.fillRect(0,0,360,172);
  g.fillStyle=wash;g.fillRect(4,4,352,164);
  g.strokeStyle='#93512e8f';g.lineWidth=.62;
  for(const k of [9,12])g.strokeRect(k,k,360-2*k,172-2*k);
  birds(g,180,92,1.701,'#7344261a');
  const rng=random(742);
  const fibers=paper.cloneNode(),f=fibers.getContext('2d');
  f.scale(2,2);
  for(let i=0;i<3600;i++){
    f.fillStyle=i%3?'#fffbef52':'#67372035';
    f.fillRect(6+346*rng(),7+158*rng(),.7+3.4*rng(),.54);
  }
  g.drawImage(fibers,0,0,360,172);
  function draw(){
    c.drawImage(paper,0,0,360,172);
    c.save();c.beginPath();
    for(const n of cells){
      const u=26+n%12*28,v=21+Math.floor(n/12)*26;
      c.moveTo(u+22,v);c.ellipse(u,v,22,21,.26,0,tau);
    }
    c.clip();c.fillStyle='#3b3631';c.fillRect(11,11,338,150);
    birds(c,180,92,1.748,'#e6ce9a');
    c.save();c.translate(180,85);c.scale(.46,-.46);c.fillStyle='#d2b27cbd';hand(c,'莫',0,0);c.restore();
    c.drawImage(fibers,0,0,360,172);
    c.restore();
    readout.textContent='雙雁拓痕　'+Math.min(100,Math.floor(cells.size*100/49))+' %';
  }
  function reveal(x,y){
    if(finished||!api.alive())return;
    const n=cells.size;
    for(let k=0;k<72;k++)if(hypot(26+k%12*28-x,21+Math.floor(k/12)*26-y)<52)cells.add(k);
    if(n===cells.size)return;
    draw();r.rub=[...cells];
    if(cells.size>=49){finished=true;api.finish();return;}
    if(Math.floor(n/12)!==Math.floor(cells.size/12)){api.sound('paper');api.save();}
  }
  drag(reveal);
  button('橫擦一遍',()=>{
    for(let k=0;k<72;k++)if(!cells.has(k)){
      for(let i=0;i<12;i++)reveal(26+i*28,21+26*Math.floor(k/12));
      break;
    }
  });
  draw();
}

function join(el,r,api){
  const {c,button,drag,readout}=station(el,'將兩道錯開的字影疊合');
  let finished=false;
  let x=Number.isFinite(r.inkX)?r.inkX:72,y=Number.isFinite(r.inkY)?r.inkY:56;
  function draw(){
    const bg=c.createLinearGradient(0,0,0,172);
    bg.addColorStop(0,'#173440');bg.addColorStop(.51,'#3a696d');bg.addColorStop(1,'#132731');
    c.fillStyle=bg;c.fillRect(0,0,360,172);
    c.strokeStyle='#efda9e42';c.lineWidth=.65;
    for(let j=0;j<12;j++){
      c.beginPath();c.ellipse(180,91,23+j*15,4+j*7,0,0,tau);c.stroke();
    }
    birds(c,180,82,1.911,'#aba88e54');
    c.fillStyle='#101c20';hand(c,'莫',180,86);
    c.fillStyle='#ffd77dcd';hand(c,'莫',x,y);
    readout.textContent='筆影相合　'+Math.max(0,100-Math.floor(hypot(x-180,y-86)*.74))+' %';
  }
  function move(u,v){
    if(finished||!api.alive())return;
    x=r.inkX=T.MathUtils.clamp(u,51,309);
    y=r.inkY=T.MathUtils.clamp(v,53,119);draw();
    if(hypot(x-180,y-86)<=13){finished=true;api.finish();}
  }
  drag(move);
  for(const [label,a,b] of [['左',-18,0],['上',0,-15],['下',0,15],['右',18,0]])
    button(label,()=>{move(x+a,y+b);if(!finished&&api.alive())api.save();});
  draw();
}

// Pier centres follow the excavated span. The ten leaves remain shut.
const portal=8.5,pitch=12.3,doorZ=-48.5;
function gate(s){
  const {box,rod,oval,solid,plain,metal,mats,loop,rng}=s;
  const face=paint(1024,512,c=>{
    c.fillStyle='#837a72';c.fillRect(0,0,1024,512);
    for(let j=0;j<32;j++)for(let i=-1;i<16;i++){
      const v=Math.floor(209+28*rng()-45*Math.exp(-.33*(31-j)));
      const x=i*64+(j%2)*32;
      c.fillStyle='rgb('+v+','+(v-5)+','+(v-13)+')';
      c.fillRect(x,j*16,63,15);
      c.fillStyle='#dccab1a3';c.fillRect(x,j*16,63,1.5);
    }
    for(let i=0;i<52000;i++){
      c.fillStyle=i%3?'#3f382822':'#fff7ed52';
      c.fillRect(1024*rng(),512*rng(),4*rng(),3*rng());
    }
  });
  face.wrapS=face.wrapT=T.RepeatWrapping;
  face.anisotropy=4;
  const stone=new T.MeshStandardMaterial({map:face,bumpMap:face,bumpScale:.016,roughness:.79,vertexColors:true});
  // Unwrap in metres so joints continue around the piers. The wall is
  // darker at the damp footing and between the rows of timber posts.
  function block(x,z,w,h,d,side){
    const geo=new T.BoxGeometry(w,h,d,1,8,9),p=geo.attributes.position;
    const normal=geo.attributes.normal,colors=[];
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),y=p.getY(i)+h*.5,v=p.getZ(i);
      geo.attributes.uv.setXY(i,(Math.abs(normal.getX(i))>.6?v:u)/6.33,y/3.16);
      const occlusion=side?1:.51+.49*T.MathUtils.smoothstep(v,d*.5-11,d*.5);
      const stain=(.42+.48*T.MathUtils.smoothstep(y,0,1.83))*(1-.25*T.MathUtils.smoothstep(y,h-.8,h));
      colors.push(stain*occlusion*.834,stain*occlusion*.812,stain*occlusion*.778);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    s.item(geo,stone,x,h*.5,z);
  }
  const rail=paint(768,96,c=>{
    c.fillStyle='#2c5d5b';c.fillRect(0,0,768,96);
    for(let j=0;j<8;j++){
      c.save();c.translate(48+96*j,48);
      for(let k=0;k<8;k++){
        c.rotate(PI/4);c.fillStyle=k%2?'#bc5d38':'#cd9e5e';
        c.beginPath();c.moveTo(0,4);c.bezierCurveTo(-17,14,-8,26,0,34);
        c.bezierCurveTo(8,26,17,14,0,4);c.fill();
      }
      c.fillStyle='#ffdb99';c.beginPath();c.arc(0,0,8,0,tau);c.fill();
      c.restore();
    }
    c.fillStyle='#c79b5d';c.fillRect(0,4,768,3);c.fillRect(0,89,768,3);
  });
  rail.wrapS=T.RepeatWrapping;rail.repeat.x=2;
  const band=new T.MeshStandardMaterial({map:rail,roughness:.67});
  const bandFace=new T.PlaneGeometry(8.55,.49);
  const clay=paint(768,384,c=>{
    const grad=c.createLinearGradient(0,0,0,384);
    for(const [t,color] of [[0,'#9b6348'],[.046,'#e0b687'],[.56,'#dcb183'],[.9,'#cc9a73'],[1,'#97725c']])
      grad.addColorStop(t,color);
    c.fillStyle=grad;c.fillRect(0,0,768,384);
    for(let j=0;j<17543;j++){
      const x=rng()*768,y=rng()*384;
      c.fillStyle=j%3?'#77493119':'#ffe3c937';
      c.fillRect(x,y,1+rng()*5,rng()*3);
      if(j%62===0)c.fillRect(x,0,rng()*7,rng()*66);
      if(j%114===0)c.fillRect(x,y,19+rng()*19,.92);
    }
  });
  clay.wrapS=T.RepeatWrapping;clay.repeat.x=10;
  const plaster=new T.MeshStandardMaterial({map:clay,bumpMap:clay,bumpScale:.013,roughness:.825});
  const bolts=[];
  // An intentionally abstracted medallion. This is the letter's emblem,
  // not a claim that the excavators recovered a matching door fitting.
  const motif=paint(512,512,c=>{
    c.strokeStyle='#f9c885';c.lineWidth=3;
    for(const r of [171,178,224,232]){c.beginPath();c.arc(256,256,r,0,tau);c.stroke();}
    c.translate(256,256);
    for(let i=0;i<32;i++){
      c.rotate(tau/32);c.beginPath();
      c.moveTo(0,185);c.bezierCurveTo(-16,192,-19,199,0,218);
      c.bezierCurveTo(19,199,16,192,0,185);c.stroke();
    }
    birds(c,0,0,1.74,'#edbc72');
  });
  const emblem=new T.MeshStandardMaterial({map:motif,alphaTest:.44,roughness:.47,metalness:.19});
  const panel=new T.PlaneGeometry(1.16,1.16);
  for(const a of both){
    // The exposed foundation is 74.5 × 33 m. All elevations are interpretive.
    for(const [x,w] of [[33.05,8.4],[18.45,3.8],[6.15,3.8]]){
      solid(a*x,-48.5,w+.66,33.56,10);
      block(a*x,-48.5,w,7.7,33,false);
      box(a*x,.45,-48.5,w+.23,.9,33.43,0xb7b4a9,mats.stone);
      box(a*x,.945,-48.5,w+.28,.12,33.55,0xf3e7d2,mats.stone);
      box(a*x,7,-48.5,w+.19,.29,33.3,0xe2d1b6,mats.stone);
    }
    solid(110*a,-37,145.5,10,8);
    box(110*a,3.84,-37,145.5,7.68,9.6,0xc89a73,plaster);
    block(110*a,-37,145.5,1.58,9.96,true);
    box(110*a,1.612,-37,145.5,.141,10.12,0xa49582,mats.plaster);
    box(110*a,7.493,-37,145.5,.176,10.12,0x886048,mats.plaster);
    for(let i=0;i<84;i++){
      const x=a*(38.1+i*1.71);
      box(x,8.06,-32.86,1.18,.81,1.24,0xc57c54,mats.plaster);
      box(x,8.51,-32.86,1.32,.15,1.53,0xa0998d,mats.tile);
    }
  }
  box(0,9.13,-48.5,74.5,2.86,33,0xd47554,plaster);
  for(const y of [8.179,10.239])box(0,y,-31.996,74.54,.104,.118,0x904631);
  for(let j=-18;j<=18;j++){
    const x=j*1.99;
    box(x,10.329,-31.851,.294,.245,.303,0xd2c5aa,mats.stone);
    box(x,10.193,-31.926,.214,.103,.196,0x9a7358,mats.stone);
  }
  for(const y of [7.82,10.54])box(0,y,-48.5,74.95,.29,33.4,0xf3ebd8,mats.stone);
  for(let j=-2;j<=2;j++){
    const x=j*pitch;
    solid(x,doorZ-.68,portal,2.36,8);
    box(x,3.73,doorZ-.427,portal,7.46,.68,dark);
    for(let i=0;i<=18;i++){
      const z=-32.22-i*.884;
      box(x,7.509,z,8.522,.394,.674,0x542a21);
      if(i%3)continue;
      for(const a of both){
        const X=x+a*4.216;
        rod([X,.22,z],[X,7.42,z],.293,red);
        box(X,.257,z,.729,.514,.727,0xbcb1a0,mats.stone);
        box(X,.524,z,.783,.085,.777,0xe1d1ae,mats.stone);
        for(const y of [.676,6.612])rod([X,y-.049,z],[X,y+.049,z],.308,bronze,metal);
        box(X,7.05,z,1.18,.51,.74,0x702f20);
        box(X,7.323,z,1.71,.234,.661,0x9d4329);
        box(X-a*.238,6.787,z,.663,.105,.654,0x336764);
      }
    }
    s.item(bandFace,band,x,7.162,-31.758);
    for(const a of both){
      box(x+a*2.121,3.646,doorZ,4.229,7.265,.17,dark);
      for(let i=0;i<8;i++)
        box(x+a*(.271+i*.525),3.621,doorZ+.105,.517,7.229,.073,i%2?0xba3c20:0xa7321f);
      for(let i=0;i<8;i++){
        const y=.37+i*.897;
        box(x+a*2.119,y,doorZ+.178,4.191,.163,.108,0x702918);
        for(let k=0;k<7;k++)
          bolts.push([x+a*(.387+k*.57),y,doorZ+.248,.081,.081,.049,0xdfa456]);
      }
      s.item(panel,emblem,x+a*2.071,3.964,doorZ+.15);
      for(const w of [.13,3.968])
        box(x+a*w,3.64,doorZ+.22,.224,7.28,.17,0x6e2719);
      const X=x+a*.69;
      box(X,2.024,doorZ+.204,.632,.632,.14,bronze,metal,0,0,PI/4);
      loop(X,2.024,doorZ+.286,.306,.039,gold,'z');
      oval(X,2.035,doorZ+.335,.181,.165,.21,gold,metal);
      loop(X,1.798,doorZ+.511,.208,.041,gold,'z');
      // Raised lobes on a cast backplate catch the lantern light.
      loop(X,2.024,doorZ+.34,.212,.019,bronze,'z');
      for(let k=0;k<16;k++){
        const angle=k*tau/16;
        bolts.push([X+.252*sin(angle),2.024+.252*cos(angle),doorZ+.304,.043,.043,.053,0xdeaa64]);
      }
    }
    box(x,7.18,-32.07,8.63,.53,.59,0x78291c);
    for(const y of [6.955,7.35])box(x,y,-31.752,8.61,.066,.062,0xb89157,metal);
    box(x,.056,doorZ+.62,8.327,.112,.64,0xd8d2c1,mats.stone);
  }
  instances(s.root,new T.SphereGeometry(1,7,4),metal,bolts,false);
}

function tower(s){
  const {box,rod,metal,mats,plain}=s;
  const teal=0x35665d;
  const slates=paint(512,512,c=>{
    for(let i=0;i<16;i++)for(let j=0;j<8;j++){
      const x=i*32,y=j*64;
      const brush=c.createLinearGradient(x,0,x+32,0);
      for(const [u,v] of [[0,'#19222b'],[.48,'#515c5e'],[.64,'#262d33'],[.68,'#181e27'],[.84,'#849494'],[.96,'#46515c'],[1,'#252831']])
        brush.addColorStop(u,v);
      c.fillStyle=brush;c.fillRect(x,y,32,64);
      c.fillStyle='#030b194f';c.fillRect(x,y,32,5);
      c.fillStyle='#ebfdff50';c.fillRect(x,y+59,32,4);
    }
  });
  slates.wrapS=slates.wrapT=T.RepeatWrapping;slates.anisotropy=8;
  const tile=new T.MeshStandardMaterial({map:slates,roughness:.56,bumpMap:slates,bumpScale:.004,side:T.DoubleSide});
  const ridge=0x373f41;
  function roof(cx,cz,y,w,d,h){
    const face=[],uv=[],idx=[];
    function v(t,u,a,n){
      const halfD=d*(1-t),halfW=w-d*t;
      const x=n?u*halfW:a*halfW,z=n?a*halfD:u*halfD;
      const lift=h*(.712*t+.288*t*t+.091*Math.pow(Math.abs(x/w),8)*Math.pow(Math.abs(z/d),3));
      return [cx+x,y+lift,cz+z];
    }
    for(const a of both){
      for(const n of [true,false]){
        const X=n?46:14,Y=9;
        let k=face.length/3;
        for(let j=0;j<=Y;j++)for(let i=0;i<=X;i++){
          const t=j/Y,u=i/X*2-1,p=v(t,u,a,n);
          face.push(...p);uv.push((n?p[0]:p[2])/4.1,t*d/3.1);
          if(i<X&&j<Y)idx.push(k,k+1,k+X+1,k+1,k+X+2,k+X+1);
          k++;
        }
        for(let i=0;i<16;i++){
          const p=v(0,i/8-1,a,n),q=v(0,(i+1)/8-1,a,n);
          rod(p,q,.204,ridge,plain);
          p[1]-=.23;q[1]-=.23;rod(p,q,.166,0x6b3022);
        }
      }
      for(const b of both)for(let j=0;j<8;j++)
        rod(v(j/8,b,a,true),v((j+1)/8,b,a,true),.217,ridge,plain);
      // Low swept ceramic finials, without later arrays of roof figures.
      const end=cx+a*(w-d);
      for(let j=0;j<7;j++){
        const t=j/6;
        box(end+a*t*.54,y+h+t*1.64,cz,(1.7-1.14*t),.41,.91-.27*t,ridge,plain,0,0,a*(.12+t*.74));
      }
      box(end,y+h+.12,cz,2.11,.63,1.052,0x445054,plain);
      for(let j=0;j<4;j++)box(end+.073*a*j,y+h+.315+j*.244,cz,1.696-.191*j,.071,1.005-.061*j,0x566a65,plain);
      // Small circular tile ends beneath the front eave.
      if(a>0)for(let j=-99;j<=99;j++){
        const [X,Y,Z]=v(0,j/100,a,true);
        rod([X,Y-.191,Z-.042],[X,Y-.191,Z+.156],.112,0x455754,plain);
      }
    }
    box(cx,y+h,cz,2*(w-d)+1.71,.71,.81,ridge,plain);
    box(cx,y+h+.36,cz,2*(w-d)+2,.15,.94,0x657071,plain);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(face,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
    s.item(geo,tile,0,0,0);
  }
  const col=4.92;
  box(0,13.55,-48.5,54,5.9,15.14,0x2d2321,plain);
  for(const a of both){
    const z=-48.5+a*10.18;
    for(let i=0;i<=11;i++){
      const x=col*(i-5.5);
      rod([x,10.74,z],[x,16.22,z],.357,red);
      box(x,10.994,z,1.03,.682,1.05,0xdccfb6,mats.stone);
      for(const y of [11.42,15.632])rod([x,y-.077,z],[x,y+.077,z],.382,gold,metal);
      if(i<11){
        const X=x+col/2;
        for(let j=-6;j<=6;j++)box(X+j*.31,13.546,z-a*2.49,.169,5.69,.272,0xb44322);
        for(const y of [11.48,12.89,13.24,14.97,15.19])box(X,y,z-a*2.39,col,.172,.258,0x9a412a);
        box(X,11.785,z-a*2.42,col-.32,1.91,.19,red);
      }
    }
    for(let i=0;i<=33;i++){
      const x=col*(i/3-5.5);
      for(let j=0;j<3;j++){
        const h=16.36+j*.47,Z=z+a*(.46+.656*j);
        box(x,h,Z,.369,.39,1.793,teal);
        box(x,h+.21,Z+a*.48,.54,.28,.54,0xb85127);
        box(x,h+.26,Z+a*.473,1.21,.183,.452,0xa35a30);
      }
      rod([x,16.13,z],[x,17.648,z+2.9*a],.154,0x823022);
    }
    box(0,16.056,z,56,.642,.582,red);
    box(0,15.92,z+a*.303,55.71,.123,.093,gold,metal);
    box(0,17.66,z+a*2.54,60.65,.371,.46,teal);
    for(let j=-5;j<=5;j++)for(const b of both){
      const X=col*j+b*1.18;
      box(X,15.451,z,2.727,.172,.379,0xbc5130,mats.wood,0,0,-b*.312);
      box(X+b*.86,15.287,z,.497,.315,.541,teal);
    }
    box(0,17.9,z+a*3.22,61.1,.532,.504,0x622517);
    for(let j=-85;j<=85;j++)
      box(j*.345,18.22,z+a*2.19,.223,.214,4.24,0xb87748,mats.wood,0,a*.11);
    // Parapet and a vermilion handrail.
    for(let j=-21;j<=21;j++){
      const X=j*1.72;
      box(X,11.347,-48.5+a*15.347,.203,1.347,.201,red);
      box(X,12.033,-48.5+a*15.347,.256,.136,.266,bronze,metal);
      if(j<21)for(const b of both){
        box(X+.86+b*.283,11.207,-48.5+a*15.347,.723,.086,.104,0xb53822,mats.wood,0,0,-b*.703);
      }
    }
    for(const y of [10.914,11.54,11.768])box(0,y,-48.5+a*15.347,72.372,.134,.197,red);
    for(let j=1;j<5;j++)rod([a*27.06,10.68,-58.68+j*4.073],[a*27.06,16.09,-58.68+j*4.073],.346,red);
    box(a*27.06,16.05,-48.5,.623,.68,21.15,red);
    box(a*29.23,17.65,-48.5,3.68,.814,25.28,teal);
    box(a*36.08,11.651,-48.5,.235,.213,30.7,red);
  }
  box(0,17.17,-48.5,56,1.96,21.37,0x341f1a);
  roof(0,-48.5,18.318,31.84,14.51,7.77);
}

function plaza(s){
  const {mats,rng,root}=s;
  const earth=new T.PlaneGeometry(256,256,132,132).rotateX(-PI/2);
  const p=earth.attributes.position,tint=[],col=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),u=x+.91*sin(z*.097);
    const rut=Math.abs(Math.abs(u-pitch*Math.round(u/pitch))-1.1);
    const base=.96-.17*Math.exp(-rut*rut)+.12*sin(.69*x+.38*z)*cos(.537*z)-.13*rng();
    const shade=1-.66*(1-T.MathUtils.smoothstep(z,-37.312,-30));
    col.setHex(0xd6bba4).multiplyScalar(base*shade);
    tint.push(col.r,col.g,col.b);
    earth.attributes.uv.setXY(i,x*.64,z*.64);
  }
  earth.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  const floor=mats.dust.clone();
  floor.map=floor.bumpMap=mats.dust.map.clone();floor.map.repeat.setScalar(.51);
  floor.bumpScale=.019;floor.vertexColors=true;floor.roughness=.726;
  s.item(earth,floor,0,-.004,0).castShadow=false;
  // Narrow, irregular strips of compacted wet clay catch the low sun.
  // One mesh contains both wheel tracks of every passing cart.
  const strips=[],uv=[],colors=[],index=[];
  function track(x,z,len,angle,drift){
    const n=Math.ceil(len*2.4);
    for(const side of both){
      for(let i=0;i<=n;i++){
        const q=len*i/n,a=.396*sin(.144*q+drift)+.15*cos(.227*q+drift)+.019*sin(.97*q);
        const intensity=T.MathUtils.smoothstep(Math.min(i,n-i),0,11)*(.7+.17*sin(q*1.73)+.26*rng());
        const k=strips.length/3;
        for(const [edge,fade] of [[-.161,0],[-.052,.61],[-.033,.81],[.039,.82],[.063,.62],[.136,0]]){
          const u=a+side*.786+edge+.013*(rng()-.5);
          strips.push(x+u*cos(angle)+q*sin(angle),0,z+q*cos(angle)-u*sin(angle));
          colors.push(.57,.47,.41,fade*intensity);uv.push(u*1.87,q*1.51);
        }
        if(i<n)for(let j=k;j<k+5;j++)index.push(j,j+6,j+1,j+1,j+6,j+7);
      }
    }
  }
  track(8.99,20.526,33.9,.308,.465);
  track(-6.421,21.74,26.45,.052,.69);
  track(-40.21,-25.4,84,.526,1.414);
  track(24.6,-31.38,58.1,-.134,1.33);
  track(-25.2,-31.34,56.4,.213,1.06);
  track(-44.03,-13.8,90,1.576,.24);
  const grooves=new T.BufferGeometry();
  grooves.setAttribute('position',new T.Float32BufferAttribute(strips,3));
  grooves.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  grooves.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  grooves.setIndex(index);grooves.computeVertexNormals();
  const clay=floor.clone();clay.transparent=true;clay.depthWrite=false;
  clay.roughness=.441;clay.polygonOffset=true;clay.polygonOffsetFactor=-1;
  const prints=s.item(grooves,clay,0,.001,0);prints.receiveShadow=true;prints.renderOrder=-2;
  const paving=paint(512,512,c=>{
    c.fillStyle='#453a32';c.fillRect(0,0,512,512);
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const t=Math.round(147+rng()*38);c.fillStyle='rgb('+t+','+(t-5)+','+(t-12)+')';
      c.fillRect(64*i,64*j,62.7,62.7);
      c.fillStyle='#f8e6cf7c';c.fillRect(64*i,64*j,62,1.6);
      c.fillStyle='#483d3754';c.fillRect(64*i,64*j+60,62,2);
    }
    for(let j=0;j<30161;j++){
      c.fillStyle=j%2?'#362c233f':'#ffebdb42';
      c.fillRect(rng()*512,rng()*512,3.6*rng(),2*rng());
    }
  });
  paving.wrapS=paving.wrapT=T.RepeatWrapping;paving.anisotropy=4;
  const tile=new T.MeshStandardMaterial({map:paving,bumpMap:paving,bumpScale:.012,roughness:.524,vertexColors:true});
  function walk(x,z,w,d){
    const g=new T.PlaneGeometry(w,d,8,5).rotateX(-PI/2),p=g.attributes.position,tints=[];
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getZ(i),u=x+a,v=z+b;
      const t=(.45+.53*T.MathUtils.smoothstep(v,-38,-30))*(.67+.31*T.MathUtils.smoothstep(w/2-Math.abs(a),0,.8));
      tints.push(t,t,t);g.attributes.uv.setXY(i,u/3.44,v/3.44);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    s.item(g,tile,x,.013,z).castShadow=false;
  }
  for(let j=-2;j<=2;j++){
    for(const a of both)walk(j*pitch+a*3.403,-39.97,1.72,16.9);
    walk(j*pitch,-47.42,5.12,1.921);
  }
  walk(0,-30.806,75.532,1.43);
  for(const a of both)walk(a*32.993,-31.94,8.35,.84);
  // Project an analytic reflection rather than rendering a second view
  // of the palace. The silhouette follows the eye as it crosses the ruts.
  const wet=new T.ShaderMaterial({
    uniforms:{time:s.wind},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 world;
      varying vec2 st;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        st=uv*2.-1.;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      varying vec2 st;
      uniform float time;
      float noise2(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec4 s=dot(i,vec2(8.719,15.711))+vec4(0.,8.719,15.711,24.43);
        vec4 b=fract(1439.45*sin(s));
        return mix(mix(b.x,b.y,f.x),mix(b.z,b.w,f.x),f.y);
      }
      void main(){
        vec2 p=world.xz;
        float edge=1.-dot(st,st)-.45*noise2(p*1.2)-.28*noise2(p*4.)-.1*noise2(p*17.);
        if(edge<=0.)discard;
        float d=length(p-vec2(0.,-9.86));
        float ripple=sin(31.*d-6.5*time)*exp(-d*1.17);
        // Drips travel out from very small, isolated impact sites.
        vec2 lattice=floor(p*.29);
        float phase=fract(.31*time+sin(dot(lattice,vec2(5.55,131.3))));
        float r=length(fract(.29*p)-.5);
        ripple+=sin(119.*r-49.*phase)*(1.-smoothstep(.01,.14,abs(r-phase*.432)))*(1.-phase);
        float wave=.58*sin(p.x*4.3+p.y*13.4+time*2.5)+.29*sin(38.1*p.y-time*1.9);
        vec3 V=normalize(world-cameraPosition);
        vec3 R=reflect(V,normalize(vec3(.009*wave+.04*ripple,1.,.013*wave+.055*ripple)));
        vec3 c=mix(vec3(.68,.77,.92),vec3(1.,.719,.444),exp(-8.*abs(R.y)));
        if(R.z<0.){
          vec2 entry=world.xy+R.xy*(-32.-world.z)/R.z;
          vec2 hall=world.xy+R.xy*(-44.-world.z)/R.z;
          float h=26.-.45*max(abs(hall.x)-17.33,0.);
          if(abs(hall.x)<31.8&&hall.y<h)
            c=hall.y<18.3?vec3(.19,.065,.042)*(.44+.4*step(.52,fract(hall.x/4.92))):vec3(.091,.098,.113);
          if(entry.y<7.7)c=vec3(.49,.285,.174);
          if(abs(entry.x)<37.25&&entry.y<10.6){
            float door=step(abs(mod(entry.x+6.15,12.3)-6.15),4.25)*step(abs(entry.x),28.85)*step(entry.y,7.61);
            c=mix(vec3(.385,.257,.179),vec3(.064,.025,.023),door);
          }
        }
        float gleam=pow(max(0.,dot(R,normalize(vec3(-.85,.326,.44)))),78.);
        c+=vec3(1.,.64,.276)*gleam*(3.2+wave);
        float alpha=smoothstep(0.,.175,edge)*(.34+.53*pow(1.-abs(V.y),3.));
        gl_FragColor=vec4(c,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const pool=new T.PlaneGeometry(1,1).rotateX(-PI/2);
  for(const [x,z,w,d] of [[0,-9,16,8],[4,21,12,6],[-4,16,15,5],[-13,-23,10.4,5],[23,-16,21,9],[-25,4,23,6],[16,6,13,4],[-11,28,11,4],[28,33,17,9]]){
    s.item(pool,wet,x,.004,z).scale.set(w,1,d);
  }
  wards(s,wet);
}

// The ward skyline sits beyond the avenue. Only the timber gate needs
// the full district mesh. Small roof silhouettes keep the long view cheap.
function wards(s,wet){
  const {root,mats,box,rod,plain,rng}=s;
  const border=createArchitecture(T,root,mats);
  const crossing=x=>x>0?13:2;
  const water=new T.PlaneGeometry(2.64,111).rotateX(-PI/2);
  // Cross either drainage channel only on its timber bridge. The paving
  // rises gently to the deck so the camera never steps through the boards.
  s.canWalk=(x,z)=>{
    const u=Math.abs(x),v=Math.abs(z-crossing(x));
    return u<47.921||u>52.124||v<2.287;
  };
  s.height=(x,z)=>{
    const u=Math.abs(x),v=Math.abs(z-crossing(x));
    return v<2.48?.206*T.MathUtils.smoothstep(Math.min(u-47.46,52.608-u),0,.62):0;
  };
  const surface=wet.clone();surface.uniforms.time=s.wind;
  surface.fragmentShader=surface.fragmentShader
    .replace('if(edge<=0.)discard;','edge=1.;')
    .replace('gl_FragColor=vec4(c,alpha);',`
      float bank=abs(st.x);
      float stream=.24*noise2(vec2(19.*p.x,p.y-.5*time));
      vec3 bed=mix(vec3(.124,.182,.166),vec3(.075,.097,.057),bank);
      c=mix(bed,c,.09+.78*pow(1.-abs(V.y),4.))*(.88+stream);
      c*=mix(1.,.187,smoothstep(.69,1.,bank));
      c+=vec3(1.,.88,.47)*gleam*max(.19,wave);
      gl_FragColor=vec4(c,.934);`);
  for(const a of both){
    const x=77*a,z=crossing(a);
    // The two wing walls meet the ward gate. Close the timber leaves at
    // the end of this walk instead of leaving an inaccessible open arch.
    s.solid(x,z,6.54,15.63,6.39);
    for(const b of both){
      box(73.911*a,2.13,z+1.279*b,.124,4.218,2.545,0x862c1e);
      box(73.829*a,2.13,z+.149*b,.084,4.218,.17,dark);
      for(let j=0;j<5;j++){
        const y=.376+.845*j;
        box(73.865*a,y,z+1.32*b,.157,.129,2.36,dark);
        for(let k=0;k<5;k++)
          s.oval(73.763*a,y,z+b*(.463+.438*k),.041,.055,.055,bronze,s.metal);
      }
      s.loop(73.691*a,1.889,z+b*.469,.157,.022,gold,'x');
      s.oval(73.726*a,2.037,z+b*.469,.129,.113,.113,gold,s.metal);
      box(73.677*a,2.107,z+b*.447,.071,.147,.39,bronze,s.metal);
    }
    box(73.49*a,.06,z,.779,.116,5.433,0xc9c7b6,mats.stone);
    border.gate(x,z,-a*PI/2);
    for(const [from,to] of [[-24,z-7.47],[z+7.47,112]]){
      const d=to-from,v=(from+to)/2;
      box(x,1.323,v,.74,2.66,d,0xc59a72,mats.plaster);
      box(x,.287,v,.891,.565,d,0xb2b1a6,mats.stone);
      for(const b of both)box(x+b*.282,2.731,v,.827,.137,d,0xafa798,mats.tile,0,0,-b*.39);
      box(x,2.964,v,.261,.17,d,0xa8b4b2,mats.tile);
    }
    for(let i=0;i<18;i++){
      const X=(i<9?85.4:101.18)*a+rng()*3.32;
      const Z=-15.04+i%9*15.56+2.28*rng();
      const top=3.08+2.42*rng(),d=9+4*rng();
      box(X,top*.5,Z,8.53,top,d,0xc19a72,mats.plaster);
      box(X,top-.26,Z,8.74,.442,d+.087,0x663524);
      for(const b of both){
        box(X+b*2.85,top+.826,Z,6.19,.298,d+1.79,0xc9c7be,mats.tile,0,0,-b*.312);
        box(X,top+.655,Z+b*d*.498,8.664,1.22,.104,dark);
      }
      box(X,top+1.95,Z,.43,.493,d+1.98,0xb6b7ae,mats.tile);
    }
    // The size and alignment of roadside drains in this reconstruction
    // are inferred from other avenues. The bank remains outside play.
    s.item(water,surface,50.024*a,.034,33.5);
    for(const b of both){
      for(let j=0;j<61;j++){
        const X=a*(50.024+1.32*b),v=-21.093+j*1.825;
        box(X,.046,v,.449,.113+rng()*.103,1.813,j%3?0xe7ddc4:0xc4b69d,mats.stone);
      }
    }
    box(a*50.024,.084,-22.021,3.153,.186,.453,0xb6aa9c,mats.stone);
    for(let j=0;j<16;j++)box(a*50.024,.133,z+(j-7.5)*.326,3.973,.138,.321,j%3?0xb58954:0xc99d68);
    for(const b of both){
      box(a*(50.024+b*2.257),.094,z,.58,.094,5.201,0xa77745,mats.wood,0,0,-a*b*.322);
      for(const v of [-2.349,2.349])box(a*50.024,.236,z+v,4.166,.157,.164,dark);
    }
    for(const b of both){
      const v=z+b*2.615;
      rod([a*48.137,.804,v],[a*51.96,.804,v],.057,0x6c4028);
      for(let j=0;j<4;j++){
        const u=a*(48.21+1.21*j);
        box(u,.486,v,.143,.841,.143,0x825332);
        box(u,.913,v,.181,.111,.181,dark);
        box(u,.826,v,.159,.047,.159,bronze,s.metal);
      }
    }
  }
  const beyond=border.finish();
  beyond.traverse(o=>{if(o.isMesh)o.castShadow=false;});
}

// The high wheels, arched cover and hanging rear curtain are based on
// the type shown in the Li Zhen tomb. The unattended cart and its textile
// pattern belong to the mirror narrative.
function carriage(s){
  const {mats,plain,box,rod,group,metal,item,solid}=s;
  const seat=group(9.117,0,20.41);
  seat.rotation.y=.319;
  solid(9.117,20.41,2.641,2.953,2.828);
  for(let j=0;j<3;j++)solid(8.613-j*.234,18.817-j*.714,1.312,.76,.67);
  const green=0x194749,hickory=0x855033;
  function timber(x,y,z,w,h,d,color=dark,m=mats.wood){
    box(x,y,z,w,h,d,color,m,0,0,0,seat);
  }
  function line(p,q,r,c,m=mats.wood){rod(p,q,r,c,m,seat);}
  line([-1.06,.849,0],[1.06,.849,0],.087,hickory);
  for(let i=-4;i<=4;i++)timber(i*.158,.931,0,.154,.087,2.378,hickory);
  for(const a of both){
    const X=a*.902;
    line([X-.116,.85,0],[X+.116,.85,0],.178,hickory);
    line([X+a*.101,.85,0],[X+a*.179,.85,0],.112,bronze,metal);
    for(let j=0;j<20;j++){
      const angle=j*tau/20;
      line([X,.85,0],[X,.85+.75*sin(angle),.75*cos(angle)],.028,j%2?wood:hickory);
    }
    line([a*.413,.823,1.107],[a*.413,.823,-.691],.082,dark);
    line([a*.413,.823,-.691],[a*.563,.114,-3.583],.074,hickory);
    for(const h of [.981,1.388,2.291])timber(a*.678,h,0,.099,.088,2.42,red);
    for(const z of [-1.122,0,1.122]){
      timber(a*.67,1.65,z,.092,1.53,.098,hickory);
      for(const y of [1.478,2.19])timber(a*.67,y,z,.103,.054,.111,bronze,metal);
    }
    for(let j=0;j<15;j++)timber(a*.65,1.164,j*.146-1.029,.044,.352,.035,red);
    timber(a*.636,1.886,0,.043,.831,2.148,green,mats.cloth);
    for(const y of [1.568,2.202])timber(a*.669,y,0,.012,.023,2.112,gold,mats.cloth);
    for(let j=-5;j<=5;j++){
      const z=j*.179;
      timber(j*.116,1.186,a*1.114,.04,.415,.043,red);
      box(a*.665,1.9,z,.026,.11,.109,0xb2985a,mats.cloth,0,PI/4,0,seat);
    }
    for(const y of [1.358,2.309])timber(0,y,a*1.122,1.36,.097,.096,red);
  }
  for(const [radius,thickness,c,m] of [[.787,.068,hickory,mats.wood],[.843,.02,0x62503b,metal],[.152,.024,bronze,metal]])
    instances(seat,new T.TorusGeometry(radius,thickness,8,44),m,both.map(a=>[a*.902,.85,0,1,1,1,c,PI/2]));
  line([-.667,.112,-3.58],[.667,.112,-3.58],.058,bronze,metal);
  const fabric=paint(512,512,c=>{
    c.fillStyle='#295052';c.fillRect(0,0,512,512);
    c.strokeStyle='#cda463';c.lineWidth=4;
    c.strokeRect(15,14,482,484);c.strokeRect(22,22,468,468);
    for(let i=0;i<11400;i++){
      c.fillStyle=i%2?'#f8df9731':'#0c1a2c44';c.fillRect((i*317.109)%512,(i*133.17)%512,2.87,.81);
    }
    for(const [x,y,r] of [[256,199,152],[145,405,53],[367,405,53]]){
      for(let j=0;j<31;j++){
        const a=tau*j/31;c.beginPath();c.arc(x+r*sin(a),y+r*cos(a),r*.033,0,tau);c.stroke();
      }
      birds(c,x,y,r/107,'#d4b775');
    }
  });
  const cloth=new T.MeshStandardMaterial({map:fabric,side:T.DoubleSide,roughness:.79,bumpMap:fabric,bumpScale:.0011});
  const geometry=new T.PlaneGeometry(1.293,1.742,32,10);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),t=.5-y/1.742;
    p.setXYZ(i,x*(.976+.036*t),y+.018*t*sin(16*x),.112*t+.044*sin(x*33)*(.64+t*.36));
  }
  geometry.computeVertexNormals();
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.silkTime=s.wind;
    shader.vertexShader='uniform float silkTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float loose=(1.-uv.y)*(1.-uv.y);
      transformed.z+=loose*(.062*sin(silkTime*2.43-3.*uv.x)+.033*sin(silkTime*3.32-6.*uv.y));
      transformed.x+=loose*.037*sin(silkTime*1.94);
    `);
  };
  item(geometry,cloth,0,1.404,1.222,seat);
  const cover=new T.PlaneGeometry(1,1,24,18),v=cover.attributes.position;
  function vault(u,z){
    return [.861*sin(u*1.445),2.291+.614*cos(u*1.445)+.163*Math.pow(z/1.443,6),z];
  }
  for(let i=0;i<v.count;i++)v.setXYZ(i,...vault(2*v.getX(i),2.886*v.getY(i)));
  cover.computeVertexNormals();
  const rain=mats.cloth.clone();rain.side=T.DoubleSide;rain.color.setHex(0x34535b);
  item(cover,rain,0,0,0,seat);
  for(const z of [-1.44,-1.164,.02,1.164,1.44])for(let j=0;j<16;j++)
    line(vault(j/8-1,z),vault((j+1)/8-1,z),.028,Math.abs(z)>1.4?gold:hickory);
  for(const a of both)for(let j=0;j<10;j++)
    line(vault(a,1.44*(j/5-1)),vault(a,1.44*((j+1)/5-1)),.043,dark);
}

// Low foliage and storm debris stay at the verge. The ceremonial approach
// remains broad and open all the way from the south to the gate.
function verges(s){
  const {root,plain}=s,rng=random(743),tufts=[],scatter=[];
  const blades=paint(256,128,c=>{
    for(let i=0;i<126;i++){
      const x=rng()*250,y=17+rng()*91,a=23*sin(i*2.317);
      const v=Math.floor(rng()*125+127);
      c.fillStyle='rgb('+v+','+v+','+Math.floor(v*.675)+')';
      c.beginPath();c.moveTo(x-2.45,128);c.quadraticCurveTo(x,104,x+a,y);
      c.quadraticCurveTo(x+4,119,x+2.5,128);c.fill();
    }
  });
  const grass=new T.MeshLambertMaterial({map:blades,side:T.DoubleSide,alphaTest:.42});
  grass.onBeforeCompile=shader=>{
    shader.uniforms.canalWind=s.wind;
    shader.vertexShader='uniform float canalWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float wave=canalWind*1.85+instanceMatrix[3].z*.75;
      transformed.x+=.066*sin(wave+uv.y)*uv.y*uv.y;
    `);
  };
  for(const a of both){
    for(let j=0;j<462;j++){
      const x=a*(44.74+3.863*rng()),z=-21+86*rng();
      if(Math.abs(z-(a>0?13:2))<3.28)continue;
      const h=.181+.396*rng()+.095*sin(z*2.19);
      tufts.push([x,.458*h,z,h*(2.3+rng()),h,1,[0xa2994e,0x958b43,0x576028][j%3],PI*rng()]);
    }
    for(let j=0;j<460;j++){
      const x=a*(40.5+rng()*8),z=-25+92*rng();
      scatter.push([x,.017,z,.025+rng()*.138,.029+rng()*.046,.026+rng()*.077,j%2?0x8f795b:0x9d8a70,tau*rng()]);
    }
  }
  const shadow=paint(128,128,c=>{
    const v=c.createRadialGradient(64,64,0,64,64,64);
    for(const [t,alpha] of [[0,.79],[.18,.61],[.47,.268],[.76,.083],[1,0]])v.addColorStop(t,'rgba(18,12,10,'+alpha+')');
    c.fillStyle=v;c.fillRect(0,0,128,128);
  });
  const shade=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false});
  const cushions=[[-6.743,22.916,3.84,1,5.18],[9.118,20.4,4.49,1,5.73],[-5.31,23.73,1.73,1,1.298]];
  for(const a of both)cushions.push([a*22.8,-35.16,3.66,1,2.113]);
  for(const b of s.blocks){
    if(b.kind!=='tree')continue;
    cushions.push([b.x,b.z,4.931,1,4.057]);
    for(let j=0;j<22;j++){
      const angle=2.4*j,d=.271+.896*rng(),h=.092+.259*rng();
      tufts.push([b.x+d*sin(angle),.46*h,b.z+d*cos(angle),2*h,h,1,j%2?0x707138:0x9a923c,angle]);
    }
  }
  instances(root,new T.PlaneGeometry(),grass,tufts,false);
  instances(root,new T.DodecahedronGeometry(1),plain,scatter,false);
  const shadows=instances(root,new T.PlaneGeometry().rotateX(-PI/2),shade,
    cushions.map(([x,z,w,h,d])=>[x,.021,z,w,h,d]),false,false);
  shadows.renderOrder=-1;
}

function avenue(s){
  const {root,mats,rng}=s,branches=[],leaves=[],fallen=[];
  const leaf=paint(512,512,c=>{
    c.scale(2,2);
    for(let i=0;i<18;i++){
      const a=2.38*i,r=62+53*rng(),x=123+r*cos(a),y=128+r*sin(a);
      c.lineWidth=2.2;c.strokeStyle='#79573d';
      c.beginPath();c.moveTo(125,128);c.lineTo(x,y);c.stroke();
      for(let j=0;j<69;j++){
        const t=.29+.73*rng(),v=a+rng()*2.8-1.4;
        const z=Math.round(136+119*rng());c.fillStyle='rgb('+z+','+z+','+Math.floor(z*.736)+')';
        c.beginPath();c.ellipse(125+r*t*cos(a)+12*sin(41*j),128+r*t*sin(a)+15*cos(37*j),2.41+2.815*rng(),5.294+5*rng(),v,0,tau);c.fill();
      }
    }
  });
  function branch(x,y,z,X,Y,Z,r){
    const u=X-x,v=Y-y,w=Z-z;
    branches.push([(x+X)*.5,(y+Y)*.5,(z+Z)*.5,r,hypot(u,v,w),r,0xe8dbc8,Math.atan2(u,w),Math.atan2(hypot(u,w),v)]);
  }
  for(const a of both)for(let i=0;i<16;i++){
    const x=a*(i<3?12.4+i*1.6:i<10?45.7+rng():57.7+rng());
    const z=i<3?27+i*14+4*a:i<10?-22+(i-3)*14:-16+(i-10)*14;
    if(i>=3&&Math.abs(z-(a>0?13:2))<4.1)continue;
    const h=6.83+5.24*rng(),X=x+rng()-.5;
    s.solid(x,z,.81,.81,h,'tree');
    branch(x,-.04,z,X,.56*h,z+.036,.39);
    for(let j=0;j<(i>9?6:10);j++){
      const u=j*2.38+z,v=2.57+1.83*rng(),A=X+v*cos(u),B=h*(.61+.37*rng()),C=z+v*sin(u);
      branch(X,.38*h+.154*j,z,A,B,C,.132);
      for(let k=0;k<3;k++){
        const U=A+1.61*cos(u+k*1.96),V=B+.67*rng(),W=C+1.44*sin(u+k*1.96);
        branch(A,B,C,U,V,W,.048);
        for(let q=0;q<3;q++)leaves.push([U+rng()-.5,V+1.39*rng()-.413,W+rng()-.5,3.09,2.94,1,
          [0x617642,0x849234,0x6d7a37,0x444d26][Math.floor(rng()*4)],tau*rng(),2*rng()-1,tau*rng()]);
      }
    }
    for(let j=0;j<(i<3?69:38);j++)fallen.push([x+12*rng()-6,.011,z+rng()*10-5,.023+.031*rng(),.009,.117*rng(),j%2?0x92713b:0xcf9349,tau*rng()]);
  }
  instances(root,new T.CylinderGeometry(.48,1,1,10),trunkMaterial(),branches);
  instances(root,new T.SphereGeometry(1,5,3),s.plain,fallen,false);
  const m=new T.MeshLambertMaterial({map:leaf,alphaTest:.38,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.uniforms.brush=s.wind;
    shader.vertexShader='uniform float brush;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=brush*1.31+instanceMatrix[3].z+.2*instanceMatrix[3].x;
      transformed.x+=.022*sin(phase+uv.y);
      transformed.y+=.017*cos(phase+uv.x*3.);
    `);
  };
  instances(root,new T.PlaneGeometry(),m,leaves);
}

function relics(s){
  const {item,root,mats,box,oval,rod,loop,solid,lamp,rng,group,metal,plain}=s;
  const cart=createMarket(T,root,mats);
  cart.cart(-6.723,23.756);cart.finish();
  solid(-6.723,23.711,1.922,4.329,1.58);
  const note=paint(768,512,c=>{
    const bg=c.createRadialGradient(329,231,26,348,241,469);
    bg.addColorStop(0,'#ffedc3');bg.addColorStop(.77,'#dfc493');bg.addColorStop(1,'#917450');
    c.fillStyle=bg;c.fillRect(0,0,768,512);
    for(let i=0;i<12673;i++){
      c.fillStyle=i%2?'#94724c30':'#fffae842';c.fillRect(768*rng(),512*rng(),9*rng(),2.4*rng());
    }
    c.strokeStyle='#a45134';c.lineWidth=2.4;
    for(const k of [26,32])c.strokeRect(k,k,768-2*k,512-2*k);
    for(let i=0;i<10;i++){
      const x=432+i*31;c.fillStyle='#77583936';c.fillRect(x,51,1.7,410);
    }
    birds(c,224,245,1.68,'#934a36');
    c.fillStyle='#39251b';
    for(const [i,line] of ['阿耶','今夜　等我'].entries())
      for(let j=0;j<line.length;j++)if(line[j]!=='　')hand(c,line[j],647-i*118,105+j*76,69);
    c.fillStyle='#84623c40';
    for(let j=0;j<35;j++){
      const x=rng()*768,y=rng()*511;
      c.beginPath();c.ellipse(x,y,5+16*rng(),6+17*rng(),.76,0,tau);c.fill();
    }
  });
  const paper=new T.MeshStandardMaterial({map:note,bumpMap:note,bumpScale:.0009,roughness:.64,side:T.DoubleSide});
  function slip(x,y,z,a){
    const geo=new T.PlaneGeometry(.558,.372,16,8).rotateX(-PI/2);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,.027*Math.pow(3.61*p.getX(i),6)+.004*sin(p.getZ(i)*27));
    geo.computeVertexNormals();
    const mesh=item(geo,paper,x,y,z);mesh.rotation.y=a;return mesh;
  }
  function desk(x,z,w,h,d){
    solid(x,z,w,d,h);
    for(const a of both){
      for(const b of both){
        const X=x+a*(w/2-.112),Z=z+b*(d/2-.124);
        box(X,h*.46,Z,.086,h*.92,.086,0x783c23);
        box(X,.082,Z,.128,.161,.12,dark);
        box(X,.146,Z,.133,.019,.126,bronze,metal);
        box(X,h-.181,Z,.159,.123,.174,dark,undefined,0,0,PI/4);
      }
      box(x,h-.127,z+a*(d/2-.124),w-.22,.114,.087,0x7e3d20);
      box(x,h-.096,z+a*(d/2-.066),w-.15,.011,.012,gold,metal);
      box(x+a*(w/2-.112),.317,z,.069,.097,d-.216,dark);
    }
    for(let j=0;j<4;j++)box(x,h-.037,z+d*((j+.5)/4-.5),w,.074,d/4-.002,j%2?0x874a2d:0x9b5533);
    for(const a of both)box(x+a*(w/2-.036),h-.024,z,.069,.058,d+.018,dark);
  }
  // The handwriting faces the person approaching from the south.
  desk(-5.321,23.734,1.07,.829,.692);
  box(-5.32,.842,23.734,.809,.027,.537,0x375861,mats.cloth,.12);
  const wet=slip(-5.32,.864,23.747,.078);
  const seal=group(-5.387,.884,23.866);
  rod([0,-.018,0],[0,.018,0],.051,0xb8361d,plain,seal);
  loop(0,.02,0,.041,.0025,gold,'y',seal);
  for(const a of both)box(a*.013,.021,0,.004,.003,.036,gold,metal,0,0,0,seal);
  for(const a of both){
    const x=a*22.8,z=-35.16;
    desk(x,z,1.822,.829,.892);
    lamp(x+a*.657,.95,z-.128,1.09);
    const light=new T.PointLight(0xffb362,1.56,3.52,1.842);
    light.position.set(x+a*.45,1.31,z+.093);root.add(light);
    s.ticks.push(t=>{light.intensity=1.81+.134*sin(t*13+z)+.054*cos(t*19);});
    box(x,.84,z,1.083,.029,.727,a<0?0x1e4c51:0x842f17,mats.cloth,.013);
    for(const side of both)for(const w of [.31,.327])
      box(x+side*.004,.856,z+side*w,1.06,.003,.006,0xe1b875,mats.cloth,.013);
  }
  const X=-22.8,Z=-35.135;
  box(X,.887,Z,.836,.067,.556,0xc68c51,mats.wood,-.1);
  const print=paint(768,512,c=>{
    birds(c,384,253,2.9,'#381703c8');c.lineWidth=3;
    c.strokeStyle='#421c0b93';c.strokeRect(45,44,678,424);
    for(let i=0;i<47;i++){
      c.beginPath();c.arc(384+315*cos(i*tau/47),254+176*sin(i*tau/47),4.8,0,tau);c.stroke();
    }
  });
  const impression=new T.MeshBasicMaterial({map:print,transparent:true,depthWrite:false});
  item(new T.PlaneGeometry(.801,.512).rotateX(-PI/2),impression,X,.922,Z).rotation.y=-.1;
  for(const a of both){
    rod([X+a*.39,.931,Z-.179],[X+a*.39,.931,Z+.208],.016,dark);
    for(const j of [-1,0,1])loop(X+a*.39,.931,Z+.157+j*.018,.016,.003,gold,'z');
  }
  rod([X+.566,.864,Z+.246],[X+.67,.871,Z-.208],.015,wood);
  oval(X+.556,.863,Z+.273,.014,.015,.044,0x2b211d,plain);
  const fresh=slip(X,.935,Z,-.074);
  const weave=paint(512,256,c=>{
    c.fillStyle='#4a2d14';c.fillRect(0,0,512,256);
    for(let i=0;i<32;i++)for(let j=0;j<16;j++){
      const v=(i+j)%2,x=i*16,y=j*16;
      const bg=c.createLinearGradient(x,y,x+(v?0:16),y+(v?16:0));
      bg.addColorStop(0,'#9a5d2f');bg.addColorStop(.54,'#edb871');bg.addColorStop(1,'#804118');
      c.fillStyle=bg;c.fillRect(x+v,y+1-v,15,15);
    }
  });
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(3,.83);
  const bamboo=new T.MeshStandardMaterial({map:weave,bumpMap:weave,bumpScale:.002,side:T.DoubleSide});
  const x=22.8,z=-35.17;
  item(new T.CylinderGeometry(.282,.241,.205,48,1,true),bamboo,x,.961,z);
  rod([x,.86,z],[x,.874,z],.236,dark);
  for(const [y,r] of [[.88,.245],[1.033,.275],[1.062,.284]])loop(x,y,z,r,.011,wood);
  for(let j=0;j<27;j++){
    const a=tau*j/27,u=cos(a),v=sin(a);
    rod([x+u*.244,.875,z+v*.244],[x+u*.285,1.053,z+v*.285],.005,0xca8848);
  }
  for(let j=0;j<4;j++)box(x-.048,.909+.032*j,z,.224,.033,.307,j%2?0x608385:0x507576,mats.cloth,.117*j);
  for(const a of both){
    rod([x+.122+.019*a,.92,z-.162],[x+.11+.012*a,.922,z+.171],.009,0xe4bd73);
    rod([x+.122+.019*a,.92,z-.162],[x+.12+.019*a,.921,z-.103],.0093,red);
  }
  const returned=slip(x,1.077,z,-.165);
  const restored=paint(768,512,c=>{
    c.drawImage(note.image,0,0);
    c.fillStyle='#462c1c';hand(c,'莫',529,257,69);
  });
  returned.material=paper.clone();
  returned.material.map=returned.material.bumpMap=restored;
  returned.scale.setScalar(.736);
  const mirror=group(0,.011,-9.881);
  rod([0,.006,0],[0,.041,0],.332,bronze,metal,mirror);
  for(const radius of [.205,.27,.303,.324])loop(0,.047,0,radius,.008,gold,'y',mirror);
  for(let j=0;j<36;j++){
    const a=tau*j/36;
    oval(.246*sin(a),.049,.246*cos(a),.016,.012,.016,gold,metal,mirror);
  }
  const glass=new T.MeshStandardMaterial({color:0x5c8786,metalness:.22,roughness:.29});
  item(new T.CircleGeometry(.198,48).rotateX(-PI/2),glass,0,.047,0,mirror);
  const ink=paint(256,256,c=>{
    c.fillStyle='#ffdf83';c.translate(128,128);c.scale(1.43,1.43);hand(c,'莫',0,0);
  });
  const letter=item(new T.PlaneGeometry(.388,.388).rotateX(-PI/2),
    new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false}),0,.052,0,mirror);
  const glint=s.glow(.158,.074,.1,.47,0xffdf8c,.82,mirror);
  const focus=[[-5.28,.94,23.71],[X,.995,Z],[0,.161,-9.881],[x,1.152,z]]
    .map(([a,b,c])=>s.glow(a,b,c,.71,0xffb655,.33));
  s.ticks.push((t,r)=>{
    wet.visible=seal.visible=!r.step;
    fresh.visible=r.step>=2;
    returned.visible=r.step>=4;
    letter.visible=r.step>=3;
    glint.material.opacity=.73+.21*sin(t*2.8);
    for(let j=0;j<focus.length;j++){
      focus[j].visible=r.step===j;
      focus[j].material.opacity=.25+.138*sin(3*t);
    }
  });
}

function build(s){
  gate(s);tower(s);plaza(s);avenue(s);relics(s);carriage(s);verges(s);
  s.ticks.push(swifts(s.root,s.wind,-6,25,-31,.68));
}
