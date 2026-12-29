// 步行的鏡頭手感：後座（每把槍不同）、落地下沉、平滑震動、開槍瞬間的視野脈衝。只動鏡頭，不改傷害與散布。
export const RECOIL = {
  rifle: { up: .62, side: .10, roll: .010, fov: 2.6, shake: .16 },
  pistol: { up: .19, side: .045, roll: .004, fov: .9, shake: .03 },
  smg: { up: .125, side: .055, roll: .003, fov: .5, shake: .02 },
};
const SCOPED = { up: .44, side: .07 }, STEP = 1 / 240;
export class GunFeel {
  constructor() { this.reset(); }
  reset() { this.p = this.pv = this.y = this.yv = this.dip = this.dv = this.roll = this.fov = this.shake = this.t = 0; this.side = 1; this.run = 0; this.idle = 9; }
  fire(kind, scoped = false, ads = 0) {
    const R = RECOIL[kind] || RECOIL.smg, S = scoped ? SCOPED : R, k = scoped ? 1 : 1 - ads * .25;
    // 連射先往上、再左右擺，停一下就重來：壓得住、也看得出節奏
    this.run = this.idle > .28 ? 0 : this.run + 1; this.idle = 0; this.side = Math.sin(this.run * .9 + .7);
    this.pv += S.up * k * (this.run > 5 ? .72 : 1); this.yv += S.side * k * this.side; this.roll += R.roll * this.side * (scoped ? .4 : 1);
    this.scoped = scoped; this.fov += scoped ? .7 : R.fov * k; this.shake = Math.min(1.5, this.shake + R.shake * (scoped ? .3 : 1));
  }
  land(k) { this.dv -= 1.15 * Math.min(1.4, k); }
  jolt(k) { this.shake = Math.min(1.5, this.shake + k); }
  // 回傳 climb＝這一幀留在準心上的上揚量（其餘會自己回來）
  update(dt) {
    this.t += dt; this.idle += dt; let climb = 0; const n = Math.max(1, Math.ceil(dt / STEP)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.pv = (this.pv - this.p * 95 * h) * Math.exp(-15 * h); this.p += this.pv * h; if (!this.scoped) climb += Math.max(0, this.pv) * h * .22;
      this.yv = (this.yv - this.y * 95 * h) * Math.exp(-15 * h); this.y += this.yv * h;
      this.dv = (this.dv - this.dip * 190 * h) * Math.exp(-15 * h); this.dip += this.dv * h;
    }
    this.roll *= Math.exp(-11 * dt); this.fov *= Math.exp(-13 * dt); this.shake *= Math.exp(-5 * dt);
    return climb;
  }
  // 三條不同頻率的波疊起來：連續、不會每格亂跳，高幀率也一樣
  noise(i) { const t = this.t * 6.283; return (Math.sin(t * (9.1 + i * 1.7) + i * 2.1) * .5 + Math.sin(t * (14.3 - i * 1.3) + i * 4.7) * .32 + Math.sin(t * (22.7 + i * 2.3) + i) * .18) * this.shake * .0125; }
}
