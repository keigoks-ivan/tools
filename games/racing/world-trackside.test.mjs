import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TRACKS } from './track.mjs';
import { defaultSeason } from './seasons.mjs';
import { addCircuit } from './world-circuit.js';
import { ROUTE_SCENERY, crossingSites, addTrackside } from './world-trackside.js';

const context = new Proxy({
  createRadialGradient: () => ({ addColorStop() {} }),
  createLinearGradient: () => ({ addColorStop() {} }),
  measureText: text => ({ width: text.length * 10 }),
}, { get: (target, key) => target[key] || (() => {}) });
globalThis.document = { createElement: () => ({ getContext: () => context }) };

test('every circuit has a distinct layout of crossings that survives junction and bend checks', () => {
  assert.deepEqual(Object.keys(ROUTE_SCENERY).sort(), Object.keys(TRACKS).sort());
  const layouts = new Set();
  for (const track of Object.values(TRACKS)) {
    const { spans } = ROUTE_SCENERY[track.id];
    assert.ok(track.layoutVersion > 1);
    assert.ok(spans.length >= 2);
    const sites = crossingSites(track);
    assert.deepEqual(sites.map(s => s.kind), spans.map(([kind]) => kind), track.id);
    sites.forEach(({ p }, i) => assert.ok(Math.abs(p.s - spans[i][1]*track.length) <= 41.01));
    layouts.add(JSON.stringify(spans));
  }
  assert.equal(layouts.size, Object.keys(TRACKS).length);
});

function checkClearance(track, mesh) {
  const q = new THREE.Vector3(), m = new THREE.Matrix4();
  function check() {
    const near = track.nearest(q.x, q.z);
    if (q.y - near.y > 4.6 || q.y - near.y < -.5) return;
    assert.ok(near.distance > track.wallOffset + .2,
      `${track.id}: ${mesh.name} at ${near.s.toFixed(1)} m, offset ${near.distance.toFixed(2)} m`);
  }
  if (!mesh.isInstancedMesh) {
    const vertices = mesh.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) { q.fromBufferAttribute(vertices,i); check(); }
    return;
  }
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i,m);
    q.setFromMatrixPosition(m); check();
    if (mesh.geometry.type === 'BoxGeometry') {
      for (const x of [-.5,.5]) for (const y of [-.5,.5]) for (const z of [-.5,.5]) {
        q.set(x,y,z).applyMatrix4(m); check();
      }
    } else if (mesh.geometry.type === 'CylinderGeometry') {
      for (const y of [-.5,.5]) { q.set(0,y,0).applyMatrix4(m); check(); }
    }
  }
}

for (const track of Object.values(TRACKS)) {
  test(`${track.id}: trackside clearances, UVs, shadows and draw budget`, () => {
    for (const mobile of [false,true]) {
      const scene = new THREE.Scene();
      const road = new THREE.MeshStandardMaterial();
      const plane = new THREE.PlaneGeometry(8,8).rotateX(-Math.PI/2);
      scene.add(new THREE.Mesh(plane,road));
      const materials = { road, trees: track.id === 'canyon' ? null : new THREE.Texture() };
      const view = addTrackside({ scene, track, mobile, season:defaultSeason(track), materials,
        groundHeight:(x,z) => track.nearest(x,z).y - .35 });
      assert.equal(road.aoMap.channel,1);
      assert.equal(plane.attributes.uv1.count,plane.attributes.position.count);
      assert.ok(view.group.children.length <= 7);
      let triangles = 0;
      for (const mesh of view.group.children) {
        const geo = mesh.geometry;
        const faces = (geo.index || geo.attributes.position).count / 3;
        triangles += faces * (mesh.isInstancedMesh ? mesh.count : 1);
        for (const attr of Object.values(geo.attributes)) assert.ok(attr.array.every(Number.isFinite));
        if (mesh.isInstancedMesh) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
        if (mesh.material.map === materials.trees && materials.trees) {
          assert.ok(geo.attributes.uv.array.every(u => u > 0 && u < 1));
        }
        checkClearance(track,mesh);
      }
      assert.ok(triangles < (mobile ? 65000 : 130000), `${triangles} added triangles`);
      if (track.id === 'alpine') {
        const cabins = scene.getObjectByName('Aerial tramway cabins');
        const start = cabins.instanceMatrix.array.slice();
        view.update(7);
        assert.notDeepEqual(cabins.instanceMatrix.array,start);
        checkClearance(track,cabins);
        view.update(0);
        assert.deepEqual(cabins.instanceMatrix.array,start);
      }
      view.setQuality('low');
      assert.ok(view.group.children.every(mesh => !mesh.castShadow));
      view.setQuality('high');
      assert.ok(view.group.children.every(mesh => mesh.castShadow));
      if (!['costa','canyon','alpine'].includes(track.id)) {
        addCircuit({ scene, track, mobile, crowd:new THREE.Texture(), crossings:view.sites });
        const crowd = scene.getObjectByName('Trackside spectators');
        assert.ok(crowd.geometry.attributes.position.count > 0);
        assert.ok(crowd.geometry.attributes.uv.array.every(u => u > 0 && u < 1));
        checkClearance(track,crowd);
      }
    }
  });
}
