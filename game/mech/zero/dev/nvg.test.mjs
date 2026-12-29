import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createNvg, flip, FLIP } from '../nvg.mjs';

const make = () => { const scene = new THREE.Scene(), u = { nvg: { value: 0 }, nvgShut: { value: 0 }, nvgSurge: { value: 0 } }, heard = []; return { scene, u, heard, nvg: createNvg(scene, { u }, { nightVision: (on) => heard.push(on) }) }; };

test('按下後先蓋下鏡筒，全黑那一刻才換畫面', () => {
  assert.equal(flip(true, 0).mix, 0); assert.equal(flip(true, FLIP.shut * .9).mix, 0); assert.equal(flip(true, FLIP.shut).mix, 1);
  assert.equal(flip(false, 0).mix, 1); assert.equal(flip(false, FLIP.shut).mix, 0);
  assert(flip(true, FLIP.shut).shut > .99); assert.equal(flip(true, 1).shut, 0);
  assert(flip(true, 2).surge < .001);
});

test('過場、無人機、陣亡時收起來，回來自動恢復；換章重設', () => {
  const { u, nvg, heard } = make(), gun = { from: new THREE.Vector3(0, 1, 0), to: new THREE.Vector3(0, 1, 10), range: 10 };
  nvg.toggle(); nvg.update(.5, { gun }); assert.equal(u.nvg.value, 1); assert(nvg.beam.visible && nvg.dot.visible);
  nvg.update(.1, { ok: false, gun }); assert.equal(u.nvg.value, 0); assert(!nvg.beam.visible && nvg.on);
  nvg.update(.1, { gun }); assert.equal(u.nvg.value, 1);
  nvg.update(.1, {}); assert(!nvg.beam.visible && nvg.shown);
  nvg.reset(); assert(!nvg.on); assert.equal(u.nvg.value, 0); assert.equal(u.nvgShut.value, 0);
  assert.deepEqual(heard, [true]);
});

test('雷射從槍口連到落點', () => {
  const { nvg } = make(), gun = { from: new THREE.Vector3(1, 1, 1), to: new THREE.Vector3(4, 3, -5), range: 7 };
  nvg.toggle(); nvg.update(1, { gun }); nvg.beam.updateMatrixWorld();
  assert(new THREE.Vector3(0, 0, 1).applyMatrix4(nvg.beam.matrixWorld).distanceTo(gun.to) < .001);
  assert(nvg.dot.position.distanceTo(gun.to) < .05);
});

test('離開步行段落時把雷射拿掉', () => {
  const { scene, nvg } = make(), n = scene.children.length; nvg.toggle(); nvg.dispose(); assert.equal(scene.children.length, n - 2);
});
