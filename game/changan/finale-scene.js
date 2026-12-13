import * as T from 'three';
import { paint } from './environment.js';
import { autograph } from './handwriting.js';

const {sin,cos,PI}=Math,tau=PI*2,both=[-1,1];
const dark=0x563524,cedar=0xb96a39,oak=0xdaad71,bronze=0xaf7135,gold=0xf1c37b,red=0xb82f1d;
const ease=T.MathUtils.smoothstep;

function curve(s,points,r,color,parent=s.root){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const mat=new T.MeshStandardMaterial({color,map:s.mats.cloth.map,roughness:.67});
  return s.item(new T.TubeGeometry(path,points.length*5,r,7),mat,0,0,0,parent);
}

// Eight lobes, paired birds and the two uncoupled ribbons are the same
// story design as the warehouse silk. The rubbing records the open joint.
function mirrorArt(s,birds,rubbing=false){
  const motif=birds(rubbing?'#312f2f':'#36504a',rubbing?'#efd9ad':'#ffce7b');
  const map=paint(768,768,c=>{
    c.translate(384,384);
    c.fillStyle=rubbing?'#f9ddae':'#e2af68';c.fillRect(-384,-384,768,768);
    c.beginPath();
    for(let j=0;j<=256;j++){
      const a=tau*j/256,r=341-23*cos(8*a);
      c.lineTo(r*cos(a),r*sin(a));
    }
    c.fillStyle=rubbing?'#393432':'#80552a';c.fill();
    c.lineWidth=7;c.strokeStyle=rubbing?'#dcc191':'#ffd995';c.stroke();
    for(let j=0;j<8;j++){
      c.rotate(PI/4);
      c.lineWidth=4;
      c.stroke(new Path2D('M0 -317 Q17 -290 65 -317 Q125 -355 138 -305 Q145 -268 110 -278 Q87 -287 100 -302 Q114 -317 121 -299 M63 -298 Q36 -298 29 -280'));
    }
    c.save();c.beginPath();c.arc(0,0,283,0,tau);c.clip();
    c.drawImage(motif.image,-305,-457.5,610,915);
    c.restore();c.stroke();
    c.lineWidth=7;c.strokeStyle=rubbing?'#f1dbaf':'#f4c980';
    c.stroke(new Path2D('M-11 164 C-116 110 -21 54 -36 106 C-42 129 -61 121 -55 111 M11 164 C116 110 21 54 36 106 C42 129 61 121 55 111'));
    for(let i=0;i<32000;i++){
      c.fillStyle=i%3?rubbing?'#fcd8a338':'#5c917266':'#3a201942';
      c.fillRect(s.rng()*768-384,s.rng()*768-384,s.rng()*4+.2,s.rng()*4+.2);
    }
  });
  map.anisotropy=4;motif.dispose();return map;
}

function bronzeMirror(s,birds){
  const plate=s.group(0,0,0),shape=new T.Shape();
  for(let j=0;j<=128;j++){
    const a=tau*j/128,r=.199-.0125*cos(8*a);
    if(j)shape.lineTo(r*cos(a),r*sin(a));
    else shape.moveTo(r,0);
  }
  const base=new T.ExtrudeGeometry(shape,{depth:.014,bevelSize:.003,bevelThickness:.003,bevelSegments:2});
  const mat=s.metal.clone();mat.color.setHex(0xbc8541);
  s.item(base,mat,0,0,-.017,plate);
  const art=mirrorArt(s,birds),face=new T.ShapeGeometry(shape);
  const {position:p,uv}=face.attributes;
  for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/.426,.5+p.getY(i)/.426);
  s.item(face,new T.MeshStandardMaterial({map:art,bumpMap:art,bumpScale:.0016,
    emissiveMap:art,emissive:0x886136,metalness:.23,roughness:.35}),0,0,.0006,plate);
  s.oval(0,0,.004,.022,.023,.028,gold,s.metal,plate);
  s.loop(0,0,.006,.029,.003,gold,'z',plate);
  return plate;
}

function receipt(s,point){
  const {box,metal,rod,oval,mats}=s;
  box(-8.28,.937,24.54,.453,.147,1.431,dark);
  box(-8.28,1.012,24.54,.505,.042,1.498,cedar);
  box(-8.036,1.017,24.54,.019,.008,1.491,gold,metal);
  box(-8.27,1.042,24.54,.464,.014,.842,0x6e2118,mats.cloth);
  const makeSheet=signed=>{
    const map=paint(998,690,c=>{
      const fade=c.createLinearGradient(0,0,998,0);
      for(const [u,v] of [[0,'#936239'],[.11,'#e4bd85'],[.6,'#ffefc5'],[1,'#cc9653']])fade.addColorStop(u,v);
      c.fillStyle=fade;c.fillRect(0,0,998,690);
      c.strokeStyle='#ad634979';c.lineWidth=2;
      c.strokeRect(42,49,914,593);
      for(let i=0;i<5;i++)c.strokeRect(42+152*i,49,152,593);
      c.fillStyle='#271817';c.font='77px Clerk,serif';c.textAlign='center';c.textBaseline='middle';
      const lines=signed?['天寶元年','取鏡的是我','西市無人','允我作抵']:['天寶元年','取鏡人','留抵西市'];
      lines.forEach((v,i)=>[...v].forEach((ch,j)=>c.fillText(ch,878-152*i+2*cos(j*3),116+92*j)));
      if(signed){
        autograph(c,268,221,119,true);
        c.lineWidth=4;c.strokeStyle='#a5301f8c';
        for(let i=2;i<17;i++){
          c.beginPath();c.ellipse(117,511,i*3.68,i*5.3,.27,.1*i,6.08+.1*i);c.stroke();
        }
      }
      for(let j=0;j<9000;j++){
        c.fillStyle=j%3?'#98633b1f':'#e6d6ae56';
        c.fillRect(s.rng()*998,s.rng()*690,1+9*s.rng(),.46+s.rng());
      }
    });
    map.anisotropy=4;return map;
  };
  const sheets=[makeSheet(false),makeSheet(true)];
  const mat=new T.MeshStandardMaterial({map:sheets[0],roughness:.73,emissive:0x302015});
  const page=new T.PlaneGeometry(.591,.409,39,7);
  const pos=page.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,.0014*sin(pos.getX(i)*61)+.019*(pos.getX(i)/.296)**12);
  page.computeVertexNormals();
  s.item(page.rotateX(-PI/2).rotateY(PI/2),mat,-8.273,1.052,24.543);
  for(const d of both){
    const z=24.543+.306*d;
    rod([-8.477,1.076,z],[-8.069,1.076,z],.028,0xf6deb7,s.plain);
    for(const a of both)rod([-8.273+a*.202,1.076,z],[-8.273+a*.237,1.076,z],.018,bronze,metal);
  }
  oval(-8.283,1.067,24.034,.139,.031,.113,0x282c2c);
  oval(-8.283,1.092,24.034,.103,.012,.083,0x110f0e,metal);
  rod([-8.421,1.068,24.935],[-8.158,1.068,24.954],.012,oak);
  rod([-8.179,1.068,24.952],[-8.146,1.068,24.955],.013,dark,metal);
  oval(-8.127,1.068,24.956,.03,.009,.009,0xe2bc8c);
  oval(-8.101,1.067,24.957,.015,.004,.005,0x221816);
  s.lamp(-8.338,1.161,25.153,1.12);
  const glimmer=point(s,-8.085,1.386,25.038,0xffb24d,1.718);
  s.ticks.push((t,r)=>{
    glimmer.intensity=.31+.029*sin(t*7);
    mat.map=sheets[r.signed?1:0];
  });
}

function rubbingWindow(s,{birds,point}){
  const x=-8.582,y=1.939,z=24.546;
  const {box,rod,oval,loop,mats,metal,glow}=s;
  box(x-.076,y,z,.141,1.118,2.616,dark);
  const lamp=paint(1024,448,c=>{
    const sun=c.createRadialGradient(503,224,52,527,201,621);
    for(const [u,k] of [[0,'#ffde8b'],[.58,'#d7944b'],[1,'#623722']])sun.addColorStop(u,k);
    c.fillStyle=sun;c.fillRect(0,0,1024,448);
    for(let i=0;i<11000;i++){
      c.fillStyle=i%3?'#4f25182b':'#ffefb02b';
      c.fillRect(s.rng()*1024,s.rng()*448,17*s.rng(),.73+s.rng());
    }
  });
  s.item(new T.PlaneGeometry(2.54,1.02).rotateY(PI/2),new T.MeshBasicMaterial({map:lamp}),x,y,z);
  for(const d of both){
    box(x+.026,y+.548*d,z,.172,.082,2.7,cedar);
    box(x+.047,y+.474*d,z,.051,.032,2.54,dark);
    for(const dx of [.541,.59,.769,1.132,1.268])
      box(x+.031,y,z+dx*d,.082,1.027,.041,dx===.541?cedar:dark);
    for(const dy of [-.31,0,.31]){
      const v=y+dy,u=z+d*.945;
      for(const k of both)for(const a of both)
        rod([x+.021,v+k*.146,u],[x+.021,v,u+a*.161],.012,cedar);
      loop(x+.032,v,u,.067,.006,gold,'x');
    }
    for(const j of both)oval(x+.081,y+.469*d,z+.564*j,.017,.025,.024,gold,metal);
  }
  const ink=mirrorArt(s,birds,true),sheet=new T.PlaneGeometry(.831,.831,23,19);
  const {position:p}=sheet.attributes;
  for(let i=0;i<p.count;i++)p.setZ(i,.005*sin(p.getX(i)*52)+.003*sin(p.getY(i)*19));
  sheet.computeVertexNormals();
  const paper=s.item(sheet.rotateY(PI/2),new T.MeshStandardMaterial({map:ink,
    roughness:.96,emissive:0xac7e50,emissiveMap:ink}),x+.058,y-.012,z);
  paper.rotation.x=-.045;
  for(const d of both){
    box(x+.08,y+.403,z+d*.295,.024,.074,.038,bronze,metal);
    oval(x+.095,y+.402,z+d*.295,.011,.014,.014,gold,metal);
    const center=z+d*.389;
    rod([x+.063,y-.357,center],[x+.135,y-.326,center],.014,bronze,metal);
  }
  const line=s.item(new T.PlaneGeometry(.047,.008),new T.MeshBasicMaterial({color:0xffd88a}),x+.066,y-.19,z-.008);
  line.rotation.y=PI/2;
  const pins=glow(x+.155,y-.187,z,.37,0xffdb80,.36);
  const light=point(s,x+.495,1.923,z,0xffcc83,2.59);
  const mirror=bronzeMirror(s,birds);
  mirror.position.set(x+.242,1.377,z+.508);mirror.rotation.set(-.235,1.45,0,'YXZ');
  for(const d of both){
    box(x+.259,1.165,z+.508+.103*d,.157,.274,.033,cedar);
    box(x+.299,1.244,z+.508+.103*d,.092,.076,.036,bronze,metal);
  }
  const knots=[];
  for(const d of both){
    const ball=s.group(-8.276,1.58,z+d*.235);knots.push(ball);
    for(const a of both){
      curve(s,[[.002,0,0],[.011,.025,.057*a],[0,.003,.084*a],[-.021,-.026,.058*a],[0,.004,0]],.009,0xe9b668,ball);
      curve(s,[[0,0,0],[.011,.045,.021*a],[0,.081,0],[-.02,.045,-.021*a],[.011,0,0]],.008,0x2ababd,ball);
    }
    oval(.013,0,0,.025,.025,.022,gold,metal,ball);
    for(let n=0;n<15;n++){
      const u=n*tau/15;
      rod([0,-.012,0],[.021*sin(u),-.154+.012*sin(4*u),.025*cos(u)],.004,n%5?0x2ba0b5:gold,mats.cloth,ball);
    }
    loop(0,-.036,0,.014,.005,gold,'y',ball);
    const line=curve(s,[[x+.138,y-.326,z+.389*d],[-8.378,1.584,z+.315*d],[-8.278,1.58,z+.235*d]],.0078,0x42bfcc);
    line.position.set(x+.138,0,z+.389*d);line.geometry.translate(-line.position.x,0,-line.position.z);
    ball.userData.line=line;
  }
  let close=0;
  s.ticks.push((t,r)=>{
    const joined=r.thread==='knot';
    close+=((r.memory?1:0)-close)*(s.fresh?1:.087);
    line.visible=!r.rubbed;
    light.intensity=.64+.05*sin(5.1*t);
    pins.material.opacity=r.rubbed?.82+.14*sin(3.4*t):.023;
    paper.material.emissiveIntensity=r.rubbed?1.26:.64;
    for(let i=0;i<2;i++){
      const ball=knots[i],d=both[i],line=ball.userData.line;
      ball.visible=line.visible=joined;
      line.scale.z=1+1.24*close-.054*sin(1.59*t+i);
      ball.position.z=z+d*(.389-.154*line.scale.z);
      ball.rotation.x=.088*sin(2.9*t+d);
    }
  });
}

// The recorder can only be seen in the reflected studio. Light rows on the
// well water react to the playback; nothing modern sits on the timber rim.
function recorder(s,{point,waterDesk}){
  waterDesk(s,21,.593,-29,.49,()=>true,c=>{
    c.translate(306,312);c.rotate(-.263);
    c.shadowBlur=17;c.shadowOffsetX=12;c.shadowOffsetY=9;c.shadowColor='#0d1827';
    c.fillStyle='#12171b';c.beginPath();c.roundRect(-44,-126,99,246,13);c.fill();c.shadowBlur=0;
    c.shadowColor='transparent';c.lineWidth=3;c.strokeStyle='#85949a';c.stroke();
    c.fillStyle='#9dc6cc';c.fillRect(-32,-56,76,48);
    c.fillStyle='#102530';
    for(let i=0;i<22;i++){
      const h=1+18*Math.abs(sin(i*3.65)*cos(.15*i));
      c.fillRect(-28+3*i,-32-h,2,2*h);
    }
    for(let j=0;j<9;j++)for(let i=0;i<14;i++){
      c.fillStyle='#75818b';c.fillRect(-34+i*5.7,-114+j*4.8,2.9,2.4);
    }
    for(let j=0;j<4;j++){
      c.fillStyle=['#8496a1','#3f4d5d','#8d5152','#ff512c'][j];
      c.beginPath();c.arc(4,51,37-9*j,0,tau);c.fill();
    }
  });
  const lights=point(s,21,.99,-29,0x79e0ff,3.33);
  const shine=s.glow(21,.785,-29,1.29,0x46ddff,.17);
  const geometry=new T.TorusGeometry(.445,.0037,4,64).rotateX(-PI/2);
  const ripples=[0,.5].map(()=>s.item(geometry,new T.MeshBasicMaterial({
    color:0x70c8df,transparent:true,depthWrite:false}),21,.599,-29));
  s.ticks.push((t,r)=>{
    const beat=.61+.37*sin(7.42*t)*cos(11*t);
    lights.intensity=.283+beat*.14;shine.material.opacity=.16*beat;
    for(let i=0;i<2;i++){
      const u=(t*.71+i*.5)%1;
      ripples[i].scale.setScalar(.22+.78*u);
      ripples[i].material.opacity=(r.thread==='tape'?.43:.13)*sin(PI*u);
    }
  });
}

function handprint(s){
  const tex=paint(256,384,c=>{
    c.fillStyle='#edbc7b';c.translate(122,218);
    c.beginPath();c.ellipse(0,8,76,84,.07,0,tau);c.fill();
    for(let i=0;i<5;i++){
      c.save();c.translate([82,57,20,-20,-55][i],[-16,-99,-115,-109,-88][i]);
      c.rotate([.64,.19,.06,-.085,-.219][i]);
      c.beginPath();c.ellipse(0,0,i?15:22,[59,76,84,78,60][i],0,0,tau);c.fill();c.restore();
    }
    c.globalCompositeOperation='destination-out';
    for(let i=0;i<6500;i++)c.fillRect(s.rng()*250-125,s.rng()*387-222,.8+s.rng()*2,s.rng()*2);
  });
  return tex;
}
function gateRibbons(s,{point,birds}){
  const silk=birds('#922513','#e1ad65'),palm=handprint(s);
  for(const d of both){
    const x=1.37*d,z=-49.372;
    const cloth=s.item(new T.PlaneGeometry(.945,3.301,23,52),new T.MeshStandardMaterial({
      map:silk,emissiveMap:silk,emissive:0x883b2b,side:T.DoubleSide,roughness:.58}),x,4.04,z);
    const print=s.item(new T.PlaneGeometry(.321,.421),new T.MeshBasicMaterial({
      map:palm,transparent:true,opacity:.84,depthWrite:false}),x,2.308,z+.082);
    print.scale.x=-d;print.material.side=T.DoubleSide;
    const {uv,position:p}=cloth.geometry.attributes;
    const fire=s.glow(x,2.242,z+.187,1.81,0xff922f,.56);
    const light=point(s,x,1.74,z+.82,0xff8634,4.69);
    s.box(x,.21,z,.514,.425,.474,dark);
    s.lamp(x,.579,z,1.48);
    s.ticks.push((t,r)=>{
      const phase=2.41*t+d;
      for(let j=0;j<p.count;j++){
        const u=uv.getX(j)-.5,v=1-uv.getY(j);
        p.setXYZ(j,.943*u+v*v*.105*sin(phase+5*v),-v*3.297+.071*v*v*sin(12*u),
          .047*sin(17*u+2*v)+.021*sin(phase+27*u)+v*v*.202*cos(phase+6*v+u));
      }
      p.needsUpdate=true;cloth.geometry.computeVertexNormals();
      print.position.x=x+.034*sin(phase+2.6);
      print.rotation.z=.16*d;
      fire.material.opacity=.23+.08*sin(phase);
      light.intensity=r.memory?2.07+.14*sin(6*t):.528;
    });
  }
  s.solid(0,-49.374,3.92,.48,3.18);
}

// Six neighbours are seen only as shadows in the same bolt of silk.
// Their differing head angles and grips keep the silhouettes legible when
// the folds relax in succession. The stitched cuff belongs to Lu Qi.
function wovenSilk(s){
  const tex=paint(336,1408,c=>{
    const glow=c.createRadialGradient(168,761,26,172,785,657);
    for(const [u,k] of [[0,'#ffd883'],[.25,'#ff993e'],[.53,'#c73a1e'],[.83,'#871e14'],[1,'#501418']])
      glow.addColorStop(u,k);
    c.fillStyle=glow;c.fillRect(0,0,336,1408);
    c.strokeStyle='#e99b4e';c.lineWidth=3;
    for(const x of [9,19])c.strokeRect(x,30,336-2*x,1345);
    for(let j=0;j<64;j++){
      const y=59+j*21;
      c.fillStyle='#f6c487a8';c.fillRect(25,y,4,8);c.fillRect(307,y,4,8);
    }
    for(const y of [168,340,1249]){
      c.save();c.translate(168,y);
      for(let k=0;k<8;k++){
        c.rotate(PI/4);
        c.stroke(new Path2D('M0 16Q50 56 0 75Q-50 56 0 16M-20 66Q0 91 20 66'));
      }
      c.restore();
    }
    for(let i=0;i<1408;i+=2){c.fillStyle=i%4?'#64121422':'#ffd79126';c.fillRect(0,i,336,1);}
    for(let j=0;j<168;j++){
      const x=2*j;c.fillStyle=j%3?'#fed57e11':'#37101029';c.fillRect(x,0,1,1408);
    }
    for(let j=0;j<3700;j++){
      c.fillStyle=j%3?'#3c0d1141':'#ffc18333';c.fillRect(s.rng()*336,s.rng()*1408,.8,s.rng()*12);
    }
  });
  tex.anisotropy=4;return tex;
}

function wovenShadow(index){
  return paint(336,1408,c=>{
    c.save();c.translate(168,920);
    const tilt=[.089,-.185,.073,.177,-.096,-.054][index];
    c.scale(index<3?1:-1,[1.06,.94,1.23,1.07,.914,1.044][index]);
    c.transform(1,0,tilt*.43,1,0,0);
    c.fillStyle='#340f19';c.strokeStyle='#421218';c.filter='blur(3px)';
    c.beginPath();c.ellipse(-49,339,28,189,.072,0,tau);c.fill();
    c.beginPath();c.ellipse(53,330,29,211,-.11,0,tau);c.fill();
    c.fill(new Path2D('M-109 216 Q-87 89 -54 3 L-84 -143 Q-84 -166 -21 -187 L-18 -218 L26 -212 L29 -184 Q98 -158 81 -131 L54 -4 Q68 33 82 144 L104 193 Q24 247 -109 216'));
    c.save();c.translate(0,-231);c.rotate(tilt);
    c.fill(new Path2D('M-38 -17 Q-34 -61 0 -55 Q43 -57 44 -12 L41 2 L48 17 L42 20 Q40 51 24 51 Q-17 52 -31 20 Z'));
    c.fill(new Path2D('M-36 -11 Q-66 -41 -30 -37 Q-61 -53 -19 -49 L3 -22 Q-55 9 -54 78 Q-73 53 -36 -11'));
    c.restore();
    c.lineWidth=47;c.lineCap='round';c.lineJoin='round';c.beginPath();
    const hand=8+index%3*11;
    c.moveTo(-56,-134);c.lineTo(-101,-66);c.lineTo(-22,-hand);
    c.moveTo(60,-134);c.lineTo(91,-66);c.lineTo(147,-hand);
    c.stroke();
    c.filter='none';c.lineWidth=3;c.strokeStyle='#b8502b';
    c.stroke(new Path2D('M-29 -184 Q7 -161 28 -184M-48 1Q0 11 45 3M-46 8Q0 18 47 10'));
    if(index===2){
      c.save();c.translate(-49,-53);c.rotate(-.53);
      c.fillStyle='#c68648';c.fillRect(-11,-18,31,49);
      c.strokeStyle='#592418';c.strokeRect(-6,-13,21,39);c.restore();
    }
    c.restore();
  });
}

function sixFolds(s){
  const {rod,box,metal,glow}=s;
  const z=-49.516,silk=wovenSilk(s);
  rod([-2.87,3.97,z],[2.87,3.97,z],.073,cedar);
  for(const d of both){
    box(d*2.721,2.042,z,.128,4.08,.121,dark);
    for(const h of [.191,1.539,3.808,3.967])box(d*2.721,h,z,.193,.083,.179,bronze,metal);
  }
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.873;
    const mat=new T.MeshStandardMaterial({map:silk,emissiveMap:silk,emissive:0xffc192,
      side:T.DoubleSide,roughness:.63});
    const panel=s.item(new T.PlaneGeometry(.883,3.569,26,40),mat,x,3.941,z);
    panel.castShadow=false;
    const shadow=s.item(panel.geometry,new T.MeshBasicMaterial({map:wovenShadow(i),transparent:true,
      side:T.DoubleSide,depthWrite:false,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),x,3.941,z);
    shadow.visible=false;
    const {uv,position:p}=panel.geometry.attributes;
    const wake=glow(x,1.66,z+.27,1.6,0xffb655,.083);
    const spark=glow(x,1.597,z+.37,.62,0xffd97b,.31);
    for(let j=-1;j<=1;j++)s.loop(x+j*.261,3.948,z,.088,.011,gold,'x');
    let open=0;
    s.ticks.push((t,r)=>{
      const fold=r.fold||0,next=fold===i;
      const target=fold>i||r.chime?1:0;
      open+=(target-open)*(s.fresh?1:.097);
      const wind=sin(2.4*t+i);
      const k=ease(open,0,1);
      const amount=.33+.684*k;
      shadow.visible=k>.449;
      shadow.material.opacity=.93*ease(k,.448,.969);
      const breath=.72+.18*cos(2.76*t+i*(1-k));
      mat.emissiveIntensity=k*(r.chime?.59:.91)*breath+(1-k)*(next?.294+.107*wind:.086);
      wake.material.opacity=.047+.041*wind+.117*k+.22*sin(PI*k);
      spark.material.opacity=next?.39+.145*wind:.035+.54*sin(PI*k);
      for(let j=0;j<p.count;j++){
        const u=uv.getX(j)-.5,v=1-uv.getY(j),a=v*3.81;
        const gather=ease(v,0,.26);
        const width=1+(amount-1)*gather;
        p.setXYZ(j,.886*u*width+.031*wind*v*v,
          -3.615*v+.124*v*v*sin(7*u+2*v+t*.9+i)-.037*v*cos(u*4),
          (.056+.139*(1-k))*sin(18.86*u-.58*cos(a+t)+.473*i)*gather+
          v*.09*sin(a+2*t+i)+.112*k*ease(v,.285,.513)*ease(1-v,.19,.37));
      }
      p.needsUpdate=true;panel.geometry.computeVertexNormals();
    });
  }
  s.solid(0,z,5.384,.46,4.1);
}

// The hanging metal disc and the market drum respond in different ways.
// Both are props for the memory. Only one strike is still being held back.
function percussion(s,{point},chapter){
  const {group,metal,box,oval,rod,loop,mats}=s;
  const z=-48.773,y=3.041;
  const gong=group(0,y,z);
  const turned=new T.LatheGeometry([[0,-.097],[.053,-.092],[.084,-.04],[.117,-.01],
    [.234,-.002],[.313,-.016],[.341,-.044],[.349,-.056],[.358,-.056],[.358,.036],
    [.335,.023],[.233,.02],[.104,.035],[.069,.088],[0,.118]].map(p=>new T.Vector2(...p)),60);
  const bronzePlate=s.metal.clone();bronzePlate.color.setHex(0xd29b49);bronzePlate.roughness=.318;
  s.item(turned.rotateX(PI/2),bronzePlate,0,0,0,gong);
  for(const r of [.104,.119,.212,.319,.348])loop(0,0,.023,r,.005,gold,'z',gong);
  for(let i=0;i<36;i++){
    const a=tau*i/36;
    oval(.294*cos(a),.294*sin(a),.033,.009,.009,.005,gold,metal,gong);
  }
  for(const d of both){
    curve(s,[[d*.168,.285,0],[d*.191,.374,.014],[d*.277,.879,.011],[d*.411,1.139,0]],.017,0x78261b,gong);
    loop(.166*d,.301,0,.031,.011,gold,'x',gong);
  }
  const cord=group(0,0,.139,gong);
  for(const d of both){
    curve(s,[[d*.349,.118,-.148],[d*.306,.103,-.031],[d*.157,.088,-.019],[d*.036,-.009,0]],.029,red,cord);
    curve(s,[[0,0,0],[d*.059,-.039,.017],[d*.121,-.127,.04],[d*.103,-.148,.016],[.013*d,-.086,-.005],[0,.011,.011]],.019,0xd23c1d,cord);
    curve(s,[[0,0,0],[d*.04,-.131,.013],[d*.008,-.239,.02],[d*.059,-.348,-.011],[d*.047,-.402,.003]],.016,red,cord);
    for(let i=-3;i<=3;i++)
      rod([.047*d,-.395,.003],[.059*d+i*.006,-.537,.022*sin(i*4)],.0056,red,mats.cloth,cord);
    loop(.047*d,-.399,.003,.019,.005,gold,'y',cord);
  }
  oval(0,0,.007,.055,.046,.031,0xd53112,mats.cloth,cord);
  const spark=s.glow(0,y,z+.264,1.28,0xffc363,.12);
  const top=point(s,.27,y+.42,z+.66,0xffc979,2.51);
  const waves=[0,.4,.8].map(()=>s.item(new T.TorusGeometry(.36,.004,5,76),
    new T.MeshBasicMaterial({color:0xffda84,depthWrite:false,transparent:true,blending:T.AdditiveBlending}),0,y,z+.29));
  let strike=null;
  s.ticks.push((t,r)=>{
    const sounding=chapter===5?r.chime:r.finale;
    if(s.fresh||!sounding)strike=null;
    if(sounding&&strike===null)strike=t;
    const age=strike===null?4:t-strike;
    const ring=Math.exp(-1.37*age);
    top.intensity=.79+.067*sin(2.2*t)+2*ring;
    gong.rotation.z=.036*sin(2*t)+.076*ring*sin(33*age);
    gong.rotation.x=.186*ring*sin(27*age);
    cord.rotation.z=.14*cos(3*t)+.18*ring*cos(22*age);
    spark.material.opacity=.093+.44*ring;
    for(let j=0;j<waves.length;j++){
      const wave=(age-.215*j)*.96;
      waves[j].visible=wave>0&&wave<1;
      waves[j].scale.setScalar(1+2.46*wave);
      waves[j].material.opacity=.41*sin(PI*wave)*(1-wave);
    }
    if(chapter===6){
      const fall=ease(age,.044,1.69);
      cord.position.y=sounding?-2.54*fall:0;
      cord.position.z=.14+.56*sin(PI*fall);
      cord.visible=!sounding||fall<.87;
    }
  });
}

function drum(s){
  const {box,rod,loop,mats,metal,oval}=s;
  const x=-3.34,z=-48.157,y=1.359;
  for(const sign of both){
    box(x+sign*.429,.074,z,.165,.148,1.085,dark);
    for(const a of both)rod([x+.41*sign,.06,z+a*.394],[x+sign*.354,1.219,z-a*.244],.075,cedar);
  }
  box(x,.302,z,.945,.109,.097,cedar);
  const shape=[[-.412,.407],[-.349,.424],[-.175,.473],[0,.487],[.175,.473],[.349,.424],[.412,.407]];
  const redWood=mats.wood.clone();redWood.color.setHex(0xa5301c);
  s.item(new T.LatheGeometry(shape.map(([h,r])=>new T.Vector2(r,h)),36).rotateX(PI/2),redWood,x,y,z);
  for(const d of both){
    loop(x,y,z+.396*d,.404,.021,bronze,'z');
    loop(x,y,z+.289*d,.444,.012,gold,'z');
    rod([x,y,z+.409*d],[x,y,z+.418*d],.399,0xebc78d,mats.plaster);
    for(let i=0;i<31;i++){
      const a=tau*i/31;
      oval(x+.372*sin(a),y+.372*cos(a),z+.417*d,.013,.013,.008,bronze,metal);
    }
  }
  const skin=paint(512,512,c=>{
    const g=c.createRadialGradient(248,237,21,256,256,239);
    g.addColorStop(0,'#bd8650');g.addColorStop(.53,'#f5d8a3');g.addColorStop(.84,'#dba772');g.addColorStop(1,'#aa7144');
    c.fillStyle=g;c.fillRect(0,0,512,512);
    c.strokeStyle='#8b451e';c.lineWidth=5;c.translate(256,256);
    for(let i=0;i<36;i++){
      c.rotate(tau/36);c.stroke(new Path2D('M-15 201L0 224 15 201'));
    }
    for(let k=0;k<18100;k++){
      c.fillStyle=k%3?'#84471f38':'#fff7c549';
      c.fillRect(512*s.rng()-256,512*s.rng()-256,1+2*s.rng(),1+2*s.rng());
    }
  });
  s.item(new T.CircleGeometry(.362,64),new T.MeshStandardMaterial({map:skin,
    emissive:0x735132,emissiveMap:skin,bumpMap:skin,bumpScale:.0009}),x,y,z+.424);
  s.solid(x,z,1.087,1.044,1.91);
}

function threshold(s,{point,birds,oilFlame},chapter){
  const {box,rod,oval,loop,mats,metal}=s;
  const z=-48.836;
  s.solid(0,z,1.94,.808,1.352);
  // Four trestles, gilt corner bindings and a ledge for the two receipts.
  for(const d of both){
    box(.772*d,.065,z,.193,.133,.803,dark);
    box(0,.613,z+d*.306,1.842,.182,.068,cedar);
    box(0,.555,z+d*.348,1.836,.02,.023,bronze,metal);
    for(const a of both){
      const x=d*.785,u=z+.268*a;
      box(x,.361,u,.132,.638,.127,cedar);
      for(const y of [.147,.213,.497,.633])box(x,y,u,.147,.036,.144,bronze,metal);
      rod([x,.393,u],[x-.196*d,.614,u],.034,dark);
    }
    box(.786*d,.289,z,.077,.077,.603,dark);
  }
  box(0,.701,z,1.973,.106,.781,dark);
  box(0,.764,z,1.928,.026,.766,cedar);
  box(0,.785,z,1.581,.018,.669,0x442126,mats.cloth);
  for(const d of both){
    box(.89*d,.762,z,.119,.042,.795,bronze,metal);
    box(0,.692,z+.391*d,1.938,.014,.013,gold,metal);
    for(let j=0;j<3;j++)oval(d*(.829+.054*j),.697,z+.4,.012,.013,.008,bronze,metal);
  }
  const mirror=bronzeMirror(s,birds);
  mirror.position.set(0,1.047,z);mirror.rotation.x=-.417;
  const beam=s.glow(0,1.083,z+.153,.836,0xf8b749);
  for(const d of both){
    rod([.128*d,.791,z-.14],[.106*d,.949,z+.109],.022,cedar);
    rod([.138*d,.813,z+.104],[.121*d,1.124,z-.11],.021,bronze,metal);
    oval(.106*d,.934,z+.118,.028,.036,.034,gold,metal);
    const x=.734*d;
    rod([x,.781,z],[x,.893,z],.046,bronze,metal);
    for(const [y,r] of [[.796,.111],[.846,.063],[.878,.081],[.908,.109],[.946,.149]]){
      loop(x,y,z,r,.009,gold);
      oval(x,y,z,r,.019,r,bronze,metal);
    }
    for(let j=0;j<12;j++){
      const a=tau*j/12;
      oval(x+.126*sin(a),.942,z+.126*cos(a),.031,.025,.031,gold,metal);
    }
    oilFlame(s,x,.988,z);
  }
  const light=point(s,.08,1.564,z+.567,0xffcb73,3.48);
  s.ticks.push((t,r)=>{
    const bright=chapter===6||r.chime;
    light.intensity=(bright?1.21:.732)+.061*sin(9*t);
    beam.material.opacity=(bright?.27:.091)+.064*sin(4*t);
  });
  return {mirror,beam,z};
}

function evidenceTable(s,{slip,birds},z){
  const leaf=slip(s,['領者滿','青絹一匹'],.18,.277,-.417,.923,z);
  leaf.rotation.order='YXZ';leaf.rotation.set(-.738,.16,-.091);
  const stand=s.group(-.417,.804,z-.044);
  s.box(0,.086,.002,.191,.232,.024,cedar,s.mats.wood,.161,-.738,-.091,stand);
  s.box(0,.012,.014,.213,.026,.234,dark,s.mats.wood,.16,0,0,stand);
  const silk=birds('#164654','#e8bd60');
  const cloth=s.item(new T.PlaneGeometry(.309,.453),new T.MeshStandardMaterial({map:silk,
    emissive:0x506578,emissiveMap:silk,roughness:.64}),.422,.805,z);
  cloth.rotation.set(-PI/2,.164,0,'YXZ');
  const tally=slip(s,['阿滿','寄鏡'],.139,.212,.395,.81,z+.077);
  tally.rotation.set(-PI/2,-.246,0,'YXZ');
  const seal=s.glow(-.42,.91,z+.138,.52,0xffbf64,.16);
  s.ticks.push((t,r)=>{
    const show=!!r.openLedger;
    stand.visible=leaf.visible=seal.visible=show&&r.found.includes(0);
    cloth.visible=show&&(r.knocked||r.found.includes(1));
    tally.visible=show&&r.found.includes(2);
    seal.material.opacity=.14+.045*sin(4*t);
  });
}

export function finaleScene(s,chapter,tools){
  receipt(s,tools.point);
  rubbingWindow(s,tools);
  if(chapter===4){
    recorder(s,tools);gateRibbons(s,tools);
    return;
  }
  tools.evidence();
  sixFolds(s);percussion(s,tools,chapter);drum(s);
  const table=threshold(s,tools,chapter);
  evidenceTable(s,tools,table.z);
}
