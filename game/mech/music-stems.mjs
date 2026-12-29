// 錄音室版配樂：每首戰鬥曲三層（calm 潛伏、drive 推進、full 全力），同時起播、逐取樣對齊，戰況只改各層音量。
// 檔案由 dev/audio/forge.py 算好（kitano 與沒列在曲譜裡的由 compose.py）；循環段前後多錄了一小段相同波形，解碼器的延遲不會在接點留下空隙。
const DIR = new URL('./assets/music/', import.meta.url);
const V = '?v=2', PRE = .12, RATE = 32000;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const step = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// 曲名 → [循環秒數, 每分鐘拍數, 種類]；0＝不分層、1＝三層、2＝播一次的短曲、3＝機甲戰三層（鼓一直在，有敵人就上主旋律）、5＝步行關三層（潛伏時壓低）
const CUES = {
  title: [104.347813, 92, 0], kitano: [50.526313, 76, 0], tide: [78.688531, 122, 3], battle1: [68.571438, 140, 3], final: [63.157906, 152, 3], encircled: [70.58825, 136, 3],
  ridgeline: [81.355937, 118, 3], ravine: [92.307688, 104, 3], blackDog: [76.190469, 126, 3], supply: [67.605625, 142, 3], siege: [85.714281, 112, 3], blade: [64.864875, 148, 3],
  blaze: [60.0, 160, 3], oath: [71.641781, 134, 3], airfield: [64.0, 150, 3], stronghold: [82.758625, 116, 3], intercept: [62.337656, 154, 3], nightHeron: [61.538469, 156, 3],
  zTheme: [87.272719, 88, 0], zFall: [85.714281, 112, 5], zCord: [75.0, 128, 5], zNorth: [104.347813, 92, 5], zRoad: [70.58825, 136, 5], zSortie: [69.565219, 138, 3],
  zHound: [77.419344, 124, 3], zDuel: [65.753438, 146, 3], lTheme: [80.0, 96, 0], lCustoms: [49.655187, 116, 1], lNight: [96.0, 100, 5], lAlarm: [61.538469, 156, 5],
  lCold: [102.127656, 94, 5], lFreeze: [67.605625, 142, 5], lOrders: [45.714281, 126, 1], lBoot: [69.565219, 138, 5], lBreak: [67.605625, 142, 3], lConvoy: [73.846156, 130, 3],
  lCaptain: [64.0, 150, 3], lRush: [60.7595, 158, 3], lWhale: [80.0, 120, 3], lBarrage: [64.864875, 148, 3], lLeap: [60.0, 160, 3], lBeast: [75.0, 128, 3],
  clear: [13.909094, 176, 2], allclear: [25.857156, 168, 2], fail: [22.2, 100, 2], zIgnite: [66.666656, 144, 5],
  // 回憶篇「兩個人的歌」（dev/audio/duet.py）
  eTheme: [78.904125, 97.333, 0], eRace: [51.428562, 149.333, 0], eYard: [58.7755, 130.667, 5], eClaw: [60.952375, 126, 3], eSite: [69.565219, 138, 3], eWin: [12.090906, 132, 2], eBeach: [87.272719, 132, 5], eRun: [63.157906, 152, 3], eLoss: [64.285719, 74.667, 0], eBomb: [68.571438, 84, 5], eDuel: [62.608688, 122.667, 5],
};
// 遊戲裡的曲目代號 → 錄音
const USE = {
  battle2: 'encircled', battle3: 'supply', battle4: 'airfield', battle5: 'final', landing: 'tide', landingHome: 'clear',
  zKey: 'zCord', zHangar: 'zFall', zPursuit: 'zSortie', zHill: 'kitano', zHome: 'allclear',
  lAuth: 'lOrders', lDocks: 'lConvoy', lGate: 'lConvoy', lRadio: 'lConvoy', lRescue: 'lConvoy',
  lBatteryRun: 'lBreak', lBattery: 'lBreak', lAir: 'lCaptain', lHill: 'kitano', lHome: 'allclear',
};
export const cueOf = (key) => { const n = CUES[key] ? key : USE[key]; return CUES[n] ? n : null; };
export const cueFiles = (n) => CUES[n][2] % 2 ? ['-calm', '-drive', '-full'].map((s) => n + s) : [n];

const cache = new Map();          // 只留最近兩首；一首三層解碼後約 50–80 MB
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
      g.gain.value = kind % 2 ? this._lv(i, kind) : 1; s.start(t, once ? 0 : PRE); return { s, g };
    });
    this.cur = { n, L, out, once, t0: t, spb: 60 / CUES[n][1], kind, beat: 0 };
    if (once) L[0].s.onended = () => { out.disconnect(); if (this.cur?.out === out) this.cur = null; };
  }
  _lv(i, kind) {
    const I = this.I ?? 0;
    if (kind === 3) return i === 0 ? 1 - .35 * step(.3, .55, I) : i === 1 ? .15 + .85 * step(.1, .24, I) : step(.22, .4, I);
    return i === 0 ? (kind === 5 ? .62 : 1 - .35 * step(.45, .85, I)) : i === 1 ? step(.16, .46, I) : step(.48, .78, I);
  }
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
    const o = this.cur; if (!o || !(o.kind % 2)) return;
    o.L.forEach((l, i) => { const v = this._lv(i, o.kind); if (Math.abs(v - (l.v ?? -1)) > .01) { l.v = v; l.g.gain.setTargetAtTime(v, now, .15); } });
  }
  // 危急心跳對齊拍點：回傳接下來要響的時間
  pulse(ahead) {
    const o = this.cur; if (!o || o.once) return null;
    const now = this.ctx.currentTime, bar = o.spb * 4, k = Math.ceil((now + .02 - o.t0) / bar);
    if (k <= o.beat || o.t0 + k * bar > now + ahead) return null; o.beat = k; return [o.t0 + k * bar, o.spb * .75];
  }
}
