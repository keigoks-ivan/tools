// 第五章的路線機關在第一次進入時組裝。三維按鈕的方向、面板和燈號一起變化。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { Soldier } from './human.js';
import { dressEvacuee } from './evacuee.mjs';
import { signAtlas } from '../front-scenery.mjs';
const cold=[.22,.75,1],gold=[1,.54,.048],ink=[.13,.2,.23];
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const smooth=t=>t*t*(3-2*t);
const next=(k,dt)=>Math.min(1,k+dt*1.34);
const controls={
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
// 配重隨橋板向相反方向移動。兩側鋼纜端點取自橋板轉角，不另跑物理模擬。
function prepare(parent,mats,solid) {
  const root=makeGroup(parent,'第七機庫・整備班');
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
    if(name==='vent'){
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
      if(name==='vent')lever.rotation.z=k*4.73;else lever.rotation.x=2.19*k;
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
  {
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

export function createRescueLine(root,mats,solid){
  const sets=new Map();
  let zone,n,actor,evac;
  function hide(){
    if(zone){
      zone.root.visible=false;
      for(const part of zone.attachments)part.visible=false;
      for(const box of zone.boxes)box.dead=true;
    }
    if(actor)actor.root.visible=false;
    evac=null;zone=null;
  }
  function reset(chapter,G,done) {
    hide();n=chapter;if(n!==5)return;
    if(!sets.has(n))sets.set(n,prepare(root,mats,solid));
    zone=sets.get(n);zone.root.visible=true;
    for(const b of zone.boxes)b.dead=false;
    for(const draw of zone.anim)draw(G.journeyState,0,true,done);
    const s=G.journeyState;
    if(n===5&&!s.engineer&&!done.has('F')){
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
    if(!evac)return;
    const active=s[evac.signal];
    if(!active&&done.has('F')){actor.root.visible=false;evac=null;return;}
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
    if(event==='engineer')G.hud.say('維修員','控制台還能用。我去替你打開冷卻閥和胸口的鎖！',3,true);
    if(event==='coupler')G.map.items.panel2.h.install();
    if(event==='vent')G.fx.puff?.(V(62,-4.1,88),[.74,.8,.87],.51);
    if(event==='feed')G.shake(.17);
    if(event==='feed')G.audio.mechBoot(V(14,-4.5,72));
  }
  return {reset,update,hide,act};
}
