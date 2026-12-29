# 蒼焰的展開型步槍（原創設計）：blender -b --factory-startup -P rifle.py -- <輸出.glb> [預覽路徑]
#   關著是步槍；上下兩片砲管蓋繞後端鉸鏈張開、槍口縮進去，露出線圈砲。
#   圖面單位：z＝槍口方向、y＝上，原點在膛線上、握把正上方；K 換成公尺，遊戲裡再放大 SCALE 倍。
import sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'zero', 'dev', 'guns-src'))
import gunlib
from gunlib import *
ARG = sys.argv[sys.argv.index('--') + 1:]
reset()
K, Z0 = .1334, 2.57
S = (-1, 1)
def P(pts): return [((z + Z0) * K, y * K) for z, y in pts]
def pr(pts, w, mat, group='body', x=0, bevel=.0024, seg=2, holes=()): return prism(P(pts), w * K, mat, group, x * K, bevel, seg, [P(h) for h in holes])
def bx(x, y, z, w, h, d, mat, group='body', bevel=.0018, rx=0, seg=2): return box(x * K, y * K, (z + Z0) * K, w * K, h * K, d * K, mat, group, bevel, seg, rx)
def lz(prof, mat, group='body', x=0, y=0, n=32, bevel=.0010, rfun=None): return lathe([((z + Z0) * K, r * K) for z, r in prof], mat, group, (x * K, y * K, 0), 'z', n, bevel, rfun=rfun)
def lx(x, y, z, r, d, mat, group='body', n=16, bevel=.0006): return cyl((x * K, y * K, (z + Z0) * K), r * K, d * K, mat, group, 'x', n, bevel)
def sec(pts, z0, z1, mat, group='body', bevel=.0020, seg=2): return section([(x * K, y * K) for x, y in pts], (z0 + Z0) * K, (z1 + Z0) * K, mat, group, bevel, seg)
def bolt(x, y, z, side, r=.055, group='body', mat='bright'):
    lathe([(0, r * 1.5 * K), (side * .010 * K, r * 1.5 * K)], 'steel', group, (x * K, y * K, (z + Z0) * K), 'x', 14, 0)
    lathe([(0, r * K), (side * .05 * K, r * K), (side * .062 * K, r * .8 * K)], mat, group, (x * K, y * K, (z + Z0) * K), 'x', 6, .0002)
def hose(pts, r, mat='rubber', group='body', n=8, step=7):
    cu = bpy.data.curves.new('h', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * K; cu.bevel_resolution = max(0, n // 4 - 1); cu.resolution_u = step
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*B(q[0] * K, q[1] * K, (q[2] + Z0) * K), 1)
    sp.use_endpoint_u = True; sp.order_u = 4
    o = bpy.data.objects.new('h', cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o, do_unlink=True)
    me.materials.clear(); me.materials.append(material(mat))
    m = bpy.data.objects.new('hose', me); bpy.context.scene.collection.objects.link(m); m['group'] = group; m['bevel'] = 0; m['seg'] = 1; return m
def label(s, x, y, z, size, side, mat='mark', zh=False, group='body'): text(s, x * K, y * K, (z + Z0) * K, size * K, side, group, mat, bpy.data.fonts.load(FONT_ZH) if zh else None)

# ---------------------------------------------------------------- 機匣：白色裝甲殼，兩側開散熱窗，看得到裡面的鋼
W = 1.30
body = pr([(-4.05, .36), (-3.62, .92), (-1.0, 1.02), (.55, .98), (1.18, .66), (1.18, -.56), (.70, -.86), (-2.60, -.80), (-3.50, -.56), (-4.05, -.24)], W, 'white', bevel=.0075, seg=3)
for s in S:   # 裝甲分件縫、側面凹槽
    for z in (-2.28, .02): cut(body, bx(s * W / 2, .1, z, .05, 2.4, .035, 'white', bevel=0))
    cut(body, bx(s * W / 2, .56, -1.4, .05, .035, 4.3, 'white', bevel=0))
    cut(body, pr([(-3.35, -.38), (-2.52, -.46), (-2.40, -.34), (-2.40, .28), (-2.52, .40), (-3.35, .34)], .16, 'white', x=s * W / 2, bevel=0))
    cut(body, pr([(-1.95, -.60), (.86, -.60), (1.02, -.44), (1.02, .30), (.86, .44), (-1.95, .44), (-2.08, .30), (-2.08, -.46)], .16, 'white', x=s * W / 2, bevel=0))
    bx(s * .575, .0, -2.88, .03, .78, .92, 'steel', bevel=0)
    for i in range(7): bx(s * .612, .0, -3.24 + i * .118, .07, .66, .045, 'bright', rx=-.22, bevel=.0008)
for s in S:   # 側艙蓋是獨立的一片，開砲時往外彈開散熱
    g = 'finL' if s > 0 else 'finR'
    pr([(-1.90, -.55), (.82, -.55), (.97, -.41), (.97, .27), (.82, .39), (-1.90, .39), (-2.03, .27), (-2.03, -.43)], .10, 'navy', g, x=s * .655, bevel=.0045, seg=3,
       holes=[[(-1.55 + i * .30, -.28), (-1.40 + i * .30, -.28), (-1.28 + i * .30, .14), (-1.43 + i * .30, .14)] for i in range(4)])
    for z in (-1.80, .72):
        for y in (-.42, .26): bolt(s * .705, y, z, s, .045, g)
    label('M-07', s * .708, -.02, .60 if s > 0 else .02, .27, s, group=g)
    label('高壓線圈', s * .708, -.24, .60 if s > 0 else .02, .125, s, zh=True, group=g)
    bx(s * .582, -.08, -.53, .02, .80, 2.70, 'glow', bevel=0)                      # 艙蓋底下的線圈光
    for i in range(9): bx(s * .60, -.08, -1.72 + i * .30, .05, .84, .10, 'steel', bevel=.0010)
    pr([(-3.40, .66), (.72, .74), (.72, .84), (-3.30, .76)], .03, 'red', x=s * .655, bevel=.0010)
    for z, y in ((-3.62, .40), (-3.62, -.24), (-2.42, .78), (-.12, .88), (.14, .88), (-2.42, -.62), (-.12, -.72)): bolt(s * .648, y, z, s, .040)
    label('03', s * .652, .02, -3.52 if s < 0 else -3.88, .27, s, 'red' if False else 'mark')
    hose([(s * .62, .62, -3.35), (s * .80, .62, -3.30), (s * .80, .62, -2.75), (s * .62, .62, -2.70)], .034, 'bright')
pr([(-3.30, .90), (.62, 1.00), (.62, 1.08), (-3.20, .99)], .46, 'steel', bevel=.0020)
for i in range(17): bx(0, 1.075 + (i - 8) * .0048, -3.0 + i * .21, .54, .07, .10, 'rec', bevel=.0012)
# 槍托：短，架在前臂上
pr([(-4.00, .30), (-4.95, .38), (-5.42, .30), (-5.42, -.46), (-5.05, -.50), (-4.62, -.26), (-4.00, -.20)], .66, 'rec', bevel=.0055, seg=3, holes=[[(-4.42, .12), (-4.98, .18), (-4.98, -.14), (-4.62, -.08)]])
pr([(-5.40, .36), (-5.60, .30), (-5.60, -.50), (-5.40, -.54)], .74, 'rubber', bevel=.0060, seg=3)
for i in range(5): bx(0, .20 - i * .15, -5.61, .62, .06, .04, 'rubber', bevel=.0012)
for s in S: bolt(s * .33, .10, -4.24, s, .05); lz([(-4.95, .055), (-3.95, .055)], 'bright', x=s * .37, y=.02, n=12, bevel=0)
# 握把、扳機、彈匣
pr([(-2.72, -.72), (-1.98, -.74), (-2.08, -1.30), (-2.20, -2.68), (-2.98, -2.74), (-2.92, -1.72)], .60, 'rec', bevel=.0075, seg=3)
for i in range(11): bx(0, -1.12 - i * .135, -2.52 + -.018 * i, .64, .055, .52, 'poly', bevel=.0012, rx=.06)
bx(0, -2.76, -2.60, .66, .09, .86, 'steel', bevel=.0030)
pr([(-2.00, -.78), (-.78, -.78), (-.78, -.92), (-.92, -1.42), (-2.04, -1.50)], .24, 'steel', bevel=.0025, holes=[[(-1.94, -.90), (-.92, -.90), (-1.02, -1.32), (-1.96, -1.38)]])
pr([(-1.72, -.76), (-1.48, -.76), (-1.54, -1.20), (-1.66, -1.22), (-1.74, -1.0)], .15, 'bright', bevel=.0014)
pr([(-.80, -.80), (.52, -.84), (.62, -1.86), (-.74, -1.96)], .80, 'steel', bevel=.0045, seg=3)
for s in S:
    pr([(-.60, -1.02), (.36, -1.04), (.42, -1.70), (-.56, -1.76)], .05, 'rec', x=s * .405, bevel=.0014)
    for i in range(4): pr([(-.50 + i * .23, -1.10), (-.40 + i * .23, -1.10), (-.36 + i * .23, -1.64), (-.46 + i * .23, -1.66)], .05, 'steel', x=s * .425, bevel=.0010)
pr([(-.80, -1.95), (.68, -1.85), (.70, -2.02), (-.80, -2.12)], .88, 'red', bevel=.0030)
# 瞄準鏡
bx(0, 1.17, -1.75, .36, .14, 1.55, 'steel')
sc = sec([(-.30, 1.27), (.30, 1.27), (.33, 1.42), (.33, 1.78), (.20, 1.92), (-.20, 1.92), (-.33, 1.78), (-.33, 1.42)], -2.62, -.92, 'rec', bevel=.0040, seg=3)
cut(sc, cyl((0, 1.59 * K, (-.92 + Z0) * K), .225 * K, .30 * K, 'rec', bevel=0, n=28)); cut(sc, cyl((0, 1.59 * K, (-2.62 + Z0) * K), .16 * K, .24 * K, 'rec', bevel=0, n=24))
lz([(-.96, .27), (-.70, .30), (-.66, .28), (-.66, .235), (-.94, .225)], 'steel', y=1.59, n=28)
cyl((0, 1.59 * K, (-.94 + Z0) * K), .222 * K, .01 * K, 'glass', bevel=0, n=24); cyl((0, 1.59 * K, (-2.56 + Z0) * K), .155 * K, .01 * K, 'glass', bevel=0, n=20)
bx(0, 1.96, -1.80, .24, .07, .90, 'red', bevel=.0020)
for s in S:
    for z in (-2.40, -1.15): bolt(s * .33, 1.60, z, s, .045)
    knurl((s * .40 * K, 1.60 * K, (-1.78 + Z0) * K), .15 * K, .13 * K, 'steel', axis='x', teeth=22, depth=.0012)
# ---------------------------------------------------------------- 線圈砲（固定在機匣前面，平常藏在砲管蓋裡）
lz([(1.10, .78), (1.32, .84), (1.72, .84), (1.80, .76), (1.98, .70)], 'steel', n=40, bevel=.0016)
lz([(1.42, .88), (1.62, .88)], 'bright', n=40, bevel=.0014, rfun=lambda i, k, r: r - (.05 * K if i % 5 == 0 else 0))
lz([(1.9, .235), (6.5, .235)], 'glow', n=20, bevel=0)
N = 11; T = 15   # 銅線圈
hose([(.325 * math.sin(2 * math.pi * i / T), .325 * math.cos(2 * math.pi * i / T), 2.20 + 3.95 * i / (N * T)) for i in range(N * T + 1)], .070, 'copper', n=8, step=1)
for z in (2.10, 3.35, 4.70, 6.05):
    lz([(z - .08, .30), (z - .08, .45), (z + .08, .45), (z + .08, .30)], 'steel', n=28, bevel=.0010)
    for i in range(6):
        a = math.pi * (i + .5) / 3; cyl((.375 * math.sin(a) * K, .375 * math.cos(a) * K, (z + .09 + Z0) * K), .035 * K, .05 * K, 'bright', n=6, bevel=0)
for i in range(4):
    a = math.pi * (i + .5) / 2; lz([(1.9, .035), (6.3, .035)], 'bright', x=.41 * math.sin(a), y=.41 * math.cos(a), n=8, bevel=0)
bell = lz([(6.15, .27), (6.18, .40), (6.55, .465), (7.35, .465), (7.62, .43), (7.66, .40), (7.66, .335), (7.30, .325), (6.70, .325), (6.66, .27)], 'heat', n=40, bevel=.0010)
for i in range(6):
    a = math.pi * i / 3; cut(bell, box(.44 * math.sin(a) * K, .44 * math.cos(a) * K, (7.0 + Z0) * K, .09 * K, .09 * K, .78 * K, 'heat', bevel=0)) if i % 3 else None
gunlib.HEAT[:] = [(5.2 + Z0) * K, (8.6 + Z0) * K]
# 前端縮進去的步槍口
tip = lz([(6.6, .155), (8.55, .155), (8.58, .25), (9.46, .25), (9.54, .22)], 'heat', 'tip', n=28, bevel=.0012)
cut(tip, cyl((0, 0, (9.3 + Z0) * K), .115 * K, 1.0 * K, 'steel', bevel=0, n=20))
for i in range(3):
    cut(tip, bx(0, 0, 8.78 + i * .24, .9, .16, .12, 'steel', bevel=0)); cut(tip, bx(0, .22, 8.78 + i * .24, .14, .2, .12, 'steel', bevel=0))
# ---------------------------------------------------------------- 砲管蓋：上下各一片，斷面是 ㄇ 字形，內側貼燒過的鋼板
for s in S:
    g = 'leafU' if s > 0 else 'leafD'
    Y = lambda pts: [(x, y * s) for x, y in pts]
    sh = sec(Y([(-.60, .05), (-.60, .60), (-.42, .84), (.42, .84), (.60, .60), (.60, .05), (.49, .05), (.49, .53), (.34, .70), (-.34, .70), (-.49, .53), (-.49, .05)]), 1.86, 7.95, 'white', g, bevel=.0040, seg=2)
    cut(sh, pr(Y([(6.9, 1.2), (8.6, 1.2), (8.6, .42)]), 2, 'white', bevel=0)); cut(sh, pr(Y([(7.52, -.1), (8.4, -.1), (8.4, .60)]), 2, 'white', bevel=0)); cut(sh, pr(Y([(1.6, .62), (1.6, 1.2), (2.5, 1.2)]), 2, 'white', bevel=0))
    for i in range(6): cut(sh, pr(Y([(2.55 + i * .42, .20), (2.73 + i * .42, .20), (2.91 + i * .42, .50), (2.73 + i * .42, .50)]), 2, 'white', bevel=0))   # 側面散熱孔，看得到線圈光
    cut(sh, bx(0, s * .845, 4.2, 1.3, .045, .035, 'white', bevel=0))
    sec(Y([(-.35, .60), (-.35, .69), (.35, .69), (.35, .60)]), 2.3, 7.2, 'heat', g, bevel=.0008, seg=1)
    for x in S: sec(Y([(x * .488, .07), (x * .488, .52), (x * .478, .52), (x * .478, .07)]), 4.98, 7.45, 'rec', g, bevel=0); sec(Y([(x * .488, .07), (x * .488, .19), (x * .478, .19), (x * .478, .07)]), 1.95, 4.98, 'rec', g, bevel=0)
    pr(Y([(5.25, .80), (6.95, .80), (6.55, .93), (5.45, .93)]), .62, 'red', g, bevel=.0030)
    for i in range(6): bx(0, s * .865, 2.75 + i * .30, .56, .09, .13, 'rec', g, bevel=.0016)
    for x in S:
        pr(Y([(5.15, .13), (7.20, .13), (7.02, .46), (5.40, .46)]), .05, 'navy', g, x=x * .612, bevel=.0020)
        for z in (5.45, 6.95): bolt(x * .636, s * .29, z, x, .045, g)
        for z in (2.14,): bolt(x * .60, s * .33, z, x, .05, g)
        lx(x * .64, s * .55, 1.98, .15, .12, 'steel', g, n=20, bevel=.0010); lx(x * .70, s * .55, 1.98, .07, .05, 'bright', g, n=12)
        label('危險', x * .640, s * .29 - .06, 6.52 if x < 0 else 6.52 - .42, .15, x, zh=True, group=g)
# 管線：機匣接到砲座
for s in S:
    hose([(s * .62, -.70, .10), (s * .86, -.92, .55), (s * .92, -.88, 1.10), (s * .70, -.62, 1.62)], .060)
    lx(s * .62, -.70, .10, .10, .12, 'steel', n=14)
ORG = {'leafU': (0, .55 * K, (1.98 + Z0) * K), 'leafD': (0, -.55 * K, (1.98 + Z0) * K)}
finalize(ARG[0], 2048, ORG, 86)
if len(ARG) > 1:
    if len(ARG) > 2:
        for n, a in (('leafU', -1), ('leafD', 1)): o = bpy.data.objects[n]; o.rotation_euler.x = a * math.radians(10); o.location.z -= a * .2 * K
        bpy.data.objects['tip'].location.y += 2.45 * K
    preview(ARG[1], (-1.5, .62, 2.35), (0, 0, .92), (2.6, .35, .95), (0, 0, .80), 50)
