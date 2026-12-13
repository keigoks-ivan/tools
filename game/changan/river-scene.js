import * as T from 'three';
import { instances, paint, random } from './environment.js';
import { autograph } from './handwriting.js';

const {sin,cos,PI,hypot,atan2}=Math;
const tau=2*PI;
const dark=0x613c2b,cedar=0xbb7648,oak=0xdeaa6d,gold=0xdca858,bronze=0x8c5d32;
const indigo=0x366984,silk=0x50c3d5,red=0xba3820;
const both=[-1,1];

// Reuse timber, tile and plaster from the district. Moving assemblies get
// their own local batch so hinges, the balance and the loom can move as one.
function setBuilder(mats){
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
  s.item(new T.PlaneGeometry(h*.88,h),smoke,x,y+h*.5,z);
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
function waterDesk(s,x,y,z,radius,visible){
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

// The same market remains navigable between acts. Capture light colours
// when entering and restore them on leaving, including the original fog.
const weather={
  2:[0x839aa4,.011,0xb8defc,2.04,0x9acce9,0x7b7770,1.56,0x94b8d4]
};

export function riverScene(scene,world,mats){
  const sets=new Map(),market=setBuilder(mats);
  marketDetails(market,world);market.finish();
  market.root.name='market-fieldbook';scene.add(market.root);
  let active=false,chapter=0,set,original;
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
    scene.remove(set.root);
    for(const b of set.blocks){
      const index=world.blocks.indexOf(b);
      if(index!==-1)world.blocks.splice(index,1);
    }
    light(original);chapter=0;set=null;
  }
  function visible(on){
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
        const emblem=birds('#123750','#edcc80');
        loom(s);warehouse(s,emblem);scales(s);floorCloth(s,emblem);
        missingRoof(s);leads(s,emblem);
        s.finish();sets.set(chapter,s);
      }
      set=sets.get(chapter);scene.add(set.root);world.blocks.push(...set.blocks);
      light(weather[chapter]);
    }
    for(const tick of set.ticks)tick(t,r);
  }
  return {visible,update};
}
