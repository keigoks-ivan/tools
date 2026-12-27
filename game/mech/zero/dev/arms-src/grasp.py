# 手怎麼握：把手擺到槍上，手指一節一節收到碰到槍為止，角度寫成 zero/grips.mjs 的資料。
#   blender -b --factory-startup -P grasp.py -- arms.glb 輸出資料夾 [只做哪幾個,...]      （PREVIEW=0 只算不拍）
#   槍座標：+X＝槍的左側、+Y＝上、+Z＝槍口。手座標：手指 −Z、手背 +Y、拇指 −X（左手是鏡像，所以在鏡像後的槍座標裡算）
import bpy, sys, os, json, math
from mathutils import Vector as V, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); MODELS = os.path.join(HERE, '../../assets/models')
A = sys.argv[sys.argv.index('--') + 1:]; ARMS, OUT = A[0], A[1]; ONLY = A[2].split(',') if len(A) > 2 else None
sys.path.insert(0, HERE); import arms as M
def B(v): return V((v.x, -v.z, v.y))
def Gm(v): return V((v.x, v.z, -v.y))
R = {k: M.DIG[k][4] for k in M.DIG}; R['T'] = (18, 13.5, 12.0, 9.5)
J = {k: [p * .001 for p in P] for k, P in M.J.items()}
PAD = V((.72, -.69, 0)).normalized()
def axis(k, i):   # 每節的彎曲軸（手座標，靜止姿勢）
    if k == 'T': return (J['T'][i + 1] - J['T'][i]).normalized().cross(PAD).normalized()
    y = math.radians(M.DIG[k][2]); return -V((math.cos(y), 0, math.sin(y)))
SIDE = {k: (PAD if k == 'T' else V((0, 1, 0))) for k in J}   # 外張軸
def fk(k, ang):   # ang＝[彎1,彎2,彎3,外張]（度，相對靜止）→ 四個點
    q = Quaternion(SIDE[k], math.radians(ang[3])) @ Quaternion(axis(k, 0), math.radians(ang[0])); P = J[k]; out = [P[0].copy()]; Q = [q]
    for i in range(3):
        out.append(out[-1] + q @ (P[i + 1] - P[i]))
        if i < 2: q = q @ Quaternion(axis(k, i + 1), math.radians(ang[i + 1])); Q.append(q)
    return out, Q
class Gun:
    def __init__(self, kind, mirror, hide=()):
        bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, f'gun_{kind}.glb')); vs, fs = [], []; self.objs = [o for o in bpy.context.selected_objects]
        for o in self.objs:
            if o.type != 'MESH' or any(h in o.name for h in ('glow', 'mark') + tuple(hide)): continue
            n = len(vs); vs += [Gm(o.matrix_world @ v.co) for v in o.data.vertices]; fs += [[n + i for i in p.vertices] for p in o.data.polygons]
        if mirror: vs = [V((-v.x, v.y, v.z)) for v in vs]; fs = [f[::-1] for f in fs]
        self.caps = []
        self.t = BVHTree.FromPolygons(vs, fs)
    def gap(self, p):   # 點到槍面的帶號距離（裡面是負的）
        h, n, i, d = self.t.find_nearest(p); 
        if h is None: return 9
        d = d if (p - h).dot(n) >= 0 else -d
        for a, b, ra, rb in self.caps: u = b - a; t = max(0, min(1, (p - a).dot(u) / u.length_squared)); d = min(d, (p - a - u * t).length - ra - (rb - ra) * t)
        return d
    def hand(self, T, pose, flip):   # 另一隻手也算障礙（雙手握手槍）
        m = lambda v: V((-v.x, v.y, v.z)) if flip else v
        for k, a in pose.items():
            P, _ = fk(k, a); self.caps += [(m(T @ P[i]), m(T @ P[i + 1]), R[k][i] * .00088, R[k][i + 1] * .00088) for i in range(3)]
        for x in (-22, -6, 10, 26): self.caps.append((m(T @ V((x * .001, -.002, -.030))), m(T @ V((x * .001, 0, -.078))), .015, .013))
def close(gun, T, k, start, order=(0, 1, 2), limit=(92, 100, 75), squeeze=.0012, fixed=()):
    a = list(start)
    def hit(ang, lo):
        P, _ = fk(k, ang)
        for i in range(lo, 3):
            for s in ((.35, .7, 1.) if i < 2 else (.4, .8, 1.)):
                r = (R[k][i] + (R[k][i + 1] - R[k][i]) * s) * .001 * (.86 if i == 2 else .92)
                if gun.gap(T @ P[i].lerp(P[i + 1], s)) < r - squeeze: return True
        return False
    for i in order:
        if i in fixed: continue
        while a[i] < limit[i] and not hit([*a[:i], a[i] + 2, *a[i + 1:]], i): a[i] += 2
    return [round(x, 1) for x in a]
def place(right, pos, fwd, back):   # 手腕位置、手指方向、手背方向（槍座標）
    f, b = V(fwd).normalized(), V(back); b = (b - f * b.dot(f)).normalized()
    if not right: f.x *= -1; b.x *= -1; pos = (-pos[0], *pos[1:])
    x = b.cross(-f); m = Matrix((( x.x, b.x, -f.x, pos[0]), (x.y, b.y, -f.y, pos[1]), (x.z, b.z, -f.z, pos[2]), (0, 0, 0, 1))); return m
# 每種握法：槍、哪隻手、手腕、手指方向、手背方向、各指起始角、扳機指目標、不算碰撞的零件
exec(open(os.path.join(HERE, 'grips.py'), encoding='utf-8').read())
def aim(k, T, target, a):   # 指腹去碰一個點（扣扳機）：小步試角度
    inv = T.inverted() @ V(target); best = None
    for s in (8, 3, 1):
        c = best[1] if best else list(a)
        for i in range(-5, 6):
            for j in range(-5, 6):
                for h in (-2, -1, 0, 1, 2):
                    b = [c[0] + i * s, max(-25, c[1] + j * s), 0, max(-20, min(20, c[3] + h * s * .6))]; b[2] = max(-15, b[1] * .45); P, Q = fk(k, b); d = (P[2].lerp(P[3], .62) - inv).length + .00002 * abs(b[0] - a[0])
                    if best is None or d < best[0]: best = (d, b)
    return [round(x, 1) for x in best[1]]
def wrap(gun, T, k, prev=None, bias=(0, 0), free=()):   # 一根手指：三節都貼著、不穿進去，末節跟著中節彎，也別跟旁邊那根差太多
    import random; rnd = random.Random(ord(k))
    def cost(a):
        P, Q = fk(k, a); c = .015 * abs(a[2] - .6 * a[1]) + .03 * abs(a[3])
        for i in range(3):
            for s in (.3, .65, 1.):
                r = (R[k][i] + (R[k][i + 1] - R[k][i]) * s) * .001 * (.84 if i == 2 else .92); g = (gun.gap(T @ P[i].lerp(P[i + 1], s)) - r) * 1000
                c += min(g, 26) * (.12, .35, .55)[i] if g > 0 else max(0, -g - .9) * 2.2
        if prev: c += .03 * abs(a[0] - prev[0]) + .02 * abs(a[1] - prev[1])
        return c
    best = None
    for m in range(-14, 82, 8):
        for p in range(-24, 86, 10):
            a = [m, p, max(-14, .6 * p), 0]; c = cost(a)
            if best is None or c < best[0]: best = (c, a)
    w = 9
    for i in range(260):
        a = [max(l, min(h, x + rnd.gauss(0, w * e))) for x, l, h, e in zip(best[1], (-16, -28, -16, -6), (84, 88, 62, 6), (1, 1, 1, .3))]; c = cost(a)
        if c < best[0]: best = (c, a)
        w = max(.6, w * .985)
    return [round(x, 1) for x in best[1]]
def oppose(gun, T, target, seed=1):   # 拇指：指腹到指定的位置，整根不穿進槍裡
    import random; rnd = random.Random(seed); inv = T.inverted() @ V(target)
    def cost(a):
        P, Q = fk('T', a); c = (P[2].lerp(P[3], .8) - inv).length * 1000 + .02 * abs(a[0]) + .05 * abs(a[1]) + .09 * max(0, a[2] - 12) + .05 * max(0, abs(a[3]) - 18)
        for i in range(3):
            for s in (.25, .5, .75, 1.):
                r = (R['T'][i] + (R['T'][i + 1] - R['T'][i]) * s) * .001 * (.6 if i == 0 else .92); g = gun.gap(T @ P[i].lerp(P[i + 1], s)) - r; c += max(0, -g - .001) * (1200 if i else 300)
        return c
    best = None
    for _ in range(500):
        a = [rnd.uniform(-25, 55), rnd.uniform(-12, 55), rnd.uniform(-15, 60), rnd.uniform(-35, 35)]; c = cost(a)
        if best is None or c < best[0]: best = (c, a)
    w = 14
    for i in range(700):
        a = [max(l, min(h, x + rnd.gauss(0, w))) for x, l, h in zip(best[1], (-30, -14, -18, -38), (58, 58, 65, 38))]; c = cost(a)
        if c < best[0]: best = (c, a)
        w = max(.7, w * .993)
    print('  thumb', round(best[0], 1)); return [round(x, 1) for x in best[1]]
def main():
    os.makedirs(OUT, exist_ok=True); data = {}; f = os.path.join(OUT, 'grips.json')
    if os.path.exists(f): data = json.load(open(f))
    for name, g in GRIPS.items():
        if ONLY and name not in ONLY: continue
        bpy.ops.wm.read_factory_settings(use_empty=True); right = g['hand'] == 'R'; gun = Gun(g['gun'], not right, g.get('ignore', ())); T = place(right, g['at'], g['fwd'], g['back']); pose = {}
        if 'over' in g: o = GRIPS[g['over']]; gun.hand(place(o['hand'] == 'R', o['at'], o['fwd'], o['back']), data[g['over']]['f'], (o['hand'] == 'R') != right)
        for k in 'IMRPT':
            s = g.get('start', {}).get(k, (-16, -28, -18, 0) if k != 'T' else (-10, -8, -8, 0))
            if g.get('open'): pose[k] = list(s); continue
            if k == 'I' and 'trigger' in g: tgt = g['trigger'] if right else (-g['trigger'][0], *g['trigger'][1:]); pose[k] = aim(k, T, tgt, s); continue
            if k == 'T' and 'thumb' in g: tgt = g['thumb'] if right else (-g['thumb'][0], *g['thumb'][1:]); pose[k] = oppose(gun, T, tgt); continue
            if k in g.get('hold', {}): pose[k] = list(g['hold'][k]); continue
            pose[k] = close(gun, T, k, s, limit=(45, 55, 60)) if k == 'T' else wrap(gun, T, k, prev=pose.get({'R': 'M', 'P': 'R', 'M': None if 'trigger' in g else 'I'}.get(k)))
        palm = min(gun.gap(T @ V(p)) * 1000 for p in ((0, 0, -.03), (0, 0, -.06), (.02, 0, -.05), (-.02, -.004, -.05)))
        q = T.to_quaternion(); data[name] = {'hand': g['hand'], 'p': [round(x, 5) for x in T.translation], 'q': [round(x, 5) for x in (q.x, q.y, q.z, q.w)], 'f': pose}
        print('GRIP', name, 'palm', round(palm, 1), pose)
        if os.environ.get('PREVIEW') != '0': preview(name, g, gun, T, pose, right)
    json.dump(data, open(f, 'w'), indent=0)
def preview(name, g, gun, T, pose, right):
    sc = bpy.context.scene
    if not right:
        for o in gun.objs:
            if o.parent is None: o.matrix_world = Matrix.Diagonal((-1, 1, 1, 1)) @ o.matrix_world
    for o in gun.objs:
        for s in getattr(o, 'material_slots', []): s.material.diffuse_color = (.10, .11, .13, 1)
    bpy.ops.import_scene.gltf(filepath=ARMS); rig = next(o for o in bpy.context.selected_objects if o.type == 'ARMATURE'); C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    for o in bpy.context.selected_objects:
        for s in getattr(o, 'material_slots', []): s.material.diffuse_color = (.55, .42, .28, 1)
    rig.matrix_world = C @ T @ C.inverted() @ rig.matrix_world; bpy.context.view_layer.update()
    for k, a in pose.items():
        for i in range(3):
            pb = rig.pose.bones[f'{k}{i + 1}']; q = Quaternion(axis(k, i), math.radians(a[i]))
            if i == 0: q = Quaternion(SIDE[k], math.radians(a[3])) @ q
            ax, an = q.to_axis_angle(); pb.rotation_mode = 'QUATERNION'; L = (rig.matrix_world.to_3x3() @ pb.bone.matrix_local.to_3x3()).normalized(); Rw = (C @ T).to_3x3()
            # 骨頭座標 ← 手座標
            H = L.inverted() @ Rw; pb.rotation_quaternion = Quaternion(H @ ax, an)
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'; sc.display.shading.show_cavity = True; sc.display.shading.show_shadows = True
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.clip_start = .01; c.data.lens = 50; sc.render.resolution_x, sc.render.resolution_y = 640, 480
    o = T @ V((0, 0, -.07)); s = 1 if right else -1
    for i, d in enumerate(((0, .10, -.36), (-.36, .06, -.02), (.36, .06, 0), (.10, -.30, .16))):
        e = o + V((d[0], d[1], d[2])); c.location = B(e); c.rotation_euler = (B(o) - B(e)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/{name}_{i}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__': main()
