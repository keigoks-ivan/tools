// 鍛造硬表面裝甲：給幾個點就生出一片有倒角、有內框的甲。面是平的、邊會反光，互相遮住的地方會變暗。
import * as THREE from 'three';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const vec = { sub, add, dot, cross, len, unit };

// 凸包：點很少，直接試每三點的平面；同一平面的點合成一個多邊形
export function hullFaces(P) {
  const n = P.length; let size = 0; for (const p of P) size = Math.max(size, len(sub(p, P[0]))); const eps = size * 1e-3 + 1e-4, F = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    let N = cross(sub(P[j], P[i]), sub(P[k], P[i])); const l = len(N); if (l < size * size * 1e-5) continue; N = [N[0] / l, N[1] / l, N[2] / l]; let d = dot(N, P[i]), up = 0, dn = 0; for (const p of P) { const e = dot(N, p) - d; if (e > eps) up++; else if (e < -eps) dn++; if (up && dn) break; } if (up && dn || !up && !dn) continue; if (up) { N = [-N[0], -N[1], -N[2]]; d = -d; }
    if (F.some((f) => dot(f.n, N) > .9995 && Math.abs(f.d - d) < eps * 3)) continue; F.push({ n: N, d });
  }
  for (const f of F) {
    const on = []; for (let i = 0; i < n; i++) if (Math.abs(dot(f.n, P[i]) - f.d) < eps * 2) on.push(i); const u = unit(cross(Math.abs(f.n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], f.n)), v = cross(f.n, u), q = on.map((i) => [dot(u, P[i]), dot(v, P[i]), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), half = (L) => { const o = []; for (const p of L) { while (o.length > 1 && turn(o.at(-2), o.at(-1), p) <= size * size * 1e-5) o.pop(); o.push(p); } o.pop(); return o; };
    f.v = [...half(q), ...half([...q].reverse())].map((p) => p[2]);
  }
  return F.filter((f) => f.v.length > 2);
}
export class Forge {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.solids = []; this.sym = false; }
  tri(P, N, C, A) { for (let i = 0; i < 3; i++) { this.p.push(...P[i]); this.n.push(...N[i]); this.c.push(...C); this.a.push(A[i][0], A[i][1]); } }
  // 一片甲。bevel＝倒角寬、inset＝內框離邊多遠（0＝不要）、edge＝邊緣要不要磨亮
  plate(P, tint, o = {}) { this.one(P, tint, o); if (this.sym || o.sym) this.one(P.map((p) => [-p[0], p[1], p[2]]), tint, o); return this; }
  one(P, tint, { bevel = .45, inset = 2.4, edge = 1 } = {}) {
    const F = hullFaces(P), at = new Map(); F.forEach((f, i) => f.v.forEach((v, k) => at.set(v + '_' + f.v[(k + 1) % f.v.length], i)));
    const pull = (Q, w, lim) => Q.map((p, i) => { const a = sub(Q[(i + Q.length - 1) % Q.length], p), b = sub(Q[(i + 1) % Q.length], p), la = len(a), lb = len(b); if (la < 1e-6 || lb < 1e-6) return p; const ua = unit(a), ub = unit(b), s = len(cross(ua, ub)), m = add(ua, ub), l = len(m) * w / Math.max(s, .05), cap = Math.min(la, lb) * lim; return add(p, m, Math.min(w / Math.max(s, .05), cap / Math.max(l, 1e-6) * w / Math.max(s, .05))); });
    for (const f of F) { f.q = pull(f.v.map((i) => P[i]), bevel, .3); f.i = new Map(f.v.map((v, k) => [v, k])); }
    for (const f of F) {
      const Q = f.q, n = Q.length, N = [f.n, f.n, f.n], I = inset ? pull(Q, inset, .3) : null, G = I || Q; if (I) for (let k = 0; k < n; k++) { const j = (k + 1) % n; const h = F[at.get(f.v[j] + '_' + f.v[k])], e = h ? edge * .8 * Math.min(1, Math.max(0, (1 - dot(f.n, h.n)) * 2.6 - .12)) : 0; this.tri([Q[k], Q[j], I[j]], N, tint, [[0, e], [0, e], [1, 0]]); this.tri([Q[k], I[j], I[k]], N, tint, [[0, e], [1, 0], [1, 0]]); }
      const z = I ? 1 : 2; for (let k = 1; k < n - 1; k++) this.tri([G[0], G[k], G[k + 1]], N, tint, [[z, 0], [z, 0], [z, 0]]);
      f.v.forEach((v, k) => { const w = f.v[(k + 1) % n], g = F[at.get(w + '_' + v)]; if (!g || v > w) return; const a = Q[k], b = Q[(k + 1) % n], c = g.q[g.i.get(w)], d = g.q[g.i.get(v)], E = [0, edge * Math.min(1, Math.max(.06, (1 - dot(f.n, g.n)) * 3.2 - .06))]; this.tri([b, a, d], [f.n, f.n, g.n], tint, [E, E, E]); this.tri([b, d, c], [f.n, g.n, g.n], tint, [E, E, E]); });
    }
    const done = new Set(); for (const f of F) for (const v of f.v) { if (done.has(v)) continue; done.add(v); const R = []; let g = f, guard = 0; do { R.push(g); const k = g.i.get(v), w = g.v[(k + g.v.length - 1) % g.v.length]; g = F[at.get(v + '_' + w)]; } while (g && g !== f && guard++ < 20); if (!g || R.length < 3) continue; const E = [0, edge * .5]; for (let k = 1; k < R.length - 1; k++) { const T = [R[0], R[k], R[k + 1]], q = T.map((r) => r.q[r.i.get(v)]), m = cross(sub(q[1], q[0]), sub(q[2], q[0])), out = dot(m, f.n) + dot(m, T[1].n) + dot(m, T[2].n) >= 0; const o = out ? [0, 1, 2] : [0, 2, 1]; this.tri(o.map((i) => q[i]), o.map((i) => T[i].n), tint, [E, E, E]); } }
    const c = P.reduce((s, p) => add(s, p, 1 / P.length), [0, 0, 0]); this.solids.push({ F, c, r: Math.max(...P.map((p) => len(sub(p, c)))) }); return this;
  }
  box(c, h, tint, o = {}) { const P = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) P.push([c[0] + x * h[0], c[1] + y * h[1], c[2] + z * h[2]]); return this.plate(o.turn ? P.map((p) => turn(p, c, o.turn)) : P, tint, { inset: 0, bevel: .5, ...o }); }
  // 一根柱子（a 到 b）
  rod(a, b, r0, r1, tint, n = 14, o = {}) { const go = (a, b) => { const d = unit(sub(b, a)), u = unit(cross(Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], d)), v = cross(d, u), q = (t, r, k) => add(add(t, u, Math.cos(k) * r), v, Math.sin(k) * r), dir = (k) => add([u[0] * Math.cos(k), u[1] * Math.cos(k), u[2] * Math.cos(k)], v, Math.sin(k)), A = [[2, 0], [2, 0], [2, 0]], E = [[0, 1], [0, 1], [0, 1]], nd = [-d[0], -d[1], -d[2]], w = Math.min(.5, r1 * .12); for (let i = 0; i < n; i++) { const k = i / n * Math.PI * 2, l = (i + 1) / n * Math.PI * 2, a0 = q(a, r0, k), a1 = q(a, r0, l), b0 = q(b, r1, k), b1 = q(b, r1, l), n0 = dir(k), n1 = dir(l); this.tri([a0, a1, b1], [n0, n1, n1], tint, A); this.tri([a0, b1, b0], [n0, n1, n0], tint, A); for (const [t, r, N, s] of [[b, r1, d, 1], [a, r0, nd, -1]]) { const x0 = add(q(t, r - w, k), d, w * s), x1 = add(q(t, r - w, l), d, w * s), y0 = q(t, r, k), y1 = q(t, r, l), z = add(t, d, w * s), W = (T, NN, AA) => s > 0 ? this.tri(T, NN, tint, AA) : this.tri([T[0], T[2], T[1]], [NN[0], NN[2], NN[1]], tint, AA); if (o.open) continue; W([y0, y1, x1], [n0, n1, N], E); W([y0, x1, x0], [n0, N, N], E); W([z, x0, x1], [N, N, N], A); } } }; go(a, b); if (this.sym || o.sym) go([-a[0], a[1], a[2]], [-b[0], b[1], b[2]]); return this; }
  // 沿著幾個點彎過去的管子
  pipe(P, r, tint, o = {}) { const C = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))), n = o.n || P.length * 5, Q = C.getPoints(n).map((p) => p.toArray()); for (let i = 0; i < n; i++) this.rod(Q[i], Q[i + 1], r, r, tint, o.sides || 9, { ...o, open: true }); if (o.rings) for (let i = 2; i < n; i += o.rings) { const d = unit(sub(Q[i + 1] || Q[i], Q[i - 1])); this.rod(add(Q[i], d, -r * .35), add(Q[i], d, r * .35), r * 1.28, r * 1.28, o.ringTint || tint, o.sides || 9, o); } return this; }
  // 羽毛一樣的尖甲：a＝根、b＝尖、w＝寬、nrm＝朝外、t＝厚、rise＝中脊多高、at＝最寬在哪
  blade(a, b, w, nrm, tint, { t = 3, rise = 3, at = .32, root = .55, lift = 0, ...o } = {}) { const d = unit(sub(b, a)), s = unit(cross(nrm, d)), N = unit(cross(d, s)), L = len(sub(b, a)), p = (k, x, z) => add(add(add(a, d, L * k), s, x), N, z); return this.plate([p(0, -w * .5 * root, 0), p(0, w * .5 * root, 0), p(at, -w * .5, lift), p(at, w * .5, lift), p(0, 0, rise * .8), p(at, 0, rise + lift), p(1, 0, 0), p(0, -w * .4 * root, -t), p(0, w * .4 * root, -t), p(at, -w * .4, lift - t), p(at, w * .4, lift - t)], tint, o); }
  // 包在手臂外面的一塊：繞 y 軸，角度 0＝+z。rows＝[[y, 半徑], …]
  shell(rows, a0, a1, n, th, tint, o = {}) { const P = []; for (const [y, r, da = 0] of rows) for (let i = 0; i <= n; i++) { const a = a0 + da + (a1 - a0 - da * 2) * i / n; P.push([Math.sin(a) * r, y, Math.cos(a) * r]); if (i === 0 || i === n) P.push([Math.sin(a) * (r - th), y, Math.cos(a) * (r - th)]); } return this.plate(P, tint, o); }
  // 每個點往外看，被別塊擋住多少
  shade() {
    const cell = 16, grid = new Map(), key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791; for (const s of this.solids) { const lo = s.c.map((v) => Math.floor((v - s.r) / cell)), hi = s.c.map((v) => Math.floor((v + s.r) / cell)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z); let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(s); } }
    const p = this.p, n = this.n, m = p.length / 3, out = new Float32Array(m), memo = new Map(), inside = (x, y, z) => { const g = grid.get(key(Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell))); if (g) for (const s of g) { let ok = (x - s.c[0]) ** 2 + (y - s.c[1]) ** 2 + (z - s.c[2]) ** 2 < s.r * s.r; if (ok) for (const f of s.F) if (f.n[0] * x + f.n[1] * y + f.n[2] * z > f.d - .05) { ok = false; break; } if (ok) return true; } return false; };
    for (let i = 0; i < m; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a = n[i * 3], b = n[i * 3 + 1], c = n[i * 3 + 2], k = (x * 8 | 0) + '_' + (y * 8 | 0) + '_' + (z * 8 | 0) + '_' + (a * 4 | 0) + (b * 4 | 0) + (c * 4 | 0); let v = memo.get(k); if (v === undefined) { const u = unit(cross(Math.abs(b) < .9 ? [0, 1, 0] : [1, 0, 0], [a, b, c])), w = cross([a, b, c], u); let hit = 0, all = 0; for (const [s, g] of [[1.6, 1], [4.5, .8], [11, .5]]) for (const [e, f] of [[0, 0], [.9, 0], [-.9, 0], [0, .9], [0, -.9]]) { all += g; if (inside(x + (a + u[0] * e + w[0] * f) * s, y + (b + u[1] * e + w[1] * f) * s, z + (c + u[2] * e + w[2] * f) * s)) hit += g; } v = Math.max(.12, 1 - hit / all * 1.25); memo.set(k, v); } out[i] = v; }
    return out;
  }
  build() { const g = new THREE.BufferGeometry(), s = this.shade(), m = s.length, aux = new Float32Array(m * 3); for (let i = 0; i < m; i++) { aux[i * 3] = this.a[i * 2]; aux[i * 3 + 1] = this.a[i * 2 + 1]; aux[i * 3 + 2] = s[i]; } g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aux', new THREE.BufferAttribute(aux, 3)); this.p = this.n = this.c = this.a = this.solids = null; return g; }
}
function turn(p, c, [x, y, z]) { const v = new THREE.Vector3(p[0] - c[0], p[1] - c[1], p[2] - c[2]).applyEuler(new THREE.Euler(x, y, z)); return [c[0] + v.x, c[1] + v.y, c[2] + v.z]; }

// 金屬表面的細節圖：雲狀的髒、細刮痕、斑點。自己算，四邊接得起來
function grain() {
  const n = 256, d = new Uint8Array(n * n * 4); let s = 9176; const R = () => (s = s * 16807 % 2147483647) / 2147483647, noise = (g) => { const L = Array.from({ length: g * g }, R); return (x, y) => { const u = x / n * g, v = y / n * g, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, e = a * a * (3 - 2 * a), f = b * b * (3 - 2 * b), q = (x, y) => L[(y % g) * g + x % g]; return (q(i, j) * (1 - e) + q(i + 1, j) * e) * (1 - f) + (q(i, j + 1) * (1 - e) + q(i + 1, j + 1) * e) * f; }; }, O = [4, 8, 16, 32, 64].map(noise), B = [6, 13, 29].map(noise), scratch = new Float32Array(n * n);
  for (let i = 0; i < 340; i++) { let x = R() * n, y = R() * n; const a = (R() - .5) * 1.1 + (R() < .3 ? 1.57 : 0), l = 8 + R() * 70, k = .25 + R() * .75; for (let t = 0; t < l; t++) { const q = ((Math.floor(y) + n * 4) % n) * n + (Math.floor(x) + n * 4) % n; scratch[q] = Math.max(scratch[q], k * Math.sin(t / l * Math.PI)); x += Math.cos(a); y += Math.sin(a); } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; d[i * 4] = 255 * O.reduce((t, f, k) => t + f(x, y) * [.42, .26, .16, .1, .06][k], 0); d[i * 4 + 1] = 255 * scratch[i]; d[i * 4 + 2] = 255 * (B[0](x, y) * .5 + B[1](x, y) * .3 + B[2](x, y) * .2); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let G = null;
export function forgeMaterial(time = { value: 0 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .82, envMapIntensity: 1.5 }); m.customProgramCacheKey = () => 'forge-1'; m.userData.heat = { value: 1 };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { grain: { value: G ||= grain() }, fTime: time, heat: m.userData.heat });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aux; varying vec3 vAux; varying vec3 vObj; varying vec3 vObjN; varying float vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; vObj = position; vObjN = normal; vSea = (modelMatrix * vec4(position, 1.)).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAux; varying vec3 vObj; varying vec3 vObjN; varying float vSea; uniform sampler2D grain; uniform float fTime, heat; vec3 gTri(float k){ vec3 w = pow(abs(vObjN), vec3(4.)); w /= w.x + w.y + w.z; vec3 p = vObj * k; return texture2D(grain, p.zy).rgb * w.x + texture2D(grain, p.xz).rgb * w.y + texture2D(grain, p.xy).rgb * w.z; }')
      .replace('#include <color_fragment>', `
        vec3 gA = gTri(.011), gB = gTri(.083); float hot = step(1.05, max(vColor.r, max(vColor.g, vColor.b)));
        float line = vAux.x > 0. ? pow(vAux.y, 2.) * .75 : vAux.y; float rim = 1. - smoothstep(0., .34, vAux.x), slot = smoothstep(.8, .9, vAux.x) * (1. - smoothstep(.985, 1., vAux.x)) * step(vAux.x, 1.), worn = clamp(line * (.45 + gB.b * .7) + rim * smoothstep(.56, .8, gB.r + gB.g * .3) * .3 + smoothstep(.55, 1., gB.g) * .12, 0., 1.);
        float salt = smoothstep(18., 1., vSea) * smoothstep(.3, .8, gA.b) * .7;
        vec3 steel = vColor.rgb * (.62 + gA.r * .8); steel = mix(steel, vec3(.3, .31, .35), worn * .85); steel = mix(steel, vec3(.085, .05, .034), smoothstep(.6, .78, gA.b) * smoothstep(.5, .2, vAux.z) * .5); steel = mix(steel, vec3(.2, .22, .22), salt * .3); steel *= 1. - slot * .42;
        diffuseColor.rgb = mix(steel, vec3(.01), hot);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.2 + gA.r * .3 + gB.b * .1 - worn * .1 + slot * .2 + salt * .2, .16, .95);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(.62, .95, worn) * (1. - salt * .5);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 gd = vec2(dFdx(gB.r), dFdy(gB.r)); vec3 gx = dFdx(-vViewPosition), gy = dFdy(-vViewPosition); float gl = dot(gx, cross(gy, normal)); normal = normalize(abs(gl) * normal - sign(gl) * (gd.x * cross(gy, normal) + gd.y * cross(normal, gx)) * .09); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * hot * heat * (.72 + .28 * sin(fTime * 2.2 + vObj.y * .11) * gA.r + gB.r * .3);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vAux.z; reflectedLight.indirectSpecular *= vAux.z * vAux.z; reflectedLight.directDiffuse *= mix(1., vAux.z, .45); reflectedLight.directSpecular *= mix(1., vAux.z, .6);');
  };
  return m;
}
