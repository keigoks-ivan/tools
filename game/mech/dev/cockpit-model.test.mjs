import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { AirframeScan, glassMaterial, glassPane, GroundMap, PART_KEYS } from '../cockpit-model.mjs';

function glb(name) {
  const d = readFileSync(new URL(`../assets/cockpit-${name}.glb`, import.meta.url)), n = d.readUInt32LE(12);
  return { size: d.length, doc: JSON.parse(d.subarray(20, 20 + n).toString()) };
}
test('座艙模型的零件齊全、縮放一致、檔案與面數在上限內', () => {
  const want = { cabin: ['dash', 'pane', 'arm', 'console'], hands: ['hand', 'grip', 'boot'], frame: ['bow', 'over', 'mfd'] };
  let bytes = 0;
  for (const [name, groups] of Object.entries(want)) {
    const { size, doc } = glb(name), names = doc.nodes.filter((o) => o.mesh !== undefined).map((o) => o.name);
    bytes += size;
    for (const g of groups) assert(names.includes(g + '__baked'), g + ' 缺少本體');
    for (const o of doc.nodes) if (o.mesh !== undefined) {
      assert(o.scale && o.scale.every((v) => v === o.scale[0]), o.name + ' 的縮放必須等比，法線才正確');
      assert(/__(baked|glow|mark|glass)$/.test(o.name), o.name);
      for (const p of doc.meshes[o.mesh].primitives) if (o.name.endsWith('__baked')) assert('COLOR_0' in p.attributes && 'TEXCOORD_0' in p.attributes, o.name + ' 缺漆色遮罩或貼圖座標');
    }
    const tris = doc.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + doc.accessors[p.indices].count / 3, 0);
    assert(tris < 90000, name + ' ' + tris);
  }
  assert(bytes <= 8 * 1024 * 1024, bytes);
});
test('玻璃面板在投影頁後面，法線朝向駕駛員，左右對稱', () => {
  const m = glassMaterial(0x65dfff), a = glassPane(1, [31.6, 50.2, -20.4, 17.4], m), b = glassPane(-1, [31.6, 50.2, -20.4, 17.4], m);
  const p = a.geometry.attributes.position, q = b.geometry.attributes.position, n = a.geometry.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); w.fromBufferAttribute(n, i);
    assert(v.length() > 1.01 && v.length() < 1.03); assert(w.dot(v) < 0);
    assert(Math.abs(p.getX(i) + q.getX(i)) < 1e-6 && Math.abs(p.getY(i) - q.getY(i)) < 1e-6);
  }
  assert.equal(m.depthWrite, false);
});
function fakeCanvas() {
  const calls = [];
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({ calls }, {
    get: (o, k) => k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : (...a) => calls.push([k, ...a]), set: () => true }) }) };
  return calls;
}
test('機體全像依部位上色，沒拍完之前不畫', () => {
  fakeCanvas();
  const scan = new AirframeScan({ bones: {}, root: new THREE.Group() }, 4, 4, 1);
  assert.equal(scan.draw([], 0), null);
  scan.views.push({ shade: new Uint8Array(16).fill(255), part: Uint8Array.from({ length: 16 }, (_, i) => i % 7) });
  scan.draw(PART_KEYS.map((_, i) => [i * 10, 0, 0]), 0);
  assert.equal(scan.img.data[3], 0); assert(scan.img.data[4 * 6] > scan.img.data[4 * 2]); assert(scan.ready);
});
test('雷達底圖只畫夠高的建物，離開 130 公尺才重畫', () => {
  const calls = fakeCanvas(), map = new GroundMap(100, 1000);
  let reads = 0;
  const world = { battlefield: 'x', height: () => 0, nearBoxes: (x, z, r, out) => { reads++; out.push({ x0: 0, x1: 60, z0: 0, z1: 60, top: 40 }, { x0: 90, x1: 160, z0: 0, z1: 60, top: 1 }); return out; } };
  map.update(world, 0, 0, '#fff'); assert.equal(calls.filter((c) => c[0] === 'fillRect').length, 3);
  map.update(world, 100, 0, '#fff'); assert.equal(reads, 1);
  map.update(world, 140, 0, '#fff'); assert.equal(reads, 2);
});
