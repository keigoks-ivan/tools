import { atlasLook, roadLook, trimLook, paveMask } from '../side-look.mjs?v=2';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {streetside} from './streetside.mjs';
import {marketCourt,cityPlaza,parkScooters} from './streets.mjs';
import {buildInland} from './inland-art.mjs';
import {buildXinyi,installReplyLights} from './xinyi.mjs';
import {channelsAt,buildGuandu} from './rivers.mjs';
import {buildTaipei101,TAIPEI_101} from './landmark.mjs';
import {carGeometry} from '../env.js';
import {fieldTreeGeometry} from '../fieldart.js';
import {instancedCarMaterial} from '../car-material.js';

// 三張立面圖集各格的窗：n 欄列、r 窗框範圍（一格窗內 0–1，左下起算）、glass 整面玻璃、none 沒有窗、dark 比這暗才算玻璃
const FACES={
  arcade:[{n:[2,1],r:[.18,.27,.82,.74]},{n:[3,1],r:[.08,.26,.92,.78]},{n:[1,1],r:[.18,.34,.82,.82],dark:.09},{n:[2,1],r:[.06,.05,.94,.8],dark:.03},{none:true},{n:[3,3],glass:true}],
  xinyi:[{n:[4,1],r:[.04,.08,.96,.58],dark:.05},{n:[4,2],r:[.2,.1,.86,.84],dark:.10},{n:[4,2],r:[.14,.14,.9,.82],dark:.09},{n:[4,2],glass:true},{n:[4,2],glass:true},{n:[3,2],r:[.1,.12,.94,.88],dark:.10}],
  heritage:[{n:[2,1],r:[.2,.2,.84,.86],dark:.09},{n:[2,1],r:[.16,.3,.84,.7],dark:.10},{none:true},{n:[2,1],r:[.22,.22,.84,.84],dark:.12},{none:true},{none:true}],
};
const WHITE = [1,1,1], uv = [[0,0],[1,0],[1,1],[0,1]];
const names = ['茶行','永安布莊','南北貨','蔘藥行','河濱步道','碼頭','信義商圈','連通空橋','淡水河','基隆河','關渡碼頭','河濱自行車道','迪化街','大稻埕','信義路','台北101'];
function signs(labels=names,commercial=false) {
  const c=document.createElement('canvas'); c.width=1024; c.height=512;
  const ctx=c.getContext('2d');
  labels.forEach((name,i)=>{
    const x=(i%4)*256, y=(i>>2)*128;
    ctx.fillStyle=['#593a2c','#294546','#733c30','#303c34','#315658','#334b61','#384952','#485256'][i%8];
    ctx.fillRect(x,y,256,128);ctx.strokeStyle='#c3ab78';ctx.lineWidth=2;ctx.strokeRect(x+7,y+7,242,114);
    if(commercial&&i>=7&&i<=9){
      const hue=['#173b47','#6b3b3c','#496454'][i-7];
      const tone=ctx.createLinearGradient(x,y,x+256,y+128);
      tone.addColorStop(0,hue);tone.addColorStop(1,'#d5b692');
      ctx.fillStyle=tone;ctx.fillRect(x,y,256,128);
      ctx.save();ctx.beginPath();ctx.rect(x,y,256,128);ctx.clip();
      ctx.strokeStyle='#edcf9b';ctx.lineWidth=3;
      for(let k=0;k<6;k++){ctx.beginPath();ctx.ellipse(x+174,y+53,26+k*3,41+k*4,-.46,0,Math.PI*2);ctx.stroke();}
      ctx.restore();ctx.fillStyle='#fbede1';ctx.textAlign='left';ctx.textBaseline='middle';
      ctx.font='600 35px "PingFang TC",serif';ctx.fillText(name,x+15,y+67,112);
      return;
    }
    ctx.fillStyle='#f1e8ce';ctx.font='600 47px "PingFang TC","Noto Serif TC",serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,x+128,y+66,222);
  });
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;return map;
}
function tile(index,cols=3) {
  const rows=cols===4?4:2,x=index%cols/cols,y=1-(Math.floor(index/cols)+1)/rows,g=.003;
  return [[x+g,y+g],[x+1/cols-g,y+g],[x+1/cols-g,y+1/rows-g],[x+g,y+1/rows-g]];
}
function paint(hex) {return new THREE.Color(hex).toArray();}
function lit(options) {return new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,...options});}
export async function prepareDistrict(A,heightSource) {
  const loader=new THREE.TextureLoader();
  const [map,bank,basinColor]=await Promise.all(['facades.webp','bank.webp','basin-color.webp'].map(name=>loader.loadAsync(new URL(name,import.meta.url).href)));
  basinColor.colorSpace=THREE.SRGBColorSpace;basinColor.anisotropy=4;
  bank.colorSpace=THREE.SRGBColorSpace;bank.wrapS=THREE.MirroredRepeatWrapping;bank.repeat.x=6;bank.anisotropy=4;
  const backdrop=new THREE.MeshBasicMaterial({map:bank,side:THREE.BackSide,alphaTest:.18,color:0xdddcd2});
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const sharedMaterials={
    face:atlasLook(lit({map}),A,FACES.arcade,'arcade'), trim:trimLook(lit({roughnessMap:A.wearM}),A),
    signs:lit({map:signs()}), glass:atlasLook(lit({map}),A,FACES.arcade,'arcade'),
    road:roadLook(lit({map:A.asphD,normalMap:A.asphN,normalScale:new THREE.Vector2(.5,.5)}),A,{lots:.03}),
    stone:lit({map:A.rockD,normalMap:A.rockN,normalScale:new THREE.Vector2(.22,.22)}),
    water:lit({color:0x466d68,metalness:.22,roughness:.39,normalMap:A.asphN,normalScale:new THREE.Vector2(.11,.05)}),

  };
  sharedMaterials.water.onBeforeCompile=s=>{
    s.uniforms.riverClock={value:0};sharedMaterials.water.userData.clock=s.uniforms.riverClock;
    s.fragmentShader='uniform float riverClock;\n'+s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 current=vNormalMapUv*vec2(.58,2.1);
        vec2 chop=texture2D(normalMap,current+riverClock*vec2(-.41,.13)).rg-.5;
        vec2 eddy=texture2D(normalMap,vec2(current.y*.59,-current.x)+riverClock*vec2(.16,-.37)+.35*chop).rg-.5;
        float breakers=smoothstep(.082,.21,chop.y+eddy.x);
        diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.79,.85,.83),vec3(.15,.28,.28),breakers*.43);
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal.xy+=vec2(.11,.22)*(chop+eddy)+vec2(.015,.009)*sin(vNormalMapUv.y*7.+riverClock*2.1+sin(vNormalMapUv.x*.81));
        normal=normalize(normal);
      `);
  };
  let xinyiMaterials;
  function commercialMaterials(){
    if(xinyiMaterials)return xinyiMaterials;
    const face=atlasLook(lit({map}),A,FACES.xinyi,'xinyi'),glass=atlasLook(lit({map}),A,FACES.xinyi,'xinyi');
    const labels=['香堤大道','世貿一館','台北101／世貿','松高路','松壽路','市府路','信義商圈','秋日展','光之間','設計季',...names.slice(10)];
    xinyiMaterials={...sharedMaterials,face,glass,signs:lit({map:signs(labels,true)})};
    loader.load(new URL('./xinyi-facades.webp',import.meta.url).href,texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
      face.map=glass.map=texture;
    });
    return xinyiMaterials;
  }
  let heritage;
  function heritageMaterials(){
    if(!heritage){
      const face=atlasLook(lit({map}),A,FACES.heritage,'heritage');
      heritage={...sharedMaterials,face,trim:trimLook(lit({roughnessMap:A.wearM}),A,{town:false}),road:roadLook(lit({map:A.asphD,normalMap:A.asphN,normalScale:new THREE.Vector2(.5,.5)}),A),signs:lit({map:signs([
        '北投溪','北投公園','溫泉博物館','上游步道','松山文創園區','一號倉庫','鍋爐房','生態景觀池',
        '擎天崗','金包里大路','中央步道','草原步道'
      ])})};
      loader.load(new URL('./heritage.webp',import.meta.url).href,t=>{
        t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;face.map=t;
      });
    }
    return heritage;
  }
  const carFinish=instancedCarMaterial(A.wearM);
  let grove;
  return (w,group,{bucket,box,put})=>{
    const district=w.fieldRoute.district, river=district==='river', city=district==='skyline';
    const inland=['beitou','songyan','grassland'].includes(district);
    const materials=city?commercialMaterials():inland?heritageMaterials():sharedMaterials;
    w.terrainMesh.material.userData.setBasinView(district,basinColor);
    w.bearingOffset=city?180:0;
    w.scenicPoints=heightSource.peaks(district);
    const landmark=(name,x,y,z)=>w.scenicPoints.push({name,p:new THREE.Vector3(x,y,z)});
    if(river){landmark('關渡大橋',481,54,275);landmark('基隆河匯流口',-498,4,178);}
    if(city)landmark('台北 101',TAIPEI_101.x,TAIPEI_101.height,TAIPEI_101.z);
    const B=Object.fromEntries(Object.keys(materials).map(k=>[k,bucket()]));
    const records=[],count=b=>b.p.length/3;
    if(!inland || district==='songyan'){
      const horizon=new THREE.Mesh(new THREE.CylinderGeometry(1610,1610,130,80,1,true),backdrop);
      horizon.position.y=61;horizon.rotation.y=river?.38:city?2.16:.73;horizon.userData.fieldGeometry=true;
      group.add(horizon);
    }
    let seed=river?175:city?839:47;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const stone=paint(0xa79a86), light=paint(0xcbbca2), metal=paint(0x525951),dark=paint(0x323c3d), stripe=paint(0xdbba69);
    const block=(b,x,y,z,sx,sy,sz,c)=>box(b,x-sx/2,x+sx/2,y,y+sy,z-sz/2,z+sz/2,c);
    const piece=(...args)=>block(B.trim,...args);
    function quad(b,points,coords,color=WHITE){
      const a=new THREE.Vector3(...points[0]),n=new THREE.Vector3(...points[1]).sub(a).cross(new THREE.Vector3(...points[2]).sub(a)).normalize().toArray();
      b.quad(...points,n,coords,color);
    }
    function front(b,x,z,width,low,high,side,index,cols=3,tint=WHITE){
      quad(b,[[x,low,z+side*width/2],[x,low,z-side*width/2],[x,high,z-side*width/2],[x,high,z+side*width/2]],tile(index,cols),tint);
    }
    // 哪些樓在燒：由座標決定，不抽亂數。live 1 還在燒、-1 已經燒完只剩焦黑
    let blaze=null;
    function ignite(x,z,width,depth,base,h,force){
      const k=q=>Math.abs(Math.sin(x*3.71+z*9.13+q*37.7)*9631.77)%1;
      if(h<(river?14:8)||!force&&k(1)>.17)return null;
      const face=x<0?(k(2)<.7?1:0):(k(2)<.7?3:2),off=(k(3)-.5)*.5,y=base+h*(.3+.35*k(4));
      return {face,x:x+(face===1?width/2:face===3?-width/2:off*width),z:z+(face===0?depth/2:face===2?-depth/2:off*depth),y,live:k(5)<.6?1:-1};
    }
    const vent=q=>({x:q.x,y:q.y+1,z:q.z,nx:q.face===1?1:q.face===3?-1:0,nz:q.face===0?1:q.face===2?-1:0,wide:3,floor:3.6,lv:2,r:1,acc:0,accF:0,t:0,dur:1e9});
    function skin(b,x,z,width,depth,lo,hi,index,nx=1,nz=1,tint=WHITE){
      const p=[[x-width/2,z+depth/2],[x+width/2,z+depth/2],[x+width/2,z-depth/2],[x-width/2,z-depth/2]];
      const room=Math.abs(Math.sin(x*12.9898+z*78.233+lo*3.17)*43758.5453)%1;
      for(let i=0;i<4;i++){
        const a=p[i],end=p[(i+1)%4],n=i%2?nz:nx,far=!blaze||blaze.face!==i;
        for(let j=0;j<n;j++){
          const left=a.map((v,k)=>v+(end[k]-v)*j/n),right=a.map((v,k)=>v+(end[k]-v)*(j+1)/n);
          quad(b,[[left[0],lo,left[1]],[right[0],lo,right[1]],[right[0],hi,right[1]],[left[0],hi,left[1]]],tile(index),[...tint,0,(room+i*.13+j*.31)%1,0,0,0]);
          if(far)continue;
          // 起火點：每個頂點記下沿牆與高度的距離（公尺），窗戶在 shader 裡一格一格判斷
          const at=q=>(q[0]-blaze.x)*(i===0?1:i===2?-1:0)+(q[1]-blaze.z)*(i===1?-1:i===3?1:0),L=at(left),R=at(right),f=b.f,o=f.length-12;
          [[L,lo],[R,lo],[R,hi],[L,hi]].forEach(([u,y],k)=>{f[o+k*3]=u;f[o+k*3+1]=y-blaze.y;f[o+k*3+2]=blaze.live;});
        }
      }
    }
    // Horizontal rings are wound from +z toward +x. Each course can taper or step out independently.
    function course(b,x,z,y,r,h,rt,color,n=12,stretch=1,theta=0){
      const ring=(rr,yy,i)=>[x+rr*Math.sin(i*2*Math.PI/n+theta),yy,z+rr*Math.cos(i*2*Math.PI/n+theta)*stretch];
      for(let i=0;i<n;i++){
        const a=ring(r,y,i),d=ring(rt,y+h,i),c=ring(rt,y+h,i+1);
        quad(b,[a,ring(r,y,i+1),c,d],uv,color);
        quad(b,[[x,y+h,z],d,c,[x,y+h,z]],uv,color);
      }
    }
    function pave(x,z,width,depth,y=.045){
      box(B.road,x-width/2,x+width/2,y-.05,y,z-depth/2,z+depth/2,[.87,.89,.9],9);
    }
    function street(x,z,len,alongX=false){
      const gauge=city||river?34:22;
      pave(x,z,alongX?len:gauge,alongX?gauge:len);
      for(let d=-len/2+4;d<len/2;d+=12){
        if(city ? (alongX?[-120,0,130,250]:[-65,110,278]).some(v=>Math.abs((alongX?x:z)+d-v)<22) : !alongX && (Math.abs(z+d+56)<16||Math.abs(z+d-100)<16)) continue;
        const line=(off,sz,c)=>piece(x+(alongX?d:off),.055,z+(alongX?off:d),alongX?sz:.13,.016,alongX?.13:sz,c);
        line(-.17,9,stripe);line(.17,9,stripe);if(city||river){line(-8,3,light);line(8,3,light);}
      }
    }
    function lamp(x,z,side,y=0){
      course(B.trim,x,z,y+.07,.19,6.68,.1,metal,8);
      piece(x+side*.82,y+6.64,z,1.85,.12,.13,metal);
      piece(x+side*1.68,y+6.59,z,.63,.17,.35,light);
    }
    function pavement(x,z,side,curb){
      const edge=x+side*(city?17:11.32);
      piece(edge,.04,z,.32,.19,26.98,paint(0x969489));
      piece(edge-side*.42,.048,z,.54,.026,26.98,paint(0x595b58));
      piece(edge-side*.78,.052,z,.15,.025,26.96,paint(0xb34e3b));
      piece(edge-side*.42,.076,z-5,.44,.012,1.36,dark);
      for(let i=-3;i<=3;i++)piece(edge-side*.42,.09,z-5+i*.17,.43,.012,.056,metal);
      for(let t=-1;t<=1;t++)piece(edge+side*1.64,.185,z+t*9-4.47,3.02,.006,.043,metal);
      if(city&&Math.abs(z)>65)beds.push([x+side*curb,.23,z+6,Math.PI/2]);
      const length=city&&Math.abs(z)>65?5.7:2.28;
      piece(x+side*curb,.185,z+6,1.92,.06,length,metal);
      piece(x+side*curb,.245,z+6,1.69,.016,length-.23,paint(0x4d4635));
    }
    const trees=[],beds=[],scooters=[],cars=[[],[]];
    const tree=(x,z)=>trees.push([x,z,(district==='beitou'?1.5:1)*(.73+rand()*.28),rand()*6.28]);
    function park(x,z,angle){
      const i=rand()<.61?0:1,c=[0xbac1bd,0x475b60,0x4e545e,0xdbb54e,0x8f4945][Math.floor(rand()*5)];
      cars[i].push([x,z,angle,c]);
    }
    function streetSignal(x,z,side){
      course(B.trim,x,z,.15,.18,6.8,.11,metal,9);
      piece(x+side*3.2,6.84,z,6.5,.13,.15,metal);
      piece(x+side*5.8,6.46,z,1.28,.51,.41,dark);
      for(let i=0;i<3;i++)piece(x+side*5.8+(i-1)*.38,6.56,z-.22,.23,.23,.12,i===2?paint(0x90b18c):metal);
    }
    function instanceStreetFurniture(){
      const d=new THREE.Object3D();
      if(trees.length){
        w.prepareFoliage();
        // Reserve the branch-heavy model for avenues. The creek's grove shares
        // the lower-detail silhouette used on distant hillsides.
        if(district==='beitou')grove??=fieldTreeGeometry(false,1,true);
        const mesh=new THREE.InstancedMesh(district==='beitou'?grove:w.fieldTrees[3],w.fieldTreeMaterial,trees.length);
        trees.forEach(([x,z,scale,angle],i)=>{d.position.set(x,inland?w.height(x,z):.02,z);d.rotation.y=angle;
          d.scale.set(scale*(.97+.13*Math.sin(z)),scale*(1.14+.15*Math.cos(x+z)),scale);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);
          mesh.setColorAt(i,new THREE.Color().setRGB(.91+.21*Math.sin(angle),.96+.13*Math.cos(angle),.82+.18*Math.sin(z)));});
        mesh.visible=!!w.fieldFoliageReady;mesh.customDepthMaterial=w.fieldTreeDepth;mesh.castShadow=mesh.receiveShadow=true;mesh.userData.fieldTree=true;group.add(mesh);
      }
      if(beds.length){
        const shrub=new THREE.InstancedMesh(w.fieldShrub,w.fieldTreeMaterial,beds.length*3);
        beds.forEach(([x,y,z,angle],i)=>{
          for(let j=-1;j<=1;j++){
            const a=i*2.4+j*.7;
            d.position.set(x+j*Math.cos(angle)*1.64,y-.15,z+j*Math.sin(angle)*1.64);
            d.rotation.y=angle+.13*Math.sin(a);d.scale.set(.34,.48+.15*Math.cos(a),.26);
            d.updateMatrix();shrub.setMatrixAt(i*3+j+1,d.matrix);
            shrub.setColorAt(i*3+j+1,new THREE.Color().setRGB(.72+.31*Math.sin(a),.83+.18*Math.cos(a),.68));
          }
        });
        shrub.visible=!!w.fieldFoliageReady;shrub.receiveShadow=shrub.userData.fieldTree=true;group.add(shrub);
      }
      cars.forEach((list,i)=>{
        if(!list.length)return;
        const m=new THREE.InstancedMesh(carGeometry(i),carFinish,list.length);
        list.forEach(([x,z,angle,c],j)=>{d.position.set(x,.12,z);d.scale.setScalar(1);d.rotation.y=angle;d.updateMatrix();m.setMatrixAt(j,d.matrix);m.setColorAt(j,new THREE.Color(c));});
        m.receiveShadow=m.castShadow=true;group.add(m);
      });
    }
    function building(x,z,width,depth,height,body){
      const b={x0:x-width/2,x1:x+width/2,z0:z-depth/2,z1:z+depth/2,H:height,town:true,lamp:-1,fB:B.face,rB:B.trim,sB:B.signs,f0:count(B.face),r0:count(B.trim),s0:count(B.signs)};
      blaze=ignite(x,z,width,depth,0,height);
      body();if(blaze?.live>0)b.vent=vent(blaze);blaze=null;
      b.f1=count(B.face);b.r1=count(B.trim);b.s1=count(B.signs);
      b.box={x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1,top:height};w.addCollider(b.box);records.push(b);return b;
    }
    function shophouse(road,side,z,width,style,tea){
      const depth=13+rand()*5,face=road+side*15.6,x=face+side*depth/2,stories=rand()<.48?2:3,h=4.1+(stories-1)*4.35,kind=style%3;
      building(x,z,depth,width,h,()=>{
        piece(x,.02,z,depth,.24,width,stone);
        skin(B.face,x+side*1.45,z,depth-2.9,width,.24,4.15,3,1,1);
        for(const end of [-1,1]){
          piece(face+side*.25,.22,z+end*(width/2-.34),.66,3.95,.60,stone);
          piece(face+side*.25,3.57,z+end*(width/2-.34),.94,.49,.92,light);
        }
        for(let floor=1;floor<stories;floor++)skin(B.face,x,z,depth,width,4.1+(floor-1)*4.35,4.1+floor*4.35,kind,2,1,[.91,.89+rand()*.11,.85+rand()*.14]);
        for(const y of [3.94,h-.17])piece(x,y,z,depth+.42,.34,width+.16,light);
        piece(x,h+.05,z,depth,.29,width,stone);
        piece(face,h+.27,z,.44,.82,width,stone);
        if(kind!==2){
          for(let j=0;j<3;j++)piece(face,h+.72+j*.31,z,.50,.39,width*(.81-j*.19),light);
          course(B.trim,x+side*3,z+width*.23,h+.36,1.05,1.85,1.05,metal,14);
          course(B.trim,x+side*3,z+width*.23,h+2.21,1.05,.24,.19,stone,14);
        } else {
          piece(face-side*.57,7.8,z,1.35,.19,width-.38,stone);
          for(const dz of [-.36,0,.36])piece(face-side*1.16,8,z+dz*width,.07,.86,.08,metal);
          piece(face-side*1.16,8.8,z,.09,.09,width*.87,metal);
        }
        if(kind===0 || tea){
          // Deep mouldings cast a second line of shadow below the gable.
          for(const dz of [-.42,.42]){
            piece(face-side*.09,4.2,z+dz*width,.42,h-3.4,.42,light);
            piece(face-side*.12,h+.57,z+dz*width,.53,.26,.69,stone);
          }
          for(let j=-2;j<=2;j++)piece(face-side*.27,h-.68,z+j*width*.16,.47,.42,.32,stone);
          piece(face-side*.34,h-.26,z,.56,.21,width+.16,light);
        }
        if(style%4!==1||tea){
          const canopy=tea?paint(0x477d91):paint([0x42645f,0x7a5244,0x556d79,0x817158][style%4]);
          const far=face-side*2.13;
          const fabric=[[face,3.94,z-width*.47],[far,3.39,z-width*.47],[far,3.39,z+width*.47],[face,3.94,z+width*.47]];
          quad(B.trim,side>0?fabric:fabric.slice().reverse(),uv,canopy);
          quad(B.trim,side<0?fabric:fabric.slice().reverse(),uv,canopy);
          piece(far,3.10,z,.13,.30,width*.94,canopy);
          if(tea || style%3===0){
            for(const dz of [-.34,.34]){
              const xx=face-side*1.34,zz=z+width*dz;
              piece(xx,3.13,zz,.09,.45,.09,dark);
              course(B.trim,xx,zz,2.47,.27,.31,.47,paint(0x8e3020),8);
              course(B.trim,xx,zz,2.78,.47,.35,.24,paint(0xc65334),8);
              course(B.trim,xx,zz,2.4,.14,.11,.21,stripe,8);
            }
          }
        }
        front(B.signs,face-side*.33,z,width*.58,4.10,5.01,-side,tea?0:style%4,4);
      });
    }
    function office(x,z,width,depth,h,modern=false,solid=false){
      if(city&&Math.abs(x-TAIPEI_101.x)<125&&Math.abs(z-TAIPEI_101.z)<70)return;
      const b=modern&&!solid?B.glass:B.face;
      const body=()=>{
        const bands=Math.max(1,Math.round(h/(modern?9:8))),variant=Math.floor(rand()*4);
        const index=modern?[3,4,5,1][variant]:2;
        let lastW=width,lastD=depth;
        const tint=modern?[[.72,.84,.83],[.80,.84,.88],[.69,.77,.83],[.81,.78,.74]][variant]:[.85,.85,.82];
        for(let j=0;j<bands;j++){
          const y=j*h/bands,f=j/bands,step=modern&&f>.66&&variant!==0?.83:modern&&f>.32&&variant===2?.93:1;
          const ww=width*step,dd=depth*(modern&&f>.52&&variant===1?.85:1);
          skin(b,x,z,ww,dd,y,y+h/bands,index,Math.max(1,Math.round(ww/(modern?11:9))),Math.max(1,Math.round(dd/11)),tint);
          if(j%2===0||ww!==lastW||dd!==lastD)piece(x,y,z,lastW+.26,.32,lastD+.26,modern?metal:stone);
          if(modern&&variant===3)for(const side of [-1,1])for(let k=-1;k<=1;k++)
            piece(x+side*ww*.502,y,z+k*dd*.3,.33,h/bands,.21,light);
          lastW=ww;lastD=dd;
        }
        piece(x,h,z,lastW,.45,lastD,metal);
        piece(x+lastW*.1,h+.4,z,lastW*.29,2.7,lastD*.32,stone);
        if(modern&&solid){
          const streetSide=x<0||x>65&&x<130?1:-1,door=x+streetSide*width*.5;
          front(B.face,door+streetSide*.04,z,depth*.76,.15,4.7,streetSide,3);
          piece(door+streetSide*1.1,4.75,z,2.7,.28,depth*.8,metal);
          for(const off of [-.33,.33])course(B.trim,door+streetSide*2.2,z+depth*off,.2,.23,4.55,.23,light,8);
        }
      };
      if(solid)building(x,z,width,depth,h,body);
      else {
        blaze=ignite(x,z,width,depth,0,h);body();if(blaze?.live>0&&w.smokeSites)w.smokeSites.push(new THREE.Vector3(blaze.x,h*.98,blaze.z));blaze=null;
        w.addCollider({x0:x-width/2,x1:x+width/2,z0:z-depth/2,z1:z+depth/2,top:h+.4});
      }
    }
    function skywalk(x,z,width,y=25){
      const depth=4.6;
      // Clear the mech below the enclosed walkway.
      w.addCollider({x0:x-width/2,x1:x+width/2,z0:z-depth/2,z1:z+depth/2,bottom:y,top:y+5.05});
      piece(x,y,z,width,1,depth,dark);skin(B.glass,x,z,width,depth,y+1,y+4.6,3,Math.ceil(width/8),1);
      piece(x,y+4.6,z,width,.45,depth+.4,metal);
      for(const side of [-1,1]){
        piece(x,y+.5,z+side*depth/2,width,.85,.25,paint(0xa44239));
        piece(x,y+4.18,z+side*depth/2,width,.50,.25,paint(0xb85642));
      }
      for(const side of [-1,1]){
        const xx=x+side*(width/2+1.5);
        skin(B.glass,xx,z,4,6,0,y+5,5,1,1);piece(xx,y+5,z,4.45,.33,6.45,metal);
        for(const k of [-1,1])piece(xx+k*1.98,0,z, .28,y+5,.35,stone);
        w.addCollider({x0:xx-2,x1:xx+2,z0:z-3,z1:z+3,top:y+5.33});
      }
      for(let k=-width/2+1;k<width/2;k+=4)for(const s of [-1,1])piece(x+k,y+1,z+s*depth/2,.14,3.7,.16,light);
    }
    function shelter(x,z,kind){
      const width=kind===0?9:12,depth=kind===0?4.6:6.2,h=kind===0?4.1:6.3;
      building(x,z,width,depth,h,()=>{
        skin(B.face,x,z,width,depth,.10,h,kind===0?3:4,2,1);
        piece(x,.05,z,width+.55,.23,depth+.50,stone);
        piece(x,h,z,width+.90,.27,depth+1.20,kind===0?metal:dark);
        for(const side of [-1,1])piece(x+side*(width/2-.24),.14,z-depth*.51,.25,h,.32,metal);
      });
    }
    const wharf=river?paint(0x928575):stone;
    if(inland){
      const rocks=[];buildInland({w,B,quad,tile,uv,paint,piece,skin,course,tree,rand,landmark,rock:(...q)=>rocks.push(q)});
      const kit=rocks.length&&w.rockKit?.();
      if(kit)for(const far of [0,1]){
        const L=rocks.filter(q=>(q[3]<1.7?1:0)===far);if(!L.length)continue;
        const m=new THREE.InstancedMesh(far?kit.far:kit.geo,kit.mat,L.length),d=new THREE.Object3D(),c=new THREE.Color();
        L.forEach(([x,y,z,r,sy,a],i)=>{d.position.set(x,y,z);d.rotation.set(0,a,0);d.scale.set(r,r*sy,r*(.75+.4*Math.abs(Math.sin(a*3))));d.updateMatrix();m.setMatrixAt(i,d.matrix);const t=.62+.34*Math.abs(Math.sin(a*7));m.setColorAt(i,c.setRGB(t,t*.98,t*.9));});
        m.castShadow=m.receiveShadow=true;group.add(m);
      }
      if(district==='songyan'){
        for(let x=-488;x<-183;x+=23){
          const y=w.height(x,-134);
          piece(x,y+.08,-132,22.96,.15,3.4,stone);
          piece(x,y+.14,-130.34,22.96,.23,.34,light);
          piece(x,y+.24,-132,2.2,.075,2.3,paint(0x584838));
          tree(x,-132);beds.push([x,y+.28,-132,0]);
          if(x%2===0)lamp(x+4,-131,1,y);
        }
      }
    }
    else if(!river){
      const offset=city?130:120, cross=city?[-65,110,278]:[-275,-55,90,278];
      pave(55,0,670,960,.012);
      for(const x of [-120,0,offset,offset+120])street(x,0,930);
      for(const z of cross){street(45,z,590,true);
        for(const x of [-120,0,offset,offset+120])for(const side of [-1,1])for(let i=-12;i<=12;i+=2.3)piece(x+i,.08,z+side*19,.97,.015,3.8,light);
      }
      if(city)for(const z of cross)for(const x of [-120,0,offset,offset+120])for(const side of [-1,1]){
        for(let k=-13;k<=13;k+=2.3)piece(x+side*20,.08,z+k,3.8,.015,.97,light);
        piece(x+side*25,.08,z+side*8,.46,.016,15,light);
        piece(x-side*8,.08,z+side*24,15,.016,.46,light);
      }
      for(const road of [0,offset])for(const side of [-1,1]){
        if(!city){
          let i=0,teaFound=false;
          for(let z=-431;z<429;){
            const width=7.7+rand()*4.7,center=z+width/2;z+=width+.13;
            if(road===120&&side===-1&&Math.abs(center+275)<55||cross.some(c=>Math.abs(center-c)<20+width/2)||Math.abs(center-248)<24&&road===0&&side===1)continue;
            const tea=road===120&&side===-1&&!teaFound&&center>=-95;
            teaFound ||= tea;
            shophouse(road,side,center,width,(++i+Math.floor(rand()*5)),tea);
          }
        }
        for(let z=-405;z<397;z+=27){
          if(cross.some(c=>Math.abs(z-c)<24))continue;
          const curb=city?19:13.1;
          piece(road+side*(city?22:curb),.045,z,city?10:3.5,.14,26.9,city?light:stone);lamp(road+side*(curb-.8),z,-side);
          if(!city&&rand()<.52)for(let k=0;k<4;k++)scooters.push([road+side*11.5,z+k*1.13,side*1.2]);
          if(rand()<.38)park(road+side*(city?14.8:9.9),z+5,side*Math.PI/2);
          if(city||Math.floor(z)%3===0)tree(road+side*curb,z+6);
          pavement(road,z,side,curb);
        }
      }
      for(const road of [0,offset])for(const z of cross){streetSignal(road-16,z+16,1);streetSignal(road+16,z-16,-1);}
      for(const [x,z] of (city?[[14,-162],[106,-78],[147,124],[-18,233]]:[[13,-184],[103,-100],[135,77],[-14,190]]))shelter(x,z,0);
      for(const [x,z,name] of (city?[[-18,-85,3],[148,89,4],[-18,253,5]]:[[-12,-275,12],[132,98,13]])){
        piece(x,.1,z,.15,5.7,.15,metal);front(B.signs,x-.1,z,3.1,4.75,5.68,-1,name,4);
        front(B.signs,x+.1,z,3.1,4.75,5.68,1,name,4);
      }
      if(!city)marketCourt({x:87,z:-290,piece,course,trim:B.trim,quad,uv,paint});
      else cityPlaza({x:29,z:211,piece,trim:B.trim,course,paint,tree});
      if(city){
        buildXinyi({B,skin,quad,tile,uv,paint,piece,building,tree,front,world:w});
        skywalk(0,-142,60,19.7);skywalk(offset,-22,62);office(157,250,17,15,36,true,false);buildTaipei101(w,{quad,glass:B.glass,trim:B.trim,piece,paint,glassUV:tile(4),uv});}
      for(const s of [-1,1])for(let i=0;i<30;i++){
        const x=s<0?(city?-157:-84)-(i%3)*53:offset+(city?166:82)+(i%3)*49,z=-420+Math.floor(i/3)*94+rand()*33;
        if(city&&s<0&&z>335&&z<510)continue;
        office(x,z,24+rand()*12,19+rand()*15,city?34+rand()*117:12+rand()*29,city);
      }
      for(let i=-5;i<=5;i++)office(i*64,530+rand()*60,28,30,city?38+rand()*103:13+rand()*34,city);
      // 待建築定位完成才配置兩側大道，不改變原有街廓的亂數序列。
      for(const road of [-120,offset+120]){
        for(const z of cross)streetSignal(road-16,z+16,1);
        for(const side of [-1,1])for(let z=-432;z<432;z+=27){
          if(cross.some(c=>Math.abs(z-c)<(city?29:24)))continue;
          const curb=city?18.9:13.1;
          piece(road+side*(city?19.35:13.1),.038,z,city?4.8:3.5,.147,26.98,stone);
          pavement(road,z,side,curb);
          lamp(road+side*(curb-.77),z,-side);
          tree(road+side*curb,z+6);
          if(rand()<.29)park(road+side*(city?14.3:9.4),z-7,side*Math.PI/2);
        }
      }
    }else{
      pave(0,15,1190,178,.012);
      street(0,8,1160,true);
      for(let x=-2304;x<2304;x+=24){
        const left=channelsAt(x),right=channelsAt(x+24);
        for(let i=0;i<2;i++){
          const [a,b]=left[i],[c,d]=right[i],pts=[[x,-1.65,b],[x+24,-1.65,d],[x+24,-1.65,c],[x,-1.65,a]];
          quad(B.water,pts,pts.map(v=>[v[0]/15,v[2]/12]),WHITE);
        }
        if(left[1][0]-left[0][1]>20){
          for(let j=0;j<4;j++){
            const z=left[0][1]+rand()*(left[1][0]-left[0][1]);
            tree(x+rand()*18,z);
          }
        }
      }
      box(B.stone,-900,900,-3,.25,87,104,wharf,8);
      for(let x=-580;x<=580;x+=30){
        piece(x,.26,98,.28,1.1,.28,dark);piece(x+15,1.18,98,30,.07,.08,metal);
        lamp(x,74,1);
      }
      for(const [x,z] of [[-209,25],[-104,42],[67,42],[187,78],[374,42]])shelter(x,z,1);
      for(let i=0;i<17;i++){
        const x=-575+i*75,h=5+rand()*5;
        building(x,-49,35,23,h,()=>{skin(B.face,x,-49,35,23,0,h,4,4,2);piece(x,h,-49,36,.68,24,metal);});
        office(x+18,-130,28,27,21+rand()*41);if(x>120&&i%3===0)office(x,590,23,26,12+rand()*19);
      }
      // Low reed beds and a narrow tidal creek break up the green confluence point.
      for(let j=0;j<470;j++){
        const x=-908+rand()*590, ch=channelsAt(x),lo=ch[0][1]+4,hi=ch[1][0]-4;
        if(hi<lo)continue;
        const z=lo+rand()*(hi-lo),h=1+rand()*1.2,c=paint(j%3?0x7b855d:0xa19871);
        for(let k=0;k<3;k++){const d=(k-1)*.4;quad(B.trim,[[x+d-.08,0,z],[x+d+.08,0,z],[x+d*1.8+.05,h,z+.25],[x+d*1.8-.05,h,z+.25]],uv,c);}
      }
      for(let j=0;j<10;j++)tree(-480+j*56,-20-Math.sin(j*.9)*4);
      for(const [x,z,name] of [[-441,65,9],[-170,77,8],[275,78,10],[102,39,11]]){
        piece(x,.15,z,.18,4.8,.18,metal);front(B.signs,x-.12,z,4.8,3.25,4.8,-1,name,4);
        front(B.signs,x+.12,z,4.8,3.25,4.8,1,name,4);
      }
      // 沿岸街廓從 -580 起算，樹列與車位在建築完成後排入。
      for(let i=0;i<39;i++){
        const x=-580+i*30;
        for(const side of [-1,1]){
          const edge=8+side*17;
          piece(x,.049,edge,29.98,.18,.38,stone);
          piece(x,.052,edge-side*.47,29.98,.04,.16,light);
          piece(x,.047,edge+side*2.75,29.98,.11,5.12,paint(0x918c80));
          piece(x,.16,edge+side*2.54,5.62,.05,2.67,paint(0x524a36));
          tree(x,edge+side*2.54);
          beds.push([x,.19,edge+side*2.54,0]);
          if(i%2===0)lamp(x+7,edge+side*1.2,-1,.09);
        }
        if(i%2===0){tree(x,34);park(x+4,-6,0);}
      }
      buildGuandu({world:w,quad,trim:B.trim,piece,course,uv,paint});
      for(const x of [-275,-55,287,354]){
        piece(x,-.45,127,10,.48,37,wharf);piece(x,-.41,154,48,.55,7.4,wharf);
        // Deck, rubber fenders and tide-worn pilings at both ends of each berth.
        piece(x,-.27,106,9.2,.51,7.2,metal);
        piece(x,-.43,145,9.9,.5,13.3,wharf);
        for(let j=-22;j<=22;j+=4)piece(x+j,.145,154,.068,.025,7.3,dark);
        for(let j=-21;j<=21;j+=7){
          course(B.trim,x+j,-3.9,157,.37,4.94,.38,metal,10);
          course(B.trim,x+j,.59,157,.39,.31,.39,stripe,10);
          piece(x+j,-2.23,157.94,.81,2.45,.6,dark);
        }
        for(const side of [-1,1]){
          piece(x+side*4.6,1.17,125,.11,.1,34,metal);
          for(let j=0;j<6;j++)piece(x+side*4.6,.04,109+j*6,.11,1.14,.11,metal);
        }
      }
    }
    streetside({w,B,piece,course,paint,quad,uv,tile,skin,tree,beds,park,lamp,building});
    // Enemy transmitters share the district batches, weapon impacts and structural damage.
    for(const sector of w.fieldRoute.secs)for(const {x,z,name} of sector.targets || []){
      const y=w.height(x,z),height=9;
      const transmitter=building(x,z,5.8,5.2,y+height,()=>{
        piece(x,y-.15,z,5.8,.65,5.2,dark);
        piece(x,y+.5,z,5.3,3.6,4.8,metal);
        for(const side of [-1,1]){
          for(let j=0;j<5;j++)piece(x,y+1+j*.46,z+side*2.43,3.8,.17,.12,dark);
          piece(x+side*2.32,y+3.83,z,.37,.4,4.9,stripe);
        }
        course(B.trim,x,z,y+4.1,.53,4.7,.29,light,8);
        for(let j=0;j<3;j++)course(B.trim,x,z,y+5.1+j*1.45,2.2-j*.42,.32,2-j*.42,stripe,10);
      });
      transmitter.H=height;
      transmitter.box.missionTarget=name;
    }
    const E={x0:-620,z0:-620,w:1240,d:1240};
    w.turf?.enter('tp-'+district,paveMask([B.road,B.stone,B.water,{p:B.trim.p,n:B.trim.n,i:B.trim.i,high:inland?-9:.6}],E),E,null);
    w.scene.environmentIntensity=city?.68:river?.64:.60;w.hemi.intensity=city?.82:.72;
    w.scene.fog.density=city?.00029:river?.00021:.00027;
    w.taipeiWater=materials.water.userData;
    w.replyLights=city?installReplyLights(group,{piece,course,trim:B.trim,paint}):null;
    for(const [k,b] of Object.entries(B))put(b,materials[k],!['road','water'].includes(k));
    instanceStreetFurniture();parkScooters(group,scooters);
    if(river)installFerries(group,w);
    else w.taipeiRiver=null;
    return records;
  };
}

// One coloured hull per boat. Negative local Z is forward after rotating the
// extruded profile. At rest both hulls clear the pier fenders and the tide line.
export function installFerries(group,world){
  const boats=[];
  for(let i=0;i<2;i++){
    const pieces=[],shape=new THREE.Shape();
    shape.moveTo(-3,-10);shape.lineTo(3,-10);shape.lineTo(3.45,5);shape.quadraticCurveTo(3.3,9,0,12);shape.quadraticCurveTo(-3.3,9,-3.45,5);shape.closePath();
    function part(g,c,x=0,y=0,z=0){
      if(g.index)g=g.toNonIndexed();
      g.translate(x,y,z);g.deleteAttribute('uv');
      const col=new THREE.Color(c),a=new Float32Array(g.attributes.position.count*3);
      for(let j=0;j<a.length;j+=3)col.toArray(a,j);
      g.setAttribute('color',new THREE.BufferAttribute(a,3));pieces.push(g);
    }
    const box=(x,y,z,a,b,d,c)=>part(new THREE.BoxGeometry(a,b,d),c,x,y,z);
    const white=0xebe2cb,rubber=0x24333c,glass=0x345761,roof=i?0x465f77:0xb53c26;
    function deck(y,depth,color,scale){
      part(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.09,bevelThickness:.1})
        .scale(scale,scale,1).rotateX(-Math.PI/2),color,0,y);
    }
    deck(-.46,1.45,0x29444a,1);deck(1,.1,rubber,1.05);deck(1.15,.14,white,1);
    box(0,2.41,.8,5.44,2.26,13.5,white);
    for(const side of [-1,1]){
      for(let j=0;j<6;j++)box(side*2.75,2.61,-4.43+j*2,.1,1.21,1.79,glass);
      box(side*2.78,1.7,.8,.1,.21,13.4,roof);
      for(let k=0;k<10;k++)box(side*3.05,1.74,-5+k*1.62,.06,.87,.06,white);
      box(side*3.05,2.18,1.68,.07,.08,14.73,white);
      for(const z of [-4,5.8])part(new THREE.TorusGeometry(.44,.14,5,11).rotateY(Math.PI/2),rubber,side*3.42,1.06,z);
      box(side*1.23,2.71,-6.05,2.14,1.22,.25,glass);
      box(side*1.22,4.18,-3.72,.73,.58,1.68,white);
    }
    box(0,3.69,.61,6.33,.35,14.86,roof);
    box(0,4.55,-.9,.16,1.65,.16,white);box(0,5.16,-.9,1.98,.28,.28,white);
    for(let j=0;j<3;j++)box(0,3.96,1.14+j*1.9,3.9,.21,1.6,glass);
    const boat=new THREE.Mesh(mergeGeometries(pieces),new THREE.MeshStandardMaterial({vertexColors:true,metalness:.21,roughness:.42}));
    boat.name=i?'空艇':'紅頂領航艇';
    boat.userData.fieldGeometry=boat.userData.fieldMaterial=true;boat.castShadow=boat.receiveShadow=true;group.add(boat);boats.push(boat);
  }
  const foam=[],tones=[];
  for(const side of [-1,1])for(let j=0;j<20;j++){
    for(const [offset,edge] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){
      const k=j+offset,f=k/20,crest=(1-f)*(.6+.32*Math.sin(k*2.37));
      foam.push(side*(3.45+f*12+edge*(.6+3.7*f)+.44*Math.sin(k*1.8)),0,-4+f*47);
      tones.push(.61*crest,.84*crest,.87*crest);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(foam,3));g.setAttribute('color',new THREE.Float32BufferAttribute(tones,3));
  const wake=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  wake.userData.fieldGeometry=wake.userData.fieldMaterial=true;
  group.add(wake);
  let t=0,travel=0;
  function tick(dt,rescued){
    t+=dt;if(rescued)travel=Math.min(406,travel+dt*11.4);
    const f=Math.min(1,travel/209),course=-Math.PI/2-Math.atan(6*f*(1-f)*91/209);
    boats[0].position.set(287+travel,-1.55+.08*Math.sin(t*.9),172+91*f*f*(3-2*f));
    boats[0].rotation.set(0,course,.015*Math.sin(t));
    boats[1].position.set(354,-1.55+.09*Math.sin(t*.9+1),164);
    boats[1].rotation.set(0,-Math.PI/2,.012*Math.sin(t+1));
    wake.visible=travel>0&&travel<406;
    wake.position.copy(boats[0].position);wake.position.y=-1.56;wake.rotation.y=course;
    wake.scale.set(1+.07*Math.sin(t*5),1,.5+.5*Math.min(1,travel/32));
    wake.material.opacity=Math.min(1,travel/18,(406-travel)/18)*(.6+.08*Math.sin(t*7));
  }
  world.taipeiRiver={tick,reset(done){travel=done?40:0;tick(0,false);}};tick(0,false);
}
