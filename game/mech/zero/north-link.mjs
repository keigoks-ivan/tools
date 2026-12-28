// 第二章東側的救護車庫。
import { furnisher } from './furnish.js';
import * as THREE from 'three';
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

// 第二章街道盡頭的救護車庫：只是景，走近才蓋
export function createNorthLink(parent,solid,mats){
  const boxes=[];let g=null,tick=null;
  solid.shelters=(solid.shelters||[]).concat([66,73,80,87,94,101].map(x=>({x0:x,x1:x+4.6,z0:-59.5,z1:-32.5,y:8.17})));   // 車庫屋頂板之間留著採光縫，雨只從縫裡落下
  const add=b=>{const c=solid.add({...b,dead:true});c.off=!!b.dead;boxes.push(c);return c;};
  function update(G){
    const p=G.player.pos,on=Math.hypot(p.x-86,p.z+46)<70;
    if(on&&!g){g=group(parent,'東側救急車庫');tick=depot(g,mats,add);}
    if(!g||g.visible===on&&boxes[0]?.dead===!on)return;
    g.visible=on;for(const c of boxes)c.dead=!on||c.off;
    if(on)tick(G.journeyState,0,true,{});
  }
  function hide(){if(g)g.visible=false;for(const c of boxes)c.dead=true;}
  return {reset:update,update,hide};
}
