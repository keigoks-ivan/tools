# 武器模型的 Blender 建模工具：座標一律用遊戲座標（+X＝槍的左側、+Y＝上、+Z＝槍口），建立時才換成 Blender 的 Z-up
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

def B(x, y, z): return Vector((x, -z, y))          # 遊戲 → Blender（glTF 匯出後就回到遊戲座標）
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

COLORS = {'rec': (.06, .063, .067), 'steel': (.035, .036, .038), 'bright': (.45, .44, .42), 'fde': (.22, .16, .09),
          'poly': (.025, .025, .026), 'rubber': (.015, .015, .015), 'mark': (.55, .55, .52), 'glass': (.02, .04, .06),
          'glow': (.1, .7, 1), 'red': (.35, .02, .02), 'grip': (.18, .13, .075), 'brass': (.55, .36, .12)}
def material(name):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.diffuse_color = (*[c ** (1 / 1.6) for c in COLORS.get(name, (.3, .3, .3))], 1)
    return m

def obj(name, bm, mat, group, bevel=.0008, seg=2, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(material(mat))
    o['group'] = group; o['bevel'] = bevel; o['seg'] = seg
    return o

def extrude_poly(pts3, vec):
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in pts3]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=vec)
    return bm

# 側面輪廓 (z, y) 沿左右方向擠出寬 w
def prism(pts, w, mat, group='body', x=0, bevel=.0009, seg=2, holes=(), name='prism'):
    bm = extrude_poly([B(x - w / 2, y, z) for z, y in pts], B(w, 0, 0))
    o = obj(name, bm, mat, group, bevel, seg)
    for h in holes:
        cut(o, prism(h, w + .02, mat, x=x, bevel=0))
    return o
# 斷面 (x, y) 沿槍管方向從 z0 擠到 z1
def section(pts, z0, z1, mat, group='body', bevel=.0006, seg=2, name='section'):
    return obj(name, extrude_poly([B(x, y, z0) for x, y in pts], B(0, 0, z1 - z0)), mat, group, bevel, seg)
# 俯視輪廓 (x, z) 沿上下擠出
def plate(pts, y0, y1, mat, group='body', bevel=.0006, seg=2, name='plate'):
    return obj(name, extrude_poly([B(x, y0, z) for x, z in pts], B(0, y1 - y0, 0)), mat, group, bevel, seg)

def box(x, y, z, w, h, d, mat, group='body', bevel=.0008, seg=2, rx=0, name='box'):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    R = Matrix.Rotation(rx, 3, B(1, 0, 0))
    for v in bm.verts:
        v.co = R @ B(v.co.x * w, v.co.z * h, -v.co.y * d) + B(x, y, z)
    return obj(name, bm, mat, group, bevel, seg)

# 旋轉體：profile＝[(沿軸距離, 半徑)]；axis 'z'（沿槍管）、'x'（左右）、'y'（上下）
def lathe(profile, mat, group='body', at=(0, 0, 0), axis='z', n=32, bevel=.0005, seg=1, rfun=None, sides_rot=0, name='lathe'):
    bm = bmesh.new()
    ax = {'z': (B(0, 0, 1), B(1, 0, 0), B(0, 1, 0)), 'x': (B(1, 0, 0), B(0, 0, 1), B(0, 1, 0)),
          'y': (B(0, 1, 0), B(1, 0, 0), B(0, 0, 1))}[axis]
    A, U, V = ax
    O = B(*at)
    rings = []
    for k, (t, r) in enumerate(profile):
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n + sides_rot
            rr = rfun(i, k, r) if rfun else r
            ring.append(bm.verts.new(O + A * t + (U * math.cos(a) + V * math.sin(a)) * rr))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    return obj(name, bm, mat, group, bevel, seg)
def cyl(at, r, length, mat, group='body', axis='z', n=28, bevel=.0006, name='cyl'):
    return lathe([(-length / 2, r), (length / 2, r)], mat, group, at, axis, n, bevel, name=name)
# 直紋滾花
def knurl(at, r, length, mat, group='body', axis='z', teeth=36, depth=.0007, bevel=0):
    h = length / 2
    return lathe([(-h, r - depth), (-h + .0008, r), (h - .0008, r), (h, r - depth)], mat, group, at, axis, teeth * 2,
                 bevel, rfun=lambda i, k, rr: rr - (depth if i % 2 and 0 < k < 3 else 0), name='knurl')

def apply_mod(o, mod):
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=mod.name)
def cut(o, *cutters):
    for c in cutters:
        m = o.modifiers.new('cut', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = c; m.solver = 'EXACT'
        apply_mod(o, m)
        bpy.data.objects.remove(c, do_unlink=True)
    return o
# 長圓孔（通風槽）：沿 z 的膠囊形，沿 x 穿透
def slot_x(z, y, length, h, mat='rec'):
    r = h / 2; pts = []
    for i in range(7): a = math.pi / 2 - math.pi * i / 6; pts.append((z + length / 2 - r + r * math.cos(a), y + r * math.sin(a)))
    for i in range(7): a = -math.pi / 2 - math.pi * i / 6; pts.append((z - length / 2 + r + r * math.cos(a), y + r * math.sin(a)))
    return prism(pts, .2, mat, bevel=0)

# 內六角螺絲：沉頭孔＋螺絲頭
def screw(x, y, z, side=1, r=.0035, group='body', mat='steel'):
    head = lathe([(-.0022, r), (.0006, r), (.0011, r * .82)], mat, group, (x, y, z), 'x', 16, .0002) if side > 0 else \
        lathe([(-.0011, r * .82), (-.0006, r), (.0022, r)], mat, group, (x, y, z), 'x', 16, .0002)
    hexc = lathe([(-.0014, r * .48), (.0014, r * .48)], mat, group, (x + side * .0011, y, z), 'x', 6, 0)
    cut(head, hexc)
    return head
# 固定銷：圓頭＋外圈
def pin(x, y, z, side=1, r=.0042, group='body'):
    lathe([(0, r * 1.45), (side * .0009, r * 1.45), (side * .0013, r * 1.25)], 'rec', group, (x, y, z), 'x', 18, .0002)
    lathe([(0, r), (side * .0019, r), (side * .0024, r * .7)], 'steel', group, (x, y, z), 'x', 16, .0003)

# 皮卡汀尼導軌（真實斷面：寬 21.2 mm、齒距 10 mm）
def rail(z0, z1, y, mat='rec', group='body', x=0, down=False, pitch=.01):
    s = -1 if down else 1
    def P(pts): return [(x + a, y + s * b) for a, b in pts]
    section(P([(-.0078, 0), (.0078, 0), (.0078, .0030), (.0100, .0052), (-.0100, .0052), (-.0078, .0030)]), z0, z1, mat, group, .0003, 1)
    n = int((z1 - z0 - .0047) / pitch) + 1
    pad = (z1 - z0 - ((n - 1) * pitch + .0047)) / 2
    for i in range(n):
        a = z0 + pad + i * pitch
        section(P([(-.0100, .0050), (.0100, .0050), (.0106, .0060), (.0106, .0068), (.0091, .0085), (-.0091, .0085), (-.0106, .0068), (-.0106, .0060)]),
                a, a + .0047, mat, group, .00045, 1)

# 兩台機器都能跑：找第一個存在的字型
def font_file(*names): return next((p for p in names if os.path.exists(p)), '')
FONT = font_file('/System/Library/Fonts/Supplemental/DIN Alternate Bold.ttf', 'C:/Windows/Fonts/bahnschrift.ttf')
FONT_ZH = font_file('/System/Library/Fonts/STHeiti Medium.ttc', 'C:/Windows/Fonts/msjhbd.ttc', 'C:/Windows/Fonts/msjh.ttc')
_font = None
# 雷射刻字：side=1 刻在左側面（朝 +X），-1 右側，0 朝上
def text(s, x, y, z, size, side=1, group='body', mat='mark', font=None):
    global _font
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.resolution_u = 2
    if _font is None and os.path.exists(FONT): _font = bpy.data.fonts.load(FONT)
    if font or _font: cu.font = font or _font
    o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o, do_unlink=True)
    for v in me.vertices:
        u, w = v.co.x, v.co.y
        if side == 0: v.co = B(x - u, y, z + w) if False else B(x + w, y, z + u)
        else: v.co = B(x, y + w, z - side * u)
    n = bpy.data.objects.new('text', me); bpy.context.scene.collection.objects.link(n)
    me.materials.append(material(mat)); n['group'] = group; n['bevel'] = 0; n['seg'] = 1
    # 文字面朝外
    bm = bmesh.new(); bm.from_mesh(me)
    want = B(side, 0, 0) if side else B(0, 1, 0)
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(want) < 0: f.normal_flip()
    bm.to_mesh(me); bm.free()
    return n

# ---------------------------------------------------------------- 收尾：倒角、合併、展 UV、烘 AO／邊緣、輸出
NO_BAKE = ('glow', 'glass', 'mark')
def finalize(glb, maps_png, size=2048, samples=24, origins=None):
    sc = bpy.context.scene
    objs = [o for o in sc.objects if o.type == 'MESH']
    for o in objs:
        bpy.context.view_layer.objects.active = o
        if o['bevel'] > 0:
            m = o.modifiers.new('bev', 'BEVEL'); m.width = o['bevel']; m.segments = o['seg']; m.limit_method = 'ANGLE'
            m.angle_limit = math.radians(34); m.harden_normals = False
            apply_mod(o, m)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
        if o.name.startswith('text'): o.data.shade_flat()
        else: bpy.ops.object.shade_auto_smooth(angle=math.radians(38))
        for mod in list(o.modifiers): apply_mod(o, mod)
        wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; wn.weight = 60
        apply_mod(o, wn)
    # 依（群組, 材質）合併
    groups = {}
    for o in objs:
        groups.setdefault((o['group'], o.data.materials[0].name), []).append(o)
    merged = []
    for (g, mname), lst in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in lst: o.select_set(True)
        bpy.context.view_layer.objects.active = lst[0]
        if len(lst) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = f'{g}__{mname}'; o['group'] = g
        for uv in list(o.data.uv_layers): o.data.uv_layers.remove(uv)
        o.data.uv_layers.new(name='UVMap')
        merged.append(o)
    baked = [o for o in merged if o.name.split('__')[1] not in NO_BAKE]
    bpy.ops.object.select_all(action='DESELECT')
    for o in baked: o.select_set(True)
    bpy.context.view_layer.objects.active = baked[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0015, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    bake(baked, maps_png, size, samples)
    for o in merged:
        if o.name.split('__')[1] in NO_BAKE:
            while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    # 群組空物件（原點＝活動軸心）
    for g in sorted({o['group'] for o in merged}):
        e = bpy.data.objects.new(g, None); sc.collection.objects.link(e)
        org = B(*(origins or {}).get(g, (0, 0, 0))); e.location = org
        for o in merged:
            if o['group'] == g:
                o.data.transform(Matrix.Translation(-org)); o.parent = e
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_apply=True, export_materials='PLACEHOLDER',
                              export_image_format='NONE', export_yup=True)
    print('TRIS', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in merged), {o.name: len(o.data.polygons) for o in merged})

def bake(objs, path, size, samples):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('METAL', 'OPTIX', 'CUDA'):
            try: prefs.compute_device_type = kind; break
            except TypeError: pass
        prefs.get_devices()
        for d in prefs.devices: d.use = d.type != 'CPU'
        sc.cycles.device = 'GPU'
    except Exception as e: print('gpu', e)
    img = bpy.data.images.new('maps', size, size, alpha=False, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color'
    mats = {o.data.materials[0].name: o.data.materials[0] for o in objs}
    for name, m in mats.items():
        m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .022; ao.samples = 24
        bev = nt.nodes.new('ShaderNodeBevel'); bev.inputs['Radius'].default_value = .0017; bev.samples = 12
        geo = nt.nodes.new('ShaderNodeNewGeometry')
        dot = nt.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
        nt.links.new(bev.outputs['Normal'], dot.inputs[0]); nt.links.new(geo.outputs['Normal'], dot.inputs[1])
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .995; mr.inputs['From Max'].default_value = .90
        nt.links.new(dot.outputs['Value'], mr.inputs['Value'])
        comb = nt.nodes.new('ShaderNodeCombineColor')
        nt.links.new(ao.outputs['AO'], comb.inputs['Red']); nt.links.new(mr.outputs['Result'], comb.inputs['Green'])
        comb.inputs['Blue'].default_value = 1 if name == 'grip' else 0
        nt.links.new(comb.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
        tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; nt.nodes.active = tx
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    sc.render.bake.margin = 6
    bpy.ops.object.bake(type='EMIT')
    img.filepath_raw = path; img.file_format = 'PNG'; img.save()
