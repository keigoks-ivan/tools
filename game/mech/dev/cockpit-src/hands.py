# 右手＋手套＋袖子（握著操縱桿）與握把。座標＝握把座標（握把軸＝+Y），單位毫米再換公尺；左邊用鏡像
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cabinlib import *
def loft(rings, up, n=28, k=6, sq=2.25):
    C = spline([Vector(r[:3]) for r in rings], k); R = spline([Vector((r[3], r[4], 0)) for r in rings], k); bm = bmesh.new(); out = []; up = Vector(up)
    for i, p in enumerate(C):
        t = (C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]).normalized(); x = up.cross(t).normalized(); y = t.cross(x); a, b = R[i][0], R[i][1]; ring = []
        for j in range(n):
            q = j * 2 * math.pi / n; c, s = math.cos(q), math.sin(q); e = 2 / sq
            ring.append(bm.verts.new(B(*((p + x * a * math.copysign(abs(c) ** e, c) + y * b * math.copysign(abs(s) ** e, s)) * .001))))
        out.append(ring)
    for a, b in zip(out, out[1:]):
        for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(out[0]); bm.faces.new(out[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('l', me); bpy.context.scene.collection.objects.link(o); return o

FINGERS = []
def hand():
    parts = [loft([[34, 78, -26, 7, 24], [35, 77, -14, 14, 40], [36, 76, 4, 16.5, 43], [35, 74, 24, 18.5, 42], [33, 71, 44, 21, 38], [33, 67, 62, 23, 33], [35, 62, 80, 24, 28], [39, 55, 106, 25, 26]], (0, 1, 0), 36)]
    for i in range(4):
        y, r = (108, 86, 66, 48)[i], (9.3, 9.8, 9.2, 8.2)[i]
        tip = [[-6, y - 3, -47, 8.6, 8.8], [-18, y - 6, -40, 7.8, 8], [-24, y - 7, -33, 5.5, 6]] if i == 0 else \
            [[-16, y - 4, -28, r * .98, r], [-27, y - 5, -15, r * 1.04, r * 1.02], [-30.5, y - 6, 0, r * .93, r * .95], [-26, y - 7, 14, r * .90, r * .88], [-19, y - 8, 21, r * .72, r * .74], [-14, y - 8, 24, 3.4, 4]]
        ring = [[33, y, 4, r, r], [35, y, -12, r * 1.20, r * 1.10], [27, y, -27, r * .98, r * .98], [13, y - 1, -43 if i == 0 else -35, r * 1.05, r * 1.03], *tip]
        FINGERS.append(ring); parts.append(loft(ring, (0, 1, 0), 22, 6, 2.1))
    thumb = [[31, 74, 50, 21, 20], [31, 88, 43, 20, 19], [28, 104, 39, 17, 16.5], [26, 120, 35, 13.6, 13.4], [25, 133, 32.5, 12.6, 13], [24, 145, 29, 11.4, 11.4], [22, 155, 25, 11.8, 11.2], [19, 162, 20, 11.4, 10.4], [15, 164, 13, 9.6, 9], [13, 162, 7, 6.4, 6], [12, 160, 4, 3, 3]]
    FINGERS.append(thumb); parts.append(loft(thumb, (1, 0, 0), 24))
    select(parts); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active
    def mod(kind, **k):
        m = o.modifiers.new('m', kind)
        for a, v in k.items(): setattr(m, a, v)
        apply_mod(o, m)
    mod('REMESH', mode='VOXEL', voxel_size=.0011, use_smooth_shade=True); mod('SMOOTH', factor=.5, iterations=9)
    # 指節、虎口、腕口的皺褶：沿骨線方向的細摺，外側拉平、內側擠出折痕
    folds = []
    for r in FINGERS[:4]: folds += [(Vector(r[1][:3]), Vector(r[2][:3]) - Vector(r[0][:3]), 13, .75), (Vector(r[3][:3]), Vector(r[4][:3]) - Vector(r[2][:3]), 11, .8), (Vector(r[5][:3]), Vector(r[6][:3]) - Vector(r[4][:3]), 9, .85)] + ([(Vector(r[7][:3]), Vector(r[8][:3]) - Vector(r[6][:3]), 7, .6)] if len(r) > 8 else [])
    folds += [(Vector(thumb[4][:3]), Vector(thumb[5][:3]) - Vector(thumb[3][:3]), 13, .85), (Vector(thumb[2][:3]), Vector(thumb[3][:3]) - Vector(thumb[1][:3]), 17, 1.0), (Vector((36, 60, 92)), Vector((4, -12, 26)), 24, 1.5)]
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    for v in bm.verts:
        p = G_(v.co) * 1000; d = 0
        for c, t, reach, amp in folds:
            q = p - c; L = q.length
            if L > reach * 2.1: continue
            s = q.dot(t.normalized()); w = max(0, 1 - (s / reach) ** 2) ** 2 * max(0, 1 - (L / (reach * 2.1)) ** 2)
            ph = s * 1.55 + 1.6 * noise.noise(p * .11); d += amp * w * (math.sin(ph) * .42 - .25 * abs(math.sin(ph * .5 + 1)))
        d += .60 * noise.noise(p * .045) + .34 * noise.noise(p * .15) + .12 * (1 - abs(noise.noise(p * .30)) * 2)
        v.co += v.normal * d * .001
    bm.to_mesh(o.data); bm.free(); mod('SMOOTH', factor=.35, iterations=1); dense = o.copy(); dense.data = o.data.copy(); m = o.modifiers.new('m', 'DECIMATE'); m.ratio = min(1, 12000 / G.tris(o)); apply_mod(o, m)
    bpy.context.scene.collection.objects.link(dense); m = dense.modifiers.new('m', 'DECIMATE'); m.ratio = min(1, 42000 / G.tris(dense)); apply_mod(dense, m)
    o.data.materials.clear()
    for m in ('nomex', 'leather'): o.data.materials.append(G.material(m))
    # 皮革：握把側、指腹、拇指全部、虎口；手背與指背是針織
    for f in o.data.polygons:
        c = G_(f.center) * 1000; n = G_(f.normal); back = c.x + 5 * noise.noise(c * .03) > 38.5 and n.x > .12 and c.z < 78
        f.material_index = 0 if back else 1; f.use_smooth = True
    o['group'] = 'hand'; o['bevel'] = 0; o['seg'] = 1; o['soft'] = 1; o.name = 'hand'
    T = bvh(o); V = Vector
    # 虎口補強片、拇指背護片、指節護具、腕背束帶
    def ell(c, r, d, lo=.25):   # 橢球範圍、面朝 d 的一塊
        c, d = V(c), V(d).normalized()
        return lambda p, n: min(1 - math.sqrt(sum(((a - b) / k) ** 2 for a, b, k in zip(p * 1000, c, r))), (n.dot(d) - lo) * 1.6)
    patch(dense, ell((37, 90, 36), (27, 24, 27), (.45, .3, .85), .0), .0011, 'hide', 'hand')
    patch(dense, ell((26, 131, 40), (13, 14.5, 15), (.40, .12, .9), .30), .0026, 'rubber', 'hand')
    patch(dense, ell((22, 156, 28), (10, 8, 11), (.2, .7, .7), .25), .0013, 'rubber', 'hand')
    for i in range(4):
        y = (108, 86, 66, 48)[i]
        patch(dense, ell((44, y, -10), (11, 9.2 - i * .4, 14), (1, 0, -.1), .20), .0036, 'rubber', 'hand')
        patch(dense, ell((21, y, -38), (13, 7.6, 9), (.5, 0, -.86), .25), .0018, 'rubber', 'hand')
        if i: patch(dense, ell((-29, y - 6, 6), (8, 7.4, 10), (-1, 0, .3), .20), .0012, 'rubber', 'hand')
    for k in range(3): patch(dense, ell((52, 78, 12 + k * 10), (16, 26, 2.8), (1, 0, 0), .35), .0012, 'rubber', 'hand')
    # 縫線：虎口補強片外圈、拇指兩側、食指側縫、手背分片
    seam(T, [(46, 78, 12), (50, 92, 26), (45, 103, 42), (33, 108, 54), (18, 102, 56), (14, 88, 58)] and [tuple(c * .001 for c in p) for p in [(50, 74, 22), (50, 86, 34), (45, 97, 47), (34, 103, 57), (20, 100, 58)]], 'hand')
    seam(T, [tuple(c * .001 for c in p) for p in [(13, 100, 47), (13, 116, 45), (13.5, 131, 42), (13, 145, 38), (13, 155, 33)]], 'hand')
    seam(T, [tuple(c * .001 for c in p) for p in [(41, 104, 40), (38, 119, 36), (36, 133, 32), (35, 147, 28), (32, 158, 22)]], 'hand')
    seam(T, [tuple(c * .001 for c in p) for p in [(34, 119, 0), (36, 119, -14), (28, 118, -28), (14, 118, -43), (0, 116, -53)]], 'hand')
    seam(T, [tuple(c * .001 for c in p) for p in [(52, 104, 2), (54, 98, 24), (54, 88, 46), (56, 76, 68)]], 'hand', both=False)
    # 指側的縫線與指節之間的接片：從指背一路縫到指尖
    for i in range(1, 4):
        R = FINGERS[i]; seam(T, [((c[0]) * .001, (c[1] + c[4] * 1.02) * .001, c[2] * .001) for c in R[3:9]], 'hand', r=.0007, pitch=.0032, both=False)
        a, b = V(R[4][:3]), V(R[6][:3]); m_ = (a + b) / 2; out = V((m_.x + 6, 0, m_.z + 6)).normalized()
        patch(dense, ell(tuple(m_ + out * 6), (12, 8.6 - i * .3, 13), tuple(out), .30), .0010, 'hide', 'hand')
    bpy.data.objects.remove(dense, do_unlink=True); return o
def cuff():
    V = Vector; ax0, ax1 = V((35, 61, 82)), V((80, -90, 460))
    # 手套腕口、束帶、袖口、前臂袖子：每段都有布料摺痕
    def sleeve(rings, mat, amp, freq, n=64, k=10, thick=0, up=(0, 1, 0), seed=0.):
        o = loft(rings, up, n, k, 2.1); bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); L = [V(r[:3]) for r in rings]; a, b = L[0], L[-1]; d = (b - a).normalized(); T = (b - a).length
        for v in bm.verts:
            p = G_(v.co) * 1000; s = (p - a).dot(d); r = p - a - d * s; ang = math.atan2(r.x, r.y); u = s / T
            warp = 1.5 * noise.noise(V((math.cos(ang) * 1.3, math.sin(ang) * 1.3, s * .012 + seed))); rid = 1 - abs(noise.noise(V((math.cos(ang + s * .01) * 1.1, math.sin(ang + s * .01) * 1.1, s * freq + warp + seed)))) * 2
            pinch = .35 + .65 * (math.exp(-(u / .22) ** 2) + math.exp(-((1 - u) / .4) ** 2)); v.co += v.normal * .001 * amp * (max(0, rid) ** 2.2 * pinch - .25)
        bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(G.material(mat)); o['group'] = 'hand'; o['bevel'] = 0; o['seg'] = 1; o['soft'] = 1; return o
    g = sleeve([[34, 65, 66, 26, 29], [35, 61, 80, 28, 29], [38, 57, 94, 28.5, 28.5], [41, 52, 110, 31, 31], [44, 47, 124, 33, 33], [45, 45, 129, 32, 32]], 'leather', 1.5, .06, 56, 7)
    s = sleeve([[43, 49, 116, 28, 28], [44, 48, 119, 36, 35.5], [46, 43, 134, 37, 36.5], [50, 33, 164, 38.5, 38], [56, 17, 204, 42, 41.5], [64, -12, 270, 46, 45], [72, -50, 350, 49, 48], [80, -90, 460, 51, 50]], 'suit', 5.2, .030, 72, 12, seed=3.1)
    T = bvh(g); S2 = bvh(s)
    def ringband(c, axis, r, w, th, mat, tree=None, n=56, bev=.0006):   # 貼著袖子的一圈織帶
        A = V(axis).normalized(); x = V((0, 1, 0)).cross(A).normalized(); y = A.cross(x); fr = []
        for i in range(n + 1):
            q = i * 2 * math.pi / n; out = x * math.cos(q) + y * math.sin(q); o0 = V(c) * .001; hit = tree.ray_cast(B(*(o0 + out * .09)), B(*(-out))) if tree else None
            rr = (G_(hit[0]) - o0).length if hit and hit[0] else r * .001; fr.append((o0 + out * (rr + th * .0002), A, out))
        return sweep(fr, [(-w / 2000, -.0006), (w / 2000, -.0006), (w / 2000, th * .001), (-w / 2000, th * .001)], mat, 'hand', bevel=bev, seg=2, name='band')
    ringband((37.5, 58, 91), (4, -9, 26), 29, 17, 1.6, 'cable', T); ringband((44.6, 47.2, 121.5), (4, -9, 30), 36, 6, 1.5, 'suit', S2); ringband((47.5, 40, 142), (4, -10, 30), 37, 9, 1.0, 'trim', S2); ringband((49.5, 34, 158), (4, -10, 30), 38, 3, .9, 'shell', S2)
    # 束帶扣、魔鬼氈尾片、腕上讀數模組
    def on(tree, c, d):   # 從手臂中心往 d 方向打到的表面
        h = tree.ray_cast(B(*(V(c) * .001 + V(d).normalized() * .09)), B(*(-V(d).normalized()))); return G_(h[0])
    d = V((-.42, .66, .62)); q = on(T, (37.5, 58, 91), d) + d.normalized() * .0006
    F = frame(q, d, (.1, -.35, .9)); rbox(F, .020, .024, .0030, 'cable', 'hand', .0010); bezel(F @ Matrix.Translation((0, .002, .0026)), .013, .012, .0026, .0022, 'alu', 'hand', .0015, .0005)
    d = V((-.22, .90, .38)); q = on(S2, (50, 33, 164), d); F = frame(q + d.normalized() * .0004, d, (-.16, .36, -.92))
    ringband((49.5, 34.5, 162), (4, -10, 30), 38, 17, 1.3, 'cable', S2)
    rbox(F, .031, .040, .0085, 'anod', 'hand', .0024, 3); F2 = F @ Matrix.Translation((0, .003, .0085)); bezel(F2, .0200, .0215, .0016, .0012, 'rubber', 'hand', .0014, .0004); move(box(0, 0, .0003, .0200, .0215, .0006, 'glass', 'hand', 0), F2)
    label('08:42', F2 @ Matrix.Translation((0, .003, .0006)), .0068, 'hand', 'glow'); label('O2 98   HR 96', F2 @ Matrix.Translation((0, -.0052, .0006)), .0024, 'hand', 'glow')
    for dx in (-.0085, 0, .0085): rbox(F @ Matrix.Translation((dx, -.0148, .0085)), .0058, .0040, .0014, 'rubber', 'hand', .0005)
    for a, b in (((62, 22, 178), (74, -20, 262)), ): seam(S2, [tuple(c * .001 for c in p) for p in ((36, 66, 176), (42, 48, 220), (50, 26, 280), (60, -8, 370))], 'hand', r=.0010, pitch=.0052, ridge='suit')
def grip():
    # 桿頭朝駕駛的一面有顯示燈（執行時發光）；握把是軟橡膠，掌心側有止滑格
    lathe([(0, .0165), (.004, .0182), (.012, .0182), (.0135, .0170), (.0160, .0170)], 'anod', 'grip', axis='y', n=40, bevel=.0004)
    lathe([(.0122, .0186), (.0142, .0186)], 'trim', 'grip', axis='y', n=40, bevel=.0002)
    pr = [(.015, .0192), (.026, .0206), (.044, .0222), (.058, .0204), (.074, .0226), (.090, .0206), (.106, .0226), (.118, .0214)]
    P = spline([Vector((r, y, 0)) for y, r in pr], 5)
    b = lathe([(p.y, p.x) for p in P], 'rubber', 'grip', axis='y', n=48, bevel=0, rfun=lambda i, k, r: r * (1 + .10 * abs(math.sin(i * 2 * math.pi / 48)) ** 2) + (.00045 if (i + k) % 2 else 0)); b['soft'] = 1
    HF = Matrix.Translation((0, .134, -.006)) @ Matrix.Rotation(-.15, 4, 'X')
    def h(o): return move(o, HF)
    # 桿頭：上寬下窄的整塊鋁殼、頂蓋分件線、散熱溝
    h(section([(-.0235, .0140), (-.0205, .0160), (.0205, .0160), (.0235, .0140), (.0235, -.004), (.0185, -.0165), (-.0185, -.0165), (-.0235, -.004)], -.029, .029, 'panel', 'grip', .0026, 3))
    h(box(0, .0150, 0, .0415, .0042, .0520, 'shell', 'grip', .0014, 3)); h(box(0, .0127, 0, .0476, .0010, .0588, 'cable', 'grip', .0003))
    for s in (-1, 1):
        cutb = box(s * .0245, .003, -.004, .004, .012, .036, 'panel', bevel=.001); cutb['group'] = 'grip'; G.bpy.data.objects.remove(cutb, do_unlink=True)
        h(box(s * .0236, .004, -.004, .0022, .0110, .0330, 'trim' if s < 0 else 'anod', 'grip', .0008))
        for i in range(5): h(box(s * .0247, .004, -.016 + i * .006, .0012, .0085, .0020, 'cable', 'grip', .0004))
    # 臉面：嵌框、三格狀態燈窗、兩顆十字螺絲
    FF = HF @ frame((0, 0, .0288), (0, -.10, 1)); bezel(FF, .0300, .0110, .0030, .0022, 'anod', 'grip', .0018, .0006); move(box(0, 0, .0004, .0300, .0110, .0008, 'glass', 'grip', 0), FF)
    for i in range(3): move(box(-.0092 + i * .0092, .0005, .0010, .0066, .0032, .0004, 'glow', 'grip', 0), FF)
    for s in (-1, 1): bolt(FF @ Matrix.Translation((s * .0196, -.0075, -.0002)), .0014, 'grip', 'alu', 'x')
    # 頂面：四向帽型開關、紅色釋放鈕加護圈、側滾輪、縮放開關
    TOP = HF @ frame((0, .0171, 0), (0, 1, 0), (0, 0, -1))
    def t(o, x, y): return move(o, TOP @ Matrix.Translation((x, y, 0)))
    t(lathe([(0, .0076), (.0022, .0076), (.0030, .0060), (.0030, .0036), (.0075, .0030)], 'anod', 'grip', axis='z', n=24, bevel=.0002), .0110, .0160)
    for w, d in ((.0125, .0038), (.0038, .0125)): t(box(0, 0, .0088, w, d, .0030, 'rubber', 'grip', .0011, 3), .0110, .0160)
    t(lathe([(0, .0070), (.0046, .0066), (.0050, .0058), (.0020, .0056)], 'alu', 'grip', axis='z', n=28, bevel=.0002), -.0110, -.0070); t(lathe([(0, .0050), (.0052, .0050), (.0060, .0040), (.0062, .0010)], 'guard', 'grip', axis='z', n=24, bevel=.0003), -.0110, -.0070)
    t(lathe([(0, .0052), (.0020, .0052), (.0070, .0034), (.0085, .0026)], 'rubber', 'grip', axis='z', n=20, bevel=.0004), .0125, -.0080)
    for i in range(2): t(box(0, 0, .0010, .0060, .0040, .0026, 'key', 'grip', .0008), -.0110, .0085 + i * .0085)
    # 扳機護弓與兩段扳機
    tube([(0, .121, -.030), (0, .116, -.050), (0, .098, -.056), (0, .080, -.046), (0, .076, -.024)], .0024, 'anod', 'grip', 10, smooth=5)
    prism([(-.026, .117), (-.034, .116), (-.040, .106), (-.043, .094), (-.0395, .0925), (-.0345, .102), (-.027, .106)], .0095, 'alu', 'grip', bevel=.0016, seg=3)
    # 小指托盤
    plate([(.024 * math.cos(a) * 1.02, .026 * math.sin(a)) for a in [i * math.pi / 16 for i in range(32)]], .0180, .0215, 'anod', 'grip', .0012, 2)
def boot():
    pr = []
    for i in range(6): y = .002 + i * .0066; r = .036 - i * .0030; pr += [(y, r), (y + .0024, r + .0034), (y + .0044, r + .0030), (y + .0060, r - .0012)]
    b = lathe(pr + [(.0440, .0150)], 'cable', 'boot', axis='y', n=44, bevel=0); b['soft'] = 1
    lathe([(.040, .0142), (.047, .0142), (.048, .0125), (.066, .0120)], 'alu', 'boot', axis='y', n=32, bevel=.0004)
    lathe([(-.004, .0470), (.0030, .0470), (.0042, .0440), (.0042, .0390)], 'anod', 'boot', axis='y', n=48, bevel=.0006)
    for i in range(8): a = i * math.pi / 4 + .2; bolt(frame((.0430 * math.cos(a), .0040, .0430 * math.sin(a)), (0, 1, 0), (0, 0, -1)), .0016, 'boot', 'anod')
def build():
    hand(); cuff(); grip(); boot()
if __name__ == '__main__':
    OUT = sys.argv[-1]; reset(); build()
    import cabinlib; cabinlib.DENSITY.update({'grip': 1.15, 'boot': .7}); finalize(OUT + '/hands.glb', 2048)
    for o in bpy.data.objects:
        if o.name == 'boot': o.location = B(0, -.062, 0)
    G.preview(OUT + '/hands', (-.25, .50, .52), (.02, .08, .05), (-.10, .27, .26), (.02, .11, .03), lens=52)
