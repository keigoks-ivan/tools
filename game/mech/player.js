// 玩家機體的移動：走路、衝刺滑行、快速閃避、跳躍／上升、落地、撞建築、踩車
import * as THREE from 'three';
import { FLIGHT } from './flight.mjs';
import { BAY, overBay } from './battlefields.js';
import { Early } from './mech-feel.mjs?v=1';

const clamp = THREE.MathUtils.clamp;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export const P = {
  walk: 14, boost: 46, qb: 62, jump: 21, hoverAcc: 38, hoverMax: 17, g: 32, r: 3.4,
  en: 100, regen: 40, regenAir: 16, delay: 0.45,
  cBoost: 11, cBoostAir: 15, cHover: 17, cQB: 16, cJump: 6,
};

// 重量感（只有 new Player(..., { heavy: true }) 才啟用；續作、前傳不傳就維持舊行為）。數值集中在這，方便調
export const WEIGHT = {
  // 加速：到全速要幾秒（地面；線性加速）、停下滑行要幾秒。快速閃避（qb）與空中不受影響
  walkT: 0.55, boostT: 0.95, stopT: 0.6,
  // 急轉與反向：推力加大幾倍（方向差 180 度時加滿），turn 地面、airTurn 空中
  turn: 1.1, airTurn: .8,
  // 按住衝刺落地：不硬直，直接滑出去，只頓 slide 秒；踩空後 edge 秒內還能起跳
  slide: .09, edge: .14,
  // 機身轉向限速在 anim.js 的 HEAVY（mech.heavy = true）
  // 落地：超過 lockS 才有硬直，lock0＋超出部分 × lockK 秒（上限 lockMax）
  lockS: 0.8, lock0: 0.3, lockK: 0.25, lockMax: 0.45,
  // 鏡頭：每步下沉／前點／左右傾（跑步／衝刺乘 runK）；落地（乘落地強度 s，另加 s 的平方讓大落差更重）
  step: { drop: 0.9, pitch: 0.5, roll: 0.3, vib: 0.4, runK: 0.5 },
  land: { drop: 2.2, pitch: 1.6, roll: 0, vib: 1.0, big: 0.8 },
  // 後方視角彈簧：把上面的衝量（彈簧位移）換算成鏡頭下沉公尺數、側傾弧度
  chase: { drop: 3.5, roll: 1 },
};

export class Player {
  // hooks：{ land(s), qb(dir), jump(), stomp(o), enOut(), hover(on) }；opts：{ heavy }
  constructor(mech, world, hooks = {}, opts = {}) {
    this.heavy = !!opts.heavy;
    this.m = mech; this.world = world; this.hooks = hooks;
    this.pos = mech.root.position;
    this.groundAt = (x, z) => world.support(x, z, .25, this.pos.y);
    this.vel = new THREE.Vector3();
    this.yaw = mech.legYaw; this.pitch = 0;
    this.grounded = true; this.airT = 0; this.clearance = 0;
    this.en = P.en; this.enIdle = 0; this.overheat = 0;
    this.qbCd = 0; this.qbT = 0; this.qbDir = new THREE.Vector3();
    this.boosting = 0; this.hovering = 0; this.thrust = 0;
    this.flying = false; this.flightCut = false; this.flightAltitude = 0; this.lookUp = 0; this.dashFlight = false;
    this.dashT = 0; this.dashV = new THREE.Vector3();
    this.odT = 0;            // 覺醒剩餘秒數（>0 時 EN 不消耗）
    this.lockMove = 0;       // 重落地硬直
    this.speed = 0;
    this.weaponReadyT = 0;
    this.qbWant = new Early(.2); this.jumpWant = new Early(.16); this.edgeT = 0; this.turnK = 0;   // 提早按也算
  }

  useEN(n) {
    if (this.odT > 0) return true;
    if (this.overheat > 0 || this.en <= 0) return false;
    this.en -= n; this.enIdle = 0;
    if (this.en <= 0) { this.en = 0; this.overheat = 1.6; if (this.hooks.enOut) this.hooks.enOut(); }
    return true;
  }

  // 光劍突進：強制往某方向衝 t 秒
  dash(dir, speed, t) { this.dashV.copy(dir); if(!this.flying)this.dashV.y=0; this.dashV.normalize().multiplyScalar(speed); this.dashT = t; this.vel.y = this.flying?this.dashV.y:Math.max(this.vel.y,dir.y*speed*.5); }

  update(dt, inp) {
    const H = this.hooks, w = this.world;
    // 光劍處決中：身體交給近身戰系統，方向鍵與推進暫停
    if (this.act?.lock) inp = { ...inp, mx: 0, my: 0, lookX: inp.lookX * .25, lookY: inp.lookY * .25, qb: false, boost: false, jump: false, hover: false, flight: false, descend: false, fire: false, lockHold: false, cannon: false };
    this.weaponReadyT = inp.fire || inp.lockHold || inp.lockRelease || inp.hardLock || inp.cannon || this.m.recoil > .15
      ? .85 : Math.max(0, this.weaponReadyT - dt);
    if(!inp.hover)this.flightCut=false;
    if(inp.flightBlocked)this.flying=false;
    if(inp.flight && !inp.flightBlocked) {
      if(this.flying){this.flying=false;this.flightCut=true;}
      else if(this.overheat<=0&&this.en>=FLIGHT.restartEN&&this.lockMove<=0) {
        this.flying=true;this.flightAltitude=this.pos.y;
        if(this.grounded&&this.useEN(P.cJump)){this.vel.y=P.jump;this.grounded=false;this.airT=0;if(H.jump)H.jump();}
      }
    }
    if(inp.flight||inp.hover)this.dashFlight=false;
    // ---- 視角
    this.yaw -= inp.lookX;
    this.pitch = clamp(this.pitch - inp.lookY, -FLIGHT.pitch, FLIGHT.pitch);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const fwd = _v.set(sy, 0, cy), right = _w.set(-cy, 0, sy);
    // ---- 想去的方向
    const wish = new THREE.Vector3().addScaledVector(fwd, inp.my).addScaledVector(right, inp.mx);
    const hasIn = wish.lengthSq() > 0.01;
    this.qbCd -= dt; this.qbT -= dt; this.overheat -= dt; this.enIdle += dt; this.lockMove -= dt; this.dashT -= dt;
    if (this.odT > 0) this.odT -= dt;

    // ---- 快速閃避（點一下 Shift）
    const qbWant = this.qbWant.want(inp.qb, dt), jumpWant = this.jumpWant.want(inp.jump, dt);
    this.edgeT = this.grounded ? WEIGHT.edge : this.edgeT - dt;
    if (qbWant && this.qbCd <= 0 && this.lockMove <= 0 && this.useEN(P.cQB)) {
      this.qbWant.done();
      this.qbDir.copy(hasIn ? wish : fwd).normalize();
      const v0 = new THREE.Vector3(this.vel.x, 0, this.vel.z);
      this.vel.x = this.qbDir.x * P.qb; this.vel.z = this.qbDir.z * P.qb;
      if (this.flying) {   // 飛行中閃避是在原本的速度上再推一把，高速時不會反而煞車
        this.vel.x = v0.x + this.qbDir.x * P.qb; this.vel.z = v0.z + this.qbDir.z * P.qb;
        const k = Math.max(P.qb, v0.length(), FLIGHT.boost) / Math.max(1, Math.hypot(this.vel.x, this.vel.z));
        if (k < 1) { this.vel.x *= k; this.vel.z *= k; }
      }
      if (!this.grounded) this.vel.y = Math.max(this.vel.y, 1.5);
      this.qbCd = 0.42; this.qbT = 0.2;
      if (H.qb) H.qb(this.qbDir);
    }
    // ---- 衝刺滑行（按住 Shift）
    const cost = this.grounded ? P.cBoost : this.flying ? FLIGHT.cruiseCost : P.cBoostAir;
    this.boosting = inp.boost && this.lockMove <= 0 && this.overheat <= 0 && this.useEN(cost * dt) ? 1 : 0;
    // 按住衝刺抬頭、或衝刺中按跳躍：直接飛起來
    const aiming = inp.fire || inp.lockHold || inp.cannon, ahead = inp.my > .3 || !hasIn;
    this.lookUp = this.boosting && !this.flying && !aiming && ahead && this.pitch > FLIGHT.look ? this.lookUp + dt : 0;
    if (this.boosting && !this.flying && !inp.flightBlocked && !this.flightCut && this.en >= FLIGHT.restartEN && (this.lookUp > FLIGHT.lookHold || inp.jump)) {
      this.flying = true; this.flightAltitude = this.pos.y; this.lookUp = 0; this.dashFlight = true;
      if (this.grounded && this.useEN(P.cJump)) { this.vel.y = P.jump; this.grounded = false; this.airT = 0; if (H.jump) H.jump(); }
    }
    if (this.flying && this.boosting && !inp.hover) this.dashFlight = true;
    const vmax = this.flying ? (this.boosting?FLIGHT.boost:FLIGHT.cruise) : this.boosting ? P.boost : P.walk;
    const target = new THREE.Vector3();
    if (hasIn) target.copy(wish).normalize().multiplyScalar(vmax * Math.min(1, wish.length()));
    else if (this.boosting) target.copy(fwd).multiplyScalar(vmax);
    if (this.lockMove > 0) target.set(0, 0, 0);
    // 加速度：地面反應快、空中慢；超速（閃避後）慢慢收
    const hv = new THREE.Vector3(this.vel.x, 0, this.vel.z), sp = hv.length();
    let rate = this.grounded ? (hasIn || this.boosting ? (this.boosting ? 60 : 30) : 36) : this.flying ? (this.boosting ? FLIGHT.accel : hasIn ? FLIGHT.ease : FLIGHT.brake) : (this.boosting ? 40 : 12);
    if (this.heavy && this.grounded && !this.flying) rate = hasIn || this.boosting ? (this.boosting ? P.boost / WEIGHT.boostT : P.walk / WEIGHT.walkT) : P.walk / WEIGHT.stopT;
    if (sp > vmax + 2) rate = this.grounded ? (sp > 70 ? 66 : 42) : this.flying ? FLIGHT.brake : 20;
    if (this.qbT > 0) rate = 0;
    const dv = target.sub(hv);
    const L = dv.length();
    // 急轉、反向時推力加大，不會拖著原本的方向滑很久
    if (this.heavy && L > .01 && sp > 6 && this.qbT <= 0 && (hasIn || this.boosting)) {
      const cos = (hv.x * wish.x + hv.z * wish.z) / (sp * Math.max(.01, wish.length()));
      if (hasIn) this.turnK = Math.max(this.turnK, clamp((1 - cos) / 1.2, 0, 1));
    }
    this.turnK = hasIn && this.heavy ? Math.max(0, this.turnK - dt * 1.3) : 0;   // 轉過來之後餘勁再推一小段
    if (this.turnK && sp <= vmax + 2) rate *= 1 + (this.flying ? WEIGHT.airTurn : this.grounded ? WEIGHT.turn : .5) * this.turnK;
    const mx = rate * dt;
    // 推力全開才大量耗能：速度差越大（起步、急轉、反向）燒得越兇，直飛與緩彎幾乎不燒
    if (this.flying && this.boosting && this.qbT <= 0) this.useEN(clamp(L / vmax * 2 - .24, 0, 1) * FLIGHT.burnCost * dt);
    if (L > mx) dv.multiplyScalar(mx / L);
    this.vel.x += dv.x; this.vel.z += dv.z;
    if (this.dashT > 0) { this.vel.x = this.dashV.x; this.vel.z = this.dashV.z; }

    // ---- 跳躍、上升、重力
    if (jumpWant && (this.grounded || this.heavy && !this.flying && this.edgeT > 0 && this.vel.y <= 0) && this.lockMove <= 0 && this.useEN(P.cJump)) {
      this.jumpWant.done(); this.edgeT = 0;
      this.vel.y = P.jump; this.grounded = false; this.airT = 0;
      if (H.jump) H.jump();
    }
    if(!this.grounded&&inp.hover&&!this.flying&&!this.flightCut&&!inp.flightBlocked&&this.airT>.12&&this.overheat<=0&&this.en>=FLIGHT.restartEN) {
      this.flying=true;this.flightAltitude=this.pos.y;
    }
    const vertical=(inp.hover?1:0)-(inp.descend?1:0);
    // 空中衝刺：高度跟著視線走。steer 是想要的垂直速度，null＝照原本的定高／升降
    const slope = this.flying && this.boosting && !vertical && !aiming && ahead && Math.abs(this.pitch) > FLIGHT.level
      ? Math.sign(this.pitch) * Math.sin(Math.min(1.2, Math.abs(this.pitch) - FLIGHT.level)) : 0;
    const steer = slope ? clamp(slope * FLIGHT.boost, -FLIGHT.dive, FLIGHT.climb) : null;
    if (slope > 0) this.useEN(FLIGHT.riseCost * slope * dt);
    // 衝刺飛行放開後離地不高：自己落地，不用再按別的鍵
    const settle = this.flying && this.dashFlight && !this.boosting && !vertical && !aiming && this.airT > .8 && this.speed < 60 && !overBay(w, this.pos)
      && this.pos.y - w.support(this.pos.x, this.pos.z, P.r, this.pos.y) < (this.pitch < -FLIGHT.look ? FLIGHT.settleDown : FLIGHT.settle);
    if(this.flying&&!this.useEN(((hasIn&&!this.boosting&&vertical>=0?FLIGHT.moveCost:0)+(vertical>0?FLIGHT.riseCost:0))*dt)) {this.flying=false;this.flightCut=true;}
    if(this.flying&&this.en<=0){this.flying=false;this.flightCut=true;}
    const hov = this.flying;
    let ceiling=Infinity;
    if (hov && !this.hovering && H.hover) H.hover(true);
    this.hovering = hov ? 1 : 0;
    if (!this.grounded) {
      this.airT += dt;
      if(hov) {
        ceiling=w.height(this.pos.x,this.pos.z)+FLIGHT.ceiling;
        let want=vertical>0?FLIGHT.rise:vertical<0?-FLIGHT.descend:steer!==null?steer:settle?-16:clamp((this.flightAltitude-this.pos.y)*3,-8,8);
        if(this.airT<.65&&!inp.descend&&!settle)want=Math.max(want,16);
        // 高速貼地：先看前方的地形與腳下的屋頂，太近就提早拉起
        let lift=0;
        if(sp>40&&(this.boosting||!inp.descend))for(const t of [.2,.45,.75]) {
          const floor=w.support(this.pos.x+this.vel.x*t,this.pos.z+this.vel.z*t,P.r,this.pos.y)+FLIGHT.clear;
          lift=Math.max(lift,(floor-this.pos.y)/t);
        }
        want=lift>0?Math.max(want,Math.min(95,lift)):Math.min(want,Math.max(-8,(ceiling-this.pos.y)*3));
        this.vel.y=damp(this.vel.y,want,lift>0?16:5,dt);
        if(lift>0)this.flightAltitude=Math.max(this.flightAltitude,this.pos.y);
        if(vertical||steer!==null||settle||this.airT<.65)this.flightAltitude=this.pos.y+this.vel.y*.2;
      } else this.vel.y -= P.g * dt;
      if (!hov && this.boosting) this.vel.y = damp(this.vel.y, Math.max(this.vel.y, -4), 4, dt);
      if(this.flying&&this.dashT>0){this.vel.y=this.dashV.y;this.flightAltitude=this.pos.y+this.vel.y*dt;}
      if (!this.flying && this.dashT > 0) this.vel.y = Math.max(this.vel.y, -2);
      this.vel.y = Math.max(this.vel.y, -60);
    }
    this.thrust = damp(this.thrust, Math.max(this.boosting, this.hovering, this.qbT > 0 ? 1 : 0, this.dashT > 0 ? 1 : 0), 12, dt);

    // ---- 移動＋碰撞
    const p = this.pos;
    p.y += this.vel.y * dt;
    // 快的時候一格分幾小段走，每段都查碰撞，不會跳過薄牆
    const steps = Math.max(1, Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / 2.6)), h = dt / steps;
    let bump = 0;
    if(this.flying&&p.y>ceiling){p.y=ceiling;this.vel.y=Math.min(0,this.vel.y);this.flightAltitude=ceiling;}
    for (let i = 0; i < steps; i++) {
      const tx = p.x += this.vel.x * h, tz = p.z += this.vel.z * h;
      if (w.collide(p, P.r, p.y)) {   // 撞牆：把往牆裡的速度扣掉
        const nx = p.x - tx, nz = p.z - tz, nl = Math.hypot(nx, nz);
        if (nl > 1e-4) { const d = (this.vel.x * nx + this.vel.z * nz) / nl; if (d < 0) { bump = Math.max(bump, -d); this.vel.x -= d * nx / nl; this.vel.z -= d * nz / nl; } }
      }
    }
    if (bump > 30 && this.flying && H.bump) H.bump(bump);
    const lim = w.bounds || { x0: -700, x1: 700, z0: -700, z1: 700 };
    const kitano = w.battlefield === 'city' ? w.kitano?.bounds : null;
    p.x = clamp(p.x, kitano ? Math.min(lim.x0,kitano.x0-12) : lim.x0, kitano ? Math.max(lim.x1,kitano.x1+12) : lim.x1);
    p.z = clamp(p.z, kitano ? Math.min(lim.z0,kitano.z0-12) : lim.z0, kitano ? Math.max(lim.z1,kitano.z1+12) : lim.z1);
    const ground = w.support(p.x, p.z, P.r, p.y);
    // 海面上斷能時以緊急推力貼水滑行，仍須回充並自行起飛才能完成航道。
    const atSea = overBay(w, p) && ground < BAY.level;
    if (atSea) {
      if (this.grounded) this.airT = 0;
      this.grounded = false;
      const floor = BAY.level + 1.5;
      if (p.y < floor + 4 && this.vel.y <= 0) {
        this.thrust = Math.max(this.thrust, .48);
        this.vel.y = Math.max(this.vel.y, -4 * Math.max(0, p.y - floor));
        this.flightAltitude = Math.max(floor, this.flightAltitude);
        p.y = Math.max(floor, p.y);
      }
    } else if (this.grounded) {
      if (ground < p.y - 1.6) { this.grounded = false; this.airT = 0.2; }   // 從屋頂走出去
      else { p.y = damp(p.y, ground, 25, dt); this.vel.y = 0; }
    } else if (p.y < ground + .5 && this.flying && this.speed > 40 && (this.boosting || !inp.descend)) {   // 高速擦過坡面或屋頂：貼著滑過去，不算落地
      p.y = ground + .5; this.vel.y = Math.max(0, this.vel.y); this.flightAltitude = Math.max(this.flightAltitude, p.y);
    } else if (p.y <= ground && this.vel.y <= 0) {
      const s = clamp(-this.vel.y / 26, 0, 1.6);
      p.y = ground; this.grounded = true; this.flying=false;this.hovering=0;
      if (this.heavy) { if (s > WEIGHT.lockS) this.lockMove = Math.min(WEIGHT.lockMax, WEIGHT.lock0 + (s - WEIGHT.lockS) * WEIGHT.lockK); if (inp.boost) this.lockMove = Math.min(this.lockMove, WEIGHT.slide); }
      else if (s > 0.9) this.lockMove = 0.28;
      this.vel.y = 0;
      if (H.land) H.land(s);
    }
    this.clearance = Math.max(0, p.y - (atSea ? BAY.level : ground));
    this.speed = Math.hypot(this.vel.x, this.vel.z);

    // ---- 踩扁路上的車、推倒樹和路燈
    if (this.grounded && this.speed > 2) w.stomp(p.x, p.z, this.boosting ? 6 : 4.2, this.vel.x, this.vel.z, H.stomp);
    else if (!this.grounded && p.y - ground < 3) w.stomp(p.x, p.z, 5, this.vel.x, this.vel.z, H.stomp);

    // ---- EN 回充
    if (this.enIdle > P.delay && this.overheat <= 0) this.en = Math.min(P.en, this.en + (this.grounded ? P.regen : P.regenAir) * dt);
    if(this.flying&&!this.boosting&&vertical<=0&&(!hasIn||vertical<0)&&this.dashT<=0&&this.overheat<=0)this.en=Math.min(P.en,this.en+FLIGHT.recovery*dt);
    if (this.odT > 0) this.en = P.en;
  }

  // 給動作系統的狀態
  animState(aim, guard = false, cannonActive = false) {
    // carry：腳下的世界正以這個速度往後退（跟車隊同速飛），姿勢要照真正的速度擺
    const vel = this.carry ? new THREE.Vector3(this.vel.x, this.vel.y, this.vel.z - this.carry) : this.vel;
    return {
      vel, grounded: this.grounded, clearance: this.clearance, guard, boost: this.grounded ? Math.max(this.boosting, this.carry ? 1 : 0, this.qbT > 0 || this.act && this.dashT > 0 ? 1 : 0) : 0,
      torsoYaw: this.yaw, pitch: this.pitch, thrust: this.thrust, aim: cannonActive || this.weaponReadyT > 0 ? aim : null, lean: this.act?.lean ?? (this.dashT > 0 ? 0.25 : 0), coil: this.act?.coil || 0, rush: this.act && this.dashT > 0 ? 1 : 0, flight: this.flying?1:0, groundAt: this.groundAt,
    };
  }
}
