import * as T from 'three';
import { instances, leafSpray, paint, random, trunkMaterial } from '../changan/environment.js';

const {PI,cos,sin}=Math,sides=[-1,1];

// Stagger the forks up the trunk, keeping the lower branches above the riders.
// Foliage shares the district's wind clock, with the movement rooted at each stem.
export function autumnGrove(s,trees,palette=[0xf3a33c,0xe77d24,0xe6b544,0xd95716,0xb7aa3c]){
  const rng=random(7361),limbs=[],leaves=[],shade=[];
  function limb(x,y,z,u,v,w,r){
    const d=Math.hypot(u-x,w-z);
    limbs.push([(x+u)/2,(y+v)/2,(z+w)/2,r,Math.hypot(d,v-y),r,0xffffff,Math.atan2(u-x,w-z),Math.atan2(d,v-y)]);
  }
  for(const [x,z,h] of trees){
    const near=Math.abs(x)<50&&z>-90&&z<160;
    const upright=rng()<.28,spread=upright ? .22:.39;
    const tone=new T.Color(palette[Math.floor(rng()*palette.length)]);
    const dx=rng()-.5,dz=rng()-.5;
    const r=Math.min(.315,.019*h+.062);
    shade.push([x-.4,.021,z,r*12,r*10,1,0x29180e,0,-PI/2]);
    for(let i=0;i<6;i++){
      const a=1.047*i+rng()*.38;
      limb(x,.32,z,x+cos(a)*.85,-.082,z+sin(a)*.85,r*.46);
    }
    let X=x,Y=-.09,Z=z;
    for(let j=0;j<=8;j++){
      const f=j===0?.115:.216+j*.081;
      const u=x+dx*f*2+rng()*.19-.09,v=h*f,w=z+dz*f*2+rng()*.19-.09;
      limb(X,Y-.09,Z,u,v+.12,w,r*(j===0?1.54:1.14-.105*j));
      X=u;Y=v;Z=w;
      if(j<2)continue;
      for(let k=0;k<2;k++){
        const a=2.4*j+PI*k+rng()*.8,reach=h*spread*(.73+.4*rng())*(1-.067*(j-3)**2*.4);
        const A=X+.53*reach*cos(a+.28),B=Y+reach*(upright ? .85:.29)+.26,C=Z+.53*reach*sin(a+.28);
        limb(X,Y,Z,A,B,C,.124-j*.008);
        for(let m=-1;m<=1;m++){
          const phi=a+m*(.72+rng()*.57),l=reach*(.32+.35*rng());
          const U=A+l*cos(phi),V=B+l*(upright?1.24:.53)+rng()*.77,W=C+l*sin(phi);
          limb(A,B,C,U,V,W,.051);
          const amount=near&&!s.small?10:6;
          for(let i=0;i<amount;i++){
            const dir=i*2.4+phi,t=rng()*1.38,size=(near?1.6:2)+rng()*.78;
            const color=tone.clone().multiplyScalar((.48+.67*rng())*(.59+.52*V/h));
            if(i%4===0)color.g*=1.43;
            leaves.push([U+cos(dir)*t,V+rng()*1.64-.49,W+sin(dir)*t,size,size*1.09,1,
              color,dir,.12+rng()*2.1,rng()*2-1]);
          }
        }
      }
    }
  }
  const bark=trunkMaterial();
  bark.color.setHex(0xd9cbbc);
  instances(s.root,new T.CylinderGeometry(.66,1,1,s.small?5:7,1,true),bark,limbs);
  const spray=leafSpray(rng);
  const canopy=new T.MeshLambertMaterial({map:spray,alphaTest:.37,side:T.DoubleSide});
  canopy.onBeforeCompile=shader=>{
    shader.uniforms.wind=s.wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 p=instanceMatrix[3].xyz;
      float breeze=wind*1.49+.48*p.x+.27*p.z;
      transformed.x+=uv.y*(.095*sin(breeze)+.028*cos(breeze*2.6+p.y));
      transformed.y+=uv.y*.052*cos(breeze*1.6+uv.x);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.39,.29,.13)*(.48+.52*vMapUv.y);
      #include <opaque_fragment>`);
  };
  instances(s.root,new T.PlaneGeometry(),canopy,leaves);
  const map=paint(96,96,c=>{
    const g=c.createRadialGradient(48,48,2,48,48,48);
    g.addColorStop(0,'#ffffffbb');g.addColorStop(.37,'#ffffff52');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,96,96);
  });
  instances(s.root,new T.PlaneGeometry(),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),shade,false,false);
}

// The second storey is set back behind an open gallery. Only the eaves
// project into the playable street at the edge of the southern market.
export function tradingHalls(s){
  const {box,mats}=s,windows=[],roofs=[];
  const paper=paint(256,256,c=>{
    const silk=c.createLinearGradient(0,0,0,256);
    silk.addColorStop(0,'#341f16');silk.addColorStop(.67,'#e7aa61');silk.addColorStop(1,'#af6742');
    c.fillStyle=silk;c.fillRect(0,0,256,256);
    c.fillStyle='#49241a';
    for(let i=0;i<=256;i+=16)c.fillRect(i-2,0,4,256);
    for(let i=0;i<=256;i+=64)c.fillRect(0,i-3,256,6);
    for(const x of [0,64,128,192,256]){
      c.fillRect(x-4,0,8,256);
      for(const y of [32,224]){
        c.save();c.translate(x,y);c.rotate(PI/4);
        c.fillRect(-13,-13,26,26);c.fillStyle='#d59841';c.fillRect(-6,-6,12,12);c.restore();
      }
    }
    c.strokeStyle='#32190e';c.lineWidth=15;c.strokeRect(0,0,256,256);
  });
  paper.anisotropy=4;
  const tiles=paint(128,128,c=>{
    for(let i=0;i<4;i++){
      const x=i*32;
      const g=c.createLinearGradient(x,0,x+32,0);
      for(const [p,col] of [[0,'#343236'],[.16,'#978f86'],[.24,'#49403b'],[.52,'#554f4e'],[1,'#716d68']])g.addColorStop(p,col);
      c.fillStyle=g;c.fillRect(x,0,32,128);
      for(let j=0;j<3;j++){
        c.fillStyle='#231c1cb3';c.fillRect(x,j*43,32,3);
        c.fillStyle='#ffedd855';c.fillRect(x,3+j*43,32,1);
      }
    }
  });
  tiles.wrapS=tiles.wrapT=T.RepeatWrapping;tiles.anisotropy=4;
  const roof=new T.PlaneGeometry(2,2,32,14),{position:p,uv}=roof.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getY(i),f=Math.max(Math.abs(z),Math.abs(x)*1.6-.6);
    p.setXYZ(i,x,Math.max(0,1-f)**1.5+.23*(x*z)**4,-z);
    uv.setXY(i,x*13,Math.abs(z)*6);
  }
  roof.computeVertexNormals();
  const red=0x994532,black=0x4f3024;
  for(const d of sides)for(const [z,w,upper] of [[81,10,false],[101,10,true],[122,11,false],[144,11,true],[165,10,false]]){
    const a=-d*PI/2;
    const beam=(u,y,v,width,h,depth,col,mat=mats.wood,tilt=0)=>
      box(d*(68.8-v),y,z+d*u,width,h,depth,col,mat,a,0,tilt);
    const pitch=(h,width,depth,rise)=>{
      roofs.push([68.8*d,h,z,width,rise,depth,0xd4ddeb,a]);
      beam(0,h+rise,0,width*.91,.33,.44,0x544a43,mats.stone);
      for(const k of sides)beam(k*width*.46,h+rise+.23,0,.36,.78,.42,0x57453a,mats.stone,-k*.26);
      beam(0,h-.22,depth-.84,width*1.84,.38,.39,black);
      beam(0,h-.36,depth-.55,width*1.88,.077,.1,0xb67d47);
    };
    beam(0,.34,0,2*w,.65,12,0x907765,mats.stone);
    for(let level=0;level<=(upper?1:0);level++){
      const y=.65+level*4.31,r=w-1.52*level;
      beam(0,y+2,-.9,2*r,4,8.48,0xc6a079,mats.plaster);
      if(z===81||z===165){
        const side=z===81?-1:1,edge=z+side*(r+.04);
        windows.push([68.8*d,y+2,edge,3.7,2,1,0xb29270,side<0?PI:0]);
        for(const v of [-4.82,-2,2,3.2])beam(d*side*r,y+2,v,.23,4,.2,red);
        for(const dh of [.84,3.1])beam(d*side*r,y+dh,-.9,.23,.17,8.4,red);
      }
      beam(0,y+3.71,4.07,2*r+.3,.52,1.86,black);
      for(let j=0;j<6;j++){
        const u=r*(j*.4-1);
        beam(u,y+1.97,5.38,.29,4.13,.31,red);
        beam(u,y+.18,5.38,.45,.36,.47,0x958775,mats.stone);
        beam(u,y+3.38,5.38,.64,.26,.54,red);
        beam(u,y+3.63,5.55,1.12,.26,.93,0x654633);
        if(j===5)continue;
        const centre=u+r*.2;
        windows.push([d*(68.8-3.37),y+1.87,z+d*centre,r*.365,2.88,1,
          (j+z+level)%3?0xb79572:0x675142,a]);
        if(level)beam(centre,y+.58,5.34,r*.4,.82,.19,red);
      }
      if(level)beam(0,y+1.12,5.41,r*2,.17,.24,red);
      beam(0,y+3.87,5.41,r*2,.17,.24,red);
    }
    if(upper){
      beam(0,4.81,0,2*w,.35,11.7,black);
      pitch(8.96,w+.12,7.32,3.37);
    }
    pitch(4.69,w+.25,7.23,upper?1.41:2.82);
  }
  instances(s.root,new T.PlaneGeometry(),new T.MeshStandardMaterial({map:paper}),windows,false);
  instances(s.root,roof,new T.MeshStandardMaterial({map:tiles,bumpMap:tiles,bumpScale:.031,side:T.DoubleSide}),roofs);
}

// Woven roundels on the silk drops in front of the pass.
export function gateSilks(s){
  const {box,mats}=s,drops=[],lamps=[];
  const map=paint(256,768,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,256,768);
    c.strokeStyle=c.fillStyle='#c39437';
    for(const j of [7,12,27,34]){
      c.lineWidth=j===12?4:2;c.strokeRect(j,j,256-2*j,768-2*j);
    }
    for(let j=21;j<751;j+=14)for(const x of [20,236]){
      c.save();c.translate(x,j);c.rotate(PI/4);c.fillRect(-3,-3,6,6);c.restore();
    }
    c.translate(128,384);
    for(const y of [-234,0,234]){
      c.save();c.translate(0,y);if(y)c.scale(.69,.69);
      for(const r of [22,72,87]){
        c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke();
      }
      for(let j=0;j<16;j++){
        c.rotate(PI/8);
        c.beginPath();c.arc(79,0,3,0,2*PI);c.fill();
        c.beginPath();c.ellipse(46,0,23,j%2?4:8,0,0,2*PI);c.stroke();
        if(j%2===0)c.fill();
      }
      c.restore();
    }
    for(const sign of sides)for(const x of [-55,0,55]){
      c.save();c.translate(x,sign*132);c.scale(.72,1.35);c.rotate(PI/4);
      for(const r of [9,18])c.strokeRect(-r,-r,2*r,2*r);
      c.restore();
    }
    for(let x=-128;x<128;x++){
      c.fillStyle='rgba(55,22,14,'+(.12+.092*sin(x*.088)+.025*cos(x*.37))+')';
      c.fillRect(x,-384,1,768);
    }
  });
  map.anisotropy=8;
  const fabric=new T.MeshStandardMaterial({map,side:T.DoubleSide});
  fabric.onBeforeCompile=shader=>{
    shader.uniforms.wind=s.wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float fold=sin(uv.x*23.+uv.y*1.8);
      transformed.z+=.061*fold+pow(1.-uv.y,2.)*(.23+.21*sin(wind*1.8+uv.y*5.+instanceMatrix[3].x));`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 thread=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb=mix(vec3(.94,.48,.109),diffuseColor.rgb,smoothstep(.067,.35,thread.b))*thread.r;`);
  };
  for(const d of sides){
    box(d*22,9.25,-121.93,14.2,.48,6.04,0x66341f);
    box(d*22,9.71,-121.93,14.5,.42,6.59,0x574d49,mats.tile,0,.103);
    for(const k of [16.1,22.1,27.91]){
      box(d*k,4.59,-120.4,.49,9.18,.52,0x943623);
      box(d*k,.56,-120.4,.83,1.12,.85,0x947e6d,mats.stone);
      box(d*k,8.79,-120.4,1.46,.42,1.66,0x873523);
    }
    for(const k of [6,12,19,25]){
      const x=d*k;
      drops.push([x,5.1,-119.19,2.12,7.94,1,k%2?0x205365:0xae3421]);
      box(x,9.13,-119.19,2.69,.17,.17,0x744133);
      for(const sign of sides)box(x+sign*1.35,9.13,-119.19,.13,.25,.25,0xdca658,s.metal);
    }
    for(const k of [4.16,9.05,15.55,22]){
      const x=d*k,z=-118.62;
      box(x,8.8,z-.84,.14,.16,2.21,0x553023);
      box(x,8.05,z,.055,1.53,.055,0x65402e);
      lamps.push([x,6.47,z,.57,1.49,.57,0xffae48]);
      for(const y of [5.72,7.22]){
        box(x,y,z,1.07,.18,1.07,0x5c3226);
        box(x,y+.09,z,1.11,.059,1.11,0xd5984e,s.metal);
      }
      for(let j=0;j<8;j++){
        const phi=j*PI/4;
        box(x+.56*cos(phi),6.47,z+.56*sin(phi),.047,1.46,.047,0x5e2517);
      }
      for(const y of [5.91,7.03])box(x,y,z,1.12,.044,1.12,0xa4662c);
      box(x,5.34,z,.102,.71,.102,0x9e301b,mats.cloth);
    }
  }
  instances(s.root,new T.PlaneGeometry(1,1,32,10),fabric,drops);
  instances(s.root,new T.CylinderGeometry(1,1,1,8),new T.MeshStandardMaterial({map:mats.cloth.map,emissive:0xf68c26,emissiveIntensity:1.47}),lamps,false);
}
