# 武器模型的 Blender 建模工具：座標一律用遊戲座標（+X＝槍的左側、+Y＝上、+Z＝槍口），建立時才換成 Blender 的 Z-up
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

def B(x, y, z): return Vector((x, -z, y))          # 遊戲 → Blender（glTF 匯出後就回到遊戲座標）
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

COLORS = {'white': (.56, .565, .545), 'navy': (.02, .04, .1), 'copper': (.72, .3, .14), 'heat': (.2, .15, .2), 'rec': (.06, .063, .067), 'steel': (.035, .036, .038), 'bright': (.45, .44, .42), 'fde': (.22, .16, .09),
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
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.resolution_u = 1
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

# ---------------------------------------------------------------- 表面：磨亮的稜角、刮痕、油泥、手汗，全部烘進貼圖
#   底色、粗糙、金屬、磨損後露出的顏色、磨損量、顆粒凹凸（公尺）、刮痕量
SURF = {
    'rec':    ((.092, .094, .099), .37, 1.0, (.62, .61, .59), .95, .000014, .75),   # 硬陽極鋁
    'steel':  ((.125, .126, .131), .30, 1.0, (.56, .55, .53), .80, .000006, .50),   # 磷化鋼
    'bright': ((.52, .51, .49), .24, 1.0, (.70, .69, .67), .30, .000004, .60),
    'fde':    ((.205, .150, .088), .52, 0.0, (.55, .54, .52), .90, .000014, .65),   # 沙色陶瓷烤漆
    'poly':   ((.022, .022, .023), .50, 0.0, (.060, .060, .060), .35, .000030, .35),
    'rubber': ((.013, .013, .013), .80, 0.0, (.035, .035, .035), .20, .000030, .10),
    'grip':   ((.150, .112, .068), .62, 0.0, (.210, .165, .110), .30, .000110, .15),
    'red':    ((.330, .018, .014), .38, 0.0, (.50, .49, .47), .50, .000008, .30),
    'brass':  ((.62, .42, .16), .27, 1.0, (.80, .60, .28), .30, .000004, .40),
    'white':  ((.560, .565, .545), .40, 0.0, (.30, .30, .30), .70, .000010, .45),   # 機甲白漆
    'navy':   ((.022, .040, .105), .38, 0.0, (.46, .46, .45), .75, .000010, .50),
    'copper': ((.72, .30, .14), .26, 1.0, (.90, .52, .32), .30, .000004, .30),
    'heat':   ((.20, .20, .205), .27, 1.0, (.60, .58, .55), .40, .000005, .45),     # 燒過的鋼，顏色沿槍口漸變
}
HEAT = [0., 1.]     # 燒色從哪裡到哪裡（沿槍管的公尺數，槍口方向為正）
def surface(m, name):
    base, rough, metal, bare, wear, grain, scratch = SURF[name]
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    def N(t, **k):
        n = nt.nodes.new('ShaderNode' + t)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def sock(v, inp):
        if hasattr(v, 'is_output'): L(v, inp)
        else: inp.default_value = v
    def M(op, a, b=0., c=0.):
        n = N('Math', operation=op); n.use_clamp = op in ('ADD', 'SUBTRACT', 'MULTIPLY')
        for v, q in zip((a, b, c), n.inputs): sock(v, q)
        return n.outputs[0]
    def ramp(v, a, b, lo=0., hi=1.):
        n = N('MapRange', interpolation_type='SMOOTHSTEP')
        for q, x in zip(('Value', 'From Min', 'From Max', 'To Min', 'To Max'), (v, a, b, lo, hi)): sock(x, n.inputs[q])
        return n.outputs['Result']
    def mixc(f, a, b):
        n = N('Mix', data_type='RGBA'); sock(f, n.inputs[0]); sock(a if hasattr(a, 'is_output') else (*a, 1), n.inputs[6]); sock(b if hasattr(b, 'is_output') else (*b, 1), n.inputs[7]); return n.outputs[2]
    co = N('TexCoord').outputs['Object']
    def noise(scale, detail=3., rot=(0, 0, 0), sc=(1, 1, 1), dist=0.):
        mp = N('Mapping'); L(co, mp.inputs[0]); mp.inputs['Rotation'].default_value = rot; mp.inputs['Scale'].default_value = sc
        n = N('TexNoise'); L(mp.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Distortion'].default_value = dist
        return n.outputs[0]
    geo = N('NewGeometry')
    def edge(radius, a, b):   # 圓角法線與面法線差多少＝離稜角多近
        bv = N('Bevel', samples=12); bv.inputs[0].default_value = radius
        d = N('VectorMath', operation='DOT_PRODUCT'); L(bv.outputs[0], d.inputs[0]); L(geo.outputs['Normal'], d.inputs[1])
        return ramp(d.outputs['Value'], a, b), bv.outputs[0]
    sharp, bevn = edge(.0011, .992, .90); soft, _ = edge(.0045, .998, .90)
    def cavity(dist):
        ao = N('AmbientOcclusion', samples=16); ao.inputs['Distance'].default_value = dist; return ao.outputs['AO']
    deep = ramp(cavity(.010), .85, .30); wide = ramp(cavity(.035), .9, .25)
    blotch, mid, fine = noise(26, 4), noise(95, 5, dist=.4), noise(520, 4)
    # 稜角：只有手和槍套會磨到的地方才露底，邊緣咬成不規則
    patch = ramp(blotch, .40, .66)
    chip = M('MULTIPLY', sharp, ramp(M('ADD', M('MULTIPLY', mid, .55), M('MULTIPLY', fine, .45)), .62 - wear * .24, .70 - wear * .16))
    chip = M('MULTIPLY', chip, M('ADD', M('MULTIPLY', patch, .75), .25))
    # 刮痕：四個方向的細長雜訊取最尖的峰
    sc = 0.
    for k, (rot, sx) in enumerate((((.3, .1, .2), (40, 1400, 1400)), ((1.2, .5, 1.1), (55, 1700, 1700)), ((.1, 1.0, 2.0), (70, 1500, 1500)), ((.05, .02, .03), (1500, 1500, 34)))):
        line = ramp(noise(1., 1., rot, sx), .735, .80); sc = M('ADD', sc, M('MULTIPLY', line, ramp(noise(34 + k * 13, 2, (k, k, 0)), .53, .68)))
    sc = M('MULTIPLY', sc, scratch)
    bareK = M('MULTIPLY', M('ADD', chip, M('MULTIPLY', sc, .55)), M('SUBTRACT', 1., M('MULTIPLY', deep, .9)))
    # 底色：大片深淺、手摸亮的地方、縫裡的油泥和灰
    c = mixc(ramp(blotch, .3, .7), tuple(x * .80 for x in base), tuple(min(1, x * 1.16) for x in base))
    if name == 'heat':
        sp = N('SeparateXYZ'); L(co, sp.inputs[0]); along = M('ADD', ramp(sp.outputs[1], -HEAT[1], -HEAT[0], 1., 0.), M('MULTIPLY', M('SUBTRACT', blotch, .5), .22))
        for a, b, t in ((.10, .34, (.36, .23, .10)), (.36, .56, (.24, .10, .17)), (.58, .80, (.07, .13, .30)), (.84, 1., (.17, .21, .25))): c = mixc(ramp(along, a, b), c, t)
    c = mixc(M('MULTIPLY', soft, .28), c, tuple(min(1, x * 1.7 + .01) for x in base))
    c = mixc(bareK, c, bare)
    dirt = M('MULTIPLY', M('ADD', deep, M('MULTIPLY', wide, .35)), ramp(mid, .30, .62))
    c = mixc(M('MULTIPLY', dirt, .72), c, (.020, .016, .011))
    dust = M('MULTIPLY', ramp(wide, .15, .8), ramp(noise(60, 5), .52, .72)); c = mixc(M('MULTIPLY', dust, .16), c, (.20, .165, .12))
    # 粗糙度：手汗油漬一片片發亮，刮痕和裸金屬更亮，油泥最霧
    r = M('ADD', rough, M('MULTIPLY', M('SUBTRACT', mid, .5), .0))
    smear = noise(48, 6, (.4, .2, .9), (1, 1, .35), 1.2)
    r = M('ADD', rough - .13, M('MULTIPLY', ramp(smear, .30, .72), .24)); r = M('SUBTRACT', r, M('MULTIPLY', soft, .07))
    r = M('ADD', M('MULTIPLY', r, M('SUBTRACT', 1., bareK)), M('MULTIPLY', bareK, .27)); r = M('ADD', r, M('MULTIPLY', dirt, .30))
    mt = metal
    if metal < .5 and bare[0] > .3: mt = ramp(bareK, .35, .6)
    if metal > .5: mt = M('SUBTRACT', 1., M('MULTIPLY', dirt, .8))
    # 凹凸：噴砂顆粒、車刀紋、掉漆的台階
    h = M('MULTIPLY', noise(1500 if name != 'grip' else 620, 2), 1.)
    if name == 'alu': h = M('ADD', M('MULTIPLY', h, .3), M('MULTIPLY', noise(1., 1, (0, 0, .09), (1900, 26, 1900)), .7))   # 銑刀走過的直紋
    if name == 'tape': h = M('ADD', M('MULTIPLY', noise(1., 1, (0, 0, 0), (60, 3200, 60)), .5), M('MULTIPLY', noise(1., 1, (0, 0, 0), (3000, 60, 3000)), .5))   # 布紋
    if name in ('steel', 'bright', 'brass', 'blued'): h = M('ADD', M('MULTIPLY', h, .4), M('MULTIPLY', noise(1., 1, (0, 0, 0), (8, 2600, 8)), .6))   # Blender 的 Y＝槍管方向：一圈圈車削紋
    b1 = N('Bump'); b1.inputs['Strength'].default_value = 1.; b1.inputs['Distance'].default_value = grain * 6; L(h, b1.inputs['Height']); L(bevn, b1.inputs['Normal'])
    b2 = N('Bump', invert=True); b2.inputs['Strength'].default_value = 1.; b2.inputs['Distance'].default_value = .00007; L(bareK, b2.inputs['Height']); L(b1.outputs[0], b2.inputs['Normal'])
    p = N('BsdfPrincipled'); o = N('OutputMaterial'); L(p.outputs[0], o.inputs[0])
    sock(c, p.inputs['Base Color']); sock(r, p.inputs['Roughness']); sock(mt, p.inputs['Metallic']); L(b2.outputs[0], p.inputs['Normal'])

# ---------------------------------------------------------------- 收尾：倒角、合併、展 UV、烘焙、輸出
NO_BAKE = ('glow', 'glass', 'mark')
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
def gpu():
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('METAL', 'OPTIX', 'CUDA'):
        try: prefs.compute_device_type = kind; break
        except TypeError: pass
    prefs.get_devices()
    for d in prefs.devices: d.use = d.type != 'CPU'
    sc.cycles.device = 'GPU'
def finalize(glb, size=2048, origins=None, quality=88):
    sc = bpy.context.scene
    objs = [o for o in sc.objects if o.type == 'MESH']
    for o in objs:
        bpy.context.view_layer.objects.active = o
        if o['bevel'] > 0:
            m = o.modifiers.new('bev', 'BEVEL'); m.width = o['bevel']; m.segments = o['seg']; m.limit_method = 'ANGLE'
            m.angle_limit = math.radians(34); m.harden_normals = False
            apply_mod(o, m)
        select([o])
        if o.name.startswith('text'): o.data.shade_flat()
        else: bpy.ops.object.shade_auto_smooth(angle=math.radians(38))
        for mod in list(o.modifiers): apply_mod(o, mod)
        wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; wn.weight = 60
        apply_mod(o, wn)
    # 要烘焙的每個群組合成一個網格（多材質槽）；發光、玻璃、刻字各自一個
    groups = {}
    for o in objs:
        mn = o.data.materials[0].name
        groups.setdefault((o['group'], mn if mn in NO_BAKE else 'baked'), []).append(o)
    merged = []
    for (g, mname), lst in groups.items():
        select(lst)
        if len(lst) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active; o.name = o.data.name = f'{g}__{mname}'; o['group'] = g
        for uv in list(o.data.uv_layers): o.data.uv_layers.remove(uv)
        o.data.uv_layers.new(name='UVMap'); merged.append(o)
    baked = [o for o in merged if o.name.endswith('__baked')]
    select(baked)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=4.5 / size, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for m in {s.material for o in baked for s in o.material_slots}: surface(m, m.name)
    final = bake(baked, size)
    for o in baked: o.data.materials.clear(); o.data.materials.append(final)
    for o in merged:
        if o not in baked:
            while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    print('TRIS', sum(map(tris, merged)), {o.name: tris(o) for o in merged})
    # 群組空物件（原點＝活動軸心）
    for g in sorted({o['group'] for o in merged}):
        e = bpy.data.objects.new(g, None); sc.collection.objects.link(e)
        org = B(*(origins or {}).get(g, (0, 0, 0))); e.location = org
        for o in merged:
            if o['group'] == g: o.data.transform(Matrix.Translation(-org)); o.parent = e
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_apply=True, export_image_format='WEBP', export_image_quality=quality, export_yup=True, export_animations=False)

def bake(objs, size):
    import numpy as np
    gpu(); sc = bpy.context.scene; mats = list({s.material for o in objs for s in o.material_slots}); tg = {}
    sc.render.bake.margin = 4; sc.world = sc.world or bpy.data.worlds.new('w')
    for m in mats: tg[m] = m.node_tree.nodes.new('ShaderNodeTexImage')
    def run(kind, name, srgb, samples, socket=None):
        im = bpy.data.images.new(name, size, size, alpha=False); im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
        for m in mats:
            nt = m.node_tree; tg[m].image = im; nt.nodes.active = tg[m]
            p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); u = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
            if socket:
                e = nt.nodes.get('bk') or nt.nodes.new('ShaderNodeEmission'); e.name = 'bk'; s = p.inputs[socket]
                for k in list(e.inputs[0].links): nt.links.remove(k)
                if s.links: nt.links.new(s.links[0].from_socket, e.inputs[0])
                else: e.inputs[0].default_value = (s.default_value,) * 3 + (1,)
                nt.links.new(e.outputs[0], u.inputs[0])
            else: nt.links.new(p.outputs[0], u.inputs[0])
        select(objs); sc.cycles.samples = samples; bpy.ops.object.bake(type=kind)
        px = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(px); return im, px.reshape(size, size, 4)
    nor, _ = run('NORMAL', 'nor', False, 24); col, _ = run('EMIT', 'col', True, 20, 'Base Color')
    _, R = run('EMIT', 'r', False, 16, 'Roughness'); _, Mt = run('EMIT', 'm', False, 16, 'Metallic')
    sc.world.light_settings.distance = .05; _, A = run('AO', 'a', False, 96)
    Q = np.ones((size, size, 4), np.float32); Q[..., 0] = np.clip(A[..., 0], .06, 1); Q[..., 1] = np.clip(R[..., 0], .08, 1); Q[..., 2] = np.clip(Mt[..., 0], 0, 1)
    orm = bpy.data.images.new('orm', size, size, alpha=False); orm.colorspace_settings.name = 'Non-Color'; orm.pixels.foreach_set(Q.ravel())
    grp = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); grp.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    m = bpy.data.materials.new('baked'); m.use_nodes = True; nt = m.node_tree; P = nt.nodes['Principled BSDF']; m.use_backface_culling = True
    def tex(im): t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; return t
    c, r, n = tex(col), tex(orm), tex(nor); sp = nt.nodes.new('ShaderNodeSeparateColor'); nm = nt.nodes.new('ShaderNodeNormalMap'); gn = nt.nodes.new('ShaderNodeGroup'); gn.node_tree = grp
    for a, b in ((c.outputs[0], P.inputs['Base Color']), (r.outputs[0], sp.inputs[0]), (sp.outputs[0], gn.inputs[0]), (sp.outputs[1], P.inputs['Roughness']), (sp.outputs[2], P.inputs['Metallic']), (n.outputs[0], nm.inputs['Color']), (nm.outputs[0], P.inputs['Normal'])): nt.links.new(a, b)
    return m

# 檢查圖：攝影棚燈光，第一人稱會看到的角度和側面特寫各一張
def preview(path, eye, at, eye2, at2, lens=48):
    sc = bpy.context.scene; gpu(); w = sc.world; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.32, .36, .42, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    for n, col, met, em in (('mark', (.55, .55, .52), 0, 0), ('glow', (.1, .7, 1), 0, 6), ('glass', (.01, .02, .03), .4, 0)):
        m = bpy.data.materials.get(n)
        if m:
            m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = .5 if n == 'mark' else .06; p.inputs['Metallic'].default_value = met
            p.inputs['Emission Color'].default_value = (*col, 1); p.inputs['Emission Strength'].default_value = em
    for loc, size, e in (((.9, -.3, 1.0), .5, 22), ((-1.0, -.9, .5), .25, 12), ((.2, .6, .9), 1.2, 9)):
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.energy = e; l.data.size = size; l.location = loc; l.rotation_euler = (Vector((0, -.5, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(l)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.clip_start = .01; c.data.lens = lens
    sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 1500, 850; sc.view_settings.view_transform = 'AgX'
    for i, (e, a) in enumerate(((eye, at), (eye2, at2))):
        e, a = B(*e), B(*a); c.location = e; c.rotation_euler = (a - e).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{path}_{i}.png'; bpy.ops.render.render(write_still=True)
