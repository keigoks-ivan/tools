// 地下停車場與機庫的檢修層。階梯開口由地形、室內地坪與腳下碰撞共用。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { van } from './props.js';

const levels = [
  { x0:-31,x1:-4,z0:20,z1:48,y:-4.2,stairs:[[-10,31,38],[-27,31,38]] },
  { x0:13,x1:63,z0:53,z1:104,y:-6,stairs:[[30,59,69],[17.6,59,69]] },
];
export const railLevel={x0:-115,x1:86,z0:-109,z1:-52,y:-5.6,stairs:[[-57,-67,-57],[-48.4,-80,-70]]};
const floors=[...levels,railLevel];
const cuts=floors.flatMap(l=>l.stairs.map(([x,a,b])=>[x-1.15,x+1.15,a,b]));
export function belowStreet(x,y,z) {
  return floors.some(l=>x>l.x0&&x<l.x1&&z>l.z0&&z<l.z1&&y>=l.y-.01&&y<0);
}
function split(x0,x1,z0,z1,draw,holes=cuts) {
  for(const [l,r,a,b] of holes) {
    if(l>=x1||r<=x0||a>=z1||b<=z0)continue;
    if(x0<l)split(x0,l,z0,z1,draw,holes);
    if(x1>r)split(r,x1,z0,z1,draw,holes);
    if(z0<a)split(Math.max(l,x0),Math.min(r,x1),z0,a,draw,holes);
    if(z1>b)split(Math.max(l,x0),Math.min(r,x1),b,z1,draw,holes);
    return;
  }
  draw(x0,x1,z0,z1);
}
export function railCeiling(solid) {
  const {x0,x1,z0,z1}=railLevel;
  const panels=[];
  split(x0,x1,z0,z1,(x0,x1,z0,z1)=>panels.push(solid.add({x0,x1,z0,z1,y0:-.32,y1:0,mat:'concrete'})));
  return panels;
}
// 地面標線：遇到樓梯口就斷開，不懸在開口上方
export function streetLine(x0,x1,z0,z1,draw) { split(x0,x1,z0,z1,draw); }
export function streetFloor(b,mat,x0,x1,z0,z1) {
  split(x0,x1,z0,z1,(l,r,a,d)=>b.deco(mat,l,r,0,mat==='floor'?.02:.03,a,d,{skip:'ny nx px nz pz'}));
}

// 城市路網的路緣石是整條街廓一根，會從後蓋的房間地板冒出來：把落在房間裡的那一段切掉（rooms＝[x0,x1,z0,z1]）
export function cutCurbs(g, rooms) {   // 每根 5 面、20 頂點、30 索引（env.js 的 addBox）
  const P=g.attributes.position,names=Object.keys(g.attributes),src=Object.fromEntries(names.map(n=>[n,g.attributes[n]]));
  const out=Object.fromEntries(names.map(n=>[n,[]])),idx=[],old=g.index.array;
  for(let i=0;i<P.count;i+=20){
    let lo=[1e9,1e9],hi=[-1e9,-1e9];
    for(let j=i;j<i+20;j++){const q=[P.getX(j),P.getZ(j)];for(const k of [0,1]){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k]);}}
    const a=hi[0]-lo[0]>hi[1]-lo[1]?0:1,c=1-a;
    let keep=[[lo[a],hi[a]]];
    for(const r of rooms){
      const R=[[r[0],r[1]],[r[2],r[3]]];
      if(R[c][0]>=hi[c]||R[c][1]<=lo[c])continue;
      keep=keep.flatMap(([s,e])=>[[s,Math.min(e,R[a][0])],[Math.max(s,R[a][1]),e]].filter(([x,y])=>y-x>.02));
    }
    for(const [s,e] of keep){
      const base=out.position.length/3;
      for(let j=i;j<i+20;j++){
        const v=[P.getX(j),P.getZ(j)][a],t=v-lo[a]<hi[a]-v?s:e,f=i+Math.floor((j-i)/4)*4;
        for(const n of names)for(let k=0;k<src[n].itemSize;k++){
          let value=src[n].getComponent(j,k);
          if(n==='position')value=k===(a?2:0)?t:value;
          else if(/^uv/.test(n)&&t!==v){
            // 同一面上、沿長邊的另一個角，用來換算貼圖要縮多少
            for(let m=f;m<f+4;m++){const w=[P.getX(m),P.getZ(m)][a];if(Math.abs(w-v)>.1&&P.getY(m)===P.getY(j)&&[P.getX(m),P.getZ(m)][c]===[P.getX(j),P.getZ(j)][c]){value+=(src[n].getComponent(m,k)-value)*(t-v)/(w-v);break;}}
          }
          out[n].push(value);
        }
      }
      for(let j=i/20*30;j<i/20*30+30;j++)idx.push(old[j]-i+base);
    }
  }
  for(const n of names)g.setAttribute(n,new THREE.BufferAttribute(new src[n].array.constructor(out[n]),src[n].itemSize,src[n].normalized));
  g.setIndex(idx);g.computeBoundingSphere();
}

// 原地形中央兩格涵蓋整座市區。只切這兩格，保留山稜的取樣與 UV。
export function openServiceStairs(g) {
  const p=g.attributes.position,idx=g.index.array,points=Array.from(p.array),tri=[];
  for(let j=0;j<idx.length;j+=6) {
    const l=p.getX(idx[j]),r=p.getX(idx[j+2]),a=p.getZ(idx[j]),b=p.getZ(idx[j+1]);
    if(!cuts.some(([x0,x1,z0,z1])=>x0<r&&x1>l&&z0<b&&z1>a)) {
      tri.push(...idx.subarray(j,j+6));continue;
    }
    split(l,r,a,b,(x0,x1,z0,z1)=>{
      const i=points.length/3;
      points.push(x0,0,z0,x0,0,z1,x1,0,z0,x1,0,z1);
      tri.push(i,i+1,i+2,i+1,i+3,i+2);
    });
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(points.length/3*2),2));
  g.deleteAttribute('normal');g.setIndex(tri);
}

// 合併成方管，窄樓梯在遠處不必繪製圓柱端面。
export function serviceRail(b,axis,fixed,a,d,h) {
  const along=axis==='x';
  const box=(l,r,y0,y1)=>b.deco('metal',along?l:fixed-.035,along?r:fixed+.035,y0,y1,along?fixed-.035:l,along?fixed+.035:r);
  for(const y of [h+.56,h+1.04])box(a,d,y-.032,y+.032);
  const n=Math.ceil((d-a)/2);
  for(let i=0;i<=n;i++){const t=a+(d-a)*i/n;box(t-.03,t+.03,h,h+1.04);}
  b.solid.add({x0:along?a:fixed-.04,x1:along?d:fixed+.04,y0:h,y1:h+1.04,z0:along?fixed-.04:a,z1:along?fixed+.04:d,mat:'metal',noRay:true});
}


// 柱列、鋼索與照明都併進檢修層原有的材質桶。東西機組各轉兩根軸，輪盤共用同一份幾何。
function tractionHall(group,d,mats,solid,y) {
  const steel=[.66,.85,1.03],cold=[.34,1.62,2.5],warm=[2.55,.87,.19];
  const ink=[.038,.063,.083],oxide=[1.22,.26,.036],safety=[1.42,.68,.099],rim=[1.17,1.32,1.31];
  const box=(b,k,x,h,z,w,a,l,tint,skip='')=>b.deco(k,x-w/2,x+w/2,h-a/2,h+a/2,z-l/2,z+l/2,{tint,skip,ground:y});
  const coat=(...args)=>box(d,'painted',...args);
  const light=(...args)=>box(d,'lamp',...args);
  const stripe=(b,k,x,z,w,l,tint,h=y+.018)=>box(b,k,x,h,z,w,.005,l,tint,'ny nx px nz pz');
  const cast=(b,g,x,h,z,tint)=>{
    b.mesh('painted',g,x,h,z,0,{tint,shade:1.34});g.dispose();
  };
  function tube(b,x,h,z,r,len,axis,tint,segments=12,open=true){
    const g=new THREE.CylinderGeometry(r,r,len,segments,1,open);
    if(axis==='x')g.rotateZ(Math.PI/2);
    if(axis==='z')g.rotateX(Math.PI/2);
    cast(b,g,x,h,z,tint);
  }
  function brace(x,h,z,x2,h2,z2,w,color){
    const v=new THREE.Vector3(x2-x,h2-h,z2-z);
    const g=new THREE.BoxGeometry(w,v.length(),w);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));
    cast(d,g,(x+x2)/2,(h+h2)/2,(z+z2)/2,color);
  }
  // 支柱足部積灰、鋼梁與電纜架。天花板下方的傳動結構避開樓梯與通行淨空。
  for(const x of [24,42,54]){
    for(const z of [62,84,98]){
      stripe(d,'painted',x,z,2.78,2.78,ink,y+.009);
      for(let j=0;j<4;j++)box(d,'metal',x,y+.8+j*1.2,z,1.34,.13,1.34,steel);
      box(d,'hazard',x,y+.41,z,2.32,.29,2.32);
      for(const side of [-1,1]){
        coat(x+.59*side,-2.84,z,.13,3.78,1.28,steel);
        coat(x,-2.64,z+.589*side,1.04,.93,.045,oxide);
        light(x,-2.21,z+.622*side,.88,.065,.043,x===24?cold:warm);
        brace(x,-2.37,z,x+side*2.45,-.72,z,.179,steel);
        for(const h of [-4.63,-3.44,-2.24]){
          coat(x+side*.673,h,z,.073,.077,1.32,ink);
          coat(x+side*.712,h,z,.027,.052,.94,rim,'pz nz ny py');
        }
      }
    }
    for(const side of [-1,1]){
      coat(x+side*.34,-.78,78.5,.17,.77,50.2,ink,'py');
      coat(x+side*.34,-1.19,78.5,.33,.083,50.2,steel,'py');
    }
  }
  for(const z of [72.53,75.47,90.53,93.47]){
    box(d,'metal',38,-.99,z,49.35,.94,.24,steel,'py');
    coat(38,-1.49,z,49.35,.14,.55,oxide,'py');
    for(const x of [19,31,40,48,57]){
      for(const side of [-1,1])brace(x-.73,-.56,z+side*.14,x+.73,-1.43,z+side*.14,.089,steel);
    }
  }
  // 兩道隔門以立柱、框角、門楣與側燈標明，實際門扇留給原有的馬達控制。
  for(const z of [74,92]){
    for(const side of [-1,1]){
      const a=z+2.14*side;
      coat(35.25,-3.21,a,.83,5.11,.32,ink);
      coat(35.25,-3.21,a,.92,4.91,.17,oxide);
      box(d,'hazard',35.25,-5.42,a,.95,.78,.34);
      for(const dir of [-1,1]){
        const x=35.25+.478*dir;
        light(x,-3.22,a,.04,2.96,.053,z===74?cold:warm);
        for(const h of [-4.27,-2.81])coat(x,-.09+h,a,.103,.12,.27,steel);
        for(const h of [-5,-1.5])coat(x,-.09+h,a,.13,.28,.5,steel);
      }
    }
    coat(35.25,-1.06,z,.93,1.37,4.8,ink,'py');
    coat(35.25,-1.18,z,1.03,.81,4.48,steel);
    for(let i=0;i<10;i++)coat(35.25,-1.15,z-1.88+i*.42,1.06,.55,.21,ink);
    stripe(d,'painted',35.25,z,.88,4.18,ink);
    for(let i=0;i<10;i++)stripe(d,'landmarkPaint',35.25,z-1.8+i*.4,.77,.17,safety,y+.024);
  }
  // 直徑 4.5 公尺的回收飛輪，輪輻和輪轂記號與實際軸同步旋轉。
  const wheel=new Builder({painted:mats.painted},solid);
  for(const [r,z,c] of [[2.21,0,steel],[1.91,-.04,ink],[.64,-.13,steel],[.38,-.22,oxide]]){
    if(r<1)tube(wheel,0,0,z,r,.18,'z',c,18,false);
    else cast(wheel,new THREE.RingGeometry(r-.22,r,38).rotateY(Math.PI),0,0,z,c);
  }
  for(let i=0;i<8;i++){
    const a=Math.PI*i/4,x=Math.cos(a),h=Math.sin(a);
    cast(wheel,new THREE.BoxGeometry(1.55,.19,.12).rotateZ(a),x*1.22,h*1.22,-.04,i===0?safety:steel);
    tube(wheel,x*.49,h*.49,-.255,.074,.064,'z',rim,6,false);
    cast(wheel,new THREE.BoxGeometry(.25,.11,.05).rotateZ(a),x*2.079,h*2.079,-.046,i<2?oxide:rim);
  }
  const wheelGeo=wheel.B.painted.geometry();
  // 一根傳動軸帶動兩座捲筒。軸心、繩槽、擋盤和偏心記號只合併一次。
  const reels=new Builder({painted:mats.painted},solid);
  tube(reels,0,0,0,.45,7.85,'x',steel,16,false);
  for(const dir of [-1,1]){
    const cx=dir*3.2;
    tube(reels,cx,0,0,1.08,1.75,'x',steel,20);
    for(let i=0;i<7;i++)tube(reels,cx-.74+.245*i,0,0,1.108,.127,'x',ink,20);
    for(const side of [-1,1]){
      const x=cx+.87*side;
      tube(reels,x,0,0,1.32,.13,'x',oxide,20,false);
      tube(reels,x+side*.102,0,0,.84,.12,'x',ink,16,false);
      tube(reels,x+side*.19,0,0,.42,.091,'x',steel,12,false);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        cast(reels,new THREE.BoxGeometry(.085,.18,.15).rotateX(a),x+.095*side,1.06*Math.cos(a),1.06*Math.sin(a),i===1?rim:safety);
      }
    }
    tube(reels,dir*1.13,0,0,.62,.31,'x',oxide,12,false);
    for(let i=0;i<5;i++){
      const a=i*1.257;
      cast(reels,new THREE.BoxGeometry(.27,.07,.067).rotateX(a),dir*1.13,.607*Math.cos(a),.607*Math.sin(a),steel);
    }
    box(reels,'painted',dir*1.13,.623,0,.32,.052,.36,rim,'');
  }
  const reelGeo=reels.B.painted.geometry();
  const drives=[];
  for(const east of [true,false]){
    const x=east?50:19,z=east?96.6:93,pair=east?51.5:23,span=east?3.5:3;
    const tint=east?warm:cold,key=east?'east':'west';
    const mesh=(geo,mat,name,x,h,z)=>{
      const obj=new THREE.Mesh(geo,mat);obj.name=name;obj.position.set(x,h,z);group.add(obj);
      return obj;
    };
    const drum=mesh(reelGeo,mats.painted,key+'-traction-drum',pair,-2.69,78.5);
    drum.scale.x=span/3.2;
    const rotor=mesh(wheelGeo,mats.painted,key+'-traction-wheel',x,-3.04,103.51);
    // 北牆機框、止轉架與兩邊的散熱百葉，保留按鈕和手柄空間。
    coat(x,-3.04,103.722,6.4,5.39,.13,ink);
    for(const side of [-1,1]){
      coat(x+side*2.82,-3.11,103.53,.66,5.32,.41,oxide);
      for(let j=0;j<13;j++)coat(x+side*2.82,-4.7+j*.267,103.29,.54,.102,.093,ink);
      light(x+side*2.41,-3,103.5,.058,4.31,.063,tint);
      for(const h of [-1.17,-4.91])brace(x+side*2.52,h,103.54,x+side*1.34,h+(h<-2?-1:1)*.68,103.54,.109,steel);
      for(const j of [0,1]){
        const bx=x+side*(3.52+j*.57);
        tube(d,bx,-3.05,103.475,.199,5.21,'y',j?steel:oxide,8);
        for(const h of [-5.35,-2.8,-.91])tube(d,bx,h,103.475,.237,.14,'y',ink,8);
      }
    }
    tube(d,x,-3.04,103.65,2.29,.11,'z',steel,40);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      tube(d,x+2.257*Math.cos(a),-3.04+2.257*Math.sin(a),103.57,.069,.1,'z',rim,5,false);
    }
    for(const side of [-1,1]){
      const hub=pair+side*span;
      stripe(d,'painted',hub,78.5,2.84,3.68,ink);
      box(d,'hazard',hub,-5.32,78.5,2.23,.34,3.06);
      coat(hub,-4.17,78.5,2.26,.32,3.09,steel);
      for(const side of [-1,1]){
        const border=hub+side*1.12;
        coat(border,-4.81,78.5,.076,.63,2.67,ink);
        for(let j=0;j<9;j++)coat(border+side*.046,-4.81,77.38+j*.28,.068,.47,.114,steel,'pz nz ny py');
        tube(d,border,-2.69,78.5,.254,.24,'x',oxide,10,false);
      }
      for(const sign of [-1,1]){
        const f=78.5+sign*1.523;
        coat(hub,-4.77,f,1.81,.41,.075,ink);
        light(hub,-4.76,f+sign*.05,1.19,.047,.036,tint);
        const cableX=hub+sign*.55;
        tube(d,cableX,-1.67,78.5+sign*1.085,.064,2.44,'y',ink,7);
        coat(cableX,-.74,78.5+sign*1.085,.27,.73,.49,steel);
      }
      const axis=hub+side*1.056;
      coat(axis,-3.43,78.5,.18,1.57,.51,oxide);
      tube(d,axis,-2.69,78.5,.43,.27,'x',steel,12,false);
      for(const dir of [-1,1])brace(axis,-2.69,78.5,axis,-4.08,78.5+dir*1.27,.16,oxide);
    }
    // 腳下線槽、儀表和復歸指示。亮燈順序沿著實際回程路線延伸。
    const leds=new Builder({lamp:mats.lamp},solid);
    const system=(x,h,z,w,a,l,c)=>box(leds,'lamp',x,h,z,w,a,l,c,'');
    const signal=[.12,2.45,1.5];
    const w=east?1.18:.96;
    stripe(d,'painted',x,z+.49,2*w+.38,1.41,ink);
    for(const offset of [-.12,.12]){
      stripe(d,'painted',x+offset,(z+104)*.5,.12,103-z-.27,ink);
    }
    coat(x,-4.98,z-.031,1.77,1.16,.052,ink);
    for(const side of [-1,1]){
      coat(x+side*(w-.073),-5.11,z-.038,.122,1.58,.059,steel);
      coat(x+side*(w-.073),-5.84,z-.057,.185,.18,.11,oxide);
      system(x+side*(w-.073),-5.07,z-.074,.044,.92,.026,signal);
      for(const h of [-4.46,-5.68])tube(d,x+side*(w-.073),h,z-.089,.048,.054,'z',rim,6,false);
      for(let i=0;i<7;i++)coat(x+.59*side,-5.22-i*.066,z-.067,.37,.024,.042,steel,'nx px ny py');
    }
    for(let i=0;i<9;i++){
      const c=x-.76+i*.19;
      light(c,-4.61,z-.073,.108,.057,.04,i<2?tint:[.084,.076,.056]);
      system(c,-4.61,z-.104,.111,.064,.027,signal);
    }
    for(let j=0;j<22;j++){
      const a=j*Math.PI/11;
      const px=x+Math.cos(a)*2.33,ph=-3.04+Math.sin(a)*2.33;
      system(px,ph,103.435,.101,.101,.09,signal);
    }
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        const a=side*1.33;
        tube(d,x+a,-.93,91+j*3,.123,3,'z',steel,8);
        tube(d,x+a,-.93,89.56+j*3,.156,.12,'z',ink,8);
      }
      system(pair+side*span,-4.64,76.917,1.38,.076,.044,signal);
      system(pair+side*span,-4.64,80.083,1.38,.076,.044,signal);
    }
    for(let j=0;j<18;j++){
      for(const side of [-1,1]){
        const px=east?49.36-j*1.66:17.6+side*.73;
        const pz=east?92+side*.71:91.61-j*1.255;
        stripe(d,'painted',px,pz,east?1.27:.21,east?.21:.95,ink);
        stripe(leds,'lamp',px,pz,east?1.11:.09,east?.09:.83,signal,y+.027);
      }
    }
    if(east)for(const side of [-1,1])system(35.25+side*.477,-1.59,92,.08,.093,3.88,signal);
    const lamps=mesh(leds.B.lamp.geometry(),mats.lamp,key+'-traction-bus',0,0,0);
    lamps.visible=false;
    drives.push({key,drum,rotor,lamps,speed:0,lit:0,dir:east?1:-1});
  }
  return (state,dt)=>{
    for(const drive of drives){
      const on=!!state[drive.key];
      if(!on&&!drive.lamps.visible)continue;
      if(on){
        drive.speed=Math.min(1,drive.speed+dt*.73);
        drive.lit=dt>0?Math.min(1,drive.lit+dt*.59):1;
        drive.drum.rotation.x+=dt*drive.dir*drive.speed*1.44;
        drive.rotor.rotation.z-=dt*drive.dir*drive.speed*.77;
      }else{
        drive.speed=drive.lit=drive.drum.rotation.x=drive.rotor.rotation.z=0;
      }
      const geo=drive.lamps.geometry;
      drive.lamps.visible=on;
      geo.setDrawRange(0,Math.floor(geo.attributes.position.count*drive.lit/6)*6);
    }
  };
}

export function buildServiceLevels(scene,M,b,P,solid,mats) {
  solid.lowerLevels=floors;
  const locals=[];
  for(const l of levels) {
    const {x0,x1,z0,z1,y}=l,parking=l===levels[0],base={ground:y};
    const group=new THREE.Group();
    group.name=parking?'零・市立醫院地下駐車場':'零・第七機庫地下整備場';
    group.visible=false;scene.add(group);
    const shell=new Builder(mats,solid);
    shell.block('floor',x0,x1,y-.35,y,z0,z1,base);
    split(x0,x1,z0,z1,(a,d,e,f)=>shell.block('concrete',a,d,-.34,0,e,f,base));
    for(const x of [x0,x1])shell.block('concrete',x-.2,x+.2,y,0,z0,z1,base);
    for(const z of [z0,z1])shell.block('concrete',x0,x1,y,0,z-.2,z+.2,base);
    for(const [x,a,d] of l.stairs) {
      P.stairs(x-1.15,x+1.15,a,d,y,0,'z',-1,'concrete');
      // 每階前緣的防滑條，往下走時看得出一階一階；階數與 P.stairs 相同
      for(let i=0,n=Math.round(-y/.19);i<n;i++) {
        const h=y-y*(i+1)/n,z=d-(d-a)*i/n;
        shell.deco('painted',x-1.12,x+1.12,h,h+.008,z-.05,z+.004,{ground:y,tint:i%5?[.92,.9,.8]:[1.3,.78,.12],skip:'ny nx px nz pz'});
      }
      for(const s of [-1,1]) {
        const edge=x+s*1.17;
        serviceRail(b,'z',edge,a,d,0);
        shell.block('concrete',edge-.06,edge+.06,y,0,a,d,base);
        for(let i=0;i<10;i++) {
          const z=a+(d-a)*(i+.5)/10,h=y*(i+.5)/10;
          shell.deco('lamp',edge-.082,edge+.082,h+.3,h+.39,z-.14,z+.14,{ground:y,tint:[.2,1.54,1.68]});
        }
      }
      serviceRail(b,'x',d,x-1.15,x+1.15,0);
      if(x===-10||x===30) {
        for(const side of [-1,1]){
          const post=x+side*1.09;
          shell.deco('metal',post-.035,post+.035,.05,1.7,d+.04,d+.12);
        }
        shell.deco('metal',x-1.25,x+1.25,1.21,1.75,d+.01,d+.095);
      }
      b.deco('hazard',x-1.12,x+1.12,.035,.047,a-.22,a);
      for(const s of [-1,1]) b.deco('lamp',x+s*1.16-.055,x+s*1.16+.055,1,1.11,a-.09,a+.49,{tint:[.31,1.4,1.6]});
      M.lights.push({p:new THREE.Vector3(x,y*.48+1.4,(d+a)/2),c:0x90eaff,i:22,d:8});
    }
    const solidBox=(mat,a,d,e,f,h,k,tint)=>shell.block(mat,a,d,e,f,h,k,{...base,tint});
    if(parking) {
      // 打開救護車庫的視線。車位之間留出連續的通道。
      for(const [x,z] of [[-26,24],[-21,25],[-7,25],[-16,34],[-23,34],[-17,44],[-10,44]]) {
        solid.add({x0:x-1.2,x1:x+1.2,z0:z-3,z1:z+3,y0:y,y1:y+2.6,mat:'metal'});
      }
      for(const x of [-24,-14])for(const z of [29,40])solidBox('concrete',x-.38,x+.38,y,0,z-.38,z+.38);
    } else {
      // 兩座牽引機下方共用的纜線溝與軸承座，在中段隔牆留南北兩道門。
      for(const [a,d]of [[53,72],[76,90],[94,104]])solidBox('corr',35,35.48,y,0,a,d);
      for(const x of [24,42,54])for(const z of [62,84,98]) {
        solidBox('concrete',x-1.15,x+1.15,y,y+.7,z-1.15,z+1.15);
        solidBox('metal',x-.57,x+.57,y+.7,0,z-.57,z+.57);
      }
      for(const x of [20,26,48,55])solidBox('metal',x-1.1,x+1.1,y,y+2,77,80);
      solidBox('paint',48.8,51.2,y,y+1.7,96.6,97.55);
      solidBox('paint',18,20,y,y+1.7,93,93.84);
    }
    for(let z=z0+5;z<z1;z+=9)for(let x=x0+5;x<x1;x+=10) {
      M.lights.push({p:new THREE.Vector3(x,-1.13,z),i:parking?34:62,d:parking?11:15,c:x<35?0xaacde6:0xffc385});
    }
    for(const m of shell.build(group))m.castShadow=false;
    locals.push({l,group,built:false});
  }
  // 道具不參與樓梯判定。等玩家接近入口才建立，每個樓層只建一次。
  function furnish(floor) {
    const {l,group}=floor;
    const d=new Builder(mats,solid),{x0,x1,z0,z1,y}=l;
    const deco=(mat,a,b,c,e,f,g,tint)=>d.deco(mat,a,b,c,e,f,g,{ground:y,tint});
    const cold=[.5,1.36,1.8],warm=[2.2,.84,.23];
    for(let z=z0+5;z<z1;z+=9){
      for(let x=x0+5;x<x1;x+=10) {
        if(l.stairs.some(([cx,a,b])=>Math.abs(x-cx)<2.5&&z>=a&&z<=b))continue;
        deco('metal',x-1.32,x+1.32,-.74,-.36,z-.2,z+.2);
        for(const s of [-.11,.11])deco('lamp',x-1.18,x+1.18,-.77,-.735,z+s-.041,z+s+.041,x<35?cold:warm);
      }
      if(!l.stairs.some(([,a,b])=>z>=a&&z<=b))deco('concrete',x0,x1,-.63,-.34,z+.72,z+1.04);
    }
    for(const side of [-1,1]) {
      const x=side<0?x0+.26:x1-.26;
      deco('painted',x-.05,x+.05,y+.72,y+1.32,z0,z1,side<0?[.13,.47,.52]:[.96,.47,.09]);
      for(let i=0;i<3;i++) {
        const pipe=new THREE.CylinderGeometry(.105,.105,z1-z0,10).rotateX(Math.PI/2);
        d.mesh(i===2?'red':'metal',pipe,x-side*.15,-1.18-i*.3,(z0+z1)*.5,0,{shade:.95});pipe.dispose();
      }
      for(let z=z0+2;z<z1;z+=3.6)deco('metal',x-.28,x+.28,-2,-.35,z,z+.088);
    }
    if(l===levels[0]) {
      const v=van();
      for(const [x,z]of [[-26,24],[-21,25],[-7,25],[-16,34],[-23,34],[-17,44],[-10,44]]) {
        for(const [mat,geo]of [['landmarkPaint',v.body],['void',v.dark],['metal',v.metal],['glass',v.glass]])d.mesh(mat,geo,x,y,z,z<30?0:Math.PI,{shade:.64});
        const dir=z<30?1:-1;
        // 側窗、密封條和紅色反光腰線沿著車身，而非迎著鏡頭。
        for(const side of [-1,1]){
          const panel=x+side*1.202;
          const face=(z0,z1,a,b,color)=>{
            const x2=panel+side*.009;
            d.deco('landmarkPaint',Math.min(panel,x2),Math.max(panel,x2),y+a,y+b,z+dir*z0,z+dir*z1,
              {ground:y,tint:color,skip:'py ny pz nz '+(side<0?'px':'nx')});
          };
          face(-2.64,1.06,1.025,1.164,[.68,.046,.026]);
          face(-2.64,1.06,.51,.55,[.081,.11,.13]);
          for(const offset of [-2.32,-.95])face(offset,offset+1.22,1.49,2.074,[.04,.094,.122]);
          face(-1.01,-.98,.586,2.31,[.11,.14,.16]);
          face(.48,.69,1.21,1.254,[.12,.12,.13]);
        }
        deco('lamp',x-.55,x+.55,y+2.59,y+2.72,z-.15,z+.15,[1.25,.03,.01]);
        for(const s of [-1.64,1.64])deco('paint2',x+s,x+s+.08,y+.006,y+.012,z-3.14,z+3.14);
        deco('void',x-1.17,x+1.17,y+.003,y+.005,z-2.82,z+2.82);
      }
      for(const x of [-24,-14])for(const z of [29,40]){
        deco('hazard',x-.39,x+.39,y+.3,y+1.32,z-.39,z+.39);
        deco('painted',x-.4,x+.4,y+1.8,y+2.23,z-.4,z+.4,[.05,.62,.91]);
        deco('lamp',x-.403,x+.403,y+2.2,y+2.235,z-.402,z+.402,[.19,.94,1.02]);
      }
      for(const x of [-24,-14]){
        deco('metal',x-.23,x+.23,-.69,-.35,20.3,47.6);
        for(const side of [-1,1])deco('painted',x+.29*side-.069,x+.29*side+.069,-.71,-.34,20.3,47.6,[1.13,.29,.03]);
      }
      for(const z of [25,33,42]){
        deco('metal',-30.78,-30.73,y+.7,y+3,z-2.54,z+2.54);
        for(let j=0;j<12;j++)deco('painted',-30.73,-30.64,y+.84+j*.172,y+.925+j*.172,z-2.39,z+2.39,[.72,.88,.91]);
        deco('lamp',-30.68,-30.57,y+3.07,y+3.13,z-1.18,z+1.18,cold);
      }
    } else {
      floor.power=tractionHall(group,d,mats,solid,y);
      for(const [a,b,z] of [[30,50,74],[19,50,92]])for(const s of [-.52,.52])deco('painted',a,b,y+.005,y+.012,z+s,z+s+.09,[1.1,.59,.07]);
      for(const x of [19,30,50])for(const s of [-.52,.52])deco('painted',x+s,x+s+.09,y+.005,y+.012,70,92,[1.1,.59,.07]);
    }
    for(const m of d.build(group))m.castShadow=false;
  }
  return {
    tick(p,state={},dt=0){
      for(const floor of locals) {
        const {x0,x1,z0,z1}=floor.l;
        floor.group.visible=p.y<5&&p.x>x0-12&&p.x<x1+12&&p.z>z0-12&&p.z<z1+12;
        if(floor.group.visible&&!floor.built){furnish(floor);floor.built=true;}
        if(floor.group.visible&&floor.power)floor.power(state,dt);
      }
    },
    hide(){for(const f of locals)f.group.visible=false;},
  };
}
