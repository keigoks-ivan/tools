# 大樓立面烘焙：blender -b --factory-startup -P facades.py -- <輸出資料夾> [只烘哪幾種]
# 每種立面先建成有深度的模型（陽台、窗框、窗簾、冷氣、水管），再用正交相機拍成可以無縫重複的三張圖：
#   <名>_c 顏色（sRGB）、<名>_n 法線、<名>_r（R 遮蔽、G 粗糙度；窗戶低於 .2，遊戲用它辨認玻璃）
import bpy, sys, math, random, os
A = sys.argv[sys.argv.index('--')+1:]; OUT = A[0]; ONLY = A[1].split(',') if len(A) > 1 else None
S = int(os.environ.get('SIZE', '1024'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------------------------------------------------------------- 材質：一個材質記住顏色、粗糙度與紋理種類；三次拍攝各接不同輸出
MATS = {}
def mat(name, col, rough=.8, kind='plain', col2=None):
    if name in MATS: return MATS[name]['m']
    m = bpy.data.materials.new(name); m.use_nodes = True; MATS[name] = dict(m=m, col=col, rough=rough, kind=kind, col2=col2); return m
def wire(info, what):
    m = info['m']; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new; out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); L(em.outputs[0], out.inputs[0]); geo = nt.nodes.new('ShaderNodeNewGeometry'); kind = info['kind']
    def noise(scale, detail=4, vec=None, stretch=(1, 1, 1)):
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L(vec or geo.outputs['Position'], mp.inputs[0]); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L(mp.outputs[0], n.inputs['Vector']); return n.outputs[0]
    def ramp(v, a, b, ca=(0, 0, 0), cb=(1, 1, 1)):
        r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[1].position = a, b; e[0].color, e[1].color = (*ca, 1), (*cb, 1); L(v, r.inputs[0]); return r.outputs[0]
    def mix(f, a, b, mode='MIX'):
        x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode
        for s, v in ((x.inputs[0], f), (x.inputs[6], a), (x.inputs[7], b)):
            if isinstance(v, (int, float)): s.default_value = v
            elif isinstance(v, tuple): s.default_value = (*v, 1)
            else: L(v, s)
        return x.outputs[2]
    def ao(d, n=24):
        a = nt.nodes.new('ShaderNodeAmbientOcclusion'); a.samples = n; a.inputs['Distance'].default_value = d; return a.outputs['AO']
    wall = kind in ('concrete', 'paint', 'tile', 'panel')
    if what == 'c':
        c = base = info['col']
        if wall:
            v = noise(1.3, 6); c = mix(ramp(v, .32, .70), tuple(k*.86 for k in base), tuple(min(1, k*1.10) for k in base))
            c = mix(ramp(noise(38, 3), .30, .75), c, mix(1., c, (.88, .88, .87), 'MULTIPLY'))
            if kind == 'tile':
                b = nt.nodes.new('ShaderNodeTexBrick'); b.inputs['Scale'].default_value = 1; b.inputs['Brick Width'].default_value = .30; b.inputs['Row Height'].default_value = .10; b.inputs['Mortar Size'].default_value = .008; cx = nt.nodes.new('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'], cx.inputs[0]); cm = nt.nodes.new('ShaderNodeCombineXYZ'); L(cx.outputs[0], cm.inputs[0]); L(cx.outputs[2], cm.inputs[1]); L(cm.outputs[0], b.inputs['Vector'])
                b.inputs['Color1'].default_value = (.80, .80, .80, 1); b.inputs['Color2'].default_value = (1.12, 1.10, 1.06, 1); b.inputs['Mortar'].default_value = (.55, .54, .52, 1); c = mix(1., c, b.outputs[0], 'MULTIPLY')
            # 雨水流痕：直向拉長的雜訊，乘上「上方有遮蔽物的地方少一點」
            st = ramp(noise(2.6, 5, None, (1, 1, .10)), .50, .74); c = mix(mix(1., st, (.46, .46, .46), 'MULTIPLY'), c, tuple(k*.36 for k in base))
            st2 = ramp(noise(9.5, 3, None, (1, 1, .06)), .58, .72); c = mix(mix(1., st2, (.34, .34, .34), 'MULTIPLY'), c, (.10, .092, .080))
            c = mix(ramp(ao(.55, 16), .25, .95, (.62,)*3, (0,)*3), c, (.075, .068, .058))         # 角落積垢
        elif kind == 'cloth': c = mix(ramp(noise(14, 2, None, (1, 1, .05)), .35, .65), tuple(k*.62 for k in base), base)
        elif kind == 'metal': c = mix(ramp(noise(5, 5), .45, .75), c, (.20, .12, .075))
        rgb = nt.nodes.new('ShaderNodeRGB')
        if isinstance(c, tuple): rgb.outputs[0].default_value = (*c, 1); c = rgb.outputs[0]
        # 大範圍遮蔽先乘一部分進顏色，遠看也讀得出陽台深度
        c = mix(.80, c, ramp(ao(2.2, 24), .10, .92, (.12,)*3, (1,)*3), 'MULTIPLY'); L(c, em.inputs[0])
    elif what == 'n':
        n = geo.outputs['Normal']
        if wall or kind in ('cloth', 'metal'):
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = {'tile': .5, 'cloth': .5}.get(kind, .25); bp.inputs['Distance'].default_value = .02; L(noise(26 if kind != 'cloth' else 14, 4, None, (1, 1, .05) if kind == 'cloth' else (1, 1, 1)), bp.inputs['Height']); n = bp.outputs[0]
        sp = nt.nodes.new('ShaderNodeSeparateXYZ'); L(n, sp.inputs[0]); cb = nt.nodes.new('ShaderNodeCombineXYZ')
        for i, (s, k) in enumerate(((0, .5), (2, .5), (1, -.5))):
            q = nt.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = k; q.inputs[2].default_value = .5; L(sp.outputs[s], q.inputs[0]); L(q.outputs[0], cb.inputs[i])
        L(cb.outputs[0], em.inputs[0])
    else:
        cb = nt.nodes.new('ShaderNodeCombineColor'); L(ao(1.1, 32), cb.inputs[0]); cb.inputs[1].default_value = info['rough']; L(cb.outputs[0], em.inputs[0])

CON = lambda: mat('concrete', (.42, .41, .385), .86, 'concrete'); PAINT = lambda: mat('paint', (.60, .575, .51), .80, 'paint'); WHT = lambda: mat('white', (.66, .66, .64), .72, 'panel'); TILE = lambda: mat('tile', (.44, .34, .27), .62, 'tile')
ALU = lambda: mat('alu', (.36, .37, .375), .42); DARKF = lambda: mat('darkframe', (.055, .058, .062), .45); STEEL = lambda: mat('steel', (.22, .225, .23), .55, 'metal'); PVC = lambda: mat('pvc', (.40, .39, .365), .6, 'metal'); BLK = lambda: mat('room', (.012, .014, .017), .10); SPAN = lambda: mat('spandrel', (.050, .066, .076), .14)
CUR = [('cur0', (.46, .43, .36)), ('cur1', (.34, .38, .41)), ('cur2', (.52, .50, .46)), ('cur3', (.30, .23, .17)), ('cur4', (.22, .28, .24)), ('cur5', (.50, .42, .38))]
curtain = lambda r: (lambda q: mat(q[0], tuple(k*.62 for k in q[1]), .11, 'cloth'))(r.choice(CUR))
CEIL = lambda: mat('ceil', (.16, .165, .16), .10); LAMP = lambda: mat('ceillamp', (.80, .78, .70), .10); BLIND = lambda: mat('blind', (.20, .205, .20), .12); FURN = lambda: mat('furn', (.075, .065, .055), .11); FROST = lambda: mat('frost', (.34, .40, .40), .17)

OBJS = []
def box(x0, x1, z0, z1, y0, y1, m):   # y：負＝往外凸
    v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]; OBJS.append((v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m))
def tube(x, y, z0, z1, r, m, axis='z', n=10, x1=None):
    v = []
    for t in (z0, z1):
        for i in range(n): a = 2*math.pi*i/n; v.append((x+r*math.cos(a), y+r*math.sin(a), t) if axis == 'z' else (t, y+r*math.sin(a), x+r*math.cos(a)))
    OBJS.append((v, [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]+[tuple(range(n)), tuple(range(n, 2*n))], m))
def window(x0, x1, z0, z1, r, y=0, frame=None, panes=2, depth=.14, style='home'):   # 牆面 y=0，玻璃在 y=depth 後面
    f = frame or ALU(); t = .045; d = y+depth
    for a in ((x0, x1, z0, z0+t), (x0, x1, z1-t, z1), (x0, x0+t, z0, z1), (x1-t, x1, z0, z1)): box(*a, d-.05, d+.03, f)
    for i in range(1, panes): x = x0+(x1-x0)*i/panes; box(x-.03, x+.03, z0, z1, d-.04, d+.02, f)
    box(x0, x1, z0, z1, d+1.5, d+1.55, BLK()); box(x0, x1, z1-.02, z1, d+.03, d+1.5, CEIL()); box(x0-.01, x0, z0, z1, d+.03, d+1.5, mat('sidewall', (.07, .068, .062), .10)); box(x1, x1+.01, z0, z1, d+.03, d+1.5, mat('sidewall', (.07, .068, .062), .10))
    k = r.random()
    if style == 'home':
        if k < .62:
            c = curtain(r); L = r.choice((1, 1, .96, .55)); w = (x1-x0)*r.choice((.24, .34, .50, 1, 1)); side = r.random() < .5
            box(x0, x0+w, z1-(z1-z0)*L, z1, d+.10, d+.14, c)
            if w < .6*(x1-x0): box(x1-w, x1, z1-(z1-z0)*L, z1, d+.10, d+.14, c)
        elif k < .74:
            n = int((z1-z0)*r.uniform(.4, 1)/.09)
            for i in range(n): box(x0, x1, z1-.09*(i+1)+.018, z1-.09*i, d+.08, d+.10, BLIND())
        else: box(x0+.2, x0+.2+r.uniform(.4, .9), z0, z0+r.uniform(.4, 1.1), d+.6, d+1.0, FURN()); box((x0+x1)/2-.25, (x0+x1)/2+.25, z1-.10, z1-.05, d+.6, d+1.1, LAMP())
    else:
        for q in (.35, .95): box(x0+.15, x1-.15, z1-.05, z1-.03, d+q, d+q+.16, LAMP())
        if k < (.30 if style == 'tower' else .50):
            n = int((z1-z0)*r.choice((.2, .3, .45, .7, 1))/.085)
            for i in range(n): box(x0, x1, z1-.085*(i+1)+.016, z1-.085*i, d+.07, d+.09, BLIND())
        if k > .3: box(x0+.1, x1-.1, z0, z0+r.uniform(.25, .75), d+.7, d+1.0, FURN())
def wall_with(x0, x1, z0, z1, holes, m, th=.30, y=0):   # 牆面挖洞：依洞的邊界切格子
    xs = sorted({x0, x1, *[h[0] for h in holes], *[h[1] for h in holes]}); zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]})
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            u, v = (a+b)/2, (c+d)/2
            if not any(h[0] < u < h[1] and h[2] < v < h[3] for h in holes): box(a, b, c, d, y, y+th, m)
def aircon(x, z, y): box(x, x+.80, z, z+.56, y, y+.28, WHT()); tube(z+.28, y-.012, x+.30-.21, x+.30+.21, .001, STEEL(), 'x') ; [box(x+.10, x+.52, z+.08+i*.055, z+.095+i*.055, y-.012, y, STEEL()) for i in range(8)]; box(x+.57, x+.74, z+.06, z+.50, y-.004, y, mat('acpanel', (.50, .50, .48), .7))
def cloth(x, z, w, h, y, r): box(x, x+w, z-h, z, y, y+.03, mat(*(lambda q: (q[0], q[1], .9, 'cloth'))(r.choice([('cl0', (.50, .50, .48)), ('cl1', (.13, .16, .23)), ('cl2', (.30, .13, .11)), ('cl3', (.40, .36, .27)), ('cl4', (.20, .22, .22)), ('cl5', (.42, .52, .56))]))))

# ---------------------------------------------------------------- 立面
def mansion(W, H, r):     # 陽台側
    B, F = W/6, H/6
    for f in range(6):
        z = f*F; box(0, W, z-.16, z+.02, -1.25, .3, CON()); box(0, W, z-.20, z-.16, -1.25, -1.17, CON())
        holes = [(i*B+.45, i*B+B-.45, z+.02, z+2.25) for i in range(6)]; wall_with(0, W, z, z+F, holes, PAINT())
        for i in range(6):
            x = i*B; window(x+.45, x+B-.45, z+.02, z+2.25, r, 0, ALU(), 2, .12); kind = (i//2+f//3) % 3
            box(x-.05, x+.05, z, z+F-.16, -1.15, 0, WHT())                      # 隔戶板
            if kind == 0: box(x, x+B, z, z+1.12, -1.25, -1.13, PAINT()); box(x, x+B, z+1.12, z+1.16, -1.29, -1.09, CON()); tube(z+1.27, -1.19, x, x+B, .022, STEEL(), 'x'); [box(x+B*k/3-.015, x+B*k/3+.015, z+1.14, z+1.27, -1.205, -1.175, STEEL()) for k in range(3)]
            elif kind == 1:
                box(x, x+B, z, z+.16, -1.25, -1.13, CON()); [box(x+k*.12, x+k*.12+.022, z+.16, z+1.16, -1.20, -1.178, STEEL()) for k in range(int(B/.12))]; box(x, x+B, z+1.14, z+1.19, -1.215, -1.165, STEEL())
            else: box(x, x+B, z, z+.18, -1.25, -1.13, CON()); [box(x+B*k/3+.03, x+B*(k+1)/3-.03, z+.20, z+1.10, -1.20, -1.185, mat('fpanel', (.33, .40, .40), .30)) for k in range(3)]; box(x, x+B, z+1.10, z+1.15, -1.22, -1.16, ALU())
            if r.random() < .72: aircon(x+r.choice((.25, B-1.15)), z+.05+(.0 if kind else .0), -.55)
            if r.random() < .38:
                tube(z+1.95, -.85, x+.15, x+B-.15, .016, ALU(), 'x'); q = x+.3
                while q < x+B-.8:
                    w = r.uniform(.3, .75)
                    if r.random() < .8: cloth(q, z+1.94, w, r.uniform(.55, 1.05), -.86, r)
                    q += w+r.uniform(.03, .25)
            if kind == 0 and r.random() < .22: w = r.uniform(1.0, 1.5); cloth(x+.6, z+1.20, w, .95, -1.30, r)
            if r.random() < .14: box(x+.1, x+.9, z+.02, z+r.uniform(.6, 1.5), -.9, -.5, mat('locker', (.36, .37, .33), .7, 'metal'))
            if i % 2 == 0: tube(x+.16, -1.02, z, z+F, .05, PVC()); box(x+.09, x+.23, z+1.5, z+1.54, -1.08, -.95, PVC())
    for i in (0, 2, 4): box(i*B-.16, i*B+.16, 0, H, -1.31, -1.20, PAINT())
def corridor(W, H, r):    # 外廊側：門、格柵窗、瓦斯錶箱、樓梯間
    B, F = W/6, H/6
    for f in range(6):
        z = f*F; box(0, W, z-.14, z+.02, -1.35, .3, CON()); holes = []
        for i in range(6):
            x = i*B
            if i == 5: holes.append((x+.25, x+B-.25, z+.02, z+F-.14)); continue
            holes += [(x+.35, x+1.25, z+.02, z+2.10), (x+1.65, x+2.95, z+1.05, z+2.05)]
        wall_with(0, W, z, z+F, holes, PAINT())
        for i in range(6):
            x = i*B
            if i == 5:   # 樓梯間
                box(x+.25, x+B-.25, z, z+F, 2.2, 2.3, CON())
                for k in range(9): box(x+.35, x+B/2, z+k*F/18, z+(k+1)*F/18, .3+k*.2, .5+k*.2, CON()); box(x+B/2, x+B-.35, z+F/2+k*F/18, z+F/2+(k+1)*F/18, 2.1-k*.2, 2.3-k*.2, CON())
                box(x+.3, x+B-.3, z+F-.34, z+F-.28, .4, .9, LAMP())
            else:
                d = mat(('doorA', 'doorB', 'doorC')[(f+i) % 3], ((.17, .22, .23), (.30, .24, .17), (.26, .28, .25))[(f+i) % 3], .5, 'metal'); box(x+.35, x+1.25, z+.02, z+2.10, .10, .15, d); box(x+1.10, x+1.15, z+1.0, z+1.16, .05, .10, ALU()); box(x+.70, x+.90, z+1.05, z+1.10, .085, .10, ALU())
                box(x+.33, x+.37, z, z+2.12, .03, .12, ALU()); box(x+1.23, x+1.27, z, z+2.12, .03, .12, ALU())
                window(x+1.65, x+2.95, z+1.05, z+2.05, r, 0, ALU(), 2, .12); box(x+1.70, x+2.90, z+1.10, z+2.0, .15, .16, FROST()) if r.random() < .5 else None
                [box(x+1.65+k*.13, x+1.67+k*.13, z+1.02, z+2.08, -.06, -.04, ALU()) for k in range(11)]; [box(x+1.62, x+2.98, z+q, z+q+.025, -.065, -.035, ALU()) for q in (1.02, 2.06)]
                box(x+.02, x+.28, z+.5, z+1.6, -.10, 0, mat('meter', (.40, .41, .39), .6, 'metal')); tube(x+3.15, -.07, z, z+F, .035, PVC()); tube(x+3.27, -.07, z, z+F, .05, PVC())
                if r.random() < .4: aircon(x+1.7, z+.05, -.40)
                if r.random() < .3: box(x+1.35, x+1.6, z+.02, z+r.uniform(.5, 1.1), -.35, -.1, mat('junk', (.30, .16, .12), .8, 'metal'))
                box(x+.65, x+.95, z+2.45, z+2.55, -.10, 0, LAMP())
            if (f+i//3) % 2: [box(x+k*.12, x+k*.12+.022, z+.14, z+1.14, -1.31, -1.288, STEEL()) for k in range(int(B/.12))]; box(x, x+B, z+1.13, z+1.18, -1.33, -1.27, STEEL())
            else: box(x, x+B, z, z+1.10, -1.35, -1.24, PAINT()); box(x, x+B, z+1.10, z+1.14, -1.38, -1.21, CON())
    for i in (0, 3): box(i*B-.18, i*B+.18, 0, H, -1.35, -.95, CON())
def office(W, H, r):      # 橫帶窗辦公樓，磁磚腰牆
    B, F = W/12, H/8
    for f in range(8):
        z = f*F; wall_with(0, W, z, z+F, [(i*B+.10, i*B+B-.10, z+.95, z+2.85) for i in range(12)], TILE(), .35)
        box(0, W, z+.88, z+.95, -.07, .1, ALU()); box(0, W, z+2.85, z+2.92, -.10, .1, CON())
        for i in range(12):
            x = i*B; window(x+.10, x+B-.10, z+.95, z+2.85, r, 0, DARKF(), 2 if i % 3 else 1, .20, 'office')
            if r.random() < .10: box(x+.3, x+B-.3, z+.30, z+.72, -.42, 0, WHT()); [box(x+.4, x+B-.4, z+.36+k*.07, z+.375+k*.07, -.43, -.42, STEEL()) for k in range(5)]
        if f % 2: tube(z+.12, -.05, 0, W, .03, PVC(), 'x')
    for i in range(0, 12, 3): box(i*B-.22, i*B+.22, 0, H, -.24, .1, TILE()); tube(i*B+.34, -.07, 0, H, .05, PVC())
def gable(W, H, r):       # 側牆：伸縮縫、小窗、管線、通風罩、補丁
    F = H/6; cols = [W*.30, W*.76]; holes = [(c-.42, c+.42, f*F+1.15, f*F+2.0) for c in cols for f in range(6)]; wall_with(0, W, 0, H, holes, PAINT())
    for c in cols:
        for f in range(6):
            z = f*F; window(c-.42, c+.42, z+1.15, z+2.0, r, 0, ALU(), 2, .14); box(c-.40, c+.40, z+1.17, z+1.98, .16, .17, FROST()) if r.random() < .6 else None; box(c-.48, c+.48, z+1.09, z+1.15, -.07, .05, CON()); q = c+.75; box(q, q+.24, z+1.7, z+1.94, -.14, 0, ALU()); [box(q+.02, q+.22, z+1.73+k*.05, z+1.745+k*.05, -.15, -.14, STEEL()) for k in range(4)]
    for f in range(6): box(0, W, f*F-.012, f*F+.012, -.004, .02, mat('joint', (.10, .098, .09), .9)); box(0, W, f*F+.012, f*F+.05, -.018, 0, PAINT())
    for x in (W*.02, W*.52): box(x-.012, x+.012, 0, H, -.004, .02, mat('joint', (.10, .098, .09), .9))
    for x, q in ((W*.13, .06), (W*.145, .04), (W*.58, .06), (W*.90, .075)):
        tube(x, -.09, 0, H, q, PVC()); [box(x-q-.03, x+q+.03, z*1.7+.4, z*1.7+.44, -.16, 0, STEEL()) for z in range(int(H/1.7))]
    for _ in range(7): x, z = r.uniform(.5, W-2.5), r.uniform(.5, H-2); box(x, x+r.uniform(.5, 1.9), z, z+r.uniform(.4, 1.3), -.006, 0, mat('patch', (.50, .49, .455), .88, 'concrete'))
    for f in (1, 3, 4): z = f*F+.4; box(W*.60, W*.60+.9, z-.08, z, -.55, 0, STEEL()); aircon(W*.60+.05, z, -.48); tube(W*.60+.95, -.05, z-1.4, z+.3, .035, WHT())
    for z in range(int(H/.34)): box(W*.935, W*.935+.42, z*.34, z*.34+.022, -.28, -.255, STEEL())
    for x in (W*.935, W*.935+.42): box(x-.02, x+.02, 0, H, -.29, -.25, STEEL())
def glass(W, H, r):       # 玻璃帷幕
    B, F = W/16, H/10
    for f in range(10):
        z = f*F; box(0, W, z, z+.80, .02, .06, SPAN()); box(0, W, z-.05, z+.03, -.09, .1, ALU()); box(0, W, z+.78, z+.84, -.05, .1, ALU()); box(0, W, z+F-.42, z+F-.30, .35, 1.6, CEIL())
        for i in range(16):
            x = i*B; window(x+.03, x+B-.03, z+.84, z+F-.05, r, -.10, DARKF(), 1, .12, 'tower'); box(x-.035, x+.035, z, z+F, -.20, .08, ALU())
    for i in range(0, 16, 8): box(i*B-.16, i*B+.16, 0, H, -.30, .1, ALU())

TILES = {'mansion': (mansion, 20.4, 20.4), 'corridor': (corridor, 20.4, 20.4), 'office': (office, 28.8, 28.8), 'gable': (gable, 20.4, 20.4), 'glass': (glass, 36, 36)}
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.pi/2, 0, 0)
sc.render.engine = 'CYCLES'; sc.render.resolution_x = sc.render.resolution_y = S; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 0; sc.render.image_settings.file_format = 'PNG'; sc.render.film_transparent = False; sc.cycles.pixel_filter_type = 'BOX'
pr = bpy.context.preferences.addons['cycles'].preferences
try:
    pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
for name, (fn, W, H) in TILES.items():
    if ONLY and name not in ONLY: continue
    OBJS.clear(); fn(W, H, random.Random(name)); by = {}
    for v, f, m in OBJS: by.setdefault(m.name, []).append((v, f, m))
    made = []
    for k, L in by.items():
        V, Fc = [], []
        for v, f, m in L: b = len(V); V += v; Fc += [tuple(b+i for i in q) for q in f]
        me = bpy.data.meshes.new(name+k); me.from_pydata(V, [], Fc); me.materials.append(L[0][2]); me.update(); import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1): o = bpy.data.objects.new(name+k, me); o.location = (dx*W, 0, dz*H); sc.collection.objects.link(o); made.append(o)
    cam.ortho_scale = W; co.location = (W/2, -20, H/2); cam.clip_end = 60
    for what in 'cnr':
        for i in MATS.values(): wire(i, what)
        sc.view_settings.view_transform = 'Standard' if what == 'c' else 'Raw'; sc.render.filepath = f'{OUT}/{name}_{what}.png'; bpy.ops.render.render(write_still=True)
    print('TILE', name, len(OBJS), 'parts', flush=True)
    for o in made: bpy.data.objects.remove(o)
