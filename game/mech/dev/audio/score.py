"""照劇情從頭寫到尾的配樂：旋律、配器、力度都逐段寫，不套公式。
兩條主題：H＝主角（D-F-A 往上爬），K＝黑犬（A-F-D 往下壓，是 H 倒過來）。
用法：python dev/audio/score.py <取樣目錄> <取樣索引.json> <輸出目錄> [曲名…]"""
import sys, os, subprocess, numpy as np
from scipy.signal import fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orch import *
from scipy.io import wavfile
import voice

TOP = 79                                   # 任何旋律最高到 G5，不出現尖的單音
H = [(0, 62, 1), (1, 65, 1), (2, 69, 2), (4, 70, 1.5), (5.5, 69, .5), (6, 65, 2), (8, 72, 1.5), (9.5, 70, .5), (10, 69, 1), (11, 65, 1), (12, 67, 3), (15, 64, 1),
     (16, 62, 1), (17, 65, 1), (18, 69, 2), (20, 74, 1.5), (21.5, 72, .5), (22, 70, 2), (24, 70, 1), (25, 69, 1), (26, 67, 1), (27, 65, 1), (28, 64, 2), (30, 61, 2)]
HC = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Gm', 'Bb', 'A']
H2 = [(0, 62, 1), (1, 62, 1), (2, 65, 2), (4, 65, 1.5), (5.5, 65, .5), (6, 62, 2), (8, 69, 1.5), (9.5, 67, .5), (10, 65, 1), (11, 60, 1), (12, 64, 3), (15, 60, 1),   # 下方和聲
      (16, 57, 1), (17, 62, 1), (18, 65, 2), (20, 70, 1.5), (21.5, 69, .5), (22, 67, 2), (24, 65, 1), (25, 65, 1), (26, 62, 1), (27, 62, 1), (28, 61, 2), (30, 57, 2)]
K = [(0, 57, 1), (1, 53, 1), (2, 50, 2), (4, 51, 1.5), (5.5, 50, .5), (6, 49, 2), (8, 57, 1), (9, 53, 1), (10, 50, 2), (12, 46, 1.5), (13.5, 49, .5), (14, 50, 2)]
KC = ['Dm', 'A', 'Dm', 'Bb']
# 六八拍版的主角旋律（單位＝八分音符，一小節六個）
W = [(0, 62, 2), (2, 65, 1), (3, 69, 3), (6, 70, 2), (8, 69, 1), (9, 65, 3), (12, 72, 2), (14, 70, 1), (15, 69, 2), (17, 65, 1), (18, 67, 5), (23, 64, 1),
     (24, 62, 2), (26, 65, 1), (27, 69, 3), (30, 74, 2), (32, 72, 1), (33, 70, 3), (36, 70, 2), (38, 69, 1), (39, 67, 2), (41, 65, 1), (42, 64, 3), (45, 61, 3)]
WK = [(0, 57, 2), (2, 53, 1), (3, 50, 3), (6, 51, 2), (8, 50, 1), (9, 49, 3), (12, 57, 2), (14, 53, 1), (15, 50, 3), (18, 46, 2), (20, 49, 1), (21, 50, 3)]
# 黑犬主題配著主角的和聲唱：一樣是往下壓的三個音，每個和弦各壓一次
K2 = [(i * 8 + o, m, d) for i, t in enumerate(((57, 53, 50), (58, 55, 50), (58, 53, 50), (57, 52, 49))) for o, m, d in zip((0, 2, 4), t, (2, 2, 4))]
WK2 = [(i * 6 + o, m, d) for i, t in enumerate(((57, 53, 50), (58, 53, 50), (57, 53, 48), (55, 52, 48), (57, 53, 50), (58, 55, 50), (58, 53, 50), (57, 52, 49))) for o, m, d in zip((0, 2, 3), t, (2, 1, 3))]
Q = {'Dm': (2, 5, 9), 'Bb': (10, 2, 5), 'F': (5, 9, 0), 'C': (0, 4, 7), 'Gm': (7, 10, 2), 'A': (9, 1, 4), 'D': (2, 6, 9), 'Am': (9, 0, 4), 'Eb': (3, 7, 10)}
def mv(L, at=0, tr=0, k=1): return [(at + b * k, m + tr, d * k) for b, m, d in L]
def near(c, lo): return sorted(lo + (p - lo) % 12 for p in Q[c])
def bass(c, lo): return lo + (Q[c][0] - lo) % 12

class Score:
    """一首曲子：單位拍→秒；每組樂器一條軌，可以畫音量曲線。"""
    def __init__(s, O, beats, spb, seed=1, tail=5):
        s.O = O; s.spb = spb; s.beats = beats; s.n = int((beats * spb + tail) * SR); s.r = np.random.default_rng(seed); s.d, s.w, s.curve, s.level = {}, {}, {}, {}
    def add(s, g, x, b, gain=1., pan=0., wet=.3, sec=0.):
        if g not in s.d: s.d[g] = np.zeros((s.n, 2), np.float32); s.w[g] = np.zeros((s.n, 2), np.float32)
        x = x[:, None].repeat(2, 1) if x.ndim == 1 else x; i = int((b * s.spb + sec) * SR); j = max(0, -i); i = max(0, i); k = min(len(x) - j, s.n - i)
        if k <= 0: return
        p = (pan + 1) * np.pi / 4; y = x[j:j + k] * (np.cos(p) * 1.414 * gain, np.sin(p) * 1.414 * gain); s.d[g][i:i + k] += y; s.w[g][i:i + k] += y * wet
    def play(s, g, inst, L, vel=.6, gain=1., pan=0., n=2, wet=.35, swell=0., leg=1.03, acc=.06):
        """一條旋律：同一樂器疊 n 位，強拍重一點，長音會往外推。"""
        for b, m, d, *v in L:
            u = vel * (v[0] if v else 1) * (1 + acc * (1 if b % 4 == 0 else 0 if b % 1 == 0 else -1))
            for j in range(n):
                y, pre = s.O.note(inst, min(m, TOP), d * s.spb * leg, float(np.clip(u + s.r.normal(0, .03), .04, 1)), det=s.r.normal(0, 4) if n > 1 else 0, pick=j)
                if swell: q = np.linspace(0, 1, len(y)); y = y * (1 - swell + swell * np.sin(np.pi * np.clip(q * 1.15, 0, 1)) ** .8)[:, None]
                s.add(g, y, b, gain / n ** .55, pan + (j - (n - 1) / 2) * .16, wet, -pre + s.r.normal(0, .005))
    def hits(s, g, folder, L, gain=1., pan=0., wet=.3, tag=None, pitch=0, dur=2.5):
        for b, v in L: s.add(g, s.O.hit(folder, v, tag, pitch, dur), b, gain * v ** 1.3, pan, wet, s.r.normal(0, .004))
    def sing(s, g, L, size=6, vow='a', gain=1., pan=0., wet=.7, breath=.05, seed=5):
        b0 = min(b for b, _, _ in L); e = max(b + d for b, _, d in L); x = voice.group([(b - b0, m, d) for b, m, d in L], s.spb, int(((e - b0) * s.spb + .6) * SR), seed, size, vow, .8, 0, breath); s.add(g, x.astype(np.float32), b0, gain, pan, wet)
    def swellup(s, b, d, g='cym', gain=1.):                 # 段落銜接：吊鈸滾奏推到底
        y = s.O.hit('susp', .9, ('roll', 'Roll', 'cresc'), 0, 4) if any('oll' in a[2] for a in s.O.perc['susp']) else None; n = int(d * s.spb * SR); t = np.arange(n) / n
        z = filt(filt(s.r.normal(0, 1, (n, 2)), 'high', 2400), 'low', 9000) * (t ** 3)[:, None] * .22; s.add(g, z, b, gain, 0, .5)
        if y is not None: s.add(g, y[:n] * (t[:len(y[:n])] ** 1.5)[:, None], b, gain * .6, 0, .5)
    def boom(s, b, gain=1., f=44):                            # 重拍底下的低頻
        n = int(1.9 * SR); t = np.arange(n) / SR; y = np.sin(2 * np.pi * np.cumsum(f + 50 * np.exp(-t / .05)) / SR) * np.exp(-t / .55) * np.minimum(1, t / .002); s.add('sub', np.tanh(y * 1.5) * .6, b, gain, 0, .05)
    def mix(s, target, hallsec, curve, bright=6500):
        ir = hall(hallsec, bright); out = np.zeros((s.n, 2)); wet = np.zeros((s.n, 2))
        for g, x in s.d.items():
            k = db(target[g] - lufs(x)); c = np.ones(s.n) * k
            if g in s.curve: P = s.curve[g]; c *= db(np.interp(np.arange(s.n) / SR / s.spb, [p[0] for p in P], [p[1] for p in P]))
            out += x * c[:, None]; wet += s.w[g] * c[:, None]
        wet = filt(wet, 'high', 170); y = out + .62 * np.stack([fftconvolve(wet[:, i], ir[:, i])[:s.n] for i in (0, 1)], 1)
        y = filt(y, 'high', 28); a = db(np.interp(np.arange(s.n) / SR / s.spb, [p[0] for p in curve], [p[1] for p in curve])); y *= a[:, None]
        y = glue(y, -17, 2, .02, .22, False); y *= db(-13.5 - lufs(y)); p = np.abs(y).max(1); w = int(.004 * SR); from scipy.ndimage import maximum_filter1d, uniform_filter1d
        G = uniform_filter1d(np.minimum(1, .89 / np.maximum(1e-9, maximum_filter1d(p, 2 * w))), w); y = y * G[:, None]; n = int(2.5 * SR); y[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5; return y

def ost(ch, at, pat, inst_lo, every=.5, acc=(0, 3, 6)):
    """弦樂快弓的固定音型：pat 是和弦音序號（可加八度），重音落在 3-3-2。"""
    out = []
    for i, c in enumerate(ch):
        V = near(c, inst_lo); V += [v + 12 for v in V]
        for j in range(int(4 / every)): out.append((at + i * 4 + j * every, V[pat[j % len(pat)]], every * .8, 1.25 if j % 8 in acc else .8))
    return out
def pads(ch, at, lo, L=4): return [(at + i * L, m, L) for i, c in enumerate(ch) for m in near(c, lo)]

# ─────────────────────────────── A 大戰史詩：真樂團，銅管扛旋律
def epic(O):
    s = Score(O, 192, 60 / 126, 11)
    # 1 回憶（0–32 拍）：豎琴、弱音弦樂，法國號獨自吹出主角旋律的前半
    s.play('horn', 'horn', mv(H[:12], 0, 0, 2), .42, n=1, wet=.8, swell=.25); s.play('pad', 'va', pads(HC[:4], 0, 55, 8), .28, n=1, wet=.6, swell=.3); s.play('pad', 'vc', [(i * 8, bass(c, 38), 8) for i, c in enumerate(HC[:4])], .3, n=2, wet=.5, swell=.3)
    for i, c in enumerate(HC[:4]): V = near(c, 50); V += [v + 12 for v in V]; s.play('harp', 'harp', [(i * 8 + j, V[(0, 1, 2, 3, 4, 3, 2, 1)[j]], 2) for j in range(8)], .4, n=1, wet=.6, pan=-.3)
    # 2 黑犬（32–64）：低弦踏步，長號與低音號把旋律倒著壓下來，一遍比一遍近
    for k in (0, 1): s.play('low', 'tbn', mv(K, 32 + 16 * k, 0), .5 + .25 * k, n=2 + k, pan=.25, swell=.15); s.play('low', 'tuba', mv(K, 32 + 16 * k, -12), .5 + .2 * k, n=1, pan=.15); s.play('low', 'cb', mv(K, 32 + 16 * k, -12), .6, n=2, pan=.3)
    s.play('run', 'vcS', ost(KC * 2, 32, (0, 0, 1, 0, 0, 1, 0, 2), 38), .5, n=2, pan=.2, wet=.25); s.play('run', 'vaS', ost(KC, 48, (0, 1, 2, 1, 0, 1, 2, 1), 50), .5, n=2, pan=-.1, wet=.25)
    s.hits('snare', 'drum3_marching', [(32 + b + o, v) for b in range(0, 32, 4) for o, v in ((0, .5), (.75, .25), (1, .35), (2, .45), (2.5, .25), (3, .35), (3.25, .2), (3.5, .3))], .8, -.1, .4)
    s.hits('war', 'giant', [(32 + b, .5 + b / 90) for b in range(0, 32, 4)], 1, 0, .4); s.swellup(58, 6)
    # 3 開戰（64–96）：法國號齊奏主角旋律，十六分弦樂往前衝
    battle(s, 64, 1); s.play('horn', 'horn', mv(H, 64), .82, n=4, wet=.45); s.play('mel', 'vn', mv(H, 64), .62, n=2, pan=-.3, swell=.1); s.play('mel', 'va', mv(H2, 64), .55, n=2, pan=-.1)
    # 4 被壓住（96–112）：全部停掉只剩黑犬與心跳，小鼓滾上去
    s.play('low', 'tbn', mv(K, 96), .9, n=3, pan=.2); s.play('low', 'tuba', mv(K, 96, -12), .9, n=2, pan=.1); s.play('pad', 'vnT', [(96, 62, 8), (96, 65, 8), (104, 62, 8), (104, 69, 8)], .4, n=1, wet=.5)
    s.hits('war', 'giant', [(96 + b, v) for b in range(0, 16, 4) for v, b in ((.9, b), (.5, b + 1))], 1, 0, .4); s.hits('snare', 'drum2', [(108 + j / 6, .1 + .8 * (j / 24) ** 1.5) for j in range(24)], .7, -.1, .4); s.swellup(104, 8, gain=1.4)
    # 5 高潮（112–176）：旋律放慢一倍，全體銅管＋女聲；後半黑犬的旋律在底下跟它對撞
    battle(s, 112, 2); s.play('horn', 'horn', mv(H, 112, 0, 2), .95, n=4, wet=.5, swell=.12); s.play('brass', 'tpt', mv(H, 112, 0, 2), .7, n=2, pan=.2, wet=.45, swell=.12); s.play('brass', 'tbn', mv(H2, 112, -12, 2), .85, n=3, pan=.3, wet=.4)
    s.play('mel', 'vn', mv([x for x in H], 112, 0, 2), .8, n=3, pan=-.35, swell=.1); s.play('mel', 'va', mv(H2, 112, 0, 2), .7, n=2, pan=-.1, swell=.1)
    s.sing('fem', mv(H, 112, 0, 2), 7, 'a', seed=3); s.sing('fem2', mv(H2, 112, 0, 2), 6, 'a', seed=9)
    s.play('low', 'tbn', mv(K2, 144), .9, n=3, pan=.35); s.play('low', 'tuba', mv(K2, 144, -12), .9, n=2, pan=.15)
    # 6 收（176–192）：一個大和弦，剩一支法國號
    end(s, 176); s.play('horn', 'horn', [(180, 62, 2), (182, 66, 2), (184, 69, 8)], .55, 1.6, n=1, wet=.9, swell=.3)
    T = dict(horn=-19, pad=-27, harp=-27, low=-20.5, run=-23.5, snare=-26, war=-20, cym=-31, mel=-21, brass=-20, fem=-21, fem2=-23.5, sub=-23, timp=-24, chord=-23)
    return s.mix(T, 2.9, [(0, -6), (30, -6), (34, -5), (62, -1.5), (64, 0), (95, 0), (96.5, -3), (110, -1), (112, 1), (176, 1), (179, 1), (182, 7), (192, 8)])
def battle(s, at, big):
    N = 32 * big; ch = [c for c in HC for _ in range(big)]
    s.play('run', 'vnS', ost(ch, at, (3, 2, 1, 2, 3, 2, 1, 2), 50, .25, (0, 3, 6)), .62, n=1, pan=-.4, wet=.2); s.play('run', 'vaS', ost(ch, at, (2, 1, 0, 1), 50, .25), .6, n=1, pan=-.1, wet=.2); s.play('run', 'vcS', ost(ch, at, (0, 0, 3, 0, 0, 3, 0, 0), 38), .75, n=2, pan=.25, wet=.2); s.play('run', 'cbS', ost(ch, at, (0,), 26), .7, n=1, pan=.35, wet=.2)
    s.play('chord', 'tbnS', [(at + i * 4 + o, m, .5) for i, c in enumerate(ch) for o in (0, 1.5, 3) for m in near(c, 46)], .75, n=1, pan=.25)
    s.hits('war', 'giant', [(at + b + o, v) for b in range(0, N, 4) for o, v in ((0, 1), (1.5, .7), (2, .5), (3, .8), (3.5, .45))], 1, -.05, .35); s.hits('war', 'Bass Drum 2', [(at + b, 1) for b in range(0, N, 2)], .8, .05, .35)
    s.hits('war', 'tenor_lower', [(at + b + o, v) for b in range(0, N, 4) for o, v in ((.5, .4), (1, .55), (1.75, .4), (2.5, .5), (2.75, .5), (3.25, .5), (3.75, .6))], .6, .3, .3)
    s.hits('snare', 'drum2', [(at + b + o, v) for b in range(0, N, 4) for o, v in ((1, .8), (3, .85), (1.75, .25), (3.75, .4))], .8, -.15, .35)
    s.hits('timp', 'Timpani', [], 1); s.play('timp', 'timp', [(at + i * 4 + o, bass(c, 38), 1) for i, c in enumerate(ch) for o in (0, 3)], .8, n=1, wet=.4); s.hits('cym', 'clash', [(at + b, .8) for b in range(0, N, 16)], 1, .2, .5, dur=4)
    for b in range(0, N, 8 if big == 1 else 4): s.boom(at + b, .9)
def end(s, at):
    for g, k, lo, v in (('horn', 'horn', 50, .9), ('brass', 'tbn', 46, .9), ('mel', 'vn', 62, .8), ('mel', 'va', 57, .7), ('low', 'tuba', 26, .9)):
        s.play(g, k, [(at, m, 5) for m in (near('D', lo) if lo != 26 else [26 + 12])], v, n=2, wet=.7, leg=1)
    s.sing('fem', [(at, 69, 6)], 7, 'a', seed=21); s.sing('fem2', [(at, 66, 6)], 6, 'a', seed=22); s.hits('war', 'giant', [(at, 1)], 1.2, 0, .6, dur=4); s.hits('cym', 'clash', [(at, .9)], 1.2, 0, .7, dur=5); s.boom(at, 1.4)
    s.play('pad', 'vc', [(at + 5, 38, 9), (at + 5, 45, 9)], .3, n=2, wet=.7, swell=.4); s.play('pad', 'va', [(at + 5, 54, 9), (at + 5, 57, 9)], .28, n=1, wet=.7, swell=.4)

# ─────────────────────────────── B 廢鐵與機械：鐵砧、煞車鼓當節拍器，失真低音推著走
def iron(O):
    s = Score(O, 184, 60 / 112, 23); M = (0, .75, 1.5, 2, 2.75, 3.5)
    def machine(at, N, v=1., full=True):
        s.hits('metal', 'Brake Drum', [(at + b + o, v * (1 if o in (0, 2) else .6)) for b in range(0, N, 4) for o in M], .8, -.35, .3, dur=1); s.hits('metal', 'Anvil', [(at + b + 1, .7 * v) for b in range(0, N, 4)] + [(at + b + 3, .9 * v) for b in range(0, N, 4)], .8, .35, .4, pitch=-5, dur=1.5)
        if full: s.hits('war', 'Bass Drum 2', [(at + b + o, x) for b in range(0, N, 4) for o, x in ((0, 1), (1.5, .7), (2.75, .8))], 1, 0, .3); s.hits('snare', 'Low', [(at + b + 2, 1) for b in range(0, N, 4)], 1, 0, .45, pitch=-3); s.hits('war', 'tenor_lower', [(at + b + 3 + j * .25, .4 + .12 * j) for b in range(4, N, 8) for j in range(4)], .7, .2, .3)
    def grind(ch, at, bright=.45, g='bass'):
        for i, c in enumerate(ch):
            for j in range(16):
                if j in (0, 3, 6, 8, 11, 14) or j % 2 == 0: s.add(g, pulse_note(bass(c, 26) + (12 if j in (6, 14) else 0), .23 * s.spb, bright, 1.2 if j in (0, 6, 8, 14) else .75, 3), at + i * 4 + j * .25, .8, 0, .05)
            s.add('growl', reese(bass(c, 26), 4 * s.spb, (120, 500 + 500 * bright), i), at + i * 4, .6, 0, .1)
    # 1 修理間：慢慢敲的鐵，鋼琴在角落彈主角旋律
    s.hits('metal', 'Anvil', [(b, .45) for b in (0, 3.5, 8, 11.5, 16, 19.5, 24, 27, 29.5)], .7, .4, .7, pitch=-7, dur=2.5); s.hits('metal', 'Brake Drum', [(b, .3) for b in (2, 6, 10, 14, 18, 22, 26, 28, 30, 31)], .6, -.4, .6, dur=1); s.play('pno', 'pno', mv(H, 0), .42, n=1, wet=.5, pan=-.1)
    s.play('pno', 'pno', [(i * 4 + o, m, 2) for i, c in enumerate(HC) for o, m in ((0, bass(c, 38)), (2, near(c, 50)[1]))], .3, n=1, wet=.5, pan=.05); s.play('pad', 'vcT', pads(HC[4:], 16, 45), .3, n=1, wet=.5)
    # 2 黑犬：機器開動，低音弦與長號的咬字很短
    machine(32, 32, .75, False); grind(KC * 2, 32, .2); s.play('low', 'tbn', mv(K, 32), .7, n=2, pan=.2); s.play('low', 'vc', mv(K, 32, -12), .8, n=3, pan=-.2); s.play('low', 'tbn', mv(K, 48), .9, n=3, pan=.2); s.play('low', 'horn', mv(K, 48, 0), .8, n=2, pan=-.2); s.play('low', 'tuba', mv(K, 48, -12), .9, n=2); s.hits('war', 'Bass Drum 2', [(48 + b, .8) for b in range(0, 16, 2)], 1, 0, .4); s.swellup(58, 6, gain=1.3)
    # 3 開戰：整台機器一起動
    machine(64, 32); grind(HC, 64, .5); s.play('mel', 'horn', mv(H, 64), .9, n=4, wet=.4); s.play('mel', 'tbn', mv(H, 64, -12), .8, n=2, wet=.4, pan=.2); s.play('run', 'vnS', ost(HC, 64, (0, 3, 1, 3, 2, 3, 1, 3), 50, .25), .65, n=1, pan=-.35, wet=.2); s.play('run', 'vcS', ost(HC, 64, (0, 0, 3), 38, .25), .7, n=2, pan=.3, wet=.2)
    for b in range(64, 96, 8): s.boom(b, 1)
    # 4 卡住：機器停轉，只剩一根鐵在敲
    s.hits('metal', 'Anvil', [(96 + b, .9) for b in (0, 2, 4, 6, 7, 8, 9, 10, 10.5, 11, 11.5)], .9, 0, .8, pitch=-7, dur=2.5); s.play('low', 'tuba', mv(K[:7], 96, -12), .9, n=2); s.play('low', 'tbn', mv(K[:7], 96), .9, n=2, pan=.2); s.sing('fem2', [(100, 57, 4), (104, 58, 4)], 6, 'o', seed=31); s.swellup(102, 6, gain=1.5)
    # 5 高潮：女聲把旋律拉長，機器在底下全速
    machine(108, 64); grind([c for c in HC for _ in (0, 1)], 108, .65); s.sing('fem', mv(H, 108, 0, 2), 8, 'a', seed=4); s.sing('fem2', mv(H2, 108, 0, 2), 7, 'a', seed=6); s.play('mel', 'horn', mv(H, 108, 0, 2), .95, n=4, wet=.5, swell=.1); s.play('mel', 'tpt', mv(H2, 108, 0, 2), .6, n=2, wet=.5, pan=.3)
    s.play('str', 'vn', mv(H, 108, 0, 2), .8, n=3, pan=-.3, swell=.1); s.play('run', 'vnS', ost([c for c in HC for _ in (0, 1)], 108, (0, 3, 1, 3, 2, 3, 1, 3), 50, .25), .65, n=1, pan=-.35, wet=.2); s.play('run', 'vcS', ost([c for c in HC for _ in (0, 1)], 108, (0, 0, 3), 38, .25), .75, n=2, pan=.3, wet=.2)
    s.play('low', 'tbn', mv(K2, 140), .95, n=3, pan=.3); s.play('low', 'tuba', mv(K2, 140, -12), .9, n=2)
    for b in range(108, 172, 4): s.boom(b, .9)
    s.hits('cym', 'clash', [(b, .9) for b in (64, 108, 140, 172)], 1, 0, .5, dur=4)
    # 6 熄火
    s.play('mel', 'horn', [(172, m, 4) for m in (50, 57, 62)], .9, n=2, wet=.7); s.boom(172, 1.5); s.hits('war', 'Bass Drum 2', [(172, 1)], 1.2, 0, .6); s.hits('metal', 'Anvil', [(172, 1), (176, .4), (180, .25)], 1, .2, .9, pitch=-7, dur=3); s.play('pno', 'pno', [(176, 62, 1), (177, 65, 1), (178, 69, 6), (178, 50, 6), (178, 57, 6)], .5, 1.5, n=1, wet=.7)
    T = dict(metal=-24, pno=-22, pad=-28, war=-20.5, snare=-24, bass=-21, growl=-26, low=-21, mel=-19.5, run=-25, fem=-19.5, fem2=-22, str=-23, sub=-23, cym=-31)
    return s.mix(T, 2.2, [(0, -5), (30, -5), (34, -4), (62, -1), (64, 0), (95.5, 0), (96, -3), (107, -1), (108, 1), (172, 1), (174, 1), (177, 6), (184, 7)], 5200)

# ─────────────────────────────── C 兩個人的歌：六八拍，鋼琴與小提琴長成一場大戰
def waltz(O):
    s = Score(O, 264, 60 / 168, 37, 6)                     # 一拍＝八分音符，六拍一小節
    def pat(ch, at, lo, order, inst, g, vel, every=1, n=1, pan=0, wet=.4):
        L = []
        for i, c in enumerate(ch):
            V = near(c, lo); V += [v + 12 for v in V]
            for j in range(int(6 / every)): L.append((at + i * 6 + j * every, V[order[j % len(order)]], every * (1.8 if inst == 'pno' else .8), 1.25 if (j * every) % 3 == 0 else .8))
        s.play(g, inst, L, vel, n=n, pan=pan, wet=wet, acc=0)
    # 1 回憶：獨奏小提琴唱，鋼琴像老唱片
    pat(HC, 0, 50, (0, 1, 2, 3, 2, 1), 'pno', 'pno', .34); s.play('pno', 'pno', [(i * 6, bass(c, 38), 6) for i, c in enumerate(HC)], .36, n=1, wet=.4, acc=0); s.play('solo', 'solo', W, .5, n=1, wet=.6, swell=.25, acc=0)
    # 2 黑犬：大提琴接過去，同一首歌倒著唱
    for k in (0, 1): s.play('low', 'vc', mv(WK, 48 + 24 * k), .6 + .2 * k, n=3, pan=.2, swell=.2, acc=0); s.play('low', 'cb', mv(WK, 48 + 24 * k, -12), .7, n=2, pan=.3, acc=0)
    s.play('low', 'tbn', mv(WK, 72), .7, n=3, pan=.25, acc=0); pat(KC * 2, 48, 38, (0, 2, 3), 'pno', 'pno', .5); s.hits('war', 'giant', [(48 + b, .4 + b / 110) for b in range(0, 48, 3)], 1, 0, .4); s.hits('snare', 'drum3_marching', [(72 + b + o, v) for b in range(0, 24, 3) for o, v in ((0, .5), (1, .3), (2, .35), (2.5, .25))], .8, -.1, .4); s.swellup(87, 9, gain=1.2)
    def war(at, ch):
        N = 6 * len(ch); pat(ch, at, 50, (3, 2, 1, 2, 3, 1), 'vnS', 'run', .65, .5, 1, -.4, .2); pat(ch, at, 50, (0, 1, 2), 'vaS', 'run', .6, .5, 1, -.1, .2); pat(ch, at, 38, (0, 3, 0, 0, 3, 2), 'vcS', 'run', .75, 1, 2, .3, .2); pat(ch, at, 50, (0, 1, 2, 3, 2, 1), 'pno', 'pno', .75)
        s.hits('war', 'giant', [(at + b + o, v) for b in range(0, N, 6) for o, v in ((0, 1), (2, .6), (3, .85), (5, .65))], 1, 0, .35); s.hits('war', 'tenor_lower', [(at + b + o, v) for b in range(0, N, 6) for o, v in ((1, .5), (2.5, .4), (4, .6), (4.5, .5), (5, .6), (5.5, .7))], .6, .3, .3); s.hits('snare', 'drum2', [(at + b + 3, .85) for b in range(0, N, 6)], .9, -.1, .4)
        s.play('timp', 'timp', [(at + i * 6 + o, bass(c, 38), 2) for i, c in enumerate(ch) for o in (0, 5)], .8, n=1, acc=0)
        for b in range(0, N, 12): s.boom(at + b, .9)
    # 3 開戰：弦樂全體齊唱
    war(96, HC); s.play('mel', 'vn', mv(W, 96), .78, n=3, pan=-.3, swell=.1, acc=0); s.play('mel', 'va', mv(W, 96, -12), .7, n=2, acc=0); s.play('horn', 'horn', mv(W, 96), .75, n=3, wet=.5, acc=0)
    # 4 停：只剩兩個人，小提琴與大提琴對唱
    s.play('solo', 'solo', mv(W[:4], 144), .45, n=1, wet=.8, swell=.3, acc=0); s.play('low', 'vc', mv(WK[:3], 153, 0), .5, n=1, wet=.8, swell=.3, acc=0); s.play('solo', 'solo', [(150, 70, 2), (152, 69, 1), (153, 65, 6)], .4, n=1, wet=.8, swell=.3, acc=0); s.swellup(156, 6, gain=1.4); s.hits('snare', 'drum2', [(157.5 + j / 4, .1 + .8 * (j / 18) ** 1.5) for j in range(18)], .7, -.1, .4)
    # 5 高潮：兩條旋律一起唱，女聲分兩部，各唱各的又合得起來
    for k in (0, 1):
        a = 162 + 48 * k; war(a, HC); s.sing('fem', mv(W, a), 7 + k, 'a', seed=40 + k); s.play('horn', 'horn', mv(W, a), .95, n=4, wet=.5, acc=0); s.play('mel', 'vn', mv(W, a), .85, n=3, pan=-.3, acc=0); s.play('mel', 'va', mv(W, a, -12), .75, n=2, acc=0)
        s.play('low', 'tbn', mv(WK2, a), .85, n=3, pan=.3, acc=0); s.play('low', 'tuba', mv(WK2, a, -12), .9, n=2, pan=.1, acc=0)
        s.play('chord', 'tpt', [(a + i * 6 + o, m, d) for i, c in enumerate(HC) for o, d in ((0, 2.6), (3, 2.6)) for m in near(c, 57)], .55 + .1 * k, n=1, pan=.2, wet=.5, acc=0); s.sing('fem2', [(a + i * 6, sorted(near(c, 60))[1], 6) for i, c in enumerate(HC)], 6, 'o' if not k else 'a', seed=50 + k)
    s.hits('cym', 'clash', [(b, .85) for b in (96, 162, 210, 258)], 1, 0, .5, dur=4)
    # 6 收：小提琴一個人
    s.play('horn', 'horn', [(258, m, 5) for m in (50, 57, 62)], .8, n=2, wet=.7, leg=1); s.sing('fem', [(258, 69, 6)], 7, 'o', seed=60); s.boom(258, 1.2); s.hits('war', 'giant', [(258, 1)], 1, 0, .6); s.play('pno', 'pno', [(264, 50, 8), (265, 57, 8), (266, 62, 8)], .3, n=1, wet=.7); s.play('solo', 'solo', [(264, 69, 8)], .45, 1.5, n=1, wet=.9, swell=.5)
    T = dict(pno=-23, solo=-20.5, low=-20.5, war=-20.5, snare=-26, run=-24.5, mel=-20, horn=-20, fem=-20, fem2=-23.5, sub=-24, timp=-25, chord=-24.5, cym=-31)
    return s.mix(T, 3.1, [(0, -5), (46, -5), (50, -4), (94, -1), (96, 0), (143, 0), (145, -4), (161, -1), (162, 1), (258, 1.5), (262, 2), (265, 7), (272, 8)])

SONGS = dict(epic=epic, iron=iron, waltz=waltz)
if __name__ == '__main__':
    root, idx, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True)
    for k in sys.argv[4:] or SONGS:
        y = SONGS[k](Orch(root, idx)); f = f'{out}/{k}'; wavfile.write(f + '.wav', SR, (np.clip(y, -1, 1) * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f + '.wav', '-b:a', '224k', f + '.mp3'], check=True)
        b = SR * 4; print(k, round(len(y) / SR, 1), '秒', 'LUFS', round(lufs(y), 1), '每4秒dB', [int(20 * np.log10(np.sqrt((y[i:i + b] ** 2).mean()) + 1e-9)) for i in range(0, len(y), b)])
