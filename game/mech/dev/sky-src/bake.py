# 天空烘焙：python bake.py 輸出.png [寬]（SEED＝換一張雲圖）。太陽方位取 assets/env.hdr 最亮點，仰角 24 度（遊戲主光的角度）
import sys, os, time, math, base64, tempfile, pathlib
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
Image.MAX_IMAGE_PIXELS = None
out, W = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 8192; H = round(W * 2275 / 8192); here = pathlib.Path(__file__).resolve().parent; t0 = time.time()
d = (here / '../../assets/env.hdr').read_bytes(); i = d.index(b'\n\n') + 2; j = d.index(b'\n', i); q = d[i:j].split(); hh, hw = int(q[1]), int(q[3]); p = j + 1; best = (-1, 0)
for y in range(hh // 2):
    p += 4; row = np.zeros((4, hw), np.uint8)
    for c in range(4):
        x = 0
        while x < hw:
            n = d[p]; p += 1
            if n > 128: row[c, x:x+n-128] = d[p]; p += 1; x += n - 128
            else: row[c, x:x+n] = np.frombuffer(d, np.uint8, n, p); p += n; x += n
    L = (row[:3].T.astype(float) @ [.2126, .7152, .0722]) * np.exp2(row[3].astype(float) - 136); k = int(L.argmax())
    if L[k] > best[0]: best = (L[k], (k + .5) / hw)
az = (best[1] - .5) * 2 * math.pi; el = math.radians(24); sun = [math.cos(az)*math.cos(el), math.sin(el), math.sin(az)*math.cos(el)]; print('sun u', round(best[1], 4), W, H)
with sync_playwright() as pw:
    c = pw.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-sky'), headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--allow-file-access-from-files'])
    g = c.new_page(); g.on('console', lambda m: print(m.text[:300])); g.goto((here / 'sky.html').as_uri()); g.wait_for_function('!!window.bake'); print(g.evaluate('([w,h,s,k])=>{window.SEED=k;return bake(w,h,s)}', [W, H, sun, float(os.environ.get('SEED', '1'))]), round(time.time() - t0, 1), flush=True)
    while g.evaluate('bakeStep(8)'): pass
    im = np.concatenate([np.frombuffer(base64.b64decode(g.evaluate('([y,h])=>bakeRow(y,h)', [y, min(128, H-y)])), np.uint8).reshape(-1, W, 4) for y in range(0, H, 128)]); c.close()
Image.fromarray(im[:, :, :3]).save(out); print('done', round(time.time() - t0, 1))
