// A roof has a solid wall footprint and an overhang. The latter supports
// feet from above, but leaves space for passing underneath at street level.
export const edge=55;
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const blend=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
function inside(r,x,z,pad) {
  if(Math.abs(x-r.x)>r.hx+pad||Math.abs(z-r.z)>r.hz+pad)return false;
  return !r.passage||Math.abs(r.passage==='x'?x-r.x:z-r.z)>2.46-pad;
}
export function roofBelow(world,x,z,limit) {
  let y=0,left,right,front,back;
  // Neighbouring shop roofs leave 4–10 cm seams. Support a foot only
  // between opposing edges, never by extending a lone roof into the air.
  const seam=.12;
  for(const b of world.cover){
    const dx=x-b.x,dz=z-b.z;
    const ux=Math.abs(dx)-b.eaveX,uz=Math.abs(dz)-b.eaveZ;
    if(ux<=0 && uz<=0){
      const h=b.roof(x,z);
      if(h<=limit && h>y)y=h;
    }else if(b.kind==='shop' && ux<=seam && uz<=seam){
      if(uz<=0){
        const edge={gap:ux,height:b.roof(x-Math.sign(dx)*ux,z)};
        if(dx>0)left=edge;
        else right=edge;
      }else if(ux<=0){
        const edge={gap:uz,height:b.roof(x,z-Math.sign(dz)*uz)};
        if(dz>0)back=edge;
        else front=edge;
      }
    }
  }
  function bridge(a,b){
    if(!a||!b||a.gap+b.gap>seam||Math.abs(a.height-b.height)>.12)return 0;
    const h=blend(a.height,b.height,a.gap/(a.gap+b.gap));
    return h<=limit ? h:0;
  }
  return Math.max(y,bridge(left,right),bridge(front,back));
}
function obstacle(r,x,z,y,pad){
  if(!inside(r,x,z,pad))return false;
  if(r.roof) return y<r.roof(x,z)-.36;
  return y<r.height;
}
export function pathClear(world,a,b,pad=.03) {
  const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
  for (const r of world.blocks) {
    if(r.x+r.hx+pad<Math.min(a.x,b.x)||r.x-r.hx-pad>Math.max(a.x,b.x)||
       r.z+r.hz+pad<Math.min(a.z,b.z)||r.z-r.hz-pad>Math.max(a.z,b.z))continue;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)*3));
    for(let i=1;i<=n;i++)if(obstacle(r,a.x+dx*i/n,a.z+dz*i/n,a.y+dy*i/n,pad))return false;
  }
  return true;
}
export function slide(world,p,dx,dz,pad=.32) {
  const ox=p.x,oz=p.z;
  const x=clamp(p.x+dx,-edge,edge),z=clamp(p.z+dz,world.north??-edge,edge);
  if(dx&&!world.blocks.some(r=>obstacle(r,x,p.z,p.y,pad)))p.x=x;
  if(dz&&!world.blocks.some(r=>obstacle(r,p.x,z,p.y,pad)))p.z=z;
  return Math.hypot(p.x-ox,p.z-oz);
}
// Same bay layout and valance beam as architecture.shop and canopy.
function hasCanopy(b,x,z,nx,nz) {
  if(b.kind!=='shop' || !Number.isFinite(b.variant) || b.variant%4===3 ||
     b.frontX!==-nx || b.frontZ!==-nz)return false;
  const bay=(Math.max(b.hx,b.hz)-.18)*2/3,n=1+b.variant%3;
  const offset=n===2 ? (b.variant%2-.5)*bay:0;
  const along=(x-b.x)*b.frontZ-(z-b.z)*b.frontX;
  return Math.abs(along-offset)<n*bay/2+.19;
}

// Keep the eye below a low fabric valance during a jump from the street.
// Mantling takes a different path around the outside of the same canopy.
export function eyeCeiling(world,p) {
  for(const b of world.cover){
    if(b.kind!=='shop')continue;
    const front=(p.x-b.x)*b.frontX+(p.z-b.z)*b.frontZ;
    const edge=b.frontX?b.eaveX:b.eaveZ;
    if(front<0||front>edge+1.05||!hasCanopy(b,p.x,p.z,-b.frontX,-b.frontZ))continue;
    return 2.1+smooth(clamp((front-edge-.66)/.39,0,1))*.4;
  }
  return Infinity;
}

export function climbTarget(world,p,fx,fz) {
  let best=null;
  for(const b of world.cover){
    if(b.kind!=='shop'&&b.kind!=='wall')continue;
    const wall=b.kind==='wall';
    // Work in the outward face's coordinates, not along a diagonal to
    // the nearest corner. This leaves room for a hand on each side.
    for(const axis of ['x','z']){
      const along=axis==='x', tangent=along ? 'z':'x';
      const half=along ? b.hx:b.hz,edgeLen=along ? b.hz:b.hx;
      const extent=along ? b.eaveX:b.eaveZ;
      const distance=Math.abs(p[axis]-b[axis])-half;
      if(distance<=0||distance>2.85||edgeLen<.32)continue;
      const direction=Math.sign(b[axis]-p[axis]);
      const nx=along ? direction:0,nz=along ? 0:direction;
      const align=fx*nx+fz*nz;
      if(align<.28)continue;
      const margin=edgeLen-.29;
      const across=clamp(p[tangent]-b[tangent],-margin,margin);
      const offset=b[tangent]+across-p[tangent];
      if(Math.abs(offset)>.93||Math.hypot(distance,offset)>2.85)continue;
      const edgeX=b.x-nx*extent+(along?0:across);
      const edgeZ=b.z-nz*extent+(along?across:0);
      const canopy=hasCanopy(b,edgeX,edgeZ,nx,nz);
      const extra=canopy ? .548:0;
      const lipX=edgeX-nx*extra,lipZ=edgeZ-nz*extra;
      const lipY=canopy ? 2.59:b.roof(lipX,lipZ);
      if(lipY<p.y+.55)continue;
      const score=distance+Math.abs(offset)*1.6-align;
      if(best&&best.score<=score)continue;
      const depth=wall ? Math.min(.43,extent):.74+extra;
      const x=lipX+nx*depth,z=lipZ+nz*depth;
      const approach={x:lipX-nx*.45,z:lipZ-nz*.45,y:p.y};
      // A stall beneath the eave can serve as a step. Never pass through
      // adjacent facades or climb through a tree in a narrow alley.
      let support=0,blocked=false;
      for(const r of world.blocks) {
        if(r===b||!inside(r,approach.x,approach.z,.21))continue;
        if(r.kind==='stall'||r.kind==='pile')support=Math.max(support,r.height-p.y);
        else if(obstacle(r,approach.x,approach.z,p.y,.21)){blocked=true;break;}
      }
      if(blocked)continue;
      const hands=[-1,1].map(s=>{
        const x=lipX+.035*nx+s*.232*nz,z=lipZ+.035*nz-s*.232*nx;
        return {x,y:(canopy ? lipY:b.roof(x,z))+.028,z};
      });
      best={x,y:b.roof(x,z)+.03,z,score,nx,nz,wall,lipX,lipZ,lipY,depth,
        hands,support,canopy,overhang:extent-half,approach};
    }
  }
  return best;
}

const ramp=(t,a,b)=>smooth(clamp((t-a)/(b-a),0,1));
// p is the actor's ground origin. Hands stay at the same pair of world
// points from the catch through the pause, knee lift and first press.
function mantle(grip,p,dt){
  const {start,end,duration}=grip;
  const {nx,nz,lipX,lipY,lipZ,depth,wall,support,canopy}=end;
  const before=grip.t;
  grip.elapsed=Math.min(duration,grip.elapsed+dt);
  const u=grip.elapsed/duration;
  const t=grip.t=canopy && u<1 ? Math.min(u*1.24,.823+(u-.664)*.527):u;
  const stage=t<.135?'approach':t<.345?'leap':t<.465?'hang':t<.68?'pull':t<.88?'over':'settle';
  const crossed=k=>before<k && t>=k;
  const event=crossed(.135)?'takeoff':crossed(.345)?'grip':crossed(.465)?'push':crossed(1)?'land':null;
  const hang=lipY-1.79;
  const leap=clamp((t-.135)/.21,0,1);
  const load=support>.3 ? ramp(t,.172,.307):ramp(t,0,.216),pull=ramp(t,.465,.71),press=ramp(t,.627,.844);
  // The narrow wall needs a short hop. High gables need a second step
  // before the body swings out under the eave.
  const boost=Math.max(support,hang-start.y-1.82,0);
  let height=blend(start.y,hang,1-(1-leap)**2);
  if(boost>.3) {
    const first=clamp((t-.105)/.122,0,1),second=clamp((t-.227)/.118,0,1);
    height=blend(start.y,start.y+boost,1-(1-first)**2)+
      (hang-start.y-boost)*(1-(1-second)**2);
  }
  const catchArc=ramp(t,.239,.338)*(1-ramp(t,.338,.426));
  const rise=height+.095*catchArc+.83*pull+1.024*press;
  const gap=.45-.15*ramp(t,.16,.35)+.048*ramp(t,.35,.48)+.075*pull;
  // On a shop with an awning, stand on the timber rail first and take a
  // second high step, clearing the upper tiles before moving inward.
  const rail=canopy ? ramp(t,.81,.989):0;
  const over=ramp(t,.731,.96);
  const forward=canopy ? blend(blend(-gap,.118,ramp(t,.719,.875)),depth,ramp(t,.892,1)):
    blend(-gap,depth,over);
  p.x=blend(start.x,lipX+nx*forward,load);
  p.z=blend(start.z,lipZ+nz*forward,load);
  p.y=blend(rise,end.y,canopy ? ramp(t,.819,.949):ramp(t,.835,1));
  return {move:'climb',speed:0,angle:Math.atan2(nx,nz),progress:t,stage,event,
    ledge:end,gap:-forward,wall,boost,rail};
}

export function traveller(world,p){
  let vy=0,grip=null,grounded=true,jump=null,settle=null;
  const gravity=16;
  function prepare(speed,drop){
    const run=ramp(speed,1.15,4.8);
    const launch=blend(4.42,4.89,run);
    const load=drop ? 0:blend(.209,.12,run);
    return {run,load,time:0,launch:drop ? 0:launch,drop,duration:2*launch/gravity};
  }
  return {
    get climbing(){return !!grip;},get grounded(){return grounded;},
    reset(){vy=0;grip=jump=settle=null;grounded=true;},
    jump(fx,fz,speed=0){
      if(!grounded)return;
      const end=climbTarget(world,p,fx,fz);
      if(end){
        const gap=Math.hypot(p.x-end.approach.x,p.z-end.approach.z);
        const duration=(end.wall ? 1.24:end.canopy ? 2.17:1.64)+.15*Math.max(0,gap-.75)+
          .17*Math.max(0,end.lipY-p.y-3.62)+(end.support>.3 ? .16:0);
        grip={end,start:{x:p.x,y:p.y,z:p.z},duration,t:0,elapsed:0};
      }else jump=prepare(speed,false);
      grounded=false;settle=null;
    },
    advance(dt,dx,dz) {
      if(grip){
        const step=mantle(grip,p,dt);
        if(grip.t===1){grip=null;grounded=true;}
        return step;
      }
      const speed=slide(world,p,dx,dz)/Math.max(dt,1e-6);
      const level=roofBelow(world,p.x,p.z,p.y+.37)+.03;
      if((grounded||jump?.time<jump?.load) && p.y-level>.44) {
        grounded=false;jump=prepare(speed,true);
      }
      let event=null;
      if(jump){
        const {run,drop,load,launch,duration}=jump;
        const before=jump.time;
        jump.time+=dt;
        const air=jump.time-load;
        if(air<0){
          p.y=level;
          return {move:'jump',stage:'load',run,speed,progress:.2*jump.time/load};
        }
        if(before<load){vy=launch;event='takeoff';}
        const step=Math.min(air,dt);
        p.y+=vy*step-gravity*step*step*.5;
        vy-=gravity*step;
        if(vy>0 || p.y>level){
          // Cap the descent pose on a long fall rather than playing a
          // landing before the shoes have reached the lower surface.
          const progress=drop ? .55+.23*ramp(air,0,.44):Math.min(.78,.2+.58*air/duration);
          return {move:'jump',stage:drop?'drop':'air',progress,event,run,speed,vy,air,clearance:p.y-level};
        }
        settle={time:0,run,drop,impact:Math.min(1.45,Math.abs(vy)/Math.max(4.42,launch))};
        vy=0;grounded=true;jump=null;event='land';
      }
      p.y=level;
      const result={move:speed>.1?'walk':'idle',speed};
      if(settle){
        const amount=settle.time/blend(.32,.19,settle.run);
        if(amount<1){
          Object.assign(result,{event,stage:'settle',landing:amount,run:settle.run,impact:settle.impact});
          settle.time+=dt;
        }else settle=null;
      }
      return result;
    },
  };
}
