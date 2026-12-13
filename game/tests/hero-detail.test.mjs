import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { createHeroFace } from '../3d-next/hero-face.js';
import { createHairKit } from '../3d-next/hero-hair.js';
import { HEROES } from '../3d-next/heroes.js';

// Read the production morph order and defaults without decoding any textures.
const bytes = await readFile(new URL('../assets/heroes/swordswoman-v4.glb', import.meta.url));
const glb = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
const face = glb.meshes.find(mesh => mesh.extras?.targetNames?.includes('Fcl_EYE_Close'));
const dictionary = Object.fromEntries(face.extras.targetNames.map((name, i) => [name, i]));
function actor() {
  const meshes = face.primitives.map(p => ({
    material: new T.MeshStandardMaterial({ name: glb.materials[p.material].name }),
    morphTargetDictionary: dictionary,
    morphTargetInfluences: [...face.weights],
  }));
  const kit = createHeroFace(T, meshes);
  const weight = name => meshes[0].morphTargetInfluences[dictionary[name]];
  return { meshes, kit, weight };
}

test('the whole face blinks together and transitions between combat, pain and victory', () => {
  const { meshes, kit, weight } = actor();
  const focus = new Set();
  for (const id of Object.keys(HEROES)) {
    kit.apply(id);
    const initial = [...meshes[0].morphTargetInfluences];
    const rest = weight('Fcl_BRW_Angry');
    focus.add(rest);
    let blink = 0;
    for (let i=0; i<300; i++) {
      kit.update(null,1/60);
      blink = Math.max(blink,weight('Fcl_EYE_Close'));
      for (const mesh of meshes) assert.equal(mesh.morphTargetInfluences[dictionary.Fcl_EYE_Close], weight('Fcl_EYE_Close'));
    }
    assert.ok(blink > .95);
    kit.update({ action: 'special', actionTime: .01 },.3);
    assert.ok(weight('Fcl_BRW_Angry') > rest);
    assert.ok(weight('Fcl_MTH_A') > .4);
    kit.update({ action: 'hurt' },.2);
    assert.ok(weight('Fcl_BRW_Sorrow') > .5);
    kit.update({ action: 'dead' },.4);
    assert.ok(weight('Fcl_EYE_Close') > .99);
    kit.update({ action: 'win' },.4);
    assert.ok(weight('Fcl_MTH_Fun') > .75);
    kit.apply(id);
    for (const mesh of meshes) assert.deepEqual(mesh.morphTargetInfluences, initial);
  }
  assert.equal(focus.size, 4);
});

test('iris tint stays per-actor across reselects and shared shader programs', () => {
  const a = actor(), b = actor();
  const uniforms = actor => {
    const shader = { vertexShader: '', fragmentShader: '', uniforms: {} };
    actor.meshes.find(m => m.material.name.includes('EyeIris')).material.onBeforeCompile(shader);
    return shader.uniforms;
  };
  const first = uniforms(a), second = uniforms(b);
  const colors = new Set();
  b.kit.apply('azure');
  const blue = second.uIris.value.getHex();
  for (const id of Object.keys(HEROES)) {
    a.kit.apply(id);
    colors.add(first.uIris.value.getHex());
    assert.equal(second.uIris.value.getHex(),blue);
  }
  assert.equal(colors.size,4);
});

test('hair stays in four indexed draws per hero with a shared strand map', () => {
  const source = new T.SkinnedMesh(), head = new T.Bone();
  head.name = 'J_Bip_C_Head';
  source.bind(new T.Skeleton([new T.Bone(),head]));
  const map = new T.Texture();
  for (const id of Object.keys(HEROES)) {
    const kit = createHairKit(T,source,id,map);
    assert.equal(kit.children.length,4);
    for (const mesh of kit.children) {
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
      assert.ok(mesh.geometry.index);
      if (mesh.name.includes('locks')) assert.equal(mesh.material.map,map);
      assert.ok(position.array.every(Number.isFinite));
      for (let i = 0; i < position.count; i += 17) {
        assert.equal(skinIndex.getX(i),1);
        assert.equal(skinWeight.getX(i),1);
      }
    }
  }
});
