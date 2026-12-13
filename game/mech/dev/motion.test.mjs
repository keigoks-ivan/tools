import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MechMotion } from '../anim.js';
import { LOAD, ARC, TRANSITION } from '../mech-clips.mjs?v=1';
import { Combat } from '../combat.js';

const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
function rig(kind='grunt') {
  const root = new THREE.Group(), bones = {};
  const bone = (name,parent,x,y,z=0) => { const b = bones[name] = new THREE.Group(); b.position.set(x,y,z); parent.add(b); return b; };
  const pelvis = bone('pelvis',root,0,9.75), torso = bone('torso',pelvis,0,.7);
  bone('head',torso,0,5.15,.55);
  for (const [n,s] of [['R',-1],['L',1]]) {
    const hip=bone('hip'+n,pelvis,s*1.55,-.55), knee=bone('knee'+n,hip,0,-4.15,.15);
    bone('ankle'+n,knee,0,-3.75,-.1);
    const shoulder=bone('shoulder'+n,torso,s*3.4,3.95,.05); shoulder.rotation.order='YXZ';
    bone('elbow'+n,shoulder,0,-2.9);
  }
  torso.rotation.order='YXZ';
  const m={root,bones,L:{pelvis:9.75},schemeKey:kind,scale:kind==='heavy'?1.25:1,pose:{boost:0,air:0},land:0,landV:0,legYaw:0,recoil:0,swing:0,thrust:0,flames:[]};
  if(kind==='hero')m.stance={w:2,toe:.15,fwd:1,bend:.4,knee:.12,chest:0,armL:.18,armR:-.12};
  root.scale.setScalar(m.scale); m.motion=new MechMotion(m); return m;
}
function tick(m,st,dt=1/60) { m.root.position.addScaledVector(st.vel,dt); m.motion.update(dt,st); m.root.updateMatrixWorld(true); }
const state = (vel=V()) => ({vel,grounded:true,boost:0,torsoYaw:0,aim:null});

test('each chassis samples its own baked load and the half-cycle joins its mirror',()=>{
  const clips=new Set();
  for(const [kind,name] of Object.entries({cangyan:'蒼焰',falcon:'白隼',ikaruga:'斑鳩',grunt:'',ace:'',brawler:'',heavy:''})){
    const m=rig(name?'hero':kind),motion=m.motion;
    if(name)motion.setPilot(name);
    assert.equal(motion.loadClip,LOAD[kind]);
    clips.add(motion.loadClip.join(','));
    for(const seam of [.5,1]){
      motion.cyc=seam-1e-6;motion.sampleLoad(0,0,motion.gait.support,true);
      const before=motion.load.slice();
      motion.cyc=seam%1;motion.sampleLoad(0,0,motion.gait.support,true);
      assert(before.every((v,i)=>Math.abs(v-motion.load[i])<.0001),kind);
    }
  }
  assert.equal(clips.size,7);
  for(const [tracks,width] of [[LOAD,8],[ARC,4],[TRANSITION,5]])for(const track of Object.values(tracks)){
    assert.equal(track.length,25*width);
    assert(track.every(Number.isFinite));
  }
  for(const track of Object.values(ARC)){
    assert.equal(track[0],0);assert.equal(track.at(-4),1000);
    assert.equal(track[1],0);assert.equal(track.at(-3),0);
  }
});

test('steps follow actual travel at the boundary and resume after moving clear',()=>{
  for(const dt of [1/30,1/60]){
    const m=rig(),s=state(V(0,0,10));
    for(let i=0;i<1/dt;i++)tick(m,s,dt);
    const before=m.stepCount;
    for(let i=0;i<2/dt;i++)m.motion.update(dt,s);
    assert(m.motion.st.R&&m.motion.st.L);
    assert.equal(m.motion.moving,false);
    assert(m.stepCount<=before+3);
    assert.equal(s.vel.z,10);
    const stopped=m.stepCount;
    for(let i=0;i<1/dt;i++)tick(m,s,dt);
    assert(m.motion.moving&&m.stepCount>stopped);
  }
});

test('enemy firing poses keep the free wrist below the chest and the weapon elbow low',()=>{
  for(const kind of ['grunt','ace','heavy','brawler']){
    const m=rig(kind),st=state(V(6,0,8));st.brace=1;st.aim=V();
    for(let i=0;i<120;i++){
      st.aim.copy(m.root.position).add(V(0,13,120));if(i%12===0)m.recoil=.7;
      tick(m,st);
      if(i<30)continue;
      const b=m.bones, wrist=b.elbowL.localToWorld(V(0,-3,0));
      assert(wrist.y<b.torso.getWorldPosition(V()).y);
      assert(b.shoulderR.rotation.x>-.73);
    }
  }
});

test('cover, stagger and the advance gesture produce distinct poses and release the free arm',()=>{
  const m=rig('ally'),s=state();s.aim=V(0,12,90);
  const run=n=>{for(let i=0;i<n;i++)tick(m,s);};
  run(90);const b=m.bones,ready=b.shoulderL.rotation.x,hip=b.pelvis.position.y;
  s.guard=true;run(45);
  assert(b.shoulderL.rotation.x<ready-.5 && b.pelvis.position.y<hip-.55);
  s.guard=false;s.stagger=2;run(45);
  assert(b.shoulderL.rotation.z>.25 && b.pelvis.position.y<hip-.8);
  s.stagger=0;run(100);m.motion.signalAdvance();run(20);
  const raised=b.shoulderL.rotation.z;assert(raised>.4);
  run(30);assert(b.shoulderL.rotation.z<raised && b.shoulderL.rotation.x<-1.25);
  run(90);assert(Math.abs(b.shoulderL.rotation.x-ready)<.015);
});

test('hits roll with projectile travel in mech space and recoil returns the shoulder to its socket',()=>{
  for(const yaw of [0,Math.PI]){
    const m=rig('ace'),s=state();m.legYaw=s.torsoYaw=yaw;s.aim=V(0,12,80*Math.cos(yaw));
    for(let i=0;i<80;i++)tick(m,s);
    m.motion.impact(.95,V(1,0,0));m.recoil=1;
    for(let i=0;i<5;i++)tick(m,s);
    assert(m.bones.torso.rotation.z*Math.cos(yaw)<-.1);
    assert(m.bones.shoulderR.position.z<m.motion.shoulderZ-.2);
    for(let i=0;i<90;i++)tick(m,s);
    assert(Math.abs(m.bones.shoulderR.position.z-m.motion.shoulderZ)<.001);
    assert(Math.abs(m.bones.torso.rotation.z)<.005);
  }
});

test('walking and airborne mechs keep distinct foot lanes at both frame rates',()=>{
  for(const dt of [1/30,1/60])for(const kind of ['ally','ace','heavy']){
    const m=rig(kind),s=state(),left=V(),right=V();
    const span=()=>m.bones.ankleL.getWorldPosition(left).sub(m.bones.ankleR.getWorldPosition(right)).x/m.scale;
    tick(m,s,dt);assert(span()>4.65);
    s.vel.z=12;let low=Infinity,high=-Infinity;
    for(let i=0;i<3/dt;i++){
      tick(m,s,dt);if(i<1/dt)continue;
      low=Math.min(low,span());high=Math.max(high,span());
    }
    assert(low>4.05 && high-low>.24);
    s.grounded=false;for(let i=0;i<2/dt;i++)tick(m,s,dt);
    assert(span()>5 && m.bones.hipL.rotation.z>.15 && m.bones.hipR.rotation.z<-.15);
  }
});

test('descending mechs extend their legs near the surface, absorb contact and stand up again',()=>{
  const m=rig('grunt'),s=state();s.grounded=false;s.vel.y=-12;s.clearance=50;
  for(let i=0;i<60;i++)m.motion.update(1/60,s);
  const tucked=m.bones.kneeR.rotation.x;
  s.clearance=1;
  for(let i=0;i<30;i++)m.motion.update(1/60,s);
  assert(m.bones.kneeR.rotation.x<tucked-.45);
  s.grounded=true;s.vel.y=0;m.motion.update(1/60,s);
  const hip=m.bones.pelvis.position.y;assert(m.motion.touchdown>.5);
  for(let i=0;i<90;i++)m.motion.update(1/60,s);
  assert(m.motion.touchdown<.01 && m.bones.pelvis.position.y>hip+.25);
});

test('grounded mechs initiate a step from rest and finish sharp turns at their own pace',()=>{
  for(const dt of [1/30,1/60]){
    const times=[];
    for(const kind of ['ace','ally','heavy']){
      const m=rig(kind),st=state();tick(m,st,dt);
      st.torsoYaw=Math.PI/2;
      let turned=0;
      for(let i=1;i<=2/dt;i++){
        tick(m,st,dt);if(!turned && m.legYaw>=st.torsoYaw*.9)turned=i*dt;
      }
      assert(turned>0 && turned<.82);times.push(turned);
      const walk=rig(kind),start=state();tick(walk,start,dt);
      let first=0;
      for(let i=1;i<=.5/dt;i++){
        start.vel.z=Math.min(8,i*dt*20);tick(walk,start,dt);
        if(!walk.motion.st.R){first=i*dt;assert(walk.motion.st.L);break;}
      }
      assert(first>0 && first<.18);
    }
    assert(times[0]<times[1] && times[1]<times[2]);
  }
});

test('side boosts load opposite knees when changing direction and return to planted feet',()=>{
  for(const kind of ['ally','grunt','heavy']){
    const m=rig(kind),st=state();st.boost=1;
    for(const side of [1,-1,1]){
      st.vel.x=side*26;
      for(let i=0;i<30;i++)tick(m,st);
      const knees=m.bones.kneeL.rotation.x-m.bones.kneeR.rotation.x;
      assert(knees*side>.45);
      assert(m.bones.torso.rotation.z*side<-.1);
    }
    st.boost=0;st.vel.x=0;
    for(let i=0;i<180;i++)tick(m,st);
    assert(m.motion.st.L && m.motion.st.R && m.pose.boost<.001);
  }
});

test('level-ground thrust clears both soles through forward, reverse and lateral travel',()=>{
  for(const kind of ['ally','heavy'])for(const [x,z] of [[26,0],[-26,0],[0,26],[0,-26]]){
    const m=rig(kind),st=state(V(x,0,z));st.boost=1;
    for(let i=0;i<90;i++)tick(m,st);
    for(const n of ['R','L']){
      const ankle=m.bones['ankle'+n],motion=m.motion;
      const toe=ankle.localToWorld(V(0,-motion.ankleY,motion.toe));
      const heel=ankle.localToWorld(V(0,-motion.ankleY,-motion.heel));
      const clearance=Math.min(heel.y,toe.y)/m.scale;
      assert(clearance>=0 && clearance<1);
      assert(Math.abs(heel.y-toe.y)/m.scale<.55);
    }
  }
});

test('small aim changes keep both soles planted; a large turn repositions the feet and settles',()=>{
  for(const kind of ['ally','ace','heavy']) {
    const m=rig(kind), st=state(); tick(m,st);
    const start=m.motion.feet.R.anchor.clone();
    for(let i=0;i<120;i++){st.torsoYaw=.3*Math.sin(i/25);tick(m,st);}
    assert.equal(m.legYaw,0);assert.equal(m.stepCount,0);
    assert(m.motion.feet.R.anchor.distanceTo(start)<1e-6);
    assert(Math.abs(m.bones.torso.rotation.y)>.2);
    st.torsoYaw=2.1;
    for(let i=0;i<240;i++)tick(m,st);
    assert(Math.abs(m.legYaw-st.torsoYaw)<.04 && m.stepCount>0);
    assert(m.motion.feet.R.stance && m.motion.feet.L.stance);
    const steps=m.stepCount;for(let i=0;i<120;i++)tick(m,st);
    assert.equal(m.stepCount,steps);
  }
});

test('side steps leave space for both soles and keep the hips steady while tracking a flank',()=>{
  for(const dt of [1/30,1/60])for(const kind of ['ally','grunt','heavy']) {
    const m=rig(kind),st=state(),sep=V(),right=V();
    for(let i=0;i<240;i++){
      const angle=i<120?Math.PI/2:1.9+.025*Math.sin(i*.65);
      st.vel.set(10*Math.sin(angle),0,10*Math.cos(angle));
      const yaw=m.legYaw;tick(m,st,dt);
      if(i>30 && i<120){
        m.bones.ankleL.getWorldPosition(sep).sub(m.bones.ankleR.getWorldPosition(right));
        assert((sep.x*Math.cos(m.legYaw)-sep.z*Math.sin(m.legYaw))/m.scale>2.6);
      }
      if(i>150)assert(Math.abs(m.legYaw-yaw)/dt<.5);
    }
  }
});

test('an early swing redirects towards a new heading while the supporting foot stays put',()=>{
  const m=rig('ally'),st=state(V(0,0,8));let checked=false;
  for(let i=0;i<180&&!checked;i++) {
    const feet=m.motion.feet,wasPlanted=feet.L.stance;tick(m,st);
    if(i<80||!wasPlanted||feet.L.stance)continue;
    const old=feet.L.to.clone(),support=feet.R.anchor.clone();st.vel.set(8,0,0);
    for(let j=0;j<5;j++)tick(m,st);
    assert(!feet.L.stance && feet.L.to.x>old.x+.55 && feet.L.to.z<old.z-.55);
    assert(feet.R.stance && feet.R.anchor.distanceTo(support)<1e-6);checked=true;
  }
  assert(checked);
});

test('planted feet move with the deck without taking steps or sliding',()=>{
  const m=rig(), st=state();
  st.groundAt=()=>m.root.position.y;
  for(let i=0;i<20;i++)tick(m,st);
  const before=m.motion.feet.R.anchor.clone().sub(m.root.position);
  for(let i=0;i<90;i++){
    const dy=Math.cos(i*.2)*.018;
    m.root.position.x+=.23; m.root.position.y+=dy;
    m.motion.carry(.23,dy,0);
    tick(m,st);
    assert(m.motion.feet.R.anchor.clone().sub(m.root.position).distanceTo(before)<1e-5);
  }
  assert.equal(m.stepCount,0);
});

test('enemy support feet stay planted while the root advances; heavy cadence is slower',()=>{
  const counts=[];
  for(const kind of ['grunt','ace','heavy']) {
    const m=rig(kind), st=state(V(0,0,8)), motion=m.motion; let checked=0,heels=0,toes=0;
    for(let i=0;i<600;i++) {
      tick(m,st);
      for(const n of ['R','L']) {
        const f=m.motion.feet[n]; if(!f.stance||i<60) continue;
        const ankle=m.bones['ankle'+n],heel=ankle.localToWorld(V(0,-motion.ankleY,-motion.heel)),toe=ankle.localToWorld(V(0,-motion.ankleY,motion.toe));
        const atHeel=heel.y<toe.y,pivot=atHeel?-motion.heel:motion.toe;
        const expected=f.anchor.clone().add(V(Math.sin(f.yaw)*pivot,-motion.ankleY,Math.cos(f.yaw)*pivot).multiplyScalar(m.scale));
        const error=(atHeel?heel:toe).distanceTo(expected);
        assert(error<.06,`${kind} ${n} planted contact error ${error}`);checked++;
        if(toe.y-heel.y>.12)heels++;if(heel.y-toe.y>.12)toes++;
      }
    }
    assert(checked>400 && heels>20 && toes>20); counts.push(m.stepCount);
  }
  assert(counts[2]<counts[0] && counts[2]<counts[1],JSON.stringify(counts));
});

test('single support moves the pelvis toward the planted leg rather than the lifting leg',()=>{
  for(const kind of ['grunt','ace','heavy']) {
    const m=rig(kind),st=state(V(0,0,8)); let checked=0;
    for(let i=0;i<600;i++) {
      tick(m,st);const f=m.motion.feet;
      if(i<60||f.R.stance===f.L.stance)continue;
      const support=m.bones[f.R.stance?'hipR':'hipL'];
      assert(m.bones.pelvis.position.x*support.position.x>0);checked++;
    }
    assert(checked>100);
  }
});

test('feet adapt to slope and changed support with bounded height sampling',()=>{
  const m=rig('heavy'),st=state(V(0,0,5)); let calls=0,offset=0;
  st.groundAt=(x,z)=>{calls++; return z*.035+x*.06+offset;};
  for(let i=0;i<600;i++) {
    m.root.position.y=m.root.position.z*.035+offset; tick(m,st);
    for(const n of ['R','L']) {
      const f=m.motion.feet[n]; if(!f.stance||f.sampleT<.13) continue;
      const ground=f.anchor.z*.035+f.anchor.x*.06+offset;
      assert(Math.abs(f.anchor.y-ground-m.motion.ankleY*m.scale)<1e-6);
    }
  }
  assert(calls<160,`terrain queries ${calls}`);
  st.vel.set(0,0,0); for(let i=0;i<200;i++)tick(m,st);
  offset=-.7; m.root.position.y+=offset; for(let i=0;i<30;i++)tick(m,st);
  for(const n of ['R','L'])assert(Math.abs(m.motion.feet[n].anchor.y-(st.groundAt(m.motion.feet[n].anchor.x,m.motion.feet[n].anchor.z)+m.motion.ankleY*m.scale))<.02);
});
test('turn, reverse, stop, boost, flight, landing and teleport remain finite at 30/60 Hz',()=>{
  for(const kind of ['grunt','ace','heavy'])for(const dt of [1/30,1/60]) {
    const m=rig(kind),st=state();
    for(let i=0;i<800;i++) {
      const phase=Math.floor(i/100); st.vel.set(phase===2?8:0,phase===4?5:0,phase===0?12:phase===1?-7:0);
      st.torsoYaw=phase===3?i*dt:0; st.boost=phase===5?1:0; st.grounded=phase!==4;
      if(i===600) {m.motion.impact(1.3);m.landV=7;} if(i===700)m.root.position.set(500,0,-500);
      tick(m,st,dt);
      for(const b of Object.values(m.bones))assert([...b.position.toArray(),...b.quaternion.toArray()].every(Number.isFinite));
    }
  }
});
test('enemy recoil recovers between shots without accumulating shoulder offsets',()=>{
  const m=rig(),control=rig(),st=state(); st.aim=V(0,10,200); st.brace=1;
  for(let i=0;i<150;i++){tick(m,st);tick(control,st);}const base=m.bones.shoulderR.rotation.x;
  let peak=base;
  for(let i=0;i<300;i++){if(i%6===0)m.recoil=.5;tick(m,st);tick(control,st);peak=Math.max(peak,m.bones.shoulderR.rotation.x);}
  assert(peak>base+.015 && peak<base+.18);
  st.brace=0;for(let i=0;i<180;i++){tick(m,st);tick(control,st);}
  assert(Math.abs(m.bones.shoulderR.rotation.x-control.bones.shoulderR.rotation.x)<.015);assert(m.motion.brace<.01);
});

test('a firing turn through side and reverse travel keeps loaded soles planted at each pilot cadence',()=>{
  for(const dt of [1/30,1/60]){
    const steps=[];
    for(const name of ['白隼','蒼焰','斑鳩']){
      const m=rig('ally'),s=state(),motion=m.motion;
      motion.setPilot(name);s.aim=V();s.brace=.8;
      let contacts=0,peak=0;
      for(let i=0;i<7/dt;i++){
        const t=i*dt,dir=Math.min(Math.PI,Math.max(0,(t-2)*Math.PI/3)),speed=Math.min(16,(t+dt)*20);
        s.vel.set(speed*Math.sin(dir),0,speed*Math.cos(dir));
        s.torsoYaw=.6*Math.sin(t);
        s.aim.copy(m.root.position).add(V(120*Math.sin(s.torsoYaw),13,120*Math.cos(s.torsoYaw)));
        if(i%Math.round(.4/dt)===0)m.recoil=.9;
        tick(m,s,dt);
        if(t<1)continue;
        for(const side of ['L','R']){
          const foot=motion.feet[side];
          if(!foot.stance)continue;
          const ankle=m.bones['ankle'+side];
          const heel=ankle.localToWorld(V(0,-motion.ankleY,-motion.heel));
          const toe=ankle.localToWorld(V(0,-motion.ankleY,motion.toe));
          const useHeel=heel.y<toe.y,offset=useHeel?-motion.heel:motion.toe;
          const expected=foot.anchor.clone().add(V(Math.sin(foot.yaw)*offset,-motion.ankleY,Math.cos(foot.yaw)*offset));
          peak=Math.max(peak,(useHeel?heel:toe).distanceTo(expected));contacts++;
        }
      }
      assert(contacts>5/dt && peak<.05,`${name} at ${1/dt} Hz, ${peak} m slip`);
      steps.push(m.stepCount);
    }
    assert(steps[0]>steps[1] && steps[1]>steps[2],`footfalls: ${steps}`);
  }
});
test('enemy melee winds the torso before the cut',()=>{
  const foe=rig('ace'); foe.swing=.9;tick(foe,state());const wind=foe.bones.torso.rotation.y;
  foe.swing=.45;tick(foe,state()); assert(wind<-.05 && foe.bones.torso.rotation.y>.25);
});
test('actual enemy bullet and cannon firing trigger recoil without changing their damage',()=>{
  const silent=new Proxy({}, {get:()=>()=>{}}); let damage=0;
  const C=Object.assign(Object.create(Combat.prototype),{enemies:[],player:{vel:V()},hero:{capsule:()=>({x:0,z:100,r:3.2,y0:1,y1:17})},world:{raycast:()=>-1},fx:silent,audio:silent,missiles:[]});
  Object.defineProperty(C,'tier',{value:{aim:1}});
  C.hurt=n=>{damage+=n;};
  const e={m:{recoil:0},pos:V()};C.bullet(e,V(),V(0,10,100),100);assert.equal(e.m.recoil,.5);assert.equal(damage,40);
  C.shell(e,V(),V(0,10,100),210,800);assert.equal(e.m.recoil,1.2);assert.equal(C.missiles[0].dmg,800);
});

test('hero shield, lateral dodges and landing blend through distinct poses at 30 and 60 Hz',()=>{
  for(const dt of [1/30,1/60]){
    const m=rig('hero'),s=state();s.aim=V(0,12,80);
    const run=seconds=>{for(let i=0;i<Math.round(seconds/dt);i++)tick(m,s,dt);};
    run(1);const ready=m.bones.shoulderL.rotation.x;
    s.guard=true;run(.7);assert(m.bones.shoulderL.rotation.x<ready-.7);
    s.guard=false;run(1.4);assert(Math.abs(m.bones.shoulderL.rotation.x-ready)<.035);
    s.boost=1;
    for(const side of [1,-1]){
      s.vel.x=28*side;run(.85);
      assert((m.bones.kneeL.rotation.x-m.bones.kneeR.rotation.x)*side>.4);
    }
    s.vel.x=0;s.boost=0;tick(m,s,dt);assert(m.motion.braking>.75);
    run(1.4);assert(m.motion.braking<.005);
    s.grounded=false;s.vel.y=-15;s.clearance=45;run(.8);
    const tuck=m.bones.kneeR.rotation.x;
    s.clearance=1.2;run(.32);assert(m.bones.kneeR.rotation.x<tuck-.35);
    s.grounded=true;s.vel.y=0;tick(m,s,dt);assert(m.motion.touchdown>.6);
  }
});

test('the free arm counters the leg on its physical side for both shoulder layouts',()=>{
  for(const mirrored of [false,true]){
    const m=rig(mirrored?'hero':'grunt'),b=m.bones;
    if(mirrored){
      m.motion.setPilot('蒼焰');
      for(const side of ['R','L'])b['shoulder'+side].position.x*=-1;
    }
    const st=state(V(0,0,10));
    let correlation=0,energy=0;
    for(let i=0;i<300;i++){
      tick(m,st);
      if(i<90)continue;
      const stride=b.ankleL.getWorldPosition(V()).z-b.ankleR.getWorldPosition(V()).z;
      const sameSide=stride*Math.sign(b.shoulderL.position.x);
      const drive=b.shoulderL.rotation.x+.05;
      correlation+=sameSide*drive;
      energy+=Math.abs(sameSide*drive);
    }
    assert(energy>20 && correlation>energy*.5, JSON.stringify({mirrored,energy,correlation}));
  }
});

test('touchdown compression bends the knees without lifting planted soles',()=>{
  for(const pilot of ['蒼焰','白隼','斑鳩']){
    const m=rig(),st=state();m.motion.setPilot(pilot);
    for(let i=0;i<90;i++)tick(m,st);
    const soles=['R','L'].map(n=>m.bones['ankle'+n]);
    const start=soles.map(ankle=>ankle.getWorldPosition(V()));
    const knee=m.bones.kneeR.rotation.x;
    m.land=.55;tick(m,st);
    assert(m.bones.kneeR.rotation.x>knee+.15);
    for(let i=0;i<40;i++){
      tick(m,st);
      soles.forEach((ankle,j)=>assert(ankle.getWorldPosition(V()).distanceTo(start[j])<.002));
    }
  }
});

test('enemy pivots finish without extra shuffles and full-speed strafes keep separate foot lanes',()=>{
  for(const dt of [1/30,1/60])for(const [kind,speed] of [['grunt',12],['heavy',8],['ace',16],['brawler',17]]){
    const m=rig(kind),s=state();
    for(let i=0;i<1/dt;i++)tick(m,s,dt);
    for(let i=0;i<4/dt;i++){
      s.torsoYaw=Math.min(125,i*dt*168)*Math.PI/180;
      tick(m,s,dt);
      if(m.footfall){
        const f=m.motion.feet[m.footfall>0?'R':'L'];
        assert(f.anchor.distanceTo(f.from)>.5*m.scale);
      }
    }
    assert(m.stepCount>=2 && m.stepCount<=4);
    assert(m.motion.st.R && m.motion.st.L);
    const side=rig(kind),walk=state();
    walk.aim=V();walk.brace=.85;
    for(let i=0;i<6/dt;i++){
      walk.vel.x=Math.min(speed,walk.vel.x+26*dt);
      walk.aim.copy(side.root.position).add(V(0,13,100));
      tick(side,walk,dt);
      const gap=side.bones.ankleL.getWorldPosition(V()).x-side.bones.ankleR.getWorldPosition(V()).x;
      assert(gap>2.6*side.scale);
    }
    assert(side.stepCount>=10 && side.stepCount<=24);
  }
});

test('enemy lunge, coast and recovery keep a continuous knee pose with no step sounds at speed',()=>{
  for(const dt of [1/30,1/60])for(const kind of ['brawler','ace']){
    const m=rig(kind),s=state(V(0,0,12)),b=m.bones;
    for(let i=0;i<1/dt;i++)tick(m,s,dt);
    for(let i=0;i<1/dt;i++){
      const t=i*dt, knees=[b.kneeL.rotation.x,b.kneeR.rotation.x];
      s.boost=t<.45?1:0;s.vel.z=t<.45?95:95-(t-.45)*56;
      m.swing=THREE.MathUtils.clamp((.9-t)/.75,0,1);
      tick(m,s,dt);
      assert.equal(m.footfall,0);
      assert(Math.max(Math.abs(b.kneeL.rotation.x-knees[0]),Math.abs(b.kneeR.rotation.x-knees[1]))<dt*20);
      if(t>.3)assert(m.pose.boost>.9);
    }
    assert(Math.abs(b.torso.rotation.y)<.2 && b.shoulderL.rotation.x>-.7);
    for(let i=0;i<2/dt;i++){
      s.vel.z=Math.max(12,s.vel.z-56*dt); tick(m,s,dt);
    }
    assert(m.pose.boost<.001 && m.motion.g>.9);
  }
});

test('an enemy can track with its head while carrying low, then load the legs to fire',()=>{
  const m=rig('heavy'),s=state(),b=m.bones;
  s.lookAt=V(85,18,120);
  for(let i=0;i<120;i++)tick(m,s);
  const height=b.pelvis.position.y;
  assert(b.head.rotation.y>.5 && b.shoulderR.rotation.x>-.35);
  assert.equal(m.stepCount,0);
  s.aim=s.lookAt;s.brace=1;
  for(let i=0;i<60;i++)tick(m,s);
  assert(b.pelvis.position.y<height-.4 && b.shoulderR.rotation.x<-.45);
});

test('defeated front-line mechs keep their last heading and momentum and release a swing',()=>{
  const m=rig('brawler'),C=Object.create(Combat.prototype);
  m.swing=.5;
  const e={kind:'brawler',m,face:0,vel:V(),frontActor:{face:1.2,pose:{vel:V(5,0,4)}}};
  C.kill(e,true);
  assert.equal(m.swing,0);assert.equal(e.face,1.2);assert.deepEqual(e.vel,V(5,0,4));
  assert.notEqual(e.vel,e.frontActor.pose.vel);
  const s=state();tick(m,s);const height=m.bones.pelvis.position.y;
  for(let i=0;i<=54;i++){s.collapse=i/54;tick(m,s);}
  assert(m.bones.pelvis.position.y<height-2 && m.bones.torso.rotation.z<-.25);
});

test('pilot and wingmen coast without foot strikes or snapping knees when boost is released',()=>{
  for(const dt of [1/30,1/60])for(const pilot of ['蒼焰','白隼','斑鳩']){
    const m=rig('hero'),s=state(V(0,0,46)),b=m.bones;
    m.motion.setPilot(pilot); m.heavy=true; s.boost=1;
    for(let i=0;i<1/dt;i++) tick(m,s,dt);
    s.boost=0;
    for(let i=0;i<2/dt;i++){
      const l=b.kneeL.rotation.x,r=b.kneeR.rotation.x;
      s.vel.z=Math.max(14,s.vel.z-42*dt);
      tick(m,s,dt);
      if(s.vel.z>15) {
        assert.equal(m.footfall,0,pilot);
        assert(m.pose.boost>.9,pilot);
      }
      assert(Math.max(Math.abs(b.kneeL.rotation.x-l),Math.abs(b.kneeR.rotation.x-r))<dt*18,pilot);
    }
    assert(m.pose.boost<.001 && m.motion.g>.9);
  }
});

test('opposite flight banks swap the tucked knee and reverse torso roll',()=>{
  for(const pilot of ['蒼焰','斑鳩','白隼']){
    const m=rig('hero'),s=state(),b=m.bones;
    m.motion.setPilot(pilot);
    s.grounded=false;s.clearance=40;s.flight=1;
    const bank=side=>{
      s.vel.x=side*22;
      for(let i=0;i<90;i++)tick(m,s);
      return [b.kneeL.rotation.x-b.kneeR.rotation.x,b.torso.rotation.z];
    };
    const [left,rollL]=bank(-1),[right,rollR]=bank(1);
    assert(left*right<-.02 && rollL*rollR<0,pilot+' '+[left,right,rollL,rollR]);
  }
});

test('ground boosts keep both feet clear during launch and move the feet forward on deceleration',()=>{
  for(const dt of [1/30,1/60])for(const kind of ['hero','ally','ace','heavy']){
    const m=rig(kind),s=state(),b=m.bones;
    if(kind==='hero')m.motion.setPilot('蒼焰');
    const center=()=>((b.ankleL.getWorldPosition(V()).z+b.ankleR.getWorldPosition(V()).z)/2-m.root.position.z)/m.scale;
    function checkSoles(){
      for(const n of ['L','R'])for(const tip of [m.motion.toe,-m.motion.heel]){
        const contact=b['ankle'+n].localToWorld(V(0,-m.motion.ankleY,tip));
        assert(contact.y/m.scale>-.05,kind+' launch '+contact.y/m.scale);
      }
    }
    for(let i=0;i<1/dt;i++)tick(m,s,dt);
    s.vel.z=46;s.boost=1;
    for(let i=0;i<1/dt;i++) {
      tick(m,s,dt);checkSoles();
    }
    const held=center(),lean=b.torso.rotation.x,arm=b.shoulderL.rotation.x;
    s.boost=0;
    for(let i=0;i<.4/dt;i++){s.vel.z-=42*dt;tick(m,s,dt);}
    assert(m.pose.boost>.95 && center()>held+1,kind);
    assert(b.torso.rotation.x<lean-.18 && b.shoulderL.rotation.x<arm-.2,kind);
    s.vel.set(0,0,0);
    for(let i=0;i<2/dt;i++)tick(m,s,dt);
    s.boost=1;
    for(let i=0;i<1/dt;i++){
      s.vel.x=i*dt<.2?-62:-46;tick(m,s,dt);checkSoles();
    }
  }
});

test('flight changes posture for thrust direction, climb and dive at steady airspeed',()=>{
  for(const kind of ['hero','ally','ace','heavy']){
    const m=rig(kind),s=state(),b=m.bones;
    if(kind==='hero')m.motion.setPilot('白隼');
    s.grounded=false;s.clearance=70;s.flight=1;
    const fly=(z,y)=>{
      s.vel.set(0,y,z);
      for(let i=0;i<100;i++)tick(m,s);
      return [b.torso.rotation.x,b.hipR.rotation.x,b.kneeR.rotation.x];
    };
    const ahead=fly(58,0),back=fly(-58,0),rise=fly(30,22),dive=fly(30,-22);
    assert(ahead[0]>back[0]+.45 && ahead[1]>back[1]+.72,kind);
    assert(dive[0]>rise[0]+.12 && dive[1]>rise[1]+.30 && dive[2]<rise[2]-.08,kind);
  }
});

test('turning to aim without changing velocity does not fake a new impulse or brake',()=>{
  const m=rig('ally'),s=state(V(0,0,42));s.boost=1;
  for(let i=0;i<90;i++)tick(m,s);
  s.aim=V(100,16,45);
  for(let i=0;i<50;i++){
    s.torsoYaw+=.024;tick(m,s);
    assert(Math.abs(m.motion.corner)<.001 && Math.abs(m.motion.surge)<.001);
    assert(m.motion.airBrake<.001);
  }
});

// 蒼焰用劇情版骨架的長腿、窄髖與反向肩窩，不能用一般敵兵的腿長估算落腳。
function campaignRig(){
  const m=rig('hero'),b=m.bones;
  const thigh=Math.hypot(.59664,4.02,.4512), shin=Math.hypot(.5104,5.832,.47);
  m.root.userData.originalCangyan=true;
  m.heavy=true;
  m.L.pelvis=b.pelvis.position.y=thigh+shin+1.128;
  m.footToe=1.65; m.footHeel=.88;
  Object.assign(m.stance,{w:2.3936/1.28656,toe:.16,fwd:.15,bend:.04});
  for(const [n,sx] of [['R',-1],['L',1]]){
    b['hip'+n].position.set(sx*1.28656,0,-.0752);
    b['knee'+n].position.set(0,-thigh,0);
    b['ankle'+n].position.set(0,-shin,0);
    b['shoulder'+n].position.x=-sx*3.108;
  }
  m.motion=new MechMotion(m);
  return m;
}

test('campaign walk extends the loaded knee, rolls through the sole and clears the other leg without kicking out',()=>{
  for(const fps of [30,60]){
    const m=campaignRig(),s=state(),b=m.bones,mo=m.motion;
    const prev={R:V(),L:V()};
    let low=Infinity,high=0,peak=0,clearance=0,heelStrikes=0,toeOffs=0;
    for(let i=0;i<5*fps;i++){
      s.vel.z=Math.min(14,i/fps*14/.55);
      tick(m,s,1/fps);
      for(const n of ['R','L']){
        const ankle=b['ankle'+n], p=ankle.getWorldPosition(V());
        const delta=p.distanceTo(prev[n])*fps;
        prev[n].copy(p);
        if(i<2*fps)continue;
        const heel=ankle.localToWorld(V(0,-mo.ankleY,-mo.heel));
        const toe=ankle.localToWorld(V(0,-mo.ankleY,mo.toe));
        assert(Math.abs(p.x)>1.37 && Math.abs(p.x)<2.13);
        peak=Math.max(peak,delta);
        if(mo.st[n]){
          const angle=b['knee'+n].rotation.x;
          low=Math.min(low,angle);high=Math.max(high,angle);
          const f=mo.feet[n],offset=heel.y<toe.y?-mo.heel:mo.toe;
          const contact=f.anchor.clone().add(V(Math.sin(f.yaw)*offset,-mo.ankleY,Math.cos(f.yaw)*offset));
          assert((heel.y<toe.y?heel:toe).distanceTo(contact)<.01);
          if(toe.y-heel.y>.10)heelStrikes++;
          if(heel.y-toe.y>.10)toeOffs++;
        }else clearance=Math.max(clearance,Math.min(heel.y,toe.y));
      }
    }
    assert(low>.19 && low<.51 && high<.78 && high-low>.15);
    assert(peak<52 && clearance>.55 && clearance<1.1);
    assert(heelStrikes>5 && toeOffs>5);
  }
});

test('campaign turns and lateral steps load the outside leg without dropping or snapping the pelvis',()=>{
  for(const fps of [30,60])for(const [angle,turn] of [[0,1.35],[Math.PI,.8],[Math.PI/2,0],[-Math.PI/2,-.8]]){
    const m=campaignRig(),s=state(),b=m.bones,mo=m.motion;
    for(let i=0;i<5*fps;i++){
      const speed=Math.min(14,i/fps*14/.55);
      const yaw=s.torsoYaw=turn*i/fps,dir=yaw+angle;
      s.vel.set(speed*Math.sin(dir),0,speed*Math.cos(dir));
      const y=b.pelvis.position.y;
      tick(m,s,1/fps);
      if(i<fps*2)continue;
      assert(Math.abs(b.pelvis.position.y-y)*fps<8);
      assert(mo.st.L || mo.st.R);
      for(const n of ['R','L'])if(mo.st[n]){
        const f=mo.feet[n],offset=f.pitch<0?mo.toe:-mo.heel;
        const sole=b['ankle'+n].localToWorld(V(0,-mo.ankleY,offset));
        const contact=f.anchor.clone().add(V(Math.sin(f.yaw)*offset,-mo.ankleY,Math.cos(f.yaw)*offset));
        assert(sole.distanceTo(contact)<.01);
        assert(b['knee'+n].rotation.x<1.15);
      }
    }
  }
});

test('campaign gaze settles during long strides and aiming quiets the shoulders without freezing the walk',()=>{
  for(const fps of [30,60]){
    const m=campaignRig(),s=state(),b=m.bones;
    const yaw=o=>new THREE.Euler().setFromQuaternion(o.getWorldQuaternion(new THREE.Quaternion()),'YXZ').y;
    let free=0,aimed=0,steps=0;
    for(let i=0;i<6*fps;i++){
      s.vel.z=Math.min(14,i/fps*14/.55);
      if(i===3*fps)s.aim=V(0,15,300);
      const planted=m.motion.st.R;
      tick(m,s,1/fps);
      if(i>=2*fps && i<3*fps){
        assert(Math.abs(yaw(b.head))<.04);
        free=Math.max(free,Math.abs(yaw(b.torso)));
      }
      if(i>=4*fps){
        aimed=Math.max(aimed,Math.abs(yaw(b.torso)));
        if(!planted && m.motion.st.R)steps++;
      }
    }
    assert(free>.10 && aimed<.6*free && steps>=2);
  }
});

test('releasing movement at different phases completes the active swing without snapping or shuffling in place',()=>{
  for(const fps of [30,60])for(const speed of [5,9,14])for(const delay of [0,.14,.26,.4,.61,.85,1.26]){
    const m=campaignRig(),s=state(),mo=m.motion;
    const off=3*fps+Math.round(delay*fps),stop=off+Math.ceil(speed*fps*.6/14);
    let corrections=0;
    for(let i=0;i<stop+fps;i++){
      s.vel.z=Math.max(0,Math.min(speed,(i/fps-.15)*14/.55,speed-(i-off)/fps*14/.6));
      const l=mo.st.L,r=mo.st.R;
      const left=m.bones.ankleL.getWorldPosition(V()),right=m.bones.ankleR.getWorldPosition(V());
      tick(m,s,1/fps);
      if(i<off)continue;
      assert(left.distanceTo(m.bones.ankleL.getWorldPosition(V()))*fps<58);
      assert(right.distanceTo(m.bones.ankleR.getWorldPosition(V()))*fps<58);
      if(i>=stop && ((l&&!mo.st.L)||(r&&!mo.st.R)))corrections++;
      if(i>stop+.7*fps)assert(mo.st.L && mo.st.R);
    }
    assert(corrections<=1);
    assert(Math.abs(mo.feet.L.anchor.z-mo.feet.R.anchor.z)<mo.legLen*.45);
  }
});
