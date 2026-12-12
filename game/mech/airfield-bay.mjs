import * as THREE from 'three';
import { BAY, routeDistance } from './battlefields.js';
import { japaneseScenery } from './japan.js';
import { signAtlas } from './front-scenery.mjs';

// 以原城區 120m 街廓為準。斜向轉場也檢查整個街廓，不能只量中心距離。
export function bayBlocks(route, structures) {
  const lots=[];
  const lanes=[];
  for(let i=1;i<route.pts.length;i++){
    const [x,z]=route.pts[i-1],[u,v]=route.pts[i];
    const n=Math.ceil(Math.hypot(u-x,v-z)/4)||1;
    for(let j=0;j<=n;j++)lanes.push([x+(u-x)*j/n,z+(v-z)*j/n]);
  }
  for(let x=300;x<=780;x+=120)for(let z=-780;z<=780;z+=120){
    if(x===300&&z>=60&&z<=540)continue; // 港塔廣場與貨櫃碼頭
    const block=(x+z*3)/120;
    const split=block%4===0?[[0,0,64,60]]:Math.abs(block)%3===1?
      [[-20,0,36,69],[21,-19,32,34],[21,21,32,32]]:
      [[0,-20,72,35],[0,21,57,32]];
    for(const [dx,dz,w,d] of split) {
      const cx=x+dx,cz=z+dz,x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2;
      const overlaps=(a,b,s,t)=>x0<a+s&&x1>a-s&&z0<b+t&&z1>b-t;
      if(lanes.some(([a,b])=>overlaps(a,b,20,20)))continue;
      if(structures.some(s=>overlaps(s.x,s.z,(s.width||30)*.5+8,(s.depth||32)*.5+8)))continue;
      lots.push({x0,x1,z0,z1,near:routeDistance(cx,cz,route.pts)<102});
    }
  }
  return lots;
}

function city(world,lots,{bucket,box,walls,architecture,put,facades,rng}) {
  const front=facades.map(()=>bucket()),roof=bucket(),signs=bucket(),records=[],r=rng(8801);
  const ledge=[.68,.67,.63,0,1],metal=[.42,.47,.48,0,2],glass=[.18,.27,.32,0,4];
  for(const {x0,x1,z0,z1,near} of lots) {
    const cx=(x0+x1)/2,cz=(z0+z1)/2;
    const core=cx>400&&cz<90,high=core&&r()<.36;
    const style=high?0:r()<.47?1:3+(r()>.5?1:0),F=facades[style],fB=front[style];
    const floors=high?18+Math.floor(r()*19):(core?7:4)+Math.floor(r()*9),H=floors*F.h/F.rows;
    const t=.79+r()*.28,col=[t,t*(.94+r()*.07),t*(.89+r()*.12),0],u=Math.floor(r()*F.cols)/F.cols;
    const rec={x0,x1,z0,z1,H,lamp:-1,fB,rB:roof,sB:signs,f0:fB.p.length/3,r0:roof.p.length/3,s0:signs.p.length/3};
    walls(fB,x0,x1,z0,z1,0,H,col,u,0,null,F);
    box(roof,x0-.18,x1+.18,H-.52,H,z0-.18,z1+.18,ledge);
    let top=H,crown=[x0,x1,z0,z1];
    if(high||r()<.23) {
      const a=x0+5,b=x1-5,c=z0+5,d=z1-5;
      top+=F.h/F.rows*(2+Math.floor(4*r()));crown=[a,b,c,d];
      walls(fB,a,b,c,d,H,top,col,u,0,null,F);
      box(roof,a-.28,b+.28,top-.65,top,c-.28,d+.28,ledge);
      if(high)box(roof,cx-.18,cx+.18,top,top+11,cz-.18,cz+.18,metal);
    }
    box(roof,cx-5,cx+5,top,top+2+r()*3,cz-6,cz+3,metal);
    const [a,b,c,d]=crown;
    for(const z of [c,d-.3])box(roof,a,b,top,top+.75,z,z+.3,ledge);
    for(const x of [a,b-.3])box(roof,x,x+.3,top,top+.75,c,d,ledge);
    if(near) {
      architecture(roof,signs,x0,x1,z0,z1,H,style,F,'mixed',top,crown,undefined,u);
    } else {
      box(roof,x0-.24,x1+.24,0,3.9,z0-.24,z1+.24,glass);
      box(roof,x0-.62,x1+.62,3.9,4.5,z0-.62,z1+.62,ledge);
    }
    rec.f1=fB.p.length/3; rec.r1=roof.p.length/3; rec.s1=signs.p.length/3;
    rec.box={x0,x1,z0,z1,top:H+.2};
    world.addCollider(rec.box);records.push(rec);
  }
  front.forEach((f,i)=>put(f,world.cityFacadeMaterials[i]));
  put(roof,world.fieldRoofMaterial);put(signs,world.citySignMaterial,false);
  return records;
}

// 水面沿用場景的天空反射；兩組長浪和小波只在一個平面改法線，不需要額外鏡像相機。
function harbor(group) {
  const time={value:0},mat=new THREE.MeshStandardMaterial({color:0x225b67,roughness:.24,metalness:.08,envMapIntensity:1.15});
  mat.onBeforeCompile=sh=>{
    sh.uniforms.bayTime=time;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vBay;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBay=transformed.xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vBay; uniform float bayTime;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 p=vBay;
        float swell=sin(p.y*.036+p.x*.065+bayTime*.39);
        float wind=cos(p.y*.12-p.x*.017-bayTime*.32);
        float a=dot(p,vec2(.29,.12))+swell*2.6+bayTime*.87;
        float b=dot(p,vec2(.41,-.23))+wind*1.8-bayTime*.69;
        float ripple=sin(p.y*.64+p.x*.23+wind*6.+bayTime*.78)*cos(p.x*.58-p.y*.28+swell*5.);
        float foam=sin(a*2.9+wind*3.)*cos(b*1.81+swell)+.25*cos(p.y*.71+bayTime);
        float edge=${BAY.shore.toFixed(1)}-abs(p.x);
        float wash=1.-smoothstep(.0,3.6,edge+foam*1.9);
        diffuseColor.rgb*=.82+.12*swell+.09*wind;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.04,.165,.15),1.-smoothstep(.0,35.,edge));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47,.58,.55),wash*smoothstep(-.55,.53,foam)*.75);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 slope=vec2(.29,.12)*cos(a+ripple*.83)*.19+vec2(.41,-.23)*cos(b+swell+ripple*.61)*.094;
        slope+=vec2(.031,.023)*cos(p.x*.99+p.y*.89+wind*2.+bayTime*1.75);
        slope+=vec2(.022,-.042)*sin(p.x*2.84-p.y*1.42+a*2.+bayTime+ripple*4.);
        slope+=vec2(.035,.018)*ripple;
        normal=normalize(mat3(viewMatrix)*vec3(-slope.x,1.,-slope.y));`);
  };
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(BAY.shore*2,BAY.limit*2).rotateX(-Math.PI/2),mat);
  sea.name='kobe-bay';sea.position.y=BAY.level;sea.receiveShadow=true;
  sea.userData.fieldGeometry=sea.userData.fieldMaterial=true;group.add(sea);
  return time;
}

const steel=[.13,.155,.17,0,2],white=[.87,.86,.77,0,6],red=[.69,.084,.04,0,6],yellow=[.95,.49,.06,0,6];
const concrete=[.56,.57,.53,0,1],rubber=[.043,.049,.055,0,3],glass=[.09,.19,.23,0,4];
function detailKit(world,{box,bucket,put}) {
  const g=bucket();
  const face=(a,b,c,d,tint)=>{
    const n=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a))
      .cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a))).normalize();
    const [u,v]=Math.abs(n.y)>.5?[0,2]:Math.abs(n.x)>.5?[2,1]:[0,1];
    g.quad(a,b,c,d,n.toArray(),[a,b,c,d].map(p=>[p[u]/4,p[v]/4]),tint);
  };
  const beam=(a,b,width,tint)=>{
    const axis=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)).normalize();
    const cross=new THREE.Vector3(Math.abs(axis.y)>.9?1:0,Math.abs(axis.y)>.9?0:1,0).cross(axis).normalize().multiplyScalar(width*.5);
    const side=new THREE.Vector3().crossVectors(axis,cross);
    const ring=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v])=>new THREE.Vector3(...p).addScaledVector(cross,u).addScaledVector(side,v).toArray());
    const lo=ring(a),hi=ring(b);
    for(let i=0;i<4;i++){const j=(i+1)%4;face(lo[i],lo[j],hi[j],hi[i],tint);}
  };
  const solid=(x0,x1,z0,z1,top)=>world.addCollider({x0,x1,z0,z1,top});
  return {box:(...args)=>box(g,...args),face,beam,solid,finish:()=>put(g,world.fieldRoofMaterial)};
}

function quay({box,beam,solid,face}) {
  for(const side of [1,-1]){
    const x=side*BAY.shore;
    box(x-1,x+1,-8,.18,-BAY.limit,BAY.limit,concrete);
    box(x-1.1,x+1.1,-2,-.8,-BAY.limit,BAY.limit,steel);
    for(let z=-765;z<800;z+=22){
      box(x-1.45,x+1.45,-1.65,.23,z,z+1.7,rubber);
      box(x-.63,x+.63,.18,.78,z+.3,z+1.4,steel);
      box(x-.85,x+.85,.78,.96,z,z+1.7,yellow);
    }
  }
  // 岸橋沿軌道展開；兩組吊臂中間保留飛行通道。
  for(const z of [164,230,486,560]) {
    for(const s of [-1,1]){
      const p=z+9*s;
      for(const x of [224,244]){
        const q=x===224?229:239;
        box(x-1.5,x+1.5,0,2.9,p-5,p+5,steel);
        beam([x,2,p],[q,34,z+5*s],2.1,red);
        beam([x,3,p],[q,34,z-5*s],.5,red);
        solid(x-1.5,x+1.5,p-5,p+5,3);
      }
      beam([224,14,p-s*1.5],[244,14,p-s*1.5],1.5,white);
      const h=z+s*4;
      for(const x of [226,247])beam([x,33,h],[230,60,h],1.65,red);
      for(let i=0;i<10;i++)box(163+i*10,173+i*10,33,35,h-.87,h+.87,i%3?red:white);
      for(const x of [166,193,261])beam([230,60,h],[x,35,h],.29,steel);
      for(const x of [187,196])beam([x,33,h],[x,19,h],.14,steel);
    }
    box(228,232,59,61,z-5,z+5,red);
    box(246,260,35,40,z-5,z+5,white);
    box(188,194,31,33,z-6,z+6,steel);
    box(187,196,18,19.3,z-5,z+5,yellow);
    box(211,218,31,34,z-6,z+6,red);
    box(212,216,28,31,z-7,z-4,glass);
  }
  const freight=[[.16,.32,.45,0,2],[.53,.14,.062,0,2],[.68,.69,.64,0,2],[.1,.32,.29,0,2]];
  const container=(x,y,z,i)=>{
    box(x,x+12,y,y+2.76,z,z+2.46,freight[i%4]);
    for(const a of [x,x+12])box(a-.06,a+.06,y+.1,y+2.66,z+.2,z+2.26,steel);
    for(const a of [z+.6,z+1.8])box(x-.14,x+12.14,y+.15,y+2.58,a,a+.08,concrete);
  };
  for(const [a,b] of [[254,176],[315,360],[285,446],[296,502],[398,223]]) {
    for(let i=0;i<3;i++)for(let j=0;j<5;j++){
      const x=a+12.4*i,z=b+3*j,n=1+(i+j+a)%3;
      for(let k=0;k<n;k++)container(x,k*2.8,z,i*3+j*2+k+a);
      solid(x,x+12,z,z+2.46,n*2.8);
    }
  }
  for(const z of [258,439,708,-100])for(const x of [-113,63]){
    const tint=x>0?red:[.05,.52,.29,0,6];
    box(x-1.6,x+1.6,-2,-.72,z-1.6,z+1.6,tint);
    box(x-.23,x+.23,-.72,2.9,z-.23,z+.23,white);
    for(const s of [-1,1])beam([x+s*1.35,-.72,z],[x,2,z],.18,tint);
    box(x-.65,x+.65,2.4,3.6,z-.65,z+.65,tint);
  }
  // 泊位貨輪，船艏逐段收窄，甲板、橋樓與煙囪在飛越時都能看到。
  const x=193;
  box(x-13,x+13,-2,4.8,127,227,steel);
  box(x-13.1,x+13.1,-1.6,.22,127,227,red);
  const bow=(i,side,y)=>[x+side*13*Math.cos(i*Math.PI/14),y,227+(22+.44*y)*Math.sin(i*Math.PI/14)];
  for(let i=0;i<7;i++) {
    face(bow(i,1,4.8),bow(i,-1,4.8),bow(i+1,-1,4.8),bow(i+1,1,4.8),steel);
    for(const side of [-1,1]) {
      for(const [low,high,tint] of [[-2,.22,red],[.22,4.8,steel],[4.8,5.3,white]]) {
        const pts=[bow(i,side,low),bow(i,side,high),bow(i+1,side,high),bow(i+1,side,low)];
        if(side<0)pts.reverse();
        face(...pts,tint);
      }
    }
  }
  for(const s of [-1,1])box(x+13*s-.18,x+13*s+.18,4.8,5.3,127,227,white);
  box(x-1,x+1,4.8,6.2,239,241,white);
  box(x-.15,x+.15,6.2,14,239.85,240.15,steel);
  box(x-1.6,x+1.6,13,13.24,239.87,240.13,steel);
  solid(184,202,227,245,5);
  box(x-10,x+10,4.8,13,130,143,white);
  box(x-12,x+12,13,15,130,143,glass);
  box(x-12.2,x+12.2,15,15.5,129,144,white);
  box(x-3,x+3,15.5,19.5,132,136,red);
  box(x-3,x+3,19.5,20.5,132,136,steel);
  for(let i=0;i<23;i++){
    const z=149+i*3;
    for(let j=0;j<2;j++)for(let k=0;k<2+(i%5<3?1:0);k++)container(180.8+12.35*j,4.8+2.79*k,z,i+j*3+k);
  }
  solid(180,206,127,227,13);
  solid(182,204,130,143,16);
}

// 停機坪地勤運輸機。截面沿機身收縮，主翼和尾翼都與同一組靜態幾何合併。
function transport({face,beam,box,solid},x,z,dir) {
  const p=(u,y,v)=>[x+dir*u,y,z+dir*v],paint=[.57,.62,.62,0,6];
  const ring=(u,mid,r,i)=>p(u,mid+Math.cos(i*Math.PI/6)*r,Math.sin(i*Math.PI/6)*r);
  const fuselage=[[-21,7,.25],[-17,6,1.2],[-9,4.6,2.8],[11,4.6,2.8],[14,4.4,2.55],[17,4,1.7],[19,3.8,.25]];
  for(let j=1;j<fuselage.length;j++)for(let i=0;i<12;i++) {
    const a=fuselage[j-1],b=fuselage[j];
    const cockpit=j===5&&(i<2||i>=10);
    face(ring(...a,i),ring(...a,i+1),ring(...b,i+1),ring(...b,i),cockpit?glass:i>=4&&i<8?steel:paint);
  }
  for(const s of [-1,1]) {
    const wing=(verts,tint)=>{
      const upper=verts.map(([u,y,v])=>p(u,y,v*s)),lower=upper.map(([a,b,c])=>[a,b-.54,c]);
      if(s<0){upper.reverse();lower.reverse();}
      face(...upper,tint);face(...lower.slice().reverse(),steel);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(upper[j],upper[i],lower[i],lower[j],tint);
      }
    };
    wing([[6,6.5,1],[-1,7.3,22],[-4,7.3,22],[-3,6.5,1]].reverse(),paint);
    wing([[-15,8,0],[-18,8,9],[-20,8,9],[-20,8,0]].reverse(),paint);
    const fin=[p(-13,7,s*.24),p(-18,14,s*.24),p(-21,14,s*.24),p(-21,7,s*.24)];
    if(s<0)fin.reverse();
    face(...fin,paint);
    const x1=x-19*dir;
    if(s===1)box(x1-1.6,x1+1.6,13.1,14.1,z-.26,z+.26,red);
    for(const u of [12,-3]){
      const v=(u===12?.68:2.6)*s,[a,,b]=p(u,0,v);
      box(a-.7,a+.7,0,1.4,b-.4,b+.4,rubber);
      beam(p(u,1,v),p(u,4,v*.67),.4,steel);
    }
    for(const v of [8,14]){
      const u=v===8?4:2;
      const at=(i,du,r)=>p(u+du,4.9+r*Math.cos(i*Math.PI/4),s*v+r*Math.sin(i*Math.PI/4));
      for(let i=0;i<8;i++){
        face(at(i,-2.7,1),at(i+1,-2.7,1),at(i+1,2.7,1.24),at(i,2.7,1.24),paint);
        face(at(i,2.7,1.24),at(i+1,2.7,1.24),at(i+1,2.39,.02),at(i,2.39,.02),rubber);
      }
    }
  }
  solid(x-20,x+19,z-3,z+3,7);solid(x-4,x+4,z-21,z+21,7);
}

export function bayServiceFacade(S,box) {
  if(S.kind==='tower')return;
  const {x,z}=S,w=S.width||30,d=S.depth||32,back=z-d*.5;
  for(const s of [-1,1]){
    const a=x+s*w*.5;
    box(a-.18,a+.18,5.1,6.4,z-d*.41,z+d*.41,glass);
    box(a-.24,a+.24,6.4,6.76,z-d*.43,z+d*.43,white);
    for(let i=-2;i<=2;i++)box(a-.27,a+.27,1.1,7.3,z+i*6-.12,z+i*6+.12,steel);
    box(x+s*w*.33-.32,x+s*w*.33+.32,0,7.2,back-.45,back,yellow);
  }
  box(x-w*.30,x+w*.30,.8,7.1,back-.15,back,steel);
  box(x-w*.34,x+w*.34,7.1,7.53,back-.75,back,white);
  for(let i=-3;i<=3;i++)box(x+i*w*.09-.1,x+i*w*.09+.1,.8,7.1,back-.25,back,concrete);
}

function airbase(kit) {
  const {face,box,beam,solid}=kit;
  for(const [x,z] of [[-616,321],[-616,252],[-628,151],[-647,-219],[-284,442],[-284,10],[-286,-790]]) {
    transport(kit,x,z,x<-420?1:-1);
    for(const s of [-1,1])box(x-28,x+28,.03,.08,z+s*26,z+s*26+.32,yellow);
  }
  // 八角懸挑玻璃塔台；窗帶上緣外張、深簷遮日，與可摧毀的雷達目標分開。
  const cx=-291,cz=-334;
  const point=(i,y,r)=>[cx+Math.cos(i*Math.PI/4)*r,y,cz+Math.sin(i*Math.PI/4)*r];
  for(const [y,h,r,q,tint] of [[0,4,12,12,steel],[4,43,7,6,concrete],[43,48,6,11,concrete],
    [48,50,11,11,steel],[50,52,11,11,white],[52,58,10,12,glass],[58,59,13,13,white],[59,60,13,6,steel],[60,60,6,0,concrete]]){
    for(let i=0;i<8;i++)face(point(i,y,r),point(i,h,q),point(i+1,h,q),point(i+1,y,r),tint);
  }
  for(let i=0;i<8;i++)beam(point(i,52,10.1),point(i,58,12.1),.48,white);
  for(let i=0;i<6;i++)box(cx-.28,cx+.28,60+i*2,62+i*2,cz-.28,cz+.28,i%2?red:white);
  solid(cx-8,cx+8,cz-8,cz+8,60);
  // 跑道邊燈、距離牌與維修區高桿照明，全部共用一個幾何批次。
  for(const side of [-1,1]){
    const x=-420+side*47;
    for(let z=-825;z<=825;z+=25){
      box(x-.42,x+.42,0,.32,z-.42,z+.42,steel);
      box(x-.28,x+.28,.32,.65,z-.28,z+.28,Math.abs(z)>750?red:white);
      if(z%100===0)box(x+side*7-1.8,x+side*7+1.8,0,1.3,z-.26,z+.26,yellow);
    }
  }
  for(const x of [-659,-236])for(let z=-760;z<820;z+=140){
    if(x===-236&&Math.abs(z-300)<70)continue;
    box(x-.26,x+.26,0,23,z-.26,z+.26,steel);
    box(x-3,x+3,23,25,z-.46,z+.46,steel);
    for(let i=-2;i<=2;i++)box(x+i-.38,x+i+.38,23.24,24.76,z-.55,z+.55,white);
  }
  for(const z of [-770,-100,465]){
    const x=-818;
    for(let i=0;i<8;i++){
      const t=i*Math.PI/4;
      beam([x+Math.cos(t)*7,0,z+Math.sin(t)*7],[x,34,z],1.15,white);
    }
    for(let j=0;j<8;j++){
      const at=(i,k)=>[x+Math.cos(i*Math.PI/8)*12*Math.cos(k*Math.PI/8),36+12*Math.sin(k*Math.PI/8),z+Math.sin(i*Math.PI/8)*12*Math.cos(k*Math.PI/8)];
      for(let i=0;i<16;i++){
        const pts=[at(i,j-4),at(i,j-3),at(i+1,j-3),at(i+1,j-4)];
        if(j===7)pts.push(pts.shift(),pts.shift());
        face(...pts,white);
      }
    }
    solid(x-7,x+7,z-7,z+7,48);
  }
}

export function buildBayCrossing(world,group,structures,tools) {
  const route=world.fieldRoute,buildings=city(world,bayBlocks(route,structures),tools);
  const time=harbor(group),kit=detailKit(world,tools),{box,solid}=kit,trees=[],cars=[];
  const signs=[];
  japaneseScenery({...kit,sign:()=>signs.push(['神戸ポートタワー',264,6,53.2,Math.PI,10]),
    solid:b=>solid(b.x0,b.x1,b.z0,b.z1,102)},{tower:[264,66]});
  box(242,287,.04,.18,45,88,concrete);
  for(const [x,from,to] of [[600,-700,-270],[480,-295,110],[360,-175,120],[720,-570,225]]){
    for(let z=from;z<to;z+=18)for(const side of [-1,1]){
      const a=x+side*16;
      if(Math.abs(z-Math.round(z/120)*120)<24||routeDistance(a,z,route.pts)<12)continue;
      if(structures.some(o=>Math.hypot(o.x-a,o.z-z)<28))continue;
      if((z-from)%54===0){
        box(a-.13,a+.13,0,10,z-.13,z+.13,steel);
        box(Math.min(a,a-side*3),Math.max(a,a-side*3),9.8,10,z-.14,z+.14,steel);
        box(a-side*3-.62,a-side*3+.62,9.57,9.83,z-.27,z+.27,white);
      }else trees.push([a,z,.8+.12*Math.sin(a+z)]);
      if(side<0&&(z-from)%54===18)cars.push([a+4,z,Math.PI]);
    }
  }
  for(const [x,z,label] of [[585,-520,'神戸港 ・ 臨港道路'],[465,-90,'ポートタワー　↗'],[342,418,'東ふ頭　搬入口']]) {
    box(x-.19,x+.19,0,12,z-.19,z+.19,steel);
    box(x-6,x+6,11.5,12,z-.26,z+.26,steel);
    signs.push([label,x,11,z-.31,Math.PI,12]);
  }
  quay(kit);airbase(kit);kit.finish();
  const atlas=signAtlas(group,signs);
  return {buildings,time,yards:{trees,cars},dispose(){atlas?.dispose();}};
}
