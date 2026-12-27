// 戰術地圖：打開時從正上方拍一次真的場景（切掉天花板，室內也看得到），上面標牆、掩體、路線和敵情。
// 遊戲進行中不拍、不畫；只在開啟、縮放、拖動停下來時更新。
import * as THREE from 'three';

const CY = '#82f1ff', GOLD = '#ffce6b', RED = '#ff6656', AMBER = '#ffb347', GREEN = '#a9efa0', LILAC = '#d0b2ff', SAND = '#d6ba80';
const FONT = '"Sortie Round",sans-serif', FOE = { shield: '盾', sniper: '狙', heavy: '重', officer: '官', drone: '機' };
const CHOICE = { arcade: ['A', '商場', '繞過檢查哨，沿途有店長要救'], vehicle: ['B', '裝甲車', '開車直接衝過檢查線'], factory: ['C', '工廠', '接通備用電源，從側門出去'], street: ['D', '街道', '最短，但要正面突圍'] };
const CHOICE_COL = { arcade: '#7fe0a8', vehicle: '#ffb36b', factory: '#8fc4ff', street: '#ff8f8f' };

// 哪些碰撞盒是牆、哪些是可以躲的矮掩體、哪些是樓梯（只看玩家這一層）
export function layer(b, floor) {
  if (b.dead || b.noMove) return null;
  if (b.ramp) return b.y0 < floor + 1.2 && b.y1 > floor - 1.2 && b.y1 - b.y0 > .5 ? 'stair' : null;
  if (b.y0 < floor + 1.1 && b.y1 > floor + 1.75) return 'wall';
  if (b.y0 < floor + .5 && b.y1 > floor + .65) return 'cover';
  return null;
}
// 一開圖就把自己、目標和路線都放進畫面，至少看得到周圍 32 公尺
export function frame(points, w, h, pad = 70) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const s = Math.min((w - pad * 2) / Math.max(x1 - x0, 32), (h - pad * 2) / Math.max(z1 - z0, 32), 13);
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, s: Math.max(s, 1.6) };
}

// 從上往下的正交相機；拍完調成偏冷的灰階，夜裡也看得清楚
export class MapCamera {
  constructor(renderer, scene, hide) { this.renderer = renderer; this.scene = scene; this.hide = hide; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.cam.up.set(0, 0, -1); }
  shoot(view, w, h, floor) {
    const R = this.renderer, k = Math.min(1, 1100 / Math.max(w, h)), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)), c = this.cam;
    c.left = -w / 2 / view.s; c.right = -c.left; c.top = h / 2 / view.s; c.bottom = -c.top; c.near = 0; c.far = 14;
    c.position.set(view.x, floor + 2.3, view.z); c.lookAt(view.x, floor, view.z); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }), fog = this.scene.fog, density = fog?.density, bg = this.scene.background, old = R.getRenderTarget(), alpha = R.getClearAlpha(), back = this.hide();
    const color = R.getClearColor(new THREE.Color()), shadows = R.shadowMap.autoUpdate, data = new Uint16Array(W * H * 4);
    try {
      if (fog) fog.density = 0; this.scene.background = null; R.shadowMap.autoUpdate = false; R.setClearColor(0, 0);
      R.setRenderTarget(rt); R.clear(); R.render(this.scene, c); R.readRenderTargetPixels(rt, 0, 0, W, H, data);
    } finally { if (fog) fog.density = density; this.scene.background = bg; R.shadowMap.autoUpdate = shadows; R.setClearColor(color, alpha); R.setRenderTarget(old); back(); rt.dispose(); }
    return develop(data, W, H);
  }
}
let half = null;
function develop(d, W, H) {
  half ||= Float32Array.from({ length: 65536 }, (_, i) => { const v = THREE.DataUtils.fromHalfFloat(i); return v > 0 && v < 1e4 ? v : 0; });
  const n = W * H, hist = new Uint32Array(256), lum = new Float32Array(n); let seen = 0;
  for (let i = 0; i < n; i++) { const o = i * 4; if (half[d[o + 3]] < .5) { lum[i] = -1; continue; } const v = Math.pow(half[d[o]] * .3 + half[d[o + 1]] * .6 + half[d[o + 2]] * .1, .4); lum[i] = v; hist[Math.min(255, v * 200 | 0)]++; seen++; }
  const at = q => { let s = 0; for (let i = 0; i < 256; i++) if ((s += hist[i]) >= seen * q) return i / 200; return 1; };
  const lo = at(.03), hi = Math.max(lo + .05, at(.965)), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), im = x.createImageData(W, H), P = im.data;
  for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) {
    const i = r * W + q, o = ((H - 1 - r) * W + q) * 4, L = lum[i]; if (L < 0) continue;
    const s = i * 4, v = 44 + 142 * Math.min(1.15, Math.max(0, (L - lo) / (hi - lo))), m = half[d[s]] * .3 + half[d[s + 1]] * .6 + half[d[s + 2]] * .1 + 1e-5;
    const tone = (a, t) => v * (.62 + .38 * Math.min(2.2, half[a] / m)) * t;
    P[o] = tone(d[s], .84); P[o + 1] = tone(d[s + 1], .98); P[o + 2] = tone(d[s + 2], 1.08); P[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
}

const CSS = `#fieldMap[hidden]{display:none}#fieldMap{position:fixed;inset:0;z-index:120;background:#071116;color:#e4eef2;display:flex;box-sizing:border-box;font:16px/1.45 var(--type-body)}
#fieldMap .view{position:relative;flex:1;min-width:0;overflow:hidden}#fieldMap canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}#fieldMap canvas.drag{cursor:grabbing}
#fieldMap .zoom{position:absolute;right:16px;bottom:14px;display:flex;gap:8px}#fieldMap .zoom button{min-width:48px;height:48px;padding:0 12px;text-align:center;font-size:20px}#fieldMap .zoom button small{display:inline;margin:0;font-size:15px;color:inherit}
#fieldMap aside{width:340px;flex:none;overflow:auto;padding:18px 18px 24px;box-sizing:border-box;background:#0b1a22;border-left:1px solid #27404d}#fieldMap header{display:flex;align-items:center;justify-content:space-between;gap:10px}#fieldMap h2{margin:0;font-size:21px}#fieldMap h3{margin:18px 0 6px;font-size:14px;font-weight:600;color:#8fb0bd}
#fieldMap button{background:#142833;color:#e4eef2;border:1px solid #38576a;border-radius:5px;padding:9px 11px;text-align:left;font:inherit;cursor:pointer}#fieldMap button:hover,#fieldMap button:focus-visible{border-color:#82f1ff;outline:none}#fieldMap .row{display:grid;grid-template-columns:auto 1fr auto;gap:0 10px;align-items:center;width:100%;margin:7px 0}
#fieldMap .row i{grid-row:span 2;font-style:normal;font-weight:700;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;color:#08141a;background:var(--c)}#fieldMap .row small{grid-column:2/4;color:#a9bdc7;font-size:14px}#fieldMap .row em{font-style:normal;color:#a9bdc7;font-size:14px}#fieldMap .row[aria-pressed=true]{border-color:var(--c);background:#1b3440;box-shadow:inset 3px 0 0 var(--c)}
#fieldMap .legend{display:grid;grid-template-columns:1fr 1fr;gap:7px 10px;font-size:14px;color:#c3d3da}#fieldMap .legend span{display:flex;align-items:center;gap:8px}#fieldMap .legend b{width:16px;height:16px;flex:none}
@media(max-width:760px),(max-height:480px){#fieldMap aside{width:min(46vw,300px);padding:10px}#fieldMap h2{font-size:17px}}@media(max-width:620px) and (orientation:portrait){#fieldMap{flex-direction:column}#fieldMap aside{width:auto;height:46%;border-left:0;border-top:1px solid #27404d}}`;

export class FieldMap {
  constructor(G, bounds, close, { places = [], camera = null } = {}) {
    Object.assign(this, { G, bounds, places, camera, onClose: close, view: { x: 0, z: 0, s: 4 }, hits: [] });
    const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
    this.el = document.createElement('section'); this.el.id = 'fieldMap'; this.el.hidden = true;
    for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-label', '戰術地圖']]) this.el.setAttribute(k, v);
    this.el.innerHTML = `<div class="view"><canvas aria-label="戰區平面圖"></canvas><div class="zoom"><button type="button" data-z="in" aria-label="放大">＋</button><button type="button" data-z="out" aria-label="縮小">−</button><button type="button" data-z="me"><small>我的位置</small></button><button type="button" data-z="all"><small>整個戰區</small></button></div></div>
<aside><header><h2>戰術地圖</h2><button type="button" data-close>返回（M）</button></header><div data-sites></div><h3>圖例</h3><div class="legend"><span><b style="background:${CY};clip-path:polygon(50% 0,90% 100%,50% 76%,10% 100%)"></b>你和視線</span><span><b style="background:${RED};border-radius:50%"></b>看得到的敵人</span><span><b style="border:2px dashed ${AMBER};border-radius:50%;box-sizing:border-box"></b>最後看到的位置</span><span><b style="background:#d9e7ea"></b>牆、建築</span><span><b style="background:#4fb7a5"></b>可以躲的掩體</span><span><b style="background:repeating-linear-gradient(0deg,#e8d9a8 0 2px,transparent 2px 5px)"></b>樓梯</span></div></aside>`;
    document.body.append(this.el); this.cv = this.el.querySelector('canvas');
    this.el.querySelector('[data-close]').onclick = () => this.onClose();
    this.el.querySelectorAll('[data-z]').forEach(b => { b.onclick = () => this.jump(b.dataset.z); });
    addEventListener('keydown', e => {
      if (this.el.hidden || e.repeat) return;
      if (['KeyM', 'Escape'].includes(e.code)) { e.preventDefault(); this.onClose(); }
      else if (['Equal', 'NumpadAdd'].includes(e.code)) this.jump('in'); else if (['Minus', 'NumpadSubtract'].includes(e.code)) this.jump('out');
    });
    addEventListener('resize', () => { if (!this.el.hidden) this.moved(); });
    this.pointers();
  }
  pointers() {
    const P = new Map(), cv = this.cv; let far = 0, gap = 0;
    const mid = () => { const a = [...P.values()]; return a.length < 2 ? [a[0], 0] : [{ x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)]; };
    const spot = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, spot(e)); if (P.size === 1) far = 0; gap = mid()[1]; cv.classList.add('drag'); };
    cv.onpointermove = e => {
      if (!P.has(e.pointerId)) return; const [a] = mid(); P.set(e.pointerId, spot(e)); const [b, g] = mid();
      this.view.x -= (b.x - a.x) / this.view.s; this.view.z -= (b.y - a.y) / this.view.s; far += Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      if (g && gap) this.zoom(g / gap, b.x, b.y); gap = g; this.moved();
    };
    cv.onpointerup = cv.onpointercancel = e => { const p = P.get(e.pointerId); P.delete(e.pointerId); gap = 0; if (!P.size) cv.classList.remove('drag'); if (p && far < 6 && e.type === 'pointerup') this.tap(p); };
    cv.onwheel = e => { e.preventDefault(); const p = spot(e); this.zoom(Math.exp(-e.deltaY * .0014), p.x, p.y); this.moved(); };
  }
  tap(p) { const h = this.hits.filter(h => Math.hypot(h.x - p.x, h.y - p.y) < 24).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (h) { h.go(); this.refresh(); } }
  zoom(k, px = this.w / 2, py = this.h / 2) {
    const v = this.view, s = Math.min(26, Math.max(this.small, v.s * k)), a = (px - this.w / 2), b = (py - this.h / 2);
    v.x += a / v.s - a / s; v.z += b / v.s - b / s; v.s = s;
  }
  get small() { const [a, b, c, d] = this.bounds; return Math.min(this.w / (b - a), this.h / (d - c)) * .94; }
  jump(z) {
    const P = this.G.player.pos, [a, b, c, d] = this.bounds;
    if (z === 'in') this.zoom(1.5); else if (z === 'out') this.zoom(1 / 1.5); else if (z === 'me') Object.assign(this.view, { x: P.x, z: P.z, s: Math.max(9, this.view.s) }); else Object.assign(this.view, { x: (a + b) / 2, z: (c + d) / 2, s: this.small });
    this.moved();
  }
  // 拖動時底圖先跟著平移縮放，停下來再重拍清楚的一張
  moved() { this.size(); this.draw(); clearTimeout(this.wait); this.wait = setTimeout(() => { if (!this.el.hidden) { this.photograph(); this.draw(); } }, 140); }
  size() { const r = this.cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * k), H = Math.round(r.height * k); this.w = r.width; this.h = r.height; if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } this.dpr = k; }
  // 縮到看整個戰區時只畫線條：那個比例看不出細節，全場景畫一次太重
  photograph() { if (!this.camera || !this.w) return; if (this.view.s < 3) { this.photo = null; return; } try { this.photo = { ...this.view, w: this.w, h: this.h, floor: this.floor, img: this.camera.shoot(this.view, this.w, this.h, this.floor) }; } catch (e) { console.warn('[map] 底圖沒拍成，只畫線條', e); this.camera = null; this.photo = null; } }
  close() { this.el.hidden = true; clearTimeout(this.wait); this.photo = null; }
  open() {
    this.el.hidden = false; this.size(); const G = this.G, P = G.player.pos; this.floor = P.y;
    const pts = [P, ...this.path()], ops = this.ops(); for (const c of ops?.choices || []) pts.push(...c.pts);
    const w = G.field.waypoint(); if (w) pts.push(w.p);
    // 目標太遠時先看自己這一段，路線往畫面外延伸
    const near = pts.filter(p => Math.hypot(p.x - P.x, p.z - P.z) < 75);
    this.view = frame(near, this.w, this.h); this.photograph(); this.refresh(); this.el.querySelector('[data-close]').focus();
  }
  ops() { return this.G.mission?.() || null; }
  path() { const o = this.G.hud.obj; if (!o) return []; return o.route ? o.route.slice(o.i || 0) : [o.p]; }
  refresh() {
    const G = this.G, F = G.field, P = G.player.pos, sites = this.el.querySelector('[data-sites]'), ops = this.ops(); sites.replaceChildren();
    const away = p => `${Math.round(Math.hypot(p.x - P.x, p.z - P.z))} m`, head = t => { const h = document.createElement('h3'); h.textContent = t; sites.append(h); };
    const row = (id, mark, col, title, sub, dist, on, go) => {
      const b = document.createElement('button'), i = document.createElement('i'), t = document.createElement('span'), m = document.createElement('em'), s = document.createElement('small');
      b.type = 'button'; b.className = 'row'; b.dataset.site = id; b.style.setProperty('--c', col); b.setAttribute('aria-pressed', String(!!on)); i.textContent = mark; t.textContent = title; m.textContent = dist; s.textContent = sub; b.append(i, t, m, s);
      b.onclick = () => { go(); this.refresh(); this.el.querySelector(`[data-site="${id}"]`)?.focus(); }; sites.append(b);
    };
    const path = this.path(), goal = path.at(-1);
    head('目前目標'); row('main', '★', GOLD, G.objText || '前往主線目標', G.objSub?.trim() || '沿金色虛線走', goal ? away(goal) : '', !F.selected, () => { F.selected = null; });
    if (ops?.choices?.length) { head(`可以走的路　${ops.choices.length} 條，選一條會帶路`); for (const c of ops.choices) { const [k, name, note] = CHOICE[c.id]; row('way-' + c.id, k, CHOICE_COL[c.id], name, note, away(c.pts.at(-1)), ops.chosen === c.id, () => { F.selected = null; ops.pick(c.id); }); } }
    if (ops?.spur) { head('支線'); row('spur', '＋', LILAC, ops.spur.label, '可做可不做，會改變後面的情況', away(ops.spur.p), false, () => { Object.assign(this.view, { x: ops.spur.p.x, z: ops.spur.p.z, s: Math.max(9, this.view.s) }); this.moved(); }); }
    head('補給哨站'); for (const o of F.outposts) row(o.id, '補', F.claimed.has(o.id) ? '#8799a5' : F.secured(o) ? GREEN : LILAC, o.name, F.status(o), away(F.position(o)), F.selected === o.id, () => { F.selected = o.id; });
    if (G.scenicWaypoint) { head('自由探索'); row('__kitano', '景', SAND, '北野異人館街', '坡道、庭園與洋館', away(G.scenicWaypoint.p), F.selected === '__kitano', () => { F.selected = '__kitano'; }); }
    this.draw();
  }
  draw() {
    const G = this.G, F = G.field, x = this.cv.getContext('2d'), v = this.view, w = this.w, h = this.h, fl = this.floor, S = v.s, X = q => (q - v.x) * S + w / 2, Z = q => (q - v.z) * S + h / 2; this.hits = [];
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); x.fillStyle = '#0e1b22'; x.fillRect(0, 0, w, h);
    const f = this.photo; if (f) { const k = S / f.s; x.drawImage(f.img, X(f.x) - f.w * k / 2, Z(f.z) - f.h * k / 2, f.w * k, f.h * k); }
    // 牆先描邊再填滿，相連的牆會合成一塊
    const walls = [], cover = [], stairs = [], kb = G.kitano?.bounds;
    for (const b of G.solid.list) { const k = layer(b, fl); if (!k || X(b.x1) < 0 || X(b.x0) > w || Z(b.z1) < 0 || Z(b.z0) > h) continue; if (kb && b.x0 >= kb.x0 && b.x1 <= kb.x1 && b.z0 >= kb.z0 && b.z1 <= kb.z1 && b.x1 - b.x0 > 60) continue; (k === 'wall' ? walls : k === 'cover' ? cover : stairs).push(b); }
    const rect = (b, g = 0) => x.fillRect(X(b.x0) - g, Z(b.z0) - g, (b.x1 - b.x0) * S + g * 2, (b.z1 - b.z0) * S + g * 2);
    x.fillStyle = 'rgba(214,232,238,.95)'; for (const b of walls) rect(b, 1.2); x.fillStyle = '#132129'; for (const b of walls) rect(b);
    x.fillStyle = 'rgba(79,183,165,.62)'; for (const b of cover) if ((b.x1 - b.x0) * (b.z1 - b.z0) < 24) rect(b);
    x.fillStyle = 'rgba(232,217,168,.75)'; for (const b of stairs) { const along = b.ramp.axis === 'x', L = along ? b.x1 - b.x0 : b.z1 - b.z0, n = Math.max(3, Math.round(L * S / 5)); for (let i = 0; i < n; i++) { const t = i / n; if (along) x.fillRect(X(b.x0 + L * t), Z(b.z0), 1.6, (b.z1 - b.z0) * S); else x.fillRect(X(b.x0), Z(b.z0 + L * t), (b.x1 - b.x0) * S, 1.6); } }
    const text = (s, a, b, col, size = 15, align = 'left', weight = 600) => { x.font = `${weight} ${size}px ${FONT}`; x.textAlign = align; x.textBaseline = 'middle'; x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = 'rgba(5,14,18,.88)'; x.strokeText(s, a, b); x.fillStyle = col; x.fillText(s, a, b); };
    if (G.kitano) { this.line(x, G.kitano.routes.walk.map(p => [X(p[0]), Z(p[2])]), 'rgba(214,186,128,.8)', 3); if (S > 1.8) for (const l of G.kitano.landmarks) text(({ moegi: '萌黃館', kazamidori: '風見雞館', uroko: '魚鱗之家', tenman: '北野天滿神社' })[l.id] || '洋館', X(l.entrance[0]), Z(l.entrance[2]) - 14, SAND, 14, 'center'); }
    const P = G.player.pos, me = [X(P.x), Z(P.z)], ops = this.ops();
    // 視線範圍
    { const a = Math.PI / 2 - G.player.yaw, R = 26 * S, g = x.createRadialGradient(...me, 0, ...me, R); g.addColorStop(0, 'rgba(130,241,255,.34)'); g.addColorStop(1, 'rgba(130,241,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(...me); x.arc(...me, R, a - .62, a + .62); x.closePath(); x.fill(); }
    const taken = [], near = S >= 3;
    const badge = (px, pz, col, s, r = 13) => { x.beginPath(); x.arc(px, pz, r, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#071116'; x.stroke(); x.font = `700 ${r + 2}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#071116'; x.fillText(s, px, pz + 1); };
    // 走出畫面的目標貼在邊上，箭頭指方向
    const pin = (p, col, s, name, go) => {
      const a = X(p.x), b = Z(p.z), m = 26, u = Math.min(w - m, Math.max(m, a)), q = Math.min(h - 88, Math.max(m, b)), out = u !== a || q !== b;
      badge(u, q, col, s); if (out) { x.save(); x.translate(u, q); x.rotate(Math.atan2(b - q, a - u)); x.fillStyle = col; x.beginPath(); x.moveTo(24, 0); x.lineTo(15, -6); x.lineTo(15, 6); x.fill(); x.restore(); }
      taken.push([u - 18, q - 14, u + 18, q + 14]);
      if (name) { const right = u > w - 170, L = name.length * 16, r = right ? [u - 20 - L, q - 12, u - 19, q + 12] : [u + 19, q - 12, u + 20 + L, q + 12]; if (!taken.some(t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1])) { text(name, u + (right ? -20 : 20), q, col, 15, right ? 'right' : 'left'); taken.push(r); } } if (go) this.hits.push({ x: u, y: q, go });
    };
    if (near) for (const c of ops?.choices || []) if (ops.chosen !== c.id) this.line(x, c.pts.map(p => [X(p.x), Z(p.z)]), CHOICE_COL[c.id], 3, [2, 8]);
    const path = this.path();
    if (path.length) { this.line(x, [me, ...path.map(p => [X(p.x), Z(p.z)])], GOLD, 4, [10, 7]); pin(path.at(-1), GOLD, '★', near && ops?.choices?.length ? '' : '目標', () => { F.selected = null; }); }
    if (near) for (const c of ops?.choices || []) { const e = c.pts.at(-1); pin(e, CHOICE_COL[c.id], CHOICE[c.id][0], CHOICE[c.id][1], () => { F.selected = null; ops.pick(c.id); }); }
    if (ops?.spur) pin(ops.spur.p, LILAC, '＋', '支線', null);
    for (const o of F.outposts) pin(F.position(o), F.claimed.has(o.id) ? '#8799a5' : F.secured(o) ? GREEN : LILAC, '補', o.name, () => { F.selected = o.id; });
    if (G.scenicWaypoint) pin(G.scenicWaypoint.p, SAND, '景', '北野異人館街', () => { F.selected = '__kitano'; });
    const track = F.waypoint(); if (track) this.line(x, [me, [X(track.p.x), Z(track.p.z)]], LILAC, 3, [4, 7]);
    // 地名最後放，跟路標或彼此疊到就不寫
    const seen = new Set((near && ops?.choices || []).map(c => CHOICE[c.id][1])), size = S > 5 ? 18 : 15; taken.push([me[0] - 18, me[1] - 18, me[0] + 18, me[1] + 36]);
    for (const [name, px, pz, y = 0] of this.places) {
      const a = X(px), b = Z(pz), L = name.length * size / 2, r = [a - L, b - size / 2, a + L, b + size / 2];
      if (Math.abs(y - fl) > 5 || seen.has(name) || taken.some(t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1])) continue;
      taken.push(r); text(name, a, b, 'rgba(225,238,242,.88)', size, 'center');
    }
    // 地上撿得到的東西
    for (const L of G.loot || []) badge(X(L.p.x), Z(L.p.z), GREEN, '彈', 9); for (const i of G.shieldYard?.items || []) badge(X(i.p.x), Z(i.p.z), '#b9d6dc', '盾', 9);
    for (const a of G.contacts.search || []) { x.setLineDash([5, 6]); x.lineWidth = 2; x.strokeStyle = AMBER; x.beginPath(); x.arc(X(a.p.x), Z(a.p.z), a.radius * S, 0, 7); x.stroke(); x.setLineDash([]); }
    for (const c of G.contacts.items.values()) {
      const e = c.fresh && G.enemies.find(e => e.id === c.id), a = X(c.p.x), b = Z(c.p.z), other = Math.abs(c.p.y - fl) > 2.2 && c.type !== 'drone';
      if (e?.s) { x.save(); x.translate(a, b); x.rotate(-e.s.aimYaw); x.fillStyle = 'rgba(255,102,86,.35)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, Math.max(26, 6 * S), Math.PI / 2 - .4, Math.PI / 2 + .4); x.fill(); x.restore(); }
      x.beginPath(); x.arc(a, b, 9, 0, 7); if (c.fresh) { x.fillStyle = RED; x.fill(); x.lineWidth = 2; x.strokeStyle = '#1a0806'; x.stroke(); } else { x.setLineDash([3, 3]); x.lineWidth = 2; x.strokeStyle = AMBER; x.stroke(); x.setLineDash([]); }
      if (FOE[c.type]) { x.font = `700 11px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = c.fresh ? '#1a0806' : AMBER; x.fillText(FOE[c.type], a, b + .5); } if (other) text(c.p.y > fl ? '▲樓上' : '▼樓下', a, b - 17, c.fresh ? RED : AMBER, 12, 'center');
    }
    if (G.scout.active) pin(G.scout.pos, CY, '機', '無人機');
    x.save(); x.translate(...me); x.rotate(Math.PI - G.player.yaw); x.fillStyle = CY; x.strokeStyle = '#04222a'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -16); x.lineTo(11, 12); x.lineTo(0, 6); x.lineTo(-11, 12); x.closePath(); x.fill(); x.stroke(); x.restore(); text('你', me[0], me[1] + 26, CY, 15, 'center');
    // 比例尺、樓層
    const step = [5, 10, 20, 50, 100].find(m => m * S > 70) || 100; if (w > 460) { x.fillStyle = 'rgba(7,17,22,.78)'; x.fillRect(14, h - 50, step * S + 76, 36); x.strokeStyle = '#d7e6ea'; x.lineWidth = 2; x.beginPath(); x.moveTo(26, h - 30); x.lineTo(26, h - 24); x.lineTo(26 + step * S, h - 24); x.lineTo(26 + step * S, h - 30); x.stroke(); text(`${step} m`, 34 + step * S, h - 30, '#d7e6ea', 14); }
    if (fl < -1.5 || fl > 2) text(fl < 0 ? '目前在地下' : `目前在高處 ${fl.toFixed(0)} m`, 20, 26, CY, 16);
  }
  line(x, pts, col, width, dash = []) {
    if (pts.length < 2) return; x.lineCap = x.lineJoin = 'round';
    for (const [c, k] of [['rgba(4,12,16,.8)', width + 3.5], [col, width]]) { x.setLineDash(dash); x.strokeStyle = c; x.lineWidth = k; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); } x.setLineDash([]);
  }
}
