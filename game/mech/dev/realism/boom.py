# 連拍爆炸與敵彈：python boom.py mech|zero 輸出資料夾 ；S=強度、ST=關卡、ONLY=1 只拍爆炸；時間用虛擬時鐘推，每張時刻固定
#   mech：前方 55 m 爆一發（S 預設 1.5），另拍敵彈從遠處飛來；zero：前方 9 m 爆一顆手榴彈，另拍敵兵槍口與光彈
import sys, os, io, tempfile
from PIL import Image
from playwright.sync_api import sync_playwright
who, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); sz = float(os.environ.get('S', '1.5' if who == 'mech' else '1'))
CLOCK = '''(()=>{const now=performance.now.bind(performance),raf=requestAnimationFrame.bind(window);let hold=false,t=0,q=[];
performance.now=()=>hold?t:now();window.requestAnimationFrame=f=>hold?(q.push(f),1):raf(x=>hold?q.push(f):f(performance.now()));
window.__hold=()=>{t=now();hold=true};window.__step=(dt)=>{t+=dt*1000;const a=q;q=[];for(const f of a)f(t)};Element.prototype.requestPointerLock=()=>Promise.resolve()})()'''
TB = [.017, .05, .1, .17, .27, .4, .6, .9, 1.3, 1.9, 2.8, 4.2]
errs = []
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-boom-' + who), headless=True, viewport={'width': 1280, 'height': 720}, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    c.add_init_script(CLOCK); g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)[:300]))
    base = f"http://127.0.0.1:{os.environ.get('PORT', '8977')}/game/mech/"
    if who == 'mech':
        g.route('**/ground-sortie.mjs*', lambda r: r.abort()); g.goto(base + '?mute&nobrief&all&god&fps=0', wait_until='commit'); g.wait_for_function('window.__game', timeout=80000)
        g.evaluate(f"__game.launch({os.environ.get('ST', '1')})"); g.wait_for_function("__game.state==='play'", timeout=40000); g.wait_for_timeout(1500)
        g.evaluate("()=>{const G=__game;__hold();for(const e of G.combat.enemies)e.pos&&(e.fireCd=1e9);const P=G.player,s=Math.sin(P.yaw),k=Math.cos(P.yaw);window.__at=(d,h,r=0)=>{const x=P.pos.x+s*d-k*r,z=P.pos.z+k*d+s*r;return P.pos.clone().set(x,G.world.height(x,z)+h,z)}}")
        boom = f"()=>{{const G=__game;G.combat.fx.explosion(__at(55,4),{sz})}}"
        shots = [("敵光束", "()=>{const F=__game.combat.fx,a=__at(120,11,14),b=__at(6,12,-5);F.beam(a,b,'enemy');F.muzzle(a,b.clone().sub(a).normalize(),'enemy')}"),
                 ("敵曳光", "()=>{const F=__game.combat.fx,a=__at(110,9,12),b=__at(5,12,-6);F.tracer?.(a,b)}")]
    else:
        g.goto(base + 'zero/?mute&god&fps=0&' + os.environ.get('Q', 'ch=3'), wait_until='commit'); g.wait_for_function('window.__G&&window.__G.vm', timeout=80000); g.wait_for_timeout(6000)
        g.evaluate("()=>{const G=__G;__hold();for(const e of G.enemies)e.dead||(e.pos.y-=200);for(const s of ['#title','.screen'])document.querySelectorAll(s).forEach(e=>e.style.visibility='hidden');const P=G.player,s=Math.sin(P.yaw),k=Math.cos(P.yaw);window.__at=(d,h,r=0)=>P.pos.clone().set(P.pos.x+s*d-k*r,P.pos.y+h,P.pos.z+k*d+s*r)}")
        boom = f"()=>{{__G.fx.explode(__at(6,.36),{sz})}}"
        shots = [("敵彈", "()=>{const G=__G,a=__at(14,1.4,1.5),b=__at(0,1.5,-.8),d=b.clone().sub(a).normalize();G.fx.muzzle(a,d,[3.6,.65,.16]);G.fx.bolts.push({p:a,dir:d,speed:55,dmg:0,len:1.5,w:.026,c:[3.6,.65,.16],life:2})}")]
    step = lambda dt: g.evaluate('([n,d])=>{for(let i=0;i<n;i++)__step(d)}', [max(1, round(dt * 60)), dt / max(1, round(dt * 60))])
    grab = lambda: Image.open(io.BytesIO(g.screenshot(type='jpeg', quality=92))).convert('RGB')
    def sheet(name, fn, times):
        g.evaluate(fn); t = 0; ims = []
        for x in times: step(x - t); t = x; ims.append(grab())
        s = Image.new('RGB', (2000, 375 * -(-len(ims) // 3)))
        for i, im in enumerate(ims): s.paste(im.resize((666, 375), Image.LANCZOS), (i % 3 * 667, i // 3 * 375))
        s.save(f'{out}/{who}_{name}.jpg', quality=88); print(name, flush=True)
    g.add_style_tag(content='#hud,.screen,#title,#lesson,.hud{visibility:hidden!important}')
    if os.environ.get('ONLY'): shots = []
    for _ in range(5): step(.017)
    for n, f in shots: sheet(n, f, [.017, .034, .067, .1, .15, .22]); step(.6)
    sheet('爆炸', boom, TB)
    print(errs[:4]); c.close()
