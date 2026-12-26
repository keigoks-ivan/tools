// 行道樹：櫸（扇形開展、黃褐帶鏽紅）、銀杏（直立尖塔、鵝黃）、樟（圓厚、常綠）、楓（低寬、暗紅）。
// 枝葉圖集 assets/street-trees-v1.webp 由 dev/realism/tree_atlas.py 算出。一棵一個合併網格，樹幹與葉片同材質、一次繪製。
import * as THREE from 'three';

export const TREE_TRIANGLES = 700;
export const SPECIES = ['keyaki', 'ginkgo', 'camphor', 'maple'];
const TILE = { keyaki: [0, .5], ginkgo: [.5, .5], camphor: [0, 0], maple: [.5, 0] };
// 冠底高、冠高、冠半徑、主枝數、葉團數、每團葉片、葉片半寬
const FORM = {
  keyaki: { base: 3.6, high: 6.1, rad: 3.05, limbs: 7, clumps: 15, each: 15, card: .86, fork: .34, trunk: .33, bark: [.150, .125, .105] },
  ginkgo: { base: 3.3, high: 7.1, rad: 1.95, limbs: 8, clumps: 15, each: 15, card: .78, fork: .30, trunk: .30, bark: [.135, .115, .095] },
  camphor: { base: 3.5, high: 5.6, rad: 3.15, limbs: 7, clumps: 16, each: 14, card: .92, fork: .36, trunk: .40, bark: [.100, .080, .062] },
  maple: { base: 3.3, high: 4.6, rad: 2.75, limbs: 6, clumps: 14, each: 15, card: .80, fork: .38, trunk: .24, bark: [.115, .096, .082] },
};
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// 冠緣：t＝冠內高度 0～1，回傳該高度的半徑比例
const profile = {
  keyaki: (t) => Math.sin(Math.PI * Math.min(1, .12 + t * .80)) * (.62 + .46 * t),
  ginkgo: (t) => Math.pow(Math.max(0, 1 - t), .62) * (.62 + .9 * Math.min(1, t * 3.4)) * .92,
  camphor: (t) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - .86) / 1.16, 2.4))),
  maple: (t) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - .8) / 1.22, 2))),
};

// light＝true：成片山林用，葉片少而大，約 370 三角形；light＝2：遠處的樹，約 160 三角形
export function streetTreeGeometry(variant = 0, light = false) {
  const kind = SPECIES[variant % SPECIES.length], F = light === 2 ? { ...FORM[kind], limbs: 1, clumps: 9, each: 4, card: FORM[kind].card * 2.1 } : light ? { ...FORM[kind], limbs: 5, each: 6, card: FORM[kind].card * 1.45 } : FORM[kind], R = rng(911 + variant * 137), [tu, tv] = TILE[kind];
  const pos = [], nor = [], uv = [], col = [], leaf = [], index = [];
  const v = (p, n, u, w, c, l) => { pos.push(p.x, Math.max(0, p.y), p.z); nor.push(n.x, n.y, n.z); uv.push(u, w); col.push(c[0], c[1], c[2]); leaf.push(l); return pos.length / 3 - 1; };
  // 樹幹與枝：連續管面，頂點法線平滑
  const tube = (pts, radii, sides) => {
    const rings = pts.map((p, i) => {
      const d = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), a = new THREE.Vector3(0, 0, 1).cross(d);
      if (a.lengthSq() < .01) a.set(1, 0, 0); a.normalize(); const b = d.clone().cross(a), ring = [];
      for (let k = 0; k <= sides; k++) { const t = k / sides * Math.PI * 2, n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t));
        const g = .84 + .16 * Math.cos(t * 3 + i), flare = i === 0 && radii[0] > .15 ? 1.16 + .22 * Math.cos(t * 4 + variant) : 1; ring.push(v(p.clone().addScaledVector(n, radii[i] * flare), n, k / sides, i, F.bark.map((q) => q * g), 0)); }
      return ring;
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) { const a = rings[i - 1][k], b = rings[i - 1][k + 1], c = rings[i][k + 1], d = rings[i][k]; index.push(a, b, c, a, c, d); }
  };
  const top = F.base + F.high, lean = (R() - .5) * .5, axis = (y) => new THREE.Vector3(lean * Math.pow(y / top, 1.5) + .1 * Math.sin(y * .8 + variant), y, .09 * Math.sin(y * .62 + 2 + variant));
  const leader = kind === 'ginkgo' ? .93 : .66, stem = [0, .55, F.base * .62, F.base * 1.12, top * leader * .8, top * leader].map(axis);
  tube(stem, [F.trunk, F.trunk * .78, F.trunk * .66, F.trunk * .52, F.trunk * .24, .03], 7);

  // 葉團中心沿黃金角散開；主枝長到葉團裡，枝梢被葉蓋住
  const clumps = [];
  for (let i = 0; i < F.clumps; i++) {
    const t = (i + .5) / F.clumps, a = i * 2.39996 + variant + (R() - .5) * .5, y = F.base + F.high * (.10 + .80 * t), inner = i % 4 === 3 ? .30 : .72 + R() * .34 + .16 * Math.sin(a * 2 + variant * 1.7);   // 有的枝條伸得遠、有的凹進去，冠緣不成圓球
    const rr = F.rad * profile[kind]((y - F.base) / F.high) * inner, c = axis(y).add(new THREE.Vector3(Math.cos(a) * rr, 0, Math.sin(a) * rr * .96));
    clumps.push({ c, r: F.rad * (kind === 'ginkgo' ? .42 : .34) * (.74 + R() * .52), t });
  }
  const order = clumps.map((q, i) => i).sort((a, b) => clumps[a].t - clumps[b].t);
  for (let i = 0; i < F.limbs; i++) {
    const q = clumps[order[Math.floor(i * (order.length - 1) / F.limbs)]], y0 = Math.min(q.c.y - .7, F.base * .72 + (q.c.y - F.base) * F.fork + (i % 2) * .35), from = axis(Math.max(2.1, y0));
    const mid = from.clone().lerp(q.c, .52); mid.y -= kind === 'camphor' ? .12 : .3; mid.x += (R() - .5) * .3; mid.z += (R() - .5) * .3;
    tube([from, mid, q.c.clone()], [F.trunk * .36, F.trunk * .22, .022], 4);
  }

  const center = axis(F.base + F.high * .45), up = new THREE.Vector3(0, 1, 0), low = 3.05;
  for (const { c, r, t } of clumps) for (let k = 0; k < F.each; k++) {
    // 團內均勻球殼分布；枝葉朝外、朝上長，葉面大致向天
    const h = 1 - 2 * (k + .5) / F.each, ph = k * 2.39996 + t * 9, flat = Math.sqrt(1 - h * h), dir = new THREE.Vector3(Math.cos(ph) * flat, h * .82, Math.sin(ph) * flat), depth = .45 + .55 * Math.sqrt(R());
    const p = c.clone().addScaledVector(dir, r * depth), out = p.clone().sub(center); out.y *= .8; out.normalize();
    const grow = dir.clone().multiplyScalar(.75).add(out).addScaledVector(up, .38 + R() * .35).normalize(), side = grow.clone().cross(new THREE.Vector3(R() - .5, R() * .6 - .1, R() - .5).normalize()).normalize();
    const s = F.card * (.84 + R() * .34), base = p.clone().addScaledVector(grow, -s * .82), tip = p.clone().addScaledVector(grow, s * .95); const dip = Math.min(base.y, tip.y) - Math.abs(side.y) * s; if (dip < low) { base.y += low - dip; tip.y += low - dip; }
    // 法線取葉團與樹冠的球面，光影按整團走，不會一片一片閃
    const soft = (q) => q.clone().sub(c).multiplyScalar(.9 / r).addScaledVector(q.clone().sub(center).normalize(), .8).addScaledVector(up, .28).normalize();
    const light = (q) => { const hy = THREE.MathUtils.clamp((q.y - F.base) / F.high, 0, 1), o = THREE.MathUtils.clamp(q.distanceTo(c) / r, 0, 1), under = THREE.MathUtils.clamp((q.y - c.y) / r * .5 + .5, 0, 1); return (.42 + .30 * hy + .22 * o) * (.70 + .36 * under); };
    const warm = .93 + R() * .14, flip = R() < .5, quad = [[-1, base], [1, base], [1, tip], [-1, tip]].map(([e, q], n) => { const w = q.clone().addScaledVector(side, e * s), g = light(w); return v(w, soft(w), tu + ((e < 0) !== flip ? .004 : .496), tv + (n < 2 ? .004 : .496), [g * warm, g, g * (2 - warm)], 1); });
    index.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3], ['leaf', leaf, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  g.setIndex(index); g.computeBoundingSphere(); if (light !== 2) g.userData.far = () => streetTreeGeometry(variant, 2); return g;
}

// 風：全場共用一個時間值，沒有逐棵更新
export const treeWind = { value: 0 };
function treeMaterial(map, depth) {
  const m = depth ? new THREE.MeshDepthMaterial({ map, alphaTest: .36, side: THREE.DoubleSide, depthPacking: THREE.RGBADepthPacking })
    : new THREE.MeshStandardMaterial({ map, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true, roughness: .82 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.treeWind = treeWind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float leaf; uniform float treeWind; varying float vLeaf; varying vec3 vTree; attribute vec2 treeWall;\n' +
        'float treeTrim(float d, float wall) { float side = sign(wall), far = max(.12, abs(wall) - .14), near = far * .45, q = d * side; return wall == 0. || q < near ? d : side * (near + (far - near) * (1. - exp((near - q) / (far - near)))); }')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLeaf = leaf; vTree = position;
        #ifdef USE_INSTANCING
          float gust = treeWind * 1.15 + instanceMatrix[3].x * .06 + instanceMatrix[3].z * .045;
        #else
          float gust = treeWind * 1.15;
        #endif
        float bend = position.y * position.y * .0011;
        transformed.x += bend * (sin(gust) + .4 * sin(gust * 2.3)); transformed.z += bend * .6 * cos(gust * .83);
        transformed += leaf * .035 * vec3(sin(treeWind * 3.1 + position.y * 2.7 + position.x), .6 * sin(treeWind * 3.7 + position.x * 3.1), cos(treeWind * 2.9 + position.z * 2.9));
        #ifdef USE_INSTANCING
          // 沿牆修剪：treeWall.xy＝x、z 方向最近牆面的距離（帶方向，0＝沒有牆），越靠近牆越收攏，枝葉不會穿進屋裡
          if (treeWall.x != 0. || treeWall.y != 0.) {
            mat3 stand = mat3(instanceMatrix); vec3 reach = stand * transformed;
            reach.x = treeTrim(reach.x, treeWall.x); reach.z = treeTrim(reach.z, treeWall.y); transformed = inverse(stand) * reach;
          }
        #endif`);
    // 縮小時補回被平均掉的不透明度，遠樹不會變稀疏
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLeaf; varying vec3 vTree;')
      .replace('#include <map_fragment>', `if (vLeaf > .5) {
#include <map_fragment>
        vec2 texel = vMapUv * 1024.; float lod = .5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel))));
        diffuseColor.a *= 1. + max(0., lod) * .32;
      }`);
    if (!depth) sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vLeaf > .5) normal *= faceDirection;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (vLeaf < .5) {
          float a = atan(vTree.z, vTree.x), furrow = sin(a * 17. + sin(vTree.y * 2.3) * 1.6 + sin(vTree.y * 7.) * .5), plate = sin(vTree.y * 9. + a * 3.);
          float keep = 1. - smoothstep(.5, 2.5, fwidth(a * 17.) + fwidth(vTree.y * 9.));
          diffuseColor.rgb *= mix(.62, 1.05, smoothstep(0., 1.3, vTree.y)) * (1. + keep * (.26 * furrow + .10 * plate)); roughnessFactor = .95;
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular *= 1. - .85 * vLeaf; reflectedLight.indirectSpecular *= 1. - .6 * vLeaf;   // 逆光時葉緣不反白
        #if NUM_DIR_LIGHTS > 0
          float through = max(0., dot(-normalize(vViewPosition), directionalLights[0].direction));
          reflectedLight.indirectDiffuse += vLeaf * diffuseColor.rgb * directionalLights[0].color * (.03 + .20 * through * through * through) * vec3(1., .92, .62);
        #endif`);
  };
  m.customProgramCacheKey = () => 'street-trees-v2' + (depth ? 'd' : ''); return m;
}
let shared = null;
export function streetTreeMaterials() {
  if (shared) return shared;
  if (typeof document === 'undefined' || !document.createElementNS) return (shared = { material: treeMaterial(null), depth: treeMaterial(null, true) });
  const map = new THREE.TextureLoader().load(new URL('./assets/street-trees-v1.webp', import.meta.url).href, () => { shared.material.visible = true; }, undefined, () => {
    // 圖載不到時退回素面樹冠
    for (const m of [shared.material, shared.depth]) { m.map = null; m.alphaTest = 0; m.needsUpdate = true; } shared.material.color.setHex(0x6a6436); shared.material.visible = true;
  });
  map.name = 'street-trees'; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  shared = { map, material: treeMaterial(map), depth: treeMaterial(map, true) }; shared.material.visible = false; return shared;
}
