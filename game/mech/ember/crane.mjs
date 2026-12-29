// 開吊車：WASD 移動、按住左鍵＝磁鐵衝下去吸住東西，放開＝丟出去。只有數字與規則，不碰畫面，測試可以直接跑
export const CRANE = { speed: 11.5, accel: 20, high: 7.4, drop: 26, lift: 13, grab: 2.5, assist: 3.4, fall: 11, g: 22, swing: 5.2, damp: 1.5, floor: .55 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Crane {
  // bounds：{x, z0, z1}；api：loads()、floor(x,z)、onGrab、onDrop、onSlam
  constructor(bounds, api) { this.b = bounds; this.api = api; this.reset(0, (bounds.z0 + bounds.z1) / 2); }
  reset(x, z) { this.x = x; this.z = z; this.vx = this.vz = 0; this.ox = this.oz = this.sx = this.sz = 0; this.y = CRANE.high; this.vy = 0; this.held = null; this.down = false; this.want = false; this.slack = 0; this.aim = null; return this; }
  get hook() { return { x: this.x + this.ox, y: this.y, z: this.z + this.oz }; }
  // 磁鐵底下最近、吸得到的東西
  nearest(r = CRANE.grab) { let best = null, bd = r; const h = this.hook; for (const l of this.api.loads()) { if (l.gone || l.air || l === this.held) continue; const d = Math.hypot(l.p.x - h.x, l.p.z - h.z) - l.r * .45; if (d < bd) { bd = d; best = l; } } return best; }
  update(dt, c) {
    const L = 17 - this.y + 2, heavy = this.held ? 1 / (1 + this.held.mass * .12) : 1, tx = c.x * CRANE.speed * heavy, tz = c.z * CRANE.speed * heavy, k = 1 - Math.exp(-dt * 3.4), wx = this.vx, wz = this.vz;
    this.vx += (tx - wx) * k; this.vz += (tz - wz) * k; let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
    // 往下抓的時候自動對準目標，不用瞄到剛剛好
    const t = this.down && !this.held ? (this.aim ||= this.nearest(CRANE.grab + 1)) : null; if (t && !t.gone) { nx += (t.p.x - this.ox - nx) * (1 - Math.exp(-dt * 9)); nz += (t.p.z - this.oz - nz) * (1 - Math.exp(-dt * 9)); }
    const cx = clamp(nx, -this.b.x, this.b.x), cz = clamp(nz, this.b.z0, this.b.z1); if (cx !== nx) this.vx = 0; if (cz !== nz) this.vz = 0; this.x = cx; this.z = cz; const ax = this.vx - wx, az = this.vz - wz;   // 撞到軌道盡頭要用真正的加速度，不然一直推著牆，磁鐵會歪在一邊
    // 鋼索晃動：吊臂加速，重物往後甩
    const w = CRANE.g * .5 / L; this.sx += (-w * this.ox - CRANE.damp * this.sx * .5) * dt - ax * .55; this.sz += (-w * this.oz - CRANE.damp * this.sz * .5) * dt - az * .55; this.ox += this.sx * dt; this.oz += this.sz * dt; const o = Math.hypot(this.ox, this.oz); if (o > CRANE.swing) { this.ox *= CRANE.swing / o; this.oz *= CRANE.swing / o; }
    if (c.hold && !this.want) { this.want = true; if (!this.held) { this.down = true; this.aim = null; } }
    if (!c.hold && this.want) { this.want = false; this.down = false; if (this.held) this.release(); }
    const h = this.hook;
    if (this.down && !this.held) {
      const floor = this.api.floor(h.x, h.z), tgt = this.aim && !this.aim.gone ? this.aim : null, low = tgt ? tgt.p.y + tgt.h + .12 : floor + CRANE.floor; this.vy = Math.max(-CRANE.drop, this.vy - 90 * dt); this.y += this.vy * dt;
      if (this.y <= low) { this.y = low; const hit = -this.vy; this.vy = 0; this.down = false; this.api.onSlam?.(h.x, low, h.z, hit); if (tgt && Math.hypot(tgt.p.x - h.x, tgt.p.z - h.z) < tgt.r + 1.6) { this.held = tgt; this.sx *= .3; this.sz *= .3; this.api.onGrab?.(tgt); } }
    } else { const top = CRANE.high + (this.held ? this.held.h * .5 : 0); this.vy = clamp((top - this.y) * 6, -CRANE.lift, CRANE.lift); this.y = Math.min(top, this.y + this.vy * dt); }
    if (this.held) { const q = this.hook; this.held.p.x = q.x; this.held.p.z = q.z; this.held.p.y = q.y - this.held.h - .08; }
  }
  release() { const l = this.held; this.held = null; if (!l) return; l.air = true; l.v = { x: this.vx + this.sx, y: Math.min(0, this.vy) - CRANE.fall, z: this.vz + this.sz }; this.api.onDrop?.(l); }
}
// 丟下去的東西：往最近的敵人偏一點；回傳要偏的水平速度
export function homing(p, v, foes, time, reach = CRANE.assist) {
  const ax = p.x + v.x * time, az = p.z + v.z * time; let best = null, bd = reach; for (const e of foes) { const d = Math.hypot(e.x - ax, e.z - az); if (d < bd) { bd = d; best = e; } } return best ? { x: (best.x - ax) / Math.max(.12, time), z: (best.z - az) / Math.max(.12, time) } : { x: 0, z: 0 };
}
export const fallTime = (h, v0, g = CRANE.g) => h <= 0 ? 0 : (-v0 + Math.sqrt(v0 * v0 + 2 * g * h)) / g;
// 一步的墜落；碰到地面回傳撞擊速度，否則 0
export function fall(l, dt, floor) { l.v.y -= CRANE.g * dt; l.p.x += l.v.x * dt; l.p.y += l.v.y * dt; l.p.z += l.v.z * dt; if (l.p.y > floor) return 0; l.p.y = floor; const hit = Math.max(.1, -l.v.y); return hit; }
