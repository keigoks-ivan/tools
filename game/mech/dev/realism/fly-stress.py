# fly-stress.py [關卡,關卡…]：在真的地圖裡加速模擬亂飛（每關 5 分鐘飛行），查穿牆、入地、出界與卡住
import sys, os, tempfile
from playwright.sync_api import sync_playwright
L=[int(v) for v in (sys.argv[1] if len(sys.argv)>1 else '1,2,3,4,5,6,7,8,9,10').split(',')]; port=os.environ.get('PORT','8977'); errs=[]
SIM='''(n)=>{const G=__game,P=G.player,W=G.world,B=W.bounds||{x0:-700,x1:700,z0:-700,z1:700},H=P.hooks;P.hooks={};let seed=n*7919+1;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const S=W.stomp;W.stomp=()=>{};const o={inside:0,under:0,out:0,stuck:0,top:0,lands:0,skip:0,ex:[]};const pts=G.combat.enc.E.pts;const dts=[1/60,1/30,1/20];let inp={},left=0,still=0,dt=1/60,was=new Set();
 for(let t=0;t<300;t+=dt){if(left<=0){left=.4+R()*2.5;dt=dts[Math.floor(R()*3)];inp={mx:R()<.25?R()*2-1:0,my:1,lookX:R()<.5?(R()-.5)*.05:0,lookY:0,boost:R()<.85,hover:R()<.18,descend:R()<.3,qb:false};if(R()<.12){const p=pts[Math.floor(R()*pts.length)];P.pos.set(p.x,W.height(p.x,p.z)+8+R()*40,p.z);P.vel.set(0,0,0);P.yaw=R()*6.28;was=new Set()}}
  left-=dt;P.en=100;P.overheat=0;P.lockMove=0;if(!P.flying){P.flying=true;P.grounded=false;P.airT=2;P.flightAltitude=P.pos.y+=.6}
  const x0=P.pos.x,z0=P.pos.z;P.update(dt,{...inp,qb:R()<.01});o.top=Math.max(o.top,P.speed);if(P.grounded)o.lands++;
  if(P.pos.x<B.x0-.1||P.pos.x>B.x1+.1||P.pos.z<B.z0-.1||P.pos.z>B.z1+.1)if(!W.kitano||W.battlefield!=='city')o.out++;
  const g=W.height(P.pos.x,P.pos.z);if(P.pos.y<g-.6&&W.battlefield!=='bayside'){o.under++;if(o.ex.length<4)o.ex.push(['under',...P.pos.toArray().map(Math.round),+g.toFixed(1)])}
  const inn=new Set();for(const b of W.nearBoxes(P.pos.x,P.pos.z,1,[]))if(b.top>P.pos.y+2&&!(b.bottom!==undefined&&P.pos.y+18<b.bottom)&&P.pos.x>b.x0+.2&&P.pos.x<b.x1-.2&&P.pos.z>b.z0+.2&&P.pos.z<b.z1-.2){inn.add(b);if(!was.has(b)){o.inside++;if(o.ex.length<6)o.ex.push(['in',...P.pos.toArray().map(Math.round),[b.x0,b.x1,b.z0,b.z1,b.bottom??0,b.top].map(Math.round)])}}was=inn;
  still=Math.hypot(P.pos.x-x0,P.pos.z-z0)<.02?still+dt:0;if(still>4){o.stuck++;still=0}}
 P.hooks=H;W.stomp=S;o.top=Math.round(o.top);return o}'''
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),f'mech-shot-{port}-0'),headless=True,viewport={'width':640,'height':360},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
    c.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()"); g=c.new_page(); g.on('pageerror',lambda e: errs.append(str(e)[:300]))
    g.goto(f'http://127.0.0.1:{port}/game/mech/?mute&nobrief&all'); g.wait_for_function('window.__game',timeout=60000)
    for n in L:
        g.evaluate(f'__game.launch({n})'); g.wait_for_timeout(2200); print(n,g.evaluate(SIM,n),flush=True)
    print('errs',errs[:3]); c.close()
