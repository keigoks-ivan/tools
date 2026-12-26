import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SpeedWatch, nextLevel, builtInGPU, LOWEST } from '../auto-quality.mjs';
import { LiteMode, lighter } from '../lite-mode.mjs';

const play = (w, fps, seconds, from = 0) => { let t = from, hit = null; for (; t < from + seconds * 1000 && hit === null; t += 1000 / fps) hit = w.frame(t); return { hit, t }; };
test('smooth, capped and briefly stuttering play never lowers quality', () => {
  for (const fps of [30, 48, 60]) assert.equal(play(new SpeedWatch(), fps, 60).hit, null, fps + ' fps');
  const w = new SpeedWatch(); let t = 0;
  for (let i = 0; i < 3600; i++) { t += i % 90 === 0 ? 400 : 1000 / 60; assert.equal(w.frame(t), null); }   // 每秒多卡一下，平均仍有四十幾格
});
test('sustained slow play is reported once warm-up and two spans have passed, tab switches restart it', () => {
  const { hit, t } = play(new SpeedWatch(), 8, 60); assert.ok(hit > 7 && hit < 9 && t > 6000 && t < 9000);
  const w = new SpeedWatch(); play(w, 8, 6); assert.equal(w.frame(90000), null); assert.equal(play(w, 8, 6, 90100).hit, null);
});
test('occasional second-long stalls on a very slow computer do not postpone the decision', () => {
  const w = new SpeedWatch(); let t = 0, hit = null; for (let i = 0; i < 60 && hit === null; i++) hit = w.frame(t += i % 7 === 3 ? 1600 : 280);
  assert.ok(hit > 1 && hit < 4 && t < 14000);
  const q = new SpeedWatch(); t = 0; hit = null; for (let i = 0; i < 90 && hit === null; i++) hit = q.frame(t += i % 17 === 0 ? 4400 : 17);   // 連送一批再停四秒
  assert.ok(hit < 14 && t < 20000);
  const s = new SpeedWatch(); t = 0; for (let i = 0; i < 4000; i++) assert.equal(s.frame(t += i % 400 === 0 ? 2500 : 17), null);
});
test('compiling and uploading after a stage loads does not count as slow, but a slow computer is still caught', () => {
  const w = new SpeedWatch(); let t = 0;   // 快的電腦：進關時每 1.5 秒停一次，停完 60 格
  for (let i = 0; i < 14; i++) for (let k = 0; k < 6; k++) assert.equal(w.frame(t += k ? 60 : 1500, 100 + i), null);
  for (let i = 0; i < 1200; i++) assert.equal(w.frame(t += 17, 200), null);
  const s = new SpeedWatch(); let hit = null; t = 0;
  for (let i = 0; i < 400 && hit === null; i++) hit = s.frame(t += 200, 100 + Math.min(i, 20)); assert.ok(hit > 4 && hit < 6 && t < 16000);
  const n = new SpeedWatch(); hit = null; t = 0;   // 一直有新東西也不會永遠不判斷
  for (let i = 0; i < 400 && hit === null; i++) hit = n.frame(t += 200, 100 + i); assert.ok(hit > 4 && t < 52000);
});
test('levels only go down, straight to the lightest when hopeless', () => {
  assert.equal(nextLevel(2, 20), 1); assert.equal(nextLevel(0, 20), -1); assert.equal(nextLevel(2, 5), -1); assert.equal(nextLevel(-1, 5), -2); assert.equal(nextLevel(LOWEST, 5), LOWEST);
});
test('the graphics-card tip is only for built-in chips on Windows', () => {
  const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
  assert.ok(builtInGPU('ANGLE (Intel, Intel(R) UHD Graphics (0x00004626) Direct3D11', win));
  assert.ok(builtInGPU('ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11', win));
  for (const r of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU Direct3D11', 'ANGLE (AMD, AMD Radeon RX 7600 Direct3D11', 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics']) assert.ok(!builtInGPU(r, win), r);
  assert.ok(!builtInGPU('ANGLE (Apple, ANGLE Metal Renderer: Apple M2', mac)); assert.ok(!builtInGPU('Intel Iris', mac));
});
test('merged index keeps shape, drops triangles and never touches the original geometry', () => {
  const g = new THREE.SphereGeometry(2, 96, 64), before = g.index.array.slice(), l = lighter(g, .3);
  assert.notEqual(l, g); assert.ok(l.index.count < g.index.count * .4 && l.index.count > 300);
  assert.equal(l.attributes.position, g.attributes.position); assert.deepEqual(g.index.array, before); assert.equal(lighter(g, .3), l);
  const box = new THREE.BoxGeometry(4, 4, 4); assert.equal(lighter(box, .3), box);
});
test('the lightest level hides far scenery only and restores everything', () => {
  const s = new THREE.Scene(), mat = new THREE.MeshBasicMaterial(), at = (z, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 9), mat); m.position.z = z; m.name = name; s.add(m); m.updateMatrixWorld(); return m; };
  s.fog = new THREE.FogExp2(0, .0002); const near = at(50), far = at(2000), foe = at(1500), sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 16, 8), mat); s.add(sky);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; const lite = new LiteMode(s, { alive: () => [foe] });
  lite.set(true, sun); lite.update(new THREE.Vector3());
  assert.equal(far.layers.mask, 0); for (const o of [near, foe, sky]) assert.equal(o.layers.mask, 1); assert.ok(far.visible && !sun.castShadow && s.fog.density > .0002);
  lite.n = 0; lite.update(new THREE.Vector3(0, 0, 1900)); assert.equal(far.layers.mask, 1);
  lite.n = 0; lite.update(new THREE.Vector3()); lite.set(false, sun);
  assert.ok(far.layers.mask === 1 && sun.castShadow && s.fog.density === .0002);
});
