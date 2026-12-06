/* 青埔店面頁：讀 data/*.json 畫地圖、圖表、表格與選址工具。無 localStorage。 */
(function () {
  'use strict';
  var ZC = { A18: '#2563eb', A19: '#ea580c', A17: '#0d9488' };
  var SC = { QP01: '#1e40af', QP02: '#3b82f6', QP03: '#60a5fa', QP06: '#93b4f5', QP04: '#c2410c', QP05: '#fb923c', QP07: '#0d9488' };
  var COL = Object.assign({}, ZC, SC);
  var FONT = '-apple-system, BlinkMacSystemFont, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  var INK = '#211d18', MUTED = '#6f665a', GRID = '#ece5d7', BASE = '#d6cbb7';
  var charts = [];
  var D = {};
  var VIEW = (document.body && document.body.getAttribute('data-view')) || 'report';   /* report 主頁；area、industry、map 三種子頁（qingpu-pages.js）只借這裡的資料與函式 */

  function jget(f) { return fetch('data/' + f).then(function (r) { if (!r.ok) throw new Error(f); return r.json(); }); }
  function fmt(n, d) { if (n === null || n === undefined || isNaN(n)) return '—'; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function nat(v) { if (v === null || v === undefined) return '—'; var s = String(v), i = s.indexOf('.'); return fmt(v, i < 0 ? 0 : s.length - i - 1); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sgn(n, d) { if (n === null || n === undefined) return '—'; return (n > 0 ? '+' : '') + fmt(n, d); }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function seg(id, cb) {
    var el = document.getElementById(id); if (!el) return;
    el.addEventListener('click', function (e) {
      var v = e.target.getAttribute && e.target.getAttribute('data-fl'); if (!v) return;
      Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) { b.classList.toggle('on', b === e.target); });
      cb(v);
    });
  }

  /* ---------------- 深入四節文字裡的數字 ---------------- */
  var NAMES_GAP = { QP02: '青商路', QP04: '棒球場', QP07: '領航', QP05: '青埔國中', QP03: '青埔國小' };
  function pct0(x) { return fmt(x * 100); }
  function deepValues(S, C) {
    var G = D.gaps, O = D.occ, R = D.road, X = D.extra, o = {};
    var tot = G.entities.ALL.all[0], q1 = G.entities.QP01.all[0];
    o.g_all = fmt(tot.per1000, 1); var IR = {}; G.internal.rows.forEach(function (r) { IR[r.sub] = r; }); o.g_rest_q = fmt(IR['餐廳'].QP01.per1000, 1); o.g_rest_o = fmt(IR['餐廳'].OTHER6.per1000, 1); o.g_conv_q = fmt(IR['便利商店與超市'].QP01.per1000, 1); o.g_conv_o = fmt(IR['便利商店與超市'].OTHER6.per1000, 1); o.g_noodle = fmt(IR['小吃麵店'].OTHER6.per1000, 1);
    o.g_qp01 = fmt(q1.per1000, 1); o.g_qp01_oth = fmt(q1.cmp.QPLOO.comp_per1000, 1); o.g_qp01_exp = fmt(q1.cmp.QPLOO.expected); o.g_qp01_n = fmt(q1.n); o.g_qp01_ex = fmt(q1.n - Math.round(q1.cmp.QPLOO.expected));
    var s5 = C.fig5, L5 = s5.years.length; o.g_setups = s5.data_exinv.ALL.slice(L5 - 5).join('、');
    o.occ_n = fmt(O.all.n); o.occ_any = fmt(O.all.any); o.occ_pct = pct0(O.all.any_pct);
    ['A17', 'A18', 'A19'].forEach(function (z) { o['occ_' + z] = pct0(O.by_zone[z].any_pct); });
    o.occ_QP04 = pct0(O.by_ta.QP04.any_pct); o.occ_QP03 = pct0(O.by_ta.QP03.any_pct);
    o.occ_new16 = pct0(O.by_vintage.new16.any_pct); o.occ_old15 = pct0(O.by_vintage.old15.any_pct);
    var py = {}; O.points.rows.forEach(function (r) { var y = r[4]; py[y] = py[y] || [0, 0]; py[y][0]++; py[y][1] += r[2] || 0; });
    o.occ25_n = fmt(py[2025][0]); o.occ25 = fmt(py[2025][1] / py[2025][0] * 100); o.occ24 = fmt(py[2024][1] / py[2024][0] * 100); o.occ23 = fmt(py[2023][1] / py[2023][0] * 100);
    var ch = O.curves.cohorts, at3 = function (k) { return ch[k].mid[3].pct * 100; };
    o.coh_lo = fmt(Math.min(at3('2012-2015'), at3('2016-2018'))); o.coh_hi = fmt(Math.max(at3('2012-2015'), at3('2016-2018')));
    o.coh1921 = fmt(at3('2019-2021')); o.coh2224 = fmt(at3('2022-2024'));
    o.pop16w = fmt(S.overall.pop16 / 1e4, 1); o.pop25w = fmt(S.overall.pop25 / 1e4, 1);
    o.v591_n = fmt(X.l591_rent_floor1_n); o.v591_pct = fmt(X.l591_vacant_pct);
    var rs = R['路段表'].filter(function (r) { return r['2016後完工_n'] >= 5 && r['2016後完工_med']; }).sort(function (a, b) { return a['2016後完工_med'] - b['2016後完工_med']; });
    D.roadRows = rs; var w = function (r) { return fmt(r['2016後完工_med'] / 1e4, 1); };
    o.rp_n = fmt(rs.length); o.rp_lo_name = rs[0].road; o.rp_lo = w(rs[0]); o.rp_hi_name = rs[rs.length - 1].road; o.rp_hi = w(rs[rs.length - 1]);
    o.rp_ratio = fmt(rs[rs.length - 1]['2016後完工_med'] / rs[0]['2016後完工_med'], 1);
    o.rp_top3 = rs.slice(-3).reverse().map(function (r) { return r.road + ' ' + w(r) + ' 萬'; }).join('、');
    var lv = {}; R['等級表'].filter(function (r) { return r['範圍'] === '全特定區'; }).forEach(function (r) { lv[r['等級']] = r; });
    o.rp_main = fmt(lv['主要道路']['買_2016後'].med / 1e4, 1); o.rp_other = fmt(lv['次要道路']['買_2016後'].med / 1e4, 1);
    o.rp_gap = fmt(-R['等級間價差']['全特定區']['2016後完工']['次要道路對主要_%']);
    o.rp_rent_main = fmt(lv['主要道路']['租_2016後'].med); o.rp_rent_other = fmt(lv['次要道路']['租_2016後'].med);
    var T = R['轉手'], pre = T['依配對類型'].filter(function (x) { return /^預售/.test(x['配對類型']); })[0], ex = T['依配對類型'].filter(function (x) { return /^成屋/.test(x['配對類型']); })[0], nw = T['依完工年組'].filter(function (x) { return x['完工年組'] === '2016後完工'; })[0];
    o.tn_n = fmt(T['全部']['配對數']); o.tn_ann = fmt(T['全部']['年化中位_%'], 1); o.turn_ann = o.tn_ann; o.tn_up = fmt(T['全部']['年化上漲占比_%']); o.tn_hold = fmt(T['全部']['持有年中位'], 1);
    o.tn_tot = fmt(T['全部']['年化加毛報酬率中位_%'], 1); o.turn_tot = o.tn_tot; o.tn_win = fmt(T['全部']['勝過房貸利率占比_%']);
    o.tn_pre_n = fmt(pre['配對數']); o.tn_pre_ann = fmt(pre['年化中位_%'], 1); o.tn_ex_n = fmt(ex['配對數']); o.tn_ex_ann = fmt(ex['年化中位_%'], 1);
    o.tn_new_n = fmt(nw['配對數']); o.tn_new_hold = fmt(nw['持有年中位'], 1);
    if (D.qp01) qp01Values(o, D.qp01);
    if (D.surv) survValues(o, D.surv);
    return o;
  }

  /* ---------------- 文字裡的數字（data-v）---------------- */
  function buildValues(S, C, root) {
    root = root || document;   /* 子頁拿 index.html 解析出來的商圈卡片，用同一套算法填數字 */
    var R = S.rows, O = S.overall, V = {};
    var row = function (k) { return k === 'ALL' ? O : R[k]; };
    var F = {
      pop: function (r) { return fmt(r.pop25); }, pop19: function (r) { return fmt(r.pop19); },
      shops: function (r) { return fmt(r.shops_alive_exinv); },
      sale: function (r) { return fmt(r.sale_med); }, saleN: function (r) { return fmt(r.sale_n); },
      saler: function (r) { return fmt(r.sale_recent_med); }, salerN: function (r) { return fmt(r.sale_recent_n); },
      rent: function (r) { return fmt(r.rent_med); }, rentN: function (r) { return fmt(r.rent_n); },
      k: function (r) { return fmt(r.shops_per1000_exinv); },
      chg: function (r) { return fmt(r.pop_chg_19_25); },
      pu: function (r) { return fmt(r.pipe_units); },
      b16: function (r) { return fmt(r.new10_bld); }, ball: function (r) { return fmt(r.bld_all); },
      yield: function (r) { return nat(r.yield_med); }, y2: function (r) { return fmt(r.yield_med, 2); }, yieldN: function (r) { return fmt(r.yield_n); },
      gap: function (r) { return fmt(r.ask_gap_2024_pct); },
      hh: function (r) { return nat(r.hh_size25); },
      l591r: function (r) { return fmt(r.l591_rent_med); },
      a09: function (r) { return nat(r.age_0_9_pct); }
    };
    var f6 = C.fig6, mo = f6.months, nl = mo.length - 1;
    var mean19 = function (k) { var a = []; mo.forEach(function (m, i) { if (m.slice(0, 4) === '2019') a.push(f6.v[k][i]); }); return Math.round(sum(a) / a.length); };
    var p = C.fig3.pop.ALL, T = C.fig7, ti = T.years.indexOf(2025), t19 = T.years.indexOf(2019);
    var last3 = sum(['A17', 'A18', 'A19'].map(function (k) { return f6.v[k][nl]; }));
    var share = f6.v.A18[nl] / last3, CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    var subs = S.order.filter(function (k) { return k !== 'QP01'; }).map(function (k) { return R[k].shops_per1000_exinv; });
    var main = {}; D.villGeo.features.forEach(function (f) { if (f.properties.overlap_pct_of_zone >= 1) main[f.properties.village] = 1; });
    var vl = D.catch.villages.filter(function (v) { return main[v.n]; }).map(function (v) { return v.med112; });
    var sp = Object.assign(deepValues(S, C), {
      pop16: fmt(O.pop16), pop25: fmt(O.pop25), g2425: fmt((p[p.length - 1] / p[p.length - 2] - 1) * 100, 1),
      pipe_u: fmt(O.pipe_units), pipe_o: fmt(O.pipe_old_units), pipe_c: fmt(O.pipe_cases), pipe_oc: fmt(O.pipe_old_cases),
      thsr_in: fmt(T.in[ti] / 1e4), thsr_g: fmt((T.in[ti] / T.in[t19] - 1) * 100),
      upr: nat(O.upstairs_ratio_med), upr1: fmt(O.upstairs_ratio_med, 1), upn: fmt(O.upstairs_ratio_n),
      yield: nat(O.yield_med), yield_n: fmt(O.yield_n), ask: fmt(O.ask591_med), deal: fmt(O.deal_gross_2024_med), gap: fmt(O.ask_gap_2024_pct),
      l591new: fmt(O.l591_rent_new_med), rent_ALL: fmt(O.rent_med),
      mult: fmt(O.pop25 / O.pop16, 1), mrt_sum: fmt(last3 / 1e4, 1), mrt_a18: CN[Math.round(share * 10)] + '成',
      a19_19: fmt(mean19('A19')), a19_26: fmt(f6.v.A19[nl]), a17_26: fmt(f6.v.A17[nl]),
      k_lo: fmt(Math.min.apply(null, subs)), k_hi: fmt(Math.max.apply(null, subs)),
      diff_A19: fmt(Math.round(R.A18.sale_med) - Math.round(R.A19.sale_med)),
      inc_lo: fmt(Math.min.apply(null, vl) / 10), inc_hi: fmt(Math.max.apply(null, vl) / 10),
      net_y: C.fig5.years[C.fig5.years.length - 1], net_all: fmt(C.fig5.net_exinv.ALL[C.fig5.years.length - 1]), net_a18: fmt(C.fig5.net_exinv.A18[C.fig5.years.length - 1])
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-v]'), function (el) {
      var key = el.getAttribute('data-v'), v;
      if (sp.hasOwnProperty(key)) v = sp[key];
      else {
        var i = key.lastIndexOf('_'), pre = key.slice(0, i), id = key.slice(i + 1);
        if (F[pre] && row(id)) v = F[pre](row(id));
      }
      if (v === undefined) { if (root !== document) return; console.error('data-v 沒有對應：' + key); v = '??'; }
      el.textContent = v;
    });
    if (root !== document) return;
    document.getElementById('st_pop').textContent = fmt(O.pop25);
    document.getElementById('st_shops').textContent = fmt(O.shops_alive_exinv) + ' 家';
    document.getElementById('st_sale').textContent = fmt(O.sale_recent_med) + ' 萬';
    document.getElementById('st_sale_l').textContent = '新店面成交每坪（2024 年以來中位數，' + O.sale_recent_n + ' 筆）';
    document.getElementById('st_rent').textContent = fmt(O.rent_med) + ' 元';
    document.getElementById('st_rent_l').textContent = '新店面月租每坪（中位數，' + O.rent_n + ' 筆）';
  }

  /* ---------------- 表格 ---------------- */
  function y2(v) { return fmt(v, 2); }
  function upName(S, r) { return r.level === 'sub' ? S.zone_name[r.zone] : '特定區合計'; }
  function cell(S, r, pre, fn, unit) {
    if (r[pre + '_ok']) return fn(r[pre + '_med']) + (unit || '') + '（' + r[pre + '_n'] + '）';
    var up = r[pre + '_up'];
    return '<span class="ns" title="' + esc(upName(S, r) + '：' + (up === null || up === undefined ? '—' : fn(up) + (unit || ''))) + '">樣本不足（' + r[pre + '_n'] + ' 筆）</span>';
  }
  function tableRows(S) {
    var R = S.rows, out = [];
    S.zone_order.forEach(function (z) {
      out.push([R[z], S.zone_name[z], 'zone', ZC[z]]);
      if (z !== 'A17') S.order.filter(function (k) { return S.zone_of[k] === z; }).forEach(function (k) { out.push([R[k], R[k].name, 'sub', SC[k]]); });
    });
    return out;
  }
  function buildTables(S) {
    var R = S.rows, O = S.overall, rows = tableRows(S);
    var head = ['商圈', '人口（2025 年底）', '人口變化 2019→2025', '2016 後完工有店面的大樓（棟）', '還沒登記完工的戶數', '成交中位數（萬／坪，括號筆數）', '2024 年以來成交中位數',
      '實價登錄月租中位數（元／坪，括號筆數）', '591 一樓月租開價（換成含公設口徑，元／坪）', '毛報酬率', '店面型商家', '每千位居民店面型商家'];
    var h = '<thead><tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (x) {
      var r = x[0], z = x[2] === 'zone';
      h += '<tr class="' + (z ? 'zr' : 'sr') + '"><td><span class="chip" style="background:' + x[3] + '"></span>' + (z ? '<b>' + esc(x[1]) + '</b>' : esc(x[1])) + '</td><td>' + fmt(r.pop25) + '</td><td>' + sgn(r.pop_chg_19_25, 0) + '%</td><td>' + fmt(r.new10_bld) + '</td><td>' + fmt(r.pipe_units) +
        '</td><td>' + cell(S, r, 'sale', fmt) + '</td><td>' + cell(S, r, 'sale_recent', fmt) + '</td><td>' + cell(S, r, 'rent', fmt) + '</td><td>' + (r.l591_rent_ok ? fmt(r.l591_rent_med) : cell(S, r, 'l591_rent', fmt)) +
        '</td><td>' + (r.yield_ok ? fmt(r.yield_med, 2) + '%（' + r.yield_n + '）' : cell(S, r, 'yield', y2, '%')) + '</td><td>' + fmt(r.shops_alive_exinv) + '</td><td>' + fmt(r.shops_per1000_exinv, 1) + '</td></tr>';
    });
    h += '<tr class="zr"><td><b>青埔特區合計</b></td><td>' + fmt(O.pop25) + '</td><td>' + sgn((O.pop25 / O.pop19 - 1) * 100, 0) + '%</td><td>' + fmt(O.new10_bld) + '</td><td>' + fmt(O.pipe_units) + '</td><td>' + fmt(O.sale_med) + '（' + O.sale_n + '）</td><td>' + fmt(O.sale_recent_med) + '（' + O.sale_recent_n + '）</td><td>' +
      fmt(O.rent_med) + '（' + O.rent_n + '）</td><td>' + fmt(O.l591_rent_med) + '</td><td>' + fmt(O.yield_med, 2) + '%（' + O.yield_n + '）</td><td>' + fmt(O.shops_alive_exinv) + '</td><td>' + fmt(O.shops_alive_exinv / O.pop25 * 1000, 1) + '</td></tr></tbody>';
    document.getElementById('tblOverview').innerHTML = h;
    Array.prototype.forEach.call(document.querySelectorAll('.area-card[data-a]'), function (el) { el.style.borderLeftColor = ZC[el.getAttribute('data-a')]; });
    var y = '<thead><tr><th>商圈</th><th>成交中位數（萬／坪）</th><th>2024 年以來成交中位數（萬／坪）</th><th>租金中位數（元／坪／月）</th><th>毛報酬率</th></tr></thead><tbody>';
    rows.forEach(function (x) {
      var r = x[0], z = x[2] === 'zone';
      y += '<tr class="' + (z ? 'zr' : 'sr') + '"><td><span class="chip" style="background:' + x[3] + '"></span>' + (z ? '<b>' + esc(x[1]) + '</b>' : esc(x[1])) + '</td><td>' + cell(S, r, 'sale', fmt) + '</td><td>' + cell(S, r, 'sale_recent', fmt) + '</td><td>' + cell(S, r, 'rent', fmt) + '</td><td>' + cell(S, r, 'yield', y2, '%') + '</td></tr>';
    });
    y += '<tr class="zr"><td><b>青埔特區合計</b></td><td>' + fmt(O.sale_med) + '（' + O.sale_n + '）</td><td>' + fmt(O.sale_recent_med) + '（' + O.sale_recent_n + '）</td><td>' + fmt(O.rent_med) + '（' + O.rent_n + '）</td><td>' + fmt(O.yield_med, 2) + '%（' + O.yield_n + '）</td></tr></tbody>';
    document.getElementById('tblYield').innerHTML = y;
  }

  /* ---------------- 圖表 ---------------- */
  function mk(id, opt, h) {
    var el = document.getElementById(id);
    if (h) el.style.height = h + 'px';
    var c = echarts.init(el);
    opt.textStyle = { fontFamily: FONT, fontSize: 11 };
    opt.animationDuration = 600; opt.animationEasing = 'cubicOut';
    c.setOption(opt); charts.push(c); return c;
  }
  function xAx(extra) { return Object.assign({ type: 'category', axisTick: { show: false }, axisLine: { lineStyle: { color: BASE, width: 1 } }, axisLabel: { color: MUTED, fontSize: 11 }, splitLine: { show: false } }, extra || {}); }
  function yAx(extra) { return Object.assign({ type: 'value', axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: MUTED, fontSize: 11 }, splitLine: { lineStyle: { color: GRID, width: 1, type: 'solid' } } }, extra || {}); }
  function tip(unit, titleFn, extra) {
    return Object.assign({ trigger: 'axis', backgroundColor: '#fffdf8', borderWidth: 0, padding: [10, 12], confine: true,
      extraCssText: 'border-radius:4px;box-shadow:0 6px 20px rgba(33,29,24,.16);', textStyle: { color: INK, fontSize: 12, fontFamily: FONT },
      axisPointer: { type: 'line', lineStyle: { color: BASE, width: 1 } },
      formatter: function (ps) {
        ps = Array.isArray(ps) ? ps : [ps];
        var h = '<div style="font-size:11px;color:' + MUTED + ';margin-bottom:6px">' + (titleFn ? titleFn(ps[0]) : ps[0].axisValueLabel) + '</div>';
        ps.forEach(function (p) {
          var v = Array.isArray(p.value) ? p.value[1] : p.value; if (v === null || v === undefined) return;
          var u = typeof unit === 'function' ? unit(p) : (unit || '');
          h += '<div style="display:flex;align-items:center;gap:14px;line-height:20px"><span style="display:flex;align-items:center"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + p.color + ';margin-right:7px"></i>' + p.seriesName + '</span><b style="margin-left:auto;font-variant-numeric:tabular-nums">' + fmt(v, p.__d || 0) + u + '</b></div>';
        });
        return h;
      } }, extra || {});
  }
  var LEG = { top: 0, left: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, itemGap: 16, textStyle: { fontSize: 11, color: '#3a342c' } };
  function endDot(coord, color) { return { symbol: 'circle', symbolSize: 8, coord: coord, itemStyle: { color: color, borderColor: '#fff', borderWidth: 2 }, label: { show: false } }; }

  function multiples(id, o) {
    var el = document.getElementById(id), W = el.clientWidth || 600, narrow = W < 560;
    var cols = o.cols || (narrow ? 1 : 3), rows = Math.ceil(o.ord.length / cols), cellW = W / cols, cellH = narrow ? 170 : 188, gt = 30;
    var opt = { title: [], grid: [], xAxis: [], yAxis: [], series: [], tooltip: tip(o.unit, function (p) { return p.axisValueLabel; }) };
    var ymax = 0; o.ord.forEach(function (k) { o.data[k].forEach(function (v) { if (v > ymax) ymax = v; }); });
    var top = Math.ceil(ymax * 1.08 / o.step) * o.step, ymin = 0; o.ord.forEach(function (k) { o.data[k].forEach(function (v) { if (v < ymin) ymin = v; }); }); ymin = Math.floor(ymin / o.step) * o.step;
    o.ord.forEach(function (k, i) {
      var cx = (i % cols) * cellW, cy = Math.floor(i / cols) * cellH, first = (i % cols) === 0, n = o.years.length, padL = first ? 40 : 20, padR = 22;
      opt.title.push({ left: cx + 4, top: cy + 2, text: '{n|' + o.nm[k] + '}  {s|' + o.sub(k) + '}', textStyle: { rich: { n: { fontSize: 12.5, fontWeight: 700, color: o.colors[k] }, s: { fontSize: 11, fontWeight: 400, color: MUTED, lineHeight: 16 } } } });
      opt.grid.push({ left: cx + padL, top: cy + gt, width: cellW - padL - padR, height: cellH - gt - 30, containLabel: false });
      opt.xAxis.push(xAx({ gridIndex: i, data: o.years, boundaryGap: true, axisLabel: { color: MUTED, fontSize: 11, interval: function (j) { return j === 0 || j === n - 1 || (!narrow && j === Math.floor((n - 1) / 2)); } } }));
      opt.yAxis.push(yAx({ gridIndex: i, min: ymin, max: top, interval: o.step, axisLabel: { show: first, color: MUTED, fontSize: 11 } }));
      opt.series.push({ name: o.nm[k], type: 'bar', xAxisIndex: i, yAxisIndex: i, barMaxWidth: 18, itemStyle: { color: o.colors[k], borderRadius: [4, 4, 0, 0] }, data: o.data[k] });
    });
    var c = mk(id, opt, rows * cellH + 4); c.__multi = { id: id, o: o }; return c;
  }
  function attachResize() {
    var rt = null;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        charts.slice().forEach(function (c) {
          if (c.__multi) { var m = c.__multi, el = document.getElementById(m.id); el.style.height = ''; c.dispose(); charts.splice(charts.indexOf(c), 1); multiples(m.id, m.o); }
          else c.resize();
        });
      }, 120);
    });
  }

  function fig1(C, S, mode) {
    var el = document.getElementById('fig1'), old = echarts.getInstanceByDom(el);
    if (old) { charts.splice(charts.indexOf(old), 1); old.dispose(); }
    var f = C.fig3, ids = mode === 'z' ? C.zone_order : C.order, narrow = window.innerWidth < 700;
    mk('fig1', { tooltip: tip(' 人'), legend: Object.assign({ data: ids.map(function (k) { return C.names[k]; }) }, LEG), grid: { left: 48, right: narrow ? 20 : 150, top: 40, bottom: 28 },
      xAxis: xAx({ data: f.years, boundaryGap: false }), yAxis: yAx({ min: 0, axisLabel: { color: MUTED, fontSize: 11, formatter: function (v) { return fmt(v); } } }),
      series: ids.map(function (k) {
        return { name: C.names[k], type: 'line', data: f.pop[k], connectNulls: true, symbol: 'circle', showSymbol: false, lineStyle: { color: COL[k], width: mode === 'z' ? 2.5 : 2 }, itemStyle: { color: COL[k] },
          endLabel: { show: !narrow, formatter: function (p) { return (mode === 'z' ? k : k) + '  ' + fmt(p.value); }, color: COL[k], fontSize: 11, fontWeight: 600, distance: 8 } };
      }) }, narrow ? 300 : 340);
  }

  function buildCharts(C, S) {
    var narrow = window.innerWidth < 700;
    fig1(C, S, 'z');
    seg('sw1', function (v) { fig1(C, S, v); });
    /* 圖 3 */
    var f5 = C.fig5, last = f5.years.length - 1;
    document.getElementById('fig2t').textContent = f5.years[last] + ' 年店面型商家淨增 ' + fmt(f5.net_exinv.ALL[last]) + ' 家';
    function fig2(mode) {
      var el = document.getElementById('fig2'), old = echarts.getInstanceByDom(el);
      if (old) { charts.splice(charts.indexOf(old), 1); old.dispose(); el.style.height = ''; }
      var ids = mode === 'z' ? C.zone_order : C.order;
      multiples('fig2', { ord: ids, nm: C.names, colors: COL, years: f5.years, data: f5.net_exinv, unit: ' 家', step: 20, sub: function (k) { return f5.years[last] + ' 年 ' + fmt(f5.net_exinv[k][last]) + ' 家'; } });
    }
    fig2('z'); seg('sw2', fig2);
    /* 圖 4 左：機捷三站 */
    var f6 = C.fig6, mo = f6.months, n6 = mo.length, ml = mo[n6 - 1].split('-');
    mk('fig3a', { tooltip: tip(' 人次', function (p) { var s = p.axisValue.split('-'); return s[0] + ' 年 ' + (+s[1]) + ' 月'; }), legend: LEG, grid: { left: 48, right: narrow ? 24 : 70, top: 40, bottom: 28 },
      xAxis: xAx({ data: mo, boundaryGap: false, axisLabel: { color: MUTED, fontSize: 11, interval: function (i) { return mo[i].slice(5) === '01' && (!narrow || (+mo[i].slice(0, 4) - 2019) % 2 === 0); }, formatter: function (v) { return v.slice(0, 4); } } }),
      yAxis: yAx({ min: 0, axisLabel: { color: MUTED, fontSize: 11, formatter: function (v) { return fmt(v); } } }),
      series: C.zone_order.slice().sort().map(function (k) {
        var nm = k + ' ' + f6.names[k];
        return { name: nm, type: 'line', data: f6.v[k], showSymbol: false, lineStyle: { color: ZC[k], width: 2 }, itemStyle: { color: ZC[k] },
          endLabel: { show: !narrow, formatter: function (p) { return fmt(p.value); }, color: ZC[k], fontSize: 11, fontWeight: 600, distance: 8 } };
      }) }, narrow ? 280 : 320);
    /* 圖 4 右：高鐵 */
    var T = C.fig7;
    mk('fig3b', { tooltip: tip(' 萬人次', null, { trigger: 'axis' }), legend: Object.assign({ data: ['高鐵桃園站進站'] }, LEG), grid: { left: 44, right: 12, top: 40, bottom: 28 }, xAxis: xAx({ data: T.years, axisLabel: { color: MUTED, fontSize: 11, interval: narrow ? 1 : 0 } }),
      yAxis: yAx({ min: 0, axisLabel: { color: MUTED, fontSize: 11, formatter: function (v) { return fmt(v); } } }),
      series: [{ name: '高鐵桃園站進站', type: 'bar', barMaxWidth: 22, itemStyle: { color: '#3b5b82', borderRadius: [4, 4, 0, 0] }, data: T.in.map(function (v) { return Math.round(v / 1e4); }),
        label: { show: !narrow, position: 'top', color: INK, fontSize: 10.5, formatter: function (p) { return fmt(p.value); } } }] }, narrow ? 280 : 320);
    /* 圖 9 */
    var sy = D.summary.overall.sale_by_year, ys = Object.keys(sy).map(Number).filter(function (y) { return y >= 2016; }).sort();
    mk('fig6', { tooltip: tip(function (p) { return p.seriesType === 'bar' ? ' 筆' : ' 萬／坪'; }, function (p) { return p.axisValue + ' 年'; }), legend: Object.assign({ data: ['成交筆數', '每坪中位數'] }, LEG), grid: { left: 44, right: 44, top: 40, bottom: 28 },
      xAxis: xAx({ data: ys }),
      yAxis: [yAx({ min: 0, name: '筆', nameTextStyle: { color: MUTED, fontSize: 11 } }), yAx({ min: 0, splitLine: { show: false }, name: '萬／坪', nameTextStyle: { color: MUTED, fontSize: 11 } })],
      series: [{ name: '成交筆數', type: 'bar', barMaxWidth: 26, itemStyle: { color: '#d6cbb7', borderRadius: [4, 4, 0, 0] }, data: ys.map(function (y) { return sy[y][0]; }), label: { show: true, position: 'insideTop', color: MUTED, fontSize: 10.5 } },
        { name: '每坪中位數', type: 'line', yAxisIndex: 1, data: ys.map(function (y) { return Math.round(sy[y][1] / 1e4 * 10) / 10; }), symbol: 'circle', symbolSize: 7, lineStyle: { color: '#c2410c', width: 2.5 }, itemStyle: { color: '#c2410c' },
          label: { show: true, position: 'top', color: '#c2410c', fontSize: 11, fontWeight: 600, formatter: function (p) { return fmt(p.value); } } }] }, narrow ? 300 : 340);
    attachResize();
  }

  /* ---------------- 供給 ---------------- */
  var YRC = ['#5f4126', '#8a6440', '#b08b63', '#cdb08c', '#e6d7c0'];
  function supBars(items, mx, unit) {
    var h = '<div class="sb">';
    items.forEach(function (it) {
      h += '<div class="sb-r"' + (it.tip ? ' title="' + esc(it.tip) + '"' : '') + '><span class="sb-n">' + (it.col ? '<span class="chip" style="background:' + it.col + '"></span>' : '') + esc(it.name) + '</span><span class="sb-b">';
      if (!it.v) h += '<b class="z">–</b>';
      else {
        h += '<span class="sb-t" style="width:calc((100% - 70px) * ' + (it.v / mx).toFixed(4) + ')">';
        (it.segs || [{ v: it.v, c: it.col }]).forEach(function (s) { if (s.v) h += '<i style="flex:' + s.v + ' 0 0;background:' + s.c + '"' + (s.t ? ' title="' + esc(s.t) + '"' : '') + '></i>'; });
        h += '</span><b>' + fmt(it.v) + unit + '</b>';
      }
      h += '</span></div>';
    });
    return h + '</div>';
  }
  function topN(rows, key, n) {
    var s = rows.filter(function (r) { return r[key] > 0; }).sort(function (a, b) { return b[key] - a[key]; });
    if (s.length <= n || s[n][key] < s[n - 1][key]) return { top: s.slice(0, n), ties: [] };
    var cut = s[n - 1][key];
    return { top: s.filter(function (r) { return r[key] > cut; }), ties: s.filter(function (r) { return r[key] === cut; }), cut: cut };
  }
  function buildSupply(C, R) {
    var nm = C.names;
    function s4(mode) {
      var ids = mode === 'z' ? C.zone_order : C.order;
      ids = ids.slice().sort(function (a, b) { return sum(C.fig1.data[b]) - sum(C.fig1.data[a]); });
      var its = ids.map(function (k) { var d = C.fig1.data[k]; return { name: nm[k], col: COL[k], v: sum(d), tip: C.fig1.years.map(function (y, i) { return d[i] ? y + ' 年 ' + d[i] + ' 棟' : null; }).filter(Boolean).join('、') }; });
      document.getElementById('sup4').innerHTML = supBars(its, Math.max.apply(null, its.map(function (x) { return x.v; }).concat([1])), ' 棟');
    }
    s4('z'); seg('sw4', s4);
    var f = C.fig2, yrs = f.years, ids = C.zone_order.slice().sort(function (a, b) { return sum(f.units[b]) - sum(f.units[a]); });
    var its = ids.map(function (k) { var d = f.units[k]; return { name: nm[k], col: COL[k], v: sum(d), segs: d.map(function (v, i) { return { v: v, c: YRC[i], t: nm[k] + ' ' + yrs[i] + ' 年 ' + fmt(v) + ' 戶' }; }) }; });
    document.getElementById('sup5').innerHTML = '<div class="sup-leg"><span class="k">預計完工年</span>' + yrs.map(function (y, i) { return '<span><i style="background:' + YRC[i] + '"></i>' + y + '</span>'; }).join('') + '</div>' +
      supBars(its, Math.max.apply(null, its.map(function (x) { return x.v; }).concat([1])), ' 戶');
    /* 路段 */
    var rs = R.areas, rk = function (a) { return C.zone_order.indexOf(a.id); };
    rs.sort(function (a, b) { return rk(a) - rk(b); });
    function list(a, key, unit, mx) {
      var rows = (key === 'units' ? a.rows : (a.rows_all || a.rows)).filter(function (r) { return !r.other && r.road !== '路段不明'; }), T = topN(rows, key, 4), col = COL[a.id];
      if (!T.top.length && !T.ties.length) return '<div class="rhc-z">沒有</div>';
      var h = supBars(T.top.map(function (r) { return { name: r.road, v: r[key], segs: [{ v: r[key], c: col }] }; }), mx, unit);
      if (T.ties.length) h += '<div class="rhc-t">' + T.ties.map(function (r) { return esc(r.road); }).join('、') + '各 ' + T.cut + unit + '</div>';
      return h;
    }
    var mxB = 1, mxU = 1;
    rs.forEach(function (a) { (a.rows_all || a.rows).forEach(function (r) { if (!r.other && r.road !== '路段不明') mxB = Math.max(mxB, r.b16); }); a.rows.forEach(function (r) { if (!r.other && r.road !== '路段不明') mxU = Math.max(mxU, r.units); }); });
    document.getElementById('supRoads').innerHTML = '<div class="rh-wrap">' + rs.map(function (a) {
      return '<div class="rhc"><div class="rhc-h"><span class="chip" style="background:' + COL[a.id] + '"></span>' + esc(a.name) + '</div><div class="rhc-k">新店面大樓（2016 年後完工）</div>' + list(a, 'b16', ' 棟', mxB) +
        '<div class="rhc-k">還沒交屋的住家</div>' + list(a, 'units', ' 戶', mxU) + '</div>';
    }).join('') + '</div>';
    var sc = R.scale;
    function bar(v, mx, col) { return v ? '<div class="rb"><i style="flex:0 0 calc((100% - 40px) * ' + (v / mx).toFixed(4) + ');background:' + col + '"></i><b>' + fmt(v) + '</b></div>' : '<div class="rb"><b class="z">–</b></div>'; }
    document.getElementById('roadCards').innerHTML = rs.map(function (a) {
      var col = COL[a.id];
      var h = '<div class="rcard"><div class="rc-h"><span class="chip" style="background:' + col + '"></span><b>' + esc(a.name) + '</b></div><div class="rr rh"><span class="rn">路段</span><span>2016 年後完工（棟）</span><span>2015 年前完工（棟）</span><span>還沒交屋的住家（戶）</span><span>已賣出的預售店面（間）</span></div>';
      a.rows.forEach(function (r) {
        var mu = (r.other || r.road === '路段不明') ? ' mu' : '';
        h += '<div class="rr' + mu + '"><span class="rn">' + esc(r.road) + '</span>' + bar(r.b16, sc.b16, col) + bar(r.b15, sc.b15, '#cbbfaa') + bar(r.units, sc.units, '#6b8cae') + '<div class="rb">' + (r.signed ? '<b>' + fmt(r.signed) + '</b>' : '<b class="z">–</b>') + '</div></div>';
      });
      return h + '</div>';
    }).join('');
  }

  /* ---------------- 頁首示意圖 ---------------- */
  function heroMap(box) {
    var fs = D.areas.features, zs = D.zones.features;
    function rings(g) { return g.type === 'Polygon' ? [g.coordinates] : g.coordinates; }
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    fs.forEach(function (ft) { rings(ft.geometry).forEach(function (pl) { pl.forEach(function (rg) { rg.forEach(function (c) { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); }); }); }); });
    var kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), W = 600, pad = 18, sc = (W - 2 * pad) / ((x1 - x0) * kx), H = Math.round((y1 - y0) * sc + 2 * pad);
    function P(lon, lat) { return [pad + (lon - x0) * kx * sc, pad + (y1 - lat) * sc]; }
    function path(g) { var d = ''; rings(g).forEach(function (pl) { pl.forEach(function (rg) { rg.forEach(function (c, i) { var p = P(c[0], c[1]); d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }); d += 'Z'; }); }); return d; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="青埔三個站區與七個商圈示意圖">';
    fs.forEach(function (ft) { s += '<path class="hm-a" data-a="' + ft.properties.id + '" d="' + path(ft.geometry) + '" style="--c:' + SC[ft.properties.id] + '"/>'; });
    zs.forEach(function (ft) { s += '<path class="hm-z" d="' + path(ft.geometry) + '" style="stroke:' + ZC[ft.properties.id] + '"/>'; });
    D.catch.mrt.filter(function (m) { return /^A(17|18|19)$/.test(m.code); }).forEach(function (m) { var q = P(m.lon, m.lat); s += '<g class="hm-st"><circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="4.5"/><text x="' + (q[0] + 9).toFixed(1) + '" y="' + (q[1] + 4).toFixed(1) + '">' + m.code + '</text></g>'; });
    fs.forEach(function (ft) {
      var g = rings(ft.geometry)[0][0], a = 0, cx = 0, cy = 0;
      for (var i = 0; i < g.length - 1; i++) { var c = g[i][0] * g[i + 1][1] - g[i + 1][0] * g[i][1]; a += c; cx += (g[i][0] + g[i + 1][0]) * c; cy += (g[i][1] + g[i + 1][1]) * c; }
      var q = P(cx / (3 * a), cy / (3 * a)); s += '<text class="hm-l" x="' + q[0].toFixed(1) + '" y="' + (q[1] + 4).toFixed(1) + '" text-anchor="middle">' + esc(ft.properties.name) + '</text>';
    });
    box.innerHTML = s + '</svg><div class="hm-cap">粗框是三個站區（A18、A19、A17），色塊是七個小區，圓點是機捷站</div>';
  }

  /* ---------------- 地圖與選址工具 ---------------- */
  function hav(lat1, lon1, lat2, lon2) { var p = Math.PI / 180, a = Math.pow(Math.sin((lat2 - lat1) * p / 2), 2) + Math.cos(lat1 * p) * Math.cos(lat2 * p) * Math.pow(Math.sin((lon2 - lon1) * p / 2), 2); return 2 * 6371000 * Math.asin(Math.sqrt(a)); }
  function median(a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function pc(n, d) { if (n === null || n === undefined || !isFinite(n)) return '—'; d = d === undefined ? 1 : d; var v = Math.round(Math.abs(n) * Math.pow(10, d)) / Math.pow(10, d); return (n > 0 && v > 0 ? '+' : (n < 0 && v > 0 ? '−' : '±')) + v.toFixed(d) + '%'; }
  function inRing(lat, lon, ring) { var c = false; for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) { var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1]; if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) c = !c; } return c; }
  function inGeom(lat, lon, g) { var polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; return polys.some(function (pl) { return inRing(lat, lon, pl[0]); }); }

  function zoneStyle(z) {
    if (/住宅/.test(z)) return { fillColor: '#f2c99a', color: '#c08a52' };
    if (/商業/.test(z)) return { fillColor: '#e11d48', color: '#9f1239' };
    if (/產業專用/.test(z)) return { fillColor: '#a16207', color: '#713f12' };
    if (/車站專用/.test(z)) return { fillColor: '#2563eb', color: '#1e3a8a' };
    return { fillColor: '#9ca3af', color: '#6b7280' };
  }

  function buildMap(opts) {
    opts = opts || {};   /* 全螢幕地圖頁傳進來：wheel、zoomPos、legendPos、noDemo、initial、onResult、onChange */
    var S = D.summary, R = S.rows;
    var map = L.map('map', { preferCanvas: true, scrollWheelZoom: !!opts.wheel, zoomControl: !opts.zoomPos }).setView([25.0, 121.215], 14);
    if (opts.zoomPos) L.control.zoom({ position: opts.zoomPos }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者' }).addTo(map);
    map.createPane('pZone').style.zIndex = 305;
    map.createPane('pArea').style.zIndex = 320;
    map.createPane('pEdge').style.zIndex = 325; map.getPane('pEdge').style.pointerEvents = 'none';
    map.createPane('pFind').style.zIndex = 640; map.getPane('pFind').style.pointerEvents = 'none';

    function areaPopup(r, zr) {
      var h = '<b>' + esc(r.name) + '</b>（' + esc(S.zone_name[r.zone]) + '）<br>';
      h += '人口 ' + fmt(r.pop25) + ' 人（2025 年底），2016 年後完工有店面的大樓 ' + fmt(r.new10_bld) + ' 棟，還沒登記完工 ' + fmt(r.pipe_units) + ' 戶<br>';
      h += '成交中位數：' + (r.sale_ok ? fmt(r.sale_med) + ' 萬／坪（' + r.sale_n + ' 筆）' : '樣本不足（' + r.sale_n + ' 筆）') + '<br>';
      h += '月租中位數：' + (r.rent_ok ? fmt(r.rent_med) + ' 元／坪（' + r.rent_n + ' 筆）' : '樣本不足（' + r.rent_n + ' 筆）') + '<br>';
      h += '店面型商家 ' + fmt(r.shops_alive_exinv) + ' 家，每千位居民 ' + fmt(r.shops_per1000_exinv, 1) + ' 家';
      return h;
    }
    var L_ = {};
    var subs = L.geoJSON(D.areas, { pane: 'pArea', style: function (f) { return { color: SC[f.properties.id], weight: 1.5, fillColor: SC[f.properties.id], fillOpacity: 0.22 }; },
      onEachFeature: function (f, l) { l.bindPopup(areaPopup(R[f.properties.id]), { maxWidth: 300 }); } });
    var zones = L.geoJSON(D.zones, { pane: 'pEdge', interactive: false, style: function (f) { return { color: ZC[f.properties.id], weight: 4, fill: false, opacity: 0.9 }; } });
    L_.areas = L.layerGroup([subs, zones]);
    var bb = L.latLngBounds([]); subs.eachLayer(function (l) { bb.extend(l.getBounds()); });
    if (bb.isValid()) map.fitBounds(bb, { padding: [12, 12] });

    function dot(lat, lon, o) { o.bubblingMouseEvents = false; return L.circleMarker([lat, lon], o); }
    function pb(lat, lon) { return '<br><button type="button" class="pick-btn" data-lat="' + lat + '" data-lon="' + lon + '">以這裡為中心分析</button>'; }
    var newB = [], oldB = [];
    D.bld.forEach(function (b) {
      var pop = '<b>' + esc(b.n) + '</b><br>完工年：' + (b.y || (b.new ? '還沒有完工紀錄，只有預售成交' : '不明')) + '<br>成交：' + (b.ns ? b.ns + ' 筆，每坪中位數 ' + fmt(b.sm) + ' 萬' : '無有效成交') +
        '<br>租賃：' + (b.nr ? b.nr + ' 筆，每坪月租中位數 ' + fmt(b.rm) + ' 元' : '無有效租賃') + '<br>最近交易日：' + (b.d || '—') + (b.gp !== 'building' ? '<br><i>座標只對到路段</i>' : '') + pb(b.lat, b.lon);
      if (b.new) newB.push(dot(b.lat, b.lon, { radius: 5, color: '#fff', weight: 1, fillColor: '#0d9488', fillOpacity: 0.9 }).bindPopup(pop));
      else oldB.push(dot(b.lat, b.lon, { radius: 4, color: '#fff', weight: 0.8, fillColor: '#6b7280', fillOpacity: 0.8 }).bindPopup(pop));
    });
    L_.newb = L.layerGroup(newB); L_.oldb = L.layerGroup(oldB);
    L_.l591 = L.layerGroup(D.l591.map(function (x) {
      var sale = x.t === 'sale';
      var pop = '<b>591 一樓' + (sale ? '出售' : '出租') + '</b><br>' + esc(x.a) + (x.c ? '（' + esc(x.c) + '）' : '') + '<br>' + (x.p ? '坪數：' + fmt(x.p, 1) + ' 坪<br>' : '') +
        (sale ? '開價：' + fmt(x.tot) + ' 萬（每坪 ' + fmt(x.u, 1) + ' 萬）' : '月租：' + fmt(x.tot) + ' 元（每坪 ' + fmt(x.u) + ' 元，使用坪數）') + '<br>屋齡：' + (x.age !== null && x.age !== undefined ? fmt(x.age) + ' 年' : '—') + '<br>刊登日：' + (x.d || '—') + '<br><a href="' + esc(x.url) + '" target="_blank" rel="noopener">591 連結</a>' + pb(x.lat, x.lon);
      return dot(x.lat, x.lon, { radius: 4.5, color: '#fff', weight: 0.8, fillColor: sale ? '#dc2626' : '#16a34a', fillOpacity: 0.85 }).bindPopup(pop);
    }));
    var stn = D.catch.mrt.filter(function (m) { return /^A(17|18|19)$/.test(m.code); }).map(function (m) {
      return L.marker([m.lat, m.lon], { bubblingMouseEvents: false, icon: L.divIcon({ className: '', html: '<div class="st-icon">' + m.code + '</div>', iconSize: [34, 20] }) })
        .bindPopup('<b>' + esc(m.code + ' ' + m.n) + '</b><br>日均運量（' + m.m[m.m.length - 1] + '）：' + fmt(m.v[m.v.length - 1]) + ' 人次' + pb(m.lat, m.lon));
    });
    var th = D.catch.thsr;
    stn.push(L.marker([th.lat, th.lon], { bubblingMouseEvents: false, icon: L.divIcon({ className: '', html: '<div class="st-icon thsr">高鐵</div>', iconSize: [40, 20] }) })
      .bindPopup('<b>' + esc(th.n) + '</b><br>' + th.years[th.years.length - 1] + ' 年進站 ' + fmt(th.in[th.in.length - 1] / 1e4) + ' 萬人次' + pb(th.lat, th.lon)));
    L_.stn = L.layerGroup(stn);
    L_.pipe = L.layerGroup(D.pipe.filter(function (p) { return p.cl === 1; }).map(function (p) {
      return L.marker([p.lat, p.lon], { bubblingMouseEvents: false, icon: L.divIcon({ className: '', html: '<div class="sq-icon"></div>', iconSize: [13, 13] }) })
        .bindPopup('<b>' + esc(p.n) + '</b><br>戶數：' + fmt(p.hh) + ' 戶<br>預計完工年：' + (p.y || '—') + '<br>已簽約店面：' + fmt(p.sg) + ' 間' + (p.gp === 'road' || p.gp === 'none' ? '<br><i>只對到路名，位置不準</i>' : '') + pb(p.lat, p.lon));
    }));

    L_.occ = L.layerGroup(D.occ.points.rows.map(function (r) {
      return dot(r[0], r[1], { radius: 4.5, color: '#0f766e', weight: 1.6, fillColor: '#0f766e', fillOpacity: r[2] ? 0.85 : 0 }).bindPopup('<b>一樓店面門牌</b>（' + r[3] + '）<br>' + (r[2] ? '現在有營業中登記' : '現在沒有營業中登記，不等於空店') + '<br>完工年：' + (r[4] || '—') + pb(r[0], r[1]));
    }));
    var fmk = [];
    D.fut.filter(function (x) { return x.pt && x.inside && x.lat; }).forEach(function (x) {
      fmk.push(L.marker([x.lat, x.lon], { bubblingMouseEvents: false, icon: L.divIcon({ className: '', html: '<div class="fu-icon">建</div>', iconSize: [22, 22] }) })
        .bindPopup('<b>' + esc(x.name) + '</b><br>' + esc(x.tier) + '<br>官方時間：' + esc(x.t_off) + (x.t_claim && x.t_claim !== '—' ? '<br>業者或新聞說法：' + esc(x.t_claim) : '') + '<br>' + (x.urls.map(function (u, i) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener">來源' + (i + 1) + '</a>'; }).join('　')) + '<br><i>' + esc(x.geo_note || '座標為概略位置') + '</i>' + pb(x.lat, x.lon), { maxWidth: 300 }));
    });
    L_.fut = L.layerGroup(fmk);
    var B = D.biz, BIZCOL = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6'];
    var BIZ = { cat: '', sub: [] };
    L_.biz = L.layerGroup();
    function subCount(c, i) { return B.n[c][i][0]; }
    function catCount(c) { return sum(B.subs[c].map(function (x, i) { return subCount(c, i); })); }
    function drawBiz() {
      L_.biz.clearLayers(); var c = BIZ.cat; if (!c) return;
      B.pts[c].filter(function (q) { return BIZ.sub[q[2]]; }).sort(function (x, y) { return y[3] - x[3]; }).forEach(function (q) {
        L_.biz.addLayer(dot(q[0], q[1], { radius: Math.min(11, 3.5 + 1.6 * Math.sqrt(q[3] - 1)), color: '#fff', weight: 1, fillColor: BIZCOL[q[2]], fillOpacity: 0.85 })
          .bindPopup('<b>' + esc(B.subs[c][q[2]]) + '</b>（' + esc(c) + '）<br>這個門牌營業中 ' + q[3] + ' 家<br>2021～2025 年設立、現在仍營業 ' + q[4] + ' 家' + pb(q[0], q[1])));
      });
    }
    var zoneLayer = null, zoneLoading = false;
    function loadZone(cb) {
      if (zoneLayer) return cb(); if (zoneLoading) return; zoneLoading = true;
      fetch('data/zoning.geojson').then(function (r) { return r.json(); }).then(function (g) {
        zoneLayer = L.geoJSON(g, { pane: 'pZone', style: function (f) { var s = zoneStyle(f.properties.ZONE || ''); return { color: s.color, weight: 0.8, fillColor: s.fillColor, fillOpacity: 0.45 }; },
          onEachFeature: function (f, l) { l.bindPopup('<b>' + esc(f.properties.ZONE || '') + '</b>'); } });
        L_.zone = zoneLayer; cb();
      }).catch(function () { zoneLoading = false; });
    }
    var LAYERS = [
      ['areas', '商圈範圍（三個站區粗框、七個小區上色）', 1, '<span class="sw poly" style="background:#2563eb"></span><span class="sw poly" style="background:#ea580c"></span><span class="sw poly" style="background:#0d9488"></span>'],
      ['newb', '2016 年後完工或預售的店面大樓', 1, '<span class="sw" style="background:#0d9488"></span>'],
      ['l591', '591 一樓出售、出租', 1, '<span class="sw" style="background:#dc2626"></span><span class="sw" style="background:#16a34a"></span>'],
      ['stn', '機捷 A17、A18、A19 站與高鐵桃園站', 1, '<span class="sw" style="background:#1e3a5f"></span>'],
      ['oldb', '較舊的店面大樓（2015 年以前完工）', 0, '<span class="sw" style="background:#6b7280"></span>'],
      ['pipe', '未完工建案', 0, '<span class="sw sq" style="background:#7c3aed"></span>'],
      ['occ', '一樓店面有沒有登記（實心有、空心沒有，只放位置）', 0, '<span class="sw" style="background:#0f766e"></span><span class="sw" style="background:#fff;border:1.5px solid #0f766e"></span>'],
      ['fut', '未來建設', 0, '<span class="sw" style="background:#7c2d12"></span>']];
    var bar = document.getElementById('layerBar'), on = {};
    LAYERS.forEach(function (l) { var lab = document.createElement('label'); lab.innerHTML = '<input type="checkbox" data-k="' + l[0] + '"' + (l[2] ? ' checked' : '') + '> ' + l[3] + l[1]; bar.appendChild(lab); on[l[0]] = !!l[2]; });
    (function () {
      var gh = document.createElement('div'); gh.className = 'lyr-group'; gh.textContent = '營業中的店家（依商業登記，一次看一個業態）'; bar.appendChild(gh);
      var cr = document.createElement('div'); cr.className = 'fl-row'; cr.id = 'bizCatRow';
      cr.innerHTML = '<span class="fl-k">業態：</span><label><input type="radio" name="bizcat" value="" checked> 不顯示</label>' + B.cats.map(function (c) { return '<label><input type="radio" name="bizcat" value="' + esc(c) + '"> <span class="bl">' + esc(c) + '（' + fmt(catCount(c)) + ' 家）</span></label>'; }).join('');
      bar.appendChild(cr);
      var fr = document.createElement('div'); fr.className = 'fl-row'; fr.id = 'floorRow'; fr.innerHTML = '<span class="fl-k">樓層：</span><label><input type="checkbox" data-fl="0" checked disabled> 一樓（含地下室、沒寫樓層）</label><span class="bl">只畫一樓，二樓以上多半是網路商店或辦公室</span>'; bar.appendChild(fr);
      var sr = document.createElement('div'); sr.className = 'fl-row'; sr.id = 'bizSubRow'; sr.style.display = 'none'; bar.appendChild(sr);
    })();
    function renderSubRow() {
      var sr = document.getElementById('bizSubRow'), c = BIZ.cat; if (!c) { sr.style.display = 'none'; sr.innerHTML = ''; return; }
      sr.style.display = '';
      sr.innerHTML = '<span class="fl-k">細分類：</span>' + B.subs[c].map(function (nm, i) { if (!subCount(c, i)) return ''; return '<label><input type="checkbox" data-sub="' + i + '"' + (BIZ.sub[i] ? ' checked' : '') + '> <span class="sw" style="background:' + BIZCOL[i] + '"></span><span class="bl">' + esc(nm) + '（' + fmt(subCount(c, i)) + ' 家）</span></label>'; }).join('');
    }
    var legendDiv, legendBody, Legend = L.control({ position: opts.legendPos || 'bottomright' });
    Legend.onAdd = function () {
      legendDiv = L.DomUtil.create('div', 'map-legend' + (window.innerWidth < 700 ? ' collapsed' : ''));
      var btn = L.DomUtil.create('button', 'lg-btn', legendDiv); btn.type = 'button'; btn.innerHTML = '圖例 <span class="lg-arrow">▾</span>';
      btn.addEventListener('click', function () { legendDiv.classList.toggle('collapsed'); });
      legendBody = L.DomUtil.create('div', 'lg-body', legendDiv);
      L.DomEvent.disableClickPropagation(legendDiv); L.DomEvent.disableScrollPropagation(legendDiv); return legendDiv;
    };
    Legend.addTo(map);
    function renderLegend() {
      var h = '';
      if (on.areas) h += '<div class="g2">' + S.order.map(function (k) { return '<div class="row"><span class="bar" style="background:' + SC[k] + '"></span>' + esc(R[k].name) + '</div>'; }).join('') + '</div>';
      if (on.l591) h += '<div class="row"><span class="sw" style="background:#dc2626"></span>591 出售 <span class="sw" style="background:#16a34a"></span>出租</div>';
      if (BIZ.cat) {
        var vs = B.subs[BIZ.cat].map(function (nm, i) { return BIZ.sub[i] && subCount(BIZ.cat, i) ? '<span style="display:inline-flex;align-items:center;gap:4px;margin-right:8px"><span class="sw" style="background:' + BIZCOL[i] + '"></span>' + esc(nm) + '</span>' : ''; }).join('');
        h += '<div>店家：' + esc(BIZ.cat) + '</div><div style="line-height:1.7">' + vs + '</div><div style="color:#4a6080">圓點越大，同一門牌的店家越多。只畫一樓。</div>';
      }
      if (on.zone) h += '<div>土地使用分區</div>' + [['#f2c99a', '住宅區'], ['#e11d48', '商業區'], ['#a16207', '產業專用區'], ['#2563eb', '車站專用區'], ['#9ca3af', '其他用地']].map(function (b) { return '<div class="row"><span class="bar" style="background:' + b[0] + '"></span>' + b[1] + '</div>'; }).join('') + '<div style="margin-top:4px;color:#4a6080">分區圖來自桃園市政府都市發展局，僅供參考，以公告的都市計畫書圖為準。</div>';
      legendBody.innerHTML = h; legendDiv.style.display = h ? '' : 'none';
    }
    function apply(k) { var l = L_[k]; if (!l) return; if (on[k]) l.addTo(map); else map.removeLayer(l); renderLegend(); }
    bar.addEventListener('change', function (e) {
      if (e.target.name === 'bizcat') {
        if (e.target.value && !BIZ.cat) ['newb', 'oldb', 'l591', 'stn', 'pipe', 'occ', 'fut'].forEach(function (k) { if (on[k]) { on[k] = false; var cb = bar.querySelector('[data-k=' + k + ']'); if (cb) cb.checked = false; apply(k); } });
        BIZ.cat = e.target.value; BIZ.sub = B.subs[BIZ.cat] ? B.subs[BIZ.cat].map(function () { return true; }) : [];
        renderSubRow(); drawBiz(); renderLegend(); return;
      }
      var sb = e.target.getAttribute('data-sub'); if (sb !== null) { BIZ.sub[+sb] = e.target.checked; drawBiz(); renderLegend(); return; }
      var k = e.target.getAttribute('data-k'); if (!k) return; on[k] = e.target.checked;
      if (k === 'zone' && on[k]) loadZone(function () { if (on.zone) zoneLayer.addTo(map); renderLegend(); }); else apply(k);
    });
    LAYERS.forEach(function (l) { if (l[2]) L_[l[0]].addTo(map); });
    L_.biz.addTo(map); renderLegend();
    var fin = buildFinder(map, subs, opts);
    window.__map = { map: map, layers: L_, biz: BIZ, finder: fin, toggle: function (k, v) { var c = bar.querySelector('[data-k=' + k + ']'); c.checked = v; c.dispatchEvent(new Event('change', { bubbles: true })); } };
  }

  function buildFinder(map, subsLayer, opts) {
    opts = opts || {};
    var C = D.catch, M = D.summary.overall, AGEL = C.meta.age_labels, PUB = M.public_ratio_med;
    var state = { lat: null, lon: null, r: 500, demo: true, label: null };
    var circle = null, mark = null, findR = null;
    var MRT = C.mrt.filter(function (m) { return /^A(17|18|19)$/.test(m.code); });
    var BIZC = ['餐飲', '零售', '美容美髮', '其他生活服務'].map(function (n) { return [n, C.meta.cats.indexOf(n)]; });
    function analyze(lat, lon, R) {
      var o = { R: R }, cs = C.cells.filter(function (c) { return hav(lat, lon, c[0], c[1]) <= R; });
      function s(i) { return cs.reduce(function (t, c) { return t + c[i]; }, 0); }
      o.pop = s(5); o.hh = s(10); o.pop108 = s(4); o.pc108 = s(7); o.hh108 = s(9); o.hc108 = s(12);
      o.age = []; o.age08 = []; for (var j = 0; j < 8; j++) { o.age.push(s(13 + j)); o.age08.push(s(21 + j)); }
      var vw = {}; cs.forEach(function (c) { if (c[2] >= 0) vw[c[2]] = (vw[c[2]] || 0) + c[5]; });
      o.vill = Object.keys(vw).map(function (k) { return { v: C.villages[k], w: vw[k] }; }).filter(function (x) { return x.w > 0; }).sort(function (a, b) { return b.w - a.w; });
      var tw = sum(o.vill.map(function (x) { return x.w; }));
      function wavg(key) { var n = 0, d = 0; o.vill.forEach(function (x) { if (x.v[key] !== null && x.v[key] !== undefined) { n += x.v[key] * x.w; d += x.w; } }); return d ? n / d : null; }
      o.inc = { tw: tw, med112: wavg('med112'), mean112: wavg('mean112'), med105: wavg('med105'), mean105: wavg('mean105') };
      var best = null; MRT.forEach(function (m) { var d = hav(lat, lon, m.lat, m.lon); if (!best || d < best.d) best = { m: m, d: d }; }); o.mrt = best;
      var mm = best.m, last = mm.m.length - 1, ly = mm.m[last], same = mm.m.indexOf('2019-' + ly.slice(5)); o.mrtLast = { month: ly, v: mm.v[last], v19: same >= 0 ? mm.v[same] : null };
      o.thsr = hav(lat, lon, C.thsr.lat, C.thsr.lon);
      var names = {}; C.bus.stops.forEach(function (st) { if (hav(lat, lon, st[0], st[1]) <= R) names[st[2]] = 1; }); o.bus = Object.keys(names).length;
      var bz = BIZC.map(function () { return [0, 0]; });
      C.biz.forEach(function (p) { if (hav(lat, lon, p[0], p[1]) <= R) for (var i = 2; i < p.length; i += 4) BIZC.forEach(function (b, bi) { if (p[i] === b[1]) { bz[bi][0] += p[i + 1]; bz[bi][1] += p[i + 2]; } }); });
      o.biz = bz;
      var sv = C.sales.filter(function (x) { return hav(lat, lon, x[0], x[1]) <= R; }).map(function (x) { return x[2]; });
      var rv = C.rents.filter(function (x) { return hav(lat, lon, x[0], x[1]) <= R; }).map(function (x) { return x[2]; });
      o.sale = { n: sv.length, med: median(sv) }; o.rent = { n: rv.length, med: median(rv) };
      var ls = [], lr = []; D.l591.forEach(function (x) { if (hav(lat, lon, x.lat, x.lon) <= R && x.u) (x.t === 'sale' ? ls : lr).push(x.u); });
      o.l591s = { n: ls.length, med: median(ls) }; o.l591r = { n: lr.length, med: median(lr) !== null ? median(lr) * (1 - PUB / 100) : null, raw: median(lr) };
      var py = {}, ph = 0, pn = 0, pf = 0;
      D.pipe.forEach(function (p) { if (p.cl === 1 && hav(lat, lon, p.lat, p.lon) <= R) { pn++; ph += p.hh || 0; var y = p.y || '不明'; py[y] = (py[y] || 0) + (p.hh || 0); if (p.gp === 'road' || p.gp === 'none') pf++; } });
      o.pipe = { n: pn, hh: ph, byYear: py, fuzzy: pf };
      return o;
    }
    var AGECOL = ['#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e3a8a'];
    function tag(n) { if (n === null || n === undefined || !isFinite(n)) return ''; var r = Math.round(n * 10) / 10; return '<span class="tag ' + (r > 0 ? 'up' : (r < 0 ? 'dn' : 'fl')) + '">' + pc(n) + '</span>'; }
    function rowT(k, v, t) { return '<div class="cp-row"><span class="k">' + k + '</span><span class="v">' + (t || '') + '<span>' + v + '</span></span></div>'; }
    function card(title, big, body) { return '<div class="cp-card"><h4><span>' + title + '</span><span class="big">' + big + '</span></h4>' + body + '</div>'; }
    function where(lat, lon) {
      var a = null, v = null;
      subsLayer.eachLayer(function (l) { if (!a && inGeom(lat, lon, l.feature.geometry)) a = l.feature.properties; });
      D.villGeo.features.forEach(function (f) { if (!v && inGeom(lat, lon, f.geometry)) v = f.properties.village; });
      return { area: a, vill: v };
    }
    function few(n) { return n < 5 ? '，樣本少' : ''; }
    function render(o, w) {
      var h = '', A = sum(o.age), A8 = sum(o.age08);
      h += '<div class="cp-ctx">' + (state.label || (state.demo ? '示範位置' : '你點選的位置')) + '：<b>' + (w.area ? esc(D.summary.zone_name[w.area.zone].replace(/^A\d+ /, '') === w.area.name ? D.summary.zone_name[w.area.zone] : D.summary.zone_name[w.area.zone] + '・' + w.area.name) : '商圈範圍外') + '</b>' + (w.vill ? '・' + esc(w.vill) : '') + '<br>分析半徑 <b>' + fmt(o.R) + ' 公尺</b></div>';
      var b = '';
      if (!o.pop) b = '<div class="cp-note">這個範圍內沒有住戶資料。</div>';
      else {
        b += rowT('戶數（2025 年底）', fmt(o.hh) + ' 戶') + rowT('人口比 2019 年底', '', o.pop108 ? tag((o.pc108 / o.pop108 - 1) * 100) : '—') + rowT('戶數比 2019 年底', '', o.hh108 ? tag((o.hc108 / o.hh108 - 1) * 100) : '—');
        b += '<div style="margin:6px 0 2px;font-weight:600">年齡結構（2025 年底，括號為 2019 年底占比）</div>';
        var mx = Math.max.apply(null, o.age.map(function (x) { return x / A; }));
        o.age.forEach(function (x, i) { var wd = A ? x / A * 100 : 0; b += '<div class="cp-bar"><span>' + (i === 7 ? '70 歲以上' : AGEL[i] + ' 歲') + '</span><span class="bg"><span class="fg" style="display:block;--c:' + AGECOL[i] + ';width:' + (mx ? wd / (mx * 100) * 100 : 0).toFixed(1) + '%"></span></span><span class="v">' + wd.toFixed(1) + '%' + (A8 ? '（' + (o.age08[i] / A8 * 100).toFixed(0) + '%）' : '') + '</span></div>'; });
      }
      h += card('1 住戶・人口（2025 年底）', o.pop ? fmt(o.pop) + ' 人' : '—', b);
      function man(v) { return v === null ? '—' : fmt(v / 10, 1) + ' 萬元'; }
      b = '';
      if (!o.inc.tw) b = '<div class="cp-note">這個範圍內沒有住戶資料，無法加權。</div>';
      else { b += rowT('112 年度平均數', man(o.inc.mean112)); b += '<div class="cp-note">涵蓋 ' + o.vill.slice(0, 4).map(function (x) { return esc(x.v.n) + ' ' + Math.round(x.w / o.inc.tw * 100) + '%'; }).join('、') + (o.vill.length > 4 ? ' 等 ' + o.vill.length + ' 里' : '') + '。依人口加權，每個納稅單位，單位為萬元。青航里、青園里用的是舊青埔里的數字。</div>'; }
      h += card('2 所得・112 年度中位數', o.inc.tw ? man(o.inc.med112) : '—', b);
      var m = o.mrt.m;
      b = rowT('直線距離', fmt(o.mrt.d) + ' 公尺') + rowT('日均運量（' + o.mrtLast.month + '）', fmt(o.mrtLast.v) + ' 人次') + rowT('比 2019 年同月', '', o.mrtLast.v19 ? tag((o.mrtLast.v / o.mrtLast.v19 - 1) * 100) : '—');
      var vs = m.v, mn = Math.min.apply(null, vs), mxv = Math.max.apply(null, vs), W = 300, Hh = 36;
      b += '<svg viewBox="0 0 ' + W + ' ' + Hh + '" width="100%" height="' + Hh + '" preserveAspectRatio="none" role="img" aria-label="捷運日均運量走勢"><polyline fill="none" stroke="#2563eb" stroke-width="1.5" points="' + vs.map(function (v, i) { return (i / (vs.length - 1) * W).toFixed(1) + ',' + (Hh - 3 - (v - mn) / ((mxv - mn) || 1) * (Hh - 6)).toFixed(1); }).join(' ') + '"/></svg>';
      b += '<div class="cp-note">走勢為 ' + m.m[0] + ' 至 ' + o.mrtLast.month + ' 逐月日均運量。</div>';
      b += rowT('到高鐵桃園站', fmt(o.thsr) + ' 公尺') + rowT('公車站（依站名去重）', fmt(o.bus) + ' 站');
      h += card('3 人流替代指標・最近捷運站', m.code + ' ' + esc(m.n.replace(/站$/, '')) + '站', b);
      var tt = [0, 0], rows4 = '';
      o.biz.forEach(function (x, i) { tt[0] += x[0]; tt[1] += x[1]; rows4 += '<tr><td>' + BIZC[i][0] + '</td><td>' + fmt(x[0]) + '</td><td>' + fmt(x[1]) + '</td></tr>'; });
      b = '<div style="overflow-x:auto"><table class="cp-t"><thead><tr><th>類別</th><th>營業中</th><th>2021～2025 年設立、現仍營業</th></tr></thead><tbody>' + rows4 + '<tr><td><b>合計</b></td><td><b>' + fmt(tt[0]) + '</b></td><td><b>' + fmt(tt[1]) + '</b></td></tr></tbody></table></div><div class="cp-note">依登記地址統計，家數不等於實際開店數。</div>';
      h += card('4 店家・營業中', fmt(tt[0]) + ' 家', b);
      b = rowT('一樓成交中位數', o.sale.n ? fmt(o.sale.med, 1) + ' 萬／坪（' + o.sale.n + ' 筆' + few(o.sale.n) + '）' : '–（0 筆）');
      b += rowT('一樓租金中位數', o.rent.n ? fmt(o.rent.med) + ' 元／坪／月（' + o.rent.n + ' 筆' + few(o.rent.n) + '）' : '–（0 筆）');
      b += '<div class="cp-note">成交、租金中位數都是 2023 年以來，不分新舊大樓。</div>';
      b += rowT('591 一樓出售掛牌', o.l591s.n ? fmt(o.l591s.med, 1) + ' 萬／坪（' + o.l591s.n + ' 筆' + few(o.l591s.n) + '）' : '無掛牌');
      b += rowT('591 一樓出租掛牌', o.l591r.n ? fmt(o.l591r.med) + ' 元／坪／月（' + o.l591r.n + ' 筆' + few(o.l591r.n) + '）' : '無掛牌');
      b += '<div class="cp-note">591 的出租坪數是使用坪數，已用一樓出售物件的公設比中位數 ' + fmt(PUB) + '% 換算成含公設口徑（原始開價中位數' + (o.l591r.raw ? ' ' + fmt(o.l591r.raw) + ' 元' : '無') + '），才能跟實價登錄的租金比。成交與租金座標取自大樓，有些只對到路段。</div>';
      h += card('5 店面行情・一樓成交中位數', o.sale.n ? fmt(o.sale.med, 1) + ' 萬／坪' : '無成交', b);
      b = '';
      if (!o.pipe.n) b = '<div class="cp-note">範圍內沒有還沒登記完工的建案。</div>';
      else {
        b += rowT('未完工建案', o.pipe.n + ' 案');
        Object.keys(o.pipe.byYear).sort().forEach(function (y) { b += rowT('預計 ' + y + ' 年完工', o.pipe.byYear[y] ? fmt(o.pipe.byYear[y]) + ' 戶' : '戶數不明'); });
        b += '<div class="cp-note">預計完工年是用建照年加 2 年推的，可能偏早。' + (o.pipe.fuzzy ? '其中 ' + o.pipe.fuzzy + ' 案只對到路名，位置不準。' : '') + '</div>';
      }
      h += card('6 未來住戶・未完工', fmt(o.pipe.hh) + ' 戶', b);
      document.getElementById('catchPanel').innerHTML = h;
      if (opts.onResult) opts.onResult({ o: o, w: w, state: state, bizTotal: tt[0] });
    }
    function update() {
      if (state.lat === null) return;
      if (circle) map.removeLayer(circle); if (mark) map.removeLayer(mark);
      if (!findR) findR = L.svg({ pane: 'pFind' });
      circle = L.circle([state.lat, state.lon], { pane: 'pFind', renderer: findR, radius: state.r, color: '#9a3412', weight: 3, dashArray: '7 5', fillColor: '#f59e0b', fillOpacity: 0.14, interactive: false }).addTo(map);
      mark = L.circleMarker([state.lat, state.lon], { pane: 'pFind', renderer: findR, radius: 7, color: '#fff', weight: 2.5, fillColor: '#9a3412', fillOpacity: 1, interactive: false }).addTo(map);
      var cl = document.getElementById('centerLabel');
      if (cl) cl.textContent = state.demo ? '示範位置（A18 高鐵桃園站），點地圖換位置' : '中心：' + state.lat.toFixed(5) + ', ' + state.lon.toFixed(5) + '（點地圖或在彈出視窗按「以這裡為中心分析」換位置）';
      Array.prototype.forEach.call(document.querySelectorAll('#radiusBar button'), function (b) { b.classList.toggle('on', +b.getAttribute('data-r') === state.r); });
      render(analyze(state.lat, state.lon, state.r), where(state.lat, state.lon));
      if (opts.onChange) opts.onChange(state);
    }
    function setCenter(lat, lon, demo, label) { state.lat = lat; state.lon = lon; state.demo = !!demo; state.label = label || null; update(); }
    function setRadius(r) { state.r = r; update(); }
    map.on('click', function (e) { setCenter(e.latlng.lat, e.latlng.lng, false); });
    map.on('popupopen', function (e) { var b = e.popup.getElement().querySelector('.pick-btn'); if (b) b.addEventListener('click', function () { setCenter(parseFloat(b.getAttribute('data-lat')), parseFloat(b.getAttribute('data-lon')), false); map.closePopup(); }); });
    document.getElementById('radiusBar').addEventListener('click', function (e) { var r = e.target.getAttribute && e.target.getAttribute('data-r'); if (!r) return; state.r = +r; update(); });
    var a18 = MRT.filter(function (m) { return m.code === 'A18'; })[0];
    if (opts.initial && opts.initial.r) state.r = opts.initial.r;
    if (opts.initial && opts.initial.lat !== undefined) setCenter(opts.initial.lat, opts.initial.lon, false);
    else if (!opts.noDemo) setCenter(a18.lat, a18.lon, true);
    else Array.prototype.forEach.call(document.querySelectorAll('#radiusBar button'), function (b) { b.classList.toggle('on', +b.getAttribute('data-r') === state.r); });
    window.__finder = { set: function (la, lo) { setCenter(la, lo, false); }, radius: function (r) { state.r = r; update(); }, state: state };
    return { set: setCenter, radius: setRadius, state: state, where: where, inQingpu: function (lat, lon) { return D.villGeo.features.some(function (f) { return inGeom(lat, lon, f.geometry); }); } };
  }

  /* ---------------- 業態缺口 ---------------- */
  function buildGaps() {
    var G = D.gaps, order = ['QP02', 'QP04', 'QP07', 'QP05', 'QP03'], GL = '洗衣、汽機車、寵物、修理、按摩合計';
    var h = '<thead><tr><th>小區</th><th class="l">少的店</th><th>少幾家</th><th>現有</th></tr></thead><tbody>';
    var rowsAll = G.rows, R0 = function (x) { return Math.round(Math.abs(x.gap_main)); };
    order.forEach(function (e) {
      var L = G.lists.filter(function (x) { return x.entity === e && R0(x) >= 3; });
      var byGap = function (a, b) { return Math.abs(b.gap_main) - Math.abs(a.gap_main); };
      var groups = L.filter(function (x) { return x.level === 'group'; });
      var subs = L.filter(function (x) { return x.level === 'sub'; });
      var units = [];
      L.forEach(function (x) {
        if (x.level === 'group') units.push({ top: x, kids: subs.filter(function (k) { return k.group === x.group; }).sort(byGap) });
        else if (!groups.some(function (g) { return g.group === x.group; })) units.push({ top: x, kids: [] });
      });
      units.sort(function (a, b) { return byGap(a.top, b.top); });
      var seq = [];
      units.forEach(function (u) { seq.push([u.top, false]); u.kids.forEach(function (k) { seq.push([k, true]); }); });
      seq.forEach(function (p, i) {
        var x = p[0], inner = p[1], isG = x.level === 'group';
        var nm = isG ? (x.group === '其他生活服務' ? GL : (x.group === '零售' || x.group === '餐飲' ? x.group + '合計' : x.group)) : (x.sub === '銀行與其他金融' ? '銀行' : x.sub);
        var rg = isG && Math.round(Math.abs(x.gap_lo)) !== Math.round(Math.abs(x.gap_hi)) ? '（' + fmt(Math.min(Math.round(Math.abs(x.gap_hi)), Math.round(Math.abs(x.gap_lo)))) + '～' + fmt(Math.max(Math.round(Math.abs(x.gap_hi)), Math.round(Math.abs(x.gap_lo)))) + '）' : '';
        h += '<tr><td>' + (i === 0 ? '<span class="chip" style="background:' + SC[e] + '"></span><b>' + esc(NAMES_GAP[e]) + '</b>' : '') + '</td><td class="l' + (inner ? ' in' : '') + '">' + (inner ? '其中' : '') + esc(nm) + '</td><td>約 ' + fmt(R0(x)) + rg + '</td><td>' + fmt(x.n) + '</td></tr>';
      });
    });
    document.getElementById('tblGaps').innerHTML = h + '</tbody>';
    function heat(ver) {
      var ids = D.summary.order, hh = '<thead><tr><th>業態</th>' + ids.map(function (k) { return '<th><span class="chip" style="background:' + SC[k] + '"></span>' + esc(D.summary.rows[k].name) + '</th>'; }).join('') + '</tr></thead><tbody>';
      rowsAll.forEach(function (r, i) {
        var cls = r.level === 'sub' ? 'sr' : 'zr';
        hh += '<tr class="' + cls + '"><td>' + (r.level === 'total' ? '<b>全部店面型</b>' : (r.level === 'group' ? '<b>' + esc(r.group) + '</b>' : esc(r.sub))) + '</td>';
        ids.forEach(function (k) {
          var c = G.entities[k][ver][i], q = c.cmp.QPLOO, bg = '', tx = '';
          if (q.expected >= 3) { var rel = Math.max(-1, Math.min(1, q.gap / q.expected)), a = Math.min(1, Math.abs(rel) / 0.6) * 0.7; bg = 'background:' + (rel < 0 ? 'rgba(234,88,12,' : 'rgba(37,99,235,') + a.toFixed(2) + ');'; }
          else bg = 'background:#f1ede4;color:#8c8478;';
          hh += '<td style="' + bg + '" title="現有 ' + c.n + ' 家，照青埔其他小區應有 ' + fmt(q.expected, 1) + ' 家">' + fmt(c.per1000, 1) + '</td>';
        });
        hh += '</tr>';
      });
      document.getElementById('tblHeat').innerHTML = hh + '</tbody>';
    }
    heat('all'); seg('sw4g', heat);
  }

  /* ---------------- 店面開了沒、未來建設 ---------------- */
  function buildOccFuture() {
    var O = D.occ, ch = O.curves.cohorts, narrow = window.innerWidth < 700;
    function merge(keys, band) {
      var out = [];
      for (var n = 0; n < 13; n++) {
        var occ = 0, den = 0, ok = true;
        keys.forEach(function (k) { var p = ch[k][band][n]; if (!p || p.pct === null || p.pct === undefined) ok = false; else { occ += p.occ; den += p.den; } });
        out.push(ok && den >= 20 ? occ / den * 100 : null);
      }
      return out;
    }
    var batches = [['2012～2018 年完工', ['2012-2015', '2016-2018'], '#a8896a'], ['2019～2021 年完工', ['2019-2021'], '#d97706'], ['2022～2024 年完工', ['2022-2024'], '#0f766e']];
    var xs = []; for (var i = 0; i < 13; i++) xs.push(i);
    var series = [];
    batches.forEach(function (b) {
      var lo = merge(b[1], 'low'), hi = merge(b[1], 'high'), mid = merge(b[1], 'mid');
      series.push({ name: b[0] + '下界', type: 'line', data: lo, stack: b[0], symbol: 'none', lineStyle: { opacity: 0 }, silent: true, tooltip: { show: false } });
      series.push({ name: b[0] + '上界', type: 'line', data: hi.map(function (v, j) { return v === null || lo[j] === null ? null : Math.max(0, v - lo[j]); }), stack: b[0], symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: b[2], opacity: 0.16 }, silent: true, tooltip: { show: false } });
      var li = -1; mid.forEach(function (v, j) { if (v !== null) li = j; });
      series.push({ name: b[0], type: 'line', data: mid.map(function (v, j) { return j === li && !narrow ? { value: v, label: { show: true, position: 'right', formatter: fmt(v) + '%', color: b[2], fontSize: 11, fontWeight: 600 } } : v; }), symbol: 'circle', symbolSize: 6, lineStyle: { color: b[2], width: 2.5 }, itemStyle: { color: b[2] } });
    });
    mk('fig7', { tooltip: tip('%'), legend: Object.assign({ data: batches.map(function (b) { return b[0]; }) }, LEG), grid: { left: 44, right: narrow ? 24 : 60, top: 40, bottom: 44 },
      xAxis: xAx({ data: xs, boundaryGap: false, name: '完工後第幾年', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: MUTED, fontSize: 11 }, axisLabel: { color: MUTED, fontSize: 11 } }),
      yAxis: yAx({ min: 0, max: 100, interval: 20, axisLabel: { color: MUTED, fontSize: 11, formatter: '{value}%' } }), series: series }, narrow ? 300 : 340);
    /* 表 3、表 4 */
    var F = D.fut, byId = {}; F.forEach(function (x) { byId[x.id] = x; });
    function links(x) { return x.urls.map(function (u, i) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener">來源' + (x.urls.length > 1 ? ' ' + (i + 1) : '') + '</a>'; }).join('　'); }
    function frow(x) { return '<tr><td><b>' + esc(x.name) + '</b></td><td>' + esc(x.category) + '</td><td>' + esc(x.t_off) + '</td><td>' + esc(x.t_claim) + '</td><td>' + esc(x.inside ? String(x.ta).replace(/^QP\d\d/, function (m) { return D.summary.rows[m] ? D.summary.rows[m].name : m; }) : '特區外') + '</td><td>' + esc(x.imp) + '</td><td>' + links(x) + '</td></tr>'; }
    var head = '<thead><tr><th>名稱</th><th>類型</th><th>官方時間</th><th>業者或新聞說法</th><th>在哪</th><th>對店面</th><th>來源連結</th></tr></thead><tbody>';
    var inOrd = ['FC02', 'FC06', 'FC05', 'FC07', 'FC03', 'FC01', 'FC04', 'FC08', 'FC09', 'FC16'], outOrd = ['FC10', 'FC11', 'FC12', 'FC13', 'FC14', 'FC15'];
    document.getElementById('tblFuture').innerHTML = head + inOrd.concat(outOrd).map(function (k) { return frow(byId[k]); }).join('') + '</tbody>';
    var doneOrd = ['DN01', 'DN02', 'DN04', 'DN05', 'DN06', 'DN03', 'DN07'];
    document.getElementById('tblDone').innerHTML = head + doneOrd.map(function (k) { return frow(byId[k]); }).join('') + '</tbody>';
  }

  /* ---------------- 路段價格與轉手 ---------------- */
  function buildRoadPrice() {
    var rs = D.roadRows.slice(), narrow = window.innerWidth < 700, ZN = { A17: 'A17', A18: 'A18', A19: 'A19' };
    var col = function (z) { return ZC[z] || '#8c8478'; };
    mk('fig9', { tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, confine: true, formatter: function (ps) { var r = rs[ps[0].dataIndex]; return '<b>' + esc(r.road) + '</b><br>' + fmt(r['2016後完工_med'] / 1e4, 1) + ' 萬／坪（' + r['2016後完工_n'] + ' 筆）<br>' + esc(r.tier) + '・' + esc(r['主要大區']); } },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, itemGap: 16, textStyle: { fontSize: 11, color: '#3a342c' }, data: ['A18', 'A19', 'A17'], selectedMode: false },
      grid: { left: 110, right: 70, top: 30, bottom: 40 }, xAxis: yAx({ min: 0, name: '萬元／坪', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: MUTED, fontSize: 11 }, axisLabel: { color: MUTED, fontSize: 11, formatter: '{value} 萬' } }),
      yAxis: { type: 'category', data: rs.map(function (r) { return r.road; }), axisTick: { show: false }, axisLine: { lineStyle: { color: BASE } }, axisLabel: { color: INK, fontSize: 11.5 } },
      series: ['A18', 'A19', 'A17'].map(function (z) { return { name: z, type: 'bar', data: [], itemStyle: { color: col(z) } }; }).concat([{ type: 'bar', barMaxWidth: 16, data: rs.map(function (r) { return { value: Math.round(r['2016後完工_med'] / 1e3) / 10, itemStyle: { color: col(r['主要大區']), borderRadius: [0, 4, 4, 0] } }; }),
        label: { show: true, position: 'right', color: INK, fontSize: 11, formatter: function (p) { return fmt(p.value, 1) + '（' + rs[p.dataIndex]['2016後完工_n'] + '）'; } } }]) }, rs.length * 26 + 40);
    var T = D.road['轉手'], row = function (nm, x) { return '<tr><td>' + esc(nm) + '</td><td>' + fmt(x['配對數']) + '</td><td>' + fmt(x['持有年中位'], 1) + '</td><td>' + fmt(x['年化中位_%'], 1) + '%</td><td>' + fmt(x['年化加毛報酬率中位_%'], 1) + '%</td><td>' + fmt(x['勝過房貸利率占比_%']) + '%</td></tr>'; };
    var h = '<thead><tr><th>配對</th><th>對數</th><th>持有年數中位</th><th>年化漲幅中位</th><th>轉手漲幅加租金中位</th><th>高過 2.8% 的比例</th></tr></thead><tbody>';
    h += row('全部', T['全部']);
    T['依配對類型'].forEach(function (x) { h += row(/^預售/.test(x['配對類型']) ? '預售買進' : '成屋買進', x); });
    T['依大區'].forEach(function (x) { h += row(x['大區'], x); });
    document.getElementById('tblTurn').innerHTML = h + '</tbody>';
  }

  /* ---------------- 站前專題、開店存活率（deep/qp01.json、deep/survival.json；沒檔就整節不出現） ---------------- */
  function optDeep(name) {
    if (VIEW !== 'report') return Promise.resolve(null);   /* 子頁由 qingpu-pages.js 的位置（slot）自己讀 */
    return jget('slots.json').catch(function () { return {}; }).then(function (fl) { return fl[name] ? jget('deep/' + name + '.json') : null; });
  }
  var BK = ['W', 'EN', 'ES'], BCOL = { W: '#8c8478', EN: '#1e40af', ES: '#3b82f6' };
  function wan(v) { return Math.round(v / 1e4); }
  function qxRoad(k) { var m = /^(.*?)\d/.exec(k); return m ? m[1] : k; }
  function qp01Facts(Q) {
    var B = Q.blocks, f = { sales: Q.points.sales }, es = f.sales.filter(function (p) { return p.blk === 'ES'; });
    var qx = es.filter(function (p) { return p.year >= 2024 && qxRoad(p.key) === '青心路'; }).map(function (p) { return p.wan_ping; });
    f.qxN = qx.length; f.qxMed = median(qx);
    var by = {}; es.filter(function (p) { return p.year < 2024; }).forEach(function (p) { (by[qxRoad(p.key)] = by[qxRoad(p.key)] || []).push(p.wan_ping); });
    f.oldMeds = Object.keys(by).map(function (k) { return median(by[k]); });
    var ys = (B.ES.pipe_projects || []).filter(function (x) { return /^未登記/.test(x['class']); }).map(function (x) { return x.year; });
    f.unbuiltYear = ys.length ? Math.max.apply(null, ys) : null;
    return f;
  }
  function qp01Values(o, Q) {
    var B = Q.blocks, f = qp01Facts(Q), k = function (n, v) { o['qk_' + n] = v; };
    k('sales_n', fmt(B.W.sale_n + B.EN.sale_n + B.ES.sale_n)); k('W_shops', fmt(B.W.shops));
    k('EN_ha', fmt(B.EN.area_ha, 1)); k('EN_sale', fmt(wan(B.EN.sale_med))); k('EN_saleN', fmt(B.EN.sale_n)); k('EN_sale24', fmt(wan(B.EN.sale_med_2024))); k('EN_sale24N', fmt(B.EN.sale_n_2024));
    k('EN_pop19', fmt(B.EN.pop_2019)); k('EN_pop25', fmt(B.EN.pop_2025)); k('EN_shops', fmt(B.EN.shops)); k('EN_door_n', fmt(B.EN.door_n)); k('EN_door_occ', fmt(B.EN.door_occ));
    k('EN_door_pct', fmt(B.EN.door_occ_pct)); k('EN_perha', fmt(B.EN.shops_per_ha, 1));
    k('ES_sale', fmt(wan(B.ES.sale_med))); k('ES_saleN', fmt(B.ES.sale_n)); k('ES_sale24', fmt(wan(B.ES.sale_med_2024))); k('ES_sale24N', fmt(B.ES.sale_n_2024));
    k('ES_qx_n', fmt(f.qxN)); k('ES_qx_med', fmt(Math.round(f.qxMed))); k('ES_qx_about', fmt(Math.round(f.qxMed / 5) * 5));
    k('ES_old_lo', fmt(Math.round(Math.min.apply(null, f.oldMeds)))); k('ES_old_hi', fmt(Math.round(Math.max.apply(null, f.oldMeds))));
    k('ES_shops', fmt(B.ES.shops)); k('ES_net', fmt(B.ES.net_2125)); k('ES_door_n', fmt(B.ES.door_n)); k('ES_door_occ', fmt(B.ES.door_occ)); k('ES_door_pct', fmt(B.ES.door_occ_pct));
    k('ES_units', fmt(B.ES.pipe_unbuilt_units)); k('ES_year', f.unbuiltYear === null ? '—' : String(f.unbuiltYear)); k('ES_rent', fmt(B.ES.rent_med)); k('ES_rentN', fmt(B.ES.rent_n));
    k('pop_page', fmt(Q.pop_totals.page.p114)); k('pop_cell', fmt(Q.pop_totals.cell.p114));
  }
  function pr0(x) { return fmt(Math.round(x * 100)); }
  function svRec(S, samp, dim, g) { var a = S.groups[samp][dim] || []; for (var i = 0; i < a.length; i++) if (a[i].g === g) return a[i]; return null; }
  function svRange(r, yr) {   /* 上下界：[下界 %, 上界 %]；滿 yr 年不到 30 家（s 是 null）回 null，家數偏少的數字另看 svFew */
    if (!r || r.a['s' + yr] === null || r.b['s' + yr] === null || r.a['s' + yr] === undefined) return null;
    return [r.b['s' + yr], r.a['s' + yr]];
  }
  function rngTxt(rg, sep) { return pr0(rg[0]) === pr0(rg[1]) ? pr0(rg[0]) + '%' : pr0(rg[0]) + '%' + sep + pr0(rg[1]) + '%'; }
  /* 家數偏少（滿 yr 年可觀察 1～29 家，few.small）：只顯示、標「家數偏少」，不進任何結論。10～29 家給比例 pct＝[下界, 上界]，1～9 家給還在的家數 alive＝[下界, 上界] */
  function svFew(r, yr) { var f = r && r.few && r.few[String(yr)]; return f && f.small ? f : null; }
  function fewTxt(f, sep) {
    if (f.pct) return rngTxt(f.pct, sep);
    var a = f.alive[0], b = f.alive[1];
    return fmt(f.n) + ' 家裡 ' + (a === b ? fmt(a) : fmt(a) + ' 到 ' + fmt(b)) + ' 家還在';
  }
  var FEW_TAG = '<em class="sv-few">家數偏少</em>';
  var FEW_NOTE = '標「家數偏少」的組別滿 3 年不到 30 家，數字只供參考，換幾家店結果就會差很多；有些業態在這一帶本來就開不了幾家。';
  function survValues(o, S) {
    var ov = S.overall.born_shop['全部樓層'], a = ov.a, b = ov.b, k = function (n, v) { o['sv_' + n] = v; };
    k('n', fmt(a.n)); k('s3_lo', pr0(b.s3)); k('s3_hi', pr0(a.s3)); k('s5_lo', pr0(b.s5)); k('s5_hi', pr0(a.s5));
    function rg(key, dim, g, yr) { var r = svRange(svRec(S, 'born_shop', dim, g), yr); if (!r) { console.error('存活率缺資料：' + g); return; } k(key + '_lo', pr0(r[0])); k(key + '_hi', pr0(r[1])); }
    rg('ret', '業態', '零售', 3); rg('food', '業態', '餐飲', 3);
    rg('tob', '細類', '零售／食品菸酒', 3); rg('bev', '細類', '餐飲／飲料咖啡', 3); rg('meal', '細類', '餐飲／餐館（餐廳、小吃、早餐、便當）', 3);
    rg('life', '業態', '其他生活服務', 3);
    var bt = svRec(S, 'born_shop', '業態', '美容美髮'), lf = svRec(S, 'born_shop', '業態', '其他生活服務');
    k('beauty_n3', fmt(bt.n3)); k('life_n3', fmt(lf.n3));
    var btf = svFew(bt, 3); k('beauty3', btf ? fewTxt(btf, ' 到 ') : '');
    if (bt.n3 >= S.meta.min_n || !btf || !btf.pct) console.error('美容美髮滿 3 年家數變了（' + bt.n3 + ' 家），文字「家數偏少、下不了結論」要改');
    /* 檢定：兩兩比較用 Bonferroni（p × 比較次數），a、b 兩版都成立才寫；不成立在主控台報錯 */
    var LR = S.logrank.filter(function (x) { return x.sample === 'born_shop' && x.stratified === '否'; });
    var pw = function (v, t) { var all = LR.filter(function (x) { return x.ver === v && x.dim === '業態兩兩'; }), r = all.filter(function (x) { return x.test === t; })[0]; return r ? Math.min(1, r.p * all.length) : null; };
    var both = function (f) { return f('a') && f('b'); };
    if (!both(function (v) { return pw(v, '餐飲對零售') >= 0.05; })) console.error('餐飲對零售變成分得出，文字要改');
    ['餐飲對其他生活服務', '零售對其他生活服務'].forEach(function (t) { var a1 = pw('a', t) < 0.05, b1 = pw('b', t) < 0.05; if (a1 === b1) console.error(t + ' 兩版結果一致了，文字「差距不穩」要改'); });
    ['大區', '小區'].forEach(function (d) { LR.filter(function (x) { return x.dim === d && x.test === '整體'; }).forEach(function (x) { if (x.p < 0.05) console.error(d + ' 整體分得出，文字要改'); }); });
    var ov3 = [b.s3, a.s3];
    S.groups.born_shop['細類'].concat(S.groups.born_shop['業態']).forEach(function (r) {
      if (r.a.s3 === null) return;
      if ((r.ci3_a && r.ci3_a[1] < ov3[0]) || (r.ci3_b && r.ci3_b[0] > ov3[1])) console.error(r.g + ' 跟整體分得出，文字「分不出」要改');
    });
    var yrs = S.groups.born_shop['設立年份'], t = 0, l = 0; yrs.forEach(function (r) { t += r.n; if (r.g === '2022 起') l = r.n; });
    k('late_share', fmt(l / t * 100)); k('unknown', fmt(S.meta.unknown_born_shop));
  }
  function tileMap(id, wheel) {
    var map = L.map(id, { preferCanvas: true, scrollWheelZoom: !!wheel });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者' }).addTo(map);
    return map;
  }
  var PRICE_STOPS = [[50, '#fde68a'], [70, '#f59e0b'], [90, '#c2410c'], [110, '#7f1d1d']];
  function priceColor(v) {
    if (v <= PRICE_STOPS[0][0]) return PRICE_STOPS[0][1];
    for (var i = 1; i < PRICE_STOPS.length; i++) if (v <= PRICE_STOPS[i][0]) return PRICE_STOPS[i][1];
    return PRICE_STOPS[PRICE_STOPS.length - 1][1];
  }
  /* 站前三塊：並排表、地圖、怎麼看、表下說明。opts.prefix 是元素 id 前綴（主頁與子頁各用一份）。 */
  function renderQp01(box, Q, opts) {
    opts = opts || {};
    var B = Q.blocks, f = qp01Facts(Q), id = (opts.prefix || 'qp01') + 'Map', vk = function (x, n) { return fmt(x, n); };
    function price(b, n, m) { if (b.sale_n === 0) return '沒有一樓店面成交'; if (!n || m === null || m === undefined || n < 10) return '<span class="ns">樣本不足（' + n + ' 筆）</span>'; return vk(wan(m)) + ' 萬（' + n + ' 筆）'; }
    function priceB(b, key) { return key === 'all' ? price(b, b.sale_n, b.sale_med) : (b.sale_n === 0 ? '沒有一樓店面成交' : price(b, b.sale_n_2024, b.sale_med_2024)); }
    function thin(n, m, unit) { return n >= 10 && m ? vk(m) + ' ' + unit + '（' + n + ' 筆）' : '<span class="ns">樣本不足（' + n + ' 筆）</span>'; }
    var rows = [
      ['面積', function (b) { return vk(b.area_ha, 1) + ' 公頃'; }],
      ['人口（2025 年底，括號是 2019 年底）', function (b) { return vk(b.pop_2025) + '（' + vk(b.pop_2019) + '）'; }],
      ['營業中的店面型商家', function (b) { return vk(b.shops) + ' 家'; }],
      ['2021～2025 年淨增', function (b) { return sgn(b.net_2125) + ' 家'; }],
      ['一樓門牌有營業登記', function (b) { return b.door_n ? b.door_occ + ' 個／共 ' + b.door_n + ' 個（' + vk(b.door_occ_pct) + '%）' : '—'; }],
      ['2016 年後完工成交中位（每坪）', function (b) { return priceB(b, 'all'); }],
      ['2024 年以來成交中位（每坪）', function (b) { return priceB(b, '24'); }],
      ['租金中位（每坪每月）', function (b) { return thin(b.rent_n, b.rent_med, '元'); }],
      ['591 一樓出租掛牌（有價筆數與換算後每坪每月中位）', function (b) { return thin(b.l591_rent1_n, b.l591_rent1_med, '元'); }],
      ['店家到高鐵站的直線距離中位', function (b) { return vk(b.dist_shop_med_m) + ' 公尺'; }]];
    var t = '<thead><tr><th></th>' + BK.map(function (k) { return '<th><span class="chip" style="background:' + BCOL[k] + '"></span>' + esc(B[k].name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + r[0] + '</td>' + BK.map(function (k) { return '<td>' + r[1](B[k]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
    var h = '<div class="fig"><h3>表 1：站前三塊並排</h3><div class="cap">西側商場帶｜東側北段｜東側南段。不到 10 筆寫「樣本不足」</div><div class="tbl-wrap"><table class="dt cmp" id="' + (opts.prefix || 'qp01') + 'Tbl">' + t + '</table></div></div>' +
      '<div class="fig"><h3>圖 1：站前三塊的範圍、成交點、店家和地標</h3><div class="cap">兩條粗虛線是界線：高鐵站前路（東西）、青雲路（東側南北）。圓點是 2016 年後完工一樓店面的成交，顏色是每坪價格；小灰點是營業中的店面型商家</div>' +
      '<div class="qp-leg"><span class="k">成交每坪</span>' + PRICE_STOPS.map(function (s, i) { return '<span><i style="background:' + s[1] + '"></i>' + (i === 0 ? '50 萬以下' : i === PRICE_STOPS.length - 1 ? '90 萬以上' : (PRICE_STOPS[i - 1][0]) + '～' + s[0] + ' 萬') + '</span>'; }).join('') +
      BK.map(function (k) { return '<span><i style="background:' + BCOL[k] + ';opacity:.5"></i>' + esc(B[k].name) + '</span>'; }).join('') + '</div><div id="' + id + '" class="qp-map" role="application" aria-label="站前三塊地圖"></div></div>';
    var sub = opts.noHeading ? '' : '';
    h += '<h3 class="sub-h">在站前選址怎麼看</h3><div class="prose"><ul class="qp-how">' +
      '<li>想買一樓店面只有東側可選；西側只能租車站、Outlet、置地廣場裡的店位，客人主要是旅客，不能用居民人數判斷。</li>' +
      '<li>北段貴、店密：每坪 ' + vk(wan(B.EN.sale_med)) + ' 萬，' + vk(B.EN.area_ha, 1) + ' 公頃裡有 ' + B.EN.shops + ' 家店面型商家，每公頃 ' + vk(B.EN.shops_per_ha, 1) + ' 家，三塊最密。</li>' +
      '<li>南段店開得多，空著的也多：2021 到 2025 年淨增 ' + B.ES.net_2125 + ' 家，但一樓門牌有登記的只有 ' + vk(B.ES.door_occ_pct) + '%，北段 ' + vk(B.EN.door_occ_pct) + '%；' + (f.unbuiltYear || '') + ' 年還有 ' + vk(B.ES.pipe_unbuilt_units) + ' 戶要交屋。</li>' +
      '<li>南段同一塊裡路跟路差很多：青心路每坪約 ' + vk(Math.round(f.qxMed / 5) * 5) + ' 萬，領航南路三段、高鐵站前東路一段 90 萬以上。</li></ul></div>' +
      '<p class="fine">三塊的人口用 100 公尺格子人口加總後，等比例放大到站前全區 ' + vk(Q.pop_totals.page.p114) + ' 人（格子加總 ' + vk(Q.pop_totals.cell.p114) + ' 人，差在格子分攤方法不同）。界線用道路的折線近似，壓線的門牌依實際位置歸塊。店家到車站的距離是直線距離。</p>';
    box.innerHTML = h;
    var map = tileMap(id, false), bb = L.latLngBounds([]);
    map.setView([25.0137, 121.2175], 15);
    var gj = L.geoJSON(Q.geojson, { style: function (ft) { var c = BCOL[ft.properties.block]; return { color: c, weight: 2, fillColor: c, fillOpacity: 0.12 }; } }).addTo(map);
    bb.extend(gj.getBounds());
    Object.keys(Q.lines).forEach(function (n) { L.geoJSON(Q.lines[n], { interactive: false, style: { color: '#211d18', weight: 3, dashArray: '8 6', opacity: 0.75 } }).addTo(map); });
    Q.points.shops.forEach(function (p) { if (p.pt) L.circleMarker([p.lat, p.lon], { radius: 2.5, color: '#fff', weight: 0.5, fillColor: '#6b7280', fillOpacity: 0.8, interactive: false }).addTo(map); });
    Q.points.sales.forEach(function (p) {
      L.circleMarker([p.lat, p.lon], { radius: 6.5, color: '#fff', weight: 1.2, fillColor: priceColor(p.wan_ping), fillOpacity: 0.92, bubblingMouseEvents: false })
        .bindPopup('<b>' + esc(p.key.replace(/_\d+$/, '')) + '</b><br>' + fmt(p.wan_ping, 1) + ' 萬／坪，' + p.year + ' 年成交<br>' + esc(B[p.blk].name)).addTo(map);
    });
    var LM = { '高鐵桃園站': '高鐵桃園站（A18 站）', 'GLORIA OUTLETS華泰名品城': 'Outlet', '置地廣場·桃園': '置地廣場' };
    Q.points.poi.forEach(function (p) {
      if (!LM[p.name]) { L.circleMarker([p.lat, p.lon], { radius: 4, color: '#fff', weight: 1, fillColor: '#111827', fillOpacity: 0.85 }).bindTooltip(esc(p.name)).addTo(map); return; }
      L.marker([p.lat, p.lon], { icon: L.divIcon({ className: 'qp-poi', html: '<span>' + esc(LM[p.name]) + '</span>', iconSize: [0, 0] }), interactive: false, keyboard: false }).addTo(map);
      L.circleMarker([p.lat, p.lon], { radius: 5, color: '#fff', weight: 1.5, fillColor: '#111827', fillOpacity: 1, interactive: false }).addTo(map);
    });
    map.fitBounds(bb, { padding: [12, 12] });
    return map;
  }
  /* 一列的橫條：淺色＝95% 信賴區間（b 版下緣到 a 版上緣），深色＝兩種算法之間，灰線＝全部行號 */
  function svTrack(r, rg, ov) {
    var pc = function (x) { return (x * 100).toFixed(1) + '%'; }, ci = [r.ci3_b ? r.ci3_b[0] : rg[0], r.ci3_a ? r.ci3_a[1] : rg[1]];
    return '<span class="sv-t"><s class="sv-all" style="left:' + pc(ov[0]) + ';width:' + pc(Math.max(0.004, ov[1] - ov[0])) + '"></s><u style="left:' + pc(ci[0]) + ';width:' + pc(ci[1] - ci[0]) + '"></u>' +
      '<i style="left:' + pc(rg[0]) + ';width:' + pc(Math.max(0.012, rg[1] - rg[0])) + '"></i></span>';
  }
  /* 家數偏少（10～29 家）的列：只畫兩種算法之間的範圍，淡色加虛線框，不畫信賴區間 */
  function svTrackFew(rg, ov) {
    var pc = function (x) { return (x * 100).toFixed(1) + '%'; };
    var w = Math.max(0.04, rg[1] - rg[0]), l = Math.min((rg[0] + rg[1]) / 2 - w / 2, 1 - w);   /* 至少 4% 寬，虛線框才看得到 */
    return '<span class="sv-t sv-tf"><s class="sv-all" style="left:' + pc(ov[0]) + ';width:' + pc(Math.max(0.004, ov[1] - ov[0])) + '"></s><i style="left:' + pc(l) + ';width:' + pc(w) + '"></i></span>';
  }
  /* 開店存活率：圖 6（行號開店後還在營業的比例）、圖 7（各業態 3 年存活橫條） */
  function renderSurvival(box, S) {
    var narrow = window.innerWidth < 700, ov = S.curves.born_shop['全部'], gy = S.meta.grid_years;
    box.innerHTML = '<div class="fig"><h3>行號開店後 5 年，約六成還在</h3><div class="cap">圖 6：開店後還在營業的比例（行號，2014 年以後設立）。橫軸是開店後第幾年；實線是搬走算還在營業（上界），淡色帶往下到搬走算關店（下界）</div><div class="chart" id="svCurve"></div></div>' +
      '<div class="fig"><h3>各業態與細類開店 3 年後還在營業的比例</h3><div class="cap">圖 7：只看行號，業態與細類照財政部稅籍登記的行業代號分。淺色條是把家數少造成的誤差算進去的範圍（95% 信賴區間），深色段是搬走算還在營業、搬走算關店兩種算法之間的範圍，兩種算法常只差幾個百分點，所以深色段短；灰色直線是全部行號。右欄是兩種算法的數字，括號是滿 3 年可觀察的家數。可觀察不到 30 家的標「家數偏少」，10 到 29 家只畫虛線框，不到 10 家不畫，寫幾家裡幾家還在</div><div id="svBars"></div></div>';
    var lo = ov.b.map(function (v) { return v === null ? null : v * 100; }), hi = ov.a.map(function (v) { return v === null ? null : v * 100; });
    mk('svCurve', { tooltip: { trigger: 'axis', confine: true, formatter: function (ps) { var i = ps[0].dataIndex; return '開店後第 ' + gy[i] + ' 年<br>還在營業：' + fmt(lo[i]) + '% 到 ' + fmt(hi[i]) + '%'; } },
      grid: { left: 44, right: 24, top: 20, bottom: 44 },
      xAxis: xAx({ data: gy, boundaryGap: false, name: '開店後第幾年', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: MUTED, fontSize: 11 }, axisLabel: { color: MUTED, fontSize: 11, interval: function (i) { return gy[i] % 1 === 0; } } }),
      yAxis: yAx({ min: 0, max: 100, interval: 20, axisLabel: { color: MUTED, fontSize: 11, formatter: '{value}%' } }),
      series: [{ name: '下界', type: 'line', data: lo, stack: 'sv', symbol: 'none', lineStyle: { color: '#b45309', width: 1.5, type: 'dashed' } },
        { name: '帶', type: 'line', data: hi.map(function (v, i) { return v - lo[i]; }), stack: 'sv', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: '#d97706', opacity: 0.18 }, silent: true, tooltip: { show: false } },
        { name: '上界', type: 'line', data: hi, symbol: 'circle', symbolSize: 5, lineStyle: { color: '#b45309', width: 2.5 }, itemStyle: { color: '#b45309' } }] }, narrow ? 260 : 300);
    var ovO = S.overall.born_shop['全部樓層'], ovs = [ovO.b.s3, ovO.a.s3];
    var rowsDef = [['業態', '餐飲', '餐飲'], ['業態', '零售', '零售'], ['業態', '美容美髮', '美容美髮'], ['業態', '其他生活服務', '其他生活服務'], ['業態', '補習與教育', '補習與教育'], ['業態', '仲介與金融', '仲介與金融'],
      ['細類', '餐飲／餐館（餐廳、小吃、早餐、便當）', '餐館（餐廳、小吃、早餐、便當）'], ['細類', '餐飲／飲料咖啡', '飲料咖啡'], ['細類', '餐飲／其他餐飲（外燴、攤販等）', '其他餐飲（外燴、攤販等）'],
      ['細類', '零售／便利商店與超市', '便利商店與超市'], ['細類', '零售／食品菸酒', '食品菸酒'], ['細類', '零售／服飾', '服飾'], ['細類', '零售／家電家具與家用品', '家電家具與家用品'], ['細類', '零售／藥妝', '藥妝'], ['細類', '零售／文具書籍運動玩具', '文具書籍運動玩具'],
      ['細類', '美容美髮／美髮理髮', '美髮理髮'], ['細類', '美容美髮／美容美體美甲', '美容（美容美體、美甲美睫）'],
      ['細類', '其他生活服務／汽機車美容維修', '汽機車美容維修'], ['細類', '其他生活服務／洗衣', '洗衣'], ['細類', '其他生活服務／寵物', '寵物'], ['細類', '其他生活服務／夾娃娃機與娛樂', '夾娃娃機與娛樂'], ['細類', '其他生活服務／修理', '修理']], h = '', sep = false;
    rowsDef.forEach(function (d) {
      var r = svRec(S, 'born_shop', d[0], d[1]), rg = svRange(r, 3), f = rg ? null : svFew(r, 3);
      if (!rg && !f) { if (r && r.n3) console.error('存活率缺資料：' + d[1]); return; }   /* 滿 3 年 0 家不列 */
      var first = d[0] === '細類' && !sep; if (first) sep = true;
      h += '<div class="sv-r' + (first ? ' sv-sep' : '') + (f ? ' sv-small' : '') + '"><span class="sv-n">' + esc(d[2]) + (f ? FEW_TAG : '') + '</span>';
      if (rg) h += svTrack(r, rg, ovs) + '<b>' + rngTxt(rg, '～') + '</b><span class="sv-s">（' + r.n3 + ' 家）</span>';
      else if (f.pct) h += svTrackFew(f.pct, ovs) + '<b>' + rngTxt(f.pct, '～') + '</b><span class="sv-s">（' + f.n + ' 家）</span>';
      else h += '<span class="sv-ct">' + fewTxt(f) + '</span><b></b><span class="sv-s"></span>';   /* 不到 10 家：文字已含家數 */
      h += '</div>';
    });
    document.getElementById('svBars').innerHTML = '<div class="sv-ax"><span></span><span class="sv-t sv-axis"><em style="left:0">0</em><em style="left:50%">50%</em><em style="left:100%">100%</em></span></div>' + h + '<p class="sv-fewnote">' + FEW_NOTE + '</p>';
  }
  /* 新設倍數：p（tax_class.json，兩側精確二項檢定，該類對全區比例）< 0.05 才點名；倍數接近全區的不點名 */
  var NEW_NOTE = '「明顯增加或減少」：拿這一類近三年與前三年新開家數的比例跟全區比，差距大到不像家數少造成的巧合才算（兩側二項檢定，p 值小於 0.05）。';
  function newTxt(N, A, x1) {
    if (!N || !N.length) return '';
    var up = N.filter(function (r) { return r.p < 0.05 && r.ratio > A.ratio; }), dn = N.filter(function (r) { return r.p < 0.05 && r.ratio < A.ratio; });
    var one = function (r) { return esc(r.c) + ' ' + x1(r.ratio) + '（' + fmt(r.new3) + ' 家對 ' + fmt(r.newprev3) + ' 家）'; };
    var h = '近三年新開的行號是前三年的 ' + x1(A.ratio) + '；';
    if (!up.length && !dn.length) return h + '新開 20 家以上的 ' + fmt(N.length) + ' 類細類，沒有哪一類明顯增加或減少。';
    h += '新開 20 家以上的細類裡，';
    if (up.length) h += '明顯增加的有' + up.map(one).join('、');
    if (dn.length) h += (up.length ? '；' : '') + '明顯減少的有' + dn.map(one).join('、');
    return h + '。';
  }
  /* 稅籍細類（deep/tax_class.json，rezoning-shop/scripts/P_page_T2.py 產出）：特區全區 2019 起開店的行號，稅籍狀態認定歇業；沒檔就不顯示 */
  function renderTradeFine(T) {
    var p = document.getElementById('tfP'), nt = document.getElementById('tfNote');
    if (!p || !nt || !T || !T.classes) return;
    var r1 = function (lo, hi) { return rngTxt([lo / 100, hi / 100], ' 到 '); }, x1 = function (r) { return (Math.round(r * 10) / 10).toFixed(1) + ' 倍'; };
    var A = T.all, C = T.classes, N = T.new;
    if (C.some(function (r) { return r.verdict !== '分不出'; })) console.error('特區細類有分得出的，文字「都沒有明確高於或低於」要改');
    var h = '細類另用財政部稅籍資料看特區全區：2019 年以後開店的行號，用稅籍狀態認定歇業，開店 3 年後還在的是 ' + r1(A.s3_lo, A.s3_hi) + '（滿 3 年 ' + fmt(A.n_obs3) + ' 家）。' +
      '上面幾段是 2014 年以後在特區設立、用商業登記認定歇業的行號，跟這一段的年份和認定方式不同，數字不能直接對照。';
    h += C.length ? '滿 3 年 30 家以上的細類只有 ' + fmt(C.length) + ' 類：' + C.map(function (r) { return esc(r.c) + ' ' + r1(r.s3_lo, r.s3_hi); }).join('、') + '，每一類單獨跟全區比，都沒有明確高於或低於。' : '沒有一個細類滿 3 年 30 家以上。';
    h += newTxt(N, A, x1);
    h += '更多細類見<a href="/tw/rezoning-shop/#trade">重劃區店面比較的「哪種店撐得久」</a>。';
    p.innerHTML = h; p.hidden = false;
    tfTable(T, r1);
    var S3 = T.sample_tax;
    nt.innerHTML = '特區那批行號若用稅籍狀態認定歇業，開店 3 年後還在的是 ' + r1(S3.s3_lo, S3.s3_hi) + '，跟主數字接近。細類一段的近三年是 2023 年 11 月到 2026 年 10 月，前三年是 2020 年 11 月到 2023 年 10 月，開店日用稅籍設立日。' + NEW_NOTE;
    var alt = document.getElementById('sv3Alt');
    if (alt) alt.textContent = '這是本頁開店存活的主數字。下面細類一段另看特區全區 2019 年以後開的行號、用財政部稅籍狀態認定歇業，3 年後還在的是 ' + r1(A.s3_lo, A.s3_hi) + '；同一批行號若用稅籍狀態認定歇業，是 ' + r1(S3.s3_lo, S3.s3_hi) + '（見本節說明）。';
    nt.hidden = false;
  }
  /* 稅籍細類全表：30 家以上的細類（classes）加家數偏少的細類（small，1～29 家，標「家數偏少」、不進判定） */
  function tfTable(T, r1) {
    var box = document.getElementById('tfTbl');
    if (!box || !T.small) return;
    var row = function (r) {
      var v = r.small ? (r.show === 'pct' ? r1(r.s3_lo, r.s3_hi) : fewTxt({ n: r.n_obs3, alive: [r.alive_lo, r.alive_hi] })) : r1(r.s3_lo, r.s3_hi);
      return '<tr' + (r.small ? ' class="tf-small"' : '') + '><td>' + esc(r.c) + (r.small ? FEW_TAG : '') + '</td><td>' + v + '</td><td>' + fmt(r.n_obs3) + '</td></tr>';
    };
    box.innerHTML = '<details class="sup-more"><summary>看各細類 3 年後還在的比例（含家數偏少的 ' + fmt(T.small.length) + ' 類）</summary>' +
      '<div class="tbl-wrap"><table class="dt tf-tbl"><thead><tr><th>細類</th><th>3 年後還在</th><th>滿 3 年家數</th></tr></thead><tbody>' +
      T.classes.map(row).join('') + T.small.map(row).join('') + '</tbody></table></div><p class="fine">' + FEW_NOTE + '類名是「其他…」的收容類不列。</p></details>';
    box.hidden = false;
  }
  /* 商圈單頁、行業頁的存活率小段（行號或業態的 3 年上下界；家數偏少的標出來） */
  function survSummaryArea(box, S, S0, key) {
    var isZ = /^A\d\d$/.test(key), g = isZ ? S0.zone_name[key] : S0.rows[key].name, r = svRec(S, 'born_shop', isZ ? '大區' : '小區', g);
    var rg = r && r.n3 >= S.meta.min_n ? svRange(r, 3) : null, f = rg ? null : svFew(r, 3);
    if (!rg && !f) return false;
    var p1 = rg ? '這個商圈 2014 年以後設立的行號，開店 3 年後還在營業的約 ' + rngTxt(rg, ' 到 ') + '（滿 3 年可觀察 ' + r.n3 + ' 家）。三個站區、七個小區之間的存活率統計上看不出差別。' :
      (f.pct ? '這個商圈 2014 年以後設立的行號，開店 3 年後還在營業的約 ' + fewTxt(f, ' 到 ') + '（滿 3 年可觀察 ' + f.n + ' 家）' : '這個商圈 2014 年以後設立、開店滿 3 年的行號，' + fewTxt(f)) + FEW_TAG + '。家數不到 30 家，數字只供參考，換幾家店結果就會差很多。';
    box.innerHTML = '<h3 class="sub-h">開店能撐多久</h3><div class="prose"><p>' + p1 + '</p></div>' +
      '<p class="fine">範圍兩端的差別，在於搬出特區、沒辦歇業的店算不算關店。算法與全特定區的數字在<a href="index.html#survival">完整報告</a>。</p>';
    return true;
  }
  var SV_SUBMAP = { '餐廳': '餐飲／餐館（餐廳、小吃、早餐、便當）', '小吃麵店': '餐飲／餐館（餐廳、小吃、早餐、便當）', '早餐店': '餐飲／餐館（餐廳、小吃、早餐、便當）', '便當自助餐': '餐飲／餐館（餐廳、小吃、早餐、便當）',
    '飲料咖啡': '餐飲／飲料咖啡', '便利商店與超市': '零售／便利商店與超市', '食品菸酒': '零售／食品菸酒', '服飾': '零售／服飾', '家電家具與家用品': '零售／家電家具與家用品', '藥妝': '零售／藥妝', '文具書籍運動玩具': '零售／文具書籍運動玩具',
    '美髮理髮': '美容美髮／美髮理髮', '美甲美睫': '美容美髮／美容美體美甲', '美容美體': '美容美髮／美容美體美甲',
    '汽機車美容維修': '其他生活服務／汽機車美容維修', '洗衣': '其他生活服務／洗衣', '寵物': '其他生活服務／寵物', '夾娃娃機與娛樂': '其他生活服務／夾娃娃機與娛樂', '修理': '其他生活服務／修理' };
  function survSummaryIndustry(box, S, cat, subName) {
    var r = subName ? svRec(S, 'born_shop', '細類', SV_SUBMAP[subName] || '') : svRec(S, 'born_shop', '業態', cat), what = subName ? cat + '・' + subName : '整個' + cat + '業';
    function line(yr) {
      var rg = svRange(r, yr), f = rg ? null : svFew(r, yr), n = r ? r['n' + yr] : null;
      if (!rg && !f) return '';   /* 滿 yr 年 0 家不列 */
      return '<tr' + (f ? ' class="tf-small"' : '') + '><td>開店 ' + yr + ' 年後還在營業</td><td>' + (rg ? '<b>' + rngTxt(rg, ' 到 ') + '</b>' : fewTxt(f, ' 到 ') + FEW_TAG) + '</td><td>滿 ' + yr + ' 年可觀察 ' + n + ' 家</td></tr>';
    }
    var mapNote = subName && /^(餐廳|小吃麵店|早餐店|便當自助餐)$/.test(subName) ? '存活率資料把餐廳、小吃麵店、早餐店、便當自助餐合成一類（餐館）。' :
      subName && /^(美甲美睫|美容美體)$/.test(subName) ? '存活率資料把美甲美睫、美容美體合成一類（美容）。' : (subName && !SV_SUBMAP[subName] ? '這個細類沒有單獨算存活率。' : '');
    var body = line(3) + line(5);
    box.innerHTML = '<h3 class="sub-h">開店能撐多久：' + esc(what) + '</h3>' + (body ? '<div class="tbl-wrap"><table class="dt"><thead><tr><th></th><th>範圍（上下界）</th><th>可觀察家數</th></tr></thead><tbody>' + body + '</tbody></table></div>' : (subName && SV_SUBMAP[subName] ? '<p class="fine">這個細類沒有開店滿 3 年的行號。</p>' : '')) +
      '<p class="fine">2014 年以後在青埔特區設立的店面型商家，只看行號，公司不算。上界是搬出特區的店算還在營業，下界是算關店。可觀察家數不到 ' + S.meta.min_n + ' 家標「家數偏少」，數字只供參考，換幾家店結果就會差很多；不到 ' + S.meta.few_pct_min + ' 家只寫幾家裡幾家還在；有些業態在這一帶本來就開不了幾家。' + mapNote + '算法在<a href="index.html#survival">完整報告</a>。</p>';
    return true;
  }

  /* ---------------- 開機 ---------------- */
  var ready = Promise.all(['summary.json', 'charts.json', 'catch.json', 'bizmap.json', 'areas_geo.json', 'zones_geo.json', 'villages_geo.json', 'buildings.json', 'listings591.json', 'pipeline.json', 'roads.json', 'deep/gaps.json', 'deep/occupancy.json', 'deep/future_table.json', 'deep/road_price.json', 'deep/extra.json'].map(jget).concat([optDeep('qp01'), optDeep('survival')])).then(function (r) {
    D.summary = r[0]; D.charts = r[1]; D.catch = r[2]; D.biz = r[3]; D.areas = r[4]; D.zones = r[5]; D.villGeo = r[6]; D.bld = r[7]; D.l591 = r[8]; D.pipe = r[9]; D.roads = r[10]; D.gaps = r[11]; D.occ = r[12]; D.fut = r[13]; D.road = r[14]; D.extra = r[15]; D.qp01 = r[16]; D.surv = r[17];
    if (VIEW !== 'report') return;   /* 子頁只要資料，畫圖由 qingpu-pages.js 做 */
    var steps = [
      function () { buildValues(D.summary, D.charts); }, function () { buildTables(D.summary); }, buildGaps, buildOccFuture, buildRoadPrice, function () { heroMap(document.getElementById('lkHeroMap')); },
      function () { buildCharts(D.charts, D.summary); }, function () { buildSupply(D.charts, D.roads); }, buildMap,
      function () { var w = document.getElementById('qp01Wrap'); if (D.qp01 && w) { w.hidden = false; renderQp01(document.getElementById('qp01Box'), D.qp01); } },
      function () { var w = document.getElementById('survWrap'); if (D.surv && w) { w.hidden = false; renderSurvival(document.getElementById('survBox'), D.surv); } },
      function () { return jget('deep/tax_class.json').then(renderTradeFine, function (e) { console.error('缺 deep/tax_class.json', e); }); }];
    steps.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
  }).catch(function (e) { console.error('載入失敗', e); });
  /* 給 qingpu-pages.js 用：資料（D）、畫圖與表格的共用函式 */
  window.QP = { D: D, ready: ready, jget: jget, fmt: fmt, nat: nat, esc: esc, sgn: sgn, sum: sum, seg: seg, ZC: ZC, SC: SC, COL: COL, FONT: FONT, INK: INK, MUTED: MUTED, GRID: GRID, BASE: BASE,
    mk: mk, xAx: xAx, yAx: yAx, tip: tip, LEG: LEG, endDot: endDot, charts: charts, attachResize: attachResize, supBars: supBars, topN: topN, cell: cell, y2: y2, upName: upName,
    heroMap: heroMap, buildMap: buildMap, inGeom: inGeom, hav: hav, zoneStyle: zoneStyle, median: median, pc: pc, YRC: YRC,
    deep: { renderQp01: renderQp01, renderSurvival: renderSurvival, survArea: survSummaryArea, survIndustry: survSummaryIndustry }, tileMap: tileMap,
    fillValues: function (root) { buildValues(D.summary, D.charts, root); } };
})();
