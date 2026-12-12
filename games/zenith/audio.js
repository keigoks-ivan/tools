// Original score in F# minor. Each voicing starts with the sub-bass note.
// The top line uses eighths: zero ties the previous note, -1 is a rest.
const chords = {
  f: [30, 54, 57, 61, 68], d: [38, 54, 57, 61, 64],
  a: [33, 52, 57, 61, 71], e: [40, 52, 56, 59, 66],
  b: [35, 54, 57, 62, 66], c: [37, 53, 56, 59, 61],
};
const ascent = [
  [73, 0, 0, 69, 68, 0, 66, 0], [64, 0, 66, 0, 0, -1, 69, 71],
  [73, 0, 76, 0, 0, 73, 71, 0], [68, 0, 0, -1, 64, 66, 68, 0],
  [69, 0, 0, 73, 76, 0, 78, 0], [78, 0, 76, 0, 73, 0, 0, -1],
  [74, 0, 73, 0, 71, 0, 69, 0], [68, 0, 0, 65, 61, 0, -1, 68],
];
const eclipse = [
  [66, 0, 0, -1, 69, 68, 66, 0], [73, 0, 0, 71, 69, 0, -1, 68],
  [69, 0, 0, 66, 62, 0, 64, 0], [65, 0, -1, 68, 73, 0, 0, -1],
  [78, 0, 0, 76, 73, 0, 0, -1], [76, 0, 74, 0, 73, 71, 68, 0],
  [69, 0, 71, 73, 74, 0, 0, 69], [68, 0, 0, -1, 65, 0, 68, 73],
];
const phrases = {
  A: ['fdaefdbc', ascent],
  B: ['ffbcfedc', eclipse],
};
const hz = pitch => 440 * 2 ** ((pitch - 69) / 12);
const cooldown = { fire: .055, hit: .075, boom: .11, damage: .23, lock: .36, roll: .35, launch: .6, wave: 1, salvo: 1, evade: .7 };

export class FlightAudio {
  constructor() {
    this.enabled = false;
    this.mode = 'menu';
    this.section = 'menu';
    this.step = 0;
    this.boost = 0;
    this.token = 0;
  }

  async enable() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return false;
    const token = ++this.token;
    try {
      this.ctx ??= new Context({ latencyHint: 'interactive' });
      await this.ctx.resume();
      if (this.token !== token) return this.enabled;
      this.enabled = this.ctx.state === 'running';
      if (this.enabled && !this.bus) this.start();
    } catch {
      if (this.token === token) this.mute();
    }
    return this.enabled;
  }

  mute() {
    this.token++;
    this.enabled = false;
    this.stop();
  }

  setState(mode) {
    if (this.mode === mode) return;
    this.stop();
    this.mode = mode;
    if (mode !== 'pause' && mode !== this.section) {
      this.section = mode;
      this.step = 0;
      this.boost = 0;
    }
    if (this.enabled) this.start();
  }

  stop() {
    if (!this.bus) return;
    clearInterval(this.clock);
    this.clock = null;
    const now = this.ctx.currentTime;
    const { master, wind } = this.bus;
    this.bus = null;
    master.gain.setTargetAtTime(0, now, .007);
    wind?.stop(now + .05);
    setTimeout(() => master.disconnect(), 80);
  }

  start() {
    if (this.mode === 'pause') return;
    const c = this.ctx;
    if (!this.noise) {
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const wave = a => c.createPeriodicWave(new Float32Array(a.length), Float32Array.from(a));
      this.lead = wave([0, 1, .45, .13, .18, .13, .07, .025]);
      this.reese = wave([0, 1, .46, .29, .14, .2, .13, .11, .07, .045, .03]);
    }
    const mix = c.createDynamicsCompressor();
    mix.threshold.value = -16;
    mix.knee.value = 10;
    mix.ratio.value = 4;
    mix.attack.value = .003;
    mix.release.value = .16;
    const master = c.createGain();
    master.gain.value = .64;
    mix.connect(master).connect(c.destination);
    const bpm = this.mode === 'menu' ? 104 : this.mode === 'boss' ? 176 : 166;
    this.tick = 15 / bpm;

    // Two quiet, offset reflections on the upper voices leave the centre clear.
    const sky = c.createGain();
    sky.connect(mix);
    for (const side of [-1, 1]) {
      const delay = c.createDelay();
      delay.delayTime.value = this.tick * (side < 0 ? 3 : 5);
      const level = c.createGain();
      level.gain.value = side < 0 ? .23 : .13;
      const pan = c.createStereoPanner();
      pan.pan.value = side * .72;
      sky.connect(delay).connect(level).connect(pan).connect(mix);
    }
    this.bus = { master, mix, sky };
    this.lastFx = {};
    this.next = c.currentTime + .025;

    if (this.mode === 'win' || this.mode === 'loss') {
      this.coda(this.mode === 'win', this.next);
      return;
    }
    if (this.mode !== 'menu') {
      const wind = c.createBufferSource(), band = c.createBiquadFilter(), level = c.createGain();
      wind.buffer = this.noise;
      wind.loop = true;
      band.type = 'bandpass';
      band.Q.value = .66;
      band.frequency.value = 125;
      level.gain.value = 0;
      wind.connect(band).connect(level).connect(mix);
      wind.start();
      Object.assign(this.bus, { wind, band, level });
      this.setBoost(this.boost);
    }
    this.schedule();
    this.clock = setInterval(() => this.schedule(), 45);
  }

  setBoost(amount) {
    this.boost = Math.max(0, Math.min(1, amount || 0));
    const bus = this.bus;
    if (!bus?.wind || bus.power === this.boost) return;
    bus.power = this.boost;
    const now = this.ctx.currentTime;
    bus.band.frequency.setTargetAtTime(125 + this.boost * 590, now, .1);
    bus.level.gain.setTargetAtTime(.085 + this.boost * .14, now, .07);
  }

  // Short voices self-terminate. Noise sweeps move the filter rather than pitch.
  voice(type, at, duration, from, to, volume, attack = .003, sustain = 0, space = false) {
    const c = this.ctx;
    const noise = type === 'highpass' || type === 'bandpass' || type === 'lowpass';
    const source = noise ? c.createBufferSource() : c.createOscillator();
    const signal = noise ? c.createBiquadFilter() : source;
    if (noise) {
      source.buffer = this.noise;
      source.connect(signal);
      signal.Q.value = .78;
    }
    if (typeof type === 'string') signal.type = type;
    else signal.setPeriodicWave(type);
    signal.frequency.setValueAtTime(from, at);
    if (from !== to) signal.frequency.exponentialRampToValueAtTime(to, at + duration * (noise ? .86 : .58));
    const amp = c.createGain();
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(volume, at + attack);
    if (sustain) amp.gain.exponentialRampToValueAtTime(volume * .62, at + sustain);
    amp.gain.exponentialRampToValueAtTime(.00005, at + duration);
    signal.connect(amp).connect(space ? this.bus.sky : this.bus.mix);
    if (noise) source.start(at, Math.random() * .5);
    else source.start(at);
    source.stop(at + duration + .01);
  }

  note(pitch, time, length, volume, wave, attack = .012, space = true) {
    const frequency = hz(pitch);
    this.voice(wave, time, length, frequency, frequency, volume, attack, length * .65, space);
  }

  schedule() {
    if (!this.bus || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + .015;
    while (this.next < now + .21) {
      this.playStep(this.next, Math.floor(this.step / 16), this.step % 16);
      this.next += this.tick;
      this.step++;
    }
  }

  playStep(t, bar, i) {
    const boss = this.mode === 'boss', menu = this.mode === 'menu';
    const part = Math.floor(bar / 8) % (boss ? 4 : 6);
    const [changes, melody] = phrases[(boss ? 'BABB' : 'AABABA')[part]];
    const chord = chords[changes[bar % 8]], root = chord[0], d = this.tick;
    const breakbeat = !boss && part === 3;
    const chorus = boss || part === 2 || part === 5;
    if (i === 0) {
      for (let k = 1; k < 5; k++) {
        this.note(chord[k], t, d * 19, menu ? .048 : .029, 'triangle', d * 2);
      }
      if (menu) this.note(root, t, d * 17, .11, 'sine', .15, false);
      if (!menu && bar % 8 === 0) this.voice('highpass', t, 1.32, 3700, 8800, .085, .007, .26);
    }
    if (menu ? i % 3 === 0 : (i % 2 === 1 && (!breakbeat || i % 4 === 3))) {
      const k = [1, 3, 2, 4, 3, 2, 1, 3][Math.floor(i / 2)];
      this.note(chord[k] + 12, t, d * 1.9, chorus ? .05 : .039, 'triangle', .005);
    }
    if (menu) return;
    const fill = bar % 8 === 7;
    if (fill && i === 4) this.voice('bandpass', t, 12 * d, 380, 4600, .089, 10 * d);
    const kick = (breakbeat ? [0, 10] : boss ? [0, 3, 7, 10, 14] : bar % 2 ? [0, 6, 10] : [0, 7, 10]).includes(i);
    if (kick) {
      this.voice('sine', t, .21, 139, 43, .39, .002, .059);
      this.voice('bandpass', t, .051, 2450, 520, .108);
    }
    if ((breakbeat ? i === 8 : i === 4 || i === 12) || (fill && i >= 13)) {
      const gain = i > 12 ? (i - 11) * .18 : 1;
      this.voice('triangle', t, .12, 212, 156, .16 * gain, .002, .034);
      this.voice('bandpass', t, .215, 3200, 1400, .265 * gain, .002, .038);
    }
    if (!breakbeat && (i % 2 === 0 || (chorus && i % 4 === 3))) {
      const offbeat = i % 4 === 2;
      this.voice('highpass', t, offbeat ? .123 : .053, 6700, 8200, offbeat ? .082 : .055);
    }
    if ((breakbeat ? [0, 6, 10] : boss ? [0, 2, 3, 6, 8, 10, 13, 15] : [0, 3, 6, 8, 10, 14]).includes(i)) {
      const pitch = i === 8 ? root + 12 : i === 14 ? root + 7 : root;
      const length = d * (breakbeat ? 4.1 : boss ? 1.54 : 2.16);
      this.note(pitch, t, length, .172, 'sine', kick ? .061 : .009, false);
      this.note(pitch + 12, t, length, .085, this.reese, .011, false);
      if (chorus) this.note(pitch + 12.14, t, length, .057, this.reese, .011, false);
    }
    if (i % 2 || (!boss && (part === 0 || part === 4) && bar % 8 < 4)) return;
    const line = melody[bar % 8], pos = i / 2;
    if (line[pos] <= 0) return;
    let end = pos + 1;
    while (line[end] === 0) end++;
    const length = d * ((end - pos) * 2 + .65);
    const pitch = line[pos] - (breakbeat ? 12 : 0);
    this.note(pitch, t, length, .091, this.lead);
    if (chorus) this.note(pitch - 11.93, t, length, .066, this.lead);
  }

  coda(won, t) {
    const line = won ? [54, 61, 66, 69, 73, 78] : [61, 57, 54, 49];
    line.forEach((key, i) => this.note(key, t + i * (won ? .112 : .27), 1.7, .091, this.lead, .04));
    this.note(30, t, 2.7, .163, this.reese, .06, false);
  }

  fx(name) {
    if (!this.bus) return;
    const t = this.ctx.currentTime + .004;
    if (t - this.lastFx[name] < cooldown[name]) return;
    this.lastFx[name] = t;
    switch (name) {
      case 'launch':
        this.voice('bandpass', t, 1.45, 130, 3200, .26, .54, .77);
        this.voice('triangle', t, .97, 49, 293, .108, .16, .48);
        break;
      case 'salvo':
        this.voice('bandpass', t, .89, 185, 4800, .23, .16, .3);
        [61,66,73,78,85].forEach((pitch,i)=>this.note(pitch,t+i*.075,.46,.075,this.lead,.017));
        break;
      case 'evade':
        this.voice('bandpass', t, .53, 2800, 115, .19, .02, .18);
        this.note(90, t+.09,.34,.056,'sine');
        break;
      case 'fire':
        this.voice('triangle', t, .105, 560 + Math.random() * 87, 102, .069, .002, .022);
        this.voice('bandpass', t, .072, 2400, 660, .07);
        break;
      case 'hit':
        this.voice('bandpass', t, .104, 4500, 650, .125, .002, .023);
        this.voice('sine', t, .066, 800, 1230, .049);
        break;
      case 'boom':
        this.voice('sine', t, .65, 106, 28, .24, .006, .135);
        this.voice('lowpass', t, 1.26, 2500, 120, .46, .016, .36);
        break;
      case 'damage':
        this.voice('lowpass', t, .43, 4200, 220, .28, .004, .09);
        this.voice(this.reese, t, .41, 170, 55, .16, .005, .134);
        break;
      case 'roll':
        this.voice('bandpass', t, .74, 2300, 225, .19, .24, .4);
        this.voice('sine', t, .5, 250, 67, .073, .13, .28);
        break;
      case 'lock':
        this.note(85, t, .065, .044, 'sine', .006, false);
        this.note(90, t + .078, .102, .043, 'sine', .006, false);
        break;
      case 'wave':
        [61, 66, 73].forEach((pitch, i) => this.note(pitch, t + i * .11, .42, .09, this.lead));
        break;
    }
  }
}
