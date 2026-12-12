import * as T from '../../game/lib/three.module.js';

const V=T.Vector3;
// A short angular follow keeps the nose visible as it leads into a bank.
// Aim is projected from the simulated heading, independent of the chase rig.
export class Chase {
  constructor(){
    this.heading=new T.Quaternion();
    this.reset();
  }
  reset(){
    this.heading.identity();
    this.offset=this.lift=this.tilt=this.kick=0;
    this.lastBoost=0;
  }
  follow(cam,player,aspect,dt,b){
    const {boost,bank,yaw,pitch,time:t}=b;
    const tall=aspect<.95;
    const narrow=Math.min(1,aspect*.95);
    const damp=(a,to,rate)=>T.MathUtils.damp(a,to,rate,dt);
    const roll=b.rollAge>0 ? b.rollSign*Math.sin(b.rollAge*Math.PI/.72)**2 : 0;
    const launch=Math.max(0,1-t/1.33)**3;
    const power=Math.min(1,boost+launch);
    const throttle=b.speed/58;
    const slip=.064*narrow;
    this.offset=damp(this.offset,yaw*slip-roll*.143*narrow,7.5);
    this.lift=damp(this.lift,-.029*pitch-.095*Math.abs(roll)-.054*Math.abs(yaw),6);
    this.tilt=damp(this.tilt,bank*.37-.16*roll,5.25);
    this.kick=damp(this.kick+boost-this.lastBoost,0,3.4);
    this.lastBoost=boost;
    this.heading.slerp(b.q,1-Math.exp(-dt*(tall?14.8:10.35)));
    cam.quaternion.copy(this.heading);
    // Keep steep dives and climbs clear of the aircraft silhouette.
    const lead=dir.set(0,0,-1).applyQuaternion(b.q).applyQuaternion(cam.quaternion.clone().invert());
    cam.rotateX(.67*Math.atan2(lead.y,-lead.z));
    cam.rotateZ(this.tilt+.009*Math.sin(t*1.24)+.12*launch);
    // Brief vibration on spool-up and impact. Keep cruise steady.
    const jolt=b.shock*.026+Math.abs(this.kick)*.006+launch*.004;
    cam.rotateX(jolt*Math.sin(t*72));
    cam.rotateY(jolt*.8*Math.cos(t*61));
    cam.fov=55+6*b.flare**3+3*(throttle-1)+8*boost+6*this.kick-6*launch;
    cam.updateProjectionMatrix();

    const cruise=tall?Math.max(26,23.3/aspect):Math.max(25.8,34.5/aspect);
    const dist=cruise*(1+.075*boost+.079*this.kick-.087*launch+.152*Math.abs(roll)+.067*Math.abs(yaw)+.007*Math.sin(t*2.6));
    const lift=(tall?.162:.218)+this.lift-.025*boost-.039*launch;
    const sway=.012*Math.sin(t*1.67)+.005*Math.sin(t*3.18);
    const heave=.008*Math.sin(t*2.96)+.004*Math.sin(t*1.28);
    player.position.set(-this.offset+sway-.042*launch*narrow,-lift+heave,-1)
      .multiplyScalar(dist).applyQuaternion(cam.quaternion);
    player.quaternion.copy(b.q);
    player.rotateZ(bank+b.roll+.026*Math.sin(t*1.7)+.29*launch);
    player.rotateX(.114+pitch*.054+.038*power+heave);
    player.rotateY(-yaw*.046+.13*launch);
    player.userData.update(t,power,b.flare,boost);
    return b.p.clone().sub(player.position);
  }
}

// Short-lived, world-space wakes. Samples remain on the flight path while
// the wing tips and nozzles travel with the ship, including during a roll.
const blue=[.055,.34,1], core=[.46,.86,1], mist=[.46,.79,1];
const smooth=T.MathUtils.smoothstep;
const p=new V(), q=new V(), axis=new V(), dir=new V();
const head=new V(),tail=new V();

export class Slipstream {
  constructor(){
    this.history=[];
    this.dust=Array.from({length:1150},()=>new V());
    this.previousEye=new V();
    this.delta=new V();
  }
  reset(){
    this.history.length=0;
    for(const d of this.dust) d.random().subScalar(.5).multiplyScalar(146);
  }
  update(b,eye,player,camera,streaks){
    const now=b.time, boost=b.boost;
    const turn=Math.hypot(b.pitch,b.yaw);
    const pressure=Math.min(1,boost+Math.max(0,1-now)*.64);
    const flow=Math.min(1,.26+.54*turn+.67*pressure+(b.rollAge>0?.54:0));
    this.delta.subVectors(eye,this.previousEye);
    if(!this.history.length) this.delta.set(0,0,0);
    this.previousEye.copy(eye);
    const points=player.userData.wakes.map(local=>local.clone().applyQuaternion(player.quaternion).add(b.p));
    const sample={points,now,flow};
    const trace=this.history;
    while(trace.length>=58 || trace.length && now-trace[0].now>.52) trace.shift();
    // Avoid frame-rate-dependent lengths on high refresh rate displays.
    if(!trace.length || now-trace.at(-1).now>=1/100) trace.push(sample);
    else if(trace.length>1 && now-trace.at(-2).now<1/70) trace[trace.length-1]=sample;
    else trace.push(sample);
    for(let i=trace.length-1;i>0;i--){
      const a=trace[i], z=trace[i-1];
      for(let k=0;k<4;k++){
        const tip=k%2;
        const life=tip?.31+.176*flow:.222+.101*pressure;
        const u=Math.max(0,1-(now-a.now)/life);
        if(!u) continue;
        const v=Math.max(0,1-(now-z.now)/life);
        p.subVectors(a.points[k],eye);
        q.subVectors(z.points[k],eye);
        // A shared tangent on each side of a sample closes seams on turns.
        head.subVectors(z.points[k],(trace[i+1]||a).points[k]).cross(p).normalize();
        tail.subVectors((trace[i-2]||z).points[k],a.points[k]).cross(q).normalize();
        if(tip){
          const w=.036+.047*a.flow, alpha=a.flow*.63;
          streaks.add(p,q,w,w,mist,u*u*alpha,v*v*alpha,head,tail);
          streaks.add(p,q,w*4,w*4,blue,u*alpha*.26,v*alpha*.26,head,tail);
        }else{
          const w=.68+.19*pressure, alpha=.185+.32*pressure;
          streaks.add(p,q,w*u+.001,w*v+.001,core,alpha*u*u,alpha*v*v,head,tail);
          streaks.add(p,q,w*1.8,w*1.8,blue,u*.26,v*.26,head,tail);
          streaks.add(p,q,w*2.6,w*2.6,blue,u*.103,v*.103,head,tail);
        }
      }
    }

    // Nearby motes give a sense of distance even looking out into deep space.
    // Wrap in a world-aligned volume, fade at its boundary and clear the sight.
    dir.set(0,0,-1).applyQuaternion(camera.quaternion);
    axis.copy(b.velocity).multiplyScalar(.039+.049*pressure);
    const wrap=x=>x-146*Math.floor(x/146+.5);
    for(const d of this.dust) {
      d.sub(this.delta);
      d.set(wrap(d.x),wrap(d.y),wrap(d.z));
      const z=dir.dot(d);
      if(z<1 || z>73) continue;
      const r=d.length();
      const angle=z/r;
      if(r>73 || angle<.35) continue;
      const fade=(1-smooth(r,46,73))*smooth(z,1,8)*(1-.93*smooth(angle,.89,.997));
      if(fade<.006) continue;
      const width=.016+.00152*z;
      q.copy(d).add(axis);
      streaks.add(d,q,width,width*.43,mist,fade*(.54+.44*pressure),0);
    }
  }
}
