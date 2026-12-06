/* 重劃區店面比較頁：讀 data/compare.json，填數字、畫表、圖與範圍小地圖。數字在這裡進位一次。無 localStorage。 */
(function () {
  'use strict';
  var CQ = '#2563eb', CL = '#c2410c';
  var SQ = { QP_ALL: CQ, A18: '#1e40af', A19: '#3b82f6', A17: '#93c5fd' };
  var SL = { LK_ALL: CL, LK01: '#7c2d12', LK02: '#ea580c', LK03: '#fdba74' };
  var FONT = '-apple-system, BlinkMacSystemFont, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  var INK = '#211d18', MUTED = '#6f665a', GRID = '#ece5d7', BASE = '#d6cbb7';
  var ORDER = ['QP_ALL', 'A18', 'A19', 'A17', 'LK_ALL', 'LK01', 'LK02', 'LK03'];
  var SHORT = { QP_ALL: '青埔全區', A18: 'A18 高鐵站前', A19: 'A19 體育園區', A17: 'A17 領航', LK_ALL: '林口三段合計', LK01: '前段', LK02: '中段', LK03: '後段' };
  var SUBNAME = { QP_ALL: '青埔全區', A18: 'A18', A19: 'A19', A17: 'A17', LK_ALL: '林口三段合計', LK01: '林口前段', LK02: '林口中段', LK03: '林口後段' };
  var charts = [];
  var D = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* 四捨五入一次；加一點點誤差避免 1.005 這類浮點問題 */
  function rnd(x, d) { var m = Math.pow(10, d), s = x < 0 ? -1 : 1; return s * Math.round(Math.abs(x) * m * (1 + 1e-12)) / m; }
  function fmt(x, d) {
    if (x === null || x === undefined || isNaN(x)) return '—';
    return rnd(x, d || 0).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }
  /* 上下界進位後相同就只寫一個 */
  function rng(lo, hi, d) { var a = fmt(lo, d), b = fmt(hi, d); return a === b ? a + '%' : a + '% 到 ' + b + '%'; }
  /* 家數偏少：滿 3 年可觀察 1～29 家的格子，只顯示、標「家數偏少」，不進任何判讀與檢定 */
  var FEW_TAG = '<em class="sv-few">家數偏少</em>';
  var FEW_NOTE = '標「家數偏少」的格子滿 3 年不到 30 家，數字只供參考，換幾家店結果就會差很多；有些業態在這一帶本來就開不了幾家。';
  function fewCnt(n, a, b) { return fmt(n) + ' 家裡 ' + (a === b ? fmt(a) : fmt(a) + ' 到 ' + fmt(b)) + ' 家還在'; }
  var SCALE = { n: 1, d: 1, w: 1e4, iw: 10, p: 0.01, ww: 1e4 };
  function fmtSpec(v, spec) {
    var m = /^(n|d|w|iw|p|ww|M|R|r)(\d)$/.exec(spec);
    if (!m) throw new Error('bad fmt ' + spec);
    var k = m[1], dg = +m[2];
    if (k === 'r') return Array.isArray(v) ? rng(v[0], v[1], dg) : rng(v.lo, v.hi, dg);   /* 已是 % 的上下界：{lo, hi} 或 [lo, hi] */
    if (k === 'M' || k === 'R') {
      if (!v || !v.ok || v.n < 10) return '樣本不足（' + (v ? v.n : 0) + ' 筆）';
      return k === 'M' ? fmt(v.med / 1e4, dg) + ' 萬' : fmt(v.med, dg) + ' 元';
    }
    if (typeof v !== 'number') return String(v);
    return fmt(v / SCALE[k], dg);
  }
  function resolve(path) {
    var p = path.split('.'), o;
    var h = p.shift();
    if (h === 'Q') o = D.units.QP_ALL; else if (h === 'L') o = D.units.LK_ALL; else if (h === '$') o = D; else o = D.units[h];
    for (var i = 0; i < p.length; i++) { if (o == null) throw new Error('missing ' + path); o = o[p[i]]; }
    if (o == null) throw new Error('missing ' + path);
    return o;
  }
  function fillValues() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-v]'), function (el) {
      var a = el.getAttribute('data-v').split('|');
      var v = resolve(a[0]);
      el.textContent = a[1] ? fmtSpec(v, a[1]) : String(v);
    });
  }

  /* ---------- 研究補充（deep/）：衍生值存原值，進位在顯示時一次 ---------- */
  function buildR(pc, vs, sw) {
    var Q = pc.inventory.QP_ALL, L = pc.inventory.LK_ALL, M = sw.overlap_median;
    function pick(list, field, key, pl) { var o = list.filter(function (z) { return z[field] === key; })[0][pl]; return { lo: o.b.surv, hi: o.a.surv, n: o.a.n }; }
    function two(list, field, key) { return { QP: pick(list, field, key, '青埔'), LK: pick(list, field, key, '林口') }; }
    var g10 = sw.desc.pop_growth;
    D.R = {
      pc: pc, vs: vs,
      sw: { popg: M['開店後人口年化成長率'], dst: M['離站距離（m）'], den: M['開店時 300m 內店家數'], corr: sw.corr_popg_qp, desc: sw.desc },
      sv: { g310: two(g10, 'bin', '3～10%'), s1000: two(sw.desc.dist_station, 'bin', '500～1000m') },
      d: {
        inc_gap_pct: (pc.income.QP_ALL.per_capita_thousand / pc.income.LK_ALL.per_capita_thousand - 1) * 100,
        dens_gap_pct: (Q.shops_per1000_pop / L.shops_per1000_pop - 1) * 100,
        food_pop_gap_pct: (Q['餐飲_per1000_pop'] / L['餐飲_per1000_pop'] - 1) * 100,
        food_hh_gap_pct: (Q['餐飲_per1000_hh'] / L['餐飲_per1000_hh'] - 1) * 100,
        shop_inc_less_pct: (1 - Q.shops_per_income_pool_100m / L.shops_per_income_pool_100m) * 100,
        food_inc_gap_pct: (Q.food_per_income_pool_100m / L.food_per_income_pool_100m - 1) * 100,
        hh_size_less_pct: (1 - (Q.pop_2025 / Q.hh_2025) / (L.pop_2025 / L.hh_2025)) * 100,
        qp_hh_growth_2425_pct: (pc.hh.QP_ALL.hh_2025 / pc.hh.QP_ALL.hh_2024 - 1) * 100,
        visit_mult: vs.qp_per_resident_year / vs.lk_per_resident_year,
        lk_g10_n: g10.filter(function (z) { return z.bin === '10～20%' || z.bin === '>20%'; }).reduce(function (a, z) { return a + z['林口'].a.n; }, 0),
        qp22_pct: D.surv.strata_n['2022 起'].qp / D.surv.QP.n * 100
      },
      /* 逐家模型（有位置資料的店）：只放「在青埔」、一次加一個條件、全部一起放的 p */
      m: (function (g) {
        return { n: g.n_qp + g.n_lk, n_qp: g.n_qp, n_lk: g.n_lk, pa: g.p.a, pb: g.p.b, full_a: g.p_full.a, full_b: g.p_full.b,
          xn: g.xy.n, xn_qp: g.xy.n_qp, xn_lk: g.xy.n_lk, xpa: g.xy.p.a, xpb: g.xy.p.b, xhra: g.xy.hr.a, xhrb: g.xy.hr.b,
          add: { lo: Math.min(g.p_add_one.a[0], g.p_add_one.b[0]), hi: Math.max(g.p_add_one.a[1], g.p_add_one.b[1]) } };
      })(sw.model_gap),
      within_min_p: sw.within_min_p
    };
    survChecks();
  }
  /* 文字裡的檢定判讀對資料（p < 0.05 算站得住）；對不上就在 console 報錯 */
  function survChecks() {
    var S = D.surv, M = D.R.m, sig = function (o) { return o.a_p < 0.05 && o.b_p < 0.05; }, none = function (o) { return o.a_p >= 0.05 && o.b_p >= 0.05; };
    var ck = [
      ['整條曲線兩版都站得住、青埔較高', sig(S.logrank) && S.QP.a.s3 > S.LK.a.s3 && S.QP.b.s3 > S.LK.b.s3],
      ['分層只有搬走算關店那一版站得住', S.logrank_strat.a_p >= 0.05 && S.logrank_strat.b_p < 0.05],
      ['2019～2021 分不出', none(S.logrank_cohort['2019～2021'])],
      ['2022 起分不出', none(S.logrank_cohort['2022 起'])],
      ['餐飲分不出', none(S.logrank_cat['餐飲'])],
      ['零售分不出', none(S.logrank_cat['零售'])],
      ['全部有座標的店只放青埔，兩版都站得住、青埔較慢關', M.xpa < 0.05 && M.xpb < 0.05 && M.xhra < 1 && M.xhrb < 1],
      ['整條曲線有一版只是剛過門檻（0.04 到 0.05）', Math.max(S.logrank.a_p, S.logrank.b_p) >= 0.04 && Math.max(S.logrank.a_p, S.logrank.b_p) < 0.05],
      ['能算人口變化的店全部條件一起放，兩版都分不出', M.full_a >= 0.05 && M.full_b >= 0.05],
      ['兩地內部條件都看不出', D.R.within_min_p >= 0.05],
      ['2024 年以來新店面成交青埔不低於林口（主張句）', D.units.QP_ALL.price.sale_new_2024.med >= D.units.LK_ALL.price.sale_new_2024.med],
      ['林口 2024 年以來新店面成交不到 30 筆（主張句寫「筆數少」）', D.units.LK_ALL.price.sale_new_2024.n < 30],
      ['青埔 2024 年以來新店面成交 30 筆以上（開頭段只對林口寫「筆數少」）', D.units.QP_ALL.price.sale_new_2024.n >= 30]
    ];
    ck.forEach(function (c) { if (!c[1]) console.error('存活判讀對不上資料：' + c[0]); });
  }

  /* 哪種店撐得久（deep/tax_class.json，~/rezoning-shop/scripts/P_page_T2.py 產出）：新北市＋桃園市 2019 起開店的店面型行號，稅籍狀態認定歇業。
     細類按 3 年存活上下界中點排序；類名「其他…」的收容類來源已排除，補習類家數太少另外說明。 */
  function buildT(T) {
    D.T = T;
    var cls = T.classes.filter(function (c) { return !/^補習/.test(c.c); });
    T.tutor = T.classes.filter(function (c) { return /^補習/.test(c.c); })[0];
    T.hi = cls.filter(function (c) { return c.final === '明確高於整體'; });
    T.lo = cls.filter(function (c) { return c.final === '明確低於整體'; });
    T.vg = cls.filter(function (c) { return c.final === '分不出'; });
    T.n_hi = T.hi.length; T.n_lo = T.lo.length; T.n_vg = T.vg.length;
    T.pharm = cls.filter(function (c) { return c.c === '藥局藥品'; })[0];
    T.cu_hi = T.cuisine.filter(function (c) { return c.verdict === '明確高於整體'; });
    T.cu_lo = T.cuisine.filter(function (c) { return c.verdict === '明確低於整體'; });
    T.cu_vg_n = T.cuisine.length - T.cu_hi.length - T.cu_lo.length;
    T.new_top = T.new.slice(0, 5); T.new_bot = T.new.slice(-5).reverse();
    T.vague_n = T.vague.length; T.vague_list = T.vague.join('、');
    /* 抽查：已歇業抽 40 家有 3 家仍營業；營業中查得到 12 家有 2 家不在；樓上或住宅門牌 3＋6 家 */
    var sp = T.spot, num = function (k, re) { var m = re.exec(sp[k]); if (!m) throw new Error('spot ' + k); return m.slice(1).map(Number); };
    var cl = num('稅籍說關、其實仍在營業（B＋D）／查得到的已歇業', /^(\d+)／(\d+)/), op = num('稅籍說營業中、其實沒在營業（X）／查得到的營業中', /^(\d+)／(\d+)/),
      nf = num('不是店面（F，樓上或住宅門牌）：已歇業／營業中', /^(\d+)／(\d+)、(\d+)／(\d+)/);
    T.sp = { cl_n: nf[1], cl_alive: cl[0], op_n: nf[3], op_seen: op[1], op_gone: op[0], nf: nf[0] + nf[2], nf_n: nf[1] + nf[3] };
    var ck = [
      ['標題：洗衣、便利商店、修車最高', T.hi[0].c === '洗衣' && T.hi[1].c === '便利商店' && T.hi[2].c === '機車維修'],
      ['標題：明確低於只有餐廳、夾娃娃機店', T.lo.length === 2 && T.lo[0].c === '餐廳' && T.lo[1].c === '夾娃娃機店'],
      ['菜系：明確低於只有手搖飲、明確高於只有早餐', T.cu_lo.length === 1 && T.cu_lo[0].c === '手搖飲' && T.cu_hi.length === 1 && T.cu_hi[0].c === '早餐'],
      ['新設：增加最多美容美體、美甲美睫，減少最多夾娃娃機店、飲料零售', T.new[0].c === '美容美體' && T.new[1].c === '美甲美睫' && T.new_bot[0].c === '夾娃娃機店' && T.new_bot[1].c === '飲料零售']
    ];
    ck.forEach(function (c) { if (!c[1]) console.error('細類文字對不上資料：' + c[0]); });
  }
  function tblCu() {
    var T = D.T, F = T.food;
    function row(lab, x, v, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(lab) + '</td><td>' + rng(x.lo, x.hi, 0) + '</td><td>' + fmt(x.n_obs3) + '</td><td>' + esc(v) + '</td></tr>'; }
    document.getElementById('tblCu').innerHTML = '<thead><tr><th>菜系</th><th>3 年後還在</th><th>滿 3 年家數</th><th>跟餐飲整體比</th></tr></thead><tbody>' +
      row('餐飲整體', F, '', 'bd') +
      T.cu_hi.map(function (c) { return row(c.c, c, '明確高於'); }).join('') +
      T.cu_lo.map(function (c) { return row(c.c, c, '明確低於'); }).join('') +
      '<tr><td>其餘 ' + T.cu_vg_n + ' 種菜系</td><td>—</td><td>—</td><td>分不出</td></tr></tbody>';
  }
  function tblT() {
    var T = D.T, x2 = function (r) { return fmt(r, 2); };
    function row(r) { return '<tr><td>' + esc(r.c) + '</td><td>' + fmt(r.new3) + '</td><td>' + fmt(r.newprev3) + '</td><td>' + x2(r.ratio) + '</td></tr>'; }
    document.getElementById('tblT').innerHTML = '<thead><tr><th>細類</th><th>近三年新設（家）</th><th>前三年新設（家）</th><th>倍數</th></tr></thead><tbody>' +
      '<tr class="sub"><td colspan="4">增加最多</td></tr>' + T.new_top.map(row).join('') +
      '<tr class="sub"><td colspan="4">減少最多</td></tr>' + T.new_bot.map(row).join('') +
      '<tr class="bd"><td>全部店面型行號</td><td>' + fmt(T.new_all.new3) + '</td><td>' + fmt(T.new_all.newprev3) + '</td><td>' + x2(T.new_all.ratio) + '</td></tr></tbody>';
  }

  /* ---------- 表格 ---------- */
  function ok(o) { return o && o.ok && o.n >= 10; }
  function med(o, dg, k) { return ok(o) ? fmt(o.med / (k || 1e4), dg) : '樣本不足（' + (o ? o.n : 0) + ' 筆）'; }
  function medn(o, dg, k) { return ok(o) ? fmt(o.med / (k || 1e4), dg) + '（' + o.n + '）' : '樣本不足（' + (o ? o.n : 0) + ' 筆）'; }
  function head2(first) {
    return '<thead><tr><th rowspan="2">' + first + '</th><th colspan="4" class="hq">青埔</th><th colspan="4" class="hl">林口</th></tr><tr>' +
      ORDER.map(function (u) { return '<th class="' + (u.indexOf('LK') === 0 ? 'hl' : 'hq') + '">' + SHORT[u] + '</th>'; }).join('') + '</tr></thead>';
  }
  function rows(list, cellFn) {
    return '<tbody>' + list.map(function (r) {
      return '<tr' + (r.cls ? ' class="' + r.cls + '"' : '') + '><td>' + esc(r.label) + '</td>' + ORDER.map(function (u) { return '<td>' + cellFn(r, D.units[u], u) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody>';
  }
  function tbl1() {
    var R = [
      { label: '2025 年底人口', f: function (u) { return fmt(u.demand.pop_2025); } },
      { label: '2019→2025 增加', f: function (u) { return '+' + fmt(u.demand.growth_1925_pct, 1) + '%'; } },
      { label: '每戶人數', f: function (u) { return fmt(u.demand.hh_size_2025, 2); } },
      { label: '0～9 歲占比', f: function (u) { return fmt(u.demand.age0_9_pct, 1) + '%'; } },
      { label: '30～39 歲占比', f: function (u) { return fmt(u.demand.age30_39_pct, 1) + '%'; } },
      { label: '70 歲以上占比', f: function (u) { return fmt(u.demand.age70p_pct, 1) + '%'; } },
      { label: '所得中位數（萬元，2023 年所得）', f: function (u) { return fmt(u.demand.income_median_thousand_112 / 10, 1); } },
      { label: '每人所得（萬元，2023 年所得）', f: function (u, id) { return fmt(D.R.pc.income[id].per_capita_thousand / 10, 1); } }
    ];
    document.getElementById('tbl1').innerHTML = head2('項目') + rows(R, function (r, u, id) { return r.f(u, id); });
  }
  function tbl2() {
    var Q = D.units.QP_ALL, L = D.units.LK_ALL, R = [];
    Object.keys(Q.biz.cats).forEach(function (c) {
      Object.keys(Q.biz.cats[c].sub).forEach(function (s) {
        var a = Q.biz.cats[c].sub[s].per1000, b = L.biz.cats[c].sub[s].per1000;
        R.push({ label: c + '｜' + s, c: c, s: s, cls: Math.abs(a - b) > 0.3 ? 'bd' : '' });
      });
    });
    document.getElementById('tbl2').innerHTML = head2('細類') + rows(R, function (r, u) { var x = u.biz.cats[r.c] && u.biz.cats[r.c].sub[r.s]; return fmt(x ? x.per1000 : 0, 2); });
  }
  function tblD() {
    var I = D.R.pc.inventory, Q = I.QP_ALL, L = I.LK_ALL, B = D.R.vs.breakeven;
    function two(a, b, dg) { return '<td>' + fmt(a, dg) + '</td><td>' + fmt(b, dg) + '</td>'; }
    function row(label, cells) { return '<tr><td>' + esc(label) + '</td>' + cells + '</tr>'; }
    function be(label, key) { return row(label, '<td colspan="2" style="text-align:center">' + fmt(B[key].shops, 2) + ' 位</td><td colspan="2" style="text-align:center">' + fmt(B[key].food, 2) + ' 位</td>'); }
    var h = '<thead><tr><th rowspan="2">算法</th><th colspan="2">全部店面型商家</th><th colspan="2">餐飲</th></tr><tr><th class="hq">青埔</th><th class="hl">林口</th><th class="hq">青埔</th><th class="hl">林口</th></tr></thead>';
    document.getElementById('tblD').innerHTML = h + '<tbody>' +
      row('每千位居民（家）', two(Q.shops_per1000_pop, L.shops_per1000_pop, 1) + two(Q['餐飲_per1000_pop'], L['餐飲_per1000_pop'], 1)) +
      row('每千戶（家）', two(Q.shops_per1000_hh, L.shops_per1000_hh, 1) + two(Q['餐飲_per1000_hh'], L['餐飲_per1000_hh'], 1)) +
      row('每幾萬元居民年所得有一家（萬元）', two(Q.income_wan_per_shop, L.income_wan_per_shop, 0) + two(Q.income_wan_per_food, L.income_wan_per_food, 0)) +
      '<tr class="bd"><td colspan="5" style="text-align:left">外地客折成幾位居民，青埔才會比林口少</td></tr>' +
      be('手機訊號推估人次', 'telecom_visits') + be('高鐵加機捷進出', 'thsr_mrt_riders') + be('只算機捷', 'mrt_only') + '</tbody>';
  }
  function tblS() {
    var dsc = D.R.sw.desc;
    var R = [
      ['開店後周邊人口每年增加 3%～10%', dsc.pop_growth, 'bin', '3～10%'],
      ['離捷運站 500 公尺內', dsc.dist_station, 'bin', '<500m'],
      ['離捷運站 500～1,000 公尺', dsc.dist_station, 'bin', '500～1000m'],
      ['人口每年增加不到 10% 且離站 1 公里內', dsc.cross, 'cell', '成長<10%／年、離站≤1km'],
      ['開店後周邊人口每年增加 10%～20%', dsc.pop_growth, 'bin', '10～20%'],
      ['離捷運站 1,000～2,000 公尺', dsc.dist_station, 'bin', '1000～2000m'],
      ['人口每年增加 10% 以上且離站 1 公里內', dsc.cross, 'cell', '成長≥10%／年、離站≤1km'],
      ['人口每年增加 10% 以上且離站超過 1 公里', dsc.cross, 'cell', '成長≥10%／年、離站>1km']
    ];
    /* 30 家以上照舊；1～29 家標家數偏少（10 家以上給比例，不到 10 家寫幾家裡幾家還在）；任一地 0 家的條件不列 */
    function cell(x) {
      if (x.a.n >= 30) return rng(x.b.surv, x.a.surv, 1) + '<span class="rz-n">（' + x.a.n + '）</span>';
      var fa = x.a.few, fb = x.b.few;
      if (!fa || !fb) { console.error('表 4 缺家數偏少的數字'); return '—'; }
      return '<span class="tf-small">' + (fa.surv !== undefined ? rng(fb.surv, fa.surv, 1) : fewCnt(x.a.n, fb.alive, fa.alive)) + '</span>' + FEW_TAG + '<span class="rz-n">（' + x.a.n + '）</span>';
    }
    var body = R.map(function (r) {
      var o = r[1].filter(function (z) { return z[r[2]] === r[3]; })[0];
      if (!o['青埔'].a.n || !o['林口'].a.n) return '';
      return '<tr><td>' + esc(r[0]) + '</td><td>' + cell(o['青埔']) + '</td><td>' + cell(o['林口']) + '</td></tr>';
    }).join('');
    document.getElementById('tblS').innerHTML = '<thead><tr><th>條件</th><th class="hq">青埔</th><th class="hl">林口</th></tr></thead><tbody>' + body + '</tbody>';
    document.getElementById('tblSNote').textContent = FEW_NOTE;
  }
  function tbl3() {
    var S = D.surv;
    function cell(pl, key, obs) {
      var x = pl.sub[key], n = obs;
      if (n < 30) return '家數不足';
      return rng(x.b * 100, x.a * 100, 1) + '<span class="rz-n">（' + n + '）</span>';
    }
    var R = [
      ['全部行號', function (p) { return S[p].n3 < 30 ? '家數不足' : rng(S[p].b.s3 * 100, S[p].a.s3 * 100, 1) + '<span class="rz-n">（' + S[p].n3 + '）</span>'; }],
      ['2019～2021 年設立', function (p) { return cell(S[p], 'c1921', S[p].sub.c1921.obs); }],
      ['餐飲', function (p) { return cell(S[p], 'food', S[p].sub.food.obs); }],
      ['零售', function (p) { return cell(S[p], 'retail', S[p].sub.retail.obs); }],
      ['2022 年起設立，開店 1 年後', function (p) { return cell(S[p], 'c22_1', S[p].sub.c22_1.obs); }],
      ['2022 年起設立，開店 2 年後', function (p) { return cell(S[p], 'c22_2', S[p].sub.c22_2.obs); }]
    ];
    document.getElementById('tbl3').innerHTML = '<thead><tr><th>群組</th><th class="hq">青埔</th><th class="hl">林口</th></tr></thead><tbody>' +
      R.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + r[1]('QP') + '</td><td>' + r[1]('LK') + '</td></tr>'; }).join('') + '</tbody>';
  }
  function tbl4() {
    var R = [
      { label: '2016 年後完工店面大樓棟數（其中已完工）', f: function (u) { return fmt(u.supply.bld_new16) + '（' + fmt(u.supply.bld_new16_done) + '）'; } },
      { label: '每千位居民棟數', f: function (u) { return fmt(u.supply.bld_new16_per1000, 2); } },
      { label: '2015 年前完工棟數', f: function (u) { return fmt(u.supply.bld_old); } },
      { label: '還沒登記完工的住家（戶）', f: function (u) { return fmt(u.supply.pipe_new_units); } },
      { label: '還沒登記完工的住家，每千位居民（戶）', f: function (u) { return fmt(u.supply.pipe_new_units_per1000, 1); } },
      { label: '建照較早看不出交屋了沒的戶數（另列）', f: function (u) { return fmt(u.supply.pipe_old_units); } }
    ];
    document.getElementById('tbl4').innerHTML = head2('項目') + rows(R, function (r, u) { return r.f(u); });
  }
  function tbl5() {
    var R = [
      { label: '成交中位（萬／坪，筆數）', f: function (u) { return medn(u.price.sale_new, 1); } },
      { label: '成交四分位（萬／坪）', f: function (u) { var o = u.price.sale_new; return ok(o) ? fmt(o.q1 / 1e4, 1) + '～' + fmt(o.q3 / 1e4, 1) : '樣本不足（' + o.n + ' 筆）'; } },
      { label: '2024 年以來成交中位（萬／坪，筆數）', f: function (u) { return medn(u.price.sale_new_2024, 1); } },
      { label: '2015 年前完工對照（萬／坪，筆數）', f: function (u) { return medn(u.price.sale_old, 1); } },
      { label: '總價中位（萬元）', f: function (u) { return ok(u.price.sale_new) ? fmt(u.price.sale_new_total_wan_med) : '樣本不足（' + u.price.sale_new.n + ' 筆）'; } },
      { label: '面積中位（坪）', f: function (u) { return ok(u.price.sale_new) ? fmt(u.price.sale_new_area_med, 1) : '樣本不足（' + u.price.sale_new.n + ' 筆）'; } },
      { label: '月租中位（元／坪／月，筆數）', f: function (u) { return medn(u.price.rent_new, 0, 1); } },
      { label: '2025 年以來月租（元／坪／月，筆數）', f: function (u) { return medn(u.price.rent_new_2025, 0, 1); } },
      { label: '毛報酬率（%，筆數）', f: function (u) { var o = u.price.yield_new; return ok(o) ? fmt(o.med, 2) + '（' + o.n + '）' : '樣本不足（' + o.n + ' 筆）'; } },
      { label: '一樓店面對同棟樓上住家（倍）', f: function (u) { var o = u.price.upstairs_ratio; return ok(o) ? fmt(o.med, 2) + '（' + o.n + '）' : '樣本不足（' + o.n + ' 筆）'; } },
      { label: '預售店面成交中位（萬／坪，筆數）', f: function (u) { return medn(u.price.presale, 1); } },
      { label: '591 出售開價（萬／坪，筆數）', f: function (u) { var o = u.price.l591_sale1_new; return ok(o) ? fmt(o.med, 1) + '（' + o.n + '）' : '樣本不足（' + o.n + ' 筆）'; } },
      { label: '591 出租開價，換成權狀坪（元／坪／月，筆數）', f: function (u) { return medn(u.price.l591_rent1_conv, 0, 1); } },
      { label: '開價高於 2024 年以來成交（%）', f: function (u) { return ok(u.price.sale_new_2024) && ok(u.price.l591_sale1_new) ? fmt(u.price.ask_vs_trade_2024_pct, 1) + '%' : '樣本不足'; } }
    ];
    document.getElementById('tbl5').innerHTML = head2('項目') + rows(R, function (r, u) { return r.f(u); });
  }

  /* ---------- 圖 ---------- */
  function mk(id, opt, h) {
    var el = document.getElementById(id);
    if (h) el.style.height = h + 'px';
    var c = echarts.getInstanceByDom(el) || echarts.init(el);
    opt.textStyle = { fontFamily: FONT, fontSize: 11 };
    opt.animationDuration = 400;
    c.setOption(opt, true); if (charts.indexOf(c) < 0) charts.push(c); return c;
  }
  function xAx(extra) { return Object.assign({ type: 'category', axisTick: { show: false }, axisLine: { lineStyle: { color: BASE } }, axisLabel: { color: MUTED, fontSize: 11 } }, extra || {}); }
  function yAx(extra) { return Object.assign({ type: 'value', axisLabel: { color: MUTED, fontSize: 11 }, splitLine: { lineStyle: { color: GRID } } }, extra || {}); }
  function legend(extra) { return Object.assign({ top: 0, type: 'scroll', textStyle: { color: INK, fontSize: 12 }, icon: 'roundRect', itemWidth: 22, itemHeight: 3 }, extra || {}); }
  var GRIDC = { left: 52, right: 18, top: 44, bottom: 30 };
  function uColor(u) { return u.indexOf('LK') === 0 ? SL[u] : SQ[u]; }
  function uDash(u) { return u.indexOf('LK') === 0 ? 'dashed' : 'solid'; }
  function seg(id, cb) {
    var el = document.getElementById(id); if (!el) return;
    el.addEventListener('click', function (e) {
      var v = e.target.getAttribute && e.target.getAttribute('data-fl'); if (!v) return;
      Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) { b.classList.toggle('on', b === e.target); });
      cb(v);
    });
  }
  function unitsFor(view) { return view === 'all' ? ['QP_ALL', 'LK_ALL'] : ['A18', 'A19', 'A17', 'LK01', 'LK02', 'LK03']; }
  function uName(u, view) { return view === 'all' ? (u === 'QP_ALL' ? '青埔' : '林口') : SUBNAME[u]; }

  function fig1(view) {
    var yrs = ['2016', '2019', '2024', '2025'];
    mk('fig1', {
      color: [CQ, CL], legend: legend(), grid: GRIDC, tooltip: { trigger: 'axis', valueFormatter: function (v) { return fmt(v) + ' 人'; } },
      xAxis: xAx({ data: yrs.map(function (y) { return y + ' 年底'; }) }), yAxis: yAx({ axisLabel: { color: MUTED, formatter: function (v) { return fmt(v); } } }),
      series: unitsFor(view).map(function (u) {
        var d = D.units[u].demand;
        return { name: uName(u, view), type: 'line', symbolSize: 7, lineStyle: { width: 2.5, type: uDash(u), color: uColor(u) }, itemStyle: { color: uColor(u) },
          data: yrs.map(function (y) { return d['pop_' + y]; }), label: { show: true, position: 'top', color: uColor(u), fontSize: 10, formatter: function (p) { return fmt(p.value); } } };
      })
    }, 360);
  }
  function fig2(view) {
    var cats = ['餐飲', '零售', '美容美髮', '其他生活服務', '補習與教育', '仲介與金融'];
    var key = view === 'all' ? 'per1000' : 'per1000_f1';
    var Q = D.units.QP_ALL.biz.cats, L = D.units.LK_ALL.biz.cats;
    var rev = cats.slice().reverse();
    mk('fig2', {
      legend: legend(), grid: { left: 96, right: 40, top: 40, bottom: 26 }, tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: function (v) { return fmt(v, 2) + ' 家'; } },
      xAxis: yAx({ name: '家／千位居民', nameTextStyle: { color: MUTED, fontSize: 11 } }), yAxis: xAx({ data: rev }),
      series: [
        { name: '青埔', type: 'bar', itemStyle: { color: CQ }, barMaxWidth: 16, data: rev.map(function (c) { return Q[c][key]; }), label: { show: true, position: 'right', color: CQ, fontSize: 10, formatter: function (p) { return fmt(p.value, 1); } } },
        { name: '林口', type: 'bar', itemStyle: { color: CL, decal: { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [2, 3], rotation: -0.7, color: 'rgba(255,255,255,.55)' } }, barMaxWidth: 16, data: rev.map(function (c) { return L[c][key]; }), label: { show: true, position: 'right', color: CL, fontSize: 10, formatter: function (p) { return fmt(p.value, 1); } } }
      ]
    }, 340);
  }
  function fig3(view) {
    var ys = ['2021', '2022', '2023', '2024', '2025'];
    mk('fig3', {
      legend: legend(), grid: GRIDC, tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: function (v) { return fmt(v) + ' 家'; } },
      xAxis: xAx({ data: ys.map(function (y) { return y + ' 年'; }) }), yAxis: yAx({ name: '家', nameTextStyle: { color: MUTED, fontSize: 11 } }),
      series: unitsFor(view).map(function (u) {
        var lk = u.indexOf('LK') === 0;
        return { name: uName(u, view), type: 'bar', barMaxWidth: 22, itemStyle: lk ? { color: uColor(u), decal: { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [2, 3], rotation: -0.7, color: 'rgba(255,255,255,.55)' } } : { color: uColor(u) },
          data: ys.map(function (y) { return D.units[u].biz.yearly[y].net; }) };
      })
    }, 340);
  }
  function fig4() {
    var S = D.surv, t = S.t, series = [], pls = [['QP', '青埔', CQ, 'solid'], ['LK', '林口', CL, 'dashed']];
    pls.forEach(function (p) {
      var s = S[p[0]], lo = s.curve_b, hi = s.curve_a;
      /* 上下界之間的淡色帶：直接畫多邊形（橫軸是數值軸，用堆疊畫帶會錯位） */
      series.push({ name: p[1] + '範圍', type: 'custom', silent: true, z: 1, tooltip: { show: false }, data: [[0, lo[0]]],
        renderItem: function (params, api) {
          var up = t.map(function (x, i) { return api.coord([x, hi[i]]); }), dn = t.map(function (x, i) { return api.coord([x, lo[i]]); }).reverse();
          return { type: 'polygon', shape: { points: up.concat(dn) }, style: { fill: p[2], opacity: 0.14 } };
        } });
      series.push({ name: p[1], type: 'line', symbol: 'none', lineStyle: { width: 2.6, type: p[3], color: p[2] }, itemStyle: { color: p[2] }, data: t.map(function (x, i) { return [x, hi[i]]; }) });
    });
    mk('fig4', {
      legend: legend({ data: ['青埔', '林口'] }), grid: { left: 52, right: 20, top: 44, bottom: 40 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'line' }, formatter: function (ps) {
        var i = Math.round(ps[0].axisValue / 0.25); if (isNaN(i) || i < 0 || i >= t.length) i = 0;
        return '開店後第 ' + fmt(t[i], 2) + ' 年<br/><span style="color:' + CQ + '">青埔</span> ' + rng(S.QP.curve_b[i] * 100, S.QP.curve_a[i] * 100, 1) + '<br/><span style="color:' + CL + '">林口</span> ' + rng(S.LK.curve_b[i] * 100, S.LK.curve_a[i] * 100, 1);
      } },
      xAxis: { type: 'value', min: 0, max: 6, interval: 1, name: '開店後第幾年', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: MUTED }, axisLabel: { color: MUTED }, axisLine: { lineStyle: { color: BASE } }, splitLine: { show: false } },
      yAxis: yAx({ min: 0.4, max: 1, axisLabel: { color: MUTED, formatter: function (v) { return Math.round(v * 100) + '%'; } } }),
      series: series
    }, 360);
  }
  /* 細類 3 年存活：淡色條＝含抽樣誤差的範圍，深色段＝上下界；灰色直帶＝全部店面型行號含抽樣誤差的範圍 */
  function rangeChart(id, rows, cOut, cIn) {
    var T = D.T, A = T.all['3'], narrow = window.innerWidth < 600, r = rows.slice().reverse();
    var lab = function (x) { var a = fmt(x.lo, 0), b = fmt(x.hi, 0); return (a === b ? a : a + '～' + b) + '%（' + fmt(x.n_obs3) + '）'; };
    var base = { type: 'bar', stack: 'o', silent: true, barMaxWidth: 12, barGap: '-100%', itemStyle: { color: 'transparent' } };
    return mk(id, {
      grid: { left: narrow ? 96 : 130, right: narrow ? 100 : 104, top: 28, bottom: 26 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: function (ps) { var x = r[ps[0].dataIndex]; return esc(x.c) + '<br/>3 年後還在 ' + fmt(x.lo, 1) + '%～' + fmt(x.hi, 1) + '%<br/>含抽樣誤差 ' + fmt(x.olo, 1) + '%～' + fmt(x.ohi, 1) + '%<br/>滿 3 年可觀察 ' + fmt(x.n_obs3) + ' 家'; } },
      xAxis: yAx({ min: 40, max: 100, interval: narrow ? 20 : 10, axisLabel: { color: MUTED, fontSize: 11, formatter: '{value}%' } }),
      yAxis: [xAx({ data: r.map(function (x) { return x.c; }), axisLabel: { color: INK, fontSize: 11 } }),
        xAx({ position: 'right', data: r.map(lab), axisLine: { show: false }, axisLabel: { color: INK, fontSize: 10, margin: 6 } })],
      series: [
        Object.assign({}, base, { data: r.map(function (x) { return x.olo; }),
          markArea: { silent: true, itemStyle: { color: 'rgba(111,102,90,0.16)' }, label: { show: true, position: 'top', distance: 4, color: MUTED, fontSize: 10, formatter: '整體 ' + fmt(A.lo, 0) + '%～' + fmt(A.hi, 0) + '%' }, data: [[{ xAxis: A.olo }, { xAxis: A.ohi }]] } }),
        { type: 'bar', stack: 'o', barMaxWidth: 12, barGap: '-100%', data: r.map(function (x) { return x.ohi - x.olo; }), itemStyle: { color: cOut } },
        Object.assign({}, base, { stack: 'i', barGap: '-100%', data: r.map(function (x) { return x.lo; }) }),
        { type: 'bar', stack: 'i', barMaxWidth: 12, barGap: '-100%', data: r.map(function (x) { return Math.max(x.hi - x.lo, 0.4); }), itemStyle: { color: cIn } }
      ]
    }, 22 * r.length + 62);
  }
  function figT() {
    var T = D.T;
    rangeChart('figT', T.hi.concat(T.lo), function (p) { return p.dataIndex < D.T.n_lo ? 'rgba(185,28,28,0.28)' : 'rgba(15,118,110,0.28)'; },
      function (p) { return p.dataIndex < D.T.n_lo ? '#b91c1c' : '#0f766e'; });
    var dt = document.getElementById('tVague'), done = false;
    dt.addEventListener('toggle', function () { if (dt.open && !done) { done = true; rangeChart('figT2', T.vg, 'rgba(111,102,90,0.22)', '#8c8478'); } });
    /* 家數偏少的細類（滿 3 年 1～29 家）：另列一表，不跟整體比 */
    var ts = document.getElementById('tSmall');
    if (T.small && T.small.length) {
      ts.querySelector('summary span').textContent = '看家數偏少的 ' + T.small.length + ' 類（滿 3 年不到 30 家，不跟整體比）';
      ts.querySelector('table').innerHTML = '<thead><tr><th>細類</th><th>3 年後還在</th><th>滿 3 年家數</th></tr></thead><tbody>' + T.small.map(function (x) {
        return '<tr class="tf-small"><td>' + esc(x.c) + FEW_TAG + '</td><td>' + (x.show === 'pct' ? rng(x.lo, x.hi, 0) : fewCnt(x.n_obs3, x.alive_lo, x.alive_hi)) + '</td><td>' + fmt(x.n_obs3) + '</td></tr>';
      }).join('') + '</tbody>';
      ts.querySelector('p').textContent = FEW_NOTE;
      ts.hidden = false;
    }
  }
  function fig5() {
    var OC = D.occ_curves, series = [], names = [];
    var shadeQ = { '2016-2018': '#1e40af', '2019-2021': '#3b82f6', '2022-2024': '#93c5fd' }, shadeL = { '2016-2018': '#7c2d12', '2019-2021': '#ea580c', '2022-2024': '#fdba74' };
    var sym = { '2016-2018': 'circle', '2019-2021': 'rect', '2022-2024': 'triangle' };
    [['QP', '青埔', shadeQ, 'solid'], ['LK', '林口', shadeL, 'dashed']].forEach(function (p) {
      Object.keys(OC[p[0]]).forEach(function (coh) {
        var arr = OC[p[0]][coh], nm = p[1] + ' ' + coh + ' 完工';
        names.push(nm);
        series.push({ name: nm, type: 'line', symbol: sym[coh], symbolSize: 7, connectNulls: false, lineStyle: { width: 2.3, type: p[3], color: p[2][coh] }, itemStyle: { color: p[2][coh] },
          data: arr.map(function (r) { return r.den >= 20 ? [r.n, r.occ / r.den] : [r.n, null]; }) });
      });
    });
    mk('fig5', {
      legend: legend({ data: names }), grid: { left: 52, right: 20, top: 56, bottom: 40 },
      tooltip: { trigger: 'axis', valueFormatter: function (v) { return v == null ? '—' : fmt(v * 100, 1) + '%'; } },
      xAxis: { type: 'value', min: 0, max: 8, interval: 1, name: '完工後第幾年底', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: MUTED }, axisLabel: { color: MUTED }, axisLine: { lineStyle: { color: BASE } }, splitLine: { show: false } },
      yAxis: yAx({ min: 0, axisLabel: { color: MUTED, formatter: function (v) { return Math.round(v * 100) + '%'; } } }),
      series: series
    }, 400);
  }
  function fig6() {
    var yrs = []; for (var y = 2016; y <= 2026; y++) yrs.push(y);
    function s(u, nm, col, dash) {
      var m = {}; D.units[u].price.sale_year_series.forEach(function (r) { m[r.year] = r; });
      return { name: nm, type: 'line', symbolSize: 7, lineStyle: { width: 2.5, type: dash, color: col }, itemStyle: { color: col }, connectNulls: false,
        data: yrs.map(function (y) { var r = m[y]; return r && r.plot && r.n >= 10 ? { value: r.med / 1e4, n: r.n } : null; }) };
    }
    mk('fig6', {
      legend: legend(), grid: GRIDC,
      tooltip: { trigger: 'axis', formatter: function (ps) {
        return ps[0].axisValue + ' 年<br/>' + ps.map(function (p) { return p.data ? '<span style="color:' + p.color + '">' + p.seriesName + '</span> ' + fmt(p.data.value, 1) + ' 萬／坪（' + p.data.n + ' 筆）' : ''; }).filter(Boolean).join('<br/>');
      } },
      xAxis: xAx({ data: yrs.map(String) }), yAxis: yAx({ name: '萬／坪', nameTextStyle: { color: MUTED, fontSize: 11 }, min: 20 }),
      series: [s('QP_ALL', '青埔', CQ, 'solid'), s('LK_ALL', '林口', CL, 'dashed')]
    }, 360);
  }

  /* ---------- 範圍小地圖 ---------- */
  function jget(f) { return fetch('data/' + f).then(function (r) { if (!r.ok) throw new Error(f); return r.json(); }); }
  function miniMap(id, geo, colors, nameOf, dash) {
    var map = L.map(id, { preferCanvas: true, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者' }).addTo(map);
    var gj = L.geoJSON(geo, {
      style: function (f) { var c = colors[f.properties.id]; return { color: c, weight: 2.5, dashArray: dash || null, fillColor: c, fillOpacity: 0.22 }; },
      onEachFeature: function (f, ly) { ly.bindTooltip(nameOf(f.properties), { permanent: true, direction: 'center', className: 'rz-tip' }); }
    }).addTo(map);
    map.fitBounds(gj.getBounds(), { padding: [10, 10] });
  }
  function maps() {
    Promise.all([jget('qp_zones_geo.json'), jget('lk_areas_geo.json')]).then(function (r) {
      var qn = { A17: 'A17 領航', A18: 'A18 高鐵站前', A19: 'A19 體育園區' }, ln = { LK01: '前段', LK02: '中段', LK03: '後段' };
      miniMap('mapQ', r[0], { A18: SQ.A18, A19: SQ.A19, A17: SQ.A17 }, function (p) { return qn[p.id] || p.id; }, null);
      miniMap('mapL', r[1], { LK01: SL.LK01, LK02: SL.LK02, LK03: SL.LK03 }, function (p) { return ln[p.id] || p.id; }, '7 6');
    }).catch(function (e) { console.warn('map', e); });
  }

  function init() {
    fillValues(); tbl1(); tblD(); tbl2(); tbl3(); tblS(); tbl4(); tbl5(); tblCu(); tblT();
    fig1('all'); fig2('all'); fig3('all'); fig4(); figT(); fig5(); fig6();
    seg('sw1', fig1); seg('sw2', fig2); seg('sw3', fig3);
    maps();
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { charts.forEach(function (c) { c.resize(); }); }, 120); });
  }
  function dget(f) { return jget('deep/' + f); }
  jget('compare.json').then(function (j) { D = j; return Promise.all([dget('percapita.json'), dget('visitors.json'), dget('survival_why.json'), dget('tax_class.json')]); })
    .then(function (r) { buildR(r[0], r[1], r[2]); buildT(r[3]); init(); }).catch(function (e) { console.error(e); document.body.setAttribute('data-err', String(e)); });
})();
