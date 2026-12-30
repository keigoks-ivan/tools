// 士兵身上的立體裝備：防彈背心、彈匣袋、頭盔套件、背包、護膝、槍套……依兵種各一套。
// 尺寸單位是公寸（T 姿勢、面向 +Z、腳底 0），每個零件只跟一根骨頭走；整套合成一塊蒙皮網格，每人只多一次繪製。
import * as THREE from 'three';
import { chunk, sec, flip, shell, front } from '../armor-kit.mjs';

const PI = Math.PI;
const both = (l) => l.flatMap(([x, y, z]) => (x ? [[-x, y, z], [x, y, z]] : [[x, y, z]]));
const back = (l) => l.map(([x, y, z]) => [x, y, -z]);

// 顏色跟著 LOOKS 走（各章會改色）：[硬甲亮度, 布料亮度, 金屬色, 燈的亮度]，在線性空間相乘
const TONE = { trooper: [.36, .66, 0x50555a, .75], sniper: [.36, 1.1, 0x474c50, .8], officer: [.72, .62, 0x8a7440, .7], riot: [.55, .7, 0x565b60, .7], heavy: [.42, .6, 0x5b6168, .7], dog: [1, 1.7, 0x4a4e54, .6], landing: [.36, .66, 0x50555a, .75], worker: [.8, .7, 0x6a6f74, 0], pilot: [.8, .9, 0x7c838a, .7], you: [.8, .9, 0x7c838a, .7] };
export const GEARED = Object.keys(TONE);

function outfit(look, color) {
  const T = TONE[look], parts = [], lin = (h, k) => new THREE.Color(h).multiplyScalar(k);
  const paint = {
    hard: [lin(color.armor, T[0]), .52, .12], soft: [lin(color.cloth, T[1]), .93, 0], dark: [lin(0x15171a, 1), .78, .05], metal: [lin(T[2], 1), .36, .85],
    mark: [look === 'officer' ? lin(0xb99a50, 1) : lin(color.accent, .8), .55, .08], glow: [new THREE.Color(...color.eye).multiplyScalar(T[3]), 1, 2],
  };
  const add = (bone, geo, c, cloth = false) => { if (geo) parts.push({ bone, geo, paint: paint[c], cloth }); };
  const put = (bone, pts, c = 'hard', o = {}) => {
    const k = chunk(pts, { bevel: c === 'soft' ? .12 : .085, round: true, panel: 0, gap: .1, lift: .025, line: .03, bolts: false, ...o });
    add(bone, k.body, c); add(bone, k.groove, 'dark'); add(bone, k.lid, o.lid || c); add(bone, k.bolt, 'metal');
  };
  const box = (bone, x, y, z, w, h, d, c, o = {}) => put(bone, [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((e) => [x + a * w / 2, y + b * h / 2 * (o.taper && b < 0 ? 1 : 1), z + e * d / 2]))), c, o);
  const cyl = (bone, r, r2, len, c, pos, rot = [0, 0, 0], seg = 12) => { const g = new THREE.CylinderGeometry(r2, r, len, seg).toNonIndexed(); g.deleteAttribute('uv'); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...pos)); add(bone, g, c); };
  const hose = (bone, pts, r, c = 'dark') => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 12, r, 6).toNonIndexed(); g.deleteAttribute('uv'); add(bone, g, c); };
  // 平滑曲面：f(u,v) 給位置（公寸），nu×nv 格；thick＝往內再鋪一層背面
  const skin = (bone, f, nu, nv, c, thick = 0, cloth = false) => {
    const P = [], N = [], e = 1e-3, V3 = () => new THREE.Vector3(), at = (u, v) => V3().set(...f(u, v));
    const nrm = (u, v) => { const u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e); const c = at(u1, v).sub(at(u0, v)).cross(at(u, v1).sub(at(u, v0))); return c.lengthSq() > 1e-14 ? c.normalize() : nrm(u, v > .5 ? v - .02 : v + .02); };   // 圓頂頂點收成一點，借旁邊的法線
    const G = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) G.push([at(i / nu, j / nv), nrm(i / nu, j / nv)]);
    const tri = (a, b, d, s) => { for (const k of s > 0 ? [a, b, d] : [a, d, b]) { const [p, n] = G[k]; P.push(p.x + (s < 0 ? n.x * -thick : 0), p.y + (s < 0 ? n.y * -thick : 0), p.z + (s < 0 ? n.z * -thick : 0)); N.push(n.x * s, n.y * s, n.z * s); } };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, q = d + 1; for (const s of thick ? [1, -1] : [1]) { tri(a, b, q, s); tri(a, q, d, s); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); add(bone, g, c, cloth);
  };
  // 綁帶：繞著四肢的橢圓環；axis 'y'＝腿、'x'＝手臂
  const band = (bone, x, y, z, ra, rb, w, c = 'dark', axis = 'y') => { const g = new THREE.CylinderGeometry(1, 1, w, 18, 1, false).toNonIndexed(); g.deleteAttribute('uv'); if (axis === 'x') g.rotateZ(PI / 2).scale(1, ra, rb); else g.scale(ra, 1, rb); g.computeVertexNormals(); g.translate(x, y, z); add(bone, g, c); };
  const C = 'Spine2', M = 'Spine1', H = 'Hips';

  // ---------------------------------------------------------------- 可重複使用的零件
  // 背心：胸板、側板、背板、肩帶
  const vest = (k = 1, c = 'hard') => {
    put(C, both([[.72, 15.0, 1.12], [1.42, 14.3, 1.2], [1.5, 13.0, 1.42], [1.18, 12.2, 1.4], [.66, 14.95, 1.12 + .42 * k], [1.24, 14.2, 1.4 + .42 * k], [1.3, 13.05, 1.52 + .42 * k], [1.02, 12.3, 1.48 + .4 * k]]), c, { panel: .9, gap: .14 });
    put(C, back(both([[.8, 15.1, 1.75], [1.5, 14.4, 1.9], [1.45, 12.4, 1.8], [.72, 15.0, 2.1], [1.32, 14.3, 2.3], [1.25, 12.5, 2.15]])), c, { panel: .9, gap: .14 });
    for (const s of [-1, 1]) {
      put(C, flip(s, [[.62, 15.0, 1.4], [1.12, 15.0, 1.4], [.62, 15.65, .5], [1.12, 15.55, .5], [.62, 15.6, -1.3], [1.12, 15.5, -1.3], [.62, 14.9, 1.55], [1.12, 14.9, 1.55], [.62, 15.85, .5], [1.12, 15.75, .5], [.62, 15.8, -1.5], [1.12, 15.7, -1.5], [.66, 15.0, -2.05], [1.12, 14.9, -2.05]]), 'soft');
      put(M, flip(s, shell([[1.1, 13.5], [-1.4, 13.6], [-1.5, 12.0], [1.0, 11.9]], 1.55, 1.98, .86)), 'soft', { panel: .8 });
    }
  };
  // 彈匣袋：蓋子、束帶、露出的彈匣底
  const mags = (n, y = 11.75, z = 1.55) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .78; put(M, [...sec(y - .72, x - .33, x + .33, z - .05, z + .38, .05), ...sec(y + .5, x - .33, x + .33, z - .02, z + .4, .05)], 'soft'); box(M, x, y + .62, z + .18, .5, .42, .26, 'metal'); box(M, x, y + .1, z + .42, .7, .13, .06, 'dark'); box(M, x, y - .38, z + .4, .3, .1, .06, 'mark'); } };
  const belt = () => { put(H, [...sec(10.35, -1.86, 1.86, -1.5, 1.45, .6), ...sec(10.85, -1.9, 1.9, -1.5, 1.42, .6)], 'soft', { bevel: .05 }); box(H, 0, 10.6, 1.52, .7, .5, .16, 'metal'); for (const [x, z, w] of [[1.95, .3, .5], [-1.95, .1, .5], [1.7, -1.2, .6], [-1.6, -1.25, .6]]) box(H, x, 10.35, z, w, .95, .7, 'soft', { bevel: .08 }); };
  const pads = (big = 0, c = 'hard') => { for (const [n, s] of [['Left', 1], ['Right', -1]]) {
    // 護膝、小腿前甲
    put(n + 'Leg', flip(s, front([[.62, 6.35], [1.36, 6.35], [1.5, 5.7], [1.25, 5.0], [.75, 5.0], [.48, 5.7]], 1.0, 1.62 + big * .15, .68)), c, { panel: .3, gap: .08 });
    put(n + 'Leg', flip(s, front([[.66, 4.8], [1.32, 4.8], [1.42, 3.4], [1.2, 1.9], [.78, 1.9], [.56, 3.4]], .5, 1.02 + big * .2, .72)), c, { panel: .6 });
    band(n + 'Leg', s * .99, 5.15, .0, .74, .86, .2); band(n + 'Leg', s * .99, 2.4, -.25, .66, .72, .2);
    // 靴子包覆、鞋帶蓋
    put(n + 'Foot', flip(s, [...sec(.55, .52, 1.46, -1.1, .9, .2), ...sec(1.75, .56, 1.42, -.95, .55, .2)]), 'dark', { bevel: .08 });
    put(n + 'Foot', flip(s, front([[.72, 1.7], [1.24, 1.7], [1.36, .8], [.62, .8]], .5, 1.05, .8)), c);
  } };
  const shoulder = (n, k = 1, c = 'hard', m = true) => { const s = n === 'Left' ? 1 : -1; const y = (v) => 14.8 + (v - 14.8) * k;
    // T 姿勢手臂朝外：上臂外側＝上方
    put(n + 'Arm', flip(s, [[2.0, y(15.75), -1.35], [2.0, y(15.75), .3], [3.55, y(15.6), -1.25], [3.55, y(15.6), .15], [2.2, y(16.0), -1.05], [2.2, y(16.0), 0], [3.3, y(15.88), -1.0], [3.3, y(15.88), -.1], [2.1, 14.9, .5], [3.4, 14.95, .38], [2.1, 14.9, -1.65], [3.4, 14.95, -1.55]]), c, { panel: .7, gap: .12 });
    if (m) put(n + 'Arm', flip(s, [[2.5, y(15.98), -.9], [2.75, y(15.96), -.9], [2.5, y(15.98), -.2], [2.75, y(15.96), -.2], [2.5, y(16.04), -.9], [2.75, y(16.02), -.9], [2.5, y(16.04), -.2], [2.75, y(16.02), -.2]]), 'mark', { bevel: .015 }); };
  const bracer = (n, c = 'hard') => { const s = n === 'Left' ? 1 : -1; put(n + 'ForeArm', flip(s, [[4.75, 15.1, -1.3], [4.75, 15.1, .1], [6.4, 15.1, -1.2], [6.4, 15.1, 0], [4.9, 15.62, -1.0], [4.9, 15.62, -.2], [6.2, 15.5, -.95], [6.2, 15.5, -.25]]), c, { panel: .5 }); band(n + 'ForeArm', s * 5.0, 14.8, -.62, .72, .74, .2, 'dark', 'x'); band(n + 'ForeArm', s * 6.15, 14.8, -.62, .66, .68, .2, 'dark', 'x'); };
  const gloves = () => { for (const [n, s] of [['Left', 1], ['Right', -1]]) put(n + 'Hand', flip(s, [[6.95, 15.05, -1.0], [6.95, 15.05, -.15], [7.75, 15.05, -1.05], [7.75, 15.05, -.1], [7.05, 15.3, -.9], [7.05, 15.3, -.25], [7.65, 15.25, -.95], [7.65, 15.25, -.2]]), 'dark', { bevel: .05 }); };
  const holster = (n) => { const s = n === 'Left' ? 1 : -1; put(n + 'UpLeg', flip(s, [...sec(7.0, 1.98, 2.45, -.5, .35, .08), ...sec(9.0, 1.95, 2.5, -.65, .55, .08)]), 'dark'); put(n + 'UpLeg', flip(s, [...sec(8.7, 2.06, 2.4, -.35, .15, .06), ...sec(9.5, 2.06, 2.4, -.75, -.25, .06)]), 'metal'); band(n + 'UpLeg', s * 1.08, 8.4, .15, 1.0, 1.2, .24, 'soft'); };
  const radio = (s = 1) => { box(C, s * 1.05, 13.95, 1.98, .5, .85, .3, 'dark'); cyl(C, .05, .035, 2.6, 'dark', [s * 1.24, 15.5, 1.7], [-.18, 0, -s * .12], 6); box(C, s * 1.05, 14.2, 2.15, .3, .16, .04, 'glow'); hose(C, [[s * .9, 14.3, 2.0], [s * .55, 15.0, 1.7], [s * .5, 15.7, 1.0], [s * .8, 16.4, .1]], .05); };
  const pack = (w = 1.25, h = 2.6, d = .95, y = 13.6) => { put(C, back(both([[w, y + h / 2, 2.1], [w, y - h / 2, 2.05], [w * .86, y + h / 2 + .2, 2.35], [w * .92, y + h * .3, 2.1 + d], [w, y - h * .35, 2.15 + d], [w * .8, y - h / 2 - .1, 2.2]])), 'soft', { panel: 1.2, gap: .2 }); box(C, 0, y + .35, -2.2 - d, w * 1.2, .9, .35, 'hard', { panel: .4 }); for (const s of [-1, 1]) { cyl(C, .28, .28, 1.5, 'metal', [s * (w + .3), y - .35, -2.55]); cyl(C, .17, .2, .22, 'dark', [s * (w + .3), y + .5, -2.55]); } };
  // 頭盔：殼、側軌、耳罩、後頸護片；不擋面罩
  const helmet = (c = 'hard', o = {}) => {
    // 圓頂：前緣高、耳側包到耳罩上緣、後腦往下收
    const rim = (a) => { const z = Math.cos(a); return z > .35 ? 17.42 : z > -.2 ? 17.42 - .42 * (.35 - z) / .55 : 17.0 - .55 * Math.min(1, (-.2 - z) / .5); };
    skin('Head', (u, v) => { const a = u * PI * 2, w = 1 - v, y0 = rim(a), h = Math.min(1, w * 1.02), q = Math.sin(Math.min(1, h) * PI / 2), y = 18.78 - (18.78 - y0) * (1 - Math.cos(Math.min(1, h) * PI / 2)), c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.max(Math.abs(s) ** 1.25 + Math.abs(c) ** 1.25, .8) ** .28; return [s * 1.2 * q ** .82 * sq, y - .10 * Math.abs(s) * h, -.28 + c * (c > 0 ? 1.44 : 1.46) * q ** .82 * sq]; }, 30, 12, c, .1);
    // 額前護板、頂脊、側面蓋板
    put('Head', both([[.52, 17.6, 1.02], [.5, 18.1, .78], [.44, 17.62, 1.24], [.4, 18.12, .98], [.3, 18.42, .5], [.34, 18.5, .62]]), 'dark', { bevel: .05 });
    put('Head', both([[.17, 18.7, .5], [.17, 18.74, -1.0], [.13, 18.9, .35], [.13, 18.92, -.9], [.17, 18.3, -1.5]]), c, { bevel: .05 });
    for (const s of [-1, 1]) {
      // 側板從太陽穴一路包到下頷，後緣接到頸甲：整頂是封閉的，不是一頂帽子
      put('Head', flip(s, [[1.02, 17.95, .55], [1.0, 17.9, -1.25], [1.3, 17.7, .35], [1.3, 17.65, -1.0], [1.28, 16.7, .55], [1.3, 16.5, -.9], [1.0, 16.6, .85], [.98, 16.2, -1.35], [1.08, 15.95, .15], [.9, 15.95, .5], [.98, 17.4, .95]]), c, { bevel: .1, panel: .6, gap: .12 });
      put('Head', flip(s, [[.98, 16.65, .8], [.62, 15.98, 1.28], [.9, 15.9, .45], [.55, 15.7, .9], [1.1, 16.5, .55], [.7, 16.25, 1.36]]), 'dark', { bevel: .05 });
      put('Head', flip(s, [[1.28, 17.35, -.75], [1.28, 17.35, .05], [1.26, 16.75, -.65], [1.26, 16.75, .1], [1.42, 17.22, -.6], [1.42, 17.22, -.1], [1.4, 16.88, -.5], [1.4, 16.88, 0]]), 'metal', { bevel: .04 });
    }
    // 額頭的感測橫條（取代帽簷）、後頸疊片
{ const bar = (u, v) => { const a = (u - .5) * 2.0, c = Math.cos(a), n = Math.sin(a), q = 1 / Math.max(Math.abs(n) ** 1.25 + Math.abs(c) ** 1.25, .8) ** .28, k = 1.05 + .03 * Math.sin(v * PI); return [n * 1.2 * q * k, 17.40 + .32 * v, -.28 + c * 1.44 * q * k]; };
      skin('Head', bar, 20, 5, 'dark', .1);
      for (const u of [.27, .37, .63, .73]) { const [x, y, z] = bar(u, .5); cyl('Head', .055, .055, .05, 'glow', [x, y, z], [PI / 2, 0, 0], 8); } }
    skin('Head', (u, v) => { const a = PI + (u - .5) * 2.5, k = 1.0 + .10 * Math.sin(v * PI) + .03 * v; return [Math.sin(a) * 1.16 * k, 17.15 - 1.35 * v, -.34 + Math.cos(a) * 1.42 * k]; }, 18, 4, 'dark', .08);
    for (let i = 0; i < 2; i++) put('Head', back(both([[.86 - i * .06, 16.75 - i * .42, 1.5], [.8 - i * .06, 16.32 - i * .42, 1.5], [.8 - i * .06, 16.75 - i * .42, 2.0], [.72 - i * .06, 16.32 - i * .42, 2.06]])), i % 2 ? 'dark' : c, { bevel: .05 });
    if (o.lamp !== 0) { cyl('Head', .13, .16, .55, 'metal', [-1.24, 17.8, .25], [PI / 2, 0, 0], 10); cyl('Head', .1, .1, .04, 'glow', [-1.24, 17.8, .55], [PI / 2, 0, 0], 10); }
    if (o.nvg) { box('Head', 0, 18.3, .95, .5, .5, .3, 'metal'); for (const s of [-1, 1]) { cyl('Head', .2, .23, .7, 'dark', [s * .3, 18.62, 1.12], [PI / 2 - .5, 0, 0], 12); cyl('Head', .16, .16, .05, 'metal', [s * .3, 18.79, 1.42], [PI / 2 - .5, 0, 0], 12); } }
  };

  // ---------------------------------------------------------------- 各兵種
  if (look === 'landing') {
    // 回憶篇的登陸部隊：輕裝、背包小、頭燈，跟敵軍的輪廓分得開
    helmet('hard'); vest(.8); mags(2); belt(); radio(1); pack(1.0, 1.9, .6, 13.7); shoulder('Left', 1, 'soft'); pads(0, 'soft'); gloves();
  } else if (look === 'worker') {
    helmet('hard', { lamp: 1 }); belt(); gloves();
  } else if (look === 'riot') {
    // 持盾：高領、厚肩、前臂大甲，沒有披風
    helmet('hard'); vest(1.4); belt(); pads(1); shoulder('Left', 1.3); shoulder('Right', 1.15); bracer('Left'); bracer('Right'); gloves(); holster('Right'); mags(2);
    put(C, both([[.9, 15.4, 1.2], [1.35, 15.9, .3], [1.2, 16.3, -1.0], [.75, 15.2, 1.6], [1.6, 15.8, .3], [1.45, 16.3, -1.2]]), 'dark', { bevel: .06 });
  } else if (look === 'trooper') {
    helmet('hard', { nvg: true }); vest(); mags(3); belt(); radio(1); pack(); pads(); shoulder('Left'); shoulder('Right'); bracer('Left'); gloves(); holster('Right');
    box(C, -.95, 14.1, 1.95, .62, .42, .12, 'mark'); box(C, 0, 12.9, 2.02, 1.4, .5, .16, 'soft');
  } else if (look === 'sniper') {
    // 斗篷兜帽、撕裂的偽裝條、單眼測距鏡
    skin('Head', (u, v) => { const a = (u - .5) * PI * 1.62 + PI, h = v, q = Math.sin(Math.min(1, .12 + h * .88) * PI / 2) ** .8, f = Math.sin(a * 9 + v * 4) * .035 * v; return [Math.sin(a) * (1.3 + f) * q, 18.95 - 3.1 * h ** 1.6 + .1 * Math.sin(a * 3), -.35 + Math.cos(a) * (1.55 + f) * q]; }, 34, 12, 'soft', .09);
    cyl('Head', .3, .34, .75, 'dark', [-.45, 17.0, 1.35], [PI / 2, 0, 0], 14); cyl('Head', .23, .23, .06, 'glow', [-.45, 17.0, 1.74], [PI / 2, 0, 0], 14); box('Head', -.75, 17.35, .95, .5, .2, .6, 'metal');
    // 斗篷：從頸圍披到胸口，直褶、下襬參差
    const cape = (u, v) => { const a = u * PI * 2, s = Math.sin(a), c = Math.cos(a), k = v ** .75, fold = .11 * Math.sin(a * 13 + v * 1.5) * v + .06 * Math.sin(a * 29) * v, hem = .55 * Math.abs(Math.sin(a * 5.5)) + .3 * Math.abs(Math.sin(a * 11 + 1)); return [s * (.95 + 1.5 * k + fold), 16.15 - .55 * k - (2.3 + hem) * v * v - .35 * v, -.55 + c * (.95 + (c > 0 ? 1.55 : 1.75) * k + fold)]; };
    skin(C, cape, 64, 10, 'soft', .08, true);
    let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 2, f = Math.sin(a), g = Math.cos(a), x = f * 2.3, z = -.5 + g * 2.3, L = .7 + rnd() * 1.3, w = .1 + rnd() * .08, y = 14.2 + rnd() * .6;
      put(C, [[x - g * w, y, z + f * w], [x + g * w, y, z - f * w], [x * 1.05 - g * w * .7, y - L, z * 1.03 + f * w * .7], [x * 1.05 + g * w * .4, y - L * .9, z * 1.03 - f * w * .4], [x * 1.05, y - .1, z * 1.05]], i % 4 ? 'soft' : 'hard', { bevel: .02 }); }
    mags(2); belt(); pads(); holster('Right'); bracer('Left'); bracer('Right'); gloves(); cyl(C, .4, .4, 2.9, 'soft', [0, 12.35, -2.75], [0, 0, PI / 2], 12); for (const x of [-.9, .9]) cyl(C, .43, .43, .18, 'dark', [x, 12.35, -2.75], [0, 0, PI / 2], 12);
  } else if (look === 'officer') {
    helmet('hard', { lamp: 0 });
    // 冠飾、單肩披風、金邊、長衣擺
    put('Head', both([[.08, 18.7, .75], [.08, 18.75, -1.2], [.05, 19.15, -.1], [.05, 19.05, -1.7], [.07, 18.2, -1.72]]), 'mark', { bevel: .03 });
    vest(1); belt(); radio(-1); pads(0); shoulder('Right', 1.05); bracer('Left'); bracer('Right'); gloves(); holster('Right'); mags(2);
    const drape = (u, v) => { const a = -.30 + u * 3.95, s = Math.sin(a), c = Math.cos(a), k = Math.min(1, v * 2.6) ** .7, q = Math.max(0, Math.min(1, (u - .20) / .30)), far = .06 + .94 * q * q * (3 - 2 * q), fold = ((.03 + .17 * v) * Math.sin(u * 40) + .06 * Math.sin(u * 17 + 1)) * (.25 + .75 * far); return [.35 + s * (.55 + 1.62 * k + fold * .5), 15.95 - .5 * k - v * v * 5.6 * far - v * .5, -.5 + c * (.7 + 1.55 * k + fold)]; };
    skin(C, drape, 60, 16, 'soft', .07, true);
    skin(C, (u, v) => { const p = drape(u, .985 + v * .045); return [p[0] * 1.004, p[1], p[2] * 1.004]; }, 60, 1, 'mark', .09, true);
    cyl(C, .3, .3, .2, 'mark', [.35, 15.05, 1.72], [PI / 2, 0, 0], 16);
    for (const [n, s] of [['Left', 1], ['Right', -1]]) put(n + 'UpLeg', flip(s, shell([[1.0, 10.3], [-1.2, 10.3], [-1.5, 6.6], [.7, 6.9]], 1.95, 2.28, .92)), 'soft', { panel: 1.5 });
  } else if (look === 'heavy') {
    helmet('hard');
    put('Head', both([[.85, 16.7, .95], [1.05, 16.9, .2], [.5, 16.0, 1.25], [.8, 15.9, .5], [.4, 16.45, 1.45]]), 'hard', { bevel: .05 });
    vest(1.9); put(C, both([[1.0, 15.2, 1.75], [.5, 15.5, 1.7], [1.6, 15.9, .4], [1.5, 16.5, -.6], [.95, 14.7, 2.05], [1.85, 15.8, .4], [1.7, 16.5, -.7], [1.3, 16.4, -1.7], [1.55, 15.4, -1.7]]).filter((p) => p[1] < 16.55), 'hard', { bevel: .06 });
    put(M, front([[-1.35, 12.2], [1.35, 12.2], [1.2, 10.9], [.5, 10.3], [-.5, 10.3], [-1.2, 10.9]], 1.4, 2.15, .8), 'hard', { panel: .8 });
    belt(); pads(1); shoulder('Left', 1.28); shoulder('Right', 1.28); bracer('Left'); bracer('Right'); gloves();
    for (const [n, s] of [['Left', 1], ['Right', -1]]) { put(n + 'UpLeg', flip(s, shell([[1.2, 9.9], [-1.0, 9.9], [-1.1, 7.6], [.2, 6.9], [1.1, 7.6]], 1.9, 2.5, .8)), 'hard', { panel: 1 }); put(n + 'UpLeg', flip(s, front([[.4, 9.4], [1.8, 9.4], [1.7, 7.2], [.7, 7.2]], 1.35, 1.9, .82)), 'hard', { panel: .8 }); }
    // 背上的彈鼓、供彈軟管、散熱片
    cyl(C, 1.35, 1.35, 1.0, 'hard', [0, 13.6, -2.85], [PI / 2, 0, 0], 20); cyl(C, 1.0, 1.0, 1.1, 'dark', [0, 13.6, -2.85], [PI / 2, 0, 0], 20); cyl(C, .45, .45, 1.2, 'metal', [0, 13.6, -2.85], [PI / 2, 0, 0], 8);
    for (const s of [-1, 1]) { box(C, s * 1.65, 13.6, -2.6, .5, 2.4, .8, 'metal', { panel: .8 }); box(C, s * 1.65, 14.95, -2.6, .3, .2, .5, 'glow'); }
    hose(C, [[-1.1, 13.0, -3.0], [-2.0, 12.4, -2.4], [-2.35, 12.0, -1.0], [-2.1, 12.0, .6]], .2, 'metal');
    box(C, 0, 14.35, 2.42, 1.3, .16, .08, 'mark');
  } else if (look === 'dog') {
    vest(.9); mags(3); belt(); radio(-1); pads(); shoulder('Left', .95); shoulder('Right', 1.2);   // 背上留給紅圍巾，不背包
    for (const s of [-1, 1]) cyl(C, .26, .26, 1.7, 'metal', [s * .95, 12.7, -2.35], [0, 0, 0]);
    bracer('Left'); bracer('Right'); gloves(); holster('Right');
    helmet('hard', { nvg: true, lamp: 0 });
  } else {
    // 飛行員：輕背帶、胸前接頭、維生背包、氧氣管
    for (const s of [-1, 1]) { put(C, flip(s, [[.7, 15.3, 1.2], [1.15, 15.3, 1.15], [.35, 12.7, 1.62], [.8, 12.6, 1.6], [.7, 15.3, 1.4], [1.15, 15.3, 1.35], [.35, 12.7, 1.82], [.8, 12.6, 1.8]]), 'soft'); box(C, s * .78, 14.2, 1.72, .5, .3, .12, 'metal'); }
    cyl(C, .42, .42, .2, 'metal', [0, 13.2, 1.8], [PI / 2, 0, 0], 16); cyl(C, .26, .26, .26, 'mark', [0, 13.2, 1.8], [PI / 2, 0, 0], 8);
    put(C, back(both([[1.0, 15.0, 1.95], [1.15, 13.0, 1.95], [.8, 14.8, 2.75], [.95, 13.1, 2.7]])), 'hard', { panel: .8 }); box(C, 0, 14.4, -2.8, .8, .14, .08, 'glow');
    hose(C, [[.4, 13.2, 1.8], [1.3, 12.7, 1.7], [1.95, 13.0, .2], [1.5, 13.6, -1.9]], .1); belt(); pads(0); shoulder('Left', .92); shoulder('Right', .92); bracer('Left'); gloves(); holster('Right');
  }
  return parts;
}

// 合成蒙皮網格：頂點先回到骨頭座標，再換到身體網格的綁定座標
//   rest＝T 姿勢各骨頭的世界矩陣（公尺）、body＝身體的 SkinnedMesh
export function buildGear(look, rest, body, color) {
  const parts = outfit(look, color), bones = body.skeleton.bones, count = parts.reduce((n, p) => n + p.geo.attributes.position.count, 0);
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), fin = new Float32Array(count * 3), idx = new Uint16Array(count * 4), wgt = new Float32Array(count * 4);
  const v = new THREE.Vector3(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), C = new THREE.Color(), toBind = new THREE.Matrix4().copy(body.bindMatrix).invert();
  let k = 0;
  for (const { bone, geo, cloth, paint: [c, rough, metal] } of parts) {
    const i = bones.findIndex((b) => b.name.endsWith(bone) && !b.name.endsWith('Fore' + bone)); if (i < 0) throw new Error('士兵沒有這根骨頭：' + bone);
    M.copy(toBind).multiply(new THREE.Matrix4().copy(body.skeleton.boneInverses[i]).invert()).multiply(new THREE.Matrix4().copy(rest.get(bones[i].name)).invert()).multiply(new THREE.Matrix4().makeScale(.1, .1, .1));
    N.getNormalMatrix(M); unit.value = .1 / Math.hypot(M.elements[0], M.elements[1], M.elements[2]);
    C.copy(c);
    const p = geo.attributes.position, n = geo.attributes.normal, e = geo.userData.edge;
    for (let j = 0; j < p.count; j++, k++) {
      const ny = n.getY(j), up = metal > 1 ? 1 : .80 + .20 * Math.max(0, ny) - .14 * Math.max(0, -ny);   // 朝下的面先壓暗一點，層次才出得來
      v.fromBufferAttribute(p, j).applyMatrix4(M).toArray(pos, k * 3); v.fromBufferAttribute(n, j).applyMatrix3(N).normalize().toArray(nor, k * 3);
      col[k * 3] = C.r * up; col[k * 3 + 1] = C.g * up; col[k * 3 + 2] = C.b * up; fin[k * 3] = rough; fin[k * 3 + 1] = metal; fin[k * 3 + 2] = e ? e[j] : 0;
      if (!cloth) { idx[k * 4] = i; wgt[k * 4] = 1; continue; }
      // 布：越往下越跟著披風的兩根骨頭走；胸前那片貼身，不往身體裡擺
      const y = p.getY(j), hang = p.getZ(j) > .2 ? .22 : 1, a = hang * THREE.MathUtils.smoothstep(14.9 - y, 0, 1.6), b = a * THREE.MathUtils.smoothstep(12.9 - y, 0, 1.8);
      idx[k * 4] = i; wgt[k * 4] = 1 - a; idx[k * 4 + 1] = bones.length; wgt[k * 4 + 1] = a - b; idx[k * 4 + 2] = bones.length + 1; wgt[k * 4 + 2] = b;
    }
    geo.dispose();
  }
  const g = new THREE.BufferGeometry();
  if (parts.some((p) => p.cloth)) {
    // 披風骨頭：軸向跟人物座標一致，掛在上胸下面
    const at = (y, z) => new THREE.Matrix4().makeTranslation(0, y, z), i = bones.findIndex((b) => b.name.endsWith('Spine2')), chest = new THREE.Matrix4().copy(rest.get(bones[i].name)).invert();
    const K = new THREE.Matrix4().copy(body.skeleton.boneInverses[i]).invert().multiply(chest), top = at(1.53, -.17), low = at(1.27, -.24);
    g.userData.cloth = { top: chest.clone().multiply(top), low: top.clone().invert().multiply(low), inv: [K.clone().multiply(top).invert(), K.clone().multiply(low).invert()] };
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('fin', new THREE.BufferAttribute(fin, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));
  return g;
}

// 每個人自己的披風骨頭與擺動。速度、轉身、起伏帶著布走，下半截慢半拍
export class Cloth {
  constructor(gear, chest) {
    const { top, low, inv } = gear.geometry.userData.cloth, S = gear.skeleton;
    this.a = new THREE.Bone(); this.b = new THREE.Bone(); this.a.name = 'CapeTop'; this.b.name = 'CapeLow';
    top.decompose(this.a.position, this.a.quaternion, this.a.scale); low.decompose(this.b.position, this.b.quaternion, this.b.scale);
    this.q0 = this.a.quaternion.clone(); chest.add(this.a); this.a.add(this.b); this.x = [0, 0, 0, 0]; this.v = [0, 0, 0, 0]; this.t = Math.random() * 9;
    gear.bind(new THREE.Skeleton([...S.bones, this.a, this.b], [...S.boneInverses, ...inv]), gear.bindMatrix); this.skeleton = gear.skeleton;
  }
  // fwd、side＝身體座標的速度（m/s），turn＝轉身角速度，lean＝上身前傾
  step(dt, fwd, side, turn, lean) {
    this.t += dt * (1 + Math.abs(fwd) * .9); const go = Math.min(1, Math.hypot(fwd, side) / 4), wave = Math.sin(this.t * 3.1), x = this.x, v = this.v;
    const back = Math.max(-.04, Math.min(.62, fwd * .115 - lean * .4)) + go * .10 * wave + .02 * Math.sin(this.t * .9), roll = Math.max(-.35, Math.min(.35, -side * .07 - turn * .07)) + go * .05 * Math.sin(this.t * 2.3);
    const goal = [back, roll, back * .3 + go * .16 * Math.sin(this.t * 3.1 - 1.3), roll * .7], h = Math.min(dt, .033);
    for (let i = 0; i < 4; i++) { const k = i < 2 ? 70 : 42; v[i] += ((goal[i] - x[i]) * k - v[i] * (i < 2 ? 9 : 5.5)) * h; x[i] = Math.max(i % 2 ? -.6 : -.06, Math.min(1.2, x[i] + v[i] * h)); }
    _e.set(x[0], 0, x[1]); this.a.quaternion.copy(this.q0).multiply(_r.setFromEuler(_e)); _e.set(x[2], 0, x[3]); this.b.quaternion.setFromEuler(_e);
  }
  dispose() { this.skeleton.dispose(); }
}
const _e = new THREE.Euler(), _r = new THREE.Quaternion();
let shared;
const unit = { value: 1 };   // 網格座標一單位是幾公尺
// 一支材質給所有兵種：布料織紋、硬甲刮痕、倒角露底色都在著色器裡算，不用貼圖
export function gearMaterial() {
  if (shared) return shared;
  shared = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.25 });
  shared.name = '士兵裝備';
  shared.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 fin; varying vec3 vFin; varying vec3 vGp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = fin; vGp = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFin; varying vec3 vGp; uniform float gearUnit;
        float gH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float gN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
          return mix(mix(mix(gH(i), gH(i + vec3(1,0,0)), f.x), mix(gH(i + vec3(0,1,0)), gH(i + vec3(1,1,0)), f.x), f.y), mix(mix(gH(i + vec3(0,0,1)), gH(i + vec3(1,0,1)), f.x), mix(gH(i + vec3(0,1,1)), gH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gs = gearUnit, cloth = smoothstep(.85, .92, vFin.x), big = gN(vGp * gs * 9.), fine = gN(vGp * gs * 70.);
        vec3 wq = vGp * gs * 1400.; float wf = 1. - smoothstep(.3, .9, max(fwidth(wq.x), fwidth(wq.y)));
        float weave = sin(wq.x) * sin(wq.y) * sin(wq.z + 1.) * wf * cloth;
        if (vFin.y < 1.5) {
          float blot = smoothstep(.5, .54, gN(vGp * gs * 16.) * .7 + gN(vGp * gs * 41. + 7.) * .3) * step(.03, dot(diffuseColor.rgb, vec3(.33))) * step(dot(diffuseColor.rgb, vec3(.33)), .4);
          diffuseColor.rgb *= 1. - .34 * blot * (1. - step(.5, vFin.y));
          diffuseColor.rgb *= .84 + .30 * big + .10 * (fine - .5) + weave * .16;
          float worn = (1. - cloth) * smoothstep(.45, .85, vFin.z * (.45 + .75 * big) + fine * .22);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.9 + .035, worn * .75);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vFin.x + (big - .5) * .16 - (1. - cloth) * vFin.z * .15, .15, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = min(1., vFin.y);')
      .replace('#include <lights_physical_fragment>', 'if (vFin.y > 1.5) { totalEmissiveRadiance += vColor.rgb; diffuseColor.rgb = vec3(0.); metalnessFactor = 0.; }\n#include <lights_physical_fragment>');
    sh.uniforms.gearUnit = unit;
  };
  shared.customProgramCacheKey = () => 'soldier-gear-1';
  return shared;
}
