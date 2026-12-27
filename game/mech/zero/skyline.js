// 外圍街廓：四周的長牆拆成一棟棟樓，立面用 dev/facades-src 烘的圖集（陽台公寓、外廊、辦公樓、側牆）。
// 只管外觀；碰撞盒、亂數都由 map.js 照原本的處理。
import * as THREE from 'three';
import { grimeShader } from './kit.js';
import { shopUV } from '../urban.js';
import { uploadNow } from '../image-release.mjs';

const TEX = {};
export async function loadFacades(aniso = 8) {
  const L = new THREE.TextureLoader();
  try {
    await Promise.all(['c', 'n', 'r'].map(async (k) => {
      const t = await L.loadAsync(new URL(`./assets/facades_${k}.webp`, import.meta.url).href);
      if (k === 'c') t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = aniso; uploadNow([t]); TEX[k] = t;
    }));
  } catch (e) { for (const k in TEX) delete TEX[k]; console.warn('[skyline] 立面貼圖載入失敗，改用原本的外牆', e); }
}
// 圖集裡的四種立面：第幾格、一張代表幾公尺、幾乘幾個窗格、可以整格錯開的寬度
export const KINDS = { mansion: { i: 0, m: 20.4, n: 6, bay: 3.4 }, corridor: { i: 1, m: 20.4, n: 6, bay: 3.4 }, office: { i: 2, m: 28.8, n: 12, rows: 8, bay: 2.4 }, gable: { i: 3, m: 20.4, n: 6, bay: 3.4 } };

export function facadeMaterial() {
  if (!TEX.c || !TEX.n || !TEX.r) return null;
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true, envMapIntensity: 1 });
  m.defines = { ...m.defines, USE_UV: '' }; m.userData.tile = 1; m.userData.grime = .5;
  m.onBeforeCompile = (sh) => {
    grimeShader(sh, m);
    Object.assign(sh.uniforms, { facC: { value: TEX.c }, facN: { value: TEX.n }, facR: { value: TEX.r } });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D facC, facN, facR;
      vec4 facArm; vec3 facNor; vec2 facCell; float facGlass, facSeed;
      float facH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float facV(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(facH(i), facH(i + vec2(1, 0)), f.x), mix(facH(i + vec2(0, 1)), facH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        // uv.y 的整數 64 倍＝第幾種立面；四種共用一張圖集，一個 draw call
        float k = floor(vUv.y / 64.0); vec2 q = vec2(vUv.x, vUv.y - k * 64.0), gx = dFdx(q) * .5, gy = dFdy(q) * .5;
        vec2 at = (vec2(mod(k, 2.0), 1.0 - floor(k * .5)) + clamp(fract(q), .0015, .9985)) * .5;
        vec3 c = textureGrad(facC, at, gx, gy).rgb; facArm = textureGrad(facR, at, gx, gy); facNor = textureGrad(facN, at, gx, gy).xyz * 2.0 - 1.0;
        float nx = abs(k - 2.0) < .5 ? 12.0 : 6.0, ny = abs(k - 2.0) < .5 ? 8.0 : 6.0;
        facCell = floor(q * vec2(nx, ny)) + k * 37.0; facSeed = facH(facCell * 1.37); facGlass = 1.0 - smoothstep(.14, .24, facArm.g);
        // 窗戶不吃外牆的染色；每一戶亮度不同
        diffuseColor.rgb = mix(diffuseColor.rgb * c, c * (.55 + .75 * facH(facCell + 4.3)), facGlass);
        // 戰損：幾處燒黑，從窗口往上燻
        float al = abs(vGN.x) > abs(vGN.z) ? vGW.z : vGW.x, soot = smoothstep(.66, .84, facV(vec2(al, vGW.y * .7) / 9.0 + k * 3.1) * .75 + facV(vec2(al, vGW.y) / 2.3) * .25);
        diffuseColor.rgb *= mix(1.0, .13, soot); facSeed = mix(facSeed, .5, step(.4, soot)); facGlass *= 1.0 - soot * .7;
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(clamp(facArm.g, .3, 1.0), .07 + .10 * facH(facCell + 1.9), facGlass);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), tx = normalize(cross(up, normal));
        vec2 tilt = (vec2(facH(facCell + 7.7), facH(facCell + 2.1)) - .5) * .05 * facGlass;   // 每扇玻璃角度略有不同，反光才會碎
        normal = normalize(tx * (facNor.x + tilt.x) + up * (facNor.y + tilt.y) + normal * max(facNor.z, .25)); }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float fa = mix(1.0, facArm.r, .85); reflectedLight.indirectDiffuse *= fa; reflectedLight.indirectSpecular *= mix(fa, 1.0, facGlass); reflectedLight.directDiffuse *= mix(1.0, facArm.r, .45); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float on = step(facSeed, .05); vec3 wc = mix(vec3(1.0, .60, .28), vec3(.86, .90, .82), step(.68, facH(facCell + 3.1)));
        totalEmissiveRadiance += wc * on * facGlass * (.22 + .34 * facH(facCell + 9.7)) * (.35 + 1.3 * dot(textureGrad(facC, vec2(0.0), vec2(1.0), vec2(1.0)).rgb, vec3(.333)) + diffuseColor.g * 2.0); }`);
  };
  m.customProgramCacheKey = () => 'zero-facade-atlas-v1';
  return m;
}

// 一面牆：a→b 沿牆（從外面看由左到右），y0～y1；u 以整格錯開，兩棟才不會長一樣
export function facadeWall(b, kind, a, c, y0, y1, n, tint, shift = 0, rise = 0) {
  const K = KINDS[kind], len = Math.hypot(c[0] - a[0], c[1] - a[1]), rows = K.rows || K.n, u0 = shift / K.n, v0 = rise / rows, u1 = u0 + len / K.m, V = (y) => K.i * 64 + 8 + v0 + y / K.m;
  b.B.facade.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], n, [1, 1, 1, 1], [[u0, V(y0)], [u1, V(y0)], [u1, V(y1)], [u0, V(y1)]], tint);
}

// 屋頂看板的字：用街上招牌的同一張圖
function roofSign(b, P, flip, p, q, y0, y1, d, n, i) {
  if (!b.B.sign) return; const L = P(flip ? q : p, d), R = P(flip ? p : q, d);
  b.B.sign.quad([L[0], y0, L[1]], [R[0], y0, R[1]], [R[0], y1, R[1]], [L[0], y1, L[1]], n, [1, 1, 1, 1], shopUV(i, true), [.62, .60, .56]);
}
const TINTS = [[1, .98, .93], [.86, .84, .80], [.98, .90, .78], [.74, .78, .78], [.92, .80, .70], [.82, .86, .78], [1.02, 1.02, 1.0]];
const SIGN = [[.62, .10, .08], [.08, .22, .42], [.10, .34, .20], [.70, .48, .10], [.72, .72, .68]];
// side＝朝向街區的那一面（'n' 朝 +z…）；a0～a1 沿牆；face＝牆面座標；depth＝往外的厚度；base＝最低高度（洞口上方的樓）
export function cityWall(b, side, a0, a1, face, hMin, o = {}) {
  let sd = (o.seed || 1) * 7919 + Math.round(a0 * 13 + face * 7); const r = () => ((sd = (sd * 48271) % 2147483647) / 2147483647); r(); r();
  const along = side === 'n' || side === 's', out = side === 'n' || side === 'e' ? 1 : -1, base = o.base || 0, depth = 13;
  const N = along ? [0, 0, out] : [out, 0, 0];
  const P = (a, d) => along ? [a, face + out * d] : [face + out * d, a];
  // 從街區裡面看：左邊→右邊在世界座標的方向
  const flip = side === 'n' || side === 'w' ? false : true;
  const box = (mat, p, q, y0, y1, d0, d1, opt = {}) => { if (o.flush && p >= o.flush[0] && q <= o.flush[1] && y1 <= o.flush[2]) return; if (o.flush && d1 > 0 && y0 < o.flush[2] && p < o.flush[1] && q > o.flush[0]) { if (d0 >= 0 || mat === 'canvas') return; d1 = 0; }   // flush：[a0,a1,高] 這段緊貼著可進入的房間，凸出物不能穿牆
    const A = P(p, d0), B = P(q, d1); b.deco(mat, Math.min(A[0], B[0]), Math.max(A[0], B[0]), y0, y1, Math.min(A[1], B[1]), Math.max(A[1], B[1]), opt); };
  const wall = (kind, p, q, y0, y1, d, tint, s, v) => { const L = P(flip ? q : p, d), R = P(flip ? p : q, d); facadeWall(b, kind, L, R, y0, y1, N, tint, s, v); };
  const flank = (kind, a, dir, y0, y1, tint) => {   // 樓與樓之間露出的側牆；dir＝+1 朝 a 增加的方向
    const n = along ? [dir, 0, 0] : [0, 0, dir], near = P(a, 0), far = P(a, -depth);
    const ccw = along ? (dir * out > 0) : (dir * out < 0);   // 從外面看左邊那一端
    facadeWall(b, kind, ccw ? near : far, ccw ? far : near, y0, y1, n, tint, Math.floor(r() * 6), Math.floor(r() * 6));
  };
  let a = a0, prev = null, idx = 0; const list = [];
  while (a < a1 - 1) {
    const kind = o.single || ['mansion', 'office', 'corridor', 'mansion', 'office'][(Math.floor(r() * 5) + idx) % 5], K = KINDS[kind];
    let w = K.bay * Math.round((kind === 'office' ? 12 + r() * 12 : 13 + r() * 17) / K.bay); if (a1 - a - w < 11) w = a1 - a;
    const F = kind === 'office' ? 3.6 : 3.4, floors = Math.max(Math.ceil(hMin / F), Math.round(hMin / F + r() * 6 - .6)), h = floors * F, tint = TINTS[Math.floor(r() * TINTS.length)];
    list.push({ p: a, q: a + w, h, kind, F, floors, tint, K }); a += w; idx++;
  }
  list.forEach((B, i) => {
    const { p, q, h, kind, F, floors, tint, K } = B, w = q - p, shift = Math.floor(r() * K.n), rise = Math.floor(r() * 6), back = i % 2 ? .6 : 0, low = Math.max(base, F);
    B.back = back;
    wall(kind, p, q, low, h, -back, tint, shift, rise);
    // 突出的樓板與柱：讓立面有真的厚度和影子
    const trim = tint.map((t) => t * .92);
    if (kind !== 'office') {
      for (let f = Math.ceil(low / F); f <= floors; f++) box('landmarkPaint', p, q, f * F - .17, f * F + .02, -back, -back + .26, { tint: trim.map((t) => t * .42), skip: out > 0 ? '' : '' });
      for (let x = p; x <= q + .01; x += K.bay * 2) box('landmarkPaint', Math.max(p, x - .17), Math.min(q, x + .17), low, h, -back, -back + .34, { tint: trim.map((t) => t * .46) });
    } else for (let x = p; x <= q + .01; x += K.bay * 3) box('landmarkPaint', Math.max(p, x - .20), Math.min(q, x + .20), low, h, -back, -back + .22, { tint: [.30, .24, .19] });
    // 女兒牆、屋頂、機房、水塔、天線、冷氣外機
    const col = trim.map((t) => t * .40);
    box('landmarkPaint', p, q, h, h + 1.1, -back - .22, -back + .10, { tint: col }); box('landmarkPaint', p, p + .22, h, h + 1.1, -depth, -back, { tint: col }); box('landmarkPaint', q - .22, q, h, h + 1.1, -depth, -back, { tint: col });
    box('landmarkPaint', p, q, h - .1, h, -depth, -back, { tint: [.20, .20, .19], skip: 'ny' });
    const sx = p + 2 + r() * Math.max(.5, w - 8); box('landmarkPaint', sx, sx + 4.2, h, h + 3.1, -7.5, -3.6, { tint: col.map((t) => t * .9) }); box('metal', sx + .5, sx + 1.4, h, h + 2.1, -3.62, -3.55);
    if (r() < .75) {   // 水塔：鐵架＋圓桶
      const wx = Math.min(q - 2.6, sx + 5.8 + r() * 2), c = P(wx, -5), R = 1.15;
      if (wx > p + 1.5) { for (const u of [-.8, .8]) for (const v of [-.8, .8]) b.deco('metal', c[0] + u - .05, c[0] + u + .05, h, h + 1.7, c[1] + v - .05, c[1] + v + .05); b.mesh('landmarkPaint', new THREE.CylinderGeometry(R, R, 2.3, 14), c[0], h + 2.85, c[1], 0, { shade: 1, tint: [.36, .40, .38] }); b.mesh('landmarkPaint', new THREE.ConeGeometry(R + .04, .4, 14), c[0], h + 4.2, c[1], 0, { shade: 1, tint: [.30, .33, .32] }); }
    }
    for (let k = 0, x = p + 1.2 + r() * 2; k < 4 && x < q - 1.4; k++, x += 1.3) box('landmarkPaint', x, x + .95, h + .12, h + 1.45, -2.6, -2.1, { tint: [.40, .40, .38] });
    { const tx = p + w * (.15 + r() * .7), th = 4 + r() * 5; box('metal', tx - .035, tx + .035, h, h + th, -8.04, -7.96); for (let k = 1; k < 4; k++) box('metal', tx - .7 + k * .1, tx + .7 - k * .1, h + th - k * .55, h + th - k * .55 + .03, -8.02, -7.98); }
    // 直式招牌（辦公樓、一部分公寓）
    if ((kind === 'office' || r() < .25) && !base) { const s = SIGN[Math.floor(r() * SIGN.length)], x = r() < .5 ? p + .5 : q - .75, y1 = 6 + r() * 5, y2 = Math.min(h - 1, y1 + 5 + r() * 5); box('landmarkPaint', x, x + .26, y1, y2, .15, 1.25, { tint: s }); box('metal', x + .08, x + .18, y1 + .3, y1 + .38, -back, .2); box('metal', x + .08, x + .18, y2 - .4, y2 - .32, -back, .2); for (let y = y1 + .45; y < y2 - .7; y += .95) for (const e of [-.012, .262]) box('landmarkPaint', x + e, x + e + .01, y, y + .62, .42, .98, { tint: [.66, .64, .58] }); }
    // 屋頂看板
    if (r() < .22 && w > 14) { const s = SIGN[Math.floor(r() * SIGN.length)], x0 = p + w * .2, x1 = q - w * .2; box('landmarkPaint', x0, x1, h + 2.2, h + 5.8, -1.5, -1.3, { tint: s.map((v) => v * .55 + .08) }); roofSign(b, P, flip, x0 + .3, x1 - .3, h + 2.4, h + 5.6, -1.29, N, Math.floor(r() * 4)); for (let x = x0 + .3; x < x1; x += 2.4) { box('metal', x, x + .1, h, h + 5.6, -1.7, -1.5); box('metal', x, x + .08, h + .1, h + .2, -3.6, -1.5); } }
    // 一樓：柱、鐵捲門、門斗、招牌帶、雨庇
    if (!base) {
      const n = Math.max(2, Math.round(w / 3.6)), s = w / n; box('landmarkPaint', p, q, F - .42, F + .04, -back - .1, .16, { tint: trim.map((t) => t * .5) });
      for (let k = 0; k <= n; k++) box('landmarkPaint', Math.max(p, p + k * s - .2), Math.min(q, p + k * s + .2), 0, F, -.5, 0, { tint: trim.map((t) => t * .42) });
      for (let k = 0; k < n; k++) {
        const x = p + k * s + .2, y = p + (k + 1) * s - .2, t = r();
        if (t < .62) { box('corr', x, y, 0, F - .95, -.34, -.30, { tint: [.62 + r() * .2, .62 + r() * .15, .58 + r() * .15] }); box('landmarkPaint', x, y, F - .95, F - .42, -.40, -.05, { tint: r() < .5 ? SIGN[Math.floor(r() * 5)].map((v) => v * .7) : [.30, .29, .27] }); }
        else if (t < .86) { box('void', x, y, 0, F - .42, -.92, -.90); box('glass', x, y, .5, F - .7, -.40, -.38); box('metal', x, y, F - .72, F - .66, -.44, -.36); box('metal', (x + y) / 2 - .03, (x + y) / 2 + .03, 0, F - .7, -.44, -.36); box('landmarkPaint', x, y, 0, .5, -.45, -.33, { tint: [.24, .22, .20] }); }
        else { box('void', x, y, 0, F - .42, -3, -2.9); box('landmarkPaint', x, x + .05, 0, F - .42, -3, -.4, { tint: [.2, .19, .18] }); box('landmarkPaint', y - .05, y, 0, F - .42, -3, -.4, { tint: [.2, .19, .18] }); }
        if (t < .62 && r() < .35) box('canvas', x - .1, y + .1, F - 1.02, F - .96, -.3, .85, { tint: SIGN[Math.floor(r() * 5)] });
      }
    } else box('landmarkPaint', p, q, base - .3, base, -depth, 0, { tint: [.26, .25, .24] });
    prev = B;
  });
  // 高低差與前後差露出的側牆
  for (let i = 0; i < list.length; i++) {
    const B = list[i], L = list[i - 1], R = list[i + 1];
    const lo = (n) => n ? Math.min(B.h, n.h) : 0;
    if (!L || L.h < B.h) flank('gable', B.p, -1, L ? L.h : Math.max(base, 0), B.h, B.tint); if (!R || R.h < B.h) flank('gable', B.q, 1, R ? R.h : Math.max(base, 0), B.h, B.tint);
    if (R && R.back !== B.back) { const e = Math.min(B.h, R.h); box('landmarkPaint', B.q - .02, B.q + .02, base || 3.4, e, -.6, 0, { tint: [.30, .29, .27] }); }
  }
}

// 場內大樓沒有窗的那幾面：側牆立面（小窗、水管、伸縮縫、補丁）。貼在原本牆面的同一個平面上，不影響碰撞
const PLAIN = { concrete: [.92, .91, .88], jpconcrete: [.92, .91, .88], wall: [.98, .95, .88], plaster: [1, .95, .86], kplaster: [1, .93, .82], brick: [.86, .70, .58], kbrick: [.86, .70, .58] };
export const canDress = (b, mat, len, h, o) => !!(b.B.facade && PLAIN[mat] && !o.historic && len >= 5 && h >= 5);
export function sideWall(b, side, x0, x1, z0, z1, y0, y1, mat) {
  const s = Math.abs(Math.round(x0 * 3 + z0 * 7 + x1)) % 6, t = PLAIN[mat], v = 0;
  if (side === 'n') facadeWall(b, 'gable', [x0, z1], [x1, z1], y0, y1, [0, 0, 1], t, s, v);
  else if (side === 's') facadeWall(b, 'gable', [x1, z0], [x0, z0], y0, y1, [0, 0, -1], t, s, v);
  else if (side === 'e') facadeWall(b, 'gable', [x1, z1], [x1, z0], y0, y1, [1, 0, 0], t, s, v);
  else facadeWall(b, 'gable', [x0, z0], [x0, z1], y0, y1, [-1, 0, 0], t, s, v);
}
// 鐵皮廠房：混凝土牆腳、橫樑、落水管、高窗帶、檐口、壁燈。holes＝門洞 [[沿牆起, 迄]]，經過的地方不放東西
export function shedWall(b, side, a0, a1, face, h, holes = []) {
  const along = side === 'n' || side === 's', out = side === 'n' || side === 'e' ? 1 : -1;
  const box = (mat, p, q, y0, y1, d0, d1, o = {}) => { const u = face + out * d0, v = face + out * d1, l = Math.min(u, v), m = Math.max(u, v); if (q - p > .02) along ? b.deco(mat, p, q, y0, y1, l, m, o) : b.deco(mat, l, m, y0, y1, p, q, o); };
  const seg = []; let c = a0; for (const [p, q] of [...holes].sort((m, n) => m[0] - n[0])) { seg.push([c, p]); c = q; } seg.push([c, a1]);
  const hit = (x, w = .3) => holes.some(([p, q]) => x > p - w && x < q + w), PL = 'landmarkPaint', n = Math.max(1, Math.round((a1 - a0) / 6)), s = (a1 - a0) / n, big = h > 14;
  for (const [p, q] of seg) { box(PL, p, q, 0, big ? 1.2 : .7, 0, .10, { tint: [.30, .295, .28] }); box('metal', p, q, big ? 1.2 : .7, big ? 1.26 : .75, 0, .13); }
  for (let y = big ? 5 : 3.2; y < h - 2.6; y += big ? 4.4 : 3) for (const [p, q] of seg) { box('metal', p, q, y, y + .14, 0, .09); }
  // 高窗帶：框、分格、一部分破掉
  const wb = h - (big ? 4.4 : 2.3), wt = h - (big ? 1.6 : .8);
  for (let i = 0; i < n; i++) {
    const p = a0 + i * s + .55, q = a0 + (i + 1) * s - .55; if (hit((p + q) / 2, s / 2) && h > 14) continue;
    box('void', p, q, wb, wt, 0, .015); const m = big ? 5 : 4;
    for (let k = 0; k < m; k++) { const u = p + (q - p) * k / m, w = (q - p) / m, z = Math.abs(Math.sin((a0 + i * 7.3 + k * 3.1 + h) * 12.9898) * 43758.5453) % 1; if (z > .22) box('glass', u + .04, u + w - .04, wb + .04, wt - .04, .02, .03, { tint: z > .8 ? [.75, .8, .8] : [.5, .55, .56] }); box('metal', u - .025, u + .025, wb, wt, 0, .07); }
    box('metal', p - .05, q + .05, wb - .07, wb, 0, .13); box('metal', p - .05, q + .05, wt, wt + .07, 0, .13); box('metal', q - .025, q + .025, wb, wt, 0, .07); if (big) box('metal', p, q, (wb + wt) / 2 - .025, (wb + wt) / 2 + .025, 0, .06);
  }
  for (let i = 0; i <= n; i += big ? 1 : 2) { const x = Math.min(a1 - .25, Math.max(a0 + .25, a0 + i * s)); if (hit(x)) continue; box(PL, x - .075, x + .075, .2, h - .1, .10, .25, { tint: [.36, .355, .33] }); for (let y = 2; y < h - 1; y += 3) box('metal', x - .12, x + .12, y, y + .05, 0, .27); }
  box(PL, a0, a1, h - .28, h + .06, 0, .26, { tint: [.20, .205, .20] });
  if (big) for (let i = 1; i < n; i += 2) { const x = a0 + (i + .5) * s; if (hit(x, 1)) continue; box('metal', x - .05, x + .05, 6.3, 6.38, 0, .9); box('metal', x - .28, x + .28, 6.14, 6.32, .6, 1.05); box('lamp', x - .22, x + .22, 6.11, 6.14, .64, 1.01); }
}

// ---------------------------------------------------------------- 近處外牆的窗：玻璃後面有室內深度、窗簾、百葉
// 窗面的 uv＝(編號＋左右位置, 64＋上下位置)，128 起是亮著燈的；其他玻璃沒有這個編號，照原本的樣子畫
export function windowPane(b, side, fix, d, lo, hi, y0, y1, seed, lit) {
  const plus = side === 'n' || side === 'e' ? 1 : -1, f = fix + plus * d, along = side === 'n' || side === 's';
  const flip = along ? plus < 0 : plus > 0, l = flip ? hi : lo, r = flip ? lo : hi, P = (a, y) => along ? [a, y, f] : [f, y, a];
  const u = Math.floor(seed * 61) + .002, v = (lit ? 128 : 64) + .002, e = .996;
  b.B.glass.quad(P(l, y0), P(r, y0), P(r, y1), P(l, y1), along ? [0, 0, plus] : [plus, 0, 0], [1, 1, 1, 1], [[u, v], [u + e, v], [u + e, v + e], [u, v + e]]);
}
// 已經放好的玻璃方塊：把朝外那一面換成同樣的窗面（位置、碰撞、破裂都不變）
export function paneFace(bucket, start, side, seed) {
  const k = side === 'e' || side === 'w' ? 0 : 2, s = side === 'n' || side === 'e' ? 1 : -1, C = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]], u = Math.floor(seed * 61) + .002;
  for (let v = start / 3; v < bucket.p.length / 3; v += 6) if (bucket.n[v * 3 + k] * s > .9) for (let i = 0; i < 6; i++) { bucket.u[(v + i) * 2] = u + C[i][0] * .996; bucket.u[(v + i) * 2 + 1] = 64.002 + C[i][1] * .996; }
}
export function windowGlass(m) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;\nfloat pnH(float n) { return fract(sin(n * 91.7 + 3.1) * 43758.5453); }')
      .replace('#include <roughnessmap_fragment>', `float pnOn = step(60.0, vPane.y) * step(abs(vWindowNormal.y), .5), pnLit = step(120.0, vPane.y); vec3 pnRoom = vec3(0.0);
        if (pnOn > .5) {
          vec2 q = fract(vPane); float s = floor(vPane.x), a = pnH(s), bb = pnH(s + 17.0), c = pnH(s + 41.0);
          vec3 N = normalize(vWindowNormal), V = normalize(vWindowWorld - cameraPosition), T = vec3(N.z, 0.0, -N.x);
          vec3 d = vec3(dot(V, T), V.y, max(.02, -dot(V, N))), p = vec3(q.x * 1.4, q.y * 1.7, 0.0);
          // 視線打到房間的哪一面：側牆、天花板或地板、後牆
          float tx = ((d.x > 0.0 ? 2.5 : -1.1) - p.x) / (abs(d.x) < 1e-3 ? 1e-3 : d.x), ty = ((d.y > 0.0 ? 2.0 : -.95) - p.y) / (abs(d.y) < 1e-3 ? 1e-3 : d.y), tz = 3.4 / d.z;
          float t = min(min(tx, ty), tz); vec3 h = p + d * t; float deep = h.z / 3.4;
          vec3 wall = mix(vec3(.30, .285, .255), vec3(.235, .26, .265), c);
          vec3 room = t == ty ? (d.y > 0.0 ? wall * 1.12 : vec3(.15, .115, .085)) : wall * (t == tz ? .82 : .95);
          if (t == tz) { room *= 1.0 - .55 * step(abs(h.x - mix(.1, 1.5, a)), .42) * step(h.y, 1.15 + .5 * bb); room *= 1.0 - .3 * step(abs(h.x - mix(1.9, -.4, bb)), .3) * step(abs(h.y - 1.2), .28); }   // 櫃子、掛畫
          room *= mix(1.0, .16, smoothstep(0.0, .85, deep)) * (.35 + .65 * smoothstep(-.95, 1.9, h.y));
          // 窗簾：多數往兩邊收，有些整片拉上；其餘是百葉
          float w = a < .26 ? .52 : .10 + .17 * bb, x = min(q.x, 1.0 - q.x), sag = .012 * sin(q.y * 9.0 + s);
          float cur = step(a, .72) * (1.0 - smoothstep(w - .006, w + .006, x + sag));
          float fold = sin(q.x * (62.0 + 20.0 * c) + sin(q.y * 4.0 + s) * .8), rod = smoothstep(.97, .93, q.y);
          vec3 cloth = mix(mix(vec3(.46, .42, .35), vec3(.29, .33, .35), step(.5, c)), vec3(.38, .25, .20), step(.86, c)) * (.62 + .30 * fold) * (.72 + .28 * q.y);
          float drop = mix(.25, .95, bb), bl = step(.72, a) * step(1.0 - drop, q.y), slat = fract(q.y * 34.0), sl = .55 + .45 * smoothstep(.05, .55, slat) * (1.0 - smoothstep(.8, 1.0, slat));
          room = mix(room, cloth * .62 * (.9 + .1 * rod), cur); room = mix(room, vec3(.40, .39, .36) * sl * .62, bl);
          vec2 g = vec2(min(q.x, 1.0 - q.x) * 1.4, min(q.y, 1.0 - q.y) * 1.7);
          room *= .45 + .55 * smoothstep(0.0, .16, min(g.x, 1.7 * (1.0 - q.y)));   // 窗框投在裡面的陰影
          room = mix(vec3(.060, .062, .062), room, smoothstep(.028, .034, min(g.x, g.y)));
          room *= 1.0 - .25 * smoothstep(.55, .0, q.y) * bb;   // 下緣積灰
          pnRoom = room * pnLit * smoothstep(.028, .034, min(g.x, g.y)); diffuseColor.rgb = room;
        }
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .11, pnOn);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += pnRoom * vec3(5.2, 3.3, 1.55);');
  };
  m.customProgramCacheKey = () => key + '-pane-v1';
  return m;
}
