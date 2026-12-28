// 大樓斷裂：被打垮的樓沿中彈的高度裂開，上半截繞著斷口倒下去、落地摔成幾塊，下半截接著垮成斷壁
//   倒的那一刻才把那棟樓的三角形切成幾塊（切口參差、看得到樓板、柱子、鋼筋），原本合併網格裡的那段藏到地下
//   矮胖的樓不會整棟倒，改成裂成幾塊、從中彈那一側開始往下垮。倒完烘成一份靜態殘骸，太多就收掉最舊的
import * as THREE from 'three';

export const FRACTURE = {
  g: 26, slim: .62, minTop: 17,        // slim＝上半截至少要有「深度 × slim」高才會倒；minTop＝矮於這個高度只會垮
  cell: 2.6, amp: 1.7, floor: 3.6,     // 切口鋸齒的格距與起伏、樓層高（公尺）
  release: .98, keep: 5, wrecks: 7, chain: 2,   // 倒到幾弧度脫離斷口、塊體落地後露出多高、最多留幾棟殘骸、骨牌最多連幾棟
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a);
const hash = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = V3(), _w = V3(), _n = V3(), UP = V3(0, 1, 0);

// 切面：沿 axis 在 c 附近的鋸齒面。另外兩軸各一條折線相加，所以每一格都是平面，切出來沒有縫
export function crack(axis, c, amp, seed, cell = FRACTURE.cell) {
  const [b, d] = [[1, 2], [0, 2], [0, 1]][axis];
  const line = (t, s) => { const u = t / cell, i = Math.floor(u), f = u - i, k = hash(i, s) * 2 - 1; return k + (hash(i + 1, s) * 2 - 1 - k) * f; };
  return { axis, b, d, c, amp, cell, at: (p, q) => c + amp * .5 * (line(p, seed) + line(q, seed + 9.7)) };
}
// 多邊形依函數正負分成兩半；頂點是整列屬性，切點照比例內插
function halve(poly, f) {
  const lo = [], hi = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], fa = f(a), fb = f(b);
    if (fa <= 0) lo.push(a); if (fa >= 0) hi.push(a);
    if (fa < 0 && fb > 0 || fa > 0 && fb < 0) { const t = fa / (fa - fb), v = a.map((x, k) => x + (b[k] - x) * t); lo.push(v); hi.push(v); }
  }
  return [lo.length > 2 ? lo : null, hi.length > 2 ? hi : null];
}
// tris＝[頂點, 頂點, 頂點, …]，每個頂點前三個數是位置。回傳 [切面以下, 切面以上]
export function slice(tris, K) {
  const lo = [], hi = [], { axis, b, d, c, amp, cell } = K, fan = (out, p) => { for (let i = 2; i < p.length; i++) out.push(p[0], p[i - 1], p[i]); };
  for (let i = 0; i < tris.length; i += 3) {
    const t = [tris[i], tris[i + 1], tris[i + 2]], v = t.map((p) => p[axis]), mn = Math.min(...v), mx = Math.max(...v);
    if (mx <= c - amp) { lo.push(...t); continue; }
    if (mn >= c + amp) { hi.push(...t); continue; }
    // 先切出靠近切面的那一帶，只有這一帶要照格子細分
    let [under, mid] = halve(t, (p) => p[axis] - (c - amp)), over = null;
    if (under) fan(lo, under);
    if (mid) [mid, over] = halve(mid, (p) => p[axis] - (c + amp));
    if (over) fan(hi, over);
    let list = mid ? [mid] : [];
    for (const g of [b, d]) {
      const next = [];
      for (let p of list) {
        const x = p.map((q) => q[g]), a = Math.floor(Math.min(...x) / cell) + 1, z = Math.ceil(Math.max(...x) / cell) - 1;
        for (let k = a; k <= z && p; k++) { let l; [l, p] = halve(p, (q) => q[g] - k * cell); if (l) next.push(l); }
        if (p) next.push(p);
      }
      list = next;
    }
    for (const p of list) { const [l, h] = halve(p, (q) => q[axis] - K.at(q[b], q[d])); if (l) fan(lo, l); if (h) fan(hi, h); }
  }
  return [lo, hi];
}

// ---- 斷面：樓板、柱子、隔間、鋼筋。寫進屋頂那份材質（清水模、金屬都有）
const RAW = [.47, .45, .41, 0, 1], SLAB = [.40, .385, .35, 0, 1], DARK = [.13, .122, .11, 0, 1], BAR = [.20, .12, .075, 0, 2];
function kit(out, names, sizes) {
  const put = (p, n, col) => {
    const v = [], ax = Math.abs(n[1]) > .5 ? [0, 2] : Math.abs(n[0]) > .5 ? [2, 1] : [0, 1];
    names.forEach((k, i) => {
      if (k === 'position') v.push(...p); else if (k === 'normal') v.push(...n);
      else if (k === 'uv') v.push(p[ax[0]] / 4, p[ax[1]] / 4); else if (k === 'color') v.push(col[0], col[1], col[2]);
      else if (k === 'surface') v.push(col[4]); else for (let j = 0; j < sizes[i]; j++) v.push(0);
    });
    return v;
  };
  // 四邊形：法線給定，繞序自動對齊
  const quad = (a, b, c, d, n, col) => {
    _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(_w.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
    if (_v.x * n[0] + _v.y * n[1] + _v.z * n[2] < 0) [b, d] = [d, b];
    const [A, B, C, D] = [a, b, c, d].map((p) => put(p, n, col)); out.push(A, B, C, A, C, D);
  };
  const box = (lo, hi, col) => {
    for (let a = 0; a < 3; a++) for (const s of [0, 1]) {
      const [b, d] = [[1, 2], [0, 2], [0, 1]][a], P = (u, v) => { const p = [0, 0, 0]; p[a] = s ? hi[a] : lo[a]; p[b] = u ? hi[b] : lo[b]; p[d] = v ? hi[d] : lo[d]; return p; }, n = [0, 0, 0];
      n[a] = s ? 1 : -1; quad(P(0, 0), P(1, 0), P(1, 1), P(0, 1), n, col);
    }
  };
  // 一根歪掉的細桿：三個側面
  const rod = (p, q, r, col) => {
    const d = V3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), u = V3(d.y + .3, d.z, d.x - .2).cross(d).normalize(), w = u.clone().cross(d);
    const at = (o, k) => { const c = Math.cos(k * 2.094) * r, s = Math.sin(k * 2.094) * r; return [o[0] + u.x * c + w.x * s, o[1] + u.y * c + w.y * s, o[2] + u.z * c + w.z * s]; };
    for (let k = 0; k < 3; k++) { const c = Math.cos((k + .5) * 2.094), s = Math.sin((k + .5) * 2.094); quad(at(p, k), at(p, k + 1), at(q, k + 1), at(q, k), [u.x * c + w.x * s, u.y * c + w.y * s, u.z * c + w.z * s], col); }
  };
  return { quad, box, rod };
}
// 水平斷口。s＝1 是留在地上的那一截（往上看得到樓面與斷牆），s＝−1 是掉下來那一截的底
function openFloor(k, K, R, s) {
  const yb = K.c - s * (K.amp + .25), T = .38, { x0, x1, z0, z1 } = R, n = [0, s, 0], c = K.cell;
  k.quad([x0 + T, yb, z0 + T], [x1 - T, yb, z0 + T], [x1 - T, yb, z1 - T], [x0 + T, yb, z1 - T], n, SLAB);
  const grid = (a, b) => { const g = [a]; for (let i = Math.floor(a / c) + 1; i * c < b - .05; i++) g.push(i * c); g.push(b); return g; };
  for (const [axis, fix, dir, a0, a1] of [[0, z0, 1, x0, x1], [0, z1, -1, x0, x1], [2, x0, 1, z0, z1], [2, x1, -1, z0, z1]]) {
    const G = grid(a0, a1), P = (a, y, d) => axis === 0 ? [a, y, fix + dir * d] : [fix + dir * d, y, a], H = (a) => axis === 0 ? K.at(a, fix) : K.at(fix, a);
    for (let i = 1; i < G.length; i++) {
      const [a, b] = [G[i - 1], G[i]], ha = H(a), hb = H(b);
      k.quad(P(a, yb, T), P(b, yb, T), P(b, hb, T), P(a, ha, T), axis === 0 ? [0, 0, dir] : [dir, 0, 0], RAW);
      k.quad(P(a, ha, 0), P(b, hb, 0), P(b, hb, T), P(a, ha, T), n, RAW);
      if (hash(i * 3.1 + fix, 5) < .5) { const m = a + (b - a) * hash(i, 7), h = H(m) - s * .1, l = rr(.6, 1.9); k.rod(P(m, h, T * .5), P(m + rr(-.7, .7), h + s * l, T * .5 + rr(-.6, .9)), .045, BAR); }
    }
  }
  // 斷掉的柱子與隔間牆
  const nx = Math.max(1, Math.round((x1 - x0) / 7.5)), nz = Math.max(1, Math.round((z1 - z0) / 7.5));
  for (let i = 1; i < nx; i++) for (let j = 1; j < nz; j++) {
    const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz, h = rr(.6, 3.2), y1 = yb + s * h;
    k.box([x - .35, Math.min(yb, y1), z - .35], [x + .35, Math.max(yb, y1), z + .35], RAW);
    for (const q of [-.2, .2]) k.rod([x + q, y1, z - q], [x + q + rr(-.6, .6), y1 + s * rr(.7, 1.6), z - q + rr(-.6, .6)], .05, BAR);
    if (Math.random() < .4) { const w = rr(2, 5), y2 = yb + s * rr(.8, 2.4); k.box([x, Math.min(yb, y2), z - .09], [Math.min(x1 - .5, x + w), Math.max(yb, y2), z + .09], RAW); }
  }
}
// 垂直斷口：像剖開的模型，每層樓板伸到裂縫邊，往裡是一間間暗掉的房間。s＝1 時實體在切面的負側
function openRooms(k, K, R0, s) {
  const R = { ...R0, y1: Math.min(R0.y1, R0.cap) };   // 斜屋頂、屋頂設備不長樓板
  const a = K.axis, h = a === 0 ? 2 : 0, H0 = h === 0 ? R.x0 : R.z0, H1 = h === 0 ? R.x1 : R.z1, F = FRACTURE.floor, deep = 4.6, back = K.c - s * (K.amp + deep);
  const P = (q, y, t) => a === 0 ? [q, y, t] : [t, y, q], n = [0, 0, 0]; n[a] = s;
  k.quad(P(back, R.y0, H0 + .3), P(back, R.y0, H1 - .3), P(back, R.y1, H1 - .3), P(back, R.y1, H0 + .3), n, DARK);
  const step = Math.min(6.5, Math.max(3.5, (H1 - H0) / 3)), slab = (t0, t1, y, e) => { const p = P(Math.min(back, e), y - .16, t0), q = P(Math.max(back, e), y + .16, t1); k.box(p.map((v, i) => Math.min(v, q[i])), p.map((v, i) => Math.max(v, q[i])), SLAB); };
  for (let y = Math.ceil((R.y0 + .4) / F) * F; y < R.y1 - .3; y += F) for (let t = H0 + .3; t < H1 - .4; t += step) {
    const t1 = Math.min(H1 - .3, t + step), e = K.at(...(a === 0 ? [y, t] : [t, y])) - s * rr(-.5, 1.8);
    slab(t, t1, y, e);
    if (Math.random() < .6) { const m = rr(t, t1), p = P(e, y, m), q = P(e + s * rr(.5, 1.5), y - rr(0, .8), m + rr(-.4, .4)); k.rod(p, q, .05, BAR); }
  }
  for (let t = H0 + step; t < H1 - 1; t += step) { const p = P(back, R.y0, t - .1), q = P(K.c - s * (K.amp + 1.4), R.y1, t + .1); k.box(p.map((v, i) => Math.min(v, q[i])), p.map((v, i) => Math.max(v, q[i])), RAW); }
}

export class Fracture {
  constructor(world) { this.world = world; this.live = []; this.wrecks = []; this.looks = new WeakMap(); }

  // 合併網格用哪份材質：找到畫這份幾何的網格，記起來
  look(geo) {
    if (!this.looks.has(geo)) this.world.scene.traverse((o) => { if (o.isMesh && o.geometry && !this.looks.has(o.geometry)) this.looks.set(o.geometry, o); });
    return this.looks.get(geo);
  }
  // 那棟樓的頂點攤平成一列一列；索引不是一格一格的四邊形就放棄（改用原本的下沉倒塌）
  read(b) {
    const parts = [];
    for (const g of b.seg) {
      if (!g.geo) return null;
      const mesh = this.look(g.geo), N = g.o.length / 3, A = g.geo.attributes, ix = g.geo.index?.array;
      if (!mesh || g.s % 4 || N % 4 || !ix || ix[g.s / 4 * 6 + 5] !== g.s + 3) return null;
      const names = Object.keys(A), sizes = names.map((k) => A[k].itemSize), at = names.indexOf('position');
      if (at) { names.splice(at, 1); names.unshift('position'); sizes.splice(at, 1); sizes.unshift(3); }
      const rows = Array.from({ length: N }, (_, i) => {
        const v = [];
        names.forEach((k, j) => { if (!j) v.push(g.o[i * 3], g.o[i * 3 + 1], g.o[i * 3 + 2]); else for (let c = 0; c < sizes[j]; c++) v.push(A[k].array[(g.s + i) * sizes[j] + c]); });
        return v;
      });
      const tris = [];
      for (let i = 0; i < N; i += 4) tris.push(rows[i], rows[i + 1], rows[i + 2], rows[i], rows[i + 2], rows[i + 3]);
      parts.push({ mesh, names, sizes, tris, concrete: names.includes('surface') && g.roof });
    }
    return parts.some((p) => p.concrete) ? parts : null;
  }

  // b＝剛被打垮的樓；dir＝往哪倒（±x、±z 的單位向量）
  begin(b, dir, { slow = 1 } = {}) {
    const parts = this.read(b); if (!parts) return null;
    const S = FRACTURE, w = b.wn[0], along = dir.x ? 0 : 2, depth = along ? b.d : b.w, wide = along ? b.w : b.d, seed = b.cx * .37 + b.cz * .11;
    const F = { b, dir, along, depth, wide, t: 0, th: 0, om: 0, chunks: [], hit: false, slow };
    const hit = clamp(w ? (w.y - b.gy) / b.top : .4, .2, .52), hF = Math.max(5, hit * b.top);
    F.topple = b.top >= S.minTop && b.top - hF >= depth * S.slim;
    const R = { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.gy, y1: b.gy + b.top, cap: b.top0 - .5 };
    let list = [{ R, parts, base: true }];
    const cut = (c, axis, at, amp) => {
      const K = crack(axis, at, amp, seed + at), lo = [], hi = [], key = 'xyz'[axis], A = { ...c.R, [key + '1']: at }, B = { ...c.R, [key + '0']: at };
      for (const p of c.parts) {
        const [l, h] = slice(p.tris, K);
        if (p.concrete) for (const [out, r, s] of [[l, A, 1], [h, B, -1]]) (axis === 1 ? openFloor : openRooms)(kit(out, p.names, p.sizes), K, r, s);
        lo.push({ ...p, tris: l }); hi.push({ ...p, tris: h });
      }
      return [{ ...c, R: A, parts: lo }, { ...c, R: B, parts: hi }];
    };
    if (F.topple) {
      const [low, high] = cut(list[0], 1, b.gy + hF, S.amp); high.base = false;
      const L = b.top - hF, n = L > 46 ? 3 : L > 20 ? 2 : 1; let rest = high; list = [low];
      for (let i = 1; i < n; i++) { const [a, z] = cut(rest, 1, b.gy + hF + L * i / n + rr(-1.5, 1.5), S.amp); list.push(a); rest = z; }
      list.push(rest);
      if (wide > 24) { const i = list.length - 1; list.splice(i, 1, ...cut(rest, along ? 0 : 2, (along ? b.cx : b.cz) + rr(-3, 3), S.amp)); }
      F.pivot = V3(b.cx + dir.x * b.w * .5, b.gy + hF, b.cz + dir.z * b.d * .5); F.L = L; F.hF = hF;
      F.k = Math.max(1.5 * S.g / L, 1.15); F.om = .13 * Math.sqrt(F.k);
      F.axis = V3(dir.z, 0, -dir.x);
    } else {
      // 矮胖：沿長邊裂成幾塊，再把高的那幾塊攔腰切一刀
      const la = b.w > b.d ? 0 : 2, len = Math.max(b.w, b.d), n = len > 34 ? 3 : 2, lo = la ? b.z0 : b.x0;
      for (let i = 1; i < n; i++) list.push(...cut(list.pop(), la, lo + len * i / n + rr(-2, 2), S.amp));
      if (b.top > 15) list = list.flatMap((c, i) => i % 2 ? [c] : cut(c, 1, b.gy + b.top * rr(.4, .6), S.amp));
      const from = w || { x: b.cx, z: b.cz };
      for (const c of list) c.wait = .1 + .016 * Math.hypot((c.R.x0 + c.R.x1) / 2 - from.x, (c.R.z0 + c.R.z1) / 2 - from.z) + (c.R.y0 > b.gy + 1 ? 0 : .22);
    }
    for (const c of list) F.chunks.push(this.solid(c, b));
    this.live.push(F); b.frac = F;
    return F;
  }
  // 三角形列表 → 網格；原點放在塊體中心，之後只動網格矩陣
  solid(c, b) {
    const { R } = c, o = V3((R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2, (R.z0 + R.z1) / 2), root = new THREE.Group();
    for (const p of c.parts) {
      if (!p.tris.length) continue;
      const g = new THREE.BufferGeometry(); let off = 0;
      p.names.forEach((k, j) => {
        const n = p.sizes[j], a = new Float32Array(p.tris.length * n);
        for (let i = 0; i < p.tris.length; i++) for (let q = 0; q < n; q++) a[i * n + q] = p.tris[i][off + q] - (j ? 0 : q === 0 ? o.x : q === 1 ? o.y : o.z);
        g.setAttribute(k, new THREE.BufferAttribute(a, n)); off += n;
      });
      const m = new THREE.Mesh(g, p.mesh.material); m.castShadow = p.mesh.castShadow; m.receiveShadow = true; m.frustumCulled = false; root.add(m);
    }
    root.position.copy(o); this.world.scene.add(root);
    return { root, o, base: !!c.base, wait: c.wait || 0, half: [(R.x1 - R.x0) / 2, (R.y1 - R.y0) / 2, (R.z1 - R.z0) / 2], v: V3(), w: V3(), free: false, down: false, still: false, on: null, keep: FRACTURE.keep * rr(.55, 1.15), b };
  }

  // 塊體朝上的半高（轉過之後）
  reach(c) { const e = _m.makeRotationFromQuaternion(c.root.quaternion).elements; return Math.abs(e[1]) * c.half[0] + Math.abs(e[5]) * c.half[1] + Math.abs(e[9]) * c.half[2]; }
  // 塊體正下方是什麼：別棟樓的屋頂或地面
  under(c, b) {
    const W = this.world, p = c.root.position; let y = W.height(p.x, p.z), on = null;
    for (const x of W.nearBoxes(p.x, p.z, 1, [])) {
      if (x === b.box || x.bld === b || x.top <= y || p.x < x.x0 || p.x > x.x1 || p.z < x.z0 || p.z > x.z1 || x.top > p.y + c.half[1]) continue;
      y = x.top; on = x.bld?.st === 0 ? x.bld : null;
    }
    c.on = on; return y;
  }

  update(dt, on) {
    if (!dt) return;
    for (let i = this.live.length - 1; i >= 0; i--) if (this.step(this.live[i], dt, on)) this.live.splice(i, 1);
    // 壓在別棟樓頂的殘塊：那棟也垮了就跟著掉
    for (const F of this.wrecks) if (!F.baked && F.chunks.some((c) => c.on && c.on.st !== 0)) { for (const c of F.chunks) if (c.on && c.on.st !== 0) { c.on = null; c.still = c.down = false; c.free = true; c.v.set(0, -2, 0); } F.again = true; }
    for (const F of this.wrecks) if (F.again && this.move(F, dt, on)) { F.again = false; this.bake(F); }
  }
  // 回傳 true＝全部停住
  step(F, dt, on) {
    const { b } = F; F.t += dt;
    if (F.topple && !F.hit) {
      F.om += F.k * Math.sin(Math.max(.03, F.th)) * dt; F.th += F.om * dt;
      const y = F.pivot.y - 2.6 * F.th, q = _q.setFromAxisAngle(F.axis, F.th), jit = Math.max(0, .35 - F.th) * .35;
      for (const c of F.chunks) if (!c.base) {
        c.root.quaternion.copy(q);
        c.root.position.copy(c.o).sub(F.pivot).applyQuaternion(q).add(F.pivot); c.root.position.y += y - F.pivot.y;
        c.root.position.x += jit * Math.sin(F.t * 47); c.root.position.z += jit * Math.sin(F.t * 41 + 1);
      }
      const touch = F.th > .25 && this.touch(F, q, y);
      if (touch || F.th >= FRACTURE.release) {
        F.hit = true; F.land = 0;
        for (const c of F.chunks) if (!c.base) {
          c.free = true; c.w.copy(F.axis).multiplyScalar(F.om * rr(.55, .95));
          c.v.crossVectors(_v.copy(F.axis).multiplyScalar(F.om), _w.copy(c.root.position).sub(F.pivot)).add(_v.set(rr(-2, 2), 0, rr(-2, 2)));
          c.w.add(_v.set(rr(-.25, .25), rr(-.2, .2), rr(-.25, .25)));
        }
        if (touch) on.bump?.(F, touch);
      } else on.lean?.(F, dt);
      const base = F.chunks[0]; base.root.position.set(base.o.x + jit * .5 * Math.sin(F.t * 43), base.o.y, base.o.z + jit * .5 * Math.sin(F.t * 39));
      return false;
    }
    if (F.topple && !F.crumbled) { const c = F.chunks[0]; c.wait -= dt; if (c.wait <= -.25) { F.crumbled = true; c.free = true; c.w.set(rr(-.05, .05), 0, rr(-.05, .05)); } }
    if (!F.topple) for (const c of F.chunks) if (!c.free && (c.wait -= dt) <= 0) {
      const n = _n.set(c.o.x - b.cx, 0, c.o.z - b.cz); if (n.lengthSq() > 1) n.normalize();
      c.free = true; c.v.set(n.x * 2, 0, n.z * 2); c.w.set(n.z, 0, -n.x).multiplyScalar(rr(.1, .3)); on.crack?.(F, c);
    }
    const done = this.move(F, dt, on);
    if (done && F.t > .8) { this.settle(F); return true; }
    return false;
  }
  move(F, dt, on) {
    let still = true;
    for (const c of F.chunks) {
      if (c.still) continue;
      if (!c.free) { still = false; continue; }
      const p = c.root.position, h = this.reach(c), y = this.under(c, F.b);
      c.v.y -= FRACTURE.g * dt;
      if (p.y - h < y + .1) {
        // 著地：往下擠碎，越接近最後高度越慢；轉動和滑動很快停下來
        const left = p.y + h - y - (c.base ? 1.2 + F.b.hM * .55 : c.keep);
        if (!c.down) { c.down = true; on.land?.(F, c, y, Math.abs(c.v.y)); }
        c.v.y = Math.max(c.v.y, -Math.min(34, 2.2 + left * 2.9));
        const k = Math.exp(-3.4 * dt); c.v.x *= k; c.v.z *= k; c.w.multiplyScalar(Math.exp(-2.1 * dt));
        if (left <= .05) { c.still = true; c.v.set(0, 0, 0); on.rest?.(F, c, y); continue; }
      }
      still = false;
      p.addScaledVector(c.v, dt);
      const a = c.w.length(); if (a > 1e-4) c.root.quaternion.premultiply(_q.setFromAxisAngle(_v.copy(c.w).divideScalar(a), a * dt));
    }
    return still;
  }
  // 上半截的前緣有沒有撞到別棟樓或地面
  touch(F, q, y) {
    const W = this.world, side = F.along ? [1, 0] : [0, 1];
    for (const f of [1, .72, .45]) for (const u of [-.35, .35]) {
      const p = _v.set(side[0] * F.wide * u, F.L * f, side[1] * F.wide * u).applyQuaternion(q).add(_w.set(F.pivot.x, y, F.pivot.z));
      if (p.y < W.height(p.x, p.z) + 1) return { p: p.clone(), bld: null };
      for (const x of W.nearBoxes(p.x, p.z, 1, [])) if (x !== F.b.box && x.bld !== F.b && x.top > p.y && p.x > x.x0 && p.x < x.x1 && p.z > x.z0 && p.z < x.z1) return { p: p.clone(), bld: x.bld?.st === 0 ? x.bld : null };
    }
    return null;
  }
  // 地上的壓痕：從斷口邊到最遠落點的一條帶子
  strip(F) { const a = F.pivot, r = F.L * .96; return { ax: a.x, az: a.z, bx: a.x + F.dir.x * r, bz: a.z + F.dir.z * r, r: F.wide * .5 + 3 }; }

  settle(F) {
    this.wrecks.push(F);
    if (!F.chunks.some((c) => c.on)) this.bake(F);
    while (this.wrecks.length > FRACTURE.wrecks) this.drop(this.wrecks.shift());
  }
  // 停住之後合成一份：同材質一個網格，埋在地下的三角形丟掉
  bake(F) {
    const by = new Map(), W = this.world;
    for (const c of F.chunks) {
      c.root.updateMatrixWorld(true); const y = W.height(c.root.position.x, c.root.position.z) - .6;
      for (const m of c.root.children) { if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push([m, y]); }
    }
    F.meshes = [];
    for (const [mat, list] of by) {
      const names = Object.keys(list[0][0].geometry.attributes), out = names.map(() => []), sizes = names.map((k) => list[0][0].geometry.attributes[k].itemSize);
      for (const [m, y] of list) {
        const A = m.geometry.attributes, P = A.position, nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), p = [V3(), V3(), V3()];
        for (let i = 0; i < P.count; i += 3) {
          for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(P, i + k).applyMatrix4(m.matrixWorld);
          if (p[0].y < y && p[1].y < y && p[2].y < y) continue;
          for (let k = 0; k < 3; k++) names.forEach((n, j) => {
            if (n === 'position') out[j].push(p[k].x, p[k].y, p[k].z);
            else if (n === 'normal') { _v.fromBufferAttribute(A.normal, i + k).applyMatrix3(nm).normalize(); out[j].push(_v.x, _v.y, _v.z); }
            else for (let q = 0; q < sizes[j]; q++) out[j].push(A[n].array[(i + k) * sizes[j] + q]);
          });
        }
      }
      if (!out[0].length) continue;
      const g = new THREE.BufferGeometry(); names.forEach((n, j) => g.setAttribute(n, new THREE.Float32BufferAttribute(out[j], sizes[j]))); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.name = '倒塌殘骸'; W.scene.add(mesh); F.meshes.push(mesh);
    }
    this.clear(F); F.baked = true;
  }
  clear(F) { for (const c of F.chunks) { c.root.removeFromParent(); for (const m of c.root.children) m.geometry.dispose(); c.root.clear(); } }
  drop(F) { this.clear(F); for (const m of F.meshes || []) { m.removeFromParent(); m.geometry.dispose(); } F.meshes = null; if (F.b.frac === F) F.b.frac = null; }
  reset() { for (const F of [...this.live, ...this.wrecks]) this.drop(F); this.live.length = this.wrecks.length = 0; }
}
