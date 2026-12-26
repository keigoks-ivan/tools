# 實體艙：座艙罩弧框（bow，右半）、頂部控制盒（over）、側面主顯示器機箱（mfd，右側）。左邊都是鏡像。
# 文字一律放進 over（不鏡像），左邊的字才不會反過來
# 版面座標沿用 cockpit-shell.mjs 的設計稿：x −720..720、y 0..810（上緣＝0）、z 往駕駛員突出
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cabinlib import *
V = Vector; FOC = 405 / math.tan(math.radians(35))
def P(x, y, z=0):
    d = 1 / (.81 + max(305, abs(x)) * .00067 + z * .0032 + (y - 300) * .00034); return V((x * d / FOC, (405 - y) * d / FOC, -d))

# ---------------------------------------------------------------- 座艙罩弧框
PATH = [(-60, 24), (60, 24), (226, 26), (375, 43), (492, 88), (604, 206), (668, 340), (712, 470)]
def arch(z=8, k=7, trim_=1):
    pts = spline([V((x, y, 0)) for x, y in PATH], k); pts = [p for p in pts if p.x >= -.5]; fr = []; mid = P(0, 330, z)
    for i, p in enumerate(pts):
        o = P(p.x, p.y, z); a = P(*pts[max(0, i - 1)][:2], z); b = P(*pts[min(len(pts) - 1, i + 1)][:2], z); t = (b - a).normalized()
        n = -o.normalized(); out = t.cross(n).normalized()
        if out.dot(o - mid) < 0: out = -out
        fr.append((o, out, out.cross(t).normalized() if out.cross(t).dot(n) > 0 else -out.cross(t).normalized()))
    return fr
def bow():
    fr = arch()
    def rail(prof, mat, bev=.0008, a=0, b=None, soft=False):
        o = sweep(fr[a:b], prof, mat, 'bow', bevel=bev, seg=2, name='rail'); return o
    rail([(-.0040, -.012), (.0060, -.012), (.0060, .0020), (.0030, .0048), (-.0010, .0040), (-.0040, .0005)], 'rubber', .0010)       # 密封唇
    rail([(.0050, -.012), (.0215, -.012), (.0215, .0058), (.0195, .0072), (.0068, .0072), (.0050, .0058)], 'alu', .0006)             # 壓條
    rail([(.0205, -.030), (.0850, -.030), (.0850, .0150), (.0760, .0225), (.0330, .0225), (.0205, .0120)], 'panel', .0022)           # 主框
    rail([(.0400, .0220), (.0660, .0220), (.0640, .0290), (.0420, .0290)], 'shell', .0014, 6, -4)                                      # 外殼蓋板
    rail([(.0845, -.040), (.1700, -.040), (.1700, .0050), (.0845, .0050)], 'panel', .002)
    rail([(.0290, .0205), (.0318, .0205), (.0318, .0236), (.0290, .0236)], 'trim', .0004, 6, -4)
    L = [0.]
    for a, b in zip(fr, fr[1:]): L.append(L[-1] + (b[0] - a[0]).length)
    def at(s, u, v=0):
        s = max(0, min(L[-1] - 1e-6, s)); i = max(j for j in range(len(L) - 1) if L[j] <= s); t = (s - L[i]) / (L[i + 1] - L[i]); o, x, y = (fr[i][q].lerp(fr[i + 1][q], t) for q in range(3)); return o + x * u + y * v, x.normalized(), y.normalized()
    n = int(L[-1] / .030)
    for i in range(1, n):
        p, x, y = at(i * .030, .0134, .0070); bolt(frame(p, y, x), .0021, 'bow', 'anod', 'x')
    for i in range(2, int(L[-1] / .085)):
        p, x, y = at(i * .085, .0730, .0222); bolt(frame(p, y, x), .0030, 'bow')
    # 夾在框上的線束：兩條電纜一條油管，每隔一段一個束帶
    for u, r, m in ((.0930, .0052, 'cable'), (.1045, .0044, 'cable'), (.1140, .0036, 'alu')):
        tube([at(s * L[-1] / 26, u, .0100)[0] for s in range(4, 27)], r, m, 'bow', 10, smooth=2)
    for i in range(3, 13):
        p, x, y = at(i * L[-1] / 13, .1035, .0095); rbox(frame(p, y, x), .0120, .0340, .0085, 'anod', 'bow', .0018, 2)
    # 弧角加強板、鎖扣、抓握把手
    p, x, y = at(.62, .0560, .0215); F = frame(p, y, x); poly(F, [(-.075, -.024), (.075, -.024), (.062, .024), (-.050, .024)], .0060, 'anod', 'bow', .0014, 2)
    for dx, dy in ((-.058, -.013), (.058, -.013), (.046, .013), (-.036, .013), (0, 0)): bolt(F @ Matrix.Translation((dx, dy, .0058)), .0034, 'bow', 'alu')
    a, x, y = at(.30, .050, .026); b, _, y2 = at(.50, .050, .026); d = (a - b).normalized()
    tube([a, a + y * .030 - d * .008, a.lerp(b, .25) + y * .042, a.lerp(b, .5) + y * .045, a.lerp(b, .75) + y2 * .042, b + y2 * .030 + d * .008, b], .0068, 'rubber', 'bow', 14, smooth=6)
    for q, yy in ((a, y), (b, y2)): move(lathe([(-.004, .0150), (.0030, .0150), (.0042, .0130), (.0042, .0085), (.0110, .0078)], 'alu', 'bow', axis='z', n=28, bevel=.0004), frame(q, yy))
    # 泛光燈管、警告標
    p, x, y = at(.170, .0480, .0290); F = frame(p, y, x); rbox(F, .118, .0150, .0050, 'anod', 'bow', .0016); move(box(0, 0, .0055, .108, .0056, .0010, 'glow', 'bow', 0), F)
    p, x, y = at(.790, .0530, .0290); F = frame(p, y, x); label('CANOPY  JETTISON', F @ Matrix.Translation((0, .0035, .0002)), .0062, 'over'); label('座艙罩緊急拋棄', F @ Matrix.Translation((0, -.0050, .0002)), .0058, 'over', zh=True)
    # 作動筒：從弧角斜下到機箱
    a, b = P(590, 118, 26), P(676, 330, 26); d = (b - a).normalized(); Lc = (b - a).length; F = frame(a, d, (0, 0, 1))
    move(lathe([(0, .0075), (Lc * .42, .0075)], 'alu', 'bow', axis='z', n=24, bevel=0), F); move(lathe([(Lc * .40, .0110), (Lc * .405, .0128), (Lc * .97, .0128), (Lc, .0105)], 'panel', 'bow', axis='z', n=28, bevel=.0008), F); move(lathe([(Lc * .44, .0134), (Lc * .47, .0134)], 'trim', 'bow', axis='z', n=28, bevel=.0003), F)
    move(lathe([(-.012, .0125), (.012, .0125)], 'anod', 'bow', axis='x', n=22, bevel=.0008), F)

def over():
    c = P(0, 21, 30); n = V((0, -.30, 1)).normalized(); F = frame(c, n)
    poly(F, [(-.128, -.026), (.128, -.026), (.146, -.010), (.146, .060), (-.146, .060), (-.146, -.010)], .040, 'panel', 'over', .0040, 3, -.052)
    rbox(F @ Matrix.Translation((0, .006, -.0125)), .224, .052, .0040, 'anod', 'over', .0016); 
    for s in (-1, 1):
        for y in (-.013, .025): bolt(F @ Matrix.Translation((s * .1045, y, -.0088)), .0024, 'over')
        for i in range(3):
            Q = F @ Matrix.Translation((s * (.052 + i * .0205), .004, -.0085)); move(lathe([(0, .0058), (.0026, .0058), (.0032, .0050)], 'alu', 'over', axis='z', n=6, bevel=.0002), Q); T = Q @ Matrix.Rotation((-.42 if (i + (s > 0)) % 2 else .42), 4, 'X'); move(lathe([(.002, .0017), (.0125, .0024), (.0155, .0026), (.0170, .0018)], 'alu', 'over', axis='z', n=16, bevel=0), T)
            label((('FUEL', 'O2', 'INTL') if s < 0 else ('NAV', 'STRB', 'COOL'))[i], Q @ Matrix.Translation((0, -.0150, 0)), .0046, 'over')
    # 中央名牌（字由遊戲貼上）與兩道滾花邊
    rbox(F @ Matrix.Translation((0, .004, -.0088)), .074, .030, .0030, 'shell', 'over', .0012)
    # 備用羅盤：吊在盒下
    K = F @ Matrix.Translation((0, -.046, -.018)); move(lathe([(-.022, .0160), (.000, .0205), (.0060, .0205), (.0072, .0185)], 'anod', 'over', axis='z', n=40, bevel=.0008), K); move(lathe([(.0040, .0180), (.0046, .0180)], 'glass', 'over', axis='z', n=40, bevel=0), K)
    for i in range(-4, 5): move(box(i * .0034, .001, .0052, .0005, .0070 if i % 2 == 0 else .0042, .0002, 'mark', 'over', 0), K)
    label('N', K @ Matrix.Translation((0, -.0070, .0050)), .0064, 'over'); move(box(0, .0085, .0054, .0010, .0050, .0002, 'glow', 'over', 0), K)
    rbox(F @ Matrix.Translation((0, -.0285, -.030)), .018, .010, .020, 'anod', 'over', .0012)

# ---------------------------------------------------------------- 側面主顯示器
CX, TILT, TOPY, BOT = 583, -.145, 344, 738
def Q(x, y, z=48): return P(x, y + (x - CX) * TILT, z)
def mfd():
    O = Q(CX, 541); ex = (Q(CX + 1, 541) - Q(CX - 1, 541)).normalized(); ey = (Q(CX, 540) - Q(CX, 542)); n = ex.cross(ey).normalized(); ey = n.cross(ex)
    F = Matrix(((ex.x, ey.x, n.x, O.x), (ex.y, ey.y, n.y, O.y), (ex.z, ey.z, n.z, O.z), (0, 0, 0, 1))); I = F.inverted()
    def l(x, y): q = I @ Q(x, y); return (q.x, q.y)
    x0, y0 = l(463, BOT); x1, y1 = l(703, TOPY); wL, wR = l(463, 541)[0], l(703, 541)[0]
    def quad(m, c=0):   # 顯示面外擴 m 公尺、切角 c
        a, b, d, e = [V((*l(*q), 0)) for q in ((463, BOT), (703, BOT), (703, TOPY), (463, TOPY))]; cc = (a + b + d + e) / 4; out = []; pts = [a, b, d, e]
        for i, p in enumerate(pts):
            u = (p - pts[i - 1]).normalized(); w = (pts[(i + 1) % 4] - p).normalized(); q = p + (u - w) * m
            if c: out += [q - u * c, q + w * c]
            else: out.append(q)
        return [(p.x, p.y) for p in out]
    G_z = .0062
    poly(F, quad(.004), .004, 'glass', 'mfd', 0, 1, G_z - .004)
    def ring(m0, m1, z0, d, mat, bev, c0=.003, c1=.008):
        o = section(quad(m1, c1), z0, z0 + d, mat, 'mfd', bev, 3); cut(o, section(quad(m0, c0), z0 - .02, z0 + d + .02, mat, bevel=0)); return move(o, F)
    ring(.002, .0105, G_z - .003, .0100, 'anod', .0010, .003, .006); ring(.0090, .0380, -.012, .0185, 'panel', .0026, .005, .016)
    poly(F, quad(.046, .024), .070, 'panel', 'mfd', .0060, 4, -.082); poly(F, quad(.050, .024), .010, 'cable', 'mfd', .0010, 2, -.022)
    A, B_, D, E = [V((*p, 0)) for p in quad(.0245)]
    # 兩側功能鍵與刻線、四角螺絲、上緣光感與亮度
    for a, b, k in ((A, E, 9), (B_, D, 9)):
        for i in range(k):
            p = a.lerp(b, (i + 1.1) / (k + 1.2)); u = (b - a).normalized(); T = F @ Matrix(((-u.y * -1, u.x, 0, p.x), (-u.x, u.y, 0, p.y), (0, 0, 1, .0064), (0, 0, 0, 1)))
            bezel(T, .0150, .0155, .0012, .0026, 'anod', 'mfd', .002, .0004); rbox(T, .0136, .0140, .0052, 'key', 'mfd', .0022, 3); move(box(0, 0, .0054, .0060, .0012, .0003, 'mark', 'mfd', 0), T)
    for p in (A, B_, D, E): bolt(F @ Matrix.Translation((p.x, p.y, .0062)), .0034, 'mfd', 'alu')
    u = (B_ - A).normalized()
    for i in range(6):
        p = A.lerp(B_, (i + 1) / 7); T = F @ Matrix(((u.x, -u.y, 0, p.x), (u.y, u.x, 0, p.y), (0, 0, 1, .0064), (0, 0, 0, 1)))
        if i in (0, 5):
            move(knurl((0, 0, .0085), .0100, .0150, 'anod', 'mfd', 'z', 28, .0008, 0), T); move(lathe([(.0158, .0094), (.0170, .0084), (.0170, .001)], 'alu', 'mfd', axis='z', n=30, bevel=.0002), T); move(box(0, .0055, .0171, .0012, .0060, .0004, 'mark', 'mfd', 0), T)
        else: bezel(T, .0195, .0135, .0012, .0026, 'anod', 'mfd', .002, .0004); rbox(T, .0180, .0120, .0050, 'key', 'mfd', .0020, 3); [label(w, S_ @ T @ Matrix.Translation((0, 0, .0053)) @ S_, .0056, 'over') for S_, w in ((Matrix.Identity(4), ('SMS', 'TGP', 'SYS', 'DIM')[i - 1]), (Matrix.Scale(-1, 4, (1, 0, 0)), ('BIT', 'NAV', 'MAP', 'AIR')[i - 1]))]
    # 遮光罩：黑皮包覆、縫線；下方支臂、線束、散熱鰭片、提把
    p0, p1 = [F @ V((*p, 0)) for p in quad(.040)[3:1:-1]]; t = (p1 - p0).normalized(); upv = n.cross(t).normalized(); upv = upv if upv.y > 0 else -upv
    fr = [(p0.lerp(p1, i / 16) + upv * (.004 + .010 * math.sin(math.pi * i / 16)), n, upv) for i in range(17)]
    lip = [(.058 + .007 * math.cos(a), .007 * math.sin(a)) for a in [math.radians(k) for k in range(-100, 101, 25)]]
    h = sweep(fr, lip + [(.0, .0100), (-.070, .004), (-.070, -.006), (.050, -.0070)], 'hide', 'mfd', bevel=0, name='hood'); h['soft'] = 1; T_ = bvh(h)
    for off in (.050, .006): seam(T_, [tuple(o + x * off + y * .012) for o, x, y in fr[1:-1:3]], 'mfd', r=.0010, pitch=.0062, ridge='hide', k=2)
    for i in range(14):
        p = V((*quad(.0475)[1], 0)).lerp(V((*quad(.0475)[2], 0)), .16 + i * .05); move(box(0, 0, 0, .0060, .0062, .042, 'anod', 'mfd', .0008), F @ Matrix.Translation((p.x, p.y, -.050)))
    q = F @ V((*quad(.02)[0], -.03)); w = F @ V((*quad(.02)[1], -.03))
    for a, b in ((q.lerp(w, .22), V((.40, -.66, -.52))), (q.lerp(w, .62), V((.60, -.70, -.50)))): tube([a, a + V((0, -.05, .01)), b], .0085, 'cable', 'mfd', 12, smooth=6)
if __name__ == '__main__':
    out = sys.argv[-1]; reset(); bow(); over(); mfd(); finalize(out + '/frame.glb', 2048)
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.parent and o.parent.name != 'over']:
        c = o.copy(); bpy.context.scene.collection.objects.link(c); c.parent = None; c.matrix_world = Matrix.Scale(-1, 4, (1, 0, 0)) @ o.matrix_world
    G.preview(out + '/frame', (0, 0, 0), (0, 0, -1), (0, .05, -.10), (.55, -.10, -.75), lens=14.5)
