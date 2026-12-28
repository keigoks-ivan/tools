// 第五章的場景：被砲火炸爛的海岸、海牆與鋼門、碉堡、海岬上的砲台。根節點原點＝(X0, 0, 0)，高度就是世界高度。
import * as THREE from 'three';
import { harborWater } from '../urban.js';
import { buildSiegeGun } from '../siege-gun.mjs';
import { C, kit, skin, Spray } from './dash-set.mjs';
import { X0, SEA, GATES, WALL, BUNKERS, FORT, GUNS, GUN, ground, shore, noise } from './barrage-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), none = new THREE.Matrix4().makeScale(0, 0, 0), smooth = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
const WALLC = [.33, .335, .325], TRIM = [.41, .415, .4];
const _m = new THREE.Matrix4(), _p = V(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const MARKS = 14, SCORCH = 26;

function landMaterial(U) {
  const T = (n, s) => { const t = new THREE.TextureLoader().load(new URL('../assets/' + n, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 6; if (s) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const m = new THREE.MeshStandardMaterial({ map: T('rock_diff.jpg', true), normalMap: T('rock_nor.jpg'), roughness: .96, vertexColors: true }); U.mud = { value: T('rubble_diff.jpg', true) };
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLand; uniform sampler2D mud; uniform vec4 marks[${MARKS}]; uniform vec4 burns[${SCORCH}]; uniform float landT; float landGlow, landEmber, landWet;
      float lh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ln(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(lh(i), lh(i+vec2(1,0)), f.x), mix(lh(i+vec2(0,1)), lh(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `
      vec3 far = texture2D(map, vMapUv * .137 + .31).rgb, rock = mix(diffuseColor.rgb, diffuseColor.rgb * .4 + far * .75, smoothstep(60., 420., distance(cameraPosition, vLand + vec3(2600., 0., 0.)))) * 1.1, dirt = texture2D(mud, vLand.xz * .055).rgb; float n = ln(vLand.xz * .21) * .6 + ln(vLand.xz * .9) * .4, g = dot(dirt, vec3(.33));
      dirt = mix(dirt * vec3(.62, .56, .5), vec3(.10, .085, .07), .35);
      vec3 base = mix(rock, dirt, smoothstep(.2, .7, vColor.g)); float snow = smoothstep(.34, .6, vColor.r + (n - .5) * .75 + (g - .3) * .5);
      base = mix(base, vec3(.66, .71, .78) * (.84 + n * .25), snow * .94);
      // 海邊：濕沙、浪花線
      float y = vLand.y - (${SEA.toFixed(1)}); landWet = 1. - smoothstep(.2, 2.6, y); base = mix(base, base * vec3(.42, .45, .5), landWet);
      float surge = .55 + .4 * sin(landT * .55 + vLand.z * .05) + .5 * (ln(vec2(vLand.z * .12, landT * .15)) - .5); float foam = smoothstep(.34, .0, abs(y - surge)) * smoothstep(.32, .62, ln(vLand.xz * .55 + landT * .12) * .7 + ln(vLand.xz * 1.9) * .4);
      base = mix(base, vec3(.62, .68, .72), foam * .85);
      // 炸過的地方是黑的；邊緣還在燒
      landEmber = 0.; for (int i = 0; i < ${SCORCH}; i++) { vec4 b = burns[i]; if (b.z < 1.) continue; float q = distance(vLand.xz, b.xy) / b.z; if (q > 1.7) continue; float j = q + (n - .5) * .9; float k = 1. - smoothstep(.45, 1.25, j); base = mix(base, vec3(.028, .025, .024) * (.7 + g), k * .94); landEmber += b.w * (1. - smoothstep(.0, .7, j)) * smoothstep(.56, .8, ln(vLand.xz * 1.3)); }
      // 砲彈要落在哪裡：外圈不動、裡面往外填滿
      landGlow = 0.; for (int i = 0; i < ${MARKS}; i++) { vec4 b = marks[i]; if (b.z < 1.) continue; float d = distance(vLand.xz, b.xy), q = d / b.z; if (q > 1.1) continue; float w = fwidth(d) * 1.2 / b.z; float ring = smoothstep(.055 + w, .02, abs(q - .96)), fill = step(q, b.w) * (.16 + .3 * q * q), lip = smoothstep(.07 + w, .0, abs(q - b.w)) * step(q, 1.); landGlow = max(landGlow, (ring * .95 + fill + lip * .6) * (.75 + .25 * sin(landT * 30. * b.w))); }
      diffuseColor.rgb = base * vColor.b * (1. - .5 * min(1., landGlow));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .34, landWet * .8);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3.4, .42, .10) * landGlow + vec3(3.6, .9, .14) * landEmber;');
  };
  m.customProgramCacheKey = () => 'barrage-land-v2'; return m;
}
const steps = (list) => list.flatMap(([a, b, d]) => { const n = Math.round(Math.abs(b - a) / d); return Array.from({ length: n }, (_, i) => a + (b - a) * i / n); });
function landGeo() {
  const us = [...steps([[-1150, -560, 59], [-560, -240, 20], [-240, -136, 9], [-136, 112, 4.6], [112, 190, 13]]), 190], zs = [...steps([[1300, 800, 50], [800, 640, 16], [640, -600, 5.6], [-600, -760, 14], [-760, -1500, 60]]), -1500], nx = us.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), col = new Float32Array(nx * nz * 3), idx = [];
  for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) { pos.set([us[k], ground(us[k], zs[j]), zs[j]], i * 3); uv.set([(us[k] - pos[i * 3 + 1] * 1.1) / 24, zs[j] / 24], i * 2); if (j && k) { const a = i, b = i - 1, c = i - nx, d = c - 1; idx.push(d, c, b, b, c, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; if (N.getY(Math.floor(nx * nz / 2)) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  for (let i = 0; i < nx * nz; i++) { const u = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], n = g.attributes.normal.getY(i), field = smooth(-u, -90, 40) * (1 - smooth(-u, 130, 210)); col[i * 3] = smooth(n, .7, .95) * smooth(y, 1.5, 7) * (.56 + .36 * smooth(-u, 100, 240)) - .16 * field * noise(u * .02, z * .02); col[i * 3 + 1] = smooth(n, .74, .93); col[i * 3 + 2] = .62 + .38 * smooth(n, .3, .85); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeBoundingSphere(); return g;
}

export function buildBarrage(scene, world) {
  const root = new THREE.Group(); root.name = '砲火海岸'; root.position.set(X0, 0, 0); scene.add(root);
  const mat = skin(scene), stone = skin(scene, true), U = { marks: { value: Array.from({ length: MARKS }, () => new THREE.Vector4()) }, burns: { value: Array.from({ length: SCORCH }, () => new THREE.Vector4()) }, landT: { value: 0 } };
  const add = (g, m, name, cast = true) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; }, inst = (g, n, name, m = mat) => { const o = new THREE.InstancedMesh(g, m, n); o.name = name; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; for (let i = 0; i < n; i++) o.setMatrixAt(i, none); root.add(o); return o; };
  const land = add(landGeo(), landMaterial(U), '海岸', false); land.frustumCulled = false;
  const water = harborWater('x', 9e5), sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 24, 24).rotateX(-Math.PI / 2), water); sea.name = '砲火・海'; sea.receiveShadow = true; sea.userData.noAO = true; sea.position.y = SEA; root.add(sea); sea.onBeforeRender = () => { water.userData.seaTime.value = performance.now() * .001; };
  const fire = (u, z, r) => { U.burns.value[fire.i = ((fire.i ?? -1) + 1) % SCORCH].set(u, z, r, 1.2); };

  // ---- 海牆：兩道，中間一扇大鋼門
  const wk = kit(), W = WALL, g0 = W.at - W.half, g1 = W.at + W.half;
  for (const { z } of GATES) {
    for (const [a, b] of [[W.u0, g0], [g1, W.u1]]) { const m = (a + b) / 2, w = b - a; wk.box(m, W.top / 2 - 6, z, w, W.top + 12, W.deep, WALLC); wk.box(m, W.top + .5, z, w + 1, 2, W.deep + 2.4, TRIM); wk.box(m, 3, z + W.deep / 2 + 2, w, 18, 4, WALLC, -.24); for (let u = a + 9; u < b - 4; u += 17) { wk.box(u, W.top / 2, z + W.deep / 2 + .6, 3.2, W.top - 2, 2, TRIM); wk.box(u + 8, W.top * .66, z + W.deep / 2 + .15, 6, 1.7, .5, C.dark); wk.box(u + 8, W.top * .66 + 1.7, z + W.deep / 2 + .6, 7, .7, 1.2, WALLC); } }
    for (const u of [g0 - 5, g1 + 5]) { wk.box(u, W.top / 2 + 3, z, 10, W.top + 18, W.deep + 6, WALLC); wk.box(u, W.top + 12.6, z, 11.4, 1.4, W.deep + 7.4, TRIM); wk.box(u, W.top + 8, z + W.deep / 2 + 3.2, 6, 1.6, .4, C.lampRed); }
    wk.box(W.at, W.top + 5, z, W.half * 2, 7, W.deep, WALLC);
  }
  add(wk.build(), stone, '海牆'); const wm = kit(); for (const { z } of GATES) { for (let u = W.u0 + 12; u < W.u1; u += 34) if (Math.abs(u - W.at) > W.half + 14) { wm.tube(u, W.top + 5, z, .3, .4, 8, C.steel, 'y', 8); wm.box(u, W.top + 9, z + 1.4, 3.4, 1.8, 1, C.steel); wm.box(u, W.top + 9, z + 2, 2.8, 1.3, .2, C.lampWhite); } for (let u = W.u0; u < W.u1; u += 6) if (Math.abs(u - W.at) > W.half + 10) wm.bar([u, W.top + 1.5, z + 5], [u + 6, W.top + 3.2, z + 5], .14, C.steel); wm.box(W.at, W.top + 1.4, z + W.deep / 2 + .4, 34, 1.2, .4, C.amber); }
  add(wm.build(), mat, '海牆・燈');
  const dk = kit(), H = W.top + 1; dk.box(0, H / 2, 0, W.half * 2, H, 3.6, [.2, .22, .23]); for (const s of [-1, 1]) { for (let y = 4; y < H; y += 6.6) dk.box(s * 11, y, 2, 20.6, 1.1, .7, C.steel); for (const x of [2, 11, 20]) dk.box(s * x, H / 2, 2.1, 1.3, H - 1, .9, C.steel); dk.box(s * 11, H * .52, 2.05, 12, 4.4, .5, C.amber, 0, 0, 0); dk.box(s * 11, 2, 2.2, 21, 2.4, .5, C.red); } dk.box(0, H / 2, 2.2, .7, H, 1.4, C.dark);
  for (let y = 3; y < H; y += 4) dk.box(0, y, 2.9, 3.4, .8, .3, C.steel);
  const dg = dk.build(), gates = GATES.map((G, i) => { const pivot = new THREE.Group(); pivot.position.set(W.at, ground(W.at, G.z) - .5, G.z); root.add(pivot); const m = new THREE.Mesh(dg, mat); m.castShadow = m.receiveShadow = true; m.name = '海牆・鋼門'; pivot.add(m); const gy = ground(W.at, G.z), side = [[W.u0 - 60, g0], [g1, W.u1 + 60]].map(([a, b]) => ({ x0: X0 + a, x1: X0 + b, z0: G.z - W.deep / 2, z1: G.z + W.deep / 2, top: W.top + 1.5 })), box = { x0: X0 + g0, x1: X0 + g1, z0: G.z - 3, z1: G.z + 3, top: W.top + 8 }; for (const b of [...side, box]) world.addCollider(b);
    return { ...G, i, pivot, mesh: m, box, gy, hits: 0, open: false, t: 0, reset(open) { this.open = open; this.hits = 0; this.t = open ? 9 : 0; box.top = open ? -1e4 : W.top + 8; this.tick(0); }, tick(dt) { if (this.open) this.t += dt; const k = this.open ? Math.min(1, (this.t / 1.5) ** 2) : 0, b = this.t > 1.5 ? Math.exp(-(this.t - 1.5) * 4) * Math.sin((this.t - 1.5) * 14) * .03 : 0; pivot.rotation.x = -(Math.PI / 2 - .05) * k + b + this.hits * .03 * (1 - k); m.rotation.z = this.hits * .008 * (1 - k); } }; });

  // ---- 碉堡：矮、厚、一條射口；垮了換成一堆水泥
  const bk = kit(); bk.box(0, 3.2, 0, 19, 9, 17, WALLC); bk.box(0, 8.6, -.6, 21.4, 2.6, 20, TRIM); bk.box(0, 10.6, -1, 14, 1.8, 13, WALLC); bk.box(0, 3, 9.6, 21, 8, 4, WALLC, -.46); bk.box(0, 6.1, 8.7, 15, 1.9, 1.4, C.dark); for (const s of [-1, 1]) { bk.box(s * 10.8, 2.6, 1, 5, 9, 17, WALLC, 0, 0, s * .4); bk.box(s * 6.4, 12.2, -2, 1.4, 1.6, 1.4, C.steel); } bk.box(0, 11.7, 1.6, 3, .7, 3, C.dark);
  const rk = kit(), R = rnd(41); for (let i = 0; i < 34; i++) { const a = R() * 6.28, d = R() ** .7 * 13, s = 2 + R() * 5; rk.box(Math.cos(a) * d, 1 + (1 - d / 13) * R() * 5, Math.sin(a) * d, s, s * .55, s * (.6 + R() * .7), R() < .5 ? C.stone : [.22, .21, .2], R() * .9 - .45, R() * 3, R() * .9 - .45); } for (let i = 0; i < 12; i++) { const a = R() * 6.28; rk.bar([Math.cos(a) * 6, 1, Math.sin(a) * 6], [Math.cos(a) * (9 + R() * 4), 4 + R() * 5, Math.sin(a) * (9 + R() * 4)], .22, C.steel); }
  const bg = bk.build(), rg = rk.build(), gk = kit(); gk.tube(0, 0, 3.4, .55, .7, 8, C.steel, 'z', 12); gk.tube(0, 0, 7.6, .85, .85, 1.2, C.dark, 'z', 12); gk.box(0, 0, 0, 2.4, 1.5, 2, C.dark); const gg = gk.build();
  const bunkers = BUNKERS.map(([u, z]) => { const y = Math.min(...[-9, 0, 9].flatMap((a) => [-9, 9].map((b) => ground(u + a, z + b)))), g = new THREE.Group(); g.position.set(u, y, z); root.add(g); const a = new THREE.Mesh(bg, stone), b = new THREE.Mesh(rg, stone), c = new THREE.Mesh(gg, mat); for (const m of [a, b, c]) { m.castShadow = m.receiveShadow = true; g.add(m); } a.name = '碉堡'; b.visible = false; c.position.set(0, 6.1, 7.4); c.rotation.order = 'YXZ'; const box = { x0: X0 + u - 11, x1: X0 + u + 11, z0: z - 9.5, z1: z + 10.5, top: y + 11 }; world.addCollider(box); return { u, z, y, a, b, c, box, up: true, set(on) { this.up = on; a.visible = c.visible = on; b.visible = !on; box.top = on ? y + 11 : -1e4; } }; });

  // ---- 房子、油槽、瞭望塔：打得壞
  const hk = kit(); hk.box(0, 3.1, 0, 10, 7.2, 13, [.36, .33, .28]); for (const s of [-1, 1]) { hk.box(s * 2.9, 8, 0, 7.3, .5, 14.4, [.5, .55, .6], 0, 0, -s * .62); for (const z of [-3.6, 0, 3.6]) { hk.box(s * 5.03, 3.4, z, .1, 1.8, 1.7, z ? C.dark : C.lampWarm); hk.box(s * 5.1, 2.3, z, .3, .2, 2.1, C.pale); } } for (const z of [-6.4, 6.4]) hk.bar([0, 6.6, z], [0, 9.9, z], 5, [.36, .33, .28], .4); hk.box(2.4, 9.8, 3, 1.3, 3.4, 1.3, [.3, .15, .11]); hk.box(0, 1.6, 6.56, 1.6, 3.2, .1, [.12, .09, .07]);
  const ok = kit(); ok.tube(0, 5.4, 0, 7.4, 7.4, 11.6, C.pale, 'y', 28); ok.tube(0, 11.8, 0, .6, 7.4, 1.6, C.pale, 'y', 28); for (const y of [2.6, 6, 9.4]) ok.tube(0, y, 0, 7.52, 7.52, .28, C.steel, 'y', 28); ok.tube(0, 10.2, 0, 7.5, 7.5, .8, C.red, 'y', 28, true); for (let i = 0; i < 9; i++) { const a = i * .13; ok.box(Math.cos(a) * 8, 1 + i * 1.25, Math.sin(a) * 8, 1.4, .15, 1.2, C.steel, 0, -a); }
  const tk = kit(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tk.bar([a * 3.4, -1, b * 3.4], [a * 2.1, 17, b * 2.1], .5, C.steel); for (const y of [4, 9, 14]) { const w = 3.2 - y * .07; for (const s of [-1, 1]) { tk.bar([-w, y - 3.6, s * w], [w, y, s * w], .2, C.steel); tk.bar([s * w, y - 3.6, w], [s * w, y, -w], .2, C.steel); } } tk.box(0, 17.4, 0, 6.6, .5, 6.6, C.steel); tk.box(0, 19.4, 0, 5.4, 3.4, 5.4, C.navy); tk.box(0, 20, 2.75, 4.6, 1.3, .1, C.lampWarm); tk.box(0, 21.5, 0, 7, .6, 7, [.5, .55, .6]); tk.box(0, 22.8, 1.4, 1.8, 1.4, 1, C.steel); tk.box(0, 22.8, 1.95, 1.4, 1, .12, C.lampWhite);
  const KIND = { house: { g: hk.build(), w: 6.6, h: 9, hp: 5 }, tank: { g: ok.build(), w: 7.6, h: 12, hp: 4 }, tower: { g: tk.build(), w: 3.6, h: 22, hp: 3 } };
  const at = [['house', -112, 566, .3], ['house', -92, 530, .1], ['house', -116, 494, 1.5], ['tank', -86, 452], ['tank', -106, 446], ['house', -70, 484, 1.7], ['tower', 2, 470], ['house', -122, 402, .2], ['house', -98, 372, 0], ['tower', -78, 268], ['tank', 6, 276], ['tank', 22, 288], ['tower', 34, 190], ['house', -120, 180, .4], ['house', -96, 150, 1.4], ['house', -122, 116, 0], ['house', -70, 128, .2], ['tank', -90, 82], ['tower', -4, 96], ['tank', 16, 70], ['house', -124, 48, .1], ['tower', -66, -28], ['tank', -92, -22], ['tank', 8, -36], ['house', -96, -218, .5], ['house', -76, -254, .2], ['tower', -30, -236]];
  const pools = Object.fromEntries(Object.entries(KIND).map(([k, o]) => [k, inst(o.g, at.filter((a) => a[0] === k).length, '海岸・' + k)])), n = {}, props = at.map(([kind, u, z, ry = 0]) => { const K = KIND[kind], i = n[kind] = (n[kind] ?? -1) + 1, y = ground(u, z) - .4, box = { x0: X0 + u - K.w, x1: X0 + u + K.w, z0: z - K.w, z1: z + K.w, top: y + K.h }, p = { ...box, box, gy: y, cx: X0 + u, cz: z, kind, u, z, y, ry, i, hp: K.hp, hpMax: K.hp, st: 0, k: 0, tilt: Math.random() * 6.28 }; box.bld = p; world.addCollider(box); return p; });
  const drawProp = (p) => { const K = KIND[p.kind], k = Math.min(1, p.k * 1.5), q = _q.setFromEuler(_e.set(Math.sin(p.tilt) * k * .34, p.ry, Math.cos(p.tilt) * k * .34)); pools[p.kind].setMatrixAt(p.i, _m.compose(_p.set(p.u, p.y - k * K.h * .16, p.z), q, _s.set(1 + k * .12, 1 - k * .8, 1 + k * .12))); pools[p.kind].instanceMatrix.needsUpdate = true; };
  for (const p of props) drawProp(p);

  // ---- 不會動的雜物：拒馬、龍齒、電線桿、燒掉的車、交通壕的沙包
  const sk = kit(), S = rnd(23); for (let i = 0; i < 74; i++) { const z = 650 - i * 12.6 + S() * 6, u = shore(z) - 12 - S() * 20, y = ground(u, z) + 1.3, r = S() * 3; if (z < -270) break; for (const a of [[1, 1, 1], [-1, 1, 1], [1, 1, -1]]) { const c = Math.cos(r), s = Math.sin(r), t = [a[0] * 1.9, a[1] * 1.7, a[2] * 1.9], x = t[0] * c - t[2] * s, q = t[0] * s + t[2] * c; sk.bar([u - x, y - t[1], z - q], [u + x, y + t[1], z + q], .36, C.steel); } }
  for (let i = 0; i < 26; i++) { const z = 640 - i * 36, u = -132 + 5 * Math.sin(i), y = ground(u, z); if (z < -290) break; sk.tube(u, y + 5, z, .2, .28, 12, [.2, .15, .1], 'y', 7); sk.box(u, y + 10, z, 3.6, .24, .24, [.2, .15, .1]); }
  add(sk.build(), mat, '海灘障礙');
  const vk = kit(); vk.box(0, 1.3, 0, 3, 1.4, 7.4, C.dark, .06, 0, .1); vk.box(0, 2.5, -2.4, 2.8, 1.6, 2.2, [.05, .045, .04], .1); for (const q of [-1, 1]) for (const z of [-2.3, .8, 2.6]) vk.tube(q * 1.5, .5, z, .7, .7, .5, [.03, .03, .03], 'x', 10); const wrecks = [[-54, 545, .4], [-20, 508, 2], [-58, 350, 1.1], [8, 352, .2], [-48, 178, 2.4], [-14, 20, .9], [-60, -14, 1.8]], burnt = inst(vk.build(), wrecks.length, '燒掉的車'); wrecks.forEach(([u, z, r], i) => burnt.setMatrixAt(i, _m.compose(_p.set(u, ground(u, z) + .1, z), _q.setFromEuler(_e.set(.05, r, .08)), _s.set(1.2, 1.2, 1.2))));
  const ck = kit(); for (const z of [210, -190]) for (let i = 0; i < 30; i++) for (let j = 0; j < 2; j++) { const u = -150 + i * 7.4 + j * 3.6, q = z - 12 - j * 6; if (Math.abs(u - W.at) < 20 || u > shore(q) - 4) continue; const g = new THREE.CylinderGeometry(.7, 1.9, 3.4, 4).rotateY(Math.PI / 4); ck.put(g.translate(u, ground(u, q) + 1, q), C.stone); }
  // 海岬上的砲台：砲座圍牆、彈藥庫、指揮塔
  const F = FORT, y = F.y; for (const [u, z] of GUNS) { for (let i = 0; i < 9; i++) { const a = Math.PI * .62 + i / 8 * Math.PI * .76; ck.box(u + Math.cos(a) * 22, y + 2.4, z + Math.sin(a) * 22, 2.2, 5.6, 7.6, WALLC, 0, -a); ck.box(u + Math.cos(a) * 22, y + 5.4, z + Math.sin(a) * 22, 2.8, .6, 8, TRIM, 0, -a); } ck.tube(u, y - .1, z, 19, 19.6, .7, TRIM, 'y', 40); ck.tube(u, y + .02, z, 16.4, 16.4, .6, WALLC, 'y', 40); }
  for (const z of [F.z - 29, F.z + 29]) { ck.box(40, y + 3.4, z, 24, 8, 11, WALLC); ck.box(40, y + 7.8, z, 26, 1.4, 13, TRIM); ck.box(27.8, y + 2.6, z, .5, 5, 6, C.dark); }
  ck.box(-24, y + 6, F.z, 20, 14, 26, WALLC); ck.box(-24, y + 13.6, F.z, 22, 1.4, 28, TRIM); ck.box(-22, y + 19, F.z, 13, 10, 15, WALLC); ck.box(-22, y + 24.6, F.z, 15, 1.2, 17, TRIM); for (const s of [-1, 1]) ck.box(-6, y + .9, F.z + s * 99, 116, 3.4, 2, WALLC);
  add(ck.build(), stone, '砲台・水泥'); world.addCollider({ x0: X0 - 34, x1: X0 - 14, z0: F.z - 13, z1: F.z + 13, top: y + 14 }); world.addCollider({ x0: X0 - 28.5, x1: X0 - 15.5, z0: F.z - 7.5, z1: F.z + 7.5, top: y + 25 }); for (const z of [F.z - 29, F.z + 29]) world.addCollider({ x0: X0 + 28, x1: X0 + 52, z0: z - 5.5, z1: z + 5.5, top: y + 8.4 });
  const mk = kit(); mk.box(-15.4, y + 20.6, F.z, .3, 2, 12, C.lampCyan); for (const s of [-1, 1]) { mk.box(-22, y + 20.6, F.z + s * 7.6, 9, 2, .3, C.lampCyan); mk.box(-13.8, y + 8, F.z + s * 7, .3, 1.4, 6, C.lampWarm); } mk.tube(-22, y + 30, F.z, .5, .8, 12, C.steel, 'y', 10); mk.box(-22, y + 36, F.z, .8, .8, .8, C.lampRed); for (const z of [-540, -500, -440, -400]) for (const u of [-52, 4]) { mk.tube(u, y + 5, z, .22, .3, 11, C.steel, 'y', 8); mk.box(u + 1.4, y + 10.4, z, 3, .4, 1, C.steel); mk.box(u + 1.6, y + 10.1, z, 2.4, .2, .7, C.lampWhite); } for (let i = 0; i < 40; i++) { const u = -44 + (i * 37 % 90), z = F.z - 90 + (i * 53 % 180); if (u > 22 || Math.abs(u + 24) < 14 && Math.abs(z - F.z) < 18) continue; mk.box(u, y + .9 + (i % 3 ? 0 : 1.7), z, 2.4, 1.6, 3.4, i % 2 ? [.16, .19, .12] : [.2, .18, .12], 0, i); } for (const z of [F.z - 29, F.z + 29]) mk.box(27.4, y + 6, z, .4, .7, 4, C.lampRed); mk.box(-22, y + 28, F.z + 3, 7, 3.4, .5, C.pale, -.2);
  add(mk.build(), mat, '砲台・鋼');
  const guns = GUNS.map(([u, z], i) => { const g = buildSiegeGun(world, scene, { x: X0 + u, z, deck: y + .4, pivot: 11, yaw: GUN.yaw, hue: [0x49545a, 0x525b52, 0x49545a][i] }); g.M.lamp.color.setRGB(3, .5, .12); g.box = { x0: X0 + u - 11, x1: X0 + u + 11, z0: z - 9, z1: z + 9, top: y + 11 }; world.addCollider(g.box); return g; });

  // ---- 山坡上的樹
  const pk = kit(), PR = rnd(5); for (let q = 0; q < 5; q++) { const r = .27 - q * .048, y0 = .1 + q * .165, L = .3 - q * .022, g = new THREE.ConeGeometry(r, L, 11, 1, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < 0) { const k = (i % 11) % 2 ? 1.12 : .7; P.setXYZ(i, P.getX(i) * k, P.getY(i) - (k > 1 ? .035 : -.03) + PR() * .012, P.getZ(i) * k); } g.computeVertexNormals(); pk.put(g.translate(0, y0 + L / 2, 0), q % 2 ? [.05, .075, .06] : [.032, .052, .044]); const c = new THREE.ConeGeometry(r * .62, L * .62, 7, 1, true); pk.put(c.translate(0, y0 + L * .72, 0), [.5, .56, .62]); } pk.tube(0, .02, 0, .025, .04, .26, [.09, .065, .05], 'y', 5); const trees = inst(pk.build(), 420, '海岸・樹', stone), Q = rnd(8); for (let i = 0; i < 420; i++) { const z = 1000 - Q() * 2100, u = -148 - Q() ** 1.4 * 420, h = 8 + Q() * 10; if (Math.abs(z - F.z) < 120 && u > -180) continue; trees.setMatrixAt(i, _m.compose(_p.set(u, ground(u, z) - .6, z), _q.setFromEuler(_e.set(0, Q() * 6, 0)), _s.set(h, h, h))); }

  // ---- 空中的砲彈：發亮的長條
  const shellM = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.2, .9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), shells = new THREE.InstancedMesh(new THREE.CylinderGeometry(.9, .12, 1, 7).rotateX(Math.PI / 2), shellM, 48); shells.name = '砲彈'; shells.frustumCulled = false; shells.userData.noAO = true; for (let i = 0; i < 48; i++) shells.setMatrixAt(i, none); root.add(shells);
  const dirt = new Spray(root, 460), splash = new Spray(root, 520); dirt.mat.uniforms.tint.value.setRGB(.13, .105, .085); dirt.mesh.name = '土柱'; dirt.floor = -30; const flames = new Spray(root, 200); flames.mat.uniforms.tint.value.setRGB(7, 2.6, .55); flames.mat.blending = THREE.AdditiveBlending; flames.mesh.name = '火光';
  return {
    root, mat, stone, land, sea, U, gates, bunkers, props, guns, shells, dirt, splash, flames, drawProp, fire, KIND,
    clear() { dirt.clear(); splash.clear(); flames.clear(); for (const m of U.marks.value) m.set(0, 0, 0, 0); for (const b of U.burns.value) b.set(0, 0, 0, 0); },
    tick(dt, t) { U.landT.value = t; for (const b of U.burns.value) b.w = Math.max(0, b.w - dt * .13); for (const g of gates) g.tick(dt); for (const p of props) if (p.st && p.k < 1) { p.k += dt; drawProp(p); } dirt.update(dt, 5); splash.update(dt, 3); flames.update(dt, 2); },
  };
}
