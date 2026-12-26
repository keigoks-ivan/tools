# 六甲山遠景烘焙：python ridge.py。真實海拔（kobe-relief）補上侵蝕溝、支稜與崩塌地，輸出
#   assets/ridge.bin（640×320 有號 8 位元，單位 0.6 公尺：要加在原本海拔上的細節）
#   assets/ridge-c.webp（顏色 RGB）、assets/ridge-n.webp（RG＝世界法線 x/z、B＝谷地遮蔽）
import os, sys, subprocess, tempfile, pathlib, playwright, numpy as np
from PIL import Image
here = pathlib.Path(__file__).resolve().parent; A = here / '../../assets'; rng = np.random.default_rng(7)
X0, X1, Z0, Z1 = -8000, 8000, -9200, -1200; W, H = (1024, 512) if len(sys.argv) > 1 else (2048, 1024); cell = (X1 - X0) / W
raw = np.fromfile(A / 'kobe-relief-v1.bin', '<u2').reshape(257, 257).astype(np.float32)
def cubic(img, u, v):
    def w(t): return [((-.5*t+1)*t-.5)*t, (1.5*t-2.5)*t*t+1, ((-1.5*t+2)*t+.5)*t, (.5*t-.5)*t*t]
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int); wu, wv = w(u-iu), w(v-iv); o = 0
    for a in range(4):
        for b in range(4): o = o + wu[a]*wv[b]*img[np.clip(iv+b-1, 0, img.shape[0]-1), np.clip(iu+a-1, 0, img.shape[1]-1)]
    return o
x = X0 + (np.arange(W)+.5)*cell; z = Z0 + (np.arange(H)+.5)*cell; X, Z = np.meshgrid(x, z)
u, v = (X+12000)/24000*256, (Z+14000)/15000*256; base = cubic(raw, u, v)
iu, iv = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = u-iu, v-iv
lin = (raw[iv, iu]*(1-fu)+raw[iv, iu+1]*fu)*(1-fv)+(raw[iv+1, iu]*(1-fu)+raw[iv+1, iu+1]*fu)*fv
G = rng.random((1024, 1024, 2)) * 2 - 1; V = rng.random((1024, 1024)).astype(np.float32)
def vn(p, q):
    i, j = np.floor(p).astype(int), np.floor(q).astype(int); f, g = p-i, q-j; f = f*f*(3-2*f); g = g*g*(3-2*g); i &= 1023; j &= 1023; a, b = (i+1) & 1023, (j+1) & 1023
    return (V[j, i]*(1-f)+V[j, a]*f)*(1-g)+(V[b, i]*(1-f)+V[b, a]*f)*g
def fbm(s, o=5, k=0): return sum(.5**i*vn(X/s*2**i+k+i*37.1, Z/s*2**i+k*1.7+i*11.3) for i in range(o))/sum(.5**i for i in range(o))
def wf(s, o=5, k=0):   # 先扭曲座標再取雜訊，色塊邊界才不會方方的
    a, b = fbm(s*.9, 4, k+200)-.5, fbm(s*.9, 4, k+300)-.5; return sum(.55**i*vn((X+a*s*1.6)/s*2**i+k+i*37.1, (Z+b*s*1.6)/s*2**i+k*1.7+i*11.3) for i in range(o))/sum(.55**i for i in range(o))
def grad(h): gz, gx = np.gradient(h, cell); return gx, gz
# 沿坡向排列的侵蝕溝：每一級用上一級的坡向，把條紋方向轉到順坡，溝會自己分岔匯流
def gully(h, scale, amp):
    gx, gz = grad(h); s = np.hypot(gx, gz)+1e-5; nx, nz = -gz/s, gx/s; P, Q = X/scale, Z/scale; i, j = np.floor(P), np.floor(Q); acc = wsum = 0
    for a in range(-1, 3):
        for b in range(-1, 3):
            ci, cj = i+a, j+b; r = G[(cj.astype(int)) & 1023, (ci.astype(int)) & 1023]; dx, dz = P-ci-r[..., 0]*.45, Q-cj-r[..., 1]*.45; w = np.exp(-2.2*(dx*dx+dz*dz)); acc = acc+w*np.cos((dx*nx+dz*nz)*2*np.pi*.95+r[..., 0]*3); wsum = wsum+w
    c = acc/wsum; return h + amp*np.clip(s/.40, 0, 1.0)*(np.abs(c)**.8*np.sign(c)-.15)
hill = np.clip((base-90)/160, 0, 1); hill = hill*hill*(3-2*hill); rim = np.clip(np.minimum(np.minimum(X-X0, X1-X), np.minimum(Z-Z0, Z1-Z))/420-.12, 0, 1); hill = hill*rim*rim*(3-2*rim)
# 粗格先跑河流下切，只取它的中高頻（大山形仍是真實海拔），再加一點細溝
def up(a, w, h_): return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h_), Image.BICUBIC))
ew, eh = 1024, 512; seed = up(base + hill*(wf(700, 5, 3)-.5)*70, ew, eh); tmp = pathlib.Path(tempfile.gettempdir()) / 'ridge.f32'; seed.astype('<f4').tofile(tmp)
node = os.path.join(os.path.dirname(playwright.__file__), 'driver', 'node.exe' if os.name == 'nt' else 'node'); subprocess.run([node, str(here / 'erode.mjs'), str(tmp), str(ew), str(eh), str(16000/ew), '60'], check=True)
er = np.fromfile(tmp, '<f4').reshape(eh, ew); low = lambda a: up(np.asarray(Image.fromarray(a.astype(np.float32)).resize((ew//40, eh//40), Image.BOX)), ew, eh); er = er*np.clip(low(seed)/np.maximum(low(er), 1), .5, 2.5); hp = er-low(er)
h = base*(1-hill*.55)+up(low(seed), W, H)*hill*.55 + up(hp, W, H)*hill*.85
for sc, am in ((120, 4.5), (60, 1.8)): h = h*(1-hill)+gully(h, sc, am)*hill
det = (h-lin)*hill
import struct
gh, gw = 320, 640; small = np.asarray(Image.fromarray(det.astype(np.float32)).resize((gw, gh), Image.BOX)); np.clip(np.round(small/.6), -127, 127).astype(np.int8).tofile(A / 'ridge.bin'); print('detail', det.min().round(), det.max().round())
gx, gz = grad(h); n = np.stack([-gx, np.ones_like(gx), -gz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); slope = np.hypot(gx, gz)
def blur(a, r): return np.asarray(Image.fromarray(a.astype(np.float32)).resize((max(1, W//r), max(1, H//r)), Image.BOX).resize((W, H), Image.BICUBIC))
occ = sum(np.clip((blur(h, r)-h)/(r*cell*k), -1, 1)*w for r, k, w in ((6, .20, .30), (16, .17, .35), (44, .13, .35))); occ = np.clip(.62-occ*.85, .12, 1)
# 樹林：常綠、落葉、杉林分區；稜線與南向坡偏黃，谷裡偏深；陡處露出花崗岩崩塌地
m1, m2, m3 = wf(900, 6, 9), wf(240, 6, 21), fbm(38, 4, 33); ever = np.array([.034, .052, .030]); decid = np.array([.078, .066, .032]); rust = np.array([.086, .046, .024]); cedar = np.array([.018, .032, .024])
def mx(a, b, t): return a*(1-t[..., None])+b*t[..., None]
def st(a, b, q): t = np.clip((q-a)/(b-a), 0, 1); return t*t*(3-2*t)
c = mx(np.broadcast_to(ever, (H, W, 3)), decid, st(.40, .72, m1*.45+m2*.45+(occ-.5)*.35)*.9); c = mx(c, rust, st(.54, .80, m2*.7+m3*.35)*.6); c = mx(c, cedar, st(.44, .66, wf(420, 5, 51)+(.5-occ)*.35)*.8)
c = c*(.55+.95*m3)[..., None]*(.72+.5*fbm(17, 2, 71))[..., None]
rock = np.array([.235, .205, .165])*(.65+.7*fbm(60, 5, 81))[..., None]; scar = st(1.02, 1.34, slope+(m3-.5)*.5+(wf(260, 4, 91)-.5)*1.1)*st(180, 330, base); c = mx(c, rock, scar*.9)
grass = np.array([.135, .118, .062]); c = mx(c, grass*(.7+.6*m3)[..., None], st(.56, .74, wf(500, 5, 101))*(1-st(.22, .42, slope))*st(300, 520, base)*.8)
c = c*(.50+.62*occ)[..., None]; s = np.where(c <= .0031308, c*12.92, 1.055*np.clip(c, 0, 1)**(1/2.4)-.055)
R = (2048, 1024); img = lambda a, p, q: Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8)).resize(R, Image.LANCZOS).save(A / p, quality=q, method=5)
img(s*1.6, 'ridge-c.webp', 84); img(np.stack([n[..., 0]*.5+.5, n[..., 2]*.5+.5, occ], -1), 'ridge-n.webp', 88)
sun = np.array([-.35, .42, .62]); sun = np.array([np.cos((.6128-.5)*2*np.pi)*.913, .407, np.sin((.6128-.5)*2*np.pi)*.913]); lit = np.clip((n*sun).sum(-1), 0, 1); Image.fromarray((np.clip((c*(lit[..., None]*np.array([1, .8, .6])*3.2+np.array([.5, .6, .8])*.8*occ[..., None])), 0, 1)**(1/2.2)*255).astype(np.uint8)).resize((1600, 800)).save(here / 'preview.png')
for f in ('ridge.bin', 'ridge-c.webp', 'ridge-n.webp'): print(f, (A / f).stat().st_size)
