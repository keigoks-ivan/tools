# fly-threat.py 埠 [關卡]：繞著敵群飛，量每種飛法每秒挨多少傷害（走路／一般飛行／高速巡航），每種 13 秒
import sys, os, tempfile
from playwright.sync_api import sync_playwright
port=sys.argv[1]; st=int(sys.argv[2]) if len(sys.argv)>2 else 2; errs=[]
ORB='''()=>{const G=__game,P=G.player;window.__hurt=0;const C=G.combat,h=C.hurt.bind(C);C.hurt=(d,...a)=>{window.__hurt+=d;const r=h(d,...a);P.ap=P.apMax;return r};
 const s=()=>{P.ap=P.apMax;P.en=100;for(const e of C.enemies)if(!e.vehicle)e.ap=e.apMax;const L=C.enemies.filter(e=>!e.dead);if(L.length){let x=0,z=0;for(const e of L){x+=e.pos.x/L.length;z+=e.pos.z/L.length}const dx=P.pos.x-x,dz=P.pos.z-z,d=Math.hypot(dx,dz)||1,R=window.__R||110,k=Math.max(-1,Math.min(1,(d-R)/60));let yaw=Math.atan2(-dz/d,dx/d)*1;const tx=-dz/d-dx/d*k,tz=dx/d-dz/d*k;yaw=Math.atan2(tx,tz);let q=yaw-P.yaw;q=Math.atan2(Math.sin(q),Math.cos(q));P.yaw+=Math.max(-.05,Math.min(.05,q))}requestAnimationFrame(s)};s()}'''
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),f'mech-shot-{port}-0'),headless=True,viewport={'width':960,'height':540},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
    c.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()"); g=c.new_page(); g.on('pageerror',lambda e: errs.append(str(e)[:300]))
    g.goto(f'http://127.0.0.1:{port}/game/mech/?mute&nobrief&all'); g.wait_for_function('window.__game',timeout=60000); g.evaluate(f'__game.launch({st})'); g.wait_for_timeout(6000)
    g.evaluate('()=>{const E=__game.combat.enc,P=__game.player;if(E.training)E.endTraining();const v=E.E.pts[E.cur.at];P.pos.set(v.x,__game.world.height(v.x,v.z),v.z)}'); g.wait_for_timeout(5000)
    g.evaluate('()=>{const C=__game.combat;for(const k of ["grunt","grunt","ace"])try{C.spawn(k,0,1)}catch(e){}}'); g.evaluate(ORB); g.keyboard.down('KeyW')
    for name,fly,boost in (('走路',0,0),('一般飛行',1,0),('高速巡航',1,1)):
        if fly: g.evaluate('()=>{const P=__game.player;if(!P.flying){P.flying=true;P.grounded=false;P.airT=2;P.pos.y+=3}P.flightAltitude=__game.world.height(P.pos.x,P.pos.z)+45}')
        (g.keyboard.down if boost else g.keyboard.up)('ShiftLeft'); g.wait_for_timeout(2500); g.evaluate('window.__hurt=0'); g.wait_for_timeout(13000)
        print(port,st,name,'每秒',round(g.evaluate('__hurt')/13),'速度',g.evaluate('Math.round(__game.player.speed)'),'敵',g.evaluate('__game.combat.enemies.filter(e=>!e.dead).map(e=>e.kind+(e.airborne?"^":"")).join(" ")'),flush=True)
    print(errs[:2]); c.close()
