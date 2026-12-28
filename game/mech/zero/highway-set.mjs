// 高架公路的場景：路面、護欄、橋墩、吊橋、收費站、門架、拋錨車。橋面一段 24 公尺，全部用實例化網格，斷掉的那段自己往下掉。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { car as carParts, carMaterials } from './props.js';
import { highwayBoards } from '../road-signs.mjs';
import { at, SPAN, HALF, HOLES, RAMPS, TOLL, END, obstacles } from './highway-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a, b) => a + Math.random() * (b - a);
const N = Math.ceil(END / SPAN) + 14, SEA = Math.floor(2790 / SPAN);      // 總段數；從這一段起是跨海大橋
const PYLONS = [3192, 4200], TOP = 74;                                     // 吊橋主塔的位置與塔頂高
const steel = [.42, .5, .53], pale = [.74, .77, .76], bridgeGreen = [.5, .6, .57], dark = [.12, .13, .14];
const _o = {}, _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _p = V(), _s = V(1, 1, 1), _m = new THREE.Matrix4(), _n = new THREE.Matrix4();
const none = new THREE.Matrix4().makeScale(0, 0, 0);

// 沿著彎道把直的橋面掰彎：每段帶一個曲率
export function curved(src, key, extra) {
  const m = src.clone(), old = src.onBeforeCompile, k0 = src.customProgramCacheKey?.call(src) || '';
  m.userData = { ...src.userData }; m.side = src.side;
  m.onBeforeCompile = (sh, r) => {
    old?.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 spanBend;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += spanBend.x * position.z * position.z * .5; transformed.z -= spanBend.x * position.z * position.x;');
    extra?.(sh);
  };
  m.customProgramCacheKey = () => 'highway-' + key + k0; return m;
}
// 瀝青路面：車道線、輪胎壓出來的亮帶、補丁、裂縫、伸縮縫，都用沿路公尺數算，不會重複
// edge：兩側白實線離中線多遠（四線 6.95、六線 10.425）
export function asphalt(edge = 6.95) {
  const tl = new THREE.TextureLoader(), T = (n, srgb) => { const t = tl.load(new URL('../assets/' + n, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const src = new THREE.MeshStandardMaterial({ map: T('asphalt_diff.jpg', true), normalMap: T('asphalt_nor.jpg'), roughnessMap: T('asphalt_arm.jpg'), roughness: 1, color: 0x8d9296 });
  return curved(src, 'asphalt-v2-' + edge, (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoad;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = vec2(-position.x, position.z + spanBend.y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vRoad; float roadLine;
      float rH(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float rN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rH(i), rH(i + vec2(1,0)), f.x), mix(rH(i + vec2(0,1)), rH(i + vec2(1,1)), f.x), f.y); }
      float band(float x, float c, float w){ float a = fwidth(x) * .7 + .004; return smoothstep(w + a, w - a, abs(x - c)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 p = vRoad; float wear = rN(p * vec2(9., 2.1)) * .6 + rN(p * vec2(31., 17.)) * .4, big = rN(p * vec2(.22, .05) + 7.);
        float lane = abs(fract((p.x + 6.95) / 3.475) - .5) * 3.475;            // 離車道中心多遠
        float tyre = smoothstep(.42, .1, abs(lane - .85)) * (.55 + .45 * rN(p * vec2(1.4, .06)));
        diffuseColor.rgb *= .78 + .34 * big; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .66, tyre);
        float oil = smoothstep(.34, 0., lane) * smoothstep(.45, .8, rN(p * vec2(1.1, .21) + 3.)); diffuseColor.rgb *= 1. - .34 * oil;
        vec2 cell = floor(vec2((p.x + 6.95) / 3.475, p.y / 11.)); float patchy = step(.86, rH(cell + 5.));   // 補過的一塊
        diffuseColor.rgb *= 1. - .3 * patchy;
        float crack = smoothstep(.035, .0, abs(rN(p * vec2(.8, .55)) - .5)) * step(.52, rN(p * .13 + 11.)); diffuseColor.rgb *= 1. - .55 * crack;
        float dash = step(fract(p.y / 20.), .4), l = max(band(abs(p.x), 3.475, .075), ${edge > 7 ? 'max(band(abs(p.x), 6.95, .075), band(p.x, 0., .075))' : 'band(p.x, 0., .075)'}) * dash;
        l = max(l, band(abs(p.x), ${edge.toFixed(3)}, .1)); roadLine = l * smoothstep(.16, .42, wear + .12);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .70, .66) * (.8 + .3 * wear), roadLine * .9);
        float joint = abs(fract(p.y / 24. + .5) - .5) * 24., teeth = step(.5, fract(p.x * 5.));
        float jm = smoothstep(.2, .16, joint); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.025), vec3(.2, .2, .2), teeth), jm);
        float grit = smoothstep(${(edge - .35).toFixed(2)}, ${(edge + .75).toFixed(2)}, abs(p.x)) * (.5 + .5 * rN(p * vec2(3., .7))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .15, .125), grit * .6); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(clamp(roughnessFactor * .92, .5, 1.), .55, roadLine);');
  });
}

export function buildHighway(mats, groundAt) {
  const root = new THREE.Group(); root.name = '高架公路';
  const kit = (make, bent = true) => { const b = new Builder(mats, { add: () => ({}) }), g = new THREE.Group(); make(b); return b.build(g).map((m) => ({ key: m.name.slice(4), geo: m.geometry, cast: m.castShadow, bent })); };
  const bentM = {}, road = asphalt();
  const material = (p) => p.key === 'road' ? road : p.bent ? (bentM[p.key] ||= curved(mats[p.key], p.key)) : mats[p.key];
  const sets = [];
  // 一組零件 × n 個位置
  function batch(parts, n, name) {
    const meshes = parts.map((p) => {
      const g = p.geo, im = new THREE.InstancedMesh(g, material(p), n); im.name = name; im.castShadow = !!p.cast; im.receiveShadow = true; im.frustumCulled = false; im.userData.noAO = p.bent; im.userData.fieldGeometry = true;
      if (p.bent) g.setAttribute('spanBend', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2));
      root.add(im); return im;
    });
    const S = { meshes, set(i, m) { for (const im of meshes) { im.setMatrixAt(i, m); im.instanceMatrix.needsUpdate = true; } }, bend(i, k, s) { for (const im of meshes) im.geometry.attributes.spanBend?.setXY(i, k, s); }, tint(i, c) { for (const im of meshes) if (im.userData.paint) im.setColorAt(i, c); } };
    sets.push(S); return S;
  }
  // ---- 橋面：u 往右＝本地 −x
  function deckParts(half, lamp, sea) {
    const x0 = half ? .1 : -HALF, x1 = HALF, H = SPAN / 2;
    const parts = kit((b) => {
      b.deco('concrete', x0, x1, -.42, -.02, -H, H, { tint: [.86, .88, .9] });
      for (const s of half ? [1] : [-1, 1]) {                                 // 水泥護欄＋鋼管扶手
        const a = s * 7.78, c = s * HALF; b.deco('concrete', Math.min(a, c), Math.max(a, c), -.02, .86, -H, H, { tint: [1.02, 1.02, 1.0] });
        b.deco('concrete', Math.min(s * 7.6, a), Math.max(s * 7.6, a), -.02, .3, -H, H, { tint: [.8, .8, .8] });
        b.deco('concrete', Math.min(c, s * (HALF + .16)), Math.max(c, s * (HALF + .16)), -.62, .06, -H, H, { tint: [.7, .71, .72] });
        for (let z = -H + 1; z < H; z += 2) b.deco('painted', s * 8 - .05, s * 8 + .05, .86, 1.34, z - .05, z + .05, { tint: pale });
        for (const y of [1.08, 1.34]) b.deco('painted', s * 8 - .055, s * 8 + .055, y - .045, y + .045, -H, H, { tint: pale });
        for (let z = -H + 3; z < H; z += 6) b.deco('lamp', Math.min(a, a - s * .05), Math.max(a, a - s * .05), .52, .62, z - .07, z + .07, { tint: s > 0 ? [1.5, .5, .06] : [1.1, 1.05, .9] });
        b.deco('painted', s * (HALF + .3) - .09, s * (HALF + .3) + .09, -.42, -.24, -H, H, { tint: steel });
      }
      if (sea) {                                                               // 吊橋：桁架
        for (const s of half ? [1] : [-1, 1]) {
          b.deco('painted', s * 7.6 - .3, s * 7.6 + .3, -.95, -.42, -H, H, { tint: bridgeGreen }); b.deco('painted', s * 7.6 - .3, s * 7.6 + .3, -5.4, -4.8, -H, H, { tint: bridgeGreen });
          for (let i = 0; i < 4; i++) { const z = -H + 3 + i * 6; b.deco('painted', s * 7.6 - .16, s * 7.6 + .16, -4.8, -.9, z - .16, z + .16, { tint: bridgeGreen });
            const d = new THREE.BoxGeometry(.24, 5.6, .24).rotateX(.98 * (i % 2 ? 1 : -1)); b.mesh('painted', d, s * 7.6, -2.9, z + 3 - 6 * (i === 3 ? 1 : 0), 0, { shade: 1, tint: bridgeGreen }); d.dispose(); }
        }
        for (let z = -H + 3; z < H; z += 6) { b.deco('painted', x0 + .3, x1 - .5, -1.1, -.42, z - .2, z + .2, { tint: bridgeGreen }); b.deco('painted', x0 + .3, x1 - .5, -5.3, -4.95, z - .15, z + .15, { tint: bridgeGreen }); }
      } else {
        for (const x of half ? [4.6] : [-4.6, 4.6]) { b.deco('landmarkPaint', x - 1.2, x + 1.2, -2.15, -.42, -H, H, { tint: [.55, .63, .66] }); b.deco('landmarkPaint', x - 1.32, x + 1.32, -2.23, -2.12, -H, H, { tint: [.48, .55, .58] }); for (let z = -H + 2; z < H; z += 4) b.deco('landmarkPaint', x - 1.27, x + 1.27, -2.12, -.45, z - .05, z + .05, { tint: [.5, .58, .61] }); }
        for (let z = -H + 1; z < H; z += 5.5) b.deco('painted', x0 + .4, x1 - .4, -1.2, -.8, z - .12, z + .12, { tint: steel });
      }
      if (lamp) {                                                              // 路燈
        const p = new THREE.CylinderGeometry(.075, .13, 9.4, 8).translate(0, 4.7, 0); b.mesh('painted', p, 8.02, .86, 0, 0, { shade: 1, tint: pale }); p.dispose();
        const a = new THREE.CylinderGeometry(.05, .065, 2.7, 6).rotateZ(1.33).translate(-1.28, 0, 0); b.mesh('painted', a, 8.02, 10.5, 0, 0, { shade: 1, tint: pale }); a.dispose();
        b.deco('painted', 4.75, 5.55, 10.74, 10.88, -.17, .17, { tint: [.5, .52, .53] }); b.deco('lamp', 4.82, 5.5, 10.7, 10.745, -.13, .13, { tint: [1.5, 1.05, .55] });
      }
    });
    const g = new THREE.PlaneGeometry(half ? 7.6 : 15.4, SPAN, half ? 3 : 6, 12).rotateX(-Math.PI / 2).translate(half ? 3.85 : 0, 0, 0), uv = g.attributes.uv, q = g.attributes.position;
    for (let i = 0; i < q.count; i++) uv.setXY(i, q.getX(i) / 3.4, q.getZ(i) / 3.4);
    parts.push({ key: 'road', geo: g, cast: false, bent: true }); return parts;
  }
  const kinds = { plain: [deckParts(false, false, false)], lamp: [deckParts(false, true, false)], half: [deckParts(true, false, false)], sea: [deckParts(false, true, true)] };
  const spans = [];
  for (let i = 0; i < N; i++) {
    const h = HOLES[i], kind = h === 'B' ? null : h ? 'half' : i >= SEA ? 'sea' : i % 2 ? 'lamp' : 'plain', a = at(i * SPAN, 0, {}), b = at((i + 1) * SPAN, 0, {}), c = at((i + .5) * SPAN, 0, {});
    spans.push({ i, kind, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, cx: c.x, cz: c.z, yaw: c.yaw, slope: Math.atan((b.y - a.y) / SPAN), bend: (b.yaw - a.yaw) / SPAN, flip: h === 'L', tilt: 0, fall: 0, delay: 0, dir: 1, gone: !kind });
  }
  for (const k in kinds) { const list = spans.filter((s) => s.kind === k), B = kinds[k] = batch(kinds[k][0], Math.max(1, list.length), '高架・橋面'); list.forEach((s, j) => { s.set = B; s.at = j; B.bend(j, s.flip ? -s.bend : s.bend, s.flip ? 0 : (s.i + .5) * SPAN); }); }
  function place(s) {
    const y = s.y - s.drop, roll = s.roll || 0;
    _e.set(-s.slope + (s.pitch || 0), s.yaw, roll); _q.setFromEuler(_e); _p.set(s.cx, y, s.cz);
    if (s.tilt) {                                                              // 以靠近玩家那一端為軸翹起來
      const e = new THREE.Euler(-s.slope - s.tilt, s.yaw, 0, 'YXZ'), p = V(0, 0, -SPAN / 2).applyEuler(new THREE.Euler(-s.slope, s.yaw, 0, 'YXZ')).add(_p); _q.setFromEuler(e); _p.copy(p).add(V(0, 0, SPAN / 2).applyEuler(e));
    }
    _m.compose(_p, _q, _s); if (s.flip) _m.multiply(_n.makeRotationY(Math.PI)); s.set.set(s.at, _m);
  }
  // ---- 橋墩、吊橋
  const foot = [], caps = [], hang = [];
  for (let i = 0; i < N; i += 2) if (i < SEA) { const p = at(i * SPAN, 0, {}), base = groundAt(p.x, p.z) - 1, top = p.y - 2.35; caps.push([p, top]); for (let y = top - 1.6; y > base; y -= 4) foot.push([p, y]); }
  const pier = batch(kit((b) => { b.deco('concrete', -1.7, 1.7, -4, 0, -1.25, 1.25, { tint: [.9, .92, .95] }); b.deco('concrete', -1.74, 1.74, -.06, 0, -1.29, 1.29, { tint: [.6, .62, .64] }); }, false), foot.length, '高架・橋墩');
  const cap = batch(kit((b) => { b.deco('concrete', -6.6, 6.6, -1, 0, -1.4, 1.4, { tint: [.92, .94, .96] }); b.deco('concrete', -4.4, 4.4, -1.7, -1, -1.35, 1.35, { tint: [.84, .86, .88] }); for (const x of [-4.6, 4.6]) b.deco('metal', x - .7, x + .7, 0, .2, -.6, .6, { tint: dark }); }, false), caps.length, '高架・橋墩');
  const put = (S, i, p, y, sc = 1, w = 1) => { _m.compose(_p.set(p.x, y, p.z), _q.setFromEuler(_e.set(0, p.yaw, 0)), V(w, sc, w)); S.set(i, _m); };
  foot.forEach(([p, y], i) => put(pier, i, p, y)); caps.forEach(([p, y], i) => put(cap, i, p, y));
  const cableY = (s) => { const [a, b] = PYLONS; if (s < a) { const t = (s - 2790) / (a - 2790); return 2 + (TOP - 2) * t * t; } if (s > b) { const t = Math.max(0, 1 - (s - b) / 400); return 2 + (TOP - 2) * t * t; } const t = (s - a) / (b - a) * 2 - 1; return 3.2 + (TOP - 3.2) * t * t; };
  for (const side of [-1, 1]) {
    const pts = []; for (let s = 2790; s <= Math.min(4600, N * SPAN + 60); s += 18) { const p = at(s, side * 8.75, {}); pts.push(V(p.x, p.y + cableY(s), p.z)); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, .42, 7), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x59655f, roughness: .55, metalness: .4 })); m.name = '高架・主纜'; m.castShadow = true; m.frustumCulled = false; m.userData.noAO = true; root.add(m);
    for (let i = SEA; i < N; i++) for (const k of [.25, .75]) { const s = (i + k) * SPAN, h = cableY(s) - .4; if (h > 1.5) hang.push([i, at(s, side * 8.75, {}), h]); }
  }
  const rope = batch([{ key: 'metal', geo: new THREE.CylinderGeometry(.055, .055, 1, 5).translate(0, .5, 0), cast: false }], hang.length, '高架・吊索');
  hang.forEach(([, p, h], i) => put(rope, i, p, p.y + .4, h));
  const tower = kit((b) => {
    for (const x of [-11, 11]) { b.deco('landmarkPaint', x - 1.9, x + 1.9, -34, TOP + 2, -2.4, 2.4, { tint: bridgeGreen }); for (let y = -28; y < TOP; y += 8) b.deco('landmarkPaint', x - 2, x + 2, y, y + .3, -2.5, 2.5, { tint: [.4, .49, .46] }); b.deco('lamp', x - .3, x + .3, TOP + 2.1, TOP + 2.8, -.3, .3, { tint: [3.4, .18, .06] }); }
    for (const y of [-7, 24, 48, TOP - 3]) b.deco('landmarkPaint', -9.2, 9.2, y, y + 4, -1.7, 1.7, { tint: bridgeGreen });
    for (const [y0, y1] of [[28, 48], [52, TOP - 3]]) for (const s of [-1, 1]) { const L = Math.hypot(18.4, y1 - y0), g = new THREE.BoxGeometry(1.1, L, 1.3).rotateZ(s * Math.atan2(18.4, y1 - y0)); b.mesh('landmarkPaint', g, 0, (y0 + y1) / 2, 0, 0, { shade: 1, tint: bridgeGreen }); g.dispose(); }
    b.deco('concrete', -17, 17, -40, -26, -8, 8, { tint: [.8, .84, .88] });
  }, false);
  const pylon = batch(tower, PYLONS.length, '高架・主塔'); PYLONS.forEach((s, i) => { const p = at(s, 0, {}); put(pylon, i, p, p.y); });

  // ---- 門架看板與收費站：獨眼走到就撞垮
  const gates = [];
  const frame = kit((b) => {
    for (const x of [-8.6, 8.6]) { b.deco('painted', x - .2, x + .2, 0, 7.6, -.2, .2, { tint: pale }); b.deco('concrete', x - .5, x + .5, -.1, .9, -.5, .5); }
    for (const y of [6.1, 7.5]) for (const z of [-.45, .45]) b.deco('painted', -8.7, 8.7, y - .08, y + .08, z - .08, z + .08, { tint: pale });
    for (let x = -8; x <= 8; x += 1.6) { b.deco('painted', x - .04, x + .04, 6.1, 7.5, -.48, -.4, { tint: pale }); b.deco('painted', x - .04, x + .04, 6.08, 6.14, -.45, .45, { tint: pale }); }
    b.deco('metal', -8.4, 8.4, 6.2, 6.26, .45, 1.05, { tint: steel });
  }, false);
  const gate = (s, make) => { const p = at(s, 0, {}), g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.set(0, p.yaw, 0, 'YXZ'); g.name = '高架・門架'; root.add(g); make(g); gates.push({ s, g, yaw: p.yaw, y: p.y, t: 0, hit: false }); return g; };
  const frames = (g) => { for (const p of frame) { const m = new THREE.Mesh(p.geo, mats[p.key]); m.castShadow = m.receiveShadow = true; m.userData.fieldGeometry = true; g.add(m); } };
  [[300, 0, 5], [620, 1, 2], [900, 3, 4], [1200, 0, 4], [1460, 5, 2], [2130, 1, 0], [2470, 2, 5], [2690, 4, 4]].forEach(([s, l, r]) => gate(s, (g) => { frames(g); highwayBoards(g, [[l, 4, 7, -.62, Math.PI, 6.8], [r, -4, 7, -.62, Math.PI, 6.8]]); }));
  gate(TOLL, (g) => {
    const parts = kit((b) => {
      b.deco('landmarkPaint', -10.6, 10.6, 5.7, 6.9, -7, 7, { tint: [.82, .85, .86] }); b.deco('landmarkPaint', -10.8, 10.8, 6.9, 7.1, -7.2, 7.2, { tint: [.2, .42, .36] }); b.deco('void', -10.4, 10.4, 5.64, 5.71, -6.8, 6.8);
      for (let x = -9; x <= 9; x += 3) for (const z of [-4, 0, 4]) b.deco('lamp', x - .7, x + .7, 5.58, 5.66, z - .09, z + .09, { tint: [1.5, 1.6, 1.55] });
      for (const x of [-9.4, 9.4]) for (const z of [-5, 5]) b.deco('landmarkPaint', x - .35, x + .35, 0, 5.7, z - .35, z + .35, { tint: pale });
    }, false);
    for (const p of parts) { const m = new THREE.Mesh(p.geo, mats[p.key]); m.castShadow = p.cast; m.receiveShadow = true; g.add(m); }
    highwayBoards(g, [[2, 0, 6.3, -7.06, Math.PI, 4.4]]); g.add(tollSigns());
  });
  const booth = kit((b) => {
    b.deco('concrete', -.55, .55, 0, .32, -4.2, 4.2); b.deco('hazard', -.56, .56, .05, .9, -4.3, -3.9); b.deco('landmarkPaint', -.48, .48, .32, 1.2, -1.5, 1.5, { tint: [.78, .8, .79] }); b.deco('glass', -.46, .46, 1.2, 2.3, -1.45, 1.45); b.deco('landmarkPaint', -.6, .6, 2.3, 2.5, -1.7, 1.7, { tint: [.2, .42, .36] });
    b.deco('landmarkPaint', -.2, .2, 2.5, 5.7, -.2, .2, { tint: pale }); for (const x of [-.45, .45]) b.deco('painted', x - .06, x + .06, .32, 1.15, -3.6, -3.4, { tint: [.95, .62, .08] });
  }, false);

  // ---- 路上的東西：拋錨車（三種車型）、護欄、油罐車、收費亭
  const list = obstacles(), byKind = (k) => list.filter((o) => o.kind === k), cm = carMaterials(), paints = [[.82, .84, .8], [.3, .35, .4], [.05, .1, .16], [.42, .05, .04], [.07, .08, .085], [.55, .56, .5]];
  const carSet = [0, 1, 3].map((v) => { const g = carParts(v, false); return [['carPaint', g.body], ['carDark', g.dark], ['carMetal', g.metal], [g.hull ? 'carWindow' : 'carGlass', g.glass], ['carLights', g.lights]].filter((p) => p[1]); });
  const cars = byKind('c'); cars.forEach((o, i) => { o.v = (i * 7 + 2) % 3; });
  const vehicles = (parts, n, name) => { const S = { meshes: parts.map(([k, geo]) => { const im = new THREE.InstancedMesh(geo, cm[k], n); im.name = name; im.castShadow = k === 'carPaint' || k === 'carDark'; im.receiveShadow = true; im.frustumCulled = false; im.userData.paint = k === 'carPaint'; im.userData.fieldGeometry = true; root.add(im); return im; }), set(i, m) { for (const im of this.meshes) { im.setMatrixAt(i, m); im.instanceMatrix.needsUpdate = true; } }, tint(i, c) { for (const im of this.meshes) if (im.userData.paint) im.setColorAt(i, c); } }; return S; };
  carSet.forEach((parts, v) => { const mine = cars.filter((o) => o.v === v), S = vehicles(parts, Math.max(1, mine.length), '高架・拋錨車'); mine.forEach((o, j) => { o.set = S; o.at = j; S.tint(j, new THREE.Color(...paints[(j * 5 + v) % paints.length])); }); });
  const block = batch(kit((b) => {
    for (const x of [-1.02, 0, 1.02]) { b.deco('concrete', x - .5, x + .5, 0, .28, -.34, .34); b.deco('concrete', x - .5, x + .5, .28, .95, -.15, .15); b.deco('hazard', x - .5, x + .5, .55, .8, -.17, .17); }
    b.deco('painted', -1.5, 1.5, 1.02, 1.1, -.03, .03, { tint: [.9, .2, .06] }); for (const x of [-1.2, 1.2]) b.deco('lamp', x - .09, x + .09, 1.1, 1.3, -.09, .09, { tint: [3.2, .9, .1] });
  }, false), byKind('#').length, '高架・護欄'); byKind('#').forEach((o, i) => { o.set = block; o.at = i; });
  const tanker = batch(kit((b) => {
    const t = new THREE.CylinderGeometry(1.12, 1.12, 6.3, 24).rotateX(Math.PI / 2); b.mesh('landmarkPaint', t, 0, 1.95, -1.4, 0, { shade: 1, tint: [.86, .87, .86] }); t.dispose();
    for (const z of [-4.2, -2.4, -.5, 1.3]) { const r = new THREE.CylinderGeometry(1.15, 1.15, .1, 24).rotateX(Math.PI / 2); b.mesh('painted', r, 0, 1.95, z, 0, { shade: 1, tint: [.8, .2, .07] }); r.dispose(); }
    b.deco('painted', -1.13, 1.13, 1.75, 2.1, -4, 1.4, { tint: [.85, .24, .06] }); b.deco('hazard', -1.1, 1.1, .5, .85, -4.75, -4.6); b.deco('lamp', -1, -.7, .95, 1.1, -4.62, -4.55, { tint: [2.4, .1, .05] }); b.deco('lamp', .7, 1, .95, 1.1, -4.62, -4.55, { tint: [2.4, .1, .05] });
    b.deco('painted', -1.05, 1.05, .6, .9, -4.6, 2, { tint: dark });
    // 駕駛室：斜的擋風玻璃、圓角車頂、保險桿、後照鏡
    const cab = new THREE.Shape(); cab.moveTo(2.15, .62); cab.lineTo(4.42, .62); cab.lineTo(4.46, 1.5); cab.quadraticCurveTo(4.44, 1.62, 4.38, 1.72); cab.lineTo(4.08, 2.62); cab.quadraticCurveTo(4.0, 2.82, 3.8, 2.84); cab.lineTo(2.35, 2.9); cab.quadraticCurveTo(2.15, 2.88, 2.15, 2.7); cab.closePath();
    const cg = new THREE.ExtrudeGeometry(cab, { depth: 2.16, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 2, curveSegments: 5 }).rotateY(-Math.PI / 2).translate(1.08, 0, 0); b.mesh('landmarkPaint', cg, 0, 0, 0, 0, { shade: 1, tint: [.62, .66, .66] }); cg.dispose();
    const ws = new THREE.PlaneGeometry(1.98, .92).rotateX(-.32).translate(0, 2.17, 4.33); b.mesh('glass', ws, 0, 0, 0, 0, { shade: 1 }); ws.dispose();
    for (const s of [-1, 1]) { b.deco('glass', Math.min(s * 1.15, s * 1.17), Math.max(s * 1.15, s * 1.17), 1.72, 2.5, 2.75, 3.85); b.deco('void', Math.min(s * 1.15, s * 1.165), Math.max(s * 1.15, s * 1.165), .74, 1.66, 2.62, 2.65); b.deco('metal', Math.min(s * 1.2, s * 1.48), Math.max(s * 1.2, s * 1.48), 1.85, 2.4, 4.2, 4.28, { tint: dark }); b.deco('lamp', s * .82 - .2, s * .82 + .2, .98, 1.16, 4.52, 4.56, { tint: [1.3, 1.25, 1.1] }); b.deco('painted', s * .7 - .03, s * .7 + .03, 1.5, 2.9, 1.95, 2.05, { tint: pale }); }
    b.deco('void', -1.0, 1.0, 1.22, 1.6, 4.5, 4.55); b.deco('metal', -1.14, 1.14, .42, .82, 4.46, 4.66, { tint: [.55, .57, .57] }); b.deco('painted', -1.15, 1.15, .62, .74, 2.2, 4.52, { tint: [.85, .24, .06] });
    b.deco('metal', -1.2, -1.08, .35, .75, -2, 1, { tint: pale }); b.deco('metal', 1.08, 1.2, .35, .75, -2, 1, { tint: pale }); b.deco('metal', -.35, .35, 3.05, 3.2, -1.7, -1.1, { tint: pale }); b.deco('painted', -.22, .22, 3.02, 3.07, -4.3, 1.5, { tint: [.4, .42, .42] });
    for (const z of [-3.9, -2.8, 3.3]) for (const x of [-.98, .98]) { const w = new THREE.CylinderGeometry(.5, .5, .34, 18).rotateZ(Math.PI / 2); b.mesh('void', w, x, .5, z, 0, { shade: 1 }); w.dispose(); const h = new THREE.CylinderGeometry(.24, .24, .36, 10).rotateZ(Math.PI / 2); b.mesh('metal', h, x, .5, z, 0, { shade: 1 }); h.dispose(); }
  }, false), byKind('t').length, '高架・油罐車'); byKind('t').forEach((o, i) => { o.set = tanker; o.at = i; });
  const booths = batch(booth, 2, '高架・收費亭'); byKind('island').forEach((o, i) => { o.set = booths; o.at = i; });
  // 車底的影子：一張軟邊的黑片
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const x2 = sc.getContext('2d'), gr = x2.createRadialGradient?.(32, 32, 6, 32, 32, 32); if (gr) { gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.55, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64); }
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, color: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), list.length + 6); shade.frustumCulled = false; shade.name = '高架・車影'; shade.renderOrder = 1; root.add(shade);
  const shadow = (i, p, yaw, w, l, y = 0) => { _m.compose(_p.set(p.x, p.y + .03, p.z), _q.setFromEuler(_e.set(-Math.atan(p.slope || 0), yaw, 0)), V(w, 1, l).multiplyScalar(y > 6 ? 0 : 1)); shade.setMatrixAt(i, _m); shade.instanceMatrix.needsUpdate = true; };
  function reset() {
    for (const s of spans) { s.fall = s.delay = s.pitch = s.roll = s.drop = 0; s.falling = false; s.gone = !s.kind; s.tilt = s.i * SPAN === 3504 ? RAMPS[s.i] : 0; if (s.kind) place(s); }
    hang.forEach(([, p, h], i) => put(rope, i, p, p.y + .4, h));
    for (const g of gates) { g.t = 0; g.hit = false; g.g.visible = true; g.g.position.y = g.y; g.g.rotation.set(0, g.yaw, 0); }
    list.forEach((o, i) => { const p = at(o.s, o.u, _o); o.live = true; o.fly = null; o.hp = o.kind === 't' ? 36 : 60; o.yaw = p.yaw + (o.kind === 'c' ? Math.sin(o.s * 3.7) * .16 : 0); _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(-Math.atan(p.slope), o.yaw, 0)), _s); o.set.set(o.at, _m); shadow(i, p, o.yaw, o.hw * 2 + 1.2, o.hl * 2 + 1.2); });
    for (let i = list.length; i < list.length + 6; i++) shadow(i, { x: 0, y: -99, z: 0 }, 0, 0, 0);
  }
  // 斷一段：delay 秒後開始掉；吊索跟著斷
  function drop(i, delay = 0) { const s = spans[i]; if (!s || s.falling || s.gone) return false; s.falling = true; s.delay = delay; s.dir = i % 2 ? 1 : -1; s.g = rr(8, 11); return true; }
  function snapRopes(i) { hang.forEach(([k], j) => { if (k === i) rope.set(j, none); }); }
  function tick(dt, onBreak) {
    for (const s of spans) {
      if (!s.falling || s.gone) continue; if ((s.delay -= dt) > 0) continue;
      if (!s.fall) { onBreak(s); if (s.i >= SEA) snapRopes(s.i); }
      s.fall += dt; const t = s.fall; s.drop = .5 * s.g * t * t; s.pitch = -Math.min(1.25, .16 * t + .3 * t * t); s.roll = s.dir * .13 * t * t; if (s.y - s.drop < -40) { s.gone = true; s.set.set(s.at, none); } else place(s);
    }
    for (const g of gates) if (g.hit && g.t < 3) { g.t += dt; g.g.rotation.x = Math.min(1.5, 1.7 * g.t * g.t); g.g.position.y = g.y - Math.max(0, g.t - .9) ** 2 * 9; if (g.t >= 3) g.g.visible = false; }
    // 被撞開的車：飛、翻、落地彈一下、掉出橋外
    list.forEach((o, i) => { const f = o.fly; if (!f || f.done) return; f.t += dt; f.vy -= 14 * dt; f.s += f.vs * dt; f.u += f.vu * dt; f.y += f.vy * dt; f.rx += f.wx * dt; f.ry += f.wy * dt; f.rz += f.wz * dt; const on = Math.abs(f.u) < HALF && !spans[Math.floor(f.s / SPAN)]?.falling;
      if (on && f.y < 0 && f.vy < 0) { f.y = 0; f.vy *= -.28; f.vs *= .6; f.vu *= .7; f.wx *= .5; f.wy *= .6; f.wz *= .5; } const p = at(f.s, f.u, _o); if (f.t > 6 || f.y < -30) { f.done = true; o.set.set(o.at, none); shadow(i, p, 0, 0, 0); return; }
      _m.compose(_p.set(p.x, p.y + f.y + o.h * .5 * Math.min(1, Math.abs(Math.sin(f.rz)) + Math.abs(Math.sin(f.rx))), p.z), _q.setFromEuler(_e.set(f.rx, o.yaw + f.ry, f.rz)), _s); o.set.set(o.at, _m); shadow(i, p, o.yaw + f.ry, o.hw * 2 + 1, o.hl * 2 + 1, on ? f.y * 3 : 99); });
  }
  function toss(o, vs, vu, k = 1) { o.live = false; o.fly = { t: 0, s: o.s, u: o.u, y: .05, vs, vu, vy: rr(2.5, 4.5) * k, rx: 0, ry: 0, rz: 0, wx: rr(-1, 1) * k, wy: rr(-3, 3) * k, wz: -vu * .28 * k }; }
  function remove(o) { o.live = false; o.fly = null; o.set.set(o.at, none); shadow(list.indexOf(o), { x: 0, y: -99, z: 0 }, 0, 0, 0); }
  // 斜坡：k 0–1
  function tilt(i, k) { const s = spans[i]; s.tilt = RAMPS[i] * k; place(s); }
  reset(); for (const S of sets) for (const im of S.meshes) im.computeBoundingSphere?.();
  return { root, spans, gates, list, reset, drop, tick, toss, remove, tilt, shadow, extra: list.length, SEA };
}
// 收費站上面的 ETC 燈牌
function tollSigns() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'), g = new THREE.Group();
  ['ETC', 'ETC', '一般', 'ETC'].forEach((t, i) => { const etc = t === 'ETC', a = i * 256; x.fillStyle = etc ? '#4b2a86' : '#0f7a46'; x.fillRect(a + 4, 4, 248, 120); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(a + 12, 12, 232, 104); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 76px "Zen Kaku Gothic New","Noto Sans JP",sans-serif'; x.fillText(t, a + 128, 68, 210); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .45, roughness: .5 });
  [-5.2, -1.75, 1.75, 5.2].forEach((u, i) => { const p = new THREE.PlaneGeometry(2.6, 1.3), uv = p.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 4); const q = new THREE.Mesh(p, m); q.position.set(-u, 4.9, -7.1); q.rotation.y = Math.PI; g.add(q); });
  return g;
}
