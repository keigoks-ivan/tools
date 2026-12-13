import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Sector progress controls traffic. No civilian prop participates in enemy AI or collision.
function trafficMesh(type){
  const root=new THREE.Group(), buckets=[[],[]], cube=new THREE.BoxGeometry(),wheel=new THREE.CylinderGeometry(.62,.62,.34,12).rotateX(Math.PI/2);
  const tint=new THREE.Color(), matrix=new THREE.Matrix4(), pos=new THREE.Vector3(),rot=new THREE.Quaternion(),size=new THREE.Vector3();
  function part(g,x,y,z,w,h,d,color,glass=false,tilt=0){
    matrix.compose(pos.set(x,y,z),rot.setFromAxisAngle(upZ,tilt),size.set(w,h,d));
    const copy=g.clone().applyMatrix4(matrix);
    const cols=new Float32Array(copy.attributes.position.count*3);
    tint.setHex(color);
    for(let i=0;i<cols.length;i+=3)tint.toArray(cols,i);
    copy.setAttribute('color',new THREE.BufferAttribute(cols,3));buckets[+glass].push(copy);
  }
  const upZ=new THREE.Vector3(0,0,1);
  const box=(...args)=>part(cube,...args);
  if(type==='rail'){
    const paint=0xd7d7c9;
    box(0,1.20,0,8.2,1.20,2.32,paint);
    box(0,2.15,0,7.8,1.1,2.24,0x39474b,true);
    box(-.09,2.83,0,7.95,.35,2.36,paint);
    box(-.52,3.12,0,3.31,.32,1.47,0xa5aeaa);
    for(const side of [-1,1]){
      box(0,1.38,side*1.17,7.95,.21,.06,0x688b86);
      for(const x of [-3.17,-2,-.8,.55,1.81,2.98])box(x,2.16,side*1.14,.12,1.09,.08,paint);
      box(3.8,1.10,side*.93,.53,.3,.36,0xf0d6a2);
      for(const x of [-2.65,2.52]){
        part(wheel,x,.65,side*1.09,1,1,1,0x2d3638,false,0);
      }
    }
    box(4.03,1.68,0,.13,.19,1.88,0x445351);
    box(4.01,2.2,0,.10,.85,2.03,0x41565a,true);
  }else{
    const ferry=type==='aomi',length=ferry?45:20,w=ferry?12:5.7;
    // The tapered bow and shallow transom read from the cockpit and from air.
    const ring=[[-.50,.31],[-.44,.44],[.25,.49],[.45,.33],[.55,.02]];
    const verts=[],uv=[],idx=[];
    for(const [along,beam] of ring){
      for(const [span,y] of [[-.80,-.3],[-1,2.45],[1,2.45],[.80,-.3]]){
        verts.push(along*length,y,beam*w*span);uv.push(along+.5,span*.5+.5);
      }
    }
    for(let i=0;i<ring.length-1;i++)for(let j=0;j<4;j++){
      const a=i*4+j,b=i*4+(j+1)%4;idx.push(a,b,b+4,a,b+4,a+4);
    }
    idx.push(0,1,2,0,2,3,16,18,17,16,19,18);
    const shell=new THREE.BufferGeometry();shell.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));shell.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));shell.setIndex(idx);shell.computeVertexNormals();
    part(shell,0,0,0,1,1,1,ferry?0x6a7778:0x954d45);
    shell.dispose();
    box(-length*.13,3.55,0,length*.35,2.5,w*.69,0xd0d0bf);
    box(-length*.10,5.40,0,length*.27,1.45,w*.64,0x4b6670,true);
    box(-length*.10,6.22,0,length*.32,.34,w*.75,0xd3d4c8);
    for(const side of [-1,1]){
      for(let j=0;j<5;j++)box((-length*.19)+length*j*.041,5.40,side*w*.325,.16,1.42,.13,0xd1d1c6);
      box(-length*.05,2.8,side*w*.44,length*.60,.27,.24,0xb4a690);
      for(let j=-2;j<3;j++)box(j*length*.116,2.04,side*w*.46,1.18,.8,.23,0x424d4c);
    }
    box(-length*.31,4.6,0,1.2,4.4,1.45,0x855944);
    box(-length*.31,6.94,0,1.27,.48,1.5,0x404645);
    box(-length*.23,7.75,0,.17,3.18,.17,0x44494f);
    box(-length*.23,8.75,0,.16,.19,2.35,0xcfd5d9);
    box(-length*.23,9.41,0,.44,.3,.4,0xffc66a);
    for(const side of [-1,1]){
      box(-length*.1,6.52,w*.325*side,.38,.34,.41,side===1?0x56cb98:0xf0544d);
      for(let j=0;j<6;j++){
        box(length*(.19+j*.034),3.01,w*(.435-j*.021)*side,.08,1.12,.08,0xb7bfb8);
      }
    }
    if(ferry)for(const side of [-1,1]){
      box(length*.29,2.8,side*w*.32,5.8,1.25,1.74,0x86908a);
      box(length*.15,3.0,side*w*.31,3.4,1.61,1.76,0x9b9b80);
    }
  }
  for(const [i,parts] of buckets.entries()){
    if(!parts.length)continue;
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:i?.26:.69,metalness:i?.37:.17});
    const g=mergeGeometries(parts),m=new THREE.Mesh(g,material);
    m.userData.fieldGeometry=m.userData.fieldMaterial=true;m.receiveShadow=m.castShadow=true;root.add(m);
    for(const p of parts)p.dispose();
  }
  cube.dispose();wheel.dispose();
  return root;
}

// A thin foam ribbon behind each hull. Fade the inside/outside lips and taper
// toward the stern wake. No particles, scene sampling or extra render target.
function wakeMesh(){
  const positions=[],colors=[],indices=[];
  for(const side of [-1,1]){
    for(let j=0;j<=20;j++){
      const r=j/20,base=positions.length/3;
      for(const k of [-1,0,1]){
        positions.push(-30*r,0,side*(2.95+6.9*r+.12*Math.sin(j*4)+(.26+2.3*r)*k));
        colors.push(.74,.92,.95,k===0?.62*Math.sin(Math.PI*Math.sqrt(r)):0);
      }
      if(j)for(let k=base;k<base+2;k++)indices.push(k-3,k,k+1,k+1,k-2,k-3);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));geo.setIndex(indices);
  return new THREE.Mesh(geo,new THREE.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}));
}

function courses(route){
  switch(route.district){
    case 'rail':return [[route.pts.map(([x,z])=>[x+6.6,z-5.8]),[0,...route.secs.map(s=>s.at)]]];
    case 'lock':return [[[[2,143],[102,143],[195,143],[284,143],[391,143]],[0,0,0,0,1,2,3,4]]];
    case 'tsukuda':return [2,3,5,6].map((step,i)=>{
      const z=194+i*34,x=434-i*86;
      return [[[x,z],[x-130,z],[x-262,z],[x-404,z],[-479-i*36,z]],route.secs.map((_,k)=>Math.min(4,Math.max(0,k-step+1)))];
    });
    case 'toyosu':return [[[[-76,136],[-76,208],[-53,252],[88,289],[251,242],[366,172]],[0,0,0,1,2,3,4,5]]];
    case 'wakasu':return [
      [[[470,191],[328,205],[219,256],[207,317],[207,414],[128,498],[-230,520]],[0,1,2,3,4,4,5,6]],
      [[[-462,168],[-256,180],[-70,217],[-21,303],[-21,446],[-73,494],[-296,507]],[0,0,1,2,3,4,5,6]],
    ];
    case 'aomi':return [[[[417,151],[464,155],[534,166],[613,192],[678,246]],[0,0,0,0,0,0,0,4]]];
  }
}

export function tokyoTraffic(world,group,moving=[]){
  const r=world.fieldRoute,type=r.district,paths=courses(r);
  const road=type==='rail', ferry=type==='aomi',speed=road?16:type==='lock'?8:11.5;
  const root=new THREE.Group();group.add(root);
  root.name={lock:'三號工作艇',rail:'整備班車',aomi:'三號艇',tsukuda:'佃・四艘拖船',toyosu:'豐洲・撤離船',wakasu:'若洲・兩列領航艇'}[type];
  const model=trafficMesh(type);
  if(!road)model.add(wakeMesh());
  for(const p of model.children){
    const m=new THREE.InstancedMesh(p.geometry,p.material,paths.length);
    m.userData.fieldGeometry=m.userData.fieldMaterial=true;
    m.castShadow=m.receiveShadow=p.castShadow;m.frustumCulled=false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(m);
  }
  const matrix=new THREE.Matrix4(),rotation=new THREE.Euler();
  let time=0;
  const actors=paths.map(([pts,stops],index)=>{
    const distances=[0];
    for(let i=1;i<pts.length;i++)distances.push(distances[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    let distance=0,velocity=0,angle=0;
    return (dt,sec,done)=>{
      const goal=distances[done?pts.length-1:stops[sec]],remaining=goal-distance;
      if(!dt){distance=goal;velocity=0;}
      else if(remaining>0){
        velocity=Math.min(speed,velocity+dt*5,Math.sqrt(9*remaining));
        distance+=Math.min(remaining,dt*velocity);
      }else velocity=0;
      let i=1;
      while(i<pts.length-1&&distance>distances[i])i++;
      const [x,z]=pts[i-1],[xx,zz]=pts[i],t=(distance-distances[i-1])/(distances[i]-distances[i-1]);
      const px=x+(xx-x)*t,pz=z+(zz-z)*t,dir=-Math.atan2(zz-z,xx-x);
      const change=Math.atan2(Math.sin(dir-angle),Math.cos(dir-angle));
      angle=dt?angle+change*(1-Math.exp(-dt*(road?6:2.4))):dir;
      const y=road?world.height(px,pz)+.14:.13+Math.sin(time*1.2+index)*.085;
      matrix.makeRotationFromEuler(rotation.set(road?0:.018*Math.sin(time*.88+index),angle,road?0:.008*Math.cos(time+index),'YXZ')).setPosition(px,y,pz);
      root.children[0].setMatrixAt(index,matrix);
      root.children[1].setMatrixAt(index,matrix);
      if(!road){
        matrix.makeRotationY(angle).scale(scale.set((ferry?1.5:1)*Math.max(.001,velocity/speed),1,ferry?2:1)).setPosition(px,.16,pz);
        root.children[2].setMatrixAt(index,matrix);
      }
    };
  });
  const scale=new THREE.Vector3();
  const control={root,reset(sec=0){time=0;control.update(0,sec,false);},update(dt,sec,done){
    time+=dt;
    sec=Math.max(0,Math.min(r.secs.length-1,sec??0));
    for(const actor of actors)actor(dt,sec,done);
    for(const m of root.children)m.instanceMatrix.needsUpdate=true;
    for(const move of moving)move(time,done?r.secs.length:sec,dt);
  }};
  control.reset();return control;
}
