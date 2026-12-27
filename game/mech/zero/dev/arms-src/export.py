# 把 grasp.py 算好的握法和關節位置寫成 zero/grips.mjs：python export.py grips.json bones.json ...（可給多個 grips.json）
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
bones = json.load(open(sys.argv[1])); G = {}
for f in sys.argv[2:]: G.update(json.load(open(f)))
yaw = {'I': -3.5, 'M': -.5, 'R': 3, 'P': 8}; tip = [-.061, -.035, -.114]
J = {k: [bones[k + str(i)] for i in (1, 2, 3)] for k in 'IMRPT'}; J['T'].append(tip)
f = lambda v: json.dumps(v, separators=(',', ':')).replace('"', "'")
L = ["// 握法資料，由 dev/arms-src/grasp.py 貼著槍身算出來再用 export.py 寫出；手勢（POSES）是手調的，也寫在 export.py",
     "//   p、q＝手腕在槍座標裡的位置與朝向（左手已鏡像）；f＝每根手指 [掌指, 中節, 末節, 外張]（度，相對靜止姿勢）",
     "export const DIGITS = ['I', 'M', 'R', 'P', 'T'];", "export const JOINTS = {"] + [f"  {k}: {f(v)}," for k, v in J.items()] + [f"  yaw: {{{', '.join(f'{k}: {v}' for k, v in yaw.items())}}},", "};", "export const GRIPS = {"]
for n, g in sorted(G.items()): L.append(f"  {n}: {{ p: {f(g['p'])}, q: {f(g['q'])}, f: {{ {', '.join(f'{k}: {f(v)}' for k, v in g['f'].items())} }} }},")
L += ["};", "export const POSES = {",
      "  loose: { I: [8, 6, 4, 0], M: [14, 10, 6, 0], R: [18, 14, 8, 0], P: [22, 16, 10, 0], T: [2, 4, 4, 0] },",
      "  open: { I: [-14, -20, -12, -3], M: [-12, -18, -10, 0], R: [-10, -16, -10, 2], P: [-8, -14, -8, 5], T: [-14, -8, -6, -10] },",
      "  fist: { I: [58, 62, 34, 0], M: [62, 64, 36, 0], R: [62, 64, 36, 0], P: [60, 60, 34, 0], T: [34, 26, 30, -6] },",
      "  ball: { I: [18, 26, 16, -4], M: [22, 28, 16, 0], R: [26, 28, 16, 3], P: [30, 28, 16, 6], T: [16, 8, 18, -8] },",
      "  flat: { I: [-16, -24, -14, 0], M: [-16, -26, -14, 0], R: [-16, -26, -14, 0], P: [-14, -24, -14, 2], T: [-4, -4, -4, -8] },",
      "};", ""]
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../grips.mjs'), 'w', encoding='utf-8', newline='\n').write('\n'.join(L))
