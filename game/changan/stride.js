import { clamp } from './traversal.js';

// Keep the approach to a turn separate from the size of the next step. A
// reversal needs a planted foot before we start travelling in the new direction.
export function groundStride(body,dx,dz,speed,dt){
  const intent=Math.hypot(dx,dz);
  const bearing=intent?Math.atan2(dx,dz):body.yaw;
  const gap=bearing-body.yaw;
  const delta=Math.atan2(Math.sin(gap),Math.cos(gap));
  const turn=delta/Math.PI;
  const rate=clamp(delta*14,-10.5,10.5);
  body.spin+=clamp(rate-body.spin,-85*dt,85*dt);
  const rotation=body.spin*dt;
  if(Math.abs(rotation)>=Math.abs(delta)&&rotation*delta>=0){
    body.yaw+=delta;body.spin=0;
  }else body.yaw+=rotation;

  const facing=clamp((Math.cos(delta)+.25)/1.25,0,1);
  const desired=speed*intent*facing;
  const before=Math.hypot(body.vx,body.vz);
  const change=desired-before;
  const pace=before+clamp(change,-26*dt,20*dt);
  // During braking carry the last step forward, then redirect the push.
  const bearingNow=Math.atan2(body.vx,body.vz);
  const axis=body.yaw+(delta-clamp(rotation,-Math.abs(delta),Math.abs(delta)))*.35;
  const angle=change<0&&before>.02?
    bearingNow+Math.atan2(Math.sin(axis-bearingNow),Math.cos(axis-bearingNow))*Math.min(1,dt*8*facing):axis;
  body.vx=pace*Math.sin(angle);body.vz=pace*Math.cos(angle);
  return {turn,accel:(pace-before)/(dt*26)};
}

// A short central dead zone, then a continuous walk-to-run transition.
export function stickPace(amount){
  return amount<=.65?2.1*clamp((amount-.1)/.55,0,1):2.1+3.3*clamp((amount-.65)/.35,0,1);
}
