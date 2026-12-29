// 巨獸本體：從海裡站起來的黑紅機械龍。身體、會動的脖子和尾巴、頭和下巴、翅膀、兩隻前腳（兩節骨頭＋爪子）、背上五片散熱片。
import * as THREE from 'three';
import { WYRM, wyrmMaterial } from './wyrm.mjs';
import { ColossusHand } from './colossus-hand.mjs';
import { BEAST, FINS, SEA, solve } from './beast-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), UP = V(0, 1, 0);
export class Beast {
  constructor(parent, mat) {
    this.time = { value: 0 }; const g = WYRM, skin = this.mat = wyrmMaterial(this.time), mesh = (q, to, n) => { const m = new THREE.Mesh(q, skin); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = n; to.add(m); return m; }, node = (to, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; }, chain = (q, n, name) => { const m = new THREE.InstancedMesh(q, skin, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = name; this.body.add(m); return m; };
    this.root = node(parent, 0, 0, BEAST.z); this.root.name = '巨獸'; this.body = node(this.root); this.body.rotation.order = 'YXZ'; mesh(g.body, this.body, '巨獸・身體');
    this.head = node(this.body, ...BEAST.head); this.head.rotation.order = 'YXZ'; this.head.scale.setScalar(1.2); mesh(g.head, this.head, '巨獸・頭'); this.jaw = node(this.head, 0, -6, 22); mesh(g.jaw, this.jaw, '巨獸・下巴');
    this.neck = chain(g.neck, NECK, '巨獸・脖子'); this.tail = chain(g.tail, TAIL, '巨獸・尾巴'); this.tip = node(this.body); this.tip.scale.setScalar(.78); mesh(g.tailTip, this.tip, '巨獸・尾尖');
    this.wings = [-1, 1].map((side) => { const n = node(this.body, side * 40, 166, -128); n.rotation.order = 'ZYX'; n.scale.x = side; mesh(g.wing, n, '巨獸・翅膀'); return { side, n }; }); this.spread = 0; this.wantSpread = 0; this.dip = 0; this.wantDip = 0;   // spread＝翅膀舉高、dip＝尾巴收進海裡
    this.arms = [-1, 1].map((side) => { const up = node(parent), hand = new ColossusHand(parent, skin, side); mesh(g.upper, up, '巨獸・上臂'); up.scale.x = side; hand.root.scale.set(side * BEAST.k, BEAST.k, BEAST.k); return { side, up, hand, S: V(), E: V(), W: V(), goal: V(), at: V(), palm: V(0, -1, .1), wantPalm: V(0, -1, .1), grip: .2, wantGrip: .2, bend: 0, wantBend: 0, rate: 3, cut: false, fall: 0, shown: true, pole: V(side * .7, .75, -.1) }; });
    this.fins = FINS.map(([x, y, z, k], i) => { const at = node(this.body, x, y, z), n = node(at), dead = mesh(g.stub, at, '散熱片・斷口'); at.scale.setScalar(k); mesh(g.fin, n, '散熱片'); dead.visible = false; return { i, n, stub: dead, dead: false }; });
    this.breath = 0; this.open = 0; this.wantOpen = 0; this.lean = V(); this.wantLean = V(); this.pain = 0; this.look = V(0, 40, 0); this.rise = 1; this.tilt = 0; this.reset(0);
  }
  reset(leg) { for (const A of this.arms) { A.cut = A.side > 0 ? leg > 0 : leg > 1; A.fall = 0; A.shown = !A.cut; A.up.visible = A.hand.root.visible = A.shown; this.rest(A); A.at.copy(A.goal); A.rate = 3; } for (const f of this.fins) { f.dead = leg > 2; f.n.visible = !f.dead; f.stub.visible = f.dead; } this.open = this.wantOpen = 0; this.pain = 0; this.rise = 1; this.tilt = 0; this.body.rotation.set(0, 0, 0); this.root.position.set(0, 0, BEAST.z); this.lean.set(0, 0, 0); this.wantLean.set(0, 0, 0); this.tick(.001, 0); }
  // 手舉在身體兩側前面
  rest(A) { A.goal.set(A.side * 128, 92, BEAST.z + 96); A.wantPalm.set(-A.side * .3, -.2, 1); A.wantGrip = .28; A.wantBend = .25; A.rate = 2.4; }
  shoulder(A, out) { return this.body.localToWorld(out.set(A.side * BEAST.shoulder[0], BEAST.shoulder[1], BEAST.shoulder[2])); }
  // 一根骨頭：+y 指向 b、−z 朝 palm
  bone(o, a, b, palm) { _y.subVectors(b, a).normalize(); _z.copy(palm).addScaledVector(_y, -palm.dot(_y)); if (_z.lengthSq() < 1e-4) _z.set(0, 0, 1); _z.normalize().negate(); _x.crossVectors(_y, _z); o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); o.position.copy(a); }
  // 手臂上一點：k 0＝手背、1＝肩膀；a＝往旁邊幾弧度。o＝位置、n＝腳下的面朝哪、d＝往前是哪邊
  track(A, k, a, o, n = null, d = null) {
    const pts = this.pts(A); const s = clamp(k, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(s)), f = s - i, e = f * f * (3 - 2 * f);
    const P = pts[i], Q = pts[i + 1]; _a.copy(P.p).lerp(Q.p, f); _b.copy(P.n).lerp(Q.n, e).normalize(); _c.subVectors(Q.p, P.p).normalize(); _b.addScaledVector(_c, -_b.dot(_c)).normalize(); const r = lerp(P.r, Q.r, e), side = _x.crossVectors(_c, _b); const ca = Math.cos(a), sa = Math.sin(a); if (n) n.copy(_b).multiplyScalar(ca).addScaledVector(side, sa); if (d) d.copy(_c); return o.copy(_a).addScaledVector(_b, ca * r).addScaledVector(side, sa * r);
  }
  pts(A) {
    const P = A.path ||= [0, 1, 2, 3, 4, 5].map(() => ({ p: V(), n: V(), r: 0 })), dir = (o, v, x, y, z) => v.set(x, y, z).applyQuaternion(o.getWorldQuaternion(_q)); const w = A.hand.wrist; w.updateWorldMatrix(true, false); const k = BEAST.k;
    w.localToWorld(P[0].p.set(0, 34, 0)); P[0].r = 9 * k; w.localToWorld(P[1].p.set(0, 0, 0)); P[1].r = 12.6 * k; P[2].p.lerpVectors(A.E, A.W, .5); P[2].r = 17.6 * k; P[3].p.copy(A.E); P[3].r = 21; P[4].p.lerpVectors(A.S, A.E, .5); P[4].r = 23.6; P[5].p.copy(A.S); P[5].r = 26; for (let i = 2; i < 6; i++) this.root.parent.localToWorld(P[i].p);
    dir(w, P[0].n, 0, 0, 1); P[1].n.copy(P[0].n).add(dir(A.hand.root, _c, 0, 0, 1)).normalize(); dir(A.hand.root, P[2].n, 0, 0, 1); dir(A.up, P[4].n, 0, 0, 1); P[3].n.copy(P[2].n).add(P[4].n).normalize(); P[5].n.copy(P[4].n).add(UP).normalize(); return P;
  }
  sever(A) { A.cut = true; A.fall = .001; A.fS = A.S.clone(); A.fW = A.W.clone(); }
  tick(dt, t) {
    this.breath = Math.sin(t * .9) * .5 + .5; this.pain = Math.max(0, this.pain - dt * .7); this.lean.x = damp(this.lean.x, this.wantLean.x, 2.6, dt); this.lean.y = damp(this.lean.y, this.wantLean.y, 2.6, dt); this.lean.z = damp(this.lean.z, this.wantLean.z, 2.6, dt); const s = Math.sin(t * 31) * this.pain * .03;
    this.body.position.y = -(1 - this.rise) * 250 + Math.sin(t * .9) * 1.4; this.body.rotation.set(this.lean.x + this.tilt + s, this.lean.y + Math.sin(t * .43) * .025, this.lean.z + s * .7); this.root.updateMatrixWorld(true);
    // 頭盯著 look（世界座標）
    const l = this.body.worldToLocal(_a.copy(this.look)).sub(this.head.position), y = clamp(Math.atan2(l.x, l.z), -.7, .7), p = clamp(-Math.atan2(l.y, Math.hypot(l.x, l.z)), -.25, .75); this.head.rotation.y = damp(this.head.rotation.y, y, 2.4, dt); this.head.rotation.x = damp(this.head.rotation.x, p * .85 + s * 2, 2.4, dt); this.open = damp(this.open, this.wantOpen, 5, dt); this.jaw.rotation.x = .06 + this.breath * .03 + this.open * .82; this.time.value = t; this.flex(dt, t);
    for (const A of this.arms) {
      if (!A.shown) continue; A.palm.lerp(A.wantPalm, 1 - Math.exp(-6 * dt)).normalize(); A.grip = damp(A.grip, A.wantGrip, 8, dt); A.bend = damp(A.bend, A.wantBend, 7, dt);
      if (A.fall) { A.fall += dt; const f = A.fall; A.S.copy(A.fS); A.S.y -= 30 * f * f; A.S.x += A.side * f * 14; _b.copy(A.fW); _b.y -= 11 * f * f; _b.x += A.side * f * 5; if (f > 4.4) { A.shown = A.up.visible = A.hand.root.visible = false; continue; } } else { this.shoulder(A, A.S); this.world2set(A.S); _b.set(A.at.x = damp(A.at.x, A.goal.x, A.rate, dt), A.at.y = damp(A.at.y, A.goal.y, A.rate, dt), A.at.z = damp(A.at.z, A.goal.z, A.rate, dt)); if (this.rise < 1) _b.y -= (1 - this.rise) * 210; }
      solve(A.S, _b, BEAST.up, BEAST.fore, A.pole, A.E, A.W); this.bone(A.up, A.S, A.E, A.palm); this.bone(A.hand.root, A.E, A.W, A.palm); A.hand.root.scale.set(A.side * BEAST.k, BEAST.k, BEAST.k); A.hand.pose(A.grip, A.bend);
    }
  }
  // 脖子、尾巴一節一節跟著彎；翅膀慢慢收放
  flex(dt, t) {
    const h = this.head; h.updateMatrix(); _d.set(0, 0, 1).applyQuaternion(h.quaternion); N[0].set(0, 122, 26); N[1].set(0, 158, 58); N[2].copy(h.position).addScaledVector(_d, -58).add(_a.set(0, 10, 0)); N[3].copy(h.position).addScaledVector(_d, 6);
    this.link(this.neck, N, NECK, (u) => 1.72 - u * .86, 1); this.dip = damp(this.dip, this.wantDip, 1.2, dt); const w = t * .55 + 1; for (let i = 0; i < 4; i++) { const k = i / 3; T[i].set(Math.sin(w - k * 1.7) * 78 * k * k, [112, 78, 74, 132][i] + Math.sin(w * 1.3 - k * 2) * 16 * k - this.dip * [0, 44, 100, 170][i], [-218, -300, -392, -470][i] + 14 * k * Math.cos(w)); }
    this.link(this.tail, T, TAIL, (u) => 1.62 - u * 1.12, -1); curve(T, 1, _a); curve(T, .97, _b); this.tip.position.copy(_a); this.aim(_b.sub(_a), this.tip.quaternion);
    this.spread = damp(this.spread, this.wantSpread, 2, dt); const f = Math.sin(t * .8) * .05 + Math.sin(t * 9) * this.pain * .07; for (const g of this.wings) g.n.rotation.set(-.05 - this.spread * .1, g.side * (-.1 + this.spread * .22), g.side * (.04 + this.spread * .62 + f));
  }
  aim(z, out) { _z.copy(z).normalize(); _x.crossVectors(UP, _z).normalize(); _y.crossVectors(_z, _x); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
  link(m, P, n, size, dir) { for (let i = 0; i < n; i++) { const u = i / (n - 1), k = size(u); curve(P, u, _a); curve(P, Math.min(1, u + .02), _b); curve(P, Math.max(0, u - .02), _c); this.aim(_b.sub(_c).multiplyScalar(dir), _q); m.setMatrixAt(i, _k.compose(_a, _q, _s.set(k, k, k * 1.12))); } m.instanceMatrix.needsUpdate = true; }
  world2set(v) { return this.root.parent.worldToLocal(v); }
  // 手掌平貼在地上時，手腕要往上折多少
  flat(A) { _y.subVectors(A.W, A.E).normalize(); return Math.asin(clamp(-_y.y, -1, 1)); }
  finAt(f, out = V()) { return f.n.localToWorld(out.set(0, 25, 0)); }
  mouth(out = V()) { return this.head.localToWorld(out.set(0, -10, 46)); }
  get sunk() { return this.root.position.y < SEA - 200; }
}
const _q = new THREE.Quaternion(), _k = new THREE.Matrix4(), _s = V(1, 1, 1), _d = V(), N = [V(), V(), V(), V()], T = [V(), V(), V(), V()], NECK = 11, TAIL = 15;
function curve(P, u, o) { const s = Math.min(.9999, Math.max(0, u)) * 3, i = Math.floor(s), t = s - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(3, i + 2)]; for (const k of ['x', 'y', 'z']) o[k] = .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); return o; }
