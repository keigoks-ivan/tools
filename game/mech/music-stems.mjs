// 錄音室版配樂：每首戰鬥曲三層（calm 潛伏、drive 推進、full 全力），同時起播、逐取樣對齊，戰況只改各層音量。
// 檔案由 dev/audio/compose.py 算好；循環段前後多錄了一小段相同波形，解碼器的延遲不會在接點留下空隙。
const DIR = new URL('./assets/music/', import.meta.url);
const V = '?v=1', PRE = .12, RATE = 32000;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const step = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// 曲名 → [循環秒數, 每分鐘拍數]；0＝不分層、1＝三層、2＝播一次的短曲
const CUES = {
  title: [91.428562, 84, 0], kitano: [50.526313, 76, 0], tide: [65.08475, 118, 1], battle1: [55.652187, 138, 1], final: [61.538469, 156, 1],
  encircled: [57.313437, 134, 1], ridgeline: [53.333344, 108, 1], ravine: [60.0, 96, 1], blackDog: [61.935469, 124, 1], supply: [54.0845, 142, 1],
  siege: [68.571438, 112, 1], blade: [51.891906, 148, 1], blaze: [48.0, 160, 1], oath: [58.181812, 132, 1],
  airfield: [51.2, 150, 1], stronghold: [67.368406, 114, 1], intercept: [50.526313, 152, 1], nightHeron: [48.607594, 158, 1], zTheme: [65.454531, 88, 0],
  zFall: [51.428562, 112, 1], zCord: [61.935469, 124, 1], zNorth: [49.230781, 78, 0], zRoad: [57.313437, 134, 1], zSortie: [58.181812, 132, 1],
  zHound: [65.08475, 118, 1], zDuel: [52.60275, 146, 1], lTheme: [60.0, 96, 0], lCustoms: [49.655187, 116, 1], lNight: [76.8, 100, 1], lAlarm: [49.870125, 154, 1], lCold: [80.0, 96, 1], lFreeze: [54.857156, 140, 1], lOrders: [45.714281, 126, 1],
  lBoot: [56.470594, 136, 1], lBreak: [50.704219, 142, 1], lConvoy: [56.25, 128, 1], lCaptain: [48.648656, 148, 1], lRush: [49.230781, 156, 1], lWhale: [62.950812, 122, 1], lBarrage: [51.891906, 148, 1], lLeap: [47.407406, 162, 1], lBeast: [60.0, 128, 1], clear: [16.327166, 92, 2], allclear: [27.527846, 88, 2],
  fail: [19.497415, 66, 2],
};
// 遊戲裡的曲目代號 → 錄音
const USE = {
  battle2: 'encircled', battle3: 'supply', battle4: 'airfield', battle5: 'final', landing: 'tide', landingHome: 'clear',
  zKey: 'zCord', zHangar: 'zFall', zIgnite: 'zTheme', zPursuit: 'zSortie', zHill: 'kitano', zHome: 'allclear',
  lAuth: 'lOrders', lDocks: 'lConvoy', lGate: 'lConvoy', lRadio: 'lConvoy', lRescue: 'lConvoy',
  lBatteryRun: 'lBreak', lBattery: 'lBreak', lAir: 'lCaptain', lHill: 'kitano', lHome: 'allclear',
};
export const cueOf = (key) => { const n = CUES[key] ? key : USE[key]; return CUES[n] ? n : null; };
export const cueFiles = (n) => CUES[n][2] === 1 ? ['-calm', '-drive', '-full'].map((s) => n + s) : [n];

const cache = new Map();          // 只留最近兩首；一首三層解碼後約 40 MB
function load(n) {
  let p = cache.get(n);
  if (p) { cache.delete(n); cache.set(n, p); return p; }
  p = Promise.all(cueFiles(n).map(async (f) => {
    const r = await fetch(new URL(f + '.mp3' + V, DIR)); if (!r.ok) throw new Error('music HTTP ' + r.status);
    return new OfflineAudioContext(2, 1, RATE).decodeAudioData(await r.arrayBuffer());
  }));
  p.catch(() => cache.delete(n));
  cache.set(n, p);
  while (cache.size > 2) cache.delete(cache.keys().next().value);
  return p;
}

export class StemPlayer {
  constructor(ctx, dest) { this.ctx = ctx; this.dest = dest; this.cur = null; this.tok = 0; this.I = null; this.T = 0; }
  // 換曲：新曲載好才淡出舊曲，載入期間不會突然安靜。fail()＝載不到檔案時改放即時合成的版本
  async play(n, fail) {
    const tok = ++this.tok;
    if (this.cur?.n === n && !this.cur.once) return;
    let bufs; try { bufs = await load(n); } catch (e) { if (tok === this.tok) { this.stop(.4); fail?.(e); } return; }
    if (tok !== this.tok) return;
    const c = this.ctx, [len, , kind] = CUES[n], once = kind === 2, old = this.cur, t = c.currentTime + .06, out = c.createGain();
    this._fade(once ? .35 : 1.4);
    out.connect(this.dest); out.gain.setValueAtTime(old && !once ? 0 : 1, t); if (old && !once) out.gain.linearRampToValueAtTime(1, t + .9);
    const L = bufs.map((b, i) => {
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.connect(g); g.connect(out);
      if (!once) { s.loop = true; s.loopStart = PRE; s.loopEnd = PRE + len; }
      g.gain.value = kind === 1 ? this._lv(i) : 1; s.start(t, once ? 0 : PRE); return { s, g };
    });
    this.cur = { n, L, out, once, t0: t, spb: 60 / CUES[n][1], kind, beat: 0 };
    if (once) L[0].s.onended = () => { out.disconnect(); if (this.cur?.out === out) this.cur = null; };
  }
  _lv(i) { const I = this.I ?? 0; return i === 0 ? 1 - .35 * step(.45, .85, I) : i === 1 ? step(.16, .46, I) : step(.48, .78, I); }
  _fade(sec) {
    const o = this.cur; if (!o) return; this.cur = null;
    const now = this.ctx.currentTime, g = o.out.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + sec);
    for (const l of o.L) { l.s.onended = null; l.s.stop(now + sec + .05); }
    o.L[0].s.onended = () => o.out.disconnect();
  }
  stop(sec = 1) { this.tok++; this._fade(sec); }
  // 戰況升高時配樂在一秒多內頂上來，平息時慢慢退
  tick(target) {
    const now = this.ctx.currentTime, dt = clamp(now - this.T, 0, 1); this.T = now;
    this.I = this.I == null ? target : this.I + (target - this.I) * (1 - Math.exp(-dt / (target > this.I ? 1.1 : 4.5)));
    const o = this.cur; if (!o || o.kind !== 1) return;
    o.L.forEach((l, i) => { const v = this._lv(i); if (Math.abs(v - (l.v ?? -1)) > .01) { l.v = v; l.g.gain.setTargetAtTime(v, now, .15); } });
  }
  // 危急心跳對齊拍點：回傳接下來要響的時間
  pulse(ahead) {
    const o = this.cur; if (!o || o.once) return null;
    const now = this.ctx.currentTime, bar = o.spb * 4, k = Math.ceil((now + .02 - o.t0) / bar);
    if (k <= o.beat || o.t0 + k * bar > now + ahead) return null; o.beat = k; return [o.t0 + k * bar, o.spb * .75];
  }
}
