import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Mech, initMechMaterials } from '../mechs.js';
import { fitAirframe } from '../chassis-art.mjs';

const noop = () => {};
globalThis.document ||= {createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop:noop}),fillRect:noop,
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),putImageData:noop,
})})};
initMechMaterials({wearM:null});
const fairings = m => m.meshes.filter(o=>o.userData.fairing);

test('each pilot gets a complete, finite airframe with shared-material meshes', () => {
  const widths = new Set();
  for (const name of ['蒼焰','白隼','斑鳩']) {
    const m = new Mech('grunt','ally');
    const cap = m.capsule();
    fitAirframe(m,name,m.mat);
    const kit = fairings(m);
    assert.equal(kit.length,name === '蒼焰' ? 3 : 4);   // 蒼焰的頭整顆在 hero-armor.mjs
    assert.equal(m.wings.length,2);
    let count = 0;
    for (const mesh of kit) {
      assert.equal(mesh.material,m.mat);
      const {position,normal,color,pbr,dcl} = mesh.geometry.attributes;
      for (const attr of [position,normal,color,pbr,dcl]) {
        assert.equal(attr.count,position.count);
        assert.ok(attr.array.every(Number.isFinite));
      }
      count += position.count/3;
      const v = new THREE.Vector3();
      for (let i=0;i<normal.count;i++) assert.ok(v.fromBufferAttribute(normal,i).lengthSq()>.99);
    }
    assert.ok(count < 1400);
    const sides = m.wings.map(w=>new THREE.Box3().setFromObject(w.g));
    assert.ok(Math.abs(sides[0].min.x+sides[1].max.x)<.001);
    widths.add(sides[1].max.x);
    m.setFirstPerson(true);
    assert.ok(kit.every(o=>!o.material.colorWrite && !o.material.depthWrite));
    m.setFirstPerson(false);
    assert.ok(kit.every(o=>o.material===m.mat));
    assert.deepEqual(m.capsule(),cap);
  }
  assert.equal(widths.size,3);
});

test('pilot and companion share geometry, keep independent poses and never outfit enemies', () => {
  const a = new Mech('grunt','ally'), b = new Mech('grunt','ally');
  for (const m of [a,b]) m.motion.setPilot('白隼');
  const w = a.wings[0].g;
  assert.equal(w.geometry,b.wings[0].g.geometry);
  a.motion.setPilot('白隼');
  assert.equal(w,a.wings[0].g);
  const st = {grounded:false,boost:1,thrust:1,flight:1,torsoYaw:0,pitch:0,vel:new THREE.Vector3(0,0,48)};
  for(let i=0;i<60;i++) a.animate(1/60,st);
  assert.ok(Math.abs(w.rotation.z)>.3);
  assert.equal(b.wings[0].g.rotation.z,0);
  a.motion.setPilot('斑鳩');
  assert.equal(fairings(a).length,4);
  assert.equal(w.parent,null);
  assert.notEqual(a.wings[0].g.geometry,b.wings[0].g.geometry);
  const enemy = new Mech('grunt');
  assert.equal(fairings(enemy).length,0);
  assert.equal(enemy.airframe,undefined);
});

test('restarting a two-companion mission reuses the same numbered armour on each chassis', () => {
  const names = [['白隼','52'],['斑鳩','23']];
  const panels = m => m.meshes.filter(mesh => {
    const dcl = mesh.geometry.attributes.dcl;
    return dcl && dcl.array.some((v,i)=>i%4===2 && v>=8);
  });
  const baseline = new Map();
  for (let round=0;round<4;round++) for (const [name,id] of names) {
    const m = new Mech('grunt','ally');
    assert.equal(m.unit,undefined);
    m.motion.setPilot(name);
    assert.equal(m.unit,id);
    const byBone = new Map(panels(m).map(o=>[o.parent.name,o.geometry]));
    assert.equal(byBone.size,5);
    if (!round) baseline.set(id,byBone);
    for (const [bone,g] of byBone) assert.equal(g,baseline.get(id).get(bone));
    // The two stories can replace the arm equipment and reorder the mesh list.
    m.meshes.reverse();
    m.motion.setPilot(name);
    for (const o of panels(m)) assert.equal(o.geometry,byBone.get(o.parent.name));
  }
  assert.notEqual(baseline.get('52').get('torso'),baseline.get('23').get('torso'));
  assert.match(new Mech('grunt').unit,/^\d\d$/);
});
