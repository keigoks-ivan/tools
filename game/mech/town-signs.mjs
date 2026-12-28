// 街上的大型招牌：大樓側面的直式袖看板、屋頂廣告。店名與品牌都是虛構或通用業種。
//   畫在店招圖集的下半張（urban.js 的 shopMaterial），和建築寫進同一個桶，樓塌時一起倒。
import { signFont, signKind } from './sign-type.mjs?v=1';
export const SLEEVES = 16, BOARDS = 8;
// 畫布像素 → 店招圖集的 UV。上半張是原本的店招，這裡的 v 落在 0 以下
const cellUV = (x, y, w, h, p = 1.5) => { const u0 = (x + p) / 2048, u1 = (x + w - p) / 2048, v0 = 1 - (y + h - p) / 1024, v1 = 1 - (y + p) / 1024; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
export const sleeveUV = (i) => cellUV(i * 128, 1024, 128, 640);
export const boardUV = (i) => cellUV(i % 4 * 512, 1664 + (i >> 2) * 192, 512, 192);

export function paintTownSigns(c) {
  let whole = null;   // 拆行、直排時整塊招牌用同一種字
  const text = (s, x, y, px, col, max) => { c.font = signFont(signKind(whole || s), px, s); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, max); };
  const column = (s, x, y0, y1, px, col) => { whole = s; const a = [...s], step = Math.min(px * 1.12, (y1 - y0) / a.length), top = (y0 + y1) / 2 - step * (a.length - 1) / 2; a.forEach((ch, i) => { if (ch === 'ー') { c.save(); c.translate(x, top + i * step); c.rotate(Math.PI / 2); text(ch, 0, 0, px, col); c.restore(); } else text(ch, x, top + i * step, px, col); }); whole = null; };
  const cell = (x, y, w, h, bg, draw) => { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.fillStyle = bg; c.fillRect(0, 0, w, h); draw(w, h); c.restore(); };
  const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  // 各樓層一格的雜居大樓招牌
  const tenants = (rows) => (w, h) => {
    const n = rows.length, s = h / n;
    rows.forEach(([floor, name, bg, ink], i) => { c.fillStyle = bg; c.fillRect(3, i * s + 3, w - 6, s - 6); text(floor, w / 2, i * s + 16, 18, ink); const parts = name.split('/'); whole = name; parts.forEach((p, k) => text(p, w / 2, i * s + s * .62 + (k - (parts.length - 1) / 2) * 31, p.length > 3 ? 27 : parts.length > 1 ? 29 : 35, ink, w - 16)); whole = null; });
  };
  const S = [
    ['#d9dad4', tenants([['6F', '法律/事務所', '#f0f0ea', '#24324a'], ['5F', '英会話/教室', '#1f6fb0', '#fff'], ['4F', '歯科', '#f4f6f2', '#1c8a78'], ['3F', '美容室', '#2b2326', '#ead9c4'], ['2F', '喫茶', '#7a4a2a', '#f6e9cf'], ['1F', '薬局', '#1f8a4c', '#fff']])],
    ['#c9cac5', tenants([['5F', '囲碁/将棋', '#20402f', '#f3ecd4'], ['4F', '税理士/事務所', '#eceee9', '#273142'], ['3F', '居酒屋/波止場', '#b3261e', '#fff3d6'], ['2F', '焼鳥', '#f2c230', '#8c1a12'], ['B1', 'バー/ミナト', '#191a22', '#d9b46a']])],
    ['#d5d7d2', tenants([['7F', '整体院', '#eff1ec', '#2a7a58'], ['6F', '学習塾', '#f0b51d', '#17325e'], ['5F', '眼科', '#f3f5f1', '#1d5fa8'], ['4F', '内科', '#f3f5f1', '#b02a32'], ['3F', '旅行社', '#2a86c0', '#fff'], ['2F', '呉服', '#56264f', '#f2e3ee']])],
    ['#ced0cb', tenants([['4F', 'カラオケ', '#d5236b', '#fff'], ['3F', '中華/料理', '#b51f1a', '#ffd84a'], ['2F', 'そば/うどん', '#26322f', '#f0e8d2'], ['1F', '牛丼', '#e8741c', '#fff']])],
    ['#b8231c', (w, h) => { c.strokeStyle = '#ffe9b8'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16); column('ラーメン', w / 2, 40, h - 130, 98, '#fff3d0'); text('営業中', w / 2, h - 58, 34, '#ffd84a'); }],
    ['#f3f4ee', (w, h) => { c.fillStyle = '#1b8f5a'; c.fillRect(0, 0, w, 118); c.fillStyle = '#fff'; c.fillRect(52, 26, 24, 68); c.fillRect(30, 48, 68, 24); column('くすり', w / 2, 140, h - 90, 104, '#c2272d'); c.fillStyle = '#1b8f5a'; c.fillRect(0, h - 74, w, 74); text('調剤', w / 2, h - 36, 40, '#fff'); }],
    ['#f5f6f2', (w, h) => { column('歯科医院', w / 2, 130, h - 90, 96, '#1a6fae'); c.fillStyle = '#1a6fae'; c.fillRect(0, 0, w, 100); text('みなと', w / 2, 52, 36, '#fff'); text('2F', w / 2, h - 46, 44, '#1a6fae'); }],
    ['#26262b', (w, h) => { column('居酒屋', w / 2, 70, 400, 100, '#f4dfae'); dot(w / 2, 490, 52, '#c62a1f'); text('酒', w / 2, 492, 62, '#fff2cf'); text('はまかぜ', w / 2, h - 52, 28, '#f4dfae'); }],
    ['#154a8c', (w, h) => { c.fillStyle = '#fff'; c.fillRect(10, 12, w - 20, 108); text('P', w / 2, 70, 104, '#154a8c'); column('駐車場', w / 2, 140, 470, 98, '#fff'); c.fillStyle = '#101312'; c.fillRect(12, 494, w - 24, 62); text('空', w / 2, 526, 48, '#64f07c'); text('24時間', w / 2, h - 42, 32, '#fff'); }],
    ['#f0c21e', (w, h) => { column('質', w / 2, 30, 170, 116, '#b8161a'); c.fillStyle = '#b8161a'; c.fillRect(0, 182, w, 10); column('時計貴金属', w / 2, 204, h - 14, 78, '#1c1c1e'); }],
    ['#0f7fa6', (w, h) => { column('クリーニング', w / 2, 26, h - 110, 82, '#fff'); c.fillStyle = '#fff'; c.fillRect(0, h - 92, w, 92); text('即日', w / 2, h - 46, 48, '#0f7fa6'); }],
    ['#f2f3ee', (w, h) => { c.fillStyle = '#1f7d3b'; c.fillRect(0, 0, 14, h); c.fillRect(w - 14, 0, 14, h); column('不動産', w / 2, 40, 400, 100, '#1f7d3b'); text('賃貸', w / 2, 462, 48, '#c2272d'); text('売買', w / 2, 520, 48, '#c2272d'); text('1F', w / 2, h - 46, 42, '#1f7d3b'); }],
    ['#7c1f2b', (w, h) => { column('焼肉', w / 2, 40, 280, 112, '#ffe7ad'); c.fillStyle = '#ffe7ad'; c.fillRect(18, 300, w - 36, 5); column('炭火亭', w / 2, 320, h - 20, 86, '#fff'); }],
    ['#23305c', (w, h) => { column('ホテル', w / 2, 40, 380, 104, '#f2efe0'); text('HOTEL', w / 2, 430, 34, '#d9b65c', w - 18); column('港町', w / 2, 460, h - 14, 72, '#f2efe0'); }],
    ['#e9ebe4', (w, h) => { c.fillStyle = '#d8232a'; c.fillRect(0, 0, w, 150); text('本', w / 2, 80, 112, '#fff'); column('文具書籍', w / 2, 166, h - 16, 96, '#22314d'); }],
    ['#d3431c', (w, h) => { column('カラオケ', w / 2, 34, 446, 96, '#fff'); c.fillStyle = '#ffd530'; c.fillRect(0, 462, w, 86); text('30分', w / 2, 505, 46, '#a11a12', w - 16); text('4F', w / 2, h - 46, 50, '#fff'); }],
  ];
  S.forEach(([bg, draw], i) => cell(i * 128, 1024, 128, 640, bg, draw));
  const L = [
    ['#0e4a86', (w, h) => { text('港麦酒', 176, 88, 98, '#fff', 300); text('ミナトビール', 176, 158, 32, '#f0c64e'); c.fillStyle = '#f0b93a'; c.fillRect(364, 48, 78, 112); c.fillStyle = '#fff7df'; c.fillRect(358, 28, 90, 30); c.strokeStyle = '#fff7df'; c.lineWidth = 11; c.strokeRect(442, 74, 32, 54); }],
    ['#f4f5f0', (w, h) => { c.fillStyle = '#c4161c'; c.fillRect(0, 0, 120, h); dot(60, h / 2, 38, '#fff'); dot(60, h / 2, 22, '#c4161c'); text('浜手信用金庫', 316, 82, 60, '#1f2430', 372); text('Hamate Shinkin Bank', 316, 146, 29, '#5a6068', 360); }],
    ['#7d1820', (w, h) => { text('神戸牛　すき焼', w / 2, 80, 64, '#fff0cc', 470); text('六甲庵　本店　この先 200 m', w / 2, 150, 31, '#f0c871', 460); }],
    ['#f7c41a', (w, h) => { text('サンポート電機', w / 2, 76, 62, '#c01820', 470); text('家電・カメラ・時計', w / 2, 148, 36, '#1d2a4a', 440); }],
    ['#113a2c', (w, h) => { text('灘の銘酒', 96, 72, 34, '#d8c58a', 150); text('波ノ音', 344, 94, 98, '#f6f1df', 300); text('明治二十年創業', 96, 128, 22, '#d8c58a', 156); }],
    ['#f3f4f2', (w, h) => { text('みなと生命', 296, 80, 76, '#0c6a56', 400); text('ずっと、この街と。', 296, 150, 34, '#3a4744', 380); c.fillStyle = '#0c6a56'; c.beginPath(); c.moveTo(24, 150); c.quadraticCurveTo(58, 24, 98, 88); c.quadraticCurveTo(66, 92, 24, 150); c.fill(); }],
    ['#20242e', (w, h) => { text('湊百貨店', 214, 88, 88, '#efe7d2', 380); text('MINATO DEPARTMENT STORE', 214, 156, 23, '#c7b27a', 380); c.fillStyle = '#c7b27a'; c.fillRect(430, 24, 4, 144); text('秋', 472, 66, 56, '#e2742c'); text('市', 472, 130, 56, '#e2742c'); }],
    ['#d8dbd8', (w, h) => { c.fillStyle = '#1762a8'; c.fillRect(0, 122, w, 70); text('広告募集中', w / 2, 64, 76, '#1762a8', 460); text('078-000-0000　浜手広告社', w / 2, 158, 33, '#fff', 470); }],
  ];
  L.forEach(([bg, draw], i) => cell(i % 4 * 512, 1664 + (i >> 2) * 192, 512, 192, bg, draw));
  // 日曬與雨痕：很淡，字仍清楚
  for (let i = 0; i < 1500; i++) { const k = Math.sin(i * 91.7) * 43758.5, a = k - Math.floor(k), q = Math.sin(i * 37.1) * 9631.7, b = q - Math.floor(q); c.fillStyle = i % 3 ? 'rgba(28,24,18,.045)' : 'rgba(255,255,255,.04)'; c.fillRect(a * 2048, 1024 + b * 960, 1.5 + b * 2, 20 + a * 90); }
}

const hash = (a, b, c) => { const n = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return n - Math.floor(n); };
// 一面外牆的招牌。box(沿牆 lo, hi, y0, y1, 離牆 d0, d1, 色)；at(沿牆, 離牆) → [x, z]
export function facadeSigns({ a0, a1, H, axis, out, si, seed: [sx, sz], street, flat }, box, at, quad) {
  const len = a1 - a0, steel = [.30, .32, .33, 0, 2], h1 = hash(sx, sz, si), h2 = hash(sx, sz, si + 9), up = [0, 1, 0];
  // 正面朝 n 的長方形：左右依觀看方向排，字不會鏡像
  const sheet = (p, q, y0, y1, n, uv) => {
    const rx = up[1] * n[2], rz = -n[0]; if ((q[0] - p[0]) * rx + (q[1] - p[1]) * rz < 0) [p, q] = [q, p];
    quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], n, uv);
  };
  let used = 0;
  if (len > 8 && H > 11 && h1 < (street ? .74 : .62)) for (const end of len > 22 && h2 < .5 ? [0, 1] : [h2 < .5 ? 0 : 1]) {
    const h = Math.min(H - 5.4, 6.2 + h2 * 4.6 + (H > 40 ? 3 : 0)); if (h < 4.6) continue;
    const w = h / 5, a = end ? a1 - .55 : a0 + .55, y = 4.4 + h1, id = Math.floor(hash(sx, sz, si * 3 + end + 20) * SLEEVES) % SLEEVES;
    box(a - .13, a + .13, y - .07, y + h + .07, .30, .30 + w + .07, [.55, .56, .55, 0, 2]);
    for (const k of [.12, .88]) box(a - .05, a + .05, y + h * k - .05, y + h * k + .05, 0, .31, steel);
    for (const s of [-1, 1]) sheet(at(a + s * .137, .335), at(a + s * .137, .335 + w), y, y + h, axis === 'x' ? [s, 0, 0] : [0, 0, s], sleeveUV(id));
    used++;
  }
  if (flat && len > 11 && H > 13 && H < 75 && hash(sx, sz, si + 40) < .24) {
    const w = Math.min(17, len * .74), h = w * .375, mid = (a0 + a1) / 2, y = H + 1.9, id = Math.floor(hash(sx, sz, si + 60) * BOARDS) % BOARDS;
    box(mid - w / 2 - .12, mid + w / 2 + .12, y - .12, y + h + .12, -1.42, -1.16, [.42, .44, .44, 0, 2]);
    for (let k = 0; k < 4; k++) { const a = mid - w * .42 + k * w * .28; box(a - .09, a + .09, H, y, -1.4, -1.2, steel); box(a - .07, a + .07, H, y + h * .55, -2.9, -2.76, steel); box(a - .05, a + .05, y + h * .5, y + h * .5 + .1, -2.8, -1.4, steel); }
    box(mid - w / 2, mid + w / 2, y - .62, y - .5, -1.2, -.3, steel);
    sheet(at(mid - w / 2, -1.15), at(mid + w / 2, -1.15), y, y + h, axis === 'x' ? [0, 0, out] : [out, 0, 0], boardUV(id)); used++;
  }
  return used;
}
