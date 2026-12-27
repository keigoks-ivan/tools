# 駕駛艙建模工具：沿用武器的建模與烘焙工具，加上皮革、織物、皺紋漆，以及貼著曲面的縫線與護片。
# 座標＝遊戲的艙內座標（眼睛在原點、+X 右、+Y 上、−Z 前方，公尺）
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../zero/dev/guns-src'))
import gunlib as G
from gunlib import B, obj, box, plate, prism, section, lathe, cyl, cut, knurl, reset, extrude_poly, apply_mod, select

# 底色、粗糙、金屬、露底色、磨損、顆粒（公尺）、刮痕
G.SURF.update({
    'panel':  ((.030, .032, .035), .58, 0.0, (.42, .42, .41), .62, .000060, .30),   # 皺紋漆儀表面板
    'shell':  ((.40, .42, .40), .46, 0.0, (.50, .50, .49), .78, .000012, .42),       # 烤漆外殼（執行時依機體染色）
    'trim':   ((.42, .15, .035), .44, 0.0, (.52, .51, .49), .85, .000010, .45),      # 飾條（執行時依機體染色）
    'anod':   ((.036, .038, .042), .34, 1.0, (.60, .59, .57), .70, .000010, .45),
    'alu':    ((.36, .365, .37), .36, 1.0, (.70, .69, .67), .50, .000008, .55),
    'key':    ((.050, .052, .055), .52, 0.0, (.10, .10, .10), .35, .000022, .15),
    'cable':  ((.016, .016, .017), .62, 0.0, (.05, .05, .05), .15, .000040, .10),
    'guard':  ((.30, .022, .016), .40, 0.0, (.50, .49, .47), .85, .000010, .45),
})
TINT = {'shell': (1, 0, 0), 'trim': (0, 1, 0), 'suit': (0, 0, 1)}
# 布與皮：(底色, 暗部色, 粗糙, 種類)
CLOTH = {
    'leather': ((.060, .051, .040), (.030, .025, .020), .56, 'leather'),   # 掌面與指腹的羊皮
    'hide':    ((.024, .023, .023), (.012, .011, .011), .52, 'leather'),   # 防眩罩與扶手的黑皮
    'glove':   ((.088, .068, .047), (.040, .031, .023), .60, 'fine'),      # 步兵手套：細紋山羊皮
    'nomex':   ((.110, .122, .118), (.058, .066, .064), .86, 'knit'),      # 手背耐火針織
    'suit':    ((.125, .140, .150), (.070, .080, .088), .84, 'weave'),     # 飛行衣斜紋布
    'thread':  ((.30, .28, .24), (.18, .16, .14), .80, 'thread'),
}
_surface = G.surface
def surface(m, name):
    if name not in CLOTH: return _surface(m, name)
    base, dark, rough, kind = CLOTH[name]
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    def N(t, **k):
        n = nt.nodes.new('ShaderNode' + t)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def sock(v, i):
        if hasattr(v, 'is_output'): L(v, i)
        else: i.default_value = v
    def M(op, a, b=0., c=0.):
        n = N('Math', operation=op)
        for v, q in zip((a, b, c), n.inputs): sock(v, q)
        return n.outputs[0]
    def ramp(v, a, b, lo=0., hi=1.):
        n = N('MapRange', interpolation_type='SMOOTHSTEP')
        for q, x in zip(('Value', 'From Min', 'From Max', 'To Min', 'To Max'), (v, a, b, lo, hi)): sock(x, n.inputs[q])
        return n.outputs['Result']
    def mix(f, a, b):
        n = N('Mix', data_type='RGBA'); sock(f, n.inputs[0]); sock(a if hasattr(a, 'is_output') else (*a, 1), n.inputs[6]); sock(b if hasattr(b, 'is_output') else (*b, 1), n.inputs[7]); return n.outputs[2]
    co = N('TexCoord').outputs['Object']
    def noi(scale, detail=3., dist=0.):
        n = N('TexNoise'); L(co, n.inputs['Vector']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Distortion'].default_value = dist; return n.outputs[0]
    def wave(scale, rot):
        mp = N('Mapping'); L(co, mp.inputs[0]); mp.inputs['Rotation'].default_value = rot
        w = N('TexWave', wave_type='BANDS', bands_direction='X'); L(mp.outputs[0], w.inputs['Vector']); w.inputs['Scale'].default_value = scale; w.inputs['Distortion'].default_value = 1.2; w.inputs['Detail'].default_value = 1; w.inputs['Detail Scale'].default_value = .15; return w.outputs[1]
    ao = N('AmbientOcclusion', samples=16); ao.inputs['Distance'].default_value = .012; deep = ramp(ao.outputs['AO'], .82, .30)
    big, mid = noi(24, 4), noi(110, 4, .5)
    pt = N('NewGeometry').outputs['Pointiness']; ridge = ramp(pt, .505, .56); crease = ramp(pt, .495, .44)
    if kind in ('leather', 'fine'):
        fine = 2.4 if kind == 'fine' else 1
        v = N('TexVoronoi', feature='DISTANCE_TO_EDGE'); L(co, v.inputs['Vector']); v.inputs['Scale'].default_value = 620 * fine
        v2 = N('TexVoronoi', feature='DISTANCE_TO_EDGE'); L(co, v2.inputs['Vector']); v2.inputs['Scale'].default_value = 235 * fine
        cells = M('ADD', M('MULTIPLY', ramp(v.outputs['Distance'], 0, .16), .7), M('MULTIPLY', ramp(v2.outputs['Distance'], 0, .10), .5))
        h, amp = M('ADD', cells, M('MULTIPLY', mid, .35)), .00022
        rr = M('SUBTRACT', rough, M('MULTIPLY', ridge, .20)); rr = M('SUBTRACT', rr, M('MULTIPLY', ramp(big, .52, .72), .05))
        tone = M('ADD', M('MULTIPLY', cells, .55), M('MULTIPLY', ramp(big, .3, .7), .4))
    else:
        s, rot = {'knit': (430, .45), 'weave': (360, .78), 'thread': (900, .5)}[kind]
        a, b, c = wave(s, (0, 0, rot)), wave(s, (0, 1.57, rot)), wave(s * .5, (1.2, .3, rot + 1.57))
        h = M('MAXIMUM', M('MAXIMUM', a, b), c); amp = .00020 if kind != 'thread' else .00008
        rr = M('ADD', rough, M('MULTIPLY', M('SUBTRACT', mid, .5), .12)); tone = M('ADD', M('MULTIPLY', h, .45), M('MULTIPLY', ramp(big, .3, .7), .5))
    col = mix(ramp(tone, .15, .95), dark, base)
    col = mix(M('MULTIPLY', ridge, .40), col, tuple(min(1, x * 1.75 + .012) for x in base))
    col = mix(M('MULTIPLY', M('MAXIMUM', deep, M('MULTIPLY', crease, .7)), .72), col, tuple(x * .30 for x in dark))
    col = mix(M('MULTIPLY', ramp(noi(46, 5), .56, .76), .22), col, (.05, .044, .035))
    bp = N('Bump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = amp; L(h, bp.inputs['Height'])
    p = N('BsdfPrincipled'); o = N('OutputMaterial'); L(p.outputs[0], o.inputs[0])
    sock(col, p.inputs['Base Color']); sock(rr, p.inputs['Roughness']); sock(0., p.inputs['Metallic']); L(bp.outputs[0], p.inputs['Normal'])
G.surface = surface
for k, v in CLOTH.items(): G.COLORS[k] = v[0]
for k in ('panel', 'shell', 'trim', 'anod', 'alu', 'key', 'cable', 'guard'): G.COLORS[k] = G.SURF[k][0]
G.COLORS.update({'mark': (.7, .72, .70), 'glow': (.3, .85, 1), 'glass': (.004, .006, .008)})

# ---- 任意方向的零件
def frame(at, n, up=(0, 1, 0)):   # 本地 +Z＝面的法線、+Y＝朝上
    n = Vector(n).normalized(); x = Vector(up).cross(n).normalized(); y = n.cross(x)
    return Matrix((( x.x, y.x, n.x, at[0]), (x.y, y.y, n.y, at[1]), (x.z, y.z, n.z, at[2]), (0, 0, 0, 1)))
B4 = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
def move(o, F):   # o 是在原點建的零件：套上遊戲座標的變換
    o.data.transform(B4 @ F @ B4.inverted()); return o
def tube(pts, r, mat, group, n=12, name='tube', bevel=0, smooth=3):
    P = spline([Vector(p) for p in pts], smooth); bm = bmesh.new(); rings = []; up = Vector((.12, 1, .07)).normalized()
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); x = up.cross(t).normalized(); y = t.cross(x); up = y
        rings.append([bm.verts.new(B(*(p + (x * math.cos(a * 2 * math.pi / n) + y * math.sin(a * 2 * math.pi / n)) * (r(i / (len(P) - 1)) if callable(r) else r)))) for a in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return obj(name, bm, mat, group, bevel, 1)
def spline(P, k):
    if k < 2 or len(P) < 3: return P
    out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(k): t = j / k; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]
# 斷面沿折線掃出：frames＝[(原點, 右, 上)]，profile＝[(u, v)]
def sweep(frames, profile, mat, group, closed=True, bevel=.0008, seg=2, name='sweep'):
    bm = bmesh.new(); rings = [[bm.verts.new(B(*(Vector(o) + Vector(x) * u + Vector(y) * v))) for u, v in (profile(i) if callable(profile) else profile)] for i, (o, x, y) in enumerate(frames)]
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n if closed else n - 1): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if closed: bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    return obj(name, bm, mat, group, bevel, seg)
def label(s, F, size, group, mat='mark', zh=False, align='CENTER'):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.resolution_u = 1; cu.align_x = align; cu.align_y = 'CENTER'
    f = G.FONT_ZH if zh else G.FONT
    if f: cu.font = bpy.data.fonts.load(f, check_existing=True)
    o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o, do_unlink=True)
    for v in me.vertices: v.co = B(*(F @ Vector((v.co.x, v.co.y, .00025))))
    n = bpy.data.objects.new('text', me); bpy.context.scene.collection.objects.link(n); me.materials.clear(); me.materials.append(G.material(mat)); n['group'] = group; n['bevel'] = 0; n['seg'] = 1
    want = B(*(F.to_3x3() @ Vector((0, 0, 1)))); bm = bmesh.new(); bm.from_mesh(me)
    for q in bm.faces:
        q.normal_update()
        if q.normal.dot(want) < 0: q.normal_flip()
    bm.to_mesh(me); bm.free(); return n
def bolt(F, r, group, mat='anod', kind='hex'):   # 沉頭螺絲：墊圈、頭、內六角或十字
    a = lathe([(0, r * 1.30), (.0006, r * 1.30), (.0008, r * 1.15)], 'alu', group, axis='z', n=20, bevel=0)
    h = lathe([(0, r), (.0016, r), (.0022, r * .84)], mat, group, axis='z', n=20, bevel=.0002)
    if kind == 'hex': cut(h, lathe([(.0008, r * .5), (.004, r * .5)], mat, group, axis='z', n=6, bevel=0))
    else:
        for w, d in ((r * 1.5, r * .26), (r * .26, r * 1.5)): cut(h, box(0, 0, .0024, w, d, .0026, mat, bevel=0))
    for o in (a, h): move(o, F)
def rbox(F, w, h, d, mat, group, bevel=.0012, seg=2): return move(box(0, 0, d / 2, w, h, d, mat, group, bevel, seg), F)
def poly(F, pts, d, mat, group, bevel=.0012, seg=2, z0=0): return move(section(pts, z0, z0 + d, mat, group, bevel, seg), F)
def rrect(w, h, r, n=4):
    out = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1): a = math.radians(a0 + 90 * i / n); out.append((sx * (w / 2 - r) + r * math.cos(a), sy * (h / 2 - r) + r * math.sin(a)))
    return out
def bezel(F, w, h, rim, d, mat, group, r=.004, bevel=.001, lip=0):   # 開口的框
    o = section(rrect(w + rim * 2, h + rim * 2, r + rim), 0, d, mat, group, bevel, 2); cut(o, section(rrect(w, h, r), -.01, d + .01, mat, bevel=0)); return move(o, F)

# ---- 曲面上的零件：護片（沿面增厚）、縫線
def bvh(o):
    me = o.data; return BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
# inside(p, n)：0..1，1＝護片中央。高度隨它連續變化，邊緣沉進底下的表面，輪廓就不會鋸齒
def patch(src, inside, thick, mat, group, lift=0., name='patch'):
    bm = bmesh.new(); bm.from_mesh(src.data); bm.normal_update()
    k = {v: inside(G_(v.co), G_(v.normal)) for v in bm.verts}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(k[v] for v in f.verts) <= 0], context='FACES')
    nm = {v: v.normal.copy() for v in bm.verts}
    for v in bm.verts:
        t = min(1, max(0, k[v]) * 3.2); v.co += nm[v] * (-.0007 + (thick + .0007) * t * (2 - t))
    o = obj(name, bm, mat, group, 0, 1); o['soft'] = 1
    for q in o.data.polygons: q.material_index = 0
    return o
def G_(v): return Vector((v.x, v.z, -v.y))   # Blender → 遊戲
def seam(tree, pts, group, r=.0008, pitch=.0034, both=True, ridge='leather', k=6, stitch='mark'):
    P = []
    for p in spline([Vector(p) for p in pts], k):
        hit = tree.find_nearest(B(*p)); P.append((G_(hit[0]), G_(hit[1])))
    if ridge: tube([p + n * r * .25 for p, n in P], r, ridge, group, 6, 'seam', smooth=1)
    run = 0.
    for (a, na), (b, nb) in zip(P, P[1:]):
        L = (b - a).length
        while run < L:
            t = run / L; p, n = a.lerp(b, t), na.lerp(nb, t).normalized(); d = (b - a).normalized(); s = n.cross(d).normalized()
            for k2 in ((-1, 1) if both else (0,)):
                q = p + s * k2 * r * 2.3 + n * r * .35
                tube([q - d * pitch * .32, q + n * r * .28, q + d * pitch * .32], r * .42, stitch, group, 5, 'stitch', smooth=1)
            run += pitch
        run -= L

# ---- 收尾：同武器流程，另把可染色的零件寫進頂點色
def finalize(glb, size=2048, origins=None, quality=86, angle=38):
    sc = bpy.context.scene; objs = [o for o in sc.objects if o.type == 'MESH']
    for o in objs:
        bpy.context.view_layer.objects.active = o
        if o['bevel'] > 0:
            m = o.modifiers.new('bev', 'BEVEL'); m.width = o['bevel']; m.segments = o['seg']; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(32); apply_mod(o, m)
        select([o])
        if o.name.startswith('text'): o.data.shade_flat()
        elif o.get('soft'): o.data.shade_smooth()
        else:
            bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
            for mod in list(o.modifiers): apply_mod(o, mod)
            wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; wn.weight = 60; apply_mod(o, wn)
        ca = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        for p in o.data.polygons:
            c = TINT.get(o.data.materials[p.material_index].name, (0, 0, 0))
            for i in p.loop_indices: ca.data[i].color_srgb = (*c, 1)
    groups = {}
    for o in objs:
        mn = o.data.materials[0].name; groups.setdefault((o['group'], mn if mn in G.NO_BAKE else 'baked'), []).append(o)
    merged = []
    for (g, mname), lst in groups.items():
        select(lst)
        if len(lst) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active; o.name = o.data.name = f'{g}__{mname}'; o['group'] = g
        for uv in list(o.data.uv_layers): o.data.uv_layers.remove(uv)
        o.data.uv_layers.new(name='UVMap'); merged.append(o)
    baked = [o for o in merged if o.name.endswith('__baked')]
    # 各組件分開烘焙時不能互相遮蔽：先攤開
    for i, o in enumerate(baked): o.location.x += (i % 4) * 4; o.location.y += (i // 4) * 4
    select(baked); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(64), island_margin=3.2 / size, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    # 近看的手與握把放大貼圖密度，再重新排版
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in baked:
        k = DENSITY.get(o['group'], 1)
        for d in o.data.uv_layers[0].data: d.uv *= k
    select(baked); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT') if False else None
    bpy.ops.uv.pack_islands(margin=3.2 / size, rotate=True, scale=True); bpy.ops.object.mode_set(mode='OBJECT')
    for m in {s.material for o in baked for s in o.material_slots}: G.surface(m, m.name)
    final = G.bake(baked, size)
    for o in baked: o.data.materials.clear(); o.data.materials.append(final); o.location = (0, 0, 0)
    for o in merged:
        if o not in baked:
            while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    print('TRIS', sum(map(G.tris, merged)), {o.name: G.tris(o) for o in merged})
    for g in sorted({o['group'] for o in merged}):
        e = bpy.data.objects.new(g, None); sc.collection.objects.link(e)
        for o in merged:
            if o['group'] == g: o.parent = e
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_apply=True, export_image_format='WEBP', export_image_quality=quality, export_yup=True, export_animations=False, export_vertex_color='ACTIVE')
DENSITY = {}
DRAFT = bool(os.environ.get('DRAFT'))
if DRAFT:
    _bake = G.bake
    def _quick(objs, size):
        _o = bpy.ops.object.bake
        return _bake(objs, 512)
    G.bake = _quick
