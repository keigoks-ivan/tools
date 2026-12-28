// 第 5 關：黑犬單挑。打到一半他就不玩了——貼上來拼刀、斬斷右手、一腳踹開，之後整關只剩光劍（blade-only.mjs）
//   三段：duel＝單挑到斷手那場戲；ladder＝沿纜車線踩著直升機一路砍上去；其餘區域照一般遭遇戰
//   戲裡的機體位置、姿勢、鏡頭都由這裡算；鏡頭與操作跟巨砲用同一個接口（on／pilot／camera）
import * as THREE from 'three';
import { BladeOnly } from './blade-only.mjs';
import { blade } from './close-quarters.mjs';

export const HOUND = {
  spot: [165, 255], face: Math.PI + .3217, cut: .5, long: 80, low: .32,           // 戲在哪裡演、朝哪邊；打到剩幾成／拖太久／自己快倒了就開演
  beat: { meet: .6, shove: 2.15, cut: 2.5, kick: 3.35, land: 4.35, talk: 5.0, leave: 6.5, rise: 7.1, end: 8.3 },
  ladder: { n: 9, z0: 40, gap: -78, y0: 34, up: 5, x: 120, sway: 20 },
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rr = (a, b) => a + Math.random() * (b - a);
const _a = V(), _b = V(), _c = V(), _l = V(), UP = V(0, 1, 0), FLASH = new THREE.Color(.8, 1.4, 1.9), HOT = new THREE.Color(1.8, .7, .3);

// 直升機排成的梯子：第 i 台停在哪裡
export function rung(i, L = HOUND.ladder) { return { x: L.x + L.sway * Math.sin(i * 1.9), y: L.y0 + L.up * i, z: L.z0 + L.gap * i }; }

// 關節角度：手臂垂下＝0，往前抬是負的；手肘往前彎也是負的
const REST = { sit: 0, tip: 0, torso: [0, 0, 0], head: 0, L: [0, 0, 0, -.4], R: [0, 0, 0, -.4], hipL: 0, kneeL: 0, hipR: 0, kneeR: 0, wrist: [0, 0] };
export const POSE = {
  dash: { torso: [.42, -.35, 0], L: [-.5, .4, .35, -1.1], R: [.5, 0, -.35, -.5], hipL: -.7, kneeL: .7, hipR: .55, kneeR: .5, sit: -1.2 },
  lock: { torso: [.2, .25, 0], head: -.1, L: [-1.18, -.25, 0, -.5], R: [-.5, .1, -.35, -1.15], hipL: -.55, kneeL: .75, hipR: .5, kneeR: .35, sit: -.9, wrist: [.75, -.2] },
  give: { torso: [-.16, .2, .06], head: -.14, L: [-1.42, -.1, .1, -.8], R: [-.3, 0, -.6, -.9], hipL: -.3, kneeL: .85, hipR: .62, kneeR: .6, sit: -1.5, wrist: [.6, -.2] },
  coil: { torso: [.1, -.85, -.1], L: [-1.9, -.9, .2, -1.3], R: [.3, 0, -.5, -.7], hipL: -.5, kneeL: .8, hipR: .5, kneeR: .5, sit: -1.4 },
  slash: { torso: [.42, .95, .12], L: [-.75, .95, .35, -.15], R: [.6, 0, -.5, -.6], hipL: -.8, kneeL: .8, hipR: .7, kneeR: .35, sit: -1.7 },
  reel: { torso: [-.42, -.55, -.24], head: -.3, L: [-.7, .3, .9, -.5], R: REST.R, hipL: -.25, kneeL: .7, hipR: .3, kneeR: .8, sit: -1 },
  boot: { torso: [-.3, .1, 0], L: [-.2, 0, .8, -.9], R: [.2, 0, -.8, -.9], hipL: .12, kneeL: .3, hipR: -1.65, kneeR: .25, sit: -.4 },
  fly: { torso: [.55, .1, .1], head: .3, L: [-1.5, 0, .5, -.2], R: REST.R, hipL: -1.1, kneeL: .4, hipR: -.9, kneeR: .3, sit: 0, tip: -.45 },
  kneel: { torso: [.5, .2, .06], head: .1, L: [-.75, -.3, .1, -.35], R: REST.R, hipL: -1.45, kneeL: 1.65, hipR: .16, kneeR: 1.6, sit: -3.5, wrist: [.6, 0] },
  stand: { torso: [.06, .3, 0], head: -.04, L: [-.45, .1, .22, -.75], R: REST.R, hipL: -.2, kneeL: .28, hipR: .18, kneeR: .22, sit: -.2 },
  look: { torso: [-.04, .22, 0], head: .24, L: [-.1, 0, .32, -.25], R: [0, 0, -.2, -.3], hipL: -.1, kneeL: .12, hipR: .1, kneeR: .12, sit: 0 },
};
const full = (p) => ({ ...REST, ...p });
const mixN = (a, b, k) => Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], k)) : lerp(a, b, k);
export function blendPose(A, B, k) { const a = full(A), b = full(B), o = {}; for (const n in REST) o[n] = mixN(a[n], b[n], k); return o; }
// 把姿勢寫進骨架。左右以肩膀實際的位置分：蒼焰和敵機的命名相反
export function setPose(m, P, w = 1) {
  const b = m.bones, put = (o, x, y = null, z = null) => { if (!o) return; o.rotation.x = lerp(o.rotation.x, x, w); if (y !== null) o.rotation.y = lerp(o.rotation.y, y, w); if (z !== null) o.rotation.z = lerp(o.rotation.z, z, w); };
  const s = Math.sign(b.shoulderL.position.x) || 1;
  m._sit ??= b.pelvis.position.y; b.pelvis.position.y = lerp(b.pelvis.position.y, m._sit + P.sit, w); put(b.pelvis, P.tip, 0, 0);
  put(b.torso, P.torso[0], P.torso[1] * s, P.torso[2] * s); put(b.head, P.head, 0, 0);
  for (const k of ['L', 'R']) { const a = P[k], q = k === 'L' ? s : -s; put(b['shoulder' + k], a[0], a[1] * q, Math.abs(a[2]) * q); put(b['elbow' + k], a[3]); }
  put(b.handL, P.wrist[0], 0, P.wrist[1] * s);
  for (const k of ['L', 'R']) { put(b['hip' + k], P['hip' + k], 0, 0); put(b['knee' + k], P['knee' + k]); put(b['ankle' + k], -(P['hip' + k] + P['knee' + k]) * .8 - P.tip); }
}

export class HoundDuel {
  constructor(enc, past) { this.enc = enc; this.C = enc.C; this.film = true; this.on = false; this.t = 0; this.fightT = 0; this.done = false; this.fired = new Set(); this.rungs = null; if (past) this.arm({}); }
  get score() { return this.on && this.t > HOUND.beat.cut || this.C.blade?.on ? 'blade' : null; }
  arm(o) { const C = this.C; C.blade ||= new BladeOnly(C); C.blade.start(o); }
  dispose() { this.C.blade?.dispose(); this.C.blade = null; const m = this.C.hero; delete m._sit; }

  // 回傳 true＝這一區過了；false＝這一幀不走一般流程；undefined＝照一般遭遇戰
  update(dt, c) {
    if (c.hound === 'ladder') return this.climb(dt);
    if (this.on) { this.play(dt); return this.done && !this.on ? true : false; }
    if (this.done) return true;
    const C = this.C, e = this.enc.bossE; if (!e || e.dead || e.dropping) return undefined;
    if (!e.retreatAP) { e.retreatAP = e.apMax * HOUND.cut; C.lastStand = () => this.begin(); }
    this.fightT += dt;
    if (e.ap <= e.retreatAP + 1 && !(e.shiftT > 0) || this.fightT > HOUND.long || C.player.ap < C.player.apMax * HOUND.low) this.begin();
    return undefined;
  }

  // ---- 斷手那場戲
  begin() {
    const C = this.C, e = this.enc.bossE, p = C.player; if (this.on || this.done || !e || e.dead) return true;
    C.lastStand = null; C.cq.exec && C.cq.finish(); C.killcam?.end(); C.stopShield(); C.cannon.phase = null; C.boss = null; C.lockTarget = null; C.slowmo = 0; C.od.active = false; p.odT = 0;
    for (const o of C.enemies) if (o !== e && !o.dead) o.vehicle ? C.damageEnemy(o, 1e6, 0, o.pos.clone(), UP, true) : C.flee(o);
    for (const M of C.missiles) C.fx.missileEnd(M.h); C.missiles.length = 0; this.enc.queue.length = 0;
    C.duel.endSlam?.(e); Object.assign(e, { lunge: 0, charge: 0, volley: 0, burst: 0, shots: 0, stagT: 0, stag: 0, openT: 0, overT: 0, shiftT: 0, warn: 0, airborne: false, dropping: false, los: true }); e.m.swing = 0;
    for (const k of ['arm', 'legs', 'back']) if (e.hull?.[k]?.broken) C.wreck.restore(e, k);
    this.dog = e; this.on = true; this.t = 0; this.fired.clear(); e.script = () => true;
    p.act = null; p.vel.set(0, 0, 0); p.flying = false; this.f = V(Math.sin(HOUND.face), 0, Math.cos(HOUND.face)); this.o = V(HOUND.spot[0], 0, HOUND.spot[1]);
    this.eq = V(); this.flash = 0; this.shake = 0; C.hero._sit = undefined; e.m._sit = undefined; C.hero._sit = C.hero.bones.pelvis.userData.rest ?? undefined;
    C.audio.quickBoost(); C.audio.alert('lock'); return true;
  }
  once(k, t, fn) { if (this.t >= t && !this.fired.has(k)) { this.fired.add(k); fn(); } }
  skip() { if (this.on && this.t > .4 && this.t < HOUND.beat.rise) { for (const k of ['meet', 'talk1', 'swing', 'kick', 'drag', 'talk2']) this.fired.add(k); this.t = HOUND.beat.leave; } }
  pilot(dt, inp) { return Object.assign({}, inp, { lookX: 0, lookY: 0, mx: 0, my: 0, fire: false, lockHold: false, lockRelease: false, qb: false, boost: false, jump: false, hover: false, flight: false, descend: false, cannon: false, od: false, shield: false, reload: false, hardLock: false, view: false }); }

  // 兩台站哪裡：me／it 都是沿著面對方向的距離（自機往前是正）
  where() {
    const B = HOUND.beat, t = this.t;
    const push = 6 * ease(B.meet, B.shove, t) + 2.5 * ease(B.shove, B.cut, t);
    const fly = ease(B.kick, B.land, t) ** .75, slide = ease(B.land - .05, B.talk, t);
    const me = -push - 40 * fly - 11 * slide, y = 9 * Math.sin(Math.PI * clamp((t - B.kick) / (B.land - B.kick), 0, 1));
    const it = t < B.meet ? lerp(78, 18, ease(0, B.meet, t)) : -push + 18 + 5 * ease(B.shove, B.shove + .18, t) - 10 * ease(B.cut - .16, B.cut + .04, t) + 4 * ease(B.cut + .3, B.kick - .3, t) - 5 * ease(B.kick - .16, B.kick, t) + 4 * ease(B.kick + .1, B.land, t);
    return { me, y, it, fly };
  }
  play(dt) {
    const C = this.C, p = C.player, e = this.dog, B = HOUND.beat, w = C.world; this.t += dt; C.cq.safeT = Math.max(C.cq.safeT, .5);
    const q = this.where(), x = this.o.x + this.f.x * q.me, z = this.o.z + this.f.z * q.me; p.pos.set(x, w.support(x, z, 2, 30) + q.y, z); p.vel.set(0, 0, 0); p.yaw = HOUND.face; p.pitch = 0; p.grounded = q.y < .5; p.flying = false; p.en = 100;
    if (this.t < B.leave) { const ex = this.o.x + this.f.x * q.it, ez = this.o.z + this.f.z * q.it; e.pos.set(ex, w.support(ex, ez, 2, 30), ez); e.vel.set(0, 0, 0); e.grounded = true; e.face = HOUND.face + Math.PI; }
    this.once('meet', B.meet, () => { this.spark(1); C.hitstop = .12; this.shake = 1; C.audio.impact(p.pos, 'saber'); C.audio.explosion(p.pos, .8); C.audio.saberOn(); });
    if (this.t > B.meet && this.t < B.shove && (this.sp = (this.sp || 0) - dt) < 0) { this.sp = .05; this.spark(.35); }
    this.once('talk1', 1.15, () => C.lines([['黑犬（獵犬軍團）', '就這樣？', true]], true));
    this.once('shove', B.shove, () => { this.spark(.8); this.shake = .7; C.audio.impact(p.pos, 'armor'); C.audio.quickBoost(); });
    this.once('swing', B.cut - .14, () => C.audio.saberSwing());
    this.once('cut', B.cut, () => { this.arm({ shed: !this.fired.has('kick') }); C.hitstop = .2; C.slowmo = 1.15; this.flash = 1; this.shake = 1; const s = C.hero.bones.shoulderR.getWorldPosition(V()); for (let i = 0; i < 9; i++) C.fx.impact(s, _c.set(Math.sin(i), .7, Math.cos(i * 1.7)).normalize(), 'armor'); C.fx.explosion(s, .7); C.audio.impact(s, 'saber'); C.audio.explosion(s, 1.2); C.audio.hurt?.(1, 0); C.damageFx = 1; });
    this.once('kick', B.kick, () => { C.hitstop = .1; this.shake = 1.4; const s = C.hero.bones.torso.getWorldPosition(V()); C.fx.impact(s, this.f, 'armor'); C.fx.dust(p.pos, 2); C.audio.impact(s, 'armor'); C.audio.explosion(s, 1.4); });
    if (this.t > B.land - .05 && this.t < B.talk) { if ((this.du = (this.du || 0) - dt) < 0) { this.du = .07; C.fx.dust(_a.copy(p.pos).addScaledVector(this.f, 5), 1.7); } C.fx.skid(p.pos, _a.copy(this.f).negate(), 1); }
    this.once('drag', B.land - .04, () => { this.shake = 1.1; C.audio.land?.(1.4); w.stomp?.(p.pos.x, p.pos.z, 12, -this.f.x * 40, -this.f.z * 40); });
    this.once('talk2', B.talk + .3, () => C.lines([['黑犬（獵犬軍團）', '下次，帶兩隻手來。', true]], true));
    this.once('leave', B.leave, () => { e.script = null; e.retreatAP = 0; C.flee(e); e.vel.set(this.f.x * 60, 34, this.f.z * 60); C.fx.dust(e.pos, 5); C.audio.quickBoost(); });
    this.once('rise', B.rise, () => { C.audio.saberOn(); C.audio.servo?.(1); });
    this.shake = Math.max(0, this.shake - dt * 2.2); this.flash = Math.max(0, this.flash - dt * 2.4);
    if (this.t < B.leave) this.moveDog(dt);
    if (this.t >= B.end) this.finish();
  }
  moveDog(dt) {
    const e = this.dog, B = HOUND.beat, t = this.t, go = t < B.meet;
    e.m.animate(dt, { vel: _a.set(0, 0, 0), grounded: true, clearance: 0, boost: go ? 1 : 0, torsoYaw: e.face, pitch: 0, thrust: go || Math.abs(t - B.cut) < .2 ? 1 : .1, aim: null, lean: 0, groundAt: e.groundAt });
    let P = blendPose(POSE.dash, POSE.lock, ease(B.meet - .22, B.meet, t));
    P = blendPose(P, POSE.coil, ease(B.shove, B.shove + .2, t)); P = blendPose(P, POSE.slash, ease(B.cut - .13, B.cut + .06, t));
    P = blendPose(P, POSE.boot, ease(B.kick - .3, B.kick - .02, t)); P = blendPose(P, POSE.look, ease(B.kick + .22, B.land, t));
    setPose(e.m, P); if (e.m.saber) { e.m.saber.visible = true; e.m.saber.scale.set(.62, 1, .62); } if (Math.abs(t - B.cut) < .16) { const [a, b] = blade(e.m); this.C.fx.saberArc(a, b, _inkOf(e.m)); }
  }
  hold() {   // 自機的姿勢：主迴圈算完動作之後才蓋上去
    const B = HOUND.beat, t = this.t, h = this.C.hero; let P = blendPose(POSE.stand, POSE.lock, ease(.1, B.meet, t));
    P = blendPose(P, POSE.give, ease(B.meet + .3, B.shove, t)); P = blendPose(P, POSE.reel, ease(B.shove, B.shove + .22, t)); P = blendPose(P, { ...POSE.reel, torso: [-.3, .5, .34] }, ease(B.cut, B.cut + .12, t));
    P = blendPose(P, POSE.fly, ease(B.kick, B.kick + .16, t)); P = blendPose(P, POSE.kneel, ease(B.land - .12, B.land + .2, t)); P = blendPose(P, POSE.stand, ease(B.rise, B.end - .15, t));
    if (t < B.end - .15) setPose(h, P); else setPose(h, P, 1 - ease(B.end - .15, B.end, t)); if (h.saber) { h.saber.visible = true; h.saber.scale.set(.62, 1, .62); }
  }
  spark(k) {   // 兩把刀交叉的地方
    const C = this.C, [a, b] = blade(C.hero), [c, d] = blade(this.dog.m); const q = _l.copy(a).lerp(b, .5).add(_b.copy(c).lerp(d, .5)).multiplyScalar(.5); this.eq.copy(q);
    for (let i = 0; i < (k > .5 ? 8 : 2); i++) C.fx.impact(q.clone(), _c.set(rr(-1, 1), rr(.1, 1), rr(-1, 1)).normalize(), 'armor'); C.cockpit.flashAt(FLASH, 12 * k, 0, .1, -1.2); if (k < .5 && Math.random() < .3) C.audio.impact(q, 'saber');
  }
  finish() {
    const C = this.C, p = C.player; this.on = false; this.done = true; p.ap = Math.max(p.ap, p.apMax * .7); p.pitch = 0; p.act = null; const m = C.hero; m.bones.pelvis.rotation.x = 0; delete m._sit; m.saber?.scale.setScalar(1); this.fired.clear();
    for (const e of C.enemies) if (e.fled) { e.gone = true; e.m?.root?.removeFromParent(); }
  }

  // ---- 纜車線：直升機一台一台往山上排，砍下一台就撲得到下一台
  climb(dt) {
    const C = this.C, L = HOUND.ladder, p = C.player;
    if (!this.rungs) {
      if (p.pos.z > 230) return false;
      this.enc.state = 'fight'; C.say('纜車線', '踩著直升機砍上去', 2.6, 'am'); C.audio.ui('wave'); this.climbT = 0;
      this.rungs = Array.from({ length: L.n }, (_, i) => {
        const at = rung(i), e = C.spawn('heli', 0, 1, { x: at.x, z: at.z, tx: at.x, tz: at.z + 40, ground: true }); e.frontActor = { pose: null }; e.dropping = false; e.los = true; e.state = 'alive'; e.pos.set(at.x, at.y + 60, at.z - 90); return { e, at, i, fire: 2 + i * .8, ph: i * 1.7 };
      });
    }
    this.climbT += dt; let left = 0; const T = this.climbT;
    for (const r of this.rungs) {
      const e = r.e; if (e.dead || e.gone) continue; left++; const k = ease(0, 1.6 + r.i * .12, T); _a.copy(e.pos);
      e.pos.set(r.at.x + Math.sin(T * .7 + r.ph) * 5, r.at.y + 60 * (1 - k) + Math.sin(T * 1.1 + r.ph) * 2, r.at.z - 90 * (1 - k)); if (dt > 0) e.vel.subVectors(e.pos, _a).divideScalar(dt).clampLength(0, 90);
      e.yaw = Math.atan2(p.pos.x - e.pos.x, p.pos.z - e.pos.z); e.pitch = .05; e.roll = Math.sin(T * .7 + r.ph) * .1; e.rotA += dt * 23; e.tailA += dt * 61; C.audio.vehicleLoop?.(e.id, e.pos, 'heli', .8);
      const d = e.pos.distanceTo(p.pos); if (d < 330 && k >= 1 && (r.fire -= dt) < 0) { r.fire = rr(4, 7); C.shell(e, e.chest(V()), C.hero.bones.torso.getWorldPosition(V()), 190, 260); }
    }
    if (p.pos.z < L.z0 + L.gap * L.n - 60) for (const r of this.rungs) if (!r.e.dead) { C.damageEnemy(r.e, 1e6, 0, r.e.chest(V()), UP, true); left = 0; }   // 直接飛過頭的就放掉
    if (left) return false; const kept = this.rungs; this.rungs = null; kept.length = 0; return true;
  }
  get marker() { const p = this.C.player.pos; let b = null, d = 1e9; for (const r of this.rungs || []) if (!r.e.dead) { const q = r.e.pos.distanceTo(p); if (q < d) { d = q; b = r.e; } } return b ? _c.copy(b.pos).clone() : null; }

  // ---- 鏡頭：六個鏡次
  camera(cam) {
    this.hold(); const C = this.C, B = HOUND.beat, t = this.t, f = this.f, s = _b.set(f.z, 0, -f.x).clone(), me = C.player.pos.clone(), it = this.dog.pos.clone(), mid = me.clone().lerp(it, .5), at = V(), o = V(); let fov = 42, roll = 0;
    if (t < B.meet + .12) { at.copy(me).add(V(0, 9, 0)).addScaledVector(f, 9); o.copy(me).addScaledVector(s, 17).addScaledVector(f, -21).setY(me.y + 5); fov = 46; }
    else if (t < B.shove) { const k = ease(B.meet, B.shove, t); at.copy(mid).setY(mid.y + 11.2); o.copy(mid).addScaledVector(s, 25 - 6 * k).addScaledVector(f, -9 + 11 * k).setY(mid.y + 6 + 2 * k); fov = 38; roll = -.05; }
    else if (t < B.kick - .1) { const k = ease(B.shove, B.kick, t); at.copy(me).setY(me.y + 11).addScaledVector(f, 3); o.copy(me).addScaledVector(s, -(24 - 5 * k)).addScaledVector(f, 14 - 6 * k).setY(me.y + 7.5); fov = 40; roll = .07; }
    else if (t < B.land) { at.copy(me).setY(me.y + 7).addScaledVector(f, 6); o.copy(this.o).addScaledVector(s, 34).addScaledVector(f, -30).setY(this.o.y + 7); fov = 50; }
    else if (t < B.rise) { const k = ease(B.land, B.rise, t); at.copy(it).setY(it.y + 9).lerp(V(me.x, me.y + 7, me.z), .5); o.copy(me).addScaledVector(s, 17 - 3 * k).addScaledVector(f, -27 + 3 * k).setY(me.y + 5.5); fov = 40; }
    else { const k = ease(B.rise, B.end, t); at.copy(me).setY(me.y + 9 + 5 * k).addScaledVector(f, 2 + 40 * ease(.6, 1, k)); const a = Math.PI * k, r = lerp(27, 30, k); o.copy(me).addScaledVector(s, -Math.sin(a) * r).addScaledVector(f, Math.cos(a) * r).setY(me.y + lerp(4, 19, k)); fov = lerp(44, C.cockpit.baseFov || 70, k); }
    const g = C.world.height(o.x, o.z) + 1.4; if (o.y < g) o.y = g;
    const q = t * 60, sh = this.shake; o.x += Math.sin(q * 1.7) * .45 * sh; o.y += Math.sin(q * 2.3 + 1) * .45 * sh; cam.position.copy(o); cam.up.copy(UP); cam.lookAt(at); cam.rotateZ(roll + Math.sin(q * 1.9) * .008 * sh);
    if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (this.flash > 0) C.cockpit.flashAt(HOT, 14 * this.flash, 0, .1, -1.2);
  }
}
const _inkOf = (m) => m.saber?.children[2]?.material.color || HOT;
