// 敵機造型：一般機（黑裝甲、紅光邊線、背上一對折翼）、突擊機、重型機（雙肩長砲、腿部推進器）、王牌機（緋紅、長裙甲、大型火箭推進器）。
// 裝甲都用 armor-kit 的折面塊（角點 → 倒角、分件縫、蓋板、螺栓）；骨架名稱與欄位跟 mechs.js 其他機體相同。
// 四肢的角點一律「外側＝+x」，擺上去時依左右翻面。發光條是同一個網格裡的漆（金屬度 2＝自發光），不多一個 draw call。
import * as THREE from 'three';
import { chunk, trace, nozzle, sec, flip, shell, front } from './armor-kit.mjs';

// 骨架：比友機腿長、上身短，英雄比例
export const FOE_L = { pelvis: 10.4, hip: [1.5, -0.5, 0], knee: [0, -4.3, 0.1], ankle: [0, -4.2, -0.1], torso: [0, 0.7, 0], head: [0, 4.8, 0.35], shoulder: [3.3, 3.75, 0], elbow: -2.9, hand: -3.0 };
export const HEAVY_L = { ...FOE_L, pelvis: 9.6, hip: [1.75, -0.5, 0], knee: [0, -3.9, 0.1], ankle: [0, -3.8, -0.1], head: [0, 4.55, 0.45], shoulder: [3.6, 3.7, 0] };

const both = (list) => list.flatMap(([x, y, z]) => (x ? [[-x, y, z], [x, y, z]] : [[x, y, z]]));   // 左右對稱的角點
const back = (pts) => pts.map(([x, y, z]) => [x, y, -z]);
const PI = Math.PI;

// 前後對稱的外殼：外框 [[x,y]…]，z＝±z0 是全尺寸、±z1 縮成 k 倍
const wing = (o, z0, z1, k) => { const f = front(o, z0, z1, k); return [...f, ...back(f)]; };

export function buildFoe(m, S, kind, T) {
  const { blk, cyl, sph, prof, merge, at, nut, ribs, hose, rod, sten, digits, GROOVE } = T;
  const b = m.bones, A = m.add.bind(m);
  const heavy = kind === 'heavy', ace = kind === 'ace', ram = kind === 'brawler', grunt = kind === 'grunt';
  const GL = { c: new THREE.Color(...S.line), m: 2, r: .5 }, HOT = { c: new THREE.Color(...S.hot), m: 2, r: .5 };
  // 一塊裝甲；o.lid＝蓋板換色、o.pos／o.rot＝先轉再擺
  const put = (bone, pts, paint = S.main, o = {}) => {
    if (o.rot || o.pos) { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))).setPosition(...(o.pos || [0, 0, 0])), v = new THREE.Vector3(); pts = pts.map((p) => v.set(...p).applyMatrix4(M).toArray()); }
    const c = chunk(pts, { bolts: false, skip: (n) => Math.abs(n[1]) > .86, ...o });
    A(bone, c.body, paint);
    if (c.groove) A(bone, c.groove, GROOVE);
    if (c.lid) A(bone, c.lid, o.lid || paint);
    if (c.bolt) A(bone, c.bolt, S.frame);
    return c.faces;
  };
  const line = (bone, faces, path, dir, w = .11, paint = GL) => A(bone, trace(faces, path, dir, { w, step: .3 }), paint);
  // 發光百葉：凹框＋幾條亮線（面朝 +Z）
  const slots = (bone, w, h, n, pos, rot = [0, 0, 0]) => {
    A(bone, merge([at(blk(w + .22, .1, .16, .03), [0, h / 2 + .05, .02]), at(blk(w + .22, .1, .16, .03), [0, -h / 2 - .05, .02]), at(blk(.1, h, .16, .03), [w / 2 + .06, 0, .02]), at(blk(.1, h, .16, .03), [-w / 2 - .06, 0, .02])]), S.second, pos, rot);
    A(bone, blk(w, h, .04, .01), S.dark, pos, rot);
    for (let k = 0; k < n; k++) A(bone, at(blk(w * .82, h / n * .34, .05, .012), [0, -h / 2 + (k + .5) * h / n, .025]), GL, pos, rot);
  };
  // 噴嘴（花瓣外罩、內壁、渦輪）＋登記火焰
  const jet = (bone, r, len, pos, rot, flame, petals = 10) => {
    const g = nozzle(r, len, { petals, ring: 2 });
    A(bone, g.outer, S.jet || S.frame, pos, rot); A(bone, g.inner, S.dark, pos, rot); A(bone, g.hub, S.frame, pos, rot);
    A(bone, at(cyl(r * .5, r * .5, .05, 12), [0, len * .02, 0]), HOT, pos, rot);
    A(bone, cyl(r * 1.02, r * .8, len * .4, 14), S.frame, pos.map((v, i) => v + [0, Math.cos(rot[0]) * len * .2, Math.sin(rot[0]) * len * .2][i]), rot);
    if (!flame) return;
    const e = new THREE.Vector3(0, -len * .75, 0).applyEuler(new THREE.Euler(...rot));
    m.nozzles.push({ bone, pos: [pos[0] + e.x, pos[1] + e.y, pos[2] + e.z], rot, r: r * .86, len: flame });
  };
  const disc = (bone, x, y, z, r, sx) => { A(bone, cyl(r, r * 1.05, .16, 14), S.frame, [x * sx, y, z], [0, 0, PI / 2]); A(bone, cyl(r * .55, r * .55, .2, 6), S.dark, [(x + .02) * sx, y, z], [0, 0, PI / 2]); };
  const ctx = { m, S, T, b, A, put, line, slots, jet, disc, GL, HOT, heavy, ace, ram, grunt };

  for (const [n, sx] of [['R', -1], ['L', 1]]) { leg(ctx, n, sx); arm(ctx, n, sx); }
  hips(ctx); chest(ctx);
  if (heavy) artillery(ctx); else if (ace) boosters(ctx); else pack(ctx);
  head(ctx); weapon(ctx);
  m.units = ace ? ['01'] : T.UNITS;
  m.height = 18; m.footToe = 2.7; m.footHeel = 2.0;
  if (heavy) m.root.scale.setScalar(1.25);
}

function leg({ m, S, T: K, GL, b, A, put, line, slots, jet, disc, heavy, ace, ram }, n, sx) {
  const T = { ...K, GL }, { cyl, sph, blk, ribs, digits } = K, ank = b['ankle' + n], kn = b['knee' + n], hp = b['hip' + n], F = (p) => flip(sx, p), X = [sx, 0, 0];
  const w = heavy ? 1.18 : 1, W = (p) => p.map(([x, y, z]) => [x * w, y, z]);
  // ---- 腳
  put(ank, both([[1.05, -1.4, -2.1], [1.3, -1.4, .2], [.95, -1.4, 3.05], [1.05, -1.16, -2.1], [1.3, -1.16, .2], [.95, -1.16, 3.05]]).map(([x, y, z]) => [x * w, y, z]), S.sole, { panel: 0, bevel: .05 });
  put(ank, W(both([[1.15, -1.18, .5], [.88, -1.18, 2.5], [.78, -.6, 2.45], [1.05, -.3, .6], [.62, .3, .7], [.5, -.38, 2.3]])), S.main);
  put(ank, W(both([[.95, -1.2, 2.2], [.72, -1.2, 3.15], [.6, -.84, 3.15], [.72, -.48, 2.25]])), S.second, { panel: 0 });
  const g = put(ank, F(W(shell([[-.95, -1.2], [1.75, -1.2], [1.6, -.62], [.55, .35], [-.75, .4]], .92, 1.5, .72))), S.main);
  if (!heavy && !ace) line(ank, g, F([[0, .12, .15], [0, -.1, .55], [0, -.72, 1.35]]), X, .1);
  put(ank, F(W(shell([[-.8, -1.2], [1.3, -1.2], [1.1, -.6], [.4, .2], [-.6, .25]], -.92, -1.34, .72))), S.second, { panel: 0 });
  put(ank, W([...sec(-1.2, -.85, .85, -2.35, -.7, .22), ...sec(-.1, -.66, .66, -1.95, -.6, .16)]), S.second);
  slots(ank, .8, .42, 2, [0, -.66, -2.2], [.2, PI, 0]);
  A(ank, cyl(.66, .66, 1.9 * w, 14), S.frame, [0, 0, 0], [0, 0, PI / 2]); disc(ank, 1.02 * w, .05, 0, .44, sx); disc(ank, -1.0 * w, .05, 0, .4, sx);
  put(ank, W(both([[.72, 1.5, .25], [.66, 1.42, .85], [.5, -.1, 2.12], [.52, -.42, 1.95], [.78, .1, .4]])), S.main, { bevel: .06 });
  // ---- 膝與小腿
  A(kn, cyl(.62, .5, 3.7, 12), S.frame, [0, -2.05, 0]); A(kn, ribs(-3.0, -3.75, 4, .56, .13, 12), S.dark);
  A(kn, cyl(.74, .74, 1.7 * w, 14), S.frame, [0, 0, 0], [0, 0, PI / 2]); disc(kn, .92 * w, 0, 0, .5, sx); disc(kn, -.9 * w, 0, 0, .46, sx);
  put(kn, W(both([[.44, 1.75, .85], [.42, 1.7, 1.42], [.72, .5, 1.72], [.78, .45, .75], [.56, -1.75, 1.78], [.6, -1.75, 1.0], [.66, -.6, 1.98]])), S.main, { bolts: true });
  put(kn, W(both([[.2, .1, 1.7], [.2, .1, 1.98], [.17, -1.3, 1.75], [.17, -1.3, 2.02]])), S.dark, { panel: 0, bevel: .04 });
  if (ace) A(kn, blk(.13, 1.0, .12, .03), T.GL, [0, -.6, 2.03], [.03, 0, 0]);
  put(kn, W(both([[.66, -1.45, .95], [.62, -1.42, 1.72], [1.05, -2.55, 2.12], [1.42, -3.72, 1.78], [1.34, -3.78, .35], [1.0, -2.0, .35]])), S.main, { bolts: true });
  put(kn, W(both([[.5, .55, -.9], [.58, -.35, -1.72], [.54, -2.2, -1.62], [.5, -2.2, -.5], [.55, .5, -.4]])), S.second);
  put(kn, W(both([[.62, -2.35, -1.0], [.66, -2.45, -1.66], [.95, -3.72, -2.02], [.9, -3.85, -.9]])), S.main);
  if (heavy) {
    // 粗腿：外側大護甲、兩側各一支筒狀推進器
    put(kn, F(shell([[1.0, .9], [-.3, 1.25], [-1.5, .7], [-1.7, -.7], [-1.1, -1.5], [.6, -1.6], [1.15, -.4]], .95, 1.95, .7)), S.main, { bolts: true });
    put(kn, F(shell([[1.0, -1.9], [-.6, -1.8], [-1.2, -2.8], [-.8, -3.8], [.8, -3.8]], 1.1, 1.75, .74)), S.main);
    for (const [x, z] of [[1.72, -.85], [-.95, -1.55], [.55, -1.95]]) {
      A(kn, cyl(.5, .56, 1.5, 14), S.frame, [x * sx, -1.35, z], [.22, 0, 0]);
      for (const y of [-.9, -1.5]) A(kn, cyl(.6, .6, .16, 14), S.dark, [x * sx, y, z - (y + 1.35) * .22], [.22, 0, 0]);
      jet(kn, .52, .95, [x * sx, -2.05, z - .17], [.22, 0, 0], x === .55 ? 0 : 3.4);
    }
  } else {
    const pod = put(kn, F(shell([[.72, .75], [-.35, 1.25], [-1.45, .8], [-2.0, -.35], [-1.5, -2.0], [-.55, -2.85], [.25, -1.6], [.9, -.35]], .72, 1.72, .56)), S.main);
    if (!ace) line(kn, pod, F([[0, -2.25, .02], [0, -.75, .3], [0, -.45, .02], [0, -1.65, -1.05]]), X, .11);
    const inn = put(kn, F(shell([[.62, .6], [-.35, 1.0], [-1.3, .6], [-1.7, -.35], [-1.3, -1.7], [-.5, -2.4], [.25, -1.4], [.8, -.3]], -.72, -1.34, .56)), S.second);
    if (!ace) line(kn, inn, F([[0, -1.85, 0], [0, -.65, .25], [0, -.4, 0]]), [-sx, 0, 0], .09);
    put(kn, F(shell([[1.25, -2.3], [.1, -2.15], [-.35, -2.95], [-.05, -3.95], [1.05, -3.85]], .95, 1.58, .72)), S.second);
    put(kn, F(shell([[-.45, -2.5], [-1.4, -2.65], [-2.05, -3.5], [-1.35, -4.2], [-.35, -3.75]], .8, 1.4, .72)), S.main);
    jet(kn, .42, .7, [0, -2.32, -1.72], [.62, 0, 0], 3.0, 8);
  }
  m.piston(kn, [sx * .62, .45, .55], [sx * .6, -1.2, .7], .1, S);
  // ---- 大腿
  A(hp, sph(.95, 12, 8), S.frame); A(hp, cyl(.62, .56, 3.9, 12), S.frame, [0, -2.1, .02]);
  put(hp, F([...sec(-.4, -.72, 1.0, -.95, .95, .36), ...sec(-1.9, -.86, 1.08, -1.05, 1.08, .4), ...sec(-3.45, -.7, .74, -.72, .82, .3)].map(([x, y, z]) => [x * w, y, z])), S.second, { panel: 1.4 });
  put(hp, W(front([[-.62, -.7], [.62, -.7], [.74, -2.2], [.42, -3.2], [-.42, -3.2], [-.74, -2.2]], .85, 1.36, .74)), S.main);
  put(hp, F(W(shell([[.6, -.85], [-.6, -.85], [-.72, -2.2], [-.3, -3.1], [.35, -3.1], [.72, -2.2]], .95, 1.32, .76))), S.main, { panel: 0 });
  m.label(hp, digits('00', .5, { face: sx > 0 ? 'x' : '-x', tint: 1, variable: true }), S.main, [sx * (1.32 * w + .015), -1.95, 0]);
  for (const x of [-.4, .4]) m.piston(hp, [x, -.9, -.95], [x, -3.7, -.72], .12, S);
}

function hips({ m, S, T, b, A, put, line, slots, jet, heavy, ace, GL }) {
  const { blk, cyl, sph } = T, pv = b.pelvis;
  put(pv, [...sec(-.85, -1.05, 1.05, -.9, .85, .25), ...sec(.1, -1.75, 1.75, -1.15, 1.1, .3), ...sec(.85, -1.5, 1.5, -1.05, 1.05, .3)], S.frame, { panel: 0 });
  put(pv, both([[.4, 1.0, .95], [.4, .95, 1.72], [.5, -.35, 2.05], [.3, -2.0, 1.78], [.28, -2.05, 1.2], [.44, -.5, .9]]), S.second, { bolts: true });
  put(pv, both([[.52, -.55, -.7], [.52, -.55, .8], [.26, -2.2, .75], [0, -3.5, .15], [.28, -2.2, -.4]]), S.second);
  for (const sx of [-1, 1]) {
    const F = (p) => flip(sx, p);
    if (!ace) {
      const f = put(pv, F(front([[.52, .78], [1.62, .78], [2.0, -.25], [1.78, -1.3], [1.12, -2.55], [.56, -1.85]], 1.12, 1.9, .82)), S.main, { rot: [-.1, 0, 0], bolts: heavy });
      if (!heavy) line(pv, f, F([[.72, -1.05, 0], [1.08, -1.85, 0], [1.58, -1.0, 0]]), [0, 0, 1], .1);
      const s = put(pv, F(shell([[.95, .55], [-.95, .55], [-1.4, -.55], [-.95, -2.3], [-.35, heavy ? -2.6 : -3.4], [.55, -1.9], [1.15, -.55]], 1.72, 2.4, .62)), S.main, { rot: [0, 0, sx * .13] });
      if (!heavy) line(pv, s, F([[0, -.35, .55], [0, -1.3, .1], [0, -2.2, -.3]]), [sx, 0, 0], .1);
    }
    put(pv, F(back(front([[.5, .7], [1.75, .7], [2.05, -.4], [1.7, -1.75], [.55, -1.55]], 1.02, 1.62, .84))), S.main, { rot: [.1, 0, 0] });
    // 後裙下的噴口盒
    if (!ace) {
      put(pv, [...sec(-1.95, sx * 1.05 - .5, sx * 1.05 + .5, -2.35, -1.3, .14), ...sec(-1.0, sx * 1.05 - .56, sx * 1.05 + .56, -2.45, -1.3, .14)], S.second, { panel: 0 });
      slots(pv, .7, .5, 3, [sx * 1.05, -1.5, -2.42], [.12, PI, 0]);
      m.nozzles.push({ bone: pv, pos: [sx * 1.05, -1.9, -2.2], rot: [.7, 0, 0], r: .42, len: 3.2 });
    }
    A(pv, cyl(.24, .24, 1.3, 10), S.frame, [sx * 1.15, .7, 1.05], [0, 0, PI / 2]);
  }
  // 後腰中央塊
  put(pv, both([[.5, 1.0, -1.0], [.55, .85, -1.95], [.52, -.7, -2.3], [.42, -1.0, -1.1]]), S.second);
  slots(pv, .5, .42, 2, [0, -.25, -2.25], [-.15, PI, 0]);
}

function chest({ m, S, T, b, A, put, line, slots, heavy, ace, ram, GL }) {
  const { blk, cyl, sph, ribs, sten, digits, prof } = T, t = b.torso, X = heavy ? 1.12 : 1, w = (p) => p.map(([x, y, z]) => [x * X, y, z]);
  A(t, cyl(1.0, 1.05, 1.5, 14), S.frame, [0, .35, 0]); A(t, ribs(-.05, .75, 4, 1.05, .15, 14), S.dark);
  put(t, w([...sec(.35, -1.0, 1.0, -.85, 1.1, .3), ...sec(1.6, -1.45, 1.45, -1.15, 1.42, .4)]), S.second);
  put(t, w([...sec(1.45, -1.62, 1.62, -1.25, 1.2, .4), ...sec(3.0, -2.25, 2.25, -1.5, 1.55, .5), ...sec(4.45, -1.85, 1.85, -1.35, 1.0, .5)]), S.second, { panel: 0 });
  // 胸口中央 V 形甲
  const v = put(t, both([[.88, 4.35, 1.15], [.8, 4.1, 1.95], [.62, 2.9, 2.62], [.2, .95, 1.75], [.24, .95, 1.1], [.9, 3.2, 1.2]]), S.main, { bevel: .08, panel: heavy ? 1.1 : 9 });
  for (const sx of [-1, 1]) {
    const F = (p) => flip(sx, w(p));
    if (heavy) {
      put(t, F(front([[.72, 4.05], [2.5, 3.9], [2.7, 2.7], [2.3, 1.95], [.9, 2.05]], .9, 2.55, .82)), S.main, { bolts: true, panel: 9 });
      slots(t, 1.05, .95, 4, [sx * 1.86, 2.98, 2.58]);
      put(t, F(front([[1.2, 4.2], [2.3, 4.05], [2.4, 3.72], [1.15, 3.78]], 1.0, 2.78, .92)), S.second, { panel: 0 });
    } else {
      if (!ace) line(t, v, flip(sx, [[.6, 3.35, 0], [.2, 1.75, 0], [.02, 1.75, 0]]), [0, 0, 1], .1);
      put(t, F(front([[.72, 4.05], [2.3, 3.85], [2.45, 2.9], [1.95, 2.1], [.95, 2.3]], .9, 2.35, .78)), S.main, { panel: 9 });
      if (ace) slots(t, 1.0, .5, 3, [sx * 1.6, 3.02, 2.38], [0, 0, sx * .08]);
      else { A(t, blk(.95, .34, .12, .05), S.dark, [sx * 1.58, 3.05, 2.3], [0, sx * .06, sx * .08]); A(t, blk(.8, .13, .1, .03), GL, [sx * 1.58, 3.05, 2.36], [0, sx * .06, sx * .08]); }
      put(t, F(front([[.75, 2.25], [1.75, 2.0], [1.5, 1.2], [.6, 1.05]], .9, 1.85, .8)), S.second, { panel: 0 });
    }
    // 肩帶、側胴
    put(t, F([[.82, 4.35, -1.1], [.82, 4.2, 1.35], [1.75, 4.2, -1.1], [1.75, 3.95, 1.45], [.95, 4.95, -.9], [.95, 4.85, .75], [1.6, 4.9, -.9], [1.6, 4.78, .75]]), S.main, { panel: .8, skip: (q) => q[1] < .6 });
    put(t, F(shell([[1.1, .95], [-1.0, .95], [-1.3, 2.9], [1.15, 2.9]], 1.35, 2.35, .84)), S.second);
    m.vent(t, 1.1, .7, 4, S, [sx * 2.33 * X, 2.05, 0], [0, sx * PI / 2, 0]);
    A(t, cyl(.82, .86, 1.0, 14), S.frame, [sx * 2.55, 3.75, 0], [0, 0, PI / 2]);
    m.label(t, sx > 0 ? digits('00', .42, { tint: 1, variable: true }) : sten('agx9', .8, .2, { tint: 1 }), S.main, [sx * 1.62 * X, 3.52, 2.365]);
  }
  if (!heavy) { put(t, both([[.5, 3.95, 1.7], [.46, 3.95, 2.16], [.42, 3.0, 2.72], [.44, 3.0, 2.2]]), ace ? S.second : S.accent, { panel: 0, bevel: .05 }); put(t, both([[.16, 2.5, 2.2], [.14, 2.5, 2.62], [.1, 1.35, 2.1], [.12, 1.35, 1.6]]), S.second, { panel: 0, bevel: .04 }); }
  // 領口、脖子
  put(t, both([[.7, 4.25, 1.0], [.62, 4.72, 1.35], [.4, 4.25, 1.75], [.72, 4.75, .7]]), S.second, { panel: 0 });
  A(t, cyl(.52, .6, .9, 12), S.frame, [0, 4.7, .3]); A(t, ribs(4.55, 4.95, 3, .56, .1, 12), S.dark, [0, 0, .3]);
}

function arm({ m, S, T, b, A, put, line, slots, disc, heavy, ace, ram, GL }, n, sx) {
  const { blk, cyl, sph, ribs, digits, sten } = T, sh = b['shoulder' + n], el = b['elbow' + n], F = (p) => flip(sx, p), Z = (x, y, ...zs) => zs.flatMap((z) => [[x, y, z], [x, y, -z]]);
  A(sh, sph(.88, 12, 8), S.frame);
  let f;
  if (heavy) {
    f = put(sh, F(wing([[-.7, 1.3], [.4, 1.75], [1.45, 1.55], [1.9, .4], [1.55, -1.05], [-.6, -.85]], 1.35, 1.8, .76)), S.main, { bolts: true, skip: null });
    put(sh, F(wing([[1.35, 1.2], [1.95, .9], [2.25, .1], [2.0, -1.5], [1.45, -1.6]], 1.0, 1.3, .8)), S.second, { panel: .8 });
    put(sh, F(wing([[-.4, 1.35], [.45, 1.98], [1.3, 1.8], [1.2, 1.3]], .75, .95, .9)), S.second, { panel: .5, skip: null });
  } else {
    f = put(sh, F(wing([[-.75, .95], [.5, 1.38], [2.05, 1.92], [2.42, 1.35], [1.75, -.45], [.45, -.78], [-.65, -.4]], 1.05, 1.62, .74)), S.main, { bolts: ace, skip: null });
    put(sh, F(wing([[.2, 1.2], [1.95, 1.8], [1.75, 2.12], [.35, 1.6]], .5, .68, .9)), ace ? S.yellow : S.second, { panel: 0 });
    put(sh, F(wing([[1.7, 1.2], [2.3, 1.6], [2.62, 1.05], [2.0, -.55], [1.7, -.3]], .62, .82, .82)), S.second, { panel: .6 });
    put(sh, F([...Z(-.3, -.5, 1.05), ...Z(1.35, -.45, .85), ...Z(1.2, -1.25, .8), ...Z(-.1, -1.25, .95)]), S.second, { panel: 0 });
    if (!ace) for (const d of [1, -1]) line(sh, f, F([[.2, .42, 0], [1.0, .62, 0], [1.85, 1.1, 0]]), [0, 0, d], .11);
  }
  m.label(sh, digits('00', .8, { face: 'y', tint: 1, variable: true }).rotateY(PI / 2 * -sx), S.main, [sx * 1.1, (heavy ? 1.68 : 1.68), 0], [0, 0, sx * (heavy ? -.24 : .3)]);
  // 上臂
  A(sh, cyl(.5, .48, 2.4, 12), S.frame, [0, -1.6, 0]);
  put(sh, F([...sec(-.85, -.56, .64, -.62, .62, .2), ...sec(-1.7, -.6, .72, -.7, .7, .22), ...sec(-2.35, -.46, .54, -.56, .56, .18)]), S.main, { panel: .7 });
  A(el, cyl(.56, .56, 1.35, 14), S.frame, [0, 0, 0], [0, 0, PI / 2]); disc(el, .74, 0, 0, .42, sx); disc(el, -.72, 0, 0, .4, sx);
  // 前臂
  const k = heavy ? 1.2 : ram ? 1.22 : 1, K = (p) => p.map(([x, y, z]) => [x * k, y, z * k]);
  A(el, cyl(.5, .46, 2.9, 12), S.frame, [0, -1.5, 0]);
  put(el, F(K([...sec(-.38, -.58, .66, -.72, .72, .24), ...sec(-1.3, -.7, .8, -.92, .86, .3), ...sec(-2.45, -.56, .62, -.68, .72, .24)])), S.second);
  const p = put(el, F(K(shell([[.72, .15], [-.55, .95], [-1.2, .55], [-1.15, -.7], [-.7, -2.35], [.62, -2.25], [.92, -1.0]], .6, 1.24, .66))), S.main, { bolts: heavy });
  if (!heavy && !ace) line(el, p, F([[0, .2, -.45], [0, -.9, -.2], [0, -1.95, .15]]), [sx, 0, 0], .1);
  put(el, K(front([[-.5, -.55], [.5, -.55], [.6, -1.4], [.4, -2.3], [-.4, -2.3], [-.6, -1.4]], .7, 1.08, .76)), S.main, { panel: .7 });
  put(el, F(K([...sec(-2.42, -.66, .72, -.78, .8, .26), ...sec(-2.9, -.56, .62, -.66, .68, .22)])), S.main, { panel: 0 });
  if (ram) {
    // 突擊機：拳甲往前包住手背
    put(b['hand' + n], F([...sec(.25, .35, 1.05, -.85, .95, .2), ...sec(-1.35, .45, .95, -.6, 1.05, .2)]), S.main);
    put(b['hand' + n], both([[.62, .1, .75], [.62, .1, 1.35], [.55, -1.25, 1.5], [.5, -1.2, 1.05]]), S.accent, { panel: 0 });
  }
  m.buildHand(b['hand' + n], S, sx, true);
}

// 一般機、突擊機的背包：兩個推進器箱、上方穩定片、一對折翼
function pack({ m, S, T, b, A, put, line, slots, jet, ram, GL }) {
  const { blk, cyl, rod } = T, bk = b.back;
  put(bk, [...sec(1.3, -1.5, 1.5, -1.9, -1.1, .2), ...sec(4.5, -1.6, 1.6, -1.9, -1.0, .2)], S.frame, { panel: 0 });
  put(bk, [...sec(1.9, -.5, .5, -2.75, -1.6, .16), ...sec(3.9, -.58, .58, -2.9, -1.6, .16), ...sec(4.85, -.45, .45, -2.4, -1.4, .14)], S.second);
  m.wings = [];
  for (const sx of [-1, 1]) {
    const F = (p) => flip(sx, p);
    put(bk, F([...sec(1.75, .74, 1.86, -3.0, -1.5, .2), ...sec(3.9, .66, 2.0, -3.3, -1.4, .24), ...sec(4.75, .85, 1.8, -2.75, -1.4, .2)]), S.main, { skip: (n) => n[1] < -.5 || n[2] < -.7 });
    slots(bk, .72, 1.05, 4, [sx * 1.33, 3.0, -3.22], [.13, PI, 0]);
    jet(bk, .62, 1.0, [sx * 1.3, 1.62, -2.5], [.42, 0, 0], 6, 10);
    put(bk, F([[.98, 4.6, -2.7], [1.7, 4.6, -2.7], [.98, 4.6, -1.6], [1.7, 4.6, -1.6], [1.18, 7.4, -2.75], [1.52, 7.4, -2.75], [1.18, 7.2, -2.1], [1.52, 7.2, -2.1]]), S.second);
    for (let k = 0; k < 3; k++) A(bk, blk(.38, .1, .12, .02), S.frame, [sx * 1.35, 5.4 + k * .5, -1.78 - k * .16], [.2, 0, 0]);
    A(bk, rod([sx * 1.7, 3.7, -2.1], [sx * 3.0, 4.3, -2.5], .3, .24, 10), S.frame); A(bk, cyl(.42, .42, .9, 12), S.frame, [sx * 3.0, 4.3, -2.5], [PI / 2, 0, 0]);
    // 折翼：先當成直立的盾，再往外下方斜（x 隨高度剪切）；推進時由 vector-thrust 打開
    const g = new THREE.Group(); g.name = 'binder'; g.position.set(sx * 3.0, 4.3, -2.5); bk.add(g); m.wings.push({ g, sx, hang: true });
    const lean = (p, dx = 0) => flip(sx, p.map(([x, y, z]) => [x + dx - y * .17, y, z])), s = ram ? .62 : 1, O = (list) => list.map(([z, y]) => [z, y * s]);
    const f = put(g, lean(shell(O([[.75, 2.7], [.05, 4.1], [-.85, 3.5], [-1.95, .9], [-1.75, -2.6], [-1.15, -8.0], [-.2, -4.7], [.8, -1.7], [1.15, .6]]), .3, 1.12, .58)), S.main, { panel: 2.4 });
    put(g, lean(shell(O([[.2, 2.2], [-1.5, 2.6], [-2.6, .4], [-2.4, -2.8], [-1.75, -6.4], [-.6, -3.2]]), -.12, .42, .7)), S.second, { panel: 2 });
    put(g, lean(shell(O([[.95, 1.7], [.2, 3.55], [-.7, 3.1], [-.45, 1.3], [.5, .5]]), .6, 1.34, .66)), S.main, { panel: 1 });
    line(g, f, lean(O([[.05, 1.0], [.1, -.1], [-.62, -1.5], [-.95, -4.4], [-1.1, -7.2]]).map(([z, y]) => [0, y, z])), [sx, 0, 0], .17);
    put(g, lean([[-.3, -.6, -.6], [-.3, .6, -.6], [-.3, -.6, .5], [-.3, .6, .5], [.35, -.5, -.5], [.35, .5, -.5], [.35, -.5, .4], [.35, .5, .4]]), S.frame, { panel: 0 });
  }
}

// 重型機：背後大型動力箱、兩側彈藥／散熱艙、跨過雙肩的長砲
function artillery({ m, S, T, b, A, put, slots, jet, GL }) {
  const { blk, cyl, lathe } = T, bk = b.back, oct = (r) => Array.from({ length: 8 }, (_, k) => { const a = (k + .5) * PI / 4; return [Math.cos(a) * r, Math.sin(a) * r]; });
  put(bk, [...sec(1.1, -1.8, 1.8, -2.2, -1.0, .3), ...sec(4.6, -2.1, 2.1, -2.3, -1.0, .3)], S.frame, { panel: 0 });
  put(bk, [...sec(2.3, -1.15, 1.15, -3.5, -1.8, .3), ...sec(3.6, -1.4, 1.4, -3.7, -1.8, .35), ...sec(4.9, -1.1, 1.1, -3.1, -1.6, .3)], S.second, { bolts: true });
  for (const sx of [-1, 1]) {
    const F = (p) => flip(sx, p);
    put(bk, F([...sec(1.0, .25, 1.55, -3.0, -1.5, .2), ...sec(2.2, .2, 1.75, -3.35, -1.5, .22)]), S.second, { panel: 0 }); slots(bk, .8, .55, 3, [sx * .92, 1.6, -3.22], [.28, PI, 0]);
    jet(bk, .66, 1.0, [sx * 1.95, 1.5, -2.6], [.45, 0, 0], 6, 10);
    // 側艙
    A(bk, cyl(.55, .55, 2.0, 12), S.frame, [sx * 2.6, 3.6, -1.9], [0, 0, PI / 2]);
    put(bk, F([...sec(.6, 3.0, 5.0, -3.3, -1.35, .4), ...sec(1.5, 2.85, 5.35, -3.7, -1.15, .5), ...sec(4.1, 2.85, 5.45, -3.7, -1.1, .55), ...sec(5.1, 3.1, 4.9, -3.2, -1.4, .4)]), S.main, { bolts: true });
    slots(bk, 1.2, .5, 3, [sx * 4.1, 1.02, -3.62], [.36, PI, 0]); m.vent(bk, 1.3, 1.5, 7, S, [sx * 4.15, 2.9, -1.1], [0, 0, 0]); m.vent(bk, 1.5, 1.5, 7, S, [sx * 5.43, 2.8, -2.4], [0, sx * PI / 2, 0]);
    m.nozzles.push({ bone: bk, pos: [sx * 4.1, .5, -3.2], rot: [.5, 0, 0], r: .55, len: 4.4 });
    // 肩砲：砲座、分段八角砲管、砲口、後方散熱口
    const c = [sx * 2.75, 6.15, 0], R = [-.05, 0, 0], tube = (r, z0, z1, paint, o = {}) => put(bk, [...oct(r).map(([x, y]) => [x, y, z0]), ...oct(o.r1 || r).map(([x, y]) => [x, y, z1])], paint, { pos: c, rot: R, skip: null, panel: 0, bevel: .05, ...o });
    put(bk, F([...sec(4.6, 2.1, 3.4, -2.6, -.6, .2), ...sec(5.6, 2.2, 3.3, -2.3, -.7, .2)]), S.frame, { panel: 0 });
    put(bk, both([[.78, -.8, -3.6], [.78, .72, -3.6], [.88, -.85, -.6], [.88, .85, -.6], [.62, -.6, .7], [.62, .75, .6]]), S.main, { pos: c, rot: R, bolts: true, skip: (n) => n[1] < -.7 });
    slots(bk, 1.05, .95, 4, [c[0], c[1] - .2, -3.66], [0, PI, 0]);
    tube(.56, .5, 2.6, S.weapon); tube(.64, 1.0, 1.35, S.second); tube(.64, 1.9, 2.2, S.second); tube(.46, 2.5, 4.3, S.weapon, { r1: .42 }); tube(.52, 3.2, 3.45, S.second); tube(.42, 4.2, 4.9, S.weapon, { r1: .56 }); tube(.6, 4.85, 5.45, S.weapon);
    // 砲口：厚壁圓環＋裡面全黑
    A(bk, lathe([[.36, 0], [.36, .42], [.4, .47], [.52, .47], [.56, .42], [.56, 0]], 16), S.frame, [c[0], c[1] + .27, 5.4], [PI / 2 - .05, 0, 0]);
    A(bk, cyl(.38, .38, .06, 12), S.dark, [c[0], c[1] + .27, 5.47], [PI / 2 - .05, 0, 0]);
    A(bk, blk(.1, .16, .9, .03), GL, [c[0] + sx * .58, c[1] + .1, 1.62], [-.05, 0, 0]);
  }
}

// 王牌機：一對黑金火箭推進器、外側緋紅長翼、拖在身後的長裙甲
function boosters({ m, S, T, b, A, put, slots, jet, GL, HOT }) {
  const { blk, cyl, lathe, rod } = T, bk = b.back, pv = b.pelvis;
  put(bk, [...sec(1.2, -1.5, 1.5, -1.9, -1.0, .2), ...sec(4.5, -1.6, 1.6, -1.9, -1.0, .2)], S.frame, { panel: 0 });
  put(bk, [...sec(1.9, -.62, .62, -3.0, -1.6, .18), ...sec(4.2, -.72, .72, -3.2, -1.6, .2), ...sec(5.4, -.55, .55, -2.6, -1.4, .16)], S.second, { bolts: true }); slots(bk, .7, 1.0, 5, [0, 2.7, -3.16], [.08, PI, 0]);
  m.wings = [];
  for (const sx of [-1, 1]) {
    const F = (p) => flip(sx, p), x = sx * 2.35, z = -3.1;
    A(bk, rod([sx * .9, 3.6, -2.2], [sx * 1.6, 3.6, -2.7], .36, .36, 10), S.frame); put(bk, F([...sec(3.0, .95, 1.5, -3.2, -2.2, .1), ...sec(4.2, .95, 1.5, -3.2, -2.2, .1)]), S.second, { panel: 0 });
    // 火箭筒：黑色筒身、束環、金色頸環
    A(bk, lathe([[.001, 9.1], [.55, 9.05], [.84, 8.75], [.98, 8.2], [1.0, 3.4], [.94, 3.3]].reverse(), 18), S.second, [x, 0, z]);
    for (const [y, r, h, p] of [[8.0, 1.05, .3, S.yellow], [6.7, 1.05, .22, S.frame], [5.2, 1.07, .55, S.frame], [3.6, 1.06, .75, S.yellow]]) A(bk, cyl(r, r, h, 18), p, [x, y, z]);
    for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2 + .3; A(bk, blk(.2, 2.1, .1, .03), S.frame, [x + Math.sin(a) * 1.0, 6.0, z + Math.cos(a) * 1.0], [0, a, 0]); A(bk, blk(.26, .5, .1, .03), S.dark, [x + Math.sin(a + .5) * .99, 4.5, z + Math.cos(a + .5) * .99], [0, a + .5, 0]); }
    jet(bk, 1.0, 1.7, [x, 3.15, z], [.1, 0, 0], 8.5, 14);
    // 外側長翼
    put(bk, F(shell([[-1.7, 7.4], [-2.5, 8.3], [-3.7, 5.6], [-4.1, 3.0], [-3.6, .2], [-3.0, -1.2], [-2.3, 1.6], [-1.75, 4.6]], 3.55, 4.25, .7).map(([a, y, c]) => [a + (4 - y) * .12, y, c])), S.main, { panel: 1.6 });
    put(bk, F(shell([[-1.9, 5.8], [-3.2, 5.6], [-3.4, 2.2], [-2.7, -.2], [-2.1, 2.2]], 3.3, 3.75, .8).map(([a, y, c]) => [a + (4 - y) * .1, y, c])), S.second, { panel: 0 });
    // 裙甲：前片到大腿中段，後片拖到小腿；下緣金邊
    const trim = (bone, a, o) => put(bone, a, S.yellow, { panel: 0, bevel: .035, ...o });
    put(pv, F(front([[.5, .8], [1.55, .8], [1.75, -.9], [1.62, -2.7], [1.05, -3.5], [.62, -1.6]], 1.15, 1.8, .84)), S.main, { rot: [-.1, 0, 0] });
    trim(pv, F(front([[.8, -2.45], [1.06, -3.1], [1.62, -2.35], [1.68, -2.75], [1.05, -3.75], [.72, -2.6]], 1.1, 1.72, .97)), { rot: [-.1, 0, 0] });
    put(pv, F(shell([[1.2, .6], [-.4, .6], [-.6, -1.2], [.3, -2.9], [1.3, -1.4]], 1.75, 2.35, .72)), S.second, { rot: [0, 0, sx * .16] });
    put(pv, F(shell([[.9, .7], [-1.0, .7], [-1.2, -.7], [-.2, -1.9], [1.0, -.8]], 1.95, 2.6, .7)), S.main, { rot: [0, 0, sx * .2] });
    const g = new THREE.Group(); g.name = 'coat'; g.position.set(sx * 1.35, .5, -1.3); pv.add(g); m.wings.push({ g, sx, hang: true, soft: .55 });
    // 一片長甲：上窄下寬，往外往後斜；q(u 橫向 0–1, v 由上往下 0–1, 厚度)
    const q = (u, v, d) => [.1 + v * 2.3 + (u - .5) * (.9 + v * 1.1) * .55 + d * .8, -v * 6.4, .5 - v * 2.1 - (u - .5) * (1.7 + v * 1.7) - d * .35];
    const slab = (uv, d0, d1) => F(uv.flatMap(([u, v]) => [q(u, v, d0), q(.5 + (u - .5) * .86, .5 + (v - .5) * .97, d1)]));
    put(g, slab([[.05, 0], [.95, 0], [1, .84], [.78, .96], [0, .74]], 0, .3), S.main, { panel: 2 });
    trim(g, slab([[-.03, .7], [.8, .9], [1.03, .78], [1.03, .88], [.8, 1.03], [-.03, .8]], -.03, .36));
    put(g, slab([[.55, .02], [1.35, .02], [1.3, .8], [.95, .9]], -.4, -.12), S.second, { panel: 2 });
  }
  put(pv, both([[.5, .2, -1.5], [.5, .2, -2.0], [.55, -2.0, -2.1], [.5, -2.0, -1.7], [.3, -5.0, -2.1], [0, -7.0, -1.9], [.26, -5.0, -1.85]]), S.second);
}

// 頭：低平楔形盔，眉甲壓低，一道左右斷開的發光目鏡
function head({ m, S, T, b, A, put, line, slots, GL, heavy, ace }) {
  const { blk, cyl } = T, h = b.head;
  A(h, cyl(.42, .5, .7, 10), S.frame, [0, .2, 0]);
  // 會左右掃的亮點，沿目鏡槽滑動
  const eye = (r, y, sz, z, k = 1) => {
    m.eyeRail = { r, y, sz };
    const lens = new THREE.SphereGeometry(.12, 10, 6); lens.scale(1.7 * k, .6, .6);
    m.eye = m.addGlow(h, lens, S.eye, [0, y, z]);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glowTex(), color: new THREE.Color(...S.eye).multiplyScalar(.09), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    flare.scale.setScalar(1.3); flare.userData.noAO = true; m.eye.add(flare);
  };
  if (heavy) {
    // 砲塔式扁盔：寬帽簷、一整條橫目鏡
    put(h, both([[.55, 1.0, 1.75], [1.15, .95, 1.1], [1.3, 1.0, 0], [1.05, 1.0, -1.1], [.5, 1.7, .75], [.75, 1.72, 0], [.55, 1.65, -.8], [1.1, 1.3, .7], [1.2, 1.35, -.3]]), S.main, { bevel: .06, bolts: true, panel: .7, skip: (n) => n[1] < 0 });
    put(h, both([[.95, 1.02, 1.0], [.45, 1.02, 1.5], [.95, .62, .95], [.45, .62, 1.42], [1.0, 1.0, -.8], [.9, .6, -.7]]), S.dark, { panel: 0, bevel: .03 });
    A(h, blk(.86, .2, .1, .04), GL, [0, .82, 1.46]); for (const s of [-1, 1]) A(h, blk(.62, .2, .1, .04), GL, [s * .7, .82, 1.22], [0, s * .8, 0]);
    put(h, both([[.5, .66, 1.6], [1.0, .62, 1.0], [1.05, .6, -.6], [.4, 0, 1.25], [.75, 0, .7], [.7, 0, -.4]]), S.second, { panel: 0 });
    A(h, cyl(.24, .24, .3, 10), S.frame, [.72, 1.75, -.2]); A(h, blk(.5, .16, .7, .05), S.second, [0, 1.76, 0]);
    return eye(1.0, .82, 1.5, 1.5, 1.4);
  }
  if (ace) {
    // 高冠盔：往後掃的長冠、十字形金色目鏡
    put(h, both([[.2, 1.3, 1.45], [.62, 1.2, 1.1], [.88, 1.15, .2], [.8, 1.2, -.9], [.4, 2.0, .5], [.36, 2.0, -.7], [.5, .9, -1.2], [.82, .8, -.2]]), S.main, { bevel: .05, panel: .7, gap: .1, skip: (n) => n[1] < 0 });
    put(h, both([[.22, 1.45, 1.32], [.3, 1.9, .55], [.3, 2.0, -.7], [.12, 4.3, -1.35], [.1, 4.4, -1.75], [.2, 2.3, -1.35], [.14, 2.7, .1]]), S.main, { bevel: .045, panel: .8, gap: .12 });
    put(h, both([[.72, 1.2, .95], [.74, .7, .8], [.26, 1.25, 1.36], [.28, .55, 1.26], [.76, 1.0, -.8], [.66, .5, -.7]]), S.dark, { panel: 0, bevel: .03 });
    for (const s of [-1, 1]) {
      put(h, flip(s, [[.16, .74, 1.42], [.62, .82, 1.0], [.72, .5, .5], [.12, -.02, 1.3], [.38, -.05, .8], [.5, .2, .3], [.14, .6, 1.0]]), S.main, { panel: 0, bevel: .04 });
      put(h, flip(s, shell([[.75, 1.2], [-1.0, 1.75], [-1.5, 1.35], [-.6, .3], [.45, .25]], .7, 1.1, .66)), S.main, { panel: 0, bevel: .05 });
      A(h, blk(.56, .11, .08, .03), GL, [s * .36, 1.0, 1.3], [0, s * .68, s * .16]);
    }
    A(h, blk(.1, 1.05, .1, .03), GL, [0, .86, 1.45], [-.08, 0, 0]);
    return eye(.8, 1.0, 1.8, 1.45);
  }
  put(h, both([[.2, 1.2, 1.62], [.62, 1.12, 1.25], [.92, 1.2, .3], [.86, 1.35, -.95], [.42, 1.95, .35], [.36, 1.95, -.8], [.5, 1.05, -1.3], [.84, .95, -.2]]), S.main, { bevel: .05, panel: .7, gap: .1, skip: (n) => n[1] < 0 });
  put(h, both([[.78, 1.05, .9], [.8, .72, .75], [.3, 1.1, 1.42], [.32, .7, 1.3], [.8, 1.0, -.9], [.7, .6, -.8]]), S.dark, { panel: 0, bevel: .03 });
  put(h, both([[.6, .72, .95], [.2, .72, 1.42], [.16, .1, 1.35], [.4, -.05, .75], [.62, .3, .2], [.78, .74, .1]]), S.second, { panel: 0, bevel: .05 });
  for (const sx of [-1, 1]) {
    const F = (p) => flip(sx, p);
    put(h, F(shell([[.55, 1.15], [-.95, 1.5], [-1.35, 1.1], [-.7, .35], [.3, .3]], .72, 1.08, .66)), S.main, { panel: 0, bevel: .05 });
    A(h, trace([{ n: [sx * .31, 0, .95], q: [[sx * .1, 0, 1.51]] }, { n: [sx * .95, 0, .31], q: [[sx * .82, 0, .9]] }], F([[.07, .86, 0], [.45, .96, 0], [.74, 1.02, 0]]), [0, 0, 1], { w: .15, off: .05, step: .12 }), GL);
    A(h, blk(.1, .1, .5, .03), S.frame, [sx * 1.08, .85, -.35]);
  }
  put(h, both([[.13, 1.95, .75], [.1, 2.12, .1], [.09, 2.2, -1.1], [.13, 1.8, -1.2]]), S.second, { panel: 0, bevel: .03 });
  eye(.98, .9, 1.52, 1.49);
}

// 長步槍：機匣、護木、散熱槽、瞄具、彈匣、槍托
function weapon({ m, S, T, A, put, line, GL, heavy, ace }) {
  const { blk, cyl, sten } = T, W = new THREE.Group(), zy = (list, x, k = .8) => [...shell(list, 0, x, k), ...shell(list, 0, -x, k)];
  if (heavy) {
    put(W, zy([[-1.6, .75], [2.6, .85], [3.0, .4], [2.8, -.6], [.4, -.85], [-1.6, -.6]], .56), S.main, { bolts: true, panel: 1.2 });
    A(W, cyl(.46, .5, 3.2, 14), S.weapon, [0, .1, 4.3], [PI / 2, 0, 0]); for (let k = 0; k < 4; k++) A(W, cyl(.56, .56, .16, 14), S.second, [0, .1, 3.3 + k * .55], [PI / 2, 0, 0]);
    A(W, cyl(.66, .6, .9, 14), S.weapon, [0, .1, 6.2], [PI / 2, 0, 0]); A(W, cyl(.42, .42, .05, 14), S.dark, [0, .1, 6.66], [PI / 2, 0, 0]);
    put(W, zy([[-.6, -.6], [1.3, -.6], [1.2, -2.0], [-.3, -2.0]], .42), S.second, { panel: .8, pos: [-.75, .3, .9] });
    A(W, blk(.4, 1.2, .5, .06), S.frame, [0, -.85, 0], [.25, 0, 0]); put(W, zy([[0, .85], [.2, 1.35], [1.8, 1.35], [2.0, .85]], .26), S.second, { panel: 0 });
    A(W, cyl(.17, .17, .06, 12), GL, [0, 1.12, 1.95], [PI / 2, 0, 0]); for (const s of [-1, 1]) A(W, blk(.06, .12, 1.4, .02), GL, [s * .58, .1, .9]);
    return m.attachWeapon(W, new THREE.Vector3(0, .1, 6.7));
  }
  if (ace) {
    put(W, zy([[2.2, -.3], [5.4, -.2], [5.6, -.5], [5.2, -.78], [2.2, -.95]], .24), S.main, { panel: .7 }); put(W, zy([[.2, .6], [3.4, .62], [3.8, .95], [.6, 1.15]], .26), S.second, { panel: .7 });
    for (const z of [2.75, 4.7]) put(W, zy([[z, .5], [z + .28, .5], [z + .28, -.9], [z, -.9]], .36, .9), S.yellow, { panel: 0, bevel: .04 });
  }
  const f = put(W, zy([[-1.0, .5], [2.4, .55], [2.7, .2], [2.5, -.45], [.4, -.6], [-1.0, -.4]], .36), S.weapon, { panel: .9 });
  put(W, zy([[2.3, .46], [4.6, .36], [4.9, .1], [4.6, -.26], [2.4, -.38]], .29), S.main, { panel: .7 });
  put(W, zy([[-1.0, .35], [-1.1, -.25], [-2.7, -.75], [-2.9, .1], [-2.6, .32]], .25), S.weapon, { panel: .7 });
  A(W, cyl(.15, .17, 1.7, 10), S.frame, [0, .08, 5.5], [PI / 2, 0, 0]);
  put(W, zy([[5.75, .34], [6.4, .28], [6.4, -.12], [5.75, -.18]], .2), S.weapon, { panel: 0, bevel: .04 });
  for (const s of [-1, 1]) { for (const z of [5.92, 6.12]) A(W, blk(.04, .22, .1, .005), S.dark, [s * .2, .08, z]); A(W, trace(f, [[0, .05, .6], [0, .05, 1.9]], [s, 0, 0], { w: .13 }), GL); m.label(W, sten('danger', .9, .2, { face: s > 0 ? 'x' : '-x', tint: 3 }), S.weapon, [s * .375, -.25, 1.3]); }
  put(W, zy([[1.0, -.5], [1.75, -.5], [1.95, -1.75], [1.2, -1.85]], .2), S.second, { panel: .5 });
  A(W, blk(.32, 1.15, .45, .06), S.frame, [0, -.75, 0], [.25, 0, 0]);
  put(W, zy([[.0, .62], [.1, 1.05], [1.5, 1.05], [1.7, .62]], .17), S.second, { panel: 0, bevel: .05 });
  A(W, cyl(.13, .13, .05, 10), GL, [0, .86, 1.62], [PI / 2, 0, 0]);
  A(W, blk(.14, .12, 2.2, .03), S.frame, [0, .56, 3.4]);
  m.attachWeapon(W, new THREE.Vector3(0, .08, 6.45));
}
