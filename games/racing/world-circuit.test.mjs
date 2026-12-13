import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TRACKS } from './track.mjs';
import { addCircuit, cornerZones } from './world-circuit.js';
import { addCityRoofs } from './world-city-roofs.js';
import { CITY_THEMES, CITY_STREET_PROFILES, cityGroundLevel } from './world-cities.js';

const context = new Proxy({}, { get: () => () => {} });
globalThis.document = { createElement: () => ({ getContext: () => context }) };

test('circuit markers follow local corners and starting lights change from red to green', () => {
  for (const track of Object.values(TRACKS)) {
    const scene = new THREE.Scene(), setLights = addCircuit({scene,track,mobile:true});
    const corners = cornerZones(track);
    assert.ok(corners.length>=3);
    for (let i=1;i<corners.length;i++) assert.ok(corners[i].s - corners[i-1].s > 124);
    const group = scene.getObjectByName('Race control');
    assert.ok(group.children.length<=4);
    const signals = group.children.find(m => m.isInstancedMesh && m.count === 5);
    const color = new THREE.Color();
    setLights({countdown:.25,time:0}); signals.getColorAt(4,color);
    assert.ok(color.r > .9 && color.g < .1);
    setLights({countdown:0,time:.3}); signals.getColorAt(4,color);
    assert.ok(color.g > .9 && color.r < .1);
    setLights(null); signals.getColorAt(4,color);
    assert.ok(color.r < .1 && color.g < .1);
    for (const mesh of group.children) {
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
      if (mesh.isInstancedMesh) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
      mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose(); mesh.dispose?.();
    }
  }
});

test('the outer skyline stays on land and out of city driving corridors', () => {
  for (const city of CITY_THEMES) {
    const scene = new THREE.Scene(), track = TRACKS[city];
    addCityRoofs(scene,track,{buildings:[],streetProfile:CITY_STREET_PROFILES[city]},cityGroundLevel,()=>0,true);
    const mesh = scene.getObjectByName('Outer districts');
    const sites = new Set();
    assert.ok(mesh.count>0);
    const matrix = new THREE.Matrix4(), p = new THREE.Vector3();
    for (let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,matrix); p.setFromMatrixPosition(matrix);
      sites.add(p.x+','+p.z);
      assert.ok(cityGroundLevel(city,p.x,p.z)>=4);
      assert.ok(Math.hypot(p.x,p.z)>790);
    }
    assert.ok(sites.size<=82 && mesh.count<=2*sites.size, 'one site can have a set-back upper storey');
    for (const m of scene.children) { m.dispose(); m.geometry.dispose(); m.material.dispose(); }
  }
});
