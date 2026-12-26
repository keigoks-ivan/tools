# 兩種座艙視野共用的艙體：中央儀表台、扶手台、斜控制台、玻璃面板支架。
# 群組 dash／pane 用艙內座標（pane 只做右側，左側鏡像）；arm 右側艙內座標；console 用控制台自己的座標
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cabinlib import *
V = Vector
def sph(az, el, r=1.0):
    a, e = math.radians(az), math.radians(el); return V((r * math.cos(e) * math.sin(a), r * math.sin(e), -r * math.cos(e) * math.cos(a)))

# ---------------------------------------------------------------- 中央儀表台
# 顯示面：正對眼睛，涵蓋畫面底部中央（航電投影的字就落在這塊玻璃上）
Z = .64
def scr(u, v, d=0): return V((u * Z, v * Z, -Z)) - V((0, -.60, -1)).normalized() * d     # 用畫面正切值定位；d＝往眼睛突出
def dash():
    n = V((0, .60, 1)).normalized(); up = (0, 1, 0); c = scr(0, -.640); F = frame(c, n, up)
    W, H = .600, .118
    move(box(0, 0, -.004, W, H, .004, 'glass', 'dash', 0), F)
    bezel(F @ Matrix.Translation((0, 0, -.006)), W, H, .009, .012, 'anod', 'dash', .005, .0012)
    bezel(F @ Matrix.Translation((0, 0, -.022)), W + .018, H + .018, .030, .020, 'panel', 'dash', .008, .0022)
    # 兩側按鍵列、旋鈕
    for s in (-1, 1):
        for i in range(4):
            Q = F @ Matrix.Translation((s * (W / 2 + .0235), .038 - i * .0235, -.0025)); bezel(Q, .0165, .0150, .0014, .0030, 'anod', 'dash', .002, .0004); rbox(Q, .0148, .0132, .0052, 'key', 'dash', .0022, 3)
            label((('SMS', 'HUD', 'TGT', 'FLR') if s > 0 else ('ENG', 'NAV', 'DAT', 'BIT'))[i], Q @ Matrix.Translation((0, 0, .0053)), .0046, 'dash')
        for y in (-.052, .056): bolt(F @ Matrix.Translation((s * (W / 2 + .0375), y, -.002)), .0021, 'dash')
    for i in range(-3, 4): bolt(F @ Matrix.Translation((i * .092, H / 2 + .0225, -.002)), .0018, 'dash')
    # 防眩罩：黑皮包覆、翻邊、雙縫線；中央高、兩側順著收低
    top = [(-.500, -.545), (-.445, -.512), (-.36, -.499), (0, -.494), (.36, -.499), (.445, -.512), (.500, -.545)]
    P = spline([V((u, v, 0)) for u, v in top], 8); fr = []
    for i, q in enumerate(P):
        a, b = P[max(i - 1, 0)], P[min(i + 1, len(P) - 1)]; t = (b - a).normalized(); fr.append((scr(q.x, q.y, .030), V((-t.y * .0, 0, 1)), V((-t.y, t.x, 0))))
    lipp = [(.006 * math.cos(a) + .001, .006 * math.sin(a) + .001) for a in [math.radians(k) for k in range(-110, 91, 25)]]
    prof = lipp + [(-.030, .0050), (-.075, .0005), (-.130, -.012), (-.130, -.018), (-.030, -.0055), (-.004, -.0065)]
    h = sweep(fr, prof, 'hide', 'dash', bevel=0, name='hood'); h['soft'] = 1; T = bvh(h)
    for off in (.0105, .058):
        pts = [o + x * -off + y * .006 for o, x, y in fr[2:-2:4]]; seam(T, [tuple(p) for p in pts], 'dash', r=.0010, pitch=.0062, ridge='hide', k=2)
    # 兩翼：向下折到扶手台內側的側板，附斷路器與線束
    for s in (-1, 1):
        p = [scr(s * .500, -.545, .022), scr(s * .570, -.640, .030), scr(s * .600, -.80, .036), scr(s * .515, -.80, -.01), scr(s * .515, -.60, -.01)]
        bm = bmesh.new(); vs = [bm.verts.new(B(*q)) for q in p]; back = [bm.verts.new(B(*(q + V((0, -.004, -.055))))) for q in p]
        bm.faces.new(vs); bm.faces.new(back)
        for i in range(5): bm.faces.new((vs[i], vs[(i + 1) % 5], back[(i + 1) % 5], back[i]))
        obj('wing', bm, 'panel', 'dash', .0025, 3)
        tube([scr(s * .53, -.70, .035), scr(s * .56, -.66, .050), scr(s * .62, -.69, .046), scr(s * .68, -.80, .03)], .0052, 'cable', 'dash', 10, smooth=6)
        tube([scr(s * .53, -.73, .035), scr(s * .57, -.695, .052), scr(s * .63, -.73, .046), scr(s * .67, -.82, .03)], .0038, 'cable', 'dash', 10, smooth=6)

# ---------------------------------------------------------------- 玻璃面板的支架（右側）
R = 1.022
OUT_AZ, IN_AZ, LO, HI = 50.2, 31.6, -20.4, 17.4
def pane():
    def local(az, el, r=R): p = sph(az, el, r); return p, -p.normalized()
    # 外緣 U 形鋁槽：從底部一路抱到頂端
    path = [(33.2, LO), (38, LO), (43, LO), (47.6, LO), (49.4, LO + .9), (OUT_AZ, LO + 2.8), (OUT_AZ, -12), (OUT_AZ, -4), (OUT_AZ, 4), (OUT_AZ, 11), (OUT_AZ, HI - 2.6), (49.2, HI - .7), (47.4, HI), (44.6, HI)]
    P = spline([V((a, e, 0)) for a, e in path], 5); fr = []
    for i, q in enumerate(P):
        p, n = local(q.x, q.y); a, b = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]; t = (sph(b.x, b.y, R) - sph(a.x, a.y, R)).normalized(); fr.append((p, n, n.cross(t)))
    U = [(-.0085, -.0052), (.0075, -.0052), (.0085, -.0040), (.0085, .0028), (.0060, .0044), (.0034, .0044), (.0034, -.0004), (-.0034, -.0004), (-.0034, .0044), (-.0072, .0044), (-.0085, .0028)]
    sweep(fr, [(u, -v) for u, v in U], 'anod', 'pane', bevel=.0006, seg=2, name='channel')
    sweep(fr[6:-4], [(u * .55 - .0002, .0052 + v * .5) for u, v in ((-.004, 0), (.004, 0), (.004, .003), (-.004, .003))], 'trim', 'pane', bevel=.0004, name='pin')
    for a, e in ((36, LO), (41.5, LO), (46.4, LO), (OUT_AZ, -15), (OUT_AZ, -8), (OUT_AZ, -.5), (OUT_AZ, 6.5), (OUT_AZ, 12.6)):
        p, n = local(a, e); bolt(frame(p + n * .0082, n), .0019, 'pane', 'alu')
    # 夾具三處：壓住玻璃的方塊與手擰螺帽
    for a, e, w, h in ((39.2, LO + .55, .040, .020), (OUT_AZ - .55, -11, .017, .046), (OUT_AZ - .55, 9.4, .017, .040)):
        p, n = local(a, e); F = frame(p, n); rbox(F @ Matrix.Translation((0, 0, .0030)), w, h, .0085, 'panel', 'pane', .0022, 3); rbox(F @ Matrix.Translation((0, 0, -.0115)), w, h, .0085, 'panel', 'pane', .0022, 3)
        K = F @ Matrix.Translation((0, 0, .0115)); move(knurl((0, 0, .0030), .0062, .0060, 'alu', 'pane', 'z', 22, .0006), K); bolt(K @ Matrix.Translation((0, 0, .0058)), .0022, 'pane')
    # 投影模組：掛在玻璃下緣，斜著往上照
    p, n = local(43.4, LO - 1.5); F = frame(p + n * .012, n)
    poly(F, [(-.050, -.012), (.050, -.012), (.058, -.004), (.058, .012), (.046, .018), (-.046, .018), (-.058, .012), (-.058, -.004)], .026, 'panel', 'pane', .0024, 3, -.016)
    rbox(F @ Matrix.Translation((0, .003, .0100)), .074, .0155, .0030, 'shell', 'pane', .0012); bezel(F @ Matrix.Translation((-.012, .003, .0128)), .032, .0072, .0018, .0020, 'anod', 'pane', .0025, .0005)
    move(box(0, 0, 0, .031, .0064, .0010, 'glow', 'pane', 0), F @ Matrix.Translation((-.012, .003, .0134)))
    label('PROJ 2', F @ Matrix.Translation((.021, .003, .0130)), .0050, 'pane')
    for i in range(7): move(box(0, 0, 0, .0022, .0100, .004, 'cable', 'pane', .0004), F @ Matrix.Translation((.0585, -.003 + 0, -.012 + i * .0036)))
    for s in (-1, 1): bolt(F @ Matrix.Translation((s * .0415, .003, .0128)), .0018, 'pane')
    # 雙節支臂：從扶手台外側升起，兩個關節各有鎖緊旋鈕
    top = p + n * -.006 + V((0, -.016, 0)); mid = V((.660, -.520, -.560)); bot = V((.520, -.640, -.420))
    for a, b, w0, w1 in ((top, mid, .030, .034), (mid, bot, .034, .040)):
        d = (b - a).normalized(); L = (b - a).length; F = frame(a, -d, (.7, .1, .7)); o = poly(F, [(-w0 / 2, -.011), (w0 / 2, -.011), (w0 / 2, .011), (-w0 / 2, .011)], -L, 'shell', 'pane', .0040, 3)
        poly(F @ Matrix.Translation((0, .0115, -L * .5)), rrect(w0 * .5, .002, .0009), L * .62, 'cable', 'pane', .0004, 1, -L * .31)
    for q, r in ((top + V((0, -.004, 0)), .0195), (mid, .0225)):
        F = frame(q - V((.35, .1, 1)).normalized() * -.016, (-.35, .15, 1)); move(lathe([(-.034, r), (-.002, r), (0, r * .93), (.0015, r * .60), (.0060, r * .56), (.0070, r * .48)], 'anod', 'pane', axis='z', n=40, bevel=.0008), F); bolt(F @ Matrix.Translation((0, 0, .0070)), .0036, 'pane', 'alu')
        for i in range(12): a = i * math.pi / 6; move(box(0, 0, 0, .0022, .0050, .002, 'mark' if i % 3 == 0 else 'alu', 'pane', 0), F @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, r * .80, .0004)))
    tube([p + n * .000 + V((.052, -.012, 0)), p + V((.075, -.05, .04)), mid + V((.040, .030, .0)), mid + V((.030, -.03, .05)), bot + V((.03, 0, .03))], .0050, 'cable', 'pane', 10, smooth=7)
    tube([p + n * .004 + V((.050, -.014, 0)), p + V((.062, -.06, .05)), mid + V((.034, .020, .02)), mid + V((.022, -.04, .06)), bot + V((.02, 0, .04))], .0034, 'cable', 'pane', 8, smooth=7)

# ---------------------------------------------------------------- 扶手台（右側，艙內座標；左側鏡像）
def arm():
    X = .30
    section([(X - .070, -.560), (X + .070, -.560), (X + .078, -.548), (X + .078, -.497), (X + .070, -.484), (X - .066, -.484), (X - .074, -.494), (X - .074, -.548)], -.605, -.105, 'panel', 'arm', .0030, 3)
    # 上蓋：後段黑皮扶手墊，前段烤漆板；中間分件線
    pad_ = section([(X - .052, -.485), (X + .058, -.485), (X + .064, -.478), (X + .058, -.4665), (X + .030, -.4640), (X - .026, -.4640), (X - .050, -.4665), (X - .058, -.478)], -.395, -.120, 'hide', 'arm', .0050, 4); T = bvh(pad_)
    for x in (X - .040, X + .046): seam(T, [(x, -.460, z) for z in (-.385, -.30, -.22, -.13)], 'arm', r=.0010, pitch=.0066, ridge='hide', k=2)
    plate([(X - .060, -.602), (X + .066, -.602), (X + .072, -.590), (X + .072, -.402), (X - .066, -.402), (X - .066, -.590)], -.486, -.4705, 'shell', 'arm', .0016, 3)
    for z in (-.412, -.592):
        for x in (X - .054, X + .060): bolt(frame((x, -.4705, z), (0, 1, 0), (0, 0, -1)), .0021, 'arm')
    F = frame((X - .046, -.4704, -.426), (0, 1, 0), (0, 0, -1)); label('NO STEP', F @ Matrix.Translation((.006, 0, 0)), .0060, 'arm')
    # 內側面：線束槽、散熱孔、掛鉤；外側面：飾條、維修把手
    for i in range(9): box(X - .0745, -.522, -.150 - i * .0135, .002, .024, .0060, 'cable', 'arm', .0006)
    box(X + .0785, -.508, -.330, .0028, .0110, .300, 'trim', 'arm', .0010)
    tube([(X + .078, -.532, -.20), (X + .098, -.532, -.205), (X + .098, -.532, -.285), (X + .078, -.532, -.29)], .0045, 'alu', 'arm', 10, smooth=4)
    for z in (-.14, -.24, -.34, -.44, -.54): bolt(frame((X - .0742, -.500, z), (-1, 0, 0)), .0018, 'arm')
    # 內緣燈條的鋁槽（燈條本身由遊戲發光）
    box(X - .068, -.4685, -.350, .0100, .0040, .440, 'anod', 'arm', .0010); box(X - .068, -.4662, -.350, .0042, .0010, .420, 'glow', 'arm', 0)
    # 桿座圓盤
    lathe([(-.0170, .0560), (-.0050, .0560), (-.0030, .0535), (-.0030, .0400)], 'anod', 'arm', at=(X, -.4655, -.51), axis='y', n=56, bevel=.0008)
    lathe([(-.0028, .0515), (-.0016, .0515), (-.0016, .0490), (-.0028, .0490)], 'glow', 'arm', at=(X, -.4660, -.51), axis='y', n=56, bevel=0)

# ---------------------------------------------------------------- 斜控制台（自己的座標：頂面 +Y、前方 −Z；右側，左側鏡像）
def console():
    plate([(-.066, -.128), (.066, -.128), (.082, -.112), (.082, .112), (.072, .124), (-.072, .124), (-.082, .112), (-.082, -.112)], -.052, -.004, 'panel', 'console', .0045, 4)
    plate([(-.062, -.122), (.062, -.122), (.0755, -.108), (.0755, .108), (.066, .118), (-.066, .118), (-.0755, .108), (-.0755, -.108)], -.006, .0050, 'panel', 'console', .0016, 3)
    plate([(.0765, -.104), (.0865, -.096), (.0865, .100), (.0765, .108)], -.046, .0090, 'shell', 'console', .0024, 3)
    plate([(-.056, -.1345), (.056, -.1345), (.066, -.1255), (-.066, -.1255)], -.040, .0080, 'shell', 'console', .0020, 3); box(0, .0084, -.1295, .096, .0010, .0030, 'trim', 'console', .0004)
    TOP = frame((0, .0050, 0), (0, 1, 0), (0, 0, -1))
    def at(x, z, h=0): return TOP @ Matrix.Translation((x, -z, h))
    # 分件線、丟失防止螺絲
    for z in (-.0865, .0495): box(0, .0052, z, .150, .0008, .0014, 'cable', 'console', 0)
    for z in (-.106, .106):
        for x in (-.0665, .0665): bolt(at(x, z), .0024, 'console', 'anod', 'x')
    # 小螢幕框＋四顆軟鍵
    bezel(at(0, -.060), .1210, .0310, .0060, .0055, 'anod', 'console', .0025, .0010)
    for i in range(4): rbox(at(-.045 + i * .030, -.0325), .0130, .0062, .0040, 'key', 'console', .0014)
    # 按鍵矩陣：鋁格柵＋鍵帽（字樣由遊戲貼上並背光）
    g = rbox(at(0, .003), .1385, .0460, .0026, 'anod', 'console', .0010)
    for i in range(6):
        for j in range(2):
            x, z = -.056 + i * .0224, -.008 + j * .022; bezel(at(x, z, .0024), .0186, .0156, .0008, .0016, 'panel', 'console', .0020, .0003); rbox(at(x, z), .0176, .0146, .0079, 'key', 'console', .0026, 3)
    # 指示燈座
    rbox(at(0, .036), .0860, .0120, .0014, 'anod', 'console', .0006)
    for i in range(5): bezel(at(-.032 + i * .016, .036, .0012), .0118, .0070, .0009, .0022, 'anod', 'console', .0012, .0003)
    # 旋鈕：滾花鋁鈕＋刻度盤
    K = at(-.042, -.1025); move(lathe([(0, .0150), (.0010, .0150)], 'anod', 'console', axis='z', n=36, bevel=.0002), K)
    for i in range(11): a = math.radians(-140 + 28 * i); move(box(0, .0133, .0011, .0006 if i % 5 else .0010, .0018, .0003, 'mark', 'console', 0), K @ Matrix.Rotation(-a, 4, 'Z'))
    move(knurl((0, 0, .0075), .0092, .0125, 'anod', 'console', 'z', 26, .0007, 0), K); move(lathe([(.0136, .0088), (.0144, .0080), (.0144, .0010)], 'alu', 'console', axis='z', n=30, bevel=.0002), K); move(box(.0000, .0052, .0145, .0012, .0056, .0006, 'mark', 'console', 0), K @ Matrix.Rotation(-.6, 4, 'Z'))
    # 警示標、護欄、側面通風與接頭
    for s in (-1, 1): tube([(s * .0735, .0040, .060), (s * .0735, .0190, .064), (s * .0735, .0190, .108), (s * .0735, .0040, .112)], .0020, 'alu', 'console', 10, smooth=4)
    for i in range(8): box(-.0826, -.026, -.080 + i * .0100, .002, .022, .0046, 'cable', 'console', .0005)
    C = frame((-.0820, -.026, .050), (-1, 0, 0)); move(lathe([(0, .0130), (.0060, .0130), (.0066, .0115), (.0140, .0115), (.0148, .0100), (.0240, .0080)], 'alu', 'console', axis='z', n=28, bevel=.0004), C)
    tube([(-.104, -.026, .050), (-.120, -.030, .056), (-.128, -.058, .080), (-.122, -.090, .110)], .0062, 'cable', 'console', 10, smooth=6)
if __name__ == '__main__':
    out = sys.argv[-1]; reset(); dash(); pane(); arm(); console()
    import cabinlib; cabinlib.DENSITY.update({'pane': .8, 'arm': .85}); finalize(out + '/cabin.glb', 2048)
    # 組合預覽：控制台放到定位、鏡像另一側，從駕駛員的眼睛看
    e = bpy.data.objects['console']; e.matrix_world = B4 @ (Matrix.Translation((.4, -.49, -.74)) @ Matrix.Rotation(-.45, 4, 'Y') @ Matrix.Rotation(.28, 4, 'X')) @ B4.inverted()
    bpy.context.view_layer.update()
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.parent and o.parent.name != 'dash']:
        c = o.copy(); bpy.context.scene.collection.objects.link(c); c.parent = None; c.matrix_world = Matrix.Scale(-1, 4, (1, 0, 0)) @ o.matrix_world
    G.preview(out + '/cabin', (0, 0, 0), (0, -.12, -1), (.12, .02, -.30), (.42, -.42, -.74), lens=16)
