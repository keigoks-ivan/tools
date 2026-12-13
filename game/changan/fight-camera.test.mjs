import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three.module.js';
import { fightCamera } from './fight-camera.js';
import { pathClear, eyeCeiling } from './traversal.js';

const step=1/60,deg=Math.PI/180;
const point=(x,z)=>new T.Vector3(x,.03,z);
function view({aspect=16/9,blocks=[],target=[0,-1.65],others=[]}={}){
  const world={blocks,cover:blocks.filter(b=>b.roof)},rig=fightCamera(world);
  const camera=new T.PerspectiveCamera(67,aspect,.045,340);
  const actor=coords=>({alive:true,p:point(...coords)});
  const enemy=actor(target),battle={active:true,target:enemy,finish:null,impact:0};
  const s={battle,p:point(0,0),echoes:[enemy,...others.map(actor)]};
  let now=0,heading={yaw:0,pitch:.065};
  function draw(dt=step,pan=0,tilt=0){
    now+=dt;
    const yaw=heading.yaw+pan,pitch=heading.pitch+tilt;
    camera.position.copy(s.p).setY(s.p.y+1.59);
    camera.rotation.set(-pitch,-yaw,0,'YXZ');camera.fov=aspect<.75?83:67;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    heading=rig.update(camera,s,dt,yaw,pitch,now);
    assert.ok([...camera.matrixWorld.elements,...camera.projectionMatrix.elements,heading.yaw,heading.pitch].every(Number.isFinite));
    const eye=s.p.clone();eye.y+=1.59;
    assert.ok(pathClear(world,eye,camera.position,.14),'camera crosses a solid object');
    return heading;
  }
  function frame(p,pad=.95){
    for(const y of [0,.95,1.93]){
      const ndc=p.clone().setY(p.y+y).project(camera);
      assert.ok(Math.max(Math.abs(ndc.x),Math.abs(ndc.y))<pad&&Math.abs(ndc.z)<1,
        'out of frame: '+ndc.toArray().join(', '));
    }
  }
  return {world,rig,camera,s,enemy,battle,draw,frame};
}

test('exploration is untouched, entry and exit are continuous, reset clears a cutaway',()=>{
  const {camera,rig,battle,draw}=view();
  battle.active=false;draw();
  const initial=camera.position.clone();
  assert.equal(rig.blend,0);assert.equal(camera.fov,67);
  assert.equal(camera.position.z,0);assert.equal(camera.rotation.x,-.065);
  const last=initial.clone();
  for(const active of [true,false,true]){
    battle.active=active;
    for(let i=0;i<45;i++){
      const previous=rig.blend;
      draw();
      assert.ok(active?rig.blend>=previous:rig.blend<=previous);
      assert.ok(camera.position.distanceTo(last)<.31);
      last.copy(camera.position);
    }
    assert.equal(rig.blend,active?1:0);
    if(!active)assert.deepEqual(camera.position,initial);
  }
  rig.reset();assert.equal(rig.blend,0);
  battle.active=false;draw();assert.deepEqual(camera.position,initial);
});

test('turns towards a rear encounter without whipping or reversing across the azimuth seam',()=>{
  for(const fps of [30,60,120])for(const a of [130,165,-130,-165,179,-179]){
    const v=view({target:[5*Math.sin(a*deg),-5*Math.cos(a*deg)]});
    let last=0;
    for(let i=0;i<fps*2.8;i++){
      v.draw(1/fps);
      const heading=-v.camera.rotation.y;
      assert.ok(Math.abs(heading-last)<1.87/fps);
      assert.ok(heading*Math.sign(a)>=-.001);
      last=heading;
    }
    v.frame(v.s.p);v.frame(v.enemy.p);
  }
});

test('manual pan overrides auto-framing and rotation holds still when the clock is paused',()=>{
  const v=view();
  for(let i=0;i<120;i++)v.draw();
  const before=v.camera.rotation.y;
  const input=v.draw(step,.32,-.19);
  assert.ok(Math.abs(before-v.camera.rotation.y-.32)<.001);
  for(let i=0;i<15;i++)assert.deepEqual(v.draw(),input);
  const pose=v.camera.matrixWorld.clone();
  v.draw(0);
  assert.deepEqual(v.camera.matrixWorld,pose);
});

test('the player and approaching group fit both wide and portrait layouts',()=>{
  for(const aspect of [.46,1,16/9,2.16]){
    const v=view({aspect,others:[[-2,-2],[2,-2]]});
    for(let i=0;i<120;i++)v.draw();
    v.frame(v.s.p);
    for(const e of v.s.echoes)v.frame(e.p);
    assert.equal(v.rig.blend,1);
  }
});

test('the final echo remains framed at the paper release even after it leaves the live list',()=>{
  for(const aspect of [.46,16/9])for(const mirror of [false,true]){
    const v=view({aspect});
    for(let i=0;i<120;i++)v.draw();
    v.enemy.alive=false;v.battle.impact=1;
    const finish=v.battle.finish={enemy:v.enemy,age:0,duration:1.62,mirror};
    let previous=v.camera.rotation.y;
    for(let i=0;i<=97;i++){
      finish.age=i*step;v.draw();
      assert.ok(Math.abs(v.camera.rotation.y-previous)<2.13*step);
      if(i===52){
        v.frame(v.s.p,.84);v.frame(v.enemy.p,.84);
        assert.ok(v.camera.fov<(aspect<1?65:44));
        assert.ok(Math.abs(v.camera.rotation.y-previous)<.003);
      }
      previous=v.camera.rotation.y;
    }
    v.battle.active=false;v.battle.finish=null;v.battle.target=null;
    for(let i=0;i<44;i++)v.draw();
    assert.equal(v.rig.blend,0);
  }
});

test('the camera finds a clear shoulder by a wall and respects a low shop canopy',()=>{
  const wall={kind:'wall',x:0,z:1.25,hx:22,hz:.23,height:3.7};
  const v=view({blocks:[wall]});
  for(let i=0;i<105;i++)v.draw();
  assert.equal(v.rig.blend,1);v.frame(v.s.p);v.frame(v.enemy.p);
  const shop={kind:'shop',x:0,z:6.3,hx:4.52,hz:3.9,eaveX:5,eaveZ:4.96,
    frontX:0,frontZ:-1,variant:2,roof:()=>4.8};
  const market=view({blocks:[shop]});
  for(let j=0;j<190;j++){
    market.draw(step,j>90?.023:0);
    const pos=market.camera.position;
    assert.ok(pos.y<eyeCeiling(market.world,pos));
  }
});


test('the tiled courtyard wall cannot hide the player during the well encounter',()=>{
  const well={x:0,z:-1.6,hx:1.175,hz:1.175,height:1.8};
  const yard={kind:'wall',x:2,z:-7.6,hx:.26,hz:7.5,eaveX:.43,eaveZ:7.5,
    roof:x=>2.25-.49*Math.abs(x-2)};
  for(const aspect of [.46,16/9]){
    const v=view({aspect,blocks:[well,yard],target:[-1,7.4],others:[[-2,5.4]]});
    for(let i=0;i<150;i++)v.draw();
    assert.equal(v.rig.blend,1);
    v.frame(v.s.p);v.frame(v.enemy.p);
  }
});
