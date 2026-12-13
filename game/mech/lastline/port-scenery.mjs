import * as THREE from 'three';
import { Builder } from '../zero/kit.js';

const iron=[.18,.25,.29], dark=[.055,.075,.09], zinc=[.63,.69,.67], amber=[1,.43,.055];
const white=[3,4.1,4.4], cyan=[.22,3.1,5], red=[6,.10,.03], green=[.2,3,.85];

// 只為實際進入的章節建立可動景物。共用港區鋼板、燈片與原有碰撞格網。
function workshop(scene,solid,mats,chapter){
  const root=new THREE.Group(),boxes=[];
  root.name='harbor-foot-'+chapter;scene.add(root);
  function collider(x0,x1,y0,y1,z0,z1,extra={}){
    const hit=solid.add({x0,x1,y0,y1,z0,z1,mat:'metal',...extra});
    boxes.push(hit);return hit;
  }
  function part(name,draw){
    const b=new Builder({metal:mats.metal,glass:mats.portGlass},solid);
    const box=(x,y,z,w,h,d,tint=iron,skip='')=>b.deco(
      tint.some(v=>v>2)?'glass':'metal',x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2,{tint,skip,ground:y-h/2});
    const strip=(x,z,w,d,tint,y=.055)=>box(x,y,z,w,.012,d,tint,'px nx pz nz ny');
    const bar=(p,q,r=.042,tint=iron)=>{
      const a=new THREE.Vector3(...p),v=new THREE.Vector3(...q).sub(a),mid=a.clone().addScaledVector(v,.5);
      const geo=new THREE.CylinderGeometry(r,r,v.length(),6,1,true);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));
      b.mesh('metal',geo,...mid.toArray(),0,{tint,shade:()=>1});geo.dispose();
    };
    const group=new THREE.Group();root.add(group);group.name=name;
    draw(box,strip,bar);b.build(group);
    return group;
  }
  function visible(on){
    root.visible=on;
    for(const b of boxes)b.dead=!on;
  }
  return {part,collider,root,visible};
}

export function customsArt(scene,solid,mats){
  const kit=workshop(scene,solid,mats,1),{part,collider}=kit;
  const deck=3.6;
  part('archive-gallery',(box,strip,bar)=>{
    for(const d of [-1,1]){
      const end=-164+29*d,start=end-d*10;
      collider(-170.8,-167.2,0,deck,Math.min(start,end),Math.max(start,end),{ramp:{axis:'z',dir:-d}});
      for(let i=0;i<20;i++){
        const z=end-d*(i+.5)*.5;
        box(-169,(i+1)*.18-.05,z,3.6,.1,.5,zinc);
        strip(-169,z+.19*d,3.58,.07,amber,(i+1)*.18+.01);
      }
      for(const x of [-170.76,-167.24]){
        bar([x,.03,end],[x,deck-.04,start],.096,iron);
        bar([x,.98,end],[x,deck+.98,start],.048,amber);
        for(let i=0;i<=4;i++)bar([x,i*.9,end-i*d*2.5],[x,.98+i*.9,end-i*d*2.5]);
      }
      const x=-169+d*1.75;
      for(const h of [.12,.61,1.05])box(x,deck+h,-164,.065,h===.12?.22:.075,38,h<.8?iron:amber);
      collider(x-.04,x+.04,deck,deck+1.05,-183,-145);
      for(let i=0;i<=10;i++){
        const z=-183+i*3.8;
        box(x,4,z,.08,1.25,.08,zinc);
        if(!(i%2)){
          box(x,1.77,z,.18,3.55,.23,iron);
          box(x,.18,z,.45,.36,.45,amber);
          bar([x,2.15,z],[x,3.4,z+(i===10?-1.7:1.7)],.072);
          box(x,4.61,z,.085,.12,.54,white);
        }
      }
    }
    box(-169,3.5,-164,3.6,.20,38,zinc);
    collider(-170.8,-167.2,3.4,deck,-183,-145);
    for(let z=-182;z<=-145;z+=1.5)strip(-169,z,3.55,.035,dark,3.61);
    // 檔案室的矮櫃、抽屜、帶電的終端和懸吊工作燈。
    for(const x of [-170.35,-167.65])for(const z of [-166,-163,-160,-157,-154]){
      box(x,4.34,z,.62,1.48,2.45,iron);
      for(let j=0;j<4;j++){
        const side=x<-169?1:-1;
        box(x+.323*side,3.82+j*.335,z,.05,.29,2.32,zinc,'ny py');
        box(x+.36*side,3.84+j*.335,z,.04,.045,.62,dark);
      }
    }
    for(const x of [-170.35,-167.65])collider(x-.35,x+.35,3.6,5.08,-167.2,-152.8);
    for(const z of [-171,-163,-155]){
      for(const x of [-170.2,-167.8])bar([x,6.46,z],[x,7.86,z],.019);
      box(-169,6.44,z,2.86,.16,.38,iron);box(-169,6.34,z,2.61,.05,.28,white);
    }
    box(-169,4.38,-157.19,1.16,.08,.63,iron);
    for(const x of [-169.5,-168.5])box(x,3.99,-157.19,.07,.78,.55,zinc);
    box(-169,4.68,-157.01,.78,.52,.08,dark);box(-169,4.68,-157.06,.706,.44,.035,cyan);
    for(let i=0;i<5;i++)box(-169.08,4.55+i*.055,-157.08,.43,.019,.012,dark);
    for(const d of [-1,1]){
      const x=-216+d*5.4;
      box(x,1.8,-161,.35,3.6,1.04,iron);
      box(x,1.35,-161,.37,.41,1.06,amber);
    }
    box(-216,3.81,-161,11.3,.48,.95,iron);
    for(let i=0;i<12;i++)strip(-221.1+.9*i,-161.6,.42,.4,amber);
    for(let i=0;i<10;i++)strip(-216,-184+i*2.1,.24,1.25,green);
  });
  const shutter=part('detention-gate',box=>{
    for(let i=0;i<27;i++)box(-221.2+i*.4,1.82,-161,.055,3.64,.09,zinc);
    for(const y of [.18,1.25,3.48])box(-216,y,-161,10.7,.16,.14,iron);
    for(const x of [-219,-213])box(x,1.31,-161.09,1.2,.10,.035,amber);
  });
  const lock=collider(-221.42,-210.57,0,3.7,-161.1,-160.9);
  return {...kit,gate(open){
    shutter.position.y=open*3.7;lock.y0=open*3.7;lock.y1=lock.y0+3.7;
  }};
}

export function coldArt(scene,solid,mats){
  const kit=workshop(scene,solid,mats,2),{part,collider}=kit;
  part('refrigeration-line',(box,strip,bar)=>{
    box(-67.5,.14,-101,48,.28,3.1,dark);
    collider(-91.5,-43.5,0,.28,-102.55,-99.45);
    for(const z of [-102.6,-99.4]){
      box(-67.5,.2,z,48,.32,.17,iron);
      box(-67.5,.36,z,48,.05,.21,zinc);
      for(let j=0;j<12;j++){
        const x=-89+j*4;
        strip(x,z,1.14,.16,cyan,.405);
        box(x,.22,z,.19,.4,.26,amber);
      }
    }
    for(const x of [-87,-70,-53]){
      for(const z of [-103,-99]){
        box(x,2.17,z,.27,4.34,.28,zinc);
        box(x,.54,z,.34,1,.34,amber);
        bar([x,3,z],[x+1,4.15,z],.044,dark);
      }
      box(x,4.31,-101,.27,.25,4.3,iron);
      box(x,4.17,-101,.18,.05,3.4,cyan);
    }
    // 管廊、管束和牆面霜白色換熱鰭片。
    for(const z of [-120,-85]){
      for(const y of [3.8,4.4])bar([-91,y,z],[-45,y,z],.21,zinc);
      for(const x of [-85,-65,-49]){
        box(x,3.95,z,4.2,2.9,1.2,iron);
        for(let i=0;i<13;i++)box(x,2.78+.19*i,z,3.9,.08,1.55,zinc,'px nx');
        for(const side of [-1,1])box(x+side*2.1,4,z,.12,3.06,1.67,amber);
      }
    }
    // 轉運車道以反光護欄與拱架界定彎位，不封閉徒步逃生路。
    for(const z of [-17,-7,9,19]){
      strip(67,z,58,.13,zinc);
      for(let i=0;i<10;i++)box(40+i*5.5,.48,z,.12,.95,.16,amber);
    }
    for(const x of [50,81,96])for(const z of [-12,14]){
      for(const d of [-1,1]){
        box(x,2.68,z+4.86*d,.44,5.36,.53,iron);
        bar([x,3.8,z+4.86*d],[x,5.25,z+3.04*d],.095,zinc);
        box(x,1.14,z+4.86*d,.55,.28,.6,amber);
      }
      box(x,5.3,z,.58,.44,10.3,iron);
      box(x,5.06,z,.32,.09,5.2,z===14?green:cyan);
    }
    for(let i=0;i<=16;i++){
      const t=i*Math.PI/16;
      const x=96+17*Math.sin(t),z=1-17*Math.cos(t);
      box(x,.55,z,.16,1.1,.16,iron);box(x,1.02,z,.19,.12,.19,white);
      if(i)bar([x,.64,z],[96+17*Math.sin(t-Math.PI/16),.64,1-17*Math.cos(t-Math.PI/16)],.09,zinc);
    }
    for(const z of [-3,5])for(const x of [58,80,91]){
      box(x,1.36,z,11.8,2.6,2.35,iron);
      for(let i=0;i<17;i++)box(x-5.52+i*.69,1.36,z,.14,2.44,2.42,zinc,'ny py');
      for(const d of [-5.87,5.87])box(x+d,1.35,z,.18,2.71,2.49,amber);
      collider(x-6,x+6,.04,2.71,z-1.26,z+1.26);
    }
    for(const x of [-26,-18])box(x,2,-31,.42,4,.48,iron);
    box(-22,3.84,-31,8.4,.52,.63,iron);
  });
  const belt=part('moving-rollers',(box,strip)=>{
    for(let i=0;i<60;i++){
      const x=-91.4+i*.78;
      strip(x,-101,.73,2.94,i%2?iron:zinc,.298);
      if(!(i%2))strip(x,-101,.12,2.94,amber,.31);
    }
  });
  const gate=part('freezer-shutter',box=>{
    box(-40.47,1.85,-103.2,.11,3.7,10,iron);
    for(let j=0;j<16;j++)box(-40.49,j*.22+.2,-103.2,.22,.13,9.98,zinc,'ny py');
    box(-40.47,.1,-103.2,.24,.2,10,amber);
    for(const z of [-107,-103,-99])box(-40.61,.54,z,.07,.11,1.9,red);
  });
  const exit=collider(-40.63,-40.35,0,4,-108.2,-98.2);
  const freight=part('freight-door',box=>{
    box(-22,1.86,-31,7.6,3.62,.21,iron);
    for(let j=0;j<12;j++)box(-22,j*.27+.18,-31,7.6,.12,.24,zinc);
    box(-22,.16,-31,7.6,.16,.26,amber);
  });
  const freightLock=collider(-25.8,-18.2,0,3.6,-31.13,-30.86);
  return {...kit,step(travel,clearance,open){
    belt.position.x=travel%1.56;
    gate.position.y=exit.y0=clearance;exit.y1=clearance+3.7;
    freight.position.y=freightLock.y0=open*3.6;freightLock.y1=freightLock.y0+3.6;
  }};
}

export function drydockArt(scene,solid,mats){
  const kit=workshop(scene,solid,mats,3),{part,collider}=kit;
  // 從醫療站望向修船棚的第一視角。橘架下保留一條彎曲的通道，兩側完整貨櫃擋視線。
  part('repair-apron',(box,strip,bar)=>{
    const rust=[.53,.18,.072],sea=[.075,.31,.34], ochre=[.84,.32,.08];
    const cargo=(x,z,y,tint,near=false)=>{
      const edge=z-5.95;
      box(x,y+1.31,z,2.46,2.58,11.9,tint,'ny');
      collider(x-1.23,x+1.23,y,y+2.6,edge,z+5.95);
      for(const d of [-1,1]){
        const a=x+1.20*d;
        for(const h of [.12,2.54])box(a,y+h,z,.145,.15,12.1,iron,'nx px ny');
        box(a,y+1.31,edge,.165,2.62,.19,iron,'ny');
        box(x+d*.5,y+1.33,edge-.045,.06,2.35,.068,zinc,'pz ny py');
        box(x+d*.63,y+.71,edge-.11,.34,.072,.056,zinc,'pz');
        box(x+d*.89,y+2.2,edge-.055,.26,.14,.018,amber,'ny py px nx pz');
      }
      box(x,y+1.32,edge-.039,.042,2.39,.06,dark);
      if(near){
        for(let j=0;j<24;j++){
          const a=x+(x<0?1:-1)*1.226;
          box(a,y+1.34,edge+.32+j*.48,.11,2.24,.182,tint,'ny py '+(x<0?'nx':'px'));
        }
        for(let j=0;j<5;j++)box(x+.815,y+1.8-j*.092,edge-.044,.23,.033,.014,zinc,'ny py px nx pz');
      }
    };
    cargo(-3.4,17,0,sea,true);cargo(-3.4,17,2.61,rust,true);
    cargo(8.2,19.45,0,rust,true);
    cargo(-14,29,0,rust);cargo(-14,29,2.61,sea);
    cargo(-5.9,33,0,zinc,true);
    cargo(23.9,32,0,sea);cargo(23.9,32,2.61,zinc);
    cargo(27,32,0,ochre);
    cargo(-22,48,0,sea);cargo(-22,48,2.61,ochre);
    for(const x of [-8,16]){
      for(const z of [21.5,29.5]){
        const a=x===16?-1:1;
        box(x,6,z,.78,11.9,.74,ochre);
        box(x,1.17,z,1.31,2.34,1.18,iron);
        collider(x-.68,x+.68,0,11.96,z-.59,z+.59);
        bar([x,6.5,z],[x+a*5.4,11.88,z],.21,ochre);
        for(let j=0;j<4;j++)box(x,.46+j*.42,z,1.34,.19,1.2,amber,'ny py');
        box(x,8.57,z,1.32,.52,1.22,iron);
        box(x,8.25,z,.88,.13,.85,white);
      }
      bar([x,3,21.5],[x,11.85,29.5],.19,ochre);bar([x,3,29.5],[x,11.85,21.5],.19,ochre);
      box(x,11.86,25.5,.78,.68,9.2,ochre);
      box(x,.16,25.5,1.6,.27,10.5,dark);
      strip(x,31,.26,32,zinc,.077);
    }
    for(const z of [21.5,29.5]){
      box(4,12.03,z,28,.61,.76,ochre);
      box(4,13.82,z,28,.36,.76,ochre);
      box(4,11.70,z,28,.16,.86,dark);
      for(let i=0;i<14;i++){
        const a=i*2-10;
        bar([a,i%2?13.8:12.2,z],[a+2,i%2?12.2:13.8,z],.104,amber);
      }
      for(const x of [-9,17]){
        box(x,14.14,z,.45,.27,.48,red);
        box(x,14,z,.73,.16,.74,dark);
      }
      for(const x of [-4,4,12]){
        box(x,11.54,z,1.55,.19,.77,iron);
        box(x,11.4,z,1.34,.14,.51,white);
      }
    }
    // 移動式吊架、駕駛室與鋼索滑輪組，吊具固定在人體淨空以上。
    box(-5.5,10.11,21.5,2.55,2.72,3.32,ochre);
    box(-5.5,10.35,21.5,2.64,1.22,3.39,dark);
    box(-5.5,11.49,21.5,2.86,.19,3.72,iron);
    for(const x of [-6.72,-5.5,-4.28])box(x,10.34,19.76,.095,1.27,.11,zinc);
    for(const x of [1.27,3.18]){
      box(x,11.18,25.5,.64,.83,8.71,iron);
      for(const d of [-1,1]){
        const z=25.5+1.26*d;
        bar([x,11.2,z],[x,6.1,25.5+.5*d],.064,dark);
        bar([x,11.2,z+.2],[x,6.1,25.7+.5*d],.047,zinc);
      }
    }
    box(2.2,6.06,25.5,3.61,.97,1.81,amber);
    box(2.2,5.51,25.5,3.88,.24,2.03,iron);
    for(let j=0;j<7;j++)box(.7+.49*j,6.06,24.58,.22,.96,.06,dark);
    const arc=t=>[2.2+.62*Math.cos(t),4.86+.65*Math.sin(t),25.5];
    for(let j=0;j<8;j++)bar(arc(Math.PI/2+j*.58),arc(Math.PI/2+(j+1)*.58),.134,dark);
    // 三層管架和安全色法蘭，打散地面的直視線。
    for(const [x,z] of [[-.49,16],[13.4,28],[-1.7,37],[23,44]]){
      for(let i=0;i<3;i++){
        const y=.38+i*.47,color=i===2?ochre:iron;
        bar([x-2.22,y,z],[x+2.22,y,z],.214,color);
        for(const d of [-1,1])bar([x+d*1.68,y,z],[x+d*1.83,y,z],.257,zinc);
      }
      for(const d of [-1,1]){
        box(x+1.11*d,.14,z,.35,.28,1.21,iron);
        for(const f of [-1,1])box(x+1.11*d,.85,z+.295*f,.13,1.66,.11,amber);
      }
      collider(x-2.22,x+2.22,0,1.56,z-.34,z+.34);
    }
    for(const d of [-1,1]){
      strip(2+d*2.2,22,.104,30,amber);
      for(let j=0;j<11;j++)strip(2+d*2,8+j*2.56,.33,.63,zinc);
      strip(15+d*2.2,35,14,.122,amber);
    }
  });
  part('dock-elevator',(box,strip,bar)=>{
    for(const x of [13.45,18.55]){
      for(const z of [72.8,77.2]){
        box(x,8.04,z,.35,16,.37,iron);
        box(x,.52,z,.72,1.04,.68,zinc);
        box(x,8,z,.39,15,.059,amber);
        for(let i=0;i<=6;i++)box(x,i*2.38+1,z,.49,.18,.58,zinc);
        collider(x-.2,x+.2,0,16,z-.2,z+.2);
      }
      for(let i=0;i<6;i++){
        const y=2.38*i+1;
        bar([x,y,i%2?77.2:72.8],[x,y+2.38,i%2?72.8:77.2],.09,iron);
      }
      box(x,15.92,75,.54,.51,5.1,zinc);
      for(const z of [73.8,76.2])bar([x,0,z],[x,16,z],.056,dark);
      strip(x,75,.18,6,amber);
    }
    for(const z of [73,77]){
      box(16,16,z,5.94,.65,.65,amber);box(16,15.62,z,4.76,.12,.25,white);
      box(16,16.6,z,2.77,.61,.61,iron);
    }
    for(const x of [14.51,17.49]){
      for(const z of [81,88,95,101]){
        bar([x,12.06,z],[x,20,z],.064,zinc);
        box(x,19.85,z,.52,.47,.72,amber);
        box(x,20,z,.15,.1,8,iron);
      }
    }
    // 運載蒼焰的滑車在嵌入式軌道上橫移。
    for(const z of [100.7,105.3]){
      box(46,.063,z,29,.085,.54,dark);
      strip(46,z,29,.23,zinc,.122);
      for(let i=0;i<15;i++)strip(32+i*2,z+.37,.38,.14,amber);
    }
    for(const z of [66,73,80,87]){
      strip(60,z,1.4,.16,cyan);
      strip(60,z+.3,.68,.12,cyan);
    }
  });
  const cradle=part('moving-cradle',(box,strip,bar)=>{
    box(0,.28,103,12,.37,6.25,iron);
    for(const side of [-1,1]){
      const x=side*5.7;
      box(x,.52,103,1,.65,6.48,amber);
      box(x,1.77,103,.42,2.8,2.11,zinc);
      box(x,3.23,103,1.14,.71,2.84,iron);
      for(const d of [-1,1]){
        bar([x,.65,103+d*2.7],[x,3.18,103+d*.7],.18,dark);
        box(x,.48,103+d*3.29,.69,.19,.09,red);
      }
    }
    for(let i=-5;i<=5;i++)box(i,.33,99.85,.37,.21,.07,amber);
  });
  const lift=part('moving-deck',(box,strip)=>{
    box(16,-.14,75,4.8,.28,4.72,zinc);
    for(const x of [13.72,18.28]){
      box(x,.57,75,.11,1.12,4.66,iron);
      strip(x,75,.17,4.66,amber,1.14);
      strip(x+(x>16?-.32:.32),75,.21,4.26,amber,.01);
      for(let i=0;i<5;i++)box(x,1.06,73+i,.13,.12,.47,green);
    }
    for(const z of [72.9,77.1])strip(16,z,4.26,.17,amber,.01);
    for(let j=0;j<6;j++)strip(16,74+j*.29,2-j*.28,.13,white,.02);
  });
  const liftDeck=collider(13.6,18.4,-.2,.08,72.64,77.36);
  const rails=[13.72,18.28].map(x=>collider(x-.07,x+.07,0,1.13,72.68,77.32));
  const bridge=part('hatch-bridge',(box,strip,bar)=>{
    box(16,12.28,-12.36,3.12,.24,24.72,zinc);
    for(const x of [14.51,17.49]){
      box(x,12,-12.36,.28,.36,24.72,iron);
      box(x,12.61,-12.36,.08,.42,24.72,iron);
      box(x,13.48,-12.36,.07,.07,24.72,amber);
      for(let j=0;j<=12;j++){
        const z=-2.01*j-.3;
        bar([x,12.35,z],[x,13.48,z],.043,zinc);
        box(x,13.47,z,.12,.13,.58,cyan);
      }
      strip(x+(x>16?-.23:.23),-12.36,.116,24.72,amber,12.42);
    }
    for(let j=0;j<16;j++)strip(16,-1.53*j-.67,2.64,.08,dark,12.42);
  });
  bridge.position.z=102;
  const bridgeDeck=collider(14.44,17.56,12.16,12.4,77.28,102);
  const walls=[14.51,17.49].map(x=>collider(x-.05,x+.05,12.4,13.53,77.28,102));
  const ends=[72.73,77.27].map(z=>collider(13.7,18.3,0,1.14,z-.069,z+.069));
  const doors=ends.map(({z0})=>part('lift-gate',box=>{
    box(16,.71,z0,4.5,.28,.1,iron);
    for(let i=-3;i<=3;i++)box(16+.59*i,.74,z0,.28,.22,.13,amber);
  }));
  return {...kit,move(x,y,k){
    cradle.position.x=x;
    lift.position.y=liftDeck.y1=y;liftDeck.y0=y-.28;
    for(const wall of rails){wall.y0=y;wall.y1=y+1.13;}
    bridge.scale.z=Math.max(k,.001);
    bridge.visible=k>.01;
    for(const b of [...walls,bridgeDeck])b.z0=102-24.72*k;
    ends.forEach((gate,i)=>{
      const locked=i===0?y>.11:y<12.38||k<.999;
      doors[i].position.y=y;gate.y0=y;gate.y1=y+1.14;
      doors[i].visible=locked;gate.dead=!locked;
    });
  }};
}
