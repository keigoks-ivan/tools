# 上線前跑：python dev/realism/bump.py [--write]（在 game/mech 底下）
# 跟 origin/main 比，改過的程式檔版本號一律換成「線上用過的最大號 + 1」（全部引用處一起換，同一個檔不會載成兩份）；
# 換號本身會改到檔案，所以 --write 要重複跑到「換掉 0 處」。
# 從頁面走得到、卻沒有版本號的舊檔，補進該頁的 importmap。
import os, re, subprocess, sys
W = '--write' in sys.argv; run = lambda *a: subprocess.run(['git', *a], capture_output=True).stdout.decode('utf-8', 'replace')
here = 'game/mech/'; norm = lambda base, p: os.path.normpath(os.path.join(os.path.dirname(base), p)).replace('\\', '/')
status = [l.split('\t') for l in run('diff', '--name-status', 'origin/main', '--', '.').splitlines()]
changed = {l[-1][len(here):] for l in status if l[0][0] == 'M' and re.search(r'\.m?js$', l[-1])}
files = [f for f in run('ls-files', '-co', '--exclude-standard', '--', '.').splitlines() if re.search(r'\.(m?js|html)$', f) and '/dev/' not in '/' + f]
REF = re.compile(r'(["\'`(])((?:\.{1,2}/|/game/mech/)[^"\'`()\s?]+\.m?js)\?v=(\d+)')
target = lambda f, p: p[len('/game/mech/'):] if p.startswith('/') else norm(f, p)
top = {}
for f in files:
    for _, p, n in REF.findall(run('show', 'origin/main:' + here + f)): t = target(f, p); top[t] = max(top.get(t, 0), int(n))
text = {f: open(f, encoding='utf-8', newline='').read() for f in files}; count = 0
for f in files:
    def sub(m):
        global count
        t = target(f, m[2])
        if t not in changed or int(m[3]) == top.get(t, 0) + 1: return m[0]
        count += 1; return f'{m[1]}{m[2]}?v={top.get(t, 0) + 1}'
    text[f] = REF.sub(sub, text[f])
IMP = re.compile(r'(?:from\s*|import\s*\(?\s*)["\']((?:\.{1,2}/)[^"\'?]+\.m?js)(\?v=\d+)?["\']')
PICK = re.compile(r'import\(([^()]*\?[^()]*)\)'); SPEC = re.compile(r'["\']((?:\.{1,2}/)[^"\'?]+\.m?js)(\?v=\d+)?["\']')   # import(條件 ? 'a.js' : 'b.js')
specs = lambda s: IMP.findall(s) + [x for m in PICK.findall(s) for x in SPEC.findall(m)]
for page in [f for f in files if f.endswith('.html') and 'importmap' in text[f]]:
    seen, todo, bare = set(), [], set()
    todo = [target(page, p) for p in re.findall(r'<script type="module" src="([^"?]+)', text[page])]
    keys = {target(page, k) for k in re.findall(r'"((?:\.{1,2}/)[^"?]+\.m?js)":', text[page])}
    while todo:
        f = todo.pop()
        if f in seen or f not in text: continue
        seen.add(f)
        for p, v in specs(text[f]):
            t = target(f, p); todo.append(t)
            if not v and t in changed and t not in keys: bare.add(t)
    if bare:
        base = os.path.dirname(page); rel = lambda t: (lambda r: r if r.startswith('.') else './' + r)(os.path.relpath(t, base or '.').replace('\\', '/'))
        add = ','.join(f'"{rel(t)}":"{rel(t)}?v={top.get(t, 0) + 1}"' for t in sorted(bare))
        text[page] = re.sub(r'("imports":\s*\{)', lambda m: m[1] + add + ',', text[page], count=1)
    print(page, '走到', len(seen), '檔，補進', sorted(bare))
print('換掉', count, '處版本號；改過的檔', len(changed))
if W:
    for f in files:
        if text[f] != open(f, encoding='utf-8', newline='').read(): open(f, 'w', encoding='utf-8', newline='').write(text[f])
