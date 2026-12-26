# 不帶座艙與 HUD 的近拍： close.py 輸出 關卡 "名=x,y,z,lx,ly,lz" ...
import sys,os,tempfile
from playwright.sync_api import sync_playwright
out,st=sys.argv[1],sys.argv[2]; os.makedirs(out,exist_ok=True); errs=[]
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),'mech-shot-8977-0'),headless=True,viewport={'width':1600,'height':900},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
    c.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()'); c.add_init_script("try{localStorage.setItem('mech.cockpit','open')}catch{}"); g=c.new_page(); g.on('pageerror',lambda e: errs.append(str(e)[:200])); g.on('console',lambda m: errs.append(m.text[:300]) if m.type=='error' and 'ERR_FAILED' not in m.text and 'ground' not in m.text else None)
    g.route('**/ground-sortie.mjs*',lambda r: r.abort()); g.goto('http://127.0.0.1:8977/game/mech/?mute&nobrief&all'); g.wait_for_function('window.__game',timeout=60000); g.evaluate(f'__game.launch({st})'); g.wait_for_timeout(6500)
    g.evaluate('''()=>{const G=__game,P=G.post,r=(P.render||P.draw).bind(P),k=P.render?'render':'draw';G.cam0=null;P[k]=(...a)=>{const q=window.__cam;if(q){const c=G.camera;c.position.set(q[0],q[1],q[2]);c.lookAt(q[3],q[4],q[5]);c.updateMatrixWorld(true);G.cockpit.root.visible=false;G.hero&&(G.hero.root.visible=false)}return r(...a)};for(const e of document.querySelectorAll('body *'))if(!(e.tagName==='CANVAS'&&e===G.world.renderer.domElement)&&!e.contains(G.world.renderer.domElement))e.style.visibility='hidden'}''')
    for a in sys.argv[3:]:
        n,v=a.split('='); v=[float(x) for x in v.split(',')]; g.evaluate(f'(()=>{{const P=__game.player;P.pos.set({v[0]},0,{v[2]});P.ap=P.apMax;window.__cam={v}}})()'); g.wait_for_timeout(1300); g.screenshot(path=f'{out}/{n}.png',timeout=60000)
    if os.environ.get('DUMP'):
        import base64
        for n,d in g.evaluate('''()=>{const o={};__game.world.scene.traverse(m=>{const t=m.material?.map;if(t&&/^(road|shop)-signs$/.test(t.name)&&!o[t.name])o[t.name]=t.image.toDataURL('image/jpeg',.85)});return o}''').items(): open(f'{out}/_{n}.jpg','wb').write(base64.b64decode(d.split(',')[1]))
    print('errs',errs[:4]); c.close()
