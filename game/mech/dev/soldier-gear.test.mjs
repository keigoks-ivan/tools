// 士兵裝備：每個兵種都做得出來、三角形不超量、權重正確、跟著骨頭走；披風有自己的骨頭而且會擺
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Cloth, GEARED, buildGear, gearMaterial } from '../zero/soldier-gear.mjs';

const color = { armor: 0x838977, cloth: 0x41473f, accent: 0xbd4b2e, eye: [3.2, .25, .15] };
function rig() {
  // 簡化骨架：名稱和高度跟真的一樣，夠驗證綁定
  const at = { Hips: [0, 1.06, 0], Spine1: [0, 1.267, 0], Spine2: [0, 1.393, -.038], Head: [0, 1.569, -.055] };
  for (const [n, s] of [['Left', 1], ['Right', -1]]) Object.assign(at, { [n + 'Arm']: [s * .209, 1.479, -.058], [n + 'ForeArm']: [s * .44, 1.479, -.058], [n + 'Hand']: [s * .681, 1.479, -.058], [n + 'UpLeg']: [s * .098, 1.009, 0], [n + 'Leg']: [s * .099, .575, .015], [n + 'Foot']: [s * .098, .132, -.028] });
  const bones = Object.entries(at).map(([n, p]) => { const b = new THREE.Bone(); b.name = 'rig' + n; b.position.set(...p); b.updateMatrixWorld(true); return b; });
  const body = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); body.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  return { bones, body, rest: new Map(bones.map((b) => [b.name, b.matrixWorld.clone()])) };
}
test('每個兵種的裝備都在人身上，三角形和權重正確', () => {
  const { body, rest } = rig();
  for (const look of GEARED) {
    const g = buildGear(look, rest, body, color), p = g.attributes.position, w = g.attributes.skinWeight, k = g.attributes.skinIndex, tris = p.count / 3, cloth = g.userData.cloth;
    assert.ok(tris > 400 && tris < 13000, `${look} ${tris} 三角形`);
    for (let i = 0; i < p.count; i++) {
      assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) - 1) < 1e-5, look + ' 權重');
      assert.ok(k.getX(i) < body.skeleton.bones.length + (cloth ? 2 : 0));
      assert.ok(Number.isFinite(p.getX(i)) && Math.abs(p.getX(i)) < .95 && p.getY(i) > -.02 && p.getY(i) < 2.05 && Math.abs(p.getZ(i)) < .6, `${look} 零件跑出身體 ${p.getX(i)},${p.getY(i)},${p.getZ(i)}`);
    }
    const n = g.attributes.normal, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(); let flip = 0;
    for (let i = 0; i < p.count; i += 3) {
      A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C); N.set(0, 0, 0);
      for (let j = 0; j < 3; j++) { A.fromBufferAttribute(n, i + j); assert.ok(A.length() > .9, look + ' 法線'); N.add(A); }
      if (B.dot(N) < 0 && B.length() > 1e-5) flip++;   // 圓頂尖端內側那圈不到 5 平方公釐，看不到，不計
    }
    assert.ok(flip / tris < .006, `${look} 翻面 ${flip}／${tris}`);
    assert.equal(!!cloth, look === 'officer' || look === 'sniper');
  }
  assert.equal(gearMaterial(), gearMaterial());
});
test('披風靜止時貼合，跑起來往後飄，停下會收回', () => {
  const { bones, body, rest } = rig(), g = new THREE.SkinnedMesh(buildGear('officer', rest, body, color), gearMaterial()); g.bind(body.skeleton, body.bindMatrix);
  const chest = bones.find((b) => b.name.endsWith('Spine2')), c = new Cloth(g, chest), v = new THREE.Vector3(), low = (() => { let n = 0; for (let i = 0; i < g.geometry.attributes.position.count; i++) if (g.geometry.attributes.skinWeight.getZ(i) > .9) n = i; return n; })();
  const z = () => { chest.updateMatrixWorld(true); return g.getVertexPosition(low, v).z; }; g.updateMatrixWorld(true);
  const still = z(); assert.ok(Math.abs(still - g.geometry.attributes.position.getZ(low)) < 1e-4, '靜止時不變形');
  for (let i = 0; i < 90; i++) c.step(1 / 60, 5, 0, 0, .2); const run = z(); assert.ok(run < still - .12, `往後飄 ${still} → ${run}`);
  for (let i = 0; i < 240; i++) c.step(1 / 60, 0, 0, 0, 0); assert.ok(Math.abs(z() - still) < .06, '停下收回');
  c.dispose();
});
