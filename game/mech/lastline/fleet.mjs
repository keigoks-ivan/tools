// 敵方艦隊：驅逐艦、巡洋艦、航空母艦、戰艦。船頭朝 −z，水線在 y＝0；前後兩半分開，炸斷時各自下沉。
import * as THREE from 'three';
import { kit, C } from './dash-set.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), smooth = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
const GREY = [.23, .26, .28], DARK = [.12, .14, .155], DECK = [.105, .115, .12], LOW = [.2, .045, .03], WOOD = [.2, .155, .11], LINE = [.62, .62, .56];
// 半寬：t＝0 船頭、1 船尾；flare＝甲板比水線外張多少
export const beam = (t, W, fine) => W / 2 * Math.min(smooth(t, -.02, fine) ** .8, 1 - .32 * smooth(t, .82, 1.02) ** 1.6);
export const SHIPS = {
  destroyer: { L: 156, W: 18, deck: 9, sheer: 5, fine: .34, guns: [[0, 9.4, -50, 1], [0, 9, 52, 1]], hits: 4, name: '驅逐艦' },
  cruiser: { L: 214, W: 25, deck: 11, sheer: 6, fine: .36, guns: [[0, 11.4, -74, 1.35], [0, 15.4, -52, 1.35], [0, 11, 74, 1.35]], hits: 8, name: '巡洋艦' },
  carrier: { L: 330, W: 42, deck: 24, sheer: 0, fine: .3, guns: [], hits: 8, name: '航空母艦' },
  battleship: { L: 336, W: 48, deck: 15, sheer: 7, fine: .4, guns: [[0, 16, -104, 2.5], [0, 23.5, -66, 2.5], [0, 15, 100, 2.5]], hits: 12, name: '鐵幕' },
};
export const deckAt = (S, z) => S.deck + S.sheer * smooth(.42 - (z / S.L + .5), 0, .42) ** 1.5;

function hull(fore, aft, S) {
  const n = 40, sec = []; for (let i = 0; i <= n; i++) { const t = i / n, z = (t - .5) * S.L, w = Math.max(.12, beam(t, S.W, S.fine)), flare = .6 + .34 * smooth(t, 0, .4), top = deckAt(S, z), lean = (1 - smooth(t, 0, .1)) * S.L * .035; sec.push([[0, -7, z + lean * 1.6], [w * flare * .66, -6.6, z + lean * 1.5], [w * flare * .96, -1.2, z + lean], [w * flare, 1.4, z + lean * .8], [w * (flare + (1 - flare) * .55), top * .62, z + lean * .3], [w, top, z], [w, top + 1.1, z]]); }
  const tint = [LOW, LOW, DARK, GREY, GREY, GREY];
  const strip = (k, i, j, s) => { const A = sec[i], B = sec[i + 1], q = [A[j], B[j], B[j + 1], A[j + 1]].map(([x, y, z]) => [x * s, y, z]), f = s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap((v) => q[v]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(f.flatMap((v) => [[0, 0], [1, 0], [1, 1], [0, 1]][v]), 2)); g.computeVertexNormals(); k.put(g, tint[j]); };
  for (let i = 0; i < n; i++) { const k = i < n / 2 ? fore : aft; for (let j = 0; j < 6; j++) for (const s of [-1, 1]) strip(k, i, j, s);
    const A = sec[i][5], B = sec[i + 1][5], g = new THREE.BufferGeometry(), q = [[-A[0], A[1], A[2]], [A[0], A[1], A[2]], [B[0], B[1], B[2]], [-B[0], B[1], B[2]]], f = [0, 3, 2, 0, 2, 1]; g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap((v) => q[v]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(f.flatMap((v) => [q[v][0] * .1, q[v][2] * .1]), 2)); g.computeVertexNormals(); k.put(g, S === SHIPS.battleship ? WOOD : DECK); }
  // 斷面：炸開之後看得到裡面的隔艙
  for (const [k, z] of [[fore, .05], [aft, -.05]]) { const w = S.W / 2; k.box(0, S.deck * .5 - 3, z, w * 1.8, S.deck + 6, .3, [.05, .045, .04]); for (let y = 2; y < S.deck; y += 3.6) k.box(0, y, z * 6, w * 1.8, .25, .8, C.steel); for (const x of [-.55, 0, .55]) k.box(x * w, S.deck * .5, z * 6, .3, S.deck, .8, C.steel); }
  // 船尾板、舷窗、船錨、欄杆
  const e = sec[n]; aft.box(0, (S.deck - 7) / 2, S.L / 2, e[3][0] * 1.8, S.deck + 7, .4, GREY); for (const s of [-1, 1]) { fore.box(s * beam(.09, S.W, S.fine) * .9, S.deck * .72, -S.L * .41, .7, 2.4, 1.8, DARK); }
}
// 一層一層往上疊的艦橋：每層有整排窗
function tower(k, x, z, levels, tint = GREY) { let y = levels.y; for (const [w, h, d, dz = 0, win = 1] of levels.list) { k.box(x, y + h / 2, z + dz, w, h, d, tint, 0, 0, 0); k.box(x, y + h, z + dz, w + .8, .3, d + .8, DARK); if (win) { for (const s of [-1, 1]) for (let q = -d / 2 + 1.4; q < d / 2 - 1; q += 2.6) k.box(x + s * (w / 2 + .03), y + h * .62, z + dz + q, .08, .8, 1.5, (q * 7 + y | 0) % 3 ? C.lampWarm : DARK); k.box(x, y + h * .64, z + dz - d / 2 - .04, w * .84, .9, .1, win > 1 ? C.lampCyan : C.lampWarm); } y += h; } return y; }
function mast(k, x, y, z, h, s = 1) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.bar([x + a * 1.8 * s, y, z + b * 1.8 * s], [x + a * .4 * s, y + h, z + b * .4 * s], .26 * s, C.steel); for (let q = .2; q < 1; q += .2) { const w = (3.6 - 2.8 * q) * s; k.box(x, y + h * q, z, w, .2 * s, w, C.steel); } k.box(x, y + h * .72, z, 9 * s, .3 * s, .3 * s, C.steel); k.box(x, y + h * .9, z, 6 * s, .22 * s, .22 * s, C.steel); k.box(x, y + h + .5 * s, z, .7 * s, .7 * s, .7 * s, C.lampRed); k.box(x, y + h * .5, z - 1.6 * s, 5.4 * s, 2.8 * s, .5 * s, C.pale, -.12); }
function funnel(k, x, y, z, r, h) { k.tube(x, y + h / 2, z, r * .82, r, h, GREY, 'y', 16); k.tube(x, y + h, z, r * .9, r * .84, 1.2, DARK, 'y', 16); k.tube(x, y + h - 1.8, z, r * .86, r * .86, .8, C.red, 'y', 16, true); for (const s of [-1, 1]) k.tube(x + s * r * .95, y + h * .46, z, .22, .22, h * .9, C.steel, 'y', 6); }
const boats = (k, S, zs, x) => { for (const z of zs) for (const s of [-1, 1]) { k.tube(s * x, S.deck + 3.4, z, .95, .95, 6.4, C.amber, 'z', 10); k.box(s * x, S.deck + 1.6, z - 2, .24, 3, .24, C.steel); k.box(s * x, S.deck + 1.6, z + 2, .24, 3, .24, C.steel); } };
function rails(fore, aft, S) { for (let i = 3; i < 40; i++) { const t = i / 40, z = (t - .5) * S.L, k = z < 0 ? fore : aft, w = beam(t, S.W, S.fine) - .2, y = deckAt(S, z); if (S.deck > 20) continue; for (const s of [-1, 1]) k.box(s * w, y + 1.7, z, .12, 1.4, .12, C.pale); } }
const cells = (k, x, y, z, nx, nz, s = 2.6) => { k.box(x, y + .35, z, nx * s + .8, .7, nz * s + .8, DARK); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.box(x + (i - (nx - 1) / 2) * s, y + .78, z + (j - (nz - 1) / 2) * s, s * .8, .2, s * .8, C.steel); };
function pad(k, y, z, r) { for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; k.box(Math.cos(a) * r, y + .07, z + Math.sin(a) * r, .4, .06, r * .33, LINE, 0, -a, 0); } for (const x of [-1.5, 1.5]) k.box(x, y + .07, z, .6, .06, 5.4, LINE); k.box(0, y + .07, z, 2.6, .06, .6, LINE); }

const MAKE = {
  destroyer(f, a, S) {
    tower(f, 0, -20, { y: 9, list: [[14, 8, 30], [10, 7, 18, -2, 2], [7, 3.6, 9, -3, 2]] }); mast(f, 0, 27, -15, 17); cells(f, 0, 9.6, -36, 4, 3, 2.2); funnel(a, 0, 9, 12, 3, 13); a.box(0, 12, 26, 12, 6, 16, GREY); a.box(0, 15.3, 26, 12.6, .3, 16.6, DARK); mast(a, 0, 15, 24, 9, .7); a.box(0, 12, 34.1, 8, 4.6, .2, C.steel); pad(a, 9, 66, 6); boats(a, S, [2, 14], 7.4); for (const s of [-1, 1]) { f.box(s * 7.4, 13, -8, 2.2, 2.4, 6, DARK); f.tube(s * 6, 19.4, -24, .9, .9, 2.4, C.pale, 'y', 10); }
  },
  cruiser(f, a, S) {
    f.box(0, 13, -52, 13, 4, 13, GREY); tower(f, 0, -26, { y: 11, list: [[18, 9, 38], [14, 10, 26, -2, 1], [11, 6, 16, -3, 2], [7, 4, 9, -3, 2]] }); mast(f, 0, 40, -22, 22, 1.1); funnel(a, 0, 11, 6, 4, 18); funnel(a, 0, 11, 24, 3.6, 16); a.box(0, 15, 46, 16, 8, 20, GREY); a.box(0, 19.2, 46, 16.8, .3, 20.8, DARK); cells(a, 0, 19.3, 46, 5, 6, 2.4); mast(a, 0, 19, 36, 12, .8); pad(a, 11, 94, 6.6); boats(a, S, [2, 16, 30], 10.6); for (const s of [-1, 1]) for (const z of [-34, -14, 6]) f.box(s * 10, 21.4, Math.min(z, -2), 2.6, 3, 5, DARK);
  },
  carrier(f, a) {
    // 飛行甲板整片外伸，斜向跑道、升降機、艦島在右舷
    for (const [k, z] of [[f, -81], [a, 81]]) { k.box(-1, 22.8, z, 66, 2.4, 158, GREY); k.box(-1, 24.03, z, 65.4, .06, 157.6, DECK); for (const s of [-1, 1]) { k.box(-1 + s * 33.1, 21.6, z, .5, 1, 156, C.steel); for (let q = -72; q < 76; q += 12) { k.bar([-1 + s * 32, 21.6, z + q], [s * 19, 12, z + q], .8, GREY); k.box(-1 + s * 33.3, 24.1, z + q, .12, .2, .6, C.lampWarm); } } for (let q = -70; q < 74; q += 14) k.box(-10, 24.08, z + q, .7, .05, 8, LINE); for (const x of [-26, 6]) k.box(x, 24.08, z, .4, .05, 150, LINE); }
    for (const x of [-16, 12]) f.box(x, 24.09, -104, 1, .05, 104, [.4, .3, .06]); for (const z of [-46, 62]) (z < 0 ? f : a).box(25, 24.1, z, 15, .1, 20, C.steel);
    tower(a, 26, 16, { y: 24, list: [[11, 10, 34, 0, 1], [9, 6, 24, 0, 2], [7, 4, 14, -2, 2]] }); mast(a, 26, 44, 18, 22, 1.2); a.tube(26, 47, 6, 3.4, 3.4, 3, C.pale, 'y', 18);
  },
  battleship(f, a, S) {
    f.box(0, 19.4, -66, 27, 8, 30, GREY); f.box(0, 23.5, -66, 28, .4, 31, DARK); tower(f, 0, -28, { y: 15, list: [[34, 9, 54, 0, 1], [27, 9, 38, 0, 1], [22, 11, 26, -1, 1], [16, 9, 18, -2, 2], [12, 7, 14, -2, 2], [9, 5, 10, -2, 2]] }); mast(f, 0, 65, -26, 26, 1.7); f.tube(0, 62, -38, 1, 1, 26, C.steel, 'x', 10); f.box(0, 60, -29, 24, 1.4, 6, DARK);
    a.box(0, 19, 30, 34, 8, 60, GREY); a.box(0, 23.2, 30, 35, .4, 61, DARK); funnel(a, 0, 23, 14, 6.4, 26); funnel(a, 0, 23, 34, 5.6, 22); tower(a, 0, 56, { y: 23, list: [[20, 9, 16, 0, 1], [14, 8, 12, 0, 2]] }); mast(a, 0, 40, 56, 16, 1.2); boats(a, S, [70, 80], 19); pad(a, 15, 144, 8);
    for (const s of [-1, 1]) for (let z = -52; z < 62; z += 9) (z < 0 ? f : a).box(s * 17.6, 20.5, z, 1.2, 2, 4, DARK); for (const s of [-1, 1]) { f.box(s * 24.3, 9, -60, .5, 1.2, 80, C.red); a.box(s * 24.1, 9, 60, .5, 1.2, 90, C.red); for (let z = -96; z < 130; z += 8) (z < 0 ? f : a).box(s * (beam((z / S.L) + .5, S.W, S.fine) * .985), 11.6, z, .4, .8, 1.4, C.lampWarm); }
  },
};
// 砲塔：n 管；朝 −z；原點在座圈
export function turretGeo(n = 2, big = false) { const h = kit(), b = kit(); h.tube(0, .4, 0, 4.4, 4.7, 1.2, DARK, 'y', 20); h.box(0, 2.9, .8, 8.2, 3.8, 9, GREY); h.box(0, 2.7, -4.6, 7.4, 3.2, 3.4, GREY, .3); h.box(0, 4.95, 1, 8.4, .3, 9.2, DARK); for (const s of [-1, 1]) { h.box(s * 4.3, 3.6, 2, .7, 1.4, 3, DARK); h.box(s * 2.6, 5.5, 2.6, 1, 1, 1.4, C.steel); } h.box(0, 3.4, -5.7, big ? 6.6 : 5, .3, .5, C.lampRed.map((v) => v * .5)); const w = n === 3 ? 2.3 : 2.8; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w; b.tube(x, 0, -6, .62, .8, 9, C.steel, 'z', 14); b.tube(x, 0, -13, .44, .6, 8, C.steel, 'z', 14); b.tube(x, 0, -17.2, .56, .56, 1, DARK, 'z', 14); } return [h.build(), b.build()]; }

// 停在航空母艦上的飛機：機頭朝 −z，輪子著地在 y＝0
export function jetGeo() {
  const k = kit(), a = [.3, .34, .36], w = (pts, y, h, t) => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z))); k.put(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y, 0), t); };
  k.tube(0, 2.5, -5.4, .85, .12, 4.4, a, 'z', 12); k.tube(0, 2.5, 1, .95, .85, 8.6, a, 'z', 12); k.box(0, 2.3, 2, 3.4, 1.3, 7.4, a); for (const s of [-1, 1]) { k.box(s * 1.45, 2.2, -1.9, .9, 1.3, 1.4, DARK); k.tube(s * .85, 2.35, 6.6, .62, .74, 2, DARK, 'z', 12); k.tube(s * .85, 2.35, 7.5, .46, .46, .3, [2.6, 1, .3], 'z', 10); w([[s * 1.4, -1.6], [s * 6.6, 3.2], [s * 6.6, 4.6], [s * 1.4, 4.8]], 2.6, .22, a); w([[s * 1.2, 5.2], [s * 3.9, 7.4], [s * 3.9, 8.4], [s * 1.2, 7.6]], 2.5, .18, a); k.box(s * 1.8, 4.2, 6, .16, 3, 2.4, a, -.5, 0, s * -.24); k.tube(s * 6.6, 2.55, 3.6, .1, .1, 3, C.pale, 'z', 6); k.box(s * 1.6, .9, 3, .2, 1.8, .3, C.steel); k.tube(s * 1.6, .45, 3, .45, .45, .3, [.03, .03, .03], 'x', 10); k.tube(s * 3.6, 2, 3, .2, .2, 3, C.pale, 'z', 8); k.box(s * 5.2, 2.64, 3.4, 1, .05, .8, C.red); }
  k.tube(0, 3.25, -2.3, .5, .3, 2.6, [.03, .07, .1], 'z', 10); k.box(0, .9, -4, .2, 1.8, .3, C.steel); k.tube(0, .45, -4, .45, .45, .3, [.03, .03, .03], 'x', 10); return k.build();
}

const cache = new Map();
export function shipGeo(kind) { if (!cache.has(kind)) { const f = kit(), a = kit(), S = SHIPS[kind]; hull(f, a, S); if (kind !== 'carrier') rails(f, a, S); MAKE[kind](f, a, S); cache.set(kind, [f.build(), a.build()]); } return cache.get(kind); }

// 一艘船：root 的原點在水線正中央。砲塔可以轉、會後座；破掉後前後兩半各自翻沉
export class Ship {
  constructor(parent, mat, kind) {
    this.kind = kind; this.S = SHIPS[kind]; this.root = new THREE.Group(); this.root.name = this.S.name; parent.add(this.root); const [f, a] = shipGeo(kind), mesh = (g) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; this.root.add(m); return m; };
    this.fore = mesh(f); this.aft = mesh(a); this.rad = this.S.L / 2; const n = kind === 'battleship' ? 3 : 2, key = 't' + n; if (!cache.has(key)) cache.set(key, turretGeo(n, n === 3)); const [th, tb] = cache.get(key);
    this.guns = this.S.guns.map(([x, y, z, s]) => { const g = new THREE.Group(), h = new THREE.Mesh(th, mat), b = new THREE.Mesh(tb, mat); h.castShadow = b.castShadow = true; g.add(h, b); b.position.set(0, 3, 0); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.order = 'YXZ'; this.root.add(g); return { g, b, home: z < 0 ? 0 : Math.PI, kick: 0, yaw: z < 0 ? 0 : Math.PI, up: .14, n }; });
    this.reset();
  }
  reset() { this.hp = this.S.hits; this.dead = false; this.sink = 0; this.charge = 0; this.rock = 0; for (const m of [this.fore, this.aft]) { m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.visible = true; } for (const q of this.guns) { q.g.visible = true; q.kick = 0; q.yaw = q.home; } this.root.visible = true; }
  aim(p, dt, up = .3) { for (const q of this.guns) { const l = this.root.worldToLocal(V().copy(p)).sub(q.g.position), yaw = Math.atan2(-l.x, -l.z); let d = Math.atan2(Math.sin(yaw - q.yaw), Math.cos(yaw - q.yaw)); q.yaw += clamp(d, -dt * .7, dt * .7); q.up += (up - q.up) * Math.min(1, dt * 2); } }
  muzzle(i, out = V()) { const q = this.guns[i % this.guns.length]; return q.b.localToWorld(out.set(0, 0, -18)); }
  tick(dt, t) {
    for (const q of this.guns) { q.kick = Math.max(0, q.kick - dt * 1.4); q.g.rotation.y = q.yaw; q.b.rotation.x = q.up; q.b.position.z = q.kick * 2.2; }
    this.rock = Math.max(0, this.rock - dt); const s = this.dead ? 0 : 1; this.fore.rotation.z = this.aft.rotation.z = s * (Math.sin(t * .5 + this.rad) * .012 + Math.sin(this.rock * 9) * this.rock * .035);
    if (!this.dead) return; const k = this.sink += dt, a = smooth(k, 0, 7), b = smooth(k, 3, 16), H = this.S.deck + 26;
    this.fore.rotation.x = a * .32 + b * .55; this.fore.position.y = -b * H * 1.9 - a * 3; this.fore.position.z = -a * 8; this.fore.rotation.z = a * .16;
    this.aft.rotation.x = -a * .22 - b * .62; this.aft.position.y = -b * H * 2.1 - a * 2; this.aft.position.z = a * 10; this.aft.rotation.z = -a * .3;
    for (const [i, q] of this.guns.entries()) if (q.g.visible) { const m = this.S.guns[i][2] < 0 ? this.fore : this.aft, [x, y, z] = this.S.guns[i]; q.g.position.set(x, y, z).applyEuler(m.rotation).add(m.position); q.g.rotation.set(m.rotation.x, q.yaw, m.rotation.z, 'XYZ'); }
    if (k > 19) { this.fore.visible = this.aft.visible = false; for (const q of this.guns) q.g.visible = false; }
  }
}
