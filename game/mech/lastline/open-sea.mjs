// 外海：三種大小的浪各用 48 道波疊起來（顯示卡每幀算一次），網格跟著鏡頭走。浪尖會往前捲、翻白，白沫會留一陣子才散。
import * as THREE from 'three';

const N = 256, WAVES = 48, G = 9.81;
// [一塊多寬（公尺）, 最長的浪, 最短的浪, 起伏]
const BANDS = [[620, 260, 38, 1.05], [97, 38, 6.6, .25], [17, 6.6, .8, .036]];
export function spectrum([L, long, short, sigma], wind, seed = 7) {
  let s = seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647, a = [], lo = Math.log(L / long), hi = Math.log(L / short), seen = new Set(); let sum = 0, guard = 0;
  while (a.length < WAVES && guard++ < 9000) { const n = Math.exp(lo + (hi - lo) * Math.pow(R(), .8)), t = wind + (R() + R() + R() - 1.5) * 1.5, i = Math.round(Math.cos(t) * n), j = Math.round(Math.sin(t) * n), m = Math.hypot(i, j), key = i + ',' + j; if (m < 1.4 || seen.has(key)) continue; seen.add(key); const amp = Math.pow(m, -1.35) * (.55 + R() * .9); sum += amp * amp / 2; a.push([i * Math.PI * 2 / L, j * Math.PI * 2 / L, amp, R() * Math.PI * 2]); }
  const k = sigma / Math.sqrt(sum); return a.map(([x, y, h, p]) => new THREE.Vector4(x, y, h * k, p));
}
// 某一點的水面多高（給水花、漂浮的東西用；只算大浪）
export function heightOf(W, x, z, t) { let h = 0; for (const w of W) h += w.z * Math.cos(w.x * x + w.y * z - Math.sqrt(G * Math.hypot(w.x, w.y)) * t + w.w); return h; }

const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FS = `precision highp float; varying vec2 v; uniform vec4 W[${WAVES}]; uniform float t, dt, L, chop; uniform sampler2D last; layout(location = 1) out vec4 o1;
void main(){ vec2 p = v * L; vec3 d = vec3(0.); vec2 s = vec2(0.); vec3 J = vec3(1., 1., 0.);
  for (int i = 0; i < ${WAVES}; i++) { vec4 w = W[i]; float k = length(w.xy), a = dot(w.xy, p) - sqrt(9.81 * k) * t + w.w, c = cos(a) * w.z, q = sin(a) * w.z; vec2 u = w.xy / k; d += vec3(-u.x * q * chop, c, -u.y * q * chop); s -= w.xy * q; J -= vec3(u.x * w.x, u.y * w.y, u.x * w.y) * c * chop; }
  float j = J.x * J.y - J.z * J.z, foam = max(texture2D(last, v).z * exp(-dt * .55) - dt * .02, smoothstep(.62, .12, j)); gl_FragColor = vec4(d, j); o1 = vec4(s / max(J.xy, vec2(.35)), foam, 1.); }`;

export function openSea({ level = -1, wind = 1.2, height = 1, color = 0x0b1d24, scatter = [.03, .16, .15], hulls = 0, mirror = null, flow = null } = {}) {
  const time = { value: 0 }, bands = BANDS.map((b, i) => { const mk = () => { const rt = new THREE.WebGLRenderTarget(N, N, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); for (const q of rt.textures) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.minFilter = THREE.LinearMipmapLinearFilter; q.magFilter = THREE.LinearFilter; q.generateMipmaps = true; q.type = THREE.HalfFloatType; q.anisotropy = 8; } return rt; }; return { L: b[0], W: spectrum([b[0], b[1], b[2], b[3] * (i ? Math.sqrt(height) : height)], wind, 7 + i * 131), a: mk(), b: mk() }; });
  const pass = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { W: { value: bands[0].W }, t: time, dt: { value: 0 }, L: { value: 1 }, chop: { value: 1.15 }, last: { value: null } }, depthTest: false, depthWrite: false }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  // 扇形網格：近處密、遠處疏，尖端放在鏡頭後面
  const A = 220, Rn = 150, P = new Float32Array((A + 1) * (Rn + 1) * 3), I = []; for (let r = 0; r <= Rn; r++) { const d = 3 + 9000 * (Math.exp(r / Rn * 6.6) - 1) / (Math.exp(6.6) - 1); for (let a = 0; a <= A; a++) { const w = (a / A - .5) * 2.75, i = (r * (A + 1) + a) * 3; P[i] = Math.sin(w) * d; P[i + 2] = -Math.cos(w) * d; if (r < Rn && a < A) { const q = r * (A + 1) + a; I.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); geo.setIndex(I);
  const u = { seaAt: { value: new THREE.Vector3() }, seaYaw: { value: 0 }, D0: { value: null }, D1: { value: null }, S0: { value: null }, S1: { value: null }, S2: { value: null }, seaT: time, hull: { value: Array.from({ length: Math.max(1, hulls) }, () => new THREE.Vector4(0, 0, 0, 0)) }, scat: { value: new THREE.Color(...scatter) }, sunDir: { value: new THREE.Vector3(0, .3, 1) }, sunCol: { value: new THREE.Color(1, .7, .5) }, giant: { value: new THREE.Vector4(0, 0, 0, 0) }, giantR: { value: new THREE.Vector3(1, 1, 1) }, calm: { value: 1 }, drift: { value: new THREE.Vector2() }, glow: { value: new THREE.Vector3(0, 0, 0) } };
  const m = new THREE.MeshStandardMaterial({ color, roughness: .08, metalness: 0, envMapIntensity: 1.15 }); m.customProgramCacheKey = () => 'open-sea-2-' + hulls + (mirror ? 'm' : '');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u); const head = `uniform vec3 seaAt; uniform float seaYaw, seaT, calm; uniform vec2 drift; uniform sampler2D D0, D1; varying vec2 vS; varying float vH, vFar; varying vec3 vW;`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + head).replace('#include <begin_vertex>', `float sc = cos(seaYaw), ss = sin(seaYaw); vec2 q = vec2(position.x * sc + position.z * ss, -position.x * ss + position.z * sc) + seaAt.xz; vFar = length(q - seaAt.xz);
      float f0 = smoothstep(4200., 900., vFar) * calm, f1 = smoothstep(420., 120., vFar) * calm; vec2 qd = q - drift; vec3 d = textureLod(D0, qd / ${BANDS[0][0].toFixed(1)}, 0.).xyz * f0 + textureLod(D1, qd / ${BANDS[1][0].toFixed(1)}, 0.).xyz * f1; vS = qd; vH = d.y; vec3 transformed = vec3(q.x + d.x, d.y, q.y + d.z); vW = (modelMatrix * vec4(transformed, 1.)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vS; varying float vH, vFar; varying vec3 vW; uniform sampler2D S0, S1, S2; uniform float seaT, calm; uniform vec2 drift; uniform vec4 hull[${Math.max(1, hulls)}], giant; uniform vec3 giantR, scat, sunDir, sunCol, glow; float seaFoam, seaRough; vec2 seaSl;
      float sh2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(sh2(i), sh2(i+vec2(1,0)), f.x), mix(sh2(i+vec2(0,1)), sh2(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `
        vec3 a0 = texture2D(S0, vS / ${BANDS[0][0].toFixed(1)}).xyz, a1 = texture2D(S1, vS / ${BANDS[1][0].toFixed(1)}).xyz, a2 = texture2D(S2, vS / ${BANDS[2][0].toFixed(1)}).xyz, a3 = texture2D(S1, vS.yx / 211. + 3.7).xyz;
        float n1 = smoothstep(2600., 500., vFar), n2 = smoothstep(700., 40., vFar); seaSl = (a0.xy + a1.xy * n1 + a3.yx * .45 * n1 + a2.xy * n2) * calm;
        vec2 fp = vS + a1.xy * 2.2 + a2.xy * .7; float lace = (1. - abs(sn(fp * .55) * 2. - 1.)) * .42 + (1. - abs(sn(fp * 1.5 + 9.) * 2. - 1.)) * .33 + (1. - abs(sn(fp * 4.3) * 2. - 1.)) * mix(.12, .25, n2) + sn(fp * .12) * .16 - .08, crest = a0.z * .75 + a1.z * .8 * smoothstep(-.6, 1.6, vH) + a2.z * .12 * n2; float near = 0.;
        ${hulls ? `for (int i = 0; i < ${hulls}; i++) { vec4 h = hull[i]; if (h.w <= 0.) continue; float e = length(vS + drift - h.xy) - h.z, w = sn(vS * .07 + seaT * .16) * 9. + sin(e * .32 - seaT * 1.7) * 2.4; near = max(near, h.w * smoothstep(26. + w, -3., abs(e + 2.)) + h.w * .5 * smoothstep(70., 0., e) * smoothstep(.55, .85, sin(e * .19 - seaT * .9 + sn(vS * .05) * 5.) * .5 + .5) * step(0., e)); }` : ''}
        float cv = clamp(crest * .8 + near, 0., 1.4); seaFoam = smoothstep(1.02 - cv, 1.5 - cv * .8, lace * .9 + .22) * smoothstep(.04, .4, cv); seaFoam *= smoothstep(3200., 700., vFar);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .67, .68), seaFoam); seaRough = mix(.07 + .2 * smoothstep(60., 1800., vFar), .85, seaFoam);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = seaRough;')
      .replace('#include <normal_fragment_maps>', `{ vec3 sN = normalize(vec3(-seaSl.x, 1., -seaSl.y)), sV = normalize(cameraPosition - vW); float sd = dot(sN, sV); if (sd < .04) sN = normalize(sN + sV * (.04 - sd)); normal = normalize(mat3(viewMatrix) * sN); }`)
      .replace('#include <emissivemap_fragment>', `{ vec3 sV = normalize(cameraPosition - vW), sN = normalize(vec3(-seaSl.x, 1., -seaSl.y)); float lift = clamp(vH * .22 + .35, 0., 1.), thru = pow(clamp(dot(sV, -normalize(sunDir * vec3(1., .1, 1.))), 0., 1.), 3.); totalEmissiveRadiance += scat * sunCol * (thru * lift * 1.1 + .1 * lift) * (1. - seaFoam) * smoothstep(1800., 100., vFar); }`)
      .replace('#include <lights_fragment_end>', `${mirror ? `{ vec3 sN = normalize(vec3(-seaSl.x * .5, 1., -seaSl.y * .5)), R = reflect(normalize(vW - cameraPosition), sN), o = (vW - giant.xyz) / giantR, r = R / giantR; float a = dot(r, r), b = dot(o, r), c = dot(o, o) - 1., k = b * b - a * c; float hit = giant.w * smoothstep(-.02 * a, .12 * a, k) * step(b, 0.); radiance *= 1. - hit * .82; radiance += glow * hit * exp(-abs(R.x) * 9.) * .035; }` : ''}
        #include <lights_fragment_end>`);
  };
  const mesh = new THREE.Mesh(geo, m); mesh.name = '外海'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; mesh.userData.noAO = true; mesh.position.y = level;
  const f = new THREE.Vector3(); let last = -1, start = performance.now();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const now = (performance.now() - start) / 1000; camera.getWorldDirection(f); const yaw = Math.atan2(-f.x, -f.z), l = Math.hypot(f.x, f.z) || 1, back = 40 + Math.max(0, camera.matrixWorld.elements[13]) * .9, cx = camera.matrixWorld.elements[12], cz = camera.matrixWorld.elements[14]; u.seaYaw.value = yaw; u.seaAt.value.set(cx - f.x / l * back - mesh.parent.matrixWorld.elements[12], 0, cz - f.z / l * back - mesh.parent.matrixWorld.elements[14]);
    if (now - last < .004) return; pass.uniforms.dt.value = Math.min(.1, now - last); last = now; time.value = now; if (flow) u.drift.value.set(flow[0] * now, flow[1] * now);
    const keep = renderer.getRenderTarget(), sm = renderer.shadowMap.autoUpdate, ar = renderer.info.autoReset, ac = renderer.autoClear; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; renderer.autoClear = false;
    bands.forEach((b, i) => { pass.uniforms.W.value = b.W; pass.uniforms.L.value = b.L; pass.uniforms.last.value = b.a.textures[1]; pass.uniforms.chop.value = [1.2, 1.1, .8][i]; renderer.setRenderTarget(b.b); renderer.render(qs, qc); [b.a, b.b] = [b.b, b.a]; });
    renderer.setRenderTarget(keep); renderer.shadowMap.autoUpdate = sm; renderer.info.autoReset = ar; renderer.autoClear = ac; u.D0.value = bands[0].a.textures[0]; u.D1.value = bands[1].a.textures[0]; u.S0.value = bands[0].a.textures[1]; u.S1.value = bands[1].a.textures[1]; u.S2.value = bands[2].a.textures[1];
  };
  // 貼在水面上的東西（船浪）：頂點著色器裡用 ride(世界座標的 xz − 根節點) 拿到同一片浪
  const ride = { uniforms: { D0: u.D0, D1: u.D1, seaAt: u.seaAt, drift: u.drift, calm: u.calm }, glsl: `uniform sampler2D D0, D1; uniform vec3 seaAt; uniform vec2 drift; uniform float calm; vec3 ride(vec2 q){ float r = length(q - seaAt.xz); vec2 p = q - drift; return textureLod(D0, p / ${BANDS[0][0].toFixed(1)}, 0.).xyz * smoothstep(4200., 900., r) * calm + textureLod(D1, p / ${BANDS[1][0].toFixed(1)}, 0.).xyz * smoothstep(420., 120., r) * calm; }` };
  return { mesh, uniforms: u, time, ride, sun(w) { u.sunDir.value.copy(w.sun.position).sub(w.sun.target.position).normalize(); u.sunCol.value.copy(w.sun.color); }, at: (x, z) => level + heightOf(bands[0].W, x - u.drift.value.x, z - u.drift.value.y, time.value) * u.calm.value, hull(i, x, z, r, k) { u.hull.value[i]?.set(x, z, r, k); } };
}
