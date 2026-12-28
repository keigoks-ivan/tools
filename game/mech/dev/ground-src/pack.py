# 把 ground.py 的輸出打包進 assets：python pack.py <烘焙資料夾>
import sys, os
import numpy as np
from PIL import Image
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets')
for n in ('meadow', 'floor'): Image.open(f'{src}/{n}_c.png').convert('RGB').save(f'{out}/ground-{n}-c.webp', quality=82, method=6)
Image.open(f'{src}/meadow_n.png').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(f'{out}/ground-meadow-n.webp', quality=84, method=6)
rows = [np.asarray(Image.open(f'{src}/tufts_{r}.png').convert('RGBA')).astype('f4') for r in (0, 1)]; a = np.concatenate(rows); s = a.shape[1]//4
for r in range(2):       # 透明處填那一格的平均草色，縮圖不會滲出黑邊
    for c in range(4):
        q = a[r*s:(r+1)*s, c*s:(c+1)*s]; k = q[..., 3:]/255; m = (q[..., :3]*k).sum((0, 1))/k.sum(); q[..., :3] = q[..., :3]*k+m*(1-k)
        q[:3, :, 3] = 0; q[:, :3, 3] = 0; q[:, -3:, 3] = 0
Image.fromarray(a.clip(0, 255).astype('u1'), 'RGBA').save(f'{out}/ground-tufts.webp', quality=86, method=6, exact=True)
lin = lambda im: (np.asarray(Image.open(im).convert('RGB')).astype('f4')/255)**2.2
for f in ('ground-meadow-c.webp', 'ground-floor-c.webp', 'ground-meadow-n.webp', 'ground-tufts.webp', 'grass_diff.jpg', 'rubble_diff.jpg'): print(f, os.path.getsize(f'{out}/{f}')//1024, 'KB', lin(f'{out}/{f}').mean((0, 1)).round(3))
