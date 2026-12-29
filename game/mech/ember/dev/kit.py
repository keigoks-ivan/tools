# 模型工具：方塊、圓柱、鋼樑、薄片，和輸出（頂點位置＋顏色＋遮蔽；法線在著色器裡算）。各章的 *-src/*.py 共用
import bpy, bmesh, sys, math, random, json, struct
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
OUT = sys.argv[sys.argv.index('--') + 1]
P = {}
def put(name, k, field=None, ground=True): P[name] = (k, field, ground)
V = Vector; R = random.Random(7)
rr = R.uniform
RUST = [(.30, .14, .07), (.36, .18, .09), (.24, .12, .07), (.42, .23, .12), (.19, .11, .08), (.33, .20, .13)]
STEEL = [(.34, .34, .33), (.24, .25, .26), (.45, .44, .42), (.16, .16, .17)]
PAINT = [(.22, .33, .36), (.18, .27, .22), (.55, .53, .47), (.50, .37, .10), (.13, .20, .33), (.38, .40, .40), (.29, .33, .24), (.44, .30, .20), (.60, .58, .52)]
def jit(c, k=.18): f = 1 + rr(-k, k); return tuple(max(0, min(1, x * f * (1 + rr(-.05, .05)))) for x in c)
def pick(p=.42): return jit(R.choice(PAINT)) if R.random() < p else jit(R.choice(RUST if R.random() < .72 else STEEL))

class Kit:
    def __init__(s): s.v = []; s.c = []; s.f = []
    def add(s, vs, fs, col, M=None):
        n = len(s.v); M = M or Matrix()
        for i, p in enumerate(vs): s.v.append(M @ V(p)); s.c.append(col[i] if isinstance(col, list) else col)
        for f in fs: s.f.append(tuple(n + i for i in f))
    def box(s, at, size, col, rot=(0, 0, 0), taper=1.0, M=None, bevel=0):
        x, y, z = (k / 2 for k in size); t = taper
        if bevel:
            b = bevel; vs = []; fs = []
            for sz, k in ((-z, 1), (z, t)):
                for px, py in ((-x + b, -y), (x - b, -y), (x, -y + b), (x, y - b), (x - b, y), (-x + b, y), (-x, y - b), (-x, -y + b)): vs.append((px * k, py * k, sz))
            fs = [tuple(range(7, -1, -1)), tuple(range(8, 16))] + [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)]
        else:
            vs = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x * t, -y * t, z), (x * t, -y * t, z), (x * t, y * t, z), (-x * t, y * t, z)]
            fs = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        s.add(vs, fs, col, (M or Matrix()) @ Matrix.LocRotScale(V(at), Euler(rot), None))
    def cyl(s, a, b, r0, col, r1=None, n=10, cap=True, M=None):
        a, b = V(a), V(b); r1 = r0 if r1 is None else r1; d = b - a; L = d.length; q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); q.translation = a
        vs = [(math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r, z) for z, r in ((0, r0), (L, r1)) for i in range(n)]
        fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        if cap: fs += [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
        s.add(vs, fs, col, (M or Matrix()) @ q)
    def bar(s, a, b, w, h, col, M=None):   # 兩點之間的方樑
        a, b = V(a), V(b); d = b - a; q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); q.translation = (a + b) / 2; s.box((0, 0, 0), (w, h, d.length), col, M=(M or Matrix()) @ q)
    def ibeam(s, L, w, h, t, col, M):
        s.box((0, 0, 0), (t, h, L), col, M=M); s.box((0, h / 2, 0), (w, t, L), col, M=M); s.box((0, -h / 2, 0), (w, t, L), col, M=M)
    def grid(s, nx, ny, fn, col, M):   # 薄片：單層，材質畫雙面
        vs = [fn(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
        fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
        s.add(vs, fs, col, M)

def rot(): return Euler((rr(-.55, .55), rr(-.55, .55), rr(0, math.tau))).to_matrix().to_4x4()
def at(p, M): M = M.copy(); M.translation = V(p); return M
def export():
    dirs = []
    for i in range(20): z = (i + .5) / 20; a = i * 2.39996; r = math.sqrt(1 - z * z); dirs.append(V((math.cos(a) * r, math.sin(a) * r, z)))
    blob = bytearray(); head = {}
    for name, (k, field, ground) in P.items():
        bm = bmesh.new(); vs = [bm.verts.new(p) for p in k.v]; bm.verts.ensure_lookup_table(); fs = []
        for f in k.f:
            try: bm.faces.new([vs[i] for i in f])
            except ValueError: pass
        bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.index_update(); bm.normal_update()
        tris = [[v.index for v in f.verts] for f in bm.faces]; tree = BVHTree.FromPolygons([v.co for v in bm.verts], tris); far = 2.4
        xs = [max(abs(v.co[i]) for v in bm.verts) for i in range(3)]; sc = max(xs) / 32767
        pos = bytearray(); col = bytearray()
        for v in bm.verts:
            n = v.normal if v.normal.length > .1 else V((0, 0, 1)); q = n.to_track_quat('Z', 'Y'); o = v.co + n * .03; hit = 0
            for d in dirs:
                w = q @ d
                if ground and o.z + w.z * far < 0: hit += .55; continue
                h = tree.ray_cast(o, w, far)
                if h[0]: hit += 1 - .5 * h[3] / far
            ao = max(.06, 1 - hit / len(dirs)) ** .9; c = k.c[v.index]
            pos += struct.pack('<3h', *(int(round(t / sc)) for t in (v.co.x, v.co.z, -v.co.y))) + b'\0\0'   # 轉成 Y 朝上
            col += struct.pack('4B', *(int(255 * max(0, min(1, t)) ** (1 / 2.2)) for t in c), int(255 * ao))
        wide = len(bm.verts) > 65535; idx = struct.pack('<%d%s' % (len(tris) * 3, 'I' if wide else 'H'), *(i for t in tris for i in t))
        while len(blob) % 4: blob += b'\0'
        e = {'scale': sc, 'n': len(bm.verts), 'tri': len(tris), 'wide': wide, 'pos': len(blob)}; blob += pos; e['col'] = len(blob); blob += col; e['idx'] = len(blob); blob += idx
        if field:   # 高度格：每格 0.8 公尺，單位 0.1 公尺
            h, a, b = field; nx, ny = int(2.2 * a / .8), int(2.2 * b / .8); e['cell'] = .8; e['nx'] = nx; e['nz'] = ny
            e['h'] = [max(0, round(10 * h((i + .5 - nx / 2) * .8, -(j + .5 - ny / 2) * .8))) for j in range(ny) for i in range(nx)]
        head[name] = e; print('PART', name, len(bm.verts), len(tris)); bm.free()
    H = json.dumps(head, separators=(',', ':')).encode(); H += b' ' * (-len(H) % 4)
    open(OUT, 'wb').write(struct.pack('<I', len(H)) + H + blob); print('BYTES', len(H) + len(blob) + 4)
