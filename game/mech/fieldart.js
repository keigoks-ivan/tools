// 戶外場地的共用靜態幾何；換關時組裝，樹與岩塊以實例繪製。
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
const noise = new ImprovedNoise();
function colored(g, color, foliage = false) {
  if(g.index) g=g.toNonIndexed();
  const p=g.attributes.position,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++) {
    const shade=foliage ? 0.48+0.62*Math.min(1,p.getY(i)/10)+noise.noise(p.getX(i)*1.8,p.getY(i)*1.5,p.getZ(i)*1.8)*0.15 : 1;
    c.set(color.map(v=>v*shade),i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(c,3));
  g.setAttribute('leaf',new THREE.BufferAttribute(new Float32Array(p.count).fill(foliage?1:0),1));return g;
}
function branch(a,b,radius) {
  const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),d=end.clone().sub(start);
  // 把端蓋的三角形改放在枝幹中段，做出根張與分叉處的彎曲。
  const g=new THREE.CylinderGeometry(radius*.32,radius,d.length(),6,2,true),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const mid=i>=7&&i<14,base=i>=14&&a[1]===0;
    const scale=base?1.24+.15*Math.sin(i*2.094):mid?.86:1;
    p.setXYZ(i,p.getX(i)*scale+(mid?radius*.49:0),p.getY(i),p.getZ(i)*scale-(mid?radius*.31:0));
  }
  g.computeVertexNormals();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
  return colored(g.translate(...start.add(end).multiplyScalar(.5).toArray()),[.075,.052,.033]);
}
export function fieldTreeGeometry(pine = true, variant = 0, distant = false) {
  const lean=(variant-1)*.35, tall=variant===2?1.18:variant===1?.9:1;
  const parts=[branch([0,0,0],[lean,(pine?10.4:6.6)*tall,.15],.29)];
  const card=(pts,variant,tint=[.78,.83,.70])=>{
    const g=new THREE.BufferGeometry(),pos=[],uv=[],corners=[[0,0],[1,0],[1,1],[0,1]],x=(variant%2)*.5,y=variant<2?.5:0;
    for(const i of [0,1,2,0,2,3]){pos.push(...pts[i]);uv.push(x+.003+corners[i][0]*.494,y+.003+corners[i][1]*.494);}
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    for(let i=0;i<g.attributes.normal.count;i++){const n=new THREE.Vector3(pos[i*3]*.22,.85,pos[i*3+2]*.22).normalize();g.attributes.normal.setXYZ(i,n.x,n.y,n.z);}
    parts.push(colored(g,tint,true));
  };
  if(pine) {
    for(let level=0;level<8;level+=distant?2:1) {
      const y=(2.3+level*1.08)*tall,reach=(3.7-level*.39)*(variant===1?1.17:variant===2?.82:1);
      const branches=distant?6:9;
      for(let b=0;b<branches;b++) {
        const a=b/branches*Math.PI*2+level*.71+variant+.2*Math.sin(b*7.3+level),cs=Math.cos(a),sn=Math.sin(a),spread=reach*(.72+.3*Math.sin(b*4.1+level*2.7+variant));
        const pt=(d,side,h)=>[cs*d-sn*side+lean*y/11,y+h,sn*d+cs*side];
        const droop=-.48-spread*.21+.29*Math.sin(a*3),root=.80+.32*Math.sin(a*2.6+level);
        const tilt=.31*Math.cos(b*2.5+level);
        card([pt(-.19,-reach*.42,root+tilt),pt(-.19,reach*.42,root-tilt),
          pt(spread*1.18,reach*.5,droop+tilt),pt(spread*1.21,-reach*.5,droop-tilt)],(b+level)%2);
      }
    }
  } else {
    const wide=variant===1,reach=wide?3.55:variant===2?2.85:2.45;
    for(let i=0;i<10;i++) {
      // 十束枝葉分出高梢、偏冠與低枝；同樣的卡片數，不再堆成等半徑圓球。
      const a=i*2.399+variant+.32*Math.sin(i*4.7+variant),outer=i<7;
      const dist=(outer?reach:reach*.34)*(.78+.20*Math.sin(i*3.7+variant));
      const y=(outer?5.25+(i%3)*.86:8.05+(i-7)*.32)*tall;
      const x=Math.cos(a)*dist+lean+(wide?.72:.28),z=Math.sin(a)*dist*(wide?.78:1.05)+.26;
      const width=(outer?2.12:1.66)*(1+.17*Math.sin(i*5.1+variant)),rise=wide?1.46:1.86;
      const fork=(2.6+(i%4)*.64)*tall;
      const start=[lean*fork/(6.6*tall)+.095,fork,-.02];
      if(!distant||i%3===0)parts.push(branch(start,[x,y-.45,z],outer?.16:.10));
      const cards=distant?2:3;
      for(let axis=0;axis<cards;axis++) {
        const t=a+axis*Math.PI/cards+.17*Math.sin(i+axis),dx=Math.cos(t)*width,dz=Math.sin(t)*width;
        const lift=.28*Math.sin(i*2.3+axis),top=rise*(.85+.16*Math.sin(i+axis*3));
        const bend=axis===0?-.46:axis===1?.95:.42,bx=Math.cos(a)*bend,bz=Math.sin(a)*bend;
        card([[x-dx,y-.86+lift,z-dz],[x+dx,y-.86-lift,z+dz],
          [x+dx+bx,y+top-lift,z+dz+bz],[x-dx+bx,y+top+lift,z-dz+bz]],
          2+((i+variant+(axis===2?1:0))%3===0?0:1),[.95,.95,.82]);
      }
    }
  }
  // 枝幹與剪影葉片合在同一個網格，沿用實例繪製。
  const g=mergeVertices(mergeGeometries(parts)),p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,Math.max(0,p.getY(i)));
  g.computeBoundingSphere();return g;
}
// 岩塊：用十幾個隨機平面把球切成有稜有角的石頭，再加風化起伏。detail 3 給大石，1 給碎石
export function fieldRockGeometry(detail=3,seed=0) {
  const g=mergeVertices(new THREE.IcosahedronGeometry(1,detail).deleteAttribute('uv').deleteAttribute('normal')),p=g.attributes.position,cuts=[];
  for(let k=0;k<17;k++) {
    const a=k*2.39996+seed,y=1-2*(k+.5)/17,q=Math.sin(k*12.98+seed*7.1)*43758.5,f=q-Math.floor(q),w=Math.sqrt(1-y*y);
    cuts.push([Math.cos(a)*w,y,Math.sin(a)*w,.70+f*.30]);
  }
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let s=1.18;
    for(const [a,b,c,d] of cuts){const t=x*a+y*b+z*c;if(t>.01)s=Math.min(s,d/t);}
    s*=1+noise.noise(x*2.3,y*2.3+seed,z*2.3)*.10+(detail>1?noise.noise(x*6.5,y*6.5,z*6.5+seed)*.05:0);
    p.setXYZ(i,x*s,Math.max(0,(y*s+.86)*.62),z*s);
  }
  const uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){uv[i*2]=p.getX(i);uv[i*2+1]=p.getZ(i);}
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function fieldShrubGeometry() {
  const tree=fieldTreeGeometry(false,1),source=tree.toNonIndexed(),out=new THREE.BufferGeometry();
  // 保留枝葉卡片、去掉高樹幹，壓成貼地的灌木叢。
  for(const [key,a] of Object.entries(source.attributes)) {
    const values=[];
    for(let i=0;i<a.count;i++)if(source.attributes.leaf.getX(i)>.5)for(let k=0;k<a.itemSize;k++) {
      const v=a.array[i*a.itemSize+k];values.push(key==='position'&&k===1?Math.max(.05,(v-3.2)*.35):v);
    }
    out.setAttribute(key,new THREE.Float32BufferAttribute(values,a.itemSize));
  }
  tree.dispose();source.dispose();out.computeBoundingSphere();return out;
}

export function fieldArchitecture(S, profile, H, box, face, tank) {
  const {x0,x1,z0,z1}=S,w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2;
  const stone=profile==='badlands'?[.56,.49,.38,0,1]:[.48,.51,.49,0,1],metal=[.23,.28,.29,0,2],dark=[.065,.09,.10,0,4];
  const panel=[.53,.57,.55,0,2],rib=[.32,.36,.36,0,2];
  box(x0,x1,0,.9,z0,z1,stone);
  if(S.kind==='tower') {
    box(x0,x1,.9,5,z0,z1,stone);
    box(cx-4,cx+4,5,H-5,cz-4,cz+4,stone);
    box(cx-7,cx+7,H-5.4,H-4.8,cz-7,cz+7,metal);
    box(cx-6.5,cx+6.5,H-4.8,H-.9,cz-6.5,cz+6.5,dark);
    for(const side of [-1,1])for(let a=-6;a<=6;a+=3) {
      box(cx+a-.08,cx+a+.08,H-4.8,H-.9,cz+side*6.5-.1,cz+side*6.5+.1,metal);
      box(cx+side*6.5-.1,cx+side*6.5+.1,H-4.8,H-.9,cz+a-.08,cz+a+.08,metal);
    }
    box(cx-7.6,cx+7.6,H-.9,H,cz-7.6,cz+7.6,stone);
    box(cx-2,cx+2,.9,4.2,z1+.05,z1+.15,metal);
  } else if(profile==='fortress'||S.kind==='bunker') {
    // 斜收的混凝土掩體與厚屋簷，避免要塞仍像倉庫。
    box(x0+1.4,x1-1.4,.9,H-1.1,z0+1.2,z1-1.2,stone);
    face([x0,.9,z1],[x1,.9,z1],[x1-1.4,H-1.1,z1-1.2],[x0+1.4,H-1.1,z1-1.2],stone);
    face([x1,.9,z0],[x0,.9,z0],[x0+1.4,H-1.1,z0+1.2],[x1-1.4,H-1.1,z0+1.2],stone);
    box(x0-.5,x1+.5,H-1.1,H,z0-.5,z1+.5,stone);
    for(let x=x0+3;x<x1-2;x+=6)box(x,x+3.5,H*.57,H*.69,z1-1.13,z1-1.05,dark);
    box(cx-2.8,cx+2.8,0,H*.52,z1-1.04,z1-.94,metal);
  } else {
    const industrial=profile==='depot'&&S.kind!=='office',wall=industrial?H-3:H-2.5;
    box(x0,x1,.9,wall,z0,z1,S.kind==='office'?stone:panel);
    if(industrial) {
      for(let i=0;i<3;i++) {
        const a=z0+i*d/3,b=a+d/3;
        face([x0,wall,a],[x0,H,b],[x1,H,b],[x1,wall,a],metal);
        face([x0,H,b],[x0,wall,b],[x1,wall,b],[x1,H,b],dark);
      }
    } else {
      face([x0-.6,wall,z1+.6],[cx,H,z1+.6],[cx,H,z0-.6],[x0-.6,wall,z0-.6],metal);
      face([cx,H,z1+.6],[x1+.6,wall,z1+.6],[x1+.6,wall,z0-.6],[cx,H,z0-.6],metal);
      for(const z of [z0,z1]) {const pts=[[x0,wall,z],[x1,wall,z],[cx,H,z],[cx,H,z]];if(z===z0)pts.reverse();face(...pts,panel);}
    }
    for(let x=x0+4;x<x1-2;x+=6) {
      box(x-.13,x+.13,.9,wall,z1,z1+.32,rib);
      box(x-1.25,x+1.25,wall*.62,wall*.82,z1+.03,z1+.12,dark);
    }
    box(cx-w*.21,cx+w*.21,.15,wall*.56,z1+.1,z1+.24,metal);
    box(cx-w*.23,cx+w*.23,wall*.56,wall*.56+.25,z1,z1+2.4,rib);
    if(industrial) {
      for(let x=x0+3;x<x1-1;x+=8) {
        box(x,x+.25,.8,wall,z0-.35,z0,rib);
        box(x,x+5,wall-3,wall-1,z0-.1,z0-.02,dark);
      }
      tank(cx+w*.26,cz,H,2.2,3.8);
    }
  }
  // 卸貨月台、護欄、管線與配電櫃提供尺度，同樓體一起破壞。
  if(profile==='depot') {
    const wall=H-3;
    box(cx-w*.28,cx+w*.28,0,.75,z1+.3,z1+4,stone);
    for(let step=0;step<3;step++)box(cx+w*.28,cx+w*.28+1.4,0,.75-step*.2,z1+step*.6,z1+4,stone);
    for(const side of [-1,1]) {
      const x=cx+side*w*.38;
      box(x-1.1,x+1.1,0,2.8,z1+.7,z1+2.2,metal);
      box(x-1.25,x+1.25,2.8,3.05,z1+.5,z1+2.4,rib);
      for(let y=.5;y<2.5;y+=.3)box(x-.8,x+.8,y,y+.08,z1+2.21,z1+2.31,dark);
    }
    box(x0+2,x0+2.4,wall+.5,wall+1,z0+2,z1-2,metal);
    for(let z=z0+3;z<z1-1;z+=6)box(x0+1.7,x0+2.7,wall,wall+.6,z-.15,z+.15,rib);
    for(let x=cx-w*.26;x<cx+w*.26;x+=4) {box(x-.1,x+.1,.75,2.4,z1+3.7,z1+3.9,metal);box(x,x+3.8,2.2,2.32,z1+3.7,z1+3.9,metal);}
  }
  // 固定散熱百葉、排水管及檢修梯都寫入樓體區段，摧毀時一起消失。
  for(let y=H*.25;y<H*.55;y+=.45)box(x1+.03,x1+.14,y,y+.11,cz-2.5,cz+2.5,metal);
  for(let y=1;y<H-.8;y+=.65)box(x0+.7,x0+1.8,y,y+.09,z0-.32,z0-.16,metal);
  box(x0+.63,x0+.73,.5,H,z0-.34,z0-.2,metal);box(x0+1.77,x0+1.87,.5,H,z0-.34,z0-.2,metal);
}

// 把原圖的大葉片組成有主脈、側枝和透光孔隙的葉簇。仍共用一張 512 圖集。
export function canopyAtlas(image) {
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d'),w=image.width/2,h=image.height/2;
  ctx.drawImage(image,0,0,w*2,h,0,0,512,256);
  for(let k=0;k<2;k++) {
    ctx.save();ctx.translate(128+k*256,502);
    ctx.beginPath();ctx.rect(-125,-243,250,240);ctx.clip();
    for(let i=0;i<17;i++){
      const angle=(i%2?1:-1)*(.10+(i%6)*.184)+.14*Math.sin(i*5+k);
      const reach=(i<6?92:i<12?142:188)*(.87+.1*Math.cos(i*2+k));
      const x=Math.sin(angle)*reach*.77,y=-Math.cos(angle)*reach;
      ctx.strokeStyle='#533e26';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(0,0);
      ctx.quadraticCurveTo(x*.18,-52,x,y);ctx.stroke();
      ctx.save();ctx.translate(x,y);ctx.rotate(angle*.87);
      const size=92+19*Math.sin(i*4+k);
      ctx.drawImage(image,((i+k)%3? k:1-k)*w,h,w,h,-size*.5,-size*.76,size,size);
      ctx.restore();
    }
    ctx.restore();
  }
  return c;
}
export function fieldLeafMaterial(texture, depth = false) {
  const mat=depth ? new THREE.MeshDepthMaterial({map:texture,alphaTest:.42,side:THREE.DoubleSide,depthPacking:THREE.RGBADepthPacking})
    : new THREE.MeshStandardMaterial({map:texture,alphaTest:.42,side:THREE.DoubleSide,vertexColors:true,roughness:1});
  mat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float leaf; varying float vFieldLeaf; varying vec3 vFieldPoint;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFieldLeaf=leaf; vFieldPoint=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFieldLeaf; varying vec3 vFieldPoint;').replace('#include <map_fragment>','if(vFieldLeaf>.5){\n#include <map_fragment>\n}');
    if(!depth) sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nif(vFieldLeaf>.5) normal*=faceDirection;')
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float grain=dot(vFieldPoint.xz,vec2(92.,67.))+sin(vFieldPoint.y*3.+vFieldPoint.x*13.)*2.;
        float bark=sin(grain)*.18*(1.-smoothstep(.6,3.,fwidth(grain)));
        if(vFieldLeaf<.5) diffuseColor.rgb*=mix(.44,1.07,smoothstep(.0,1.45,vFieldPoint.y))+bark;`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float through=max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction));
          reflectedLight.indirectDiffuse+=vFieldLeaf*diffuseColor.rgb*directionalLights[0].color*
            (.028+.16*through*through)*vec3(1.,.93,.63);
        #endif`);
  };
  mat.customProgramCacheKey=()=> 'field-leaves-v3'; return mat;
}

export function fieldRadar(x,z,h,face,box,communications=false) {
  const metal=[.33,.38,.40,0,2],dish=[.65,.68,.66,0,2];
  const beam=(a,b,width=.12)=>{
    const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dir=B.clone().sub(A).normalize();
    const right=new THREE.Vector3().crossVectors(dir,Math.abs(dir.y)>.9?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0)).normalize().multiplyScalar(width/2);
    const up=new THREE.Vector3().crossVectors(dir,right).normalize().multiplyScalar(width/2);
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>right.clone().multiplyScalar(a).addScaledVector(up,b));
    for(let i=0;i<4;i++){const j=(i+1)%4;face(A.clone().add(corners[i]).toArray(),B.clone().add(corners[i]).toArray(),B.clone().add(corners[j]).toArray(),A.clone().add(corners[j]).toArray(),metal);}
  };
  if(communications) {
    const at=(sx,sz,y)=>[x+sx*(1.4-y*.05),h+y,z+sz*(1.4-y*.05)];
    for(const [sx,sz] of [[1,1],[-1,1],[-1,-1],[1,-1]])beam(at(sx,sz,0),at(sx,sz,19),.24);
    for(let y=0;y<18;y+=3)for(const [a,b] of [[[1,1],[-1,1]],[[-1,1],[-1,-1]],[[-1,-1],[1,-1]],[[1,-1],[1,1]]])beam(at(...a,y),at(...b,y+3));
    for(const sx of [-1,1]) {beam([x,h+15,z],[x+sx*3,h+15,z]);box(x+sx*3-.3,x+sx*3+.3,h+13,h+17,z-.3,z+.3,dish);}
  } else {
    box(x-.3,x+.3,h,h+8,z-.3,z+.3,metal);
    const center=[x,h+9,z+1];
    const pt=(r,a)=>[x+Math.cos(a)*r,h+9+Math.sin(a)*r,z+1+r*r/10];
    for(let i=0;i<16;i++) {
      const a=i/16*Math.PI*2,b=(i+1)/16*Math.PI*2;
      face(center,pt(2,a),pt(2,b),pt(2,b),dish);
      face(pt(2,a),pt(4.8,a),pt(4.8,b),pt(2,b),dish);
    }
    beam([x,h+9,z+1],[x,h+9,z+5],.14);
    for(const a of [0,Math.PI*2/3,Math.PI*4/3])beam(pt(4.8,a),[x,h+9,z+5],.08);
    box(x-.35,x+.35,h+8.7,h+9.3,z+4.9,z+5.6,metal);
  }
}

// 換場時畫一次：R 道路、G 設施整地、B 靜態接地遮蔽。共用單張貼圖，不增加逐幀通道。
export const FIELD_MASK = { x0:-1400, z0:-1400, w:2800, d:2800 };
// rect：遮罩涵蓋的世界範圍；長條場地沿長邊給更多像素
export function fieldGroundMask(route, structures, contacts, createCanvas = () => document.createElement('canvas'), profile = 'forest', rect = FIELD_MASK) {
  const long=rect!==FIELD_MASK,W=long?rect.w>rect.d?2048:512:512,H=long?rect.d>rect.w?2048:512:512,sx=W/rect.w,sz=H/rect.d,scale=Math.min(sx,sz),canvases=[];
  const point=(x,z)=>[(x-rect.x0)*sx,(rect.z0+rect.d-z)*sz];
  for(let channel=0;channel<3;channel++) {
    const c=createCanvas();c.width=W;c.height=H;const ctx=c.getContext('2d');ctx.fillStyle='black';ctx.fillRect(0,0,W,H);canvases.push(c);
    if(channel===0) {
      ctx.lineCap=ctx.lineJoin='round';
      for(const [width,gray] of [[38,45],[27,110],[18,225]]) {
        ctx.strokeStyle=`rgb(${gray},${gray},${gray})`;ctx.lineWidth=width;ctx.save();ctx.setTransform(sx,0,0,-sz,-rect.x0*sx,(rect.z0+rect.d)*sz);ctx.beginPath();
        route.pts.forEach(([x,z],i)=>{i?ctx.lineTo(x,z):ctx.moveTo(x,z);});ctx.stroke();ctx.restore();
      }
    } else if(channel===1) {
      for(const s of structures) {
        const [x,y]=point(s.x,s.z),w=s.width||(s.target?30:48),d=s.depth||34;
        const industrial=profile==='depot',padding=industrial?56:profile==='hillside'?8:24;
        for(let pad=padding;pad>=0;pad-=4){const gray=Math.round((industrial?255:180)*(1-pad/(padding+4)));ctx.fillStyle=`rgb(${gray},${gray},${gray})`;ctx.fillRect(x-(w/2+pad)*sx,y-(d/2+pad)*sz,(w+pad*2)*sx,(d+pad*2)*sz);}
      }
    } else {
      ctx.globalCompositeOperation='lighter';
      for(const o of contacts) {
        const [x,y]=point(o.x,o.z),rad=Math.max(5,o.r)*scale;
        const g=ctx.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,`rgba(255,255,255,${o.tree?.5:.7})`);g.addColorStop(.35,'rgba(255,255,255,.32)');g.addColorStop(1,'rgba(255,255,255,0)');
        ctx.fillStyle=g;ctx.fillRect(x-rad,y-rad,rad*2,rad*2);
      }
      for(const s of structures) {
        const [x,y]=point(s.x,s.z),w=s.width||(s.target?30:48),d=s.depth||34;
        for(const [pad,alpha] of [[10,.10],[5,.18],[1,.25]]) {ctx.fillStyle=`rgba(255,255,255,${alpha})`;ctx.fillRect(x-(w/2+pad)*sx,y-(d/2+pad)*sz,(w+pad*2)*sx,(d+pad*2)*sz);}
      }
    }
  }
  const out=createCanvas();out.width=W;out.height=H;const ctx=out.getContext('2d'),data=ctx.createImageData(W,H);
  const channels=canvases.map(c=>c.getContext('2d').getImageData(0,0,W,H).data);
  for(let i=0;i<data.data.length;i+=4){for(let c=0;c<3;c++)data.data[i+c]=channels[c][i];data.data[i+3]=255;}
  ctx.putImageData(data,0,0);return out;
}
