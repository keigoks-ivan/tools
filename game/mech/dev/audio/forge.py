"""遊戲配樂的樂團：高增益電吉他、重鼓組、失真貝斯、合成器，加上真弦樂、銅管與合唱。
每首輸出三層同步循環（calm 潛伏／drive 推進／full 全力）；三層共用同一條壓縮曲線，疊起來就是完整混音。
用法：python dev/audio/forge.py <取樣目錄> <取樣索引.json> <輸出目錄> [曲名…]；環境 WAV=另存完整混音 wav 的目錄
"""
import sys, os, json, numpy as np
from scipy.signal import lfilter, resample_poly, fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orch import *
from compose import choir_note, riser, subdrop, save, chord
from forge_songs import cues
import voice

def T(n): return np.arange(n) / SR
def peak(x, f, g, q=1.):
    """鐘形等化。"""
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; a = np.sin(w) / 2 / q; c = -2 * np.cos(w); b0 = [1 + a * A, c, 1 - a * A]; a0 = [1 + a / A, c, 1 - a / A]
    return lfilter(np.array(b0) / a0[0], np.array(a0) / a0[0], x, axis=0)
def saw(f, n, ph=0.):
    """去混疊的鋸齒波；f 可以是逐取樣的頻率。"""
    dt = np.broadcast_to(np.asarray(f, float) / SR, (n,)); p = (ph + np.cumsum(dt)) % 1; y = 2 * p - 1; a = p < dt; u = p[a] / dt[a]; y[a] -= 2 * u - u * u - 1; a = p > 1 - dt; u = (p[a] - 1) / dt[a]; y[a] -= u * u + 2 * u + 1; return y
def sweep(x, fc):
    """截止頻率隨時間移動的低通：在幾個固定濾波器之間交叉淡接。"""
    F = np.array([150, 300, 600, 1200, 2400, 4800, 9600, 16000.]); k = np.clip(np.interp(np.log2(fc), np.log2(F), np.arange(len(F))), 0, len(F) - 1); y = np.zeros_like(x)
    for i, f in enumerate(F):
        w = np.maximum(0, 1 - np.abs(k - i))
        if w.any(): y += (w if x.ndim == 1 else w[:, None]) * filt(x, 'low', f)
    return y
def edge(y, a=.003, r=.02):
    n = len(y); i, j = max(1, int(a * SR)), max(1, int(r * SR)); e = np.ones(n); e[:i] = np.linspace(0, 1, i); e[-j:] *= np.linspace(1, 0, j); return y * (e if y.ndim == 1 else e[:, None])

# ── 電吉他：撥弦模型 → 前級推中頻 → 兩段破音 → 喇叭箱
def pluck(m, dur, mute, r):
    f = mtof(m); N = SR / f; t60 = .30 if mute else 4.5; b = .55 if mute else .16; g = 10 ** (-3 / (f * t60)); D = N - 0; N0 = int(D); fr = D - N0
    h = np.convolve([b / 2, 1 - b, b / 2], [1 - fr, fr]) * g; a = np.zeros(N0 + 3); a[0] = 1; a[N0 - 1:N0 + 3] -= h
    n = int(dur * SR); x = np.zeros(n); L = min(n, int(N)); e = r.normal(0, 1, L); e = lfilter([.45], [1, -.55], e); q = int(.14 * N); e[q:] -= .8 * e[:L - q].copy(); x[:L] = e
    y = lfilter([1], a, x); return y / (np.abs(y[:int(.05 * SR)]).max() + 1e-9)
def amp(x, gain=26, bright=1.):
    x = filt(x, 'high', 105); x = x + 1.5 * filt(filt(x, 'high', 550, 1), 'low', 1500, 1); u = resample_poly(x, 4, 1); u = np.tanh(gain * u + .12) - np.tanh(.12)
    from scipy.signal import butter as B, sosfilt as S
    u = S(B(1, 90, 'high', fs=SR * 4, output='sos'), u); u = np.tanh(2.6 * u + .25 * np.abs(u)); y = resample_poly(u, 1, 4)[:len(x)]
    y = filt(y, 'high', 82); y = peak(y, 120, 2.5, 1); y = peak(y, 210, 2.5, .9); y = peak(y, 480, -2, .8); y = peak(y, 1500, -1.5, 1); y = peak(y, 2900, 3 * bright, 1); return filt(filt(y, 'low', 4900, 4), 'low', 7600)
# ── 鼓組
def kick(v=1.):
    n = int(.42 * SR); t = T(n); f = 47 + 150 * np.exp(-t / .021) + 45 * np.exp(-t / .07); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .13); c = np.random.default_rng(1).normal(0, 1, n) * np.exp(-t / .0035); y = np.tanh(2.4 * y) + .55 * filt(c, 'high', 2200)
    y = peak(peak(y, 62, 3, 1), 3800, 4, 1); return edge(np.tanh(y * 1.3) * v, .0005, .05)
def snare(v, r):
    n = int(.36 * SR); t = T(n); y = .9 * np.sin(2 * np.pi * np.cumsum(188 + 70 * np.exp(-t / .012)) / SR) * np.exp(-t / .075) + .45 * np.sin(2 * np.pi * 331 * t) * np.exp(-t / .05)
    w = r.normal(0, 1, n); y += .85 * filt(filt(w, 'high', 1500), 'low', 9500) * np.exp(-t / .085) + .5 * filt(w, 'high', 5000) * np.exp(-t / .012); return edge(np.tanh(1.9 * y) * v, .0004, .06)
def hat(v, op, r):
    n = int((.42 if op else .07) * SR); t = T(n); y = sum(np.sign(np.sin(2 * np.pi * f * t + i)) for i, f in enumerate((2960, 4115, 5140, 6330, 7710, 8960))) / 6 + .7 * r.normal(0, 1, n); return edge(filt(y, 'high', 7600, 4) * np.exp(-t / (.13 if op else .017)) * v, .0005, .01)
def crash(d, r):
    n = int(d * SR); t = T(n); y = sum(np.sin(2 * np.pi * f * t * (1 + .0004 * i) + i * i) for i, f in enumerate((3170, 4230, 4910, 5630, 6480, 7350, 8420, 9730, 11200))) / 9 + 1.3 * r.normal(0, 1, n)
    return edge(filt(filt(y, 'high', 3200), 'low', 14000) * (np.exp(-t / (d * .22)) + .8 * np.exp(-t / .03)) * .5, .0005, .3)
def tom(f0, v, r):
    n = int(.6 * SR); t = T(n); y = np.sin(2 * np.pi * np.cumsum(f0 * (1 + .55 * np.exp(-t / .03))) / SR) * np.exp(-t / .19) + .25 * filt(r.normal(0, 1, n), 'low', 3000) * np.exp(-t / .02); return edge(np.tanh(2 * y) * v, .0005, .08)

class Bus:
    def __init__(s, n): s.d = np.zeros((n, 2), np.float32); s.w = np.zeros((n, 2), np.float32); s.p = np.zeros((n, 2), np.float32)
    def add(s, x, t, g=1., pan=0., wet=.2, duck=False, delay=0.):
        i = int(round(t * SR)); j = max(0, -i); i = max(0, i); n = min(len(x) - j, len(s.d) - i)
        if n <= 0: return
        y = x[j:j + n]; y = y[:, None].repeat(2, 1) if y.ndim == 1 else y; y = y * (np.cos((pan + 1) * np.pi / 4) * 1.414 * g, np.sin((pan + 1) * np.pi / 4) * 1.414 * g)
        (s.p if duck else s.d)[i:i + n] += y; s.w[i:i + n] += y * wet
        if delay:
            for k in range(1, 5):
                a = i + int(delay * k * SR); q = min(n, len(s.d) - a)
                if q > 0: s.w[a:a + q] += .12 * .55 ** k * y[:q, ::1 if k % 2 else -1]; (s.p if duck else s.d)[a:a + q] += .30 * .55 ** k * y[:q, ::-1 if k % 2 else 1] * ((1.4, .4) if k % 2 else (.4, 1.4))

# 吉他音型：每格十六分；數字＝離根音幾個半音，o＝放開、m＝悶音、-＝延續、.＝休止
RIFF = {
 'iron': '0m 0m 0m 3o - 0m 0m 5o - 0m 0m 6o 5o - 3o - | 0m 0m 0m 3o - 0m 0m 7o - 0m 0m 8o - 7o 5o 3o',
 'gallop': '0m . 0m 0m 0m . 0m 0m 0o - - 0m 0o - 0m 0m | 0m . 0m 0m 0m . 0m 0m 3o - - 5o - - 7o -',
 'push': '0o - - 0o - - 0o - - - 0o - 0o - - - | 0o - - 0o - - 0o - - - 0o - 0o - 0o -',
 'long': '0o - - - - - - - - - - - - - - - ', 'stab': '0o - . . . . 0o - . . . . 0o - . . | 0o - . . . . 0o - . . 3o - 5o - 0o -'}
KIT = {  # K 大鼓 S 小鼓 h 閉鈸 o 開鈸 t 筒鼓 B 戰鼓
 'rock': dict(K='x..x..x.x..x.xx.', S='....X.......X..g', h='x.x.x.x.x.x.x.x.'), 'double': dict(K='xxxxxxxxxxxxxxxx', S='....X.......X...', h='x...x...x...x...', o='..x...x...x...x.'),
 'drive': dict(K='x..x..x..xx.x..x', S='....X.......X...', o='x...x...x...x...', h='..x...x...x...x.'), 'half': dict(K='x......x..x....x', S='........X.......', h='x...x...x...x...', B='x.....x...x.....'),
 'four': dict(K='x...x...x...x...', S='....X.......X...', o='..x...x...x...x.', h='xxxxxxxxxxxxxxxx', B='x...............'), 'fourB': dict(K='x...x...x...x...', h='x.xxx.xxx.xxx.xx', B='x.....x.....x...'),
 'break': dict(K='x.........x..x..', S='....X..g.g..X..g', h='x.xxx.xxx.xxx.xx'), 'break2': dict(K='x..x......x.....', S='....X..g....X.gg', o='x.......x.......', h='..x.x.x...x.x.x.'), 'war': dict(K='x......x..x.....', B='x..x..x.x..x.xxx', h='x.x.x.x.x.x.x.x.'), 'warK': dict(K='x..x..x...x.x.xx', S='........X.......', B='x..x..x.x..x.xxx', h='x...x...x...x...'),
 'tick': dict(T='x.x.x.x.x.x.x.x.', B='x..............x'), 'pulse': dict(B='x...........x...', h='x...x...x...x...'), 'none': {}}
CUES = cues()   # 段落編制字母：g 節奏吉他 b 貝斯 a 琶音 p 鋪底 c 合唱 y 合唱短喊 s 弦樂十六分 h 銅管 l 主奏 v 弦樂旋律 k 鋼琴 w 鋸齒和弦 r 段尾爬升
ARP = ((0, 2, 1, 3, 2, 4, 1, 3, 0, 2, 4, 3, 1, 3, 2, 4), (0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 4, 3, 2, 1, 2), (0, 3, 1, 4, 0, 3, 2, 4, 1, 3, 0, 4, 2, 3, 1, 4), (4, 2, 3, 1, 4, 2, 3, 0, 4, 1, 3, 2, 4, 1, 2, 0))
# 混音表：每組樂器的目標響度
MIX = dict(kick=-20, snare=-19.5, hat=-31, cym=-27, war=-23, sub=-23, bass=-21.5, gtr=-16.5, lead=-16.5, tune=-20.5, horn=-20.5, brass=-20.5, str=-23.5, choir=-21.5, saw=-21, pad=-24, arp=-25.5, pno=-21.5, low=-25, fx=-28, fem=-19, ctr=-24, perc=-31)
TOP = 81   # 任何旋律樂器的最高音（A5）
LONG = ('fem', 'ctr', 'choir')   # 用長殘響的樂器
class Song:
    def __init__(s, O, name):
        s.O = O; s.name = name; c = s.c = CUES[name]; s.r = np.random.default_rng(seed_of(name)); s.spb = 60 / c['bpm']; s.st = s.spb / 4; s.tr = c['tr']; s.bars = 8 * len(c['form']); s.L = s.bars * 4 * s.spb + 3 * c['once']; s.n = int(round(s.L * SR)); s.N = s.n + 7 * SR
        s.bus = {}; s.kicks = []
        s.H = [((r + s.tr + f[5]) % 12, q) for f in c['form'] for r, q in map(chord, f[2].split())]
    def g(s, layer, group):
        k = (layer, group)
        if k not in s.bus: s.bus[k] = Bus(s.N)
        return s.bus[k]
    def on(s, i, flag): return flag in s.c['form'][i // 8][4]
    def t(s, bar, step=0): return bar * 4 * s.spb + step * s.st
    def root(s, i, lo): return lo + (s.H[i][0] - lo) % 12
    def voice(s, i, lo=57):
        r, q = s.H[i]; return sorted(lo + (r + x - lo) % 12 for x in q)
    def sect(s, b, grp, k, m, t, d, v, g, pan=0, n=2, wet=.35, duck=False):
        for j in range(n):
            y, pre = s.O.note(k, m, d, min(1, max(.05, v + s.r.normal(0, .04))), det=s.r.normal(0, 5) if n > 1 else 0, pick=j); s.g(b, grp).add(y, t - pre + s.r.normal(0, .003) + abs(s.r.normal(0, .006)) * (j > 0), g / n ** .6, pan + (j - (n - 1) / 2) * .25, wet, duck)
    # ── 鼓
    def drums(s):
        r = s.r; D = s.g('drive', 'kick'); Sn = s.g('drive', 'snare'); Hh = s.g('drive', 'hat'); F = s.g('full', 'war'); Cy = s.g('full', 'cym'); K = kick(); hum = lambda: r.normal(0, .0015)
        for i in range(s.bars):
            P = KIT[s.c['form'][i // 8][0]]; k = i % 8
            fill = (i // 8) % 3
            for z, pat in P.items():
                pat = list(pat)
                if P.get('K'):
                    if z == 'K' and k % 2 and pat[14] == '.': pat[14 if k % 4 == 1 else 10] = 'x'
                    if z == 'K' and k == 3: pat[12:] = '..x.'
                    if z == 'S' and k % 2: pat[7] = pat[7] if pat[7] != '.' else 'g'; pat[9] = pat[9] if pat[9] != '.' else 'g'
                    if z == 'S' and k == 3: pat[13:] = 'gxX'
                    if z == 'h' and k % 4 == 2: pat[6] = '.'
                for j, x in enumerate(pat):
                    if x == '.' or (k == 7 and j >= 8 and z in 'KSho') or (s.c['once'] and i >= s.bars - 3 and (i > s.bars - 3 or j)): continue
                    t = s.t(i, j) + hum(); a = (1 if j % 4 == 0 else .84) * r.uniform(.93, 1.04)
                    if z == 'K': D.add(K, t, .95 * a, 0, .02); s.kicks.append(t)
                    elif z == 'S':
                        if x == 'g': Sn.add(snare(1, r), t, .16, .05, .2)
                        else: Sn.add(snare(1, r), t, .74 * a, .03, .34); Sn.add(s.O.hit('Low', .95, ['vl3', 'vl4'], -2, .5), t, .42, 0, .45)
                    elif z in 'ho': Hh.add(hat(1, z == 'o', r), t, (.30 if z == 'o' else .22) * (a if j % 4 else a * 1.25), .32, .05)
                    elif z == 'T': s.g('calm', 'hat').add(s.O.hit('sticks', .5, ['_mf', '_f'], 5, .2), t, .3 * (1 if j % 4 == 0 else .55), (-.3, .3)[j // 2 % 2], .3)
                    elif z == 'B': s.war(s.g('drive' if P.get('K') else 'calm', 'war'), t, .7 * a)
            if P.get('K') and k >= 4:                             # 後半段：搖鈴十六分、小鼓疊拍手
                for j in range(16): s.g('drive', 'perc').add(edge(filt(r.normal(0, 1, int(.05 * SR)), 'high', 7500) * np.exp(-T(int(.05 * SR)) / .016), .004, .01), s.t(i, j) + hum(), (.5, .22, .34, .26)[j % 4], -.45, .12)
                if P.get('S') and k < 7:
                    for j in range(16):
                        if P['S'][j] == 'X':
                            for q in range(4): s.g('drive', 'perc').add(edge(filt(r.normal(0, 1, int(.12 * SR)), 'high', 1100) * np.exp(-T(int(.12 * SR)) / (.012 if q < 3 else .05)), .001, .01), s.t(i, j) + q * .009, .55, .25, .35)
            if k == 7 and P.get('K') and not s.c['once'] and fill:            # 過門二：小鼓漸強；過門三：三下重擊後留白
                if fill == 1:
                    for j in range(16): Sn.add(snare(1, r), s.t(i, 8 + j / 2) + hum(), .14 + .035 * j, 0, .3)
                    D.add(K, s.t(i, 8), .9, 0, .02); s.kicks.append(s.t(i, 8))
                else:
                    for j in (8, 11, 14): D.add(K, s.t(i, j), .95, 0, .02); s.kicks.append(s.t(i, j)); s.war(F, s.t(i, j), .95); Sn.add(snare(1, r), s.t(i, j), .6, 0, .5)
            elif k == 7 and P.get('K') and not s.c['once']:       # 過門一：筒鼓由高滾到低，加小鼓
                D.add(K, s.t(i, 8), .9, 0, .02); s.kicks.append(s.t(i, 8))
                for j in range(8): Sn.add(tom((205, 205, 165, 165, 128, 128, 92, 92)[j], 1, r), s.t(i, 8 + j) + hum(), .52 + .04 * j, (.5, .5, .2, .2, -.2, -.2, -.5, -.5)[j], .3); Sn.add(snare(1, r), s.t(i, 8 + j) + hum(), .22 + .05 * j, 0, .3)
            if k == 0: Cy.add(crash(2.6, r), s.t(i), .5, -.35, .2); Cy.add(s.O.hit('clash', 1, ['fff_loose', 'ff_loose'], 0, 4), s.t(i), .5, .2, .3); s.g('full', 'sub').add(subdrop(), s.t(i), .55, 0, .02); s.war(F, s.t(i), 1)
            if k == 4 and P.get('K'): Cy.add(crash(2, r), s.t(i), .4, .4, .2)
            if P.get('K') and s.on(i, 'c'):
                for j in (0, 6, 12): s.war(F, s.t(i, j), .8)
    def war(s, b, t, v):
        b.add(s.O.hit('bass', .6 + .4 * v, ['bdrum_f', 'bdrum_ff', 'bdrum3_f'], -2, 2.4), t, .62 * v, .1, .4); b.add(s.O.hit('tenor_lower', .5 + .5 * v, ['_f'], -7, 1.4), t + .004, .42 * v, -.25, .45)
    # ── 節奏吉他：左右各兩軌，整軌一起進破音
    def guitars(s):
        for tr, (pan, gain, g, b) in enumerate(((-.95, 26, .30, 'drive'), (.95, 23, .30, 'drive'), (-.75, 40, .17, 'full'), (.75, 36, .17, 'full'))):
            r = np.random.default_rng(100 * tr + seed_of(s.name) % 97); x = np.zeros(s.N); cache = {}
            for i in range(s.bars):
                if not s.on(i, 'g'): continue
                R = [q.split() for q in RIFF[s.c['form'][i // 8][1]].split('|')]; R = R[i % len(R)]; base = s.root(i, 36 if s.tr < 0 else 38)
                for j, a in enumerate(R):
                    if a in '-.': continue
                    h = 1
                    while j + h < 16 and R[j + h] == '-': h += 1
                    mute = a[-1] == 'm'; m = base + int(a[:-1]); d = h * s.st * (.8 if mute else .985); key = (m, mute, round(d, 3), int(r.integers(3)))
                    if key not in cache: rr = np.random.default_rng(key[3] + tr * 7); cache[key] = edge(sum(pluck(m + o + rr.normal(0, .025), d, mute, rr) * w for o, w in (((0, 1), (7, .85), (12, .7)) if not mute else ((0, 1), (7, .5)))) * (.42 if not mute else .62), .0006, .012)
                    p = int((s.t(i, j) + r.normal(0, .0035) + .001) * SR); y = cache[key] * r.uniform(.88, 1.06) * (1 if j % 4 == 0 else .92); q = min(len(y), s.N - p)
                    if p >= 0 and q > 0: x[p:p + q] += y[:q]
            if x.any(): s.g(b, 'gtr').add(amp(x, gain, .7 + .2 * (tr % 2)), 0, g, pan, .06)
    # ── 貝斯：乾淨的超低正弦＋破音中頻
    def bass(s):
        sty = s.c['bass']; r = s.r; D = s.g('drive', 'bass'); U = s.g('drive', 'sub'); C = s.g('calm', 'low')
        for i in range(s.bars):
            if not s.on(i, 'b'): continue
            m = s.root(i, 26); fo = s.c['form'][i // 8]; quiet = not KIT[fo[0]].get('K')
            for h in range(0, 16, 2): C.add(pulse_note(m + 12, s.st * 1.7, .16 + .04 * (i % 8), 1, 1.8), s.t(i, h), .3 * (1.2 if h % 8 == 0 else .85), 0, .06, True)
            if quiet:
                y = reese(m + 12, 4 * s.spb, (90, 420), i + 3); C.add(edge(y, .05, .08), s.t(i), .42, 0, .05, True); continue
            S = [(j, 1, 0) for j in range(16)]
            if sty == 'oct': S = [(j, 1, 12 if j % 4 == 2 else 0) for j in range(16) if j % 4 != 0 or fo[0] == 'half']
            if sty == 'saw' and fo[1]:
                R = [q.split() for q in RIFF[fo[1]].split('|')]; R = R[i % len(R)]; S = []
                for j, a in enumerate(R):
                    if a in '-.': continue
                    h = 1
                    while j + h < 16 and R[j + h] == '-': h += 1
                    S.append((j, h, int(a[:-1])))
            if sty == 'reese': S = [(0, 6, 0), (6, 4, 0), (10, 6, (0, 3, 0, -2)[i % 4])]
            for j, h, o in S:
                d = h * s.st * .96; n = int(d * SR); t = T(n); f = mtof(m + 12 + o)
                if sty == 'reese':
                    x = np.stack([saw(f * 2 ** (z / 12), n, a) + saw(f * 2 ** (-z / 12), n, a + .4) for z, a in ((.16, .1), (.21, .6))], 1); lf = 260 * 2 ** (2.6 * (.5 - .5 * np.cos(2 * np.pi * t / (s.st * 4) + j)))
                    y = np.tanh(1.8 * sweep(x, lf)) * .55
                else:
                    x = saw(f, n, .2) + .6 * saw(f * 1.004, n, .7) + .5 * np.sign(np.sin(np.pi * f * t)); y = np.tanh(1.7 * sweep(x, 350 + 2600 * np.exp(-t / .07)))[:, None].repeat(2, 1) * .5
                D.add(edge(filt(y, 'high', 95), .002, .008), s.t(i, j), .40, 0, .02, True); sub = np.sin(2 * np.pi * (f / 2 if f > 85 else f) * t); U.add(edge(np.tanh(1.4 * sub), .004, .012), s.t(i, j), .40, 0, 0, True)
    # ── 合成器
    def supersaw(s, m, d, fc, seed):
        n = int(d * SR); r = np.random.default_rng(seed); y = np.zeros((n, 2)); f = mtof(m)
        for k, z in enumerate((0, -.07, .08, -.14, .15, -.22, .23)): p = (k % 2 * 2 - 1) * (k + 1) / 9; w = saw(f * 2 ** (z / 12), n, r.random()); y[:, 0] += w * (1 - p) ** .5; y[:, 1] += w * (1 + p) ** .5
        return filt(sweep(y, fc if np.ndim(fc) else np.full(n, float(fc))), 'high', f * .7) * .16
    def synths(s):
        Pd = s.g('calm', 'pad'); Ar = s.g('calm', 'arp'); Sw = s.g('full', 'saw'); Vo = s.g('full', 'choir'); dl = s.spb * .75; cache = {}
        for i in range(s.bars):
            fo = s.c['form'][i // 8]; k = i % 8; d = 4 * s.spb; V = s.voice(i); n = int(d * SR); hot = bool(KIT[fo[0]].get('K'))
            for m in V + [V[0] - 12] + ([s.H[i][0] + 62 - 12 * (s.H[i][0] > 7) + 2] if k % 2 == 0 and 4 not in s.H[i][1] else []):   # 鋪底：濾波隨段落慢慢打開
                Pd.add(edge(s.supersaw(m, d + .12, np.linspace(500 + 170 * k, 670 + 170 * k, int((d + .12) * SR)), m + i), .06, .14), s.t(i), .34 if s.on(i, 'p') else .2, 0, .5, True)
            if s.on(i, 'w'):                                      # 鋸齒和弦：跟著重拍切
                for j, h in ((0, 3), (3, 3), (6, 4), (10, 2), (12, 4)):
                    for m in V + [V[0] + 12]:
                        dd = h * s.st * .9; q = int(dd * SR); key = (m, h)
                        if key not in cache: cache[key] = edge(s.supersaw(m, dd, 1500 + 6500 * np.exp(-T(q) / .12), m), .002, .02)
                        Sw.add(cache[key], s.t(i, j), .42, 0, .3, True)
            if s.on(i, 'a'):                                      # 琶音
                A = V + [V[0] + 12, V[1] + 12]; pat = ARP[(s.c['arp'] + (k >= 4) * 2) % 4]
                for j in range(16):
                    m = A[pat[j] % len(A)] + 12; m -= 12 * (m > TOP); op = 700 + (2200 if hot else 900) * (.4 + .6 * k / 7); q = int(.2 * SR); t = T(q); y = (saw(mtof(m), q, .1) + .7 * np.sign(np.sin(2 * np.pi * mtof(m) * t * 1.003))) * .3; y = edge(sweep(y, op * (.35 + 2.2 * np.exp(-t / .045))) * np.exp(-t / .1), .002, .03)
                    Ar.add(y, s.t(i, j), .20 * (1.25 if j % 4 == 0 else .9), (-.45, .45)[j % 2], .3, True, dl if j % 3 == 0 else 0)
            if s.on(i, 'k'):                                      # 鋼琴
                for j, z in ((0, 0), (3, 2), (6, 1), (10, 2), (12, 0)): s.sect('calm', 'pno', 'pno', V[z % len(V)] + 12, s.t(i, j), 1.6, .55 if j == 0 else .42, .42, .15, 1, .5)
                s.sect('calm', 'pno', 'pno', s.root(i, 38), s.t(i), 3, .6, .5, -.1, 1, .4)
            if s.on(i, 's'):                                      # 弦樂十六分
                for j in range(16):
                    a = .95 if j in (0, 3, 6, 10, 12) else .55; m = s.root(i, 50); u = (0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 12, 0, 7, 0, 3 + (4 in s.H[i][1]), 7)[j]
                    s.sect('drive', 'str', 'vcS', m + (u if u < 12 else 0), s.t(i, j), .16, a, .34, .35, 1, .3); s.sect('drive', 'str', 'vaS', m + 12 + (u if u < 12 else V[1] % 12 - m % 12), s.t(i, j), .16, a, .28, .05, 1, .35); s.sect('full', 'str', 'vnS', m + 24 + (u if u < 12 else 0) - 12 * (m + 24 + u % 12 > TOP), s.t(i, j), .16, a, .30, -.4, 2, .35)
            if s.on(i, 'c'):                                      # 合唱
                for z, m in enumerate(V + [V[0] + 12]): Vo.add(choir_note(m, d * .98, .75 + .25 * k / 7, i * 9 + z), s.t(i), .62, (z - 1.5) * .28, .6, True)
                Vo.add(choir_note(s.root(i, 45), d * .98, .9, i * 9 + 7), s.t(i), .6, 0, .5, True)
            if s.on(i, 'y'):                                      # 合唱短喊：跟戰鼓一起
                for j in ((0, 6, 12) if k % 2 else (0, 3, 6)):
                    for z, m in enumerate(V + [s.root(i, 45)]): Vo.add(choir_note(m, .24, 1, i * 9 + z + j), s.t(i, j), .8, (z - 1.5) * .3, .5)
            if s.on(i, 'h'):                                      # 銅管砸重拍
                m = s.root(i, 38); hits = ((0, 3), (6, 3), (12, 3)) if k % 2 else ((0, 10),)
                for j, h in hits:
                    for q, o, g in (('tbn', 0, .5), ('tbn', 7, .36), ('tuba', -12 if m > 43 else 0, .45), ('horn', 12, .34)): s.sect('full', 'brass', q if h > 4 else q + 'S', m + o, s.t(i, j), h * s.st * .95, .95, g, (.2, .25, .1, -.3)[('tbn', 'tuba', 'horn').index(q)], 2, .4)
            if s.on(i, 'r') and k == 6: s.g('full', 'fx').add(riser(8 * s.spb, i), s.t(i), .16, 0, .3); 
            if s.on(i, 'r') and k == 7: x = s.O.hit('clash', .9, ['fff_loose', 'ff_loose'], 0, 2.2)[::-1]; s.g('full', 'fx').add(x, s.t(i + 1) - len(x) / SR, .3, 0, .3)
    # ── 旋律：主奏吉他、小提琴八度、法國號低八度
    def tunes(s):
        for si, fo in enumerate(s.c['form']):
            if not fo[3]: continue
            N = []; b = 0
            for m, d in fo[3]: N.append((b, m + s.tr + fo[5], d)); b += d
            av = sum(m * d for _, m, d in N) / b; o = -12 if av > 80 else 12 if av < 59 else 0; hi = max(m for _, m, _ in N) + o; o -= 12 * (hi > TOP); hi -= 12 * (hi > TOP); N = [(b, m + o, d) for b, m, d in N]
            t0 = s.t(si * 8); s.answer(si, N, t0)
            if 'c' in fo[4] and 'v' in fo[4]: s.women(si, N, t0)
            if 'l' in fo[4]:
                n = int(32 * s.spb * SR) + SR // 4; f = np.zeros(n); e = np.zeros(n); last = None
                for b, m, d in N:
                    if m is None: continue
                    i0, i1 = int(b * s.spb * SR), min(n, int((b + d) * s.spb * SR)); u = T(i1 - i0); p = np.full(i1 - i0, float(m)); g = int(.035 * SR)
                    if last is not None: q = min(g, len(p)); p[:q] = last + (m - last) * np.linspace(0, 1, q) ** .6
                    p += .28 * np.sin(2 * np.pi * 5.6 * u) * np.clip((u - .16) / .22, 0, 1); f[i0:i1] = p; v = np.minimum(1, .25 + u / .006) * (.82 + .18 * np.exp(-u / .05)); v[-int(.018 * SR):] *= np.linspace(1, .35, int(.018 * SR)); e[i0:i1] = v; last = m
                f[f == 0] = last or 69; F_ = mtof(f)
                for pan, det, w in ((-.22, -.05, 'full'), (.22, .06, 'full')):
                    x = saw(F_ * 2 ** (det / 12), n, .3) * .5 + .35 * np.sign(np.sin(2 * np.pi * np.cumsum(F_ * 2 ** (det / 12)) / SR + 1)); y = amp(filt(x, 'low', 2600) * e, 5, .6) * np.minimum(1, e * 1.3); s.g(w, 'lead').add(edge(y, .002, .1), t0, .27, pan, .28, False, s.spb * .75)
            for b, m, d in N:
                if m is None: continue
                t = t0 + b * s.spb; L = d * s.spb * .97; sh = L < .25
                if 'v' in fo[4]: s.sect('full' if 'l' in fo[4] else 'drive', 'tune', 'vnS' if sh else 'vn', m + (12 if hi + 12 <= TOP else 0), t, L, .85, .50, -.35, 3, .45); s.sect('drive', 'tune', 'vaS' if sh else 'va', m if hi + 12 <= TOP or m < 62 else m - 12, t, L, .8, .36, .2, 2, .45)
                if 'h' in fo[4]: s.sect('full', 'horn', 'hornS' if sh else 'horn', m - 12, t, L, .9, .62, -.25, 3, .5)
                if 'k' in fo[4]: s.sect('calm', 'pno', 'pno', m + (12 if hi + 12 <= TOP else 0), t, max(1.2, L), .6, .46, 0, 1, .6)
    # 副旋律：主旋律停在長音時，用分部和弦音往下一個音接過去
    def answer(s, si, N, t0):
        hot = bool(KIT[s.c['form'][si][0]].get('K'))
        for z, (b, m, d) in enumerate(N):
            if d < 2 or z + 1 >= len(N): continue
            i = si * 8 + int(b // 4); C = [x + 12 * o for x in s.voice(i, 50) for o in (0, 1, 2)]; C.sort(); goal = N[z + 1][1]; L = [x for x in C if x < goal][-4:] if z % 2 else [x for x in C if x > goal - 12][:4][::-1]; q = int(d * 2) - 2; L = (L * 2)[:q]
            L = [x - 12 * (x > 76) for x in L]
            for j, x in enumerate(L):
                t = t0 + (b + 1 + j / 2) * s.spb; s.sect('drive', 'ctr', 'vcS', x - 12 if x > 66 else x, t, .2, .8, .5, .4, 1, .4); s.sect('drive', 'ctr', 'vaS', x, t, .2, .8, .45, .1, 2, .45)
                if hot: s.sect('full', 'ctr', 'hornS', x, t, .22, .75, .4, -.4, 1, .5)
    # 高潮女聲：三部和聲跟著主旋律走（每半小節一個音，同音連唱）；最高只到 D5
    def women(s, si, N, t0):
        P = [[], [], []]; prev = None
        for h in range(16):
            b = h * 2; i = si * 8 + h // 2; r, q = s.H[i]; C = [m for m in range(52, 75) if (m - r) % 12 in q]
            now = max(N, key=lambda n: min(n[0] + n[2], b + 2) - max(n[0], b))[1]
            while now > 73: now -= 12
            while now < 62: now += 12
            top = min((m for m in C if m >= 62), key=lambda m: abs(m - now) + (.35 * abs(m - prev) if prev else 0)); prev = top; lo = [m for m in C if m < top][::-1]
            for p, m in zip(P, (top, lo[0], lo[1])):
                if p and p[-1][1] == m and p[-1][2] < 4 and h % 4: p[-1][2] += 2
                else: p.append([b, m, 2])
        n = int((32 * s.spb + 1.2) * SR); sd = seed_of(s.name) + si * 31
        for z, p in enumerate(P):
            for q in p:                                           # 每兩小節換一口氣
                if (q[0] + q[2]) % 8 == 0: q[2] -= .4
            s.g('full', 'fem').add(voice.group(p, s.spb, n, sd + z, 5, 'a', .75, (.1, -.35, .35)[z]), t0, (1, .85, .8)[z], 0, .75)
    def render(s):
        s.drums(); s.guitars(); s.bass(); s.synths(); s.tunes(); duck = np.ones(s.N); w = int(.17 * SR); g = .28 + .72 * np.linspace(0, 1, w) ** 1.4
        for t in s.kicks: x = max(0, int(t * SR)); m = min(w, s.N - x); duck[x:x + m] = np.minimum(duck[x:x + m], g[:m])
        room, big, S = hall(1.7, 7000, 5, .012), hall(3.0, 5600, 11, .028), {k: np.zeros((s.n, 2)) for k in ('calm', 'drive', 'full')}; s.log = {}
        for (k, grp), b in s.bus.items():
            dk = duck if k != 'calm' else .45 + .55 * duck; x = b.d + b.p * dk[:, None]; x = x + .55 * np.stack([fftconvolve(filt(b.w[:, c], 'high', 170), (big if grp in LONG else room)[:, c])[:s.N] for c in range(2)], 1) * (.35 + .65 * dk[:, None])
            if s.c['once']: y = x[:s.n].copy(); y[-SR:] *= np.linspace(1, 0, SR)[:, None] ** 1.5
            else: y = x[:s.n].copy(); y[:s.N - s.n] += x[s.n:]
            y = np.vstack([y[-SR // 2:], y]); y = filt(y, 'high', 30 if grp in ('kick', 'sub', 'war', 'low') else 90); y = y[SR // 2:]
            if not y.any(): continue
            # 每組樂器先量「有在演奏時」的響度，再推到混音表上的位置
            L = 20 * np.log10(np.sqrt(np.sort((y ** 2).mean(1).reshape(-1, 1)[:len(y) // 4410 * 4410].reshape(-1, 4410).mean(1))[-max(1, len(y) // 4410 // 4):].mean()) + 1e-9) if grp == 'sub' else lufs(y)
            S[k] += y * db(MIX[grp] + s.c.get('mix', {}).get(grp, 0) + (-3 if (k, grp) == ('full', 'gtr') else 0) - L); s.log[k[0] + '.' + grp] = round(L, 1)
        return S
def master(S, target=-13.5):
    """三層一起量、一起壓，再拆回三層：疊起來就等於母帶。"""
    mix = lambda: .65 * S['calm'] + S['drive'] + S['full']; g = db(-13 - lufs(mix())); S = {k: v * g for k, v in S.items()}; x = mix(); y = glue(x, -15, 2.4, .010, .14); G = (np.abs(y).max(1) + 1e-6) / (np.abs(x).max(1) + 1e-6); G = np.convolve(np.concatenate([G[-200:], G, G[:200]]), np.ones(65) / 65, 'same')[200:-200]
    S = {k: v * G[:, None] for k, v in S.items()}; g = db(target - lufs(mix())); S = {k: v * g for k, v in S.items()}
    a = np.abs(mix()).max(1); lim = .86; h = 64; K = int(np.ceil(len(a) / h)); p = np.pad(a, (0, K * h - len(a))).reshape(K, h).max(1); need = np.minimum(1, lim / np.maximum(p, 1e-6)); need = np.minimum.reduce([np.roll(need, j) for j in range(-3, 2)]); out = np.ones(K); c = 1.
    for _ in range(2):
        for i in range(K): c = min(need[i], c + (1 - c) * .045); out[i] = c
    G = np.interp(np.arange(len(a)), (np.arange(K) + .5) * h, out); return {k: v * G[:, None] for k, v in S.items()}
def make(a):
    name, root, idx, out, wav = a; import time; t0 = time.time(); s = Song(Orch(root, idx), name); S = master(s.render(), -19 if name == 'fail' else -16 if s.c['one'] else -13.5); L = round(s.L * 32000) / 32000; m = .65 * S['calm'] + S['drive'] + S['full']
    info = dict(n=name, len=round(L, 6), bpm=s.c['bpm'], lufs=round(lufs(m), 1), pk=round(float(np.abs(m).max()), 2), **{k: round(lufs(v), 1) for k, v in S.items()})
    if s.c['one']: S = {'': m}
    for k, y in S.items(): save(np.clip(y, -1, 1), f'{out}/{name}{k and "-" + k}.mp3', not s.c['once'], {'': 128, 'calm': 64, 'drive': 96, 'full': 96}[k])
    if wav:
        from scipy.io import wavfile
        wavfile.write(f'{wav}/{name}.wav', SR, np.clip(m, -1, 1).astype(np.float32)); [wavfile.write(f'{wav}/{name}-{k}.wav', SR, y.astype(np.float32)) for k, y in S.items() if k]
    info['bytes'] = sum(os.path.getsize(f'{out}/{name}{k and "-" + k}.mp3') for k in S); info['sec'] = round(time.time() - t0); return info
if __name__ == '__main__':
    root, idx, out = sys.argv[1:4]; W = os.environ.get('WAV'); names = sys.argv[4:] or list(CUES); os.makedirs(out, exist_ok=True)
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(min(3, len(names))) as ex:
        for i in ex.map(make, [(n, root, idx, out, W) for n in names]): print(json.dumps(i), flush=True)
