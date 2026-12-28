// 修船棚南面的大鐵捲門：開機時整片砸下來封住出口；蒼焰撞過去就裂成一片片往外飛，落地後留在地上。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const GATE = { x0: 30, x1: 50, z: 52.75, h: 22 };
const NX = 5, NY = 6, W = (GATE.x1 - GATE.x0) / NX, H = GATE.h / NY, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// 一片門板：橫條鋼板＋兩道直骨；底下那排多一條黃黑斜紋
function panel(stripe) {
  const list = [], box = (x, y, z, w, h, d, c) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); list.push(g); };
  const n = 9, s = H / n;
  for (let i = 0; i < n; i++) { const y = -H / 2 + s * (i + .5), k = .86 + .1 * ((i * 5) % 3); box(0, y, (i % 2) * .05, W - .02, s - .03, .12, [.27 * k, .30 * k, .31 * k]); }
  for (const x of [-W * .32, W * .32]) box(x, 0, -.12, .2, H, .14, [.12, .13, .14]);
  if (stripe) for (let i = 0; i < 8; i++) box(-W / 2 + (i + .5) * W / 8, -H / 2 + .42, .115, W / 8 - .02, .72, .03, i % 2 ? [.05, .05, .05] : [.86, .50, .07]);
  const g = mergeGeometries(list); list.forEach((q) => q.dispose()); return g;
}

export function createShutter(scene, solid, normalMap = null) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58, metalness: .55, normalMap }), root = new THREE.Group(), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  const base = new THREE.InstancedMesh(panel(true), m, NX), rest = new THREE.InstancedMesh(panel(false), m, NX * (NY - 1));
  root.name = '鐵捲門'; root.add(base, rest); for (const o of [base, rest]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } root.visible = false; scene.add(root);
  const wall = solid.add({ x0: GATE.x0, x1: GATE.x1, y0: 0, y1: GATE.h, z0: GATE.z - .2, z1: GATE.z + .2, mat: 'metal', dead: true });
  const parts = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) parts.push({ mesh: j ? rest : base, k: j ? (j - 1) * NX + i : i, home: V(GATE.x0 + W * (i + .5), H * (j + .5), GATE.z), p: V(), v: V(), r: V(), e: new THREE.Euler(), rest: false });
  let state = 'open', t = 0, lift = GATE.h, vel = 0, onSlam = null;
  const paint = () => { base.instanceMatrix.needsUpdate = rest.instanceMatrix.needsUpdate = true; };
  function place(up) { for (const o of parts) { const y = o.home.y + up; o.mesh.setMatrixAt(o.k, y - H / 2 > GATE.h - .4 ? none : mx.makeTranslation(o.home.x, y, o.home.z)); } paint(); }
  function set(shut) { state = shut ? 'shut' : 'open'; lift = shut ? 0 : GATE.h; root.visible = shut; wall.dead = !shut; place(lift); }
  // 砸下來；done 在落地那一刻呼叫
  function slam(done) { if (state !== 'open') return; state = 'falling'; vel = 0; onSlam = done; root.visible = true; place(lift); }
  // 被撞破：離撞擊點越近飛得越快；一律往外（−z）
  function smash(at, power = 1) {
    if (state !== 'shut') return false; state = 'broken'; t = 0; wall.dead = true;
    parts.forEach((o, i) => { const s = Math.sin(i * 12.9) * .5 + .5, d = Math.hypot(o.home.x - at.x, o.home.y - at.y), k = Math.max(.12, 1.25 - d / 15) * power; o.p.copy(o.home); o.rest = false; o.e.set(0, 0, 0); o.v.set((o.home.x - at.x) * .9 * k + (s - .5) * 6, 5 + 13 * k * s, -(12 + 34 * k)); o.r.set((s - .3) * 7 * k, (s - .5) * 5, (.5 - s) * 5 * k); });
    return true;
  }
  function update(dt) {
    if (state === 'falling') { vel += 46 * dt; lift -= vel * dt; if (lift <= 0) { set(true); onSlam?.(); onSlam = null; } else place(lift); return; }
    if (state !== 'broken') return; t += dt; let moving = false;
    for (const o of parts) {
      if (!o.rest) { moving = true; o.v.y -= 24 * dt; o.p.addScaledVector(o.v, dt); o.e.x += o.r.x * dt; o.e.y += o.r.y * dt; o.e.z += o.r.z * dt;
        if (o.p.y < .35 && o.v.y < 0) { if (o.v.y < -7) { o.v.set(o.v.x * .45, -o.v.y * .22, o.v.z * .45); o.r.multiplyScalar(.4); } else { o.rest = true; o.e.x = Math.PI / 2; o.e.z = 0; o.p.y = .16 + (o.k % 4) * .05; } } }
      o.mesh.setMatrixAt(o.k, mx.makeRotationFromQuaternion(q.setFromEuler(o.e)).setPosition(o.p));
    }
    if (moving) paint();
  }
  return { root, wall, set, slam, smash, update, hide() { root.visible = false; wall.dead = true; }, get state() { return state; } };
}
