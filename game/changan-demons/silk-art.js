import * as T from 'three';
import { paint } from '../changan/environment.js';
import { setBuilder } from '../changan/river-scene.js';
import { caravans } from './caravan-art.js';
import { along, tracks, relief } from './land.js';
import { convoy, den, herd } from './tale.js';

const {PI,sin,cos}=Math;
const silks=[0x2a6f70,0xb74727,0xedbc6e,0x476084,0xe9dcc0];

// One cart serves the open road and the battle beside it.
export function silkCart(s,g){
  const {box,rod,oval,mats}=s,wood=0x704327;
  box(0,.78,0,1.5,.13,2.6,wood,mats.wood,0,0,0,g);
  for(const k of [-1,1]){
    box(k*.74,1.02,0,.07,.4,2.6,0x8a5430,mats.wood,0,0,0,g);
    rod([k*.5,.74,1.2],[k*.42,.62,2.9],.05,wood,mats.wood,g);
    s.loop(k*.92,.62,-.1,.6,.07,0x4b2d1c,'x',g);
    for(let i=0;i<4;i++)rod([k*.92,.62-.55*cos(i*PI/4),-.1-.55*sin(i*PI/4)],[k*.92,.62+.55*cos(i*PI/4),-.1+.55*sin(i*PI/4)],.03,wood,mats.wood,g);
  }
  for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){
    const x=(i-(3-j)/2)*.34,y=1+j*.29;
    rod([x,y,-1],[x,y,1],.16,silks[(i+j*2)%5],s.plain,g);
    for(const z of [-1,1])oval(x,y,z,.1,.1,.02,0xf4e6c8,s.plain,g);
  }
}

function bolt(s,x,y,z,a,i){
  const c=silks[i%5],dx=.6*cos(a),dz=.6*sin(a);
  s.rod([x-dx,y+.14,z-dz],[x+dx,y+.14,z+dz],.14,c,s.plain);
  // A loose end has unrolled across the dust.
  s.box(x-dz*1.3,y+.035,z+dx*1.3,1.15,.02,1.5,c,s.plain,-a);
}

// Everything the chain leaves on the map: the halted convoy, its trail, the waiting camels.
export function silkRoad(scene,floor,mats){
  const ground=(x,z)=>relief(x,z).road<1.6?.49:floor(x,z);
  function part(build){
    const s=setBuilder(mats);
    build(s);s.finish();
    s.root.visible=false;scene.add(s.root);
    return s;
  }
  const train={x:20,z:113,walking:false},beasts=part(s=>caravans(s,[1]));
  const wreck=part(s=>{
    const y=ground(convoy.x,convoy.z),cart=s.group(convoy.x+1.2,y+.72,convoy.z+1);
    cart.rotation.set(0,.7,1.25);
    silkCart(s,cart);
    for(let i=0;i<13;i++){
      const p=along(tracks[0],i<5?.11+i*.018:.32+(i-5)*.016),x=p.x,z=p.z+sin(i*2.4)*1.1;
      bolt(s,x,ground(x,z),z,i*1.9,i);
    }
  });
  const trail=part(s=>{
    for(let i=0;i<16;i++){
      const r=tracks[den.i],p=along(r,.12+i*.032),k=sin(i*2.4)*1.1;
      const x=p.x-r.az*k,z=p.z+r.ax*k;
      bolt(s,x,ground(x,z),z,i*1.9,i);
    }
  });
  // Soft painted puffs. Solid shapes read as bubbles against the hills.
  const puff=paint(128,128,c=>{
    for(const [x,y,r] of [[64,66,60],[46,54,36],[84,56,34],[60,84,36]]){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba(255,255,255,.5)');g.addColorStop(.5,'rgba(255,255,255,.24)');g.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    }
  });
  const smoke=new T.Group(),tint=new T.Color(0x2c2825),pale=new T.Color(0x8d857c);
  for(let i=0;i<34;i++)smoke.add(new T.Sprite(new T.SpriteMaterial({map:puff,transparent:true,depthWrite:false,fog:false})));
  smoke.visible=false;scene.add(smoke);
  const inn={x:tracks[4].end.x+3.5,z:tracks[4].end.z+3.5};
  return (t,p,time)=>{
    const step=t.seal?3:t.silk.step,near=(q,r=100)=>Math.hypot(q.x-p.x,q.z-p.z)<r;
    wreck.root.visible=step===0&&near(convoy);
    trail.root.visible=step===1;
    const at=step===0?herd:step===2?inn:null;
    beasts.root.visible=!!at&&near(at,70);
    if(beasts.root.visible){
      // The herd is modelled at the Liangzhou start line, in single file along z.
      // Turn it to stand along the road.
      beasts.root.rotation.y=PI/2;
      beasts.root.position.set(at.x-113,ground(at.x,at.z),at.z+20);
      for(const tick of beasts.ticks)tick(time,{caravans:[train]});
    }
    smoke.visible=step===0&&near(convoy,140);
    if(smoke.visible){
      smoke.children.forEach((p,i)=>{
        const u=(i/smoke.children.length+time*.04)%1,r=1.3+u*6;
        p.position.set(convoy.x+1.4+u*u*6+.5*sin(i*5+time*.4),.8+u*15,convoy.z+.6+.6*cos(i*3+time*.3));
        p.scale.set(r,r,1);
        p.material.rotation=i*2.4+time*.07;
        p.material.color.lerpColors(tint,pale,u);
        p.material.opacity=Math.min(1,u*9)*(1-u**2);
      });
    }
  };
}
