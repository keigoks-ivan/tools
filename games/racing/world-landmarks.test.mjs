import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TRACKS } from './track.mjs';
import { addLandmarks } from './world-landmarks.js';

const context = new Proxy({ measureText: text => ({ width: text.length * 10 }) },
  { get: (target, key) => target[key] || (() => {}) });
globalThis.document = { createElement: () => ({ getContext: () => context }) };

for (const [theme, minimum] of Object.entries({ costa: 100, alpine: 40, canyon: 8, grandprix: 7 })) {
  test(theme + ' architecture keeps foundations clear and batches distant facades', () => {
    const track = TRACKS[theme];
    for (const mobile of [true, false]) {
      const scene = new THREE.Scene();
      const { group } = addLandmarks({ scene, track, mobile, groundHeight: (x, z) => 20 + x * .03 + z * .02 });
      const sites = group.userData.buildings;
      assert.ok(sites.length >= minimum);
      for (const { x, z, yaw, w, d } of sites) {
        for (const dx of [-w / 2, 0, w / 2]) for (const dz of [-d / 2, 0, d / 2]) {
          const near = track.nearest(x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
            z + dz * Math.cos(yaw) - dx * Math.sin(yaw));
          assert.ok(near.distance > track.wallOffset + 1);
        }
      }
      assert.ok(group.children.length <= 16);
      let triangles = 0;
      for (const mesh of group.children) {
        for (const attribute of Object.values(mesh.geometry.attributes)) assert.ok(attribute.array.every(Number.isFinite));
        triangles += mesh.geometry.index.count / 3;
      }
      assert.ok(triangles < (mobile ? 95000 : 110000));
    }
  });
}
