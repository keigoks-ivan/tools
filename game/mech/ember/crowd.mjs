// 一大群友軍：一百多個人往前衝、蹲下、中彈倒地、跳過壕溝。身體、大腿、小腿各一次畫完，姿勢每幀在這裡算
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), rr = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
const UP = V(0, 1, 0), _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _t = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = V(), _s = V(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
// 跑一個循環（兩步）裡，大腿往前抬多少、膝蓋彎多少（弧度）。前三成五腳踩在地上往後推，後面收腿往前擺
const GAIT = [[0, .60, .34], [.10, .42, .66], [.22, .08, .54], [.35, -.42, .30], [.45, -.40, .82], [.56, .02, 1.62], [.70, .66, 1.78], [.84, .92, 1.06], [.94, .74, .42], [1, .60, .34]];
export function gait(p) { p -= Math.floor(p); let i = 1; while (GAIT[i][0] < p) i++; const [a, t0, k0] = GAIT[i - 1], [b, t1, k1] = GAIT[i], q = (p - a) / (b - a), e = q * q * (3 - 2 * q); return [t0 + (t1 - t0) * e, k0 + (k1 - k0) * e]; }
// 這兩個角度下，鞋底比髖部低多少
export function reach(th, kn) { const a = kn - th, c = Math.cos(a), s = Math.sin(a); return .03 + .42 * Math.cos(th) + Math.max(.495 * c + .17 * s, .495 * c - .07 * s); }
export const STRIDE = 2.8;
export function clothMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0, flatShading: false }); m.customProgramCacheKey = () => 'crowd-cloth-3';
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCp; float cwh(vec3 p){ return fract(sin(dot(p, vec3(12.7, 78.2, 37.7))) * 43758.5); } float cwn(vec3 p){ vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(mix(cwh(i), cwh(i + vec3(1,0,0)), f.x), mix(cwh(i + vec3(0,1,0)), cwh(i + vec3(1,1,0)), f.x), f.y), mix(mix(cwh(i + vec3(0,0,1)), cwh(i + vec3(1,0,1)), f.x), mix(cwh(i + vec3(0,1,1)), cwh(i + vec3(1,1,1)), f.x), f.y), f.z); }').replace('#include <color_fragment>', 'diffuseColor.rgb = pow(vColor.rgb, vec3(2.2)) * (.62 + .42 * cwn(vCp * 7.) + .26 * cwn(vCp * 31.) + .12 * cwn(vCp * 120.)) * mix(.30, 1., vColor.a);'); }; return m;
}
export class Crowd {
  constructor(pack, n, { height, over = null, troop = null } = {}) {
    this.troop = troop; this.close = 0; this.eye = { x: 0, z: 0 };
    this.n = this.cap = n; this.height = height; this.over = over; this.root = new THREE.Group(); this.root.name = '衝鋒的友軍'; const mat = this.mat = clothMaterial(), mk = (k, c) => { const m = new THREE.InstancedMesh(pack[k].geo, mat, c); m.name = k; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.userData.k = pack[k].scale; this.root.add(m); return m; };
    this.half = Math.ceil(n / 2); this.bodies = [mk('sBody', this.half), mk('sBody2', this.half)]; this.thigh = mk('sThigh', n * 2); this.shin = mk('sShin', n * 2);
    this.men = Array.from({ length: n }, (_, i) => ({ i, x: 0, y: 0, z: 0, yaw: 0, ph: Math.random(), v: 0, vmax: rr(4.7, 6.3), lane: 0, stop: 0, st: 'off', t: 0, run: 0, low: 0, s: rr(.96, 1.05), dx: rr(-1, 1), fire: rr(0, 4), fall: 1, lean: rr(-.05, .08), jump: 0 }));
    const c = new THREE.Color(); this.men.forEach((m) => { const k = rr(.82, 1.12); this.bodies[m.i % 2].setColorAt(m.i >> 1, c.setRGB(k, k * rr(.95, 1.02), k * rr(.86, 1))); });
  }
  // 沿著海岸鋪開；front＝大家現在能衝到的 z
  reset({ x = 40, z0 = -14, z1 = 2, clear = 3.5 } = {}) { this.off(); for (const m of this.men) { if (m.i >= this.cap) continue; m.lane = rr(-x, x); if (Math.abs(m.lane) < clear) m.lane = Math.sign(m.lane || 1) * rr(clear, x); m.x = m.lane; m.z = rr(z0, z1); m.st = 'run'; m.t = 0; m.fall = 0; m.low = 0; m.wait = rr(0, 2.2); m.stop = rr(-7, 0); m.v = 0; m.up = 0; m.ladder = null; } for (const q of this.climb?.at || []) { q.line = []; q.free = 0; } }
  // 倒的方向每個人不同；旁邊已經躺了人就不再倒，屍體不會疊成一堆
  fell(m, dir = 1) { if (m.st === 'down' || m.up || m.jump > .05) return; let n = 0; for (const o of this.men) if (o.st === 'down') { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < 2.4) return; if (d < 12) n++; } if (n > 5) return; m.twist = rr(-1.3, 1.3); m.ladder?.line.includes(m) && m.ladder.line.splice(m.ladder.line.indexOf(m), 1); m.st = 'down'; m.t = 0; m.dir = dir; m.roll = rr(-.5, .5); }
  // 爆炸：附近的人被炸倒
  blast(x, z, r) { for (const m of this.men) if (m.st !== 'down' && m.st !== 'off' && Math.hypot(m.x - x, m.z - z) < r) this.fell(m, m.z > z ? 1 : -1); }
  update(dt, { front = 20, rate = .02, eye, back = -13, gone = 1e9, fire = null } = {}) {
    const shots = []; this.clock = (this.clock || 0) + dt; this.rank(eye); this.spread(dt); this.troop?.begin(); for (const m of this.men) {
      if (m.st === 'off') continue; m.t += dt;
      if (m.st === 'down') { m.fall = Math.min(1, m.fall + dt * 2.6); if (m.t < .8) m.yaw += (m.twist || 0) * dt / .8; m.v = damp(m.v, 0, 5, dt); m.z += m.v * dt * m.dir; if (!this.keep && m.t > 9 && (m.z < eye.z - 14 || Math.hypot(m.x - eye.x, m.z - eye.z) > 34)) { m.x = m.lane; m.z = back + rr(-5, 2); m.st = 'run'; m.fall = 0; m.t = 0; m.wait = rr(0, 4); m.ladder = null; } }
      else if (m.up) this.scale(m, dt);
      else {
        const top = this.climb && front > this.climb.z1 && m.z < this.climb.z0 + .1, goal = this.stand ? this.stand(m.x, front + m.stop) : front + m.stop, far = goal - m.z; m.wait -= dt; if (far > 2.5 && m.wait < 0) m.go = true; if (far < .3) { if (m.go) m.wait = rr(.1, 1.6); m.go = false; }
        const wet = m.y < .9 ? .55 : 1; m.v = damp(m.v, m.go ? m.vmax * wet : 0, m.go ? 3 : 7, dt); m.z += m.v * dt; m.x += (m.lane + Math.sin(m.z * .13 + m.i) * (top || this.climb && m.z > this.climb.z0 ? .5 : 2.2) - m.x) * Math.min(1, dt * .8) * (m.go ? 1 : 0); m.yaw = damp(m.yaw, m.go ? Math.sin(m.z * .4 + m.i) * .16 : m.dx * .18, 5, dt);
        m.queue = false; if (top) this.toLadder(m, dt);
        if (m.go && m.z > back + 8 && Math.random() < rate * dt) this.fell(m); if (m.z > gone) { m.z = back; m.x = m.lane; }
        if (!m.go && (m.fire -= dt) < 0) { m.fire = rr(1.2, 5); if (shots.length < 1) shots.push(m); }
        const d = Math.hypot(m.x - eye.x, m.z - eye.z); if (d < 3.4 && m.st !== 'down') { const s = Math.sign(m.x - eye.x || m.dx) * dt * (3.8 - d) * 3; m.x += s; m.lane += s; }
      }
      const g = this.height(m.x, m.z), o = this.over ? this.over(m.x, m.z) : 0; m.jump = damp(m.jump, o, 16, dt); if (!m.up) m.y = damp(m.y || g, g, 14, dt); m.run = clamp(m.v / 5, 0, 1); m.low = damp(m.low, (m.go && !m.queue) || m.st === 'down' ? 0 : 1, 6, dt); m.ph += dt * Math.max(m.v, 0) / STRIDE * (m.jump > .1 ? .35 : 1); this.pose(m);
    }
    for (const b of [...this.bodies, this.thigh, this.shin]) b.instanceMatrix.needsUpdate = true; this.troop?.end(); if (fire) for (const m of shots) { m.kick = 1; fire(m); }
  }
  // 海堤：挑最近的梯子，一個接一個爬上去
  toLadder(m, dt) {
    const L = this.climb; if (!m.ladder) { let d = 1e9; for (const q of L.at) { const e = Math.abs(q.x - m.x) + q.line.length * 1.4; if (e < d) { d = e; m.ladder = q; } } m.ladder.line.push(m); m.lane = m.ladder.x; }
    const q = m.ladder, k = q.line.indexOf(m), z = L.z0 - (k ? .5 + k * 1.25 : 0), x = q.x + (k ? (k % 2 ? .55 : -.55) : 0); if (m.z < z - 7) return; m.x += clamp(x - m.x, -1, 1) * dt * 5; if (m.z < z - .1) return; m.z = damp(m.z, z, 8, dt); m.v = 0; m.queue = true;
    if (k || Math.abs(m.x - q.x) > .3 || this.clock < q.free) return; q.free = this.clock + .75; q.line.shift(); m.up = .001; m.y0 = m.y;
  }
  scale(m, dt) { const L = this.climb, k = m.up += dt / 1.7, a = Math.min(1, k / .8), b = clamp((k - .72) / .28, 0, 1); m.x = damp(m.x, m.ladder.x, 9, dt); m.yaw = damp(m.yaw, 0, 9, dt); m.y = lerp(m.y0, L.y, a); m.z = L.z0 + a * L.lean + b * (L.z1 - L.z0 - L.lean); m.v = 2.4; if (k >= 1) { m.up = 0; m.lane = m.ladder.x + rr(-1, 1); m.v = 4; } }
  // 離鏡頭最近的一批用完整的人物模型；換手的距離留一點餘地，不會來回跳
  rank(eye) { if (!this.troop) return; const L = this.men.filter((m) => m.st !== 'off'); for (const m of L) m.d = Math.hypot(m.x - eye.x, m.z - eye.z) - (m.real ? 1.5 : 0); L.sort((a, b) => a.d - b.d); L.forEach((m, i) => (m.real = i < this.close && m.d < 60)); }
  // 停下來的人不要疊在一起
  // 也繞開障礙物
  spread(dt) { for (const m of this.men) if (m.st === 'run' && !m.up) for (const [x, z, r] of this.avoid || []) { const dx = m.x - x, dz = m.z - z; if (Math.abs(dz) > r + 1.2 || Math.abs(dx) > r) continue; const k = (dx < 0 ? -1 : 1) * dt * 4.5 * (1 - Math.abs(dx) / r + .25); m.x += k; m.lane += k; } const L = this.men.filter((m) => m.real && m.st === 'run'); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 1.9) { const k = (1.9 - d) * dt * 2.2 * (dx < 0 || !dx && i % 2 ? -1 : 1); a.x -= k; b.x += k; a.lane -= k; b.lane += k; } } }
  // 倒下的人順著地面躺：量身體會壓到的那塊地，邊倒邊轉過去
  rest(m) {
    if (m.st !== 'down') { m.tilt = null; return null; } if (m.tilt && m.t > 2.2) return m.tilt;
    const s = Math.sin(m.yaw), c = Math.cos(m.yaw), L = 1.7 * (m.dir || 1), h = (f, r) => this.height(m.x + s * f + c * r, m.z + c * f - s * r), up = (h(L, 0) - h(0, 0)) / L, side = (h(L * .5, .4) - h(L * .5, -.4)) / .8;
    const n = _p.set(-(s * up + c * side), 1, -(c * up - s * side)).normalize(); return m.tilt = (m.tilt || new THREE.Quaternion()).identity().slerp(_q.setFromUnitVectors(UP, n), clamp(m.t * 1.3, 0, 1));
  }
  pose(m) {
    if (m.real) { m.kick = Math.max(0, (m.kick || 0) - .08); if (this.troop.put(m.x, m.y + m.jump, m.z, m.yaw, m.s, m.ph, m.st === 'down' ? 0 : m.low, m.kick, m.st === 'down' ? m.t : -1, m.dir, this.rest(m))) return this.blank(m); }
    const { run, low, fall, s } = m, a = m.ph * TAU, f = fall * fall * (3 - 2 * fall), legs = [0, 1].map((k) => { const [t, n] = gait(m.ph + k * .5); return [lerp(lerp(-.06 - t * run, k ? -1.45 : -.25, low), k ? -.25 : .1, f), lerp(lerp(.12 + n * run, k ? 1.5 : 1.75, low), k ? .7 : .15, f) + (m.jump > .2 ? .35 : 0)]; }), hip = lerp(lerp(Math.max(reach(...legs[0]), reach(...legs[1])) + .02 * run, .52, low), .20, f), lean = lerp(run * .34 + low * .16 + m.lean, 1.50 * (m.dir || 1), f), i = m.i;
    _q.setFromEuler(_e.set(lean, m.yaw + Math.sin(a) * .10 * run, (m.roll || 0) * f + Math.cos(a) * .04 * run)); _b.compose(_p.set(m.x, m.y + hip * s + m.jump, m.z), _q, _s.setScalar(s)); const B = this.bodies[i % 2]; B.setMatrixAt(i >> 1, _m.copy(_b).scale(_s.setScalar(B.userData.k)));
    _q.setFromEuler(_e.set(f * 1.5 * (m.dir || 1), m.yaw, (m.roll || 0) * f)); _b.compose(_p, _q.clone(), _s.setScalar(s)); _p.set(m.x, m.y + hip * s + m.jump, m.z); _b.setPosition(_p);
    for (const k of [0, 1]) {
      const [th, kn] = legs[k], id = i * 2 + k;
      _t.copy(_b).multiply(_m.makeTranslation(k ? .092 : -.092, -.03, 0)).multiply(_m.makeRotationX(th)); this.thigh.setMatrixAt(id, _m.copy(_t).scale(_s.setScalar(this.thigh.userData.k))); _t.multiply(_m.makeTranslation(0, -.42, 0)).multiply(_m.makeRotationX(kn)); this.shin.setMatrixAt(id, _m.copy(_t).scale(_s.setScalar(this.shin.userData.k)));
    }
  }
  blank(m) { this.bodies[m.i % 2].setMatrixAt(m.i >> 1, ZERO); for (const k of [0, 1]) { this.thigh.setMatrixAt(m.i * 2 + k, ZERO); this.shin.setMatrixAt(m.i * 2 + k, ZERO); } }
  show(on) { if (this.troop) this.troop.root.visible = on; this.root.visible = on; } off() { this.troop?.begin(); this.troop?.end(); for (const m of this.men) { m.st = 'off'; this.bodies[m.i % 2].setMatrixAt(m.i >> 1, ZERO); for (const k of [0, 1]) { this.thigh.setMatrixAt(m.i * 2 + k, ZERO); this.shin.setMatrixAt(m.i * 2 + k, ZERO); } } for (const b of [...this.bodies, this.thigh, this.shin]) b.instanceMatrix.needsUpdate = true; }
}
