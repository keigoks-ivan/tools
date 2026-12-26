# 四格枝葉拼成 1024 圖集（左上櫸、右上銀杏、左下樟、右下楓）；透明處補上鄰近葉色，縮小時葉緣不發白也不發黑
#   python tree_pack.py 算圖資料夾 輸出.webp
import sys
import numpy as np
from PIL import Image, ImageFilter
src, dst = sys.argv[1:3]; T = 512; A = Image.new('RGBA', (T * 2, T * 2))
for i, k in enumerate(['keyaki', 'ginkgo', 'camphor', 'maple']):
    im = Image.open(f'{src}/{k}.png').convert('RGBA'); a = np.asarray(im).astype(np.float32) / 255; pm = np.dstack([a[..., :3] * a[..., 3:], a[..., 3:]])
    small = pm.reshape(T, 2, T, 2, 4).mean((1, 3)); al = small[..., 3:]; rgb = np.where(al > .02, small[..., :3] / np.maximum(al, .02), 0); fill = rgb.copy(); have = (al > .35).astype(np.float32); acc = rgb * have; w = have.copy()
    for rad in (2, 5, 12, 30, 80):
        b = lambda x: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rad))).astype(np.float32) / 255
        bw = b(w[..., 0])[..., None]; bc = np.dstack([b(acc[..., c]) for c in range(3)]); new = (w < .5) & (bw > .012)
        fill = np.where(new, bc / np.maximum(bw, .012), fill); w = np.where(new, 1, w); acc = np.where(new, fill, acc)
    fill = np.where(al > .35, rgb, fill)
    edge = np.minimum.reduce(np.meshgrid(np.minimum(np.arange(T), np.arange(T)[::-1]), np.minimum(np.arange(T), np.arange(T)[::-1])))   # 邊框 3 px 全透明，鄰格不滲色
    al = np.where(edge[..., None] < 3, 0, al); print(k, 'coverage', round(float((al > .4).mean()), 3), 'mean', (fill[al[..., 0] > .4].mean(0) * 255).astype(int))
    A.paste(Image.fromarray((np.clip(np.dstack([fill, al]), 0, 1) * 255).astype(np.uint8), 'RGBA'), (i % 2 * T, i // 2 * T))
A.save(dst, quality=88, exact=True, method=6)
