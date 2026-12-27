"""找出場景裡懸空的零件：把靜態網格拆成相連的塊，外框相碰（容差 4 公分）的併成一組，沒接到地面或建築的就列出來。
用法：python dev/realism/afloat.py [zero|lastline] [埠]。先走過每章路線，讓靠近才建立的東西都建好。
外框是軸對齊的，斜放的東西會放大，所以會漏報；列出來的仍要用眼睛確認（浮空的雨滴、招牌光暈之類已排除不了）。"""
import json, os, sys, tempfile
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8')
page, port = (sys.argv[1:] + ['zero'])[0], (sys.argv[2:] + ['8977'])[0]
WALK = """async()=>{const G=__G,o=[];for(const E of __S.ENCOUNTERS){if(E.route)o.push(...E.route);for(const br of ['factory','arcade','street','vehicle']){G.journeyState.breach=br;try{for(const s of E.operation?E.operation.steps(G):[])o.push(...(s.via||[]),s.at)}catch{}}if(E.guide)o.push(E.guide)}
 const seen=[];for(const v of o){const y=v[2]??0;if(Math.abs(v[0])>300||Math.abs(v[1])>300||seen.some(q=>Math.hypot(q[0]-v[0],q[1]-v[1])<9&&Math.abs(q[2]-y)<2))continue;seen.push([v[0],v[1],y]);G.player.pos.set(v[0],y,v[1]);G.player.vel.set(0,0,0);await new Promise(r=>setTimeout(r,70))}return seen.length}"""
FIND = r"""async()=>{const T=await import('/game/lib/three.module.js');__scene.updateMatrixWorld(true);
 const C=[],v=new T.Vector3(),im=new T.Matrix4(),M=new T.Matrix4();const skip=new Set([__G.player?.root,__hero?.root,__titleHero?.root]);for(const e of __G.enemies)skip.add(e.s?.root);
 const add=(m,mat,tag)=>{const P=m.geometry.attributes.position,I=m.geometry.index,n=I?I.count:P.count;if(n<3||n>4e6)return;const huge=new Set();const K=m.userData.__c||=(()=>{const id=new Map(),up=[],root=a=>{while(up[a]!==a)a=up[a]=up[up[a]];return a},w=new Int32Array(P.count);
   for(let i=0;i<P.count;i++){const k=Math.round(P.getX(i)*500)+','+Math.round(P.getY(i)*500)+','+Math.round(P.getZ(i)*500);let a=id.get(k);if(a===undefined){a=up.length;up.push(a);id.set(k,a)}w[i]=a}
   for(let i=0;i<n;i+=3){const a=root(w[I?I.getX(i):i]),b=root(w[I?I.getX(i+1):i+1]),c=root(w[I?I.getX(i+2):i+2]);up[b]=a;up[root(c)]=root(a)}
   const g=new Map();for(let i=0;i<P.count;i++){const r=root(w[i]);let l=g.get(r);if(!l)g.set(r,l=[1e9,1e9,1e9,-1e9,-1e9,-1e9]);for(let k=0;k<3;k++){const q=P.array[i*P.itemSize+k];if(q<l[k])l[k]=q;if(q>l[k+3])l[k+3]=q}}const L=[...g.entries()].map(([k,l])=>{l.key=k;return l});for(let i=0;i<P.count;i++)w[i]=root(w[i]);L.w=w;return L})();
  // 每塊先在本地算外框，再把八個角轉到世界
  for(const b of K){const o=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let k=0;k<8;k++){v.set(b[k&1?3:0],b[k&2?4:1],b[k&4?5:2]).applyMatrix4(mat);const a=[v.x,v.y,v.z];for(let j=0;j<3;j++){o[j]=Math.min(o[j],a[j]);o[j+3]=Math.max(o[j+3],a[j])}}
   const d=[o[3]-o[0],o[4]-o[1],o[5]-o[2]].sort((a,b)=>b-a);
   // 又長又寬又高的大塊（天空、連成一片的牆）外框裡大多是空的：拆成一片片三角形
   if(d[1]>5&&d[2]>.5)huge.add(b.key);else if(d[0]>.01)C.push([o,tag])}
  if(!huge.size)return;const w=K.w;for(let i=0;i<n;i+=3){const q=[0,1,2].map(k=>I?I.getX(i+k):i+k);if(!huge.has(w[q[0]]))continue;const o=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const j of q){v.set(P.getX(j),P.getY(j),P.getZ(j)).applyMatrix4(mat);const a=[v.x,v.y,v.z];for(let j=0;j<3;j++){o[j]=Math.min(o[j],a[j]);o[j+3]=Math.max(o[j+3],a[j])}}
   if(Math.abs(o[0])<400&&Math.abs(o[2])<400)C.push([o,tag+' △'])}};
 const walk=o=>{if(skip.has(o)||o.isSkinnedMesh||o.isPoints||o.isSprite)return;if(o.isMesh&&!o.material?.isShaderMaterial&&!/sky|rain|天|雨|煙|陰影/.test(o.name)&&o.geometry?.attributes.position&&!o.geometry.attributes.position.isInterleavedBufferAttribute){let t=o,s='';while(t&&s.length<40){if(t.name)s=t.name+(s?'<'+s:'');t=t.parent}s+=' ['+(o.material?.name||'')+']';if(o.isInstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,im);add(o,M.multiplyMatrices(o.matrixWorld,im),s)}else add(o,o.matrixWorld,s)}for(const c of o.children)walk(c)};walk(__scene);
 const E=.04,S=3,grid=new Map(),up=C.map((_,i)=>i),root=a=>{while(up[a]!==a)a=up[a]=up[up[a]];return a};const big=[];
 const hit=(a,b)=>a[0]<=b[3]+E&&b[0]<=a[3]+E&&a[1]<=b[4]+E&&b[1]<=a[4]+E&&a[2]<=b[5]+E&&b[2]<=a[5]+E;
 C.forEach(([o],i)=>{const nx=(o[3]-o[0])/S,nz=(o[5]-o[2])/S;if(nx*nz>900||nx>120||nz>120){big.push(i);return}for(let x=Math.floor((o[0]-E)/S);x<=Math.floor((o[3]+E)/S);x++)for(let z=Math.floor((o[2]-E)/S);z<=Math.floor((o[5]+E)/S);z++){const k=x*1e4+z;let l=grid.get(k);if(!l)grid.set(k,l=[]);for(const j of l)if(root(j)!==root(i)&&hit(o,C[j][0]))up[root(i)]=root(j);l.push(i)}});
 for(const i of big)for(let j=0;j<C.length;j++)if(root(i)!==root(j)&&hit(C[i][0],C[j][0]))up[root(j)]=root(i);
 const G=new Map();C.forEach((c,i)=>{const r=root(i);let g=G.get(r);if(!g)G.set(r,g={n:0,o:[1e9,1e9,1e9,-1e9,-1e9,-1e9],t:new Set()});g.n++;g.t.add(c[1]);for(let k=0;k<3;k++){g.o[k]=Math.min(g.o[k],c[0][k]);g.o[k+3]=Math.max(g.o[k+3],c[0][k+3])}});
 const L=[...G.values()].sort((a,b)=>b.n-a.n);return {parts:C.length,main:L[0].n,list:L.slice(1).map(g=>({n:g.n,at:g.o.map(q=>+q.toFixed(2)),t:[...g.t].slice(0,4)}))}}"""
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-troop'), headless=True, viewport={'width': 640, 'height': 360},
        args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    g = c.new_page()
    g.goto(f'http://127.0.0.1:{port}/game/mech/{page}/?mute&god&fps=0&ch=1', wait_until='commit')
    g.wait_for_function('window.__G&&__G.playing', timeout=45000)
    print('走過', g.evaluate(WALK), '點', flush=True)
    r = g.evaluate(FIND); c.close()
print('零件', r['parts'], '主體', r['main'], '懸空組', len(r['list']))
for q in r['list']:
    a = q['at']; size = [round(a[i + 3] - a[i], 2) for i in range(3)]
    print(f"{q['n']:4d} x{a[0]:.1f} z{a[2]:.1f} 底{a[1]:.2f} 大小{size} {' '.join(q['t'])[:150]}")
