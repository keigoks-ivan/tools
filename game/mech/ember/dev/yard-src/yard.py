# 廢鐵場的模型：廢鐵堆、車磚、龍門吊、電磁鐵、壓車機、巨手、爪車。輸出一個小的二進位檔（頂點位置＋顏色＋遮蔽，法線在著色器裡算）
#   blender -b -P yard.py -- 輸出.bin
import bpy, bmesh, sys, math, random, json, struct
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
OUT = sys.argv[sys.argv.index('--') + 1]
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
# ---- 一件廢鐵
def junk(k, p, big=1.0):
    q = R.random(); M = at(p, rot()); lie = at(p, (Euler((math.pi / 2 + rr(-.45, .45), 0, rr(0, math.tau)), 'XYZ')).to_matrix().to_4x4()); c = pick()
    if q < .15: k.ibeam(rr(1.6, 4.2) * big, rr(.16, .3), rr(.2, .42), .035, c, lie)
    elif q < .24: L = rr(1.2, 3.6) * big; w = rr(.08, .2); k.box((0, 0, 0), (w, .03, L), c, M=lie); k.box((w / 2, w / 2, 0), (.03, w, L), c, M=lie)
    elif q < .36:
        r = rr(.05, .22); L = rr(1, 3.8) * big; k.cyl((0, 0, -L / 2), (0, 0, L / 2), r, c, n=9, cap=False, M=lie); k.cyl((0, 0, L / 2), (0, 0, -L / 2), r * .84, tuple(x * .4 for x in c), n=9, cap=False, M=lie)
        if R.random() < .5: k.cyl((0, 0, L / 2 - .04), (0, 0, L / 2), r * 1.5, c, n=9, M=lie)
    elif q < .56:   # 折彎的鐵皮
        w, h, a, b, e = rr(.9, 2.2) * big, rr(.7, 1.6) * big, rr(-.5, .5), rr(-.35, .35), rr(0, 9)
        k.grid(6, 5, lambda u, v: ((u - .5) * w, (v - .5) * h, a * math.sin(u * 3.1) * .7 + b * (v - .5) ** 2 * 4 + .13 * noise.noise(V((u * 3 + e, v * 3, e)))), c, M)
    elif q < .64:   # 浪板
        w, h, a = rr(.8, 1.3), rr(1.4, 2.6) * big, rr(-.4, .4); n = 16
        k.grid(n, 3, lambda u, v: ((u - .5) * w, (v - .5) * h, (.035 if int(u * n + .5) % 2 else -.035) + a * (v - .3) ** 2), c, M)
    elif q < .72:   # 家電、機箱
        w, d, h = rr(.5, .8), rr(.5, .7), rr(.7, 1.5); k.box((0, 0, 0), (w, d, h), c, M=M, bevel=.03, taper=rr(.88, 1)); k.box((0, d / 2 + .01, h * .1), (w * .8, .03, h * .55), tuple(x * .55 for x in c), M=M)
    elif q < .80:   # 引擎
        k.box((0, 0, 0), (.42, .7, .34), c, M=M, bevel=.04); k.box((0, 0, .24), (.34, .6, .14), tuple(x * .7 for x in c), M=M)
        for i in range(4): k.cyl((.2, -.25 + i * .17, .06), (.42, -.25 + i * .17, -.08), .045, tuple(x * .8 for x in c), n=6, M=M)
        k.cyl((0, .36, -.05), (0, .44, -.05), .17, STEEL[3], n=10, M=M)
    elif q < .87:   # 輪子
        o = (.05, .05, .055); k.cyl((0, 0, -.1), (0, 0, .1), .33, o, n=14, M=M); k.cyl((0, 0, -.115), (0, 0, .115), .2, c, n=10, M=M); k.cyl((0, 0, -.125), (0, 0, .125), .07, (.08, .07, .06), n=6, M=M)
    elif q < .93:   # 油桶、槽
        r, L = rr(.28, .5), rr(.8, 1.7); k.cyl((0, 0, -L / 2), (0, 0, L / 2), r, c, n=12, M=lie)
        for z in (-.3, 0, .3): k.cyl((0, 0, z * L - .02), (0, 0, z * L + .02), r * 1.035, c, n=12, M=lie)
    else:   # 鋼筋
        for i in range(5):
            b, L = rr(-.6, .6), rr(1.4, 3) * big; pts = [V((i * .05 + b * (u - .5) ** 2 * 3 * (1 if i % 2 else .7), rr(-.02, .02), (u - .5) * L)) for u in (0, .25, .5, .75, 1)]
            for a, d in zip(pts, pts[1:]): k.cyl(a, d, .018, RUST[0], n=4, cap=False, M=lie)
def bale(k, at0, size, seed, M=None):   # 壓扁的車：一層一層的顏色
    n = 7; e = seed * 13.1; body = jit(R.choice(PAINT)); x, y, z = size
    lay = [body if (i * 7 + seed) % 5 < 3 else jit(R.choice(RUST + STEEL)) for i in range(14)]
    for ax in range(3):
        for sg in (-1, 1):
            def fn(u, v, ax=ax, sg=sg):
                p = [0, 0, 0]; p[ax] = sg; p[(ax + 1) % 3] = u * 2 - 1; p[(ax + 2) % 3] = v * 2 - 1; q = V(p)
                r = 1 - .10 * max(0, sorted(abs(t) for t in p)[1]) ** 6; d = noise.noise(V((q.x * 2.1 + e, q.y * 2.1, q.z * 4.4))) * .13 + noise.noise(V((q.x * 5 + e, q.y * 5, q.z * 11))) * .08
                q = q * (r + d); return (q.x * x / 2, q.y * y / 2, q.z * z / 2)
            vs = [fn(i / n, j / n) for j in range(n + 1) for i in range(n + 1)]
            cs = [lay[int((p[2] / z + .6) * 11 + noise.noise(V((p[0] * 3, p[1] * 3, e))) * 1.4) % 14] for p in vs]
            fs = [((j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i))[::sg] for j in range(n) for i in range(n)]
            k.add(vs, fs, cs, (M or Matrix()) @ Matrix.Translation(V(at0)))
    for i in range(3): k.cyl(((-.5 + i * .5) * x * .8, -y * .53, rr(-.3, .3) * z), ((-.5 + i * .5) * x * .8 + rr(-.1, .1), y * .53, rr(-.3, .3) * z), .03, STEEL[3], n=5, M=(M or Matrix()) @ Matrix.Translation(V(at0)))
def profile(a, b, H, seed):
    def h(x, y):
        d = math.sqrt((x / a) ** 2 + (y / b) ** 2) + .22 * noise.noise(V((x * .16 + seed, y * .16, 1.7)))
        s = max(0, 1 - d); return H * (1 - (1 - min(1, s * 1.45)) ** 1.7) * (.86 + .3 * noise.noise(V((x * .3, y * .3 + seed, 4.2))))
    return h
def heap(a, b, H, seed, dens, bales=0):
    k = Kit(); h = profile(a, b, H, seed); n = int(a * 2.4); m = int(b * 2.4)
    k.grid(n, m, lambda u, v: ((u - .5) * 2.2 * a, (v - .5) * 2.2 * b, h((u - .5) * 2.2 * a, (v - .5) * 2.2 * b) - .28), (.115, .078, .055), Matrix())
    for i in range(int(math.pi * a * b * dens)):
        t = math.sqrt(R.random()) * 1.02; w = rr(0, math.tau); x, y = math.cos(w) * t * a, math.sin(w) * t * b; z = h(x, y)
        if z < .05 and R.random() < .6: continue
        junk(k, (x, y, z + rr(-.12, .16)), rr(.75, 1.15))
    for i in range(int(math.pi * a * b * dens * 1.6)):
        t = math.sqrt(R.random()) * 1.08; w = rr(0, math.tau); x, y = math.cos(w) * t * a, math.sin(w) * t * b
        k.box((x, y, max(0, h(x, y)) + rr(-.08, .06)), (rr(.08, .5), rr(.06, .3), rr(.02, .12)), pick(.3), rot=(rr(-1, 1), rr(-1, 1), rr(0, 6)))
    for i in range(bales):
        w = rr(0, math.tau); t = rr(.35, .8); x, y = math.cos(w) * t * a, math.sin(w) * t * b; bale(k, (0, 0, 0), (1.7, 1.15, 1.05), seed * 5 + i, at((x, y, h(x, y) + .1), Euler((rr(-.4, .4), rr(-.4, .4), rr(0, 6))).to_matrix().to_4x4()))
    return k, h, a, b
P = {}
def put(name, k, field=None, ground=True): P[name] = (k, field, ground)
for nm, a in (('heapA', (10, 7.2, 7.4, 3, 1.5, 5)), ('heapB', (6.6, 5.6, 4.8, 11, 1.7, 3)), ('heapC', (4.2, 3.4, 2.5, 23, 2.0, 1)), ('ridge', (15, 4.8, 6.6, 31, 1.45, 4))):
    k, h, x, y = heap(*a); put(nm, k, (h, x, y))
for i in range(3): k = Kit(); bale(k, (0, 0, .55), (1.75, 1.15, 1.1), 40 + i * 3); put('bale%d' % i, k)

# ---- 龍門吊：腳跨 X＝±23，軌道沿 Y；高 17
Y, DY, DK = (.56, .37, .06), (.40, .25, .05), (.07, .07, .075)
def truss(k, a, b, w, h, seg, col, t=.14):
    a, b = V(a), V(b); d = (b - a) / seg; sx = V((0, 1, 0)) * w / 2 if abs(d.x) > .01 else V((1, 0, 0)) * w / 2; sz = V((0, 0, h / 2)) if abs(d.z) < abs(d.length) * .9 else V((0, 1, 0)) * h / 2
    cs = [sx + sz, sx - sz, -sx - sz, -sx + sz]
    for c in cs: k.bar(a + c, b + c, t, t, col)
    for i in range(seg):
        p, q = a + d * i, a + d * (i + 1)
        for j in range(4): k.bar(p + cs[j], (q if True else p) + cs[(j + 1) % 4], t * .55, t * .55, col)
        for j in range(4): k.bar(p + cs[j], p + cs[(j + 1) % 4], t * .55, t * .55, col)
k = Kit(); X, T = 23, 17
for s in (-1, 1): truss(k, (-X - 3, s * 1.7, T), (X + 3, s * 1.7, T), .9, 1.5, 26, Y); k.box((0, s * 1.7, T + .86), (2 * X + 6, .18, .16), DK)
for sx in (-1, 1):
    for sy in (-1, 1): truss(k, (sx * X, sy * 4.4, .9), (sx * X, sy * 1.7, T - .8), .9, .9, 9, Y); k.box((sx * X, sy * 4.4, .55), (1.1, 1.9, .7), DY, bevel=.12); [k.cyl((sx * X - .16, sy * 4.4 + q, .32), (sx * X + .16, sy * 4.4 + q, .32), .32, DK, n=14) for q in (-.6, .6)]
    k.bar((sx * X, -4.4, 1.2), (sx * X, 4.4, 1.2), .5, .4, Y); truss(k, (sx * X, -2.6, 9), (sx * X, 2.6, 9), .5, .5, 4, Y, .1)
for i in range(38): k.cyl((-X - .8, 3.75 - i * .055, 1.4 + i * .42), (-X - .3, 3.75 - i * .055, 1.4 + i * .42), .022, Y, n=5)
for s in (-.8, -.3): k.bar((-X + s, 3.85, 1.1), (-X + s, 1.7, 17.4), .06, .06, Y)
for s in (-1, 1):
    for i in range(27): k.cyl((-X - 3 + i * 2, s * 2.55, T + .8), (-X - 3 + i * 2, s * 2.55, T + 1.8), .025, DY, n=5)
    for z in (1.3, 1.8): k.bar((-X - 3, s * 2.55, T + z), (X + 3, s * 2.55, T + z), .04, .04, DY)
    k.box((0, s * 2.15, T + .78), (2 * X + 6, .7, .05), DK)
put('gantry', k)
# 吊車頭（小車＋駕駛室）：原點在樑底中央
k = Kit(); k.box((0, 0, 1.25), (3.4, 4.0, .5), DY, bevel=.1); k.cyl((-.8, -1.1, 1.95), (-.8, 1.1, 1.95), .55, STEEL[1], n=18); k.box((.9, 0, 1.9), (1.0, 1.7, .9), (.2, .26, .27), bevel=.1)
for sx in (-1, 1):
    for sy in (-1, 1): k.cyl((sx * 1.2, sy * 1.7 - .1, .98), (sx * 1.2, sy * 1.7 + .1, .98), .2, DK, n=12)
put('trolley', k, None, False)
# 電磁鐵：原點在頂端吊點，盤底在 -2.1
k = Kit(); k.cyl((0, 0, -2.1), (0, 0, -1.5), 1.28, (.20, .19, .18), n=28); k.cyl((0, 0, -2.14), (0, 0, -2.02), 1.36, (.33, .31, .29), n=28); k.cyl((0, 0, -1.5), (0, 0, -1.28), 1.0, Y, r1=.62, n=28); k.cyl((0, 0, -1.3), (0, 0, -1.08), .34, DK, n=14)
for i in range(12): w = i / 12 * math.tau; k.box((math.cos(w) * 1.31, math.sin(w) * 1.31, -1.78), (.1, .22, .4), Y if i % 2 else DK, rot=(0, 0, w))
for i in range(3):
    w = i / 3 * math.tau; a, b = V((math.cos(w) * .98, math.sin(w) * .98, -1.44)), V((0, 0, 0)); n = 13
    for j in range(n): p, q = a.lerp(b, j / n), a.lerp(b, (j + .82) / n); k.bar(p, q, .10 if j % 2 else .035, .035 if j % 2 else .10, STEEL[1])
k.cyl((0, 0, -.12), (0, 0, .2), .13, DK, n=10); k.cyl((0, -.09, .38), (0, .09, .38), .3, DY, n=16)
put('magnet', k, None, False)
# 壓車機：開口朝上，內部 5.6×3.2
k = Kit(); G = (.17, .25, .23); D = (.10, .13, .13)
for s in (-1, 1): k.box((0, s * 2.05, 1.5), (7.2, .75, 3.0), G, bevel=.1); [k.box((x, s * 2.48, 1.5), (.3, .2, 3.0), D) for x in (-3.2, -1.6, 0, 1.6, 3.2)]
k.box((-3.4, 0, 1.5), (.7, 3.6, 3.0), G, bevel=.08); k.box((0, 0, .2), (7, 3.6, .4), D)
k.box((5.0, 0, 1.4), (2.6, 3.8, 2.6), D, bevel=.15); k.box((4.9, 0, 3.0), (1.7, 2.4, .7), G, bevel=.1); k.cyl((5.5, 1.1, 3.2), (5.5, 1.1, 5.2), .14, RUST[0], n=10)
for i in range(9): k.box((-3.3 + i * .85, -2.44, 2.8), (.42, .03, .34), Y if i % 2 else DK)
put('crusher', k)
k = Kit(); k.box((0, 0, 1.35), (.7, 3.1, 2.3), (.30, .29, .27), bevel=.06); [k.cyl((.3, y, z), (2.6, y, z), .16, (.55, .55, .54), n=12) for y in (-.9, .9) for z in (.8, 1.9)]
put('ram', k)
# ---- 從廢鐵裡伸出來的巨手：前臂斜插地面，手掌攤開朝上
k = Kit(); O, OD, ST = (.30, .31, .25), (.18, .19, .16), (.23, .22, .21)
A = Matrix.LocRotScale(V((0, 0, -1.2)), Euler((0, .62, 0)), None)
k.box((0, 0, 2.6), (2.1, 2.3, 5.2), O, M=A, bevel=.35, taper=.86); k.box((.2, 0, 2.7), (2.3, 1.2, 3.6), OD, M=A, bevel=.2); [k.cyl((-.95, y, .4), (-.75, y, 5.6), .15, ST, n=12, M=A) for y in (-.7, .7)]
k.cyl((0, -1.05, 5.55), (0, 1.05, 5.55), .62, ST, n=18, M=A); k.cyl((0, -1.2, 5.55), (0, 1.2, 5.55), .3, OD, n=12, M=A)
H = A @ Matrix.Translation(V((0, 0, 5.7))) @ Euler((0, .72, 0)).to_matrix().to_4x4()
k.box((0, 0, 1.35), (.85, 2.7, 2.5), O, M=H, bevel=.18); k.box((-.42, 0, 1.3), (.2, 2.2, 2.0), OD, M=H, bevel=.1)
for i, y in enumerate((-1.02, -.34, .34, 1.02)):
    F = H @ Matrix.Translation(V((0, y, 2.7))); bend = (.10, .02, -.05, .16)[i]
    for j, L in enumerate((1.25, 1.0, .72)):
        F = F @ Euler((0, -.22 - bend - j * .16, 0)).to_matrix().to_4x4(); k.cyl((0, -.29, 0), (0, .29, 0), .24, ST, n=12, M=F); k.box((0, 0, L / 2 + .1), (.46, .5, L - .12), O if j % 2 == 0 else OD, M=F, bevel=.08, taper=.93); F = F @ Matrix.Translation(V((0, 0, L)))
F = H @ Matrix.LocRotScale(V((-.1, -1.4, .7)), Euler((.95, -.3, 0)), None)
for j, L in enumerate((1.1, .85)): k.cyl((-.3, 0, 0), (.3, 0, 0), .26, ST, n=12, M=F); k.box((0, 0, L / 2 + .1), (.55, .55, L - .1), O, M=F, bevel=.08, taper=.9); F = F @ Matrix.Translation(V((0, 0, L))) @ Euler((-.35, 0, 0)).to_matrix().to_4x4()
put('hand', k)
# ---- 老大的爪車：履帶底盤／車身／大臂／爪（各自一件，原點在轉軸）
RD, RK = (.36, .30, .20), (.20, .17, .13)
k = Kit()
for s in (-1, 1):
    k.box((s * 1.75, 0, .62), (.72, 5.2, .82), DK, bevel=.2)
    for i in range(26):
        u = i / 26 * 12.0; y, z, q = (-2.6 + u, 1.12, 0) if u < 5.2 else (2.6 + math.sin((u - 5.2) / .8 * math.pi) * .45, .62 + math.cos((u - 5.2) / .8 * math.pi) * .5, 1) if u < 6 else (2.6 - (u - 6), .1, 0) if u < 11.2 else (-2.6 - math.sin((u - 11.2) / .8 * math.pi) * .45, .62 - math.cos((u - 11.2) / .8 * math.pi) * .5, 1)
        k.box((s * 1.75, y, z), (.84, .34, .09), STEEL[1], rot=(1.57 if q else 0, 0, 0))
    for i in range(5): k.cyl((s * 1.75 - .4, -1.9 + i * .95, .5), (s * 1.75 + .4, -1.9 + i * .95, .5), .36, RK, n=14)
k.box((0, 0, .85), (3.0, 3.0, .6), RK, bevel=.2); k.cyl((0, 0, 1.1), (0, 0, 1.4), 1.2, DK, n=20); put('clawBase', k)
k = Kit(); k.box((0, -.9, .85), (3.2, 3.6, 1.5), RD, bevel=.25); k.box((0, -2.4, 1.3), (3.0, 1.0, 1.9), RK, bevel=.25); k.box((-1.0, 1.0, 1.35), (1.15, 1.7, 2.3), RD, bevel=.12)
k.box((-1.0, 1.88, 1.75), (.95, .05, 1.0), (.03, .045, .05)); k.box((-1.6, 1.0, 1.75), (.05, 1.2, 1.0), (.03, .045, .05)); [k.bar((-1.45 + i * .3, 1.94, 1.2), (-1.45 + i * .3, 1.94, 2.35), .05, .05, DK) for i in range(4)]
for i in range(9): k.box((rr(-1.2, 1.5), rr(-2.8, .6), 1.62), (rr(.5, 1.2), rr(.4, 1), .08), pick(.3), rot=(rr(-.1, .1), rr(-.1, .1), rr(0, 3)))
for s in (-1, 1): [k.box((s * 1.66, -2.4 + i * .8, .9), (.1, .74, 1.3), pick(.35), rot=(rr(-.06, .06), 0, 0)) for i in range(4)]
k.cyl((1.1, -2.1, 2.2), (1.1, -2.1, 3.4), .13, RUST[0], n=10); put('clawBody', k)
k = Kit(); k.box((0, 1.9, .55), (.62, 4.4, .75), RD, rot=(.28, 0, 0), bevel=.1); k.box((0, 5.1, .95), (.52, 3.4, .62), RD, rot=(-.22, 0, 0), bevel=.1); [k.cyl((s * .42, .3, -.1), (s * .42, 3.0, .75), .13, (.5, .5, .5), n=10) for s in (-1, 1)]; k.cyl((-.5, 4.0, 1.25), (.5, 4.0, 1.25), .3, DK, n=14); k.cyl((-.45, 6.8, .55), (.45, 6.8, .55), .26, DK, n=14); put('clawBoom', k, None, False)
k = Kit(); k.cyl((0, 0, -.9), (0, 0, 0), .3, DK, n=12); k.cyl((0, 0, -1.1), (0, 0, -.8), .62, RD, n=16)
for i in range(5):
    M = Euler((0, 0, i / 5 * math.tau)).to_matrix().to_4x4()
    for (a, b, w) in (((.55, 0, -.9), (1.25, 0, -1.7), .42), ((1.25, 0, -1.7), (1.15, 0, -2.6), .36), ((1.15, 0, -2.6), (.45, 0, -3.3), .24)): k.bar(a, b, w, .2, RD if w > .4 else STEEL[1], M=M)
put('claw', k, None, False)
# ---- 貨櫃、浪板圍籬、電線桿、鐵皮屋
def container(col):
    k = Kit(); L, W, H = 6.06, 2.44, 2.6
    for s in (-1, 1):
        n = 44; k.grid(n, 1, lambda u, v: ((u - .5) * (L - .2), s * (W / 2 - (.0 if int(u * n + .5) % 4 < 2 else .045)), .12 + v * (H - .24)), col, Matrix())
        k.box((0, s * W / 2, .08), (L, .1, .16), tuple(x * .7 for x in col)); k.box((0, s * W / 2, H - .06), (L, .1, .12), col)
        for e in (-1, 1): k.box((e * L / 2, s * W / 2, H / 2), (.14, .14, H), tuple(x * .85 for x in col))
        k.box((L / 2, s * .6, H / 2), (.06, 1.12, H - .3), col); [k.cyl((L / 2 + .06, s * q, .2), (L / 2 + .06, s * q, H - .2), .022, STEEL[0], n=6) for q in (.3, .85)]
    k.grid(18, 1, lambda u, v: ((-L / 2), (u - .5) * W, .12 + v * (H - .2)), col, Matrix()); k.box((0, 0, H - .04), (L, W, .04), tuple(x * .8 for x in col)); k.box((0, 0, .12), (L, W, .06), DK); return k
for i, c in enumerate(((.12, .20, .27), (.27, .17, .09), (.22, .26, .18))): put('box%d' % i, container(c))
k = Kit()
for i in range(6):
    c = jit(R.choice([(.33, .34, .33), (.30, .20, .13), (.22, .30, .31), (.38, .36, .32)])); hh = rr(2.9, 3.5); n = 12; b = rr(-.05, .05)
    k.grid(n, 2, lambda u, v: (-3 + i + u * 1.04, (.028 if int(u * n + .5) % 2 else -.028) + b * v, v * hh), c, Matrix())
for z in (.6, 2.3): k.box((0, .08, z), (6, .07, .09), RUST[2])
for x in (-3, 0): k.box((x, .12, 1.7), (.1, .1, 3.4), RUST[2])
put('fence', k)
k = Kit(); k.cyl((0, 0, 0), (0, 0, 9.5), .16, (.24, .18, .13), r1=.11, n=9); k.box((0, 0, 8.7), (2.3, .11, .13), (.2, .15, .11)); [k.cyl((x, 0, 8.76), (x, 0, 9.0), .05, (.4, .42, .4), n=7) for x in (-1, -.45, .45, 1)]; k.cyl((.3, .1, 7.2), (.3, .1, 8.0), .22, (.36, .37, .36), n=12); put('pole', k)
k = Kit(); k.box((0, 0, 0), (4.6, .72, .07), (.27, .20, .13)); [k.box((0, y, -.09), (4.6, .07, .12), RUST[1]) for y in (-.3, .3)]; [k.box((-2 + i * .4, 0, .05), (.05, .66, .03), RUST[4]) for i in range(11)]; put('plank', k, None, False)

# ---- 遮蔽＋輸出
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
