import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Soldier } from '../zero/human.js';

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
