import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HumanKit, Soldier } from '../zero/human.js';

test('enemy trigger curls independently and a held grip never accumulates finger rotations',()=>{
  const hand=new THREE.Bone(),index=new THREE.Bone(),ring=new THREE.Bone();
  new THREE.Group().add(hand);hand.add(index,ring);
  const D=new THREE.Vector3(1,0,0),S=new THREE.Vector3(0,1,0),axis=new THREE.Vector3(0,0,1);
  const cal={hand:{Right:{D,S,Q:new THREE.Quaternion()}},finger:{RightIndex1:axis,RightRing1:axis},
    fingerRest:{RightIndex1:index.quaternion.clone(),RightRing1:ring.quaternion.clone()}};
  const s=Object.assign(Object.create(Soldier.prototype),{B:{RightHand:hand,RightHandIndex1:index,RightHandRing1:ring},kit:{cal}});
  const grip=pull=>s._hand('Right',D,S,.78,true,pull);
  grip(.12);const rest=index.quaternion.clone(),held=ring.quaternion.clone();
  for(let i=0;i<120;i++)grip(.12);
  assert(index.quaternion.angleTo(rest)<1e-6);
  grip(.85);assert(index.quaternion.angleTo(rest)>.5 && ring.quaternion.angleTo(held)<1e-6);
  grip(.12);assert(index.quaternion.angleTo(rest)<1e-6);
});

test('run to aim transitions keep the weapon attached at every world position', () => {
  const chest = new THREE.Group();
  const s = Object.assign(Object.create(Soldier.prototype), {
    B: { Spine2: chest }, root: new THREE.Group(), aimYaw: 0.4, aimPitch: 0.2, recoil: 0,
  });
  const near = new THREE.Vector3(), far = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const aim of [0, 0.1, 0.5, 0.9, 1]) for (const run of [0, 0.2, 0.7, 1]) {
    s.aimW = aim; s.runW = run;
    chest.position.set(0, 1.3, 0); chest.updateMatrixWorld(); s._weaponFrame(near, q);
    chest.position.add(new THREE.Vector3(-110, 3, 92)); chest.updateMatrixWorld(); s._weaponFrame(far, q);
    assert(far.sub(near).distanceTo(new THREE.Vector3(-110, 3, 92)) < 1e-10, `aim ${aim}, run ${run} remains translation invariant`);
    assert(Math.abs(q.length() - 1) < 1e-10);
  }
});

// Keep the real GLB skeleton, clip bindings and mixer. Node does not need skin textures.
async function loadKit() {
  const material = new THREE.MeshStandardMaterial();
  const loader = new GLTFLoader().register(() => ({ name:'testMaterial', loadMaterial:async () => material }));
  const read = async name => {
    const bytes = await readFile(new URL('../zero/assets/'+name,import.meta.url));
    return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  };
  const [body,motion] = await Promise.all([read('soldier.glb'),read('soldier-motion.glb')]);
  body.animations.push(...motion.animations);
  class Kit extends HumanKit {
    _prepMasks() {}
    material() { return { body:material, visor:material, eye:material }; }
  }
  return new Kit(body);
}

test('real soldier contacts track the same cycle as the directional captures', async () => {
  const kit = await loadKit();
  const make = () => {
    const s = new Soldier(kit,'trooper',{world:{floorAt:()=>0}});
    s.mode='aim'; s.phase=.12; s.idleT=0;
    return s;
  };
  for (const hz of [30,60]) {
    const dt = 1/hz;
    for (const [x,z,clip] of [[1.6,0,'RunLeft'],[-1.6,0,'RunRight'],[0,-1.6,'RunBack'],[0,-.72,'WalkBack']]) {
      const s=make(), previous={};
      s.vel.set(x,0,z);
      let cycles=0, strikes=0;
      for (let i=0;i<hz*3;i++) {
        const last=s.phase;
        s.pos.addScaledVector(s.vel,dt);
        s.update(dt);
        if (i<hz) continue;
        const a=s.act[clip];
        assert(a.getEffectiveWeight()>.2);
        assert(Math.abs(a.time/a.getClip().duration-s.phase)<1e-5);
        if (s.phase<last) cycles++;
        for (const side of ['Left','Right']) {
          const f=s.feet[side], ankle=s.B[side+'Foot'].getWorldPosition(new THREE.Vector3());
          const phase=(s.phase+(side==='Left' ? .5 : 0))%1;
          assert.equal(f.planted,phase<s.gait.support,clip+' support timing');
          if (f.planted && previous[side]) assert(ankle.distanceTo(previous[side])<.012,clip+' support drift');
          if (f.planted && previous[side]===null && side==='Right') strikes++;
          previous[side]=f.planted?ankle:null;
        }
      }
      assert(cycles>0 && Math.abs(cycles-strikes)<=1,clip+' contact cycle');
      s.vel.set(0,0,0);
      for(let i=0;i<hz;i++)s.update(dt);
      assert(s.feet.Left.planted && s.feet.Right.planted && !s.gait.moving);
    }
    // The live AI eases its velocity through zero. A stale landing projected at run
    // speed must not force a deep lunge as it brakes, reverses and changes lanes.
    const actor=make();
    for (const [x,z,yaw,mode] of [[0,4.8,0,'run'],[0,1.4,0,'aim'],[0,-1.6,0,'aim'],
      [-1.55,0,.19,'aim'],[1.55,0,.19,'aim'],[-1.55,-.95,.16,'aim'],[1.55,-.95,.16,'aim'],
      [0,0,-1.2,'aim'],[0,0,1.85,'aim'],[4.8,0,Math.PI/2,'run'],[0,0,1.53,'aim']]) {
      actor.mode=mode; actor.yaw=yaw;
      for (let i=0;i<2*hz;i++) {
        actor.aimYaw=THREE.MathUtils.damp(actor.aimYaw,yaw,7,dt);
        actor.vel.x=THREE.MathUtils.damp(actor.vel.x,x,8,dt);
        actor.vel.z=THREE.MathUtils.damp(actor.vel.z,z,8,dt);
        actor.pos.addScaledVector(actor.vel,dt);
        actor.update(dt);
        const local=bone=>actor.root.worldToLocal(actor.B[bone].getWorldPosition(new THREE.Vector3()));
        assert(local('LeftFoot').x>local('RightFoot').x,'direction change crosses the feet');
        if (!x&&!z) assert(local('Hips').y>.8,'braking pulls the hips down');
      }
    }
    for (const yaw of [Math.PI/2,-Math.PI/2,Math.PI,-Math.PI]) {
      const s=make(), lifts=[];
      for(let i=0;i<hz;i++)s.update(dt);
      for(let i=0;i<2*hz;i++) {
        const l=s.feet.Left.planted,r=s.feet.Right.planted;
        s.aimYaw=THREE.MathUtils.damp(s.aimYaw,yaw,7,dt);
        s.update(dt);
        if(l&&!s.feet.Left.planted)lifts.push('Left');
        if(r&&!s.feet.Right.planted)lifts.push('Right');
        const x=side=>s.root.worldToLocal(s.B[side+'Foot'].getWorldPosition(new THREE.Vector3())).x;
        assert(x('Left')>x('Right')+.09,'pivot boots cross');
      }
      assert.deepEqual(lifts,yaw>0?['Left','Right']:['Right','Left']);
      assert(Math.abs(s.bodyYaw-yaw)<.35 && !s.turn);
    }
  }
});
