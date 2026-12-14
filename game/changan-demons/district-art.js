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
  const {box,rod,mats}=s;
  for(const [side,z,dye] of [[-1,24.5,0x516360],[1,34.5,0xb78561],[1,14.5,0x99402a],
    [-1,-14.5,0xa4774f],[1,-24.5,0x4b5767],[-1,-34.5,0x874633]]){
    for(const end of signs){
      const w=z+end*2.04;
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
export function decorate(s,id){
  if(id==='zhuque'||id==='hanyuan'||id==='daming')sparrows(s);
  if(id==='siege'||id==='qujiang')haze(s,id,s.small);
  switch(id){
    case 'zhuque':deliveries(s);break;
    case 'pingkang':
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
