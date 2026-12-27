// 滾輪換視角：機體後方往前滾＝拉近，已經最近再往前滾就坐進駕駛艙；駕駛艙往後滾就回到機體後方
export const WHEEL = { min: 6, max: 40, near: 9, push: 160, rest: .5, lock: .4 };

export class ViewWheel {
  constructor(distance) { this.distance = distance; this.pull = 0; this.at = -9; this.lockAt = -9; }
  // tp：現在是不是機體後方；now：秒。回傳 true＝該換視角
  scroll(event, tp, now) {
    const d = event.deltaY * (event.deltaMode === 1 ? 33 : 1);
    if (!Number.isFinite(d) || !d) return false;
    if (now - this.lockAt < WHEEL.lock) { this.lockAt = now; return false; }   // 剛換過：觸控板的餘勁不算
    if (now - this.at > WHEEL.rest || Math.sign(d) !== Math.sign(this.pull)) this.pull = 0;
    this.at = now;
    if (tp && (d > 0 || this.distance > WHEEL.min)) {
      this.distance = Math.min(WHEEL.max, Math.max(WHEEL.min, this.distance * Math.exp(d * .001)));
      this.pull = 0;
      return false;
    }
    if (!tp && d < 0) { this.pull = 0; return false; }
    this.pull += d;
    if (Math.abs(this.pull) < WHEEL.push) return false;
    this.pull = 0; this.lockAt = now;
    if (!tp) this.distance = Math.max(this.distance, WHEEL.near);
    return true;
  }
}
