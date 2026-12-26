# 貨架組：掃描鐵架＋掃描貨物，烘成一張共用圖集與三種擺法（rack_store／rack_tools／rack_food）
#   blender -b -P racks.py -- <dl.py 抓下來的資料夾> <輸出.glb>
#   素材（Poly Haven CC0）：見 ITEMS 的名稱，用 dev/realism/dl.py 抓 1k。有 NVIDIA 顯卡就用 OptiX 烘。
import bpy, sys, glob, math, random, time
import numpy as np
from mathutils import Vector, Matrix
src, out = sys.argv[sys.argv.index('--') + 1:][:2]
SIZE, AO = 2048, 512
# 名稱: (簡化後三角形數, 只取第幾件或 None)
ITEMS = {'worn_metal_rack': 700, 'cardboard_box_01': 100, 'plastic_container': 160, 'ammo_box': 90,
         'oil_tin': 76, 'can_rusted': 60, 'cleaner_tin_01': 50, 'multi_cleaner_5_litre': 130, 'metal_jerrycan': 200, 'medical_box': 100, 'spray_paint_bottles_02': 120, 'long_life_food': 160}
SOLID = {'metal_jerrycan', 'ammo_box', 'medical_box', 'plastic_container'}   # 多層薄殼直接簡化會破，先重建成一整塊
t0 = time.time()
def log(*a): print('RACK', round(time.time() - t0, 1), *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA', 'METAL'):
    try:
        pr.compute_device_type = kind; pr.get_devices(); hit = [d for d in pr.devices if d.type == kind]
        if hit:
            for d in pr.devices: d.use = d.type == kind
            S.cycles.device = 'GPU'; log('GPU', kind, hit[0].name); break
    except Exception: pass
def only(objs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

high, low = {}, {}
for k, (name, want) in enumerate(ITEMS.items()):
    old = set(S.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{src}/m/{name}/*.gltf')[0])
    new = [o for o in S.objects if o not in old]; me = [o for o in new if o.type == 'MESH']
    for o in me: o.data = o.data.copy()
    only(me); bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(me) > 1: bpy.ops.object.join()
    h = bpy.context.view_layer.objects.active
    for o in [o for o in S.objects if o not in old and o is not h]: bpy.data.objects.remove(o)
    v = np.empty(len(h.data.vertices) * 3); h.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); a, b = v.min(0), v.max(0)
    h.data.transform(Matrix.Translation((-(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, -a[2])))
    h.name = name + '_hi'
    l = h.copy(); l.data = h.data.copy(); S.collection.objects.link(l); l.name = name
    only([l]); l.data.materials.clear()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0004); bpy.ops.object.mode_set(mode='OBJECT')
    if name in SOLID:
        m = l.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .007; bpy.ops.object.modifier_apply(modifier='r')
        # 只留最外面那一塊
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
        bits = sorted(bpy.context.selected_objects, key=lambda q: -q.dimensions.length); l = bits[0]; l.name = name
        for q in bits[1:]: bpy.data.objects.remove(q)
        only([l])
    m = l.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, want / tris(l)); m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(42))
    while l.data.uv_layers: l.data.uv_layers.remove(l.data.uv_layers[0])
    l.data.uv_layers.new(name='UVMap')
    h.location.x = l.location.x = k * 2.5; high[name] = h; low[name] = l
    log(name, tris(h), '->', tris(l))
lows = list(low.values())
only(lows); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=.0015); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0025, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')

# ---- 高模烘到低模：顏色、粗糙度、金屬度走自發光，法線走切線空間
mat = bpy.data.materials.new('rack'); mat.use_nodes = True; N = mat.node_tree.nodes; tgt = N.new('ShaderNodeTexImage'); N.active = tgt
bakeable = []
for l in lows:
    c = l.copy(); c.data = l.data.copy(); S.collection.objects.link(c); c.data.materials.append(mat); bakeable.append(c); l.hide_render = True
only(bakeable); bpy.ops.object.join(); target = bpy.context.view_layer.objects.active
mats = {s.material for h in high.values() for s in h.material_slots if s.material}
def emit(socket):
    for m in mats:
        nt = m.node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
        e = nt.nodes.get('bk') or nt.nodes.new('ShaderNodeEmission'); e.name = 'bk'; s = p.inputs[socket]
        for k in list(e.inputs[0].links): nt.links.remove(k)
        if s.links: nt.links.new(s.links[0].from_socket, e.inputs[0])
        else: e.inputs[0].default_value = tuple(s.default_value) if hasattr(s.default_value, '__len__') else (s.default_value,) * 3 + (1,)
        nt.links.new(e.outputs[0], o.inputs[0])
def restore():
    for m in mats:
        nt = m.node_tree; nt.links.new(next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output).inputs[0])
def bake(kind, name, srgb):
    im = bpy.data.images.new(name, SIZE, SIZE, alpha=False); im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; tgt.image = im
    only([*high.values(), target], target); S.cycles.samples = 16 if kind == 'NORMAL' else 4
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.012, max_ray_distance=.03, margin=6, normal_space='TANGENT')
    px = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(px); log('bake', name); return im, px.reshape(SIZE, SIZE, 4)
nor, _ = bake('NORMAL', 'nor', False)
emit('Base Color'); col, C = bake('EMIT', 'col', True)
emit('Roughness'); _, R = bake('EMIT', 'rough', False)
emit('Metallic'); _, M = bake('EMIT', 'metal', False); restore()
g = C[..., :3].mean(-1, keepdims=True); C[..., :3] = (g + (C[..., :3] - g) * .78) * .92      # 褪色一點，免得在舊倉庫裡太鮮豔
col.pixels.foreach_set(C.ravel())
mr = bpy.data.images.new('mr', SIZE, SIZE, alpha=False); mr.colorspace_settings.name = 'Non-Color'
Q = np.ones((SIZE, SIZE, 4), np.float32); Q[..., 1] = np.clip(R[..., 0] * .9 + .12, 0, 1); Q[..., 2] = M[..., 0]; mr.pixels.foreach_set(Q.ravel())
for im, s in ((nor, 1024), (mr, 1024)): im.scale(s, s)
for o in [*high.values(), target]: bpy.data.objects.remove(o)

# ---- 擺法：每層由左到右塞滿；x 往右、-y 朝外
LV = (0, .435, .925, 1.415)
W = {n: low[n].dimensions.copy() for n in low}
PLAN = {
    'rack_store': [['plastic_container'], ['cardboard_box_01', 'cardboard_box_01'], ['oil_tin', 'oil_tin', 'cardboard_box_01'], ['cardboard_box_01', 'ammo_box', 'ammo_box']],
    'rack_tools': [['cardboard_box_01', 'metal_jerrycan'], ['metal_jerrycan', 'oil_tin', 'oil_tin', 'ammo_box'], ['multi_cleaner_5_litre', 'multi_cleaner_5_litre', 'can_rusted', 'can_rusted', 'cleaner_tin_01'], ['ammo_box', 'ammo_box', 'spray_paint_bottles_02', 'can_rusted', 'oil_tin']],
    'rack_food': [['cardboard_box_01', 'medical_box'], ['long_life_food', 'can_rusted', 'can_rusted'], ['multi_cleaner_5_litre', 'long_life_food', 'cleaner_tin_01'], ['cardboard_box_01', 'cleaner_tin_01', 'can_rusted']],
}
grp = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); grp.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
floor = bpy.data.meshes.new('f'); floor.from_pydata([(-2, -2, 0), (2, -2, 0), (2, 2, 0), (-2, 2, 0)], [], [(0, 1, 2, 3)]); fl = bpy.data.objects.new('f', floor); S.collection.objects.link(fl)
S.world = bpy.data.worlds.new('w'); final = []
for vi, (name, plan) in enumerate(PLAN.items()):
    rnd = random.Random(7 + vi); parts = []
    def put(n, x, y, z, r):
        o = low[n].copy(); o.data = low[n].data.copy(); S.collection.objects.link(o); o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(r, 4, 'Z')); o.location = (0, 0, 0); o.hide_render = False; parts.append(o)
    put('worn_metal_rack', 0, 0, 0, 0)
    for z, row in zip(LV, plan):
        turn = [math.pi / 2 if (n == 'ammo_box' and rnd.random() < .5) else 0 for n in row]; ws = [W[n].y if t else W[n].x for n, t in zip(row, turn)]
        gap = max(0, .85 - sum(ws)) / (len(row) + 1); assert sum(ws) < .93, (name, z, sum(ws)); x = -max(.85, sum(ws)) / 2 + gap
        for n, w, t in zip(row, ws, turn):
            dep = W[n].x if t else W[n].y; room = max(0, .27 - dep / 2); small = W[n].z < .27
            put(n, x + w / 2, -room * rnd.uniform(.3, 1), z, t + rnd.uniform(-.1, .1) * (1.8 if small else .5) + rnd.choice((0, math.pi)) * (n == 'cardboard_box_01'))
            if n == 'medical_box': put(n, x + w / 2 + .02, -.05, z + W[n].z, .12)
            if small and dep < .2 and room > .1: put(n, x + w / 2 + rnd.uniform(-.02, .02), room * .7, z, t + rnd.uniform(-.2, .2))   # 後排再擺一件
            x += w + gap
    only(parts); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name
    # 第二組 UV：整座架子的接觸陰影
    u = o.data.uv_layers.new(name='ao'); o.data.uv_layers.active = u
    only([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; P = nt.nodes['Principled BSDF']; m.use_backface_culling = True
    ao = bpy.data.images.new(name + '_ao', AO, AO, alpha=False); ao.colorspace_settings.name = 'Non-Color'
    def tex(im): t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; return t
    A = tex(ao); uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'ao'; nt.links.new(uvn.outputs[0], A.inputs[0]); nt.nodes.active = A
    o.data.materials.clear(); o.data.materials.append(m)
    for q in final: q.hide_render = True
    S.world.light_settings.distance = .45; S.cycles.samples = 256
    bpy.ops.object.bake(type='AO', margin=3)
    a = np.empty(AO * AO * 4, np.float32); ao.pixels.foreach_get(a); a = a.reshape(AO, AO, 4); a[..., :3] = np.clip(a[..., :3], .06, 1) ** 1.15; ao.pixels.foreach_set(a.ravel())
    c = tex(col); nt.links.new(c.outputs[0], P.inputs['Base Color'])
    r = tex(mr); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(r.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], P.inputs['Roughness']); nt.links.new(sp.outputs[2], P.inputs['Metallic'])
    n = tex(nor); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], P.inputs['Normal'])
    for q in (c, r, n): v = nt.nodes.new('ShaderNodeUVMap'); v.uv_map = 'UVMap'; nt.links.new(v.outputs[0], q.inputs[0])
    gn = nt.nodes.new('ShaderNodeGroup'); gn.node_tree = grp; se = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(A.outputs[0], se.inputs[0]); nt.links.new(se.outputs[0], gn.inputs[0])
    o.data.uv_layers['UVMap'].active_render = True; o.data.uv_layers.active = o.data.uv_layers['UVMap']; final.append(o); log(name, tris(o), 'tris')
for o in list(low.values()) + [fl]: bpy.data.objects.remove(o)
for o in final: o.hide_render = False
only(final)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_animations=False, export_yup=True)
# 檢查圖
for i, o in enumerate(final): o.location.x = (i - 1) * 1.15
S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .66, 1)
L = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); L.data.energy = 160; L.data.size = 1.5; L.location = (1.5, -3, 3.4); L.rotation_euler = (math.radians(42), 0, math.radians(24)); S.collection.objects.link(L)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; c.location = (1.6, -4.3, 1.7); c.rotation_euler = (math.radians(82), 0, math.radians(19)); c.data.lens = 40
S.cycles.samples = 64; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = 1500, 950; S.render.filepath = out + '.png'; bpy.ops.render.render(write_still=True); log('done')
