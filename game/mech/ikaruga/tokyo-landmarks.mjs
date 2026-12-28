// 東京的地標：晴空塔、東京鐵塔、彩虹大橋、國際展示場。
//   尺寸照真實比例，整體縮成遠景距離用的大小；每座一次合批，桁架是真的桿件，不是貼圖。
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const up=new THREE.Vector3(0,1,0),A=new THREE.Vector3(),B=new THREE.Vector3(),D=new THREE.Vector3(),Q=new THREE.Quaternion(),M=new THREE.Matrix4(),S=new THREE.Vector3();
const clamp=THREE.MathUtils.clamp,mix=THREE.MathUtils.lerp;

// 桿件集合：[起點, 終點, 粗細, 顏色]
class Truss {
  constructor(){this.m=[];this.c=[];}
  bar(a,b,w,color,d=w){
    A.set(...a);B.set(...b);D.subVectors(B,A);const L=D.length();if(L<.01)return;
    Q.setFromUnitVectors(up,D.divideScalar(L));
    this.m.push(M.compose(A.add(B).multiplyScalar(.5),Q,S.set(w,L,d)).clone());this.c.push(color);
  }
  box(x,y,z,w,h,d,color){this.m.push(M.compose(A.set(x,y,z),Q.identity(),S.set(w,h,d)).clone());this.c.push(color);}
  mesh(mat){
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),mat,this.m.length),c=new THREE.Color();
    this.m.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.setHex(this.c[i]));});
    return mesh;
  }
}
const paint=(geo,color)=>{
  const c=new THREE.Color(color),n=geo.attributes.position.count,a=new Float32Array(n*3);
  for(let i=0;i<n;i++)c.toArray(a,i*3);
  geo.setAttribute('color',new THREE.BufferAttribute(a,3));return geo.index?geo.toNonIndexed():geo;
};
const lathe=(pts,color,n=40)=>paint(new THREE.LatheGeometry(pts.map(([r,y])=>new THREE.Vector2(r,y)),n),color);
const slab=(x,y,z,w,h,d,color)=>paint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color);

// 塗裝：板縫、落塵與玻璃帶。藍色成分高的面當作玻璃
function skin(rough=.55,metal=.25){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:rough,metalness:metal,envMapIntensity:1});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTW;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvTW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vTW; float th(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float glassy=smoothstep(.015,.05,diffuseColor.b-diffuseColor.r); vec2 g=vec2(vTW.x+vTW.z,vTW.y)/vec2(3.4,4.1); float gp=max(fwidth(g.x),fwidth(g.y)); vec2 cell=floor(g), gf=fract(g);
        float seam=(1.-smoothstep(.02,.07+gp,min(min(gf.x,1.-gf.x),min(gf.y,1.-gf.y))))*(1.-smoothstep(.25,.9,gp));
        diffuseColor.rgb*=(.90+.16*th(cell)*(1.-smoothstep(.3,1.,gp)))*(1.-seam*mix(.22,.45,glassy));`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.10+.14*th(cell+3.),glassy);');
  };
  m.customProgramCacheKey=()=>'tokyo-landmark-v1';
  return m;
}
const steelMat=()=>new THREE.MeshStandardMaterial({roughness:.52,metalness:.30,envMapIntensity:1});

function put(group,name,parts,truss,x,z,scale,yaw){
  const root=new THREE.Group();root.name=name;root.position.set(x,0,z);root.scale.setScalar(scale);root.rotation.y=yaw;
  const own=o=>{o.userData.fieldGeometry=o.userData.fieldMaterial=o.userData.noAO=true;o.castShadow=false;o.frustumCulled=true;root.add(o);};
  if(parts.length){const g=mergeGeometries(parts);for(const p of parts)p.dispose();g.computeBoundingSphere();own(new THREE.Mesh(g,skin()));}
  if(truss.m.length){const m=truss.mesh(steelMat());m.computeBoundingSphere();own(m);}
  group.add(root);return root;
}

// 晴空塔 634 公尺：底部正三角、往上變成圓；外圍是一圈鋼管斜格，中間一根心柱
export function skytree(group,x,z,scale=.6,yaw=.4){
  const T=new Truss(),white=0xc9d3da,N=24;
  const radius=(y,a)=>{
    const t=clamp(y/300,0,1),r=mix(36,17.2,Math.pow(t,.72))*(y>300?mix(1,.78,clamp((y-300)/150,0,1)):1);
    const c=Math.cos(((a%(Math.PI*2/3))+Math.PI*2/3)%(Math.PI*2/3)-Math.PI/3);     // 三角形外框到中心的距離
    return mix(Math.min(r*1.18,r*.60/c),r,Math.pow(t,.9));
  };
  const at=(y,k)=>{const a=k/N*Math.PI*2,r=radius(y,a);return [Math.sin(a)*r,y,Math.cos(a)*r];};
  const Y=[];for(let y=0;y<344;y+=12.3)Y.push(y);
  Y.forEach((y,i)=>{
    const top=Y[i+1]??345;
    for(let k=0;k<N;k+=1){
      const even=(i+k)%2===0;
      if(k%2===0)T.bar(at(y,k),at(top,k),k%8===0?2.5:1.45,white);
      if(even)T.bar(at(y,k),at(top,k+1),.95,white);else T.bar(at(y,k+1),at(top,k),.95,white);
      if(i%2===0)T.bar(at(y,k),at(y,k+1),.9,white);
    }
  });
  for(let y=374;y<444;y+=11.6)for(let k=0;k<16;k++){
    const p=(yy,j)=>{const a=j/16*Math.PI*2,r=mix(12.8,11,(yy-374)/70);return [Math.sin(a)*r,yy,Math.cos(a)*r];};
    T.bar(p(y,k),p(y+11.6,k+(k%2?1:-1)),.8,white);T.bar(p(y,k),p(y,k+1),.7,white);if(k%2===0)T.bar(p(y,k),p(y+11.6,k),1.2,white);
  }
  // 天線桅杆外的維修環
  for(let y=500;y<628;y+=8)for(let k=0;k<8;k++){const a=k/8*6.283,b=(k+1)/8*6.283,r=y<560?4.6:3.6;T.bar([Math.sin(a)*r,y,Math.cos(a)*r],[Math.sin(b)*r,y,Math.cos(b)*r],.4,0xb8c2c8);}
  const glass=0x37505f,panel=0xc6d0d6;
  const parts=[
    lathe([[7.6,0],[7,345],[6.6,445]],0x8c989f,18),
    lathe([[15,338],[17.5,342],[24.5,350]],panel),lathe([[24.5,350],[25.6,358],[25.6,361]],glass),lathe([[25.6,361],[26.1,361.4],[26,364]],panel),lathe([[26,364],[25,371]],glass),lathe([[25,371],[22.6,375],[13,377]],panel),
    lathe([[11,436],[13.6,441],[18,447]],panel),lathe([[18,447],[18.9,451],[18.6,456]],glass),lathe([[18.6,456],[16,461],[10,464]],panel),
    lathe([[7.8,463],[7.2,497],[4.2,498]],0xb4bec4,18),lathe([[3.4,498],[3.1,560],[2.5,561],[2.3,626],[.5,634]],0xdde2e2,12),
    slab(0,6,0,92,12,58,0xa8adac),slab(0,13,0,96,2,62,0xc2c5c2),slab(66,17,8,46,34,40,0x3d5260),
  ];
  return put(group,'東京スカイツリー',parts,T,x,z,scale,yaw);
}

// 東京鐵塔 333 公尺：四隻腳的弧形桁架，國際橙與白色分段
export function tokyoTower(group,x,z,scale=.8,yaw=.5){
  const T=new Truss(),orange=0xc4401f,white=0xe3ddd2;
  const half=y=>y<150?mix(40,8.6,Math.pow(y/150,.56)):y<250?mix(8.2,4.1,(y-150)/100):mix(3.2,1.5,clamp((y-250)/50,0,1));
  const tone=y=>y<118?orange:y<152?orange:y<178?white:y<204?orange:y<230?white:y<254?orange:y<276?white:orange;
  const Y=[0,9,18,27,36,45,54,63,72,80,88,96,104,112,120,128,136,143,158,166,174,182,190,198,206,214,222,230,238,246,254,262,270,278,286,294,302];
  const legs=[[-1,-1],[1,-1],[1,1],[-1,1]];
  Y.slice(0,-1).forEach((y,i)=>{
    const n=Y[i+1],a=half(y),b=half(n),col=tone(y),thick=y<150?2.1-y*.0075:.75;
    legs.forEach(([sx,sz],k)=>{
      const [tx,tz]=legs[(k+1)%4],p=[sx*a,y,sz*a],q=[sx*b,n,sz*b],p2=[tx*a,y,tz*a],q2=[tx*b,n,tz*b];
      T.bar(p,q,thick,col);
      if(y<60){
        // 腳部：每隻腳自己是一座小桁架，中間是拱門
        const w=a*.30,v=b*.30,inx=sx*(a-w),inz=sz*(a-w),jx=sx*(b-v),jz=sz*(b-v);
        for(const [u0,w0,u1,w1] of [[inx,sz*a,jx,sz*b],[sx*a,inz,sx*b,jz],[inx,inz,jx,jz]])T.bar([u0,y,w0],[u1,n,w1],1.25,col);
        T.bar(p,[jx,n,sz*b],.62,col);T.bar([inx,y,sz*a],q,.62,col);T.bar(p,[sx*b,n,jz],.62,col);T.bar([sx*a,y,inz],q,.62,col);
        T.bar(p,[inx,y,sz*a],.6,col);T.bar(p,[sx*a,y,inz],.6,col);
      }else{T.bar(p,q2,thick*.46,col);T.bar(p2,q,thick*.46,col);T.bar(q,q2,thick*.5,col);
        const mid=[(q[0]+q2[0])/2,n,(q[2]+q2[2])/2];if(y<140)T.bar([(p[0]+p2[0])/2,y,(p[2]+p2[2])/2],mid,thick*.4,col);}
    });
  });
  legs.forEach(([sx,sz],k)=>{        // 腳與腳之間的拱
    const [tx,tz]=legs[(k+1)%4],a=half(60);let last=null;
    for(let i=0;i<=8;i++){const t=i/8,y=26+34*Math.sin(t*Math.PI),h=half(y)*.72,px=mix(sx,tx,t)*h+(sx===tx?sx*half(y)*.26:0),pz=mix(sz,tz,t)*h+(sz===tz?sz*half(y)*.26:0);if(last)T.bar(last,[px,y,pz],1.1,orange);last=[px,y,pz];}
    void a;
  });
  T.bar([0,300,0],[0,333,0],1.1,white);T.bar([0,300,0],[0,318,0],1.9,orange);
  for(const y of [306,312,318,324])for(const k of [0,1])T.bar([k?0:-2.2,y,k?-2.2:0],[k?0:2.2,y,k?2.2:0],.35,white);
  const parts=[
    slab(0,146.5,0,21,3,21,white),slab(0,150.2,0,22.4,4.6,22.4,0x394f5c),slab(0,153.1,0,23,1.3,23,white),slab(0,155.6,0,20,3.8,20,0x3b515e),slab(0,158,0,21,1.2,21,white),
    slab(0,249,0,10.4,2,10.4,white),slab(0,251.5,0,11,3,11,0x3b515e),slab(0,253.6,0,11.3,1.2,11.3,white),
    slab(0,8,0,46,16,34,0x9c8c7c),slab(0,16.6,0,48,1.4,36,0xb9b2a4),slab(0,75,0,3.6,146,3.6,0x8b3a24),
  ];
  return put(group,'東京タワー',parts,T,x,z,scale,yaw);
}

// 彩虹大橋：主跨 570 公尺、塔高 126 公尺，雙層橋面
export function rainbowBridge(group,x,z,scale=.72,yaw=0){
  const T=new Truss(),white=0xd5d8d5,grey=0xa9b0b1,span=285,side=114,deck=52,W=14.5;
  const parts=[];
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      T.bar([s*span,6,k*(W+3.2)],[s*span,126,k*(W-1.4)],7,white,6.2);
      for(const y of [20,40])T.bar([s*span+k*3.1,y,-W],[s*span+k*3.1,y+18,W],1.4,white);
    }
    T.box(s*span,119,0,7.4,8,W*2+2,white);T.box(s*span,84,0,6.2,6,W*2+3,white);T.box(s*span,46,0,6.8,5,W*2+7,white);
    parts.push(slab(s*span,2,0,26,15,W*2+20,0x9b9f98),slab(s*(span+side+9),24,0,22,60,W*2+8,0xa7a9a1));
  }
  const cable=(px)=>{const a=Math.abs(px);return a<=span?deck+9+(123-deck-9)*(a/span)**2:mix(123,deck+3,(a-span)/side);};
  for(const k of [-1,1]){
    let last=null;
    for(let px=-(span+side);px<=span+side;px+=9.5){
      const p=[px,cable(px),k*W];if(last)T.bar(last,p,1.5,white);last=p;
      if(Math.abs(Math.abs(px)-span)>6)T.bar(p,[px,deck+2,k*W],.36,grey);
    }
    // 橋面側邊的加勁桁架
    for(let px=-(span+side);px<span+side;px+=9.5){
      T.bar([px,deck+2,k*W],[px+9.5,deck-7,k*W],.7,white);T.bar([px,deck-7,k*W],[px,deck+2,k*W],.6,white);
    }
    T.bar([-(span+side),deck+2,k*W],[span+side,deck+2,k*W],1.5,white);T.bar([-(span+side),deck-7,k*W],[span+side,deck-7,k*W],1.5,white);
  }
  parts.push(slab(0,deck+1.4,0,(span+side)*2,1.6,W*2-1,0x5c6264),slab(0,deck-6.6,0,(span+side)*2,1.6,W*2-1,0x6a7072));
  // 兩端引道
  for(const s of [-1,1])for(let i=0;i<9;i++){
    const px=s*(span+side+30+i*46),y=deck-3-i*3.6;
    parts.push(slab(px,y,0,48,3.2,W*2-3,0x9aa09e));T.box(px,y/2,0,5,y,16,0xa6a9a3);
    for(const k of [-1,1])T.box(px,y+2.6,k*(W-2),48,1.8,.5,grey);
  }
  return put(group,'レインボーブリッジ',parts,T,x,z,scale,yaw);
}

// 國際展示場：四座倒金字塔架在四根大柱上，鈦板外皮
export function bigSight(group,x,z,scale=1,yaw=0){
  const T=new Truss(),parts=[],panel=0x8f9fa8,glass=0x2f4654;
  const wedge=(cx,cz)=>{
    const g=new THREE.CylinderGeometry(33.2,19.5,30,4,1).rotateY(Math.PI/4).translate(cx,43,cz);parts.push(paint(g,panel));
    parts.push(slab(cx,59.2,cz,47.6,2.6,47.6,0xb4bcbf),slab(cx,27.2,cz,28.4,2.2,28.4,0x6a777d));
    for(const a of [-1,1])for(const b of [-1,1])T.bar([cx+a*13.8,28,cz+b*13.8],[cx+a*23.5,58,cz+b*23.5],1.1,0xbdc6c9);
  };
  for(const a of [-1,1])for(const b of [-1,1]){wedge(a*24.3,b*24.3);parts.push(slab(a*24.3,13,b*24.3,13,27,13,0xb7bab4),slab(a*24.3,13,b*24.3+(b>0?6.7:-6.7),7,22,.6,glass));}
  parts.push(slab(0,30,0,97,1.8,97,0x9aa3a5),slab(0,3,0,112,6,104,0xaaa89d));
  for(const s of [-1,1]){
    parts.push(slab(s*138,11,18,136,22,150,0xb3b7b2),slab(s*138,8,-57.4,130,11,.8,glass));
    for(let i=0;i<5;i++)parts.push(paint(new THREE.CylinderGeometry(15,15,150,18,1,false,-Math.PI/2,Math.PI).rotateX(Math.PI/2).scale(.92,.36,1).translate(s*138+(i-2)*27.2,22,18),0xa6b0b3));
  }
  return put(group,'東京ビッグサイト',parts,T,x,z,scale,yaw);
}

// 各區看得到哪些地標：方位照實際地理，距離縮短
export function tokyoLandmarks(group,district){
  if(district==='lock'){skytree(group,-235,-1250,.86);tokyoTower(group,-1560,-330,.86);}
  if(district==='tsukuda'){skytree(group,520,-1420,.80);tokyoTower(group,-1240,-430,.92,.2);}
  if(district==='toyosu'){tokyoTower(group,-1330,-760,.92,.3);skytree(group,430,-1750,.80);rainbowBridge(group,-760,980,.72,.62);}
  if(district==='rail'){skytree(group,-620,-1900,.74);rainbowBridge(group,-1500,560,.7,1.1);}
  if(district==='wakasu')skytree(group,-760,-2100,.76);
  if(district==='aomi'){rainbowBridge(group,-620,-1240,.86,-.22);tokyoTower(group,-1180,-1760,1.02,.3);bigSight(group,700,-900,1.05,-.35);}
}
