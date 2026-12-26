# 走道淨空： lane.py 關卡... ：每一段路線上找擋住 4.4 公尺寬機體的碰撞盒與太陡的地面
import sys,os,tempfile
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),'mech-shot-8977-0'),headless=True,viewport={'width':1280,'height':720},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
    c.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()'); g=c.new_page(); g.on('pageerror',lambda e: print('ERR',str(e)[:300]))
    g.goto('http://127.0.0.1:8977/game/mech/?mute&nobrief&all'); g.wait_for_function('window.__game',timeout=60000)
    for st in sys.argv[1:]:
        g.evaluate(f'__game.launch({st})'); g.wait_for_timeout(2500)
        r=g.evaluate('''()=>{const G=__game,W=G.world,E=G.combat.enc||G.combat.encounter,P=E.E.pts,out=[];let last='';
          for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/3);for(let j=0;j<=n;j++){const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n,y=W.height(x,z);
            for(const q of W.nearBoxes(x,z,7,[]))if(q.top>y+3&&!(q.bottom>y+14)&&x>q.x0-4.4&&x<q.x1+4.4&&z>q.z0-4.4&&z<q.z1+4.4){const k=[q.x0,q.x1,q.z0,q.z1,q.top].map(v=>Math.round(v)).join(',');if(k!==last)out.push(['seg'+i,Math.round(x),Math.round(z),'y'+y.toFixed(1),k,Object.keys(q).slice(4).join('/')]);last=k}}}
          return [E.E.len|0,W.bounds,out.slice(0,14)]}'''); print(st,r,flush=True)
    c.close()
