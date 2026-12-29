"""本篇、前傳、續作的配樂：跟回憶篇同一套「兩個人的歌」。主角主題 H 往上爬、黑犬主題 K 往下壓，另外八條旋律都從這兩條長出來。
每段劇情一首：拍子（四四、六八、五四）、鼓、低音、弦樂音型、銅管節奏、旋律交給誰，全部逐首寫。
用法：python dev/audio/saga.py <取樣目錄> <取樣索引.json> <輸出目錄> [曲名…]；WAV=目錄 時另存整曲 wav；只跑 --check 檢查曲譜"""
import sys, os, json, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duet import *
DEG = (0, 2, 3, 5, 7, 8, 10); DUR = dict(s=.25, e=.5, d=.75, q=1, t=1.5, h=2, p=3, w=4)
def tune(txt):                                     # 音級寫法：1＝D4，8＝D5，0 以下往低走；# b 升降；時值 s¼ e½ d¾ q1 t1½ h2 p3 w4
    out = []; b = 0
    for i, bar in enumerate(txt.split('|')):
        for x in bar.split(): a = x[:-1]; n = int(a.rstrip('#b')) - 1; out.append((b, 62 + 12 * (n // 7) + DEG[n % 7] + a.count('#') - a.count('b'), DUR[x[-1]])); b += DUR[x[-1]]
        assert b == 4 * (i + 1), (txt[:20], i + 1, b)
    return out
TH = {
 'H': (HC, H), 'K': (KC * 2, K + mv(K, 16)),
 'MATE': ('F C Dm Bb F Gm Bb C'.split(), tune('3q 5q 7h | 7t 6e 4h | 5t 6e 5q 3q | 3p 1q | 3q 5q 7h | 8t 7e 6h | 6q 5q 3q 6q | 4p 2q')),                   # 同伴：暖、往前走
 'SEA': ('Dm Eb Dm Bb Gm Dm Eb A'.split(), tune('1h 5h | 4p 6q | 5w | 3h 1h | 4h 6h | 5p 3q | 2bh 4h | 2h 0#h')),                                       # 海：慢、很大的東西在底下
 'COLD': ('Dm Am Bb F Gm Dm Bb A'.split(), tune('5h 8h | 7p 5q | 6h 3h | 5p 7q | 8h 6h | 5p 3q | 1q 3q 6h | 5p 7#q')),                                   # 雪
 'RACE': ('Dm F C Gm Bb F Gm A'.split(), tune('1e 3e 5q 5e 6e 5q | 7t 5e 3h | 4e 4e 7q 4e 5e 4q | 6t 4e 1h | 3e 5e 6q 8e 7e 6q | 7t 5e 3h | 4e 6e 8q 6e 8e 6q | 5p 7#q')),   # 狂奔
 'STEEL': ('Dm Dm Bb A Dm Gm Eb A'.split(), tune('5p 3e 1e | 1w | 6p 3e 1e | 2w | 8p 5e 3e | 4h 6h | 2bh 6h | 5p 7#q')),                                 # 巨砲與要塞
 'OATH': ('Bb C Dm F Gm Bb C Dm'.split(), tune('3q 5e 6e 8h | 7t 6e 4h | 5q 6e 7e 8h | 7p 5q | 6q 8e 6e 4h | 3q 5e 6e 8h | 9t 8e 7h | 8w')),             # 不放手
 'NIGHT': ('Dm Bb Gm A Dm C Bb A'.split(), tune('1d 3d 5e 5h | 6d 5d 3e 3h | 4d 6d 8e 8h | 7#t 5e 5h | 8d 5d 3e 5h | 4d 7d 9e 7h | 6d 8d 6e 3h | 5p 2q')),   # 夜襲
 'LOW': ('Dm C Bb A Dm C Eb A'.split(), tune('1t -2e 1h | 2t 0e -3h | 1t 3e -1h | -2p 0#q | 3t 1e -2h | 4t 2e 0h | 4t 2be -1h | 2p 0#q')),               # 壓低身體
}
warp = lambda b: 6 * (b // 4) + np.interp(b % 4, (0, 1, 2, 3, 4), (0, 2, 3, 5, 6))      # 四拍改成六八：長短長短
def fit(name, L):
    ch, m = TH[name]
    if L == 6: m = {'H': W, 'K': WK + mv(WK, 24)}.get(name) or [(warp(b), n, warp(b + d) - warp(b)) for b, n, d in m]
    if L == 5: m = [(b + b // 4, n, d + ((b + d) % 4 == 0)) for b, n, d in m]
    return ch, m
def under(ch, L, at, lo=46): return [(at + i * L + o, m, d) for i, c in enumerate(ch) for (o, d), m in zip({4: ((0, 1), (1, 1), (2, 2)), 6: ((0, 2), (2, 1), (3, 3)), 5: ((0, 2), (2, 1), (3, 2))}[L], near(c, lo)[::-1])]
def second(m, ch, L, at):                           # 下方和聲：旋律底下最近的和弦音
    out = []
    for b, n, d in m: c = ch[min(len(ch) - 1, int((b - at) // L))]; out.append((b, max(k for k in range(n - 12, n - 2) if k % 12 in Q[c]), d))
    return out
# 鼓：每小節 [時刻, 力度]；c＝潛伏時就有的輕聲、w＝大鼓、b＝低音鼓、t＝中鼓、s＝小鼓、m＝煞車鼓、a＝鐵砧、r＝軍鼓
GR = {
 'march': dict(L=4, c='r0:.4 .75:.2 1:.3 2:.4 2.5:.2 3:.3 3.5:.3', w='0:1 1.5:.6 2:.5 3:.8 3.5:.5', b='0:1 2:.9', t='.5:.4 1:.5 1.75:.4 2.5:.5 3.25:.5 3.75:.6', s='1:.7 3:.85 3.75:.35'),
 'gallop': dict(L=4, c='r0:.35 .5:.18 .75:.25 1:.35 1.5:.18 1.75:.25 2:.35 2.5:.18 2.75:.25 3:.35 3.5:.18 3.75:.25', w='0:1 .75:.45 1.5:.7 2.5:.75 3.25:.5', b='0:1 1:.8 2:1 3:.8', t='.5:.4 .75:.5 1.5:.4 1.75:.5 2.5:.4 2.75:.5 3.5:.5 3.75:.65', s='1:.8 3:.9'),
 'heavy': dict(L=4, c='h0:.6 .5:.35', w='0:1 2.5:.75 3.5:.5', b='0:1 2.5:.8', t='3:.4 3.25:.45 3.5:.55 3.75:.7', s='2:1'),
 'machine': dict(L=4, c='m0:.5 .75:.3 1.5:.4 2:.5 2.75:.3 3.5:.4', w='0:1 1.5:.6 2.75:.7', b='0:1 1.5:.7 2.75:.8', t='3.5:.5 3.75:.65', s='2:.95', a='1:.6 3:.85'),
 'motor': dict(L=4, c='m0:.3 .5:.18 1:.3 1.5:.18 2:.3 2.5:.18 3:.3 3.5:.25', w='0:.9 2.75:.6 3.5:.5', b='0:1 1:.95 2:1 3:.95', t='1.75:.4 3.75:.5', s='1:.85 3:.9 3.75:.35', m='.5:.4 1.5:.4 2.5:.4 3.5:.45'),
 'broken': dict(L=4, c='h0:.5 1.5:.35 2.75:.35', w='0:1 1.5:.65 2.75:.7', b='0:1 .75:.5 1.75:.6 2.5:.9', t='.5:.35 2.25:.4 3.25:.45 3.5:.5', s='1:.9 2.25:.3 3:.95 3.75:.4'),
 'tribal': dict(L=4, c='g0:.5 .75:.3 1.5:.4 2:.3 2.75:.3 3:.4 3.5:.3', w='0:1 .75:.6 1.5:.85 2.25:.5 3:.9 3.5:.6', b='0:1 1.5:.7 3:.8', t='.25:.4 .5:.4 1:.5 1.25:.4 1.75:.5 2:.5 2.5:.55 2.75:.5 3.25:.5 3.75:.65', s='3:.5'),
 'train': dict(L=4, c='r0:.4 .25:.12 .5:.22 .75:.14 1:.32 1.25:.12 1.5:.22 1.75:.14 2:.36 2.25:.12 2.5:.22 2.75:.14 3:.32 3.25:.14 3.5:.24 3.75:.2', w='0:1 1.5:.55 2:.75 3.5:.5', b='0:1 .5:.4 1:.7 2:1 2.5:.4 3:.7', t='3.25:.4 3.5:.5 3.75:.6', s='1:.6 3:.7'),
 'pulse': dict(L=4, c='h0:.6 .6:.4', w='0:.8 2.5:.6', b='0:.9 2.5:.6', t='3.5:.4 3.75:.5', s='2:.6'),
 'six': dict(L=6, c='h0:.6 1:.35 3:.45', w='0:1 2:.55 3:.8 5:.6', b='0:1 3:.8', t='1:.5 2.5:.4 4:.6 5:.55 5.5:.7', s='3:.6'),
 'sixrun': dict(L=6, c='r0:.4 1:.2 2:.25 3:.35 4:.2 5:.25', w='0:1 1.5:.5 3:.85 5:.65', b='0:1 2:.5 3:.9 5:.5', t='.5:.4 1:.5 2:.4 2.5:.5 3.5:.4 4:.6 4.5:.5 5:.6 5.5:.7', s='3:.9 5.5:.4'),
 'sixslow': dict(L=6, c='h0:.6 .8:.4', w='0:1 5:.5', b='0:1 3:.6', t='4:.35 4.5:.4 5:.5 5.5:.6', s='3:.8'),
 'five': dict(L=5, c='h0:.6 1.5:.4 3:.5 4:.35', w='0:1 1.5:.7 3:.9 4:.65 4.5:.5', b='0:1 1.5:.6 3:.9', t='.5:.35 1:.45 2:.45 2.5:.55 3.5:.4 4.25:.5 4.5:.55 4.75:.65', s='2:.6 4:.85'),
}
P = lambda t: [(float(a), float(b)) for a, b in (x.split(':') for x in t.split())]
BASS = {4: dict(a=(0, 3, 6, 8, 11, 14), b=(0, 2, 4, 6, 8, 10, 12, 14), g=(0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15), d=(0, 1, 4, 6, 7, 10, 12, 13), s=(0, 6, 12)), 6: dict(a=(0, 2, 4, 6, 8, 10), b=(0, 3, 4, 6, 9, 10), g=(0, 1, 2, 4, 6, 7, 8, 10), d=(0, 5, 6, 10), s=(0, 6)), 5: dict(a=(0, 3, 6, 9, 12, 14, 16, 18), b=(0, 2, 4, 6, 8, 10, 12, 14, 16, 18), g=(0, 2, 3, 6, 8, 9, 12, 14, 15, 18), d=(0, 6, 12, 16), s=(0, 12))}

class Saga(Loop):
    up = 0
    def _m(s, m): m += s.up; return m - 12 if m > TOP else m + 12 if m < 24 else m
    def play(s, g, inst, L, *a, **k): super().play(g, inst, [(b, s._m(m), *r) for b, m, *r in L], *a, **k)
    def sing(s, g, L, *a, **k): super().sing(g, [(b, m + s.up, d) for b, m, d in L], *a, **k)
    def synth(s, ch, at, L, pat, bright, vel=.8):
        for i, c in enumerate(ch):
            for j in BASS[L][pat]: s.add('bass', pulse_note(bass(c, 26) + s.up + (12 if j and j % 8 == 6 else 0), .22 * s.spb, bright, 1.15 if j % 4 == 0 else .8, 2.4), at + i * L + j * (.25 if L != 6 else .5), vel, 0, .05)
    def groove(s, n, at, bars, v, drums=True, drive=True):
        G = GR[n]; L = G['L']; rep = lambda t, k=1: [(at + i * L + o, x * v * k) for i in range(bars) for o, x in P(t)]
        c = G['c']; s.lay = 'calm'; s.hits('cperc', {'r': 'drum3_marching', 'h': 'giant', 'm': 'Brake Drum', 'g': 'mallet'}[c[0]], rep(c[1:]), .8, -.1, .35, **({'pitch': 5, 'dur': .7} if c[0] == 'm' else {}))
        if not drive: return
        s.lay = 'drive'
        if drums:
            s.hits('war', 'giant', rep(G['w']), 1, -.05, .35); s.hits('war', 'Bass Drum 2', rep(G['b']), .8, .05, .3); s.hits('snare', 'drum2', rep(G['s']), .8, -.15, .35); s.hits('tom', 'tenor_lower', rep(G['t']), .7, .3, .3)
            for i in range(0, bars, 2): s.boom(at + i * L, .85)
        else: s.hits('war', 'giant', [(at + i * L, .55 * v) for i in range(bars)], 1, 0, .5)
        if 'm' in G: s.hits('metal', 'Brake Drum', rep(G['m']), .7, -.35, .25, pitch=7, dur=.5)
        if 'a' in G: s.hits('metal', 'Anvil', rep(G['a']), .8, .35, .4, pitch=-6, dur=1.5)

# 潛伏時誰在唱（calm）
def calm(s, how, m, ch, L, at, v):
    s.lay = 'calm'; low = [(b, n - 12, d) for b, n, d in m]
    if how == 'pno': s.play('cmel', 'pno', m, .42 * v, n=1, wet=.55, acc=0)
    elif how == 'low': s.play('cmel', 'pno', low, .5 * v, n=1, wet=.5, acc=0)
    elif how == 'solo': s.play('cmel', 'solo', m, .45 * v, n=1, wet=.7, swell=.28, acc=0)
    elif how == 'vc': s.play('cmel', 'vc', low, .5 * v, n=2, wet=.6, swell=.28, pan=.2, acc=0)
    elif how == 'horn': s.play('cmel', 'horn', low, .42 * v, n=1, wet=.8, swell=.25, acc=0)
    elif how == 'harp': s.play('cmel', 'harp', m, .5 * v, n=1, wet=.6, pan=-.25, acc=0)
    elif how == 'hum': s.sing('cmel', [(b, n - (12 if n > 71 else 0), d) for b, n, d in m], 5, 'o', seed=int(at) + 5)
    elif how == 'pair': s.play('cmel', 'solo', m, .42 * v, n=1, wet=.7, swell=.28, pan=-.25, acc=0); s.play('cmel', 'vc', under(ch, L, at), .42 * v, n=1, wet=.7, swell=.28, pan=.3, acc=0)
# 開打時誰在唱（full）
def full(s, how, m, ch, L, at, v, rif):
    s.lay = 'full'; lo = [(b, n - 12, d) for b, n, d in m]; two = second(m, ch, L, at) if m else []; und = under(ch, L, at); A = dict(acc=0)
    if how == 'hero': s.play('mel', 'horn', m, .88 * v, n=4, wet=.45, **A); s.play('mel', 'vn', m, .75 * v, n=3, pan=-.3, **A)
    elif how == 'str': s.play('mel', 'vn', m, .85 * v, n=3, pan=-.3, swell=.08, **A); s.play('mel', 'va', lo, .75 * v, n=2, pan=-.05, **A); s.play('dog', 'vc', und, .75 * v, n=2, pan=.25, **A)
    elif how == 'dark': s.play('dog', 'tbn', lo if min(n for _, n, _ in m) > 57 else m, .92 * v, n=3, pan=.25, **A); s.play('dog', 'tuba', [(b, n - 24 if min(x for _, x, _ in m) > 57 else n - 12, d) for b, n, d in m], .9 * v, n=2, **A); s.play('dog', 'vc', lo if min(n for _, n, _ in m) > 57 else m, .85 * v, n=3, pan=-.2, **A)
    elif how == 'brass': s.play('mel', 'tpt', m, .72 * v, n=2, pan=.15, wet=.45, **A); s.play('mel', 'horn', two, .85 * v, n=3, pan=-.2, **A); s.play('dog', 'tbn', lo, .85 * v, n=3, pan=.3, **A)
    elif how == 'voice': s.sing('fem', m, 7, 'a', seed=int(at) + 11); s.sing('fem2', two, 6, 'a', seed=int(at) + 12); s.play('mel', 'horn', lo, .7 * v, n=3, wet=.55, **A)
    elif how == 'duel': s.play('mel', 'horn', m, .9 * v, n=4, wet=.45, pan=-.2, **A); s.play('mel', 'vn', m, .8 * v, n=3, pan=-.4, **A); s.play('dog', 'tbn', und, .95 * v, n=3, pan=.4, **A); s.play('dog', 'tuba', [(b, n - 12, d) for b, n, d in und], .9 * v, n=2, pan=.2, **A)
    elif how == 'solo': s.play('mel', 'solo', m, .85 * v, n=1, wet=.45, pan=-.2, **A); s.play('dog', 'vc', und, .85 * v, n=3, wet=.4, pan=.3, **A)
    elif how == 'epic':
        s.play('mel', 'horn', m, .95 * v, n=4, wet=.5, swell=.08, **A); s.play('mel', 'vn', m, .85 * v, n=3, pan=-.35, swell=.08, **A); s.play('high', 'tpt', two, .65 * v, n=2, pan=.25, wet=.5, **A); s.play('dog', 'tbn', und, .88 * v, n=3, pan=.35, **A); s.play('dog', 'tuba', [(b, n - 12, d) for b, n, d in und], .85 * v, n=2, pan=.1, **A)
        s.sing('fem', m, 8, 'a', seed=int(at) + 21); s.sing('fem2', two, 6, 'a', seed=int(at) + 22)
    elif how == 'riff':                             # 沒有旋律的段落：低音銅管咬一個短句，每兩小節答一次
        R = []; ans = []
        for i, c in enumerate(ch):
            t = near(c, 46); r = bass(c, 38); R += [(at + i * L + o, r if j % 3 != 2 else t[1], .5) for j, o in enumerate(rif)]
            if i % 2: ans.append((at + i * L + L / 2, t[2] if t[2] < 60 else t[1], L / 2))
        s.play('riff', 'tbnS', [(b, n + 12, d) for b, n, d in R], .9 * v, n=2, pan=.25, **A); s.play('riff', 'tubaS', R, .9 * v, n=2, **A); s.play('riff', 'vcS', R, .85 * v, n=2, pan=-.2, **A); s.play('ans', 'horn', ans, .8 * v, n=3, wet=.6, swell=.2, **A)
# 每首獨有的顏色
def color(s, k, ch, L, at, v):
    N = L * len(ch); B = range(len(ch)); s.lay = 'calm'
    if k == 'clock': s.hits('tick', 'Brake Drum', [(at + b, .3 if b % 2 else .45) for b in range(N)], .7, .45, .5, pitch=12, dur=.3)
    elif k == 'toll': s.hits('bell', 'Anvil', [(at + i * L, .6) for i in B if i % 4 == 0], .8, .2, .95, pitch=-14, dur=3)
    elif k == 'gong': s.hits('bell', 'Gong 1', [(at, .7)] + [(at + N / 2, .4)], .8, .1, .8, dur=4)
    elif k == 'sonar': s.play('bell', 'harp', [(at + i * L, 74, 2) for i in B if i % 2 == 0] + [(at + i * L + .75, 74, 2, .4) for i in B if i % 2 == 0], .5, n=1, wet=1, pan=.35, acc=0)
    elif k == 'ice': s.play('ice', 'harp', arp(ch, at, L, 62, (0, 2, 1, 2), .5 if L == 4 else 1, 2, (0,)), .32, n=1, wet=.8, pan=.35, acc=0); s.play('trem', 'vnT', pads(ch, at, 57, L), .26, n=1, wet=.6)
    elif k == 'trem': s.play('trem', 'vnT', pads(ch, at, 57, L), .32, n=1, wet=.5); s.play('trem', 'vcT', roots(ch, at, L, 38, d=L), .34, n=2, wet=.4, pan=.2)
    elif k == 'morse': s.play('code', 'hornS', [(at + i * L + o, near(c, 57)[1], d) for i, c in enumerate(ch) if i % 2 == 0 for o, d in ((0, .2), (.5, .2), (1, .2), (2, .5), (3, .5), (4, .5), (5.5, .2), (6, .2), (6.5, .2)) if o < 2 * L], .5, n=1, wet=.7, pan=-.35, acc=0)
    elif k == 'pads': s.play('pad', 'va', pads(ch, at, 52, L), .3, n=1, wet=.6, swell=.3, acc=0); s.play('pad', 'cb', roots(ch, at, L, 26, d=L), .34, n=2, wet=.5, swell=.2, acc=0)
    elif k == 'arp': s.play('arp', 'pno', arp(ch, at, L, 50, (0, 1, 2, 3, 2, 1) if L == 6 else (0, 2, 3, 2, 4, 2, 3, 2) if L == 4 else (0, 1, 2, 3, 2), 1 if L != 4 else .5, 1.8, (0, 3) if L == 6 else (0, 2)), .34 * v, n=1, wet=.45, acc=0)
    elif k == 'harps': s.play('arp', 'harp', arp(ch, at, L, 50, (0, 1, 2, 3, 4, 3, 2, 1), .5 if L == 4 else 1, 2, (0,)), .4 * v, n=1, wet=.55, pan=-.35, acc=0)
    elif k == 'growl':
        for i, c in enumerate(ch): s.add('growl', reese(bass(c, 26) + s.up, L * s.spb, (110, 520), i), at + i * L, .6, 0, .1)
    elif k == 'timp': s.lay = 'drive'; s.play('timp', 'timp', [(at + i * L + o, bass(c, 38), 1) for i, c in enumerate(ch) for o in (0, L - 1)], .8 * v, n=1, wet=.4)
    elif k == 'shout': s.lay = 'full'; s.sing('shout', [(at + i * L + o, near(c, 60)[1], .4) for i, c in enumerate(ch) for o in ((0, L / 2) if i % 2 else (0,))], 8, 'a', seed=int(at) + 31, wet=.6)
    elif k == 'fast': s.lay = 'full'; s.play('fast', 'vnS', arp(ch, at, L, 50, (3, 2, 1, 2, 3, 2, 1, 0) if L != 6 else (3, 2, 3, 1, 3, 0), .25 if L != 6 else .5, .8, (0,)), .62 * v, n=1, pan=-.38, wet=.2, acc=0)

# 曲名：每分鐘單位拍（六八拍的單位是八分音符）、鼓、移調、低音(型, 亮度)、弦樂(樂器, 音型, 間隔)、銅管落點、低銅管短句落點、顏色、段落…
# 段落＝旋律[*放慢一倍][~只借和聲]:潛伏:開打[:記號]；記號 x＝鼓退開、q＝只剩底層、+n＝升 n 個半音
A, D_ = 'vaS', 'vcS'
MIL = {   # 三層戰鬥曲：機甲（3）、步行（5）
 # ── 本篇
 'battle1': (138, 'march', 0, ('a', .4), (A, (0, 1, 2, 1, 3, 1, 2, 1), .25), (0, 1.5, 3), (0, .75, 1.5, 2.5), 'pads timp', 'H:horn:hero', 'LOW:low:riff', 'H:pno:brass:x', 'H*:horn:epic'),
 'tide': (208, 'six', 0, ('d', .25), (A, (0, 1, 2, 3, 2, 1), .5), (0, 3), (0, 2, 3, 5), 'pads gong harps', 'SEA:horn:dark', 'H:vc:hero', 'SEA:hum:voice:x', 'H:horn:epic'),
 'encircled': (134, 'broken', 2, ('d', .45), (A, (0, 2, 1, 3, 1, 2, 0, 1), .25), (0, 2.5), (0, 1.5, 2, 3.5), 'arp growl', 'LOW:low:riff', 'MATE:pno:hero', 'K:vc:dark:x', 'MATE*:solo:epic'),
 'ridgeline': (116, 'gallop', -2, ('g', .3), (A, (0, 0, 1, 2, 2, 1), .5), (0, 2), (0, 1.5, 3), 'harps pads', 'MATE:horn:str', 'OATH:harp:hero', 'LOW:vc:riff:x', 'MATE:horn:epic', 'OATH:solo:epic:+2'),
 'ravine': (148, 'five', 0, ('a', .45), (D_, (0, 0, 3, 0, 2, 0, 3, 1, 0, 2), .5), (0, 3), (0, 1.5, 3, 4), 'trem gong', 'STEEL:low:dark', 'LOW:vc:riff', 'H:horn:hero', 'STEEL:hum:epic'),
 'blackDog': (196, 'six', -3, ('b', .4), (A, (0, 1, 2), .5), (0, 3, 5), (0, 2, 3), 'arp toll', 'K:low:dark', 'LOW:vc:riff:x', 'K:pair:duel', 'H:solo:duel', 'K:vc:epic'),
 'supply': (144, 'train', 3, ('b', .35), (A, (0, 1, 2, 3, 2, 1, 0, 2), .25), (0, 1.5, 3), (0, .5, 1.5, 2.5, 3), 'morse', 'RACE:pno:str', 'MATE:horn:hero', 'LOW:low:riff', 'RACE:pno:brass', 'MATE:harp:epic'),
 'siege': (100, 'heavy', 0, ('s', .5), (D_, (0, 0, 1, 0, 0, 1, 0, 2), .5), (0, 2.5), (0, 1, 2.5), 'growl gong timp', 'STEEL:horn:dark', 'LOW:low:riff:x', 'STEEL:hum:brass', 'H:horn:epic'),
 'blade': (228, 'sixrun', -3, ('g', .5), (A, (3, 2, 1, 2, 3, 1), .5), (0, 3), (0, 1, 3, 5), 'fast', 'K:solo:solo', 'H:pair:duel', 'K:vc:dark:x', 'H:solo:duel', 'H:solo:epic:+2'),
 'blaze': (160, 'motor', 2, ('g', .55), (A, (0, 3, 1, 3, 2, 3, 1, 3), .25), (0, 1.5, 3), (0, .75, 1.5, 2.25, 3), 'clock fast', 'RACE:pno:hero', 'LOW:low:riff', 'RACE:harp:brass', 'OATH:solo:voice:x', 'RACE:pno:epic'),
 'oath': (126, 'gallop', 0, ('a', .4), (A, (0, 1, 2, 1), .25), (0, 2), (0, 1.5, 3), 'pads timp', 'OATH:solo:str', 'K:vc:dark', 'OATH:pair:duel', 'K:low:riff:x', 'OATH:horn:epic:+2'),
 'airfield': (148, 'motor', 2, ('b', .45), (A, (0, 2, 3, 2, 1, 2, 3, 2), .25), (0, .75, 2.5), (0, 1.5, 2.5), 'morse arp', 'NIGHT:pno:brass', 'LOW:low:riff', 'NIGHT:harp:hero', 'H:horn:voice:x', 'NIGHT:solo:epic'),
 'stronghold': (106, 'machine', -3, ('a', .6), (D_, (0, 3, 0, 0, 2, 0, 3, 0), .5), (0, 1.5, 2.75), (0, .75, 1.5, 2.75), 'growl', 'STEEL:low:dark', 'H:horn:hero', 'LOW:vc:riff', 'STEEL:hum:epic:+3'),
 'intercept': (152, 'broken', 2, ('g', .5), (A, (3, 1, 2, 0, 3, 1, 2, 1), .25), (0, 1.75, 2.5), (0, .75, 1.75, 2.5), 'clock trem', 'NIGHT:solo:riff', 'NIGHT:pno:str', 'RACE:harp:hero', 'K:vc:dark:x', 'NIGHT:horn:epic'),
 'nightHeron': (240, 'sixrun', 0, ('b', .5), (A, (0, 2, 1, 3, 1, 2), .5), (0, 2, 3), (0, 1.5, 3, 4.5), 'harps fast', 'NIGHT:harp:solo', 'LOW:low:riff', 'NIGHT:solo:hero', 'K:vc:dark:x', 'NIGHT:hum:epic:+2'),
 'final': (142, 'march', -2, ('g', .5), (A, (0, 1, 2, 3, 2, 1, 3, 2), .25), (0, 1.5, 3), (0, .75, 1.5, 3), 'timp fast', 'K:low:dark', 'H:horn:hero', 'OATH:solo:voice:x', 'H*:horn:epic:+2'),
 # ── 前傳：地下與雪地用步行三層，偷到機甲後才有完整軍樂
 'zFall': (104, 'pulse', 0, ('s', .25), (D_, (0, 0, 2, 0, 0, 1, 0, 0), .5), (0, 2.5), (0, 1.5, 2.5), 'trem clock', 'LOW:low:riff', 'H:pno:str', 'LOW:vc:dark:x', 'H:solo:hero'),
 'zCord': (122, 'broken', -2, ('d', .35), (A, (0, 1, 0, 2, 0, 1, 0, 3), .25), (0, 1.75), (0, .75, 2.5), 'clock arp', 'NIGHT:low:riff', 'LOW:pno:str', 'NIGHT:harp:brass', 'H:solo:epic'),
 'zNorth': (152, 'sixslow', 0, ('s', .2), (D_, (0, 2, 3, 0, 3, 2), 1), (0, 3), (0, 3, 5), 'ice pads', 'COLD:solo:str', 'LOW:low:riff:x', 'COLD:hum:voice', 'MATE:pno:epic'),
 'zRoad': (138, 'train', 1, ('b', .4), (A, (0, 2, 0, 1, 0, 2, 0, 3), .25), (0, 2.5), (0, .5, 1.5, 3), 'morse', 'LOW:pno:riff', 'RACE:low:str', 'MATE:horn:hero', 'RACE:pno:epic'),
 'zIgnite': (140, 'march', 0, ('a', .45), (A, (0, 1, 2, 3), .25), (0, 1.5, 3), (0, .75, 1.5, 2.5), 'pads timp', 'LOW:low:riff', 'H:horn:hero', 'OATH:solo:voice:x', 'H:horn:epic', 'H:horn:epic:+2'),
 'zSortie': (132, 'gallop', 0, ('g', .35), (A, (0, 1, 2, 1, 0, 2, 1, 2), .25), (0, 2, 3.5), (0, 1.5, 2, 3.5), 'arp', 'H:pno:str', 'RACE:horn:hero', 'LOW:low:riff', 'H:solo:epic'),
 'zHound': (142, 'five', -3, ('g', .5), (A, (0, 1, 2, 1, 3, 1, 2, 1, 0, 1), .25), (0, 1.5, 3), (0, 1.5, 3, 4.5), 'toll growl', 'K:low:dark', 'LOW:vc:riff', 'K:hum:duel'),
 'zDuel': (212, 'sixrun', -3, ('a', .5), (A, (0, 3, 2, 3, 1, 3), .5), (0, 3, 4), (0, 2, 3, 5), 'fast arp', 'K:vc:dark', 'H:solo:duel', 'LOW:low:riff:x', 'K:pair:duel', 'H:horn:epic'),
 # ── 續作：海、霧、艦隊
 'lCustoms': (114, 'pulse', -2, ('a', .25), (D_, (0, 0, 0, 2), .5), (0, 3), (0, 1.5, 3), 'clock trem', 'NIGHT:low:riff', 'LOW:pno:str', 'NIGHT:vc:hero'),
 'lNight': (138, 'sixslow', -3, ('s', .2), (A, (0, 1, 2, 1, 0, 1), 1), (0, 5), (0, 2, 3), 'sonar pads', 'LOW:hum:riff:x', 'NIGHT:solo:str', 'K:low:dark'),
 'lAlarm': (152, 'tribal', -3, ('d', .55), (A, (3, 2, 1, 0, 3, 2, 1, 0), .25), (0, .75, 1.5, 3), (0, .75, 1.5, 2.25), 'toll fast', 'K:low:dark', 'NIGHT:vc:brass', 'LOW:low:riff', 'K:hum:epic'),
 'lCold': (86, 'heavy', 2, ('s', .2), (D_, (0, 1, 2, 1), 1), (0,), (0, 2.5), 'ice sonar', 'COLD:hum:voice:x', 'COLD:solo:str'),
 'lFreeze': (140, 'train', 2, ('g', .4), (A, (0, 3, 2, 3, 1, 3, 2, 3), .25), (0, 1.5, 3), (0, .5, 1.5, 2.5), 'ice clock', 'COLD:harp:hero', 'LOW:low:riff', 'RACE:pno:brass', 'COLD:solo:epic'),
 'lOrders': (118, 'march', 0, ('b', .3), (D_, (0, 0, 1, 0, 2, 0, 1, 0), .5), (0, 2), (0, 1, 2, 3), 'morse pads', 'MATE:horn:str', 'LOW:low:riff', 'MATE:pno:hero'),
 'lBoot': (220, 'sixrun', 0, ('g', .45), (A, (0, 1, 2, 3, 1, 2), .5), (0, 3, 5), (0, 1.5, 3, 5), 'arp timp', 'LOW:low:riff', 'H:horn:hero', 'MATE:solo:voice:x', 'H:horn:epic:+2'),
 'lBreak': (138, 'machine', 0, ('g', .6), (A, (0, 0, 2, 0, 3, 0, 2, 1), .25), (0, .75, 1.5, 2.75), (0, .75, 1.5, 2.75, 3.5), 'growl fast', 'RACE:low:dark', 'STEEL:horn:brass', 'LOW:low:riff', 'H:pno:epic'),
 'lConvoy': (192, 'six', 2, ('a', .3), (A, (0, 2, 1, 2, 3, 2), .5), (0, 3), (0, 3, 5), 'harps pads', 'MATE:horn:hero', 'SEA:vc:str', 'LOW:low:riff', 'MATE:solo:epic'),
 'lCaptain': (158, 'five', -3, ('b', .5), (A, (3, 1, 2, 1, 3, 0, 2, 1, 3, 1), .25), (0, 1.5, 3, 4), (0, 1.5, 3, 4), 'toll fast', 'NIGHT:solo:solo', 'K:vc:dark', 'NIGHT:horn:duel', 'OATH:solo:epic'),
 'lRush': (156, 'motor', 2, ('g', .5), (A, (0, 1, 3, 1, 2, 1, 3, 2), .25), (0, 1.5, 2.5), (0, .75, 1.5, 2.5, 3.25), 'sonar fast', 'RACE:harp:brass', 'SEA:horn:dark', 'LOW:low:riff:x', 'RACE:pno:hero', 'MATE:horn:epic'),
 'lWhale': (168, 'sixslow', 0, ('s', .55), (D_, (0, 0, 2, 0, 3, 0), 1), (0, 5), (0, 2, 3), 'sonar growl gong', 'SEA:hum:dark', 'LOW:low:riff', 'SEA:horn:brass', 'SEA:hum:epic'),
 'lBarrage': (146, 'tribal', -2, ('b', .55), (A, (0, 3, 0, 2, 0, 3, 0, 1), .25), (0, 1.5, 3), (0, .75, 1.5, 3), 'gong shout', 'STEEL:horn:dark', 'RACE:pno:hero', 'LOW:vc:riff', 'STEEL:hum:epic:+2'),
 'lLeap': (252, 'sixrun', 2, ('b', .4), (A, (0, 1, 2, 3, 2, 1), .5), (0, 3), (0, 1.5, 3), 'harps fast', 'OATH:harp:str', 'MATE:horn:hero', 'LOW:low:riff', 'NIGHT:solo:voice:x', 'OATH:horn:epic'),
 'lBeast': (122, 'tribal', 0, ('d', .65), (D_, (0, 0, 3, 0, 0, 3, 0, 2), .25), (0, 1.5, 2.5), (0, .75, 1.5, 2.5, 3), 'growl gong shout', 'K:low:dark', 'STEEL:hum:brass', 'H:horn:duel', 'H*:horn:epic'),
}
ONE = {   # 不分層：標題與看風景
 'title': (88, 'march', 0, ('s', .2), (A, (0, 1, 2, 1), .5), (0, 2), (0,), 'arp pads', 'H:solo:-:q', 'MATE:horn:-:q', 'OATH:-:str:x', 'H:-:epic'),
 'kitano': (150, 'sixslow', 2, ('s', .1), (A, (0, 1, 2), 1), (0,), (0,), 'harps pads', 'MATE:solo:-:q', 'OATH:horn:-:q', 'MATE:pair:-:q'),
 'zTheme': (138, 'sixslow', -2, ('s', .2), (D_, (0, 2, 3), 1), (0, 3), (0,), 'arp pads', 'H:pno:-:q', 'K:vc:-:q', 'COLD:hum:-:q', 'H:-:epic'),
 'lTheme': (82, 'heavy', -2, ('s', .25), (D_, (0, 0, 1, 2), .5), (0, 2.5), (0,), 'sonar pads', 'SEA:hum:-:q', 'MATE:solo:-:q', 'SEA:-:voice:x', 'OATH:-:epic'),
}
LV = dict(cmel=-21.5, cperc=-27, tick=-32, bell=-27, ice=-28, trem=-28.5, code=-28, pad=-28, arp=-25.5, growl=-28, clow=-24, war=-19.5, snare=-24.5, tom=-25.5, metal=-28, bass=-22.5, run=-25, brass=-24, timp=-25, sub=-23.5, mel=-19.3, dog=-20.8, high=-23, riff=-21, ans=-23.5, shout=-25, fast=-27, fem=-20.3, fem2=-23.5, cym=-31)
def parts(form):
    for f in form:
        t, c, u, *flag = f.split(':'); yield t.rstrip('*'), 2 if t.endswith('*') else 1, c, u, ':'.join(flag)
def compose(O, name):
    bpm, gr, tr, (bp, br), (oi, oo, ev), hit, rif, col, *form = (MIL | ONE)[name]; L = GR[gr]['L']; P_ = list(parts(form)); s = Saga(O, 8 * L * sum(k for _, k, *_ in P_), 60 / bpm, seed_of(name) % 9999); s.dyn = []; at = 0; last = len(P_) - 1
    for i, (t, k, c, u, fl) in enumerate(P_):
        ch, m = fit(t, L); m = [(at + b * k, n, d * k) for b, n, d in m]; ch = [x for x in ch for _ in range(k)]; v = .82 + .18 * i / max(1, last); s.up = tr + (int(fl.split('+')[1]) if '+' in fl else 0); quiet = 'q' in fl; drums = 'x' not in fl; mm = m
        if min(n for _, n, _ in m) < 58 and c not in ('low', 'vc', 'horn'): mm = m
        if t in ('K', 'LOW') and c in ('low', 'vc', 'horn'): mm = [(b, n + 12, d) for b, n, d in m]         # 本來就低的旋律不要再低八度
        calm(s, c, mm, ch, L, at, v); s.lay = 'calm'; s.play('clow', 'vcS' if not quiet else 'vc', roots(ch, at, L, 38, tuple(range(0, L, 1)) if not quiet else (0,), .4 if not quiet else L), .5 * v, n=2, pan=.2, wet=.25, acc=0)
        for q in col.split():
            if not (q in ('timp', 'shout', 'fast') and (quiet or not drums)): color(s, q, ch, L, at, v)
        if not quiet or i: s.groove(gr, at, len(ch), v, drums, not quiet) if not quiet else None
        if not quiet:
            s.lay = 'drive'; s.synth(ch, at, L, bp if drums else 's', br); s.play('run', oi, arp(ch, at, L, 50 if oi == 'vaS' else 38, oo, ev, .8, (0,)), .6 * v, n=1 if oi == 'vaS' else 2, pan=-.15 if oi == 'vaS' else .2, wet=.2, acc=0)
            if drums: s.play('brass', 'tbnS', CHORD(ch, at, L, 46, hit, .5), .76 * v, n=1, pan=.25, acc=0)
            if u != '-': full(s, u, m, ch, L, at, v, rif)
            s.lay = 'full'; s.hits('cym', 'clash', [(at, .85 if u == 'epic' else .6)], 1, .1, .5, dur=4)
            if i < last and (u != 'epic'): s.swellup(at + len(ch) * L - 4, 4, gain=1.2 if not drums else .8)
        s.dyn.append((at, at + len(ch) * L, ((-8 + 1.6 * i if quiet else -3 if not drums else 0) if name in ONE else (-2.6 if not drums else 1.2 if u == 'epic' else 0))))
        at += len(ch) * L
    lv = dict(LV)
    if name in ONE: lv.update(war=-23, snare=-28, tom=-29, bass=-27, cmel=-20, run=-27, brass=-27)
    return s, lv, {'heavy': 2.6, 'sixslow': 3.2, 'machine': 1.9, 'motor': 1.8, 'broken': 1.9}.get(gr, 2.3) + (.6 if name in ONE else 0)
# 結算短曲：過關往上收、全破兩句一口氣、陣亡只剩鋼琴與大提琴
def sting(O, name):
    if name == 'fail':
        s = Score(O, 20, 60 / 72, 91, 4); s.play('pno', 'pno', [(0, 69, 1), (1, 65, 1), (2, 62, 4), (2, 50, 6), (8, 57, 1), (9, 53, 1), (10, 50, 6), (10, 38, 6)], .4, n=1, wet=.7, acc=0); s.play('vc', 'vc', [(4, 57, 2), (6, 55, 2), (8, 53, 2), (10, 50, 6)], .45, n=2, wet=.7, swell=.35, acc=0); s.play('pad', 'va', [(2, 53, 6), (2, 57, 6), (8, 50, 8), (8, 53, 8)], .25, n=1, wet=.7, swell=.4, acc=0); s.hits('war', 'giant', [(2, .5), (10, .35)], 1, 0, .6); return s, dict(pno=-22, vc=-22, pad=-28, war=-26), 3.4
    big = name == 'allclear'; at = 16 if big else 0; s = Score(O, 34 if big else 18, 60 / 120, 92 + big, 3.5); C = [(0, 'D'), (4, 'Gm'), (6, 'A'), (8, 'D')]
    if big: s.play('solo', 'solo', [(0, 62, 1), (1, 65, 1), (2, 69, 2), (4, 70, 1.5), (5.5, 69, .5), (6, 65, 2), (8, 67, 2), (10, 70, 2), (12, 69, 4)], .5, n=1, wet=.7, swell=.25, acc=0); s.play('pno', 'pno', arp(['Dm', 'Bb', 'Gm', 'A'], 0, 4, 50, (0, 1, 2, 3, 2, 3, 2, 1), .5, 2, (0,)), .35, n=1, wet=.5, acc=0); s.swellup(12, 4)
    M = [(0, 62, 1), (1, 66, 1), (2, 69, 2), (4, 70, 1), (5, 69, 1), (6, 73, 2), (8, 74, 6)]; M = mv(M, at); s.play('mel', 'horn', M, .9, n=4, wet=.5, acc=0); s.play('mel', 'vn', M, .8, n=3, wet=.5, pan=-.3, acc=0); s.sing('fem', M, 7, 'a', seed=77)
    for b, c in C: d = 6 if b == 8 else 4 if b == 0 else 2; s.play('low', 'tbn', [(at + b, m, d) for m in near(c, 46)], .8, n=1, pan=.25, wet=.5, acc=0); s.play('low', 'tuba', [(at + b, bass(c, 26), d)], .85, n=2, acc=0); s.boom(at + b, .8)
    s.hits('war', 'giant', [(at + b, x) for b, x in ((0, .9), (1.5, .5), (2, .7), (4, .8), (6, .8), (7, .6), (7.5, .7), (8, 1))], 1, 0, .5); s.hits('cym', 'clash', [(at, .6), (at + 8, .9)], 1, .2, .6, dur=4); s.play('harp', 'harp', [(at + 8 + j * .25, n, 3) for j, n in enumerate((50, 57, 62, 66, 69, 74))], .5, n=1, wet=.7, pan=-.3, acc=0)
    return s, dict(mel=-19, fem=-21, low=-21.5, war=-21, sub=-25, cym=-30, harp=-27, solo=-21, pno=-25), 2.9
NAMES = [*MIL, *ONE, 'clear', 'allclear', 'fail']
WALK = {'zFall', 'zCord', 'zNorth', 'zRoad', 'zIgnite', 'lNight', 'lAlarm', 'lCold', 'lFreeze', 'lBoot', 'lCustoms', 'lOrders'}
def make(a):
    name, root, idx, out, wav = a; t0 = time.time(); O = Orch(root, idx)
    if name in MIL or name in ONE:
        kind = 0 if name in ONE else 5 if name in WALK else 3; s, T, hs = compose(O, name); L = s.L; bpm = 60 / s.spb * (1 if GR[(MIL | ONE)[name][1]]['L'] != 6 else 2 / 3); S = s.layers(T, hs)
        x, g = zip(*[(b, d) for a0, a1, d in s.dyn for b in (a0 + .3, a1 - (3 if d < 0 else .3))]); e = db(np.interp(np.arange(s.n) / SR / s.spb, x, g, period=s.beats))[:, None]; S = {k: y * e + 1e-9 for k, y in S.items()}   # 段落之間的強弱
        S = master(S, -16 if kind == 0 else -13.5); m = .65 * S['calm'] + S['drive'] + S['full']
        if kind == 0: m = S['calm'] + S['drive'] + S['full']; m *= min(db(-16.5 - lufs(m)), .88 / np.abs(m).max()); S = {'': m}
    else: kind = 2; s, T, hs = sting(O, name); m = s.mix(T, hs, [(0, 0), (s.beats, 0)]) * db(-6 if name == 'fail' else -2.5); S = {'': m}; L = round(len(m) / SR * 32000) / 32000; bpm = 60 / s.spb
    for k, y in S.items(): save(np.clip(y, -1, 1), f'{out}/{name}{k and "-" + k}.mp3', kind != 2, {'': 112, 'calm': 64, 'drive': 80, 'full': 96}[k])
    if wav: from scipy.io import wavfile; wavfile.write(f'{wav}/{name}.wav', SR, (np.clip(m, -1, 1) * 32767).astype(np.int16))
    b = SR * 4; return dict(n=name, cue=[round(L, 6), round(bpm, 3), kind], lufs=round(lufs(m), 1), pk=round(float(np.abs(m).max()), 2), bytes=sum(os.path.getsize(f'{out}/{name}{k and "-" + k}.mp3') for k in S), sec=round(time.time() - t0), env=[int(20 * np.log10(np.sqrt((m[i:i + b] ** 2).mean()) + 1e-9)) for i in range(0, len(m), b)], **{k: round(lufs(v), 1) for k, v in S.items() if k})
def check():                                        # 長音要在和弦裡；每首的拍子、鼓、旋律組合不能重複
    bad = 0; seen = {}
    for t in TH:
        for L in (4, 5, 6):
            ch, m = fit(t, L)
            for b, n, d in m:
                c = ch[min(7, int(b // L))]
                if d >= L * .4 and n % 12 not in Q[c]: print(t, L, '小節', int(b // L) + 1, '音', n, '不在', c); bad += 1
            assert abs(max(b + d for b, _, d in m) - 8 * L) < 1.01 * L, (t, L)
    for n, (bpm, gr, tr, *r) in (MIL | ONE).items():
        top = max(x + tr + (int(f.split('+')[1]) if '+' in f else 0) for f in r[5:] for x in [max(q[1] for q in TH[f.split(':')[0].rstrip('*')][1])]); k = (gr, r[5], bpm); assert k not in seen, (n, seen.get(k)); seen[k] = n; L = GR[gr]['L']; sec = 8 * L * sum(2 if '*' in f else 1 for f in r[5:]) * 60 / bpm; print(f'{n:11s} {gr:8s} {sec:5.1f} 秒 最高音 {top}')
    print('不在和弦的長音', bad)
if __name__ == '__main__':
    if sys.argv[1:] == ['--check']: check(); sys.exit()
    root, idx, out = sys.argv[1:4]; W0 = os.environ.get('WAV'); names = sys.argv[4:] or NAMES; os.makedirs(out, exist_ok=True)
    if W0: os.makedirs(W0, exist_ok=True)
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(min(3, len(names))) as ex:
        for i in ex.map(make, [(n, root, idx, out, W0) for n in names]): print(json.dumps(i), flush=True)
