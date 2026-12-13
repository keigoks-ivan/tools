// 港區短駁車沿既有道路行駛。乘員就是駐軍紀錄裡的士兵，途中被看見或受傷都不會換人。
import * as THREE from 'three';
import { PropBatch } from '../front-scenery.mjs';
import { createContactMesh } from '../foot-contact.mjs?v=2';

const routes={
  zero:[
    ['C:4',-85.5,-36,-77],
    ['D:0',-25,-37,-20],
  ],
  lastline:[
    ['B:0',-175,-210,-157],
    ['C:4',-173,-117,-156],
    ['D1:0',-53,-65,-38],
    ['F:0',12,37,33],
  ],
};
const smooth=THREE.MathUtils.smoothstep;
const probe=new THREE.Vector3();
function shuttle(materials){
  const root=new THREE.Group(),tail=new THREE.Group();
  root.name='獵犬・港務短駁車';
  let b=new PropBatch(materials);
  const body=0x43534e,lining=0x222e2d,metal=0x718181,warning=0xf0a841,black=0x172024;
  // 車頭朝 +Z，車斗地板與後踏階對準乘員的兩次踏步。
  const panel=(x,y,z,w,h,d,col=body,rx=0,ry=0,rz=0,key='carMetal')=>b.box(key,x,y,z,w,h,d,rx,ry,rz,col);
  const tube=new THREE.CylinderGeometry(1,1,1,12);
  const rod=(x,y,z,r,h,col,rx=0,ry=0,rz=0)=>b.add('carMetal',tube,x,y,z,r,h,r,rx,ry,rz,col);
  panel(0,.34,0,1.56,.31,3.92,lining);
  panel(0,.55,.02,1.86,.15,4.02,body);
  panel(0,.9,1.01,1.78,.66,1.86,body,0,0,0,'carPaint');
  panel(0,1.22,1.67,1.78,.15,.51,body,.14);
  panel(0,1.65,.78,1.64,.83,1.22,0x36464e,0,0,0,'carGlass');
  panel(0,1.67,1.48,1.63,.88,.06,0x65767c,-.33,0,0,'carGlass');
  panel(0,2.08,.73,1.79,.094,1.47,body);
  panel(0,2.145,.73,1.60,.067,1.37,lining);
  for(const z of [.26,1.06])panel(0,2.208,z,1.49,.046,.05,metal);
  for(let i=-2;i<=2;i++)panel(i*.25,1.648,.067,.033,.82,.043,lining);
  panel(0,1.65,.03,1.65,.044,.055,lining);
  panel(0,1.35,.025,1.66,.044,.046,lining);
  panel(0,1.225,1.73,1.81,.092,.42,lining,.14);
  panel(0,1.032,1.993,.78,.062,.085,metal);
  panel(0,.589,2.082,.49,.156,.022,0xc6c8b0);
  rod(-.67,2.469,.22,.013,.61,black,-.17);
  rod(.53,2.245,.69,.09,.13,warning);
  rod(.53,2.192,.69,.116,.053,black);
  panel(0,.46,1.99,1.94,.19,.15,lining);
  for(let i=0;i<5;i++)panel(0,.75+i*.06,1.947,.84,.035,.038,black);
  for(let i=0;i<9;i++)panel(0,.631,-1.85+i*.2,1.65,.013,.112,lining);
  for(const side of [-1,1]){
    const dx=side*.84;
    panel(dx,1.65,1.49,.077,.94,.088,body,-.33);
    panel(side*.85,2.051,.74,.035,.055,1.59,lining);
    panel(side*.85,1.256,.81,.084,.091,1.49,metal);
    panel(side*.87,1.684,.735,.032,.774,.052,lining);
    panel(side*.894,1.124,.83,.014,.03,1.32,metal);
    panel(side*.894,.834,.088,.016,.51,.018,black);
    panel(side*.894,.834,1.29,.016,.51,.018,black);
    panel(side*.898,.9,.773,.02,.102,.49,lining);
    for(let j=-1;j<=1;j++)panel(side*.911,.9,.735+j*.12,.024,.071,.058,0xd5d1af,-.4);
    panel(side*.994,1.655,1.397,.108,.141,.042,metal);
    rod(side*.94,1.47,1.33,.023,.39,black,0,0,-side*.27);
    for(const z of [.09,1.28])panel(side*.893,.762,z,.036,.215,.09,metal);
    panel(side*.904,.456,0,.095,.083,1.75,lining);
    for(let j=-4;j<=4;j++)panel(side*.948,.373,j*.17,.171,.018,.044,lining);
    panel(dx,1.66,.14,.105,.86,.16,body);
    panel(dx,1.67,1.26,.06,.79,.045,lining);
    panel(side*.98,1.66,1.35,.125,.24,.15,lining);
    panel(side*.91,1.12,.36,.032,.039,.19,metal);
    panel(side*.668,1.02,1.946,.352,.108,.023,0xfff6cd,0,0,0,'carLights');
    panel(side*.77,.59,-2,.18,.095,.035,0xe25138,0,0,0,'carLights');
    panel(side*.88,.884,-.99,.081,.53,2.04,body);
    for(const z of [.01,-.99,-1.96]){
      rod(dx,1.05,z,.028,.86,metal);
      panel(side*.937,.842,z,.047,.49,.065,lining);
      panel(side*.943,.632,z,.052,.098,.091,metal);
    }
    for(const y of [.721,1.108])panel(side*.922,y,-.985,.034,.045,2.035,lining);
    rod(dx,1.48,-.99,.031,2.03,metal,Math.PI/2);
    rod(dx,1.13,-.99,.023,2.03,metal,Math.PI/2);
    panel(side*.785,.482,-2.032,.265,.044,.057,metal);
    panel(side*.79,.476,-1.41,.128,.12,1.04,lining);
    panel(side*.844,.348,-1.744,.26,.539,.046,black,-.091);
    panel(side*.846,.126,-1.795,.227,.038,.036,metal);
    for(let i=0;i<5;i++)panel(side*.927,.93,-1.8+i*.39,.02,.067,.20,warning);
    panel(dx,.34,0,.29,.069,1.68,metal);
    for(const z of [1.34,-1.31]){
      panel(dx,.76,z,.31,.077,.87,lining);
      for(const s of [-1,1])panel(dx,.65,z+s*.44,.31,.25,.061,lining,-s*.4);
    }
  }
  panel(0,.333,-2.045,1.16,.06,.34,metal);
  for(let i=-4;i<=4;i++)panel(i*.122,.372,-2.06,.04,.02,.24,black);
  for(const side of [-1,1])panel(side*.546,.42,-1.98,.056,.234,.173,lining);
  b.finish(root);
  b=new PropBatch(materials);
  panel(0,.24,0,1.64,.46,.056,body);
  for(let i=-3;i<=3;i++)panel(i*.213,.24,-.036,.11,.258,.019,i%2?black:warning,0,0,-.45);
  for(const y of [.047,.463])panel(0,y,-.041,1.68,.052,.033,metal);
  for(const side of [-1,1]){
    panel(side*.754,.248,-.049,.07,.344,.054,lining);
    rod(side*.493,.021,0,.049,.27,metal,0,0,Math.PI/2);
    panel(side*.448,.311,-.058,.22,.049,.043,lining);
  }
  tube.dispose();b.finish(tail);tail.position.set(0,.635,-2);root.add(tail);
  const tires=new THREE.Group();
  b=new PropBatch(materials);
  const ring=new THREE.CylinderGeometry(1,1,1,24);
  for(const [r,w,x,c] of [[.35,.211,0,black],[.20,.035,.112,metal],[.103,.052,.138,lining]]){
    b.add('carDark',ring,x,0,0,r,w,r,0,0,Math.PI/2,c);
  }
  for(let i=0;i<21;i++){
    const a=i*Math.PI*2/21;
    panel(0,.346*Math.sin(a),.346*Math.cos(a),.22,.047,.02,0x1e2325,-a,.11,0,'carDark');
  }
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4;
    b.add('carDark',ring,.145,.15*Math.sin(a),.15*Math.cos(a),.023,.043,.023,0,0,Math.PI/2,lining);
  }
  ring.dispose();b.finish(tires);
  const wheels=new THREE.InstancedMesh(tires.children[0].geometry,materials.carDark,4);
  wheels.castShadow=true;wheels.frustumCulled=false;root.add(wheels);
  const M=new THREE.Matrix4(),turn=new THREE.Quaternion(),P=new THREE.Vector3(),axis=new THREE.Vector3(1,0,0);
  const unit=new THREE.Vector3(1,1,1);
  function roll(d){
    turn.setFromAxisAngle(axis,d/.35);
    let i=0;
    for(const z of [1.34,-1.31])for(const side of [-1,1]){
      unit.x=side;wheels.setMatrixAt(i++,M.compose(P.set(side*.84,.35,z),turn,unit));
    }
    wheels.instanceMatrix.needsUpdate=true;
  }
  roll(0);
  const contact=createContactMesh(root,5),opacity=contact.geometry.attributes.contactOpacity;
  let idx=0;
  for(const z of [1.34,-1.31])for(const x of [-.84,.84]){
    opacity.setX(idx,.83);
    contact.setMatrixAt(idx++,M.makeScale(.48,1,.67).setPosition(x,.038,z));
  }
  opacity.setX(4,.7);contact.setMatrixAt(4,M.makeScale(2.58,1,5.38).setPosition(0,.037,0));
  return {root,tail,roll,dispose(){
    root.removeFromParent();root.traverse(o=>o.geometry?.dispose());wheels.dispose();contact.dispose();
  }};
}

// 先用整條路段登記格子，移動時只更新實際碰撞範圍。重試會重用同一份格子。
const volumes=new WeakMap();
function collision(S,route) {
  if(!volumes.has(S))volumes.set(S,new Map());
  const boxes=volumes.get(S);
  if(!boxes.has(route)){
    const [,x,z,end]=route;
    boxes.set(route,[.64,2.1].map(y1=>S.add({x0:x-2.25,x1:end+2.1,z0:z-.96,z1:z+.96,y0:0,y1,mat:'metal',noFloor:true,dead:true})));
  }
  return boxes.get(route);
}
function clearRoad(G,x,z,end){
  if(G.ground.vehicle?.visible && Math.abs(G.ground.vehicle.pos.z-z)<3 && G.ground.vehicle.pos.x<end+5 && G.ground.vehicle.pos.x>x-6)return false;
  const lo=x-2.9,hi=end+2.1;
  return !G.solid.near((lo+hi)/2,z,(hi-lo)/2+1,[]).some(b=>!b.noMove&&b.y1>.19&&b.y0<2.3&&b.x0<hi&&b.x1>lo&&b.z0<z+1&&b.z1>z-1);
}
export function startRide(P) {
  const G=P.G,list=routes[G.ground?.campaign];
  if(!list || G.patrols!==P || !G.ground.materials)return null;
  for(const route of list){
    const [key,x,z,end]=route;
    const watcher=G.scout?.active?G.scout.pos:G.player.pos;
    if(Math.hypot(watcher.x-x,watcher.z-z)>35||Math.hypot(G.player.pos.x-x,G.player.pos.z-z)<6)continue;
    const e=P.records.find(r=>r.key===key)?.actor;
    if(!e || e.dead || e.tookRide || e.state==='combat' || e.sees || e.aware>.12 || e.searchT>0 || e.pos.y>.25)continue;
    if(Math.hypot(e.pos.x-x+2.7,e.pos.z-z)>4.8||e.pos.x>x-2.2||!clearRoad(G,x,z,end))continue;
    if(!G.solid.sees(e.pos.clone().setY(.55),probe.set(x-2.65,.55,z)))continue;
    if(G.enemies.some(other=>other!==e&&!other.dead&&other.pos.y<2&&Math.abs(other.pos.x-x)<2.4&&Math.abs(other.pos.z-z)<1.36))continue;
    return new ShiftRide(G,e,route);
  }
  return null;
}
class ShiftRide {
  constructor(G,e,route){
    this.G=G;this.rider=e;this.route=route;
    const [,x,z]=route;
    this.car=shuttle(G.ground.materials);this.boxes=collision(G.solid,route);
    this.car.root.rotation.y=Math.PI/2;this.car.root.position.set(x,0,z);
    G.scene.add(this.car.root);this.place(x);
    this.phase='approach';this.t=0;this.v=0;
    this.step=e.pos.clone().set(x-2.78,0,z);
    this.bed={floorAt:px=>{
      const offset=px-this.car.root.position.x;
      return offset< -2.55?0:offset< -2.08?.32:.64;
    }};
    e.riding=this;e.tookRide=1;
  }
  place(x) {
    const [deck,cab]=this.boxes;
    deck.dead=cab.dead=false;
    deck.x0=x-2.14;deck.x1=cab.x1=x+2.04;cab.x0=x+.04;
    this.car.root.position.x=x;this.car.roll(x-this.route[1]);
  }
  get done(){return this.phase==='parked';}
  next(phase){this.phase=phase;this.t=0;}
  stop(){
    const e=this.rider;
    if(e.riding===this){
      if(!e.dead)this.car.tail.rotation.x=0;
      e.riding=null;e.s.world=this.G.solid;e.s.crouchT=0;
      e.s.feet.Left.ready=e.s.feet.Right.ready=false;
      e.navT=0;e.path={};
    }
    this.next('parked');
  }
  stepActor(dt){
    const e=this.rider,s=e.s,p=e.pos,G=this.G,C=this.car.root.position;
    const alert=e.state==='combat'||e.searchT>0||e.sees&&e.aware>.35;
    const before=p.x,oldZ=p.z,aboard=this.phase==='travel';
    let face=Math.PI/2;
    this.t+=dt;
    if(this.phase==='approach'){
      const d=p.distanceTo(this.step);
      if(alert || this.t>5){this.stop();return false;}
      this.car.tail.rotation.x=-1.45*smooth(this.t,0,.74);
      if(d>.05){
        face=Math.atan2(this.step.x-p.x,this.step.z-p.z);
        p.lerp(this.step,Math.min(1,dt*1.5/d));
        if(G.solid.pushOut(p,.32,0,1.7,.45)){this.stop();return false;}
      }else if(this.t>.85){s.world=this.bed;this.next('board');}
    }else if(this.phase==='board'||this.phase==='exit'){
      const boarding=this.phase==='board',u=Math.min(1,this.t/(boarding?1.48:1.98));
      const progress=boarding?smooth(u,.06,.95):1-smooth(u,.35,.99);
      face=boarding?Math.PI/2:-Math.PI/2;
      this.car.tail.rotation.x=-1.45*(boarding?1-smooth(u,.78,1):smooth(u,0,.24));
      p.x=C.x-2.78+progress*1.63;
      p.y=.32*smooth(progress,.04,.23)+.32*smooth(progress,.25,.49);
      s.crouchT=.49*Math.sin(progress*Math.PI);
      if(u>=1){
        if(boarding)this.next('travel');
        else{this.stop();return false;}
      }
    }else if(this.phase==='travel'){
      const ahead=q=>q&&Math.abs(q.z-C.z)<1.6&&q.y<2.5&&q.x>C.x&&q.x<C.x+3.4;
      const blocked=ahead(G.player.pos)||G.enemies.some(other=>other!==e&&!other.dead&&ahead(other.pos)) ||
        G.ground.vehicle?.visible&&Math.abs(G.ground.vehicle.pos.z-C.z)<3.2&&Math.abs(G.ground.vehicle.pos.x-C.x)<6.7;
      const remain=this.route[3]-C.x;
      const dv=Math.min(4.8,Math.sqrt(Math.max(0,remain*11)))-this.v;
      this.v+=Math.max(-6*dt,Math.min(3.9*dt,dv));
      const dx=blocked?0:Math.min(remain,this.v*dt);
      this.place(C.x+dx);
      p.x+=dx;
      // 車斗是乘員的局部地板，輪胎轉動時兩腳保持在同一塊踏板上。
      for(const f of Object.values(s.feet)){f.lock.x+=dx;f.target.x+=dx;f.from.x+=dx;}
      s.crouchT=.65;face+=.18*Math.sin(this.t*1.5);
      if(remain<.03||alert||blocked||this.t>10)this.next('exit');
    }
    s.vel.set(aboard?0:p.x-before,0,p.z-oldZ).multiplyScalar(1/Math.max(dt,.001));
    s.mode='patrol';s.yaw=face;
    s.aimYaw+=Math.atan2(Math.sin(face-s.aimYaw),Math.cos(face-s.aimYaw))*(1-Math.exp(-dt*9));
    s.aimPitch=0;s.update(dt);
    return true;
  }
  dispose(){this.stop();for(const b of this.boxes)b.dead=true;this.car.dispose();}
}
