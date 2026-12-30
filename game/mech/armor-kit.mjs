// 折面裝甲塊：給一組角點，取凸包、每個面往內縮、稜線補倒角，大面再刻一圈分件縫、墊高一層蓋板、釘上螺栓。
// 回傳的幾何跟 mechs.js 的 prep() 同格式：非索引、position／normal，userData.edge＝倒角（給邊緣磨損）。
import * as THREE from 'three';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// 角點（最多二、三十個）→ 凸多面體的面：{ n 法線、p 外框（從外面看逆時針）、id 角點編號 }
export function hullFaces(pts) {
  const faces = [], seen = new Set(), N = pts.length;
  let size = 0;
  for (const p of pts) for (const q of pts) size = Math.max(size, Math.hypot(...sub(p, q)));
  const eps = size * 2e-4;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) for (let k = j + 1; k < N; k++) {
    const c = cross(sub(pts[j], pts[i]), sub(pts[k], pts[i]));
    if (Math.hypot(...c) < size * size * 1e-6) continue;
    let n = unit(c), d = dot(n, pts[i]), pos = 0, neg = 0;
    const on = [];
    for (let m = 0; m < N; m++) {
      const s = dot(n, pts[m]) - d;
      if (Math.abs(s) < eps) on.push(m); else if (s > 0) pos++; else neg++;
      if (pos && neg) break;
    }
    if (pos && neg) continue;
    if (pos) n = [-n[0], -n[1], -n[2]];
    const key = on.join();
    if (seen.has(key)) continue;
    seen.add(key);
    // 依角度排成外框，並拿掉落在邊上或面裡的點
    const mid = on.reduce((a, m) => add(a, pts[m], 1 / on.length), [0, 0, 0]);
    const u = unit(sub(pts[on[0]], mid)), v = cross(n, u);
    let ring = on.map((m) => { const q = sub(pts[m], mid); return [Math.atan2(dot(q, v), dot(q, u)), m]; }).sort((a, b) => a[0] - b[0]).map((a) => a[1]);
    for (let again = true; again && ring.length > 3;) {
      again = false;
      for (let a = 0; a < ring.length; a++) {
        const p0 = pts[ring[(a + ring.length - 1) % ring.length]], p1 = pts[ring[a]], p2 = pts[ring[(a + 1) % ring.length]];
        if (dot(cross(sub(p1, p0), sub(p2, p1)), n) <= size * size * 1e-6) { ring.splice(a, 1); again = true; break; }
      }
    }
    faces.push({ n, id: ring, p: ring.map((m) => pts[m]) });
  }
  return faces;
}

// 平面多邊形往內縮 d（逆時針、法線 n）；縮到翻面就回傳 null
export function inset(P, n, d) {
  const out = [], K = P.length;
  for (let i = 0; i < K; i++) {
    const a = P[(i + K - 1) % K], b = P[i], c = P[(i + 1) % K], e0 = unit(sub(b, a)), e1 = unit(sub(c, b));
    const m0 = cross(n, e0), m1 = cross(n, e1), k = 1 + dot(m0, m1);
    if (k < 0.12) return null;
    out.push(add(b, add(m0, m1), d / k));
  }
  for (let i = 0; i < K; i++) if (dot(sub(out[(i + 1) % K], out[i]), sub(P[(i + 1) % K], P[i])) <= 0) return null;
  return out;
}
function area(P, n) { let s = [0, 0, 0]; for (let i = 1; i < P.length - 1; i++) s = add(s, cross(sub(P[i], P[0]), sub(P[i + 1], P[0])), 0.5); return dot(s, n); }

class Tris {
  constructor() { this.p = []; this.n = []; this.e = []; }
  tri(a, b, c, n, e) { this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); this.e.push(e, e, e); }
  // 各角各自的法線：倒角看起來是圓的
  soft(P, N, e) {
    for (let i = 1; i < P.length - 1; i++) {
      let a = i, b = i + 1; if (dot(cross(sub(P[a], P[0]), sub(P[b], P[0])), add(add(N[0], N[a]), N[b])) < 0) [a, b] = [b, a];   // 窄邊摺過頭時轉正，不留破口
      this.p.push(...P[0], ...P[a], ...P[b]); this.n.push(...N[0], ...N[a], ...N[b]); this.e.push(e, e, e);
    }
  }
  poly(P, n, e = 0) { for (let i = 1; i < P.length - 1; i++) this.tri(P[0], P[i], P[i + 1], n, e); }
  quad(a, b, c, d, e = 0) { const n = unit(cross(sub(c, a), sub(d, b))); this.tri(a, b, c, n, e); this.tri(a, c, d, n, e); }
  get empty() { return !this.p.length; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.userData.edge = new Float32Array(this.e);
    return g;
  }
}

// 一塊裝甲。bevel＝倒角寬；panel＝面積大於這個值的面才做蓋板（0＝都不做）；gap＝蓋板離邊多遠；
// lift＝蓋板比底面高多少；bolts＝蓋板四角釘螺栓；skip(n, 中心)＝true 的面不做蓋板（貼著機身、看不到的面）；round＝倒角用漸變法線，看起來是圓邊
// 回傳 { body, groove, lid, bolt, faces }：四個幾何（沒有就是 null），分別上不同的漆；faces 供貼發光條
export function chunk(pts, { bevel = 0.07, panel = 1.1, gap = 0.16, lift = 0.035, line = 0.05, bolts = true, skip = null, round = false } = {}) {
  const F = hullFaces(pts), body = new Tris(), groove = new Tris(), lid = new Tris(), bolt = new Tris(), at = new Map(), corner = new Map();
  for (const f of F) {
    f.area = area(f.p, f.n);
    f.c = f.p.reduce((a, p) => add(a, p, 1 / f.p.length), [0, 0, 0]);
    let d = bevel;
    while (!(f.q = inset(f.p, f.n, d)) && d > 1e-4) d *= 0.5;
    f.q ||= f.p.map((p) => mix(p, f.c, 0.02));
    f.id.forEach((v, i) => {
      at.set(v + '>' + f.id[(i + 1) % f.id.length], [f.q[i], f.q[(i + 1) % f.id.length]]);
      if (!corner.has(v)) corner.set(v, []);
      corner.get(v).push([f, f.q[i]]);
    });
  }
  // 稜線：兩個相鄰面縮進去的邊接成一條倒角
  for (const f of F) f.id.forEach((v, i) => {
    const w = f.id[(i + 1) % f.id.length];
    if (v > w) return;
    const a = at.get(v + '>' + w), b = at.get(w + '>' + v);
    if (!a || !b) return;
    if (round) { const g = F.find((q) => q !== f && q.id.includes(v) && q.id.includes(w)), m = g?.n || f.n; body.soft([a[1], a[0], b[1], b[0]], [f.n, f.n, m, m], .6); }
    else body.quad(a[1], a[0], b[1], b[0], 1);
  });
  // 角：把同一個角上各面的內縮點圍成一小片
  for (const [v, list] of corner) {
    if (list.length < 3) continue;
    const n = unit(list.reduce((a, [f]) => add(a, f.n), [0, 0, 0])), o = pts[v], u = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), w = cross(n, u);
    const ring = list.map(([f, q]) => { const r = sub(q, o); return [Math.atan2(dot(r, w), dot(r, u)), q, f.n]; }).sort((a, b) => a[0] - b[0]);
    if (round) body.soft(ring.map((a) => a[1]), ring.map((a) => a[2]), .8); else body.poly(ring.map((a) => a[1]), n, 1);
  }
  for (const f of F) {
    let P = null, Q = null, R = null;
    if (panel && f.area > panel && !skip?.(f.n, f.c)) {
      P = inset(f.q, f.n, gap); Q = P && inset(P, f.n, line); R = Q && inset(Q, f.n, Math.max(0.02, lift * 0.9));
      if (!R || area(R, f.n) < panel * 0.22) P = null;
    }
    if (!P) { body.poly(f.q, f.n); continue; }
    // 底面外框、凹縫、墊高的蓋板
    const K = P.length, deep = (p) => add(p, f.n, -line * 0.8), up = (p) => add(p, f.n, lift);
    for (let i = 0; i < K; i++) {
      const j = (i + 1) % K;
      const a = f.q[i], b = f.q[j], c = P[j], d = P[i];
      body.tri(a, b, c, f.n, 0); body.tri(a, c, d, f.n, 0);
      groove.quad(P[i], P[j], deep(P[j]), deep(P[i])); groove.quad(deep(P[i]), deep(P[j]), deep(Q[j]), deep(Q[i]));
      lid.quad(deep(Q[i]), deep(Q[j]), Q[j], Q[i], 0); lid.quad(Q[i], Q[j], up(R[j]), up(R[i]), 1);
    }
    lid.poly(R.map(up), f.n);
    f.lid = R.map(up);
    if (bolts) for (let i = 0; i < K; i++) {
      const o = mix(f.lid[i], f.c, Math.min(0.3, 0.2 / Math.max(0.3, Math.hypot(...sub(f.lid[i], f.c))))), u = unit(sub(f.lid[(i + 1) % K], f.lid[i])), v = cross(f.n, u), r = 0.052, h = 0.028;
      const hex = Array.from({ length: 6 }, (_, k) => add(add(o, u, Math.cos(k * Math.PI / 3) * r), v, Math.sin(k * Math.PI / 3) * r)), top = hex.map((p) => add(p, f.n, h));
      bolt.poly(top, f.n, 1);
      for (let k = 0; k < 6; k++) bolt.quad(hex[k], hex[(k + 1) % 6], top[(k + 1) % 6], top[k], 0);
    }
  }
  const out = (t) => (t.empty ? null : t.geometry());
  return { body: out(body), groove: out(groove), lid: out(lid), bolt: out(bolt), faces: F };
}

// 沿著面上一條折線貼的發光條：浮出 off，寬 w。points 是立體座標，n 是該面的法線
export function strip(points, n, w = 0.09, off = 0.02) {
  const t = new Tris();
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1], s = unit(cross(n, sub(b, a))), up = (p, k, h) => add(add(p, s, k * w / 2), n, h);
    t.quad(up(a, -1, 0), up(b, -1, 0), up(b, -0.7, off), up(a, -0.7, off)); t.quad(up(a, -0.7, off), up(b, -0.7, off), up(b, 0.7, off), up(a, 0.7, off)); t.quad(up(a, 0.7, off), up(b, 0.7, off), up(b, 1, 0), up(a, 1, 0));
  }
  return t.geometry();
}

// 找朝向 dir 的那個面（貼燈條、噴字用）
export function facing(faces, dir) { const d = unit(dir); return faces.reduce((a, f) => (dot(f.n, d) > dot(a.n, d) ? f : a)); }

// 噴口：外罩花瓣（一片片可看到縫）、內壁加強環、喉部、中心渦輪錐。軸沿 -Y 開口。回傳各部分幾何，依材質分開
export function nozzle(r, len, { petals = 12, flare = 1.18, ring = 3 } = {}) {
  const outer = new Tris(), inner = new Tris(), hub = new Tris(), P = (a, rr, y) => [Math.cos(a) * rr, y, Math.sin(a) * rr];
  // 兩層花瓣：外層短、內層長，錯開半片
  for (const [k0, y0, y1, r0, r1, t, out] of [[0, 0, -len * 0.62, r * 0.98, r * flare, 0.07 * r, true], [0.5, -len * 0.42, -len, r * 0.98, r * flare * 0.97, 0.05 * r, false]]) for (let k = 0; k < petals; k++) {
    const s = Math.PI * 2 / petals, a = (k + k0 + 0.055) * s, b = (k + k0 + 0.945) * s, m = (a + b) / 2;
    const O = [P(a, r0, y0), P(m, r0 * 1.02, y0), P(b, r0, y0), P(b, r1, y1), P(m, r1 * 1.025, y1 * 1.015), P(a, r1, y1)], I = O.map(([x, y, z]) => { const q = Math.hypot(x, z), c = (q - t) / q; return [x * c, y, z * c]; });
    outer.quad(O[0], O[1], O[4], O[5], 0); outer.quad(O[1], O[2], O[3], O[4], 0);
    inner.quad(I[1], I[0], I[5], I[4], 0); inner.quad(I[2], I[1], I[4], I[3], 0);
    outer.quad(O[5], O[4], I[4], I[5], 1); outer.quad(O[4], O[3], I[3], I[4], 1); outer.quad(O[0], O[5], I[5], I[0], 1); outer.quad(O[3], O[2], I[2], I[3], 1);
    // 花瓣背上的撐桿
    if (out) { const w = 0.16 * s, h = r * 0.1, A = P(m - w, r0 * 1.02, y0), B = P(m + w, r0 * 1.02, y0), C = P(m + w * 0.7, r1 * 1.02, y1 * 0.8), D = P(m - w * 0.7, r1 * 1.02, y1 * 0.8), T = (p, e) => { const q = Math.hypot(p[0], p[2]); return [p[0] * (q + e) / q, p[1], p[2] * (q + e) / q]; };
      const a2 = T(A, h), b2 = T(B, h), c2 = T(C, h * 0.3), d2 = T(D, h * 0.3); outer.quad(a2, b2, c2, d2, 1); outer.quad(A, a2, d2, D, 0.4); outer.quad(b2, B, C, c2, 0.4); outer.quad(D, d2, c2, C, 1); }
  }
  // 內壁：往喉部收，幾圈隔熱環
  const seg = petals * 2, wall = [[r * 0.93, -len * 0.55], [r * 0.9, -len * 0.3], [r * 0.72, -len * 0.05], [r * 0.6, len * 0.12]];
  for (let j = 0; j < wall.length - 1; j++) for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, b = (k + 1) / seg * Math.PI * 2, [ra, ya] = wall[j], [rb, yb] = wall[j + 1]; inner.quad(P(a, ra, ya), P(b, ra, ya), P(b, rb, yb), P(a, rb, yb), 0); }
  for (let i = 0; i < ring; i++) for (let k = 0; k < seg; k++) { const y = -len * (0.08 + i * 0.15), rr = r * (0.76 + i * 0.05), a = k / seg * Math.PI * 2, b = (k + 1) / seg * Math.PI * 2, q = rr - r * 0.07, h = len * 0.03; hub.quad(P(a, rr, y - h), P(b, rr, y - h), P(b, q, y), P(a, q, y), 1); hub.quad(P(a, q, y), P(b, q, y), P(b, rr, y + h), P(a, rr, y + h), 1); }
  // 中心錐與導流葉片
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, b = (k + 1) / 12 * Math.PI * 2, y = len * 0.1; hub.tri(P(b, r * 0.24, y), P(a, r * 0.24, y), [0, -len * 0.34, 0], unit(cross(sub(P(a, r * 0.24, y), P(b, r * 0.24, y)), sub([0, -len * 0.34, 0], P(b, r * 0.24, y)))), 0); }
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, c = a + 0.16, y = len * 0.08; hub.quad(P(a, r * 0.2, y), P(a, r * 0.62, y), P(c, r * 0.62, y - len * 0.14), P(c, r * 0.2, y - len * 0.14), 0.5); hub.quad(P(c, r * 0.2, y - len * 0.14), P(c, r * 0.62, y - len * 0.14), P(a, r * 0.62, y), P(a, r * 0.2, y), 0.5); }
  return { outer: outer.geometry(), inner: inner.geometry(), hub: hub.geometry() };
}

// 主推進器用的大噴嘴：厚實的收放葉片一片疊一片，不留縫；開口內緣一圈冷光。shellG＝機匣、leaf＝葉片、dark＝內壁、glow＝光圈
export function bell(r, len, leaves = 10) {
  const body = new Tris(), leaf = new Tris(), dark = new Tris(), glow = new Tris(), P = (a, rr, y) => [Math.cos(a) * rr, y, Math.sin(a) * rr], seg = leaves * 3, W = Math.PI * 2 / seg;
  const turn = (T, prof, e = 0) => { for (let j = 0; j < prof.length - 1; j++) for (let k = 0; k < seg; k++) { const a = k * W, b = a + W, [ra, ya] = prof[j], [rb, yb] = prof[j + 1], q = [P(a, ra, ya), P(b, ra, ya), P(b, rb, yb), P(a, rb, yb)]; T.quad(...q, e); } };
  turn(body, [[r * .8, len * .1], [r * .98, 0], [r * 1.04, -len * .08], [r * 1.04, -len * .2], [r * .97, -len * .24], [r * .97, -len * .3], [r * 1.05, -len * .34], [r * 1.05, -len * .42]], .25);
  const s = Math.PI * 2 / leaves;
  for (let k = 0; k < leaves; k++) {
    const lift = k % 2 ? .035 * r : 0, half = s * (k % 2 ? .53 : .5), m = k * s, at = (u, rr, y) => P(m + u * half, rr + lift, y);
    // [沿長度, 半徑, 寬度比, 中央凸起]
    const rows = [[-.36, 1.06, 1, 0], [-.42, 1.13, 1, .035], [-.72, 1.1, .99, .035], [-.94, .99, .95, .02], [-1.02, .95, .8, 0]];
    for (let j = 0; j < rows.length - 1; j++) { const [ya, ra, wa, ha] = rows[j], [yb, rb, wb, hb] = rows[j + 1], us = [-1, -.62, .62, 1];
      for (let i = 0; i < 3; i++) { const h = (u, q) => (Math.abs(u) < .9 ? q * r : 0); leaf.quad(at(us[i] * wa, ra * r + h(us[i], ha), ya * len), at(us[i + 1] * wa, ra * r + h(us[i + 1], ha), ya * len), at(us[i + 1] * wb, rb * r + h(us[i + 1], hb), yb * len), at(us[i] * wb, rb * r + h(us[i], hb), yb * len), i === 1 ? 0 : .5); }
      for (const u of [-1, 1]) { const q = [at(u * wa, ra * r, ya * len), at(u * wb, rb * r, yb * len), at(u * wb, rb * r - .1 * r, yb * len), at(u * wa, ra * r - .1 * r, ya * len)]; leaf.quad(...(u > 0 ? q.reverse() : q), .3); } }
    const [ye, re, we] = rows[4]; leaf.quad(at(-we, re * r, ye * len), at(we, re * r, ye * len), at(we, re * r - .1 * r, ye * len), at(-we, re * r - .1 * r, ye * len), 1);
  }
  turn(dark, [[r * .86, -len * .98], [r * .92, -len * .7], [r * .86, -len * .4], [r * .66, -len * .12], [r * .55, len * .02]]);
  turn(glow, [[r * .865, -len * .86], [r * .9, -len * .8]]); turn(glow, [[r * .8, -len * .34], [r * .74, -len * .27]]);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, c = a + .2, y = -len * .02, q = [P(a, r * .16, y), P(a, r * .6, y), P(c, r * .6, y - len * .12), P(c, r * .16, y - len * .12)]; dark.quad(...q, .5); dark.quad(...[...q].reverse(), .5); }
  return { body: body.geometry(), leaf: leaf.geometry(), dark: dark.geometry(), glow: glow.geometry() };
}

// 截面：高度 y 上的切角長方形（八點；c＝0 時四點），兩三個截面接起來就是一塊裝甲
export function sec(y, x0, x1, z0, z1, c = 0) {
  return c ? [[x0, y, z0 + c], [x0, y, z1 - c], [x1, y, z0 + c], [x1, y, z1 - c], [x0 + c, y, z0], [x1 - c, y, z0], [x0 + c, y, z1], [x1 - c, y, z1]]
    : [[x0, y, z0], [x0, y, z1], [x1, y, z0], [x1, y, z1]];
}
export const flip = (sx, pts) => pts.map(([x, y, z]) => [x * sx, y, z]);
// 側面外殼：外框 [[z,y]…] 在 x0，往外到 x1 時以重心縮成 k 倍
export function shell(outline, x0, x1, k = 0.62) {
  const c = outline.reduce((a, [z, y]) => [a[0] + z / outline.length, a[1] + y / outline.length], [0, 0]);
  return outline.flatMap(([z, y]) => [[x0, y, z], [x1, c[1] + (y - c[1]) * k, c[0] + (z - c[0]) * k]]);
}
// 正面外殼：外框 [[x,y]…] 在 z0，往前到 z1 時縮成 k 倍
export function front(outline, z0, z1, k = 0.72) { return shell(outline.map(([x, y]) => [x, y]), z0, z1, k).map(([a, y, b]) => [b, y, a]); }

// 沿著凸塊表面走的線：路徑點沿 dir 往外投到表面，跨過稜線時自動轉折
export function trace(faces, path, dir, { w = 0.1, off = 0.03, step = 0.22 } = {}) {
  const d = unit(dir), cast = (p) => { let t = Infinity, n = d; for (const f of faces) { const k = dot(f.n, d); if (k < 1e-3) continue; const s = dot(f.n, sub(f.lid ? f.lid[0] : f.q[0], p)) / k; if (s < t) { t = s; n = f.n; } } return [add(p, d, t), n]; };
  const pts = [];
  for (let i = 0; i < path.length - 1; i++) { const L = Math.hypot(...sub(path[i + 1], path[i])), n = Math.max(1, Math.ceil(L / step)); for (let k = 0; k < n; k++) pts.push(cast(mix(path[i], path[i + 1], k / n))); }
  pts.push(cast(path[path.length - 1]));
  const t = new Tris(), rail = pts.map(([p, n], i) => {
    const a = pts[Math.max(0, i - 1)][0], b = pts[Math.min(pts.length - 1, i + 1)][0], s = unit(cross(n, sub(b, a)));
    return [-1, -0.7, 0.7, 1].map((k, j) => add(add(p, s, k * w / 2), n, j === 0 || j === 3 ? -0.01 : off));
  });
  for (let i = 0; i < rail.length - 1; i++) for (let j = 0; j < 3; j++) t.quad(rail[i][j], rail[i + 1][j], rail[i + 1][j + 1], rail[i][j + 1], 0);
  return t.geometry();
}
