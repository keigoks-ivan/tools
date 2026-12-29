"""回憶篇的配樂「兩個人的歌」：主角（H／W，往上爬）和黑犬（K／WK，倒過來往下壓）兩條旋律，跟著劇情換編制、節拍和情緒。
小時候是追著跑的輪唱，上戰場合在一起，斷橋上互相衝撞，最後各剩一把琴。
用法：python dev/audio/duet.py <取樣目錄> <取樣索引.json> <輸出目錄> [曲名…]；WAV=目錄 時另存整曲 wav"""
import sys, os, json, time, numpy as np
from scipy.signal import fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from score import *
from forge import master, save

class Loop(Score):
    """頭尾相接的分層曲：lay＝現在寫進哪一層；超出結尾的聲音繞回開頭。"""
    def __init__(s, O, beats, spb, seed=1): super().__init__(O, beats, spb, seed, 0); s.L = round(beats * spb * 32000) / 32000; s.n = round(s.L * SR); s.lay = 'calm'
    def add(s, g, x, b, gain=1., pan=0., wet=.3, sec=0.):
        k = (s.lay, g)
        if k not in s.d: s.d[k] = np.zeros((s.n, 2), np.float32); s.w[k] = np.zeros((s.n, 2), np.float32)
        x = x[:, None].repeat(2, 1) if x.ndim == 1 else x; x = x[:s.n]; i = int(round((b * s.spb + sec) * SR)) % s.n; p = (pan + 1) * np.pi / 4; y = x * (np.cos(p) * 1.414 * gain, np.sin(p) * 1.414 * gain); a = min(len(y), s.n - i)
        s.d[k][i:i + a] += y[:a]; s.w[k][i:i + a] += y[:a] * wet
        if a < len(y): s.d[k][:len(y) - a] += y[a:]; s.w[k][:len(y) - a] += y[a:] * wet
    def layers(s, T, sec=2.6, bright=6500):
        ir = hall(sec, bright); S = {k: np.zeros((s.n, 2)) for k in ('calm', 'drive', 'full')}
        for (lay, g), x in s.d.items():
            c = np.full(s.n, db(T[g] - lufs(x)))
            if g in s.curve: P = s.curve[g]; c *= db(np.interp(np.arange(s.n) / SR / s.spb, [p[0] for p in P], [p[1] for p in P]))
            w = filt(s.w[lay, g] * c[:, None], 'high', 170); r = np.stack([fftconvolve(w[:, i], ir[:, i]) for i in (0, 1)], 1); y = x * c[:, None]
            for i in range(0, len(r), s.n): q = r[i:i + s.n]; y[:len(q)] += .62 * q
            y = np.vstack([y[-SR // 2:], y]); S[lay] += filt(y, 'high', 28)[SR // 2:]
        return S

def bars(at, N, bar, pat): return [(at + b + o, v) for b in range(0, N, bar) for o, v in pat]
def arp(ch, at, L, lo, order, every, long=.8, acc=(0, 3)):
    out = []
    for i, c in enumerate(ch):
        V = near(c, lo); V += [v + 12 for v in V]
        for j in range(int(L / every)): out.append((at + i * L + j * every, V[order[j % len(order)]], every * long, 1.22 if j * every in acc else .8))
    return out
def roots(ch, at, L, lo, off=(0,), d=1): return [(at + i * L + o, bass(c, lo), d) for i, c in enumerate(ch) for o in off]
def cut(L, a, b): return [(x - a, *r) for x, *r in L if a <= x < b]
def stomp(s, at, ch, v=1.):                       # 六八拍的戰鼓：一、三、四、六
    N = 6 * len(ch); s.hits('war', 'giant', bars(at, N, 6, ((0, v), (2, .55 * v), (3, .8 * v), (5, .6 * v))), 1, 0, .35); s.hits('war', 'tenor_lower', bars(at, N, 6, ((1, .5 * v), (2.5, .4 * v), (4, .6 * v), (5, .55 * v), (5.5, .7 * v))), .6, .3, .3)
def rush(s, at, ch, v=.62):                       # 六八拍的弦樂快弓
    s.play('run', 'vnS', arp(ch, at, 6, 50, (3, 2, 1, 2, 3, 1), .5), v, n=1, pan=-.4, wet=.2, acc=0); s.play('run', 'vaS', arp(ch, at, 6, 50, (0, 1, 2), .5), v, n=1, pan=-.1, wet=.2, acc=0)
CHORD = lambda ch, at, L, lo, off, d: [(at + i * L + o, m, d) for i, c in enumerate(ch) for o in off for m in near(c, lo)]

# ── 標題與結尾：老房子的鋼琴，一把小提琴
def eTheme(O):
    s = Loop(O, 192, 60 / 146, 71); s.play('pno', 'pno', arp(HC, 0, 6, 50, (0, 1, 2, 3, 2, 1), 1, 1.8), .32, n=1, wet=.45, acc=0); s.play('pno', 'pno', roots(HC, 0, 6, 38, d=6), .34, n=1, wet=.4, acc=0); s.play('solo', 'solo', W, .46, n=1, wet=.65, swell=.28, acc=0)
    s.play('pno', 'pno', arp(KC * 2, 48, 6, 50, (0, 2, 1, 3, 1, 2), 1, 1.8), .3, n=1, wet=.45, acc=0); s.play('vc', 'vc', mv(WK, 48), .5, n=2, wet=.6, pan=.2, swell=.3, acc=0); s.play('vc', 'vc', mv(WK, 72), .55, n=2, wet=.6, pan=.2, swell=.3, acc=0); s.play('pad', 'va', pads(KC, 72, 55, 6), .28, n=1, wet=.6, swell=.35, acc=0)
    s.play('pno', 'pno', arp(HC, 96, 6, 50, (0, 1, 2, 3, 2, 1), 1, 1.8), .42, n=1, wet=.4, acc=0); s.play('mel', 'vn', mv(W, 96), .55, n=2, wet=.6, pan=-.3, swell=.2, acc=0); s.play('vc', 'vc', mv(WK2, 96), .55, n=2, wet=.6, pan=.25, swell=.25, acc=0); s.play('horn', 'horn', pads(HC, 96, 46, 6), .35, n=1, wet=.7, swell=.3, acc=0); s.sing('fem', mv(W, 96), 6, 'o', seed=5)
    s.play('harp', 'harp', arp(HC, 96, 6, 50, (0, 2, 3, 4, 3, 2), 1, 2), .35, n=1, wet=.6, pan=-.35, acc=0)
    s.play('pno', 'pno', mv(W[:12], 144), .3, n=1, wet=.7, acc=0); s.play('pno', 'pno', roots(HC[:4], 144, 6, 38, d=6), .28, n=1, wet=.5, acc=0); s.play('solo', 'solo', [(168, 69, 6), (174, 65, 6), (180, 64, 5), (185, 62, 6)], .36, n=1, wet=.8, swell=.35, acc=0); s.play('pad', 'va', pads(['Bb', 'F', 'Gm', 'A'], 168, 50, 6), .26, n=1, wet=.7, swell=.35, acc=0)
    return s, dict(pno=-23, solo=-20, vc=-21, pad=-28, mel=-22, horn=-27, fem=-24, harp=-29), 3.2
# ── 搶零件：兩個小孩在廢鐵堆追著跑，小提琴先跑、大提琴慢半步學它
def eRace(O):
    s = Loop(O, 192, 60 / 224, 72); C1 = ['F', 'C', 'Dm', 'Bb', 'F', 'Gm', 'Bb', 'C']; T1 = [(0, 65, 1), (1, 67, 1), (2, 69, 1), (3, 72, 2), (5, 69, 1), (6, 67, 2), (8, 64, 1), (9, 60, 3), (12, 62, 1), (13, 65, 1), (14, 69, 1), (15, 70, 2), (17, 69, 1), (18, 65, 5),
        (24, 65, 1), (25, 67, 1), (26, 69, 1), (27, 72, 2), (29, 74, 1), (30, 70, 2), (32, 67, 1), (33, 62, 3), (36, 62, 1), (37, 65, 1), (38, 70, 1), (39, 69, 2), (41, 65, 1), (42, 67, 5)]
    F = [(b, m - 12, d) for b, m, d in T1]
    for k in range(4):
        a = 48 * k; ch = C1 if k != 2 else HC; s.play('run', 'vaS', arp(ch, a, 6, 50, (0, 2, 1, 2, 3, 2), 1), .45 + .06 * k, n=1, pan=-.15, wet=.25, acc=0); s.play('low', 'cbS', roots(ch, a, 6, 26, (0, 3)), .6, n=1, pan=.2, wet=.2, acc=0); s.play('low', 'vcS', roots(ch, a, 6, 38, (0, 2, 3, 5)), .5, n=1, pan=.25, wet=.2, acc=0)
        s.hits('tin', 'Brake Drum', bars(a, 48, 6, ((0, .4), (2, .2), (3, .32), (5, .25))), .8, -.35, .3, pitch=5, dur=.7); s.hits('tin', 'Anvil', bars(a + 3, 48, 12, ((0, .3),)), .7, .4, .4, dur=1.2)
        if k: s.hits('snare', 'drum3_marching', bars(a, 48, 6, ((0, .4), (2, .18), (3, .32), (4, .15), (5, .25))), .7, -.1, .3)
        if k > 1: s.hits('war', 'giant', bars(a, 48, 6, ((0, .55), (3, .4))), 1, 0, .3)
    s.play('solo', 'solo', T1, .55, n=1, wet=.4, acc=0); s.play('solo', 'solo', mv(T1, 48), .6, n=1, wet=.4, acc=0); s.play('vc', 'vc', mv(F, 51)[:-1], .6, n=2, wet=.35, pan=.3, acc=0)
    s.play('solo', 'solo', mv(W, 96), .65, n=1, wet=.4, acc=0); s.play('vc', 'vc', mv(WK2, 96), .65, n=2, wet=.35, pan=.3, acc=0); s.play('mel', 'vn', mv(T1, 144), .65, n=2, wet=.4, pan=-.3, acc=0); s.play('horn', 'horn', mv(F, 144), .6, n=2, wet=.5, acc=0); s.play('vc', 'vc', mv(F, 147)[:-1], .7, n=2, wet=.35, pan=.3, acc=0)
    s.play('harp', 'harp', arp(C1, 48, 6, 55, (0, 1, 2, 3, 2, 1), 1, 2), .4, n=1, wet=.5, pan=-.4, acc=0); s.play('harp', 'harp', arp(C1, 144, 6, 55, (0, 1, 2, 3, 2, 1), 1, 2), .45, n=1, wet=.5, pan=-.4, acc=0)
    return s, dict(run=-24, low=-23, tin=-27, snare=-28, war=-24, solo=-20, vc=-21.5, mel=-21, horn=-23, harp=-28), 1.9
# ── 廢鐵幫：同一首歌，換成鐵在敲
def eYard(O):
    s = Loop(O, 192, 60 / 196, 73); ch = HC + KC * 2 + HC + HC
    s.play('low', 'vcS', arp(ch, 0, 6, 38, (0, 0, 3, 0, 3, 2), 1), .6, n=2, pan=.25, wet=.2, acc=0); s.play('low', 'cbS', roots(ch, 0, 6, 26, (0, 3)), .65, n=1, wet=.2, acc=0); s.hits('metal', 'Brake Drum', bars(0, 192, 6, ((0, .6), (1, .25), (3, .5), (4, .25), (5, .4))), .8, -.35, .3, dur=1); s.hits('metal', 'Anvil', bars(3, 192, 12, ((0, .6), (6, .8))), .8, .35, .4, pitch=-5, dur=1.5)
    s.play('pno', 'pno', mv(W[:12], 0, -12), .5, n=1, wet=.4, acc=0); s.play('pno', 'pno', mv(WK, 48, -12), .5, n=1, wet=.4, acc=0); s.play('pno', 'pno', mv(W, 96, -12), .5, n=1, wet=.4, acc=0)
    s.lay = 'drive'
    for a, c in ((0, HC), (48, KC * 2), (96, HC), (144, HC)): stomp(s, a, c); s.hits('snare', 'drum2', bars(a, 48, 6, ((3, .85), (4.5, .25), (5.5, .35))), .8, -.15, .35)
    s.play('run', 'vaS', arp(ch, 0, 6, 50, (0, 1, 2, 3, 2, 1), .5), .6, n=1, pan=-.15, wet=.2, acc=0); s.play('brass', 'tbnS', CHORD(ch, 0, 6, 46, (0, 3, 5), .8), .75, n=1, pan=.25, acc=0)
    for a in range(0, 192, 12): s.boom(a, .9)
    s.lay = 'full'; s.play('mel', 'horn', W, .85, n=4, wet=.45, acc=0); s.play('mel', 'va', W, .7, n=2, wet=.4, pan=-.2, acc=0)
    s.play('dog', 'tbn', mv(WK, 48), .85, n=3, wet=.4, pan=.25, acc=0); s.play('dog', 'tuba', mv(WK, 48, -12), .85, n=2, acc=0); s.play('dog', 'tbn', mv(WK, 72), .95, n=3, wet=.4, pan=.25, acc=0); s.play('dog', 'vc', mv(WK, 72), .85, n=3, wet=.4, pan=-.2, acc=0)
    for a in (96, 144): rush(s, a, HC); s.play('mel', 'vn', mv(W, a), .82, n=3, wet=.4, pan=-.3, acc=0); s.play('mel', 'horn', mv(W, a), .9, n=4, wet=.45, acc=0); s.play('dog', 'tbn', mv(WK2, a), .85, n=3, wet=.4, pan=.3, acc=0)
    s.sing('fem', mv(W, 144), 7, 'a', seed=8); s.hits('cym', 'clash', [(0, .7), (96, .8), (144, .9)], 1, .2, .5, dur=4); s.swellup(90, 6); s.swellup(138, 6)
    return s, dict(low=-22.5, metal=-24, pno=-25, war=-20, snare=-24.5, run=-25, brass=-24, sub=-24, mel=-19.5, dog=-21, fem=-20.5, cym=-31), 2.1
# ── 爪車：四四拍的大機器，踩一步響一聲
def eClaw(O):
    s = Loop(O, 128, 60 / 126, 74); M = (0, .75, 1.5, 2, 2.75, 3.5); ch = KC * 2 + HC + KC * 2 + HC
    for i, c in enumerate(ch):
        for j in range(16):
            if j in (0, 3, 6, 8, 11, 14) or j % 2 == 0: s.add('bass', pulse_note(bass(c, 26) + (12 if j in (6, 14) else 0), .23 * s.spb, .4, 1.2 if j in (0, 6, 8, 14) else .75, 3), i * 4 + j * .25, .8, 0, .05)
    s.hits('metal', 'Brake Drum', [(b + o, .8 if o in (0, 2) else .5) for b in range(0, 128, 4) for o in M], .8, -.35, .3, dur=1); s.hits('metal', 'Anvil', bars(0, 128, 4, ((1, .6), (3, .85))), .8, .35, .4, pitch=-7, dur=1.5)
    s.lay = 'drive'; s.hits('war', 'giant', bars(0, 128, 4, ((0, 1), (1.5, .7), (2, .6), (3.5, .6))), 1, 0, .35); s.hits('war', 'Bass Drum 2', bars(0, 128, 4, ((0, 1), (2, .9))), .8, 0, .3); s.hits('snare', 'drum2', bars(0, 128, 4, ((1, .8), (3, .9), (3.75, .4))), .8, -.15, .35); s.play('brass', 'tbnS', CHORD(ch, 0, 4, 46, (0, 1.5, 3), .5), .8, n=1, pan=.25)
    s.play('run', 'vcS', arp(ch, 0, 4, 38, (0, 0, 3, 0, 0, 3, 0, 2), .25, acc=(0, .75, 1.5, 2, 3)), .7, n=2, pan=.3, wet=.2)
    for b in range(0, 128, 8): s.boom(b, 1)
    s.lay = 'full'
    for a in (0, 16, 64, 80): s.play('dog', 'tuba', mv(K, a, -12), .95, n=2); s.play('dog', 'tbn', mv(K, a), .95, n=3, pan=.25); s.play('dog', 'horn', mv(K, a), .8, n=2, pan=-.2)
    for a in (32, 96): s.play('mel', 'horn', mv(H, a), .92, n=4, wet=.45); s.play('mel', 'vn', mv(H, a), .8, n=3, pan=-.3); s.play('fast', 'vnS', ost(HC, a, (0, 3, 1, 3, 2, 3, 1, 3), 50, .25), .65, n=1, pan=-.35, wet=.2)
    s.play('mel', 'tpt', mv(H2, 96), .6, n=2, pan=.3, wet=.5); s.sing('fem', mv(H, 96), 7, 'a', seed=14); s.hits('cym', 'clash', [(b, .85) for b in (0, 32, 64, 96)], 1, 0, .5, dur=4); s.swellup(28, 4); s.swellup(92, 4)
    return s, dict(bass=-22, metal=-24, war=-20, snare=-24, brass=-24, run=-25, sub=-23, dog=-20, mel=-19.5, fast=-26, fem=-20.5, cym=-31), 2
# ── 工地坍了：時間在跑，歌一直想往上
def eSite(O):
    s = Loop(O, 160, 60 / 138, 75); A = ['Dm', 'Bb', 'Gm', 'A']; ch = A * 2 + HC + A * 2 + HC + HC
    s.play('tick', 'vnS', arp(ch, 0, 4, 62, (0, 2, 1, 2), .5, .5, (0, 2)), .35, n=1, pan=-.3, wet=.4); s.play('low', 'vcS', arp(ch, 0, 4, 38, (0, 0, 0, 3), .5), .55, n=2, pan=.25, wet=.25); s.hits('metal', 'Brake Drum', bars(0, 160, 4, ((0, .35), (1, .2), (2, .3), (3, .2))), .7, -.4, .4, pitch=7, dur=.6)
    s.play('pad', 'vnT', pads(ch, 0, 57), .3, n=1, wet=.5); s.play('call', 'horn', [(a + b, m, d) for a in (0, 64) for b, m, d in ((4, 62, 1), (5, 65, 1), (6, 69, 6), (20, 62, 1), (21, 65, 1), (22, 70, 6))], .5, n=2, wet=.7, swell=.2)
    s.lay = 'drive'; s.hits('war', 'giant', bars(0, 160, 4, ((0, .9), (1.5, .5), (2.5, .6), (3.5, .45))), 1, 0, .35); s.hits('snare', 'drum3_marching', bars(0, 160, 4, ((0, .4), (.75, .2), (1, .6), (1.75, .25), (2, .35), (2.5, .3), (3, .65), (3.5, .35), (3.75, .4))), .8, -.1, .35); s.play('run', 'vaS', ost(ch, 0, (0, 1, 2, 1, 3, 1, 2, 1), 50, .25), .58, n=1, pan=-.1, wet=.2); s.play('run', 'cbS', roots(ch, 0, 4, 26, (0, 1.5, 3), .8), .7, n=1, pan=.25, wet=.2)
    for b in range(0, 160, 8): s.boom(b, .8)
    s.lay = 'full'; s.play('dog', 'tbn', mv(K2[:12], 0), .8, n=3, pan=.3); s.play('dog', 'tbn', mv(K2[:12], 64), .85, n=3, pan=.3)
    for a in (32, 96, 128): s.play('mel', 'horn', mv(H, a), .88, n=4, wet=.45); s.play('mel', 'vn', mv(H, a), .78, n=3, pan=-.3)
    s.play('high', 'tpt', mv(H2, 96), .6, n=2, pan=.25, wet=.5); s.play('high', 'tpt', mv(H2, 128), .7, n=2, pan=.25, wet=.5); s.sing('fem', mv(H, 128), 8, 'a', seed=24); s.sing('fem2', mv(H2, 128), 6, 'a', seed=25); s.play('dog', 'tuba', mv(K2, 128, -12), .85, n=2)
    s.hits('cym', 'clash', [(b, .8) for b in (32, 96, 128)], 1, 0, .5, dur=4); s.swellup(28, 4); s.swellup(92, 4)
    return s, dict(tick=-27, low=-23.5, metal=-29, pad=-29, call=-22, war=-20.5, snare=-26, run=-24.5, sub=-24, dog=-21.5, mel=-19.5, high=-23, fem=-20.5, fem2=-24, cym=-31), 2.5
# ── 搶灘：整個樂團、整支軍隊；兩條旋律第一次一起往前衝
def eBeach(O):
    s = Loop(O, 192, 60 / 132, 76); ch = HC + KC * 2 + [c for c in HC for _ in (0, 1)] + HC + KC * 2
    s.hits('snare', 'drum3_marching', bars(0, 192, 4, ((0, .55), (.75, .25), (1, .4), (2, .5), (2.5, .25), (3, .4), (3.25, .25), (3.5, .35))), .8, -.1, .4); s.play('low', 'vcS', arp(ch, 0, 4, 38, (0, 0, 1, 0, 0, 1, 0, 2), .5, acc=(0, 1.5, 3)), .55, n=2, pan=.2, wet=.25); s.play('pad', 'cb', roots(ch, 0, 4, 26, d=4), .4, n=2, wet=.5, swell=.2); s.hits('far', 'giant', bars(0, 192, 8, ((0, .7), (5, .4))), 1, .2, .8)
    s.play('call', 'horn', [(a + b, m, d) for a in (0, 128) for b, m, d in ((0, 50, 4), (4, 57, 4), (8, 62, 8), (16, 57, 4), (20, 62, 4), (24, 65, 8))], .45, n=3, wet=.8, swell=.25)
    s.lay = 'drive'; s.play('run', 'vnS', ost(ch, 0, (3, 2, 1, 2, 3, 2, 1, 2), 50, .25), .62, n=1, pan=-.4, wet=.2); s.play('run', 'vaS', ost(ch, 0, (2, 1, 0, 1), 50, .25), .6, n=1, pan=-.1, wet=.2); s.play('run', 'cbS', ost(ch, 0, (0,), 26, 1), .7, n=1, pan=.25, wet=.2); s.play('brass', 'tbnS', CHORD(ch, 0, 4, 46, (0, 1.5, 3), .5), .78, n=1, pan=.25)
    s.hits('war', 'giant', bars(0, 192, 4, ((0, 1), (1.5, .7), (2, .5), (3, .8), (3.5, .45))), 1, -.05, .35); s.hits('war', 'Bass Drum 2', bars(0, 192, 2, ((0, 1),)), .8, .05, .35); s.hits('war', 'tenor_lower', bars(0, 192, 4, ((.5, .4), (1, .55), (1.75, .4), (2.5, .5), (2.75, .5), (3.25, .5), (3.75, .6))), .6, .3, .3); s.play('timp', 'timp', roots(ch, 0, 4, 38, (0, 3)), .8, n=1, wet=.4)
    for b in range(0, 192, 4): s.boom(b, .85)
    s.lay = 'full'; s.play('mel', 'horn', H, .88, n=4, wet=.45); s.play('mel', 'vn', H, .72, n=2, pan=-.3)
    for a in (32, 48): s.play('dog', 'tbn', mv(K, a), .92, n=3, pan=.25); s.play('dog', 'tuba', mv(K, a, -12), .92, n=2, pan=.1); s.play('dog', 'horn', mv(K, a), .8, n=2, pan=-.2)
    s.play('mel', 'horn', mv(H, 64, 0, 2), .95, n=4, wet=.5, swell=.12); s.play('mel', 'vn', mv(H, 64, 0, 2), .85, n=3, pan=-.35, swell=.1); s.play('high', 'tpt', mv(H2, 64, 0, 2), .7, n=2, pan=.2, wet=.45, swell=.12); s.play('dog', 'tbn', mv(K2, 64, 0, 2), .85, n=3, pan=.3, wet=.4)
    s.sing('fem', mv(H, 64, 0, 2), 9, 'a', seed=3); s.sing('fem2', mv(H2, 64, 0, 2), 7, 'a', seed=9)
    s.play('mel', 'horn', mv(H, 128), .95, n=4, wet=.45); s.play('mel', 'vn', mv(H, 128), .85, n=3, pan=-.3); s.play('dog', 'tbn', mv(K2, 128), .9, n=3, pan=.3); s.play('dog', 'tbn', mv(K, 160), .95, n=3, pan=.3); s.play('dog', 'tuba', mv(K, 160, -12), .95, n=2); s.play('dog', 'vc', mv(K, 176), .9, n=3, pan=-.2); s.play('dog', 'tbn', mv(K, 176), .95, n=3, pan=.25); s.sing('fem2', [(160, 62, 8), (168, 61, 8), (176, 62, 8), (184, 65, 8)], 7, 'o', seed=31)
    s.hits('cym', 'clash', [(b, .85) for b in (0, 64, 96, 128)], 1, .2, .5, dur=4); s.swellup(58, 6, gain=1.3); s.swellup(124, 4); s.swellup(188, 4)
    return s, dict(snare=-25.5, low=-23.5, pad=-27, far=-24, call=-23, run=-24, brass=-23.5, war=-19.5, timp=-24, sub=-23, mel=-19, dog=-20.5, high=-22, fem=-20, fem2=-23, cym=-30), 3
# ── 撤退：車一直開，後面一直追；馬蹄一樣的節奏
def eRun(O):
    s = Loop(O, 160, 60 / 152, 77); A = ['Dm', 'C', 'Bb', 'A']; ch = A * 2 + HC + KC * 2 + HC + HC
    for i, c in enumerate(ch):
        for j in range(16):
            if j % 4 != 1: s.add('bass', pulse_note(bass(c, 26) + (12 if j == 14 else 0), .22 * s.spb, .32, 1.15 if j % 4 == 0 else .75, 2.4), i * 4 + j * .25, .8, 0, .05)
    s.play('low', 'vcS', [(b + o, m, .25, v) for b0, m0, _ in roots(ch, 0, 4, 38) for b, m in ((b0 + q, m0) for q in range(4)) for o, v in ((0, 1.2), (.5, .8), (.75, .9))], .6, n=2, pan=.25, wet=.2); s.hits('snare', 'drum3_marching', bars(0, 160, 1, ((0, .4), (.5, .22), (.75, .3))), .7, -.1, .3)
    s.lay = 'drive'; s.hits('war', 'giant', bars(0, 160, 4, ((0, 1), (.75, .5), (1.5, .7), (2.5, .75), (3.25, .5))), 1, 0, .3); s.hits('war', 'Bass Drum 2', bars(0, 160, 1, ((0, .9),)), .8, 0, .25); s.hits('hit', 'drum2', bars(0, 160, 4, ((1, .85), (3, .9), (3.75, .4))), .8, -.15, .3); s.play('run', 'vaS', ost(ch, 0, (0, 2, 1, 2, 3, 2, 1, 2), 50, .25), .6, n=1, pan=-.15, wet=.2); s.play('brass', 'hornS', CHORD(ch, 0, 4, 50, (0, .75, 1.5, 2.5), .4), .7, n=1, pan=.2)
    for b in range(0, 160, 8): s.boom(b, .8)
    s.lay = 'full'; s.play('dog', 'tbn', [(a + b, m, d) for a in (0, 16) for b, m, d in ((0, 57, 1.5), (1.5, 53, .5), (2, 50, 2), (4, 55, 1.5), (5.5, 52, .5), (6, 48, 2), (8, 53, 1.5), (9.5, 50, .5), (10, 46, 2), (12, 52, 1.5), (13.5, 49, .5), (14, 45, 2))], .9, n=3, pan=.25)
    for a in (32, 96, 128): s.play('mel', 'horn', mv(H, a), .9, n=4, wet=.4); s.play('mel', 'vn', mv(H, a), .8, n=3, pan=-.3)
    for a in (64, 80): s.play('dog', 'tbn', mv(K, a), .92, n=3, pan=.25); s.play('dog', 'vc', mv(K, a), .88, n=3, pan=-.2); s.play('fast', 'vnS', ost(KC, a, (3, 2, 3, 1), 50, .25), .65, n=1, pan=-.35, wet=.2)
    s.play('high', 'tpt', mv(H2, 128), .68, n=2, pan=.25, wet=.45); s.play('dog', 'tbn', mv(K2, 128), .88, n=3, pan=.3); s.sing('fem', mv(H, 128), 7, 'a', seed=44); s.hits('cym', 'clash', [(b, .8) for b in (0, 32, 96, 128)], 1, 0, .5, dur=4); s.swellup(28, 4); s.swellup(92, 4)
    return s, dict(bass=-23, low=-24, snare=-28, war=-20, hit=-24, run=-25, brass=-25, sub=-24, dog=-20.5, mel=-19.5, fast=-26, high=-23, fem=-20.5, cym=-31), 2
# ── 拆炸彈：只剩心跳、低音和一兩個鋼琴音
def eBomb(O):
    s = Loop(O, 96, 60 / 84, 78); ch = ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A'] * 3
    s.hits('heart', 'giant', bars(0, 96, 4, ((0, .55), (.6, .35), (2, .5), (2.6, .32))), 1, 0, .3); s.play('pad', 'cb', [(i * 8, bass(ch[i * 2], 26), 8) for i in range(12)], .35, n=2, wet=.5, swell=.25); s.play('pno', 'pno', [(0, 62, 2), (2, 65, 2), (4, 69, 6), (16, 70, 3), (19, 69, 2), (22, 65, 4), (32, 57, 2), (34, 53, 2), (36, 50, 6), (48, 62, 2), (50, 65, 2), (52, 69, 6), (64, 72, 3), (67, 70, 2), (70, 65, 4), (80, 57, 2), (82, 53, 2), (84, 49, 6)], .32, n=1, wet=.8)
    s.lay = 'drive'; s.play('tick', 'vnS', [(b * .5, 74 if b % 8 else 69, .2, 1.2 if b % 2 == 0 else .7) for b in range(192)], .28, n=1, pan=-.3, wet=.5); s.play('trem', 'vnT', pads(ch, 0, 57), .32, n=1, wet=.5); s.play('low', 'vcT', roots(ch, 0, 4, 38, d=4), .4, n=2, wet=.4, pan=.2); s.hits('metal', 'Brake Drum', bars(0, 96, 4, ((1, .3), (3, .4))), .7, .4, .7, pitch=3, dur=1)
    s.lay = 'full'; s.play('run', 'vcS', arp(ch, 0, 4, 38, (0, 0, 3, 0, 1, 0, 3, 0), .25, acc=(0, 1.5, 3)), .6, n=2, pan=.25, wet=.25); s.hits('war', 'giant', bars(0, 96, 4, ((0, .9), (1.5, .55), (3, .7), (3.5, .5))), 1, 0, .4); s.play('dog', 'tbn', mv(K, 32), .7, n=2, wet=.5, pan=.2); s.play('dog', 'tbn', mv(K, 80), .8, n=2, wet=.5, pan=.2); s.sing('fem', [(48, 62, 8), (56, 65, 8), (64, 67, 8), (72, 64, 8)], 6, 'o', seed=51)
    for b in range(0, 96, 8): s.boom(b, .8)
    return s, dict(heart=-22, pad=-25, pno=-22, tick=-28, trem=-28, low=-26, metal=-30, run=-24, war=-21, dog=-22, fem=-23, sub=-24), 3
# ── 決裂：兩條旋律同時響，誰也不讓誰
def eDuel(O):
    s = Loop(O, 192, 60 / 184, 79); ch = HC + KC * 2 + HC + HC
    s.play('low', 'vcS', arp(ch, 0, 6, 38, (0, 3, 0, 0, 3, 2), 1), .65, n=2, pan=.3, wet=.25, acc=0); s.play('pno', 'pno', arp(ch, 0, 6, 38, (0, 2, 3, 2, 3, 2), 1, 1.4), .5, n=1, wet=.4, acc=0); s.hits('heart', 'giant', bars(0, 192, 6, ((0, .7), (1, .4), (3, .5))), 1, 0, .4)
    s.lay = 'drive'; stomp(s, 0, ch); s.play('run', 'vaS', arp(ch, 0, 6, 50, (3, 2, 1, 2, 3, 1), .5), .6, n=1, pan=-.1, wet=.2, acc=0); s.hits('snare', 'drum2', bars(0, 192, 6, ((3, .85), (5.5, .4))), .8, -.15, .35); s.play('brass', 'tbnS', CHORD(ch, 0, 6, 46, (0, 3), .8), .75, n=1, pan=.25, acc=0)
    for b in range(0, 192, 12): s.boom(b, .9)
    s.lay = 'full'; s.play('solo', 'solo', W, .8, n=1, wet=.45, pan=-.25, acc=0); s.play('dog', 'vc', WK2, .9, n=3, wet=.4, pan=.35, acc=0)
    for a in (48, 72): s.play('dog', 'tbn', mv(WK, a), .92, n=3, pan=.3, acc=0); s.play('dog', 'tuba', mv(WK, a, -12), .9, n=2, acc=0); s.play('fast', 'vnS', arp(KC, a, 6, 50, (3, 2, 3, 1, 3, 0), .5), .65, n=1, pan=-.35, wet=.2, acc=0)
    for k, a in enumerate((96, 144)):
        s.play('mel', 'vn', mv(W, a), .85, n=3, pan=-.4, acc=0); s.play('mel', 'horn', mv(W, a), .9, n=4, wet=.45, pan=-.1, acc=0); s.play('dog', 'tbn', mv(WK2, a), .95, n=3, pan=.4, acc=0); s.play('dog', 'vc', mv(WK2, a), .9, n=3, pan=.3, acc=0); s.sing('fem', mv(W, a), 6 + 2 * k, 'a', seed=61 + k, pan=-.2)
    s.sing('fem2', [(b, m + 12, d) for b, m, d in mv(WK2, 144)], 6, 'a', seed=66, pan=.3); s.hits('cym', 'clash', [(b, .85) for b in (0, 96, 144)], 1, 0, .5, dur=4); s.swellup(90, 6); s.swellup(138, 6)
    return s, dict(low=-23, pno=-25, heart=-23, war=-20, run=-25, snare=-25, brass=-24.5, sub=-24, solo=-20, dog=-20, mel=-19.5, fast=-26, fem=-20.5, fem2=-23, cym=-31), 2.8
# ── 分開：一人一把琴，越離越遠
def eLoss(O):
    s = Loop(O, 120, 60 / 112, 80); s.play('pno', 'pno', arp(HC, 0, 6, 50, (0, 1, 2, 1, 2, 1), 1, 2), .26, n=1, wet=.6, acc=0); s.play('pno', 'pno', roots(HC, 0, 6, 38, d=6), .3, n=1, wet=.5, acc=0); s.play('solo', 'solo', mv(W, 0), .42, n=1, wet=.8, swell=.3, pan=-.2, acc=0)
    s.play('pad', 'va', pads(KC * 2, 48, 50, 6), .26, n=1, wet=.7, swell=.35, acc=0); s.play('vc', 'vc', mv(WK, 48), .5, n=1, wet=.8, swell=.3, pan=.3, acc=0); s.play('solo', 'solo', mv(W[:4], 72), .38, n=1, wet=.8, swell=.3, pan=-.4, acc=0); s.play('vc', 'vc', mv(WK[:3], 81), .45, n=1, wet=.8, swell=.3, pan=.45, acc=0); s.sing('fem', [(72, 62, 6), (78, 61, 6), (84, 62, 6), (90, 58, 6)], 5, 'o', seed=71)
    s.play('pno', 'pno', [(96, 62, 2), (98, 65, 1), (99, 69, 7), (108, 57, 2), (110, 53, 1), (111, 50, 8)], .28, n=1, wet=.8, acc=0); return s, dict(pno=-23, solo=-20, pad=-27, vc=-20.5, fem=-25), 3.4
# ── 過關：八秒，主角的前四個音變成大調
def eWin(O):
    s = Score(O, 20, 60 / 132, 81, 3); s.play('mel', 'horn', [(0, 62, 1), (1, 66, 1), (2, 69, 2), (4, 71, 1.5), (5.5, 69, .5), (6, 74, 6)], .85, n=4, wet=.5); s.play('str', 'vn', [(0, 62, 1), (1, 66, 1), (2, 69, 2), (4, 71, 1.5), (5.5, 69, .5), (6, 74, 6)], .75, n=3, wet=.5, pan=-.3); s.play('low', 'tbn', [(0, 50, 4), (4, 55, 2), (6, 50, 6), (6, 57, 6)], .75, n=2, pan=.25); s.play('low', 'tuba', [(0, 38, 4), (4, 43, 2), (6, 38, 6)], .8, n=2)
    s.hits('war', 'giant', [(0, .8), (2, .6), (4, .7), (5.5, .5), (6, 1)], 1, 0, .5); s.hits('cym', 'clash', [(6, .8)], 1, .2, .6, dur=4); s.sing('fem', [(6, 69, 5)], 7, 'a', seed=80); s.play('solo', 'solo', [(12, 69, 1), (13, 66, 1), (14, 62, 5)], .42, n=1, wet=.8, swell=.3); return s, dict(mel=-19, str=-22, low=-21, war=-22, cym=-30, fem=-22, solo=-25), 2.8
# 曲名 → (寫法, 種類, 一小節幾拍)：0＝不分層、3＝機甲戰三層、5＝步行三層、2＝播一次
CUES = dict(eTheme=(eTheme, 0, 6), eRace=(eRace, 0, 6), eYard=(eYard, 5, 6), eClaw=(eClaw, 3, 4), eSite=(eSite, 3, 4), eBeach=(eBeach, 5, 4), eRun=(eRun, 3, 4), eBomb=(eBomb, 5, 4), eDuel=(eDuel, 5, 6), eLoss=(eLoss, 0, 6), eWin=(eWin, 2, 4))
def make(a):
    name, root, idx, out, wav = a; t0 = time.time(); fn, kind, bar = CUES[name]; s, T, hs = fn(Orch(root, idx)); bpm = round(240 / (bar * s.spb), 3)
    if kind == 2: m = s.mix(T, hs, [(0, 0), (s.beats, 0)]) * db(-2.5); S = {'': m}; L = round(len(m) / SR * 32000) / 32000
    else:
        S = master(s.layers(T, hs), -16 if kind == 0 else -13.5); m = .65 * S['calm'] + S['drive'] + S['full']; L = s.L
        if kind == 0: m = S['calm'] + S['drive'] + S['full']; m *= min(db(-16 - lufs(m)), .88 / np.abs(m).max()); S = {'': m}
    for k, y in S.items(): save(np.clip(y, -1, 1), f'{out}/{name}{k and "-" + k}.mp3', kind != 2, {'': 112, 'calm': 64, 'drive': 80, 'full': 96}[k])
    if wav: from scipy.io import wavfile; wavfile.write(f'{wav}/{name}.wav', SR, (np.clip(m, -1, 1) * 32767).astype(np.int16))
    b = SR * 4; return dict(n=name, cue=[round(L, 6), bpm, kind], lufs=round(lufs(m), 1), pk=round(float(np.abs(m).max()), 2), bytes=sum(os.path.getsize(f'{out}/{name}{k and "-" + k}.mp3') for k in S), sec=round(time.time() - t0), env=[int(20 * np.log10(np.sqrt((m[i:i + b] ** 2).mean()) + 1e-9)) for i in range(0, len(m), b)], **{k: round(lufs(v), 1) for k, v in S.items() if k})
if __name__ == '__main__':
    root, idx, out = sys.argv[1:4]; W0 = os.environ.get('WAV'); names = sys.argv[4:] or list(CUES); os.makedirs(out, exist_ok=True)
    if W0: os.makedirs(W0, exist_ok=True)
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(min(3, len(names))) as ex:
        for i in ex.map(make, [(n, root, idx, out, W0) for n in names]): print(json.dumps(i), flush=True)
