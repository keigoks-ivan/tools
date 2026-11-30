import * as THREE from 'three';
import {Faces} from '../city-facades.mjs';

const lime=0xe5dec8,timber=0x695647;
const pastels=[0xfff1dd,0xf8ffef,0xf7e4d3,0xf3ece0,0xd8ebe3,0xffefdc];
const roofs=[0xeac1a1,0xcab6a1,0xe0c2ae,0xf5dcc2,0xceae96];

export function heritageKit(p,world,root){
  if(typeof document!=='undefined' && !world.penangAtlas){
    const map=new THREE.TextureLoader(new THREE.LoadingManager()).load(new URL('./george-town.webp',import.meta.url).href);
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;world.penangAtlas=map;
  }
  const faces=new Faces(new THREE.MeshStandardMaterial({map:world.penangAtlas??null,vertexColors:true,roughness:.88}));
  function surface(pts,tile,tint=0xffffff,v0=0,v1=1){
    const u=(tile%4)/4,v=tile<4?.5:0,du=.001,dv=.002;
    const bottom=v+dv+v0*(.5-2*dv),top=v+dv+v1*(.5-2*dv);
    faces.quad(pts,[[u+du,bottom],[u+.25-du,bottom],[u+.25-du,top],[u+du,top]],tint);
  }
  // Each bay has an upper floor projecting over a recessed shop entrance.
  // Work in street-local coordinates so the arcades can turn a corner.
  function bay(x,z,yaw,width,height,depth,style,seed,detailed){
    const c=Math.cos(yaw),s=Math.sin(yaw),w=width*.5,front=depth*.5,door=front-2.1,storey=height*.40;
    const xyz=(u,y,v)=>[x+u*c+v*s,y,z-u*s+v*c];
    const box=(u,y,v,ww,hh,dd,tint)=>p.box(...xyz(u,y,v),ww,hh,dd,tint,yaw);
    const wallFace=(v,y,h,tile,tint,lo,hi)=>surface([xyz(-w,y,v),xyz(w,y,v),xyz(w,h,v),xyz(-w,h,v)],tile,tint,lo,hi);
    const tint=pastels[seed%pastels.length],tiles=roofs[seed%roofs.length];
    wallFace(front,storey,height,style,tint,.42,1);
    wallFace(door,.30,storey,style,0xc8c2b0,0,.42);
    surface([xyz(w,.26,-front),xyz(-w,.26,-front),xyz(-w,height,-front),xyz(w,height,-front)],7,0xc7b498);
    for(const side of [-1,1]){
      const v=side===1?front:-front;
      surface([xyz(side*w,.26,v),xyz(side*w,.26,-v),xyz(side*w,height,-v),xyz(side*w,height,v)],7,tint);
    }
    surface([xyz(-w,.31,front+1.35),xyz(w,.31,front+1.35),xyz(w,.31,door),xyz(-w,.31,door)],6,0xc8bdaa);
    box(0,storey-.14,front-.9,width,.35,2.4,lime);
    box(-w+.24,storey/2,front-.16,.55,storey,.59,lime);
    box(0,height+.17,front,width+.12,.38,.68,lime);
    // A real open airwell between two roof pitches admits light into the long lot.
    const well=depth*.15,ridge=height+width*.21,eave=height-.13;
    for(const [a,b] of [[-front,-well-.4],[-well+1.3,front]]){
      const mid=(a+b)/2;
      for(const [hi,hy,lo,ly] of [[b,eave,mid,ridge],[mid,ridge,a,eave]]){
        surface([xyz(-w,hy,hi),xyz(w,hy,hi),xyz(w,ly,lo),xyz(-w,ly,lo)],4,tiles);
      }
      for(const side of [-1,1]){
        const first=side>0?b:a,last=side>0?a:b;
        surface([xyz(side*w,eave,first),xyz(side*w,eave,last),xyz(side*w,ridge,mid),xyz(side*w,ridge,mid)],7,tint);
      }
    }
    if(style===2){
      box(0,height+.8,front,w*1.25,1,.55,lime);
      box(0,height+1.5,front,w*.74,.49,.52,tint);
    }
    if(detailed){
      box(-w+.24,.68,front-.16,.80,1.18,.82,0xbaad9d);
      box(-w+.24,storey-.55,front-.16,.88,.42,.80,lime);
      if(seed%7===0){
        box(0,storey+.24,front+.64,w*1.48,.29,1.55,lime);
        box(0,storey+1.18,front+1.31,w*1.48,.09,.12,timber);
        for(let k=-3;k<=3;k++)box(w*k*.23,storey+.74,front+1.31,.08,.86,.10,timber);
      }
      if(seed%4===0){
        const awning=[0x527b72,0xab714d,0xb79469][seed%3],edge=front+2.7;
        const a=xyz(-w+.45,storey+.1,front),b=xyz(-w+.45,storey-.57,edge);
        surface([b,xyz(w-.45,storey-.57,edge),xyz(w-.45,storey+.1,front),a],7,awning);
        box(0,storey-.68,edge,width-.88,.24,.14,awning);
      }
    }
    p.wall(x,z,Math.abs(c)*width+Math.abs(s)*depth,Math.abs(s)*width+Math.abs(c)*depth,height);
  }
  function pierHouse(x,z,frontSide,w,d,h,seed){
    const y=2.45,f=z+frontSide*d/2,b=z-frontSide*d/2,left=x-w/2,right=x+w/2;
    const tint=pastels[seed%6];
    const face=(ax,az,bx,bz,tile,col)=>surface([[ax,y,az],[bx,y,bz],[bx,y+h,bz],[ax,y+h,az]],tile,col);
    face(left,z+d/2,right,z+d/2,3,tint);face(right,z-d/2,left,z-d/2,3,tint);
    face(left,z-d/2,left,z+d/2,5,0xc4b2a0);face(right,z+d/2,right,z-d/2,5,0xb8ac99);
    const ridge=y+h+2.1,back=z-d*.59,fore=z+d*.59,base=y+h-.14;
    const roofColor=[0xb4aba3,0xc79e82,0x949e9d,0xd9ccaf][seed%4];
    for(const [a,ay,bb,by] of [[left-.8,base,x,ridge],[x,ridge,right+.8,base]]){
      p.panel([[a,ay,fore],[bb,by,fore],[bb,by,back],[a,ay,back]],3,roofColor);
    }
    for(const end of [1,-1]){
      const v=z+end*d*.5;
      surface([[x-end*w/2,base,v],[x+end*w/2,base,v],[x,ridge,v],[x,ridge,v]],5,0xc3ae97);
    }
    for(const side of [-1,1]){
      const xx=x+side*(w/2+.06),zz=z+d*.13;
      p.box(xx,y+h*.54,zz,.12,1.18,1.65,0x484a40);
      p.box(xx+side*.12,y+h*.54,zz+.73,.12,1.32,.45,0x809388);
      p.box(xx+side*.19,y+h*.71,zz,.72,.12,2.12,0x9b9e87,0,0,side*.17);
      p.beam([x+side*(w/2-.50),.53,z-d*.38],[x+side*(w/2-.50),2.27,z+d*.38],.12,.13,timber);
    }
    if(seed%3===0){
      p.put('pole',x+w*.33,y+h+.47,z+d*.26,.63,.96,.63,0x536462);
      p.box(x-w*.25,y+h*.50,b,.83,.70,.55,0x9ba9a2);
    }
    p.box(x,y-.18,z,w+.48,.37,d+.5,timber);p.wall(x,z,w,d,y+h);
    for(const xx of [left+.65,right-.65])for(const zz of [f-frontSide*.6,b+frontSide*.6])
      p.box(xx,1.25,zz,.44,2.5,.44,0x64574b);
    p.box(x,y-.1,f+frontSide*.99,w,.26,2.4,0x998575);
    p.box(x,y+h-.35,f+frontSide*.9,w+.4,.17,2.7,roofColor,0,frontSide*.13);
    for(const u of [-.41,.41])p.box(x+u*w,y+h*.45,f+frontSide*2,.15,h*.92,.15,timber);
  }
  return {surface,bay,pierHouse,finish:()=>faces.finish(root,'喬治市石灰店屋與海墘木構')};
}

// Keep the clock faces and the open belfry visible above the lower shophouses.
export function jubileeClock(p,x,z){
  const white=0xe9e4cf,gold=0xc4a36a;
  for(let j=0;j<4;j++)p.box(x,.27+j*.36,z,8.6-j*.55,.42,8.6-j*.55,white);
  p.box(x,6.2,z,5.7,9.8,5.7,white);p.wall(x,z,7.5,7.5,18.6);
  for(const y of [3.1,7.7,9.9,13.7])p.box(x,y,z,6.35,.46,6.35,gold);
  p.box(x,11.8,z,5.45,3.65,5.45,white);
  for(let i=0;i<4;i++){
    const t=i*Math.PI/2,nx=Math.sin(t),nz=Math.cos(t);
    const place=(u,v,y)=>[x+u*nz+v*nx,y,z-u*nx+v*nz];
    p.box(...place(0,2.89,5.35),2.15,3.85,.15,0x796f5e,t);
    p.put('arch',...place(0,3.02,6.55),3.3,1.64,.46,white,t);
    p.put('dial',...place(0,2.82,11.95),1.28,1.28,.16,0x4b514b,t);
    p.put('dial',...place(0,2.94,11.95),1.10,1.10,.10,0xf6efce,t);
    p.box(...place(0,3.06,12.30),.095,.77,.07,0x3f423b,t);
    p.box(...place(.23,3.07,11.95),.56,.10,.08,0x3f423b,t);
    p.put('arch',...place(0,2.10,15.55),4.5,1.52,.45,white,t);
  }
  for(const a of [-1,1])for(const b of [-1,1])p.put('pole',x+a*2.02,15.36,z+b*2.02,.32,3,.32,white);
  p.box(x,17.05,z,5.2,.42,5.2,white);p.put('dome',x,17.12,z,2.78,2.83,2.78,gold);
  p.put('pole',x,20.25,z,.11,1.1,.11,white);
}

// Sea-facing timber pavilion. The tiled pitches turn up at the four corners.
export function jettyPavilion(p,kit,x,z){
  const w=5.4,d=4.1,red=0x904b3f,stone=0xc8b793;
  p.box(x,2.54,z,11.3,.43,8.8,0xa48a70);
  p.wall(x,z,11.3,8.8,2.76,2.32);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    p.put('pole',x+sx*w*.86,4.48,z+sz*d*.84,.23,3.6,.23,red);
    p.box(x+sx*w*.86,3,z+sz*d*.84,.61,.55,.61,stone);
    p.put('pole',x+sx*w*.86,1.35,z+sz*d*.84,.31,2.7,.31,timber);
  }
  for(const side of [-1,1]){
    p.box(x,6.1,z+side*d*.82,10.7,.39,.29,red);
    const roof=(i,t)=>{
      const u=i/4,corner=Math.pow(Math.abs(u),4);
      return [x+u*(w+.75),8.45-2.15*t+.61*t*t+corner*(.36+.72*t),z+side*(d+1.0)*t];
    };
    for(let i=-4;i<4;i++)for(let j=0;j<3;j++){
      const a=j/3,b=(j+1)/3,quad=[roof(i,b),roof(i+1,b),roof(i+1,a),roof(i,a)];
      kit.surface(side<0?quad.reverse():quad,4,0xb4bca2);
      if(j===2)p.beam(roof(i,b),roof(i+1,b),.18,.15,0x668a80);
      if(j===0 && side===1)p.beam(roof(i,0),roof(i+1,0),.32,.29,0xce9568);
    }
  }
  for(const u of [-3.8,3.8]){
    p.put('dial',x+u,5.4,z+3.20,.46,.58,.46,0xb84935);
    p.box(x+u,4.80,z+3.20,.10,.32,.10,0xb48949);
  }
}

export function mooredSkiff(p,kit,x,z,length,width,tint){
  const stations=[[-.50,.28,.95],[-.35,.89,.84],[.16,1,.82],[.39,.66,.93],[.50,.03,1.16]];
  for(let i=1;i<stations.length;i++){
    const end=stations[i],start=stations[i-1];
    for(const side of [-1,1]){
      const point=(st,top)=>[x+st[0]*length,top?st[2]:.35,z+side*st[1]*width*(top ? .5 : .28)];
      const quad=[point(start,false),point(end,false),point(end,true),point(start,true)];
      kit.surface(side<0?quad.reverse():quad,5,tint);
      p.beam(point(start,true),point(end,true),.10,.10,0xc3a581);
    }
  }
  p.box(x,.50,z,length*.57,.13,width*.51,0x605043);
  for(const u of [-.25,.08,.29])p.box(x+length*u,.76,z,.22,.095,width*.75,0xa58566);
  p.box(x-length*.41,1.01,z,.39,.69,.38,0x455353);
}
