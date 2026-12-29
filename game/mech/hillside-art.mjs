import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildAutumnTrees } from './kobe-autumn.js';
import { streetSurface } from './scene-surfaces.mjs';
import * as THREE from 'three';
import { PropBatch, fieldMaterial, signAtlas } from './front-scenery.mjs';
import { RESIDENTIAL_LANES, LOCAL_LINKS, BATTLE_ROADS } from './hillside-town.mjs';
import { HILL_LINES, HILL_EXIT, HILL_COVER, HILL_ALLEY, HILL_MOUND, HILL_STRETCH, PORTAL, hillU, hx } from './hillside-layout.mjs';
import { routeDistance } from './battlefields.js';
import { trace, tufts, verge } from './field-kit.mjs';
import { flatten, refill, vehicleParts } from './heavy-models.mjs';

export function buildHillside(world,root) {
  const materials={
    concrete:fieldMaterial(world,0xaaa391,.86,.06,'precast'),stone:fieldMaterial(world,0x706a5e,.94,.02,'concrete'),
    asphalt:fieldMaterial(world,0xffffff,.94,.015,'asphalt'),paint:fieldMaterial(world,0xffffff,.71,.22,'paint',true),
    glass:fieldMaterial(world,0x567984,.27,.32),steel:fieldMaterial(world,0x626e6e,.53,.42,'paint'),
    white:fieldMaterial(world,0xe4dfc9,.74,.12),mark:fieldMaterial(world,0xc29652,.76,.1),
  };
  // 避免站房、吊廂在逆光面退成黑色剪影，窗面保留低亮度天空反光。
  materials.glass.emissive.setHex(0x18282b);
  materials.paint.map=world.A?.rubD??null;
  if(materials.paint.map)materials.paint.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
      vec3 dust=texture2D(map,vMapUv*.55).rgb;
      diffuseColor.rgb*=vec3(.78)+.66*dust;
    `);
  };
  // 同一個地面材質讀既有鋪面照片；沿路補過的瀝青比舊路深，行車線仍可辨識。
  materials.asphalt.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      #ifdef USE_MAP
      vec2 at=vMapUv*4.2;
      float grain=dot(sampledDiffuseColor.rgb,vec3(.21,.72,.07));
      float age=.5+.5*sin(at.x*.12+sin(at.y*.19)*2.7)*sin(at.y*.086+at.x*.04);
      vec2 panel=fract((at+vec2(sin(at.y*.31)*.12,at.x*.011))/vec2(41.,8.3));
      float resurfaced=smoothstep(.025,.04,panel.x)*(1.-smoothstep(.38,.4,panel.x))*smoothstep(.04,.06,panel.y)*(1.-smoothstep(.66,.69,panel.y));
      diffuseColor.rgb=vec3(.100,.104,.106)*(.64+1.60*sqrt(max(.0,grain)))*(.90+age*.13-resurfaced*.062);
      #endif`);
  };
  streetSurface(materials.asphalt);
  const b=new PropBatch(materials),height=(x,z)=>world.height(x,z);
  const box=(k,x,z,y,w,h,d,rx=0,ry=0,rz=0,color=0xffffff)=>b.box(k,x,height(x,z)+y,z,w,h,d,rx,ry,rz,color);
  function solid(x,z,w,d,h) {world.addCollider({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top:height(x,z)+h});}
  const paint=(x,z,y,w,h,d,tint)=>box('paint',x,z,y,w,h,d,0,0,0,tint);
  const pole=new THREE.CylinderGeometry(.77,1,1,6,1,true),cyl=new THREE.CylinderGeometry(1,1,1,22),tire=new THREE.CylinderGeometry(1,1,1,10).rotateX(Math.PI/2);
  const road=(a,c,width,frontage=false,marked=true)=>{
    const [ax,az]=a,[cx,cz]=c,len=Math.hypot(cx-ax,cz-az);
    const dx=(cx-ax)/len,dz=(cz-az)/len;
    const n=Math.ceil(len/12),v=new THREE.Vector3();
    function stripe(t0,t1,left,right,k,lift){
      const xyz=[],uv=[],normal=[];
      for(const [t,offset] of [[t0,left],[t1,left],[t0,right],[t1,left],[t1,right],[t0,right]]){
        const x=ax+dx*t-dz*offset,z=az+dz*t+dx*offset;
        v.set(x,height(x,z)+lift,z);xyz.push(v.x,v.y,v.z);uv.push(t/7,offset/7);v.set(height(x-1,z)-height(x+1,z),2,height(x,z-1)-height(x,z+1)).normalize();normal.push(v.x,v.y,v.z);
      }
      const g=new THREE.BufferGeometry();g.setIndex([0,2,1,3,5,4]);
      g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));b.collect(k,g,0xffffff);
    }
    for(let i=0;i<n;i++){
      const t=i*len/n,end=(i+1)*len/n;
      if(frontage){
        for(const side of [-1,1]){
          const band=(a,b,k,lift)=>stripe(t,end,side>0?a:-b,side>0?b:-a,k,lift);
          if(Math.abs(ax+dx*(t+end)*.5-hx(-222))<10)continue;
          band(7.06,10.55,'concrete',.19);
          band(6.88,7.12,'stone',.18);
          band(7.98,8.27,'mark',.206);
          for(let at=t;at<end;at+=3.6)stripe(at,Math.min(end,at+.035),side>0?7.12:-10.55,side>0?10.55:-7.12,'stone',.21);
        }
      }
      stripe(t,end,-width*.5,width*.5,'asphalt',.16);
      if(!marked)continue;
      const mid=(t+end)*.5,x=ax+dx*mid,z=az+dz*mid;
      // 路口保持同一片柏油；車道線在交叉口之前收住。
      if(crossings.some(([px,pz,sx,sz])=>Math.abs(dx*sz-dz*sx)>.42&&Math.hypot(px-x,pz-z)<(width===24?36:12)))continue;
      if(width>=20){
        for(const side of [-1,1]){
          const rim=side*(width*.5-.29);
          stripe(t,end,rim-.21,rim+.21,'stone',.19);
          if(i%3===1){
            const verge=side*(width*.5+1.52),px=x-dz*verge,pz=z+dx*verge;
            b.add('steel',pole,px,height(px,pz)+4.4,pz,.12,8.8,.12);
            box('steel',px+side*dz*1.1,pz-side*dx*1.1,8.74,2.67,.17,.17,0,Math.atan2(dx,dz));
            box('white',px+side*dz*2.23,pz-side*dx*2.23,8.62,.84,.17,.75);
          }
        }
      }
      for(const side of [-1,1])stripe(t,end,side*width*.46-.075,side*width*.46+.075,'white',.225);
      if(i%2===0&&width>=14)stripe(t+.6,end-1.2,-.09,.09,'mark',.235);
    }
  };
  const crossings=BATTLE_ROADS.flatMap(line=>line.slice(1).flatMap(([x,z],i)=>{
    const [a,b]=line[i],len=Math.hypot(x-a,z-b),dx=(x-a)/len,dz=(z-b)/len;
    return [[a,b,dx,dz],[x,z,dx,dz]];
  }));
  crossings.push([hx(-221),0,0,1],[hx(-337),0,1,0],[hx(-119),0,1,0]);
  for(const line of BATTLE_ROADS.slice(0,2))for(let i=1;i<line.length;i++){
    if(i===line.length-1&&line===BATTLE_ROADS[1])continue;
    road(line[i-1],line[i],i===1?24:20);
  }
  for(const {posts} of HILL_LINES)road(posts[0],posts[1],15);
  road(HILL_ALLEY[0],HILL_ALLEY[2],14,true);
  for(const line of BATTLE_ROADS.slice(-2))road(line[0],line[1],13);
  for(const line of [...RESIDENTIAL_LANES,...LOCAL_LINKS])for(let i=1;i<line.length;i++)
    road(line[i-1],line[i],5.2,false,false);
  for(const x of [-334,-232,-211,-122].map(hx))for(let k=-2;k<=2;k++)
    b.ground(world,'white',x,k*2.32,2.65,.98,.23);
  // 架空配線只在電桿間垂落，行進及交火高度保持淨空。
  for(const [i,x] of [-329,-281,-233,-185,-137].map(hx).entries()){
    const z=-10.4,y=height(x,z);
    b.add('concrete',cyl,x,y+6.5,z,.23,13,.23);solid(x,z,.5,.5,13);
    box('steel',x,z,12.25,.2,.22,3.0);
    if(i%2===0)b.add('steel',cyl,x+.36,y+10.1,z,.39,.97,.39);
    for(const off of [-1.14,0,1.14]){
      box('white',x,z+off,12.46,.16,.31,.16);
      if(i===4)continue;
      for(let k=0;k<4;k++){
        const at=t=>y+(height(x+48,z)-y)*t+12.64-4*1.25*t*(1-t);
        const y0=at(k/4),y1=at((k+1)/4);
        b.box('steel',x+k*12+6,(y0+y1)/2,z+off,Math.hypot(12,y1-y0),.055,.055,0,0,Math.atan2(y1-y0,12));
      }
    }
  }
  function bus(x,z,color) {
    paint(x,z,2.3,14.5,3.9,4.5,color);
    box('glass',x,z,3,13,2,4.61);box('white',x,z,4.4,14.4,.44,4.6);
    for(const side of [-1,1]){
      for(let dx=-6;dx<=6;dx+=2.6)box('steel',x+dx,z+side*2.34,3,.15,2,.12);
      for(const dx of [-4.6,4.7])b.add('steel',tire,x+dx,height(x,z)+1,z+side*2.27,1,.98,.48);
    }
    solid(x,z,14.5,4.5,4.3);
  }
  for(const [x,z] of [[-504,103],[-481,103],[-458,103],[-506,-94]])bus(x,z,0xa5b5a1);
  for(const [x,z] of [[-490,80],[-391,-104],[hx(-230),150]]){
    box('paint',x,z,8,48,.7,9,0,0,0,0x737e72);
    for(const dx of [-20,0,20]){box('steel',x+dx,z+3,4,.67,8,.67);solid(x+dx,z+3,1,1,8);}
    for(const dx of [-12,12])box('paint',x+dx,z,1.45,5.8,.4,1.2,0,0,0,0x845e48);
  }
  // 山溪兩側的護岸和橋欄。路面的行人道和排水槽沿坡取高。
  for(const z of [-99,96])for(const s of [-1,1]) {
    for(let x=hx(-75)-24;x<hx(-75)+24;x+=8) {
      box('concrete',x,z+s*17,1.15,8.05,2.2,2);
      box('steel',x,z+s*17,3.65,8.05,.35,.38);box('steel',x+3,z+s*17,2.7,.36,2.2,.36);
    }
  }
  // 纜車線下方沿防風林的轉折留出林窗，山側不遮住行車道和瞄準線。
  const forest=[];
  for(const [x,z,n] of [[17,-150,6],[73,-143,4],[233,-149,5],[286,-196,7],[332,-167,4],[409,-202,7],[474,-175,5],[543,-150,6]]){
    for(let i=0;i<n;i++){
      const a=hx(x)+(i-n*.5)*7.2, b=z+Math.sin(x+i*4.6)*7;
      forest.push([a,b,1.18+.49*Math.cos(i*2.56+x)]);
    }
  }
  // ---- 六段新路段，各有各的地貌。會擋人的東西一律避開兩條公路和中央通道
  const clear=(x,z,m)=>Math.abs(z)>m+15&&BATTLE_ROADS.every(l=>routeDistance(x,z,l)>m+13)&&[...RESIDENTIAL_LANES,...LOCAL_LINKS].every(l=>routeDistance(x,z,l)>m+3);
  const each=(k,dx,z0,z1,dz,fn)=>{const [a,c]=HILL_STRETCH[k];let i=0;for(let x=a+dx*.5;x<c;x+=dx)for(let z=z0;z<=z1;z+=dz)fn(x,z,i++);};
  const wave=(x,z)=>Math.sin(x*12.9898+z*78.233)*43758.5453%1;
  const onRoad=(x,z,m)=>BATTLE_ROADS.some(l=>routeDistance(x,z,l)<m+11)||[...RESIDENTIAL_LANES,...LOCAL_LINKS].some(l=>routeDistance(x,z,l)<m+3);
  const site=(x,z,r,s)=>world.nearBoxes?.(x,z,r,[]).some(b=>x>b.x0-s&&x<b.x1+s&&z>b.z0-s&&z<b.z1+s);
  // 一、棚田：石砌田埂、水稻、收割後的稻茬；溫室
  const rice=[],stubble=[];
  each(0,14,-66,58,12,(x,z)=>{
    if(!clear(x,z,2))return;
    box('stone',x,z+5.7,.25,14,.95,.7);box('stone',x+6.9,z,.12,.5,.6,11);
    const cut=Math.abs(wave(Math.floor(x/42),z))>.62;
    paint(x,z,cut?.05:.02,13.4,.18,10.6,cut?0x5d4c32:0x4a4a2c);
    for(let p=-6.2;p<=6.2;p+=cut?1.55:1.32)for(let q=-4.8;q<=4.8;q+=cut?1.6:1.2)(cut?stubble:rice).push([x+p+wave(p,x)*.4,z+q+wave(q,z)*.3,cut?.2:.62]);
  });
  tufts(world,root,rice,[0x8f7a42,0x857238,0x99854c,0x77703a]);tufts(world,root,stubble,[0x7a6848,0x6b5b40]);
  each(0,30,-150,150,300,(x,z)=>{
    if(!clear(x,z,9))return;
    for(let q=0;q<8;q++){const a=(q+.5)*Math.PI/8;b.box('paint',x,height(x,z)+4.4*Math.sin(a)+.4,z+4.6*Math.cos(a),22,.1,1.9,Math.PI/2-a,0,0,q%5===2?0x8d9a94:0xa9b3ab);}
    for(let q=-11;q<=11;q+=3.67)for(let u=0;u<6;u++){const a=(u+.5)*Math.PI/6;b.box('steel',x+q,height(x,z)+4.5*Math.sin(a)+.4,z+4.7*Math.cos(a),.14,.14,2.5,Math.PI/2-a);}
    for(const s of [-1,1])for(let q=0;q<5;q++){box('paint',x+s*11,z,.5+q*.85,.12,.86,Math.max(1.5,8.8*Math.cos(Math.asin(Math.min(.98,(.5+q*.85)/4.6)))),0,0,0,0x9aa69f);}
    solid(x,z,22,9,4.6);
  });
  // 二、山溪兩岸的楓樹林
  each(1,14,-150,150,15,(x,z)=>{const a=x+wave(x,z)*8,c=z+wave(z,x)*7;if(clear(a,c,1.5)&&Math.abs(wave(a,c))<.8)forest.push([a,c,1.2+.55*wave(c,a)]);});
  // 三、台地上的太陽能場
  each(2,13,-68,66,11,(x,z)=>{
    if(!clear(x,z,3))return;
    const top=height(x,z)+2.5;
    b.box('paint',x,top,z,11.6,.14,5.2,.42,0,0,0x101a27);
    for(const q of [-4.83,-2.9,-.97,.97,2.9,4.83])b.box('steel',x+q,top+.09,z,.07,.05,5.24,.42);for(const q of [-1.3,1.3])b.box('steel',x,top+.09-q*.42,z+q*.93,11.7,.05,.07,.42);
    for(const q of [-5.8,5.8])b.box('white',x+q,top+.03,z,.09,.2,5.3,.42);
    for(const q of [-4.4,4.4])for(const [v,h] of [[-1.7,3.2],[1.7,1.7]])box('steel',x+q,z+v,h*.5,.18,h,.18);
  });
  for(const z of [-148,148]){const x=(HILL_STRETCH[2][0]+HILL_STRETCH[2][1])/2;if(!onRoad(x,z,9)){box('concrete',x,z,.4,18,1.6,12);for(const d of [-5,0,5]){paint(x+d,z,2.6,3.6,3.2,5,0x7c8780);for(let q=0;q<5;q++)box('steel',x+d-1.84,z-1.8+q*.9,2.6,.1,2.2,.12);}solid(x,z,18,12,4.4);}}
  // 四、杉林谷：兩側山坡長滿直挺的杉木，把路夾在中間
  const cedars=[];
  const plant=(k,z0,z1,step,keep,lo,hi)=>{const [a,c]=HILL_STRETCH[k];for(let x=a;x<c;x+=step)for(let z=z0;z<=z1;z+=step){
    const p=x+wave(x,z)*step*.46,q=z+wave(z,x)*step*.46;if(Math.abs(wave(p,q))>keep||Math.abs(q-10)<34||onRoad(p,q,5)||site(p,q,6,4))continue;cedars.push([p,q,lo+(hi-lo)*Math.abs(wave(q,p))]);}};
  plant(3,-330,330,10.5,.9,1.35,2.25);
  plant(1,-390,-165,13,.7,1.1,1.9);plant(2,-430,-215,14,.62,1.1,1.8);plant(4,-400,-150,12.5,.72,1.2,2.1);plant(4,205,380,14,.6,1.1,1.8);plant(5,-420,-172,12.5,.75,1.2,2);plant(5,186,400,13,.7,1.1,1.9);
  { // 隧道山頂的林子：站在覆土上
    for(let x=PORTAL-10;x<PORTAL+150;x+=12)for(let z=-210;z<290;z+=12){const p=x+wave(x,z)*5,q=z+wave(z,x)*5;if(Math.abs(wave(p,q))<.8&&(p>PORTAL-4||Math.abs(q-38)>90)&&p<PORTAL+140)cedars.push([p,q,1.1+.9*Math.abs(wave(q,p)),Math.abs(q-38)<78?Math.max(height(p,q),height(PORTAL-25,38)+HILL_MOUND(p,q)):null]);}
  }
  if(world.prepareFoliage&&typeof document!=='undefined'){
    world.prepareFoliage();
    const d=new THREE.Object3D(),cells=new Map(),tone=new THREE.Color();
    cedars.forEach((t)=>{const at=Math.floor(t[0]/330),side=t[1]>10?1:0,key=at+'/'+((at+side+9)%3)+'/'+side;(cells.get(key)??cells.set(key,[]).get(key)).push(t);});
    for(const [key,list] of cells){
      const variant=+key.split('/')[1],m=new THREE.InstancedMesh(world.fieldTrees[variant*2],world.fieldTreeMaterial,list.length);
      list.forEach(([x,z,size,at],i)=>{
        const y=(at??height(x,z))-.25,ry=wave(x,z)*6.3,sy=size*(1.1+.25*Math.abs(wave(z,size)));
        d.position.set(x,y,z);d.rotation.set(0,ry,0);d.scale.set(size*.82,sy,size*.82);d.updateMatrix();m.setMatrixAt(i,d.matrix);
        const t=.62+.3*Math.abs(wave(x,size));m.setColorAt(i,tone.setRGB(t*.86,t*.94,t*.72));
        world.trample?.push({mesh:[m],i,x,z,y,ry,r:size*.7,s:size*.82,sy,kind:'tree',down:0});
      });
      m.name='山麓杉林';m.castShadow=m.receiveShadow=true;m.customDepthMaterial=world.fieldTreeDepth;m.userData.fieldTree=true;m.visible=!!world.fieldFoliageReady;m.computeBoundingSphere();root.add(m);world.levelOfDetail?.(m,world.fieldTrees[variant*2],world.slopeTrees?.[variant*2]??world.fieldTrees[variant*2]);
    }
  }
  // 五、貯木場：堆成三角的原木，斷面露出淺色木心
  const log=new THREE.CylinderGeometry(1.05,1.05,17,12,1,true).rotateZ(Math.PI/2),end=new THREE.CircleGeometry(1.05,12).rotateY(Math.PI/2),rear=new THREE.CircleGeometry(1.05,12).rotateY(-Math.PI/2);
  each(4,34,-54,54,18,(x,z,i)=>{
    if(!clear(x,z,8))return;
    for(let row=0;row<3;row++)for(let q=0;q<5-row;q++){
      const X=x+wave(x+q,z+row)*.6,Y=height(x,z)+1.05+row*1.8,Z=z+(q-(4-row)/2)*2.12,t=.88+.1*wave(q,row+i);
      b.add('paint',log,X,Y,Z,1,t,t,0,0,0,[0x4a3a2c,0x5a4634,0x3f3328][(q+row+i)%3]);
      for(const [g,s] of [[end,1],[rear,-1]])b.add('paint',g,X+s*8.51,Y,Z,1,t,t,0,0,0,[0xa98a5e,0x9a7a50,0xb59a70][(q+row)%3]);
    }
    for(const s of [-1,1])for(const q of [-5,5])box('steel',x+q,z+s*5.8,2.6,.32,5.2,.32,s*.12);
    solid(x,z,17,11,6);
  });
  // 六、隧道前的切通：混凝土格框壓住兩側開挖面，路邊隔音牆
  each(5,8.2,-1,1,2,(x,z)=>{
    const near=z<0?-1:1;
    for(let q=0;q<9;q++){
      const c=10+near*(118+q*8),y0=height(x,c),y1=height(x,c+near*8),L=Math.hypot(8,y1-y0);
      b.box('concrete',x,(y0+y1)/2+.25,c+near*4,.95,.9,L+.4,-near*Math.atan2(y1-y0,8));b.box('concrete',x+4.1,y0+.25,c,8.2,.9,.95,0,0,Math.atan2(height(x+8.2,c)-y0,8.2));
    }
    const f=10+near*108;if(!BATTLE_ROADS.every(l=>routeDistance(x,f,l)>13))return;
    box('steel',x+4,f,3.2,.3,6.4,.3);for(let q=0;q<3;q++)paint(x,f,1.1+q*1.9,8,1.8,.2,q===2?0x7e9a94:0xa3a598);solid(x,f,8.2,.8,6.4);
  });
  // 覆在雙洞口上方的山體：前緣是混凝土端牆，往上接山坡
  {
    const x0=PORTAL-25,base=height(x0,38);
    b.box('concrete',x0-.6,base+29.5,38,3.2,9.5,156);b.box('stone',x0-.8,base+34.6,38,4.2,1.1,158);
    for(const z of [-62,138])b.box('concrete',x0+2,base+14,z,8,32,46);
    paint(x0-2.35,38,29.6,.2,4.6,34,0x2f5a4a);
    if(world.terrainMesh){
      const nx=22,nz=22,pos=[],uv=[],ix=[];
      for(let i=0;i<=nx;i++)for(let k=0;k<=nz;k++){const x=x0+.6+i*7.4,z=-54+k*184/nz;pos.push(x,Math.max(base+HILL_MOUND(x,z)-(k===0||k===nz?3:0),height(x,z)-(i===nx?2:0)),z);uv.push(x/15,z/15);}
      for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){const a=i*(nz+1)+k,c=a+nz+1;ix.push(a,a+1,c,a+1,c+1,c);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
      const m=new THREE.Mesh(g,world.terrainMesh.material);m.name='隧道山';m.castShadow=m.receiveShadow=true;m.userData.fieldGeometry=true;root.add(m);
    }
  }
  // 路旁與田邊的芒草
  if(typeof document!=='undefined'&&world.nearBoxes)HILL_STRETCH.forEach(([a,c],k)=>verge(world,root,trace([[a-30,10],[(a+c)/2,10],[c+30,10]]),{band:[k?2:70,k===3?120:150],per:[260,520,420,560,480,460][k],seed:k+3,tint:[0xa08a56,0xb39a66,0x7f7a4c,0x94804f],skip:(x,z)=>onRoad(x,z,.6)}));
  for(let x=-900;x<2000;x+=900){
    const part=forest.filter(t=>t[0]>=x&&t[0]<x+900);
    if(part.length)for(const m of buildAutumnTrees(root,part,height,{light:true}).meshes)m.userData.fieldGeometry=true;
  }
  for(const [x,z] of [[hx(103),-187],[hx(153),-190],[hx(204),-190]]) {
    const y=height(x,z);
    b.add('concrete',cyl,x,y+9,z,17,18,17);
    b.add('paint',cyl,x,y+18.4,z,17.5,1.2,17.5,0,0,0,0x8b9e9a);
    for(const dy of [3,8,13])b.add('steel',cyl,x,y+dy,z,17.1,.28,17.1);
    b.add('stone',cyl,x,y-.2,z,17.7,2.7,17.7);
    b.add('steel',cyl,x+8.5,y+19.25,z-3,2.1,.64,2.1);
    for(const s of [-1,1])b.box('steel',x+s*.7,y+10.25,z+17.3,.18,20.5,.28);
    for(let i=0;i<18;i++)b.box('paint',x,y+1.15+i*1.11,z+17.44,1.55,.14,.12,0,0,0,0xcbb183);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      b.box('white',x+Math.cos(a)*16.3,y+19.65,z+Math.sin(a)*16.3,.14,1.45,.14);
      b.box('steel',x+Math.cos(a+.262)*15.74,y+20.35,z+Math.sin(a+.262)*15.74,.17,.16,8.55,0,-a-.262);
    }
    solid(x,z,27,27,18.5);
  }
  // 利用同一條懸鏈折線定位纜索與吊廂，坡度變化時吊廂仍保持直立。
  const cable=[];
  const lower=[hx(164),-158],upper=[hx(486),-205];
  for(const [x,z] of [lower,...[.14,.29,.45,.59,.73,.87].map(t=>[lower[0]+(upper[0]-lower[0])*t,-158-47*t*t]),upper]){
    const y=height(x,z)+36;
    if(x!==lower[0]&&x!==upper[0])for(const s of [-1,1]){
      // 塔腳隨坡埋進基座，導輪中心和兩條纜線同寬。
      box('stone',x,z+s*5.4,.4,3.45,4.4,3.2);
      b.box('steel',x,y-18,z+s*4.65,.86,36.3,.85,s*.04);
      for(const h of [7,18,29])box('steel',x,z,h,.46,.43,12-h*.15,s*.72);
      b.add('steel',tire,x,y-.68,z+s*4,.77,.77,.46);
    }
    box('steel',x,z,34.8,2,1,14);
    if(cable.length){
      const start=cable.at(-1);
      for(let i=1;i<=6;i++){
        const t=i/6,a=cable.at(-1);
        const c=start.clone().lerp(new THREE.Vector3(x,y,z),t);c.y-=t*(1-t)*10;
        const dx=c.x-a.x,dy=c.y-a.y,dz=c.z-a.z;
        for(const side of [-1,1])b.box('steel',(a.x+c.x)/2,(a.y+c.y)/2,(a.z+c.z)/2+side*4,
          a.distanceTo(c)+.04,.18,.18,0,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)));
        cable.push(c);
      }
    }else cable.push(new THREE.Vector3(x,y,z));
  }
  const signs=[];
  for(const [x,z] of [lower,upper]){
    const base=height(x,z);
    const station=(k,dx,dy,dz,w,h,d,color=0xffffff,rx=0,rz=0)=>b.box(k,x+dx,base+dy,z+dz,w,h,d,rx,0,rz,color);
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        station('steel',s*7,16,t*6.7,.72,36,.72);
        station('concrete',s*7,1.2,t*6.7,1.8,4.3,1.8);
        station('steel',0,12,t*6.7,.39,27,.36,0xffffff,0,s*.54);
        station('steel',s*7,12,0,.35,26,.44,0xffffff,t*.52);
      }
      station('paint',0,36.9,s*4.2,23,.6,8.65,0x617a80,s*.16);
      for(let dx=-10.5;dx<=11;dx+=2.1)station('steel',dx,37.24,s*4.2,.11,.11,8.64,0xffffff,s*.16);
      station('white',s*10.6,30.2,0,.36,.32,15);
      station('paint',s*8.4,25.67,0,.33,.08,15.58,0xeadba6);
      for(let dy=22;dy<=34;dy+=4)station('steel',0,dy,s*6.7,14.6,.27,.32);
      for(let dx=-9;dx<=9;dx+=6)station('white',dx,34.95,s*6.7,4.9,.26,.25);
      station('paint',0,33.7,s*7.26,19,2.7,.22,0x214050);
      signs.push([x===lower[0]?'六甲山　｜　配水池前':'六甲山　｜　山上駅',x,base+33.7,z+s*7.42,s>0?0:Math.PI,18.95]);
      station('paint',0,35.97,s*8.3,23,.75,.41,0xd7d0b7);
      station('steel',0,35.1,s*7.5,22,.6,.62);
      station('steel',0,27.5,s*7.4,20,.19,.18);
      for(let dx=-10;dx<=10;dx+=2.5)station('steel',dx,26.6,s*7.4,.13,2,.13);
    }
    station('concrete',0,25,0,21,.9,15.5);
    station('paint',0,25.45,0,21,.34,15.7,0x927454);
    station('paint',0,25.65,1.06,19,.07,.28,0xffc465);
    for(const u of [1.64,6.36])station('paint',0,25.64,u,20,.07,.22,0xf4d9a2);
    station('white',0,28.54,-.05,14.3,.21,.75);
    for(const s of [-1,1]){
      station('paint',s*6.25,27.08,-.01,1.4,2.66,.33,0xd7d8cb);
      station('steel',s*7,29.4,-.08,.28,7.6,.28);
    }
    station('paint',0,27,-3.1,14,2.9,5.9,0x39535a);
    station('glass',0,30.3,-3.1,13.9,3.7,5.84);
    station('paint',0,32.8,-3.1,14.2,1.4,6.2,0xe0decb);
    for(let dx=-7;dx<=7;dx+=2)station('steel',dx,30.3,-3.1,.14,3.8,5.9);
    for(const dx of [-8,8])station('white',dx,34.7,0,1.2,.35,10);
  }
  // 各翼據點有識別桿、L 形低牆和錯開的高掩體。中間保留車隊通行空間。
  for(const [i,line] of HILL_LINES.entries())for(const [j,[x,z]] of line.posts.entries()){
    const side=j?-1:1;
    for(const off of [-24,24]){
      box('stone',x+off,z+side*25,2,16,4,4);solid(x+off,z+side*25,16,4,4);
      box('concrete',x+off,z+side*25,4.1,16.6,.5,4.7);
    }
    const bx=x+8,bz=z+side*33;
    box('concrete',bx,bz,6.5,13,13,12);solid(bx,bz,13,12,13);
    box('stone',bx,bz,13.4,15.5,1.45,14.7);
    box('steel',bx-6.58,bz,9.7,.22,1.25,8);
    box('steel',bx,bz-side*6.09,9.7,8,1.25,.2);
    box('stone',bx-6.85,bz,8.8,.9,.4,9.2);
    box('paint',bx,bz+side*6.2,3,2.9,6,.29,0,0,0,0x6c786a);
    box('steel',x-13,z+side*17,6,.7,12,.7);
    box('steel',x-13,z+side*17,12,1.2,4.6,4.6);
    if(!j){
      const jp=['バスターミナル','山手診療所','渓谷橋','配水池','林道入口','避難トンネル'][i];
      box('steel',x-19,z+24,8.8,.7,17,.7);
      signs.push([jp,x-18.7,height(x-19,z+24)+16,z+24,-Math.PI/2,21]);
    }
  }
  for(const {x,z,w,d,h,type} of HILL_COVER){
    // 擋土牆、設備間及橋墩的主體就是碰撞體；護角、洩水孔和檢修門併入靜態場景。
    const skin=type===0?'stone':'concrete';
    box(skin,x,z,h/2-1,w,h+2,d);solid(x,z,w,d,h);
    box('stone',x,z,h-.35,w+.3,.7,d+.3);
    if(type===0){
      for(const dz of [-.39,.39])box('concrete',x-w/2-.7,z+dz*d,h*.46,1.7,h*.91,1.4,0,0,-.065);
      for(const y of [h*.34,h*.67])box('concrete',x-w/2-.06,z,y,.14,.22,d);
      for(const dz of [-.32,0,.32])for(const y of [3.8,9.4])
        box('steel',x-w/2-.06,z+dz*d,y,.14,.48,.74);
    }else if(x>=-470&&hillU(x)<=500){
      box('stone',x,z,h+.12,w+.52,.25,d+.52);
    }else if(type===1){
      box('steel',x+w*.15,z,h+.56,w*.39,1.12,d*.32);
      paint(x-w/2-.08,z,h*.25,.18,h*.49,d*.34,0x627374);
      for(let n=0;n<4;n++)box('steel',x-w/2-.16,z,h*.70+n*.46,.34,.25,d*.48);
    }else{
      box('steel',x,z,h+.52,w+.65,.55,d+1.2,.06);
      for(const dz of [-.22,.22])paint(x-w/2-.12,z+dz*d,4.6,.26,9.2,d*.34,0x586567);
      for(const side of [-1,1]){
        box('stone',x-w/2-.17,z+side*d*.43,h*.5,.4,h,.84);
        paint(x-w/2-.41,z+side*d*.43,3.5,.13,1.2,.85,0xd3a959);
      }
    }
  }
  const portal=hx(653);
  // 雙洞口保留實際可通過的淨空；隧道內的頂燈沿拱圈延伸。
  for(const z of [10,66]){
    for(let i=0;i<9;i++){
      const a=(i+.5)*Math.PI/9,zz=z+19*Math.cos(a),h=6+19*Math.sin(a);
      box('stone',portal,zz,h,53,3.1,7.6,-a+Math.PI/2);
    }
    for(const s of [-1,1]){box('concrete',portal,z+s*20,4,54,8,3.8);solid(portal,z+s*20,54,3.8,8);}
    for(const x of [-21,-9,4,17].map(d=>portal+d))box('white',x,z,24,.8,.28,2.6);
  }
  for(const [z,d] of [[-13,7],[39,12],[90,9]]){
    box('stone',portal-2,z,12,55,24,d);solid(portal-2,z,55,d,25);
  }
  const ambulance=new THREE.Group();root.add(ambulance);
  const cars=new PropBatch(materials);
  for(const dx of [0,-15,-30]){
    cars.box('white',dx,2,0,9,3.5,3.8);
    cars.box('glass',dx+2.8,3.3,0,2.6,1.6,3.9,0,0,-.12);
    cars.box('paint',dx,1.9,0,9.1,.39,3.86,0,0,0,0xad4a40);
    cars.box('paint',dx+.7,4.1,0,2,.43,3,0,0,0,0xb94d46);
    for(const s of [-1,1])for(const a of [-2.9,2.8])cars.add('steel',tire,dx+a,.8,s*1.88,.8,.8,.43);
  }
  cars.finish(ambulance);
  // 救護車的細節模型到了就換掉方塊車：三台合成一份，車頭轉向 +X
  vehicleParts('van.glb').then(list=>{
    if(!list?.[0])return;
    ambulance.clear();
    for(const [part,look] of Object.entries({body:{roughness:.34,metalness:.14},dark:{roughness:.9},metal:{roughness:.3,metalness:.7},glass:{roughness:.06,transparent:true,opacity:.62,envMapIntensity:1.5},lights:{roughness:.2}})){
      const g=refill(new THREE.BufferGeometry(),flatten(list[0],[part],new THREE.Matrix4().makeRotationY(Math.PI/2).scale(new THREE.Vector3(1.5,1.5,1.5))));
      const m=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({vertexColors:true,...look}),3);
      [0,-15,-30].forEach((x,i)=>m.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,0,0)));
      m.name='救護車・'+part;m.frustumCulled=false;m.castShadow=part!=='glass';m.receiveShadow=true;ambulance.add(m);
    }
  });
  b.finish(root,900);cyl.dispose();tire.dispose();pole.dispose();
  const rescue=new THREE.Group(),car=new PropBatch(materials);
  rescue.name='山麓醫療纜車';
  const panel=(x,y,z,w,h,d,tint,rz=0)=>car.box('paint',x,y,z,w,h,d,0,0,rz,tint);
  panel(0,-.23,0,2.9,.54,.7,0x262d32);
  panel(0,-2,0,.38,3.8,.48,0x415059);
  panel(0,-3.7,0,7.6,.42,4.9,0xd8d7c6);
  car.box('glass',0,-5.22,0,7.2,2.7,4.5);
  panel(0,-7.34,0,7.5,1.85,4.7,0xba5031);
  panel(0,-6.7,0,7.53,.29,4.76,0xf9e3b0);
  for(const side of [-1,1])for(const x of [-3.56,-1,1,3.56])panel(x,-5.12,side*2.25,.18,2.55,.2,0xbfc6bd);
  for(const s of [-1,1]){
    panel(s*3.58,-5.18,0,.17,2.75,.17,0xbfc6bd);
    panel(s*3.76,-7.46,0,.12,.37,1.7,0xf3e7d8);
    panel(s*3.76,-7.46,0,.12,1.27,.4,0xf3e7d8);
    panel(s*.66,-2.2,0,.24,3.16,.23,0x93a098,s*.38);
    panel(0,-7.46,s*2.37,1.7,.36,.13,0xf3e7d8);
    panel(0,-7.46,s*2.37,.4,1.25,.13,0xf3e7d8);
  }
  panel(0,-8.3,0,7.37,.33,4.63,0x555a50);
  car.finish(rescue);root.add(rescue);
  // 落石封後路：新路段入口橫跨整條坡麓的一排岩塊。平時碰撞沉在地下，車隊與友軍都過了才落下
  const slides=HILL_STRETCH.slice(0,5).map(([a])=>{
    const boxes=[];
    for(let z=(world.bounds?.z0??-470)-6,i=0;z<(world.bounds?.z1??420)+10;z+=8.4,i++){
      const q=Math.abs(wave(a,i*3.1)),x=a+46+(q-.5)*9,y=height(x,z);
      const bar={x0:x-5-q*3,x1:x+5+q*3,z0:z-5-q*3,z1:z+5+q*3,top:-1e4,on:y+8+q*4,x,z,y,q,i};
      boxes.push(bar);world.addCollider(bar);
    }
    return {x:a+46,boxes,on:false,mesh:null};
  });
  function slide(k,on){
    const s=slides[k];if(!s||s.on===on)return;
    s.on=on;for(const c of s.boxes)c.top=on?c.on:-1e4;
    if(on&&!s.mesh&&world.fieldRock){
      const o=new THREE.Object3D(),m=s.mesh=new THREE.InstancedMesh(world.fieldRock.geo,world.fieldRock.mat,s.boxes.length*3);
      s.boxes.forEach(({x,z,y,q,i},n)=>{for(let j=0;j<3;j++){
        const size=(j?3+q*3:7+q*4.5)*(j===2?.7:1),a=i*2.4+j*2;
        o.position.set(x+(j?Math.cos(a)*7:0),y-(j?0:1)+(j===1?5*q:0),z+(j?Math.sin(a)*7:0));o.rotation.set(a,a*1.7,a*.6);o.scale.set(size,size*(.7+q*.3),size*(1.05-q*.2));
        o.updateMatrix();m.setMatrixAt(n*3+j,o.matrix);
      }});
      m.name='山麓落石';m.castShadow=m.receiveShadow=true;m.userData.fieldGeometry=true;m.computeBoundingSphere();root.add(m);
    }
    if(s.mesh)s.mesh.visible=on;
  }
  let progress=1,drive=0;
  function cabin() {
    const n=progress*(cable.length-1),i=Math.min(Math.floor(n),cable.length-2);
    rescue.position.lerpVectors(cable[i],cable[i+1],n-i);rescue.position.z+=4;
    rescue.rotation.y=-Math.atan2(cable[i+1].z-cable[i].z,cable[i+1].x-cable[i].x);
  }
  cabin();
  const atlas=signAtlas(root,signs);
  const flags=new THREE.InstancedMesh(mergeGeometries([-1,0,1].flatMap(u=>[-1,1].map(v=>new THREE.CylinderGeometry(.52,.52,.5,14).rotateZ(Math.PI/2).translate(-.1,v*.82,u*1.32)))),new THREE.MeshBasicMaterial({color:0xffffff}),12);
  flags.userData.fieldGeometry=true;root.add(flags);
  const matrix=new THREE.Matrix4(),color=new THREE.Color();
  for(const [i,line] of HILL_LINES.entries())for(const [j,[x,z]] of line.posts.entries()){
    const zz=z+(j?-17:17);
    flags.setMatrixAt(i*2+j,matrix.makeTranslation(x-13.65,height(x-13,zz)+12,zz));
    flags.setColorAt(i*2+j,color.setHex(0x586462));
  }
  // On the ridge, stay outside the waiting hall and inside the forest-road wall.
  const ridgeOffset=[-6,0,0,0,5,0];
  const convoyRoute=lane=>[[-577,10],...HILL_LINES.map((line,i)=>{
    const [x,z]=line.posts[lane];
    return [x,lane?z+ridgeOffset[i]:z];
  }),HILL_EXIT,[HILL_EXIT[0]+61,10]];
  let escapeRoad=convoyRoute(0);
  let section=0,travel=0,destination=0;
  function park() {
    const [x,z]=escapeRoad[section],[gx,gz]=escapeRoad[Math.min(escapeRoad.length-1,section+1)];
    const length=Math.max(1,Math.hypot(gx-x,gz-z));
    const t=Math.min(1,travel/length),px=x+(gx-x)*t,pz=z+(gz-z)*t;
    ambulance.position.set(px,height(px,pz),pz);
    if(section<escapeRoad.length-1)ambulance.rotation.y=-Math.atan2(gz-z,gx-x);
    ambulance.visible=section<escapeRoad.length-1;
  }
  return {
    signal(i,j,owned){flags.setColorAt(i*2+j,color.setHex(owned?0x3bd5c4:0xfb6947));flags.instanceColor.needsUpdate=true;},
    slides,slide,
    reset(sec,route){slides.forEach((_,k)=>slide(k,k<sec-1));escapeRoad=convoyRoute(route==='ridge'?1:0);section=destination=sec;travel=0;park();drive=0;progress=1;cabin();},
    dispatchMedics(){drive=-1;},
    cancelMedics(){drive=1;},
    advance(sec){destination=sec;},
    update(dt){
      if(drive){
        progress=THREE.MathUtils.clamp(progress+drive*dt/23,0,1);cabin();
        if(progress===0||progress===1)drive=0;
      }
      if(section>=destination)return;
      const [x,z]=escapeRoad[section],[gx,gz]=escapeRoad[section+1];
      travel+=dt*30;
      if(travel>=Math.hypot(gx-x,gz-z)){section++;travel=0;}
      park();
    },
    get convoyPosition(){return ambulance.position;},
    get evacuated(){return section===escapeRoad.length-1;},
    dispose(){flags.material.dispose();atlas?.dispose();Object.values(materials).forEach(m=>m.dispose());},
  };
}
