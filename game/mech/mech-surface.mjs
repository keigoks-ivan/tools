// 機體表面的寫實層（蒼焰、敵機、僚機共用）：掃描流痕／刮痕／污斑、分件縫與鉚釘檢修蓋的法線、
// 由靜止姿勢體素化出的遮蔽（接縫與內骨架壓暗）、積塵、泥、掉漆露底漆再露金屬。全部在一個 draw call 裡算。
// 頂點需要 restPos（靜止姿勢、機體座標、公尺）；分件與髒污固定在零件上，不會隨動作滑移。
import * as THREE from 'three';

const ready = { value: 0 };
let maps;
function surfaceMaps() {
  if (maps) return maps;
  let waiting = 2;
  const load = (file) => {
    if (typeof Image === 'undefined') return new THREE.Texture();
    const t = new THREE.TextureLoader().load(new URL('./assets/' + file, import.meta.url).href, () => { if (!--waiting) ready.value = 1; });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  maps = { panel: load('mech-panels.webp'), scan: load('mech-scans.webp') };
  return maps;
}

// ---------------------------------------------------------------- 靜止座標與遮蔽
const _v = new THREE.Vector3();
export function setRestPositions(geometry, matrix) {
  const p = geometry.attributes.position, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) _v.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray(out, i * 3);
  geometry.setAttribute('restPos', new THREE.BufferAttribute(out, 3));
}

// 把整台的三角形表面撒點到 0.22 m 體素，模糊一次後給 shader 沿法線取樣當遮蔽
const CELL = 0.22;
export function bakeOcclusion(meshes) {
  const box = new THREE.Box3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  for (const m of meshes) {
    const r = m.geometry.attributes.restPos;
    for (let i = 0; i < r.count; i++) box.expandByPoint(p.fromBufferAttribute(r, i));
  }
  box.expandByScalar(1.2);
  const size = box.getSize(new THREE.Vector3()), nx = Math.ceil(size.x / CELL), ny = Math.ceil(size.y / CELL), nz = Math.ceil(size.z / CELL);
  let grid = new Float32Array(nx * ny * nz);
  for (const m of meshes) {
    const r = m.geometry.attributes.restPos, index = m.geometry.index, n = index ? index.count : r.count;
    for (let t = 0; t < n; t += 3) {
      a.fromBufferAttribute(r, index ? index.getX(t) : t);
      b.fromBufferAttribute(r, index ? index.getX(t + 1) : t + 1);
      c.fromBufferAttribute(r, index ? index.getX(t + 2) : t + 2);
      const k = Math.min(48, Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / (CELL * 0.7))));
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
        const u = i / k, w = j / k, s = 1 - u - w;
        const x = ((a.x * s + b.x * u + c.x * w - box.min.x) / CELL) | 0;
        const y = ((a.y * s + b.y * u + c.y * w - box.min.y) / CELL) | 0;
        const z = ((a.z * s + b.z * u + c.z * w - box.min.z) / CELL) | 0;
        grid[x + nx * (y + ny * z)] = 1;
      }
    }
  }
  for (const step of [1, nx, nx * ny]) {
    const next = new Float32Array(grid.length);
    for (let i = step; i < grid.length - step; i++) next[i] = grid[i - step] * 0.28 + grid[i] * 0.44 + grid[i + step] * 0.28;
    grid = next;
  }
  const data = new Uint8Array(grid.length);
  for (let i = 0; i < grid.length; i++) data[i] = Math.min(255, grid[i] * 420);
  const tex = new THREE.Data3DTexture(data, nx, ny, nz);
  tex.format = THREE.RedFormat;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return { map: { value: tex }, min: { value: box.min.clone() }, inv: { value: new THREE.Vector3(1 / (nx * CELL), 1 / (ny * CELL), 1 / (nz * CELL)) } };
}

// ---------------------------------------------------------------- shader
// occ＝bakeOcclusion 的結果；opt：clean 漆面乾淨程度（1＝沒有色斑）、panels 分件強度、tile 分件圖每公尺重複幾次（越小分件越大塊）、wear 掉漆量、dirt 泥塵量、paint（GLSL，可改 diffuseColor 的塗裝）
export function applySurface(material, occ, { panels = 1, tile = 0.25, wear = 1, dirt = 1, clean = 0, head = '', paint = '', vertexHead = '', vertex = '', uniforms = {}, key = '' } = {}) {
  const previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey();
  const tex = surfaceMaps();
  const knob = { value: new THREE.Vector4(panels, wear, dirt, clean) };
  material.onBeforeCompile = (sh, renderer) => {
    previous.call(material, sh, renderer);
    Object.assign(sh.uniforms, { mwPanel: { value: tex.panel }, mwScan: { value: tex.scan }, mwReady: ready, mwOcc: occ.map, mwMin: occ.min, mwInv: occ.inv, mwKnob: knob }, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 restPos; varying vec3 vRest; ${vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRest = restPos; ${vertex}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D mwPanel, mwScan; uniform highp sampler3D mwOcc; uniform vec3 mwMin, mwInv; uniform vec4 mwKnob; uniform float mwReady;
        varying vec3 vRest;
        float mwHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float mwNoise(vec3 x){
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(mwHash(i), mwHash(i + vec3(1,0,0)), f.x), mix(mwHash(i + vec3(0,1,0)), mwHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(mwHash(i + vec3(0,0,1)), mwHash(i + vec3(1,0,1)), f.x), mix(mwHash(i + vec3(0,1,1)), mwHash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float mwOccAt(vec3 p){ return texture(mwOcc, (p - mwMin) * mwInv).r; }
        ${head}`)
      .replace('#include <emissivemap_fragment>', `
        vec3 mwP = vRest;
        vec3 mwN = normalize(cross(dFdx(mwP), dFdy(mwP)) + vec3(1e-9));
        vec3 mwW = pow(abs(mwN), vec3(6.0)); mwW /= mwW.x + mwW.y + mwW.z;
        ${paint}
        float mwPaint = 1.0 - smoothstep(0.35, 0.6, metalnessFactor);
        // 分件：三個軸向各取一次，錯開避免鏡像
        vec2 mwUx = mwP.zy * ${tile.toFixed(3)} + vec2(0.13, 0.41), mwUy = mwP.xz * ${tile.toFixed(3)} + vec2(0.57, 0.11), mwUz = mwP.xy * ${tile.toFixed(3)} + vec2(0.29, 0.73);
        vec4 mwA = texture2D(mwPanel, mwUx), mwB = texture2D(mwPanel, mwUy), mwC = texture2D(mwPanel, mwUz);
        vec4 mwPn = mwA * mwW.x + mwB * mwW.y + mwC * mwW.z;
        vec2 ga = (mwA.rg - 0.502) * mwW.x, gb = (mwB.rg - 0.502) * mwW.y, gc = (mwC.rg - 0.502) * mwW.z;
        // 縫比畫面像素還細時收淡，遠看才不會變成一片格子；淺色漆面的縫本來就顯眼，再減一點
        float mwPx = max(length(dFdx(mwP)), length(dFdy(mwP)));
        float mwLight = smoothstep(0.12, 0.45, dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)));
        float mwPk = mwKnob.x * mix(0.3, 1.0, mwPaint) * mwReady * mix(1.0, 0.3, smoothstep(0.012, 0.06, mwPx)) * mix(1.0, 0.6, mwLight);
        vec3 mwGrad = (vec3(0.0, ga.y, ga.x) + vec3(gb.x, 0.0, gb.y) + vec3(gc.x, gc.y, 0.0)) * 2.2 * mwPk;
        float mwCav = mwPn.b * mwPk;
        // 掃描污損：污斑（大、小兩級）、刮痕、流痕（只在立面，由上往下）
        float mwBig = texture2D(mwScan, mwP.zy * 0.085 + 0.2).b * mwW.x + texture2D(mwScan, mwP.xz * 0.085).b * mwW.y + texture2D(mwScan, mwP.xy * 0.085 + 0.6).b * mwW.z;
        vec3 mwFine = texture2D(mwScan, mwP.zy * 0.47).rgb * mwW.x + texture2D(mwScan, mwP.xz * 0.47 + 0.3).rgb * mwW.y + texture2D(mwScan, mwP.xy * 0.47 + 0.7).rgb * mwW.z;
        float mwSide = 1.0 - smoothstep(0.35, 0.8, abs(mwN.y));
        float mwLeak = (texture2D(mwScan, vec2(mwP.z * 0.23, mwP.y * 0.16)).r * mwW.x + texture2D(mwScan, vec2(mwP.x * 0.23 + 0.5, mwP.y * 0.16 + 0.3)).r * mwW.z) * mwSide;
        float mwDrip = (texture2D(mwPanel, mwUx + vec2(0.0, 0.05)).b * mwW.x + texture2D(mwPanel, mwUz + vec2(0.0, 0.05)).b * mwW.z) * mwSide * smoothstep(0.35, 0.75, mwNoise(vec3(mwP.x * 7.0, mwP.y * 0.7, mwP.z * 7.0)));
        float mwN1 = mwNoise(mwP * 1.7 + 4.0), mwN2 = mwNoise(mwP * 6.5);
        // 遮蔽
        float mwO = mwOccAt(mwP + mwN * 0.3) * 0.42 + mwOccAt(mwP + mwN * 0.65) * 0.3 + mwOccAt(mwP + mwN * 1.2) * 0.2 + mwOccAt(mwP + mwN * 2.0) * 0.14;
        float mwAo = 1.0 - clamp((mwO - 0.1) * 1.45, 0.0, 0.82);
        // 漆面：每塊鈑件色階不同、大面積褪色起伏
        float mwTone = mix(1.0, 0.72 + clamp((mwPn.a - 0.66) / 0.25, 0.0, 1.0) * 0.45, mwPk);
        diffuseColor.rgb *= mwTone * mix(0.8 + mwBig * 0.42, 1.0, mwKnob.w);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), mwPaint * smoothstep(0.45, 0.85, mwNoise(mwP * 0.42 + 9.0)) * 0.35 * (1.0 - mwKnob.w));
        // 掉漆：聚在分件縫與局部撞擊區，外圈露暗紅底漆、中心露金屬
        float mwChipN = mwFine.b * 0.5 + mwN2 * 0.26 + mwN1 * 0.3 + mwCav * 0.34 + smoothstep(0.62, 0.9, mwNoise(mwP * 0.55 + 2.0)) * 0.22;
        float mwTh = 1.16 - mwKnob.y * 0.16;
        float mwPrimer = mwPaint * smoothstep(mwTh - 0.07, mwTh - 0.04, mwChipN);
        float mwChip = mwPaint * smoothstep(mwTh, mwTh + 0.025, mwChipN);
        float mwScr = mwFine.g * smoothstep(0.4, 0.72, mwN1) * mwKnob.y;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.085, 0.055) * (0.6 + mwFine.b), mwPrimer * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.2, 0.21) * (0.6 + mwFine.b * 0.9), mwChip);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.05, mwScr * 0.55);
        // 流痕、鏽水、油漬
        float mwRust = clamp(mwDrip * 0.9 + mwLeak * smoothstep(0.55, 0.85, mwBig + mwN1 * 0.35) * 0.5, 0.0, 1.0) * mwKnob.z;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.045, 0.022), mwRust * 0.62 * mwPaint);
        diffuseColor.rgb *= 1.0 - mwLeak * mwKnob.z * 0.34;
        float mwOil = (1.0 - mwPaint) * smoothstep(0.55, 0.8, mwNoise(mwP * vec3(2.2, 0.9, 2.2)) * 0.75 + mwFine.b * 0.3);
        diffuseColor.rgb *= 1.0 - mwOil * 0.55;
        diffuseColor.rgb *= 1.0 - clamp(mwCav * 0.85, 0.0, 0.7);
        // 積塵（朝上面與縫裡）與泥（腳最厚、濺到膝蓋）
        float mwDust = clamp(smoothstep(0.45, 0.95, mwN.y) * (0.25 + mwBig * 0.6) + mwCav * 0.5 + smoothstep(6.5, 0.0, mwP.y) * (0.2 + mwN1 * 0.55), 0.0, 1.0) * mwKnob.z;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23, 0.19, 0.14) * (0.7 + mwFine.b * 0.6), mwDust * 0.5);
        float mwMud = smoothstep(2.6, 0.2, mwP.y + (mwN2 - 0.5) * 1.6 + (mwN1 - 0.5) * 1.8) * mwKnob.z;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.063, 0.042) * (0.7 + mwFine.b * 0.8), mwMud * 0.9);
        diffuseColor.rgb *= mix(1.0, mwAo, 0.55);
        // 反光：漆面、露出金屬、泥塵各不相同
        roughnessFactor = clamp(roughnessFactor + ((mwBig - 0.45) * 0.42 + (mwFine.b - 0.5) * 0.2) * (1.0 - 0.75 * mwKnob.w) - mwScr * 0.12, 0.08, 1.0);
        roughnessFactor = mix(roughnessFactor, 0.36 + mwFine.b * 0.3, mwChip);
        roughnessFactor = mix(roughnessFactor, 0.2, mwOil * 0.7);
        roughnessFactor = clamp(roughnessFactor + mwDust * 0.3 + mwRust * 0.2 + mwPrimer * 0.12 * (1.0 - mwChip), 0.08, 1.0);
        roughnessFactor = mix(roughnessFactor, 0.93, mwMud);
        metalnessFactor = mix(metalnessFactor, 0.85, mwChip) * (1.0 - mwMud) * (1.0 - mwDust * 0.5);
        // 法線：分件斜率＋漆面橘皮
        {
          vec3 orange = vec3(mwNoise(mwP * 9.0), mwNoise(mwP * 9.0 + 19.0), mwNoise(mwP * 9.0 + 41.0)) - 0.5;
          vec3 g = mwGrad + orange * 0.05 * (0.4 + mwDust);
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float hx = dot(g, dFdx(mwP)), hy = dot(g, dFdy(mwP));
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          if (abs(det) > 1e-10) normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
        }
        #include <emissivemap_fragment>`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mwAo;
        reflectedLight.indirectSpecular *= mwAo * mwAo;`);
  };
  material.customProgramCacheKey = () => previousKey + '-mw3-' + tile + key;
  return material;
}
