"""女聲合唱：整句連著唱的加法合成。每位歌手有自己的滑音、抖音、音準飄移與氣音；母音共振峰隨音高移動。"""
import numpy as np
from scipy.signal import butter, sosfilt
SR = 44100
# 母音：(頻率, 頻寬, 分貝) ×5
VOW = {'a': ((800, 95, 0), (1250, 140, -3), (2900, 260, -9), (3900, 320, -11), (4950, 420, -20)),
       'o': ((480, 85, 0), (860, 120, -7), (2830, 240, -14), (3800, 300, -17), (4950, 400, -27)),
       'u': ((350, 80, 0), (720, 100, -14), (2700, 220, -28), (3800, 280, -32), (4950, 340, -46))}
FQ = np.arange(0, 12000, 20.)
def env(v, f0):
    y = np.zeros(len(FQ))
    for i, (f, b, g) in enumerate(VOW[v]):
        if i == 0: f = max(f, f0 * 1.04)                          # 高音時第一共振峰跟著基音走，聲音才圓
        if i == 1: f = max(f, f0 * 1.9)
        y += 10 ** (g / 20) / (1 + ((FQ - f) / b) ** 2) ** .62
    return y
def singer(N, spb, n, r, vow, breath):
    """N＝[(拍, 音高, 拍長)]，連續的音用滑音接起來；n＝輸出樣本數。"""
    h = 64; K = n // h + 2; u = np.arange(K) * h / SR; p = np.zeros(K); a = np.zeros(K); op = np.zeros(K); late = r.normal(.012, .012); last = None; end = -9
    for b, m, d in N:
        t0, t1 = b * spb + late + r.normal(0, .008), (b + d) * spb + late; i0, i1 = np.searchsorted(u, (max(0, t0), t1)); 
        if i1 - i0 < 3: continue
        x = u[i0:i1] - t0; tied = last is not None and t0 - end < .06
        g = (last - m) * np.exp(-x / .032) if tied else -r.uniform(.35, .9) * np.exp(-x / .055)
        rise = np.clip((x - .28) / .5, 0, 1); p[i0:] = m; p[i0:i1] = m + g + rise * .30 * np.sin(2 * np.pi * r.uniform(5.3, 6.1) * x + r.uniform(0, 6))
        L = t1 - t0; at = .75 + .25 * np.minimum(1, x / .06) if tied else np.minimum(1, x / r.uniform(.09, .16)) ** 1.3
        a[i0:i1] = at * (.80 + .20 * np.sin(np.pi * np.clip(x / max(L, .1), 0, 1))); op[i0:i1] = np.clip(x / .2, 0, 1) if not tied else np.clip(.55 + x / .25, 0, 1)
        j = min(K, i1 + int(.22 * SR / h)); a[i1:j] = np.linspace(a[i1 - 1], 0, j - i1) ** 1.4; last, end = m, t1
    if last is None: return np.zeros(n)
    p[p == 0] = p[p > 0][0]; c = np.hanning(17); c /= c.sum(); p, a, op = (np.convolve(np.pad(v, 8, 'edge'), c, 'valid') for v in (p, a, op)); w = r.normal(0, 1, K); w = np.convolve(w, np.hanning(180) / 60, 'same'); p = p + r.normal(0, .05) + .045 * w; f = 440 * 2 ** ((p - 69) / 12); t = np.arange(n) / h; F = np.interp(t, np.arange(K), f); ph = 2 * np.pi * np.cumsum(F) / SR
    med = float(np.median(f)); E, O = env(vow, med), env('o' if vow == 'a' else 'u', med); A = np.interp(t, np.arange(K), a); y = np.zeros(n); ti = r.uniform(.62, .85)
    for k in range(1, int(9500 / f.max()) + 1):
        q = np.interp(k * f, FQ, E) * op + np.interp(k * f, FQ, O) * (1 - op); y += np.interp(t, np.arange(K), q) * k ** -ti * np.sin(k * ph + r.uniform(0, 6.28) * (k > 1))
    z = r.normal(0, 1, n); b = sum(g * sosfilt(butter(2, [fc * .85, fc * 1.18], 'band', fs=SR, output='sos'), z) for fc, g in ((1200, .5), (2900, .8), (4300, .7), (6500, .5)))
    return (y + breath * b * (.6 + .4 * np.sin(ph))) * A
def group(N, spb, n, seed, size=5, vow='a', width=.8, pan=0., breath=.05):
    out = np.zeros((n, 2)); r = np.random.default_rng(seed)
    for i in range(size):
        y = singer(N, spb, n, r, vow, breath) * r.uniform(.85, 1.1); q = np.clip(pan + width * ((i + .5) / size - .5) * 2, -1, 1); out += y[:, None] * (np.cos((q + 1) * np.pi / 4), np.sin((q + 1) * np.pi / 4))
    return out / size ** .5 * .5
