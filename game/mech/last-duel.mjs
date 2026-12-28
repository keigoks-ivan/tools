// 第 9 關結尾：跟黑犬拔刀單挑。先用槍打掉他一半，他把槍一丟，暴風雪裡兩把刀決勝負
//   guns＝一般頭目戰，打到一半就進下一段；swords＝看刀光擋刀，整套擋完他露出破綻，砍中三次就是最後一刀
//   鍵還是那幾個：左鍵＝擋／砍、Shift＝閃開（不扣血，但要從頭再擋）
import * as THREE from 'three';
import { blade, equipSaber } from './close-quarters.mjs';
import { POSE as BASE, blendPose, setPose } from './hound-duel.mjs';
import { Haze, smokeDome, snowStorm } from './storm-sky.mjs';

export const DUEL9 = {
  spot: [-1590, -120], face: -Math.PI / 2, cut: .5,                           // 在哪裡決鬥、你朝哪邊；槍戰打到剩幾成
  far: 27, near: 16.5, early: .3, late: .09, cool: .32, open: 1.9, dmg: 1150,  // early／late＝刀砍到之前、之後幾秒內按都算擋到；cool＝亂揮之後幾秒不能擋
  ease: { early: .05, late: .03, w: .08, max: 3 },                            // 同一輪失手越多次，時間給得越寬
  rounds: [                                                                   // w＝這一刀舉多久才砍下來
    [{ k: 'high', w: .95 }, { k: 'side', w: .82 }, { k: 'back', w: .78 }],
    [{ k: 'leap', w: 1.25 }, { k: 'side', w: .66 }, { k: 'back', w: .58 }, { k: 'high', w: .92 }],
    [{ k: 'thrust', w: 1.05 }, { k: 'side', w: .56 }, { k: 'back', w: .5 }, { k: 'side', w: .5 }, { k: 'high', w: 1.15 }],
  ],
  intro: 4.9, outro: { dash: 1.2, meet: 1.72, fall: 3.3, turn: 4.9, talk: 5.2, mercy: 7, off: 7.7, leave: 8.3, end: 10.4 },
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, UP = V(0, 1, 0);
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rr = (a, b) => a + Math.random() * (b - a);
const _a = V(), _b = V(), _c = V(), CLASH = new THREE.Color(1.6, 1.1, .8), INK = new THREE.Color(1.1, 4.4, 9), RED = new THREE.Color(9, .9, .5);

const P9 = {
  ...BASE,
  guard: { torso: [.14, -.3, 0], head: -.05, L: [-1.05, -.35, .1, -.95], R: [.1, 0, -.35, -.6], hipL: -.5, kneeL: .7, hipR: .42, kneeR: .5, sit: -1.1, wrist: [.55, -.1] },
  calm: { torso: [.02, 0, 0], head: .02, L: [-.12, 0, .2, -.2], R: [-.05, 0, -.2, -.2], hipL: -.1, kneeL: .14, hipR: .1, kneeR: .14, sit: -.1 },
  highA: { torso: [-.22, -.25, 0], head: .1, L: [-2.75, -.25, .1, -.85], R: [.3, 0, -.4, -.8], hipL: -.35, kneeL: .6, hipR: .4, kneeR: .6, sit: -.8 },
  highB: { torso: [.6, .2, 0], L: [-.75, .15, 0, -.1], R: [.6, 0, -.5, -.6], hipL: -.95, kneeL: .95, hipR: .7, kneeR: .4, sit: -2 },
  sideA: BASE.coil, sideB: BASE.slash,
  backA: { torso: [.22, .95, .05], L: [-1.35, 1.05, .1, -1.35], R: [.4, 0, -.5, -.6], hipL: -.6, kneeL: .8, hipR: .5, kneeR: .5, sit: -1.4 },
  backB: { torso: [.3, -.75, 0], L: [-1.4, -.75, .55, -.1], R: [.5, 0, -.6, -.5], hipL: -.8, kneeL: .85, hipR: .65, kneeR: .4, sit: -1.7 },
  thrustA: { torso: [.2, -.75, 0], L: [-.75, -.2, .25, -2], R: [-.6, 0, -.3, -.6], hipL: -.7, kneeL: 1, hipR: .5, kneeR: .8, sit: -2, wrist: [.4, 0] },
  thrustB: { torso: [.5, .55, 0], L: [-1.62, .1, 0, 0], R: [.7, 0, -.4, -.4], hipL: -1.1, kneeL: 1, hipR: .8, kneeR: .3, sit: -2.2 },
  reel: { torso: [-.4, .5, .2], head: -.3, L: [-.3, .5, 1.25, -.5], R: [-.6, 0, -1, -.6], hipL: .1, kneeL: .5, hipR: -.35, kneeR: .8, sit: -1 },
  hurt: { torso: [.6, -.4, -.2], head: .35, L: [.4, 0, .6, -.5], R: [-.9, .3, -.2, -1.2], hipL: -.9, kneeL: 1.2, hipR: .3, kneeR: 1.1, sit: -2.8 },
  ready: { torso: [.32, -.6, 0], head: -.15, L: [.35, -.2, .3, -.35], R: [-.5, 0, -.3, -.8], hipL: -.9, kneeL: 1.1, hipR: .55, kneeR: .7, sit: -2.4 },
  pass: { torso: [.45, .8, 0], L: [-1.1, .9, .8, -.1], R: [.6, 0, -.5, -.5], hipL: -1.1, kneeL: 1.2, hipR: .75, kneeR: .5, sit: -2.8 },
  point: { torso: [.02, .3, 0], head: .08, L: [-1.42, .1, 0, -.04], R: [.05, 0, -.2, -.3], hipL: -.2, kneeL: .25, hipR: .15, kneeR: .2, sit: -.2, wrist: [1.45, 0] },
};
P9.leapA = P9.highA; P9.leapB = P9.highB;

// 這一下算不算擋到：left＝離砍中還有幾秒（負的＝已經砍到）
export function parries(left, fails = 0, K = DUEL9) { const n = Math.min(fails, K.ease.max); return left <= K.early + K.ease.early * n && left >= -(K.late + K.ease.late * n); }
// 同一輪失手之後放慢多少
export function windup(cut, fails = 0, K = DUEL9) { return cut.w * (1 + K.ease.w * Math.min(fails, K.ease.max)); }

function glintMesh() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, s: { value: 1 } },
    vertexShader: 'varying vec2 q;uniform float s;void main(){q=position.xy*2.;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);v.xy+=position.xy*s;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying vec2 q;uniform float k;void main(){vec2 a=abs(q);float d=length(q),c=exp(-d*d*26.),x=exp(-a.y*46.)*smoothstep(1.,.0,a.x)+exp(-a.x*46.)*smoothstep(.7,.0,a.y);gl_FragColor=vec4((vec3(7.,6.2,5.6)*c+vec3(5.,1.7,1.)*x)*k,1.);}' });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); o.frustumCulled = false; o.renderOrder = 9; o.visible = false; o.userData.noAO = true; return o;
}

export class LastDuel {
  constructor(enc) { this.enc = enc; this.C = enc.C; this.film = true; this.on = false; this.live = false; this.done = false; this.phase = null; this.t = 0; this.fired = new Set(); this.n = 0; this.fails = 0; this.gauges = []; this.waypoints = []; this.th = 0; this.shake = 0; this.flash = 0; this.sw = 9; this.side = 1; this.cool = 0; }
  get score() { return this.phase ? 'oath' : null; }
  get objective() { return { title: this.st === 'open' ? '砍！　左鍵' : '刀光一閃，按左鍵擋', hint: '' }; }
  once(k, t, fn) { if (this.t >= t && !this.fired.has(k)) { this.fired.add(k); fn(); } }

  // 回傳 true＝這一區過了；undefined＝照一般頭目戰
  update(dt, c) {
    if (c.hound === 'guns') return this.guns();
    if (this.done) return true; if (!this.phase) this.begin(); this.t += dt; this.weather(dt); this.shake = Math.max(0, this.shake - dt * 2.4); this.flash = Math.max(0, this.flash - dt * 3);
    if (this.phase === 'intro') this.intro(dt); else if (this.phase === 'duel') this.fight(dt); else this.outro(dt);
    return this.done;
  }
  guns() {
    const C = this.C, e = this.enc.bossE; if (!e || e.dead || e.dropping) return undefined; e.retreatAP ||= e.apMax * DUEL9.cut; if (e.ap > e.retreatAP + 1 || e.shiftT > 0) return undefined;
    this.dog = e; e.script = () => true; for (const o of C.enemies) if (o !== e && !o.dead) o.vehicle ? C.damageEnemy(o, 1e6, 0, o.pos.clone(), UP, true) : C.flee(o); this.enc.queue.length = 0; return true;
  }
  begin() {
    const C = this.C, p = C.player, h = C.hero; this.phase = 'intro'; this.on = true; this.t = 0; this.enc.state = 'fight'; this.enc.queue.length = 0;
    C.cq.exec && C.cq.finish(); C.killcam?.end(); C.stopShield(); C.cannon.phase = null; C.lockTarget = null; C.slowmo = 0; C.od.active = false; p.odT = 0; C.msl.locks = []; C.msl.locking = false; for (const M of C.missiles) C.fx.missileEnd(M.h); C.missiles.length = 0;
    const [x, z] = DUEL9.spot; this.O = V(x, C.world.height(x, z), z); let e = this.dog;
    if (!e) { e = this.dog = C.spawn('ace', 0, 1, { x: x - 20, z, tx: x - 20, tz: z, ground: true }); e.bossName = '黑犬'; e.apMax = e.ap *= 3; }
    C.duel.endSlam?.(e); Object.assign(e, { lunge: 0, charge: 0, volley: 0, burst: 0, shots: 0, stagT: 0, stag: 0, openT: 0, overT: 0, shiftT: 0, warn: 0, airborne: false, dropping: false, los: true, retreatAP: 0 }); e.m.swing = 0; e.script = () => true;
    for (const k of ['head', 'arm', 'legs', 'back']) if (e.hull?.[k]?.broken && k !== 'head') C.wreck.restore(e, k);
    equipSaber(h, INK); equipSaber(e.m, RED); h.bladeOut = true; h._sit = undefined; e.m._sit = undefined; p.ap = Math.max(p.ap, p.apMax * .8); p.act = null; p.flying = false; this.P = { ...P9.calm }; this.gap = 52;
    const r = this.root = new THREE.Group(); r.name = '決鬥'; const dome = smokeDome({ dark: [.018, .024, .036], lit: [.1, .125, .165], glow: [.62, .11, .035], cover: .56 }); dome.position.copy(this.O); dome.material.uniforms.b.value.set(-1, 0); this.sky = new Haze(C.scene, dome, [.1, .11, .15], .9, 6, C.world, .45, [1, .58, .4]); this.snow = snowStorm(); this.glint = glintMesh(); r.add(dome, this.snow, this.glint); C.scene.add(r); this.sky.set(0);
    this.C.blade = { on: true, duel: true, update: (d, i) => this.hands(d, i), dispose() {} };
  }
  dispose() { this.C.hero.saber?.scale.setScalar(1); this.sky?.dispose(); this.sky = null; for (const o of [this.snow, this.glint]) { o?.geometry.dispose(); o?.material.dispose(); } this.root?.removeFromParent(); this.root = null; if (this.C.blade?.duel) { this.C.blade = null; this.C.hero.bladeOut = false; this.C.cq.view = null; this.C.cq.cabBlade(false); } delete this.C.hero._sit; }
  skip() { if (this.phase === 'intro' && this.t > .4) this.t = Math.max(this.t, DUEL9.intro - .1); else if (this.phase === 'outro' && this.t > DUEL9.outro.turn) this.t = Math.max(this.t, DUEL9.outro.leave); }
  pilot(dt, inp) { return Object.assign({}, inp, { lookX: 0, lookY: 0, mx: 0, my: 0, fire: false, lockHold: false, lockRelease: false, qb: false, boost: false, jump: false, hover: false, flight: false, descend: false, cannon: false, od: false, shield: false, reload: false, hardLock: false, view: false }); }
  weather(dt) { const u = this.C.camera?.position || this.C.player.pos; this.snow.material.uniforms.t.value += dt; this.snow.material.uniforms.at.value.copy(u); const D = this.sky.dome.material.uniforms; D.t.value += dt * 2.2; const k = this.phase === 'intro' ? ease(1.2, 4.4, this.t) : 1; this.sky.set(k); this.snow.material.uniforms.k.value = .25 + .75 * k; this.sky.dome.position.copy(this.C.player.pos); }

  // 兩台面對面：gap＝距離、th＝繞了幾度
  axis() { const a = DUEL9.face + this.th; this.f = (this.f || V()).set(Math.sin(a), 0, Math.cos(a)); this.s = (this.s || V()).set(this.f.z, 0, -this.f.x); return a; }
  put(me, it, y = 0, up = 0) {
    const C = this.C, p = C.player, e = this.dog, w = C.world, a = this.axis(), x = this.O.x + this.f.x * me, z = this.O.z + this.f.z * me, ex = this.O.x + this.f.x * it, ez = this.O.z + this.f.z * it;
    p.pos.set(x, w.height(x, z) + up, z); p.vel.set(0, 0, 0); p.dashT = 0; p.grounded = up < .5; p.flying = false; p.en = 100; p.overheat = 0; e.pos.set(ex, w.height(ex, ez) + y, ez); e.vel.set(0, 0, 0); e.grounded = y < .5; e.face = a + Math.PI; return a;
  }
  dogPose(dt, name, rate, thrust = .15) {
    const e = this.dog; this.P = blendPose(this.P, P9[name], 1 - Math.exp(-rate * dt)); e.m.animate(dt, { vel: _a.set(0, 0, 0), grounded: e.grounded, clearance: 0, boost: thrust > .6 ? 1 : 0, torsoYaw: e.face, pitch: 0, thrust, aim: null, lean: 0, groundAt: e.groundAt });
    setPose(e.m, this.P); if (e.m.saber) { e.m.saber.visible = !this.sheath; e.m.saber.scale.set(.75, 1, .75); }
  }

  // ---- 開場
  intro(dt) {
    const C = this.C, t = this.t, e = this.dog; this.gap = lerp(52, 40, ease(2.7, DUEL9.intro, t)); const a = this.put(-this.gap / 2, this.gap / 2); C.player.yaw = a; C.player.pitch = 0; C.cq.safeT = Math.max(C.cq.safeT, .5); this.sheath = t < 1.35;
    this.once('talk', .35, () => C.lines([['黑犬（獵犬軍團）', '兩隻手。好，拔刀。', true]], true)); this.once('dog', 1.35, () => { C.audio.saberOn(); C.cockpit.kick?.('step', .4); }); this.once('me', 2.05, () => C.audio.saberOn()); this.once('storm', 2.7, () => C.audio.quickBoost());
    this.dogPose(dt, t < 1.2 ? 'calm' : t < 2.7 ? 'look' : 'guard', 7);
    if (t >= DUEL9.intro) { this.phase = 'duel'; this.on = false; this.live = true; this.fired.clear(); C.boss = e; this.go('wait', .7); }
  }

  // ---- 決鬥
  go(st, T = 0) { this.st = st; this.u = 0; this.T = T; this.told = false; if (st === 'cut') { this.cutNo ??= 0; const q = DUEL9.rounds[Math.min(this.n, 2)][this.cutNo]; this.q = q; this.w = windup(q, this.fails); this.hit = false; this.ok = false; this.g0 = this.gap; } }
  hands(dt, inp) {   // 按鍵：只認「按下去」那一下
    const C = this.C, f = !!(inp.fire || inp.lockHold || inp.shield), press = f && !this.held; this.held = f; C.rifle.ammo = C.rifle.mag; C.rifle.reload = -1; this.cool = Math.max(0, this.cool - dt); this.sw += dt; this.view();
    if (!this.live) return; if (inp.qb && !this.qb0) this.dodge(); this.qb0 = !!inp.qb; if (!press) return; if (this.cool > 0) { this.cool = DUEL9.cool; return; }   // 一直亂按就一直擋不到
    if (this.st === 'open') { this.swing(); C.cockpit.kick('qb', 1); C.cockpit.fovKick = 8; C.audio.quickBoost(); this.go('strike'); return; }
    this.swing(); if (this.st === 'cut' && !this.ok && parries(this.w - this.u, this.fails)) this.ok = true; else if (this.st !== 'strike') this.cool = DUEL9.cool;
  }
  swing() { this.side = -this.side; this.C.hero.swingSide = this.side; this.sw = 0; this.C.audio.saberSwing(); }
  view() { const C = this.C, h = C.hero, t = this.sw, cut = t < .34; if (h.saber && !this.on) h.saber.scale.set(.6, 1, .6); if (!this.on) { h.swing = t < .1 ? .7 - .16 * t / .1 : t < .4 ? .54 * (1 - (t - .1) / .3) : 0; if (t < .12 && !h.firstPerson) { const [a, b] = blade(h); C.fx.saberArc(a, b, INK); } } C.cq.view = this.on ? null : { phase: cut ? 'cut' : 'idle', t: cut ? .02 + t * 1.5 : this.t, side: this.side }; C.cq.cabBlade(!this.on); }
  dodge() { if (this.st !== 'cut' || this.u < this.w - .6 || this.hit) return; this.slip = (Math.random() < .5 ? 1 : -1) * .55; this.cutNo = 0; this.gap = Math.max(this.gap, 22); this.go('wait', .75); this.C.audio.quickBoost(); this.C.cockpit.kick('qb', .8); }

  fight(dt) {
    const C = this.C, p = C.player, e = this.dog, K = DUEL9; this.u += dt; C.cq.safeT = 0; let y = 0, want = K.far, rate = 4, pose = 'guard', pr = 8, thrust = .2; this.glint.visible = false;
    this.th += (this.slip || 0) * dt * 2.6; this.slip = (this.slip || 0) * Math.exp(-dt * 3.2); if (this.st === 'wait') this.th += dt * .1 * (this.n % 2 ? -1 : 1);
    if (this.st === 'wait') { if (this.u >= this.T) { this.cutNo = 0; this.go('cut'); } }
    else if (this.st === 'cut') {
      const q = this.q, w = this.w, left = w - this.u, first = this.cutNo === 0, rush = first ? .46 : .3; pose = q.k + (left < .1 ? 'B' : 'A'); pr = left < .1 ? 34 : first ? 8 : 15; want = left < rush ? K.near : first ? q.k === 'thrust' ? 46 : q.k === 'leap' ? 42 : K.far : Math.max(this.gap, 19); rate = left < rush ? 11 : 6; thrust = left < rush ? 1 : .2;
      if (q.k === 'leap') y = 26 * Math.sin(Math.PI * clamp((this.u - .3) / (w - .3), 0, 1)) ** .8;
      const g = clamp(1 - Math.abs(left - .16) / .24, 0, 1); if (g > 0 && !this.ok) { this.glint.visible = true; const [h0, b] = blade(e.m), cam = C.camera; this.glint.position.copy(h0).lerp(b, .55);
        if (cam?.projectionMatrix) { _a.copy(this.glint.position).project(cam); _a.x = clamp(_a.x, -.5, .5); _a.y = clamp(_a.y, -.35, .52); if (_a.z < 1) this.glint.position.copy(_a.unproject(cam)); }   // 刀舉到畫面外時，光還是看得到
        this.glint.material.uniforms.k.value = g; this.glint.material.uniforms.s.value = 7 + 6 * g; }
      if (left < .4 && !this.told) { this.told = true; C.audio.lockTick?.(); } if (left < .16 && !this.sung) { this.sung = true; C.audio.saberSwing(); }
      if (left < .1 && left > -.05) { const [a, b] = blade(e.m); C.fx.saberArc(a, b, RED); }
      if (this.ok && left <= .02) this.parry(); else if (left < -(K.late + K.ease.late * Math.min(this.fails, K.ease.max))) this.struck();
    } else if (this.st === 'bounce') { pose = 'reel'; pr = 20; want = 20; if (this.u > .13) this.go('cut'); }
    else if (this.st === 'open') { pose = 'reel'; pr = 10; want = 19; if ((this.sp = (this.sp || 0) - dt) < 0) { this.sp = .12; C.fx.impact(e.chest(V()), _c.set(rr(-1, 1), .7, rr(-1, 1)).normalize(), 'armor'); } if (this.u > K.open) this.go('wait', .6); }
    else if (this.st === 'strike') { want = this.u < .1 ? 13 : this.u < .3 ? 24 : 40; rate = this.u < .1 ? 30 : 7; pose = this.u < .1 ? 'reel' : 'hurt'; pr = 16; thrust = this.u > .5 ? .8 : .1; if (this.u > .1 && !this.hit) this.wound(); if (this.u > .1 && this.u < .8) C.fx.dust(_a.copy(e.pos), 1.5); if (this.u > 1.5) { if (this.n >= 3) { this.finale(); return; } this.go('wait', .7); } }
    else if (this.st === 'hurt') { want = 32; rate = 9; pose = 'look'; if (this.u > .9) this.go('wait', .5); }
    if (this.st !== 'cut') this.sung = false;
    this.gap += (want - this.gap) * (1 - Math.exp(-rate * dt)); const a = this.put(-this.gap / 2, this.gap / 2, y); this.dogPose(dt, pose, pr, thrust);
    const c = e.chest(_a).sub(C.eye || p.pos), k = 1 - Math.exp(-12 * dt); p.yaw += wrap(a - p.yaw) * k; p.pitch += (clamp(Math.atan2(c.y, Math.max(9, Math.hypot(c.x, c.z))), -.25, .6) - p.pitch) * k; p.act = { lock: true, coil: .3, lean: .1 };
    const ap = e.apMax * Math.max(.02, (3 - this.n) / 3); e.ap += (ap - e.ap) * (1 - Math.exp(-6 * dt)); C.boss = e; C.lockTarget = null; C.soft = null;
  }
  sparks(k) {
    const C = this.C, e = this.dog, q = _b.copy(C.player.pos).lerp(e.pos, .52).setY(C.player.pos.y + 11.5).clone(); for (let i = 0; i < 9 * k; i++) C.fx.impact(q, _c.set(rr(-1, 1), rr(-.1, 1), rr(-1, 1)).normalize(), 'armor'); C.cockpit.flashAt(CLASH, 16 * k, 0, .1, -1.2); return q;
  }
  parry() {
    const C = this.C, q = this.sparks(1); C.audio.impact(q, 'saber'); C.audio.impact(q, 'armor'); C.audio.explosion(q, .7); C.hitstop = .1; C.cq.jolt(.85, this.side); C.cockpit.fovKick = -6; this.shake = .8; C.heat?.add?.('guard'); C.world.stomp?.(C.player.pos.x, C.player.pos.z, 10, 0, 0); C.fx.dust(_a.copy(C.player.pos), 1.6);
    if (++this.cutNo >= DUEL9.rounds[Math.min(this.n, 2)].length) { this.cutNo = 0; this.go('open'); C.slowmo = Math.max(C.slowmo, .3); C.audio.explosion(q, 1.3); C.hitstop = .16; C.callout = { text: '破綻', sub: '', color: 'cy', t: 1.1, T: 1.1 }; } else this.go('bounce');
  }
  struck() {
    const C = this.C, p = C.player; this.fails++; this.cutNo = 0; C.hurt(DUEL9.dmg, this.dog.pos.clone(), 'shell'); const q = this.sparks(.6); C.audio.impact(q, 'saber'); C.audio.explosion(q, 1.1); C.hitstop = .09; C.cockpit.kick('land', 1.5); C.cq.jolt(1.1, -this.side); this.shake = 1.3; this.go('hurt');
  }
  wound() {
    const C = this.C, e = this.dog, p = C.player, at = e.chest(V()); this.hit = true; this.n++; this.fails = 0; p.ap = Math.min(p.apMax, p.ap + p.apMax * .12); this.sparks(1); C.fx.explosion(at.clone().addScaledVector(this.f, -3), 1.5); for (let i = -3; i <= 3; i++) C.fx.impact(_a.set(at.x + this.s.x * i * 1.2, at.y + i * 1.1, at.z + this.s.z * i * 1.2).clone(), _c.set(-this.f.x, .4, -this.f.z).normalize(), 'armor');
    C.audio.impact(at, 'saber'); C.audio.explosion(at, 1.8); C.hitstop = .15; C.slowmo = Math.max(C.slowmo, .7); C.cq.jolt(1.3, this.side); C.cockpit.fovKick = -12; C.critMark = 1; this.shake = 1.4; C.stats.score += 1500; e.m.impact?.(1.4);
  }

  // ---- 最後一刀：交錯、倒下、不殺他
  finale() { const C = this.C; this.phase = 'outro'; this.on = true; this.live = false; this.t = 0; this.fired.clear(); this.th = 0; this.glint.visible = false; C.boss = null; C.lockTarget = null; C.slowmo = 0; C.cq.safeT = 9; C.stopShield(); C.player.act = null; C.player.pitch = 0; this.sheath = false; C.cq.view = null; C.cq.cabBlade(false); C.hero.swing = 0; }
  outro(dt) {
    const C = this.C, p = C.player, e = this.dog, B = DUEL9.outro, t = this.t, k = ease(B.dash, B.dash + 1, t) ** .8; C.cq.safeT = 1;
    if (t < B.turn) {
      const x = lerp(-36, 30, k) + 6 * ease(B.dash + .9, B.fall, t), a = this.put(x, -x); p.yaw = a;
      this.once('dash', B.dash, () => { C.audio.quickBoost(); C.fx.dust(p.pos.clone(), 4); C.fx.dust(e.pos.clone(), 4); });
      this.once('meet', B.meet, () => { C.hitstop = .16; C.slowmo = 1.3; this.flash = 1; this.shake = 1; const q = this.sparks(1.4); C.audio.saberSwing(); C.audio.impact(q, 'saber'); C.audio.explosion(q, 1.4); });
      if (t > B.dash && t < B.dash + 1.6) { C.fx.dust(_a.copy(p.pos), 1.6); C.fx.dust(_b.copy(e.pos), 1.6); }
      this.once('fall', B.fall, () => { const s = e.m.bones.shoulderL.getWorldPosition(V()); C.fx.explosion(s, .9); C.audio.explosion(s, 1.4); C.audio.impact(s, 'armor'); C.wreck.drop(e, e.m.bones.shoulderL); this.sheath = true; for (const o of e.m.glows || []) { let q = o; while (q && q !== e.m.bones.back) q = q.parent; if (q) o.visible = false; } C.audio.saberOff(); this.shake = .8; });
      this.once('knee', B.fall + .45, () => { C.fx.dust(e.pos.clone(), 3); C.audio.land?.(1.3); this.shake = .7; });
      this.dogPose(dt, t < B.dash ? 'ready' : t < B.fall - .1 ? 'pass' : 'kneel', t < B.meet + .1 ? 16 : 7, t > B.dash && t < B.meet + .3 ? 1 : .1);
    } else {   // 站到他面前，刀尖指著他
      const go = ease(B.leave, B.end, t), a = this.put(-34 - 17 - 90 * go * go, -34, 0, 34 * go * go); p.yaw = a + Math.PI * ease(B.leave - .5, B.leave + .2, t); if (go > 0) { p.flying = true; p.grounded = false; } e.face = a + Math.PI;
      this.once('talk', B.talk, () => C.lines([['黑犬（獵犬軍團）', '……動手。', true]], true)); this.once('mercy', B.mercy, () => C.lines([['零號', '手修好，再來。', true]], true)); this.once('off', B.off, () => C.audio.saberOff()); this.once('leave', B.leave, () => { C.audio.quickBoost(); C.fx.dust(p.pos.clone(), 5); });
      this.dogPose(dt, 'kneel', 8, 0); if ((this.sp = (this.sp || 0) - dt) < 0) { this.sp = rr(.1, .5); const s = e.m.bones.shoulderL.getWorldPosition(V()); C.fx.impact(s, _c.set(rr(-1, 1), .8, rr(-1, 1)).normalize(), 'armor'); C.fx.trail(s); }
    }
    if (t >= B.end) this.done = true;
  }
  linger(dt) { this.t += dt; this.weather(dt); this.dogPose(dt, 'kneel', 8, 0); }

  hold() {   // 戲裡自機的姿勢：主迴圈算完動作之後才蓋上去
    const h = this.C.hero, t = this.t, B = DUEL9.outro; let P, lit = true;
    if (this.phase === 'intro') { P = blendPose(P9.calm, P9.guard, ease(2, 2.7, t)); lit = t > 2.05; }
    else if (t < B.turn) { P = blendPose(P9.ready, P9.pass, ease(B.meet - .12, B.meet + .06, t)); P = blendPose(P, P9.stand, ease(B.fall - .3, B.fall + .6, t)); }
    else { P = blendPose(P9.point, P9.calm, ease(B.off - .1, B.off + .5, t)); lit = t < B.off; if (t > B.leave) P = null; }
    if (P) setPose(h, P); if (h.saber) { h.saber.visible = lit; h.saber.scale.set(.75, 1, .75); }
    if (this.phase === 'outro' && Math.abs(t - B.meet) < .14) { const [a, b] = blade(h), [c, d] = blade(this.dog.m); this.C.fx.saberArc(a, b, INK); this.C.fx.saberArc(c, d, RED); }
  }
  camera(cam) {
    this.hold(); const C = this.C, t = this.t, f = this.f, s = this.s, me = C.player.pos.clone(), it = this.dog.pos.clone(), O = this.O, o = V(), at = V(), B = DUEL9.outro; let fov = 40, roll = 0;
    if (this.phase === 'intro') {
      if (t < 1.75) { const k = t / 1.75; o.copy(it).addScaledVector(f, -21 + 3 * k).addScaledVector(s, 8).setY(it.y + 3); at.copy(it).setY(it.y + 11); fov = 42; roll = .04; }
      else if (t < 2.75) { const k = t - 1.75; o.copy(me).addScaledVector(f, 21 - 3 * k).addScaledVector(s, 9).setY(me.y + 3.4); at.copy(me).setY(me.y + 11); fov = 42; roll = -.04; }
      else { const k = ease(2.75, DUEL9.intro, t); o.copy(O).addScaledVector(s, 66 - 14 * k).addScaledVector(f, -6 + 6 * k).setY(O.y + 5); at.copy(O).setY(O.y + 11); fov = 42; }
    } else if (t < B.meet + .7) { const k = ease(0, B.meet, t); o.copy(O).addScaledVector(s, 72 - 28 * k).setY(O.y + 4); at.copy(O).setY(O.y + 10); fov = 46 - 8 * k; }
    else if (t < B.turn) { const k = ease(B.meet + .7, B.turn, t); o.copy(it).addScaledVector(f, -20 - 2 * k).addScaledVector(s, 9).setY(it.y + 4.2); at.copy(it).addScaledVector(f, 14).setY(it.y + 8.5); fov = 44; roll = .03; }   // 黑犬在前、蒼焰背對著站在遠處
    else if (t < B.mercy - .15) { const k = ease(B.turn, B.mercy, t); o.copy(me).addScaledVector(f, -15).addScaledVector(s, -11 + 2 * k).setY(me.y + 14); at.copy(it).setY(it.y + 7.5); fov = 44; }
    else if (t < B.leave - .1) { const k = ease(B.mercy, B.leave, t); o.copy(it).addScaledVector(f, 9 + 2 * k).addScaledVector(s, 17).setY(it.y + 6); at.copy(it).addScaledVector(f, -12).setY(it.y + 9.5); fov = 48; }
    else { const k = ease(B.leave, B.end + 1.5, t); o.copy(it).addScaledVector(f, 26 + 7 * k).addScaledVector(s, 11).setY(it.y + 5 + 3 * k); at.copy(it).addScaledVector(f, -30).setY(it.y + 11 + 5 * k); fov = 48; }
    const g = C.world.height(o.x, o.z) + 1.4; if (o.y < g) o.y = g; const q = t * 60, h = this.shake * .4; o.x += Math.sin(q * 1.7) * h; o.y += Math.sin(q * 2.3 + 1) * h; cam.position.copy(o); cam.up.copy(UP); cam.lookAt(at); cam.rotateZ(roll + Math.sin(q * 1.9) * .01 * h);
    if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); } if (this.flash > 0) C.cockpit.flashAt(CLASH, 20 * this.flash, 0, .1, -1.2);
  }
}
