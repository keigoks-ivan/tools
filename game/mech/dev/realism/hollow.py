"""比對看得到的模型和碰撞：看不見的牆、走得穿的東西、腳下沒有地板、兩片重疊會閃爍的面。
用法：python dev/realism/hollow.py [zero|lastline] [埠] [存檔.npz]。遊戲只負責匯出三角形和碰撞盒，計算都在這裡；
存檔已經存在就直接用、不開遊戲。從任務路線往外走遍站得到的地方；列出來的要用眼睛確認。"""
import base64, json, os, sys, tempfile, time
import numpy as np
sys.stdout.reconfigure(encoding='utf-8', line_buffering=True); T0 = time.perf_counter()
page, port, cache = (sys.argv[1:] + ['zero', '8977', ''])[:3] if len(sys.argv) > 3 else ((sys.argv[1:] + ['zero'])[0], (sys.argv[2:] + ['8977'])[0], '')
SETUP = r"""async()=>{const T=await import('/game/lib/three.module.js'),G=__G,S=__solid;
 const seeds=[];for(const E of __S.ENCOUNTERS){if(E.route)seeds.push(...E.route);if(E.guide)seeds.push(E.guide);for(const br of ['factory','arcade','street','vehicle']){G.journeyState.breach=br;try{for(const s of E.operation?E.operation.steps(G):[])seeds.push(...(s.via||[]),s.at)}catch{}}}
 for(const o of G.field?.outposts||[])if(o.supply)seeds.push(o.supply);if(G.kitano)seeds.push([130,26,.035]);
 G.enemies.forEach(e=>{e.update=()=>{}});
 const near=[];for(const v of seeds){if(!v)continue;const y=v[2]??0;if(near.some(q=>Math.hypot(q[0]-v[0],q[1]-v[1])<9&&Math.abs(q[2]-y)<2))continue;near.push([v[0],v[1],y]);G.player.pos.set(v[0],y,v[1]);G.player.vel.set(0,0,0);await new Promise(r=>setTimeout(r,60))}
 const F=__S.FIELD_BOUNDS,B={x0:F[0],x1:F[1],z0:F[2],z1:F[3]},skip=new Set([G.player?.root,window.__hero?.root,window.__titleHero?.root]);for(const e of G.enemies)skip.add(e.s?.root);__scene.updateMatrixWorld(true);
 const L=window.__L=[],names=[];const label=(o,m)=>{let s=o.name||'',p=o.parent;while(!s&&p&&p!==__scene){s=p.name;p=p.parent}return (s||'?')+'/'+(m.name||m.type.replace('Mesh','').replace('Material',''))+(m.color?'#'+m.color.getHexString():'')};
 const walk=(o,hid)=>{hid=hid||!o.visible;if(skip.has(o)||o.isSkinnedMesh||o.isPoints||o.isSprite)return;const m=Array.isArray(o.material)?o.material[0]:o.material;
  if(o.isMesh&&!m?.isShaderMaterial&&!/sky|rain|天|雨|煙|陰影|shadow/.test(o.name)&&o.geometry?.attributes.position){const soft=m.transparent||!m.depthWrite||m.blending!==1;names.push(label(o,m)+(soft?' ~':'')+(m.side===2?' ⇔':'')+(hid?' 藏':'')+(m.polygonOffset?' @'+m.polygonOffsetUnits:''));o.__hid=hid;L.push(o)}
  for(const c of o.children)walk(c,hid)};walk(__scene,false);
 const A=new T.Vector3(),im=new T.Matrix4(),M=new T.Matrix4();
 // 一次匯出幾個網格，最多約 12 萬個三角形
 window.__next=()=>{const st=window.__st||=[0,0];const out=new Float32Array(120000*9),id=new Uint16Array(120000);let n=0;
  while(st[0]<L.length){const o=L[st[0]],g=o.geometry,P=g.attributes.position,I=g.index,s=g.drawRange.start,N=Math.min(I?I.count:P.count,s+g.drawRange.count),K=o.isInstancedMesh?o.count:1,nt=Math.floor((N-s)/3);
   while(st[1]<K*nt){if(n>=120000)return [n,b64(out,n*9),b64(id,n)];const i=st[1]++,t=i%nt;if(o.isInstancedMesh){if(t===0||n===0||window.__li!==((i/nt)|0)){o.getMatrixAt((i/nt)|0,im);M.multiplyMatrices(o.matrixWorld,im);window.__li=(i/nt)|0}}else if(t===0||n===0)M.copy(o.matrixWorld);
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let k=0;k<3;k++){const v=s+t*3+k;A.fromBufferAttribute(P,I?I.getX(v):v).applyMatrix4(M);out[n*9+k*3]=A.x;out[n*9+k*3+1]=A.y;out[n*9+k*3+2]=A.z;x0=Math.min(x0,A.x);x1=Math.max(x1,A.x);z0=Math.min(z0,A.z);z1=Math.max(z1,A.z)}
    if(x1<B.x0-5||x0>B.x1+5||z1<B.z0-5||z0>B.z1+5)continue;if(o.__hid&&Math.max(out[n*9+1],out[n*9+4],out[n*9+7])>.6)continue;id[n++]=st[0]}
   st[0]++;st[1]=0;window.__li=-1}
  return [n,b64(out,n*9),b64(id,n)]};
 window.b64=(a,n)=>{const u=new Uint8Array(a.buffer,0,n*a.BYTES_PER_ELEMENT);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
 const hills=(S.hills||[]).map(l=>{const nx=Math.floor((l.x1-l.x0)*2)+1,nz=Math.floor((l.z1-l.z0)*2)+1,h=[];for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)h.push(+Math.max(-9,l.at(l.x0+i/2,l.z0+j/2)).toFixed(2));return [l.x0,l.z0,nx,nz,h]});
 return {hills,names,seeds:seeds.filter(Boolean).map(v=>[v[0],v[1],v[2]??0]),B:[B.x0,B.x1,B.z0,B.z1],lower:(S.lowerLevels||[]).map(l=>[l.x0,l.x1,l.z0,l.z1,l.y]),
  solids:S.list.filter(b=>!b.dead).map(b=>[b.x0,b.x1,b.y0,b.y1,b.z0,b.z1,b.noMove?1:0,b.noFloor?1:0,b.ramp?(b.ramp.axis==='x'?1:2)*(b.ramp.dir>0?1:-1):0]),tags:S.list.filter(b=>!b.dead).map(b=>Object.keys(b).filter(k=>!/^(x|y|z)[01]$|^(id|st|dead|ramp|noMove|noFloor)$/.test(k)&&b[k]).map(k=>typeof b[k]==='object'?k:k+'='+b[k]).join(','))}}"""

def export():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        c = p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-troop'), headless=True, viewport={'width': 640, 'height': 360},
            args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
        g = c.new_page()
        g.goto(f'http://127.0.0.1:{port}/game/mech/{page}/?mute&god&fps=0&ch=1', wait_until='commit')
        g.wait_for_function('window.__G&&__G.playing', timeout=45000)
        meta = g.evaluate(SETUP); tri, ids = [], []
        while True:
            n, a, b = g.evaluate('__next()')
            if n: tri.append(np.frombuffer(base64.b64decode(a), '<f4').reshape(-1, 3, 3)); ids.append(np.frombuffer(base64.b64decode(b), '<u2'))
            if n < 120000 and g.evaluate('__st[0]>=__L.length'): break
        c.close()
    return np.concatenate(tri), np.concatenate(ids), meta

if cache and os.path.exists(cache): d = np.load(cache, allow_pickle=False); tri, ids, meta = d['tri'], d['ids'], json.loads(str(d['meta']))
else:
    tri, ids, meta = export()
    if cache: np.savez(cache, tri=tri, ids=ids, meta=json.dumps(meta))
names, S = meta['names'], np.array(meta['solids']); X0, X1, Z0, Z1 = meta['B']; soft = np.array([' ~' in n for n in names])
print('三角形', len(tri), '網格', len(names), '碰撞盒', len(S), '範圍', meta['B'])

m = (tri[:, :, 0].max(1) > X0 - 5) & (tri[:, :, 0].min(1) < X1 + 5) & (tri[:, :, 2].max(1) > Z0 - 5) & (tri[:, :, 2].min(1) < Z1 + 5); tri, ids = tri[m], ids[m]
# 站得到的格子：半公尺一格，從任務路線往外走
H, R = .5, .3; cellmap = {}
for i, b in enumerate(S):
    if b[6]: continue
    for a in range(int(np.floor((b[0] - R) / 4)), int(np.floor((b[1] + R) / 4)) + 1):
        for c in range(int(np.floor((b[4] - R) / 4)), int(np.floor((b[5] + R) / 4)) + 1): cellmap.setdefault((a, c), []).append(i)
SL = S.tolist()
def tops(b, x, z):
    if not b[8]: return b[3]
    t = (x - b[0]) / (b[1] - b[0]) if abs(b[8]) == 1 else (z - b[4]) / (b[5] - b[4]); t = t if b[8] > 0 else 1 - t
    return b[2] + (b[3] - b[2]) * min(1, max(0, t))
def stand(x, z, yr):
    l = [SL[i] for i in cellmap.get((int(np.floor(x / 4)), int(np.floor(z / 4))), ())]; h = 0
    for q in meta['lower']:
        if q[0] < x < q[1] and q[2] < z < q[3]: h = q[4]; break
    for hx, hz, nx, nz, hh in meta.get('hills', ()):
        a, c = round((x - hx) * 2), round((z - hz) * 2)
        if 0 <= a < nx and 0 <= c < nz: h = max(h, hh[a * nz + c])
    for b in l:
        if b[7] or x < b[0] or x > b[1] or z < b[4] or z > b[5]: continue
        t = tops(b, x, z)
        if t <= yr + .5 and t > h: h = t
    for b in l:
        cx, cz = min(b[1], max(b[0], x)), min(b[5], max(b[4], z)); t = tops(b, cx, cz)
        if t <= h + (.9 if b[8] else .45) or b[2] >= h + 1.7: continue
        if (x - cx) ** 2 + (z - cz) ** 2 < R * R - .01: return None
    return h
cells, q, memo = {}, [], {}
def push(i, j, yr):
    x, z = i * H, j * H
    if x < X0 or x > X1 or z < Z0 or z > Z1: return
    m = (i, j, round(yr, 2)); y = memo[m] if m in memo else memo.setdefault(m, stand(x, z, yr))
    if y is None or yr - y > 4: return
    k = (i, j, round(y / 1.5))
    if k not in cells: cells[k] = y; q.append((i, j, y))
for v in meta['seeds']: push(round(v[0] / H), round(v[1] / H), v[2])
h = 0
while h < len(q) and len(cells) < 250000:
    i, j, y = q[h]; h += 1
    push(i + 1, j, y); push(i - 1, j, y); push(i, j + 1, y); push(i, j - 1, y)
P = np.array([(i * H, j * H, y) for i, j, y in q]); print('站得到', len(P), '格')

# 看得到的面切成 20 公分小格；只留站得到的地方附近
U, OX, OZ, OY = .2, X0 - 4, Z0 - 4, -20; NX, NZ, NY = int((X1 - X0 + 8) / 2) + 1, int((Z1 - Z0 + 8) / 2) + 1, 400
reach = np.zeros((NX, NZ), bool); ri, rj = ((P[:, 0] - OX) / 2).astype(int), ((P[:, 1] - OZ) / 2).astype(int)
for a in range(-2, 3):
    for b in range(-2, 3): reach[np.clip(ri + a, 0, NX - 1), np.clip(rj + b, 0, NZ - 1)] = True
def inreach(x, z):
    i, j = np.floor((x - OX) / 2).astype(int), np.floor((z - OZ) / 2).astype(int); ok = (i >= 0) & (i < NX) & (j >= 0) & (j < NZ)
    out = np.zeros(len(x), bool); out[ok] = reach[i[ok], j[ok]]; return out
SX = int((X1 - X0 + 8) / U) + 2
def key(x, y, z): return ((np.floor((x - OX) / U).astype(np.int64)) * SX * 2 + np.floor((z - OZ) / U).astype(np.int64)) * NY + np.clip(np.floor((y - OY) / U).astype(np.int64), 0, NY - 1)
big = tri[:, :, [0, 2]].max(1) - tri[:, :, [0, 2]].min(1); c = tri.mean(1); m = (big.max(1) > 2) | inreach(c[:, 0], c[:, 2]); tri, ids = tri[m], ids[m]
print('走遍', round(time.perf_counter() - T0), '秒'); e1, e2 = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]; nrm = np.cross(e1, e2); area = np.linalg.norm(nrm, axis=1)
# 大三角形先對半切到 2 公尺以下，沿路丟掉不在附近的
VT, VI = [], []; ct, ci = tri[area > 1e-8], ids[area > 1e-8]
while len(ct):
    L3 = np.stack([np.linalg.norm(ct[:, (k + 1) % 3] - ct[:, k], axis=1) for k in range(3)], 1); done = L3.max(1) <= 2; VT.append(ct[done]); VI.append(ci[done]); ct, ci, k = ct[~done], ci[~done], L3[~done].argmax(1)
    n = np.arange(len(ct)); A, B, C = ct[n, k], ct[n, (k + 1) % 3], ct[n, (k + 2) % 3]; M = (A + B) / 2; ct = np.concatenate([np.stack([A, M, C], 1), np.stack([M, B, C], 1)]); ci = np.concatenate([ci, ci])
    c, w = ct.mean(1), (ct[:, :, [0, 2]].max(1) - ct[:, :, [0, 2]].min(1)).max(1); m = (w > 4) | inreach(c[:, 0], c[:, 2]); m &= (ct[:, :, 0].max(1) > X0) & (ct[:, :, 0].min(1) < X1) & (ct[:, :, 2].max(1) > Z0) & (ct[:, :, 2].min(1) < Z1) & (ct[:, :, 1].min(1) < 40); ct, ci = ct[m], ci[m]
vt, vi = np.concatenate(VT), np.concatenate(VI); v1, v2 = vt[:, 1] - vt[:, 0], vt[:, 2] - vt[:, 0]; longest = np.maximum(np.maximum(np.linalg.norm(v1, axis=1), np.linalg.norm(v2, axis=1)), np.linalg.norm(vt[:, 2] - vt[:, 1], axis=1))
div = np.clip(np.ceil(longest / (U * .8)), 1, 1200).astype(int); keys, kid = [], []
for s in np.unique(div):
    idx = np.nonzero(div == s)[0]; a, b = np.meshgrid(np.arange(s + 1), np.arange(s + 1)); m = a + b <= s; u, v = (a[m] / s).astype('f4'), (b[m] / s).astype('f4')
    step = max(1, 3000000 // len(u))
    for t in range(0, len(idx), step):
        I = idx[t:t + step]; pt = (vt[I, 0][:, None] + v1[I][:, None] * u[None, :, None] + v2[I][:, None] * v[None, :, None]).reshape(-1, 3); w = np.repeat(vi[I], len(u))
        ok = inreach(pt[:, 0], pt[:, 2]) & (pt[:, 1] < 45); k, f = np.unique(key(pt[ok, 0], pt[ok, 1], pt[ok, 2]), return_index=True); keys.append(k); kid.append(w[ok][f])
keys, f = np.unique(np.concatenate(keys), return_index=True); kid = np.concatenate(kid)[f]; print('小格', len(keys))
def look(x, y, z):
    k = key(np.asarray(x, float), np.asarray(y, float), np.asarray(z, float)); i = np.minimum(np.searchsorted(keys, k), len(keys) - 1); return np.where(keys[i] == k, kid[i].astype(int), -1)
def seen(x, y, z, r):
    out = np.full(len(x), -1)
    for a in range(-r, r + 1):
        for b in range(-r, r + 1): v = look(x + a * U, y, z + b * U); out = np.where(out < 0, v, out)
    return out
def group(pts, d):
    L = []
    for x, z, y, t in pts:
        for g in L:
            if g[1] == t and g[2] - d < x < g[3] + d and g[4] - d < z < g[5] + d and abs(g[6] - y) < 2.5: g[0] += 1; g[2] = min(g[2], x); g[3] = max(g[3], x); g[4] = min(g[4], z); g[5] = max(g[5], z); break
        else: L.append([1, t, x, x, z, z, y])
    return sorted(L, key=lambda g: -g[0])
def show(title, L, n=70):
    print(f'== {title}：{len(L)} 組')
    for g in L[:n]: print('  ', *[round(float(v), 2) if isinstance(v, (float, np.floating)) else v for v in g])

print('切格', round(time.perf_counter() - T0), '秒')
# 1 看不見的牆
wall = []; at = {}
for i, j, y in q: at.setdefault((i, j), []).append(y)
for n, b in enumerate(SL):
    if b[6] or b[8]: continue
    pts = []
    for ax in (0, 1):
        lo, hi = (b[4], b[5]) if ax == 0 else (b[0], b[1])
        for s, f in ((-1, b[0] if ax == 0 else b[4]), (1, b[1] if ax == 0 else b[5])):
            for w in np.arange(lo + .1, hi, .4):
                x, z = (f, w) if ax == 0 else (w, f)
                for y in at.get((round((x + s * .6 * (ax == 0)) / H), round((z + s * .6 * (ax == 1)) / H)), ()):
                    if b[3] < y + .5 or b[2] > y + 1.6: continue
                    pts += [(x - s * .1 * (ax == 0), y + h, z - s * .1 * (ax == 1)) for h in (.35, .75, 1.15, 1.55) if b[2] < y + h < b[3]]
    if len(pts) < 4: continue
    a = np.array(pts); r = (seen(a[:, 0], a[:, 1], a[:, 2], 2) >= 0).mean()
    if r < .4: wall.append([len(pts), round(float(r), 2), *[round(v, 1) for v in b[:6]], meta['tags'][n][:70]])
show('看不見的牆（檢查點 看得到比例 x0 x1 y0 y1 z0 z1）', sorted(wall, key=lambda g: -g[0]))
# 2 走得穿
cnt = np.zeros(len(P), int); what = np.full(len(P), -1)
for hh in (.7, .9, 1.1, 1.3, 1.5):
    v = look(P[:, 0], P[:, 2] + hh, P[:, 1]); ok = (v >= 0) & ~soft[np.maximum(v, 0)]; cnt += ok; what = np.where(ok, v, what)
show('走得穿（格數 東西 x0 x1 z0 z1 y）', group([(*P[i], names[what[i]]) for i in np.nonzero(cnt > 1)[0]], 1.6))
# 3 腳下沒地板
f = np.zeros(len(P), bool)
for dy in (-.3, -.1, .1, .3): f |= seen(P[:, 0], P[:, 2] + dy, P[:, 1], 1) >= 0
show('腳下沒地板（格數 x0 x1 z0 z1 y）', group([(*P[i], '') for i in np.nonzero(~f)[0]], 1.6))
print('比對', round(time.perf_counter() - T0), '秒')
# 4 重疊會閃爍：同方向、相距 4 公釐內、不同網格
D = .25; un = nrm / np.maximum(area, 1e-9)[:, None]; recs = []
for ax in range(3):
    o1, o2 = [k for k in range(3) if k != ax]
    I = np.nonzero((np.abs(un[:, ax]) > .9995) & (area > .02) & ~soft[ids])[0]; c = tri[I].mean(1); 
    t = tri[I][:, :, [o1, o2]]; lo, hi = np.floor(t.min(1) / D), np.floor(t.max(1) / D); w = (hi - lo + 1).max(1); I, t, lo, w = (v[w <= 256] for v in (I, t, lo, w))
    size = 2 ** np.ceil(np.log2(w)).astype(int); off = tri[I][:, :, ax].mean(1)
    for k in np.unique(size):
        a, b = (v.ravel() for v in np.meshgrid(np.arange(k), np.arange(k))); J = np.nonzero(size == k)[0]; step = max(1, 2000000 // (k * k))
        for f0 in range(0, len(J), step):
            j = J[f0:f0 + step]; u, v = (lo[j, 0, None] + a + .5) * D, (lo[j, 1, None] + b + .5) * D; T = t[j]
            e = [(T[:, (n + 1) % 3, 0] - T[:, n, 0])[:, None] * (v - T[:, n, 1, None]) - (T[:, (n + 1) % 3, 1] - T[:, n, 1])[:, None] * (u - T[:, n, 0, None]) for n in range(3)]
            ok = ((e[0] >= 0) & (e[1] >= 0) & (e[2] >= 0)) | ((e[0] <= 0) & (e[1] <= 0) & (e[2] <= 0)); R0, _ = np.nonzero(ok); i = j[R0]
            recs.append(np.column_stack([ax * 2 + (un[I[i], ax] > 0), off[i], u[ok], v[ok], ids[I[i]]]))
layer = np.array([float(n.rsplit(' @', 1)[1]) if ' @' in n else 0. for n in names])   # 已經排好前後的不算閃爍
r = np.concatenate(recs); r = r[np.lexsort((r[:, 1], r[:, 3], r[:, 2], r[:, 0]))]
m = (r[1:, 0] == r[:-1, 0]) & (r[1:, 2] == r[:-1, 2]) & (r[1:, 3] == r[:-1, 3]) & (r[1:, 1] - r[:-1, 1] < .004) & (r[1:, 4] != r[:-1, 4]) & (layer[r[1:, 4].astype(int)] == layer[r[:-1, 4].astype(int)]); j = np.nonzero(m)[0]; pts = []
for i in j:
    ax = int(r[i, 0]) // 2; c = [0, 0, 0]; o1, o2 = [k for k in range(3) if k != ax]; c[ax], c[o1], c[o2] = r[i, 1], r[i, 2], r[i, 3]; pts.append((c[0], c[2], c[1], 'xyz'[ax] + '-+'[int(r[i, 0]) % 2] + ' ' + ' ＋ '.join(sorted((names[int(r[i, 4])], names[int(r[i + 1, 4])])))))
if pts:
    a = np.array([p[:2] for p in pts]); ok = inreach(a[:, 0], a[:, 1]); pts = [p for p, k in zip(pts, ok) if k and -12 < p[2] < 14]
show('重疊會閃爍（格數 面 x0 x1 z0 z1 y）', group(pts, 1.2))
