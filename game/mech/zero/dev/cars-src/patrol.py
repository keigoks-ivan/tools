# 四輪裝甲巡邏車與放大加裝甲的運兵車：blender -b --factory-startup -P patrol.py -- <輸出資料夾>
# 輸出 patrol.glb：v0＝巡邏車（4.8×2.0×2.05）、v1＝運兵車（5.9×2.35×2.45）；body/dark/metal/glass/lights＋輪子 tire/rim（輪心在原點、+X 朝外）
import os, sys
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars.py'), encoding='utf-8').read()
exec(_src[:_src.index('# ---------------------------------------------------------------- 車身曲面')].replace("OUT = A[0]; ONLY = [int(i) for i in A[1].split(',')] if len(A) > 1 else [0, 1, 2]", 'OUT = A[0]; ONLY = [0, 1]'))
ss = lambda a, b, v: (lambda t: t*t*(3-2*t))(max(0, min(1, (v-a)/(b-a))))
RUB, TRIM, STEEL = (.020, .021, .022), (.040, .043, .042), (.20, .21, .21)
AX = (-1.425, 1.425); R = .40
SCALE = {0: (1, 1, 1), 1: (2.35/2, 2.45/2.05, 5.9/4.8)}
SIDE = [(-2.36, .60), (-2.36, 1.28), (-2.24, 1.82), (-2.12, 1.915), (.66, 1.925), (.80, 1.88), (1.27, 1.30), (1.36, 1.265), (2.20, 1.125), (2.37, 1.00), (2.37, .70), (2.22, .56), (-2.24, .52)]
HWX = [(.52, .82), (.70, .885), (1.10, .915), (1.16, .915), (1.92, .735)]
def linear(k, v):
    for (a, x), (b, y) in zip(k, k[1:]):
        if v <= b: return x+(y-x)*max(0, min(1, (v-a)/(b-a)))
    return k[-1][1]

def build(vi):
    P = Parts(); apc = vi == 1; C = (.205, .225, .165) if not apc else (.225, .245, .185); C2 = tuple(c*.86 for c in C); C3 = tuple(c*1.10 for c in C)
    body = prism(SIDE, 'x', -.92, .92); bm = bmesh.new(); bm.from_mesh(body.data); cut_ = lambda p, n: bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=B(*p), plane_no=B(*n))
    for y in (.70, 1.10): cut_((0, y, 0), (0, 1, 0))
    for z in (1.36,): cut_((0, 0, z), (0, 0, 1))
    for x in (.40, -.40): cut_((x, 0, 0), (1, 0, 0))
    for v in bm.verts:
        x, y, z = G(v.co); k = linear(HWX, y)/.92; k *= 1-.13*ss(1.36, 2.37, z)-.05*ss(-2.12, -2.36, z)
        if z > 1.3 and abs(x) < .5 and y > .95: y += .045*(1-ss(2.1, 2.37, z))     # 引擎蓋中央隆起
        v.co = B(x*k, y, z)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(body.data); bm.free(); body.data.update()
    m = body.modifiers.new('b', 'BEVEL'); m.width = .022; m.segments = 2; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(12); apply(body)
    ref = refof(body); near = lambda c: ref[0].find_nearest(B(*c)); ray = lambda o, d: ref[0].ray_cast(B(*o), B(*d))[0]
    fz = lambda x, y, off=0: (lambda h: (-h.y if h else 2.3))(ray((x, y, 5), (0, 0, -1)))+off
    bz = lambda x, y, off=0: (lambda h: (-h.y if h else -2.3))(ray((x, y, -5), (0, 0, 1)))-off
    sx = lambda y, z, off=0: (lambda h: (h.x if h else .9))(ray((3, y, z), (-1, 0, 0)))+off
    ty = lambda x, z, off=0: (lambda h: (h.z if h else 1.9))(ray((x, 5, z), (0, -1, 0)))+off
    shell = solid(body, .05); out = lambda c, n: near(c)[1].dot(n) > .5
    def cut(o, pts, axis, a, b): k = prism(pts, axis, a, b); boolean(o, k); kill(k)
    sides = lambda pts: [(pts, 'x', .4, 2), (pts, 'x', -2, -.4)]
    def patch(poly, axis, rng, off, th, part, c, sharp=35, fn=out):
        k = prism(poly, axis, *rng); g = solid(body, th, off); boolean(g, k, 'INTERSECT'); kill(k); P.add(g, part, c, None, 0, fn, sharp=sharp)
    # 車窗
    if not apc: win = [rounded(p, .035, 3) for p in ([(-.13, 1.27), (.93, 1.27), (.60, 1.71), (-.13, 1.71)], [(-1.20, 1.27), (-.31, 1.27), (-.31, 1.71), (-1.20, 1.71)], [(-2.02, 1.33), (-1.42, 1.33), (-1.42, 1.66), (-2.02, 1.66)])]
    else: win = [rounded(p, .03, 3) for p in ([(.10, 1.36), (.80, 1.36), (.60, 1.66), (.10, 1.66)], [(-.72, 1.46), (-.40, 1.46), (-.40, 1.62), (-.72, 1.62)], [(-1.30, 1.46), (-.98, 1.46), (-.98, 1.62), (-1.30, 1.62)], [(-1.88, 1.46), (-1.56, 1.46), (-1.56, 1.62), (-1.88, 1.62)])]
    scr = rounded([(.045, 1.355), (.68, 1.355), (.60, 1.80), (.045, 1.80)], .035, 3); FR, BK = (.7, 4), (-4, -1.9)
    rw = rounded([(-.42, 1.30), (.42, 1.30), (.36, 1.66), (-.36, 1.66)], .04, 3)
    glasses = [q for p in win for q in sides(p)]+[(scr, 'z', *FR), (mir(scr), 'z', *FR), (rw, 'z', *BK)]
    for c in glasses: cut(shell, *c)
    lamp = [(.53, .775), (.755, .80), (.755, .985), (.53, 1.0)]; grille = [(-.45, .76), (.45, .76), (.45, 1.02), (-.45, 1.02)]
    for p in (lamp, mir(lamp), grille): cut(shell, p, 'z', 1.9, 4)
    for az in AX:
        arch = [(az+q*.50, y) for q, y in ((1, .3), (.92, .78), (.52, .955), (-.52, .955), (-.92, .78), (-1, .3))]
        cut(shell, arch, 'x', .56, 2); cut(shell, arch, 'x', -2, -.56)
    # 門縫
    doors = [[(-.22, 1.80), (-.22, .66)], [(-.22, 1.80), (.52, 1.80), (.99, 1.22), (.99, 1.02), (.80, .66), (-.22, .66)], [(-.26, 1.80), (-1.26, 1.80), (-1.26, 1.10), (-.93, .86), (-.90, .66), (-.26, .66)]] if not apc else [[(-.05, 1.76), (.55, 1.76), (.94, 1.28), (.94, 1.02), (.78, .66), (-.05, .66), (-.05, 1.76)]]
    for pts in doors:
        for a, b in zip(pts, pts[1:]):
            a, b = np.array(a), np.array(b); t = (b-a)/np.linalg.norm(b-a); n = np.array([-t[1], t[0]])*.005; a = a-t*.004; b = b+t*.004
            k = prism([tuple(a-n), tuple(b-n), tuple(b+n), tuple(a+n)], 'x', -2, 2); q = solid(body, .016, .002); boolean(k, q, 'INTERSECT'); kill(q); boolean(shell, k); kill(k)
    P.add(shell, 'body', C, None, 0, lambda c, n: (lambda r: r[3] < .006 or abs(r[1].dot(n)) < .7)(near(c)) and not (c[1] < .56 and n.z < -.7), sharp=30)
    for p, ax, a, b in glasses:
        patch(p, ax, (a, b), -.026, .004, 'glass', (.085, .115, .118), 60)
        # 外掛裝甲窗框＋膠條
        for g0, g1, off, th, part, c in ((.050, .006, .016, .020, 'body', C2), (.004, -.014, -.006, .016, 'dark', RUB)):
            big, sm = prism(grow(p, g0), ax, a, b), prism(grow(p, g1), ax, a, b); r = solid(body, th, off); boolean(r, big, 'INTERSECT'); boolean(r, sm); kill(big, sm); P.add(r, part, c, None, 0, lambda c_, n: near(c_)[1].dot(n) > -.3, sharp=30)
    def bolt(x, y, z, ax, r=.011):
        n = np.array(ax, float); u = np.cross(n, [0, 0, 1] if abs(n[2]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(n, u); c0 = np.array([x, y, z])
        V = [tuple(c0+(u*math.cos(a)+w*math.sin(a))*r+n*h) for h in (0, .010) for a in np.linspace(0, 2*math.pi, 6, endpoint=False)]; P.add(new('bolt', V, [[i, (i+1) % 6, 6+(i+1) % 6, 6+i] for i in range(6)]+[list(range(6, 12))]), 'metal', STEEL, sharp=30)
    for sg in (1, -1):
        for p in win[:2 if not apc else 1]:
            q = grow(p, .029); n_ = len(q)
            for i in range(0, n_, 2 if n_ < 14 else max(2, n_//8)): z, y = q[i]; bolt(sg*sx(y, z, .015), y, z, (sg*.97, .23, 0))
        # 門板外掛鋼板、鉸鏈、把手
        pls = [[(-.16, .72), (.72, .72), (.90, 1.02), (.90, 1.10), (-.16, 1.10)], [(-1.20, 1.115), (-.98, .96), (-.84, .72), (-.32, .72), (-.32, 1.115)]] if not apc else [[(.01, .72), (.70, .72), (.86, 1.02), (.86, 1.10), (.01, 1.10)], [(-.90, .72), (-.11, .72), (-.11, 1.10), (-.90, 1.10)]]
        for p in pls: patch(rounded(p, .02, 1), 'x', (.4, 2) if sg > 0 else (-2, -.4), .018, .020, 'body', C3 if p is pls[0] else C, 30)
        for z in ((.90, -.33) if not apc else (.86,)):
            for y in (.80, 1.17): x = sx(y, z); box(P, 'metal', STEEL, sg*(x+.012), y, z, .034, .085, .050, .006); 
        for z in ((-.06, -1.10) if not apc else (.12,)): x = sx(1.165, z); box(P, 'dark', RUB, sg*(x+.002), 1.17, z, .012, .050, .19, .004); box(P, 'metal', (.34, .35, .34), sg*(x+.026), 1.172, z, .016, .022, .15, .005)
        if apc:   # 外掛附加裝甲塊、射擊孔
            for z in (-1.99, -1.36, -.73):
                box(P, 'body', C3, sg*(sx(1.27, z)+.030), 1.27, z, .055, .22, .56, .014, seg=2)
                for e in (-.23, .23): bolt(sg*(sx(1.27, z)+.057), 1.33, z+e, (sg, 0, 0), .013); bolt(sg*(sx(1.27, z)+.057), 1.21, z+e, (sg, 0, 0), .013)
        # 輪拱：折角鋼板
        for az in AX:
            o_ = [(az+q, y) for q, y in ((.66, .62), (.56, .915), (.34, 1.03), (-.34, 1.03), (-.56, .915), (-.66, .62))]; i_ = [(az+q, y) for q, y in ((.52, .60), (.455, .80), (.26, .915), (-.26, .915), (-.455, .80), (-.52, .60))]
            f = prism(o_+i_[::-1], 'x', *sorted((sg*.74, sg*.998))); m = f.modifiers.new('b', 'BEVEL'); m.width = .014; m.segments = 1; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(30); apply(f)
            for v in f.data.vertices:
                if abs(v.co.x) > .96 and v.co.z > .97: v.co.x -= sg*.035
            P.add(f, 'dark', (.052, .056, .050), sharp=28)
            for q, y in ((.60, .74), (.45, .955), (.0, 1.005), (-.45, .955), (-.60, .74)): bolt(sg*(.997 if y < .96 else .985), y-.02, az+q*.98, (sg, 0, 0), .012)
            V = []
            for a in np.linspace(-.05, math.pi+.05, 11): V += [(sg*.80, R+.005+.50*math.sin(a), az+.50*math.cos(a)), (sg*.52, R+.005+.50*math.sin(a), az+.50*math.cos(a))]
            P.add(new('liner', V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(10)]+[[2*i+1 for i in range(11)]]), 'dark', (.013,)*3); T = P.p[-1]; c0 = np.array(B(sg*.7, R, az))
            for ti in range(len(T[1])):
                n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])
                if n_@(c0-T[1][ti].mean(0)) < 0: T[1][ti] = T[1][ti][::-1].copy(); n_ = -n_
                T[2][ti][:] = n_/(np.linalg.norm(n_)+1e-12)
            box(P, 'dark', RUB, sg*.86, .33, az-.63, .24, .36, .018, .004)          # 擋泥板
            # 懸吊：上下控制臂、彈簧避震
            for y0, y1 in ((.30, .33), (.50, .46)): tube(P, 'metal', (.13, .135, .13), [(sg*.40, y0, az-.10), (sg*.74, y1, az)], .024, 5); tube(P, 'metal', (.13, .135, .13), [(sg*.40, y0, az+.10), (sg*.74, y1, az)], .024, 5)
            tube(P, 'metal', (.42, .30, .07), [(sg*(.52+.012*math.cos(a)*3), .42+a*.0105, az+.10+.036*math.sin(a)) for a in np.linspace(0, 10*math.pi, 41)], .009, 3); tube(P, 'metal', (.30,)*3, [(sg*.55, .36, az+.10), (sg*.50, .80, az+.10)], .018, 6)
        # 踏板：管架＋防滑板
        for y in (.44,): box(P, 'dark', TRIM, sg*.93, y, 0, .115, .045, 1.52, .012); tube(P, 'metal', (.15, .155, .15), [(sg*.985, y-.01, -.74), (sg*.985, y-.01, .74)], .020, 6); [box(P, 'metal', (.26, .27, .26), sg*.93, y+.025, z, .085, .006, .030, 0) for z in np.linspace(-.66, .66, 12)]; [tube(P, 'metal', (.13,)*3, [(sg*.93, y, z), (sg*.70, .56, z)], .018, 5) for z in (-.6, .6)]
        # 後視鏡
        z = .84; x = sx(1.32, z); tube(P, 'dark', TRIM, [(sg*(x-.01), 1.30, z), (sg*(.955), 1.36, z+.05), (sg*(.955), 1.62, z+.05), (sg*(sx(1.62, .60)-.01), 1.66, .62)], .013, 6); box(P, 'dark', TRIM, sg*.925, 1.50, z+.045, .145, .235, .055, .018, seg=2); box(P, 'metal', (.48, .52, .55), sg*.925, 1.50, z+.0165, .120, .205, .003, 0)
        # 頭燈：方形黑殼、三顆 LED、護網、方向燈
        p = lamp if sg > 0 else mir(lamp); patch(p, 'z', (1.9, 4), -.070, .003, 'dark', (.022, .023, .024), 60)
        for x, y, r in ((.592, .888, .050), (.694, .892, .050)):
            zc = fz(sg*x, y, -.072); spin_z(P, 'metal', (.55, .57, .58), [(0, r*.6), (.040, r), (.046, r*1.10), (.020, r*1.14)], (sg*x, y, zc), 14); spin_z(P, 'lights', (.82, .87, .90), [(.030, 0), (.028, r*.5), (.012, r*.90)], (sg*x, y, zc), 12)
        tube(P, 'lights', (.95, .97, 1.0), [(sg*x, .805+.02*(x-.55), fz(sg*x, .81, -.018)) for x in (.548, .64, .738)], .008, 4)
        for y in (.86, .92): tube(P, 'dark', TRIM, [(sg*x, y, fz(sg*x, y, .012)) for x in (.515, .60, .69, .775)], .0055, 4)
        box(P, 'dark', TRIM, sg*.70, 1.052, fz(sg*.70, 1.052, .004), .16, .052, .030, .006); box(P, 'lights', (.85, .40, .05), sg*.70, 1.052, fz(sg*.70, 1.052, .018), .13, .032, .020, .005)
        # 尾燈
        box(P, 'dark', TRIM, sg*.735, .95, bz(sg*.70, .95, .004), .155, .33, .045, .010)
        for y, c, h in ((1.045, (.72, .035, .025), .10), (.945, (.85, .38, .04), .07), (.855, (.80, .80, .75), .07)): box(P, 'lights', c, sg*.735, y, bz(sg*.70, .95, .026), .115, h, .022, .008, seg=2)
        # 拖鉤、保險桿角
        for k, zz in ((1, 2.395), (-1, -2.36)): tube(P, 'metal', (.50, .085, .05), [(sg*.52+.045*math.cos(a), .545+.050*math.sin(a), zz+k*.012) for a in np.linspace(-.5*math.pi, 1.5*math.pi, 12)], .013, 5); box(P, 'metal', STEEL, sg*.52, .59, zz-k*.02, .05, .07, .07, .006)
    # ---- 車頭：水箱罩、鋼樑保險桿、絞盤、防撞架
    patch(grille, 'z', (1.9, 4), -.085, .003, 'dark', (.010,)*3, 60)
    for x in np.linspace(-.40, .40, 11): box(P, 'body', C2, x, .89, fz(x, .89, -.022), .022, .255, .040, .004)
    for y in (.89,): box(P, 'body', C2, 0, y, fz(0, y, -.030), .90, .022, .030, .003)
    # 保險桿：中段直、兩側往後折
    bp = [(-.96, 2.12), (-.62, 2.395), (.62, 2.395), (.96, 2.12), (.90, 2.06), (.58, 2.27), (-.58, 2.27), (-.90, 2.06)]; f = prism(bp, 'y', .50, .69); m = f.modifiers.new('b', 'BEVEL'); m.width = .014; m.segments = 2; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(20); apply(f); P.add(f, 'dark', (.060, .064, .058), sharp=28)
    for x in (-.35, -.28, .28, .35): bolt(x, .64, 2.395, (0, 0, 1), .012); bolt(x, .55, 2.395, (0, 0, 1), .012)
    box(P, 'dark', (.014,)*3, 0, .60, 2.392, .40, .10, .012, .004); spin_x(P, 'metal', (.36, .34, .30), [(-.15, .046), (.15, .046)], (0, .60, 2.36), 14); box(P, 'metal', (.45, .46, .45), 0, .60, 2.398, .10, .030, .006, 0)
    for x in (-.40, .40): tube(P, 'dark', TRIM, [(x, .66, 2.36), (x, .95, 2.385), (x*.98, 1.075, 2.33)], .021, 7)
    for y, zz in ((.775, 2.383), (1.0, 2.383)): tube(P, 'dark', TRIM, [(-.40, y, zz), (.40, y, zz)], .016, 6)
    # 引擎蓋：散熱百葉、蓋縫、扣具
    for x in (-.20, .20):
        box(P, 'dark', (.016,)*3, x, ty(x, 1.82, -.002), 1.82, .26, .012, .42, 0, rx=.165)
        for z in np.linspace(1.65, 1.99, 7): box(P, 'body', C2, x, ty(x, z, .008), z, .25, .010, .036, 0, rx=-.42)
    for sg in (1, -1): tube(P, 'dark', (.012,)*3, [(sg*(.66-.02*i), ty(sg*(.66-.02*i), z, -.001), z) for i, z in enumerate(np.linspace(1.42, 2.18, 6))], .005, 4); box(P, 'metal', STEEL, sg*.56, ty(sg*.56, 2.12, .010), 2.12, .045, .022, .10, .005, rx=.16)
    tube(P, 'dark', (.012,)*3, [(x, ty(x, 1.40, -.001), 1.40) for x in np.linspace(-.66, .66, 9)], .005, 4)
    # 雨刷
    for x0 in (.12, -.60): tube(P, 'dark', RUB, [(x, y, fz(x, y, .016)) for x, y in ((x0+.02, 1.345), (x0+.20, 1.46), (x0+.40, 1.52))], .008, 4)
    # 進氣管（右側 A 柱）
    x, z = -.80, 1.20; tube(P, 'dark', TRIM, [(x+.02, 1.10, 1.55), (x-.02, 1.24, 1.42), (x-.005, 1.42, 1.22), (x+.045, 1.72, .98), (x+.055, 1.86, .93)], .040, 9); box(P, 'dark', TRIM, x+.06, 1.93, .96, .115, .115, .14, .02, seg=2); box(P, 'dark', (.010,)*3, x+.06, 1.93, 1.032, .085, .080, .004, 0)
    # ---- 車尾門、把手、保險桿
    for a, b in (((-.56, .66), (-.56, 1.78)), ((.56, .66), (.56, 1.78)), ((-.56, 1.78), (.56, 1.78)), ((-.56, .66), (.56, .66)), ((0, .66), (0, 1.24))): tube(P, 'dark', (.012,)*3, [(lerp(a[0], b[0], t), lerp(a[1], b[1], t), bz(lerp(a[0], b[0], t), lerp(a[1], b[1], t), -.002)) for t in np.linspace(0, 1, 9)], .006, 4)
    box(P, 'metal', (.32, .33, .32), .10, 1.12, bz(.1, 1.12, .020), .030, .15, .024, .006); box(P, 'dark', (.060, .064, .058), 0, .56, -2.335, 1.80, .15, .12, .02, seg=2); box(P, 'metal', (.26, .27, .26), 0, .642, -2.335, 1.10, .008, .09, 0)
    # ---- 車頂：鉸鏈艙蓋、行李架、天線、通風
    for x in (-.64, .64):
        tube(P, 'metal', (.13, .14, .13), [(x, 2.0, -1.55), (x, 2.0, .56)], .018, 6)
        for z in (-1.50, -.82, -.14, .52): tube(P, 'metal', (.13, .14, .13), [(x, 1.90, z), (x, 2.0, z)], .014, 5)
    for z in (-1.52, -1.20, -.88, .36, .54): tube(P, 'metal', (.13, .14, .13), [(-.64, 2.0, z), (.64, 2.0, z)], .014, 5)
    box(P, 'body', C2, 0, 1.94, -1.72, .50, .040, .40, .012, seg=2); box(P, 'body', C2, -.32 if apc else 0, 1.945, .30, .50, .045, .30, .014, seg=2)
    if apc: box(P, 'body', C2, .32, 1.945, -1.15, .50, .045, .44, .014, seg=2); box(P, 'body', C2, -.32, 1.945, -1.15, .50, .045, .44, .014, seg=2)
    tube(P, 'dark', RUB, [(-.60, 1.86, -2.10), (-.60, 1.99, -2.10)], .020, 7)
    # ---- 底盤：大樑、差速器、傳動軸、排氣管
    box(P, 'dark', (.020,)*3, 0, .46, 0, 1.08, .16, 4.3, .02)
    for x in (-.38, .38): box(P, 'metal', (.09, .095, .09), x, .40, 0, .09, .12, 4.4, .01)
    for az in AX: box(P, 'metal', (.12, .125, .12), 0, .36, az, .30, .22, .28, .06, seg=2); tube(P, 'metal', (.14,)*3, [(-.74, R, az), (.74, R, az)], .030, 8)
    tube(P, 'metal', (.16,)*3, [(0, .36, -1.3), (0, .36, 1.3)], .032, 8); tube(P, 'metal', (.26, .22, .18), [(.62, .40, -.7), (.66, .38, -.95), (.90, .38, -1.0)], .032, 8)
    kill(body)
    # ---- 輪子：胎塊、八孔鋼圈
    W = .158; r = R*.60; at = (0, 0, 0)
    spin(P, 'tire', (.030, .031, .032), [(-.150, r-.006), (-W, r+.035), (-W+.004, R-.075), (-.128, R-.022), (.128, R-.022), (W-.004, R-.075), (W, r+.035), (.150, r-.002), (.138, r-.004)], at, 28, 1, sharp=45)
    N = 24
    for i in range(N):
        for lane in (-1, 1):
            a = 2*math.pi*(i+(.5 if lane > 0 else 0))/N; w = 2*math.pi/N*.30; V = []
            for q, rr in ((1, R-.022), (.86, R)):
                for x, tw in ((lane*.010, 0), (lane*.088, .035), (lane*(.150 if q == 1 else .142), .02)):
                    for s_ in (-1, 1): th = a+lane*0+tw+s_*w*q; V.append((x, math.sin(th)*rr, math.cos(th)*rr))
            F = [[6, 7, 9, 8], [8, 9, 11, 10]]+[[0, 2, 8, 6], [2, 4, 10, 8], [1, 7, 9, 3], [3, 9, 11, 5], [4, 5, 11, 10], [0, 6, 7, 1]]; P.add(new('lug', V, F), 'tire', (.044, .045, .045), sharp=20); T = P.p[-1]
            c = np.array(B(lane*.075, math.sin(a)*(R-.03), math.cos(a)*(R-.03)))
            for ti in range(len(T[1])):
                n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0]); g = T[1][ti].mean(0)-c
                if n_@g < 0: T[1][ti] = T[1][ti][::-1].copy(); n_ = -n_
                T[2][ti][:] = n_/(np.linalg.norm(n_)+1e-12)
        for x in (W,):   # 側壁花紋
            a = 2*math.pi*(i+.5)/N; V = [(x-.001+(.005 if k in (1, 2) else -.004), math.sin(a+d)*q, math.cos(a+d)*q) for k, (d, q) in enumerate(((-.05, R-.030), (-.05, R-.070), (.05, R-.070), (.05, R-.030)))]; P.add(new('wall', V, [[0, 1, 2, 3]]), 'tire', (.040,)*3); face_out(P, (1, 0, 0))
    M = (.115, .125, .10)
    spin(P, 'rim', M, [(.150, r-.002), (.156, r-.010), (.150, r-.030), (.100, r-.040), (.060, r-.050)], at, 24, 1, sharp=40); spin(P, 'rim', (.05,)*3, [(.055, r-.05), (.050, 0)], at, 16, 1)
    spin(P, 'rim', M, [(.062, r-.045), (.080, r*.74), (.112, r*.50), (.112, r*.34)], at, 24, 1, sharp=40); spin(P, 'rim', (.16, .165, .16), [(.112, r*.36), (.150, r*.30), (.156, r*.24), (.156, 0)], at, 16, 1, sharp=40)
    for T in P.p[-3:]:
        for ti in range(len(T[1])):
            n_ = np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])
            if n_[0] < 0 and abs(n_[0]) > .2*np.linalg.norm(n_): T[1][ti] = T[1][ti][::-1].copy(); T[2][ti] = T[2][ti][::-1].copy()
            if T[2][ti].mean(0)[0] < -.1: T[2][ti] *= -1
    for i in range(8):
        a = 2*math.pi*i/8; V = [(.0865-.012*(q-.62)/.12, math.sin(a+d)*r*q, math.cos(a+d)*r*q) for d, q in ((-.17, .56), (-.15, .70), (.15, .70), (.17, .56))]; V = [(v[0]+.012, v[1], v[2]) for v in V]; P.add(new('hole', V, [[0, 1, 2, 3]]), 'rim', (.012,)*3); face_out(P, (1, 0, 0))
        a += math.pi/8; bolt_x(P, .112, math.sin(a)*r*.43, math.cos(a)*r*.43, .013, (.40, .41, .40))
    for i in range(16): a = 2*math.pi*i/16; bolt_x(P, .153, math.sin(a)*(r-.014), math.cos(a)*(r-.014), .007, (.34, .35, .34))
    sx_, sy_, sz_ = SCALE[vi]
    if apc:
        K = np.array([sx_, sz_, sy_])
        for q in P.p:
            k = np.array([1.05, .48/.40, .48/.40]) if q[0] in ('tire', 'rim') else K; q[1][:] = q[1]*k; n_ = q[2]/k; q[2][:] = n_/(np.linalg.norm(n_, axis=2, keepdims=True)+1e-12)
    return P, None
def bolt_x(P, x, y, z, r, c):
    V = [(x+h, y+math.sin(a)*r, z+math.cos(a)*r) for h in (-.004, .010) for a in np.linspace(0, 2*math.pi, 6, endpoint=False)]; P.add(new('nut', V, [[i, (i+1) % 6, 6+(i+1) % 6, 6+i] for i in range(6)]+[list(range(6, 12))]), 'rim', c, sharp=30)
def face_out(P, want):
    T = P.p[-1]; w = np.array(B(*want))
    for ti in range(len(T[1])):
        if np.cross(T[1][ti][1]-T[1][ti][0], T[1][ti][2]-T[1][ti][0])@w < 0: T[1][ti] = T[1][ti][::-1].copy(); T[2][ti] = T[2][ti][::-1].copy()
        if T[2][ti].mean(0)@w < 0: T[2][ti] *= -1
def spin_x(P, part, c, prof, at, n): spin(P, part, c, prof, at, n, 1)
def spin_z(P, part, c, prof, at, n=10):
    V = [(at[0]+math.cos(2*math.pi*i/n)*max(r, .0004), at[1]+math.sin(2*math.pi*i/n)*max(r, .0004), at[2]+z) for z, r in prof for i in range(n)]; P.add(new('sz', V, [[k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i] for k in range(len(prof)-1) for i in range(n)]), part, c, sharp=50); face_out(P, (0, 0, 1))
_tail = _src[_src.index('# ---------------------------------------------------------------- 合併、烘頂點遮蔽、輸出'):]
_a, _b = _tail.split('# ---------------------------------------------------------------- 預覽')
exec(_a.replace("'glass', 'lights']", "'glass', 'lights', 'tire', 'rim']").replace("('glass', 'lights')", "('glass', 'lights', 'tire', 'rim')").replace("if o.name.endswith('glass'): o.hide_render = True", "if o.name.endswith(('glass', 'tire', 'rim')): o.hide_render = True").replace('ao = .16+.84*ao**.85', 'ao = .34+.66*ao**.85').replace('/cars.glb', '/patrol.glb'))
# 預覽：把輪子放到四個輪心
for o in [o for o, _, _ in KEEP if o.name.endswith(('tire', 'rim'))]:
    vi = int(o.name[1]); sx_, sy_, sz_ = SCALE[vi]; tr = .84 if vi == 0 else 1.005; o.hide_render = True
    for az in AX:
        for sg in (1, -1): c = o.copy(); c.name = f'v{vi}w_'+o.name.split('_')[1]; c.location = B(sg*tr+vi*3.0, R*(1.2 if vi else 1), az*sz_); c.rotation_euler = (0, 0, 0 if sg > 0 else math.pi); col.objects.link(c); c.hide_render = False; c['w'] = 1
_b = _b.replace('o.location.x = i*2.6', 'o.location.x = i*3.0').replace("'glass': lambda: shade('g'", "'tire': lambda: shade('t', (1,)*3, .85, 0), 'rim': lambda: shade('r', (1,)*3, .45, .5), 'glass': lambda: shade('g'").replace("1, .6)", "1, 1)").replace('PAINT = [(.40, .035, .028), (.62, .64, .62)', 'PAINT = [(1, 1, 1), (1, 1, 1)').replace("shade('p', PAINT[vi], .3, .3, 1)", "shade('p', PAINT[vi], .55, .1, .0)").replace('/cars_{i}', '/patrol_{i}').replace('.62, .2)', '.95, .2)').replace('.62, -.2)', '.95, -.2)').replace('mid = (len(ONLY)-1)*1.3; d = 1 if len(ONLY) > 1 else .62', 'mid = 1.5; d = .86')
exec(_b)
