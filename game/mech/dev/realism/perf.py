# 每格 draw call／三角形（攔 WebGL，新舊兩版用同一種量法）：perf.py 埠...
import sys, os, tempfile, json
from playwright.sync_api import sync_playwright
HOOK='''Element.prototype.requestPointerLock=()=>Promise.resolve();(()=>{const W={c:0,t:0,f:[]};window.__W=W;const P=WebGL2RenderingContext.prototype;
 const tri=(m,n)=>m===4?n/3:m===5||m===6?n-2:0;
 for(const [k,f] of [['drawElements',(a)=>tri(a[0],a[1])],['drawArrays',(a)=>tri(a[0],a[2])],['drawElementsInstanced',(a)=>tri(a[0],a[1])*a[4]],['drawArraysInstanced',(a)=>tri(a[0],a[2])*a[3]]]){const o=P[k];P[k]=function(...a){W.c++;W.t+=f(a);return o.apply(this,a);};}
 const loop=()=>{if(W.c)W.f.push([W.c,W.t]);W.c=W.t=0;requestAnimationFrame(loop)};requestAnimationFrame(loop)})()'''
PAGES=[('z%d'%i,'zero/?mute&ch=%d&god'%i,None) for i in [int(v) for v in os.environ.get('CH','').split(',') if v]]+([('l1','lastline/?mute&ch=1&god',None)] if os.environ.get('LL') else [])+[('m%d'%i,'?mute&nobrief&all',i) for i in [int(v) for v in os.environ.get('ST','').split(',') if v]]
R={}
for port in sys.argv[1:]:
    for n,u,st in PAGES:
        with sync_playwright() as p:
            c=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),f'mech-shot-{port}-0'),headless=True,viewport={'width':1600,'height':900},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
            c.add_init_script(HOOK); c.add_init_script("try{localStorage.setItem('mech.cockpit','open')}catch{}"); g=c.new_page()
            try:
                g.goto(f'http://127.0.0.1:{port}/game/mech/{u}'); g.wait_for_function('window.__G||window.__game',timeout=80000)
                if st: g.wait_for_timeout(500); g.evaluate(f'__game.launch({st})')
                g.wait_for_timeout(8000); g.evaluate('__W.f.length=0'); g.wait_for_timeout(1500)
                r=g.evaluate('(()=>{const f=__W.f.slice().sort((a,b)=>a[0]-b[0]);const m=f[f.length>>1]||[0,0],t=f.map(x=>x[1]).sort((a,b)=>a-b);return [m[0],Math.round((t[t.length>>1]||0)/1e4)/100,f.length]})()'); R[(port,n)]=r; print(port,n,r,flush=True)
            except Exception as e: print(port,n,'FAIL',str(e)[:120],flush=True)
            c.close()
if len(sys.argv)>2:
    a,b=sys.argv[1:3]
    for n,*_ in PAGES:
        if (a,n) in R and (b,n) in R: x,y=R[(a,n)],R[(b,n)]; print(n,f'calls {y[0]}->{x[0]} ({x[0]/max(1,y[0])-1:+.0%})  Mtri {y[1]}->{x[1]} ({x[1]/max(.01,y[1])-1:+.0%})',flush=True)
