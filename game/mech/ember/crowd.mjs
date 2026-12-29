// 一大群友軍：一百多個人往前衝、蹲下、中彈倒地、跳過壕溝。身體、大腿、小腿各一次畫完，姿勢每幀在這裡算
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), rr = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _t = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = V(), _s = V(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export function clothMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0, flatShading: false }); m.customProgramCacheKey = () => 'crowd-cloth-3';
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCp; float cwh(vec3 p){ return fract(sin(dot(p, vec3(12.7, 78.2, 37.7))) * 43758.5); } float cwn(vec3 p){ vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(mix(cwh(i), cwh(i + vec3(1,0,0)), f.x), mix(cwh(i + vec3(0,1,0)), cwh(i + vec3(1,1,0)), f.x), f.y), mix(mix(cwh(i + vec3(0,0,1)), cwh(i + vec3(1,0,1)), f.x), mix(cwh(i + vec3(0,1,1)), cwh(i + vec3(1,1,1)), f.x), f.y), f.z); }').replace('#include <color_fragment>', 'diffuseColor.rgb = pow(vColor.rgb, vec3(2.2)) * (.62 + .42 * cwn(vCp * 7.) + .26 * cwn(vCp * 31.) + .12 * cwn(vCp * 120.)) * mix(.30, 1., vColor.a);'); }; return m;
}
export class Crowd {
  constructor(pack, n, { height, over = null } = {}) {
    this.n = this.cap = n; this.height = height; this.over = over; this.root = new THREE.Group(); this.root.name = '衝鋒的友軍'; const mat = this.mat = clothMaterial(), mk = (k, c) => { const m = new THREE.InstancedMesh(pack[k].geo, mat, c); m.name = k; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.userData.k = pack[k].scale; this.root.add(m); return m; };
    this.half = Math.ceil(n / 2); this.bodies = [mk('sBody', this.half), mk('sBody2', this.half)]; this.thigh = mk('sThigh', n * 2); this.shin = mk('sShin', n * 2);
    this.men = Array.from({ length: n }, (_, i) => ({ i, x: 0, y: 0, z: 0, yaw: 0, ph: Math.random(), v: 0, vmax: rr(4.7, 6.3), lane: 0, stop: 0, st: 'off', t: 0, run: 0, low: 0, s: rr(.96, 1.05), dx: rr(-1, 1), fire: rr(0, 4), fall: 1, lean: rr(-.05, .08), jump: 0 }));
    const c = new THREE.Color(); this.men.forEach((m) => { const k = rr(.82, 1.12); this.bodies[m.i % 2].setColorAt(m.i >> 1, c.setRGB(k, k * rr(.95, 1.02), k * rr(.86, 1))); });
  }
  // 沿著海岸鋪開；front＝大家現在能衝到的 z
  reset({ x = 40, z0 = -14, z1 = 2, clear = 3.5 } = {}) { this.off(); for (const m of this.men) { if (m.i >= this.cap) continue; m.lane = rr(-x, x); if (Math.abs(m.lane) < clear) m.lane = Math.sign(m.lane || 1) * rr(clear, x); m.x = m.lane; m.z = rr(z0, z1); m.st = 'run'; m.t = 0; m.fall = 0; m.low = 0; m.wait = rr(0, 2.2); m.stop = rr(-7, 0); m.v = 0; } }
  fell(m, dir = 1) { if (m.st === 'down') return; m.st = 'down'; m.t = 0; m.dir = dir; m.roll = rr(-.5, .5); }
  // 爆炸：附近的人被炸倒
  blast(x, z, r) { for (const m of this.men) if (m.st !== 'down' && m.st !== 'off' && Math.hypot(m.x - x, m.z - z) < r) this.fell(m, m.z > z ? 1 : -1); }
  update(dt, { front = 20, rate = .02, eye, back = -13, gone = 1e9, fire = null } = {}) {
    const shots = []; for (const m of this.men) {
      if (m.st === 'off') continue; m.t += dt;
      if (m.st === 'down') { m.fall = Math.min(1, m.fall + dt * 2.6); m.v = damp(m.v, 0, 5, dt); m.z += m.v * dt * m.dir; if (m.t > 9 && (m.z < eye.z - 14 || Math.hypot(m.x - eye.x, m.z - eye.z) > 34)) { m.x = m.lane; m.z = back + rr(-5, 2); m.st = 'run'; m.fall = 0; m.t = 0; m.wait = rr(0, 4); } }
      else {
        const goal = front + m.stop, far = goal - m.z; m.wait -= dt; if (far > 2.5 && m.wait < 0) m.go = true; if (far < .3) { if (m.go) m.wait = rr(.1, 1.6); m.go = false; }
        const wet = m.y < .9 ? .55 : 1; m.v = damp(m.v, m.go ? m.vmax * wet : 0, m.go ? 3 : 7, dt); m.z += m.v * dt; m.x += (m.lane + Math.sin(m.z * .13 + m.i) * 2.2 - m.x) * Math.min(1, dt * .8) * (m.go ? 1 : 0); m.yaw = damp(m.yaw, m.go ? Math.sin(m.z * .4 + m.i) * .16 : m.dx * .18, 5, dt);
        if (m.go && m.z > back + 8 && Math.random() < rate * dt) this.fell(m); if (m.z > gone) { m.z = back; m.x = m.lane; }
        if (!m.go && (m.fire -= dt) < 0) { m.fire = rr(1.2, 5); if (shots.length < 1) shots.push(m); }
        const d = Math.hypot(m.x - eye.x, m.z - eye.z); if (d < 3.4 && m.st !== 'down') { const s = Math.sign(m.x - eye.x || m.dx) * dt * (3.8 - d) * 3; m.x += s; m.lane += s; }
      }
      const g = this.height(m.x, m.z), o = this.over ? this.over(m.x, m.z) : 0; m.jump = damp(m.jump, o, 12, dt); m.y = damp(m.y || g, g, 14, dt); m.run = clamp(m.v / 5, 0, 1); m.low = damp(m.low, m.go || m.st === 'down' ? 0 : 1, 6, dt); m.ph += dt * Math.max(m.v, .0) / 2.9; this.pose(m);
    }
    for (const b of [...this.bodies, this.thigh, this.shin]) b.instanceMatrix.needsUpdate = true; if (fire) for (const m of shots) fire(m);
  }
  pose(m) {
    const { run, low, fall, s } = m, a = m.ph * TAU, f = fall * fall * (3 - 2 * fall), hip = lerp(lerp(.93 + Math.abs(Math.cos(a)) * .06 * run, .52, low), .20, f), lean = lerp(run * .34 + low * .16 + m.lean, 1.50 * (m.dir || 1), f), i = m.i;
    _q.setFromEuler(_e.set(lean, m.yaw + Math.sin(a) * .10 * run, (m.roll || 0) * f + Math.cos(a) * .04 * run)); _b.compose(_p.set(m.x, m.y + hip * s + m.jump, m.z), _q, _s.setScalar(s)); const B = this.bodies[i % 2]; B.setMatrixAt(i >> 1, _m.copy(_b).scale(_s.setScalar(B.userData.k)));
    _q.setFromEuler(_e.set(f * 1.5 * (m.dir || 1), m.yaw, (m.roll || 0) * f)); _b.compose(_p, _q.clone(), _s.setScalar(s)); _p.set(m.x, m.y + hip * s + m.jump, m.z); _b.setPosition(_p);
    for (const k of [0, 1]) {
      const u = a + k * Math.PI, sw = Math.sin(u), up = Math.max(0, Math.cos(u)), th = lerp(lerp(-sw * .95 * run - .10 * run, k ? -1.45 : -.25, low), k ? -.25 : .1, f), kn = lerp(lerp(.12 + up * 1.45 * run + .25 * run, k ? 1.5 : 1.75, low), k ? .7 : .15, f) + (m.jump > .2 ? .6 : 0), id = i * 2 + k;
      _t.copy(_b).multiply(_m.makeTranslation(k ? .092 : -.092, -.03, 0)).multiply(_m.makeRotationX(th)); this.thigh.setMatrixAt(id, _m.copy(_t).scale(_s.setScalar(this.thigh.userData.k))); _t.multiply(_m.makeTranslation(0, -.42, 0)).multiply(_m.makeRotationX(kn)); this.shin.setMatrixAt(id, _m.copy(_t).scale(_s.setScalar(this.shin.userData.k)));
    }
  }
  show(on) { this.root.visible = on; } off() { for (const m of this.men) { m.st = 'off'; this.bodies[m.i % 2].setMatrixAt(m.i >> 1, ZERO); for (const k of [0, 1]) { this.thigh.setMatrixAt(m.i * 2 + k, ZERO); this.shin.setMatrixAt(m.i * 2 + k, ZERO); } } for (const b of [...this.bodies, this.thigh, this.shin]) b.instanceMatrix.needsUpdate = true; }
}
