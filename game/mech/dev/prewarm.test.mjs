// 分批預熱：每個零件剛好畫一次，畫完場景要跟沒動過一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Prewarm } from '../zero/prewarm.mjs';

test('每個零件各畫一次，燈照得到，畫完一切還原', () => {
  const scene = new THREE.Scene(), light = new THREE.DirectionalLight(), root = new THREE.Group(), sub = new THREE.Group(), M = new THREE.MeshBasicMaterial(), geo = new THREE.BoxGeometry();
  scene.background = new THREE.Color(1, 0, 0); root.visible = false; sub.visible = false;
  const a = new THREE.Mesh(geo, M), b = new THREE.Mesh(geo, M), c = new THREE.Mesh(geo, M), street = new THREE.Mesh(geo, M); c.visible = false; b.layers.set(2); b.frustumCulled = false;
  sub.add(b, c); root.add(a, sub); scene.add(light, root, street);
  const drawn = [], shadowMap = { autoUpdate: true, needsUpdate: true }; let target = 'screen', clock = 0;
  const renderer = { shadowMap, getRenderTarget: () => target, setRenderTarget: (t) => { target = t; },
    render(s, cam) {
      assert.equal(shadowMap.needsUpdate || shadowMap.autoUpdate, false, '影子圖不能被這裡弄髒'); assert(target.isWebGLRenderTarget); assert(light.layers.test(cam.layers));
      s.traverseVisible((o) => { if (o.isMesh && o.layers.test(cam.layers)) drawn.push(o); }); clock += 2;
    } };
  const warm = new Prewarm([root, null]); let frames = 0; const each = [];
  while (!warm.done && frames < 9) { warm.step(renderer, scene, { ms: 3, now: () => clock, each: (o) => each.push(o) }); frames++; assert.equal(target, 'screen'); }
  assert.deepEqual(drawn, [a, b, c]); assert.deepEqual(each, [a, b, c]); assert.equal(frames, 2, '分成好幾格，不是一次做完');
  assert.deepEqual([root.visible, sub.visible, a.visible, c.visible, b.frustumCulled, a.frustumCulled], [false, false, true, false, false, true]);
  assert.deepEqual([a.layers.mask, b.layers.mask, light.layers.mask], [1, 4, 1]); assert.deepEqual([shadowMap.autoUpdate, shadowMap.needsUpdate], [true, true]);
  assert(scene.background.isColor && scene.matrixWorldAutoUpdate); assert.equal(warm.step(renderer, scene), false);
});
