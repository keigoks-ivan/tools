// 六甲山遠景：真實海拔（kobe-relief）＋離線烘的侵蝕細節（dev/ridge-src）。只有外觀，沒有碰撞、不投影子。
import * as THREE from 'three';
import { kobeCityHeight } from './kobe-relief.mjs';

const X0 = -8000, X1 = 8000, Z0 = -9200, Z1 = -1200, DW = 640, DH = 320, STEP = 64;
export async function loadRidge(tl) {
  try {
    const [c, n, d] = await Promise.all([tl.loadAsync('./assets/ridge-c.webp'), tl.loadAsync('./assets/ridge-n.webp'),
      fetch(new URL('./assets/ridge.bin', import.meta.url)).then((r) => { if (!r.ok) throw new Error('ridge.bin'); return r.arrayBuffer(); })]);
    c.colorSpace = THREE.SRGBColorSpace; for (const t of [c, n]) t.anisotropy = 8;
    return { c, n, d: new Int8Array(d) };
  } catch (e) { console.warn('[ridge] 遠山素材載入失敗，用原本的地形', e); return null; }
}
export function buildRidge(A, relief) {
  const nx = Math.round((X1 - X0) / STEP), nz = Math.round((-2000 - Z0) / STEP) + 16, h = new Float32Array((nx + 1) * (nz + 1)), keep = new Uint8Array(h.length);
  const detail = (x, z) => {
    const u = Math.min(DW - 1.001, Math.max(0, (x - X0) / (X1 - X0) * DW - .5)), v = Math.min(DH - 1.001, Math.max(0, (z - Z0) / (Z1 - Z0) * DH - .5)), i = u | 0, j = v | 0, f = u - i, g = v - j, a = j * DW + i;
    return ((A.d[a] * (1 - f) + A.d[a + 1] * f) * (1 - g) + (A.d[a + DW] * (1 - f) + A.d[a + DW + 1] * f) * g) * .6;
  };
  const pos = new Float32Array(h.length * 3), uv = new Float32Array(h.length * 2), W = nx + 1;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * W + i, x = X0 + i * STEP, z = Z0 + j * STEP, b = kobeCityHeight(relief, x, z), t = Math.min(1, Math.max(0, (b - 150) / 90)), s = t * t * (3 - 2 * t);
    // 海拔 150 公尺以下沉到原地形底下（山麓住宅站在原地形上），往上才露出來
    h[k] = b - 6 + s * (20 + detail(x, z)); keep[k] = b > 135 ? 1 : 0;
    pos[k * 3] = x; pos[k * 3 + 1] = h[k]; pos[k * 3 + 2] = z; uv[k * 2] = (x - X0) / (X1 - X0); uv[k * 2 + 1] = 1 - (z - Z0) / (Z1 - Z0);
  }
  // 玩家都在市區：背對市區的坡永遠看不到，不送進顯示卡
  const idx = [], away = (a, b, c) => {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [a, b, c].flatMap((k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]), ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx, l = Math.hypot(X, Y, Z), d = Math.hypot(ax, ay, az); return -(X * ax + Y * (ay - 250) + Z * az) / (l * d) < -.10;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * W + i, b = a + W, c = b + 1, d = a + 1; for (const t of [[a, b, d], [b, c, d]]) if (t.some((k) => keep[k]) && !away(...t)) idx.push(...t); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const group = new THREE.Group(); group.name = 'kobe-ridge';
  // 兩層：山體，和一層抬高 11 公尺、挖洞的樹冠——稜線才會毛毛的，不是一刀切
  for (const lift of [0, 11]) { const m = new THREE.Mesh(g, ridgeMaterial(A, lift)); m.userData.noAO = true; m.castShadow = m.receiveShadow = false; group.add(m); }
  return group;
}
function ridgeMaterial(A, lift) {
  const m = new THREE.MeshStandardMaterial({ map: A.c, roughness: .96, metalness: 0, envMapIntensity: .8 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.ridgeN = { value: A.n };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvRW = transformed; transformed.y += ${lift.toFixed(1)};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRW; uniform sampler2D ridgeN; vec3 rnT; float rOcc; uniform mat4 modelMatrix;
      float rh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float rv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(rh(i),rh(i+vec2(1,0)),f.x), mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 rt = texture2D(ridgeN, vMapUv).xyz; rnT = vec3(rt.x * 2.0 - 1.0, 0.0, rt.y * 2.0 - 1.0); rnT.y = sqrt(max(.05, 1.0 - dot(rnT.xz, rnT.xz))); rOcc = rt.z;
      float far = clamp(length(fwidth(vRW.xz)) / 9.0, 0.0, 1.0), crown = mix(rv(vRW.xz / 8.5) * .65 + rv(vRW.xz / 3.7) * .35, .5, far * .8);
      diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.0)) * .36 * mix(.55, 1.45, crown);   // 貼圖存的是提亮過的顏色
      ${lift ? 'if (rv(vRW.xz / 13.0) * .7 + rh(floor(vRW.xz / 5.0)) * .3 < .50 || vRW.y < 190.0) discard; diffuseColor.rgb *= 1.12;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 rn = rnT; rn.xz += (vec2(rv(vRW.xz / 8.5 + 9.0), rv(vRW.xz / 8.5 + 31.0)) - .5) * .7 * (1.0 - clamp(length(fwidth(vRW.xz)) / 14.0, 0.0, 1.0)); normal = normalize((viewMatrix * modelMatrix * vec4(rn, 0.0)).xyz); }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      reflectedLight.directDiffuse *= smoothstep(.12, .80, rOcc) * 1.15; reflectedLight.indirectDiffuse *= .35 + .65 * rOcc;`)
      .replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        // 空氣透視：越遠越接近地平線的顏色，但永遠留住稜線和受光面
        vec3 rr = vFogWorld - cameraPosition; float rd = length(rr);
        float rT = exp(-rd * (fogDensity * .050 + .000075)) * mix(.80, 1.0, smoothstep(120.0, 620.0, vRW.y));
        vec3 rair = mix(fogColor * vec3(.58,.70,.90), FOG_SUN_COL, pow(max(dot(rr / rd, FOG_SUN_DIR), 0.0), 8.0) * .5);
        gl_FragColor.rgb = mix(rair, gl_FragColor.rgb, rT);
      #endif`);
  };
  m.customProgramCacheKey = () => 'kobe-ridge-v1-' + lift; return m;
}
