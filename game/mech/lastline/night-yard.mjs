// 第一章的貨櫃迷宮：倉庫裡的走道、裝卸坪的貨櫃、探照燈塔、無線電室的掩體。
// 位置同時給畫面、碰撞和敵人的巡邏路線用。
export const TOWER = { x: -160, z: -88, deck: 7.2, lamp: 8.5, lx: -161.35, lz: -89.35 };
export const FUSE = [-187.2, -204.3];            // 南門旁的總電源箱，面向北
export const RADIO = [-135, -106];
// [x, z, 方向, 層數, 顏色]
export const STACKS = [
  // 倉庫
  [-191, -184, 'z', 1, 0], [-179.5, -188, 'x', 1, 1], [-184.5, -171, 'z', 2, 2], [-177.5, -166, 'z', 1, 3], [-194, -164, 'z', 1, 4],
  [-186, -152, 'x', 2, 1], [-177.2, -145, 'z', 1, 0], [-194, -143, 'z', 1, 2],
  // 裝卸坪
  [-187, -116, 'z', 2, 1], [-176, -109, 'x', 1, 4], [-193, -99, 'x', 2, 0], [-179, -95, 'z', 1, 2], [-168.5, -99.5, 'z', 2, 3], [-160, -112, 'x', 1, 0],
  [-183, -84, 'x', 1, 3], [-206, -110, 'z', 2, 2], [-206, -92, 'z', 1, 1], [-160, -78, 'x', 2, 4],
];
const TINT = [[.36, .55, .58], [.74, .30, .20], [.62, .56, .42], [.24, .38, .56], [.56, .47, .26]];
// 蹲著能躲的矮掩體：成對的彈藥箱
export const CRATES = [
  [-185, -196], [-173.5, -194], [-197, -177], [-181, -178], [-190.5, -174], [-173.8, -158], [-182.3, -160], [-191.4, -160], [-183, -146], [-190, -146.5], [-184, -136.5],
  [-181, -122], [-193, -121], [-182, -107.5], [-170, -118], [-187, -106], [-174, -101.5], [-163, -105], [-172, -90], [-187, -90],
  [-144, -97.5], [-141, -101.5], [-139.5, -112], [-126.5, -110.5], [-122.5, -103.4], [-130, -93], [-120, -91.5],
];

export function nightYard({ b, box, beam, prop, M, V, metal }) {
  const steel = [.16, .19, .21], hazard = [.86, .55, .08];
  function stack(x, z, axis, levels, k) {
    const X = axis === 'x', L = 6.1, W = 1.22;
    const at = (mat, u0, u1, y0, y1, v0, v1, o) => X ? box(mat, x + v0, x + v1, y0, y1, z + u0, z + u1, o) : box(mat, x + u0, x + u1, y0, y1, z + v0, z + v1, o);
    for (let i = 0; i < levels; i++) {
      const y = i * 2.62, tint = TINT[(k + i * 2) % TINT.length];
      at('corr', -W, W, y + .06, y + 2.58, -L, L, { tint });
      for (const u of [-W, W]) for (const v of [-L, L]) at('metal', u - .07, u + .07, y, y + 2.62, v - .08, v + .08, { tint: steel, solid: false });
      for (const u of [-W, W]) for (const h of [0, 2.5]) at('metal', u - .05, u + .05, y + h, y + h + .12, -L, L, { tint: steel, solid: false });
      for (const e of [-1, 1]) {
        at('metal', -W, W, y + 2.5, y + 2.62, e * L - .06, e * L + .06, { tint: steel, solid: false });
        // 門桿與把手
        for (const u of [-.78, -.3, .3, .78]) at('metal', u - .022, u + .022, y + .12, y + 2.46, e * (L + .05) - .02, e * (L + .05) + .02, { tint: [.5, .52, .5], solid: false });
        for (const u of [-.54, .54]) at('metal', u - .26, u + .26, y + 1.02, y + 1.07, e * (L + .08) - .02, e * (L + .08) + .02, { tint: [.5, .52, .5], solid: false });
      }
    }
  }
  for (const s of STACKS) stack(...s);
  CRATES.forEach(([x, z], i) => {
    const turn = i % 2 ? 0 : Math.PI / 2, dx = turn ? 0 : .72, dz = turn ? .72 : 0;
    for (const d of [-1, 1]) for (const y of [0, .56]) if (y === 0 || d < 0 || i % 3) prop('wooden_military_crate', x + d * dx, z + d * dz, y, turn, { scale: 1.22, hit: 'wood' });
  });
  // 南門電箱
  const [fx, fz] = FUSE;
  box('metal', fx - .52, fx + .52, .62, 2.12, fz - .14, fz + .14, { tint: [.30, .34, .33] });
  box('metal', fx - .46, fx - .02, .68, 2.06, fz + .14, fz + .17, { tint: [.38, .42, .4], solid: false }); box('metal', fx + .02, fx + .46, .68, 2.06, fz + .14, fz + .17, { tint: [.38, .42, .4], solid: false });
  for (let i = 0; i < 6; i++) b.deco('landmarkPaint', fx - .52 + i * .174, fx - .43 + i * .174, 2.12, 2.2, fz - .14, fz + .15, { tint: i % 2 ? hazard : [.02, .02, .02] });
  for (const x of [fx - .3, fx + .3]) beam([x, 2.12, fz], [x, 7.4, fz], .045);
  // 探照燈塔：四腳鋼架、平台、欄杆、爬梯
  const { x, z, deck } = TOWER, r = 1.7;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box('metal', x + sx * r - .1, x + sx * r + .1, 0, deck + 1.1, z + sz * r - .1, z + sz * r + .1, { tint: steel });
    box('concrete', x + sx * r - .32, x + sx * r + .32, 0, .3, z + sz * r - .32, z + sz * r + .32, {});
  }
  for (const y of [0, 2.4, 4.8]) for (const s of [-1, 1]) {
    beam([x - r, y + .3, z + s * r], [x + r, y + 2.4, z + s * r], .035); beam([x + s * r, y + 2.4, z - r], [x + s * r, y + .3, z + r], .035);
    beam([x - r, y + 2.4, z + s * r], [x + r, y + 2.4, z + s * r], .045); beam([x + s * r, y + 2.4, z - r], [x + s * r, y + 2.4, z + r], .045);
  }
  box('metal', x - r - .25, x + r + .25, deck - .16, deck, z - r - .25, z + r + .25, { tint: steel });
  for (const s of [-1, 1]) for (const h of [.55, 1.05]) { beam([x - r, deck + h, z + s * r], [x + r, deck + h, z + s * r], .028); beam([x + s * r, deck + h, z - r], [x + s * r, deck + h, z + r], .028); }
  for (const s of [-1, 1]) beam([x + s * .24, 0, z - r - .32], [x + s * .24, deck + .9, z - r - .32], .024);
  for (let y = .3; y < deck; y += .32) beam([x - .24, y, z - r - .32], [x + .24, y, z - r - .32], .016);
  beam([TOWER.lx, deck, TOWER.lz], [TOWER.lx, TOWER.lamp - .5, TOWER.lz], .08);
  // 無線電室：中間一圈機櫃和監看台，圍著那台無線電
  const screen = [.34, 1.5, 1.9], green = [.3, 2.2, .9], red = [3.4, .4, .2];
  const cab = (x, z, f, n = 0) => {   // f＝面向 +z（1）或 −z（−1）
    box('metal', x - .42, x + .42, 0, 2.15, z - .34, z + .34, { tint: [.19, .22, .24] });
    const q = z + f * .345, d = .012;
    for (let i = 0; i < 6; i++) {
      const y = .22 + i * .31, on = (i * 7 + n * 3) % 5;
      b.deco('metal', x - .37, x + .37, y, y + .27, q - d, q + d, { tint: [.09, .105, .12] });
      if (on < 2) b.deco('portGlass', x - .3, x + .06, y + .05, y + .2, q + f * .012 - d, q + f * .012 + d, { tint: on ? screen : [.2, .85, 1.1] });
      for (let k = 0; k < 4; k++) if ((k + i + n) % 3) b.deco('portGlass', x + .12 + k * .06, x + .145 + k * .06, y + .11, y + .135, q + f * .012 - d, q + f * .012 + d, { tint: (k + n) % 4 ? green : red });
    }
  };
  [-139.4, -138.5, -137.6, -132.4, -131.5, -130.6].forEach((x, i) => cab(x, -108.4, 1, i));
  [-139.4, -138.5, -131.5, -130.6].forEach((x, i) => cab(x, -96.4, -1, i + 7));
  const desk = (x, z, w, f, n) => {
    box('metal', x - w / 2, x + w / 2, .74, .79, z - .38, z + .38, { tint: [.3, .33, .33] });
    for (const s of [-1, 1]) box('metal', x + s * (w / 2 - .05) - .03, x + s * (w / 2 - .05) + .03, 0, .74, z - .34, z + .34, { tint: steel, solid: false });
    for (let i = 0; i < n; i++) {
      const u = x + (i - (n - 1) / 2) * .72, q = z - f * .14;
      b.deco('metal', u - .3, u + .3, .93, 1.33, q - .025, q + .025, { tint: [.05, .06, .07] }); b.deco('metal', u - .04, u + .04, .79, .96, q - .05, q + .02, { tint: [.05, .06, .07] });
      b.deco('portGlass', u - .27, u + .27, .96, 1.3, q + f * .027 - .004, q + f * .027 + .004, { tint: i % 2 ? [.55, 1.35, 1.6] : screen });
      b.deco('metal', u - .22, u + .22, .79, .81, z + f * .16 - .07, z + f * .16 + .07, { tint: [.08, .09, .1] });
    }
  };
  desk(-127.2, -107.6, 2.2, 1, 3); desk(-143.2, -95.4, 2.2, -1, 3); desk(-126.2, -96.2, 1.6, -1, 2);
  for (const [lx, lz] of [[-135, -103.4], [-126.4, -104], [-141.6, -98.6]]) {   // 吊燈
    beam([lx, 3.5, lz], [lx, 7.2, lz], .02);
    b.deco('metal', lx - .7, lx + .7, 3.38, 3.5, lz - .17, lz + .17, { tint: [.14, .2, .19] }); b.deco('portGlass', lx - .62, lx + .62, 3.35, 3.38, lz - .11, lz + .11, { tint: [2.6, 2.1, 1.35] });
    M.lights.push({ p: V(lx, lz, 3.1), c: 0xffdca8, i: 96, d: 12 });
  }
  // 值夜用的工作燈：燈下亮、走道暗。關燈的範圍只有倉庫
  const lamps = [[-171, -214, 4.6, 0xffb060, 60, 13], [-197, -126.5, 4.4, 0xb9deff, 60, 14], [-172, -122, 4, 0xffa858, 46, 11], [-196, -90, 4.2, 0xffa858, 50, 12], [-152.5, -100, 4, 0xff5530, 40, 11]];
  for (const [lx, lz, y, c, i, d] of lamps) {
    beam([lx, 0, lz], [lx, y + .3, lz], .05); beam([lx, y + .3, lz], [lx + .5, y + .3, lz], .035);
    const w = c === 0xb9deff ? [3, 4.4, 5.2] : c === 0xff5530 ? [9, 1.1, .3] : [6, 2.9, .9];
    b.deco('metal', lx + .22, lx + .78, y + .18, y + .3, lz - .16, lz + .16, { tint: steel }); b.deco('portGlass', lx + .26, lx + .74, y + .12, y + .18, lz - .12, lz + .12, { tint: w });
    M.lights.push({ p: V(lx + .5, lz, y - .1), c, i, d });
  }
}
