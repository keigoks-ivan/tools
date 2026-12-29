import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid, SURFACES } from '../zero/kit.js';
import { buildMap } from '../lastline/map.js';

test('港口地圖不超過三角形上限，地面遮蔽圖有內容', () => {
  const scene = new THREE.Scene();
  const mats = Object.fromEntries(SURFACES.map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
  mats.metal.map = new THREE.Texture();
  mats.metal.normalMap = new THREE.Texture();
  const map = buildMap(scene,mats,new Solid(),{add:()=>null},{rockN:null});
  assert.ok(map.baseTriangles < 150000);
  const ground = scene.getObjectByName('lvl-portGround');
  const effect = {uniforms:{},vertexShader:'',fragmentShader:''};
  ground.material.onBeforeCompile(effect);
  const {yardAO, yardRect} = effect.uniforms;
  const texture=yardAO.value;
  assert.equal(texture.image.data.length,512*512);
  assert.ok(texture.image.data.some(v=>v>0));
  assert.equal(yardRect.value.w,0);
});
