import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

import {heritageKit,jubileeClock,jettyPavilion,mooredSkiff} from './penang-heritage.mjs';
import {tidalWater} from './penang-water.mjs';

// A compressed section of George Town's eastern waterfront. Buses stay on the
// quay; the narrow timber jetties belong to the homes and the passenger boats.
export function buildPenang(p,world,root){
  const {box,put,wall,sign,beam,ground,facade,tree}=p;
  const cream=0xe5d9bc,teak=0x765948,iron=0x576b6b;
  const kit=heritageKit(p,world,root);
  const sea=tidalWater(p.lake([[339,-4900],[4900,-4900],[4900,4900],[339,4900]],0x587e83,'檳城海峽',.32));
  ground('pavement',329,0,20,1440,.35,0xb7ac93);
  box(339,.53,0,1.2,1.06,1440,0x918c7e);
  for(let z=-660;z<=660;z+=24){
    put('pole',335,.85,z,.32,1.2,.32,iron);
    if((z+660)%48===0){tree(328,z,1.07,true);box(338,.94,z,1.5,.32,1.1,iron);}
  }
  function deck(x,z,width,depth){
    box(x,2.05,z,width,.55,depth,teak);wall(x,z,width,depth,2.325,1.775);
    sea.footprint(x,z,width,depth,2.35,0x766351);
    const count=Math.ceil(width/5);
    for(let j=0;j<count;j++){
      const a=x-width/2+j*width/count,b=a+width/count,c=z-depth/2,e=z+depth/2;
      kit.surface([[a,2.34,e],[b,2.34,e],[b,2.34,c],[a,2.34,c]],5,0xdacbb9);
    }
    for(let d=3;d<width;d+=9)for(const side of [-1,1])
      box(x-width/2+d,1.15,z+side*depth*.4,.28,2.3,.28,0x685747);
  }
  for(const [z,length] of [[-282,116],[-87,147],[56,93],[236,128]]){
    deck(339+length/2,z,length,3.4);
    for(let j=0;j<Math.floor((length-15)/17);j++){
      const x=355+j*17+1.35*Math.sin(j*3.4+z);
      for(const side of [-1,1]){
        if((j+(side>0?1:0))%5===4)continue;
        const seed=j*7+(side>0?13:2)+Math.abs(z),w=8.4+seed%5,d=8.6+seed%4;
        const off=8+d/2+Math.sin(seed)*1.6,cz=z+side*off;
        deck(x,z+side*4.7,2.3,7.8);
        kit.pierHouse(x,cz,-side,w,d,3.45+(seed%4)*.32,seed);
        sea.footprint(x,cz,w+.6,d+.6,6.8+(seed%4)*.32,seed%3===0?0x567a74:0x827163);
        if(j%3===1){
          // Narrow skiffs tied outside the verandas; open well, thwarts and outboard.
          const bz=cz+side*(d/2+2.3),tint=seed%2?0x477471:0x785749;
          mooredSkiff(p,kit,x,bz,6.8+(seed%3),1.7,tint);
          beam([x+2.7,1.12,bz],[x+w*.41,2.4,cz+side*d*.48],.055,.055,teak);
        }
      }
    }
    deck(337+length,z,7,12);
    if(z===56)jettyPavilion(p,kit,339+length,z);
    if(z===-87 || z===236){
      deck(381,z+19,3.2,33);
      deck(390,z+34,20,3.4);
      kit.pierHouse(393,z+42,-1,10,9.6,4.1,length);
      sea.footprint(393,z+42,10,9.6,7.3,0x79908c);
    }
    for(let k=0;k<length-10;k+=9){
      const x=343+k;
      box(x,3.0,z+1.51,.16,1.42,.16,teak);
      beam([x,3.65,z+1.51],[x+8.8,3.65,z+1.51],.095,.095,teak);
    }
  }
  // A separate ferry apron and covered footbridge carry passengers on and off the island.
  deck(365,160,52,10);deck(394,160,12,40);
  for(let x=343;x<=386;x+=8)for(const side of [-1,1])box(x,3.85,160+side*4.4,.22,3.5,.22,iron);
  // The sea wall doubles as a covered approach to the ferry. A steep roof,
  // shaded benches and open braces keep the island terminal legible from the water.
  for(const side of [-1,1]){
    box(365,6.44,160+side*3.24,53,.32,7.17,0x8b5844,0,side*.39);
    for(let x=342;x<=390;x+=4){
      beam([x,7.86,160],[x,5.13,160+side*6.61],.13,.17,0xe9dfc8);
      box(x,7.76,160,3.86,.19,.53,0xd4b69a);
    }
    for(let x=343;x<390;x+=8){
      beam([x,4.34,160+side*4.4],[x+2,5.6,160+side*4.4],.13,.16,cream);
      box(x,5.68,160+side*4.4,8.3,.25,.35,cream);
      box(x,2.81,160+side*3.35,3.89,.43,.89,teak);
    }
  }
  sea.footprint(365,160,53,13,7.8,0x8b5844);
  for(let j=-4;j<=4;j++)box(334+j*.56,1.27+j*.22,160,.71,2.02+j*.44,9.4,0xaaa391);
  sign('FERI',338.3,5.3,160,-Math.PI/2,9);
  for(let z=-302;z<320;z+=7){
    if(Math.abs(z-160)<10||Math.abs(z-56)<5||Math.abs(z+87)<5||Math.abs(z+282)<5||Math.abs(z-236)<5)continue;
    box(338,1.47,z,.14,1.76,.14,iron);
    for(const h of [1.39,2.24])box(338,h,z,.145,.13,6.97,iron);
    if((z+302)%28===0){
      box(330,.64,z,4.24,.74,6.5,cream);p.shrub(330,z,.79);
      tree(330,z,1.04,true);
      box(332.39,.92,z,.55,.45,5.71,teak);
      put('pole',335,3.85,z,.13,7.7,.13,iron);
      box(335,7.74,z,.93,.33,.52,0xf1debd);
    }
  }
  for(const z of [-203,-118,-37,91,199]){
    for(let j=0;j<3;j++){
      const zz=z+j*6.77;
      box(330,1.19,zz,2.12,1.54,5,0x77776b);
      for(const side of [-1,1]){
        box(330,3.92,zz+side*1.57,5.9,.21,3.49,(j===1?0x48847f:0xab5938),0,side*.37);
        for(const k of [-1,1])box(330+k*2.54,1.85,zz+side*2.44,.12,3.46,.12,cream);
      }
    }
  }
  // Each pair of rows faces a road. Continuous footways and stepped parapets
  // keep the shopfronts legible between the main combat intersections.
  let state=73513;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const signs=['KEDAI KOPI','KEDAI KAIN','KEDAI RUNCIT','KEDAI BUKU','KOPI O','KEDAI ROTI'];
  for(let block=-4;block<2;block++)for(let street=-3;street<=3;street++){
    const cx=block*160+80,cz=street*160;
    for(const side of [-1,1]){
      const row=cz+side*(23+random()*1.4),depth=19+random()*4,near=Math.abs(cz)<=335;
      const n=8+Math.floor(random()*4),lot=128/n,yaw=side>0?Math.PI:0;
      for(let i=0;i<n;i++){
        const x=cx-64+(i+.5)*lot,seed=Math.floor(random()*997);
        const style=block===1 && i%3!==0?2:seed%3;
        const corner=i===0||i===n-1,h=(corner?12.4:8.3)+random()*(corner?3.8:4.8);
        if(block===1 && street===-1 && side===-1 && x>270)continue;
        kit.bay(x,row,yaw,lot,h,depth,style,seed,near);
        if(near && (i===2||i===n-2)){
          const zz=row-side*(depth/2+2.2),awning=seed%2?0x38685f:0x9b573f;
          if((seed%5)===0)sign(signs[seed%6],x,4.05,zz, yaw,lot*.76);
          if(seed%3!==0){
            // Stainless hawker carts, striped shades and stools in the parking bay.
            box(x,.98,zz,2.25,1.2,1.1,0x909c93);
            box(x,1.65,zz,2.38,.12,1.24,0xc3c8ba);
            for(const off of [-1,1])box(x+off,2.23,zz+side*.4,.09,1.43,.09,iron);
            box(x,3.0,zz,3.2,.15,2.4,awning,0,side*.12);
            for(let j=0;j<3;j++)box(x-1.05+j*.86,3.08,zz,.23,.045,2.4,cream,0,side*.12);
            for(const off of [-1,1])put('pole',x+off*1.78,.38,zz-side*.13,.39,.66,.39,awning);
          }
        }
      }
      if(near && (block+street)%2===0){
        // Two shallow catenaries hang along the businesses, clear of the traffic lane.
        const zz=row-side*(depth/2+1.65),masts=[cx-58,cx-1,cx+58];
        for(const mx of masts){
          put('pole',mx,4.55,zz,.15,9.1,.15,0x796e60);
          box(mx,8.70,zz,.28,.22,1.45,iron);
        }
        for(let j=1;j<masts.length;j++)for(let wire=0;wire<2;wire++){
          const pos=t=>[masts[j-1]+(masts[j]-masts[j-1])*t,8.85-.72*Math.sin(t*Math.PI),zz+(wire-.5)*.87];
          for(let seg=0;seg<3;seg++)beam(pos(seg/3),pos((seg+1)/3),.038,.038,0x4b4c45);
        }
      }
      // Awnings stop at the junction. Parking and trees gather in small groups,
      // leaving the centre lane and the bus's inside turning radius clear.
      const edge=cz+side*11.4;
      p.shade(cx,cz+side*23.6,121,22,.225,2.5);
      for(let j=0;j<3;j++){
        const x=cx-40+j*34+random()*8;
        if(near && j===1 && (block+street+(side>0?1:0))%3===0)put('car',x,.19,edge,1,1,1,[0x798887,0xa55b4f,0xaeb6b1,0x4b6773][Math.floor(random()*4)],side<0?Math.PI:0);
        if(near && (j===1 || random()<.18))tree(x+7,edge+side*.8,1.20+random()*.36,random()<.18);
      }
      for(let j=0;j<4;j++)box(cx-48+j*31,.174,edge-side*1.3,3.1,.04,.15,0xdbceb8);
    }
    // Short terraces turn onto the north–south routes, closing former gaps
    // between the east–west rows without closing the mid-block service alley.
    for(const side of [-1,1]){
      const x=cx+side*56;
      for(let j=0;j<4;j++){
        const warehouse=block===1 && side===1;
        kit.bay(x,cz+56+j*13,side*Math.PI/2,12.97,warehouse?16.2:9.1+random()*3,16,
          warehouse?2:(block+street+j+9)%3,Math.floor(random()*997),false);
      }
    }
    const court=cz+79;
    ground('road',cx,court,95,76,.228,0xc1c1b9,5);
    if(block!==1)for(const off of [-1,1]){
      tree(cx+off*34,court-23,1.17,true);p.shrub(cx+off*29,court-22,.83);
      put('car',cx+off*27,.23,court+26,1,1,1,0x526a77,0);
    }
    for(let j=0;j<3;j++){
      const xx=cx-25+j*25,zz=court+8*Math.sin(block+j*2),height=6+(j+street+6)%4;
      facade(xx,zz,23,30,height,2,0xbdb2a0);wall(xx,zz,23,30,height);
      for(const half of [-1,1])box(xx,height+1.8,zz+half*7.7,24,.35,16.1,0x97745e,0,half*.22);
      if(j===1)tree(xx+14,zz+21,1.42);
    }
    if(block===1){
      for(const side of [-1,1]){
        const x=270,z=cz+side*55;
        facade(x,z,54,22,9,2,0xbfa785);wall(x,z,54,22,9);
        for(const half of [-1,1])box(x,10.45,z+half*5.8,56,.42,12.8,0x897466,0,half*.23);
      }
    }
  }
  ground('pavement',288,-187,39,23,.34,0xc6bfb0,3);
  jubileeClock(p,299,-181);
  for(const [x,z] of [[278,-178],[277,-192],[310,-202]])tree(x,z,1.27,false);
  for(let i=0;i<6;i++){
    const x=281+i*5;
    box(x,1.02,-199,3.5,.38,.83,teak);box(x,.6,-199,2.8,.65,.51,0x9d9b8b);
  }
  // A covered waiting hall ties the boarding ramp to the shore. Its centre aisle stays open.
  for(const side of [-1,1]){
    const z=160+side*10;
    for(const x of [330,337,344])box(x,3.18,z,.48,6.25,.48,cream);
    box(337,6.45,160+side*5.3,19,.38,11.3,0x748f88,0,side*.22);
    for(const x of [331,338,343])beam([x,5.1,z],[x,7.6,160],.19,.19,iron);
    box(334,1.07,160+side*9.1,6,.35,.9,teak);
  }
  sign('PENGKALAN WELD',327,4.6,154,Math.PI,14);
  sign('GEORGE TOWN',-251,5,-337,0,15);
  sign('LEBUH PANTAI',160,5,-19,0,14);
  // Inland apartments rise beyond the protected low-rise blocks. Keep the east
  // horizon open across the strait, with the mainland port low in the distance.
  for(let i=0;i<75;i++){
    const x=-675-290*random(),z=-1060+2120*random(),w=18+random()*28;
    const h=16+Math.pow(random(),1.5)*(40+74*Math.exp(-((z-345)**2)/82000));
    facade(x,z,w,24,h,i%2,0xc6c3b5);box(x,h+.3,z,w+.6,.6,24.6,cream);
    for(let y=6;y<h;y+=10)box(x+w*.5,y,z,1.1,.6,23,cream);
  }
  ground('grass',2195,0,890,4300,.55,0x69816a,22);
  box(1774,1.25,0,43,2.5,2180,0x737c70);
  for(let i=0;i<24;i++){
    const xx=1840+(i%5)*38,zz=-996+i*87,hh=9+(i%4)*2;
    facade(xx,zz,44+(i%3)*9,35,hh,2,0xc1c4b4);
    box(xx,hh+.4,zz,48,.8,37,0x73857f);
  }
  for(let i=0;i<7;i++){
    const x=1780+i*26,z=-630+i*117;
    box(x,14,z,55,28,70,0x9baca8);
    for(const off of [-12,12])box(x-37,31,z+off,3.2,62,3.2,iron);
    for(const side of [-1,1]){
      const zz=z+side*12;
      beam([x-40,57,zz],[x-97,73,zz],1.4,1.6,iron);
      beam([x-40,69,zz],[x-97,73,zz],.6,.6,iron);
      beam([x-39,67,zz],[x-8,27,zz],.95,.95,iron);
      beam([x-90,71,zz],[x-90,41,zz],.22,.22,iron);
    }
  }
  // KOMTAR's faceted drum anchors the inland skyline above the low shophouses.
  const x=-470,z=384;
  // Build one faceted shaft with a consistent radius to the crown. Each side
  // carries repeated glazing instead of stacked tapered cylinders.
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
    const point=(t,y,r)=>[x+Math.sin(t)*r,y,z+Math.cos(t)*r];
    for(let floor=0;floor<18;floor++){
      const y=1+floor*10.35;
      p.panel([point(a,y,20),point(b,y,20),point(b,y+10.35,20),point(a,y+10.35,20)],0,0xa6c2c9,p.towerFaces);
    }
    beam(point(a,1,20.18),point(a,188.3,20.18),.29,.31,0xb1bbb7);
  }
  put('pole',x,189.5,z,20,3,20,0x9eaaa9);put('pole',x,193,z,17,4,17,0x819393);
  wall(x,z,32,32,194);
  kit.finish();return sea;
}


// The two ferries share one hull and draw call. Only their transforms change
// when the offshore spotter falls and when the last bus reaches the landing.
export function createFerries(root,tide){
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
  for(const side of [-1,1]){
    cabin(side*6.21,2.59,0,.16,.39,26.9,0xa2683c);
    cabin(side*5.64,6.56,1.4,.09,.09,21.0,0x898d80);
    for(let zz=-8;zz<13;zz+=3.5)cabin(side*5.64,6.29,zz,.075,.60,.075,0x898d80);
    const ring=new THREE.TorusGeometry(.56,.14,5,12).rotateY(Math.PI/2).translate(side*6.38,3.55,6.4);
    colored(ring.toNonIndexed(),0xc46741);ring.dispose();
  }
  cabin(-2.8,6.81,5.6,1.65,1.85,1.74,0x9b8056);cabin(-2.8,7.86,5.6,1.78,.31,1.86,0x424e51);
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
      tide.vessel(i,pose,s>0 && s<length);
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
