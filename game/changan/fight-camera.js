import { clamp, eyeCeiling, pathClear } from './traversal.js';

const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const lerp=(a,b,t)=>a+(b-a)*t;
function ease(t){t=clamp(t,0,1);return t*t*(3-2*t);}
const damp=(a,b,rate,dt)=>lerp(a,b,1-Math.exp(-rate*dt));

export function fightCamera(world){
  const quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  // Foot collision allows stepping up over the top of a low wall. The lens
  // must also clear the ridge tiles that the climbing test discounts.
  const walls={blocks:(world.cover||[]).filter(b=>b.kind==='wall').map(b=>({
    x:b.x,z:b.z,hx:b.eaveX,hz:b.eaveZ,height:b.roof(b.x,b.z)+.17
  }))};
  const probe={x:0,y:0,z:0},end={x:0,y:0,z:0};
  let phase,blend,arm,bearing,visual,extra,turn,lastYaw,lastPitch,manual,range,offset,spread,side,lock,closing,arc,zoomIn;
  function reset(){
    phase=blend=bearing=visual=extra=turn=manual=range=offset=spread=zoomIn=0;
    arm=side=1;lastYaw=lastPitch=lock=closing=null;
  }
  reset();

  // Sweep the camera boom from the eye, including the low awnings outside
  // the solid shop footprint. A shortened boom must also work in a gate.
  function clear(eye,t){
    probe.x=lerp(eye.x,end.x,t);probe.y=lerp(eye.y,end.y,t);probe.z=lerp(eye.z,end.z,t);
    if(!pathClear(world,eye,probe,.21)||!pathClear(walls,eye,probe,.2))return false;
    if(eye.y>=3||probe.y<=2||!world.cover?.length)return true;
    const steps=1+Math.ceil(Math.hypot(probe.x-eye.x,probe.z-eye.z)/.54);
    for(let j=steps;j>0;j--){
      const f=t*j/steps,y=lerp(eye.y,end.y,f);
      if(y<=2)break;
      probe.x=lerp(eye.x,end.x,f);probe.z=lerp(eye.z,end.z,f);
      if(y>eyeCeiling(world,probe)-.1)return false;
    }
    return true;
  }
  function update(camera,s,dt,yaw,pitch,now){
    const battle=s.battle,active=!!battle?.active;
    if(!active&&!phase)return {yaw,pitch};
    dt=clamp(dt,0,.08);
    const entering=phase===0;
    phase=clamp(phase+dt/(active?.47:-.58),0,1);
    if(!phase){reset();return {yaw,pitch};}
    const weight=ease(phase),p=s.p,eye=camera.position,feet=eye.y-1.59;
    const finish=active&&battle.finish,enemy=finish?.enemy||battle?.target,q=enemy?.p;
    const dx=q?q.x-p.x:0,dz=q?q.z-p.z:0,length=Math.hypot(dx,dz);
    const line=length>.05?Math.atan2(dx,-dz):yaw;
    const portrait=clamp((1.32-camera.aspect)/.86,0,1),still=quiet?.matches;
    if(enemy&&lock!==enemy){
      lock=enemy;
      if(Math.abs(angle(line-yaw))>.18)side=angle(line-yaw)<0?-1:1;
    }

    // A manual pan takes priority. The returned heading stays in gameplay
    // coordinates so movement never follows the cutaway or a wall correction.
    const pan=lastYaw===null?0:angle(yaw-lastYaw);
    if(entering)bearing=visual=yaw;
    else{bearing+=pan;visual+=pan;}
    if(Math.abs(pan)>.001||(lastPitch!==null&&Math.abs(pitch-lastPitch)>.001)){
      manual=.56;turn=0;
    }
    manual=Math.max(0,manual-dt);
    const assist=active&&!manual&&!finish&&length>.35;
    const bias=s.mode==='bow'?0:side*Math.min(.52,1.6/Math.max(1,length));
    let gap=angle(line-yaw-bias);
    if(Math.abs(gap)>3&&turn*gap<0)gap=-gap;
    const speed=still?1.05:1.75;
    turn=damp(turn,assist?clamp(gap*3.1,-speed,speed):0,9,dt);
    yaw+=turn*dt;
    if(active&&!manual)pitch=damp(pitch,.075,3.2,dt);

    // Fit the main pair and nearby companions. Outliers beyond the street
    // encounter do not pull the player back into a long shot.
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    let left=0,right=0,count=0;
    for(const e of s.echoes){
      if(!e.alive)continue;
      const x=e.p.x-p.x,z=e.p.z-p.z;
      if(x*x+z*z>42||x*sin-z*cos< -2.4)continue;
      const lateral=x*cos+z*sin;
      left=Math.min(left,lateral);right=Math.max(right,lateral);count++;
    }
    const shoulder=side*(s.mode==='bow'?.59:.38)+clamp((right+left)*.23,-.8,.8);
    spread=damp(spread,clamp((count-1)*.24+Math.min(.55,(right-left)*.11),0,1),4,dt);
    zoomIn=damp(zoomIn,s.holding?1:0,8,dt);
    const wide=52+18*portrait+spread*4-zoomIn*5;
    const span=camera.aspect*Math.tan(wide*Math.PI/360);
    const need=(Math.max(right-shoulder,shoulder-left)+.55)/(.87*span);
    const base=3.65+portrait*.32+(s.running?.38:0);
    const flank=portrait*Math.min(length,7)*ease((Math.abs(angle(bearing-yaw))-.4)/.85);
    const reach=Math.max(flank,clamp(need,base,base+1.9))-zoomIn*.34;
    range=entering?reach:damp(range,reach,4.8,dt);
    offset=entering?shoulder:damp(offset,shoulder,6,dt);

    // The last echo is already flagged as defeated. Hold its side of the
    // action line through one low arc, then return to the player's heading.
    let cut=0,progress=0;
    if(finish&&q){
      if(closing!==enemy){
        closing=enemy;
        const direction=angle(yaw-line);
        arc=direction<0?-1:1;
      }
      progress=clamp(finish.age/finish.duration,0,1);
      cut=ease(progress/.32)*ease((1-progress)/.29);
    }else closing=null;
    // The paper release at 0.86 s is the quiet apex, not another camera kick.
    const glide=finish?ease(finish.age/.86):0;
    const impact=still?0:(battle?.impact||0)*(finish?1-ease(finish.age/.19):1);
    const lens=43+21*portrait,filmSpan=camera.aspect*Math.tan(lens*Math.PI/360);
    const dolly=clamp((length*.54+.61)/filmSpan,4.02,6.7)-.32*glide;
    const profile=Math.asin(clamp(.76*(dolly-length*.46)*filmSpan/Math.max(.1,length*.46),.17,1));
    const arcYaw=cut?clamp(angle(line+arc*Math.min(profile,1+.27*glide)-yaw),-.89,.89)*cut:0;
    const heading=yaw+arcYaw*(still?.28:1);
    const distance=lerp(range,dolly,cut)-.09*impact;
    const shoulderX=offset*(1-cut)+Math.sin(now*27)*impact*.025;
    const middle=cut*Math.min(.46,2.25/Math.max(.1,length));
    const pivotX=p.x+dx*middle,pivotZ=p.z+dz*middle;
    const rise=clamp((pitch-.075)*range,-1.2,2);
    const height=lerp(2.45+rise+.26*spread,finish?.mirror?1.56+.34*glide:1.38-.34*glide,cut);
    end.y=feet+height;
    function boom(a){
      end.x=pivotX-Math.sin(a)*distance+Math.cos(a)*shoulderX;
      end.z=pivotZ+Math.cos(a)*distance+Math.sin(a)*shoulderX;
    }

    // Prefer a free flank to pressing the lens into the back of the head.
    // Keep the same flank round a corner, retract immediately and extend slowly.
    let correction=0;
    boom(heading);
    if(!clear(eye,.76)){
      let best=Infinity;
      for(const delta of [.54,-.54,1.02,-1.02,1.46,-1.46,1.76,-1.76]){
        const toMove=Math.abs(angle(heading+delta-bearing));
        const againstTurn=assist&&Math.abs(gap)>.18&&delta*gap<0;
        const cost=Math.abs(delta)+.8*toMove+(againstTurn?.66:0);
        if(cost>=best)continue;
        boom(heading+delta);
        if(clear(eye,.82)){correction=delta;best=cost;}
      }
    }
    // Limit the actual lens turn, including overlapping auto-pan and collision
    // corrections. Manual movement was applied separately above.
    const limit=dt*(still?1.14:finish?2.12:1.86);
    bearing+=clamp(angle(heading+correction-bearing),-limit,limit);
    boom(bearing);
    let room=1;
    if(!clear(eye,1)){
      let lo=0,hi=1;
      for(let k=0;k<7;k++){
        const mid=(lo+hi)*.5;
        if(clear(eye,mid))lo=mid;else hi=mid;
      }
      room=lo;
    }
    arm=Math.min(room,damp(arm,1,5.4,dt));
    const zoom=weight*arm;
    const lengthXZ=Math.hypot(end.x-eye.x,end.z-eye.z);
    blend=Math.min(weight,zoom*lengthXZ/2.8);
    const view=weight*ease(arm/.36);
    const focus=1.25+clamp(((q?.y??p.y)-p.y)*.36,-.64,.62)-(finish?.mirror?.09:.2)*cut;
    const tilt=Math.atan2(lerp(1.59,height,arm)-focus,Math.max(.4,arm*distance)+.72*(1-cut));
    eye.set(lerp(eye.x,end.x,zoom),lerp(eye.y,end.y,zoom),lerp(eye.z,end.z,zoom));
    // In a lane a wall may force the boom sideways. Aim back between the
    // actors and open the lens only as far as needed to include both.
    let shift=0,widen=0;
    const fov=lerp(wide,lens,cut)+13*(1-arm);
    if(active&&q&&!manual&&Math.abs(angle(bearing-heading))>.14&&view>.4){
      const near=angle(Math.atan2(p.x-eye.x,eye.z-p.z)-bearing);
      const far=angle(Math.atan2(q.x-eye.x,eye.z-q.z)-bearing);
      const half=Math.atan(camera.aspect*Math.tan(fov*Math.PI/360));
      if(Math.abs(far)<1.63){
        shift=(near+far)*.5*ease((Math.abs(far)/half-.62)/.35);
        const need=Math.abs(near-far)*.57;
        widen=clamp(Math.atan(Math.tan(need)/camera.aspect)*360/Math.PI-fov,0,105-fov);
      }
    }
    extra=damp(extra,widen,7,dt);
    visual+=clamp(angle(bearing+shift-visual),-limit,limit);
    if(!active)yaw=visual;
    lastYaw=yaw;lastPitch=pitch;
    camera.rotation.set(-lerp(pitch,tilt,view),-visual,0,'YXZ');
    camera.fov=lerp(camera.fov,fov+extra-impact*1.1,view);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return {yaw,pitch};
  }
  return {update,reset,get blend(){return blend;}};
}
