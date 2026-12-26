# play.py 關卡 [叉路0/1]：機器人沿路線走完整關（真的碰撞、真的伏兵），敵人活過 2.5 秒就打掉；記錄每區時間、卡住位置、封路
import sys, os, time, tempfile, json
from playwright.sync_api import sync_playwright
st=int(sys.argv[1]); fork=int(sys.argv[2]) if len(sys.argv)>2 else 0; port=os.environ.get('PORT','8977'); errs=[]; out=os.environ.get('OUT')
BOT='''(FORK)=>{const G=__game,L=window.__log=[],W=G.world;let last=null,key='',t0=performance.now(),stuck=0,path=null,pt=null,pathT=0,noway=0;const born=new Map();window.__done=false;window.__sec='';
 const tall=(b,y)=>b.top>y+(b.on?1:1.6)&&!(b.bottom>y+14);
 // 走得過去的路：8 公尺一格的最短路（建築、圍牆、關上的門都算障礙）
 const free=(x,z,pad)=>{const y=W.height(x,z),bs=W.nearBoxes(x,z,pad+2,[]).concat(W.landingSite?.boxes||[]);for(const b of bs)if(tall(b,y)&&x>b.x0-pad&&x<b.x1+pad&&z>b.z0-pad&&z<b.z1+pad)return false;return true};
 const route=(a,b)=>{const S=8,m=260,x0=Math.min(a.x,b.x)-m,z0=Math.min(a.z,b.z)-m,nx=Math.ceil((Math.max(a.x,b.x)+m-x0)/S),nz=Math.ceil((Math.max(a.z,b.z)+m-z0)/S);
  const B=W.bounds||{},id=(i,j)=>j*nx+i,from=new Int32Array(nx*nz).fill(-1),ci=v=>Math.round(v/S),s=[ci(a.x-x0),ci(a.z-z0)],e=[ci(b.x-x0),ci(b.z-z0)];let q=[s],n=0,best=null,bd=1e9;from[id(...s)]=id(...s);
  while(n<q.length){const [i,j]=q[n++],d=Math.hypot(i-e[0],j-e[1]);if(d<bd){bd=d;best=[i,j]}if(d<1.1)break;for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const I=i+u,J=j+v;if(I<0||J<0||I>=nx||J>=nz||from[id(I,J)]>=0)continue;const X=x0+I*S,Z=z0+J*S;if(X<B.x0||X>B.x1||Z<B.z0||Z>B.z1)continue;if(u&&v&&(from[id(i+u,j)]===-2||from[id(i,j+v)]===-2))continue;if(!free(X,Z,4.4)&&Math.hypot(X-a.x,Z-a.z)>10){from[id(I,J)]=-2;continue}from[id(I,J)]=id(i,j);q.push([I,J])}}
  const out=[];let c=id(...best);while(from[c]!==c){out.push({x:x0+(c%nx)*S,z:z0+Math.floor(c/nx)*S});c=from[c]}out.reverse();if(bd<1.6)out.push({x:b.x,z:b.z});else noway=bd*S;return out};
 const step=()=>{const C=G.combat,P=G.player,EN=C&&(C.enc||C.encounter);if(!EN){requestAnimationFrame(step);return}
  if(EN.training)EN.endTraining();
  P.ap=P.apMax;P.en=100;{const c=EN.cur,wet=EN.E?.bayCrossing&&Math.abs(P.pos.x)<450;const climb=EN.state==='move'&&(EN.E?.route||C.def.route)?.secs?.[EN.sec]?.climb||0;const up=!EN.front&&c&&(c.flight||wet||climb);if(up){P.flying=true;P.grounded=false;P.vel.y=0;P.pos.y+=((climb?climb+6:c.altitude||44)+1-P.pos.y)*.06;P.flightAltitude=P.pos.y}else if(P.flying)P.flying=false;}C.dead=false;const F=EN.front,now=performance.now()/1000,k=F?[EN.sec,F.phase+(F.echelon>0&&F.phase==='line'?F.echelon:''),F.op?.id||'',F.bayOpen?'bay':''].join(' '):[EN.sec,EN.state].join(' ');
  if(k!==key){const all=F?.site?.seals?.gates;L.push([k,Math.round(P.pos.x),Math.round(P.pos.y),Math.round(P.pos.z),Math.round((performance.now()-t0)/1000),all?all.filter(d=>d.shut>.9).length:0]);key=k;window.__sec=k}
  if(EN.state==='done'||G.state==='result'){window.__done=true;return}
  for(const e of C.enemies.concat(C.vehicles?.list||[])){if(e.dead||e.frontFriendly||e.friendly||e.state==='dead')continue;if(!born.has(e)){born.set(e,now);const q=window.__tally||={},k=e.boss||e.bossName?'boss':e.kind;q[k]=(q[k]||0)+1}else if(now-born.get(e)>2.5){born.set(e,now);try{const a=e.pos.clone();a.y+=4;C.damageEnemy(e,4000,50,a,a.clone().set(0,0,1),false,false)}catch(x){L.push('dmg '+x.message)}}}
  for(const t of EN.tg||[])if(t.b&&t.b.st===0&&EN.state==='fight')W.hitBuilding(t.b.box?P.pos.clone().set(t.b.cx,8,t.b.z0-.1):P.pos,40,P.pos.clone().set(0,0,-1));
  let g=null;
  if(F){const f=F.phase;if(!['inbound','ramp','idle','done'].includes(f)){g=f==='wings'?{x:F.options[FORK].point[0],z:F.options[FORK].point[1]}:f==='seawall'?F.wallMarkers[FORK].position:f==='link'?F.ingress[0].position:f==='deploy'&&F.posts?F.posts[FORK].waypoint.position:F.marker}
   if(F.__extra)g=F.__extra(FORK)||g}
  else if(EN.state==='move')g=EN.fork?EN.fork.gates[FORK]:EN.E.pts[EN.cur.at];
  if(g){if(!path||now-pathT>4||Math.hypot(pt.x-g.x,pt.z-g.z)>12){path=route(P.pos,g);pt={x:g.x,z:g.z};pathT=now}
   while(path.length>1&&Math.hypot(path[0].x-P.pos.x,path[0].z-P.pos.z)<6)path.shift();const q=path[0];
   if(q){const dx=q.x-P.pos.x,dz=q.z-P.pos.z,d=Math.hypot(dx,dz)||1,v=Math.min(d,.9);P.yaw=Math.atan2(dx,dz);P.pos.x+=dx/d*v;P.pos.z+=dz/d*v}
   if(last){const m=Math.hypot(P.pos.x-last[0],P.pos.z-last[1]),D=Math.hypot(g.x-P.pos.x,g.z-P.pos.z);stuck=m<.25&&D>9?stuck+1:0;if(stuck===120){window.__near=W.nearBoxes(P.pos.x,P.pos.z,16,[]).filter(b=>tall(b,P.pos.y)).slice(0,8).map(b=>[b.x0,b.x1,b.z0,b.z1,b.top].map(v=>Math.round(v)))}if(stuck===900)window.__done=true;if(stuck===120)L.push(['STUCK',Math.round(P.pos.x),Math.round(P.pos.y),Math.round(P.pos.z),'->',Math.round(g.x),Math.round(g.z),'noway',Math.round(noway),path.length])}
   last=[P.pos.x,P.pos.z]}
  requestAnimationFrame(step)};step()}'''
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),f'mech-shot-{port}-0'),headless=True,viewport={'width':1280,'height':720},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
    c.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    c.add_init_script("try{localStorage.setItem('mech.cockpit','open');localStorage.setItem('mech.view','0')}catch{}"); g=c.new_page(); g.on('console',lambda m: errs.append(m.text[:300]) if m.type=='error' and 'ERR_FAILED' not in m.text and 'ground' not in m.text else None); g.on('pageerror',lambda e: errs.append(str(e)[:200]+(e.stack or '')[:400]))
    g.route('**/ground-sortie.mjs*',lambda r: r.abort()); g.goto(f'http://127.0.0.1:{port}/game/mech/?mute&nobrief&all'); g.wait_for_function('window.__game',timeout=80000); g.evaluate(f'__game.launch({st})'); g.wait_for_timeout(2500)
    g.evaluate(BOT,fork); t=time.time(); seen=''; lim=float(os.environ.get('LIM','420'))
    while time.time()-t<lim:
        g.wait_for_timeout(2000)
        if out and str(g.evaluate('window.__sec'))!=seen:
            seen=str(g.evaluate('window.__sec')); g.wait_for_timeout(1200); os.makedirs(out,exist_ok=True); shot=globals().get('shot',0)+1; g.screenshot(path=f"{out}/{shot:02d}-{seen.replace(' ','_')}.png",timeout=60000)
        if g.evaluate('window.__done') or errs: break
    print('敵人',json.dumps(g.evaluate('window.__tally||{}'))); print('log',json.dumps(g.evaluate('__log'),ensure_ascii=False)); print('seals',g.evaluate('(()=>{const E=__game.combat?.enc||__game.combat?.encounter;return (E?.R?.seals||[]).map(s=>[s.sec,s.x,s.z,!!s.on])})()')); print('near',g.evaluate('window.__near')); print('slides',g.evaluate('(__game.world.hillsideSite?.slides||[]).map(s=>s.on)')); print('state',g.evaluate('[__game.state,__done]'),'errs',errs[:4]); c.close()
