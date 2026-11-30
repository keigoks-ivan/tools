import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// A compressed section of George Town's eastern waterfront. Buses stay on the
// quay; the narrow timber jetties belong to the homes and the passenger boats.
export function buildPenang(p){
  const {box,put,wall,sign,beam,ground,shophouse,village,facade,tree,panel}=p;
  const cream=0xe5d9bc,teak=0x765948,iron=0x576b6b;
  p.lake([[339,-4900],[4900,-4900],[4900,4900],[339,4900]],0x587e83,'檳城海峽',.32);
  ground('pavement',329,0,20,1440,.35,0xb7ac93);
  box(339,.53,0,1.2,1.06,1440,0x918c7e);
  for(let z=-660;z<=660;z+=24){
    put('pole',335,.85,z,.32,1.2,.32,iron);
    if(z%48===0){tree(328,z,1.07,true);box(338,.94,z,1.5,.32,1.1,iron);}
  }
  function deck(x,z,width,depth){
    box(x,2.05,z,width,.55,depth,teak);wall(x,z,width,depth,2.325,1.775);
    const count=Math.ceil(width/3);
    for(let j=0;j<count;j++)box(x-width/2+(j+.5)*width/count,2.34,z,.10,.05,depth,0x51483e);
    for(let d=3;d<width;d+=9)for(const side of [-1,1])
      put('pole',x-width/2+d,1.15,z+side*depth*.4,.17,2.3,.17,0x685747);
  }
  for(const [z,length] of [[-282,116],[-87,147],[56,93],[236,128]]){
    deck(339+length/2,z,length,3.4);
    for(let j=0;j<Math.floor((length-15)/17);j++){
      const x=355+j*17;
      for(const side of [-1,1]){
        if((j+(side>0?1:0))%5===4)continue;
        const off=11+(j%3)*1.5;
        deck(x,z+side*4.7,2.3,7.1);
        village(x,z+side*off,1+(j%3)*.075);
      }
    }
    deck(337+length,z,7,12);
  }
  // A separate ferry apron and covered footbridge carry passengers on and off the island.
  deck(365,160,52,10);deck(394,160,12,40);
  for(let x=343;x<=386;x+=8)for(const side of [-1,1])box(x,3.85,160+side*4.4,.22,3.5,.22,iron);
  box(365,5.75,160,51,.44,11,0x849a97);
  // Each pair of rows faces a road. Continuous footways and stepped parapets
  // keep the shopfronts legible between the main combat intersections.
  const pigments=[0xc69a77,0x9cbabe,0xc8bc92,0xa4b29c,0xd3b1a1,0xdbd6bc];
  for(let block=-4;block<2;block++)for(let street=-3;street<=3;street++){
    const cx=block*160+80,cz=street*160;
    for(const side of [-1,1]){
      const row=cz+side*26;
      for(let i=0;i<10;i++){
        const x=cx-54+i*12,style=(i+street+8)%3,h=[9.2,11,10.3][style],tint=pigments[(i+block+street+12)%6];
        shophouse(x,row,-side,11.96,h,tint);
        const z=row-side*8.65;
        // Paired terracotta pitches slope into a narrow airwell behind the front range.
        const ridge=h+2.8,eaves=h+.32,tiles=[0xb18669,0x9a7058,0xc39b80][(i+block+8)%3];
        for(const half of [-1,1]){
          const outer=row+half*8.9;
          const corners=[[x-5.89,ridge,row],[x+5.89,ridge,row],[x+5.89,eaves,outer],[x-5.89,eaves,outer]];
          panel(half<0?corners:corners.reverse(),3,tiles);
        }
        box(x,h+.66,z,11.9,.72,.7,cream);
        if(style!==0)box(x,h+1.25,z,style===1?6.3:9.4,1.1,.50,tint);
        if(style===1)put('arch',x,6.1,z-side*.2,7.5,2,.38,cream);
        for(const u of [-.27,.27])box(x+11.9*u,6.3,z-side*.31,1.65,2.34,.22,0x486660);
      }
    }
    const court=cz+79;
    for(let j=0;j<3;j++){
      const xx=cx-39+j*39,zz=court+8*Math.sin(block+j*2),height=6+(j+street+6)%4;
      facade(xx,zz,33,30,height,2,0xbdb2a0);wall(xx,zz,33,30,height);
      for(const half of [-1,1])box(xx,height+1.8,zz+half*7.7,34,.35,16.1,0x97745e,0,half*.22);
      tree(xx+14,zz+21,1.2+(j%2)*.22);
    }
    if(block===1){
      for(const side of [-1,1]){
        const x=270,z=cz+side*55;
        facade(x,z,54,22,9,2,0xbfa785);wall(x,z,54,22,9);
        for(const half of [-1,1])box(x,10.45,z+half*5.8,56,.42,12.8,0x897466,0,half*.23);
      }
    }
  }
  sign('PENGKALAN WELD',327,4.6,154,Math.PI,14);
  sign('GEORGE TOWN',-251,5,-337,0,15);
  sign('LEBUH PANTAI',160,5,-19,0,14);
  // Inland apartments rise beyond the protected low-rise blocks. Keep the east
  // horizon open across the strait, with the mainland port low in the distance.
  for(let i=0;i<45;i++){
    const x=-740-160*Math.cos(i*1.7),z=-990+i*45,w=18+7*(i%3),h=24+57*(.5+.5*Math.sin(i*2.3));
    facade(x,z,w,24,h,i%2,0xc6c3b5);box(x,h+.3,z,w+.6,.6,24.6,cream);
    for(let y=6;y<h;y+=7)box(x+w*.5,y,z,1.1,.6,23,cream);
  }
  for(let i=0;i<7;i++){
    const x=1780+i*26,z=-630+i*117;
    box(x,14,z,55,28,70,0x9baca8);
    for(const off of [-12,12])box(x-37,31,z+off,3.2,62,3.2,iron);
    beam([x-40,60,z],[x-97,76,z],2.4,2.6,iron);
  }
  // KOMTAR's faceted drum anchors the inland skyline above the low shophouses.
  const x=-470,z=384;
  put('pole',x,94,z,22,188,22,0xa3b0ad);
  for(let a=0;a<12;a++){
    const t=a*Math.PI/6;
    box(x+18.4*Math.sin(t),94,z+18.4*Math.cos(t),6,182,.8,0x67858e,t);
  }
  for(let y=7;y<189;y+=3.4)put('pole',x,y,z,22.2,.44,22.2,0xc4c5b6);
  put('pole',x,191,z,17,7,17,0x96a6a2);wall(x,z,32,32,194);
}


// The two ferries share one hull and draw call. Only their transforms change
// when the offshore spotter falls and when the last bus reaches the landing.
export function createFerries(root){
  const parts=[],color=new THREE.Color();
  function colored(g,tint){
    const array=new Float32Array(g.attributes.position.count*3);
    color.setHex(tint);
    for(let i=0;i<array.length;i+=3)color.toArray(array,i);
    g.setAttribute('color',new THREE.BufferAttribute(array,3));parts.push(g);
  }
  function cabin(x,y,z,w,h,d,tint){
    colored(new THREE.BoxGeometry(w,h,d).toNonIndexed().translate(x,y,z),tint);
  }
  const hull=new THREE.Shape();
  hull.moveTo(-4,-16);hull.lineTo(4,-16);hull.quadraticCurveTo(6.8,-14,6.8,-9);
  hull.lineTo(6.8,10);hull.quadraticCurveTo(6.7,15,0,20);
  hull.quadraticCurveTo(-6.7,15,-6.8,10);hull.lineTo(-6.8,-9);hull.quadraticCurveTo(-6.8,-14,-4,-16);
  colored(new THREE.ExtrudeGeometry(hull,{depth:2.1,bevelEnabled:false,curveSegments:6}).rotateX(-Math.PI/2),0x344954);
  cabin(0,3.25,0,12.6,2.3,27,0xd5cbb0);cabin(0,4.97,0,11.9,1.3,25,0x4f777c);
  cabin(0,5.82,0,12.8,.4,27,0xe4d8ba);
  for(let off=-11;off<=11;off+=3.2)cabin(0,4.97,off,12.04,1.3,.33,0xe4d8ba);
  cabin(0,6.89,-6,6.2,1.8,7.1,0xe4d8ba);cabin(0,7.12,-8.8,6.24,.70,1.6,0x4f777c);
  const mesh=new THREE.InstancedMesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.59,metalness:.24}),2);
  parts.forEach(g=>g.dispose());
  mesh.name='海峽接駁船';mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.fieldGeometry=mesh.userData.fieldMaterial=true;root.add(mesh);
  const pose=new THREE.Object3D(),progress=[0,0],length=330;
  function draw(){
    for(let i=0;i<2;i++){
      const s=progress[i],turn=Math.min(1,s/42);
      pose.position.set((i?408:468)+s*turn,.46,(i?160:-36)-(1-turn*.72)*s);
      pose.rotation.y=-turn*1.25;pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  draw();
  return {
    reset(sec){progress[0]=sec>=6?length:0;progress[1]=0;draw();},
    update(dt,sec,done){
      let moved=false;
      for(let i=0;i<2;i++)if((i===0?sec>=6:done) && progress[i]<length){
        progress[i]=Math.min(length,progress[i]+dt*5.2);moved=true;
      }
      if(moved)draw();
    }
  };
}
