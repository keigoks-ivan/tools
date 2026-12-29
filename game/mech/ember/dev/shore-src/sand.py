# 沙灘的貼圖：踩滿腳印的沙、風吹出波紋的沙。R G＝法線、B＝深淺。 python sand.py 輸出資料夾
import sys, math, numpy as np
from PIL import Image
N = 1024; rng = np.random.default_rng(7)
def fbm(lo, hi, p, seed):   # 可以無縫相接的雜訊
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(f, f)); a = np.where((k >= lo) & (k <= hi), 1 / np.maximum(k, 1) ** p, 0); h = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * a)); return h / h.std()
def stamp(h, dark, cx, cy, ang, size, m, deep):   # 一個鞋印：前掌＋鞋跟，邊緣擠出一圈沙
    R = int(.30 / size * N); y, x = np.mgrid[-R:R, -R:R] * size / N; c, s = math.cos(ang), math.sin(ang); u, v = (x * c + y * s) * m, -x * s + y * c
    d = np.minimum(np.hypot(u / .052, (v - .055) / .098), np.hypot(u / .042, (v + .105) / .052)); d += .10 * np.sin(v * 70) * (d < 1); hole = np.clip((1.12 - d) / .35, 0, 1); rim = np.exp(-((d - 1.38) / .22) ** 2); tread = (np.sin(v * 300) > .2) * hole * .12
    ix, iy = (np.arange(-R, R) + int(cx)) % N, (np.arange(-R, R) + int(cy)) % N; g = np.ix_(iy, ix); h[g] = h[g] * (1 - hole * .75) - hole * deep + rim * deep * .42 + tread * deep; dark[g] -= hole * .16 - rim * .05
def save(name, h, dark, size, k):
    px = size / N; gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px) * k; z = 1 / np.sqrt(1 + gx * gx + gy * gy)
    im = np.stack([.5 - gx * z * .5, .5 - gy * z * .5, np.clip(.5 + dark, 0, 1)], -1); Image.fromarray((np.clip(im, 0, 1) * 255).astype('uint8')).save(f'{sys.argv[1]}/{name}.webp', quality=90, method=6)
def grit(h, dark, n, seed):   # 小石子、貝殼碎片
    r = np.random.default_rng(seed)
    for _ in range(n):
        cx, cy, a, b = r.integers(0, N), r.integers(0, N), r.uniform(1.5, 5.5), r.uniform(1.2, 4); R = 8; y, x = np.mgrid[-R:R, -R:R]; t = r.uniform(0, 3.14); d = np.hypot((x * math.cos(t) + y * math.sin(t)) / a, (-x * math.sin(t) + y * math.cos(t)) / b); q = np.clip(1.2 - d, 0, 1); g = np.ix_((np.arange(-R, R) + cy) % N, (np.arange(-R, R) + cx) % N); h[g] += q * .004 * a / 3; dark[g] += q * r.choice([-.20, -.12, .22, .28])
S1 = 5.0; h = fbm(2, 24, 1.3, 1) * .012 + fbm(20, 160, 1.0, 2) * .0022 + fbm(120, 500, .4, 3) * .0006; dark = fbm(3, 60, 1.0, 4) * .030 + fbm(150, 511, .1, 5) * .045
for path in range(15):   # 十五條腳步：大多往同一個方向跑
    x, y, a = rng.uniform(0, N), rng.uniform(0, N), rng.normal(0, .32)
    for i in range(9): s = 1 if i % 2 else -1; stamp(h, dark, x + math.cos(a) * s * .10 / S1 * N, y + math.sin(a) * s * .10 / S1 * N, a + s * .10 + rng.normal(0, .08), S1, s, rng.uniform(.010, .021)); x += -math.sin(a) * .82 / S1 * N; y += math.cos(a) * .82 / S1 * N; a += rng.normal(0, .05)
h = (h + np.roll(h, 1, 0) + np.roll(h, 1, 1)) / 3; grit(h, dark, 700, 9); save('sand-run', h, dark, S1, 1.5)
S2 = 6.0; y, x = np.mgrid[0:N, 0:N] / N; w = fbm(1, 4, 1.4, 11) * .014 + fbm(4, 14, 1.2, 12) * .0045; r = np.sin((y + w) * math.tau * 38); r = np.where(r > 0, np.abs(r) ** .8, -np.abs(r) ** 1.3); fade = np.clip(.62 + fbm(1, 6, 1.2, 13) * .32, .08, 1)
h = r * .0085 * fade + fbm(2, 20, 1.3, 14) * .008 + fbm(120, 500, .4, 15) * .0006; dark = r * .030 * fade + fbm(3, 60, 1.0, 16) * .028 + fbm(150, 511, .1, 17) * .045; grit(h, dark, 420, 19); save('sand-calm', h, dark, S2, 1.35)
