# 行道樹枝葉圖集：櫸、銀杏、樟、楓各一格。全程式建模，用 Cycles 算圖，沒有外部素材。
#   blender -b --factory-startup -P tree_atlas.py -- 輸出資料夾
import bpy, sys, math, random, os
from mathutils import Vector, Matrix, Euler
out = sys.argv[sys.argv.index('--') + 1]; os.makedirs(out, exist_ok=True)
SIZE = 1024

def clear():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)

# 葉形：外緣點 (x, y)，y 由葉柄到葉尖；厚度方向另外彎
def outline(kind):
    if kind == 'keyaki':
        L = [(0, 0), (.13, .08), (.21, .22), (.235, .38), (.2, .56), (.13, .74), (.055, .9), (0, 1.04)]
        pts = []
        for i in range(len(L) - 1):
            a, b = L[i], L[i + 1]
            pts.append(a)
            if i: pts.append(((a[0] + b[0]) / 2 + .022, (a[1] + b[1]) / 2 + .03))
        pts.append(L[-1]); return pts, .62
    if kind == 'ginkgo':
        pts = [(0, 0), (.02, .3), (.2, .52), (.44, .66), (.55, .82)]
        for i in range(1, 8):
            t = i / 8; a = .92 * (1 - t); pts.append((math.sin(a) * .68, .30 + math.cos(a) * .72 + .02 * math.sin(i * 2.6)))
        pts.append((0, .86)); return pts, .72
    if kind == 'camphor':
        return [(0, 0), (.1, .1), (.2, .28), (.225, .45), (.18, .66), (.09, .85), (.025, .97), (0, 1.08)], .72
    # 楓：五裂
    return [(0, 0), (.06, .05), (.3, -.02), (.2, .13), (.52, .3), (.27, .36), (.44, .72), (.18, .58), (.1, .72), (0, 1.02)], .56

def leaf_mesh(kind, bend, fold):
    half, scale = outline(kind); v, f = [], []
    mid = [(0, y) for _, y in half]
    for (x, y), (_, my) in zip(half, mid):
        z = -bend * y * y
        v += [(0, my, z), (x, y, z + fold * x), (-x, y, z + fold * x)]
    for i in range(len(half) - 1):
        a, b = i * 3, (i + 1) * 3
        f += [(a, a + 1, b + 1, b), (a, b, b + 2, a + 2)]
    m = bpy.data.meshes.new('leaf'); m.from_pydata([tuple(c * scale for c in p) for p in v], [], f); m.update()
    for p in m.polygons: p.use_smooth = True
    return m

def material(name, ramp, rough, trans):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear()
    o = N.new('ShaderNodeOutputMaterial'); mix = N.new('ShaderNodeMixShader'); mix.inputs[0].default_value = trans
    b = N.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .3
    t = N.new('ShaderNodeBsdfTranslucent'); info = N.new('ShaderNodeObjectInfo'); r = N.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color = (*ramp[0], 1); r.color_ramp.elements[1].color = (*ramp[-1], 1)
    for i, c in enumerate(ramp[1:-1]): r.color_ramp.elements.new((i + 1) / (len(ramp) - 1)).color = (*c, 1)
    tc = N.new('ShaderNodeTexCoord'); noise = N.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 7
    ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .34; L.new(tc.outputs['Object'], noise.inputs['Vector']); L.new(noise.outputs[0], ad.inputs[0])
    sub = N.new('ShaderNodeMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = .17; L.new(info.outputs['Random'], sub.inputs[0]); L.new(sub.outputs[0], ad.inputs[2])
    L.new(ad.outputs[0], r.inputs[0])
    for s in (b, t): L.new(r.outputs[0], s.inputs[0])
    L.new(b.outputs[0], mix.inputs[1]); L.new(t.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], o.inputs[0]); return m

def hexc(h): return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
KINDS = {
    # 十一月下旬：櫸樹黃褐轉鏽紅、銀杏鵝黃、樟樹常綠、楓暗紅。飽和度照實景壓低
    'keyaki': dict(ramp=['5f5a2c', '8a6a30', 'a06a2e', '8c4a26', '6d3520'], n=3000, size=.115, rough=.62, trans=.34),
    'ginkgo': dict(ramp=['8f8a35', 'b99b34', 'd0a93a', 'd9b74e', 'bd8f30'], n=2300, size=.112, rough=.58, trans=.38),
    'camphor': dict(ramp=['26361c', '34491f', '465a28', '5c6b32', '7a6a34'], n=2900, size=.12, rough=.36, trans=.22),
    'maple': dict(ramp=['5b2219', '7c2d1d', '963b20', 'a9502a', '8b5a2b'], n=2900, size=.105, rough=.6, trans=.36),
}

def branch(pts, r0, r1, mat):
    c = bpy.data.curves.new('b', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = 2
    s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = r0 + (r1 - r0) * i / (len(pts) - 1)
    o = bpy.data.objects.new('b', c); c.materials.append(mat); bpy.context.collection.objects.link(o)

def sprig(kind, seed):
    clear(); R = random.Random(seed); K = KINDS[kind]
    lm = material(kind, [hexc(h) for h in K['ramp']], K['rough'], K['trans']); bark = material('bark', [hexc('3a2f26'), hexc('55483a')], .9, 0)
    leaves = [leaf_mesh(kind, R.uniform(.05, .4), R.uniform(-.1, .45)) for _ in range(7)]
    for m in leaves: m.materials.append(lm)
    twigs = []
    def grow(p, d, length, r, depth):
        pts, q, dirv = [p.copy()], p.copy(), d.normalized(); steps = 6
        for i in range(steps):
            dirv = (dirv + Vector((R.gauss(0, .12), R.gauss(0, .12) + .02, R.gauss(0, .13)))).normalized(); q = q + dirv * length / steps; pts.append(q.copy())
        branch(pts, r, r * .4, bark); twigs.append((pts, depth))
        if depth < 3:
            n = [7, 5, 3][depth]
            for i in range(n):
                t = .22 + .76 * (i + R.random() * .6) / n; k = min(steps - 1, int(t * steps)); base = pts[k].lerp(pts[k + 1], t * steps - k)
                side = 1 if i % 2 else -1; a = side * R.uniform(.45, 1.05)
                nd = Matrix.Rotation(a, 3, 'Z') @ (pts[k + 1] - pts[k]).normalized(); nd.z += R.uniform(-.35, .35)
                grow(base, nd, length * R.uniform(.42, .62) * (1.1 - .35 * t), r * .52, depth + 1)
    # 三枝同出一處，把整格鋪滿；葉隙留給天空
    grow(Vector((0, -.95, 0)), Vector((R.uniform(-.1, .1), 1, 0)), 1.45, .011, 0)
    for side in (-1, 1): grow(Vector((side * .06, -.93, -.05)), Vector((side * 1.05, .92, 0)), 1.12, .009, 0)
    fine = [t for t in twigs if t[1] >= 1]; made = 0
    while made < K['n']:
        pts, depth = R.choice(fine); t = R.uniform(.12, 1) ** .7 * (len(pts) - 1.001); k = int(t); p = pts[k].lerp(pts[k + 1], t - k); d = (pts[k + 1] - pts[k]).normalized()
        cluster = 3 if kind == 'ginkgo' else 1
        for c in range(cluster):
            s = K['size'] * R.uniform(.65, 1.2); side = R.choice((-1, 1)); a = side * R.uniform(.35, 1.35)
            dd = Matrix.Rotation(a, 3, 'Z') @ d; ang = math.atan2(-dd.x, dd.y)
            o = bpy.data.objects.new('l', R.choice(leaves)); bpy.context.collection.objects.link(o)
            o.location = p + Vector((R.gauss(0, .012), R.gauss(0, .012), R.uniform(-.09, .12))); o.rotation_euler = Euler((R.gauss(-.12, .5), R.gauss(0, .55), ang)); o.scale = (s * R.choice((-1, 1)), s, s); made += 1
            # 貼著格子邊的葉子收進來，避免圖塊邊緣切出直線
            if max(abs(o.location.x), abs(o.location.y)) > .93: bpy.data.objects.remove(o)

sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .78
for i, kind in enumerate(KINDS):
    sprig(kind, 11 + i * 7)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.04; cam.location = (0, 0, 5); bpy.context.collection.objects.link(cam); sc.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 1.1; sun.data.angle = .5; sun.rotation_euler = (-.75, .25, 0); bpy.context.collection.objects.link(sun)
    sc.render.filepath = f'{out}/{kind}.png'; bpy.ops.render.render(write_still=True); print('OK', kind)
