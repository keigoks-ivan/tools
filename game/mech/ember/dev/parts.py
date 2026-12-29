# 大機具共用的零件：鉚釘鋼板、油壓桿、軟管、關節。各章的 *-src/*.py 共用
import bmesh
from kit import *
from kit import R, P
OG, OD, OL = (.110, .112, .072), (.075, .077, .052), (.150, .150, .100)
ST, DK, BK, CY = (.20, .20, .19), (.050, .050, .050), (.022, .022, .022), (.45, .45, .44)
GR, GD = (.155, .150, .140), (.095, .092, .088)
CON, COD, WD = (.33, .32, .29), (.23, .22, .20), (.23, .165, .10)
def riv(k, a, b, n, d, r=.055, c=OD): a, b, d = V(a), V(b), V(d).normalized(); [k.cyl(a.lerp(b, i / max(1, n - 1)), a.lerp(b, i / max(1, n - 1)) + d * r * .8, r, c, r1=r * .55, n=6) for i in range(n)]
def piston(k, a, b, r): a, b = V(a), V(b); m = a.lerp(b, .55); k.cyl(a, m, r, DK, n=12); k.cyl(m, b, r * .62, CY, n=10); k.cyl(a, a.lerp(b, .08), r * 1.25, ST, n=10)
def hose(k, pts, r, c=BK, n=6):
    q = [V(p) for p in pts]
    for i in range(len(q) - 1):
        p0, p1, p2, p3 = q[max(0, i - 1)], q[i], q[i + 1], q[min(len(q) - 1, i + 2)]; L = p1
        for j in range(1, n + 1): t = j / n; p = .5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3); k.cyl(L, p, r, c, n=7, cap=False); L = p
def loft(k, rings, col, cap=True, seg=4, sub=2):   # 圓角方截面一圈圈接起來；ring＝(z, 半寬, 前, 後, 圓角)
    if len(rings) > 2 and sub > 1:
        q = []
        for i in range(len(rings) - 1):
            p0, p1, p2, p3 = (rings[max(0, i - 1)], rings[i], rings[i + 1], rings[min(len(rings) - 1, i + 2)])
            for j in range(sub): t = j / sub; q.append(tuple([p1[0] + (p2[0] - p1[0]) * t] + [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0[1:], p1[1:], p2[1:], p3[1:])]))
        rings = q + [rings[-1]]
    n = 4 * seg; vs = []
    for z, w, f, b, c in rings:
        c *= 1.25; c = min(c, w * .98, (f + b) * .49)
        for cx, cy, a0 in ((w - c, -f + c, -math.pi / 2), (w - c, b - c, 0), (-w + c, b - c, math.pi / 2), (-w + c, -f + c, math.pi)): vs += [(cx + math.cos(a0 + math.pi / 2 * i / (seg - 1)) * c, cy + math.sin(a0 + math.pi / 2 * i / (seg - 1)) * c, z) for i in range(seg)]
    fs = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(len(rings) - 1) for i in range(n)]
    if cap: fs += [tuple(range(n - 1, -1, -1)), tuple(range((len(rings) - 1) * n, len(rings) * n))]
    k.add(vs, fs, col)
def net(k, x, y0, y1, z0, z1, off, s):   # 偽裝網：斜的繩子加布條
    for i in range(9):
        t = i / 8; k.bar((x + s * off, y0 + (y1 - y0) * t, z0), (x + s * off, y1 - (y1 - y0) * t, z1), .05, .05, (.17, .15, .08)); k.bar((x + s * off, y0, z0 + (z1 - z0) * t), (x + s * off, y1, z0 + (z1 - z0) * (1 - t * .7)), .045, .045, (.15, .14, .075))
    for i in range(42): k.box((x + s * (off + rr(0, .1)), rr(y0, y1), rr(z0, z1)), (.04, rr(.15, .4), rr(.12, .3)), jit(R.choice([(.18, .16, .08), (.10, .13, .06), (.22, .18, .10)])), rot=(rr(-1, 1), 0, rr(-.4, .4)))
def patches(k, n, fn, c): [k.box(*fn(), jit(c, .25)) for _ in range(n)]
# ================================================================ 鉚釘重砲（高 17 公尺；每個零件的原點在關節）。大塊斜面鋼板，鉚釘沿著每塊鋼板的邊
def hull(k, half, col, bev=.07, rv=.062, gap=.40, mirror=True, inset=.20, big=.9):
    pts = [V(p) for p in half] + ([V((-p[0], p[1], p[2])) for p in half if abs(p[0]) > 1e-4] if mirror else [])
    bm = bmesh.new(); [bm.verts.new(p) for p in pts]; bmesh.ops.convex_hull(bm, input=bm.verts[:]); [bm.verts.remove(v) for v in [v for v in bm.verts if not v.link_faces]]
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(9), verts=bm.verts[:], edges=bm.edges[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); spots = []
    if rv:
        for f in bm.faces:
            if f.calc_area() < big: continue
            c, n, q = f.calc_center_median(), f.normal.copy(), [v.co.copy() for v in f.verts]
            q = [p + (c - p).normalized() * min(inset * 1.5, (c - p).length * .5) for p in q]
            for a, b in zip(q, q[1:] + q[:1]):
                L = (b - a).length
                if L < gap * 1.5: continue
                m = max(1, int(L / gap)); spots += [(a.lerp(b, (i + .5) / m), n) for i in range(m)]
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=1, affect='EDGES', clamp_overlap=True)
    bm.verts.index_update(); k.add([v.co.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], col); bm.free()
    for p, n in spots:
        t = n.orthogonal().normalized(); u = n.cross(t); r = [p + (t * math.cos(a) + u * math.sin(a)) * rv for a in [i * math.tau / 5 for i in range(5)]]; k.add(r + [p + n * rv * .62], [(i, (i + 1) % 5, 5) for i in range(5)], tuple(x * 1.12 for x in col))
def joint(k, x0, x1, y, z, r, c=DK):
    s = 1 if x1 > x0 else -1; k.cyl((x0, y, z), (x1, y, z), r, c, n=22); k.cyl((x1, y, z), (x1 + s * .10, y, z), r * .74, ST, n=20); k.cyl((x1 + s * .1, y, z), (x1 + s * .16, y, z), r * .34, DK, n=14); [k.cyl((x1 + s * .09, y + math.cos(a) * r * .56, z + math.sin(a) * r * .56), (x1 + s * .17, y + math.cos(a) * r * .56, z + math.sin(a) * r * .56), r * .085, BK, n=6) for a in [i * math.tau / 8 for i in range(8)]]
def ribs(k, a, b, r, n, c=BK): a, b = V(a), V(b); k.cyl(a, b, r * .86, DK, n=16); [k.cyl(a.lerp(b, (i + .2) / n), a.lerp(b, (i + .75) / n), r, c, n=16) for i in range(n)]
def claw(k, x, y, z, s, sc=1):   # 一根手指三節，往內彎；帶關節
    a = V((x, y, z)); b = a + V((s * .10, 0, -.72)) * sc; c = b + V((-s * .34, 0, -.62)) * sc; d = c + V((-s * .52, 0, -.34)) * sc
    k.bar(a, b, .34 * sc, .36 * sc, DK); k.bar(b, c, .30 * sc, .32 * sc, ST); k.bar(c, d, .22 * sc, .24 * sc, DK); [k.cyl(p - V((0, .2 * sc, 0)), p + V((0, .2 * sc, 0)), .20 * sc, BK, n=10) for p in (a, b, c)]
def pl(k, pts, c, bev=.03, mirror=True): hull(k, pts, c, bev=bev, rv=0, mirror=mirror)
