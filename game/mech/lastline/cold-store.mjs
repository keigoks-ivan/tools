// 第二章的場景：冷凍庫（貨架、氮氣管、冰鮪魚、關黑犬的小冷庫、總閥）和庫外的貨櫃巷（機槍陣地）。
// 位置同時給畫面、碰撞、敵人站位和關卡邏輯用。只有第二章才放進場景。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from '../zero/kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// 一組零件併成一個網格
function fuse(group, material) {
  const parts = []; group.updateMatrixWorld(true); const back = group.matrixWorld.clone().invert();
  for (const o of [...group.children]) if (o.isMesh) { parts.push(o.geometry.applyMatrix4(o.matrixWorld.clone().premultiply(back))); group.remove(o); }
  const m = new THREE.Mesh(mergeGeometries(parts), material); m.castShadow = true; group.add(m);
}
export const HALL = { x0: -94.6, x1: -40.6, z0: -127.6, z1: -80.4 };
export const inHall = (p) => p.x > HALL.x0 && p.x < HALL.x1 && p.z > HALL.z0 && p.z < HALL.z1 && p.y < 8;
// 貨架 [中心x, z, 長]：一律沿 x 擺，厚 1.4
export const RACKS = [[-85, -114, 9], [-85, -95, 9], [-75.5, -104.4, 7], [-67, -95.4, 9], [-56, -103.6, 7], [-75.5, -86.6, 9], [-57, -86.6, 9], [-49, -96.2, 6]];
// 白色氮氣管 [x, z]：打破就噴，RISER.reach 內的人全部凍住
export const RISERS = [[-89.6, -107], [-81, -109.6], [-79.8, -98.4], [-71, -109.4], [-70.6, -99.2], [-61.6, -99.6], [-62.4, -109.4], [-51.4, -101], [-73.6, -91], [-60.4, -90.8]];
export const CELL = { x0: -72, x1: -62, z0: -127.4, z1: -120.6, door: [-67, -120.6], w: 2.1, h: 2.35 };   // 門朝南
export const VALVE = { x: -50.6, z: -113.4, r: 1.55, wheel: [-52.7, -113.4] };                                   // 總閥在儲槽西側
export const TUNA = [[-88, -100.4, 0], [-66, -104.6, 1], [-46, -106.4, 0], [-80.5, -120.6, 1], [-55, -120, 0], [-47, -88.5, 1]];
// 庫外：兩排貨櫃夾出來的巷子，機槍在東端
export const LANE = { x0: -37.5, x1: 1, z: -103.2, half: 3.6 };
export const NEST = { x: 3.4, z: -103.2, gun: 1.22 };
export const STACKS = [[-31.4, -109, 'x', 2, 1], [-18.8, -109, 'x', 1, 2], [-6.2, -109, 'x', 2, 3], [-31.4, -97.4, 'x', 1, 4], [-18.8, -97.4, 'x', 2, 0], [-6.2, -97.4, 'x', 1, 1],
  [12.6, -108, 'z', 2, 2], [-9, -82, 'x', 1, 3], [16, -84, 'z', 1, 0], [-10, -60, 'z', 2, 1], [9.5, -62, 'x', 1, 4], [-14, -37, 'x', 1, 2], [6.8, -34, 'z', 2, 3], [-8.6, -14, 'z', 1, 0]];
export const BLOCKS = [[8, -90.4], [2.4, -76], [-2.6, -67], [3.6, -52], [-5.4, -46], [1, -27.4], [-3.4, -21]];   // 往船塢路上的矮牆
const TINT = [[.36, .55, .58], [.74, .30, .20], [.62, .56, .42], [.24, .38, .56], [.56, .47, .26]];
const steel = [.20, .23, .25], zinc = [.62, .67, .68], white = [.90, .95, .97], amber = [.92, .50, .09], ink = [.05, .06, .07], cold = [1.5, 3.6, 5.2];

const NOISE = `
  float fh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float fn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y);}
  float ff(vec2 p){return fn(p)*.5+fn(p*2.3+7.1)*.27+fn(p*5.1+3.7)*.15+fn(p*11.3)*.08;}`;
// 結霜：朝上的面和邊角先白，亮度帶一點藍
function frosted(base, amount, key) {
  const m = base.clone(), old = base.onBeforeCompile; m.userData = { ...base.userData };
  m.onBeforeCompile = (sh, r) => {
    old?.call(base, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFrostP,vFrostN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFrostP=(modelMatrix*vec4(transformed,1.)).xyz;vFrostN=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFrostP,vFrostN;float frostK;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q=abs(vFrostN.y)>.6?vFrostP.xz:abs(vFrostN.x)>.6?vFrostP.zy:vFrostP.xy; float n=ff(q*2.6)*.75+ff(q*17.)*.25;
          frostK=clamp(smoothstep(.36,.66,n+max(vFrostN.y,0.)*.42+(${amount.toFixed(2)}-.5)*.6),0.,1.)*${(.35 + amount * .6).toFixed(2)};
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.86,.92)*(.82+.28*n),frostK); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.46,frostK);');
  };
  m.customProgramCacheKey = () => 'cold-frost-' + key;
  return m;
}

// 一個貨櫃堆：put(材質, x0, x1, y0, y1, z0, z1, 選項)
export function containerStack(put, x, z, axis, levels, k, tints = TINT) {
  const X = axis === 'x', L = 6.1, W = 1.22, dark = [.16, .19, .21], bar = [.5, .52, .5];
  const at = (mat, u0, u1, y0, y1, v0, v1, o) => X ? put(mat, x + v0, x + v1, y0, y1, z + u0, z + u1, o) : put(mat, x + u0, x + u1, y0, y1, z + v0, z + v1, o);
  for (let i = 0; i < levels; i++) {
    const y = i * 2.62, tint = tints[(k + i * 2) % tints.length];
    at('corr', -W, W, y + .06, y + 2.58, -L, L, { tint });
    for (const u of [-W, W]) for (const v of [-L, L]) at('metal', u - .07, u + .07, y, y + 2.62, v - .08, v + .08, { tint: dark, solid: false });
    for (const u of [-W, W]) for (const h of [0, 2.5]) at('metal', u - .05, u + .05, y + h, y + h + .12, -L, L, { tint: dark, solid: false });
    for (const e of [-1, 1]) {
      at('metal', -W, W, y + 2.5, y + 2.62, e * L - .06, e * L + .06, { tint: dark, solid: false });
      for (const u of [-.78, -.3, .3, .78]) at('metal', u - .022, u + .022, y + .12, y + 2.46, e * (L + .05) - .02, e * (L + .05) + .02, { tint: bar, solid: false });
      for (const u of [-.54, .54]) at('metal', u - .26, u + .26, y + 1.02, y + 1.07, e * (L + .08) - .02, e * (L + .08) + .02, { tint: bar, solid: false });
    }
  }
}

// 門片：關黑犬的那扇和庫外他扛在身前的那扇是同一個模型。原點在門中心，+Z 朝外
export function doorPanel(mats) {
  const b = new Builder({ metal: mats.metal, paint: mats.paint }, { add: (q) => q }), g = new THREE.Group(), w = CELL.w / 2, h = CELL.h / 2;
  const box = (m, x0, x1, y0, y1, z0, z1, tint) => b.deco(m, x0, x1, y0, y1, z0, z1, { tint, ground: y0 });
  box('metal', -w, w, -h, h, -.07, .07, zinc);
  for (const s of [-1, 1]) { box('metal', s * w - .06, s * w + .06, -h, h, -.1, .1, steel); box('metal', -w, w, s * h - .06, s * h + .06, -.1, .1, steel); box('metal', s * .52 - .03, s * .52 + .03, -h, h, .07, .1, steel); }
  for (const y of [-.72, .72]) box('metal', -w + .08, w - .08, y - .05, y + .05, .07, .105, steel);
  for (let i = 0; i < 9; i++) box('paint', -w + .1 + i * .22, -w + .21 + i * .22, -h + .1, -h + .32, .071, .078, i % 2 ? amber : ink);
  box('metal', .62, .74, -.38, .30, .1, .19, amber); box('metal', .3, .74, -.09, .03, .13, .19, amber);
  for (const s of [-1, 1]) box('metal', -.44, -.38, s * .24 - .05, s * .24 + .05, -.2, -.07, steel);
  box('metal', -.44, -.38, -.28, .28, -.24, -.18, ink);
  b.build(g); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}

function tunaGeometry() {
  const P = [], N = [], U = [], I = [], n = 18, m = 12, prof = (u) => .245 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), .62) * (u < .82 ? 1 : 1 - (u - .82) * 3.6) + .018;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, a = j / m * Math.PI * 2, r = prof(u); P.push((u - .5) * 1.75, Math.sin(a) * r * 1.08, Math.cos(a) * r * .82); U.push(u * 2, j / m); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, c = a + m + 1; I.push(a, a + 1, c, a + 1, c + 1, c); }
  const tail = P.length / 3; P.push(.82, 0, 0, 1.06, .27, 0, .96, 0, 0, 1.06, -.27, 0, -.05, .26, 0, .18, .42, 0, .2, .22, 0); for (let i = 0; i < 7; i++) U.push(0, 0);
  I.push(tail, tail + 2, tail + 1, tail, tail + 1, tail + 2, tail, tail + 3, tail + 2, tail, tail + 2, tail + 3, tail + 4, tail + 6, tail + 5, tail + 4, tail + 5, tail + 6);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export function coldArt(scene, solid, mats) {
  const root = new THREE.Group(), boxes = [], dead = new Set(); root.name = 'harbor-foot-2'; scene.add(root);
  const ice = { metal: frosted(mats.metal, .62, 'metal'), paint: frosted(mats.landmarkPaint, .5, 'paint'), corr: mats.corr, glass: mats.portGlass, concrete: mats.concrete, wood: frosted(mats.landmarkPaint, .86, 'thick') };
  const plain = { metal: mats.metal, corr: mats.corr, glass: mats.portGlass, paint: mats.landmarkPaint, concrete: mats.concrete };
  const add = (q) => { boxes.push(solid.add(q)); return q; };
  const collider = (x0, x1, y0, y1, z0, z1, mat = 'metal') => add({ x0, x1, y0, y1, z0, z1, mat });
  function part(name, M, draw, r) {
    const b = new Builder(M, { add }), group = new THREE.Group(); group.name = name; root.add(group);
    const put = (m, x0, x1, y0, y1, z0, z1, o = {}) => { b.deco(m, x0, x1, y0, y1, z0, z1, { ground: y0, ...o }); if (o.solid !== false) collider(x0, x1, y0, y1, z0, z1, m === 'corr' ? 'corr' : m === 'concrete' ? 'concrete' : 'metal'); };
    const deco = (m, x, y, z, w, h, d, tint, o = {}) => put(m, x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2, { tint, solid: false, ...o });
    const rod = (p, q, rad = .05, tint = zinc, m = 'metal', seg = 10) => {
      const a = V(...p), v = V(...q).sub(a), mid = a.clone().addScaledVector(v, .5), g = new THREE.CylinderGeometry(rad, rad, v.length(), seg, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()));
      b.mesh(m, g, mid.x, mid.y, mid.z, 0, { tint, shade: () => 1 }); g.dispose();
    };
    draw({ put, deco, rod, b }); b.build(group);
    group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    if (r) sections.push({ group, range: r }); return group;
  }
  const sections = [], rnd = (s) => { const x = Math.sin(s * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  part('冷凍庫', ice, ({ put, deco, rod, b }) => {
    RACKS.forEach(([x, z, L], r) => {
      const h = 4.3, n = Math.round(L / 3);
      collider(x - L / 2, x + L / 2, 0, h, z - .7, z + .7);
      for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const u = x - L / 2 + i * L / n; deco('metal', u, h / 2, z + s * .66, .1, h, .08, [.16, .30, .42]); deco('metal', u, .05, z + s * .66, .22, .1, .2, steel); }
      for (const y of [.16, 1.52, 2.88]) {
        for (const s of [-1, 1]) deco('metal', x, y, z + s * .66, L, .13, .06, amber);
        deco('metal', x, y + .05, z, L - .06, .035, 1.3, zinc);
        // 箱子疊滿，留幾個空位看得到後面
        let u = x - L / 2 + .12, k = 0;
        while (u < x + L / 2 - .6) {
          const q = rnd(r * 31 + y * 7 + k++), w = .62 + q * .5, hh = .5 + rnd(q * 90 + k) * .66, c = [[.80, .88, .92], [.34, .50, .62], [.72, .67, .55], [.52, .60, .60], [.86, .88, .86]][Math.floor(rnd(q * 77 + 3) * 5)];
          if (u + w > x + L / 2 - .08) break;
          if (q > .14) {
            deco('paint', u + w / 2, y + .075 + hh / 2, z + (q - .5) * .1, w - .04, hh, 1.1, c);
            deco('wood', u + w / 2, y + .085 + hh, z + (q - .5) * .1, w - .02, .035, 1.13, white);   // 上面積的霜
            deco('paint', u + w / 2, y + .1 + hh * .55, z + .553 + (q - .5) * .1, w * .5, .14, .012, ink); deco('paint', u + w / 2, y + .1 + hh * .55, z - .553 + (q - .5) * .1, w * .5, .14, .012, ink);
          }
          u += w + .03;
        }
      }
      // 垂下來的冰柱
      for (let i = 0; i < L * 5; i++) { const q = rnd(r * 13 + i * 3.7), u = x - L / 2 + q * L, y = [1.45, 2.81][i % 2], len = .1 + rnd(i * 9 + r) * .3, g = new THREE.ConeGeometry(.018 + len * .05, len, 5).rotateX(Math.PI); b.mesh('wood', g, u, y - len / 2, z + (i % 4 < 2 ? .69 : -.69), 0, { tint: white, shade: () => 1.1 }); g.dispose(); }
    });
    // 氮氣管的固定段：地座、上段和天花板的橫管
    for (const [x, z] of RISERS) {
      deco('metal', x, .1, z, .66, .2, .66, steel); deco('metal', x, .24, z, .46, .08, .46, amber);
      rod([x, 2.3, z], [x, 5.5, z], .15, white, 'paint', 14); rod([x, 2.26, z], [x, 2.42, z], .21, zinc, 'metal', 14);
      const h = Math.abs(z + 115) < Math.abs(z + 92) ? -115 : -92; rod([x, 5.5, z], [x, 5.5, h], .11, white, 'paint', 12);
      for (const y of [3.1, 4.3]) rod([x, y, z], [x, y + .09, z], .185, [.2, .55, .72], 'metal', 14);
    }
    // 小冷庫：白色保溫板圍起來，門開在南面
    const { x0, x1, z0, z1, door: [dx], w, h } = CELL, H = 3.2, T = .22, P = (a, c, y0, y1, e, f) => put('paint', a, c, y0, y1, e, f, { tint: [.80, .86, .88] });
    P(x0, x0 + T, 0, H, z0, z1); P(x1 - T, x1, 0, H, z0, z1); P(x0, dx - w / 2, 0, H, z1 - T, z1); P(dx + w / 2, x1, 0, H, z1 - T, z1); P(dx - w / 2, dx + w / 2, h, H, z1 - T, z1); P(x0, x1, H, H + .2, z0, z1);
    for (let u = x0 + 1; u < x1 - .2; u += 1.02) if (Math.abs(u - dx) > w / 2 + .2) deco('metal', u, H / 2, z1 + .012, .05, H, .03, zinc);
    for (const s of [-1, 1]) deco('metal', dx + s * (w / 2 + .09), h / 2, z1 + .05, .18, h + .1, .16, steel);
    deco('metal', dx, h + .1, z1 + .05, w + .36, .18, .16, steel); deco('metal', (x0 + x1) / 2, .12, z1 + .03, x1 - x0, .24, .06, steel);
    deco('glass', dx, h + .38, z1 + .07, .9, .12, .06, [8, .5, .2]); deco('metal', dx, h + .38, z1 + .03, 1.1, .24, .08, ink);
    for (let i = 0; i < 12; i++) deco('paint', dx - 1.6 + i * .29, .022, z1 + .7, .15, .012, .9, i % 2 ? amber : ink);
    deco('metal', x0 + 1.4, 2.4, z0 + .7, 2.2, .9, .8, zinc); deco('glass', dx, H - .1, (z0 + z1) / 2, 1.6, .06, .2, cold);
    // 總閥：直立的液氮儲槽、錶盤、紅色大輪盤
    const { x, z, r, wheel } = VALVE; collider(x - r, x + r, 0, 5.4, z - r, z + r);
    const body = new THREE.CylinderGeometry(r, r, 4.3, 36), cap = new THREE.SphereGeometry(r, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .42, 1);
    b.mesh('paint', body, x, 2.75, z, 0, { tint: white, shade: () => 1 }); b.mesh('paint', cap, x, 4.9, z, 0, { tint: white, shade: () => 1 }); body.dispose(); cap.dispose();
    for (const y of [.9, 2.7, 4.5]) rod([x, y - .07, z], [x, y + .07, z], r + .035, zinc, 'metal', 36);
    rod([x, 3.4, z], [x, 3.9, z], r + .012, [.12, .42, .60], 'paint', 36);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; deco('metal', x + Math.cos(a) * (r - .15), .34, z + Math.sin(a) * (r - .15), .24, .68, .24, steel); }
    rod([x, 5.4, z], [x, 7.4, z], .2, white, 'paint', 14); rod([x, 5.9, -115], [-94, 5.9, -115], .2, white, 'paint', 14);
    rod([x - r + .1, 1.25, z], [wheel[0] + .02, 1.25, z], .12, zinc, 'metal', 14); deco('metal', wheel[0] + .36, 1.25, z, .4, .5, .5, amber); deco('metal', wheel[0] + .36, 2.1, z, .1, .7, .9, ink);
    for (const s of [-1, 1]) deco('glass', wheel[0] + .30, 2.14, z + s * .21, .02, .3, .3, s > 0 ? [.4, 3.2, 1.2] : cold);
    // 兩側冷風機和頂上的燈
    for (const u of [-88, -78, -68, -58, -48]) for (const e of [-1, 1]) { const q = -104 + e * 7.2; deco('glass', u, 5.02, q, 2.8, .05, .22, [1.9, 3.1, 3.8]); deco('metal', u, 5.12, q, 3, .14, .36, steel); rod([u - 1.2, 5.2, q], [u - 1.2, 7.6, q], .02, steel); rod([u + 1.2, 5.2, q], [u + 1.2, 7.6, q], .02, steel); }
    // 鮪魚的棧板
    for (const [px, pz, turn] of TUNA) { const w = turn ? 1.2 : 2.1, d = turn ? 2.1 : 1.2; for (let i = 0; i < 5; i++) { const s = -.42 + i * .21; deco('wood', px + (turn ? s * 1.3 : 0), .13, pz + (turn ? 0 : s * 1.3), turn ? .2 : w, .05, turn ? d : .2, [.62, .56, .46]); } for (const s of [-.8, 0, .8]) deco('wood', px + (turn ? 0 : s), .055, pz + (turn ? s : 0), turn ? w : .12, .11, turn ? .12 : d, [.5, .45, .37]); collider(px - w / 2, px + w / 2, 0, .92, pz - d / 2, pz + d / 2, 'wood'); }
  }, [-67, -104, 96]);

  part('貨櫃巷', plain, ({ put, deco, rod, b }) => {
    for (const s of STACKS) containerStack(put, ...s);
    for (const [x, z] of BLOCKS) { put('concrete', x - 1.5, x + 1.5, 0, .62, z - .28, z + .28); put('concrete', x - 1.5, x + 1.5, .62, .98, z - .15, z + .15, { solid: false }); collider(x - 1.5, x + 1.5, .62, .98, z - .15, z + .15, 'concrete'); for (let i = 0; i < 6; i++) deco('paint', x - 1.25 + i * .5, .8, z + .156, .25, .2, .012, i % 2 ? [.85, .82, .7] : [.62, .10, .06]); }
    // 機槍陣地：鋼板、反光條、探照燈架
    const { x, z } = NEST; for (const s of [-1, 1]) { put('metal', x - .42, x - .32, 0, 1.72, z + s * 1.02 - .74, z + s * 1.02 + .74, { tint: steel }); deco('paint', x - .428, 1.55, z + s * 1.02, .012, .14, 1.4, amber); deco('metal', x + .1, .7, z + s * 1.6, .8, .08, .08, steel); }
    put('metal', x - .42, x - .32, 0, .92, z - .3, z + .3, { tint: steel });
    for (const s of [-1, 1]) { rod([x + 1.7, 0, z + s * 2.4], [x + 1.7, 3.1, z + s * 2.4], .05, steel); deco('metal', x + 1.6, 3.2, z + s * 2.4, .3, .36, .5, ink); deco('glass', x + 1.44, 3.2, z + s * 2.4, .03, .28, .42, [7, 5.6, 3.6]); }
    // 沿路的燈柱和地上的油漆線
    for (const [lx, lz] of [[-25, -106.6], [-12.4, -99.8], [10, -78], [4.6, -44], [-3, -8]]) { rod([lx, 0, lz], [lx, 4.6, lz], .055, steel); deco('metal', lx, 4.62, lz, .7, .12, .3, ink); deco('glass', lx, 4.54, lz, .6, .04, .22, [6.4, 3.6, 1.5]); }
    for (const s of [-1, 1]) deco('paint', (LANE.x0 + LANE.x1) / 2, .012, LANE.z + s * 3.2, LANE.x1 - LANE.x0, .012, .12, [.78, .62, .12]);
  }, [-10, -70, 130]);

  // ---- 沙包
  const bag = new THREE.CapsuleGeometry(.155, .34, 4, 9).rotateZ(Math.PI / 2).scale(1, .74, 1), bagM = new THREE.MeshStandardMaterial({ color: 0x8a7c5e, roughness: .96, normalMap: mats.concrete.normalMap }), B = [];
  for (let row = 0; row < 6; row++) for (const s of [-1, 1]) for (let i = 0; i < 6 - (row >> 1); i++) B.push([NEST.x - .62 - (i % 2) * .04, .12 + row * .2, NEST.z + s * (.34 + i * .5 + (row % 2) * .24), Math.PI / 2 + (rnd(row * 7 + i + s) - .5) * .25]);
  for (let row = 0; row < 3; row++) for (let i = -1; i < 2; i++) B.push([NEST.x - .7, .12 + row * .2, NEST.z + i * .5 + (row % 2) * .2, Math.PI / 2]);
  const bags = new THREE.InstancedMesh(bag, bagM, B.length), mx = new THREE.Matrix4(); B.forEach(([x, y, z, r], i) => bags.setMatrixAt(i, mx.makeRotationY(r).setPosition(x, y, z))); bags.castShadow = bags.receiveShadow = true; bags.name = '沙包'; bags.frustumCulled = false; root.add(bags);
  collider(NEST.x - .85, NEST.x - .42, 0, 1.28, NEST.z - 3.1, NEST.z - .28, 'concrete'); collider(NEST.x - .85, NEST.x - .42, 0, 1.28, NEST.z + .28, NEST.z + 3.1, 'concrete'); collider(NEST.x - .85, NEST.x - .42, 0, .72, NEST.z - .28, NEST.z + .28, 'concrete');

  // ---- 冰鮪魚
  const T = []; for (const [x, z, turn] of TUNA) for (const [a, y] of [[-.34, .4], [.34, .4], [0, .78]]) T.push([x + (turn ? a : 0), y, z + (turn ? 0 : a), turn ? Math.PI / 2 : 0]);
  const tunaM = frosted(new THREE.MeshStandardMaterial({ color: 0x4a5c68, roughness: .5, metalness: .1 }), .7, 'tuna'), tuna = new THREE.InstancedMesh(tunaGeometry(), tunaM, T.length);
  T.forEach(([x, y, z, r], i) => tuna.setMatrixAt(i, mx.makeRotationY(r + (rnd(i) - .5) * .12 + (i % 2 ? Math.PI : 0)).setPosition(x, y, z))); tuna.castShadow = tuna.receiveShadow = true; tuna.name = '冰鮪魚'; tuna.frustumCulled = false; root.add(tuna);

  // ---- 打得破的那一段氮氣管；破了換成斷口
  const pipeG = new THREE.LatheGeometry([[.15, .28], [.19, .3], [.19, .46], [.15, .5], [.15, .92], [.25, .95], [.25, 1.55], [.15, 1.58], [.15, 2.02], [.2, 2.06], [.2, 2.26], [.15, 2.3]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  const pc = []; { const p = pipeG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); pc.push(...(y > .94 && y < 1.56 ? [1.6, 3.5, 4.6] : [.95, 1, 1.02])); } pipeG.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3)); }
  const pipeM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, emissive: 0xffffff, emissiveIntensity: .001 });
  pipeM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vColor.b>2.)totalEmissiveRadiance+=vColor.rgb*.34;'); }; pipeM.customProgramCacheKey = () => 'cold-pipe';
  const pipes = new THREE.InstancedMesh(pipeG, pipeM, RISERS.length); pipes.castShadow = true; pipes.frustumCulled = false; pipes.name = '氮氣管';
  const stubG = new THREE.CylinderGeometry(.15, .15, .5, 14, 1, true).translate(0, .53, 0), stubs = new THREE.InstancedMesh(stubG, new THREE.MeshStandardMaterial({ color: 0xbfd4dc, roughness: .5, side: THREE.DoubleSide }), RISERS.length); stubs.frustumCulled = false; stubs.name = '斷管';
  const none = new THREE.Matrix4().makeScale(0, 0, 0), riser = RISERS.map(([x, z]) => ({ x, z, box: collider(x - .25, x + .25, 0, 5.5, z - .25, z + .25) }));
  function pipe(i, whole) { const [x, z] = RISERS[i]; pipes.setMatrixAt(i, whole ? mx.makeTranslation(x, 0, z) : none); stubs.setMatrixAt(i, whole ? none : mx.makeTranslation(x, 0, z)); pipes.instanceMatrix.needsUpdate = stubs.instanceMatrix.needsUpdate = true; }
  RISERS.forEach((_, i) => pipe(i, true)); root.add(pipes, stubs);

  // ---- 輪盤
  const wheel = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0xc2210f, roughness: .42, metalness: .2 }); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.42, .038, 10, 36), m)); for (let i = 0; i < 3; i++) wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(.026, .026, .82, 8).rotateZ(i * Math.PI / 3), m)); wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .12, 14).rotateX(Math.PI / 2), m)); fuse(wheel, m); }
  wheel.position.set(VALVE.wheel[0], 1.25, VALVE.wheel[1]); wheel.rotation.y = Math.PI / 2; root.add(wheel);

  // ---- 門：小冷庫的、和庫門邊備用的那扇（黑犬會扛起來）
  const cellDoor = new THREE.Group(), leaf = doorPanel(ice); leaf.position.set(CELL.w / 2, CELL.h / 2, 0); cellDoor.add(leaf); cellDoor.position.set(CELL.door[0] - CELL.w / 2, 0, CELL.door[1] + .06); root.add(cellDoor);
  const cellBox = collider(CELL.door[0] - CELL.w / 2, CELL.door[0] + CELL.w / 2, 0, CELL.h, CELL.door[1] - .22, CELL.door[1] + .12);
  const slab = doorPanel(ice); slab.name = '鋼門'; root.add(slab);
  // 巷子裡會移動的門：先用整條巷子登記格子，實際範圍每幀再改
  const slabBox = collider(LANE.x0 - 4, LANE.x1 + 6, 0, 2.3, LANE.z - 4, LANE.z + 4);

  // ---- 機槍
  const mg = new THREE.Group(), gun = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: .42, metalness: .75 }), box = (x, y, z, w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); gun.add(o); }, cyl = (r, l, z, y = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14).rotateX(Math.PI / 2), m); o.position.set(0, y, z); gun.add(o); };
    box(0, 0, 0, .13, .17, .7); box(.17, -.05, .05, .2, .24, .32); box(0, .11, .1, .05, .06, .5); cyl(.055, .8, .72); cyl(.026, .5, 1.3); cyl(.045, .13, 1.56); for (let i = 0; i < 6; i++) cyl(.066, .03, .42 + i * .13); for (const s of [-1, 1]) box(s * .1, -.02, -.42, .035, .2, .05);
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + .5, leg = new THREE.Mesh(new THREE.CylinderGeometry(.03, .025, 1.32, 8), m); leg.position.set(Math.cos(a) * .3, .55, Math.sin(a) * .3); leg.rotation.set(-Math.sin(a) * .5, 0, Math.cos(a) * .5); mg.add(leg); }
    fuse(gun, m); fuse(mg, m); gun.position.y = NEST.gun; mg.add(gun); mg.position.set(NEST.x, 0, NEST.z); root.add(mg); }

  // ---- 門簾：透明塑膠條，走過去會被推開
  const G0 = [[-95.2, -110, -98], [-40.2, -108.2, -98.2]], SW = .36, list = []; for (const [x, a, c] of G0) for (let z = a + SW / 2; z < c; z += SW * .86) list.push([x, z]);
  const curtainM = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { t: { value: 0 }, who: { value: V(0, -99, 0) }, mate: { value: V(0, -99, 0) }, k: { value: 1 } },
    vertexShader: 'uniform float t;uniform vec3 who,mate;varying vec2 u;varying vec3 w;float push(vec3 a,vec3 p){float d=distance(a.xz,p.xz);return smoothstep(1.7,.1,d)*(a.x-p.x<0.?-1.:1.);}void main(){u=uv;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);vec4 o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float h=1.-uv.y;float s=o.z*3.1;p.x+=h*h*(.10*sin(t*1.3+s)+.05*sin(t*2.9+s*2.))+h*(push(o.xyz,who)+push(o.xyz,mate))*1.25;w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float k;varying vec2 u;varying vec3 w;${NOISE}void main(){float e=smoothstep(.5,.34,abs(u.x-.5));float edge=smoothstep(.36,.49,abs(u.x-.5));float f=ff(w.zy*3.2)*.5+ff(w.zy*19.)*.2;float d=distance(w,cameraPosition);float near=smoothstep(.4,1.6,d);gl_FragColor=vec4(mix(vec3(.22,.32,.37),vec3(.62,.80,.88),f+edge*.5)*k,(.16+.34*f*f+.30*edge)*near);}` });
  const curtain = new THREE.InstancedMesh(new THREE.PlaneGeometry(SW, 4.5, 1, 9).translate(0, -2.25, 0).rotateY(Math.PI / 2), curtainM, list.length); list.forEach(([x, z], i) => curtain.setMatrixAt(i, mx.makeTranslation(x + (i % 2) * .05, 4.52, z))); curtain.frustumCulled = false; curtain.name = '門簾'; curtain.userData.noAO = true; curtain.renderOrder = 3; root.add(curtain);

  // ---- 地上的霜：平常薄薄一層，開總閥時從儲槽往外整片變白
  const floorM = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .3, color: 0xffffff }), wave = { value: 0 };
  floorM.onBeforeCompile = (sh) => {
    sh.uniforms.wave = wave; sh.uniforms.src = { value: new THREE.Vector2(VALVE.x, VALVE.z) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <project_vertex>', '#include <project_vertex>\nvF=(modelMatrix*vec4(transformed,1.)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vF;uniform float wave;uniform vec2 src;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n=ff(vF*.55)*.62+ff(vF*3.4)*.38; float cr=1.-smoothstep(.0,.05,abs(ff(vF*1.3+4.)-.5));
        float base=smoothstep(.40,.70,n)*.62; float w=smoothstep(wave,wave-3.2,distance(vF,src)+n*2.4)*step(.01,wave);
        vec2 e=smoothstep(vec2(0.),vec2(1.6),vec2(min(vF.x+94.6,-40.6-vF.x),min(vF.y+127.6,-80.4-vF.y)));
        diffuseColor=vec4(mix(vec3(.50,.62,.69),vec3(.60,.74,.82),max(n,w))+cr*.06,max(base,w*.93)*min(e.x,e.y));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.52,.16,cr*.6+n*.4);');
  };
  floorM.customProgramCacheKey = () => 'cold-floor';
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(54, 47.2).rotateX(-Math.PI / 2), floorM); floor.position.set(-67.6, .03, -104); floor.receiveShadow = true; floor.name = '地霜'; floor.renderOrder = 1; root.add(floor);

  // ---- 貼地的冷氣
  const mistM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float t,k;varying vec3 w;${NOISE}void main(){vec2 p=w.xz;float n=ff(p*.19+vec2(t*.045,-t*.03)+ff(p*.33-t*.05)*.9);float a=smoothstep(.42,.78,n+(.5-w.y)*.10);vec2 e=smoothstep(vec2(0.),vec2(2.6),vec2(min(p.x+96.5,-38.-p.x),min(p.y+127.6,-80.4-p.y)));float d=distance(w,cameraPosition);a*=min(e.x,e.y)*smoothstep(.7,4.,d);gl_FragColor=vec4(vec3(.40,.53,.61)*(.7+.5*n),a*.30*k);}` });
  const mist = new THREE.Group(); for (const y of [.14, .36, .64]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(58.6, 47.2).rotateX(-Math.PI / 2), mistM); m.position.set(-67.2, y, -104); m.renderOrder = 2; m.userData.noAO = true; mist.add(m); } mist.name = '冷氣'; root.add(mist);

  // ---- 小冷庫裡的背光霧：開門時從裡面透出來
  const glowM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float t,k;varying vec2 u;varying vec3 w;${NOISE}void main(){float e=smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x)*smoothstep(1.,.7,u.y);float n=ff(w.xy*1.1+vec2(t*.1,-t*.22));gl_FragColor=vec4(vec3(.55,.95,1.25)*e*(.25+n)*k,1.);}` });
  const glow = new THREE.Group(); for (const d of [0, .7, 1.5]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.9), glowM); m.position.set(CELL.door[0], 1.4, CELL.door[1] - .8 - d); m.userData.noAO = true; m.renderOrder = 3; glow.add(m); } glow.name = '冷庫背光'; root.add(glow);

  let open = 0;
  function door(k) { open = k; cellDoor.rotation.y = -k * 1.92; const shut = k < .35, [x, z] = CELL.door; Object.assign(cellBox, shut ? { x0: x - CELL.w / 2, x1: x + CELL.w / 2, z0: z - .22, z1: z + .12 } : { x0: x - CELL.w / 2 - .72, x1: x - CELL.w / 2 + .1, z0: z + .1, z1: z + 2.0 }); glowM.uniforms.k.value = Math.min(1, k * 2.4); }
  // 門片在巷子裡的位置；p 為空就收起來。lie＝倒下的角度
  function carry(p, yaw = 0, lie = 0, stop = false) {
    slab.visible = !!p; const off = !p || !stop; if (off) dead.add(slabBox); else dead.delete(slabBox); slabBox.dead = !root.visible || off;
    if (!p) return; slab.position.copy(p); slab.rotation.set(lie, yaw, 0, 'YXZ'); if (stop) Object.assign(slabBox, { x0: p.x - .16, x1: p.x + .16, z0: p.z - CELL.w / 2, z1: p.z + CELL.w / 2, y0: Math.max(0, p.y - CELL.h / 2), y1: p.y + CELL.h / 2 });
  }
  function visible(on) { root.visible = on; for (const b of boxes) b.dead = !on || dead.has(b); }
  function detailAt(p) { for (const { group, range: [x, z, r] } of sections) group.visible = (p.x - x) ** 2 + (p.z - z) ** 2 < r * r; }
  door(0); carry(null);
  return {
    root, visible, detailAt, feedback() {}, door, carry, pipe, riser, wheel, mg, gun, slab, mats: ice, wave, get open() { return open; },
    step(dt, who, mate, light) { curtainM.uniforms.t.value += dt; mistM.uniforms.t.value += dt; glowM.uniforms.t.value += dt; curtainM.uniforms.who.value.copy(who); if (mate) curtainM.uniforms.mate.value.copy(mate); else curtainM.uniforms.mate.value.y = -99; void light; },
  };
}
