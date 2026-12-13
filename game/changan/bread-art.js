import { autograph } from './handwriting.js';

// Private shop marks are part of the fiction. No official seals on merchandise.
const glyph=[
  'M32 7L48 24L32 41L16 24Z M32 23L48 40L32 57L16 40Z',
  'M32 27C10 0 54 0 32 27ZM37 32C64 10 64 54 37 32ZM32 37C54 64 10 64 32 37ZM27 32C0 54 0 10 27 32Z M35 32A3 3 0 1 1 29 32A3 3 0 1 1 35 32Z',
  'M32 55Q1 43 8 21Q26 25 32 55Q39 25 56 21Q62 44 32 55ZM32 41Q17 21 32 6Q47 21 32 41Z'
];
export function stampPath(i){return glyph[i];}
export function mark(i){
  return '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" aria-hidden="true"><path d="'+stampPath(i)+'"/></svg>';
}

function layer(w,h){
  const image=document.createElement('canvas');
  image.width=w;image.height=h;
  return image;
}
function seed(n){
  return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
}
function stops(g,colors){
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function oval(c,x,y,w,h,col,rotation=0){
  c.beginPath();c.ellipse(x,y,w,h,rotation,0,Math.PI*2);c.fillStyle=col;c.fill();
}
function dust(c,rnd,amount){
  const {width:w,height:h}=c.canvas;
  for(let j=0;j<amount;j++){
    c.fillStyle=rnd()<.43?'#fff5bb2b':'#290f0926';
    c.fillRect(w*rnd(),h*rnd(),.4+2.1*rnd(),.36+1.37*rnd());
  }
}

let board;
function counter(){
  if(board)return board;
  board=layer(1080,384);
  const c=board.getContext('2d'),rnd=seed(721);
  c.fillStyle=stops(c.createLinearGradient(0,0,946,274),['#45271b','#895839','#673e24','#53311e']);
  c.fillRect(0,0,1080,384);
  for(let i=0;i<1350;i++){
    const y=rnd()*418-13,x=rnd()*1380-374;
    const len=10+rnd()**2*690;
    c.beginPath();c.moveTo(x,y);
    c.bezierCurveTo(x+len*.32,y-1.4-rnd()*8,x+len*.6,y+4+rnd()*14,x+len,y+2);
    c.strokeStyle=i%3?'#24180822':'#ec9c4d24';c.lineWidth=.3+rnd()**3*3.4;c.stroke();
  }
  for(const y of [72,326]){
    c.fillStyle='#160d06a9';c.fillRect(0,y,1080,4);
    c.fillStyle='#e1b47066';c.fillRect(0,y+4,1080,1.5);
  }
  for(let i=0;i<840;i++){
    const x=rnd()*1000+25,y=rnd()*317+32;
    oval(c,x,y,rnd()*3+.2,.4+rnd(),i%3?'#f6dfaf6b':'#09030277',rnd());
  }
  dust(c,rnd,23000);
  return board;
}

// The two marks are the actual outlines of the two broken halves. A dark
// blister near the rim gives an orientation cue even with reduced motion.
const edges=[
  'M42 -143 C-10 -157 -60 -143 -91 -106 Q-133 -66 -129 -4 C-133 28 -111 101 -64 128 Q-14 161 49 144 L41 123 54 105 36 89 49 71 40 59 53 35 33 18 42 4 37 -11 53 -31 45 -51 58 -75 41 -86 56 -112Z',
  'M42 -143 Q96 -138 134 -106 C171 -76 193 -42 188 8 Q190 68 143 115 Q100 152 49 144 L41 123 54 105 36 89 49 71 40 59 53 35 33 18 42 4 37 -11 53 -31 45 -51 58 -75 41 -86 56 -112Z'
];
const outlines=[];
const halves=[];
function piece(i){
  if(halves[i])return halves[i];
  const image=layer(360,364),c=image.getContext('2d'),rnd=seed(314+i*63);
  c.translate(180,176);c.translate(i?-117:29,0);
  const shape=outlines[i]=new Path2D(edges[i]);
  c.lineJoin='round';
  c.save();c.translate(2,9);c.strokeStyle='#693210';c.lineWidth=10;c.stroke(shape);c.fillStyle='#622a0e';c.fill(shape);c.restore();
  c.fillStyle=stops(c.createRadialGradient(8,-33,25,20,1,172),['#edd096','#efbc74','#cf8a3f','#8e491a']);
  c.fill(shape);
  c.save();c.clip(shape);
  for(let j=0;j<139;j++){
    const x=rnd()*349-143,y=rnd()*306-153,rad=4+rnd()**2*36;
    const tone=rnd()<.24?'#ffebbd91':rnd()<.32?'#a343106a':'#6c260a6a';
    c.fillStyle=stops(c.createRadialGradient(x,y,0,x,y,rad),[tone,tone.slice(0,7)+'39','#9a450700']);
    c.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  for(let j=0;j<350;j++){
    const x=rnd()*364-149,y=rnd()*308-153;
    oval(c,x,y,rnd()**3*6+1,rnd()*4+.6,j%2?'#73370c58':'#fff1bd7a',rnd()*2);
  }
  for(let j=0;j<53;j++){
    const x=rnd()*330-130,y=rnd()*300-150,rot=rnd()*Math.PI;
    oval(c,x+1.8,y+2,5.3,2.9,'#6f3a13be',rot);
    oval(c,x,y,4.9,2.1,'#f6dca2',rot);
  }
  const x=i?94:-11;
  for(let j=0;j<79;j++)oval(c,x+(rnd()-.5)*47,-115+(rnd()-.5)*18,1+rnd()*12,2+rnd()*6,j%2?'#57240adc':'#3a1408a6',rnd()*.58);
  c.strokeStyle='#8242168a';c.lineWidth=7;c.stroke(shape);
  c.strokeStyle='#f9c875';c.lineWidth=2.4;c.stroke(shape);
  c.restore();
  // Fresh crumb along the torn seam.
  for(let j=0;j<82;j++){
    const y=-140+rnd()*275;
    let edge=33;
    while(edge<61&&c.isPointInPath(shape,edge+(i?63:209),y+176)===!i)edge+=1;
    oval(c,edge,y,rnd()*4.7+1,1+rnd()*4,rnd()<.57?'#ffe3a2':'#db994b',rnd());
  }
  halves[i]=image;
  return image;
}

function paintOil(c,i){
  c.save();
  c.translate(i?782:293,190);
  c.scale(1.113,1.076);c.translate(i?-117:29,0);
  c.fillStyle='#301509a6';c.fill(outlines[i]);
  c.lineWidth=10;c.lineJoin='round';c.strokeStyle='#e4a6545c';c.stroke(outlines[i]);
  c.strokeStyle='#ebbb70d6';c.lineWidth=2;c.setLineDash([9,7]);c.stroke(outlines[i]);c.setLineDash([]);
  const x=i?94:-11;
  oval(c,x,-115,35,14,'#261204c4');
  c.strokeStyle='#ffe2a2';c.stroke();
  c.restore();
}
function ease(t){return t*t*(3-2*t);}
export function paintBread(root,before,after){
  const canvas=root.querySelector('.ash-art'),c=canvas.getContext('2d');
  const baked=[piece(0),piece(1)],start=performance.now();
  const anim=before!==after&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(now){
    const progress=anim?ease(Math.max(0,Math.min(1,(now-start)/360))):1;
    const mix=(a,b)=>a+(b-a)*progress;
    c.drawImage(counter(),0,0);
    paintOil(c,0);paintOil(c,1);
    for(const i of [1,0]){
      const side=state=>(state&1)^i?293:782;
      const angle=state=>state&2?0:Math.PI;
      const y=190+((before^after)&1?Math.sin(progress*Math.PI)*(i===0?-55:55):0);
      c.save();c.translate(mix(side(before),side(after)),y);c.rotate(mix(angle(before),angle(after)));
      c.shadowColor='#251208d4';c.shadowBlur=16;c.shadowOffsetX=5;c.shadowOffsetY=10;
      c.drawImage(baked[i],-180,-176);c.restore();
    }
    c.fillStyle=stops(c.createLinearGradient(0,0,1080,0),['#1308006e','#ffba5010','#eabc5b08','#10050080']);
    c.fillRect(0,0,1080,384);
    if(progress<1&&canvas.isConnected)requestAnimationFrame(frame);
  }
  frame(start);
}

// Brush silhouettes for 滿. The right component and water radical are caught
// by light from opposite edges of the paper.
const traces=[
  'M9 11Q17 11 24 15C30 21 26 28 20 25Q18 18 9 11M3 34Q16 35 19 40Q23 46 16 48Q10 40 3 34M6 68Q12 71 18 63L33 39Q26 60 21 72Q19 78 22 84Q18 92 13 85Q12 73 6 68',
  'M29 22Q49 21 80 15Q90 12 96 18L75 20L34 26Z M39 8Q44 7 49 11L50 33L70 29L73 7L69 4Q80 2 82 9L75 34L47 37Q44 34 44 29Q43 14 39 8 M28 42Q34 41 37 46L33 80Q33 90 29 93Q26 90 27 83Q32 51 28 42 M35 45L85 37Q92 35 96 42Q93 58 93 79Q93 90 85 94Q82 87 74 82Q86 84 86 79L87 43L36 49Z M56 35Q64 35 65 39L62 80Q62 90 59 90Q56 85 57 73L58 43Z M43 52Q49 52 51 56Q49 60 48 63Q60 69 53 74L47 66Q42 75 33 80Q45 64 43 52 M69 48Q75 49 76 53L73 62Q85 66 82 72Q80 75 77 71L72 65Q68 72 62 75Q70 60 69 48'
];

function strip(c,height){
  const rnd=seed(192);
  c.fillStyle=stops(c.createLinearGradient(0,0,1080,69),['#805333','#e0bf85','#f3dbac','#d9b884','#815738']);
  c.fillRect(0,0,1080,height);
  for(let i=0;i<3100;i++){
    c.fillStyle=i%2?'#fff1c619':'#64370e12';
    c.fillRect(rnd()*1080,rnd()*height,1+12*rnd(),.6+rnd()*1.2);
  }
  dust(c,rnd,13900);
}

export function paintPressure(root,angle,saved){
  const c=root.querySelector('.ash-art').getContext('2d');
  strip(c,384);
  const x=[0,539,79,971][angle];
  c.fillStyle=stops(c.createRadialGradient(x,83,15,x,77,991),['#fff6daa1','#efaa4f09','#2c1105ab']);
  c.fillRect(0,0,1080,384);
  // A narrow gutter separates the wet leaf from the dry backing strip.
  c.save();c.translate(751,-19);c.rotate(.052);
  c.shadowColor='#462406b3';c.shadowBlur=19;c.shadowOffsetX=-6;
  c.fillStyle='#f9eccb';c.fillRect(0,0,273,451);
  c.shadowColor='transparent';c.strokeStyle='#a48e687e';c.lineWidth=2;c.strokeRect(13,34,247,353);
  c.restore();
  c.font='31px Clerk,serif';c.fillStyle='#7b583e';c.textAlign='center';
  c.fillText('白　籤',881,80);
  c.strokeStyle='#926b446b';c.lineWidth=2;
  for(const a of [212,600]){c.beginPath();c.moveTo(a,0);c.lineTo(a+3,384);c.stroke();}
  for(let i=0;i<2;i++){
    const caught=angle===i+2,ink=new Path2D(traces[i]);
    c.save();c.translate(270,45);c.transform(3,-.05,-.17,3.11,0,0);
    c.fillStyle=caught?'#ffdf9cdb':'#fff0cb13';c.fill(ink);
    c.translate(caught?(i?1.45:-1.45):0,1.1);
    c.fillStyle=caught?'#59361dba':'#612a090e';c.fill(ink);
    c.restore();
    if(saved&(1<<i)){
      c.save();c.translate(789,142);c.transform(1.7,-.01,-.024,1.8,0,0);
      c.fillStyle='#3f2a1c';c.fill(ink);c.restore();
    }
  }
}

export function paintWindow(root,compared){
  const c=root.querySelector('.ash-art').getContext('2d');
  strip(c,304);
  c.fillStyle=stops(c.createRadialGradient(632,183,30,549,151,622),['#fff1bcaa','#dba5591a','#36180a72']);
  c.fillRect(0,0,1080,304);
  c.fillStyle='#4c321b4d';
  for(const x of [110,915]){
    c.fillRect(x,0,36,304);c.fillRect(x-14,0,7,304);
  }
  c.fillRect(0,33,1080,10);c.fillRect(0,266,1080,9);
  c.save();c.beginPath();c.rect(506,39,223,228);c.clip();
  c.fillStyle='#2c170e';autograph(c,402,149,212,false);
  c.restore();
  if(!compared)return;
  c.fillStyle='#faf0d685';c.fillRect(263,40,495,224);
  c.fillStyle='#153747dc';autograph(c,402,149,212,false);
  c.save();c.translate(605,241);c.rotate(-.17);
  c.strokeStyle='#aa3225';c.lineWidth=3;c.beginPath();c.ellipse(0,0,39,32,0,0,6.13);c.stroke();
  c.restore();
}

export { edges, piece, traces };
