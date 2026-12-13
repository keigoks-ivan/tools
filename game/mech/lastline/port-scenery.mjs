import * as THREE from 'three';
import { Builder } from '../zero/kit.js';

import { TOW_X, START_Z, BERTH_Z } from './port-side.mjs';

const iron=[.18,.25,.29], dark=[.055,.075,.09], zinc=[.63,.69,.67], amber=[1,.43,.055];
const white=[3,4.1,4.4], cyan=[.22,3.1,5], red=[6,.10,.03], green=[.21,5.2,2.18];

// 只為實際進入的章節建立可動景物。共用港區鋼板、燈片與原有碰撞格網。
function workshop(scene,solid,mats,chapter){
  const root=new THREE.Group(),boxes=[],sections=[];
  root.name='harbor-foot-'+chapter;scene.add(root);
  function collider(x0,x1,y0,y1,z0,z1,extra={}){
    const hit=solid.add({x0,x1,y0,y1,z0,z1,mat:'metal',...extra});
    boxes.push(hit);return hit;
  }
  function part(name,draw,range){
    const painted=name==='blood-coolers'||name==='moving-cradle'||name==='dock-handbrake';
    const steel=chapter===1?mats.wall:painted?mats.landmarkPaint:mats.metal;
    const b=new Builder({metal:steel,glass:mats.portGlass},solid);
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
    draw(box,strip,bar);
    // 頂燈照亮值班桌、把手和階梯。把局部色溫寫入靜態頂點，沒有新增光源或陰影貼圖。
    if(name==='archive-gallery'||name==='repair-apron'){
      const {p,c}=b.B.metal;
      for(let i=0;i<p.length;i+=3){
        const x=p[i],y=p[i+1],z=p[i+2];
        const d=chapter===1?Math.hypot((x+160)*.63,y-5,z+171):Math.hypot(x-66,(y-5)*.65,(z-82)*.37);
        const lit=Math.max(0,1-d/6);
        const fill=chapter===1?2.1:1;
        c[i]*=fill+4.7*lit;c[i+1]*=fill+4*lit;c[i+2]*=fill+3.2*lit;
      }
    }
    b.build(group);
    if(range)sections.push({group,range});
    return group;
  }
  function visible(on){
    root.visible=on;
    for(const b of boxes)b.dead=!on;
  }
  const scan=part('reader-scan',box=>{
    for(let i=-2;i<=2;i++)box(i*.042,0,0,.034,.035,.045,green);
  });
  function feedback(progress,reader){
    scan.visible=!!reader&&progress>0&&progress<1;
    if(!scan.visible)return;
    scan.position.copy(reader);
    scan.position.y+=.08*Math.sin(progress*Math.PI);
    scan.scale.x=.2+.8*progress;
  }
  // 只裁掉遠處的室內細節和另一側的轉運區，不關碰撞。偵察時改用無人機鏡頭。
  function detailAt(p){
    for(const {group,range:[x,z,r]} of sections)
      group.visible=(p.x-x)**2+(p.z-z)**2<r*r;
  }
  return {part,collider,root,visible,feedback,detailAt};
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
      for(const [a,b] of d>0?[[-183,-173],[-169,-145]]:[[-183,-145]]){
        for(const h of [.12,.61,1.05])box(x,deck+h,(a+b)/2,.065,h===.12?.22:.075,b-a,h<.8?iron:amber);
        collider(x-.04,x+.04,deck,deck+1.05,a,b);
      }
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
    // 夾層值班室。通往辦公室的短橋只在入口切開欄杆，底層仍可自由穿過。
    box(-162.6,3.49,-171,9.2,.22,4,zinc);
    collider(-167.2,-158,3.38,deck,-173,-169);
    for(const z of [-173,-169]){
      box(-162.6,4.07,z,9.2,.94,.14,iron);
      box(-162.6,4.59,z,9.2,.09,.17,amber);
      box(-161.3,6.33,z,6.6,.2,.21,iron);
      collider(-167.2,-158,deck,4.64,z-.07,z+.07);
      for(const x of [-164.6,-162.4,-160.2,-158]){
        box(x,4.82,z,.095,2.97,.11,zinc);
        if(x===-158||x===-164.6){
          box(x,1.69,z,.17,3.38,.19,iron);
          bar([x,2,z],[x+(x===-158?-1:1),3.45,z],.08);
        }
      }
    }
    box(-158,4.92,-171,.15,2.76,4,iron);
    for(const z of [-172.84,-171.87,-170.2,-169.16])box(-158.13,4.97,z,.09,2.78,.076,zinc);
    for(let i=0;i<4;i++)strip(-159.35-i*.225,-171,1.13-i*.13,3.81-i*.09,
      [.1+.05*i,.12+.06*i,.15+.06*i],3.614-i*.003);
    for(let i=0;i<8;i++)strip(-165.9+i*.95,-171,.034,3.81,iron,3.624);
    for(const z of [-172.87,-169.13])bar([-164.62,4.75,z],[-163.5,6.29,z],.035,zinc);
    // 值勤椅和桌腳不佔用操作區。
    box(-159.92,4.12,-172.08,.51,.12,.56,dark);
    bar([-159.92,3.69,-172.08],[-159.92,4.09,-172.08],.056,iron);
    for(const h of [3.71,3.75]){
      const a=h===3.71?.29:0,b=h===3.71?0:.29;
      box(-159.92,h,-172.08,.06+2*a,.07,.06+2*b,iron);
    }
    box(-160.19,4.4,-172.08,.085,.49,.52,dark);
    box(-160.23,4.36,-172.08,.041,.57,.081,zinc);
    collider(-158.1,-157.9,3.6,6.31,-173,-169);
    box(-161.3,6.36,-171,6.7,.13,4.1,iron);
    box(-161.3,6.26,-171,2.3,.06,.39,white);
    for(const z of [-172.6,-169.4]){
      box(-158.65,4.58,z,.73,1.95,.66,zinc);
      for(let i=0;i<6;i++){
        box(-159.05,3.79+.31*i,z,.09,.26,.61,iron);
        box(-159.11,3.83+.31*i,z,.06,.035,.28,zinc);
      }
    }
    box(-158.93,4.39,-171,1.02,.08,2.52,zinc);
    for(const z of [-172.19,-169.81])box(-158.99,4,z,.91,.76,.08,iron);
    box(-159.08,4.71,-171,.34,.49,.69,dark);
    box(-159.28,4.75,-171,.039,.32,.56,cyan);
    for(let j=0;j<6;j++)box(-159.31,4.86-j*.046,-171.07,.02,.023,j%3?.33:.26,dark);
    box(-159.31,4.76,-170.84,.02,.12,.077,green);
    // 班表、電話與長條形窗格。登記簿拿走後桌面仍有厚薄不同的物件。
    for(let j=0;j<4;j++){
      const z=-172.27+j*.172;
      box(-157.9,5.28,z,.24,.38,.15,zinc);
      box(-158.04,5.32,z,.058,.074,.083,amber);
    }
    box(-159.22,4.47,-170.08,.27,.085,.12,dark);
    box(-158.42,5.36,-171.72,.089,.81,.52,iron);
    box(-158.48,5.36,-171.72,.044,.76,.45,zinc);
    for(let j=0;j<6;j++)box(-158.51,5.62-j*.104,-171.7,.031,.041,.25,dark);
    for(const side of [-1,1]){
      const z=-171+side*1.91;
      box(-161.45,5.91,z,6.42,.043,.085,zinc);
      box(-161.45,4.79,z,6.42,.074,.19,zinc);
      box(-159.31,5.41,z-side*.056,.11,1.29,.11,iron);
      for(let i=0;i<6;i++)box(-161.45,6.16-i*.071,z-side*.085,6.33,.019,.113,zinc,'nx px');
    }
    box(-167.17,4.25,-172.92,.16,1.31,.14,iron);
    box(-167.17,4.82,-172.92,.17,.31,.15,green);
    for(let j=0;j<5;j++)box(-159.28,4.49,-171.65+j*.055,.27,.08,.034,j%2?iron:zinc);
    for(let j=0;j<8;j++)strip(-166.7+.37*j,-171,.19,1.87,amber,3.62);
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
  },[-182,-164,108]);
  const shutter=part('detention-gate',box=>{
    for(let i=0;i<27;i++)box(-221.2+i*.4,1.82,-161,.055,3.64,.09,zinc);
    for(const y of [.18,1.25,3.48])box(-216,y,-161,10.7,.16,.14,iron);
    for(const x of [-219,-213])box(x,1.31,-161.09,1.2,.10,.035,amber);
  },[-216,-161,86]);
  const lock=collider(-221.42,-210.57,0,3.7,-161.1,-160.9);
  const roster=part('night-register',box=>{
    box(-159.14,4.47,-170.35,.45,.076,.42,amber);
    box(-159.16,4.52,-170.35,.41,.04,.38,zinc);
    for(let j=0;j<7;j++)box(-159.31+j*.046,4.55,-170.37,.018,.015,.19,dark);
  });
  return {...kit,gate(open,taken,progress=0){
    roster.visible=!taken;
    roster.position.y=progress*.15;
    roster.position.x=-progress*.24;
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
    // 冷鏈移載線，限高段需蹲行。實體分流器在低通道另一側。
    for(const x of [-85,-51]){
      for(const d of [-1,1]){
        const z=-110+d*1.58;
        box(x,1.36,z,.31,2.72,.29,iron);
        box(x,1.18,z,.34,.19,.33,green);
        collider(x-.155,x+.155,0,2.72,z-.145,z+.145);
      }
      box(x,2.56,-110,.31,.32,3.42,amber);
      box(x,2.35,-110,.23,.06,2.85,green);
      strip(x,-110,.18,2.87,green);
    }
    box(-68,1.73,-110,23,.72,3.12,iron);
    collider(-79.5,-56.5,1.37,2.09,-111.56,-108.44);
    for(const d of [-1,1]){
      const z=-110+d*1.58;
      box(-68,.63,z,23,1.26,.13,iron,'ny');
      collider(-79.5,-56.5,0,1.45,z-.065,z+.065);
      strip(-68,z-.22*d,32,.1,green);
      for(let j=0;j<7;j++)box(-78+3.33*j,.75,z-.09*d,.12,1.43,.13,amber,'ny py');
    }
    for(const x of [-79.5,-68,-56.5]){
      box(x,1.41,-110,.23,.12,3.17,amber);
      box(x,1.343,-110,.12,.013,2.33,white);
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
  },[-67,-104,92]);
  part('transfer-lane',(box,strip,bar)=>{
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
  },[46,0,146]);
  const belt=part('moving-rollers',(box,strip)=>{
    for(let i=0;i<60;i++){
      const x=-91.4+i*.78;
      strip(x,-101,.73,2.94,i%2?iron:zinc,.298);
      if(!(i%2))strip(x,-101,.12,2.94,amber,.31);
    }
  },[-67,-101,92]);
  const gate=part('freezer-shutter',box=>{
    box(-40.47,1.85,-103.2,.11,3.7,10,iron);
    for(let j=0;j<16;j++)box(-40.49,j*.22+.2,-103.2,.22,.13,9.98,zinc,'ny py');
    box(-40.47,.1,-103.2,.24,.2,10,amber);
    for(const z of [-107,-103,-99])box(-40.61,.54,z,.07,.11,1.9,red);
  },[-40,-103,92]);
  const exit=collider(-40.63,-40.35,0,4,-108.2,-98.2);
  const freight=part('freight-door',box=>{
    box(-22,1.86,-31,7.6,3.62,.21,iron);
    for(let j=0;j<12;j++)box(-22,j*.27+.18,-31,7.6,.12,.24,zinc);
    box(-22,.16,-31,7.6,.16,.26,amber);
  },[-22,-31,110]);
  const freightLock=collider(-25.8,-18.2,0,3.6,-31.13,-30.86);
  const shipment=part('blood-coolers',box=>{
    for(const x of [-49.7,-48.4]){
      box(x,.47,-111.8,1.11,.83,.77,zinc);
      box(x,.91,-111.8,1.14,.095,.81,dark);
      box(x,.56,-111.4,.14,.44,.025,[.77,.06,.08]);
      box(x,.56,-111.4,.41,.14,.027,[.77,.06,.08]);
      for(const d of [-.41,.41])box(x+d,.51,-111.8,.053,.94,.84,iron);
    }
  });
  return {...kit,step(travel,clearance,open,dispatch){
    shipment.visible=dispatch<1;
    shipment.position.z=-dispatch*4;
    shipment.position.y=-(dispatch**2)*1.15;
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
    // 東側檢修廊與機體拖行軌並排。南北各一座樓梯，走過頭仍能折返。
    for(const d of [-1,1]){
      const end=d<0?64:99;
      const top=end-12*d;
      collider(64.55,67.45,0,4.2,Math.min(top,end),Math.max(top,end),{ramp:{axis:'z',dir:-d}});
      for(let i=0;i<24;i++){
        const z=end-d*(i+.5)*.5,y=(i+1)*.175;
        box(66,y-.084,z,2.9,.168,.5,zinc,'ny px nx '+(d<0?'pz':'nz'));
        strip(66,z+.18*d,2.9,.08,amber,y+.01);
      }
      for(const x of [64.57,67.43]){
        for(const y of [0,1.05])bar([x,y,end],[x,y+4.2,top],.068,y?amber:iron);
        for(let i=0;i<=4;i++)bar([x,1.05*i,end-3*i*d],[x,1.05*(i+1),end-3*i*d],.046);
        box(x,2.03,top,.21,4.05,.21,iron);
        bar([x,2.6,top],[x,4.14,top-d*1.8],.085);
      }
      const x=66+1.43*d;
      for(const y of [4.33,4.85,5.26])box(x,y,81.5,.12,.105,11.1,y>5?amber:iron);
      collider(x-.06,x+.06,4.2,5.32,76,87);
    }
    box(66,4.09,81.5,2.9,.22,11,zinc);
    collider(64.55,67.45,3.98,4.2,76,87);
    for(let j=0;j<12;j++)strip(66,76.52+j*.89,2.7,.044,dark,4.22);
    // 東側止退鎖，雙色警示燈及壓力表固定在手柄旁。
    box(66,4.66,82.88,.31,.9,.32,iron);
    for(const x of [64.57,67.43]){
      box(x,6.02,82.8,.15,3.74,.11,zinc);
      bar([x,6.93,82.8],[66,7.82,82.8],.041,zinc);
      for(let i=0;i<5;i++)box(x,5.33,77.7+i*2.27,.17,.095,.62,cyan);
      box(x,4.54,82.8,.42,.38,.37,amber);
    }
    box(66,7.87,82.8,3.1,.18,.35,iron);
    box(66,7.75,82.8,2.63,.085,.29,white);
    box(66,4.79,82.78,.46,.17,.44,iron);
    box(66,5.13,82.56,.41,.053,.043,red);
    for(const x of [65.64,66.36])box(x,5.4,82.57,.1,.052,.048,cyan);
    for(const z of [81.32,83.94])strip(66,z,2.55,.13,cyan,4.23);
    box(66,5.19,82.88,.92,.56,.48,amber);
    box(66,5.21,82.62,.73,.35,.072,dark);
    for(const x of [65.74,66.26])box(x,5.25,82.51,.076,.58,.11,zinc);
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
    // 主軌在北端轉接橫移線，燈帶對準可搭乘的右側踏板。
    for(const x of [TOW_X-4.8,TOW_X+4.8]){
      box(x,.064,80.5,.42,.085,51,dark);
      strip(x,80.5,.19,51,zinc,.12);
      for(let i=0;i<15;i++)strip(x-.32,56.2+i*3.4,.24,.46,amber,.1);
    }
    for(let i=0;i<11;i++)strip(37.41,56.2+i*4.15,.25,1.6,cyan);
    for(const z of [100.7,105.3]){
      box(46,.063,z,29,.085,.54,dark);
      strip(46,z,29,.23,zinc,.122);
      for(let i=0;i<15;i++)strip(32+i*2,z+.37,.38,.14,amber);
    }
    for(const z of [66,73,80,87]){
      strip(60,z,1.4,.16,cyan);
      strip(60,z+.3,.68,.12,cyan);
    }
  },[31,64,160]);
  const cradle=part('moving-cradle',(box,strip,bar)=>{
    box(0,.23,103,12,.28,6.25,iron);
    box(-7.07,.23,103,2.24,.28,5.84,amber);
    for(let i=0;i<8;i++)strip(-7.07,100.51+i*.71,1.32,.18,dark,.386);
    for(const z of [100.21,105.79]){
      box(-6.07,1,z,.13,1.34,.13,iron);
      box(-6.07,1.47,z,.21,.42,.21,cyan);
      box(-6.07,1.24,z,.24,.11,.24,dark);
    }
    for(const z of [100.24,105.76])strip(-7.08,z,2.15,.133,cyan,.391);
    for(const x of [-4.8,4.8]){
      box(x,.25,103,.75,.33,6.55,dark);
      for(const z of [100.25,105.75]){
        box(x,.41,z,.84,.44,.87,iron);
        box(x,.49,z-.46,.57,.1,.08,red);
        bar([x,.62,z],[x*1.18,3.1,103],.132,zinc);
      }
    }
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
  // 先用整段行程登記格網，逐幀只收縮有效碰撞盒，避免移動到別格就踩空。
  const movable=()=>collider(31.7,52.2,0,.37,START_Z-3.2,BERTH_Z+3.2);
  const plate=movable(),step=movable();
  const boots=[movable(),movable()];
  const brake=part('dock-handbrake',box=>box(66,0,82.51,.68,.1,.14,[1.65,.23,.07]));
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
  return {...kit,move(x,z,y,k,released,progress=0){
    cradle.position.set(x,0,z-BERTH_Z);
    brake.position.y=released?5.04:5.52-.48*progress;
    plate.x0=x-6;plate.x1=x+6;plate.z0=z-3.125;plate.z1=z+3.125;
    step.x0=x-8.19;step.x1=x-5.95;step.z0=z-2.92;step.z1=z+2.92;
    for(let i=0;i<2;i++){
      const boot=boots[i],leg=x+(i?2.45:-2.45);
      boot.x0=leg-1.16;boot.x1=leg+1.16;
      boot.z0=z-2.27;boot.z1=z+1.18;boot.y1=3.82;
    }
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
