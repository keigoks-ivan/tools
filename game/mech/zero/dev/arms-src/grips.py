# 各種握法（槍座標，公尺）。at＝手腕，fwd＝手指方向，back＝手背方向，trigger／thumb＝食指與拇指指腹要碰的點
GRIPS = {
    'rifle_R': dict(gun='rifle', hand='R', at=(-.029, -.091, .268), fwd=(-.14, -.20, 1), back=(-1, .05, 0), trigger=(0, -.063, .404), thumb=(.028, -.086, .352), ignore=('trigger',)),
    'rifle_L': dict(gun='rifle', hand='L', at=(.070, -.068, .558), fwd=(-.75, .10, .65), back=(.12, -1, .10), thumb=(.054, -.030, .662)),
    'smg_R': dict(gun='smg', hand='R', at=(-.032, -.074, .164), fwd=(-.14, -.20, 1), back=(-1, .05, 0), trigger=(0, -.048, .281), thumb=(.026, -.060, .238), ignore=('trigger',)),
    'smg_L': dict(gun='smg', hand='L', at=(.037, -.066, .412), fwd=(-.06, -.08, 1), back=(1, .05, 0), thumb=(.038, -.014, .492)),
    'pistol_R': dict(gun='pistol', hand='R', at=(-.028, -.046, -.080), fwd=(-.12, -.16, 1), back=(-1, .05, 0), trigger=(0, -.016, .052), thumb=(.026, -.018, .024), ignore=('trigger',)),
    'pistol_L': dict(gun='pistol', hand='L', at=(.050, -.062, -.046), fwd=(-.12, -.04, 1), back=(1, -.10, 0), thumb=(.028, -.006, .062), over='pistol_R'),
    # 換彈：抓彈匣、拉柄、按滑套
    'rifle_M': dict(gun='rifle', hand='L', at=(.043, -.128, .458), fwd=(-.06, .02, 1), back=(1, .05, 0), thumb=(.030, -.108, .515)),
    'rifle_C': dict(gun='rifle', hand='L', at=(.132, .068, .372), fwd=(-.86, -.10, .48), back=(.16, .90, .42), hold={'R': (6, 22, 14, 0), 'P': (20, 30, 20, 0), 'T': (0, 6, 10, 0)}),
    'smg_M': dict(gun='smg', hand='L', at=(.041, -.146, .300), fwd=(-.06, .02, 1), back=(1, .05, 0), thumb=(.029, -.126, .355)),
    'smg_C': dict(gun='smg', hand='L', at=(.129, .062, .270), fwd=(-.86, -.10, .48), back=(.16, .90, .42), hold={'R': (6, 22, 14, 0), 'P': (20, 30, 20, 0), 'T': (0, 6, 10, 0)}),
    'pistol_M': dict(gun='pistol', hand='L', at=(.047, -.176, -.046), fwd=(-.60, .45, .65), back=(.30, -.85, .40), thumb=(.027, -.105, -.004)),
    'pistol_C': dict(gun='pistol', hand='L', at=(.064, .090, -.026), fwd=(-1, 0, .12), back=(0, 1, 0), thumb=(.026, .050, -.040)),
}
