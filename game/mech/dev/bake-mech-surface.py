# 烘機體表面用的兩張可重複貼圖（三面投影，一張＝4 公尺見方）：
#   assets/mech-panels.webp  R/G＝高度斜率（分件縫、鉚釘、檢修蓋、百葉、踏階槽），B＝凹處積垢，A＝每塊鈑件的色階
#   assets/mech-scans.webp   R＝雨痕流漬、G＝刮痕、B＝污斑（ambientCG CC0：Leaking012A、Scratches005、Metal009）
# 用法：python3 bake-mech-surface.py <解壓後的 ambientCG 資料夾>
import sys, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'assets'
N, S = 1024, 2          # S＝超取樣
M = N * S
rnd = random.Random(7)
height = Image.new('F', (M, M), 0.0)
tone = Image.new('L', (M, M), 200)
H = ImageDraw.Draw(height)
T = ImageDraw.Draw(tone)


def wrap(fn, box):
    """在可重複貼圖上畫：超出邊界的部分從另一側接回。"""
    for dx in (-M, 0, M):
        for dy in (-M, 0, M):
            if box[2] + dx >= 0 and box[0] + dx < M and box[3] + dy >= 0 and box[1] + dy < M:
                fn(dx, dy)


def poly(draw, pts, fill=None, outline=None, width=1):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    def go(dx, dy):
        q = [(x + dx, y + dy) for x, y in pts]
        if fill is not None:
            draw.polygon(q, fill=fill)
        if outline is not None:
            draw.line(q + [q[0]], fill=outline, width=width, joint='curve')
    wrap(go, (min(xs), min(ys), max(xs), max(ys)))


def dot(x, y, r, h, ring=True):
    def go(dx, dy):
        if ring:
            H.ellipse([x - r * 1.7 + dx, y - r * 1.7 + dy, x + r * 1.7 + dx, y + r * 1.7 + dy], fill=-0.5)
        H.ellipse([x - r + dx, y - r + dy, x + r + dx, y + r + dy], fill=h * 0.6)
        H.ellipse([x - r * .65 + dx, y - r * .65 + dy, x + r * .65 + dx, y + r * .65 + dy], fill=h)
    wrap(go, (x - r * 2, y - r * 2, x + r * 2, y + r * 2))


def slot(x0, y0, x1, y1, h):
    r = min(x1 - x0, y1 - y0) / 2
    def go(dx, dy):
        H.rounded_rectangle([x0 + dx, y0 + dy, x1 + dx, y1 + dy], radius=r, fill=h)
    wrap(go, (x0, y0, x1, y1))


def cut(x, y, w, h, c):
    k = [c if rnd.random() < .35 else 0 for _ in range(4)]
    return [(x + k[0], y), (x + w - k[1], y), (x + w, y + k[1]), (x + w, y + h - k[2]), (x + w - k[2], y + h),
            (x + k[3], y + h), (x, y + h - k[3]), (x, y + k[0])]


panels = []
def split(x, y, w, h, depth):
    big = max(w, h)
    if depth < 2 or (big > 190 * S and depth < 6 and rnd.random() < .82 - depth * .06):
        t = rnd.uniform(.32, .68)
        if (w > h and rnd.random() < .85) or (w <= h and rnd.random() < .15):
            a = int(w * t)
            split(x, y, a, h, depth + 1); split(x + a, y, w - a, h, depth + 1)
        else:
            a = int(h * t)
            split(x, y, w, a, depth + 1); split(x, y + a, w, h - a, depth + 1)
    else:
        panels.append((x, y, w, h))


split(int(M * .13), int(M * .07), M, M, 0)

for x, y, w, h in panels:
    pts = cut(x, y, w, h, int(min(w, h) * .2))
    base = rnd.choice([0, 0, 0, 0.25, -0.2])
    poly(H, pts, fill=base)
    poly(T, pts, fill=int(rnd.uniform(168, 232)))
    # 分件縫：板緣先微微下彎，中間一道深溝
    poly(H, pts, outline=base - .45, width=8 * S)
    poly(H, pts, outline=-1.6, width=3 * S)
    if min(w, h) < 60 * S:
        if rnd.random() < .4:
            for k in (.2, .8):
                dot(x + w * (k if w > h else .5), y + h * (.5 if w > h else k), 4 * S, .8)
        continue
    pad = 15 * S
    kind = rnd.random()
    if kind < .30:                                  # 一到兩邊打鉚釘
        sides = rnd.sample([0, 1, 2, 3], rnd.choice([1, 1, 2]))
        step = rnd.choice([26, 34]) * S
        for s in sides:
            L = w if s < 2 else h
            n = max(2, int((L - 2 * pad) // step) + 1)
            for i in range(n):
                q = pad + (L - 2 * pad) * i / (n - 1)
                px, py = ((x + q, y + pad) if s == 0 else (x + q, y + h - pad) if s == 1 else
                          (x + pad, y + q) if s == 2 else (x + w - pad, y + q))
                dot(px, py, 3.2 * S, .7, ring=False)
    elif kind < .46:                                # 四角快拆螺絲
        for px in (x + pad, x + w - pad):
            for py in (y + pad, y + h - pad):
                dot(px, py, 5 * S, .75)
                def cross(dx, dy, px=px, py=py):
                    H.line([px - 4 * S + dx, py + dy, px + 4 * S + dx, py + dy], fill=-.2, width=S * 2)
                wrap(cross, (px - 9, py - 9, px + 9, py + 9))
    if .46 <= kind < .62 or (kind < .1 and min(w, h) > 130 * S):   # 檢修蓋
        aw, ah = int(w * rnd.uniform(.38, .62)), int(h * rnd.uniform(.32, .55))
        ax, ay = x + rnd.randint(pad, max(pad, w - aw - pad)), y + rnd.randint(pad, max(pad, h - ah - pad))
        def go(dx, dy):
            H.rounded_rectangle([ax + dx, ay + dy, ax + aw + dx, ay + ah + dy], radius=10 * S, fill=.35, outline=-1.3, width=3 * S)
        wrap(go, (ax, ay, ax + aw, ay + ah))
        for px in (ax + 9 * S, ax + aw - 9 * S):
            for py in (ay + 9 * S, ay + ah - 9 * S):
                dot(px, py, 3 * S, .9)
        slot(ax + aw * .38, ay + ah - 9 * S, ax + aw * .62, ay + ah - 3 * S, -1.2)
    elif .62 <= kind < .72 and min(w, h) > 80 * S:  # 百葉散熱口
        aw, ah = int(w * .62), int(h * .5)
        ax, ay = x + (w - aw) // 2, y + (h - ah) // 2
        def go(dx, dy):
            H.rectangle([ax - 6 * S + dx, ay - 6 * S + dy, ax + aw + 6 * S + dx, ay + ah + 6 * S + dy], fill=.3, outline=-.9, width=2 * S)
        wrap(go, (ax - 12, ay - 12, ax + aw + 12, ay + ah + 12))
        k = 0
        while k < ah - 6 * S:
            slot(ax, ay + k, ax + aw, ay + k + 6 * S, -1.8)
            k += 13 * S
    elif .72 <= kind < .80 and w > 90 * S:          # 踏階／握槽
        for i in range(rnd.choice([1, 2, 3])):
            aw, ah = int(min(w * .5, 80 * S)), 13 * S
            ax, ay = x + pad, y + pad + i * 26 * S
            if ay + ah < y + h - pad:
                slot(ax - 3 * S, ay - 3 * S, ax + aw + 3 * S, ay + ah + 3 * S, .5)
                slot(ax, ay, ax + aw, ay + ah, -1.7)
    elif .80 <= kind < .88:                         # 貼補強板
        aw, ah = int(w * rnd.uniform(.3, .55)), int(h * rnd.uniform(.3, .6))
        ax, ay = x + rnd.randint(pad, max(pad, w - aw - pad)), y + rnd.randint(pad, max(pad, h - ah - pad))
        pts2 = cut(ax, ay, aw, ah, int(min(aw, ah) * .3))
        poly(H, pts2, fill=1.0)
        for px, py in ((ax + 10 * S, ay + 10 * S), (ax + aw - 10 * S, ay + ah - 10 * S)):
            dot(px, py, 3.5 * S, 1.7, ring=False)
    if rnd.random() < .18:                          # 小型接口蓋
        px, py = x + rnd.uniform(.25, .75) * w, y + rnd.uniform(.25, .75) * h
        dot(px, py, 9 * S, .6); dot(px, py, 3 * S, -.8, ring=False)

# 細部：超取樣後縮回，做一次輕微模糊讓斜率連續
def gauss(a, r):
    """頻域高斯模糊：天然首尾相接。"""
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy)), a.shape).astype(np.float32)
h = gauss(np.asarray(height, np.float32), 1.2 * S)
h = h.reshape(N, S, N, S).mean((1, 3))
tone = tone.resize((N, N), Image.BOX)
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5
gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5   # v 朝上
cav = np.clip(1.5 * sum(np.clip(gauss(h, r) - h, 0, None) * .5 for r in (4, 11)), 0, 1)
panels_img = np.dstack([
    np.clip(gx * 255 * 1.1 + 128, 0, 255), np.clip(gy * 255 * 1.1 + 128, 0, 255),
    cav * 255, np.asarray(tone, np.float32)]).astype(np.uint8)
Image.fromarray(panels_img, 'RGBA').save(OUT / 'mech-panels.webp', lossless=True, exact=True)

src = Path(sys.argv[1])
def gray(p):
    a = np.asarray(Image.open(src / p).convert('L').resize((N, N), Image.LANCZOS), np.float32)
    lo, hi = np.percentile(a, [1, 99.3])
    return np.clip((a - lo) / max(1, hi - lo), 0, 1)
leak = 1 - gray('Leaking012A/Leaking012A_1K-JPG_Roughness.jpg')   # 流痕＝1
leak = np.clip((leak - np.median(leak)) * 2.2, 0, 1)
scr = np.clip(gray('Scratches005/Scratches005_1K-JPG_Color.jpg') * 1.3, 0, 1)
grime = gray('Metal009/Metal009_1K-JPG_Roughness.jpg')
Image.fromarray((np.dstack([leak, scr, grime]) * 255).astype(np.uint8), 'RGB').save(OUT / 'mech-scans.webp', quality=88, method=6)
for f in ('mech-panels.webp', 'mech-scans.webp'):
    print(f, (OUT / f).stat().st_size // 1024, 'KB')
