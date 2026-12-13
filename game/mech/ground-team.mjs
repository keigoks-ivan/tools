import * as THREE from 'three';
import { Soldier } from './zero/human.js';
import { dressEvacuee } from './zero/evacuee.mjs';
import { makeEnemyRifle } from './zero/guns.js';
import { Mech } from './mechs.js';
import { LANDING } from './landing-layout.mjs?v=4';
import { crewPath, distance } from './ground-routes.mjs';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;

// Two survivors in borrowed rescue suits or two advance-party members. Their
// corridor bends around the shelter, rubble and gate furniture, independently
// of the player's path. No civilian pathfinding runs in the mech battle.
export class GroundTeam {
  constructor(G,route) {
    this.G=G;this.route=route;
    this.people=[-1,1].map(s=>{
      const person=new Soldier(G.kit,'pilot',{world:G.solid,scale:route.landing?1:s<0?.90:.98,
        weapon:route.landing?makeEnemyRifle('carbine'):null});
      G.scene.add(person.root);
      if(person.weapon)G.scene.add(person.weapon);
      else dressEvacuee(person,s<0?1:0);
      person.yaw=person.aimYaw=person.bodyYaw=route.landing?Math.PI/2:-Math.PI/2;
      const x=route.landing?LANDING.departure-25:-293,z=route.landing?s*2:-3+s*.6;
      person.pos.set(x,G.solid.ground(x,z),z);
      const path=crewPath(route.landing,s);
      return {person,s,path,at:0,cool:.6,delay:0,pace:0};
    });
  }
  get arrived(){return this.people.every(a=>a.at>=a.path.length)&&!!this.route.fork;}
  get engineers(){return this.people.every(a=>a.person.pos.x>=37);}
  update(dt,aboard,open) {
    const {G,route}=this;
    for(const member of this.people){
      const {person:p,s,path}=member;
      if(member.crossing){
        if(p.traverse){p.stepTraverse(dt);continue;}
        if(p.pos.x>route.map.hurdle[0])member.at+=route.map.bypass.length-1;
        member.crossing=false;
      }
      // Spread into the chosen approach as soon as the player veers towards
      // it. The apron is clear across both lanes if the player doubles back.
      if(route.landing&&route.selecting&&!member.scout&&Math.abs(G.player.pos.z)>13){
        member.scout=route.map.forks[G.player.pos.z<0?0:1];
        path.push(crewPath(true,s,member.scout)[0]);
      }
      if(route.fork&&!member.sent){
        const branch=crewPath(route.landing,s,route.fork);
        if(member.scout===route.fork)branch.shift();
        path.push(...branch);member.sent=true;
      }
      if(aboard){
        p.pos.set(G.world.landingSite.ship.position.x-25,G.solid.ground(p.pos.x,p.pos.z),s*2);
        p.vel.set(0,0,0);p.update(dt);continue;
      }
      if(!route.landing&&!route.step){p.update(dt);continue;}
      member.delay+=dt;
      // 平民通過中途路標時不插入一幀靜止，減少換腳及跨步相位重置。
      if(!route.landing&&path[member.at]&&distance(p.pos,path[member.at])<.32)member.at++;
      const pt=path[member.at];
      const shelter=!route.landing&&!route.signal&&pt?.[0]>-249;
      const gate=route.landing&&!open&&pt?.[0]>40;
      p.crouchT=shelter||gate?1:0;
      const move=pt&&!shelter&&!gate&&member.delay>(route.landing?0:1.1)&&
        (route.landing&&route.step>=4||p.pos.x<G.player.pos.x+(route.landing?4:-1.7)||route.fork&&G.player.pos.x>route.fork.exit[0]-6||!route.landing&&member.at<2);
      p.vel.set(0,0,0);
      if(move){
        const d=distance(p.pos,pt);
        if(d<.32){
          member.at++;
          // The breaker is optional. Keep the inspected walk-around path if
          // the soldier is turned sideways or the landing has become blocked.
          if(route.landing&&pt===route.map.bypass[0]){
            const [x,z]=route.map.bypass.at(-1);
            if(p.tryTraverse(p.vel.set(1,0,0),{x,z})){
              member.crossing=true;p.stepTraverse(dt);continue;
            }
            p.vel.set(0,0,0);
          }
        }
        else {
          const pace=route.landing?(route.fork?6.35:5.3):4.1;
          const catchUp=clamp((p.pos.distanceTo(G.player.pos)-5)/12,0,1);
          let speed=pace+(7-pace)*catchUp;
          if(!route.landing){
            const next=path[member.at+1];
            const stop=!next||(!route.signal&&next[0]>-249);
            const corner=next&&((next[0]-pt[0])*(pt[0]-p.pos.x)+(next[1]-pt[1])*(pt[1]-p.pos.z))<.78*d*Math.hypot(next[0]-pt[0],next[1]-pt[1]);
            const ceiling=stop||corner?Math.sqrt((stop?0:3.6)+14*Math.max(.04,d-.32)):5;
            const goal=Math.min(ceiling,pace+.9*catchUp);
            member.pace+=clamp(goal-member.pace,-10*dt,7*dt);
            speed=member.pace;
          }
          p.vel.set(pt[0]-p.pos.x,0,pt[1]-p.pos.z).setLength(Math.min(d/dt,speed));
          p.pos.addScaledVector(p.vel,dt);
          p.pos.y=G.solid.ground(p.pos.x,p.pos.z);
          p.yaw=Math.atan2(p.vel.x,p.vel.z);
        }
      }
      if(!move)member.pace=0;
      p.aimYaw=p.yaw;p.mode=move?'run':'patrol';
      if(p.weapon){
        member.cool-=dt;
        if(member.cool<0){
          member.cool=.42;
          const eye=p.headPos();
          const e=G.enemies.find(e=>!e.dead&&e.state==='combat'&&e.pos.distanceTo(p.pos)<37&&G.solid.sees(eye,e.s.chestPos()));
          if(e){
            p.mode='aim';p.aimYaw=Math.atan2(e.pos.x-p.pos.x,e.pos.z-p.pos.z);
            member.target=e;
          }else member.target=null;
        }
        const e=member.target;
        if(e&&!e.dead){
          p.mode='aim';p.aimYaw=Math.atan2(e.pos.x-p.pos.x,e.pos.z-p.pos.z);
          if(member.cool<.13&&p.aimW>.7){
            const start=p.muzzle(),end=e.s.chestPos();
            if(G.solid.sees(start,end)){
              G.fx.beam(start,end,'smg');G.audio.enemyShot(start);
              e.damage(32,end.sub(start).normalize(),'body',p.pos);p.recoil=.6;
            }
            member.cool=1.3;
          }
        }
      }
      p.update(dt,p.pos.distanceToSquared(G.player.pos)>45*45);
    }
  }
  dispose(){
    for(const {person:p} of this.people){
      p.mixer.stopAllAction();p.mixer.uncacheRoot(p.model);
      for(const skeleton of new Set(p.meshes.map(m=>m.skeleton)))skeleton.dispose();
      p.root.removeFromParent();p.weapon?.removeFromParent();
    }
  }
}

// Keep one local opponent while infantry is active. It reacts to the squad,
// checks geometry before impacts, and shares the ordinary mech effect pools.
export function groundSpectacle({hero,world,scene,audio,fx},route,G) {
  const beach=route.landing,site=world.landingSite,groundAt=(x,z)=>world.height(x,z);

  const mech=(m,heading)=>{
    if(m!==hero)scene.add(m.root);
    m.legYaw=heading;
    const pose={vel:V(),groundAt,grounded:true,flight:0,boost:0,thrust:0,pitch:0,lean:0,torsoYaw:heading,aim:V()};
    return {m,pose,pos:m.root.position};
  };
  const zero=mech(hero,Math.PI/2);
  const wings=beach?['斑鳩','白隼'].map(name=>{
    const a=mech(new Mech('grunt','ally'),Math.PI/2);
    a.m.motion.setPilot(name);a.m.root.visible=false;return a;
  }):[zero];
  const foe=mech(new Mech(beach?'heavy':'grunt',beach?'heavy':'grunt'),-Math.PI/2);
  foe.pos.set(beach?-163:-117,0,beach?-12:-8);
  hero.root.visible=!beach;
  const target=V(),aim=V(),from=V(),direction=V(),blast=V();
  let age=0,nextBlast=.53,nextShot=1.3,turn=0,fly=0,airborne=false,responded=false,withdraw=0,hits=0,approach=0;
  if(beach){site.fleetReleased=false;site.fleetRun=0;site.setPose(0,0);}
  function animate(a,dt,x,y,z,focus,air,roll=0){
    const {m,pose,pos}=a;
    pose.vel.set(x-pos.x,y-pos.y,z-pos.z);
    if(pose.vel.lengthSq()>100||!dt){
      m.motion.carry(pose.vel.x,pose.vel.y,pose.vel.z);pose.vel.set(0,0,0);
    }else pose.vel.divideScalar(dt);
    pos.set(x,y,z);
    pose.torsoYaw=Math.atan2(focus.x-x,focus.z-z);
    pose.aim.copy(focus);pose.lookAt=pose.aim;
    pose.grounded=!air;pose.flight=air?1:0;pose.boost=pose.thrust=air?1:0;pose.lean=roll;
    m.animate(dt,pose);
    if(!air&&m.footfall)audio.enemyStep(pos,.54);
  }
  function fire(a,to,enemy){
    const muzzle=a.m.muzzle.getWorldPosition(from);
    direction.subVectors(to,muzzle);
    const dist=direction.length();
    if(dist<.1)return false;
    direction.divideScalar(dist);
    const obstruction=G.solid.ray(muzzle,direction,dist);
    blast.copy(to);
    if(obstruction)blast.copy(muzzle).addScaledVector(direction,obstruction.t);
    fx.beam(muzzle,blast,enemy?'enemy':'ally');
    fx.explosion(blast,.37);audio.explosion(blast,.42);a.m.recoil=.7;
    return !obstruction;
  }
  function disable(){
    foe.m.root.visible=false;
    fx.explosion(target,.98);fx.smokeColumn(foe.pos,3.5);audio.explosion(target,.86);
    if(beach)site.fleetReleased=true;
  }
  function duel(dt){
    if(!foe.m.root.visible)return;
    if(!beach&&route.signal==='marked'&&!responded&&age>=nextShot){
      // The rescue team sends a solution through the open street. Wait until
      // Cangyan has a clear line too, rather than firing through an awning.
      nextShot=age+.35;
      if(fire(zero,target,false)){responded=true;disable();}
      return;
    }
    if(withdraw||age<nextShot)return;
    const active=wings.filter(a=>a.m.root.visible);
    if(!active.length)return;
    nextShot=age+(beach?1.15:1.72);
    const escort=active[Math.floor(turn++/2)%active.length];
    if(turn%2){
      aim.copy(escort.pos);aim.y+=10;
      fire(foe,aim,true);
    }else if(fire(escort,target,false)&&beach&&route.step&&++hits>=3)disable();
  }
  return {
    target,
    tracking(p,d,held){
      if(!held||!foe.m.root.visible)return false;
      direction.subVectors(target,p);
      const dist=direction.length();
      if(dist<1||direction.dot(d)/dist<.996)return false;
      return G.solid.sees(p,target);
    },
    update(dt,pilot){
      age+=dt;
      let aboard=false;
      const retreat=!beach&&route.signal==='decoy';
      if(retreat)withdraw+=dt;
      if(foe.m.root.visible){
        const x=beach?-161-18*Math.sin(age*.37):-128-25*THREE.MathUtils.smoothstep(pilot.pos.x,-290,-240)+withdraw*13;
        const z=beach?-11+7*Math.sin(age*.49):-8+4*Math.cos(age*.53)-withdraw*6;
        aim.copy(wings[0].m.root.visible?wings[0].pos:G.player.pos);aim.y+=9;
        animate(foe,dt,x,groundAt(x,z)+withdraw*23,z,aim,retreat);
        target.copy(foe.pos);target.y+=beach?12:10;
        if(retreat){
          if(withdraw<=dt)audio.quickBoost();
          fx.trail(foe.pos);
          if(withdraw>4)foe.m.root.visible=false;
        }
      }
      if(beach){
        const x=site.ship.position.x,progress=THREE.MathUtils.smoothstep(age,0,LANDING.travel);
        const open=THREE.MathUtils.smoothstep(age,LANDING.travel,LANDING.travel+1.65);
        site.setPose(progress,open,dt);
        pilot.pos.x+=site.ship.position.x-x;
        aboard=open<1;
        if(!airborne&&pilot.pos.x> -341){airborne=true;audio.quickBoost();}
        if(airborne)fly+=dt;
        for(let i=0;i<wings.length;i++){
          const a=wings[i],t=fly-i*.46,s=i?1:-1;
          a.m.root.visible=airborne&&t>0;
          if(!a.m.root.visible)continue;
          const run=Math.min(t,2.8);
          const offset=Math.max(0,t-2.8);
          const follow=clamp(pilot.pos.x+58,-208,80);
          const px=offset?a.pos.x+clamp(follow-a.pos.x,-18*dt,28*dt):-393+66*run;
          const pz=s*(7+run*6+12*Math.sin(offset*.45));
          const y=9+run*3+5*Math.sin(run*1.5)+THREE.MathUtils.smoothstep(offset,0,2.6)*(22+7*Math.sin(offset*.56+i));
          if(!foe.m.root.visible)target.set(174,14,s*45);
          animate(a,dt,px,y,pz,target,true,.14*s*Math.cos(offset*.45));
          if(t<4.5)fx.trail(a.pos);
        }
        if(route.final||route.done){
          if(!approach)audio.quickBoost();
          approach+=dt;hero.root.visible=true;
          const t=THREE.MathUtils.smoothstep(approach,0,4.2);
          const z=route.fork.exit[1]*.52;
          aim.set(175,17,z);
          animate(zero,dt,-83+130*t,groundAt(47,z)+34*(1-t*t),z,aim,t<1);
          if(t<1)fx.trail(zero.pos);
        }
      }else{
        const x=-307+13*Math.sin(age*.34),z=8+1.4*Math.sin(age*.6);
        animate(zero,dt,x,groundAt(x,z),z,target,false);
      }
      duel(dt);
      if(beach&&age>nextBlast){
        nextBlast=age+(aboard?.92:1.7);
        const water=age<9,side=Math.sin(age*3)>0?1:-1;
        const x=water?site.ship.position.x+12:clamp(pilot.pos.x+17,-300,75);
        const z=water?side*26:pilot.pos.z+side*14;
        const hit=V(x,water?.07:groundAt(x,z)+.15,z);
        fx.shellTracer(V(50,31,-65*side),hit,440);
        if(water)fx.waterImpact(hit);else fx.explosion(hit,.48);
        audio.explosion(hit,.48);
      }
      return aboard;
    },
    dispose(){
      for(const {m} of [foe,...wings])if(m!==hero)m.root.removeFromParent();
      hero.root.visible=true;
    },
  };
}
