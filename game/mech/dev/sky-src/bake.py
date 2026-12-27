# 天空烘焙：python bake.py 輸出.png [寬] [天氣]（SEED＝換一張雲圖）。太陽方位取 assets/env.hdr 最亮點，仰角照天氣（env.js 的 SKIES 用同一個角度）
# 天氣：dusk 黃昏、day 晴天午後、cold 冷灰陰天、ember 血紅落日。顏色都是線性值；bias＝雲量，haze＝貼地煙霧
import sys, os, time, math, base64, tempfile, pathlib
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
Image.MAX_IMAGE_PIXELS = None
MOODS = {
  'dusk': dict(el=24, seed=1, bias=0, haze=1, zenC=[.050,.098,.178], midA=[.128,.166,.228], midB=[.300,.262,.245], horA=[.300,.232,.222], horB=[1.02,.555,.250], glowC=[1,.60,.27], sunC=[13.5,8.84,5.06], amLo=[.074,.080,.100], amHi=[.128,.164,.228], cirA=[.60,.52,.50], cirB=[1.05,.72,.46]),
  'day': dict(el=38, seed=3, bias=-.012, haze=.35, zenC=[.075,.180,.370], midA=[.150,.270,.480], midB=[.290,.390,.540], horA=[.430,.530,.640], horB=[.860,.800,.700], glowC=[1,.86,.62], sunC=[13.0,11.7,9.9], amLo=[.185,.215,.265], amHi=[.300,.370,.470], cirA=[.80,.84,.90], cirB=[1.05,.98,.88]),
  'cold': dict(el=34, seed=2, bias=.115, haze=.75, zenC=[.130,.180,.240], midA=[.215,.265,.320], midB=[.330,.360,.390], horA=[.360,.410,.460], horB=[.640,.640,.620], glowC=[.80,.80,.74], sunC=[6.8,6.9,6.7], amLo=[.120,.142,.172], amHi=[.220,.262,.315], cirA=[.60,.65,.70], cirB=[.80,.81,.80]),
  'ember': dict(el=13, seed=8, bias=.010, haze=1, zenC=[.046,.080,.150], midA=[.135,.145,.195], midB=[.430,.245,.165], horA=[.345,.225,.195], horB=[1.55,.560,.170], glowC=[1.2,.52,.17], sunC=[15.5,7.0,2.8], amLo=[.066,.062,.076], amHi=[.122,.132,.180], cirA=[.56,.42,.42], cirB=[1.35,.62,.32]),
}
mood = dict(MOODS[sys.argv[3] if len(sys.argv) > 3 else 'dusk'])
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
az = (best[1] - .5) * 2 * math.pi; el = math.radians(mood.pop('el')); seed = mood.pop('seed'); sun = [math.cos(az)*math.cos(el), math.sin(el), math.sin(az)*math.cos(el)]; print('sun u', round(best[1], 4), W, H)
with sync_playwright() as pw:
    c = pw.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-sky'), headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--allow-file-access-from-files'])
    g = c.new_page(); g.on('console', lambda m: print(m.text[:300])); g.goto((here / 'sky.html').as_uri()); g.wait_for_function('!!window.bake'); print(g.evaluate('([w,h,s,k,m])=>{window.SEED=k;window.MOOD=m;return bake(w,h,s)}', [W, H, sun, float(os.environ.get('SEED', seed)), mood]), round(time.time() - t0, 1), flush=True)
    while g.evaluate('bakeStep(8)'): pass
    im = np.concatenate([np.frombuffer(base64.b64decode(g.evaluate('([y,h])=>bakeRow(y,h)', [y, min(128, H-y)])), np.uint8).reshape(-1, W, 4) for y in range(0, H, 128)]); c.close()
Image.fromarray(im[:, :, :3]).save(out); print('done', round(time.time() - t0, 1))
