# 第一人稱的手：右手＋手套＋袖子，左手用鏡像。blender -b --factory-startup -P arms.py -- <輸出資料夾>
#   座標（毫米）＝手腕在原點、手指朝 −Z、手背朝 +Y、拇指在 −X；手肘在 +Z。手指微彎時建模，握槍時皮料才不會拉壞
#   骨架每根骨頭在靜止時都不帶旋轉，程式直接給角度（zero/arms.js）
import os, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../dev/cockpit-src'))
from cabinlib import *
from hands import loft
V = Vector
G.SURF['pad'] = ((.030, .031, .033), .66, 0.0, (.075, .075, .075), .35, .000040, .15); G.COLORS['pad'] = (.03, .031, .033)
CLOTH['tough'] = ((.034, .031, .029), (.015, .014, .013), .62, 'fine'); G.COLORS['tough'] = CLOTH['tough'][0]

# ---- 關節（名稱, 指節長, 起點, 外張角, 靜止彎曲, 半徑）
DIG = {'I': ((-27, 1, -91), (46, 27, 23), -3.5, (18, 30, 20), (11.2, 10.2, 9.3, 7.6)),
       'M': ((-6, 3, -95), (50, 31, 24), -.5, (18, 32, 20), (11.4, 10.4, 9.5, 7.8)),
       'R': ((14.5, 1, -90), (46, 29, 24), 3, (20, 32, 20), (10.8, 9.9, 9.1, 7.5)),
       'P': ((33, -4, -81), (36, 21, 21), 8, (22, 32, 20), (9.6, 8.8, 8.2, 6.8))}
THUMB = [(-20, -9, -24), (-43, -21, -57), (-55, -29, -88), (-61, -35, -114)]
ELBOW, SHOULDER = V((0, 0, 262)), V((0, 0, 560))
def chain(k):
    o, L, yaw, bend, _ = DIG[k]; p = V(o); out = [p.copy()]; a = 0
    for l, b in zip(L, bend):
        a += math.radians(b); y = math.radians(yaw)
        p = p + V((math.sin(y) * math.cos(a), -math.sin(a), -math.cos(y) * math.cos(a))) * l; out.append(p.copy())
    return out
J = {k: chain(k) for k in DIG}; J['T'] = [V(p) for p in THUMB]
def lerp(a, b, t): return a + (b - a) * t

def hand():
    parts = [loft([[0, 0, 24, 29, 22], [0, 0, 8, 28.5, 21], [0, 0, -8, 30, 20.5], [0, -1, -26, 36, 19.5], [1, -2, -46, 42, 18], [2, -1, -64, 44.5, 16], [2, 0, -77, 43, 14], [0, 1, -86, 36, 11.5], [-2, 1, -91, 27, 9]], (0, 1, 0), 44, 7, 2.5)]
    for k, (o, L, yaw, bend, r) in DIG.items():
        P = J[k]; back = lerp(P[0], V((P[0].x * .8, 0, -58)), 1)
        mid = lambda i, t: lerp(P[i], P[i + 1], t)
        tip = P[3] + (P[3] - P[2]).normalized() * 3
        R = [(back, 1.02, 1.02), (P[0], 1.10, 1.06), (mid(0, .38), .98, .98), (mid(0, .72), .97, .97), (P[1] + V((0, 1.0, 0)), 1.06, 1.05), (mid(1, .5), .96, .95), (P[2] + V((0, .6, 0)), 1.03, 1.0), (mid(2, .45), 1.0, .94), (mid(2, .80), .90, .82), (P[3], .66, .60), (tip, .30, .28)]
        rad = [r[0], r[0], r[1] * 1.03, r[1], r[1], r[2] * 1.04, r[2], r[3] * 1.12, r[3] * 1.08, r[3], r[3]]
        ring = [[*p, q * a, q * b] for (p, a, b), q in zip(R, rad)]
        parts.append(loft(ring, (0, 1, 0), 26, 6, 2.15))
    a, b, c, d = J['T']; m = lerp
    th = [[*V((-6, -7, -14)), 17, 16], [*a, 20, 17.5], [*m(a, b, .5), 19, 16.5], [*b, 14.6, 13.8], [*m(b, c, .5), 12.2, 12], [*c, 12.4, 11.6], [*m(c, d, .45), 12.2, 10.6], [*m(c, d, .82), 10.6, 9], [*d, 7.6, 6.4], [*(d + (d - c).normalized() * 3.5), 3.2, 3]]
    parts.append(loft(th, (.72, .69, 0), 26, 6, 2.1))
    # 小魚際：手刀那一側的肉
    parts.append(loft([[24, -8, -12, 12, 11], [31, -10, -34, 15, 14], [35, -8, -56, 13, 13], [35, -5, -74, 9, 10]], (0, 1, 0), 22, 6))
    select(parts); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active
    def mod(kind, **k):
        m = o.modifiers.new('m', kind)
        for a, v in k.items(): setattr(m, a, v)
        apply_mod(o, m)
    mod('REMESH', mode='VOXEL', voxel_size=.00105, use_smooth_shade=True); mod('SMOOTH', factor=.5, iterations=10)
    # 摺痕：內側深、外側淺；虎口與腕口也有
    folds = []
    for k in DIG:
        P = J[k]
        folds += [(P[0] + V((0, -7, 3)), P[1] - P[0], 14, 1.0), (P[1], P[2] - P[0], 12, 1.05), (P[2], P[3] - P[1], 9.5, .9), (lerp(P[0], P[1], .5), P[1] - P[0], 9, .35)]
    T = J['T']; folds += [(T[2], T[3] - T[1], 12.5, 1.0), (T[1], T[2] - T[0], 17, 1.0), (V((-24, -12, -48)), V((1, .1, -1)), 21, 1.0), (V((4, -14, -52)), V((.25, 0, -1)), 24, .7), (V((0, 0, 2)), V((0, 0, 1)), 27, 1.5)]
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    for v in bm.verts:
        p = G_(v.co) * 1000; d = 0; n = G_(v.normal)
        for c, t, reach, amp in folds:
            q = p - c; L = q.length
            if L > reach * 2.1: continue
            s = q.dot(t.normalized()); w = max(0, 1 - (s / reach) ** 2) ** 2 * max(0, 1 - (L / (reach * 2.1)) ** 2)
            ph = s * 1.45 + 1.7 * noise.noise(p * .10); inner = .55 + .45 * max(-1, min(1, -n.y * 1.4))
            d += amp * w * inner * (math.sin(ph) * .46 - .30 * abs(math.sin(ph * .5 + 1)))
        # 皮料在骨節之間微微鼓起、掌心起伏
        d += .62 * noise.noise(p * .042) + .36 * noise.noise(p * .14) + .14 * (1 - abs(noise.noise(p * .30)) * 2)
        v.co += v.normal * d * .001
    bm.to_mesh(o.data); bm.free(); mod('SMOOTH', factor=.3, iterations=1)
    dense = o.copy(); dense.data = o.data.copy(); m = o.modifiers.new('m', 'DECIMATE'); m.ratio = min(1, 10000 / G.tris(o)); apply_mod(o, m)
    bpy.context.scene.collection.objects.link(dense); m = dense.modifiers.new('m', 'DECIMATE'); m.ratio = min(1, 26000 / G.tris(dense)); apply_mod(dense, m)
    o.data.materials.clear()
    for m in ('nomex', 'glove'): o.data.materials.append(G.material(m))
    # 手背與指背是耐火針織，掌面、指側、拇指是皮
    for f in o.data.polygons:
        c = G_(f.center) * 1000; n = G_(f.normal); th = min((c - lerp(a, b, t / 6)).length for a, b in zip(T, T[1:]) for t in range(7)) < 19 and c.x < -24
        f.material_index = 0 if n.y > .34 + .16 * noise.noise(c * .03) and not th and c.z < 16 else 1; f.use_smooth = True
    o['group'] = 'hand'; o['bevel'] = 0; o['seg'] = 1; o['soft'] = 1; o.name = 'hand'; o['body'] = 1
    tree = bvh(o)
    def ell(c, r, d, lo=.25):
        c, d = V(c), V(d).normalized()
        return lambda p, n: min(1 - math.sqrt(sum(((a - b) / k) ** 2 for a, b, k in zip(p * 1000, c, r))), (n.dot(d) - lo) * 1.6)
    # 模壓護片：沿 a 方向長、橫向短的圓角矩形，頂面平、邊緣一道斜坡；ribs＝橫向止滑溝
    def pad(src, c, a, d, L, W, thick, mat, ribs=0, sink=.0016, lo=.1, taper=0):
        c, d = V(c), V(d).normalized(); a = V(a); a = (a - d * a.dot(d)).normalized(); s = d.cross(a); bm = bmesh.new(); bm.from_mesh(src.data); bm.normal_update(); k = {}
        for v in bm.verts:
            q = G_(v.co) * 1000 - c; u, w, h = q.dot(a) / L, q.dot(s) / W, q.dot(d); w /= 1 - taper * u
            k[v] = min(1 - (abs(u) ** 3.6 + abs(w) ** 3.6) ** (1 / 3.6), (G_(v.normal).dot(d) - lo) * 1.5) if abs(h) < 24 else -1
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(k[v] for v in f.verts) <= -.06], context='FACES')
        nm = {v: v.normal.copy() for v in bm.verts}
        for v in bm.verts:
            t = max(0, min(1, (k[v] + .06) / .30)); u = (G_(v.co) * 1000 - c).dot(a) / L; g = 0
            if ribs and t >= .95: g = .0007 * max(0, math.cos(u * ribs * math.pi)) ** 6
            v.co += nm[v] * (-sink + (thick + sink) * t * (2 - t) - g)
        o = obj('pad', bm, mat, 'hand', 0, 1); o['soft'] = 1
        for q in o.data.polygons: q.material_index = 0
        return o
    # 指節護具（硬質熱塑）、指背護片、指腹止滑、虎口補強、掌根墊
    kn = [J[k][0] for k in 'IMRP']
    for i, k in enumerate('IMRP'):
        P = J[k]; s = (1, 1, .95, .86)[i]; u0 = P[1] - P[0]; u1 = P[2] - P[1]; u2 = P[3] - P[2]
        up = lambda u: V((0, -u.z, u.y)).normalized()
        pad(dense, P[0] + V((0, 9, 1)), V((0, -.18, -1)), (0, 1, -.12), 12.5 * s, 9.2 * s, .0036, 'pad', 3, taper=.12)
        pad(dense, lerp(P[0], P[1], .60) + up(u0) * 9, u0, up(u0), 10.5 * s, 6.6 * s, .0022, 'pad', 2)
        pad(dense, lerp(P[1], P[2], .52) + up(u1) * 8, u1, up(u1), 7.2 * s, 5.8 * s, .0015, 'pad')
        pad(dense, lerp(P[2], P[3], .60) - up(u2) * 7, u2, -up(u2), 10 * s, 6.6 * s, .0008, 'rubber', 5, .0009)
    pad(dense, lerp(T[2], T[3], .55) + V((7, -7, 0)), T[3] - T[2], (.72, -.69, 0), 11, 7.4, .0009, 'rubber', 5, .0009)
    pad(dense, lerp(T[1], T[2], .55) + V((-8, 8, 0)), T[2] - T[1], (-.72, .69, 0), 11, 7.4, .0022, 'pad', 2)
    patch(dense, ell((-34, -4, -56), (25, 26, 26), (-.35, .15, -.9), -.05), .0011, 'tough', 'hand')
    patch(dense, ell((-14, -24, -32), (22, 14, 22), (0, -1, 0), .2), .0016, 'tough', 'hand')
    patch(dense, ell((29, -20, -38), (13, 14, 26), (.35, -.9, 0), .2), .0016, 'tough', 'hand')
    # 手背：一片模壓的透氣護墊，中間留調節帶
    pad(dense, (3, 17, -47), (0, 0, -1), (0, 1, 0), 17, 25, .0016, 'pad', 4, taper=-.10)
    # 縫線
    mm = lambda P: [tuple(c * .001 for c in p) for p in P]
    seam(tree, mm([(-46, 6, -26), (-46, 10, -44), (-44, 12, -62), (-41, 13, -80)]), 'hand')
    seam(tree, mm([(-38, 14, -14), (-12, 20, -18), (16, 20, -18), (38, 12, -14)]), 'hand')
    seam(tree, mm([(T[1].x + 10, T[1].y + 10, T[1].z - 6), (T[2].x + 9, T[2].y + 9, T[2].z), (T[3].x + 7, T[3].y + 7, T[3].z + 6)]), 'hand')
    P = J['I']; r = DIG['I'][4]
    seam(tree, [tuple((lerp(P[a], P[a + 1], t) + V((-r[a] * 1.05, 2.0, 0))) * .001) for a, t in ((0, .45), (0, .75), (1, .1), (1, .6), (2, .1), (2, .7))], 'hand', r=.0007, pitch=.0032, both=False)
    bpy.data.objects.remove(dense, do_unlink=True); return o

def tubes(watch=True):
    def sleeve(rings, mat, amp, freq, n=64, k=10, up=(0, 1, 0), seed=0., pin=(.22, .4), sq=2.1):
        o = loft(rings, up, n, k, sq); bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); L = [V(r[:3]) for r in rings]; a, b = L[0], L[-1]; d = (b - a).normalized(); T = (b - a).length
        for v in bm.verts:
            p = G_(v.co) * 1000; s = (p - a).dot(d); r = p - a - d * s; ang = math.atan2(r.x, r.y); u = s / T
            warp = 1.5 * noise.noise(V((math.cos(ang) * 1.3, math.sin(ang) * 1.3, s * .012 + seed))); rid = 1 - abs(noise.noise(V((math.cos(ang + s * .01) * 1.1, math.sin(ang + s * .01) * 1.1, s * freq + warp + seed)))) * 2
            pinch = .35 + .65 * (math.exp(-(u / pin[0]) ** 2) + math.exp(-((1 - u) / pin[1]) ** 2)); v.co += v.normal * .001 * amp * (max(0, rid) ** 2.2 * pinch - .25)
        bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(G.material(mat)); o['group'] = 'hand'; o['bevel'] = 0; o['seg'] = 1; o['soft'] = 1; return o
    g = sleeve([[0, 0, 6, 29.5, 23], [0, 0, 18, 30.5, 25], [0, 0, 32, 32.5, 28.5], [0, 0, 47, 36, 33], [0, 0, 61, 39, 36.5], [0, 0, 65, 37.6, 35.2]], 'glove', 1.7, .06, 48, 6)
    # 前臂到手肘再到上臂；手肘附近環數多，彎起來才圓
    fore = [[0, 0, 44, 27, 24], [0, 0, 58, 31.5, 29], [0, 0, 67, 34.5, 32], [0, 0, 80, 38, 35.5], [0, 0, 120, 42, 39.5], [0, -1, 165, 46.5, 44.5], [0, -1, 205, 48.5, 47], [0, 0, 235, 48, 47], [0, 0, 262, 48, 48.5], [0, 0, 290, 51, 51], [0, 0, 330, 54, 54], [0, 0, 400, 58, 58], [0, 0, 470, 62, 62]]
    s = sleeve(fore, 'suit', 5.2, .030, 44, 7, seed=3.1, pin=(.16, .55))
    T, S2 = bvh(g), bvh(s)
    def on(tree, z, d):
        d = V(d).normalized(); h = tree.ray_cast(B(*(V((0, 0, z)) * .001 + d * .12)), B(*(-d))); return G_(h[0]), d
    def ringband(z, w, th, mat, tree, n=40, bev=.0006):
        fr = []
        for i in range(n + 1):
            q = i * 2 * math.pi / n; out = V((math.cos(q), math.sin(q), 0)); p, _ = on(tree, z, out); fr.append((p + out * th * .0002, V((0, 0, 1)), out))
        return sweep(fr, [(-w / 2000, -.0006), (w / 2000, -.0006), (w / 2000, th * .001), (-w / 2000, th * .001)], mat, 'hand', bevel=bev, seg=1, name='band')
    ringband(21, 19, 1.8, 'cable', T); ringband(59, 6, 1.5, 'hide', T); ringband(75, 8, 1.0, 'trim', S2)
    p, d = on(T, 21, (.35, .9, 0)); F = frame(p + d * .0014, d, (0, 0, -1)); rbox(F, .024, .021, .0032, 'pad', 'hand', .0011); bezel(F @ Matrix.Translation((0, 0, .0028)), .012, .013, .0026, .0022, 'alu', 'hand', .0015, .0005)
    # 前臂護甲：貼著袖子的白色硬殼，分兩片，邊緣磨亮；下面兩條束帶
    def shell(z0, z1, a0, a1, off, mat, ins=0):
        bm = bmesh.new(); nz, na = 10, 14; ring = []
        for i in range(nz + 1):
            z = lerp(z0, z1, i / nz); row = []; e = abs(i / nz * 2 - 1) ** 5
            for j in range(na + 1):
                t = j / na * 2 - 1; q = math.radians(lerp(a0, a1, j / na) + (90 - lerp(a0, a1, j / na)) * e * .16); out = V((math.cos(q), math.sin(q), 0))
                rr = [r for r in fore]; zz = max(54, min(330, z)); lo = max(r[2] for r in rr if r[2] <= zz); hi = min(r[2] for r in rr if r[2] > zz); A = next(r for r in rr if r[2] == lo); C = next(r for r in rr if r[2] == hi); u = (zz - lo) / (hi - lo)
                R = lerp(A[3], C[3], u) * abs(math.cos(q)) ** 2 + lerp(A[4], C[4], u) * math.sin(q) ** 2
                row.append(bm.verts.new(B(*((out * (R + off - ins + 1.4 * (1 - t * t))) * .001 + V((0, 0, z * .001))))))
            ring.append(row)
        for a, b in zip(ring, ring[1:]):
            for i in range(na): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        o = obj('shell', bm, mat, 'hand', 0, 1); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .0034; m.offset = 1
        apply_mod(o, m); bmx = bmesh.new(); bmx.from_mesh(o.data); bmesh.ops.recalc_face_normals(bmx, faces=bmx.faces); bmx.to_mesh(o.data); bmx.free(); o['bevel'] = .0011; o['seg'] = 2; return o
    shell(92, 176, 18, 162, 3.6, 'shell'); shell(181, 236, 24, 156, 3.2, 'shell'); shell(88, 240, 14, 166, 2.0, 'pad')
    ringband(112, 15, 1.7, 'cable', S2); ringband(205, 15, 1.7, 'cable', S2)
    for z, a in ((102, 34), (102, 146), (166, 34), (166, 146)):
        q = math.radians(a); out = V((math.cos(q), math.sin(q), 0)); r = (39.5 + (z - 92) * .078) + 7.9; bolt(frame(tuple(out * r * .001 + V((0, 0, z * .001))), tuple(out), (0, 0, -1)), .0019, 'hand', 'alu')
    q = math.radians(90); F = frame((0, .0525, .134), (0, 1, .05), (0, 0, -1)); label('KD-01', F @ Matrix.Translation((0, 0, .0005)), .011, 'hand', 'trim')
    # 袖子側縫與肘部補強片
    for x in (-1, 1): seam(S2, [(x * .05, -.012, z * .001) for z in (70, 110, 160, 205, 245, 290, 340, 400)], 'hand', r=.0011, pitch=.0060, both=False, ridge='suit')
    if watch:   # 左手才有的腕上讀數（鏡像後字會反，所以先反著刻）
        p, d = on(S2, 84, (0, 1, 0)); F = frame(p + V((0, .0012, -.004)), (0, 1, 0), (0, 0, -1)); rr = {o.name for o in bpy.data.objects}
        rbox(F, .036, .032, .0088, 'anod', 'watch', .0026, 3); F2 = F @ Matrix.Translation((0, .001, .0088)); bezel(F2, .0265, .0205, .0016, .0012, 'rubber', 'watch', .0016, .0004); move(box(0, 0, .0003, .0265, .0205, .0006, 'glass', 'watch', 0), F2)
        for i in range(3): move(box(-.0085 + i * .0085, -.0070, .0008, .0066, .0022, .0004, 'glow', 'watch', 0), F2)
        for s_ in (-1, 1): rbox(F @ Matrix.Translation((s_ * .0186, 0, .0030)), .0024, .0070, .0034, 'alu', 'watch', .0006)

BONES = [('Hand', (0, 0, 0), None), ('Twist', (0, 0, 120), 'Fore'), ('Fore', tuple(ELBOW), 'Upper'), ('Upper', tuple(SHOULDER), None)] + \
        [(k + str(i + 1), tuple(J[k][i]), 'Hand' if i == 0 else k + str(i)) for k in 'IMRPT' for i in range(3)]
IDX = {b[0]: i for i, b in enumerate(BONES)}
def smooth(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
# 權重：先判斷離哪根指頭近，再沿指頭的方向在關節前後過渡；手腕以上只看離手腕多遠
SEG = {k: J[k] for k in 'IMRPT'}
def weigh(p):
    w = {}
    if p.z > 4:
        z = p.z; a = smooth(4, 62, z); b = smooth(120, 205, z); c = smooth(234, 292, z)
        return {'Hand': (1 - a), 'Twist': a * (1 - b), 'Fore': b * (1 - c), 'Upper': c}
    near = []
    for k, P in SEG.items():
        best = 1e9
        for i in range(3):
            a, b = P[i], P[i + 1]; d = b - a; t = max(0, min(1, (p - a).dot(d) / d.length_squared)); q = (p - a - d * t).length
            if q < best: best = q; at = i + t
        r = 17 if k == 'T' else 10.5
        near.append((best / r, k, at))
    near.sort(); m = math.exp(-3.2 * near[0][0] ** 2); tot = 0; fam = {}
    for q, k, at in near[:2]: fam[k] = math.exp(-5.5 * (q - near[0][0]) * (1 + q)); tot += fam[k]
    for q, k, at in near[:2]:
        P = SEG[k]; f = fam[k] / tot
        d0 = (P[1] - P[0]).normalized(); s = (p - P[0]).dot(d0); reach = (15, 14) if k == 'T' else (9, 11)
        on = smooth(-reach[0], reach[1], s) * (1 if k != 'T' else smooth(2.0, .95, q))   # 離開掌骨多少
        if k != 'T': on *= smooth(-2, 9, s + 6) if near[0][1] != k else 1
        w['Hand'] = w.get('Hand', 0) + f * (1 - on)
        d1 = ((P[1] - P[0]).normalized() + (P[2] - P[1]).normalized()).normalized(); d2 = ((P[2] - P[1]).normalized() + (P[3] - P[2]).normalized()).normalized()
        j1 = smooth(-7.5, 7.5, (p - P[1]).dot(d1)); j2 = smooth(-6, 6, (p - P[2]).dot(d2)); j2 *= j1
        for n, x in ((k + '1', on * (1 - j1)), (k + '2', on * (j1 - j2)), (k + '3', on * j2)): w[n] = w.get(n, 0) + f * x
    return w
def skin(glb):
    sc = bpy.context.scene; meshes = [o for o in sc.objects if o.type == 'MESH']
    arm = bpy.data.objects.new('rig', bpy.data.armatures.new('rig')); sc.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT'); eb = {}
    for n, p, par in BONES:
        b = arm.data.edit_bones.new(n); b.head = B(*(V(p) * .001)); b.tail = b.head + Vector((0, 0, .01)); eb[n] = b
    for n, p, par in BONES:
        if par: eb[n].parent = eb[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in meshes:
        o.parent = arm; vg = {b[0]: o.vertex_groups.new(name=b[0]) for b in BONES}
        W = [weigh(G_(v.co) * 1000) for v in o.data.vertices]
        # 沿著網格抹平，交界才不會折角；護片與縫線是分開的面，各自抹平後會離開皮面，所以只抹主體
        for v, w in zip(o.data.vertices, W):
            top = sorted(w.items(), key=lambda x: -x[1])[:4]; s = sum(x for _, x in top)
            for n, x in top:
                if x / s > .004: vg[n].add([v.index], x / s, 'REPLACE')
        m = o.modifiers.new('a', 'ARMATURE'); m.object = arm
    for o in list(sc.objects):
        if o.type == 'EMPTY': bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_yup=True, export_animations=False, export_skins=True, export_rest_position_armature=True, export_vertex_color='NONE')
def pack(src, dst):
    import struct, io, numpy as np
    d = open(src, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); raw = d[28 + n:]; blob = bytearray(); views, acc = [], []
    T = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def view(b, target=None, stride=None):
        while len(blob) % 4: blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)}; v.update({k: x for k, x in (('target', target), ('byteStride', stride)) if x}); blob.extend(b); views.append(v); return len(views) - 1
    def read(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(raw, T[a['componentType']], a['count'] * NC[a['type']], o).reshape(a['count'], -1), a
    def put(arr, ct, ty, norm=False, target=34962, ext=False):
        a = {'bufferView': view(arr.tobytes(), target, arr.strides[0] if target == 34962 else None), 'componentType': ct, 'count': len(arr), 'type': ty}
        if norm: a['normalized'] = True
        if ext: a['min'], a['max'] = arr.min(0).tolist(), arr.max(0).tolist()
        acc.append(a); return len(acc) - 1
    for m in j['meshes']:
        for p in m['primitives']:
            A = p['attributes']; new = {'POSITION': put(read(A['POSITION'])[0], 5126, 'VEC3', ext=True)}; nr = read(A['NORMAL'])[0]
            new['NORMAL'] = put(np.concatenate([np.round(nr * 127), np.zeros((len(nr), 1))], 1).astype(np.int8), 5120, 'VEC3', True)
            if 'TEXCOORD_0' in A: new['TEXCOORD_0'] = put(np.round(np.clip(read(A['TEXCOORD_0'])[0], 0, 1) * 65535).astype(np.uint16), 5123, 'VEC2', True)
            new['JOINTS_0'] = put(read(A['JOINTS_0'])[0].astype(np.uint8), 5121, 'VEC4'); w = read(A['WEIGHTS_0'])[0]; q = np.round(w * 255); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1); new['WEIGHTS_0'] = put(q.astype(np.uint8), 5121, 'VEC4', True)
            ix = read(p['indices'])[0]; big = ix.max() > 65534; p['indices'] = put(ix.astype(np.uint32 if big else np.uint16), 5125 if big else 5123, 'SCALAR', target=34963); p['attributes'] = new
    for s in j['skins']: m, a = read(s['inverseBindMatrices']); s['inverseBindMatrices'] = put(m, 5126, 'MAT4', target=None)
    for im in j.get('images', []):
        v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); im['bufferView'] = view(raw[o:o + v['byteLength']])
    while len(blob) % 4: blob.append(0)
    j.update(accessors=acc, bufferViews=views, buffers=[{'byteLength': len(blob)}])
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted(set(j.get(k, [])) | {'KHR_mesh_quantization'})
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(blob)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)); print('PACK', len(d) // 1024, '->', os.path.getsize(dst) // 1024, 'KB')
def build(): hand(); tubes()
if __name__ == '__main__':
    OUT = sys.argv[-1]; os.makedirs(OUT, exist_ok=True); reset(); build()
    if os.environ.get('LOOK'):   # 只看形狀，不烘焙
        for o in list(bpy.context.scene.objects):
            if o.type == 'MESH':
                for s in o.material_slots:
                    if s.material.name not in G.NO_BAKE: G.surface(s.material, s.material.name)
                if o['bevel'] > 0: m = o.modifiers.new('b', 'BEVEL'); m.width = o['bevel']; m.segments = o['seg']; m.limit_method = 'ANGLE'
        print('TRIS', sum(G.tris(o) for o in bpy.context.scene.objects if o.type == 'MESH'), {k: sum(G.tris(o) for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.split('.')[0] == k) for k in {o.name.split('.')[0] for o in bpy.context.scene.objects}})
    else:
        import cabinlib; cabinlib.DENSITY.update({'watch': .8}); finalize(OUT + '/arms.glb', 2048); skin(OUT + '/arms.glb'); pack(OUT + '/arms.glb', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/models/pilot_arms.glb'))
        json.dump({n: [round(x * .001, 5) for x in p] for n, p, _ in BONES}, open(OUT + '/bones.json', 'w'))
    bpy.context.scene.world = bpy.context.scene.world or bpy.data.worlds.new('w')
    G.preview(OUT + '/arms', (-.16, .30, -.30), (0, 0, -.03), (-.25, -.20, -.02), (-.01, -.01, -.06), lens=46)
