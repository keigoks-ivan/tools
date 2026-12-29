import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid, SURFACES } from '../kit.js';
import { createNorthLink } from '../north-link.mjs';

test('救護車庫走近才蓋，離開後碰撞全部停用，回來不會重複',()=>{
  const mats=Object.fromEntries([...SURFACES,'canvas','landmarkPaint','lamp','hazard','corr','glass','void','carPaint','carDark','carMetal','carGlass','carWindow','carLights'].map(k=>[k,new THREE.MeshStandardMaterial()]));
  const solid=new Solid(),root=new THREE.Group(),link=createNorthLink(root,solid,mats);
  const G={player:{pos:new THREE.Vector3(-40,0,-3)},journeyState:{}};
  const floor=()=>solid.floorAt(73.5,-56,4);
  link.reset(G);assert.equal(solid.list.length,0);assert.equal(solid.shelters.length,6);
  G.player.pos.set(60,0,-44);link.update(G);
  const n=solid.list.length;assert(n>10&&floor()>3.3&&root.getObjectByName('東側救急車庫').visible);
  G.player.pos.set(-40,0,-3);link.update(G);assert(solid.list.every(b=>b.dead));
  G.player.pos.set(60,0,-44);link.update(G);assert.equal(solid.list.length,n);assert(floor()>3.3);
  link.hide();assert(solid.list.every(b=>b.dead));
});
