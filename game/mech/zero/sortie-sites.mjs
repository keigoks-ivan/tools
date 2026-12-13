// 每個作業面獨立進出。重複的鋼梁和警示燈依材質合併，移動元件才保留各自的軸心。
import * as THREE from 'three';
import { PropBatch, fieldMaterial, signAtlas } from '../front-scenery.mjs';

const steel=0x516476,night=0x142530,chalk=0xdce7e4,rust=0xa74722,yellow=0xf4ad32;
const cyan=0x51efff,lime=0x5aff99,orange=0xff762d,red=0xeb4d32;
const PI=Math.PI;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

export function makeSite(scene,world) {
  const root=new THREE.Group();
  scene.add(root);
  const materials={
    body:fieldMaterial(world,0xffffff,.68,.31,'paint',true),
    lamp:new THREE.MeshBasicMaterial({vertexColors:true}),
    slab:fieldMaterial(world,0xffffff,.78,.09,'precast',true)
  };
  const ringGeo=new THREE.TorusGeometry(1,.024,4,52).rotateX(PI/2);
  const cylinder=new THREE.CylinderGeometry(1,1,1,12);
  const dome=new THREE.SphereGeometry(1,14,8);
  const collected=[];
  function group(x,y,z,parent=root) {
    const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  function batch(parent,fn) {
    const b=new PropBatch(materials);
    const box=(x,y,z,w,h,d,color,rz=0,ry=0,rx=0,m='body')=>b.box(m,x,y,z,w,h,d,rx,ry,rz,color);
    const cyl=(x,y,z,r,h,c,rz=0,m='body')=>b.add(m,cylinder,x,y,z,r,h,r,0,0,rz,c);
    const lamp=(x,y,z,w,h,d,c,ry=0)=>box(x,y,z,w,h,d,c,0,ry,0,'lamp');
    fn(box,lamp,cyl,b);
    b.finish(parent);
    for(const m of parent.children)if(m.name==='lamp')m.castShadow=m.receiveShadow=false;
  }
  function ring(g,r,y,color){
    const material=new THREE.MeshBasicMaterial({color});
    const t=new THREE.Mesh(ringGeo,material);t.scale.setScalar(r);t.position.y=y;g.add(t);
    collected.push(material);return t;
  }
  function pad(x,z,r,designation,kind) {
    const height=world.support(x,z,r*.82,1e4), color=kind==='lift'?yellow:cyan;
    const g=group(x,height,z);
    batch(g,(box,lamp,cyl)=>{
      box(0,.65,0,r*2,1.3,r*2,steel);
      box(0,1.34,0,r*1.91,.08,r*1.91,night);
      for(const side of [-1,1]) {
        box(side*.19*r,1.42,0,.085*r,.045,.64*r,chalk);
        for(const k of [-1,1]){
          cyl(.92*r*side,.5,.92*r*k,.55,3,night);
          cyl(.92*r*side,2.1,.92*r*k,.33,.57,color,0,'lamp');
          for(let i=0;i<6;i++)lamp((.34+i*.105)*r*side,1.43,.84*r*k,r*.06,.06,.45,color);
        }
        for(let i=0;i<8;i++)box(side*.97*r,1.01,(i-3.5)*r*.23,.22,.66,r*.17,i%2?yellow:night);
      }
      box(0,1.41,0,r*.39,.045,.09*r,chalk);
      box(0,2.28,-r,r*1.16,1.85,.3,night);
      if(kind==='fill'){
        cyl(0,1.64,0,r*.62,.63,steel);
        cyl(0,1.99,0,r*.57,.1,0x278fbb,0,'lamp');
        for(const side of [-1,1])box(side*r*.77,1.95,0,r*.27,.96,6,red);
      }
    });
    const label=signAtlas(g,[[designation,0,2.3,-r+.17,0,r*.99]]);
    if(label)collected.push(label);
    const halo=ring(g,r*.68,kind==='fill'?2.18:1.55,color);
    return {g,position:V(x,height+1.57,z),halo};
  }
  function pod(position,id){
    const g=group(position.x,position.y+1.52,position.z);
    batch(g,(box,lamp,cyl)=>{
      box(0,0,0,5.7,2.8,3.7,chalk);
      box(0,-1.33,0,6.1,.42,4.2,steel);
      box(0,1.35,0,6.12,.32,4.2,yellow);
      box(0,1.64,0,2.5,.4,1.78,steel);
      for(let i=0;i<6;i++)box(0,1.86,(i-2.5)*.244,2,.06,.12,night);
      for(const side of [-1,1]){
        box(0,-.64,side*1.89,5.8,.37,.11,red);
        for(let i=0;i<4;i++)box((i-1.5)*1.25,.31,side*1.89,.99,.91,.13,night);
        for(const k of [-1,1]){
          cyl(side*2.8,0,k*1.86,.18,3.06,steel);
          lamp(side*2.86,1.57,k*1.86,.31,.18,.26,cyan);
        }
      }
      for(let i=0;i<=id;i++)lamp(-2.35+i*.5,1.543,0,.28,.08,2.1,cyan);
    });
    return g;
  }
  function cables(){
    const from=V(),to=V(),up=V(0,1,0),delta=V(),lines=[];
    const cable=new THREE.MeshStandardMaterial({color:0x424b55,metalness:.43,roughness:.48});
    collected.push(cable);
    for(let i=0;i<4;i++){
      const cord=new THREE.Mesh(cylinder,cable);
      root.add(cord);lines.push(cord);
    }
    return (p,q)=>{
      lines.forEach((o,i)=>{
        o.visible=!!q;if(!q)return;
        from.set(p.x+(i%2?2:-2),p.y+9,p.z);
        to.set(q.x+(i%2?2.81:-2.81),q.y+1.5,q.z+(i<2?1.89:-1.89));
        o.position.lerpVectors(from,to,.5);delta.subVectors(to,from);
        o.scale.set(.066,delta.length(),.066);o.quaternion.setFromUnitVectors(up,delta.normalize());
      });
    };
  }
  function transport(){
    const g=group(0,0,0),rotors=[];
    batch(g,(box,lamp,cyl,b)=>{
      b.add('body',dome,0,0,0,3.62,3.5,8,0,0,0,chalk);
      b.add('body',dome,0,.54,4.41,3.17,2.64,3.91,0,0,0,night);
      box(0,.91,-8,2,1.92,12,chalk,-.02,0,.12);
      box(0,3.32,-.85,2.8,.68,4.4,steel);
      for(let i=0;i<7;i++)box(0,3.71,-2.24+i*.46,2.43,.13,.24,night);
      for(const side of [-1,1]){
        box(side*2,2.52,1,2.2,1.18,3.6,steel,side*.19);
        for(let i=0;i<4;i++)box(side*2,3.15,i*.52+.13,1.91,.16,.28,night,side*.19);
        box(side*2.34,.47,-5,1,1.42,4.23,red,0,-side*.32);
        for(let i=0;i<4;i++)box(side*(4+i*1.14),1.94,0,.11,.1,3.36,steel);
        lamp(side*9.6,2.12,.03,1,.15,.85,cyan);
      }
      box(0,3.35,-13.4,.5,6,2.13,red,0,0,-.41);
      box(0,2.18,-12.25,10,.36,1.58,steel);
      for(const side of [-1,1]){
        box(6*side,1,0,12,.72,3.4,chalk,side*.063);
        box(8.1*side,1.36,0,1.22,.84,3.42,red);
        cyl(side*11,1.27,0,1.32,4,steel);
        cyl(side*11,2.61,0,1.36,.62,yellow);
        box(3*side,-.31,-1,1.25,2.68,5.71,rust);
        box(3.65*side,.23,-.2,.1,1.26,1.26,night);
        lamp(11*side,.06,1.18,.58,.34,.36,side>0?lime:red);
        lamp(1.3*side,-1.42,6.73,.57,.32,.57,cyan);
      }
    });
    for(const sign of [1,-1]){
      const r=group(sign*11,3.6,0,g);
      batch(r,(box,lamp,cyl)=>{
        cyl(0,0,0,.61,1,night);
        for(let j=0;j<4;j++){
          const a=j*PI/2;
          box(3.44*Math.sin(a),0,3.44*Math.cos(a),.49,.12,6.22,night,0,a);
          box(6.4*Math.sin(a),.02,6.4*Math.cos(a),.5,.14,.4,yellow,0,a);
        }
      });
      rotors.push(r);
    }
    const ringRoot=group(0,0,0);
    ring(ringRoot,8,0,cyan);ring(ringRoot,8.5,.2,chalk);
    batch(ringRoot,(_,lamp)=>{
      for(const sign of [-1,1]){
        lamp(1.26*sign,0,10.25,.4,.11,3.84,cyan,-sign*.79);
        lamp(1.26*sign,0,12.76,.4,.11,3.84,cyan,-sign*.79);
      }
    });
    return (pos,t,yaw)=>{
      ringRoot.position.copy(pos);ringRoot.rotation.y=yaw;
      g.position.copy(pos);g.position.y+=31;
      g.rotation.set(.035*Math.sin(t),yaw,.12*Math.cos(.2*t),'YXZ');
      rotors.forEach((r,i)=>r.rotation.y=t*(i?-33:33));
    };
  }
  // 火和水霧都用實例池，每個火場一個批次。
  function fire(x,z){
    const y=world.support(x,z,6,1e4),g=group(x,y,z);
    batch(g,(box,lamp,cyl)=>{
      box(0,.71,0,13.3,1.38,13.3,night);
      for(const k of [-1,1]){
        box(0,1.52,k*5.87,13.43,.78,.77,steel);
        cyl(k*2,2.31,0,1.83,2.63,rust);
        cyl(k*2,3.61,0,1.74,.12,steel);
        for(let i=0;i<6;i++)box(k*2,3.78,(i-2.5)*.44,2.47,.16,.2,night);
        for(let i=0;i<7;i++)box((i-3)*1.75,1.94,k*5.88,.92,.12,.67,i%2?yellow:night);
        for(let i=-1;i<=1;i++)box(i*3,1.6,k*4.44,2.62,1.89,1.53,steel,.09*i);
      }
    });
    const f=group(0,.9,0,g),spikes=new THREE.ConeGeometry(1,1,7);
    const embers=new THREE.MeshBasicMaterial({color:0xff7b24,transparent:true,opacity:.72,depthWrite:false,blending:THREE.AdditiveBlending});
    collected.push(embers);
    const flame=new THREE.InstancedMesh(spikes,embers,22),q=new THREE.Object3D();
    f.add(flame);flame.frustumCulled=false;
    const rim=ring(g,7.2,2.26,orange);
    const haze=new THREE.MeshBasicMaterial({color:0x554840,opacity:.29,depthWrite:false,transparent:true});
    collected.push(haze);
    const smoke=new THREE.InstancedMesh(dome,haze,7);
    f.add(smoke);smoke.frustumCulled=false;
    return {position:V(x,y+2,z),refresh(t,value){
      f.visible=value>0;rim.material.color.setHex(value>0?orange:lime);
      if(!f.visible)return;
      for(let j=0;j<22;j++){
        const h=(6+Math.sin(t*7+j*9)*2.3+(j%5))*value;
        q.position.set(Math.sin(j*6.72)*4.4,h*.48,Math.cos(j*3.41)*3.28);
        q.rotation.z=.13+Math.cos(t*3+j*7)*.21;
        q.scale.set(2.12,h,2.1);q.updateMatrix();flame.setMatrixAt(j,q.matrix);
      }
      flame.instanceMatrix.needsUpdate=true;
      for(let i=0;i<7;i++){
        const u=(t*.46+i/7)%1;
        const r=(1.3+u*1.7)*value;
        q.position.set(Math.sin(i*2.17)*2.61+u*5.6,(7+u*12)*value,Math.cos(i*7)*1.66);
        q.scale.set(r,r*1.12,r);q.updateMatrix();smoke.setMatrixAt(i,q.matrix);
      }
      smoke.instanceMatrix.needsUpdate=true;
    }};
  }
  function shower(){
    const m=new THREE.MeshBasicMaterial({color:0xb6faff,transparent:true,opacity:.61,depthWrite:false});
    collected.push(m);
    const water=new THREE.InstancedMesh(dome,m,60),q=new THREE.Object3D();
    root.add(water);water.frustumCulled=false;
    return (p,end,t,on)=>{
      water.visible=on;
      if(!on)return;
      for(let i=0;i<60;i++){
        const u=(i/60+t*1.7)%1;
        q.position.lerpVectors(p,end,u);
        q.position.y=p.y+6+(end.y-p.y-6)*u*u;
        q.position.x+=Math.sin(47*i)*(1+u*4);q.position.z+=Math.cos(67*i)*(1+u*4);
        q.scale.set(.3+u*.5,.5+u*2,.3+u*.5);
        q.updateMatrix();water.setMatrixAt(i,q.matrix);
      }
      water.instanceMatrix.needsUpdate=true;
    };
  }
  function dispose() {
    const geometry=new Set([ringGeo,cylinder,dome]);
    root.traverse(m=>{if(m.isMesh)geometry.add(m.geometry);if(m.isInstancedMesh)m.dispose();});
    root.removeFromParent();
    geometry.forEach(g=>g.dispose());
    for(const m of [...Object.values(materials),...collected])m.dispose();
  }
  return {group,batch,ring,pad,pod,cables,transport,fire,shower,dispose,root};
}
