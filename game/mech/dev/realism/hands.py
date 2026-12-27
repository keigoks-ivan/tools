# 前傳第一人稱連拍：python hands.py 輸出資料夾 [動作...]（不寫就全部）
#   動作：idle walk sprint fire reload ads swap jump grab nade；W=rifle|smg|pistol（逗號分隔）選武器；CROP=1 只留槍附近；Q=章節參數；同時跑兩份時用 N=0、N=1 分開
#   時間用虛擬時鐘一格一格推，同一個動作每次拍到的都是同一刻；每個動作拼成一張 <武器>_<動作>.jpg
import sys, os, io, tempfile
from PIL import Image
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
BASE = os.environ.get('BASE') or f"http://127.0.0.1:{os.environ.get('PORT', '8977')}"
# 動作＝(每格秒數, 格數, 欄數, 給 vm／玩家的指令)；fire＝哪些秒數按下扳機
ACT = {
    'idle': (.4, 2, 2, {}), 'walk': (.09, 8, 4, {'my': 1}), 'sprint': (.08, 8, 4, {'my': 1, 'sprint': True}),
    'fire': (1 / 60, 12, 4, {'fire': .05}), 'ads': (.05, 8, 4, {'ads': True}), 'reload': (0, 20, 5, {'reload': True}),
    'swap': (.05, 12, 4, {'swap': True}), 'jump': (.1, 12, 4, {'jump': True}), 'grab': (.07, 8, 4, {'grab': True}), 'nade': (.05, 12, 4, {'nade': True}),
}
CLOCK = '''(()=>{const now=performance.now.bind(performance),raf=requestAnimationFrame.bind(window);let hold=false,t=0,q=[];
performance.now=()=>hold?t:now();window.requestAnimationFrame=f=>hold?(q.push(f),1):raf(x=>hold?q.push(f):f(performance.now()));
window.__hold=()=>{t=now();hold=true};window.__step=(dt)=>{t+=dt*1000;const a=q;q=[];for(const f of a)f(t)};
Element.prototype.requestPointerLock=()=>Promise.resolve()})()'''
errs = []
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-hands-' + os.environ.get('N', '0')), headless=True, viewport={'width': 1600, 'height': 900},
        args=['--use-angle=' + os.environ.get('ANGLE', 'd3d11' if os.name == 'nt' else 'metal'), '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    c.add_init_script(CLOCK); g = c.new_page()
    g.on('pageerror', lambda e: errs.append(str(e)[:300])); g.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' else None)
    g.goto(BASE + '/game/mech/zero/?mute&god&fps=0&' + os.environ.get('Q', 'ch=3'), wait_until='commit'); g.wait_for_function('window.__G&&window.__G.playing!==undefined&&window.__G.vm', timeout=90000)
    g.wait_for_timeout(int(float(os.environ.get('WAIT', '9')) * 1000))
    g.evaluate('''()=>{const G=__G,vm=G.vm;__hold();for(const e of G.enemies)e.dead||(e.pos.y-=200);
      for(const s of ['#title','#hud','.screen'])document.querySelectorAll(s).forEach(e=>e.style.visibility='hidden');
      window.__c={};const u=vm.update.bind(vm);vm.update=(dt,k,p,l)=>u(dt,{...k,...__c},p,l);window.__home=[G.player.pos.clone(),G.player.yaw]}''')
    def step(n, dt=1 / 60): g.evaluate('([n,d])=>{for(let i=0;i<n;i++)__step(d)}', [n, dt])
    def shot():
        im = Image.open(io.BytesIO(g.screenshot(type='jpeg', quality=92))).convert('RGB')
        return im.crop((500, 300, 1500, 900)) if os.environ.get('CROP') else im
    for w in os.environ.get('W', 'rifle,smg,pistol').split(','):
        for name in sys.argv[2:] or list(ACT):
            dt, n, cols, a = ACT[name]
            g.evaluate('''w=>{const G=__G,vm=G.vm;__botCtl={};__c={swapTo:w};G.player.reset(__home[0],__home[1])}''', w)
            for _ in range(40):
                step(1)
                if g.evaluate('w=>__G.vm.cur===w', w): break
            else: print('換不到', w)
            g.evaluate('()=>{__c={};__G.vm.refill()}'); step(70)
            g.evaluate('''a=>{const vm=__G.vm;__botCtl={mx:0,my:a.my||0,sprint:!!a.sprint,ads:!!a.ads,jump:!!a.jump};__c={ads:!!a.ads,swap:!!a.swap,interact:!!a.grab};if(a.reload)vm.ammo[vm.cur]=1,__c.reload=true;if(a.nade)vm.throwNade()}''', a)
            if a.get('my'): step(50)
            if name == 'reload': dt = g.evaluate('__G.vm.W.reload') * 1.05 / n
            ims = []; t = 0
            for i in range(n):
                if 'fire' in a and i == 1: g.evaluate('()=>{__c={fire:true}}')
                k = max(1, round(dt * 60)); step(k, dt / k); t += dt
                if i == 1 or name in ('reload', 'swap', 'jump'): g.evaluate("()=>{const {ads,interact}=__c;__c={ads,interact};__botCtl.jump=false}")
                ims.append(shot())
            W, H = ims[0].size; tw = 2000 // cols; th = tw * H // W
            sheet = Image.new('RGB', (tw * cols, th * -(-n // cols)))
            for i, im in enumerate(ims): sheet.paste(im.resize((tw, th), Image.LANCZOS), (i % cols * tw, i // cols * th))
            sheet.save(f'{out}/{w}_{name}.jpg', quality=88); print(w, name, flush=True)
            if os.environ.get('FULL'): ims[int(os.environ['FULL'])].save(f'{out}/{w}_{name}_full.jpg', quality=93)
    print('errors', list(dict.fromkeys(errs))[:5]); c.close()
