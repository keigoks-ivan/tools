import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { createHeroFace } from '../3d-next/hero-face.js';
import { HEROES } from '../3d-next/heroes.js';

test('skin, mouth and eyes share the selected facial sculpt after expression morphs and before skinning', async () => {
  const bytes = await readFile(new URL('../assets/heroes/swordswoman-v4.glb', import.meta.url));
  const glb = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  const face = glb.meshes.find(m => m.extras?.targetNames?.includes('Fcl_EYE_Close'));
  const dictionary = Object.fromEntries(face.extras.targetNames.map((name,i) => [name,i]));
  const meshes = face.primitives.map(p => {
    const name = glb.materials[p.material].name;
    const material = name.includes('Face_00_SKIN') ? new T.MeshStandardMaterial({ name: 'Atelier face skin' }) : new T.MeshToonMaterial({ name });
    return { material, morphTargetInfluences: [...face.weights], morphTargetDictionary: dictionary };
  });
  const kit = createHeroFace(T, meshes);
  const shaders = meshes.map(({ material }) => {
    const shader = { ...(material.isMeshToonMaterial ? T.ShaderLib.toon : T.ShaderLib.standard), uniforms: {} };
    material.onBeforeCompile(shader);
    const vertex = shader.vertexShader;
    assert.ok(vertex.indexOf('#include <morphtarget_vertex>') < vertex.indexOf('uShape.x'));
    assert.ok(vertex.indexOf('uShape.x') < vertex.indexOf('#include <skinning_vertex>'));
    return shader;
  });
  for (const key of ['uShape','uNose','uPlanes']) {
    const profiles = new Set();
    for (const id of Object.keys(HEROES)) {
      kit.apply(id);
      const sculpt = shaders[0].uniforms[key].value;
      const rest = sculpt.toArray();
      assert.ok(rest.every(Number.isFinite));
      profiles.add(rest.join(','));
      for (const shader of shaders) assert.equal(shader.uniforms[key].value, sculpt);
      kit.update({action:'dead'},.6);
      for (const mesh of meshes) {
        assert.ok(mesh.morphTargetInfluences[dictionary.Fcl_MTH_A] < .01);
        assert.ok(mesh.morphTargetInfluences[dictionary.Fcl_EYE_Close] > .99);
      }
      assert.deepEqual(sculpt.toArray(), rest);
    }
    assert.equal(profiles.size, 4, key);
  }
  // Mouth interior, lips and cheeks must ease together when the player
  // changes expression, and a hero swap must clear the last battle cry.
  const iris = shaders.find(s => s.uniforms.uIris).uniforms.uIris;
  const colors = { violet: 0x8752be, azure: 0x397bad, amber: 0xba5a16, jade: 0x137e68 };
  const weight = (mesh, name) => mesh.morphTargetInfluences[dictionary[name]];
  for (const id of Object.keys(HEROES)) {
    kit.apply(id);
    assert.equal(iris.value.getHex(), colors[id]);
    const rest = weight(meshes[0], 'Fcl_MTH_Fun');
    for (const action of ['win', 'special', 'hurt', 'dead']) {
      kit.update({ action, actionTime: 0 }, .4);
      const smile = weight(meshes[0], 'Fcl_MTH_Fun');
      const voice = weight(meshes[0], 'Fcl_MTH_A');
      if (action === 'win') assert.ok(smile > rest);
      if (action === 'special') assert.ok(voice > .4);
      for (const mesh of meshes) {
        assert.equal(weight(mesh, 'Fcl_MTH_A'), voice);
        assert.equal(weight(mesh, 'Fcl_MTH_Fun'), smile);
      }
    }
    kit.apply(id);
    for (const mesh of meshes) {
      assert.equal(weight(mesh, 'Fcl_MTH_A'), 0);
      assert.equal(weight(mesh, 'Fcl_MTH_Fun'), rest);
    }
  }
});
