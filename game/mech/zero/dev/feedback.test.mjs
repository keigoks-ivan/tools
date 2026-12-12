import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HUD } from '../hud.js';
import { ViewModel } from '../viewmodel.js';

test('foreground and world projections agree when zooming and turning', () => {
  const model = new THREE.Group(), vm = Object.create(ViewModel.prototype);
  model.position.set(.14, -.12, -.3);
  model.userData.muzzle = new THREE.Vector3(.03, .04, -.4);
  const viewCamera = new THREE.PerspectiveCamera(54, 16 / 9);
  Object.assign(vm, { cur: 'smg', g: { smg: model }, viewCamera });
  const expected = model.localToWorld(model.userData.muzzle.clone()).project(viewCamera);
  for (const fov of [48, 72]) {
    const camera = new THREE.PerspectiveCamera(fov, 16 / 9);
    camera.position.set(16, 1, -30);
    camera.rotation.set(.3, 1.8, .05);
    camera.updateMatrixWorld();
    const p = vm.muzzleWorld(camera).project(camera);
    assert.ok(Math.hypot(p.x - expected.x, p.y - expected.y) < 1e-8);
  }
});

test('repeated damage from one bearing survives yaw wrap and consumes only one slot', () => {
  const hud = Object.create(HUD.prototype);
  hud.dmg = [];
  hud.hurt(Math.PI - .01, 0, true);
  hud.hurt(-Math.PI + .41, .4, false);
  assert.equal(hud.dmg.length, 1);
  assert.equal(hud.dmg[0].shield, false);
  for (const a of [0, 1, 2]) hud.hurt(a, 0);
  assert.deepEqual(hud.dmg.map(o => o.a), [0, 1, 2]);
});
