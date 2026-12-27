// 每關的天氣：設定齊全、天空圖存在且不大、換關時會釋放上一張、下載太慢不會蓋掉新的一關
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { SkyRoom, SKIES, STAGE_SKY, fogSun, shareFogSun } from '../skies.mjs?v=1';
import { STAGE_DATA } from '../stages.js';

function room(load) {
  const w = { hemi: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight(), scene: new THREE.Scene(), lightDir: new THREE.Vector3(.5, .4, .7).normalize(), sunDir: new THREE.Vector3(.5, .4, .7).normalize(),
    fogColor: new THREE.Color(), sunFogColor: new THREE.Color(), captureSky: () => ({ texture: new THREE.Texture(), dispose() { this.gone = true; } }),
    skyDome: { material: { uniforms: { map: {}, disc: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() }, sunFog: { value: new THREE.Color() } } } } };
  w.scene.fog = new THREE.FogExp2(0, .0002);
  const horizon = () => ({ fog: new THREE.Color(.2, .3, .4), sunFog: new THREE.Color(.9, .8, .7) });
  return { w, S: new SkyRoom(w, { base: { name: 'dusk', tex: new THREE.Texture(), ...horizon() }, load, horizon }) };
}
test('十關用到的場地都有對應的天空圖，每張不超過 0.5 MB', () => {
  const fields = new Set(STAGE_DATA.map((s) => s.battlefield));
  for (const [field, sky] of Object.entries(STAGE_SKY)) { assert.ok(fields.has(field), field); assert.ok(SKIES[sky].sun.length === 4); }
  for (const name of Object.keys(SKIES)) assert.ok(fs.statSync(new URL(`../assets/sky-${name}.webp`, import.meta.url)).size < 5e5, name);
  assert.ok(new Set(STAGE_DATA.map((s) => STAGE_SKY[s.battlefield] || 'dusk')).size >= 4, '至少四種天氣');
});
test('換場地：燈光立刻換、天空到了再換、離開就釋放', async () => {
  const { w, S } = room(async () => new THREE.Texture());
  S.aim('ember', w.lightDir); assert.ok(Math.abs(w.lightDir.y - Math.sin(13 * Math.PI / 180)) < 1e-6);
  const p = S.enter('ember'); assert.equal(w.sun.intensity, SKIES.ember.sun[3]); assert.equal(w.skyDome.material.uniforms.map.value, S.dusk.tex);
  await p; const one = S.extra; assert.equal(w.skyDome.material.uniforms.map.value, one.tex); assert.equal(fogSun.value.r, .9);
  let freed = 0; one.tex.addEventListener('dispose', () => freed++);
  await S.enter('dusk'); assert.equal(freed, 1); assert.equal(one.env.gone, true); assert.equal(w.skyDome.material.uniforms.map.value, S.dusk.tex);
});
test('上一關的天空晚到不會蓋掉這一關；抓不到就留著黃昏', async () => {
  const wait = {}; const { w, S } = room((n) => new Promise((ok, no) => { wait[n] = { ok, no }; }));
  const a = S.enter('day'), b = S.enter('cold'), late = new THREE.Texture(), right = new THREE.Texture();
  wait.cold.ok(right); await b; wait.day.ok(late); await a;
  assert.equal(w.skyDome.material.uniforms.map.value, right);
  const c = S.enter('ember'); wait.ember.no(new Error('x')); await c; assert.equal(w.skyDome.material.uniforms.map.value, S.dusk.tex);
});
test('霧的太陽色由所有材質共用同一個值', () => {
  shareFogSun();
  const u = THREE.UniformsUtils.clone(THREE.ShaderLib.physical.uniforms); fogSun.value.setRGB(.1, .2, .3);
  assert.equal(u.fogSun.value, fogSun.value);
});
