// 第六章的場景：開在海上的艦隊。船不動，海面的泡沫往後流。根節點原點＝(X0, 0, 0)，高度就是世界高度。
import * as THREE from 'three';
import { harborWater } from '../urban.js';
import { C, kit, skin, Spray } from './dash-set.mjs';
import { Ship, SHIPS, deckAt, beam, jetGeo } from './fleet.mjs';
import { X0, SEA, SCALE, FLEET, FAR, SOLID, HATCH, LAUNCH, CAT, JETS, toShip, toWorld, solidBox } from './boarding-plan.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), none = new THREE.Matrix4().makeScale(0, 0, 0), smooth = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
const _m = new THREE.Matrix4(), _p = V(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = V();
const NAVY = [.12, .14, .155];

// 船身兩邊與船尾的白浪：貼在水面上，一直往船尾流
function wakeMaterial(time) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, L: { value: 1 }, W: { value: 1 }, on: { value: 1 }, sun: { value: new THREE.Color(.52, .53, .55) } }, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 vP; varying float vD; void main(){ vP = position.xz; vec4 e = modelViewMatrix * vec4(position, 1.); vD = -e.z; gl_Position = projectionMatrix * e; }',
    fragmentShader: `varying vec2 vP; varying float vD; uniform float t, L, W, on; uniform vec3 sun;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float s = vP.y / L + .5, x = abs(vP.x); vec2 q = vec2(vP.x, vP.y - t * 19.); float a = n(q * vec2(.16, .06)) * .55 + n(q * vec2(.5, .2)) * .3 + n(q * vec2(1.7, .8)) * .15;
        float hull = W * .5 * min(1., smoothstep(-.02, .36, s) * 1.02), side = x - hull;                       // 離船殼多遠
        float skirt = smoothstep(16. + 12. * s, 0., side) * smoothstep(-.03, .05, s) * step(s, 1.06);
        float arm = smoothstep(9. + s * 7., 0., abs(side - 8. - s * L * .2)) * smoothstep(0., .12, s) * smoothstep(1.7, .4, s) * .62;   // 斜斜往外的浪
        float tail = smoothstep(W * .62, W * .1, x) * smoothstep(.94, 1.02, s) * smoothstep(2.3, 1., s);
        float k = max(max(skirt, arm), tail), f = smoothstep(.72 - k * .5, .95 - k * .38, a + k * .16) * min(1., k * 1.8); f *= on * smoothstep(1500., 500., vD); if (f < .01) discard; gl_FragColor = vec4(sun * (.75 + .5 * a), f * .72); }` });
  return m;
}

// 一艘站得上去的船
class Vessel {
  constructor(set, world, [kind, u, z, ry], i) {
    Object.assign(this, { set, i, kind, u, z, ry, u0: u, k: SCALE[kind], S: SHIPS[kind], gone: false, list: 0 }); this.ship = new Ship(set.root, set.mat, kind); this.ship.root.scale.setScalar(this.k); this.ship.root.rotation.y = ry; this.half = V();
    this.solid = SOLID[kind].map((b) => { const c = solidBox(this, b); c.up = c.top; c.kill = b; world.addCollider(c); return c; });
    this.guns = this.ship.guns.map((g, n) => { const [x, y, zz, s] = this.S.guns[n], c = solidBox(this, [x - 4.2 * s, x + 4.2 * s, zz - 4.4 * s, zz + 4.8 * s, y + 5 * s]); c.up = c.top; world.addCollider(c); return { g, n, box: c, dead: false }; });
    if (HATCH[kind]) { this.hatch = set.hatch(); this.hatch.root.position.set(...HATCH[kind]); this.ship.root.add(this.hatch.root); }
    const L = this.S.L * this.k, w = this.wake = new THREE.Mesh(new THREE.PlaneGeometry(this.S.W * this.k + L * .85, L * 2.9).rotateX(-Math.PI / 2).translate(0, 0, L * .9), wakeMaterial(set.time)); w.material.uniforms.L.value = this.S.L * this.k; w.material.uniforms.W.value = this.S.W * this.k; w.userData.noAO = true; w.renderOrder = 1; w.name = '船浪'; set.root.add(w); this.place();
  }
  place() { this.ship.root.position.set(this.u, SEA, this.z); this.wake.position.set(this.u, SEA + .22, this.z); this.wake.rotation.y = this.ry; }
  reset(gone = false) {
    this.ship.reset(); this.u = this.u0; this.list = 0; this.gone = gone; this.ship.root.visible = !gone; this.wake.visible = !gone; this.wake.material.uniforms.on.value = 1; this.solids(!gone); for (const q of this.guns) { q.dead = false; const r = this.S.guns[q.n][3]; q.g.g.scale.setScalar(r); q.g.up = .14; q.box.top = gone ? -1e4 : q.box.up; }
    if (this.kind === 'battleship') for (const q of this.guns) { q.dead = true; q.g.g.visible = false; q.box.top = -1e4; } if (this.hatch) this.hatch.open(0, true); this.place();
  }
  // 砲塔被踩扁；活著的砲塔會轉過來瞄
  squash(q) { const r = this.S.guns[q.n][3]; q.dead = true; q.box.top = -1e4; q.g.g.scale.set(r * 1.1, r * .32, r * 1.1); q.g.up = -.34; q.g.kick = 0; }
  aim(p, dt) { for (const q of this.guns) { if (q.dead) continue; const g = q.g, l = this.ship.root.worldToLocal(_v.copy(p)).sub(g.g.position), d = Math.atan2(-l.x, -l.z) - g.yaw; g.yaw += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -dt * 1.1, dt * 1.1); g.up += (clamp(Math.atan2(l.y - 5, Math.hypot(l.x, l.z)), -.16, .7) - g.up) * Math.min(1, dt * 3); } }
  solids(on) { for (const b of this.solid) b.top = on ? b.up : -1e4; }
  halfOf(lz) { return lz < 0 ? this.ship.fore : this.ship.aft; }
  inside(lx, lz, m = 0) { const S = this.S; if (Math.abs(lz) > S.L / 2 - m) return false; if (this.kind === 'carrier') return lx > -34 + m && lx < 32 - m; return Math.abs(lx) < Math.max(.5, beam(lz / S.L + .5, S.W, S.fine)) - m; }
  // 這一點的甲板多高；不在船上就是 −Infinity
  height(x, z) {
    if (this.gone) return -Infinity; const r = this.S.L * this.k * .5 + 4; if (Math.abs(x - X0 - this.u) > r || Math.abs(z - this.z) > r) return -Infinity; const [lx, lz] = toShip(this, x, z); if (!this.inside(lx, lz)) return -Infinity;
    const y = this.kind === 'carrier' ? 24.06 : deckAt(this.S, lz), m = this.halfOf(lz); if (!m.rotation.x && !m.position.y) return SEA + y * this.k; return SEA + _v.set(lx, y, lz).applyEuler(m.rotation).add(m.position).y * this.k;
  }
  // 船上的一點換成世界座標；跟著斷掉的那一半動
  at(lx, y, lz, out = V()) { const m = this.halfOf(lz); m.updateWorldMatrix(true, false); return m.localToWorld(out.set(lx, y, lz)); }
  tick(dt, t) {
    if (this.gone) return; const s = this.ship; s.tick(dt, t); if (!s.dead) { s.fore.rotation.z = s.aft.rotation.z = Math.sin(s.rock * 9) * s.rock * .02; s.fore.rotation.x = this.list; s.aft.rotation.x = -this.list; s.fore.position.y = s.aft.position.y = -this.list * 46; } else { this.wake.material.uniforms.on.value = Math.max(0, 1 - s.sink / 6); if (s.sink > 19.5) { this.gone = true; s.root.visible = this.wake.visible = false; this.solids(false); } }
    if (this.hatch) this.hatch.tick(dt, t);
  }
}

export function buildFleet(scene, world) {
  const root = new THREE.Group(); root.name = '跳船艦隊'; root.position.set(X0, 0, 0); scene.add(root); const mat = skin(scene), time = { value: 0 };
  const water = harborWater('x', 9e5), sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 24, 24).rotateX(-Math.PI / 2), water); sea.name = '跳船・海'; sea.receiveShadow = true; sea.userData.noAO = true; sea.position.set(0, SEA, -900); root.add(sea); sea.onBeforeRender = () => { water.userData.seaTime.value = performance.now() * .001; };

  // ---- 彈藥庫的蓋子：兩片往外翻，裡面是燒紅的砲彈
  const bk = kit(); bk.tube(0, .3, 0, 5.4, 5.8, .8, NAVY, 'y', 8); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2; bk.box(Math.cos(a) * 5, .8, Math.sin(a) * 5, .7, .5, 3, i % 2 ? C.amber : C.dark, 0, -a); } const lk = kit(); lk.box(2.2, .15, 0, 4.4, .5, 8, [.24, .27, .28]); lk.box(2.2, .5, 0, 3.6, .3, 6.4, C.steel); lk.box(3.4, .7, 0, .6, .5, 3, C.red); const ck = kit(); ck.tube(0, .75, 0, 4.2, 4.2, .1, [5.5, 1.5, .3], 'y', 8); for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI * 2, r = i ? 2.6 : 0; ck.tube(Math.cos(a) * r, 1, Math.sin(a) * r, .1, .8, 1.3, C.dark, 'y', 10); }
  const HG = [bk.build(), lk.build(), ck.build()]; const hatch = () => { const g = new THREE.Group(), a = new THREE.Mesh(HG[0], mat), core = new THREE.Mesh(HG[2], mat), lids = [-1, 1].map((s) => { const p = new THREE.Group(), m = new THREE.Mesh(HG[1], mat); if (s < 0) m.rotation.y = Math.PI; m.position.x = -s * 4.4; m.castShadow = true; p.position.set(s * 4.4, .9, 0); p.add(m); g.add(p); return p; }); a.castShadow = a.receiveShadow = true; g.add(a, core); core.visible = false; const H = { root: g, want: 0, k: 0, open(v, now) { this.want = v; if (now) { this.k = v; this.tick(0, 0); } }, tick(dt) { this.k += clamp(this.want - this.k, -dt * 2.4, dt * 2.4); core.visible = this.k > .02; lids[0].rotation.z = -this.k * -2.1; lids[1].rotation.z = -this.k * 2.1; } }; return H; };

  const set = { root, mat, time, hatch }; const ships = set.ships = FLEET.map((d, i) => new Vessel(set, world, d, i));
  // 遠處一起開的船：只是背景
  const far = FAR.map(([kind, u, z], i) => { const s = new Ship(root, mat, kind); s.root.scale.setScalar(SCALE[kind]); s.root.position.set(u, SEA, z); const L = SHIPS[kind].L * SCALE[kind], w = new THREE.Mesh(new THREE.PlaneGeometry(L * .9, L * 2.6).rotateX(-Math.PI / 2).translate(0, 0, L * .8), wakeMaterial(time)); w.material.uniforms.L.value = L; w.material.uniforms.W.value = SHIPS[kind].W * SCALE[kind]; w.position.set(u, SEA + .2, z); w.userData.noAO = true; w.name = '船浪'; root.add(w); for (const m of [s.fore, s.aft]) m.castShadow = false; for (const g of s.guns) { g.g.children.forEach((c) => { c.castShadow = false; }); g.up = .3; g.yaw = g.home + (i % 2 ? .6 : -.6); } return s; });

  // ---- 航空母艦上的飛機與彈射器；戰艦上的飛彈箱
  const jets = new THREE.InstancedMesh(jetGeo(), mat, JETS.length); jets.name = '艦載機'; jets.castShadow = jets.receiveShadow = true; jets.frustumCulled = false; root.add(jets);
  const CV = ships[5], BB = ships[6], planes = JETS.map(([x, z, r], i) => { const [wx, wz] = toWorld(CV, x, z), y = SEA + 24.06 * CV.k, box = { x0: wx - 7, x1: wx + 7, z0: wz - 7, z1: wz + 7, top: y + 6 }, p = { ...box, box, gy: y, cx: wx, cz: wz, i, r, hp: 4, st: 0, k: 0, up: y + 6 }; box.bld = p; world.addCollider(box); return p; });
  const drawJet = (p) => { const k = Math.min(1, p.k * 1.6), L = CV.list, on = !CV.gone; if (!on || CV.ship.dead && CV.ship.sink > 3) { jets.setMatrixAt(p.i, none); } else jets.setMatrixAt(p.i, _m.compose(_p.set(p.cx - X0, p.gy - k * 1.1 - L * 0, p.cz), _q.setFromEuler(_e.set(-k * .16, p.r, k * .4)), _s.set(1.35, 1.35 * (1 - k * .5), 1.35))); jets.instanceMatrix.needsUpdate = true; if (jets.instanceColor || k) { jets.setColorAt(p.i, new THREE.Color().setScalar(1 - .88 * k)); jets.instanceColor.needsUpdate = true; } };
  const ak = kit(); ak.box(0, .12, 0, 3.4, .24, 74, C.dark); for (const s of [-1, 1]) ak.box(s * 2, .2, 0, .4, .3, 74, C.amber); ak.box(0, .7, 26, 4.6, 1.1, 5, C.steel); ak.box(0, 1.4, 28, 3, .6, 1, C.red); for (let z = -34; z < 22; z += 4) ak.box(0, .28, z, 1.2, .08, 2, C.lampCyan); ak.box(0, 3.6, 42, 13, 7.2, .7, [.3, .33, .34], -.55); for (const s of [-1, 0, 1]) ak.bar([s * 4, 0, 47], [s * 4, 5, 44], .5, C.steel);
  const cat = new THREE.Mesh(ak.build(), mat); cat.name = '彈射器'; cat.castShadow = cat.receiveShadow = true; cat.position.set(...CAT); CV.ship.fore.add(cat);
  const pk = kit(); pk.box(0, 1, 0, 9, 2, 9, NAVY); pk.box(0, 4.6, -.4, 8, 5.4, 8.4, [.22, .25, .265], .3); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = (i - 1) * 2.5, y = 3.5 + j * 2.5; pk.tube(x, y + 1.2, -4.4, 1, 1, .6, C.dark, 'z', 12); pk.tube(x, y + 1.2, -4.75, .7, .7, .1, C.lampRed.map((v) => v * .5), 'z', 12); } for (const s of [-1, 1]) { pk.box(s * 4.6, 3.4, 1, .9, 4.4, 4, C.steel); pk.box(s * 4.7, 6, -.4, .3, .5, 6, C.amber); }
  const PG = pk.build(), pods = LAUNCH.map(([x, y, z], i) => { const m = new THREE.Mesh(PG, mat), yy = i === 4 || i === 0 ? (i ? y : deckAt(BB.S, z)) : y; m.name = '飛彈箱'; m.castShadow = m.receiveShadow = true; m.position.set(x, yy, z); m.rotation.y = i === 4 ? Math.PI : i === 0 ? 0 : x < 0 ? .5 : -.5; if (i !== 4) m.rotation.y += Math.PI; BB.halfOf(z).add(m); const box = solidBox(BB, [x - 4.8, x + 4.8, z - 4.8, z + 4.8, yy + 7.4]); box.up = box.top; world.addCollider(box); return { m, box, i, x, y: yy, z, dead: false }; });

  // ---- 防空砲火、砲彈的亮線
  const lineM = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2.6, .8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(.5, .06, 1, 5).rotateX(Math.PI / 2), lineM, 64), shots = []; lines.name = '防空砲火'; lines.frustumCulled = false; lines.userData.noAO = true; root.add(lines);
  const Zf = V(0, 0, 1), tracer = (a, b, sp = 420) => { if (shots.length < 64) shots.push({ a: a.clone(), d: b.clone().sub(a).normalize(), t: 0, L: a.distanceTo(b), sp }); };
  const splash = new Spray(root, 620), dust = new Spray(root, 220), flames = new Spray(root, 240); splash.mat.uniforms.tint.value.setRGB(.5, .54, .57); dust.mat.uniforms.tint.value.setRGB(.16, .15, .14); dust.floor = -30; dust.mesh.name = '塵'; flames.mat.uniforms.tint.value.setRGB(7, 2.6, .55); flames.mat.blending = THREE.AdditiveBlending; flames.floor = -30; flames.mesh.name = '火光';
  return Object.assign(set, {
    sea, far, planes, drawJet, pods, cat, tracer, splash, dust, flames, KW: smooth,
    clear() { splash.clear(); dust.clear(); flames.clear(); shots.length = 0; },
    spray(u, z, k = 1, y = SEA + 1) { for (let i = 0; i < 24 * Math.min(1.8, k); i++) splash.emit(u + (Math.random() - .5) * 8 * k, y, z + (Math.random() - .5) * 8 * k, (Math.random() - .5) * 15 * k, (18 + Math.random() * 38) * k ** .6, (Math.random() - .5) * 15 * k, (6 + Math.random() * 6) * k, 1.3 + Math.random() * 1.3); },
    sparks(p, k) { for (let i = 0; i < 10; i++) flames.emit(p.x - X0 + (Math.random() - .5) * 6 * k, p.y + Math.random() * 3 * k, p.z + (Math.random() - .5) * 6 * k, (Math.random() - .5) * 26 * k, (3 + Math.random() * 14) * k ** .5, (Math.random() - .5) * 26 * k, (3 + Math.random() * 4) * k, .35 + Math.random() * .5, 1.7); },
    tick(dt, t) {
      time.value = t; for (const s of ships) s.tick(dt, t); for (const s of far) s.tick(dt, t); for (const p of planes) if (p.st && p.k < 1 || CV.ship.dead) { p.k += p.st ? dt : 0; drawJet(p); }
      for (let i = shots.length - 1; i >= 0; i--) { const q = shots[i]; q.t += dt; if (q.t * q.sp > q.L) shots.splice(i, 1); } lines.count = Math.max(1, shots.length); if (!shots.length) lines.setMatrixAt(0, none); shots.forEach((q, i) => { const s = q.t * q.sp; lines.setMatrixAt(i, _m.compose(_p.copy(q.a).addScaledVector(q.d, s), _q.setFromUnitVectors(Zf, q.d), _s.set(1, 1, 18))); }); lines.instanceMatrix.needsUpdate = true;
      splash.update(dt, 19); dust.update(dt, 14); flames.update(dt, 8);
    },
  });
}
