// 遭遇戰（第 1、2 關）：沿著固定的街道路線推進，每到一個路口就有伏兵從轉角、樓頂、天上殺出來；
//   清完一區補一點 AP，再往下一區走。支路用路障封死（有碰撞），下一個目標點有光柱、HUD 距離、雷達路線
//   路線頂點都在路口（120 m 格線）或空地中央，走在街道中心線上
import { bossAP } from './toughness.mjs?v=1';
import { BATTLEFIELDS, BAY, isTown, inVault, routeDistance } from './battlefields.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carGeometry } from './env.js';
import { instancedCarMaterial } from './car-material.js';
import { buildOperation } from './kobe-sorties.mjs';
import { MechTutorial } from './tutorial.mjs?v=2';
import { HillsideFront } from './hillside-front.mjs';
import { GunSeat } from './siege-gun.mjs';
import { HoundDuel } from './hound-duel.mjs';
import { BlazeRun } from './blaze-run.mjs';
import { Extras, parseExtra } from './extra-fights.mjs';
import { LastDuel } from './last-duel.mjs';
import { LandingFront } from './landing-front.mjs?v=13';

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp;
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const NODE = 120, CAP = 9, HEAL = 0.18;   // CAP＝同時在場最多幾台；HEAL＝每清完一區補多少 AP
const SHORE = Math.ceil(BAY.shore / NODE);   // 第 8 關岸邊第一個還在陸地上的路口
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const _t = new THREE.Vector3(), _u = new THREE.Vector3();
// 路口 (i,j)—(i2,j2) 之間那段路的編號（vehicles.js 用同一條公式判斷支路封了沒）
export const edgeKey = (i, j, i2, j2) => (i + i2 + 20) * 100 + (j + j2 + 20);

// 關卡路線、伏兵寫法都搬到 stages.js

// 牆的種類：bld 城市大樓／bunker 戰場要塞建物／cover 路障貨櫃（或城市裡沒標記的盒）／rock 戰場裡沒標記的碰撞盒（岩壁、土坡）
export function wallKind(world, box) {
  if (box.bld) return isTown(world.battlefield) || world.battlefield === 'taipei' ? 'bld' : 'bunker';
  if (box.on !== undefined) return 'cover';
  return world.battlefield && world.battlefield !== 'city' ? 'rock' : 'cover';
}
// 敵人在你的哪一邊（yaw 慣例：前方＝(sin yaw, cos yaw)，yaw=0 時 +x 在你左手邊）
export function closeDir(pos, yaw, x, z) {
  const a = wrap(Math.atan2(x - pos.x, z - pos.z) - yaw);   // >0＝在你左邊
  return Math.abs(a) < 0.35 ? '▲ 正前方' : a > 0 ? '◀ 左前方' : '右前方 ▶';
}

export function parse(R, n) {
  const P = R.pts.map(([x, z]) => ({ x, z, s: 0 }));
  for (let i = 1; i < P.length; i++) P[i].s = P[i - 1].s + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z);
  const end = P[P.length - 1], N = R.secs.length;
  const L = (t) => (t || '').split(' ').filter(Boolean).flatMap((w) => {
    const [a, m] = w.split('*'), [kind, where] = a.split('@');
    return Array.from({ length: +m || 1 }, () => ({ kind, where }));
  });
  const preparePost = p => p.call ? { ...p, call:{ ...p.call, wave:L(p.call.wave) } } : p;
  const secs = R.secs.map((c, i) => {
    const a = P[c.at - 1], b = P[c.at], d = P[c.at + 1];
    const turn = !!d && Math.abs((b.x - a.x) * (d.z - b.z) - (b.z - a.z) * (d.x - b.x)) > 1;
    return { i, at: c.at, s: b.s, turn, tip: c.tip, posts:c.posts?.map(preparePost), strike:c.strike, gun:c.gun, hound:c.hound, run:c.run, extra:c.extra, releaseFerry:c.releaseFerry, last: i === N - 1, trig: i === N - 1 ? R.fin : 58, pre: L(c.pre), waves: [c.amb, c.amb2, c.amb3, c.amb4].filter(Boolean).map(L),
      advance: R.advance?.[i], flight: c.flight, altitude: c.altitude, through: c.through, go: c.go, lines: c.lines, talkClear: c.clear, hold: c.hold, gap: c.gap, waveGap: c.waveGap ?? R.waveGap,
      boss: c.boss ? { ...c.boss, post: c.boss.post && preparePost(c.boss.post), halfWave: L(c.boss.halfWave), lowWave: L(c.boss.lowWave) } : null,
      beats: (c.beats || []).map(b => ({ ...b, spawn: L(b.spawn) })), targets: c.targets };
  });
  // 路線走過的路段、路口（斜線＝走進空地，不算街道）
  const edges = new Set(), nodes = new Map();
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i];
    if (a.x !== b.x && a.z !== b.z) continue;
    const m = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 10);
    for (let k = 0; k <= m; k++) {
      const x = Math.round(a.x + (b.x - a.x) * k / m), z = Math.round(a.z + (b.z - a.z) * k / m), gi = x / NODE, gj = z / NODE;
      if (Number.isInteger(gi) && Number.isInteger(gj)) { if (Math.hypot(x - end.x, z - end.z) > R.arena) nodes.set(gi * 100 + gj, [gi, gj]); }
      else if (Number.isInteger(gj)) { const i0 = Math.floor(gi); edges.add(edgeKey(i0, gj, i0 + 1, gj)); }
      else if (Number.isInteger(gi)) { const j0 = Math.floor(gj); edges.add(edgeKey(gi, j0, gi, j0 + 1)); }
    }
  }
  // 要封的支路：路線經過的路口（終點區除外），不在路線上的那幾條
  const bars = [];
  for (const [gi, gj] of nodes.values()) for (const [di, dj] of DIRS) {
    const k = edgeKey(gi, gj, gi + di, gj + dj);
    if (!edges.has(k) && !bars.some((b) => b.k === k)) bars.push({ k, gi, gj, di, dj });
  }
  if (R.district) bars.length = 0;
  // 兩條救援街道共用一組路障，分流前後都不封住另一個出口。
  let fork;
  if (R.rescueFork) {
    const { sector, names, via, alternate } = R.rescueFork, index = secs[sector].at;
    const pts = R.pts.slice(), altSecs = R.secs.slice(), advance = R.advance.slice();
    pts[index] = via;
    altSecs[sector] = alternate;
    advance[sector] = names[1];
    const alt = parse({ ...R, pts, secs:altSecs, advance, rescueFork:null }, n);
    for (let i=bars.length-1;i>=0;i--) if (alt.edges.has(bars[i].k)) bars.splice(i,1);
    fork = { sector, alt, gates:[P[index],alt.pts[index]].map((p,i)=>({...p,name:names[i]})) };
  }
  const blocked = new Set(bars.map((b) => b.k));
  // 辦公街口三條路都被倒塌的大樓封死，戰車過不去；機體從上面飛
  if(R.urbanOperation==='skyline')for(let j=-1;j<=1;j++)blocked.add(edgeKey(1,j,2,j));
  // 海灣兩岸不設實體路障。只從戰車路網移除通往海上的路段。
  if (R.bayCrossing) for (let j = -5; j <= 5; j++) for (const side of [-1, 1]) blocked.add(edgeKey(SHORE * side, j, (SHORE - 1) * side, j));
  return { n, fork, line: R.pts, pts: P, len: end.s, secs, cp: R.cp, par: R.par, over: R.over || 1, waveDeadline:R.waveDeadline ?? 28, edges, bars, blocked, seal: R.seal, bayCrossing: R.bayCrossing };
}
// 給 stageWeight 用的「敵機清單」（每區一批）
export const encGroups = (E) => E.secs.map((c) => [...c.pre, ...c.waves.flat()].map((o) => o.kind));

// 路線上第 s 公尺的點與行進方向
export function pointAt(E, s) {
  const P = E.pts;
  s = clamp(s, 0, E.len);
  let i = 1;
  while (i < P.length - 1 && P[i].s < s) i++;
  const a = P[i - 1], b = P[i], L = b.s - a.s || 1, f = (s - a.s) / L;
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, dx: (b.x - a.x) / L, dz: (b.z - a.z) / L, i };
}
// 世界座標投到路線上（只看 s0..s1 這一段，免得從隔壁平行街跳格）：回傳 {s, d}
function project(E, x, z, s0 = 0, s1 = 1e9) {
  const P = E.pts;
  let best = null;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i];
    if (b.s < s0 || a.s > s1) continue;
    const L = b.s - a.s, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    const t = clamp((x - a.x) * ux + (z - a.z) * uz, Math.max(0, s0 - a.s), Math.min(L, s1 - a.s));
    const d = Math.hypot(a.x + ux * t - x, a.z + uz * t - z);
    if (!best || d < best.d) best = { s: a.s + t, d };
  }
  return best;
}

// ================================================================ 路障（貨櫃牆＋拒馬＋燒毀車輛＋紐澤西護欄，有碰撞）
// 支路 44~72 m 處找兩側大樓最窄的地方擋住
const FIELD = { x0: -700, x1: 700, z0: -700, z1: 700 };
const inside = (w, x, z, pad = 0) => { const b = w.bounds || FIELD; return x > b.x0 + pad && x < b.x1 - pad && z > b.z0 + pad && z < b.z1 - pad; };
const inBox = (w, x, z) => w.nearBoxes(x, z, 2, []).some((b) => b.top > 6 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
function measure(w, bar) {
  const { gi, gj, di, dj } = bar, lx = -dj, lz = di;
  let best = null;
  for (let d = 44; d <= 72; d += 4) {
    const cx = gi * NODE + di * d, cz = gj * NODE + dj * d;
    const side = (sg) => { for (let u = 12; u <= 34; u++) if (inBox(w, cx + lx * u * sg, cz + lz * u * sg)) return u - 0.5; return 32; };
    const L = side(-1), R = side(1), sc = L + R + (L >= 32 ? 20 : 0) + (R >= 32 ? 20 : 0);
    if (!best || sc < best.sc) best = { d, cx, cz, L, R, sc };
  }
  return best;
}
function containerGeometry() {
  // 20 呎貨櫃放大到機體尺度：側板壓出浪板
  const g = new THREE.BoxGeometry(12.2, 2.6, 2.45, 30, 1, 1), p = g.attributes.position, nm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(nm.getZ(i)) < 0.5) continue;
    const k = Math.round((p.getX(i) + 6.1) / 12.2 * 30);
    if (k > 0 && k < 30) p.setZ(i, p.getZ(i) + Math.sign(p.getZ(i)) * (k % 2 ? 0.09 : -0.02));
  }
  g.computeVertexNormals();
  return g;
}
function jerseyGeometry() {
  const s = new THREE.Shape([[-0.42, 0], [0.42, 0], [0.42, 0.12], [0.26, 0.42], [0.14, 1.15], [-0.14, 1.15], [-0.26, 0.42], [-0.42, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: false });
  g.translate(0, 0, -2); g.rotateY(Math.PI / 2);   // 長邊沿 x
  return g;
}
function hedgehogGeometry() {
  // 拒馬（三根鋼樑互相垂直，一角朝天）
  const bs = [[3.2, 0.26, 0.26], [0.26, 3.2, 0.26], [0.26, 0.26, 3.2]].map(([a, b, c]) => new THREE.BoxGeometry(a, b, c).toNonIndexed());
  const g = mergeGeometries(bs);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0)));
  g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y - 0.15, 0);
  return g;
}
function stripeTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#e8a800'; x.fillRect(0, 0, 256, 64);
  x.fillStyle = '#141210';
  for (let i = -2; i < 10; i++) { x.beginPath(); x.moveTo(i * 32, 64); x.lineTo(i * 32 + 16, 64); x.lineTo(i * 32 + 48, 0); x.lineTo(i * 32 + 32, 0); x.closePath(); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const CTN = [0x8a3b24, 0x2d4f7c, 0x3f6a3a, 0xb9b8ae, 0xc0621e, 0x6b2430, 0x2f6f6d, 0xc79a1d, 0x4a4f55];
function buildRoute(world, E) {
  const A = world.A, g = new THREE.Group(), boxes = [];
  const palette = world.battlefield && !isTown(world.battlefield) ? [0x394235,0x444a4a,0x67635a,0x714c3b,0x263845,0x585546] : CTN;
  const L = { ctn: [], jer: [], hog: [], car: [], rub: [], brd: [], la: [], lb: [], tth: [], stone: [], log: [] };
  const wild = !!world.fieldRock && ['valley', 'forest', 'fortress'].includes(world.battlefield);
  const o = new THREE.Object3D();
  const put = (list, x, y, z, ry, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0, c = null) => {
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.scale.set(sx, sy, sz); o.updateMatrix();
    list.push({ m: o.matrix.clone(), c });
  };
  for (const bar of E.bars) {
    const m = measure(world, bar), { di, dj } = bar, lx = -dj, lz = di;
    // u＝橫向（沿路障）、v＝縱向（往支路裡面為正，負的是朝路線那一面）
    const at = (u, v) => [m.cx + lx * u + di * v, m.cz + lz * u + dj * v];
    const ry = Math.atan2(-lz, lx);   // 本地 x→橫向、本地 +z→朝路線
    const gy = world.height(m.cx, m.cz);
    const box = (u0, u1, v0, v1, top) => {
      const [ax, az] = at(u0, v0), [bx, bz] = at(u1, v1);
      const b = { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), top: gy + top, on: gy + top };
      world.addCollider(b); boxes.push(b);
    };
    const W = m.L + m.R, uc = (m.R - m.L) / 2, n = Math.max(1, Math.floor((W - 1) / 12.5));
    // 山林裡沒有支路要堵：改成崩落的岩塊與倒木，一樣能當掩體
    if (wild) {
      const inside = inVault(BATTLEFIELDS[world.battlefield], m.cx, m.cz);   // 坑道兩側本來就是牆，不用再堵
      if (!inside) for (let k = 0; k < n; k++) {
        const u = uc + (k - (n - 1) / 2) * 12.5, [cx, cz] = at(u, 0);
        if (E.line && routeDistance(cx, cz, E.line) < 17) continue;   // 斜著進路口時，岩塊不壓在主路上
        for (let q = 0; q < 3; q++) {
          const s = q ? rand(1.4, 2.8) : rand(4.2, 6.4), [x, z] = at(u + (q ? rand(-5, 5) : rand(-1, 1)), q ? rand(-5.5, -1) : rand(-1, 1));
          put(L.stone, x, world.height(x, z) + s * .12, z, rand(0, 6.28), s, s * rand(.6, .85), s * rand(.75, 1.1), rand(-.25, .25), rand(-.25, .25));
        }
        if (k % 2) { const [x, z] = at(u + rand(-3, 3), -4.6), r = rand(.5, .85); put(L.log, x, world.height(x, z) + r * .8, z, ry + rand(-.35, .35), 1, r, r, 0, rand(-.05, .05)); }
        box(u - 5, u + 5, -4, 3, 4.2);
      }
      bar.m = m; bar.tall = 4.2;
      continue;
    }
    let tall = 0;
    // 後排：貨櫃疊 2~4 層（靠大樓那兩端疊高）
    for (let k = 0; k < n; k++) {
      const u = uc + (k - (n - 1) / 2) * 12.5, edge = k === 0 || k === n - 1;
      const h = edge ? 3 + (Math.random() < 0.35 ? 1 : 0) : 2 + (Math.random() < 0.5 ? 1 : 0);
      for (let l = 0; l < h; l++) {
        const [x, z] = at(u + rand(-0.4, 0.4), 1.4 + rand(-0.15, 0.15));
        put(L.ctn, x, gy + 1.3 + l * 2.6, z, ry + rand(-0.05, 0.05), 1, 1, 1, 0, 0, new THREE.Color(palette[(Math.random() * palette.length) | 0]));
      }
      box(u - 6.2, u + 6.2, 0.1, 2.7, h * 2.6);
      if (h * 2.6 > tall) tall = h * 2.6;
      const top = gy + h * 2.6;
      if (edge) { const [x, z] = at(u + (k === 0 ? -5 : 5), 1.4); put(Math.random() < 0.5 ? L.la : L.lb, x, top + 0.3, z, ry, 0.6, 0.6, 0.6); }
      // 前排：單層貨櫃（歪一點）或燒毀的車；警示條紋板貼在最前面那個貨櫃的正面
      const board = (x, z, r) => { const a = rand(-2.5, 2.5), b = 1.27; put(L.brd, x + a * Math.cos(r) + b * Math.sin(r), gy + 1.35, z - a * Math.sin(r) + b * Math.cos(r), r); };
      const [fx, fz] = at(u + rand(-2, 2), -1.3);
      if (Math.random() < 0.55) {
        const r = ry + rand(-0.12, 0.12);
        put(L.ctn, fx, gy + 1.3, fz, r, 1, 1, 1, 0, 0, new THREE.Color(palette[(Math.random() * palette.length) | 0]));
        board(fx, fz, r);
      } else {
        for (let q = 0; q < 2; q++) {
          const [cx, cz] = at(u + (q ? 3 : -3) + rand(-0.8, 0.8), -1.6 + rand(-0.5, 0.5));
          const flip = Math.random() < 0.4;
          put(L.car, cx, gy + (flip ? 1.82 : 0.02), cz, ry + rand(-0.6, 0.6) + (Math.random() < 0.5 ? Math.PI : 0), 1.25, 1.25, 1.25, 0, flip ? Math.PI : 0, new THREE.Color(0.05 + Math.random() * 0.04, 0.036, 0.026));
        }
        board(...at(u, 1.4), ry);
      }
    }
    // 前方：紐澤西護欄、拒馬／龍齒、碎石
    for (let u = -m.L + 3; u < m.R - 2.5; u += 5.5 + rand(0, 1.2)) {
      if (Math.random() < 0.25) continue;
      const [x, z] = at(u, -3.6 + rand(-0.3, 0.3));
      put(L.jer, x, gy, z, ry + rand(-0.1, 0.1), 1.3, 1.3, 1.3);
    }
    if (Math.random() < 0.5) for (let u = -m.L + 3; u < m.R - 2; u += 3.4) { const [x, z] = at(u, -5.4); put(L.tth, x, gy + 1.2, z, ry + Math.PI / 4, 1, 1, 1); }
    else for (let q = 0; q < 3 + (Math.random() * 2 | 0); q++) { const [x, z] = at(rand(-m.L + 3, m.R - 3), -5.2 + rand(-0.6, 0.6)); put(L.hog, x, gy, z, rand(0, 6.28), 1.2, 1.2, 1.2); }
    for (let q = 0; q < 10; q++) {
      const endSide = q < 4, u = endSide ? (q % 2 ? m.R - rand(0, 3) : -m.L + rand(0, 3)) : rand(-m.L, m.R), v = endSide ? rand(-3, 2) : rand(-6.5, -2.6);
      const [x, z] = at(u, v), s = rand(0.5, 1.5);
      put(L.rub, x, gy + s * 0.3, z, rand(0, 6.28), s, s * rand(0.5, 0.9), s, rand(-0.4, 0.4), rand(-0.4, 0.4));
    }
    // 碰撞：前排雜物＋第一層貨櫃（整條）；後排每一疊各自一個（高度照疊幾層）
    box(-m.L - 1, m.R + 1, -6.2, 2.8, 2.9);
    bar.m = m; bar.tall = tall;
  }
  // 材質：貨櫃（烤漆＋鏽斑＋灰塵，用瓦礫貼圖當遮罩）、混凝土、鋼、燒毀車殼、瓦礫、警示條紋、閃爍紅燈
  const ctnMat = new THREE.MeshStandardMaterial({ map: A.rubD, roughness: 0.6, metalness: 0.45 });
  ctnMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCW = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW;')
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dirt = texture2D(map, vCW.xz / 4.0 + vCW.y * 0.13).g;
        float rust = texture2D(map, vec2(vCW.x + vCW.z, vCW.y) / 7.0).r;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.1, 0.05), smoothstep(0.5, 0.78, rust) * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.15, 0.13), smoothstep(0.35, 0.75, dirt) * 0.45);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.45, 0.95, smoothstep(0.35, 0.75, max(dirt, rust)));');
  };
  const concMat = new THREE.MeshStandardMaterial({ map: A.rubD, normalMap: A.rubN, roughness: 0.95, color: 0xb0aaa0 });
  const steelMat = new THREE.MeshStandardMaterial({ map: A.rubD, color: 0x4a4540, metalness: 0.6, roughness: 0.55 });
  const carMat = instancedCarMaterial(A.rubD, { burned: true });
  const rubMat = new THREE.MeshStandardMaterial({ map: A.rubD, normalMap: A.rubN, roughness: 0.95, color: 0x8a8580 });
  const brdMat = new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.55 });
  const la = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.45, 0.2) }), lb = la.clone();
  const tooth = new THREE.CylinderGeometry(0.9, 1.6, 2.4, 4);
  const IM = (geo, mat, list, shadow = true) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((q, i) => { im.setMatrixAt(i, q.m); if (q.c) im.setColorAt(i, q.c); });
    im.castShadow = shadow; im.receiveShadow = true;
    im.computeBoundingSphere();
    if (!shadow) im.userData.noAO = true;
    g.add(im); return im;
  };
  IM(containerGeometry(), ctnMat, L.ctn); { const m = IM(jerseyGeometry(), concMat, L.jer); if (m?.count > 40) world.addCrowd?.(m, { near: 420 }); } IM(tooth, concMat, L.tth); IM(hedgehogGeometry(), steelMat, L.hog);
  { const m = IM(carGeometry(), carMat, L.car); if (m?.count > 40) world.addCrowd?.(m, { near: 420 }); }
  IM(new THREE.DodecahedronGeometry(1, 0), rubMat, L.rub); IM(new THREE.BoxGeometry(3.6, 1.0, 0.08), brdMat, L.brd);
  if (wild) {
    // 岩塊依走廊切段：看不到的不畫，遠的用面數少的
    const cells = new Map(); for (const q of L.stone) { const k = Math.floor(q.m.elements[12] / 520) + '/' + Math.floor(q.m.elements[14] / 900); (cells.get(k) ?? cells.set(k, []).get(k)).push(q); }
    for (const list of cells.values()) { const m = IM(world.fieldRock.geo, world.fieldRock.mat, list); world.levelOfDetail?.(m, world.fieldRock.geo, world.fieldRock.far); }
    IM(new THREE.CylinderGeometry(1, .78, 13, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: A.rubD, normalMap: A.rubN, roughness: 1, color: 0x6a5038 }), L.log);
  }
  const lg = new THREE.BoxGeometry(0.7, 0.5, 0.7);
  IM(lg, la, L.la, false); IM(lg, lb, L.lb, false);
  world.scene.add(g);
  return { group: g, boxes, la, lb, site: world.battlefield };
}
// 封後路用的路障：擺在路線上、每一區前面那段街，平時收著；setSeal 才出現並開碰撞
function buildSeals(world, E) {
  return E.secs.slice(1, -1).map((c) => {
    const a = E.pts[c.at - 1], b = E.pts[c.at], l = Math.hypot(b.x - a.x, b.z - a.z);
    if (BATTLEFIELDS[world.battlefield]?.axis || E.bayCrossing && b.x < -BAY.shore) {
      const back = Math.min(70, l * .4) / l;   // 坑道裡和坑道口不封：從山頂繞回來的人要進得去
      return inVault(BATTLEFIELDS[world.battlefield], b.x + (a.x - b.x) * back, b.z + (a.z - b.z) * back, 130) ? null : wideSeal(world, c, a, b, l);
    }
    if (E.bayCrossing && Math.min(a.x, b.x) < BAY.shore) return null;   // 海面不封
    const bar = { gi: b.x / NODE, gj: b.z / NODE, di: (a.x - b.x) / l, dj: (a.z - b.z) / l };
    if (l < 200 || !Number.isInteger(bar.gi) || !Number.isInteger(bar.gj)) return null;   // 太短的彎道不封
    const R = buildRoute(world, { bars: [bar] });
    R.sec = c.i; R.s = c.s - bar.m.d; R.x = bar.m.cx; R.z = bar.m.cz; R.k = edgeKey(bar.gi, bar.gj, bar.gi + bar.di, bar.gj + bar.dj);
    return R;
  }).filter(Boolean);
}
// 開闊地封後路：橫跨整條走廊的一道障礙。山區是落石，廠區與機場是兩層貨櫃
function wideSeal(world, c, a, b, l) {
  const rocky = !!world.fieldRock && world.battlefield !== 'depot' && world.battlefield !== 'bayside', back = Math.min(70, l * .4), dx = (a.x - b.x) / l, dz = (a.z - b.z) / l;
  const alongX = Math.abs(dx) > Math.abs(dz), cx = b.x + dx * back, cz = b.z + dz * back, step = rocky ? 8.5 : 12.4, boxes = [], spots = [], B = world.bounds;
  const lo = (alongX ? B.z0 : B.x0) - 20, hi = (alongX ? B.z1 : B.x1) + 20;
  for (let u = lo, i = 0; u <= hi; u += step, i++) {
    const h = Math.sin(i * 12.9 + c.i * 78.2) * 43758.5, q = h - Math.floor(h), x = alongX ? cx + (rocky ? (q - .5) * 9 : 0) : u, z = alongX ? u : cz + (rocky ? (q - .5) * 9 : 0);
    if (alongX && b.x < -BAY.shore && u > 66 && world.battlefield === 'bayside') break;   // 跑道留給救援機
    const y = world.height(x, z); if (y > 34) continue;
    spots.push({ x, z, y, q, i });
    const w = rocky ? 5 + q * 3 : alongX ? 1.3 : 6.1, d = rocky ? 5 + q * 3 : alongX ? 6.1 : 1.3;
    boxes.push({ x0: x - w, x1: x + w, z0: z - d, z1: z + d, top: y + (rocky ? 8 + q * 4 : 5.6), on: y + (rocky ? 8 + q * 4 : 5.6) });
  }
  const per = rocky ? 3 : 2, geo = rocky ? world.fieldRock.geo : new THREE.BoxGeometry(12.1, 2.7, 2.44), mat = rocky ? world.fieldRock.mat : new THREE.MeshStandardMaterial({ roughness: .7, metalness: .3 });
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length * per), o = new THREE.Object3D(), tint = [0x7a4030, 0x355a72, 0x8a8a82, 0x3d6458, 0x9a6a30];
  spots.forEach(({ x, z, y, q, i }, n) => {
    for (let k = 0; k < per; k++) {
      if (rocky) { const s = (k ? 3 + q * 3 : 7 + q * 4.5) * (k === 2 ? .7 : 1), a = i * 2.4 + k * 2; o.position.set(x + (k ? Math.cos(a) * 7 : 0), y - (k ? 0 : 1) + (k === 1 ? 5 * q : 0), z + (k ? Math.sin(a) * 7 : 0)); o.rotation.set(q * .5, a, q * .4); o.scale.set(s, s * (.8 + q * .5), s); mesh.setColorAt(n * per + k, new THREE.Color().setScalar(.68 + q * .24)); }
      else { o.position.set(x, y + 1.35 + k * 2.7, z); o.rotation.set(0, (alongX ? Math.PI / 2 : 0) + (q - .5) * .1, 0); o.scale.setScalar(1); mesh.setColorAt(n * per + k, new THREE.Color(tint[(i * 3 + k * 2) % 5])); }
      o.updateMatrix(); mesh.setMatrixAt(n * per + k, o.matrix);
    }
  });
  mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.userData.fieldGeometry = true;
  const group = new THREE.Group(); group.add(mesh); world.scene.add(group);
  for (const box of boxes) world.addCollider(box);
  return { sec: c.i, s: c.s - back, x: cx, z: cz, k: 'wide' + c.i, boxes, group };
}
function setSeal(world, S, on) {
  S.on = on; S.group.visible = on; for (const b of S.boxes) b.top = on ? b.on : -1e4;
  world.blocked?.[on ? 'add' : 'delete'](S.k);
}
// 換關：只顯示這一關的路障（碰撞也只開這一組）；E＝null 全部收起來
export function setRoute(world, E) {
  const M = world._enc || (world._enc = new Map());
  if (E && !M.has(E)) M.set(E, buildRoute(world, E));
  if (E?.seal && !M.get(E).seals) {
    M.get(E).seals = buildSeals(world, E);
  }
  for (const [k, R] of M) { const on = k === E; R.group.visible = on; for (const b of R.boxes) b.top = on ? b.on : -1e4; }
  world.blocked = E ? new Set(E.blocked) : null;
  for (const [k, R] of M) for (const S of R.seals || []) setSeal(world, S, false);
  return E ? M.get(E) : null;
}

// ================================================================ 目標光柱、伏兵警示光（每個場景一組，重複使用）
function markers(scene) {
  if (scene.userData.enc) return scene.userData.enc;
  const vs = `varying vec2 vUv; varying vec3 vN, vV;
    void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
  const fs = `uniform float t, a, k; varying vec2 vUv; varying vec3 vN, vV;
    void main() {
      float y = vUv.y, f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      float band = 0.55 + 0.45 * smoothstep(0.7, 1.0, sin(y * 90.0 - t * 5.0));
      float fade = pow(max(1.0 - y, 0.0), 1.5) * smoothstep(0.0, 0.015, y);
      gl_FragColor = vec4(vec3(0.3, 1.6, 2.1) * (0.15 + f * f * 0.9) * band * fade * a * k, 1.0);
    }`;
  const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, a: { value: 0 }, k: { value: 1 } }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const core = mat.clone(); core.uniforms.t = mat.uniforms.t; core.uniforms.a = mat.uniforms.a; core.uniforms.k = { value: 2.6 };
  const root = new THREE.Group();
  const add = (m) => { m.frustumCulled = false; m.userData.noAO = true; m.castShadow = m.receiveShadow = false; root.add(m); return m; };
  const pillars = [add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 170, 32, 1, true).translate(0, 85, 0), mat)),
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 170, 12, 1, true).translate(0, 85, 0), core))];
  const bm = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const ring = add(new THREE.Mesh(new THREE.RingGeometry(10, 11.2, 64).rotateX(-Math.PI / 2), bm(new THREE.Color(0.5, 2.4, 3))));
  const pulse = add(new THREE.Mesh(new THREE.RingGeometry(10, 10.8, 64).rotateX(-Math.PI / 2), bm(new THREE.Color(0.5, 2.4, 3))));
  const gem = add(new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), bm(new THREE.Color(0.7, 2.8, 3.4))));
  ring.position.y = pulse.position.y = 0.5; gem.scale.set(1, 1.7, 1);
  scene.add(root);
  // 警示光：紅色光暈，伏兵出現前在那個位置閃
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const flares = Array.from({ length: 12 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(4, 0.5, 0.25), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.frustumCulled = false; s.userData.noAO = true; s.visible = false; scene.add(s);
    return { s, t: 0, T: 1 };
  });
  return (scene.userData.enc = { root, mat, pillars, ring, pulse, gem, flares, fi: 0, a: 0 });
}

// ================================================================ 遭遇戰流程
export class Encounter {
  constructor(C, E, from = 0) {
    this.C = C; this.baseRoute = E;
    this.forkChoice = from > 0 ? C.cp?.forkChoice : undefined;
    if (E.fork && this.forkChoice === 1) E = E.fork.alt;
    this.E = E; this.N = E.secs.length;
    this.sec = clamp(from, 0, this.N - 1);
    const convoy=C.world?.klConvoy;
    this.course=from>0 ? C.cp?.klCourse : undefined;
    if(convoy?.fork){
      const route=convoy.setCourse(this.course===1);
      if(this.course===1)this.E=parse(route,E.n);
    }
    this.state = 'idle'; this.beat = 0; this.beatT = 0; this.clrT = 0; this.t = 0;
    this.prog = this.sec ? this.E.secs[this.sec - 1].s : 0;   // 沿路線推進了幾公尺（只增不減）
    this.travel = this.prog;   // 本機目前在路線上的位置，戰鬥中可超車、後退，不預支下一區的進度
    this.gate = null;
    this.queue = []; this.warn = []; this.mine = []; this.used = new Set();
    this.wp = null; this.ahead = []; this.dist = 0; this.peak = 0;
    this.holdT = 0; this.tg = []; this.bossE = null; this.bossTalk = 0;
    this.fightT = 0; this.beatSeen = new Set();
    this.training = null;
    this.front = C.def?.front ? C.def.front(C, this) : C.def?.battlefield === 'simulation' ? C.world.exerciseSite.create(C,this) : C.def?.frontline === 'landing' ? new LandingFront(C, this) : C.def?.frontline ? new HillsideFront(C, this) : null;
    C.stats.healed = C.stats.healed || 0;
    const gun = this.E.secs.findIndex(c => c.gun);   // 搶巨砲的區域
    if (gun >= 0 && !this.front && C.world?.mountainSite?.guns) this.gunner = new GunSeat(this, this.sec > gun);
    const dog = this.E.secs.findIndex(c => c.hound === 'duel');   // 輸給黑犬、斷一隻手的那一區
    if (dog >= 0 && !this.front && C.hero?.bones) this.hound = new HoundDuel(this, this.sec > dog);
    if (!this.front && C.scene?.add && C.hero?.bones && this.E.secs.some(c => c.hound === 'swords')) this.hound = new LastDuel(this);   // 跟黑犬拔刀單挑
    if (!this.front && C.scene?.add && this.E.secs.some(c => c.run)) this.blaze = new BlazeRun(this);   // 整座廠連環爆、往回飛
    if (C.scene?.add && C.world?.nearBoxes && (this.E.secs.some(c => c.extra) || C.def?.route?.extras)) this.extras = new Extras(this);   // 清完一區接著來的大場面
  }
  // 敵機被打飛、追得太遠：離戰區和玩家都遠了幾秒，就噴射跳回來，免得要滿山找最後一台
  tether(dt, c) {
    const C = this.C, p = C.player.pos, V = this.E.pts[c.at];
    for (const e of C.enemies) {
      if (e.dead || e.gone || e.dropping || e.script || e.fleeAt || e.fled || e.frontFriendly) continue;
      const away = Math.hypot(e.pos.x - V.x, e.pos.z - V.z), far = Math.hypot(e.pos.x - p.x, e.pos.z - p.z);
      e.strayT = away > 230 && far > 190 || e.pos.y < C.world.height(e.pos.x, e.pos.z) - 12 ? (e.strayT || 0) + dt : 0;
      if (e.strayT < (e.vehicle ? 6 : 3)) continue;
      if (e.vehicle) { C.damageEnemy(e, 1e6, 0, e.chest(new THREE.Vector3()), new THREE.Vector3(0, 1, 0), true); continue; }   // 落在後頭的戰車、直升機不用回頭找
      const a = Math.atan2(p.x - V.x, p.z - V.z) + 2.4 + Math.random() * 1.4, x = V.x + Math.sin(a) * 60, z = V.z + Math.cos(a) * 60;
      e.strayT = 0; e.pos.set(x, C.world.support(x, z, 4, 1e4) + 90, z); e.vel.set(0, -40, 0); e.grounded = e.airborne = false; e.dropping = true; e.entry = null; e.lunge = e.charge = 0;
    }
  }
  // 正在接管操作與鏡頭的重頭戲（巨砲、斷手）
  get stager() { return this.gunner?.on ? this.gunner : this.hound?.on ? this.hound : this.blaze?.on ? this.blaze : null; }
  get cur() { return this.E.secs[this.sec]; }
  get fork() {
    const fork=this.baseRoute?.fork;
    return this.state==='move' && this.sec===fork?.sector && this.forkChoice===undefined ? fork : null;
  }
  get convoyChoice() {
    const convoy=this.C.world?.klConvoy;
    return this.state==='move' && this.course===undefined && convoy?.fork?.sector===this.sec ? convoy : null;
  }
  get wantsTutorial() { return !!this.C.def.tutorial && !this.C.cp && this.sec === 0; }
  // 開機時：擺路障、先擺好第一區的遠處戰車，光柱／警示光先畫一次（編好 shader，第一次出現不卡）
  prep() {
    if (!this.front && (!this.C.def.route?.district || this.baseRoute.seal)) this.R = setRoute(this.C.world, this.baseRoute);
    if (this.C.def.route?.urbanOperation) this.operation = buildOperation(this, pointAt);
    if (this.E.bayCrossing && !this.R) this.C.world.blocked = this.E.blocked;
    this.front?.prepare?.();
    for (const S of this.R?.seals || []) if (S.sec < this.sec - 1) setSeal(this.C.world, S, true);   // 從檢查點繼續：前面走過的都封著
    this.B = markers(this.C.scene);
    this.B.root.visible = true; this.B.a = 0;
    this.B.flares[0].s.visible = true;
    if (!this.front && !this.wantsTutorial && !this.C.cp?.extra) this.stock();
    this.fx(0);
  }
  begin() {
    if (this.front) {
      this.state = 'fight';
      this.front.begin();
      return;
    }
    if (this.wantsTutorial) {
      this.state = 'training';
      this.training = new MechTutorial(this.C, [18, 54, 97].map(s => pointAt(this.E, s)));
      return;
    }
    this.beginRoute();
  }
  beginRoute() {
    const C = this.C, D = C.def;
    C.say(`STAGE ${C.stage}　${D.name}`, this.sec ? `從檢查點繼續——區域 ${this.sec + 1}/${this.N}` : D.tip, 4, 'cy');
    C.audio.ui('wave');
    this.state = 'move';
    if (C.cp?.extra && this.extras) return this.playExtra();   // 倒在加場戰裡：直接從那一場重來
    C.lines(this.cur.go);
  }
  // 這一區的伏兵清光了，大場面接著來；記一個檢查點，倒下不用重打前面
  playExtra() {
    const C = this.C, p = C.player.pos; this.state = 'extra'; this.queue.length = 0;
    if (!C.cp?.extra) C.cp = { ...C.cp, sec: this.sec, extra: true, ...(this.forkChoice===undefined?{}:{forkChoice:this.forkChoice}), ...this.extraSpot(), stats: JSON.parse(JSON.stringify(C.stats)), used: C.cp?.used || 0 };
    else this.travel = this.prog = C.cp.s ?? this.cur.s;
    this.extras.start(this.cur);
  }
  // 守線與登陸：指揮程式走到下一段時先問一聲，有安排就打完加場戰再接 then；回傳 true＝開打了
  frontExtra(sec, then) {
    const spec = this.C.def?.route?.extras?.[sec]; if (!spec || !this.extras || this.C.cp?.fought === sec) return false;
    this.sec = sec; this.travel = this.cur?.s || 0; this.frontPlay = { sec, then }; this.state = 'extra'; this.front.phase = 'extra'; this.front.marker = null; this.extras.start({ extra: spec }); return true;
  }
  runFrontExtra(dt) {
    this.updQueue(dt); this.front.idle(dt); if (!this.extras.update(dt)) return false;
    const { sec, then } = this.frontPlay; this.frontPlay = null; this.state = 'fight'; if (this.C.cp) this.C.cp = { ...this.C.cp, fought: sec }; then(); return false;
  }
  extraSpot() { const s = clamp(this.travel, 0, this.E.len), q = pointAt(this.E, s); return { s, x: q.x, z: q.z, y: undefined, yaw: Math.atan2(q.dx, q.dz) }; }
  endTraining() {
    if (!this.training) return;
    this.training.finish(); this.training = null;
    this.stock();
    this.beginRoute();
    this.C.lines(this.C.def.start);
  }
  // 守點剩幾秒（HUD 用；不是守點區＝null）
  get holdLeft() { const c = this.cur; return c && c.hold && this.state === 'fight' ? Math.max(0, c.hold - this.holdT) : null; }
  tgDone() {
    if (this.C.def.battlefield === 'taipei' && this.tg.length !== (this.cur.targets?.length || 0)) return false;
    return this.tg.every(t => t.b.st !== 0);
  }
  alive() { let n = 0; for (const e of this.C.enemies) if (!e.dead && e.kind !== 'prop') n++; return n; }

  // 追敵時可能已經飛過下個路口。清區當下只選一次新的前進點，不能讓光柱跟著玩家跑。
  // 剩不到半條街時，在終點前的短路段重整。最後一區仍在原定的終點接戰。
  nextGate() {
    const c = this.cur, E = this.E, span = 80;
    if (c.last || c.altitude || c.flight || this.convoyChoice || this.baseRoute?.fork?.sector===this.sec || this.travel + span <= c.s) return E.pts[c.at];
    const s = this.travel > E.len - span / 2 ? E.len - span : Math.min(E.len, this.travel + span);
    return { ...pointAt(E, s), s, reverse: s < this.travel };
  }

  // 每幀（戰鬥階段）：回傳 true＝最後一區也清完了
  update(dt) {
    const C=this.C,p=C.player.pos,convoy=C.world?.klConvoy;
    if (C.dead || this.state === 'done') return false;
    if(this.convoyChoice){
      const choice=convoy.gates.findIndex(g=>Math.hypot(p.x-g.x,p.z-g.z)<28);
      if(choice>=0){
        this.course=choice;
        const route=convoy.setCourse(choice===1);
        if(choice===1)this.E=parse(route,this.E.n);
        // Rejoin the chosen street even if the pilot flew past both entrances first.
        this.travel=this.prog=this.E.secs[this.sec-1]?.s ?? 0;
        this.gate=this.E.pts[this.cur.at];
        C.lines([['莉娜・末班車司機','收到，四輛都走'+convoy.gates[choice].name+'。']],true);
      }
    }
    const fork=this.fork;
    if (fork) {
      const index=fork.gates.findIndex(g=>Math.hypot(g.x-p.x,g.z-p.z)<=46);
      if (index>=0) {
        this.forkChoice=index;
        if(index===1)this.E=fork.alt;
        this.gate=this.E.pts[this.cur.at];
        C.note(fork.gates[index].name,'cy');
      }
    }
    const E=this.E,c=this.cur;
    this.extras?.tick(dt);
    if (this.front) return this.frontPlay ? this.runFrontExtra(dt) : this.front.update(dt);
    if (this.training) {
      if (this.training.update(dt)) this.endTraining();
      return false;
    }
    this.sealBehind();
    this.beatT += dt;
    const cursor = c.advance ? this.travel ?? this.prog : this.prog;
    let pr = project(E, p.x, p.z, cursor - (c.advance ? 260 : 40), cursor + 260);
    if (c.advance) {
      // 沿本街追蹤，離開路廊後才重新定位，避免在回折的平行街之間跳動。
      if (!pr || pr.d > 60) pr = project(E, p.x, p.z);
      if (pr.d < 60) {
        this.travel = pr.s;
        this.prog = Math.max(this.prog, Math.min(c.s, pr.s));
      }
    } else if (pr && pr.d < 90) this.prog = Math.max(this.prog, pr.s);
    if (c.posts || c.boss?.post) this.updatePosts(dt);
    if (this.dispatchers?.length) this.updateDispatch();
    if (this.state==='move' && c.through && !this.rolling) {
      this.rolling=true;
      // 行進戰一開始就派出攔截隊，通過路口即可脫離，倖存者會繼續追擊。
      this.reinforce(c.waves[0]);
    }
    this.updQueue(dt);
    if (this.state === 'extra') return this.extras.update(dt) ? this.clear(c, true) : false;
    if (c.boss || this.hound) this.tether(dt, c);
    C.world?.mountainSite?.update(this,dt);
    if (c.gun && this.gunner) return this.gunner.update(dt) ? this.clear(c) : false;
    if (c.hound && this.hound) { const r = this.hound.update(dt, c); if (r === true) return this.clear(c); if (r === false) return false; }
    if (c.run && this.blaze) return this.blaze.update(dt) ? this.clear(c) : false;
    const live = this.alive() + this.queue.length;
    if (live > this.peak) this.peak = live;
    if (this.state === 'move') {
      const V = this.gate || E.pts[c.at], distance = Math.hypot(p.x - V.x, p.z - V.z);
      if (c.advance) {
        // 飛行時路廊放寬，從旁邊高速掠過也會接戰，不能飛過去跳過
        const passed = pr.d < (C.player.flying ? 60 : 32) && (V.reverse ? pr.s <= V.s : pr.s >= V.s);
        const heightOK=!c.altitude || (distance<=32 && p.y-C.world.height(p.x,p.z)>=c.altitude);
        if (!this.fork && !this.convoyChoice && (!c.flight || C.player.flying) && heightOK && (distance <= 32 || (passed && !c.flight)) && !C.world?.mountainSite?.blocked(this)) {
          if (c.through) {
            this.state='fight';
            this.queue.length=0;
          } else this.ambush(1);
        }
      } else if (this.prog >= c.s - c.trig || distance < c.trig * 0.8) this.ambush(1);
    } else if (this.state === 'fight') {
      this.fightT += dt;
      if (c.through) return this.clear(c);
      if (c.strike && this.tgDone() && (!c.boss || this.bossE?.dead)) {
        // 已經接到出動命令的援軍要繼續追到下一個街區。
        this.queue=this.queue.filter(q=>q.dispatched);
        return this.clear(c);
      }
      for (let i = 0; i < c.beats.length; i++) {
        const b = c.beats[i];
        if (this.beatSeen.has(i) || this.fightT < b.t) continue;
        this.beatSeen.add(i); C.lines(b.lines, true);
        if (b.spawn.length) this.reinforce(b.spawn);
      }
      let mine = 0; for (const e of this.mine) if (!e.dead) mine++;
      // 守點：時間內 amb、amb2、amb3 輪流來；時間到才停
      const holding = c.hold && this.holdT < c.hold;
      if (c.hold) { const was = this.holdT < c.hold; this.holdT += dt; if (was && this.holdT >= c.hold) C.note('守住了　清掉剩下的', 'gr'); }
      if (holding) { if (!this.queue.length && (mine <= E.over || this.beatT > (c.gap || 18))) this.ambush(this.beat % c.waves.length + 1, true); }
      else if (!c.hold && this.beat < c.waves.length) { if (!this.queue.length && this.beatT >= (c.waveGap || 0) && (mine <= E.over || this.beatT > E.waveDeadline)) this.ambush(this.beat + 1); }
      else if (!c.strike && !this.queue.length && this.cleared(c) && this.tgDone()) { this.clrT += dt; if (this.clrT > 0.7) return this.clear(c); }
      else this.clrT = 0;
    }
    // 頭目：剩一半、剩兩成半各講一次；倒下（或撤退）時講 down，還沒出來的護衛不再來
    const B = this.bossE, bd = c && c.boss;
    if (B && bd && B.dead && !this.bossOver) {
      this.bossOver = true;
      if (!B.fled) C.lines(bd.down, true);
      this.queue = this.queue.filter((q) => q.at);   // 已經亮警示的照樣出來，其他取消
      this.beat = Math.max(this.beat, c.waves.length);
    }
    if (B && bd && !B.dead) {
      const r = B.ap / B.apMax;
      if (this.bossTalk < 1 && r < 0.5) { this.bossTalk = 1; C.lines(bd.half, true); this.reinforce(bd.halfWave); }
      if (this.bossTalk < 2 && r < Math.max(0.25, (bd.flee || 0) + 0.1)) { this.bossTalk = 2; C.lines(bd.low, true); this.reinforce(bd.lowWave); }   // 會撤退的頭目：撤退前一點就講
    }
    // 目標大樓倒了：提示一次
    for (const t of this.tg) if (!t.told && t.b.st !== 0) { t.told = true; C.note(`${t.name || '目標'} 摧毀　${this.tg.filter((o) => o.b.st !== 0).length}/${this.tg.length}`, 'am'); C.audio.ui('confirm'); }
    return false;
  }
  cleared(c) {
    const C = this.C;
    let mech = 0, veh = 0;
    for (const e of C.enemies) if (!e.dead) e.vehicle ? veh++ : mech++;
    return c.last ? C.enemies.length === 0 && !C.events.some((ev) => ev.spawn) : mech === 0 && veh <= 1;
  }
  // 伏擊：先亮警示、1 秒後才出現；同時在場有上限，多的排隊
  ambush(b, again = false) {   // again＝守點時輪回第一波（不重新開場）
    const C = this.C, c = this.cur, L = c.waves[b - 1] || [];
    this.state = 'fight'; this.beat = b; this.beatT = 0; this.clrT = 0;
    if (b === 1 && !again) {
      for (const v of this.mine) if (v.pre && !v.dead) v.hold = rand(0.2, 1.2);   // 停著的戰車開始動
      C.say(c.boss ? c.boss.name : c.hold ? 'HOLD THE LINE' : c.advance && C.def.route?.district ? c.advance : c.last ? 'FINAL AREA' : 'CONTACT', c.tip || (c.hold ? `守住 ${c.hold} 秒` : `伏兵 ×${L.length}`), 2.6, c.boss || c.last ? 'am' : 'rd');
      C.lines(c.lines, true);   // 開打的喊話：插隊
      this.holdT = 0; this.bossTalk = 0; this.bossOver = false;
      this.fightT = 0; this.beatSeen.clear();
      if (c.boss?.escort) {
        const guard=c.boss.escort;
        this.queue.push({kind:guard.kind,where:guard.where,k:0,t:1.1,at:null,escort:guard.name});
      }
      if (c.boss && !c.boss.post) this.queue.push({ kind: c.boss.kind || 'ace', where: c.boss.where || 'drop', k: 0, t: 1.1, at: null, boss: true });
    } else C.say('REINFORCEMENTS', `敵方增援 ×${L.length}`, 2.4, 'am');
    C.audio.ui('wave');
    const cnt = {};
    L.forEach((o, i) => { cnt[o.where] = (cnt[o.where] ?? -1) + 1; this.queue.push({ kind: o.kind, where: o.where, k: cnt[o.where], t: 1.1 + i * 0.35, at: null }); });
  }
  reinforce(list = []) {
    if (!list.length) return;
    const cnt = {};
    list.forEach((o, i) => { cnt[o.where] = (cnt[o.where] ?? -1) + 1; this.queue.push({ ...o, k: cnt[o.where], t: 2 + i * 0.4, at: null }); });
    this.C.note('增援接近　注意側翼', 'am'); this.C.audio.ui('wave');
  }
  updQueue(dt) {
    const C = this.C;
    let live = this.alive(), armed = 0;
    for (const e of this.mine) if (e.chargeT > 0 && !e.dead) { e.chargeT -= dt; this.C.fx.trackDust(e.pos, e.vel, 1); }
    for (const q of this.queue) if (q.at) armed++;
    for (let i = 0; i < this.queue.length; i++) {
      const q = this.queue[i];
      q.t -= dt;
      if (!q.at) {
        if (q.t <= 1.1 && live + armed < CAP) { q.at = this.place(q); q.t = 1.1; armed++; if (q.kind !== 'jet') this.flare(q.at, 1.1); }   // 戰機從遠方掠過，不在街上亮警示
        continue;
      }
      if (q.t > 0) continue;
      this.queue.splice(i--, 1); armed--; live++;
      const e = C.spawn(q.kind, 0, 1, q.at);
      if(q.at.deck){
        e.pos.set(q.at.x,q.at.y,q.at.z);e.dropping=false;e.grounded=true;e.vel.set(0,0,0);
      }
      if (q.escort) { e.label=q.escort; this.escort=e; }
      if (q.boss) {   // 頭目：血量加倍、上方顯示名字與血條；可以設定剩幾成撤退
        const bd = this.cur.boss;
        bossAP(C, e, bd.ap || 2); e.bossName = bd.name; if(this.cur.strike)e.label=bd.name; e.fleeAt = bd.flee || 0;
        e.onFlee = () => C.lines(bd.fled, true);
        if (bd.escort) e.shieldEscort=this.escort;
        this.bossE = C.boss = e;
      }
      if (e.kind === 'tank') e.pref = rand(70, 130);   // 伏兵戰車要逼近到轉角看得到你，不在 200 m 外繞圈
      this.mine.push(e);
      if (q.at.breach) this.breach(q.at);
      else if (q.at.charge) this.closeNote(q.at.x, q.at.z);
      if (q.at.rush) {   // 穿牆突進：從牆後衝到牆前（combat 這段時間不做碰撞）
        const R = q.at.rush; e.rushT = R.t; e.rushV = { x: R.vx, z: R.vz }; e.boostT = R.t + 0.3;
        if (R.hop) { e.vel.y = R.hop; e.grounded = false; }
      }
      if (q.at.charge) { e.chargeT = 1.3; e.boostT = 1.6; e.vel.multiplyScalar(1.8); }   // 側面高速衝入：拖煙、速度加快
      if (q.at.ground || e.vehicle) C.fx.dust(_t.set(q.at.x, C.world.height(q.at.x, q.at.z), q.at.z), e.vehicle ? 1.6 : 2.4);
    }
  }
  // 這一區先擺好的遠處目標（停著不動、會開砲）
  stock() {
    const c = this.cur, C = this.C;
    if (!c) return;
    // 台北的設備有專屬名稱，提早擊毀也算數。神戶的任務大樓依座標配對。
    this.tg = (c.targets || []).map(t => {
      const b = C.def.battlefield === 'taipei'
        ? C.world.blds.find(bld => bld.box.missionTarget === t.name)
        : this.findBld(t.x, t.z);
      return { ...t, b };
    }).filter(t => t.b);
    if(c.boss?.post)this.spawnPost(c.boss,c.boss.post);
    this.dispatchers = c.boss?.post?.call ? [this.bossE] : null;
    for(const post of c.posts || []){
      const actor=this.spawnPost(post,post);
      if(post.call)(this.dispatchers??=[]).push(actor);
    }
    const cnt = {};
    for (const o of c.pre) {
      if (this.alive()>=CAP) break;
      cnt[o.where] = (cnt[o.where] ?? -1) + 1;
      const v = this.C.spawn(o.kind, 0, 1, this.place({ kind: o.kind, where: o.where, k: cnt[o.where] }));
      v.hold = 1e4; v.pre = true; v.pref = rand(90, 150);
      this.mine.push(v);
    }
  }
  // These fictional machines are present when the sector opens, so a distant first hit counts.
  // The same enemy mesh, armour parts, damage and death pipeline serve both near and distant combat.
  spawnPost(def,post) {
    const C=this.C, y=post.y ?? C.world.height(post.x,post.z);
    const e=C.spawn(def.kind,0,1,{x:post.x,z:post.z,ground:true});
    const station=e.frontActor={station:post,boss:def===this.cur.boss,age:0,scan:0};
    e.pos.set(post.x,y,post.z);e.vel.set(0,0,0);
    e.grounded=!post.air;e.airborne=!!post.air;e.dropping=false;e.thrust=post.air?.6:0;
    e.label=def.name;e.fireCd=4.5+(e.id%3)*.8;e.boostT=0;
    if(station.boss){
      e.bossName=def.name;bossAP(C,e,def.ap||1);
      this.bossE=C.boss=e;
    }
    this.mine.push(e);
    return e;
  }
  updateDispatch() {
    const flight=this.dispatchers;
    const partnerLost=flight.length>1 && flight.some(e=>e.dead);
    for(const e of flight){
      const state=e.frontActor,call=state.station.call;
      if(state.dispatched)continue;
      if(e.dead){
        state.dispatched=true;
        this.C.note(e.label+'失聯・取消'+call.unit,'gr');
      }else if(this.state==='fight'){
        // A surviving partner starts its hand-off when the first set goes silent.
        if(partnerLost && state.callAt===undefined)state.callAt=this.fightT+4;
        if(this.fightT<Math.min(call.after,state.callAt??Infinity))continue;
        state.dispatched=true;
        this.reinforce(state.station.chase ? call.wave.map(q=>({...q,dispatched:true})) : call.wave);
        this.C.lines([['調度台',e.label+'已送出呼叫，'+call.unit+'正在進場。']],true);
      }
    }
  }
  updatePosts(dt) {
    const C=this.C, p=C.player.pos;
    for(const e of this.mine){
      const state=e.frontActor,post=state?.station;
      if(!post || e.dead)continue;
      const stopped=e.components?.booster?.disabled;
      e.stagT=Math.max(0,e.stagT-dt);
      if(post.air)e.thrust=stopped?.15:.60;
      const t=state.age+=dt*(stopped?.21:1)*(e.stagT>0?.25:1);
      const speed=post.air?.18:.14;
      // 領航機越過匝道才叫援軍。玩家在前一區停留時不會消耗追擊時間。
      const run=post.chase ? Math.min(1,this.fightT/post.chase.seconds) : 0;
      const x=post.x+(post.slide||0)*Math.sin(t*speed)+(post.chase?.dx||0)*run;
      const z=post.z+(post.travelZ||0)*Math.sin(t*speed), y=post.air?post.y+2.8*Math.sin(t*.37):e.pos.y;
      e.vel.set((x-e.pos.x)/Math.max(dt,.001),(y-e.pos.y)/Math.max(dt,.001),(post.mobile||post.travelZ)?(z-e.pos.z)/Math.max(dt,.001):0);
      e.pos.set(x,y,z);
      // The flying ace turns to present its flank between volleys, exposing its rear module.
      const bank=post.air&&!stopped ? Math.sin(t*speed)*1.6 : 0;
      e.face=Math.atan2(p.x-x,p.z-z)+bank;
      const aim=_u.copy(p);aim.y+=12;
      if((state.scan-=dt)<=0){state.scan=.32;e.los=C.world.raycast(e.chest(_t),aim,null)<0;}
      const gunReady=e.los&&Math.abs(bank)<=.8&&(e.fireCd<.9||e.m.recoil>.1);
      e.m.animate(dt,{vel:e.vel,grounded:e.grounded,thrust:e.thrust,boost:0,flight:post.air?1:0,torsoYaw:e.face,lookAt:e.los?aim:null,aim:gunReady?aim:null,groundAt:e.groundAt,stagger:e.stagT,brace:e.fireCd<.9?.7:0});
      e.fireCd-=dt;
      const dist=e.pos.distanceTo(aim);
      e.warn=!C.dead&&e.los&&Math.abs(bank)<.8&&dist<1120&&e.fireCd<.95?1:0;
      if(e.fireCd>0||!e.warn||e.stagT>0)continue;
      const cannon=e.components?.cannon, damaged=cannon?.disabled;
      const muzzle=(damaged ? e.m.muzzle : cannon?.muzzle || e.m.muzzle).getWorldPosition(_t);
      if(C.world.raycast(muzzle,aim,null)>=0){e.fireCd=.6;continue;}
      e.fireCd=(state.boss?3.7:5.4)*(damaged?1.7:1);
      C.shell(e,muzzle,aim,255,damaged?160:state.boss?505:305);
    }
  }
  // 走過的街道封起來：等你離開夠遠、又背對那裡，砲擊落下，路障才出現；友軍車隊還沒過就先等
  sealBehind() {
    const C = this.C, p = C.player.pos; if (this.cur?.run) return;
    for (const S of this.R?.seals || []) {
      if (S.on || S.sec >= this.sec) continue;
      const dx = S.x - p.x, dz = S.z - p.z, d = Math.hypot(dx, dz);
      if (this.travel < S.s + 95 || d < 95 || (this.operation?.tail ?? 1e9) < S.s + 12) continue;
      if (d < 420 && (dx * Math.sin(C.player.yaw) + dz * Math.cos(C.player.yaw)) / d > -.2) continue;
      setSeal(C.world, S, true);
      if (d < 420) { _t.set(S.x, C.world.height(S.x, S.z), S.z); C.fx.dust(_t, 4); C.fx.explosion(_t.setY(_t.y + 3), 1.4); C.audio.explosion(_t, 1); }
    }
  }
  findBld(x, z) {
    let best = null, bd = 40;
    for (const bx of this.C.world.nearBoxes(x, z, 60, [])) {
      const b = bx.bld;
      if (!b || b.st !== 0 || bx !== b.box) continue;
      const d = Math.hypot(b.cx - x, b.cz - z);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  clear(c, played = false) {
    const C = this.C, pl = C.player, E = this.E;
    if (c.extra && this.extras && !played) { this.playExtra(); return false; }
    this.mine = []; this.used.clear(); this.warn.length = 0;
    this.escort = null; this.bossE = null; if (C.boss && C.boss.dead) C.boss = null;
    C.lines(c.talkClear);
    if (c.last) { this.state = 'done'; return true; }
    if (c.advance && C.def.route?.district) C.say(c.advance, c.through ? '突破成功' : '區域已打通', 1.65, 'gr');
    else C.say('AREA CLEAR', `區域 ${c.i + 1}/${this.N} 壓制完成`, 2.4, 'gr');
    C.audio.ui('confirm');
    // 補給：AP、機體部位、彈匣
    const checkpoint=played || [].concat(E.cp).includes(this.sec+1);
    const fieldRepair=C.def.battlefield==='kl';
    const heal=fieldRepair ? (checkpoint ? .13 : .05) : this.forkChoice===1 ? .28 : HEAL;
    const add = Math.floor(Math.min(pl.apMax - pl.ap, pl.apMax * heal));
    if (add > 0) { pl.ap = Math.min(pl.apMax, pl.ap + add); C.stats.healed += add; }
    for (const k in C.parts) C.parts[k] = Math.min(1, C.parts[k] + (fieldRepair && !checkpoint ? .10 : .25));
    if (!fieldRepair || checkpoint) { C.rifle.ammo = C.rifle.mag; C.rifle.reload = -1; }
    const service=fieldRepair && !checkpoint ? '應急修補' : '補給';
    C.note(add > 0 ? `${service}　AP +${add}` : service+'完成', 'gr');
    this.sec++; this.state = 'move'; this.beat = 0; this.rolling=false; this.fightT=0;
    if (this.cur.advance) this.gate = this.nextGate();
    if (checkpoint) {
      const q = pointAt(E, c.s + 5);
      const surface=C.def.battlefield==='tokyo' && q.z>116 ? {y:C.world.support(q.x,q.z,1,3)} : {};
      C.cp = { sec: this.sec, ...(this.forkChoice===undefined?{}:{forkChoice:this.forkChoice}), ...(this.course===undefined?{}:{klCourse:this.course}), x: q.x, z: q.z, ...surface, yaw: Math.atan2(q.dx, q.dz), stats: JSON.parse(JSON.stringify(C.stats)), used: 0 };
      C.events.push({ t: 0.9, fn: () => C.note('CHECKPOINT　檢查點', 'am') });
    }
    C.events.push({ t: 1.8, fn: () => C.note('前進 ▶', 'cy') });
    this.stock();
    C.lines(this.cur.go);
    const convoy=C.world?.klConvoy;
    if(convoy?.fork?.sector===this.sec){
      C.lines([['阿迪・調度員','前面分路。開進'+convoy.fork.street+'或'+convoy.fork.detour+'的指標，車隊跟你。']],true);
    }
    return false;
  }

  // ---------------------------------------------------------------- 伏兵出現位置
  place(q) {
    const c = this.cur, V = this.E.pts[c.at];
    if(q.where==='tunnel' && this.C.world.mountainSite) return this.C.world.mountainSite.tunnel(q,V);
    if(q.where==='deck'){
      // Each contact steps off a service float onto the same continuous platform as the pilot.
      const x=clamp(V.x-24-q.k*37,34,151),z=369+(q.k%2?6:-5);
      return {x,z,y:1,how:'deck',deck:true};
    }
    // 超過路口時沿前方路線部署，避免增援退回已清空的支路。
    const travel = c.advance ? this.travel : this.prog;
    const late = travel > c.s + 20;
    let wh = q.where;
    if (late && (wh === 'side' || wh === 'far')) wh = 'out';
    if (c.advance && wh === 'far' && travel > c.s - 80) wh = 'out';
    const base = c.advance ? Math.max(c.s, travel) : late ? travel + 120 : c.s;
    const F = { far: this.pFar, out: this.pOut, side: this.pSide, breach: this.pBreach, drop: this.pDrop, roof: this.pRoof, rise: this.pRise, ring: this.pRing }[wh] || this.pDrop;
    let at = wh === 'side' && this.C.def.battlefield === 'taipei' ? this.pCharge(q) : F.call(this, q, base, V);
    if (!at && wh === 'breach') at = this.pCharge(q) || this.pSide(q, base, V);
    if (!at && q.kind === 'tank') at = this.pRing(q, base, V) || this.pOut(q, Math.min(base, this.E.len - 120), V, true);
    if (!at && q.kind === 'heli') at = this.pRise(q, base, V, true);
    if (!at) at = this.pDrop(q, base, V);
    return this.E.bayCrossing && (q.kind === 'tank' || q.kind === 'heavy') ? this.shorePosition(at, q.kind) : at;
  }

  // 重裝機與戰車留在本區所在岸。戰車會再吸附到 120m 路網，須避開貼著水面的車道。
  shorePosition(at, kind) {
    const { E, C, cur } = this, w = C.world, tank = kind === 'tank';
    const side = Math.sign(E.pts[cur.at].x), limit = BAY.shore + (tank ? NODE / 2 + 1 : 30);
    if (at && at.x * side >= limit) return at;
    // 沿路線在錨點前後找一段沒有碰撞、遠離玩家與同波警示點的地面。
    for (let i = 1; i <= 48; i++) {
      const s = cur.s + (i % 2 ? i + 1 : -i) * 12;
      if (s < 0 || s > E.len) continue;
      const pt = pointAt(E, s);
      if (pt.x * side < limit) continue;
      let { x, z } = pt;
      if (tank) {
        const gx = Math.round(x / NODE) * NODE, gz = Math.round(z / NODE) * NODE;
        if (Math.abs(gx - x) <= Math.abs(gz - z)) x = gx; else z = gz;
      }
      if (Math.hypot(x - C.player.pos.x, z - C.player.pos.z) < 48) continue;
      const y = w.height(x, z), r = tank ? 7 : 5;
      if (w.collide(_t.set(x, y, z), r, y) || w.support(x, z, r, 1e4) > y + .5) continue;
      if (this.queue.some(q => q.at && Math.hypot(q.at.x - x, q.at.z - z) < 18)) continue;
      return { x, y, z, tx: pt.x - pt.dx * 60, tz: pt.z - pt.dz * 60 };
    }
    const dock = E.pts.find(p => p.x * side >= 3 * NODE && p.x % NODE === 0);
    return { x: dock.x, z: dock.z, tx: C.player.pos.x, tz: C.player.pos.z };
  }
  pFar(q) {
    const c = this.cur, pt = pointAt(this.E, c.turn ? c.s - 22 - q.k * 20 : c.s + 50 + q.k * 20);
    return { x: pt.x, z: pt.z, tx: pt.x - pt.dx * 60, tz: pt.z - pt.dz * 60 };
  }
  pOut(q, base, V, force = false) {
    const s = base + 80 + q.k * 30 + rand(0, 40);
    if (s > this.E.len - 10 && !force) return null;
    const pt = pointAt(this.E, s);
    return { x: pt.x, z: pt.z, tx: pt.x - pt.dx * 60, tz: pt.z - pt.dz * 60 };
  }
  pSide(q, base, V) {
    const p = this.C.player.pos;
    const tokyo=this.C.def.battlefield==='tokyo';
    if(this.C.def.battlefield==='kl' || tokyo){
      // Both grids use 160 m blocks. Tokyo streets end at the quay, before the floating decks.
      const row=V.z-(tokyo?60:0);
      if(Math.abs(V.x-Math.round(V.x/160)*160)>2 || Math.abs(row-Math.round(row/160)*160)>2)return null;
      const start=this.E.pts[this.cur.at-1],dx=V.x-start.x,dz=V.z-start.z,length=Math.hypot(dx,dz);
      const world=this.C.world;
      for(const side of q.k%2 ? [-1,1] : [1,-1]){
        const distance=48+11*Math.floor(q.k/2),ux=side*dz/length,uz=-side*dx/length;
        const x=V.x+distance*ux,z=V.z+distance*uz;
        if((tokyo && Math.max(V.z,z)>116) || Math.hypot(x-p.x,z-p.z)<32)continue;
        let clear=true;
        for(let step=6;step<distance+6;step+=6){
          const s=Math.min(step,distance);
          _t.set(V.x+ux*s,0,V.z+uz*s);_t.y=world.height(_t.x,_t.z);
          if(world.collide(_t,3,_t.y)){clear=false;break;}
        }
        if(clear)return {x,z,y:world.height(x,z),tx:V.x,tz:V.z,ground:true,how:'side'};
      }
      return null;
    }
    const gi = Math.round(V.x / NODE), gj = Math.round(V.z / NODE);
    if (Math.abs(V.x - gi * NODE) > 1 || Math.abs(V.z - gj * NODE) > 1 || Math.hypot(p.x - V.x, p.z - V.z) < 40) return null;
    const bs = [];
    for (const b of this.E.bars) {
      if (b.gi === gi && b.gj === gj) bs.push([b.di, b.dj]);
      else if (b.gi + b.di === gi && b.gj + b.dj === gj) bs.push([-b.di, -b.dj]);
    }
    if (!bs.length) return null;
    const [di, dj] = bs[q.k % bs.length], d = 30 + Math.floor(q.k / bs.length) * 13;
    const x = V.x + di * d + (q.kind === 'tank' ? 0 : rand(-4, 4) * dj), z = V.z + dj * d + (q.kind === 'tank' ? 0 : rand(-4, 4) * di);
    return { x, z, y: this.C.world.height(x, z), tx: V.x, tz: V.z, ground: true, how: 'side' };
  }
  // 破牆：你前方 ±100°、30～50 m 內，貼著高牆、在街上能站的點；依牆的種類換出場演出（breach() 放特效）
  //   大樓＝牆面碎裂、敵機直接出現在牆前；岩壁／碉堡／掩體＝敵機起點在牆後，0.3～0.5 s 穿牆衝到牆前（at.rush）
  //   找不到就退回 pCharge（側面高速衝入）再退 pSide、pDrop（place() 處理）；不會放在你背後
  pBreach(q) {
    const C = this.C, w = C.world, P = C.player, p = P.pos, pc = _u.set(p.x, p.y + 12, p.z), boxes = [];
    for (let i = 0; i < 90; i++) {
      const a = P.yaw + rand(-1.75, 1.75), r = rand(30, 50);
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      if (!inside(w, x, z, 20)) continue;
      const h = w.height(x, z);
      if (w.support(x, z, 5, h + 0.5) > h + 0.5 || w.collide(_t.set(x, h, z), 5, h)) continue;
      let wall = null, bd = 9;
      for (const b of w.blds || []) {
        if (b.st !== 0 || b.box.top - b.gy < 9 || this.used.has(b.box) || b.x1 - b.x0 < 8 || b.z1 - b.z0 < 8) continue;
        const qx = clamp(x, b.x0, b.x1), qz = clamp(z, b.z0, b.z1), d = Math.hypot(x - qx, z - qz);
        if (d > 4 && d < bd) { bd = d; wall = { b: b.box, qx, qz, d }; }
      }
      // 戰場地圖沒有大樓時，退而求其次用岩壁、要塞牆這類夠高夠寬的碰撞盒
      if (!wall) for (const b of w.nearBoxes(x, z, 18, boxes)) {
        if (b.bld && b.bld.st !== 0 || b.top - h < 9 || this.used.has(b) || b.x1 - b.x0 < 5 || b.z1 - b.z0 < 5) continue;
        const qx = clamp(x, b.x0, b.x1), qz = clamp(z, b.z0, b.z1), d = Math.hypot(x - qx, z - qz);
        if (d > 4 && d < 16) { wall = { b, qx, qz, d }; break; }
      }
      if (!wall) continue;
      if (i < 60 && w.raycast(_t.set(x, h + 12, z), pc, null) >= 0) continue;   // 先挑你看得到的
      const nx = (x - wall.qx) / wall.d, nz = (z - wall.qz) / wall.d, kind = wallKind(w, wall.b);
      const at = { x, z, y: h, tx: p.x, tz: p.z, ground: true, how: kind, breach: { x: wall.qx, z: wall.qz, y: h + 8, nx, nz, kind } };
      if (kind !== 'bld') {
        // 起點放在牆後：沿法線往牆裡面走「牆厚＋5 m」，那裡要能站；牆太厚（>30 m）不用
        const bb = wall.b, th = Math.abs(nx) > Math.abs(nz) ? bb.x1 - bb.x0 : bb.z1 - bb.z0;
        if (th > 30) continue;
        const bx = wall.qx - nx * (th + 5), bz = wall.qz - nz * (th + 5), bh = w.height(bx, bz);
        if (!inside(w, bx, bz, 20) || w.support(bx, bz, 5, bh + 0.5) > bh + 0.5 || w.collide(_t.set(bx, bh, bz), 5, bh)) continue;
        const T = rand(0.3, 0.5), v = (th + 5 + wall.d) / T;
        at.fl = { x, z }; at.x = bx; at.z = bz; at.y = bh;
        at.rush = { t: T, vx: nx * v, vz: nz * v, hop: kind === 'rock' ? 0 : 18 };
      }
      this.used.add(wall.b);
      return at;
    }
    return null;
  }
  // 破牆出場的特效與提示：依牆的種類，撞擊聲、鏡頭一震、HUD 標方向
  breach(at) {
    const C = this.C, w = C.world, B = at.breach, hp = _t.set(B.x + B.nx * 0.4, B.y, B.z + B.nz * 0.4), n = _u.set(B.nx, 0, B.nz);
    const gy = w.height(B.x, B.z), fr = at.fl || at;
    if (B.kind === 'rock') {   // 岩壁：碎石＋大量塵土，牆後一團、牆前再一團
      C.fx.crumble(_t.set(B.x + B.nx * 0.4, gy + 5, B.z + B.nz * 0.4), n, 2.5); C.fx.crumble(_t.set(B.x + B.nx * 0.4, gy + 10, B.z + B.nz * 0.4), n, 2);
      C.fx.dust(_t.set(B.x - B.nx * 2, gy, B.z - B.nz * 2), 3.2);
      C.events.push({ t: at.rush.t * 0.7, fn: () => { C.fx.dust(_t.set(fr.x, w.height(fr.x, fr.z), fr.z), 3.6); C.fx.dust(_t.set(B.x + B.nx * 3, gy, B.z + B.nz * 3), 2.6); } });
      C.audio.impact(hp, 'building'); C.cockpit.kick('land', 0.35);
    } else if (B.kind === 'bunker' || B.kind === 'cover') {   // 碉堡／掩體：從後面翻越，牆頂碎屑＋塵土
      C.fx.crumble(_t.set(B.x + B.nx * 0.4, B.y + 2, B.z + B.nz * 0.4), n, 2);
      C.fx.dust(_t.set(B.x - B.nx * 2, gy, B.z - B.nz * 2), 2.4);
      C.events.push({ t: at.rush.t * 0.75, fn: () => { C.fx.dust(_t.set(fr.x, w.height(fr.x, fr.z), fr.z), 3); C.fx.explosion(_t.set(B.x + B.nx * 2, gy + 1, B.z + B.nz * 2), 0.4); } });
      C.audio.impact(hp, 'building'); C.cockpit.kick('land', 0.3);
    } else {   // 大樓：牆面碎裂
      C.fx.crumble(hp, n, 3); C.fx.crumble(_t.set(B.x + B.nx * 0.4, B.y + 5, B.z + B.nz * 0.4), n, 2);
      C.fx.explosion(_t.set(B.x + B.nx * 2, B.y, B.z + B.nz * 2), 0.8);
      C.fx.dust(_t.set(B.x + B.nx * 3, gy, B.z + B.nz * 3), 2.6);
      C.audio.impact(hp, 'building'); C.audio.explosion(hp, 1);
      C.cockpit.kick('land', 0.4);
    }
    this.closeNote(B.x, B.z);
  }
  closeNote(x, z) {
    const p = this.C.player;
    this.C.note(`CONTACT  CLOSE  ${closeDir(p.pos, p.yaw, x, z)}`, 'am');
  }
  // 近距離側面高速衝入：你前方 ±100°、40～60 m 的街上／空地，帶 boost 拖煙衝過來（找不到牆時用，取代空降）
  pCharge(q) {
    const C = this.C, w = C.world, P = C.player, p = P.pos, pc = _u.set(p.x, p.y + 12, p.z);
    let any = null;
    for (let i = 0; i < 60; i++) {
      const a = P.yaw + rand(-1.745, 1.745), r = rand(40, 60);
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      if (!inside(w, x, z, 20)) continue;
      const h = w.height(x, z);
      if (w.support(x, z, 5, h + 0.5) > h + 0.5 || w.collide(_t.set(x, h, z), 5, h)) continue;
      const at = { x, z, y: h, tx: p.x, tz: p.z, ground: true, charge: true, how: 'charge' };
      if (w.raycast(_t.set(x, h + 12, z), pc, null) < 0) return at;   // 先挑你看得到的
      any = any || at;
    }
    return any;
  }
  pDrop(q, base, V) {
    const E = this.E, w = this.C.world, p = this.C.player.pos, last = this.cur.last;
    for (let i = 0; i < 24; i++) {
      let x, z;
      if (last) { const a = rand(0, 6.283), r = rand(40, 130); x = V.x + Math.sin(a) * r; z = V.z + Math.cos(a) * r; }
      else { const pt = pointAt(E, Math.min(base + rand(50, 150), E.len - 5)), l = rand(-9, 9); x = pt.x + pt.dz * l; z = pt.z - pt.dx * l; }
      if (Math.hypot(x - p.x, z - p.z) < 50) continue;
      const h = w.height(x, z);
      if (w.support(x, z, 5, 1e4) > h + 0.5 || w.collide(_t.set(x, h, z), 5, h)) continue;
      return { x, z, y: h, how: 'drop' };
    }
    const pt = pointAt(E, Math.min(base + 90, E.len));
    return { x: pt.x, z: pt.z, y: w.height(pt.x, pt.z), how: 'drop' };
  }
  pRoof(q, base) {
    const E = this.E, w = this.C.world, p = this.C.player.pos, list = [];
    for (const b of w.blds || []) {
      const B = b.box;
      if (b.st !== 0 || this.used.has(B) || B.x1 - B.x0 < 14 || B.z1 - B.z0 < 14 || B.top < 14 || B.top > 66) continue;
      const pr = project(E, (B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2, base + 20, base + 170);
      if (!pr || pr.d > 90) continue;
      const pt = pointAt(E, pr.s);
      const x = clamp(pt.x, B.x0 + 7, B.x1 - 7), z = clamp(pt.z, B.z0 + 7, B.z1 - 7);
      if (Math.hypot(x - p.x, z - p.z) < 60) continue;
      list.push({ x, z, y: w.support(x, z, 3.4, 1e4), B });
    }
    if (!list.length) return null;
    list.sort(() => Math.random() - 0.5);
    // 優先挑看得到玩家的樓頂
    const pc = _u.set(p.x, p.y + 12, p.z);
    const o = list.find((o) => w.raycast(_t.set(o.x, o.y + 12, o.z), pc, null) < 0) || list[0];
    this.used.add(o.B);
    return { x: o.x, z: o.z, y: o.y, roof: true };
  }
  pRise(q, base, V, force = false) {
    const E = this.E, w = this.C.world, P = this.C.player, p = P.pos;
    const free = (x, z) => inside(w, x, z) && w.support(x, z, 8, 1e4) <= w.height(x, z) + 1;
    if (!this.cur.last && !force) for (let i = 0; i < 16; i++) {
      // 平行的隔壁街（120 m 外），從那排大樓後面升起
      const pt = pointAt(E, Math.min(base + rand(40, 130), E.len)), sg = Math.random() < 0.5 ? -1 : 1;
      const x = pt.x + pt.dz * NODE * sg, z = pt.z - pt.dx * NODE * sg;
      if (free(x, z)) return { x, z, y: w.height(x, z) + 10 };
    }
    for (let i = 0; i < 40; i++) {
      const a = P.yaw + (i < 20 ? rand(-1.3, 1.3) : rand(-3.1, 3.1)), r = rand(150, 260);
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      if (free(x, z)) return { x, z, y: w.height(x, z) + 10 };
    }
    return { x: clamp(p.x + 200, -700, 700), z: p.z, y: w.height(p.x, p.z) + 90 };
  }
  pRing(q, base, V) {
    const E = this.E, P = this.C.player, p = P.pos;
    for (let i = 0; i < 80; i++) {
      const gi = ((Math.random() * 11) | 0) - 5, gj = ((Math.random() * 11) | 0) - 5, ax = Math.random() < 0.5;
      const i2 = ax ? gi + 1 : gi, j2 = ax ? gj : gj + 1;
      if (i2 > 5 || j2 > 5 || E.blocked.has(edgeKey(gi, gj, i2, j2))) continue;
      const x = (gi + i2) * NODE / 2, z = (gj + j2) * NODE / 2, dv = Math.hypot(x - V.x, z - V.z), dp = Math.hypot(x - p.x, z - p.z);
      if (dv < 100 || dv > 260 || dp < 110) continue;
      if (i < 50 && Math.abs(wrap(Math.atan2(x - p.x, z - p.z) - P.yaw)) > 1.7) continue;   // 先挑你前方的
      return { x, z, tx: V.x, tz: V.z };
    }
    return null;
  }
  // 戰車太久看不到你、要換位置時：擺到你前方的路線上
  tankSpot() {
    const E = this.E, c = this.cur;
    let at = null;
    if (!c || c.last) at = this.pRing({}, 0, E.pts[E.pts.length - 1]);
    else {
      const s = (c.advance ? this.travel : this.prog) + rand(150, 260);
      if (s <= E.len - 10) {
        const pt = pointAt(E, s);
        at = { x: pt.x, z: pt.z, tx: pt.x - pt.dx * 60, tz: pt.z - pt.dz * 60 };
      }
    }
    return E.bayCrossing && c ? this.shorePosition(at, 'tank') : at;
  }

  // ---------------------------------------------------------------- 光柱、警示光、雷達路線（每幀）
  flare(at, T) {
    const B = this.B, w = this.C.world;
    if (at.fl) at = { ...at, x: at.fl.x, z: at.fl.z };   // 牆後出場：警示標在牆前
    const y = at.roof ? at.y + 6 : at.ground || at.tx !== undefined ? w.height(at.x, at.z) + 6 : at.y > w.height(at.x, at.z) + 5 ? at.y : w.height(at.x, at.z) + 6;
    this.warn.push({ x: at.x, y, z: at.z, t: T + 0.9 });
    if (!B) return;
    const f = B.flares[B.fi++ % B.flares.length];
    f.s.position.set(at.x, y, at.z); f.t = T + 0.6; f.T = T + 0.6; f.s.visible = true;
  }
  fx(dt) {
    const C = this.C, E = this.E, B = this.B, c = this.cur, w = C.world;
    if (dt > 0 && !C.dead && this.state !== 'training' && this.state !== 'idle') this.operation?.update(dt);
    this.t += dt;
    for (const o of this.warn) o.t -= dt;
    if (this.warn.length && this.warn[0].t <= 0) this.warn = this.warn.filter((o) => o.t > 0);
    // 目標點：前方下一個頂點（不超過這一區的錨點）
    let wp = null;
    const cursor = c?.advance ? this.travel : this.prog;
    const gate = c && (this.gate || E.pts[c.at]);
    if (gate) {
      wp = gate;
      for (const P of E.pts) if (P.s > cursor + 15 && P.s < gate.s) { wp = P; break; }
    }
    const move = this.state === 'move' || this.state === 'idle';
    const priority=c?.strike && this.state==='fight' && this.bossE && !this.bossE.dead ? this.bossE : null;
    this.deviceHint=priority ? '摧毀'+priority.bossName : '';
    const signal=this.dispatchers?.find(e=>!e.dead && !e.frontActor.dispatched);
    const lookout=c?.posts && this.mine.find(e=>e.frontActor?.station && !e.dead);
    const shieldEscort=this.bossE?.shieldEscort;
    const guard=shieldEscort && !shieldEscort.dead && !this.bossE.dead ? shieldEscort : null;
    // 神戶街區的交戰要先抵達路口。避免移動中的敵機帶走導航，讓玩家飛過觸發點。
    const contact=guard || signal || priority || (this.bossE?.frontActor?.station && !this.bossE.dead ? this.bossE : lookout);
    this.approachContact=move && c?.advance ? contact : null;
    const ranged=this.state === 'extra' || move && c?.advance ? null : contact;
    if (move && c?.advance && !this.training) {
      const action = c.flight && !C.player.flying ? (E.bayCrossing ? '起飛跨海' : '起飛') : c.through ? '突破' : gate.reverse ? '重整' : '前往';
      this.deviceHint = action + '・' + c.advance;
    }
    if(ranged){this.strikeMarker??=new THREE.Vector3();this.deviceHint='擊破'+ranged.label;}
    if(signal && ranged){
      const state=signal.frontActor,call=state.station.call;
      const remaining=Math.ceil(Math.max(0,Math.min(call.after,state.callAt??Infinity)-this.fightT));
      this.deviceHint=signal.label+'・截斷'+call.unit+(this.state==='fight'?' '+remaining+'s':'');
    }
    const seat = c?.gun && this.gunner && !this.gunner.done ? this.gunner : null;
    if (seat) this.deviceHint = seat.hint;
    if (this.state === 'extra') this.deviceHint = this.extras.label;
    const target=this.training?.marker || this.front?.marker || (seat && !seat.on && seat.marker) || (c?.hound === 'ladder' && this.hound?.marker) || (c?.run && this.blaze?.marker) || (this.state === 'extra' && this.extras.marker) || (ranged && ranged.chest(this.strikeMarker));
    this.wp = seat?.on ? null : target || (move && wp && !this.front ? { x: wp.x, y: w.height(wp.x, wp.z) + 38, z: wp.z } : null);
    this.dist = target ? C.player.pos.distanceTo(target) : c ? Math.max(0, c.s - this.prog) : 0;
    const A = this.ahead; A.length = 0;
    if (target) A.push(C.player.pos.x, C.player.pos.z, target.x, target.z);
    else if (move && c?.advance) {
      const p = C.player.pos;
      this.dist = Math.hypot(p.x - wp.x, p.z - wp.z);
      A.push(p.x, p.z);
      for (const P of E.pts) if (P.s > cursor + 15 && P.s < gate.s) A.push(P.x, P.z);
      A.push(gate.x, gate.z);
    } else if (c && this.state !== 'done' && !this.training && !this.front) { const q = pointAt(E, cursor); A.push(q.x, q.z); for (const P of E.pts) if (P.s > cursor + 1) A.push(P.x, P.z); }
    if (move && c?.altitude && !this.training) {
      const agl=C.player.pos.y-w.height(C.player.pos.x,C.player.pos.z);
      const action=!C.player.flying?'起飛至':agl<c.altitude?'升至':'保持 ≥ ';
      this.deviceHint = action+c.altitude+'m・'+c.advance;
      this.wp={x:gate.x,y:w.height(gate.x,gate.z)+c.altitude+12,z:gate.z};
      this.dist=Math.hypot(C.player.pos.x-gate.x,C.player.pos.z-gate.z,Math.max(0,c.altitude-agl));
    }
    // An undecided convoy has two valid destinations. A third beacon beyond the split
    // would invite the pilot to skip both and leave all four buses stranded.
    if(this.convoyChoice){this.wp=null;this.dist=0;A.length=0;}
    w?.mountainSite?.guide(this);
    if (this.R) { const on = Math.sin(this.t * 5) > 0; this.R.la.color.setRGB(on ? 6 : 0.3, on ? 0.45 : 0.02, on ? 0.2 : 0.01); this.R.lb.color.setRGB(on ? 0.3 : 6, on ? 0.02 : 0.45, on ? 0.01 : 0.2); }
    if (!B) return;
    if(C.def.pilot==='斑鳩')B.root.visible=!(C.scopeActive || C.followingShot);
    B.a += ((this.wp ? 1 : 0) - B.a) * (1 - Math.exp(-dt * 3));
    const pillar = this.wp && (target || wp);
    if (pillar) B.root.position.set(pillar.x, ranged ? ranged.pos.y : w.height(pillar.x, pillar.z), pillar.z);
    const T = this.t;
    B.mat.uniforms.t.value = T;
    // 光柱只在教學時出現。長街上目標永遠在正前方，柱體會蓋住準星與敵人；
    // 平時靠地面淡圈、航向帶記號和 HUD 菱形指路。
    const proximity = pillar ? Math.hypot(pillar.x-C.player.pos.x,pillar.z-C.player.pos.z) : 75;
    const glass = C.cockpit?.root?.visible;
    const intensity = this.training ? (glass ? .3 : .5) : 0;
    const quiet = this.training ? 1 : this.front?.noRing ? 0 : clamp((proximity-45)/90, 0, 1) * (C.lockTarget ? .14 : .26);   // 走近就完全收掉，不壓在準星底下
    for (const m of B.pillars) m.visible = intensity > 0;
    B.mat.uniforms.a.value = B.a * clamp((proximity-9)/55, .035, 1) * intensity;
    B.ring.material.opacity = 0.8 * B.a * quiet;
    const ph = (T * 0.6) % 1;
    B.pulse.scale.setScalar(1 + ph * (this.training ? 2.2 : .7)); B.pulse.material.opacity = B.a * (1 - ph) * 0.9 * quiet;
    B.gem.material.opacity = B.a * (this.training || c?.altitude || this.C.def.route?.secs?.[this.sec]?.climb ? 1 : 0); B.gem.rotation.y = T * 1.6; B.gem.position.y = ((move && this.wp && (c?.altitude || this.C.def.route?.secs?.[this.sec]?.climb)) ? this.wp.y-B.root.position.y : 38) + Math.sin(T * 2) * 1.5;
    for (const f of B.flares) {
      if (f.t <= 0) { if (f !== B.flares[0] || this.state !== 'idle') f.s.visible = false; continue; }
      f.t -= dt;
      const k = 1 - f.t / f.T, blink = 0.6 + 0.4 * Math.sin(k * 40);
      f.s.material.opacity = Math.min(1, f.t / 0.3) * blink;
      f.s.scale.setScalar(9 + 7 * k);
    }
  }
  dispose() {
    this.hound?.dispose(); this.blaze?.dispose(); this.extras?.dispose();
    this.front?.dispose?.();
    this.operation?.dispose();
    const B = this.B;
    this.queue.length = 0; this.warn.length = 0;
    if (!B) return;
    B.a = 0; B.root.visible = false;
    for (const f of B.flares) { f.t = 0; f.s.visible = false; }
  }
}
