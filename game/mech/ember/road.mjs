// 撤退的場景：初雪的山路（路面、雪、岩壁）、雪松、護欄、電線桿、山村、隧道、飄雪
import * as THREE from 'three';
import { Batch, solo, scrapMaterial } from './scrap.mjs';
import { ROAD, cx, gy, slopeX, height, lid, shape, noise2, cliffAt, VILLAGE, TANKERS } from './road-plan.mjs';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647, clamp = THREE.MathUtils.clamp;
const COLS = [0, 1.6, 3.2, 4.4, 4.9, 5.4, 6.2, 7.0, 7.8, 9.0, 9.4, 10.6, 12.4, 14.6, 17.4, 21, 25.5, 31, 38, 47, 58, 72, 90, 112, 140, 175, 220, 280], ACROSS = [...COLS.slice(1).reverse().map((v) => -v), ...COLS];

export function snowMaterial(tex, rock = false) {
  const u = { roadTex: { value: tex.road }, rockTex: { value: tex.rock }, grassTex: { value: tex.grass }, rockNor: { value: tex.rockN }, crunch: { value: tex.calm } }, m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 }); m.customProgramCacheKey = () => 'ember-snow-1' + rock;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vD; varying vec3 vG; varying vec3 vGn;' + (rock ? '' : ' attribute float side;')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (!rock ? 'vD = side; vG = position; vGn = normal;' : `vD = 99.; mat4 wm = modelMatrix;
      #ifdef USE_INSTANCING
        wm = wm * instanceMatrix; vG = (wm * vec4(position, 1.)).xyz;
      #else
        vG = mat3(wm) * position;
      #endif
      vGn = mat3(wm) * normal;`));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vD; varying vec3 vG; varying vec3 vGn; uniform sampler2D roadTex, rockTex, grassTex, rockNor, crunch; vec3 gW; float gRough;
      float gh(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453); }
      float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(gh(i), gh(i+vec2(1,0)), f.x), mix(gh(i+vec2(0,1)), gh(i+vec2(1,1)), f.x), f.y); }
      float gf(vec2 p){ return gn(p) * .5 + gn(p * 2.03 + 7.) * .28 + gn(p * 4.1 + 3.) * .15 + gn(p * 8.3) * .07; }`)
      .replace('#include <map_fragment>', `
        { vec2 p = vG.xz; float a = abs(vD), inside = 1. - smoothstep(3001., 3020., vG.z + (gn(p * .7) - .5) * 9.) * step(a, 15.), w = max(fwidth(p.x), fwidth(p.y)), nearK = 1. - smoothstep(.02, .20, w), big = gf(p * .06), mid = gf(p * .37 + 20.), fine = gn(p * 6.3); vec3 N = normalize(vGn);
          vec3 tri = pow(abs(N), vec3(4.)); tri /= tri.x + tri.y + tri.z; vec3 rk = texture2D(rockTex, vG.zy * .16).rgb * tri.x + texture2D(rockTex, p * .16).rgb * tri.y + texture2D(rockTex, vG.xy * .16).rgb * tri.z, rk2 = texture2D(rockTex, vG.zy * .035 + .4).rgb * tri.x + texture2D(rockTex, p * .035).rgb * tri.y + texture2D(rockTex, vG.xy * .035).rgb * tri.z;
          float L = dot(rk, vec3(.333)), band = gn(vec2(vG.y * .55 + gn(p * .1) * 3., 3.)); vec3 rock = mix(vec3(.062, .062, .066), vec3(.20, .195, .19), L * 1.1 + dot(rk2, vec3(.333)) * .7 - .22) * (.72 + band * .5);
          vec3 gr = texture2D(grassTex, p * .30).rgb; float gl = dot(gr, vec3(.333)); vec3 earth = mix(vec3(.080, .062, .044), vec3(.215, .180, .115), gl * 1.7) * (.7 + mid * .6);
          float cover = smoothstep(.56, .80, N.y + (mid - .5) * .30 + (L - .4) * .22), rocky = 1. - smoothstep(.66, .86, N.y + (big - .5) * .14); vec3 base = mix(earth, rock, rocky);
          float thin = smoothstep(.30, .56, mid * .55 + big * .35 + fine * .10 + (1. - smoothstep(0., .5, gl)) * .10 + clamp(vG.y * .0016, 0., .12)); cover *= mix(.12, 1., thin) * inside;  // 初雪：薄的地方露出枯草和土
          vec3 snow = mix(vec3(.50, .56, .66), vec3(.72, .755, .80), .35 + .65 * gf(p * .9)) * (.93 + .07 * fine);
          vec3 c = mix(base, snow, cover); float rough = mix(.95, .82, cover);
          float onRoad = 1. - smoothstep(4.35, 4.95, a + (mid - .5) * .9); if (a < 6.) {   // 路面：濕黑的柏油、輪胎壓出來的兩道、中間和路邊的雪泥
            vec2 q = vec2(vD, p.y); vec3 t = texture2D(roadTex, q * .24).rgb, t2 = texture2D(roadTex, q.yx * .07 + .3).rgb; float tl = dot(t, vec3(.333)) * .7 + dot(t2, vec3(.333)) * .5;
            vec3 tar = mix(vec3(.020, .022, .025), vec3(.105, .108, .112), tl); float crack = smoothstep(.035, .0, abs(gn(q * vec2(.7, .35) + gn(q * 1.7) * .8) - .5)) * nearK; tar *= 1. - crack * .6;
            float wob = (gn(vec2(p.y * .045, 2.)) - .5) * .7, l1 = min(abs(vD - 1.35 - wob), min(abs(vD - 3.05 - wob), min(abs(vD + 1.35 - wob * .6), abs(vD + 3.05 - wob * .6)))), track = smoothstep(.70, .16, l1 + (gn(p * 1.9) - .5) * .34 + (gn(p * 11.) - .5) * .14);
            float slush = smoothstep(.34, .72, mid * .62 + gn(p * 3.7) * .12 + .36 - track * .46 + smoothstep(3.2, 4.6, a) * .32); vec3 sl = mix(vec3(.20, .215, .235), snow, smoothstep(.55, .95, slush + (mid - .5) * .4) * .85);
            slush *= inside; vec3 r = mix(tar, sl, slush); float paint = smoothstep(.09, .06, abs(vD)) * step(.5, fract(p.y / 9.)) * smoothstep(.35, .6, gn(q * 9.)); r = mix(r, vec3(.42, .40, .33), paint * (1. - slush) * .6);
            float wet = (1. - slush) * smoothstep(.25, .75, gf(q * .5 + 5.)); c = mix(c, r, onRoad); rough = mix(rough, mix(mix(.72, .34, wet), .86, slush), onRoad); cover = mix(cover, slush, onRoad); }
          diffuseColor.rgb = c; gRough = rough;
          vec2 rn = (texture2D(rockNor, vG.zy * .16).rg * tri.x + texture2D(rockNor, p * .16).rg * tri.y + texture2D(rockNor, vG.xy * .16).rg * tri.z) * 2. - 1., cr = texture2D(crunch, p / 4.).rg * 2. - 1., ty = texture2D(crunch, vec2(vD * 1.6, p.y * .8)).rg * 2. - 1.;
          float e = .22; vec2 lump = vec2(gf(p * 1.1) - gf(p * 1.1 + vec2(e, 0.)), gf(p * 1.1) - gf(p * 1.1 + vec2(0., e))) * 1.5; float fade = 1. - smoothstep(.03, .30, w);
          vec2 k = mix(rn * 1.05, lump + cr * .10, cover); k = mix(k, ty * .16 * cover + (vec2(gn(p * 17. + gn(p * 5.) * 2.), gn(p.yx * 19. + 9.)) - .5) * .14 * nearK, onRoad); gW = normalize(N + vec3(k.x, 0., k.y) * fade * .85); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = .5;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * gW);');
  }; return m;
}
function strip(z0, z1, dz, cols, at, mat, name) {
  const nx = cols.length, nz = Math.round((z1 - z0) / dz) + 1, P = new Float32Array(nx * nz * 3), N = new Float32Array(nx * nz * 3), D = new Float32Array(nx * nz), I = new Uint16Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const z = z0 + (z1 - z0) * j / (nz - 1), x = cx(z) + cols[i], y = at(x, z), e = .35, a = (at(x + e, z) - at(x - e, z)) / (2 * e), b = (at(x, z + e) - at(x, z - e)) / (2 * e), l = 1 / Math.hypot(a, 1, b); P.set([x, y, z], k * 3); N.set([-a * l, l, -b * l], k * 3); D[k] = cols[i]; }
  for (let j = 0, k = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++, k += 6) { const a = j * nx + i; I.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('side', new THREE.BufferAttribute(D, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.name = name; m.receiveShadow = true; return m;
}
export function snowfall() {   // 雪：一盒子的雪花跟著鏡頭繞；車開得快時拉成斜線
  const n = 5200, P = new Float32Array(n * 6), E = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const p = [Math.random(), Math.random(), Math.random()]; P.set(p, i * 6); P.set(p, i * 6 + 3); E[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('end', new THREE.BufferAttribute(E, 1)); const u = { eye: { value: V() }, off: { value: V() }, wind: { value: V() }, amount: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false, vertexShader: `attribute float end; uniform vec3 eye, off, wind; varying float vA; void main(){ vec3 B = vec3(34., 20., 34.), q = position * B + off; q.x += sin(off.y * .7 + position.z * 40.) * .4; vec3 w = mod(q - eye + B * .5, B) - B * .5; float d = length(w); w += wind * end; vA = smoothstep(16., 7., d) * smoothstep(.7, 1.8, d); gl_Position = projectionMatrix * viewMatrix * vec4(eye + w, 1.); }`,
    fragmentShader: 'uniform float amount; varying float vA; void main(){ gl_FragColor = vec4(vec3(.80, .85, .92), vA * .62 * amount); }' });
  const o = new THREE.LineSegments(g, m); o.name = '飄雪'; o.frustumCulled = false; o.renderOrder = 6; o.userData.noAO = true; return { o, u };
}
export function soften(g) {   // 岩石：同一點的面合起來算法線
  const P = g.attributes.position, N = g.attributes.normal, M = new Map(), key = (i) => `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`; for (let i = 0; i < P.count; i++) { const k = key(i), v = M.get(k) || M.set(k, V()).get(k); v.x += N.getX(i); v.y += N.getY(i); v.z += N.getZ(i); } for (const v of M.values()) v.normalize(); for (let i = 0; i < P.count; i++) { const v = M.get(key(i)); N.setXYZ(i, v.x, v.y, v.z); } N.needsUpdate = true;
}
export function buildRoad({ scene, solid, pack, surf, tex }) {
  const R = rnd(4171), root = new THREE.Group(), rusty = scrapMaterial(surf.rust, { wear: .10 }), steel = scrapMaterial(surf.rust, { wear: .22 }), stone = scrapMaterial(surf.rust, { wear: .22, kind: 'stone', dust: [.62, .66, .72] }), leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }); root.name = '山路'; scene.add(root);
  leaf.customProgramCacheKey = () => 'ember-pine'; for (const k of ['pine0', 'pine1', 'pine2', 'pineFar']) { const P = pack[k].geo.attributes.position, N = pack[k].geo.attributes.normal, n = V(); for (let i = 0; i < P.count; i++) { n.set(N.getX(i), Math.abs(N.getY(i)), N.getZ(i)).multiplyScalar(.6).add(V(P.getX(i), .02, P.getZ(i)).normalize().multiplyScalar(.7)); n.y += .55; n.normalize(); N.setXYZ(i, n.x, n.y, n.z); } }   // 枝條的法線往外、往上，像一整棵樹受光
  leaf.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;'); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '{ float ao = clamp(vColor.a, 0., 1.); diffuseColor.rgb = pow(max(vColor.rgb, vec3(0.)), vec3(2.2)) * mix(.45, 1., ao); }'); };
  for (const k of ['crag0', 'crag1', 'boulder']) soften(pack[k].geo); const rocky = snowMaterial(tex, true);
  const snow = snowMaterial(tex), chunks = [], CH = 60; for (let z = ROAD.z0; z < ROAD.z1; z += CH) { const m = strip(z, Math.min(ROAD.z1, z + CH), 2, ACROSS, height, snow, '山路地面'); chunks.push({ z: z + CH / 2, o: m }); root.add(m); }
  for (let z = 3000.4; z < ROAD.z1; z += CH) { const m = strip(z, Math.min(ROAD.z1, z + CH), 3, [-9.5, -6, -3, 0, 3, 6, 9.5], lid, snow, '隧道上的山'); m.geometry.attributes.side.array.fill(60); m.castShadow = true; chunks.push({ z: z + CH / 2, o: m }); root.add(m); }
  solid.hills = [{ x0: -330, x1: 330, z0: ROAD.z0, z1: ROAD.z1, y1: 190, at: height }];
  // ---- 一段一段的東西：走遠了整段不畫
  const seg = (z, kinds) => { const g = new THREE.Group(), B = {}; for (const [k, n, m] of kinds) { const b = B[k] = new Batch(pack[k], m, n, k); b.mesh.frustumCulled = false; g.add(b.mesh); } g.name = '路邊'; root.add(g); chunks.push({ z, o: g, far: k => k }); return B; };
  for (let z0 = ROAD.z0; z0 < ROAD.z1 - 60; z0 += 150) {
    const B = seg(z0 + 75, [['pine0', 80, leaf], ['pine1', 70, leaf], ['pine2', 80, leaf], ['pineFar', 190, leaf], ['rail', 30, steel], ['pole', 6, rusty], ['crag0', 40, rocky], ['crag1', 40, rocky]]); B.pineFar.mesh.castShadow = false;
    for (let i = 0; i < 620; i++) {
      const z = z0 + R() * 150, far = i % 3 === 0, s = R() < .5 ? 1 : -1, d = s * (far ? 46 + R() * R() * 150 : 9.5 + R() * 34), x = cx(z) + d, c = cliffAt(z), town = z > 768 && z < 925; if (z > 2992) continue; if (town && Math.abs(d) < 42) continue; if (noise2(x * .045 + 5, z * .045) < (far ? .30 : .38)) continue; if (c > .3 && !far && (s > 0 ? d < 13 : true) && R() < .8) continue;
      const y = height(x, z), sl = Math.hypot(height(x + 1, z) - y, height(x, z + 1) - y); if (sl > 1.15) continue; const k = far ? 'pineFar' : ['pine0', 'pine1', 'pine2'][i % 3], b = B[k]; if (b.n >= b.mesh.instanceMatrix.count) continue; b.add(x, y - .15, z, R() * 6.28, .75 + R() * .6, (R() - .5) * .07, (R() - .5) * .07);
    }
    for (let i = 0; i < 60; i++) { const z = z0 + R() * 150, c = cliffAt(z), s = R() < .7 ? 1 : -1, d = s * (7.8 + R() * R() * 24); if (z > 768 && z < 925 || z > 2990 || c < .5 && R() < .55) continue; const x = cx(z) + d, q = .35 + R() * R() * 2.2, b = B['crag' + (i % 2)]; if (b.n < 40) b.add(x, height(x, z) + q * .1, z, R() * 6.28, q, R() * .5, R() * .5); }
    for (let z = z0 + 3; z < z0 + 150; z += 6) if (cliffAt(z) > .35 && z < 2990 && B.rail.n < 30 && noise2(z * .021, 4) > .22) { const x = cx(z) - 5.6; B.rail.add(x, height(x, z) - .05, z, Math.PI / 2 + Math.atan(slopeX(z)), 1, 0, 0); }
    for (let z = z0 + 10; z < z0 + 150; z += 42) { if (z > 2985 || Math.abs(z - 860) < 40) continue; const x = cx(z) + 7.7; B.pole.add(x, height(x, z), z, (R() - .5) * .3, 1, (R() - .5) * .08, (R() - .5) * .08); }
  }
  // ---- 山村
  const town = new THREE.Group(); town.name = '山村'; root.add(town); chunks.push({ z: 850, o: town, r: 200 }); const wallM = scrapMaterial(surf.rust, { wear: .22, kind: 'stone', dust: [.62, .66, .72] });
  for (const [k, d, z, ry] of VILLAGE.houses) { const x = cx(z) + d, y = height(x, z) - .1, g = solo(pack[k], wallM, '石屋'), b = pack[k].box; g.position.set(x, y, z); g.rotation.y = ry; town.add(g); const c = Math.cos(ry), s = Math.sin(ry), hx = (k === 'house2' ? 8.4 : 7.2) / 2, hz = (k === 'house2' ? 10.6 : 9) / 2, ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz; void b; solid.add({ x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez, y0: y - 1, y1: y + 3.2, mat: 'concrete', obb: { cx: x, cz: z, hx, hz, ry } }); }
  const walls = new Batch(pack.stoneWall, wallM, 60, '石牆'); town.add(walls.mesh); for (const [d, z, ry] of VILLAGE.walls) { const x = cx(z) + d, y = height(x, z); walls.add(x, y - .05, z, ry, 1); solid.add({ x0: x - 1.5, x1: x + 1.5, z0: z - .3, z1: z + .3, y0: y - .5, y1: y + 1.0, mat: 'concrete' }); }
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, z = 776 + Math.floor(i / 2) * 11.4, x = cx(z) + s * 10.8; if (R() < .4 || Math.abs(z - 812) < 5) continue; walls.add(x, height(x, z) - .08, z, Math.PI / 2 + (R() - .5) * .1, 1); }
  // ---- 隧道
  const tunnel = new THREE.Group(); tunnel.name = '隧道'; root.add(tunnel); chunks.push({ z: 3090, o: tunnel, r: 260 }); const mouth = solo(pack.portal, stone, '隧道口'); mouth.position.set(cx(3000), gy(3000), 3000); mouth.rotation.y = Math.PI; tunnel.add(mouth); const tube = new Batch(pack.tube, stone, 20, '隧道'); tunnel.add(tube.mesh); for (let i = 0; i < 18; i++) tube.add(cx(3009), gy(3009), 3008.8 + i * 12, Math.PI, 1);
  const boulder = solo(pack.boulder, rocky, '懸在洞口上的岩石'); tunnel.add(boulder); const fallen = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const o = solo(pack['crag' + (i % 2)], rocky, '落石'); tunnel.add(o); return o; });
  // ---- 油罐車
  const tankers = TANKERS.map((z) => { const g = solo(pack.tanker, rusty, '油罐車'), x = cx(z) + 6.6; g.position.set(x, height(x, z) + .05, z); g.rotation.y = .12 + Math.atan(slopeX(z)); root.add(g); chunks.push({ z, o: g }); return { g, p: V(x, height(x, z) + 1.7, z), z, dead: false }; });
  const flakes = snowfall(); root.add(flakes.o); let last = 1e9;
  function tick(dt, eye, vel, inside = 0) { if (Math.abs(eye.z - last) > 6) { last = eye.z; for (const c of chunks) c.o.visible = Math.abs(c.z - eye.z) < (c.r || 0) + 430; } const u = flakes.u; u.eye.value.copy(eye); u.off.value.add(V(-1.7, -2.1, .8).multiplyScalar(dt)); u.wind.value.set(-1.7, -2.1, .8).sub(vel).multiplyScalar(.016); if (u.wind.value.length() < .05) u.wind.value.setLength(.05); u.amount.value = 1 - inside; }
  return { root, tick, tankers, boulder, fallen, rusty, steel, stone, snow, town, flakes, shape };
}
