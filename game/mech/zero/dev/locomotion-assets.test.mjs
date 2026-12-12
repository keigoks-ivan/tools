import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const bytes = await readFile(new URL('../assets/soldier-motion.glb', import.meta.url));
const { scene, animations, parser } = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''
);
scene.rotation.y = Math.PI;
const moves = {
  WalkForward: ['z', 1], RunForward: ['z', 1], WalkBack: ['z', -1], RunBack: ['z', -1],
  StrafeLeft: ['x', 1], RunLeft: ['x', 1], StrafeRight: ['x', -1], RunRight: ['x', -1],
};
const clips = new Map(animations.map(c => [c.name, c]));

test('motion pack contains only unique clips and bones with source credit', () => {
  assert.equal(clips.size, animations.length);
  assert.ok(bytes.length < 512 * 1024);
  assert.match(parser.json.asset.copyright, /100STYLE.+CC BY 4\.0/);
  assert.equal(parser.json.meshes, undefined);
  assert.equal(parser.json.images, undefined);
  for (const name of ['CrouchIdle','CrouchWalk']) {
    const track = clips.get(name).tracks.find(t => t.name.endsWith('Hips.position'));
    const x = track.values.filter((_, i) => i % 3 === 0);
    assert.ok(Math.max(...x) - Math.min(...x) > .4, name+' has lateral weight transfer in cm');
  }
});

for (const [name, [axis, sign]] of Object.entries(moves)) {
  test(name+' loops seamlessly and alternates support feet in the intended direction', () => {
    const clip = clips.get(name);
    for (const track of clip.tracks) {
      const values = track.values, n = track.getValueSize();
      assert.ok(values.every(Number.isFinite));
      assert.deepEqual(values.slice(0, n), values.slice(-n), name+' '+track.name);
    }
    const mixer = new THREE.AnimationMixer(scene);
    const action = mixer.clipAction(clip).play();
    const point = (bone) => scene.getObjectByName('mixamorig'+bone).getWorldPosition(new THREE.Vector3());
    const sample = phase => {
      action.time = (phase % 1) * clip.duration;
      mixer.update(0);
      scene.updateMatrixWorld(true);
    };
    for (const [side, strike] of [['Right', 0], ['Left', .5]]) {
      sample(strike+.1);
      const ankle = point(side+'Foot'), toe = point(side+'ToeBase');
      assert.ok(Math.min(ankle.y - .132, toe.y - .014) < .025, side+' foot lands');
      sample(strike+.27);
      const travel = (ankle[axis] - point(side+'Foot')[axis]) * sign;
      assert.ok(travel > .025, side+' planted foot opposes travel '+travel);
      let peak = 0;
      for (const u of [.65, .75, .85, .9]) {
        sample(strike+u);
        peak = Math.max(peak, point(side+'Foot').y);
      }
      assert.ok(peak > .17, side+' foot recovers');
    }
    mixer.stopAllAction();
  });
}
