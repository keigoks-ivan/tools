# 把 facades.py 的輸出打包：python pack.py <烘焙資料夾>。前傳外圍用 2×2 圖集；遠景城市的四種立面各自一組
import sys, os
from PIL import Image
src = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__)); z, m = (os.path.abspath(os.path.join(here, p)) for p in ('../../assets', '../../../assets'))
for k, q in (('c', 84), ('n', 86), ('r', 82)):
    im = [Image.open(f'{src}/{n}_{k}.png').convert('RGB') for n in ('mansion', 'corridor', 'office', 'gable')]; s = im[0].width; a = Image.new('RGB', (s*2, s*2))
    for i, t in enumerate(im): a.paste(t, ((i % 2)*s, (i//2)*s))
    a.save(f'{z}/facades_{k}.webp', quality=q, method=6)
    # 遠景城市：顏色 2048（SIZE=2048 烘），法線與遮蔽 1024
    for n in ('glass', 'office', 'mansion', 'corridor'): Image.open(f'{src}/{n}_{k}.png').convert('RGB').resize((2048, 2048) if k == 'c' else (1024, 1024), Image.LANCZOS).save(f'{m}/facade-{n}-{k}.webp', quality=q, method=6)
for d, p in ((z, 'facades_'), (m, 'facade-')):
    for f in sorted(os.listdir(d)):
        if f.startswith(p): print(f, os.path.getsize(os.path.join(d, f)))
