"""音效設計：把真實錄音疊成成品，排進三個小音檔（common 共用、mech 機甲、foot 步行），並寫出 assets/sfx/bank.json。
用法：python dev/audio/sfx.py <電影錄音目錄(wav)> <槍聲庫目錄> <輸出目錄> [試聽 wav 目錄]
每個成品＝瞬態（清楚的起音）＋本體（錄音）＋超低頻＋尾音，最後過飽和與限幅；不同變化用不同錄音，不只變調。
"""
import sys, os, glob, json, subprocess, warnings, numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly, butter, sosfilt, fftconvolve
warnings.simplefilter('ignore')
SR = 44100; FILM, GUN, OUT = sys.argv[1:4]; WAV = sys.argv[4] if len(sys.argv) > 4 else None; R = np.random.default_rng(11)
db = lambda x: 10 ** (x / 20)
def F(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
_c = {}
def src(name):
    """依檔名片段找錄音，轉成 44.1 kHz 單聲道。"""
    if name not in _c:
        L = glob.glob(f'{GUN}/*/*/{name}P.wav') if len(name) == 4 and name[1] == '_' else [p for p in sorted(glob.glob(FILM + '/*.wav')) if name in os.path.basename(p)]
        assert len(L) == 1, (name, len(L), L[:3]); sr, x = wavfile.read(L[0]); x = x.astype(np.float32) / (32768 if x.dtype == np.int16 else 2147483648)
        if x.ndim > 1: x = x[:, 0] + (.45 * x[:, 1] if sr == 96000 else x[:, 1])
        _c[name] = resample_poly(x, 147, 320 if sr == 96000 else 160).astype(np.float32)
    return _c[name]
def onset(x, i, win=.12):
    """在 i 秒附近找真正的起音點。"""
    a = max(0, int((i - win) * SR)); y = np.abs(x[a:int((i + win) * SR)]); e = np.maximum.accumulate(y); return a + int(np.argmax(e > e[-1] * .12))
# 這些錄音開頭有人報名稱，前幾秒不能用
TALK = {'155mm': 3, 'R15-53': 2.6, 'R28-36': 3.7, 'R28-56': 3.1, 'Constant High-Speed': 1.6, 'R29-28': 3.1, 'R29-47': 2, 'Helicopter in_': 6, '50 cal': 2.05, 'flying overhead and hitting': 5.05, 'receiving end': 1.95, 'hitting metal targets': 1.2}
def cut(name, t, d, st=0, lead=.0015, snap=True, fo=.25):
    """從 t 秒取一段，st 半音移調（負＝更低更長），尾端淡出。"""
    assert t >= TALK.get(name, 0), (name, t); x = src(name); a = (onset(x, t) if snap else int(t * SR)) - int(lead * SR); r = 2 ** (st / 12); n = int(d * SR); p = max(0, a) + np.arange(n) * r; p = p[p < len(x) - 2]; i = p.astype(int); f = p - i
    y = x[i] * (1 - f) + x[i + 1] * f; pk = np.abs(y).max() + 1e-9; k = min(len(y), int(fo * len(y))); y[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return y / pk
def mix(d, *L):
    y = np.zeros(int(d * SR))
    for x, g, *t in L:
        i = int((t[0] if t else 0) * SR); n = min(len(x), len(y) - i)
        if n > 0: y[i:i + n] += x[:n] * g
    return y
def env(x, a=.004, r=.05):
    h = 32; e = np.abs(x[:len(x) // h * h]).reshape(-1, h).max(1); o = np.zeros_like(e); s = 0; ka, kr = np.exp(-h / SR / a), np.exp(-h / SR / r)
    for i, v in enumerate(e): k = ka if v > s else kr; s = k * s + (1 - k) * v; o[i] = s
    return np.interp(np.arange(len(x)), np.arange(len(o)) * h, o)
def air(x, g, lo=3200): return x + g * F(R.standard_normal(len(x)), 'high', lo) * env(x) * .5     # 老錄音缺的高頻：跟著包絡走的雜訊
def sub(f0, f1, tau, d, gl=.05): t = np.arange(int(d * SR)) / SR; return np.sin(2 * np.pi * (f1 * t + (f0 - f1) * gl * (1 - np.exp(-t / gl)))) * np.exp(-t / tau) * np.minimum(1, t / .002)
def crack(d=.03, lo=1500): t = np.arange(int(d * 6 * SR)) / SR; return F(R.standard_normal(len(t)), 'high', lo) * np.exp(-t / d) * .4
def punch(x, g=1.8, a=.02): e = env(x, .001, a) ; s = env(x, .02, .12); return x * np.clip(1 + g * np.maximum(0, e - s) / (s + .05), 1, 1 + g)
def fin(x, drive=1.4, hp=24, fo=.03, pk=-1.):
    x = F(x, 'high', hp); x = x / (np.abs(x).max() + 1e-9); x = np.tanh(x * drive) / np.tanh(drive); k = int(fo * SR); x[-k:] *= np.linspace(1, 0, k); return x * db(pk) / np.abs(x).max()
def city(x, wet, sec=1.6, d=None, seed=5):
    """城市回音：幾面牆的離散反射＋越來越暗的漫射尾巴。"""
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR; h = np.zeros(n)
    for lo, hi, k in ((120, 700, 1), (700, 2500, .6), (2500, 7000, .3)): h += F(r.standard_normal(n), 'band', (lo, hi)) * np.exp(-6.9 * t / (sec * k)) * (1, .7, .35)[(120, 700, 2500).index(lo)]
    h /= np.sqrt((h ** 2).sum()); h *= np.minimum(1, t / .03)
    for q, g in ((.047, .5), (.083, .42), (.142, .34), (.231, .26), (.36, .18)): h[int(q * r.uniform(.9, 1.1) * SR)] += g * .6
    y = fftconvolve(x, h); m = int((d or len(x) / SR) * SR); z = np.zeros(m); z[:min(m, len(x))] = x[:m]; z += wet * y[:m] if len(y) >= m else np.pad(wet * y, (0, m - len(y))); return z
def loop(x, d, xf=.4):
    """首尾交叉淡化成無縫循環。"""
    n = int(d * SR); k = int(xf * SR); assert len(x) >= n + k, (len(x) / SR, d); y = x[:n].copy(); w = np.linspace(0, 1, k); y[:k] = x[:k] * np.sqrt(w) + x[n:n + k] * np.sqrt(1 - w); return y / np.abs(y).max() * db(-2)
def flat(x, w=.5): e = np.sqrt(F(x ** 2, 'low', 1 / w, 1).clip(1e-9)); return x / (e + e.mean() * .15)       # 長錄音音量拉平，循環才不會一陣一陣

B = {'common': {}, 'mech': {}, 'foot': {}}; LOOPS = set()
def put(pack, name, L): B[pack][name] = L

# ───────── 爆炸：老電影的本體＋現代槍聲的瞬態＋超低頻＋碎片
debrisA = lambda t, d: air(cut('Rocks falling', t, d, 2, snap=False), .5); dirt = lambda t, d: cut('Falling rock _ dirt', t, d, 0, snap=False)
def boom(body, t, d, st, gun, gt, size, seed):
    b = air(cut(body, t, d, st), .55, 2600); tr = F(cut(gun, gt, .5, -7 - 3 * size), 'high', 180); s = sub(105 - 14 * size, 27 - 2 * size, .16 + .2 * size, d)
    x = mix(d, (punch(b), 1), (tr, .8), (crack(.012 + .006 * size, 900), .7), (s, .75), (F(debrisA(1 + 3 * seed % 40, d), 'high', 500), .10 + .05 * size, .18), (F(R.standard_normal(int(d * SR)), 'low', 160) * np.exp(-np.arange(int(d * SR)) / SR / (.35 * d)) * np.minimum(1, np.arange(int(d * SR)) / SR / .05), .5 * size))
    return fin(city(x, .35 + .1 * size, 1.4 + .5 * size, d, seed), 1.9 + .3 * size)
put('common', 'explS', [boom(*a) for a in (('Grenade explodes', .1, 1.7, 0, 'O_17', .7, .4, 1), ('Heavy sharp explosion', .1, 1.7, 1, 'M_26', 1.1, .4, 2), ('Dynamite', .1, 1.7, 0, 'N_26', .8, .4, 3))])
put('common', 'explM', [boom(*a) for a in (('Large explosion with debris', .02, 2.7, -1, 'O_17', 3.7, 1, 4), ('Single heavy explosions 1', .02, 2.7, -1, 'M_26', 6.1, 1, 5), ('Land explosion', .02, 2.7, -1, 'E_18', .4, 1, 6), ('Heavy explosions_ 2', 5.2, 2.7, -1, 'N_26', 4.6, 1, 7))])
put('common', 'explL', [boom(*a) for a in (('Explosion_ good', .1, 4.6, -4, 'M_26', 10.7, 1.7, 8), ('Heavy explosion with reverb', .3, 4.6, -3, 'O_17', .7, 1.7, 9), ('Violent explosion', .6, 4.6, -3, 'W_24', .8, 1.7, 10))])
put('common', 'explFar', [fin(city(F(mix(3.4, (cut(b, t, 3.4, -3), 1), (sub(60, 30, .5, 2), .6)), 'low', 520), .9, 2.6, 3.4, i), 1.3, 30) for i, (b, t) in enumerate((('R09-52', .4), ('R12-39', .1), ('Medium distant', .1)))])
# 碎片、玻璃、倒塌
put('common', 'debris', [fin(mix(1.5, (debrisA(t, 1.5), 1), (dirt(u, 1.5), .8), (cut('Heavy stone', v, .8, 1), .4)), 1.3, 90) for t, u, v in ((1.5, 1.3, .2), (12, 9, 2.6), (24, 17, 4.5))])
put('common', 'debrisMetal', [fin(mix(1.5, (air(cut('Various side swipes', t, 1.5, -1), .4), 1), (F(cut('phone booths', u, 1.4), 'high', 400), .5), (cut('Shaking prison', v, 1.2, -4), .35, .1)), 1.4, 60) for t, u, v in ((14.8, 1.3, .9), (37.2, 3.7, 2.7), (40.1, 6.3, 3.7))])
put('common', 'glass', [fin(mix(1.4, (cut('Small _ medium glass', t, 1.3), .9), (cut(b, u, 1.4), .8)), 1.2, 200) for t, b, u in ((3.3, 'R28-13', .2), (6.4, 'R28-13', 3.3), (9., 'R28-13', 6.))])
put('common', 'collapse', [fin(city(mix(5, (air(flat(cut(a, t, 5, -2, snap=False)), .6), .8), (debrisA(u, 5), .6), (F(cut('Landslide starts', v, 5, -3, snap=False), 'low', 900), .8), (sub(55, 26, 1.2, 4), .6)), .4, 2, 5), 1.6, 26, .5) for a, t, u, v in (('Several large buildings', 2, 3, 5), ('R25-09', .2, 20, 31))])
# 著彈
clang = lambda t, st=0: cut('hitting metal targets', t, .6, st)
put('common', 'hitMetal', [fin(mix(.6, (clang(t, st), .8), (F(cut('B_16', .6, .2, 3), 'high', 900), .35), (crack(.008, 3000), .5), (sub(170, 70, .05, .3), .45), (cut('Power riveting', u, .25, 2), .3)), 1.5, 70) for t, st, u in ((1.6, -5, 3.1), (5.3, -7, 5.3), (8.4, -4, 6.4), (11.1, -8, 9.5), (15.1, -6, 15.1))])
put('common', 'hitConcrete', [fin(mix(.7, (air(cut(b, t, .7, st), .7), 1), (dirt(u, .7), .7, .02), (crack(.014, 1200), .6), (sub(120, 55, .06, .3), .4)), 1.5, 60) for b, t, st, u in (('50 cal', 2.47, 0, 2.6), ('50 cal', 3.2, 1, 4.8), ('50 cal', 4.52, -1, 5.9), ('50 cal', 6.79, 0, 11))])
put('common', 'hitDirt', [fin(mix(.6, (cut('trail', t, .5, -4), .8), (dirt(u, .6), .8, .015), (sub(95, 45, .07, .35), .7), (F(R.standard_normal(int(.3 * SR)), 'low', 900) * np.exp(-np.arange(int(.3 * SR)) / SR / .05), .3)), 1.4, 40) for t, u in ((1.1, 3.4), (2.4, 6), (3.8, 13), (5.3, 21))])
put('common', 'rico', [fin(cut('Rifle ricochets', t, .9), 1.1, 250) for t in (.2, 1.8, 3.6, 5.2)])
put('common', 'whiz', [fin(mix(.45, (cut(b, t, .4, st), .9), (crack(.004, 3500), .5)), 1.2, 300) for b, t, st in (('flying overhead and hitting', 6.34, 3), ('flying overhead and hitting', 8.56, 2), ('flying overhead and hitting', 10.31, 1), ('receiving end', 2.87, 2))])
# 遠處的步槍、砲聲（低通＋長回音，做戰場底景）
put('common', 'shotFar', [fin(city(F(cut(g, t, .5, -2), 'low', 1500), 1.1, 2.4, 2, i), 1.2, 90) for i, (g, t) in enumerate((('C_27', .3), ('U_19', 2.6), ('M_26', 6.1)))])
# 砲與重機槍
def shot(g, t, d, st, wet=.25, low=.5, sec=1.2, seed=1, drive=1.8, lo=(120, 48, .07), top=0): 
    x = cut(g, t, min(d, 1.2), st, fo=.5); return fin(city(mix(d, (punch(x), 1), (sub(*lo[:2], lo[2], .5), low), (crack(.006, 2500), .25 + top)), wet, sec, d, seed), drive)
put('common', 'mg', [shot(g, t, .75, st, .22, .6, .8, i, 2.2) for i, (g, t, st) in enumerate((('C_36', .6, -5), ('C_36', 1.2, -4.5), ('C_36', 4.7, -5), ('C_27', .6, -4.5), ('C_27', 6.0, -5)))])
def cannon(a, t, g, gt, i, st=-9, d=2.4):
    return fin(city(mix(d, (punch(air(cut(a, t, d, -2), .4)), .8), (cut(g, gt, 1.4, st, fo=.7), 1), (crack(.02, 700), .5), (sub(100, 28, .32, 1.4), .9)), .5, 2.2, d, i), 2.4)
put('common', 'cannon', [cannon('155mm', 13.61, 'M_26', 1.1, 21), cannon('Large Artillery Gun', 1.2, 'W_24', .8, 22), cannon('Large Artillery Gun', 5.5, 'E_18', 4.5, 23)])
# 火箭
put('common', 'rocket', [fin(mix(1.8, (air(cut('Small rocket launch', .0, 1.8, st), .9, 1800), .7), (cut('Fireworks launching', t, 1.5, -5), .7), (F(cut('Acetylene torch', 5.6, 1.6, -5, snap=False), 'band', (300, 6000)), .3, .05), (cut(g, gt, .4, -10), .55), (sub(90, 40, .12, .5), .5)), 1.7, 40) for st, t, g, gt in ((0, .1, 'K_17', .9), (-2, 3.3, 'N_26', 7.9), (2, .1, 'O_17', 3.7))])
# 循環：噴流、風、直升機、引擎、警報、火
torch = lambda d, st, t=8: flat(cut('Acetylene torch', t, d, st, snap=False, fo=.001)); L_ = lambda p, n, x, d, xf=.5: (put(p, n, [loop(x, d, xf)]), LOOPS.add(n))
v2 = flat(cut('V2 rocket', 11, 5, -2, snap=False, fo=.001)); L_('common', 'jetLoop', mix(5, (v2, .8), (torch(5, -7), .5), (F(R.standard_normal(5 * SR), 'low', 130), .35)), 4)
L_('common', 'windLoop', mix(5.6, (flat(cut('Whistling wind', 6, 5.6, 0, snap=False, fo=.001)), 1), (F(R.standard_normal(int(5.6 * SR)), 'band', (700, 5000)), .16)), 5)
L_('common', 'heliLoop', air(cut('Helicopter in_', 40, 3.6, -1, snap=False, fo=.001), .4), 3); L_('common', 'engineLoop', mix(3.6, (flat(cut('Generator building', 4, 3.6, -5, snap=False, fo=.001)), .7), (flat(cut('generator starting up', 70, 3.6, 0, snap=False, fo=.001)), .8)), 3)
L_('common', 'fireLoop', flat(cut('Heavy fire crackle', 1, 5, 0, snap=False, fo=.001)), 4)

# ───────── 機甲
def stomp(a, b, c, i, d=1.35):
    x = mix(d, (punch(cut('R29-58', a, 1.2, -2)), .75), (cut('R19-29', .4 if i % 2 else 4.2, .9, -6 - i % 3), .55), (cut('Heavy stone', b, .7, -5), .5), (sub(78, 29, .17, .8), 1), (crack(.012, 900), .28), (dirt(c, .9), .3, .03), (cut('Shaking prison', 1.2 + .35 * i, .5, -9), .16, .05), (F(cut('R28-07', (.4, 2.8, 5.5, 8.6, 10.3)[i], .7, -2), 'high', 900), .16, .16))
    return fin(x, 2)
put('mech', 'stomp', [stomp(*a, i) for i, a in enumerate(((.3, .2, 3), (2.4, 2.6, 6), (5.3, 4.5, 10), (7.9, 6.7, 14), (10.1, 7.2, 18)))])
put('mech', 'land', [fin(city(mix(2.4, (stomp(*a, i, 2.4), 1), (cut('Big heavy car crash', .1, 1.4, -8), .7), (cut('R16-01', t, 1.8, -5), .35, .06), (sub(66, 22, .4, 1.8), .9), (debrisA(u, 2.2), .22, .15)), .3, 1.6, 2.4), 2) for i, (a, t, u) in enumerate((((.3, .2, 3), 2.1, 4), ((5.3, 4.5, 10), 3.3, 15), ((10.1, 2.6, 18), 4.5, 30)))])
put('mech', 'servo', [fin(mix(.75, (cut('Spaceship servo', t, .75, st, snap=False, fo=.35), 1), (F(cut('garage door motor', u, .7, 3, snap=False), 'band', (200, 4000)), .35)) * np.minimum(1, np.arange(int(.75 * SR)) / SR / .05), 1.2, 90) for t, st, u in ((.3, -3, 3), (4, -5, 4), (8, -2, 5), (16, -4, 6), (19.8, -6, 7))])
put('mech', 'hiss', [fin(cut(b, t, .8, st, fo=.6), 1.1, 500) for b, t, st in (('Steam or fire ext', .1, -4), ('Steam or fire ext', 2.5, -3), ('Steam or fire ext', 4.6, -5))])
put('mech', 'creak', [fin(mix(1.8, (cut('R29-47', t, 1.8, -5), 1), (cut('R26-05', u, 1.6, -7), .5)), 1.3, 40) for t, u in ((27, 1), (8.03, 5.9), (15.34, 10.4))])
put('mech', 'boostOn', [fin(mix(1.6, (cut('Igniting gas jets', t, 1.6, -7), .8), (air(cut('Flare whoosh', .3, 1.5, 3), .9, 1500), .7), (sub(95, 30, .18, .9), .9), (crack(.05, 700), .5), (cut(g, .6, .5, -12), .5), (torch(1.4, -3, u) * np.exp(-np.arange(int(1.4 * SR)) / SR / .35), .3, .04)), 2.1) for t, g, u in ((.7, 'B_16', 8), (2.3, 'L_17', 14), (7.7, 'E_18', 20))])
t_ = lambda d: np.arange(int(d * SR)) / SR
def beam(g, gt, i):
    d = 1.5; t = t_(d); p = 1 + .05 * (i - 1.5); ph = np.cumsum(180 * p + 2600 * p * np.exp(-t / .035) + 320 * np.exp(-t / .16)) / SR; z = np.sin(2 * np.pi * ph + 3.2 * np.exp(-t / .1) * np.sin(2 * np.pi * ph * 1.503)) * np.exp(-t / .13)
    return fin(city(mix(d, (punch(cut(g, gt, 1.1, -8, fo=.6)), 1), (z, .42), (sub(120, 34, .16, .9), .9), (F(R.standard_normal(len(t)), 'band', (1800, 9000)) * np.exp(-t / .09) * (1 + .6 * np.sin(2 * np.pi * 92 * t)), .22), (torch(d, -2, 9 + i) * np.exp(-t / .3), .12)), .4, 1.6, d, 30 + i), 2.2)
put('mech', 'beam', [beam(*a, i) for i, a in enumerate((('M_26', 1.1), ('W_24', 5.4), ('E_18', .4), ('L_17', .6)))])
put('mech', 'railgun', [fin(city(mix(3.2, (cannon('155mm', t, g, u, 40 + i, -11, 3.2), 1), (beam(g, u, i + 1), .5), (sub(80, 22, .55, 2.4), .8), (cut('Large explosion with debris', .02, 2.4, -5), .5, .02)), .5, 2.6, 3.2, 44 + i), 2.4) for i, (t, g, u) in enumerate(((8.26, 'M_26', 6.1), (17.24, 'O_17', .7)))])
def charge(d=1.6): t = t_(d); f = 90 * 2 ** (t / d * 3.4); ph = np.cumsum(f) / SR; return fin((np.tanh(2 * np.sin(2 * np.pi * ph)) * .4 + np.sin(4 * np.pi * ph) * .3 + F(R.standard_normal(len(t)), 'band', (800, 6000)) * .3 * (t / d)) * (t / d) ** 1.3, 1.3, 60, .01)
put('mech', 'charge', [charge()])
hum = lambda d: (lambda t: sum(np.sin(2 * np.pi * f * np.round(d) / np.round(d) * t + k) * g for k, (f, g) in enumerate(((58, 1), (116, .7), (174, .55), (232, .3), (349, .25), (117.5, .5), (59.5, .6)))))(t_(d))
L_('mech', 'saberLoop', np.tanh(1.8 * hum(2.6)) * (1 + .2 * F(R.standard_normal(int(2.6 * SR)), 'low', 60) * 4) + .1 * torch(2.6, 3), 2)
put('mech', 'saberSwing', [fin(mix(.8, (cut('Scifi swish', t, .8, st), .9), (air(cut('Processed swishes', u, .7, -4, snap=False), .3), .6), (np.tanh(2 * hum(.7)) * np.sin(np.pi * np.minimum(1, t_(.7) / .6)) ** 2, .35)), 1.6, 50) for t, st, u in ((.6, 0, 1), (3.4, -2, 5), (7.8, 1, 9), (12.3, -1, 13))])
put('mech', 'saberOn', [fin(mix(1, (cut('Igniting gas jets', 8.2, .9, 2), .7), (np.tanh(2 * hum(1)) * np.minimum(1, t_(1) / .12) * np.exp(-t_(1) / .5), .5), (crack(.03, 1800), .5)), 1.5, 50)])
put('mech', 'saberHit', [fin(mix(1.1, (cut('Big auto car crash', .1, 1.1, -3), .8), (clang(t, -10), .6), (torch(1, 2, u) * np.exp(-t_(1) / .25), .4), (sub(110, 36, .14, .7), .8), (cut('M_26', 1.1, .4, -9), .5)), 2, 40) for t, u in ((1.6, 9), (11.1, 16))])
put('mech', 'hull', [fin(mix(1.1, (cut(b, t, 1.1, st), 1), (sub(85, 32, .15, .8), .9), (clang(u, -12), .5), (cut('Shaking prison', v, .8, -5), .3, .04)), 2, 30) for b, t, st, u, v in (('Big heavy car crash', .1, -6, 5.3, .9), ('R29-28', 7.35, -5, 8.4, 2.3), ('R29-34', .1, -5, 12.9, 3.7))])
put('mech', 'load', [fin(mix(1, (cut('R12-24', .1, .5, -8), .9), (cut('Sliding boxcar', t, .8, -3), .5, .08), (cut('R12-24', 1.9, .5, -9), 1, .42), (sub(110, 50, .05, .3), .5, .43), (cut('Steam or fire ext', 5.6, .4, -3), .15, .5)), 1.6, 45) for t in (.2, 3.5)])
L_('mech', 'cockpitLoop', mix(6.6, (flat(cut('high whine from turbines', 4, 6.6, -7, snap=False, fo=.001)), .55), (flat(cut('exhaust fan', 6, 6.6, -4, snap=False, fo=.001)), .8), (flat(cut('generator starting up', 78, 6.6, -3, snap=False, fo=.001)), .4)), 6)

# ───────── 步行
def gun(g, t, i, st=0, d=1.1, wet=.3, low=.45, lo=(135, 55, .055), drive=2): return shot(g, t, d, st, wet, low, 1.3, 50 + i, drive, lo, .1)
put('foot', 'rifle', [gun(g, t, i, st) for i, (g, t, st) in enumerate((('C_27', .3, 0), ('C_27', .8, 0), ('C_27', 6.3, .3), ('C_36', .9, -.3), ('C_28', 3.3, 0), ('C_36', 8.8, .2)))])
put('foot', 'pistol', [gun(g, t, 10 + i, st, .9, .25, .3) for i, (g, t, st) in enumerate((('X_31', 1.1, 0), ('X_31', 5.2, 0), ('A_42', .9, .5), ('A_42', 5.0, .5)))])
put('foot', 'smg', [gun(g, t, 20 + i, st, .8, .22, .3, (150, 65, .04)) for i, (g, t, st) in enumerate((('P_18', 1.2, 0), ('P_18', 3.7, .4), ('P_18', 7.5, -.3), ('G_22', .3, 0), ('G_22', 4.2, .5)))])
put('foot', 'sniper', [gun(g, t, 30 + i, -1.5, 2.2, .55, .7, (110, 38, .12), 2.3) for i, (g, t) in enumerate((('M_26', 1.1), ('W_24', .8), ('M_26', 10.7)))])
H = lambda b, t, d=.35, st=0, pk=-3: fin(cut(b, t, d, st), 1.2, 120, .03, pk)
put('foot', 'magOut', [H('R12-26', 2.3), H('R12-26', 6.5), H('R12-32', 2.5)]); put('foot', 'magIn', [H('R12-24', .1, .4, -1), H('R12-26', 3.7, .4), H('R11-50', 3.5, .4)]); put('foot', 'bolt', [H('R12-25', .2, .7), H('R12-24', 1.9, .6), H('R11-50', 5.2, .7)])
put('foot', 'dry', [H('Loading cartridges', 1.9, .18, 2), H('Loading cartridges', 3.9, .18, 1)]); put('foot', 'casing', [fin(cut('Ejecting shells', t, .6, 5), 1, 500, .05, -6) for t in (.5, 1.6, 4.1, 5.6)]); put('foot', 'rattle', [H('R28-36', t, .3, 0, -6) for t in (6.38, 9.51, 12.06)])
S = lambda b, T, d=.34, st=0, hp=60: [fin(air(cut(b, t, d, st), .3), 1.2, hp, .04, -2) for t in T]
put('foot', 'stepHard', S('R10-05', (.4, .8, 1.6, 2.4, 3.3, 4.0), st=-2)); put('foot', 'stepDirt', S('R10-08', (.9, 1.3, 2.1, 2.9, 3.6, 4.3))); put('foot', 'stepWood', S('R10-09', (.3, 1.2, 2.0, 2.7, 3.7)))
put('foot', 'stepMetal', [fin(mix(.45, (cut('R10-05', t, .3, -3), .8), (cut('Shaking prison', u, .4, -3), .35), (cut('R19-29', .4, .35, 2), .3)), 1.3, 70, .05, -2) for t, u in ((.4, 1.4), (1.6, 1.9), (2.4, 2.7), (4.0, 3.1))])
put('foot', 'hitFlesh', [fin(mix(.35, (cut('R28-56', t, .3, 2), .9), (cut('R15-53', u, .25), .35), (sub(140, 60, .03, .2), .6)), 1.4, 60, .03, -2) for t, u in ((6.42, 4.1), (8.03, 5.84), (10.95, 9.26))])
put('foot', 'bodyFall', [fin(mix(.9, (cut('R28-56', t, .8), 1), (cut('R12-32', u, .6), .4, .06), (cut('trail', 2.8, .4, -2), .25, .12)), 1.3, 40, .05, -2) for t, u in ((7.73, 1), (9.3, 3.7), (11.26, 5.5))])
put('foot', 'door', [fin(mix(2.6, (cut('garage door motor', .1, 2.4, -4, snap=False), .6), (cut('Elevator doors', 4.8, 1.2, -3), .8, 1.5), (cut('Sliding boxcar', .2, 2, -4), .5), (cut('R19-29', .4, .8, -4), .6, 1.75)), 1.5, 40, .1)])
put('foot', 'pin', [H('Lock opens', 2.5, .3, 1)]); put('foot', 'cloth', [fin(cut('Mountain climbing', t, .3), 1, 250, .05, -6) for t in (1, 2.4, 4.2, 5.2)])
siren = cut('Bell and buzzer', 5.62, 5, -2, snap=False, fo=.001); L_('foot', 'alarmLoop', city(F(siren, 'low', 5200), .35, 1.4, 5), 4.2, .15)
put('foot', 'rotor', [loop(flat(cut('Constant High-Speed', 4, 2.6, 4, snap=False, fo=.001)), 2, .4)]); LOOPS.add('rotor')

os.makedirs(OUT, exist_ok=True); META = {}
for pack, D in B.items():
    # 檔頭放一個單點脈衝：播放端量它的位置，就知道解碼器多塞了多少延遲
    seq = np.zeros(int(.1 * SR)); seq[int(.05 * SR)] = .95; out = [seq]; n = len(seq); M = {}
    for name, L in D.items():
        for x in L:
            assert np.isfinite(x).all(), name
            if name in LOOPS: k = int(.06 * SR); y = np.concatenate([x[-k:], x, x[:k]]); M.setdefault(name, []).append([round((n + k) / SR - .05, 5), round(len(x) / SR, 5), 1])
            else: y = np.concatenate([x, np.zeros(int(.045 * SR))]); M.setdefault(name, []).append([round(n / SR - .05, 5), round(len(x) / SR, 5)])
            out.append(y); n += len(y)
            if WAV: os.makedirs(WAV, exist_ok=True); wavfile.write(f'{WAV}/{pack}_{name}_{len(M[name])}.wav', SR, x.astype(np.float32))
    y = np.concatenate(out + [np.zeros(int(.2 * SR))]).astype(np.float32); META[pack] = M
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', f'{OUT}/{pack}.mp3'], input=y.tobytes(), check=True)
    print(pack, f'{len(y) / SR:.0f}s', os.path.getsize(f'{OUT}/{pack}.mp3') // 1024, 'KB', len(M), '種', sum(map(len, M.values())), '個')
json.dump(META, open(f'{OUT}/bank.json', 'w'), separators=(',', ':'))
