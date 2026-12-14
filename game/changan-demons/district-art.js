import { haze } from './breeze.js';
import * as T from 'three';
import { instances, paint } from '../changan/environment.js';
import { lanterns, brocade } from './festival.js';

const {PI,sin,cos}=Math,signs=[-1,1];
const gold=0xe5a550,red=0x81281c;

// Silhouettes beyond the playable bounds. Deep overhangs, receding
// upper storeys and lit bays can all share the existing timber batches.
function tower(s,x,z,n,w){
  const {box,rod,plain,light}=s;
  let y=0;
  for(let i=0;i<n;i++){
    const h=w*(i?.32:.66);
    box(x,y+h*.5,z,w,h,w,0x684251,plain);
    for(const a of signs){
      for(let j=-2;j<=2;j++){
        const u=j*w*.18;
        box(x+u,y+h*.54,z+a*w*.506,w*.085,h*.45,.04,0xf9a243,light);
        box(x+a*w*.506,y+h*.54,z+u,.04,h*.45,w*.085,0xf9a243,light);
      }
      for(const b of signs){
        rod([x+a*w*.5,y+h,z+b*w*.5],[x+a*w*.721,y+h+.116*w,z+b*w*.721],w*.018,0x342b39,plain);
      }
      box(x,y+h,z+a*w*.33,w*1.31,w*.054,w*.69,0x30334a,plain,0,a*.21);
    }
    y+=h+.047*w;
    w*=.882;
  }
  rod([x,y,z],[x,y+w*.65,z],w*.043,gold,plain);
  for(let i=0;i<5;i++)box(x,y+i*w*.084,z,w*(.48-.07*i),.14,w*(.48-.07*i),gold,plain);
}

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
  const mat=new T.MeshLambertMaterial({map,alphaTest:.39,side:T.DoubleSide,emissive:0x53182d});
  instances(s.root,new T.PlaneGeometry(),mat,clusters,false,true);
}

function street(s,f){
  for(const sign of signs){
    for(let j=0;j<13;j++){
      const z=-58+j*10;
      for(const x of [sign*63,sign*48]){
        const y=s.height(x,z);
        if(j%2===0)f.standard(x,y,z,7.6,sign);
        else{
          f.pole(x,y,z,4.16);
          f.lamp(x,y+4.5,z,.365,0xffc295,false);
        }
      }
    }
    for(const x of [8,21,34])for(const z of [-36,37])f.standard(sign*x,s.height(x,z),z,9,-sign);
    // A processional line of standards remains clear of the side canals.
    for(let i=0;i<5;i++){
      const x=sign*(44+i*5.4),z=-65;
      f.pole(x,0,z,9);
      if(i===4)continue;
      for(let j=0;j<6;j++){
        const v=j/6,u=x+sign*5.4*v,y=8.93-1.01*sin(PI*v);
        s.rod([u,y,z],[u+sign*.9,8.93-1.01*sin(PI*(v+1/6)),z],.042,red);
        if(j%2)f.lamp(u,y-.66,z,.5,0xff8f76);
      }
    }
    tower(s,sign*39,-90,5,10);
    tower(s,sign*92,36,6,12);
  }
}
function bazaar(s,f){
  for(const z of [-40,-29,-17,-7,7,17,26,39]){
    f.avenue(z,6.1,7.7,11,.31);
    for(const side of signs){
      const x=side*6.06;
      f.pole(x,0,z,7.12);
      s.box(x,6.79,z,2.47,.126,.132,red);
      const u=x-side*.62;
      s.box(x-side*.32,3.93,z,.86,.086,.089,red);
      s.rod([u,3.93,z],[u,3.61,z],.017,gold);
      f.lamp(u,3.2,z,.356,0xff9290);
    }
  }
  for(const side of signs)for(let i=1;i<=5;i++){
    const x=side*(i*8+1);
    f.standard(x,0,side*5.53,5.4,-side,0xffc5ab);
    for(const z of [-5.4,5.4]){
      f.pole(x+.98,0,z,2.87);
      f.lamp(x+.98,3.18,z,.38,0xffdfa4,false);
    }
  }
}
function courtyard(s,f){
  blossoms(s,[[-5.17,0,7.91,5.8],[6.84,0,7.93,5.17],[-8,0,-4,6],[8.65,0,-7.45,6.5]],0xffa7bf);
  for(const sign of signs){
    f.lamp(sign*1.92,2.57,8.36,.32,0xff9387);
    f.lamp(sign*1.92,2.57,5.02,.32);
    for(let j=0;j<6;j++)f.lamp(sign*7.87,2.55,4.6-j*2.78,.28,0xff7d88);
  }
  for(const z of [-8.98,-2,4.4])f.avenue(z,5.21,8.1,10,.234);
}
function lake(s,f){
  const {rng}=s;
  const petals=[];
  for(let i=0;i<87;i++){
    const x=rng()*59-29,z=-2.98-rng()**1.6*22,r=.24+rng()*.22;
    for(let j=0;j<9;j++){
      const a=j*PI*2/9;
      petals.push([x+.63*r*sin(a),.156,z+.63*r*cos(a),r*.39,r*.32,r*.83,j%2?0xff8c82:0xffc6a4,a,-.55]);
    }
    f.lamp(x,.29,z,.155,0xffdf86,false);
  }
  instances(s.root,new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xffbfac}),petals,false,false);
  blossoms(s,[[-12,0,17.5,6.31],[12,0,17,7.86],[21,0,9,5.1]],0xffcab5);
  for(const x of [-22,-14,-8,1,10,17,22]){
    f.pole(x,.18,3.52,2.48,.07);
    f.lamp(x,2.77,3.52,.265,0xffefa4,false);
  }
  tower(s,9,-46,7,7.6);
}
function palace(s,f){
  const map=paint(384,768,brocade);
  map.wrapT=T.RepeatWrapping;map.repeat.y=13;map.anisotropy=8;
  const carpet=new T.MeshStandardMaterial({map,roughness:.86,color:0xc57969});
  const runner=s.item(new T.PlaneGeometry(3.87,104).rotateX(-PI/2),carpet,0,.021,33);
  runner.castShadow=false;
  for(const a of signs){
    for(let i=0;i<10;i++){
      const z=86-i*10.95;
      const x=a*4.55;
      f.pole(x,0,z,1.66,.12);
      f.lamp(x,2,z,.35,0xffdf92,false);
      f.standard(a*11.86,0,z,8.68,a,0xf2d5ff);
      if(i%2===0)f.beacon(a*21,0,z,2,.49);
    }
    for(let i=0;i<12;i++){
      const x=a*(2+i*3.9);
      const y=s.height(x,-22);
      f.pole(x,y,-22,1.14);
      f.lamp(x,y+1.38,-22,.492,0xffdc9a,false);
    }
  }
  for(let i=-8;i<=8;i++){
    const x=i*3.82;
    s.rod([x,16.35,-33],[x,19.84,-33],.036,gold);
    f.lamp(x,15.95,-33,.72,0xffcf86);
  }
  // The lamps high beyond the hall form a second, slowly turning canopy.
  const sky=[];
  for(let j=0;j<135;j++){
    const x=s.rng()*192-96,y=12+s.rng()*46,z=s.rng()*202-98;
    sky.push([x,y,z,.31,.96,.31,j%2?0xffaa39:0xffde77]);
    f.glow(x,y,z,4);
  }
  const lights=instances(s.root,new T.CylinderGeometry(1,.68,1,7),
    new T.MeshBasicMaterial({color:new T.Color(3.65,2.41,1)}),sky,false,false);
  s.ticks.push(t=>{lights.position.y=.81*sin(t*.43)});
}
function ramparts(s,f,siege){
  for(const a of signs){
    for(let i=0;i<6;i++){
      const x=a*(6.15+i*12.3);
      f.standard(x,0,-29.8,8.73,a);
      f.beacon(x,0,-26.91,1.92,.449);
      f.beacon(x,10.61,-33,1.67,.42);
    }
    for(let j=0;j<7;j++){
      const z=-16.1+j*9.63;
      const x=a*19.68;
      f.standard(x,0,z,7.7,a);
      f.beacon(x-a*.75,0,z+1.68,1.98,.466);
      if(siege&&j%2===1)f.beacon(a*6.15,0,z,1.42,.36);
      if(!siege){
        f.pole(a*6.15,0,z,4.5,.12);
        f.lamp(a*6.15,4.9,z,.53,0xffce8b,false);
      }
    }
    for(let i=0;i<14;i++){
      const x=a*(1.87+i*2.61);
      f.lamp(x,13.29,-35.67,.462,i%3?0xff7d66:0xffd486);
    }
    if(siege){
      for(let j=0;j<12;j++){
        const x=a*(4+j*3.62+s.rng()*2.8),z=44+s.rng()*17;
        f.beacon(x,0,z,.86+s.rng()*1.25,.54+s.rng()*.97);
      }
    }
  }
}
export function decorate(s,id){
  const f=lanterns(s,id);
  haze(s,id,s.small);
  switch(id){
    case 'zhuque':street(s,f);break;
    case 'market':bazaar(s,f);break;
    case 'pingkang':courtyard(s,f);break;
    case 'qujiang':lake(s,f);break;
    case 'hanyuan':palace(s,f);break;
    default:ramparts(s,f,id==='siege');
  }
  f.finish();
}
