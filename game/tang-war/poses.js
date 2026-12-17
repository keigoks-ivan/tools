import * as T from 'three';
import { joints } from './wardrobe.js';

// How people stand when they are not fighting. Each pose says where the upper arm and the forearm point
// (x to his own left, y up, z forward), how far he bows, and what his legs do.
const down=(k=1)=>[[.22,-1,-.02],[-.08*k,-1,.36]];
const poses={
  stand:{L:down(),R:down()},
  // both hands held before the chest, as people do when they are afraid for someone
  worry:{L:[[.16,-1,.12],[-.62,.34,.62]],R:[[.16,-1,.12],[-.62,.22,.62]],bow:.05},
  // something held out in both hands
  give:{L:[[.10,-.86,.42],[-.26,.10,1]],R:[[.10,-.86,.42],[-.26,.10,1]],bow:.10},
  halt:{L:down(),R:[[.30,-.10,.95],[.06,.30,1]]},
  point:{L:down(),R:[[.34,-.02,.95],[.10,.10,1]]},
  reach:{L:down(),R:[[.12,.02,1],[-.04,.16,1]],bow:.16},
  signal:{L:down(),R:[[.30,.95,.12],[.04,1,.10]]},
  hurt:{L:[[.20,-1,.18],[-.80,-.10,.50]],R:[[.30,-1,.10],[-.10,-.9,.45]],bow:.30,legs:[[.10,-1,.28],[.04,-1,-.22]]},
  fist:{L:down(),R:[[.18,-.92,.22],[-.50,.62,.50]]},
  hips:{L:[[.60,-.80,-.10],[-.75,-.35,.42]],R:[[.60,-.80,-.10],[-.75,-.35,.42]]},
  proud:{L:[[.50,-.86,-.06],[-.62,-.50,.40]],R:down(),bow:-.06}
};
export function createPoser(rig,root,model){
  const rest=rig.make(),still=joints.map(n=>rig.bone(rest,n).quaternion.clone()),hip=rig.bone(rest,'C_Hips').position.clone(),bones=joints.map(n=>rig.bone(model,n)),b=n=>bones[joints.indexOf(n)];
  const was=joints.map(()=>new T.Quaternion()),from=new T.Vector3(),goal=joints.map(()=>new T.Quaternion()),shown=joints.map(()=>new T.Quaternion()),P=new T.Quaternion(),W=new T.Quaternion(),Y=new T.Quaternion(),R=new T.Quaternion(),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3();
  let w=0,name='',dirty=false;
  const aim=(a,c,x,y,z)=>{a=b(a);c=b(c);a.updateWorldMatrix(true,true);a.getWorldPosition(A);c.getWorldPosition(B);R.setFromUnitVectors(B.sub(A).normalize(),C.set(x,y,z).normalize().applyQuaternion(Y));a.parent.getWorldQuaternion(P);a.getWorldQuaternion(W);a.quaternion.copy(P.invert().multiply(R).multiply(W))};
  return {
    // Undo last frame's acting before the clips move on.
    restore(){if(!dirty)return;dirty=false;bones.forEach((x,i)=>x.quaternion.copy(was[i]));b('C_Hips').position.copy(from)},
    get weight(){return w},
    update(dt,want,time,now){
      const first=want&&!w;w+=((want?1:0)-w)*(now?1:Math.min(1,dt*9));if(w<.004){w=0;name='';return}
      dirty=true;bones.forEach((x,i)=>was[i].copy(x.quaternion));from.copy(b('C_Hips').position);
      const p=poses[want||name]||poses.stand,breath=Math.sin(time*1.7);if(want)name=want;
      root.getWorldQuaternion(Y);
      bones.forEach((x,i)=>x.quaternion.copy(still[i]));b('C_Hips').position.copy(hip);
      const bow=(p.bow||0)+.012*breath;for(const n of ['C_Spine','C_Chest'])if(b(n)){const x=b(n);x.updateWorldMatrix(true,false);x.parent.getWorldQuaternion(P);C.set(1,0,0).applyQuaternion(Y).applyQuaternion(P.invert());x.quaternion.premultiply(R.setFromAxisAngle(C,bow/2))}
      for(const s of ['L','R']){const k=s==='L'?1:-1,[u,f]=p[s];aim(s+'_UpperArm',s+'_LowerArm',k*(u[0]+.012*breath),u[1],u[2]);aim(s+'_LowerArm',s+'_Hand',k*f[0],f[1]+.015*breath,f[2]);
        const [t,c]=p.legs||[[.05,-1,s==='L'?.07:-.03],[.03,-1,s==='L'?-.02:-.10]],m=p.legs&&s==='R'?-.55:1;aim(s+'_UpperLeg',s+'_LowerLeg',k*t[0],t[1],t[2]*m);aim(s+'_LowerLeg',s+'_Foot',k*c[0],c[1],p.legs?c[2]*(s==='R'?1.3:.6):c[2])}
      bones.forEach((x,i)=>{goal[i].copy(x.quaternion);if(first||now)shown[i].copy(now?goal[i]:was[i]);shown[i].slerp(goal[i],now?1:Math.min(1,dt*7));x.quaternion.copy(was[i]).slerp(shown[i],w)});
      b('C_Hips').position.copy(from).lerp(hip,w);
    }
  };
}
// A pair of cloth shoes, small enough for two hands.
export function shoes(color=0x2b2430){
  const g=new T.Group(),cloth=new T.MeshStandardMaterial({color,roughness:.95}),sole=new T.MeshStandardMaterial({color:0xd9ccb0,roughness:1});
  for(const s of [-1,1]){const a=new T.Group();
    const top=new T.Mesh(new T.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI*.52),cloth);top.scale.set(.044,.052,.125);const mouth=new T.Mesh(new T.CircleGeometry(1,18),new T.MeshStandardMaterial({color:0x120d10,roughness:1}));mouth.rotation.x=-Math.PI/2;mouth.scale.set(.029,.052,1);mouth.position.set(0,.047,-.052);
    const base=new T.Mesh(new T.CylinderGeometry(1,1,.018,24),sole);base.scale.set(.046,1,.128);a.add(top,mouth,base);a.position.x=s*.05;a.rotation.y=s*.05;g.add(a)}
  g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g;
}
