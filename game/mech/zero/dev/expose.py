"""每一段開始時，玩家看得到（也會被看到）幾個敵人、最近的多遠、幾公尺內有能躲的地方。
用法：python zero/dev/expose.py [埠] [lastline|zero]；要先開 dev/realism/serve.py。"""
import sys, os, tempfile; sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
port = sys.argv[1] if len(sys.argv) > 1 else '8977'; game = sys.argv[2] if len(sys.argv) > 2 else 'zero'
JS = r'''()=>{
  const G=__G,S=__S,sol=__solid,M=__map,V=(x,y,z)=>G.player.pos.clone().set(x,y,z),out=[];
  const sees=(a,b)=>sol.sees(a,b);
  const test=(id,p,defs)=>{
    const eye=V(p.x,p.y+1.6,p.z), foes=defs.filter(d=>d.type!=='drone').map(d=>({t:d.type,h:V(d.x,(d.y||0)+1.6,d.z)})).map(f=>({...f,d:f.h.distanceTo(eye)}));
    const vis=foes.filter(f=>f.d<60&&sees(f.h,eye));
    let cover=null;
    for(let r=1;r<=14&&cover===null;r+=1)for(let i=0;i<24;i++){const a=i/24*6.283,q=V(p.x+Math.sin(a)*r,p.y+1.05,p.z+Math.cos(a)*r);if(!sees(eye,q))continue;if(vis.every(f=>!sees(f.h,q))){cover=r;break;}}
    out.push([id,foes.length,vis.length,vis.filter(f=>f.d<25).length,vis.length?+Math.min(...vis.map(f=>f.d)).toFixed(1):null,vis.length?cover:'-',[+p.x.toFixed(1),+p.y.toFixed(1),+p.z.toFixed(1)],vis.map(f=>f.t[0]+Math.round(f.d)).join(' ')]);
  };
  let prev=null,ch=0;
  for(const E of S.ENCOUNTERS){
    const same=S.ENCOUNTERS.filter(e=>e.ch===E.ch);
    let p; if(E.ch!==ch){const m=M.marks[S.CHAPTERS[E.ch-1].start];p=m.pos||m;ch=E.ch;test('▶'+E.ch,p,same.flatMap(e=>e.after?[]:e.enemies));}
    else p=V(prev[0],prev[2]||0,prev[1]);
    test(E.id+(E.after?'*':''),p,E.enemies);
    const near=S.ENCOUNTERS.filter(e=>e.ch===E.ch&&!e.after&&S.ENCOUNTERS.indexOf(e)>=S.ENCOUNTERS.indexOf(E)).flatMap(e=>e.enemies).concat(E.after?E.enemies:[]);
    let st=[];try{st=E.operation?E.operation.steps(G):[]}catch{}
    let k=0;for(const s of st){for(const q of [...(s.via||[]),s.at])test(E.id+'.'+k,V(q[0],q[2]||0,q[1]),near);k++;}
    prev=st.length&&st.at(-1).at||E.guide;
  }
  return out;
}'''
with sync_playwright() as pw:
    c = pw.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), f'mech-shot-{port}-0'), headless=True, viewport={'width': 640, 'height': 360}, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    g = c.new_page(); g.goto(f'http://127.0.0.1:{port}/game/mech/{game}/?mute&god&ch=1', wait_until='commit'); g.wait_for_function('window.__G&&window.__map&&window.__solid', timeout=60000); g.wait_for_timeout(1500)
    print('段落 敵 看得到 25m內 最近 掩體距離 位置')
    for r in g.evaluate(JS):
        if '.' not in r[0] or (r[3] >= 2 and (r[4] < 16 or r[5] is None or r[5] > 3)): print(*r)
    c.close()
