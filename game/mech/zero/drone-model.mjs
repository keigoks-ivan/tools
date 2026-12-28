// 無人機模型：四個涵道風扇、折面機身、機腹雲台、兩管機砲、兩具飛彈莢艙。全部程式生成，同材質併成一個網格
//   自己的（藍燈、灰）和敵人的（紅燈、軍綠）共用零件；飛行畫面下緣看得到的機砲也用同一套（gunRig）
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const FANS = [[.33, .035, .27], [-.33, .035, .27], [.33, .035, -.27], [-.33, .035, -.27]];
export const GUNS = [[.125, -.075, .42], [-.125, -.075, .42]], PODS = [[.215, -.055, .02], [-.215, -.055, .02]];

const flat = (g) => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
const box = (w, h, d, ...p) => at(new THREE.BoxGeometry(w, h, d), ...p);
const tube = (r, l, n = 12, r2 = r) => new THREE.CylinderGeometry(r2, r, l, n).rotateX(Math.PI / 2);   // 沿 +z
function join(list, uvK = 1.4) {
  const g = mergeGeometries(list.map((q) => { const f = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(f.attributes)) if (!['position', 'normal', 'uv'].includes(k)) f.deleteAttribute(k); return f; }), false);
  // 依法線方向貼平面座標：塗裝的線條在每一面都是同樣粗細
  const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay >= ax && ay >= az) u.setXY(i, p.getX(i) * uvK + .5, p.getZ(i) * uvK + .5); else if (ax > az) u.setXY(i, p.getZ(i) * uvK + .5, p.getY(i) * uvK + .5); else u.setXY(i, p.getX(i) * uvK + .5, p.getY(i) * uvK + .5); }
  return g;
}
// 八角斷面沿 z 串起來的折面機身
function hull() {
  const S = [[.40, .045, .012, -.030], [.33, .098, .040, -.055], [.16, .145, .072, -.072], [-.06, .150, .078, -.075], [-.24, .112, .060, -.055], [-.38, .060, .040, -.020]], P = [];
  const ring = ([z, w, t, b]) => { const c = .42; return [[w, b * c], [w, t * c], [w * .62, t], [-w * .62, t], [-w, t * c], [-w, b * c], [-w * .55, b], [w * .55, b]].map(([x, y]) => [x, y, z]); };
  const R = S.map(ring), quad = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < 8; j++) { const k = (j + 1) % 8; quad(R[i][j], R[i + 1][j], R[i + 1][k], R[i][k]); }
  for (const [r, s] of [[R[0], 1], [R[R.length - 1], -1]]) for (let j = 1; j < 7; j++) P.push(...r[0], ...(s > 0 ? r[j] : r[j + 1]), ...(s > 0 ? r[j + 1] : r[j]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
const duct = () => new THREE.LatheGeometry([[.150, -.030], [.158, -.034], [.176, -.018], [.180, .012], [.170, .032], [.158, .036], [.150, .024], [.147, -.004], [.150, -.030]].map(([x, y]) => new THREE.Vector2(x, y)), 28);

function skin() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); let s = 77; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  x.fillStyle = '#c9ccca'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const v = 170 + r() * 60; x.fillStyle = `rgba(${v},${v},${v - 4},.16)`; x.fillRect(r() * 512, r() * 512, 1 + r() * 7, 1 + r() * 2); }
  x.lineWidth = 2; for (const v of [64, 150, 214, 298, 362, 448]) { x.strokeStyle = 'rgba(22,25,27,.62)'; x.beginPath(); x.moveTo(0, v); x.lineTo(512, v); x.moveTo(v, 0); x.lineTo(v, 512); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.moveTo(0, v + 2); x.lineTo(512, v + 2); x.moveTo(v + 2, 0); x.lineTo(v + 2, 512); x.stroke(); }
  x.fillStyle = 'rgba(20,22,24,.75)'; for (let i = 0; i < 90; i++) { const g = [64, 150, 214, 298, 362, 448], a = g[r() * 6 | 0] + 9, b = r() * 512; x.beginPath(); x.arc(r() < .5 ? a : b, r() < .5 ? b : a, 1.7, 0, 7); x.fill(); }
  for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(46,42,36,${.05 + r() * .12})`; x.beginPath(); x.ellipse(r() * 512, r() * 512, 4 + r() * 30, 2 + r() * 8, r() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 26; i++) { const w = 26, y = 230, k = i * w * 1.6; x.fillStyle = '#c98a2b'; if (k < 90) { x.beginPath(); x.moveTo(210 + k, y); x.lineTo(210 + k + w * .8, y); x.lineTo(200 + k + w * .8, y + 14); x.lineTo(200 + k, y + 14); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

let P = null;
function parts() {
  if (P) return P;
  const paint = [hull()], dark = [], lamp = [];
  for (const [x, y, z] of FANS) {
    const s = Math.sign(x), f = Math.sign(z); paint.push(at(duct(), x, y, z));
    paint.push(flat(at(new THREE.CylinderGeometry(.020, .040, .20, 6), s * .175, .022, z * .74, 0, 0, s * Math.PI / 2 * -1)));   // 機臂
    dark.push(at(new THREE.CylinderGeometry(.034, .026, .052, 14), x, y - .002, z), at(new THREE.SphereGeometry(.026, 14, 6, 0, 6.3, 0, 1.57).scale(1, .55, 1), x, y + .024, z));
    for (let i = 0; i < 3; i++) dark.push(box(.142, .007, .016, x + Math.cos(i * 2.094 + .4) * .078, y - .018, z - Math.sin(i * 2.094 + .4) * .078, 0, i * 2.094 + .4, 0));
    lamp.push(box(.026, .008, .010, x + s * .181 * .72, y + .006, z + f * .181 * .72, 0, s * f * -.785, 0));
  }
  // 機背散熱格柵、天線、尾翼
  for (let i = 0; i < 6; i++) dark.push(box(.11, .008, .011, 0, .079, -.03 - i * .024, .25));
  dark.push(at(new THREE.CylinderGeometry(.003, .005, .16, 6), .045, .13, -.26, -.35), at(new THREE.CylinderGeometry(.003, .005, .12, 6), -.045, .115, -.27, -.35));
  for (const s of [-1, 1]) paint.push(flat(box(.010, .105, .105, s * .062, .085, -.335, -.35, 0, s * -.30)));
  // 前方感測窗、起落架
  dark.push(box(.122, .030, .012, 0, .010, .372, -.38)); lamp.push(box(.095, .006, .006, 0, .016, .383, -.38));
  for (const s of [-1, 1]) { dark.push(box(.012, .075, .014, s * .085, -.105, -.12, 0, 0, s * .35), box(.014, .012, .13, s * .098, -.142, -.12)); }
  // 機砲：機匣、砲管、散熱套、砲口制退器
  for (const [x, y, z] of GUNS) {
    dark.push(box(.050, .062, .22, x, y, z - .32), at(tube(.0125, .30, 10), x, y, z - .10), at(tube(.020, .15, 10), x, y, z - .16), at(tube(.019, .045, 8), x, y, z + .035), box(.030, .020, .10, x, y + .040, z - .33));
    for (let i = 0; i < 4; i++) dark.push(at(new THREE.TorusGeometry(.021, .003, 5, 10), x, y, z - .215 + i * .032));
    paint.push(flat(box(.060, .040, .12, x, y + .018, z - .36)));
  }
  const tips = [];
  for (const [x, y, z] of PODS) {
    const s = Math.sign(x); paint.push(flat(box(.072, .058, .25, x, y, z, 0, 0, s * .12)));
    for (const k of [-1, 1]) { dark.push(at(tube(.0165, .02, 12), x + k * .017, y, z + .13)); tips.push([x + k * .017, y, z + .132]); }
  }
  const warhead = join(tips.map((p) => at(new THREE.SphereGeometry(.0125, 10, 6, 0, 6.3, 0, 1.6).rotateX(Math.PI / 2).scale(1, 1, 2), ...p)));
  // 雲台：叉臂在 dark、球和鏡頭另外轉
  dark.push(box(.012, .055, .035, .052, -.088, .20), box(.012, .055, .035, -.052, -.088, .20), box(.115, .014, .06, 0, -.066, .20));
  const ball = join([new THREE.SphereGeometry(.044, 18, 12), at(tube(.024, .022, 16), 0, 0, .040)]), lens = at(new THREE.SphereGeometry(.019, 14, 8).scale(1, 1, .5), 0, 0, .051);
  const blade = join([0, 1, 2, 3, 4].map((i) => { const g = new THREE.BoxGeometry(.112, .003, .026, 3, 1, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const u = (p.getX(j) + .056) / .112, a = .55 - .3 * u, z = p.getZ(j) * (1 - .35 * u), y = p.getY(j); p.setZ(j, z * Math.cos(a)); p.setY(j, y + z * Math.sin(a)); } g.computeVertexNormals(); return at(g, .082, 0, 0).rotateY(i * 1.2566); }));
  const map = typeof document === 'undefined' ? null : skin();
  P = { paint: join(paint), dark: join(dark), lamp: join(lamp), warhead, ball, lens, blade, disc: new THREE.CircleGeometry(.145, 28).rotateX(-Math.PI / 2), map };
  return P;
}

const LOOK = { ally: { paint: 0x434d52, lamp: [.5, 3.2, 4.6], lens: [.3, 1.9, 2.8] }, foe: { paint: 0x3f4430, lamp: [5.5, .5, .25], lens: [6, .45, .25] } };
const mats = {};
function look(kind) {
  if (mats[kind]) return mats[kind];
  const L = LOOK[kind], p = parts();
  return (mats[kind] = {
    paint: new THREE.MeshStandardMaterial({ color: L.paint, map: p.map, roughness: .4, metalness: .5 }), dark: new THREE.MeshStandardMaterial({ color: 0x1b1f22, roughness: .44, metalness: .72 }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(...L.lamp) }), lens: new THREE.MeshBasicMaterial({ color: new THREE.Color(...L.lens) }), warhead: new THREE.MeshStandardMaterial({ color: 0x9c3a22, roughness: .4, metalness: .2 }),
    disc: new THREE.MeshBasicMaterial({ color: 0x10151a, transparent: true, opacity: .20, depthWrite: false, side: THREE.DoubleSide }),
  });
}
// 砲口火光：亮心加五道不等長的焰舌
function flame() {
  if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,214,140,.8)'); g.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128);
  x.filter = 'blur(2px)'; for (const [a, l, w] of [[0, 58, 7], [1.3, 44, 6], [2.5, 54, 7], [3.7, 40, 5], [5.05, 56, 6]]) { x.save(); x.rotate(a); const q = x.createLinearGradient(0, 0, l, 0); q.addColorStop(0, 'rgba(255,236,190,.95)'); q.addColorStop(1, 'rgba(255,110,20,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(0, -w); x.quadraticCurveTo(l * .5, -w * .8, l, 0); x.quadraticCurveTo(l * .5, w * .8, 0, w); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = V(), _s = V(1, 1, 1), UP = V(0, 1, 0);

export class DroneModel {
  constructor(kind = 'ally', scale = 1) {
    const p = parts(), M = look(kind); this.root = new THREE.Group(); this.root.scale.setScalar(scale); this.spin = 0;
    const add = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = cast; this.root.add(o); return o; };
    add(p.paint, M.paint); add(p.dark, M.dark); this.lamp = add(p.lamp, M.lamp, false); this.warhead = add(p.warhead, M.warhead, false);
    this.gimbal = new THREE.Group(); this.gimbal.position.set(0, -.088, .20); this.gimbal.add(new THREE.Mesh(p.ball, M.dark), new THREE.Mesh(p.lens, M.lens)); this.root.add(this.gimbal);
    this.blades = new THREE.InstancedMesh(p.blade, M.dark, 4); this.discs = new THREE.InstancedMesh(p.disc, M.disc, 4); this.discs.userData.noAO = true; this.root.add(this.blades, this.discs);
    FANS.forEach(([x, y, z], i) => this.discs.setMatrixAt(i, _m.makeTranslation(x, y + .012, z))); this.turn(0);
  }
  turn(a) { this.spin += a; FANS.forEach(([x, y, z], i) => this.blades.setMatrixAt(i, _m.compose(_p.set(x, y + .010, z), _q.setFromAxisAngle(UP, this.spin * (i === 0 || i === 3 ? 1 : -1) + i), _s))); this.blades.instanceMatrix.needsUpdate = true; }
  // 飛行姿態：yaw 朝向、pitch 雲台俯仰、bank／lean 隨加速度傾斜
  pose(yaw, pitch, bank, lean) { this.root.rotation.set(lean, yaw, bank, 'YXZ'); this.gimbal.rotation.x = THREE.MathUtils.clamp(-pitch - lean, -.6, 1.4); }
  dispose() { this.root.removeFromParent(); this.blades.dispose(); this.discs.dispose(); }
}

// 飛行畫面裡的機砲：左右各一管伸進畫面，開火後座、砲口火光
export class GunRig {
  constructor(vScene) {
    const M = look('ally'); this.root = new THREE.Group(); this.root.visible = false; this.guns = [];
    const steel = new THREE.MeshStandardMaterial({ color: 0x4b5258, roughness: .34, metalness: .85 }), s0 = [at(tube(.0115, .40, 16), 0, 0, -.18), at(tube(.0185, .062, 16), 0, 0, -.358), at(tube(.0235, .012, 16), 0, 0, -.328), at(tube(.0235, .012, 16), 0, 0, -.385), box(.004, .030, .040, 0, .020, -.358)];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3 + i * .52; s0.push(at(new THREE.BoxGeometry(.012, .005, .020), Math.cos(a) * .0245, Math.sin(a) * .0245, -.06 - i * .034, 0, 0, a + Math.PI / 2)); }
    const d = [box(.050, .062, .24, 0, 0, .10), at(tube(.023, .20, 10), 0, 0, -.11), box(.030, .022, .13, 0, .042, .07), box(.012, .03, .30, .034, -.006, .02)];
    for (let i = 0; i < 9; i++) d.push(box(.030, .007, .012, .045, .034 - i * .0035, .19 - i * .016));   // 彈鏈
    const steelG = join(s0), dark = join(d), paint = join([flat(box(.064, .044, .15, 0, .020, .13)), flat(box(.085, .062, .26, .092, -.012, .12)), flat(box(.10, .016, .10, .05, -.02, .14))]), tip = join([-1, 1].map((k) => at(new THREE.SphereGeometry(.0135, 12, 8, 0, 6.3, 0, 1.6).rotateX(-Math.PI / 2).scale(1, 1, 2), .092 + k * .020, -.012, -.012)));
    this.flashM = new THREE.MeshBasicMaterial({ map: flame(), color: new THREE.Color(5, 3.4, 1.7), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const s of [1, -1]) {
      const g = new THREE.Group(), body = new THREE.Group(); body.add(new THREE.Mesh(dark, M.dark), new THREE.Mesh(paint, M.paint), new THREE.Mesh(tip, M.warhead), new THREE.Mesh(steelG, steel)); g.add(body); g.scale.x = s;
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(.24, .24), this.flashM.clone()); fl.position.z = -.41; g.add(fl);
      g.position.set(s * .315, -.200, -.44); g.rotation.set(.06, s * .10, s * -.12); g.traverse((o) => { o.frustumCulled = false; }); this.root.add(g); this.guns.push({ g, body, fl, k: 0, tips: body.children[2] });
    }
    vScene?.add(this.root);
  }
  kick(i) { this.guns[i].k = 1; }
  update(dt, S) {
    this.root.visible = !!S.active; if (!S.active) return;
    const sway = S.sway; this.root.position.set(-sway.x * .035, -sway.y * .03 + Math.sin(S.t * 31) * .0006, 0); this.root.rotation.set(sway.y * .05, -sway.x * .05, S.bank * .35);
    this.guns.forEach((q, i) => { q.k *= Math.exp(-dt * 26); q.body.position.z = q.k * .05; q.fl.material.opacity = q.k > .45 ? .9 : 0; q.fl.rotation.z = S.t * 90; q.fl.scale.setScalar(.7 + Math.random() * .6); q.tips.visible = S.missiles > (i ? 2 : 0); });
  }
}
