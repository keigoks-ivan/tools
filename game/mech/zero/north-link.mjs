// 北區接駁庫、山路上的救護站和醫院分別建模。碰撞只在所屬章節啟用。
import { furnisher } from './furnish.js';
import * as THREE from 'three';
import { Soldier } from './human.js';
import { dressEvacuee } from './evacuee.mjs';
import { Builder } from './kit.js';
import { van } from './props.js';
import { signAtlas } from '../front-scenery.mjs';


const white=[.92,.92,.84],green=[.12,1.8,.87],amber=[1.7,.54,.05],red=[1.8,.062,.034];
const ochre=[.92,.36,.06],teal=[.08,.37,.38],ice=[.6,1.34,1.82];
function group(root,name){
  const g=new THREE.Group();g.name=name;root.add(g);return g;
}
function bake(b,g){for(const mesh of b.build(g))mesh.castShadow=false;}
function consoleAt(g,mats,x,y,z,yaw,name){
  const panel=group(g,name),b=new Builder(mats);
  panel.position.set(x,y,z);panel.rotation.y=yaw;
  b.deco('metal',-.29,.29,0,1.48,-.2,.15);
  b.deco('landmarkPaint',-.33,.33,.78,1.54,-.21,.16,{tint:teal});
  b.deco('void',-.23,.23,1.17,1.43,.16,.18);
  b.deco('lamp',-.19,-.075,1.21,1.39,.18,.19,{tint:ice});
  for(let i=0;i<4;i++)b.deco('lamp',-.04,.154-i*.018,1.22+i*.046,1.232+i*.046,.18,.19,{tint:ice});
  for(const k of [-1,1])b.deco('metal',k*.15-.027,k*.15+.027,.9,1.01,.16,.25);
  for(let i=0;i<7;i++)b.deco('void',-.22,.22,.23+i*.056,.258+i*.056,.15,.17);
  bake(b,panel);
  const handle=group(panel,'手柄'),a=new Builder(mats);
  handle.position.set(0,.956,.25);
  for(const k of [-1,1])a.deco('metal',k*.15-.023,k*.15+.023,-.024,.118,-.014,.095);
  a.deco('landmarkPaint',-.202,.202,.086,.156,.058,.138,{tint:ochre});
  bake(a,handle);
  const led=new THREE.Mesh(new THREE.BoxGeometry(.59,.065,.36),new THREE.MeshBasicMaterial());
  led.position.y=1.57;panel.add(led);
  return (on,k=0)=>{handle.rotation.x=.05+(on?1:k)*2.08;led.material.color.setHex(on?0x38ffc3:0xff9a2a);};
}
const access=s=>s.cashier||s.transit||s.rewire;
// 吊具在接駁車道上空運送最後一批物資，落在原有貨架頂，路線與碰撞不變。
function cargoTransfer(root,mats,b){
  const rail=group(root,'接駁庫行車'),lift=group(root,'救援箱吊索'),load=group(root,'接駁庫救援箱');
  const trolley=new Builder(mats),sling=new Builder(mats),crate=new Builder(mats);
  for(const z of [-45.2,-37.2]){
    b.deco('metal',66,83,6.84,7.34,z-.07,z+.07);
    b.deco('landmarkPaint',66,83,6.78,6.91,z-.17,z+.17,{tint:ochre});
  }
  for(const x of [-1.14,1.14]){
    trolley.deco('landmarkPaint',x-.12,x+.12,6.47,6.75,-45.59,-36.81,{tint:ochre});
    trolley.deco('landmarkPaint',x-.18,x+.18,6.42,6.5,-45.59,-36.81,{tint:teal});
  }
  bake(trolley,rail);
  const carriage=group(root,'救援箱捲揚機'),hoist=new Builder(mats);
  hoist.deco('landmarkPaint',-1.3,1.3,5.93,6.42,-.86,.86,{tint:teal});
  hoist.deco('hazard',-1.32,1.32,6.01,6.24,-.87,.87);
  for(const side of [-1,1]){
    const drum=new THREE.CylinderGeometry(.24,.24,1.5,12).rotateX(Math.PI/2);
    hoist.mesh('landmarkPaint',drum,1.03*side,5.91,0,0,{shade:1,tint:ochre});drum.dispose();
    hoist.deco('lamp',side*1.02-.085,side*1.02+.085,5.81,5.99,-.85,-.74,{tint:amber});
    for(const z of [-.53,.53])sling.deco('metal',side*1.03-.024,side*1.03+.024,-1,0,z-.024,z+.024);
  }
  crate.deco('landmarkPaint',-1.35,1.35,0,.15,-.75,.75,{tint:[.32,.21,.13]});
  for(const x of [-.8,0,.8])for(const z of [-.35,.35]){
    const paint=z>0?white:teal;
    crate.deco('landmarkPaint',x-.38,x+.38,.15,.88,z-.33,z+.33,{tint:paint});
    crate.deco('landmarkPaint',x-.39,x+.39,.75,.81,z-.34,z+.34,{tint:ochre});
    for(const a of [-.31,.31])crate.deco('landmarkPaint',x+a-.03,x+a+.03,.15,.9,z-.345,z+.345,{tint:[.13,.16,.17]});
    if(z>0){
      crate.deco('landmarkPaint',x-.06,x+.06,.26,.67,.681,.691,{tint:teal});
      crate.deco('landmarkPaint',x-.2,x+.2,.41,.53,.681,.691,{tint:teal});
    }
  }
  crate.deco('landmarkPaint',-1.36,1.36,.9,1.02,-.73,.73,{tint:ochre});
  bake(crate,load);bake(sling,lift);bake(hoist,carriage);
  let t=0;
  const ease=v=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,v)));
  return (s,dt,snap)=>{
    t=s.reliefCargo?(snap?6:Math.min(6,t+dt)):0;
    const x=68+8*ease(t/3),z=-43.4+4.4*ease(.5*t);
    rail.position.x=x;
    carriage.position.set(x,0,z);
    load.position.set(x,4.16-2.59*ease((t-3)/1.8),z);
    lift.position.set(x,5.92,z);
    lift.scale.y=4.9-load.position.y-3.06*ease((t-4.8)/1.2);
  };
}
function depot(root,mats,add){
  const b=new Builder(mats,{add}),bridge=group(root,'東側檢修連橋'),floor=new Builder(mats),gate=group(root,'接駁庫捲門'),shutter=new Builder(mats);
  // 南側通道由樓梯、固定平台和電動伸縮段連接。樓梯的踏面與 Solid 的斜面同高。
  function stairs(x,z,along){
    const p=(a,c,y0,y1,mat,tint)=>along?b.deco(mat,x+a,x+c,y0,y1,z-1.4,z+1.4,{tint}):b.deco(mat,x-1.4,x+1.4,y0,y1,z-c,z-a,{tint});
    add({mat:'metal',x0:along?x:x-1.4,x1:along?x+6:x+1.4,z0:along?z-1.4:z-6,z1:along?z+1.4:z,y0:0,y1:3.6,ramp:{axis:along?'x':'z',dir:along?1:-1}});
    for(let k=0;k<20;k++){
      p(k*.3,k*.3+.3,0,(k+1)*.18,'metal');
      p(k*.3,k*.3+.045,(k+1)*.18,(k+1)*.18+.008,'landmarkPaint',ochre);
    }
    for(const sign of [-1,1]){
      const rail=new THREE.BoxGeometry(7.02,.072,.072).rotateZ(.54);
      b.mesh('landmarkPaint',rail,along?x+3:x+sign*1.36,2.84,along?z+sign*1.36:z-3,along?0:Math.PI/2,{shade:1,tint:ochre});
      rail.dispose();
      for(let k=0;k<6;k++){
        const u=along?x+k*1.2:x+sign*1.36,v=along?z+sign*1.36:z-k*1.2;
        b.deco('metal',u-.042,u+.042,k*.72,k*.72+1.04,v-.042,v+.042);
      }
    }
  }
  stairs(67,-56,true);stairs(96,-48,false);
  for(const [a,c]of [[73,87],[93,97.4]]){
    b.block('metal',a,c,3.31,3.6,-57.4,-54.6);
    if(a>90)b.block('metal',94.6,97.4,3.31,3.6,-54.6,-54);
    for(const z of [-57.34,-54.66]){
      const end=a>90&&z>-56?94.6:c;
      b.deco('landmarkPaint',a,end,4.5,4.59,z-.04,z+.04,{tint:ochre});
      b.deco('metal',a,end,4.04,4.09,z-.03,z+.03);
      for(let x=a;x<end;x+=2)b.deco('metal',x-.04,x+.04,3.56,4.59,z-.047,z+.047);
    }
  }
  const span=add({mat:'metal',x0:87,x1:93,z0:-57.4,z1:-54.6,y0:3.32,y1:3.6});
  floor.deco('metal',0,6,3.32,3.6,-57.4,-54.6);
  for(const z of [-57.26,-54.74]){
    floor.deco('hazard',0,6,3.34,3.57,z-.16,z+.16);
    floor.deco('lamp',0,6,3.603,3.61,z-.069,z+.069,{tint:green});
  }
  bake(floor,bridge);
  for(const x of [73.4,79.5,86.5,93.6,97.1])for(const z of [-57.11,-54.9]){
    b.block('metal',x-.12,x+.12,0,3.31,z-.12,z+.12);
    b.deco('hazard',x-.15,x+.15,.28,1.5,z-.15,z+.15);
  }
  for(const z of [-59.5,-32.5]){
    b.block('corr',66,108,0,7.93,z-.12,z+.12);
    b.deco('landmarkPaint',66,108,1.2,1.64,z-.14,z+.14,{tint:teal});
  }
  b.block('corr',107.8,108,0,8,-59.5,-32.5);
  for(let x=66;x<108;x+=6.9){
    for(const z of [-59,-33]){
      b.block('metal',x-.18,x+.18,0,8,z-.2,z+.2);
      b.deco('landmarkPaint',x-.24,x+.24,.06,.86,z-.26,z+.26,{tint:ochre});
    }
    b.deco('metal',x-.11,x+.11,7.54,8,-59.5,-32.5);
    b.deco('landmarkPaint',x-.22,x+.22,7.46,7.54,-59.5,-32.5,{tint:teal});
    for(const z of [-54,-44,-37]){
      b.deco('metal',x-.24,x+.24,7.29,7.49,z-1.4,z+1.4);
      b.deco('lamp',x-.21,x+.21,7.225,7.3,z-1.25,z+1.25,{tint:z===-44?ice:amber});
    }
  }
  for(const z of [-59.3,-43.1,-34.24])b.deco('landmarkPaint',65.65,107.8,7.32,7.52,z-.12,z+.12,{tint:ochre});
  for(let x=66;x<106;x+=7)b.deco('corr',x,x+4.6,8,8.17,-59.5,-32.5);
  for(const [x,z]of [[69,-48],[76,-39],[81,-50],[87,-42],[100,-55]]){
    b.block('landmarkPaint',x-1.66,x+1.66,0,1.55,z-.92,z+.92,{tint:teal});
    for(const dx of [-1.65,-1.13,1.13,1.65])b.deco('metal',x+dx-.041,x+dx+.041,0,1.57,z-.95,z+.95);
    b.deco('landmarkPaint',x-1.53,x+1.53,1.11,1.27,z-.94,z+.94,{tint:ochre});
  }
  for(const z of [-45.5,-42.65])for(let x=65;x<96;x+=2)b.deco('landmarkPaint',x,x+1.39,.035,.05,z-.062,z+.062,{tint:white});
  for(const x of [85,102])b.block('corr',x-2.2,x+5.9,0,7,-41.29,-41.12);
  b.block('corr',90.9,93.2,0,7,-41.29,-41.12);
  b.block('corr',99.3,100,0,7,-41.29,-41.12);
  b.block('metal',93.2,99.3,3.9,7,-41.29,-41.12);
  b.block('corr',82.8,83,0,7,-41.29,-32.5);
  const panel=add({mat:'metal',x0:93.2,x1:99.3,y0:0,y1:3.9,z0:-41.35,z1:-41.06});
  for(let i=0;i<15;i++)shutter.deco('landmarkPaint',93.2,99.3,i*.26,i*.26+.241,-41.35,-41.08,{tint:i%3?teal:white});
  shutter.deco('hazard',93.2,99.3,0,.3,-41.4,-41);
  bake(shutter,gate);
  const transfer=cargoTransfer(root,mats,b);
  const vehicle=van();
  for(const [part,mat]of [['body','landmarkPaint'],['glass','glass'],['dark','void'],['metal','metal']])b.mesh(mat,vehicle[part],99.16,0,-36.9,0,{shade:1,tint:part==='body'?[1.32,1.32,1.27]:white});
  add({mat:'metal',x0:98,x1:100.34,z0:-39.9,z1:-33.9,y0:0,y1:2.6});
  b.deco('lamp',98.31,100.01,2.64,2.78,-36.1,-35.9,{tint:red});
  for(const x of [97.956,100.364]){
    const panel=(a,c,h,j,tint)=>b.deco('landmarkPaint',x-.008,x+.008,h,j,a,c,{tint});
    panel(-39.51,-35.86,1.03,1.17,[.78,.046,.026]);
    panel(-39.51,-35.86,.5,.55,[.07,.1,.12]);
    for(const z of [-39.22,-37.9])panel(z,z+1.17,1.49,2.11,[.028,.083,.105]);
    panel(-37.96,-37.926,.58,2.2,[.08,.12,.14]);
    panel(-36.48,-36.22,1.21,1.25,[.08,.12,.14]);
  }
  for(const x of [98.18,99.3]){
    b.deco('landmarkPaint',x,x+.82,.54,2.24,-39.92,-39.885,{tint:white});
    b.deco('landmarkPaint',x+.05,x+.77,1.39,2.09,-39.93,-39.92,{tint:[.025,.08,.12]});
    b.deco('landmarkPaint',x,x+.82,.98,1.14,-39.93,-39.91,{tint:[.78,.05,.03]});
  }
  for(const x of [98.12,100.2])b.deco('lamp',x-.078,x+.078,.69,1.33,-39.88,-39.78,{tint:red});
  for(const z of [-39.92,-33.86])b.deco('landmarkPaint',97.99,100.33,.01,.033,z-.035,z+.035,{tint:white});
  b.deco('void',98.01,100.31,.026,.031,-39.72,-34.05);
  signAtlas(root,[['北地区　救急車両基地',65.83,6.89,-44,-Math.PI/2,8.26],['制動解除　→',78,5.8,-56,-Math.PI/2,3.8],
    ['救急車専用　０３',96.26,5.1,-41.38,Math.PI,5.7],['配車室',91.2,2.05,-47.38,0,2],['手動開閉',103.1,2,-49,-Math.PI/2,2.2]]);
  bake(b,root);
  const tow=consoleAt(root,mats,85,3.6,-57.06,0,'拖車制動'),door=consoleAt(root,mats,103.1,0,-49,-Math.PI/2,'車庫電源'),warning=consoleAt(root,mats,91.2,0,-47.38,0,'北野預警');
  let k=0,y=0;
  return (s,dt,snap,action)=>{
    const ready=s.trainRescue||s.releaseTow,open=s.depotDoor||access(s);
    transfer(s,dt,snap);
    tow(ready,action.releaseTow);door(open,action.depotDoor);warning(s.hillWarning);
    k=ready?(snap?1:Math.min(1,k+dt*1.3)):0;
    bridge.position.x=87;bridge.visible=k>0;bridge.scale.x=k;span.x1=87+6*k;span.dead=k===0;
    y=open?(snap?3.87:Math.min(3.87,y+dt*4.25)):0;
    gate.position.y=panel.y0=y;panel.dead=y>3.71;
  };
}

function aidPost(root,mats,add,[x,y,z],name,supply){
  const b=new Builder(mats);
  // 立柱只佔道路一側，不擋原有街巷和庭院。
  for(const dx of [-.73,.73])for(const dz of [-1.56,1.56])b.deco('metal',x+dx-.032,x+dx+.032,y,y+2.53,z+dz-.03,z+dz+.03);
  for(const k of [-1,1]){
    const roof=new THREE.BoxGeometry(1.14,.09,3.42).rotateZ(-k*.31);
    b.mesh('canvas',roof,x+k*.52,y+2.73,z,0,{shade:1,tint:teal});roof.dispose();
  }
  b.deco('landmarkPaint',x+.81,x+.88,y,y+2.49,z-1.55,z+1.55,{tint:teal});
  b.deco('lamp',x-.73,x-.66,y+2.42,y+2.47,z-1.51,z+1.51,{tint:ice});
  b.deco('canvas',x-1,x-.91,y+2.11,y+2.5,z-1.69,z+1.69,{tint:teal});
  b.deco('landmarkPaint',x-1.03,x-1,y+2.13,y+2.47,z+1.35,z+1.46,{tint:white});
  b.deco('landmarkPaint',x-1.03,x-1,y+2.25,y+2.36,z+1.23,z+1.58,{tint:white});
  for(let i=0;i<2;i++){
    const k=z-1.1+i*2.2;
    b.deco('landmarkPaint',x-.5,x+.55,y,y+.63,k-.31,k+.31,{tint:white});
    b.deco('landmarkPaint',x-.51,x+.56,y+.42,y+.52,k-.32,k+.32,{tint:teal});
    for(const offset of [-.18,.18])b.deco('metal',x-.52,x-.5,y+.34,y+.6,k+offset-.02,k+offset+.02);
  }
  add({mat:'metal',x0:x-.49,x1:x+.88,z0:z-1.55,z1:z+1.55,y0:y,y1:y+2.5});
  bake(b,root);signAtlas(root,[[name,x-1.032,y+2.31,z,-Math.PI/2,2.38]]);
  const set=consoleAt(root,mats,x-.32,y,z,-Math.PI/2,name);
  if(!supply)return set;
  const stock=group(root,'接駁車隊醫療箱'),lid=group(stock,'醫療箱蓋');
  stock.position.set(x-.13,y+.63,z+1.1);lid.position.set(.293,.248,0);
  const p=new Builder(mats),q=new Builder(mats);
  p.deco('landmarkPaint',-.31,.31,0,.205,-.244,.244,{tint:ochre});
  p.deco('landmarkPaint',-.29,.29,.205,.211,-.225,.225,{tint:teal});
  for(const u of [-.18,0,.18])p.deco('landmarkPaint',u-.074,u+.074,.21,.254,-.19,.19,{tint:white});
  q.deco('landmarkPaint',-.607,.021,0,.065,-.255,.255,{tint:teal});
  for(const y of [-.007,.066]){
    q.deco('landmarkPaint',-.35,-.25,y,y+.006,-.16,.16,{tint:white});
    q.deco('landmarkPaint',-.46,-.14,y,y+.006,-.05,.05,{tint:white});
  }
  bake(p,stock);bake(q,lid);
  return(on,k,s,dt,snap)=>{
    set(on,k);stock.visible=!!s.reliefConvoy;
    const angle=s.traceAid?-1.68:0;
    lid.rotation.z+=(angle-lid.rotation.z)*(snap?1:Math.min(1,dt*7));
  };
}

// 簽收桌上的碎頁靠在告示板上，復原後三頁重新對齊，空白簽名格仍然露出。
function deliverySlip(root,mats,x,y,z){
  root.position.set(x+1.24,y,z);
  const b=new Builder(mats),sheets=[];
  b.deco('landmarkPaint',.227,.265,1.37,1.97,-.747,.747,{tint:[.38,.28,.2]});
  for(let i=0;i<3;i++){
    const page=group(root,'簽收單 '+(i+1)),p=new Builder(mats);
    page.position.set(.21,1.66,(i-1)*.43);
    p.deco('landmarkPaint',-.006,.006,-.235,.235,-.18,.18,{tint:[1.28,1.16,.91]});
    for(let j=0;j<6;j++)p.deco('landmarkPaint',-.012,-.007,.08-.04*j,.085-.04*j,-.15,.15-(i+j)%3*.035,{tint:teal});
    p.deco('landmarkPaint',-.014,-.007,.114,.149,-.15,.06,{tint:teal});
    p.deco('landmarkPaint',-.015,-.007,-.2,-.15,-.15,.15,{tint:i===2?[.99,.84,.62]:ochre});
    p.deco('landmarkPaint',-.03,-.007,.187,.213,-.014,.014,{tint:ochre});
    bake(p,page);sheets.push(page);
  }
  bake(b,root);
  return (s,dt,snap)=>{
    for(let i=0;i<sheets.length;i++){
      const page=sheets[i],target=s.traceSlip?0:i===1?-.18:.14-i*.02;
      page.rotation.x+= (target-page.rotation.x)*(snap?1:Math.min(1,dt*7));
    }
  };
}

function wardArchive(root,mats,b){
  const guide=group(root,'北棟轉送索引'),g=new Builder(mats);
  // 掛在第二層病歷櫃末端的索引、卡片和指向錄音機的地腳燈。
  for(const x of [-55.89,-52.69,-48.93]){
    b.deco('landmarkPaint',x-.295,x+.295,4.89,6.27,14,14.08,{tint:teal});
    for(let i=0;i<4;i++){
      const y=5.04+i*.28;
      b.deco('landmarkPaint',x-.22,x+.22,y,y+.24,14.08,14.115,{tint:white});
      b.deco('landmarkPaint',x-.225,x+.225,y,y+.062,14.111,14.14,{tint:ochre});
      for(let j=0;j<3;j++)b.deco('landmarkPaint',x-.184,x+.153-.042*j,y+.117+.036*j,y+.127+.036*j,14.115,14.123,{tint:teal});
    }
    g.deco('lamp',x-.265,x+.265,6.21,6.255,14.083,14.11,{tint:x< -55?amber:green});
  }
  for(let i=0;i<6;i++)g.deco('lamp',-55.8+i*1.51,-54.84+i*1.51,4.316,4.324,15.55,15.615,{tint:ice});
  for(let z=9.52;z<15;z+=1.54)g.deco('lamp',-46.26,-46.2,4.316,4.324,z,z+1.12,{tint:ice});
  bake(g,guide);
  const reels=[];
  b.deco('landmarkPaint',-44.63,-44.17,5.09,5.96,10.04,11.27,{tint:[.14,.19,.2]});
  b.deco('landmarkPaint',-44.662,-44.63,5.15,5.89,10.1,11.21,{tint:white});
  for(const z of [10.408,10.898]){
    const spool=group(root,'交班錄音盤'),t=new Builder(mats);
    spool.position.set(-44.7,5.623,z);
    for(const [r,c,x]of [[.221,[.069,.047,.035],0],[.072,teal,-.021]]){
      const geo=new THREE.CylinderGeometry(r,r,.067,18).rotateZ(Math.PI/2);
      b.mesh('landmarkPaint',geo,-44.686+x,5.623,z,0,{shade:1,tint:c});geo.dispose();
    }
    for(let i=0;i<3;i++){
      const geo=new THREE.BoxGeometry(.023,.029,.39).rotateX(i*Math.PI/3);
      t.mesh('landmarkPaint',geo,-.05,0,0,0,{shade:1,tint:white});geo.dispose();
    }
    bake(t,spool);reels.push(spool);
  }
  for(let i=0;i<8;i++)b.deco('landmarkPaint',-44.725,-44.66,5.212,5.306,10.18+i*.127,10.268+i*.127,{tint:i===0?ochre:teal});
  const route=group(root,'北棟交班專線'),r=new Builder(mats);
  r.deco('lamp',-44.686,-44.664,5.347,5.38,10.18,11.13,{tint:green});
  for(let z=17;z<21;z++)for(const x of [-47.85,-46.18])r.deco('lamp',x-.045,x+.045,4.316,4.324,z,z+.68,{tint:green});
  // 貼著 map.js 建出的每隔三級踏面，燈條不懸在樓梯旁。
  const count=Math.round(4.3/.19);
  for(let i=0;i<count;i+=3){
    const y=4.3*(i+1)/count,z=28.6-7.6*i/count;
    for(const x of [-47.82,-46.18])r.deco('lamp',x-.17,x+.17,y,y+.011,z-.093,z-.031,{tint:green});
  }
  r.deco('lamp',-51.4,-48.6,.94,1.03,23,23.03,{tint:green});
  bake(r,route);
  return(s,dt)=>{
    guide.visible=!!s.tracePatient&&!s.traceTape;
    route.visible=!!s.traceTape&&!s.nurseCall;
    if(guide.visible)for(const reel of reels)reel.rotation.x+=dt*2;
  };
}

// 轉送床採電動底盤，護理員沿同一路徑隨行。病床下方留出對應樓梯的淨空。
function stretcher(root,mats){
  const bed=group(root,'北棟電動轉送床'),b=new Builder(mats);
  const paint=(x,y,z,w,h,d,tint)=>b.deco('landmarkPaint',x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2,{tint});
  const dark=[.068,.11,.13];
  for(const side of [-1,1]){
    for(const x of [-.74,.74]){
      const tire=new THREE.CylinderGeometry(.11,.11,.065,10).rotateX(Math.PI/2);
      b.mesh('landmarkPaint',tire,x,.11,side*.33,0,{shade:1,tint:dark});tire.dispose();
      paint(x,.195,side*.34,.083,.21,.085,white);
    }
    paint(0,.265,side*.33,1.74,.067,.075,teal);
    for(const a of [-.34,.34]){
      const brace=new THREE.BoxGeometry(1.29,.055,.06).rotateZ(a);
      b.mesh('landmarkPaint',brace,0,.494,side*.315,0,{shade:1,tint:white});brace.dispose();
    }
    paint(0,1.058,side*.415,1.44,.036,.04,teal);
    for(const x of [-.69,0,.69])paint(x,.893,side*.415,.037,.34,.04,white);
  }
  paint(0,.357,0,1.06,.16,.54,dark);
  paint(0,.024,0,1.58,.014,.632,[.034,.046,.052]);
  paint(0,.75,0,2.06,.111,.877,teal);
  paint(0,.86,0,2,.14,.79,white);
  paint(-.86,.974,0,.27,.093,.49,white);
  const roll=(x,y,z,w,h,d,tint)=>{
    const geo=new THREE.SphereGeometry(1,12,7).scale(w,h,d);
    b.mesh('landmarkPaint',geo,x,y,z,0,{tint,shade:1});geo.dispose();
  };
  roll(-.79,1.1,0,.136,.14,.105,[.79,.49,.31]);
  roll(-.862,1.112,0,.098,.112,.113,dark);
  roll(-.716,1.203,0,.06,.037,.105,white);
  roll(.139,.942,0,.895,.235,.332,[.22,.52,.62]);
  for(const x of [-.28,.47]){
    roll(x,.94,0,.059,.23,.35,teal);
    paint(x,1.161,0,.081,.032,.12,dark);
    paint(x,1.179,0,.048,.011,.078,ochre);
  }
  paint(-.9,1.327,.39,.022,1.18,.022,white);
  paint(-.81,1.93,.39,.2,.021,.022,white);
  paint(-.746,1.764,.39,.124,.314,.05,[.72,1,.99]);
  b.deco('lamp',.98,1.04,.726,.805,-.316,.316,{tint:ice});
  bake(b,bed);return bed;
}
const evacEnd=-18.2;
const evacZ=x=>29.2-Math.max(0,Math.min(1,(x+44)/5))*1.16;

function ward(root,mats){
  const b=new Builder(mats),lamps=group(root,'北棟床頭燈'),a=new Builder(mats),F=furnisher(b,null);
  for(const x of [-57,-52,-47,-42,-39.8]){
    // 床頭設備帶：鋁殼、燈槽、氣體與電源插座
    F.rb(F.PAINT,x-.62,x+.62,1.44,1.74,33.4,33.51,.02,[.3,.32,.31]);
    F.rb(F.METAL,x-.62,x+.62,1.435,1.455,33.385,33.5,.004,[.45,.47,.48]);
    for(const [k,c] of [[-.52,[.05,.2,.07]],[-.44,[.32,.27,.05]],[.44,[.35,.36,.35]],[.52,[.35,.36,.35]]]){
      F.rb(F.PAINT,x+k-.03,x+k+.03,1.56,1.62,33.385,33.41,.008,c);F.rb(F.METAL,x+k-.014,x+k+.014,1.576,1.604,33.37,33.39,.005,[.4,.41,.42]);
    }
    a.deco('lamp',x-.37,x+.37,1.52,1.65,33.375,33.4,{tint:x===-39.8?amber:ice});
    // 點滴架：五爪底座、伸縮桿、掛鉤、軟袋與滴管
    const px=x+.725,pz=32.045;F.tube(px,.09,pz,px,1.2,pz,.014);F.tube(px,1.2,pz,px,2.22,pz,.009);F.tube(px-.17,2.22,pz,px+.17,2.22,pz,.007);
    for(let i=0;i<5;i++){const q=i*1.2566+x,ex=px+Math.sin(q)*.26,ez=pz+Math.cos(q)*.26;F.tube(px,.1,pz,ex,.055,ez,.011);F.tube(ex,.012,ez,ex,.055,ez,.02,[.03,.03,.032]);}
    F.rb(F.PAINT,px-.22,px-.09,1.86,2.17,pz-.022,pz+.022,.02,[.5,.53,.52]);F.rb(F.PAINT,px-.2,px-.11,1.93,2.05,pz-.0235,pz+.0235,.004,[.2,.27,.36]);
    F.tube(px-.155,2.17,pz,px-.155,2.22,pz,.003);F.tube(px-.155,1.86,pz,px-.15,1.72,pz,.008,[.5,.52,.52]);F.tube(px-.15,1.72,pz,px-.34,1.0,pz+.12,.0028,[.45,.47,.47]);
  }
  const slips=[];
  for(const [x,y,z] of [[-36.9,.78,11.1],[-50,1.05,22.76]]){
    b.deco('metal',x-.26,x+.26,y,y+.49,z-.18,z+.18);
    b.deco('lamp',x-.27,x+.27,y+.09,y+.39,z-.19,z+.19,{tint:[.2,.44,.58]});
    const office=x>-40;
    const slip=group(root,office?'住院索引':'呼叫紀錄'),d=new Builder(mats);
    slip.position.set(x,y+.49,z);slip.rotation.y=office?-Math.PI/2:0;
    d.deco('landmarkPaint',-.17,.17,0,.28,-.009,.009,{tint:white});
    for(let i=0;i<5;i++)d.deco('landmarkPaint',-.134,.118-i*.011,.038+i*.042,.052+i*.042,.009,.014,{tint:teal});
    bake(d,slip);slips.push(slip);
    b.deco('void',x-.18,x+.18,y+.49,y+.51,z-.16,z+.16);
    a.deco('lamp',x-.28,x+.28,y+.42,y+.48,z-.2,z+.2,{tint:green});
  }
  const archive=wardArchive(root,mats,b),bed=stretcher(root,mats);
  b.deco('canvas',-40.11,-39.53,.03,.24,31.53,32.18,{tint:[.13,.21,.34]});
  for(const x of [-40,-39.64])b.deco('landmarkPaint',x-.03,x+.03,.035,.25,31.52,32.19,{tint:ochre});
  signAtlas(root,[['転送記録',-55.89,6.37,14.11,0,1.67],['当直記録',-44.638,5.925,10.735,-Math.PI/2,1],['北病棟　６２',-39.8,1.88,33.4,Math.PI,1.46],['北病棟　ナースステーション',-50,1.92,22.92,0,3.24],['非常警報',-56,2,30.03,Math.PI,1.63]]);
  bake(a,lamps);bake(b,root);
  const alarm=consoleAt(root,mats,-56,0,30.06,Math.PI,'後院警報');
  return (s,dt,snap,action)=>{
    archive(s,dt);
    bed.visible=!!s.traceRescued;
    if(bed.visible){
      const x=s.evacBedX=Math.min(evacEnd,(s.evacBedX??-55)+dt*2.18);
      bed.position.set(x,0,evacZ(x));
      bed.rotation.y=Math.atan2(evacZ(x-1)-evacZ(x+1),2);
    }
    alarm(s.silentExit);lamps.visible=!!s.nurseCall;
    slips[0].scale.y=s.wardLine||s.archiveLine?1:action.wardLine||0;
    slips[1].scale.y=s.nurseCall?1:action.nurseCall||0;
    for(const slip of slips)slip.visible=slip.scale.y>0;
  };
}

export function createNorthLink(parent,solid,mats,M){
  const sections=[],action={};
  // 初次接近才產生網格。每個區域的碰撞只登記一次，離章全部停用。
  function zone(name,n,x,z,range,build){
    const g=group(parent,name),boxes=[];g.visible=false;
    const add=b=>{const hit=solid.add(b);boxes.push(hit);return hit;};
    let show;
    function visible(on){
      if(g.visible===on)return;
      g.visible=on;for(const hit of boxes)hit.dead=!on;
    }
    sections.push({hide:()=>visible(false),tick(ch,p,s,dt,snap){
      const near=n===ch&&Math.abs(p.x-x)<range&&Math.abs(p.z-z)<range;
      if(!near){visible(false);return;}
      show??=build(g,add);
      const first=!g.visible;visible(true);show(s,dt,snap||first,action);
    }});
  }
  solid.shelters=(solid.shelters||[]).concat([66,73,80,87,94,101].map(x=>({x0:x,x1:x+4.6,z0:-59.5,z1:-32.5,y:8.17})));   // 車庫屋頂板之間留著採光縫，雨只從縫裡落下
  zone('東側救急車庫',2,86,-46,70,(g,add)=>depot(g,mats,add));
  let gardens=false;
  function gardensInit(){
    const routes=M.kitano.routes;
    for(const [key,id,name]of [['moegi','moegi','救護連絡所'],['villa_8','hillNurse','車両待機所'],['villa_9','archiveLine','医療通信所']]){
      const [x,y,z]=routes[key].at(-1);
      zone(name,3,x,z,52,(g,add)=>{
        const set=aidPost(g,mats,add,[x+1.21,y,z],name,id==='moegi');
        return (s,dt,snap,action)=>set(s[id]||id==='hillNurse'&&s.hillWarning,action[id],s,dt,snap);
      });
    }
    const [x,y,z]=routes.kazamidori.at(-1);
    zone('風見雞館簽收頁',3,x,z,26,g=>deliverySlip(g,mats,x,y,z));
    gardens=true;
  }
  zone('北棟病房訊號',3,-48,18,41,g=>ward(g,mats));
  // 一名救護員沿洋館小徑返回街口。行程按實際距離運行，不用等 NPC 走到終點。
  let chapter,responder;
  function accompany(G,dt){
    const s=G.journeyState;
    const escort=s.traceRescued&&s.evacBedX!=null;
    if(chapter!==3||!G.kit||(!escort&&(!s.mountainRun||s.hillWarning||s.returned))){
      if(responder)responder.root.visible=false;
      return;
    }
    const [x,,z]=M.kitano.routes.villa_8.at(-1);
    const end=M.kitano.routes.walk[8];
    const d=!escort&&s.hillNurse?Math.min(91,(s.medicDistance||0)+dt*3.4):0;
    if(s.hillNurse&&!escort)s.medicDistance=d;
    const line=26.9,px=escort?s.evacBedX-1.53:x-.45+Math.max(0,d-(z-line)),pz=escort?evacZ(px):Math.max(line,z-d);
    const close=Math.hypot(G.player.pos.x-px,G.player.pos.z-pz)<38;
    if(!close||!escort&&px>end[0]){if(responder)responder.root.visible=false;return;}
    if(!responder){
      responder=new Soldier(G.kit,'pilot',{world:solid,scale:.95,weapon:null});
      dressEvacuee(responder,0,true);parent.add(responder.root);responder.root.name='山上接應員';
    }
    const e=responder;
    e.root.visible=true;
    if(escort){
      const speed=s.evacBedX<evacEnd?2.18:0;
      e.pos.set(px,0,pz);e.vel.set(speed,0,speed*(evacZ(px+.5)-evacZ(px-.5)));
      e.yaw=e.aimYaw=speed?Math.atan2(speed,e.vel.z):Math.PI/2;
      e.rest=speed?0:.3;e.update(dt);return;
    }
    e.pos.set(px,M.kitano.heightAt(px,pz-.91),pz-.91);
    e.vel.set(d>0&&pz===line?3.4:0,0,d>0&&pz>line?-3.4:0);
    e.aimYaw=d===0?Math.atan2(G.player.pos.x-px,G.player.pos.z-pz):pz===line?Math.PI/2:Math.PI;
    e.yaw=e.aimYaw;e.rest=d===0?.35:0;e.update(dt);
  }
  function operate(id,k){if(id)action[id]=k;}
  function update(dt,G,done,snap=false){for(const zone of sections)zone.tick(chapter,G.player.pos,G.journeyState,dt,snap);accompany(G,dt);}
  function reset(n,G,done){chapter=n;if(n===3&&!gardens)gardensInit();update(0,G,done,true);}
  function hide(){
    for(const zone of sections)zone.hide();
    for(const key of Object.keys(action))delete action[key];
    if(responder){
      responder.root.removeFromParent();responder.mixer.stopAllAction();responder.mixer.uncacheRoot(responder.model);
      for(const rig of new Set(responder.meshes.map(m=>m.skeleton)))rig?.dispose();
      responder=null;
    }
  }
  function act(id,G){
    const s=G.journeyState;
    s[id]=true;
    if(id==='moegi'&&s.reliefConvoy&&!s.traceAid){
      s.traceAid=true;
      G.player.hp=Math.min(100,G.player.hp+35);G.vm.refill();
      G.hud.note('接駁車隊送達醫療箱・生命恢復 35，彈匣補滿','#87f8cb');
    }else if(id==='dispatch'){
      const p=G.player;
      p.pos.set(-10,0,-31);p.yaw=p.pitch=0;p.vel.set(0,0,0);p.grounded=true;
      G.playerEye.copy(p.eye);G.contacts.reset();
      G.hud.title('北區・接駁口','救護車已抵達　／　準備上山',2.6);
    }else if(id==='releaseTow'){
      G.hud.note('制動已解除・檢修橋伸出','#77ecd9');G.shake(.12);
    }else if(id==='depotDoor')G.hud.note('三號車庫開啟・救護車待命','#77ecd9');
    else if(id==='hillWarning')G.hud.say('接應員','收到，馬上撤離洋館。山頂接駁站會合！',3.4,true);
    else if(id==='archiveLine')G.hud.note('病歷副本傳送完成・可繞過東側病歷庫','#77ecd9');
    else if(id==='silentExit')G.hud.note('警報已切斷・外圍巡邏隊不會集結','#77ecd9');
    if(['hillWarning','archiveLine','silentExit','hillNurse','moegi'].includes(id))G.audio.radio('in');
    if(['hillPost','hillNurse','moegi'].includes(id))G.saveJourney();
  }
  return {reset,hide,act,update,operate};
}
