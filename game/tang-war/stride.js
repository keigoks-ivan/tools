// Feet that really stand. The clips swing a weapon on the spot while the rules carry the man
// forward, so without this he skates. Each boot holds the ground it was put on until the body has
// gone too far from it, then it lifts, steps to where the body is going and takes the weight.
// Runs after the clip, before the cape. Only the hips' height and the legs are touched.
export function createStride(T,root,model){
  const bone=n=>model.getObjectByName('J_Bip_'+n),V=()=>new T.Vector3(),hips=bone('C_Hips');
  const feet=['L','R'].map((s,i)=>({thigh:bone(s+'_UpperLeg'),shin:bone(s+'_LowerLeg'),foot:bone(s+'_Foot'),side:i?-1:1,
    at:V(),from:V(),now:V(),clip:V(),goal:V(),yaw:0,fromYaw:0,t:1,dur:.16,step:false,free:false,lift:0}));
  const touched=[hips,...feet.flatMap(f=>[f.thigh,f.shin,f.foot])],saved=touched.map(()=>new T.Quaternion()),base=V();
  const was=V(),vel=V(),a=V(),b=V(),c=V(),d=V(),e=V(),p=V(),u=V(),w=V(),fwd=V(),moved=V();
  const q=new T.Quaternion(),pq=new T.Quaternion(),Y=new T.Vector3(0,1,0),side=V();
  const {clamp,lerp,smoothstep}=T.MathUtils;
  model.updateWorldMatrix(true,true);
  // how high the ankle stands when the boot is flat
  const rest=(feet[0].foot.getWorldPosition(a).y-model.getWorldPosition(b).y)/(model.matrixWorld.getMaxScaleOnAxis()||1),flat=rest>.04&&rest<.2?rest:.095;
  let held=false,weight=0,drop=0,primed=false,yaw0=0,landed=0;
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
  const turn=(bone,q_)=>{bone.parent.getWorldQuaternion(pq);bone.getWorldQuaternion(q).premultiply(q_);bone.quaternion.copy(pq.invert().multiply(q));bone.updateWorldMatrix(false,true)};
  const swing=new T.Quaternion();
  function reach(f,goal,share){
    f.thigh.getWorldPosition(a);f.shin.getWorldPosition(b);f.foot.getWorldPosition(c);
    const m=a.distanceTo(b),n=b.distanceTo(c);d.copy(goal).sub(a);const L=clamp(d.length(),Math.abs(m-n)+.02,(m+n)*.997);d.normalize();
    // the knee keeps pointing where the clip pointed it
    u.copy(c).sub(a).normalize();p.copy(b).sub(a);p.addScaledVector(u,-p.dot(u));
    p.addScaledVector(fwd,.10);p.addScaledVector(d,-p.dot(d)).normalize();
    const x=(m*m-n*n+L*L)/(2*L),h=Math.sqrt(Math.max(0,m*m-x*x));
    e.copy(a).addScaledVector(d,x).addScaledVector(p,h);w.copy(a).addScaledVector(d,L);
    turn(f.thigh,swing.setFromUnitVectors(u.copy(b).sub(a).normalize(),e.sub(a).normalize()));
    f.shin.getWorldPosition(b);f.foot.getWorldPosition(c);
    turn(f.shin,swing.setFromUnitVectors(u.copy(c).sub(b).normalize(),w.sub(b).normalize()));
  }
  return {
    feet,
    // the mixer only writes what changed, so give it back its own pose first
    restore(){if(!held)return;held=false;hips.position.copy(base);touched.forEach((o,i)=>o.quaternion.copy(saved[i]))},
    // returns how hard a boot came down this frame, 0 when none did
    update(dt,{on,yaw,ground=0,reset=false}){
      landed=0;
      const k=model.matrixWorld.getMaxScaleOnAxis()||1;
      if(!primed||reset||Math.hypot(root.position.x-was.x,root.position.z-was.z)>1.6){primed=true;weight=on?1:0;vel.set(0,0,0);was.copy(root.position);yaw0=yaw;for(const f of feet)f.t=-1;drop=0}
      moved.copy(root.position).sub(was).setY(0);
      if(dt>0){u.copy(root.position).sub(was).setY(0).divideScalar(dt);vel.lerp(u,1-Math.exp(-dt*45))}
      const spin=dt>0?Math.abs(wrap(yaw-yaw0))/dt:0;yaw0=yaw;was.copy(root.position);
      const want=on&&spin<9?1:0;
      if(want&&weight<.02)for(const f of feet)f.t=-1;
      weight+=clamp(want-weight,-dt*11,dt*16);
      if(weight<=.001)return 0;
      base.copy(hips.position);touched.forEach((o,i)=>saved[i].copy(o.quaternion));held=true;
      root.updateWorldMatrix(true,false);model.updateWorldMatrix(false,true);
      fwd.set(Math.sin(yaw),0,Math.cos(yaw));side.set(fwd.z,0,-fwd.x);
      const speed=vel.length(),flying=speed>11.5,sole=flat*k;
      for(const f of feet){f.foot.getWorldPosition(f.clip);f.hipY=f.thigh.getWorldPosition(a).y;f.hx=a.x;f.hz=a.z;f.leg=a.distanceTo(f.shin.getWorldPosition(b))+b.distanceTo(f.clip);f.up=f.clip.y-ground-sole}
      const along=f=>f.now.x*fwd.x+f.now.z*fwd.z,front=along(feet[0])>=along(feet[1])?feet[0]:feet[1];
      for(const f of feet){
        if(f.t===-1){f.at.copy(f.clip);f.now.copy(f.clip);f.yaw=yaw;f.t=1;f.step=false;f.free=false}
        const other=feet[f===feet[0]?1:0],kick=f.up>.17*k;
        if(!f.step){
          const gap=Math.hypot(f.clip.x-f.at.x,f.clip.z-f.at.z),twist=Math.abs(wrap(yaw-f.yaw));
          const far=Math.hypot(f.hx-f.at.x,f.hz-f.at.z)>f.leg*.74;
          const og=Math.hypot(other.clip.x-other.at.x,other.clip.z-other.at.z);
          if(kick||far||!other.step&&(gap>.20*k&&gap>=og*.8||twist>.75)){
            f.step=true;f.t=0;f.from.copy(f.now);f.fromYaw=f.yaw;f.free=kick;f.dur=clamp(.21-speed*.011,.12,.20);
          }
        }
        if(f.step){
          f.t+=dt/f.dur;if(kick)f.free=true;
          const left=Math.max(0,1-f.t)*f.dur,lead=Math.min(.42*k,speed*(.07));
          f.goal.copy(f.clip);
          if(flying){
            // Too fast to run: one long low leap, legs split, down again when he slows.
            f.from.x+=moved.x;f.from.z+=moved.z;f.t=Math.min(f.t,.62);const ahead=f===front?.36:-.44;f.goal.copy(root.position).addScaledVector(side,f.side*.13*k).addScaledVector(fwd,ahead*k);
          }else if(!f.free&&speed>.6)f.goal.addScaledVector(vel,left+lead/speed);
          const s=smoothstep(Math.min(1,f.t),0,1),go=Math.hypot(f.goal.x-f.from.x,f.goal.z-f.from.z);
          f.now.x=lerp(f.from.x,f.goal.x,s);f.now.z=lerp(f.from.z,f.goal.z,s);
          f.yaw=f.fromYaw+wrap(yaw-f.fromYaw)*s;
          f.lift=Math.sin(Math.PI*Math.min(1,Math.max(0,f.t)))*clamp(.05+go*.11,.05,.19)*k;
          if(f.t>=1&&!(f.free&&kick)){f.step=false;f.free=false;f.at.copy(f.now);landed=Math.max(landed,go);f.lift=0}
        }else{f.now.x=f.at.x;f.now.z=f.at.z;f.lift*=Math.exp(-dt*30)}
        f.now.y=f.step?Math.max(f.clip.y,ground+sole+f.lift):Math.min(Math.max(f.clip.y,ground+sole*.8),ground+sole+.07*k);
      }
      // Long strides sit lower.
      let need=0;
      for(const f of feet){if(f.step)continue;const h=Math.hypot(f.hx-f.now.x,f.hz-f.now.z),r=f.leg*.985,tall=Math.sqrt(Math.max(.01,r*r-Math.min(h,r*.93)**2));need=Math.max(need,f.hipY-f.now.y-tall)}
      need=clamp(need,0,.26*k);drop+=(need-drop)*(1-Math.exp(-dt*(need>drop?34:14)));
      hips.position.y-=drop*weight/k;hips.updateWorldMatrix(false,true);
      for(const f of feet){
        c.copy(f.clip);c.y-=drop*weight;u.copy(c).lerp(f.now,weight);
        // heel comes up behind him before the toe lets go
        f.thigh.getWorldPosition(a);const trail=-((f.now.x-a.x)*fwd.x+(f.now.z-a.z)*fwd.z),far=Math.hypot(u.x-a.x,u.z-a.z),heel=f.step?clamp(trail/k,0,.6)*.7:clamp((far/k-.36)*1.5,0,.6)*(trail>0?1:0);
        const pitch=heel*weight;u.y+=Math.sin(pitch)*.13*k;
        f.foot.getWorldQuaternion(q);const keep=q.clone();
        reach(f,u);
        swing.setFromAxisAngle(side,pitch);keep.premultiply(swing.multiply(new T.Quaternion().setFromAxisAngle(Y,wrap(f.yaw-yaw)*weight)));
        f.foot.parent.getWorldQuaternion(pq);f.foot.quaternion.copy(pq.invert().multiply(keep));f.foot.updateWorldMatrix(false,true);
      }
      return landed*weight;
    }
  };
}
