// 大量重複的街道物件（樹、車、路燈、路障）只送鏡頭附近的。索引不變：踩倒、撞飛照原本的編號改姿態
import * as THREE from 'three';

// 最低畫質時縮短的上限（lite-mode.mjs 設定）
export const reach = { near: Infinity, far: Infinity };
// near：近處範圍（公尺）；far：遠處用的簡化模型，畫到 range 為止，不投影子。沒有 far 就在 near 之外不畫
export function crowd(mesh, { near = 170, far = null, range = 1500 } = {}) {
  const n = mesh.count, pose = mesh.instanceMatrix.array.slice(), tint = mesh.instanceColor?.array.slice(), finish = mesh.geometry.attributes.instanceFinish, coat = finish?.array.slice(), slot = new Int32Array(n).fill(-1);
  const rest = far && new THREE.InstancedMesh(far, mesh.material, n);
  const wide = Math.max(...Array.from({ length: Math.min(n, 60) }, (_, i) => Math.hypot(pose[i * 16], pose[i * 16 + 1], pose[i * 16 + 2]))) * (mesh.geometry.boundingSphere ?? (mesh.geometry.computeBoundingSphere(), mesh.geometry.boundingSphere)).radius * 1.6;
  if (rest) {
    rest.name = (mesh.name || 'street') + '-far'; rest.receiveShadow = true; rest.userData.noAO = true; rest.count = 0; rest.boundingSphere = new THREE.Sphere();
    if (tint) rest.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.add(rest);
  }
  mesh.boundingSphere = new THREE.Sphere();
  mesh.setMatrixAt = (i, m) => { m.toArray(pose, i * 16); if (slot[i] >= 0) m.toArray(mesh.instanceMatrix.array, slot[i] * 16); };
  mesh.getMatrixAt = (i, m) => m.fromArray(pose, i * 16);
  if (tint) { mesh.setColorAt = (i, c) => { c.toArray(tint, i * 3); if (slot[i] >= 0) c.toArray(mesh.instanceColor.array, slot[i] * 3); }; mesh.getColorAt = (i, c) => c.fromArray(tint, i * 3); }
  const put = (to, k, i) => {
    to.instanceMatrix.array.set(pose.subarray(i * 16, i * 16 + 16), k * 16);
    if (tint) to.instanceColor.array.set(tint.subarray(i * 3, i * 3 + 3), k * 3);
  };
  const send = (at, k, size) => { if (!at) return; at.clearUpdateRanges(); at.addUpdateRange(0, Math.max(1, k) * size); at.needsUpdate = true; };
  mesh.userData.crowd = {
    total: n,
    burn(i) { if (!coat) return; coat[i] = 0; if (slot[i] >= 0) { finish.setX(slot[i], 0); finish.needsUpdate = true; } },
    pick(p) {
      const N = Math.min(near, reach.near), R = Math.min(range, reach.far); let a = 0, b = 0; const box = new THREE.Box3(), v = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        const x = pose[i * 16 + 12] - p.x, z = pose[i * 16 + 14] - p.z, d = x * x + z * z; slot[i] = -1;
        if (d < N * N) { put(mesh, a, i); if (coat) finish.array[a] = coat[i]; slot[i] = a++; }
        else if (rest && d < R * R) { put(rest, b++, i); box.expandByPoint(v.fromArray(pose, i * 16 + 12)); }
      }
      mesh.count = a; mesh.boundingSphere.center.set(p.x, p.y, p.z); mesh.boundingSphere.radius = near + wide + 200;
      send(mesh.instanceMatrix, a, 16); send(mesh.instanceColor, a, 3); send(finish, a, 1);
      if (rest) { rest.count = b; if (b) { box.getBoundingSphere(rest.boundingSphere); rest.boundingSphere.radius += wide; } send(rest.instanceMatrix, b, 16); send(rest.instanceColor, b, 3); }
    },
  };
  return mesh;
}
