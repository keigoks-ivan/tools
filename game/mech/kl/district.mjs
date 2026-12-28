
import * as THREE from 'three';
import {Faces,facadeMaps,tileWidths} from '../city-facades.mjs';
import {fieldMaterial,signAtlas} from '../front-scenery.mjs';
import {fieldTreeGeometry} from '../fieldart.js';
import {carGeometry} from '../env.js';
import {instancedCarMaterial} from '../car-material.js';
import {districtLandmark,twinTowers} from './landmarks.mjs?v=4';
import {lawnMask,roadLook,trimLook} from '../side-look.mjs?v=3';
import {valleyFrame} from './valley.mjs';
import {createConvoy} from './traffic.mjs';
import {buildPenang,createFerries} from './penang.mjs';
import {dressRoute} from './route-life.mjs';
import {neighbourhood} from './neighbourhood.mjs';
import {buildPark} from './park.mjs';

const districts=['brickfields','market','merdeka','kampung','bintang','titiwangsa','klcc','penang'];
const pastels=[0xcebd9c,0xa8bcad,0xc99e8f,0xc2b693,0x9bb9bf,0xd0c6b3];
const plaster=0xd8ceb7,shade=0x484e4a,iron=0x637276,terracotta=0x945d4c;
function archGeometry(){
  const shape=new THREE.Shape();
  shape.moveTo(-.5,1);shape.lineTo(.5,1);shape.lineTo(.5,0);shape.lineTo(.38,0);
  shape.bezierCurveTo(.38,.80,-.38,.80,-.38,0);shape.lineTo(-.5,0);shape.closePath();
  return new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:9}).translate(0,0,-.5);
}
function starPrism(){
  const s=new THREE.Shape();
  const point=(a,r)=>[r*Math.cos(a),r*Math.sin(a)];
  s.moveTo(1,0);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    s.lineTo(...point(a+.12,.885));
    s.quadraticCurveTo(...point(a+Math.PI/8,1.065),...point(a+Math.PI/4-.12,.885));
    s.lineTo(...point(a+Math.PI/4,1));
  }
  s.closePath();
  return new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:3}).translate(0,0,-.5).rotateX(-Math.PI/2);
}
// An entire palm crown is one repeated mesh. Split leaflets leave sky visible through the tips.
function palmCrown(){
  const vertices=[];
  for(let i=0;i<11;i++){
    const a=i*2.4,cs=Math.cos(a),sn=Math.sin(a),len=3.2+.55*Math.sin(i*4.2);
    const point=(t,off,drop)=>[cs*t*len-sn*off,1.18*Math.sin(t*Math.PI)-1.35*t*t+drop,sn*t*len+cs*off];
    for(let j=0;j<10;j++){
      const t=j/10;
      for(const side of [-1,1]){
        const width=(.09+.62*Math.sin(Math.PI*(t+.07)))*side;
        vertices.push(...point(t,0,0),...point(t+.067,0,0),...point(t+.16,width,-.21));
      }
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return g;
}
export function buildKL(world,root){
  const route=world.fieldRoute,id=route.district,di=districts.indexOf(id);
  if(di<0)throw Error('Unknown Kuala Lumpur district '+id);
  root.name='吉隆坡・'+id;
  const frame=valleyFrame(id);world.bearingOffset=frame.bearing;
  world.terrainMesh?.material.userData.setDistrict(frame);
  let seed=41161+di*981;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pick=list=>list[Math.floor(rand()*list.length)];
  const standard=(roughness,metalness,extra={})=>new THREE.MeshStandardMaterial({roughness,metalness,...extra});
  const facades=facadeMaps(world).map(([map,normalMap,roughnessMap],i)=>new Faces(world.cityFacade?.([0,1,3,4][i])??new THREE.MeshStandardMaterial({
    vertexColors:true,map:map??null,normalMap:normalMap??null,roughnessMap:roughnessMap??null,
    normalScale:new THREE.Vector2(.22,.22),roughness:i===0?.42:.83,metalness:i===0?.33:.035
  }),true));
  const A=world.A||{},lawns=[],solids=[];
  if(typeof document!=='undefined' && !world.klStreetTexture){
    const url=new URL('./street-materials.webp',import.meta.url);
    // This district asset is versioned with its module; the shared-asset CDN is pinned independently.
    world.klStreetTexture=new THREE.TextureLoader(new THREE.LoadingManager()).load(url.href);
    world.klStreetTexture.colorSpace=THREE.SRGBColorSpace;world.klStreetTexture.anisotropy=4;
  }
  if(typeof document!=='undefined' && !world.klCityTexture){
    world.klCityTexture=new THREE.TextureLoader(new THREE.LoadingManager()).load(new URL('./metropolitan.webp',import.meta.url).href);
    world.klCityTexture.colorSpace=THREE.SRGBColorSpace;world.klCityTexture.anisotropy=4;
  }
  const cityFaces=new Faces(standard(.57,.16,{vertexColors:true,map:world.klCityTexture??null}));
  const streetFaces=new Faces(standard(.81,.06,{vertexColors:true,map:world.klStreetTexture??null}));
  function panel(pts,tile,tint,faces=streetFaces){
    const x=(tile%2)*.5,y=tile<2?.5:0,lo=.0015,hi=.4985;
    faces.quad(pts,[[x+lo,y+lo],[x+hi,y+lo],[x+hi,y+hi],[x+lo,y+hi]],tint);
  }
  function cladding(x,z,w,d,base,h,tile,tint){
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
    for(const [u,v] of [[[a,e],[b,e]],[[b,c],[a,c]],[[a,c],[a,e]],[[b,e],[b,c]]])
      panel([[u[0],base,u[1]],[v[0],base,v[1]],[v[0],base+h,v[1]],[u[0],base+h,u[1]]],tile,tint);
  }
  function cityWall(x,z,w,d,h,tile,tint=0xffffff,base=0){
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
    for(const [u,v] of [[[a,e],[b,e]],[[b,c],[a,c]],[[a,c],[a,e]],[[b,e],[b,c]]]){
      const nx=Math.max(1,Math.round(Math.hypot(v[0]-u[0],v[1]-u[1])/(tile===2?19:24)));
      const ny=Math.max(1,Math.round(h/(tile===2?6:18)));
      const point=(i,j)=>[u[0]+(v[0]-u[0])*i/nx,base+h*j/ny,u[1]+(v[1]-u[1])*i/nx];
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)
        panel([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],tile,tint,cityFaces);
    }
  }
  function roof(x,z,w,d,y){
    const nx=Math.ceil(w/36),nz=Math.ceil(d/36);
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const a=x-w/2+i*w/nx,b=a+w/nx,c=z-d/2+j*d/nz,e=c+d/nz;
      panel([[a,y,c],[a,y,e],[b,y,e],[b,y,c]],3,0xe2e0d8,cityFaces);
    }
  }
  const turf=standard(.96,0,{vertexColors:true,map:world.A?.grassD??null});
  if(turf.map)turf.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 uv=vMapUv;
      float blades=texture2D(map,uv).g+texture2D(map,uv*.37+vec2(.16,.43)).g;
      float mottling=sin(uv.x*1.8+sin(uv.y*1.1))*cos(uv.y*.61);
      diffuseColor.rgb*=mix(vec3(.12,.19,.067),vec3(.33,.34,.15),clamp(.28+.28*mottling+.5*blades,0.,1.))*(.55+1.32*blades);`);
  };
  // Fade the contact shadow outwards from the foundations, even when the sun's
  // shadow map is centred on the other side of the district. One batched overlay.
  const occlusion=new Faces(new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,blending:THREE.MultiplyBlending,depthWrite:false,toneMapped:false,fog:false}));
  function shade(x,z,w,d,y,reach){
    const ring=r=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,b])=>[x+a*(w*.5+r),y,z+b*(d*.5+r)]);
    const inner=ring(-.1),outer=ring(reach);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      occlusion.quad([inner[i],outer[i],outer[j],inner[j]],[[0,0],[0,1],[1,1],[1,0]],0xffffff);
      const n=occlusion.col.length;occlusion.col.fill(.68,n-12,n-9);occlusion.col.fill(.68,n-3,n);
    }
  }
  const floors={
    road:new Faces(roadLook(fieldMaterial(world,0xffffff,.84,.05,'asphalt',true),A,{key:id==='penang'?'penang':'kl',lines:[14,id==='penang'?11.8:13.1],shade:.72})),
    pavement:new Faces(roadLook(fieldMaterial(world,0xffffff,.88,.03,'asphalt',true),A,{lots:.5,key:'kl-lot'})),
    grass:new Faces(turf),
  };
  const batches=new Map(),signs=[],pose=new THREE.Object3D(),col=new THREE.Color();
  const bucket=(key,geo,material,owned=true)=>batches.set(key,{geo,material,owned,matrices:[],colors:[]});
  bucket('solid',new THREE.BoxGeometry(),trimLook(standard(.72,.08),A));
  bucket('window',new THREE.BoxGeometry(),standard(.21,.42));
  bucket('signal',new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
  if(id==='bintang')bucket('train',new THREE.BoxGeometry(),standard(.29,.33));
  bucket('paint',new THREE.BoxGeometry(),standard(.84,.025));
  bucket('pole',new THREE.CylinderGeometry(.82,1,1,12),trimLook(standard(.64,.19),A,{steel:true}));
  bucket('arch',archGeometry(),trimLook(standard(.82,.03),A));
  bucket('dome',new THREE.LatheGeometry([[.75,0],[.97,.16],[1,.33],[.89,.51],[.62,.70],[.23,.86],[.025,1]].map(([x,y])=>new THREE.Vector2(x,y)),20),standard(.48,.42));
  bucket('dial',new THREE.SphereGeometry(1,16,8),standard(.64,.15));
  bucket('star',starPrism(),standard(.29,.54));
  bucket('spire',new THREE.ConeGeometry(1,1,16),standard(.27,.63));
  const waterClock={value:0},fanfare={value:0};
  if(id==='klcc'){
    const arc=new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,0,0),new THREE.Vector3(.45,2,0),new THREE.Vector3(1,0,0));
    const spray=standard(.22,.04,{emissive:0x59828a});
    spray.onBeforeCompile=shader=>{
      shader.uniforms.fountainTime=waterClock;shader.uniforms.fanfare=fanfare;
      shader.vertexShader='uniform float fountainTime,fanfare;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float beat=.5+.5*sin(fountainTime*2.1+instanceMatrix[3].x*.3+instanceMatrix[0].z*4.);
        transformed.y*=.74+.31*beat+fanfare*(.55+.30*beat);`);
    };
    bucket('jet',new THREE.TubeGeometry(arc,14,.088,5,false),spray);
  }
  bucket('frond',palmCrown(),standard(.85,0,{side:THREE.DoubleSide}));
  if(typeof document!=='undefined'){
    world.prepareFoliage();
    world.klTree??=fieldTreeGeometry(false,1,true);
    bucket('tree',world.klTree,world.fieldTreeMaterial,false);
    bucket('rainTree',world.fieldTrees[1],world.fieldTreeMaterial,false);
    bucket('shrub',world.fieldShrub,world.fieldTreeMaterial,false);
  }
  bucket('car',carGeometry(1),instancedCarMaterial(world.A?.rubD),false);
  function put(k,x,y,z,w,h,d,tint,ry=0,rx=0,rz=0){
    const b=batches.get(k);pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz,'YXZ');pose.scale.set(w,h,d);pose.updateMatrix();
    b.matrices.push(pose.matrix.clone());b.colors.push(tint);
  }
  const box=(x,y,z,w,h,d,tint,...rot)=>put('solid',x,y,z,w,h,d,tint,...rot);
  const pane=(...args)=>put('window',...args);
  const wall=(x,z,w,d,top,bottom)=>{if(bottom===undefined&&w*d>4)solids.push([x,z,w,d]);world.addCollider({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top,...(bottom===undefined?{}:{bottom})});};
  const sign=(...args)=>signs.push(args);
  function beam(a,b,w,h,tint){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dy,dz);
    box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,h,length,tint,Math.atan2(dx,dz),-Math.asin(dy/length));
  }
  function ground(k,x,z,w,d,y,tint,scale=6){
    const pts=[[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]];
    if(k==='grass'&&y<.3)lawns.push([x,z,w,d]);else if(k!=='grass'&&y>.12)solids.push([x,z,w,d]);
    floors[k].quad(pts,pts.map(v=>[v[0]/scale,v[2]/scale]),tint);
  }
  function ribbon(kind,points,width,y,tint,scale){
    const edges=points.map(([x,z],i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],k=width*.5/Math.hypot(dx,dz);
      return [[x+dz*k,y,z-dx*k],[x-dz*k,y,z+dx*k]];
    });
    for(let i=1;i<edges.length;i++){
      const pts=[...edges[i-1],edges[i][1],edges[i][0]];
      floors[kind].quad(pts,pts.map(([x,,z])=>[x/scale,z/scale]),tint);
    }
  }
  function lake(outline,color,name='tasik',level=.31){
    const s=new THREE.Shape(outline.map(([x,z])=>new THREE.Vector2(x,-z)));
    const g=new THREE.ShapeGeometry(s).rotateX(-Math.PI/2).translate(0,level,0);
    const m=new THREE.Mesh(g,standard(.14,.30,{color:new THREE.Color(color).multiplyScalar(name==='tasik'?.42:1),normalMap:world.A?.asphN??null,normalScale:new THREE.Vector2(.10,.19)}));
    const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/22,uv.getY(i)/11);
    if(name==='tasik'){
      // Wind shear on the reflected skyline and concentric wakes under the jets.
      // The reflection still comes from a single environment capture per district.
      m.material.onBeforeCompile=shader=>{
        shader.uniforms.lakeClock=waterClock;
        shader.vertexShader='varying vec2 lakeCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlakeCoord=position.xz;');
        shader.fragmentShader='varying vec2 lakeCoord; uniform float lakeClock;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec2 p=lakeCoord;
          vec2 distortion=.55*sin(p.yx*.91+lakeClock*.31)+.28*sin(p.xy*.61-lakeClock*.63);
          p+=distortion;
          float calm=smoothstep(28.,220.,distance(cameraPosition.xz,p));
          float wave=sin(dot(p,vec2(1.8,4.28))+1.44*lakeClock+sin(p.x*.83))*.52;
          wave+=.35*sin(dot(p,vec2(-.63,2.93))-.78*lakeClock);
          float ripple=sin(dot(p,vec2(7.65,-2.42))+lakeClock*2.4+wave);
          ${id==='klcc'?`
            float ring=length((p-vec2(156.,148.))*vec2(.48,1.));
            float splash=1.-smoothstep(0.,5.,min(abs(ring-9.),ring));
            wave+=.65*splash*sin(ring*5.-lakeClock*6.);
            diffuseColor.rgb+=vec3(.09,.18,.19)*splash*(.48+.51*ripple);`:''}
          normal=normalize(normal+mat3(viewMatrix)*vec3(.038*ripple,0.,.092*wave)*(1.-.74*calm));`);
      };
      m.material.customProgramCacheKey=()=>id+'-wind';
    }
    m.name=name;m.receiveShadow=true;m.userData.fieldGeometry=m.userData.fieldMaterial=true;root.add(m);return m;
  }
  function tree(x,z,k=1,palm=false){
    const angle=rand()*6.28;
    if(palm){
      const height=(8.5+rand()*2)*k;
      put('pole',x,height/2,z,.26*k,height,.26*k,0x877a60);
      put('frond',x,height,z,1.23*k,k,1.23*k,pick([0x68864c,0x587243,0x768a4e]),angle);
    }else if(batches.has('tree'))put('tree',x,.065,z,k*1.53,k*1.28,k*1.37,0xabc695,angle);
  }
  function shrub(x,z,k){
    if(batches.has('shrub'))put('shrub',x,.20,z,k,k,k,Math.sin(x+z)>0?0xabc585:0x8eba88,x+z);
  }
  const blocks=neighbourhood({put,box,ground,wall,cladding,roof,cityWall,panel,tree,shrub,beam,shade});
  function facade(x,z,w,d,h,style,tint,base=0){
    const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,T=tileWidths[style];
    // 起火的樓：由座標決定，不動建築亂數。火在朝街的一面，樓頂冒煙
    const lot=k=>Math.abs(Math.sin(x*3.71+z*9.13+k*37.7)*9631.77)%1,[cols,rows]=[[16,10],[12,8],[6,6],[6,6]][style];
    const burning=!base&&h>13&&Math.abs(x)<640&&Math.abs(z)<640&&lot(1)<.12,side=z<80?0:1,live=lot(5)<.6?1:0;let index=-1;
    for(const [a,b] of [[[x0,z1],[x1,z1]],[[x1,z0],[x0,z0]],[[x0,z0],[x0,z1]],[[x1,z1],[x1,z0]]]){
      const u=Math.hypot(b[0]-a[0],b[1]-a[1])/T,lit=burning&&++index===side,along=.3+.4*lot(3),level=(Math.floor(h*(.3+.32*lot(4))/T*rows)+.5);
      if(lit&&live&&world.smokeSites&&world.smokeSites.length<12)world.smokeSites.push(new THREE.Vector3(a[0]+(b[0]-a[0])*along,h*.97,a[1]+(b[1]-a[1])*along));
      facades[style].quad([[a[0],base,a[1]],[b[0],base,b[1]],[b[0],base+h,b[1]],[a[0],base+h,a[1]]],[[0,0],[u,0],[u,h/T],[0,h/T]],tint,lit?.62:burning?.1:0,lit?[u*along*cols,level,live]:[-99,-99,0]);
    }
  }
  function tower(x,z,w,d,h,style,far=false){
    const paint=pick([0xe1e1d5,0xc7d3cd,0xd3c9c0,0xc5ced1]);
    const contemporary=!far && h>28 && (di===4 || di===6 || Math.sin(x*.47+z*.3)>.08);
    const cut=.105+.175*(.5+.5*Math.sin(x*1.4+z));
    if(contemporary){
      // Chamfered curtain walls catch the light at different angles. Vertically
      // continuous UVs keep the mullion spacing consistent through each setback.
      const levels=[[0,.98],[h*.18,.98],[h*.18,.87],[h*.79,.87],[h*.79,.76],[h,.76]];
      const span=.5-cut;
      const outline=[[-span,.5],[span,.5],[.5,span],[.5,-span],[span,-.5],[-span,-.5],[-.5,-span],[-.5,span]];
      for(let j=1;j<levels.length;j++){
        const [y0,k0]=levels[j-1],[y1,k1]=levels[j];
        for(let i=0;i<8;i++){
          const a=outline[i],b=outline[(i+1)%8],xyz=(v,y,k)=>[x+v[0]*w*k,y,z+v[1]*d*k];
          const pts=[xyz(a,y0,k0),xyz(b,y0,k0),xyz(b,y1,k1),xyz(a,y1,k1)];
          const repeat=Math.hypot((b[0]-a[0])*w,(b[1]-a[1])*d)/tileWidths[style];
          facades[style].quad(pts,[[0,y0/32],[repeat,y0/32],[repeat,y1/32],[0,y1/32]],paint);
        }
      }
      box(x,h+.22,z,w*.57,.44,d*.72,iron);
      box(x,h+.22,z,w*.73,.44,d*.55,iron);
      for(const side of [-1,1]){
        box(x,4.7,z+side*d*.51,w*.72,.32,4.6,0xaab7ae);
        for(const u of [-.29,.29])box(x+u*w,2.35,z+side*(d*.5+1.2),.32,4.7,.32,iron);
      }
    }else{
      facade(x,z,w,d,h,style,paint);box(x,h+.35,z,w+.6,.7,d+.6,0x8d9795);
    }
    if(far && h>52){
      const upper=h*(.06+rand()*.15);
      facade(x,z,w*.69,d*.74,upper,style,paint,h+.7);
      box(x,h+upper+.9,z,w*.70,.46,d*.75,0x9faaa9);
      if(h>100)put('pole',x,h+upper+4,z,.3,7,.3,iron);
    }
    if(!far){
      wall(x,z,w,d,h+.7);
      blocks.skyline(x,z,w,d,h,contemporary);
      box(x+2,h+1.65,z-2,w*.47,2.6,d*.48,0x9a9e96);
      if(h>45&&!contemporary)for(let y=8;y<h-2;y+=style===0?12:8){
        box(x,y,z-d/2,w*.96,.48,1.1,0xa9b0a9);
        if(style!==0)box(x,y+.67,z-d/2-.4,w*.89,.8,.16,0x88938f);
      }
      if(h>90&&!contemporary){
        facade(x,z,w*.71,d*.72,8.6,style,paint,h+.7);
        box(x,h+9.5,z,w*.72,.46,d*.73,0x9faaa9);
      }
    }
  }
  const business=['KEDAI KOPI','KEDAI RUNCIT','RESTORAN','KEDAI BUKU','BAKERI','KLINIK'];
  function shophouse(x,z,side,w,h,tint){
    const d=17,front=z+side*d/2;
    cladding(x,z,w,d,.2,h,rand()<.55?0:1,pick([0xf9f6e3,0xe0eae3,0xcbdad6,0xf6e2cd]));
    wall(x,z,w,d,h+.2);
    box(x,h+.42,front,w,.57,.73,tint);
    box(x,3.68,front+side*1.25,w+.10,.22,3.45,pick([0x898879,0x778d83,terracotta]));
    for(const off of [-.46,.46])box(x+w*off,1.84,front+side*2.68,.34,3.67,.42,plaster);
    blocks.shop(x,z,w,d,h,front,side);
    if(Math.abs(x)<275 && Math.abs(z)<320){
      // Projecting party walls and recessed louvres give the five-foot way depth at street level.
      box(x-w*.47,h*.53,front+side*.16,.3,h, .46,plaster);
      for(const off of [-.25,0,.25]){
        const xx=x+w*off;
        box(xx,h*.70,front+side*.21,w*.19,h*.27,.24,0x536965);
        box(xx,h*.55,front+side*.39,w*.22,.21,.64,plaster);
        box(xx,h*.85,front+side*.34,w*.23,.28,.57,tint);
      }
      box(x+w*.30,4.9,front+side*.53,1.05,.72,.65,0xa6aaa0);
    }
    if(signs.length<24 && rand()<.11)sign(pick(business),x,4.37,front+side*.45,side>0?0:Math.PI,w*.84);
  }
  function village(x,z,k){
    const h=4.3*k,w=9.4*k,d=13*k,base=1.48*k;
    blocks.garden(x,z,k);
    const paint=pick([0x977552,0xa29b75,0xacb1a0,0x728c80,0xb29879]);
    for(const sx of [-1,1])for(const sz of [-1,1])box(x+sx*w*.40,base/2,z+sz*d*.40,.46,base,.48,0x655746);
    cladding(x,z,w,d,base,h,2,pick([0xf3e9d9,0xcadacc,0xd4d3c1,0xdcbfa6]));wall(x,z,w,d,h+base);
    const ridge=base+h+w*.29,eaves=base+h-.17,left=x-w*.61,right=x+w*.61,back=z+d*.57,front=z-d*.57;
    panel([[left,eaves,front],[left,eaves,back],[x,ridge,back],[x,ridge,front]],3,paint);
    panel([[x,ridge,front],[x,ridge,back],[right,eaves,back],[right,eaves,front]],3,paint);
    for(const sz of [-1,1]){
      const zz=z+sz*d*.50;
      // The end wall fills the gable under the pitched metal sheets.
      box(x,base+h+.42,zz,w*.64,.87,.23,paint);
      beam([left,eaves,zz],[x,ridge,zz],.28,.24,plaster);
      beam([x,ridge,zz],[right,eaves,zz],.28,.24,plaster);
    }
    box(x,base,z-d*.60,w*.75,.35,d*.24,paint);
    box(x,base+h*.82,z-d*.60,w*.85,.25,d*.30,0x907963,0,-.18);
    for(const sx of [-1,1])box(x+sx*w*.34,base+h*.42,z-d*.70,.18,h*.85,.18,paint);
    if(Math.abs(x)<360 && Math.abs(z)<360){
      for(let j=0;j<4;j++)box(x,base*(1-(j+.5)/4)/2,z-d*.73-j*.36,2.1*k,base*(1-(j+.5)/4),.44,0x847663);
      for(const sx of [-1,1]){
        box(x+sx*w*.265,base+1.05,z-d*.705,w*.23,.14,.16,plaster);
        for(let j=0;j<4;j++)box(x+sx*w*(.17+j*.057),base+.56,z-d*.705,.10,1.05,.10,paint);
        box(x+sx*w*.51,base+h*.74,z+d*.15,.9,.16,2.4,plaster,0,0,sx*.19);
      }
    }
  }
  const lakeBlock=(x,z)=>id==='titiwangsa' && x>=-160 && x<320 && z>=-160 && z<320;
  const landmarkBlock=(x,z)=>x===80 && z===80 && ['klcc','market','merdeka','bintang'].includes(id) || id==='merdeka'&&x===80&&z===-80;
  // Asphalt is continuous at junctions. Segments meet at a shared edge to avoid coplanar surfaces.
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
    const x=i*160,z=j*160,open=lakeBlock(x,z);
    if(id==='penang' && x>320)continue;
    const park=id==='klcc' && x>=0 && x<320 && z>=0 && z<320;
    if(park){
      ground('grass',x+80,z+80,160,160,.20,0xb1bf89,7);
      if(x===0||z===0)ground('road',x,z,28,28,.29,0xe0ddd5);
      if(z===0)ground('road',x+80,z,132,28,.29,0xe0ddd5);
      if(x===0)ground('road',x,z+80,28,132,.29,0xe0ddd5);
      if(x===160)ground('road',320,z+80,28,132,.29,0xe0ddd5);
      if(z===160)ground('road',x+80,320,132,28,.29,0xe0ddd5);
      continue;
    }
    if(!open || x===-160 || z===-160)ground('road',x,z,28,28,.14,0xf0efea);
    const east=(!open || z===-160) && !(id==='penang' && x===320),south=!open || x===-160;
    if(east && i<4){
      ground('road',x+80,z,132,28,.14,0xf0eeea);
      for(let q=24;q<150;q+=16)put('paint',x+q,.18,z,6,.055,.15,0xdddac7);
    }
    if(south && j<4){
      ground('road',x,z+80,28,132,.14,0xe6e5df);
      for(let q=24;q<150;q+=16)put('paint',x,.18,z+q,.15,.055,6,0xdddac7);
    }
    if(i>=4||j>=4 || id==='penang' && x>=320)continue;
    const cx=x+80,cz=z+80;
    if(open){
      ground('grass',cx,cz,160,160,.095,0xc3cb98,9);
      for(let n=0;n<9;n++){
        const px=cx+(rand()-.5)*134,pz=cz+(rand()-.5)*134;
        if(Math.hypot((px-45)/200,(pz-78)/198)>1.12)tree(px,pz,1+rand()*.45);
      }
      continue;
    }
    const green=id==='kampung'||landmarkBlock(cx,cz)&&id==='merdeka'&&cz<0;
    ground(green?'grass':'pavement',cx,cz,132,132,.20,green?0xd1cd99:(di===4||di===6?0xb4b1a5:0xd7cdb9),green?10:5);
    // Concrete kerbs, storm grates and shaded five-foot ways separate foot traffic from the carriageway.
    for(const side of [-1,1]){
      box(cx,.18,cz+side*66,132,.36,.34,0xaaaba0);
      box(cx+side*66,.18,cz,.34,.36,132,0xaaaba0);
      if(Math.abs(cx)<500&&Math.abs(cz)<500){
        box(cx+side*35,.168,cz-66.8,1.8,.035,.48,0x515957);
        for(let j=0;j<8;j++)box(cx+side*35-.73+j*.2,.195,cz-66.8,.054,.035,.45,iron);
      }
    }
    if(id==='penang')continue;
    if(landmarkBlock(cx,cz))continue;
    const urban=id==='klcc'||id==='bintang',near=Math.abs(cx)<515 && Math.abs(cz)<515;
    const seedBefore=seed;
    let terrace=false;
    if(id==='kampung'&&near){
      for(let a=0;a<3;a++)for(let b=0;b<3;b++){
        const px=cx+(a-1)*38+(rand()-.5)*12,pz=cz+(b-1)*37+(rand()-.5)*11;
        village(px,pz,.85+rand()*.50);tree(px+12,pz+5,.84+rand()*.43,rand()<.62);
      }
    }else if((!urban && id!=='titiwangsa' && rand()<.77 || (id==='bintang'&&rand()<.34)) && near){
      for(const side of [-1,1]){
        const half=rand()>.5?4:5,w=110/(half*2);
        for(let n=0;n<2*half;n++)shophouse(cx-55+(n+.5)*w,cz+side*48,side,w-.16,7.4+rand()*3.6,pick(pastels));
      }
      tower(cx,cz,36+rand()*16,34,12+rand()*23,2);
      terrace=true;
    }else{
      for(const side of [-1,1]){
        const w=27+rand()*16,d=29+rand()*29,h=(urban?38:17)+rand()*(urban?84:42);
        tower(cx+side*(29+rand()*3),cz+(rand()-.5)*52,w,d,h,urban&&rand()>.30?0:Math.floor(rand()*4));
      }
    }
    if(near && id!=='kampung' && (!urban || terrace)){
      const next=seed;seed=seedBefore;blocks.yard(cx,cz,terrace);seed=next;
    }
    if((urban && !terrace) || !near){
      // Street-facing podiums occupy the setback between the tower plots and the pavement.
      // Keep the front row continuous but break the roofline at the service lane.
      for(const side of [-1,1]){
        const px=cx+side*18,pz=cz+side*51,w=54+(Math.abs(i+j)%3)*6,d=18,h=6.2;
        cityWall(px,pz,w,d,h,2,0xe0e1da);roof(px,pz,w,d,h+.03);wall(px,pz,w,d,h);
        box(px,h+.26,pz+side*d/2,w+.4,.49,.85,0xc1bdae);
        if(near){
          box(px,3.9,pz+side*(d*.5+1.1),w*.89,.22,2.6,0xa9b8b9);
          for(const off of [-.37,0,.37])box(px+w*off,1.95,pz+side*(d*.5+2),.24,3.9,.24,iron);
        }
      }
    }
    if(urban){
      for(const side of [-1,1]){
        const px=cx+side*55,pz=cz-side*19;
        const levels=10+((i+5)*7+(j+5)*3)%17;
        cityWall(px,pz,16,37,levels,1,0xc6d2d2);
        roof(px,pz,16,37,levels+.03);wall(px,pz,16,37,levels);
        ground('grass',px,cz+side*9,11,13,.24,0x9daa79,4);
        if(near){
          tree(px+2,cz+side*9,1.1);tree(px-2,cz+side*13,.8);
          for(let h=4;h<levels;h+=4.4)box(px+side*8,h,pz,.65,.33,36.6,0xa6b1aa);
        }
      }
    }
    for(const side of [-1,1]){
      tree(cx+side*54,cz-61,.89+rand()*.32,!(id==='titiwangsa')&&rand()<.44);
      if(near && rand()<.72)put('car',cx+side*24,.18,cz-69,1,1,1,pick([0xa3adaa,0xa64742,0xd2cfc2,0x52646e]),side>0?Math.PI:0);
    }
    if(near){
      if((di===4||di===6||di===0) && Math.abs(x)<365 && Math.abs(z)<365){
        // Stop bars, signal heads and shaded bus shelters at selected junctions.
        box(x+6.5,.23,z-15,11,.035,.45,0xd4d0bd);
        put('pole',x+14.8,3.6,z-15,.16,7.2,.16,iron);
        box(x+11.1,7.05,z-15,7.7,.22,.24,iron);
        box(x+7.6,6.2,z-15,.62,1.7,.48,0x34423f);
        put('dial',x+7.6,6.65,z-15.26,.17,.17,.08,0xbc5a48);
        if((i+j)%2===0){
          box(x+18,3.6,z+53,4.6,.27,11.8,0xa5ada5);
          pane(x+19.8,1.85,z+53,.12,3.45,10.8,0x768d8d);
          for(const off of [-4.7,0,4.7])box(x+19.9,1.82,z+53+off,.19,3.5,.2,iron);
          box(x+18.6,.9,z+53,1.1,.26,8.6,0x816f5c);
        }
      }
      const px=x+16.2,pz=z+19;
      put('pole',px,4.4,pz,.16,8.8,.16,iron);
      box(px-1.24,8.9,pz,2.75,.17,.20,iron);box(px-2.75,8.81,pz,.93,.17,.37,0xd3cdb1);

    }
  }
  // 樹池與雙層路緣置於騎樓外，獨立決定尺寸，不消耗關卡的建築亂數。
  for(let i=-3;i<=2;i++)for(let j=-3;j<=2;j++){
    const x=i*160,z=j*160;
    if(lakeBlock(x,z)||id==='penang'&&x>=320||id==='klcc'&&i>=0&&i<2&&j>=0&&j<2)continue;
    for(const side of [-1,1]){
      const y=z+80+side*65.8;
      box(x+80,.25,y,131.9,.24,.45,0xb4afa0);
      box(x+80,.20,y-side*.47,131.9,.068,.48,0x7a7465);
      if(id==='penang')continue;
      box(x+80+side*65.82,.24,z+80,.41,.22,131.9,0xbbb4a5);
      for(const n of [0,1,2]){
        const t=x+41+n*37,verge=y-side*1.54,variation=Math.sin(t*.63+y);
        if(id==='market' && x===0 && z===0 && side<0 && n===1)continue;
        box(t,.25,verge,3.1,.20,2.36,0x867f70);
        box(t,.35,verge,2.74,.06,2.02,0x514835);
        if(batches.has('tree'))put(n===1?'rainTree':'tree',t,.18,verge,1.09+variation*.24,1.19+variation*.32,1.05,variation>0?0xd9dfb0:0xb0c796,t);
        if(n!==1)shrub(t+1,verge,.57);
        if(n!==1)continue;
        put('pole',t+9,4.36,verge,.145,8.5,.145,iron);
        beam([t+9,8.26,verge],[t+9,8.96,verge+side*3.4],.15,.15,iron);
        box(t+9,8.92,verge+side*3.4,.55,.21,1.46,0xcbcbb9);
      }
    }
  }
  const props={put,box,wall,sign,beam,ground,ribbon,lake,tree,shrub,shade,facade,cityWall,roof,panel,towerFaces:cityFaces};
  let tide;
  if(id==='penang'){
    tide=buildPenang(props,world,root);
  }else{
    // Distance is compressed, but the low roofs and the skyline stay on separate depth planes.
    for(let i=0;i<102;i++){
      const a=i*2.399+.23*rand(),r=800+rand()*150,x=r*Math.cos(a),z=r*Math.sin(a);
      tower(x,z,21+rand()*28,20+rand()*30,24+rand()**2*134,rand()<.53?0:1,true);
    }
    // Project the Merdeka precinct into the same compass frame as the valley,
    // compressing its distance onto the outer skyline beyond the playable streets.
    const klccFrame=valleyFrame('klcc');
    const de=klccFrame.east[2]-1260-frame.east[2],ds=klccFrame.south[2]+1780-frame.south[2];
    const vx=frame.east[0]*de+frame.south[0]*ds,vz=frame.east[1]*de+frame.south[1]*ds;
    const distance=Math.hypot(vx,vz),mx118=vx/distance*962,mz118=vz/distance*962;
    const ring118=(y,r,shift,turn)=>Array.from({length:8},(_,i)=>{
      const a=i*Math.PI/4+turn;return [mx118+shift+Math.cos(a)*r,y,mz118+Math.sin(a)*r*.82];
    });
    let lower=ring118(0,33,0,0);
    for(const [y,r,shift,turn] of [[113,34,-2,.12],[221,29,3,-.06],[271,19,8,.1],[299,5,16,0]]){
      const upper=ring118(y,r,shift,turn);
      for(let i=0;i<8;i++){
        const next=(i+1)%8,a=lower[next],b=lower[i],c=upper[i],d=upper[next];
        facades[0].quad([a,b,c,d],[[0,a[1]/30],[1,b[1]/30],[1,c[1]/30],[0,d[1]/30]],i%3===0?0x93b7c5:0xc0d4d8);
        beam(a,c,.62,.62,0x99b3bc);
      }
      lower=upper;
    }
    put('spire',mx118+16,332,mz118,2.1,66,2.1,0xbfc7c8);
    if(id!=='klcc'){
      const [x,z]=frame.twins;twinTowers(props,x,z,.73,false);
    }
    // Menara KL's narrow shaft, glazed observation head and antenna break up the office skyline.
    const [mx,mz]=[[698,495],[695,415],[723,230],[625,-690],[-705,330],[-490,-868],[-748,365]][di];
    put('pole',mx,82,mz,5.3,164,5.3,0xb8b6a8);
    put('spire',mx,171,mz,16,15,16,0xaeb2aa,0,Math.PI);
    put('pole',mx,182,mz,16,10,16,0x546771);
    for(const h of [176,182,188])put('pole',mx,h,mz,16.1,.95,16.1,0xc4c2b3);
    put('pole',mx,201,mz,2.3,27,2.3,0xaca79e);put('spire',mx,229,mz,1.5,32,1.5,0xb5aaa0);
    districtLandmark(props,id);
    if(id==='klcc')buildPark(props);
  }
  const signals=dressRoute(props,route);
  const localNames=['BRICKFIELDS','PASAR SENI','DATARAN MERDEKA','KAMPUNG BARU','BUKIT BINTANG','TITIWANGSA','KLCC','GEORGE TOWN'];
  for(const i of [1,3,6]){
    const [x,z]=route.pts[i];
    for(const side of [-1,1]){
      put('pole',x+side*15,2.05,z+side*15,.13,4.1,.13,iron);
      sign(localNames[di],x+side*15,4.3,z+side*15,side>0?Math.PI:0,8.5);
    }
  }
  occlusion.finish(root,'騎樓與建築基腳陰影',false);
  for(const [name,f] of Object.entries(floors))f.finish(root,name,false);
  if(typeof document!=='undefined'){
    const E={x0:-700,z0:-700,w:1400,d:1400};
    world.turf?.enter('kl',lawnMask(lawns,solids,E),E,null);
  }
  cityFaces.finish(root,'吉隆坡商業立面');
  streetFaces.finish(root,'吉隆坡街屋立面');
  facades.forEach((f,i)=>f.finish(root,'frontage-'+i));
  for(const [name,b] of batches){
    const foliage=b.material===world.fieldTreeMaterial;
    if(!b.matrices.length){if(b.owned)b.geo.dispose();if(!foliage)b.material.dispose();continue;}
    const m=new THREE.InstancedMesh(b.geo,b.material,b.matrices.length);
    b.matrices.forEach((mat,i)=>{m.setMatrixAt(i,mat);m.setColorAt(i,col.setHex(b.colors[i]));});
    m.name=name;m.receiveShadow=name!=='signal';m.castShadow=!['paint','jet','signal','shrub'].includes(name);
    m.userData.fieldGeometry=b.owned;m.userData.fieldMaterial=!foliage;
    if(foliage){m.customDepthMaterial=world.fieldTreeDepth;m.userData.fieldTree=true;m.visible=!!world.fieldFoliageReady;}
    m.computeBoundingSphere();root.add(m);
  }
  const water=root.getObjectByName('tasik');
  if(water && world.renderer){
    water.visible=false;
    try{
      world.klReflections=world.captureCarEnvironment(id==='klcc'?new THREE.Vector3(162,2,148):new THREE.Vector3(45,2,78));
      water.material.envMap=world.klReflections.texture;water.material.envMapIntensity=1.3;
    }finally{water.visible=true;}
  }
  world.klSigns=signAtlas(root,signs);
  const signal=root.getObjectByName('signal'),train=root.getObjectByName('train');
  const animate=(clock,sec,done)=>{
    waterClock.value=clock;fanfare.value=done?1:sec/7;
    signals(signal,clock,sec,done);
    if(train)train.position.x=-125+516*Math.sin(.049*clock);
  };
  animate(0,0,false);
  world.klConvoy=createConvoy(root,route,id==='penang'?createFerries(root,tide):null,animate);
}
