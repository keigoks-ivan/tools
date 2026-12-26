// 街道物件：路燈、棄車、行道樹、瓦礫。長街與各戶外關的街區附屬區共用；都能踩倒、撞飛（world.trample）
import * as THREE from 'three';

// list：[x, z, 朝向]
export function lampRow(world, { lampGeometry }, put) {
  const scene = world.scene, dummy = new THREE.Object3D();
  const lampMesh = new THREE.InstancedMesh(lampGeometry(), new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: .6, metalness: .6 }), put.length);
  const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(.45, .08, .8).translate(0, 9.68, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 2.4, .9) }), put.length);
  put.forEach(([x, z, ry], i) => {
    const y = world.terrain.height(x, z); dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
    lampMesh.setMatrixAt(i, dummy.matrix); bulbs.setMatrixAt(i, dummy.matrix);
    world.trample.push({ mesh: [lampMesh, bulbs], i, x, z, y, ry, r: 1.2, kind: 'lamp', down: 0 });
  });
  lampMesh.castShadow = true; scene.add(lampMesh, bulbs);
}

// cars：[x, z, 朝向, 顏色, 是否燒毀]
export function parkedCars(world, { carGeometry }, cars) {
  const scene = world.scene, dummy = new THREE.Object3D();
  const carMat = world.carMeshes[0].material;
  for (let variant = 0; variant < 3; variant++) {
    const group = cars.filter((c, i) => i % 3 === variant); if (!group.length) continue;
    const geometry = carGeometry(variant).clone();
    geometry.setAttribute('instanceFinish', new THREE.InstancedBufferAttribute(new Float32Array(group.map((c) => c[4] ? 0 : 1)), 1));
    const m = new THREE.InstancedMesh(geometry, carMat, group.length);
    group.forEach(([x, z, a, c, burnt], i) => {
      dummy.position.set(x, world.terrain.height(x, z), z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, new THREE.Color(...c));
      world.trample.push({ mesh: [m], i, x, z, y: world.terrain.height(x, z), ry: a, r: 2.6, kind: 'car', variant, burnt, down: 0 });
    });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  }
}

// trees：[x, z, 大小, 樹種 0～3]
export function plantTrees(world, kit, trees, r) {
  const scene = world.scene, dummy = new THREE.Object3D();
  const { trees: foliage, treeGeometry, treeTint } = kit;
  return [0, 1, 2, 3].map((variant) => {
    const set = trees.filter((t) => t[3] === variant), m = new THREE.InstancedMesh(treeGeometry(variant), foliage.material, set.length);
    m.castShadow = m.receiveShadow = true; m.customDepthMaterial = foliage.depth; m.userData.noAO = true;
    set.forEach(([x, z, s], i) => {
      const ry = r() * 6.28, sy = s * (.85 + r() * .4);
      const y = world.terrain.height(x, z) - .2; dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(s, sy, s); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, treeTint(x, z).multiplyScalar(.75 + r() * .4));
      world.trample.push({ mesh: [m], i, x, z, ry, r: 1.5, kind: 'tree', down: 0, s, y, sy });
    });
    m.computeBoundingSphere(); scene.add(m); return m;
  });
}

// 瓦礫與屋頂障礙燈；回傳障礙燈網格
export function scatterRubble(world, r) {
  const scene = world.scene, dummy = new THREE.Object3D(); let beacon = null;
  const rs = world.rubbleSites || [], rub = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), world.mound.material, rs.length * 3);
  rs.forEach(([x, z, s], i) => { for (let k = 0; k < 3; k++) {
    dummy.position.set(x + (r() - .5) * s, world.terrain.height(x, z) + s * .15, z + (r() - .5) * s); dummy.rotation.set(r() * 3, r() * 3, r() * 3);
    dummy.scale.set(s * (.6 + r() * .6), s * (.25 + r() * .3), s * (.6 + r() * .6)); dummy.updateMatrix(); rub.setMatrixAt(i * 3 + k, dummy.matrix);
  } });
  rub.castShadow = rub.receiveShadow = true; scene.add(rub);
  if (world.lampSites.length) {
    const m = beacon = new THREE.InstancedMesh(new THREE.SphereGeometry(.6, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, .6, .4) }), world.lampSites.length);
    world.lampSites.forEach((p, i) => { dummy.position.copy(p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
    scene.add(m);
  }
  return beacon;
}

const CONTAINERS = [[.42, .16, .10], [.13, .24, .38], [.20, .32, .18], [.50, .49, .45], [.50, .26, .09], [.16, .33, .33]];
// 貨櫃堆場：填滿一個街廓。skip(x,z)＝這格留空
export function containerYard(bl, r, box, block, skip) {
  for (let a = bl.lx0 + 8; a < bl.lx1 - 8; a += 14) for (let b = bl.lz0 + 5; b < bl.lz1 - 4; b += 9) {
    if (r() < .35 || skip(a, b)) continue;
    const n = 1 + ((r() * 3.4) | 0);
    for (let k = 0; k < n; k++) {
      const c = CONTAINERS[(r() * 6) | 0], j = (r() - .5) * .5;
      box(a + j, 1.3 + k * 2.6, b, 12.1, 2.56, 2.44, [...c, r() * .3, 2]); box(a + j, 1.3 + k * 2.6, b, 12.2, 2.2, .1, [c[0] * .5, c[1] * .5, c[2] * .5, 0, 2]);
      for (const s of [-1, 1]) box(a + j + s * 6.08, 1.3 + k * 2.6, b, .06, 2.3, 2.2, [c[0] * .75, c[1] * .75, c[2] * .75, 0, 2]);
    }
    block(a - 6.2, a + 6.2, b - 1.25, b + 1.25, n * 2.6);
  }
}
