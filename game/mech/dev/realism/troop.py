# 連拍敵兵動作：python troop.py 輸出資料夾 [分鏡名…]；Q=zero 網址參數（預設 ch=3）。虛擬時鐘推動，側前方近拍
#   走跑停、舉槍開火、換彈、子彈擦過、中彈、倒地，各一張分鏡
import sys, os, io, tempfile
from PIL import Image
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'boom.py'), encoding='utf-8').read(); CLOCK = src.split("CLOCK = '''")[1].split("'''")[0]
out = sys.argv[1]; os.makedirs(out, exist_ok=True); errs = []
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-troop'), headless=True, viewport={'width': 960, 'height': 720}, device_scale_factor=1.6, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    c.add_init_script(CLOCK); g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)[:300]))
    g.goto(f"http://127.0.0.1:{os.environ.get('PORT', '8977')}/game/mech/zero/?mute&god&fps=0&" + os.environ.get('Q', 'ch=3'), wait_until='commit'); g.wait_for_function('window.__G&&window.__G.vm', timeout=80000); g.wait_for_timeout(5000)
    print(g.evaluate("""()=>{const G=__G;__hold();const e=G.enemies.find(e=>e.s&&!e.dead&&e.type!=='sniper');if(!e)return 'no enemy';window.__e=e;const P=G.player,s=e.s,y=P.yaw;
      for(const o of G.enemies)if(o!==e){o.s?.root&&(o.s.root.visible=false);o.s?.weapon&&(o.s.weapon.visible=false);o.update=()=>{}}
      const f=[Math.sin(y),Math.cos(y)];window.__spot=(d,r)=>[P.pos.x+f[0]*d-f[1]*r,P.pos.z+f[1]*d+f[0]*r];
      window.__s=s;window.__set=(d,r,face)=>{const[x,z]=__spot(d,r);s.pos.set(x,P.pos.y,z);s.bodyYaw=s.aimYaw=y+face};
      window.__fn=()=>{};e.update=(dt)=>{__fn(dt);s.update(dt)};for(const k of Object.keys(G.vm)){const o=G.vm[k];o?.isObject3D&&o.type!=='Scene'&&(o.scale.setScalar(1e-4))};for(const o of G.vm.scene?.children||[])o.isLight||o.layers.disableAll(),o.traverse(m=>m.isMesh&&m.layers.disableAll());return e.type}"""))
    g.add_style_tag(content='#hud,.screen,#title,#lesson,.hud{visibility:hidden!important}')
    step = lambda dt: g.evaluate('([n,d])=>{for(let i=0;i<n;i++)__step(d)}', [max(1, round(dt * 60)), dt / max(1, round(dt * 60))])
    grab = lambda: Image.open(io.BytesIO(g.screenshot(type='jpeg', quality=90))).convert('RGB').crop((int(960 * .8 - 320), 380, int(960 * .8 + 320), 1084))
    def sheet(name, fn, times, settle=.6):
        if len(sys.argv) > 2 and name not in sys.argv[2:]: return
        g.evaluate(fn); step(settle); g.evaluate('()=>window.__go&&(__go(),window.__go=null)'); t = 0; ims = []
        for x in times: step(x - t); t = x; im = grab(); ims.append((im.crop((100, 100, 500, 540)) if os.environ.get('NEAR') else im).resize((400, 440), Image.LANCZOS))
        s = Image.new('RGB', (400 * 6, 440 * -(-len(ims) // 6)))
        for i, im in enumerate(ims): s.paste(im, (i % 6 * 400, i // 6 * 440))
        s.save(f'{out}/{name}.jpg', quality=88); print(name, flush=True)
    T = lambda a, b, n: [a + (b - a) * i / (n - 1) for i in range(n)]
    run = "()=>{__set(3.4,-1.3,-Math.PI/2);__s.mode='%s';let t=0;__fn=(dt)=>{t+=dt;const v=t<.62?%s:0;const a=__s.aimYaw;__s.vel.set(Math.sin(a)*v,0,Math.cos(a)*v);__s.pos.addScaledVector(__s.vel,dt)}}"
    sheet('跑停', run % ('run', '3.6'), T(.05, 1.4, 12), .1)
    sheet('開火', "()=>{__set(2.6,0,Math.PI+.5);__s.vel.set(0,0,0);__s.mode='aim';let t=0;__fn=(dt)=>{t+=dt;if(t>.9&&t%.12<dt)__s.recoil=1}}", T(.3, 1, 6), .5)
    sheet('換彈', "()=>{__set(2.6,0,Math.PI+.6);__s.mode='aim';__fn=()=>{};window.__go=()=>{__s.reloadT=0}}", T(.08, 1.7, 12))
    sheet('擦過', "()=>{__set(2.6,0,Math.PI+.4);window.__go=()=>__s.flinch?.(__s.vel.clone().set(Math.sin(__G.player.yaw),0,Math.cos(__G.player.yaw)))}", T(.05, .8, 6))
    sheet('中彈', "()=>{__set(2.6,0,Math.PI+.4);window.__go=()=>__s.impact(__s.vel.clone().set(Math.sin(__G.player.yaw),0,Math.cos(__G.player.yaw)),1)}", T(.05, .8, 6))
    sheet('倒地', "()=>{__set(3,0,Math.PI+.4);window.__go=()=>__s.die(__s.vel.clone().set(Math.sin(__G.player.yaw),0,Math.cos(__G.player.yaw)),1,'chest',__G.solid)}", T(.08, 1.7, 12))
    print(errs[:4]); c.close()
