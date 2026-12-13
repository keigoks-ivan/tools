import * as THREE from 'three';
import { Soldier } from './zero/human.js';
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
      else {
        person.eye.visible=false;
        // Two unarmed evacuees wearing differently coloured rescue suits.
        const base=G.kit.material('pilot').body;
        person.rescue=base.clone();person.rescue.onBeforeCompile=base.onBeforeCompile;
        person.rescue.color.setHex(s<0?0xffb061:0x8cdcc7);
        for(const mesh of person.meshes)if(mesh.material===base)mesh.material=person.rescue;
      }
      person.yaw=person.aimYaw=person.bodyYaw=route.landing?Math.PI/2:-Math.PI/2;
      const x=route.landing?LANDING.departure-25:-293,z=route.landing?s*2:-3+s*.6;
      person.pos.set(x,G.solid.ground(x,z),z);
      const path=crewPath(route.landing,s);
      return {person,s,path,at:0,cool:.6,delay:0};
    });
  }
  get arrived(){return this.people.every(a=>a.at>=a.path.length)&&!!this.route.fork;}
  update(dt,aboard) {
    const {G,route}=this;
    for(const member of this.people){
      const {person:p,s,path}=member;
      if(route.fork&&!member.sent){
        path.push(...crewPath(route.landing,s,route.fork));member.sent=true;
      }
      if(aboard){
        p.pos.set(G.world.landingSite.ship.position.x-25,G.solid.ground(p.pos.x,p.pos.z),s*2);
        p.vel.set(0,0,0);p.update(dt);continue;
      }
      if(!route.landing&&!route.step){p.update(dt);continue;}
      member.delay+=dt;
      const pt=path[member.at];
      const move=pt&&member.delay>(route.landing?0:1.1)&&
        (p.pos.x<G.player.pos.x+(route.landing?4:-1.7)||route.fork&&G.player.pos.x>route.fork.exit[0]-6||!route.landing&&member.at<2);
      p.vel.set(0,0,0);
      if(move){
        const d=distance(p.pos,pt);
        if(d<.32)member.at++;
        else {
          const pace=route.landing?5.3:4.1;
          const catchUp=clamp((G.player.pos.x-p.pos.x-5)/12,0,1);
          p.vel.set(pt[0]-p.pos.x,0,pt[1]-p.pos.z).setLength(Math.min(d/dt,pace+(7-pace)*catchUp));
          p.pos.addScaledVector(p.vel,dt);
          p.pos.y=G.solid.ground(p.pos.x,p.pos.z);
          p.yaw=Math.atan2(p.vel.x,p.vel.z);
        }
      }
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
      p.root.removeFromParent();p.weapon?.removeFromParent();p.rescue?.dispose();
    }
  }
}

export function groundSpectacle({hero,world,scene,audio,fx},route) {
  const beach=route.landing,site=world.landingSite;
  const start=hero.root.position.clone(),originalYaw=hero.legYaw;
  const pair=beach?[new Mech('grunt','ally'),new Mech('grunt','ally')]:[hero,new Mech('grunt','grunt')];
  const groundAt=(x,z)=>world.height(x,z);
  hero.root.visible=!beach;
  const actors=pair.map((m,i)=>{
    if(m!==hero)scene.add(m.root);
    if(beach)m.motion.setPilot(i?'白隼':'斑鳩');
    m.legYaw=i&&!beach?-Math.PI/2:Math.PI/2;
    return {m,pose:{vel:V(),groundAt,grounded:!beach,flight:beach?1:0,boost:beach?1:0,thrust:beach?1:0,
      pitch:0,lean:0,torsoYaw:m.legYaw,aim:V()}};
  });
  let age=0,nextBlast=1.1,turn=0,fly=0,airborne=false;
  if(beach){site.fleetReleased=false;site.fleetRun=0;site.setPose(0,0);}
  return {
    update(dt,pilot){
      age+=dt;
      let aboard=false;
      if(beach){
        const x=site.ship.position.x,progress=THREE.MathUtils.smoothstep(age,0,LANDING.travel);
        const open=THREE.MathUtils.smoothstep(age,LANDING.travel,LANDING.travel+1.65);
        site.setPose(progress,open,dt);
        pilot.pos.x+=site.ship.position.x-x;
        aboard=open<1;
        if(!airborne&&pilot.pos.x> -341){airborne=true;audio.quickBoost();}
        if(airborne)fly+=dt;
        for(let i=0;i<actors.length;i++){
          const {m,pose}=actors[i],t=fly-i*.46;
          m.root.visible=airborne&&t>0&&t<8;
          if(!m.root.visible)continue;
          const s=i?1:-1;
          m.root.position.set(-393+66*t,9+3*t+5*Math.sin(t*1.5),s*(7+6*t));
          pose.vel.set(66,3+7.5*Math.cos(t*1.5),s*6);
          pose.aim.set(-31,13,s*44);pose.lean=.16*s;
          m.animate(dt,pose);
          if(t<4.5)fx.trail(m.root.position);
        }
      }else {
        const x1=-307+13*Math.sin(age*.34),x2=-119-7*Math.sin(age*.41);
        for(let i=0;i<actors.length;i++){
          const {m,pose}=actors[i],s=i?-1:1;
          const x=i?x2:x1,z=s*(8+1.4*Math.sin(age*.6));
          m.root.position.set(x,groundAt(x,z),z);
          pose.vel.set(i?-2.87*Math.cos(age*.41):4.42*Math.cos(age*.34),0,s*.84*Math.cos(age*.6));
          pose.aim.set(i?x1:x2,groundAt(i?x1:x2,-z)+9,-z);
          pose.lookAt=pose.aim;
          m.animate(dt,pose);
          if(m.footfall)audio.enemyStep(m.root.position,.6);
        }
      }
      if(age>nextBlast){
        nextBlast=age+(beach?1.55:2.3);turn++;
        if(beach){
          const water=age<9,side=turn%2?1:-1;
          const x=water?site.ship.position.x+12:clamp(pilot.pos.x+17,-300,-73);
          const z=water?side*26:pilot.pos.z+side*14;
          const hit=V(x,water?.07:groundAt(x,z)+.15,z);
          fx.shellTracer(V(50,31,-65*side),hit,440);
          if(water)fx.waterImpact(hit);else fx.explosion(hit,.48);
          audio.explosion(hit,.48);
        }else{
          const a=actors[turn%2],hit=a.pose.aim.clone();
          fx.beam(a.m.muzzle.getWorldPosition(V()),hit,turn%2?'enemy':'ally');
          fx.explosion(hit,.39);audio.explosion(hit,.41);a.m.recoil=.7;
        }
      }
      return aboard;
    },
    dispose(){
      for(const {m} of actors)if(m!==hero)m.root.removeFromParent();
      const delta=start.clone().sub(hero.root.position);
      hero.motion.carry(delta.x,delta.y,delta.z);
      hero.root.position.copy(start);hero.legYaw=originalYaw;hero.root.visible=true;
    },
  };
}
