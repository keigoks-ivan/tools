import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createHeroEquipment } from '../3d-next/hero-equipment.js';
import { HEROES } from '../3d-next/heroes.js';

async function actor() {
  globalThis.ProgressEvent ??= class { constructor(type, init) { Object.assign(this, { type }, init); } };
  const bytes = await readFile(new URL('../assets/heroes/swordswoman-v4.glb', import.meta.url));
  const size = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + size));
  json.images = []; json.textures = [];
  json.buffers[0].uri = 'data:application/octet-stream;base64,' + bytes.subarray(28 + size).toString('base64');
  const model = JSON.stringify(json, (k, v) => /texture$/i.test(k) ? undefined : v);
  return new GLTFLoader().parseAsync(model, '');
}

test('warrior heads replace the complete original face only on request and follow the animated head', async () => {
  const {scene, animations} = await actor();
  const head = scene.getObjectByName('J_Bip_C_Head'), original = [];
  scene.traverse(m => {
    if (m.isMesh && (m.name==='Hair' || m.morphTargetDictionary?.Fcl_EYE_Close !== undefined)) original.push(m);
  });
  assert.ok(original.length >= 6);
  const rig = createHeroEquipment(T,scene,scene.getObjectByName('Hero_sword'),true);
  const mixer = new T.AnimationMixer(scene);
  mixer.clipAction(animations.find(c => c.name === 'idle')).play();
  const sculpts = new Set(), ids = Object.keys(HEROES);
  for (const [i,id] of ids.entries()) {
    mixer.update(.27);
    rig.apply(HEROES[id]);
    scene.updateMatrixWorld(true);
    assert.ok(original.every(m => !m.visible));
    const mount = head.getObjectByName(id + '_warrior_head');
    assert.equal(mount.parent, head);
    assert.ok(mount.getObjectByName(id + '_warrior_hair'));
    assert.equal(head.children.filter(m => m.visible && m.name.endsWith('_warrior_head')).length, 1);
    const face = mount.getObjectByName(id + '_features');
    const {position,uv} = face.geometry.attributes;
    for (let j=0; j<uv.count; j++) {
      assert.equal(Math.floor(uv.getX(j)*2), i%2);
      assert.equal(Math.floor(uv.getY(j)*2), Math.floor(i/2));
    }
    assert.ok(position.array.every(Number.isFinite));
    face.geometry.computeBoundingBox();
    sculpts.add(face.geometry.boundingBox.max.z);
    const weight = name => face.morphTargetInfluences[face.morphTargetDictionary[name]];
    let blink = 0;
    for (let n=0; n<300; n++) {
      mount.userData.updateFace({action:'idle'},1/60);
      blink = Math.max(blink,weight('blink'));
    }
    assert.ok(blink > .94);
    rig.update({action:'special'},.5);
    assert.ok(weight('jaw') > .85 && weight('tension') > .95);
    const chin = new T.Vector3();
    let tips = 0;
    for (let j=0; j<position.count; j++) if (position.getY(j) < -110 && Math.abs(position.getX(j)) < .2 && Math.abs(position.getZ(j)-52)<.2) {
      face.getVertexPosition(j, chin);
      tips++;
      assert.ok(chin.y < position.getY(j)-6, 'the underside follows the jaw');
    }
    assert.ok(tips>0);
    rig.update({action:'win'},.5);
    assert.ok(weight('smile') > .98);
    rig.update({action:'dead'},.5);
    assert.ok(weight('blink') > .99 && weight('jaw') < .01);
  }
  assert.equal(sculpts.size,4);
  rig.apply(HEROES.violet);
  assert.deepEqual(head.getObjectByName('violet_features').morphTargetInfluences,[0,0,0,0]);
  rig.dispose();
  assert.equal(head.getObjectByName('violet_warrior_head'),undefined);

  const {scene: standard} = await actor();
  const base = createHeroEquipment(T,standard,standard.getObjectByName('Hero_sword'));
  base.apply(HEROES.violet);
  assert.equal(standard.getObjectByName('violet_warrior_head'),undefined);
  const visible = [];
  standard.traverseVisible(m => { if (m.morphTargetDictionary?.Fcl_EYE_Close !== undefined) visible.push(m); });
  assert.ok(visible.length >= 6);
  base.dispose();
});
