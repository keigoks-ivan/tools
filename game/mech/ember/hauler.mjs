// 第一台機甲：卡車頭工程機。左手鏟斗、右手鑽頭；走路用兩段腿的反解，駕駛艙和外觀共用同一副骨架
import * as THREE from 'three';
import { solo } from './scrap.mjs';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const RIG = { hip: 4.18, thigh: 2.0, shin: 1.95, foot: .43, gap: 1.02, stride: 3.5, shoulder: 2.02, armY: 1.62, upper: 2.1, fore: 1.9, eye: [0, 1.80, .02] };
// 兩段骨頭構到 (z, y)（相對髖，往下是負）：回傳大腿、小腿繞 X 的角度；膝蓋往前
export function legIK(z, y, a = RIG.thigh, b = RIG.shin) {
  const L = clamp(Math.hypot(z, y), .4, a + b - .01), base = Math.atan2(-z, -y), k = Math.acos(clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1)), n = Math.acos(clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1));
  return [base - k, Math.PI - n];
}
// 走路：一隻腳在地上往後滑，另一隻抬起往前擺。u＝0..1，回傳 [前後, 抬高]
export function footPath(u, reach) { u = ((u % 1) + 1) % 1; if (u < .6) return [reach * (1 - 2 * u / .6), 0]; const k = (u - .6) / .4, e = k * k * (3 - 2 * k); return [reach * (2 * e - 1), Math.sin(k * Math.PI)]; }

export class Hauler {
  constructor(pack, mat) {
    const root = this.root = new THREE.Group(), g = (k) => solo(pack[k], mat, '工程機 ' + k), at = (p, o, x, y, z) => { o.position.set(x, y, z); p.add(o); return o; }; root.name = '卡車頭工程機';
    this.glassMat = new THREE.MeshStandardMaterial({ color: 0x10181b, roughness: .08, metalness: .1, envMapIntensity: 1.6 }); this.lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4, 2.6) });
    this.hips = at(root, g('pelvis'), 0, RIG.hip, 0); this.legs = [1, -1].map((s) => { const th = at(root, g(s > 0 ? 'thighL' : 'thighR'), s * RIG.gap, RIG.hip, 0), sh = at(th, g('shin'), 0, -RIG.thigh, 0), ft = at(sh, g('foot'), 0, -RIG.shin, 0); if (s < 0) { sh.children[0].scale.x *= -1; } return { s, th, sh, ft }; });
    this.torso = at(this.hips, new THREE.Group(), 0, .72, 0); this.shellParts = [at(this.torso, g('cab'), 0, 0, 0)]; const gl = solo(pack.cabGlass, this.glassMat, '車窗'); this.torso.add(gl); this.shellParts.push(gl);
    this.lamps = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.CircleGeometry(.17, 20), this.lampMat); m.position.set(s * 1.06, .78, 1.245); this.torso.add(m); this.shellParts.push(m); return m; });
    this.inside = new THREE.Group(); this.inside.position.set(...RIG.eye); this.torso.add(this.inside); this.inside.add(g('cockpit')); this.wheel = g('wheel'); this.wheel.rotation.order = 'YXZ'; at(this.inside, this.wheel, 0, -.60, .72); this.wheel.rotation.x = .55;
    const crack = solo(pack.crack, new THREE.MeshBasicMaterial({ color: 0xe8eef0, transparent: true, opacity: .34, depthWrite: false }), '玻璃裂痕'); at(this.inside, crack, 0, 0, 1.12); crack.children[0].castShadow = false;
    this.arms = [1, -1].map((s) => { const up = at(this.torso, new THREE.Group(), s * RIG.shoulder, RIG.armY, 0), u = g(s > 0 ? 'armL' : 'armR'); up.add(u); const fo = at(up, g(s > 0 ? 'foreL' : 'foreR'), s * .42, -RIG.upper, 0), tool = at(fo, g(s > 0 ? 'bucket' : 'drill'), 0, -RIG.fore, 0); up.rotation.order = 'YXZ'; return { s, up, fo, tool }; });
    [this.left, this.right] = this.arms; this.phase = 0; this.move = 0; this.spin = 0; this.spinV = 0; this.lift = 0; this.thrust = 0; this.lean = 0; this.roll = 0; this.fall = 0; this.dip = 0; this.cabin(false);
  }
  cabin(on) { this.inside.visible = on; for (const o of this.shellParts) o.visible = !on; this.seated = on; }
  // v＝往前的速度、side＝往左的速度；drill 0..1、lift 0..1（鏟斗舉起）、grab＝有東西在鏟斗裡
  update(dt, { v = 0, side = 0, turn = 0, drill = 0, lift = 0, grab = 0, push = 0, look = 0, press = 0 } = {}) {
    const speed = Math.hypot(v, side), want = clamp(speed / 5, 0, 1), before = this.phase; this.move = damp(this.move, Math.max(want, Math.abs(turn) > .25 ? .22 : 0), 6, dt); this.phase += dt * Math.max(speed / RIG.stride, Math.abs(turn) > .25 ? .8 : 0); let step = 0;
    const reach = RIG.stride * .6 * .5 * clamp(speed / 5, .12, 1.15) * this.move, dirZ = speed > .1 ? v / speed : 0, dirX = speed > .1 ? side / speed : 0, bob = Math.abs(Math.sin(this.phase * Math.PI * 2)) * .13 * this.move; this.dip = damp(this.dip, 0, 7, dt);
    const drop = .04 + bob + this.dip + this.fall * 2.1, hy = RIG.hip - drop; this.hips.position.y = hy; this.hips.position.x = Math.sin(this.phase * Math.PI * 2) * .10 * this.move; this.hips.rotation.z = Math.sin(this.phase * Math.PI * 2) * .025 * this.move + this.roll * .4;
    for (const L of this.legs) {
      const u = this.phase + (L.s > 0 ? 0 : .5), [f, up] = footPath(u, reach), z = f * dirZ, x = f * dirX, y = up * .62 * this.move, [a, b] = legIK(z + .02, -(hy - RIG.foot - y)); L.th.position.set(L.s * RIG.gap + this.hips.position.x, hy, 0); L.th.rotation.set(a, 0, x * .24 * .9 + this.fall * L.s * .1); L.sh.rotation.x = b; L.ft.rotation.set(-a - b + up * .25 * dirZ * this.move, 0, -x * .22);
      if (Math.floor(u) !== Math.floor(before + (L.s > 0 ? 0 : .5)) && this.move > .12) { step = L.s; this.dip = .07 * this.move; }
    }
    this.press = damp(this.press || 0, press, 5, dt); this.lift = damp(this.lift, lift, lift > this.lift ? 13 : 6, dt); this.thrust = damp(this.thrust, drill, 9, dt); this.spinV = damp(this.spinV, drill ? 26 : 0, drill ? 5 : 1.6, dt); this.spin += this.spinV * dt; this.lean = damp(this.lean, clamp(v / 8, -1, 1) * .05 + this.thrust * .05 + push, 5, dt);
    this.torso.rotation.set(this.lean + this.fall * .22, 0, this.roll); this.torso.position.z = this.thrust * .12; this.wheel.children[0].rotation.y = damp(this.wheel.children[0].rotation.y, -look * 6 - side * .08, 6, dt);
    const sw = Math.sin(this.phase * Math.PI * 2) * .10 * this.move, buzz = this.thrust * .012, j = () => (Math.random() - .5) * buzz, k = this.lift, t = this.thrust, G = grab, L = this.left, R = this.right;
    // 平常：兩手往前半伸。鑽：右臂往前頂、往中間收。舉：左臂抬到擋風玻璃前面，斗背朝外
    L.up.rotation.set(lerp(-.72 + sw, lerp(-1.16, -1.10, G), k), lerp(-.10, -.40, k), 0); L.fo.rotation.set(lerp(-.86, lerp(-.50, -.52, G), k), 0, 0); L.tool.rotation.set(lerp(.10, lerp(-.35, .25, G), k), 0, 0);
    R.up.rotation.set(lerp(-.78 - sw, -1.24, t) + j(), lerp(.10, .33, t) + j(), 0); R.fo.rotation.set(lerp(-.90, -.42, t) + j(), 0, 0); R.tool.rotation.set(0, 0, 0); if (this.press > .01) { const q = this.press; for (const A of this.arms) { A.up.rotation.x = lerp(A.up.rotation.x, -1.75, q); A.up.rotation.y = lerp(A.up.rotation.y, A.s * -.16, q); A.fo.rotation.x = lerp(A.fo.rotation.x, -.95, q); } L.tool.rotation.x = lerp(L.tool.rotation.x, 1.1, q); } R.tool.children[0].rotation.y = -this.spin;
    return step;
  }
  tip(which, out = V()) { const o = which === 'drill' ? this.right.tool : this.left.tool; o.updateWorldMatrix(true, false); return out.set(0, which === 'drill' ? -2.8 : -1.5, which === 'drill' ? 0 : .3).applyMatrix4(o.matrixWorld); }
  eye(out = V()) { this.inside.updateWorldMatrix(true, false); return out.set(0, .12, -.14).applyMatrix4(this.inside.matrixWorld); }
}
