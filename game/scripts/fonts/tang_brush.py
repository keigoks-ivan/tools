"""Cut the brush lettering of game/changan-demons from Yuji Boku (OFL 1.1).

    python3 game/scripts/fonts/tang_brush.py <YujiBoku-Regular.ttf>

Every short phrase in the game's sources is covered, so a new place, general or
heading only needs this to be run again. Needs fontTools with Brotli.
Source: https://github.com/google/fonts/tree/main/ofl/yujiboku
"""
import re, sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

GAME = Path(__file__).resolve().parents[2] / 'changan-demons'
ALIAS = dict(zip('沉絕說內啟值查姊腳閱', '沈絶説内啓値査姉脚閲'))

text = set('　．・')
for path in [*GAME.glob('*.js'), *GAME.glob('*.html')]:
    if path.name.endswith('.test.mjs'): continue
    source = re.sub(r'(?m)^\s*//.*$', '', path.read_text())
    for phrase in re.findall(r'[一-鿿　]+', source):
        if len(phrase) <= 9: text |= set(phrase)
font = TTFont(sys.argv[1]); cmap = font.getBestCmap()
for table in font['cmap'].tables:
    if table.isUnicode():
        for a, b in ALIAS.items():
            if ord(a) not in table.cmap and ord(b) in cmap: table.cmap[ord(a)] = cmap[ord(b)]
print('left to the fallback font:', ''.join(sorted(c for c in text if ord(c) not in font.getBestCmap())))
options = subset.Options(); options.flavor = 'woff2'; options.hinting = False
options.layout_features = ['vert']; options.name_IDs = [0, 1, 2, 4, 13, 14]
cut = subset.Subsetter(options); cut.populate(text=''.join(text)); cut.subset(font)
font.flavor = 'woff2'; out = GAME / 'type' / 'yuji-boku.woff2'; font.save(out)
print(out.name, len(text), 'glyphs', out.stat().st_size // 1024, 'KB')
