import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { updateThrust, updateWake } from '../vector-thrust.mjs';

function rig(airframe) {
  const root = new THREE.Group(), back = new THREE.Group();
  root.add(back);
  const wings = [-1,1].map(sx => {
    const g = new THREE.Group();
    g.position.x = 2 * sx;
    back.add(g);
    return {sx,g};
  });
  const nozzles = wings.map(w => ({bone:back, pos:[w.sx,0,0], rot:[.87,0,0]}));
  const flames = wings.map(()=>({g:new THREE.Group(),len:5}));
  const m = {root, airframe, bones:{back}, wings, nozzles, flames, thrust:0, pose:{air:1,boost:0}};
  return {m,flight:1,t:0,airBrake:0,braking:0,touchdown:0,corner:0,sPrev:0};
}

test('banking loads the outside thruster, then both wings recover and flare on braking',()=>{
  for (const name of ['蒼焰','斑鳩','白隼']) {
    const motion=rig(name), {m}=motion, [left,right]=m.wings;
    const step=(turn,frames)=>{
      for(let i=0;i<frames;i++) updateThrust(motion,{thrust:1},1/60,turn,55);
    };
    step(2,60);
    assert(m.flames[0].g.scale.y > m.flames[1].g.scale.y);
    assert(Math.abs(left.g.rotation.z) > Math.abs(right.g.rotation.z));
    step(-2,60);
    assert(m.flames[0].g.scale.y < m.flames[1].g.scale.y);
    step(0,120);
    assert(Math.abs(left.g.rotation.z+right.g.rotation.z)<.001);
    const pitch = left.g.rotation.x;
    motion.airBrake = 1;
    step(0,20);
    assert(left.g.rotation.x>pitch+.28);
    m.firstPerson = true;
    step(0,1);
    assert(m.flames.every(f=>!f.g.visible));
  }
});

test('wing trails retain the curved path, reuse one buffer and reset on viewpoint changes and teleports',()=>{
  const {m}=rig('蒼焰');
  m.thrust=1;
  const vel=new THREE.Vector3(0,0,52);
  const step=()=>{
    m.root.position.addScaledVector(vel,1/30);
    m.root.updateMatrixWorld(true);
    updateWake(m,{vel},1/30);
  };
  m.firstPerson=true;step();assert(!m.wake);
  m.firstPerson=false;step();
  const geo=m.wake.mesh.geometry, p=geo.attributes.position.array;
  for(let i=0;i<6;i++)step();
  vel.set(52,0,0);
  for(let i=0;i<4;i++)step();
  assert(p[0]-p[60]>5 && p[2]-p[62]>5);
  m.root.position.z+=180;step();
  assert.equal(p[2],p[62]);
  assert.equal(geo.attributes.position.array,p);
  assert(p.every(Number.isFinite));
  m.firstPerson=true;step();
  assert.equal(m.wake.mesh.visible,false);
  m.firstPerson=false;step();
  vel.set(0,0,0);
  for(let i=0;i<25;i++)step();
  assert.equal(m.wake.mesh.visible,false);
  let disposed=0;
  geo.addEventListener('dispose',()=>disposed++);
  new THREE.Scene().add(m.root);
  m.root.removeFromParent();
  assert.equal(disposed,1);
});
