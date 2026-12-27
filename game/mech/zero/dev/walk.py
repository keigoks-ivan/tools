"""每個任務步驟之間走不走得通（0.4 m 格子、半徑 0.3 m 的人），有沒有「路線旁的掩體」各算一次；加掩體後才斷的會列出來。
用法：python zero/dev/walk.py [埠]；要先開 dev/realism/serve.py。只比同一層的路段，鎖著的門兩邊都會算斷。"""
import sys, os, re, tempfile
from playwright.sync_api import sync_playwright
port = sys.argv[1] if len(sys.argv) > 1 else '8977'
JS = r"""async()=>{const T=await import('three'),S=__solid,G=__G,V=(x,y,z)=>new T.Vector3(x,y,z),bad=[];let n=0;const done=new Set();
 const leg=(id,a,b)=>{const ya=a[2]??0,yb=b[2]??0;if(Math.abs(ya-yb)>.3||Math.hypot(a[0]-b[0],a[1]-b[1])<.8)return;const key=a+'>'+b;if(done.has(key))return;done.add(key);n++;
  const s=.4,m=8,x0=Math.min(a[0],b[0])-m,z0=Math.min(a[1],b[1])-m,w=Math.ceil((Math.abs(a[0]-b[0])+2*m)/s),h=Math.ceil((Math.abs(a[1]-b[1])+2*m)/s),seen=new Uint8Array(w*h),ix=q=>Math.round((q[1]-z0)/s)*w+Math.round((q[0]-x0)/s),free=i=>!S.pushOut(V(x0+(i%w)*s,ya,z0+((i/w)|0)*s),.3,ya,ya+1.7,.45),g=ix(b),gx=g%w,gy=(g/w)|0;
  const Q=[ix(a)];seen[Q[0]]=1;for(let k=0;k<Q.length;k++){const X=Q[k]%w,Y=(Q[k]/w)|0;if(Math.abs(X-gx)<=2&&Math.abs(Y-gy)<=2)return;for(const[u,v]of[[1,0],[-1,0],[0,1],[0,-1]]){const xx=X+u,yy=Y+v,j=yy*w+xx;if(xx<0||yy<0||xx>=w||yy>=h||seen[j])continue;seen[j]=1;if(free(j))Q.push(j)}}
  bad.push(id+' '+a.map(v=>+v.toFixed(1))+' → '+b.map(v=>+v.toFixed(1)))};
 const keep=G.journeyState.breach;let prev=null;
 for(const E of __S.ENCOUNTERS){for(const k of['route','nextRoute']){const R=E[k]||[];for(let i=1;i<R.length;i++)leg(E.id+'.'+k,R[i-1],R[i])}
  for(const br of E.operation?['factory','arcade','vehicle','street']:[]){G.journeyState.breach=br;let st=[];try{st=E.operation.steps(G)}catch{continue}let p=prev;for(const q of st){for(const v of[...(q.via||[]),q.at]){if(p)leg(E.id+'('+br+')',p,v);p=v}for(const f of Object.values(q.fork||{}))for(let i=1;i<f.length;i++)leg(E.id+'.fork',f[i-1],f[i])}}
  prev=E.guide||null}
 G.journeyState.breach=keep;return{n,bad}}"""
with sync_playwright() as pw:
    c = pw.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), f'mech-shot-{port}-0'), headless=True, viewport={'width': 320, 'height': 200}, args=['--use-angle=d3d11' if os.name == 'nt' else '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    out = []
    for bare in (True, False):
        g = c.new_page()
        if bare:
            def strip(r):
                t = r.fetch().text(); u = re.sub(r"\]\) P\.sandbags\(x, z, len, ry, 5\);|\]\) P\.crate\(x, z, 1\.1, ry\);", '])0;', t); assert u.count('])0;') == 2, '找不到掩體那段'; r.fulfill(body=u, content_type='text/javascript')
            g.route('**/zero/map.js*', strip)
        g.goto(f'http://127.0.0.1:{port}/game/mech/zero/?mute&god&fps=0&ch=2', wait_until='commit'); g.wait_for_function('window.__G&&__G.playing&&window.__solid', timeout=50000)
        r = g.evaluate(JS); out.append(r); g.close()
    c.close()
new = [b for b in out[1]['bad'] if b not in out[0]['bad']]
sys.stdout.reconfigure(encoding='utf-8'); print(f"路段 {out[1]['n']}；沒掩體時斷 {len(out[0]['bad'])}、有掩體時斷 {len(out[1]['bad'])}；掩體造成的：{new or '無'}"); print('原本就斷（鎖門、要開車或爬高的）：', out[0]['bad'][:12])
