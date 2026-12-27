// 第一人稱的手臂：一隻右手的模型（dev/arms-src/arms.py），左手是鏡像。
//   每隻手只要給「手腕位置、手的朝向、每根指頭的角度」，手肘、上臂、前臂的扭轉自己算。
//   手座標：手指 −Z、手背 +Y、拇指 −X、手肘在 +Z。左手的位置與朝向一律用鏡像後的座標（x 變號）
import * as THREE from 'three';
import { GLTFLoader } from '../../lib/addons/loaders/GLTFLoader.js';
import { DIGITS, JOINTS } from './grips.mjs';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const WRIST_TWIST = .120, ELBOW = .262, SHOULDER = .560, UPPER = SHOULDER - ELBOW;
const X = V(1, 0, 0), _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4();
const PAD = V(.72, -.69, 0).normalize();

let asset = null;
export async function loadArms(L = new GLTFLoader()) {
  if (asset) return;
  try { asset = (await L.loadAsync(new URL('./assets/models/pilot_arms.glb', import.meta.url).href)).scene; }
  catch (e) { console.warn('[arms] 載入失敗，第一人稱只畫槍', e); }
}

// 每節手指的彎曲軸；拇指往掌心收，其他四指繞指節線
const AXES = {};
for (const k of DIGITS) AXES[k] = [0, 1, 2].map((i) => {
  if (k === 'T') return _a.fromArray(JOINTS.T[i + 1]).sub(_b.fromArray(JOINTS.T[i])).normalize().cross(PAD).normalize().clone();
  const y = JOINTS.yaw[k] * Math.PI / 180; return V(-Math.cos(y), 0, -Math.sin(y));
});

class Side {
  constructor(left) {
    this.left = left; this.root = new THREE.Group(); if (left) this.root.scale.x = -1;
    this.bones = {}; const list = [];
    const bone = (n, p, parent, origin) => { const b = new THREE.Bone(); b.name = n; b.position.copy(p); if (origin) b.position.sub(origin); (parent || this.root).add(b); this.bones[n] = b; list.push(b); return b; };
    const H = bone('Hand', V()); bone('Twist', V(0, 0, WRIST_TWIST)); bone('Fore', V(0, 0, ELBOW)); bone('Upper', V(0, 0, SHOULDER));
    for (const k of DIGITS) { let up = H, o = V(); for (let i = 0; i < 3; i++) { const p = V().fromArray(JOINTS[k][i]); up = bone(k + (i + 1), p, up, o); o = p; } }
    this.root.updateMatrixWorld(true);
    this.inverse = Object.fromEntries(list.map((b) => [b.name, new THREE.Matrix4().copy(this.root.matrixWorld).invert().multiply(b.matrixWorld).invert()]));
    this.meshes = [];
    asset?.traverse((o) => {
      if (!o.isMesh) return;
      const kind = o.name.split('__'); if (kind[0] === 'watch' && !left) return;
      const names = o.skeleton.bones.map((b) => b.name), m = new THREE.SkinnedMesh(o.geometry, material(o, kind[1]));
      m.bind(new THREE.Skeleton(names.map((n) => this.bones[n]), names.map((n) => this.inverse[n].clone())), new THREE.Matrix4());
      m.frustumCulled = false; m.castShadow = m.receiveShadow = false; this.root.add(m); this.meshes.push(m);
    });
    // 肩膀（鏡頭座標；左手已鏡像）、手肘平常往外往下
    this.shoulder = V(.175, -.235, .055); this.pole = V(.55, -1, .15);
    this.p = V(.2, -.4, -.2); this.q = new THREE.Quaternion(); this.f = Object.fromEntries(DIGITS.map((k) => [k, [0, 0, 0, 0]]));
  }
  solve() {
    const B = this.bones, P = this.p, Q = this.q, S = _a.copy(this.shoulder);
    // 手伸太遠時肩膀跟著往前送，手永遠留在槍上
    const reach = (UPPER + ELBOW) * .985; _b.subVectors(P, S); const far = _b.length(); if (far > reach) S.addScaledVector(_b, (far - reach) / far);
    const D = _b.subVectors(P, S), d = Math.max(.12, D.length()); D.divideScalar(D.length());
    // 手肘的方向：平常的位置，加上順著手背後方，手腕就不會折得不自然
    const e = _c.set(0, 0, 1).applyQuaternion(Q).multiplyScalar(1.15).add(this.pole); e.addScaledVector(D, -e.dot(D)).normalize();
    const along = (UPPER * UPPER - ELBOW * ELBOW + d * d) / (2 * d), out = Math.sqrt(Math.max(.0004, UPPER * UPPER - along * along));
    const E = _d.copy(S).addScaledVector(D, along).addScaledVector(e, out);
    aim(B.Upper, S, E, e);
    // 前臂：先照手肘的平面擺（拇指朝上＝自然位置），再把手的翻轉分攤到前臂，袖子才不會扭成麻花
    aim(B.Fore, E, P, e);
    const twist = roll(_q.copy(B.Fore.quaternion).invert().multiply(Q)), base = _r.copy(B.Fore.quaternion);
    B.Fore.quaternion.copy(base).multiply(_q.setFromAxisAngle(_e.set(0, 0, 1), twist * .22));
    B.Twist.quaternion.copy(base).multiply(_q.setFromAxisAngle(_e, twist * .68)); B.Twist.position.lerpVectors(P, E, WRIST_TWIST / ELBOW);
    B.Hand.position.copy(P); B.Hand.quaternion.copy(Q);
    for (const k of DIGITS) {
      const a = this.f[k], ax = AXES[k];
      for (let i = 0; i < 3; i++) B[k + (i + 1)].quaternion.setFromAxisAngle(ax[i], a[i] * Math.PI / 180);
      B[k + 1].quaternion.premultiply(_q.setFromAxisAngle(k === 'T' ? PAD : _e.set(0, 1, 0), a[3] * Math.PI / 180));
    }
  }
}
// 骨頭放在 from、−Z 指向 to、+X 朝 x
function aim(b, from, to, x) {
  const z = new THREE.Vector3().subVectors(from, to).normalize(), xx = new THREE.Vector3().copy(x).addScaledVector(z, -x.dot(z)).normalize();
  b.position.copy(from); b.quaternion.setFromRotationMatrix(_m.makeBasis(xx, new THREE.Vector3().crossVectors(z, xx), z));
}
const roll = (q) => { const a = 2 * Math.atan2(q.z, q.w); return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
const own = new WeakMap(), PLAIN = { mark: { color: 0x8f8877, roughness: .82 }, glass: { color: 0x05080b, roughness: .12, metalness: .3 } };
function material(o, kind) {
  if (own.has(o)) return own.get(o);
  let m = o.material;
  if (kind.startsWith('glow')) m = new THREE.MeshBasicMaterial({ color: new THREE.Color(.35, 1.1, 1.4) });
  else if (PLAIN[kind]) m = new THREE.MeshStandardMaterial(PLAIN[kind]);
  else { m.envMapIntensity = 1.5; m.color.setScalar(1.7);   // 深色手套在室內才看得出皮革和縫線
    for (const t of ['map', 'normalMap', 'roughnessMap']) if (m[t]) m[t].anisotropy = 8; }
  own.set(o, m); return m;
}

export class Arms {
  constructor() { this.root = new THREE.Group(); this.R = new Side(false); this.L = new Side(true); this.root.add(this.R.root, this.L.root); }
  update() { this.R.solve(); this.L.solve(); }
}
