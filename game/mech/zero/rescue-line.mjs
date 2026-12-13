// 兩章的路線機關在該章第一次進入時組裝。三維按鈕的方向、面板和燈號一起變化。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { Soldier } from './human.js';
import { dressEvacuee } from './evacuee.mjs';
import { signAtlas } from '../front-scenery.mjs';
const cold=[.22,.75,1],gold=[1,.54,.048],ink=[.13,.2,.23],amberLight=[1.86,.82,.09];
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const smooth=t=>t*t*(3-2*t);
const next=(k,dt)=>Math.min(1,k+dt*1.34);
const controls={
  stretcher:[-34.33,6,46.6,1,'救護通路'],
  beacon:[-29.2,6,49.33,2,'誘導灯'],
  storeGate:[-1.72,0,21.65,1,'搬入口'],
  relayOff:[60.39,4.6,-4.85,-1,'中継局'],
  span:[60.39,4.6,12.9,-1,'連絡橋'],
  engineer:[24.62,0,32.16,0,'応急救護所'],
  barracks:[24.1,0,40,1,'中央制御室'],
  pawl:[59.33,0,70.5,-1,'巻上機'],
  vent:[62.44,-6,88,-1,'冷却水'],
  feed:[13.57,-6,72,1,'動力盤'],
};
function makeGroup(root,name){
  const g=new THREE.Group();g.name=name;root.add(g);return g;
}
function bake(g,b){for(const m of b.build(g))m.castShadow=false;}
// 沿用實際出發的兩輛救護車，燈條和接地陰影也隨車移動。
function escortCars(mats,vehicles,anim,box,labels,root,attachments){
  const ambulance=[1.65,.06,.026],ready=[.14,1.73,.75],medic=[.016,.36,.25];
  for(const [i,v] of vehicles.entries()){
    const marks=makeGroup(v,'接應車側窗'),lights=makeGroup(v,'接應車轉向燈');
    const p=new Builder(mats),q=new Builder(mats);
    for(const side of [-1,1]){
      const x=side*1.205;
      for(const z of [-2.49,-1.14]){
        p.deco('painted',x-.02,x+.02,1.41,2.08,z,z+1.19,{tint:[.032,.076,.116]});
        p.deco('painted',x-.018,x+.018,2.08,2.14,z,z+1.19,{tint:ink});
      }
      p.deco('painted',x-.022,x+.022,1.49,2.05,.53,.68,{tint:medic});
      p.deco('painted',x-.022,x+.022,1.7,1.85,.33,.88,{tint:medic});
      p.deco('painted',x-.018,x+.018,1.02,1.2,-2.67,1.12,{tint:ambulance});
      p.deco('painted',x-.018,x+.018,.86,.96,-2.67,1.12,{tint:[.98,.91,.55]});
      for(let j=0;j<5;j++){
        const z=-2.6+.78*j;
        q.deco('lamp',x-.025,x+.025,1.04,1.15,z,z+.3,{tint:i?cold:amberLight});
      }
      q.deco('lamp',x*.86-.12,x*.86+.12,.92,1.53,-3.033,-2.99,{tint:ambulance});
      q.deco('lamp',x*.65-.1,x*.65+.1,2.64,2.81,.89,1.1,{tint:i?cold:ambulance});
    }
    p.deco('painted',-1.16,1.16,.016,.027,-2.68,2.61,{tint:[.031,.036,.041]});
    bake(marks,p);bake(lights,q);attachments.push(marks,lights);
    let t=0;
    anim.push((s,dt,reset)=>{
      t=reset?0:t+dt;
      marks.visible=true;lights.visible=!!s.traceLanes&&((t+i*.21)%1.1<.41);
    });
  }
  const lanes=makeGroup(root,'救護通道導向燈'),r=new Builder(mats);
  for(let x=-34;x<4;x+=2.7){
    for(const side of [-1,1]){
      const bar=new THREE.BoxGeometry(.66,.012,.102).rotateY(side*.57);
      r.mesh('lamp',bar,x,6.035,52.13+side*.17,0,{shade:1,tint:ready});bar.dispose();
    }
  }
  bake(lanes,r);
  // 分流閘旁的四個乘員標誌按實際接回人數點亮，指示燈共用一個繪製批次。
  const seats=makeGroup(root,'救護員乘車記錄'),status=new Builder(mats);
  for(const x of [-22.21,-20.14])box('metal',x-.042,x+.042,6.91,8.1,40.13,40.21);
  box('painted',-22.36,-19.99,7.19,8.06,40.03,40.32,ink);
  labels.push(['救急隊員　乗車確認',-21.18,7.91,40.33,0,2.26]);
  for(let i=0;i<4;i++){
    const x=-21.99+i*.54;
    box('void',x-.225,x+.225,7.26,7.72,40.32,40.34);
    const head=new THREE.CylinderGeometry(.076,.076,.028,10).rotateX(Math.PI/2);
    status.mesh('lamp',head,x,7.587,40.36,0,{tint:ready,shade:1});head.dispose();
    status.deco('lamp',x-.122,x+.122,7.3,7.472,40.34,40.37,{tint:ready});
  }
  bake(seats,status);
  const geometry=seats.children[0].geometry,perSeat=geometry.attributes.position.count/4;
  anim.push((s,dt,reset,done)=>{
    lanes.visible=!!s.traceLanes&&!done.has('J4');
    seats.visible=!!s.traceRiders;
    geometry.setDrawRange(0,perSeat*Math.min(4,s.traceRiders||0));
  });
}

function movingHoist(root,mats,box,anim){
  const harness=makeGroup(root,'卸貨棚救援吊籃'),cables=makeGroup(root,'吊籃鋼纜'),rig=makeGroup(root,'吊車捲揚頭');
  const bed=new Builder(mats),c=new Builder(mats),p=new Builder(mats);
  for(const z of [23.09,24.15]){
    box('metal',-1.86,5.92,2.93,3.24,z-.046,z+.046);
    box('painted',-1.86,5.92,2.89,2.97,z-.105,z+.105,gold);
  }
  for(const side of [-1,1]){
    const z=side*.53;
    p.deco('painted',-.83,.83,2.647,2.89,z-.097,z+.097,{tint:ink});
    p.deco('hazard',-.77,.77,2.68,2.81,z-.107,z+.107);
    const axle=new THREE.CylinderGeometry(.14,.14,1.22,10).rotateX(Math.PI/2);
    p.mesh('painted',axle,side*.57,2.714,0,0,{tint:gold,shade:1});axle.dispose();
    for(const x of [-.57,.57]){
      c.deco('metal',x-.013,x+.013,0,1,z-.013,z+.013);
      bed.deco('painted',x-.036,x+.036,0,1.02,z-.036,z+.036,{tint:gold});
    }
    for(const y of [.41,.86,.99])bed.deco('painted',-.64,.64,y,y+.043,z-.029,z+.029,{tint:y===.99?gold:ink});
    for(const y of [.86,.99])bed.deco('painted',side*.57-.032,side*.57+.032,y,y+.043,-.53,.53,{tint:gold});
    for(let j=0;j<9;j++){
      const x=-.53+.129*j;
      bed.deco('painted',x,x+.012,.18,.85,z-.014,z+.014,{tint:ink});
    }
    bed.deco('painted',-.66,.66,.04,.2,z-.093,z+.093,{tint:gold});
    bed.deco('lamp',-.27,.27,.098,.16,z-.104,z+.104,{tint:cold});
  }
  bed.deco('painted',-.65,.65,.02,.13,-.62,.62,{tint:ink});
  bake(harness,bed);bake(cables,c);bake(rig,p);
  let t=0;
  anim.push((s,dt,reset)=>{
    t=s.traceLift?(reset?1:Math.min(1,t+dt*.34)):0;
    const x=3.0-3.57*smooth(Math.min(1,t*1.85)),y=1.544-1.54*smooth(Math.max(0,2*t-1));
    rig.position.set(x,0,23.62);harness.position.set(x,y,23.62);
    cables.position.set(x,y+1,23.62);cables.scale.y=1.712-y;
  });
}

// 配重隨橋板向相反方向移動。兩側鋼纜端點取自橋板轉角，不另跑物理模擬。
function balanceBridge(root,mats,box,leaf){
  const weights=makeGroup(root,'跨線橋配重'),leads=makeGroup(root,'跨線橋牽引索'),returns=makeGroup(root,'跨線橋回索');
  const w=new Builder(mats),a=new Builder(mats),b=new Builder(mats);
  const run=2.44;
  for(const side of [-1,1]){
    const z=side*1.81;
    box('painted',57.31,57.47,.1,7.91,16.1+z-.107,16.1+z+.107,ink);
    for(let i=0;i<4;i++){
      box('painted',57.29,57.49,4.82+i*.48,4.93+i*.48,16.1+z-.117,16.1+z+.117,gold);
    }
    box('painted',57.24,58.16,7.86,8.01,16.1+z-.12,16.1+z+.12,gold);
    box('lamp',57.8,57.99,8,8.12,16.1+z-.109,16.1+z+.11,amberLight);
    for(let i=0;i<4;i++){
      w.deco('painted',-.331,.331,i*.19,i*.19+.178,z-.2,z+.2,{tint:i%2?gold:ink});
    }
    a.deco('metal',0,1,-.038,.038,z-.033,z+.033);
    b.deco('metal',-.027,.027,0,1,z-.03,z+.03);
    leaf.deco('painted',-run-.12,-run+.12,-.06,.097,z,side*1.43,{tint:gold});
    for(let i=0;i<6;i++){
      const brace=new THREE.BoxGeometry(1.16,.068,.076).rotateZ((i%2?1:-1)*.52);
      leaf.mesh('painted',brace,-6.97+i*1.24,-.48,side*1.29,0,{tint:ink,shade:1});
      brace.dispose();
    }
    leaf.deco('painted',-7.58,0,-.79,-.71,side*1.29-.063,side*1.29+.063,{tint:ink});
    for(let i=0;i<10;i++)leaf.deco('lamp',-7.52+i*.76,-7.18+i*.76,.121,.136,side*1.43-.054,side*1.43+.054,{tint:cold});
  }
  bake(weights,w);bake(leads,a);bake(returns,b);
  leads.position.set(57.8,7.87,16.1);
  return angle=>{
    const dx=-run*Math.cos(angle),dy=-3.27-run*Math.sin(angle);
    leads.rotation.z=Math.atan2(dy,dx);leads.scale.x=Math.hypot(dx,dy);
    weights.position.set(57.91,.84+leads.scale.x,16.1);
    returns.position.set(57.91,weights.position.y+.75,16.1);
    returns.scale.y=7.87-returns.position.y;
  };
}

function prepare(parent,mats,solid,chapter,vehicles) {
  const root=makeGroup(parent,chapter===4?'救援通路・岸壁':'第七機庫・整備班');
  const boxes=[],anim=[],labels=[],attachments=[],b=new Builder(mats);
  const collider=(x0,x1,y0,y1,z0,z1,extra)=>{
    const box=solid.add({x0,x1,y0,y1,z0,z1,mat:'metal',...extra});boxes.push(box);return box;
  };
  const box=(mat,x0,x1,y0,y1,z0,z1,tint)=>b.deco(mat,x0,x1,y0,y1,z0,z1,{ground:Math.min(0,y0),tint});
  function station(name){
    const [x,y,z,d,label]=controls[name],angle=d*Math.PI/2;
    const sx=Math.round(Math.sin(angle)),sz=Math.round(Math.cos(angle));
    const face=(mat,w,y0,y1,back,front,tint)=>{
      const cx=x+sx*(back+front)/2,cz=z+sz*(back+front)/2;
      const a=sx?(front-back)/2:w/2,h=sz?(front-back)/2:w/2;
      box(mat,cx-a,cx+a,y+y0,y+y1,cz-h,cz+h,tint);
    };
    const dx=sx ? .17 : .48,dz=sx ? .48 : .17;
    collider(x-dx,x+dx,y,y+1.69,z-dz,z+dz);
    face('painted',.92,.04,1.65,-.16,.16,ink);
    face('metal',1,.01,.19,-.2,.2);face('hazard',.94,.34,.58,.16,.18);
    face('painted',.76,.65,1.47,.16,.19,[.58,.61,.56]);face('void',.6,.7,1.19,.18,.22);
    face('metal',1.04,1.6,1.69,-.21,.29);
    labels.push([label,x+sx*.195,y+1.514,z+sz*.195,angle,1.05]);
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.55,.082,.05),new THREE.MeshBasicMaterial());
    lamp.position.set(x+sx*.24,y+1.33,z+sz*.24);lamp.rotation.y=angle;root.add(lamp);
    const lever=makeGroup(root,name);
    lever.position.set(x+sx*.24,y+.93,z+sz*.24);lever.rotation.order='YXZ';lever.rotation.y=angle;
    const l=new Builder(mats);
    if(name==='vent'||name==='storeGate'){
      const wheel=new THREE.TorusGeometry(.23,.035,6,16);
      l.mesh('red',wheel,0,0,.1,0,{shade:1});wheel.dispose();
      for(let i=0;i<3;i++){
        const spoke=new THREE.BoxGeometry(.41,.036,.033).rotateZ(i*Math.PI/3);
        l.mesh('metal',spoke,0,0,.1,0,{shade:1});spoke.dispose();
      }
      l.deco('paint2',-.034,.034,.15,.23,.1,.24);
    }else{
      l.deco('metal',-.025,.025,0,.2,0,.081);
      l.deco('painted',-.196,.196,.136,.21,.065,.14,{tint:gold});
    }
    bake(lever,l);
    let k=0;
    anim.push((s,dt,reset)=>{
      k=s[name]?(reset?1:next(k,dt)):0;
      lamp.material.color.setHex(k>.5?0x51ffc7:0xff8636);
      if(name==='vent'||name==='storeGate')lever.rotation.z=k*4.73;else lever.rotation.x=2.19*k;
    });
  }
  function shutter(id,x,y,z,w,along,opened){
    const moving=makeGroup(root,id),panel=new Builder(mats);
    moving.position.set(x,y,z);moving.rotation.y=along?Math.PI/2:0;
    const a=along ? .08 : w/2,c=along ? w/2 : .08;
    const wall=collider(x-a,x+a,y,y+2.24,z-c,z+c);
    panel.deco('corr',-w/2,w/2,.04,2.2,-.063,.063);
    for(const h of [.12,.98,1.87])panel.deco('hazard',-w/2,w/2,h,h+.11,-.076,.076);
    bake(moving,panel);
    for(const side of [-1,1]){
      const px=x+(along?0:side*w/2),pz=z+(along?side*w/2:0);
      box('metal',px-.056,px+.056,y,y+2.6,pz-.056,pz+.056);
    }
    box('painted',x-a-.16,x+a+.16,y+2.24,y+2.57,z-c-.16,z+c+.16,ink);
    let k=0;
    anim.push((s,dt,reset,done)=>{
      k=opened(s,done)?(reset?1:next(k,dt)):0;
      moving.scale.y=1-.98*smooth(k);wall.y0=moving.position.y=y+2.18*smooth(k);
      moving.visible=k<1;wall.dead=k>=1;
    });
  }
  if(chapter===4){
    for(const id of ['stretcher','beacon','storeGate','relayOff','span'])station(id);
    escortCars(mats,vehicles,anim,box,labels,root,attachments);
    movingHoist(root,mats,box,anim);
    shutter('搬入口',5.92,0,16.5,2.22,true,(s,done)=>s.storeGate||done.has('J2'));
    shutter('救護通路',-33.21,6,47.4,2.0,false,(s,done)=>s.stretcher||done.has('J1'));
    // 車燈沿橋側依序亮起，與獵犬轉向時的視線一致。
    const beacons=[];
    for(const x of [-30.5,-26,-22,-12,-6,0]){
      box('painted',x-.14,x+.14,7,7.13,49.61,49.96,ink);
      const beacon=new THREE.Mesh(new THREE.CylinderGeometry(.093,.137,.23,8),new THREE.MeshBasicMaterial());
      beacon.position.set(x,7.24,49.78);root.add(beacon);beacons.push(beacon);
    }
    let sequence=0;
    anim.push((s,dt,reset,done)=>{
      sequence=reset?0:sequence+dt;
      const on=s.beacon&&!done.has('J4'),lit=Math.floor(sequence*6)%6;
      for(let i=0;i<beacons.length;i++)beacons[i].material.color.setHex(on?(lit===i?0xe8ffff:0x24cbf4):0x5b2321);
    });
    box('corr',-1.89,5.94,3.25,3.42,19.8,25.64);
    collider(-1.89,5.94,3.25,3.42,19.8,25.64);
    for(const x of [-1.85,5.89])box('hazard',x-.09,x+.09,1.34,1.86,25.21,25.41);
    for(const z of [19.97,22.4,25.31]){
      box('painted',-1.86,5.92,3.04,3.26,z-.09,z+.09,ink);
      box('lamp',1.18,3.3,2.99,3.04,z-.07,z+.07,cold);
      for(const x of [-1.81,5.83])box('metal',x-.09,x+.09,0,3.1,z-.085,z+.085);
    }
    // 東棧橋越過圍欄，升橋區採與梯級相同的高度函數。兩頭留實體護欄。
    const deck=(x0,x1,z0,z1)=>{
      box('metal',x0,x1,4.38,4.6,z0,z1);collider(x0,x1,4.38,4.6,z0,z1);
    };
    const rail=(x,z,along,length)=>{
      const dx=along?length:0,dz=along?0:length;
      collider(x-.047,x+dx+.047,4.6,5.72,z-.047,z+dz+.047,{noRay:true});
      for(const h of [4.67,5.23,5.69])box('painted',x-.035,x+dx+.035,h,h+.065,z-.035,z+dz+.035,h>5?gold:ink);
      for(let t=0;t<=length;t+=2.5){
        const u=x+(along?t:0),v=z+(along?0:t);
        box('metal',u-.05,u+.05,4.6,5.73,v-.05,v+.05);
      }
    };
    const stairs=(x,z,length,axis)=>{
      const ax=axis==='x';
      collider(x,ax?x+length:x+2.46,0,4.6,z,ax?z+2.46:z+length,{ramp:{axis,dir:1}});
      for(let i=0;i<24;i++){
        const a=i*length/24,c=(i+1)*length/24,y=4.6*(i+1)/24;
        box('metal',x+(ax?a:0),x+(ax?c:2.46),y-.093,y,z+(ax?0:a),z+(ax?2.46:c));
        for(const t of [0,2.42]){
          const x0=x+(ax?a:t),z0=z+(ax?t:a),x1=x+(ax?c:t+.04),z1=z+(ax?t+.04:c);
          box('painted',x0,x1,y-.32,y+.06,z0,z1,gold);
          if(i%4===0)box('metal',x0,x0+.055,y-.24,y+1.14,z0,z0+.055);
        }
      }
      for(const t of [0,2.42]){
        const beam=new THREE.BoxGeometry(.063,Math.hypot(4.6,length),.063);
        if(ax)beam.rotateZ(-Math.atan2(length,4.6));else beam.rotateX(Math.atan2(length,4.6));
        b.mesh('painted',beam,x+(ax?length/2:t),3.49,z+(ax?t:length/2),0,{shade:1,tint:gold});beam.dispose();
      }
    };
    stairs(49.6,-10.35,8.2,'x');deck(57.8,60.6,-10.35,17.6);
    stairs(42.02,7.96,6.64,'z');deck(42.02,50.2,14.6,17.6);
    rail(60.57,-10.32,false,27.9);rail(57.86,-7.9,false,22.51);rail(57.8,-10.32,true,2.74);
    rail(57.8,17.56,true,2.74);rail(42.06,17.56,true,8.12);rail(42.06,14.66,false,2.9);rail(44.5,14.66,true,5.68);
    for(const [x,z]of [[42.21,17.36],[49.77,14.85],[49.77,17.36],[58.08,-9.97],[60.17,-9.97],[58.08,3.38],[60.17,3.38],[58.08,17.37],[60.17,17.37]]){
      box('painted',x-.154,x+.154,.03,4.39,z-.154,z+.154,ink);
      box('hazard',x-.18,x+.18,.57,1.58,z-.18,z+.18);
      box('lamp',x-.18,x+.18,4.01,4.11,z-.18,z+.18,cold);
    }
    for(const z of [-7.29,5.64,16.62]){
      for(const x of [57.84,60.55])box('metal',x-.091,x+.091,4.58,7.4,z-.091,z+.091);
      box('painted',57.61,60.8,7.32,7.55,z-.12,z+.12,gold);
      box('lamp',58.47,59.95,7.25,7.32,z-.071,z+.071,cold);
    }
    box('corr',57.59,60.85,7.56,7.71,5.6,16.95);
    collider(57.59,60.85,7.56,7.71,5.6,16.95);
    labels.push(['第７格納庫　→',59.22,7.32,16.47,Math.PI,2.66],['岸壁連絡橋',49.74,4.16,16.2,-Math.PI/2,2.6]);
    const bridge=makeGroup(root,'岸壁連絡橋'),leaf=new Builder(mats);
    bridge.position.set(57.8,4.6,16.1);
    leaf.deco('metal',-7.6,0,-.23,0,-1.5,1.5);
    for(const z of [-1.43,1.43]){
      leaf.deco('hazard',-7.6,0,.01,.13,z-.05,z+.05);
      leaf.deco('painted',-7.6,0,1.05,1.11,z-.05,z+.05,{tint:gold});
      for(let x=-7.48;x<0;x+=1.45)leaf.deco('metal',x-.04,x+.04,0,1.08,z-.04,z+.04);
    }
    const balance=balanceBridge(root,mats,box,leaf);
    bake(bridge,leaf);
    const pad=collider(50.2,57.8,4.37,4.6,14.6,17.6),guard=collider(57.71,57.88,4.6,7.4,14.6,17.6);
    const edges=[14.67,17.53].map(z=>collider(50.2,57.8,4.6,5.73,z-.051,z+.051,{noRay:true}));
    let k=0;
    anim.push((s,dt,reset,done)=>{
      k=s.span||done.has('E0')?(reset?1:next(k,dt)):0;
      bridge.rotation.z=-(1-smooth(k))*1.49;
      balance(bridge.rotation.z);
      guard.dead=k>=1;pad.dead=k<1;for(const e of edges)e.dead=pad.dead;
    });
  }else{
    for(const id of ['engineer','barracks','pawl','vent','feed'])station(id);
    shutter('整備通路',34.05,0,43,1.26,true,(s,done)=>s.barracks||done.has('F'));
    shutter('救護所',22.82,0,32.17,2.56,false,s=>s.engineer);
    for(const x of [21.52,24.12]){
      box('painted',x-.08,x+.08,0,2.57,30.26,32.17,ink);
      box('lamp',x-.09,x+.09,1.8,1.89,30.26,32.17,cold);
    }
    for(const [x,y,z]of [[59.7,0,70.5],[62.65,-6,88],[13.39,-6,72]]){
      for(const i of [-1,1]){
        const a=z+i*.71;
        box('metal',x-.21,x+.21,y,y+4.53,a-.21,a+.21);
        box('hazard',x-.214,x+.214,y+.58,y+1.56,a-.214,a+.214);
      }
      box('painted',x-.45,x+.45,y+1.67,y+2.22,z-1,z+1,ink);
      box('lamp',x-.46,x+.46,y+1.89,y+1.96,z-.73,z+.73,cold);
    }
    const wheel=makeGroup(root,'拖吊煞車爪'),pawl=new Builder(mats);
    wheel.position.set(60.4,1.9,70.5);
    const hoop=new THREE.TorusGeometry(1.53,.16,7,28).rotateY(Math.PI/2);
    pawl.mesh('metal',hoop,0,0,0,0,{shade:1});hoop.dispose();
    for(let i=0;i<6;i++){
      const beam=new THREE.BoxGeometry(.22,3,.16).rotateX(i*Math.PI/6);
      pawl.mesh('painted',beam,0,0,0,0,{tint:i?ink:gold,shade:1});beam.dispose();
    }
    bake(wheel,pawl);
    const lock=makeGroup(root,'胸甲聯鎖'),clamps=new Builder(mats);
    for(const x of [38.4,41.6]){
      clamps.deco('painted',x-.37,x+.37,12.33,15.47,96.35,96.72,{tint:ink});
      clamps.deco('hazard',x-.39,x+.39,13.13,13.57,96.33,96.77);
      clamps.deco('lamp',x-.4,x+.4,14.17,14.33,96.32,96.78,{tint:gold});
    }
    bake(lock,clamps);
    let lift=0;
    anim.push((s,dt,reset,done)=>{
      if(!s.pawl)wheel.rotation.x-=dt*1.45;
      lift=s.coupler||s.engineer&&done.has('G3')||done.has('G4')?(reset?1:next(lift,dt)):0;
      lock.position.y=3.52*smooth(lift);
    });
  }
  bake(root,b);signAtlas(root,labels);
  return {root,boxes,anim,attachments};
}

export function createRescueLine(root,mats,solid,vehicles=[]){
  const sets=new Map();
  let zone,n,actor,evac,worker;
  function hide(){
    if(zone){
      zone.root.visible=false;
      for(const part of zone.attachments)part.visible=false;
      for(const box of zone.boxes)box.dead=true;
    }
    if(actor)actor.root.visible=false;
    evac=null;zone=null;worker=false;
  }
  function reset(chapter,G,done) {
    hide();n=chapter;if(n!==4&&n!==5)return;
    if(!sets.has(n))sets.set(n,prepare(root,mats,solid,n,vehicles));
    zone=sets.get(n);zone.root.visible=true;
    for(const b of zone.boxes)b.dead=false;
    for(const draw of zone.anim)draw(G.journeyState,0,true,done);
    const s=G.journeyState;
    if(n===4&&!s.stretcher&&!done.has('J1')) {
      spawn(G,'stretcher',[-33.18,6,48.45],[[-33.18,45.4],[-30.73,42.1],[-30.73,40.15],[-30.73,30.5]],Math.PI);
    } else if(n===5&&!s.engineer&&!done.has('F')){
      spawn(G,'engineer',[22,0,31.06],[[22.12,33.46],[31.97,33.45],[32,46.93],[27.44,46.96]],0);
    }
  }
  function spawn(G,signal,start,path,yaw){
    if(!G.kit)return;
    if(!actor){
      actor=new Soldier(G.kit,'pilot',{world:solid,scale:.97,weapon:null});
      dressEvacuee(actor,1);root.add(actor.root);
    }
    actor.root.visible=true;actor.pos.set(...start);
    actor.yaw=actor.aimYaw=actor.bodyYaw=yaw;
    evac={signal,step:0,time:0,path};
  }
  function update(dt,G,done){
    if(!zone)return;
    const s=G.journeyState;
    for(const draw of zone.anim)draw(s,dt,false,done);
    // 第一批人已下橋。等玩家到達匝道才把同一具骨架交給倉庫裡的工人。
    if(n===4&&!worker&&done.has('J4')&&!done.has('J2')&&!s.storeGate){
      worker=true;
      spawn(G,'storeGate',[9.1,0,16.5],[[5.32,16.5],[3.77,16.55],[3.77,21.46],[.32,22.64],[.44,24.84]],-Math.PI/2);
    }
    if(!evac)return;
    const active=s[evac.signal];
    if(!active&&done.has(evac.signal==='storeGate'?'J2':n===4?'J1':'F')){actor.root.visible=false;evac=null;return;}
    actor.vel.setScalar(0);actor.crouchT=active?0:.69;
    if(active&&(evac.time+=dt)>.72){
      const [x,z]=evac.path[evac.step];
      actor.vel.set(x-actor.pos.x,0,z-actor.pos.z);
      if(actor.vel.lengthSq()<.06){
        if(++evac.step===evac.path.length){actor.root.visible=false;evac=null;return;}
      }else{
        actor.yaw=actor.aimYaw=Math.atan2(actor.vel.x,actor.vel.z);
        actor.vel.setLength(2.87);actor.pos.addScaledVector(actor.vel,dt);
        actor.pos.y=solid.floorAt(actor.pos.x,actor.pos.z,actor.pos.y+.3);
      }
    }
    actor.update(dt,actor.pos.distanceToSquared(G.player.pos)>1600);
  }
  function act(event,G){
    const s=G.journeyState;if(s[event])return;
    s[event]=true;
    if(event==='canopy')G.hud.note('卸貨棚可以躲開獵犬的追蹤','#75ead6');
    if(event==='beacon')G.hud.say('救護隊','收到燈號，我們引它去橋的另一頭！',3,true);
    if(event==='storeGate')G.hud.say('倉庫工人','我往橋下走！穿過東邊的鐵網，裝卸棧橋上能看到機庫。',3,true);
    if(event==='engineer')G.hud.say('維修員','控制台還能用。我去替你打開冷卻閥和胸口的鎖！',3,true);
    if(event==='relayOff')G.hud.note('棧橋中繼站已停機・獵犬追蹤中斷','#75ead6');
    if(event==='coupler')G.map.items.panel2.h.install();
    if(event==='vent')G.fx.puff?.(V(62,-4.1,88),[.74,.8,.87],.51);
    if(event==='span'||event==='feed')G.shake(.17);
    if(event==='feed')G.audio.mechBoot(V(14,-4.5,72));
  }
  return {reset,update,hide,act};
}
