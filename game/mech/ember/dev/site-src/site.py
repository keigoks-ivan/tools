# 工地的模型：卡車頭工程機甲、大樓骨架、樓板碎塊、鷹架、塔吊、破碎機、拆樓機
#   blender -b -P site.py -- 輸出.bin        機器一律面向 -Y（進遊戲後是 +Z）
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from kit import *
from kit import R, P
OR, OD, ST, DK, CY = (.60, .155, .032), (.40, .10, .028), (.30, .30, .29), (.055, .055, .058), (.62, .62, .62)
CON, COD = (.40, .375, .335), (.29, .27, .24)
YE, YD, BK = (.62, .40, .05), (.36, .23, .04), (.03, .03, .032)
def bolt(k, p, r=.05, c=ST, ax='y'): d = {'y': (0, -.05, 0), 'x': (.05, 0, 0), 'z': (0, 0, .05)}[ax]; k.cyl(p, tuple(a + b for a, b in zip(p, d)), r, c, n=6)
def piston(k, a, b, r, M=None): a, b = V(a), V(b); m = a.lerp(b, .55); k.cyl(a, m, r, DK, n=12, M=M); k.cyl(m, b, r * .62, CY, n=10, M=M); k.cyl(a + (a - b).normalized() * .02, a.lerp(b, .06), r * 1.3, ST, n=10, M=M)
def hose(k, pts, r=.035, c=BK, n=7):
    q = [V(p) for p in pts]
    for i in range(len(q) - 1):
        p0, p1, p2, p3 = q[max(0, i - 1)], q[i], q[i + 1], q[min(len(q) - 1, i + 2)]; L = p1
        for j in range(1, n + 1): t = j / n; p = .5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3); k.cyl(L, p, r, c, n=6, cap=False); L = p
def plate(k, pts, t, col, ax='x', at0=0, M=None):   # 側面輪廓往兩邊拉出厚度；pts＝(前後, 上下)
    n = len(pts); vs = [((at0 + s * t / 2, a, b) if ax == 'x' else (a, at0 + s * t / 2, b)) for s in (-1, 1) for a, b in pts]
    k.add(vs, [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], col, M)
# ---------------------------------------------------------------- 卡車頭
W0, W1, D0, D1 = 1.70, 1.46, 1.22, 1.02
def rnd_(v): return 1 - max(0, .10 - v) * 1.5 - max(0, (v - .88) / .12) ** 2 * .24
def dims(v): return (W0 + (W1 - W0) * v) * rnd_(v), (D0 + (D1 - D0) * v) * rnd_(v), .05 + v * 2.55
def shell(u, v):
    a = u * math.tau; w, d, z = dims(v); c, s = math.cos(a), math.sin(a); e = .42; return (math.copysign(abs(c) ** e, c) * w, math.copysign(abs(s) ** e, s) * d, z)
def face(q, v, off=0):   # 正面：q＝左右 -1..1
    w, d, z = dims(v); return (q * w, -(1 - min(.999, abs(q)) ** 4.76) ** .21 * d - off, z)
def side(q, v, sg, off=0): w, d, z = dims(v); return (sg * ((1 - min(.999, abs(q)) ** 4.76) ** .21 * w + off), q * d, z)
k = Kit(); k.grid(72, 26, shell, OR, None); k.box((0, 0, 2.52), (2.2, 1.5, .1), OR); k.box((0, 0, .14), (2.7, 1.9, .12), DK)
fr = lambda a, b, c, d, w, col=DK: [k.bar(face(p[0], p[1], .015), face(q_[0], q_[1], .015), w, w, col) for p, q_ in (((a, c), (b, c)), ((a, d), (b, d)), ((a, c), (a, d)), ((b, c), (b, d)))]
for i in range(10): u0, u1 = -.8 + i * .16, -.64 + i * .16; [k.bar(face(u0, v, .02), face(u1, v, .02), .055, .055, DK) for v in (.50, .87)]
for q in (-.8, .8): k.bar(face(q, .50, .02), face(q, .87, .02), .07, .06, DK)
for i in range(9): v = .13 + i * .032; [k.bar(face(-.46 + j * .23, v, .035), face(-.23 + j * .23, v, .035), .035, .05, (.022, .022, .024)) for j in range(4)]
k.grid(6, 4, lambda u, v: face(-.48 + u * .96, .11 + v * .31, .012), (.018, .018, .02), None)
for s in (-1, 1):
    p = V(face(s * .70, .28, 0)); k.cyl(p + V((0, .1, 0)), p + V((0, -.10, 0)), .215, ST, n=20); k.cyl(p + V((0, -.09, 0)), p + V((0, -.125, 0)), .18, (.86, .80, .62), n=20); k.box(face(s * .72, .42, .02), (.24, .06, .1), (.65, .25, .03))
    for v in (.48, .88): k.bar(side(-.7, v, s, .015), side(.45, v, s, .015), .05, .05, DK)
    for q in (-.7, .45): k.bar(side(q, .48, s, .015), side(q, .88, s, .015), .05, .05, DK)
    k.bar(side(-.72, .08, s, .012), side(-.72, .5, s, .012), .02, .02, OD); k.bar(side(.5, .08, s, .012), side(.5, .9, s, .012), .02, .02, OD); k.box(side(.32, .42, s, .04), (.05, .22, .05), CY)
    k.bar(side(-.85, .62, s, 0), V(side(-.95, .7, s, .42)), .035, .035, DK); k.box(V(side(-.98, .66, s, .46)), (.10, .06, .52), DK, bevel=.02); k.bar(side(-.7, .08, s, .1), side(.4, .08, s, .1), .26, .06, ST)
    k.bar(face(s * .14, .505, .05), face(s * .62, .70, .06), .025, .02, BK); k.bar(face(s * .40, .60, .065), face(s * .80, .80, .065), .03, .02, BK)
    [bolt(k, face(s * .9, .16 + i * .09, .01), .022) for i in range(4)]
k.cyl(face(0, .455, .0), face(0, .455, .05), .075, CY, n=16); k.box((0, -1.12, .16), (3.1, .26, .26), ST, bevel=.06); [k.box((s * 1.0, -1.27, .16), (.3, .04, .12), (.55, .10, .05)) for s in (-1, 1)]
k.box((0, -.52, 2.78), (1.5, .42, .30), OR, bevel=.06); [k.box((s * .38, -.745, 2.78), (.52, .05, .2), (.86, .80, .62)) for s in (-1, 1)]; k.cyl((1.05, .1, 2.55), (1.05, .1, 2.70), .11, DK, n=12); k.cyl((1.05, .1, 2.70), (1.05, .1, 2.92), .10, (.85, .38, .02), r1=.075, n=14); k.cyl((-.6, .5, 2.55), (-.72, .7, 4.3), .012, BK, n=4)
k.cyl((-1.05, .95, 1.0), (-1.05, .95, 3.5), .12, RUST[0], n=12); k.cyl((-1.05, .95, 1.3), (-1.05, .95, 2.4), .19, ST, n=14); k.box((0, 1.22, 1.15), (2.2, .4, 1.6), DK, bevel=.08); [k.box((0, 1.43, .55 + i * .16), (1.7, .04, .07), ST) for i in range(8)]
for i in range(18): u = rr(0, 1); v = rr(.1, .45); c = jit(R.choice([OD, (.5, .16, .05), RUST[1]])); p = V(shell(u, v)); k.box(p * 1.004, (rr(.1, .3), rr(.1, .3), rr(.08, .3)), c) if R.random() < .3 else None
put('cab', k, None, False)
k = Kit(); k.grid(22, 6, lambda u, v: face(-.79 + u * 1.58, .505 + v * .36, .004), (.02, .025, .028), None); [k.grid(6, 5, lambda u, v: side(-.69 + u * 1.13, .485 + v * .39, s, .004), (.02, .025, .028), None) for s in (-1, 1)]; put('cabGlass', k, None, False)
# 駕駛艙裡面：眼睛在原點
k = Kit(); IN, IT = (.115, .10, .088), (.055, .050, .046)
k.box((0, -.92, -.74), (3.0, .62, .34), IN, rot=(.12, 0, 0), bevel=.08); k.box((0, -.70, -.60), (1.5, .16, .30), IT, rot=(-.5, 0, 0), bevel=.04); k.box((0, -1.2, -.57), (3.1, .3, .05), IT, rot=(.1, 0, 0))
for i, x in enumerate((-.56, -.28, 0, .28, .56)): r = .105 if i % 2 else .13; p = V((x, -.63, -.55)); d = V((0, .055, .045)); k.cyl(p, p + d, r, DK, n=20); k.cyl(p + d * .9, p + d * 1.05, r * .84, (.62, .60, .50), n=20); a = -1.9 + i * .8; k.bar(p + d * 1.12, p + d * 1.12 + V((math.sin(a) * r * .7, -math.cos(a) * .04 * r, math.cos(a) * r * .55)), .012, .006, (.6, .05, .02))
for i in range(9): k.box((-1.3 + i * .09, -.66, -.60 - (i % 2) * .08), (.05, .04, .04), R.choice([(.6, .1, .04), (.7, .5, .1), (.2, .45, .2), (.5, .5, .5)]))
for s in (-1, 1):
    k.bar((s * 1.44, -1.22, -.56), (s * 1.36, -1.02, .86), .07, .12, IN); k.bar((s * 1.42, .1, -.50), (s * 1.36, .1, .86), .08, .12, IN); k.bar((s * 1.42, -1.2, -.58), (s * 1.46, .2, -.58), .12, .16, IN); k.bar((s * 1.36, -1.04, .86), (s * 1.38, .2, .88), .10, .10, IN); k.box((s * 1.46, -.5, -1.0), (.1, 1.6, .95), IN)
    k.box((s * .98, -.40, -.62), (.32, .55, .2), IT, bevel=.05); k.bar((s * .98, -.45, -.52), (s * .96, -.56, -.20), .035, .035, DK); k.cyl((s * .96, -.55, -.22), (s * .955, -.585, -.10), .045, BK, r1=.055, n=12)
k.bar((-1.36, -1.04, .86), (1.36, -1.04, .86), .11, .10, IN); k.box((0, -.4, .96), (2.8, 1.6, .06), IN); [k.bar((-1.3, y, .91), (1.3, y, .91), .05, .06, IT) for y in (-.7, -.2)]; k.box((0, -.95, .77), (.34, .05, .10), BK, rot=(.35, 0, 0)); k.cyl((-1.12, -1.02, .80), (-1.13, -1.02, .60), .006, BK, n=4); k.box((-1.13, -1.02, .52), (.11, .02, .15), (.55, .42, .22), rot=(0, .1, 0))
k.box((.72, -1.12, -.49), (.16, .14, .1), (.5, .08, .05), bevel=.02); k.cyl((.45, -1.1, -.55), (.45, -1.1, -.42), .045, (.75, .73, .66), n=12); hose(k, [(-1.3, -.9, .86), (-1.0, -.95, .80), (-.5, -.9, .86), (.1, -.93, .82)], .014)
put('cockpit', k, None, False)
k = Kit(); n = 28; [k.bar((math.cos(i / n * math.tau) * .27, 0, math.sin(i / n * math.tau) * .27), (math.cos((i + 1.1) / n * math.tau) * .27, 0, math.sin((i + 1.1) / n * math.tau) * .27), .034, .034, BK) for i in range(n)]; [k.bar((0, .02, 0), (math.cos(a) * .27, 0, math.sin(a) * .27), .04, .018, DK) for a in (.35, 2.79, 4.71)]; k.cyl((0, .05, 0), (0, -.03, 0), .065, IT, n=14); k.cyl((0, -.02, 0), (0, -.30, 0), .03, DK, n=10); put('wheel', k, None, False)
k = Kit(); hub = V((.55, 0, .42))
for i in range(11):
    a = i / 11 * math.tau + rr(-.2, .2); p = hub.copy(); L = rr(.18, .75); m = 5
    for j in range(m): a += rr(-.3, .3); q = p + V((math.cos(a) * L / m, 0, math.sin(a) * L / m)); k.bar(p, q, .004 * (1 - j / m) + .0015, .002, (.9, .93, .95)); p = q
for r in (.07, .15): k_ = 12; [k.bar(hub + V((math.cos(i / k_ * math.tau) * r * rr(.9, 1.1), 0, math.sin(i / k_ * math.tau) * r)), hub + V((math.cos((i + 1) / k_ * math.tau) * r * rr(.9, 1.1), 0, math.sin((i + 1) / k_ * math.tau) * r)), .003, .002, (.9, .93, .95)) for i in range(k_) if R.random() < .75]
put('crack', k, None, False)
# 骨盆：原點在髖軸中心
k = Kit(); k.box((0, 0, .1), (1.15, 1.0, .75), ST, bevel=.16); plate(k, [(-.62, .35), (-.72, -.1), (-.45, -.75), (.3, -.8), (.5, .3)], .82, DK); k.box((0, -.70, .02), (.5, .06, .22), BK); k.cyl((-1.35, 0, 0), (1.35, 0, 0), .24, DK, n=18); k.cyl((0, 0, .4), (0, 0, .85), .62, DK, r1=.8, n=24); [k.cyl((s * .62, 0, 0), (s * .86, 0, 0), .40, ST, n=22) for s in (-1, 1)]; [k.box((s * .8, -.45, .55), (.5, .28, .3), OR, bevel=.06) for s in (-1, 1)]
hose(k, [(.4, -.5, .5), (.75, -.65, .2), (.9, -.4, -.1), (1.1, -.1, .0)], .04); hose(k, [(-.4, -.5, .5), (-.7, -.7, .1), (-.95, -.4, -.05), (-1.1, -.1, .0)], .04); put('pelvis', k, None, False)
def leg(sg):
    k = Kit()   # 大腿：原點在髖，膝在 z=-2.0
    for s in (-1, 1): plate(k, [(-.42, .42), (-.55, -.05), (-.44, -1.1), (-.34, -2.1), (0, -2.32), (.34, -2.1), (.46, -1.0), (.5, .1), (.3, .45)], .10, ST, at0=s * .34)
    k.box((0, .02, -.95), (.58, .62, 1.75), DK, bevel=.1); piston(k, (0, -.50, -.15), (0, -.42, -1.85), .11); piston(k, (0, .55, -.2), (0, .40, -1.8), .08)
    k.cyl((-.46, 0, 0), (.46, 0, 0), .42, ST, n=24); k.cyl((-.5, 0, 0), (.5, 0, 0), .2, DK, n=16); [bolt(k, (sg * .39 + (0 if sg > 0 else -.05), math.cos(a) * .3, math.sin(a) * .3), .035, CY, 'x') for a in [i * math.tau / 8 for i in range(8)]]
    for i in range(24): k.box((-sg * .44, .30 + .05 * math.sin(i), .2 - i * .095), (.05, .07, .065), BK)
    return k
for s, n in ((1, 'thighL'), (-1, 'thighR')): put(n, leg(s), None, False)
k = Kit()   # 小腿：原點在膝，踝在 z=-1.95
def ring(z, wx, wy, y0): return [(sx * wx * a, y0 + sy * wy * b, z) for sx, sy, a, b in ((-1, -1, .72, 1), (1, -1, .72, 1), (1, -1, 1, .62), (1, 1, 1, .7), (1, 1, .74, 1), (-1, 1, .74, 1), (-1, 1, 1, .7), (-1, -1, 1, .62))]
RG = [ring(.36, .40, .38, -.08), ring(.05, .50, .56, -.06), ring(-.9, .58, .62, 0), ring(-1.55, .66, .68, .02), ring(-1.78, .60, .60, .02)]; k.add([p for r in RG for p in r], [tuple(range(8)), tuple(range(39, 31, -1))] + [(a * 8 + i, a * 8 + (i + 1) % 8, a * 8 + 8 + (i + 1) % 8, a * 8 + 8 + i)[::-1] for a in range(4) for i in range(8)], OR)
k.cyl((-.66, 0, 0), (.66, 0, 0), .30, DK, n=20); [k.cyl((s * .64, 0, 0), (s * .74, 0, 0), .24, ST, n=18) for s in (-1, 1)]; k.box((0, -.63, -.62), (.34, .1, .5), BK); [k.cyl((-.14, -.69, -.45 - i * .11), (.14, -.69, -.45 - i * .11), .045, CY, n=10) for i in range(4)]; k.box((0, -.70, -1.35), (.62, .08, .3), DK, bevel=.02); k.cyl((0, -.76, -1.35), (0, -.70, -1.35), .10, CY, n=14)
for s in (-1, 1): k.bar((s * .59, -.1, -.4), (s * .69, -.1, -1.5), .05, .5, OD); [bolt(k, (s * .60 - (.05 if s < 0 else 0), -.28 + .36 * (i % 2), -.5 - .28 * (i // 2)), .04, CY, 'x') for i in range(6)]
k.cyl((.74, .15, -1.55), (.94, .15, -1.55), .34, BK, n=22); k.cyl((.92, .15, -1.55), (.97, .15, -1.55), .18, ST, n=16); hose(k, [(-.55, -.3, .1), (-.86, -.35, -.3), (-.84, -.3, -.8), (-.62, -.25, -1.1)], .035); piston(k, (0, .62, -.5), (0, .5, -1.75), .09); k.cyl((0, 0, -1.7), (0, 0, -2.0), .28, DK, n=16); put('shin', k, None, False)
k = Kit()   # 腳：原點在踝，腳底 z=-.42
n = 16; vs = []; fs = []
for j, (r, z) in enumerate(((1, -.34), (.96, -.2), (.8, .02), (.5, .16), (.2, .2))): vs += [(math.cos(i / n * math.tau) * .72 * r, -.12 + math.sin(i / n * math.tau) * .98 * r, z) for i in range(n)]
for j in range(4): fs += [(j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i) for i in range(n)]
k.add(vs, fs + [tuple(range(4 * n, 5 * n))], ST); k.box((0, -.12, -.38), (1.62, 2.1, .10), DK, bevel=.24); [k.box((x, -1.12, -.30), (.36, .34, .2), OD, bevel=.04) for x in (-.45, 0, .45)]; k.cyl((-.4, 0, 0), (.4, 0, 0), .2, DK, n=14); [bolt(k, (.62 * math.cos(a), -.12 + .86 * math.sin(a), -.24), .04, RUST[0], 'z') for a in [i * math.tau / 12 for i in range(12)]]; put('foot', k, None, False)
for sg, nm in ((1, 'armL'), (-1, 'armR')):   # 上臂：原點在肩，肘在 z=-2.1；外側是 sg
    k = Kit(); k.box((sg * .42, 0, .16), (1.02, 1.25, 1.12), OR, bevel=.16); k.box((sg * .42, 0, .76), (.8, 1.0, .1), OD, bevel=.1); k.cyl((sg * -.45, 0, 0), (sg * .0, 0, 0), .34, DK, n=20); k.cyl((sg * .42, -.64, .2), (sg * .42, -.69, .2), .24, ST, n=20); [k.box((sg * .42, -.70, .08 + i * .08), (.36, .02, .03), DK) for i in range(4)]; [bolt(k, (sg * .42 + a * .4, -.62, .16 + b * .42), .045, CY) for a in (-1, 1) for b in (-1, 1)]
    k.box((sg * .42, 0, -1.1), (.46, .5, 1.75), DK, bevel=.08); [k.box((sg * .42, 0, -.6 - i * .16), (.56, .6, .05), ST, bevel=.05) for i in range(7)]; [piston(k, (sg * .42 + s * .3, -.22, -.35), (sg * .42 + s * .3, -.18, -1.95), .085) for s in (-1, 1)]; k.cyl((sg * .42 - .42, 0, -2.1), (sg * .42 + .42, 0, -2.1), .30, ST, n=20); hose(k, [(sg * .1, .4, .2), (sg * -.05, .55, -.6), (sg * .15, .45, -1.4), (sg * .3, .3, -2.0)], .045); put(nm, k, None, False)
def fore(tool):   # 前臂：原點在肘，手腕在 z=-1.9
    k = Kit(); RG = [ring(.42, .36, .36, 0), ring(.2, .50, .50, 0), ring(-1.2, .56, .54, 0), ring(-1.62, .44, .44, 0)]; k.add([p for r in RG for p in r], [tuple(range(8)), tuple(range(31, 23, -1))] + [(a * 8 + i, a * 8 + (i + 1) % 8, a * 8 + 8 + (i + 1) % 8, a * 8 + 8 + i)[::-1] for a in range(3) for i in range(8)], OR)
    k.cyl((-.56, 0, 0), (.56, 0, 0), .28, DK, n=18); k.box((0, -.56, -.6), (.46, .05, .3), (.70, .66, .55)); k.box((0, .55, -.55), (.6, .12, 1.0), OD, bevel=.03); [k.box((s * .57, 0, -.6), (.05, .5, .8), OD, bevel=.02) for s in (-1, 1)]; [bolt(k, (a * .36, -.52, -.1 - i * .5), .04, CY) for a in (-1, 1) for i in range(3)]
    for i in range(6): k.box((-.36 + i * .145, -.535, -1.05), (.075, .02, .2), (.03, .03, .03) if i % 2 else (.65, .42, .04), rot=(0, .5, 0))
    k.cyl((0, 0, -1.6), (0, 0, -1.92), .34, DK, n=20); hose(k, [(.3, .5, .2), (.62, .6, -.5), (.5, .5, -1.2), (.25, .25, -1.8)], .04); return k
put('foreL', fore(0), None, False); put('foreR', fore(1), None, False)
k = Kit()   # 鑽頭：原點在手腕，往 -Z 伸；轉軸是 Z
k.cyl((0, 0, 0), (0, 0, -.34), .40, ST, n=24); k.cyl((0, 0, -.34), (0, 0, -.44), .47, DK, n=24); n = 150; T = 4.6; HL = 2.3
rad = lambda u: .43 * (1 - u) ** .62 + .02
k.grid(18, 16, lambda u, v: (math.cos(-u * math.tau) * rad(v) * .62, math.sin(-u * math.tau) * rad(v) * .62, -.44 - v * HL), (.17, .17, .175), None)
for i in range(n):
    u0, u1 = i / n, (i + 1) / n; a0, a1 = u0 * T * math.tau, u1 * T * math.tau; p = lambda a, u, f, h: (math.cos(a) * rad(u) * f, math.sin(a) * rad(u) * f, -.44 - u * HL + h)
    k.add([p(a0, u0, .55, .05), p(a1, u1, .55, .05), p(a1, u1, 1.18, .0), p(a0, u0, 1.18, .0), p(a0, u0, .55, -.07), p(a1, u1, .55, -.07)], [(0, 1, 2, 3), (4, 3, 2, 5)], [(.30, .29, .28)] * 2 + [(.72, .70, .66)] * 2 + [(.2, .2, .2)] * 2)
k.cyl((0, 0, -.44 - HL + .08), (0, 0, -.44 - HL - .16), .045, CY, r1=.004, n=8); put('drill', k, None, False)
k = Kit()   # 鏟斗：原點在手腕，開口朝前（-Y），斗齒在前緣
k.cyl((0, 0, 0), (0, 0, -.22), .38, ST, n=20); k.box((0, .1, -.38), (1.0, .5, .34), DK, bevel=.08); prof = [(.34, -.42), (.62, -.75), (.74, -1.25), (.62, -1.75), (.25, -2.10), (-.35, -2.28), (-.85, -2.30)]
for (a, b), (c, d) in zip(prof, prof[1:]): m = V((0, (a + c) / 2, (b + d) / 2)); L = math.hypot(c - a, d - b); k.box(m, (2.1, .09, L + .06), YE, rot=(math.atan2(-(a - c), b - d) * 1, 0, 0) if False else (math.atan2(c - a, b - d), 0, 0))
for s in (-1, 1): plate(k, prof + [(-.86, -2.18), (-.42, -1.3), (.02, -.55)], .08, YE, at0=s * 1.05); plate(k, [(-.92, -2.36), (-.92, -2.1), (-.45, -1.15), (-.33, -1.25), (-.70, -2.34)], .12, YD, at0=s * 1.05)
k.box((0, -.84, -2.30), (2.24, .22, .11), ST); [(k.box((-.92 + i * .46, -1.03, -2.31), (.17, .34, .11), CY, taper=1), k.box((-.92 + i * .46, -1.25, -2.32), (.11, .16, .06), CY)) for i in range(5)]; [k.box((x, .74, -1.2), (.12, .08, 1.0), YD) for x in (-.6, 0, .6)]; piston(k, (.0, .5, -.25), (0, .72, -.9), .09); put('bucket', k, None, False)
# ---------------------------------------------------------------- 工地：骨架、樓板、碎塊
def rebar(k, p, d, L, n=5, spread=.5, r=.016):
    for i in range(n): a = V(p) + V((rr(-spread, spread), rr(-spread, spread), 0)) ; e = V(d) * L * rr(.5, 1) ; m = a + e * .5 + V((rr(-.1, .1), rr(-.1, .1), rr(-.1, .1))); k.cyl(a, m, r, RUST[R.randrange(3)], n=4, cap=False); k.cyl(m, a + e + V((rr(-.3, .3), rr(-.3, .3), rr(-.3, .3))), r, RUST[R.randrange(3)], n=4, cap=False)
def bay(k, x=0, y=0, z=0, L=8.0, H=3.8, slab=True):
    for sx in (-1, 1):
        for sy in (-1, 1): k.box((x + sx * L / 2, y + sy * L / 2, z + H / 2 - .15), (.62, .62, H - .3), jit(CON, .06), bevel=.03)
    for s in (-1, 1): k.box((x + s * L / 2, y, z + H - .55), (.46, L, .55), jit(CON, .05)); k.box((x, y + s * L / 2, z + H - .55), (L, .46, .55), jit(CON, .05))
    if slab: k.box((x, y, z + H - .16), (L + .5, L + .5, .26), jit(CON, .05)); [k.box((x, y - L / 2 + (i + .5) * L / 9, z + H - .36), (L, .05, .10), COD) for i in range(9)]
k = Kit(); bay(k); put('bay', k)
def jag(w, d, t, seed, n=22, col=CON, dent=.18):
    k = Kit(); e = seed * 7.3; pts = []
    for i in range(n): a = i / n * math.tau; c, s = math.cos(a), math.sin(a); q = max(abs(c), abs(s)); f = 1 + dent * noise.noise(V((c * 2.3 + e, s * 2.3, e))) * 2; pts.append((c / q * w / 2 * f, s / q * d / 2 * f))
    vs = [(x, y, t / 2 + .03 * noise.noise(V((x, y, e)))) for x, y in pts] + [(x * (.95 + .08 * noise.noise(V((x * 3, y * 3, e)))), y * .97, -t / 2) for x, y in pts]
    k.add(vs, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], [jit(col, .05)] * n + [jit(COD, .08)] * n)
    for i in range(n):
        if R.random() < .55: x, y = pts[i]; d_ = V((x, y, 0)).normalized(); p = V((x, y, rr(-t * .3, t * .3))) - d_ * .1; L = rr(.25, .95); m = p + d_ * L * .5; k.cyl(p, m, .016, RUST[2], n=4, cap=False); k.cyl(m, m + d_ * L * .4 + V((0, 0, rr(-.4, .3))), .016, RUST[2], n=4, cap=False)
    return k
for i, (w, d, t) in enumerate(((4.6, 3.4, .42), (3.4, 3.0, .5), (5.4, 2.6, .4))): put('slab%d' % i, jag(w, d, t, i + 1), None, False)
for i, (w, d, t) in enumerate(((1.1, .9, .6), (.8, .7, .5), (1.5, .8, .45))): put('chunk%d' % i, jag(w, d, t, i + 11, 11, dent=.34), None, False)
def rubble(a, b, H, seed, n):
    k = Kit(); h = profile_(a, b, H, seed); nx, ny = int(a * 2.4), int(b * 2.4)
    k.grid(nx, ny, lambda u, v: ((u * 2 - 1) * a * 1.1, (v * 2 - 1) * b * 1.1, h((u * 2 - 1) * a * 1.1, (v * 2 - 1) * b * 1.1) - .16), (.27, .245, .21), None)
    for i in range(n):
        x, y = rr(-a, a), rr(-b, b); z = h(x, y)
        if z < .12: continue
        q = R.random(); M = at((x, y, z + .02), rot())
        if q < .62: w = rr(.35, 1.5); k.box((0, 0, 0), (w, w * rr(.5, 1), rr(.14, .34)), jit(R.choice([CON, COD, (.36, .33, .29)]), .12), M=M, taper=rr(.8, 1))
        elif q < .74: k.box((0, 0, 0), (.46, .46, rr(1, 2.6)), jit(CON, .08), M=at((x, y, z), Euler((rr(.9, 1.6), 0, rr(0, 6))).to_matrix().to_4x4()))
        elif q < .90: rebar(k, (x, y, z), (rr(-.6, .6), rr(-.6, .6), rr(.2, .9)), rr(.8, 2.2), 4, .25)
        else: k.box((0, 0, 0), (.22, .14, rr(1, 2.4)), (.33, .23, .13), M=M)
    return k, (h, a, b)
def profile_(a, b, H, seed):
    def h(x, y): d = math.sqrt((x / a) ** 2 + (y / b) ** 2) + .26 * noise.noise(V((x * .2 + seed, y * .2, 3.1))); s = max(0, 1 - d); return H * (1 - (1 - min(1, s * 1.3)) ** 1.6) * (.8 + .45 * noise.noise(V((x * .35, y * .35 + seed, 8.2))))
    return h
k, f = rubble(8, 6, 3.4, 3, 420); put('rubA', k, f); k, f = rubble(5, 4.5, 2.2, 9, 230); put('rubB', k, f)
k = Kit(); k.box((0, 0, 2.6), (6.2, .5, 5.2), CON, bevel=.02); [k.box((x, -.27, 2.6), (.07, .05, 5.1), COD) for x in (-2.05, 0, 2.05)]; [k.box((0, -.27, z), (6.1, .05, .07), COD) for z in (1.3, 2.6, 3.9)]; [k.cyl((-2.7 + i * 1.08, -.30, .65 + j * 1.3), (-2.7 + i * 1.08, -.24, .65 + j * 1.3), .06, DK, n=8) for i in range(6) for j in range(4)]; put('wall', k)
# 斷掉的樓層：外緣參差、鋼筋垂下來
k = Kit(); bay(k, slab=False); pts = [(-4.25, -4.25), (4.25, -4.25), (4.25, -1.4), (2.9, -.9), (2.2, .8), (.5, 1.0), (-.4, 2.6), (-1.9, 2.2), (-2.4, 4.25), (-4.25, 4.25)]; n = len(pts); k.add([(x, y, 3.77) for x, y in pts] + [(x, y, 3.51) for x, y in pts], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], CON)
for a, b in zip(pts[2:9], pts[3:10]):
    for i in range(4): u = rr(0, 1); p = V((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 3.64)); q = p + V((rr(.2, .7), rr(.2, .7), rr(-.2, .1))); k.cyl(p, q, .016, RUST[2], n=4, cap=False); k.cyl(q, q + V((rr(0, .3), rr(0, .3), -rr(.3, 1.3))), .016, RUST[2], n=4, cap=False)
put('bayBroken', k)
k = Kit()   # 鷹架一格 2.4×1.2×2
for x in (-1.2, 1.2):
    for y in (-.6, .6): k.cyl((x, y, 0), (x, y, 2), .03, (.42, .40, .36), n=6, cap=False)
    k.cyl((x, -.6, 1), (x, .6, 1), .024, (.42, .40, .36), n=5); k.cyl((x, -.6, 1.95), (x, .6, 1.95), .024, (.42, .40, .36), n=5)
for y in (-.6, .6): k.cyl((-1.2, y, 1), (1.2, y, 1), .022, (.42, .40, .36), n=5); k.cyl((-1.2, y, .05), (1.2, y, 1.95), .02, (.42, .40, .36), n=5)
[k.box((0, -.42 + i * .28, 1.98), (2.4, .25, .05), jit((.34, .25, .15), .1)) for i in range(4)]; put('scaf', k)
# 塔吊：塔身一節 2×2×6、轉台＋駕駛室、大臂
def lattice(k, L, w, n, c, M=None, ax=0):
    for s in (-1, 1):
        for t in (-1, 1): k.box((s * w / 2, t * w / 2, L / 2), (.14, .14, L), c, M=M)
    for i in range(n):
        z0, z1 = i * L / n, (i + 1) * L / n
        for s in (-1, 1): a, b = (z0, z1) if i % 2 else (z1, z0); k.bar((s * w / 2, -w / 2, a), (s * w / 2, w / 2, b), .07, .07, c, M=M); k.bar((-w / 2, s * w / 2, a), (w / 2, s * w / 2, b), .07, .07, c, M=M); k.bar((s * w / 2, -w / 2, z1), (s * w / 2, w / 2, z1), .07, .07, c, M=M); k.bar((-w / 2, s * w / 2, z1), (w / 2, s * w / 2, z1), .07, .07, c, M=M)
k = Kit(); lattice(k, 6, 1.9, 4, YE); put('mast', k, None, False)
k = Kit(); k.cyl((0, 0, 0), (0, 0, .7), 1.4, DK, n=20); k.box((1.6, -1.0, 1.3), (1.4, 1.8, 2.1), YE, bevel=.1); k.box((1.6, -1.93, 1.55), (1.2, .06, 1.2), (.03, .04, .045)); lattice(k, 6, 1.5, 4, YE, Matrix.Translation(V((0, 0, .7))))
F = Matrix.Translation(V((0, -1, 1.6))) @ Euler((math.pi / 2, 0, 0)).to_matrix().to_4x4(); lattice(k, 38, 1.2, 24, YE, F); B = Matrix.Translation(V((0, 1, 1.6))) @ Euler((-math.pi / 2, 0, 0)).to_matrix().to_4x4(); lattice(k, 12, 1.2, 8, YE, B); [k.box((x, 11.5, .4), (.7, 1.8, 2.6), CON) for x in (-.4, .4)]
[k.cyl((0, 0, 6.7), (0, y, 2.3), .035, DK, n=5) for y in (-16, -32, 12)]; k.box((0, -24, .8), (1.3, 1.4, .5), DK); k.cyl((0, -24, .7), (0, -24, -9), .03, BK, n=4); k.box((0, -24, -9.4), (.5, .4, .8), YE); put('jib', k, None, False)
k = Kit(); [k.cyl((-3, -.35 + (i % 6) * .14, .08 + (i // 6) * .13), (3 + rr(-.1, .4), -.35 + (i % 6) * .14, .08 + (i // 6) * .13), .055, RUST[i % 3], n=5) for i in range(18)]; [k.box((x, 0, .2), (.05, .95, .5), DK) for x in (-1.8, 1.8)]; put('rebars', k)
k = Kit(); k.ibeam(9, .62, .74, .07, (.36, .15, .07), Euler((0, math.pi / 2, 0)).to_matrix().to_4x4()); [k.box((x, 0, 0), (.05, .56, .66), RUST[1]) for x in (-3, 0, 3)]; put('girder', k, None, False)
k = Kit(); c = (.52, .50, .44)   # 工務所
k.box((0, 0, 1.5), (6, 2.5, 2.7), c, bevel=.05); k.box((0, 0, 2.93), (6.2, 2.7, .12), (.24, .3, .33)); [k.box((x, -1.27, 1.75), (1.2, .06, .9), (.03, .04, .05)) for x in (-1.9, 1.9)]; k.box((0, -1.27, 1.2), (.95, .07, 2.05), (.22, .28, .30)); [k.box((x, y, .08), (.4, .4, .16), CON) for x in (-2.6, 2.6) for y in (-1, 1)]; k.box((2.2, -.4, 3.2), (.9, .7, .5), ST); put('office', k)
k = Kit()   # 工地圍板：一片 3 公尺，頂上一條警示色
for i in range(3): k.grid(8, 1, lambda u, v: (-1.5 + i + u * 1.0, (.02 if int(u * 8 + .5) % 2 else -.02), .1 + v * 2.7), jit((.50, .49, .44), .05), None)
[k.box((-1.42 + i * .3, -.035, 2.62), (.15, .02, .3), YE if i % 2 else BK) for i in range(10)]; [k.box((x, .1, 1.4), (.07, .07, 2.8), ST) for x in (-1.5, 0)]; k.box((0, .1, 1.0), (3, .05, .07), ST); k.box((-.75, .45, .15), (.5, .9, .3), CON); put('hoard', k)
# ---------------------------------------------------------------- 破碎機（自動清場機）：履帶底盤／身體／大臂＋油壓錘
k = Kit()
def track(k, x, L, H, w, c=BK):
    k.box((x, 0, H / 2 + .02), (w * .82, L - H * .5, H * .78), DK, bevel=.1); m = int((2 * L + 2 * H) / .30)
    for i in range(m):
        u = i / m * (2 * (L - H) + math.pi * H); a = L - H
        if u < a: y, z, r = -a / 2 + u, H, 0
        elif u < a + math.pi * H / 2: t = (u - a) / (H / 2); y, z, r = a / 2 + math.sin(t) * H / 2, H / 2 + math.cos(t) * H / 2, -t
        elif u < 2 * a + math.pi * H / 2: y, z, r = a / 2 - (u - a - math.pi * H / 2), 0, 0
        else: t = (u - 2 * a - math.pi * H / 2) / (H / 2); y, z, r = -a / 2 - math.sin(t) * H / 2, H / 2 - math.cos(t) * H / 2, -t
        k.box((x, y, z + .03), (w, .24, .07), c, rot=(r, 0, 0))
    [k.cyl((x - w * .46, -a / 2 + i * a / 4, H / 2 - .06), (x + w * .46, -a / 2 + i * a / 4, H / 2 - .06), H * .34, ST, n=12) for i in range(5)]
for s in (-1, 1): track(k, s * 1.05, 3.4, .95, .58)
k.box((0, 0, .75), (1.7, 2.3, .55), YD, bevel=.1); k.cyl((0, 0, .95), (0, 0, 1.2), .8, DK, n=20); k.box((0, -1.75, .45), (2.5, .14, .7), YE, rot=(.25, 0, 0)); put('brkBase', k)
k = Kit(); k.box((0, .15, .55), (1.75, 2.2, 1.0), YE, bevel=.18); k.box((0, 1.0, .7), (1.6, .7, 1.2), YD, bevel=.14); k.box((0, -.98, .72), (1.25, .12, .44), BK); [k.cyl((s * .36, -1.02, .72), (s * .36, -1.10, .72), .13, (1, .16, .05), n=16) for s in (-1, 1)]; k.box((0, .2, 1.12), (1.0, 1.2, .18), DK, bevel=.05); k.cyl((.6, .8, 1.2), (.6, .8, 1.8), .07, RUST[0], n=8); [k.box((s * .885, .1 + i * .22, .6), (.03, .12, .5), BK) for s in (-1, 1) for i in range(5)]; k.cyl((-.5, .4, 1.1), (-.5, .4, 1.36), .09, (.85, .38, .02), n=10); put('brkBody', k)
k = Kit(); k.box((0, -.9, .28), (.42, 2.0, .46), YE, rot=(-.32, 0, 0), bevel=.06); k.box((0, -2.45, .10), (.36, 1.7, .40), YE, rot=(.62, 0, 0), bevel=.05); piston(k, (0, -.4, .75), (0, -2.0, .92), .09); k.cyl((-.3, 0, 0), (.3, 0, 0), .26, DK, n=14); k.cyl((-.28, -1.8, .58), (.28, -1.8, .58), .22, DK, n=12); k.box((0, -3.25, -.62), (.5, .52, 1.1), DK, bevel=.08); k.cyl((0, -3.25, -1.15), (0, -3.25, -2.0), .13, CY, r1=.03, n=10); put('brkArm', k, None, False)
# ---------------------------------------------------------------- 拆樓機：大履帶、機房、桁架大臂；鐵球另外
k = Kit(); [track(k, s * 2.6, 8.4, 1.9, 1.25) for s in (-1, 1)]; k.box((0, 0, 1.3), (4.4, 4.6, .9), DK, bevel=.2); k.cyl((0, 0, 1.7), (0, 0, 2.15), 1.9, ST, n=28); put('wrkBase', k)
RE, RD_ = (.40, .055, .035), (.24, .04, .03)
k = Kit(); k.box((0, 1.6, 1.5), (4.2, 6.2, 2.6), RE, bevel=.35); k.box((0, 4.6, 1.3), (4.4, 1.4, 2.2), DK, bevel=.3); k.box((-1.35, -2.0, 1.7), (1.7, 1.9, 2.8), RE, bevel=.16); k.box((-1.35, -2.98, 2.0), (1.4, .06, 1.7), (.03, .035, .04)); k.box((-2.22, -2.0, 2.1), (.06, 1.4, 1.3), (.03, .035, .04)); [k.bar((-1.95 + i * .3, -3.05, 1.1), (-1.95 + i * .3, -3.05, 2.9), .05, .05, DK) for i in range(5)]
[k.box((s * 2.13, .2 + i * .7, 1.7), (.05, .5, 1.3), BK) for s in (-1, 1) for i in range(5)]; k.cyl((1.3, 3.2, 2.7), (1.3, 3.2, 4.4), .2, RUST[0], n=12); [k.box((0, -.8 + i * 1.4, 2.86), (3.4, .3, .14), RD_) for i in range(4)]; [k.cyl((s * .5 + 1.0, -1.7, 1.2), (s * .5 + 1.0, -1.1, 1.2), .45, ST, n=18) for s in (-1, 1)]; [k.cyl((.4 + i * .6, -1.55, 2.9), (.4 + i * .6, -1.68, 2.9), .16, (.9, .84, .66), n=14) for i in range(3)]; k.bar((-1.4, 3.6, 2.7), (0, 1.8, 5.6), .24, .24, RD_); k.bar((1.4, 3.6, 2.7), (0, 1.8, 5.6), .24, .24, RD_); put('wrkBody', k)
k = Kit(); lattice(k, 19, 1.35, 13, RE, Matrix.Translation(V((0, 0, 0)))); k.cyl((-.9, 0, 0), (.9, 0, 0), .35, DK, n=14); k.cyl((-.5, -.3, 19.1), (.5, -.3, 19.1), .55, DK, n=18); put('wrkBoom', k, None, False)   # 直立；進遊戲再往前傾
k = Kit(); n, m = 24, 14; vs = [(math.sin(j / m * math.pi) * math.cos(i / n * math.tau) * 1.35, math.sin(j / m * math.pi) * math.sin(i / n * math.tau) * 1.35, math.cos(j / m * math.pi) * 1.5) for j in range(m + 1) for i in range(n)]; vs = [tuple(V(p) * (1 + .035 * noise.noise(V(p) * 1.8))) for p in vs]; k.add(vs, [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(m) for i in range(n)], (.13, .115, .105)); k.cyl((0, 0, 1.4), (0, 0, 1.9), .22, ST, n=12); [k.cyl((0, 0, 1.9 + i * .22), (0, 0, 2.08 + i * .22), .10 if i % 2 else .05, DK, n=6) for i in range(8)]; put('ball', k, None, False)
# ---------------------------------------------------------------- 裝甲推土機：車身（履帶＋駕駛室）、前面的大鏟。原尺寸，前面是 -Y
DZ, DZD, DZR = (.115, .120, .125), (.070, .073, .078), (.46, .060, .030)
k = Kit(); [track(k, s * 1.72, 5.6, 1.5, .92) for s in (-1, 1)]; k.box((0, .1, 1.05), (2.5, 4.7, .9), DK, bevel=.12)
for s in (-1, 1):   # 履帶外的護板，斜邊、鉚釘、一條紅漆
    plate(k, [(-2.75, 1.22), (-2.3, 1.86), (2.35, 1.86), (2.85, 1.3), (2.6, .86), (-2.5, .86)], .10, DZ, at0=s * 2.24); plate(k, [(-2.46, 1.60), (-2.32, 1.78), (2.3, 1.78), (2.5, 1.60)], .03, DZR, at0=s * 2.305); [bolt(k, (s * 2.29, -2.2 + i * .62, 1.0), .055, ST, 'x') for i in range(8)]; k.box((s * 1.72, .1, 1.80), (1.05, 5.0, .10), DZD, bevel=.03); [k.box((s * 1.72, -1.9 + i * .95, 1.87), (.9, .10, .06), ST) for i in range(5)]
k.add([(-1.12, -2.72, 1.35), (1.12, -2.72, 1.35), (1.12, .1, 1.35), (-1.12, .1, 1.35), (-.92, -2.42, 2.42), (.92, -2.42, 2.42), (1.05, .1, 2.72), (-1.05, .1, 2.72)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], DZ)   # 引擎蓋：往前低下去
[k.box((s * 1.10, -1.95 + i * .42, 1.98), (.06, .26, .56), BK, rot=(0, s * -.09, 0)) for s in (-1, 1) for i in range(5)]; [k.box((0, -2.60 - .0 * i, 1.52 + i * .15), (1.55 - i * .05, .10, .075), ST, rot=(.27, 0, 0)) for i in range(6)]; k.box((0, -1.2, 2.62), (1.0, 1.7, .10), DZD, rot=(-.118, 0, 0), bevel=.03)
for s in (-1, 1): k.cyl((s * .62, -.62, 2.5), (s * .62, -.62, 3.75), .125, RUST[0], n=14); k.cyl((s * .62, -.62, 2.7), (s * .62, -.62, 3.35), .19, ST, n=14); k.cyl((s * .62, -.62, 3.74), (s * .62, -.50, 3.98), .125, DK, n=14)
k.add([(-1.18, .0, 1.5), (1.18, .0, 1.5), (1.25, 2.15, 1.5), (-1.25, 2.15, 1.5), (-.92, .38, 3.72), (.92, .38, 3.72), (1.0, 1.9, 3.80), (-1.0, 1.9, 3.80)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], DZ)   # 駕駛室：焊滿鋼板，只留一條縫
k.box((0, .205, 3.12), (1.72, .10, .24), BK, rot=(-.17, 0, 0)); k.box((0, .13, 3.30), (1.95, .30, .07), DZD, rot=(-.25, 0, 0)); k.box((0, .08, 2.86), (1.95, .26, .09), DZD, rot=(.3, 0, 0)); [k.box((s * 1.075, 1.05, 3.05), (.07, .9, .34), BK, rot=(0, s * -.11, 0)) for s in (-1, 1)]
for s in (-1, 1):   # 防滾架、焊上去的鋼板、後面的配重
    k.bar((s * 1.16, .08, 1.9), (s * .98, .30, 3.95), .13, .13, DZD); k.bar((s * 1.24, 2.05, 1.9), (s * 1.02, 1.95, 3.95), .13, .13, DZD); k.bar((s * .98, .30, 3.95), (s * 1.02, 1.95, 3.95), .13, .13, DZD); [k.bar((s * (1.24 - i * .035), .25, 2.2 + i * .28), (s * (1.27 - i * .035), 1.95, 2.2 + i * .28), .04, .06, ST) for i in range(3)]; k.box((s * .98, -.02, 2.2), (.44, .06, .60), DZR, rot=(-.17, 0, 0))
k.bar((-.98, .30, 3.95), (.98, .30, 3.95), .13, .13, DZD); k.box((0, 2.55, 1.75), (2.35, .85, 1.25), DZD, bevel=.12); [k.box((x, 2.99, 1.75), (.55, .06, .8), DK) for x in (-.75, 0, .75)]; k.cyl((-.5, 3.0, 1.2), (.5, 3.0, 1.2), .16, ST, n=14)
[(k.box((x, .22, 4.06), (.34, .22, .24), DK, bevel=.04), k.cyl((x, .10, 4.06), (x, .055, 4.06), .10, (1, .22, .05), n=14)) for x in (-.72, -.26, .26, .72)]; put('dozHull', k)
k = Kit(); n = 12; W = 2.75; prof = lambda t: (-.36 * math.sin(t * math.pi) + .28 * t, .06 + 2.05 * t)   # 大鏟：原點在車頭下緣，往前彎
for i in range(n):
    (y0, z0), (y1, z1) = prof(i / n), prof((i + 1) / n); c = DZR if i >= n - 2 else jit((.30, .29, .27), .12); k.add([(-W, y0 + .24, z0), (W, y0 + .24, z0), (W, y1 + .24, z1), (-W, y1 + .24, z1), (-W, y0 + .38, z0), (W, y0 + .38, z0), (W, y1 + .38, z1), (-W, y1 + .38, z1)], [(0, 1, 2, 3), (7, 6, 5, 4), (4, 5, 1, 0), (3, 2, 6, 7), (0, 3, 7, 4), (5, 6, 2, 1)], c)
for s in (-1, 1): plate(k, [(-.42, .0), (-.30, 1.0), (.02, 2.2), (.75, 2.2), (.55, 1.0), (.62, .0)], .12, DZD, at0=s * W); k.bar((s * 1.55, .45, .55), (s * 1.75, 2.6, .55), .30, .34, DZD); piston(k, (s * .62, 1.55, 1.55), (s * .75, .45, 1.55), .13); k.add([(s * W - .1, -.30, 1.5), (s * W + .1, -.30, 1.5), (s * W + .1, .1, 1.7), (s * W - .1, .1, 1.7), (s * (W + .16), -1.0, 1.95)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)], ST)
[(k.box((x, -.12, .10), (.44, .40, .13), ST), k.box((x, -.44, .06), (.30, .36, .10), CY, taper=.6)) for x in [-2.35 + i * .588 for i in range(9)]]; [k.box((x, .60, 1.1), (.16, .26, 1.9), DZD, bevel=.03) for x in (-1.9, -.65, .65, 1.9)]; [bolt(k, (-2.4 + i * .53, .09, 1.93), .06, CY) for i in range(10)]
for i in range(7): k.box((-1.8 + i * .6, -.105, 1.18), (.22, .035, .85), (.62, .40, .05) if i % 2 else BK, rot=(-.16, .55, 0))
put('dozBlade', k, None, False)
export()
