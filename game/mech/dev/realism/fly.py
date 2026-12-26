# fly.py 關卡 [輸出資料夾] [秒]：用真的按鍵起飛、按住衝刺沿路線飛，印出速度／高度／能量／每格時間，拍座艙與機體後方兩種視角
import sys, os, time, tempfile
from playwright.sync_api import sync_playwright
st=int(sys.argv[1]); out=sys.argv[2] if len(sys.argv)>2 else 'shots'; dur=float(sys.argv[3]) if len(sys.argv)>3 else 14; port=os.environ.get('PORT','8977'); errs=[]; os.makedirs(out,exist_ok=True)
STEER='''()=>{const G=__game,P=G.player;window.__f=[];let last=performance.now();const s=()=>{const now=performance.now();const E=G.combat?.enc;__f.push([now-last,P.speed,P.pos.y-G.world.height(P.pos.x,P.pos.z)]);last=now;
 if(E&&!window.__free){const pts=E.E.pts;let i=window.__i||0;while(i<pts.length-1&&Math.hypot(pts[i].x-P.pos.x,pts[i].z-P.pos.z)<150)i++;window.__i=i;const want=Math.atan2(pts[i].x-P.pos.x,pts[i].z-P.pos.z);let d=want-P.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));P.yaw+=Math.max(-.03,Math.min(.03,d));P.pitch=+(window.__pitch||0)}
 P.ap=P.apMax;requestAnimationFrame(s)};s()}'''
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),f'mech-shot-{port}-0'),headless=True,viewport={'width':1600,'height':900},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
    c.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();try{localStorage.setItem('mech.cockpit','open');localStorage.setItem('mech.view','0')}catch{}"); g=c.new_page()
    g.on('console',lambda m: errs.append(m.text[:300]) if m.type=='error' else None); g.on('pageerror',lambda e: errs.append(str(e)[:300]))
    g.goto(f'http://127.0.0.1:{port}/game/mech/?mute&nobrief&all'); g.wait_for_function('window.__game',timeout=60000); g.evaluate(f'__game.launch({st})'); g.wait_for_timeout(6500)
    g.evaluate('()=>{const E=__game.combat.enc;if(E?.training)E.endTraining()}'); g.evaluate(STEER); g.evaluate('window.__free=%s'%('true' if os.environ.get('FREE') else 'false'))
    if os.environ.get('YAW'): g.evaluate('y=>{__game.player.yaw=y}',float(os.environ['YAW']))
    if os.environ.get('AT'):   # AT=x,y,z：直接擺到空中某處開始
        g.evaluate('([x,y,z])=>{const P=__game.player;P.pos.set(x,y,z);P.vel.set(0,0,0);P.flying=true;P.grounded=false;P.airT=2;P.flightAltitude=y}',[float(v) for v in os.environ['AT'].split(',')])
    else: g.keyboard.press('KeyT'); g.keyboard.down('Space'); g.wait_for_timeout(int(float(os.environ.get('UP','1.6'))*1000)); g.keyboard.up('Space')
    g.keyboard.down('KeyW'); g.keyboard.down('ShiftLeft'); t=time.time(); n=0
    while time.time()-t<dur:
        g.wait_for_timeout(int(os.environ.get('GAP','1500'))); n+=1
        s=g.evaluate('(()=>{const P=__game.player,E=__game.combat.enc;return [Math.round(P.speed),Math.round(P.pos.x),Math.round(P.pos.y),Math.round(P.pos.z),Math.round(P.en),P.flying,E.sec+" "+E.state,__game.combat.enemies.length]})()')
        g.screenshot(path=f'{out}/fly{st}_{n:02d}.png',timeout=30000); print(n,s,flush=True)
        if n==int(os.environ.get('VIEW','4')): g.keyboard.press('KeyV')
    f=g.evaluate('(()=>{const a=__f.map(v=>v[0]).sort((x,y)=>x-y);return {格:a.length,中位:+a[a.length>>1].toFixed(1),最慢1成:+a[Math.floor(a.length*.9)].toFixed(1),最高速:Math.round(Math.max(...__f.map(v=>v[1]))),最低離地:+Math.min(...__f.slice(120).map(v=>v[2])).toFixed(1)}})()')
    print(f,'errs',errs[:4]); c.close()
