# 地面與草叢烘焙：blender -b --factory-startup -P ground.py -- <輸出資料夾> [meadow,floor,tufts]
#   meadow 草地、floor 林床（泥土、落葉、碎石、枯枝）：5 公尺見方、上下左右可接，各出 _c 顏色、_n 法線
#   tufts 草叢圖集 4×2，底色是平均草色（遠處縮圖不會有黑邊），alpha 是輪廓
import bpy, sys, math, os
import numpy as np
A = sys.argv[sys.argv.index('--')+1:]; OUT = A[0]; ONLY = A[1].split(',') if len(A) > 1 else ['meadow', 'floor', 'tufts']
S = int(os.environ.get('SIZE', '2048')); T = 5.0
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
R = np.random.default_rng(7)

def noise(x, y, f, seed, period=T):   # 會接的平滑雜訊
    g = np.random.default_rng(seed).random((f, f)); u, v = x/period*f, y/period*f; i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = u-i, v-j; a, b = a*a*(3-2*a), b*b*(3-2*b)
    G = lambda p, q: g[p % f, q % f]; return (G(i, j)*(1-a)+G(i+1, j)*a)*(1-b)+(G(i, j+1)*(1-a)+G(i+1, j+1)*a)*b
fbm = lambda x, y, f, s: noise(x, y, f, s)*.55+noise(x, y, f*2, s+1)*.28+noise(x, y, f*4, s+2)*.17

V, F, C, NV = [], [], [], 0
def add(v, f, c):   # v (n,k,3)；f (m,3) 共用；c (n,k,3)
    global NV
    n, k = v.shape[:2]; V.append(v.reshape(-1, 3)); C.append(c.reshape(-1, 3)); F.append((np.asarray(f)[None]+np.arange(n)[:, None, None]*k+NV).reshape(-1, 3)); NV += n*k
def blades(x, y, z, h, w, lean, col, tip, seg=4, droop=1.0):
    n = len(x); a = R.random(n)*2*math.pi; dx, dy = np.cos(a), np.sin(a); t = np.linspace(0, 1, seg+1)[None]; reach = (lean*h)[:, None]*t**(1+.8*droop); up = h[:, None]*(t-.30*droop*(lean[:, None])*t**2.4)
    cx, cy = x[:, None]+dx[:, None]*reach, y[:, None]+dy[:, None]*reach; half = (w[:, None]*(1-t**2.2)*.5+.0003)
    # 葉面朝向再轉一點，才不會每根都側對鏡頭
    b = a+math.pi/2+(R.random(n)-.5)*1.2; px, py = np.cos(b)[:, None]*half, np.sin(b)[:, None]*half
    L = np.stack([cx-px, cy-py, z[:, None]+up], -1); Q = np.stack([cx+px, cy+py, z[:, None]+up], -1); v = np.concatenate([L, Q], 1)
    k = seg+1; f = [q for i in range(seg) for q in ((i, i+k, i+1), (i+1, i+k, i+k+1))]
    c = col[:, None]*(1-t[..., None])+tip[:, None]*t[..., None]; c = c*(.40+.60*t[..., None]**.7); add(v, f, np.concatenate([c, c], 1))
def plane(col):
    n = 200; g = np.linspace(-.5, T+.5, n); x, y = np.meshgrid(g, g); xf, yf = x.ravel(), y.ravel(); z = (fbm(xf % T, yf % T, 9, 40)-.5)*.10+(noise(xf % T, yf % T, 60, 44)-.5)*.018
    i = np.arange((n-1)*(n-1)).reshape(n-1, n-1); i = (np.arange(n-1)[:, None]*n+np.arange(n-1)[None]).ravel(); add(np.stack([xf, yf, z], -1)[None], np.concatenate([np.stack([i, i+1, i+n], -1), np.stack([i+1, i+n+1, i+n], -1)]), col(xf % T, yf % T)[None])
ground = lambda x, y: (fbm(x % T, y % T, 9, 40)-.5)*.10
def leaves(x, y, z, s, pal):   # 捲曲的落葉
    n = len(x); a = R.random(n)*2*math.pi; tilt = (R.random((n, 2))-.5)*.9; curl = R.random(n)*.5+.1; m = 9; q = np.linspace(0, 2*math.pi, m, endpoint=False)
    rad = np.stack([1+.28*np.cos(5*q+p)+.10*np.cos(9*q) for p in R.random(n)*6.3]); lx, ly = np.cos(q)*rad, np.sin(q)*rad*.72; lz = curl[:, None]*(lx**2)*.55+tilt[:, :1]*lx+tilt[:, 1:]*ly
    ca, sa = np.cos(a)[:, None], np.sin(a)[:, None]; v = np.stack([x[:, None]+(lx*ca-ly*sa)*s[:, None], y[:, None]+(lx*sa+ly*ca)*s[:, None], z[:, None]+.006+(lz+.12)*s[:, None]], -1)
    mid = np.stack([x, y, z+.006], -1)[:, None]; c = pal[R.integers(len(pal), size=n)]*(.55+R.random((n, 1))*.75); cc = np.repeat(c[:, None], m+1, 1); cc[:, 1:] *= .75+.4*R.random((n, m, 1)); add(np.concatenate([mid, v], 1), [(0, i+1, (i+1) % m+1) for i in range(m)], cc)
def stones(x, y, z, s):
    n = len(x); P = []; rings, seg = 5, 8
    for i in range(rings+1):
        th = math.pi*i/rings
        for j in range(seg): P.append((math.sin(th)*math.cos(2*math.pi*j/seg), math.sin(th)*math.sin(2*math.pi*j/seg), math.cos(th)*.62))
    P = np.array(P)[None]*(1+.24*(R.random((n, len(P), 1))-.5)); st = np.stack([.75+R.random(n)*.5, .75+R.random(n)*.5, np.ones(n)], -1)[:, None]; a = R.random(n)*6.3; ca, sa = np.cos(a)[:, None], np.sin(a)[:, None]; P = P*st*s[:, None, None]
    v = np.stack([x[:, None]+P[..., 0]*ca-P[..., 1]*sa, y[:, None]+P[..., 0]*sa+P[..., 1]*ca, z[:, None]+P[..., 2]+s[:, None]*.2], -1); f = [q for i in range(rings) for j in range(seg) for q in ((i*seg+j, (i+1)*seg+j, i*seg+(j+1) % seg), (i*seg+(j+1) % seg, (i+1)*seg+j, (i+1)*seg+(j+1) % seg))]
    g = .085+R.random((n, 1, 1))*.13; add(v, f, np.broadcast_to(g*np.array([1.0, .95, .86])*(.85+.3*R.random((n, 1, 3))*.5), v.shape).copy())
def twigs(n, col):
    x, y = R.random(n)*T, R.random(n)*T; blades(x, y, ground(x, y)+.01, .15+R.random(n)*.3, .008+R.random(n)*.008, np.full(n, 4.0), np.tile(col, (n, 1)), np.tile(col, (n, 1))*1.2, 3, .1)

SOIL = np.array([.135, .098, .064]); GREEN = np.array([[.080, .125, .030], [.105, .150, .038], [.062, .105, .034], [.135, .155, .050]]); DRY = np.array([[.36, .28, .135], [.29, .225, .115], [.42, .345, .19], [.23, .165, .085]])
FALL = np.array([[.23, .105, .034], [.19, .066, .028], [.27, .175, .058], [.165, .100, .048], [.125, .078, .044], [.19, .135, .072], [.105, .070, .044], [.15, .105, .062]])
def soil(x, y): k = fbm(x, y, 7, 50)[:, None]; return SOIL*(.55+k*.95)*(.8+.4*noise(x, y, 90, 53)[:, None])
def meadow():
    plane(soil); n = 150000; x, y = R.random(n)*T, R.random(n)*T; k = fbm(x, y, 5, 10); keep = R.random(n) < np.clip(.35+1.9*(k-.30), .10, 1); x, y, k = x[keep], y[keep], k[keep]; n = len(x); dry = R.random(n) < np.clip(.20+1.5*(fbm(x, y, 4, 20)-.42), .06, .85)
    col = np.where(dry[:, None], DRY[R.integers(4, size=n)], GREEN[R.integers(4, size=n)])*(.7+.6*R.random((n, 1))); h = (.05+.13*R.random(n)**1.3)*(.6+k)
    blades(x, y, ground(x, y), h, .0035+.0045*R.random(n), .5+R.random(n)*1.3, col*.75, col*1.18)
    q = 1500; x, y = R.random(q)*T, R.random(q)*T; m = noise(x, y, 6, 31) > .55; x, y = x[m], y[m]; leaves(x, y, ground(x, y)+.05, .010+.010*R.random(len(x)), GREEN*1.05)            # 小闊葉
    q = 260; x, y = R.random(q)*T, R.random(q)*T; leaves(x, y, ground(x, y)+.06, .022+.018*R.random(q), FALL); q = 120; x, y = R.random(q)*T, R.random(q)*T; stones(x, y, ground(x, y), .008+.03*R.random(q)**3)
def floor():
    plane(soil); q = 5200; x, y = R.random(q)*T, R.random(q)*T; stones(x, y, ground(x, y), .004+.034*R.random(q)**4); k = fbm(x, y, 5, 60)
    q = 9500; x, y = R.random(q)*T, R.random(q)*T; m = fbm(x, y, 4, 60) > .40+.22*R.random(q); x, y = x[m], y[m]; leaves(x, y, ground(x, y)+R.random(len(x))*.02, .013+.026*R.random(len(x)), FALL*.95); twigs(420, np.array([.13, .092, .06]))
    n = 26000; x, y = R.random(n)*T, R.random(n)*T; m = fbm(x, y, 5, 70) > .47+.12*R.random(n); x, y = x[m], y[m]; n = len(x); col = np.where(R.random((n, 1)) < .62, DRY[R.integers(4, size=n)], GREEN[R.integers(4, size=n)])*(.6+.6*R.random((n, 1))); blades(x, y, ground(x, y), .05+.10*R.random(n), .003+.004*R.random(n), .8+R.random(n)*1.4, col*.8, col*1.1)
def tuft(kind, ox):   # 一格 1×1 公尺，側拍
    r = lambda n: R.random(n)
    def put(n, hh, ww, lean, pal, spread, droop=1., seg=6):
        a, d = r(n)*6.3, r(n)**.6*spread; c = pal[R.integers(len(pal), size=n)]*(.7+.6*r(n)[:, None]); blades(ox+.5+np.cos(a)*d, np.sin(a)*d*.6, np.full(n, -.01), hh[0]+(hh[1]-hh[0])*r(n), ww[0]+(ww[1]-ww[0])*r(n), lean[0]+(lean[1]-lean[0])*r(n), c*.72, c*1.25, seg, droop)
    if kind == 0: put(260, (.25, .62), (.007, .014), (.1, .75), GREEN*1.1, .30); put(60, (.3, .66), (.006, .010), (.1, .6), DRY, .30)
    if kind == 1: put(220, (.22, .55), (.006, .012), (.15, .9), DRY, .32); put(90, (.2, .5), (.006, .012), (.1, .8), GREEN, .30)
    if kind == 2: put(330, (.14, .36), (.007, .013), (.2, 1.1), GREEN*1.15, .42); put(70, (.12, .34), (.006, .011), (.2, 1.1), DRY, .42)
    if kind == 3:   # 闊葉雜草
        put(110, (.15, .5), (.010, .016), (.2, .9), GREEN, .30); n = 420; a, d = r(n)*6.3, r(n)**.6*.34; z = .05+r(n)*.42*(1-d*1.6); leaves(ox+.5+np.cos(a)*d, np.sin(a)*d*.6, z, .022+.024*r(n), GREEN*1.15)
    if kind in (4, 5):   # 芒草：長葉、垂穗
        put(150, (.45, .86), (.007, .013), (.15, .7), (DRY*.95 if kind == 4 else GREEN*1.15), .16, 1.3, 8); n = 13; a, d = r(n)*6.3, r(n)*.10; h = .74+.18*r(n); L = .08+.22*r(n); x0, y0 = ox+.5+np.cos(a)*d, np.sin(a)*d; straw = np.tile(DRY[1], (n, 1)); dirx = np.cos(a)
        for i in range(n):
            m = 90; t = r(m); k = h[i]*(.80+.20*t); bx = x0[i]+dirx[i]*L[i]*(k/h[i])**2; q = np.array([.50, .43, .33])*(.75+.5*r(m)[:, None]); s = np.linspace(0, 1, 12); 
            blades(bx, np.full(m, y0[i]), k, .035+.05*r(m), np.full(m, .0045), .5+r(m)*.9, q, q*1.1, 3, 1.4)
            for a0, b0 in zip(s, s[1:]): add(np.array([[[x0[i]+dirx[i]*L[i]*u*u+e, y0[i], h[i]*u] for u in (a0, b0) for e in (-.0022, .0022)]]), [(0, 1, 2), (1, 3, 2)], np.tile(DRY[1]*.8, (1, 4, 1)))
    if kind == 6: put(70, (.10, .3), (.006, .010), (.3, 1.3), DRY*.8, .40); put(26, (.2, .5), (.005, .008), (.1, .5), DRY*.6, .3, .2)   # 枯而稀，雪地用
    if kind == 7: put(420, (.10, .26), (.006, .011), (.2, 1.0), np.concatenate([GREEN*1.1, DRY[:2]]), .46)

def build(name):
    global V, F, C, NV
    me = bpy.data.meshes.new(name); v, f, c = np.concatenate(V), np.concatenate(F), np.clip(np.concatenate(C), 0, 1); V, F, C, NV = [], [], [], 0
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype('f4').ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.astype('i4').ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3, dtype='i4')); me.update(calc_edges=True)
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype('f4').ravel()); me.materials.append(M); return me
M = bpy.data.materials.new('m'); M.use_nodes = True
def wire(what, side, reach):
    nt = M.node_tree; nt.nodes.clear(); L = nt.links.new; N = nt.nodes.new; em, out = N('ShaderNodeEmission'), N('ShaderNodeOutputMaterial'); L(em.outputs[0], out.inputs[0]); geo = N('ShaderNodeNewGeometry')
    if what == 'c':
        at = N('ShaderNodeAttribute'); at.attribute_name = 'Col'; ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 24; ao.inputs['Distance'].default_value = reach; r = N('ShaderNodeMapRange'); r.inputs[1].default_value = .05; r.inputs[2].default_value = .85; r.inputs[3].default_value = .22; r.inputs[4].default_value = 1.12; L(ao.outputs['AO'], r.inputs[0])
        m = N('ShaderNodeVectorMath'); m.operation = 'SCALE'; L(at.outputs['Color'], m.inputs[0]); L(r.outputs[0], m.inputs['Scale']); L(m.outputs[0], em.inputs[0])
    else:
        sp, cb = N('ShaderNodeSeparateXYZ'), N('ShaderNodeCombineXYZ'); L(geo.outputs['Normal'], sp.inputs[0])
        for i in range(3): q = N('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = .5; q.inputs[2].default_value = .5; L(sp.outputs[i], q.inputs[0]); L(q.outputs[0], cb.inputs[i])
        L(cb.outputs[0], em.inputs[0])
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.clip_end = 60
sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 0; sc.render.image_settings.file_format = 'PNG'; sc.render.dither_intensity = 0
pr = bpy.context.preferences.addons['cycles'].preferences
try:
    pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
for name in ONLY:
    made = []; R = np.random.default_rng(11)
    if name == 'tufts':
        for i in range(8): tuft(i, i % 4+(i//4)*0.0) if i < 4 else tuft(i, i % 4+6)
        o = bpy.data.objects.new(name, build(name)); sc.collection.objects.link(o); made.append(o); sc.render.resolution_x, sc.render.resolution_y = S, S//4; cam.ortho_scale = 4; sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'; co.rotation_euler = (math.pi/2, 0, 0)
        wire('c', True, .10); sc.view_settings.view_transform = 'Standard'
        for row, x in enumerate((2, 8)): co.location = (x, -20, .5); sc.render.filepath = f'{OUT}/tufts_{row}.png'; bpy.ops.render.render(write_still=True)
    else:
        globals()[name](); me = build(name); sc.render.film_transparent = False; sc.render.image_settings.color_mode = 'RGB'
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1): o = bpy.data.objects.new(name, me); o.location = (dx*T, dy*T, 0); sc.collection.objects.link(o); made.append(o)
        co.rotation_euler = (0, 0, 0); co.location = (T/2, T/2, 20); cam.ortho_scale = T; sc.render.resolution_x = sc.render.resolution_y = S
        for what in 'cn': wire(what, False, .16); sc.view_settings.view_transform = 'Standard' if what == 'c' else 'Raw'; sc.render.filepath = f'{OUT}/{name}_{what}.png'; bpy.ops.render.render(write_still=True)
    print('DONE', name, flush=True)
    for o in made: bpy.data.objects.remove(o)
