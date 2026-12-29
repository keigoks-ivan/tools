// 真實錄音疊成的音效庫：assets/sfx/*.mp3 是把許多成品接在一起的長檔，bank.json 記每個成品的位置。
// 檔頭有一個單點脈衝，量到它的位置就知道解碼器多塞了多少延遲。
// REAL／REAL_FOOT 是機甲與步行音效的現行做法；回傳 false 就再走原本的即時合成（音效庫還沒載完，或只當作加一層）。

const DIR = new URL('./assets/sfx/', import.meta.url);
const V = '?v=1';
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
const rnd = (a, b) => a + Math.random() * (b - a);

const packs = new Map();       // 同一頁的機甲段與步行段共用解碼結果
let index = null;
const grab = async (f, how) => { const r = await fetch(new URL(f + V, DIR)); if (!r.ok) throw new Error('SFX HTTP ' + r.status); return r[how](); };

async function loadPack(name) {
  const [meta, raw] = await Promise.all([(index ||= grab('bank.json', 'json')), grab(name + '.mp3', 'arrayBuffer')]);
  // 用 44.1 kHz 解碼：音色不變，記憶體不會因為裝置是 96 kHz 而加倍
  const buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(raw), d = buf.getChannelData(0);
  let m = 0; for (let i = 1, n = Math.min(d.length, 11025); i < n; i++) if (Math.abs(d[i]) > Math.abs(d[m])) m = i;
  return { buf, t0: m / buf.sampleRate, S: meta[name] };
}

export class Bank {
  constructor() { this.at = {}; this.last = {}; this.loops = {}; this.k = 1; }
  async load(names) {
    await Promise.all(names.map(async (n) => {
      if (!packs.has(n)) { const p = loadPack(n); packs.set(n, p); p.catch(() => { packs.delete(n); index = null; }); }
      const P = await packs.get(n);
      for (const k in P.S) this.at[k] = { P, L: P.S[k] };
    }));
    return this;
  }
  has(k) { return !!this.at[k]; }
  // 挑一個和上次不同的變化
  pick(k) {
    const n = this.at[k]?.L.length || 0; if (n < 2) return 0;
    let i = (Math.random() * (n - 1)) | 0; if (i >= (this.last[k] ?? n)) i++;
    return (this.last[k] = i);
  }
  // 在聲音 v 裡放一個成品。g 音量、r 播放速度（音高）、t 開始時間、i 指定變化、d 最長秒數、lp／hp 濾波
  hit(v, dest, k, t, g = 1, r = 1, { i, d, lp, hp } = {}) {
    const A = this.at[k]; g *= this.k; if (!A || g < .003) return 0;
    const c = v.au.ctx, [off, len] = A.L[(i ?? this.pick(k)) % A.L.length], s = c.createBufferSource(), e = v.add(c.createGain());
    const dur = Math.min(d ?? 9, len / r), t1 = t + dur;
    s.buffer = A.P.buf; s.playbackRate.value = r; e.gain.value = g;
    if (dur < len / r - .01) { e.gain.setValueAtTime(g, t1 - Math.min(.12, dur * .4)); e.gain.linearRampToValueAtTime(0, t1); }
    let h = s;
    for (const [type, f] of [['lowpass', lp], ['highpass', hp]]) if (f) { const b = v.add(c.createBiquadFilter()); b.type = type; b.frequency.value = f; h.connect(b); h = b; }
    h.connect(e); e.connect(dest);
    v.play(s, t, t1 + .01, A.P.t0 + off);
    return dur;
  }
  // 循環音切成自己的一小塊，首尾已在製作時接好
  loop(k) {
    if (this.loops[k]) return this.loops[k];
    const A = this.at[k]; if (!A) return null;
    const [off, len] = A.L[0], B = A.P.buf, sr = B.sampleRate, n = Math.round(len * sr), i = Math.round((A.P.t0 + off) * sr);
    const b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: sr }); b.copyToChannel(B.getChannelData(0).subarray(i, i + n), 0);
    return (this.loops[k] = b);
  }
}

// 每種音效的總音量（dev/audio/check.py 量響度後定出層級：大爆炸與主砲最響，其次自己的武器、受擊，再來敵方槍聲與彈著，腳步與伺服墊底）
export const MIX = {
  footstep: .38, servo: .5, quickBoost: .85, jump: .8, land: .95, beam: 1, cannonCharge: .5, missileLaunch: .42, reload: .5, saberOn: .75, saberSwing: .52, hurt: .92, overdrive: .6,
  enemyStep: .7, enemyBeam: 1.6, mg: 1.1, missileLaunch3d: .42, whiz: .3, impact: .5, explosion: 1, debris: .35, collapse: .95, groan: .6, trample: .42,
};
export const MIX_FOOT = {
  rifle: 1.25, pistol: 1.1, smg: .62, dry: .4, reload: .6, throw: .75, swap: .55, step: .5, jump: .5, land: .65, hurt: 1, enemyShot: .72, whiz: .26, hit: .48, bodyFall: .5, trooperStep: .32, grenade: .8, door: .7, mechBoot: .7, iceCrack: .5, iceBreak: .62, coldBurst: .7, slam: .85, azureShot: .8, azureUp: .75, cannon: .75,
};

// 定位聲：建立後把 {v,o,t,d,k} 交給 f；距離遠到聽不見就什麼都不做
const at = (a, pos, o, f) => { const S = a._spat(pos, o); if (!S) return; f(S.v, S.o, S.t, S.d); S.v.done(); };
const own = (a, bus, prio, f) => { const v = a._voice(a.bus[bus], prio); if (!v) return; f(v, v.out, a._now()); v.done(); };

export const REAL = {
  footstep(B, strength) {
    const s = clamp(num(strength, 1), .2, 1.6), i = B.pick('stomp'), r = rnd(.94, 1.06);
    own(this, 'hull', 2, (v, o, t) => {
      B.hit(v, o, 'stomp', t, .5 * s, r, { i });
      B.hit(v, this.bus.arm, 'stomp', t, .13 * s, r, { i, hp: 500 });
      if (Math.random() < .5) B.hit(v, this.bus.cab, 'hiss', t + rnd(.1, .2), .035 + .02 * s, rnd(.9, 1.2));
      B.hit(v, o, 'servo', t + rnd(.12, .2), .1 + .04 * s, rnd(.85, 1.15), { d: .5 });
      if (Math.random() < .22) B.hit(v, o, 'creak', t + .1, .14 * s, rnd(.9, 1.2), { d: .9 });
    });
  },
  servo(B, amount) {
    const now = this.ctx.currentTime; if (now - this._servoT < .16) return; this._servoT = now;
    const a = clamp(num(amount, .5), 0, 1);
    own(this, 'hull', 1, (v, o, t) => B.hit(v, o, 'servo', t, .12 + .22 * a, rnd(.85, 1.1) + .2 * a, { d: .3 + .4 * a }));
  },
  quickBoost(B) {
    const i = B.pick('boostOn'), r = rnd(.95, 1.08);
    own(this, 'hull', 2, (v, o, t) => { B.hit(v, o, 'boostOn', t, .85, r, { i }); B.hit(v, this.bus.arm, 'boostOn', t, .42, r, { i, hp: 350 }); });
    this._duck(2.5, this._now(), .12);
  },
  jump(B) {
    own(this, 'hull', 2, (v, o, t) => { B.hit(v, o, 'servo', t, .3, .75); B.hit(v, o, 'boostOn', t + .04, .7, .88); B.hit(v, this.bus.arm, 'boostOn', t + .04, .24, .9, { hp: 500 }); });
  },
  land(B, strength) {
    const s = clamp(num(strength, 1), .2, 2.2), k = Math.min(s, 1.4), i = B.pick('land'), r = rnd(.94, 1.04) * (s < .6 ? 1.15 : 1);
    own(this, 'hull', 2, (v, o, t) => {
      B.hit(v, o, 'land', t, .72 * k, r, { i }); B.hit(v, this.bus.arm, 'land', t, .3 * k, r, { i, hp: 260 });
      B.hit(v, this.bus.cab, 'hiss', t + .14, .07 * k, .85); if (s > .7) B.hit(v, o, 'creak', t + .2, .2 * k, .9);
    });
    if (s >= .7) this._duck(1.5 + 2.5 * Math.min(1, s / 1.5), this._now(), .15);
  },
  beam(B) {
    const i = B.pick('beam'), r = rnd(.96, 1.05);
    own(this, 'arm', 2, (v, o, t) => { B.hit(v, o, 'beam', t, .92, r, { i }); B.hit(v, this.bus.hull, 'beam', t, .3, r, { i, lp: 220 }); });
    this._duck(2, this._now(), .08);
  },
  cannonCharge(B, dur) { own(this, 'arm', 2, (v, o, t) => {
    // 砲管蓋解鎖、張開、到底
    B.hit(v, o, 'load', t, .5, 1.25, { d: .3 }); B.hit(v, o, 'servo', t + .03, .5, 1.15, { d: .34 }); B.hit(v, this.bus.hull, 'load', t + .24, .7, .72); B.hit(v, o, 'hiss', t + .26, .16, 1.1);
    B.hit(v, o, 'charge', t, .55, 1.6 / Math.max(.3, dur)); B.hit(v, this.bus.hull, 'charge', t, .4, .8 / Math.max(.3, dur), { d: dur }); }); },
  cannonFire(B, dur) {
    const i = B.pick('railgun');
    own(this, 'arm', 2, (v, o, t) => {
      B.hit(v, o, 'railgun', t, 1, 1, { i }); B.hit(v, this.bus.hull, 'railgun', t, .6, 1, { i, lp: 300 });
      B.hit(v, o, 'jetLoop', t + .03, .75, .8, { d: dur + .5 }); B.hit(v, o, 'fireLoop', t + .05, .3, 1.5, { d: dur + .3 });
      // 收砲：洩壓、砲管蓋闔上
      const e = t + dur; B.hit(v, o, 'hiss', e + .05, .3, .7); B.hit(v, o, 'servo', e + .12, .42, .85, { d: .5 }); B.hit(v, o, 'load', e + .46, .5, .85); B.hit(v, this.bus.hull, 'load', e + .46, .5, .7);
    });
    this._duck(6, this._now(), dur);
  },
  missileLaunch(B, i) {
    const n = Math.abs(num(i, 0) | 0), side = n % 2 ? 1 : -1;
    own(this, 'arm', 2, (v, o, t) => { const p = this._pan(v, side * rnd(.3, .5), o); if (p.pan) p.pan.linearRampToValueAtTime(side * rnd(-.2, .1), t + 1); B.hit(v, p, 'rocket', t, .62, rnd(.94, 1.08)); B.hit(v, this.bus.hull, 'rocket', t, .3, .8, { lp: 260, d: .8 }); });
  },
  reload(B) {
    own(this, 'arm', 2, (v, o, t) => {
      const i = B.pick('load'); B.hit(v, o, 'load', t, .55, .95, { i }); B.hit(v, this.bus.hull, 'load', t, .5, .9, { i }); B.hit(v, this.bus.hull, 'servo', t + .2, .25, .9);
    });
  },
  saberOn(B) {
    if (this.sb && !this.sb.dead) return;
    const A = this.bus.arm, t = this._now(), R = this._rig(), out = R.gain(0, A);
    own(this, 'arm', 2, (v, o, t) => B.hit(v, o, 'saberOn', t, .75, rnd(.96, 1.04)));
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.2, t + .25);
    R.src = R.noise(B.loop('saberLoop'), R.filt('lowpass', 2600, .8, out), t); R.src.playbackRate.value = 1;
    R.out = out; this.sb = R;
  },
  saberOff(B) {
    const R = this.sb; if (!R) return; if (!R.src) return false;
    const t = this._now(), g = R.out.gain; this.sb = null;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .3);
    R.src.playbackRate.setValueAtTime(1, t); R.src.playbackRate.exponentialRampToValueAtTime(.4, t + .3); R.kill(t + .35);
    own(this, 'arm', 1, (v, o, t) => B.hit(v, o, 'hiss', t, .16, .8));
  },
  saberSwing(B) {
    const dir = Math.random() < .5 ? 1 : -1;
    own(this, 'arm', 2, (v, o, t) => { const p = this._pan(v, -.6 * dir, o); if (p.pan) { p.pan.setValueAtTime(-.6 * dir, t); p.pan.linearRampToValueAtTime(.6 * dir, t + .32); } B.hit(v, p, 'saberSwing', t, .8, rnd(.95, 1.12)); B.hit(v, this.bus.hull, 'servo', t, .22, 1.15, { d: .4 }); });
    if (this.sb?.src) { const r = this.sb.src.playbackRate, t = this._now(); r.cancelScheduledValues(t); r.setValueAtTime(1, t); r.linearRampToValueAtTime(1.6, t + .12); r.linearRampToValueAtTime(.85, t + .3); r.linearRampToValueAtTime(1, t + .45); }
  },
  hurt(B, strength, dir) {
    const s = clamp(num(strength, 1), .1, 2), k = Math.min(s, 1.4), pd = clamp(num(dir, 0), -1, 1), i = B.pick('hull'), r = rnd(.92, 1.08);
    own(this, 'hull', 2, (v, o, t) => {
      B.hit(v, this._pan(v, pd * .75, o), 'hull', t, .8 * k, r, { i }); const a = this._pan(v, pd * .7, this.bus.arm); B.hit(v, a, 'hull', t, .34 * k, r, { i, hp: 300 });
      B.hit(v, a, 'hitMetal', t, .2 * k, .8); if (s > .7) B.hit(v, this.bus.cab, 'debrisMetal', t + .05, .07 * k, 1.5, { d: .7 });
      if (s >= .9) for (const dt of [.14, .27]) this._T(v, this.bus.cab, { t: t + dt, type: 'square', f: 1450, f1: 1750, gl: .06, a: .002, h: .05, d: .03, g: .03, ft: 'lowpass', ff: 3500 });
    });
    this._duck(2 + 2.5 * k, this._now(), .1 + .1 * k);
  },
  overdrive(B) {
    own(this, 'hull', 2, (v, o, t) => {
      const T = t + 1.45; B.hit(v, o, 'charge', t, .6, 1.1); B.hit(v, this.bus.arm, 'charge', t, .35, 1.1);
      B.hit(v, o, 'boostOn', T, .9, .8); B.hit(v, this.bus.arm, 'boostOn', T, .5, .85, { hp: 300 }); B.hit(v, o, 'explL', T, .5, .8, { d: 2.4, lp: 500 });
      for (const [f, g] of [[1320, .03], [1326, .026], [1980, .02]]) this._T(v, this.bus.cab, { t: T, f, a: .01, d: 1.3, g });
    });
    this._duck(5, this._now() + 1.45, .5);
  },
  enemyStep(B, pos, strength) {
    const s = clamp(num(strength, 1), .2, 2), i = B.pick('stomp'), r = rnd(.86, 1);
    at(this, pos, { ref: 18, rv: .25, prio: 1 }, (v, o, t, d) => {
      B.hit(v, o, 'stomp', t, .8 * s, r, { i }); if (d < 60 && Math.random() < .3) B.hit(v, o, 'servo', t + .12, .3 * s, .8);
      if (d < 45) B.hit(v, this.bus.hull, 'stomp', t, .3 * s * (1 - d / 45), r, { i, lp: 160 });
    });
  },
  enemyBeam(B, pos) { at(this, pos, { ref: 18, rv: .35, prio: 1 }, (v, o, t) => B.hit(v, o, 'beam', t, .85, rnd(1.12, 1.35), { d: .9 })); },
  mg(B, pos) { at(this, pos, { ref: 20, rv: .3, prio: 0, min: .006 }, (v, o, t, d) => B.hit(v, o, 'mg', t, .9, rnd(.93, 1.07), { d: d > 140 ? .75 : .45 })); },
  cannon(B, pos) {
    at(this, pos, { ref: 40, rv: .4, prio: 2, delay: true, min: .002 }, (v, o, t, d) => { B.hit(v, o, 'cannon', t, 1.25, rnd(.9, 1.05)); if (d > 160) B.hit(v, o, 'explFar', t + .12, .8, rnd(.95, 1.1)); if (d < 60) B.hit(v, this.bus.hull, 'cannon', t, .4 * (1 - d / 60), .8, { lp: 160 }); });
  },
  missileLaunch3d(B, pos) { at(this, pos, { ref: 20, rv: .3, prio: 1 }, (v, o, t) => B.hit(v, o, 'rocket', t, .95, rnd(.92, 1.1))); },
  whiz(B, pos) { at(this, pos, { ref: 12, rv: .08, prio: 1 }, (v, o, t) => B.hit(v, o, 'whiz', t, .75, rnd(.9, 1.2))); },
  impact(B, pos, kind) {
    at(this, pos, { ref: 15, rv: .25, prio: 1 }, (v, o, t) => {
      if (kind === 'armor') { B.hit(v, o, 'hitMetal', t, .85, rnd(.88, 1.12)); if (Math.random() < .2) B.hit(v, o, 'rico', t + .02, .3, rnd(.9, 1.15)); }
      else if (kind === 'building') { B.hit(v, o, 'hitConcrete', t, .55, rnd(.85, 1.1)); if (Math.random() < .35) B.hit(v, o, 'debris', t + .1, .32, rnd(.9, 1.2)); }
      else if (kind === 'saber') { B.hit(v, o, 'saberHit', t, 1.05, rnd(.94, 1.06)); this._duck(3, t, .12); }
      else if (kind === 'beam') { B.hit(v, o, 'hitMetal', t, .6, .75); B.hit(v, o, 'hitDirt', t, .5, .85); this._N(v, o, { t, b: 'w', a: .001, h: .08, d: .35, g: .28, ft: 'highpass', f: 3000, am: rnd(55, 80) }); }
      else { B.hit(v, o, 'hitDirt', t, .65, rnd(.85, 1.12)); if (Math.random() < .3) B.hit(v, o, 'debris', t + .08, .25, 1.2); }
    });
  },
  explosion(B, pos, size) {
    const k = clamp(num(size, 1), .5, 3.5), n = k < .95 ? 'explS' : k < 2.1 ? 'explM' : 'explL', r = rnd(.92, 1.08) * (k > 2.6 ? .9 : 1);
    at(this, pos, { ref: 25 + 22 * k, rv: .3 + .1 * k, delay: true, prio: 2, min: .0015 }, (v, o, t, d) => {
      const far = clamp((d - 120) / 300, 0, 1), nr = 1 - d / 100, i = B.pick(n), db = 8 * Math.sqrt(v.out.gain.value) * Math.min(1, k / 2);
      B.hit(v, o, n, t, 1.05 + .16 * k, r, { i });
      if (far > .05) B.hit(v, o, 'explFar', t + rnd(.1, .25), (.5 + .2 * k) * far, r);
      if (k >= 1.2) B.hit(v, o, k > 2 ? 'debrisMetal' : 'debris', t + rnd(.25, .45), .32 + .1 * k, rnd(.85, 1.1));
      if (k >= 2.5) { B.hit(v, o, 'explM', t + rnd(.16, .22), .75, .85); B.hit(v, o, 'explS', t + rnd(.45, .6), .65, .8); B.hit(v, o, 'debrisMetal', t + rnd(.9, 1.3), .4, .75); }
      if (nr > 0) { B.hit(v, this.bus.hull, n, t, .55 * nr * Math.min(1, k / 2), r, { i, lp: 200 }); B.hit(v, this.bus.cab, 'debrisMetal', t + .04, .05 * nr * k, 1.6, { d: .6 }); }
      if (db > 1) this._duck(db, t, .12 + .12 * k);
    });
  },
  debris(B, pos) { at(this, pos, { ref: 15, rv: .25, prio: 1 }, (v, o, t) => { B.hit(v, o, 'debris', t, .7, rnd(.85, 1.15)); if (Math.random() < .4) B.hit(v, o, 'debrisMetal', t + rnd(0, .3), .35, rnd(.9, 1.2)); }); },
  collapse(B, pos, size, dur) {
    const k = clamp(num(size, 1), .5, 3), D = clamp(num(dur, 3), 1.5, 6);
    at(this, pos, { ref: 60 + 30 * k, rv: .45, delay: true, prio: 2, min: .001 }, (v, o, t, d) => {
      const T = t + D, db = 10 * Math.sqrt(v.out.gain.value) * Math.min(1, .5 + k / 3), nr = 1 - d / 260;
      B.hit(v, o, 'explM', t, .55, .75); B.hit(v, o, 'creak', t + .2, .7, .7); B.hit(v, o, 'creak', t + D * .5, .6, .62);
      B.hit(v, this._pan(v, -.4, o), 'collapse', t + .15, .8 + .12 * k, Math.max(.7, 4.8 / (D + 1.8)), { i: 0 }); B.hit(v, this._pan(v, .4, o), 'collapse', t + D * .45, .8 + .12 * k, .8, { i: 1 });
      B.hit(v, o, 'explL', T, 1 + .15 * k, .72); B.hit(v, o, 'debris', T + .2, .7, .8); B.hit(v, o, 'debrisMetal', T + .6, .5, .75); B.hit(v, o, 'debris', T + 1.1, .5, .9); B.hit(v, o, 'glass', t + .3, .4, .8);
      if (d > 150) B.hit(v, o, 'explFar', T + .3, .9, .85);
      if (nr > 0) { B.hit(v, this.bus.hull, 'explL', T, .55 * nr, .7, { lp: 160 }); B.hit(v, this.bus.cab, 'debrisMetal', T + .05, .07 * nr, 1.4); }
      if (db > 1) { this._duck(db * .6, t, D * .5); this._duck(db, T, .8 + .3 * k); }
    });
  },
  groan(B, pos, k) { const g = clamp(num(k, 1), .2, 1.5); at(this, pos, { ref: 45, rv: .5, delay: true, prio: 1 }, (v, o, t) => { B.hit(v, o, 'creak', t, .85 * g, rnd(.55, .72)); B.hit(v, o, 'debris', t + .5, .3 * g, .8); }); },
  trample(B, pos, kind) {
    if (kind === 'tree') return false;
    at(this, pos, { ref: 15, rv: .2, prio: 1 }, (v, o, t) => {
      if (kind === 'lamp') { B.hit(v, o, 'hitMetal', t, .7, .6); B.hit(v, o, 'creak', t + .03, .4, 1.3, { d: .7 }); B.hit(v, o, 'debrisMetal', t + .45, .5, 1.1, { d: .9 }); }
      else { B.hit(v, o, 'hull', t, .7, 1.1); B.hit(v, o, 'debrisMetal', t + .02, .7, .9); B.hit(v, o, 'glass', t + .03, .5, rnd(.9, 1.1)); }
    });
  },
};

// 裝滅音器：槍機聲蓋過槍聲，只剩一下悶的「噗」
const hush = (A, B, r) => { const i = B.pick('pistol'); own(A, 'gun', 2, (v, o, t) => { B.hit(v, o, 'pistol', t, .3, r * rnd(.62, .7), { i, d: .16, lp: 1100 }); B.hit(v, o, 'bolt', t + .012, .16, r * rnd(1.25, 1.4), { d: .12 }); }); };
export const REAL_FOOT = {
  rifle(B, ads) {
    if (this.hushed) return hush(this, B, .8);
    const i = B.pick('rifle'), r = rnd(.97, 1.03);
    own(this, 'gun', 2, (v, o, t) => { B.hit(v, o, 'rifle', t, .92, r * .94, { i }); B.hit(v, o, 'cannon', t, .3, 1.5, { d: .4, lp: 1400 }); B.hit(v, this.bus.body, 'rifle', t, .34, r * .74, { i, lp: 200 }); B.hit(v, this.bus.body, 'bolt', t + .09, .2, .95, { d: .3 }); B.hit(v, this.bus.body, 'casing', t + .46, .1, rnd(.8, .95)); });
    this._duck(ads ? 3 : 2.5, this._now(), .1);
  },
  pistol(B) { if (this.hushed) return hush(this, B, 1.12); const i = B.pick('pistol'); own(this, 'gun', 2, (v, o, t) => { B.hit(v, o, 'pistol', t, .85, rnd(.97, 1.04), { i }); B.hit(v, o, 'mg', t, .16, 1.1, { d: .16, lp: 2200 }); B.hit(v, this.bus.body, 'pistol', t, .26, .8, { i, lp: 260 }); B.hit(v, this.bus.body, 'bolt', t + .02, .1, 1.5, { d: .12 }); if (Math.random() < .5) B.hit(v, this.bus.body, 'casing', t + .4, .07, rnd(1, 1.15)); }); },
  smg(B) { if (this.hushed) return hush(this, B, 1); own(this, 'gun', 2, (v, o, t) => { B.hit(v, o, 'smg', t, .7, rnd(.9, 1), { d: .55 }); B.hit(v, o, 'mg', t, .13, rnd(1.15, 1.25), { d: .12, lp: 1800 }); B.hit(v, this.bus.body, 'bolt', t + .012, .12, rnd(1.35, 1.5), { d: .1 }); if (Math.random() < .22) B.hit(v, this.bus.body, 'casing', t + .42, .06, rnd(1, 1.2)); }); },
  dry(B) { own(this, 'body', 1, (v, o, t) => B.hit(v, o, 'dry', t, .5, rnd(.95, 1.1))); },
  reload(B, weapon, phase) {
    const r = (weapon === 'pistol' ? 1.22 : 1) * rnd(.97, 1.04), g = weapon === 'pistol' ? .75 : 1;
    own(this, 'body', 2, (v, o, t) => {
      if (phase === 'out') { B.hit(v, o, 'magOut', t, .42 * g, r); B.hit(v, o, 'cloth', t + .1, .22, 1); B.hit(v, o, 'casing', t + .42, .12 * g, .6); }
      else if (phase === 'in') { B.hit(v, o, 'magIn', t + .03, .55 * g, r); B.hit(v, o, 'rattle', t + .12, .12, 1.1); }
      else if (phase === 'charge') { B.hit(v, o, 'servo', t, .1, weapon === 'pistol' ? 2.1 : 1.7); B.hit(v, o, 'cloth', t, .15, 1.1); }
      else B.hit(v, o, 'bolt', t, .55 * g, r * .95);
    });
  },
  throw(B) { own(this, 'body', 2, (v, o, t) => { B.hit(v, o, 'pin', t, .4, rnd(1, 1.15)); B.hit(v, o, 'cloth', t + .13, .5, .9); B.hit(v, o, 'saberSwing', t + .16, .1, 1.7, { hp: 500 }); }); },
  swap(B) { own(this, 'body', 2, (v, o, t) => { B.hit(v, o, 'cloth', t, .4, rnd(.9, 1.1)); B.hit(v, o, 'rattle', t + .07, .3, rnd(.9, 1.1)); B.hit(v, o, 'magOut', t + .2, .2, 1.15); }); },
  step(B, surface, speed) {
    const s = clamp(num(speed, .5), 0, 1), k = .35 + .65 * s, r = rnd(.92, 1.1), n = surface === 'metal' ? 'stepMetal' : surface === 'gravel' ? 'stepDirt' : 'stepHard'; this._foot ^= 1;
    own(this, 'body', 1, (v, o, t) => {
      const p = this._pan(v, (this._foot ? -1 : 1) * rnd(.05, .14), o);
      B.hit(v, p, n, t, (n === 'stepHard' ? .5 : .36) * k, r); B.hit(v, p, 'stepWood', t, .13 * k, r * .9, { lp: 420 });
      if (surface === 'glass') B.hit(v, p, 'glass', t + .01, .1 * k, rnd(1.2, 1.5), { d: .3 });
      if (Math.random() < .25 + .5 * s) B.hit(v, p, 'rattle', t + rnd(.01, .06), .07 * k, rnd(.95, 1.3)); if (s > .4) B.hit(v, p, 'cloth', t + .02, .12 * s, rnd(.9, 1.3));
    });
  },
  jump(B) { own(this, 'body', 2, (v, o, t) => { B.hit(v, o, 'stepHard', t, .34, .9); B.hit(v, o, 'cloth', t + .03, .4, .9); B.hit(v, o, 'rattle', t + .04, .14); }); },
  land(B, strength) {
    const s = clamp(num(strength, 1), .2, 1.6), k = .75 * Math.min(s, 1.3);
    own(this, 'body', 2, (v, o, t) => { B.hit(v, o, 'stepHard', t, .6 * k, .82); B.hit(v, o, 'stepWood', t, .55 * k, .75); B.hit(v, o, 'rattle', t + .02, .28 * k); if (s > .8) B.hit(v, o, 'bodyFall', t, .4 * k, 1.05); });
    if (s > 1) this._duck(1.5, this._now(), .08);
  },
  // 中彈：真實的悶擊疊在原本的電擊與耳鳴上
  hurt(B, strength, dir) { const k = clamp(num(strength, .6), .1, 1.2); own(this, 'body', 2, (v, o, t) => B.hit(v, this._pan(v, clamp(num(dir, 0), -1, 1) * .6, o), 'hitFlesh', t, .8 * k, rnd(.85, 1.05))); return false; },
  enemyShot(B, pos, kind) {
    const K = { sniper: ['sniper', 45, .5, 2, 1.1, 1], heavy: ['mg', 24, .35, 0, 1, 1.02], drone: ['smg', 12, .2, 0, .8, 1.3] }[kind] || ['rifle', 20, .32, 1, .9, .95];
    at(this, pos, { ref: K[1], rv: K[2], prio: K[3], delay: K[0] === 'sniper', min: .004 }, (v, o, t, d) => {
      const r = K[5] * rnd(.94, 1.06); B.hit(v, o, K[0], t, K[4], r, K[0] === 'mg' ? { d: .5 } : {});
      if (d > 45) B.hit(v, o, 'shotFar', t + d / 900, .55 * clamp((d - 45) / 60, 0, 1), r);
      if (K[0] === 'sniper') this._duck(2, t, .1);
    });
  },
  whiz(B, pos) { at(this, pos, { ref: 10, rv: .08, prio: 1 }, (v, o, t) => B.hit(v, o, 'whiz', t, .8, rnd(.95, 1.3))); },
  hit(B, pos, kind) {
    at(this, pos, { ref: 15, rv: .2, prio: 1 }, (v, o, t) => {
      const r = rnd(.92, 1.1);
      if (kind === 'armor') { B.hit(v, o, 'hitMetal', t, .6, 1.12 * r); B.hit(v, o, 'hitFlesh', t, .4, r); }
      else if (kind === 'body') { B.hit(v, o, 'hitFlesh', t, .9, r); B.hit(v, o, 'hitMetal', t, .14, 1.3); }
      else if (kind === 'head') { B.hit(v, o, 'hitMetal', t, .65, 1.45 * r, { d: .3 }); B.hit(v, o, 'hitFlesh', t, .75, 1.15); }
      else if (kind === 'metal') { B.hit(v, o, 'hitMetal', t, .8, r); if (Math.random() < .35) B.hit(v, o, 'rico', t + .02, .42, r); }
      else if (kind === 'glass') B.hit(v, o, 'glass', t, .75, r);
      else { B.hit(v, o, 'hitConcrete', t, .34, 1.1 * r); if (Math.random() < .15) B.hit(v, o, 'rico', t + .02, .3, r); }
    });
  },
  bodyFall(B, pos) { at(this, pos, { ref: 14, rv: .2, prio: 1 }, (v, o, t) => { B.hit(v, o, 'bodyFall', t + .1, .9, rnd(.92, 1.08)); B.hit(v, o, 'rattle', t, .3, .9); B.hit(v, o, 'magOut', t + rnd(.35, .5), .4, .7); }); },
  trooperStep(B, pos) { at(this, pos, { ref: 8, rv: .1, prio: 1, min: .01 }, (v, o, t) => { B.hit(v, o, 'stepHard', t, .5, rnd(.85, 1)); if (Math.random() < .5) B.hit(v, o, 'rattle', t + .02, .16, rnd(.9, 1.2)); }); },
  grenade(B, pos) { at(this, pos, { ref: 10, rv: .2, prio: 1 }, (v, o, t) => { for (const [dt, g] of [[0, 1], [.28, .6], [.47, .4], [.6, .25]]) B.hit(v, o, 'hitMetal', t + dt * rnd(.95, 1.05), .3 * g, rnd(1.7, 2), { d: .25 }); }); },
  door(B, pos) { at(this, pos, { ref: 30, rv: .5, prio: 2, min: .002 }, (v, o, t) => { B.hit(v, o, 'hull', t, .5, .7); B.hit(v, o, 'door', t + .05, 1.2, .86); B.hit(v, o, 'creak', t + .5, .5, .8); B.hit(v, o, 'land', t + 3, .7, .8); }); this._duck(3, this._now() + 3, .3); },
  // 冰：結凍的細碎裂聲、整尊倒地碎掉、氮氣管爆開、鋼門砸上去
  iceCrack(B, pos) { at(this, pos, { ref: 14, rv: .3, prio: 1 }, (v, o, t) => { for (let i = 0; i < 3; i++) B.hit(v, o, 'glass', t + i * rnd(.03, .08), .28, rnd(1.5, 2.1), { d: .22, hp: 1400 }); B.hit(v, o, 'creak', t, .3, 1.9, { d: .4 }); }); },
  iceBreak(B, pos, k) { const g = clamp(num(k, 1), .4, 1.6); at(this, pos, { ref: 18, rv: .35, prio: 2 }, (v, o, t) => { B.hit(v, o, 'glass', t, .8 * g, rnd(.72, .86)); B.hit(v, o, 'glass', t + .05, .5 * g, rnd(1.2, 1.5)); B.hit(v, o, 'debris', t + .02, .55 * g, rnd(1.2, 1.4), { d: 1 }); if (g > 1) B.hit(v, o, 'bodyFall', t, .7, .9); }); },
  coldBurst(B, pos, k) { const g = clamp(num(k, 1), .5, 2); at(this, pos, { ref: 26, rv: .45, prio: 2 }, (v, o, t) => { B.hit(v, o, 'hull', t, .5 * g, 1.3); B.hit(v, o, 'hiss', t, 1.1 * g, rnd(.8, .95)); B.hit(v, o, 'boostOn', t, .5 * g, 1.35, { hp: 500 }); B.hit(v, o, 'glass', t + .06, .35, 1.6, { hp: 1200 }); if (g > 1.5) B.hit(v, o, 'explL', t, .7, .6, { lp: 500 }); }); },
  // 蒼焰的槍：低而重的一發；舉槍前的伺服聲
  azureShot(B, pos) { at(this, pos, { ref: 34, rv: .4, prio: 2 }, (v, o, t) => { B.hit(v, o, 'railgun', t, .62, rnd(.82, .92), { d: .5 }); B.hit(v, o, 'cannon', t, .55, rnd(1.15, 1.3), { d: .4 }); B.hit(v, o, 'casing', t + .16, .1, .5); }); },
  azureUp(B, pos) { at(this, pos, { ref: 40, rv: .45, prio: 2 }, (v, o, t) => { B.hit(v, o, 'servo', t, 1, .62); B.hit(v, o, 'servo', t + .22, .7, .8); B.hit(v, o, 'creak', t + .05, .5, .8); B.hit(v, o, 'load', t + .34, .9, .75); }); },
  cannon(B, pos) { at(this, pos, { ref: 34, rv: .4, prio: 2 }, (v, o, t) => { B.hit(v, o, 'cannon', t, .8, rnd(.9, 1), { d: .7 }); B.hit(v, o, 'mg', t, .5, .7, { d: .3 }); }); },
  slam(B, pos) { at(this, pos, { ref: 30, rv: .5, prio: 2 }, (v, o, t) => { B.hit(v, o, 'hull', t, 1.2, .7); B.hit(v, o, 'land', t, 1, .8); B.hit(v, o, 'door', t + .02, .8, 1.1); B.hit(v, o, 'debrisMetal', t + .1, .8, .85); B.hit(v, o, 'creak', t + .3, .5, .7); }); this._duck(4, this._now(), .25); },
  // 主角機甦醒：原本的和聲與伺服聲保留，真實的充能、點火與鋼鐵重擊疊上去
  mechBoot(B, pos) { at(this, pos, { ref: 40, rv: .5, prio: 2, min: .002 }, (v, o, t) => { B.hit(v, o, 'load', t, .7, .7); for (let i = 0; i < 5; i++) B.hit(v, o, 'servo', t + .5 + i * .45, .5, .7 + i * .05); B.hit(v, o, 'charge', t + .4, .6, .62); B.hit(v, o, 'explL', t + 3, 1, .7); B.hit(v, o, 'boostOn', t + 3, .9, .75); }); return false; },
};
