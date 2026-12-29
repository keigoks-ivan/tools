// 第一人稱武器：駕駛員的手臂（真人模型）＋長槍／手槍／衝鋒槍。舉槍、狙擊鏡、後座、晃動、換彈、跑步姿勢、換槍
//   視角場景（vScene）是鏡頭座標：鏡頭在原點看 −Z，右＝+X
import * as THREE from 'three';
import { Arms } from './arms.js';
import { GRIPS, POSES, DIGITS } from './grips.mjs';
import { makeRifle, makePistol, makeSMG } from './guns.js';
import { HANDLING_PROFILES, ResponsiveHandling } from './handling.mjs';

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = (t) => t * t * (3 - 2 * t);
const REFLEX_ADS = .82;
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _w = new THREE.Vector3(), _r = new THREE.Quaternion(), _g = new THREE.Quaternion(), _m = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
const span = (u, a, b) => ease(clamp((u - a) / (b - a), 0, 1));
// 時間軸：[時刻, 值, 時刻, 值, …]，段與段之間慢進慢出；力道重的地方用兩個靠近的時刻
const track = (u, k) => { if (u <= k[0]) return k[1]; for (let i = 2; i < k.length; i += 2) if (u < k[i]) return lerp(k[i - 1], k[i + 1], ease((u - k[i - 2]) / (k[i] - k[i - 2]))); return k[k.length - 1]; };
// 手的朝向：手指方向、手背方向（左手用鏡像座標）
const facing = (fx, fy, fz, bx, by, bz) => { const z = new THREE.Vector3(-fx, -fy, -fz).normalize(), y = new THREE.Vector3(bx, by, bz); y.addScaledVector(z, -y.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)); };
const HOLDS = Object.fromEntries(Object.entries(GRIPS).map(([k, g]) => [k, { p: new THREE.Vector3(...g.p), q: new THREE.Quaternion(...g.q), f: g.f }]));
const THROW = [facing(0, 1, .25, .1, -.25, 1), facing(-.05, .35, -1, 0, 1, .35), facing(-.15, -.8, -.6, 0, .6, -.8)], PLANT = facing(-.25, -.12, -1, 0, 1, -.1), REACH = facing(-.15, .22, -.96, .93, .35, 0), GUARD = facing(-.35, .05, -1, .9, .1, -.2), GRAB = facing(.55, .5, -.65, .55, .05, .85);
// 爬梯的手：RUNG 四指從上面扣住橫桿、手背朝自己；RAIL 從外側夾住直桿（都是世界直立時的朝向，畫的時候再扣掉鏡頭俯仰）
const RUNG = facing(-.10, .80, -.60, .08, .60, .80), RAIL = facing(-.12, .42, -.90, .96, .10, -.10);
// 換彈（u＝0..1）：槍往左翻露出彈匣口、拔、換、撞進去、（長槍、衝鋒槍）拍一下、拉柄、回位
//   mag＝彈匣離開彈匣口的路線（槍座標，左正）；well＝槍身翻轉；hit＝撞擊的時刻與方向（給慣性彈簧）
const RELOAD = {
  rifle: { grab: [.02, .115], well: [0, 0, .11, 1, .47, 1, .58, .62, .68, .55, .90, 0], tilt: { x: .020, y: .035, z: -.24, rx: -.10, ry: .20, rz: .30 },
    mag: { y: [.135, 0, .150, -.012, .215, -.15, .285, -.46, .33, -.46, .392, -.115, .405, -.095, .42, 0], x: [.18, 0, .285, .16, .33, .16, .385, .012, .40, 0], z: [.18, 0, .285, -.14, .33, -.10, .39, 0], rx: [.18, 0, .285, .5, .33, .35, .392, .10, .41, 0] },
    tap: [.445, .47, .488], charge: [.565, .595, .628, .642], home: [.655, .82] },
  smg: { grab: [.02, .12], well: [0, 0, .11, 1, .47, 1, .58, .60, .68, .52, .90, 0], tilt: { x: .005, y: .060, z: -.16, rx: -.10, ry: .18, rz: .32 },
    mag: { y: [.135, 0, .150, -.012, .215, -.17, .285, -.46, .33, -.46, .392, -.12, .405, -.10, .42, 0], x: [.18, 0, .285, .16, .33, .16, .385, .012, .40, 0], z: [.18, 0, .285, -.13, .33, -.09, .39, 0], rx: [.18, 0, .285, .5, .33, .35, .392, .10, .41, 0] },
    tap: [.445, .47, .488], charge: [.565, .595, .628, .642], home: [.655, .82] },
  pistol: { grab: [.10, .24], well: [0, 0, .12, 1, .47, 1, .57, .55, .68, .5, .90, 0], tilt: { x: -.030, y: .075, z: -.10, rx: -.26, ry: .14, rz: .30 },
    mag: { y: [.10, 0, .13, -.02, .23, -.34, .30, -.34, .385, -.12, .40, -.10, .42, 0], x: [.26, .06, .385, .008, .40, 0], z: [.26, -.06, .385, -.03, .41, 0], rx: [.26, .3, .39, .06, .41, 0] },
    tap: null, charge: [.56, .595, .630, .645], home: [.66, .84] },
};

// 武器數值：dmg＝軀幹、head＝頭、limb＝四肢；rof＝最短射擊間隔；spread＝站著不動、第一發的腰射散布（弧度）
//   bloom＝連射時每發再散開多少、bloomMax＝上限、bloomDecay＝每秒收回多少（停一下就回到第一發的準度）；adsBloom＝舉槍時連射散開打幾折
//   （原本腰射固定 0.022：25 m 外散成半徑 55 cm 的圓，比人還寬，準心壓在身上也常打不到）
export const WEAPONS = {
  rifle: { name: 'XLR-7 長槍', mag: 20, rof: 0.42, reload: 2.2, dmg: 125, head: 400, limb: 80, spread: 0.009, bloom: 0.008, bloomMax: 0.013, bloomDecay: 0.016, adsSpread: 0.0, adsBloom: 0, fov: 20, kick: 0.05, auto: false, range: 300 },
  pistol: { name: 'XP-2 手槍', mag: 30, rof: 0.13, reload: 1.35, dmg: 38, head: 95, limb: 28, spread: 0.008, bloom: 0.005, bloomMax: 0.012, bloomDecay: 0.02, adsSpread: 0.004, adsBloom: 0.3, fov: 54, kick: 0.018, auto: true, autoRof: 0.19, range: 120 },
  smg: { name: 'XSM-9 衝鋒槍', mag: 32, rof: 0.09, reload: 1.75, dmg: 26, head: 65, limb: 20, spread: 0.01, bloom: 0.0032, bloomMax: 0.019, bloomDecay: 0.024, adsSpread: 0.0035, adsBloom: 0.4, fov: 48, kick: 0.012, auto: true, autoRof: 0.09, range: 90 },
};

export class ViewModel {
  constructor(kit, vScene, audio, fx, { responsive = false, viewCamera = null } = {}) {
    this.viewCamera = viewCamera;
    this.vScene = vScene; this.audio = audio; this.fx = fx;
    this.arms = new Arms();
    vScene.add(this.arms.root);
    this.g = { rifle: makeRifle(), pistol: makePistol(), smg: makeSMG() };
    this.holder = new THREE.Group(); vScene.add(this.holder);
    for (const k in this.g) { const m = this.g[k]; m.visible = k === 'rifle'; this.holder.add(m); m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); }
    this.cur = 'rifle';
    this.ammo = Object.fromEntries(Object.entries(WEAPONS).map(([k, w]) => [k, w.mag]));
    this.cd = 0; this.reloadT = -1; this.swapT = -1; this.swapTo = null; this.nadeT = -1; this.nadeGo = false; this.hushT = -1;
    this.bloom = Object.fromEntries(Object.keys(WEAPONS).map(k => [k, 0])); this.spreadNow = 0;   // 連射散開、目前的散布（準心也照這個畫）
    this.ads = 0; this.adsWant = false; this.scoped = false;
    this.heat = 0;           // 長槍線圈發熱（發光）
    this.kick = new THREE.Vector3(); this.kickV = new THREE.Vector3();   // 後座（位置）
    this.rot = new THREE.Vector3(); this.rotV = new THREE.Vector3();     // 後座（角度）
    this.sway = new THREE.Vector2(); this.bobT = 0; this.t = 0;
    this.sprintK = 0; this.landK = 0;
    this.breath = 1; this.holding = false;    // 屏息：最多 3 秒
    this.lastTrigger = false;
    this.inspectT = -1;
    this.setHandlingProfile(responsive?'responsive':'classic');
    // 視角場景的燈：太陽（方向每幀跟著鏡頭轉）＋天光
    this.sun = new THREE.DirectionalLight(0xffc89a, 1.6); this.sun.position.set(1, 1, 1);
    this.hemi = new THREE.HemisphereLight(0x8fa6c8, 0x3a3028, 0.6);
    vScene.add(this.sun, this.hemi);
    this.shade = 1;
  }
  get W() { return WEAPONS[this.cur]; }
  get scopeFov() { return this.far ? 11 : this.W.fov; }   // far：站在屋頂狙擊時倍率拉高
  get model() { return this.g[this.cur]; }
  get busy() { return this.reloadT >= 0 || this.swapT >= 0 || this.nadeT >= 0 || this.strikeT >= 0 || this.hushT >= 0; }
  // 槍托重擊：打斷換彈，槍橫過來往前砸（動作在 _pose）
  strike() { this.strikeT = 0; this.reloadT = -1; }
  // 無聲解決：左手往前摀住，右手的槍收到腰側再往前頂；end＝整段幾秒
  hush(end) { this.hushT = 0; this.hushEnd = end; this.reloadT = -1; }
  // 滅音器：裝上時槍口往前移
  suppress(on) {
    if (!this.cans) this.cans = Object.fromEntries(Object.entries(this.g).map(([k, m]) => {
      const L = k === 'rifle' ? .24 : k === 'smg' ? .17 : .13, r = k === 'rifle' ? .027 : k === 'smg' ? .022 : .0165, o = new THREE.Group(), base = m.userData.muzzle.clone();
      const steel = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: .46, metalness: .75 });
      const add = (g, z) => { const q = new THREE.Mesh(g.rotateX(Math.PI / 2), steel); q.position.z = z; q.castShadow = q.receiveShadow = false; o.add(q); };
      add(new THREE.CylinderGeometry(r, r, L, 24), L / 2 - .01); add(new THREE.CylinderGeometry(r * .82, r, .012, 24), L - .004);
      for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(r, .0014, 6, 24).rotateX(Math.PI / 2), .03 + i * (L - .05) / 4);
      o.position.copy(base); o.visible = false; m.add(o); return [k, { o, base, L }];
    }));
    for (const k in this.cans) { const c = this.cans[k]; c.o.visible = on; this.g[k].userData.muzzle.copy(c.base); if (on) this.g[k].userData.muzzle.z += c.L; }
  }
  get reflexReady() { return this.cur === 'smg' && this.ads >= REFLEX_ADS && !this.busy && this.sprintK < .35; }
  setHandlingProfile(profile='classic') {
    if(!Object.hasOwn(HANDLING_PROFILES,profile))throw new TypeError('Unknown weapon handling profile');
    this.handlingProfile=HANDLING_PROFILES[profile];this.handling=profile==='responsive'?new ResponsiveHandling():null;
    return this;
  }
  resetHandling(){this.handling?.reset();this.body=null;this.sway.set(0,0);this.sprintK=0;this.landK=0;this.bobT=0;}

  swap(to) {
    if (!to) { const order = Object.keys(WEAPONS); to = order[(order.indexOf(this.cur) + 1) % order.length]; }
    if (!this.g[to] || to === this.cur || this.swapT >= 0) return;
    this.reloadT = -1; this.swapT = 0; this.swapTo = to;
    this.audio.swap();
  }
  // 丟手榴彈：槍往右下放、0.2 秒時出手（nadeGo 那一幀由 main.js 丟出去），換彈到一半會被打斷
  throwNade() {
    if (this.swapT >= 0 || this.nadeT >= 0) return false;
    this.reloadT = -1; this.nadeT = 0;
    return true;
  }
  reload() {
    if (this.reloadT >= 0 || this.swapT >= 0 || this.ammo[this.cur] >= this.W.mag) return;
    this.reloadT = 0; this.rstep = 0;
    this.audio.reload(this.cur, 'out');
  }

  // c：{fire, ads, reload, swap, swapTo, hold}；p：玩家；回傳這幀開的槍（或 null）
  update(dt, c, p, look) {
    const handling=this.handlingProfile||HANDLING_PROFILES.classic;
    this.t += dt;
    // 輕點拾取也走完一次伸手動作。瞄準、射擊與換彈時立即把控制權讓回去。
    if(c.interact)this.reachT=.29;
    const free=!c.ads&&!c.fire&&!this.busy;
    this.reachT=free?Math.max(0,(this.reachT||0)-dt):0;
    this.reach=clamp((this.reach||0)+(this.reachT?dt*6.2:-dt*5),0,1);
    let shot = null;
    // ---- 換槍
    if (c.swapTo) this.swap(c.swapTo); else if (c.swap) this.swap();
    if (this.swapT >= 0) {
      this.swapT += dt;
      if (this.swapT >= handling.swapOut && this.swapTo) { this.g[this.cur].visible = false; this.cur = this.swapTo; this.swapTo = null; this.g[this.cur].visible = true; this.audio.swap(); }
      if (this.swapT >= handling.swapDuration) this.swapT = -1;
    }
    const W = this.W;
    // ---- 丟手榴彈
    if (this.strikeT >= 0) { const s0 = this.strikeT; this.strikeT += dt; if (s0 < .13 && this.strikeT >= .13) this._hit(.02, .05, .55, -.8, .5, .6); if (this.strikeT > .42) this.strikeT = -1; }
    if (this.hushT >= 0) { const h0 = this.hushT; this.hushT += dt; if (h0 < .5 && this.hushT >= .5) this._hit(.0, .03, -.4, .5, -.3, .2); if (this.hushT > this.hushEnd) this.hushT = -1; }
    this.nadeGo = false;
    if (this.nadeT >= 0) { const t0 = this.nadeT; this.nadeT += dt; if (t0 < 0.2 && this.nadeT >= 0.2) this.nadeGo = true; if (this.nadeT >= 0.62) this.nadeT = -1; }
    // ---- 換彈
    if (c.reload) this.reload();
    if (this.reloadT >= 0) this._reloadStep(dt);
    // ---- 舉槍
    this.adsWant = c.ads && !this.busy && p.sprintK < 0.5;
    this.ads = clamp(this.ads + (this.adsWant ? dt / handling.adsIn : -dt / handling.adsOut), 0, 1);
    const wasScoped = this.scoped;
    this.scoped = this.cur === 'rifle' && this.ads > 0.92;
    if (this.scoped !== wasScoped) this.audio.scope(this.scoped);
    // 屏息（只有狙擊鏡裡有用）
    this.holding = this.scoped && c.hold && this.breath > 0;
    if (this.holding) { if (!this._held) { this._held = true; this.audio.holdBreath(); } this.breath = Math.max(0, this.breath - dt / 3); }
    else { this._held = false; this.breath = Math.min(1, this.breath + dt / (this.breath <= 0 ? 5 : 2.5)); }
    // ---- 散布：站著不動的第一發最準；走動、跳起來、連射會散開，停一下就收回來
    const bl = this.bloom;
    for (const k in bl) bl[k] = Math.max(0, bl[k] - dt * WEAPONS[k].bloomDecay);
    this.spreadNow = lerp((W.spread + bl[this.cur]) * (1 + p.moveK * 1.5 + (p.grounded ? 0 : 2.5)) * (1 - p.crouchK * 0.3), W.adsSpread + bl[this.cur] * W.adsBloom, this.ads);
    this._inertia(dt, p);
    // ---- 開槍
    this.cd -= dt;
    const trig = c.fire, press = trig && !this.lastTrigger;
    this.lastTrigger = trig;
    if (press) this.fireWant = .24; else this.fireWant = (this.fireWant || 0) - dt;   // 衝刺收槍、換槍、上一發還沒好時先按：記住，一好就打
    const wantFire = this.fireWant > 0 || (W.auto && trig && this.cd < -(W.autoRof - W.rof));
    if (wantFire && !this.busy && this.cd <= 0 && p.sprintK < 0.5) {
      this.fireWant = 0;
      if (this.ammo[this.cur] <= 0) { if (press) { this.audio.dry(); this.reload(); } }
      else {
        this.ammo[this.cur]--; this.cd = W.rof; this.cycleT = 0;
        const spread = this.spreadNow;
        bl[this.cur] = Math.min(W.bloomMax, bl[this.cur] + W.bloom);
        shot = { weapon: this.cur, spread, W };
        if (this.cur === 'rifle') {
          this.audio.rifle(this.ads > 0.5);
          this.kickV.z += 2.4; this.kickV.y += 0.4; this.rotV.x += 4.5 + Math.random(); this.rotV.z += (Math.random() - 0.5) * 3; this.rotV.y += (Math.random() - 0.5) * 1.5;
          this.heat = Math.min(1.6, this.heat + 0.75);
        } else {
          if (this.cur === 'smg') this.audio.smg(); else this.audio.pistol();
          const k = this.cur === 'smg' ? 0.55 : 1;
          this.kickV.z += 1.1 * k; this.kickV.y += 0.25 * k; this.rotV.x += (3.2 + Math.random()) * k; this.rotV.z += (Math.random() - 0.5) * 2 * k;
          this.heat = Math.min(1.2, this.heat + 0.25 * k);
        }
        this.flashT = 0.05;
        this.handling?.fired(this.cur);
        if (this.ammo[this.cur] === 0) { const fired = this.cur; setTimeout(() => this.cur === fired && this.ammo[fired] === 0 && !this.busy && this.reload(), 250); }
      }
    }
    this.heat = Math.max(0, this.heat - dt * (this.cur === 'rifle' ? 0.9 : 1.6));
    // ---- 彈簧（後座回正）
    const spring = (x, v, k, d) => { v.addScaledVector(x, -k * dt); v.multiplyScalar(Math.exp(-d * dt)); x.addScaledVector(v, dt); };
    spring(this.kick, this.kickV, 180, 16);
    spring(this.rot, this.rotV, 160, 13);
    // ---- 晃動：滑鼠轉動的延遲感＋走路擺動＋呼吸
    const adsK = 1 - this.ads * (this.handling?0.95:0.85);
    this.sway.x = lerp(this.sway.x, clamp(-look.x * 1.6, -0.12, 0.12), 1 - Math.exp(-dt * 10));
    this.sway.y = lerp(this.sway.y, clamp(look.y * 1.6, -0.1, 0.1), 1 - Math.exp(-dt * 10));
    this.handling?.update(dt,{x:look.x,y:look.y,move:p.moveK,grounded:p.grounded});
    const sp = this.handling?this.handling.moveWeight:p.grounded ? p.moveK : 0;
    // One footstep advances half a cycle; the hands settle on the same contact as the boots.
    this.bobT = ((p.stepSide ?? 0) + (p.stepPh ?? 0)) * Math.PI;
    this.sprintK = lerp(this.sprintK, p.sprintK, 1 - Math.exp(-dt * (p.sprintK>this.sprintK?handling.sprintIn:handling.sprintOut)));
    this.landK *= Math.exp(-dt * 7);
    this.ladder = p.vault?.ladder ? p.vault.hands || this.climbHands || [] : null; this.vaultT = p.vault ? p.vault.t : 0; this.vaultK = lerp(this.vaultK || 0, p.vault && p.vault.t < .72 ? 1 : 0, 1 - Math.exp(-dt * 16)); if (this.vaultK < .003) this.vaultK = 0;
    this.flashT = (this.flashT || 0) - dt;
    this._pose(dt, sp, adsK);
    // 彈量燈、線圈發光
    const M = this.model, ud = M.userData;
    const n = this.ammo[this.cur];
    ud.ammoBar.forEach((b, i) => {
      const on = i < Math.round(n / W.mag * ud.ammoBar.length);
      b.material.color.copy(ud.glowBase).multiplyScalar(on ? 1 : 0.05);
      ud.ammoInstances.setColorAt(i, b.material.color);
    });
    ud.ammoInstances.instanceColor.needsUpdate = true;
    ud.glow.color.copy(ud.glowBase).multiplyScalar(0.55 + this.heat * 1.2 + (this.flashT > 0 ? 2 : 0));
    return shot;
  }

  // 槍和手有重量：腳跟著地、起步煞車、落地、撞彈匣都是一下衝量，用欠阻尼彈簧晃一下再停
  _inertia(dt, p) {
    const B = (this.body ||= { p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3(), vel: new THREE.Vector3(), lean: 0, side: p.stepSide });
    const loose = !this.handling, k = 1 - this.ads * .85;
    if (p.vel && loose) {
      // 換成身體座標：右＝+X、前＝−Z
      const s = Math.sin(p.yaw || 0), c = Math.cos(p.yaw || 0), rx = -p.vel.x * c + p.vel.z * s, fz = -(p.vel.x * s + p.vel.z * c);
      const ax = clamp(rx - B.vel.x, -1, 1), az = clamp(fz - B.vel.z, -1, 1); B.vel.set(rx, 0, fz);
      B.v.x -= ax * .062 * k; B.v.z -= az * .070 * k; B.w.z += ax * .16 * k; B.w.x += az * .10 * k;
      B.lean = lerp(B.lean, clamp(rx / 5, -1, 1) * k, 1 - Math.exp(-dt * 7));
    }
    if (loose && p.grounded && (p.stepSide ?? 0) !== B.side) {
      const f = Math.min(1.3, p.moveK) * k, d = p.stepSide ? 1 : -1; B.side = p.stepSide ?? 0;
      B.v.y -= .085 * f; B.v.x += d * .030 * f; B.w.x += .17 * f; B.w.z += d * .22 * f;
    }
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) {
      B.v.addScaledVector(B.p, -210 * h).multiplyScalar(Math.exp(-15 * h)); B.p.addScaledVector(B.v, h);
      B.w.addScaledVector(B.r, -190 * h).multiplyScalar(Math.exp(-13 * h)); B.r.addScaledVector(B.w, h);
    }
  }
  _hit(x, y, z, rx = 0, ry = 0, rz = 0) { const B = this.body; if (B) { B.v.x += x; B.v.y += y; B.v.z += z; B.w.x += rx; B.w.y += ry; B.w.z += rz; } }

  _reloadStep(dt) {
    const W = this.W, t0 = this.reloadT, t1 = (this.reloadT += dt), T = W.reload, cur = this.cur;
    const at = (x) => t0 < x * T && t1 >= x * T;
    // 手碰到槍的那幾下：抓彈匣、扯出來、撞進去、拍、拉到底、彈回去
    const K = RELOAD[cur], m = cur === 'pistol' ? .7 : 1;
    if (at(K.grab[1])) this._hit(0, -.12 * m, 0, .3, 0, -.4);
    if (at(.165)) this._hit(0, -.34 * m, 0, .9, 0, .5);
    if (at(.42)) this._hit(.05, .62 * m, .05, -1.9, 0, -.9);
    if (K.tap && at(K.tap[2])) this._hit(.02, .34, 0, -1.0, 0, -.5);
    if (at(K.charge[1])) this._hit(0, 0, .22, -.5, .5, .3);
    if (at(K.charge[3])) this._hit(0, .06, -.50 * m, 1.1, -.4, 0);
    if (at(.90)) this._hit(0, -.10, .10, .4, 0, .3);
    if (at(0.42)) this.audio.reload(cur, 'in');
    if (at(0.62)) this.audio.reload(cur, 'charge');
    if (at(0.84)) { this.audio.reload(cur, 'ready'); this.ammo[cur] = W.mag; }
    if (t1 >= T) { this.reloadT = -1; this.ammo[cur] = W.mag; }
  }

  // 槍的位置（鏡頭座標）
  _pose(dt, sp, adsK) {
    const handling=this.handlingProfile||HANDLING_PROFILES.classic,motion=this.handling?.pose(this.ads,this.busy);
    const M = this.model, ud = M.userData, rifle = this.cur === 'rifle';
    // 腰射位置、舉槍位置
    const hip = rifle ? new THREE.Vector3(0.17, -0.205, 0.15) : this.cur === 'smg' ? new THREE.Vector3(0.17, -0.205, -0.1) : new THREE.Vector3(0.17, -0.19, -0.4);
    const ads = rifle ? new THREE.Vector3(0, -ud.scopeY, 0.08) : new THREE.Vector3(0, -ud.sightY, this.cur === 'smg' ? -0.23 : -0.36);
    const pos = hip.clone().lerp(ads, ease(this.ads));
    const rot = new THREE.Euler(0, Math.PI, 0, 'YXZ');
    // 腰射時槍口稍微往內
    rot.y += (1 - this.ads) * (rifle ? 0.04 : 0.06);
    // 走路擺動（8 字形）
    const b = this.bobT, bk = Math.min(1, sp) * adsK;
    pos.x += Math.sin(b) * 0.012 * bk; pos.y += -Math.abs(Math.cos(b)) * 0.014 * bk;
    rot.z += Math.sin(b) * 0.018 * bk; rot.y += Math.sin(b - .5) * 0.014 * bk; rot.x += Math.cos(b * 2) * 0.006 * bk;
    // 呼吸
    const br = 1 - (this.holding ? 0.9 : 0);
    pos.y += Math.sin(this.t * 1.6) * 0.0035 * adsK * br; pos.x += Math.sin(this.t * 0.8) * 0.002 * adsK * br;
    if (!motion) { rot.x += Math.sin(this.t * 1.6 - .6) * .0045 * adsK * br; rot.z += Math.sin(this.t * .53) * .006 * adsK * br; rot.y += Math.sin(this.t * .71 + 1) * .004 * adsK * br; }
    // 滑鼠延遲
    if(motion){
      pos.x+=motion.side;pos.y+=motion.vertical;rot.y+=motion.yaw;rot.x+=motion.pitch;rot.z+=motion.yaw*.07;
    }else{
      pos.x += this.sway.x * 0.06 * adsK; pos.y += this.sway.y * 0.05 * adsK;
      rot.y += this.sway.x * 0.35 * adsK; rot.x += this.sway.y * 0.3 * adsK;
    }
    // 跑步：槍斜抱、往下
    const sk = this.sprintK;
    if (sk > 0.001) {
      pos.x += (rifle ? -0.02 : 0.02) * sk; pos.y += -0.06 * sk; pos.z += 0.04 * sk;
      rot.y += (rifle ? 0.75 : 0.5) * sk; rot.x += -0.3 * sk; rot.z += (rifle ? 0.35 : -0.2) * sk;
      pos.x += Math.sin(b) * 0.03 * sk; pos.y += -Math.abs(Math.cos(b)) * 0.03 * sk;
    }
    // 重量：慣性彈簧、橫移時槍身傾斜
    const body = this.body;
    if (body) {
      pos.add(body.p); rot.x += body.r.x; rot.y += body.r.y; rot.z += body.r.z + body.lean * .075; pos.x -= body.lean * .010; pos.y -= Math.abs(body.lean) * .004;
      this.camRoll = body.r.z * .10 - body.lean * .006;
    }
    // 落地
    pos.y -= this.landK * 0.045; rot.x -= this.landK * 0.07; pos.z += this.landK * 0.018;
    // 後座
    if(motion){
      // Immediate visible weapon kick, followed by a clean return; the aim ray stays exact.
      pos.z+=motion.back;pos.y+=motion.back*.12;rot.x-=motion.lift;rot.z+=motion.roll;
    }else{
      const R = rifle ? [.50, .36, .10] : this.cur === 'smg' ? [.46, .26, .10] : [.52, .56, .16], still = 1 - this.ads * .45;
      pos.z += this.kick.z * R[0] * still; pos.y += this.kick.y * .16 * still;
      rot.x -= this.rot.x * R[1] * still; rot.z += this.rot.z * R[2] * still; rot.y += this.rot.y * .16 * still;
    }
    // 換槍：舊槍槍口朝下收走，新槍從下面提上來
    if (this.swapT >= 0) {
      const out = this.swapT < handling.swapOut, u = out ? ease(this.swapT / handling.swapOut) : 1 - ease((this.swapT - handling.swapOut) / (handling.swapDuration-handling.swapOut));
      pos.y -= handling.swapDrop * u; pos.x += (out ? .05 : -.02) * u; pos.z += .06 * u; rot.x += (out ? .7 : rifle ? -.22 : -.6) * handling.swapTilt * u; if (rifle && !out) pos.y -= .16 * u; rot.z += (out ? .35 : -.45) * u; rot.y += (out ? -.2 : .15) * u;
    }
    // 丟手榴彈：右手把槍收到身側，左手去丟
    if (this.nadeT >= 0) { const u = this.nadeT < .14 ? ease(this.nadeT / .14) : 1 - ease((this.nadeT - .30) / .32 < 0 ? 0 : Math.min(1, (this.nadeT - .30) / .32)); pos.y -= 0.11 * u; pos.x += 0.09 * u; pos.z += .05 * u; rot.x -= 0.22 * u; rot.z -= 0.30 * u; rot.y -= .22 * u; }
    // 槍托重擊：先往右後收，再橫著往前砸
    if (this.strikeT >= 0) {
      const t = this.strikeT, w = t < .07 ? ease(t / .07) : t < .13 ? 1 - ease((t - .07) / .06) : 0, h = t < .07 ? 0 : t < .13 ? ease((t - .07) / .06) : 1 - ease(clamp((t - .19) / .22, 0, 1));
pos.x += .05 * w; pos.y += .01 * w; pos.z += .07 * w; rot.y -= .3 * w; rot.z -= .15 * w; pos.lerp(_v.set(0, -.14, -.56), h); rot.y += 1.42 * h; rot.z += .24 * h;
    }
    if (this.hushT >= 0) {
      const t = this.hushT, w = ease(clamp(t / .14, 0, 1)) * (1 - ease(clamp((t - this.hushEnd + .2) / .2, 0, 1))), s = ease(clamp((t - .4) / .1, 0, 1)) * (1 - ease(clamp((t - .56) / .14, 0, 1)));
      pos.x += .03 * w - .09 * s; pos.y -= .07 * w - .05 * s; pos.z += .13 * w - .25 * s; rot.y += .28 * w; rot.x += .16 * w; rot.z -= .3 * w;
    }
    // 翻越：槍收到右側，左手撐上去
    const over = this.vaultK || 0;
    if (over > 0) { pos.x += .06 * over; pos.y -= .02 * over; rot.z -= .38 * over; rot.x -= .20 * over; }
    // 爬梯：槍往下收到畫面外，兩隻手去抓橫桿（位置由 rooftops.mjs 給）
    const climb = this.ladder; this.stowK = lerp(this.stowK || 0, climb ? 1 : 0, 1 - Math.exp(-dt * (climb ? 14 : 9))); if (this.stowK < .003) this.stowK = 0; if (climb) this.climbHands = climb;
    if (this.stowK) { pos.y -= .8 * this.stowK; pos.z += .1 * this.stowK; rot.x += .35 * this.stowK; }
    // 換彈：槍翻過來的程度
    if (this.reloadT >= 0) {
      const K = RELOAD[this.cur], k = track(this.reloadT / this.W.reload, K.well), T = K.tilt;
      pos.x += T.x * k; pos.y += T.y * k; pos.z += T.z * k; rot.x += T.rx * k; rot.y += T.ry * k; rot.z += T.rz * k;
    }
    // 開槍時發熱抖動
    if (this.heat > 1) pos.x += (Math.random() - 0.5) * 0.001 * this.heat;
    // 開放式瞄窗以準心為支點，保留後座、晃動和翻滾，避免把實際射線擠到框外。
    if (this.cur === 'smg' && this.ads > .45 && !this.busy) {
      const align = ease(clamp((this.ads - .45) / (REFLEX_ADS - .45), 0, 1));
      const sight = _v.set(0, ud.sightY, ud.sightZ).applyEuler(rot);
      pos.x -= (pos.x + sight.x) * align;
      pos.y -= (pos.y + sight.y) * align;
    }
    // 若在陰影中，視角場景的太陽變暗
    const H = this.holder;
    if(this.reach&&!this.busy&&this.ads<.1) {
      const k=ease(this.reach);
      pos.y-=.19*k;pos.x+=.085*k;rot.x-=.21*k;
    }
    H.position.lerp(pos, 1); H.rotation.copy(rot);
    for (const k in this.g) { this.g[k].position.set(0, 0, 0); this.g[k].rotation.set(0, 0, 0); }
    this._action(dt);
    // 彈匣：左手拿著的時候照路線走，沒拿就在槍上
    const mag = ud.mag, u = this.reloadT >= 0 ? this.reloadT / this.W.reload : -1;
    mag.position.copy(ud.magHome); mag.rotation.set(0, 0, 0); mag.visible = true;
    if (u >= 0) { const K = RELOAD[this.cur].mag; mag.position.x += track(u, K.x); mag.position.y += track(u, K.y); mag.position.z += track(u, K.z); mag.rotation.x = track(u, K.rx); }
    H.updateMatrixWorld(true);
    this._hands(u);
    // 狙擊鏡裡：手和槍都不畫
    const vis = !this.scoped;
    H.visible = vis; this.arms.root.visible = vis;
  }

  // 槍機、滑套、扳機：開一槍往復一次；打空時滑套停在後面；換彈拉柄跟著左手走
  _action(dt) {
    const ud = this.model.userData, A = ud.moving; if (!A) return;
    this.cycleT = (this.cycleT ?? 9) + dt; const t = this.cycleT;
    const slow = this.cur === 'rifle', back = slow ? 0.07 : 0.028, fwd = slow ? 0.24 : 0.075;
    let k = t < back ? ease(t / back) : t < fwd ? 1 - ease((t - back) / (fwd - back)) : 0;
    const u = this.reloadT >= 0 ? this.reloadT / this.W.reload : -1;
    const pull = this._pull(u);
    if (pull > 0) k = this.cur === 'pistol' && this.ammo.pistol === 0 ? 1 : pull;
    else if (this.cur === 'pistol' && this.ammo.pistol === 0 && u < 0.62 && t > back) k = 1;
    if (A.bolt) A.bolt.o.position.z = A.bolt.z - k * (slow ? 0.082 : 0.036);
    if (A.slide) A.slide.o.position.z = A.slide.z - k * 0.031;
    this.trigK = lerp(this.trigK || 0, this.lastTrigger && !this.busy ? 1 : 0, 1 - Math.exp(-dt * 45));
    if (A.trigger) A.trigger.o.rotation.x = this.trigK * 0.24;
  }

  // 拉柄拉開多少：慢慢拉到底，放手瞬間彈回去
  _pull(u) { if (u < 0) return 0; const [a, , c, d] = RELOAD[this.cur].charge; return u < c ? span(u, a, c - .012) : 1 - span(u, c, d); }

  _hands(u) {
    const M = this.model, A = this.arms, cur = this.cur, R = A.R, L = A.L; if (!R) { A.update(); return; }
    // 右手：握把。食指平常搭在扳機外，要開槍才進去；忙的時候伸直貼著槍身
    const gun = M.matrixWorld; gun.decompose(_p, _q, _w);
    const hold = (side, name, off, rx = 0) => {   // 槍座標的握法 → 鏡頭座標（左手鏡像）；off＝握的零件移動了多少，rx＝零件翻多少
      const g = HOLDS[`${cur}_${name}`], pos = side.left ? side.a ||= new THREE.Vector3() : side.p, q = side.left ? side.b ||= new THREE.Quaternion() : side.q;
      pos.copy(g.p); q.copy(g.q);
      if (rx) { const h = M.userData.magHome; pos.sub(h); _r.setFromAxisAngle(_v.set(1, 0, 0), rx); pos.applyQuaternion(_r).add(h); q.premultiply(_r); }
      if (off) { pos.x += side.left ? -off.x : off.x; pos.y += off.y; pos.z += off.z; }
      const s = side.left ? -1 : 1; _r.set(_q.x, s * _q.y, s * _q.z, _q.w);
      pos.applyQuaternion(_r); pos.x += s * _p.x; pos.y += _p.y; pos.z += _p.z; q.premultiply(_r); return g.f;
    };
    const fr = hold(R, 'R'), out = this.busy || this.sprintK > .4 ? 1 : 0;
    this.indexK = lerp(this.indexK ?? 0, out, .18); const sq = this.trigK || 0;
    for (const k of DIGITS) for (let i = 0; i < 4; i++) R.f[k][i] = fr[k][i];
    for (let i = 0; i < 4; i++) R.f.I[i] = lerp(fr.I[i] + [5, 9, 6, 0][i] * sq - [4, 6, 3, 0][i] * (1 - sq), [-12, -8, -6, 15][i], this.indexK);
    // 左手：目標一個接一個，中間手指張開、從槍外側繞過去
    const mix = (to, k, arc = 0, open = 0) => {   // 從現在的位置往 to 走 k
      if (k <= 0) return; L.p.lerp(L.a, k); L.q.slerp(L.b, k); const s = Math.sin(Math.min(1, k) * Math.PI);
      L.p.x += arc * s; L.p.y -= arc * .35 * s;
      for (const d of DIGITS) for (let i = 0; i < 4; i++) L.f[d][i] = lerp(lerp(L.f[d][i], to[d][i], k), POSES.open[d][i], open * s);
    };
    const f0 = hold(L, 'L'); L.p.copy(L.a); L.q.copy(L.b); for (const d of DIGITS) for (let i = 0; i < 4; i++) L.f[d][i] = f0[d][i];
    if (u >= 0) {
      const K = RELOAD[cur], mag = M.userData.mag, off = _w.subVectors(mag.position, M.userData.magHome);
      if (K.tap) off.y -= .055 * (span(u, K.tap[0], K.tap[1]) - span(u, K.tap[1], K.tap[2]));
      const fm = hold(L, 'M', off, mag.rotation.x); mix(fm, span(u, K.grab[0], K.grab[1]), .035, .8);
      const c = K.charge, travel = { x: 0, y: 0, z: -this._pull(Math.min(u, c[2] - .012)) * (cur === 'rifle' ? .074 : cur === 'smg' ? .032 : .031) };
      if (u > c[2]) { const k = span(u, c[2], c[2] + .05); travel.x = .05 * k; travel.z -= .03 * k; travel.y = .015 * k; }
      const seated = K.tap ? K.tap[2] : .435;
      mix(hold(L, 'C', travel), span(u, seated, c[0]), .055, .75);
      mix(hold(L, 'L'), span(u, K.home[0], K.home[1]), .045, .7);
    }
    const put = (x, y, z, q) => { (L.a ||= new THREE.Vector3()).set(x, y, z); (L.b ||= new THREE.Quaternion()).copy(q); };
    if (this.nadeT >= 0) {
      const t = this.nadeT; put(.20, -.06, -.17, THROW[0]); mix(POSES.ball, span(t, 0, .11), .03, .3);
      put(.05, .00, -.50, THROW[1]); mix(t < .19 ? POSES.ball : POSES.open, span(t, .11, .21));
      put(-.02, -.26, -.50, THROW[2]); mix(POSES.loose, span(t, .21, .36));
      hold(L, 'L'); mix(f0, span(t, .38, .61), .03, .5);
      if (this.nade) { this.nade.visible = t > .02 && t < .2; _v.set(.004, -.048, -.088).applyQuaternion(L.q).add(L.p); this.nade.position.set(-_v.x, _v.y, _v.z); this.nade.quaternion.set(L.q.x, -L.q.y, -L.q.z, L.q.w); }
    } else if (this.nade) this.nade.visible = false;
    if (this.hushT >= 0) {
      const t = this.hushT, e = this.hushEnd; put(.02, .02, -.56, GRAB); mix(POSES.open, span(t, 0, .16), .02, .3);
      put(.045, -.045, -.40, GRAB); mix(POSES.loose, span(t, .18, .32)); hold(L, 'L'); mix(f0, span(t, e - .24, e), .03, .4);
    }
    if (this.guardK > 0 && this.guardAt && this.nadeT < 0) { const g = this.guardAt; put(-g.x + .055, g.y + .012, g.z + .07, GUARD); mix(POSES.ball, ease(Math.min(1, this.guardK * 1.4))); }
    if (this.stowK && this.climbHands) this.climbHands.forEach((h, i) => {
      const k = this.stowK * h.k; if (k <= 0) return; const q = _g.setFromAxisAngle(_v.set(1, 0, 0), -h.pitch).multiply(h.rail ? RAIL : RUNG); _v.set(.004, -.036, -.092).applyQuaternion(q);
      if (i) { put(-h.x - _v.x, h.y - _v.y, h.z - _v.z, q); mix(POSES.fist, k); }
      else { _w.set(h.x - _v.x, h.y - _v.y, h.z - _v.z); R.p.lerp(_w, k); R.q.slerp(q, k); for (const d of DIGITS) for (let j = 0; j < 4; j++) R.f[d][j] = lerp(R.f[d][j], POSES.fist[d][j], k); }
    });
    else if ((this.vaultK || 0) > 0) { put(.13, -.27 - .05 * (this.vaultT || 0), -.40 + .16 * (this.vaultT || 0), PLANT); mix(POSES.flat, this.vaultK); }
    if (this.reach && u < 0 && !this.busy && this.ads < .1) {
      const k = ease(this.reach), g = .5 + .5 * Math.cos(10 * this.t);
      put(.097, -.119 + .018 * Math.sin(10 * this.t), -.50, REACH); mix(g > .5 ? POSES.loose : POSES.ball, k);
    }
    A.update();
  }

  // 世界座標的槍口（光束起點）：視角場景的點 → 鏡頭座標 → 世界
  muzzleWorld(camera, out = new THREE.Vector3()) {
    const M = this.model;
    M.localToWorld(out.copy(M.userData.muzzle));
    if (this.scoped) out.set(0.0, -0.08, -0.4);
    // 前景模型和世界使用不同的視角。保持相同的螢幕投影位置，連切換放大倍率也不會偏移。
    else if (this.viewCamera) {
      const model = this.viewCamera.projectionMatrix.elements, scene = camera.projectionMatrix.elements;
      out.x *= model[0] / scene[0]; out.y *= model[5] / scene[5];
    }
    return out.applyMatrix4(camera.matrixWorld);
  }

  // 視角場景的燈跟著世界的太陽方向（鏡頭座標），在陰影裡就變暗
  light(camera, sunDir, envRot, inShade, dt) {
    this.shade = lerp(this.shade, inShade ? 0.25 : 1, 1 - Math.exp(-dt * 6));
    _q.copy(camera.quaternion).invert();
    this.sun.position.copy(sunDir).applyQuaternion(_q);
    this.sun.intensity = 1.6 * this.shade;
    // 世界與手部各有自己的場景。把近處閃光折算到手部現有的天光，不增加即時燈。
    this.hemi.color.setHex(0xadc8e1);
    this.hemi.intensity = .38 + .27 * this.shade;
    this.vScene.environmentIntensity = .56 + .33 * this.shade;
    for (const { l } of this.fx.lights) {
      if (l.intensity <= 0) continue;
      const d2 = l.position.distanceToSquared(camera.position);
      if (d2 >= l.distance * l.distance) continue;
      const k = Math.min(.9, l.intensity / (9 + d2 * 1.5)) * (1 - d2 / (l.distance * l.distance));
      this.hemi.color.r += l.color.r * k;
      this.hemi.color.g += l.color.g * k;
      this.hemi.color.b += l.color.b * k;
      this.hemi.intensity += .68 * k;
      this.vScene.environmentIntensity += .3 * k;
    }
    if (this.vScene.environmentRotation) { _e.setFromQuaternion(_q); this.vScene.environmentRotation.copy(_e); }
  }
  land(k) { this.landK = Math.min(1.2, this.landK + k); if (!this.handling) this._hit(0, -.35 * k, 0, .9 * k, 0, .4 * k); }
  refill() { for (const k in WEAPONS) this.ammo[k] = WEAPONS[k].mag; this.reloadT = -1; this.swapT = -1; }
}
