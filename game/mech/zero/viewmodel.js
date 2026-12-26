// 第一人稱武器：駕駛員的手臂（真人模型）＋長槍／手槍／衝鋒槍。舉槍、狙擊鏡、後座、晃動、換彈、跑步姿勢、換槍
//   視角場景（vScene）是鏡頭座標：鏡頭在原點看 −Z，右＝+X
import * as THREE from 'three';
import { Arms } from './human.js';
import { makeRifle, makePistol, makeSMG } from './guns.js';
import { HANDLING_PROFILES, ResponsiveHandling } from './handling.mjs';

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = (t) => t * t * (3 - 2 * t);
const REFLEX_ADS = .82;
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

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
    this.arms = new Arms(kit);
    vScene.add(this.arms.root);
    this.g = { rifle: makeRifle(), pistol: makePistol(), smg: makeSMG() };
    this.holder = new THREE.Group(); vScene.add(this.holder);
    for (const k in this.g) { const m = this.g[k]; m.visible = k === 'rifle'; this.holder.add(m); m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); }
    this.cur = 'rifle';
    this.ammo = Object.fromEntries(Object.entries(WEAPONS).map(([k, w]) => [k, w.mag]));
    this.cd = 0; this.reloadT = -1; this.swapT = -1; this.swapTo = null; this.nadeT = -1; this.nadeGo = false;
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
  get model() { return this.g[this.cur]; }
  get busy() { return this.reloadT >= 0 || this.swapT >= 0 || this.nadeT >= 0; }
  get reflexReady() { return this.cur === 'smg' && this.ads >= REFLEX_ADS && !this.busy && this.sprintK < .35; }
  setHandlingProfile(profile='classic') {
    if(!Object.hasOwn(HANDLING_PROFILES,profile))throw new TypeError('Unknown weapon handling profile');
    this.handlingProfile=HANDLING_PROFILES[profile];this.handling=profile==='responsive'?new ResponsiveHandling():null;
    return this;
  }
  resetHandling(){this.handling?.reset();this.sway.set(0,0);this.sprintK=0;this.landK=0;this.bobT=0;}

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
    // ---- 開槍
    this.cd -= dt;
    const trig = c.fire, press = trig && !this.lastTrigger;
    this.lastTrigger = trig;
    const wantFire = press || (W.auto && trig && this.cd < -(W.autoRof - W.rof));
    if (wantFire && !this.busy && this.cd <= 0 && p.sprintK < 0.35) {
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

  _reloadStep(dt) {
    const W = this.W, t0 = this.reloadT, t1 = (this.reloadT += dt), T = W.reload, cur = this.cur;
    const at = (x) => t0 < x * T && t1 >= x * T;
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
    rot.z += Math.sin(b) * 0.018 * bk;
    // 呼吸
    const br = 1 - (this.holding ? 0.9 : 0);
    pos.y += Math.sin(this.t * 1.6) * 0.0035 * adsK * br; pos.x += Math.sin(this.t * 0.8) * 0.002 * adsK * br;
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
    // 落地
    pos.y -= this.landK * 0.045; rot.x -= this.landK * 0.07; pos.z += this.landK * 0.018;
    // 後座
    if(motion){
      // Immediate visible weapon kick, followed by a clean return; the aim ray stays exact.
      pos.z+=motion.back;pos.y+=motion.back*.12;rot.x-=motion.lift;rot.z+=motion.roll;
    }else{
      pos.z += this.kick.z * 0.04 * (1 - this.ads * 0.5); pos.y += this.kick.y * 0.01;
      rot.x += this.rot.x * 0.02; rot.z += this.rot.z * 0.02; rot.y += this.rot.y * 0.02;
    }
    // 換槍：放下再舉起
    if (this.swapT >= 0) { const u = this.swapT < handling.swapOut ? ease(this.swapT / handling.swapOut) : 1 - ease((this.swapT - handling.swapOut) / (handling.swapDuration-handling.swapOut)); pos.y -= handling.swapDrop * u; rot.x -= handling.swapTilt * u; }
    // 丟手榴彈：槍往右下壓開，出手後舉回來
    if (this.nadeT >= 0) { const u = this.nadeT < 0.2 ? ease(this.nadeT / 0.2) : 1 - ease((this.nadeT - 0.2) / 0.42); pos.y -= 0.28 * u; pos.x += 0.06 * u; rot.x -= 0.55 * u; rot.z -= 0.35 * u; }
    // 換彈：槍往左下翻轉
    let magOff = 0, lh = null;
    if (this.reloadT >= 0) {
      const u = this.reloadT / this.W.reload;
      const tilt = u < 0.12 ? ease(u / 0.12) : u < 0.8 ? 1 : 1 - ease((u - 0.8) / 0.2);
      pos.x -= 0.04 * tilt; pos.y += 0.085 * tilt; pos.z -= 0.12 * tilt;
      rot.z += (rifle ? 0.45 : 0.35) * tilt; rot.x -= 0.12 * tilt; rot.y += 0.12 * tilt;
      // 拔出與插入使用同一條軌跡，左手直接跟隨彈匣，避免重複位移。
      if (u < 0.12) magOff = 0;
      else if (u < 0.27) magOff = ease((u - 0.12) / 0.15) * 0.32;
      else if (u < 0.32) magOff = 0.32;
      else if (u < 0.42) magOff = 0.32 * (1 - ease((u - 0.32) / 0.1));
      else magOff = 0;
      // 左手路線（槍座標）：去彈匣 → 往下離開 → 拿新的回來 → 插入後拍一下 → 回護木
      lh = u;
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
    ud.mag.position.copy(ud.magHome); ud.mag.visible = true;
    ud.mag.position.y -= magOff;
    if (lh !== null) ud.mag.visible = !(lh > 0.27 && lh < 0.32);
    H.updateMatrixWorld(true);
    this._hands(lh, magOff);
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
    if (u > 0.58 && u < 0.66) k = Math.sin((u - 0.58) / 0.08 * Math.PI) * (A.bolt ? 0.9 : 1);
    else if (this.cur === 'pistol' && this.ammo.pistol === 0 && u < 0.62 && t > back) k = 1;
    if (A.bolt) A.bolt.o.position.z = A.bolt.z - k * (slow ? 0.082 : 0.036);
    if (A.slide) A.slide.o.position.z = A.slide.z - k * 0.031;
    this.trigK = lerp(this.trigK || 0, this.lastTrigger && !this.busy ? 1 : 0, 1 - Math.exp(-dt * 45));
    if (A.trigger) A.trigger.o.rotation.x = this.trigK * 0.24;
  }

  _hands(lh, magOff) {
    const M = this.model, ud = M.userData, G = this.arms.grip, rifle = this.cur !== 'pistol';
    const wq = M.getWorldQuaternion(_q);
    const F = new THREE.Vector3(0, 0, 1).applyQuaternion(wq), U = new THREE.Vector3(0, 1, 0).applyQuaternion(wq), L = new THREE.Vector3(1, 0, 0).applyQuaternion(wq);
    M.localToWorld(G.R.copy(ud.gripR));
    G.RD.copy(F).addScaledVector(U, rifle ? -0.45 : -0.55).normalize();
    G.RS.copy(U).negate().addScaledVector(F, 0.35).normalize();
    G.curlR = rifle ? 0.78 : 0.74;
    // 左手
    let lp = ud.gripL.clone();
    const R = L.clone().negate();
    let LD = rifle ? R.clone().addScaledVector(F, 0.45).addScaledVector(U, 0.2) : R.clone().multiplyScalar(0.6).addScaledVector(F, 0.2).addScaledVector(U, -0.6);
    let LS = rifle ? F.clone().negate() : F.clone().negate().addScaledVector(U, -0.3);
    let curlL = rifle ? 0.78 : 0.82;
    if (lh !== null) {
      const u = lh;
      const magP = ud.mag.position.clone().add(new THREE.Vector3(0.14, -0.055, 0.04));
      const charge = ud.charge ? ud.charge.clone() : this.cur === 'smg' ? new THREE.Vector3(0.045, 0.035, 0.31) : rifle ? new THREE.Vector3(0.05, 0.045, 0.56) : new THREE.Vector3(0.026, 0.035, -0.015);
      const home = ud.magHome.clone().add(new THREE.Vector3(0.14, -0.055, 0.04));
      let target;
      if (u < 0.12) target = lp.clone().lerp(home, ease(u / 0.12));
      else if (u < 0.44) target = magP;
      else if (u < 0.58) target = home.clone().lerp(charge, ease((u - 0.44) / 0.14));
      else if (u < 0.66) { target = charge.clone(); target.z -= Math.sin((u - 0.58) / 0.08 * Math.PI) * 0.035; }
      else target = charge.clone().lerp(lp, ease(clamp((u - 0.66) / 0.2, 0, 1)));
      lp = target;
      const hold = ease(clamp(u / 0.12, 0, 1)) * (1 - ease(clamp((u - 0.44) / 0.14, 0, 1)));
      LD.lerp(R, hold); LS.lerp(U.clone().negate(), hold); curlL = lerp(curlL, 0.76, hold);
    }
    M.localToWorld(G.L.copy(lp));
    G.LD.copy(LD).normalize(); G.LS.copy(LS).normalize(); G.curlL = curlL;
    if(this.reach&&lh===null&&!this.busy&&this.ads<.1){
      const u=ease(this.reach);
      G.L.lerp(_v.set(-.097,-.119+.018*Math.sin(10*this.t),-.552),u);
      G.LD.lerp(_v.set(.15,.22,-.96),u).normalize();
      G.LS.lerp(_v.set(-.37,-.91,-.13),u).normalize();
      G.curlL=lerp(curlL,.19+.11*Math.cos(10*this.t),u);
    }
    this.arms.update();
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
  land(k) { this.landK = Math.min(1.2, this.landK + k); }
  refill() { for (const k in WEAPONS) this.ammo[k] = WEAPONS[k].mag; this.reloadT = -1; this.swapT = -1; }
}
