// 西側工場沿原本的外牆線退縮。兩段樓梯穿過住宅，從屋頂的消防梯下到食堂。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { serviceRail } from './service-levels.mjs';
import { car } from './props.js';
import { signAtlas } from '../front-scenery.mjs';

export function buildWorkshop(scene,M,b,P,solid,mats) {
  const amber=[2.3,1.18,.52],day=[.54,1.3,1.63],teal=[.19,.48,.53],wood=[.76,.45,.28];
  const light=(x,y,z,c,i=35)=>M.lights.push({p:new THREE.Vector3(x,y,z),c,i,d:12});
  const wall=(x0,x1,z0,z1,h=0,t=3.83)=>b.block('plaster',x0,x1,h,t,z0,z1,{skip:'ny'});
  wall(-114,-113.76,-92,-61,0,8);
  for(const z of [-92,-61.24])wall(-114,-95,z,z+.24,0,8);
  wall(-114,-95,-77.65,-77.37,0,7.99);
  // 工場捲門卡死，食堂留一扇通向橫巷的門。
  const brittle={breakable:'wall'};   // 朝巷子的這面牆整片都打得穿
  for(const [a,d]of [[-92,-89],[-83,-78],[-75,-61]])b.block('plaster',-95.34,-95,0,4,a,d,{skip:'ny',...brittle});
  b.block('corr',-95.3,-95.09,0,3.86,-89,-83,brittle);
  b.block('brick',-95.34,-95,2.68,4,-78,-75);
  b.block('brick',-95.34,-95,4,4.9,-92,-61,brittle);
  b.block('brick',-95.34,-95,7.12,8.12,-92,-61,brittle);
  for(let i=0;i<10;i++){
    const z=-92+3.1*i;
    b.block('brick',-95.34,-95,4.9,7.12,z,z+.36,{skip:'ny py',...brittle});
    b.block('glass',-95.23,-95.2,4.9,7.12,z+.36,z+3.1,{breakable:'glass',noMove:true,noFloor:true});
    for(const dz of [.38,1.72,3.04])b.deco('metal',-95.34,-95.1,4.9,7.12,z+dz,z+dz+.06);
    b.deco('paint2',-95.41,-94.81,4.79,4.92,z,z+3.08);
  }
  // 梯井與樓板分開，從下方可以看見上一層的燈。
  const deck=(x0,x1,z0,z1,h)=>P.deck(x0,x1,z0,z1,h,'concrete');
  deck(-114,-95,-92,-88,4);deck(-110.5,-95,-88,-81,4);deck(-114,-95,-81,-75,4);
  deck(-114,-111.5,-75,-63,4);deck(-109,-95,-75,-63,4);deck(-114,-95,-63,-61,4);
  deck(-114,-95,-92,-85,8);deck(-114,-99,-85,-78,8);deck(-96.5,-95,-85,-78,8);
  deck(-114,-95,-78,-75,8);deck(-114,-111.5,-75,-63,8);deck(-109,-95,-75,-63,8);
  deck(-114,-95,-63,-61,8);
  P.stairs(-113.1,-110.53,-88,-81,0,4,'z',1,'concrete');
  P.stairs(-98.99,-96.51,-85,-78,4,8,'z',1,'concrete');
  P.stairs(-111.49,-109.01,-75,-63,0,8,'z',-1);
  serviceRail(b,'z',-110.49,-88,-81,4);serviceRail(b,'z',-99,-85,-78,8);
  for(const x of [-111.54,-108.96]) {
    serviceRail(b,'z',x,-75,-63,8);
    wall(x-.06,x+.06,-75,-63,0,7.98);
  }
  for(const x of [-113.68,-95.25])b.block('concrete',x-.14,x+.14,8,8.86,-92,-61);
  for(const z of [-91.72,-61.34])b.block('concrete',-114,-95,8,8.9,z,z+.25);
  serviceRail(b,'x',-63,-111.51,-109,8);serviceRail(b,'x',-88,-113.7,-110.5,4);
  // 兩戶打通的和室、床墊與衣櫃，留下兩條穿越路線。
  for(const x of [-108,-102]){
    for(const [a,d]of [[-92,-90],[-87.4,-81.7],[-79.6,-77.6]])wall(x,x+.16,a,d,4,7.85);
    b.block('painted',x+.21,x+1.45,4,6.22,-91.7,-91.02,{tint:wood});
    b.block('fabric',x+.28,x+2.04,4,4.24,-86.6,-84.3);
    b.deco('canvas',x+.39,x+1.8,4.24,4.43,-86.56,-86.09);
  }
  // 食堂的吧台與廚房，東側留出逃生動線。
  b.block('painted',-107.8,-98.8,0,1.03,-69.95,-69.26,{tint:wood});
  b.block('metal',-108,-97,0,1.19,-62.56,-61.45);
  for(let x=-107;x<-98;x+=1.26)b.block('painted',x-.07,x+.07,0,.62,-71.07,-70.63,{tint:wood});
  b.block('metal',-104.9,-103.81,0,2.6,-86.8,-86);
  b.block('metal',-100.17,-99.07,0,2.6,-86.8,-86);
  solid.add({x0:-103.35,x1:-100.66,z0:-89.5,z1:-83.35,y0:0,y1:3.05,mat:'metal'});
  for(const [x,z]of [[-104,-85],[-110,-89],[-110,-81],[-101,-81],[-110,-66],[-100,-71]]) {
    const y=z>-77?3.32:3.47;
    light(x,y,z,z>-77?0xffb875:0xe0edff,47);
    b.deco('lamp',x-1,x+1,y+.12,y+.17,z-.085,z+.085,{tint:z>-77?amber:day});
  }
  light(-105,6.8,-80,0xffc28e,59);light(-99,7.35,-87,0xaddaff);
  light(-111,6.9,-89,0xff9956);light(-110,8.9,-75,0xff9941);
  light(-97,9.34,-78,0x5ecaff);light(-111,4.1,-68,0xb7e7ff);
  const details=new THREE.Group();details.name='零・西工場與食堂';scene.add(details);
  const alarm={p:new THREE.Vector3(-111.8,6,-78.68),c:0xff682d,i:0,d:5};
  M.lights.push(alarm);
  let ventilate;
  function dress() {
    const mesh=new Builder(mats,solid),v=car(1,false,false);
    for(const [key,g]of [['carPaint',v.body],['carDark',v.dark],['carMetal',v.metal],[v.hull?'carWindow':'carGlass',v.glass],['carLights',v.lights]]) {
      if(g)mesh.mesh(key,g,-102,.94,-86.4,Math.PI,{shade:.98,tint:key==='carPaint'?[.06,.205,.34]:undefined});
    }
    const line=(mat,x0,x1,z0,z1,tint)=>mesh.deco(mat,x0,x1,.035,.042,z0,z1,{tint});
    // 一層烘進平面的接觸陰影，底座、支撐臂與輪胎貼住升降床。
    for(const [i,tint]of [[0,.69],[1,.48],[2,.33],[3,.24]]) {
      const d=i*.21;
      mesh.deco('floor',-104.45+d,-99.55-d,.026,.033+i*.002,-89.14+d,-83.56-d,{tint:[tint,tint,tint],skip:'nx px ny nz pz'});
    }
    for(const x of [-103,-101]){
      mesh.deco('metal',x-.36,x+.36,.77,.94,-89,-83.8);
      // 剪式升降台兩端接地，油壓臂交叉點共用一根軸。
      mesh.deco('painted',x-.35,x+.35,.04,.156,-88.55,-84.26,{tint:[.16,.24,.28]});
      for(const side of [-1,1]){
        const brace=new THREE.BoxGeometry(.156,.144,3.67).rotateX(side*.172);
        mesh.mesh('painted',brace,x+side*.096,.465,-86.4,0,{tint:[.21,.51,.65]});brace.dispose();
      }
      const axle=new THREE.CylinderGeometry(.12,.12,.62,10).rotateZ(Math.PI/2);
      mesh.mesh('metal',axle,x,.47,-86.4);axle.dispose();
      mesh.deco('hazard',x-.36,x+.36,.72,.92,-89.02,-89);
    }
    for(const x of [-105.32,-98.7]) {
      line('painted',x,x+.08,-90,-82,[1.6,.86,.1]);
      for(let i=0;i<9;i++)line('painted',x-.18,x+.24,-89+i*.76,-88.92+i*.76,[1.55,.77,.13]);
    }
    for(const z of [-91.22,-89,-82.75,-78.62]){
      for(const x of [-109.5,-104.6,-100.2,-96.6]) {
        mesh.deco('metal',x-.075,x+.075,3.64,3.83,z,z+.14);
        mesh.deco('metal',x-.14,x+.14,3.61,3.66,z,z+.14);
      }
      mesh.deco('metal',-113.68,-95.34,3.5,3.56,z,z+.091);
    }
    for(let i=0;i<3;i++){
      const tube=new THREE.CylinderGeometry(.059,.059,13,8).rotateX(Math.PI/2);
      mesh.mesh(i===0?'red':'metal',tube,-95.52,2.53+i*.18,-84.65,0,{shade:1});tube.dispose();
    }
    for(const x of [-104.4,-99.6]){
      for(const z of [-86.93,-85.85])mesh.deco('painted',x-.45,x+.45,.14,2.65,z-.065,z+.065,{tint:[.078,.157,.215]});
      mesh.deco('metal',x-.14,x+.14,.14,2.72,-87.04,-86.91);
      mesh.deco('metal',x-.7,x+.7,0,.18,-87.03,-85.73);
      for(const z of [-86.88,-86.17])for(const s of [-.52,.5])mesh.deco('paint2',x+s,x+s+.05,.18,.25,z,z+.051);
      mesh.deco('metal',x-.22,x+.22,1.33,1.88,-87.16,-87);
      for(let i=0;i<3;i++)mesh.deco('lamp',x-.13,x+.13,1.41+i*.145,1.45+i*.145,-87.17,-87.16,{tint:i===2?[1,.13,.05]:[.1,.65,.31]});
    }
    for(const z of [-81.55,-81.52,-81.48]){
      const wire=new THREE.CatmullRomCurve3([new THREE.Vector3(-104.3,3.64,z),new THREE.Vector3(-102.7,3.12,z),new THREE.Vector3(-100.4,3.3,z),new THREE.Vector3(-97.2,1.13,z)]);
      const tube=new THREE.TubeGeometry(wire,12,.024,5,false);mesh.mesh('void',tube,0,0,0,0,{shade:1});tube.dispose();
    }
    for(const x of [-107,-103.4,-100,-97.2]) {
      mesh.deco('painted',x-.97,x+.97,.02,.76,-76.99,-76.43,{tint:[.5,.27,.13]});
      mesh.deco('fabric',x-.97,x+.97,.36,1.32,-77.25,-76.95,{tint:[.67,.25,.14]});
    }
    for(let j=0;j<5;j++){
      mesh.deco('fabric',-95.53,-95.48,2.07+(j%2)*.055,2.65,-77.59+j*.5,-77.12+j*.5,{tint:[.16,.36,.61]});
    }
    for(let x=-107.84;x<-98.89;x+=.24)mesh.deco('painted',x,x+.19,.1,1.01,-69.99,-69.93,{tint:[.49,.266,.12]});
    mesh.deco('painted',-107.9,-98.77,1,1.06,-70.06,-69.15,{tint:[1.07,.687,.28]});
    // 餐館後牆的層架、杯碟、瓶罐與罩燈。
    for(const x of [-107.96,-105.24,-102.52,-99.8,-97.08])mesh.deco('metal',x-.03,x+.03,1.19,2.95,-62.2,-62.11,{skip:'ny pz'});   // 立柱站在檯面上，層架才有東西撐
    for(const y of [1.35,2.03,2.71]){
      mesh.deco('metal',-108,-97,y,y+.07,-62.78,-62.11);
      for(let j=0;j<30;j++) {
        const x=-107.4+j*.34,h=.18+.044*(j%3);
        const g=new THREE.CylinderGeometry(.069,.093,h,6);
        mesh.mesh('painted',g,x,y+.07+h*.5,-62.54,0,{tint:[[.19,.37,.22],[.94,.8,.62],[.31,.14,.07]][j%3],shade:1});g.dispose();
        mesh.deco('paint2',x-.037,x+.037,y+.07+h,y+.16+h,-62.58,-62.49);
      }
    }
    for(const x of [-104.4,-99.6]){
      mesh.deco('hazard',x-.58,x+.58,.9,1.4,-86.88,-85.98);
      mesh.deco('metal',x-1.14,x+1.14,.55,.78,-86.66,-86.05);
    }
    for(const z of [-86.8,-82.5,-79.6]) {
      mesh.deco('metal',-97.63,-96.05,0,.95,z-.81,z+.81);
      for(let i=0;i<6;i++)mesh.deco('red',-97.68,-97.63,.13+i*.126,.235+i*.126,z-.77,z+.77);
    }
    for(const x of [-106,-100])for(let i=0;i<4;i++){
      mesh.deco('canvas',x-.5,x+1.89,4.001,4.022,-86.92+i*1.09,-85.86+i*1.09,{tint:[.72,.72,.47]});
      mesh.deco('painted',x-.5,x+1.89,4.022,4.029,-86.92+i*1.09,-86.86+i*1.09,{tint:teal});
    }
    for(let x=-107;x<-98;x+=1.26) {
      for(const y of [2.14,2.24,2.36,2.48,2.58]) {
        const ring=new THREE.TorusGeometry(Math.abs(y-2.36)>.15?.152:.196,.014,4,12).rotateX(Math.PI/2);
        mesh.mesh('void',ring,x,y,-69.72,0,{shade:1});ring.dispose();
      }
      const lamp=new THREE.SphereGeometry(.19,10,8).scale(1,1.5,1);
      mesh.mesh('lamp',lamp,x,2.36,-69.72,0,{shade:.29,tint:amber});lamp.dispose();
      mesh.deco('void',x-.018,x+.018,2.59,3.87,-69.73,-69.7);
      const bowl=new THREE.CylinderGeometry(.12,.07,.08,10);
      mesh.mesh('paint2',bowl,x,1.1,-69.75,0,{shade:1});bowl.dispose();
      mesh.deco('metal',x-.055,x+.055,0,.53,-70.91,-70.78);
      mesh.deco('paint2',x-.34,x+.34,.59,.68,-71.19,-70.52);
      mesh.deco('painted',x-.54,x+.54,1.55,2.91,-62.14,-61.24,{tint:wood,skip:'pz'});
    }
    for(let x=-108;x<-96;x+=2.5)for(const y of [3.6,7.55])mesh.deco('painted',x,x+.145,y,y+.24,-92,-61,{tint:teal,skip:'pz nz'});
    for(let z=-91;z<-62;z+=3.8)mesh.deco('metal',-113.8,-95.2,8.01,8.038,z,z+.04);
    for(const z of [-90,-81,-69]){
      const tank=new THREE.CylinderGeometry(1.14,1.14,2.2,16);
      mesh.deco('concrete',-113.1,-110.9,8,8.24,z-.95,z-.55,{skip:'ny py'});mesh.deco('concrete',-113.1,-110.9,8,8.24,z+.55,z+.95,{skip:'ny py'});
      mesh.mesh('metal',tank,-112,9.32,z,0,{shade:.84,solid:true});tank.dispose();
      for(const y of [8.26,9.57,10.36]) {
        const ring=new THREE.TorusGeometry(1.14,.045,5,18).rotateX(Math.PI/2);
        mesh.mesh('rust',ring,-112,y,z,0,{shade:.94});ring.dispose();
      }
    }
    // 屋頂逃生梯望出去是工場職員宿舍。窗格與陽台分層，保留獵犬飛越的巷口。
    for(const [row,y] of [[0,4.24],[1,7.51]]) {
      mesh.deco('metal',-89.08,-87.97,y-.15,y,-76.21,-62.14);
      mesh.deco('paint2',-89.14,-89.06,y-.24,y,-76.24,-62.14);
      mesh.deco('metal',-89.12,-89.04,y+.95,y+1.01,-76.19,-62.14);
      for(let i=0;i<5;i++) {
        const z=-74.72+i*2.72;
        mesh.deco('void',-88.055,-87.98,y+.09,y+2.44,z-1.04,z+1.04);
        for(const side of [-1,1]) {
          const l=z+.49*side,lit= row ? i===0||i===3 : i===1||i===4;
          const color=side===1?[.33,.245,.17]:[.23,.16,.12];
          mesh.deco(lit?'warm':'glass',-88.09,-88.061,y+.15,y+2.35,l-.45,l+.45,{tint:lit?color:[.26,.36,.42]});
          for(const off of [-.34,-.12,.17,.31])if(lit)
            mesh.deco('warm',-88.092,-88.091,y+1.01,y+2.34,l+off,l+off+.045,{tint:[.19,.135,.085]});
        }
        for(const dz of [-1,0,1])mesh.deco('metal',-88.129,-88.09,y+.07,y+2.41,z+dz-.036,z+dz+.036);
        mesh.deco('metal',-88.127,-88.09,y+1,y+1.058,z-1,z+1);
        mesh.deco('metal',-88.54,-87.97,y+2.43,y+2.51,z-1.12,z+1.12);
        mesh.deco('painted',-89.09,-88.975,y+.06,y+.61,z-1.35,z+1.35,{tint:[.34,.45,.5]});
        for(let k=-1;k<=1;k++)mesh.deco('metal',-89.095,-89.041,y,y+.99,z+k*1.35,z+k*1.35+.042);
        if(i%3===row) {
          mesh.deco('paint2',-88.65,-88.2,y+.03,y+.81,z+.13,z+1.21);
          const fan=new THREE.CylinderGeometry(.295,.295,.04,12).rotateZ(Math.PI/2);
          mesh.mesh('void',fan,-88.665,y+.42,z+.56);fan.dispose();
          for(let j=-2;j<=2;j++)mesh.deco('metal',-88.71,-88.69,y+.41+j*.098,y+.435+j*.098,z+.24,z+.89);
        }
      }
    }
    mesh.deco('metal',-88.53,-87.93,10.84,11.08,-76.5,-62);
    for(const x of [-112.85,-109.15,-105.48,-101.44,-97.52]) {
      mesh.deco('metal',x-.085,x+.085,8.23,13.94,-61.16,-60.99);
      mesh.deco('metal',x-.085,x+.085,12.55,12.63,-61.96,-61);
    }
    // 北面是相鄰廠房的高窗。鋼窗和排風口立在外牆前，雨簷下有檢修線路。
    mesh.deco('metal',-113.4,-95.15,12.6,12.72,-62.01,-61.01);
    mesh.deco('rust',-113.47,-95.1,12.49,12.69,-62.07,-61.98);
    for(const x of [-111,-107.3,-103.46,-99.5,-96.3]){
      const wide=x< -97?1.49:.87;
      mesh.deco('metal',x-wide,x+wide,9.56,12,-61.09,-60.99);
      mesh.deco('paint2',x-wide-.08,x+wide+.08,9.45,9.57,-61.32,-61.02);
      for(let j=0;j<4;j++)for(let t=0;t<3;t++){
        const a=x-wide+.062+wide*.49*j,bright=x===-107.3||x===-99.5;
        mesh.deco(bright?'warm':'carGlass',a,a+wide*.49-.068,9.68+t*.77,10.37+t*.77,-61.112,-61.091,
          {tint:bright?[.13+t*.064,.12+t*.049,.094+t*.037]:[.42,.56,.64],skip:'px nx py ny pz'});
      }
      if(x===-103.46||x===-96.3){
        mesh.deco('void',x-.55,x+.55,10.23,11.46,-61.27,-61.115);
        for(let j=0;j<9;j++)mesh.deco('metal',x-.56,x+.56,10.25+j*.132,10.301+j*.132,-61.4,-61.24);
      }
    }
    for(const y of [9,9.18,13.5])mesh.deco('metal',-114,-95.14,y,y+.071,-61.25,-61.14);
    for(const i of [0,1,2]){
      const cable=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-95.1,13.8,-61.38-i*.19),
        new THREE.Vector3(-91.6,10.1+i*.35,-66.8),new THREE.Vector3(-88.14,13.7,-71.3+i*.21));
      const wire=new THREE.TubeGeometry(cable,12,.021,4,false);
      mesh.mesh('void',wire,0,0,0);wire.dispose();
    }
    for(const u of [-95.18,-88.14]){
      const z=u<-92?-61.38:-71.1;
      mesh.deco('metal',u-.065,u+.065,8.1,14.28,z-.065,z+.065);
      mesh.deco('metal',u-.09,u+.09,13.6,13.7,z-.56,z+.56);
      mesh.deco('lamp',u-.085,u+.085,14.29,14.44,z-.085,z+.085,{tint:[1.62,.04,.013]});
    }
    ventilate=smokeControl(details,mesh,mats,alarm);
    for(const m of mesh.build(details))m.castShadow=m.name==='lvl-carPaint';
  }
  details.visible=false;
  return {tick(p,s={},dt=0){
    details.visible=p.y>-.85&&p.x< -84&&p.z< -52;
    if(details.visible&&!details.children.length)dress();
    if(details.visible)ventilate(p,!!s.reliefVented,dt);
    else alarm.i=0;
  },hide(){details.visible=false;alarm.i=0;}};
}

// 共用工場的材質桶。只有兩個轉子、控制燈列和電弧光獨立，地下與遠景不更新。
function smokeControl(root,b,mats,alarm) {
  const blue=[.11,.23,.28],orange=[1.08,.34,.057],silver=[.67,.72,.69];
  const rotors=[],lights=new THREE.Group(),ember=new THREE.Group();
  root.add(lights,ember);
  const indicators=new Builder(mats),heat=new Builder(mats);
  const face=(x,h,w,d,tint=blue,z=-77.89)=>b.deco('painted',x-w/2,x+w/2,h-d/2,h+d/2,z-.04,z+.04,{tint});
  const bake=(B,g)=>{for(const m of B.build(g))m.castShadow=false;};
  const x0=-111.84;
  // 兩組皮帶式抽風機，固定護網與風葉分開以免轉動時產生閃爍。
  b.deco('corr',-113.57,-110.11,4.87,7.79,-77.82,-77.6);
  for(const side of [-1,1]){
    const x=x0+side*.82,y=6.5,rotor=new THREE.Group();
    rotor.position.set(x,y,-78.038);rotors.push(rotor);root.add(rotor);
    const blades=new Builder(mats);
    face(x,y,1.57,1.58);
    const drum=new THREE.CylinderGeometry(.715,.715,.11,24).rotateX(Math.PI/2);
    b.mesh('void',drum,x,y,-77.962);drum.dispose();
    const rim=new THREE.TorusGeometry(.702,.04,5,26);
    b.mesh('metal',rim,x,y,-78.062);rim.dispose();
    for(let i=0;i<7;i++){
      const blade=new THREE.BoxGeometry(.16,.48,.042).rotateY(.27).translate(.08,.39,0).rotateZ(i*2*Math.PI/7);
      blades.mesh('painted',blade,0,0,0,0,{tint:silver,shade:1});blade.dispose();
    }
    bake(blades,rotor);
    const axle=new THREE.CylinderGeometry(.141,.141,.13,12).rotateX(Math.PI/2);
    b.mesh('metal',axle,x,y,-78.103);axle.dispose();
    for(let j=-3;j<=3;j++){
      const d=Math.sqrt(.482-j*j*.0289);
      b.deco('metal',x-d,x+d,y+j*.17-.013,y+j*.17+.013,-78.13,-78.106);
    }
    for(const i of [-1,1])for(const j of [-1,1])face(x+i*.718,y+j*.71,.052,.052,silver,-77.948);
    b.deco('metal',x-.03,x+.03,4.27,5.8,-77.97,-77.86);
  }
  face(x0,5.21,2.85,.82);
  for(let j=-2;j<=2;j++){
    const x=x0+j*.53;
    face(x,5.24,.456,.61,[.041,.065,.077],-77.98);
    face(x,5.27,.12,.22,silver,-78.046);
    face(x,5.2,.21,.086,orange,-78.099);
    indicators.deco('lamp',x-.15,x+.15,5.39,5.475,-78.055,-78.028);
  }
  bake(indicators,lights);
  const status=lights.children[0].material.clone();
  lights.children[0].material=status;
  signAtlas(root,[['西工場　排煙制御盤',x0,7.53,-77.961,Math.PI,2.62]]);
  // 兩層破裂的配線箱在原本工場爆點背後。火光來自同一個聲光事件。
  b.deco('metal',-95.74,-95.3,.19,2.32,-85.14,-83.65);
  b.deco('void',-95.81,-95.72,.38,2.19,-85.04,-83.75);
  for(let j=0;j<5;j++){
    const z=-84.94+j*.27;
    b.deco('metal',-95.86,-95.77,.52,1.97,z,z+.057);
    b.deco('rust',-95.92,-95.81,.9,1.21,z-.02,z+.12);
    heat.deco('lamp',-95.936,-95.912,.91,1.22+j%3*.15,z,z+.062,{tint:[2.3,.217,.037]});
    const wire=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-95.88,1.45,z),
      new THREE.Vector3(-96.37,1.1,z-.13),new THREE.Vector3(-96.53-j*.11,.039,z+.04));
    const g=new THREE.TubeGeometry(wire,6,.021,4);
    b.mesh('void',g,0,0,0);g.dispose();
  }
  bake(heat,ember);
  let time=0;
  return (p,on,dt)=>{
    ember.visible=!on&&p.y<4;
    const near=p.x<-106&&p.z>-89&&p.z<-74&&p.y>.15&&p.y<8;
    alarm.i=near?(on?7:8+4*Math.sin(time*6)):0;
    lights.visible=near;
    rotors[0].visible=rotors[1].visible=near;
    if(!near)return;
    time+=dt;alarm.c=on?0x59fdd2:0xff682d;
    status.color.setHex(alarm.c);status.emissive?.setHex(alarm.c);
    if(on)for(const r of rotors)r.rotation.z-=dt*4.7;
  };
}
