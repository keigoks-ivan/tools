// 可攀登的建築和升降台都用 Solid；動態部分只移動既有網格與垂直碰撞範圍。
import * as THREE from 'three';
import { buildServiceLevels } from './service-levels.mjs';
import { createDiversion } from './freight-diversion.mjs';
import { createPursuit } from './hound-chase.mjs';
import { createRescueLine } from './rescue-line.mjs';
import { createRescue } from './workshop-rescue.mjs';
import { buildNightTrain } from './night-train.mjs';
import { buildWorkshop } from './workshop.mjs';
import { Builder } from './kit.js';
import { createNorthLink } from './north-link.mjs';
import { createIndustrialDistrict } from './industrial-district.mjs';
import { van } from './props.js';
import { panes } from './furnish.js';
import { Patrols } from './patrol.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const clamp = t => Math.max(0,Math.min(t,1));
const ease = t => t*t*(3-2*t);
const cyan = [.12,1.2,1.8], amber = [2.4,.52,.04], green = [.14,1.54,.81];
const lacquer = [.09,.25,.28], chrome = [.68,.76,.75];
const floorY = 4.3, topY = 12.4;

function wayfinding(scene,b,solid) {
  // 一張小型圖集，確保看板使用真正的日文文字，不另抓圖片及字體。
  const cv=document.createElement('canvas'); cv.width=512; cv.height=1024;
  const c=cv.getContext('2d'), pos=[],uv=[];
  const labels=[],panels=[];
  function sign(text,x,y,z,angle=0,w=2.4) {
    const i=labels.length, ca=Math.cos(angle)*w/2,sa=Math.sin(angle)*w/2,h=w*.102;
    labels.push(text);
    // 店面燈箱可碎，出口與電力指示保留。各面板只占圖集裡的六個頂點。
    if(['自動車整備工場','港町食堂','港町食堂　お品書き','焼き魚定食','肉うどん','第２整備場'].includes(text)) {
      const dx=Math.max(.045,Math.abs(ca)),dz=Math.max(.045,Math.abs(sa));
      panels.push({i,bounds:{x0:x-dx,x1:x+dx,y0:y-h,y1:y+h,z0:z-dz,z1:z+dz,mat:'glass',noMove:true,noFloor:true}});
    }
    for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
      pos.push(x+ca*s,y+h*t,z-sa*s);
      uv.push((i%2+.5+s*.49)*.5,1-(Math.floor(i/2)+.5-t*.47)/16);
    }
  }
  sign('手動開閉',-74.55,1.88,-62.47,Math.PI,1.16);
  sign('地下連絡通路',-60.54,2.68,-54.4,-Math.PI/2,2.12);
  sign('地下ホーム ↓',-57,2.52,-57.04);
  sign('東改札口',-48.4,2.45,-66,Math.PI);
  sign('広域避難所',-33,2.9,-34.26,Math.PI);
  sign('非常用電源',-15,1.85,-59.73,0,1.55);
  sign('北野行き',-11,2.72,-8.12,Math.PI,1.72);
  sign('救急外来',-52,3.38,6.05,Math.PI,2.8);
  sign('病歴管理室 ↑',-58,6.85,16.94,Math.PI,1.95);
  sign('北病棟 ↓',-47,6.9,18.04,Math.PI,1.76);
  sign('搬送記録',-44.29,6.24,9.5,-Math.PI/2,1.4);
  sign('非常口',-36.4,2.67,28,-Math.PI/2,1.22);
  sign('緊急車両専用',-20.5,11.24,51.2,Math.PI,5.2);
  sign('第７格納庫',28,3.2,21.26,Math.PI,4.6);
  sign('整備用リフト',16.62,8.68,86.35,Math.PI,1.85);
  sign('搭乗口 ↑',39.98,14.62,94.62,Math.PI,2.26);
  sign('自動車整備工場',-95.04,3.2,-86,Math.PI/2,4.44);
  sign('屋上避難口 ↑',-97.7,7.33,-77.85,Math.PI,2.18);
  sign('非常階段',-110.2,8.65,-61.52,Math.PI,2.63);
  sign('港町食堂',-94.93,2.84,-76.34,Math.PI/2,2.38);
  sign('地下駐車場',-10,1.48,38,Math.PI,2.48);
  sign('救急搬送口',-27,-1.05,47.71,Math.PI,3.1);
  sign('地下整備場',30,1.48,69,Math.PI,2.42);
  sign('東系統',50,-4.96,96.53,Math.PI,1.55);
  sign('西系統',19,-4.96,92.93,Math.PI,1.55);
  sign('第７格納庫 ↑',17.6,-1.18,69.06,0,2.52);
  sign('港町食堂　お品書き',-102,3.28,-62.16,Math.PI,3.2);
  sign('焼き魚定食',-105.91,3.14,-62.18,Math.PI,2.16);
  sign('肉うどん',-98.6,3.14,-62.18,Math.PI,2.16);
  sign('第２整備場',-102,2.81,-91.56,0,3.72);
  sign('立入禁止',-95.47,1.63,-86,-Math.PI/2,2.35);
  sign('非常口 →',-101.22,2.57,-77.31,0,1.84);
  c.textAlign='center';c.textBaseline='middle';c.font='bold 29px "Noto Sans JP", "Hiragino Sans", sans-serif';
  for(const [i,label] of labels.entries()) {
    const x=(i%2)*256,y=Math.floor(i/2)*64;
    c.fillStyle=i>=26&&i<=28?'#54271a':i===11?'#116d49':i===0||i===14?'#853f18':'#123947';
    c.fillRect(x,y,256,64); c.fillStyle='#efeedb';c.fillRect(x+7,y+53,242,2);
    c.fillText(label,x+128,y+30,230);
  }
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:tex}));
  m.name='zero-wayfinding'; scene.add(m);
  for(const {i,bounds} of panels) {
    b.breakables.push({bounds,box:solid.add(bounds),mat:m.material,kind:'glass',
      hide(){const p=geo.attributes.position;p.array.fill(0,i*18,i*18+18);p.needsUpdate=true;}});
  }
}

function passages(scene,b,P,M) {
  const light=(x,y,z,c,i,d)=>M.lights.push({p:V(x,y,z),c,i,d});
  // 薄壁方鋼不需要每根護欄重複產生圓管和端蓋。
  function railing(axis,fixed,a0,a1,y) {
    const along=axis==='x';
    const beam=(a,b1,c,d,h0,h1)=>b.deco('metal',along?a:c,along?b1:d,h0,h1,along?c:a,along?d:b1);
    for(const h of [.55,1.04])beam(a0,a1,fixed-.032,fixed+.032,y+h-.028,y+h+.028);
    const n=Math.ceil((a1-a0)/2.5);
    for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;beam(a-.03,a+.03,fixed-.03,fixed+.03,y,y+1.03);}
    b.solid.add({x0:along?a0:fixed-.05,x1:along?a1:fixed+.05,z0:along?fixed-.05:a0,z1:along?fixed+.05:a1,y0:y,y1:y+1.06,mat:'metal',noRay:true});
  }
  // 轉乘大廳。立柱、貼磚、列管、月台燈與不鏽鋼改札機都併回既有材質桶。
  for(const x of [-59.59,-54.48,-50.92,-45.08]) {
    const s=x===-59.59||x===-50.92?1:-1;
    for(const y of [.21,1.37,1.55,2.9]) b.deco('painted',x,x+s*.055,y,y+.06,-74,-56,{tint:lacquer});
    for(let z=-73;z<-55;z+=3.2) {
      b.deco('metal',x,x+s*.16,.04,3.36,z,z+.13);
      b.deco('lamp',x+s*.12,x+s*.2,.24,.45,z+.05,z+.6,{tint:cyan});
    }
  }
  for(const x of [-57,-48.4]) {
    for(let z=-80;z<-53;z+=4) {
      b.deco('metal',x-.27,x+.27,3.17,3.39,z,z+2.5);
      b.deco('lamp',x-.19,x+.19,3.14,3.17,z+.12,z+2.38,{tint:cyan});
    }
    const z=x===-57?-57:-70;
    b.deco('painted',x-.19,x+.19,.032,.044,z,-53,{tint:[.88,.52,.055]});
    light(x,2.77,-60,0x8addee,24,11); light(x,2.9,-76,0xffce88,26,12);
  }

  for(const x of [-50.42,-49.38,-47.45,-46.22]) {
    b.block('painted',x-.13,x+.13,.03,.84,-66.75,-65.15,{tint:chrome});
    b.deco('void',x-.14,x+.14,.84,.92,-66.78,-65.13);
    b.deco('lamp',x-.083,x+.083,.65,.75,-66.79,-66.78,{tint:green});
    b.deco('lamp',x-.076,x+.076,.925,.93,-66.69,-66.45,{tint:cyan});
  }
  for(const z of [-66,-57.04]) for(const x of z===-66?[-49.42,-47.38]:[-58.02,-55.98])
    b.deco('metal',x-.02,x+.02,2.57,3.34,z-.02,z+.02);
  const clear=[];
  for(const x of [-31.1,-18.95]) {
    // 後面的牆到 z=-22 為止，最後一片只有半寬，尾端補一根立柱收邊
    for(let z=-31;z<-22;z+=2) {const e=Math.min(z+2,-22);
      // 玻璃隔間：鋁框、踢腳板、中橫桿、防撞條；玻璃裝在框槽裡
      const frame=b.B.carMetal?'carMetal':'metal',A=[.06,.062,.066],D=[.05,.055,.06];
      clear.push([x-.008,x+.008,.36,2.62,z+.03,e-.06]);
      b.deco(frame,x-.035,x+.035,.03,2.72,z-.035,z+.03,{tint:A});
      if(e===-22)b.deco(frame,x-.035,x+.035,.03,2.72,e-.035,e+.03,{tint:A});
      b.deco(frame,x-.03,x+.03,.29,.36,z+.03,e-.035,{tint:A});
      b.deco(frame,x-.03,x+.03,2.62,2.72,z+.03,e-.035,{tint:A});
      b.deco('landmarkPaint',x-.016,x+.016,.09,.29,z+.03,e-.035,{tint:[.12,.13,.13]});
      b.deco(frame,x-.03,x+.03,.03,.09,z+.03,e-.035,{tint:D});
      b.deco(frame,x-.022,x+.022,1.02,1.055,z+.03,e-.035,{tint:A});
      for(const [y,h] of [[1.38,.07],[1.49,.018]])b.deco('landmarkPaint',x-.0095,x+.0095,y,y+h,z+.03,e-.035,{tint:[.055,.06,.06]});
      b.deco('lamp',x-.12,x+.12,2.72,2.84,z,e-.03,{tint:amber});
    }
  }
  scene.add(panes(clear));
  light(-33,3.4,-26,0xc9f6fe,34,12);light(-16,3.4,-26,0xffdecb,34,12);
  // 雙層醫院。兩座樓梯各有實際開口，從二樓看得到病房與急診街。
  const slab=(x0,x1,z0,z1)=>P.deck(x0,x1,z0,z1,floorY,'tile');
  slab(-59.6,-44,6.3,11.5); slab(-57.2,-44,11.5,15.8); slab(-59.6,-44,15.8,21);
  slab(-59.6,-48.12,21,34);slab(-45.88,-36.3,21,34);slab(-48.12,-45.88,28.6,34);
  slab(-44,-36.3,18.3,21);
  b.block('concrete',-59.9,-36,7.72,16,6,34);
  b.block('concrete',-59.9,-59.6,3.6,7.72,6,34.3);
  b.block('concrete',-59.9,-36,3.6,7.72,34,34.3);
  b.block('concrete',-36.3,-36,3.6,7.72,18,34);
  b.block('plaster',-44.19,-44,4.28,7.72,6,18);
  b.block('plaster',-44,-36.3,3.6,7.72,18,18.3);
  b.block('concrete',-59.6,-44,4,5.15,6,6.3);
  b.block('concrete',-59.6,-44,7,7.75,6,6.3);
  for(let x=-59.5;x<-44;x+=2.55) {
    b.block('metal',x,x+.12,5.15,7,6,6.3);
    b.block('glass',x+.12,x+2.55,5.15,7,6.11,6.132,{breakable:'glass',noMove:true,noFloor:true});
    for(const y of [9.1,12.7]) {
      b.deco('glass',x+.2,x+2.47,y,y+1.67,5.96,6);
      b.deco('paint2',x+.1,x+2.5,y-.06,y,5.78,6);
    }
  }
  P.stairs(-59.38,-57.21,11.65,15.8,0,floorY,'z',1,'tile');
  P.stairs(-48.12,-45.88,21,28.6,0,floorY,'z',-1,'tile');
  railing('z',-57.18,11.5,15.76,floorY);
  for(const x of [-48.2,-45.8]) railing('z',x,21,28.61,floorY);
  for(const [x,z] of [[-58,16.94],[-47,18.04]]) {
    const y=x===-58?6.85:6.9;
    for(const dx of [-.7,.7])b.deco('metal',x+dx,x+dx+.03,y+.06,7.72,z,z+.04);
  }
  for(const z of [9,13.7,17,23,28,32]) for(const x of [-54,-47]) {
    const y=z>18?3.61:3.96;
    if(!(z>18&&x===-47)) b.deco('lamp',x-.63,x+.63,y-.055,y,z,z+.18);
    b.deco('lamp',x-.63,x+.63,7.64,7.71,z,z+.17,{tint:[.75,1.08,1.18]});
  }
  for(const x of [-56.15,-52.95,-49.19]) {
    b.block('paint',x,x+.53,floorY,6.41,8.3,13.9);
    for(let i=0;i<5;i++) {
      b.deco('metal',x-.04,x+.57,4.42+i*.38,4.49+i*.38,8.24,14);
      for(let j=0;j<9;j++)b.deco('canvas',x-.06,x+.59,4.5+i*.38,4.73+i*.38,8.33+j*.61,8.85+j*.61,{tint:[.43+(j%3)*.18,.63,.58],skip:'ny py nz pz'});
    }
  }
  for(const [x,y,z] of [[-52,7.1,10],[-51,7.05,16],[-45,7.12,22]]) light(x,y,z,0xb9e0ff,42,13);
  // 鐵道公司、醫院、工廠等不同現場的控制箱。把手位置朝向操作面。
  const panel=(x,y,z,ry)=>{
    const s=Math.sin(ry),c=Math.cos(ry);
    const box=(mat,a,h,d,w,r,l,tint)=>b.obox(mat,x+a*c+d*s,y+h,z-a*s+d*c,w/2,r/2,l/2,ry,{solid:false,tint,shade:()=>1});
    box('painted',0,1.23,0,.72,.9,.19,lacquer);
    box('painted',0,1.21,.11,.63,.76,.05,chrome);
    box('void',0,1.41,.141,.48,.21,.02);
    for(let i=0;i<5;i++)box('lamp',i*.082-.17,1.41,.155,.064,.09,.015,i>2?amber:green);
    box('metal',0,.4,0,.085,.8,.085);
  };
  panel(-74.57,0,-62.43,Math.PI);
  panel(-15,0,-59.76,0);panel(-14.83,0,-27.6,-Math.PI/2);panel(-11.67,0,-34.16,Math.PI);
  panel(12,0,-46.73,0);panel(-4.42,0,-36.65,Math.PI);
  panel(-44.36,4.3,9.5,-Math.PI/2);panel(-19.5,6,40.52,0);
  panel(19.44,0,7.8,-Math.PI/2);
  // 貨場、橋面和機庫的固定承重件。
  for(const x of [-24.1,-17])b.deco('metal',x,x+.2,0,11.84,51.3,51.55);
  b.deco('paint',-24.3,-16.7,10.52,11.86,51.25,51.6);
  P.deck(13,15.2,83.69,86.31,7);
  P.deck(17.8,41.2,83.82,86.18,topY);
  P.deck(38.8,41.2,86.18,93.5,topY);
  for(const z of [83.86,86.14]) {
    railing('x',z,13,15.2,7); railing('x',z,17.8,z<85?41.2:38.8,topY);
    for(let x=18;x<39;x+=4) {
      b.deco('metal',x,x+.08,12.2,24.8,z-.06,z+.06);
      b.deco('lamp',x-.12,x+.2,12.49,12.56,z-.05,z+.05,{tint:cyan});
    }
  }
  railing('z',41.17,83.87,93.5,topY); railing('z',38.83,86.16,93.5,topY);
  for(const x of [15.2,17.8])for(const z of [83.62,86.38]) {
    b.block('metal',x-.09,x+.09,0,25.2,z-.09,z+.09);
    b.deco('hazard',x-.115,x+.115,6.65,8.12,z-.12,z+.12);
  }
  for(const x of [38.84,41.16]) b.deco('metal',x-.04,x+.04,topY,14.92,94.63,94.74);
  b.deco('paint',38.75,41.25,14.3,14.94,94.65,94.76);
  light(16.53,11.2,85,0xffbc62,38,11);light(40,15.3,91,0x92dbff,55,15);
}

function assembly(parent,mats,solid,name,make) {
  const root=new THREE.Group(), kit=new Builder(mats,solid);
  root.name='zero-'+name;parent.add(root);make(kit);
  for(const m of kit.build(root)) {m.castShadow=false;m.name=root.name+'-'+m.name;}
  return root;
}

function roller(root,mats,solid,name,x,z,w,h,cross=false,base=0) {
  const a=cross ? .075 : w/2,c=cross ? w/2 : .075;
  const door=assembly(root,mats,solid,name,b=>{
    b.deco('corr',-a,a,0,h,-c,c,{tint:[.43,.62,.7]});
    for(const y of [.08,h*.5,h-.12]) b.deco('painted',-a-.018,a+.018,y,y+.075,-c-.018,c+.018,{tint:chrome});
    b.deco('hazard',-a-.022,a+.022,.18,.35,-c-.022,c+.022);
  });
  door.position.set(x,base,z);
  const box=solid.add({x0:x-a,x1:x+a,y0:base,y1:base+h,z0:z-c,z1:z+c,mat:'metal'});
  let position=0,goal=0;
  function draw() {
    const t=ease(position);
    door.position.y=box.y0=base+t*h;
    door.scale.y=Math.max(.001,1-t);
    door.visible=t<1;
    box.dead=t===1;
  }
  return {
    set(t){position=goal=t;draw();},
    drive(t){goal=t;},
    tick(dt){
      if(position===goal)return;
      position=clamp(position+(goal?1:-1)*dt*(2.8/h));
      draw();
    },
  };
}

function responseVehicle(root,mats,solid) {
  return assembly(root,mats,solid,'救護車',b=>{
    const g=van();
    for(const [part,key] of [['body','landmarkPaint'],['dark','void'],['metal','metal'],['glass','glass']])
      b.mesh(key,g[part],0,0,0,0,{shade:1,tint:part==='body'?[1.4,1.4,1.4]:[1,1,1]});
    b.deco('lamp',-.72,.72,2.67,2.78,.89,1.11,{tint:[2.1,.03,.018]});
    for(const x of [-.78,.78]) b.deco('lamp',x-.165,x+.165,.86,1.03,3,3.03,{tint:[1.45,1.9,1.94]});
  });
}

// 臨時接應站的簽收夾、文具與照明，僅在北野階段顯示。
function triageDesk(root,mats,solid) {
  const desk=assembly(root,mats,solid,'北野接應站',b=>{
    const box=(key,x0,x1,y0,y1,z0,z1,tint)=>b.deco(key,x0,x1,y0,y1,z0,z1,{tint});
    for(const z of [-.82,.82]) {
      for(const x of [-.32,.32])box('metal',x-.025,x+.025,0,.83,z-.025,z+.025);
      box('metal',-.35,.35,.21,.24,z-.02,z+.02);
    }
    box('painted',-.46,.46,.81,.88,-.94,.94,chrome);
    box('painted',-.36,.02,.88,.91,-.28,.24,lacquer);
    box('painted',-.339,-.011,.91,.923,-.24,.21,[1.6,1.45,1.2]);
    box('metal',-.05,-.02,.923,.938,-.16,.12);
    for(let i=0;i<7;i++)box('painted',-.29+i*.033,-.287+i*.033,.924,.926,-.18,.15,[.26,.3,.37]);
    box('painted',-.33,-.08,.89,.916,.3,.32,[.07,.11,.41]);
    box('painted',-.28,.18,.88,1.21,-.84,-.46,[.18,.31,.29]);
    box('painted',-.29,.19,1.16,1.22,-.85,-.45,lacquer);
    for(const z of [-.78,-.51])box('metal',-.297,-.28,1.1,1.19,z,z+.034);
    box('painted',-.19,.11,.88,1.26,.47,.83,[.5,.38,.28]);
    box('painted',-.195,.12,1.18,1.21,.46,.84,chrome);
    box('metal',.29,.33,0,2.39,-.79,-.75);
    box('metal',.29,.33,0,2.39,.75,.79);
    box('painted',.27,.36,1.95,2.39,-.87,.87,lacquer);
    box('lamp',.26,.28,1.96,2,-.84,.84,cyan);
    box('painted',.264,.27,2.034,2.34,-.052,.052,chrome);
    box('painted',.264,.27,2.137,2.24,-.155,.155,chrome);
    for(const z of [-.73,.33])box('lamp',.26,.27,2.14,2.19,z,z+.4,green);
  });
  desk.visible=false;
  const body=solid.add({x0:215.78,x1:216.7,z0:27.06,z1:28.94,y0:0,y1:1,mat:'metal',dead:true});
  return {desk,body};
}

function bridge(root,mats,solid) {
  const span=assembly(root,mats,solid,'裂橋',b=>{
    b.deco('concrete',-3.8,3.8,-.6,0,0,2.05);
    b.deco('concrete',-3.8,3.8,0,1,1.65,2.05);
    for(let i=0;i<14;i++) b.deco('rust',-3.91,3.87,-.47+i%2*.25,-.44+i%2*.25,.15+i*.13,.18+i*.13);
  });
  span.position.set(-16.6,6,47.95);
  const slab=solid.add({x0:-20.4,x1:-12.8,y0:5.4,y1:6,z0:47.95,z1:50,mat:'concrete'});
  const wall=solid.add({x0:-20.4,x1:-12.8,y0:6,y1:7,z0:49.6,z1:50,mat:'concrete'});
  // 護欄傾落後卡在橋面邊緣，留南側的路給人走。
  const lip=solid.add({x0:-20.4,x1:-12.8,y0:5.4,y1:6.86,z0:47.86,z1:47.99,mat:'metal',dead:true});
  const set=t=>{span.rotation.x=t*1.165;slab.dead=wall.dead=t>.1;lip.dead=!slab.dead;};
  return {set,span};
}

// 接合前折在導軌外側，平台抵達橋面時連桿展開。兩側共用幾何，離開升降井後停止更新。
function dockingArms(root,mats,solid){
  const base=new THREE.Group();base.name='zero-維修橋雙臂';root.add(base);
  const steel=[.8,.89,1.06],oil=[.11,.16,.18],orange=[1.39,.46,.075];
  const cast=(b,x,y,z,r,l,axis,color,segments=12)=>{
    const geo=new THREE.CylinderGeometry(r,r,l,segments,1,false);
    if(axis==='x')geo.rotateZ(Math.PI/2);
    else if(axis==='z')geo.rotateX(Math.PI/2);
    b.mesh('painted',geo,x,y,z,0,{tint:color,shade:1.3});geo.dispose();
  };
  const link=(parent,len,r,outer)=>assembly(parent,mats,solid,outer?'檢修腕':'液壓肩',b=>{
    cast(b,0,0,0,r,.42,'z',oil,16);
    for(const s of [-1,1]){
      cast(b,0,0,.217*s,r*.81,.043,'z',steel);
      cast(b,0,0,.25*s,r*.48,.036,'z',orange,8);
      cast(b,len*.52,0,s*.098,.061,len*.87,'x',steel,8);
      cast(b,len*.35,0,s*.098,.083,len*.47,'x',oil,8);
    }
    b.deco('painted',len*.14,len*.57,-.14,.14,-.171,.171,{tint:outer?steel:orange});
    for(let j=0;j<4;j++){
      const x=len*(.18+.069*j);
      b.deco('painted',x,x+.03,-.096,.096,-.178,.178,{tint:oil,skip:'nx px ny py'});
    }
    if(outer){
      cast(b,len,0,0,.145,.31,'z',steel);
      b.deco('lamp',len-.074,len+.074,-.048,.048,-.16,.16,{tint:cyan});
    }
  });
  const m=assembly(base,mats,solid,'接合支座',b=>{
    b.deco('painted',-.37,.37,-1.42,-.91,-.45,.45,{tint:oil});
    cast(b,0,-.54,0,.27,.94,'y',steel);
    for(let i=0;i<3;i++)cast(b,0,-.87+i*.21,0,.288,.055,'y',oil);
    b.deco('lamp',-.39,.39,-1.13,-1.07,-.46,.46,{tint:amber});
  });
  m.position.set(18.73,topY+1.14,86.61);
  const shoulder=link(m,1.45,.27,false),elbow=link(shoulder,1.21,.211,true);
  elbow.position.x=1.45;
  const other=m.clone();other.position.z=83.39;base.add(other);
  const twin=other.getObjectByName(shoulder.name),joint=other.getObjectByName(elbow.name);
  const update=t=>{
    const a=ease(clamp((t-.51)/.49));
    shoulder.rotation.z=twin.rotation.z=1.14+1.48*a;
    elbow.rotation.z=joint.rotation.z=2.78-1.59*a;
  };
  return {update,base};
}

function elevator(root,mats,solid) {
  let arms,level=0;
  function nearby(p){
    const visible=Math.abs(p.x-18)<25&&Math.abs(p.z-85)<18&&p.y>1;
    if(visible&&!arms){arms=dockingArms(root,mats,solid);arms.update(level);}
    if(arms)arms.base.visible=visible;
  }
  const deck=assembly(root,mats,solid,'升降台',b=>{
    b.deco('metal',-1.3,1.3,-.2,0,-1.31,1.31);
    for(const s of [-1,1]) {
      const z=s*1.22;
      b.deco('hazard',-1.29,1.29,0,.14,z-.075,z+.075);
      for(const x of [-1.2,1.2]) b.deco('metal',x-.04,x+.04,0,1.21,z-.04,z+.04);
      for(const y of [.47,1.19]) b.deco('painted',-1.24,1.24,y-.035,y+.035,z-.035,z+.035,{tint:[.98,.44,.07]});
    }
    b.deco('painted',-.43,.43,.68,1.31,.85,1.24,{tint:lacquer});
    for(let k=0;k<4;k++) b.deco('lamp',-.29+k*.16,-.2+k*.16,1.1,1.18,.83,.85,{tint:k===3?green:amber});
  });
  const floor=solid.add({x0:15.2,x1:17.8,y0:6.8,y1:7,z0:83.69,z1:86.31,mat:'metal'});
  const set=t=>{
    floor.y1=7+ease(t)*(topY-7);floor.y0=floor.y1-.2;
    deck.position.set(16.5,floor.y1,85);
    level=t;arms?.update(t);
  };
  return {set,deck,nearby};
}

function kitanoWatch(G) {
  const path=G.map.kitano.routes.walk;
  const guards=path.slice(1,6).map(([x,y,z],i)=>({
    x:x-(i===0?20:0),y,z:z+(i%2===0?1:-1),yaw:-Math.PI/2,type:i===3?'officer':'trooper',
    patrol:[[x-7,z+1],[x+6,z-1]],
  }));
  if(G.journeyState.mountainRun)for(const i of [6,7,8]){
    const [x,y,z]=path[i];
    guards.push({type:i===7?'officer':'trooper',x,y,z:z+(i===6?2:-2),yaw:-Math.PI/2,patrol:[[x-5,z+1],[x+8,z-1]]});
  }
  guards.push({type:'drone',x:path[4][0],y:path[4][1]+7,z:path[4][2]-2});
  const residents=new Patrols(G,[{id:'H1-hill',enemies:guards}],G.patrols.spawn);
  residents.reset(new Set(),G.journeyState.hillGuards);
  return residents;
}

export function buildZeroJourney(scene,M,b,P,solid,mats) {
  passages(scene,b,P,M);
  const lower=buildServiceLevels(scene,M,b,P,solid,mats);
  const workshop=buildWorkshop(scene,M,b,P,solid,mats);
  const train=buildNightTrain(scene,M,solid,mats);
  wayfinding(scene,b,solid);
  const root=new THREE.Group();root.name='zero-operations';scene.add(root);
  const household=createRescue(root,M,mats,solid);
  const district=createIndustrialDistrict(root,solid,mats);
  const link=createNorthLink(root,solid,mats,M);
  const garage=roller(root,mats,solid,'工場',-77,-62.12,3.4,2.3);
  const station=roller(root,mats,solid,'地下街',-60,-54.4,1.9,2.3,true);
  const market=roller(root,mats,solid,'商場西門',-33,-33.84,2.6,2.3);
  const north=roller(root,mats,solid,'北區',-10,-33.84,2.4,2.3);
  const gate=roller(root,mats,solid,'第七機庫',28,21.5,6,3.78);
  const northMotor=roller(root,mats,solid,'牽引機隔門',35.22,92,4,5.66,true,-6);
  const diversion=createDiversion(root,mats,solid);
  const pursuit=createPursuit(root,diversion);
  const road=bridge(root,mats,solid);
  const lift=elevator(root,mats,solid);
  const rescue=responseVehicle(root,mats,solid);
  const clinic=triageDesk(root,mats,solid);
  const convoy=rescue.clone();root.add(convoy);
  const rescueLine=createRescueLine(root,mats,solid,[rescue,convoy]);
  const marketRoof=assembly(root,mats,solid,'崩塌雨篷',g=>{
    g.deco('painted',-4,4,0,.27,-2.3,0,{tint:[.34,.42,.48]});
    for(let i=0;i<13;i++)g.deco('metal',-4,4,-.06,.05,-2.25+i*.17,-2.2+i*.17);
    g.deco('warm',-3.8,3.8,.08,.23,-2.32,-2.3);
  });
  const canopy=solid.add({x0:-84,x1:-76,y0:0,y1:.84,z0:-32.2,z1:-30,mat:'metal',dead:true});
  const blackout=M.lights.filter(L=>L.p.x < -75 && L.p.z< -58).map(L=>[L,L.i]);
  const hangar=M.lights.filter(L=>L.p.y>15 && L.p.z>50).map(L=>[L,L.i]);
  let chapter=0, elapsed=0, marketT=0, fall=0, raised=0, ride=false, trucks=0;
  let hill, mechT=0, animation, landing=false, away=false;
  const doors=[garage,station,market,north,gate,northMotor];
  // 只在操作面附近畫鉸接的把手，遠處仍是合併網格。
  const levers=[
    ['garage',-74.57,1.01,-62.67,Math.PI,true],['factory',-15,1.1,-59.49,0],
    ['arcade',-15.09,1.1,-27.6,-Math.PI/2],['bypass',-11.67,1.1,-34.43,Math.PI],
    ['booth',12,1.1,-46.46,0],['jam',-4.42,1.1,-36.92,Math.PI],
    ['record',-44.63,5.4,9.5,-Math.PI/2],['split',-19.5,7.01,40.76,0,true],
    ['gate',19.17,1.1,7.8,-Math.PI/2],['east',50,-5.3,96.5,Math.PI,true],
    ['west',19,-5.3,92.9,Math.PI],['lift',16.5,7.93,85.8,Math.PI],
  ].map(([id,x,y,z,angle,wheel])=>{
    const mount=new THREE.Group();mount.position.set(x,y,z);mount.rotation.y=angle;root.add(mount);
    const arm=assembly(mount,mats,solid,'操作桿-'+id,g=>{
      if(wheel){
        const rim=new THREE.TorusGeometry(.22,.027,6,16);g.mesh('red',rim,0,0,0,0,{shade:1});rim.dispose();
        for(let j=0;j<3;j++){
          const spoke=new THREE.BoxGeometry(.031,.42,.027).rotateZ(Math.PI*j/3);
          g.mesh('red',spoke,0,0,0,0,{shade:1});spoke.dispose();
        }
        g.deco('paint2',-.036,.036,.15,.215,0,.125);
      }else{
        g.deco('metal',-.03,.03,-.14,.14,0,.04);
        g.deco('red',-.16,.16,.1,.17,.01,.1);
      }
    });
    return {mount,arm,wheel,id,k:0};
  });
  function operate(id,k) {
    const lever=levers.find(l=>l.id===id);
    if(lever)lever.k=k;
    else if(id==='railSupply'||id==='railExit')train.operate(id,k);
    else link.operate(id,k);
  }
  const alarmLamp=assembly(root,mats,solid,'救護車應答燈',g=>{
    for(const x of [-.91,.91])g.deco('lamp',x-.14,x+.14,.81,1.03,-.05,.03,{tint:[1.8,2.1,2.5]});
  });
  alarmLamp.position.set(-17,-4.2,40.94);alarmLamp.visible=false;
  const emergency=assembly(root,mats,solid,'封鎖線',g=>{
    for(let i=0;i<4;i++){
      const x=i*1.22;
      g.deco('concrete',x,x+1.18,0,1.12,-.35,.35);
      g.deco('hazard',x,x+1.18,.56,.82,-.36,.36);
      g.deco('lamp',x+.48,x+.67,1.12,1.21,-.09,.09,{tint:[2,.18,.04]});
    }
  });
  emergency.position.set(-21,0,32.4);emergency.visible=false;
  const barricade=solid.add({x0:-21,x1:-16.12,y0:0,y1:1.13,z0:32.05,z1:32.75,mat:'concrete',dead:true});
  const shutters=M.lights.filter(L=>L.p.y<0&&L.p.z>50&&L.p.x<35).map(L=>[L,L.i]);
  const workshopFire=V(-96.5,1.4,-84.4);
  function lights(on){for(const [L,i]of shutters){L.c=on?0x9ff8eb:0xeda864;L.i=i*(on?1:.65);}}
  function lockdown(t){
    emergency.visible=t>0;
    emergency.position.y=(1-ease(t))*2.4;
    barricade.dead=t<.95;
  }
  let owner;
  function silence(G) {
    district.hide();link.hide();
    pursuit.stop(G);diversion.hide();rescueLine.hide();train.hide(G);
    if(animation&&G?.hound) G.hound.root.visible=false;
    animation=null;
    if(ride&&G)G.player.frozen=false;
    ride=false;
    if(hill)for(const r of hill.records)if(r.actor&&G?.enemies.includes(r.actor))hill.release(r);
    hill=null;
  }
  function enter(n,done,G) {
    silence(G);owner=G;chapter=n;elapsed=0;root.visible=true;
    for(const l of levers)l.k=G.journeyState.controls?.[l.id]?1:0;
    diversion.reset(n,G.journeyState,done);
    rescueLine.reset(n,G,done);
    household.reset(G,n,done);train.reset(G,n,done);
    if(n===4)G.mechDone=true;
    northMotor.set(+!!G.journeyState.east);
    lights(G.journeyState.west||done.has('G3'));
    lockdown(+(n===3&&!!G.journeyState.lockdown));
    alarmLamp.visible=false;
    if(n===3&&G.journeyState.kitano&&!G.journeyState.clinic)G.journeyState.mountainRun=true;
    if(n===2||n===3)link.reset(n,G,done);
    if(n===2){
      G.ground.ensureTransport('apc','zero-breach',[-37,0,-41.4],Math.PI/2);
      district.reset(G,done);
    }
    if(done.has('C2'))M.items.radio.h.install();
    garage.set(+(done.has('B2')||!!G.journeyState.rescuedHousehold)); station.set(+done.has('C2'));
    market.set(+(G.journeyState.breach!=='arcade'||!done.has('D')));
    north.set(+done.has('D2'));gate.set(+done.has('E'));
    fall=+done.has('J3');road.set(fall);
    trucks=done.has('J3')?12:0;
    raised=+done.has('G4');lift.set(raised);
    marketT=done.has('C')?3:0;collapse(marketT);
    for(const [L,i]of blackout)L.i=n===1?i:i*.65;
    for(const [L,i]of hangar)L.i=n!==5||done.has('G3')?i:i*.26;
    if(n===5&&(done.has('G4')||G.journeyState.coupler||done.has('G3')&&G.journeyState.engineer))M.items.panel2.h.install();
    rescue.visible=convoy.visible=false;
    setClinic(n===3&&G.journeyState.kitano&&!G.journeyState.returned);
    if(n===3&&G.journeyState.kitano&&!G.journeyState.returned)hill=kitanoWatch(G);
    landing=false;away=false;
  }
  function setClinic(active) {
    clinic.desk.visible=!!active;clinic.body.dead=!active;
    if(!active)return;
    const [x,y,z]=M.kitano.routes.kazamidori.at(-1);
    clinic.desk.position.set(x+1.24,y,z);
    clinic.body.y0=y;clinic.body.y1=y+1.22;
  }
  function collapse(t) {
    const k=ease(clamp(t-1.15));
    marketRoof.position.set(-80,5.1-4.24*k,-30.16);
    marketRoof.rotation.x=-.29*k;marketRoof.rotation.z=-.046*k;
    canopy.dead=k<.98;
  }
  function blast(G,p,k) {
    G.fx.explode(p,k);G.audio.explosion(p,k*.62);G.shake(.58*k);
  }
  function mech(G,name) {
    if(!G.hound)return;
    animation=name;mechT=0;
    G.hound.root.visible=true;
  }
  function moveMech(G,dt) {
    if(!animation)return;
    const h=G.hound, roof=animation==='roof';
    mechT+=dt;
    const k=clamp(mechT/(roof?6.2:5.8));
    const pos=h.root.position;
    if(roof)pos.set(-91,12+Math.sin(k*4),-94+k*46);
    else pos.set(-93+k*29,Math.max(0,14-k*35),-37);
    const liftOff=clamp((k-.75)*4);
    pos.y+=24*liftOff*liftOff;
    const vel=roof?V(0,0,7.42):V(5,0,0);
    h.animate(dt,{vel,grounded:(!roof&&k>=.4)&&liftOff===0,boost:liftOff,torsoYaw:1.8,pitch:-.21,thrust:roof||k<.4 ? .7 : Math.min(1,liftOff*3),aim:null,lookAt:G.playerEye,lean:0});
    if(!roof&&h.footfall&&k>.4&&!liftOff) {
      G.audio.enemyStep(pos,1.05);G.shake(.24);G.fx.puff(pos,[.52,.48,.44],1.65);
    }
    if(k===1){h.root.visible=false;animation=null;}
  }
  function transfer(G,up) {
    const s=G.journeyState,p=G.player;
    if(up)s.mountainRun=true;
    s.kitano=true;s.returned=!up;setClinic(up);
    p.pos.copy(up?V(131,.15,26):V(-11.3,0,-4));
    p.yaw=up?Math.PI/2:-Math.PI/2;
    p.pitch=up ? .07 : 0;
    p.vel.set(0,0,0);p.grounded=true;
    G.playerEye.copy(p.eye);G.contacts.reset();
    if(up)hill=kitanoWatch(G);else {silence(G);delete s.hillGuards;}
    G.hud.title(up?'北野異人館街':'北區・急診街',up?'轉院接應站　／　上山':'醫療接駁　／　回程',3);
    G.saveJourney();
  }
  function act(event,G) {
    const s=G.journeyState;

    if(levers.some(l=>l.id===event)){(s.controls??={})[event]=true;operate(event,1);}
    switch(event) {
      case 'roof':mech(G,'roof');G.hud.say('白鷺','趴低！獵犬機正沿著巷子飛過去。',3,true);break;
      case 'lockdown': {
        const at=V(-18,1,32.4);
        s.lockdown=true;
        // 封路聲只引來原有的外圍守軍，低畫質下尚未載入的巡邏兵也會接到消息。
        if(!s.silentExit)for(const r of G.patrols.records||[])if(r.def.perimeter&&!r.dead) {
          if(r.actor)r.actor.alert(at,1,true);
          else Object.assign(r.data,{state:'combat',aware:1,lastSeen:at.toArray(),lostTime:0,searchT:9});
        }
        if(!s.silentExit)blast(G,at,.66);
        G.hud.say('醫療站','橋下封死了！穿過地下車庫，西側出口還能用。',3,true);break;
      }
      case 'ambulance':s.ambulance=true;G.fx.flash?.(V(-17,-3.1,40.86),0xefffff,80,8,.36);
        G.hud.say('救護隊','回收到最後一輛車了。上高架時，我會打開警示燈。',3,true);break;
      case 'east':s.east=true;northMotor.drive(1);G.shake(.21);break;
      case 'west':s.west=true;lights(true);G.audio.mechBoot(V(19,-4,93));break;
      case 'garage': garage.drive(1);break;
      case 'railSupply':case 'railBoard':case 'railExit':train.act(event,G);break;
      case 'radio': station.drive(1);M.items.radio.h.install();break;
      case 'arcade': market.drive(0); break;
      case 'hoist':case 'rewire':case 'cashier':district.act(event,G);break;
      case 'factory': G.hud.note('工廠備援電力接通・可繞過崗亭','#7edbe4'); break;
      case 'releaseTow':case 'depotDoor':case 'dispatch':case 'hillWarning':
      case 'moegi':case 'hillPost':case 'hillNurse':case 'archiveLine':
      case 'wardLine':case 'nurseCall':case 'silentExit':
        if(hill)s.hillGuards=hill.snapshot();
        link.act(event,G);break;
      case 'depart':transfer(G,true);break;
      case 'clinic':s.clinic=true;s.hillGuards=hill?.snapshot();G.saveJourney();break;
      case 'return':transfer(G,false);break;
      case 'diversion':diversion.release(G,false);break;
      case 'stretcher':case 'beacon':case 'canopy':case 'storeGate':case 'relayOff':case 'span':
      case 'engineer':case 'barracks':case 'pawl':case 'vent':case 'feed':case 'coupler':
        rescueLine.act(event,G);break;
      case 'convoy':pursuit.start(G,false);break;
      case 'split':blast(G,V(-16.7,6,49),1.1);break;
      case 'gate':gate.drive(1);break;
      case 'lift':
        ride=true;G.player.frozen=true;G.player.vel.set(0,0,0);break;
      case 'reveal':G.audio.mechBoot(M.marks.mech);break;
    }
  }
  function update(dt,G,n,done) {
    if(chapter!==n)enter(n,done,G);
    const s=G.journeyState,p=G.player;
    lower.tick(p.pos,s,dt); workshop.tick(p.pos,s,dt);train.tick(G,dt);
    elapsed+=dt;
    for(const door of doors)door.tick(dt);
    for(const l of levers){
      if(l.id==='lift')l.mount.position.y=lift.deck.position.y+.93;
      l.mount.visible=l.mount.position.distanceToSquared(p.pos)<18*18;
      if(l.mount.visible)l.arm.rotation[l.wheel?'z':'x']=l.wheel?-5.45*l.k:.48+2.18*l.k;
    }
    if(n===1) {
      if(s.rescuedHousehold)garage.drive(1);
      if(!landing&&elapsed>.65&&!done.has('A')){landing=true;blast(G,workshopFire,.86);}
      if(landing&&!done.has('A')&&p.pos.distanceToSquared(workshopFire)<22*22&&Math.floor(elapsed*7)!==Math.floor((elapsed-dt)*7)) {
        G.fx.flash?.(workshopFire,0xff7428,58+26*Math.sin(elapsed*41),10,.28);
        G.fx.flare?.(workshopFire,new THREE.Color(3,.51,.04),.59,.28,.6);
        G.fx.spray?.(workshopFire,V(0,1,0),s.reliefVented?1:3);
        G.fx.puff?.(workshopFire,[.32,.26,.22],s.reliefVented?.12:.49);
      }
      if(done.has('B2')&&marketT<3) {
        if(!marketT)mech(G,'market');
        if(marketT<1.15&&marketT+dt>=1.15)blast(G,V(-79,5,-31),1.24);
        marketT+=dt;collapse(marketT);
      }
      if(landing)for(const [L,i]of blackout)L.i=i*(elapsed<1.44?.35+.32*Math.sin(elapsed*44):.5);
    } else if(n===2) {
      district.update(dt,G,done);link.update(dt,G,done);
      if(G.ground.occupied&&G.ground.vehicle.id==='zero-breach') {
        s.transport=true;
        if(p.pos.x>-12||s.transit)s.crossed=true;
        G.objText=s.crossed?(s.transit?'雙綠燈・停穩下車，直接進北門':'抵達路障・停穩後下車'):
          s.missedLoop?'越過檢查線後下車，前往崗亭':s.reader?'第二道感應門・保持時速 16 以下':'沿白線直行・時速 16 以下可免驗通行';
        G.hud.obj=null;
      }
      north.drive(+done.has('D2'));
    } else if(n===3) {
      link.update(dt,G,done);
      if(s.lockdown){s.blockTime=clamp((s.blockTime||0)+dt*1.8);lockdown(s.blockTime);}
      alarmLamp.visible=!!s.ambulance;
      rescue.visible=!done.has('H1');
      if(s.kitano&&!s.returned) {
        const [kx,ky,kz]=M.kitano.routes.walk[s.mountainRun?8:5];
        const z=kz-1.86;
        const a=solid.floorAt(kx-2,z,ky+1),b=solid.floorAt(kx+2,z,ky+1);
        rescue.position.set(kx,(a+b)/2,z);
        rescue.rotation.set(0,Math.PI/2,Math.atan2(b-a,4),'ZXY');
        hill?.update(dt);
      } else {rescue.position.set(-10.1,0,-5.1);rescue.rotation.set(0,0,0);}
    } else if(n===4) {
      rescueLine.update(dt,G,done);
      if(done.has('J3')){
        trucks+=dt;
        if(fall<1) {
          fall=Math.min(1,fall+dt*1.5);
          if(p.pos.z>47.6&&p.pos.x>-20.95&&p.pos.x<-12.22&&p.pos.y>5.7)p.pos.z=47.48;
          road.set(ease(fall));
        }
      }
      if(done.has('J1')&&!done.has('J2')) {
        const move=trucks>0?Math.min(45,4*trucks+1.25*trucks*trucks):0;
        for(const [i,m]of [rescue,convoy].entries()) {
          const x=-21-9*i+move;
          m.position.set(x,6,54);
          m.rotation.set(0,Math.PI/2,0);m.visible=x<8;
        }
      } else rescue.visible=convoy.visible=false;
      if(done.has('J1')&&!done.has('E')&&!p.dead&&!pursuit.active)pursuit.start(G,done.has('J4'));
      pursuit.update(G,dt,done);diversion.tick(G,dt);
    } else if(n===5) {
      lift.nearby(p.pos);
      rescueLine.update(dt,G,done);
      if(done.has('G3')&&!away) {
        away=true;if(s.engineer||s.coupler||done.has('G4'))M.items.panel2.h.install();
        for(const [L,i]of hangar)L.i=i;
        G.audio.mechBoot(M.marks.mech);
      }
      if(ride) {
        if(p.dead){ride=false;p.frozen=false;return;}
        raised=clamp(raised+dt/3.65); lift.set(raised);
        p.pos.y=lift.deck.position.y;
        const dx=M.marks.mech.x-p.pos.x,dz=M.marks.mech.z-p.pos.z;
        const yaw=Math.atan2(dx,dz)-p.yaw, blend=1-Math.exp(-2.8*dt);
        p.yaw+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*blend;
        p.pitch+=(Math.atan2(topY+2.2-p.pos.y-p.eyeH,Math.hypot(dx,dz))-p.pitch)*blend;
        if(raised===1) {
          p.frozen=ride=false;
          G.audio.door(lift.deck.position);G.shake(.12);
        }
      }
    }
    moveMech(G,dt);
  }
  return {
    update,act,operate,train,assist:household.update,reset:enter,get docked(){return raised===1;},
    hide(){household.hide();lower.hide();workshop.hide();silence(owner);setClinic(false);root.visible=false;chapter=0;for(const [L,i]of [...blackout,...hangar])L.i=i;},
  };
}
