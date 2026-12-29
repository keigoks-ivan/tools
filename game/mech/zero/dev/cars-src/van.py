# 日系高頂救護車：blender -b --factory-startup -P van.py -- <輸出資料夾>。輸出 van.glb：v0_body/dark/metal/glass/lights
# 長 6、寬 2.2（含後視鏡 2.46）、高 2.66 公尺，面向 +Z。車窗、紅色腰帶、字、燈都做在模型裡，場景不用再貼。
import os, sys
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars.py'), encoding='utf-8').read()
exec(_src[:_src.index('# ---------------------------------------------------------------- 車身曲面')].replace("OUT = A[0]; ONLY = [int(i) for i in A[1].split(',')] if len(A) > 1 else [0, 1, 2]", 'OUT = A[0]; ONLY = [0]'))
exec(_src[_src.index('def wheel(P, s, sg, az):'):_src.index('def interior(P, s):')])
_spin, _tube, _box = spin, tube, box   # 救護車庫一次停八台：小零件用疏一點的分段
spin = lambda P, part, c, prof, at, n=24, side=1, **k: _spin(P, part, c, prof, at, max(8, int(n*.75)), side, **k)
tube = lambda P, part, c, pts, r, n=6: _tube(P, part, c, pts, r, 5 if r > .012 else 3 if r < .005 else 4)
def box(P, part, c, x, y, z, w, h, d, bev=.004, **k):
    m = sorted((w, h, d))
    if m[1] < .035 or m[0] < .013: bev = 0
    if m[2] < .5: k['seg'] = 1
    _box(P, part, c, x, y, z, w, h, d, bev, **k)
RUB, TRIM = (.022, .023, .025), (.034, .035, .037)
WHITE, RED = (.93, .93, .915), (.60, .030, .026)
AX = (-1.88, 1.98); R = .37; ARCH = .425; W2 = 1.10; FONTJ = 'C:/Windows/Fonts/BIZ-UDGothicB.ttc'
ss = lambda a, b, v: (lambda t: t*t*(3-2*t))(max(0, min(1, (v-a)/(b-a))))
# 側面輪廓（z, y, 圓角）：短車頭、斜擋風玻璃、車頂前緣的燈罩隆起
SIDE = [(-3.0, .34, .08), (-3.0, 1.30, .3), (-2.93, 2.44, .22), (-2.60, 2.585, .3), (.55, 2.60, .5), (1.18, 2.52, .30), (1.52, 2.20, .10), (2.50, 1.34, .16), (2.83, 1.20, .22), (2.97, .82, .2), (3.0, .60, .05), (2.97, .34, .08)]
SIDEW = [(.30, 1.055), (.62, 1.092), (.98, 1.10), (1.16, 1.092), (1.32, 1.082), (2.02, 1.03), (2.34, .985), (2.62, .90)]

def build():
    P = Parts(); body = prism(rounded(SIDE, .1, 5), 'x', -W2, W2)
    m = body.modifiers.new('b', 'BEVEL'); m.width = .15; m.segments = 6; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(50); m.use_clamp_overlap = True; apply(body)
    bm = bmesh.new(); bm.from_mesh(body.data); cut_ = lambda p, n: bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=B(*p), plane_no=B(*n))
    for y in (.44, .62, .80, .98, 1.07, 1.16, 1.24, 1.32, 1.5, 1.7, 1.9, 2.02, 2.2, 2.34, 2.46): cut_((0, y, 0), (0, 1, 0))
    for z in (-2.9, -2.75, -2.5, -2.0, -1.4, -.8, -.2, .4, .9, 1.3, 1.6, 1.9, 2.15, 2.4, 2.6, 2.75, 2.86, 2.94): cut_((0, 0, z), (0, 0, 1))
    for x in (.18, .36, .54, .70, .84, .95): cut_((x, 0, 0), (1, 0, 0)); cut_((-x, 0, 0), (1, 0, 0))
    # 車側微鼓、往上收；車頭俯視是弧線、兩角往後包
    for v in bm.verts:
        x, y, z = G(v.co); u = x/W2; k = pchip(SIDEW, y)/W2; a = ss(1.5, 3.0, z); r = ss(-2.4, -3.0, z)
        x *= k*(1-.085*a*ss(.2, 1.3, y)-.03*r)
        z -= (.20+.05*ss(1.2, 1.9, y))*u*u*ss(.9, 2.2, z)+.07*max(0, abs(u)-.55)*ss(1.2, 2.8, z); z += .05*u*u*r
        v.co = B(x, y+.012*(1-u*u)*ss(2.3, 2.55, y), z)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(body.data); bm.free(); body.data.update()
    # 平滑成一張連續曲面，反光才不會一格一格
    ref = refof(body); near = lambda c: ref[0].find_nearest(B(*c)); ray = lambda o, d: ref[0].ray_cast(B(*o), B(*d))[0]
    fz = lambda x, y, off=0: (lambda h: (-h.y if h else 2.9))(ray((x, y, 5), (0, 0, -1)))+off
    bz = lambda x, y, off=0: (lambda h: (-h.y if h else -2.95))(ray((x, y, -5), (0, 0, 1)))-off
    sx = lambda y, z, off=0: (lambda h: (h.x if h else W2))(ray((3, y, z), (-1, 0, 0)))+off
    shell = solid(body, .035)
    def cut(o, pts, axis, a, b): k = prism(pts, axis, a, b); boolean(o, k); kill(k)
    sides = lambda pts: [(pts, 'x', .5, 2), (pts, 'x', -2, -.5)]
    fdoor = rounded([(1.02, 1.40, .04), (2.10, 1.40, .10), (1.44, 2.05, .10), (1.02, 2.05, .06)], .05)
    slide, quart = (rounded([(a, 1.40), (b, 1.40), (b, 2.05), (a, 2.05)], .07) for a, b in ((-.62, .86), (-2.52, -.78)))
    screen = rounded([(-.99, 1.435, .09), (.99, 1.435, .09), (.905, 2.17, .10), (-.905, 2.17, .10)], .1)
    rear = rounded([(-.80, 1.42), (.80, 1.42), (.76, 2.06), (-.76, 2.06)], .09)
    lamp = rounded([(.60, .84, .04), (.985, .86, .05), (.975, 1.16, .07), (.80, 1.13, .06), (.62, 1.00, .05)], .05, 4)
    grille = rounded([(-.56, .85), (.56, .85), (.585, 1.02), (-.585, 1.02)], .035); intake = rounded([(-.66, .42), (.66, .42), (.70, .60), (-.70, .60)], .04); fog = rounded([(.76, .46), (.95, .46), (.96, .60), (.78, .60)], .04)
    tail = rounded([(.865, .76, .03), (1.02, .76, .03), (1.01, 1.34, .04), (.885, 1.34, .04)], .03)
    FR, BK = (1.9, 4), (-4, -2.6)
    opened = [q for p in (fdoor,) for q in sides(p)]+[(screen, 'z', 1.2, 4)]          # 看得到駕駛室
    closed = [q for p in (slide, quart) for q in sides(p)]+[(rear, 'z', *BK)]          # 病患艙貼霧面膜
    for c in opened+closed: cut(shell, *c)
    for az in AX:
        ring = [(az+ARCH*math.cos(t), R+.01+ARCH*math.sin(t)) for t in np.linspace(0, math.pi, 21)]+[(az-ARCH, -.2), (az+ARCH, -.2)]
        cut(shell, ring, 'x', W2-.34, 2); cut(shell, ring, 'x', -2, -W2+.34)
    for p in (lamp, mir(lamp), grille, intake, fog, mir(fog)): cut(shell, p, 'z', *FR)
    for p in (tail, mir(tail)): cut(shell, p, 'z', *BK)
    # 門縫：真的切出 7 mm 的溝
    g_ = .0035; L_ = lambda pts: [(pts[i], pts[i+1]) for i in range(len(pts)-1)]
    for pts in ([(.96, 2.30), (.96, .50)], [(2.17, 1.33), (2.24, 1.10), (2.25, .86)], [(.96, 2.30), (1.24, 2.26)], [(-.72, 2.30), (-.72, .50), (.96, .50), (1.53, .50)], [(-.72, 2.30), (.96, 2.30)]):
        for a, b in L_(pts):
            a, b = np.array(a), np.array(b); t = (b-a)/np.linalg.norm(b-a); n = np.array([-t[1], t[0]])*g_; a = a-t*.003; b = b+t*.003
            k = prism([tuple(a-n), tuple(b-n), tuple(b+n), tuple(a+n)], 'x', -2, 2); q = solid(body, .012, .002); boolean(k, q, 'INTERSECT'); kill(q); boolean(shell, k); kill(k)
    # 車身：紅色腰帶從同一張鈑金切出來，不是貼紙
    band = lambda o, op, ys: (lambda k: (boolean(o, k, op), kill(k)))(prism([(-4, ys[0]), (4, ys[0]), (4, ys[1]), (-4, ys[1])], 'x', -2, 2))
    def paint(d=.004): return lambda c, n: (lambda r: r[3] < d or abs(r[1].dot(n)) < .7)(near(c))
    for ys, color, tgt in (((-1, 1.055), WHITE, 1300), ((1.055, 1.205), RED, 0), ((1.205, 1.232), WHITE, 0), ((1.232, 1.252), RED, 0), ((1.252, 4), WHITE, 1450)):
        q = copy(shell); band(q, 'INTERSECT', ys)
        if not tgt: m = q.modifiers.new('p', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(3); apply(q)
        P.add(q, 'body', color, ref, tgt, paint() if tgt else lambda c, n: (lambda r: r[3] < .025 and r[1].dot(n) > -.6)(near(c)))
    kill(shell)
    out = lambda c, n: near(c)[1].dot(n) > .5
    def patch(poly, axis, rng, off, th, part, c, tgt=60, sharp=60):
        k = prism(poly, axis, *rng); g = solid(body, th, off); boolean(g, k, 'INTERSECT'); kill(k); P.add(g, part, c, ref if abs(off) < .003 else None, tgt, out, sharp=sharp)
    for p, ax, a, b in opened+closed:
        fw = ax == 'z'; tgt = 170 if fw else 50
        patch(p, ax, (a, b), -.008, .004, 'glass', (.05, .062, .066), tgt)
        if (p, ax, a, b) in closed: patch(p, ax, (a, b), -.030, .003, 'dark', (.17, .195, .20), 40)
        big, sm = prism(grow(p, .012), ax, a, b), prism(grow(p, -.013), ax, a, b); r = solid(body, .004, .002); boolean(r, big, 'INTERSECT'); boolean(r, sm); kill(big, sm); P.add(r, 'dark', RUB, None, 140, out, sharp=60)
    # 滑門窗中間的直框、滑門軌道、把手
    for sg in (1, -1):
        for zc in (.12, -1.65): ys = (1.40, 1.72, 2.05); V = [(sg*sx(y, zc, .003), y, zc+e) for y in ys for e in (-.024, .024)]; P.add(new('bar', V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in (0, 1)]), 'dark', RUB); face_out(P, (sg, 0, 0))
        box(P, 'dark', (.05, .05, .052), sg*(sx(1.28, -1.7)-.004), 1.30, -1.72, .022, .030, 1.86, .004)
        for z in (1.10, -.56): x = sx(1.0, z); box(P, 'dark', (.018,)*3, sg*(x-.004), 1.0, z, .010, .075, .20, .004); box(P, 'metal', (.62, .63, .64), sg*(x+.026), 1.003, z, .016, .030, .185, .007, seg=2); [box(P, 'metal', (.55, .56, .57), sg*(x+.010), 1.003, z+e, .026, .024, .022, .004) for e in (-.078, .078)]
    # ---- 車頭燈：黑底、兩顆魚眼、一條日行燈、透明殼
    for sg, p in ((1, lamp), (-1, mir(lamp))):
        patch(p, 'z', FR, -.075, .003, 'dark', (.030, .031, .034), 60); patch(p, 'z', FR, -.003, .003, 'glass', (.10, .11, .115), 90)
        for x, y, r in ((.72, .955, .050), (.875, .985, .062)):
            zc = fz(sg*x, y, -.082); spin_z(P, 'metal', (.60, .62, .64), [(0, r*.55), (.030, r*1.02), (.048, r*1.14), (.050, r*1.24), (.030, r*1.28)], (sg*x, y, zc), 16); spin_z(P, 'lights', (.78, .84, .88), [(.034, 0), (.032, r*.45), (.024, r*.78), (.010, r*.92)], (sg*x, y, zc), 14)
        tube(P, 'lights', (.95, .97, 1.0), [(sg*x, y, fz(sg*x, y, -.028)) for x, y in ((.63, .865), (.72, .868), (.82, .872), (.92, .878), (.957, .90), (.955, 1.0), (.948, 1.10))], .008, 5)
        x, y = .90, 1.115; box(P, 'lights', (.85, .40, .06), sg*x, y, fz(sg*x, y, -.034), .10, .030, .012, .004, ry=sg*.35)
    for p, n_, yy in ((grille, 4, (.85, 1.02)), (intake, 3, (.42, .60))):
        patch(p, 'z', FR, -.060, .003, 'dark', (.010,)*3, 40)
        for i in range(n_): y = lerp(*yy, (i+1)/(n_+1)); w = .555 if yy[0] > .8 else .66; tube(P, 'metal' if yy[0] > .8 else 'dark', (.50, .51, .52) if yy[0] > .8 else TRIM, [(x, y, fz(x, y, -.014)) for x in np.linspace(-w, w, 9)], .0105 if yy[0] > .8 else .008, 5)
        q = grow(p, .004); tube(P, 'metal' if yy[0] > .8 else 'dark', (.55, .56, .57) if yy[0] > .8 else TRIM, [(x, y, fz(x, y, .001)) for x, y in q[::2]+q[:1]], .008, 5)
    for sg, p in ((1, fog), (-1, mir(fog))): patch(p, 'z', FR, -.045, .003, 'dark', (.018,)*3, 20); spin_z(P, 'lights', (.80, .82, .78), [(.016, 0), (.014, .028), (.004, .040), (-.02, .046)], (sg*.86, .53, fz(sg*.86, .53, -.030)), 14)
    # 保險桿分線、下護板、車牌
    tube(P, 'dark', (.012,)*3, [(x, .735, fz(x, .735, -.001)) for x in np.linspace(-1.0, 1.0, 19)], .0045, 4)
    for x in np.linspace(-.9, .9, 7): box(P, 'dark', TRIM, x, .365, fz(x, .40, -.03), .31, .055, .07, .012, ry=.24*x)
    try: zh = bpy.data.fonts.load(FONTJ, check_existing=True)
    except Exception: zh = None
    def plate(y, z, k):
        box(P, 'dark', TRIM, 0, y, z-k*.004, .345, .180, .010, .004); box(P, 'lights', (.80, .81, .78), 0, y, z+k*.002, .330, .165, .004, .001)
        text(P, 'dark', (.02, .10, .05), '北 800', 0, y+.050, z+k*.0052, .042, k < 0, zh); text(P, 'dark', (.02, .10, .05), 'さ 01-19', 0, y-.022, z+k*.0052, .080, k < 0, zh)
    plate(.655, fz(0, .655, .012), 1); plate(.80, bz(0, .80, .010), -1)
    # 雨刷
    for x0, dx in ((-.62, .60), (.02, .62)):
        pts = [(x0+dx*t, 1.44+.10*t+.10*t*t, 0) for t in np.linspace(0, 1, 7)]; tube(P, 'dark', RUB, [(x, y, fz(x, y, .012)) for x, y, _ in pts], .0085, 4)
    V = [(x, y, fz(x, y, o)) for x in np.linspace(-.90, .90, 13) for y, o in ((1.352, .001), (1.366, .012), (1.418, .010), (1.430, .001))]; P.add(new('cowl', V, [[i*4+j, i*4+j+1, i*4+j+5, i*4+j+4] for i in range(12) for j in range(3)]), 'dark', TRIM, sharp=50); face_out(P, (0, .5, 1))
    # ---- 車頂前緣整條紅色警示燈：順著車頂彎，中間一段白
    def bar(x0, x1, y0, y1, part, c, off, n=10):
        V, F = [], []
        for x in np.linspace(x0, x1, n):
            for y, o in ((y0, -.02), (y0+.012, off), (y1-.012, off), (y1, -.02)): V.append((x, y, fz(x, y, o)))
        F = [[i*4+j, i*4+j+1, i*4+j+5, i*4+j+4] for i in range(n-1) for j in range(3)]+[[0, 1, 2, 3], [4*n-4, 4*n-3, 4*n-2, 4*n-1]]; P.add(new('bar', V, F), part, c, sharp=40)
    bar(-.90, .90, 2.250, 2.262, 'dark', TRIM, .030, 14); bar(-.90, .90, 2.418, 2.430, 'dark', TRIM, .030, 14)
    for x0, x1, c in ((-.89, -.60, RED2), (-.59, -.20, RED2), (-.19, .19, (.80, .82, .84)), (.20, .59, RED2), (.60, .89, RED2)): bar(x0, x1, 2.262, 2.418, 'lights', c, .036, 6)
    for sg in (1, -1):
        for z in (.30, -2.55):   # 車側上緣小警示燈
            box(P, 'dark', TRIM, sg*(sx(2.27, z)+.002), 2.27, z, .020, .100, .30, .008); box(P, 'lights', RED2, sg*(sx(2.27, z)+.014), 2.27, z, .020, .072, .27, .008, seg=2)
        box(P, 'dark', TRIM, sg*.70, 2.29, bz(sg*.70, 2.29, .002), .34, .115, .022, .008); box(P, 'lights', RED2, sg*.70, 2.29, bz(sg*.70, 2.29, .016), .31, .085, .022, .008, seg=2)
        # 車尾燈
        p = tail if sg > 0 else mir(tail); patch(p, 'z', BK, -.040, .003, 'dark', (.08, .010, .008), 30); patch(p, 'z', BK, -.003, .003, 'glass', (.36, .018, .014), 60)
        for y, c, h in ((1.22, (.78, .045, .03), .19), (1.03, (.85, .38, .05), .12), (.87, (.80, .80, .76), .13)): box(P, 'lights', c, sg*.945, y, bz(sg*.945, y, -.022), .095, h, .016, .008, seg=2)
        box(P, 'lights', (.45, .03, .02), sg*.80, .50, bz(sg*.80, .50, .003), .13, .040, .010, .003)
        # 後視鏡：支架＋殼＋鏡面
        z = 2.06; x = sx(1.42, z); tube(P, 'dark', TRIM, [(sg*(x-.01), 1.42, z), (sg*(x+.07), 1.44, z+.02), (sg*(x+.11), 1.50, z+.02)], .016, 6); tube(P, 'dark', TRIM, [(sg*(x-.05), 1.80, z-.25), (sg*(x+.05), 1.80, z-.06), (sg*(x+.11), 1.78, z+.02)], .012, 6)
        box(P, 'dark', TRIM, sg*(x+.125), 1.645, z+.02, .165, .34, .095, .035, seg=3); box(P, 'metal', (.52, .56, .60), sg*(x+.125), 1.66, z-.029, .130, .20, .003, .001); box(P, 'metal', (.52, .56, .60), sg*(x+.125), 1.51, z-.029, .130, .065, .003, .001); box(P, 'lights', (.85, .40, .06), sg*(x+.150), 1.60, z+.069, .09, .020, .008, .003)
        # 踏板、側裙、擋泥板、輪拱唇
        box(P, 'dark', TRIM, sg*(W2-.075), .335, .08, .13, .075, 2.86, .02, seg=2); box(P, 'metal', (.40, .41, .42), sg*(W2-.045), .376, .12, .14, .012, 1.55, .004)
        for az in AX:
            V, F = [], []; pts = np.linspace(-.10, math.pi+.10, 21)
            for a in pts:
                for r_, off in ((ARCH-.006, -.05), (ARCH-.006, .010), (ARCH+.030, .012), (ARCH+.044, -.003)):
                    z_, y_ = az+r_*math.cos(a), R+.01+r_*math.sin(a); V.append((sg*sx(max(y_, .36), z_, off), y_, z_))
            F = [[i*4+j, i*4+j+1, i*4+j+5, i*4+j+4] for i in range(len(pts)-1) for j in range(3)]; P.add(new('lip', V, F), 'dark', TRIM, sharp=50)
            V = []; rr = ARCH+.004
            for a in np.linspace(-.1, math.pi+.1, 13): V += [(sg*(W2-.03), R+.01+rr*math.sin(a), az+rr*math.cos(a)), (sg*(W2-.40), R+.01+rr*math.sin(a), az+rr*math.cos(a))]
            P.add(new('liner', V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(12)]+[[2*i+1 for i in range(13)]]), 'dark', (.014,)*3); T = P.p[-1]; c0 = np.array(B(sg*(W2-.2), R, az))
            for ti in range(len(T[1])):
                n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])
                if n_@(c0-T[1][ti].mean(0)) < 0: T[1][ti] = T[1][ti][::-1].copy(); n_ = -n_
                T[2][ti][:] = n_/(np.linalg.norm(n_)+1e-12)
            wheel(P, dict(R=R, W=2*W2-.03, face='hatch'), sg, az); box(P, 'dark', (.02,)*3, sg*(W2-.17), .27, az-ARCH-.03, .26, .30, .014, .004)
        # 車側字：消防局名、車號（字貼著微鼓的車側）
        for s_, z, y, h in (('北地区消防局', -.05, .80, .17), ('救急 03', -2.52+.52, 2.17-.02, .13)):
            side_text(P, s_, sg, z, y, h, sx, zh)
    # 車頭、車尾的字
    text(P, 'dark', (.45, .02, .02), '救 急', 0, 1.285, 0, .15, False, zh); P.p[-1][1][:, :, 2] = 1.285+(P.p[-1][1][:, :, 2]-1.285)*.50; lay(P, lambda x, y: fz(x, y, .004)); text(P, 'dark', (.45, .02, .02), '救急 03', 0, 2.17, 0, .13, True, zh); lay(P, lambda x, y: bz(x, y, .004))
    # 尾門：把手、開縫、後保險桿、雨刷、高位煞車燈
    for q in ([(-.86, .60), (.86, .60), (.86, .72)], [(-.86, .60), (-.86, .72)], [(-.86, 1.36), (-.86, 2.20)], [(.86, 1.36), (.86, 2.20)], [(-.86, 2.40), (.86, 2.40)], [(-.86, 2.20), (-.86, 2.40)], [(.86, 2.20), (.86, 2.40)]):
        pts = [tuple(np.array(a)+(np.array(b)-np.array(a))*t) for a, b in L_(q) for t in np.linspace(0, 1, 9)]; tube(P, 'dark', (.012,)*3, [(x, y, bz(x, y, -.002)) for x, y in pts], .0045, 4)
    box(P, 'dark', (.018,)*3, 0, .985, bz(0, .985, .003), .52, .060, .010, .004); box(P, 'metal', (.60, .61, .62), 0, .995, bz(0, .985, .020), .46, .022, .022, .006, seg=2)
    box(P, 'dark', TRIM, 0, .47, -3.035, 2.02, .20, .13, .035, seg=3); box(P, 'metal', (.38, .39, .40), 0, .575, -3.045, 1.50, .010, .10, .003); tube(P, 'dark', RUB, [(.05, 1.42, bz(.05, 1.42, .016)), (-.30, 1.50, bz(-.30, 1.50, .014)), (-.58, 1.64, bz(-.58, 1.64, .014))], .008, 4)
    box(P, 'lights', (.70, .04, .03), 0, 2.415, bz(0, 2.415, .006), .44, .022, .014, .004)
    # 車頂：換氣扇、冷氣、天線、導水條、鋼印加強筋
    box(P, 'body', WHITE, 0, 2.625, -.62, .96, .07, .84, .035, seg=3); box(P, 'dark', TRIM, 0, 2.628, -.18, .82, .045, .03, .006); box(P, 'body', WHITE, .30, 2.62, -1.95, .42, .075, .42, .03, seg=2)
    for x in (-.62, -.31, .0, .31, .62): box(P, 'body', WHITE, x, 2.604, -1.42 if abs(x) < .4 else -1.0, .035, .012, .60 if abs(x) < .4 else 2.7, .005)
    tube(P, 'dark', RUB, [(-.62, 2.59, -2.05), (-.62, 2.655, -2.055)], .012, 6)
    # ---- 駕駛室：隔板、座椅、儀表台、方向盤（右駕，−X）
    C = (.055, .057, .062); box(P, 'dark', (.12, .125, .13), 0, 1.42, .84, 1.96, 1.96, .03, 0); box(P, 'dark', (.018,)*3, 0, .60, 1.55, 1.9, .03, 1.4, 0)
    for sg in (1, -1): box(P, 'dark', C, sg*(W2-.115), .96, 1.45, .05, .78, 1.15, .01)
    box(P, 'dark', C, 0, 1.225, 2.03, 1.72, .22, .36, .06, seg=2); box(P, 'dark', (.015,)*3, .02, 1.29, 1.85, .34, .16, .02, .006); box(P, 'dark', C, -.50, 1.345, 1.98, .40, .08, .20, .03)
    for x in (.50, -.50):
        box(P, 'dark', (.075, .078, .085), x, .92, 1.30, .54, .18, .52, .05, rx=-.08, seg=2); box(P, 'dark', (.075, .078, .085), x, 1.27, 1.01, .52, .62, .14, .05, rx=-.16, taper=.86, seg=2); box(P, 'dark', (.075, .078, .085), x, 1.65, .955, .28, .17, .10, .04, rx=-.12, seg=2)
    c = np.array([-.50, 1.33, 1.78]); u, v = np.array([1, 0, 0]), np.array([0, .72, .69]); tube(P, 'dark', (.022,)*3, [tuple(c+(u*math.cos(a)+v*math.sin(a))*.195) for a in np.linspace(0, 2*math.pi, 19)], .015, 5); box(P, 'dark', (.03,)*3, *c, .14, .11, .04, .02, rx=.75); tube(P, 'dark', (.03,)*3, [tuple(c-u*.18), tuple(c+u*.18)], .013, 4)
    box(P, 'dark', RUB, 0, 2.10, 1.40, .24, .07, .02, .008); box(P, 'dark', (.018,)*3, 0, .34, 0, 1.84, .10, 5.5, .02)
    kill(body); return P, None
RED2 = (.66, .022, .020)
def face_out(P, want):   # 開口薄片：繞向和法線都朝外
    T = P.p[-1]; w = np.array(B(*want))
    for ti in range(len(T[1])):
        if np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])@w < 0: T[1][ti] = T[1][ti][::-1].copy(); T[2][ti] = T[2][ti][::-1].copy()
        if T[2][ti].mean(0)@w < 0: T[2][ti] *= -1
def spin_z(P, part, c, prof, at, n=10):   # 繞 Z 軸：prof=[(z, 半徑)]
    V = [(at[0]+math.cos(2*math.pi*i/n)*max(r, .0004), at[1]+math.sin(2*math.pi*i/n)*max(r, .0004), at[2]+z) for z, r in prof for i in range(n)]; P.add(new('sz', V, [[k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i] for k in range(len(prof)-1) for i in range(n)]), part, c, sharp=50); T = P.p[-1]
    for ti in range(len(T[1])):   # 都朝前
        n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])
        if n_[1] > 1e-9: T[1][ti] = T[1][ti][::-1].copy(); T[2][ti] = T[2][ti][::-1].copy()
        if T[2][ti].mean(0)[1] > 0: T[2][ti] *= -1
def lay(P, f):   # 最後加進去的字貼到曲面上
    T = P.p[-1][1]
    for t in T.reshape(-1, 3): t[1] = -f(t[0], t[2])
def side_text(P, s, sg, z, y, size, sx, font):
    text(P, 'dark', (.05, .055, .07) if size > .15 else (.45, .02, .02), s, 0, 0, 0, size, False, font); T, N = P.p[-1][1], P.p[-1][2]
    for t in T.reshape(-1, 3): u, v = t[0], t[2]; t[:] = B(sg*sx(y+v, z-sg*u, .003), y+v, z-sg*u)
    N[:] = (sg, 0, 0)
exec(_src[_src.index('# ---------------------------------------------------------------- 合併、烘頂點遮蔽、輸出'):].replace('P, s = build(vi)', 'P, s = build()').replace('ao = .16+.84*ao**.85', 'ao = .46+.54*ao**.8').replace('/cars.glb', '/van.glb').replace('/cars_{i}', '/van_{i}').replace('PAINT = [(.40, .035, .028)', 'PAINT = [(1, 1, 1)').replace('d = 1 if len(ONLY) > 1 else .62', 'd = .82').replace('.62, .2)', '1.25, .2)').replace('.62, -.2)', '1.25, -.2)'))
