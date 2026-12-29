import { MONO, DISPLAY } from './typography.mjs';
import { buildCockpitShell } from './cockpit-shell.mjs?v=3';
import { AirframeScan, blackGlass, cabinMaterial, cockpitKit, cockpitLook, glassMaterial, GroundMap, pageMaterial, PART_KEYS, place } from './cockpit-model.mjs';
// 全景投影與實體艙共用儀表資料，握桿、手和扶手跟著機身彈簧晃動。實體零件的模型在 cockpit-model.mjs。
// 開機：面板從正前方往外一片片亮起來；中彈時有幾片面板閃雜訊；覺醒時接縫發紅光。
// 瞄準莢艙（TGP）：鎖定目標時，右邊的武裝頁換成彩色的目標特寫——鎖上瞬間推近、框從外面收進來咬住目標，
//   之後自動變焦跟著距離；看得到距離、接近率、種類、耐久、雷射測距；打中會閃白；擊毀時鏡頭停在爆炸上約一秒。
// 艙內光線＝螢幕映出的外面（天光＋太陽方向，看向亮處時艙內跟著亮）＋儀表背光（自動亮度）＋全像頁的青光＋警示燈＋開火閃光。
// 鏡頭：跟著胸口走；飛行員的頭坐在「彈簧」上——落腳、落地、中彈時頭晚一拍，整個艙在眼前晃。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = THREE.MathUtils.clamp;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const D = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Color();
const pad = (n, k = 3) => String(Math.max(0, Math.round(n))).padStart(k, '0');

// 本篇與兩個步兵篇章都會建立座艙，切換時共用同一個相機偏好。
let panoramic = true;
if (typeof document !== 'undefined') {
  try { panoramic = localStorage.getItem('mech.cockpit') !== 'frame'; } catch {}
  const options = document.querySelectorAll('[data-cockpit]');
  function indicate() {
    for (const button of options) {
      button.parentElement.style.display = 'flex';
      const active = (button.dataset.cockpit === 'open') === panoramic;
      button.setAttribute('aria-pressed',String(active));
      button.style.background = active ? 'rgba(127,243,255,0.25)' : '';
    }
  }
  for (const button of options) button.addEventListener('click', () => {
    panoramic = button.dataset.cockpit === 'open';
    try { localStorage.setItem('mech.cockpit',button.dataset.cockpit); } catch {}
    indicate();
  });
  indicate();
}

function monoFont(cb) {
  document.fonts.load('500 24px "Sortie Mono"').then(cb, () => {});
}

const rb = (w, h, d, r = 0.004) => new RoundedBoxGeometry(w, h, d, Math.max(w,h,d) < 0.05 ? 1 : 2, Math.max(1e-4, Math.min(r, w / 2, h / 2, d / 2) - 1e-4));
const cyl = (r, h, n = 14) => new THREE.CylinderGeometry(r, r, h, n);

// 零件收集：同材質合併成一個網格（少 draw call）
// 每個頂點多帶一個 edge 值（圓角盒的倒角處＝1、平面＝0），烤漆材質用它畫邊緣掉漆
class Parts {
  constructor() { this.by = new Map(); this.base = null; }
  addM(mat, g, m) {
    const box = g instanceof RoundedBoxGeometry;
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, ed = new Float32Array(n);
    if (box) { const nm = g.attributes.normal; for (let i = 0; i < n; i++) ed[i] = Math.min(1, (1 - Math.max(Math.abs(nm.getX(i)), Math.abs(nm.getY(i)), Math.abs(nm.getZ(i)))) * 3.4); }
    g.setAttribute('edge', new THREE.BufferAttribute(ed, 1));
    if (m) g.applyMatrix4(m);
    if (this.base) g.applyMatrix4(this.base);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (!this.by.has(mat)) this.by.set(mat, []);
    this.by.get(mat).push(g);
    return g;
  }
  add(mat, g, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
    _m.compose(_p.set(pos[0], pos[1], pos[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2], 'YXZ')), _s.set(scl[0], scl[1], scl[2]));
    return this.addM(mat, g, _m);
  }
  // 兩點之間的膠囊／錐管（手指、手腕、袖子）
  seg(mat, a, b, r, r2 = null) {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length();
    const g = r2 === null ? new THREE.CapsuleGeometry(r, Math.max(1e-3, L), 4, 12) : new THREE.CylinderGeometry(r2, r, L, 14);
    _m.compose(_p.addVectors(a, b).multiplyScalar(0.5), _q.setFromUnitVectors(UP, d.divideScalar(L)), _s.set(1, 1, 1));
    return this.addM(mat, g, _m);
  }
  build(parent) {
    for (const [mat, list] of this.by) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = mesh.receiveShadow = !!mat.isMeshStandardMaterial && !mat.transparent;
      parent.add(mesh);
    }
    this.by.clear();
    return parent;
  }
}

// 烤漆邊緣掉漆：倒角處（edge）加上雜訊 → 露出底下的金屬（亮、金屬感），掉漆邊緣一圈暗色底漆
const WEAR_FN = `
  float wH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float wN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(wH(i), wH(i + vec3(1, 0, 0)), f.x), mix(wH(i + vec3(0, 1, 0)), wH(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(wH(i + vec3(0, 0, 1)), wH(i + vec3(1, 0, 1)), f.x), mix(wH(i + vec3(0, 1, 1)), wH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
function wear(mat, k, bare) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.wearK = { value: k }; sh.uniforms.bareC = { value: new THREE.Color(bare) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float edge; varying float vEdge; varying vec3 vOP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge; vOP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float wearK; uniform vec3 bareC; varying float vEdge; varying vec3 vOP;' + WEAR_FN)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float wv = vEdge * wearK - (wN(vOP * 330.0) * 0.55 + wN(vOP * 70.0) * 0.45) * 0.95 + 0.1;
        float wr = smoothstep(0.34, 0.4, wv), wd = smoothstep(0.2, 0.34, wv) - wr;
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - wd * 0.45), bareC, wr);
        roughnessFactor = mix(roughnessFactor, 0.3, wr);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.92, wr);');
  };
  return mat;
}

// ---------------------------------------------------------------- 程序貼圖
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function ctex(c, rep = null, srgb = false) {
  const t = new THREE.CanvasTexture(c);
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 金屬／塗裝表面的細刮痕與髒污（粗糙度＋凹凸）
function grungeTex() {
  const S = 256, [c, x] = canvas(S, S), r = rng(11);
  const img = x.createImageData(S, S), d = img.data;
  for (let i = 0; i < S * S; i++) { const v = 150 + (r() - 0.5) * 34; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  for (let k = 0; k < 90; k++) {
    x.strokeStyle = `rgba(${r() < 0.5 ? 210 : 90},${r() < 0.5 ? 210 : 90},${r() < 0.5 ? 210 : 90},${0.15 + r() * 0.3})`;
    x.lineWidth = 0.5 + r();
    const x0 = r() * S, y0 = r() * S, a = r() * Math.PI, l = 8 + r() * 50;
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); x.stroke();
  }
  for (let k = 0; k < 25; k++) {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(60,60,60,0.35)'); g.addColorStop(1, 'rgba(60,60,60,0)');
    x.save(); x.translate(r() * S, r() * S); x.scale(10 + r() * 30, 10 + r() * 30); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
  }
  return ctex(c, [1, 1]);
}
// 彈射拉環的黃黑斜紋
function stripeTex() {
  const [c, x] = canvas(64, 64);
  x.fillStyle = '#e3ad17'; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#151515';
  for (let i = -64; i < 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 80, 64); x.lineTo(i + 64, 64); x.closePath(); x.fill(); }
  return ctex(c, [5, 1], true);
}
// 噴漆標示字（印在面板上；原創字樣，帶一點噴漆顆粒）
const LABELS = ['RADAR', 'RNG 600', 'STATUS', 'ARMS', 'FCS', 'SPD', 'ALT', 'EN CELL', 'BALANCER', 'CAUTION', 'M-07', 'MSL ARM', 'SYS 1', 'SYS 2', 'IFF', 'COMM', 'HOT', 'VENT', 'GEN', 'LINK',
  'EJECT', 'PULL', 'MASTER ARM', 'OVRD', 'BRT', 'NO STEP', 'SAFE', 'ARM', 'HYD', 'ELEC', 'DANGER'];
function labelTex(unitName) {
  const W = 1024, H = 512, [c, x] = canvas(W, H), r = rng(3);
  const rect = {};
  x.font = '700 32px ' + DISPLAY;
  x.textBaseline = 'middle';
  let px = 6, py = 4;
  for (const s of LABELS) {
    const w = Math.ceil(x.measureText(s).width) + 14;
    if (px + w > W) { px = 6; py += 42; }
    const warn = s === 'CAUTION' || s === 'HOT' || s === 'DANGER';
    if (warn) { x.fillStyle = '#d9a21a'; x.fillRect(px, py, w, 36); x.fillStyle = '#111'; }
    else x.fillStyle = s === 'M-07' || s === 'EJECT' ? '#e8ecef' : '#b9c3c8';
    x.fillText(s === 'M-07' ? unitName : s, px + 7, py + 19);
    rect[s] = [px, py, w, 36];
    px += w + 8;
  }
  // 噴漆顆粒：字的透明度隨機少一點
  const img = x.getImageData(0, 0, W, H), d = img.data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) d[i] *= 0.72 + r() * 0.28;
  x.putImageData(img, 0, 0);
  return { tex: ctex(c, null, true), rect, W, H };
}
// 背光按鍵的字樣（白字黑底；當顏色貼圖＝沒亮時的灰字，當自發光貼圖＝背光）＋主注意／主警告燈罩
const KEYS = ['RDR', 'NAV', 'HSI', 'FCS', 'IFF', 'COM', 'SMS', 'TGT', 'HUD', 'MAP', 'SYS', 'ENG', 'ELEC', 'HYD', 'DATA', 'LINK', 'CAM', 'VENT', 'BAL', 'AUX', 'MRK', 'RST', 'ECM', 'NVG'];
function legendTex() {
  const [c, x] = canvas(1024, 512), rect = {};
  const draw = () => {
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    KEYS.forEach((s, i) => {
      const X = (i % 8) * 128, Y = Math.floor(i / 8) * 96;
      x.font = `700 ${s.length > 3 ? 34 : 42}px ${MONO}`; x.fillText(s, X + 64, Y + 50);
      rect[s] = [X + 6, Y + 6, 116, 84];
    });
    [['MASTER', 'CAUTION', 'mc'], ['WARNING', '', 'wn']].forEach(([a, b, k], i) => {
      const X = i * 256, Y = 300;
      x.fillStyle = '#4a4a4a'; x.fillRect(X + 4, Y, 248, 124);
      x.fillStyle = '#fff'; x.font = `700 ${b ? 40 : 46}px ${MONO}`;
      if (b) { x.fillText(a, X + 128, Y + 40); x.fillText(b, X + 128, Y + 86); } else x.fillText(a, X + 128, Y + 64);
      rect[k] = [X + 4, Y, 248, 124];
    });
  };
  draw();
  return { tex: ctex(c, null, true), rect, draw };
}
function atlasPlane(w, h, r, W, H) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    uv.setXY(i, (r[0] + u * r[2]) / W, 1 - (r[1] + (1 - v) * r[3]) / H);
  }
  return g;
}

// 螢幕圖集（1024×1024）上的區域
const SCR = {
  radar: [0, 0, 512, 512], status: [512, 0, 512, 384], arms: [512, 384, 512, 384], spd: [0, 512, 256, 256], alt: [256, 512, 256, 256],
  sys: [0, 768, 512, 116], gauge: [0, 896, 512, 116], bars: [512, 768, 512, 128], wave: [512, 896, 512, 128],
};
const SOLID = new Set(['wave', 'bars']);
// 左右螢幕開機順序，幾何尺寸由駕駛艙外框決定
const HOLO = [
  { k: 'sys', at: 0.14 }, { k: 'gauge', at: 0.17 }, { k: 'status', at: 0.2 }, { k: 'arms', at: 0.23 },
  { k: 'radar', at: 0.26 }, { k: 'spd', at: 0.29 }, { k: 'alt', at: 0.31 },
];
// 儀表頁名同時用於開機檢測與螢幕標題
const PAGE = {
  radar: 'RDR', status: 'SYS', arms: 'SMS', sys: 'SYS', gauge: 'ENG',
  spd: 'SPD', alt: 'ALT', wave: 'RCTR', bars: 'THR', tgp: 'TGP',
};
const COL = { bg: '#02070a', grid: 'rgba(111,240,255,0.13)', line: 'rgba(111,240,255,0.06)', line2: 'rgba(111,240,255,0.11)', dim: '#4fb0bd', cy: '#6ff0ff', wh: '#e6f6f8', am: '#ffb347', rd: '#ff4a3a', pk: '#ff6fd0', gr: '#6dff9a' };

// 瞄準莢艙（TGP）：鎖定目標時，右邊的武裝頁換成目標特寫——窄視角彩色攝影機追著目標，
// 畫進 320×240 小畫面（每秒 20 張、只在有目標時畫、不做後製、沿用主畫面的影子）
const TGP = { w: 320, h: 240, hz: 20 };
const TAN35 = Math.tan(35 * D);
const tgFov = (z) => 2 * Math.atan(TAN35 / z) / D;   // 放大 z 倍（相對主視角 70°）的垂直視角
const _tr = new THREE.Vector3(), _tu = new THREE.Vector3();
const TG_FRAG = `
  uniform sampler2D vid, ovl; uniform float op, br, live, hurt, time, mono, fl;
  varying vec2 vUv;
  float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    // 外形：左上、右下切角（跟其他全像頁同一個外形）
    vec2 p = vec2(vUv.x * 512.0, (1.0 - vUv.y) * 384.0);
    float s = p.x + p.y;
    if (p.x < 3.0 || p.x > 509.0 || p.y < 3.0 || p.y > 381.0 || s < 44.4 || s > 851.6) discard;
    // 中彈：幾條橫帶左右撕開
    float fr = floor(time * 24.0), bd = floor(vUv.y * 30.0);
    vec2 uv = vUv;
    uv.x += hurt * step(0.75, h1(vec2(bd, fr))) * (h1(vec2(fr, bd + 7.0)) - 0.5) * 0.16;
    // 彩色畫面：自動曝光（中央加權測光，用 mip 取平均；只追一半，保留明暗感）→ 銳化（減掉周圍平均）→ 飽和度微調 → 亮部柔和壓縮（不被 Bloom 暈開）
    const vec3 LW = vec3(0.2126, 0.7152, 0.0722);
    float avg = mix(dot(textureLod(vid, vec2(0.5), 12.0).rgb, LW), dot(textureLod(vid, vec2(0.5), 5.0).rgb, LW), 0.6);
    float gn = clamp(pow(0.2 / max(avg, 1e-4), 0.6), 0.6, 3.0);
    vec3 c0 = texture2D(vid, uv).rgb, cb = textureLod(vid, uv, 1.5).rgb;
    vec3 v = max(c0 + (c0 - cb) * 0.8, 0.0) * gn, mc = textureLod(vid, vec2(0.5), 12.0).rgb * gn;
    v = max(mc + (v - mc) * 1.35, 0.0);   // 去霧：以整張的平均色為中心拉開對比，遠處不會灰濛濛
    float l = dot(v, LW);
    v = max(mix(vec3(l), v, 1.3), 0.0);
    v = mix(v, 0.6 + 0.3 * (1.0 - exp((0.6 - v) / 0.3)), step(0.6, v));
    // 開機、換目標：先閃一下黑白熱像，再轉成彩色
    v = mix(v, vec3(pow(clamp(l * 1.6, 0.0, 1.0), 0.8)) * vec3(0.72, 0.86, 0.88), mono);
    v *= 1.0 + (h1(floor(uv * vec2(320.0, 240.0)) + fract(time * 7.13)) - 0.5) * (0.04 + 0.2 * mono);
    v *= 1.0 - 0.45 * dot(vUv - 0.5, vUv - 0.5);
    v += fl * vec3(0.5, 0.48, 0.42);   // 命中閃光
    // 沒目標：暗底＋淡淡的雜訊
    vec3 bg = vec3(0.012, 0.075, 0.1) * (0.8 + 0.4 * h1(floor(p / 3.0) + fract(time * 3.1)));
    vec3 c = mix(bg, v, live);
    vec4 o = texture2D(ovl, vUv);
    c = mix(c, o.rgb * br, o.a);
    gl_FragColor = vec4(c, op * max(mix(0.6, 0.97, live), o.a));
  }`;

// 全景螢幕的球面：只負責「面板接縫與窄邊框、邊緣暗角、開機、中彈雜訊、覺醒紅光」——外面的景色是城市那一層早就畫好的，這裡不必再畫一次。
// 輸出＝預先乘好透明度的顏色：alpha＝把外面蓋暗多少，rgb＝額外加上去的光。
const DOME_FRAG = `
  uniform float boot, time, hurt, od, alert; varying vec3 vP;
  uniform vec3 sunDir, trimLight; uniform float pane;
  float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vP);
    float lat = degrees(asin(clamp(d.y, -1.0, 1.0)));
    float lon = degrees(atan(d.x, -d.z));
    // 面板：每排高 12°，每排片數依緯度調整（每片差不多大），上下排錯開半片；
    // 正前方剛好是一片面板的正中央——準心附近不會有接縫
    float rv = (lat + 6.0) / 12.0 + 8.0, row = floor(rv);
    float n = max(6.0, floor(30.0 * cos(radians(row * 12.0 - 96.0)) + 0.5));
    float cu = lon / 360.0 * n + 0.5 + 0.5 * mod(row, 2.0);
    vec2 id = vec2(row, mod(floor(cu), n));
    float hv = h1(id);
    // 離最近的接縫幾個像素（線條永遠約 1 像素寬，不會鋸齒）
    float fr = fwidth(rv), fu = min(fwidth(lon) / 360.0 * n, 0.25);
    float px = min(min(fract(rv), 1.0 - fract(rv)) / max(fr, 1e-5), min(fract(cu), 1.0 - fract(cu)) / max(fu, 1e-5));
    float seam = 1.0 - smoothstep(0.3, 1.2, px);
    float edge = 1.0 - smoothstep(0.0, 6.0, px);
    // 開機：從正前方往外，一片一片亮起來（亮起前邊緣會先閃）
    float ang = degrees(acos(clamp(-d.z, -1.0, 1.0)));
    float th = 0.5 + 0.24 * ang / 180.0 + 0.1 * hv;
    float on = clamp((boot - th) / 0.025, 0.0, 1.0);
    float pre = smoothstep(th - 0.12, th, boot) * (1.0 - on) * step(0.45, fract(time * 7.0 + hv * 5.0));
    float post = on * exp(-max(boot - th, 0.0) * 40.0);
    vec3 cy = vec3(0.3, 1.4, 2.0);
    // 完成開機後玻璃中央保持通透，只有斜視邊緣留下淡色反光
    float rim = smoothstep(23.0, 52.0, ang);
    float occ = 1.0 - on + on * rim * 0.11;
    vec3 emit = cy * (edge * (pre * 0.3 + post * 1.4) + post * 0.1 + on * rim * rim * 0.009);
    // 側窗在斜角才吃到上方天光，弧邊映出儀表光。前向視線不覆蓋反光。
    float bevel = smoothstep(.45,.78,abs(d.x));
    float sky = smoothstep(-.1,.55,d.y);
    float glint = max(0.0, dot(d, sunDir));
    glint *= glint; glint *= glint;
    vec2 r = vec2(abs(d.x),d.y);
    float gl = smoothstep(.5,.68, r.x + .15*r.y) * (1.0-smoothstep(.66,.72, r.x+.15*r.y));
    emit += on * pane * bevel * (vec3(.74,.88,1.0)*sky*(.034+.12*glint)
      + trimLight*gl*.026*(1.0-smoothstep(.04,.38,abs(r.y-.06))));
    // 中彈：幾片面板閃雜訊
    float g = hurt > 0.001 ? step(h1(id + mod(floor(time * 20.0), 61.0) * 1.37), hurt * 0.55) : 0.0;
    float ln = step(0.5, fract(gl_FragCoord.y * 0.2 + time * 37.0));
    occ = max(occ, g * (0.4 + 0.35 * ln));
    emit += g * ln * vec3(0.2, 0.45, 0.6) * 0.3;
    // 覺醒：接縫發紅光；耐久低：接縫紅色脈動
    emit += vec3(2.2, 0.16, 0.1) * (seam + edge * 0.1) * (od * 0.6 * smoothstep(34.0, 62.0, ang) + alert);
    gl_FragColor = vec4(emit, occ);
  }`;

// ---------------------------------------------------------------- 駕駛艙
export class Cockpit {
  constructor(world, camera, scene, cam, falcon = false, ikaruga = false) {
    this.falcon = falcon;
    this.ikaruga = ikaruga;
    this.look = cockpitLook({ falcon, ikaruga }); this.unitName = this.look.name;
    this.world = world; this.camera = camera; this.scene = scene; this.cam = cam;
    this.root = new THREE.Group();
    this.panorama = panoramic;
    this.root.userData.cockpitFrame = true; // 兩種投影都保持儀表清晰，衝刺模糊只作用在前窗
    scene.add(this.root);
    // 儀表架和艙框共用底座，和艙體一起顯示或隱藏
    this.holoRoot = new THREE.Group();
    this.holoRoot.matrixAutoUpdate = false;
    this.root.add(this.holoRoot);
    this.hLag = new THREE.Vector3();
    this.mass = { p: 0, pv: 0, r: 0, rv: 0, y: 0, yv: 0, vx: 0, vz: 0, after: 0, afterS: 0, afterD: 0 };   // 機體的餘勢（慢擺）
    this.shellScale = new THREE.Vector3(1, 1, 1);
    scene.environment = world.envMap;
    scene.environmentIntensity = 0.15;
    this.t = 0;
    this.baseFov = camera.fov;
    this.eyeLocal = new THREE.Vector3(0, falcon ? 3.45 : 2.75, falcon ? 1.55 : 1.25);   // 胸口（軀幹骨頭座標）
    this.off = new THREE.Vector3(); this.offV = new THREE.Vector3();
    this.prevEye = new THREE.Vector3(); this.prevVel = new THREE.Vector3(); this.acc = new THREE.Vector3();
    this.inited = false;
    this.sp = { p: 0, pv: 0, r: 0, rv: 0, y: 0, yv: 0 };   // 旋轉晃動彈簧
    this.vib = 0; this.fovKick = 0; this.boostFov = 0;
    this.flash = { c: new THREE.Color(), i: 0 };
    this.hurtT = 0;
    this.screenT = 0;
    this.win = 1;      // 全景螢幕亮了多少（開機時 0→1）
    this.domeB = 1;    // 球幕映進艙內的亮度（看向太陽那邊比較亮）
    this.bl = 1;       // 儀表背光（自動亮度）
    this.odV = 0;

    this.makeMaterials();
    this.build();
    this.makeLights();
    this.buildLayers();
    monoFont(() => { this.legend.draw(); this.legend.tex.needsUpdate = true; this.buildLayers(); });
  }

  makeMaterials() {
    const grunge = grungeTex();
    const std = (c, m, r, o = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, side: THREE.DoubleSide, ...o });
    this.M = {
      frame: wear(std(0x3b4247, 0.8, 0.42, { roughnessMap: grunge, bumpMap: grunge, bumpScale: 0.0018 }), 0.8, 0xa9aeb2),
      matte: std(0x0f1113, 0.1, 0.82),
      chrome: std(0xa0a6ac, 1.0, 0.22),
      anod: std(0x1b1f24, 0.85, 0.36, { roughnessMap: grunge }),              // 黑色陽極處理（旋鈕、握把頭、按鍵框）
      guard: wear(std(0xb3261a, 0.25, 0.42, { roughnessMap: grunge }), 1.3, 0xd2d2d2),   // 紅色護蓋
      stripe: std(0xffffff, 0.1, 0.55, { map: stripeTex() }),                 // 黃黑條紋
      glow: new THREE.MeshBasicMaterial({ color: 0x000000 }),   // 扶手燈條（顏色每幀依狀態變）
    };
    const L = labelTex(this.falcon || this.ikaruga ? this.unitName : '蒼焰');
    this.labels = L;
    this.M.label = new THREE.MeshStandardMaterial({ map: L.tex, emissiveMap: L.tex, emissive: 0x707476, transparent: true, alphaTest: 0.2, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
    // 背光按鍵：沒亮＝灰字；背光＝字發淡青白光（亮度每幀依儀表電源與外面亮度調）
    this.legend = legendTex();
    this.M.key = new THREE.MeshStandardMaterial({ color: 0x3c4146, map: this.legend.tex, emissive: 0xc8f2ff, emissiveMap: this.legend.tex, emissiveIntensity: 0, roughness: 0.45, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 });
    // 儀表畫面共用圖集，每秒更新 15 次
    const [sc, sx] = canvas(1024, 1024);
    this.sc = sc; this.sx = sx;
    this.screenTex = new THREE.CanvasTexture(sc);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.screenTex.anisotropy = 8;
    this.M.screen = new THREE.MeshBasicMaterial({ map: this.screenTex, color: new THREE.Color(1.45, 1.45, 1.45) });
  }

  build() {
    const M = this.M, P = new Parts(), S = new Parts(), GL = new Parts(), Lb = new Parts(), KY = new Parts();
    this.lampDefs = [];
    this.maskBoxes = [];
    this.ann = [];
    const lamp = (base, pos, kind, rot = null) => {
      const m = new THREE.Matrix4().compose(_p.set(...pos), rot ? _q.setFromEuler(_e.set(rot[0], rot[1], rot[2], 'YXZ')) : _q.identity(), _s.set(1, 1, 1));
      if (base) m.premultiply(base);
      this.lampDefs.push({ m, kind, ph: Math.random() * 10 });
    };
    const label = (base, name, pos, h = 0.011, rot = [-Math.PI / 2, 0, 0]) => {
      const rc = this.labels.rect[name];
      const g = atlasPlane(h * rc[2] / rc[3], h, rc, this.labels.W, this.labels.H);
      Lb.base = base; Lb.add(M.label, g, pos, rot); Lb.base = null;
    };
    // 背光按鍵字樣（貼在鍵帽頂面）
    const key = (base, name, pos) => { KY.base = base; KY.add(M.key, atlasPlane(0.0155, 0.0112, this.legend.rect[name], 1024, 512), pos, [-Math.PI / 2, 0, 0]); KY.base = null; };
    // 深度遮罩用的盒子（比實體小一圈，保證藏在實體裡面）
    const mask = (base, w, h, d, pos) => {
      const g = new THREE.BoxGeometry(w, h, d).translate(...pos);
      if (base) g.applyMatrix4(base);
      this.maskBoxes.push(g);
    };

    // ---- 全景螢幕：包住飛行員的一顆球
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.6, 96, 48), new THREE.ShaderMaterial({
      uniforms: { boot: { value: 1 }, time: { value: 0 }, hurt: { value: 0 }, od: { value: 0 }, alert: { value: 0 },
        sunDir: { value:new THREE.Vector3() }, trimLight: { value:new THREE.Color() }, pane: { value:0 } },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: DOME_FRAG,
      transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.BackSide,
    }));
    dome.renderOrder = -1;
    dome.frustumCulled = false;
    this.dome = dome;
    this.root.add(dome);

    // ---- 扶手台：後段讓手臂靠（白色外殼、深色底座、內緣藍色燈條），中間是操縱桿座，
    //      前段往外斜、朝向飛行員的小控制台（小螢幕、背光按鍵、指示燈、旋鈕、護蓋開關、彈射拉環／警示燈、全像投影鏡頭）
    for (const sx of [-1, 1]) {
      const X = sx * 0.3;
      mask(null, 0.11, 0.05, 0.44, [X, -0.52, -0.36]);
      // 前段小控制台（自己的座標：頂面＝+Y、前方＝−Z、+Z＝靠飛行員）；稍微抬高、往外、朝飛行員傾斜，才不會躲在手後面
      const base = new THREE.Matrix4().compose(new THREE.Vector3(sx * 0.4, -0.49, -0.74), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, -sx * 0.45, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
      P.base = S.base = GL.base = base;
      mask(base, 0.13, 0.03, 0.21, [0, -0.026, 0]);
      S.add(M.screen, atlasPlane(0.12, 0.03, SCR[sx < 0 ? 'wave' : 'bars'], 1024, 1024), [0, 0.0062, -0.06], [-Math.PI / 2, 0, 0]);
      // 背光按鍵 6×2 的字樣（鍵帽在模型裡）
      const names = sx < 0 ? KEYS.slice(0, 12) : KEYS.slice(12);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
        const kx = -0.056 + i * 0.0224, kz = -0.008 + j * 0.022;
        key(base, names[i + j * 6], [kx, 0.01315, kz]);
      }
      // 指示燈一排
      for (let i = 0; i < 5; i++) lamp(base, [-0.032 + i * 0.016, 0.0078, 0.036], ['ok', 'sys', 'idle', 'ok', 'warn'][(i + (sx > 0 ? 2 : 0)) % 5], [-Math.PI / 2, 0, 0]);
      label(base, sx < 0 ? 'SYS 1' : 'FCS', [sx * 0.022, 0.0068, -0.1], 0.0105);
      // 靠飛行員那一段：左＝主武裝保險（掀蓋開關，已掀開）＋彈射拉環；右＝主注意／主警告燈＋覺醒保險（覺醒時自己掀開）
      const ix = -sx * 0.034, ox = sx * 0.036;
      if (sx < 0) {
        P.add(M.matte, rb(0.034, 0.004, 0.026, 0.002), [ix, 0.0065, 0.078]);
        P.add(M.stripe, new THREE.TorusGeometry(0.012, 0.0032, 8, 20, Math.PI), [ix, 0.0085, 0.08], [-1.0, 0, 0]);
        label(base, 'EJECT', [ix, 0.0068, 0.1], 0.0075);
        this.toggle(base, [ox, 0.006, 0.076], true);
        label(base, 'MASTER ARM', [ox, 0.0068, 0.102], 0.0055);
      } else {
        P.add(M.anod, rb(0.036, 0.004, 0.042, 0.0015), [ix, 0.0075, 0.08]);
        for (const [k, z] of [['mc', 0.07], ['wn', 0.09]]) {
          P.add(M.matte, rb(0.032, 0.004, 0.016, 0.0015), [ix, 0.0095, z]);
          const mat = new THREE.MeshBasicMaterial({ map: this.legend.tex, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2 });
          const m = new THREE.Mesh(atlasPlane(0.03, 0.0145, this.legend.rect[k], 1024, 512), mat);
          m.matrixAutoUpdate = false;
          m.matrix.compose(_p.set(ix, 0.01155, z), _q.setFromEuler(_e.set(-Math.PI / 2, 0, 0)), _s.set(1, 1, 1)).premultiply(base);
          this.root.add(m);
          this.ann.push({ k, mat });
        }
        this.ovrd = this.toggle(base, [ox, 0.006, 0.076], false);
        label(base, 'OVRD', [ox, 0.0068, 0.102], 0.0065);
      }
      P.base = S.base = GL.base = null;
    }

    P.build(this.root); S.build(this.root); GL.build(this.root); Lb.build(this.root); KY.build(this.root);
    // ---- 艙體模型：扶手台、斜控制台跟著機身晃；儀表台與玻璃支架跟投影同一個座架
    const K = this.kit = cockpitKit();
    if (K) {
      const finish = this.look.paint;
      const dark = blackGlass();
      const mark = new THREE.MeshStandardMaterial({ color: 0x9a9d98, roughness: 0.7, metalness: 0 });
      this.cabinMats = { baked: cabinMaterial(K.dash.baked.material, finish), glow: M.glow, mark, glass: dark };
      this.handMats = { baked: cabinMaterial(K.hand.baked.material, finish), glow: M.glow, mark, glass: dark };
      for (const sx of [-1, 1]) {
        place(K.arm, this.cabinMats, this.root, null, sx < 0);
        place(K.console, this.cabinMats, this.root, new THREE.Matrix4().compose(new THREE.Vector3(sx * 0.4, -0.49, -0.74), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, -sx * 0.45, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)), sx < 0);
      }
      this.dash = place(K.dash, this.cabinMats, this.holoRoot);
      this.pane = [-1, 1].map((sx) => place(K.pane, this.cabinMats, this.holoRoot, null, sx < 0));
      const bowMats = { ...this.cabinMats, baked: cabinMaterial(K.bow.baked.material, finish) };
      this.frame = [place(K.over, bowMats, this.holoRoot), ...[-1, 1].flatMap((sx) => [K.bow, K.mfd].map((k) => place(k, bowMats, this.holoRoot, null, sx < 0)))];
    }

    // ---- 指示燈（同一個 InstancedMesh，每盞顏色各自變）
    const lg = rb(0.011, 0.0065, 0.004, 0.0015);
    this.lamps = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ color: 0xffffff }), this.lampDefs.length);
    this.lampDefs.forEach((d, i) => { this.lamps.setMatrixAt(i, d.m); this.lamps.setColorAt(i, _c.setRGB(0, 0, 0)); });
    this.root.add(this.lamps);

    // 獨立材質讓開機與受損效果可以逐頁呈現
    this.holos = HOLO.map((o) => {
      const mat = pageMaterial(this.screenTex);
      const mesh = new THREE.Mesh(atlasPlane(1, 1, SCR[o.k], 1024, 1024), mat);
      const g = new THREE.Group();
      g.add(mesh);
      mesh.renderOrder = 1;
      this.holoRoot.add(g);
      return { ...o, mesh, gl: 0 };
    });
    if (!this.ikaruga) this.buildTgp();
    this.paneGlass = glassMaterial(0xffffff);
    this.ground = new GroundMap();
    this.shell = buildCockpitShell(this);
    dome.material.uniforms.trimLight.value.setHex(this.shell.light);
    this.paneGlass.userData.glow.value.setHex(this.shell.light);
    this.touch = globalThis.matchMedia?.('(pointer: coarse)')?.matches;
    this.shell.fit(this.cam.aspect, innerHeight, this.touch);

    // ---- 兩支操縱桿＋手
    this.sticks = [this.buildStick(1), this.buildStick(-1)];
  }

  // 掀蓋開關：底板＋六角螺帽＋撥桿＋紅色護蓋（open＝掀開、撥桿推上＝ARM）；回傳可動的護蓋與撥桿
  toggle(base, pos, open) {
    const M = this.M, G = new THREE.Group(), T = new THREE.Group();
    base.decompose(G.position, G.quaternion, G.scale);
    T.position.set(...pos); G.add(T);
    const fx = new Parts(), lv = new Parts(), gd = new Parts();
    fx.add(M.anod, rb(0.024, 0.003, 0.032, 0.0012), [0, 0.0015, 0]);
    fx.add(M.chrome, cyl(0.0042, 0.003, 6), [0, 0.0045, 0]);
    fx.build(T);
    const lever = new THREE.Group(); lever.position.y = 0.005; T.add(lever);
    lv.add(M.chrome, new THREE.CylinderGeometry(0.001, 0.0016, 0.012, 10), [0, 0.006, 0]);
    lv.add(M.chrome, new THREE.SphereGeometry(0.002, 10, 8), [0, 0.0125, 0]);
    lv.build(lever);
    const hinge = new THREE.Group(); hinge.position.set(0, 0.003, -0.014); T.add(hinge);
    gd.add(M.guard, rb(0.019, 0.0016, 0.026, 0.0007), [0, 0.0172, 0.013]);
    for (const k of [-1, 1]) gd.add(M.guard, rb(0.0016, 0.017, 0.026, 0.0007), [k * 0.0087, 0.0088, 0.013]);
    gd.add(M.guard, rb(0.019, 0.017, 0.0016, 0.0007), [0, 0.0088, 0.0254]);
    gd.build(hinge);
    this.root.add(G);
    const o = { hinge, lever, k: open ? 1 : 0 };
    this.setToggle(o, o.k);
    return o;
  }
  setToggle(o, k) { o.hinge.rotation.x = -1.95 * k; o.lever.rotation.x = k > 0.7 ? -0.45 : 0.45; }

  // 操縱桿與戴手套的手（右手；左手鏡像）
  buildStick(side) {
    const base = new THREE.Group(), pivot = new THREE.Group(), grip = new THREE.Group(), K = this.kit;
    base.position.set(side * 0.3, -0.455, -0.51);
    base.scale.x = side;
    pivot.rotation.set(-0.22, 0, 0.24, 'YXZ');
    grip.position.y = 0.062;
    pivot.add(grip); base.add(pivot); this.root.add(base);
    if (K) { place(K.boot, this.handMats, pivot); place(K.grip, this.handMats, grip); place(K.hand, this.handMats, grip); }
    return { base, pivot, grip, side, tx: 0, tz: 0, rec: 0 };
  }

  makeLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x050608, 0.6);   // 螢幕映出的天光
    this.key = new THREE.DirectionalLight(0xffffff, 0);             // 艙內反射回來的補光（從背後打）
    this.key.position.set(0.2, 0.5, 1);
    this.sunL = new THREE.DirectionalLight(0xffc890, 0);            // 太陽（螢幕上的太陽照進艙內，有影子）
    this.sunL.castShadow = true;
    this.sunL.shadow.mapSize.set(1024, 1024);
    this.sunL.shadow.autoUpdate = false;                            // 每三格重畫一次（update 裡開關）
    const c = this.sunL.shadow.camera;
    c.left = -1.4; c.right = 1.4; c.top = 1.4; c.bottom = -1.4; c.near = 0.1; c.far = 8;
    this.sunL.shadow.bias = -0.0004; this.sunL.shadow.normalBias = 0.003;
    this.sunL.target.position.set(0, -0.1, -0.4);
    this.conL = new THREE.PointLight(this.shell.light, 0, 1.4, 2);          // 儀表光
    this.conL.position.set(0, -0.36, -0.7);
    this.holoL = [-1, 1].map((k) => {                                // 全像頁映在手和扶手上的青光
      const l = new THREE.PointLight(this.shell.light, 0, 1.3, 2);
      l.position.set(k * 0.5, -0.12, -0.72);
      return l;
    });
    this.warnL = new THREE.PointLight(0xff2412, 0, 2.5, 2);         // 警示紅燈
    this.warnL.position.set(0, 0.35, -0.2);
    this.flashL = new THREE.PointLight(0xffffff, 0, 3, 2);          // 開火／爆炸閃光
    this.flashL.position.set(0.3, 0.1, -1.2);
    s.add(this.hemi, this.key, this.key.target, this.sunL, this.sunL.target, this.conL, ...this.holoL, this.warnL, this.flashL);
  }

  // 撞擊晃動：kind＝step（落腳）／land（落地）／hit（中彈）／fire（開火）／qb（快速閃避）
  kick(kind, s = 1, dir = 0) {
    const sp = this.sp; this.feel?.kick(kind, s, dir);
    if (kind === 'step') { sp.pv -= 0.35 * s; sp.rv += dir * 0.16 * s; this.vib = Math.max(this.vib, 0.35 * s); }
    else if (kind === 'land') { sp.pv -= 1.1 * s; this.offV.y -= 1.2 * s; this.vib = Math.max(this.vib, 0.8 * s); }
    else if (kind === 'hit') {
      sp.pv += (Math.random() - 0.6) * 1.4 * s; sp.rv += (dir || (Math.random() - 0.5)) * 1.2 * s; sp.yv += (dir || (Math.random() - 0.5)) * 0.5 * s;
      this.offV.x += (Math.random() - 0.5) * 1.5 * s; this.vib = Math.max(this.vib, 1.2 * s); this.hurtT = 0.35 * s;
    } else if (kind === 'fire') { sp.pv += 0.25 * s; this.vib = Math.max(this.vib, 0.25 * s); this.sticks[0].rec = 1; }
    else if (kind === 'qb') { this.fovKick = Math.max(this.fovKick, 7 * s); this.vib = Math.max(this.vib, 0.7 * s); }
  }
  // 重量感衝量（參數由 main.js 的 WEIGHT 給；舊流程不呼叫）：drop 頭部下沉、pitch 前點、roll 左右傾（dir 帶正負）
  bump(s, { drop, pitch, roll, vib }, dir = 0) {
    const M = this.mass; M.afterS = s; M.afterD = dir; M.after = dir ? .12 : .2; M.yv -= (dir ? .10 : .85) * s;
    this.offV.y -= drop * s; this.sp.pv -= pitch * s; this.sp.rv += roll * dir * s; this.vib = Math.max(this.vib, vib * s);
  }
  // 幾十噸的餘勢：起步時人往後仰、煞車往前點、橫移往外倒，停下來後還會慢慢晃兩下（約一秒一個來回）；
  // 腳踩實之後裝甲與骨架再沉一次。只動鏡頭，準星照樣對著瞄準點。鏡頭晃動關掉時整組歸零
  sway(dt, ui) {
    const M = this.mass, v = ui.vel;
    if (!v || ui.calm || dt <= 0) { M.p = M.pv = M.r = M.rv = M.y = M.yv = M.after = 0; if (v) { M.vx = v.x; M.vz = v.z; } return; }
    let ax = (v.x - M.vx) / dt, az = (v.z - M.vz) / dt; M.vx = v.x; M.vz = v.z;
    const a = Math.hypot(ax, az), lim = a > 60 ? 60 / a : 1; ax *= lim; az *= lim;
    const sn = Math.sin(ui.yaw), cs = Math.cos(ui.yaw), tp = (ax * sn + az * cs) * .00055, tr = (ax * cs - az * sn) * .00045;
    if (M.after > 0 && (M.after -= dt) <= 0) {
      const s = M.afterS; this.offV.y -= .30 * s; this.sp.pv -= .16 * s; this.sp.rv -= .10 * M.afterD * s; this.vib = Math.max(this.vib, .22 * s);
    }
    const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n, w = 5.4, z = .27;
    for (let i = 0; i < n; i++) {
      M.pv += (w * w * (tp - M.p) - 2 * z * w * M.pv) * h; M.p += M.pv * h;
      M.rv += (w * w * (tr - M.r) - 2 * z * w * M.rv) * h; M.r += M.rv * h;
      M.yv += (-w * w * M.y - 2 * .42 * w * M.yv) * h; M.y += M.yv * h;
    }
    M.p = clamp(M.p, -.05, .05); M.r = clamp(M.r, -.045, .045); M.y = clamp(M.y, -.32, .2);
  }
  // 閃光（開火、爆炸）：c＝THREE.Color，i＝強度，pos＝方向（艙內座標，可省略）
  flashAt(c, i, x = 0.3, y = 0.1, z = -1.2) {
    if (i < this.flash.i) return;
    this.flash.c.copy(c); this.flash.i = i;
    this.flashL.position.set(x, y, z);
  }

  // 深度遮罩（放進城市那一層先畫）：扶手台擋住的畫面先填「最近」的深度，
  // 後面的城市、天空、煙在那些像素直接被顯卡跳過——看不到的地方就不算，畫面完全不變。
  // 形狀＝比扶手台實體小一圈的盒子（寧可少遮一點，也不能在邊緣露出一塊黑）。
  depthMask() {
    const g = mergeGeometries(this.maskBoxes.map((b) => b.index ? b.toNonIndexed() : b));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { pm: { value: this.cam.projectionMatrix }, mm: { value: this.root.matrixWorld } },
      // 用駕駛艙鏡頭投影＋艙體晃動，跟扶手台在畫面上的位置一模一樣；深度壓在最前面
      vertexShader: 'uniform mat4 pm, mm; void main() { vec4 p = pm * mm * vec4(position, 1.0); gl_Position = vec4(p.xy, -0.99999 * p.w, p.w); }',
      fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
      colorWrite: false, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth,
    }));
    m.frustumCulled = false;
    m.renderOrder = -1e6;
    m.userData.noAO = true;
    m.onBeforeRender = () => this.root.updateMatrixWorld();
    this.dmask = m;   // 瞄準莢艙畫面要暫時關掉（它是貼在主鏡頭上的）
    return m;
  }

  // 每幀：擺鏡頭、擺駕駛艙、更新燈光與儀表
  // ui：{ yaw, pitch（瞄準，機體朝向慣例）, boot, move:{x,y}, turn:{x,y}, boost, hover, speed, alt, vs, ap, apMax, en, parts, rifle, msl, shield, cannon, od, lockAlert, danger, radar, px, pz, route?, wp? }
  update(dt, mech, ui) {
    this.t += dt; this.mech = mech;
    const cam = this.camera, b = mech.bones;
    // ---- 眼睛位置＋頭部彈簧
    b.torso.updateWorldMatrix(true, false);
    const eye = _v.copy(this.eyeLocal).applyMatrix4(b.torso.matrixWorld);
    const idt = 1 / Math.max(dt, 1e-3);
    if (!this.inited || eye.distanceTo(this.prevEye) > 30) { this.prevEye.copy(eye); this.prevVel.set(0, 0, 0); this.inited = true; }
    const vel = _v2.subVectors(eye, this.prevEye).multiplyScalar(idt);
    this.acc.subVectors(vel, this.prevVel).multiplyScalar(idt).clampLength(0, 160);
    this.prevEye.copy(eye); this.prevVel.copy(vel);
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, W = 13, Z = 0.5;
    for (let i = 0; i < n; i++) {
      for (const k of ['x', 'y', 'z']) {
        const g = k === 'y' ? 0.5 : 0.22;
        this.offV[k] += (-W * W * this.off[k] - 2 * Z * W * this.offV[k] - this.acc[k] * g) * h;
        this.off[k] += this.offV[k] * h;
      }
      const sp = this.sp, w = 17, z = 0.42;
      sp.pv += (-w * w * sp.p - 2 * z * w * sp.pv) * h; sp.p += sp.pv * h;
      sp.rv += (-w * w * sp.r - 2 * z * w * sp.rv) * h; sp.r += sp.rv * h;
      sp.yv += (-w * w * sp.y - 2 * z * w * sp.yv) * h; sp.y += sp.yv * h;
    }
    this.sway(dt, ui);
    this.off.x = clamp(this.off.x, -0.12, 0.12); this.off.y = clamp(this.off.y, -0.2, 0.2); this.off.z = clamp(this.off.z, -0.12, 0.12);
    cam.position.copy(eye).add(this.off); cam.position.y += this.mass.y;

    // ---- 視線：瞄準方向＋一半的機身前傾／側傾＋晃動
    this.vib = Math.max(this.vib * Math.exp(-dt * 7), (ui.boost || 0) * 0.3 + (ui.hover || 0) * 0.15);
    const t = this.t, vb = this.vib;
    const jx = (Math.sin(t * 57) + Math.sin(t * 91) * 0.5) * 0.0035 * vb, jy = (Math.sin(t * 63) + Math.sin(t * 83) * 0.5) * 0.0025 * vb;
    const tX = b.torso.rotation.x + b.pelvis.rotation.x, tZ = b.torso.rotation.z + b.pelvis.rotation.z;
    const tY = mech.legYaw + b.pelvis.rotation.y + b.torso.rotation.y;
    const K = this.feel, kp = K ? K.p : 0, ky = K ? K.y : 0, kr = K ? K.r : 0;   // mech-feel.mjs：後座、噴射、中彈
    const vp = ui.pitch - 0.5 * tX + this.sp.p * 0.1 + this.mass.p + jx + kp;
    const vy = ui.yaw + Math.PI + this.sp.y * 0.08 + jy + ky;
    const vr = -0.5 * tZ + this.sp.r * 0.1 + this.mass.r + kr * .8;
    const scoped = ui.scopeZoom > 1;
    cam.quaternion.setFromEuler(scoped ? _e.set(ui.pitch + kp / ui.scopeZoom * 2, ui.yaw + Math.PI + ky / ui.scopeZoom, 0, 'YXZ') : _e.set(vp, vy, vr, 'YXZ'));
    this.fovKick = damp(this.fovKick, 0, 4, dt);
    this.boostFov = damp(this.boostFov, (ui.boost || 0) * 5 + (ui.rush || 0) * 9, 6, dt);   // 高速巡航時視野慢慢拉寬
    const fov = scoped ? 2 * Math.atan(Math.tan(this.baseFov * Math.PI / 360) / ui.scopeZoom) * 180 / Math.PI
      : this.baseFov + this.boostFov + this.fovKick + (K ? K.fov : 0);
    if (Math.abs(fov - cam.fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }

    if (scoped) return;  // 望遠鏡畫面只使用主鏡頭與 HUD，艙內儀表在離鏡後恢復更新。

    // ---- 駕駛艙相對視線：機身慢半拍（扭轉）、頭部彈簧位移、推進器高頻震
    const rY = clamp(wrap(tY - ui.yaw) * 0.5, -0.07, 0.07);
    const rP = clamp(-0.12 * ui.pitch - 0.5 * tX + .35 * this.mass.p, -0.12, 0.12) + jx * 1.5 + kp * .55;
    const rR = -0.5 * tZ + .35 * this.mass.r + jy;
    this.root.quaternion.setFromEuler(_e.set(rP, rY, rR, 'YXZ'));
    _q.copy(cam.quaternion).invert();
    this.root.position.copy(this.off).negate().applyQuaternion(_q);
    if (K) this.root.position.z += clamp(K.back * .022, -.03, .05);   // 後座把整個艙往人身上頂
    this.scene.environment = this.world.scene?.environment || this.world.envMap;
    this.scene.environmentRotation.set(0, (this.world.scene?.environmentRotation?.y || 0) - vy, 0);
    // 儀表架消除大部分晃動，保留輕微的視差與機體滾轉
    this.hLag.lerp(_v2.copy(this.offV).multiplyScalar(-0.004).clampLength(0, 0.004), 1 - Math.exp(-dt * 8));
    this.root.updateMatrix();
    if (this.panorama !== panoramic) {
      this.panorama = panoramic;
      this.buildLayers();
    }
    this.shell.fit(this.cam.aspect, innerHeight, this.touch);
    this.shellScale.x = this.cam.aspect / (16 / 9);
    const lag = _v2.copy(this.hLag).addScaledVector(this.root.position, .105).clampLength(0, .009);
    this.holoRoot.matrix.copy(this.root.matrix).invert().multiply(_m2.makeTranslation(lag.x, lag.y, lag.z))
      .multiply(_m2.makeRotationZ(clamp(rR * .1, -.011, .011))).scale(this.shellScale);
    this.holoRoot.matrixWorldNeedsUpdate = true;

    // 開機：全景螢幕從正前方往外一片片亮起來
    const bt = ui.boot ?? 1, du = this.dome.material.uniforms;
    this.win = clamp((bt - 0.5) / 0.36, 0, 1);
    this.odV = damp(this.odV, ui.od && ui.od.active ? 1 : 0, 4, dt);
    du.boot.value = bt; du.time.value = this.t; du.hurt.value = this.hurtT; du.od.value = this.odV;
    du.alert.value = ui.danger ? 0.15 + 0.15 * Math.sin(this.t * 7) : 0;
    this.updateLights(dt, ui, _q);
    this.updateHolos(dt, ui);
    this.updateSticks(dt, ui);
    this.updateLamps(dt, ui);
    this.screenT -= dt;
    if (this.screenT <= 0) { this.screenT = 1 / 15; this.drawScreens(ui); }
  }

  // 玻璃內的螢幕從橫線展開，僅中彈時閃爍
  updateHolos(dt, ui) {
    const bt = ui.boot ?? 1, t = this.t, br = 1.06 + 0.32 * this.domeB;
    let vis = 0;
    const g = this.tg;
    for (const h of this.holos) {
      let k = clamp((bt - h.at) / 0.05, 0, 1);
      if (g && h.k === 'arms') k = Math.min(k, clamp(1 - g.sw * 2, 0, 1));   // 換頁：武裝頁先收成一條線，瞄準莢艙頁再展開
      const u = k - 1;
      h.mesh.visible = h.mesh.parent.visible && k > 0;
      if (!h.mesh.visible) continue;
      vis += k / this.shell.active.size;
      h.mesh.scale.y = Math.max(0.03, 1 + u * u * u);
      if (Math.random() < dt * this.hurtT * 40) h.gl = 0.05 + Math.random() * 0.08;
      h.gl = Math.max(0, h.gl - dt);
      const U = h.mesh.material.uniforms;
      U.op.value = h.gl > 0 ? 0.3 + Math.random() * 0.35 : 1; U.br.value = br; U.projected.value = this.panorama ? 1 : 0; U.time.value = t;
      h.mesh.position.x = h.gl > 0 ? (Math.random() - 0.5) * 0.006 : 0;
    }
    for (const l of this.holoL) l.intensity = 0.07 * vis * (1 - this.hurtT);
    // 瞄準莢艙頁：有目標就換頁（0.32 秒），中彈時畫面撕裂
    if (!g) return;
    g.sw = clamp(g.sw + (g.want && bt >= 1 ? dt : -dt) / 0.32, 0, 1);
    const k = clamp(g.sw * 2 - 1, 0, 1), u = k - 1, m = g.mesh, U = g.mat.uniforms;
    m.visible = k > 0;
    if (!m.visible) return;
    m.scale.y = Math.max(0.03, 1 + u * u * u);
    if (Math.random() < dt * this.hurtT * 40) g.gl = 0.05 + Math.random() * 0.08;
    g.gl = Math.max(0, g.gl - dt);
    g.live = damp(g.live, g.T || g.dead > 0 ? 1 : 0, 12, dt);
    U.op.value = g.gl > 0 ? 0.35 + Math.random() * 0.35 : 1;
    U.br.value = br; U.live.value = g.live; U.hurt.value = Math.min(1, this.hurtT * 2.5); U.time.value = t;
    U.mono.value = g.mono; U.fl.value = g.hit * 0.4;
    m.position.x = g.gl > 0 ? (Math.random() - 0.5) * 0.006 : 0;
  }

  // ---------------------------------------------------------------- 瞄準莢艙（TGP）
  // 小畫面（HDR、4× MSAA、帶 mip 給自動曝光與銳化用）＋窄視角彩色攝影機＋符號層（canvas）；面板跟武裝頁同一個位置
  buildTgp() {
    const A = this.holos.find((h) => h.k === 'arms');
    if (!A) return;
    const rt = new THREE.WebGLRenderTarget(TGP.w, TGP.h, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const [oc, ox] = canvas(512, 384), ot = ctex(oc, null, true);
    const mat = new THREE.ShaderMaterial({
      uniforms: { vid: { value: rt.texture }, ovl: { value: ot }, op: { value: 1 }, br: { value: 1.5 }, live: { value: 0 }, hurt: { value: 0 }, time: { value: 0 }, mono: { value: 0 }, fl: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: TG_FRAG, transparent: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.renderOrder = 1; mesh.visible = false;
    A.mesh.parent.add(mesh);
    this.tg = {
      rt, cam: new THREE.PerspectiveCamera(30, TGP.w / TGP.h, 2, 8000), oc, ox, ot, mat, mesh, lay: null,
      T: null, at: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), size: 10, veh: false, z: 8, fov: 30,
      dead: 0, none: 9, acq: 0, acc: 0, tt: 0, want: 0, sw: 0, live: 0, gl: 0, lbl: '', cls: '', dist: 0, lk: 0, ap: -1, drawn: '',
      mask: false, mono: 0, hit: 0, pap: -1, pd: 0, vc: 0, rng: 0, lrf: 0, lp: 0, px: 256, py: 192,
    };
  }

  // 主迴圈每幀呼叫一次：targetView(renderer, 世界場景, 鎖定目標或 null)。沒人呼叫＝武裝頁照舊，不會換頁。
  // 目標要有 pos（或 position），可選 chest(v)、kind、label、vehicle、size、dead、locks、ap／apMax、los。
  targetView(renderer, scene, target) {
    if (this.mech && this.scan?.mech !== this.mech) this.scan = new AirframeScan(this.mech);
    this.scan?.capture(renderer);
    const g = this.tg;
    if (!g) return;
    const dt = clamp(this.t - g.tt, 0, 0.1); g.tt = this.t;
    const T = target && !target.dead ? target : null;
    // 目標被擊毀：鏡頭停在殘骸上，等它爆開後再看 1.1 秒（擊殺鏡頭，慢慢拉遠）→ NO TGT → 0.8 秒後換回武裝頁
    if (g.T && g.T !== T) { if (g.T.dead && !g.T.fled) { g.dead = (g.T.dying || 0) + 1.1; g.hit = 0.4; } g.T = null; }
    if (g.dead > 0) g.dead -= dt;
    else if (T && T !== g.T) {
      g.T = T; g.acq = 0; g.acc = 1; g.pap = -1; g.pd = 0; g.vc = 0; g.lrf = 0.2; g.rng = 0;
      // 開頁：從準心方向、廣角開始，轉過去再推近；換目標：先拉遠再推近
      if (g.sw <= 0) { this.camera.getWorldDirection(g.dir); g.fov = tgFov(1.5); } else g.fov = Math.min(tgFov(1.5), g.fov * 3);
      g.lbl = T.label || { ace: 'ACE', heavy: 'HVY', grunt: 'GNT' }[T.kind] || String(T.kind || 'UNK').toUpperCase().slice(0, 4);
      g.veh = !!T.vehicle;
      g.cls = g.veh ? { tank: 'ARMOR', heli: 'ROTARY', jet: 'FIXED WING' }[T.kind] || 'VEHICLE' : 'MECH';
      g.size = T.size || (g.veh ? ((T.K && T.K.hitR) || 6) * 2 : 21 * (T.scale || 1));
    }
    const on = !!g.T || g.dead > 0;
    g.none = on ? 0 : g.none + dt;
    g.want = on || g.none < 0.8 ? 1 : 0;
    g.hit = Math.max(0, g.hit - dt); g.lp = Math.max(0, g.lp - dt);
    if (!on) { g.mono = 0; g.acc += dt; if (g.want && (g.drawn !== 'none' || g.acc > 0.1)) { g.acc = 0; this.drawTgp(); g.drawn = 'none'; } return; }
    const E = this.camera.position;
    if (g.T) {
      if (g.T.chest) g.T.chest(g.at); else g.at.copy(g.T.pos || g.T.position);
      const am = g.T.apMax || (g.T.K && g.T.K.ap), ap = am ? clamp(g.T.ap / am, 0, 1) : -1;
      if (g.pap >= 0 && ap < g.pap - 1e-4) g.hit = 0.3;   // 打中了：框閃白＋HIT
      g.pap = g.ap = ap; g.lk = g.T.locks || 0; g.mask = g.T.los === false;
    }
    g.acq += dt;
    g.mono = g.T ? clamp(1 - g.acq / 0.35, 0, 1) : 0;
    const d = Math.max(1, g.at.distanceTo(E)); g.dist = d;
    // 接近率（km/h，正＝越來越近）；雷射測距每 0.5 秒打一發，距離讀數跟著更新
    if (dt > 0) { if (g.pd) g.vc = damp(g.vc, (g.pd - d) / dt * 3.6, 3, dt); g.pd = d; }
    g.lrf -= dt;
    if (g.lrf <= 0 && g.T) { g.lrf = 0.5; g.rng = d; g.lp = 0.12; }
    // 自動變焦（連續）：機體佔畫面高、車輛（扁長）佔畫面寬約 45%；擷取時快速推近，之後平順跟著距離；擊殺鏡頭慢慢拉遠
    const zt = clamp(0.9 * d * TAN35 * (g.veh ? 4 / 3 : 1) / g.size / (g.dead > 0 ? 2 : 1), 1.5, 64);
    g.fov = Math.exp(damp(Math.log(g.fov), Math.log(tgFov(zt)), g.dead > 0 ? 1.2 : g.acq < 0.8 ? 7 : 3, dt));
    g.z = TAN35 / Math.tan(g.fov * D / 2);
    g.dir.lerp(_v.copy(g.at).sub(E).normalize(), 1 - Math.exp(-dt * 16)).normalize();
    g.acc += dt;
    if (g.acc < 1 / TGP.hz - 1e-4) return;   // 留一點誤差：60 幀時剛好隔一幀畫一張，不會被浮點數吃掉
    g.acc = Math.min(g.acc - 1 / TGP.hz, 1 / TGP.hz);
    const cam = g.cam, t = this.t, j = g.fov * D * 0.004;
    // 穩定器：畫面幾乎不動，只留一點點自然晃動（跟視角成比例，放大多少倍看起來都一樣輕）
    _tr.crossVectors(g.dir, UP).normalize(); _tu.crossVectors(_tr, g.dir);
    _v.copy(g.dir).addScaledVector(_tr, j * (Math.sin(t * 5.3) + 0.5 * Math.sin(t * 11.7 + 2))).addScaledVector(_tu, j * (Math.sin(t * 4.1 + 1) + 0.5 * Math.sin(t * 9.3)));
    cam.position.copy(E); cam.lookAt(_v.add(E));
    // 近端裁掉自己機體的槍管、手臂（莢艙裝在機體外，本來就看不到）
    cam.fov = g.fov; cam.near = clamp(d * 0.3, 2, 30); cam.far = Math.min(12000, d + 3000); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // 太陽影子沿用主畫面算好的（不重畫影子圖）；不做 AO、Bloom 等後製；駕駛艙深度遮罩貼在主鏡頭上，先關掉
    const pt = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate, ac = renderer.autoClear, mk = this.dmask, mv = mk && mk.visible;
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; if (mk) mk.visible = false;
    // 導航投影只在駕駛員的前窗出現，不應擋住特寫裡的實體目標。
    const guide = scene.userData.enc?.root, showGuide = guide?.visible;
    if (guide) guide.visible = false;
    try {
      renderer.setRenderTarget(g.rt); renderer.render(scene, cam);
    } finally {
      renderer.setRenderTarget(pt); renderer.shadowMap.autoUpdate = au; renderer.autoClear = ac;
      if (mk) mk.visible = mv;
      if (guide) guide.visible = showGuide;
    }
    // 目標在小畫面上的位置：框跟著目標走（不是死釘在正中間）
    _v.copy(g.at).project(cam); g.px = (_v.x * 0.5 + 0.5) * 512; g.py = (0.5 - _v.y * 0.5) * 384;
    this.drawTgp(); g.drawn = 'live';
  }

  // 靜態圖層：上下兩條暗帶（按鍵標籤看得清楚）＋按鍵標籤＋外框
  tgpLayer() {
    const W = 512, H = 384, [c, x] = canvas(W, H);
    x.save(); this.panelPath(x, W, H); x.clip();
    for (const [y0, y1] of [[0, 40], [H, H - 40]]) {
      const gr = x.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, 'rgba(2,14,20,0.72)'); gr.addColorStop(1, 'rgba(2,14,20,0)');
      x.fillStyle = gr; x.fillRect(0, Math.min(y0, y1), W, 40);
    }
    x.restore();
    this.osb(x, W, H, 'tgp');
    this.panelFrame(x, W, H);
    return c;
  }
  // 疊字（黑邊，壓在影像上也看得清楚）
  tq(x, s, px, py, col, sz, b = false, al = 'left') {
    x.font = `500 ${Math.round(sz * 1.1)}px ${MONO}`; x.textAlign = al; x.textBaseline = 'middle';
    x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = 'rgba(0,10,14,0.7)'; x.strokeText(s, px, py);
    x.fillStyle = col; x.fillText(s, px, py);
  }
  // 疊字＋暗底小框（壓在很亮的影像上也看得清楚）
  tb(x, s, px, py, col, sz, b = false, al = 'left') {
    x.font = `500 ${Math.round(sz * 1.1)}px ${MONO}`;
    const w = x.measureText(s).width, x0 = al === 'right' ? px - w : al === 'center' ? px - w / 2 : px;
    x.fillStyle = 'rgba(2,14,20,0.78)'; x.fillRect(x0 - 5, py - sz * 0.68, w + 10, sz * 1.36);
    this.tq(x, s, px, py, col, sz, b, al);
  }
  // 符號層：中央十字線、目標框（跟著目標走；擷取時從外面收進來、咬住時縮一下再彈回）、種類與耐久、倍率、雷射測距、接近率、方位／仰角、追蹤狀態；
  // 打中＝框閃白＋HIT；擊毀＝DESTROYED（畫面停在爆炸上）；沒目標＝NO TGT
  drawTgp() {
    const g = this.tg, x = g.ox, W = 512, H = 384, cx = W / 2, cy = H / 2, t = this.t;
    const live = !!g.T || g.dead > 0, dead = !g.T && g.dead > 0, acq = !!g.T && g.acq < 0.45, lock = !!g.T && g.lk > 0;
    x.clearRect(0, 0, W, H);
    if (!g.lay) g.lay = this.tgpLayer();
    x.drawImage(g.lay, 0, 0);
    x.lineCap = 'butt'; x.lineJoin = 'miter';
    const stroke = (path, col, w = 2) => { x.beginPath(); path(); x.lineWidth = w + 3; x.strokeStyle = 'rgba(0,10,14,0.5)'; x.stroke(); x.lineWidth = w; x.strokeStyle = col; x.stroke(); };
    // 中央十字線（莢艙光軸，中間留空）＋每 36 像素一個刻度
    stroke(() => {
      x.moveTo(14, cy); x.lineTo(cx - 34, cy); x.moveTo(cx + 34, cy); x.lineTo(W - 14, cy);
      x.moveTo(cx, 44); x.lineTo(cx, cy - 34); x.moveTo(cx, cy + 34); x.lineTo(cx, H - 44);
      for (let i = 1; i <= 6; i++) {
        const o = 34 + i * 36;
        if (cx + o < W - 20) { x.moveTo(cx - o, cy - 4); x.lineTo(cx - o, cy + 4); x.moveTo(cx + o, cy - 4); x.lineTo(cx + o, cy + 4); }
        if (cy + o < H - 50) { x.moveTo(cx - 4, cy - o); x.lineTo(cx + 4, cy - o); x.moveTo(cx - 4, cy + o); x.lineTo(cx + 4, cy + o); }
      }
    }, live ? 'rgba(230,246,248,0.6)' : 'rgba(111,240,255,0.3)', 1.5);
    if (!live) {
      if (Math.sin(t * 5) > -0.4) this.tq(x, 'NO TGT', cx, cy + 58, COL.dim, 30, true, 'center');
    } else {
      if (!dead) {
        // 目標框：大小跟著目標在畫面上的大小（車輛扁長、機體高瘦）
        const f = g.size / (2 * g.dist * Math.tan(g.fov * D / 2)), a = g.acq / 0.45;
        let bh = Math.max(16, f * H * (g.veh ? 0.18 : 0.5));
        bh *= a < 1 ? 1 + 1.6 * (1 - a) ** 2 : a < 1.45 ? 1 - 0.12 * Math.sin((a - 1) / 0.45 * Math.PI) : 1;
        bh = Math.min(bh, cy - 50);
        const bw = Math.min(bh * (g.veh ? 2.6 : 0.75), cx - 24), L = Math.min(bw, bh) * 0.4;
        const px = clamp(g.px, bw + 8, W - bw - 8), py = clamp(g.py, bh + 44, H - bh - 44);
        const hot = g.hit > 0.12 || (a >= 1 && a < 1.45), col = hot ? '#ffffff' : lock ? COL.am : acq ? COL.cy : g.mask ? COL.rd : COL.wh;
        x.globalAlpha = 0.4; stroke(() => x.rect(px - bw, py - bh, bw * 2, bh * 2), col, 1); x.globalAlpha = 1;
        stroke(() => {
          for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            x.moveTo(px + sx * bw, py + sy * (bh - L)); x.lineTo(px + sx * bw, py + sy * bh); x.lineTo(px + sx * (bw - L), py + sy * bh);
          }
        }, col, hot ? 4 : 3);
        // 雷射光點：每次測距閃一下
        if (g.lp > 0) stroke(() => { x.moveTo(g.px, g.py - 7); x.lineTo(g.px + 7, g.py); x.lineTo(g.px, g.py + 7); x.lineTo(g.px - 7, g.py); x.closePath(); }, COL.gr, 2);
        if (g.hit > 0) this.tb(x, 'HIT', px, Math.max(58, py - bh - 16), COL.am, 18, true, 'center');
      } else if (Math.sin(t * 14) > -0.3) {
        x.fillStyle = 'rgba(40,4,2,0.6)'; x.fillRect(cx - 118, H - 140, 236, 46);
        stroke(() => x.rect(cx - 118, H - 140, 236, 46), COL.rd, 2);
        this.tq(x, 'DESTROYED', cx, H - 116, COL.rd, 30, true, 'center');
      }
      // 左上：目標種類＋類別＋耐久（％）；右上：倍率
      this.tb(x, g.lbl, 18, 62, dead ? COL.rd : COL.wh, 28, true);
      x.font = `700 28px ${MONO}`;
      this.tb(x, g.cls, 36 + x.measureText(g.lbl).width, 62, COL.cy, 15);
      if (g.ap >= 0) {
        const ap = dead ? 0 : g.ap, ac = ap > 0.3 ? COL.cy : COL.rd;
        x.fillStyle = 'rgba(2,14,20,0.78)'; x.fillRect(13, 79, 170, 17);
        this.hb(x, 18, 84, 110, 7, ap, ac); this.tq(x, `${pad(ap * 100)}%`, 178, 88, ap > 0.3 ? COL.wh : COL.rd, 15, true, 'right');
      }
      this.tb(x, `×${g.z < 10 ? g.z.toFixed(1) : Math.round(g.z)}`, W - 18, 62, COL.wh, 28, true, 'right');
      this.tb(x, 'AUTO', W - 18, 90, COL.cy, 15, false, 'right');
      // 下排：雷射測距（L 亮＝剛打一發）、接近率、方位／仰角、追蹤狀態（ACQ 擷取中、TRK 追蹤中、MASK 被建築擋住、LOCK 飛彈已鎖定）
      const b = ((-Math.atan2(g.dir.x, g.dir.z) / D) % 360 + 360) % 360, el = Math.asin(clamp(g.dir.y, -1, 1)) / D;
      this.tb(x, `RNG ${g.rng ? pad(g.rng, 4) : '----'}`, 18, H - 56, COL.wh, 20, true);
      const lx = 30 + x.measureText('RNG 0000').width;
      if (g.lp > 0) { x.fillStyle = COL.gr; x.fillRect(lx, H - 67, 20, 22); this.tx(x, 'L', lx + 10, H - 55, COL.bg, 16, true, 'center'); }
      else { x.fillStyle = 'rgba(2,14,20,0.6)'; x.fillRect(lx, H - 67, 20, 22); stroke(() => x.rect(lx, H - 67, 20, 22), COL.gr, 1.5); this.tq(x, 'L', lx + 10, H - 55, COL.gr, 16, true, 'center'); }
      if (!dead) this.tb(x, `VC ${g.vc < 0 ? '-' : '+'}${pad(Math.abs(g.vc))}`, 18, H - 84, COL.cy, 16);
      this.tb(x, `B${pad(b % 360)} E${el < 0 ? '-' : '+'}${pad(Math.abs(el), 2)}`, cx + 40, H - 56, COL.cy, 16, false, 'center');
      if (!dead) {
        const st = lock ? 'LOCK' : acq ? 'ACQ' : g.mask ? 'MASK' : 'TRK', sc = lock ? COL.am : acq ? COL.cy : g.mask ? COL.rd : COL.gr;
        const bx = W - 16 - 76, by = H - 70;
        if (lock) { x.fillStyle = sc; x.fillRect(bx, by, 76, 28); this.tx(x, st, bx + 38, by + 15, COL.bg, 20, true, 'center'); }
        else if (!acq || Math.sin(t * 20) > 0) { x.fillStyle = 'rgba(2,14,20,0.6)'; x.fillRect(bx, by, 76, 28); stroke(() => x.rect(bx, by, 76, 28), sc, 2); this.tq(x, st, bx + 38, by + 15, sc, 20, true, 'center'); }
      }
    }
    // 中彈雜訊
    if (this.hurtT > 0.05) {
      for (let k = 0; k < 8; k++) {
        x.fillStyle = `rgba(${150 + Math.random() * 100},${200 + Math.random() * 55},255,${Math.random() * 0.5 * this.hurtT * 3})`;
        x.fillRect(0, Math.random() * H, W, 2 + Math.random() * 10);
      }
    }
    g.ot.needsUpdate = true;
  }

  updateSticks(dt, ui) {
    const mv = ui.move || { x: 0, y: 0 }, tn = ui.turn || { x: 0, y: 0 };
    for (const s of this.sticks) {
      // 留出下方中央儀表帶，寬螢幕的握桿略向外移
      s.base.position.x = s.side * clamp(.357 * this.shellScale.x, .288, .429);
      // 左桿＝移動；右桿＝轉向（跟著滑鼠）
      const tx = s.side < 0 ? mv.y * 0.22 + (ui.boost || 0) * 0.1 : -clamp(tn.y, -1, 1) * 0.16;
      const tz = s.side < 0 ? -mv.x * 0.2 * s.side : -clamp(tn.x, -1, 1) * 0.2;
      s.tx = damp(s.tx, tx, 10, dt); s.tz = damp(s.tz, tz, 10, dt);
      s.rec = Math.max(0, s.rec - dt * 7);
      s.pivot.rotation.x = -0.22 - s.tx + s.rec * 0.04;
      s.pivot.rotation.z = 0.24 + s.tz;
      s.grip.position.z = s.rec * 0.006;
    }
    // 覺醒保險：覺醒時護蓋掀開、撥桿推上
    if (this.ovrd) { const o = this.ovrd; o.k = damp(o.k, ui.od && ui.od.active ? 1 : 0, 9, dt); this.setToggle(o, o.k); }
  }

  updateLights(dt, ui, qInv) {
    const w = this.world, boot = ui.boot ?? 1;
    const win = this.win;                                   // 全景螢幕亮了多少
    const ins = clamp((boot - 0.12) / 0.2, 0, 1);          // 儀表電源
    // 球幕映進艙內的亮度：看向太陽那邊比較亮、中彈雜訊時暗一點
    const sd = _v.copy(w.lightDir).applyQuaternion(qInv);   // 太陽方向（艙內座標）
    const sf = Math.max(0, -sd.z);
    const glass = this.dome.material.uniforms;
    glass.sunDir.value.copy(sd);
    glass.pane.value = this.panorama ? 0 : this.touch ? .45 : this.domeB;
    this.domeB = damp(this.domeB, win * (0.82 + 0.4 * sf * sf) * (1 - Math.min(0.45, this.hurtT)), 3, dt);
    const B = this.domeB;
    // 螢幕映出的天光
    this.hemi.color.copy(w.fogColor).multiplyScalar(1.3);
    this.hemi.groundColor.setRGB(0.015, 0.016, 0.018);
    this.hemi.intensity = 0.65 * B + 0.015;
    this.key.color.copy(w.fogColor).lerp(_c.setRGB(1, 0.85, 0.7), 0.4);
    this.key.intensity = 0.8 * B + 0.08 * ins;
    this.scene.environmentIntensity = 0.04 + 0.24 * B;
    // 太陽：整圈都是螢幕，從哪邊都照得進來
    this.sunL.position.copy(this.sunL.target.position).addScaledVector(sd, 4);
    this.sunL.color.copy(w.sun.color);
    if (this.sunL.castShadow === !!this.economy) this.sunL.castShadow = !this.economy;
    if (!this.economy && (this._shN = ((this._shN ?? 2) + 1) % 3) === 0) this.sunL.shadow.needsUpdate = true;
    this.sunL.intensity = 2.6 * win;
    // 儀表背光（自動亮度）：外面越亮開越大，暗的時候收小不刺眼
    this.bl = ins * (0.6 + 0.45 * B);
    this.conL.intensity = 0.05 * ins + 0.03 * this.bl;
    this.M.key.emissiveIntensity = 1.15 * this.bl;
    this.M.label.emissiveIntensity = this.bl;
    this.M.screen.color.setScalar(1.1 + 0.45 * B);
    // 扶手燈條：平常藍色；耐久低時紅色閃；覺醒時變紅
    const dgB = ui.danger ? 0.5 + 0.5 * Math.sin(this.t * 7) : 0;
    this.M.glow.color.copy(this.conL.color).multiplyScalar(2).lerp(_c.setRGB(2.4, 0.15, 0.1), Math.max(dgB, this.odV * 0.85)).multiplyScalar(ins * (0.75 + 0.3 * B));
    this.shell.leds.color.setScalar(1.6).lerp(_c.setRGB(9,.16,.06), Math.max(dgB, this.odV)).multiplyScalar(this.bl);
    // 警示燈：被鎖定慢閃、危險快閃
    const la = ui.lockAlert || 0, dg = ui.danger ? 1 : 0;
    const blink = dg ? (Math.sin(this.t * 14) > 0 ? 1 : 0.1) : la > 0.01 ? (Math.sin(this.t * (la > 0.7 ? 22 : 9)) > 0 ? 1 : 0) : 0;
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.warnL.intensity = (0.25 * blink * Math.max(dg, la) + this.hurtT * 0.8) + (boot < 0.15 ? 0.06 : 0);
    // 閃光
    this.flash.i = Math.max(0, this.flash.i - dt * this.flash.i * 9 - dt * 2);
    this.flashL.color.copy(this.flash.c);
    this.flashL.intensity = this.flash.i;
  }

  updateLamps(dt, ui) {
    const boot = ui.boot ?? 1, t = this.t, g = 0.75 + 0.35 * this.domeB;
    const on = clamp((boot - 0.3) / 0.15, 0, 1);
    const la = ui.lockAlert || 0, dg = !!ui.danger;
    this.lampDefs.forEach((d, i) => {
      let r = 0, gg = 0, b = 0;
      const k = (Math.sin(t * 2.3 + d.ph * 7) > 0.2) ? 1 : 0.25;
      switch (d.kind) {
        case 'ok': r = 0.15; gg = 1.9; b = 0.5; break;
        case 'idle': r = 2.2; gg = 1.1; b = 0.1; if (k < 1) { r *= 0.2; gg *= 0.2; b *= 0.2; } break;
        case 'sys': r = 0.3; gg = 1.6; b = 2.4; if (Math.sin(t * 5 + d.ph * 3) > 0.85) { r *= 0.2; gg *= 0.2; b *= 0.2; } break;
        case 'boost': { const v = (ui.boost || 0) + (ui.hover || 0); r = 0.4 * v + 0.05; gg = 1.8 * v + 0.1; b = 3 * v + 0.15; break; }
        case 'warn': { const on2 = dg || la > 0.01 ? (Math.sin(t * (dg ? 14 : 9)) > 0 ? 1 : 0.08) : 0.04; r = 3.2 * on2; gg = 0.18 * on2; b = 0.08 * on2; break; }
      }
      const f = d.kind === 'warn' ? 1 : on * g;
      this.lamps.setColorAt(i, _c.setRGB(r * f, gg * f, b * f));
    });
    this.lamps.instanceColor.needsUpdate = true;
    // 主注意（琥珀、常亮）／主警告（紅、閃）：沒亮時燈罩是暗的，字隱約看得到
    const rf = ui.rifle || {}, pc = ui.parts || {}, apR = (ui.ap ?? 1) / (ui.apMax || 1);
    const caut = la > 0.3 || rf.reload >= 0 || (rf.ammo ?? 9) <= 3 || apR < 0.55 || Object.values(pc).some((v) => v < 0.3);
    const warn = dg || la > 0.85;
    for (const a of this.ann) {
      const lit = on > 0 && (a.k === 'mc' ? caut : warn && Math.sin(t * 12) > -0.3);
      if (a.k === 'mc') a.mat.color.setRGB(2.2, 1.35, 0.25).multiplyScalar(lit ? 1 : 0.05 * on + 0.02);
      else a.mat.color.setRGB(2.6, 0.2, 0.12).multiplyScalar(lit ? 1 : 0.05 * on + 0.02);
    }
  }

  // ---------------------------------------------------------------- 儀表畫面
  // 靜態圖層（底色、細格線、按鍵標籤、頁名、外框、掃描線）先畫好，每次更新只貼上去再畫會變的內容
  buildLayers() {
    // 每種機體的磷光色、邊框和玻璃共用一組色票，告警燈號維持紅、橙、綠。
    const { ink: accent, dim, back: ink } = this.look;
    this.mfd = { ...COL, cy: accent, dim, grid: accent + '32', ink };
    this.lay = {};
    this.pages = [['wave', 0.1], ['bars', 0.12], ...HOLO.map(o => [o.k, o.at])];
    for (const k of Object.keys(SCR)) {
      const W = SCR[k][2], H = SCR[k][3], solid = SOLID.has(k), strip = k === 'sys' || k === 'gauge';
      const [bc, bx] = canvas(W, H), [fc, fx] = canvas(W, H);
      bx.save();
      const disc = this.panorama && k === 'radar';
      if (disc) {
        bx.beginPath(); bx.arc(W/2,H/2,239,0,2*Math.PI); bx.clip();
      } else if (!solid) { this.panelPath(bx, W, H); bx.clip(); }
      // 投影在玻璃上的頁沒有底板：只有發光的筆畫，暗底由玻璃本身提供
      const projection = this.panorama && !solid;
      if (!projection) {
        const back = bx.createLinearGradient(0, 0, 0, H);
        back.addColorStop(0, solid ? this.mfd.ink : '#07141d'); back.addColorStop(.42, '#050d14f5'); back.addColorStop(1, '#01060beb');
        bx.fillStyle = back; bx.fillRect(0, 0, W, H);
      }
      if (solid || !projection && (k === 'status' || k === 'radar')) this.grid(bx, W, H);
      if (k === 'radar') this.radarGlass(bx, W, H);
      if (!solid && !strip && !disc) this.osb(bx, W, H, k);
      bx.restore();

      // 玻璃反光跨越整片側台，個別數據頁只保留分隔線。
      if (solid) { fx.strokeStyle = '#02060a'; fx.lineWidth = 8; fx.strokeRect(0, 0, W, H); }
      else if(disc) {
        // 方位刻度由即時羅盤畫；這裡只有外圈的細框
        fx.strokeStyle = accent + '58'; fx.lineWidth = 1.5; fx.beginPath(); fx.arc(W/2, H/2 + 4, 205, 0, 2 * Math.PI); fx.stroke();
      } else if(!strip) this.panelFrame(fx, W, H);
      this.lay[k] = { bg: bc, fg: fc };
    }
    if (this.tg) this.tg.lay = null;
  }

  drawScreens(ui) {
    const x = this.sx, boot = ui.boot ?? 1;
    if (this.economy && boot >= 1 && (this._econ = ((this._econ ?? 0) + 1) % 4)) return;   // 最低畫質：儀表每四格更新一次
    x.clearRect(0, 0, 1024, 1024);
    const on = (at) => clamp((boot - at) / 0.06, 0, 1);
    for (const [k, at] of this.pages) {
      const r = SCR[k], o = on(at), W = r[2], H = r[3], solid = SOLID.has(k), L = this.lay[k];
      if (o <= 0 || (!solid && !this.shell.active.has(k)) || (k === 'arms' && this.tg && this.tg.sw >= 0.5)) continue;   // 換成瞄準莢艙頁時武裝頁不用畫
      x.save();
      x.translate(r[0], r[1]);
      x.drawImage(L.bg, 0, 0);
      x.save();
      if (solid) { x.beginPath(); x.rect(0, 0, W, H); } else this.panelPath(x, W, H);
      x.clip();
      x.lineCap = 'butt'; x.lineJoin = 'miter';
      if (o < 1) this.drawBoot(x, W, H, o, k);
      else this['draw' + k[0].toUpperCase() + k.slice(1)](x, W, H, ui);
      // 中彈雜訊
      if (this.hurtT > 0.05) {
        for (let k2 = 0; k2 < 10; k2++) {
          x.fillStyle = `rgba(${150 + Math.random() * 100},${200 + Math.random() * 55},255,${Math.random() * 0.5 * this.hurtT * 3})`;
          x.fillRect(0, Math.random() * H, W, 2 + Math.random() * 10);
        }
      }
      x.restore();
      x.drawImage(L.fg, 0, 0);
      x.restore();
    }
    this.screenTex.needsUpdate = true;
  }
  panelPath(x, w, h, i = 3) { x.beginPath(); x.rect(i, i, w - 2*i, h - 2*i); }
  // 頁框：投影頁只有四個角標與一條標題線，實體螢幕只留下緣分隔線
  panelFrame(x, w, h) {
    const cy = this.mfd.cy;
    if (!this.panorama) { x.fillStyle = cy + '25'; x.fillRect(12, h - 7, w - 24, 2); return; }
    x.strokeStyle = cy + 'b8'; x.lineWidth = 2; x.beginPath();
    for (const [X, Y, a, b] of [[5, 5, 1, 1], [w - 5, 5, -1, 1], [5, h - 5, 1, -1], [w - 5, h - 5, -1, -1]]) { x.moveTo(X + a * 20, Y); x.lineTo(X, Y); x.lineTo(X, Y + b * 12); }
    x.stroke();
  }
  grid(x, w, h) {
    x.lineWidth = 1;
    for (const [s, alpha] of [[16, '0a'], [64, '1c']]) {
      x.strokeStyle = this.mfd.cy + alpha; x.beginPath();
      for (let i = s; i < w; i += s) { x.moveTo(i + .5, 0); x.lineTo(i + .5, h); }
      for (let j = s; j < h; j += s) { x.moveTo(0, j + .5); x.lineTo(w, j + .5); }
      x.stroke();
    }
  }
  // 頁名與分頁標；標題底下一條細線
  osb(x, W, H, pg) {
    const { cy, dim } = this.mfd, wide = W >= 512, title = pg === 'status' ? this.unitName : PAGE[pg];
    this.tx(x, title, 20, 25, cy, wide ? 25 : 22);
    if (wide) this.tx(x, pg === 'radar' ? 'NAV' : pg === 'status' ? 'AIRFRAME' : pg === 'arms' ? 'LOADOUT' : 'OPTIC', W - 20, 25, dim, 20, false, 'right');
    x.fillStyle = cy + '70'; x.fillRect(16, 42, W - 32, 1.5);
  }
  radarGlass(x, w, h) {
    const cx = w / 2, cy = h / 2 + 4, R = 186, accent = this.mfd.cy;
    // 前方視野扇形只描兩條邊
    x.strokeStyle = accent + '6a'; x.lineWidth = 1.5; x.beginPath();
    for (const a of [-125 * D, -55 * D]) { x.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); }
    x.stroke();
    for (let i = 1; i <= 3; i++) {
      x.strokeStyle = accent + (i === 3 ? 'd8' : '58'); x.lineWidth = i === 3 ? 2 : 1.5;
      x.setLineDash(i === 3 ? [] : [3, 6]);
      x.beginPath(); x.arc(cx, cy, R * i / 3, 0, 2 * Math.PI); x.stroke();
    }
    x.setLineDash([]);
    this.tx(x, '200', cx + 5, cy - R / 3 - 9, accent + 'a0', 13); this.tx(x, '400', cx + 5, cy - R * 2 / 3 - 9, accent + 'a0', 13);
  }
  // 螢幕文字（等寬航電字）
  tx(x, s, px, py, col, sz, b = false, al = 'left') {
    x.font = `500 ${Math.round(sz * 1.1)}px ${MONO}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(s, px, py);
  }
  // 橫條：底色＋填色＋四分刻度
  hb(x, px, py, w, h, v, col) {
    const f = w * clamp(v, 0, 1);
    x.fillStyle = this.mfd.cy + '26'; x.fillRect(px, py, w, h);
    x.fillStyle = col; x.fillRect(px, py, f, h);
    x.fillStyle = this.mfd.cy + '9a'; for (let i = 0; i <= 4; i++) x.fillRect(px + (w - 1.5) * i / 4, py + h + 1, 1.5, 4);
  }

  // 開機自我檢測（BIT）：頁名＋進度條
  drawBoot(x, w, h, o, name) {
    const big = w >= 512;
    x.globalAlpha = Math.random() < 0.3 ? 0.45 : 1;
    this.tx(x, 'BIT  ' + PAGE[name], w * 0.08, h * 0.4, this.mfd.cy, big ? 30 : 20, true);
    x.strokeStyle = this.mfd.cy; x.lineWidth = 2; x.strokeRect(w * 0.08, h * 0.52, w * 0.84, h * 0.06);
    x.fillStyle = this.mfd.cy; x.fillRect(w * 0.08, h * 0.52, w * 0.84 * o, h * 0.06);
    this.tx(x, `IN PROG  ${pad(o * 100)}%`, w * 0.08, h * 0.68, this.mfd.dim, big ? 20 : 15);
    x.globalAlpha = 1;
  }

  // 雷達／導航頁（機頭朝上）：距離環、羅盤、掃描、光點（機甲／載具／殘骸／飛彈）、鎖定框、前進路線與目標點、航向框
  drawRadar(x, w, h, ui) {
    const cx = w / 2, cy = h / 2 + 4, R = 186, range = 600, k = R / range, t = this.t;
    const yaw = ui.yaw || 0, sa = Math.sin(yaw), ca = Math.cos(yaw);
    x.lineWidth = 2;
    const compassYaw=yaw-(this.world?.bearingOffset||0)*D;
    // 羅盤刻度：每 10° 一格、30° 長格；北方跟著機頭轉
    x.strokeStyle = this.mfd.dim; x.beginPath();
    for (let d = 0; d < 360; d += 10) {
      const a = d * D + compassYaw, r0 = d % 30 === 0 ? R + 12 : R + 6;
      x.moveTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R); x.lineTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
    }
    x.stroke();
    // 方位字放在距離環外，避開邊界上的目標、頂端航向框與底部計數。
    for (let d = 0; d < 360; d += 90) {
      const a = d * D + compassYaw;
      const px = cx + Math.sin(a) * (R + 27), py = cy - Math.cos(a) * (R + 27);
      if (py < 74 || (py > 434 && (px < 215 || px > w - 119))) continue;
      this.tx(x, 'NESW'[d / 90], px, py, d === 0 ? this.mfd.am : this.mfd.dim, 22, true, 'center');
    }
    // 真實街區與地形的回波（機頭朝上轉）
    if (this.world?.nearBoxes) {
      const map = this.ground.update(this.world, ui.px || 0, ui.pz || 0, this.mfd.cy), m = this.ground.span;
      x.save(); x.beginPath(); x.arc(cx, cy, R - 2, 0, Math.PI * 2); x.clip();
      x.transform(-ca * k, -sa * k, sa * k, -ca * k, cx, cy);
      x.globalAlpha = .8; x.drawImage(map, this.ground.x - m / 2 - (ui.px || 0), this.ground.z - m / 2 - (ui.pz || 0), m, m);
      x.restore(); x.lineWidth = 2;
    }
    // 掃描線
    const sw = (t * 2.4) % (Math.PI * 2);
    if (x.createConicGradient) {
      const g = x.createConicGradient(sw - Math.PI / 2 - 1.2, cx, cy);
      g.addColorStop(0, 'rgba(111,240,255,0)'); g.addColorStop(0.19, this.mfd.cy + '46'); g.addColorStop(0.191, 'rgba(111,240,255,0)'); g.addColorStop(1, 'rgba(111,240,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill();
    }
    // 遭遇戰：前進路線（流動虛線）＋目標點（菱形，超出範圍就貼在圈邊）
    const tr = (X, Z) => { const dx = X - (ui.px || 0), dz = Z - (ui.pz || 0); return [cx + (-dx * ca + dz * sa) * k, cy - (dx * sa + dz * ca) * k]; };
    if (ui.route && ui.route.length > 3) {
      x.save(); x.beginPath(); x.arc(cx, cy, R - 4, 0, Math.PI * 2); x.clip();
      x.strokeStyle = this.mfd.cy + '8c'; x.lineWidth = 6; x.setLineDash([16, 12]); x.lineDashOffset = -t * 40;
      x.beginPath();
      for (let i = 0; i < ui.route.length; i += 2) { const [X, Y] = tr(ui.route[i], ui.route[i + 1]); if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }
      x.stroke(); x.restore();
    }
    // 車隊任務：下一個路口可以走的街，依內容上色，選中的閃爍；終點用下面的菱形
    if (ui.streets) {
      const S = ui.streets, a = tr(S.at[0] * 160, S.at[1] * 160);
      x.save(); x.beginPath(); x.arc(cx, cy, R - 4, 0, Math.PI * 2); x.clip(); x.lineCap = 'round';
      for (const o of S.opts || []) {
        const b = tr(o.n[0] * 160, o.n[1] * 160), on = o === S.choice;
        x.globalAlpha = on ? .72 + .28 * Math.sin(t * 7) : .85; x.lineWidth = on ? 13 : 7;
        x.strokeStyle = { block: this.mfd.rd, air: this.mfd.am, chase: this.mfd.am, people: this.mfd.gr, clear: this.mfd.cy }[o.kind];
        x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke();
      }
      x.restore(); x.globalAlpha = 1;
    }
    const mark = ui.wp || (ui.streets?.goal && { x: ui.streets.goal[0] * 160, z: ui.streets.goal[1] * 160 });
    if (mark) {
      let [X, Y] = tr(mark.x, mark.z);
      const d = Math.hypot(X - cx, Y - cy);
      if (d > R - 14) { X = cx + (X - cx) / d * (R - 14); Y = cy + (Y - cy) / d * (R - 14); }
      const s = 13 + Math.sin(t * 5) * 2;
      x.strokeStyle = this.mfd.cy; x.lineWidth = 3; x.fillStyle = this.mfd.cy + '55';
      x.beginPath(); x.moveTo(X, Y - s); x.lineTo(X + s, Y); x.lineTo(X, Y + s); x.lineTo(X - s, Y); x.closePath(); x.fill(); x.stroke();
    }
    // 光點蓋在路線上方，避免重疊時被虛線遮住。
    x.lineWidth = 2;
    let ne = 0;
    for (const o of ui.radar || []) {
      if (o.kind !== 'missile' && o.kind !== 'wreck' && o.kind !== 'ally') ne++;
      const dx = o.x - (ui.px || 0), dz = o.z - (ui.pz || 0);
      const f = dx * sa + dz * ca, r = -dx * ca + dz * sa;
      let px = cx + r * k, py = cy - f * k;
      const dist = Math.hypot(px - cx, py - cy);
      const edge = dist > R - 6;
      if (edge) { px = cx + (px - cx) / dist * (R - 6); py = cy + (py - cy) / dist * (R - 6); }
      const ang = Math.atan2(px - cx, -(py - cy));
      const age = ((sw - ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      x.globalAlpha = o.locked ? 1 : edge ? .82 : 1 - age / (Math.PI * 2) * .26;
      if (o.kind === 'missile') { x.fillStyle = this.mfd.am; x.beginPath(); x.arc(px, py, 5, 0, Math.PI * 2); x.fill(); }
      else if (o.kind === 'wreck') { x.strokeStyle = '#5a6a70'; x.beginPath(); x.moveTo(px - 6, py - 6); x.lineTo(px + 6, py + 6); x.moveTo(px + 6, py - 6); x.lineTo(px - 6, py + 6); x.stroke(); }
      else if (o.kind === 'ally') {
        x.lineWidth = 4; x.strokeStyle = this.mfd.gr; x.beginPath(); x.moveTo(px, py - 10); x.lineTo(px + 10, py);
        x.lineTo(px, py + 10); x.lineTo(px - 10, py); x.closePath(); x.stroke();
      }
      else if (o.kind === 'tank' || o.kind === 'apc' || o.kind === 'heli' || o.kind === 'jet') {
        // 載具：小一號（戰車／裝甲車＝方塊、直升機＝圓點、戰鬥機＝三角形）
        x.fillStyle = '#ff8a6a';
        if (o.kind === 'heli') { x.beginPath(); x.arc(px, py, 5.5, 0, Math.PI * 2); x.fill(); }
        else if (o.kind === 'jet') { x.beginPath(); x.moveTo(px, py - 8); x.lineTo(px + 6, py + 6); x.lineTo(px - 6, py + 6); x.closePath(); x.fill(); }
        else x.fillRect(px - 5, py - 5, 10, 10);
        if (o.locked) { x.lineWidth = 4; x.strokeStyle = this.mfd.wh; x.strokeRect(px - 10, py - 10, 20, 20); }
      } else {
        const s = o.kind === 'heavy' ? 15 : o.kind === 'ace' ? 14 : 11;
        x.fillStyle = o.kind === 'ace' ? '#ff7b3a' : this.mfd.rd;
        x.beginPath(); x.moveTo(px, py - s); x.lineTo(px + s, py); x.lineTo(px, py + s); x.lineTo(px - s, py); x.closePath(); x.fill();
        if (o.locked) { x.lineWidth = 4; x.strokeStyle = this.mfd.wh; x.strokeRect(px - s - 6, py - s - 6, (s + 6) * 2, (s + 6) * 2); }
      }
      x.globalAlpha = 1; x.lineWidth = 2;
    }
    // 自機
    x.fillStyle = this.mfd.cy; x.beginPath(); x.moveTo(cx, cy - 12); x.lineTo(cx + 8, cy + 8); x.lineTo(cx, cy + 4); x.lineTo(cx - 8, cy + 8); x.closePath(); x.fill();
    // 航向框（框下緣對準羅盤正上方）：往右轉數字變大
    const hdg = Math.round(((-compassYaw / D) % 360 + 360) % 360) % 360;
    x.strokeStyle = this.mfd.cy; x.lineWidth = 1.5; x.strokeRect(cx - 44, cy - R - 57, 88, 39);
    this.tx(x, pad(hdg), cx, cy - R - 36, this.mfd.wh, 34, true, 'center');
    if (this.panorama) {
      this.tx(x, 'HOSTILE ' + ne, 8, 494, ne ? this.mfd.rd : this.mfd.dim, 23);
      this.tx(x, 'RNG 600', w - 8, 494, this.mfd.dim, 23, false, 'right');
    } else {
      this.tx(x, `HOSTILE ${ne}`, 22, h - 53, ne ? this.mfd.rd : this.mfd.dim, 26, true);
      this.tx(x, '600 M', w - 23, h - 53, this.mfd.dim, 25, true, 'right');
    }
  }

  // 機體全像：真實模型的掃描影像，六個部位各依耐久上色，受損時閃爍
  drawStatus(x, w, h, ui) {
    const C = this.mfd, pc = ui.parts || {}, t = this.t;
    const col = (v) => v === undefined || v > .6 ? C.cy : v > .3 ? C.am : C.rd;
    const rgb = (v) => { const c = col(v), k = v !== undefined && v < .3 ? .7 + .3 * Math.sin(t * 9) : 1; return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) * k); };
    const fig = this.scan?.draw(PART_KEYS.map((k) => rgb(pc[k])), t);
    if (fig) x.drawImage(fig, 10, 52);
    // 量測框：身高刻度、地面投影圈
    x.strokeStyle = C.cy + '7a'; x.lineWidth = 1.5; x.beginPath();
    for (let j = 0; j <= 10; j++) { x.moveTo(12, 62 + j * 26); x.lineTo(j % 5 ? 18 : 25, 62 + j * 26); }
    for (const s of [.62, 1]) { x.moveTo(110 + 78 * s, 326); x.ellipse(110, 326, 78 * s, 9 * s, 0, 0, Math.PI * 2); }
    x.stroke();
    const ap = ui.ap ?? 1, f = clamp(ap / (ui.apMax || 1), 0, 1), en = ui.en ?? 1, left = 236, right = w - 20;
    const armor = f < .3 ? C.rd : f < .55 ? C.am : C.cy;
    this.tx(x, 'AP', left, 70, C.dim, 26, true);
    this.tx(x, Math.ceil(ap), right, 83, f < .3 ? C.rd : C.wh, 52, true, 'right');
    this.hb(x, left, 114, right - left, 14, f, armor);
    this.tx(x, 'EN', left, 152, C.dim, 25, true);
    this.tx(x, Math.round(en * 100) + '%', right, 153, en > .25 ? C.wh : C.am, 32, true, 'right');
    this.hb(x, left, 175, right - left, 11, en, en > .25 ? C.cy : C.am);
    for (const [i, key] of ['head','torso','armL','armR','legL','legR'].entries()) {
      const px = left + (i % 2) * 133, y = 216 + Math.floor(i / 2) * 42;
      this.tx(x, ['HD','TR','LA','RA','LL','RL'][i], px, y, C.dim, 22, true);
      this.tx(x, pad((pc[key] ?? 1) * 100), px + 112, y, col(pc[key]), 27, true, 'right');
    }
    const air = ui.hover || (ui.alt || 0) > 3;
    this.tx(x, air ? 'AIR' : 'GROUND', 28, 342, C.dim, 22, true);
    this.tx(x, Math.round(f * 100) + '% AP', right, 342, armor, 23, true, 'right');
  }

  drawArms(x, w, h, ui) {
    const C = this.mfd, L = 22, R = w - L;
    const rf = ui.rifle || { ammo: 40, mag: 40, reload: -1 };
    const ms = ui.msl || { cd: 1, max: 6, locks: 0 }, sh = ui.shield;
    const cn = ui.cannon || { cd: 1 }, od = ui.od || { gauge: 0 };
    if (ui.blade) {   // 只剩光劍
      const o = ui.od || { gauge: 0 }, g = o.gauge >= 1;
      this.tx(x, 'BEAM SABER', L, 78, C.cy, 33, true); this.hb(x, L, 109, R - L, 15, 1, C.cy);
      if (ui.blade === 'duel') { [['BEAM RIFLE', 153], ['MISSILE', 208], ['CANNON', 263], ['OVERDRIVE', 318]].forEach(([n, y]) => { this.tx(x, n, L, y, C.dim, 26, true); this.tx(x, 'SAFE', R, y, C.dim, 27, true, 'right'); }); return; }
      [['ARM R', 153], ['MISSILE', 208], ['CANNON', 263]].forEach(([n, y]) => { this.tx(x, n, L, y, C.dim, 26, true); this.tx(x, 'LOST', R, y, C.rd, 27, true, 'right'); this.hb(x, L, y + 21, R - L, 9, 0, C.rd); });
      this.tx(x, '一閃  E', L, 320, C.wh, 26, true); this.tx(x, g ? 'READY' : Math.floor(o.gauge * 100) + '%', R, 320, g ? C.am : C.cy, 27, true, 'right'); this.hb(x, L, 341, R - L, 9, o.gauge, g ? C.am : C.cy);
      return;
    }
    const label = this.ikaruga ? '平射炮' : this.falcon ? (ui.speed >= 12 ? '掠翼・機動' : '掠翼') : 'BEAM RIFLE';
    this.tx(x, rf.reload >= 0 ? 'RELOAD' : label, L, 78, rf.reload >= 0 ? C.am : C.wh, 29, true);
    this.tx(x, pad(rf.ammo, 2), R - 70, 75, rf.ammo === 0 ? C.rd : rf.ammo <= 3 ? C.am : C.wh, 49, true, 'right');
    this.tx(x, '/' + rf.mag, R, 83, C.dim, 25, true, 'right');
    if (rf.reload >= 0) this.hb(x, L, 109, R - L, 15, rf.reload, C.am);
    else for (let i = 0; i < rf.mag; i++) {
      const step = (R - L) / rf.mag;
      x.fillStyle = i < rf.ammo ? rf.ammo <= 3 ? C.am : C.cy : C.cy + '2c';
      x.fillRect(L + i * step, 109, Math.max(1.5, step * .42), 15);
    }
    const row = (y, name, val, color, fraction) => {
      this.tx(x, name, L, y, C.wh, 26, true);
      this.tx(x, val, R, y, color, 27, true, 'right');
      this.hb(x, L, y + 21, R - L, 9, fraction, color);
    };
    const state = ms.locks ? 'LOCK ' + ms.locks : ms.cd >= 1 ? 'READY' : Math.floor(ms.cd * 100) + '%';
    row(153, this.ikaruga ? '精準炮' : this.falcon ? (ms.marked > 0 ? '羽標  ' + Math.ceil(ms.marked) + 's' : '羽標') : 'MISSILE ×' + ms.max,
      state, ms.locks ? C.rd : ms.cd >= 1 ? C.gr : C.am, ms.cd);
    const cooldown = sh?.cooldown > 0;
    row(208, 'SHIELD', sh?.active ? 'ON ' + Math.ceil(sh.level * 100) + '%' : cooldown ? Math.ceil(sh.cooldown) + 's' : 'READY',
      sh?.active ? C.cy : cooldown ? C.am : C.gr, sh?.level ?? 1);
    const cs = ui.penetratorArmed ? '已裝填' : cn.phase === 'charge' ? 'CHARGE' : cn.phase === 'fire' ? 'FIRE' : cn.cd >= 1 ? 'READY' : Math.floor(cn.cd * 100) + '%';
    row(263, this.ikaruga ? '貫穿彈' : this.falcon ? '白夜羽陣' : 'CANNON', cs, cn.phase ? C.cy : cn.cd >= 1 ? C.gr : C.am, cn.phase ? 1 : cn.cd);
    row(320, 'OVERDRIVE', od.active ? 'ACTIVE' : od.gauge >= 1 ? 'READY' : Math.floor(od.gauge * 100) + '%',
      od.active ? C.rd : od.gauge >= 1 ? C.am : C.cy, od.gauge);
  }

  // 左側機體狀態與右側接觸方位。
  drawSys(x, w, h, ui) {
    const C = this.mfd;
    const values = [['EN', ui.en ?? 1], ['SHD', ui.shield?.level ?? 1], ['OD', ui.od?.gauge ?? 0]];
    values.forEach(([key, value], i) => {
      const tint = key === 'OD' ? ui.od?.active ? C.rd : C.cy : value <= .25 ? C.am : C.cy;
      const left = 12 + i*w/3;
      this.tx(x, key, left, 41, C.dim, 26, true);
      this.tx(x, Math.round(value * 100) + '%', left + w/3-24, 41, C.wh, 30, true, 'right');
      this.hb(x, left, 75, w/3-24, 9, value, tint);
    });
  }
  drawGauge(x, w, h, ui) {
    const C = this.mfd, locked = ui.lockAlert > .01;
    this.tx(x, locked ? 'LOCK' : 'CLEAR', 16, 55, locked ? C.rd : C.gr, 37, true);
    // 方位帶的兩端是正後方，中央是機首。鎖定後以目標水平距離取代航向。
    const center=330, span=158;
    x.fillStyle=C.grid; x.fillRect(center-span,77,span*2,4);
    for(let i=-4;i<=4;i++){
      x.fillStyle=i===0?C.wh:C.dim;
      x.fillRect(center+i*span*.25-1,67,3,i%2?9:16);
    }
    let range;
    for(const t of ui.radar || []){
      if(t.kind==='wreck'||t.kind==='ally')continue;
      const dx=t.x-ui.px, dz=t.z-ui.pz;
      const bearing=wrap((ui.yaw||0)-Math.atan2(dx,dz));
      const u=center+span*bearing/Math.PI;
      if(t.locked)range=Math.round(Math.hypot(dx,dz));
      x.fillStyle=t.locked?C.am:t.kind==='missile'?C.rd:C.cy;
      x.beginPath();x.moveTo(u,71);x.lineTo(u-9,91);x.lineTo(u+9,91);x.fill();
    }
    this.tx(x,range===undefined?'HDG':'RNG',172,35,C.dim,24,true);
    const hdg = Math.round((this.world?.bearingOffset || 0) - (ui.yaw || 0)/D);
    this.tx(x,range===undefined ? pad((hdg%360+360)%360)+'°' : range+' M',w-18,35,C.wh,32,true,'right');
  }
  // 推進器輸出直條（右扶手小螢幕）
  drawBars(x, w, h, ui) {
    const t = this.t, b = (ui.boost || 0) + (ui.hover || 0) * 0.7;
    this.tx(x, 'THR', 8, 16, this.mfd.dim, 16, true);
    for (let i = 0; i < 12; i++) {
      const v = clamp(0.25 + b * 0.6 + 0.12 * Math.sin(t * (3 + i * 0.7) + i * 1.3) + (Math.random() - 0.5) * 0.08 * (1 + b), 0.05, 1);
      const bx = 58 + i * 37, bh = (h - 24) * v;
      x.fillStyle = this.mfd.grid; x.fillRect(bx, 12, 26, h - 24);
      x.fillStyle = v > 0.85 ? this.mfd.am : this.mfd.gr; x.fillRect(bx, h - 12 - bh, 26, bh);
    }
  }
  // 反應爐波形（左扶手小螢幕）
  drawWave(x, w, h, ui) {
    const t = this.t, amp = 18 + (ui.boost || 0) * 24 + (ui.hover || 0) * 12;
    x.strokeStyle = this.mfd.cy; x.lineWidth = 3; x.beginPath();
    for (let i = 0; i <= w; i += 4) {
      const y = h / 2 + 8 + Math.sin(i * 0.045 + t * 7) * amp * 0.6 + Math.sin(i * 0.13 - t * 11) * amp * 0.3;
      if (i) x.lineTo(i, y); else x.moveTo(i, y);
    }
    x.stroke();
    this.tx(x, 'RCTR FLUX', 10, 16, this.mfd.dim, 16, true);
    this.tx(x, `${(98 + Math.sin(t) * 1.5).toFixed(1)}%`, w - 10, 17, this.mfd.wh, 20, true, 'right');
  }

  // 對地速度（右下小窗）：大數字＋弧形錶＋推進狀態
  drawSpd(x, w, h, ui) {
    const sp = Math.round((ui.speed || 0) * 3.6), bo = (ui.boost || 0) > 0.5;
    x.lineWidth = 5; x.strokeStyle = this.mfd.grid; x.beginPath(); x.arc(w / 2, 150, 92, Math.PI * 0.8, Math.PI * 2.2); x.stroke();
    x.strokeStyle = bo ? this.mfd.cy : this.mfd.dim; x.beginPath(); x.arc(w / 2, 150, 92, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * clamp(sp / (this.spdTop = sp > 190 ? 500 : sp < 170 ? 200 : this.spdTop || 200), 0, 1))); x.stroke();
    x.strokeStyle = this.mfd.cy + 'c0'; x.beginPath();
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.8 + 0.14 * i); x.moveTo(w / 2 + Math.cos(a) * 86, 150 + Math.sin(a) * 86); x.lineTo(w / 2 + Math.cos(a) * 98, 150 + Math.sin(a) * 98); }
    x.lineWidth = 2; x.stroke();
    this.tx(x, pad(sp), w / 2, 129, bo ? this.mfd.cy : this.mfd.wh, 66, true, 'center');
    this.tx(x, 'KM/H', w / 2, 180, this.mfd.dim, 25, true, 'center');
    if (bo) { x.strokeStyle = this.mfd.cy; x.lineWidth = 2; x.strokeRect(w / 2 - 50, 207, 100, 25); this.tx(x, 'BOOST', w / 2, 223, this.mfd.cy, 20, true, 'center'); }
  }
  // 離地高度（右下小窗）：大數字＋升降速度條
  drawAlt(x, w, h, ui) {
    const alt = Math.max(0, Math.round(ui.alt || 0)), vs = ui.vs || 0;
    this.tx(x, pad(alt), 112, 124, this.mfd.wh, 62, true, 'center');
    this.tx(x, 'M  AGL', 112, 172, this.mfd.dim, 22, true, 'center');
    // 升降速度條（中線以上＝爬升）
    const cx = 226, c0 = 128;
    x.fillStyle = this.mfd.grid; x.fillRect(cx - 5, 56, 10, 144);
    x.fillStyle = this.mfd.dim; for (let i = 0; i <= 6; i++) x.fillRect(cx - 10, 56 + i * 24 - 1, 5, 2);
    const vh = clamp(vs, -12, 12) * 6;
    x.fillStyle = vs > 1 ? this.mfd.gr : vs < -1 ? this.mfd.am : this.mfd.dim;
    x.fillRect(cx - 5, vh > 0 ? c0 - vh : c0, 10, Math.max(2, Math.abs(vh)));

    if (ui.hover) { x.strokeStyle = this.mfd.cy; x.lineWidth = 2; x.strokeRect(62, 207, 100, 25); this.tx(x, 'HOVER', 112, 223, this.mfd.cy, 20, true, 'center'); }
    else this.tx(x, `VS ${vs >= 0 ? '+' : '-'}${Math.abs(vs).toFixed(1)}`, 112, 222, this.mfd.dim, 17, false, 'center');
  }
}
