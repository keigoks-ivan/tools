import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { crowd } from '../instance-crowd.mjs';

const at = (m, i) => { const M = new THREE.Matrix4(); m.getMatrixAt(i, M); return new THREE.Vector3().setFromMatrixPosition(M); };
function row(n = 100, step = 20) {
  const g = new THREE.BoxGeometry(); g.setAttribute('instanceFinish', new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1));
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), n);
  for (let i = 0; i < n; i++) { m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * step, 0, 0)); m.setColorAt(i, new THREE.Color(i / n, 0, 0)); }
  return m;
}
test('only nearby street objects are drawn in full, the rest use the distant model', () => {
  const m = crowd(row(), { near: 170, far: new THREE.BoxGeometry(), range: 1000 }), far = m.children[0];
  m.userData.crowd.pick(new THREE.Vector3(0, 0, 0));
  assert.equal(m.count, 9); assert.equal(far.count, 41); assert.equal(far.castShadow, false);
  m.userData.crowd.pick(new THREE.Vector3(1000, 0, 0));
  assert.equal(m.count, 17); assert.equal(m.instanceMatrix.array[12], 840);
});
test('indices stay valid: a crushed car keeps its pose and burn mark after the window moves', () => {
  const m = crowd(row(), { near: 100 }), pick = (x) => m.userData.crowd.pick(new THREE.Vector3(x, 0, 0));
  pick(1000); assert.equal(at(m, 3).x, 60);
  m.setMatrixAt(50, new THREE.Matrix4().makeTranslation(1000, -3, 0)); m.setColorAt(50, new THREE.Color(0, 0, 1)); m.userData.crowd.burn(50);
  const live = () => { for (let k = 0; k < m.count; k++) if (m.instanceMatrix.array[k * 16 + 12] === 1000) return k; return -1; };
  assert.equal(m.instanceMatrix.array[live() * 16 + 13], -3);
  pick(0); assert.equal(live(), -1); pick(1010);
  const k = live(); assert.equal(m.instanceMatrix.array[k * 16 + 13], -3); assert.equal(m.instanceColor.array[k * 3 + 2], 1); assert.equal(m.geometry.attributes.instanceFinish.array[k], 0);
});
