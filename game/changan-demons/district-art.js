import { haze } from './breeze.js';
import * as T from 'three';
import { instances, paint } from '../changan/environment.js';
import { lanterns } from './festival.js';
import { createMarket } from '../changan/market.js';

const {PI,sin,cos}=Math,signs=[-1,1];
// Irregular clusters of blossom along forked boughs. Their cut-out
// texture, leaf colour and twist vary from spray to spray.
function blossoms(s,places,blush){
  const {rng,rod}=s,clusters=[];
  const map=paint(128,128,c=>{
    for(let i=0;i<95;i++){
      const a=rng()*2*PI,d=rng()**.62*54;
      c.fillStyle=['#ffffff','#ffd9d0','#eea79f','#bb766a'][i%4];
      const x=64+d*cos(a),y=64+d*sin(a);
      for(let j=0;j<5;j++){
        c.beginPath();c.ellipse(x+4*cos(j*1.257),y+4*sin(j*1.257),3.5,2,j*1.257,0,PI*2);c.fill();
      }
    }
  });
  for(const [x,y,z,h] of places){
    const joint=[x+.09*h,y+h*.48,z+.02*h];
    rod([x,y-.15,z],joint,.049*h,0x362432);
    for(let i=0;i<9;i++){
      const a=i*2.4,r=h*(.18+rng()*.32);
      const u=x+cos(a)*r,v=y+(.66+rng()*.34)*h,w=z+r*sin(a);
      const bend=[(u+joint[0])*.5,v-h*.18,(w+joint[2])*.5];
      rod(joint,bend,h*.023,0x432432);
      rod(bend,[u,v,w],h*.012,0x593034);
      for(let j=0;j<14;j++){
        const k=h*(.15+rng()*.21);
        clusters.push([u+h*(rng()-.5)*.32,v+h*(rng()-.5)*.24,w+h*(rng()-.5)*.34,
          k,k,1,i%3?blush:0xffdfdb,rng()*PI,rng()*3,rng()*1.7]);
      }
    }
  }
  const mat=new T.MeshLambertMaterial({map,alphaTest:.39,side:T.DoubleSide,emissive:0x231008});
  instances(s.root,new T.PlaneGeometry(),mat,clusters,false,true);
  const petals=[];
  for(const [x,,z,h] of places){
    for(let i=0;i<(s.small?160:360);i++){
      const a=rng()*2*PI,d=h*rng()**.7;
      const u=x+cos(a)*d*.76+d*.49,v=z+sin(a)*d*.57-d*.29;
      if(s.canWalk&&!s.canWalk(u,v))continue;
      const size=.022+.034*rng();
      petals.push([u,s.height(u,v)+.011,v,size,size*.61,1,i%3?blush:0xde8a84,a,-PI/2]);
    }
  }
  instances(s.root,new T.CircleGeometry(1,5),new T.MeshLambertMaterial(),petals,false);
}

function courtyardLamps(s){
  const f=lanterns(s,'pingkang');
  function hang(x,y,z,r){
    s.rod([x,y,z],[x,y-.36,z],.014,0x482315);
    f.lamp(x,y-.33-1.25*r,z,r,0xff9390);
  }
  for(const d of signs){
    for(const x of [2.9,6.05])hang(d*x,3.75,-10.62,.24);
    for(const k of [-2,0,2])hang(d*8.31,3.06,-2+k*2.65,.18);
  }
  f.finish();
}

// The main carriageway stays clear. Parked carts and their loads sit
// beside the worn tracks, just in from the drainage ditch.
function deliveries(s){
  const cargo=createMarket(T,s.root,s.mats);
  for(const [x,z,angle] of [[-61,14,.06],[-63,-18,3.1],[61,29,3.18],[61,-9,.1]]){
    cargo.cart(x,z,angle);
    cargo.pile(x+Math.sign(x)*1.98,z+.64,.16);
    s.solid(x,z,2.12,4.6,1.86);
    s.solid(x+Math.sign(x)*1.98,z+.64,1.72,1.48,1.29);
  }
  cargo.finish().position.y=s.height(61,0)-.045;
}

// A feeding flock leaves the lane when a rider approaches or an alarm sounds.
// Bodies and paired wings are batched separately, with an individual beat per bird.
function sparrows(s){
  const flock=[],bodies=[],wings=[];
  for(let i=0;i<12;i++){
    const tint=i%3?0x49382c:0x8e6950;
    flock.push({dx:s.rng()*4.8-2.4,dz:s.rng()*2.6,phase:s.rng()*6.28});
    bodies.push([0,0,0,.061,.057,.128,tint]);
    for(const side of signs)wings.push([0,0,0,.126,.018,.065,0x433933]);
  }
  const shape=new T.SphereGeometry(1,7,4);
  const birds=instances(s.root,shape,s.plain,bodies);
  const feathers=instances(s.root,shape,s.plain,wings);
  birds.frustumCulled=feathers.frustumCulled=false;
  const part=new T.Object3D();
  s.ticks.push((t,r,p)=>{
    const post=r.posts[0];
    birds.visible=feathers.visible=!!post&&(!post.active||t-post.alarm<5);
    if(!birds.visible)return;
    for(const [i,b] of flock.entries()){
      const x=post.x+b.dx,z=post.z+3.9+b.dz;
      if(b.lift===undefined&&(post.active||Math.hypot(p.x-x,p.z-z)<3.9))b.lift=t+.045*b.phase;
      const u=Math.max(0,t-(b.lift??t)),angle=b.dx*.32;
      const flap=u>0?.19+sin(u*34+b.phase)*.88:.93;
      const step=Math.max(0,sin(t*4+b.phase))**9;
      const y=s.height(x,z)+.068+(u>0?u*(1.6+b.phase*.28)+.36*(1-Math.exp(-6*u)):.053*step);
      part.position.set(x+u*6*sin(angle),y,z-u*6*cos(angle));
      part.rotation.set(u>0?.4:.23*step,-angle,0,'YXZ');
      part.scale.set(.061,.057,.128);part.updateMatrix();birds.setMatrixAt(i,part.matrix);
      for(const [j,side] of signs.entries()){
        part.position.set(x+u*6*sin(angle),y,z-u*6*cos(angle));
        part.rotation.set(0,-angle,side*flap);
        part.translateX(side*(u>0?.132:.068));
        part.scale.set(u>0?.132:.067,.018,.064);
        part.updateMatrix();feathers.setMatrixAt(i*2+j,part.matrix);
      }
    }
    birds.instanceMatrix.needsUpdate=feathers.instanceMatrix.needsUpdate=true;
  });
}

// Short shopfront shades end above the counters, before the open drains.
function silkShops(s){
  const {box,rod,mats}=s,f=lanterns(s,'market');
  for(const [side,z,dye] of [[-1,24.5,0x516360],[1,34.5,0xb78561],[1,14.5,0x99402a],
    [-1,-14.5,0xa4774f],[1,-24.5,0x4b5767],[-1,-34.5,0x874633]]){
    for(const end of signs){
      const w=z+end*2.04;
      rod([side*7.86,2.74,w],[side*7.86,2.51,w],.018,0x553026);
      f.lamp(side*7.86,2.28,w,.19,0xffe2a3);
      rod([side*9.87,3.28,w],[side*7.86,2.74,w],.043,0x794431);
      rod([side*9.87,2.12,w],[side*8.29,2.86,w],.046,0x613920);
    }
    rod([side*7.86,2.74,z-2.19],[side*7.86,2.74,z+2.19],.052,0x543527);
    for(let j=-6;j<=6;j++){
      const w=z+j*.308;
      box(side*8.83,3.05,w,2.12,.03,.31,j%5===0?0xcdb791:dye,mats.cloth,0,0,side*.263);
      box(side*7.82,2.66,w,.028,.29+s.rng()*.052,.303,dye,mats.cloth);
      box(side*7.80,2.56,w,.032,.019,.303,0xd9b97b,mats.cloth);
    }
  }
  f.finish();
  const coin=new T.Shape();
  coin.absarc(0,0,.067,0,2*PI);
  const eye=new T.Path();
  eye.moveTo(-.021,-.021);eye.lineTo(.021,-.021);eye.lineTo(.021,.021);eye.lineTo(-.021,.021);
  coin.holes.push(eye);
  const cash=instances(s.root,new T.ExtrudeGeometry(coin,{depth:.009,bevelEnabled:false,curveSegments:9}),
    s.metal,Array.from({length:23},()=>[0,0,0,1,1,1,0xd2a25d]));
  cash.frustumCulled=false;
  const m=new T.Object3D();
  s.ticks.push((t,r)=>{
    const post=r.posts[0];
    cash.visible=!post.active||t-post.alarm<1.5;
    if(!cash.visible)return;
    for(let i=0;i<cash.count;i++){
      const v=(t*.34+i*.047)%1,side=i%2?1:-1;
      m.position.set(side*7.07*(1-v),.093+.036*Math.abs(sin(v*28)),post.z+(3+sin(i*7)*1.38)*v);
      m.scale.setScalar(Math.min(1,v*10,(1-v)*8));
      m.rotation.set(.17*sin(v*29),side*.4,side*v*102);
      m.updateMatrix();cash.setMatrixAt(i,m.matrix);
    }
    cash.instanceMatrix.needsUpdate=true;
  });
}

function watchFires(s,f){
  for(const a of signs){
    for(let i=0;i<6;i++){
      const x=a*(6.15+i*12.3);
      f.standard(x,0,-29.8,7.1,a);
      f.beacon(x,0,-26.91,1.92,.449);
      f.beacon(x,10.61,-33,1.67,.42);
    }
    for(let j=0;j<4;j++){
      const z=-16.1+j*19.26;
      f.beacon(a*19,0,z,1.98,.466);
    }
    for(let j=0;j<12;j++){
      const x=a*(4+j*3.62+s.rng()*2.8),z=44+s.rng()*17;
      f.beacon(x,0,z,.86+s.rng()*1.25,.54+s.rng()*.97);
    }
  }
}

// Keep Zhuque's carriageway open: the lost registers trail off the two
// stalled carts. Large fittings sit outside the paths between the posts.
function lostPages(s){
  const f=lanterns(s,'zhuque');
  const sheet=paint(128,192,c=>{
    c.fillStyle='#d5af76';c.fillRect(0,0,128,192);
    c.strokeStyle='#a3472b';c.lineWidth=2;c.strokeRect(7,6,114,179);
    c.strokeStyle='#8f2f19';c.lineWidth=4;c.strokeRect(34,69,60,60);
    for(const w of [19,13,7])c.strokeRect(64-w,99-w,w*2,w*2);
    c.fillStyle='#71281d';c.fillRect(0,95,128,6);c.fillRect(61,0,6,192);
  });
  const papers=[];
  for(const [x,z] of [[-48,7],[40,26],[52,-18]]){
    const y=s.height(x,z),d=Math.sign(x);
    const cargo=createMarket(T,s.root,s.mats);
    cargo.cart(x,z,.27*d);
    cargo.finish().position.y=y-.04;
    s.solid(x,z,3.23,5.2,2.8);
    f.standard(x-2*d,s.height(x-2*d,z),z,6.3,-d);
    s.solid(x-2*d,z,.22,.22,6);
    for(let i=0;i<28;i++){
      const u=x+(s.rng()-.5)*3.92,v=z+s.rng()*3.79;
      papers.push([u,s.height(u,v)+i*.00048,v,.32,.46,1,i%3?0xe5bd91:0xf8da99,s.rng()*PI,-PI/2]);
    }
    for(const k of signs){
      s.box(x+k*.84,y+1.54,z,.19,.36,1.98,0x61301d);
      s.box(x+k*.84,y+1.7,z,.22,.048,2.04,0xb5853f,s.metal);
    }
  }
  for(const d of signs)for(const z of [-92,-71,-46,-24,0,24,48,72,97]){
    const x=54*d;
    f.standard(x,s.height(x,z),z,7.88,d);
    if(Math.abs(z)<55)s.solid(x,z,.22,.22,7.88);
  }
  instances(s.root,new T.PlaneGeometry(),new T.MeshStandardMaterial({map:sheet,side:T.DoubleSide}),papers,false);
  f.finish();
}

// The central processional path and both ramps remain visible end to end.
function palaceCourt(s,id){
  const high=id==='hanyuan',f=lanterns(s,id);
  const {box,solid,mats}=s;
  function column(x,z,h,d){
    const y=s.height(x,z);
    f.standard(x,y,z,h,d);
    box(x,y+.19,z,.83,.38,.83,0xbab2a3,mats.stone);
    box(x,y+.42,z,.61,.15,.61,0x9c7d4c,s.metal);
    solid(x,z,.85,.85,h+y);
  }
  for(const d of signs){
    if(high){
      for(const z of [73,57,41,25,9,-7]){
        column(d*7.7,z,9.04,d);
        f.beacon(d*6.26,0,z,1.64,.39);
        solid(d*6.26,z,.84,.84,2.03);
        column(d*36.5,z,7.26,-d);
      }
      for(const z of [70,46,22]){
        const x=d*52;
        column(x,z,8.8,d);
        column(x+d*17,z,8.8,-d);
        f.avenue(z,6.68,8.5,7,.31,x+d*8.5);
      }
      for(const x of [9,18,27,36]){
        column(d*x,-30,7.65,d);
        f.lamp(d*x,s.height(d*x,-30)+5.85,-29.52,.43);
        box(d*x,s.height(d*x,-30)+6.4,-29.76,.08,.09,.62,0x582419);
      }
    }else{
      for(const z of [34,12,-9]){
        column(d*16.3,z,7.25,d);
        f.beacon(d*15,0,z,1.57,.44);
        solid(d*15,z,.9,.9,2);
      }
      for(const k of [6.15,18.45,32.67]){
        column(d*k,-29.9,8.6,d);
        f.lamp(d*k,5.53,-29.4,.59);
        box(d*k,6.38,-29.65,.095,.1,.82,0x5a291d);
      }
      for(let j=0;j<6;j++){
        const x=d*(5.3+j*5.3);
        box(x,11.43,-31.19,.092,1.69,.1,0x5a291d);
        f.lamp(x,9.76,-31.19,.63);
      }
    }
  }
  if(high){
    const map=paint(384,512,(c,w,h)=>{
      c.fillStyle='#812420';c.fillRect(0,0,w,h);
      c.fillStyle='#202f43';
      for(const x of [12,w-52])c.fillRect(x,0,40,h);
      c.strokeStyle=c.fillStyle='#dfa659';
      for(const x of [6,15,49,58,w-58,w-49,w-15,w-6])c.fillRect(x,0,2,h);
      for(const x of [32,w-32])for(let i=0;i<8;i++){
        c.save();c.translate(x,i*64+32);c.rotate(PI/4);
        c.strokeRect(-9,-9,18,18);c.fillRect(-4,-4,8,8);c.restore();
      }
      c.translate(w/2,h/2);c.lineWidth=2.5;
      for(const r of [26,81,96,106]){c.beginPath();c.arc(0,0,r,0,PI*2);c.stroke()}
      for(let j=0;j<16;j++){
        c.rotate(PI/8);
        c.beginPath();c.ellipse(53,0,25,j%2?6:10,0,0,PI*2);c.stroke();
        c.beginPath();c.arc(89,0,3,0,PI*2);c.fill();
      }
      for(let y=-256;y<256;y+=3){c.fillStyle='#340f1080';c.fillRect(-192,y,w,1)}
    });
    map.anisotropy=8;map.wrapT=T.RepeatWrapping;map.repeat.y=19;
    const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.004,roughness:.91});
    s.item(new T.PlaneGeometry(4.27,108).rotateX(-PI/2),mat,0,.024,35).castShadow=false;
  }
  f.finish();
}

export function decorate(s,id){
  if(id==='zhuque'||id==='hanyuan'||id==='daming')sparrows(s);
  if(id==='siege'||id==='qujiang')haze(s,id,s.small);
  switch(id){
    case 'zhuque':deliveries(s);lostPages(s);break;
    case 'daming':case 'hanyuan':palaceCourt(s,id);break;
    case 'pingkang':
      courtyardLamps(s);
      blossoms(s,[[-5.17,0,7.91,4.8],[8.65,0,-7.45,5.5]],0xffccc0);
      break;
    case 'qujiang':blossoms(s,[[-12,0,17.5,6.31],[12,0,17,7.86],[21,0,9,5.1]],0xffdabd);break;
    case 'market':silkShops(s);break;
    case 'siege':{
      const f=lanterns(s,id);
      watchFires(s,f);f.finish();
      break;
    }
  }
}
