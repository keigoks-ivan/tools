# 量座艙的重量感：python weight.py 輸出圖.png [關卡]；自動做「走 → 停 → 衝刺 → 停 → 跳 → 落地」，記錄視線的點頭、側傾與頭部起伏，畫成曲線
import sys, os, json, tempfile
from playwright.sync_api import sync_playwright
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
out = sys.argv[1]; st = int(sys.argv[2]) if len(sys.argv) > 2 else 1
SEG = [('W', .4, None), ('走', 1.8, ["KeyW"]), ('停', 1.4, []), ('左移', 1.4, ['KeyA']), ('停', 1.2, []), ('衝刺', 1.8, ['KeyW', 'ShiftLeft']), ('停', 1.8, []), ('跳', .5, ['Space']), ('落地', 2.6, [])]
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-weight'), headless=True, viewport={'width': 1280, 'height': 720}, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    c.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();try{localStorage.setItem('mech.view','0')}catch{}")
    g = c.new_page(); g.route('**/ground-sortie.mjs*', lambda r: r.abort())
    g.goto(f"http://127.0.0.1:{os.environ.get('PORT', '8977')}/game/mech/?mute&nobrief&all&god&fps=0", wait_until='commit'); g.wait_for_function('window.__game', timeout=80000); g.evaluate(f'__game.launch({st})'); g.wait_for_function("__game.state==='play'", timeout=40000); g.wait_for_timeout(800)
    g.evaluate('''()=>{const G=__game,T=G.camera,P=G.player,L=window.__L=[];const f=()=>{const e=T.rotation.clone().reorder('YXZ'),q=T.matrixWorld.elements;L.push([performance.now()/1000,(e.x-P.pitch)*57.3,e.z*57.3,T.position.y-P.pos.y,Math.hypot(P.vel.x,P.vel.z)]);requestAnimationFrame(f)};f()}''')
    marks = []; held = []
    for name, sec, keys in SEG:
        for k in held: g.keyboard.up(k)
        held = keys or []
        for k in held: g.keyboard.down(k)
        marks.append([name, g.evaluate('performance.now()/1000')]); g.wait_for_timeout(int(sec * 1000))
    L = g.evaluate('__L'); json.dump([marks, L], open(out + '.json', 'w')); c.close()
t0 = marks[0][1]; T = [r[0] - t0 for r in L]
fig, ax = plt.subplots(4, 1, figsize=(15, 10), sharex=True)
for a, i, n in zip(ax, (1, 2, 3, 4), ('pitch deg', 'roll deg', 'head y m', 'speed')):
    a.plot(T, [r[i] for r in L], lw=1); a.set_ylabel(n); a.grid(alpha=.3)
    for m, t in marks: a.axvline(t - t0, color='r', lw=.5)
plt.tight_layout(); plt.savefig(out, dpi=70)
for (m, t), nx in zip(marks, marks[1:] + [['', 1e18]]):
    s = [r for r in L if t <= r[0] < nx[1]]
    if s: print(m, 'pitch %.2f~%.2f roll %.2f~%.2f head %.2f~%.2f speed %.0f~%.0f' % tuple(f([r[i] for r in s]) for i in (1, 2, 3, 4) for f in (min, max)), len(s), '格')
