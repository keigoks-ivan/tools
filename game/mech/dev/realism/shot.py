# 截圖：python shot.py 輸出資料夾 "名字=網址@等幾秒@選用JS" ...
#   網址從 game/mech/ 之後寫；環境變數 PORT 改埠、BASE=https://tools.investmquest.com 改拍正式站、ANGLE 改繪圖後端
import sys, time, os
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
base = os.environ.get('BASE') or f"http://127.0.0.1:{os.environ.get('PORT', '8977')}"
angle = os.environ.get('ANGLE') or {'darwin': 'metal', 'win32': 'd3d11'}.get(sys.platform, 'gl')
limit = int(os.environ.get('TO', '35000'))
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
def msg(t): return t[:80] + ' .. ' + t[t.find('ERROR'):][:260] if 'ERROR' in t else t[:200]
with sync_playwright() as p:
    b = p.chromium.launch(args=[f'--use-angle={angle}', '--enable-gpu', '--ignore-gpu-blocklist'])
    for a in sys.argv[2:]:
        name, rest = a.split('=', 1); parts = rest.split('@', 2)
        wait = float(parts[1]) if len(parts) > 1 else 5; js = parts[2] if len(parts) > 2 else ''
        pg = b.new_page(viewport={'width': 1600, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.on('console', lambda m: errs.append(msg(m.text)) if m.type == 'error' else None)
        t = time.time()
        try:
            pg.goto(base + '/game/mech/' + parts[0], wait_until='load', timeout=limit)
            pg.wait_for_function('window.__G||window.__game||window.__renderer', timeout=limit)
            pg.wait_for_timeout(int(wait * 1000))
            r = pg.evaluate(js) if js else None
            if js: pg.wait_for_timeout(1000)
            pg.screenshot(path=f'{out}/{name}.png')
            print(name, round(time.time() - t), 's', r, list(dict.fromkeys(errs))[:3], flush=True)
        except Exception as e:
            print(name, 'FAIL', str(e)[:300], list(dict.fromkeys(errs))[:3], flush=True)
            try: pg.screenshot(path=f'{out}/{name}.png')
            except Exception: pass
        pg.close()
    b.close()
