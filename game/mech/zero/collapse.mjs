// 步行的倒塌：爆炸把牆炸出參差的大洞（露出鋼筋）、天花板整片砸下來、外牆的磚石從頭上剝落
//   砸下來的石板有重量：落地揚塵、壓倒底下的敵人，留在地上。洞可以看穿、可以開槍，但鋼筋擋著人，關卡路線不變
import * as THREE from 'three';

export const COLLAPSE = { half: 1.15, tall: 2.15, holes: 14, slabs: 44, scars: 16, reach: 3.4, crush: 170 };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rr = (a, b) => a + Math.random() * (b - a);
const _v = V3(), _d = V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = V3(), _s = V3(1, 1, 1);

// 不規則的石板：外圈是折線，厚度帶斜邊；shade 讓斷面比表面亮（新斷開的混凝土）
export function plate(rand, r = .5, thick = .13, n = 8) {
  const ring = [], P = [], N = [], U = [], C = [];
  for (let i = 0; i < n; i++) { const a = (i + rand() * .7) / n * Math.PI * 2, q = r * (.62 + rand() * .5); ring.push([Math.cos(a) * q, Math.sin(a) * q * .8]); }
  const tri = (a, b, c, s) => {
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), l = Math.hypot(nx, ny, nz) || 1;
    for (const v of [a, b, c]) { P.push(...v); N.push(nx / l, ny / l, nz / l); U.push((v[0] + v[1]) / 3, (v[2] + v[1]) / 3); C.push(s, s, s); }
  };
  const h = thick / 2, top = [0, h, 0], low = [0, -h, 0];
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], k = 1 + (rand() - .3) * .16, A = [a[0], h, a[1]], B = [b[0], h, b[1]], D = [a[0] * k, -h, a[1] * k], E = [b[0] * k, -h, b[1] * k], s = .72 + rand() * .3;
    tri(top, B, A, .95); tri(low, D, E, .55); tri(A, B, E, s); tri(A, E, D, s);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, n1] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n1));
  return g;
}
// 剝落的淺坑：外緣是翹起的灰泥，往裡露出粗糙的底材；一圈一圈隨機起伏，沒有直邊
export function crater(rand, r) {
  const n = 30, rings = [[1, 1.2, .003], [.9, .66, .02], [.6, .42, .008], [.28, .34, .012]], P = [], N = [], U = [], C = [], L = [];
  let k = 1; const out = []; for (let i = 0; i < n; i++) { k += (rand() - .5) * .3; k += (1 - k) * .25; out.push(k * (.9 + .16 * Math.sin(i / n * 12.6 + 1))); }
  for (const [q, s, y] of rings) L.push(out.map((o, i) => { const a = (i + (rand() - .5) * .6) / n * 6.2832, d = r * q * (o * .7 + .3) * (.94 + rand() * .12); return [Math.cos(a) * d, y * (.4 + rand()), Math.sin(a) * d, s * (.8 + rand() * .4)]; }));
  const tri = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = (Math.hypot(...m) || 1) * (m[1] < 0 ? -1 : 1), T = m[1] < 0 ? [a, c, b] : [a, b, c]; for (const p of T) { P.push(p[0], p[1], p[2]); N.push(m[0] / l, m[1] / l, m[2] / l); U.push(p[0] / 1.4, p[2] / 1.4); C.push(p[3], p[3] * .97, p[3] * .92); } };
  for (let j = 0; j + 1 < L.length; j++) for (let i = 0; i < n; i++) { const i2 = (i + 1) % n; tri(L[j][i], L[j][i2], L[j + 1][i2]); tri(L[j][i], L[j + 1][i2], L[j + 1][i]); }
  const mid = [0, .006, 0, .3]; for (let i = 0; i < n; i++) tri(L[3][i], L[3][(i + 1) % n], mid);
  const g = new THREE.BufferGeometry();
  for (const [q, a, n1] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(q, new THREE.Float32BufferAttribute(a, n1));
  return g;
}
// 洞口的邊：沿著矩形四邊往內長出高低不一的殘牆，矩形就看不出來了。u＝沿牆、v＝高
export function teeth(rand, w, h, thick) {
  const P = [], N = [], U = [], C = [], t = thick / 2;
  const face = (q, n, s) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...q[i]); N.push(...n); U.push((q[i][0] + q[i][2]) / 3, (q[i][1] + q[i][2]) / 3); C.push(s, s, s); } };
  const side = (len, at, inward) => {   // at(u, d) → [x, y]：沿邊 u、往洞裡 d
    const n = Math.max(3, Math.round(len / .27)); let d0 = inward * (.3 + rand() * .7);
    for (let i = 0; i < n; i++) {
      const a = i / n * len, b = (i + 1) / n * len, d1 = i === n - 1 ? inward * (.3 + rand() * .7) : inward * (.12 + rand() * .95);
      const q = [at(a, 0), at(b, 0), at(b, d1), at(a, d0)], area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]), o = area > 0 ? q : [q[3], q[2], q[1], q[0]];
      const L = Math.hypot(b - a, d1 - d0) || 1, e = [at(a, d0), at(b, d1)], nx = -(e[1][1] - e[0][1]) / L, ny = (e[1][0] - e[0][0]) / L, mid = at((a + b) / 2, 0), dir = Math.sign(nx * ((e[0][0] + e[1][0]) / 2 - mid[0]) + ny * ((e[0][1] + e[1][1]) / 2 - mid[1])) || 1;
      face(o.map(([x, y]) => [x, y, t]), [0, 0, 1], .9); face([...o].reverse().map(([x, y]) => [x, y, -t]), [0, 0, -1], .9);
      const f = [[...e[0], t], [...e[1], t], [...e[1], -t], [...e[0], -t]]; face(f, [nx * dir, ny * dir, 0], .62 + rand() * .3); face([...f].reverse(), [nx * dir, ny * dir, 0], .62 + rand() * .3);
      d0 = d1;
    }
  };
  const f = Math.min(1, w / 2.2), g2 = Math.min(1, h / 2);
  side(w, (u, d) => [u - w / 2, d], .34 * g2); side(w, (u, d) => [u - w / 2, h - d], .46 * g2); side(h, (u, d) => [d - w / 2, u], .36 * f); side(h, (u, d) => [w / 2 - d, u], .36 * f);
  const g = new THREE.BufferGeometry();
  for (const [k, a, n1] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n1));
  return g;
}

export class Collapse {
  constructor({ G, mats, shake, onCrush }) {
    this.G = G; this.shake = shake; this.onCrush = onCrush; this.slabs = []; this.wait = []; this.marks = []; this.holes = 0; this.lastDust = 0;
    this.mat = mats.concrete; this.im = [];
    for (let k = 0; k < 3; k++) {
      const im = new THREE.InstancedMesh(plate(Math.random, .5, .15, 7 + k), this.mat, COLLAPSE.slabs); im.count = 0; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.noAO = true; G.scene.add(im); this.im.push(im);
    }
    this.steel = new THREE.MeshStandardMaterial({ color: 0x4a2f22, roughness: .85, metalness: .55 });
    this.pit = this.mat;   // 跟石板同一種混凝土，吃得到場景的間接光
    this.rod = new THREE.CylinderGeometry(.011, .011, 1, 5);
  }

  // 一根有點彎的鋼筋接到 list；a→b
  bar(list, a, b) {
    const n = 3, bend = V3(rr(-.05, .05), rr(-.05, .05), rr(-.05, .05)); let p = a.clone();
    for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n).addScaledVector(bend, Math.sin(i / n * Math.PI)); _d.subVectors(q, p); const L = _d.length(); list.push(new THREE.Matrix4().compose(p.clone().lerp(q, .5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), _d.divideScalar(L)), V3(1, L, 1))); p = q; }
  }
  rods(list) { const im = new THREE.InstancedMesh(this.rod, this.steel, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.userData.noAO = true; im.computeBoundingSphere(); return im; }

  // 牆洞的邊緣和鋼筋。o：axis 沿牆的軸、lo hi bottom top、mid 牆中心、thick、mat
  edge(o) {
    const w = o.hi - o.lo, h = o.top - o.bottom, big = w > 1.6, root = new THREE.Group(); if (w < .4 || h < .4) return;
    const rim = new THREE.Mesh(teeth(Math.random, w, h, o.thick), o.mat); rim.castShadow = rim.receiveShadow = true; root.add(rim);
    if (big && o.clear) {   // 打通的洞：鋼筋斷在邊上，往外彎
      const L = [];
      for (let x = -w / 2 + .2; x < w / 2; x += .3) this.bar(L, V3(x, h + .02, 0), V3(x + rr(-.12, .12), h - rr(.12, .5), rr(-.5, .1)));
      for (let y = .5; y < h - .3; y += .4) for (const e of [-1, 1]) this.bar(L, V3(e * w / 2, y, 0), V3(e * (w / 2 - rr(.1, .4)), y + rr(-.15, .1), rr(-.5, .1)));
      root.add(this.rods(L));
    } else if (big) {
      const L = []; for (let x = -w / 2 + .24; x < w / 2 - .1; x += .33) this.bar(L, V3(x, .02, 0), V3(x + rr(-.06, .06), h - .02, rr(-.03, .03)));
      for (let y = .42; y < h - .2; y += .46) this.bar(L, V3(-w / 2 + .02, y, .02), V3(w / 2 - .02, y + rr(-.07, .07), .02));
      root.add(this.rods(L));
    }
    const c = (o.lo + o.hi) / 2; root.position.set(o.axis === 'x' ? c : o.mid, o.bottom, o.axis === 'x' ? o.mid : c); if (o.axis === 'z') root.rotation.y = -Math.PI / 2;
    this.keep(root);
  }
  // 剝落的疤：深色的凹洞加外露的鋼筋；n＝表面朝外的方向
  scar(at, n, r) {
    const root = new THREE.Group(), g = crater(Math.random, r), pit = new THREE.Mesh(g, this.pit); pit.receiveShadow = true; root.add(pit);
    const L = []; for (let x = -r * .5; x <= r * .5; x += .26) { const z = Math.sqrt(Math.max(.05, r * r * .36 - x * x)); this.bar(L, V3(x, .045, -z), V3(x + rr(-.05, .05), rr(.03, .1), z)); }
    for (let k = 0; k < 2; k++) this.bar(L, V3(rr(-.4, .4) * r, .03, rr(-.4, .4) * r), V3(rr(-.4, .4) * r, rr(.25, .5), rr(-.4, .4) * r));   // 垂下來的兩根
    root.add(this.rods(L)); root.position.copy(at).addScaledVector(n, .012); root.quaternion.setFromUnitVectors(V3(0, 1, 0), n); this.keep(root);
  }
  keep(o) { this.G.scene.add(o); this.marks.push(o); if (this.marks.length > COLLAPSE.scars) this.scrap(this.marks.shift()); }
  scrap(o) { o.removeFromParent(); o.traverse((m) => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh) m.geometry.dispose(); }); }

  drop(p, v, s, delay = 0) { this.wait.push({ p: p.clone(), v: v.clone(), s, t: delay }); }
  // 爆炸：找最近的天花板或外牆
  blast(p, s = 1) {
    const S = this.G.solid, ceil = S.ceilAt(p.x, p.z, p.y + .6), r = COLLAPSE.reach * s;
    if (ceil < p.y + 5.4) {
      this.scar(V3(p.x, ceil, p.z), V3(0, -1, 0), 1.05 * Math.min(1.4, s)); const n = Math.round(6 * s);
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 2.1 * s, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (Math.abs(S.ceilAt(x, z, p.y + .6) - ceil) < .1) this.drop(V3(x, ceil - .16, z), V3(rr(-.3, .3), 0, rr(-.3, .3)), rr(.7, 1.5), rr(.1, .85)); }
      return 'ceiling';
    }
    let best = null;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.283; _d.set(Math.cos(a), 0, Math.sin(a)); const h = S.ray(p, _d, r); if (!h || !h.n || /metal|rust|corr|glass|wood|olive/.test(h.mat || '')) continue;
      const up = S.ray(_v.set(p.x, p.y + 3.6, p.z), _d, r + .4); if (up && up.n && Math.abs(up.t - h.t) < .4 && (!best || h.t < best.t)) best = { t: h.t, n: V3(h.n.x, h.n.y, h.n.z), at: V3(p.x, p.y + 3.6, p.z).addScaledVector(_d, up.t) };
    }
    if (!best) return null;
    this.scar(best.at, best.n, 1.15 * Math.min(1.4, s)); const side = V3(-best.n.z, 0, best.n.x);
    for (let i = 0, n = Math.round(6 * s); i < n; i++) this.drop(best.at.clone().addScaledVector(side, rr(-1, 1)).addScaledVector(best.n, .22).add(_v.set(0, rr(-.6, .7), 0)), best.n.clone().multiplyScalar(rr(.4, 1.5)), rr(.6, 1.35), rr(.05, .6));
    return 'facade';
  }

  land(b) {
    const G = this.G; G.fx.puff(b.p, [.52, .5, .47], 1 + b.s * .7); if (G.t - this.lastDust > .1) { this.lastDust = G.t; G.audio.debris?.(b.p); }
    const d = G.player.pos.distanceTo(b.p); this.shake?.(.35 * b.s * Math.max(0, 1 - d / 14));
    for (let i = 0; i < 4; i++) G.destruct.debris.spawn(b.p, V3(rr(-1.6, 1.6), rr(.6, 2), rr(-1.6, 1.6)), 'concrete', rr(.2, .5), 9);
  }
  update(dt) {
    const S = this.G.solid;
    for (let i = this.wait.length - 1; i >= 0; i--) { const w = this.wait[i]; if ((w.t -= dt) > 0) continue; this.wait.splice(i, 1); if (this.slabs.length >= COLLAPSE.slabs) this.slabs.shift(); this.slabs.push({ p: w.p, v: w.v, s: w.s, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-.2, .2), rr(0, 6), rr(-.2, .2))), w: V3(rr(-2, 2), rr(-1, 1), rr(-2, 2)), rest: false, k: Math.random() * 3 | 0, hit: new Set() }); }
    let live = this.moved; this.moved = false;
    for (const b of this.slabs) {
      if (b.rest) continue; live = this.moved = true; b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt);
      const L = b.w.length(); if (L > 1e-4) b.q.premultiply(_q.setFromAxisAngle(_d.copy(b.w).divideScalar(L), L * dt));
      if (b.v.y < -3) for (const e of this.G.enemies) if (!e.dead && e.type !== 'drone' && !b.hit.has(e) && Math.hypot(e.pos.x - b.p.x, e.pos.z - b.p.z) < .35 + b.s * .45 && b.p.y < e.pos.y + 1.9 && b.p.y > e.pos.y) { b.hit.add(e); if (e.damage(COLLAPSE.crush * b.s, V3(0, -1, 0), 'body', this.G.player.pos)) this.onCrush?.(e); }
      const fl = S.floorAt(b.p.x, b.p.z, b.p.y + .35) + .075 * b.s;
      if (b.p.y > fl) continue;
      b.p.y = fl;
      if (b.v.y < -2.4) { this.land(b); b.v.set(b.v.x * .4, -b.v.y * .16, b.v.z * .4); b.w.multiplyScalar(.45); }
      else { b.rest = true; b.q.setFromAxisAngle(_v.set(0, 1, 0), rr(0, 6)).multiply(_q.setFromEuler(new THREE.Euler(rr(-.13, .13), 0, rr(-.13, .13)))); }
    }
    if (!live && this.drawn === this.slabs.length) return;
    this.drawn = this.slabs.length; const n = [0, 0, 0]; for (const b of this.slabs) this.im[b.k].setMatrixAt(n[b.k]++, _m.compose(b.p, b.q, _s.setScalar(b.s)));
    this.im.forEach((im, k) => { im.count = n[k]; im.instanceMatrix.needsUpdate = true; });
  }
  clear() { this.slabs.length = this.wait.length = 0; }
}
