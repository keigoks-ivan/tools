import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {instancedCarMaterial} from '../car-material.js';
import {flatten,refill,vehicleParts} from '../heavy-models.mjs';

// One batch for all four vehicles. The window, paint and trim use the same surface model as street traffic.
export function createConvoy(root,route,ferries=null,streetscape=null){
  const cube=new THREE.BoxGeometry().toNonIndexed(),wheel=new THREE.CylinderGeometry(.53,.53,.26,12).rotateX(Math.PI/2).toNonIndexed();
  const parts=[],color=new THREE.Color(),body=0xe9e4d6,trim=route.district==='penang'?0x377fb2:0xb54038,glass=0x8fafb4;
  function part(g,x,y,z,w,h,d,tint,finish=0){
    const copy=g.clone().scale(w,h,d).translate(x,y,z),n=copy.attributes.position.count,colors=new Float32Array(n*3);
    color.setHex(tint);for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    copy.setAttribute('color',new THREE.BufferAttribute(colors,3));
    copy.setAttribute('carPart',new THREE.BufferAttribute(new Float32Array(n).fill(finish),1));
    parts.push(copy);
  }
  const box=(...args)=>part(cube,...args);
  function shell(y,w,h,d,r,tint,finish){
    const shape=new RoundedBoxGeometry(w,h,d,1,r);
    part(shape,0,y,0,1,1,1,tint,finish);shape.dispose();
  }
  shell(1.10,10.9,1.32,2.48,.17,body);
  shell(2.19,10.81,1.42,2.43,.19,glass,3);
  shell(2.97,10.86,.32,2.51,.13,trim);
  box(0,.55,0,10.93,.23,2.39,0x414c4e,1);
  box(-1,3.20,0,3.6,.34,1.65,0xbcbcb4);
  const fan=wheel.clone().rotateX(-Math.PI/2);
  for(const x of [-2,-.32])part(fan,x,3.36,0,.97,.48,.97,0x586063,2);
  fan.dispose();
  for(const side of [-1,1]){
    box(0,1.46,side*1.23,10.57,.28,.05,trim);
    box(-2,1.23,side*1.23,6.6,.08,.05,0xd3a43f);
    for(const x of [-4.8,-3.35,-1.9,-.45,1,2.45,3.9,5.03])box(x,2.26,side*1.218,.11,1.2,.075,0x263231,1);
    for(const x of [-3.23,3.3]){
      part(wheel,x,.57,side*1.20,1,1,1,0x262729,1);
      part(wheel,x,.57,side*1.32,.58,.58,.25,0x929592,2);
    }
    box(5.43,1.02,side*.89,.10,.20,.44,0xffe8c0,4);
    box(5.12,2.65,side*1.38,.07,.07,.42,0x44474b,2);
    box(5.12,2.48,side*1.58,.15,.37,.18,0x44474b,2);
    box(-5.43,1.19,side*.92,.09,.51,.26,0xa52b25,4);
    box(5.38,2.17,side*.56,.10,1.24,.055,0x303835,1);
  }
  for(const door of [-.45,4.58]){
    box(door,1.67,-1.26,1.23,2.22,.06,0x283232,1);
    for(const k of [-1,1])box(door+k*.29,1.95,-1.30,.47,1.45,.04,glass,3);
  }
  for(let j=0;j<5;j++)box(-5.46,1.31-.12*j,0,.09,.068,1.23,0x42423d,2);
  box(5.39,2.70,0,.13,.29,1.72,0x273131,1);
  for(let j=0;j<5;j++)box(5.47,2.70,-.53+j*.26,.04,.096,.19,0xeeba58,4);
  const g=mergeGeometries(parts),material=instancedCarMaterial();
  for(const p of parts)p.dispose();cube.dispose();wheel.dispose();
  const fleet=new THREE.InstancedMesh(g,material,4);
  fleet.name='末班車隊';fleet.castShadow=fleet.receiveShadow=true;fleet.frustumCulled=false;
  fleet.userData.fieldGeometry=fleet.userData.fieldMaterial=true;root.add(fleet);
  // 市區公車的細節模型：車頭轉向 +X；檳城的車隊把紅帶換成藍色
  vehicleParts('heavy.glb').then(list=>{
    if(!list?.[1])return;
    const blue=route.district==='penang'?(c,k)=>{if(k==='body'&&c[0]>c[1]*2.5){const s=c[0]/.58;c[0]=.045*s;c[1]=.21*s;c[2]=.43*s;}}:null;
    refill(g,flatten(list[1],['body','dark','metal','glass','lights'],new THREE.Matrix4().makeRotationY(Math.PI/2),blue),true);
  });
  const pose=new THREE.Object3D(),offset=new THREE.Matrix4();
  const lamps=new THREE.InstancedMesh(new THREE.BoxGeometry(.105,.18,.28),new THREE.MeshBasicMaterial(),16);
  lamps.name='末班車方向燈';lamps.frustumCulled=false;
  lamps.userData.fieldGeometry=lamps.userData.fieldMaterial=true;root.add(lamps);
  const fork=route.fork;
  const alternate=fork ? {...route,pts:route.pts.map((pt,i)=>i===fork.via?fork.alternate:pt),
    advance:route.advance.map((name,i)=>i===fork.sector?fork.detour:name),
    secs:route.secs.map((s,i)=>{
      if(i===fork.sector)return {...s,tip:fork.tip,amb:fork.amb,amb2:fork.amb2,flight:fork.flight,altitude:fork.altitude};
      if(i===fork.sector+1)return {...s,...fork.exit};
      if(i===route.secs.length-1)return {...s,boss:{...s.boss,...fork.final}};
      return s;
    })} : null;
  function laneFor(pts){
    const dist=[0];
    for(let i=1;i<pts.length;i++)dist.push(dist[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    // Miter the left-lane offset once per corner, so all four buses stay in lane through a turn.
    const lane=pts.map((b,k)=>{
      const a=pts[Math.max(0,k-1)],c=pts[Math.min(pts.length-1,k+1)];
      const l=k?dist[k]-dist[k-1]:dist[1],r=k+1<pts.length?dist[k+1]-dist[k]:l;
      const ux=(k?b[0]-a[0]:c[0]-b[0])/l,uz=(k?b[1]-a[1]:c[1]-b[1])/l;
      const vx=k+1<pts.length?(c[0]-b[0])/r:ux,vz=k+1<pts.length?(c[1]-b[1])/r:uz;
      const m=6/(1+ux*vx+uz*vz);
      return [b[0]+(uz+vz)*m,b[1]-(ux+vx)*m];
    });
    const tangent=pts.slice(1).map(([x,z],i)=>{
      const dx=x-pts[i][0],dz=z-pts[i][1],len=dist[i+1]-dist[i];
      return [dx/len,dz/len];
    });
    return {pts,dist,lane,tangent};
  }
  const streets=laneFor(route.pts),detour=alternate&&laneFor(alternate.pts);
  let {pts,dist,lane,tangent}=streets;
  const gates=fork && [route.pts[fork.via],fork.alternate].map((corner,i)=>{
    const [x,z]=route.pts[fork.via-1],dx=corner[0]-x,dz=corner[1]-z,k=50/Math.hypot(dx,dz);
    return {x:x+dx*k,z:z+dz*k,name:i?fork.detour:fork.street};
  });
  let traveled=0;
  function target(sec){return sec>0?dist[route.secs[Math.min(sec,route.secs.length)-1].at]:0;}
  let clock=0;
  function draw(){
    for(let bus=0;bus<fleet.count;bus++){
      const s=traveled-17*bus-12;
      let i=1;while(i<pts.length-1 && s>dist[i])i++;
      let [dx,dz]=tangent[i-1];
      let x=pts[i-1][0]+dx*(s-dist[i-1])+dz*6,z=pts[i-1][1]+dz*(s-dist[i-1])-dx*6,turn=0;
      // Blend both position and heading around the same corner, preserving the lane on either side.
      const corner=s-dist[i-1]<12 && i>1 ? i-1 : i;
      const ahead=dist[corner]-s;
      if(corner<pts.length-1 && ahead<46){
        const [ax,az]=tangent[corner-1],[bx,bz]=tangent[corner];
        turn=Math.sign(ax*bz-az*bx);
        if(ahead<12){
          // Both branches share the same approach until the bus crosses the stop line.
          const t=(12-ahead)/24,u=1-t,radius=12+turn*6;
          x=lane[corner][0]+radius*(bx*t*t-ax*u*u);z=lane[corner][1]+radius*(bz*t*t-az*u*u);
          dx=u*ax+t*bx;dz=u*az+t*bz;
        }
      }
      const level=route.district==='klcc' && x>=0 && x<320 && z>=0 && z<320 ? .33 : .16;
      pose.position.set(x,level,z);
      pose.rotation.y=-Math.atan2(dz,dx);pose.updateMatrix();fleet.setMatrixAt(bus,pose.matrix);
      let n=bus*4;
      for(const side of [-1,1])for(const end of [-1,1]){
        const flashing=turn===side && (clock+bus*.085)%.72<.36 && !(route.district==='kampung' && bus===0);
        offset.makeTranslation(end*5.445,1.375,side*.91).premultiply(pose.matrix);
        lamps.setMatrixAt(n,offset);
        lamps.setColorAt(n++,flashing?color.setRGB(4.5,1.35,.04):color.setHex(end>0?0x978357:0xb54032));
      }
    }
    fleet.instanceMatrix.needsUpdate=lamps.instanceMatrix.needsUpdate=lamps.instanceColor.needsUpdate=true;
  }
  // 任務自己開車：list＝每輛的 {x,z,dx,dz,turn,live,tilt}；free 時 update 不再移動車隊
  function place(list,dt=0){
    clock+=dt;
    for(let bus=0;bus<fleet.count;bus++){
      const b=list[bus],level=route.district==='klcc'&&b.x>-20&&b.x<340&&b.z>-20&&b.z<340 ? .33 : .16;
      pose.position.set(b.x,level,b.z);pose.rotation.set(0,-Math.atan2(b.dz,b.dx),b.tilt||0);pose.updateMatrix();fleet.setMatrixAt(bus,pose.matrix);
      fleet.setColorAt(bus,color.setHex(b.live===false?0x2a2725:0xffffff));
      let n=bus*4;
      for(const side of [-1,1])for(const end of [-1,1]){
        offset.makeTranslation(end*5.445,1.375,side*.91).premultiply(pose.matrix);lamps.setMatrixAt(n,offset);
        const on=b.live!==false&&(b.turn===side||b.turn===2)&&(clock+bus*.085)%.72<.36;
        lamps.setColorAt(n++,on?color.setRGB(4.5,1.35,.04):color.setHex(b.live===false?0x151311:end>0?0x978357:0xb54032));
      }
    }
    pose.rotation.set(0,0,0);
    fleet.instanceMatrix.needsUpdate=fleet.instanceColor.needsUpdate=lamps.instanceMatrix.needsUpdate=lamps.instanceColor.needsUpdate=true;
  }
  draw();
  return {fork,gates,free:false,place,
    setCourse(useDetour){
      ({pts,dist,lane,tangent}=useDetour?detour:streets);
      return useDetour?alternate:route;
    },
    reset(sec){ferries?.reset(sec);clock=0;traveled=target(sec);if(!this.free)draw();streetscape?.(clock,sec,false);},
    update(dt,sec,done){
      ferries?.update(dt,sec,done);
      clock+=dt;streetscape?.(clock,sec,done);
      if(this.free)return;
      const remaining=target(done?route.secs.length:sec)-traveled;
      if(remaining<=.01)return;
      traveled+=Math.min(remaining,dt*Math.min(18,2.5+remaining*.7));draw();
    }
  };
}
