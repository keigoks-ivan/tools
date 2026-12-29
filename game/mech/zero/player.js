// 駕駛員：第一人稱移動（走／跑／蹲／跳、上樓梯、撞牆滑開）、生命＋個人護盾
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
// 滑鏟：衝刺中按蹲。t＝多久、v＝起步速度、end＝收尾速度、cd＝下一次要隔多久
export const SLIDE = { t: .68, v: 9.4, end: 4.2, min: 5.2, cd: .5, turn: 2.2 };
export const P = {
  r: 0.34, stand: 1.62, crouch: 1.05, head: 0.14,
  walk: 4.3, run: 6.9, crouchV: 2.3, adsV: 2.6,
  acc: 42, air: 9, fric: 12, g: 19, jump: 5.8, step: 0.48,
  hp: 100, shield: 60, regen: 4.2, shieldRate: 30,
};

// 玩家、同伴與駐軍共用相同的落腳、淨空與動態碰撞判斷。
export function crossingPath(S,p,dir,scale=1) {
  const q=p.clone(),r=P.r*Math.max(1,scale);
  let top=p.y,first=0,edge=0;
  for(let i=1;i<=24;i++){
    const d=i*.1;
    q.copy(p).addScaledVector(dir,d);
    const h=S.floorAt(q.x,q.z,p.y+1.26,r*.6);
    if(h>p.y+P.step){top=Math.max(top,h);edge=d;first||=d;}
    if(!edge && d>1.05)return null;
    const climb=i===24 && edge===d && h===top && d-first>1.15;
    if(!climb && !(edge && d>edge+r && Math.abs(h-p.y)<.32))continue;
    if(S.pushOut(q.clone(),r,h+.005,h+(P.stand+P.head)*scale,0))return null;
    if(climb){
      // 寬平台要能容納整隻腳，狹長欄杆或懸空的一端均不算落點。
      for(const side of [-1,1]){
        const x=q.x+dir.z*side*r,z=q.z-dir.x*side*r;
        if(Math.abs(S.floorAt(x,z,h+.03)-h)>.05)return null;
      }
    }
    for(let j=0;j<=i;j++){
      const x=p.x+dir.x*j*.1,z=p.z+dir.z*j*.1;
      if(S.ceilAt(x,z,p.y+.4,r)<top+1.91*scale)return null;
      if(S.pushOut(q.set(x,top,z),r,top+.005,top+1.91*scale,0))return null;
    }
    return {start:p.clone(),end:q.set(p.x+dir.x*d,h,p.z+dir.z*d),top:top+.12,first,climb,t:0,duration:.39+d*.117+(climb?.21:0)};
  }
  return null;
}
export function crossingFrame(v,dt) {
  v.t=Math.min(1,v.t+dt/v.duration);
  const t=v.t,k=THREE.MathUtils.smoothstep(t,.29,.78);
  const rise=THREE.MathUtils.smoothstep(t,0,.29),land=THREE.MathUtils.smoothstep(t,.78,1);
  const q=v.start.clone().lerpVectors(v.start,v.end,k);
  q.y=v.start.y+(v.top-v.start.y)*rise+(v.end.y-v.top)*land;
  return q;
}

export class Pilot {
  constructor(solid, recovery = {}) {
    this.solid = solid;
    this.setRecovery(recovery);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.crouchK = 0; this.eyeH = P.stand;
    this.grounded = true; this.airT = 0;
    this.sprint = false; this.sprintK = 0;
    this.hp = P.hp; this.shield = P.shield; this.hurtT = 99; this.dead = false;
    this.stepPh = 0; this.stepSide = 0; this.onStep = null; this.onLand = null;
    this.moveK = 0;    // 移動速度 0..1（給晃動、準心擴散）
    this.stam = 0;     // 喘（衝刺累積）
    this.frozen = false; this.vault = null; this.vaultLean = 0; this.jumpWant = this.slideT = this.slideCd = 0; this.slideDir = new THREE.Vector3();
    this.stepLag = this.lastRise = 0;   // 踩上一階、走進樓梯口時身體一格就到位，視線慢半拍跟上
  }
  // Each game can tune recovery without changing the series movement or defaults.
  setRecovery(profile = {}) {
    const value = (key, fallback) => Number.isFinite(profile[key]) && profile[key] >= 0 ? profile[key] : fallback;
    this.recovery = { shieldDelay: value('shieldDelay', P.regen), shieldRate: value('shieldRate', P.shieldRate), healthFloor: Math.min(P.hp, value('healthFloor', 40)), healthRate: value('healthRate', 6) };
  }
  reset(p, yaw) {
    this.frozen = false; this.vault = null; this.vaultLean = 0; this.jumpWant = this.slideT = this.slideCd = 0;
    this.sprint = false; this.sprintK = this.moveK = this.airT = this.stam = 0; this.grounded = true;
    this.stepPh = 0; this.stepSide = 0; this.stepLag = this.lastRise = 0;
    this.pos.copy(p); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = 0;
    this.hp = P.hp; this.shield = P.shield; this.dead = false; this.hurtT = 99; this.crouchK = 0; this.eyeH = P.stand;
    this.pos.y = this.solid.floorAt(p.x, p.z, p.y + 1);
  }
  get eye() { return new THREE.Vector3(this.pos.x, this.pos.y + this.eyeH, this.pos.z); }
  fwd(out = new THREE.Vector3()) { return out.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); }

  // 衝刺中按蹲：往移動方向滑出去；回傳有沒有滑成
  slide() {
    const v = Math.hypot(this.vel.x, this.vel.z);
    if (this.slideT > 0 || this.slideCd > 0 || !this.grounded || this.vault || this.frozen || v < SLIDE.min || this.sprintK < .5) return false;
    this.slideDir.set(this.vel.x / v, 0, this.vel.z / v); this.slideT = SLIDE.t; this.onSlide?.(); return true;
  }
  vaultPath(dir) { return crossingPath(this.solid,this.pos,dir); }
  moveVault(dt) {
    const v=this.vault;
    const q=crossingFrame(v,dt);
    const t=v.t;
    if(this.solid.pushOut(q,P.r,q.y+.006,q.y+P.stand+P.head,0)){
      this.vault=null;this.vaultLean=0;this.eyeH=P.stand;
      return;
    }
    this.vel.set(0,0,0);this.pos.copy(q);
    this.vaultLean=Math.sin(t*Math.PI);
    this.eyeH=P.stand-.37*this.vaultLean;
    this.sprintK=Math.max(this.sprintK,this.vaultLean);
    this.grounded=t>=1;
    if(this.grounded){this.vault=null;this.airT=0;this.onLand?.(.44);}
  }

  // c：{mx,my,lookX,lookY,jump,sprint,crouch,ads}
  update(dt, c) {
    if (this.frozen) return;
    this.yaw -= c.lookX; this.pitch = clamp(this.pitch - c.lookY, -1.45, 1.45);
    const S = this.solid, p = this.pos;
    if(!this.vault && c.jump && c.my>.5 && this.grounded && this.crouchK<.1 && !c.ads) {
      this.vault=this.vaultPath(new THREE.Vector3(Math.sin(this.yaw),0,Math.cos(this.yaw)));
      if(this.vault)this.onJump?.();
    }
    if(this.vault){this.moveVault(dt);this.hurtT+=dt;return;}
    // 早一點點按、或剛踩空才按，都算跳成功
    this.jumpWant = c.jump ? .12 : Math.max(0, this.jumpWant - dt); this.slideCd -= dt;
    const jump = this.jumpWant > 0 && (this.grounded || this.airT < .1 && this.vel.y <= 0);
    if (this.slideT > 0 && ((this.slideT -= dt) <= 0 || !this.grounded || jump)) { this.slideT = 0; this.slideCd = SLIDE.cd; }
    const sliding = this.slideT > 0;
    // 蹲（頭頂有東西就站不起來）
    let want = c.crouch || sliding ? 1 : 0;
    if (!want && this.crouchK > 0.05 && S.ceilAt(p.x, p.z, p.y + 0.5, P.r * 0.8) < p.y + P.stand + 0.1) want = 1;
    this.crouchK += clamp(want - this.crouchK, -dt * 6, dt * (sliding ? 9 : 6));
    const tall = THREE.MathUtils.lerp(P.stand, P.crouch, this.crouchK), y0 = p.y;   // 碰撞用的身高，不受視線緩衝影響
    // 目標速度
    const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);   // 右手在 −X（面向 +Z）
    const wish = new THREE.Vector3().addScaledVector(fwd, c.my).addScaledVector(right, c.mx);
    const wl = wish.length(); if (wl > 1) wish.divideScalar(wl);
    this.sprint = c.sprint && c.my > 0.3 && !c.ads && this.crouchK < 0.3;
    this.sprintK += clamp((this.sprint ? 1 : 0) - this.sprintK, -dt * 9, dt * 5);
    let vmax = this.sprint ? P.run : P.walk;
    if (c.ads) vmax = Math.min(vmax, P.adsV);
    vmax = THREE.MathUtils.lerp(vmax, P.crouchV, this.crouchK);
    if (c.slow) vmax *= c.slow;
    const tgt = wish.multiplyScalar(vmax);
    const h = new THREE.Vector3(this.vel.x, 0, this.vel.z);
    const k = this.grounded ? P.acc : P.air;
    const dv = tgt.sub(h), dl = dv.length(), mx = k * dt;
    if (dl > mx) dv.multiplyScalar(mx / dl);
    this.vel.x += dv.x; this.vel.z += dv.z;
    if (sliding) {   // 速度先快後慢，方向可以稍微跟著視線轉
      const u = 1 - this.slideT / SLIDE.t, v = SLIDE.v + (SLIDE.end - SLIDE.v) * u * u, a = 1 - Math.exp(-SLIDE.turn * dt * (c.my > .3 ? 1 : 0));
      this.slideDir.lerp(fwd, a).normalize(); this.vel.x = this.slideDir.x * v; this.vel.z = this.slideDir.z * v;
    }
    // 跳
    if (jump && (this.crouchK < 0.5 || this.slideCd === SLIDE.cd)) { this.vel.y = P.jump; this.grounded = false; this.jumpWant = 0; this.airT = Math.max(this.airT, .1); this.onJump && this.onJump(); }
    this.vel.y -= P.g * dt;
    // 移動（分兩步，避免穿牆）
    const n = Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / 0.2) || 1;
    for (let i = 0; i < n; i++) {
      p.x += this.vel.x * dt / n; p.z += this.vel.z * dt / n;
      const bx = p.x, bz = p.z;
      S.pushOut(p, P.r, p.y, p.y + tall + P.head, P.step);
      // 撞牆：把速度裡朝牆的分量拿掉（沿牆滑）
      const px = p.x - bx, pz = p.z - bz, pl = Math.hypot(px, pz);
      if (pl > 1e-5) { const nx = px / pl, nz = pz / pl, vn = this.vel.x * nx + this.vel.z * nz; if (vn < 0) { this.vel.x -= vn * nx; this.vel.z -= vn * nz; } }
    }
    p.y += this.vel.y * dt;
    // 地面／樓梯／頂到天花板
    const floor = S.floorAt(p.x, p.z, p.y + P.step, P.r * 0.6);
    const ceil = S.ceilAt(p.x, p.z, p.y + 0.4, P.r * 0.6);
    if (p.y + tall + P.head > ceil && this.vel.y > 0) { this.vel.y = 0; p.y = ceil - tall - P.head; }
    const was = this.grounded;
    if (p.y <= floor + 0.001 || (was && this.vel.y <= 0 && p.y - floor < 0.3)) {
      if (!was && this.airT > 0.25 && this.onLand) this.onLand(clamp(-this.vel.y / 12, 0, 1.5));
      p.y = floor; if (this.vel.y < 0) this.vel.y = 0; this.grounded = true; this.airT = 0;
    } else { this.grounded = false; this.airT += dt; }
    // 樓梯兩端與路緣會在一格內升降十幾公分；只緩衝突然多出來的那一段，走在斜面上不延遲
    this.stepLag *= Math.exp(-dt * 14);
    if (was && this.grounded) {
      const jolt = p.y - y0 - this.lastRise, ease = clamp(jolt, -1.5 * dt, 1.5 * dt);   // 上下的速度逐格靠近，差額交給緩衝
      this.lastRise += ease; this.stepLag = clamp(this.stepLag - jolt + ease, -0.3, 0.3);
    } else this.lastRise = 0;
    this.eyeH = tall + this.stepLag;
    // 摩擦（沒按方向鍵時）
    if (this.grounded && wl < 0.1) { const f = Math.exp(-P.fric * dt); this.vel.x *= f; this.vel.z *= f; }
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.moveK = clamp(sp / P.walk, 0, 1.6);
    // 腳步
    if (this.grounded && sp > 0.8 && !sliding) {
      this.stepPh += dt * sp / (this.sprint ? 1.9 : 1.45);
      if (this.stepPh >= 1) { this.stepPh -= 1; this.stepSide ^= 1; this.onStep && this.onStep(clamp(sp / P.run, 0, 1)); }
    }
    this.stam = clamp(this.stam + (this.sprint ? dt * 0.12 : -dt * 0.18), 0, 1);
    // 護盾回充
    this.hurtT += dt;
    if (this.hurtT > this.recovery.shieldDelay && !this.dead) {
      if (this.shield < P.shield) { if (this.shield <= 0 && this.onRecharge) this.onRecharge(); this.shield = Math.min(P.shield, this.shield + this.recovery.shieldRate * dt); }
      if (this.hp < this.recovery.healthFloor) this.hp = Math.min(this.recovery.healthFloor, this.hp + this.recovery.healthRate * dt);
    }
  }

  damage(d) {
    if (this.dead) return 0;
    this.hurtT = 0;
    const hadShield = this.shield > 0;
    const s = Math.min(this.shield, d); this.shield -= s; d -= s;
    if (hadShield && this.shield <= 0 && this.onShieldBreak) this.onShieldBreak();
    this.hp -= d;
    if (this.hp <= 0) { this.hp = 0; this.dead = true; }
    return d;
  }
}
