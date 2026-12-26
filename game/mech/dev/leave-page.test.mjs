import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { releaseOnLeave } from '../leave-page.mjs';
test('leaving frees the graphics memory once, and coming back to a kept page reloads it', () => {
  const scene = new THREE.Scene(), map = new THREE.Texture({ close: () => log.push('image') }), box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ map })); scene.add(box);
  const on = {}, log = [], win = { addEventListener: (k, f) => on[k] = f, location: { reload: () => log.push('reload') } };
  releaseOnLeave({ setAnimationLoop() {}, forceContextLoss: () => log.push('lost'), dispose: () => log.push('dispose') }, () => [scene], win);
  assert.equal(on.unload, undefined); on.pagehide(); on.pagehide(); assert.deepEqual(log, ['lost', 'dispose', 'image']); assert.equal(box.geometry.attributes.position.array.length, 0);
  on.pageshow({ persisted: false }); assert.equal(log.length, 3); on.pageshow({ persisted: true }); assert.equal(log[3], 'reload');
});
