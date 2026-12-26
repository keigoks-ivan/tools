# 三款原創日系乘用車：blender -b --factory-startup -P cars.py -- <輸出資料夾> [只做哪幾款，例如 0,2]
# 座標與遊戲相同：+X 左右、+Y 上、+Z 車頭，單位公尺。輸出 cars.glb：每款五個網格 v<n>_body/dark/metal/glass/lights，顏色與遮蔽存在頂點色。
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]
OUT = A[0]; ONLY = [int(i) for i in A[1].split(',')] if len(A) > 1 else [0, 1, 2]
bpy.ops.wm.read_factory_settings(use_empty=True)
B = lambda x, y, z: Vector((x, -z, y))
G = lambda v: (v.x, v.z, -v.y)
col = bpy.context.scene.collection
FONT = 'C:/Windows/Fonts/msjhbd.ttc'

SPEC = [
  dict(L=4.60, W=1.78, H=1.43, axle=(-1.38, 1.37), R=.335, arch=.385, clad=False, face='sedan',
    hw=[(-2.30,.755),(-2.08,.835),(-1.5,.885),(0,.885),(1.4,.88),(1.95,.835),(2.30,.735)],
    sh=[(-2.30,.90),(-1.5,.945),(0,.905),(1.0,.865),(1.8,.765),(2.30,.655)],
    deck=[(-2.30,.955),(-1.8,1.015),(0,.95),(1.0,.965),(1.6,.885),(2.08,.79),(2.30,.70)],
    low=[(-2.30,.38),(-2.0,.25),(0,.195),(1.9,.20),(2.30,.255)],
    zf=(1.17,.20), zr=(-2.02,-.98), yb=.90, wb=.80, wt=.575, bp=-.30, qp=-1.24),
  dict(L=3.995, W=1.695, H=1.515, axle=(-1.265, 1.265), R=.303, arch=.352, clad=False, face='hatch',
    hw=[(-1.9975,.745),(-1.80,.808),(-1.3,.842),(0,.84),(1.2,.838),(1.68,.80),(1.9975,.715)],
    sh=[(-1.9975,.93),(-1.3,.965),(0,.925),(1.0,.895),(1.6,.82),(1.9975,.72)],
    deck=[(-1.9975,.99),(-1.5,1.02),(0,.96),(1.0,1.00),(1.45,.945),(1.80,.865),(1.9975,.775)],
    low=[(-1.9975,.40),(-1.75,.25),(0,.19),(1.65,.20),(1.9975,.26)],
    zf=(1.22,.36), zr=(-1.95,-1.66), yb=.93, wb=.765, wt=.585, bp=-.26, qp=-1.18),
  dict(L=4.395, W=1.795, H=1.54, axle=(-1.3275, 1.3275), R=.344, arch=.402, clad=True, face='cross',
    hw=[(-2.1975,.775),(-1.95,.85),(-1.4,.895),(0,.885),(1.3,.89),(1.85,.845),(2.1975,.755)],
    sh=[(-2.1975,.95),(-1.4,1.00),(0,.965),(1.0,.93),(1.75,.865),(2.1975,.77)],
    deck=[(-2.1975,1.02),(-1.7,1.06),(0,1.0),(1.0,1.03),(1.55,.985),(1.98,.905),(2.1975,.81)],
    low=[(-2.1975,.44),(-1.9,.30),(0,.25),(1.8,.27),(2.1975,.33)],
    zf=(1.11,.17), zr=(-2.06,-1.36), yb=.965, wb=.81, wt=.60, bp=-.31, qp=-1.20),
]

def pchip(keys, z):
    x = [k[0] for k in keys]; y = [k[1] for k in keys]; n = len(x)
    h = [x[i+1]-x[i] for i in range(n-1)]; d = [(y[i+1]-y[i])/h[i] for i in range(n-1)]
    m = [d[0]] + [0 if d[i-1]*d[i] <= 0 else 2*d[i-1]*d[i]/(d[i-1]+d[i]) for i in range(1, n-1)] + [d[-1]]
    z = min(max(z, x[0]), x[-1]); i = 0
    while i < n-2 and z > x[i+1]: i += 1
    t = (z-x[i])/h[i]
    return (2*t**3-3*t*t+1)*y[i]+(t**3-2*t*t+t)*h[i]*m[i]+(-2*t**3+3*t*t)*y[i+1]+(t**3-t*t)*h[i]*m[i+1]
lerp = lambda a, b, t: a+(b-a)*t

# ---------------------------------------------------------------- Blender 小工具
def new(name, verts, faces, crease=None):
    me = bpy.data.meshes.new(name); me.from_pydata([B(*v) for v in verts], [], faces); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if crease:
        ly = bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge'); bm.verts.ensure_lookup_table()
        for a, b, v in crease:
            e = bm.edges.get((bm.verts[a], bm.verts[b]))
            if e: e[ly] = v
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); col.objects.link(o); return o
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def subsurf(o, n=2):
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n; return apply(o)
def copy(o):
    c = o.copy(); c.data = o.data.copy(); col.objects.link(c); return c
def solid(o, t, off=0.):
    c = copy(o)
    if off:
        me = c.data; n = [v.normal.copy() for v in me.vertices]
        for v, k in zip(me.vertices, n): v.co += k*off
    m = c.modifiers.new('t', 'SOLIDIFY'); m.thickness = t; m.offset = -1; m.use_even_offset = False; return apply(c)
def boolean(o, cutter, op='DIFFERENCE'):
    m = o.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.solver = 'MANIFOLD'; m.object = cutter; bpy.context.view_layer.update(); return apply(o)
def kill(*os):
    for o in os: bpy.data.objects.remove(o, do_unlink=True)
def rounded(pts, r, n=4):
    out = []
    for i, p in enumerate(pts):
        a, b = pts[i-1], pts[(i+1) % len(pts)]; rr = p[2] if len(p) > 2 else r
        u = np.array(a[:2])-np.array(p[:2]); v = np.array(b[:2])-np.array(p[:2]); lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        rr = min(rr, lu*.45, lv*.45); s, e = np.array(p[:2])+u/lu*rr, np.array(p[:2])+v/lv*rr
        for k in range(n+1):
            t = k/n; out.append(tuple((1-t)**2*s+2*t*(1-t)*np.array(p[:2])+t*t*e))
    return out
def prism(pts, axis, a, b):   # axis 'x'：pts=(z,y)；'z'：pts=(x,y)；'y'：pts=(x,z)
    f = {'x': lambda p, d: (d, p[1], p[0]), 'z': lambda p, d: (p[0], p[1], d), 'y': lambda p, d: (p[0], d, p[1])}[axis]
    n = len(pts); return new('prism', [f(p, a) for p in pts]+[f(p, b) for p in pts], [list(range(n))[::-1], list(range(n, 2*n))]+[[i, (i+1) % n, n+(i+1) % n, n+i] for i in range(n)])
mir = lambda pts: [(-p[0], *p[1:]) for p in pts][::-1]
def grow(pts, d):
    P = np.array([p[:2] for p in pts]); n = len(P); area = sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(n)); s = 1 if area > 0 else -1; out = []
    for i in range(n):
        a, b = P[i]-P[i-1], P[(i+1) % n]-P[i]; a = a/(np.linalg.norm(a)+1e-9); b = b/(np.linalg.norm(b)+1e-9)
        na, nb = np.array([a[1], -a[0]])*s, np.array([b[1], -b[0]])*s; k = na+nb; k = k/max(.35, 1+na@nb); out.append(tuple(P[i]+k*d))
    return out

# ---------------------------------------------------------------- 零件收集：(部位, 三角形頂點, 法線, 顏色)
class Parts:
    def __init__(s): s.p = []
    def add(s, o, part, color, ref=None, target=0, keep=None, sharp=35, color_fn=None):
        o_name = o.name; me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0002)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        if keep:
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(G(f.calc_center_median()), f.normal)], context='FACES')
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=.0003); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        n = len(me.polygons)
        if target and n > target:
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target/n; m.use_collapse_triangulate = True; apply(o); me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        me.calc_loop_triangles(); V = np.array([v.co for v in me.vertices])
        FN = np.array([p.normal for p in me.polygons]) if len(me.polygons) else np.zeros((0, 3))
        # 平滑角度內的面取平均；貼著原曲面的點直接取原曲面法線，減面後反光仍然連續
        vf = {}
        for p in me.polygons:
            for v in p.vertices: vf.setdefault(v, []).append(p.index)
        c = math.cos(math.radians(sharp)); T, N, C = [], [], []
        for p in me.polygons:
            if p.area < 1e-9: continue
            tri = [V[v] for v in p.vertices]; nn = []
            for v in p.vertices:
                k = None
                if ref:
                    loc, fn, idx, d = ref[0].find_nearest(Vector(V[v]))
                    if d < .004:
                        a = ref[1][idx]; q = ref[2][a]; pp = np.array(loc); w = bary(pp, *q); m_ = (ref[3][a]*np.array(w)[:, None]).sum(0); m_ = m_/np.linalg.norm(m_)
                        if m_@FN[p.index] > .75: k = m_
                        elif m_@FN[p.index] < -.75: k = -m_
                if k is None:
                    k = sum((FN[f]*me.polygons[f].area for f in vf[v] if FN[f]@FN[p.index] > c), np.zeros(3)); k = k/(np.linalg.norm(k)+1e-12)
                nn.append(k)
            T.append(tri); N.append(nn); C.append([color_fn(G(Vector(t))) if color_fn else color for t in tri])
        kill(o)
        if os.environ.get('CARDBG'): print('  ', part, o_name, n, '->', len(T), flush=True)
        if T: s.p.append((part, np.array(T), np.array(N), np.array(C)))
        return len(T)
def bary(p, a, b, c):
    v0, v1, v2 = b-a, c-a, p-a; d00, d01, d11, d20, d21 = v0@v0, v0@v1, v1@v1, v2@v0, v2@v1; dn = d00*d11-d01*d01
    if abs(dn) < 1e-18: return (1/3, 1/3, 1/3)
    v = (d11*d20-d01*d21)/dn; w = (d00*d21-d01*d20)/dn; return (max(0, 1-v-w), max(0, v), max(0, w))
def refof(o):
    me = o.data; me.calc_loop_triangles(); V = np.array([v.co for v in me.vertices]); VN = np.array([v.normal for v in me.vertices]); t = [tuple(l.vertices) for l in me.loop_triangles]; ta = np.array(t)
    return (BVHTree.FromPolygons([Vector(v) for v in V], t), np.arange(len(t)), V[ta], VN[ta])

def box(P, part, c, x, y, z, w, h, d, bev=.004, rx=0, ry=0, taper=1., seg=1):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    cx, sx, cy, sy = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry)
    if bev:
        for v in bm.verts: v.co = Vector((v.co.x*w*(taper if v.co.z > 0 else 1), v.co.y*d, v.co.z*h))
        bmesh.ops.bevel(bm, geom=bm.edges[:]+bm.verts[:], offset=min(bev, w*.45, h*.45, d*.45), segments=seg, affect='EDGES', profile=.6)
    else:
        for v in bm.verts: v.co = Vector((v.co.x*w*(taper if v.co.z > 0 else 1), v.co.y*d, v.co.z*h))
    for v in bm.verts:
        X, Y, Z = v.co.x, v.co.z, -v.co.y; Y, Z = Y*cx-Z*sx, Y*sx+Z*cx; X, Z = X*cy+Z*sy, -X*sy+Z*cy; v.co = B(x+X, y+Y, z+Z)
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('box', me); col.objects.link(o); P.add(o, part, c)
def spin(P, part, c, prof, at, n=24, side=1, a0=0, squash=1., sharp=40):   # 繞 X 軸：prof=[(離輪心的 x, 半徑)]
    x0, y0, z0 = at; V, F = [], []
    for x, r in prof:
        for i in range(n): a = a0+2*math.pi*i/n; V.append((x0+side*x, y0+math.sin(a)*r*squash, z0+math.cos(a)*r))
    for k in range(len(prof)-1):
        for i in range(n): F.append([k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i])
    o = new('spin', V, F); me = o.data
    # 開口旋轉面：外側朝外
    ctr = np.mean([p[1] for p in prof]); P.add(o, part, c, sharp=sharp)
def tube(P, part, c, pts, r, n=6):
    V, F = [], []
    for i, p in enumerate(pts):
        a = np.array(pts[max(0, i-1)]); b = np.array(pts[min(len(pts)-1, i+1)]); t = (b-a)/np.linalg.norm(b-a); u = np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(t, u)
        for k in range(n): q = 2*math.pi*k/n; V.append(tuple(np.array(p)+(u*math.cos(q)+w*math.sin(q))*r))
    for i in range(len(pts)-1):
        for k in range(n): F.append([i*n+k, i*n+(k+1) % n, (i+1)*n+(k+1) % n, (i+1)*n+k])
    F += [list(range(n)), list(range(len(V)-n, len(V)))]; P.add(new('tube', V, F), part, c, sharp=60)
def text(P, part, c, s, x, y, z, size, back=False, font=None):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 1
    if font: cu.font = font
    o = bpy.data.objects.new('t', cu); col.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    k = -1 if back else 1
    for v in me.vertices: v.co = B(x+k*v.co.x, y+v.co.y, z)
    q = bpy.data.objects.new('t2', me); col.objects.link(q); kill(o); P.add(q, part, c)
    p = P.p[-1]; want = np.array(B(0, 0, k)); bad = (np.cross(p[1][:, 1]-p[1][:, 0], p[1][:, 2]-p[1][:, 0])@want) < 0; p[1][bad] = p[1][bad][:, ::-1]; p[2][:] = want

# ---------------------------------------------------------------- 車身曲面
def lower_cage(s):
    h = s['L']/2; zs = [-h, -h+.10, -h+.34, s['axle'][0]-.42, s['axle'][0], s['axle'][0]+.45, -.35, .35, s['axle'][1]-.45, s['axle'][1], s['axle'][1]+.42, h-.32, h-.09, h]
    zs = sorted(zs); V, F, cr = [], [], []
    for i, z in enumerate(zs):
        w, sh, dk, lo = (pchip(s[k], z) for k in ('hw', 'sh', 'deck', 'low')); e = abs(z)/h; end = max(0, (e-.86)/.14); fr = z > 0
        pts = [(0, lo), (w-.20, lo), (w-.045-end*.05, lo+.035+end*.05), (w-.004-end*.02, lerp(lo, sh, .36)), (w, sh-.135), (w-.022, sh-.055), (w-.062-end*.02, sh), (w*.66, lerp(sh, dk, .72)), (0, dk)]
        for j, (x, y) in enumerate(pts):
            u = x/s['W']*2; q = max(0, (e-.62)/.38)**2; bow = (.23 if fr else .15)*u*u*q
            t = (y-lerp(lo, dk, .42))/(dk-lo); lean = q*((.15 if fr else .07)*max(0, t)**1.6+.10*max(0, -t)**1.5)
            V.append((x, y, z-math.copysign(bow+lean, z)))
    n = 9; m = len(zs); id_ = lambda i, j: i*n+j; mirror = {}
    base = len(V)
    for i in range(m):
        for j in range(n):
            if j in (0, n-1): mirror[id_(i, j)] = id_(i, j)
            else: x, y, z = V[id_(i, j)]; mirror[id_(i, j)] = len(V); V.append((-x, y, z))
    for i in range(m-1):
        for j in range(n-1):
            q = [id_(i, j), id_(i, j+1), id_(i+1, j+1), id_(i+1, j)]; F += [q, [mirror[k] for k in q][::-1]]
        for j, v in ((4, .55), (6, .45), (2, .35)): a, b = id_(i, j), id_(i+1, j); cr += [(a, b, v), (mirror[a], mirror[b], v)]
    for i in (0, m-1):
        cs = [id_(i, 0)]
        for j in range(1, n-1): x, y, z = V[id_(i, j)]; V.append((0, y, z+math.copysign((.19 if z > 0 else .13)*(x/s['W']*2)**2, z))); cs.append(len(V)-1)
        cs.append(id_(i, n-1))
        for j in range(n-1):
            q = [id_(i, j), id_(i, j+1), cs[j+1], cs[j]]; q = list(dict.fromkeys(q)); F += [q, [mirror.get(k, k) for k in q][::-1]]
    return new('lower', V, F, cr)
def cabin_cage(s):
    yb, H = s['yb'], s['H']; V, F, cr = [], [], []; lv = [(-.10, -.13), (.0, 0), (.34, .40), (.74, .82), (.93, 1.0)]
    rows = []
    for t, k in lv:
        y = lerp(yb, H, t); zf, zr = lerp(*s['zf'], max(k, -.05)), lerp(*s['zr'], max(k, -.05)); w = lerp(s['wb'], s['wt'], max(0, k)**1.25)+.012*math.sin(math.pi*max(0, min(1, k))); bf, br = lerp(.17, .10, max(0, k)), lerp(.12, .08, max(0, k)); d = zf-zr
        half = [(0, y, zf), (w*.62, y, zf-bf*.34), (w-.045, y, zf-bf-.02), (w, y, zf-bf-.15), (w+.006, y, zf-d*.42), (w+.004, y, zf-d*.68), (w-.004, y, zr+br+.14), (w-.05, y, zr+br+.015), (w*.6, y, zr+br*.32), (0, y, zr)]
        row = []
        for p in half: row.append(len(V)); V.append(p)
        left = [None]*len(half)
        for i, p in enumerate(half):
            if 0 < i < len(half)-1: left[i] = len(V); V.append((-p[0], p[1], p[2]))
            else: left[i] = row[i]
        rows.append((row, left))
    for a, b in zip(rows, rows[1:]):
        for sd in (0, 1):
            for i in range(9): q = [a[sd][i], a[sd][i+1], b[sd][i+1], b[sd][i]]; F.append(q if not sd else q[::-1])
    top = rows[-1]; grid = []
    # 車頂：外緣－內線－中線
    for i in range(10):
        x, y, z = V[top[0][i]]
        if i in (0, 9): grid.append(None); continue
        if i in (1, 8): grid.append((top[0][i], top[0][i], top[1][i])); continue
    def cv(x, y, z): V.append((x, y, z)); return len(V)-1
    # 內圈
    ins = {}
    for sd, sg in ((0, 1), (1, -1)):
        for i in range(2, 8): x, y, z = V[top[0][i]]; zz = z+(-.10 if i == 2 else .10 if i == 7 else 0); ins[(sd, i)] = cv(sg*(x*.66), H-.012-.028*(i in (2, 7)), zz)
    ctr = {i: cv(0, H-.022*(i in (2, 7)), V[ins[(0, i)]][2]+(.04 if i == 2 else -.04 if i == 7 else 0)) for i in range(2, 8)}
    for sd in (0, 1):
        t = top[sd]; Q = []
        for i in range(2, 7): Q += [[t[i], t[i+1], ins[(sd, i+1)], ins[(sd, i)]], [ins[(sd, i)], ins[(sd, i+1)], ctr[i+1], ctr[i]]]
        Q += [[t[1], t[2], ins[(sd, 2)]], [t[0], t[1], ins[(sd, 2)], ctr[2]], [t[8], ins[(sd, 7)], t[7]], [t[9], ctr[7], ins[(sd, 7)], t[8]]]
        F += Q if not sd else [q[::-1] for q in Q]
    for sd in (0, 1):
        for a, b in zip(rows, rows[1:]):
            for i in (2, 7): cr.append((a[sd][i], b[sd][i], .25))
        for i in range(2, 7): cr.append((top[sd][i], top[sd][i+1], .35))
    return new('cabin', V, F, cr)
def fit(o, axis, lo, hi):   # Blender 座標軸
    v = [w.co[axis] for w in o.data.vertices]; a, b = min(v), max(v)
    for w in o.data.vertices: w.co[axis] = lerp(lo, hi, (w.co[axis]-a)/(b-a))
    o.data.update()

RUB, TRIM, INT = (.022, .023, .025), (.030, .031, .033), (.062, .064, .068)
def build(vi):
    s = SPEC[vi]; P = Parts(); h = s['L']/2; W2 = s['W']/2
    low = subsurf(lower_cage(s), 2); fit(low, 0, -W2, W2); fit(low, 1, -h, h)
    cab = subsurf(cabin_cage(s), 2); z = max(v.co.z for v in cab.data.vertices); z0 = B(0, s['yb'], 0).z
    for v in cab.data.vertices:
        if v.co.z > z0: v.co.z = z0+(v.co.z-z0)*(s['H']-z0)/(z-z0)
    cab.data.update(); rl, rc = refof(low), refof(cab)
    surf = lambda ref, o, d: ref[0].ray_cast(B(*o), B(*d))
    def side_x(y, z, off=0):
        x = 0
        for r in (rl, rc):
            hit = surf(r, (2, y, z), (-1, 0, 0))[0]
            if hit: x = max(x, hit.x)
        return x+off
    def nose_z(x, y, off=0, back=False):
        k = -1 if back else 1; hit = surf(rl, (x, y, 4*k), (0, 0, -k))[0]; return (-hit.y if hit else h*k)+k*off
    # ---- 車窗
    yb, H = s['yb'], s['H']; y0, y1 = yb+.055, H-.118
    zf = lambda y: lerp(*s['zf'], (y-yb)/(H-yb)); zr = lambda y: lerp(*s['zr'], (y-yb)/(H-yb)); fp, rp = .335, (.36 if vi != 1 else .30)
    bp, qp = s['bp'], s['qp']; ym = lerp(y0, y1, .5)
    front = [(zf(y0)-fp-.03, y0, .03), (bp+.045, y0+.004, .02), (bp+.030, y1+.012, .02), (zf(y1)-fp+.075, y1, .05)]
    qt = max(qp+.045, zr(y1)+(.30 if vi == 0 else .24)); rear = [(bp-.045, y0+.004, .02), (qp, y0+.012, .02), (qt, y1-.004, .05), (bp-.050, y1+.012, .02)]
    qr = [(qp-.055, y0+.014, .015), (zr(y0+.05)+rp-.03, y0+.05, .03), (zr(y1-.10)+rp+.02, y1-.085, .05), (qp-.012, y1-.012, .03)]
    sides = [rounded(p, .03) for p in ((front, rear) if vi == 0 else (front, rear, qr))]
    yw, yt = yb+.045, H-.085; wt = s['wt']
    screen = rounded([(-s['wb']+.115, yw, .05), (s['wb']-.115, yw, .05), (wt-.075, yt, .07), (-wt+.075, yt, .07)], .05)
    yr0 = yb+(.10 if vi == 0 else .06); rw = rounded([(-s['wb']+.17, yr0, .06), (s['wb']-.17, yr0, .06), (wt-.10, yt-.01, .07), (-wt+.10, yt-.01, .07)], .05)
    cuts = [(p, 'x', -2, 2) for p in sides]+[(screen, 'z', s['zf'][1]+.01, 3), (rw, 'z', -3, s['zr'][1]+(.05 if vi == 1 else -.01))]
    way = lambda c, n: abs(n.x) > .55 if c[1] == 'x' else (abs(n.x) < .72 and n.y*(1 if c[2] < 0 else -1) > .15)   # 只留朝那一面的部分
    skin = solid(cab, .030)
    for c in cuts: k = prism(*c); boolean(skin, k); kill(k)
    k = prism([(-3, -1), (3, -1), (3, yb-.07), (-3, yb-.07)], 'x', -2, 2); boolean(skin, k); kill(k)
    def paint_keep(ref, d=.004):
        def f(c, n):
            loc, fn, i, dist = ref[0].find_nearest(B(*c)); return dist < d or abs(fn.dot(n)) < .7
        return f
    P.add(copy(skin), 'body', (.96,)*3, rc, 950, paint_keep(rc))
    P.add(skin, 'dark', (.30, .29, .27), None, 160, lambda c, n: (lambda r: r[3] > .025 and r[1].dot(n) < -.7)(rc[0].find_nearest(B(*c))))   # 車頂內襯
    for c in cuts:
        k = prism(*c); g = solid(cab, .004, -.009); boolean(g, k, 'INTERSECT'); kill(k)
        P.add(g, 'glass', (.05, .062, .066), None, 150 if c[1] == 'x' else 130, lambda c_, n, c=c: rc[0].find_nearest(B(*c_))[1].dot(n) > .6 and way(c, n), sharp=60)
        # 橡膠框：外圈多 14 mm，比烤漆高 1.5 mm
        big, sm = prism(grow(c[0], .013), *c[1:]), prism(grow(c[0], -.012), *c[1:]); r = solid(cab, .003, .0018); boolean(r, big, 'INTERSECT'); boolean(r, sm); kill(big, sm)
        P.add(r, 'dark', RUB, None, 120, lambda c_, n, c=c: rc[0].find_nearest(B(*c_))[1].dot(n) > .5 and way(c, n), sharp=60)
    # B 柱黑飾板
    k = prism([(bp-.055, y0-.004), (bp+.055, y0-.004), (bp+.042, y1+.018), (bp-.062, y1+.018)], 'x', -2, 2); r = solid(cab, .003, .0014); boolean(r, k, 'INTERSECT'); kill(k); P.add(r, 'dark', RUB, None, 40, lambda c_, n: rc[0].find_nearest(B(*c_))[1].dot(n) > .5)
    # ---- 下車身：挖輪拱、駕駛艙、車燈與進氣口
    shell = solid(low, .035); ops = []
    for az in s['axle']:
        ring = [(az+s['arch']*math.cos(a), s['R']+.012+s['arch']*math.sin(a)) for a in np.linspace(0, math.pi, 19)]; ops.append((ring+[(az-s['arch'], -.2), (az+s['arch'], -.2)], 'x', W2-.36, 2)); ops.append((ops[-1][0], 'x', -2, -W2+.36))
    # 輪廓俯視的艙口
    zc0, zc1 = s['zf'][0]-.17, s['zr'][0]+.20; ww = s['wb']-.055
    ops.append((rounded([(-ww, zc1), (ww, zc1), (ww, zc0-.12), (ww*.6, zc0), (-ww*.6, zc0), (-ww, zc0-.12)], .06), 'y', yb-.30, 3))
    F = s['face']; dk = lambda z: pchip(s['deck'], z); sh = pchip(s['sh'], h-.12)
    if F == 'sedan': lamp = [(.36, sh-.035), (.86, sh+.045), (.90, sh-.03), (.80, sh-.085), (.40, sh-.075)]; grille = [(-.30, sh-.02), (.30, sh-.02), (.31, sh-.065), (-.31, sh-.065)]; intake = [(-.56, .505), (.56, .505), (.48, .335), (-.48, .335)]
    elif F == 'hatch': lamp = [(.40, sh+.01), (.78, sh+.115), (.86, sh+.05), (.80, sh-.085), (.50, sh-.095), (.41, sh-.06)]; grille = [(-.35, sh+.0), (.35, sh+.0), (.36, sh-.055), (-.36, sh-.055)]; intake = [(-.52, .52), (.52, .52), (.44, .33), (-.44, .33)]
    else: lamp = [(.44, sh+.015), (.88, sh+.06), (.90, sh+.0), (.78, sh-.055), (.45, sh-.045)]; grille = [(-.40, sh+.02), (.40, sh+.02), (.37, .60), (.24, .53), (-.24, .53), (-.37, .60)]; intake = [(-.58, .485), (.58, .485), (.50, .385), (-.50, .385)]
    sr = pchip(s['sh'], -h+.12); tail = [(.40, sr-.005), (.90, sr+.0), (.92, sr-.13), (.70, sr-.14), (.42, sr-.075)] if F != 'hatch' else [(.50, sr+.0), (.86, sr+.0), (.88, sr-.24), (.66, sr-.22), (.54, sr-.08)]
    lampR, tailR = rounded(lamp, .02, 3), rounded(tail, .02, 3); zi = h-.62
    fr = [(lampR, 'lamp'), (mir(lampR), 'lamp'), (rounded(grille, .02, 2), 'grille'), (rounded(intake, .03, 2), 'grille')]; bk = [(tailR, 'tail'), (mir(tailR), 'tail')]
    for p, _ in fr: ops.append((p, 'z', zi, 4))
    for p, _ in bk: ops.append((p, 'z', -4, -zi))
    for o_ in ops: k = prism(*o_); boolean(shell, k); kill(k)
    clad = s['clad']
    P.add(shell, 'body', (.96,)*3, rl, 2300, paint_keep(rl))
    front_only = lambda c_, n: (lambda r: r[1].dot(n) > .5)(rl[0].find_nearest(B(*c_)))
    def patch(poly, rng, off, th, part, c, tgt, sharp=60):
        k = prism(poly, 'z', *rng); g = solid(low, th, off); boolean(g, k, 'INTERSECT'); kill(k); P.add(g, part, c, None, tgt, front_only, sharp=sharp)
    FR, BK = (zi, 4), (-4, -zi)
    for p, kind in fr:
        sg = 1 if np.mean([q[0] for q in p]) > 0 else -1
        if kind == 'lamp':
            patch(p, FR, -.050, .003, 'dark', (.035, .037, .040), 60)                    # 燈室底
            patch(p, FR, -.004, .003, 'glass', (.075, .082, .086), 70)                      # 燈殼
            cx = np.mean([q[0] for q in p]); cy = np.mean([q[1] for q in p])
            ax_ = [abs(q[0]) for q in p]; a_, b_ = min(ax_), min(max(ax_), .80)
            def span(x):
                ys = [lerp(u[1], v[1], (x-u[0])/(v[0]-u[0])) for u, v in zip(p, p[1:]+p[:1]) if (u[0]-x)*(v[0]-x) < 0]; return (min(ys), max(ys)) if len(ys) > 1 else (cy, cy)
            for f_ in (.24, .50, .76):
                x = sg*lerp(a_, b_, f_); lo_, hi_ = span(x); r = min(.034, (hi_-lo_)*.36); y = (lo_+hi_)/2+.004; zz = nose_z(x, y, -.050)
                V, Fa = [], []; n = 12
                for d, rr in ((0, r*1.25), (.020, r*1.2), (.021, r), (.010, r*.94)): V += [(x+rr*math.cos(a), y+rr*math.sin(a), zz+d) for a in np.linspace(0, 2*math.pi, n, endpoint=False)]
                for k in range(3): Fa += [[k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i] for i in range(n)]
                P.add(new('ring', V, Fa), 'metal', (.55, .57, .58))
                V = [(x, y, zz+.026)]+[(x+q*r*math.cos(a), y+q*r*math.sin(a), zz+d) for q, d in ((.55, .022), (.95, .010)) for a in np.linspace(0, 2*math.pi, n, endpoint=False)]
                P.add(new('lens', V, [[0, 1+i, 1+(i+1) % n] for i in range(n)]+[[1+i, 1+n+i, 1+n+(i+1) % n, 1+(i+1) % n] for i in range(n)]), 'lights', (.70, .76, .80), sharp=80)
            # 日行燈條沿下緣
            lo_pts = sorted([(q[0], q[1]) for q in grow(p, -.013)], key=lambda q: abs(q[0])); xs = np.linspace(abs(lo_pts[0][0])+.01, abs(lo_pts[-1][0])-.02, 7); pg = grow(p, -.014)
            def low_y(xq):
                ys = []
                for a, b in zip(pg, pg[1:]+pg[:1]):
                    if (abs(a[0])-xq)*(abs(b[0])-xq) <= 0 and abs(abs(a[0])-abs(b[0])) > 1e-6: ys.append(lerp(a[1], b[1], (xq-abs(a[0]))/(abs(b[0])-abs(a[0]))))
                return min(ys) if ys else cy
            tube(P, 'lights', (.86, .90, .93), [(sg*x, low_y(x)+.006, nose_z(sg*x, low_y(x)+.006, -.020)) for x in xs], .0065, 5)
        else:
            patch(p, FR, -.055, .003, 'dark', (.012, .012, .013), 60)
            ys = [q[1] for q in p]; a, b = min(ys), max(ys); n = max(1, int((b-a)/.030))
            for i in range(1, n+1):
                y = a+(b-a)*i/(n+1); xs = []
                for u, v in zip(p, p[1:]+p[:1]):
                    if (u[1]-y)*(v[1]-y) < 0: xs.append(lerp(u[0], v[0], (y-u[1])/(v[1]-u[1])))
                if len(xs) >= 2: tube(P, 'dark', TRIM, [(x, y, nose_z(x, y, -.022)) for x in np.linspace(min(xs), max(xs), 6)], .0055, 3)
            ring = p[::2]+[p[0]]; tube(P, 'metal' if (b > .56) else 'dark', (.42, .44, .45) if b > .56 else TRIM, [(x, y, nose_z(x, y, -.001)) for x, y in ring], .0055, 4)
    for p, _ in bk:
        patch(p, BK, -.030, .003, 'dark', (.10, .012, .010), 60); patch(p, BK, -.003, .003, 'glass', (.42, .018, .014), 70)
        cx = np.mean([q[0] for q in p]); cy = np.mean([q[1] for q in p]); sg = 1 if cx > 0 else -1
        q = [(max(-.77, min(.77, x)), y) for x, y in grow(p, -.022)[::2]]; q = [a for i, a in enumerate(q) if math.dist(a, q[i-1]) > .004]; tube(P, 'lights', (.75, .05, .035), [(x, y, nose_z(x, y, -.014, True)) for x, y in q+[q[0]]], .0075, 4)
        box(P, 'lights', (.80, .42, .10), sg*min(abs(cx), .66)-sg*.03, cy, nose_z(cx, cy, -.012, True), .07, .024, .012, .003)
    # ---- 板縫：貼著曲面的 5 mm 深色細帶
    def seam(pts, fn, w=.0028, c=(.010, .010, .011)):
        V, F_ = [], []; pts = [np.array(p, float) for p in pts]
        for i, p in enumerate(pts):
            t = pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]; t = t/np.linalg.norm(t); nrm = np.array([-t[1], t[0]])
            for k in (-1, 1): q = p+nrm*w*k; V.append(fn(q))
        F_ = [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(len(pts)-1)]; o = new('seam', V, F_); P.add(o, 'dark', c)
        T, N = P.p[-1][1], P.p[-1][2]; mid = T.mean((1, 2)) if False else None
        for ti in range(len(T)):
            g = T[ti].mean(0); r = min((rr[0].find_nearest(Vector(g)) for rr in (rl, rc)), key=lambda q: q[3]); fn_ = np.array(r[1]); 
            if np.cross(T[ti][1]-T[ti][0], T[ti][2]-T[ti][0])@fn_ < 0: T[ti] = T[ti][::-1]
            N[ti][:] = fn_
    line = lambda pts, n=7: [tuple(lerp(np.array(a, float), np.array(b, float), t)) for a, b in zip(pts, pts[1:]) for t in np.linspace(0, 1, n, endpoint=False)]+[tuple(pts[-1])]
    bot = pchip(s['low'], 0)+.075; a0, a1 = s['axle']
    fd = zf(y0)-fp+.06
    for sg in (1, -1):
        sd = lambda q: (sg*side_x(q[1], q[0], .0016), q[1], q[0])
        seam(line([(bp, y0-.01), (bp, .62), (bp+.02, bot)], 8), sd)
        seam(line([(fd, yb-.02), (min(fd+.02, a1-s['arch']-.05), .60), (min(fd, a1-s['arch']-.06), bot)], 8), sd)
        ra = a0+s['arch']+.05; seam(line([(max(qp-.03, a0+.06), y0-.01), (max(qp-.02, a0+.10), .80), (ra+.03, .60), (ra+.05, bot)], 7), sd)
        seam(line([(ra+.05, bot), (min(fd, a1-s['arch']-.06), bot)], 14), sd)
        for zc in ((bp+.17), (max(qp, a0+.1)+.13)):
            y = yb-.085; x = side_x(y, zc)
            box(P, 'dark', (.02, .02, .021), sg*(x-.004), y, zc, .012, .036, .150, .004); box(P, 'body', (.96,)*3, sg*(x+.020), y+.004, zc, .014, .024, .175, .006)
            for e in (-.075, .075): box(P, 'body', (.96,)*3, sg*(x+.008), y+.004, zc+e, .022, .020, .022, .005)
        # 後視鏡
        mz = zf(y0)-fp-.05; mx = side_x(y0+.02, mz); mb = min(.105, .945-mx)
        box(P, 'dark', TRIM, sg*(mx+.02), y0+.015, mz, .075, .022, .050, .006); m0 = new('mir', [(sg*(mx+.03+u*mb*1.45), y0+.075+v*.062*(1-.18*u), mz+.0+w*(.052 if w > 0 else .048)*(1-.25*u)-u*.02) for u in (0, 1) for v in (-1, 1) for w in (-1, 1)], [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], [(a, b, .5) for a, b in ((0, 2), (0, 4), (2, 6), (4, 6))]); P.add(subsurf(m0, 1), 'body', (.96,)*3, sharp=70)
        box(P, 'glass', (.12, .14, .15), sg*(mx+.03+mb*.72), y0+.073, mz-.046, mb*1.0, .085, .003, .001)
        # 側裙與輪拱飾邊
        box(P, 'dark', TRIM, sg*(side_x(bot+.02, 0)-.022), bot-.035, (a0+a1)/2, .050, .060, a1-a0-2*s['arch']-.02, .012)
        for az in s['axle']:
            wd = .058 if clad else .012; pts = np.linspace(-.05 if not clad else -.08, math.pi+(.05 if not clad else .08), 15); V, F_ = [], []
            for a in pts:
                for r, off in ((s['arch']-.004, -.030), (s['arch']-.004, .006 if clad else .003), (s['arch']+wd, .008 if clad else .003), (s['arch']+wd+.004, -.004)):
                    z_, y_ = az+r*math.cos(a), max(s['R']+.012+r*math.sin(a), pchip(s['low'], az)+.02); V.append((sg*(side_x(max(y_, .30), z_)+off), y_, z_))
            for i in range(len(pts)-1): F_ += [[i*4+j, i*4+j+1, i*4+j+5, i*4+j+4] for j in range(3)]
            o = new('lip', V, F_); P.add(o, 'dark' if clad else 'body', TRIM if clad else (.93,)*3, sharp=50)
            # 內擋泥板
            V, F_ = [], []; rr = s['arch']+.004
            for a in np.linspace(-.1, math.pi+.1, 13): V += [(sg*(W2-.03), s['R']+.012+rr*math.sin(a), az+rr*math.cos(a)), (sg*(W2-.40), s['R']+.012+rr*math.sin(a), az+rr*math.cos(a))]
            F_ = [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(12)]+[[2*i+1 for i in range(13)]]; P.add(new('liner', V, F_), 'dark', (.016, .016, .017)); T = P.p[-1]
            c0 = np.array(B(sg*(W2-.2), s['R'], az))
            for ti in range(len(T[1])):
                if np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])@(c0-T[1][ti].mean(0)) < 0: T[1][ti] = T[1][ti][::-1]; 
                n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0]); T[2][ti][:] = n_/(np.linalg.norm(n_)+1e-12)
            wheel(P, s, sg, az)
    # 引擎蓋、行李廂、保險桿接縫
    def top(q):
        x, z = q; hit = surf(rl, (x, 3, z), (0, -1, 0))[0]; y = hit.z if hit else dk(z); hc = surf(rc, (x, 3, z), (0, -1, 0))[0]
        if hc and hc.z > y and z < 0: y = hc.z
        return (x, y+.0016, z)
    hw_ = lambda z: pchip(s['hw'], z)
    for sg in (1, -1): seam(line([(sg*(s['wb']-.03), s['zf'][0]-.10), (sg*(hw_(1.5)-.115), 1.5), (sg*(hw_(h-.42)-.13), h-.42)], 7), top)
    zb = h-.40; seam([(x, zb+.10*(1-(x/.75)**2)) for x in np.linspace(-(hw_(h-.42)-.13), hw_(h-.42)-.13, 15)], top)
    bk_ = lambda q: (q[0], q[1], nose_z(q[0], q[1], .0016, True)); fr_ = lambda q: (q[0], q[1], nose_z(q[0], q[1], .0016))
    yl = .60 if F != 'cross' else .64
    seam([(x, yl) for x in np.linspace(-.62, .62, 13)], bk_)
    for sg in (1, -1): seam(line([(sg*.62, yl), (sg*.66, tail[-1][1]-.02)], 5), bk_)
    # ---- 車牌
    try: zh = bpy.data.fonts.load(FONT, check_existing=True)
    except Exception: zh = None
    for back in (False, True):
        y = (.500 if F == 'sedan' else .515 if F == 'hatch' else .475) if not back else (.74 if F != 'cross' else .78); k = -1 if back else 1; z_ = nose_z(0, y, .012, back)
        box(P, 'dark', TRIM, 0, y, z_-k*.004, .345, .180, .010, .004); box(P, 'lights', (.80, .81, .78), 0, y, z_+k*.002, .330, .165, .004, .001)
        num = ('27-81', '40-63', '18-05')[vi]; text(P, 'dark', (.02, .10, .05), ('港 330', '灣 501', '北 302')[vi], 0, y+.050, z_+k*.0052, .042, back, zh); text(P, 'dark', (.02, .10, .05), num, 0, y-.022, z_+k*.0052, .105, back, zh)
    # 保險桿下巴、後下護板、排氣管、反光片
    for back in (False, True):
        k = -1 if back else 1; yy = pchip(s['low'], k*h)+.03
        V = []; xs = np.linspace(-.50, .50, 9)
        for x in xs: V += [(x, yy+.055, nose_z(x, yy+.075, .003, back)), (x, yy-.015, nose_z(x, yy+.075, -.015, back)), (x, yy-.02, nose_z(x, yy+.075, -.16, back))]
        P.add(new('lip', V, [[i*3+j, i*3+j+1, i*3+j+4, i*3+j+3] for i in range(8) for j in range(2)]), 'dark', TRIM, sharp=50); T = P.p[-1]
        for ti in range(len(T[1])):
            n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0]); want = np.array(B(0, -.6, k))
            if n_@want < 0: T[1][ti] = T[1][ti][::-1]; T[2][ti] = -T[2][ti][::-1]
            if T[2][ti].mean(0)@want < 0: T[2][ti] *= -1
    for sg in (1, -1): y = .50 if F != 'cross' else .56; box(P, 'lights', (.45, .03, .02), sg*.60, y, nose_z(sg*.60, y, .002, True), .11, .030, .010, .003, ry=-sg*-.25)
    tube(P, 'metal', (.40, .39, .37), [(.46, .25, -h+.30), (.46, .245, -h+.06)], .026, 12)
    # 雨刷、鯊魚鰭、底盤
    for sg, a in ((.10, .52), (-.52, .46)):
        pts = []
        for t in np.linspace(0, 1, 6):
            x = sg+t*a; y = yw+.012+t*.03; hit = surf(rc, (x, y, 4), (0, 0, -1))[0]; pts.append((x, y, (-hit.y if hit else s['zf'][0])+.012))
        tube(P, 'dark', RUB, pts, .006, 4)
    box(P, 'body', (.96,)*3, 0, H-.022, s['zr'][1]+.16, .030, .05, .13, .010, rx=.12, taper=.35)
    box(P, 'dark', (.02, .02, .021), 0, .235 if not clad else .285, 0, s['W']-.34, .06, s['L']-.75, .01)
    interior(P, s)
    return P, s
def wheel(P, s, sg, az):
    R = s['R']; cx = sg*(s['W']/2-.125); at = (cx, R, az); r = R*.70
    spin(P, 'dark', (.020, .020, .021), [(-.102, r-.004), (-.106, R-.030), (-.082, R-.004), (-.030, R), (.040, R), (.078, R-.005), (.098, R-.026), (.104, R-.055), (.102, r+.020), (.096, r+.002)], at, 24, sg, sharp=50)
    M, D = (.60, .62, .63), (.10, .105, .11)
    spin(P, 'metal', M, [(.095, r+.006), (.099, r+.004), (.084, r-.016)], at, 24, sg, sharp=50); spin(P, 'metal', (.22, .23, .24), [(.084, r-.016), (-.09, r-.028)], at, 16, sg)
    T = P.p[-1]; c0 = np.array(B(*at))
    for ti in range(len(T[1])):
        g = T[1][ti].mean(0); w = c0-g; w[0] = 0; n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])
        if n_@w < 0: T[1][ti] = T[1][ti][::-1]; T[2][ti] = T[2][ti][::-1]
        if T[2][ti].mean(0)@w < 0: T[2][ti] *= -1
    spin(P, 'metal', (.30, .30, .30), [(.020, r*.40), (.022, r*.80), (.010, r*.80)], at, 20, sg); spin(P, 'dark', (.02, .02, .02), [(.004, .0), (.004, r*.98)], at, 16, sg)   # 煞車盤、擋板
    N = 5 if s['face'] != 'sedan' else 7; tw = .13 if N == 5 else .10
    for i in range(N):
        a = 2*math.pi*i/N+.3
        for t in ((-tw, tw) if N == 5 else (0,)):
            V = []
            for q, wd, dp in ((.13, .030, .070), (.55, .021, .078), (.955, .019, .090)):
                ca = a+t*(.35+q*.9); c, sn = math.cos(ca), math.sin(ca); rr = r*q
                for w, d in ((-wd, -.030), (-wd*.72, 0), (wd*.72, 0), (wd, -.030)): V.append((cx+sg*(dp+d), R+rr*sn+w*c, az+rr*c-w*sn))
            P.add(new('spoke', V, [[k*4+j, k*4+j+1, k*4+j+5, k*4+j+4] for k in range(2) for j in range(3)]), 'metal', M, sharp=30); T = P.p[-1]; want = np.array([sg, 0, 0.])
            for ti in range(len(T[1])):
                n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])
                if n_@want < 0: T[1][ti] = T[1][ti][::-1]; T[2][ti] = T[2][ti][::-1]
                if T[2][ti].mean(0)@want < 0: T[2][ti] *= -1
    spin(P, 'metal', M, [(.040, r*.27), (.074, r*.25), (.078, r*.21)], at, 14, sg); spin(P, 'dark', D, [(.078, r*.21), (.082, r*.15), (.082, 0)], at, 14, sg)
def interior(P, s):
    fy = .30; yb = s['yb']; w = s['wb']-.09; fz, rz = s['zf'][0]-.35, s['zr'][0]+.35; C, F = INT, (.105, .102, .098)
    box(P, 'dark', (.018,)*3, 0, fy, (fz+rz)/2, 2*w, .03, fz-rz, 0)
    for sg in (1, -1): box(P, 'dark', C, sg*(w+.005), (fy+yb)/2+.03, (fz+rz)/2, .05, yb-fy+.02, fz-rz, .01)
    box(P, 'dark', C, 0, yb-.085, fz+.02, 2*w-.02, .21, .36, .05); box(P, 'dark', (.02,)*3, 0, yb+.015, fz-.10, .26, .11, .02, .006); box(P, 'dark', C, 0, .50, .10, .22, .26, .95, .03)
    for x in (.37, -.37):
        box(P, 'dark', F, x, .50, -.02, .50, .16, .52, .05, rx=-.08); box(P, 'dark', F, x, .82, -.34, .48, .62, .13, .05, rx=-.22, taper=.82); box(P, 'dark', F, x, 1.17 if s['H'] > 1.45 else 1.12, -.43, .25, .15, .09, .035, rx=-.18)
    zb = max(s['zr'][0]+.72, -1.18); box(P, 'dark', F, 0, .50, zb+.32, 2*w-.12, .17, .50, .05); box(P, 'dark', F, 0, .80, zb+.03, 2*w-.12, .56, .13, .05, rx=-.28)
    for x in (.34, -.34): box(P, 'dark', F, x, 1.09, zb-.06, .24, .13, .08, .03, rx=-.2)
    # 右駕方向盤（車頭朝 +Z，駕駛的右手邊是 −X）
    c = np.array([-.37, yb-.01, fz-.24]); u = np.array([1, 0, 0]); v = np.array([0, .88, .47]); tube(P, 'dark', (.025,)*3, [tuple(c+(u*math.cos(a)+v*math.sin(a))*.178) for a in np.linspace(0, 2*math.pi, 17)], .013, 5); box(P, 'dark', (.03,)*3, *c, .13, .10, .04, .02, rx=.5); tube(P, 'dark', (.03,)*3, [tuple(c-u*.17), tuple(c+u*.17)], .012, 4); tube(P, 'dark', (.02,)*3, [tuple(c), (c[0], c[1]-.12, c[2]+.24)], .025, 6)
    tube(P, 'dark', RUB, [(0, s['H']-.085, s['zf'][1]+.02), (0, s['H']-.14, s['zf'][1]+.02)], .008, 4); box(P, 'dark', RUB, 0, s['H']-.155, s['zf'][1]+.02, .22, .055, .02, .008)

# ---------------------------------------------------------------- 合併、烘頂點遮蔽、輸出
import time
KEEP = []
for vi in ONLY:
    t0 = time.time(); P, s = build(vi); parts = ['body', 'dark', 'metal', 'glass', 'lights']; objs = []
    for name in parts:
        T = [p for p in P.p if p[0] == name]; tri = np.concatenate([p[1] for p in T]); nor = np.concatenate([p[2] for p in T]); c = np.concatenate([p[3] for p in T])
        area = np.linalg.norm(np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]), axis=1); ok = area > 2e-8; tri, nor, c = tri[ok], nor[ok], c[ok]
        # 三角形繞向跟法線一致
        fl = np.einsum('ij,ij->i', np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]), nor.mean(1)) < 0; tri[fl] = tri[fl][:, ::-1]; nor[fl] = nor[fl][:, ::-1]; c[fl] = c[fl][:, ::-1]
        key = np.round(np.concatenate([tri.reshape(-1, 3)*5000, nor.reshape(-1, 3)*200, c.reshape(-1, 3)*400], 1)).astype(np.int64); _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
        v = tri.reshape(-1, 3)[idx]; n = nor.reshape(-1, 3)[idx]; cc = c.reshape(-1, 3)[idx]; f = inv.reshape(-1, 3); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        me = bpy.data.meshes.new(f'v{vi}_{name}'); me.from_pydata([tuple(x) for x in v], [], [tuple(int(k) for k in x) for x in f]); me.update()
        for p in me.polygons: p.use_smooth = True
        me.normals_split_custom_set_from_vertices([tuple(x) for x in n])
        ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([np.ones((len(v), 3)), np.ones((len(v), 1))], 1).ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0
        o = bpy.data.objects.new(f'v{vi}_{name}', me); col.objects.link(o); m = bpy.data.materials.new(name); me.materials.append(m); o['c'] = 1; objs.append((o, cc, len(f)))
    # 環境遮蔽烘到頂點（含地面）
    g = new('ground', [(-6, 0, -6), (6, 0, -6), (6, 0, 6), (-6, 0, 6)], [[0, 3, 2, 1]]); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = .9
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
        for d in pr.devices: d.use = d.type == 'OPTIX'
        sc.cycles.device = 'GPU'
    except Exception as e: print('CPU bake', e)
    for o in col.objects: o.hide_render = not (o.name == g.name or o in [q[0] for q in objs]); o.select_set(False)
    for o, cc, _ in objs:
        if o.name.endswith('glass'): o.hide_render = True
    sc.render.bake.target = 'VERTEX_COLORS'
    for o, cc, nt in objs:
        o.hide_render = False; bpy.context.view_layer.objects.active = o; o.select_set(True)
        if not o.name.endswith(('glass', 'lights')): bpy.ops.object.bake(type='AO')
        o.select_set(False); a = np.empty(len(o.data.vertices)*4, np.float32); ca = o.data.color_attributes['Color']; ca.data.foreach_get('color', a); a = a.reshape(-1, 4); ao = np.clip(a[:, :3].mean(1), 0, 1)
        ao = .16+.84*ao**.85 if o.name.endswith('body') else .30+.70*ao**.8
        if o.name.endswith(('glass', 'lights')): ao[:] = 1
        a[:, :3] = cc*ao[:, None]; a[:, 3] = 1; ca.data.foreach_set('color', a.ravel())
        if o.name.endswith('glass'): o.hide_render = True
    kill(*[o for o in list(col.objects) if not o.get('c')]); KEEP += objs
    co = np.array([v.co for o, _, _ in objs for v in o.data.vertices]); print('CAR', vi, {o.name: n for o, _, n in objs}, 'TRIS', sum(n for *_, n in objs), 'BOUNDS', co.min(0).round(3), co.max(0).round(3), round(time.time()-t0, 1), 's', flush=True)
for o, _, _ in KEEP: o.hide_render = False; o.hide_set(False); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT+'/cars.glb', export_format='GLB', use_selection=True, export_materials='NONE', export_vertex_color='ACTIVE', export_yup=True, export_texcoords=False, export_animations=False)
print('SIZE', os.path.getsize(OUT+'/cars.glb'))

# ---------------------------------------------------------------- 預覽
sc = bpy.context.scene; PAINT = [(.40, .035, .028), (.62, .64, .62), (.05, .10, .16)]
def shade(name, c, r, m, coat=0, alpha=1):
    M = bpy.data.materials.new(name); M.use_nodes = True; nt = M.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; nt.links.new(a.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*c, 1); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; b.inputs['Coat Weight'].default_value = coat; b.inputs['Alpha'].default_value = alpha; return M
for i, vi in enumerate(ONLY):
    for o, _, _ in KEEP:
        if not o.name.startswith(f'v{vi}_'): continue
        k = o.name.split('_')[1]; o.location.x = i*2.6; o.data.materials.clear(); o.data.materials.append({'body': lambda: shade('p', PAINT[vi], .3, .3, 1), 'dark': lambda: shade('d', (1,)*3, .75, 0), 'metal': lambda: shade('m', (1,)*3, .28, .8), 'glass': lambda: shade('g', (1,)*3, .04, 0, 1, .6), 'lights': lambda: shade('l', (1,)*3, .2, 0)}[k]())
new('gnd', [(-40, 0, -40), (40, 0, -40), (40, 0, 40), (-40, 0, 40)], [[0, 3, 2, 1]]).data.materials.append(shade('gr', (.16,)*3, .7, 0))
w = sc.world; w.use_nodes = True; nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); rp_ = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], rp_.inputs[0]); nt.links.new(rp_.outputs[0], bg.inputs[0])
e = rp_.color_ramp.elements; e[0].position = .48; e[0].color = (.05, .05, .055, 1); e[1].position = 1; e[1].color = (.35, .5, .75, 1); q = e.new(.52); q.color = (.9, .85, .75, 1)
L = bpy.data.lights.new('sun', 'SUN'); L.energy = 3; L.angle = .02; lo = bpy.data.objects.new('sun', L); lo.rotation_euler = (.8, .3, .6); col.objects.link(lo)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); col.objects.link(co); sc.camera = co; sc.render.resolution_x, sc.render.resolution_y = 1600, 800; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'
for q_ in rp_.color_ramp.elements: q_.color = [min(1, k*1.6) for k in q_.color[:3]]+[1]
mid = (len(ONLY)-1)*1.3; d = 1 if len(ONLY) > 1 else .62
for i, (eye, at) in enumerate((((mid+5.2*d, 1.9*d, 8.4*d), (mid, .62, .2)), ((mid-5.6*d, 2.0*d, -8*d), (mid, .62, -.2)))):
    co.location = B(*eye); co.rotation_euler = (B(*at)-B(*eye)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = 42; sc.render.filepath = OUT+f'/cars_{i}.png'; bpy.ops.render.render(write_still=True)
