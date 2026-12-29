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

// 不是鐵的東西：同一套貼圖座標，顏色換成木紋、水泥、麻布
const KINDFN = ' float kh(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453); } float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(kh(i), kh(i + vec2(1,0)), f.x), mix(kh(i + vec2(0,1)), kh(i + vec2(1,1)), f.x), f.y); }';
const KIND = { get trunk() { return this.wood.replace('if (abs(vSp.z) > .06 && abs(vSp.z) < .2) g = g.yx;', 'g = g.yx;'); },
  wood: `{ vec2 g = sUv / .42; if (abs(vSp.z) > .06 && abs(vSp.z) < .2) g = g.yx; float id = floor(g.y / .24), nearK = 1. - smoothstep(.004, .03, fwidth(g.y)); g.x += id * 3.7 + vSw.x * .0; float ring = kn(vec2(g.x * .9, g.y * 11. + kn(g * vec2(1.3, 5.)) * 2.4)), fib = kn(vec2(g.x * 5., g.y * 130.)), knot = smoothstep(.80, .92, kn(vec2(g.x * 1.7, g.y * 6.) + 9.)), damp = smoothstep(.35, .75, kn(vSw.xz * .5 + vSw.y * .4));
    vec3 w = mix(vec3(.105, .072, .044), vec3(.250, .186, .122), ring * .75 + .2) * mix(1., .62 + .7 * fib, nearK); w = mix(w, vec3(dot(w, vec3(.34))) * vec3(1.06, 1.0, .92), .42); w *= mix(1., .45, knot) * mix(1., .58, damp); w *= .45 + pow(vColor.g, 1.2) * 1.9; diffuseColor.rgb = w * mix(.25, 1., ao); sRust = 1.; }`,
  stone: `{ vec2 g = sUv / .42; float big = kn(g * .7), mid = kn(g * 3.1 + 4.), run = kn(vec2(g.x * 4.5, g.y * .35)), grit = kn(g * 60.) - .5, nearK = 1. - smoothstep(.004, .03, fwidth(g.x) + fwidth(g.y)); float board = smoothstep(.03, .0, abs(fract(g.y / .62) - .5) * .62) * (1. - abs(sN.y)) * (1. - smoothstep(.02, .2, fwidth(g.y)));
    vec3 q = pow(vColor.rgb, vec3(2.2)) * mix(.80, 1.18, big * .6 + mid * .4) * (1. + grit * .34 * nearK); q *= 1. - .34 * smoothstep(.50, .82, run) * (1. - abs(sN.y)); q *= 1. - board * .30; q = mix(q, q * vec3(.58, .60, .52), smoothstep(.58, .8, kn(g * 1.1 + 30.)) * .6); float pit = smoothstep(.80, .9, kn(g * 9.)); q *= 1. - pit * .35 * nearK; diffuseColor.rgb = q * mix(.25, 1., ao); sRust = 1.; }`,
  sack: `{ vec2 g = sUv / .42; float nearK = 1. - smoothstep(.002, .010, fwidth(g.x) + fwidth(g.y)), weave = (.5 + .5 * sin(g.x * 520.)) * (.5 + .5 * sin(g.y * 520.)); vec3 q = pow(vColor.rgb, vec3(2.2)) * (.72 + .5 * kn(g * 5.)) * mix(1., .72 + .56 * weave, nearK); q = mix(q, vec3(.075, .058, .040), smoothstep(.50, .85, kn(g * 1.8 + 11.)) * .6); diffuseColor.rgb = q * mix(.25, 1., ao); sRust = 1.; }`,
};
// 漆面剝落、鏽、灰塵：同一張鏽鐵掃描圖，依世界方向從三面貼；up＝頂面積的灰
export function scrapMaterial(rust, { dust = [.36, .29, .21], wear = 0, double = true, panel = 0, tint = null, kind = '', matte = false } = {}) {   // panel＝鋼板多大一塊（大機甲用：接縫、每塊深淺不同、往下流的鏽水）；tint＝整台換漆色；kind＝wood 木頭、stone 水泥、sack 麻布；matte＝霧面（柏油、結霜的鋼）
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
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vSp; varying vec3 vSw; uniform vec3 scrapDust; uniform float scrapWear;${kind ? KINDFN : ''} vec3 sN, sT, sB; vec2 sUv; float sRust, sDust;`)
      .replace('#include <map_fragment>', `
        { vec3 fN = normalize(cross(dFdx(vSp), dFdy(vSp)) + vec3(0., 1e-9, 0.)); vec3 aN = abs(fN);
          if (aN.y > aN.x && aN.y > aN.z) { sUv = vSp.xz; sT = vec3(1.,0.,0.); sB = vec3(0.,0.,1.); } else if (aN.x > aN.z) { sUv = vSp.zy; sT = vec3(0.,0.,1.); sB = vec3(0.,1.,0.); } else { sUv = vSp.xy; sT = vec3(1.,0.,0.); sB = vec3(0.,1.,0.); }
          sUv *= .42; vec2 gx = dFdx(vSp.xy + vSp.zz) * .42, gy = dFdy(vSp.xy + vSp.zz) * .42;
          sN = normalize(cross(dFdx(vSw), dFdy(vSw)) + vec3(0., 1e-9, 0.)); }`)
      .replace('#include <color_fragment>', `
        { vec3 t = texture2D(map, sUv).rgb, far = texture2D(map, sUv * .19 + .37).rgb; float L = dot(t, vec3(.333)), F = dot(far, vec3(.333));
          float ao = vColor.a, wear = smoothstep(.27, .43, L * .55 + F * .75 + (1. - ao) * .08 - scrapWear);
          sRust = wear; vec3 paint = pow(vColor.rgb, vec3(2.2)) * mix(.62, 1.28, smoothstep(.04, .34, L));${tint ? ` paint = mix(paint, vec3(dot(paint, vec3(.3, .5, .2))) * vec3(${tint.map((x) => x.toFixed(3)).join()}), .85);` : ''}${panel ? `
          { vec2 g = sUv / .42 / vec2(${panel.toFixed(2)}, ${(panel * .72).toFixed(2)}); float row = floor(g.y); g.x += .5 * mod(row, 2.); vec2 id = vec2(floor(g.x), row), f = abs(fract(g) - .5), w = fwidth(g); float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), e = max(smoothstep(.5 - .016 - w.x, .5 - .008, f.x), smoothstep(.5 - .022 - w.y, .5 - .011, f.y)) * (1. - smoothstep(.10, .5, max(w.x, w.y)));
            float run = texture2D(map, vec2(sUv.x * 1.7, sUv.y * .10 + h)).g; paint *= mix(.88, 1.10, h) * mix(1., .55, e); paint = mix(paint, vec3(.055, .032, .018), smoothstep(.22, .40, run) * .28 * (1. - abs(sN.y))); wear *= .55 + .45 * h; }` : ''} vec3 rusty = t * vec3(1.02, .80, .62) * mix(.9, 1.35, F * 2.);
          diffuseColor.rgb = mix(paint, mix(rusty, paint, .35), wear);
${kind ? KIND[kind] : ''}
          sDust = smoothstep(.45, .95, sN.y) * smoothstep(.10, .34, F + .10) * .34; diffuseColor.rgb = mix(diffuseColor.rgb, scrapDust * (.55 + L * 1.4), sDust);
          diffuseColor.rgb *= mix(.22, 1., ao); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(' + (panel ? '.62' : '.46 - scrapWear * .6') + ', .88, sRust), .95, sDust * (1. - scrapWear * 3.));' + (kind ? ' roughnessFactor = max(roughnessFactor, .86);' : matte ? ' roughnessFactor = max(roughnessFactor, .74);' : ''))
      .replace('#include <metalnessmap_fragment>', '' + (kind ? 'float metalnessFactor = 0.;' : 'float metalnessFactor = mix(' + (matte ? '.18' : '.42') + ', .12, max(sRust, sDust));'))
      .replace('#include <normal_fragment_maps>', `
        { vec3 n = texture2D(normalMap, sUv).xyz * 2. - 1.; n.xy *= normalScale * (1. - sDust * .6)${kind ? ' * .35' : ''}; float fade = 1. - smoothstep(.02, .12, max(fwidth(sUv.x), fwidth(sUv.y)));
          vec3 P = -vViewPosition, dx = dFdx(P), dy = dFdy(P); vec2 ux = dFdx(sUv), uy = dFdy(sUv); float det = ux.x * uy.y - ux.y * uy.x;
          if (abs(det) > 1e-12) { vec3 T = normalize((dx * uy.y - dy * ux.y) * sign(det)), B = normalize((dy * ux.x - dx * uy.x) * sign(det)); normal = normalize(normal * max(.3, n.z) + (T * n.x + B * n.y) * fade); } }`)
      .replace('#include <opaque_fragment>', `if (!(dot(outgoingLight, vec3(1.)) < 60.)) outgoingLight = diffuseColor.rgb;   // 退化三角形的法線會算出無限大，光暈會整片爆開
        #include <opaque_fragment>`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(.25, 1., vColor.a); reflectedLight.indirectSpecular *= vColor.a * vColor.a;');
  };
  m.customProgramCacheKey = () => 'ember-scrap-v5-' + panel + (tint || '') + kind + (matte ? 'm' : ''); return m;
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
