# play.py 關卡 [叉路0/1]：機器人沿路線走完整關（真的碰撞、真的伏兵），敵人活過 2.5 秒就打掉；記錄每區時間、卡住位置、封路
import sys, os, time, tempfile, json
from playwright.sync_api import sync_playwright
st=int(sys.argv[1]); fork=int(sys.argv[2]) if len(sys.argv)>2 else 0; port=os.environ.get('PORT','8977'); errs=[]; out=os.environ.get('OUT')
BOT='''(FORK)=>{const G=__game,L=window.__log=[];let stuck=0,last=null,sec=-1,t0=performance.now(),skip=0;const born=new Map();window.__done=false;
 const step=()=>{const C=G.combat,P=G.player,EN=C&&(C.enc||C.encounter);if(!EN){requestAnimationFrame(step);return}
  if(EN.training){EN.endTraining();}
  P.ap=P.apMax;P.en=100;C.dead=false;
  const now=performance.now()/1000;
  if(EN.sec!==sec||EN.state==='done'){L.push([EN.sec,EN.state,Math.round(P.pos.x),Math.round(P.pos.z),Math.round((performance.now()-t0)/1000)]);sec=EN.sec;window.__sec=sec;}
  if(EN.state==='done'||G.state==='result'){window.__done=true;return}
  for(const e of C.enemies.concat(C.vehicles?.list||[])){if(e.dead||e.frontFriendly||e.state==='dead')continue;if(!born.has(e))born.set(e,now);else if(now-born.get(e)>2.5){born.set(e,now);try{const a=e.pos.clone();a.y+=4;C.damageEnemy(e,4000,50,a,a.clone().set(0,0,1),false,false)}catch(x){L.push('dmg '+x.message)}}}
  for(const t of EN.tg||[])if(t.b&&t.b.st===0&&EN.state==='fight')G.world.hitBuilding(t.b.box?P.pos.clone().set(t.b.cx,8,t.b.z0-.1):P.pos,40,P.pos.clone().set(0,0,-1));
  if(EN.state==='move'){const g=EN.fork?EN.fork.gates[FORK]:EN.E.pts[EN.cur.at];
   // 沿路線往前 45 m 的點
   let s=EN.travel,pts=EN.E.pts,q=g;if(!EN.fork){const T=Math.min(s+30,EN.cur.s+4);for(let i=1;i<pts.length;i++)if(pts[i].s>=T){const a=pts[i-1],b=pts[i],f=(T-a.s)/(b.s-a.s);q={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f};break}}
   const dx=q.x-P.pos.x,dz=q.z-P.pos.z,d=Math.hypot(dx,dz)||1;P.yaw=Math.atan2(dx,dz);const v=Math.min(d,.85);P.pos.x+=dx/d*v;P.pos.z+=dz/d*v;
   if(last){const m=Math.hypot(P.pos.x-last[0],P.pos.z-last[1]);stuck=m<.25&&d>6?stuck+1:0;if(stuck===90)L.push(['STUCK',Math.round(P.pos.x),Math.round(P.pos.y),Math.round(P.pos.z),'->',Math.round(q.x),Math.round(q.z)])}
   last=[P.pos.x,P.pos.z];}
  requestAnimationFrame(step)};step()}'''
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),f'mech-shot-{port}-0'),headless=True,viewport={'width':1280,'height':720},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
    c.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    g=c.new_page(); g.on('console',lambda m: errs.append(m.text[:300]) if m.type=='error' else None); g.on('pageerror',lambda e: errs.append(str(e)[:200]+(e.stack or '')[:400]))
    g.goto(f'http://127.0.0.1:{port}/game/mech/?mute&nobrief&all'); g.wait_for_function('window.__game',timeout=80000); g.evaluate(f'__game.launch({st})'); g.wait_for_timeout(2500)
    g.evaluate(BOT,fork); t=time.time(); seen=-1; lim=float(os.environ.get('LIM','420'))
    while time.time()-t<lim:
        g.wait_for_timeout(2000)
        if out and g.evaluate('window.__sec')!=seen:
            seen=g.evaluate('window.__sec'); g.wait_for_timeout(2500); os.makedirs(out,exist_ok=True); g.screenshot(path=f'{out}/s{seen:02d}.png',timeout=60000)
        if g.evaluate('window.__done') or errs: break
    print('log',json.dumps(g.evaluate('__log'),ensure_ascii=False)); print('seals',g.evaluate('(()=>{const E=__game.combat?.enc||__game.combat?.encounter;return (E?.R?.seals||[]).map(s=>[s.sec,s.x,s.z,!!s.on])})()')); print('state',g.evaluate('[__game.state,__done]'),'errs',errs[:4]); c.close()
