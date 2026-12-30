// 西工場二樓另一條動線。住戶走實際的門洞與樓梯，屋頂檢查點只記走過的距離。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { Soldier } from './human.js';
import { dressEvacuee } from './evacuee.mjs';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const handle=V(-102.18,5.11,-89.46);
const door=V(-102,4,-88.7);
const stop=V(-103.5,8,-80.5);

function furnish(root,M,mats,solid) {
  const first=solid.list.length;
  const b=new Builder(mats,solid),wood={tint:[.19,.085,.043]},oak={tint:[.44,.264,.146]};
  // 傾倒的鞋櫃、抽屜、書架。西側保留一人通過的間隙，和室內前後都能繞。
  b.block('landmarkPaint',-109.36,-108.08,4,4.83,-85.4,-84.68,wood);
  for(let i=0;i<3;i++) {
    const x=-109.32+i*.41;
    b.deco('landmarkPaint',x,x+.38,4.08,4.78,-84.68,-84.61,oak);
    b.deco('metal',x+.11,x+.27,4.6,4.64,-84.61,-84.55);
  }
  b.block('landmarkPaint',-105.32,-104.35,4,5.54,-89.6,-87.22,wood);
  for(let i=0;i<4;i++) {
    const y=4.08+i*.36;
    b.deco('void',-105.33,-105.32,y,y+.3,-89.52,-87.3);
    for(let j=0;j<17;j++) {
      const z=-89.49+j*.127;
      b.deco('canvas',-105.38-(i+j)%4*.022,-105.33,y,y+.19+.03*((i+j)%4),z,z+.109,
        {tint:[[.28,.43,.45],[.83,.62,.41],[.52,.18,.1],[.66,.67,.58]][(i*3+j)%4]});
    }
  }
  // 拉門有獨立的門板、導軌和凹把手。開門時收在牆邊，不伸入另一間房。
  b.block('plaster',-102,-101.84,6.52,7.85,-90,-87.4);
  b.deco('landmarkPaint',-102.14,-101.82,6.46,6.58,-90.13,-84.76,wood);
  b.deco('metal',-102.14,-101.85,4,4.025,-90.1,-84.76);
  const pane=new THREE.Group(),d=new Builder(mats,solid);
  root.add(pane);pane.name='和室拉門';
  d.deco('canvas',-102.09,-102.02,4.06,6.45,-90,-87.4,{tint:[.88,.76,.59]});
  for(let j=0;j<=8;j++){
    const z=-90+j*.325;
    d.deco('landmarkPaint',-102.12,-102,4.035,6.46,z-.018,z+.018,wood);
  }
  for(let j=0;j<=7;j++){
    const y=4.05+j*.34;
    d.deco('landmarkPaint',-102.13,-101.99,y,y+.028,-90,-87.4,wood);
  }
  d.deco('landmarkPaint',-102.145,-101.99,4.04,4.75,-90,-87.4,oak);
  d.deco('metal',-102.17,-102.14,4.89,5.31,-89.55,-89.39);
  d.deco('void',-102.175,-102.17,4.94,5.26,-89.51,-89.43);
  d.deco('lamp',-102.18,-102.17,5.29,5.31,-89.54,-89.4,{tint:[.25,2.3,1]});
  const box=solid.add({x0:-102.13,x1:-102,y0:4,y1:6.52,z0:-90,z1:-87.4,mat:'landmarkPaint'});
  // 夜間避難點的防雨棚、長椅與急救箱在主線通道外。
  for(const x of [-105,-101.3])for(const z of [-81.5,-79.32])
    b.block('metal',x,x+.065,8,10.28,z,z+.065);
  for(const [z,a]of [[-81.03,-.32],[-79.78,.32]]) {
    const roof=new THREE.BoxGeometry(4.12,.064,1.36).rotateX(a);
    b.mesh('canvas',roof,-103.11,10.51,z,0,{shade:.84,tint:[.096,.31,.29]});
    roof.dispose();
  }
  for(const z of [-81.53,-79.3]) {
    b.deco('metal',-105.07,-101.14,10.21,10.29,z-.04,z+.04);
    b.deco('canvas',-105.15,-101.06,10.08,10.32,z-.07,z+.07,{tint:[.07,.34,.35]});
    b.deco('canvas',-105.15,-101.06,10.1,10.132,z-.08,z+.08);
  }
  b.deco('metal',-105.17,-101.05,10.68,10.73,-80.45,-80.35);
  b.block('canvas',-104.945,-104.9,8.06,10.29,-81.38,-79.31,{tint:[.145,.33,.326]});
  b.deco('lamp',-104.68,-101.69,10.17,10.23,-79.23,-79.19,{tint:[.42,2.2,1.7]});
  b.block('landmarkPaint',-104.79,-101.5,8.39,8.47,-81.35,-80.93,oak);
  for(const x of [-104.6,-103.2,-101.73])b.block('metal',x,x+.075,8,8.39,-81.32,-80.95);
  for(const y of [8.57,8.8])b.deco('landmarkPaint',-104.79,-101.5,y,y+.18,-81.4,-81.33,wood);
  b.block('landmarkPaint',-101.99,-101.55,8.47,8.82,-81.31,-80.93,{tint:[.06,.5,.34]});
  b.deco('landmarkPaint',-101.8,-101.74,8.53,8.76,-80.93,-80.92);
  b.deco('landmarkPaint',-101.88,-101.66,8.62,8.68,-80.93,-80.92);
  for(const [x,y,z,c,i]of [[-109.6,6.55,-82.8,0xffbf7b,27],[-103.4,6.49,-89.3,0xffc98b,27],[-103,9.99,-79.8,0x82e8dc,28]]) {
    M.lights.push({p:V(x,y,z),c,i,d:6.4});
    if(y<8) {
      b.deco('lamp',x-.16,x+.16,y+.14,y+.47,z-.16,z+.16,{tint:[1.6,1.1,.64]});
      b.deco('void',x-.012,x+.012,y+.47,7.83,z-.012,z+.012);
    }
  }
  for(const mesh of [...b.build(root),...d.build(pane)])mesh.castShadow=false;
  const fixtures=solid.list.slice(first);
  return {enable(on){for(const b of fixtures)b.dead=!on;},slide(k){
    pane.position.z=k*2.63;
    box.dead=k>=.985;
    box.z0=Math.min(-87.4,-90+pane.position.z);
  }};
}

function resident(kit,solid,parent,i) {
  const actor=new Soldier(kit,'pilot',{gear:false,world:solid,scale:i?.90:.96});
  dressEvacuee(actor,i);
  actor.root.name='避難住戶・'+(i+1);
  parent.add(actor.root);
  const lane=i?.28:-.28;
  const path=[[i?-108.69:-109.14,i?-82.19:-83.2],[-109.94,-83.98],[-109.94,-86.01],
    [-109.43,-88.74],[-106.11,-88.74],[-106.08,-90.37],[-103.57,-90.37],[-103.26,-88.8],
    [-100.15,-88.8],[-97.74+lane,-88.36],[-97.74+lane,-85],[-97.74+lane,-77.28],
    [-98.39,-76.43],[-100.52,-76.54],[i?-102.57:-103.95,-79.08],[i?-102.57:-103.95,-80.4]];
  const marks=[0];
  for(let j=1;j<path.length;j++)
    marks.push(marks[j-1]+Math.hypot(path[j][0]-path[j-1][0],path[j][1]-path[j-1][1]));
  const end=marks.at(-1);
  // 彎道提前收步。只在水平轉角內以短圓弧取代折線，不跨過樓梯上下緣。
  const turns=new Map();
  for(const j of [1,2,3,4,5,6,7,8,9,12,13,14]){
    const [x,z]=path[j],a=path[j-1],b=path[j+1];
    const before=marks[j]-marks[j-1],after=marks[j+1]-marks[j];
    const ux=(x-a[0])/before,uz=(z-a[1])/before,vx=(b[0]-x)/after,vz=(b[1]-z)/after;
    if(ux*vx+uz*vz>.88)continue;
    const r=Math.min(.49,before*.44,after*.44);
    turns.set(j,{x,z,r,ux,uz,vx,vz});
  }
  let distance=0,speed=0;
  function place(m) {
    let j=1;
    while(j<marks.length-1&&m>marks[j])j++;
    const t=(m-marks[j-1])/(marks[j]-marks[j-1]);
    const a=path[j-1],b=path[j];
    let x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1]);
    const k=t<.5?j-1:j,turn=turns.get(k);
    if(turn&&Math.abs(m-marks[k])<turn.r) {
      const q=.5+(m-marks[k])/(turn.r*2),u=(1-q)**2*turn.r,v=q*q*turn.r;
      x=turn.x-turn.ux*u+turn.vx*v;
      z=turn.z-turn.uz*u+turn.vz*v;
    }
    actor.pos.set(x,solid.floorAt(x,z,j<=10?4.3:8.1),z);
    distance=m;
  }
  return {
    spawn(m){
      place(Number.isFinite(m)?Math.min(end,Math.max(0,m)):0);
      // 讀取屋頂檢查點時延續當前路段，避免住戶原地轉半圈、從零速重新起跑。
      const j=marks.findIndex(at=>at>distance);
      const moving=distance>0&&j>0;
      speed=moving?3.2:0;
      actor.aimYaw=actor.bodyYaw=actor.yaw=moving?Math.atan2(path[j][0]-actor.pos.x,path[j][1]-actor.pos.z):0;
      actor.crouchT=actor.crouch=distance===0&&!i?.84:0;
    },
    move(dt,p,limit,time) {
      const x=actor.pos.x,z=actor.pos.z;
      // 在倒櫃、和室與門前排隊，玩家停下查看時兩人也不會重疊。
      const gap=(marks[limit]??end)-distance-(i&&limit>0&&limit<15?1.15:0);
      let desired=Math.min(distance>marks[10]&&distance<marks[11]?2.83:4.08,Math.sqrt(Math.max(0,14*gap)));
      for(const [j,turn]of turns) {
        const ahead=marks[j]-distance;
        if(ahead< -turn.r)continue;
        if(ahead<1.35)desired=Math.min(desired,Math.sqrt(7.95+14*Math.max(0,ahead-turn.r)));
        break;
      }
      speed+=Math.max(-10*dt,Math.min(7*dt,desired-speed));
      if(gap>0)place(distance+Math.min(gap,speed*dt));
      actor.vel.set(actor.pos.x-x,0,actor.pos.z-z).multiplyScalar(1/Math.max(.001,dt));
      const walking=actor.vel.lengthSq()>.02;
      actor.mode=speed>2?'run':'patrol';
      actor.crouchT=(!i&&limit===0||i&&distance===end)?.89:0;
      const yaw=walking?Math.atan2(actor.vel.x,actor.vel.z):distance===end?(i?-1.04:.46):Math.atan2(p.x-x,p.z-z);
      const delta=yaw-actor.aimYaw;
      actor.aimYaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*(walking?19:6)));
      actor.yaw=actor.aimYaw;
      actor.nod=walking?0:Math.sin(time*3.8+i)*.28;
      actor.rest=!walking&&distance===end?.68:0;
      actor.update(dt);
      return distance;
    },
    get arrived(){return distance===end;},
    dispose(){
      actor.root.removeFromParent();actor.mixer.stopAllAction();actor.mixer.uncacheRoot(actor.model);
      for(const rig of new Set(actor.meshes.map(m=>m.skeleton)))rig?.dispose();
    }
  };
}

export function createRescue(parent,M,mats,solid) {
  const root=new THREE.Group();parent.add(root);root.name='西工場・避難住戶';root.visible=false;
  const {slide,enable}=furnish(root,M,mats,solid);
  enable(false);
  const crew=[];
  let chapter=false,active=false,noticed=false,opened=0,limit=0,time=0;
  function dismiss() {
    active=false;
    for(const r of crew)r.dispose();
    crew.length=0;
  }
  function hide() {
    dismiss();
    chapter=root.visible=false;enable(false);
  }
  function reset(G,n,done) {
    hide();
    const s=G.journeyState;
    chapter=n===1;if(!chapter)return;
    enable(true);
    active=!!s.householdActive&&(!done.has('A')||s.householdDoor&&!s.rescuedHousehold);   // 只有舊進度帶到一半的住戶才繼續走；新的一局是被獨眼追著跑
    opened=s.householdDoor?1:0;slide(opened);
    noticed=!!s.householdActive;limit=s.householdDoor?15:0;time=0;
  }
  function update(dt,G,input,done) {
    if(!chapter||G.player.dead)return;
    const p=G.player.pos,s=G.journeyState;
    const near=p.x< -89&&p.z< -54;
    root.visible=near;
    if(!active)return;
    if((!near||done.has('A'))&&(!s.householdDoor||s.rescuedHousehold)){dismiss();return;}
    if(!G.kit||(p.y<2&&!s.householdActive))return;
    time+=dt;
    if(!crew.length)for(let i=0;i<2;i++) {
      const r=resident(G.kit,solid,root,i);
      r.spawn(s.householdTrail?.[i]||0);crew.push(r);
    }
    const upstairs=Math.abs(p.y-4)<.66;
    const canUse=!G.scout?.active&&!G.hud.prompt&&upstairs;
    if(!s.householdActive&&upstairs&&!G.scout?.active&&p.x< -107.96&&p.z< -78.4) {
      if(!noticed&&p.z> -81.55) {
        noticed=true;G.hud.note('支線・樓梯旁有兩名住戶求救','#b9ffe6');
      }
      if(p.x> -110.57&&p.z< -81.33&&p.z> -84.75) {
        s.householdActive=true;s.householdTrail=[0,0];
        G.hud.say('住戶','請帶我們走！繞過倒櫃，拉開和室的紙門。',3.4,true);
      }
    }
    if(s.householdActive&&!s.householdDoor&&upstairs) {
      if(p.z< -85.56)limit=Math.max(limit,2);
      if(p.x> -107.81&&p.z< -86.75)limit=Math.max(limit,4);
      if(p.x> -104.06&&p.z< -86.75)limit=7;
      if(canUse&&p.x< -102) {
        G.hud.pins.push({p:handle,h:.14});
        if(p.distanceToSquared(door)<3.2) {
          G.hud.prompt='按 E　支線・拉開紙門，帶住戶上屋頂';
          if(input.pressed?.('KeyE')||input.pressed?.('Tlock')) {
            s.householdDoor=true;G.hud.prompt=null;G.audio.door(door);
            G.hud.note('帶住戶上屋頂，找綠燈的避難棚','#b9ffe6');
          }
        }
      }
    }
    if(s.householdDoor) {
      if(opened<1){opened=Math.min(1,opened+dt*1.63);slide(opened*opened*(3-2*opened));}
      if(opened===1&&(p.x> -101.8||p.y>4.7||done.has('A')))limit=15;
      if(!s.rescuedHousehold&&p.y>6)G.hud.pins.push({p:stop,h:1.25});
    }
    for(let i=0;i<2;i++) {
      const r=crew[i],m=r.move(dt,p,i&&s.householdTrail?.[0]<1.14?0:limit,time);
      if(s.householdTrail)s.householdTrail[i]=m;
    }
    if(!s.rescuedHousehold&&s.householdDoor&&crew.every(r=>r.arrived)&&
      (done.has('A')||s.trail?.id==='A'&&s.trail.next>=3)) {
      s.rescuedHousehold=true;
      G.hud.say('住戶','我們上來了。對街工場的捲門和警報交給我！',3.6,true);
      G.saveJourney();
    }
  }
  return {reset,update,hide};
}
