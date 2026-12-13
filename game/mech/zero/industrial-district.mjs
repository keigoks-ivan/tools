// 封鎖線。只有走近的小區才建立細節，重讀檢查點時沿用原來的材質桶與人物。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { Soldier } from './human.js';
import { signAtlas } from '../front-scenery.mjs';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const gold=[.95,.42,.035],ice=[.24,.68,.95],white=[.8,.81,.77],green=[.07,.67,.28];
const gates=[-29,-15], axis=-41.4;
const screens=[[-27.4,-22.8],[-18.3,-14.9]].flatMap(([x0,x1])=>[axis-2.18,axis+2.18].map(z=>[x0,x1,z]));

function group(parent,name) {
  const g=new THREE.Group();g.name=name;parent.add(g);return g;
}
function bake(g,b) {
  for(const mesh of b.build(g))mesh.castShadow=false;
}
function lamp(parent,x,y,z,w,h,d) {
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial());
  m.position.set(x,y,z);parent.add(m);
  return (on,failed=false)=>m.material.color.setHex(on?0x35ffb0:failed?0xff3c21:0xffb42b);
}
function stripes(b,x,z,w,d,tint) {
  b.deco('painted',x-w/2,x+w/2,.012,.02,z-d/2,z+d/2,{tint,skip:'ny nx px nz pz'});
}
function foundry(root,mats) {
  const b=new Builder(mats), rig=group(root,'鋼捲吊架'), moving=new Builder(mats);
  for(const z of [-56.45,-54.25]){
    b.deco('metal',-34.7,-7.1,4.7,4.94,z-.09,z+.09);
    b.deco('painted',-34.7,-7.1,4.64,4.7,z-.16,z+.16,{tint:gold});
  }
  for(const x of [-29,-23.9,-21,-13]){
    b.deco('painted',x-.12,x+.12,4.35,4.65,-56.7,-54.05,{tint:gold});
    b.deco('metal',x-.28,x+.28,4.31,4.37,-56.7,-54.05);
  }
  // Overhead carriage, reeved cables and the bright steel edge of each winding.
  b.deco('hazard',-24.88,-22.92,4.12,4.52,-55.9,-54.7);
  for(const x of [-24.61,-23.19]){
    b.deco('metal',x-.018,x+.018,2.12,4.24,-55.36,-55.32);
    moving.deco('painted',x-.085,x+.085,1.32,2.14,-55.43,-55.25,{tint:gold});
  }
  moving.deco('metal',-24.79,-23.01,1.33,1.44,-55.4,-55.28);
  moving.deco('painted',-24.79,-23.01,2.05,2.22,-55.51,-55.17,{tint:gold});
  const spool=new THREE.LatheGeometry([[.28,-.58],[.28,.58],[.67,.58],[.67,-.58],[.28,-.58]].map(([x,y])=>new THREE.Vector2(x,y)),20).rotateZ(Math.PI/2);
  moving.mesh('metal',spool,-23.9,1.39,-55.34,0,{shade:1});spool.dispose();
  for(const x of [-24.3,-23.5]){
    const band=new THREE.CylinderGeometry(.682,.682,.055,20,1,true).rotateZ(Math.PI/2);
    moving.mesh('painted',band,x,1.39,-55.34,0,{tint:gold,shade:1});band.dispose();
  }
  for(const z of [-56.06,-54.76])stripes(b,-23.5,z,15,.07,gold);
  // A painted floor marks the same switch shown in the guide. The floor
  // overlay sits above the weathered concrete and the reflection pass.
  for(const x of [-29,-21,-13]){
    b.deco('hazard',x-.264,x+.264,.34,.94,-54.46,-53.94);
    b.deco('painted',x-.27,x+.27,1.01,1.06,-54.47,-53.93,{tint:gold});
  }
  for(const z of [-55.92,-54.76])b.deco('metal',-24.86,-24.8,3.5,4.51,z-.019,z+.019);
  for(let i=0;i<12;i++){
    const x=-27.7+i*1.04;
    b.deco('lamp',x,x+.17,.052,.068,-55.94,-55.87,{tint:[.35,.13,.01]});
  }
  b.deco('painted',-29.73,-28.27,.016,.033,-55.99,-55.01,{tint:gold});
  for(let i=0;i<6;i++)b.deco('metal',-29.63+i*.23,-29.52+i*.23,.024,.042,-55.92,-55.08);
  b.deco('metal',-31.45,-30.55,.45,1.67,-48.91,-48.46);
  b.deco('paint',-31.41,-30.59,.51,1.63,-48.98,-48.9);
  for(let i=0;i<6;i++)b.deco('metal',-31.32+i*.11,-31.25+i*.11,.86,1.19,-49.03,-48.95);
  b.deco('painted',-31.37,-30.68,.98,1.09,-49.09,-49.02,{tint:gold});
  const power=lamp(root,-31,1.43,-49.01,.61,.075,.04);
  signAtlas(root,[['北門　予備電源',-31,1.96,-48.94,Math.PI,2.1],['天井クレーン',-24.9,3.44,-55.34,-Math.PI/2,2.5]]);
  bake(root,b);bake(rig,moving);
  return (s,lift)=>{rig.position.y=lift;power(s.rewire);};
}

function grocery(root,mats) {
  const b=new Builder(mats),door=group(root,'低温倉庫'),panel=new Builder(mats);
  // 蔬果架上有大小不同的紙箱、隔板、價籤和果籃，從貨架背面可以繞過巡邏隊。
  const fruit=new THREE.IcosahedronGeometry(.086,0),colors=[[.65,.05,.019],[.9,.4,.04],[.41,.62,.05]];
  for(let i=0;i<9;i++){
    const x=-29.8+i*1.13;
    b.deco('painted',x-.52,x+.52,1.77,1.91,-16.82,-16.18,{tint:i%2?[.46,.29,.14]:[.2,.34,.21]});
    b.deco('painted',x-.16,x+.16,1.78,1.89,-16.84,-16.82,{tint:white});
    for(let j=0;j<5;j++)b.mesh('painted',fruit,x-.4+j*.2,1.936+.018*(j%2),-16.68+.09*(j%2),i*.23,{tint:colors[i%3],shade:1});
    for(let j=0;j<3;j++)b.deco('painted',x-.45+.32*j,x-.18+.32*j,.62,1.01+.085*(j%2),-16.77,-16.29,{tint:[.66,.42,.19]});
  }
  fruit.dispose();
  for(const x of [-34.1,-31.1]){
    b.deco('paint',x-.082,x+.082,0,2.87,-10.68,-8.34);
    b.deco('lamp',x-.045,x+.045,.27,2.36,-10.72,-10.68,{tint:ice});
  }
  // The cold room occupies the blind corner under the rear windows.
  b.deco('painted',-34.08,-31.12,0,2.78,-8.65,-8.36,{tint:[.59,.68,.71]});
  b.deco('paint',-34.19,-31.01,2.67,2.84,-10.55,-8.36);
  b.deco('metal',-34.23,-30.97,2.45,2.91,-10.79,-10.26);
  for(let x=-33.87;x<-31.2;x+=.54){
    b.deco('metal',x-.012,x+.012,0,2.64,-8.68,-8.63);
    b.deco('painted',x-.012,x+.012,0,2.64,-8.69,-8.68,{tint:white});
  }
  for(const x of [-33.63,-31.57]){
    b.deco('painted',x-.29,x+.29,1.83,2.51,-9.04,-8.66,{tint:white});
    const rim=new THREE.TorusGeometry(.21,.028,5,16),fan=new THREE.CircleGeometry(.21,16).rotateY(Math.PI);
    b.mesh('metal',rim,x,2.15,-9.07,0,{shade:1});
    b.mesh('void',fan,x,2.15,-9.06,0,{shade:1});rim.dispose();fan.dispose();
    for(let j=-3;j<=3;j++)b.deco('metal',x-.18,x+.18,2.15+.055*j,2.166+.055*j,-9.1,-9.07);
  }
  for(const z of [-10.22,-9.12]){
    b.deco('paint',-34.02,-33.65,0,.61,z-.34,z+.34);
    b.deco('metal',-34.02,-33.62,.56,.64,z-.36,z+.36);
  }
  // A solid door jamb carries the switch after the overhead shutter opens.
  b.deco('paint',-31.88,-31.17,0,2.49,-10.7,-10.29);
  b.deco('metal',-31.98,-31.88,.02,2.49,-10.73,-10.3);
  for(const x of [-34.2,-31.04])b.deco('metal',x-.035,x+.035,2.89,4.46,-10.55,-10.48);
  b.deco('lamp',-33.5,-31.7,2.31,2.36,-9.38,-9.3,{tint:ice});
  panel.deco('metal',-34,-31.2,0,2.46,-10.61,-10.51);
  for(let i=0;i<12;i++)panel.deco('paint2',-34,-31.2,.04+i*.2,.19+i*.2,-10.64,-10.61);
  panel.deco('hazard',-34,-31.2,.04,.2,-10.66,-10.64);
  const open=lamp(root,-32.6,2.5,-10.83,1.89,.073,.06);
  b.deco('painted',-31.79,-31.42,.77,1.35,-10.83,-10.64,{tint:gold});
  b.deco('lamp',-31.72,-31.49,1.14,1.25,-10.86,-10.83,{tint:green});
  b.deco('metal',-31.72,-31.49,.91,1.04,-10.87,-10.83);
  for(const x of [-33,-28,-23,-17]){
    b.deco('paint',x-1.43,x+1.43,3.56,3.67,-19.43,-19.03);
    b.deco('lamp',x-1.27,x+1.27,3.53,3.56,-19.35,-19.11,{tint:[.76,.64,.42]});
    for(const dx of [-1.1,1.1])b.deco('metal',x+dx-.02,x+dx+.02,3.67,4.5,-19.25,-19.21);
  }
  for(const x of [-26,-33]){
    const z=x===-33?-18.4:-16.85;
    for(const dx of [-.82,.82])b.deco('metal',x+dx-.016,x+dx+.016,2.8,4.48,z-.026,z+.026);
  }
  signAtlas(root,[['低温倉庫　開閉スイッチ ↓',-32.6,2.74,-10.83,Math.PI,3.06],
    ['青果売場　→　レジ',-26,2.65,-16.85,Math.PI,3.6],['避難口　→',-33,2.75,-18.4,Math.PI,2.5]]);
  bake(root,b);bake(door,panel);
  return (s,lift)=>{door.position.y=lift;open(s.cashier);};
}

// 工班把最後一盤備品送回崗亭旁。貨叉、棧板與貨箱共用一個垂直座標。
const forkX=3.68,forkZ=-45.87;
function loadingBay(root,mats,b,signs) {
  const lift=group(root,'荷役車・昇降台'),pallet=new Builder(mats);
  const ink=[.039,.055,.064],steel=[.58,.66,.7],wood=[.73,.49,.29],ocher=[1.13,.38,.028];
  const box=(B,x,y,z,w,h,d,tint)=>B.deco('painted',forkX+x-w/2,forkX+x+w/2,y-h/2,y+h/2,forkZ+z-d/2,forkZ+z+d/2,{tint});
  const face=(...a)=>box(b,...a),pack=(...a)=>box(pallet,...a);
  b.deco('void',forkX-1.95,forkX+1.08,.017,.022,forkZ-.58,forkZ+.58,{skip:'ny px nx pz nz'});
  face(.04,.43,0,2.09,.37,1.03,ink);
  face(.18,.74,0,1.85,.27,1.19,ocher);
  face(.87,.95,0,.56,.32,1.15,gold);
  for(let i=0;i<3;i++)face(1.162,.81+.087*i,0,.04,.044,.89,ink);
  for(const side of [-1,1]){
    for(const x of [-.63,.71]){
      const tire=new THREE.CylinderGeometry(.325,.325,.24,10).rotateX(Math.PI/2);
      b.mesh('painted',tire,forkX+x,.33,forkZ+.544*side,0,{tint:ink,shade:1});tire.dispose();
      for(const [r,d,tint]of [[.181,.671,gold],[.097,.678,steel]]){
        const g=new THREE.CircleGeometry(r,8).rotateY(side===1?0:Math.PI);
        b.mesh('painted',g,forkX+x,.33,forkZ+d*side,0,{tint,shade:1});g.dispose();
      }
      face(x,1.5,.52*side,.07,1.47,.07,ink);
    }
    face(0,2.16,.54*side,1.5,.14,.08,ocher);
    face(-1.02,1.21,.36*side,.14,2.28,.13,ink);
    face(-1.12,1.21,.36*side,.06,2.28,.056,steel);
    pack(-1.19,.44,.36*side,.09,.81,.096,steel);
    pack(-1.69,.046,.36*side,1.1,.075,.096,steel);
    pack(-1.73,.15,.418*side,1.07,.112,.085,wood);
    pack(-1.73,.65,.34*side,.06,.96,.066,steel);
  }
  for(const z of [-.43,-.22,0,.22,.43])face(.03,2.18,z,1.43,.067,.11,ink);
  face(-1.02,2.25,0,.18,.17,.85,ink);
  b.deco('hazard',forkX-1.12,forkX-1.1,2.21,2.31,forkZ-.425,forkZ+.425);
  face(.59,2.3,0,.19,.18,.21,ink);
  const beacon=lamp(root,forkX+.59,2.44,forkZ,.14,.17,.15);
  face(.23,1.11,0,.58,.49,.74,ink);
  face(-.225,1.17,0,.2,.19,.27,steel);
  for(let j=0;j<5;j++)pack(-2.15+j*.21,.235,0,.18,.058,1,wood);
  for(let j=0;j<2;j++){
    pack(-1.73,.47+j*.414,0,.921,.4,.917,j?green:[.21,.35,.46]);
    pack(-2.198,.493+j*.414,0,.045,.25,.36,white);
    for(const z of [-.3,.3])pack(-1.73,.47+j*.414,z,.95,.42,.057,ink);
  }
  // 主道與通往東庫的支線分別回報狀態，指向貨櫃背面的轉角。
  b.deco('metal',10.08,10.51,2.8,3.85,-46.65,-43.39);
  b.deco('void',10.03,10.1,3.01,3.51,-46.47,-43.57);
  signs.push(['北区　貨物連絡線',10.042,3.66,-45.02,-Math.PI/2,3.03]);
  const route=lamp(root,10.01,3.21,-45.02,.06,.19,1.86);
  const runners=group(root,'東側車庫・誘導灯'),lamps=new Builder(mats);
  const arrow=new THREE.PlaneGeometry(.1,.356).rotateX(-Math.PI/2);
  for(const [a,d,z,h]of [[10.4,15.67,-41.42,-41.42],[15.91,15.91,-41.41,-46.26],[16.2,27,-46.44,-46.44],[27.54,27.54,-46.32,-41.12]]){
    const dx=d-a,dz=h-z,length=Math.hypot(dx,dz),heading=Math.atan2(dx,dz);
    for(let i=.35;i<length;i+=1.37){
      for(const side of [-1,1]){
        const x=a+(dx*i+side*dz*.11)/length,q=z+(dz*i-side*dx*.11)/length;
        lamps.mesh('lamp',arrow,x,.041,q,heading-side*.67,{tint:[.04,.81,.51],shade:1});
      }
    }
  }
  arrow.dispose();
  bake(lift,pallet);bake(runners,lamps);
  return (s,level)=>{
    lift.position.y=level;
    beacon(s.reliefTow);route(s.reliefRail);
    runners.visible=!!s.reliefRail;
  };
}

function roadway(root,mats) {
  const b=new Builder(mats),lights=[],signs=[];
  // Two gaps stay open for north/south pedestrian traffic. The steel
  // screens between them shelter the slow lane from the side streets.
  for(const [x0,x1,z] of screens){
    b.deco('corr',x0,x1,.11,2.21,z-.073,z+.073);
    b.deco('metal',x0,x1,0,.19,z-.108,z+.108);
    b.deco('metal',x0,x1,2.11,2.24,z-.108,z+.108);
    b.deco('painted',x0,x1,1.32,1.5,z-.08,z+.08,{tint:gold});
    for(const x of [x0,(x0+x1)/2,x1]){
      b.deco('metal',x-.062,x+.062,0,2.24,z-.116,z+.116);
      b.deco('lamp',x-.049,x+.049,.76,.92,z-.124,z+.124,{tint:ice});
    }
  }
  for(const x of gates){
    for(const z of [axis-2.31,axis+2.31]){
      b.deco('metal',x-.13,x+.13,.01,4.19,z-.13,z+.13);
      b.deco('hazard',x-.19,x+.19,.04,.78,z-.19,z+.19);
      b.deco('lamp',x-.17,x-.13,1.32,2.12,z-.066,z+.066,{tint:ice});
    }
    b.deco('metal',x-.16,x+.16,3.82,4.21,axis-2.54,axis+2.54);
    b.deco('paint',x-.23,x+.2,3.57,3.89,axis-.49,axis+.49);
    b.deco('void',x-.24,x-.2,3.53,3.81,axis-.38,axis+.38);
    lights.push(lamp(root,x-.26,3.7,axis,.06,.15,.59));
    signs.push(['徐行　時速１６キロ以下',x-.21,4.09,axis,-Math.PI/2,3.73]);
    stripes(b,x,axis,.19,3.12,white);
  }
  for(let x=-35;x<-9;x+=2)for(const z of [axis-1.58,axis+1.58])stripes(b,x,z,1.16,.082,white);
  const bollards=group(root,'昇降式車止め'),columns=new Builder(mats);
  for(let z=axis-2;z<=axis+2;z+=1){
    b.deco('metal',-1.87,-1.13,0,.023,z-.34,z+.34);
    columns.deco('metal',-1.76,-1.24,-1,1.14,z-.48,z+.48);
    columns.deco('paint',-1.78,-1.76,-.94,.6,z-.44,z+.44);
    columns.deco('painted',-1.78,-1.76,-.58,-.4,z-.37,z+.37,{tint:gold});
    columns.deco('hazard',-1.79,-1.21,.68,.99,z-.32,z+.32);
    columns.deco('lamp',-1.8,-1.2,1.04,1.1,z-.32,z+.32,{tint:gold});
  }
  const bay=loadingBay(root,mats,b,signs);
  signAtlas(root,signs);bake(root,b);bake(bollards,columns);
  return (s,height,level)=>{
    bay(s,level);
    bollards.position.y=height-1.14;
    lights[0](s.reader,s.missedLoop);lights[1](s.transit,s.missedLoop);
  };
}

export function createIndustrialDistrict(root,solid,mats) {
  const zones=[];
  function zone(name,build) {
    const g=group(root,name);zones.push(g);g.visible=false;
    let draw;
    return (near,s,y,level)=>{
      g.visible=near;if(!near)return;
      draw??=build(g,mats);draw(s,y,level);
    };
  }
  const factory=zone('鋼捲工場',foundry),mall=zone('生鮮市場',grocery),street=zone('検問所',roadway);
  const boxes=[];
  function obstacle(x0,x1,z0,z1) {
    const box=solid.add({x0,x1,z0,z1,y0:0,y1:1,mat:'metal',dead:true});boxes.push(box);
    return (a,b)=>{box.y0=a;box.y1=b;box.dead=b-a<.02;};
  }
  const coil=obstacle(-24.6,-23.2,-56,-54.68),shutter=obstacle(-34.04,-31.16,-10.67,-10.5);
  const sides=[obstacle(-34.18,-34.02,-10.66,-8.33),obstacle(-31.18,-31.02,-10.66,-8.33),
    obstacle(-31.98,-31.17,-10.7,-10.29),obstacle(-34,-31.16,-8.65,-8.33)];
  const rails=screens.map(([x0,x1,z])=>obstacle(x0,x1,z-.1,z+.1));
  const posts=obstacle(-1.79,-1.21,axis-2.32,axis+2.32);
  const truck=obstacle(forkX-1.12,forkX+1.16,forkZ-.66,forkZ+.66);
  const freight=obstacle(forkX-2.26,forkX-1.12,forkZ-.51,forkZ+.51);
  let keeper,waypoint,lift,door,barrier,previous,level;
  const raised=s=>s.cashier||s.reader&&!s.missedLoop;
  const escape=[[-32.6,-13.25],[-16.8,-13.25],[-16.6,-28]];
  function reset(G,done) {
    const s=G.journeyState;
    // Late saves from before the new side rooms may start east of the hoist.
    lift=s.hoist||done.has('D')?1.98:0;door=s.cashier?2:0;barrier=raised(s)?2.14:0;
    level=s.reliefTow ? .09 : .82;
    truck(0,2.23);
    previous=null;waypoint=s.cashier?escape.length:0;
    for(const side of sides)side(0,2.82);
    for(const rail of rails)rail(0,2.24);
    update(0,G,done);
  }
  function hide() {
    for(const g of zones)g.visible=false;
    for(const b of boxes)b.dead=true;
    if(keeper)keeper.root.visible=false;
  }
  function act(event,G) {
    const s=G.journeyState;if(s[event])return;s[event]=true;
    if(event==='cashier'){
      G.audio.door(V(-32.6,1,-10.57));
      G.hud.say('店長','快走東門！我把路口的車擋升起來，替你擋住追兵。',3.4,true);
    }else if(event==='rewire'){
      G.audio.radio('in');G.hud.note('北門復電・靠近時將自動開門','#7edbe4');
      G.fx.flash?.(V(-31,1.42,-49.1),0x9befff,26,4,.24);
    }else{
      const at=V(-23.9,1.34,-55.34);
      G.audio.door(at);
      if(!s.rewire)for(const r of G.patrols?.records||[]){
        if(r.E.id==='D0'&&!r.dead&&!r.sees&&r.actor?.pos.distanceToSquared(at)<81)r.actor.alert?.(at,.72,false);
      }
    }
  }
  function transit(G,s) {
    const car=G.ground.vehicle;
    if(!G.ground.occupied||car?.id!=='zero-breach'||!car.pos){previous=null;return;}
    const {x,z}=car.pos;
    if(previous!==null&&!s.transit&&!s.missedLoop&&(!s.breach||s.breach==='vehicle')){
      const edge=gates[+!!s.reader];
      if(previous<edge&&x>=edge){
        if(Math.abs(z-axis)>1.58||!(car.speed>0&&car.speed*3.6<=16)){
          s.missedLoop=true;G.hud.note('未取得通行權・前往崗亭手動放行','#ffb784');
        }else{
          if(s.reader)s.transit=true;else s.reader=true;
          G.audio.radio('in');G.hud.note(s.transit?'通行核准・可直接前往北門':'第一道綠燈・前方車擋升起掩護','#7edbe4');
        }
      }
    }
    previous=x;
  }
  function updateKeeper(dt,G) {
    if(!G.kit)return;
    if(!keeper){
      keeper=new Soldier(G.kit,'pilot',{world:solid,scale:.95,weapon:null});keeper.eye.visible=false;
      root.add(keeper.root);
      const base=G.kit.material('pilot').body,uniform=base.clone();
      uniform.onBeforeCompile=base.onBeforeCompile;uniform.color.setHex(0x8fddbb);
      for(const m of keeper.meshes)if(m.material===base)m.material=uniform;
    }
    const k=keeper;k.root.visible=true;k.vel.set(0,0,0);
    if(waypoint===0&&door<1.92){
      k.pos.set(-32.6,0,-9.5);k.yaw=k.aimYaw=k.bodyYaw=Math.PI;
      k.crouchT=.68;
    }else{
      const [x,z]=escape[waypoint];k.crouchT=0;
      k.vel.set(x-k.pos.x,0,z-k.pos.z);
      if(k.vel.lengthSq()<.09)waypoint++;
      else{
        k.yaw=k.aimYaw=Math.atan2(k.vel.x,k.vel.z);k.vel.setLength(2.45);k.pos.addScaledVector(k.vel,dt);
      }
    }
    k.update(dt);
  }
  function update(dt,G,done) {
    const s=G.journeyState,p=G.player.pos;
    transit(G,s);
    if(s.hoist||done.has('D'))lift=Math.min(1.98,lift+dt*2.4);
    if(s.cashier)door=Math.min(2,door+dt*2.4);
    // The same retractable road cover protects a registered vehicle or an
    // evacuee. Failed clearance lowers it again, freeing the old booth route.
    barrier=raised(s)?Math.min(2.14,barrier+dt*2.7):Math.max(0,barrier-dt*2.7);
    coil(.72+lift,2.07+lift);shutter(door,2.46);posts(0,barrier);
    level=s.reliefTow?Math.max(.09,level-dt*.58):.82;
    freight(0,level+1.09);
    const nearMarket=p.x>-44&&p.x<-10&&p.z>-39&&p.z<-5;
    factory(p.z<-43&&p.x>-42&&p.x<0,s,lift);
    mall(nearMarket,s,door);
    street(p.z>-52&&p.z<-28&&p.x>-65&&p.x<47,s,barrier,level);
    if(nearMarket&&waypoint<escape.length)updateKeeper(dt,G);
    else if(keeper)keeper.root.visible=false;
  }
  return {reset,hide,act,update};
}
