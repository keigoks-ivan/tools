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
  var SCALE = { n: 1, d: 1, w: 1e4, iw: 10, p: 0.01, ww: 1e4 };
  function fmtSpec(v, spec) {
    var m = /^(n|d|w|iw|p|ww|M|R)(\d)$/.exec(spec);
    if (!m) throw new Error('bad fmt ' + spec);
    var k = m[1], dg = +m[2];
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
        lk_g10_n: g10.filter(function (z) { return z.bin === '10～20%' || z.bin === '>20%'; }).reduce(function (a, z) { return a + z['林口'].a.n; }, 0)
      }
    };
  }

  /* 哪種店撐得久（deep/trade_fine.json，P_page_T.py 產出）：細類以內部名稱為鍵，方便頁面 data-v 取值 */
  function buildT(T) {
    var by = function (a) { var o = {}; a.forEach(function (r) { o[r.fine] = r; }); return o; };
    D.T = T; T.sv = by(T.surv); T.ac = by(T.accel);
  }
  function tblT() {
    var T = D.T, x1 = function (r) { return fmt(r, 1); };
    document.getElementById('tLow').textContent = T.low.map(function (r) { return r.label; }).join('、');
    document.getElementById('tblT').innerHTML = '<thead><tr><th>細類</th><th>近三年新設（家）</th><th>前三年新設（家）</th><th>倍數</th></tr></thead><tbody>' +
      T.accel.map(function (r) { return '<tr><td>' + esc(r.label) + '</td><td>' + fmt(r.new3) + '</td><td>' + fmt(r.newprev3) + '</td><td>' + x1(r.ratio) + '</td></tr>'; }).join('') +
      '<tr class="bd"><td>全部行號（含店名看不出業態的）</td><td>' + fmt(T.all.new3) + '</td><td>' + fmt(T.all.newprev3) + '</td><td>' + x1(T.all.ratio) + '</td></tr></tbody>';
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
      ['人口每年增加不到 10% 且離站 1 公里內', dsc.cross, 'cell', '成長<10%／年、離站≤1km']
    ];
    function cell(x) { return x.a.n < 30 ? '家數不足' : rng(x.b.surv, x.a.surv, 1) + '（' + x.a.n + '）'; }
    var body = R.map(function (r) {
      var o = r[1].filter(function (z) { return z[r[2]] === r[3]; })[0];
      if (o['青埔'].a.n < 30 || o['林口'].a.n < 30) return '';
      return '<tr><td>' + esc(r[0]) + '</td><td>' + cell(o['青埔']) + '</td><td>' + cell(o['林口']) + '</td></tr>';
    }).join('');
    document.getElementById('tblS').innerHTML = '<thead><tr><th>條件</th><th class="hq">青埔</th><th class="hl">林口</th></tr></thead><tbody>' + body + '</tbody>';
  }
  function tbl3() {
    var S = D.surv;
    function cell(pl, key, obs) {
      var x = pl.sub[key], n = obs;
      if (n < 30) return '家數不足';
      return rng(x.b * 100, x.a * 100, 1) + '（' + n + '）';
    }
    var R = [
      ['全部行號', function (p) { return S[p].n3 < 30 ? '家數不足' : rng(S[p].b.s3 * 100, S[p].a.s3 * 100, 1) + '（' + S[p].n3 + '）'; }],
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
      series.push({ name: p[1] + '下界', type: 'line', stack: p[0], symbol: 'none', silent: true, lineStyle: { opacity: 0 }, data: t.map(function (x, i) { return [x, lo[i]]; }) });
      series.push({ name: p[1] + '範圍', type: 'line', stack: p[0], symbol: 'none', silent: true, lineStyle: { opacity: 0 }, areaStyle: { color: p[2], opacity: 0.16 }, data: t.map(function (x, i) { return [x, Math.max(0, hi[i] - lo[i])]; }) });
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
  function figT() {
    var T = D.T, rows = T.surv.slice().reverse(), narrow = window.innerWidth < 600;
    mk('figT', {
      grid: { left: narrow ? 108 : 140, right: narrow ? 88 : 104, top: 18, bottom: 26 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: function (ps) { var r = rows[ps[0].dataIndex]; return esc(r.label) + '<br/>3 年後還在 ' + fmt(r.s3, 1) + '%（滿 3 年可觀察 ' + fmt(r.obs3) + ' 家）'; } },
      xAxis: yAx({ min: 40, max: 100, interval: 20, axisLabel: { color: MUTED, fontSize: 11, formatter: '{value}%' } }),
      yAxis: [xAx({ data: rows.map(function (r) { return r.label; }), axisLabel: { color: INK, fontSize: 11 } }),
        xAx({ position: 'right', data: rows.map(function (r) { return fmt(r.s3, 1) + '%（' + fmt(r.obs3) + '）'; }), axisLine: { show: false }, axisLabel: { color: INK, fontSize: 10, margin: 6 } })],
      series: [{ type: 'bar', barMaxWidth: 14, data: rows.map(function (r) { return r.s3; }), itemStyle: { color: '#8c8478' },
        markLine: { symbol: 'none', silent: true, lineStyle: { color: '#b45309', type: 'dashed', width: 1.5 }, label: { formatter: '全部 ' + fmt(T.all.s3, 1) + '%', color: '#b45309', fontSize: 10, position: 'end' }, data: [{ xAxis: T.all.s3 }] } }]
    }, 24 * rows.length + 54);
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
    fillValues(); tbl1(); tblD(); tbl2(); tbl3(); tblS(); tbl4(); tbl5(); tblT();
    fig1('all'); fig2('all'); fig3('all'); fig4(); figT(); fig5(); fig6();
    seg('sw1', fig1); seg('sw2', fig2); seg('sw3', fig3);
    maps();
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { charts.forEach(function (c) { c.resize(); }); }, 120); });
  }
  function dget(f) { return jget('deep/' + f); }
  jget('compare.json').then(function (j) { D = j; return Promise.all([dget('percapita.json'), dget('visitors.json'), dget('survival_why.json'), dget('trade_fine.json')]); })
    .then(function (r) { buildR(r[0], r[1], r[2]); buildT(r[3]); init(); }).catch(function (e) { console.error(e); document.body.setAttribute('data-err', String(e)); });
})();
