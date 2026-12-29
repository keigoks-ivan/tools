// 廢鐵模型：讀 dev/yard-src/yard.py 做的小檔（位置＋顏色＋遮蔽），全部共用一個材質；法線、貼圖座標在著色器裡用螢幕微分算
import * as THREE from 'three';

export async function loadPack(url) {
  const buf = await fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }), n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, out = {};
  for (const [k, e] of Object.entries(head)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int16Array(buf, base + e.pos, e.n * 4), 4), 3, 0, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buf, base + e.col, e.n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(new (e.wide ? Uint32Array : Uint16Array)(buf, base + e.idx, e.tri * 3), 1));
    g.computeVertexNormals();   // 材質自己算法線，但最高畫質的環境遮蔽要讀這個，沒有會整片全黑
    const s = e.scale * 32767, P = g.attributes.position; g.boundingBox = new THREE.Box3(); const v = new THREE.Vector3();
    for (let i = 0; i < e.n; i++) g.boundingBox.expandByPoint(v.fromBufferAttribute(P, i));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    out[k] = { geo: g, scale: s, tri: e.tri, h: e.h, nx: e.nx, nz: e.nz, cell: e.cell, box: g.boundingBox.clone().set(g.boundingBox.min.clone().multiplyScalar(s), g.boundingBox.max.clone().multiplyScalar(s)) };
  }
  return out;
}

// 漆面剝落、鏽、灰塵：同一張鏽鐵掃描圖，依世界方向從三面貼；up＝頂面積的灰
export function scrapMaterial(rust, { dust = [.36, .29, .21], wear = 0, double = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: rust.map, normalMap: rust.normalMap, vertexColors: true, roughness: .78, metalness: .35, side: double ? THREE.DoubleSide : THREE.FrontSide, flatShading: true });
  m.normalScale.setScalar(.9); const u = { scrapDust: { value: new THREE.Color(...dust) }, scrapWear: { value: wear } }; m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp; varying vec3 vSw;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 sw = vec4(transformed, 1.); vec3 ss = vec3(length(modelMatrix[0].xyz));
        #ifdef USE_INSTANCING
          sw = instanceMatrix * sw; ss *= length(instanceMatrix[0].xyz);
        #endif
        vSp = position * ss; vSw = (modelMatrix * sw).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp; varying vec3 vSw; uniform vec3 scrapDust; uniform float scrapWear; vec3 sN, sT, sB; vec2 sUv; float sRust, sDust;')
      .replace('#include <map_fragment>', `
        { vec3 fN = normalize(cross(dFdx(vSp), dFdy(vSp)) + vec3(0., 1e-9, 0.)); vec3 aN = abs(fN);
          if (aN.y > aN.x && aN.y > aN.z) { sUv = vSp.xz; sT = vec3(1.,0.,0.); sB = vec3(0.,0.,1.); } else if (aN.x > aN.z) { sUv = vSp.zy; sT = vec3(0.,0.,1.); sB = vec3(0.,1.,0.); } else { sUv = vSp.xy; sT = vec3(1.,0.,0.); sB = vec3(0.,1.,0.); }
          sUv *= .42; vec2 gx = dFdx(vSp.xy + vSp.zz) * .42, gy = dFdy(vSp.xy + vSp.zz) * .42;
          sN = normalize(cross(dFdx(vSw), dFdy(vSw)) + vec3(0., 1e-9, 0.)); }`)
      .replace('#include <color_fragment>', `
        { vec3 t = texture2D(map, sUv).rgb, far = texture2D(map, sUv * .19 + .37).rgb; float L = dot(t, vec3(.333)), F = dot(far, vec3(.333));
          float ao = vColor.a, wear = smoothstep(.27, .43, L * .55 + F * .75 + (1. - ao) * .08 - scrapWear);
          sRust = wear; vec3 paint = pow(vColor.rgb, vec3(2.2)) * mix(.62, 1.28, smoothstep(.04, .34, L)), rusty = t * vec3(1.02, .80, .62) * mix(.9, 1.35, F * 2.);
          diffuseColor.rgb = mix(paint, mix(rusty, paint, .35), wear);
          sDust = smoothstep(.45, .95, sN.y) * smoothstep(.10, .34, F + .10) * .34; diffuseColor.rgb = mix(diffuseColor.rgb, scrapDust * (.55 + L * 1.4), sDust);
          diffuseColor.rgb *= mix(.22, 1., ao); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.46 - scrapWear * .6, .88, sRust), .95, sDust * (1. - scrapWear * 3.));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(.42, .12, max(sRust, sDust));')
      .replace('#include <normal_fragment_maps>', `
        { vec3 n = texture2D(normalMap, sUv).xyz * 2. - 1.; n.xy *= normalScale * (1. - sDust * .6); float fade = 1. - smoothstep(.02, .12, max(fwidth(sUv.x), fwidth(sUv.y)));
          vec3 P = -vViewPosition, dx = dFdx(P), dy = dFdy(P); vec2 ux = dFdx(sUv), uy = dFdy(sUv); float det = ux.x * uy.y - ux.y * uy.x;
          if (abs(det) > 1e-12) { vec3 T = normalize((dx * uy.y - dy * ux.y) * sign(det)), B = normalize((dy * ux.x - dx * uy.x) * sign(det)); normal = normalize(normal * max(.3, n.z) + (T * n.x + B * n.y) * fade); } }`)
      .replace('#include <opaque_fragment>', `if (!(dot(outgoingLight, vec3(1.)) < 60.)) outgoingLight = diffuseColor.rgb;   // 退化三角形的法線會算出無限大，光暈會整片爆開
        #include <opaque_fragment>`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(.25, 1., vColor.a); reflectedLight.indirectSpecular *= vColor.a * vColor.a;');
  };
  m.customProgramCacheKey = () => 'ember-scrap-v3'; return m;
}

// 同一種模型一次畫完；box(i) 之後可以單獨移動或藏起來
const none = new THREE.Matrix4().makeScale(0, 0, 0), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4();
export class Batch {
  constructor(part, mat, n, name, tint = false) {
    this.part = part; this.n = 0; const m = this.mesh = new THREE.InstancedMesh(part.geo, mat, n); m.name = name; m.castShadow = m.receiveShadow = true; m.count = 0; m.frustumCulled = n < 14; this.tint = tint;
  }
  add(x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { const i = this.n++; this.mesh.count = this.n; this.set(i, _p.set(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), s); this.mesh.boundingSphere = null; return i; }
  set(i, p, q, s = 1) { this.mesh.setMatrixAt(i, _m.compose(p, q, typeof s === 'number' ? _s.setScalar(s * this.part.scale) : _s.copy(s).multiplyScalar(this.part.scale))); this.mesh.instanceMatrix.needsUpdate = true; }
  hide(i) { this.mesh.setMatrixAt(i, none); this.mesh.instanceMatrix.needsUpdate = true; }
}
export function solo(part, mat, name) { const m = new THREE.Mesh(part.geo, mat), g = new THREE.Group(); m.scale.setScalar(part.scale); m.castShadow = m.receiveShadow = true; m.name = name; g.add(m); g.name = name; return g; }

// 廢鐵堆的碰撞：把高度格併成幾十個方塊。回傳 {x0,x1,z0,z1,y0,y1}，位置是世界座標
export function moundBoxes(part, x, z, ry = 0, s = 1, y = 0) {
  const { nx, nz, h, cell } = part, L = Uint8Array.from(h, (v) => Math.round(v / 6)), used = new Uint8Array(nx * nz), out = [], c = Math.cos(ry), sn = Math.sin(ry), square = Math.abs(Math.sin(2 * ry)) < .02;
  const level = (i, j) => L[j * nx + i];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const v = level(i, j); if (!v || used[j * nx + i]) continue; let w = 1, d = 1; const cap = square ? 99 : 2;
    while (i + w < nx && w < cap && level(i + w, j) === v && !used[j * nx + i + w]) w++;
    grow: while (j + d < nz && d < cap) { for (let q = 0; q < w; q++) if (level(i + q, j + d) !== v || used[(j + d) * nx + i + q]) break grow; d++; }
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) used[(j + b) * nx + i + a] = 1;
    const cx = (i + w / 2 - nx / 2) * cell * s, cz = (j + d / 2 - nz / 2) * cell * s, hx = w * cell * s / 2, hz = d * cell * s / 2, X = x + cx * c + cz * sn, Z = z - cx * sn + cz * c, ex = square ? Math.abs(hx * c) + Math.abs(hz * sn) : Math.max(hx, hz), ez = square ? Math.abs(hx * sn) + Math.abs(hz * c) : Math.max(hx, hz);
    out.push({ x0: X - ex, x1: X + ex, y0: y, y1: y + v * .6 * s, z0: Z - ez, z1: Z + ez, mat: 'metal' });
  }
  return out;
}
