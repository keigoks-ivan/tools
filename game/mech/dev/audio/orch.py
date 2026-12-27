"""管弦取樣器＋電子低音＋殘響：離線作曲用（取樣為 CC0 的 VSCO 2 CE 與 VCSL，不放進 repo）。"""
import os, json, zlib, numpy as np
from scipy.io import wavfile
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
SR = 44100
def db(x): return 10 ** (x / 20)
def mtof(m): return 440 * 2 ** ((m - 69) / 12)
def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=0)

# 樂器 → (資料夾, 起音點前保留秒數, 釋音秒數)
INST = {
 'horn': ('Brass/F Horn/sus', .03, .28), 'hornS': ('Brass/F Horn/stac', .004, .25),
 'tbn': ('Brass/Tenor Trombone/sus', .02, .25), 'tbnS': ('Brass/Tenor Trombone/stac', .004, .2),
 'tpt': ('Brass/Trumpet/sus', .02, .22), 'tptS': ('Brass/Trumpet/stac', .004, .2),
 'tuba': ('Brass/Tuba/sus', .03, .25), 'tubaS': ('Brass/Tuba/stac', .004, .2),
 'vc': ('Strings/Cello Section/susvib', .05, .35), 'vcS': ('Strings/Cello Section/spic', .006, .12), 'vcT': ('Strings/Cello Section/trem', .04, .3),
 'va': ('Strings/Viola Section/susvib', .07, .35), 'vaS': ('Strings/Viola Section/spic', .006, .12),
 'vn': ('Strings/Violin Section/susVib', .08, .35), 'vnS': ('Strings/Violin Section/Spic', .006, .12), 'vnT': ('Strings/Violin Section/Trem', .04, .3),
 'cb': ('Strings/Solo Contrabass/SusVib', .03, .3), 'cbS': ('Strings/Solo Contrabass/Spic', .005, .15),
 'solo': ('Strings/Solo Violin/Arco Vib', .03, .3), 'harp': ('Strings/Harp', .003, .8), 'pno': ('Keys/Upright Nr1', .003, .5),
 'timp': ('Percussion/Timpani', .003, .8),
}
class Orch:
    def __init__(s, root, idx):
        s.root = root; s.idx = json.load(open(idx)); s.raw = {}; s.pit = {}; s.rr = {}; s.map = {}
        for k, (d, _, _) in INST.items():
            L = []
            for q, a in s.idx.items():
                if os.path.dirname(q) != 'VSCO-2-CE/' + d or a['f0'] < 15 or a['pk'] < .004: continue
                m = 69 + 12 * np.log2(a['f0'] / 440)
                if a['note'] is not None:                     # 檔名多半低一個八度；偵測差太多就用檔名
                    base = a['note'] + (0 if k in ('solo', 'harp', 'pno') else 12)
                    c = m - round(m); m = base + (c if abs(c) < .45 else 0)
                elif k != 'timp' or not 36 <= m <= 62: continue
                L.append((m, a['rms'], q))
            s.map[k] = sorted(L)
        s.perc = {}
        for q, a in s.idx.items(): s.perc.setdefault(os.path.dirname(q).split('/')[-1], []).append((a['rms'], a['pk'], q))
    def load(s, q):
        if q not in s.raw:
            _, x = wavfile.read(os.path.join(s.root, q)); x = x.astype(np.float32) / (32768 if x.dtype == np.int16 else 2147483648)
            if x.ndim == 1: x = np.stack([x, x], 1)
            s.raw[q] = x[:, :2]
        return s.raw[q]
    def shifted(s, q, st, pre, dur):
        """移調並裁成 dur 秒（含起音前 pre 秒）；結果快取。"""
        key = (q, round(st, 2), round(dur, 1))
        if key not in s.pit:
            x = s.load(q); r = 2 ** (st / 12); a = max(0, s.idx[q]['on'] - pre) * SR; n = int((dur + .1) * SR)
            n = min(n, int((len(x) - a - 2) / r)); p = a + np.arange(n) * r
            i = p.astype(np.int64); f = (p - i)[:, None].astype(np.float32); s.pit[key] = x[i] * (1 - f) + x[i + 1] * f
            if len(s.pit) > 1500: s.pit.pop(next(iter(s.pit)))
        return s.pit[key]
    def note(s, k, m, dur, vel, det=0, pick=0):
        """一個音：挑最近的取樣音與力度層，正規化響度，加起音與釋音。"""
        _, pre, rel = INST[k]; L = s.map[k]; d0 = min(abs(a[0] - m) for a in L)
        near = [a for a in L if abs(a[0] - m) <= d0 + (.6 if pick == 0 else 2.6)]; near.sort(key=lambda a: a[1])
        c = vel * (len(near) - 1); lo = max(0, int(c - .8)); hi = min(len(near), int(c + 1.8)); C = near[lo:hi] or near
        n = s.rr[k] = s.rr.get(k, 0) + 1; mm, rms, q = C[(n * 7 + pick) % len(C)]
        x = s.shifted(q, m - mm + det / 100, pre, dur + rel); n = int((dur + pre) * SR); y = x[:n + int(rel * SR)].copy()
        r = len(y) - n
        if r > 0: y[n:] *= (np.linspace(1, 0, r) ** 2)[:, None]
        else: y[-400:] *= np.linspace(1, 0, min(400, len(y)))[:, None]
        y[:64] *= np.linspace(0, 1, 64)[:, None]
        return y * (.1 / rms) * (.12 + .88 * vel ** 1.4), pre
    def hit(s, folder, lvl, tag=None, pitch=0, dur=3):
        L = sorted(a for a in s.perc[folder] if a[1] > .004 and (tag is None or any(t in a[2].split('/')[-1] for t in tag)))
        c = lvl * (len(L) - 1); lo = max(0, int(c - 1.5)); C = L[lo:min(len(L), int(c + 1.6))]
        n = s.rr[folder] = s.rr.get(folder, 0) + 1; rms, pk, q = C[n % len(C)]
        x = s.shifted(q, pitch, .002, dur).copy(); n = min(len(x), 6000); x[-n:] *= np.linspace(1, 0, n)[:, None]
        return x * (.5 / max(1e-3, np.abs(x).max()))

def hall(sec=2.8, bright=6500, seed=3, pre=.022):
    """音樂廳：早期反射＋隨頻率衰減的漫射尾音。"""
    r = np.random.default_rng(seed); n = int(sec * 1.25 * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for ch in range(2):
        for f0, f1, k in ((60, 300, .95), (300, 1400, 1), (1400, 4200, .72), (4200, 11000, .4)):
            w = sosfilt(butter(2, [f0, min(f1, bright * 1.6)], 'band', fs=SR, output='sos'), r.standard_normal(n))
            out[:, ch] += w / np.sqrt((w ** 2).mean()) * np.exp(-6.9 * t / (sec * k)) * (1, .9, .55, .22)[(60, 300, 1400, 4200).index(f0)]
        for i in range(14): out[int(r.uniform(.006, .075) * SR), ch] += r.choice([-1, 1]) * r.uniform(3, 9)
    out *= np.minimum(1, t / .012)[:, None]; out = np.vstack([np.zeros((int(pre * SR), 2)), out]); return out / np.sqrt((out ** 2).sum(0))

def pulse_note(m, dur, bright=.5, vel=1, drive=2.2):
    """電子低音短音：加法鋸齒，高次泛音先衰減，再過飽和；底下一支正弦。"""
    n = int((dur + .06) * SR); t = np.arange(n) / SR; f = mtof(m); y = np.zeros(n)
    for k in range(1, min(60, int(6500 / f))):
        y += np.sin(2 * np.pi * f * k * t * (1 + .0006 * (k % 3 - 1))) / k * np.exp(-t * k * (2.6 - 2.1 * bright)) * (1 if k > 1 else .8)
    y = np.tanh(drive * y * .7) * .6 + .5 * np.sin(2 * np.pi * f * t)
    e = np.minimum(1, t / .003) * np.exp(-t / (dur * 1.6)); e[int(dur * SR):] *= np.linspace(1, 0, n - int(dur * SR))
    return (y * e * vel)[:, None].repeat(2, 1) * .35
def reese(m, dur, cut=(160, 700), seed=1, drive=1.6):
    """兩側走音鋸齒的長低音，濾波慢慢開合。"""
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR; f = mtof(m); out = np.zeros((n, 2)); lfo = .5 - .5 * np.cos(2 * np.pi * t / dur)
    fc = cut[0] + (cut[1] - cut[0]) * lfo
    for ch in range(2):
        for det in (-.11, .04, .13):
            ph = r.uniform(0, 1, 40); ff = f * 2 ** ((det if ch else -det) / 12)
            for k in range(1, min(40, int(cut[1] * 2.6 / f) + 2)): out[:, ch] += np.sin(2 * np.pi * (ff * k * t + ph[k - 1] * (k > 1))) / k / (1 + (k * f / fc) ** 4)
    return np.tanh(out * drive * .4) * .4
def lufs(x):
    y = sosfilt(butter(1, 100, 'high', fs=SR, output='sos'), x, axis=0); y = y + .58 * sosfilt(butter(1, 1700, 'high', fs=SR, output='sos'), y, axis=0)
    b = int(.4 * SR); p = np.array([(y[i:i + b] ** 2).mean(0).sum() for i in range(0, max(1, len(y) - b), b // 2)]) + 1e-12
    L = -.7 + 10 * np.log10(p); g = p[L > max(-60, L.max() - 25)]; return -.7 + 10 * np.log10(g.mean())
def glue(x, thr=-18, ratio=2.5, atk=.012, rel=.18, circ=True):
    """循環安全的壓縮：在兩倍長度上算包絡，取後半。"""
    from scipy.signal import lfilter
    y = np.vstack([x, x]) if circ else x; e = np.abs(y).max(1); h = 64; k = len(e) // h; p = e[:k * h].reshape(k, h).max(1); g = np.zeros(k); s = 0
    a, r = np.exp(-h / SR / atk), np.exp(-h / SR / rel)
    for i in range(k): c = a if p[i] > s else r; s = c * s + (1 - c) * p[i]; g[i] = s
    L = 20 * np.log10(g + 1e-9); G = db(np.minimum(0, (thr - L) * (1 - 1 / ratio))); G = np.interp(np.arange(len(y)), np.arange(k) * h, G)
    return (y * G[:, None])[-len(x):]
def seed_of(s): return zlib.crc32(s.encode())
