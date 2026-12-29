// 畫面節奏：每隔固定幾次螢幕更新畫一張，間隔永遠一樣長（165Hz 螢幕鎖 60 格會一長一短，轉視角就覺得頓）。
// 先從 60 格以上最省的那一檔開始，跑得動才往上加；掉格太多就退回，過一陣子再試。
export const RATE = { floor: 50, start: 60, top: 125, span: 90, calm: 4, late: .08, retry: 45000 };
export class RefreshGate {
  constructor() { this.gaps = []; this.hz = 0; this.n = 1; this.last = this.drawn = null; this.late = this.count = this.bad = this.good = this.slow = 0; this.shut = Infinity; this.shutAt = 0; }
  get fps() { return this.hz / this.n; }
  _clear() { this.gaps.length = 0; this.late = this.count = 0; }
  // now＝requestAnimationFrame 給的時間；回傳這一次要不要畫
  ready(now) {
    const gap = this.last === null ? 0 : now - this.last, unit = this.hz ? 1000 / this.hz : 0; this.last = now;
    if (gap > 400) { this._clear(); this.drawn = null; } else if (gap > .5) this.gaps.push(gap);
    if (this.gaps.length >= RATE.span) this._judge(now);
    const since = this.drawn === null ? Infinity : now - this.drawn; if (since < (this.n - .5) * unit) return false;
    if (since < 400) { this.count++; if (since > (this.n + .6) * unit) this.late++; }
    this.drawn = now; return true;
  }
  _base(hz) { this.hz = hz; this.n = Math.max(1, Math.floor(hz / RATE.start + .06)); this.bad = this.good = this.slow = 0; }
  _judge(now) {
    const g = this.gaps.sort((a, b) => a - b), hz = 1000 / g[Math.floor(g.length * .25)], late = this.count ? this.late / this.count : 0; this._clear();
    if (now > this.shutAt) this.shut = Infinity;
    if (!this.hz || hz > this.hz * 1.15) return this._base(hz);                        // 第一次量到，或換到更快的螢幕
    if (hz < this.hz * .8) { if (++this.slow >= 2) this._base(hz); return; }           // 換到比較慢的螢幕、省電模式
    this.slow = 0;
    if (late > RATE.late) {
      this.good = 0; if (++this.bad < 2) return;
      this.bad = 0; this.shut = this.fps; this.shutAt = now + RATE.retry; if (this.hz / (this.n + 1) >= RATE.floor) this.n++; return;
    }
    this.bad = 0; const up = this.n > 1 ? this.hz / (this.n - 1) : 0;
    if (++this.good >= RATE.calm && up && up <= RATE.top && up < this.shut * .95) { this.good = 0; this.n--; }
  }
}
