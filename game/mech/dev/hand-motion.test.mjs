import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildGripTarget, buildCangyanGrip, poseFreeHand } from '../hand-motion.mjs';

test('free hand releases thumb first, trails the palm with the little finger and settles fully', () => {
  for (const hz of [30,60,120]) {
    const w = [0,0,0];
    poseFreeHand(w,1,1/hz);
    assert.ok(w[1] > w[2] && w[2] > 0);
    for (const target of [1,0,.55,1,0]) {
      for (let i = 0; i < hz; i++) {
        poseFreeHand(w,target,1/hz,i < hz/2 ? 1 : 0);
        assert.ok(w[0] - w[2] >= 0 && w[0] + Math.max(w[1],w[2]) <= 1);
      }
      assert.ok(Math.abs(w[0]-target) < .001);
    }
    assert.ok(w.every(v => Math.abs(v) < .001));
  }
});

test('procedural knuckles spread in order while the right hand keeps one trigger channel', () => {
  const xs = [-.55,-.36,-.12,.12,.36];
  const parts = xs.map(x => {
    const g = new THREE.BoxGeometry(.12,.13,.15).translate(x,-1.3,.7);
    g.userData.phalanx = true;
    return g;
  });
  const count = parts[0].attributes.position.count;
  const hand = new THREE.BufferGeometry();
  for (const a of ['position','normal']) hand.setAttribute(a,new THREE.Float32BufferAttribute(parts.flatMap(p => [...p.attributes[a].array]),3));
  buildGripTarget(hand,parts,false);
  const [open,thumb,curl] = hand.morphAttributes.position;
  assert.ok(thumb.getZ(0) && !curl.getZ(0));
  const weight = i => curl.getZ(i*count)/open.getZ(i*count);
  assert.ok(weight(1) > weight(2) && weight(2) > 0 && weight(3) < 0 && weight(3) > weight(4));
  buildGripTarget(hand,parts,true);
  assert.equal(hand.morphAttributes.position.length,1);
  const trigger = hand.morphAttributes.position[0];
  assert.ok(!trigger.getZ(0) && !trigger.getZ(count) && trigger.getZ(4*count));
});

test('campaign wrist roll stays separate from digit layers on the shared v11 mesh', () => {
  // Read the normalized, interleaved short attributes without loading materials.
  const glb = readFileSync(new URL('../duel/m07-cangyan-campaign-v11.glb',import.meta.url));
  const jsonEnd = 20 + glb.readUInt32LE(12), art = JSON.parse(glb.subarray(20,jsonEnd));
  const node = art.nodes.find(o => o.name === 'M07_Forearm_L_armor');
  const g = new THREE.BufferGeometry(), mesh = new THREE.Mesh(g);
  mesh.scale.fromArray(node.scale);
  for (const key of ['POSITION','NORMAL']) {
    const a = art.accessors[art.meshes[node.mesh].primitives[0].attributes[key]], v = art.bufferViews[a.bufferView];
    const data = new Int16Array(glb.buffer, glb.byteOffset + jsonEnd + 8 + v.byteOffset, v.byteLength/2);
    g.setAttribute(key.toLowerCase(),new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(data,v.byteStride/2),3,0,true));
  }
  buildCangyanGrip(mesh,false);
  const clone = mesh.clone(); buildCangyanGrip(clone,false);
  assert.equal(mesh.geometry,clone.geometry);
  assert.notEqual(mesh.morphTargetInfluences,clone.morphTargetInfluences);
  const [open,thumb,curl,wrist] = g.morphAttributes.position;
  assert.equal(g.morphAttributes.position.length,4);
  assert.ok(open.getZ(700) && !thumb.getZ(700) && !curl.getZ(700));
  assert.ok(thumb.getZ(870) && !curl.getZ(870));
  assert.ok(curl.getZ(2200) * curl.getZ(2200 + 432*3) < 0);
  assert.ok(thumb.isFloat16BufferAttribute && curl.isFloat16BufferAttribute);
  const normal = g.morphAttributes.normal[3], size = mesh.scale.y;
  assert.ok(wrist.isFloat16BufferAttribute && normal.isFloat16BufferAttribute);
  const moved = i => wrist.getX(i) !== 0 || wrist.getY(i) !== 0;
  for (let i=0;i<wrist.count;i++) {
    const hand = (i>=627 && i<903) || i>=1823;
    assert.equal(moved(i),hand);
    if (!hand) assert.equal(Math.abs(normal.getX(i))+Math.abs(normal.getY(i)),0);
  }
  // A range boundary through a connected triangle would stretch the cuff.
  const idx = art.accessors[art.meshes[node.mesh].primitives[0].indices];
  const data = new Uint16Array(glb.buffer,glb.byteOffset+jsonEnd+8+art.bufferViews[idx.bufferView].byteOffset,idx.count);
  for (let i=0;i<data.length;i+=3) {
    assert.equal(moved(data[i]),moved(data[i+1]));
    assert.equal(moved(data[i]),moved(data[i+2]));
  }
  const point = i => mesh.getVertexPosition(i,new THREE.Vector3()).multiplyScalar(size);
  for (const grip of [0,1]) {
    mesh.morphTargetInfluences[0]=grip;
    mesh.morphTargetInfluences[3]=0;
    const tip=point(2200), centre=point(635).lerp(point(643),.5);
    for (const direction of [-1,1]) {
      mesh.morphTargetInfluences[3]=direction;
      assert.ok((point(2200).x-tip.x)*direction > .10);
      assert.ok(point(635).lerp(point(643),.5).distanceTo(centre)<.01);
      assert.equal(clone.morphTargetInfluences[3],0);
    }
  }
});
