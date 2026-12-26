# 自製大型道具：倒地販賣機、工廠機台。先用一般 Python 畫標籤，再進 Blender 建模、烘磨損：
#   python machines.py labels.png        （需要 pillow 與日文字型）
#   blender -b -P machines.py -- <dl.py 抓下來的資料夾> labels.png <輸出.glb>
#   機台上的鑽床是 Poly Haven drill_press_01（CC0），其餘自製。
import sys
try: import bpy
except ImportError: bpy = None
if not bpy:
    from PIL import Image, ImageDraw, ImageFont
    import glob
    font = next(f for f in ('C:/Windows/Fonts/BIZ-UDGothicB.ttc', 'C:/Windows/Fonts/meiryob.ttc', '/System/Library/Fonts/ヒラギノ角ゴシック W7.ttc') if glob.glob(f))
    im = Image.new('RGB', (1024, 512), (226, 220, 204)); d = ImageDraw.Draw(im); F = lambda s: ImageFont.truetype(font, s)
    d.rectangle((0, 0, 1023, 200), fill=(232, 226, 210)); d.text((512, 100), 'のみもの', font=F(150), fill=(150, 32, 24), anchor='mm')
    d.rectangle((0, 206, 1023, 300), fill=(30, 78, 96)); d.text((512, 253), 'つめた～い　110円', font=F(64), fill=(236, 240, 236), anchor='mm')
    d.rectangle((0, 306, 511, 511), fill=(196, 150, 24)); d.text((256, 380), '注意', font=F(110), fill=(20, 18, 14), anchor='mm'); d.text((256, 470), '回転部に手を触れるな', font=F(42), fill=(20, 18, 14), anchor='mm')
    d.rectangle((512, 306, 1023, 511), fill=(62, 66, 66)); d.text((768, 360), '第二機械工場', font=F(62), fill=(214, 214, 204), anchor='mm'); d.text((768, 430), '型式 KH-220　No.0417', font=F(38), fill=(214, 214, 204), anchor='mm'); d.text((768, 480), '電源 200V 50/60Hz', font=F(34), fill=(214, 214, 204), anchor='mm')
    im.save(sys.argv[1]); sys.exit()
import glob, math, random, time
import numpy as np
from mathutils import Vector, Matrix
src, labels, out = sys.argv[sys.argv.index('--') + 1:][:3]
SIZES = {'vending': 1024, 'machine': 2048}; t0 = time.time()
def log(*a): print('MACH', round(time.time() - t0, 1), *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA', 'METAL'):
    try:
        pr.compute_device_type = kind; pr.get_devices(); hit = [d for d in pr.devices if d.type == kind]
        if hit:
            for d in pr.devices: d.use = d.type == kind
            S.cycles.device = 'GPU'; break
    except Exception: pass
rnd = random.Random(4)
def only(objs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]

# ---- 材質：漆、邊角掉漆、鏽、流痕、底部積塵，全部是程式紋理
def painted(name, color, wear=.5, rough=.5, dirt=.5, metal=0, image=None, dents=.4):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; P = nt.nodes['Principled BSDF']; L = nt.links.new
    def n(t, **k):
        x = nt.nodes.new('ShaderNode' + t)
        for a, v in k.items(): setattr(x, a, v)
        return x
    def math_(op, a, b=0., c=0.):
        x = n('Math', operation=op)
        for i, v in enumerate((a, b, c)):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: L(v, x.inputs[i])
        return x.outputs[0]
    def ramp(v, a, b): x = n('MapRange', interpolation_type='SMOOTHSTEP'); L(v, x.inputs[0]); x.inputs[1].default_value = a; x.inputs[2].default_value = b; return x.outputs[0]
    def mix(f, a, b):
        x = n('Mix', data_type='RGBA'); L(f, x.inputs[0]) if not isinstance(f, (int, float)) else setattr(x.inputs[0], 'default_value', f)
        for i, v in ((6, a), (7, b)): L(v, x.inputs[i]) if hasattr(v, 'links') else setattr(x.inputs[i], 'default_value', (*v, 1))
        return x.outputs[2]
    geo = n('NewGeometry'); co = geo.outputs['Position']
    def noise(s, sc=(1, 1, 1), detail=5, off=0): mp = n('Mapping'); L(co, mp.inputs[0]); mp.inputs[3].default_value = sc; mp.inputs[1].default_value = (off,) * 3; x = n('TexNoise'); x.inputs['Scale'].default_value = s; x.inputs['Detail'].default_value = detail; L(mp.outputs[0], x.inputs[0]); return x.outputs[0]
    bev = n('Bevel', samples=8); bev.inputs[0].default_value = .009; wide = n('Bevel', samples=8); wide.inputs[0].default_value = .03; dot = n('VectorMath', operation='DOT_PRODUCT'); L(wide.outputs[0], dot.inputs[0]); L(geo.outputs['True Normal'], dot.inputs[1])
    edge = ramp(math_('SUBTRACT', 1., dot.outputs['Value']), .01, .16)
    big, mid, fine, streak = noise(2.2), noise(9, off=3), noise(46, off=7), noise(16, (1, 1, .07), off=5)
    chip = math_('ADD', math_('MULTIPLY', edge, .34), math_('ADD', math_('MULTIPLY', mid, .55), math_('MULTIPLY', fine, .45)))
    lim = .755 - wear * .14
    halo, bare = ramp(chip, lim - .07, lim - .01), ramp(chip, lim, lim + .04)
    if image:
        t = n('TexImage'); t.image = bpy.data.images.load(labels, check_existing=True); u = n('UVMap'); u.uv_map = 'UVMap'; L(u.outputs[0], t.inputs[0]); base = t.outputs[0]
    else:
        rgb = n('RGB'); rgb.outputs[0].default_value = (*color, 1); base = rgb.outputs[0]
    sep = n('SeparateXYZ'); L(co, sep.inputs[0]); up = n('SeparateXYZ'); L(geo.outputs['Normal'], up.inputs[0])
    tone = mix(ramp(big, .3, .7), [c * .78 for c in (1, 1, 1)], (1.1, 1.08, 1.04)); mul = n('Mix', data_type='RGBA', blend_type='MULTIPLY'); mul.inputs[0].default_value = 1; L(base, mul.inputs[6]); L(tone, mul.inputs[7])
    c = mix(math_('MULTIPLY', ramp(streak, .56, .74), dirt * .75), mul.outputs[2], (.055, .034, .02))
    c = mix(math_('MULTIPLY', ramp(math_('ADD', math_('MULTIPLY', sep.outputs[2], -.9), mid), -.1, .62), dirt * .7), c, (.09, .075, .055))
    c = mix(math_('MULTIPLY', ramp(up.outputs[2], .5, .95), dirt * .55), c, (.16, .14, .115))
    c = mix(math_('MULTIPLY', halo, .85), c, (.105, .046, .024))
    c = mix(bare, c, mix(fine, (.05, .028, .018), (.14, .12, .105)))
    L(c, P.inputs['Base Color'])
    r = math_('ADD', math_('ADD', rough - .12, math_('MULTIPLY', mid, .24)), math_('ADD', math_('MULTIPLY', halo, .25), math_('MULTIPLY', ramp(up.outputs[2], .5, .95), dirt * .25))); L(r, P.inputs['Roughness'])
    L(math_('ADD', metal, math_('MULTIPLY', bare, .5 * (1 - metal))), P.inputs['Metallic'])
    b = n('Bump'); b.inputs['Strength'].default_value = 1; b.inputs['Distance'].default_value = .02; L(math_('ADD', math_('MULTIPLY', big, dents), math_('MULTIPLY', math_('SUBTRACT', fine, math_('MULTIPLY', bare, 1.6)), .03)), b.inputs['Height']); L(bev.outputs[0], b.inputs['Normal']); L(b.outputs[0], P.inputs['Normal'])
    return m
parts = []
def mesh(v, f, m, uv=None):
    d = bpy.data.meshes.new('p'); d.from_pydata(v, [], f); u = d.uv_layers.new(name='UVMap')
    if uv:
        for i, l in enumerate(d.loops): u.data[i].uv = uv[l.vertex_index]
    o = bpy.data.objects.new('p', d); S.collection.objects.link(o); d.materials.append(m); parts.append(o); return o
def box(m, x0, x1, y0, y1, z0, z1, skip=''):
    v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    F = {'b': (0, 2, 3, 1), 't': (4, 5, 7, 6), 'f': (0, 1, 5, 4), 'k': (2, 6, 7, 3), 'l': (0, 4, 6, 2), 'r': (1, 3, 7, 5)}
    return mesh(v, [f for k, f in F.items() if k not in skip], m)
def cyl(m, x, y, z0, z1, r, n=10, axis='z'):
    ring = [(math.cos(i / n * 6.28318) * r, math.sin(i / n * 6.28318) * r) for i in range(n)]
    P = [(a, b, z0) for a, b in ring] + [(a, b, z1) for a, b in ring]
    v = [(x + a, y + b, c) if axis == 'z' else (c, x + a, y + b) if axis == 'x' else (x + a, -c, y + b) for a, b, c in P]
    o = mesh(v, [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m)
    for p in o.data.polygons[2:]: p.use_smooth = True
    only([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o
def sign(m, x0, x1, y, z0, z1, uv): u0, u1, v0, v1 = uv; return mesh([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], m, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])

def vending():
    red, cream, dark, steel, tag = painted('red', (.30, .028, .02), .55, .42, .55), painted('cream', (.52, .48, .4), .5, .5, .5), painted('dark', (.012, .013, .014), .3, .5, .3), painted('steel', (.32, .33, .33), .4, .38, .5, metal=.8), painted('tag', (1, 1, 1), .35, .45, .45, image=True)
    f = -.41                                                    # 門板正面；外框再凸出 4 cm
    box(red, -.45, .45, -.38, .45, .04, 2.0); box(dark, -.42, .42, -.36, .42, 0, .05)
    x0, x1, z0, z1 = -.37, .37, .84, 1.74                       # 展示窗
    for a in ((-.45, x0, f - .04, -.38, .04, 2.0), (x1, .45, f - .04, -.38, .04, 2.0), (x0, x1, f - .04, -.38, z1, 2.0), (x0, x1, f - .04, -.38, .04, z0)): box(red, *a, skip='k')
    box(dark, x0, x1, -.383, -.38, z0, z1, skip='bklrt')
    tins = [painted(f't{i}', c, .2, .35, .3, metal=.3, dents=.1) for i, c in enumerate([(.30, .03, .02), (.03, .12, .3), (.45, .42, .36), (.05, .2, .09), (.42, .2, .03), (.07, .06, .055)])]
    for r in range(3):
        z = z0 + .03 + r * .3; box(cream, x0, x1, f - .036, -.38, z - .03, z, skip='kb')
        for i in range(8):
            if rnd.random() < .2: continue
            h = .125 if r else .2; cyl(tins[(i // 2 + r * 2) % 6], x0 + .05 + i * .091, f + .002, z + .005, z + h, .031, 9)
        for i in range(8): box(steel, x0 + .025 + i * .091, x0 + .075 + i * .091, f - .043, f - .036, z - .024, z - .006, skip='k')
    sign(tag, -.37, .37, f - .042, 1.78, 1.96, (0, 1, .61, 1)); sign(tag, -.37, .12, f - .042, .73, .81, (0, 1, .415, .595))
    box(steel, .17, .36, f - .05, f - .04, .5, .81, skip='k'); box(dark, .2, .33, f - .053, f - .05, .72, .735, skip='k'); box(dark, .2, .33, f - .053, f - .05, .64, .67, skip='k'); box(dark, .24, .29, f - .055, f - .05, .53, .6, skip='k')
    box(steel, -.33, .12, f - .046, f - .04, .2, .5, skip='k'); box(dark, -.29, .08, f - .05, f - .046, .24, .46, skip='k'); box(steel, -.29, .08, f - .056, f - .05, .45, .465, skip='k')
    for i in range(7): box(dark, -.3, .3, f - .043, f - .04, .07 + i * .016, .076 + i * .016, skip='k')
    for s in (-1, 1):
        for i in range(6): box(dark, s * .45 - .002, s * .45 + .002, -.1, .3, .2 + i * .03, .212 + i * .03)
def machine():                                                   # 2.2 × 1.9 × 1.3：兩面都有門板，四面都看得到
    green, gray, dark, steel, tag = painted('green', (.075, .115, .095), .62, .5, .7), painted('gray', (.2, .2, .185), .5, .55, .7), painted('dark', (.012, .013, .014), .3, .55, .5), painted('steel', (.34, .34, .33), .3, .36, .5, metal=.85), painted('tag', (1, 1, 1), .4, .5, .5, image=True)
    X, Y, H = 1.1, .95, 1.3
    box(dark, -X + .06, X - .06, -Y + .06, Y - .06, 0, .1, skip='t'); box(green, -X + .02, X - .02, -Y + .02, Y - .02, .1, H - .09)
    box(steel, -X, X, -Y, Y, H - .09, H)
    for x in (-.62, -.31, 0, .31, .62): box(dark, x - .012, x + .012, -Y + .04, Y - .04, H - .001, H + .0015, skip='b')       # T 型槽
    for s in (-1, 1):
        y = s * (Y - .02); a = (lambda p, q: (min(p, q), max(p, q)))
        for x0, x1 in ((-1.0, -.36), (-.32, .32)):
            box(green, x0, x1, *a(y, y + s * .022), .18, 1.12); box(steel, x1 - .09, x1 - .065, *a(y + s * .022, y + s * .06), .55, .78)
        box(gray, .37, 1.0, *a(y, y + s * .035), .5, 1.12)
        for i in range(9): box(dark, .42, .95, *a(y, y + s * .004), .17 + i * .033, .185 + i * .033)
        for i in range(3):
            for j in range(2): cyl(steel if (i + j) % 2 else dark, .47 + i * .1, .62 + j * .1, y * -1 + (.035 if s < 0 else -.035) - .012, y * -1 + (.035 if s < 0 else -.035) + .012, .026, 8, 'y')
        cyl(steel, .87, .67, y * -1 + (.035 if s < 0 else -.035) - .012, y * -1 + (.035 if s < 0 else -.035) + .012, .06, 14, 'y')
    sign(tag, .41, .96, -Y - .0165, .86, 1.08, (.5, 1, 0, .4)); sign(tag, -.94, -.62, -Y - .003, .84, 1.06, (0, .5, 0, .4))
    for s in (-1, 1):
        x = s * (X - .02)
        for y0, y1 in ((-.85, -.02), (.02, .85)): box(gray, min(x, x + s * .02), max(x, x + s * .02), y0, y1, .2, 1.1)
        for z in (.3, .42): cyl(steel, -.0, z, x + s * .05 - .03, x + s * .05 + .03, .03, 8, 'x')
    # 主軸箱與鑽床
    box(gray, .25, .95, .1, .8, H, H + .34); box(steel, .3, .9, .06, .1, H + .06, H + .28); cyl(dark, .6, .45, H + .34, H + .44, .13, 14)
    old = set(S.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{src}/m/drill_press_01/*.gltf')[0]); new = [o for o in S.objects if o not in old]; me = [o for o in new if o.type == 'MESH']
    for o in me: o.data = o.data.copy()
    only(me); bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join(); d = bpy.context.view_layer.objects.active
    for o in new:
        try:
            if o != d: bpy.data.objects.remove(o)
        except ReferenceError: pass
    v = np.empty(len(d.data.vertices) * 3); d.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0003); bpy.ops.object.mode_set(mode='OBJECT')
    m = d.modifiers.new('d', 'DECIMATE'); m.ratio = 7000 / sum(len(p.vertices) - 2 for p in d.data.polygons); bpy.ops.object.modifier_apply(modifier='d')
    d.data.transform(Matrix.Translation((-.55, .1, H - .01)) @ Matrix.Translation((-(v[:, 0].min() + v[:, 0].max()) / 2, -(v[:, 1].min() + v[:, 1].max()) / 2, -v[:, 2].min())))
    d.data.uv_layers[0].name = 'UVMap'; parts.append(d)

grp = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); grp.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
final = []; S.world = bpy.data.worlds.new('w')
for name, build in (('vending', vending), ('machine', machine)):
    SIZE = SIZES[name]
    parts.clear(); build(); only(parts); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name
    for q in final: q.hide_render = True
    for l in [l for l in o.data.uv_layers if l.name != 'UVMap']: o.data.uv_layers.remove(l)
    o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = o.data.uv_layers['bake']; o.data.uv_layers['UVMap'].active_render = True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.002); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    mats = [s.material for s in o.material_slots]; tg = {}
    for m in mats: tg[m] = m.node_tree.nodes.new('ShaderNodeTexImage'); m.node_tree.nodes.active = tg[m]
    def bake(kind, nm, srgb, samples, socket=None):
        im = bpy.data.images.new(f'{name}_{nm}', SIZE, SIZE, alpha=False); im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
        for m in mats:
            nt = m.node_tree; tg[m].image = im; nt.nodes.active = tg[m]; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); u = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
            if socket:
                e = nt.nodes.get('bk') or nt.nodes.new('ShaderNodeEmission'); e.name = 'bk'; s = p.inputs[socket]
                for k in list(e.inputs[0].links): nt.links.remove(k)
                if s.links: nt.links.new(s.links[0].from_socket, e.inputs[0])
                else: e.inputs[0].default_value = tuple(s.default_value) if hasattr(s.default_value, '__len__') else (s.default_value,) * 3 + (1,)
                nt.links.new(e.outputs[0], u.inputs[0])
            else: nt.links.new(p.outputs[0], u.inputs[0])
        only([o]); S.cycles.samples = samples; bpy.ops.object.bake(type=kind, margin=5)
        px = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(px); return im, px.reshape(SIZE, SIZE, 4)
    S.world.light_settings.distance = .5
    nor, _ = bake('NORMAL', 'nor', False, 24); col, _ = bake('EMIT', 'col', True, 12, 'Base Color'); _, R = bake('EMIT', 'rough', False, 8, 'Roughness'); _, M = bake('EMIT', 'metal', False, 8, 'Metallic'); _, A = bake('AO', 'ao', False, 200)
    mr = bpy.data.images.new(name + '_orm', SIZE, SIZE, alpha=False); mr.colorspace_settings.name = 'Non-Color'
    Q = np.ones((SIZE, SIZE, 4), np.float32); Q[..., 0] = np.clip(A[..., 0], .08, 1); Q[..., 1] = np.clip(R[..., 0], .05, 1); Q[..., 2] = M[..., 0]; mr.pixels.foreach_set(Q.ravel())
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; P = nt.nodes['Principled BSDF']; m.use_backface_culling = True
    def tex(im): t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; return t
    c, r, n = tex(col), tex(mr), tex(nor); sp = nt.nodes.new('ShaderNodeSeparateColor'); nm = nt.nodes.new('ShaderNodeNormalMap'); gn = nt.nodes.new('ShaderNodeGroup'); gn.node_tree = grp
    for a, b in ((c.outputs[0], P.inputs['Base Color']), (r.outputs[0], sp.inputs[0]), (sp.outputs[0], gn.inputs[0]), (sp.outputs[1], P.inputs['Roughness']), (sp.outputs[2], P.inputs['Metallic']), (n.outputs[0], nm.inputs['Color']), (nm.outputs[0], P.inputs['Normal'])): nt.links.new(a, b)
    o.data.materials.clear(); o.data.materials.append(m); o.data.uv_layers.remove(o.data.uv_layers['UVMap']); o.data.uv_layers[0].name = 'UVMap'; final.append(o)
    log(name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris', [round(x, 2) for x in o.dimensions])
for o in final: o.hide_render = False
only(final); bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_image_format='WEBP', export_image_quality=84, export_animations=False)
final[0].location.x = -1.1; final[1].location.x = 1.0
S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .66, 1)
L = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); L.data.energy = 220; L.data.size = 1.5; L.location = (2.4, -3.4, 3.6); L.rotation_euler = (math.radians(42), 0, math.radians(28)); S.collection.objects.link(L)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; c.location = (.3, -5, 2.1); c.rotation_euler = (math.radians(77), 0, math.radians(3)); c.data.lens = 40
S.cycles.samples = 64; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = 1500, 900; S.render.filepath = out + '.png'; bpy.ops.render.render(write_still=True); log('done')
