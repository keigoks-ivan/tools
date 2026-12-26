// 高樓的立體細節：直立鰭板、設備層、屋頂冷卻塔與吊籠；併進原本的屋頂桶，沒有新增材質或 draw call。
const h1 = (a, b) => { const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return n - Math.floor(n); };
const CON = [.44, .44, .43, 0, 1], PALE = [.60, .60, .58, 0, 1], DARK = [.055, .062, .068, 0, 2], ALU = [.34, .36, .37, 0, 2], LOUV = [.13, .14, .145, 0, 2], WARN = [.46, .12, .07, 0, 2];
// fine＝false：遠處的樓，鰭板與格柵放疏，設備層只留一片
export function dressTower(box, x0, x1, z0, z1, y0, H, top, crown, style, fine = true) {
  const k = h1(x0, z1), type = Math.floor(k * 3), w = x1 - x0, d = z1 - z0, main = type === 1 ? PALE : type === 2 ? ALU : CON;
  // 沿四面放東西：a＝沿牆位置，t＝突出量
  const side = (lo, hi, a, b, bot, up, t, col, s) => s === 0 ? box(lo + a, lo + b, bot, up, z1, z1 + t, col) : s === 1 ? box(lo + a, lo + b, bot, up, z0 - t, z0, col) : s === 2 ? box(x1, x1 + t, bot, up, lo + a, lo + b, col) : box(x0 - t, x0, bot, up, lo + a, lo + b, col);
  const each = (fn) => { for (let s = 0; s < 4; s++) fn(s, s < 2 ? x0 : z0, s < 2 ? w : d); };
  const c = 1.1 + k * .8, belts = H - y0 > 70 ? [.36, .70] : H - y0 > 45 ? [.55] : [];
  for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const sx = px === x0 ? -1 : 1, sz = pz === z0 ? -1 : 1; box(Math.min(px - sx * c, px + sx * .42), Math.max(px - sx * c, px + sx * .42), y0, H + 1.6, Math.min(pz - sz * c, pz + sz * .42), Math.max(pz - sz * c, pz + sz * .42), main); }
  each((s, lo, len) => {
    const n = Math.max(3, Math.round(len / (type === 1 ? 7.2 : fine ? 5.4 : 9)));
    if (type !== 2) for (let i = 1; i < n; i++) { const a = len * i / n, t = type === 1 ? .34 : .5; side(lo, 0, a - (type === 1 ? .34 : .13), a + (type === 1 ? .34 : .13), y0, H + 1.6, t, main, s); }
    if (type === 2 || type === 1) for (let y = y0 + 3.6; y < H - 1; y += type === 2 && fine ? 3.6 : 7.2) side(lo, 0, 0, len, y - .24, y + .10, type === 2 ? .55 : .2, main, s);
    for (const f of belts) { const y = y0 + Math.round((H - y0) * f / 3.6) * 3.6; side(lo, 0, 0, len, y, y + 3.4, .30, LOUV, s); for (let q = 0; q < (fine ? 3 : 0); q++) side(lo, 0, .2, len - .2, y + .45 + q * 1, y + .75 + q * 1, .42, ALU, s); }
    side(lo, 0, -.42, len + .42, H - .2, H + 1.7, .42, main, s);
  });
  // 屋頂：格柵、冷卻塔、吊籠軌道與吊臂、天線
  const [a0, a1, b0, b1] = crown, cw = a1 - a0, cd = b1 - b0, mx = (a0 + a1) / 2, mz = (b0 + b1) / 2, ph = 3.4 + k * 2.4;
  // 設備遮蔽牆：連續的暗色百葉，上緣一道收邊，外側細柱
  const lx0 = a0 + 1.4, lx1 = a1 - 1.4, lz0 = b0 + 1.4, lz1 = b1 - 1.4, posts = fine ? 4.8 : 12;
  for (const z of [lz0, lz1]) { box(lx0, lx1, top + .5, top + ph, z - .1, z + .1, LOUV); box(lx0 - .15, lx1 + .15, top + ph, top + ph + .35, z - .25, z + .25, ALU);
    for (let i = 0, n = Math.max(2, Math.round((lx1 - lx0) / posts)); i <= n; i++) { const x = lx0 + (lx1 - lx0) * i / n; box(x - .12, x + .12, top, top + ph, z - .22, z + .22, ALU); } }
  for (const x of [lx0, lx1]) { box(x - .1, x + .1, top + .5, top + ph, lz0, lz1, LOUV); box(x - .25, x + .25, top + ph, top + ph + .35, lz0 - .15, lz1 + .15, ALU);
    for (let i = 1, n = Math.max(2, Math.round((lz1 - lz0) / posts)); i < n; i++) { const z = lz0 + (lz1 - lz0) * i / n; box(x - .22, x + .22, top, top + ph, z - .12, z + .12, ALU); } }
  for (let i = 0; i < 4; i++) { const x = a0 + cw * (.24 + i * .15), z = b0 + cd * (.24 + (i % 2) * .3); box(x, x + cw * .11, top, top + 2.5 + h1(i, x0), z, z + cd * .17, i % 2 ? PALE : CON); box(x + .4, x + cw * .11 - .4, top + 2.5, top + 4.1, z + .4, z + cd * .17 - .4, DARK); }
  const gx = k > .5 ? a1 - 2.8 : a0 + 1.2; box(gx, gx + 1.6, top + .3, top + ph + 1.9, mz - 1, mz + 1, WARN); box(Math.min(gx, k > .5 ? a1 + 2.2 : a0 - 2.2), Math.max(gx + 1.6, k > .5 ? a1 + 2.2 : a0 - 2.2), top + ph + 1.4, top + ph + 1.8, mz - .2, mz + .2, WARN);
  const m = 9 + k * 13; box(mx - .22, mx + .22, top, top + m * .6, mz - .22, mz + .22, ALU); box(mx - .09, mx + .09, top + m * .6, top + m, mz - .09, mz + .09, ALU); for (let i = 1; i < 4; i++) box(mx - 1.3 + i * .3, mx + 1.3 - i * .3, top + m * (.3 + i * .13), top + m * (.3 + i * .13) + .12, mz - .06, mz + .06, ALU);
}
// 一般遠樓：女兒牆、電梯機房、水箱、外機
export function dressRoof(box, x0, x1, z0, z1, H) {
  const w = x1 - x0, d = z1 - z0, k = h1(x0, z0); if (w < 7 || d < 7) return;
  for (const z of [z0, z1 - .3]) box(x0, x1, H, H + 1, z, z + .3, CON); for (const x of [x0, x1 - .3]) box(x, x + .3, H, H + 1, z0, z1, CON);
  const x = x0 + w * (.15 + k * .4), z = z0 + d * (.2 + h1(z0, x0) * .35); box(x, x + 4.4, H, H + 3.2, z, z + 5, PALE); if (k > .35) box(x + .9, x + 3, H + 3.7, H + 5.4, z + 1, z + 3.1, ALU);
  const u = x0 + w * (k > .5 ? .12 : .66); box(u, u + w * .18, H, H + 1.7, z1 - d * .28, z1 - d * .16, LOUV);
}
// 市中心少數地塊長成地標高樓（只有外觀；外圍沒有碰撞）
export function landmarkHeight(l, far) {
  const w = l.x1 - l.x0, d = l.z1 - l.z0; if (l.pitched || l.style === 2 || far > 2300 || Math.min(w, d) < 17) return 0;
  const q = h1(l.x0 * .37, l.z0 * .53), edge = Math.min(1, Math.max(0, (2300 - far) / 1500)); return q > .95 - edge * .05 ? 62 + h1(l.z1, l.x1) * 92 * (.45 + edge * .55) : 0;
}
