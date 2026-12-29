// 黑紅機械龍的模型與材質。模型由 dev/bake/wyrm-bake.mjs 烘好，這裡讀進來。
import * as THREE from 'three';

async function load() {
  const b = await (await fetch(new URL('./assets/wyrm.bin', import.meta.url))).arrayBuffer(), h = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))), o = 4 + h, out = {};
  for (const [n, p] of Object.entries(head.parts)) {
    const q = new Uint16Array(b, o + p.pos, p.nv * 4), f = new Float32Array(p.nv * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < p.nv; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = q[i * 4 + c] * p.sc + p.lo[c];
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o + p.nor, p.nv * 4), 4, true)); g.setAttribute('mat', new THREE.BufferAttribute(new Uint8Array(b, o + p.mat, p.nv * 4), 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(b, o + p.aux, p.nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(p.big ? new Uint32Array(b, o + p.idx, p.ni) : new Uint16Array(b, o + p.idx, p.ni), 1)); g.computeBoundingSphere(); out[n] = g;
  }
  return out;
}
export const WYRM = typeof document === 'undefined' ? {} : await load();

// 甲片的細節：雲狀的深淺、細刮痕、斑點（自己算，四邊接得起來）
function grain() {
  const n = 256, d = new Uint8Array(n * n * 4); let s = 9176; const R = () => (s = s * 16807 % 2147483647) / 2147483647, noise = (g) => { const L = Array.from({ length: g * g }, R); return (x, y) => { const u = x / n * g, v = y / n * g, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, e = a * a * (3 - 2 * a), f = b * b * (3 - 2 * b), q = (x, y) => L[(y % g) * g + x % g]; return (q(i, j) * (1 - e) + q(i + 1, j) * e) * (1 - f) + (q(i, j + 1) * (1 - e) + q(i + 1, j + 1) * e) * f; }; }, O = [4, 8, 16, 32, 64].map(noise), B = [6, 13, 29].map(noise), scratch = new Float32Array(n * n);
  for (let i = 0; i < 260; i++) { let x = R() * n, y = R() * n; const a = (R() - .5) * 1.1 + (R() < .3 ? 1.57 : 0), l = 8 + R() * 70, k = .25 + R() * .75; for (let t = 0; t < l; t++) { const q = ((Math.floor(y) + n * 4) % n) * n + (Math.floor(x) + n * 4) % n; scratch[q] = Math.max(scratch[q], k * Math.sin(t / l * Math.PI)); x += Math.cos(a); y += Math.sin(a); } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; d[i * 4] = 255 * O.reduce((t, f, k) => t + f(x, y) * [.42, .26, .16, .1, .06][k], 0); d[i * 4 + 1] = 255 * scratch[i]; d[i * 4 + 2] = 255 * (B[0](x, y) * .5 + B[1](x, y) * .3 + B[2](x, y) * .2); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let G = null;
// userData.heat＝裡面的紅光多亮；time＝秒
export function wyrmMaterial(time = { value: 0 }) {
  const m = new THREE.MeshStandardMaterial({ roughness: .45, metalness: .4, envMapIntensity: 1.35 }); m.customProgramCacheKey = () => 'wyrm-2'; m.userData.heat = { value: 1 };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { grain: { value: G ||= grain() }, wTime: time, heat: m.userData.heat });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mat, aux; varying vec4 vMat, vAux; varying vec3 vObj, vObjN; varying float vSea;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vMat = mat; vAux = aux; vObj = position; vObjN = normal; vec4 wp = vec4(position, 1.);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp; vObj += vec3(0., 0., float(gl_InstanceID) * 17.3);
      #endif
      vSea = (modelMatrix * wp).y;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vMat, vAux; varying vec3 vObj, vObjN; varying float vSea; uniform sampler2D grain; uniform float wTime, heat; float gLine, gGlow, gClaw, gSkin, gWet; vec4 qA, qM;
      vec3 gTri(float k){ vec3 w = pow(abs(vObjN), vec3(4.)); w /= w.x + w.y + w.z + 1e-4; vec3 p = vObj * k + qA.z * 3.7; return texture2D(grain, p.zy).rgb * w.x + texture2D(grain, p.xz).rgb * w.y + texture2D(grain, p.xy).rgb * w.z; }`)
      .replace('#include <color_fragment>', `
        qA = clamp(vAux, 0., 1.); qM = clamp(vMat, 0., 1.); vec3 gA = gTri(.0095), gB = gTri(.061), gC = gTri(.23); float near = 1. - smoothstep(90., 260., length(vViewPosition)); float kind = floor(qM.w * 255. / 60. + .5), cr = qM.y; gClaw = step(.5, kind) * step(kind, 1.5); gSkin = step(1.5, kind) * step(kind, 2.5); float dark = step(2.5, kind); gGlow = qM.z;
        float ed = qA.x * 8., fw = fwidth(ed) + 1e-4, w = .3; gLine = (1. - smoothstep(max(w - fw, 0.), w + fw, ed)) * min(1., (w + fw * .55) / fw) * (1. - gClaw) * (1. - dark) * step(gGlow, .01); float ridge = pow(qA.w, 14.) * (1. - gLine);
        vec3 slate = mix(vec3(.02, .022, .029), vec3(.066, .072, .09), smoothstep(.3, .72, gA.r)) * qM.x * 2.; slate += vec3(.03) * smoothstep(.5, 1., gB.g) * (.3 + gA.b);
        vec3 red = mix(vec3(.04, .002, .004), vec3(.15, .005, .009), smoothstep(.25, .75, gA.r + cr * .2)); vec3 c = mix(slate, red, smoothstep(.12, .95, cr + (gA.b - .5) * .25)); c += vec3(.075, .08, .097) * ridge * (.4 + gB.b); { float bev = (1. - smoothstep(0., .5, abs(ed - .62))) * step(gGlow, .01); c += vec3(.05, .055, .068) * bev * (.35 + gB.b); c *= 1. + near * (gC.b - .45) * .9; c += vec3(.09, .092, .1) * near * smoothstep(.45, 1., gC.g) * .7; }
        c = mix(c, vec3(.3, .012, .017), gLine * .9); c = mix(c, mix(vec3(.05, .045, .04), vec3(.5, .47, .43), smoothstep(.5, 1.05, qM.x * 2. * (.85 + gA.r * .3))), gClaw); c = mix(c, vec3(.018, .019, .023) * (.6 + gA.r) * qM.x * 3., dark);
        float vein = pow(max(0., 1. - abs(sin(qA.w * 9.42 + gA.r * 3.))), 7.); c = mix(c, vec3(.1, .003, .007) * (.55 + gA.r * .8) * (1. - vein * .45), gSkin); gWet = smoothstep(16., 0., vSea + gA.r * 9. - 4.); c *= 1. - gWet * .45; diffuseColor.rgb = mix(c, vec3(.02, 0., 0.), step(.01, gGlow));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(.34 + gA.r * .26 + gB.b * .1 + (gC.r - .5) * .3 * near - ridge * .12, .24 + gA.b * .16, gClaw) + gSkin * .22 - gWet * .22, .14, .95);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(.42, .75, gClaw) * (1. - gSkin * .9);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float gh = gB.r + gC.r * .22 * near; vec2 gd = vec2(dFdx(gh), dFdy(gh)); vec3 gx = dFdx(-vViewPosition), gy = dFdy(-vViewPosition); float gl = dot(gx, cross(gy, normal)); normal = normalize(abs(gl) * normal - sign(gl) * (gd.x * cross(gy, normal) + gd.y * cross(normal, gx)) * .16); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float flow = gTri(.03).r * .7 + texture2D(grain, vec2(vObj.x * .02 + vObj.z * .013, vObj.y * .017 - wTime * .06)).b * .6, k = gGlow * heat, vk = pow(max(0., 1. - abs(texture2D(grain, vObj.zy * .045 + vec2(0., wTime * .02)).r * 2. - 1.)), 9.);
        totalEmissiveRadiance += (mix(vec3(.5, .001, .004), vec3(1.7, .035, .03), smoothstep(.35, 1.05, flow * gGlow + vk * .4)) + vec3(1.3, .28, .2) * vk * gGlow) * step(.01, gGlow) * (.25 + k); totalEmissiveRadiance += vec3(.13, .0015, .003) * gLine * (.55 + .45 * heat) + vec3(.03, .0004, .0015) * gSkin; }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float ao = qA.y; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(1., ao, .5); reflectedLight.directSpecular *= mix(1., ao, .7); }');
  };
  return m;
}
