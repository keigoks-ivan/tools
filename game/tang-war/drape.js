import * as T from 'three';
import { joints } from './wardrobe.js';

// Secondary joints only on the four fitted costumes. Each chain has a waist
// pivot and a lower pivot. Bind transforms are in the sculpt's A-pose space.
const panels=[['L',.175,-.02],['R',-.175,-.02],['Train',0,-.15]];
const start=joints.length;
const {smoothstep,clamp}=T.MathUtils;
const hem=new WeakSet();

export function tailor(geometry,train=false){
  if(hem.has(geometry))return;
  const {position:p,skinIndex:indices,skinWeight:weights}=geometry.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(y>1.04||y<.37)continue;
    // Leave the inner trousers and boots rigidly weighted to the legs.
    const radius=Math.hypot(Math.abs(x)-.132,z);
    const outer=train?1:smoothstep(radius,.101,.157)*smoothstep(y,.37,.46);
    // The underlying coat is one continuous mesh. Fade out before the
    // centre seam so opposite thighs cannot pull neighbours apart.
    const side=smoothstep(Math.abs(x),.025,.125);
    const rear=(1-side)*smoothstep(-z,.095,.16);
    const amount=outer*(1-smoothstep(y,.56,1.04))*(train?.92:Math.max(side*.39,rear*.24));
    if(amount<.005)continue;
    const panel=train||rear*.24>side*.39?2:x>0?0:1;
    const bone=start+2*panel,tip=1-smoothstep(y,.49,.83);
    const a=indices.getX(i),b=indices.getY(i),u=weights.getX(i),v=weights.getY(i);
    if((a>=6&&a<14)||u+v<.01)continue;
    const r=(1-amount)/(u+v);
    indices.setXYZW(i,a,b,bone,bone+1);
    if(weights.normalized){
      // Round cumulative weights so the four bytes always sum to 255.
      const a0=Math.round(u*r*255),a1=Math.round((1-amount)*255),a2=Math.round((1-amount*tip)*255);
      weights.setXYZW(i,a0/255,(a1-a0)/255,(a2-a1)/255,(255-a2)/255);
    }else weights.setXYZW(i,u*r,v*r,amount*(1-tip),amount*tip);
  }
  hem.add(geometry);
}

export function drape(bones,bind){
  const hips=bones[0],last=new T.Vector3(),pos=new T.Vector3(),v=new T.Vector3();
  const inv=new T.Matrix4(),frame=new T.Matrix4();
  const chains=panels.map(([name,x,z],i)=>{
    let parent=hips,previous=bind[0];
    const links=[.998,.744].map((y,k)=>{
      const bone=new T.Bone(),rest=new T.Matrix4().makeTranslation(x,y,z);
      bone.name='Skirt_'+name+k;
      frame.multiplyMatrices(previous,rest).decompose(bone.position,bone.quaternion,bone.scale);
      parent.add(bone);parent=bone;previous=rest.invert();
      bones.push(bone);bind.push(previous);
      return {bone,base:bone.quaternion.clone(),angle:0,velocity:0};
    });
    return {links,knee:i<2?bones[joints.indexOf(name+'_LowerLeg')]:null,sign:i===0?1:-1};
  });
  const feet=['L_Foot','R_Foot'].map(name=>bones[joints.indexOf(name)]);
  let ready=false;
  return (dt,reset,mounted)=>{
    hips.updateWorldMatrix(true,false);
    frame.copy(hips.matrixWorld).multiply(bind[0]);
    inv.copy(frame).invert();
    pos.setFromMatrixPosition(hips.matrixWorld);
    const speed=ready&&!reset&&dt>0?clamp(pos.distanceTo(last)/dt,0,8):0;
    last.copy(pos);ready=true;
    const trailing=speed*.036;
    for(const {links,knee,sign} of chains){
      let target=trailing+.04;
      if(knee){
        knee.getWorldPosition(v).applyMatrix4(inv);
        const angle=Math.atan2(-v.z,.97-v.y);
        // Lift over the advancing knee, then let the lower edge trail it.
        target=clamp(angle*(angle<0?1.06:.55)+trailing*.26,-1.35,.87);
      }
      // Fold the train out of the way of the rising heel.
      if(!knee&&!mounted)for(const foot of feet){
        foot.getWorldPosition(v).applyMatrix4(inv);
        const clearance=Math.atan2(-v.z-.11,Math.max(.17,1-v.y));
        target=Math.max(target,clamp(clearance,0,.86)*smoothstep(v.y,.16,.41));
      }
      if(mounted)target=knee?-.95:.44;
      for(let k=0;k<2;k++){
        const s=links[k],goal=k?trailing*.63-target*.12:target;
        if(reset){s.angle=goal;s.velocity=0}
        if(!knee&&!k&&s.angle<goal-.1)s.angle=goal-.1;
        if(knee&&!k&&s.angle>goal+.05)s.angle=goal+.05;
        for(let t=Math.min(dt,.08);t>0;t-=1/120){
          const step=Math.min(t,1/120),freq=k?19:33;
          s.velocity+=((goal-s.angle)*freq*freq-1.68*freq*s.velocity)*step;
          s.angle+=s.velocity*step;
        }
        s.bone.quaternion.copy(s.base);
        s.bone.rotateX(s.angle);
        if(knee)s.bone.rotateZ(sign*(mounted?.32:.02+trailing*.22));
      }
    }
  };
}
