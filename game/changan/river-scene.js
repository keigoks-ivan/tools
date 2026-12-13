import * as T from 'three';
import { instances, paint, random } from './environment.js';
import { beyondGate } from './beyond-gate.js';
import { finaleScene } from './finale-scene.js';
import { autograph } from './handwriting.js';
import { edges, piece, traces, stampPath } from './bread-art.js';

const {sin,cos,PI,hypot,atan2}=Math;
const tau=2*PI;
const dark=0x613c2b,cedar=0xbb7648,oak=0xdeaa6d,gold=0xdca858,bronze=0x8c5d32;
const indigo=0x366984,silk=0x50c3d5,red=0xba3820;
const both=[-1,1];

// Reuse timber, tile and plaster from the district. Moving assemblies get
// their own local batch so hinges, the balance and the loom can move as one.
export function setBuilder(mats){
  const root=new T.Group(),blocks=[],ticks=[],batches=new Map();
  const rng=random(742);
  const patina=paint(256,256,c=>{
    c.fillStyle='#e3d2bd';c.fillRect(0,0,256,256);
    for(let i=0;i<7400;i++){
      const x=rng()*256,y=rng()*256;
      c.fillStyle=sin(.13*x)*cos(.09*y)+.29*rng()>.8?'#30746a85':i%2?'#542f2046':'#fdf5dd87';
      c.fillRect(x,y,rng()*3+.8,rng()*2+.7);
    }
  });
  const metal=new T.MeshStandardMaterial({map:patina,bumpMap:patina,bumpScale:.00065,
    roughness:.38,metalness:.33,side:T.DoubleSide});
  const plain=new T.MeshStandardMaterial({roughness:.81});
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,12);
  const ball=new T.SphereGeometry(1,12,8);
  const light=new T.MeshBasicMaterial({color:0xffffff});
  const wick=new T.MeshBasicMaterial({color:new T.Color(3.8,1.18,.24)});
  const group=(x,y,z,parent=root)=>{
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  };
  function batch(g,geo,mat,item){
    if(!batches.has(g))batches.set(g,new Map());
    const pack=batches.get(g),key=geo.id+'-'+mat.id;
    if(!pack.has(key))pack.set(key,{geo,mat,items:[]});
    pack.get(key).items.push(item);
  }
  function box(x,y,z,w,h,d,c=cedar,mat=mats.wood,ry=0,rx=0,rz=0,g=root){
    batch(g,cube,mat,[x,y,z,w,h,d,c,ry,rx,rz]);
  }
  function oval(x,y,z,w,h,d,c,mat=plain,g=root){
    batch(g,ball,mat,[x,y,z,w,h,d,c]);
  }
  function rod(a,b,r,c=cedar,mat=mats.wood,g=root){
    const [x,y,z]=a,[X,Y,Z]=b,dx=X-x,dy=Y-y,dz=Z-z;
    batch(g,round,mat,[(x+X)*.5,(y+Y)*.5,(z+Z)*.5,r,hypot(dx,dy,dz),r,c,atan2(dx,dz),atan2(hypot(dx,dz),dy)]);
  }
  function item(geo,mat,x,y,z,g=root){
    const mesh=new T.Mesh(geo,mat);
    mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=!mat.transparent&&!mat.isMeshBasicMaterial;
    g.add(mesh);return mesh;
  }
  const rings=new Map();
  function loop(x,y,z,r,s,c,axis='y',g=root){
    const key=Math.round(100*s/r);
    if(!rings.has(key))rings.set(key,new T.TorusGeometry(1,key*.01,6,36));
    batch(g,rings.get(key),metal,[x,y,z,r,r,r,c,axis==='x'?PI/2:0,axis==='y'?PI/2:0]);
  }
  function solid(x,z,w,d,height=4.2,kind='storage'){
    const b={x,z,hx:w*.5,hz:d*.5,height,kind};
    blocks.push(b);return b;
  }
  const shine=paint(128,128,c=>{
    const ramp=c.createRadialGradient(64,64,0,64,64,64);
    for(const [u,a] of [[0,1],[.08,.68],[.26,.23],[.56,.07],[1,0]])ramp.addColorStop(u,'rgba(255,255,255,'+a+')');
    c.fillStyle=ramp;c.fillRect(0,0,128,128);
  });
  function glow(x,y,z,r,color,opacity=.7,g=root){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:shine,color,opacity,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending}));
    sprite.position.set(x,y,z);sprite.scale.set(r,r,1);g.add(sprite);return sprite;
  }
  function lamp(x,y,z,scale=1){
    const r=.115*scale;
    rod([x,y-r*.95,z],[x,y-r*.52,z],r*.58,bronze,metal);
    oval(x,y-.45*r,z,r,.36*r,r,gold,metal);
    oval(x,y-.218*r,z,.88*r,.11*r,.88*r,dark,plain);
    const on=group(x,y,z);
    oval(0,.42*r,0,.213*r,.64*r,.213*r,0xffffff,wick,on);
    oval(0,.14*r,0,.126*r,.32*r,.126*r,0xfff5c4,light,on);
    const halo=glow(0,.41*r,0,r*16,0xff9a35,.95,on);
    ticks.push(t=>{
      on.scale.y=.94+.10*sin(t*9+x)+.06*sin(t*18+z);on.rotation.x=.08*sin(t*7+z);
      halo.material.opacity=.87+.09*sin(t*8+x+z);
    });
    return on;
  }
  function finish(){
    for(const [g,pack] of batches)for(const {geo,mat,items} of pack.values())
      instances(g,geo,mat,items,!mat.isMeshBasicMaterial,!mat.isMeshBasicMaterial);
    batches.clear();
  }
  return {mats,root,blocks,rng,ticks,metal,plain,light,box,rod,oval,group,loop,item,glow,lamp,solid,finish};
}

function birds(ground,thread){
  // Scalloped roundel with the same paired, inward-facing birds as the mirror.
  const tex=paint(512,768,c=>{
    c.fillStyle=ground;c.fillRect(0,0,512,768);
    c.strokeStyle=c.fillStyle=thread;c.lineWidth=3;
    const ring=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,tau);c.stroke();};
    for(const k of [11,18,30])c.strokeRect(k,k,512-2*k,768-2*k);
    for(const y of [111,657])for(let i=0;i<13;i++){
      c.save();c.translate(52+i*34,y);c.rotate(PI/4);c.strokeRect(-8,-8,16,16);c.restore();
    }
    c.translate(256,384);ring(0,0,196);ring(0,0,202);ring(0,0,225);
    for(let i=0;i<74;i++)ring(213*sin(i*tau/74),213*cos(i*tau/74),4);
    c.lineJoin=c.lineCap='round';
    for(const s of both){
      c.save();c.scale(s,1);c.lineWidth=5;
      c.fill(new Path2D('M18 -71 Q41 -74 44 -99 Q63 -129 94 -103 C133 -65 57 -39 99 -11 L151 -84 Q181 38 91 46 C46 54 22 -12 63 -53 Q89 -87 59 -78 Z'));
      c.fillStyle=ground;ring(66,-94,6);c.beginPath();c.arc(66,-94,4,0,tau);c.fill();
      c.strokeStyle=ground;
      for(let j=0;j<5;j++)c.stroke(new Path2D('M'+(69+j*9)+' '+(18+j*5)+' Q'+(123+j*10)+' '+(3+j*5)+' 148 '+(-62+j*17)));
      c.strokeStyle=thread;
      c.stroke(new Path2D('M53 -104 C33 -145 96 -150 75 -122 M91 44 C170 77 54 134 46 94 C37 68 84 60 81 88 C77 105 55 82 68 83 M27 -72 Q7 -54 22 -28 Q37 -2 5 0 M90 55 Q102 119 19 146 Q58 155 85 125'));
      c.restore();
    }
    c.fillStyle='rgba(252,229,172,.07)';
    for(let j=0;j<768;j+=2)c.fillRect(-256,j-384,512,1);
  });
  tex.anisotropy=4;return tex;
}

// A top seam is pinned to its beam; the two cut edges flutter independently.
function hanging(s,x,y,z,width,h,angle,map,split=false){
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.76,emissive:0x261506});
  for(const sign of split?both:[0]){
    const w=split?width/2:width,g=new T.PlaneGeometry(w,h,12,23);
    const {position:p,uv}=g.attributes;
    const cloth=s.item(g,mat,x,y,z);
    cloth.rotation.y=angle;
    for(let i=0;i<p.count;i++){
      const v=1-uv.getY(i),u=uv.getX(i);
      if(split)uv.setX(i,(sign>0?.5:0)+u*.5);
      const edge=split&&((sign>0&&u===0)||(sign<0&&u===1));
      p.setX(i,p.getX(i)+sign*w*.513+(edge?.017*sin(46*v)+.01*cos(29*v):0));
      p.setY(i,-v*h+.018*h*v*v*sin(u*17));
    }
    cloth.castShadow=false;
    s.ticks.push(t=>{
      for(let i=0;i<p.count;i++){
        const u=uv.getX(i),v=1-uv.getY(i);
        p.setZ(i,w*(.026*sin(19*u+v)+v*(.098*sin(5*v-2*t+z+u)+.058*sin(3*v-3*t+15*u)+.053*sign)));
      }
      p.needsUpdate=true;g.computeVertexNormals();
    });
  }
}

function slip(s,lines,w,h,x,y,z,angle=0){
  const map=paint(384,512,c=>{
    const wash=c.createLinearGradient(0,0,0,512);
    wash.addColorStop(0,'#d9ba84');wash.addColorStop(.3,'#ffefca');wash.addColorStop(1,'#b18a55');
    c.fillStyle=wash;c.fillRect(0,0,384,512);
    for(let i=0;i<5100;i++){
      c.fillStyle=i%4?'#45271512':'#fffde246';
      c.fillRect(384*s.rng(),512*s.rng(),s.rng()*4,s.rng()+.28);
    }
    c.fillStyle='#33201a';c.textAlign='center';c.textBaseline='middle';
    c.font='55px Clerk,"Kaiti TC",serif';
    lines.forEach((line,i)=>{
      const px=340-(i+.5)*297/lines.length;
      if(line==='沈硯')autograph(c,px,115,75,true);
      else [...line].forEach((a,j)=>c.fillText(a,px+s.rng()*2,84+65*j));
    });
    c.strokeStyle='#a34928';c.lineWidth=6;c.strokeRect(42,380,67,69);
    c.strokeRect(53,391,44,46);
    c.fillStyle='#9f4028';c.font='35px Clerk,serif';c.fillText('市',74,416);
  });
  const card=s.item(new T.PlaneGeometry(w,h,3,9),new T.MeshStandardMaterial({
    map,side:T.DoubleSide,emissive:0x291e0a,roughness:.84}),x,y,z);
  card.rotation.y=angle;
  return card;
}

// Small, non-blocking objects for the fieldbook stops. These are mounted
// inside the footprint of the existing stalls, never in the pedestrian lane.
function marketDetails(s,world){
  const {mats,box,rod,oval,metal,loop,rng}=s;
  const shelf=(x,z,length,angle)=>{
    const u=cos(angle),v=-sin(angle);
    box(x,.829,z,length,.034,.302,cedar,mats.wood,angle);
    box(x,.849,z,length*.956,.01,.273,0x633625,mats.wood,angle);
    for(const a of both){
      const X=x+.387*length*a*u+.112*v,Z=z+.387*length*a*v-.112*u;
      box(X,.793,Z,.069,.047,.438,dark,mats.wood,angle);
      box(X,.676,Z,.056,.048,.51,oak,mats.wood,angle,-.426);
      const sign=a*.137;
      box(x-sign*v,.856,z+sign*u,length,.027,.021,oak,mats.wood,angle);
    }
  };
  // A short threaded stack and loose cash. One piece is about 25 mm
  // across; the four face characters read top, bottom, right and left.
  shelf(8.267,24.45,.88,-PI/2);
  const die=paint(192,192,c=>{
    c.fillStyle='#8d784e';c.beginPath();c.arc(96,96,96,0,tau);c.fill();
    c.strokeStyle='#d7bb79';c.lineWidth=7;c.stroke();
    c.lineWidth=4;c.strokeRect(65,65,62,62);
    c.clearRect(70,70,52,52);c.textAlign='center';c.textBaseline='middle';
    c.font='51px Clerk,"Kaiti TC",serif';c.fillStyle='#e6bf79';
    for(const [ch,x,y] of [['開',96,34],['元',96,159],['通',157,96],['寶',34,96]])c.fillText(ch,x,y);
  });
  const faces=new T.MeshStandardMaterial({map:die,alphaTest:.5,bumpMap:die,bumpScale:.00012,metalness:.28,roughness:.6});
  const coin=new T.PlaneGeometry().rotateX(-PI/2),loose=[];
  for(let i=0;i<18;i++){
    const u=(i%6)*.033-.097+.017*rng();
    const v=24.33+.038*Math.floor(i/6)+.017*rng();
    loose.push([8.26+u,.856,v,.025,1,.025,0xffffff,rng()*PI]);
  }
  instances(s.root,coin,faces,loose,false);
  for(let i=0;i<3;i++){
    const x=8.198+.049*i;
    rod([x,.856,24.49],[x,.856,24.655],.013,bronze,metal);
    for(let j=0;j<21;j++){
      const z=24.488+j*.008;
      rod([x,.863,z],[x,.863,z+.004],.0125,gold,metal);
    }
    rod([x,.865,24.453],[x,.865,24.689],.003,red,mats.cloth);
  }
  const pouch=new T.LatheGeometry([[0,0],[.062,0],[.078,.051],[.069,.079],[.038,.124],
    [.028,.152],[.045,.184],[.037,.187],[.023,.156],[0,.132]].map(p=>new T.Vector2(...p)),22);
  const leather=mats.cloth.clone();leather.color.set(0xf2ae6b);leather.side=T.DoubleSide;
  s.item(pouch,leather,8.268,.854,24.198);
  for(const y of [.992,1,1.008])loop(8.268,y,24.198,.034,.004,red);
  rod([8.24,1,24.198],[8.179,.894,24.205],.004,red,mats.cloth);
  // Three samples on the wine counter.
  shelf(8.27,14.49,1.13,-PI/2);
  const strip=paint(384,128,c=>{
    c.fillStyle='#e8c58a';c.fillRect(0,0,384,128);c.fillStyle='#4b2712';
    c.textAlign='center';c.textBaseline='middle';c.font='86px Clerk,"Kaiti TC",serif';
    ['下','中','上'].forEach((a,i)=>c.fillText(a,64+128*i,64));
  });
  const cards=new T.MeshStandardMaterial({map:strip,roughness:.9});
  for(let i=0;i<3;i++){
    const z=14.49+.324*(i-1);
    const geo=new T.PlaneGeometry(.109,.103);
    const uv=geo.attributes.uv;
    for(let j=0;j<4;j++)uv.setX(j,(uv.getX(j)+i)/3);
    const tag=s.item(geo,cards,8.146,.905,z);
    tag.rotation.set(-.24,-PI/2,0,'YXZ');
    box(8.163,.906,z,.025,.123,.124,cedar,mats.wood,0,0,-.24);
    const celadon=[0xadcca6,0x8ba896,0xab8766][i];
    rod([8.306,.859,z],[8.306,.886,z],.058,celadon,s.plain);
    oval(8.306,.914,z,.091,.049,.091,celadon);
    loop(8.306,.959,z,.078,.005,gold);
    rod([8.306,.959,z],[8.306,.969,z],.076,0x884619,metal);
  }
  // Polished blue and purple stones by the spice measures. Their place
  // here is a fictional vignette, not a claim about the excavation locus.
  shelf(24.51,-8.26,1.02,0);
  const velvet=mats.cloth.clone();velvet.color.set(0x973e2b);
  box(24.61,.863,-8.26,.617,.024,.237,0xffffff,velvet);
  const stones=new T.MeshStandardMaterial({metalness:.21,roughness:.19});
  const cuts=[];
  for(let j=0;j<33;j++){
    const a=tau*j/33,x=24.53+.17*cos(a),z=-8.26+.086*sin(a);
    cuts.push([x,.892,z,.017,.013,.016,j%3?0x3566d4:0x7836af,j]);
    rod([x,.891,z],[24.53+.17*cos(a+.19),.891,-8.26+.086*sin(a+.19)],.0025,gold,metal);
  }
  for(let j=0;j<7;j++){
    const a=tau*j/7;
    cuts.push([24.81+.058*cos(a),.894,-8.26+.06*sin(a),.026,.022,.019,0x936ac7,j]);
  }
  instances(s.root,new T.DodecahedronGeometry(1),stones,cuts);
  oval(24.53,.879,-8.26,.052,.016,.038,gold,metal);
  oval(24.53,.893,-8.26,.041,.021,.03,0x2357bc,stones);
  oval(24.145,.956,-8.26,.107,.097,.105,bronze,metal);
  for(const y of [.887,.962,1.022])loop(24.145,y,-8.26,y===.962?.107:.078,.007,gold);
  rod([24.145,1.023,-8.26],[24.145,1.06,-8.26],.024,bronze,metal);
  vapour(s,world.wind,24.145,1.063,-8.26,.684,.85);
  vapour(s,world.wind,8.79,1.099,24.49,.60,.61);
}

function vapour(s,wind,x,y,z,h,amount){
  const smoke=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{wind,amount:{value:amount}},
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        vec4 centre=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(centre+vec4(position,0.));
      }`,
    fragmentShader:`
      uniform float wind,amount;
      varying vec2 v;
      void main(){
        float y=v.y,t=wind*1.45;
        float drift=.17*y*sin(y*6.-t)+.08*y*cos(t*.63);
        float x=(v.x-.5)-drift;
        float d=x/(.022+.115*y);
        float a=exp(-d*d)*(1.-y)*(.24+.07*cos(13.*y-t*2.));
        float b=d+1.2*sin(12.*y-1.41*t);
        a+=.08*exp(-3.*b*b)*(1.-y);
        gl_FragColor=vec4(.8,.86,.84,amount*a*smoothstep(.0,.1,y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return s.item(new T.PlaneGeometry(h*.88,h),smoke,x,y+h*.5,z);
}

// A fictional storehouse in the reflected city. Its gabled roof follows
// the shop pitch. Only the perimeter and furniture block walking.
function warehouse(s,emblem){
  const {mats,plain,box,rod,oval,loop,rng,group,ticks,metal,solid}=s;
  const tile=mats.tile;
  const eave=4.48,half=8.31;
  const roof=u=>eave+2.56*u**1.38;
  // Plain pan and cover tile courses, and exposed rafter ends.
  for(const sign of both){
    for(let i=0;i<7;i++){
      const a=i/7,b=(i+1)/7,ya=roof(a),yb=roof(b),dx=half/7;
      const x=42+sign*half*(1-(a+b)/2),y=(ya+yb)*.5;
      const slope=-sign*atan2(yb-ya,dx),length=hypot(dx,yb-ya)+.03;
      box(x,y-.086,0,length,.141,14.4,0xd7d7d7,tile,0,0,slope);
      box(x,y-.193,0,length,.089,14.32,dark,mats.wood,0,0,slope);
      for(let k=-22;k<=22;k++){
        const z=k*.32;
        rod([x-sign*dx/2,yb,z],[x+sign*dx/2,ya,z],.077,0xfefefe,tile);
        if(i===0&&k%2===0)rod([x-sign*dx/2,yb-.30,z],[x+sign*dx/2,ya-.30,z],.071,oak);
      }
      for(const end of both){
        box(x,y-.099,end*7.17,length,.26,.2,0xe4dad1,tile,0,0,slope);
        box(x,y-.28,end*6.23,length,.25,.29,oak,mats.wood,0,0,slope);
        for(let j=0;j<5;j++){
          const u=a+(j+.5)/35,h=roof(u)-4.28;
          if(u>.147)box(42+sign*half*(1-u),4+h*.5,end*6.08,half/35+.002,h,.13,0xd7b88b,mats.plaster);
        }
      }
    }
    box(42+sign*8.22,4.28,0,.16,.25,14.27,cedar);
    const wall=42+sign*6.9;
    const face=wall+sign*.144;
    for(const z of [-6.1,-2.48,2.48,6.1]){
      rod([wall,.24,z],[wall,4.37,z],.155,cedar);
      box(wall,.17,z,.48,.34,.48,0xe8cfb7,mats.stone);
      box(face,3.78,z,.58,.21,.45,oak);
      box(face,3.98,z,.73,.22,.86,dark);
      for(const side of both)box(face,4.11,z+side*.39,.34,.21,.36,oak,mats.wood,0,side*.29);
      box(face,4.23,z,1.22,.18,.37,cedar);
    }
    for(const y of [3.52,4.19])box(wall,y,0,.26,.25,13,cedar);
    for(const side of both){
      const z=side*4.29;
      box(wall,1.87,z,.22,3.6,3.64,0xddc8af,mats.plaster);
      for(const y of [.23,1.1,3.11])box(wall,y,z,.27,.114,3.8,dark);
      for(let j=-5;j<=5;j++)box(face,2.1,z+j*.278,.044,1.92,.044,cedar);
    }
    box(42,2.0,6.1*sign,13.88,4,.25,0xe2c397,mats.plaster);
    for(const y of [.18,1.26,3.67])box(42,y,sign*6.1,14,.17,.32,dark);
    for(const x of [38.6,42,45.4]){
      box(x,3.53,sign*6.1,.21,6.8-1.06*Math.abs(x-42),.38,cedar);
      box(x,.18,sign*6.1,.41,.34,.49,0xc7b6ac,mats.stone);
    }
    solid(42,6.1*sign,14.04,.34);
    solid(35.1,4.29*sign,.39,3.88);
    // Racks of tied bolts on either side of the aisle.
    for(const x of [38.7,42,45.3]){
      const z=sign*5.26;
      solid(x,z,3.26,1.31,2.73);
      for(const a of both)for(const b of both)box(x+1.52*a,1.35,z+.55*b,.11,2.7,.11,cedar);
      for(const y of [.25,1.15,2.05]){
        box(x,y,z,3.13,.10,1.20,oak);
        for(let j=0;j<9;j++){
          const u=x-1.22+.303*j,v=y+.197;
          const color=[0x824535,0xa37850,0xd7b484,0x3f7779,0x7c9779][Math.floor(rng()*5)];
          const end=z-sign*(.52+.12*rng());
          rod([u,v,z+.38*sign],[u,v,end],.144,color,mats.cloth);
          rod([u,v,end],[u,v,end-.023*sign],.067,oak);
          rod([u,v,end+.04*sign],[u,v,end+.066*sign],.146,oak,mats.cloth);
          if(rng()>.5)rod([u,v,end-.023*sign],[u,v,end-.03*sign],.042,dark);
        }
      }
    }
    box(42,.196,sign*6.21,14.06,.46,.21,0xf1ebde,mats.stone);
    for(let i=0;i<4;i++){
      box(35,.126,sign*(2.96+.916*i),.52,.33,.90,0xebd1ba,mats.stone);
      box(35,.321,sign*(2.96+.916*i),.53,.065,.91,0xbba482,mats.stone);
    }
    // Twin leaves sit in a shared timber track under the lintel.
    const door=group(35.04,0,0);
    for(let i=0;i<10;i++)box(0,1.75,sign*(i+.5)*.245,.142,3.46,.239,i%2?0x955338:0x864328,mats.wood,0,0,0,door);
    for(const z of [.10,2.32])box(-.07,1.75,z*sign,.14,3.46,.157,oak,mats.wood,0,0,0,door);
    for(const y of [.275,1.49,3.16]){
      box(-.08,y,1.23*sign,.144,.19,2.46,cedar,mats.wood,0,0,0,door);
      for(let j=0;j<6;j++)oval(-.165,y,sign*(.21+.408*j),.035,.048,.048,gold,metal,door);
    }
    rod([-.13,1.85,sign*.51],[-.205,1.85,sign*.51],.158,bronze,metal,door);
    loop(-.237,1.77,sign*.51,.106,.022,gold,'x',door);
    loop(-.21,1.85,sign*.51,.146,.008,gold,'x',door);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      oval(-.217,1.85+.105*sin(a),sign*.51+.105*cos(a),.016,.031,.031,gold,metal,door);
    }
    for(const z of [1.98,2.23]){
      box(-.118,1.759,z*sign,.132,2.97,.035,bronze,metal,0,0,0,door);
    }
    for(const y of [.405,1.34,1.62,3.025]){
      box(-.119,y,1.17*sign,.1,.033,2.12,bronze,metal,0,0,0,door);
    }
    let last=0;
    ticks.push((t,r)=>{
      const motion=Math.min(1,Math.max(0,t-last)*5.6);
      door.position.z+=(sign*(r.open?2.42:0)-door.position.z)*motion;
      last=t;
    });
    hanging(s,34.57,3.54,sign*4.29,1.27,2.57,-PI/2,emblem,true);
    const wickZ=sign*2.57;
    box(34.61,2.05,wickZ,.89,.091,.37,dark);
    box(34.66,1.8,wickZ,.734,.105,.089,oak,mats.wood,0,0,-.62);
    s.lamp(34.38,2.242,wickZ,1.49);
    s.glow(34.35,2.34,wickZ,2.18,0xff972e,.36);
  }
  box(42,7.06,0,.42,.23,14.62,0xffffff,tile);
  box(42,7.21,0,.50,.124,14.69,0xffffff,tile);
  for(const z of [-5.9,-2.5,2.5,5.9]){
    box(42,4.03,z,14,.27,.27,cedar);
    box(42,5.27,z,.21,2.96,.21,dark);
    for(const sign of both)box(42+sign*3.36,4.71,z,.18,1.34,.20,dark);
  }
  // The irregular street survives outside the level plank floor.
  for(let i=0;i<42;i++)box(42,.009,(i-20.5)*.294,13.98,.058,.289,i%2?0x966340:0x89593b);
  solid(48.9,0,.33,12.51);
  box(48.9,2,0,.2,4,5,dark);
  const barrier=solid(35.07,0,.31,4.92);
  const seal=group(34.85,1.52,0);
  rod([0,0,0],[-.094,0,0],.218,0xa43018,plain,seal);
  loop(-.1,0,0,.163,.009,gold,'x',seal);
  for(let j=0;j<16;j++){
    const a=j*PI/8;
    oval(-.096,.185*sin(a),.185*cos(a),.011,.01,.01,0xef9361,plain,seal);
  }
  const crescent=paint(256,256,c=>{
    c.fillStyle='#9b3322';c.fillRect(0,0,256,256);
    c.fillStyle='#dc8e4a';c.fill(new Path2D('M184 27 A107 107 0 1 0 184 229 C72 196 83 64 184 27'));
    for(let i=0;i<3300;i++){
      c.fillStyle=i%4?'#5f280e2c':'#ffe3a54d';c.fillRect(256*rng(),256*rng(),2,2);
    }
  });
  s.item(new T.CircleGeometry(.15,48),new T.MeshStandardMaterial({map:crescent,emissive:0x49180e}),
    -.106,0,0,seal).rotation.y=-PI/2;
  const fissure=group(-.121,0,0,seal);
  let prev=[0,.2,-.1];
  for(let i=1;i<=8;i++){
    const point=[0,.2-i*.05,-.1+.16*sin(PI*i/8)+.027*rng()];
    rod(prev,point,.012,0x341d17,plain,fissure);prev=point;
  }
  ticks.push((t,r)=>{
    barrier.height=r.open?0:4;
    seal.visible=!r.open;fissure.visible=!!r.found.length;
  });
}

function scales(s){
  const {box,oval,rod,metal,mats,lamp,group,solid,loop,ticks}=s;
  const beam=group(44,1.53,0);
  solid(44,0,1.39,3.62,1.96);
  for(const a of both)for(const b of both){
    box(44+a*.56,.32,b*1.59,.122,.596,.14,dark);
    box(44+a*.56,.127,b*1.59,.145,.113,.16,oak);
  }
  box(44,.586,0,1.4,.135,3.56,cedar);
  box(44,.656,0,1.45,.041,3.6,oak);
  box(44,.687,0,1.28,.023,3.28,0x692f1d);
  box(44,.695,0,.82,.019,3.53,indigo,mats.cloth);
  for(const x of [-.373,.373])box(44+x,.709,0,.012,.005,3.52,gold,metal);
  rod([44,.704,0],[44,1.78,0],.062,bronze,metal);
  for(const [y,r,h] of [[.703,.26,.051],[.75,.19,.05],[.8,.096,.09],[1.68,.096,.046],[1.78,.08,.05]])
    rod([44,y,0],[44,y+h,0],r,gold,metal);
  oval(44,1.846,0,.065,.078,.065,gold,metal);
  rod([-.092,0,-1.34],[-.092,0,1.34],.043,oak,mats.wood,beam);
  for(let i=-11;i<=11;i++)box(-.138,0,i*.095,.011,i%5?.033:.068,.01,gold,metal,0,0,0,beam);
  rod([-.194,0,0],[.1,0,0],.073,gold,metal,beam);
  loop(-.208,0,0,.09,.015,bronze,'x',beam);
  const trays=[];
  for(const sign of both){
    const z=sign*1.095;
    rod([-.092,0,z-.05],[-.092,0,z+.05],.056,gold,metal,beam);
    const pan=group(-.092,0,z,beam);
    for(let i=0;i<3;i++){
      const a=i*tau/3;
      rod([0,.002,0],[.369*cos(a),-.537,.369*sin(a)],.008,gold,metal,pan);
    }
    oval(0,-.57,0,.385,.062,.385,bronze,metal,pan);
    loop(0,-.542,0,.365,.016,gold,'y',pan);
    trays.push(pan);
    for(let j=0;j<15;j++)box(0,-.504+j*.005,0,.338,.0045,.401,
      j%2?0xc7ad7a:0xffedbc,s.plain,s.rng()*.14,0,0,pan);
  }
  const sheet=slip(s,['天寶元年','生絹壹疋','沈硯'],.305,.386,0,-.419,0);
  sheet.rotation.set(-PI/2,0,-PI/2);
  trays[0].add(sheet);
  const read=slip(s,['羅三娘','何六','安小乙'],.305,.386,0,-.419,0);
  read.rotation.copy(sheet.rotation);trays[1].add(read);read.visible=false;
  let turned=0,flip=-2;
  const copy=new T.Mesh(sheet.geometry.clone(),sheet.material);
  s.root.add(copy);
  ticks.push((t,r)=>{
    if(turned!==r.lights){
      flip=turned+1===r.lights?t:-2;
      turned=r.lights;
    }
    const u=(t-flip)/1.13;
    copy.visible=u>=0&&u<1;
    read.visible=turned>1||turned===1&&!copy.visible;
    if(!copy.visible)return;
    const a=PI*u,v=.5-.5*cos(a),h=.99+.69*sin(a);
    copy.position.set(43.90-.56*sin(a),h,2.19*v-1.095);
    copy.material=u>.5?read.material:sheet.material;
    copy.rotation.set(-PI/2+a+(u>.5?PI:0),.18*sin(a),-PI/2);
    const {position:p,uv}=copy.geometry.attributes;
    for(let k=0;k<p.count;k++)p.setZ(k,sin(a)*.053*sin(PI*uv.getY(k)));
    p.needsUpdate=true;copy.geometry.computeVertexNormals();
  });
  const lightMap=paint(256,256,c=>{
    const halo=c.createRadialGradient(128,147,6,128,147,158);
    halo.addColorStop(0,'#fff7d4');halo.addColorStop(.6,'#e7b485');halo.addColorStop(1,'#987664');
    c.fillStyle=halo;c.fillRect(0,0,256,256);
    for(let i=0;i<3100;i++){
      c.fillStyle='#542d1c28';c.fillRect(s.rng()*256,s.rng()*256,s.rng()*5,1);
    }
  });
  const lights=[],windows=[];
  for(const z of [-2.5,0,2.5]){
    box(47,1.046,z,.59,2.017,.62,cedar);
    box(46.9,2.087,z,.855,.103,.84,oak);
    for(const y of [.16,.28,1.92,2.01])box(47,y,z,.67,.043,.66,bronze,metal);
    for(const side of both)box(46.694,1.11,z+.23*side,.053,1.73,.056,oak);
    solid(47,z,.82,.83,2.25);
    lights.push(lamp(46.9,2.25,z,1.5));
    const mat=new T.MeshStandardMaterial({color:0xaa9172,emissive:0xff943b,emissiveMap:lightMap,emissiveIntensity:0});
    const pane=s.item(new T.PlaneGeometry(2.41,2.68),mat,48.71,2.27,z);
    pane.rotation.y=-PI/2;windows.push(mat);
    for(let j=-6;j<=6;j++){
      box(48.65,2.27,z+j*.197,.068,2.75,.035,dark);
      for(const y of [1.24,3.19])box(48.62,y,z+j*.197,.052,.15,.15,cedar,mats.wood,0,PI/4);
    }
    for(const y of [1.01,1.48,2.88,3.52])box(48.64,y,z,.089,.07,2.49,cedar);
  }
  // A single bounced light avoids recompiling all world materials on
  // each new name. The three windows and oil flames light independently.
  const light=new T.PointLight(0xffb35d,13,11,2);
  light.position.set(42.93,2.3,-.43);s.root.add(light);
  const foot=s.glow(43.91,1.53,0,2.6,0xffbc63,.24);
  const glow=s.glow(46.05,.905,1.19,1.34,0x4fcdff,.68);
  rod([46.05,.052,1.19],[46.05,.66,1.19],.317,dark);
  const bowl=metal.clone();bowl.color.set(bronze);
  const rim=[[0,.00],[.27,.00],[.37,.04],[.44,.12],[.481,.22],[.49,.243],[.49,.257],
    [.463,.257],[.441,.201],[.37,.116],[.255,.05],[0,.05]];
  s.item(new T.LatheGeometry(rim.map(a=>new T.Vector2(...a)),48),bowl,46.05,.64,1.19);
  loop(46.05,.894,1.19,.477,.019,gold);
  waterDesk(s,46.05,.88,1.19,.462,r=>r.lights===3);
  solid(46.05,1.19,1,1,1.1);
  const spills=[];
  const stripes=paint(192,384,c=>{
    const gain=c.createLinearGradient(0,0,0,384);
    gain.addColorStop(0,'#ffd08965');gain.addColorStop(1,'#ff933b00');
    c.fillStyle=gain;c.filter='blur(2.5px)';
    for(let i=0;i<12;i++)c.fillRect(i*16+2,0,11,384);
  });
  for(const z of [-2.5,0,2.5]){
    const mat=new T.MeshBasicMaterial({map:stripes,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const pool=s.item(new T.PlaneGeometry(2.34,8.8),mat,43.94,.054,z);
    pool.rotation.set(-PI/2,-PI/2,0,'YXZ');spills.push(mat);
  }
  let angle=.02;
  ticks.push((t,r)=>{
    angle+=((1.5-r.lights)*.042-angle)*.1;
    beam.rotation.x=angle+.007*sin(t*3.2);
    for(const tray of trays)tray.rotation.x=-beam.rotation.x;
    for(let i=0;i<3;i++){
      lights[i].visible=i<r.lights;
      spills[i].opacity=windows[i].emissiveIntensity*.087;
      windows[i].emissiveIntensity+=((i<r.lights?1.24+.052*sin(t*7+i):0)-windows[i].emissiveIntensity)*.12;
    }
    glow.visible=r.lights>=3;
    glow.material.opacity=.65+.17*sin(t*4.32);
    light.intensity=9.7+2.85*r.lights+.56*sin(t*7.21);
    foot.material.opacity=.14+.04*cos(t*1.3);
  });
}

// Through the basin, a distorted overhead view of the repair desk appears.
function waterDesk(s,x,y,z,radius,visible,overlay){
  const face=paint(512,512,c=>{
    c.fillStyle='#312e2b';c.fillRect(0,0,512,512);
    c.save();c.translate(210,240);c.rotate(-.18);
    c.fillStyle='#294447';c.fillRect(-182,-208,363,426);
    c.lineWidth=2;c.strokeStyle='#e4bd76';c.setLineDash([4,3]);c.strokeRect(-175,-200,348,409);c.setLineDash([]);
    c.fillStyle='#d4c29d';c.fillRect(117,-163,175,227);
    c.strokeStyle='#735b4a';c.lineWidth=2;
    c.strokeRect(130,-111,146,150);
    for(let i=1;i<4;i++)c.strokeRect(130,-111+i*37,146,1);
    c.fillStyle='#1c3642';autograph(c,169,20,28,false);
    c.translate(-25,-22);
    for(let i=0;i<8;i++){
      c.rotate(PI/4);c.fillStyle=i%2?'#a57339':'#ac803f';
      c.beginPath();c.arc(0,86,46,0,tau);c.fill();
    }
    c.fillStyle='#645442';c.beginPath();c.arc(0,0,111,0,tau);c.fill();
    c.strokeStyle='#c89d56';c.lineWidth=5;c.stroke();
    c.clip();
    const pattern=birds('#624a36','#d8ae63');
    c.drawImage(pattern.image,-127,-190,254,380);
    pattern.dispose();
    c.restore();
    c.fillStyle='#b69a62';c.rotate(.63);c.fillRect(493,-47,7,252);
    c.fillStyle='#ded4ad';c.fillRect(504,-78,5,276);
    c.fillStyle='#e8a546';c.fillRect(513,-68,5,249);
    if(overlay){c.resetTransform();overlay(c);}
  });
  const clock={value:0},level={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{clock,level,face:{value:face}},
    vertexShader:`
      varying vec2 v;
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        v=uv-.5;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D face;
      uniform float clock,level;
      varying vec2 v;
      varying vec3 p;
      void main(){
        vec3 eye=normalize(cameraPosition-p);
        vec2 q=vec2(v.y,-v.x);
        float d=length(q),phase=clock*3.6;
        float r=length(q+vec2(.089,.097));
        float wave=sin(121.*r-phase)*.34/(.23+r)+.21*cos(61.*q.y+phase);
        vec2 drift=(.006*wave*q/max(d,.01))-.087*eye.zx;
        vec3 desk=texture2D(face,.5-q+drift).rgb;
        vec3 dark=vec3(.006,.034,.049)+vec3(.018,.065,.094)*(.47+.5*wave);
        vec3 reflection=desk*vec3(.72,1.19,1.54)+vec3(.04,.12,.17);
        vec3 tone=mix(dark,reflection,level);
        tone+=vec3(.49,.83,1.)*(.21*max(wave-.42,0.)+.22*pow(1.-eye.y,3.));
        gl_FragColor=vec4(tone*(1.-.88*smoothstep(.42,.5,d)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  s.item(new T.CircleGeometry(radius,56).rotateX(-PI/2),mat,x,y,z);
  s.ticks.push((t,r)=>{clock.value=t;level.value+=((visible(r)?1:0)-level.value)*.091;});
}

function floorCloth(s,emblem){
  const {box,rod,oval,metal,mats}=s;
  const mat=new T.MeshStandardMaterial({map:emblem,roughness:.89});
  const cloth=s.item(new T.PlaneGeometry(3.97,5.46).rotateX(-PI/2),mat,43.67,.043,0);
  cloth.castShadow=false;
  for(const sign of both){
    for(let j=0;j<69;j++){
      const x=41.77+j*.056;
      rod([x,.051,sign*2.72],[x+.023*s.rng(),.045,sign*(2.83+.05*s.rng())],.012,0xb69759,mats.cloth);
    }
    for(const y of [.586,.68])box(43.27,y,0,.016,.012,3.56,gold,metal);
    rod([43.63,.71,sign*1.58],[44.37,.71,sign*1.58],.042,0xe9c996,s.plain);
    rod([43.59,.71,sign*1.58],[43.69,.71,sign*1.58],.023,bronze,metal);
    for(const x of [43.97,44.02])rod([x,.76,sign*1.58],[x,.67,sign*1.58],.039,0x9f4330,mats.cloth);
    for(let j=0;j<4;j++)oval(44.21,.721,sign*(.45+.05*j),.021,.016,.021,bronze,metal);
  }
  for(let k=0;k<8;k++){
    const a=k*PI/4;
    oval(44+.166*cos(a),.805,.166*sin(a),.024,.007,.024,bronze,metal);
  }
}

// A wet silk thread curls through the gutter. Highlights move upstream
// while the rippled sky reflected beneath it slides the other way.
function blueSilk(s){
  const clock={value:0};
  const water=new T.ShaderMaterial({
    uniforms:{clock,sky:{value:s.mats.sky}},
    vertexShader:`
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      uniform float clock;
      uniform sampler2D sky;
      void main(){
        float t=clock, edge=p.z-7.5;
        vec2 v=p.xz*vec2(17.,38.);
        vec2 wave=sin(v+cos(1.31*v.yx+t)+t*3.1)*.071;
        vec3 n=normalize(vec3(wave.x,1.,wave.y));
        vec3 ray=reflect(normalize(p-cameraPosition),n);
        vec3 light=texture2D(sky,vec2(.13+.23*ray.x,.73+.31*ray.z)).rgb;
        float curve=edge+.063*sin(p.x*4.-1.16*t)+.015*sin(p.x*9.-t);
        float hem=1.-smoothstep(.063,.073,abs(curve));
        vec3 dye=mix(vec3(.015,.089,.15),vec3(.047,.47,.67),
          .5+.49*sin(59.*curve+sin(p.x*11.-2.*t)*.93));
        dye+=vec3(.39,.26,.09)*smoothstep(.053,.066,abs(curve));
        float fleck=pow(.5+.5*sin(6.2*p.x-3.31*t+cos(20.*curve)),18.);
        vec3 base=vec3(.014,.045,.065)+light*.136;
        vec3 color=mix(base,dye+vec3(.16,.44,.59)*fleck,hem);
        color+=light*pow(max(0.,ray.y),14.)*.21;
        color*=1.-.53*smoothstep(.17,.249,abs(edge));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  s.item(new T.PlaneGeometry(31,.506).rotateX(-PI/2),water,23.6,-.085,7.5);
  s.ticks.push(t=>{clock.value=t;});
  // A strip above the water is anchored at the post. A fine gold selvedge
  // undulates with the same phase as the blue weft.
  const streak=new T.MeshStandardMaterial({color:0x3bafd6,emissive:0x084256,roughness:.42,side:T.DoubleSide});
  const ribbon=s.item(new T.PlaneGeometry(1,1,90,4),streak,0,0,0);
  ribbon.castShadow=false;ribbon.frustumCulled=false;
  const path=new T.CatmullRomCurve3([
    [12,.013,7.5],[12.26,.38,7.36],[12.42,.75,7.37],[12.68,.93,7.25],
    [12.83,.71,7.25],[12.94,.31,7.48],[13.25,-.02,7.51],[13.7,-.049,7.51]
  ].map(p=>new T.Vector3(...p))).getPoints(90);
  const {position:p}=ribbon.geometry.attributes;
  s.ticks.push(t=>{
    for(let i=0;i<p.count;i++){
      const j=i%91,u=j/90,v=(Math.floor(i/91)-2)*.04,q=path[j];
      const wind=sin(PI*u)*sin(10*u-2*t);
      p.setXYZ(i,q.x+.03*wind,q.y+wind*.073+.019*sin(39*v-11*u+t),q.z+v+.056*wind);
    }
    p.needsUpdate=true;ribbon.geometry.computeVertexNormals();
  });
}

function leads(s,emblem){
  const {box,rod,oval,loop,metal,plain,mats,ticks}=s;
  // Wet bill tied to the east rail of the cart, outside the turning wheel.
  rod([-4.53,1.27,-19.39],[-4.16,1.55,-19.39],.034,oak);
  rod([-4.16,1.55,-19.71],[-4.16,1.55,-19.07],.021,oak);
  const tag=slip(s,['入青絹一匹','出八花鏡一面','領者滿'],.51,.69,-4.12,1.20,-19.39,PI/2);
  tag.rotation.order='YXZ';tag.rotation.x=-.16;
  for(const z of [-19.55,-19.21])for(let i=0;i<3;i++){
    loop(-4.16,1.55,z+.012*i,.029,.005,indigo,'z');
  }
  const paper=tag.geometry.attributes.position;
  for(let i=0;i<paper.count;i++){
    const y=paper.getY(i),x=paper.getX(i);
    paper.setZ(i,.028*cos(y*14)+.014*sin(x*12+y*6));
    paper.setY(i,y+.014*cos(x*23)*(-y+.25));
  }
  tag.geometry.computeVertexNormals();
  ticks.push(t=>{tag.rotation.x=-.147+.038*sin(3*t)+.018*sin(5*t);});
  for(const x of [-4.28,-5.91])for(let j=0;j<30;j++){
    const z=-18.75+j*.138;
    oval(x+.03*sin(z*7),-.013,z,.081+.031*s.rng(),.031,.117,0x553d2a,plain);
  }
  // The two torn edges hang over the north roof without blocking the ridge.
  for(const a of both){
    const z=-13.8+a*.82;
    rod([26.05,5.03,z],[26.05,7.46,z],.037,oak);
    rod([25.73,5.02,z],[26.05,5.62,z],.026,cedar);
    oval(26.05,7.5,z,.059,.09,.059,gold,metal);
    for(let j=0;j<3;j++)loop(26.05,7.24+j*.027,z,.04,.012,gold);
  }
  rod([26.05,7.35,-14.79],[26.05,7.35,-12.81],.046,oak);
  hanging(s,26.02,7.35,-13.8,1.41,1.55,-PI/2,emblem,true);
  // A wooden tally hangs on a tightly wound blue tie, just above the water.
  box(12.75,.43,7.24,.114,1.13,.114,oak);
  s.solid(12.75,7.24,.13,.13,1.06,'post');
  for(let j=0;j<6;j++)loop(12.75,.78+.026*j,7.24,.089,.016,silk);
  box(12.77,.49,7.15,.395,.594,.072,oak,mats.wood,0,0,.14);
  const tally=slip(s,['先收','阿滿寄鏡'],.336,.513,12.76,.501,7.109,PI);
  tally.rotation.z=-.14;
  blueSilk(s);
  const signs=[[-4.03,1.33,-19.34],[25.94,6.49,-13.8],[12.73,.89,7.04]]
    .map(p=>s.glow(...p,1.4,0x5fe2fc));
  ticks.push((t,r)=>signs.forEach((a,i)=>{
    a.material.opacity=r.found.includes(i)?.04:.18+.07*sin(t*2.31+i);
  }));
}

function loom(s){
  const {box,rod,plain,mats,ticks,group}=s;
  const x=-20.75,z=20.72;
  s.solid(x,z,1.74,2.08,1.88);
  for(const a of both){
    for(const b of both)box(x+a*.766,.88,z+.9*b,.092,1.79,.101,cedar);
    for(const y of [.23,.83,1.69])box(x+a*.766,y,z,.114,.09,2,oak);
    rod([x-.84,.973,z+a*.903],[x+.84,.973,z+a*.903],.112,dark);
    rod([x-.635,.973,z+a*.903],[x+.635,.973,z+a*.903],.151,indigo,mats.cloth);
    box(x,1.71,z+a*.9,1.68,.109,.08,dark);
  }
  for(let j=0;j<75;j++){
    const u=x-.605+j*.0162;
    rod([u,1.116,z-.90],[u,1.02,z+.15],.005,j%4?silk:0xeac89b,plain);
    rod([u,1.71,z-.17],[u,1.02,z-.17],.003,0xf2d8ac,plain);
  }
  box(x,1.078,z+.51,1.22,.019,.806,0x316e90,mats.cloth,0,-.129);
  box(x,.68,z+1.066,1.22,.79,.013,indigo,mats.cloth);
  const shuttle=group(x,1.12,z+.054);
  s.oval(0,0,0,.188,.044,.064,oak,plain,shuttle);
  s.oval(0,.023,0,.118,.029,.035,indigo,plain,shuttle);
  for(const a of both)box(x+.72*a,.15,z,.18,.31,2.06,dark);
  box(x-.834,.92,z+.57,.372,.068,.46,oak);
  s.lamp(x-.883,1.073,z+.61,1.13);
  s.glow(x-.81,1.102,z+.67,1.52,0xff862b,.35);
  const slipTag=slip(s,['一匹','滿'],.33,.44,x+.195,.75,z+1.077);
  slipTag.rotation.z=.13;
  ticks.push(t=>{shuttle.position.x=x+.51*Math.tanh(2.54*sin(3.45*t));});
}

// The puddle shows a memory, not a physical canal. Six fronts appear in
// the top half, the fourth missing from the lower half of the water.
function missingRoof(s){
  const map=paint(1536,576,c=>{
    const light=c.createLinearGradient(0,0,0,576);
    light.addColorStop(0,'#8dbac8');light.addColorStop(.48,'#bccfc4');light.addColorStop(1,'#476570');
    c.fillStyle=light;c.fillRect(0,0,1536,576);
    for(let k=0;k<6;k++){
      function roof(flip){
        c.save();c.translate(213+222*k,279);c.scale(1,flip);
        const h=k===3?1.12:1-.04*(k%2);
        c.scale(1,h);
        c.fillStyle=flip===1?'#493d34':'#465b59';c.fillRect(-91,-87,182,87);
        for(let i=-3;i<=3;i++){
          c.fillStyle=i&&k!==3?'#8f7b5f':'#544942';c.fillRect(i*24-10,-66,20,64);
          c.fillStyle=i===0?'#ebbd75':'#deb682';c.fillRect(i*24-8,-66,16,28);
          c.fillStyle='#57423b';c.fillRect(i*24-1,-66,3,29);
        }
        c.fillStyle='#30454c';
        c.fill(new Path2D('M-116 -99 Q-80 -95 -49 -146 L49 -146 Q80 -95 116 -99 L104 -88 Q52 -66 -104 -88Z'));
        c.strokeStyle='#20343b';c.lineWidth=6;c.beginPath();c.moveTo(-66,-147);c.lineTo(66,-147);c.stroke();
        for(let i=-7;i<=7;i++){
          c.strokeStyle='#637278';c.lineWidth=2;c.beginPath();c.moveTo(i*7,-140);c.lineTo(i*14,-82-10*(i/7)**4);c.stroke();
        }
        c.restore();
      }
      roof(1);
      if(k!==3)roof(-1);
    }
    c.fillStyle='#554739';c.fillRect(0,271,1536,11);
  });
  const clock={value:0};
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock,roofs:{value:map}},
    vertexShader:`
      varying vec3 pos;
      varying vec2 v;
      void main(){v=uv;pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform sampler2D roofs;
      varying vec3 pos;
      uniform float clock;
      varying vec2 v;
      void main(){
        vec2 p=v.yx;
        p.x=1.-p.x;
        float edge=length((p-.5)*2.)+.048*sin(37.*p.x+15.*p.y)+.033*sin(29.*p.y+8.*p.x)+.024*sin(92.*p.x+63.*p.y);
        edge+=.024*sin(195.*p.x+22.*sin(p.y*53.))+.018*cos(232.*p.y-7.*sin(66.*p.x));
        vec3 eye=normalize(cameraPosition-pos);
        float angle=smoothstep(.30,.73,eye.y);
        float pulse=clock*2.9;
        p+=.042*vec2(eye.z,eye.x+.6);
        float d=distance(p,vec2(.54,.46));
        float rings=sin(d*93.-pulse*2.)*exp(-7.*d);
        vec2 ripple=vec2(sin(p.y*146.+pulse+2.3*sin(p.x*34.+pulse)),sin(p.x*87.-pulse+cos(p.y*142.+sin(87.*p.x))));
        float deep=1.-smoothstep(.44,.54,p.y);
        vec3 tone=texture2D(roofs,p+ripple*(.0015+deep*.007)+.019*rings).rgb;
        tone*=vec3(.53,.78,.94)*(1.-.35*deep);
        tone*=.62;
        tone=mix(vec3(.034,.053,.066)+.016*ripple.x,tone,.14+.84*angle);
        tone+=vec3(.09,.17,.19)*pow(max(0.,ripple.x*.6+ripple.y*.4),11.)+.085*rings;
        gl_FragColor=vec4(tone,.83*(1.-smoothstep(.80,1.,edge)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const surface=s.item(new T.PlaneGeometry(3.34,7.96).rotateX(-PI/2),mat,31.85,.023,0);
  surface.renderOrder=1;
  s.ticks.push(t=>{clock.value=t;});
}

// Physical props share their marks and brushwork with the close-up puzzles.
function point(s,x,y,z,colour,range){
  const light={color:new T.Color(colour),position:new T.Vector3(x,y,z),intensity:0,distance:range};
  s.sources.push(light);return light;
}

// The environment centres its shadow camera on the player. Use that same
// position to keep only the three closest sources in the lighting shader.
function localLights(s,scene){
  const centre=scene.children.find(n=>n.isDirectionalLight).target.position;
  const lamps=[new T.PointLight(),new T.PointLight(),new T.PointLight()];
  s.root.add(...lamps);
  s.ticks.push(()=>{
    for(const q of s.sources)q.d=q.position.distanceTo(centre);
    s.sources.sort((a,b)=>a.d-b.d);
    const cutoff=s.sources[lamps.length].d;
    for(let i=0;i<lamps.length;i++){
      const lamp=lamps[i],q=s.sources[i];
      lamp.position.copy(q.position);lamp.color.copy(q.color);lamp.distance=q.distance;
      lamp.intensity=q.intensity*T.MathUtils.smoothstep(cutoff-q.d,0,1.9);
    }
  });
}

function oilFlame(s,x,y,z){
  s.oval(x,y-.037,z,.142,.017,.142,0x472819,s.metal);
  const g=s.group(x,y,z);
  const outline=[[0,-.014],[.023,-.001],[.031,.027],[.028,.054],[.019,.079],[.009,.121],[0,.175]];
  const flame=new T.LatheGeometry(outline.map(p=>new T.Vector2(...p)),16);
  const {position:p}=flame.attributes,colors=[];
  for(let j=0;j<p.count;j++){
    const h=p.getY(j)/.175;
    p.setZ(j,p.getZ(j)+.028*h*h-.008*sin(h*5));
    const hot=Math.max(0,1-Math.abs(h-.36)*1.64);
    colors.push(2+4*hot,.27+1.64*hot,.022+.47*hot);
  }
  flame.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  s.item(flame,new T.MeshBasicMaterial({vertexColors:true}),0,0,0,g);
  const halo=s.glow(0,.063,0,2.274,0xff9839,.84,g);
  s.ticks.push(t=>{
    g.scale.y=1+.094*sin(t*9+x)+.087*sin(t*18+z);
    g.rotation.x=.106*sin(t*7+z)-.113*cos(2.7*t+x);
    halo.material.opacity=.77+.072*sin(t*8+x+z);
  });
  return g;
}

function evening(s,world){
  s.sources=[];
  const {box,rod,oval,loop,glow,metal,plain,mats}=s;
  for(const dir of both){
    const wine=dir>0,x=dir*8.24,z=14.09,bit=wine?2:1;
    box(dir*8.32,.859,14.45,.46,.047,1.49,dark);
    box(dir*8.18,.805,14.45,.042,.081,1.501,bronze);
    for(const side of both){
      const a=14.45+side*.68;
      box(dir*8.29,.848,a,.28,.082,.028,gold,metal);
      box(dir*8.18,.742,a,.083,.17,.07,dark);
      box(dir*8.29,.699,a,.288,.065,.071,dark);
    }
    // Turned post, layered oil dish and a charred wick.
    rod([x,.888,z],[x,1.417,z],.028,bronze,metal);
    for(const [h,r] of [[.891,.139],[.92,.122],[.948,.073],[1.08,.041],[1.33,.044],[1.372,.064],[1.404,.081],[1.508,.155]]){
      loop(x,h,z,r,.008,gold);oval(x,h-.006,z,r,.018,r,bronze,metal);
    }
    oval(x,1.206,z,.053,.12,.053,gold,metal);
    oval(x,1.446,z,.108,.057,.108,bronze,metal);
    oval(x,1.478,z,.145,.033,.145,gold,metal);
    loop(x,1.45,z,.107,.007,bronze);
    for(let j=0;j<12;j++)oval(x+.13*sin(j*tau/12),1.494,z+.13*cos(j*tau/12),.034,.027,.034,gold,metal);
    const fire=oilFlame(s,x,1.54,z);
    rod([x,1.49,z],[x,1.562,z+.007],.011,0x19100d,plain);
    const flicker=point(s,dir*7.92,1.712,z+.035,0xffb25b,4.6);
    const ember=glow(x,1.635,z,.63,0xffda83,.41);
    const tag=paint(384,464,c=>{
      c.fillStyle='#a4562f';c.fillRect(0,0,384,464);
      for(let n=0;n<1900;n++){
        c.fillStyle=n%2?'#fad68932':'#39212032';
        c.fillRect(s.rng()*384,s.rng()*512-68,1+s.rng()*2,5+s.rng()*64);
      }
      c.save();c.translate(195,254);c.rotate(-.064);c.scale(5,5);c.translate(-32,-32);
      const mark=new Path2D(stampPath(wine?0:2));
      c.lineJoin='round';
      for(const [color,w] of [['#482516',6],['#f5d99e',3.4]]){
        c.strokeStyle=color;c.lineWidth=w;c.stroke(mark);
      }
      c.restore();
      c.lineWidth=4;c.strokeStyle='#d9af71';c.strokeRect(18,18,348,428);
      c.lineWidth=2;c.strokeRect(28,28,328,408);
    });
    const token=s.item(new T.PlaneGeometry(.346,.418),new T.MeshStandardMaterial({
      map:tag,bumpMap:tag,bumpScale:.001,roughness:.86,emissiveMap:tag,emissive:0x987560
    }),dir*8.146,1.125,14.691);
    token.rotation.order='YXZ';token.rotation.set(-.24,-dir*PI/2,0);
    box(dir*8.177,1.116,14.691,.052,.435,.363,dark,mats.wood,0,0,-dir*.24);
    loop(dir*8.178,1.328,14.691,.033,.008,gold,'x');
    for(const side of both)rod([dir*8.16,1.335,14.691],[dir*8.303,1.333,14.691+.099*side],.008,oak);
    const px=dir*8.245,pz=15.022;
    if(wine){
      oval(px,1.054,pz,.155,.187,.155,0x89583e,metal);
      rod([px,1.164,pz],[px,1.285,pz],.093,0x472416,metal);
      loop(px,1.279,pz,.102,.016,cedar);
      oval(px,1.282,pz,.093,.004,.093,0x1c3048,metal);
      for(const ph of [0,.46]){
        const ring=s.item(new T.TorusGeometry(.09,.0024,4,36).rotateX(-PI/2),
          new T.MeshBasicMaterial({color:0xfbc782,transparent:true,depthWrite:false}),px,1.287,pz);
        s.ticks.push((t,r)=>{
          const k=(t*.67+ph)%1;
          ring.scale.setScalar(.04+.96*k);
          ring.material.opacity=r.wicks&bit?.83*sin(PI*k):0;
        });
      }
    }else{
      oval(px,.996,pz,.134,.103,.134,bronze,metal);
      loop(px,1.048,pz,.122,.013,gold);
      for(let i=0;i<3;i++){
        const a=tau*i/3;
        rod([px+.092*sin(a),.883,pz+.092*cos(a)],[px+.072*sin(a),.97,pz+.072*cos(a)],.018,gold,metal);
      }
      oval(px,1.055,pz,.105,.054,.105,0x746764,plain);
      oval(px,1.103,pz,.035,.021,.035,0x312b26,plain);
      const wisp=vapour(s,world.wind,px,1.111,pz,.843,1.4);
      s.ticks.push((t,r)=>{wisp.visible=!!(r.wicks&bit);});
    }
    s.ticks.push((t,r)=>{
      fire.visible=ember.visible=!!(r.wicks&bit);
      token.material.emissiveIntensity=r.ending==='market'?1:.135;
      flicker.color.setHex(fire.visible?0xffb25b:0x9ab6dc);
      flicker.intensity=fire.visible?2.13+.097*sin(8*t+x)+.14*sin(11*t-z):.236;
    });
  }
}

function wellPaper(s){
  waterDesk(s,21,.547,-29,.49,r=>r.ending==='studio');
  const surface=new T.PlaneGeometry(.822,.354,38,10).rotateX(-PI/2);
  const attr=surface.attributes.position;
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),z=attr.getZ(i);
    attr.setY(i,.009*sin(26*x+z)+.006*cos(44*z+7*x)+.055*Math.pow(x/.411,10)-.027*Math.cos(6.8*x));
  }
  surface.computeVertexNormals();
  const map=paint(768,336,()=>{});
  const leaf=s.item(surface,new T.MeshStandardMaterial({map,roughness:.6,side:T.DoubleSide,
    emissive:0x7d6553,emissiveMap:map}),21,.762,-28.577);
  const pool=point(s,21,1.019,-28.565,0xffde9c,2.13);
  const glint=s.glow(21,.869,-28.6,.96,0xffc872);
  const poolGlow=s.glow(21,.671,-29.146,1.45,0x6acbf5,.38);
  const stains=paint(768,336,c=>{
    const wash=c.createLinearGradient(0,0,768,40);
    for(const [k,col] of [[0,'#735039'],[.14,'#cbac7d'],[.68,'#e3c799'],[.69,'#8e7549'],[.71,'#ddcbac'],[1,'#fff0ce']])
      wash.addColorStop(k,col);
    c.fillStyle=wash;c.fillRect(0,0,768,336);
    c.strokeStyle='#8c622b85';c.lineWidth=2;c.strokeRect(552,22,193,291);
    for(const x of [123,417,469,514])c.strokeRect(x,0,1,336);
    for(let i=0;i<8200;i++){
      c.fillStyle=i%2?'#fff8d025':'#50381c16';
      c.fillRect(768*s.rng(),336*s.rng(),7*s.rng()+.8,2*s.rng()+.4);
    }
  });
  const c=map.image.getContext('2d');
  let last;
  s.ticks.push((t,r)=>{
    const show=r.ending==='studio',next=r.print+4*r.press;
    glint.visible=leaf.visible=poolGlow.visible=show;
    if(!show){pool.intensity=0;return;}
    if(next!==last){
      last=next;
      c.drawImage(stains.image,0,0);
      for(const i of [0,1]){
        const path=new Path2D(traces[i]),lit=r.print===2+i;
        c.save();c.translate(155,43);c.scale(2.4,2.53);
        c.fillStyle=lit?'#fff0ba':'#ffe8bf18';c.fill(path);
        c.translate(lit?(i?1.7:-1.7):.5,1.56);
        c.fillStyle=lit?'#57301e':'#4c240b11';c.fill(path);
        c.restore();
        if(r.press&1<<i){
          c.save();c.translate(560,68);c.scale(1.87,2.03);
          c.fillStyle='#362016';c.fill(path);c.restore();
        }
      }
      if(r.traced){
        c.beginPath();c.ellipse(722,271,31,33,.1,0,tau);
        c.lineWidth=7;c.strokeStyle='#87531955';c.stroke();
      }
      map.needsUpdate=true;
    }
    pool.position.x+=((r.print===2?20.58:r.print===3?21.42:21)-pool.position.x)*.119;
    glint.position.x=pool.position.x;
    pool.intensity=.091+.003*sin(8*t);glint.material.opacity=.29+.031*sin(5*t);
  });
}

function oven(s,world){
  const {box,oval,rod,loop,metal,plain}=s;
  const x=8.295,z=23.608;
  box(8.333,.881,z,.484,.09,.53,dark);
  box(x,.932,z,.445,.042,.487,0x886159,s.mats.stone);
  oval(x,1.125,z,.225,.279,.223,0x915137,s.mats.plaster);
  rod([x,.956,z],[x,1.137,z],.224,0x94533b,s.mats.plaster);
  for(const y of [.964,.995,1.133,1.236,1.374]){
    const radius=y<1.15?.228:y<1.24?.212:.103;
    loop(x,y,z,radius,.009,y<1?bronze:dark);
  }
  rod([x,1.322,z],[x,1.411,z],.108,0x61301f,plain);
  loop(x,1.405,z,.102,.017,bronze);
  oval(x,1.406,z,.098,.009,.098,0x241812,plain);
  oval(8.096,1.078,z,.055,.123,.144,0x33190d,plain);
  oval(8.069,1.085,z,.045,.109,.122,0x140d08,plain);
  for(let i=0;i<12;i++){
    const a=(i+.5)*PI/12;
    oval(8.094,1.08+.119*sin(a),z+.146*cos(a),.035,.023,.026,i%2?0xaa6043:0x844330,s.mats.plaster);
  }
  for(let i=0;i<27;i++){
    const u=(s.rng()-.5)*.17;
    oval(8.036+.009*s.rng(),1.025+.045*s.rng(),z+u,.021,.012,.014,
      i%4?i%2?0xff8e1d:0xe13008:0x2b0f07,s.light);
  }
  const sparks=s.glow(7.995,1.07,z,.88,0xf47214);
  const glow=point(s,7.88,1.355,24.087,0xffa754,3.658);
  const light=point(s,7.86,.487,24.091,0xff9f50,1.69);
  const steam=vapour(s,world.wind,x,1.415,z,.898,1.32);
  s.ticks.push((t,r)=>{
    const awake=r.wicks===3||r.traced;
    const strength=(awake?1:.29)*(.955+.08*sin(t*6)+.061*cos(13*t));
    sparks.material.opacity=1.142*strength;
    glow.intensity=1.417*strength;light.intensity=.338*strength;
    steam.visible=awake;
  });
}

// Sample the torn edge at its real scale. The top face uses the same baked
// crust and blister locations as the close-up, with a separate crumb wall.
function flatbread(s,i){
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  path.setAttribute('d',edges[i]);
  const len=path.getTotalLength(),outline=[],scale=.001082,dx=i?-117:29;
  for(let k=0;k<175;k++){
    const p=path.getPointAtLength(len*k/175);
    outline.push(new T.Vector2((p.x+dx)*scale,-p.y*scale));
  }
  const geo=new T.ExtrudeGeometry(new T.Shape(outline),{depth:.031,bevelThickness:.006,bevelSize:.0021,bevelSegments:3});
  const {position,uv,normal}=geo.attributes;
  for(let j=0;j<position.count;j++){
    const x=position.getX(j),y=position.getY(j),z=position.getZ(j);
    if(j<geo.groups[0].count){
      uv.setXY(j,(x/scale+180)/360,(y/scale+188)/364);
      if(z>.02)normal.setXYZ(j,2.16*x,1.89*y,.97);
    }else uv.setXY(j,.5+atan2(y,x)/tau,(z+.006)/.043);
  }
  geo.rotateX(-PI/2).rotateY(-PI/2);
  const map=new T.CanvasTexture(piece(i));map.colorSpace=T.SRGBColorSpace;
  const crust=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00045,roughness:.84});
  const edge=paint(640,96,c=>{
    const wash=c.createLinearGradient(0,0,0,96);
    for(const [u,k] of [[0,'#92501d'],[.22,'#c5813e'],[.67,'#e4af65'],[1,'#ab5b18']])wash.addColorStop(u,k);
    c.fillStyle=wash;c.fillRect(0,0,640,96);
    for(let n=0;n<3050;n++){
      c.fillStyle=n%3?'#79401a44':'#fff4b16d';
      c.fillRect(s.rng()*640,s.rng()*96,1+4*s.rng(),1+3*s.rng());
    }
  });
  const crumb=new T.MeshStandardMaterial({map:edge,bumpMap:edge,bumpScale:.00065,roughness:.97});
  const bread=s.item(geo,[crust,crumb],8.259,1.056,24.52);
  const shape=new Path2D(edges[i]),ctx=piece(i).getContext('2d');
  for(let n=0;n<91;n++){
    const x=s.rng()*310-130,y=s.rng()*281-140;
    if(!ctx.isPointInPath(shape,x+180+dx,y+176))continue;
    s.oval(-y*scale,.037,(x+dx)*scale,.0038,.0013,.0016,n%3?0xf0d69e:oak,s.plain,bread);
  }
  return bread;
}

function breadBoard(s,world,after){
  const {box,mats}=s;
  box(8.29,.989,24.52,.486,.109,1.258,cedar);
  box(8.29,1.036,24.52,.494,.019,1.275,bronze);
  const table=paint(1080,432,c=>{
    c.drawImage(mats.wood.map.image,0,0,1080,432);
    c.fillStyle='#ae6f3e64';c.fillRect(0,0,1080,432);
    for(const i of [0,1]){
      c.save();c.translate(i?782:293,215);c.scale(1.14,1.038);c.translate(i?-117:29,0);
      const edge=new Path2D(edges[i]);
      c.lineJoin='round';c.lineWidth=16;
      c.strokeStyle='#512408af';c.fillStyle='#3d1804a8';c.stroke(edge);c.fill(edge);
      c.lineWidth=2;c.strokeStyle='#d39851';c.stroke(edge);
      c.beginPath();c.ellipse(i?94:-11,-115,34,14,.081,0,tau);c.fill();c.stroke();
      c.restore();
    }
    for(let i=0;i<1300;i++){
      c.fillStyle=i%2?'#41180959':'#f7ebce91';
      c.fillRect(s.rng()*1080,s.rng()*432,1+s.rng()*3,.65+s.rng()*2);
    }
    c.lineWidth=3;c.strokeStyle='#ebb678';c.strokeRect(9,9,1062,414);
  });
  table.anisotropy=4;
  s.item(new T.PlaneGeometry(1.16856,.467424).rotateX(-PI/2).rotateY(-PI/2),
    new T.MeshStandardMaterial({map:table,bumpMap:table,bumpScale:.0012,roughness:.55}),8.29,1.047,24.52);
  const loaves=[flatbread(s,0),flatbread(s,1)];
  const steam=vapour(s,world.wind,8.33,1.111,24.27,.48,.671);
  let swap=0,turn=0,slide=0,previous=-1;
  s.ticks.push((t,r)=>{
    const dt=s.fresh||previous<0||t<previous?1.05:Math.min(.09,t-previous);previous=t;
    const approach=(from,target,seconds)=>from+Math.sign(target-from)*Math.min(Math.abs(target-from),dt/seconds);
    const ease=u=>u*u*(3-2*u);
    swap=approach(swap,r.halves&1,.36);
    turn=approach(turn,r.halves&2?1:0,.36);
    slide=approach(slide,r.knocked?1:0,1.04);
    const phase=T.MathUtils.smoothstep;
    s.received=slide>.941;
    for(const i of [0,1]){
      const shift=(i?1:-1)*(ease(swap)-.5);
      const arch=sin(PI*swap)*(i?.036:.149)+.025*sin(PI*turn);
      const motion=i?slide:0;
      const dx=-.372*phase(motion,0,.42)+.512*phase(motion,.68,1);
      const drop=-.357*phase(motion,.34,.72);
      loaves[i].position.set(8.29+dx,1.052+arch+drop,24.516+.5291*shift);
      loaves[i].rotation.y=PI*(1-ease(turn));
      loaves[i].rotation.z=motion?-.52*sin(PI*phase(motion,.35,.69)):0;
      loaves[i].visible=motion<.993;
    }
    steam.visible=r.wicks===3||r.traced;
  });
  if(after)after(loaves,steam);
}

function bakery(s,world,after){
  oven(s,world);breadBoard(s,world,after);
  const {box,oval,rod,loop,metal,mats,group}=s;
  const z=24.52;
  box(8.325,.44,z,.461,.633,1.295,dark);
  box(8.191,.463,z,.27,.448,1.244,0x231512);
  for(const y of [.159,.868]){
    box(8.279,y,z,.456,.118,1.34,cedar);
    box(8.039,y+.019,z,.045,.026,1.36,bronze,metal);
  }
  // Dark recess, the dried crust and the ledge under the slot.
  box(8.052,.307,z,.054,.15,1.246,0x3f2013);
  box(8.045,.669,z,.131,.04,1.224,cedar);
  for(const u of [-.604,-.039,.604]){
    box(8.045,.515,z+u,.105,.584,.057,dark);
    for(const y of [.266,.754])box(8.035,y,z+u,.111,.053,.061,bronze,metal);
  }
  box(8.041,.446,z-.315,.042,.409,.512,cedar);
  for(const y of [.298,.581])box(8.011,y,z-.315,.033,.042,.456,bronze);
  box(8.064,.305,z+.287,.182,.031,.554,cedar);
  const heel=new T.TorusGeometry(.306,.029,8,39,1.173);
  const crust=s.item(heel,new T.MeshStandardMaterial({map:mats.wood.map,color:0xc67631,emissive:0x753709,emissiveMap:mats.wood.map,
    bumpMap:mats.wood.map,bumpScale:.0024,roughness:1}),8.012,.618,24.816);
  crust.rotation.order='YXZ';crust.rotation.set(0,-PI/2,-PI/2-.554);
  for(let j=0;j<31;j++){
    const u=(s.rng()-.5)*.919;
    oval(7.987,.621-.306*cos(u),24.815+.306*sin(u),.006,.003,.006,j%2?oak:dark);
    oval(8.017-s.rng()*.051,.323,24.565+s.rng()*.459,.01,.008,.013,j%2?cedar:dark);
  }
  const board=group(7.975,.445,24.825);
  for(let j=-2;j<=2;j++)box(0,0,j*.114,.042,.416,.112,0xcc915a,mats.wood,0,0,0,board);
  for(const y of [-.183,.181]){
    box(-.033,y,0,.021,.041,.576,dark,mats.wood,0,0,0,board);
    for(const side of both)oval(-.051,y,side*.243,.009,.009,.009,gold,metal,board);
  }
  for(const u of [-.239,.239])box(-.034,0,u,.021,.37,.027,bronze,mats.wood,0,0,0,board);
  oval(-.026,.043,.129,.016,.056,.054,bronze,metal,board);
  loop(-.044,.014,.129,.043,.0067,gold,'x',board);
  rod([-.039,.051,.129],[-.064,.051,.129],.012,gold,metal,board);
  const hush=s.glow(7.94,.734,24.78,.61,0x45cbe6,.23);
  const edge=birds('#225a70','#a5c4bb');
  const fold=new T.PlaneGeometry(.189,.498,16,22);
  const cloth=s.item(fold,new T.MeshStandardMaterial({map:edge,roughness:.69,
    side:T.DoubleSide,emissive:0x205670,emissiveMap:edge}),8.099,.709,24.782);
  const {position:p,uv}=fold.attributes;
  const crumbs=group(8.061,.699,24.786);
  for(let j=0;j<45;j++)oval(.113*s.rng()-.085,s.rng()*.007,s.rng()*.391-.186,
    .007,.004,.009,j%3?0xd99750:oak,s.plain,crumbs);
  let opening=0,reach=0,previous=-1,knockAt=0;
  s.ticks.push((t,r)=>{
    opening+=((r.bread===2?1:0)-opening)*(s.fresh?1:.107);
    reach+=((s.received?1:r.bread>=2?0:.201)-reach)*(s.fresh?1:.082);
    if(s.fresh||r.bread!==previous){previous=r.bread;knockAt=t;}
    const phase=t-knockAt;
    const call=r.bread===1&&phase<.753?Math.pow(Math.max(0,sin(phase*8*PI)),3):0;
    board.position.z=24.825-.579*opening;
    board.position.x=7.975-.015*call;
    hush.material.opacity=.138*call+reach*.38;
    cloth.visible=reach>.024;
    crumbs.visible=s.received;
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=1-uv.getY(i);
      const d=.474*v*reach;
      const bend=Math.max(0,d-.22);
      p.setXYZ(i,-Math.min(d,.22)-.022*sin(8*bend)+.014*bend*cos(t*6+u*11),
        -bend+.008*sin(12*u+d*9)+.019*v*sin(4*t+v*2)-v*v*.024,
        (u-.5)*.179+d*.117+.003*sin(v*64));
    }
    p.needsUpdate=true;fold.computeVertexNormals();
  });
}

function silkWindow(s){
  const {box,rod,loop,glow,metal}=s;
  const x=-8.64,y=2.036,z=24.597;
  box(x-.064,y,z,.105,1.094,2.446,dark);
  const paper=paint(1280,544,c=>{
    const light=c.createRadialGradient(677,253,55,647,255,804);
    for(const [k,col] of [[0,'#fff2bb'],[.38,'#e9b362'],[.71,'#b96b2c'],[1,'#6b3a21']])light.addColorStop(k,col);
    c.fillStyle=light;c.fillRect(0,0,1280,544);
    for(let i=0;i<23600;i++){
      c.fillStyle=i%3?'#fff6bc26':'#542f1b22';
      c.fillRect(1280*s.rng(),544*s.rng(),22*s.rng()+.61,1.4*s.rng()+.6);
    }
    // Leaves in the yard soften the corners of the backlit paper.
    c.save();c.filter='blur(9px)';c.fillStyle='#42261e87';c.strokeStyle='#42261e87';
    c.lineWidth=12;c.stroke(new Path2D('M1200 570Q1070 290 864 -50M-50 400Q233 337 362 -22'));
    for(let j=0;j<35;j++){
      const b=s.rng()*487;
      c.beginPath();
      c.ellipse(j%2?909+.54*b:351-.91*b,b+39*s.rng(),10+11*s.rng(),35+s.rng()*54,(j%2?-.5:.6)+(s.rng()-.5)*2.56,0,tau);
      c.fill();
    }
    c.restore();
    c.strokeStyle='#b87c3a7e';c.lineWidth=2;
    c.strokeRect(412,57,461,432);
  });
  const windowMat=new T.MeshBasicMaterial({map:paper});
  const pane=s.item(new T.PlaneGeometry(2.348,1.002),windowMat,x,y,z);
  pane.rotation.y=PI/2;
  for(const d of both){
    box(x+.021,y+d*.526,z,.139,.086,2.574,cedar);
    box(x+.047,y+d*.431,z,.064,.025,2.357,dark);
    box(x+.075,y+d*.526,z,.044,.011,2.59,bronze,metal);
    box(x+.018,y,z+1.177*d,.126,1.076,.067,cedar);
    for(const u of [.677,.728,.894,1.065]){
      box(x+.04,y,z+d*u,.043,.992,.029,dark);
      for(const v of both)box(x+.04,y+v*.459,z+d*u,.074,.084,.055,bronze,metal);
    }
    for(let j=-1;j<=1;j++){
      const b=z+d*.891,k=y+j*.286;
      for(const v of both)for(const u of both){
        rod([x+.048,k+.137*u,b],[x+.048,k,b+v*.147],.013,cedar);
      }
      loop(x+.057,k,b,.054,.008,gold,'x');
    }
  }
  function writing(w,draw){
    const tex=paint(w,442,draw);
    const a=s.item(new T.PlaneGeometry(w*.001842,.816),new T.MeshBasicMaterial({
      map:tex,transparent:true,depthWrite:false}),x+.013,y,z);
    a.rotation.y=PI/2;return a;
  }
  const silk=writing(488,c=>{
    c.fillStyle='#472312';c.textAlign='center';c.textBaseline='middle';
    c.font='315px Clerk, serif';c.fillText('綾',244,222);
  });
  const ink=writing(1032,c=>{
    c.fillStyle='#361609';c.beginPath();c.rect(478,0,434,442);c.clip();
    autograph(c,337,232,318,false);
  });
  const overlay=writing(1032,c=>{
    c.save();c.translate(524,228);c.rotate(-.014);c.fillStyle='#f2c67c8c';
    c.fillRect(-370,-193,724,378);
    for(let i=0;i<9500;i++){
      c.fillStyle=i%3?'#43211b18':'#fffce036';
      c.fillRect(-370+s.rng()*724,-193+s.rng()*378,.4+14*s.rng(),.56+1.33*s.rng());
    }
    c.restore();
    c.fillStyle='#153342';autograph(c,337,232,318,false);
    c.beginPath();c.ellipse(650,366,53,47,-.29,.1,6.17);c.lineWidth=5;c.strokeStyle='#b53724';c.stroke();
  });
  overlay.position.x+=.005;
  const glowL=glow(x+.122,y-.102,z+.824,1.948,0xffa748);
  const glowR=glow(x+.122,y+.087,z-.785,1.87,0xff9948);
  const fire=point(s,x+.56,y-.161,z,0xffaf58,4.656);
  let shown=false,since=0,cover=0;
  s.ticks.push((t,r)=>{
    const answer=r.wicks===3||r.traced;
    if(answer!==shown){shown=answer;since=t;}
    const age=t-since;
    const flicker=answer&&age<1.44?.83-.59*cos(8.72*age):1;
    const level=answer?flicker:r.ending==='market'?.41:.088;
    const breath=level*(1+.042*sin(4*t)-.013*sin(6.3*t));
    fire.intensity=1.343*breath;
    windowMat.color.setScalar(.077+1.188*breath);
    glowL.material.opacity=.52*breath;glowR.material.opacity=.32*breath;
    silk.visible=r.bread<2&&r.ending==='market';
    cover+=((r.done?1:0)-cover)*(s.fresh?1:.12);
    ink.visible=r.bread>=2&&cover<.995;
    overlay.visible=cover>.009;overlay.position.y=y-.106*(1-cover);
    overlay.material.opacity=cover;
  });
}

// The same market remains navigable between acts. Capture light colours
// when entering and restore them on leaving, including the original fog.
const weather={
  2:[0x839aa4,.011,0xb8defc,2.04,0x9acce9,0x7b7770,1.56,0x94b8d4],
  3:[0x475e74,.015,0x94b4ed,.94,0x83a7e6,0x776069,1.28,0x486899],
  4:[0x657085,.013,0xaccafa,1.65,0x81b1cf,0x907468,1.47,0x6a86a6],
  5:[0xa66950,.012,0xffa258,2.27,0xdba48c,0x765560,1.63,0xcc876a],
  6:[0xf0b570,.015,0xffbd70,2.53,0xc2b4ba,0x9e5e37,1.39,0xffb064]
};

export function riverScene(scene,world,mats){
  const sets=new Map(),market=setBuilder(mats);
  marketDetails(market,world);market.finish();
  market.root.name='market-fieldbook';scene.add(market.root);
  let active=false,touring=false,chapter=0,set,original,outer;
  let progress;
  function roadside(seen,delivered,elapsed){
    progress={seen,delivered};
    outer?.roadside(seen,delivered,elapsed);
  }
  function road(){
    if(!outer){
      outer=beyondGate(setBuilder(mats),scene,world,flatbread,vapour);
      if(progress)outer.roadside(progress.seen,progress.delivered);
    }
    return outer;
  }
  function tour(enabled){
    if(enabled===touring||active)return;
    touring=enabled;
    if(enabled)road().enter();
    else outer.leave();
  }
  function light(data){
    const sun=scene.children.find(m=>m.isDirectionalLight),ambient=scene.children.find(m=>m.isHemisphereLight);
    const sky=scene.children.find(m=>m.material?.map===mats.sky);
    if(!data)return [scene.fog.color.getHex(),scene.fog.density,sun.color.getHex(),sun.intensity,
      ambient.color.getHex(),ambient.groundColor.getHex(),ambient.intensity,sky.material.color.getHex()];
    scene.fog.color.set(data[0]);scene.fog.density=data[1];
    sun.color.set(data[2]);sun.intensity=data[3];
    ambient.color.set(data[4]);ambient.groundColor.set(data[5]);ambient.intensity=data[6];
    sky.material.color.set(data[7]);
  }
  function leave(){
    if(!set)return;
    if(chapter>=5)outer.leave();
    scene.remove(set.root);
    for(const b of set.blocks){
      const index=world.blocks.indexOf(b);
      if(index!==-1)world.blocks.splice(index,1);
    }
    light(original);chapter=0;set=null;market.root.visible=true;
  }
  function visible(on){
    if(touring)tour(false);
    if(active===on)return;
    active=on;
    if(on)original=light();
    else leave();
  }
  function update(t,r){
    if(!active)return;
    const next=r.chapter||2;
    if(!weather[next])return;
    if(chapter!==next){
      leave();chapter=next;
      if(!sets.has(chapter)){
        const s=setBuilder(mats);s.root.name='market-chapter-'+chapter;
        if(chapter===2){
          const emblem=birds('#123750','#edcc80');
          loom(s);warehouse(s,emblem);scales(s);floorCloth(s,emblem);
          missingRoof(s);leads(s,emblem);
        }else if(chapter===3){
          evening(s,world);wellPaper(s);bakery(s,world);silkWindow(s);localLights(s,scene);
        }else{
          s.sources=[];
          const evidence=after=>{
            bakery(s,world,after);
            leads(s,birds('#123750','#edcc80'));
          };
          const viewer=scene.children.find(m=>m.isDirectionalLight).target.position;
          finaleScene(s,chapter,{birds,waterDesk,point,slip,oilFlame,evidence,viewer});
          localLights(s,scene);
        }
        s.finish();sets.set(chapter,s);
      }
      if(chapter>=5)road().enter();
      set=sets.get(chapter);scene.add(set.root);world.blocks.push(...set.blocks);
      set.fresh=true;
      market.root.visible=chapter<3;
      light(weather[chapter]);
    }
    if(chapter>=5)outer.update(t,weather[chapter]);
    for(const tick of set.ticks)tick(t,r);
    set.fresh=false;
  }
  return {visible,update,tour,roadside};
}
