// 機甲的手感：開火後座、噴射、落地、中彈、爆炸推鏡頭；座艙和後方視角共用同一份。
// 只動鏡頭，子彈照準星走。用真實時間更新，命中停頓時鏡頭仍然在動。
// p 抬頭、y 左右甩、r 側傾（弧度）、fov 視野（度）、back 往後頂（公尺）、lag 機體加速時鏡頭慢半拍（世界座標，公尺）
export const KICK = {
  //        抬頭   左右   側傾   視野  後頂  震動
  rifle:  [.0135, .0040, .0060, -1.7, .85, .14],
  mg:     [.0026, .0018, .0016, -.35, .16, .05],
  crit:   [.0160, .0050, .0100, -2.6, 1.2, .30],
  sniper: [.0220, .0040, .0120, -3.2, 1.8, .35],
  missile:[.0050, .0060, .0060,  .5, .25, .12],
  cannon: [.0340, .0060, .0160,  5.5, 3.6, .75],
};
export const LAG = { w: 7.2, z: .82, gain: .62, side: 3.2, up: 2.2, along: 4.2, bank: .036 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
// 彈簧：給速度讓它在 1/w 秒附近頂到 amp 再彈回來
class Spring {
  constructor(w, z) { this.w = w; this.z = z; this.x = this.v = 0; }
  hit(amp) { this.v += amp * this.w * 1.85; }
  step(h, to = 0) { this.v += (this.w * this.w * (to - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; }
  zero() { this.x = this.v = 0; }
}
export class MechFeel {
  constructor(rand = Math.random) {
    this.rand = rand; this.on = true; this.t = 0; this.trauma = 0; this.side = 1;
    this.P = new Spring(20, .62); this.Y = new Spring(19, .55); this.R = new Spring(15, .5); this.F = new Spring(13, .72); this.B = new Spring(15, .7); this.K = new Spring(5.5, .8);
    this.lx = new Spring(LAG.w, LAG.z); this.ly = new Spring(LAG.w, LAG.z); this.lz = new Spring(LAG.w, LAG.z); this.vel = null;
    this.all = [this.P, this.Y, this.R, this.F, this.B, this.K, this.lx, this.ly, this.lz];
  }
  get fov() { return this.F.x; } get back() { return this.B.x; }
  get p() { return this.P.x + this._n(41, 67) * .011 * this.trauma ** 2; }
  get y() { return this.Y.x + this._n(47, 73) * .011 * this.trauma ** 2; }
  get r() { return this.R.x + this.K.x + this._n(37, 59) * .014 * this.trauma ** 2; }
  _n(a, b) { return (Math.sin(this.t * a) + Math.sin(this.t * b + 1.3) * .6) / 1.6; }
  shake(k) { if (this.on) this.trauma = Math.min(1, Math.max(this.trauma, k)); }
  // 開火：左右輪流甩，連射不會一直往同一邊飄
  fire(kind = 'rifle', s = 1) {
    if (!this.on) return; const k = KICK[kind] || KICK.rifle; this.side = -this.side; const j = this.side * (.6 + this.rand() * .8) * s;
    this.P.hit(k[0] * s); this.Y.hit(k[1] * j); this.R.hit(k[2] * j); this.F.hit(k[3] * s); this.B.hit(k[4] * s); this.shake(this.trauma * .6 + k[5] * s);
  }
  // 噴射：side／ahead＝往機體的右邊／前面多少（−1～1）
  dash(side, ahead) { if (!this.on) return; this.R.hit(-side * .040); this.Y.hit(-side * .006); this.P.hit(-ahead * .010); this.F.hit(ahead < -.3 ? -3 : 3.5); this.shake(.42); }
  // 駕駛艙的震動事件也送到這裡，後方視角才會跟著震；開火與噴射有自己的（上面），不重複算
  kick(kind, s = 1, dir = 0) {
    if (!this.on) return;
    if (kind === 'hit') { const d = dir || (this.rand() < .5 ? -1 : 1); this.R.hit(d * .024 * s); this.Y.hit(d * .010 * s); this.P.hit(-.010 * s); this.B.hit(-.7 * s); this.shake(.28 + .42 * s); }
    else if (kind === 'land') { this.P.hit(-.012 * s); this.F.hit(-1.6 * s); this.shake(.5 * s); }
  }
  // vel＝機體速度、yaw＝面向；carry＝整個世界一起往前的速度，不算進加速
  update(dt, vel, yaw, flying = false) {
    if (!(dt > 0)) return; this.t = (this.t + dt) % (TAU * 100); this.trauma = Math.max(0, this.trauma - dt * 1.7);
    if (!this.on) { for (const s of this.all) s.zero(); this.trauma = 0; this.vel = null; return; }
    const V = this.vel ||= { x: vel.x, y: vel.y, z: vel.z }; let ax = vel.x - V.x, ay = vel.y - V.y, az = vel.z - V.z; V.x = vel.x; V.y = vel.y; V.z = vel.z;
    const a = Math.hypot(ax, ay, az), lim = (a > 80 ? 80 / a : 1) / dt; ax *= lim; ay *= lim; az *= lim;   // 一格最多算 80 公尺／秒的變化，傳送或被抓走時鏡頭不會亂飛
    const sn = Math.sin(yaw), cs = Math.cos(yaw), sp = Math.hypot(vel.x, vel.z), side = -vel.x * cs + vel.z * sn;
    const bank = -clamp(side / (flying ? 90 : 46), -1, 1) * LAG.bank * (flying ? 1.5 : 1) * Math.min(1, sp / 12);
    const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.P.step(h); this.Y.step(h); this.R.step(h); this.F.step(h); this.B.step(h); this.K.step(h, bank);
      this.lx.v -= ax * LAG.gain * h; this.ly.v -= ay * LAG.gain * .6 * h; this.lz.v -= az * LAG.gain * h; this.lx.step(h); this.ly.step(h); this.lz.step(h);
    }
  }
  // 後方視角：鏡頭慢半拍的位移（世界座標），左右、前後、上下各有上限
  offset(out, yaw) {
    const sn = Math.sin(yaw), cs = Math.cos(yaw), f = clamp(this.lx.x * sn + this.lz.x * cs, -LAG.along, LAG.along), s = clamp(-this.lx.x * cs + this.lz.x * sn, -LAG.side, LAG.side);
    return out.set(sn * f - cs * s, clamp(this.ly.x, -LAG.up, LAG.up), cs * f + sn * s);
  }
  reset() { for (const s of this.all) s.zero(); this.trauma = 0; this.vel = null; }
}
// 提早按也算：動作還在冷卻時先記住，好了馬上做。hold＝記多久（秒）
export class Early {
  constructor(hold = .2) { this.hold = hold; this.t = 0; }
  want(pressed, dt) { if (pressed) this.t = this.hold; else if (this.t > 0) this.t = Math.max(0, this.t - dt); return this.t > 0; }
  done() { this.t = 0; }
}
// 瞄準輔助不跟滑鼠搶：往目標外面拉時放手，停手或往目標拉時照常吸
//   ex／ey＝目標在準星的左／上多少弧度，mx／my＝這一格準星往左／上移了多少
export function assistGrip(ex, ey, mx, my, dt) {
  const m = Math.hypot(mx, my), e = Math.hypot(ex, ey); if (!(m > 1e-5) || !(dt > 0)) return 1;
  const away = e > 1e-4 ? -(ex * mx + ey * my) / (m * e) : 0, speed = Math.min(1, m / dt / .5);
  return 1 - .88 * speed * clamp(away * 1.4 + .35, 0, 1);
}
