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
  const {box,pole,beam,deck,tree,ground,solid,sign,clearLot,wallFaces,walk,container,roofTop=()=>{},footprints=[]}=p;
  const lawns=[];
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
    rooftop(x,z,w,d,h,i);
  }
  // 屋頂：女兒牆、樓梯間、空調外機、風管、水塔、天線。設備靠邊擺，中間留給機體落腳
  function rooftop(x,z,w,d,h,i){
    const y=h+.42,k=n=>Math.abs(Math.sin(x*7.13+z*3.37+n*19.7)*9341.3)%1,wallTone=[0xb9b7ac,0xa9aba6,0xc1bcae,0x9ea3a2][i%4];
    roofTop(x,z,w,d,y);
    for(const s of [-1,1]){
      box(x+s*(w/2-.14),y+.42,z,.30,.95,d,wallTone,'stone');box(x,y+.42,z+s*(d/2-.14),w,.95,.30,wallTone,'stone');
      box(x+s*(w/2-.14),y+.93,z,.42,.09,d+.1,0x8d9492);box(x,y+.93,z+s*(d/2-.14),w+.1,.09,.42,0x8d9492);
    }
    const sx=k(1)<.5?-1:1,sz=k(2)<.5?-1:1,pw=Math.min(8.5,w*.30),pd=Math.min(7.5,d*.28),ph=h>21?4.4:3.1,cx=x+sx*(w/2-pw/2-1.1),cz=z+sz*(d/2-pd/2-1.1);
    box(cx,y+ph/2,cz,pw,ph,pd,wallTone,'stone');box(cx,y+ph+.1,cz,pw+.4,.24,pd+.4,0x858d8c);
    box(cx-sx*(pw/2+.03),y+1.05,cz,.10,2.1,1.0,0x5a676c);box(cx-sx*(pw/2+.05),y+ph*.78,cz+pd*.26,.10,.7,1.2,0x4d565a);
    solid(cx,cz,pw,pd,y+ph+.2);
    // 外機排成一排，底下有架子和冷媒管
    const rowZ=z-sz*(d/2-2.1),n=Math.max(2,Math.min(11,Math.floor((w-5)/2.1))),white=[0xcdd0ca,0xbfc4c2,0xd6d3c8][i%3];
    for(let j=0;j<n;j++){if(k(10+j)<.16)continue;box(x-(n-1)*1.05+j*2.1,y+1.28,rowZ,1.5,1.75,.95,white,'fan');}
    box(x,y+.24,rowZ,n*2.1,.18,1.25,0x7c8583);box(x,y+.36,rowZ+sz*1.05,n*2.1+1.6,.22,.42,0xb5bab8);
    if(d>17)for(let j=0;j<n-1;j+=1+(i%2))if(k(30+j)>.35)box(x-(n-1)*1.05+j*2.1,y+1.18,rowZ+sz*2.6,1.35,1.55,.9,white,'fan');
    // 風管
    if(w>18){const ax=x-sx*(w/2-1.5);box(ax,y+.8,z,.85,.75,d*.52,0xa9b1b1);box(ax,y+1.15,z+d*.26,.95,1.45,.95,0x9ba4a5);box(ax,y+1.15,z-d*.26,.95,1.45,.95,0x9ba4a5);}
    // 組合式水塔或圓筒水塔
    if(k(3)<.62){
      const tx=cx,tz=cz-sz*(pd/2+3.1);
      if(k(4)<.6){for(const a of [-1,1])for(const b of [-1,1])box(tx+a*1.2,y+.75,tz+b*1.2,.18,1.5,.18,0x7c8583);box(tx,y+2.75,tz,3.0,2.5,3.0,0xd3cfb9);for(let q=-1;q<=1;q++){box(tx,y+2.75+q*.82,tz,3.12,.08,3.12,0xaba894);box(tx+q*1.0,y+2.75,tz,.08,2.5,3.1,0xaba894);box(tx,y+2.75,tz+q*1.0,3.1,2.5,.08,0xaba894);}}
      else{pole(tx,y+2.1,tz,1.25,2.9,0xb4bcba);pole(tx,y+3.65,tz,1.36,.22,0x74807f);}
    }
    // 天線：手機基地台或電視天線
    if(k(5)<.5){
      const ax=cx,az=cz,b=y+ph;pole(ax,b+2.6,az,.10,5.2,0x8b9697);
      if(h>21)for(const a of [0,2.1,4.2]){const qx=ax+Math.sin(a)*.85,qz=az+Math.cos(a)*.85;box(qx,b+3.6,qz,.34,2.2,.24,0xd7dad6);beam([ax,b+3.6,az],[qx,b+3.6,qz],.09,0x8b9697);}
      else for(let q=0;q<4;q++)box(ax,b+3.4+q*.42,az,1.7-q*.25,.05,.05,0x99a2a2);
    }
    if(h>55){beam([x-w*.2,y,z],[x-w*.2,y+9,z],.22,0xd2d4d0);box(x-w*.2,y+9.2,z,.5,.5,.5,0xc4402c);}
  }
  function annex(x,z,w,d,h,i,style){
    if(!clearLot(x,z,w,d))return;
    wallFaces(x,z,w,d,h,style);crown(x,z,w,d,h,i);
    footprints.push([x,z,w,d]);solid(x,z,w,d,h+.41);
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
    ground(lawn,x,z,w,d,.182,0xb7c694,5.6);lawns.push([x,z,w,d]);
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
  return {lawns,contact,crown,residential,logistics,park,avenue,finish(group){
    lawn.finish(group,'東京・植栽帯',false);
    shade.finish(group,'東京・接地陰影',false);
  }};
}
