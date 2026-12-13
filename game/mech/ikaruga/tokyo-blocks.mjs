import * as THREE from 'three';
import {Faces} from '../city-facades.mjs';

// Street plots share the district's material batches. Reserve all street axes,
// scope corridors and checkpoint landings, including the turns in the rail yard.
const eaves=[0x536977,0x676558,0x805448,0x4a5961,0x6e786d];
const enamel=[0xd2d1c6,0x758f91,0x72695a,0x915549];
const names={
  lock:['小名木川','水門管理所','船舶修理','製茶店'],
  tsukuda:['佃','隅田川','自転車置場','集会所'],
  toyosu:['豊洲','造船所','倉庫','貨物搬入口'],
  rail:['新木場','木材倉庫','車両出入口','木材加工場'],
  aomi:['青海','東京港','貨物搬入口','コンテナふ頭'],
};
export function streetPlots(world,district,p){
  const {box,pole,beam,deck,tree,ground,solid,sign,clearLot,wallFaces,walk,container}=p;
  let seed=81475;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const lawn=new Faces(new THREE.MeshStandardMaterial({
    map:world.A.grassD??null,normalMap:world.A.grassN??null,normalScale:new THREE.Vector2(.22,.22),
    roughness:.97,vertexColors:true,
  }));
  const shade=new Faces(new THREE.MeshBasicMaterial({
    color:0x15232a,transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  }));
  shade.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vLot;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvLot=uv;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vLot;')
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=pow(1.-smoothstep(.0,1.,max(abs(vLot.x),abs(vLot.y))),.75);');
  };
  // Four shallow strips give buildings and bundled freight a contact shadow
  // outside the small moving sun-shadow camera without sampling a shadow map.
  function contact(x,z,w,d,y=.129){
    const dx=w*.5,dz=d*.5,r=Math.min(4.5,Math.min(d,w)*.22);
    const point=(k,s)=>[x+(k<2?-1:1)*(dx+s),y,z+(k===0||k===3?-1:1)*(dz+s)];
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      shade.quad([point(j,r),point(k,r),point(k,-.1),point(j,-.1)],[[0,1],[0,1],[0,0],[0,0]],0xffffff);
    }
  }
  const homes=district==='lock'||district==='tsukuda';
  function crown(x,z,w,d,h,i){
    contact(x,z,w,d);
    if(h<17&&homes&&i%3!==0){
      // Two standing-seam leaves with a ridge cap, eaves and triangular end walls.
      const rise=Math.min(3.7,w*.17),ridge=h+rise,cap=eaves[i%5];
      for(const side of [-1,1]){
        deck([x,h+rise,z],[x+side*(w/2+.57),h+.12,z],d+1.15,.29,cap);
        const edge=z+side*(d/2+.01);
        const a=[x-side*w/2,h,edge],b=[x+side*w/2,h,edge],c=[x,ridge,edge];
        walk.quad([a,b,c,c],[[0,0],[w/6,0],[w/12,rise/6],[w/12,rise/6]],0xddd7bf);
      }
      box(x,ridge+.1,z,.45,.28,d+1.26,cap);
      return;
    }
    box(x,h+.2,z,w+.23,.4,d+.25,eaves[i%5]);
    if(h>21){
      const top=Math.min(9,h*.14),left=x-w*.12;
      wallFaces(left,z,w*.54,d*.56,top,i%2,h+.36);
      box(left,h+.52+top,z,w*.55,.34,d*.58,0x8b9594);
      if(i%2){
        pole(left,h+top+3.9,z,.17,6.9,0x67757b);
        beam([left-1,h+top+5,z],[left+1,h+top+5,z],.19,0xa9a699);
      }
      const px=x+w*.34;
      for(const k of [-1,1])box(px,h+1.21,z+k*d*.19,w*.13,1.75,d*.23,0xb5b9b2);
    }else{
      box(x+w*.2,h+1.3,z-d*.15,w*.31,2.15,d*.25,0xbdbdb5);
      if(i%2){
        pole(x-w*.28,h+1.8,z+d*.22,1.37,2.95,0xa1acaa);
        pole(x-w*.28,h+3.3,z+d*.22,1.54,.26,0x65747b);
      }
    }
  }
  function annex(x,z,w,d,h,i,style){
    if(!clearLot(x,z,w,d))return;
    wallFaces(x,z,w,d,h,style);crown(x,z,w,d,h,i);
    solid(x,z,w,d,h+.41);
    const side=Math.sign(x)||1,edge=x+side*(w/2+.09);
    box(edge,1.86,z,.38,3.52,d*.92,0x455860,'glass');
    box(edge+side*.83,3.68,z,2.2,.46,d*.94,enamel[i%4]);
    if(i%3===1&&Math.abs(x)<490)sign(names[district][(i>>1)%4],edge+side*1.98,3.83,z,side*Math.PI/2,Math.min(d*.85,10));
    for(const k of [-1,1])box(edge,1.78,z+k*d*.33,.59,3.48,.55,0xd0cabc);
    if(h>34){
      for(const k of [-1,1]){
        for(const offset of [-1,1])box(x+k*(w*.5-.34),h/2,z+offset*d*.46,.84,h+.6,d*.11,0xa8aaa3);
        if(i%2)box(x,h*.34,z+k*(d*.5+.13),w,.53,.48,0xb5beb9);
      }
    }
  }
  function green(x,z,w,d,n,i){
    ground(lawn,x,z,w,d,.182,0xb7c694,5.6);
    for(let j=0;j<n;j++){
      const xx=x+(rand()-.5)*(w-4),zz=z+(rand()-.5)*(d-3);
      tree(xx,zz,.85+rand()*.58,j+i);
    }
    if(w>24){
      box(x,.37,z+d*.5,w,.54,.5,0x929994,'stone');
      for(const s of [-1,1])box(x+s*w*.37,.49,z+d*.5-1.4,3.84,.69,1.25,0x8c7562);
    }
  }
  function parking(x,z,w,d){
    ground(walk,x,z,w,d,.16,0x858e8c,6);
    for(let i=-3;i<=3;i++)box(x+i*2.65,.18,z,.115,.035,5.25,0xe7ddba,'mark');
    for(const s of [-1,1])box(x+s*8.6,.55,z,.38,.86,d,0xa19f97,'stone');
  }
  function residential(x,z,i,tall){
    const lock=district==='lock',ts=district==='tsukuda';
    // Shorter streets near the canal, tower setbacks near the river and
    // alternating side galleries in the redeveloped former shipyard.
    for(const side of [-1,1]){
      const j=i*2+(side===1?1:0),cx=x+side*(46+rand()*4),w=19+rand()*7;
      if(j%7===3){
        green(cx,z,w,49,5,j);
        continue;
      }
      const h=lock?8+rand()*17:ts?13+rand()*(j%5?25:57):17+rand()*35;
      annex(cx,z,w,31+rand()*18,h,j,lock?2+j%2:j%3);
    }
    if(tall){
      for(const s of [-1,1]){
        annex(x+s*37,z+s*46,35,22,8+rand()*13,i+3,ts?1:0);
        green(x-s*29,z+s*45,46,22,4,i);
      }
    }else{
      annex(x-13,z+2,28,35,lock?10+rand()*8:17+rand()*43,i+2,lock?3:i%3);
      if(i%3===1)parking(x+18,z,22,11);
      else green(x+18,z,17,39,4,i);
    }
  }
  function logistics(x,z,i,wood){
    const cx=x+(i%2?49:-49),paint=wood?0x676d60:0x497582;
    annex(cx,z-9,19,37,9+rand()*8,i,2);
    const side=cx>x?-1:1,px=x+side*50;
    if(wood){
      // Sawtooth workshops and beams stored under independent weather roofs.
      for(const s of [-1,1]){
        const xx=px+s*5;
        deck([xx-5,9,z-10],[xx+5,12,z-10],46,.48,paint);
        box(xx+4.8,10.25,z-10,.42,3.3,46,0x597581,'glass');
        for(const k of [-1,1])box(xx-4,4.45,z-10+k*20,.6,9,.6,0x63594b);
      }
      box(px,4.3,z-10,19.8,8.6,45,0x9b9280,'stone');solid(px,z-10,20,45,10);
      contact(px,z-10,20,45);
      for(let j=-1;j<=1;j++){
        box(x+j*30,.82,z+50,21,1.38,6.1,0xb1976e);
        box(x+j*30,1.95,z+50,18,.89,5.3,0xc8ad7c);
        for(const k of [-1,1]){
          box(x+j*30+k*5.8,1.37,z+50,.23,2.42,6.14,0x4c5550);
          box(x+j*30,1.63,z+50+k*3.04,21,.11,.1,0x6a5140);
        }
        contact(x+j*30,z+50,21,6.1);
        solid(x+j*30,z+50,21,6,2.4);
      }
    }else{
      for(let k=-1;k<=1;k++)for(let j=0;j<=k+2;j++)container(px,j*3+.11,z+k*7,12.2,2.95,4.4,i+k+2,j===k+2);
      for(let k=-2;k<=2;k++){
        const xx=x+k*18;
        if(i%3===1&&k===0)continue;
        const count=1+(k+2+i)%4;
        for(let j=0;j<count;j++)container(xx,j*3+.11,z+46,12.2,2.95,4.4,k+2+j+i,j===count-1);
        contact(xx,z+46,12,4.4);
      }
    }
    if(district==='aomi'&&i%4===2){
      // Rail-mounted container cranes frame the inland approach from the port.
      const paint=0xad643f;
      for(const side of [-1,1]){
        const xx=x+side*37;
        for(const t of [-1,1]){
          const zz=z+t*16;
          box(xx,1.5,zz,3.26,2.8,6.52,0x455055);
          beam([xx,2,zz],[xx-side*5,22,z+t*6],1.66,paint);
          beam([xx,3,zz],[xx-side*5,20,z-t*6],.48,0xc4c5ad);
          solid(xx,zz,3.1,6.3,18);
        }
        box(xx-side*5,21.76,z,4.3,3.26,16.1,0xc8c8b2);
        box(x,23.93,z+side*5,77,2.71,2.35,paint);
        box(x,25.2,z+side*5,78,.23,2.75,0xc9c7b2);
        beam([x-12,22,z+side*2],[x-12,14,z+side*2],.18,0x4b4943);
      }
      box(x-12,22.3,z,11,3.35,9.34,0x62757a);
      box(x-12,14,z,13,.84,5.5,0xd1a140);
    }
    // Loading aprons, guardrails, striped yard lanes and the gatehouse.
    for(const k of [-1,1]){
      box(x,.155,z-46+k*6,106,.03,.27,0xc59141,'mark');
      box(x+k*41,1.04,z-58,36,.58,.36,0xaab6af);
      for(const j of [-16,0,16])box(x+k*41+j,.67,z-58,.24,1.22,.27,0x80837f);
    }
    box(x-19,2.07,z-55,6,3.94,5,0xc4bfaa,'stone');
    box(x-19,2.57,z-55,6.14,1.48,5.1,0x4d666a,'glass');
    box(x-19,4.1,z-55,6.94,.33,5.87,paint);
    solid(x-19,z-55,6,5,4.1);
    if(i%2===0)green(x+34,z-55,28,5,3,i);
  }
  function park(x,z,i){
    green(x-29,z,53,119,7,i);
    green(x+30,z-29,55,52,3,i);
    green(x+30,z+30,55,54,4,i);
    if(i%3!==2)return;
    const a=x+39,b=z+37;
    for(const s of [-1,1]){
      deck([a-s*8,4,b],[a,6,b],11,.33,0x476269);
      for(const k of [-1,1])box(a+s*6,2,b+k*4,.3,4,.3,0x705946);
    }
    box(a,.33,b,15,.43,9,0x857c6a);
  }
  function avenue(route){
    const boards={
      lock:['小名木川','扇橋閘門','河川管理通路'],
      tsukuda:['佃','隅田川','河川敷'],
      toyosu:['豊洲','造船所','春海橋公園'],
      rail:['新木場','木材市場','若洲'],
      wakasu:['若洲海浜公園','東京ゲートブリッジ','海上公園'],
      aomi:['青海','東京港','コンテナふ頭'],
    }[district];
    // Cantilever signs face traffic on the actual route. Keep the shoulder
    // posts and the bottom of each sign clear of every long sight line.
    for(const [j,sec] of route.secs.entries()){
      const [x,z]=route.pts[sec.at-1],[u,v]=route.pts[sec.at],length=Math.hypot(u-x,v-z);
      if(z>65 || v>65 || length<100 || j%2===1)continue;
      const dx=(u-x)/length,dz=(v-z)/length,xx=x+dx*52,zz=z+dz*52;
      const a=xx+dz*12.8,b=zz-dx*12.8;
      pole(a,5,b,.21,10,0x778589);
      for(const y of [7.7,9.45]){
        beam([a,y,b],[xx+dz*.4,y,zz-dx*.4],.21,0x788381);
        beam([a,y-1.4,b],[a-dz*4,y,b+dx*4],.17,0x899497);
      }
      sign(boards[(j/2)%3],xx+dz*6.4-dx*.24,8.55,zz-dx*6.4-dz*.24,Math.atan2(-dx,-dz),12.5);
      box(a,.63,b,.54,1.23,.54,0xb2b5a9,'stone');
    }
    // Vertical streets used to have a bare shoulder between the east-west avenues.
    for(let x=-480;x<=480;x+=160)for(let z=-394;z<60;z+=32){
      if(Math.abs((z+420)%160-80)>58)continue;
      const side=(x+z)%3===0?1:-1,xx=x+side*13.6;
      box(xx,.27,z,2.95,.30,8.7,0x939a8a,'stone');
      box(xx,.43,z,2.65,.11,8.39,0x6e7754);
      tree(xx,z,1.15+rand()*.31,side);
      for(const k of [-1,1])box(xx-side*2.1,.73,z+k*5,.21,1.26,.21,0x9a9b91);
      box(xx-side*2.1,1.17,z,.14,.19,10,0xaeafa4);
    }
  }
  return {contact,crown,residential,logistics,park,avenue,finish(group){
    lawn.finish(group,'東京・植栽帯',false);
    shade.finish(group,'東京・接地陰影',false);
  }};
}
