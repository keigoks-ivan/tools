// 第六章・天上那一段：艦隊上空的敵方運輸機排成一條路，踩一架、墜一架，最後跳上母機，把引擎踩光。
import * as THREE from 'three';
import { X0, SEA, SKY, leapOf } from './boarding-plan.mjs';
import { whaleGeo } from './dash-foes.mjs';
import { WHALE } from './dash-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep, rr = (a, b) => a + Math.random() * (b - a), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _m = new THREE.Matrix4(), _p = V(), _q = new THREE.Quaternion(), _s = V(), none = new THREE.Matrix4().makeScale(0, 0, 0);

class Plane {
  constructor(G, set, [u, y, z, k], i) {
    Object.assign(this, { i, u, y0: y, z0: z, k, big: k > 1, kind: 'plane', ry: 0, S: { W: SKY.deck[0], L: SKY.deck[1], guns: [] } }); const r = this.root = new THREE.Group(); r.name = this.big ? '母機' : '運輸機'; r.scale.setScalar(k); set.root.add(r);
    const h = new THREE.Mesh(G.hull, set.mat); h.castShadow = h.receiveShadow = true; r.add(h); this.eng = new THREE.InstancedMesh(G.engine, set.mat, 8); this.eng.castShadow = true; this.eng.frustumCulled = false; r.add(this.eng);
    this.fire = new THREE.InstancedMesh(G.fire, G.glow, 8); this.fire.frustumCulled = false; this.fire.userData.noAO = true; r.add(this.fire); this.reset(false);
  }
  reset(on) { Object.assign(this, { ship: { dead: false, sink: 0 }, hit: 0, t: 0, y: this.y0, z: this.z0, roll: 0, pitch: 0, out: new Set(), on, smoke: 0 }); this.root.visible = on; this.place(0); }
  place(t) {
    const r = this.root; r.position.set(this.u, this.y, this.z); r.rotation.set(this.pitch, 0, this.roll, 'YXZ'); WHALE.engines.forEach((p, n) => { const off = this.out.has(n >> 1); this.eng.setMatrixAt(n, off ? _m.compose(_p.set(p[0], p[1] - 1.6, p[2]), _q.identity(), _s.set(1.1, .3, 1)) : _m.makeTranslation(...p)); this.fire.setMatrixAt(n, off || this.ship.dead ? none : _m.compose(_p.set(...p), _q.identity(), _s.set(1, 1, .8 + .25 * Math.sin(t * 31 + n * 2)))); }); this.eng.instanceMatrix.needsUpdate = this.fire.instanceMatrix.needsUpdate = true; r.updateMatrixWorld(true);
  }
  // 背上、機翼、前翼都站得住；其他地方是空的
  height(x, z) {
    if (!this.on || this.ship.sink > 2.6) return -Infinity; const lx = (x - X0 - this.u) / this.k, lz = (z - this.z) / this.k, a = Math.abs(lx); if (a > 50 || lz < -84 || lz > 80) return -Infinity;
    let y = -Infinity; if (a < 7.5) y = 17.4 - 2.6 * smooth(-lz, 62, 84); else if (lz > -26 && lz < 27 && a < 48) y = 11.6 + 5.8 * (1 - smooth(a, 7.5, 13)); else if (lz > -66 && lz < -48 && a < 34) y = 15.8; if (y < 0) return y;
    return this.y + (y + lx * Math.tan(this.roll) - lz * Math.tan(this.pitch)) * this.k;
  }
  at(x, y, z, out = V()) { return this.root.localToWorld(out.set(x, y, z)); }
}

export class SkyRoad {
  constructor({ set, fx, audio, player, combat, boom, drop, foes, leap, flash, exit }) {
    Object.assign(this, { set, fx, audio, player, C: combat, boom, drop, foes, leap, flash, exit, clock: 0, on: false, cur: -1, step: 0, msl: 2, fall: 0 }); const G = whaleGeo();
    G.fire = new THREE.ConeGeometry(1.7, 15, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 13); G.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.1, .34), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.planes = SKY.road.map((d, i) => new Plane(G, set, d, i)); this.mom = this.planes.at(-1);
  }
  // show＝看得到；on＝正在天上這一段
  reset(show, on = false) { for (const p of this.planes) p.reset(show); this.on = on; this.cur = on ? 0 : -1; this.step = 0; this.msl = 3; this.told = false; if (on) this.burn(this.planes[0], 2.5); }
  start() { for (const p of this.planes) if (!p.on) p.reset(true); this.on = true; this.cur = -1; this.step = 0; this.msl = 3; }
  height(x, z) { let y = -Infinity; const P = this.player.pos.y; for (const p of this.planes) { const h = p.height(x, z); if (h > y && P > h - 26) y = h; } return y; }
  spot(p, out = V()) { const z = p.big ? 20 : 4; return out.set(X0 + p.u, p.height(X0 + p.u, p.z + z * p.k), p.z + z * p.k); }
  get next() { return this.planes[this.cur + 1]; }
  // 現在踩得到什麼
  targets(add) {
    if (!this.on) return; for (let i = this.cur + 1; i <= this.cur + 2 && i < this.planes.length; i++) add('plane', this.spot(this.planes[i]), { i }); const m = this.mom; if (this.cur !== m.i || m.ship.dead) { if (m.ship.dead && this.cur === m.i) add('exit', this.exit(), {}); return; }
    for (const n of SKY.pairs[Math.min(this.step, 2)]) if (!m.out.has(n)) { const a = WHALE.engines[n * 2], b = WHALE.engines[n * 2 + 1]; add('engine', m.at((a[0] + b[0]) / 2, 17.6, -58), { n }); }
  }
  burn(p, t = SKY.fuse) { p.hit = t; }
  land(T) {
    if (T.kind === 'plane') {
      const p = this.planes[T.i]; this.cur = T.i; if (p.big) { this.step = 0; this.wave(0); this.C().note('母機', 'rd'); } else { this.burn(p); p.ship.sink = 0; this.boom(p.at(rr(-14, 14), 18, -56), 2.2); this.set.sparks(p.at(0, 18, -20), 2); }
    } else if (T.kind === 'engine') {
      const m = this.mom; m.out.add(T.n); for (let i = 0; i < 4; i++) this.C().events.push({ t: i * .12, fn: () => { const q = m.at(WHALE.engines[T.n * 2 + i % 2][0], 18, -60 + rr(-4, 6)); this.boom(q, rr(1.8, 3), 2); this.set.sparks(q, 2.6); } }); this.flash(.8); this.C().cockpit.kick('land', 1.4);
      if (m.out.size >= 4) { m.ship.dead = true; m.t = 0; this.C().slowmo = Math.max(this.C().slowmo, .5); this.C().note('要掉了　跳！', 'rd'); this.audio.collapse?.(m.at(0, 10, 0), 2.4, 4); this.audio.groan?.(m.at(0, 10, 0), 1.4); } else this.C().note(`引擎　${m.out.size}／4`, 'am');
    }
  }
  wave(n) { for (const [kind, x, z, t] of SKY.waves[n] || []) this.drop(this.mom, kind, x, z, t); }
  rescue() { const p = this.planes[this.cur], ok = p && !p.ship.dead && p.hit <= 0; if (ok && p) this.leap({ kind: 'pad', p: this.spot(p) }); else if (this.cur === this.mom.i) this.leap({ kind: 'exit', p: this.exit() }); else this.leap({ kind: 'plane', p: this.spot(this.next), i: this.cur + 1 }); }
  tick(dt, busy, film) {
    this.clock += dt; const T = this.clock, C = this.C(), P = this.player.pos;
    for (const p of this.planes) {
      if (!p.on) continue; if (p.hit > 0 && (p.hit -= dt) <= 0) { p.ship.dead = true; p.t = 0; for (let i = 0; i < 4; i++) C.events.push({ t: i * .13, fn: () => this.boom(p.at(rr(-20, 20), 14, rr(-50, 20)), rr(2, 3.6), 1.6) }); }
      if (!p.ship.dead) { p.y = p.y0 + Math.sin(T * .5 + p.i * 1.9) * (p.big ? 1 : 1.8); const lean = p.big ? (p.out.has(0) + p.out.has(1) - p.out.has(2) - p.out.has(3)) * .045 : p.hit > 0 ? .05 * (p.i % 2 ? 1 : -1) : 0; p.roll = damp(p.roll, lean + Math.sin(T * .4 + p.i) * .012, 1.4, dt); }
      else { p.t += dt; p.ship.sink += dt * (p.big ? .16 : 1); const k = Math.max(0, p.t - (p.big ? 9 : .2)); p.y -= (k * k * 1.2 + k * 9) * dt * (p.big ? .7 : 1.6) + (p.big ? 1.5 * dt : 0); p.pitch = damp(p.pitch, p.big && p.t < 9 ? -.07 : -.5, .5, dt); p.roll += dt * (p.big ? .006 : .22) * (p.i % 2 ? 1 : -1) * Math.min(1, p.t * .6); if (p.y < SEA - 4) { if (!p.wet) { p.wet = true; this.set.spray(p.u, p.z, 2.4); this.audio.explosion(p.root.position.clone().setX(X0 + p.u), 1.4); } if (p.y < SEA - 70) { p.on = p.root.visible = false; } } }
      if ((p.hit > 0 || p.ship.dead || p.out.size) && (p.smoke -= dt) < 0) { p.smoke = .09; const n = p.out.size && !p.ship.dead ? [...p.out][Math.floor(Math.random() * p.out.size)] * 2 : Math.floor(Math.random() * 8), q = p.at(WHALE.engines[n][0], 18, -54); this.fx.trail(q); if (p.ship.dead && Math.random() < .25 && p.y > 0) { this.set.sparks(q, 2); if (Math.random() < .3) this.boom(q, rr(1.4, 2.4), .8); } }
      p.place(T);
    }
    if (!this.on || film || C.dead) return; const m = this.mom;
    // 母機：清掉上面的人，引擎才露出來；兩輪
    if (this.cur === m.i && !m.ship.dead) { if (this.step === 0 && !busy) { this.step = 1; this.wave(1); C.note('踩引擎', 'am'); } else if (this.step === 1 && m.out.size >= 2 && !busy) { this.step = 2; this.wave(2); C.note('剩兩個', 'am'); } }
    // 前面那幾架會往回射飛彈
    if (this.cur < m.i && (this.msl -= dt) <= 0) { this.msl = rr(...SKY.msl); const p = this.planes[this.cur + 2] || this.next; if (p && !p.ship.dead) for (let i = 0; i < 3; i++) C.events.push({ t: i * .17, fn: () => { if (p.ship.dead || C.dead) return; const q = p.at((i - 1) * 2.4, 23, 10), f = V(rr(-8, 8), 46, 24); C.missiles.push({ own: 'enemy', pos: q, vel: f, target: 'player', t: 0, speed: 55, vmax: 112, acc: 70, turn: 1.6, dmg: SKY.dmg, h: this.fx.missile('enemy'), life: 5, from: q.clone() }); this.audio.missileLaunch3d(q); } }); }
    // 人還在快掉下去的飛機上，或是踩空：推去下一架
    const c = this.planes[this.cur], low = Math.min(c ? c.y0 : 1e3, this.next ? this.next.y0 : 1e3);
    if (c?.ship.dead && c.ship.sink > 2.3 || P.y < low - 34) return 'lost';
  }
}
export const roadHops = () => SKY.road.slice(1).map((b, i) => { const a = SKY.road[i], d = Math.hypot(a[0] - b[0], a[2] - b[2]); return { d, ...leapOf(d, b[1] - a[1]) }; });
