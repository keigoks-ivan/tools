// 防彈盾：敵兵拿在左手擋正面，倒下後掉在地上可以撿來用。
// 盾有耐久度，外觀跟著壞：彈痕 → 裂痕 → 缺角 → 碎掉。敵人、地上、玩家手上是同一面盾。
import * as THREE from 'three';

const W = .6, H = 1.2, BEND = .62, NX = 24, NY = 40, MARKS = 26;
export const GRIP = [0, .1, -.085];   // 握把中心（盾座標）
export const SHIELD = { width: W, height: H, enemy: 520, player: 280, low: .35 };
export const guardStage = k => k > .7 ? 0 : k > SHIELD.low ? 1 : 2;

// 子彈從前方飛來、擋得到嗎：yaw＝拿盾的人朝哪裡，dir＝子彈方向。左右各 62 度內擋得住
export const facesShot = (yaw, dir) => {
  const L = Math.hypot(dir.x, dir.z);
  return L > 1e-4 && -(dir.x * Math.sin(yaw) + dir.z * Math.cos(yaw)) / L > .47;
};
// 射線打到盾面的哪裡（盾座標，＋Z 朝外）；從背後打不算
export function panelHit(o, d) {
  if (d.z > -.05) return null;
  const t = (-.03 - o.z) / d.z, x = o.x + d.x * t, y = o.y + d.y * t;
  return t > 0 && Math.abs(x) < W / 2 && Math.abs(y) < H / 2 ? { t, x, y } : null;
}

const bend = x => -x * x * BEND;
// 彎的盾面；stage 2 缺角。lift＝離表面多高（裂痕那層用）
function panel(stage, lift = 0, back = false) {
  const P = [], N = [], U = [], I = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    let x = (i / NX - .5) * W, y = (j / NY - .5) * H;
    const r = .055, ex = Math.max(0, Math.abs(x) - (W / 2 - r)), ey = Math.max(0, Math.abs(y) - (H / 2 - r)), L = Math.hypot(ex, ey);
    if (ex > 0 && ey > 0 && L > r) { x -= Math.sign(x) * ex * (1 - r / L); y -= Math.sign(y) * ey * (1 - r / L); }
    const n = new THREE.Vector3(2 * BEND * x, 0, 1).normalize();
    P.push(x, y, bend(x) + lift - (back ? .018 : 0)); N.push(...(back ? n.negate() : n).toArray()); U.push(i / NX, j / NY);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    if (stage > 1) {   // 左上、右下兩個缺角，邊緣參差
      const u = i, v = NY - 1 - j, r = NX - 1 - i, j0 = Math.sin(i * 1.9 + 4) * 1.1 + Math.sin(j * 1.3) * .9, j1 = Math.sin(i * 1.7 + 1) * 1.2 + Math.sin(j * 1.1) * .8;
      const p = u * 1.25 + v * .72 + j0 - 7.6, q = r * 1.2 + j * .68 + j1 - 6.8, A = j * (NX + 1) + i, B = A + NX + 1;
      if (p < 0 || q < 0) {   // 斷口上的格子留半片三角，邊緣才是碎的不是方的
        if (p > -1.6 && p < 0) { if (back) I.push(A, B + 1, A + 1); else I.push(A, A + 1, B + 1); }
        else if (q > -1.5 && q < 0) { if (back) I.push(A, B, B + 1); else I.push(A, B + 1, B); }
        continue;
      }
    }
    if (i > 4 && i < 19 && j > 27 && j < 34) continue;   // 觀察窗
    const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 2, d = a + NX + 1;
    if (back) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}
function join(list) {
  const P = [], N = [], U = [], I = [];
  for (const g of list) {
    const k = P.length / 3, a = g.attributes;
    P.push(...a.position.array); N.push(...a.normal.array); U.push(...a.uv.array);
    if (g.index) I.push(...Array.from(g.index.array, q => q + k)); else for (let i = 0; i < a.position.count; i++) I.push(k + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}
const box = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);

function canvas(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const dice = seed => () => ((seed = seed * 16807 % 2147483647) / 2147483647);

let kit = null;
function parts() {
  if (kit) return kit;
  const paint = canvas(256, 512, x => {
    const r = dice(91);
    x.fillStyle = '#34393a'; x.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 1400; i++) { const v = 40 + r() * 34; x.fillStyle = `rgba(${v},${v + 4},${v + 4},.25)`; x.fillRect(r() * 256, r() * 512, 1 + r() * 3, 1 + r() * 2); }
    x.fillStyle = '#a8752c'; x.fillRect(0, 366, 256, 12);
    x.fillStyle = 'rgba(214,214,200,.82)'; x.font = '700 40px sans-serif'; x.textAlign = 'center'; x.fillText('獵犬', 128, 322); x.font = '600 19px sans-serif'; x.fillText('突入班', 128, 350);
    // 邊緣磨到露出金屬、往下流的髒水
    for (let i = 0; i < 240; i++) { const e = r() < .5, u = r() * 256, v = r() * 512; x.fillStyle = `rgba(150,152,148,${.15 + r() * .5})`; if (e) x.fillRect(r() < .5 ? r() * 5 : 251 + r() * 5, v, 1 + r() * 3, 2 + r() * 10); else x.fillRect(u, r() < .5 ? r() * 5 : 506 + r() * 5, 2 + r() * 12, 1 + r() * 2); }
    for (let i = 0; i < 46; i++) { const g = x.createLinearGradient(0, 0, 0, 60 + r() * 200); g.addColorStop(0, 'rgba(12,13,13,.22)'); g.addColorStop(1, 'rgba(12,13,13,0)'); x.fillStyle = g; x.fillRect(r() * 256, 0, 2 + r() * 7, 260); }
    x.strokeStyle = 'rgba(190,192,186,.35)'; for (let i = 0; i < 30; i++) { const a = r() * 256, b = r() * 512; x.lineWidth = .6 + r(); x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - .5) * 60, b + (r() - .5) * 34); x.stroke(); }
  });
  const crack = canvas(256, 512, x => {
    const r = dice(37); x.clearRect(0, 0, 256, 512); x.lineCap = 'round';
    const run = (px, py, a, len, w) => { for (let i = 0; i < len; i++) { const nx = px + Math.cos(a) * 15, ny = py + Math.sin(a) * 15; x.strokeStyle = 'rgba(8,9,9,.95)'; x.lineWidth = w * (1 - i / len) + .7; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); x.strokeStyle = 'rgba(200,204,200,.4)'; x.lineWidth = .7; x.beginPath(); x.moveTo(px + 1.4, py + 1); x.lineTo(nx + 1.4, ny + 1); x.stroke(); px = nx; py = ny; a += (r() - .5) * .95; if (r() < .2 && w > 1.4) run(px, py, a + (r() < .5 ? 1 : -1) * .8, len * .5 | 0, w * .6); } };
    for (const [px, py, n] of [[92, 210, 6], [176, 330, 5], [120, 440, 4]]) { const o = r() * 6; for (let i = 0; i < n; i++) run(px, py, o + i * 6.283 / n, 7 + r() * 6 | 0, 3); x.fillStyle = 'rgba(6,7,7,.9)'; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); }
  });
  const pit = canvas(64, 64, x => {
    const r = dice(5), g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(5,5,5,1)'); g.addColorStop(.22, 'rgba(18,18,18,1)'); g.addColorStop(.3, 'rgba(190,186,174,.95)'); g.addColorStop(.46, 'rgba(120,118,110,.6)'); g.addColorStop(1, 'rgba(20,20,20,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(210,206,196,.6)';
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, q = 12 + r() * 16; x.lineWidth = .8 + r(); x.beginPath(); x.moveTo(32 + Math.cos(a) * 8, 32 + Math.sin(a) * 8); x.lineTo(32 + Math.cos(a) * q, 32 + Math.sin(a) * q); x.stroke(); }
  });
  // 背面：灰綠色的內襯、加強肋和編號，第一人稱看得到
  const lining = canvas(256, 512, x => {
    const r = dice(23); x.fillStyle = '#565c58'; x.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 2600; i++) { const v = 66 + r() * 46; x.fillStyle = `rgba(${v},${v + 5},${v},.3)`; x.fillRect(r() * 256, r() * 512, 1 + r() * 2, 1 + r() * 2); }
    for (const v of [40, 214, 300, 420, 480]) { x.fillStyle = 'rgba(18,20,20,.55)'; x.fillRect(12, v + 5, 232, 3); x.fillStyle = 'rgba(190,196,188,.22)'; x.fillRect(12, v, 232, 5); }
    x.strokeStyle = 'rgba(14,15,15,.7)'; x.lineWidth = 9; x.strokeRect(4, 4, 248, 504);
    x.save(); x.translate(256, 0); x.scale(-1, 1); x.fillStyle = 'rgba(224,222,204,.7)'; x.font = '600 15px sans-serif'; x.fillText('防彈盾 III-A', 26, 402); x.font = '13px sans-serif'; x.fillText('こちら側を持つ', 26, 452); x.restore();
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(20,20,18,${r() * .25})`; x.beginPath(); x.ellipse(r() * 256, r() * 512, 3 + r() * 22, 2 + r() * 9, r() * 3, 0, 7); x.fill(); }
  });
  // 邊條、窗框、四角螺絲、背面的握把與臂墊；缺角的那版邊條也跟著斷
  const frame = cut => {
    const edge = [], e = bend(W / 2) - .008, L = H - .1;
    for (const s of [-1, 1]) { const n = cut ? L - .27 : L; edge.push(box(.016, n, .032, s * (W / 2 - .003), cut ? s * .135 : 0, e)); }
    for (const s of [-1, 1]) { edge.push(box(.40, .022, .026, 0, .33 + s * .099, .004)); edge.push(box(.022, .22, .026, s * .19, .33, -.012)); for (const v of [-.42, .12]) if (!cut || s * v > -.3) edge.push(box(.026, .026, .014, s * .22, v, bend(.22) + .006)); }
    const [, y, z] = GRIP;
    edge.push(box(.032, .15, .03, 0, y, z), box(.03, .03, .07, 0, y + .085, -.05), box(.03, .03, .07, 0, y - .085, -.05), box(.15, .2, .025, .1, y, -.036));
    return join(edge);
  };
  return (kit = {
    skin: [0, 1, 2].map(s => { const f = panel(s), b = panel(s, 0, true), g = join([f, b]); g.addGroup(0, f.index.count, 0); g.addGroup(f.index.count, b.index.count, 1); return g; }), cracks: [1, 2].map(s => panel(s, .0022)), frames: [frame(false), frame(true)],
    glass: new THREE.PlaneGeometry(.37, .19), mark: new THREE.PlaneGeometry(.052, .052),
    paintM: new THREE.MeshStandardMaterial({ map: paint, roughness: .58, metalness: .3 }),
    backM: new THREE.MeshStandardMaterial({ map: lining, roughness: .82, metalness: .05, emissive: 0xffffff, emissiveMap: lining, emissiveIntensity: .05 }),
    frameM: new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: .5, metalness: .55 }),
    glassM: new THREE.MeshStandardMaterial({ color: 0x0d1a1e, roughness: .08, metalness: .5, envMapIntensity: 1.6 }),
    crackM: new THREE.MeshBasicMaterial({ map: crack, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    markM: new THREE.MeshStandardMaterial({ map: pit, transparent: true, depthWrite: false, roughness: .5, metalness: .5, polygonOffset: true, polygonOffsetFactor: -2 }),
  });
}

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
export class Shield {
  constructor(max = SHIELD.enemy, hp = max) {
    const k = parts(); this.max = max; this.hp = hp; this.marks = [];
    this.root = new THREE.Group(); this.root.name = '防彈盾';
    this.skin = new THREE.Mesh(k.skin[0], [k.paintM, k.backM]); this.frame = new THREE.Mesh(k.frames[0], k.frameM); this.glass = new THREE.Mesh(k.glass, k.glassM);
    this.glass.position.set(0, .33, .0035); this.skin.castShadow = this.frame.castShadow = true; this.skin.receiveShadow = true;
    this.crack = new THREE.Mesh(k.cracks[0], k.crackM); this.crack.visible = false; this.crack.renderOrder = 1;
    this.pits = new THREE.InstancedMesh(k.mark, k.markM, MARKS); this.pits.count = 0; this.pits.frustumCulled = false; this.pits.renderOrder = 2;
    this.root.add(this.skin, this.frame, this.glass, this.crack, this.pits); this.look();
  }
  get k() { return Math.max(0, this.hp / this.max); }
  get grip() { return GRIP; }
  get broken() { return this.hp <= 0; }
  look() { const s = guardStage(this.k), k = parts(); this.skin.geometry = k.skin[s]; this.frame.geometry = k.frames[s > 1 ? 1 : 0]; this.crack.visible = s > 0; if (s) this.crack.geometry = k.cracks[s - 1]; }
  // 世界座標的射線；打到回傳距離
  ray(o, d, far) {
    if (this.broken) return null;
    this.root.updateWorldMatrix(true, false); _m.copy(this.root.matrixWorld).invert();
    const h = panelHit(_o.copy(o).applyMatrix4(_m), _d.copy(d).transformDirection(_m)); if (!h) return null;
    const t = h.t * this.root.getWorldScale(_s).x; if (t >= far) return null;
    this.at = [h.x, h.y]; return t;
  }
  // 挨一發：留彈痕，回傳這一下有沒有打碎
  hit(dmg, at = this.at) {
    if (this.broken) return false;
    this.hp -= dmg; const [x, y] = at || [(Math.random() - .5) * W * .8, (Math.random() - .4) * H * .7]; this.at = null;
    const a = Math.random() * 6.28, s = dmg > 80 ? 1.7 : .8 + Math.random() * .35;
    this.marks.push([x, y, a, s]); if (this.marks.length > MARKS) this.marks.shift();
    this.stamp(); this.look();
    return this.broken;
  }
  stamp() {
    this.marks.forEach(([x, y, a, s], i) => { _m.compose(_o.set(x, y, bend(x) + .004), _q.setFromEuler(_e.set(0, Math.atan(2 * BEND * x), a, 'YXZ')), _s.setScalar(s)); this.pits.setMatrixAt(i, _m); });
    this.pits.count = this.marks.length; this.pits.instanceMatrix.needsUpdate = true;
  }
  // 換人拿：耐久比例、彈痕照舊
  handOver(max) { const s = new Shield(max, max * Math.max(.4, this.k)); s.marks = this.marks.map(m => [...m]); s.stamp(); return s; }
  dispose() { this.root.removeFromParent(); this.pits.dispose(); }
}

// 地上的盾、碎片：主迴圈每幀呼叫 tick
export class ShieldYard {
  constructor(scene, solid) { this.scene = scene; this.solid = solid; this.items = []; this.bits = []; }
  // 從原本的位置翻倒，背面朝上躺平
  drop(shield, yaw) {
    const r = shield.root; r.updateWorldMatrix(true, false); this.scene.attach(r);
    const it = { shield, p: r.position.clone(), from: r.position.clone(), q0: r.quaternion.clone(), q1: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, yaw, .25, 'YXZ')), t: 0 };
    it.p.addScaledVector(_d.set(Math.sin(yaw), 0, Math.cos(yaw)), .3); it.p.y = this.solid.floorAt(it.p.x, it.p.z, it.p.y + .4) + .115;
    this.items.push(it); if (this.items.length > 6) this.items.shift().shield.dispose();
  }
  near(pos, r = 1.7) { let b = null, L = r; for (const i of this.items) { const d = Math.hypot(i.p.x - pos.x, i.p.z - pos.z); if (d < L && Math.abs(i.p.y - pos.y) < 1.3) { L = d; b = i; } } return b; }
  take(i) { this.items.splice(this.items.indexOf(i), 1); i.shield.dispose(); return i.shield; }
  // 打碎：八塊碎片飛開，三秒後收掉
  shatter(p, yaw, push) {
    const k = parts(); this.chip ||= [0, 1, 2].map(i => new THREE.BoxGeometry(.15 + i * .05, .2 + (i % 2) * .09, .018));
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(this.chip[i % 3], k.paintM), a = yaw + (Math.random() - .5) * 2.4; m.castShadow = true;
      m.position.copy(p).add(_d.set((Math.random() - .5) * .4, (Math.random() - .5) * .9, (Math.random() - .5) * .4));
      this.scene.add(m); this.bits.push({ m, v: new THREE.Vector3(Math.sin(a) * 1.5 + push.x * 1.6, 1 + Math.random() * 2.2, Math.cos(a) * 1.5 + push.z * 1.6), w: new THREE.Vector3(Math.random() * 9, Math.random() * 9, 4), t: 0 });
    }
  }
  tick(dt) {
    for (const i of this.items) if (i.t < 1) { i.t = Math.min(1, i.t + dt / .55); const k = i.t * i.t; i.shield.root.position.lerpVectors(i.from, i.p, k); i.shield.root.quaternion.slerpQuaternions(i.q0, i.q1, k); }
    for (let n = this.bits.length - 1; n >= 0; n--) {
      const b = this.bits[n]; b.t += dt; if (b.t > 3) { this.scene.remove(b.m); this.bits.splice(n, 1); continue; }
      if (b.rest) continue;
      b.v.y -= 11 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt;
      const g = this.solid.floorAt(b.m.position.x, b.m.position.z, b.m.position.y + .4) + .02;
      if (b.m.position.y < g) { b.m.position.y = g; b.v.multiplyScalar(.35); b.v.y = Math.abs(b.v.y) * .5; if (b.v.length() < .4) { b.rest = true; b.m.rotation.x = Math.PI / 2; } }
    }
  }
  clear() { for (const i of this.items) i.shield.dispose(); for (const b of this.bits) this.scene.remove(b.m); this.items = []; this.bits = []; }
}

// 玩家拿著的盾：舉著擋正面、只能配手槍、走得慢；收起來背在身後。
export class Guard {
  constructor({ player, vm, vScene, hud, audio, fx, yard }) { Object.assign(this, { player, vm, vScene, hud, audio, fx, yard }); this.shield = null; this.up = false; this.lift = 0; this.kick = 0; this.charge = 1; }
  get k() { return this.shield ? this.shield.k : 0; }
  get slow() { return this.up ? .64 : 1; }
  carry(shield) {
    this.clear();
    const s = this.shield = shield.handOver(SHIELD.player), k = parts();
    this.clearM ||= Object.assign(k.glassM.clone(), { transparent: true, opacity: .2, depthWrite: false, color: new THREE.Color(0x6f9aa0) });
    s.glass.material = this.clearM; s.root.traverse(o => { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; });
    this.vScene.add(s.root); this.raise();
  }
  raise() { if (!this.shield) return; this.up = true; this.audio.swap(); if (this.vm.cur !== 'pistol') this.vm.swap('pistol'); this.burst(); }
  // 舉起來或往前頂的瞬間放一次強光，正面的敵人會被閃瞎；充電 4 秒
  burst() { if (!this.up || this.charge < 1) return false; this.charge = 0; this.onBurst?.(this.player.pos, this.player.yaw); return true; }
  lower() { if (this.up) { this.up = false; this.audio.swap(); } }
  toggle() { if (this.up) this.lower(); else this.raise(); }
  clear() { this.shield?.dispose(); this.shield = null; this.up = false; this.lift = 0; this.vm.guardK = 0; }
  // 擋得住就回傳 true；dir＝飛來的方向，blast＝爆炸（擋一部分，盾傷得比較重）
  stops(dmg, dir, blast = false) {
    if (!this.up || this.lift < .6 || !facesShot(this.player.yaw, dir)) return false;
    this.kick = Math.min(1, this.kick + .3 + dmg / 60);
    const p = this.player.pos, yaw = this.player.yaw, at = _o.set(p.x + Math.sin(yaw) * .6, p.y + 1.25, p.z + Math.cos(yaw) * .6).clone();
    this.audio.hit(at, 'armor');
    const before = guardStage(this.shield.k), gone = this.shield.hit(blast ? dmg * 1.5 : dmg);
    if (gone) { this.yard.shatter(at, yaw, { x: dir.x, z: dir.z }); this.audio.shieldBreak(); this.clear(); this.hud.note('防彈盾碎了', '#ff8a5c'); }
    else if (guardStage(this.shield.k) > before) this.hud.note(guardStage(this.shield.k) === 2 ? '防彈盾快碎了' : '防彈盾出現裂痕', '#ffb347');
    return true;
  }
  update(dt) {
    this.charge = Math.min(1, this.charge + dt / 4);
    if (!this.shield) return;
    // 換成別的槍就是把盾收起來；丟手榴彈時盾會放低
    if (this.up && (this.vm.swapTo && this.vm.swapTo !== 'pistol' || this.vm.swapT < 0 && this.vm.cur !== 'pistol')) this.lower();
    const want = this.up && this.vm.nadeT < 0 && !this.player.vault ? 1 : 0;
    this.lift += THREE.MathUtils.clamp(want - this.lift, -dt * 5, dt * 4.2); this.kick *= Math.exp(-dt * 9);
    const k = this.lift * this.lift * (3 - 2 * this.lift), r = this.shield.root, b = this.vm.bobT || 0, m = Math.min(1, this.player.moveK), a = this.vm.ads || 0;
    this.vm.guardK = k; r.visible = k > .01 && !this.vm.scoped && !this.player.dead;
    r.position.set(-.275 - .035 * a + Math.sin(b) * .007 * m, -.285 - (1 - k) * .8 - Math.abs(Math.cos(b)) * .008 * m - .012 * this.kick, -.62 + .045 * this.kick);
    r.rotation.set(-.05 - .10 * this.kick, Math.PI + .10, .025 + Math.sin(b) * .01 * m + .05 * this.kick, 'YXZ'); r.scale.setScalar(.7);
    if (this.vm.strikeT >= 0) { const h = Math.sin(Math.min(1, this.vm.strikeT / .3) * Math.PI); r.position.z -= .24 * h; r.position.x += .10 * h; r.rotation.x -= .12 * h; }   // 重擊：盾往前頂
    // 左手握把的位置給手臂用（鏡頭座標）
    this.vm.guardAt = r.localToWorld((this.vm.guardAt ||= new THREE.Vector3()).fromArray(GRIP));
  }
}
