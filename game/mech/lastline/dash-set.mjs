// 第四章的場景：海上公路、海邊的山和鎮、隧道、斜張橋、風車、浪花。
//   車隊不動、路在動：依照跑了多少公尺（roll）重排同一批實例，路就沒有盡頭。根節點的原點＝車隊正中央的橋面。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { asphalt } from '../zero/highway-set.mjs';
import { harborWater } from '../urban.js';
import { X0, DECK, SEA, HALF, SPAN, TUBE, TOWER, BARS } from './dash-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), none = new THREE.Matrix4().makeScale(0, 0, 0), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
const _m = new THREE.Matrix4(), _p = V(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), _e = new THREE.Euler(), _t = V();
export const C = { stone: [.5, .51, .5], pale: [.66, .68, .67], steel: [.3, .33, .35], dark: [.07, .08, .09], navy: [.055, .075, .1], hull: [.4, .43, .45], red: [.45, .06, .035], amber: [.8, .4, .04], green: [.28, .38, .35],
  lampWarm: [5, 2.7, .9], lampWhite: [4, 4.4, 4.6], lampRed: [6, .22, .08], lampCyan: [.5, 4.2, 5] };
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// 零件合批：頂點色；顏色亮過 1.9 的當燈
export function kit() {
  const list = [];
  const put = (g, tint) => {
    if (g.index) { const f = g.toNonIndexed(); g.dispose(); g = f; }
    const n = g.attributes.position.count, c = new Float32Array(n * 3), uv = g.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('uv', uv); g.setAttribute('seam', uv.clone());
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i)); uv.setXY(i, (nx > nz && nx > ny ? P.getZ(i) : P.getX(i)) * .21, (ny > nx && ny > nz ? P.getZ(i) : P.getY(i)) * .21);
      const k = tint[0] > 1.9 || tint[2] > 1.9 ? 1 : 1 + .16 * Math.min(0, N.getY(i)); for (let j = 0; j < 3; j++) c[i * 3 + j] = tint[j] * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'seam', 'color'].includes(k)) g.deleteAttribute(k); list.push(g);
  };
  const box = (x, y, z, w, h, d, tint, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx || ry || rz) g.applyMatrix4(_m.makeRotationFromEuler(_e.set(rx, ry, rz))); put(g.translate(x, y, z), tint); };
  const tube = (x, y, z, r0, r1, L, tint, axis = 'y', n = 14, open = false) => { const g = new THREE.CylinderGeometry(r0, r1, L, n, 1, open); if (axis === 'z') g.rotateX(Math.PI / 2); if (axis === 'x') g.rotateZ(Math.PI / 2); put(g.translate(x, y, z), tint); };
  const bar = (a, b, w, tint, h = w) => { const A = V(...a), B = V(...b), L = A.distanceTo(B), g = new THREE.BoxGeometry(w, h, L); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), B.clone().sub(A).normalize())); put(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), tint); };
  return { put, box, tube, bar, build() { const g = mergeGeometries(list); for (const q of list) q.dispose(); g.computeBoundingSphere(); return g; } };
}
// 鋼板與水泥共用一個材質：邊緣磨亮、接縫積灰、燈會發光
export function skin(scene, stone = false, gain = { value: 1 }) {   // stone＝水泥；gain＝燈的亮度
  const T = (n, srgb) => { const t = new THREE.TextureLoader().load(new URL('../zero/assets/concrete_wall_008_' + n + '.webp', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(.62); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const src = stone ? { map: T('col', true), normalMap: T('nor') } : scene.getObjectByName('lvl-metal')?.material, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: stone ? .92 : .66, metalness: stone ? 0 : .3, map: src?.map || null, normalMap: src?.normalMap || null, roughnessMap: src?.roughnessMap || null });
  m.normalScale.setScalar(stone ? .9 : .5);
  m.onBeforeCompile = (sh) => { sh.uniforms.lampGain = gain;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 seam; varying vec2 vSeam;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeam = seam;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSeam; float lampOn; uniform float lampGain;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        lampOn = step(1.9, max(vColor.r, vColor.b)); float dirt = dot(diffuseColor.rgb, vec3(.333));
        diffuseColor.rgb = vec3(.62 + dirt * .95);
        vec2 sw = max(fwidth(vSeam), vec2(.0001)), sb = min(vSeam, 1. - vSeam) / sw; float edge = (1. - smoothstep(0., 1.3, min(sb.x, sb.y))) * (1. - smoothstep(.15, .7, max(sw.x, sw.y))) * step(-.5, min(sb.x, sb.y));
        ${stone ? 'vec2 jp = abs(fract(vSeam / vec2(2.5, 3.2)) - .5) * vec2(2.5, 3.2), jw = max(sw, vec2(.02)); float big = step(1.5, max(abs(vSeam.x), abs(vSeam.y))), jt = big * (1. - min(1., min((1.25 - jp.x) / (jw.x + .03), (1.6 - jp.y) / (jw.y + .03)))) * (1. - smoothstep(.3, 1.2, max(sw.x, sw.y))); diffuseColor.rgb *= 1. - .55 * clamp(jt, 0., 1.); diffuseColor.rgb *= 1. - big * .35 * smoothstep(20., 34., vSeam.y);' : ''}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb + vec3(.09) * edge, vec3(0.), lampOn);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lampOn * lampGain * vColor.rgb;');
  };
  m.customProgramCacheKey = () => 'dash-skin-v3' + stone; return m;
}
// 水花：一直朝著鏡頭的軟圓片
export class Spray {
  constructor(parent, n = 420) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.n = n; this.i = 0; this.floor = SEA - DECK + .3; this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.a.usage = this.b.usage = THREE.DynamicDrawUsage; g.setAttribute('at', this.a); g.setAttribute('look', this.b); g.instanceCount = n;
    this.v = new Float32Array(n * 6);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color(.62, .7, .76) } },
      vertexShader: 'attribute vec4 at; attribute vec3 look; varying vec2 vU; varying vec2 vL; varying float vUp; void main(){ vU = uv; vL = look.yz; float c = cos(look.x), s = sin(look.x); vec2 q = mat2(c, s, -s, c) * position.xy * at.w; vUp = q.y / max(at.w, .001) * 2.; vec4 e = modelViewMatrix * vec4(at.xyz, 1.); e.xy += q; gl_Position = projectionMatrix * e; }',
      fragmentShader: `varying vec2 vU; varying vec2 vL; varying float vUp; uniform vec3 tint;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec2 d = vU * 2. - 1.; float r = length(d), k = n(d * 2.6 + vL.y * 31.) * .6 + n(d * 6.5 - vL.y * 17.) * .4; float a = smoothstep(1., .2, r + (k - .5) * 1.15) * vL.x; if (a < .004) discard; float lit = smoothstep(-.75, .85, vUp + (k - .5) * 1.7); gl_FragColor = vec4(tint * mix(vec3(.4, .46, .54), vec3(1.16, 1.1, 1.02), lit), a); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.userData.noAO = true; this.mesh.name = '水花'; parent.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, size, life, grow = 2.2) { const i = this.i = (this.i + 1) % this.n, v = this.v; this.a.setXYZW(i, x, y, z, size); this.b.setXYZ(i, Math.random() * 6.3, 0, Math.random()); v.set([vx, vy, vz, 0, life, size * grow], i * 6); }
  update(dt, wind) {
    const { a, b, v } = this; for (let i = 0; i < this.n; i++) { const o = i * 6; if (!v[o + 4]) continue; const t = v[o + 3] += dt, k = t / v[o + 4]; if (k >= 1) { v[o + 4] = 0; a.setW(i, 0); b.setY(i, 0); continue; }
      v[o + 1] -= 16 * dt; v[o + 2] += (wind - v[o + 2]) * Math.min(1, dt * 1.6); a.setXYZW(i, a.getX(i) + v[o] * dt, Math.max(this.floor, a.getY(i) + v[o + 1] * dt), a.getZ(i) + v[o + 2] * dt, a.getW(i) + (v[o + 5] - a.getW(i)) * Math.min(1, dt * 1.7)); b.setY(i, .62 * Math.min(1, k * 9) * (1 - k) ** 1.3); }
    a.needsUpdate = b.needsUpdate = true;
  }
  clear() { this.v.fill(0); this.a.array.fill(0); this.b.array.fill(0); this.a.needsUpdate = this.b.needsUpdate = true; }
}

const TILE = 1200, SHORE = -64, WIDE = 1080;
// 海邊的地形：沿路方向每 1200 公尺接得起來
const hash = (a, b) => { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t); };
function noise(x, y, n) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), k = (a, b) => hash((a % n + n) % n + n * 7, b); return (k(i, j) * (1 - u) + k(i + 1, j) * u) * (1 - v) + (k(i, j + 1) * (1 - u) + k(i + 1, j + 1) * u) * v; }
function land(z, d) {   // d＝離岸幾公尺
  const w = (k, f) => Math.sin(z / TILE * Math.PI * 2 * k + f);
  const edge = 6 + 5 * w(3, .4) + 3 * w(7, 2), flat = 9 + 3 * w(2, 1) + 2 * Math.sin(d * .03 + w(3, 0));
  // 稜線雜訊：山脊尖、山谷有沖溝；每一層沿路方向的格數都是整數，接縫才對得上
  const hill = smooth(d, 150 + 60 * w(2, 2.2) + 40 * w(5, .3), 800); let rough = .34, amp = .62, keep = 1;
  for (const n of [4, 8, 17, 34]) { const r = 1 - Math.abs(2 * noise(z / TILE * n, d / TILE * n * 1.15 + n, n) - 1), q = r * r; rough += q * amp * keep; keep = Math.min(1, q * 1.5 + .15); amp *= .5; }
  return SEA - DECK - 3 + smooth(d, 0, 12) * (edge + 4) + smooth(d, 12, 60) * (flat - edge + 6) + hill * 265 * rough + smooth(d, 120, 300) * 9 * w(9, d * .05);
}
function landMaterial() {
  const T = (n, s) => { const t = new THREE.TextureLoader().load(new URL('../assets/' + n, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (s) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const m = new THREE.MeshStandardMaterial({ map: T('rock_diff.jpg', true), normalMap: T('rock_nor.jpg'), roughness: .95, vertexColors: true });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `
      vec3 rock = diffuseColor.rgb * 1.15; float g = dot(rock, vec3(.33)), snow = smoothstep(.30, .56, vColor.r + (g - .3) * .55), wood = vColor.g * smoothstep(.62, .3, g + .1);
      diffuseColor.rgb = mix(mix(rock * vec3(.92, .95, 1.), vec3(.68, .73, .8) * (.86 + g * .3), snow), vec3(.045, .065, .06), wood) * vColor.b;`); };
  m.customProgramCacheKey = () => 'dash-land-v1'; return m;
}
function landGeo(nz = 132, nx = 70) {
  const g = new THREE.PlaneGeometry(1, 1, nx, nz), P = g.attributes.position, U = g.attributes.uv, c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const f = P.getX(i) + .5, z = P.getY(i) * TILE, d = WIDE * f ** 1.9; P.setXYZ(i, SHORE - d, land(z, d), -z); U.setXY(i, d / 26, z / 25); }
  g.computeVertexNormals(); const N = g.attributes.normal;
  // 接縫兩側的法線要一樣
  for (let i = 0; i <= nx; i++) { const a = i, b = nz * (nx + 1) + i, n = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); }
  for (let i = 0; i < P.count; i++) { const d = SHORE - P.getX(i), y = P.getY(i) - SEA + DECK; c[i * 3] = smooth(N.getY(i), .62, .93) * smooth(y, 1.5, 6); c[i * 3 + 1] = smooth(d, 210, 300) * (1 - smooth(d, 640, 900)) * .85 * smooth(N.getY(i), .45, .75); c[i * 3 + 2] = (.7 + .3 * smooth(y, 0, 5)) * (.72 + .28 * smooth(N.getY(i), .3, .8)); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

export function buildDash(scene) {
  const root = new THREE.Group(); root.name = '海上公路'; root.position.set(X0, DECK, 0); scene.add(root);
  const mat = skin(scene), stone = skin(scene, true), lit = { value: .7 }, tubeM = skin(scene, true, lit), sets = [];
  const inst = (geo, n, name, material = mat, cast = true) => { const im = new THREE.InstancedMesh(geo, material, n); im.name = name; im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) im.setMatrixAt(i, none); root.add(im); sets.push(im); return im; };
  const at = (im, i, x, y, z, on = true, sy = 1, ry = 0) => im.setMatrixAt(i, on ? _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, sy, 1)) : none);

  // ---- 橋面一段 48 公尺：鋼箱樑、護欄、路燈、橋墩
  const N = 50, BACK = 9, H = SPAN / 2, road = asphalt(10.425), rg = new THREE.PlaneGeometry(HALF * 2 - .4, SPAN, 6, 6).rotateX(-Math.PI / 2), uv = rg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, rg.attributes.position.getX(i) / 3.2, rg.attributes.position.getZ(i) / 3.2);
  const bend = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); rg.setAttribute('spanBend', bend); const deck = inst(rg, N, '海上公路・路面', road, false);
  const K = kit();
  K.box(0, -.55, 0, HALF * 2, 1, SPAN, C.stone); K.box(0, -2.2, 0, 13, 2.6, SPAN, C.pale); for (const s of [-1, 1]) {
    K.box(s * 9, -1.4, 0, 5.6, .5, SPAN, C.pale, 0, 0, s * .22); K.box(s * (HALF - .15), .45, 0, .34, .9, SPAN, C.stone); K.box(s * (HALF - .15), 1.35, 0, .12, .12, SPAN, C.pale); K.box(s * (HALF - .15), 1.0, 0, .09, .09, SPAN, C.pale);
    for (let i = 0; i < 12; i++) K.box(s * (HALF - .15), 1.1, -H + 2 + i * 4, .1, .6, .1, C.pale); for (let i = 0; i < 6; i++) K.box(s * (HALF - .34), .62, -H + 4 + i * 8, .05, .13, .3, C.lampWarm);
    for (const z of [-H + 1]) { K.tube(s * (HALF + .25), 6, z, .12, .17, 12, C.pale, 'y', 8); K.bar([s * (HALF + .25), 12, z], [s * (HALF - 3), 13, z], .16, C.pale); K.box(s * (HALF - 3.4), 12.95, z, 1.5, .18, .5, C.steel); K.box(s * (HALF - 3.4), 12.83, z, 1.2, .06, .34, C.lampWarm); }
  }
  for (const z of [-H, H - .6]) K.box(0, -2.3, z + .3, 14.4, 3, .5, C.steel);
  const body = inst(K.build(), N, '海上公路・橋身', stone);
  const P = kit(); P.box(0, -5, 0, 17, 3, 4, C.stone); P.box(0, -10, 0, 7, 8, 3.4, C.stone); P.box(0, -17, 0, 15, 7, 10, C.stone); P.box(0, -15.4, 0, 15.2, .5, 10.2, C.dark); for (const s of [-1, 1]) P.box(s * 7.7, -14.2, 0, .3, .7, 2.4, C.amber); const pier = inst(P.build(), N, '海上公路・橋墩', stone);
  // 斷掉的橋：k 段往下掉了幾公尺
  const fall = new Map();

  // ---- 斜張橋的塔與索
  const T = kit(), leg = TOWER.leg; for (const s of [-1, 1]) {
    T.bar([s * leg, -20, 0], [s * leg, 70, 0], 5, C.green, 6.4); T.bar([s * leg, 69, 0], [s * 7, TOWER.top, 0], 4.2, C.green, 5.4); T.box(s * leg, 42, 0, 5.3, .5, 6.7, C.steel);
    T.box(s * leg, 74, 3.1, 1, 1, .4, C.lampRed); T.box(s * 7, TOWER.top + 1.4, 0, 1.4, 1.4, 1.4, C.lampRed); T.box(s * (leg + 2.6), 18, 0, .2, 12, 1, C.lampWarm);
  }
  T.box(0, 63.5, 0, leg * 2, 7, 5, C.green); T.box(0, TOWER.top - 9, 0, 15, 5, 4.4, C.green); T.box(0, -6, 0, leg * 2, 5, 6, C.green); T.box(0, -18, 0, 48, 8, 18, C.stone); for (const x of [-8, 0, 8]) T.box(x, 63.5, 2.7, 3.4, 1.1, .3, C.lampWarm);
  const tower = inst(T.build(), 2, '海上公路・主塔'), cg = new THREE.CylinderGeometry(.16, .16, 1, 6, 1, true).rotateX(Math.PI / 2).toNonIndexed(), ck = kit(); ck.put(cg, C.pale); const cable = inst(ck.build(), 96, '海上公路・斜索', mat, false);

  // ---- 橫在路上的東西
  const bars = {}; for (const [kind, B] of Object.entries(BARS)) {
    const b = kit(), y = (B.y0 + B.y1) / 2, h = B.y1 - B.y0;
    if (kind === 'sign') { for (const s of [-1, 1]) b.tube(s * (HALF + .7), 12.5, 0, .38, .5, 29, C.pale, 'y', 12); for (const yy of [B.y0 + 1.2, B.y1 - .4]) b.tube(0, yy, 0, .28, .28, HALF * 2 + 2.4, C.pale, 'x', 10); for (let x = -11; x < 11; x += 2.2) b.bar([x, B.y0 + 1.2, 0], [x + 2.2, B.y1 - .4, 0], .16, C.pale); for (const x of [-5.6, 5.6]) b.box(x, y, .5, 9.6, 5.6, .25, C.steel); }
    if (kind === 'foot') { b.box(0, B.y0 + 1, 0, B.half * 2, 1.6, 6.4, C.green); b.box(0, B.y1 - .4, 0, B.half * 2, .6, 6.8, C.steel); for (const s of [-1, 1]) for (let x = -B.half + 2; x < B.half; x += 5) { b.box(x, y, s * 3.1, .4, h - 1, .3, C.green); b.box(x + 2.5, y + .6, s * 3.05, 4.2, 2.6, .1, x % 3 ? C.lampWarm : C.dark); } for (const x of [-B.half + 4, -20, 20, B.half - 4]) b.tube(x, B.y0 / 2 - 8, 0, 1.5, 1.8, B.y0 + 18, C.stone, 'y', 12); b.box(0, B.y0 + 1.1, 3.3, 24, .8, .1, C.amber); for (let x = -11; x <= 11; x += 5.5) b.box(x, B.y0 - .1, 3.3, 1, .5, .3, C.lampRed); }
    if (kind === 'high') { b.box(0, y, 0, B.half * 2, 3.4, 15, C.stone); b.box(0, y - 4.2, 0, B.half * 2, 5, 8, C.pale); for (const s of [-1, 1]) { b.box(0, y + 3, s * 7.3, B.half * 2, 2.6, .4, C.stone); b.box(0, y - 1.2, s * 7.6, 70, .7, .1, C.amber); } for (let x = -B.half + 30; x < B.half; x += 60) if (Math.abs(x) > 20) { b.box(x, y / 2 - 13, 0, 6, y + 22, 5, C.stone); b.box(x, y - 8, 0, 14, 4, 7, C.stone); } for (let x = -90; x <= 90; x += 15) b.box(x, y - 7, 4.1, 1.4, .5, .3, C.lampRed); for (let x = -B.half + 10; x < B.half; x += 22) b.box(x, y + 3.6, 6.8, 5, 2.4, .4, C.lampWarm); }
    bars[kind] = inst(b.build(), 2, '橫過公路・' + kind, kind === 'high' ? stone : mat);
  }
  // 路牌：藍底白字
  const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 300; const sx = sc.getContext('2d'); const paint = () => { sx.fillStyle = '#0b3f8f'; sx.fillRect(0, 0, 1024, 300); sx.strokeStyle = '#fff'; sx.lineWidth = 7; sx.strokeRect(10, 10, 488, 280); sx.strokeRect(526, 10, 488, 280); sx.fillStyle = '#fff'; sx.textAlign = 'center'; sx.font = '700 78px "Zen Kaku Gothic New","Noto Sans JP",sans-serif'; sx.fillText('海峡大橋', 254, 128); sx.fillText('東の岬', 770, 128); sx.font = '700 56px "Zen Kaku Gothic New",sans-serif'; sx.fillText('↑  12 km', 254, 226); sx.fillText('↗  出口 3', 770, 226); }; paint();
  const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8; document.fonts?.load?.('700 78px "Zen Kaku Gothic New"').then(() => { paint(); st.needsUpdate = true; }, () => {});
  const board = inst(new THREE.PlaneGeometry(20.6, 5.6).translate(0, 23.5, .66), 2, '路牌', new THREE.MeshStandardMaterial({ map: st, roughness: .5, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .35 }), false);

  // ---- 海邊：山、樹、鎮
  const lg = landGeo(), lm = landMaterial(), tk = kit(), hk = kit(), R = rnd(77), pine = [.028, .048, .042], frost = [.42, .47, .52];
  for (let i = 0; i < 760; i++) { const z = (R() - .5) * (TILE - 8), d = 60 + 620 * R() ** 1.2, y = land(-z, d), h = 7 + R() * 9; if (d < 170 && R() < .72) continue; for (const [r, y0, L, c] of [[.3, .1, .62, pine], [.21, .42, .6, R() < .5 ? frost : pine]]) { const g = new THREE.ConeGeometry(h * r, h * L, 6, 1, true); tk.put(g.translate(SHORE - d, y + h * (y0 + L / 2), z), c); } }
  const walls = [[.36, .32, .26], [.17, .21, .24], [.3, .17, .12], [.4, .39, .36], [.24, .25, .2], [.13, .1, .09]];
  for (let i = 0; i < 150; i++) {
    const z = (R() - .5) * (TILE - 26), d = 34 + R() * 128, x = SHORE - d, y = land(-z, d) - 1, w = 8 + R() * 8, l = 8 + R() * 9, big = R() < .16, h = big ? 14 + R() * 18 : 5 + R() * 3.4, c = walls[Math.floor(R() * 6)];
    hk.box(x, y + h / 2, z, w, h, l, c); if (big) { hk.box(x, y + h + .3, z, w + .6, .6, l + .6, frost); hk.box(x + 1, y + h + 1.4, z, 2.6, 2.2, 2.6, C.steel); } else for (const s of [-1, 1]) hk.box(x, y + h + w * .16, z + s * l * .24, w + 1.2, .35, l * .62, frost, s * .5);
    if (big) for (let r = 1; r < Math.floor(h / 3.4); r++) { hk.box(x + w / 2 + .55, y + .9 + r * 3.4, z, 1.1, .22, l * .94, C.pale); hk.box(x + w / 2 + 1.05, y + 1.45 + r * 3.4, z, .1, 1, l * .94, r % 2 ? c : C.steel); }
    const rows = big ? Math.floor(h / 3.4) : 2; for (let r = 0; r < rows; r++) for (let q = -1; q <= 1; q++) if (R() < .56) hk.box(x + w / 2 + .03, y + 1.9 + r * (big ? 3.4 : 2.6), z + q * l * .3, .08, 1.3, l * .17, R() < .7 ? C.lampWarm : C.dark);
  }
  for (let z = -TILE / 2 + 10; z < TILE / 2; z += 40) { hk.tube(SHORE - 26, land(-z, 26) + 4, z, .12, .16, 8, C.steel, 'y', 6); hk.box(SHORE - 25, land(-z, 26) + 8, z, 1.4, .2, .4, C.lampWarm); }
  const tg = tk.build(), hg = hk.build(), tiles = [0, 1, 2, 3].map((i) => { const g = new THREE.Group(); g.name = '海岸'; const a = new THREE.Mesh(lg, lm), b = new THREE.Mesh(tg, mat), c = new THREE.Mesh(hg, mat); for (const m of [a, b, c]) { m.receiveShadow = true; g.add(m); } c.castShadow = true; root.add(g); return g; });

  // ---- 隧道：一環 20 公尺
  const RING = 20, rings = 72, arch = (r, L, tint, k, y0 = -1) => { const s = new THREE.Shape(), h = TUBE.top - r * .72; s.moveTo(-r, y0); s.lineTo(-r, h - r * .28); s.bezierCurveTo(-r, TUBE.top, r, TUBE.top, r, h - r * .28); s.lineTo(r, y0); const o = r + 1.6; s.lineTo(o, y0); s.lineTo(o, h - r * .28); s.bezierCurveTo(o, TUBE.top + 2.2, -o, TUBE.top + 2.2, -o, h - r * .28); s.lineTo(-o, y0); s.closePath(); k.put(new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false, curveSegments: 9 }).translate(0, 0, -L / 2), tint); };
  const tr = kit(); arch(TUBE.half, RING, [.62, .6, .56], tr); arch(TUBE.half - .55, 1.1, [.24, .24, .24], tr); for (const s of [-1, 1]) {
    tr.box(s * 16.8, -.7, 0, 10.6, 1, RING, C.stone); tr.box(s * 21.4, 4, 0, .3, 6, RING - 2, C.pale); tr.box(s * 21.2, 7.4, 0, .4, .3, RING - 2, C.lampWarm); tr.box(s * 20.6, 12, 0, .8, .8, RING, C.steel); tr.tube(s * 20.5, 14.2, 0, .42, .42, RING, C.red, 'z', 8, true);
    tr.box(s * 13.2, 31.6, 0, 3, .5, 9, C.dark, 0, 0, -s * .6); tr.box(s * 13, 31.2, 0, 2.2, .3, 8, C.lampWarm, 0, 0, -s * .6); }
  const ring = inst(tr.build(), rings, '隧道', tubeM, false);
  const fk = kit(); for (const x of [-5.5, 5.5]) { fk.tube(x, 34, 0, 1.7, 1.7, 8, C.pale, 'z', 18, true); fk.tube(x, 34, 0, 1.3, 1.3, 6, C.dark, 'z', 14); fk.box(x, 36.4, 0, .4, 2.4, 3, C.steel); } const fans = inst(fk.build(), 14, '隧道・風機', mat, false);
  const mk = kit(); { const s = new THREE.Shape(), w = 48, h = 58, r = TUBE.half, b = TUBE.top - r * .72 - r * .28; s.moveTo(-w, -18); s.lineTo(-w, h - 12); s.lineTo(-w + 14, h); s.lineTo(w - 14, h); s.lineTo(w, h - 12); s.lineTo(w, -18); s.lineTo(r, -18); s.lineTo(r, b); s.bezierCurveTo(r, TUBE.top, -r, TUBE.top, -r, b); s.lineTo(-r, -18); s.closePath(); mk.put(new THREE.ExtrudeGeometry(s, { depth: 5, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -5), C.stone);
    mk.box(0, h + .6, -2, 70, 1.6, 7, C.pale); mk.box(0, 46, .12, 34, 1.4, .3, C.amber); for (let x = -26; x <= 26; x += 6.5) mk.box(x, 43.4, .2, 1.6, .7, .4, C.lampWarm); for (const s of [-1, 1]) { mk.box(s * 27, 14, .3, 3.4, 30, .6, C.steel); mk.box(s * 27, 14, .7, .5, 27, .3, C.lampWarm); } }
  const mg = mk.build(), hill = (() => {
    const g = new THREE.PlaneGeometry(1, 1, 90, 34), p = g.attributes.position, u = g.attributes.uv, c = new Float32Array(p.count * 3), w = (x, z) => Math.sin(x * .019 + 1.1) * Math.cos(z * .023) * .5 + Math.sin(x * .052 + z * .037) * .28 + Math.sin(x * .11 - z * .09) * .12;
    for (let i = 0; i < p.count; i++) { const fx = p.getX(i) * 2, x = 760 * Math.sign(fx) * Math.abs(fx) ** 1.7 - 60, d = 430 * (p.getY(i) + .5) ** 1.35, side = x > 0 ? 1 - smooth(x, 60, 300) : 1 - .25 * smooth(-x, 300, 760), front = smooth(d, 0, 170); let y = -26 + (72 + 135 * front + w(x, d) * 44 * (.3 + front)) * side; const near = 1 - smooth(Math.abs(x), 40, 120); y = Math.max(y, near * 60 - 30 * (1 - near)); if (Math.abs(x) > 44 && d < 60) y -= (1 - d / 60) * 34 * smooth(Math.abs(x), 44, 90); p.setXYZ(i, x, y, -d); u.setXY(i, x / 25, d / 25); }
    g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { c[i * 3] = smooth(Math.abs(n.getY(i)), .6, .92); c[i * 3 + 1] = .35 * smooth(p.getY(i), 60, 120); c[i * 3 + 2] = .95; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })();
  lm.side = THREE.DoubleSide;
  const caps = [0, 1].map((i) => { const g = new THREE.Group(); g.name = i ? '隧道・出口' : '隧道・洞口'; const a = new THREE.Mesh(mg, stone), b = new THREE.Mesh(hill, lm); a.castShadow = a.receiveShadow = b.receiveShadow = true; g.add(a, b); if (i) g.rotation.y = Math.PI; g.visible = false; root.add(g); return g; });
  const dimM = new THREE.MeshBasicMaterial({ color: new THREE.Color(.10, .055, .02), fog: false }), glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 1.3), fog: false }), plug = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), dimM); plug.name = '隧道・盡頭'; plug.visible = false; root.add(plug);
  const back = new THREE.Mesh(plug.geometry, dimM); back.rotation.y = Math.PI; back.visible = false; root.add(back);

  // ---- 海、浪花、風車、雪
  const water = harborWater('x', 9e5), flow = { value: 0 }, old = water.onBeforeCompile;
  water.onBeforeCompile = (sh, r) => { old(sh, r); sh.uniforms.seaFlow = flow; sh.vertexShader = sh.vertexShader.replace('varying vec2 vSea;', 'varying vec2 vSea; uniform float seaFlow;').replace('vSea=(modelMatrix*vec4(transformed,1.0)).xz;', 'vSea=(modelMatrix*vec4(transformed,1.0)).xz-vec2(0.,seaFlow);'); };
  water.customProgramCacheKey = () => 'dash-water-v1'; const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 24, 24).rotateX(-Math.PI / 2), water); sea.name = '海上公路・海'; sea.receiveShadow = true; sea.userData.noAO = true; sea.position.y = SEA - DECK; root.add(sea);
  sea.onBeforeRender = () => { water.userData.seaTime.value = performance.now() * .001; };
  const foamN = 170, fr = rnd(9), foamAt = Array.from({ length: foamN }, () => [(fr() - .3) * 620, fr() * 1500, 6 + fr() * 22, .6 + fr() * 1.8]), foamT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'), r = rnd(5); for (let i = 0; i < 240; i++) { const a = r() * 6.28, d = r() ** .6, px = 32 + Math.cos(a) * d * 25, py = 128 + Math.sin(a) * d * 118; x.fillStyle = `rgba(255,255,255,${.1 + r() * .4})`; x.beginPath(); x.ellipse(px, py, 1 + r() * 4, 3 + r() * 13, 0, 0, 7); x.fill(); } return new THREE.CanvasTexture(c); })();
  const foam = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), foamN, '浪花', new THREE.MeshBasicMaterial({ map: foamT, color: 0x9fb0b8, transparent: true, opacity: .5, depthWrite: false }), false); foam.receiveShadow = false; foam.userData.noAO = true;
  const w1 = kit(), w2 = kit(); w1.tube(0, 40, 0, 1.5, 2.6, 112, C.pale, 'y', 14); w1.tube(0, 97, -1, 1.9, 1.9, 9, C.pale, 'z', 14); w1.box(0, 99.4, -1, .9, .9, .9, C.lampRed); w1.tube(0, -13, 0, 5, 5, 6, C.amber, 'y', 14); for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(2.6, 48, .5).translate(0, 25, 0), q = g.attributes.position; for (let j = 0; j < q.count; j++) if (q.getY(j) > 30) q.setX(j, q.getX(j) * .28); g.rotateZ(i * Math.PI * 2 / 3); w2.put(g, C.pale); }
  const mast = inst(w1.build(), 9, '風車', mat, false), blade = inst(w2.build(), 9, '風車・葉片', mat, false), wr = rnd(31), mills = Array.from({ length: 9 }, (_, i) => [300 + wr() * 620, i * 400 + wr() * 160, wr() * 6]);
  const SN = 420, sp = new Float32Array(SN * 6), se = new Float32Array(SN * 2); for (let i = 0; i < SN; i++) { const x = Math.random() * 120 - 60, y = Math.random() * 70 - 32, z = Math.random() * 200; sp.set([x, y, z, x, y, z], i * 6); se[i * 2 + 1] = 1; } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('end', new THREE.BufferAttribute(se, 1));
  const snowM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { roll: { value: 0 }, eye: { value: V() }, a: { value: .3 }, len: { value: 2.4 } }, vertexShader: 'attribute float end; uniform float roll, len; uniform vec3 eye; varying float vA; void main(){ vec3 p = position; p.z = mod(p.z + roll - eye.z, 200.) - 130.; p.xy = mod(p.xy - eye.xy + 60., 120.) - 60.; float d = length(p); p.z += end * len; vA = smoothstep(4., 14., d) * smoothstep(100., 40., d) * (1. - end * .8); gl_Position = projectionMatrix * viewMatrix * vec4(p + eye, 1.); }', fragmentShader: 'uniform float a; varying float vA; void main(){ gl_FragColor = vec4(vec3(.8, .88, 1.) * a * vA, 1.); }' });
  const snow = new THREE.LineSegments(sg, snowM); snow.frustumCulled = false; snow.name = '飛雪'; snow.userData.noAO = true; scene.add(snow);
  const spray = new Spray(root);

  let seen = NaN, last = null;
  // o＝{roll, door, gate, shore, bridge, bars}：door／gate 是洞口與出口的位置（跑到第幾公尺）；shore＝海岸到哪裡為止；bridge＝斜張橋從哪裡開始
  function scroll(o, eye) {
    last = o; const { roll, door = null, gate = null, shore = Infinity, bridge = Infinity } = o, Z = (s) => roll - s, inside = (s) => door !== null && s > door && (gate === null || s < gate);
    flow.value = roll % 5000; const base = Math.floor(roll / SPAN);
    for (let i = 0; i < N; i++) {
      const k = base + i - BACK, s = k * SPAN + H, z = Z(s), dy = fall.get(k) || 0; if (dy > 200) { at(deck, i, 0, 0, 0, false); at(body, i, 0, 0, 0, false); at(pier, i, 0, 0, 0, false); continue; }
      const tilt = dy ? _q.setFromEuler(_e.set(dy * .011, 0, dy * .007 * (k % 2 ? 1 : -1))) : null; if (tilt) { _m.compose(_p.set(0, -dy, z), tilt, _s.set(1, 1, 1)); deck.setMatrixAt(i, _m); body.setMatrixAt(i, _m); } else { at(deck, i, 0, 0, z); at(body, i, 0, 0, z, !inside(s)); }
      at(pier, i, 0, dy ? -dy * .3 : 0, Z(k * SPAN), !inside(k * SPAN)); if (seen !== base) bend.setXY(i, 0, (k % 4000) * SPAN + H);
    }
    if (seen !== base) { bend.needsUpdate = true; seen = base; }
    // 主塔與斜索
    const n0 = Math.max(0, Math.round((roll - bridge) / TOWER.gap)); let c = 0;
    for (let i = 0; i < 2; i++) { const s = bridge + (n0 + i) * TOWER.gap, on = bridge < Infinity && !o.noTower && s > roll - 420; at(tower, i, 0, 0, Z(s), on);
      for (const sd of [-1, 1]) for (let j = 0; j < 12; j++) for (const f of [-1, 1]) { const d = f * (34 + j * 33), a = _p.set(sd * 7.4, TOWER.top - 6 - j * 1.5, Z(s)), b = _t.set(sd * (HALF - .2), .6, Z(s) - d), L = a.distanceTo(b); if (c < 96) cable.setMatrixAt(c++, on ? _m.compose(V().addVectors(a, b).multiplyScalar(.5), _q.setFromUnitVectors(V(0, 0, 1), b.clone().sub(a).normalize()), _s.set(1, 1, L)) : none); } }
    for (const k in bars) { const L = (o.bars || []).filter((b) => b.kind === k && !b.gone).slice(0, 2); for (let i = 0; i < 2; i++) { at(bars[k], i, 0, 0, L[i] ? Z(L[i].s) : 0, !!L[i]); if (k === 'sign') at(board, i, 0, 0, L[i] ? Z(L[i].s) : 0, !!L[i]); } }
    // 海岸
    const t0 = Math.floor((roll - 700) / TILE); tiles.forEach((g, i) => { const k = t0 + ((i - t0) % 4 + 4) % 4, s = k * TILE + TILE / 2; g.position.z = Z(s); g.visible = s < shore - TILE / 2 && !(inside(roll) && inside(roll + 60)); });
    // 隧道
    const r0 = Math.floor(roll / RING) - 18; let a = 0, f = 0; for (let i = 0; i < rings; i++) { const s = (r0 + i) * RING + RING / 2; if (!inside(s)) continue; at(ring, a++, 0, 0, Z(s)); if ((r0 + i) % 5 === 0 && f < 14) at(fans, f++, 0, 0, Z(s)); } for (; a < rings; a++) at(ring, a, 0, 0, 0, false); for (; f < 14; f++) at(fans, f, 0, 0, 0, false);
    caps[0].visible = door !== null && Z(door) < 700 && Z(door) > -2300; if (door !== null) caps[0].position.z = Z(door); caps[1].visible = gate !== null && Z(gate) > -900 && Z(gate) < 1600; if (gate !== null) caps[1].position.z = Z(gate);
    const end = Z((r0 + rings) * RING); plug.visible = door !== null && (gate === null || Z(gate) < end) && inside(roll + 400) ; plug.position.set(0, 16, end); plug.material = dimM;
    back.visible = door !== null && inside(roll - 330) && Z(door) > 360; back.position.set(0, 16, 355); void glowM;
    const out = !(inside(roll) && inside(roll - 60)); sea.visible = foam.visible = out || gate !== null; for (let i = 0; i < foamN; i++) { const [x, z, l, w] = foamAt[i], zz = ((z + roll) % 1500) - 1150; foam.setMatrixAt(i, Math.abs(x) < 14 ? none : _m.compose(_p.set(x, SEA - DECK + .22, zz), _q.identity(), _s.set(w * 2, 1, l))); }
    const sp2 = performance.now() * .0011; mills.forEach(([x, z, p], i) => { const zz = ((z + roll) % 3600) - 2900; at(mast, i, x, 0, zz, out); blade.setMatrixAt(i, out ? _m.compose(_p.set(x, 97, zz + 4), _q.setFromEuler(_e.set(0, 0, sp2 + p)), _s.set(1, 1, 1)) : none); });
    for (const m of sets) m.instanceMatrix.needsUpdate = true;
    snow.visible = squeezeOut(o); snowM.uniforms.roll.value = roll % 200; if (eye) snowM.uniforms.eye.value.copy(eye);
  }
  const squeezeOut = (o) => o.door === null || o.door === undefined || o.roll < o.door || o.gate != null && o.roll > o.gate;
  return { root, mat, spray, sea, snow, fall, scroll, tiles, get last() { return last; }, show(on) { root.visible = snow.visible = on; } };
}
