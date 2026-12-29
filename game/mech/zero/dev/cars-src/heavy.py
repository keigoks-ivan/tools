# 救援卡車與市區公車：blender -b --factory-startup -P heavy.py -- <輸出資料夾>
# 輸出 heavy.glb：v0＝救援卡車（實車尺寸，護車隊放大使用）、v1＝市區公車；wreck-bus.glb：v0＝燒毀的公車；面向 +Z，body/dark/metal/glass/lights
import os, sys
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars.py'), encoding='utf-8').read()
exec(_src[:_src.index('# ---------------------------------------------------------------- 車身曲面')].replace("OUT = A[0]; ONLY = [int(i) for i in A[1].split(',')] if len(A) > 1 else [0, 1, 2]", 'OUT = A[0]; ONLY = [0, 1, 2]'))
ss = lambda a, b, v: (lambda t: t*t*(3-2*t))(max(0, min(1, (v-a)/(b-a))))
RUB, TRIM, STEEL = (.022, .023, .025), (.040, .041, .043), (.44, .45, .45); AMB, REDL, WHT = (.85, .40, .06), (.66, .022, .020), (.82, .86, .88)
def face_out(P, want):
    T = P.p[-1]; w = np.array(B(*want))
    for ti in range(len(T[1])):
        if np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])@w < 0: T[1][ti] = T[1][ti][::-1].copy(); T[2][ti] = T[2][ti][::-1].copy()
        if T[2][ti].mean(0)@w < 0: T[2][ti] *= -1
def spin_z(P, part, c, prof, at, n=12, want=1):
    V = [(at[0]+math.cos(2*math.pi*i/n)*max(r, .0004), at[1]+math.sin(2*math.pi*i/n)*max(r, .0004), at[2]+want*z) for z, r in prof for i in range(n)]; P.add(new('sz', V, [[k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i] for k in range(len(prof)-1) for i in range(n)]), part, c, sharp=50); face_out(P, (0, 0, want))
def cut(o, pts, axis, a, b): k = prism(pts, axis, a, b); boolean(o, k); kill(k)
def lay_text(P, s, sg, z, y, h, c, X, font, part='dark'):   # 車側的字
    text(P, part, c, s, 0, 0, 0, h, False, font); T, N = P.p[-1][1], P.p[-1][2]
    for t in T.reshape(-1, 3): u, v = t[0], t[2]; t[:] = B(sg*X(y+v, z-sg*u), y+v, z-sg*u)
    N[:] = (sg, 0, 0)
def shape(side, W, bev, seg, ys, zs, xs, deform):
    o = prism(side, 'x', -W, W); m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(50); m.use_clamp_overlap = True; apply(o); bm = bmesh.new(); bm.from_mesh(o.data)
    for l, f in ((ys, lambda v: ((0, v, 0), (0, 1, 0))), (zs, lambda v: ((0, 0, v), (0, 0, 1))), (xs, lambda v: ((v, 0, 0), (1, 0, 0)))):
        for v in l: p, n = f(v); bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=B(*p), plane_no=B(*n))
    for v in bm.verts: v.co = B(*deform(*G(v.co)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.update(); return o
class Skin:   # 一塊車殼：查表面位置、切洞、貼片
    def __init__(s, body, t=.035):
        s.body, s.ref, s.shell = body, refof(body), solid(body, t)
        ray = lambda o, d: s.ref[0].ray_cast(B(*o), B(*d))[0]
        s.fz = lambda x, y, off=0, d=0: (lambda h: (-h.y if h else d))(ray((x, y, 9), (0, 0, -1)))+off
        s.bz = lambda x, y, off=0, d=0: (lambda h: (-h.y if h else d))(ray((x, y, -9), (0, 0, 1)))-off
        s.sx = lambda y, z, off=0, d=1.2: (lambda h: (h.x if h else d))(ray((4, y, z), (-1, 0, 0)))+off
        s.near = lambda c: s.ref[0].find_nearest(B(*c)); s.out = lambda c, n: s.near(c)[1].dot(n) > .5
    def paint(s, P, bands, tgt, flat=True):
        keep = lambda c, n: (lambda r: r[3] < .025 and r[1].dot(n) > -.6)(s.near(c))
        for y0, y1, c in bands:
            q = copy(s.shell); k = prism([(-9, y0), (9, y0), (9, y1), (-9, y1)], 'x', -3, 3); boolean(q, k, 'INTERSECT'); kill(k)
            if flat: m = q.modifiers.new('p', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(1.2); apply(q)
            P.add(q, 'body', c, s.ref, tgt if y1-y0 > .3 else 0, keep)
        kill(s.shell)
    def patch(s, P, poly, axis, rng, off, th, part, c, sharp=60):
        k = prism(poly, axis, *rng); g = solid(s.body, th, off); boolean(g, k, 'INTERSECT'); kill(k); m = g.modifiers.new('p', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(1.2); apply(g); P.add(g, part, c, s.ref if abs(off) < .012 else None, 0, s.out, sharp=sharp)
    def ring(s, P, poly, axis, rng, g0=.014, g1=-.014, part='dark', c=RUB, off=.003):
        big, sm = prism(grow(poly, g0), axis, *rng), prism(grow(poly, g1), axis, *rng); r = solid(s.body, .005, off); boolean(r, big, 'INTERSECT'); boolean(r, sm); kill(big, sm); P.add(r, part, c, None, 0, s.out, sharp=60)
    def groove(s, lines, w=.0045):
        for a, b in lines:
            a, b = np.array(a), np.array(b); t = (b-a)/np.linalg.norm(b-a); n = np.array([-t[1], t[0]])*w; a = a-t*.003; b = b+t*.003
            k = prism([tuple(a-n), tuple(b-n), tuple(b+n), tuple(a+n)], 'x', -3, 3); q = solid(s.body, .014, .002); boolean(k, q, 'INTERSECT'); kill(q); boolean(s.shell, k); kill(k)
def big_wheel(P, sg, cx, az, R, w, front, rim=(.60, .61, .61), tyre=(.026, .027, .028)):
    at = (sg*cx, R, az); r = R*.56
    spin(P, 'dark', tyre, [(-w, r), (-w-.004, r+.03), (-w+.006, R-.05), (-w+.035, R-.004), (-w*.33, R), (-w*.30, R-.014), (w*.30, R-.014), (w*.33, R), (w-.035, R-.004), (w-.006, R-.05), (w+.004, r+.03), (w-.004, r+.004)], at, 28, sg, sharp=40)
    d = .030 if front else -.09
    spin(P, 'metal', rim, [(w-.004, r+.006), (w+.004, r-.002), (w-.012, r-.022), (w-.05, r-.035)], at, 28, sg, sharp=45); fix_disc(P, sg)
    spin(P, 'metal', rim, [(w-.05, r-.035), (d+.02, r*.80), (d+.050, r*.62), (d+.050, r*.44)], at, 28, sg, sharp=45); fix_disc(P, sg)
    spin(P, 'metal', (.30, .31, .31), [(d+.050, r*.46), (d+.115, r*.38), (d+.125, r*.30), (d+.125, 0)], at, 18, sg, sharp=40); fix_disc(P, sg)
    for i in range(10):
        a = 2*math.pi*i/10; V = [(sg*(cx+d+.036+.014*(1 if q < .7 else -.6)), R+math.sin(a+e)*r*q, az+math.cos(a+e)*r*q) for e, q in ((-.13, .64), (-.12, .76), (.12, .76), (.13, .64))]; P.add(new('hole', V, [[0, 1, 2, 3]]), 'dark', (.012,)*3); face_out(P, (sg, 0, 0))
        a += .31; box(P, 'metal', (.36, .37, .37), sg*(cx+d+.058), R+math.sin(a)*r*.53, az+math.cos(a)*r*.53, .030, .030, .030, 0, rx=a)
def fix_disc(P, sg):
    T = P.p[-1]
    for ti in range(len(T[1])):
        n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0]); l = np.linalg.norm(n_)
        if n_[0]*sg < -.12*l: T[1][ti] = T[1][ti][::-1].copy(); T[2][ti] = T[2][ti][::-1].copy()
        if T[2][ti].mean(0)[0]*sg < -.12: T[2][ti] *= -1
def arch(P, X, sg, az, y0, r, wd=.05, depth=.45, c=TRIM):
    pts = np.linspace(-.05, math.pi+.05, 19); V = []
    for a in pts:
        for q, o in ((r-.004, -.05), (r-.004, .012), (r+wd, .014), (r+wd+.012, -.003)): z_, y_ = az+q*math.cos(a), y0+q*math.sin(a); V.append((sg*(X+o), y_, z_))
    P.add(new('lip', V, [[i*4+j, i*4+j+1, i*4+j+5, i*4+j+4] for i in range(18) for j in range(3)]), 'dark', c, sharp=50); V = []; r += .004
    for a in np.linspace(-.1, math.pi+.1, 13): V += [(sg*(X-.03), y0+r*math.sin(a), az+r*math.cos(a)), (sg*(X-depth), y0+r*math.sin(a), az+r*math.cos(a))]
    P.add(new('liner', V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(12)]+[[2*i+1 for i in range(13)]]), 'dark', (.014,)*3); T = P.p[-1]; c0 = np.array(B(sg*(X-depth/2), y0, az))
    for ti in range(len(T[1])):
        n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])
        if n_@(c0-T[1][ti].mean(0)) < 0: T[1][ti] = T[1][ti][::-1].copy(); n_ = -n_
        T[2][ti][:] = n_/(np.linalg.norm(n_)+1e-12)
def arch_cut(S, az, y0, r, W, depth=.5):
    ring = [(az+r*math.cos(t), y0+r*math.sin(t)) for t in np.linspace(0, math.pi, 21)]+[(az-r, -.5), (az+r, -.5)]; cut(S.shell, ring, 'x', W-depth, 3); cut(S.shell, ring, 'x', -3, -W+depth)
def lamp_unit(P, sg, x, y, z, w, h, eyes, back=False):   # 方形燈組：黑殼、反射碗、LED
    box(P, 'dark', TRIM, sg*x, y, z, w, h, .06, .014, seg=2); box(P, 'dark', (.014,)*3, sg*x, y, z+.031, w-.03, h-.03, .004, 0)
    for ex, r in eyes: spin_z(P, 'metal', (.60, .62, .63), [(0, r*.6), (.022, r), (.028, r*1.1), (.004, r*1.14)], (sg*ex, y, z+.030), 14); spin_z(P, 'lights', WHT, [(.022, 0), (.018, r*.55), (.006, r*.92)], (sg*ex, y, z+.030), 12)
try: ZH = bpy.data.fonts.load('C:/Windows/Fonts/BIZ-UDGothicB.ttc', check_existing=True)
except Exception: ZH = None
def plate(P, y, z, k, a, b):
    box(P, 'dark', TRIM, 0, y, z-k*.004, .355, .185, .010, .004); box(P, 'lights', (.80, .81, .78), 0, y, z+k*.002, .335, .168, .004, 0); text(P, 'dark', (.02, .10, .05), a, 0, y+.052, z+k*.0052, .042, k < 0, ZH); text(P, 'dark', (.02, .10, .05), b, 0, y-.022, z+k*.0052, .082, k < 0, ZH)

# ---------------------------------------------------------------- 救援卡車：車長 7.3、寬 2.5
def truck():
    P = Parts(); C, R1 = (.80, .80, .765), (.60, .055, .030); R = .50; X = 1.25; FA, RA = 2.37, (-.80, -2.08)
    # 駕駛室
    sd = [(1.52, .60, .04), (1.52, 2.50, .10), (1.72, 2.60, .2), (3.02, 2.62, .3), (3.36, 2.50, .16), (3.70, 1.50, .10), (3.82, 1.34, .14), (3.88, .98, .2), (3.88, .44, .05), (3.30, .42, .05)]
    def df(x, y, z):
        u = x/1.23; x *= 1-.055*ss(1.4, 2.6, y)-.05*ss(2.8, 3.9, z); return (x, y+.015*(1-u*u)*ss(2.4, 2.6, y), z-(.13*u*u+.06*max(0, abs(u)-.6))*ss(2.4, 3.5, z))
    S = Skin(shape(rounded(sd, .1, 5), 1.23, .12, 5, (.72, .98, 1.2, 1.36, 1.6, 1.9, 2.2, 2.4), (1.9, 2.4, 2.9, 3.2, 3.5, 3.7), (-1, -.75, -.5, -.25, 0, .25, .5, .75, 1), df))
    scr = rounded([(-1.09, 1.55, .08), (1.09, 1.55, .08), (1.02, 2.36, .08), (-1.02, 2.36, .08)], .08); F = (2.6, 6)
    d1 = rounded([(2.44, 1.52, .04), (3.40, 1.52, .08), (3.16, 2.26, .08), (2.44, 2.26, .05)], .05); d2 = rounded([(1.66, 1.52), (2.32, 1.52), (2.32, 2.26), (1.66, 2.26)], .05)
    gl = [(scr, 'z', *F)]+[(p, 'x', *r) for p in (d1, d2) for r in ((.5, 3), (-3, -.5))]; gr = rounded([(-.72, .98), (.72, .98), (.76, 1.24), (-.76, 1.24)], .04); lo = rounded([(-.60, .52), (.60, .52), (.62, .74), (-.62, .74)], .03)
    for c in gl: cut(S.shell, *c)
    for p in (gr, lo): cut(S.shell, p, 'z', 2.6, 6)
    arch_cut(S, FA, R, .60, X)
    for p in (d1, d2): pass
    S.groove([((2.38, 2.42), (2.38, .72)), ((3.02, 1.38), (3.05, 1.15)), ((2.38, 2.42), (3.10, 2.42)), ((3.10, 2.42), (3.42, 1.50)), ((3.42, 1.50), (3.42, 1.0)), ((1.60, 2.42), (2.38, 2.42)), ((1.60, 2.42), (1.60, .72)), ((1.60, .72), (1.80, .72))])
    S.paint(P, ((0, 1.02, C), (1.02, 1.20, R1), (1.20, 1.235, C), (1.235, 1.265, R1), (1.265, 9, C)), 1500)
    for c in gl: S.patch(P, *c[:2], c[2:], -.010, .004, 'glass', (.05, .062, .066)); S.ring(P, *c[:2], c[2:])
    fz = lambda x, y, o=0: S.fz(x, y, o, 3.8)
    for p, n, w in ((gr, 5, .74), (lo, 4, .60)):
        S.patch(P, p, 'z', (2.6, 6), -.07, .003, 'dark', (.010,)*3); ys = [q[1] for q in p]
        for i in range(n): y = lerp(min(ys), max(ys), (i+1)/(n+1)); tube(P, 'metal' if p is gr else 'dark', (.36, .37, .38) if p is gr else TRIM, [(x, y, fz(x, y, -.018)) for x in np.linspace(-w, w, 9)], .013, 4)
        S.ring(P, p, 'z', (2.6, 6), .016, -.004, 'dark', TRIM, .010)
    for sg in (1, -1):
        lamp_unit(P, sg, .885, .80, fz(.86, .80, .004), .36, .20, ((.80, .062), (.955, .062))); box(P, 'lights', AMB, sg*.90, .665, fz(.86, .67, .012), .30, .045, .020, .006); tube(P, 'lights', (.95, .97, 1), [(sg*x, .915, fz(sg*x, .915, .010)) for x in (.72, .82, .92, 1.02)], .010, 4)
        spin_z(P, 'lights', WHT, [(.012, 0), (.010, .035), (-.004, .052)], (sg*.76, .56, fz(.76, .56, .006)), 12)
        # 大型後視鏡：上下支架、主鏡、廣角鏡
        x = 1.20; tube(P, 'dark', TRIM, [(sg*1.13, 2.18, 3.18), (sg*1.36, 2.22, 3.44), (sg*1.40, 2.14, 3.46)], .015, 5); tube(P, 'dark', TRIM, [(sg*1.17, 1.44, 3.40), (sg*1.36, 1.44, 3.46), (sg*1.40, 1.50, 3.46)], .015, 5); tube(P, 'dark', TRIM, [(sg*1.40, 2.14, 3.46), (sg*1.40, 1.50, 3.46)], .012, 5)
        box(P, 'dark', TRIM, sg*1.40, 1.93, 3.46, .19, .38, .085, .03, seg=2); box(P, 'metal', (.52, .56, .60), sg*1.40, 1.93, 3.416, .155, .33, .003, 0); box(P, 'dark', TRIM, sg*1.40, 1.61, 3.46, .19, .17, .085, .03, seg=2); box(P, 'metal', (.52, .56, .60), sg*1.40, 1.61, 3.416, .155, .135, .003, 0)
        for z in (2.46, 1.72): xx = S.sx(1.12, z); box(P, 'dark', (.018,)*3, sg*(xx-.003), 1.13, z+.06, .010, .07, .20, 0); box(P, 'metal', STEEL, sg*(xx+.024), 1.13, z+.06, .018, .030, .17, .006)
        for y in (.44, .68): box(P, 'dark', TRIM, sg*1.13, y, 1.68 if y > .5 else 1.70, .16, .035, .30, .006)
        tube(P, 'metal', STEEL, [(sg*1.245, .95, 1.545), (sg*1.275, .98, 1.545), (sg*1.275, 1.95, 1.545), (sg*1.23, 1.98, 1.545)], .013, 5)
        arch(P, 1.215, sg, FA, R, .60); big_wheel(P, sg, 1.07, FA, R, .15, True)
        lay_text(P, '救援隊', sg, 2.72, 1.33, .13, (.05, .055, .07), lambda y, z: S.sx(y, z, .004), ZH)
    for x0, dx in ((-.80, .62), (-.12, .62), (.50, .48)): tube(P, 'dark', RUB, [(x0+dx*t, 1.545+.30*t, fz(x0+dx*t, 1.545+.30*t, .016)) for t in np.linspace(0, 1, 6)], .010, 4)
    text(P, 'dark', (.05, .055, .07), '災 害 救 援', 0, 1.325, 0, .11, False, ZH)
    for t in P.p[-1][1].reshape(-1, 3): t[1] = -fz(t[0], t[2], .004)
    box(P, 'dark', TRIM, 0, .47, 3.80, 2.36, .16, .20, .04, seg=2); plate(P, .60, fz(0, .60, .03), 1, '北 830', 'さ 07-01')
    # 頂上警示燈排
    box(P, 'dark', TRIM, 0, 2.655, 2.86, 1.90, .05, .30, .012)
    for x, c in ((-.80, REDL), (-.48, REDL), (-.16, (.80, .82, .84)), (.16, (.80, .82, .84)), (.48, REDL), (.80, REDL)): box(P, 'lights', c, x, 2.735, 2.86, .30, .115, .25, .022, seg=2)
    for x in (-.55, .55): tube(P, 'metal', STEEL, [(x, 2.63, 2.40), (x, 2.68, 2.42), (x, 2.68, 2.62)], .035, 8)
    # 駕駛室內
    K = (.055, .057, .062); box(P, 'dark', (.018,)*3, 0, .98, 2.6, 2.2, .03, 2.0, 0); box(P, 'dark', K, 0, 1.38, 3.36, 2.1, .30, .44, .06); box(P, 'dark', (.10,)*3, 0, 1.75, 1.58, 2.2, 1.6, .03, 0)
    for x in (-.62, .62): box(P, 'dark', (.09, .092, .10), x, 1.20, 2.75, .56, .20, .54, .05); box(P, 'dark', (.09, .092, .10), x, 1.62, 2.46, .54, .72, .14, .05, rx=-.12); box(P, 'dark', (.09, .092, .10), x, 2.05, 2.40, .30, .18, .10, .03, rx=-.1)
    c = np.array([-.62, 1.60, 3.12]); u, v = np.array([1, 0, 0]), np.array([0, .5, .866]); tube(P, 'dark', RUB, [tuple(c+(u*math.cos(a)+v*math.sin(a))*.23) for a in np.linspace(0, 2*math.pi, 19)], .017, 5); tube(P, 'dark', RUB, [tuple(c-u*.21), tuple(c+u*.21)], .014, 4); kill(S.body)
    # 設備艙
    z0, z1, y0, y1 = -3.24, 1.38, .72, 2.68; bx = Skin(shape(rounded([(z0, y0), (z0, y1), (z1, y1), (z1, y0)], .05, 3), X, .045, 3, (1.0, 1.3, 1.9, 2.2, 2.4), (-2.5, -1.5, -.5, .5), (-.6, 0, .6), lambda x, y, z: (x, y+.03*(1-(x/X)**2)*ss(2.5, 2.68, y), z)))
    sh = [rounded(p, .025, 2) for p in ([(.28, .80), (1.24, .80), (1.24, 2.10), (.28, 2.10)], [(-1.44+.04, 1.22), (.18, 1.22), (.18, 2.10), (-1.44+.04, 2.10)], [(-3.08, 1.22), (-1.50, 1.22), (-1.50, 2.10), (-3.08, 2.10)])]
    for p in sh: cut(bx.shell, p, 'x', X-.10, 3); cut(bx.shell, p, 'x', -3, -X+.10)
    rd = [rounded([(a, .84), (b, .84), (b, 2.50), (a, 2.50)], .03, 2) for a, b in ((.03, 1.14), (-1.14, -.03))]
    for az in RA: arch_cut(bx, az, R, .60, X)
    bx.paint(P, ((0, 2.20, C), (2.20, 2.44, R1), (2.44, 2.475, C), (2.475, 2.505, R1), (2.505, 9, C)), 700)
    for p in sh:   # 鋁捲門：一片一片的橫條、下緣把手
        zs, ys = [q[0] for q in p], [q[1] for q in p]; a, b, lo_, hi = min(zs), max(zs), min(ys), max(ys); n = int((hi-lo_)/.075)
        for sg in (1, -1):
            box(P, 'dark', (.02,)*3, sg*(X-.075), (lo_+hi)/2, (a+b)/2, .010, hi-lo_, b-a, 0)
            for i in range(n): y = lo_+(i+.5)*(hi-lo_)/n; V = [(sg*(X-.060+o), y+e, z) for e, o in ((-.036, 0), (-.018, .016), (.018, .016), (.034, 0)) for z in (a+.01, b-.01)]; P.add(new('slat', V, [[2*k, 2*k+1, 2*k+3, 2*k+2] for k in range(3)]), 'metal', (.56, .57, .57), sharp=20); face_out(P, (sg, 0, 0))
            box(P, 'metal', (.30, .31, .31), sg*(X-.035), lo_+.055, (a+b)/2, .030, .045, (b-a)*.55, .008); bx.ring(P, p, 'x', (X-.3, 3) if sg > 0 else (-3, -X+.3), .022, -.002, 'metal', (.42, .43, .43), .006)
    for sg in (1, -1):
        lay_text(P, '災害救援車', sg, -.95, 2.32, .19, (.92, .92, .90), lambda y, z: X+.004, ZH, 'lights'); lay_text(P, '01', sg, .98, 2.32, .19, (.92, .92, .90), lambda y, z: X+.004, ZH, 'lights')
        for az in RA: arch(P, X-.012, sg, az, R, .60, .04, .62, TRIM); big_wheel(P, sg, .985, az, R, .20, False)
        box(P, 'dark', TRIM, sg*1.10, .30, -2.80, .34, .40, .02, .004)
        # 側防護欄、油箱、工具箱
        for y in (.52, .68): box(P, 'metal', STEEL, sg*1.20, y, .52, .035, .07, 1.36, .008)
        tube(P, 'metal', (.50, .51, .51), [(sg*.94, .52, -.02), (sg*.94, .52, .98)], .19, 14)
        for z in np.linspace(-3.0, 1.2, 7): box(P, 'lights', AMB if z > -2.9 else REDL, sg*(X+.006), 2.60, z, .018, .030, .10, .005)
        for z in (-2.9, 1.18): box(P, 'dark', TRIM, sg*(X+.012), 2.56, z-.18*(1 if z > 0 else -1), .05, .12, .20, .012); box(P, 'lights', WHT, sg*(X+.040), 2.56, z-.18*(1 if z > 0 else -1), .012, .09, .165, .003)
        # 車尾燈、鉸鏈、黃紅斜紋反光板
        lamp = (-3.262, 1.115); box(P, 'dark', TRIM, sg*1.11, .60, -3.30, .30, .17, .07, .014)
        for dx, c in ((-.09, REDL), (0, AMB), (.09, WHT)): box(P, 'lights', c, sg*1.11+dx, .60, -3.342, .078, .115, .016, .008)
        for y in (.98, 1.5, 2.0, 2.4): box(P, 'metal', STEEL, sg*1.165, y, -3.255, .10, .06, .030, .006)
        box(P, 'lights', REDL, sg*1.10, 2.60, -3.255, .20, .070, .035, .008)
        tube(P, 'metal', (.62, .63, .63), [(sg*.10, .90, -3.275), (sg*.10, 2.46, -3.275)], .014, 6); box(P, 'metal', STEEL, sg*.15, 1.38, -3.285, .13, .050, .030, .006)
        for p in rd[:1]: q = p if sg > 0 else mir(p); pts = [(x, y, -3.241) for x, y in q]+[(q[0][0], q[0][1], -3.241)]; tube(P, 'dark', (.012,)*3, pts, .007, 4)
        w = rounded([(sg*.60-.36, 1.70), (sg*.60+.36, 1.70), (sg*.60+.36, 2.14), (sg*.60-.36, 2.14)], .05); bx.patch(P, w, 'z', (-5, -2.8), .002, .004, 'glass', (.05, .062, .066)); bx.ring(P, w, 'z', (-5, -2.8), .02, -.006, 'dark', RUB, .008)
        for i in range(7):
            a, b, s_ = .06+i*.155, .06+(i+1)*.155, .10; V = [(sg*x, y, -3.2445) for x, y in ((a, .90), (b, .90), (min(b+s_*1.3, 1.13), 1.16), (min(a+s_*1.3, 1.13), 1.16))]; P.add(new('chev', V, [[0, 1, 2, 3]]), 'lights', (.72, .04, .025) if i % 2 else (.86, .62, .05)); face_out(P, (0, 0, -1))
    box(P, 'dark', TRIM, 0, .42, -3.36, 2.40, .12, .16, .02); box(P, 'metal', (.34, .35, .35), 0, .70, -3.36, 1.5, .02, .22, .004); plate(P, .60, -3.345, -1, '北 830', 'さ 07-01')
    # 車頂裝備：梯子、箱子、冷氣、欄杆、天線
    for x in (.42, .82): tube(P, 'metal', (.60, .61, .61), [(x, 2.80, -3.0), (x, 2.80, 1.1)], .022, 6)
    for z in np.linspace(-2.85, .95, 14): tube(P, 'metal', (.60, .61, .61), [(.42, 2.80, z), (.82, 2.80, z)], .013, 5)
    for z in (-2.6, .7): box(P, 'dark', TRIM, .62, 2.74, z, .56, .05, .06, .006)
    box(P, 'metal', (.40, .41, .41), -.58, 2.83, -1.95, .74, .24, 1.60, .025); box(P, 'body', C, -.58, 2.83, .55, .80, .24, .95, .06, seg=2); box(P, 'dark', (.016,)*3, -.58, 2.955, .55, .56, .006, .62, 0)
    for z in np.linspace(.30, .80, 7): box(P, 'dark', TRIM, -.58, 2.962, z, .56, .012, .022, 0)
    for z in (-2.45, -1.45): box(P, 'metal', STEEL, -.20, 2.85, z, .02, .09, .10, .004)
    tube(P, 'dark', RUB, [(-1.05, 2.68, 1.15), (-1.05, 3.45, 1.02)], .009, 4)
    # 底盤
    box(P, 'dark', (.018,)*3, 0, .60, .2, 1.70, .22, 6.6, .02)
    for x in (-.42, .42): box(P, 'metal', (.09,)*3, x, .52, .1, .09, .20, 6.7, .01)
    for az in (FA, *RA): tube(P, 'metal', (.13,)*3, [(-.95, R, az), (.95, R, az)], .06, 8); box(P, 'metal', (.13,)*3, 0, R, az, .40, .34, .36, .08)
    kill(bx.body); return P

# ---------------------------------------------------------------- 市區公車：長 10.9、寬 2.48、高 3.1；burned＝燒毀（長 10.4）
def bus(burned):
    P = Parts(); C = (.80, .79, .745) if not burned else (1, 1, 1); T1 = (1, 1, 1); L = 5.42 if not burned else 5.18; X = 1.24; H = 2.98; R = .50; AX = (3.0, -2.95)
    def df(x, y, z):
        u = x/X; x *= 1-.035*ss(1.2, 3, y)-.03*ss(L-.7, L, abs(z)); return (x, y+.03*(1-u*u)*ss(2.8, 2.98, y), z-math.copysign((.13 if z > 0 else .05)*u*u*ss(L-1.0, L, abs(z)), z))
    sd = [(-L, .42, .06), (-L, 2.70, .25), (-L+.22, H, .3), (L-.40, H, .35), (L-.10, 2.62, .25), (L, 1.25, .3), (L, .36, .06)]
    S = Skin(shape(rounded(sd, .1, 5), X, .13, 5, (.8, 1.18, 1.35, 1.7, 2.1, 2.45, 2.7) if not burned else (.6, .75, .9, 1.05, 1.18, 1.3, 1.5, 1.7, 1.9, 2.1, 2.3, 2.45, 2.55, 2.7, 2.8), [v for v in np.arange(-4.6, 4.7, 1.15 if not burned else .38)]+[L-.3, L-.12, -L+.12], (-1, -.7, -.35, 0, .35, .7, 1), df), .045)
    n = 7; zs = np.linspace(-L+.45, L-1.55, n+1); wins = [rounded([(a+.045, 1.28), (b-.045, 1.28), (b-.045, 2.42), (a+.045, 2.42)], .07, 3) for a, b in zip(zs, zs[1:])]
    drv = rounded([(L-1.42, 1.28, .06), (L-.42, 1.28, .10), (L-.50, 2.42, .12), (L-1.42, 2.42, .06)], .08, 3); doors = [(L-1.52, L-.42), (-.62, .62)]; F, K = (3.5, 9), (-9, -3.5)
    dr = [rounded([(a, .50), (b, .50), (b, 2.46), (a, 2.46)], .05, 3) for a, b in doors]
    scr = rounded([(-1.10, 1.22, .10), (1.10, 1.22, .10), (1.05, 2.46, .12), (-1.05, 2.46, .12)], .1); rw = rounded([(-.95, 1.55), (.95, 1.55), (.90, 2.30), (-.90, 2.30)], .1); dest = rounded([(-.90, 2.55), (.90, 2.55), (.86, 2.79), (-.86, 2.79)], .03)
    left = [w for w in wins if not any(min(q[0] for q in w) < b and max(q[0] for q in w) > a for a, b in doors)]
    op = [(p, 'x', .5, 3) for p in left]+[(p, 'x', .5, 3) for p in dr]+[(p, 'x', -3, -.5) for p in wins+[drv]]+[(scr, 'z', *F), (rw, 'z', *K)]
    for c in op+[(dest, 'z', *F)]: cut(S.shell, *c)
    for az in AX: arch_cut(S, az, R, .62, X)
    eng = rounded([(-.92, .62), (.92, .62), (.92, 1.36), (-.92, 1.36)], .04)
    S.groove([((a, 1.12), (b, 1.12)) for a, b in ((-L+.3, -3.7), (-2.2, 2.25))]+[((z, .46), (z, 1.12)) for z in (-L+1.0, -2.1, -1.2, 1.35, 2.2)])
    if burned:
        kill_bands = ((0, 9, C),)
    else: kill_bands = ((0, .74, C), (.74, .98, T1), (.98, 1.02, C), (1.02, 1.06, T1), (1.06, 2.52, C), (2.52, 9, C))
    S.paint(P, kill_bands, 2600 if not burned else 5200, not burned)
    P.p = [(q[0], q[1], q[2], np.where((np.abs(q[3]-1) < 1e-6).all(-1, keepdims=True), np.array((.58, .050, .032)), q[3])) if not burned else q for q in P.p]
    fz = lambda x, y, o=0: S.fz(x, y, o, L); bz = lambda x, y, o=0: S.bz(x, y, o, -L)
    for c in op:
        S.ring(P, *c[:2], c[2:], .020, -.012)
        if not burned: S.patch(P, *c[:2], c[2:], -.010, .004, 'glass', (.05, .062, .066))
    S.patch(P, dest, 'z', F, -.03, .003, 'dark', (.010,)*3); S.ring(P, dest, 'z', F, .015, -.004)
    if not burned: text(P, 'lights', (.95, .50, .06), 'BAS KHAS 101', 0, 2.67, 0, .17, False, ZH)
    if not burned:
        for t in P.p[-1][1].reshape(-1, 3): t[1] = -fz(t[0], t[2], -.020)
    for (a, b), p in zip(doors, dr):   # 折疊門：中柱、下段面板、扶手
        x = S.sx(1.2, (a+b)/2); box(P, 'dark', TRIM, x-.012, 1.48, (a+b)/2, .035, 1.94, .055, .006)
        for m in ((a*3+b)/4, (a+3*b)/4): box(P, 'dark', TRIM, x-.016, .72, m, .025, .40, (b-a)/2-.09, .006); burned and tube(P, 'metal', (.15, .105, .08), [(x-.06, 1.0, m), (x-.06, 1.75, m)], .014, 5)
    # 車廂：地板、椅子、扶手桿、駕駛座（完好的公車車窗不透明，只有燒毀的看得到裡面）
    sc = (.10, .16, .30) if not burned else (.09, .07, .055); fl = (.10,)*3 if not burned else (.035, .030, .027)
    if burned: box(P, 'dark', fl, 0, .66, 0, 2.2, .06, 2*L-.5, 0); box(P, 'dark', (.05, .045, .04), 0, 2.90, 0, 1.9, .02, 2*L-.9, 0)
    for z in np.arange(-L+1.0, L-2.2, .84) if burned else ():
        for x in (-.83, .83):
            if x > 0 and any(a-.35 < z < b+.35 for a, b in doors): continue
            if burned:   # 只剩鐵架
                V = [(x-.36, 1.12, z), (x-.36, 1.70, z-.16), (x+.36, 1.70, z-.16), (x+.36, 1.12, z)]; tube(P, 'metal', (.16, .11, .08), V, .016, 4); tube(P, 'metal', (.16, .11, .08), [(x-.36, 1.12, z), (x-.36, 1.10, z+.40), (x+.36, 1.10, z+.40), (x+.36, 1.12, z)], .016, 4)
                for e in (-.3, .3): tube(P, 'metal', (.14, .10, .08), [(x+e, .68, z+.1), (x+e, 1.11, z+.12)], .016, 4)
                for e in (-.15, .12): tube(P, 'metal', (.14, .10, .08), [(x+e, 1.12, z), (x+e, 1.70, z-.16)], .008, 3)
            else: box(P, 'dark', sc, x, 1.10, z+.2, .78, .10, .44, .03); box(P, 'dark', sc, x, 1.45, z-.05, .78, .62, .08, .03, rx=-.14); box(P, 'dark', TRIM, x, .88, z+.2, .60, .36, .06, 0)
    for z in np.arange(-L+1.2, L-1.6, 1.7) if burned else ():
        for x in (-.42, .42): tube(P, 'metal', (.66, .46, .06) if not burned else (.15, .105, .08), [(x, .69, z), (x+(.05*math.sin(z*5) if burned else 0), 1.8, z+(.06*math.cos(z*7) if burned else 0)), (x, 2.90, z)], .017, 5)
    if burned: box(P, 'dark', TRIM if not burned else fl, -.62, 1.10, L-.55, .95, .34, .36, .05); cc = np.array([-.62, 1.32, L-.82]); tube(P, 'dark', RUB, [tuple(cc+np.array([math.cos(a), .42*math.sin(a), .9*math.sin(a)])*.23) for a in np.linspace(0, 2*math.pi, 17)], .016, 4)
    # 車頭：燈組、保險桿、雨刷、鏡子
    for sg in (1, -1):
        if not burned:
            lamp_unit(P, sg, .86, .92, fz(.86, .92, .002), .46, .22, ((.74, .072), (.94, .072))); box(P, 'lights', AMB, sg*.90, 1.075, fz(.88, 1.07, .010), .34, .045, .020, .006)
            tube(P, 'dark', TRIM, [(sg*1.12, 2.55, L-.25), (sg*1.30, 2.60, L+.05), (sg*1.36, 2.45, L+.08)], .022, 6); box(P, 'dark', TRIM, sg*1.36, 2.20, L+.08, .20, .42, .10, .035, seg=2); box(P, 'metal', (.52, .56, .60), sg*1.36, 2.20, L+.028, .16, .36, .003, 0)
        else: box(P, 'dark', (.02,)*3, sg*.86, .92, fz(.86, .92, -.03), .44, .22, .08, 0)
        for y, c, h in ((1.32, REDL, .15), (1.14, AMB, .10), (1.00, WHT, .10)):
            zz = bz(sg*1.04, y, .004); box(P, 'dark', TRIM, sg*1.04, y, zz, .17, h+.03, .03, .008)
            if not burned: box(P, 'lights', c, sg*1.04, y, zz-.014, .14, h, .022, .008)
        for az in AX: arch(P, S.sx(1.0, az, 0, X), sg, az, R, .62, .04, .55); big_wheel(P, sg, 1.06, az, R, .15, az > 0, (.60, .61, .61) if not burned else (.20, .13, .09), (.026, .027, .028) if not burned else (.05, .043, .038))
        for z in np.arange(-L+.7, L-.7, 1.45):
            if not burned: xx = S.sx(2.84, z); box(P, 'lights', AMB, sg*(xx+.004), 2.70, z, .020, .035, .09, .005)
    box(P, 'dark', TRIM if not burned else (.05, .042, .036), 0, .50, L-.02, 2.34, .24, .16, .05, seg=2); box(P, 'dark', TRIM if not burned else (.05, .042, .036), 0, .52, -L-.01, 2.36, .22, .12, .04, seg=2)
    if not burned:
        plate(P, .72, fz(0, .72, .012), 1, 'KL', 'WXA 1019'); plate(P, .74, bz(0, .74, .012), -1, 'KL', 'WXA 1019')
        for x0, dx in ((-.92, .85), (.92, -.85)): tube(P, 'dark', RUB, [(x0+dx*t, 1.20+.62*t*t, fz(x0+dx*t, 1.20+.62*t*t, .018)) for t in np.linspace(0, 1, 6)], .011, 4)
        text(P, 'dark', (.05, .055, .07), '101', 0, 1.46, bz(0, 1.46, .004), .16, True, ZH)
    # 車尾引擎蓋：百葉
    pts = eng+[eng[0]]; tube(P, 'dark', (.012,)*3, [(x, y, bz(x, y, -.001)) for x, y in pts], .007, 4)
    for i in range(9): y = .84+i*.052; tube(P, 'dark', TRIM if not burned else (.06, .05, .042), [(x, y, bz(x, y, .003)) for x in np.linspace(-.72, .72, 5)], .012, 4)
    # 車頂：冷氣機組兩座、通風艙蓋、導水條
    if not burned:
        box(P, 'body', C, 0, 3.10, -1.2, 1.70, .24, 3.0, .09, seg=3); box(P, 'body', C, 0, 3.08, 2.6, 1.30, .18, 1.2, .07, seg=3)
        for z in (-2.05, -.95): spin_y(P, (0, 3.222, z), .40)
        for sg in (1, -1): [box(P, 'dark', (.016,)*3, sg*.853, 3.10, z, .006, .13, .62, 0) for z in (-2.2, -1.4, -.6)]
    else: box(P, 'dark', (.05, .043, .037), 0, 3.02, -1.2, 1.5, .10, 2.6, .03); 
    for sg in (1, -1): tube(P, 'dark', TRIM if not burned else (.08, .06, .05), [(sg*S.sx(2.62, z, .004), 2.62, z) for z in np.linspace(-L+.5, L-.6, 9)], .011, 4)
    box(P, 'dark', (.018,)*3, 0, .44, 0, 2.0, .20, 2*L-1.0, .02)
    if burned: char(P, L)
    kill(S.body); return P
def spin_y(P, at, r):
    n = 20; V = [(at[0]+math.cos(2*math.pi*i/n)*q, at[1]+h, at[2]+math.sin(2*math.pi*i/n)*q) for h, q in ((0, r), (.030, r), (.030, r*.90), (.004, r*.88), (.004, .001)) for i in range(n)]; P.add(new('fan', V, [[k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i] for k in range(4) for i in range(n)]), 'dark', (.030,)*3, sharp=40)
    T = P.p[-1]
    for ti in range(len(T[1])):
        if T[2][ti].mean(0)[2] < -.05: T[1][ti] = T[1][ti][::-1].copy(); T[2][ti] = -T[2][ti][::-1]
    for i in range(7): a = 2*math.pi*i/7; V = [(at[0]+math.cos(a+e)*r*q, at[1]+.012+h, at[2]+math.sin(a+e)*r*q) for e, q, h in ((-.10, .2, 0), (-.05, .86, .002), (.32, .86, .012), (.30, .2, .008))]; P.add(new('blade', V, [[0, 1, 2, 3]]), 'metal', (.16,)*3); face_out(P, (0, 1, 0))
def char(P, L):   # 高溫：車頂往中間塌、鐵皮起伏、窗洞上方燻黑、下緣剩鏽
    wv = lambda x, y, z, s: np.sin(x*4.1+z*2.3+s)*np.sin(y*5.3-z*1.7+s*1.7)*.6+np.sin(x*9.1-y*8.3+s*2.3)*np.sin(z*7.7+y*3.1)*.4
    for i, (part, T, N, Cc) in enumerate(P.p):
        x, y, z = T[..., 0].copy(), T[..., 2].copy(), -T[..., 1].copy(); up = np.clip((y-1.3)/1.7, 0, 1); w = wv(x, y, z, 1); mid = np.exp(-((z+.6)/2.4)**2)
        y2 = y-up*up*(.20*mid+.05*wv(x*.5, 0, z*.6, 4)); x2 = x+up*.045*wv(0, y, z*.7, 2)+(w*.010 if part == 'body' else 0); z2 = z+up*.03*wv(x, y, 0, 6)
        T[..., 0], T[..., 2], T[..., 1] = x2, y2, -z2
        if part == 'body':
            soot = np.clip((y-1.15)/1.0, 0, 1)*(.72+.28*w); near_win = np.clip(1-np.abs(y-2.55)/.35, 0, 1)*.35; rust = .5+.5*wv(x*.8, y*.7, z*.5, 9); ash = np.clip(wv(x*1.9, y*1.4, z*1.6, 11), 0, 1); k = np.clip(.46-.33*soot-near_win*.4+.13*w-.10*rust, .035, .6)
            col_ = np.stack([k+.10*ash, k*(.70+.18*soot-.14*rust)+.095*ash, k*(.50+.36*soot-.20*rust)+.09*ash], -1); P.p[i] = (part, T, N, col_)
            e = .16; n2 = N+e*np.stack([wv(z, x, y, 5), wv(y, z, x, 7), wv(x, y, z, 3)], -1); N[:] = n2/np.linalg.norm(n2, axis=-1, keepdims=True)
def build(vi):
    P = truck() if vi == 0 else bus(vi == 2)
    if not any(q[0] == 'glass' for q in P.p): box(P, 'glass', (.02,)*3, 0, .5, 0, .01, .01, .01, 0)
    if not any(q[0] == 'lights' for q in P.p): box(P, 'lights', (.02,)*3, 0, .5, 0, .01, .01, .01, 0)
    return P, None
_tail = _src[_src.index('# ---------------------------------------------------------------- 合併、烘頂點遮蔽、輸出'):]
_tail = _tail.replace('ao = .16+.84*ao**.85', 'ao = .46+.54*ao**.85').replace('/cars.glb', '/heavy.glb').replace('/cars_{i}', '/heavy_{i}').replace('PAINT = [(.40, .035, .028), (.62, .64, .62), (.05, .10, .16)]', 'PAINT = [(1, 1, 1)]*3').replace('o.location.x = i*2.6', 'o.location.x = i*4.2').replace('mid = (len(ONLY)-1)*1.3; d = 1 if len(ONLY) > 1 else .62', 'mid = 4.2; d = 1.55').replace('.62, .2)', '1.5, .2)').replace('.62, -.2)', '1.5, -.2)').replace("(-6, 0, -6), (6, 0, -6), (6, 0, 6), (-6, 0, 6)", "(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)")
_a, _b = _tail.split('# ---------------------------------------------------------------- 預覽'); exec(_a)
def out(file, pick):
    for o, _, _ in KEEP: o.select_set(o.name.startswith(pick))
    bpy.ops.export_scene.gltf(filepath=OUT+file, export_format='GLB', use_selection=True, export_materials='NONE', export_vertex_color='ACTIVE', export_yup=True, export_texcoords=False, export_animations=False)
out('/heavy.glb', ('v0', 'v1'))
names = [o.name for o, _, _ in KEEP]   # 燒毀的公車自己一個檔，步行關只載這一份
for o, _, _ in KEEP: o.name = 'old_'+o.name
for (o, _, _), n in zip(KEEP, names):
    if n.startswith('v2'): o.name = 'v0'+n[2:]
out('/wreck-bus.glb', 'v0')
for (o, _, _), n in zip(KEEP, names): o.name = 'tmp_'+n
for (o, _, _), n in zip(KEEP, names): o.name = n
exec(_b)
