# 日系高頂救護車：blender -b --factory-startup -P van.py -- <輸出資料夾>。輸出 van.glb：v0_body/dark/metal/glass
# 長 6、寬 2.4、高 2.66 公尺，車側在 x=±1.2 是平的：場景另外貼的窗、腰線、反光條才貼得準
import os, sys
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars.py'), encoding='utf-8').read()
exec(_src[:_src.index('# ---------------------------------------------------------------- 車身曲面')].replace("OUT = A[0]; ONLY = [int(i) for i in A[1].split(',')] if len(A) > 1 else [0, 1, 2]", 'OUT = A[0]'))   # 共用 Blender 小工具
exec(_src[_src.index('def wheel(P, s, sg, az):'):_src.index('def interior(P, s):')])
_spin, _tube = spin, tube   # 場景裡同時有八台：圓周分段、細管都放疏
spin = lambda P, part, c, prof, at, n=24, side=1, **k: _spin(P, part, c, prof, at, max(8, int(n*.6)), side, **k)
def tube(P, part, c, pts, r, n=6):
    k = pts[:1]+[p for i, p in enumerate(pts[1:-1]) if len(pts) < 12 or i % 3 == 0]+pts[-1:]; _tube(P, part, c, k, r, 4)
RUB = (.022, .022, .024); W2 = 1.2; AX = (-1.9, 2.0); R = .37; ARCH = .455
SIDE = [(-3.0, .40, .05), (-3.0, 2.50, .16), (1.20, 2.60, .30), (2.36, 1.42, .10), (2.88, 1.20, .16), (3.0, .92, .10), (3.0, .40, .05)]

def build():
    P = Parts(); body = prism(rounded(SIDE, .1, 6), 'x', -W2, W2)
    m = body.modifiers.new('b', 'BEVEL'); m.width = .085; m.segments = 4; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(50); m.use_clamp_overlap = True; apply(body)
    # 車頭往內收、高頂往內收；側面 y<2.25 且 z<2.2 保持平的
    for v in body.data.vertices:
        x, y, z = G(v.co); a = max(0, min(1, (z-2.2)/.8)); b = max(0, (y-2.25)/.4); v.co = B(x*(1-.075*a*a)*(1-.055*b*b), y, z)
    # 大片平面切成格子，頂點遮蔽才有漸層，挖洞後的三角形也不會拉得太長
    bm = bmesh.new(); bm.from_mesh(body.data)
    for y in (.63, .87, 1.21, 1.71, 2.21): bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=B(0, y, 0), plane_no=B(0, 1, 0))
    for z in (-2.57, -1.43, -.77, -.13, .53, 1.33, 1.57, 2.51): bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=B(0, 0, z), plane_no=B(0, 0, 1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(body.data); bm.free()
    body.data.update(); ref = refof(body)
    ray = lambda o, d: ref[0].ray_cast(B(*o), B(*d))[0]
    fz = lambda x, y: -ray((x, y, 5), (0, 0, -1)).y
    def cut(pts, axis, a, b): k = prism(pts, axis, a, b); boolean(body, k); kill(k)
    for az in AX:
        ring = [(az+ARCH*math.cos(t), R+ARCH*math.sin(t)) for t in np.linspace(0, math.pi, 17)]+[(az-ARCH, -.2), (az+ARCH, -.2)]
        for a, b in ((W2-.42, 2), (-2, -W2+.42)): cut(ring, 'x', a, b)
        for sg in (1, -1):   # 輪拱內襯、唇邊
            pts = [(sg*W2*1.001-sg*.004, R+(ARCH+.004)*math.sin(t), az+(ARCH+.004)*math.cos(t)) for t in np.linspace(.06, math.pi-.06, 18)]; tube(P, 'dark', RUB, pts, .014, 5)
    # 玻璃：把洞挖進去 18 mm，玻璃片退在裡面，四周是橡膠框
    door = rounded([(.98, 1.40, .04), (2.16, 1.40, .10), (1.42, 2.16, .10), (.98, 2.16, .05)], .05)
    rear = [rounded([(x-.44, 1.42), (x+.44, 1.42), (x+.44, 2.12), (x-.44, 2.12)], .06) for x in (.55, -.55)]
    for sg in (1, -1):
        g = prism(door, 'x', *sorted((sg*(W2-.022), sg*(W2-.016)))); P.add(g, 'glass', (.05, .062, .066)); cut(door, 'x', *sorted((sg*(W2-.018), sg*2)))
        ed = grow(door, -.004); tube(P, 'dark', RUB, [(sg*(W2-.004), q[1], q[0]) for q in ed]+[(sg*(W2-.004), ed[0][1], ed[0][0])], .011, 5)
    for r_ in rear:
        g = prism(r_, 'z', -2.984, -2.978); P.add(g, 'glass', (.05, .062, .066)); cut(r_, 'z', -4, -2.982); ed = grow(r_, -.004); tube(P, 'dark', RUB, [(q[0], q[1], -2.998) for q in ed]+[(*ed[0], -2.998)], .011, 5)
    # 擋風玻璃：沿著斜面
    a, b = np.array([0, 1.475, 2.306]), np.array([0, 2.42, 1.377]); up = (b-a)/np.linalg.norm(b-a); n = np.array([0, -up[2], up[1]]); n = n if n[1] > 0 else -n
    q = rounded([(-1.03, .02, .09), (1.03, .02, .09), (.97, float(np.linalg.norm(b-a))-.03, .12), (-.97, float(np.linalg.norm(b-a))-.03, .12)], .1); on = lambda p, d: tuple(a+np.array([p[0], 0, 0])+up*p[1]+n*d)
    def slab(pts, d0, d1): k = len(pts); return new('slab', [on(p, d0) for p in pts]+[on(p, d1) for p in pts], [list(range(k))[::-1], list(range(k, 2*k))]+[[i, (i+1) % k, k+(i+1) % k, k+i] for i in range(k)])
    k = slab(q, -.022, .4); boolean(body, k); kill(k); P.add(slab(q, -.026, -.016), 'glass', (.05, .062, .066)); tube(P, 'dark', RUB, [on(p, -.002) for p in q]+[on(q[0], -.002)], .013, 5)
    for x, d in ((-.50, .62), (.42, .60)): tube(P, 'dark', RUB, [on((x, .02), .012), on((x+d*.42, .30), .012), on((x+d, .56), .006)], .009, 5)
    # 門縫、滑門軌道、把手
    gap = .008; G_ = [('x', [(.90, .62), (.90+gap, .62), (.90+gap, 2.28), (.90, 2.28)]), ('x', [(2.30, .86), (2.30+gap, .86), (2.24+gap, 1.40), (2.24, 1.40)]), ('x', [(.90, .60), (1.52, .60), (1.52, .60+gap), (.90, .60+gap)]), ('x', [(-.60, .55), (-.60+gap, .55), (-.60+gap, 2.28), (-.60, 2.28)]), ('x', [(-.60, 2.272), (.90, 2.272), (.90, 2.28), (-.60, 2.28)]), ('x', [(-.60, .55), (.90, .55), (.90, .558), (-.60, .558)]), ('x', [(-2.86, 1.262), (-.62, 1.262), (-.62, 1.284), (-2.86, 1.284)])]
    for ax, pts in G_:
        for sg in (1, -1): cut(pts, 'x', *sorted((sg*(W2-.012), sg*2)))
    cut([(-gap/2, .55), (gap/2, .55), (gap/2, 2.36), (-gap/2, 2.36)], 'z', -4, -2.988); cut([(-1.08, .55), (1.08, .55), (1.08, .558), (-1.08, .558)], 'z', -4, -2.988); cut([(-1.08, 2.35), (1.08, 2.35), (1.08, 2.358), (-1.08, 2.358)], 'z', -4, -2.988)
    for sg in (1, -1):
        for z in (1.02, -.46): box(P, 'dark', RUB, sg*(W2+.002), 1.16, z, .008, .065, .17, .003); box(P, 'metal', (.55, .56, .57), sg*(W2+.018), 1.175, z, .022, .026, .15, .008)
        box(P, 'dark', RUB, sg*(W2+.05), 1.52, 2.02, .12, .035, .045, .01); box(P, 'dark', (.03, .03, .032), sg*(W2+.15), 1.62, 2.03, .15, .36, .12, .04, seg=2); box(P, 'metal', (.42, .46, .50), sg*(W2+.15), 1.64, 1.968, .12, .28, .006, .002)
        box(P, 'body', (.62, .055, .045), sg*(W2+.0015), 1.10, -.98, .003, .10, 3.72, 0); box(P, 'body', (.62, .055, .045), sg*(W2+.0015), 1.10, 1.58, .003, .10, 1.30, 0)
        box(P, 'dark', (.045, .045, .047), sg*(W2-.01), .43, .05, .06, .10, 2.94, .02); box(P, 'metal', (.9, .35, .08), sg*(W2+.004), .92, 2.52, .012, .05, .11, .004)
        # 頭燈：黑底、反射碗、透明罩用亮色金屬；車尾直立燈
        zf = fz(sg*.86, 1.0); box(P, 'dark', (.03, .03, .033), sg*.86, 1.0, zf-.004, .40, .20, .07, .035, seg=2, ry=sg*.10); 
        for dx in (-.085, .085): spin_z(P, 'metal', (.82, .84, .86), [(.036, .0), (.012, .045), (.036, .074), (.042, .080), (.030, .084)], (sg*.86+dx, 1.0, zf))
        for y, c in ((1.02, (.62, .03, .025)), (.86, (.80, .30, .04)), (.72, (.75, .75, .72))): box(P, 'metal', c, sg*1.06, y, -3.006, .115, .135, .03, .012)
        box(P, 'dark', (.03,)*3, sg*1.06, .87, -3.0, .15, .50, .022, .012)
        wheel(P, dict(R=R, W=2.4-.03, face='hatch'), sg, AX[0]); wheel(P, dict(R=R, W=2.4-.03, face='hatch'), sg, AX[1])
    # 保險桿、水箱罩、霧燈、車牌
    zf = fz(0, .55); box(P, 'dark', (.055, .055, .058), 0, .53, zf-.02, 2.18, .22, .16, .05, seg=3); box(P, 'dark', (.012,)*3, 0, .50, zf+.058, 1.15, .10, .016, .01); box(P, 'dark', (.05,)*3, 0, .50, -3.03, 2.26, .20, .14, .04, seg=3)
    zg = fz(0, .98); box(P, 'dark', (.015,)*3, 0, .97, zg-.006, 1.12, .20, .04, .03, seg=2)
    for i in range(4): box(P, 'metal', (.50, .51, .52), 0, .905+i*.043, zg+.012, 1.06, .013, .018, .004)
    box(P, 'metal', (.86, .87, .84), 0, .55, zf+.066, .33, .165, .008, .003); box(P, 'metal', (.86, .87, .84), 0, .72, -3.012, .33, .165, .008, .003); text(P, 'dark', (.02, .16, .08), '88-07', 0, .545, zf+.0715, .09); text(P, 'dark', (.02, .16, .08), '88-07', 0, .715, -3.0175, .09, back=True)
    for x in (.09, -.09): box(P, 'metal', (.45,)*3, x, 1.18, -3.014, .03, .16, .026, .008)
    # 車頂：前後警示燈、天線、通風罩、導水條
    box(P, 'dark', (.04,)*3, 0, 2.625, 1.0, 1.56, .05, .30, .015); box(P, 'metal', (.78, .05, .035), 0, 2.668, 1.0, 1.50, .075, .25, .03, seg=2); box(P, 'metal', (.78, .05, .035), .62, 2.535, -2.80, .34, .075, .16, .03, seg=2); box(P, 'metal', (.78, .05, .035), -.62, 2.535, -2.80, .34, .075, .16, .03, seg=2)
    box(P, 'body', (.80, .80, .78), .1, 2.60, -.9, .74, .11, .92, .04, seg=2); tube(P, 'dark', RUB, [(-.7, 2.55, -1.9), (-.7, 3.0, -2.02)], .006, 4)
    for sg in (1, -1): tube(P, 'dark', (.10,)*3, [(sg*1.155, 2.36, -2.8), (sg*1.155, 2.40, 1.05)], .009, 4)
    box(P, 'dark', (.025,)*3, 0, .34, 0, 2.05, .14, 5.5, .02)
    P.add(body, 'body', (.94, .94, .92), sharp=32, keep=lambda c, n: not (c[1] < .45 and abs(c[0]) < 1.0 and n.z < -.5)); return P, None
def spin_z(P, part, c, prof, at, n=10):   # 繞 Z 軸：prof=[(z, 半徑)]
    V = [(at[0]+math.cos(2*math.pi*i/n)*r, at[1]+math.sin(2*math.pi*i/n)*r, at[2]+z) for z, r in prof for i in range(n)]; P.add(new('sz', V, [[k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i] for k in range(len(prof)-1) for i in range(n)]), part, c, sharp=50); p = P.p[-1]; want = np.array(B(0, 0, 1)); bad = (np.cross(p[1][:, 1]-p[1][:, 0], p[1][:, 2]-p[1][:, 0])@want) < 0; p[1][bad] = p[1][bad][:, ::-1]; p[2][(p[2]@want) < 0] *= -1

ONLY = [0]
exec(_src[_src.index('# ---------------------------------------------------------------- 合併、烘頂點遮蔽、輸出'):].replace('P, s = build(vi)', 'P, s = build()').replace("['body', 'dark', 'metal', 'glass', 'lights']", "['body', 'dark', 'metal', 'glass']").replace('/cars.glb', '/van.glb').replace('/cars_{i}', '/van_{i}').replace('PAINT = [(.40, .035, .028)', 'PAINT = [(.9, .9, .88)').replace('d = 1 if len(ONLY) > 1 else .62', 'd = .95').replace('.62, .2)', '1.2, .2)').replace('.62, -.2)', '1.2, -.2)'))
