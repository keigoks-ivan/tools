import * as T from '../../game/lib/three.module.js';

const tau = Math.PI*2;
const ivory=0xd8d8cf, metal=0x97aabe, blue=0x466582, graphite=0x24384d, carbon=0x0b172b;
const ochre=0xc8883f, aqua=0x59ceff, frost=0xe0fcff, gold=0xffbd68;

// A single tiled surface for the station, with separate night lighting.
function panelMaps(rand) {
  const size=256;
  const plate=new Uint8Array(size*size*4);
  const lights=new Uint8Array(plate.length);
  function stamp(data,x,y,w,h,r,g=r,b=r) {
    for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++){
      const k=4*(j*size+i);
      data[k]=r; data[k+1]=g; data[k+2]=b; data[k+3]=255;
    }
  }
  for(let x=0;x<size;x+=32) for(let y=0;y<size;y+=32){
    const shade=121+rand()*112;
    stamp(plate,x,y,32,32,46);
    stamp(plate,x+1,y+1,31,31,shade);
    stamp(plate,x+1,y+1,30,1,255);
    stamp(plate,x+2,y+3,9,3,shade*.64);
    const warm=rand()<.27;
    for(let j=8;j<30;j+=6){
      stamp(plate,x+2,y+j,28,3,shade*.46);
      if(rand()<.31) continue;
      for(let i=3;i<29;i+=5) if(rand()<.56){
        if(warm) stamp(lights,x+i,y+j,3,2,245,143,52);
        else stamp(lights,x+i,y+j,3,2,92,180,241);
      }
    }
  }
  function tile(bytes) {
    const tex=new T.DataTexture(bytes,size,size);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.generateMipmaps=true;
    tex.magFilter=T.LinearFilter;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.needsUpdate=true;
    return tex;
  }
  return {map:tile(plate),emissiveMap:tile(lights)};
}

// Revolve a stepped cross section around the axle. Each profile entry gives
// the radius, depth and finish of the face leading to the next entry.
function decks() {
  const pos=[], rgb=[], uv=[], idx=[];
  const color=new T.Color();
  function band(profile,steps=96) {
    for(let i=0;i<profile.length;i++){
      const [r,z,paint]=profile[i];
      const [r2,z2]=profile[(i+1)%profile.length];
      const span=Math.max(1,Math.round(tau*(r+r2)/27));
      const depth=Math.hypot(r-r2,z-z2)/13.5;
      color.setHex(paint);
      for(let j=0;j<=steps;j++){
        const c=Math.cos(tau*j/steps),s=Math.sin(tau*j/steps);
        const k=pos.length/3;
        pos.push(c*r,s*r,z,c*r2,s*r2,z2);
        rgb.push(color.r,color.g,color.b,color.r,color.g,color.b);
        uv.push(j*span/steps,0,j*span/steps,depth);
        if(j) idx.push(k-2,k,k+1,k-2,k+1,k-1);
      }
    }
  }
  function mesh(material) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new T.Mesh(g,material);
  }
  return {band,mesh};
}

// Parts use a local radial / tangential / axial coordinate frame.
function modules() {
  const matrices=[], colors=[];
  function block(a,r,t,z,w,h,d,paint,yaw=0,tilt=0){
    const c=Math.cos(a),s=Math.sin(a);
    const m=new T.Matrix4().makeRotationZ(a+yaw);
    if(tilt) m.multiply(new T.Matrix4().makeRotationY(tilt));
    m.scale(new T.Vector3(w,h,d));
    m.setPosition(r*c-t*s,r*s+t*c,z);
    matrices.push(m);
    colors.push(new T.Color(paint));
  }
  function mesh(material) {
    // Unlike the lathed decks, boxes carry paint per instance only.
    const paint=material.clone();
    paint.vertexColors=false;
    const m=new T.InstancedMesh(new T.BoxGeometry(),paint,matrices.length);
    matrices.forEach((matrix,i)=>{
      m.setMatrixAt(i,matrix);
      m.setColorAt(i,colors[i]);
    });
    return m;
  }
  return {block,mesh};
}

export function createHabitat(){
  let seed=631;
  const rand=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const station=new T.Group();
  const frame=decks(), strips=decks(), buildings=modules(), signals=modules();
  const box=buildings.block, light=signals.block;
  const shell=new T.MeshPhongMaterial({
    ...panelMaps(rand),emissive:0x829bbe,specular:0x60697c,shininess:38,vertexColors:true
  });
  const lit=new T.MeshBasicMaterial({vertexColors:true});

  // Broad segmented residential wheel, with continuous inset light rails.
  frame.band([[80,-5,graphite],[84,-9,metal],[94,-9,ivory],[98,-6,graphite],
    [98,-2,blue],[96,-1,carbon],[96,2,blue],[98,3,metal],[98,6,ivory],
    [95,8.5,graphite],[83,8.5,ivory],[80,6,blue]]);
  frame.band([[74,-15,carbon],[80,-15,metal],[81,-13,ivory],
    [81,-9,blue],[75,-9,metal],[73,-11,graphite]]);
  function rail(r,z,w,color,steps) {
    strips.band([[r,z,color],[r+w,z,color],[r+w,z+.48,color],[r,z+.48,color]],steps);
  }
  rail(81.5,7.95,1.16,aqua);
  rail(95.4,8.2,.79,frost);
  rail(96.4,.25,1.35,gold);
  rail(73.9,-9.94,.84,gold);
  rail(81,-9.48,1,aqua);
  for(let i=0;i<96;i++){
    const a=tau*i/96;
    const joint=i%4===0;
    box(a,96.8,0,0,joint?5.7:3.7,joint?3.5:5.5,joint?16.6:11.4,joint?ivory:blue);
    box(a,77.8,0,-9.1,3.2,4.13,.82,i%4===1?ochre:metal);
    box(a,84.6,0,-9.4,6.5,4.42,1.6,graphite);
    if(joint){
      box(a,89,0,8.75,17,3.3,1.32,metal);
      box(a,89,0,-8.88,16,3.3,1.19,metal);
      light(a,99.73,0,.44,.18,1.98,2.8,gold);
    }else{
      light(a,98.7,0,1,.2,4.5,.82,aqua);
      light(a,98.7,0,-1,.2,3.9,.42,frost);
    }
    // Clusters rise on the sunward side. Taller buildings taper to antennae.
    const district=1+Math.pow(Math.sin(a*6),8)*2.4;
    for(let row=0;row<3;row++){
      const r=84.8+row*4;
      const h=joint?1.6:1.9+rand()**2*6.1*district;
      const w=1.75+rand()*1.68, l=2.1+rand()*2.4;
      const t=(rand()-.5)*1.2;
      const z=8.45+h;
      box(a,r,t,z-h/2,w,l,h,[blue,metal,ivory,graphite][Math.floor(rand()*4)]);
      box(a,r,t,z+.29,w*.8,l*.83,.69,rand()<.52?metal:graphite);
      if(h>6){
        light(a,r,t,z-.62,w+.08,l+.08,.27,rand()<.5?gold:aqua);
        box(a,r,t,z+1,w*.45,l*.59,1.96,metal);
      }
      if(h>10){
        box(a,r,t,z+3,.27,.28,4,graphite);
        light(a,r,t,z+5,.48,.48,.6,gold);
      }
    }
  }

  // Six bifurcated trusses support the axle. The raised intersections
  // contain ferry berths with approach lights and projecting pier arms.
  for(let i=0;i<6;i++){
    const a=tau*i/6;
    box(a,31,0,-1,32,6,5.4,blue);
    box(a,31,0,2,27,2.7,1.25,ivory);
    box(a,46,0,0,9,10,9,graphite);
    box(a,46,0,4.7,6.5,8,1,metal);
    light(a,46,0,5.3,3.7,1.6,.32,gold);
    box(a,79,0,0,15,13,16,blue);
    box(a,78,0,8.5,15.8,11.9,1.5,ivory);
    box(a,75.8,0,9.6,11.5,8,1.6,carbon);
    box(a,80.9,0,12,2,9.7,5,metal);
    light(a,79.84,0,11.81,.44,7.7,1.59,aqua);
    for(const side of [-1,1]){
      box(a,62,side*6,0,37,3.5,5,metal,side*.27);
      light(a,62,side*6,2.59,32,.66,.34,aqua,side*.27);
      box(a,74,side*5,11.1,15,1.45,3.6,metal);
      box(a,73,side*5,13,7,1,1,ochre);
      box(a,29,side*3,-7,36,1.44,1.85,metal,0,-.27);
      box(a,31,side*3,6,34,1.43,1.85,ivory,0,.28);
      for(let j=0;j<5;j++) {
        box(a,19+j*5.5,side*3.2,.58,1.1,2.2,7.3,graphite);
        light(a,71+j*1.86,side*3.1,10.49,.79,.53,.33,j===0?gold:frost);
      }
    }
    for(let j=0;j<4;j++) box(a,52+j*5,0,0,1,6+j*3,1.4,blue);

    // Transit links to the offset aft wheel.
    const t=a+tau/12;
    box(t,81,0,-9,14,6.2,3.8,metal,0,-.52);
    box(t,74.5,0,-12.2,8.8,10.2,8.5,graphite);
    box(t,74,0,-7.8,6.3,8.3,1,metal);
    light(t,73.5,0,-7.17,2,6.9,.42,gold);
  }

  // Hollow docking hub, stepped bearings and luminous pressure seals.
  frame.band([[6,-26,carbon],[12,-26,ivory],[14,-23,graphite],[14,-17,blue],
    [18,-14,metal],[18,-11,graphite],[16,-9,carbon],[16,9,metal],[21,11,ivory],
    [21,15,blue],[17,16,graphite],[16,19,metal],[14,19,blue],[14,26,metal],
    [11,29,ivory],[8,29,graphite],[6,27,carbon]],48);
  rail(8.2,29,1.86,frost,48);
  rail(14.1,23,.74,aqua,48);
  rail(17.1,15.98,2.19,aqua,48);
  rail(14.1,-20,.7,gold,48);
  for(let i=0;i<24;i++) {
    const a=tau*i/24;
    box(a,19.1,0,0,6,3.7,19.4,i%3===0?ivory:blue);
    box(a,15.7,0,18.5,3.3,2.68,6.8,i%3===0?ochre:metal);
    light(a,22.2,0,4.3,.58,1,3.6,gold);
    light(a,11.44,0,28.85,.87,1.14,.68,aqua);
  }
  station.add(frame.mesh(shell),strips.mesh(lit),buildings.mesh(shell),signals.mesh(lit));
  return station;
}
