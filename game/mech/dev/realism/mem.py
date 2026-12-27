"""記憶體花在哪：各行程用量（載入尖峰、穩定後）、貼圖清單、幾何、繪圖緩衝。
用法：python dev/realism/mem.py zero|mech [額外參數] ；埠用 PORT（預設 8977）；TOP=列幾張貼圖。一次只跑一頁。"""
import sys, os, time, tempfile, threading, collections, subprocess
from playwright.sync_api import sync_playwright
which = sys.argv[1]; extra = sys.argv[2] if len(sys.argv) > 2 else ''; port = os.environ.get('PORT', '8977'); TOP = int(os.environ.get('TOP', '30'))
prof = os.path.join(tempfile.gettempdir(), 'mech-mem-' + which); sys.stdout.reconfigure(encoding='utf-8')
peak = collections.Counter(); fine = []; now = {}; stop = False; curve = []; T0 = time.time()
def watch():
    # Windows 才有各行程用量：一個常駐的 PowerShell 每 0.3 秒報一次，用 profile 目錄認出這一頁的瀏覽器
    if os.name != 'nt': return
    ps = "$k=@{};while(Get-Process -Id " + str(os.getpid()) + " -EA SilentlyContinue){$j=@(Get-CimInstance Win32_Process -Filter \"Name like '%chrom%' or Name like '%headless%'\"|?{$_.CommandLine -like '*" + os.path.basename(prof) + "*' -or $k.ContainsKey([int]$_.ParentProcessId)});foreach($x in $j){$t='browser';if($x.CommandLine -match '--type=(\\S+)'){$t=$Matches[1]};$k[[int]$x.ProcessId]=$t};for($i=0;$i -lt 5;$i++){$o='';foreach($q in Get-Process -Id @($k.Keys) -EA SilentlyContinue){$o+=$k[$q.Id]+'='+[int]($q.PrivateMemorySize64/1MB)+' '};$o;[Console]::Out.Flush();Start-Sleep -m 150}}"
    q = subprocess.Popen(['powershell', '-NoProfile', '-Command', ps], stdout=subprocess.PIPE, text=True)
    for line in q.stdout:
        if stop: break
        c = collections.Counter()
        for x in line.split(): k, v = x.rsplit('=', 1); c[k] += int(v)
        if not c: continue
        c['合計'] = sum(c.values()); now.clear(); now.update(c)
        fine.append((time.time(), c['gpu-process'], c['renderer']))
        for k, v in c.items(): peak[k] = max(peak[k], v)
        while time.time() - T0 > len(curve): curve.append(round(c['合計'] / 1000, 1))
    q.kill()
INIT = r"""(()=>{const P=WebGL2RenderingContext.prototype,S=window.__gl={tex:new Map(),buf:new Map(),rb:0,cur:new Map(),up:0,log:[],tot:0,t0:Date.now()};const LOG=(k,n)=>{S.tot+=n;S.log.push([Date.now()/1000,k,n])};let id=0;
 const bpp={33321:1,33323:2,32856:4,35907:4,34842:8,34836:16,36012:4,33190:4,33189:2,35898:4,33326:4,33325:2,33327:4,33328:8,35056:4,36013:8,33778:.5,33779:1,36492:1,36493:1,33777:.5,33776:.5,35916:.5,35917:.5,35918:1,35919:1};
 let ab=null;const bt=P.bindTexture;P.bindTexture=function(t,x){S.cur.set(t,x);return bt.call(this,t,x)};
 const ts=P.texStorage2D;P.texStorage2D=function(t,l,f,w,h){const x=S.cur.get(t),n=(bpp[f]??4)*w*h*(l>1?1.333:1)*(t===34067?6:1);S.tex.set(x,{w,h,f,l,n});LOG('t',n);return ts.call(this,t,l,f,w,h)};
 const tu=P.texSubImage2D;P.texSubImage2D=function(...a){const i=a[a.length-1];if(i?.stand)S.blur=(S.blur||0)+1;const m=S.tex.get(S.cur.get(a[0]));if(m&&!m.src&&i){m.src=(i.currentSrc||i.src||'').split('/').slice(-2).join('/')||i.constructor.name;m.at=performance.now()/1000|0}return tu.apply(this,a)};
 const t3=P.texStorage3D;P.texStorage3D=function(t,l,f,w,h,d){S.tex.set(S.cur.get(t),{w,h,d,f,l,n:(bpp[f]??4)*w*h*d*(l>1?1.333:1)});return t3.call(this,t,l,f,w,h,d)};
 const ti=P.texImage2D;P.texImage2D=function(...a){const x=S.cur.get(a[0]);if(a.length>=9){S.tex.set(x,{w:a[3],h:a[4],f:a[2],l:1,n:(bpp[a[2]]??4)*a[3]*a[4]})}return ti.apply(this,a)};
 const tc=P.compressedTexSubImage2D;const dt=P.deleteTexture;P.deleteTexture=function(x){S.tex.delete(x);return dt.call(this,x)};
 const rs=P.renderbufferStorageMultisample;P.renderbufferStorageMultisample=function(t,s,f,w,h){S.rb+=(bpp[f]??4)*w*h*Math.max(1,s);return rs.call(this,t,s,f,w,h)};
 const bb=P.bindBuffer;const cb=new Map();P.bindBuffer=function(t,b){cb.set(t,b);return bb.call(this,t,b)};const bd=P.bufferData;P.bufferData=function(t,d,...r){{const n=typeof d==='number'?d:d?.byteLength||0;S.buf.set(cb.get(t),n);LOG('b',n)}return bd.call(this,t,d,...r)};const db=P.deleteBuffer;P.deleteBuffer=function(b){S.buf.delete(b);return db.call(this,b)};
 S.prog=[];const lp=P.linkProgram;P.linkProgram=function(x){S.prog.push(performance.now()/1000|0);LOG('p',0);return lp.call(this,x)};const cib=window.createImageBitmap;S.ib=[];window.createImageBitmap=async function(...a){const b=await cib.apply(this,a);S.ib.push(new WeakRef(b));return b};})()"""
LIST = r"""()=>{const S=__gl,R=window.__renderer||__game?.world?.renderer||__G.renderer,sc=window.__scene||__game?.world?.scene,out=[],seen=new Set();const add=(t,n)=>{if(!t||!t.isTexture||seen.has(t))return;seen.add(t);const g=R.properties.get(t).__webglTexture,m=g&&S.tex.get(g),i=t.image||{};if(g)S.seen.add(g);out.push([Math.round((m?.n||0)/1e5)/10,m?.w||i.width||0,m?.h||i.height||0,m?.d||1,m?.f||0,(t.name||(i.currentSrc||i.src||'').split('/').slice(-2).join('/')||t.source?.data?.constructor?.name||'?').slice(0,60),n.slice(0,34),i.constructor?.name||'',i.data?.byteLength?Math.round(i.data.byteLength/1e5)/10:0,t.source?.uuid.slice(0,4)])};S.seen=new Set();
 const roots=[sc,window.__G?.vm?.scene,window.__game?.cockpit?.scene].filter(Boolean),geo=new Map();for(const r of roots)r.traverse(o=>{if(o.geometry){let n=0;for(const a of Object.values(o.geometry.attributes))n+=a.array?.byteLength||a.data?.array?.byteLength||0;n+=o.geometry.index?.array?.byteLength||0;geo.set(o.geometry,[n,o.name||o.type,o.material?.name||''])}for(const m of [].concat(o.material||[])){for(const k in m)if(m[k]?.isTexture)add(m[k],(m.name||o.name||'')+'.'+k);for(const u of Object.values(m.uniforms||m.userData?.uniforms||{}))add(u?.value,(m.name||o.name||'')+'.u')}});add(sc?.environment,'env');add(sc?.background,'bg');
 const other=[...S.tex].filter(([g])=>!S.seen.has(g)).map(([,m])=>[Math.round(m.n/1e5)/10,m.w,m.h,m.d||1,m.f,m.src,m.at]).sort((a,b)=>b[0]-a[0]);let ib=0,ic=0;for(const w of S.ib){const b=w.deref();if(b&&b.width){ib+=b.width*b.height*4;ic++}}
 return{blur:S.blur||0,log:S.log,prog:S.prog,gl:[...S.tex.values()].reduce((a,m)=>a+m.n,0)/1e6,nt:S.tex.size,buf:[...S.buf.values()].reduce((a,b)=>a+b,0)/1e6,rb:S.rb/1e6,ib:ib/1e6,ic,geo:[...geo.values()].reduce((a,g)=>a+g[0],0)/1e6,gl_:[...geo.values()].sort((a,b)=>b[0]-a[0]).slice(0,12).map(g=>[Math.round(g[0]/1e5)/10,g[1],g[2]]),tex:out.sort((a,b)=>b[0]-a[0]),other}}"""
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(prof, headless=True, viewport={'width': 1600, 'height': 900}, args=['--use-angle=d3d11' if os.name == 'nt' else '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    c.add_init_script(INIT); c.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()"); g = c.new_page(); th = threading.Thread(target=watch, daemon=True); th.start()
    base = os.environ.get('BASE', f'http://127.0.0.1:{port}/game/mech/')
    g.goto(base + ('zero/?god&fps=30&ch=1' if which == 'zero' else '?nobrief&all&god&fps=30') + extra, wait_until='commit'); g.wait_for_function('window.__G||window.__game', timeout=45000); print('進遊戲', round(time.time() - T0, 1), '秒')
    if which == 'mech': g.evaluate('__game.launch(1)')
    marks = []; mark = lambda n: marks.append((n, round(time.time() - T0), dict(now).get('合計'), dict(now).get('gpu-process'), dict(now).get('renderer')))
    for k in range(int(os.environ.get('SEC', '9')) // 3): g.wait_for_timeout(3000); mark('等 %d 秒' % (3 * k + 3))
    # EXP＝一個檔，用 --- 隔開幾段頁面程式：逐段執行，看各省多少
    for i, x in enumerate(open(os.environ['EXP'], encoding='utf-8').read().split('---') if os.environ.get('EXP') else []): v = g.evaluate(x); g.wait_for_timeout(3500); mark(f'實驗{i + 1} {v}')
    s = c.new_cdp_session(g); steady = dict(now); r = g.evaluate(LIST); mark('清單'); s.send('HeapProfiler.enable'); s.send('HeapProfiler.collectGarbage'); h = s.send('Runtime.getHeapUsage'); mark('回收後'); stop = True; g.evaluate('0'); c.close()
print('尖峰 MB', {k: round(v) for k, v in peak.items()}); print('穩定 MB', {k: round(v) for k, v in steady.items()}); print('曲線 GB', curve)
print('時間點（秒、合計、GPU、頁面）', *marks, sep='\n  '); print('JS 堆', {k: round(v / 1e6) for k, v in h.items()}); print(f"貼圖 {r['gl']:.0f} MB／{r['nt']} 張；頂點緩衝 {r['buf']:.0f}；多重取樣緩衝 {r['rb']:.0f}；還留著的 ImageBitmap {r['ib']:.0f} MB／{r['ic']}；場景幾何（JS）{r['geo']:.0f}")
if os.environ.get('FINE'):
    print('秒 GPU 頁面｜已上傳貼圖 頂點 著色器數'); last = 0
    for t, a, b in fine:
        if t - last < .45: continue
        last = t; print(round(t - T0, 1), a, b, '｜', *[round(sum(x[2] for x in r['log'] if x[1] == k and x[0] <= t) / 1e6) for k in 'tb'], sum(1 for x in r['log'] if x[1] == 'p' and x[0] <= t))
print('用替身小圖上傳的次數（要是 0）', r['blur']); print('著色器', len(r['prog']), dict(collections.Counter(r['prog']))); print('大幾何', r['gl_']); print('不在材質上的貼圖', r['other'][:22])
for t in r['tex'][:TOP]: print(*t)
