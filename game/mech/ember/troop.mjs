// 近處的友軍：跟黑犬同一個人物模型。跑、蹲射、倒下先演一遍，把每一格的骨架記進貼圖，之後幾十個人一次畫完
import * as THREE from 'three';
import { Soldier } from '../zero/human.js';
import { makeEnemyRifle } from '../zero/guns.js';
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S3 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const FLAT = { floorAt: () => 0, ray: () => null, sees: () => true, pushOut() {}, boxes: [], near: () => [] };
export function bakeTroop(kit, look) {
  const gun = makeEnemyRifle('carbine'), rows = [], clips = {}; let parts = null, wide = 0, seam = 0;
  const fresh = () => { const w = makeEnemyRifle('carbine'), s = new Soldier(kit, look, { weapon: w, world: FLAT }); s.root.updateMatrixWorld(true); return { s, w }; };
  // 一格＝所有骨頭相對於人的位置；眼睛跟槍當成一根骨頭
  const snap = ({ s, w }, home) => {
    s.root.updateMatrixWorld(true); w.updateMatrixWorld(true); I.copy(home || s.root.matrixWorld).invert(); const out = [];
    for (const m of s.meshes) for (let i = 0; i < m.skeleton.bones.length; i++) out.push(M.copy(m.skeleton.bones[i].matrixWorld).premultiply(I).multiply(m.skeleton.boneInverses[i]).multiply(m.bindMatrix).clone());
    out.push(M.copy(s.eye.matrixWorld).premultiply(I).clone(), M.copy(w.matrixWorld).premultiply(I).clone()); return out;
  };
  const step = (a, dt, v) => { a.s.vel.set(0, 0, v); a.s.pos.z += v * dt; a.s.update(dt); };
  const a = fresh(); a.s.mode = 'run'; a.s.crouchT = 0; for (let i = 0; i < 130; i++) step(a, 1 / 60, 5.6);
  { const L = []; for (let i = 0; i < 90; i++) { L.push(snap(a)); step(a, 1 / 60, 5.6); }   // 找跟第一格最像的那格，接起來就是一個循環
    const off = (r) => r.reduce((s, m, i) => { for (const k of [4, 5, 6, 8, 9, 10]) s += Math.abs(m.elements[k] - L[0][i].elements[k]); return s; }, 0); let n = 28; for (let i = 28; i < 90; i++) if (off(L[i]) < off(L[n]) * .92) n = i; seam = off(L[n]); clips.run = [0, n]; rows.push(...L.slice(0, n)); }
  a.s.mode = 'aim'; a.s.crouchT = 1; for (let i = 0; i < 110; i++) step(a, 1 / 60, 0); clips.aim = [rows.length, 2]; rows.push(snap(a)); a.s.recoil = 1; for (let i = 0; i < 3; i++) step(a, 1 / 60, 0); rows.push(snap(a));
  for (const [name, z] of [['back', -1], ['front', 1]]) { const b = fresh(); b.s.mode = 'run'; for (let i = 0; i < 90; i++) step(b, 1 / 60, 5.4); b.s.root.updateMatrixWorld(true); const home = b.s.root.matrixWorld.clone(); b.s.die(new THREE.Vector3(.12, .05, z).normalize(), 1.0, 'chest', FLAT); clips[name] = [rows.length, 60]; for (let i = 0; i < 60; i++) { rows.push(snap(b, home)); step(b, 1 / 60, 0); step(b, 1 / 60, 0); } }
  wide = rows[0].length; const data = new Float32Array(wide * 4 * rows.length * 4); rows.forEach((r, j) => r.forEach((m, i) => { for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) data[(j * wide * 4 + i * 4 + c) * 4 + q] = m.elements[c * 4 + q]; }));
  const tex = new THREE.DataTexture(data, wide * 4, rows.length, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  parts = []; let base = 0; for (const m of a.s.meshes) { parts.push({ geo: m.geometry, mat: m.material, base }); base += m.skeleton.bones.length; } if (a.s.gear) parts.push({ geo: a.s.gear.geometry, mat: a.s.gear.material, base: 0 }); parts.push({ geo: a.s.eye.geometry, mat: a.s.eye.material, bone: base }); gun.updateMatrixWorld(true); gun.traverse((o) => { if (o.isMesh && o.visible) parts.push({ geo: o.geometry.clone().applyMatrix4(o.matrixWorld), mat: o.material, bone: base + 1 }); });
  return { tex, clips, parts, gap: seam };
}
const HEAD = `attribute vec4 anim; uniform sampler2D boneTex; uniform float boneBase;
  mat4 boneOne(int i, int f){ return mat4(texelFetch(boneTex, ivec2(i * 4, f), 0), texelFetch(boneTex, ivec2(i * 4 + 1, f), 0), texelFetch(boneTex, ivec2(i * 4 + 2, f), 0), texelFetch(boneTex, ivec2(i * 4 + 3, f), 0)); }
  mat4 boneMix(float i){ int k = int(i + boneBase + .5); return boneOne(k, int(anim.x)) * (1. - anim.z) + boneOne(k, int(anim.y)) * anim.z; }`;
function pose(mat, tex, part) {
  const rigid = part.bone !== undefined, prev = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() || ''; const u = { boneTex: { value: tex }, boneBase: { value: rigid ? part.bone : part.base } };
  mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); Object.assign(sh.uniforms, u); const sk = rigid ? 'mat4 sk = boneMix(0.);' : 'mat4 sk = boneMix(jointAt.x) * jointK.x + boneMix(jointAt.y) * jointK.y + boneMix(jointAt.z) * jointK.z + boneMix(jointAt.w) * jointK.w;';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + (rigid ? '' : 'attribute vec4 jointAt; attribute vec4 jointK;') + HEAD).replace('void main() {', 'void main() {\n' + sk).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = mat3(sk) * objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (sk * vec4(transformed, 1.)).xyz;'); };
  mat.customProgramCacheKey = () => key + 'troop' + rigid + String(prev || '').length; return mat;
}
export class Troop {
  constructor(kit, look, n) {
    const b = this.bake = bakeTroop(kit, look); this.n = n; this.root = new THREE.Group(); this.root.name = '近處的友軍'; this.anim = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16).setUsage(THREE.DynamicDrawUsage);
    this.meshes = b.parts.map((p) => {
      const g = new THREE.BufferGeometry(); g.setIndex(p.geo.index); for (const [k, v] of Object.entries(p.geo.attributes)) g.setAttribute(k === 'skinIndex' ? 'jointAt' : k === 'skinWeight' ? 'jointK' : k, v); g.setAttribute('anim', this.anim);
      const m = new THREE.InstancedMesh(g, pose(p.mat.clone(), b.tex, p), n); if (p.mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) { const c = p.mat.clone(); c.onBeforeCompile = p.mat.onBeforeCompile; m.material = pose(c, b.tex, p); } m.instanceMatrix = this.at; m.count = 0; m.frustumCulled = false; m.castShadow = p.bone === undefined && p.geo.attributes.position.count > 1000; m.receiveShadow = true; m.userData.noAO = true; m.customDepthMaterial = pose(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), b.tex, p); m.name = '近處的友軍'; this.root.add(m); return m;
    }); this.k = 0;
  }
  begin() { this.k = 0; }
  // 一個人：位置、面向、跑到哪一格、蹲多少、倒下多久（負的＝沒倒）
  put(x, y, z, yaw, s, phase, low, kick, dead = -1, dir = 1, tilt = null) {
    if (this.k >= this.n) return false; const i = this.k++, A = this.anim.array, C = this.bake.clips; M.compose(P.set(x, y, z), tilt ? Q.setFromAxisAngle(Y, yaw).premultiply(tilt) : Q.setFromAxisAngle(Y, yaw), S3.setScalar(s)); M.toArray(this.at.array, i * 16); let a, b, k;
    if (dead >= 0) { const c = dir > 0 ? C.front : C.back, f = Math.min(c[1] - 1, dead * 30); a = c[0] + Math.floor(f); b = Math.min(c[0] + c[1] - 1, a + 1); k = f % 1; }
    else if (low > .98) { a = C.aim[0]; b = a + 1; k = kick; } else { const f = (phase - Math.floor(phase)) * C.run[1]; a = C.run[0] + Math.floor(f); if (low > .02) { b = C.aim[0]; k = low; } else { b = C.run[0] + (Math.floor(f) + 1) % C.run[1]; k = f % 1; } }
    A[i * 4] = a; A[i * 4 + 1] = b; A[i * 4 + 2] = k; return true;
  }
  end() { this.anim.needsUpdate = this.at.needsUpdate = true; for (const m of this.meshes) m.count = this.k; void ZERO; }
}
