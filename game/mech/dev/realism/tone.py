# 三部畫面並排量亮度與色偏： python tone.py 輸出.jpg mech:1,2,3 zero:1,2 lastline:1 ；一次開一個瀏覽器，畫面不含 HUD
#   印出：暗部(5%)／中間(50%)／亮部(95%)的亮度、死白比例、死黑比例、紅減藍（暖為正）
import sys, os, io, time, tempfile
import numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
out = sys.argv[1]; port = os.environ.get('PORT', '8977'); ims = []; errs = []; T = time.time()
HIDE = "()=>{const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];document.querySelectorAll('body *').forEach(e=>{if(e!==c&&!e.contains(c))e.style.setProperty('visibility','hidden','important')})}"
def shot(g, name):
    g.evaluate(HIDE); g.wait_for_timeout(150)
    im = Image.open(io.BytesIO(g.screenshot(type='jpeg', quality=93))).convert('RGB').resize((640, 360), Image.LANCZOS)
    a = np.asarray(im, float) / 255; l = a @ [.2126, .7152, .0722]; q = np.percentile(l, [5, 50, 95])
    print(f"{name:12s} 暗{q[0]:.2f} 中{q[1]:.2f} 亮{q[2]:.2f} 白{(l > .97).mean() * 100:4.1f}% 黑{(l < .02).mean() * 100:4.1f}% 暖{(a[..., 0] - a[..., 2]).mean():+.3f}  {time.time() - T:.0f}s", flush=True)
    ImageDraw.Draw(im).text((8, 6), name, fill='white'); ims.append(im)
    s = Image.new('RGB', (640 * 3, 360 * -(-len(ims) // 3)))   # 每拍一張就存，逾時也留得住
    for i, m in enumerate(ims): s.paste(m, (i % 3 * 640, i // 3 * 360))
    s.save(out, quality=88)
sys.stdout.reconfigure(encoding='utf-8')
slot = os.environ.get('SLOT', '0'); jobs = []
for a in sys.argv[2:]:
    game, l = a.split(':'); l = l.split(',')
    jobs += [(game, l[i:i + 2]) for i in range(0, len(l), 2)] if game == 'mech' else [(game, [n]) for n in l]
def room():   # 還能配置的記憶體（GB）；不是 Windows 就不管
    if sys.platform != 'win32': return 99
    import ctypes
    m = (ctypes.c_ulonglong * 8)(); m[0] = 64; ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)); return m[4] / 2 ** 30
# 每一章、每兩關換一個新的瀏覽器；上一個的記憶體還沒還完就先等，不然會當掉
for game, l in jobs:
    for _ in range(16):
        if room() > 4.2: break
        time.sleep(.5)
    print(f'  可用 {room():.1f} GB', flush=True)
    with sync_playwright() as p:
        c = p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-shot-8977-' + slot), headless=True, viewport={'width': 1280, 'height': 720}, args=['--use-angle=d3d11' if sys.platform == 'win32' else '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
        c.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();try{localStorage.setItem('mech.cockpit','open')}catch{}"); g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)[:200]))
        try:
            if game == 'mech':
                g.goto(f'http://127.0.0.1:{port}/game/mech/?mute&nobrief&all&god', wait_until='commit'); g.wait_for_function('window.__game', timeout=25000)
                for n in l:
                    g.evaluate(f'__game.launch({n})')
                    try: g.wait_for_function("__game.state==='play'", timeout=9000)
                    except Exception: print('  停在', g.evaluate('__game.state'))
                    g.wait_for_timeout(2000); shot(g, f'mech{n}')
            else:
                g.goto(f"http://127.0.0.1:{port}/game/mech/{game}/?mute&god&ch={l[0]}", wait_until='commit'); g.wait_for_function('window.__G', timeout=25000); g.wait_for_timeout(3500); shot(g, game + l[0])
        except Exception as e: print(game, l, 'FAIL', str(e)[:160], flush=True)
        try: c.close()
        except Exception: pass
print(errs[:3])
