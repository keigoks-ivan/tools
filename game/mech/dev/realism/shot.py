# 截圖：python shot.py 輸出資料夾 "名字=網址@等幾秒@選用JS" ...
#   網址從 game/mech/ 之後寫；環境變數 PORT 改埠、BASE=https://tools.investmquest.com 改拍正式站、ANGLE 改繪圖後端
#   JOBS＝同時開幾個瀏覽器（預設 2）；HIDE=1 藏標題與 HUD
import sys, time, os, queue, tempfile
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
base = os.environ.get('BASE') or f"http://127.0.0.1:{os.environ.get('PORT', '8977')}"
angle = os.environ.get('ANGLE') or {'darwin': 'metal', 'win32': 'd3d11'}.get(sys.platform, 'gl')
limit = int(os.environ.get('TO', '35000'))
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
# 雙顯卡筆電預設會用內顯，慢到逾時，所以指定獨顯
ARGS = [f'--use-angle={angle}', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu']
HIDE = 'document.querySelectorAll("#title,#hud,.screen").forEach(e=>e.style.display="none")'
# 遊戲會鎖滑鼠；背景瀏覽器在 Windows 上會把真的游標框在 1600×900 裡、關掉也不放，所以測試時一律擋掉
NOLOCK = 'Element.prototype.requestPointerLock = function () { return Promise.resolve(); };'
def msg(t): return t[:80] + ' .. ' + t[t.find('ERROR'):][:260] if 'ERROR' in t else t[:200]
# 設定檔留著，shader 編譯過一次就不用重來（同一頁 35 秒變 7 秒）；每個瀏覽器各用一份
JOBS = int(os.environ.get('JOBS', '2')); slots = queue.Queue()
for i in range(JOBS): slots.put(os.path.join(tempfile.gettempdir(), f"mech-shot-{os.environ.get('PORT', '8977')}-{i}"))
def shoot(a):
    slot = slots.get()
    try: page(a, slot)
    except Exception as e: print(a.split('=', 1)[0], 'FAIL', str(e)[:300], flush=True)
    finally: slots.put(slot)
def page(a, slot):
    name, rest = a.split('=', 1); parts = rest.split('@', 2)
    wait = float(parts[1]) if len(parts) > 1 else 5; js = parts[2] if len(parts) > 2 else ''
    errs = []; t = time.time()
    with sync_playwright() as p:
        b = p.chromium.launch_persistent_context(slot, headless=True, args=ARGS, viewport={'width': 1600, 'height': 900})
        b.add_init_script(NOLOCK); b.add_init_script("try{localStorage.setItem('mech.cockpit','open')}catch{}"); pg = b.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.on('console', lambda m: errs.append(msg(m.text)) if m.type == 'error' else None)
        try:
            pg.goto(base + '/game/mech/' + parts[0], wait_until='load', timeout=limit)
            pg.wait_for_function('window.__G||window.__game||window.__renderer', timeout=limit)
            pg.wait_for_timeout(int(wait * 1000))
            r = pg.evaluate(js) if js else None
            if js: pg.wait_for_timeout(1000)
            if os.environ.get('HIDE'): pg.evaluate(HIDE); pg.wait_for_timeout(200)
            pg.screenshot(path=f'{out}/{name}.png')
            print(name, round(time.time() - t), 's', r, list(dict.fromkeys(errs))[:3], flush=True)
        except Exception as e:
            print(name, 'FAIL', str(e)[:300], list(dict.fromkeys(errs))[:3], flush=True)
            try: pg.screenshot(path=f'{out}/{name}.png', timeout=5000)
            except Exception: pass
        b.close()
with ThreadPoolExecutor(JOBS) as ex: list(ex.map(shoot, sys.argv[2:]))
