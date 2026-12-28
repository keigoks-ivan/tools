// 第五章的場景：三節巨型拖車、起豎架，還有往後退的隧道與跨海大橋。
//   拖車不動、路在動：每一幀依照跑了多少公尺（roll）重排同一批實例，路就沒有盡頭。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { asphalt } from './highway-set.mjs';
import { harborWater } from '../urban.js';
import { CARS, BOXES, STAIR, PLATE, DECK, HALF, RAIL, ROAD, FEET, LIFT, TILT, CLAMPS, LEVER } from './hauler-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), none = new THREE.Matrix4().makeScale(0, 0, 0);
const steel = [.4, .43, .44], pale = [.72, .74, .72], dark = [.12, .13, .14], army = [.36, .39, .31], sand = [.5, .48, .4], amber = [3, 1.25, .16], red = [3, .12, .05], bridge = [.5, .6, .57];
const _m = new THREE.Matrix4(), _p = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(1, 1, 1), X = V(1, 0, 0);
const SPAN = 24, RING = 12, BACK = 13, N = 46, TOP = 78, PIER = 960;          // 橋面一段、隧道一環、身後幾段、總段數、主塔高、主塔間距
export const ROLL0 = 200;

export function buildHauler(mats) {
  const root = new THREE.Group(); root.name = '拖車';
  const kit = (make) => { const b = new Builder(mats, { add: () => ({}) }), g = new THREE.Group(); make(b); return b.build(g).map((m) => ({ key: m.name.slice(4), geo: m.geometry, cast: m.castShadow })); };
  const solidGroup = (name, make, parent) => { const g = new THREE.Group(); g.name = name; parent.add(g); const b = new Builder(mats, { add: () => ({}) }); make(b); for (const m of b.build(g)) m.receiveShadow = true; return g; };
  const cyl = (b, mat, r, L, x, y, z, axis = 'y', tint = steel, n = 14) => { const g = new THREE.CylinderGeometry(r, r, L, n); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); b.mesh(mat, g, x, y, z, 0, { shade: 1, tint }); g.dispose(); };
  const beam = (b, mat, a, c, w, h, tint) => { const d = V(...c).sub(V(...a)), L = d.length(), g = new THREE.BoxGeometry(w, h, L); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.normalize())); b.mesh(mat, g, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, 0, { shade: 1, tint }); g.dispose(); };

  // ================= 拖車三節
  const cars = {};
  const chassis = (b, z0, z1) => {
    b.deco('metal', -HALF, HALF, -.16, 0, z0, z1, { tint: [.56, .58, .57] });
    for (const s of [-1, 1]) {                                                 // 邊樑、黃黑條、示廓燈
      b.deco('painted', s * HALF - .09, s * HALF + .09, -.62, .06, z0, z1, { tint: army }); b.deco('hazard', s * (HALF + .1) - .012, s * (HALF + .1) + .012, -.4, -.12, z0 + .2, z1 - .2);
      for (let z = z0 + 1; z < z1; z += 2) b.deco('lamp', s * (HALF + .12) - .03, s * (HALF + .12) + .03, -.56, -.46, z - .11, z + .11, { tint: amber });
      for (let z = z0 + .9; z < z1; z += 1.6) b.deco('painted', s * (HALF - .55) - .4, s * (HALF - .55) + .4, -.6, -.16, z - .06, z + .06, { tint: steel });
      b.deco('painted', s * 1.6 - .22, s * 1.6 + .22, -1.0, -.16, z0, z1, { tint: dark }); b.deco('painted', s * 4.4 - .18, s * 4.4 + .18, -.86, -.16, z0, z1, { tint: dark });
      for (let z = z0 + 2.2; z < z1 - 2; z += 5.2) { b.deco('painted', s * 5.1 - .42, s * 5.1 + .42, -1.12, -.62, z - .75, z + .75, { tint: army }); b.deco('hazard', s * 5.53 - .01, s * 5.53 + .01, -1.0, -.78, z - .6, z + .6); }   // 側箱
    }
    for (let z = z0 + 1; z < z1; z += 3) for (const x of [-4.6, -2.4, 0, 2.4, 4.6]) b.deco('void', x - .22, x + .22, .001, .012, z - .05, z + .05);        // 綁繩孔
    for (let z = z0 + 3; z < z1 - 1; z += 3) b.deco('void', -HALF + .1, HALF - .1, .001, .008, z - .012, z + .012);
    b.deco('hazard', -HALF, HALF, .002, .012, z0, z0 + .38); b.deco('hazard', -HALF, HALF, .002, .012, z1 - .38, z1);
  };
  const rail = (b, x0, x1, z0, z1, y = 0, tint = [.86, .56, .1]) => {
    const long = Math.abs(z1 - z0) > Math.abs(x1 - x0), L = long ? z1 - z0 : x1 - x0, n = Math.max(1, Math.round(Math.abs(L) / 1.5));
    for (let i = 0; i <= n; i++) { const x = long ? x0 : x0 + L * i / n, z = long ? z0 + L * i / n : z0; b.deco('painted', x - .03, x + .03, y, y + 1.05, z - .03, z + .03, { tint }); }
    for (const h of [.55, 1.05]) b.deco('painted', Math.min(x0, x1) - .03, Math.max(x0, x1) + .03, y + h - .03, y + h + .03, Math.min(z0, z1) - .03, Math.max(z0, z1) + .03, { tint });
    b.deco('painted', Math.min(x0, x1) - .012, Math.max(x0, x1) + .012, y, y + .12, Math.min(z0, z1) - .012, Math.max(z0, z1) + .012, { tint });
  };
  const container = (b, [x0, x1, y0, y1, z0, z1], tint) => {
    b.deco('cont', x0 + .05, x1 - .05, y0 + .1, y1 - .06, z0 + .05, z1 - .05, { tint });
    for (const x of [x0 + .07, x1 - .07]) for (const z of [z0 + .07, z1 - .07]) b.deco('painted', x - .08, x + .08, y0, y1, z - .08, z + .08, { tint: tint.map((v) => v * .7) });
    for (const y of [y0 + .07, y1 - .05]) { for (const x of [x0 + .06, x1 - .06]) b.deco('painted', x - .07, x + .07, y - .07, y + .07, z0, z1, { tint: tint.map((v) => v * .7) }); for (const z of [z0 + .06, z1 - .06]) b.deco('painted', x0, x1, y - .07, y + .07, z - .07, z + .07, { tint: tint.map((v) => v * .7) }); }
    for (const z of [z0 - .01, z1 + .01]) { for (const x of [.22, .4, .6, .78]) cyl(b, 'metal', .022, y1 - y0 - .3, x0 + (x1 - x0) * x, (y0 + y1) / 2, z + (z < (z0 + z1) / 2 ? -.02 : .02), 'y', pale, 6); b.deco('void', (x0 + x1) / 2 - .008, (x0 + x1) / 2 + .008, y0 + .15, y1 - .12, z - .015, z + .015); }
    for (const z of [z0 + 1.2, z1 - 1.2]) { for (const x of [x0 - .01, x1 + .01]) b.deco('fabric', x - .015, x + .015, y0, y1 + .02, z - .06, z + .06, { tint: [.62, .5, .14] }); b.deco('fabric', x0, x1, y1 - .01, y1 + .02, z - .06, z + .06, { tint: [.62, .5, .14] }); }   // 綁帶
  };
  const crate = (b, [x0, x1, y0, y1, z0, z1]) => {
    b.deco('olive', x0 + .03, x1 - .03, y0 + .08, y1 - .02, z0 + .03, z1 - .03, { tint: [.8, .84, .7] });
    for (const x of [x0 + .06, x1 - .06]) for (const z of [z0 + .06, z1 - .06]) b.deco('metal', x - .06, x + .06, y0, y1, z - .06, z + .06, { tint: [.5, .52, .48] });
    for (const y of [y0 + .3, y1 - .3]) { b.deco('metal', x0, x1, y - .025, y + .025, z0, z0 + .035, { tint: steel }); b.deco('metal', x0, x1, y - .025, y + .025, z1 - .035, z1, { tint: steel }); b.deco('metal', x0, x0 + .035, y - .025, y + .025, z0, z1, { tint: steel }); b.deco('metal', x1 - .035, x1, y - .025, y + .025, z0, z1, { tint: steel }); }
    b.deco('void', (x0 + x1) / 2 - .16, (x0 + x1) / 2 + .16, y1 - .025, y1 - .005, (z0 + z1) / 2 - .03, (z0 + z1) / 2 + .03); b.deco('hazard', x0 + .15, x0 + .5, y0 + .15, y0 + .36, z0 + .02, z0 + .034);
  };
  const shield = (b, [x0, x1, , y1, z0, z1]) => {                                // 防彈鋼板
    b.deco('painted', x0, x1, .04, y1, z0 + .16, z0 + .24, { tint: army }); b.deco('painted', x0, x1, y1 - .06, y1, z0 + .1, z0 + .3, { tint: steel }); b.deco('hazard', x0 + .08, x1 - .08, y1 - .32, y1 - .14, z0 + .145, z0 + .155);
    for (const x of [x0 + .15, x1 - .15]) { beam(b, 'metal', [x, y1 - .2, z0 + .24], [x, .04, z1 + .35], .07, .07, steel); b.deco('metal', x - .06, x + .06, 0, .05, z0, z1 + .4, { tint: steel }); }
    for (let x = x0 + .2; x < x1; x += .4) b.deco('metal', x - .02, x + .02, .5, .54, z0 + .13, z0 + .16, { tint: pale });
  };
  const cargo = (b, list) => list.forEach((q, i) => { if (q[7] === 'cont') container(b, q, i ? [.5, .62, .7] : [.6, .66, .52]); if (q[7] === 'crate') crate(b, q); if (q[7] === 'shield') shield(b, q); });

  cars.R = solidGroup('拖車・尾車', (b) => {
    const [z0, z1] = CARS.R; chassis(b, z0, z1); cargo(b, BOXES.R); for (const s of [-1, 1]) rail(b, s * RAIL, s * RAIL, z0 + .1, z1 - .1);
    for (const [a, c] of [[-RAIL, -3.2], [3.2, RAIL]]) rail(b, a, c, z0 + .1, z0 + .1); for (const [a, c] of [[-RAIL, -1.8], [1.8, RAIL]]) rail(b, a, c, z1 - .1, z1 - .1);
    // 車尾：斜板、尾燈、警示牌
    for (const x of [-2.4, 0, 2.4]) { beam(b, 'metal', [x, -.06, z0 + .1], [x, -.95, z0 - 2.3], 1.5, .1, [.5, .52, .5]); for (let i = 0; i < 6; i++) b.deco('hazard', x - .7, x + .7, -.03 - i * .15, .0 - i * .15, z0 - .25 - i * .4, z0 - .17 - i * .4); }
    for (const x of [-5.4, -4.7, 4.7, 5.4]) b.deco('lamp', x - .24, x + .24, -.5, -.3, z0 - .05, z0 - .01, { tint: red });
    for (const s of [-1, 1]) { cyl(b, 'painted', .06, 2.6, s * 5.7, 1.3, z0 + .3, 'y', steel, 8); b.deco('lamp', s * 5.7 - .14, s * 5.7 + .14, 2.55, 2.85, z0 + .16, z0 + .44, { tint: amber }); }
    const g = BOXES.R.at(-1); b.deco('painted', g[0], g[1], .12, 1.46, g[4], g[5], { tint: sand }); b.deco('void', g[0] + .1, g[1] - .1, .4, 1.2, g[4] - .012, g[4] + .01); for (let y = .45; y < 1.2; y += .1) b.deco('metal', g[0] + .1, g[1] - .1, y, y + .035, g[4] - .03, g[4], { tint: steel }); cyl(b, 'metal', .07, .8, g[0] + .3, 1.85, g[5] - .3, 'y', dark, 8); b.deco('lamp', g[1] - .4, g[1] - .2, 1.1, 1.2, g[4] - .035, g[4] - .01, { tint: [.3, 2.4, .5] });
    // 工作燈架
    for (const s of [-1, 1]) { cyl(b, 'painted', .05, 3.4, s * 5.7, 1.7, z1 - .3, 'y', steel, 8); b.deco('painted', s * 5.7 - .3, s * 5.7 + .3, 3.35, 3.65, z1 - .42, z1 - .2, { tint: dark }); b.deco('lamp', s * 5.7 - .26, s * 5.7 + .26, 3.39, 3.61, z1 - .45, z1 - .42, { tint: [3, 2.6, 2] }); }
  }, root);
  cars.link = solidGroup('拖車・踏板', (b) => { b.deco('metal', -1.6, 1.6, -.02, .03, -15.4, -12.7, { tint: [.6, .6, .56] }); b.deco('hazard', -1.62, -1.5, .03, .05, -15.3, -12.8); b.deco('hazard', 1.5, 1.62, .03, .05, -15.3, -12.8); }, cars.R);
  solidGroup('拖車・牽引桿', (b) => { for (const s of [-1, 1]) beam(b, 'painted', [s * 2.6, -.8, -15.1], [0, -.8, -13.1], .3, .3, army); cyl(b, 'metal', .3, .8, 0, -.8, -13.2, 'y', steel); }, cars.R);

  cars.M = solidGroup('拖車・主車', (b) => {
    const [z0, z1] = CARS.M; chassis(b, z0, z1); cargo(b, BOXES.M);
    for (const s of [-1, 1]) rail(b, s * RAIL, s * RAIL, z0 + .1, z1 - .1); for (const s of [-1, 1]) for (const z of [z0 + .1, z1 - .1]) rail(b, Math.min(s * RAIL, s * 1.8), Math.max(s * RAIL, s * 1.8), z, z);
    // 起豎架底座：軸承座、液壓缸座、管線、底盤蓋
    for (const s of [-1, 1]) {
      b.deco('painted', s * 3.9 - .3, s * 3.9 + .3, 0, 1.7, FEET - .9, FEET + .7, { tint: army }); b.deco('hazard', s * 4.21 - .008, s * 4.21 + .008, .2, .6, FEET - .8, FEET + .6); cyl(b, 'metal', .34, .8, s * 3.9, 1.25, FEET - .1, 'x', pale);
      b.deco('painted', s * 2.6 - .5, s * 2.6 + .5, 0, .8, 8.4, 9.8, { tint: army }); cyl(b, 'metal', .3, 1.2, s * 2.6, .8, 9.1, 'x', pale);
      for (let i = 0; i < 4; i++) cyl(b, 'painted', .05 + .015 * (i % 2), 17, s * (3.2 - i * .2), .09, .5, 'z', i % 2 ? [.7, .3, .1] : dark, 8);
      for (let z = -6; z < 8; z += 2.4) { b.deco('painted', s * 4.0 - .1, s * 4.0 + .1, 0, .5, z - .9, z + .9, { tint: army }); b.deco('lamp', s * 4.115 - .012, s * 4.115 + .012, .3, .35, z - .7, z + .7, { tint: [.3, 1.6, 2.2] }); }
    }
    for (const s of [-1, 1]) rail(b, s * 3.92, s * 3.92, -8.2, 8.2); rail(b, -3.92, 3.92, 9.72, 9.72);
    b.deco('painted', -3, 3, 0, .22, -7.6, 8, { tint: dark }); for (let z = -7; z < 8; z += 1.5) b.deco('metal', -3, 3, .22, .3, z - .09, z + .09, { tint: steel });
    b.deco('painted', -1.4, 1.4, .22, 1.35, 5.2, 7.8, { tint: sand }); b.deco('void', -1.2, 1.2, .5, 1.2, 5.18, 5.2); for (const x of [-.8, 0, .8]) cyl(b, 'metal', .09, 2.4, x, 1.42, 6.5, 'z', steel, 8);
    // 樓梯與胸前平台
    const n = 34, a = STAIR; for (let i = 0; i < n; i++) { const t = (i + .5) / n, z = a.z0 + (a.z1 - a.z0) * t, y = a.top * (i + 1) / n; b.deco('metal', a.x0 + .08, a.x1 - .08, y - .045, y, z - .15, z + .17, { tint: [.62, .63, .6] }); b.deco('hazard', a.x0 + .08, a.x1 - .08, y - .05, y + .002, z + .165, z + .185); }
    for (const x of [a.x0 + .03, a.x1 - .03]) { beam(b, 'painted', [x, -.1, a.z0 + .1], [x, a.top - .12, a.z1], .07, .34, [.86, .56, .1]); for (const h of [.55, 1.05]) beam(b, 'painted', [x, h, a.z0], [x, a.top + h, a.z1], .045, .045, [.86, .56, .1]); for (let i = 0; i <= 8; i++) { const t = i / 8; b.deco('painted', x - .022, x + .022, a.top * t, a.top * t + 1.05, a.z0 + (a.z1 - a.z0) * t - .022, a.z0 + (a.z1 - a.z0) * t + .022, { tint: [.86, .56, .1] }); } }
    const P = PLATE; b.deco('metal', P.x0, P.x1, P.y - .14, P.y, P.z0, P.z1, { tint: [.58, .6, .58] }); b.deco('hazard', P.x0, P.x1, P.y - .15, P.y - .02, P.z1 - .02, P.z1 + .012); b.deco('hazard', P.x0, P.x1, P.y - .15, P.y - .02, P.z0 - .012, P.z0 + .02); rail(b, P.x0, P.x0, P.z0, P.z1, P.y); rail(b, P.x0, P.x1, P.z0, P.z0, P.y); rail(b, P.x1, P.x1, P.z0, P.z1, P.y); rail(b, 1.1, STAIR.x0, P.z1, P.z1, P.y); rail(b, 3.95, 5.8, -8.95, -8.95); b.deco('hazard', 4.0, 5.75, .62, .95, -8.99, -8.97); rail(b, P.x0, -1.0, P.z1, P.z1, P.y);
    for (const x of [P.x1 - .1, STAIR.x0]) for (const z of [P.z0 + .1, P.z1 - .1]) { b.deco('painted', x - .09, x + .09, 0, P.y - .1, z - .09, z + .09, { tint: army }); }
    beam(b, 'painted', [5.8, .2, -8.6], [5.8, P.y - .2, P.z0 + .1], .12, .12, army); beam(b, 'painted', [5.8, 4.8, P.z1 - .1], [-1.2, P.y - .2, P.z0 + .9], .14, .14, army);
    for (const z of [P.z0 + .15, P.z1 - .15]) b.deco('lamp', P.x0 + .3, P.x1 - .3, P.y - .19, P.y - .15, z - .03, z + .03, { tint: [2.6, 2.3, 1.7] });
  }, root);
  cars.C = solidGroup('拖車・指揮車', (b) => {
    const [z0, z1] = CARS.C; chassis(b, z0, z1); cargo(b, BOXES.C); for (const s of [-1, 1]) rail(b, s * RAIL, s * RAIL, z0 + .1, 18.9); for (const [a, c] of [[-RAIL, -1.8], [1.8, RAIL]]) rail(b, a, c, z0 + .1, z0 + .1);
    b.deco('metal', -1.6, 1.6, -.02, .03, 10.7, 13.3, { tint: [.6, .6, .56] }); for (const s of [-1, 1]) beam(b, 'painted', [s * 2.6, -.8, 13.2], [0, -.8, 11.1], .3, .3, army);
    // 指揮車廂：斜角裝甲、窄窗、門、屋頂設備
    const body = new THREE.Shape(); body.moveTo(-4.6, 0); body.lineTo(4.6, 0); body.lineTo(4.6, 2.6); body.lineTo(3.9, 4.5); body.lineTo(-3.9, 4.5); body.lineTo(-4.6, 2.6); body.closePath();
    const g = new THREE.ExtrudeGeometry(body, { depth: 8.8, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 1 }); b.mesh('painted', g, 0, 0, 19.1, 0, { shade: 1, tint: army }); g.dispose();
    for (const s of [-1, 1]) { b.deco('lamp', s * 4.67 - .01, s * 4.67 + .01, 1.7, 2.1, 20.2, 26.8, { tint: [2.2, 1.1, .3] }); for (let z = 20.2; z < 27; z += 1.65) b.deco('painted', s * 4.69 - .03, s * 4.69 + .03, 1.6, 2.2, z - .07, z + .07, { tint: dark }); for (let z = 20.6; z < 27; z += 1.3) b.deco('painted', s * 4.66 - .03, s * 4.66 + .03, .3, 1.2, z - .5, z + .5, { tint: steel }); }
    b.deco('painted', -.75, .75, .05, 2.2, 18.96, 19.03, { tint: steel }); b.deco('hazard', -.9, .9, 2.24, 2.4, 18.95, 19.0); for (const x of [-2.9, 2.9]) { b.deco('lamp', x - 1.1, x + 1.1, 1.75, 2.1, 18.99, 19.02, { tint: [2.2, 1.1, .3] }); b.deco('painted', x - 1.25, x + 1.25, 1.62, 1.72, 18.92, 19.03, { tint: dark }); b.deco('painted', x - 1.25, x + 1.25, 2.13, 2.23, 18.92, 19.03, { tint: dark }); b.deco('painted', x - .06, x + .06, 1.7, 2.15, 18.95, 19.03, { tint: dark }); }
    for (const x of [-3.2, -1.6, 1.6, 3.2]) { b.deco('painted', x - .22, x + .22, 3.95, 4.3, 18.7, 18.95, { tint: dark }); b.deco('lamp', x - .18, x + .18, 3.99, 4.26, 18.67, 18.7, { tint: [3.2, 2.7, 2] }); }
    b.deco('painted', -3, 3, 4.5, 4.75, 20, 27, { tint: steel }); for (const x of [-2.2, 2.2]) { b.deco('painted', x - .7, x + .7, 4.75, 5.5, 20.4, 22, { tint: sand }); cyl(b, 'void', .5, .08, x, 5.54, 21.2, 'y', dark, 18); }
    for (const s of [-1, 1]) { cyl(b, 'metal', .2, 3.2, s * 4.3, 5.4, 27, 'y', [.5, .46, .42]); cyl(b, 'void', .16, .1, s * 4.3, 7.03, 27, 'y', dark); } cyl(b, 'painted', .11, 5, 0, 7.2, 24, 'y', pale, 10); b.deco('painted', -1.4, 1.4, 9.5, 9.8, 23.85, 24.15, { tint: pale }); b.deco('lamp', -.12, .12, 9.85, 10.05, 23.88, 24.12, { tint: red }); for (const x of [-3, 3]) cyl(b, 'metal', .02, 5, x, 7.2, 25.5, 'y', dark, 5);
    // 牽引車頭
    b.deco('painted', -4.4, 4.4, -.9, 1.9, 28.6, 33, { tint: army }); b.deco('painted', -3.8, 3.8, 1.9, 3.3, 29.2, 32, { tint: army }); b.deco('glass', -3.6, 3.6, 2.1, 3.1, 32, 32.04); for (const x of [-3.6, 3.6]) b.deco('lamp', x - .4, x + .4, -.1, .3, 33, 33.05, { tint: [3, 2.7, 2.2] });
  }, root);

  // 輪子：一整排，跟著車速轉
  const wheelParts = kit((b) => { cyl(b, 'void', .46, .42, 0, 0, 0, 'x', [1.5, 1.5, 1.5], 20); cyl(b, 'metal', .24, .44, 0, 0, 0, 'x', [.5, .5, .48], 10); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.deco('metal', -.235, .235, Math.sin(a) * .15 - .03, Math.sin(a) * .15 + .03, Math.cos(a) * .15 - .03, Math.cos(a) * .15 + .03, { tint: pale }); } });
  const spots = []; for (const k in CARS) for (let z = CARS[k][0] + 1; z < CARS[k][1] - .6; z += 1.6) for (const x of [-5.3, -4.6, -2.7, -2.0, 2.0, 2.7, 4.6, 5.3]) spots.push([k, x, z]); for (const z of [29.4, 30.6, 31.8]) for (const x of [-4, -3.4, 3.4, 4]) spots.push(['C', x, z]);
  const wheels = {}; for (const k in CARS) { const list = spots.filter((s) => s[0] === k); wheels[k] = { list, meshes: wheelParts.map((p) => { const im = new THREE.InstancedMesh(p.geo, mats[p.key], list.length); im.name = '拖車・輪'; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; cars[k].add(im); return im; }) }; }
  let spin = 0; const turn = (d) => { spin += d / .46; _q.setFromAxisAngle(X, spin); for (const k in wheels) { if (!cars[k].visible) continue; wheels[k].list.forEach(([, x, z], i) => { _m.compose(_p.set(x, .46 - DECK, z), _q, _s); for (const m of wheels[k].meshes) m.setMatrixAt(i, _m); }); for (const m of wheels[k].meshes) m.instanceMatrix.needsUpdate = true; } };
  // 車尾的牌子
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#d8a51c'; x.fillRect(0, 0, 1024, 160); x.fillStyle = '#14130f'; x.fillRect(10, 10, 1004, 140); x.fillStyle = '#e9b423'; x.font = '900 104px "Zen Kaku Gothic New","Noto Sans JP",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('超重量物 運搬中', 512, 84, 960);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, roughness: .6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 });
    const a = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .5), m); a.position.set(0, -.36, CARS.R[0] - .12); a.rotation.y = Math.PI; cars.R.add(a);
    for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(4.2, .42), m); q.position.set(s * (HALF + .125), -.26, -3); q.rotation.y = s * Math.PI / 2; cars.M.add(q); }
  }

  // ================= 起豎架：以腳跟為軸，跟機體一起抬起來。這裡的 y＝身高方向、z＝胸口方向
  const cradle = new THREE.Group(); cradle.name = '起豎架'; cradle.position.set(0, LIFT, FEET); cars.M.add(cradle);
  solidGroup('起豎架・架身', (b) => {
    const t = [.78, .5, .1];
    b.deco('painted', -4.0, 4.0, -.42, -.12, -2.4, 3.6, { tint: army }); for (let z = -2; z < 3.6; z += .7) b.deco('metal', -3.9, 3.9, -.12, -.06, z - .06, z + .06, { tint: steel }); b.deco('hazard', -4.0, 4.0, -.4, -.14, 3.6, 3.615);
    for (const s of [-1, 1]) {
      b.deco('painted', s * 1.15 - .3, s * 1.15 + .3, .2, 15.6, -5.75, -5.15, { tint: t }); b.deco('painted', s * 1.15 - .36, s * 1.15 + .36, .2, 15.6, -5.2, -5.1, { tint: dark });
      beam(b, 'painted', [s * 3.8, -.25, -2.0], [s * 1.15, 2.6, -5.4], .42, .42, t); beam(b, 'painted', [s * 3.8, -.25, -1.4], [s * 3.8, 1.0, -1.4], .3, .3, t);
      for (let y = 1.6; y < 15; y += 2.2) beam(b, 'painted', [s * 1.15, y, -5.5], [-s * 1.15, y + 2.2, -5.5], .16, .16, t);
    }
    for (const y of [3.4, 7.2, 11.2, 15.2]) { b.deco('painted', -1.5, 1.5, y - .2, y + .2, -5.8, -5.0, { tint: t }); b.deco('fabric', -1.2, 1.2, y - .34, y + .34, -5.05, -4.9, { tint: [.3, .3, .28] }); }
    for (const y of [5.3, 9.2, 13.4]) b.deco('lamp', -.4, .4, y - .05, y + .05, -5.84, -5.8, { tint: amber });
  }, cradle);
  // 三道鎖：從背後的主樑伸出來抱住小腿、腰、胸
  const claws = [[4.4, 3.0, 2.9], [9.0, 3.3, 2.3], [15.4, 3.0, 1.6]].map(([y, w, f], i) => [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 1.2, y, -5.2); cradle.add(g);
    solidGroup('起豎架・鎖' + (i + 1), (b) => {
      const out = s * (w + .55), c = [.62, .64, .62]; b.deco('metal', Math.min(0, out) + (s < 0 ? 0 : 0), Math.max(0, out), -.28, .28, -.3, .3, { tint: c });
      b.deco('metal', out - .26, out + .26, -.34, .34, -.3, 5.2 + f, { tint: c }); b.deco('hazard', out + s * .262 - .006, out + s * .262 + .006, -.24, .24, 1.2, 5 + f); b.deco('metal', Math.min(out, s * 1.0), Math.max(out, s * 1.0), -.26, .26, 5.2 + f - .1, 5.2 + f + .34, { tint: c });
      cyl(b, 'metal', .2, 3, out - s * .5, 0, 1.6, 'z', pale); cyl(b, 'painted', .36, .8, 0, 0, 0, 'y', dark); b.deco('lamp', Math.min(out, s * 1.6) + .1, Math.max(out, s * 1.6) - .1, -.05, .05, 5.2 + f + .34, 5.2 + f + .36, { tint: red });
    }, g); return { g, s };
  }));
  const ram = [-1, 1].map((s) => { const g = new THREE.Group(); cars.M.add(g); const outer = solidGroup('起豎架・缸', (b) => { cyl(b, 'painted', .36, 5, 0, 0, 2.5, 'z', army, 16); cyl(b, 'metal', .4, .3, 0, 0, 4.9, 'z', steel, 16); }, g), inner = solidGroup('起豎架・桿', (b) => cyl(b, 'metal', .22, 6, 0, 0, 3, 'z', [.95, .95, .92], 14), g); void outer; return { s, g, inner }; });
  const open = [0, 0, 0];
  function erect(tilt = TILT) {
    cradle.rotation.set(Math.PI / 2 - tilt, Math.PI, 0);   // 轉半圈：主樑在背後托著，胸口朝上空著
    cradle.updateMatrix(); const back = V();
    for (const r of ram) { back.set(r.s * 2.6, 11.5, -5.4).applyMatrix4(cradle.matrix); back.x = r.s * 2.6; const a = _p.set(r.s * 2.6, .8, 9.1), L = a.distanceTo(back); r.g.position.copy(a); r.g.quaternion.setFromUnitVectors(V(0, 0, 1), back.sub(a).normalize()); r.inner.position.z = Math.max(0, L - 6); }
    claws.forEach((pair, i) => { for (const { g, s } of pair) g.rotation.y = s * open[i] * 1.5; });
  }
  erect();

  // ================= 三個釋放台與脫鉤桿
  const desk = (x, z, yaw, name) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; root.add(g); const lit = {};
    solidGroup(name, (b) => { b.deco('painted', -.38, .38, 0, .86, -.16, .2, { tint: [.86, .56, .1] }); b.deco('painted', -.42, .42, .86, 1.0, -.2, .24, { tint: dark }); b.deco('hazard', -.36, .36, .1, .3, .2, .212); b.deco('metal', -.05, .05, .95, 1.02, -.05, .05, { tint: steel }); }, g);
    for (const [k, c] of [['off', [.55, .03, .01]], ['on', [.02, .4, .1]]]) lit[k] = solidGroup(name, (b) => { b.deco('lamp', -.3, .3, 1.0, 1.012, .13, .17, { tint: c }); b.deco('lamp', -.045, .045, 1.28, 1.38, -.145, -.055, { tint: c }); }, g);
    solidGroup(name, (b) => cyl(b, 'painted', .025, .3, 0, 1.13, -.1, 'y', steel, 6), g);
    const arm = solidGroup(name, (b) => { b.deco('metal', -.03, .03, 0, .42, -.03, .03, { tint: pale }); b.deco('painted', -.13, .13, .4, .5, -.045, .045, { tint: [.9, .12, .06] }); }, g); arm.position.set(0, .98, 0); const set = (on) => { lit.on.visible = on; lit.off.visible = !on; arm.rotation.x = on ? 1.1 : -.7; }; set(false); return { g, set }; };
  const desks = [desk(CLAMPS[0][0] - .05, CLAMPS[0][2], Math.PI / 2, '釋放台一'), desk(CLAMPS[1][0] - .05, CLAMPS[1][2], Math.PI / 2, '釋放台二'), desk(CLAMPS[2][0], CLAMPS[2][2] + .55, Math.PI, '釋放台三')];
  const lever = desk(LEVER[0], LEVER[2] - .72, 0, '脫鉤桿');

  // ================= 會往後退的路
  const belt = new THREE.Group(); belt.name = '跨海公路'; belt.position.y = -DECK; root.add(belt);
  const sets = [];
  const batch = (parts, n, name, cast = true) => { const meshes = parts.map((p) => { const im = new THREE.InstancedMesh(p.geo, p.mat || mats[p.key], n); im.name = name; im.castShadow = cast && !!p.cast; im.receiveShadow = true; im.frustumCulled = false; belt.add(im); return im; }); const S = { n, meshes, set(i, m) { for (const im of meshes) im.setMatrixAt(i, m); }, done() { for (const im of meshes) im.instanceMatrix.needsUpdate = true; } }; sets.push(S); return S; };
  const H = SPAN / 2, road = asphalt(10.425), rg = new THREE.PlaneGeometry(ROAD * 2 + .6, SPAN, 8, 6).rotateX(-Math.PI / 2), uv = rg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, rg.attributes.position.getX(i) / 3.4, rg.attributes.position.getZ(i) / 3.4);
  const bend = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); rg.setAttribute('spanBend', bend);
  const deck = batch([{ geo: rg, mat: road }], N, '跨海公路・路面', false); for (const m of deck.meshes) m.userData.noAO = false;
  const wall = batch(kit((b) => { for (const s of [-1, 1]) { b.deco('concrete', s * 11.3 - .3, s * 11.3 + .3, -.05, .95, -H, H, { tint: [.95, .95, .92] }); b.deco('hazard', s * 11.0 - .012, s * 11.0 + .012, .5, .74, -H, -H + 3); for (let z = -H + 2; z < H; z += 4) b.deco('lamp', s * 10.98 - .02, s * 10.98 + .02, .3, .42, z - .1, z + .1, { tint: s > 0 ? [2.2, .8, .1] : [2, 1.9, 1.6] }); } }), N, '跨海公路・護欄');
  const sea = batch(kit((b) => {
    b.deco('concrete', -11.6, 11.6, -.5, -.03, -H, H, { tint: [.8, .82, .84] });
    for (const s of [-1, 1]) {
      for (let z = -H + 1; z < H; z += 2) b.deco('painted', s * 11.5 - .05, s * 11.5 + .05, .95, 1.6, z - .05, z + .05, { tint: pale }); for (const y of [1.28, 1.6]) b.deco('painted', s * 11.5 - .05, s * 11.5 + .05, y - .045, y + .045, -H, H, { tint: pale });
      b.deco('painted', s * 11 - .4, s * 11 + .4, -1.3, -.5, -H, H, { tint: bridge }); b.deco('painted', s * 11 - .4, s * 11 + .4, -8.2, -7.4, -H, H, { tint: bridge });
      for (let i = 0; i < 3; i++) { const z = -H + 4 + i * 8; b.deco('painted', s * 11 - .2, s * 11 + .2, -7.5, -1.2, z - .2, z + .2, { tint: bridge }); beam(b, 'painted', [s * 11, -7.6, z - 4], [s * 11, -1.2, z], .3, .3, bridge); beam(b, 'painted', [s * 11, -7.6, z + 4], [s * 11, -1.2, z], .3, .3, bridge); }
      cyl(b, 'painted', .11, 11, s * 11.9, 5.5, 0, 'y', pale, 10); beam(b, 'painted', [s * 11.9, 11, 0], [s * 8.9, 12, 0], .12, .12, pale); b.deco('painted', s * 8.6 - .5, s * 8.6 + .5, 11.9, 12.1, -.2, .2, { tint: steel }); b.deco('lamp', s * 8.6 - .42, s * 8.6 + .42, 11.86, 11.905, -.15, .15, { tint: [2.4, 1.7, .9] });
    }
    for (let z = -H + 4; z < H; z += 8) b.deco('painted', -11, 11, -8.1, -7.6, z - .22, z + .22, { tint: bridge });
  }), N, '跨海公路・橋身');
  const cable = batch([{ key: 'landmarkPaint', geo: new THREE.CylinderGeometry(.55, .55, 1, 10).rotateX(Math.PI / 2), cast: true }], N * 2, '跨海公路・主纜'), rope = batch([{ key: 'metal', geo: new THREE.CylinderGeometry(.07, .07, 1, 5).translate(0, .5, 0), cast: false }], N * 4, '跨海公路・吊索', false);
  const tower = batch(kit((b) => {
    for (const x of [-14.6, 14.6]) { b.deco('landmarkPaint', x - 2.2, x + 2.2, -40, TOP + 2, -3, 3, { tint: bridge }); for (let y = -34; y < TOP; y += 9) b.deco('landmarkPaint', x - 2.3, x + 2.3, y, y + .35, -3.1, 3.1, { tint: [.4, .49, .46] }); b.deco('lamp', x - .4, x + .4, TOP + 2.1, TOP + 3, -.4, .4, { tint: red }); }
    for (const y of [-11, 30, 54, TOP - 4]) b.deco('landmarkPaint', -12.5, 12.5, y, y + 5, -2.1, 2.1, { tint: bridge }); for (const [y0, y1] of [[35, 54], [59, TOP - 4]]) for (const s of [-1, 1]) beam(b, 'landmarkPaint', [-12.4, s > 0 ? y0 : y1, 0], [12.4, s > 0 ? y1 : y0, 0], 1.3, 1.5, bridge);
    b.deco('concrete', -22, 22, -48, -34, -10, 10, { tint: [.8, .84, .88] });
  }), 2, '跨海公路・主塔');
  // 隧道：一環 12 公尺，兩側燈帶、噴流風機、逃生門
  const arch = (r0, r1, L) => { const s = new THREE.Shape(), a = 1.12; s.moveTo(-r1, -1); s.lineTo(-r1, 7); s.absarc(0, 7, r1, Math.PI, 0, true); s.lineTo(r1, -1); s.lineTo(r0, -1); s.lineTo(r0, 7); s.absarc(0, 7, r0, 0, Math.PI, false); s.lineTo(-r0, -1); s.closePath(); void a; return new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -L / 2); };
  const ring = (more) => kit((b) => {
    const g = arch(12.4, 13.4, RING); b.mesh('concrete', g, 0, 0, 0, 0, { shade: 1, tint: [.62, .6, .57] }); g.dispose(); const q = arch(12.2, 12.42, .5); b.mesh('concrete', q, 0, 0, -5.7, 0, { shade: 1, tint: [.42, .41, .4] }); q.dispose();
    for (const s of [-1, 1]) {
      b.deco('landmarkPaint', s * 12.36 - .03, s * 12.36 + .03, .9, 4.4, -5.9, 5.9, { tint: [.34, .35, .34] }); for (let z = -4.5; z < 6; z += 1.5) b.deco('void', s * 12.32 - .012, s * 12.32 + .012, .9, 4.4, z - .02, z + .02); for (const y of [2.1, 3.3]) b.deco('void', s * 12.32 - .012, s * 12.32 + .012, y - .02, y + .02, -5.9, 5.9); b.deco('painted', s * 12.2 - .16, s * 12.2 + .16, 5.0, 5.1, -6, 6, { tint: steel }); for (let i = 0; i < 3; i++) cyl(b, 'painted', .05, 12, s * (12.1 + i * .1), 5.17 + i * .05, 0, 'z', dark, 6);
      b.deco('painted', s * 11.75 - .22, s * 11.75 + .22, 8.6, 8.8, -2.6, 2.6, { tint: dark }); b.deco('lamp', s * 11.72 - .17, s * 11.72 + .17, 8.55, 8.6, -2.5, 2.5, { tint: [4.2, 2.0, .5] });
    }
    if (more === 1) for (const x of [-3.4, 3.4]) { const f = new THREE.CylinderGeometry(.85, .85, 4.2, 20, 1, true).rotateX(Math.PI / 2); b.mesh('metal', f, x, 17.0, 0, 0, { shade: 1, tint: [.55, .56, .55] }); f.dispose(); cyl(b, 'void', .8, .1, x, 17.0, 1.2, 'z', dark, 20); for (const z of [-1.5, 1.5]) b.deco('metal', x - .06, x + .06, 17.8, 19.2, z - .06, z + .06, { tint: steel }); }
    if (more === 2) { b.deco('painted', 12.2, 12.34, 0, 2.6, -1.2, 1.2, { tint: [.1, .4, .24] }); b.deco('lamp', 12.0, 12.2, 2.75, 3.35, -1.3, 1.3, { tint: [.25, 2.2, .8] }); b.deco('painted', -12.34, -12.0, .9, 2.3, -.5, .5, { tint: [.8, .12, .06] }); b.deco('lamp', -12.1, -11.98, 2.4, 2.6, -.3, .3, { tint: red }); }
  });
  const R = 50, tubes = [batch(ring(0), R, '隧道'), batch(ring(1), 8, '隧道'), batch(ring(2), 8, '隧道')];
  const dim = new THREE.MeshBasicMaterial({ color: new THREE.Color(.11, .06, .025), fog: false }), ends = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(21, 24).rotateY(i ? Math.PI : 0), dim); m.name = '隧道・深處'; m.userData.noAO = true; belt.add(m); return m; });   // 遠到看不清的那一頭
  // 洞口與山
  const mouth = solidGroup('隧道・洞口', (b) => {
    const s = new THREE.Shape(); s.moveTo(-21, -1); s.lineTo(-21, 24); s.lineTo(21, 24); s.lineTo(21, -1); s.lineTo(12.4, -1); s.lineTo(12.4, 7); s.absarc(0, 7, 12.4, 0, Math.PI, false); s.lineTo(-12.4, -1); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false, curveSegments: 20 }); b.mesh('concrete', g, 0, 0, -3, 0, { shade: 1, tint: [.86, .86, .82] }); g.dispose();
    b.deco('concrete', -22, 22, 24, 25.4, -3.4, .5, { tint: [.7, .7, .67] }); b.deco('hazard', -9, 9, 20.6, 21.2, .02, .04); for (const x of [-7, 7]) b.deco('lamp', x - .5, x + .5, 21.8, 22.4, .02, .1, { tint: amber });
  }, belt);
  const hill = (() => { const g = new THREE.PlaneGeometry(620, 420, 90, 60).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3), n = (x, z) => Math.sin(x * .031 + 1.3) * Math.cos(z * .027) * .5 + Math.sin(x * .083 + z * .061) * .25 + Math.sin(x * .21 - z * .17) * .12 + Math.sin(x * .47 + z * .39) * .06;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 210, front = THREE.MathUtils.smoothstep(-z, 0, 60), side = Math.exp(-((x / 190) ** 2)); let y = -40 + (66 + 90 * front) * side + n(x, z) * 26 * (.25 + front); if (Math.abs(x) < 23 && z > -14) y = Math.max(y, 26); p.setXYZ(i, x, y, z - 1); const k = .6 + .4 * n(x * 3.1, z * 2.7) + Math.random() * .16; c[i * 3] = .115 * k; c[i * 3 + 1] = .135 * k; c[i * 3 + 2] = .062 * k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.name = '隧道・山'; m.receiveShadow = true; m.userData.noAO = true; mouth.add(m); return m; })(); void hill;
  // 海：跟著路一起往後流
  const water = harborWater('z', 9e5), flow = { value: 0 }, old = water.onBeforeCompile;
  water.onBeforeCompile = (sh, r) => { old(sh, r); sh.uniforms.seaFlow = flow; sh.vertexShader = sh.vertexShader.replace('varying vec2 vSea;', 'varying vec2 vSea; uniform float seaFlow;').replace('(modelMatrix*vec4(transformed,1.0)).xz;', '(modelMatrix*vec4(transformed,1.0)).xz+vec2(seaFlow,0.);'); }; water.customProgramCacheKey = () => 'hauler-sea';
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 24, 24).rotateX(-Math.PI / 2), water); ocean.name = '跨海公路・海'; ocean.receiveShadow = true; ocean.userData.noAO = true; ocean.position.y = -26; ocean.onBeforeRender = () => { water.userData.seaTime.value = performance.now() * .001; }; belt.add(ocean);

  const cableY = (s) => { const t = ((s % PIER + PIER) % PIER) / PIER * 2 - 1; return 6 + (TOP - 6) * t * t; };
  let seen = NaN;
  // roll＝跑了幾公尺；portal＝洞口在前方幾公尺（還在隧道裡就給很大的數）
  function scroll(roll, portal) {
    const base = Math.floor(roll / SPAN); flow.value = roll % 5000;
    const at = (S, i, x, y, z, on = true, sy = 1) => S.set(i, on ? _m.compose(_p.set(x, y, z), _q.identity(), _s.set(1, sy, 1)) : none);
    for (let i = 0; i < N; i++) {
      const k = base + i - BACK, z = k * SPAN + H - roll, out = z - H > portal - 1; at(deck, i, 0, 0, z); at(wall, i, 0, 0, z); at(sea, i, 0, 0, z, out); if (seen !== base) bend.setXY(i, 0, (k % 4000) * SPAN + H);
      for (const s of [-1, 1]) {
        const a = V(s * 12.4, cableY(k * SPAN), z - H), c = V(s * 12.4, cableY((k + 1) * SPAN), z + H), j = i * 2 + (s > 0 ? 1 : 0), d = c.clone().sub(a), L = d.length();
        cable.set(j, out ? _m.compose(a.add(c).multiplyScalar(.5), _q.setFromUnitVectors(_e2.set(0, 0, 1), d.divideScalar(L)), _s.set(1, 1, L + .3)) : none);
        for (const q of [0, 1]) { const zz = z - H + 6 + q * 12, h = cableY(zz + roll); at(rope, i * 4 + (s > 0 ? 2 : 0) + q, s * 12.4, 0, zz, out && h > 3, h); }
      }
    }
    if (seen !== base) { bend.needsUpdate = true; seen = base; }
    const near = Math.round(roll / PIER); for (let i = 0; i < 2; i++) { const z = (near + i) * PIER - roll; at(tower, i, 0, 0, z, z > portal + 30 && z < 900); }
    const r0 = Math.floor(roll / RING) - 24, n = [0, 0, 0]; for (let i = 0; i < R; i++) { const k = r0 + i, z = k * RING + RING / 2 - roll, kind = k % 6 === 0 ? 1 : k % 6 === 3 ? 2 : 0; if (z + RING / 2 > portal + .1) continue; const S = tubes[kind]; if (n[kind] < S.n) at(S, n[kind]++, 0, 0, z); }
    tubes.forEach((S, k) => { for (let i = n[k]; i < S.n; i++) S.set(i, none); });
    for (const S of sets) S.done(); _s.set(1, 1, 1);
    ends[0].position.set(0, 6, -276); ends[0].visible = portal > -270; ends[1].position.set(0, 6, 312); ends[1].visible = portal > 312;
    mouth.visible = portal < 700 && portal > -900; mouth.position.z = portal;
    for (const S of tubes) for (const m of S.meshes) m.visible = portal > -200;
  }
  const _e2 = V();
  return { root, belt, cars, cradle, claws, open, erect, desks, lever, turn, scroll, ocean };
}
