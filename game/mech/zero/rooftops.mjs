// 屋頂狙擊點：外牆的黃色爬梯，按 E 爬上去、再按 E 滑下來；屋頂有女兒牆、沙包和機具當掩護，走到邊緣不會掉下去。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { dressRoof } from '../tower.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep;
// foe：敵方狙擊手的屋頂，沒有爬梯；ch：哪幾章用；at：爬梯在牆上的位置；out：牆面朝外；h：屋頂高；off：爬梯離牆多遠（避開陽台）；
// area：上去後能走的範圍 [x0,x1,z0,z1]；view：上去後面向哪一點；nest：狙擊平台 [x,z,沿哪個軸,哪一端不堆沙包]
export const ROOFS = {
  zero: [
    { id: 'gate', ch: [2], at: [-42.9, -34], out: [0, -1], h: 15, off: .3, low: true, step: 1.45, deep: 1.2, area: [-60, -36, -34, -8], view: [-18, 0, -46], nest: [[-45.7, -33.8, 'x', 1]], house: [-59.6, -36.4, -33.6, -8.4] },
    { id: 'street', foe: true, ch: [2], at: [-4.6, -48], out: [0, 1], h: 16, off: 1.1, area: [-5.7, 9.9, -58, -48], view: [12, 0, -30], nest: [[-1.5, -48.2, 'x'], [7.1, -48.2, 'x']], close: ['z0'] },
    { id: 'ward', ch: [3], at: [-39.2, -8], out: [0, 1], h: 15, off: .3, area: [-60, -36, -34, -8], view: [-47, 0, 2], nest: [[-47.8, -8.2, 'x']], house: [-59.6, -36.4, -33.6, -8.4] },
    { id: 'yard', ch: [4], at: [14, 7.95], out: [1, 0], h: 12, off: .3, area: [6, 14, -3, 14], view: [30, 0, 10], nest: [[13.8, 4.1, 'z']], close: ['z0'] },
  ],
  lastline: [{ id: 'tower', ch: [1], at: [-160, -89.95], out: [0, -1], h: 7.2, off: .07, area: [-161.7, -158.3, -89.7, -86.3], view: [-181, 0, -112], rail: .1, built: true }],
};
export const STEP = 1, DECK = 2.2, PARAPET = .98, EDGE = .36, SPEED = { climb: 6.4, slide: 13, over: .5 };

// 爬梯底下站的位置、屋頂上落腳的位置
export function spots(r) {
  const [x, z] = r.at, [ox, oz] = r.out, d = r.off + .42, i = (r.rail ?? EDGE) + .62;
  return { foot: V(x + ox * d, 0, z + oz * d), top: V(x - ox * i, r.h, z - oz * i) };
}
// 上去或下來走到第 t 秒的位置：貼著梯子直線升降，翻過女兒牆，落在屋頂上；回傳 { p, k（0 地面～1 屋頂）, done }
export function ride(r, up, t) {
  const { foot, top } = spots(r), lift = r.h + .12, run = lift / (up ? SPEED.climb : SPEED.slide), all = run + SPEED.over, s = up ? t : all - t, p = V();
  if (s < run) { const k = clamp(s / run, 0, 1), e = up ? k : k * k * (3 - 2 * k) * .35 + k * .65; p.copy(foot); p.y = lift * e; }
  else { const k = clamp((s - run) / SPEED.over, 0, 1), e = ss(k, 0, 1), rail = (r.rail === undefined ? PARAPET : 1.05) + .06; p.lerpVectors(foot, top, ss(k, .18, 1)); p.y = lerp3(lift, r.h + rail, r.h, e); }
  return { p, k: clamp(p.y / r.h, 0, 1), over: s >= run, done: t >= all, all };
}
function lerp3(a, b, c, k) { return k < .5 ? a + (b - a) * ss(k, 0, .5) : b + (c - b) * ss(k, .5, 1); }
// 留在屋頂範圍裡：碰到女兒牆就停
export function hold(r, p, rad = .34) {
  const m = (r.rail ?? EDGE) + rad, [x0, x1, z0, z1] = r.area, x = clamp(p.x, x0 + m, x1 - m), z = clamp(p.z, z0 + m, z1 - m), hit = x !== p.x || z !== p.z; p.x = x; p.z = z; return hit;
}
export const onRoof = (r, p) => p.y > r.h - .6 && p.x > r.area[0] - .5 && p.x < r.area[1] + .5 && p.z > r.area[2] - .5 && p.z < r.area[3] + .5;

const YEL = [.92, .62, .06], STEEL = [.42, .45, .46], PALE = [.62, .63, .60], SAND = [.62, .55, .42];
function ladder(b, r) {
  const [x, z] = r.at, [ox, oz] = r.out, sx = oz ? 1 : 0, sz = ox ? 1 : 0, bar = (mat, a, d, y0, y1, w, t, tint) => { const cx = x + sx * a + ox * d, cz = z + sz * a + oz * d; b.deco(mat, cx - (sx ? w : t), cx + (sx ? w : t), y0, y1, cz - (sz ? w : t), cz + (sz ? w : t), { tint, shade: () => 1 }); };
  const top = r.h + (r.low ? 1.22 : 1.55), cage = r.low ? -.35 : 1;   // low：扶手和護籠壓到牆頂，不擋射界
  for (const s of [-1, 1]) {
    bar('landmarkPaint', s * .25, r.off, .12, top, .024, .034, YEL);
    for (let y = 1.1; y < r.h; y += 2.6) bar('metal', s * .25, r.off / 2, y - .02, y + .02, .02, r.off / 2, STEEL);   // 固定在牆上的支架
    bar('landmarkPaint', s * .25, r.off / 2 - .32, top - .05, top, .024, r.off / 2 + .34, YEL); bar('landmarkPaint', s * .25, -.62, r.h, top, .024, .024, YEL);   // 上緣扶手彎進屋頂
  }
  const round = new THREE.CylinderGeometry(.0155, .0155, .5, 10).rotateZ(Math.PI / 2); for (let y = .4; y < top - .3; y += .3) b.mesh('landmarkPaint', round, x + ox * r.off, y, z + oz * r.off, ox ? Math.PI / 2 : 0, { tint: y < 2.2 ? YEL : [.74, .55, .14], shade: () => 1 }); round.dispose();
  // 護籠：二樓以上才有，前面留給人爬
  for (let y = 3.2; y < r.h + cage; y += 1.3) { bar('metal', 0, r.off + .74, y - .022, y + .022, .22, .012, STEEL); for (const s of [-1, 1]) { bar('metal', s * .36, r.off + .37, y - .022, y + .022, .012, .37, STEEL); bar('metal', s * .30, r.off + .02, y - .022, y + .022, .07, .012, STEEL); bar('metal', s * .29, r.off + .74, y - .022, y + .022, .07, .012, STEEL); } }
  for (const [a, d] of [[-.2, .74], [.2, .74], [-.36, .4], [.36, .4]]) bar('metal', a, r.off + d, 3.2, r.h + cage - .1, .012, .012, STEEL);
}
function dressTop(b, r, box, models, bags) {
  const [x0, x1, z0, z1] = r.area, h = r.h, F = r.view, solidBox = (a, c, d, e, f, g, mat = 'metal') => box({ x0: a, x1: c, y0: d, y1: e, z0: f, z1: g, mat });
  // 女兒牆：原本只有外觀，補上碰撞；沒有牆的那一邊砌一道一樣高的
  for (const [k, a, c, d, e] of [['z0', x0, x1, z0, z0 + EDGE], ['z1', x0, x1, z1 - EDGE, z1], ['x0', x0, x0 + EDGE, z0, z1], ['x1', x1 - EDGE, x1, z0, z1]]) {
    if (r.close?.includes(k)) b.deco('concrete', a, c, h, h + PARAPET, d + .18, e - .18, { tint: PALE });
    solidBox(a, c, h, h + PARAPET, d, e, 'concrete');
  }
  if (r.house) {   // 原本就有的樓梯間：補碰撞、門、燈、百葉和落水管
    const all = []; dressRoof((...q) => all.push(q), ...r.house, h); const big = all[4], tank = all.length > 6 ? all[5] : null;
    for (const q of all.slice(4)) if (q[2] < h + 1) solidBox(q[0], q[1], q[2], q[3], q[4], q[5], 'concrete');
    if (big) {
      const [a, c, , t, d, e] = big; for (const [z, s] of [[d, -1], [e, 1]]) {
        const put = (m, u, v, y, w, p, tint) => b.deco(m, u, v, y, w, z + (s < 0 ? -p : 0), z + (s > 0 ? p : 0), { tint, shade: () => 1 });
        put('concrete', a, c, h, h + .26, .05, [.36, .37, .36]); put('concrete', a - .08, c + .08, t - .2, t + .06, .1, [.44, .45, .44]);
        put('metal', a + .5, a + 1.6, h + .12, h + 2.26, .05, [.30, .36, .38]); put('metal', a + .58, a + 1.52, h + .16, h + 2.18, .075, [.42, .48, .50]); put('metal', a + 1.36, a + 1.44, h + 1.02, h + 1.2, .13, [.75, .76, .74]);
        put('void', a + .95, a + 1.55, h + 2.42, h + 2.52, .16, [1, 1, 1]); put('lamp', a + .99, a + 1.51, h + 2.38, h + 2.42, .14, [1.7, 1.35, .8]);
        for (let i = 0; i < 7; i++) put('metal', c - 1.7, c - .5, h + 1.1 + i * .13, h + 1.17 + i * .13, .06, i % 2 ? [.34, .37, .38] : [.46, .49, .5]);
        put('metal', c - .22, c - .1, h, t, .13, [.38, .4, .4]);
      }
      if (tank) for (const u of [tank[0] + .2, tank[1] - .2]) for (const w of [tank[4] + .2, tank[5] - .2]) b.deco('metal', u - .06, u + .06, t, tank[2], w - .06, w + .06, { tint: STEEL });
    }
  }
  // 防水毯：一捲一捲鋪、接縫壓黑條，邊緣往女兒牆上翻；雨水孔和幾塊修補
  const ROOF = [.46, .47, .46];
  for (let a = x0 + EDGE, i = 0; a < x1 - EDGE - .05; a += 1.5, i++) { const e = Math.min(a + 1.5, x1 - EDGE); b.deco('floor', a, e, h, h + .012, z0 + EDGE, z1 - EDGE, { tint: ROOF.map((c) => c * (.92 + (i * 7 % 4) * .045)), shade: () => 1 }); b.deco('void', e - .018, e + .018, h, h + .016, z0 + EDGE, z1 - EDGE); }
  for (const [a, c, d, e] of [[x0, x1, z0 + EDGE - .02, z0 + EDGE + .05], [x0, x1, z1 - EDGE - .05, z1 - EDGE + .02], [x0 + EDGE - .02, x0 + EDGE + .05, z0, z1], [x1 - EDGE - .05, x1 - EDGE + .02, z0, z1]]) b.deco('metal', a, c, h, h + .16, d, e, { tint: [.2, .21, .21] });
  for (const [k, a, c, d, e] of [['z0', x0, x1, z0 - .02, z0 + .38], ['z1', x0, x1, z1 - .38, z1 + .02], ['x0', x0 - .02, x0 + .38, z0, z1], ['x1', x1 - .38, x1 + .02, z0, z1]]) b.deco('landmarkPaint', a, c, h + PARAPET, h + PARAPET + .035, d, e, { tint: [.30, .33, .34] });
  // 女兒牆內側：澆置分縫、雨水往下流的髒痕，牆腳一帶最深
  const grey = (k) => [.44 * k, .44 * k, .41 * k], inner = [['z', z0 + EDGE, 1, x0, x1], ['z', z1 - EDGE, -1, x0, x1], ['x', x0 + EDGE, 1, z0, z1], ['x', x1 - EDGE, -1, z0, z1]];
  for (const [ax, at, s, lo, hi] of inner) {
    const put = (mat, u, v, y, w, p, tint) => { const a = Math.min(at, at + s * p), c = Math.max(at, at + s * p); if (ax === 'z') b.deco(mat, u, v, y, w, a, c, { tint, shade: () => 1 }); else b.deco(mat, a, c, y, w, u, v, { tint, shade: () => 1 }); };
    for (let u = lo + EDGE, i = 0; u < hi - EDGE - .1; u += 2.4, i++) {
      const v = Math.min(u + 2.38, hi - EDGE); put('concrete', u, v, h + .16, h + PARAPET, .012, grey(.62 + (i * 5 % 4) * .05)); put('concrete', u, v, h + .16, h + .34, .016, grey(.40));
      for (let j = 0; j < 3; j++) { const q = u + ((i * 37 + j * 53) % 100) / 100 * 2.1, w = .03 + ((i * 13 + j * 29) % 7) * .012, len = .25 + ((i * 17 + j * 41) % 10) * .055; if (q + w < v) put('concrete', q, q + w, h + PARAPET - len, h + PARAPET, .015, grey(.44)); }
    }
  }
  // 狙擊平台
  const bag = new THREE.SphereGeometry(1, 10, 7).scale(.33, .105, .19), real = models?.get('cement_bag');
  r.nest?.forEach(([x, z, ax, clear], n) => {
    const into = ax === 'x' ? [0, Math.sign((z0 + z1) / 2 - z)] : [Math.sign((x0 + x1) / 2 - x), 0], at = (u, v) => ax === 'x' ? [x + u, z + into[1] * v] : [x + into[0] * v, z + u];
    const put = (bx, bz, row, turn) => { const y = h + PARAPET + .035 + row * .155; if (real) bags.push([bx, y, bz, (ax === 'x' ? Math.PI / 2 : 0) + turn]); else b.mesh('canvas', bag, bx, y + .06, bz, (ax === 'x' ? 0 : Math.PI / 2) + turn, { shade: () => 1, tint: SAND }); };
    // 前緣只放一排矮沙包，兩端才疊高：沿著街道斜斜看出去不會被擋
    for (let i = 0; i < 7; i++) { const [px, pz] = at(-1.98 + i * .66, 0); put(px, pz, 0, ((i * 7 + n * 3) % 5 - 2) * .035); }
    for (const s of [-1, 1]) if (s !== clear) for (let row = 1; row < 3; row++) { const [px, pz] = at(s * (2.02 + row * .05), .01); put(px, pz, row, ((row * 3 + n) % 5 - 2) * .06); }
    const slab = (mat, u0, u1, v0, v1, y0, y1, tint, solidMat) => { const [e, f] = at(u0, v0), [g, j] = at(u1, v1), q = [Math.min(e, g), Math.max(e, g), h + y0, h + y1, Math.min(f, j), Math.max(f, j)]; if (tint) b.deco(mat, ...q, { tint, shade: () => 1 }); if (solidMat) solidBox(...q, solidMat); };
    slab(null, -2.3, 2.3, -.17, .13, PARAPET, PARAPET + .19, null, 'canvas'); for (const s of [-1, 1]) if (s !== clear) slab(null, s * 1.78, s * 2.36, -.17, .15, PARAPET, PARAPET + .5, null, 'canvas');
    // 鋼架平台和女兒牆頂同高，後面兩階踏板走上去；退下平台就完全躲在牆後
    const wood = (i) => [.40, .31, .20].map((c) => c * (.78 + (i * 5 % 4) * .1)), D0 = .18, D1 = r.deep ?? 1.62, UP = r.step ?? STEP, n1 = Math.ceil(UP / .37) - 1, tread = Array.from({ length: n1 }, (_, i) => [D1 + i * .36, UP * (1 - (i + 1) / (n1 + 1))]);
    slab(null, -DECK, DECK, D0, D1, 0, UP, null, 'wood'); for (const [v, y] of tread) slab(null, -.75, .75, v, v + .36, 0, y, null, 'wood');
    for (let i = 0, k = Math.round((D1 - D0) / .24), w = (D1 - D0) / k; i < k; i++) slab('landmarkPaint', -DECK, DECK, D0 + i * w, D0 + (i + .925) * w, UP - .04, UP, wood(i + n));
    for (const [v, y] of tread) for (let i = 0; i < 2; i++) slab('landmarkPaint', -.75, .75, v + .02 + i * .17, v + .18 + i * .17, y - .04, y, wood(i));
    for (const u of [-DECK + .05, -.76, .76, DECK - .05]) for (const v of [D0 + .05, D1 - .05]) slab('metal', u - .03, u + .03, v - .03, v + .03, 0, UP - .04, STEEL);
    for (const v of [D0 + .05, D1 - .05]) for (const y of [.12, UP - .1]) slab('metal', -DECK, DECK, v - .025, v + .025, y - .025, y + .025, STEEL);
    slab('hazard', -DECK, -.78, D1 - .012, D1 + .004, UP - .14, UP - .04, [1, 1, 1]); slab('hazard', .78, DECK, D1 - .012, D1 + .004, UP - .14, UP - .04, [1, 1, 1]);
    for (const s of [-1, 1]) for (const [v, y] of tread) slab('metal', s * .75 - .02, s * .75 + .02, v, v + .36, 0, y - .04, STEEL);
    slab('canvas', -.42, .42, .3, D1 - .07, UP, UP + .014, [.25, .29, .22]);
    slab('metal', 1.2, 1.68, .5, .84, UP, UP + .27, [.25, .31, .21]); slab('metal', 1.18, 1.70, .48, .86, UP + .2, UP + .24, [.34, .40, .28]); slab('landmarkPaint', 1.3, 1.58, .62, .72, UP + .27, UP + .274, YEL);
  });
  bag.dispose();
  // 冷氣室外機一排、管線、天線：走到射擊口之間的掩護
  const fan = new THREE.CylinderGeometry(.33, .33, .03, 32), rings = [.33, .25, .17, .09].map((q, i) => new THREE.TorusGeometry(q, i ? .006 : .02, 5, 36).rotateX(Math.PI / 2)), blade = new THREE.BoxGeometry(.3, .004, .13).rotateX(.35).translate(.16, 0, 0);
  const units = r.id === 'street' ? [[-3.6, -55.6], [-2.2, -55.6], [5.2, -53.4], [6.6, -53.4]] : r.id === 'yard' ? [[8, 11.6], [8, 10.2], [8.4, 2.2], [8.4, .8]] : [[-39.4, -21], [-39.4, -19.6], [-54.6, -29.6], [-53.2, -29.6], [-57.6, -15.4], [-56.2, -15.4]];
  for (const [x, z] of units) {
    b.deco('landmarkPaint', x - .5, x + .5, h + .16, h + 1.22, z - .42, z + .42, { tint: [.50, .51, .48] }); for (const s of [-1, 1]) { b.deco('metal', x + s * .4 - .05, x + s * .4 + .05, h, h + .16, z - .46, z + .46, { tint: [.28, .3, .3] }); for (let i = 0; i < 8; i++) b.deco('void', x - .42, x + .42, h + .3 + i * .1, h + .345 + i * .1, z + s * .42 - .004, z + s * .42 + .004); }
    b.mesh('void', fan, x, h + 1.225, z, 0, { shade: () => 1 }); for (const q of rings) b.mesh('metal', q, x, h + 1.262, z, 0, { shade: () => 1, tint: STEEL }); for (let i = 0; i < 4; i++) b.mesh('metal', blade, x, h + 1.247, z, i * Math.PI / 2 + x, { shade: () => 1, tint: [.2, .22, .22] }); for (const [u, v] of [[.33, .006], [.006, .33]]) b.deco('metal', x - u, x + u, h + 1.258, h + 1.27, z - v, z + v, { tint: STEEL }); solidBox(x - .5, x + .5, h, h + 1.22, z - .42, z + .42);
  }
  fan.dispose(); rings.forEach((q) => q.dispose()); blade.dispose();
  const px = x0 + 1.15, mast = [x1 - 1.3, (r.out[1] < 0 ? z1 : z0) + (r.out[1] < 0 ? -1.5 : 1.5)];
  for (const d of [0, .16, .32]) b.deco('metal', px + d - .04, px + d + .04, h + .1, h + .18, z0 + .8, z1 - .8, { tint: [.40, .42, .42] });
  for (let z = z0 + 1.4; z < z1 - 1; z += 2.4) b.deco('concrete', px - .1, px + .42, h, h + .1, z - .08, z + .08, { tint: PALE });
  b.deco('metal', mast[0] - .03, mast[0] + .03, h, h + 4.6, mast[1] - .03, mast[1] + .03, { tint: STEEL }); for (let i = 0; i < 5; i++) b.deco('metal', mast[0] - .62 + i * .08, mast[0] + .62 - i * .08, h + 3.2 + i * .28, h + 3.225 + i * .28, mast[1] - .012, mast[1] + .012, { tint: STEEL });
}

// 兩隻手抓在哪：往上爬時左右輪流抓橫桿（橫桿不動、身體往上），滑下來時虎口扣著兩側直桿。回傳鏡頭座標 [右, 左]
const RUNG0 = .4, PITCH = .3;
export function grips(r, up, y, eye, yaw, pitch, lens = 1) {
  const [x, z] = r.at, [ox, oz] = r.out, rx = oz, rz = -ox;   // 面向牆時的右手邊
  return [0, 1].map((left) => {
    const s = left ? -1 : 1, side = up ? .15 : .24; let h = eye - .16;
    if (up) { const q = (eye + .32 - RUNG0 - left * PITCH) / (PITCH * 2), n = Math.floor(q); h = RUNG0 + left * PITCH + PITCH * 2 * (n + ss(q - n, .68, 1)); }
    const swing = up ? .05 * Math.sin(Math.PI * clamp(((eye + .32 - RUNG0 - left * PITCH) / (PITCH * 2) % 1 - .68) / .32, 0, 1)) : 0, d = r.off + .02 + swing;
    const dx = x + ox * d + rx * s * side - (x + ox * (r.off + .42)), dz = z + oz * d + rz * s * side - (z + oz * (r.off + .42)), dy = h - eye;
    // 世界 → 鏡頭：先轉水平、再轉俯仰；鏡頭往 -z 看
    const f = dx * Math.sin(yaw) + dz * Math.cos(yaw), a = -dx * Math.cos(yaw) + dz * Math.sin(yaw), c = Math.cos(pitch), t = Math.sin(pitch), depth = f * c + dy * t;
    return { x: a * lens, y: (dy * c - f * t) * lens, z: -depth, pitch, rail: !up, k: clamp((depth - .08) / .14, 0, 1) };
  });
}

export function createRooftops(scene, solid, mats, { campaign = 'zero', models = null, lens = () => 1 } = {}) {
  const sites = ROOFS[campaign] || [], groups = new Map(), boxes = []; let chapter = 0, live = [], move = null, on = null, rung = 0, told = false;
  function build(r) {
    if (r.built || groups.has(r.id)) return; const g = new THREE.Group(); g.name = '屋頂狙擊點・' + r.id; scene.add(g); groups.set(r.id, g);
    const b = new Builder(mats, solid); if (!r.foe) ladder(b, r); const bags = []; dressTop(b, r, (q) => { const c = solid.add({ ...q, roof: r.id }); boxes.push(c); }, models, bags); b.build(g);
    if (bags.length) { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1.05, 1); for (const p of models.get('cement_bag').parts) { const im = new THREE.InstancedMesh(p.geo, p.mat, bags.length); bags.forEach(([x, y, z, a], i) => im.setMatrixAt(i, M.compose(V(x, y, z), q.setFromAxisAngle(V(0, 1, 0), a), one))); im.computeBoundingSphere(); g.add(im); } } g.traverse((o) => { if (o.isMesh) o.receiveShadow = o.castShadow = true; });
  }
  function enter(n) { chapter = n; stop(); const here = sites.filter((r) => r.ch.includes(n)); live = here.filter((r) => !r.foe); for (const r of here) build(r); for (const [id, g] of groups) g.visible = here.some((r) => r.id === id); for (const c of boxes) c.dead = !here.some((r) => r.id === c.roof); on = null; }
  function stop(P) { if (move && P) { P.frozen = false; P.vault = null; P.vaultLean = 0; } move = null; }
  function go(G, r, up) { const P = G.player; move = { r, up, t: 0, from: P.pos.clone(), yaw: P.yaw, pitch: P.pitch }; rung = 0; P.vel.set(0, 0, 0); P.frozen = true; P.vault = { t: .3, ladder: true }; P.sprint = false; P.sprintK = P.moveK = 0; G.vm && (G.vm.scoped = false); }
  const turn = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  function step(dt, G) {
    const P = G.player, m = move, r = m.r; m.t += dt; if (!P.vault?.ladder) { move = null; return; }   // 重生、換章會清掉
    const LEAD = .22, q = ride(r, m.up, Math.max(0, m.t - LEAD)), lead = ss(m.t, 0, LEAD); if (m.t < LEAD) P.pos.lerpVectors(m.from, q.p, lead); else P.pos.copy(q.p);
    const [ox, oz] = r.out, wall = Math.atan2(-ox, -oz), away = Math.atan2(ox, oz), END = m.up ? .28 : .3, over = m.up ? ss(m.t - LEAD, q.all - SPEED.over, q.all + .28) : 0;
    const view = r.view ? Math.atan2(r.view[0] - q.p.x, r.view[2] - q.p.z) : wall;
    P.yaw = m.up ? turn(turn(m.yaw, wall, lead), view, over) : turn(turn(m.yaw, wall, lead), away, ss(m.t - LEAD, q.all - .1, q.all + END));
    const down = r.view ? Math.atan2(r.view[1] + 1 - r.h - 1.6, Math.hypot(r.view[0] - q.p.x, r.view[2] - q.p.z)) : 0; P.pitch = m.up ? (m.pitch * (1 - lead) + .42 * lead) * (1 - over) + down * over : (m.pitch * (1 - lead) - .1 * lead) * (1 - ss(m.t - LEAD, q.all - .1, q.all + END));
    const eye = P.pos.y + P.eyeH, fade = m.up ? lead * (1 - ss(over, .1, .5)) : ss(m.t - LEAD, SPEED.over * .4, SPEED.over) * (1 - ss(m.t - LEAD, q.all - .1, q.all + .1));
    P.vault.hands = grips(r, m.up, P.pos.y, eye, P.yaw, P.pitch, lens()).map((g) => ({ ...g, k: g.k * fade }));
    P.vaultLean = q.over ? Math.sin(clamp(over, 0, 1) * Math.PI) * .8 : m.up ? Math.sin(q.p.y / .6 * Math.PI) * .45 : 0;
    const n = Math.floor(q.p.y / (m.up ? .6 : 1.7)); if (n !== rung && !q.over && !q.done) { rung = n; G.audio?.step?.('metal', m.up ? .55 : .3); }
    if (m.t >= LEAD + q.all + END) { P.pos.copy(ride(r, m.up, 99).p); P.pos.y = m.up ? r.h : solid.floorAt(P.pos.x, P.pos.z, 1); stop(P); P.vel.set(0, 0, 0); P.grounded = true; P.airT = 0; G.audio?.land?.(m.up ? .3 : .7); on = m.up ? r : null; if (m.up && !told) { told = true; G.hud?.note?.(G.vm?.cur === 'rifle' ? '右鍵開鏡' : '按 1　長槍', '#8dffb0'); } }
  }
  const api = {
    sites, get live() { return live; }, get on() { return on; }, get moving() { return !!move; }, enter,
    // 居高臨下用長槍：打中人就倒（盾牌和車不算）
    shot: (target, dmg, weapon) => on && weapon === 'rifle' && target.s && !target.shield ? Math.max(dmg * 2.1, 260) : dmg,
    reset: () => { chapter = 0; stop(); },
    // 沒上去時，附近的爬梯在畫面上標一個小點
    get pins() { return on || move ? [] : live.map((r) => spots(r).foot.setY(2.2)); },
    update(dt, G, n, press, free = true) {
      if (n !== chapter) enter(n); const P = G.player; if (P.dead) { if (move) stop(P); return; }
      if (move) { step(dt, G); return; }
      on = null; for (const r of live) if (onRoof(r, P.pos)) { on = r; hold(r, P.pos); }
      if (!free || G.hud.prompt || !P.grounded || G.vm?.scoped) return;
      for (const r of live) { const s = spots(r), up = !on; if (on && on !== r) continue; const a = up ? s.foot : s.top; if (Math.abs(P.pos.y - a.y) > .7 || Math.hypot(P.pos.x - a.x, P.pos.z - a.z) > 1.1) continue; G.hud.prompt = up ? '按 E 爬上屋頂' : '按 E 滑下去'; if (press) { G.hud.prompt = null; go(G, r, up); } return; }
    },
  };
  return api;
}
