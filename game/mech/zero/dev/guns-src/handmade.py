# 修理工自製風格的零件：焊道、纏膠帶、銅環、打孔套管、手漆色塊
from gunlib import *
from gunlib import SURF, COLORS
import random
random.seed(11)
SURF.update({
    'alu':   ((.50, .495, .48), .33, 1.0, (.74, .73, .71), .55, .000016, 1.0),     # 銑削鋁，沒上色
    'blued': ((.060, .066, .080), .30, 1.0, (.56, .55, .53), .95, .000006, .70),   # 烤藍鋼
    'tape':  ((.115, .078, .046), .82, 0.0, (.19, .145, .10), .45, .000120, .20),  # 布膠帶
    'paint': ((.46, .032, .020), .40, 0.0, (.62, .61, .59), 1.0, .000008, 1.0),    # 手漆紅，刮到露鋁
    'weld':  ((.36, .34, .31), .36, 1.0, (.62, .58, .50), .5, .000010, .20),
})
COLORS.update({'alu': (.5, .5, .48), 'blued': (.06, .066, .08), 'tape': (.12, .08, .05), 'paint': (.46, .03, .02), 'weld': (.36, .34, .31)})

# 焊道：沿側面折線 (z, y) 一顆顆疊過去，大小不太均勻
def weld(x, pts, r=.0023, group='body'):
    s = 1 if x > 0 else -1
    for (z0, y0), (z1, y1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(z1 - z0, y1 - y0) / (r * 1.3)))
        for i in range(n):
            t = (i + .5) / n; k = r * random.uniform(.86, 1.16)
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=7, v_segments=4, radius=1)
            c = B(x, y0 + (y1 - y0) * t + random.uniform(-.1, .1) * r, z0 + (z1 - z0) * t)
            for v in bm.verts: v.co = Vector((v.co.x * k * .5, v.co.y * k * 1.05, v.co.z * k * 1.05)) + c
            obj('weld', bm, 'weld', group, 0)
# 側面輪廓在高度 y 的前後範圍
def span(pts, y):
    zs = []
    for (z0, y0), (z1, y1) in zip(pts, pts[1:] + pts[:1]):
        if (y0 - y) * (y1 - y) <= 0 and y0 != y1: zs.append(z0 + (z1 - z0) * (y - y0) / (y1 - y0))
    return min(zs), max(zs)
# 直的握把纏布膠帶：每一圈稍微斜、壓住上一圈
def wrap(pts, w, y0, y1, n, group='body', out=.0007, tilt=.0032):
    h = (y0 - y1) / n
    for i in range(n):
        t, b = y0 - i * h, y0 - (i + 1) * h - .0010; (a0, a1), (b0, b1) = span(pts, t), span(pts, b); o = out * random.uniform(.6, 1.35)
        prism([(a0 - o, t + tilt), (a1 + o, t - tilt), (b1 + o, b - tilt), (b0 - o, b + tilt)], w + o * 2, 'tape', group, bevel=.0036, seg=3)
# 橫的管子纏膠帶
def tape(z0, z1, r, at=(0, 0), n=3, group='body'):
    h = (z1 - z0) / n
    for i in range(n):
        q = r + .0007 * random.uniform(.5, 1.6)
        lathe([(z0 + i * h - .0006, q - .0005), (z0 + i * h, q), (z0 + (i + 1) * h, q), (z0 + (i + 1) * h + .0006, q - .0006)], 'tape', group, (at[0], at[1], 0), n=28, bevel=0)
# 銅環：車削的凸緣加一圈滾花
def ring(z, r, d=.012, at=(0, 0), group='body'):
    lathe([(z, r), (z + .0010, r + .0022), (z + d - .0010, r + .0022), (z + d, r)], 'brass', group, (at[0], at[1], 0), n=40, bevel=.0004)
    knurl((at[0], at[1], z + d / 2), r + .0030, d * .34, 'brass', group, teeth=44, depth=.0006)
# 打孔套管：中空、孔繞著管子排，看得到裡面的槍管
def jacket(z0, z1, r, at=(0, 0), rows=8, pitch=.030, hole=.0062, mat='blued', group='body'):
    o = lathe([(z0, r), (z1, r)], mat, group, (at[0], at[1], 0), n=48, bevel=.0004)
    cut(o, lathe([(z0 - .01, r - .0024), (z1 + .01, r - .0024)], mat, group, (at[0], at[1], 0), n=48, bevel=0))
    n = int((z1 - z0 - .018) / pitch) + 1; pad = (z1 - z0 - (n - 1) * pitch) / 2
    for k in range(rows // 2):
        a = math.pi * k / (rows / 2) + math.pi / rows; d = B(math.cos(a), math.sin(a), 0)
        for i in range(n):
            z = z0 + pad + i * pitch + (pitch / 2 if k % 2 and i < n - 1 else 0)
            if k % 2 and i == n - 1: continue
            bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=hole, radius2=hole, depth=r * 2.4)
            q = Vector((0, 0, 1)).rotation_difference(d); c = B(at[0], at[1], z)
            for v in bm.verts: v.co = q @ v.co + c
            cut(o, obj('hole', bm, mat, group, 0))
    return o
# 手漆色塊：薄薄一層貼在側面，平行四邊形
def swatch(x, pts, group='body'): prism(pts, .0006, 'paint', group, x=x, bevel=.0002)
# 刀刻的正字
def tally(x, y, z, n, h=.007, group='body'):
    s = 1 if x > 0 else -1
    STROKE = [((0, 1), (1, 1)), ((.5, 1), (.5, 0)), ((.5, .55), (.92, .55)), ((.16, .55), (.16, 0)), ((-.05, 0), (1.05, 0))]
    for k in range(n):
        g, m = divmod(k, 5)
        (a, b), (c, d) = STROKE[m]; j = lambda: random.uniform(-.07, .07)
        z0, y0, z1, y1 = z - s * (a + g * 1.45 + j()) * h, y + (b + j()) * h, z - s * (c + g * 1.45 + j()) * h, y + (d + j()) * h
        l = math.hypot(z1 - z0, y1 - y0); nz, ny = -(y1 - y0) / l * .00042, (z1 - z0) / l * .00042
        prism([(z0 + nz, y0 + ny), (z1 + nz * .4, y1 + ny * .4), (z1 - nz * .4, y1 - ny * .4), (z0 - nz, y0 - ny)], .0002, 'mark', group, x=x, bevel=0)
