// 秋季神戶共用枝葉：程式生成 512 圖集，沒有下載、粒子、風場或額外照明。
import * as THREE from 'three';
import { fieldLeafMaterial } from './fieldart.js';
import { streetTreeGeometry, streetTreeMaterials } from './street-trees.mjs';

const palettes = [['#c14b29','#e7a044','#d8ba50','#7c8b47'],['#ae3c29','#d57835','#e1bd58','#748549']];
const siteNoise=(x,z,salt=0)=>{const n=Math.sin(x*12.9898+z*78.233+salt*37.719)*43758.5453;return n-Math.floor(n);};
export function autumnTreeTint(x,z,target=new THREE.Color()) {
  const patch=siteNoise(Math.floor(x/64),Math.floor(z/64),4),light=.88+siteNoise(x,z,8)*.20;
  const tone=patch<.28?[.79,1,.77]:patch<.64?[1,1,.80]:[1,.83,.72];
  return target.setRGB(tone[0]*light,tone[1]*light,tone[2]*light);
}
function maple(ctx,x,y,size,angle,color) {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle=color;ctx.beginPath();
  const outline=[[-.09,.48],[-.48,.27],[-.30,.08],[-.62,-.23],[-.27,-.18],[-.32,-.64],[-.09,-.40],[0,-.87],[.10,-.4],[.32,-.64],[.27,-.18],[.62,-.23],[.30,.08],[.48,.27],[.09,.48]];
  outline.forEach(([a,b],i)=>i?ctx.lineTo(a*size,b*size):ctx.moveTo(a*size,b*size));ctx.closePath();ctx.fill();
  if(size>9){ctx.strokeStyle='rgba(76,42,20,.32)';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(0,size*.52);ctx.lineTo(0,-size*.7);ctx.stroke();}
  ctx.restore();
}
let shared = null;
let canopy = null;
// 遠山林冠的高度、樹種與明暗共用一張 512 圖；樹冠約五公尺，不增加遠樹模型。
export function forestCanopy() {
  if(canopy)return canopy;
  const S=512,px=new Uint8Array(S*S*4),radii=[],random=(()=>{let seed=527;return()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);})();
  for(let i=0;i<640;i++) {
    const cx=random()*S,cy=random()*S,r=8+random()*12;
    const patch=.5+.22*Math.sin(cx/51+Math.sin(cy/79))+.19*Math.cos(cy/63-cx/108);
    radii.push([cx,cy,r*(.72+random()*.48),r*(.72+random()*.55),45+patch*185,112+random()*130]);
  }
  for(const [cx,cy,rx,ry,species,tone]of radii)for(let y=Math.floor(cy-ry);y<=cy+ry;y++)for(let x=Math.floor(cx-rx);x<=cx+rx;x++) {
    const d=((x-cx)/rx)**2+((y-cy)/ry)**2;if(d>=1)continue;
    const k=(((y+S)%S)*S+(x+S)%S)*4,h=44+Math.sqrt(1-d)*190;
    if(h>px[k]){px[k]=h;px[k+1]=species;px[k+2]=tone;}
  }
  for(let i=0;i<px.length;i+=4){if(!px[i]){px[i]=32;px[i+1]=100;px[i+2]=120;}px[i+3]=255;}
  canopy=new THREE.DataTexture(px,S,S);canopy.name='kobe-forest-canopy';canopy.wrapS=canopy.wrapT=THREE.RepeatWrapping;
  canopy.magFilter=THREE.LinearFilter;canopy.minFilter=THREE.LinearMipmapLinearFilter;canopy.generateMipmaps=true;canopy.anisotropy=4;canopy.needsUpdate=true;return canopy;
}
export function autumnFoliage() {
  if(shared)return shared;
  if(typeof document==='undefined')return {material:fieldLeafMaterial(null),depth:fieldLeafMaterial(null,true)};
  const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');
  let seed=173;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  // 上半圖集保留松針、細草與山茶花小叢；落葉獨立放在右上，不與樹冠共用巨大葉片。
  ctx.strokeStyle='#665039';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(14,100);ctx.lineTo(235,31);ctx.stroke();
  for(let i=0;i<22;i++) {
    const x=30+i*9,y=95-i*2.8,side=i%2?-1:1,tx=x+13,ty=y+side*(16+random()*13);
    ctx.strokeStyle='#6b5238';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();
    for(let k=0;k<12;k++) {
      const t=k/12,px=x+(tx-x)*t,py=y+(ty-y)*t;
      ctx.strokeStyle=k%3?'#587044':'#7c8852';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+7+random()*9,py+side*(7+random()*7));ctx.stroke();
    }
  }
  for(let i=0;i<20;i++) {
    const x=11+random()*103,end=134+random()*81;
    ctx.strokeStyle=i%4?'#6c7949':'#ab9f70';ctx.lineWidth=1+random();ctx.beginPath();ctx.moveTo(64,250);ctx.quadraticCurveTo(x,190,x+(x-64)*.17,end);ctx.stroke();
    if(i%5===0){ctx.strokeStyle='#c4b994';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,end+15);ctx.lineTo(x+(x-64)*.17,end);ctx.stroke();}
  }
  for(let i=0;i<32;i++) {
    const x=147+random()*93,y=147+random()*86;
    ctx.save();ctx.translate(x,y);ctx.rotate(random()*6.28);ctx.fillStyle=i%3?'#506343':'#79824b';ctx.beginPath();ctx.ellipse(0,0,7+random()*3,3+random()*2,0,0,6.28);ctx.fill();ctx.restore();
  }
  for(const [x,y]of [[166,167],[209,190],[186,222]]) {
    for(let k=0;k<5;k++){const a=k/5*Math.PI*2;ctx.fillStyle=k%2?'#d2bcb6':'#eee2d5';ctx.beginPath();ctx.ellipse(x+Math.cos(a)*5,y+Math.sin(a)*5,5,3,a,0,6.28);ctx.fill();}
    ctx.fillStyle='#c5a55d';ctx.beginPath();ctx.arc(x,y,2.2,0,6.28);ctx.fill();
  }
  for(let i=0;i<6;i++)maple(ctx,256+52+i%3*73,72+Math.floor(i/3)*105,42+random()*18,random()*6.28,palettes[0][i%4]);
  for(let tile=2;tile<4;tile++) {
    const ox=tile%2*256,oy=Math.floor(tile/2)*256;
    ctx.save();ctx.beginPath();ctx.rect(ox+3,oy+3,250,250);ctx.clip();
    ctx.translate(ox+128,oy+247);
    const colors=tile===3?['#766020','#ad7929','#cca13e','#eaba45','#f9d678']:['#762e1d','#9b3921','#bd4c20','#e3742d','#f5a345'];
    // 每一束葉片沿本枝長出小側枝，枝端留出不等的間隔。
    for(let j=0;j<12;j++){
      const a=(j%2?-1:1)*(.06+(j%6)*.21)+.13*(random()-.5),r=(j<6?118:206)*(1-.31*Math.abs(a))*(.88+random()*.19);
      const x=Math.sin(a)*r,y=-Math.cos(a)*r;
      ctx.strokeStyle='#644127';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(0,0);
      ctx.quadraticCurveTo(x*.23,y*.78,x,y);ctx.stroke();
      for(let b=0;b<8;b++){
        const t=.46+.075*b,u=t*(.46+.54*t)*x,v=t*(1.56-.56*t)*y;
        const angle=a+(b%2?1:-1)*(.5+random()),len=14+random()*27;
        const tx=u+Math.sin(angle)*len,ty=v-Math.cos(angle)*len;
        ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(tx,ty);ctx.stroke();
        for(let i=0;i<10;i++){
          const f=random(),px=u+(tx-u)*f+(random()-.5)*28,py=v+(ty-v)*f+(random()-.5)*26;
          const tone=Math.min(4,Math.floor(random()*2.25+f*.83+(j>=6?1:0)+b*.107));
          maple(ctx,px,py,6+random()*8,angle+random()*3,colors[tone]);
        }
      }
    }
    ctx.restore();
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;map.name='kobe-autumn-leaves';map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
  shared={map,material:fieldLeafMaterial(map),depth:fieldLeafMaterial(map,true)};
  shared.material.alphaTest=shared.depth.alphaTest=.38;
  return shared;
}

// 神戶秋季花槽與庭園：芒草細葉、疏花穗、山茶花灌木，使用既有啞光桶的6號表面。
// sites的ground是土面高度；全為靜態小面，不新增材質、碰撞、燈光或逐幀更新。
export function gardenPlanting(out,{sites=[]}={}) {
  let faces=0,plants=0;
  const emit=(pts,col)=>{out.face(...pts,col);out.face(...[...pts].reverse(),col);faces+=2;};
  for(const site of sites) {
    const {x,z,ry=0,ground=0,length=1.8,width=.44,height=.38,kind='mixed'}=site;
    if(length<=0||width<=0||height<=0)continue;
    const P=(u,y,v)=>[x+u*Math.cos(ry)+v*Math.sin(ry),ground+y,z-u*Math.sin(ry)+v*Math.cos(ry)];
    const count=Math.min(10,Math.max(3,Math.ceil(length*width*1.35))),cols=Math.min(count,Math.max(1,Math.ceil(Math.sqrt(count*length/width)))),rows=Math.ceil(count/cols),radius=Math.min(.24,width*.34,length*.12);
    for(let i=0;i<count;i++) {
      const seed=x*.07+z*.11+i*4.73,u=-length/2+radius+(length-radius*2)*((i%cols)+.18+siteNoise(seed,z,1)*.64)/cols;
      const v=-width/2+radius+(width-radius*2)*(Math.floor(i/cols)+.18+siteNoise(x,seed,2)*.64)/rows,H=height*(.54+siteNoise(seed,z,3)*.42),angle=siteNoise(x,seed,4)*Math.PI*2;
      const grass=kind==='grass'||kind!=='shrub'&&i%3!==1,green=[.27,.36,.18,0,6],straw=[.52,.48,.29,0,6];plants++;
      if(grass) {
        for(let blade=0;blade<6;blade++) {
          const a=angle+blade*2.399,reach=radius*(.56+siteNoise(seed,blade,5)*.40),h=H*(.59+siteNoise(blade,seed,6)*.39),r=.012+siteNoise(seed,blade,7)*.008;
          const at=(t,side)=>P(u+Math.cos(a)*reach*t*t-Math.sin(a)*r*side*(1-t*.84),h*t,v+Math.sin(a)*reach*t*t+Math.cos(a)*r*side*(1-t*.84));
          const tint=blade%4===0?straw:green;
          for(let segment=0;segment<2;segment++){const a0=segment/2,a1=(segment+1)/2;emit([at(a0,-1),at(a0,1),at(a1,1),at(a1,-1)],tint);}
        }
        if(i%3===0) {
          const dx=Math.cos(angle)*radius*.55,dz=Math.sin(angle)*radius*.55;
          emit([P(u-.006,0,v),P(u+.006,0,v),P(u+dx+.004,H*1.14,v+dz),P(u+dx-.004,H*1.14,v+dz)],straw);
          for(let k=0;k<4;k++) {
            const a=angle+k*2.4,c=[u+dx,H*(.85+k*.07),v+dz],r=.025+k*.002;
            emit([P(c[0],c[1],c[2]),P(c[0]+Math.cos(a)*r,c[1]+.04,c[2]+Math.sin(a)*r),P(c[0]+Math.cos(a+.9)*r,c[1]+.055,c[2]+Math.sin(a+.9)*r),P(c[0],c[1],c[2])],[.63,.59,.43,0,6]);
          }
        }
      } else {
        for(let stem=0;stem<3;stem++) {
          const a=angle+stem*2.1,dx=Math.cos(a)*radius*.59,dz=Math.sin(a)*radius*.59,top=H*(.66+stem*.14);
          emit([P(u-.009,0,v),P(u+.009,0,v),P(u+dx+.005,top,v+dz),P(u+dx-.005,top,v+dz)],[.20,.25,.14,0,6]);
          for(let k=0;k<3;k++) {
            const t=.4+k*.24,side=k%2?-1:1,c=[u+dx*t,top*t,v+dz*t],w=radius*.23,tip=[c[0]+Math.cos(a+side*.8)*radius*.40,c[1]+.025,c[2]+Math.sin(a+side*.8)*radius*.40];
            emit([P(c[0],c[1],c[2]),P((c[0]+tip[0])/2-Math.sin(a)*w,c[1]+.016,(c[2]+tip[2])/2+Math.cos(a)*w),P(...tip),P((c[0]+tip[0])/2+Math.sin(a)*w,c[1]-.006,(c[2]+tip[2])/2-Math.cos(a)*w)],
              k===2&&i%4===1?[.45,.28,.17,0,6]:stem%2?[.31,.39,.21,0,6]:green);
          }
        }
        if(i%2===1)for(let petal=0;petal<5;petal++) {
          const a=angle+petal/5*Math.PI*2,r=Math.min(.042,radius*.28),y=H*.87;
          emit([P(u,y,v),P(u+Math.cos(a)*r,y+.012,v+Math.sin(a)*r),P(u+Math.cos(a+.7)*r,y+.02,v+Math.sin(a+.7)*r),P(u,y,v)],[.77,.65,.61,0,6]);
        }
      }
    }
  }
  return {plants,triangles:faces*2};
}

// 固定位置、兩個實例批次；不參與 AI、碰撞或每幀更新。
// 樹旁最近的牆：x、z 兩個方向各一面，回傳帶方向的距離（0＝沒有）。只看高過人頭、有寬度的碰撞盒
export function wallsBeside(solid, x, y, z, reach = 4.6) {
  const out = [0, 0];
  for (const b of solid.near(x, z, reach, [])) {
    if (b.ramp || b.y1 < y + 2.6 || b.y0 > y + 5 || x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) continue;
    const dx = b.x0 > x ? b.x0 - x : b.x1 < x ? b.x1 - x : 0, dz = b.z0 > z ? b.z0 - z : b.z1 < z ? b.z1 - z : 0;
    // 斜對角的牆算在比較遠的那一軸，另一側的枝葉保持原樣
    const k = Math.abs(dx) >= Math.abs(dz) ? 0 : 1, d = k ? dz : dx, wide = k ? b.x1 - b.x0 : b.z1 - b.z0;
    if (wide < 1.2 || Math.abs(d) > reach || Math.abs(d) < .3) continue;
    if (!out[k] || Math.abs(d) < Math.abs(out[k])) out[k] = d;
  }
  return out;
}
export function buildAutumnTrees(scene, points, height = () => 0, { light = false, solid = null } = {}) {
  const {material}=autumnFoliage(),trees=streetTreeMaterials(),meshes=[],dummy=new THREE.Object3D();
  for(let variant=0;variant<2;variant++) {
    const sites=points.filter((p,i)=>i%2===variant);if(!sites.length)continue;
    const mesh=new THREE.InstancedMesh(streetTreeGeometry(variant,light),trees.material,sites.length);
    if(solid) {
      mesh.geometry=mesh.geometry.clone();
      mesh.geometry.setAttribute('treeWall',new THREE.InstancedBufferAttribute(new Float32Array(sites.flatMap(([x,z])=>wallsBeside(solid,x,height(x,z),z))),2));
    }
    mesh.name='kobe-autumn-trees';mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=trees.depth;mesh.userData.noAO=true;
    sites.forEach(([x,z,scale=.7],i)=>{
      const spread=.86+siteNoise(x,z,1)*.29,tall=.82+siteNoise(x,z,2)*.34;
      dummy.position.set(x,height(x,z)-.04,z);dummy.rotation.set(0,siteNoise(x,z,3)*Math.PI*2,0);
      dummy.scale.set(scale*spread,scale*tall,scale*(.84+siteNoise(x,z,5)*.28));dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,autumnTreeTint(x,z));
    });
    mesh.computeBoundingSphere();scene.add(mesh);meshes.push(mesh);
  }
  // 零動畫落葉：葉片沿樹穴與路緣堆積，單一小網格；沒有每片葉子的物件。
  const pos=[],uv=[],col=[],normal=[];
  points.forEach(([x,z,scale=.7],i)=>{
    const wind=siteNoise(x,z,11)*Math.PI*2;
    for(let k=0;k<16;k++) {
      const group=Math.floor(k/6),a=wind+group*1.37,r=(.64+group*.47)*scale;
      const along=(siteNoise(x+k,z,12)-.5)*.72*scale,across=(siteNoise(x,z+k,13)-.5)*.38*scale;
      const cx=x+Math.cos(a)*(r+along)-Math.sin(a)*across,cz=z+Math.sin(a)*(r+along)+Math.cos(a)*across;
      const size=(.23+siteNoise(x+k,z-k,14)*.19)*scale,turn=siteNoise(x-k,z+k,15)*Math.PI*2,cs=Math.cos(turn),sn=Math.sin(turn);
      const pts=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([dx,dz])=>{
        const px=cx+(dx*cs-dz*sn)*size,pz=cz+(dx*sn+dz*cs)*size;return [px,height(px,pz)+.022+k*.0001,pz];
      }),u=.5,v=.5;
      for(const n of [0,1,2,0,2,3]) {
        pos.push(...pts[n]);normal.push(0,1,0);uv.push(u+.003+(n===1||n===2?.494:0),v+.003+(n>=2?.494:0));col.push(.78,.74,.60);
      }
    }
  });
  if(pos.length) {
    const g=new THREE.BufferGeometry();
    for(const [name,array,size] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['color',col,3]])g.setAttribute(name,new THREE.Float32BufferAttribute(array,size));
    g.setAttribute('leaf',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3).fill(1),1));
    const leaves=new THREE.Mesh(g,material);leaves.name='kobe-autumn-litter';leaves.position.y=.008;leaves.receiveShadow=true;leaves.userData.noAO=true;scene.add(leaves);meshes.push(leaves);
  }
  return {meshes,count:points.length};
}
