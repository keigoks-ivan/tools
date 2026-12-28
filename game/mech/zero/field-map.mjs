// 戰術地圖：打開時從正上方拍一次真的場景（切掉天花板，室內也看得到）當地面，牆和掩體立起來成沙盤，
// 上面疊路線、敵情、圖示和掃描動畫。遊戲進行中不拍、不畫；只有地圖開著才跑動畫，縮放拖動停下來才重拍。
import * as THREE from 'three';
import { BODY, DISPLAY } from '../typography.mjs';

const CY = '#7ff3ff', GOLD = '#ffb347', RED = '#ff4f45', GREEN = '#9ff08e', LILAC = '#c9a6ff', SAND = '#e2c583', GREY = '#8799a5';
const FOE = { trooper: '步兵', officer: '軍官', shield: '盾兵', sniper: '狙擊手', heavy: '重裝兵', drone: '無人機' };
// 岔路：編號、名稱、說明、敵人多不多（看 script.js 那條路上的配置）
const CHOICE = { arcade: ['1', '商場', '繞過檢查哨，沿途有店長要救', 1], vehicle: ['2', '裝甲車', '開車直接衝過檢查線', 2], factory: ['3', '工廠', '接通備用電源，從側門出去', 2], street: ['4', '街道', '最短，但要正面突圍', 3] };
const CHOICE_COL = { arcade: '#74e6a0', vehicle: '#ffa05c', factory: '#79b8ff', street: '#ff7d7d' };
const calm = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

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
    const s = i * 4, v = 24 + 128 * Math.min(1.2, Math.max(0, (L - lo) / (hi - lo))), m = half[d[s]] * .3 + half[d[s + 1]] * .6 + half[d[s + 2]] * .1 + 1e-5;
    const tone = (a, t) => v * (.62 + .38 * Math.min(2.2, half[a] / m)) * t;
    P[o] = tone(d[s], .74); P[o + 1] = tone(d[s + 1], .98); P[o + 2] = tone(d[s + 2], 1.14); P[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
}

const CSS = `#fieldMap[hidden]{display:none}#fieldMap{--cy:#7ff3ff;position:fixed;inset:0;z-index:120;background:#050d12;color:#e4f2f6;overflow:hidden;font:500 16px/1.4 var(--type-body);animation:fmIn .22s ease-out}@keyframes fmIn{from{opacity:0}}
#fieldMap canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair}#fieldMap canvas.drag{cursor:grabbing}
#fieldMap::after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,#0000 0 2px,#00070a38 2px 3px),radial-gradient(ellipse at 60% 50%,#0000 52%,#020609cc 100%)}
#fieldMap aside,#fieldMap .bar{z-index:1}#fieldMap aside{position:absolute;left:0;top:0;bottom:0;width:360px;box-sizing:border-box;padding:22px 34px 70px 24px;overflow:auto;scrollbar-width:thin;scrollbar-color:#2f5866 #0000;background:linear-gradient(90deg,#061319f2 0 78%,#06131900)}
#fieldMap .cap{border-left:4px solid #ffb347;padding-left:12px;margin-bottom:6px}#fieldMap .cap p{margin:0;font:600 13px/1.2 var(--type-display);letter-spacing:.14em;color:#ffb347}#fieldMap h2{margin:2px 0 0;font:700 30px/1.1 var(--type-body);letter-spacing:.04em}
#fieldMap h3{display:flex;align-items:center;gap:10px;margin:18px 0 6px;font:600 14px/1.3 var(--type-body);color:var(--cy)}#fieldMap h3::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,#7ff3ff66,#7ff3ff00)}
#fieldMap button{font:inherit;color:inherit;cursor:pointer;border:0;background:none}
#fieldMap .row{position:relative;display:grid;grid-template-columns:34px 1fr auto;gap:0 12px;align-items:center;width:100%;min-height:52px;margin:5px 0;padding:8px 14px 8px 12px;text-align:left;background:linear-gradient(90deg,#12303bcc,#0c212a99);clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%);transition:transform .14s,background .14s}
#fieldMap .row::before{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--c);opacity:.55}#fieldMap .row:hover,#fieldMap .row:focus-visible{transform:translateX(6px);background:linear-gradient(90deg,#1d4a5a,#12303b);outline:none}
#fieldMap .row[aria-pressed=true]{background:linear-gradient(90deg,color-mix(in srgb,var(--c) 34%,#0c212a),#0c212acc)}#fieldMap .row[aria-pressed=true]::before{width:6px;opacity:1}
#fieldMap .row i{grid-row:span 2;width:25px;height:25px;margin:auto;transform:rotate(45deg);display:grid;place-items:center;background:var(--c);color:#06131a;font-style:normal}#fieldMap .row i b{transform:rotate(-45deg);font:700 16px/1 var(--type-display)}#fieldMap .row span{font-weight:700}#fieldMap .row em{font:600 16px var(--type-display);color:var(--c)}#fieldMap .row small{grid-column:2/4;font-size:14px;color:#a9c3cd}
#fieldMap .risk{display:inline-flex;gap:3px;margin-left:8px;vertical-align:1px}#fieldMap .risk u{width:9px;height:9px;background:#ffffff26;transform:skewX(-18deg)}#fieldMap .risk u.on{background:#ff6a5c}
#fieldMap .bar{position:absolute;right:20px;bottom:16px;display:flex;gap:6px;align-items:center}#fieldMap .bar button{min-width:46px;height:44px;padding:0 13px;background:#0c212ae0;box-shadow:inset 0 0 0 1px #3d6b7a;clip-path:polygon(9px 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%,0 9px)}#fieldMap .bar button:hover,#fieldMap .bar button:focus-visible{background:#7ff3ff;color:#06131a;outline:none}#fieldMap .bar kbd{font:700 14px var(--type-display);margin-right:7px;padding:1px 6px;border-radius:3px;background:#e4f2f6;color:#06131a}
#fieldMap .hint{position:absolute;z-index:1;right:30px;top:24px;margin:0;font-size:14px;color:#a9c3cd;text-shadow:0 1px 4px #000}@media(hover:none){#fieldMap .hint,#fieldMap kbd{display:none}}
@media(max-width:900px),(max-height:480px){#fieldMap aside{width:270px;padding:12px 22px 20px 12px}#fieldMap h2{font-size:21px}#fieldMap .hint{display:none}#fieldMap .bar{right:10px;bottom:10px}#fieldMap .bar button{padding:0 10px}}
@media(max-width:620px) and (orientation:portrait){#fieldMap aside{top:auto;width:100%;height:46%;padding:14px 14px 20px;background:#061319f5;border-top:2px solid #ffb347}#fieldMap .bar{bottom:calc(46% + 10px)}}
@media(prefers-reduced-motion:reduce){#fieldMap,#fieldMap .row{animation:none;transition:none}}`;

// 圖示：全部用線畫，中心在 0,0
function glyph(x, kind, r) {
  x.beginPath();
  if (kind === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .44 : r; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fill(); }
  else if (kind === 'supply') { const t = r * .32; x.rect(-t, -r * .85, t * 2, r * 1.7); x.rect(-r * .85, -t, r * 1.7, t * 2); x.fill(); }
  else if (kind === 'view') { x.moveTo(-r, r * .7); x.lineTo(-r * .2, -r * .6); x.lineTo(r * .25, r * .1); x.lineTo(r * .5, -r * .25); x.lineTo(r, r * .7); x.closePath(); x.fill(); }
  else if (kind === 'plus') { x.lineWidth = r * .42; x.moveTo(0, -r * .8); x.lineTo(0, r * .8); x.moveTo(-r * .8, 0); x.lineTo(r * .8, 0); x.stroke(); }
  else if (kind === 'flag') { x.rect(-r * .6, -r, r * .26, r * 2); x.moveTo(-r * .4, -r); x.lineTo(r * .85, -r * .45); x.lineTo(-r * .4, r * .1); x.fill(); }
  else if (kind === 'shield') { x.moveTo(0, -r); x.lineTo(r * .8, -r * .6); x.lineTo(r * .7, r * .3); x.lineTo(0, r); x.lineTo(-r * .7, r * .3); x.lineTo(-r * .8, -r * .6); x.closePath(); x.fill(); }
  else if (kind === 'sniper') { x.lineWidth = r * .24; x.arc(0, 0, r * .6, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(a * r * .3, b * r * .3); x.lineTo(a * r * 1.05, b * r * 1.05); } x.stroke(); }
  else if (kind === 'heavy') { x.rect(-r * .75, -r * .75, r * 1.5, r * 1.5); x.fill(); }
  else if (kind === 'officer') { x.lineWidth = r * .34; for (const k of [-.45, .25]) { x.moveTo(-r * .75, r * (k + .4)); x.lineTo(0, r * (k - .3)); x.lineTo(r * .75, r * (k + .4)); } x.stroke(); }
  else if (kind === 'drone') { x.lineWidth = r * .3; x.moveTo(-r * .7, -r * .7); x.lineTo(r * .7, r * .7); x.moveTo(r * .7, -r * .7); x.lineTo(-r * .7, r * .7); x.stroke(); }
  else { x.moveTo(0, -r * .85); x.lineTo(r * .8, r * .65); x.lineTo(-r * .8, r * .65); x.closePath(); x.fill(); }
}

export class FieldMap {
  constructor(G, bounds, close, { places = [], camera = null, info = () => ({}) } = {}) {
    Object.assign(this, { G, bounds, places, camera, info, onClose: close, view: { x: 0, z: 0, s: 4 }, goal: { x: 0, z: 0, s: 4 }, hits: [], keys: new Set() });
    const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
    this.el = document.createElement('section'); this.el.id = 'fieldMap'; this.el.hidden = true;
    for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-label', '戰術地圖']]) this.el.setAttribute(k, v);
    this.el.innerHTML = `<canvas aria-label="戰區平面圖"></canvas><aside><div class="cap"><p data-ch></p><h2>戰術地圖</h2></div><div data-sites></div></aside>
<p class="hint">點地圖放標記　滾輪縮放　拖曳或 WASD 移動</p><div class="bar"><button type="button" data-z="out" aria-label="縮小">−</button><button type="button" data-z="in" aria-label="放大">＋</button><button type="button" data-z="me"><kbd>空白</kbd>我的位置</button><button type="button" data-z="all"><kbd>F</kbd>整個戰區</button><button type="button" data-close><kbd>M</kbd>返回</button></div>`;
    document.body.append(this.el); this.cv = this.el.querySelector('canvas'); this.ground = document.createElement('canvas'); this.panel = this.el.querySelector('aside');
    this.el.querySelector('[data-close]').onclick = () => this.onClose();
    this.el.querySelectorAll('[data-z]').forEach(b => { b.onclick = () => this.jump(b.dataset.z); });
    addEventListener('keydown', e => {
      if (this.el.hidden) return; const k = e.code, way = +k.match(/^Digit([1-4])$/)?.[1];
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) { e.preventDefault(); this.keys.add(k); return; }
      if (e.repeat) return;
      if (k === 'KeyM' || k === 'Escape') { e.preventDefault(); this.onClose(); } else if (k === 'Space') { e.preventDefault(); this.jump('me'); } else if (k === 'KeyF') this.jump('all');
      else if (['Equal', 'NumpadAdd'].includes(k)) this.jump('in'); else if (['Minus', 'NumpadSubtract'].includes(k)) this.jump('out');
      else if (way) this.el.querySelector(`[data-way="${way}"]`)?.click();
    });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    addEventListener('resize', () => { if (!this.el.hidden) { this.size(); this.still = 0; this.dirty = true; } });
    this.pointers();
  }
  pointers() {
    const P = new Map(), cv = this.cv; let far = 0, gap = 0;
    const mid = () => { const a = [...P.values()]; return a.length < 2 ? [a[0], 0] : [{ x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)]; };
    const spot = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.onpointerdown = e => { if (e.button > 0) return; cv.setPointerCapture(e.pointerId); P.set(e.pointerId, spot(e)); if (P.size === 1) far = 0; else far = 99; gap = mid()[1]; };
    cv.onpointermove = e => {
      this.mouse = e.pointerType === 'mouse' ? spot(e) : null; if (!P.has(e.pointerId)) return;
      const [a] = mid(); P.set(e.pointerId, spot(e)); const [b, g] = mid(); far += Math.abs(b.x - a.x) + Math.abs(b.y - a.y); if (far < 6) return; cv.classList.add('drag');
      const v = this.view; this.anchor = null; v.x -= (b.x - a.x) / v.s; v.z -= (b.y - a.y) / v.s; Object.assign(this.goal, v);
      if (g && gap) { this.zoom(g / gap, b.x, b.y); Object.assign(v, this.goal); this.anchor = null; } gap = g; this.dirty = true;
    };
    cv.onpointerup = cv.onpointercancel = e => { const p = P.get(e.pointerId); P.delete(e.pointerId); gap = 0; if (!P.size) cv.classList.remove('drag'); if (p && far < 6 && e.type === 'pointerup') this.tap(p); };
    cv.onpointerleave = () => { this.mouse = null; };
    cv.oncontextmenu = e => { e.preventDefault(); const F = this.G.field; if (F.selected === '__pin') { F.selected = null; this.refresh(); } };
    cv.onwheel = e => { e.preventDefault(); const p = spot(e); this.zoom(Math.exp(-e.deltaY * .0016), p.x, p.y); };
  }
  over(p) { return this.hits.filter(h => Math.hypot(h.x - p.x, h.y - p.y) < 22).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; }
  // 點圖示＝追蹤它；點空地＝放自己的標記，遊戲畫面上會指路
  tap(p) {
    const h = this.over(p), F = this.G.field; if (h && !h.go) return;
    if (h) h.go(); else { const x = this.view.x + (p.x - this.cx) / this.view.s, z = this.view.z + (p.y - this.cy) / this.view.s; F.pin = new THREE.Vector3(x, this.G.solid.floorAt(x, z, this.floor + 1), z); F.selected = '__pin'; }
    this.refresh();
  }
  zoom(k, px = this.cx, py = this.cy) {
    const v = this.view, g = this.goal, a = (px - this.cx), b = (py - this.cy); g.s = Math.min(26, Math.max(this.small, g.s * k));
    this.anchor = { x: v.x + a / v.s, z: v.z + b / v.s, a, b }; g.x = this.anchor.x - a / g.s; g.z = this.anchor.z - b / g.s;
  }
  get small() { const [a, b, c, d] = this.bounds, r = this.room; return Math.min((r[2] - r[0]) / (b - a), (r[3] - r[1]) / (d - c)) * .94; }
  jump(z) {
    const P = this.G.player.pos, [a, b, c, d] = this.bounds; if (z === 'in') return this.zoom(1.5); if (z === 'out') return this.zoom(1 / 1.5); this.anchor = null;
    Object.assign(this.goal, z === 'me' ? { x: P.x, z: P.z, s: Math.max(10, this.goal.s) } : { x: (a + b) / 2, z: (c + d) / 2, s: this.small });
  }
  size() {
    const r = this.cv.getBoundingClientRect(), k = this.dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * k), H = Math.round(r.height * k), p = this.panel.getBoundingClientRect(); this.w = r.width; this.h = r.height;
    for (const c of [this.cv, this.ground]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    this.room = p.width > r.width * .9 ? [0, 0, this.w, p.top] : [p.width * .86, 0, this.w, this.h]; this.cx = (this.room[0] + this.room[2]) / 2; this.cy = (this.room[1] + this.room[3]) / 2;
  }
  // 縮到看整個戰區時只畫沙盤：那個比例看不出細節，全場景畫一次太重
  photograph() {
    const v = this.view; if (!this.camera || !this.w) return; if (v.s < 3) { this.photo = null; return; }
    const at = { x: v.x + (this.w / 2 - this.cx) / v.s, z: v.z + (this.h / 2 - this.cy) / v.s, s: v.s };
    try { this.photo = { ...at, w: this.w, h: this.h, img: this.camera.shoot(at, this.w, this.h, this.floor) }; } catch (e) { console.warn('[map] 底圖沒拍成，只畫線條', e); this.camera = null; this.photo = null; }
  }
  close() { this.el.hidden = true; cancelAnimationFrame(this.raf); this.photo = null; this.keys.clear(); this.mouse = null; }
  open() {
    this.el.hidden = false; this.size(); const G = this.G, P = G.player.pos, i = this.info(); this.floor = P.y;
    this.el.querySelector('[data-ch]').textContent = i.n ? `CHAPTER ${String(i.n).padStart(2, '0')}　${i.name || ''}` : '神戶戰區';
    const pts = [P, ...this.path()], ops = this.ops(); for (const c of ops?.choices || []) pts.push(...c.pts); const w = G.field.waypoint(); if (w) pts.push(w.p);
    // 目標太遠時先看自己這一段，路線往畫面外延伸
    this.goal = frame(pts.filter(p => Math.hypot(p.x - P.x, p.z - P.z) < 75), this.room[2] - this.room[0], this.room[3] - this.room[1]); this.anchor = null;
    this.view = { ...this.goal }; this.photograph(); this.dirty = true; this.still = 9; this.t0 = this.last = performance.now(); this.refresh(); this.el.querySelector('[data-close]').focus({ preventScroll: true });
    cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(t => this.tick(t));
  }
  // 視角滑過去，停穩之後補拍一張清楚的地面
  tick(now) {
    if (this.el.hidden) return; this.raf = requestAnimationFrame(t => this.tick(t));
    const dt = Math.min(.05, Math.max(0, (now - this.last) / 1000)), v = this.view, g = this.goal, K = this.keys, u = 520 * dt / v.s; this.last = now;
    if (K.size) { this.anchor = null; g.x += u * (K.has('KeyD') + K.has('ArrowRight') - K.has('KeyA') - K.has('ArrowLeft')); g.z += u * (K.has('KeyS') + K.has('ArrowDown') - K.has('KeyW') - K.has('ArrowUp')); }
    const [a, b, c, d] = this.bounds; g.x = Math.min(b, Math.max(a, g.x)); g.z = Math.min(d, Math.max(c, g.z));
    const k = calm() ? 1 : 1 - Math.exp(-dt * 13), off = Math.abs(g.x - v.x) * v.s + Math.abs(g.z - v.z) * v.s + Math.abs(g.s / v.s - 1) * 300;
    if (off > .4) {
      v.s *= Math.pow(g.s / v.s, k); const n = this.anchor; if (n) { v.x = n.x - n.a / v.s; v.z = n.z - n.b / v.s; } else { v.x += (g.x - v.x) * k; v.z += (g.z - v.z) * k; } this.dirty = true;
    }
    if (this.dirty) { this.paint(); this.dirty = false; this.still = 0; } else if (this.still < 9 && (this.still += dt) > .13) { this.still = 9; this.photograph(); this.paint(); }
    this.draw(now);
  }
  ops() { return this.G.mission?.() || null; }
  path() { const o = this.G.hud.obj; if (!o) return []; return o.route ? o.route.slice(o.i || 0) : [o.p]; }
  refresh() {
    const G = this.G, F = G.field, P = G.player.pos, sites = this.el.querySelector('[data-sites]'), ops = this.ops(), top = this.panel.scrollTop; sites.replaceChildren();
    const away = p => `${Math.round(Math.hypot(p.x - P.x, p.z - P.z))} m`, head = t => { const h = document.createElement('h3'); h.textContent = t; sites.append(h); };
    const row = (id, mark, col, title, sub, dist, on, go, risk) => {
      const b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('b'), t = document.createElement('span'), m = document.createElement('em'), s = document.createElement('small');
      b.type = 'button'; b.className = 'row'; b.dataset.site = id; b.style.setProperty('--c', col); b.setAttribute('aria-pressed', String(!!on)); n.textContent = mark; i.append(n); t.textContent = title; m.textContent = dist; s.textContent = sub; b.append(i, t, m, s);
      if (risk) { b.dataset.way = mark; const r = document.createElement('span'); r.className = 'risk'; r.setAttribute('aria-label', '危險程度 ' + ['', '低', '中', '高'][risk]); for (let q = 1; q < 4; q++) { const u = document.createElement('u'); if (q <= risk) u.className = 'on'; r.append(u); } t.append(r); }
      b.onclick = () => { go(); this.refresh(); this.el.querySelector(`[data-site="${id}"]`)?.focus({ preventScroll: true }); }; sites.append(b);
    };
    const look = p => { this.anchor = null; Object.assign(this.goal, { x: p.x, z: p.z, s: Math.max(8, this.goal.s) }); }, goal = this.path().at(-1);
    head('目前目標'); row('main', '★', GOLD, G.objText || '前往主線目標', G.objSub?.trim() || '沿橘色路線走', goal ? away(goal) : '', !F.selected, () => { F.selected = null; if (goal) look(goal); });
    if (ops?.choices?.length) { head('選一條路　紅格越多越危險'); for (const c of ops.choices) { const [k, name, note, risk] = CHOICE[c.id]; row('way-' + c.id, k, CHOICE_COL[c.id], name, note, away(c.pts.at(-1)), ops.chosen === c.id, () => { F.selected = null; ops.pick(c.id); }, risk); } }
    if (ops?.spur) { head('支線任務'); row('spur', '＋', LILAC, ops.spur.label, '可做可不做，會改變後面的情況', away(ops.spur.p), false, () => look(ops.spur.p)); }
    if (F.selected === '__pin' && F.pin) { head('我的標記'); row('pin', '◆', CY, '前往標記', '再按一次取消', away(F.pin), true, () => { F.selected = null; }); }
    if (F.outposts.length) head('補給哨站'); for (const o of F.outposts) row(o.id, '✚', F.claimed.has(o.id) ? GREY : F.secured(o) ? GREEN : LILAC, o.name, F.status(o), away(F.position(o)), F.selected === o.id, () => { F.selected = o.id; look(F.position(o)); });
    if (G.scenicWaypoint) { head('自由探索'); row('__kitano', '▲', SAND, '北野異人館街', '坡道、庭園與洋館', away(G.scenicWaypoint.p), F.selected === '__kitano', () => { F.selected = '__kitano'; look(G.scenicWaypoint.p); }); }
    this.panel.scrollTop = top;
  }
  // 不會動的那層：地面照片、格線、立起來的牆和掩體
  paint() {
    const G = this.G, x = this.ground.getContext('2d'), v = this.view, w = this.w, h = this.h, fl = this.floor, S = v.s, X = q => (q - v.x) * S + this.cx, Z = q => (q - v.z) * S + this.cy;
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); x.fillStyle = '#07141a'; x.fillRect(0, 0, w, h);
    const f = this.photo; if (f) { const k = S / f.s; x.drawImage(f.img, X(f.x) - f.w * k / 2, Z(f.z) - f.h * k / 2, f.w * k, f.h * k); }
    const step = S > 5 ? 10 : 50; x.strokeStyle = 'rgba(127,243,255,.09)'; x.lineWidth = 1; x.beginPath();
    for (let q = Math.ceil((v.x - this.cx / S) / step) * step; X(q) < w; q += step) { x.moveTo(X(q), 0); x.lineTo(X(q), h); } for (let q = Math.ceil((v.z - this.cy / S) / step) * step; Z(q) < h; q += step) { x.moveTo(0, Z(q)); x.lineTo(w, Z(q)); } x.stroke();
    const walls = [], cover = [], stairs = [], kb = G.kitano?.bounds;
    for (const b of G.solid.list) { const k = layer(b, fl); if (!k || X(b.x1) < 0 || X(b.x0) > w || Z(b.z1) < 0 || Z(b.z0) > h + 40) continue; if (kb && b.x0 >= kb.x0 && b.x1 <= kb.x1 && b.z0 >= kb.z0 && b.z1 <= kb.z1 && b.x1 - b.x0 > 60) continue; (k === 'wall' ? walls : k === 'cover' ? cover : stairs).push(b); }
    x.fillStyle = 'rgba(255,214,140,.8)'; for (const b of stairs) { const along = b.ramp.axis === 'x', L = along ? b.x1 - b.x0 : b.z1 - b.z0, n = Math.max(3, Math.round(L * S / 6)); for (let i = 0; i < n; i++) { const t = i / n; if (along) x.fillRect(X(b.x0 + L * t), Z(b.z0), 1.8, (b.z1 - b.z0) * S); else x.fillRect(X(b.x0), Z(b.z0 + L * t), (b.x1 - b.x0) * S, 1.8); } }
    // 立體：頂面往上移一點，露出朝下的那面；先畫側面、再一起描邊填頂，相連的牆會合成一塊
    const raise = (list, tall, side, edge, top) => {
      const up = tall * S * .36, R = (b, g) => x.fillRect(X(b.x0) - g, Z(b.z0) - up - g, (b.x1 - b.x0) * S + g * 2, (b.z1 - b.z0) * S + g * 2);
      x.fillStyle = 'rgba(0,6,9,.45)'; for (const b of list) x.fillRect(X(b.x0) + up * .3, Z(b.z0), (b.x1 - b.x0) * S + up * .35, (b.z1 - b.z0) * S + up * .45);
      x.fillStyle = side; for (const b of list) x.fillRect(X(b.x0), Z(b.z1) - up, (b.x1 - b.x0) * S, up); x.fillStyle = edge; for (const b of list) R(b, 1.3); x.fillStyle = top; for (const b of list) R(b, 0);
    };
    raise(cover.filter(b => (b.x1 - b.x0) * (b.z1 - b.z0) < 24), .9, '#1c6b62', '#8ff5e1', '#2f9c8c');
    if (!this.hatch) { const p = document.createElement('canvas'); p.width = p.height = 12; const y = p.getContext('2d'); y.fillStyle = '#0d222b'; y.fillRect(0, 0, 12, 12); y.strokeStyle = 'rgba(127,243,255,.1)'; y.lineWidth = 1.4; y.beginPath(); for (const o of [-12, 0, 12]) { y.moveTo(o, 12); y.lineTo(o + 12, 0); } y.stroke(); this.hatch = x.createPattern(p, 'repeat'); }
    raise(walls, 2.2, '#2f6474', '#9be9f5', this.hatch);
    if (G.kitano) this.line(x, G.kitano.routes.walk.map(p => [X(p[0]), Z(p[2])]), 'rgba(226,197,131,.75)', 3);
  }
  // 每一格都重畫的那層：路線、圖示、掃描
  draw(now) {
    const G = this.G, F = G.field, x = this.cv.getContext('2d'), v = this.view, w = this.w, h = this.h, fl = this.floor, S = v.s, X = q => (q - v.x) * S + this.cx, Z = q => (q - v.z) * S + this.cy, still = calm(), T = still ? 0 : Math.max(0, now - this.t0) / 1000, [L0, T0, R0, B0] = this.room;
    this.hits = []; const P = G.player.pos, me = [X(P.x), Z(P.z)], ops = this.ops(), near = S >= 3, taken = [[me[0] - 18, me[1] - 18, me[0] + 18, me[1] + 18]], pulse = (T * .75) % 1;
    x.setTransform(1, 0, 0, 1, 0, 0); const wave = still ? 9 : T / .62;
    if (wave < 1) { x.fillStyle = '#050d12'; x.fillRect(0, 0, this.cv.width, this.cv.height); } x.save(); x.scale(this.dpr, this.dpr);
    // 打開時從自己的位置掃出去
    const reach = Math.hypot(w, h); if (wave < 1) { x.beginPath(); x.arc(...me, reach * wave * wave, 0, 7); x.clip(); } x.drawImage(this.ground, 0, 0, w, h);
    const text = (s, a, b, col, size = 15, align = 'left', font = BODY) => { x.font = `700 ${size}px ${font}`; x.textAlign = align; x.textBaseline = 'middle'; x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = 'rgba(3,11,15,.9)'; x.strokeText(s, a, b); x.fillStyle = col; x.fillText(s, a, b); };
    // 雷達掃描線
    if (!still) { const a = T * 1.1, R = Math.max(180, 42 * S), g = x.createConicGradient ? x.createConicGradient(a - .9, ...me) : null; if (g) { g.addColorStop(0, 'rgba(127,243,255,0)'); g.addColorStop(.143, 'rgba(127,243,255,.15)'); g.addColorStop(.1432, 'rgba(127,243,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(...me, R, 0, 7); x.fill(); } x.lineWidth = 1; x.strokeStyle = `rgba(127,243,255,${.3 * (1 - pulse)})`; x.beginPath(); x.arc(...me, R * pulse, 0, 7); x.stroke(); }
    { const a = Math.PI / 2 - G.player.yaw, R = 24 * S, g = x.createRadialGradient(...me, 0, ...me, R); g.addColorStop(0, 'rgba(127,243,255,.4)'); g.addColorStop(1, 'rgba(127,243,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(...me); x.arc(...me, R, a - .62, a + .62); x.closePath(); x.fill(); }
    // 菱形圖示；選中的外面多一圈會轉的框
    const mark = (a, b, col, kind, r = 13, on = false, num = '') => {
      x.save(); x.translate(a, b); if (on) { x.save(); x.rotate(Math.PI / 4 + T * .8); x.strokeStyle = col; x.lineWidth = 2.5; const q = r * 1.25 + 3 * Math.sin(T * 4); x.setLineDash([q * .8, q * 1.2]); x.lineDashOffset = q * .4; x.strokeRect(-q, -q, q * 2, q * 2); x.restore(); }
      x.save(); x.rotate(Math.PI / 4); x.fillStyle = '#04131a'; x.fillRect(-r, -r, r * 2, r * 2); x.fillStyle = col; x.fillRect(-r + 2.5, -r + 2.5, r * 2 - 5, r * 2 - 5); x.restore();
      x.fillStyle = x.strokeStyle = '#04131a'; if (num) { x.font = `700 ${r * 1.35}px ${DISPLAY}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 0, 1); } else glyph(x, kind, r * .62); x.restore();
    };
    // 走出畫面的目標貼在邊上，箭頭指方向；名字會疊到就不寫，滑過去仍看得到
    const pin = (p, col, kind, name, { go = null, on = false, sub = '', num = '' } = {}) => {
      const a = X(p.x), b = Z(p.z), u = Math.min(R0 - 34, Math.max(L0 + 30, a)), e = Math.min(B0 - 100, Math.max(T0 + 64, b)), out = u !== a || e !== b; let q = e;
      if (out) for (let i = 0; i < 5 && taken.some(t => u > t[0] - 16 && u < t[2] + 16 && q > t[1] - 14 && q < t[3] + 14); i++) q += e > (T0 + B0) / 2 ? -36 : 36;
      if (out) { x.save(); x.translate(u, q); x.rotate(Math.atan2(b - q, a - u)); x.fillStyle = col; const k = 25 + (still ? 0 : 3 * Math.sin(T * 5)); x.beginPath(); x.moveTo(k + 9, 0); x.lineTo(k, -7); x.lineTo(k, 7); x.fill(); x.restore(); }
      else if (on || kind === 'star') { x.strokeStyle = col; x.globalAlpha = 1 - pulse; x.lineWidth = 2; x.beginPath(); x.ellipse(u, q, 16 + 34 * pulse, 16 + 34 * pulse, 0, 0, 7); x.stroke(); x.globalAlpha = 1; }
      mark(u, q, col, kind, out ? 10 : 13, on, num); taken.push([u - 20, q - 16, u + 20, q + 16]); this.hits.push({ x: u, y: q, go, name, sub, p, col });
      if (!name) return; const right = u > R0 - 190, L = name.length * 16, r = right ? [u - 24 - L, q - 11, u - 21, q + 11] : [u + 21, q - 11, u + 24 + L, q + 11];
      if (!taken.some(t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1])) { text(name, u + (right ? -24 : 24), q, col, 16, right ? 'right' : 'left'); taken.push(r); }
    };
    const flow = -T * 34, path = this.path();
    if (near) for (const c of ops?.choices || []) if (ops.chosen !== c.id) { x.globalAlpha = .8; this.line(x, c.pts.map(p => [X(p.x), Z(p.z)]), CHOICE_COL[c.id], 3, [2, 9], flow * .4); x.globalAlpha = 1; }
    if (path.length) { const l = [me, ...path.map(p => [X(p.x), Z(p.z)])]; x.globalAlpha = .2; this.line(x, l, GOLD, 15); x.globalAlpha = 1; this.line(x, l, GOLD, 5, [16, 10], flow); }
    const track = F.waypoint(); if (track) this.line(x, [me, [X(track.p.x), Z(track.p.z)]], F.selected === '__pin' ? CY : LILAC, 3, [5, 9], flow);
    if (near) for (const c of ops?.choices || []) pin(c.pts.at(-1), CHOICE_COL[c.id], '', CHOICE[c.id][1], { num: CHOICE[c.id][0], on: ops.chosen === c.id, sub: CHOICE[c.id][2], go: () => { F.selected = null; ops.pick(c.id); } });
    if (path.length && !(near && ops?.choices?.length)) pin(path.at(-1), GOLD, 'star', '目標', { on: !F.selected, sub: G.objText || '', go: () => { F.selected = null; } });
    if (ops?.spur) pin(ops.spur.p, LILAC, 'plus', '支線', { sub: ops.spur.label });
    for (const o of F.outposts) pin(F.position(o), F.claimed.has(o.id) ? GREY : F.secured(o) ? GREEN : LILAC, 'supply', o.name, { on: F.selected === o.id, sub: F.status(o), go: () => { F.selected = o.id; } });
    if (G.scenicWaypoint) pin(G.scenicWaypoint.p, SAND, 'view', '北野異人館街', { on: F.selected === '__kitano', sub: '自由探索', go: () => { F.selected = '__kitano'; } });
    if (F.selected === '__pin' && F.pin) pin(F.pin, CY, 'flag', '我的標記', { on: true, sub: '再點一次取消', go: () => { F.selected = null; } });
    for (const L of G.loot || []) { mark(X(L.p.x), Z(L.p.z), GREEN, 'supply', 8); this.hits.push({ x: X(L.p.x), y: Z(L.p.z), name: `手榴彈 ×${L.n}`, p: L.p, col: GREEN }); }
    for (const i of G.shieldYard?.items || []) { mark(X(i.p.x), Z(i.p.z), '#b9d6dc', 'shield', 9); this.hits.push({ x: X(i.p.x), y: Z(i.p.z), name: '防彈盾', sub: `耐久 ${Math.round(i.shield.k * 100)}%`, p: i.p, col: '#b9d6dc' }); }
    for (const a of G.contacts.search || []) { const c = [X(a.p.x), Z(a.p.z)], R = a.radius * S; x.fillStyle = 'rgba(255,179,71,.1)'; x.setLineDash([8, 7]); x.lineDashOffset = flow * .5; x.lineWidth = 2; x.strokeStyle = GOLD; x.beginPath(); x.arc(...c, R, 0, 7); x.fill(); x.stroke(); x.setLineDash([]); }
    for (const c of G.contacts.items.values()) {
      const e = c.fresh && G.enemies.find(e => e.id === c.id), a = X(c.p.x), b = Z(c.p.z), other = Math.abs(c.p.y - fl) > 2.2 && c.type !== 'drone', r = near ? 12 : 8; if (a < L0 - 20 || a > w + 20 || b < -20 || b > B0 + 20) continue;
      if (e?.s) { x.save(); x.translate(a, b); x.rotate(-e.s.aimYaw + Math.PI / 2); const R = Math.max(34, 8 * S), g = x.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, 'rgba(255,79,69,.55)'); g.addColorStop(1, 'rgba(255,79,69,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, -.42, .42); x.fill(); x.restore(); }
      x.save(); x.translate(a, b); x.globalAlpha = c.fresh ? 1 : .6 + .2 * Math.sin(T * 4);
      if (c.fresh) { x.fillStyle = 'rgba(30,4,3,.9)'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.strokeStyle = RED; x.lineWidth = 2; x.stroke(); x.globalAlpha = .7 * (1 - pulse); x.beginPath(); x.arc(0, 0, r + 14 * pulse, 0, 7); x.stroke(); x.globalAlpha = 1; } else { x.fillStyle = 'rgba(4,19,26,.75)'; x.strokeStyle = GOLD; x.lineWidth = 2; x.setLineDash([4, 3]); x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.stroke(); x.setLineDash([]); }
      x.fillStyle = x.strokeStyle = c.fresh ? RED : GOLD; glyph(x, c.type, r * .58); x.restore(); if (other) text(c.p.y > fl ? '▲ 樓上' : '▼ 樓下', a, b - 22, c.fresh ? RED : GOLD, 13, 'center');
      this.hits.push({ x: a, y: b, name: FOE[c.type] || '敵人', sub: c.fresh ? '看得到' : '最後看到的位置', p: c.p, col: c.fresh ? RED : GOLD });
    }
    if (G.scout.flying) pin(G.scout.pos, CY, 'drone', '我的無人機');
    x.save(); x.translate(...me); x.strokeStyle = CY; x.lineWidth = 1.5; x.globalAlpha = .75; x.beginPath(); x.arc(0, 0, 22, 0, 7); x.stroke(); x.globalAlpha = 1; x.rotate(Math.PI - G.player.yaw); x.fillStyle = CY; x.strokeStyle = '#04131a'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -17); x.lineTo(12, 12); x.lineTo(0, 6); x.lineTo(-12, 12); x.closePath(); x.fill(); x.stroke(); x.restore();
    // 地名最後放，跟路標或彼此疊到就不寫
    const seen = new Set((near && ops?.choices || []).map(c => CHOICE[c.id][1])), size = S > 5 ? 19 : 15;
    for (const [name, px, pz, y = 0] of this.places) {
      const a = X(px), b = Z(pz), L = name.length * size / 2, r = [a - L, b - size / 2, a + L, b + size / 2]; if (r[0] < L0 || Math.abs(y - fl) > 5 || seen.has(name) || taken.some(t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1])) continue; taken.push(r); text(name, a, b, 'rgba(214,240,246,.82)', size, 'center');
    }
    if (S > 1.8 && G.kitano) for (const l of G.kitano.landmarks) text(({ moegi: '萌黃館', kazamidori: '風見雞館', uroko: '魚鱗之家', tenman: '北野天滿神社' })[l.id] || '洋館', X(l.entrance[0]), Z(l.entrance[2]) - 14, SAND, 14, 'center');
    x.restore(); x.save(); x.scale(this.dpr, this.dpr);
    if (wave < 1) { x.strokeStyle = `rgba(127,243,255,${.9 * (1 - wave)})`; x.lineWidth = 3; x.beginPath(); x.arc(...me, reach * wave * wave, 0, 7); x.stroke(); }
    // 四角框、比例尺、樓層
    x.strokeStyle = 'rgba(127,243,255,.55)'; x.lineWidth = 2; const l = L0 + 14, tp = 14, rt = w - 14, bt = B0 - 78; x.beginPath(); for (const [a, b, i, j] of [[l, tp, 1, 1], [rt, tp, -1, 1], [rt, bt, -1, -1], [l, bt, 1, -1]]) { x.moveTo(a + 26 * i, b); x.lineTo(a, b); x.lineTo(a, b + 26 * j); } x.stroke();
    const unit = [5, 10, 20, 50, 100].find(m => m * S > 60) || 100; if (w > 760) { const a = L0 + 20, b = B0 - 30; x.strokeStyle = '#d6f0f6'; x.beginPath(); x.moveTo(a, b - 7); x.lineTo(a, b); x.lineTo(a + unit * S, b); x.lineTo(a + unit * S, b - 7); x.stroke(); text(`${unit} M`, a + unit * S + 10, b - 4, '#d6f0f6', 16, 'left', DISPLAY); }
    if (fl < -1.5 || fl > 2) text(fl < 0 ? '地下樓層' : `高處 +${fl.toFixed(0)} M`, l + 16, tp + 22, CY, 17);
    // 滑鼠移過去的說明卡
    const m = this.mouse, o = m && this.over(m); this.cv.style.cursor = o?.go ? 'pointer' : '';
    if (o?.name) { const sub = [o.sub, `${Math.round(Math.hypot(o.p.x - P.x, o.p.z - P.z))} m`].filter(Boolean).join('　'); x.font = `500 15px ${BODY}`; const W = Math.max(x.measureText(sub).width, o.name.length * 18) + 30, a = Math.min(w - W - 12, o.x + 26), b = Math.max(12, o.y - 66); x.fillStyle = 'rgba(4,19,26,.94)'; x.fillRect(a, b, W, 56); x.fillStyle = o.col || CY; x.fillRect(a, b, 4, 56); x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `700 17px ${BODY}`; x.fillText(o.name, a + 16, b + 19); x.font = `500 15px ${BODY}`; x.fillStyle = '#c5dce3'; x.fillText(sub, a + 16, b + 40); }
    x.restore();
  }
  line(x, pts, col, width, dash = [], off = 0) {
    if (pts.length < 2) return; x.lineCap = x.lineJoin = 'round'; if (dash[0] > 9) x.lineCap = 'butt';
    for (const [c, k] of [['rgba(3,11,15,.8)', width + 3.5], [col, width]]) { x.setLineDash(dash); x.lineDashOffset = off; x.strokeStyle = c; x.lineWidth = k; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); } x.setLineDash([]);
  }
}
