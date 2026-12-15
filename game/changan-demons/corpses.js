import { X, Z } from './director.js';

const G=22;
// Bodies leave the simulation the moment they fall, then fly on their own.
// Those with a skeleton keep it. The far ranks tumble as plain instances.
export function corpses(small){
  const flying=new Map(),loose=[];
  let dust=0;
  function add(e,actor,ground){
    const heavy=e.vy>3.4;
    const b={x:X(e.x),z:Z(e.y),y:Math.max(ground,e.ground||0)+e.lift,vx:e.vx,vz:e.vz,vy:e.vy,
      floor:Math.max(ground,e.ground||0),yaw:Math.PI/2-e.facing,spin:(Math.random()-.5)*(heavy?7:2),
      tilt:0,age:0,heavy,landed:false,bounced:false,role:e.role};
    if(actor){
      // The curled launch pose only holds while the body rises and falls.
      if(heavy&&e.role!=='boss')actor.onHit('special',true);
      else{b.down=true;actor.onKill()}
      flying.set(actor,b);
    }else if(e.role==='grunt'||e.role==='runner'){
      loose.push(b);
      if(loose.length>(small?20:60))loose.shift();
    }
  }
  function move(b,dt,ground,land){
    b.age+=dt;
    if(b.landed&&Math.abs(b.vx)+Math.abs(b.vz)<.05)return;
    b.x+=b.vx*dt;b.z+=b.vz*dt;
    const floor=ground(b.x,b.z);
    // A wall or a drop stops the slide instead of lifting the body onto a roof.
    if(!Number.isFinite(floor)||floor>b.y+.7){b.x-=b.vx*dt;b.z-=b.vz*dt;b.vx*=-.2;b.vz*=-.2}
    else b.floor=floor;
    if(b.landed){
      const drag=Math.exp(-dt*7);
      b.vx*=drag;b.vz*=drag;b.y=b.floor;
      return;
    }
    b.vy-=G*dt;b.y+=b.vy*dt;b.yaw+=b.spin*dt;
    b.tilt=Math.max(-1.53,b.tilt-dt*(b.heavy?5.8:4.2));
    if(b.y>b.floor)return;
    b.y=b.floor;
    if(dust<3&&b.heavy){dust++;land({x:b.x,y:b.y,z:b.z})}
    if(b.heavy&&!b.bounced&&b.vy<-5.5){b.bounced=true;b.vy*=-.24;b.vx*=.6;b.vz*=.6;b.spin*=.3;return}
    b.landed=true;b.tilt=-1.53;
  }
  function update(dt,ground,land){
    dust=0;
    for(const b of flying.values())move(b,dt,ground,land);
    for(let i=loose.length-1;i>=0;i--){
      const b=loose[i];
      move(b,dt,ground,land);
      if(b.landed)b.y=b.floor+.13-Math.max(0,b.age-2.1)*.6;
      if(b.age>2.9)loose.splice(i,1);
    }
  }
  function pose(actor,dt){
    const b=flying.get(actor);
    if(!b)return false;
    const m=actor.root;
    m.position.set(b.x,b.y,b.z);
    if(!b.down){
      if(b.landed||b.bounced){b.down=true;actor.update('hit',0,0,null,null);actor.onKill()}
      else actor.update('hit',b.age,dt,null,{y:b.y-b.floor,vy:b.vy});
    }else actor.update('dead',0,dt);
    m.rotation.y=b.yaw;
    m.position.set(b.x,b.y-Math.max(0,actor.dying-.5)*.6,b.z);
    return true;
  }
  return {add,update,pose,loose,drop:actor=>flying.delete(actor),clear(){flying.clear();loose.length=0}};
}
