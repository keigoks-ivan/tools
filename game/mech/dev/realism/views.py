# 前傳一次載入、連拍多個位置（不帶槍、不帶 HUD、敵人藏起來）： python views.py 輸出.jpg 章 "名=x,z,yaw[,pitch[,y]]" ... ；W=每排幾張、PX=每張寬
import sys, os, io, tempfile
from PIL import Image
from playwright.sync_api import sync_playwright
out, ch = sys.argv[1], sys.argv[2]; errs = []; ims = []; W = int(os.environ.get('W', '2')); PX = int(os.environ.get('PX', '960'))
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-troop'), headless=True, viewport={'width': 1600, 'height': 900}, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    c.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()'); g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)[:300]))
    v = [a.split('=') for a in sys.argv[3:]]; v = [(n, [float(x) for x in s.split(',')]) for n, s in v]
    g.goto(f"http://127.0.0.1:{os.environ.get('PORT', '8977')}/game/mech/zero/?mute&god&fps=0&ch={ch}&x={v[0][1][0]}&z={v[0][1][1]}&yaw={v[0][1][2]}", wait_until='commit'); g.wait_for_function('window.__G&&window.__G.vm', timeout=60000); g.wait_for_timeout(3500)
    g.add_style_tag(content='body *{visibility:hidden!important} body>canvas,#c,canvas#view,canvas:first-of-type{visibility:visible!important}')
    g.evaluate("()=>{setInterval(()=>{for(const e of __G.enemies)if(!e.dead&&e.s){e.s.root.visible=false;e.s.weapon&&(e.s.weapon.visible=false);e.update=()=>{}}},50)}")
    g.evaluate("()=>{document.querySelectorAll('body *').forEach(e=>{if(e.id!=='gl')e.style.setProperty('visibility','hidden','important')});const V=__G.vm,u=V.update;V.update=function(...a){const r=u.apply(this,a);this.cam&&(this.cam.visible=true);for(const k of Object.keys(this)){const o=this[k];if(o?.isObject3D&&!o.isScene&&!o.isCamera)o.position.y-=50}return r}}")
    for n, q in v:
        g.evaluate('q=>{const P=__G.player;P.pos.set(q[0],q[4]||0,q[1]);P.vel?.set(0,0,0);P.yaw=q[2];P.pitch=q[3]||0}', q); g.wait_for_timeout(700)
        ims.append(Image.open(io.BytesIO(g.screenshot(type='jpeg', quality=92))).convert('RGB').resize((PX, PX * 9 // 16), Image.LANCZOS))
    s = Image.new('RGB', (PX * W, PX * 9 // 16 * -(-len(ims) // W)))
    for i, im in enumerate(ims): s.paste(im, (i % W * PX, i // W * PX * 9 // 16))
    s.save(out, quality=88); print([n for n, _ in v], errs[:4]); c.close()
