// 機體動作：腳用 IK（反向運動學＝給腳掌目標點、反算髖膝角度）真的踩在地上不滑；
// 重型機械的節奏：落腳時骨盆下沉＋機身震一下、重心左右移到支撐腳、加減速時上身慣性前傾後仰（會回彈）、
// 軀幹扭轉像伺服馬達（快、略過頭再停）、頭部「掃描—停住—再掃描」的機器人式轉頭、單眼沿滑軌快速跳動。
// 美術（外型）在 mechs.js；這個檔只管動。
import * as THREE from 'three';
import { updateThrust } from './vector-thrust.mjs?v=3';
import { poseFreeHand } from './hand-motion.mjs';
import { LOAD, ARC, TRANSITION } from './mech-clips.mjs?v=1';

// Blender 動作控制器共用 25 個採樣點。每台機體只保存當下姿勢，不複製曲線。
function sample(track, phase, out, blend = 1) {
  const t = Math.max(0, Math.min(1, phase)) * 24, frame = Math.min(23, Math.floor(t));
  const width = out.length, start = frame * width;
  for (let i = 0; i < width; i++) {
    const a = track[start + i], b = track[start + width + i];
    const value = (a + (b - a) * (t - frame)) * .001;
    out[i] += (value - out[i]) * blend;
  }
}

const TAU = Math.PI * 2;
const LEGS = [['R', 0, -1], ['L', 0.5, 1]];
const GAITS = {
  cangyan: { support: .67, stride: 3.55, max: 6.65, lift: .43, sway: .35, weight: 1.07, stance: 1.63, bend: .17, pivot: 4.7 },
  falcon: { support: .61, stride: 2.90, max: 5.30, lift: .50, sway: .29, weight: .78, stance: 1.61, bend: .20, pivot: 6.2 },
  ikaruga: { support: .73, stride: 4.25, max: 7.85, lift: .33, sway: .44, weight: 1.32, stance: 1.71, bend: .24, pivot: 3.55 },
  grunt: { support: 0.68, stride: 3.6, max: 7.2, lift: 0.38, sway: 0.42, weight: 1, stance: 1.63, bend: 0.15, pivot: 4.6 },
  brawler: { support: .64, stride: 3.25, max: 7.25, lift: .50, sway: .37, weight: 1.08, stance: 1.68, bend: .24, pivot: 5.15 },
  ace: { support: 0.62, stride: 3.4, max: 7.2, lift: 0.48, sway: 0.3, weight: 0.8, stance: 1.57, bend: 0.2, pivot: 5.5 },
  heavy: { support: 0.72, stride: 4.2, max: 7.8, lift: 0.28, sway: 0.5, weight: 1.35, stance: 1.72, bend: 0.25, pivot: 3.1 },
};
// 只給敵機。glide 是腳步能追上的速度上限，bank、drive 是側傾與前壓幅度，plant 是開火時額外的屈膝量。
const ENEMY = {
  grunt:   { glide: 18, bank: .33, drive: .31, plant: .30 },
  brawler: { glide: 20, bank: .35, drive: .42, plant: .22 },
  ace:     { glide: 20, bank: .44, drive: .34, plant: .16 },
  heavy:   { glide: 12, bank: .15, drive: .18, plant: .78 },
};
// 重量模式（mech.heavy = true 才啟用，預設關閉＝舊行為）：機身轉向限速、落腳多沉＋落地相位拉長、上身微晃
export const HEAVY = {
  turnMax: 2.2, turnLag: 1.1,   // 機身（腿）最大轉速 rad/s；落後瞄準超過 turnLag 時可加快到 2 倍，其餘差角由軀幹扭腰吸收（準心不變）
  dip: 1.45, bob: 1.35,         // 落腳下沉衝量、步伐起伏幅度的倍率
  hold: 0.04,                   // 支撐相位加長（落地停頓感）；步頻不變，擺動期變短
  tilt: 0.2, roll: 0.08,        // 落腳時上身前點（dip 位移 × tilt）、隨骨盆左右晃（sway × roll）
};
const _v = new THREE.Vector3(), _inv = new THREE.Matrix4();
const _landing = new THREE.Vector3(), _soleRotation = new THREE.Euler(0, 0, 0, 'YXZ');
const UP = new THREE.Vector3(0, 1, 0), _footQ = new THREE.Quaternion(), _parentQ = new THREE.Quaternion();
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function wrap(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
export function lerpAngle(a, b, t) { return a + wrap(b - a) * t; }
export function damp(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }

// 彈簧（w＝快慢、z＝阻尼；z<1 會稍微過頭再回來，機械感的來源）
class Spring {
  constructor(w, z, x = 0) { this.w = w; this.z = z; this.x = x; this.v = 0; }
  step(target, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.w * this.w * (target - this.x) - 2 * this.z * this.w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

// 兩段腿 IK：在髖部座標求大腿、小腿角度（膝蓋往前彎）
function legIK(out, Lt, Ls, a0, b0, dx, dy, dz) {
  const roll = Math.atan2(dx, -dy);
  const dv = Math.hypot(dx, dy);
  const d = clamp(Math.hypot(dv, dz), 0.2, (Lt + Ls) * 0.999);
  const phi = Math.atan2(dz, dv);
  const al = Math.acos(clamp((Lt * Lt + d * d - Ls * Ls) / (2 * Lt * d), -1, 1));
  const ga = Math.acos(clamp((Ls * Ls + d * d - Lt * Lt) / (2 * Ls * d), -1, 1));
  const hip = a0 - (phi + al);
  const knee = -hip + b0 - (phi - ga);
  out.hip = hip; out.knee = knee; out.roll = roll;
  return out;
}

export class MechMotion {
  constructor(m) {
    this.m = m;
    this.gait = m.root.userData.originalCangyan ? GAITS.cangyan : m.stance ? null : GAITS[m.schemeKey] || GAITS.grunt;
    this.enemy = !m.stance && ENEMY[m.schemeKey === 'hound' ? 'grunt' : m.schemeKey];
    this.load = new Float32Array(8); this.arc = new Float32Array(4);
    this.transition = new Float32Array(5);
    this.action = null; this.actionT = 0; this.moving = false;
    this.flinch = 0; this.hitSide = 0; this.collapse = 0;
    this.brace = 0; this.braking = 0; this.previousSpeed = 0;
    const b = m.bones, L = m.L;
    this.shoulderZ = b.shoulderR.position.z;
    this.guard = 0; this.stagger = 0; this.heave = 0;
    // 近身戰：reeling＝剛失衡往後仰、kneel＝單膝跪地、over＝砍空往前衝過頭、parryT＝格擋後手臂被彈開／頂回去、coil＝蓄力壓低
    this.reeling = 0; this.reelT = 9; this.reelKind = ''; this.kneel = 0; this.kneelSide = 'R'; this.over = 0; this.buckle = 0; this.buckleSide = 1;
    this.parryT = 9; this.coil = 0; this.rush = 0;
    this.landingPrep = 0; this.touchdown = 0; this.descent = 0; this.wasAirborne = false;
    this.signalLeft = 0;
    this.aimBlend = 0; this.lastStride = 0;
    const th = b.kneeR.position, sh = b.ankleR.position;
    this.Lt = Math.hypot(th.y, th.z); this.Ls = Math.hypot(sh.y, sh.z);
    this.a0 = Math.atan2(th.z, -th.y); this.b0 = Math.atan2(sh.z, -sh.y);
    this.legLen = this.Lt + this.Ls;
    this.ankleY = L.pelvis + b.hipR.position.y + th.y + sh.y;   // 靜止時腳踝離地高度
    this.ankleZ = b.hipR.position.z + th.z + sh.z;
    this.toe = m.footToe || (this.gait ? 2.5 : 2.3); this.heel = m.footHeel || (this.gait ? 1.95 : 1.7);
    this.cyc = 0; this.g = 0; this.dir = 1; this.line = 0;
    this.turning = false; this.forwardStride = 0; this.sideStride = 0;
    this.readyToStep = true; this.boostLead = 1; this.boosting = false;
    this.st = { R: true, L: true };
    this.feet = Object.fromEntries(['R', 'L'].map((n) => [n, { target: new THREE.Vector3(), anchor: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), yaw: 0, fromYaw: 0, toYaw: 0, ready: false, stance: true, sampleT: 0, neutral: new THREE.Vector3(), neutralW: new THREE.Vector3() }]));
    this.rootPrev = null;
    this.t = Math.random() * 10;
    this.shock = 0;
    this.lastVX = 0; this.lastVZ = 0; this.forceF = 0; this.forceS = 0;
    this.surge = 0; this.corner = 0; this.airBrake = 0; this.climb = 0;
    this.fPrev = 0; this.sPrev = 0; this.accF = 0; this.accS = 0;
    this.yawPrev = null; this.travelYaw = null; this.travelTurn = 0;
    this.dip = new Spring(11, 0.42);
    this.slack = new Spring(19, .20); this.shoulderY = b.shoulderR.position.y;   // 肩甲與手臂掛在肩軸上的餘隙
    this.lean = new Spring(6.5, 0.32); this.roll = new Spring(6.5, 0.34);
    this.twist = new Spring(15, 0.5);
    this.armLX = new Spring(8, 0.36); this.armLZ = new Spring(8, 0.4);
    this.headY = new Spring(16, 0.6); this.headX = new Spring(16, 0.6);
    this.eyeS = new Spring(26, 0.55);
    this.rec = new Spring(34, 0.35);
    if (this.gait) this.setGait(this.gait);
    this.look = { y: 0, x: 0, eye: 0, next: 0.5, eyeNext: 0.2 };
    this.ik = { hip: 0, knee: 0, roll: 0 };
    m.footfall = 0; m.stepCount = 0; m.servo = 0;
  }

  setGait(gait) {
    this.gait = gait;
    this.loadClip = LOAD[Object.keys(GAITS).find(key => GAITS[key] === gait)] || LOAD.grunt;
    this.dip.z = .85; this.lean.z = this.roll.z = .82; this.twist.z = .9;
    this.lean.w = this.roll.w = 6 + gait.pivot;
    this.armLX.w = this.armLZ.w = 10 + gait.pivot;
    this.armLX.z = this.armLZ.z = this.headY.z = this.headX.z = this.rec.z = .85;
  }

  setPilot(name) {
    this.enemy = null;
    this.m.setPilotFinish?.(name);
    if (name === '斑鳩') this.setGait(GAITS.ikaruga);
    else if (name === '白隼') this.setGait(GAITS.falcon);
    else if (name === '蒼焰') this.setGait(GAITS.cangyan);
  }

  // 同一次觸地驅動髖、胸、肩和手腕。前四分之一是雙腳交換負重，隨各機型支撐期伸縮。
  sampleLoad(dt, speed, support, walking) {
    // 快跑雙腳同時著地可能只剩一幀。把換重心的動作分到觸地前後，避免膝蓋跳動。
    const overlap = 2 * support - 1, transfer = Math.max(.20, overlap);
    const phase = (this.cyc * 2 + .1 * (transfer - overlap)) % 2, u = phase % 1;
    const time = u < transfer ? .25 * u / transfer : .25 + .75 * (u - transfer) / (1 - transfer);
    sample(this.loadClip, time, this.load);
    if (phase >= 1) {
      this.load[0] *= -1; this.load[3] *= -1;
      this.load[5] *= -1; this.load[6] *= -1;
    }
    // 起步與收步只在跨過速度門檻時觸發，不因視角轉動或急行的每一幀重播。
    if (!walking) {
      this.moving = false; this.action = null;
      this.transition.fill(0);
      return;
    }
    if (this.moving ? speed < .65 : speed > 1.25) {
      this.action = this.moving ? TRANSITION.stop : TRANSITION.drive;
      this.actionT = 0;
      this.moving = !this.moving;
    }
    if (this.action) {
      this.actionT += dt / ((this.moving ? .38 : .48) * Math.sqrt(this.gait.weight));
      sample(this.action, this.actionT, this.transition);
      if (this.actionT >= 1) this.action = null;
    }
  }

  // 外部撞擊／著地（0..1+）
  // height＝打中的高度（機體座標）：打腿軟腳、打肩轉肩，打中段整個上身往後仰
  impact(s, travel, height) {
    this.dip.v -= 5 * s; this.slack.v -= 2.2 * Math.min(s, 1.2);
    if (this.gait) this.dip.v = Math.max(-10, this.dip.v);
    this.shock = Math.max(this.shock, Math.min(1.5, s));
    if (!this.gait || !travel) return;
    const yaw = this.m.legYaw, sin = Math.sin(yaw), cos = Math.cos(yaw);
    const side = travel.x * cos - travel.z * sin, fore = travel.x * sin + travel.z * cos;
    if (this.enemy) {
      this.flinch = Math.min(1, this.flinch + s / this.gait.weight);
      this.hitSide = clamp(side, -1, 1);
      if (Number.isFinite(height)) {
        const lean = Math.abs(this.hitSide) > .25 ? Math.sign(this.hitSide) : Math.random() < .5 ? -1 : 1;
        if (height < 9.4) { this.buckle = Math.min(1, this.buckle + .55 + .5 * s); this.buckleSide = lean; }
        else if (height > 11.4) this.hitSide = lean * Math.max(.75, Math.abs(this.hitSide));
      }
      this.twist.v = clamp(this.twist.v + 5.5 * this.hitSide * this.flinch, -8, 8);
    }
    const impulse = (this.enemy ? 11 : 7) * Math.min(s, 1.2) / this.gait.weight, cap = this.enemy ? 9 : 6;
    this.roll.v = clamp(this.roll.v - side * impulse, -cap, cap);
    this.lean.v = clamp(this.lean.v + fore * impulse, -cap, cap);
    this.headX.v = clamp(this.headX.v + s * 2.4, -4, 4);
  }

  // 失衡開始：往後踉蹌再跪下。parry＝光劍手被彈開、cut＝被劈退
  reel(kind = '') {
    this.reelT = 0; this.reelKind = kind;
    this.kneelSide = this.hitSide > 0 ? 'L' : 'R';
  }
  // 自機格擋：手臂頂住、被推後，再反推出去
  parry() { this.parryT = 0; this.dip.v -= 3.5; this.lean.v -= 2.6; this.slack.v -= 2; }

  signalAdvance() { this.signalLeft = 1.2; }

  // 腳掌的世界錨點要跟著移動中的甲板走。
  carry(dx, dy, dz) {
    for (const [name] of LEGS) {
      const foot = this.feet[name];
      foot.anchor.x += dx; foot.anchor.y += dy; foot.anchor.z += dz;
      foot.from.x += dx; foot.from.y += dy; foot.from.z += dz;
      foot.to.x += dx; foot.to.y += dy; foot.to.z += dz;
    }
    if (this.rootPrev) {
      this.rootPrev.x += dx; this.rootPrev.y += dy; this.rootPrev.z += dz;
    }
  }

  // 重量模式優先，其他敵機按機型限制轉速；差角由軀幹補回。
  turnLimit(want, st, dt) {
    const m = this.m;
    if (!m.heavy && !this.enemy) return want;
    const prev = m.legYaw;
    const lim = m.heavy ? HEAVY.turnMax * dt * (Math.abs(wrap(st.torsoYaw - prev)) > HEAVY.turnLag ? 2 : 1)
      : this.gait.pivot * 1.28 * dt;
    return wrap(prev + clamp(wrap(want - prev), -lim, lim));
  }

  update(dt, st) {
    const m = this.m, b = m.bones, L = m.L, k = m.scale;
    dt = Math.min(dt, 0.05);
    this.t += dt;
    m.footfall = 0; m.servo = 0;

    // ---- 腳的朝向：往移動方向；往後退時朝軀幹方向倒退走
    const P = this.gait, enemy = this.enemy;
    // 碰到場地邊界時速度仍可能有朝牆的分量。用扣掉載台移動後的實際路程限制步幅。
    let vx = st.vel.x, vz = st.vel.z;
    if (P && st.grounded && !st.boost && this.rootPrev && dt > 1e-5) {
      const dx = (m.root.position.x - this.rootPrev.x) / dt, dz = (m.root.position.z - this.rootPrev.z) / dt;
      if (dx * dx + dz * dz < .998 * (vx * vx + vz * vz)) { vx = dx; vz = dz; }
    }
    const sp = Math.hypot(vx, vz);
    const focus = enemy ? st.lookAt || st.aim : st.aim;
    this.flinch *= Math.exp(-5.5 * dt); this.buckle *= Math.exp(-4.2 * dt);
    const down = enemy && st.stagger > 0 ? 1 : 0, feetDown = st.grounded ? 1 : .3;
    if (down && !this.wasDown && this.reelT > .3) this.reel();
    this.wasDown = down; this.reelT += dt; this.parryT += dt;
    const throwT = this.reelKind === 'parry' ? .5 : .3;
    this.reeling = damp(this.reeling, down ? smooth(0, .07, this.reelT) * (1 - smooth(throwT, throwT + .36, this.reelT)) : 0, 24, dt);
    this.kneel = damp(this.kneel, Math.max(down * feetDown * smooth(throwT - .02, throwT + .42, this.reelT) * smooth(0, .5, st.stagger || 0), st.plant > 0 ? smooth(0, .45, st.plant) : 0), st.plant > 0 ? 26 : 15, dt);   // plant＝砸地落下、還跪著
    this.over = damp(this.over, enemy && st.over > 0 ? smooth(0, .3, st.over) : 0, 13, dt);
    this.coil = damp(this.coil, st.coil || 0, 17, dt); this.rush = damp(this.rush, st.rush || 0, 14, dt);
    this.collapse = enemy ? smooth(0, 1, st.collapse || 0) : 0;
    this.guard = damp(this.guard, st.guard ? 1 : 0, 9, dt);
    if (P) {
      this.stagger = damp(this.stagger, clamp((st.stagger || 0) / .4, 0, 1), 11, dt);
      this.signalLeft = Math.max(0, this.signalLeft - dt);
    }
    this.touchdown *= Math.exp(-5 * dt);
    if (!st.grounded) this.descent = Math.max(-(st.vel.y || 0), this.descent * Math.exp(-4 * dt));
    else if (this.wasAirborne) {
      this.touchdown = clamp(this.descent / 22, 0, 1);
      this.descent = 0;
    }
    const nearGround = !st.grounded && st.vel.y < 0 && Number.isFinite(st.clearance)
      ? 1 - smooth(k, 10 * k, st.clearance) : 0;
    this.landingPrep = damp(this.landingPrep, nearGround, 14, dt);
    // Use lost ground speed so turning at a steady speed doesn't trigger a stop.
    const speed = sp / k;
    const teleported = this.rootPrev && this.rootPrev.distanceTo(m.root.position) > Math.max(8 * k, sp * dt * 3);
    if (teleported) {
      this.forceF = this.forceS = this.surge = this.corner = this.airBrake = this.braking = this.climb = 0;
      this.previousSpeed = speed;
    }
    // 推進結束後還會滑行，速度回到可踏步範圍才切回步態。
    const decel = (this.previousSpeed - speed) / Math.max(dt, .001);
    const coasting = P && this.boosting && speed > (st.runSpeed || enemy?.glide || 15);
    const glide = st.grounded && (st.boost > .5 || !!coasting);
    const brakingImpulse = st.grounded && !this.wasAirborne && !glide
      ? Math.max(0, this.previousSpeed - speed) * smooth(2, 8, this.previousSpeed) / 10 : 0;
    this.braking = Math.min(1, this.braking * Math.exp(-5.5 * dt) + brakingImpulse);
    // 正在滑行時也需要煞車姿勢。略過快速閃避回到巡航速度的短暫降速。
    const slowing = P && (coasting && !st.boost || !st.grounded && this.wasAirborne)
      ? smooth(3, 21, decel) : 0;
    this.airBrake = damp(this.airBrake, slowing, slowing ? 11 : 6, dt);
    this.previousSpeed = speed;
    this.wasAirborne = !st.grounded;
    if (sp > 1.5 && st.grounded && !glide) {
      let hd = Math.atan2(vx, vz);
      const diff = wrap(hd - st.torsoYaw);
      if (P) {
        // 斜走時髖部跟著步伐轉，正側移和倒退仍朝向目標，跨過側後方時連續過渡。
        // 高速橫跑讓髖部朝行進方向打開，胸口仍可朝向鏡頭，避免兩腿被拉成一字。
        const cross = Math.sin(diff);
        hd = st.torsoYaw + .55 * Math.sin(2 * diff) + .46 * cross ** 5 * smooth(6, 14, speed);
      } else {
        if (Math.abs(diff) > 1.9) hd = wrap(hd + Math.PI);
        hd = st.torsoYaw + clamp(wrap(hd - st.torsoYaw), -1.2, 1.2);
      }
      this.turning = false;
      m.legYaw = this.turnLimit(lerpAngle(m.legYaw, hd, 1 - Math.exp(-dt * (P ? P.pivot + 2 : 5))), st, dt);
    } else {
      const angle = Math.abs(wrap(st.torsoYaw - m.legYaw));
      this.turning = !P || !st.grounded || sp > 1.5 || angle > (this.turning ? .035 : .43);
      const turnRate = glide ? 6 : P && st.grounded ? P.pivot : 2.2;
      if (this.turning) m.legYaw = this.turnLimit(lerpAngle(m.legYaw, st.torsoYaw, 1 - Math.exp(-dt * turnRate)), st, dt);
    }
    const yawRate = this.yawPrev === null ? 0 : wrap(m.legYaw - this.yawPrev) / Math.max(dt, 1e-4);
    this.yawPrev = m.legYaw;
    m.root.rotation.y = m.legYaw;
    const sL = Math.sin(m.legYaw), cL = Math.cos(m.legYaw);
    const fwd = (vx * sL + vz * cL) / k;
    const side = (vx * cL - vz * sL) / k;
    this.accF = damp(this.accF, (fwd - this.fPrev) / Math.max(dt, 1e-4), 10, dt);
    this.accS = damp(this.accS, (side - this.sPrev) / Math.max(dt, 1e-4), 10, dt);
    this.fPrev = fwd; this.sPrev = side;
    if (P) {
      // 先在世界座標量加速度，才投影到骨盆。轉動視角不等於變換移動方向。
      const dx = vx - this.lastVX, dz = vz - this.lastVZ;
      const rate = this.rootPrev && !teleported && dt > .0001 ? 1 / (dt * k * 34) : 0;
      const response = 10 / Math.sqrt(P.weight);
      this.forceF = clamp(damp(this.forceF, (dx * sL + dz * cL) * rate, response, dt), -1, 1);
      this.forceS = clamp(damp(this.forceS, (dx * cL - dz * sL) * rate, response, dt), -1, 1);
      // 快速閃避的速度能在一幀內反轉，關節則分幾幀跟上。
      this.surge = damp(this.surge, this.forceF, response * 2.5, dt);
      this.corner = damp(this.corner, this.forceS, response * 2.5, dt);
      this.climb = damp(this.climb, st.grounded ? 0 : clamp((st.vel.y || 0) / (k * 22), -1, 1), response, dt);
      this.lastVX = vx; this.lastVZ = vz;
    }

    m.pose.boost = damp(m.pose.boost, glide ? (P ? smooth(2, 10, speed) : 1) : 0, enemy ? 15 : 8, dt);
    m.pose.air = damp(m.pose.air, st.grounded ? 0 : 1, enemy && st.grounded ? 21 : 6, dt);
    // 收掉指數衰減末段的殘量，踏回地面後由腳掌錨點完全接手。
    const Bst = P ? m.pose.boost * smooth(.01, .1, m.pose.boost) : m.pose.boost, Air = m.pose.air;
    this.flight=damp(this.flight||0,st.flight||0,6,dt);
    const Flight=this.flight, flightSpeed=Flight*smooth(8,75,sp);
    const walkW = (1 - Bst) * (1 - Air);
    const cab = m.firstPerson;   // 座艙視角掛在胸口：前傾、壓車收小，準心和視線才穩
    const HR = !!m.stance;   // 主角機：衝刺／飛行用英雄機的誇張姿勢（前傾、雙腳往後拖、盾在前）

    // ---- 步態：週期 cyc（0..1），右腳 0 起步、左腳差半拍；支撐期依機種調整（兩腳同時著地的片刻＝沉重感）
    const af = Math.hypot(fwd, side);
    const lateral = Math.abs(side) / Math.max(1, af);
    const run = smooth(7, 17, af) * walkW;
    const across = P ? (vx * Math.cos(st.torsoYaw) - vz * Math.sin(st.torsoYaw)) / k : 0;
    const strafe = smooth(.72, .985, Math.abs(across) / Math.max(1, af));
    // Predict the root's path on a curve independently of the gun/torso heading.
    const travelYaw = af > 1.5 && st.grounded ? Math.atan2(vx, vz) : null;
    const turnDelta = travelYaw !== null && this.travelYaw !== null ? wrap(travelYaw - this.travelYaw) : 0;
    this.travelTurn = damp(this.travelTurn, Math.abs(turnDelta) < .6 ? clamp(turnDelta / Math.max(dt,.0001), -2.4, 2.4) : 0, 12, dt);
    this.travelYaw = travelYaw;
    // 進入空中先收一側膝，轉彎時換成彎內側承重，離地與著陸保留同一側。
    if (P) {
      const bank = clamp(this.sideStride * .88 + yawRate * .38, -.98, .98);
      this.airLead = damp(this.airLead ?? -1, bank - .76 * (1 - Math.abs(bank)), 6 / P.weight, dt);
      this.airBank = damp(this.airBank || 0, bank, 7 / P.weight, dt);
    }
    const tracking = st.aim ? this.brace : 0;
    this.forwardStride = damp(this.forwardStride, fwd / Math.max(af, 1), 11, dt);
    this.sideStride = damp(this.sideStride, side / Math.max(af, 2), 12, dt);
    if (P) {
      if (glide && !this.boosting) this.boostLead = this.cyc < .5 ? 1 : -1;
      this.boosting = glide;
    }
    const flyingForward = P ? Flight * smooth(5, 60, speed) * this.forwardStride : flightSpeed;
    const travel = 1 - walkW, braking = this.airBrake * travel;
    const pivot = P && af < .6;
    if (!this.turning || af > 1.25) this.pivoting = false;
    const vg = af + Math.abs(yawRate) * lerp(3.2, .85, smooth(.84, .99, Math.abs(this.forwardStride)));                // 原地轉身也要踏步
    let settle = false, reachCrouch = 0, urgency = 0;
    // 支撐腳各走自己的落腳線，側移時再拉開。左腳略前，右腳留在身後承重。
    const Sn = m.stance, idle = 1 - this.g;
    const restingWidth = Sn ? Math.max(1.6, Sn.w) : P.stance;
    // 直線橫移放寬兩腳的行進線，變向時縮短跨步，給後腳留出回收空間。
    const sweep = P ? (1 - smooth(.14, .95, Math.max(Math.abs(this.travelTurn), Math.abs(yawRate)))) * lateral ** 2 : 0;
    // 直走與轉彎都沿髖下落腳，急彎才略微加寬。
    const along = P && st.grounded && !glide
      ? smooth(.65, .96, Math.abs(fwd) / Math.max(1, af)) * (1 - .18 * smooth(.7, 2.2, Math.abs(this.travelTurn))) : 0;
    const drive = along * smooth(.6, 4, af);
    this.line = teleported ? 0 : damp(this.line, drive, drive ? 12 : 18, dt);
    const walk = this.line < .001 ? 0 : this.line * walkW;
    const stanceBlend = P ? this.g * smooth(.3, 2.5, af) : this.g;
    const narrow = m.root.userData.originalCangyan;
    const lane = narrow ? 1.25 : 1.38;
    const sw = lerp(restingWidth, lerp(Math.max(1.44, restingWidth * .8) + lerp(.43, .61, sweep) * lateral, lane, walk), stanceBlend);
    const toe = lerp(Sn?.toe ?? .16, .065, stanceBlend);
    const fw = lerp(Math.max(Sn?.fwd ?? 0, this.legLen * .13), .16 * (1 - walk), stanceBlend);
    const atRest = af < .6 && Math.abs(yawRate) < .2;
    // 前腳落在重心稍前，讓後腿有伸髖、推地的空間。
    const pushOff = walk * smooth(2, 12, fwd);
    const fz = (n) => (n === 'L' ? fw : -fw * .5) - .038 * this.legLen * pushOff;
    for (const n of ['R', 'L']) {
      const foot = this.feet[n]; if (!foot.ready) continue;
      const dx = (foot.anchor.x - m.root.position.x) / k, dz = (foot.anchor.z - m.root.position.z) / k;
      const x = dx * cL - dz * sL - b['hip' + n].position.x, z = dx * sL + dz * cL - this.ankleZ;
      // 橫跨時為仍在承重的後腳提早留出伸展空間。
      const d2 = (x - side * .069 * strafe) ** 2 + z * z, xs = x + b['hip' + n].position.x * (1 - sw), zs = z - fz(n);
      foot.needsStep = xs * xs + zs * zs > (pivot ? .31 : .18) || (P && Math.abs(wrap(m.legYaw + (n === 'L' ? toe : -toe) - foot.yaw)) > .24);
      // 停步後保留自然的前後錯位。只有真的站不穩，才收回偏遠的腳。
      if (P && atRest && !this.turning && Math.abs(wrap(foot.yaw - m.legYaw)) < .31 &&
          Math.abs(x) < this.legLen * .21 && Math.abs(z) < this.legLen * .34) foot.needsStep = false;
      if (atRest && foot.needsStep) settle = true;
      // 轉向或後退時，支撐腳快伸直前加快另一腳的落地，避免膝關節鎖死。
      if (P && foot.stance && af > 1.5 && walkW > .9) {
        const horizon = enemy ? .095 + .095 * smooth(5, 11, -fwd) : .095;
        const rx = x - side * horizon, rz = z - fwd * horizon;
        const predicted = rx * rx + rz * rz;
        if (predicted > d2) urgency = Math.max(urgency, smooth(.34, .58, predicted / (this.legLen * this.legLen)));
      }
      if (foot.stance) reachCrouch = Math.max(reachCrouch, this.legLen - Math.sqrt(Math.max(4, this.legLen * this.legLen - d2)) + 0.35);
    }
    // 如果兩腳各自都伸得到，合起來卻跨得太遠，只收回較偏離站姿的一腳。
    if (P && atRest && !this.turning && !settle && this.feet.L.stance && this.feet.R.stance) {
      const { L: left, R: right } = this.feet;
      const split = (left.anchor.x - right.anchor.x) * sL + (left.anchor.z - right.anchor.z) * cL;
      if (Math.abs(split) > this.legLen * .44 * k) {
        const forward = (left.anchor.x + right.anchor.x - 2 * m.root.position.x) * sL
          + (left.anchor.z + right.anchor.z - 2 * m.root.position.z) * cL;
        (forward * split > 0 ? left : right).needsStep = true;
        settle = true;
      }
    }
    const gT = walkW * Math.max(smooth(0.6, 2.6, vg), settle ? 0.45 : 0);
    // 滑行或飛行結束，從當前方向重新選擇支撐腳，不沿用離地前的半步。
    if (P && (walkW < .5 || af < .6)) this.readyToStep = true;
    if (P && walkW > .5 && this.feet.R.stance && this.feet.L.stance) {
      if (this.readyToStep && (!pivot || (this.turning && Math.abs(yawRate) > .55 && !this.pivoting))) {
        // 橫移先出同側腳，轉身先打開內側腳，向前起步則抬起站在後方的腳。
        const behind = (this.feet.L.anchor.x - this.feet.R.anchor.x) * vx
          + (this.feet.L.anchor.z - this.feet.R.anchor.z) * vz;
        const leftFirst = pivot ? yawRate > 0 : lateral > .65 ? side > 0
          : Math.abs(behind) > sp * .2 * k && !teleported ? behind < 0 : fwd < 0;
        this.cyc = P.support - (leftFirst ? .5 : 0) - .045;
        this.readyToStep = false;
        this.pivoting = pivot;
      }
    }
    const engage = P ? 4 + P.pivot : 5, release = P ? 2 + P.pivot * .65 : 3.5;
    this.g = damp(this.g, gT, gT > this.g ? engage : release, dt);
    const g = this.g;
    const D0 = P ? Math.max(.535, P.support - .085 * run) : 0.64;
    // 行進時拉長擺腿時間；重型步態靠較長的步距表現重量，不擠壓後腳追上的時間。
    const hold = m.heavy ? HEAVY.hold : 0;
    const sideWalk = P ? (1 - walk) * strafe * walkW * smooth(1, 5, af) : 0;
    const groundStep = walk + sideWalk;
    const D = P ? lerp(lerp(D0 + hold, .57, sideWalk), .598 + .15 * (P.support - .67) - .067 * run, walk) : D0 + hold;
    const shorter = Math.max(.10 * tracking, enemy ? (.10 + .06 * lateral) * smooth(0, .3, lateral) : 0);
    const stride = lerp((1 - .38 * lateral ** 2) * (1 - shorter), .67, sweep);
    const S = P ? clamp(P.stride + af * 0.34, P.stride, P.max) * stride : clamp(2.4 + af * 0.3, 2.4, 6.6);
    const strideRate = P ? lerp(D0 / S, D / Math.min(this.legLen * (.5 + .25 * P.weight), S * 1.08), walk) : D0 / S;
    const steps = Math.max(vg, 2.4) * strideRate + (P ? .5 * (1 - smooth(.6, 4, vg)) : 0);
    // 保留每一機種的步長。原地踏轉與收腳不靠平移速度推動。
    const gather = Math.min(1.96, .78 + .098 * af);
    const recovery = enemy ? .38 * smooth(.04, .58, urgency) * smooth(5, 10, -fwd) * (1 - strafe) : 0;
    const rate = P ? recovery + lerp(Math.min(steps * (1 + .36 * urgency), enemy ? 2.55 : 2.35),
      Math.min(2 - .47 * Math.max(0, P.weight - 1.1), Math.max(gather, steps) * (1 + .24 * urgency)), strafe) : steps;
    const gatherStep = P && atRest && !this.turning && settle;
    // 起步時速度尚低，但重心很快就會越過第一隻支撐腳。縮短這一步的等待。
    const startRate = along * smooth(3, 21, -decel) * 9 / this.legLen;
    const cadence = gatherStep ? Math.max(rate, this.feet.R.stance && this.feet.L.stance ? 2.1 : 1.1) : Math.max(rate, startRate);
    if (af > 0.4) this.dir = fwd < 0 ? -1 : 1;
    else if (Math.abs(yawRate) > 0.1) this.dir = 1;
    if (g > 0.02 || (!this.feet.R.stance || !this.feet.L.stance)) this.cyc += dt * cadence;
    this.cyc -= Math.floor(this.cyc);
    if (P) this.sampleLoad(dt, af, D, st.grounded && !glide);
    const loadPose = this.load, change = this.transition;
    for (const [n, off] of LEGS) {
      const f = this.feet[n];
      if (f.ready && !f.stance) {
        // 擺腿後半段先估計觸地時髖部的位置，提前屈膝，避免著地當幀才突然壓低骨盆。
        const u = (this.cyc + off) % 1, start = f.liftPhase || D, landed = u < start;
        const load = landed ? 1 : P ? smooth(.08, .76, (u - start) / (1 - start)) : 0;
        if (!load) continue;
        const remain = landed ? 0 : .9 * (1 - u) / cadence;
        const dx = (f.to.x - m.root.position.x - vx * remain) / k;
        const dz = (f.to.z - m.root.position.z - vz * remain) / k;
        const x = dx * cL - dz * sL - b['hip' + n].position.x, z = dx * sL + dz * cL - this.ankleZ;
        reachCrouch = Math.max(reachCrouch, load * (this.legLen - Math.sqrt(Math.max(4, this.legLen * this.legLen - x * x - z * z)) + .35));
      }
    }
    const drop = P && (walkW < .5 || glide) ? 0 : Math.min(P ? this.legLen * .36 : 1.8, reachCrouch);
    this.supportDrop = Math.max(drop, damp(this.supportDrop || 0, drop, 4.7 - 2.2 * Math.max(strafe,-this.forwardStride), dt));
    this.low=damp(this.low||0,st.low||0,6,dt);
    const braceDrop = enemy ? (this.brace * enemy.plant + .24 * this.flinch + 2.45 * this.collapse
      + this.legLen * (.13 * this.buckle + .16 * this.over + .10 * this.reeling)) * walkW : 0;
    const loadDrop = braceDrop + Math.max(this.low*.78, this.guard*.85, enemy ? this.legLen * .49 * this.kneel : this.stagger*1.25, this.coil * 1.9);
    const baseDrop = Math.max(loadDrop + 0.3 + (Sn ? Sn.bend : P.bend) * idle + this.brace * 0.12 * idle + g * Math.min(0.75, af * 0.045), this.supportDrop * walkW);
    // 雙腳交接時骨盆最低，單腳承重經過腳掌上方時伸膝。起伏量隨步距變化。
    const span = Math.min(.44 * this.legLen, af * D / (2 * cadence));
    const transfer = .5 + .5 * Math.cos(2 * TAU * this.cyc + .19);
    const curveDrop = .24 * smooth(.15, 1.35, Math.abs(this.travelTurn));
    const walkDrop = this.legLen * (.020 - .004 * pushOff) + ((.39 - .045 * pushOff) * span * span / this.legLen + curveDrop) * transfer;
    // 側移每輪只有一次開步承重，後腳併回時身體升起。
    const sideDrop = .45 + .71 * smooth(3, 14, af) + .12 * Math.abs(this.travelTurn) - .2 * Math.sign(across) * Math.cos(TAU * this.cyc);
    const crouch = lerp(lerp(baseDrop, walkDrop + loadDrop, walk), sideDrop + loadDrop, sideWalk);
    const H = (P ? (P.lift + Math.min(.65, af * .042) + run * .47 / P.weight) * (1 - .46 * Math.max(0, -this.forwardStride)) : 0.55 + Math.min(1.2, af * 0.075)) * g;

    // ---- 骨盆：落腳下沉、支撐期升起；重心移到支撐腳；隨步伐扭腰
    const pc = this.cyc * TAU;
    const bob = (P ? loadPose[1] * (1 + .42 * run) * (1 - .36 * Math.max(0,-this.forwardStride)) : -.13 * Math.cos(2 * (pc - .15))) * (m.heavy ? HEAVY.bob : 1) * g * (1 - .72 * groundStep);
    const sway = (P ? P.sway * loadPose[0] * (1 + .48 * walk) : -.34 * Math.sin(pc - .45)) * g;
    const reach = P ? loadPose[2] * g * this.forwardStride : 0;
    m.landV += (-m.land * 90 - m.landV * 14) * dt;
    m.land = Math.max(-0.1, m.land + m.landV * dt);
    const dip = this.dip.step(0, dt);
    const boostDrop = HR && !P ? -.9 : .15 + .18 * Math.abs(this.sideStride);
    const compression = Math.max(m.land * 1.3, (cab ? .65 : HR ? 1.55 : 1.05) * this.touchdown) * (P ? P.weight : 1) + (P ? .22 * this.braking + change[0] * .62 : .62 * this.braking) + .20 * run * tracking;
    // 突進可在一幀內加速至 95 m/s。離地瞬間從承重姿勢過渡，別讓上一腳把膝蓋拉直。
    const launch = P && glide && Bst > .05 && this.rootPrev !== null;
    const legBlend = launch ? 1 - Math.exp(-22 * dt) : 1;
    const clear = P ? Bst * (1 - Bst) * (1.3 + 1.3 * g + (!HR ? 1.25 : 0)) : 0;
    const lastHeight = b.pelvis.position.y;
    const height = L.pelvis - crouch + bob + dip - Bst * boostDrop - compression + clear;
    b.pelvis.position.set(sway, launch ? damp(b.pelvis.position.y, height, 18, dt) : height, reach);
    b.pelvis.rotation.set(0.05 * g * Math.min(1, af / 12) + (!P ? Bst * .3 + Air * .12 : 0), P ? loadPose[3] * this.forwardStride * g : .045 * g * Math.sin(pc - 3.39) * this.dir, -sway * .06);
    if (P) {
      // 骨盆先承接動量，再由胸肩吸收。所有位移都在兩腿解算之前，支撐腳不跟著漂。
      b.pelvis.position.x += this.corner * (.09 + .22 * travel);
      b.pelvis.position.z -= this.surge * (.14 + .19 * travel);
      b.pelvis.rotation.y += .14 * travel * this.corner - .085 * Bst * this.boostLead * this.forwardStride;
      b.pelvis.rotation.z -= .06 * this.corner * travel;
      b.pelvis.rotation.x += (cab ? .095 : HR ? .20 : .13) * Bst * this.forwardStride + Air * (.095 * this.forwardStride - .085 * this.climb) + (cab ? 0 : HR ? .40 : .16) * flyingForward - (cab ? 0 : .16) * braking * this.forwardStride;
    }
    if (enemy) {
      // 側跨時讓肩線反向平衡髖部，衝刺時以前腿帶動骨盆。
      b.pelvis.rotation.y += .10 * (g * this.sideStride * Math.sin(pc) + Bst * this.boostLead);
      b.pelvis.rotation.z -= .045 * sway + .12 * this.collapse;
      b.pelvis.position.x += .44 * this.collapse;
      // 打腿：那一側的髖先垮；踉蹌時重心甩到腳跟外，砍空時甩到腳尖前
      b.pelvis.rotation.z += .20 * this.buckle * this.buckleSide * walkW;
      b.pelvis.position.x -= .5 * this.buckle * this.buckleSide * walkW;
      b.pelvis.position.z += (1.25 * this.over - 1.15 * this.reeling - .5 * this.kneel) * walkW;
      b.pelvis.rotation.x += (.20 * this.over - .16 * this.reeling + .12 * this.kneel) * walkW;
    }

    if (HR && idle > .001) {
      // 站定：重心壓在後腳那側，髖轉開、胸口再轉回正面，每隔幾秒慢慢換一次重心
      const rest = idle * walkW * (1 - Math.max(this.brace, this.guard)), shift = Math.sin(this.t * .31) + .25 * Math.sin(this.t * .83);
      this.poise = rest;
      b.pelvis.position.x += rest * .16 * shift; b.pelvis.rotation.y += rest * (.13 + .03 * shift); b.pelvis.rotation.z -= rest * .03 * shift;
    } else this.poise = 0;

    // ---- 雙腳：支撐腳固定世界位置，擺動腳預測半個支撐期後的落點。
    m.root.updateWorldMatrix(true, false);
    if (!this.rootPrev) this.rootPrev = new THREE.Vector3();
    this.rootPrev.copy(m.root.position);
    const shake = !P && Bst > 0.05 ? Math.sin(this.t * 61) * 0.015 * Bst : 0;
    for (const [n, off, sx] of LEGS) {
      const hp = b['hip' + n], foot = this.feet[n], u = (this.cyc + off) % 1;
      const neutral = foot.neutral.set(hp.position.x * sw, this.ankleY, this.ankleZ + fz(n));
      const neutralW = foot.neutralW.copy(neutral).applyMatrix4(m.root.matrixWorld);
      const reset = !foot.ready || teleported || walkW < (P ? .5 : .25);
      if (reset) {
        if (P && st.grounded && st.groundAt && walkW > 0.6) neutralW.y = this.contactHeight(st, neutralW, k);
        foot.anchor.copy(neutralW); foot.from.copy(neutralW); foot.to.copy(neutralW);
        foot.yaw = foot.fromYaw = foot.toYaw = m.legYaw + sx * toe;
        foot.stance = true; foot.ready = true;
      }
      // 轉身晚於抬腳時點時，從當前腳掌開始走完整弧線，避免第一幀從半空起步。
      const late = P && pivot && foot.stance && u > D + .35 * (1 - D);
      // 腳離地後鎖住該步的起點，減速時支撐期變長也不能把半空的腳瞬移到落點。
      const support = foot.stance ? D : foot.liftPhase || D;
      const inSt = (P && reset) || u < support || (foot.stance && (g < .015 || late || (P && (atRest || pivot) && !foot.needsStep)));
      if (foot.stance) foot.liftPhase = !inSt && P ? Math.max(D, u - dt * cadence) : 0;
      const liftPhase = foot.liftPhase || D, swingPhase = Math.max(0, (u - liftPhase) / (1 - liftPhase));
      const liftOff = !inSt && foot.stance;
      if (liftOff) {
        foot.from.copy(foot.anchor); foot.fromYaw = foot.yaw;
        foot.checkedLanding = false; foot.heightDelta = 0;
      }
      if (liftOff || (P && !inSt && swingPhase < .68)) {
        let remaining = P ? (1 - u + D * .5) / cadence : Math.min(1.1, S / Math.max(vg, 2.4) * ((1 - D) / D + 0.5));
        // 放開方向鍵時預測煞停點，禁止把落腳點一路外推過去。
        if (walk && speed > 0 && decel > 1) {
          const t = Math.min(remaining, speed / decel);
          remaining = lerp(remaining, t * (1 - .5 * t * decel / speed), walk);
        }
        const turn = pivot ? clamp(wrap(st.torsoYaw - m.legYaw), -1.25, 1.25) : clamp(yawRate * remaining, -.8, .8);
        _landing.copy(neutral).applyAxisAngle(UP, turn).applyMatrix4(m.root.matrixWorld);
        const bend = clamp(this.travelTurn * remaining * .5, -.5, .5);
        // 收推進時雙腿還在混合，高速中的下一步必須按全速估算落點。
        const cos = Math.cos(bend), sin = Math.sin(bend);
        // 預測彎道上的落點，用弦長修正直線位移。
        const ramp = walk * clamp(-decel, 0, 28) * Math.min(remaining * .5, .2) / Math.max(1, speed);
        const travel = remaining * (1 + ramp) * (1 - bend * bend / 6) * (P && !glide && st.grounded ? 1 : walkW);
        _landing.x += (vx * cos + vz * sin) * travel;
        _landing.z += (vz * cos - vx * sin) * travel;
        // 橫移是跨出、併步兩個不同落點。以身體預計到達的位置定腳距，
        // 讓後腳及早跟上，避免沿用前進的兩條寬步線把雙腿拉到極限。
        if (strafe > 0) {
          const x = Math.cos(st.torsoYaw), z = -Math.sin(st.torsoYaw);
          const progress = ((1 - u) + (D - .5) * .5 + (sx * across > 0 ? .44 : .06)) / cadence;
          const x0 = _landing.x - m.root.position.x, z0 = _landing.z - m.root.position.z;
          const lead = Math.min(1.15, Math.max(0, this.accS * Math.sign(across)) * Math.min(.1, progress * progress) * .5);
          const delta = (k * (sx * 1.48 + across * progress + Math.sign(across) * lead) - x0 * x - z0 * z) * strafe;
          _landing.x += x * delta; _landing.z += z * delta;
        }
        const other = this.feet[n === 'R' ? 'L' : 'R'];
        let toYaw = m.legYaw + turn + sx * toe;
        if (!reset && other.ready && other.stance) {
          // 鞋尖比腳跟長。轉彎時限制兩隻腳向內交叉的角度，下一步再跟上機身。
          if (enemy && !pivot) toYaw += sx * clamp(-.38 - sx * wrap(toYaw - other.yaw), 0, .38);
          // 落點至少隔一個腳掌寬。橫移時收回後腳，不能把它踩到支撐腳裡。
          // 彎道用相鄰落點之間的預估朝向量腳距，避免把外腳推到彎道外。
          const axis = pivot ? lerpAngle(other.yaw, toYaw, .5)
            : m.legYaw + walk * clamp(this.travelTurn * (remaining - .25 / cadence + .11), -.75, .75);
          const cx = Math.cos(axis), cz = -Math.sin(axis);
          const gap = sx * ((_landing.x - other.anchor.x) * cx + (_landing.z - other.anchor.z) * cz);
          const sideGap = lerp(this.legLen * lerp(.46, .38, sweep), 2.9, sideWalk);
          const minGap = lerp(sideGap, 2 * Math.abs(hp.position.x) * lane, walk);
          const shift = sx * Math.max(0, minGap * k - gap);
          _landing.x += cx * shift; _landing.z += cz * shift;
          if (strafe > 0) {
            const x = Math.cos(st.torsoYaw), z = -Math.sin(st.torsoYaw);
            const room = sx * ((_landing.x - other.anchor.x) * x + (_landing.z - other.anchor.z) * z);
            const stepOut = sx * Math.max(0, 2.78 * k - room) * strafe;
            _landing.x += x * stepOut; _landing.z += z * stepOut;
          }
        }
        // 轉向前，腳的落點可能仍預測在原來的長直線；落地時保留屈膝餘裕。
        if (P && !pivot && walkW > .65) {
          const until = (1 - u) / cadence;
          const hx = m.root.position.x + vx * until + hp.position.x * cL * k;
          const hz = m.root.position.z + vz * until - hp.position.x * sL * k;
          const reach = Math.hypot(_landing.x - hx, _landing.z - hz);
          const limit = this.legLen * k * (.48 + .10 * strafe);
          if (reach > limit) {
            _landing.x = hx + (_landing.x - hx) * limit / reach;
            _landing.z = hz + (_landing.z - hz) * limit / reach;
          }
        }
        // 煞停時即使速度已降到原地踏步範圍，也不能瞬間把半空的腳改送到站姿。
        const correction = liftOff || (pivot && this.turning) ? 1 : (1 - Math.exp(-18 * dt)) * (1 - smooth(.35, .68, swingPhase));
        foot.to.x = lerp(foot.to.x, _landing.x, correction); foot.to.z = lerp(foot.to.z, _landing.z, correction);
        foot.toYaw = lerpAngle(liftOff ? foot.fromYaw : foot.toYaw, toYaw, correction);
        if (liftOff) foot.to.y = P && st.grounded && st.groundAt ? this.contactHeight(st, foot.to, k) : neutralW.y;
      }
      if (inSt && !foot.stance) {
        foot.anchor.copy(foot.to); foot.yaw = foot.toYaw;
        if (P) foot.sampleT = foot.checkedLanding ? .15 : 0;
        if (g > .25 && walkW > .6 && (!enemy || (st.grounded && !glide))) {
          m.footfall = n === 'R' ? 1 : -1; m.stepCount++;
          const weight = (0.35 + Math.min(1, af / 16) * 0.55) * (P ? P.weight : 1);
          this.dip.v -= 1.65 * weight * (m.heavy ? HEAVY.dip : 1); this.shock = Math.max(this.shock, weight);
        }
      }
      foot.stance = inSt; this.st[n] = inSt;
      let pitch = 0, footYaw = foot.yaw, opening = 0;
      if (inSt) {
        // 固定支撐腳的水平落點；低頻更新地面高度，避免坡地或樓體倒塌後懸空。
        foot.sampleT -= dt;
        if (P && st.grounded && st.groundAt && foot.sampleT <= 0) {
          foot.anchor.y = this.contactHeight(st, foot.anchor, k); foot.sampleT = 0.15;
        }
        _v.copy(foot.anchor);
        if (P) {
          const back = this.forwardStride < 0;
          pitch = ((back ? -.16 : .12) * (1 - smooth(0, .26, u / D))
            + (back ? .12 : -.16 - .04 * pushOff) * smooth(.68 + .08 * walk, 1, u / D)) * g * Math.abs(this.forwardStride);
        }
      }
      else {
        // 支撐腳仍鎖在世界座標。後腳提早收膝，跨過支撐腳後伸腿減速。
        const w = swingPhase, arcPose = this.arc;
        if (P) {
          const reverse = Math.max(0, -this.forwardStride);
          sample(ARC.march, w, arcPose);
          if (run > 0) sample(ARC.run, w, arcPose, run);
          if (reverse > 0) sample(ARC.back, w, arcPose, smooth(0, .82, reverse));
          const sideways = Math.abs(this.sideStride);
          if (sideways > 0) sample(sx * this.sideStride > 0 ? ARC.out : ARC.in, w, arcPose, sideways);
          if (af < 2) sample(ARC.pivot, w, arcPose, 1 - smooth(0, 2, af));
          opening = arcPose[3];
        }
        // 直走的腳踝先讓膝蓋領路，再順勢伸到腳跟著地；兩端的水平速度為零。
        const rollThrough = w * w * (3 - 2 * w - (.44 + .34 * pushOff) * (1 - w) ** 2);
        const e = P ? lerp(arcPose[0], rollThrough, .9 * groundStep) : w * w * w * (w * (w * 6 - 15) + 10);
        if (P && w >= .68 && !foot.checkedLanding && st.grounded && st.groundAt) {
          // 落點確定後才再量一次坡高，在鞋底觸地前接順高度。
          const y = this.contactHeight(st, foot.to, k);
          foot.heightDelta = foot.to.y - y; foot.to.y = y; foot.checkedLanding = true;
        }
        if (!P && af < 0.6 && w < 0.85) {
          // 急停時讓舊骨架收步。
          foot.to.lerp(neutralW, 1 - Math.exp(-dt * 10));
        }
        _v.lerpVectors(foot.from, foot.to, e);
        if (foot.checkedLanding) _v.y += e * foot.heightDelta * (1 - smooth(.68, 1, w));
        if (strafe > 0) _v.lerp(foot.to, .085 * strafe * Math.sin(w * Math.PI));
        const arc = P ? arcPose[1] : Math.sin(Math.PI * w) ** 2;
        const outward = sx * this.legLen * (P ? .06 + .038 * run * (1 - lateral) : .055) * arc * g * k * (1 - .87 * strafe) * (1 - (narrow ? .75 : .65) * walk);
        _v.x += cL * outward; _v.z -= sL * outward;
        _v.y += (H + .28 * g) * k * arc * (1 - .55 * (walk + .62 * sideWalk));
        pitch = P ? arcPose[2] * g * (1 - .44 * walk * Math.sin(Math.PI * w)) : -Math.sin(TAU * w) * .18 * g * this.dir;
        if (pushOff) {
          // 離地後先收腳跟，再翻起鞋尖迎向落點，接回支撐期的角度。
          const sweep = -.20 - .19 * smooth(0, .28, w) + .53 * smooth(.28, .84, w) - .02 * smooth(.84, 1, w);
          pitch = lerp(pitch, sweep * g, pushOff);
        }
        footYaw = lerpAngle(foot.fromYaw, foot.toYaw, e);
      }
      if (pitch) {
        // 讓腳踝繞著觸地的鞋跟／腳尖滾動，接地點仍留在原處。
        const pivot = pitch < 0 ? this.toe : -this.heel, sin = Math.sin(pitch), cos = Math.cos(pitch);
        _v.y += k * (this.ankleY * (cos - 1) - pivot * sin);
        if (P) {
          const dz = k * (pivot * (1 - cos) - this.ankleY * sin);
          _v.x += dz * Math.sin(footYaw); _v.z += dz * Math.cos(footYaw);
        }
      }
      // 腿長限制只處理急停或強制位移，正常支撐期不把腳拖回身體。
      m.root.worldToLocal(_v);
      // 滑行也以腳掌為目標。推進時拖後腳，減速時前腳向前接重；側推時屈起內膝。
      if (P && Bst > 0) {
        const lead = sx * clamp(this.sideStride + this.boostLead * this.forwardStride, -1, 1);
        const push = this.surge * .57 - this.airBrake * this.forwardStride * 1.1;
        const side = this.sideStride;
        const spread = 1.11 + .26 * Math.abs(side);
        const trail = (HR ? 1.02 : .82) * this.forwardStride + push;
        _landing.set(hp.position.x + sx * spread - side * (.91 - this.airBrake) - .43 * this.corner,
          this.ankleY + .47 + .28 * lead + .10 * lead * this.airBrake,
          this.ankleZ + (HR ? 2.35 : 2.05) * lead - trail - .58 * Math.abs(side) * (1 - lead));
        _v.lerp(_landing, Bst);
        // 起推前幾幀髖膝仍在跟進，為踝部轉向保留離地空間。
        _v.y += Bst * (1 - Bst) * (.8 + .55 * Math.abs(side));
        pitch = lerp(pitch, .04 * lead + .03 * this.airBrake, Bst);
        footYaw = lerpAngle(footYaw, m.legYaw + sx * .13 + side * .24, Bst);
      }
      if (enemy && this.kneel > .001 && walkW > .5) {
        // 單膝跪地：後腳往後拖、腳尖點地，前腳踩在身前撐住
        const w = this.kneel * walkW, rear = n === this.kneelSide;
        _v.x = lerp(_v.x, hp.position.x + sx * (rear ? .15 : .75), w);
        _v.z = lerp(_v.z, this.ankleZ + (rear ? -3.35 : 2.0), w);
        _v.y += (rear ? 1.35 : 0) * w + .9 * Math.sin(Math.PI * this.kneel) * (rear ? 1 : 0);
        pitch = lerp(pitch, rear ? -1.0 : 0, w);
        footYaw = lerpAngle(footYaw, m.legYaw + sx * (rear ? .06 : .16), w);
      }
      foot.target.copy(_v); foot.pitch = pitch; foot.heading = footYaw; foot.opening = opening;
      if (groundStep && !launch) {
        // 依兩腳實際高度及骨盆旋轉限制髖高，保留一點膝彎，支撐腳才不會被拉離坡面。
        _landing.copy(hp.position).applyQuaternion(b.pelvis.quaternion);
        const dx = _v.x - b.pelvis.position.x - _landing.x, dz = _v.z - b.pelvis.position.z - _landing.z;
        const ceiling = _v.y - _landing.y + Math.sqrt(Math.max(0, (this.legLen * .989) ** 2 - dx * dx - dz * dz));
        b.pelvis.position.y = Math.min(b.pelvis.position.y, Math.max(L.pelvis - .36 * this.legLen, ceiling));
      }
    }
    // 外腿完全伸展後，讓骨盆漸漸回升，避免脫離腿長限制的瞬間突然彈起。
    if (groundStep && !launch && !teleported) {
      const rebound = b.pelvis.position.y - lastHeight - dt * .5 * this.legLen;
      b.pelvis.position.y -= groundStep * Math.max(0, rebound);
    }
    b.pelvis.updateMatrix();
    _inv.copy(b.pelvis.matrix).invert();
    for (const [n, , sx] of LEGS) {
      const hp = b['hip' + n], foot = this.feet[n];
      const { pitch, heading: footYaw, opening } = foot;
      _v.copy(foot.target).applyMatrix4(_inv);
      // 在膝蓋朝向的平面內解算，腳尖朝外時膝蓋跟著打開，不能在 IK 之後再扭髖。
      const plane = P ? clamp(.55 * wrap(footYaw - m.legYaw - b.pelvis.rotation.y)
        + sx * (.055 + opening) + .105 * this.sideStride * g, -.46, .46) * walkW : 0;
      const dx = _v.x - hp.position.x, dz = _v.z - hp.position.z, cs = Math.cos(plane), sn = Math.sin(plane);
      legIK(this.ik, this.Lt, this.Ls, this.a0, this.b0, dx * cs - dz * sn, _v.y - hp.position.y, dz * cs + dx * sn);
      let hipA = this.ik.hip, kneeA = this.ik.knee, roll = this.ik.roll;
      let ank = -(b.pelvis.rotation.x + hipA + kneeA) - pitch;
      let ah, ak, aa;
      if (P) {
        const folded = .5 + .5 * sx * this.airLead;
        const rise = Math.max(0, this.climb), dive = Math.max(0, -this.climb);
        // 爬升先帶膝，巡航伸展拖後腿。空中煞停把膝部收回胸前、腳底翻向前。
        ah = .18 - (1.08 + .25 * rise) * folded - .11 * this.sideStride * sx
          + .18 * this.surge + .19 * dive - .44 * this.airBrake * this.forwardStride;
        ak = .40 + (.82 + .29 * rise + .13 * dive) * folded + .16 * this.airBrake;
        aa = .36 - .31 * folded - .18 * flightSpeed - .48 * this.airBrake;
      } else {
        // 舊模型沿用原來的滑行與跳躍。
        const r = n === 'R', lateralBoost = Math.abs(this.sideStride), bw = Bst * (1 - Air);
        hipA = lerp(hipA, lerp(r ? .15 : .5, .12 - .29 * sx * this.sideStride, lateralBoost), bw);
        kneeA = lerp(kneeA, lerp(r ? .75 : 1.25, .96 + .32 * sx * this.sideStride, lateralBoost), bw);
        ank = lerp(ank, r ? .45 : .6, bw);
        roll = lerp(roll, sx * .19 - .16 * this.sideStride, bw);
        ah = r ? -.45 : .2; ak = r ? 1 : 1.1; aa = r ? .35 : .5;
      }
      if (enemy) {
        const tuck = sx * this.sideStride * enemy.bank;
        ah -= tuck + .16 * flightSpeed;
        ak += tuck + .2 * smooth(0, 24, st.vel.y || 0);
        aa -= .24 * flightSpeed;
      }
      const prep = this.landingPrep;
      hipA = lerp(hipA, lerp(ah + flyingForward * (P ? .52 : .45), -.24 - sx * .09, prep), Air) + shake;
      kneeA = lerp(kneeA, lerp(ak + flightSpeed * .25, .45 + sx * .06, prep), Air) - shake;
      ank = lerp(ank, lerp(aa, -.21 + sx * .03, prep), Air);
      roll = lerp(roll, sx * (.20 + .045 * prep), Air);
      if (enemy) roll -= Air * this.sideStride * enemy.bank * .6;
      // 接地時骨盆已吸收衝量，再改 IK 解出的角度會把腳掌拉離地面。
      if (!P) { hipA -= m.land * 0.4; kneeA += m.land * 0.85; ank -= m.land * 0.45; }
      if (launch) {
        hipA = lerp(hp.rotation.x, hipA, legBlend);
        kneeA = lerp(b['knee' + n].rotation.x, kneeA, legBlend);
        roll = lerp(hp.rotation.z, roll, legBlend);
        ank = lerp(b['ankle' + n].rotation.x, ank, legBlend);
      }
      if (P) hp.rotation.set(hipA, plane, roll, 'YZX');
      else hp.rotation.set(hipA, sx * Sn.knee * idle * walkW, roll, 'ZXY');
      b['knee' + n].rotation.x = kneeA;
      const ankle = b['ankle' + n];
      ankle.rotation.set(ank, 0, -roll - b.pelvis.rotation.z);
      const planted = P ? 1 - Air : walkW;
      if (planted > 0.001) {
        _footQ.setFromEuler(_soleRotation.set(-pitch, footYaw, 0));
        ankle.parent.getWorldQuaternion(_parentQ).invert();
        _footQ.premultiply(_parentQ);
        ankle.quaternion.slerp(_footQ, planted);
      }
    }

    // ---- 軀幹：伺服扭轉（略過頭）＋加減速慣性（會回彈）＋落腳震動
    this.shock *= Math.exp(-dt * 8);
    m.recoil = Math.max(0, m.recoil - dt * 6);
    const rc = this.rec.step(m.recoil, dt);
    this.brace = damp(this.brace, P && st.aim ? clamp((st.brace || 0) + rc, 0, 1) : 0, 9, dt);
    const tw = wrap(st.torsoYaw - m.legYaw) - b.pelvis.rotation.y;
    const twist = this.twist.step(P ? clamp(tw, -1.08, 1.08) : this.twist.x + wrap(tw - this.twist.x), dt);
    if (Math.abs(this.twist.v) > 2.5) m.servo = Math.min(1, Math.abs(this.twist.v) / 6);
    // 前飛、後撤與橫掠分別承受縱向與側向負荷。重機的肩線比髖部晚回正。
    const glidePitch = P ? Bst * (cab ? .29 : HR ? .46 : .28) * this.forwardStride
      + Air * (.09 - .095 * this.climb) + (cab ? .32 : HR ? .42 : .32) * flyingForward - (cab ? .21 : HR ? .34 : .26) * braking * this.forwardStride
      : .45 * Bst + .15 * Air + .4 * flightSpeed;
    const leanT = (P ? this.surge * .135 : clamp(this.accF * .018, -.3, .3)) + glidePitch
      + .04 * g * Math.min(1, af / 12) + (st.lean || 0) + (Sn ? Sn.chest * (1 - g) : 0);
    const bank = P ? Bst * (cab ? .22 : HR ? .36 : .27) * this.sideStride + this.travelTurn * .052 * g * run / P.weight : Bst > .3 ? side * .006 : 0;
    const rollT = (P ? -.145 * this.corner : clamp(-this.accS * .012, -.2, .2))
      - Flight * (cab ? clamp(yawRate * .16, -.32, .32) : clamp(yawRate * .26 + this.sideStride * .30, -.62, .62)) - bank + sway * .05;
    const quake = this.shock * (P ? 0.006 : 0.02);
    b.torso.rotation.y = twist;
    b.torso.rotation.x = this.lean.step(leanT + (P ? this.brace * 0.06 - rc * 0.09 : 0), dt) + Math.sin(this.t * 47) * quake;
    b.torso.rotation.z = this.roll.step(rollT, dt) - b.pelvis.rotation.z * 0.8 + Math.sin(this.t * 39) * quake * 0.7;
    b.torso.rotation.x -= (P ? .065 : .13) * this.braking;
    if (m.footfall) this.slack.v -= 1.1 * Math.min(1, af / 9 + .3);
    const slack = clamp(this.slack.step(0, dt), -.09, .06);   // 踩地後兩側肩甲一前一後往下沉、彈兩下
    b.shoulderR.position.y = this.shoulderY + slack * (m.footfall < 0 ? .7 : 1); b.shoulderL.position.y = this.shoulderY + slack * .8;
    if (P) {
      b.shoulderR.position.z = this.shoulderZ - clamp(rc, 0, 1.2) * .78;
      const cushion = Math.max(this.landingPrep, this.touchdown);
      b.torso.rotation.x += .22 * this.guard + (enemy ? 0 : .31 * this.stagger) + .34 * this.coil + .16 * this.rush + (cab ? .27 : HR ? .40 : .30) * this.touchdown + .10 * this.landingPrep;
      b.torso.rotation.z -= .20 * this.airBank * Air + .08 * this.airLead * cushion;
      b.torso.rotation.y += (.20 * Air - .13 * cushion) * this.airLead * (1 - .85 * tracking);
      // The chest counter-rotates over the loaded hip; the carried arm is freer at a run.
      // R 腳在週期起點向前（負 X）。同側肩膀向後，跨步時反轉。
      const stride = g * loadPose[5] * this.forwardStride;
      // 玩家進入瞄準時也要穩住胸肩。步頻仍由腳下的移動和負重決定。
      this.aimBlend = damp(this.aimBlend, st.aim ? .9 : 0, 12, dt);
      const steady = Math.max(tracking, this.aimBlend);
      const pivotLead = clamp(yawRate * .064, -.21, .21) * (1 - tracking) * walkW;
      b.torso.rotation.y += pivotLead * (1 - smooth(2, 9, af));
      this.heave = damp(this.heave, change[1], 8.5 / P.weight, dt);   // 上半身有幾十噸，起步與收步的前壓要跟著壓下去，不能一格到位
      b.torso.rotation.x += loadPose[4] * g * (1 - .44 * walk) * (1 - .6 * steady) + this.heave * this.forwardStride;
      // 抵銷肩部彈簧的一部分延遲。腳到達步幅盡頭時，對側手臂也開始收回。
      const lead = clamp((stride - this.lastStride) * .055 / Math.max(.001, dt), -.45, .45);
      this.lastStride = stride;
      this.armDrive = (stride + lead * walk) * (1 - .67 * steady) * (1 - .39 * walk) / Math.sqrt(P.weight);
      this.armBalance = damp(this.armBalance || 0, clamp(yawRate * .15 + this.accS * .009, -.6, .6) * walkW, 11, dt);
      b.torso.rotation.y -= (.083 + .088 * run) * (1 - .77 * steady) * stride;
      b.torso.rotation.x += ((cab ? .125 - .079 * walk : .21 - .10 * walk) * run / P.weight) * g * this.forwardStride * (1 - .7 * steady);
      b.torso.rotation.x -= tracking * bob * .30;
      b.torso.rotation.z -= sway * .06;
      b.torso.rotation.y += (.09 * this.corner - .055 * this.surge * this.boostLead * Bst) * (1 - .72 * tracking);
    }
    if (enemy) {
      const flank = this.sideStride * (g + .65 * Air);
      const recoil = rc * this.brace;
      b.torso.rotation.z -= enemy.bank * flank + .09 * recoil + .36 * this.collapse;
      b.torso.rotation.y += .12 * recoil + .34 * this.flinch * this.hitSide;
      const heavyBreath = this.kneel * Math.sin(this.t * 3.1);
      b.torso.rotation.x += .50 * this.kneel + .025 * heavyBreath - .52 * this.reeling + .46 * this.over + .20 * this.buckle - .10 * this.flinch * (1 - this.kneel);
      b.torso.rotation.y += this.reeling * (this.reelKind === 'parry' ? .62 : .30 * (this.kneelSide === 'R' ? -1 : 1)) + .42 * this.over;
      b.torso.rotation.z += .10 * this.kneel * (this.kneelSide === 'R' ? 1 : -1) - .14 * this.over;
      b.torso.rotation.x += enemy.drive * (g * this.forwardStride + Bst)
        + .15 * this.touchdown + .16 * this.brace * enemy.plant + .38 * this.collapse;
      // 突進最後 .30 秒蓄勢；剩下 .45 秒時掠過正面，再放鬆肩腰。
      if (m.swing > 0) {
        const t = 1 - m.swing, wind = smooth(0, .23, t), cut = smooth(.24, .56, t), hold = 1 - smooth(.58, 1, t);
        b.torso.rotation.y += lerp(-.47 * wind, .53, cut) * hold;
        b.torso.rotation.x += (.07 * wind + .21 * cut) * hold;
        b.torso.rotation.z += lerp(-.14 * wind, .15, cut) * hold;
      }
    }
    if (P && !enemy) {
      // 格擋：被推得往後坐，再用肩膀頂回去
      const push = smooth(0, .06, this.parryT) * (1 - smooth(.12, .24, this.parryT)), shove = smooth(.16, .28, this.parryT) * (1 - smooth(.36, .62, this.parryT));
      b.torso.rotation.x += -.24 * push + .34 * shove; b.torso.rotation.y += Math.sign(b.shoulderL.position.x) * (.16 * push - .42 * shove);
    }
    if (HR && !P) {
      // 走路時上身跟著步伐反向扭一點；站著時慢慢呼吸（機體不會完全僵住）
      b.torso.rotation.y += -0.07 * g * Math.sin(pc) * this.dir;
      b.torso.rotation.x += .18 * this.guard + .12 * this.touchdown;
    }
    if (HR) { b.torso.rotation.x += (.016 * Math.sin(this.t * 1.7) - .045) * (1 - g) * walkW; b.torso.rotation.z += .02 * this.poise * Math.sin(this.t * .31); }
    if (m.heavy) {   // 落腳時上身跟著點一下、隨骨盆重心左右晃一點
      b.torso.rotation.x -= this.dip.x * HEAVY.tilt * walkW;
      b.torso.rotation.z += sway * HEAVY.roll * walkW;
    }
    updateThrust(this, st, dt, yawRate, sp);
    m.root.updateMatrixWorld(true);

    // ---- 頭：有目標就盯住；沒有就「轉—停—轉」掃描
    const lk = this.look;
    if (focus) {
      const lp = b.torso.worldToLocal(_v.copy(focus)).sub(b.head.position);
      lk.y = clamp(Math.atan2(lp.x, lp.z), -0.9, 0.9);
      lk.x = clamp(-Math.atan2(lp.y, Math.hypot(lp.x, lp.z)), -0.35, 0.3);
    } else if (this.t > lk.next) {
      lk.y = (Math.random() * 2 - 1) * 0.65; lk.x = (Math.random() - 0.4) * 0.3;
      lk.next = this.t + 0.8 + Math.random() * 2.4;
      m.servo = Math.max(m.servo, 0.5);
    }
    // 視線先抵達轉向，胸、髖依序跟進；推進中不會突然切回待機掃視。
    let lookYaw = lk.y, lookPitch = lk.x;
    if (P && !focus) {
      const follow = clamp(tw - b.torso.rotation.y + yawRate * .095 + this.travelTurn * .1, -.72, .72);
      const intent = Math.max(g, Bst, Air, smooth(.04, .3, Math.abs(tw)));
      lookYaw = lerp(lk.y * .55, follow, intent);
      // 飛行時穩住視線，避免沿用待機時隨機選到的點頭角。
      lookPitch = lerp(lk.x, -.74 * b.torso.rotation.x - .10 * this.climb, Math.max(g, Bst, Air));
    }
    // 在較穩定的參考系驅動頸部，抵消步行造成的擺動，保留轉頭追視的慣性。
    const yawComp = .8 * walk * clamp(b.torso.rotation.y + b.pelvis.rotation.y, -.22, .22);
    const pitchComp = .8 * walk * clamp(b.torso.rotation.x + b.pelvis.rotation.x, -.23, .23);
    b.head.rotation.y = this.headY.step(lookYaw + yawComp, dt) - yawComp;
    b.head.rotation.x = this.headX.step(lookPitch + pitchComp + .16 * this.guard + .38 * this.stagger, dt) - pitchComp;
    if (P) b.head.rotation.z = -.6 * (b.torso.rotation.z + b.pelvis.rotation.z);
    if (enemy) b.head.rotation.x += .12 * this.flinch + .52 * this.collapse + .42 * this.kneel - .40 * this.reeling + .15 * this.over;
    if (m.eye) {
      if (this.t > lk.eyeNext) { lk.eye = (Math.random() * 2 - 1) * 0.35; lk.eyeNext = this.t + 0.25 + Math.random() * 1.1; }
      const track = enemy && focus ? clamp(lk.y - b.head.rotation.y, -.55, .55) : 0;
      const ea = clamp(this.eyeS.step(focus ? track : lk.eye, dt), -1.1, 1.1);
      const er = m.eyeRail || { r: 1.44, y: 1.05, sz: 1.08 };
      m.eye.position.set(Math.sin(ea) * er.r, er.y, Math.cos(ea) * er.r * er.sz);
    }

    // ---- 手臂
    this.aimArm(st.aim, st.pitch || 0, rc, dt, g);
    if (m.swing > 0) {
      if (enemy) this.freeArm(dt, g, pc, Bst, Air);
      this.saberPose();
    } else this.freeArm(dt, g, pc, Bst, Air);
    if (m.handMeshes) {
      const left = m.handMeshes.L.morphTargetInfluences, right = m.handMeshes.R.morphTargetInfluences;
      const signal = smooth(0, .26, this.signalLeft) * (1 - smooth(.88, 1.2, this.signalLeft));
      const open = clamp(.47 + (P ? loadPose[7] * g + change[4] : .20 * g * Math.cos(pc)) - .29 * run - .26 * this.brace
        + .45 * this.guard + .25 * this.braking + .4 * signal - .55 * m.swing + .45 * this.flinch + .5 * this.collapse + .6 * this.reeling, 0, 1);
      const release = P ? .22 * braking + .20 * Math.abs(this.corner) - .19 * this.surge : 0;
      poseFreeHand(left, clamp(open + release, 0, 1), dt, signal);
      // Take up the trigger on the shot; the other three fingers stay wrapped around the grip.
      right[0] = damp(right[0], clamp((st.aim ? .49 : .89) - m.recoil * 1.6, 0, 1), m.recoil ? 27 : 9, dt);
      b.handL.rotation.z = -.10 * left[0] + (P ? loadPose[6] : .11 * Math.sin(pc)) * g * this.forwardStride
        + (P ? .13 * this.armBalance - .055 * this.braking : 0);
      // 蒼焰的手掌與前臂是同一塊網格，腕部動作由第四個形態鍵驅動。
      if (left.length > 3) left[3] = clamp(b.handL.rotation.z / .20, -1, 1);
      b.handL.rotation.y = -.16 * signal - .13 * this.guard;
    }
  }

  contactHeight(st, p, k) {
    const y = st.groundAt(p.x, p.z);
    // 深落差交給移動／落地系統處理，IK 只適應兩公尺以內的腳下起伏。
    return (Number.isFinite(y) && Math.abs(y - this.m.root.position.y) <= 2 * k ? y : this.m.root.position.y) + this.ankleY * k;
  }

  // 右手持槍：有目標就前臂指向目標；沒有就槍口朝下的警戒姿勢
  aimArm(aim, pitch, rc, dt, g = 0) {
    const b = this.m.bones, sh = b.shoulderR, el = b.elbowR;
    let yaw, px, ex;
    if (aim) {
      const lp = b.torso.worldToLocal(_v.copy(aim)).sub(sh.position);
      yaw = clamp(Math.atan2(lp.x, lp.z) + 0.04, -1.0, 0.7);
      const pit = clamp(Math.atan2(lp.y + 1.5, Math.hypot(lp.x, lp.z)), -0.9, 1.0);
      // Keep the firing line while letting the upper arm hang closer to the ribs.
      px = -.54 - .65 * pit; ex = -1.03 - .35 * pit;
    } else {
      yaw = 0.25; px = (this.gait ? -.24 : -.45) - pitch * 0.5; ex = this.gait ? -.68 : -.95;
      if (this.gait) {
        const carry = -Math.sign(sh.position.x) * this.armDrive;
        px += .18 * this.armBalance * Math.sign(sh.position.x) - .20 * this.flight;
        px += .17 * this.surge - .12 * this.airBrake + .10 * this.climb;
        ex -= .25 * this.flight + .16 * this.braking;
        px += .20 * carry;
        ex -= .08 * carry + .14 * g * smooth(8, 21, this.previousSpeed);
      }
    }
    if (this.gait) {
      if (aim) {
        // 肩胛隨煞停後縮，手肘補回同樣角度；不讓槍口隨每一步上下擺。
        const counter = .12 * this.surge - .12 * this.airBrake + .08 * this.armDrive;
        px += counter;
        ex -= counter;
      }
      px += this.enemy ? 0 : .38 * this.stagger;
      ex -= .22 * this.guard;
      if (this.enemy) {
        // 俯身時交由肘部補足仰角，避免整條手臂高舉過肩。
        if (px < -.68) { ex += px + .68; px = -.68; }
        px += .32 * this.flinch + .45 * this.collapse;
        ex += .38 * this.collapse;
        // 失衡：先被甩開，跪下後槍口垂到地上
        px = lerp(lerp(px, .42, this.reeling), -.34, this.kneel); ex = lerp(lerp(ex, -.75, this.reeling), -.16, this.kneel);
        yaw = lerp(yaw, -.1, this.kneel);
        px += .5 * this.over;
      }
    }
    sh.rotation.y = damp(sh.rotation.y, yaw, 14, dt);
    sh.rotation.x = damp(sh.rotation.x, px + rc * 0.22, 14, dt);
    sh.rotation.z = damp(sh.rotation.z, !aim && this.m.stance ? lerp(this.m.stance.armR, 0.08, g) : 0.08 + (this.enemy ? Math.sign(sh.position.x) * (.95 * this.reeling + .5 * this.over + .1 * this.kneel) : 0), this.reeling > .2 ? 20 : 10, dt);
    el.rotation.x = damp(el.rotation.x, ex - rc * 0.35, 14, dt);
  }
  // 左手：跟著步伐反向擺，帶一點慣性延遲
  freeArm(dt, g, pc, Bst, Air) {
    const m = this.m, b = m.bones, sh = b.shoulderL, el = b.elbowL;
    // Blender 與程序骨架的手臂左右命名相反，以肩窩實際位置判斷。
    const run = smooth(7, 17, this.previousSpeed);
    const sign = Math.sign(sh.position.x);
    const swing = this.gait ? -sign * (.52 + .78 * run) * this.armDrive
      : -.22 * Math.sin(pc) * this.dir * g * (1 - this.brace * .75);
    const HR = !!m.stance;   // 主角機：衝刺時盾舉在身前；空中雙臂稍微張開保持平衡
    let yaw = .06 + this.brace * .08;
    let raise = -.05 + swing - Bst * (HR ? .42 : .23) - Air * .14 - this.brace * .10;
    let spread = this.gait ? sign * (.15 + Air * .34 + Bst * .18)
      : (HR ? m.stance.armL : -.1) + (HR ? Air * .3 - Bst * .15 : -Air * .18 - Bst * .08);
    let elbow = -.23 - g * .16 - Air * .20 - Bst * .22 - this.brace * .15;
    if (this.enemy) {
      // 敵機左肩在局部 +X。推進、換邊時向外張臂，煞停與中彈時再收回前臂。
      const flank = this.sideStride * g;
      spread = .13 + .30 * Air + .17 * Bst - .11 * flank + .28 * this.flinch;
      raise += .22 * Bst + .14 * this.flinch + .25 * this.collapse;
      elbow -= this.enemy.drive * (g + Bst) + .28 * this.flinch;
      yaw += .13 * flank - .21 * this.brace;
    }
    if (HR && this.poise) { spread += sign * .13 * this.poise; elbow -= .34 * this.poise; raise += .10 * this.poise; yaw -= sign * .16 * this.poise; }
    spread += sign * .32 * this.braking;
    elbow -= .24 * this.braking;
    if (HR && !this.gait) {
      // The free forearm covers the chest; the firing arm stays on its aim target.
      raise -= .92 * this.guard;
      yaw -= .45 * this.guard;
      elbow -= .70 * this.guard;
      spread += .33 * Math.max(this.landingPrep, this.touchdown);
    }
    if (this.gait) {
      // 側移時外側手臂離開軀幹配平。收步時肘部先彎，肩膀較晚放鬆。
      const balance = this.armBalance * sign, sidestep = this.sideStride * g;
      // 起推時自由臂拖後，反推時前收並展開平衡。射擊與手勢仍由原動作主導。
      const swingLoad = (1 - .72 * this.brace) * (1 - this.guard);
      raise += (.24 * this.surge - .31 * this.airBrake + .14 * this.climb) * swingLoad;
      elbow -= (.21 * Math.abs(this.surge) + .25 * this.airBrake) * swingLoad;
      spread += (sign * .23 * this.airBrake - .19 * this.corner) * swingLoad;
      raise += Air * (.07 + .42 * this.airLead * sign) + (HR ? .86 : .5) * Bst * Math.max(0, this.forwardStride) + (HR ? .55 : .2) * this.flight - .25 * this.landingPrep;
      spread += sign * (.15 * Air * this.airBank + .16 * this.landingPrep);
      raise += this.transition[2] + .42 * balance + .23 * this.load[5] * sidestep;
      elbow -= .28 * Air + .20 * Math.abs(sidestep) + .25 * Math.max(0,-balance) + .26 * this.touchdown;
      yaw += .26 * this.armBalance - .15 * sidestep;
      spread += sign * (.16 * Math.abs(balance) + .11 * Math.abs(sidestep) * this.load[0]);
      elbow += .29 * swing - .24 * run * g + this.transition[3] + this.load[6] * g * this.forwardStride;
      spread += Math.sign(sh.position.x) * (.09 * Math.abs(swing) + .17 * g * Math.abs(this.sideStride));
      yaw -= sign * .46 * this.guard;
      raise -= .74 * this.guard;
      elbow -= .64 * this.guard;
      spread += sign * (.45 * this.stagger + .52 * Math.max(this.landingPrep, this.touchdown));
      if (this.signalLeft > 0) {
        const t = 1.2 - this.signalLeft, sweep = smooth(.32, .64, t);
        const signal = smooth(0, .19, t) * (1 - smooth(.82, 1.2, t)) * (1 - this.stagger);
        yaw = lerp(yaw, sign * (.17 - .47 * sweep), signal);
        raise = lerp(raise, -.75 - .85 * sweep, signal);
        spread = lerp(spread, sign * (.95 - .8 * sweep), signal);
        elbow = lerp(elbow, -1.65 + 1.44 * sweep, signal);
      }
    }
    if (this.enemy) {
      const thrown = this.reelKind === 'parry';   // 光劍被彈開：左臂整條往上後方甩
      raise = lerp(lerp(raise, thrown ? -2.75 : -.35, this.reeling), -.62, this.kneel);
      spread = lerp(lerp(spread, sign * (thrown ? .55 : 1.25), this.reeling), sign * .16, this.kneel) + sign * .75 * this.over;
      elbow = lerp(lerp(elbow, thrown ? -.3 : -.7, this.reeling), -.42, this.kneel);
      raise += .55 * this.over;
      if (this.reeling > .1) { this.armLX.x += (raise - this.armLX.x) * (1 - Math.exp(-15 * dt)); this.armLZ.x += (spread - this.armLZ.x) * (1 - Math.exp(-15 * dt)); }
    } else if (this.gait && this.parryT < .7) {
      const t = this.parryT, up = smooth(0, .05, t) * (1 - smooth(.18, .3, t)), out = smooth(.16, .28, t) * (1 - smooth(.4, .7, t));
      raise = lerp(lerp(raise, -1.75, up), -1.45, out); elbow = lerp(lerp(elbow, -1.7, up), -.25, out);
      yaw = lerp(yaw, -sign * .75, up); spread = lerp(spread, sign * .5, out);
      this.armLX.x += (raise - this.armLX.x) * (1 - Math.exp(-26 * dt));
    }
    if (m.bladeOut) { raise -= .34; elbow -= .5; spread += sign * .12; }   // 光劍一直握在手上：刀尖斜指前方
    sh.rotation.y = damp(sh.rotation.y, yaw, 8, dt);
    sh.rotation.x = this.armLX.step(raise, dt);
    sh.rotation.z = this.armLZ.step(spread, dt);
    el.rotation.x = damp(el.rotation.x, elbow, 8, dt);
    if (m.saber) m.saber.visible = !!m.bladeOut && !m.firstPerson;
  }
  saberPose() {
    const m = this.m, b = m.bones, sh = b.shoulderL, el = b.elbowL;
    const t = 1 - m.swing;
    if (this.enemy) {
      // 從當下的平衡姿勢出發，動作結尾交還給同一組彈簧，避免收招跳幀。
      const blend = smooth(0, .23, t) * (1 - smooth(.58, 1, t));
      const cut = smooth(.24, .56, t);
      sh.rotation.y = lerp(sh.rotation.y, lerp(.98, -1.07, cut), blend);
      sh.rotation.x = lerp(sh.rotation.x, lerp(-1.55, -1.03, cut), blend);
      sh.rotation.z = lerp(sh.rotation.z, lerp(.52, .05, cut), blend);
      el.rotation.x = lerp(el.rotation.x, -.83 + .64 * Math.sin(Math.PI * cut), blend);
      if (m.saber) m.saber.visible = true;
      return;
    }
    if (this.gait) {
      // 自機處決：刀先收到對側肩後，腰、胸、肩依序甩出去，從高處斜劈到另一側膝外；最後把刀收回身側
      const sg = Math.sign(sh.position.x), wind = smooth(0, .16, t), cut = smooth(.3, .47, t), hips = smooth(.27, .42, t), rest = smooth(.68, 1, t);
      const hold = 1 - rest;
      if (m.swingSide < 0 && m.bladeOut) {   // 反手：從另一側膝外往上撩
        sh.rotation.y = lerp(sh.rotation.y, sg * lerp(.95, -.85, cut), wind * hold); sh.rotation.x = lerp(sh.rotation.x, lerp(-.5, -2.05, cut) - .4 * Math.sin(Math.PI * cut), wind * hold);
        sh.rotation.z = lerp(sh.rotation.z, sg * lerp(.5, -.1, cut), wind * hold); el.rotation.x = lerp(el.rotation.x, lerp(-.9, -.1, cut), wind * hold);
        b.torso.rotation.y += sg * lerp(.72 * wind, -.66, hips) * hold; b.torso.rotation.x += (.26 * wind - .3 * hips) * hold; b.torso.rotation.z += sg * lerp(-.16 * wind, .2, hips) * hold;
        this.armLX.x = sh.rotation.x; this.armLX.v = 0; this.armLZ.x = sh.rotation.z; this.armLZ.v = 0; if (m.saber) m.saber.visible = true; return;
      }
      sh.rotation.y = lerp(sh.rotation.y, sg * lerp(-1.05, .85, cut), wind * hold);
      sh.rotation.x = lerp(sh.rotation.x, lerp(-2.55, -.62, cut) - .35 * Math.sin(Math.PI * cut), wind * hold);
      sh.rotation.z = lerp(sh.rotation.z, sg * lerp(-.2, .55, cut), wind * hold);
      el.rotation.x = lerp(el.rotation.x, lerp(-1.45, -.12, cut), wind * hold);
      b.torso.rotation.y += sg * lerp(-.62 * wind, .78, hips) * hold;
      b.torso.rotation.x += (-.10 * wind + .46 * hips) * hold;
      b.torso.rotation.z += sg * lerp(.20 * wind, -.22, hips) * hold;
      this.armLX.x = sh.rotation.x; this.armLX.v = 0; this.armLZ.x = sh.rotation.z; this.armLZ.v = 0;
      if (m.saber) m.saber.visible = true;
      return;
    }
    const wind = t < 0.3 ? t / 0.3 : 1;
    const cut = t < 0.3 ? 0 : Math.min(1, (t - 0.3) / 0.25);
    const e = cut * cut * (3 - 2 * cut);
    const sd = m.swingSide || 1;   // -1＝反手（連段第二刀鏡像）
    sh.rotation.y = lerp(-0.2 - wind * 0.7, 0.9, e) * sd;
    sh.rotation.x = lerp(-0.4 - wind * 1.5, -1.3, e);
    sh.rotation.z = lerp(-0.3, 0.2, e) * sd;
    el.rotation.x = lerp(-1.1, -0.35, e);
    // 整個上身參與揮砍——蓄力時左肩往前、往右扭，砍下去時往左扭、往前壓
    const power = m.stance ? 1 : 0.75;
    b.torso.rotation.y += lerp(-0.45 * wind, 0.55, e) * power * sd; b.torso.rotation.x += (0.08 * wind + 0.18 * e) * power;
    this.armLX.x = sh.rotation.x; this.armLX.v = 0;
    if (m.saber) m.saber.visible = true;
  }
}
