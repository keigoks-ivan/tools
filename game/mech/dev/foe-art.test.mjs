// 新敵機造型：每一台的頂點都有限、法線是單位長、左右大致對稱、三角形與網格數守住上限，動作需要的欄位齊全
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Mech, initMechMaterials } from '../mechs.js';

const noop = () => {};
globalThis.document ||= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop: noop }), fillRect: noop, createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }), putImageData: noop }) }) };
initMechMaterials({ wearM: null });

for (const [style, scheme, cap] of [['grunt', 'grunt', 40000], ['grunt', 'brawler', 40000], ['grunt', 'ace', 42000], ['heavy', 'heavy', 54000]]) {
  test(`${scheme}：幾何乾淨、數量守住上限`, () => {
    const m = new Mech(style, scheme), box = new THREE.Box3(), v = new THREE.Vector3();
    let tris = 0;
    for (const mesh of m.meshes) {
      const { position, normal, restPos } = mesh.geometry.attributes;
      let bad = 0, soft = 0;
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i); if (!Number.isFinite(v.x + v.y + v.z)) bad++;
        if (Math.abs(v.fromBufferAttribute(normal, i).length() - 1) > .02) soft++;
        box.expandByPoint(v.fromBufferAttribute(restPos, i));
      }
      assert.equal(bad, 0, `${mesh.parent.name} 有壞掉的頂點 ${bad}`); assert.ok(soft < position.count * .01, `${mesh.parent.name} 法線長度不對 ${soft}`);
      tris += position.count / 3;
    }
    assert.ok(tris < cap, `三角形 ${tris}`); assert.ok(m.meshes.length <= 19, `網格 ${m.meshes.length}`);
    assert.ok(box.min.y > -.05 && box.min.y < .1, `腳底離地 ${box.min.y}`); assert.ok(box.max.y < 23, `高 ${box.max.y}`);
    assert.ok(Math.abs(box.min.x + box.max.x) < .6, '左右不對稱');
    for (const k of ['eye', 'weapon', 'muzzle', 'muzzleLocal', 'eyeRail']) assert.ok(m[k], k);
    assert.ok(m.handMeshes.L && m.handMeshes.R); assert.equal(m.flames.length, m.nozzles.length); assert.match(m.unit, /^\d\d$/);
  });
}
test('白隼、斑鳩、黑犬保留原本的機身', () => {
  for (const s of ['ally', 'hound']) { const m = new Mech('grunt', s); assert.equal(m.L.pelvis, 9.75); assert.equal(m.wings, null); }
});
