/* 林口店面頁：讀 data/*.json 畫地圖、圖表、表格與試算。無 localStorage。 */
(function () {
  'use strict';
  /* 九個商圈固定色：新興用飽和色，成熟用灰藍色調。地圖、表格標籤、卡片、圖表共用 */
  var COLORS = { LK03: '#ea580c', LK01: '#2563eb', LK02: '#dc2626', LK06: '#0d9488', LK04: '#7c3aed', LK09: '#ca8a04',
                 LK07: '#52708f', LK05: '#8fa7c0', LK08: '#b3c0cf' };
  var COL = COLORS;
  var FONT = '-apple-system, BlinkMacSystemFont, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  var charts = [];
  var UP = null, CH = null, ROAD1 = null, SUM1 = null;   /* upper.json、charts.json、roads.json、summary.json */
  var FLOOR_ONE = '一樓（含地下室、沒寫樓層）';

  function jget(f) { return fetch('data/' + f).then(function (r) { if (!r.ok) throw new Error(f); return r.json(); }); }
  function fmt(n, d) { if (n === null || n === undefined || isNaN(n)) return '—'; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sgn(n, d) { if (n === null || n === undefined) return '—'; return (n > 0 ? '+' : '') + fmt(n, d); }

  /* 樓層切換（分段按鈕，樣式同半徑列） */
  function seg(id, cb) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', function (e) {
      var v = e.target.getAttribute && e.target.getAttribute('data-fl'); if (!v) return;
      Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) { b.classList.toggle('on', b === e.target); });
      cb(v);
    });
  }

  /* ---------------- 表格 ---------------- */
  /* 商圈名稱已經以「商圈」「生活圈」「園區」等結尾的不再加「商圈」 */
  function areaLabel(a) { return /(商圈|生活圈|園區|工業區|社宅)$/.test(a) ? a : a + '商圈'; }

  function buildTables(S) {
    var R = S.rows, ord = S.order;
    var head = ['商圈', '新興或成熟', '2016 後完工或預售店面棟數', '未完工戶數', '成交中位數（2023 起，萬／坪，括號筆數）',
      '實價登錄月租中位數（2023 起，元／坪，括號筆數）', '591 一樓月租開價（換成含公設口徑，元／坪）', '毛報酬率',
      '人口變化 2019→2025', '6～11 歲兒童（2025）', '每 100 名兒童的補習班數', '店面型商家淨增（2021～2025）'];
    var h = '<thead><tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>';
    ord.forEach(function (k) {
      var r = R[k];
      h += '<tr><td><span class="chip" style="background:' + COLORS[k] + '"></span>' + r.name + '</td><td>' + r.mature + '</td><td>' + fmt(r.new10_bld) + '</td><td>' + fmt(r.pipe_units) +
        '</td><td>' + fmt(r.sale_med) + '（' + r.sale_n + '）</td><td>' + fmt(r.rent_med) + '（' + r.rent_n + '）</td><td>' +
        fmt(r.l591_rent_conv) + '</td><td>' + fmt(r.yield, 1) + '%</td><td>' + sgn(r.pop_chg, 0) + '%</td><td>' + fmt(r.kids611) +
        '</td><td>' + fmt(r.cram_per100, 2) + '</td><td>' + fmt(r.shop_net) + '</td></tr>';
    });
    h += '<tr><td>選手村社宅</td><td class="l" colspan="11">一樓店鋪由新北市標租。最近一批只有 1 間，192.9 坪，月租底價 323,033 元（含稅），每坪約 1,675 元；改作補教用途要出租人書面同意，並辦變更使用。</td></tr>';
    h += '<tr><td>工二工業區、工一 AI+ 智慧園區</td><td class="l" colspan="11">以工廠和辦公為主，店面很少。</td></tr></tbody>';
    document.getElementById('tblOverview').innerHTML = h;
    document.getElementById('st_pop_mid').textContent = fmt(R.LK02.pop25);
    document.getElementById('st_shops').textContent = fmt(R.LK02.shops_alive);
    document.getElementById('st_sale').textContent = fmt(R.LK02.sale_med) + ' 萬';
    Array.prototype.forEach.call(document.querySelectorAll('.area-card[data-a]'), function (el) { el.style.borderLeftColor = COLORS[el.getAttribute('data-a')]; });

    document.getElementById('tblYield').innerHTML = yieldTbl(S, ord);
  }
  function yieldTbl(S, ord) {
    var R = S.rows;
    var y = '<thead><tr><th>商圈</th><th>成交中位數（萬／坪）</th><th>租金中位數（元／坪／月）</th><th>毛報酬率</th></tr></thead><tbody>';
    ord.forEach(function (k) {
      var r = R[k];
      y += '<tr><td><span class="chip" style="background:' + COLORS[k] + '"></span>' + r.name + '</td><td>' + fmt(r.sale_med) + '（' + r.sale_n + '）</td><td>' + fmt(r.rent_med) + '（' + r.rent_n + '）</td><td>' + fmt(r.yield, 1) + '%</td></tr>';
    });
    return y + '</tbody>';
  }

  /* 二到四樓版的價格表：空樣本顯示「–」加筆數 */
  function buildYieldUp(S, only) {
    var U = UP.rows, ord = only ? [only] : S.order;
    function cell(v, n) { return (v === null || v === undefined ? '–' : fmt(v)) + '（' + n + '）'; }
    var y = '<thead><tr><th>商圈</th><th>成交中位數（萬／坪）</th><th>租金中位數（元／坪／月）</th><th>毛報酬率</th></tr></thead><tbody>';
    ord.forEach(function (k) {
      var r = U[k];
      y += '<tr><td><span class="chip" style="background:' + COLORS[k] + '"></span>' + r.name + '</td><td>' + cell(r.sale_med, r.sale_n) + '</td><td>' + cell(r.rent_med, r.rent_n) +
        '</td><td>' + (r['yield'] === null ? '–' : fmt(r['yield'], 1) + '%') + '（' + r.yield_n + '）</td></tr>';
    });
    document.getElementById('tblYield').innerHTML = y + '</tbody>';
    var allk = S.order, o = UP.overall, mx = Math.max.apply(null, allk.map(function (k) { return U[k].sale_n; })), mn = Math.min.apply(null, allk.map(function (k) { return U[k].sale_n; }));
    document.getElementById('yieldNote').innerHTML = '二到四樓是 2～4 樓、登記為辦公或商業用途的單位，不含 5 樓以上。這類單位多數在住宅大樓裡（428 筆買賣中有 366 筆），有些實際當住家用，行情可能偏低。2023 年以來進統計的成交全林口只有 ' + o.sale_n + ' 筆，各商圈 ' + mn + ' 到 ' + mx +
      ' 筆，租賃 ' + o.rent_n + ' 筆，中位數只能看大方向。同一期間全林口二到四樓成交中位數每坪 ' + fmt(o.sale_med) + ' 萬，一樓 ' + fmt(o.sale_one_med) + ' 萬（' + o.sale_one_n +
      ' 筆）；二到四樓月租每坪 ' + fmt(o.rent_med) + ' 元，一樓 ' + fmt(o.rent_one_med) + ' 元（' + o.rent_one_n + ' 筆）。毛報酬率用全期間的租賃，配對同棟或同路段、前後兩年內的成交算出，括號內，成交、租金是筆數，毛報酬率是配對到的租賃筆數。';
  }
  function setYieldMode(m) {
    if (m === 'up') buildYieldUp(SUM1);
    else {
      buildTables(SUM1);
      document.getElementById('yieldNote').textContent = '';
    }
  }

  /* ---------------- 圖表 ---------------- */
  var INK = '#211d18', MUTED = '#6f665a', GRID = '#ece5d7', BASE = '#d6cbb7';
  function mk(id, opt, h) {
    var el = document.getElementById(id);
    if (h) el.style.height = h + 'px';
    var c = echarts.init(el);
    opt.textStyle = { fontFamily: FONT, fontSize: 11 };
    opt.animationDuration = 600; opt.animationEasing = 'cubicOut';
    c.setOption(opt);
    charts.push(c);
    return c;
  }
  /* 座標軸：無 y 軸線、實線細格線、x 軸基線，無軸標題 */
  function xAx(extra) {
    return Object.assign({ type: 'category', axisTick: { show: false }, axisLine: { lineStyle: { color: BASE, width: 1 } },
      axisLabel: { color: MUTED, fontSize: 11 }, splitLine: { show: false } }, extra || {});
  }
  function yAx(extra) {
    return Object.assign({ type: 'value', axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: MUTED, fontSize: 11 }, splitLine: { lineStyle: { color: GRID, width: 1, type: 'solid' } } }, extra || {});
  }
  /* 提示卡：白底無框、圓角 8、柔影；每列＝色點＋名稱＋右對齊數值 */
  function tip(unit, titleFn, extra) {
    return Object.assign({ trigger: 'axis', backgroundColor: '#fffdf8', borderWidth: 0, padding: [10, 12], confine: true,
      extraCssText: 'border-radius:4px;box-shadow:0 6px 20px rgba(33,29,24,.16);',
      textStyle: { color: INK, fontSize: 12, fontFamily: FONT },
      axisPointer: { type: 'line', lineStyle: { color: BASE, width: 1 } },
      formatter: function (ps) {
        ps = Array.isArray(ps) ? ps : [ps];
        var h = '<div style="font-size:11px;color:' + MUTED + ';margin-bottom:6px">' + (titleFn ? titleFn(ps[0]) : ps[0].axisValueLabel) + '</div>';
        ps.forEach(function (p) {
          var v = Array.isArray(p.value) ? p.value[1] : p.value;
          if (v === null || v === undefined) return;
          h += '<div style="display:flex;align-items:center;gap:14px;line-height:20px"><span style="display:flex;align-items:center"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + p.color + ';margin-right:7px"></i>' + p.seriesName + '</span><b style="margin-left:auto;font-variant-numeric:tabular-nums">' + fmt(v) + (unit || '') + '</b></div>';
        });
        return h;
      } }, extra || {});
  }
  var LEG = { top: 0, left: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, itemGap: 16, textStyle: { fontSize: 11, color: '#3a342c' } };
  function endDot(coord, color) {
    return { symbol: 'circle', symbolSize: 8, coord: coord, itemStyle: { color: color, borderColor: '#fff', borderWidth: 2 }, label: { show: false } };
  }

  /* 小圖並排：一個 ECharts 實例、六個 grid，共用 y 軸刻度 */
  function multiples(id, o) {
    var el = document.getElementById(id), W = el.clientWidth || 600, narrow = W < 560;
    var cols = o.cols || (narrow ? 2 : 3), rows = Math.ceil(o.ord.length / cols), cellW = W / cols, cellH = narrow ? 176 : 188, gt = 30;
    var opt = { title: [], grid: [], xAxis: [], yAxis: [], series: [], tooltip: tip(o.unit, function (p) { return p.axisValueLabel; }) };
    var ymax = 0;
    o.ord.forEach(function (k) { o.data[k].forEach(function (v) { if (v > ymax) ymax = v; }); });
    var step = o.step, top = Math.ceil(ymax * 1.08 / step) * step;
    o.ord.forEach(function (k, i) {
      var cx = (i % cols) * cellW, cy = Math.floor(i / cols) * cellH, first = (i % cols) === 0, n = o.years.length;
      var padL = first ? 40 : 20, padR = 22;
      opt.title.push({ left: cx + 4, top: cy + 2, text: '{n|' + o.nm[k] + '}  {s|' + o.sub(k) + '}',
        textStyle: { rich: { n: { fontSize: 12.5, fontWeight: 700, color: o.colors[k] }, s: { fontSize: 11, fontWeight: 400, color: MUTED, lineHeight: 16 } } } });
      opt.grid.push({ left: cx + padL, top: cy + gt, width: cellW - padL - padR, height: cellH - gt - 30, containLabel: false });
      opt.xAxis.push(xAx({ gridIndex: i, data: o.years, boundaryGap: o.type === 'bar',
        axisLabel: { color: MUTED, fontSize: 11, interval: function (j) { return j === 0 || j === n - 1 || (!narrow && j === Math.floor((n - 1) / 2)); }, formatter: function (v) { return String(v); } } }));
      opt.yAxis.push(yAx({ gridIndex: i, min: 0, max: top, interval: o.step, axisLabel: { show: first, color: MUTED, fontSize: 11, formatter: o.yfmt || function (v) { return fmt(v); } } }));
      var data = o.data[k], col = o.colors[k], s;
      if (o.type === 'bar') {
        var mx = Math.max.apply(null, data);
        s = { name: o.nm[k], type: 'bar', xAxisIndex: i, yAxisIndex: i, barMaxWidth: 18, itemStyle: { color: col, borderRadius: [4, 4, 0, 0] },
          data: data.map(function (v, j) { return (v === mx && mx > 0 && o.peak) ? { value: v, label: { show: true, position: 'top', color: INK, fontSize: 11, fontWeight: 600, formatter: String(v) } } : v; }) };
      } else {
        s = { name: o.nm[k], type: 'line', xAxisIndex: i, yAxisIndex: i, data: data, showSymbol: false, symbol: 'circle', symbolSize: 6,
          lineStyle: { color: col, width: 2, cap: 'round', join: 'round' }, itemStyle: { color: col }, areaStyle: { color: col, opacity: 0.10 },
          markPoint: { silent: true, animation: false, data: [Object.assign(endDot([n - 1, data[n - 1]], col), { label: { show: true, position: 'top', color: INK, fontSize: 11, fontWeight: 600, formatter: fmt(data[n - 1]), offset: [-10, 0] } })] } };
      }
      opt.series.push(s);
    });
    var c = mk(id, opt, rows * cellH + 4);
    c.__multi = { id: id, o: o };
    return c;
  }

  function buildCharts(C) {
    var ord = C.order, nm = C.names;
    var narrow = window.innerWidth < 700;
    var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };

    /* 圖 11：兒童數兩條線，標出各自最高點與最新值 */
    var f3 = C.fig3, L = f3.labels.length;
    function peakOf(a) { var m = Math.max.apply(null, a); return a.indexOf(m); }
    function lineSeries(name, a, col, peakPos) {
      var pi = peakOf(a), yr = f3.labels[pi].slice(0, 4);
      return { name: name, type: 'line', data: a, symbol: 'circle', showSymbol: false, lineStyle: { color: col, width: 2, cap: 'round', join: 'round' }, itemStyle: { color: col },
        areaStyle: { color: col, opacity: 0.06 },
        endLabel: { show: true, formatter: function (p) { return fmt(p.value); }, color: col, fontSize: 11, fontWeight: 600, distance: 10 },
        markPoint: { silent: true, animation: false, data: [
          Object.assign(endDot([pi, a[pi]], col), { label: { show: true, position: peakPos, color: col, fontSize: 11, fontWeight: 600, formatter: yr + ' 年 ' + fmt(a[pi]), distance: 8 } }),
          endDot([L - 1, a[L - 1]], col)] } };
    }
    mk('fig3', { tooltip: tip(' 人'), legend: LEG, grid: { left: 44, right: 56, top: 40, bottom: 28 },
      xAxis: xAx({ data: f3.labels, boundaryGap: false, axisLabel: { color: MUTED, fontSize: 11, interval: narrow ? 1 : 0, formatter: function (v) { return v.indexOf('年') > 0 ? '2026' : v; } } }),
      yAxis: yAx({ min: 5000, max: 12000, interval: 1000, axisLabel: { color: MUTED, fontSize: 11, formatter: function (v) { return fmt(v); } } }),
      series: [lineSeries('6～11 歲', f3.a611, '#1e3a5f', 'top'), lineSeries('0～5 歲', f3.a05, '#d97706', 'bottom')] }, narrow ? 300 : 340);

    /* 圖 1：各商圈人口，小圖並排 */
    var yrs4 = C.fig4.years, i19 = yrs4.indexOf(2019), last4 = yrs4.length - 1;
    function chg4(k) { var d = C.fig4.data[k]; return (d[last4] / d[i19] - 1) * 100; }
    multiples('fig4', { ord: ord, nm: nm, colors: COL, years: yrs4, data: C.fig4.data, type: 'area', unit: ' 人', step: 10000,
      yfmt: function (v) { return v === 0 ? '0' : fmt(v / 10000) + ' 萬'; },
      sub: function (k) { return (chg4(k) >= 0 ? '+' : '') + fmt(chg4(k), 1) + '%'; } });

    /* 圖 2：每年淨增商家，小圖並排 */
    var last5 = C.fig5.years.length - 1;
    multiples('fig5', { ord: ord, nm: nm, colors: COL, years: C.fig5.years, data: C.fig5.data, type: 'bar', unit: ' 家', step: 40, peak: false,
      sub: function (k) { return C.fig5.years[last5] + ' 年 ' + fmt(C.fig5.data[k][last5]) + ' 家'; } });

    /* 圖 3：A9 站日均運量 */
    var mo = C.fig6.months, vv = C.fig6.v, n6 = vv.length, col6 = '#3b5b82';
    var a = mo.indexOf('2021-05'), b = mo.indexOf('2021-07');
    var ml = mo[n6 - 1].split('-');
    mk('fig6', { tooltip: tip(' 人次', function (p) { var s = p.axisValue.split('-'); return s[0] + ' 年 ' + (+s[1]) + ' 月'; }),
      grid: { left: 44, right: 78, top: 24, bottom: 28 },
      xAxis: xAx({ data: mo, boundaryGap: false, axisLabel: { color: MUTED, fontSize: 11, interval: function (i) { return mo[i].slice(5) === '01' && (!narrow || (+mo[i].slice(0, 4) - 2019) % 2 === 0); }, formatter: function (v) { return v.slice(0, 4); } } }),
      yAxis: yAx({ min: 0, axisLabel: { color: MUTED, fontSize: 11, formatter: function (v) { return fmt(v); } } }),
      series: [{ name: 'A9 林口站', type: 'line', data: vv, showSymbol: false, symbol: 'circle', lineStyle: { color: col6, width: 2, cap: 'round', join: 'round' }, itemStyle: { color: col6 },
        areaStyle: { color: col6, opacity: 0.10 },
        endLabel: { show: true, distance: 10, color: INK, fontSize: 11, fontWeight: 600, formatter: function (p) { return fmt(p.value) + '\n{m|' + ml[0] + ' 年 ' + (+ml[1]) + ' 月}'; }, rich: { m: { fontSize: 10.5, color: MUTED, fontWeight: 400, lineHeight: 15 } } },
        markPoint: { silent: true, animation: false, data: [endDot([n6 - 1, vv[n6 - 1]], col6)] },
        markArea: (a >= 0 && b >= 0) ? { silent: true, itemStyle: { color: 'rgba(111,102,90,.12)' }, label: { color: MUTED, fontSize: 11, position: 'insideTop' },
          data: [[{ xAxis: mo[a], name: '三級警戒' }, { xAxis: mo[b] }]] } : undefined }] }, narrow ? 280 : 320);

    attachResize();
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

  /* 供給：橫條（HTML）。segs 有值時一條長條分段上色 */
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
  /* 前 n 名；第 n 名跟後面同分時，同分的另寫一行 */
  function topN(rows, key, n) {
    var s = rows.filter(function (r) { return r[key] > 0; }).sort(function (a, b) { return b[key] - a[key]; });
    if (s.length <= n || s[n][key] < s[n - 1][key]) return { top: s.slice(0, n), ties: [] };
    var cut = s[n - 1][key];
    return { top: s.filter(function (r) { return r[key] > cut; }), ties: s.filter(function (r) { return r[key] === cut; }), cut: cut };
  }
  function buildSupply(C, R, U) {
    var nm = C.names, sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
    var ord = C.order.slice().sort(function (a, b) { return sum(C.fig1.data[b]) - sum(C.fig1.data[a]); });
    var mxOf = function (its) { return Math.max.apply(null, its.map(function (x) { return x.v; }).concat([1])); };
    /* 圖 6：已經蓋好的 */
    var it4 = ord.map(function (k) { var d = C.fig1.data[k]; return { name: nm[k], col: COL[k], v: sum(d),
      tip: C.fig1.years.map(function (y, i) { return d[i] ? y + ' 年 ' + d[i] + ' 棟' : null; }).filter(Boolean).join('、') }; });
    document.getElementById('sup4').innerHTML = supBars(it4, mxOf(it4), ' 棟');
    /* 圖 7：還沒交屋的，依預計交屋年分段 */
    var f = C.fig2, yrs = f.years;
    function panel(title, key, unit) {
      var its = ord.map(function (k) { var d = f[key][k]; return { name: nm[k], col: COL[k], v: sum(d),
        segs: d.map(function (v, i) { return { v: v, c: YRC[i], t: nm[k] + ' ' + yrs[i] + ' 年 ' + fmt(v) + unit }; }) }; });
      return '<div class="sp"><div class="sp-t">' + title + '</div>' + supBars(its, mxOf(its), unit) + '</div>';
    }
    document.getElementById('sup5').innerHTML = '<div class="sup-leg"><span class="k">預計交屋年</span>' +
      yrs.map(function (y, i) { return '<span><i style="background:' + YRC[i] + '"></i>' + y + '</span>'; }).join('') + '</div>' +
      '<div class="sp-wrap">' + panel('已賣出的預售店面', 'signed', ' 間') + panel('還沒交屋的住家', 'units', ' 戶') + '</div>';
    /* 路段重點：前段、中段、後段 */
    var rk = function (a) { return ord.indexOf(a.id); };
    R.areas.sort(function (a, b) { return rk(a) - rk(b); });
    U.roads.areas.sort(function (a, b) { return rk(a) - rk(b); });
    var rs = R.areas;
    function list(a, key, unit, mx) {
      var rows = (a.rows_all || a.rows).filter(function (r) { return !r.other && r.road !== '路段不明'; }), T = topN(rows, key, 4), col = COL[a.id];
      if (!T.top.length && !T.ties.length) return '<div class="rhc-z">沒有</div>';
      var h = supBars(T.top.map(function (r) { return { name: r.road, v: r[key], segs: [{ v: r[key], c: col }] }; }), mx, unit);
      if (T.ties.length) h += '<div class="rhc-t">' + T.ties.map(function (r) { return esc(r.road); }).join('、') + '各 ' + T.cut + unit + '</div>';
      return h;
    }
    var mxB = 1, mxS = 1;
    rs.forEach(function (a) { (a.rows_all || a.rows).forEach(function (r) { if (!r.other && r.road !== '路段不明') { mxB = Math.max(mxB, r.b16); mxS = Math.max(mxS, r.signed); } }); });
    document.getElementById('supRoads').innerHTML = '<div class="rh-wrap">' + rs.map(function (a) {
      return '<div class="rhc"><div class="rhc-h"><span class="chip" style="background:' + COL[a.id] + '"></span>' + esc(a.name) + '</div>' +
        '<div class="rhc-k">新店面大樓（2016 年後完工）</div>' + list(a, 'b16', ' 棟', mxB) +
        '<div class="rhc-k">已賣出的預售店面</div>' + list(a, 'signed', ' 間', mxS) + '</div>';
    }).join('') + '</div>';
    /* 二到四樓 */
    var ordU = C.order.slice().sort(function (a, b) { return sum(U.fig1.data[b]) - sum(U.fig1.data[a]); });
    var itU = ordU.map(function (k) { var d = U.fig1.data[k]; return { name: nm[k], col: COL[k], v: sum(d),
      tip: U.fig1.years.map(function (y, i) { return d[i] ? y + ' 年 ' + d[i] + ' 棟' : null; }).filter(Boolean).join('、') }; });
    document.getElementById('supUp').innerHTML = '<div class="fig"><div class="cap" style="margin-bottom:8px">2016～2026 年完工、有二到四樓辦公或商業成交或租賃紀錄的大樓。長條跟圖 6 用同一個比例</div>' + supBars(itU, mxOf(it4), ' 棟') + '</div>';
  }

  /* 圖 7：兩張熱度表（單一藍色，深淺＝數值，格內印數字） */
  function heatColor(t) {
    var a = [242, 235, 222], z = [96, 66, 38];
    return 'rgb(' + a.map(function (x, i) { return Math.round(x + (z[i] - x) * t); }).join(',') + ')';
  }
  function heatTable(title, ord, nm, years, data, mxIn) {
    var mx = mxIn || 0;
    if (!mxIn) ord.forEach(function (k) { data[k].forEach(function (v) { if (v > mx) mx = v; }); });
    var h = '<div class="heat"><div class="heat-t">' + title + '</div><table><thead><tr><th></th>' + years.map(function (y) { return '<th>' + y + '</th>'; }).join('') + '<th class="tot">合計</th></tr></thead><tbody>';
    ord.forEach(function (k) {
      var tot = data[k].reduce(function (x, y) { return x + y; }, 0);
      h += '<tr><td class="an"><span class="chip" style="background:' + COL[k] + '"></span>' + nm[k] + '</td>';
      data[k].forEach(function (v) {
        if (!v) { h += '<td class="z">–</td>'; return; }
        var t = v / mx;
        h += '<td style="background:' + heatColor(t) + ';color:' + (t > 0.5 ? '#fff' : INK) + '">' + fmt(v) + '</td>';
      });
      h += '<td class="tot">' + (tot ? fmt(tot) : '–') + '</td></tr>';
    });
    return h + '</tbody></table></div>';
  }

  /* 各路段的店面供給：HTML 長條表 */
  var ROAD_NOTE1 = null;
  function buildRoads(R, mode, only, tgt) {
    var up = mode === 'up';
    if (up) R = UP.roads;
    var el = document.getElementById(tgt ? tgt.cards : 'roadCards'), sc = R.scale;
    var note = document.getElementById(tgt ? tgt.note : 'roadNote');
    if (ROAD_NOTE1 === null && !up) ROAD_NOTE1 = note.innerHTML;
    function bar(v, mx, col) {
      if (!v) return '<div class="rb"><b class="z">–</b></div>';
      return '<div class="rb"><i style="flex:0 0 calc((100% - 40px) * ' + (v / mx).toFixed(4) + ');background:' + col + '"></i><b>' + fmt(v) + '</b></div>';
    }
    var h = '';
    R.areas.filter(function (a) { return !only || a.id === only; }).forEach(function (a) {
      var col = COL[a.id];
      h += '<div class="rcard"><div class="rc-h"><span class="chip" style="background:' + col + '"></span><b>' + esc(a.name) + '</b><span class="rc-c">' + esc(a.claim) + '</span></div>';
      if (up) h += '<div class="rr up rh"><span class="rn"></span><span>2016 年後完工（棟）</span><span>2015 年前完工（棟）</span><span>二到四樓成交（筆）</span><span>還沒交屋的住家（戶）</span></div>';
      else h += '<div class="rr rh"><span class="rn"></span><span>2016 年後完工（棟）</span><span>2015 年前完工（棟）</span><span>還沒交屋的住家（戶）</span><span>已賣出的預售店面（間）</span></div>';
      a.rows.forEach(function (r) {
        var mu = (r.other || r.road === '路段不明') ? ' mu' : '';
        if (up) h += '<div class="rr up' + mu + '"><span class="rn">' + esc(r.road) + '</span>' +
          bar(r.b16, sc.b16, col) + bar(r.b15, sc.b15, '#cbbfaa') + bar(r.sales, sc.sales, '#8b7fb8') + bar(r.units, sc.units, '#6b8cae') + '</div>';
        else h += '<div class="rr' + mu + '"><span class="rn">' + esc(r.road) + '</span>' +
          bar(r.b16, sc.b16, col) + bar(r.b15, sc.b15, '#cbbfaa') + bar(r.units, sc.units, '#6b8cae') +
          '<div class="rb">' + (r.signed ? '<b>' + fmt(r.signed) + '</b>' : '<b class="z">–</b>') + '</div></div>';
      });
      h += '</div>';
    });
    el.innerHTML = h;
    if (up) {
      note.innerHTML = '2016 年後完工、2015 年前完工是有二到四樓辦公、商業成交或租賃紀錄的大樓棟數，三張表的 2016 年後完工加起來等於上面長條的前段、中段、後段。二到四樓成交是實價登錄 2～4 樓、登記辦公或商業用途的全部買賣筆數，含特殊交易和算不出單價的筆數，只計該商圈。還沒交屋的住家是整個建案的戶數，不分樓層，跟一樓那一版相同。同一欄的長條在三張表用同一個比例。寫成路口的地址算在先寫的那條路，「段別未載」是建案只寫路名、沒寫第幾段。';
      return;
    }
    note.innerHTML = ROAD_NOTE1;
    var ny = R.areas.filter(function (a) { return a.noyear && (!only || a.id === only); }).map(function (a) { return a.name + ' ' + a.noyear + ' 棟'; });
    var n2 = document.getElementById('roadNoYear');
    if (n2 && ny.length) n2.textContent = '另有' + ny.join('、') + '查不到完工年，沒有列入 2016 年後或 2015 年前兩欄。';
  }

  /* ---------------- 試算 ---------------- */
  var FIELDS = [
    ['area', '坪數', 'number', 1], ['price', '每坪價格（萬元）', 'number', 0.5], ['rent', '每坪月租（元）', 'number', 10],
    ['ltv', '貸款成數（%）', 'number', 5], ['rate', '房貸利率（%）', 'number', 0.1], ['years', '貸款年數', 'number', 1],
    ['hold', '持有年數', 'number', 1], ['hg', '每年房價變動（%）', 'number', 0.5], ['rg', '每年租金調整（%）', 'number', 0.5],
    ['fee', '每年稅費與管理費占總價比例（%）', 'number', 0.1]];
  var PRESETS = [
    { area: 40, price: 72, rent: 1222, ltv: 60, rate: 2.8, years: 20, hold: 10, hg: 0, rg: 0, fee: 0.5 },
    { area: 40, price: 67, rent: 1347, ltv: 60, rate: 2.8, years: 20, hold: 10, hg: 0, rg: 0, fee: 0.5 }];
  /* 中段專題：以四維路切兩半的示意圖、比較表、每年淨增 */
  var MIDC = { W: '#b91c1c', E: '#f87171' };
  function midMap(M) {
    var g = M.geo, b = g.bbox, kx = Math.cos((b[1] + b[3]) / 2 * Math.PI / 180), W = 600, pad = 10;
    var sc = (W - 2 * pad) / ((b[2] - b[0]) * kx), H = Math.round((b[3] - b[1]) * sc + 2 * pad);
    function P(c) { return [(pad + (c[0] - b[0]) * kx * sc).toFixed(1), (pad + (b[3] - c[1]) * sc).toFixed(1)]; }
    function path(polys) { var d = ''; polys.forEach(function (poly) { poly.forEach(function (ring) { ring.forEach(function (c, i) { var q = P(c); d += (i ? 'L' : 'M') + q[0] + ' ' + q[1]; }); d += 'Z'; }); }); return d; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="中段以四維路分成兩半的示意圖">';
    ['W', 'E'].forEach(function (k) { s += '<path class="mm-a" d="' + path(g[k]) + '" style="fill:' + MIDC[k] + ';fill-opacity:' + (k === 'W' ? .42 : .3) + '"/>'; });
    g.roads.forEach(function (r) {
      var d = r.p.map(function (c, i) { var q = P(c); return (i ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join('');
      var key = r.n === '四維路' ? ' mm-key' : '';
      s += '<path class="mm-r' + key + '" d="' + d + '"/>';
    });
    var LAB = { '忠孝路': '忠孝路', '四維路': '四維路', '中山路': '中山路', '信義路': '信義路', '文化一路一段': '文化一路', '文化二路一段': '文化二路', '文化三路一段': '文化三路', '文化北路一段': '文化北路' };
    g.roads.forEach(function (r) {
      if (!LAB[r.n]) return;
      var q = P(r.p[Math.floor(r.p.length / 2)]);
      s += '<text class="mm-t' + (r.n === '四維路' ? ' mm-key' : '') + '" x="' + q[0] + '" y="' + q[1] + '" text-anchor="middle">' + LAB[r.n] + '</text>';
    });
    g.marks.forEach(function (m) { var q = P([m.lon, m.lat]); s += '<g class="mm-m"><circle cx="' + q[0] + '" cy="' + q[1] + '" r="5"/><text x="' + (+q[0] + 9) + '" y="' + (+q[1] + 4) + '">' + esc(m.n) + '</text></g>'; });
    s += '</svg><div class="mm-leg"><span><i style="background:' + MIDC.W + '"></i>' + esc(M.names.W) + '</span><span><i style="background:' + MIDC.E + '"></i>' + esc(M.names.E) + '</span></div>';
    document.getElementById('midMap').innerHTML = s;
  }
  function buildMid(M) {
    var w = M.halves.W, e = M.halves.E, k = M.back;
    function n1(v) { return fmt(v, 1); }
    function pct(v) { return sgn(v, 1) + '%'; }
    function wn(v, n) { return fmt(v, 1) + '（' + n + '）'; }
    function rn(v, n) { return fmt(v) + '（' + n + '）'; }
    var G = [
      ['住戶', [
        ['人口（2025 年底）', function (x) { return fmt(x.pop25); }],
        ['人口比 2019 年底', function (x) { return pct(x.pop_chg); }],
        ['6～11 歲兒童', function (x) { return fmt(x.kids611); }],
        ['0～5 歲比 2019 年底', function (x) { return pct(x.age05_chg); }]]],
      ['店家', [
        ['店面型商家（營業中）', function (x) { return fmt(x.shop_alive); }],
        ['每千位居民', function (x) { return n1(x.shop_k1k); }],
        ['　餐飲（每千位居民）', function (x) { return n1(x.cat_k1k['餐飲']); }],
        ['　零售（每千位居民）', function (x) { return n1(x.cat_k1k['零售']); }],
        ['　美容美髮（每千位居民）', function (x) { return n1(x.cat_k1k['美容美髮']); }],
        ['補習班（每 100 名 6～11 歲兒童）', function (x) { return fmt(x.cram_per100, 2); }],
        ['店面型商家淨增（2021～2025）', function (x) { return fmt(x.shop_net); }]]],
      ['供給', [
        ['2016 年後完工或預售店面大樓（棟）', function (x) { return fmt(x.new10_bld); }],
        ['未完工戶數（2026 年起完工）', function (x) { return fmt(x.pipe_units); }],
        ['　其中 2026 年交屋', function (x) { return fmt(x.pipe_2026); }],
        ['已賣出的預售店面（間）', function (x) { return fmt(x.pipe_signed); }],
        ['591 一樓出租掛牌（筆）', function (x) { return fmt(x.l591_rent); }],
        ['　出租坪數中位數（使用坪）', function (x) { return n1(x.l591_rent_area); }]]],
      ['價格（2023 年以來，括號筆數）', [
        ['成交中位數（萬／坪）', function (x) { return wn(x.sale_med, x.sale_n); }],
        ['實價登錄月租中位數（元／坪）', function (x) { return rn(x.rent_med, x.rent_n); }],
        ['591 一樓月租開價（換成含公設口徑，元／坪）', function (x) { return fmt(x.l591_rent_conv); }]]]];
    var h = '<thead><tr><th></th><th><span class="chip" style="background:' + MIDC.W + '"></span>' + esc(M.names.W) + '</th><th><span class="chip" style="background:' + MIDC.E + '"></span>' + esc(M.names.E) + '</th><th><span class="chip" style="background:' + COLORS.LK03 + '"></span>後段（參考）</th></tr></thead><tbody>';
    G.forEach(function (grp) {
      h += '<tr class="grp"><td colspan="4">' + grp[0] + '</td></tr>';
      grp[1].forEach(function (r) { h += '<tr><td class="l">' + r[0] + '</td><td>' + r[1](w) + '</td><td>' + r[1](e) + '</td><td>' + r[1](k) + '</td></tr>'; });
    });
    document.getElementById('tblMid').innerHTML = h + '</tbody>';
    midMap(M);
    var yl = M.net_years.length - 1;
    multiples('figMid', { ord: ['W', 'E'], nm: { W: '四維路以西', E: '四維路以東' }, colors: MIDC, years: M.net_years, data: M.net, type: 'bar', unit: ' 家', step: 20, peak: false, cols: 2,
      sub: function (x) { return M.net_years[yl] + ' 年 ' + fmt(M.net[x][yl]) + ' 家'; } });
  }
  function wan(v) { return fmt(v / 1e4, 1) + ' 萬'; }
  function calc() {
    var v = {};
    FIELDS.forEach(function (f) { v[f[0]] = parseFloat(document.getElementById('c_' + f[0]).value); if (isNaN(v[f[0]])) v[f[0]] = 0; });
    var P = v.area * v.price * 1e4, loan = P * v.ltv / 100, down = P - loan;
    var n = Math.max(0, Math.round(v.years * 12)), i = v.rate / 100 / 12;
    var pmt = n === 0 ? 0 : (i === 0 ? loan / n : loan * i / (1 - Math.pow(1 + i, -n)));
    var k = Math.min(Math.round(v.hold * 12), n);
    var bal = loan;
    if (n > 0) { bal = i === 0 ? loan - pmt * k : loan * Math.pow(1 + i, k) - pmt * (Math.pow(1 + i, k) - 1) / i; }
    if (bal < 0 || k >= n) bal = 0;
    var feeY = P * v.fee / 100, H = Math.round(v.hold);
    var paid = pmt * k, fees = feeY * v.hold;
    var sellP = P * Math.pow(1 + v.hg / 100, v.hold);
    var buyTotal = down + paid + fees;
    var buyNet = buyTotal - (sellP - bal);
    var rent0 = v.area * v.rent, rentTotal = 0;
    for (var y = 0; y < H; y++) rentTotal += rent0 * 12 * Math.pow(1 + v.rg / 100, y);
    var diff = buyNet - rentTotal;
    var o = [
      ['總價', wan(P), 0], ['每月房貸', fmt(pmt) + ' 元', 0], ['買的每月現金支出（房貸＋稅費管理費）', fmt(pmt + feeY / 12) + ' 元', 0],
      ['租的每月租金', fmt(rent0) + ' 元', 0], ['持有期間買的總現金支出（自備款＋房貸總繳＋稅費管理費）', wan(buyTotal), 0],
      ['持有期間租的總現金支出', wan(rentTotal), 0], ['期末賣掉並還清剩餘貸款後，買的淨成本', wan(buyNet), 0],
      ['期末淨成本差（買減租，正數代表買比較貴）', (diff > 0 ? '+' : '') + wan(diff), 1]];
    document.getElementById('calcOut').innerHTML = o.map(function (x) {
      return '<div class="o' + (x[2] ? ' key' : '') + '"><div class="k">' + x[0] + '</div><div class="v">' + x[1] + '</div></div>';
    }).join('');
  }
  function setPreset(i) {
    var p = PRESETS[i];
    FIELDS.forEach(function (f) { document.getElementById('c_' + f[0]).value = p[f[0]]; });
    Array.prototype.forEach.call(document.querySelectorAll('#presetBar button'), function (b) { b.classList.toggle('on', +b.getAttribute('data-p') === i); });
    calc();
  }
  function buildCalc() {
    document.getElementById('calcIn').innerHTML = FIELDS.map(function (f) {
      return '<label>' + f[1] + '<input id="c_' + f[0] + '" type="number" inputmode="decimal" step="' + f[3] + '" min="0"></label>';
    }).join('');
    FIELDS.forEach(function (f) { document.getElementById('c_' + f[0]).addEventListener('input', function () {
      Array.prototype.forEach.call(document.querySelectorAll('#presetBar button'), function (b) { b.classList.remove('on'); }); calc(); }); });
    Array.prototype.forEach.call(document.querySelectorAll('#presetBar button'), function (b) {
      b.addEventListener('click', function () { setPreset(+b.getAttribute('data-p')); }); });
    setPreset(0);
  }

  /* ---------------- 地圖 ---------------- */
  var ZCOL = { '第一種住宅區': '#cfe3f7', '第二種住宅區': '#9cc3ec', '第三種住宅區': '#5f9de0', '第四種住宅區': '#2f72c9', '第五種住宅區': '#17458f' };
  function zoneStyle(z) {
    var m = z.match(/^(第[一二三四五]種住宅區)/);
    if (m) return { fillColor: ZCOL[m[1]], fillOpacity: 0.55, color: ZCOL[m[1]], weight: 0.5, opacity: 0.8 };
    if (z === '住宅區' || z === '低密度住宅區') return { fillColor: '#9cc3ec', fillOpacity: 0.55, color: '#9cc3ec', weight: 0.5, opacity: 0.8 };
    if (/^(中心商業區|建成商業區|鄰里商業區|商業區)/.test(z)) return { fillColor: '#e11d48', fillOpacity: 0.6, color: '#be123c', weight: 0.6, opacity: 0.9 };
    if (z === '乙種工業區') return { fillColor: '#a16207', fillOpacity: 0.55, color: '#a16207', weight: 0.5, opacity: 0.8 };
    return { fillColor: '#9ca3af', fillOpacity: 0.18, color: '#9ca3af', weight: 0.3, opacity: 0.35 };
  }
  function areaStyle(f, S) {
    var r = S[f.properties.id]; var old = r && r.mature === '成熟', c = COLORS[f.properties.id] || '#94a3b8';
    return { color: c, weight: old ? 1.5 : 2.5, dashArray: old ? '5 4' : null, fillColor: c, fillOpacity: old ? 0.12 : 0.2 };
  }
  var VBINS = [[0, 500, '#fef3c7'], [500, 700, '#fcd34d'], [700, 900, '#f59e0b'], [900, 1100, '#d97706'], [1100, 1e9, '#92400e']];
  function vcolor(n) { for (var i = 0; i < VBINS.length; i++) if (n >= VBINS[i][0] && n < VBINS[i][1]) return VBINS[i][2]; return '#ccc'; }

  function buildMap(D, opts) {
    opts = opts || {};   /* 全螢幕地圖頁傳進來：wheel、zoomPos、legendPos、noDemo、initial、onResult、onChange */
    var map = L.map('map', { preferCanvas: true, scrollWheelZoom: !!opts.wheel, zoomControl: !opts.zoomPos }).setView([25.075, 121.372], 13);
    if (opts.zoomPos) L.control.zoom({ position: opts.zoomPos }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者' }).addTo(map);
    map.createPane('pZone').style.zIndex = 305;
    map.createPane('pVill').style.zIndex = 310;
    map.createPane('pArea').style.zIndex = 320;
    map.createPane('pFind').style.zIndex = 640; map.getPane('pFind').style.pointerEvents = 'none';
    var S = D.summary.rows;

    function areaPopup(r) {
      var h = '<b>' + esc(r.full) + '</b>（' + esc(r.mature) + '）<br>';
      h += '2016 年後完工店面：' + fmt(r.new10_bld) + ' 棟<br>未完工戶數：' + fmt(r.pipe_units) + ' 戶（已簽約店面 ' + fmt(r.pipe_signed) + '）<br>';
      h += '成交中位數（2023 起）：' + (r.sale_med ? fmt(r.sale_med) + ' 萬／坪（' + r.sale_n + ' 筆）' : '—') + '<br>';
      h += '實價登錄月租中位數（2023 起）：' + (r.rent_med ? fmt(r.rent_med) + ' 元／坪（' + r.rent_n + ' 筆）' : '—') + '<br>';
      if (r.l591_rent_conv) h += '591 一樓月租開價（含公設口徑）：' + fmt(r.l591_rent_conv) + ' 元／坪<br>';
      h += '毛報酬率：' + (r.yield ? fmt(r.yield, 1) + '%' : '—') + '<br>6～11 歲兒童（2025）：' + fmt(r.kids611) + '<br>';
      if (r.cram_per100 !== undefined) h += '每 100 名兒童的補習班數：' + fmt(r.cram_per100, 2);
      return h;
    }
    var L_ = {};
    L_.areas = L.geoJSON(D.areas, { pane: 'pArea', style: function (f) { return areaStyle(f, S); }, onEachFeature: function (f, l) { var r = S[f.properties.id]; if (r) l.bindPopup(areaPopup(r), { maxWidth: 280 }); } });
    var bb = L.latLngBounds([]);
    L_.areas.eachLayer(function (l) { if (/^LK/.test(l.feature.properties.id)) bb.extend(l.getBounds()); });
    if (bb.isValid()) map.fitBounds(bb, { padding: [12, 12] });

    function dot(lat, lon, o) { o.bubblingMouseEvents = false; return L.circleMarker([lat, lon], o); }
    function pb(lat, lon) { return '<br><button type="button" class="pick-btn" data-lat="' + lat + '" data-lon="' + lon + '">以這裡為中心分析</button>'; }
    var newB = [], oldB = [];
    D.bld.forEach(function (b) {
      var pop = '<b>' + esc(b.n) + '</b><br>完工年：' + (b.y || (b.new ? '還沒有完工紀錄，只有預售成交' : '不明')) + '<br>成交：' + (b.ns ? b.ns + ' 筆，每坪中位數 ' + fmt(b.sm) + ' 萬' : '無有效成交') +
        '<br>租賃：' + (b.nr ? b.nr + ' 筆，每坪月租中位數 ' + fmt(b.rm) + ' 元' : '無有效租賃') + '<br>最近交易日：' + (b.d || '—') +
        (b.gp !== 'building' ? '<br><i>座標只對到路段</i>' : '') + pb(b.lat, b.lon);
      if (b.new) newB.push(dot(b.lat, b.lon, { radius: 5, color: '#fff', weight: 1, fillColor: '#0d9488', fillOpacity: 0.9 }).bindPopup(pop));
      else oldB.push(dot(b.lat, b.lon, { radius: 4, color: '#fff', weight: 0.8, fillColor: '#6b7280', fillOpacity: 0.8 }).bindPopup(pop));
    });
    L_.newb = L.layerGroup(newB); L_.oldb = L.layerGroup(oldB);

    L_.l591 = L.layerGroup(D.l591.map(function (x) {
      var sale = x.t === 'sale';
      var pop = '<b>591 一樓' + (sale ? '出售' : '出租') + '</b><br>' + esc(x.a) + '<br>' + (x.p ? '坪數：' + fmt(x.p, 1) + ' 坪<br>' : '') +
        (sale ? '開價：' + fmt(x.tot) + ' 萬（每坪 ' + fmt(x.u, 1) + ' 萬）' : '月租：' + fmt(x.tot) + ' 元（每坪 ' + fmt(x.u) + ' 元，使用坪數）') + '<br>屋齡：' +
        (x.age !== null ? fmt(x.age) + ' 年' : '—') + (x.p16 === true ? '（2016 年後完工）' : '') + '<br>刊登日：' + (x.d || '—') + '<br><a href="' + esc(x.url) + '" target="_blank" rel="noopener">591 連結</a>' + pb(x.lat, x.lon);
      return dot(x.lat, x.lon, { radius: 4.5, color: '#fff', weight: 0.8, fillColor: sale ? '#dc2626' : '#16a34a', fillOpacity: 0.85 }).bindPopup(pop);
    }));
    var edu = [];
    D.edu.cram.forEach(function (c) { edu.push(dot(c.lat, c.lon, { radius: 4, color: '#fff', weight: 0.8, fillColor: '#7c3aed', fillOpacity: 0.9 }).bindPopup('<b>' + esc(c.n) + '</b><br>補習班' + (c.c ? '（' + esc(c.c) + '）' : '') + pb(c.lat, c.lon))); });
    D.edu.asc.forEach(function (c) { edu.push(dot(c.lat, c.lon, { radius: 7, color: '#78350f', weight: 2, fillColor: '#f59e0b', fillOpacity: 0.95 }).bindPopup('<b>' + esc(c.n) + '</b><br>課後照顧中心' + pb(c.lat, c.lon))); });
    L_.edu = L.layerGroup(edu);

    L_.pipe = L.layerGroup(D.pipe.map(function (p) {
      return L.marker([p.lat, p.lon], { bubblingMouseEvents: false, icon: L.divIcon({ className: '', html: '<div class="sq-icon"></div>', iconSize: [13, 13] }) })
        .bindPopup('<b>' + esc(p.n) + '</b><br>戶數：' + fmt(p.hh) + ' 戶<br>預計完工年：' + (p.y || '—') + '<br>已簽約店面：' + fmt(p.sg) + ' 間' + (p.gp === 'road' || p.gp === 'none' ? '<br><i>只對到路名，位置不準</i>' : '') + pb(p.lat, p.lon));
    }));
    L_.fut = D.fut ? futLayer(D.fut) : L.layerGroup();
    L_.sch = L.layerGroup(D.sch.map(function (s) {
      return dot(s.lat, s.lon, { radius: Math.max(5, Math.sqrt(s.s || 100) / 4), color: '#1e3a5f', weight: 1.5, fillColor: '#60a5fa', fillOpacity: 0.75 })
        .bindPopup('<b>' + esc(s.n) + '</b><br>學生數（114 學年）：' + fmt(s.s) + pb(s.lat, s.lon));
    }));
    var BIZCOL = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6'];
    var FLOOR_ON = [true, false];   /* 樓層群：0 一樓（含地下室、沒寫樓層）、1 二樓以上 */
    var BIZ = { cat: '', sub: [] };   /* 目前選的業態，以及該業態各細分類是否勾選 */
    L_.biz = L.layerGroup();
    function subCount(c, i) { return (FLOOR_ON[0] ? D.biz.n[c][i][0] : 0) + (FLOOR_ON[1] ? D.biz.n[c][i][1] : 0); }
    function catCount(c) { var t = 0; D.biz.subs[c].forEach(function (x, i) { t += subCount(c, i); }); return t; }
    function drawBiz() {
      L_.biz.clearLayers();
      var c = BIZ.cat; if (!c) return;
      D.biz.pts[c].filter(function (q) { return BIZ.sub[q[2]] && FLOOR_ON[q[5]]; })
        .sort(function (x, y) { return y[3] - x[3]; })   /* 大圈先畫，小圈壓在上面才點得到 */
        .forEach(function (q) {
          L_.biz.addLayer(dot(q[0], q[1], { radius: Math.min(11, 3.5 + 1.6 * Math.sqrt(q[3] - 1)), color: '#fff', weight: 1, fillColor: BIZCOL[q[2]], fillOpacity: 0.85 })
            .bindPopup('<b>' + esc(D.biz.subs[c][q[2]]) + '</b>（' + esc(c) + '）<br>樓層：' + (q[5] ? '二樓以上' : FLOOR_ONE) + '<br>這個門牌營業中 ' + q[3] + ' 家<br>2021～2025 年新設 ' + q[4] + ' 家' + pb(q[0], q[1])));
        });
    }
    L_.vill = L.geoJSON(D.vill, { pane: 'pVill', style: function (f) { return { color: '#92400e', weight: 1, fillColor: vcolor(f.properties.age611), fillOpacity: 0.55 }; },
      onEachFeature: function (f, l) { l.bindPopup('<b>' + esc(f.properties.village) + '</b><br>6～11 歲兒童（2025 年 12 月）：' + fmt(f.properties.age611) + ' 人'); } });

    var zoneLayer = null, zoneLoading = false;
    function loadZone(cb) {
      if (zoneLayer) return cb();
      if (zoneLoading) return;
      zoneLoading = true;
      fetch('data/zoning.geojson').then(function (r) { return r.json(); }).then(function (g) {
        zoneLayer = L.geoJSON(g, { pane: 'pZone', style: function (f) { return zoneStyle(f.properties.ZONE || ''); },
          onEachFeature: function (f, l) { l.bindPopup('<b>' + esc(f.properties.ZONE || '') + '</b>'); } });
        L_.zone = zoneLayer; cb();
      }).catch(function () { zoneLoading = false; });
    }

    var LAYERS = [
      ['areas', '商圈範圍（新興飽和色、成熟灰藍虛線）', 1, '<span class="sw poly" style="background:#ea580c"></span><span class="sw poly" style="background:#52708f"></span>'],
      ['newb', '2016 年後完工或預售的店面大樓', 1, '<span class="sw" style="background:#0d9488"></span>'],
      ['l591', '591 一樓出售、出租', 1, '<span class="sw" style="background:#dc2626"></span><span class="sw" style="background:#16a34a"></span>'],
      ['edu', '補習班、課後照顧中心', 1, '<span class="sw" style="background:#7c3aed"></span><span class="sw" style="background:#f59e0b"></span>'],
      ['oldb', '較舊的店面大樓（2015 年以前完工）', 0, '<span class="sw" style="background:#6b7280"></span>'],
      ['pipe', '未完工建案', 0, '<span class="sw sq" style="background:#7c3aed"></span>'],
      ['fut', '未來建設（AI 園區、社宅、交通）', 0, '<span class="sw" style="background:#c2410c"></span><span class="sw" style="background:#2563eb"></span>'],
      ['sch', '國小', 0, '<span class="sw" style="background:#60a5fa"></span>'],
      ['vill', '各里國小年齡兒童數', 0, '<span class="sw poly" style="background:#f59e0b"></span>'],
      ['zone', '土地使用分區', 0, '<span class="sw poly" style="background:#5f9de0"></span>']];
    var bar = document.getElementById('layerBar'), on = {};
    LAYERS.forEach(function (l) {
      var lab = document.createElement('label');
      lab.innerHTML = '<input type="checkbox" data-k="' + l[0] + '"' + (l[2] ? ' checked' : '') + '> ' + l[3] + l[1];
      bar.appendChild(lab); on[l[0]] = !!l[2];
    });
    (function () {
      var gh = document.createElement('div'); gh.className = 'lyr-group'; gh.textContent = '營業中的店家（依商業登記，一次看一個業態）'; bar.appendChild(gh);
      var cr = document.createElement('div'); cr.className = 'fl-row'; cr.id = 'bizCatRow';
      cr.innerHTML = '<span class="fl-k">業態：</span><label><input type="radio" name="bizcat" value="" checked> 不顯示</label>' +
        D.biz.cats.map(function (c) { return '<label><input type="radio" name="bizcat" value="' + esc(c) + '"> <span class="bl" data-cat="' + esc(c) + '">' + esc(c) + '（' + fmt(catCount(c)) + ' 家）</span></label>'; }).join('');
      bar.appendChild(cr);
      var fr = document.createElement('div'); fr.className = 'fl-row'; fr.id = 'floorRow';
      fr.innerHTML = '<span class="fl-k">樓層：</span><label><input type="checkbox" data-fl="0" checked> 一樓（含地下室、沒寫樓層）</label><label><input type="checkbox" data-fl="1"> 二樓以上</label>';
      bar.appendChild(fr);
      var sr = document.createElement('div'); sr.className = 'fl-row'; sr.id = 'bizSubRow'; sr.style.display = 'none'; bar.appendChild(sr);
    })();
    function renderSubRow() {
      var sr = document.getElementById('bizSubRow'), c = BIZ.cat;
      if (!c) { sr.style.display = 'none'; sr.innerHTML = ''; return; }
      sr.style.display = '';
      sr.innerHTML = '<span class="fl-k">細分類：</span>' + D.biz.subs[c].map(function (nm, i) {
        var tot = D.biz.n[c][i][0] + D.biz.n[c][i][1];
        if (!tot) return '';   /* 這個細分類在資料裡一家都沒有就不列 */
        return '<label><input type="checkbox" data-sub="' + i + '"' + (BIZ.sub[i] ? ' checked' : '') + '> <span class="sw" style="background:' + BIZCOL[i] + '"></span><span class="bl">' + esc(nm) + '（' + fmt(subCount(c, i)) + ' 家）</span></label>';
      }).join('');
    }
    function updateBizCounts() {
      D.biz.cats.forEach(function (c) { var sp = bar.querySelector('.bl[data-cat="' + c + '"]'); if (sp) sp.textContent = c + '（' + fmt(catCount(c)) + ' 家）'; });
      var c = BIZ.cat; if (!c) return;
      bar.querySelectorAll('#bizSubRow input[data-sub]').forEach(function (inp) { inp.parentNode.querySelector('.bl').textContent = D.biz.subs[c][+inp.getAttribute('data-sub')] + '（' + fmt(subCount(c, +inp.getAttribute('data-sub'))) + ' 家）'; });
    }
    var legendDiv;
    var Legend = L.control({ position: opts.legendPos || 'bottomright' });
    var legendBody;
    Legend.onAdd = function () {
      legendDiv = L.DomUtil.create('div', 'map-legend' + (window.innerWidth < 700 ? ' collapsed' : ''));
      var btn = L.DomUtil.create('button', 'lg-btn', legendDiv); btn.type = 'button'; btn.innerHTML = '圖例 <span class="lg-arrow">▾</span>';
      btn.addEventListener('click', function () { legendDiv.classList.toggle('collapsed'); });
      legendBody = L.DomUtil.create('div', 'lg-body', legendDiv);
      L.DomEvent.disableClickPropagation(legendDiv); L.DomEvent.disableScrollPropagation(legendDiv); return legendDiv; };
    Legend.addTo(map);
    function renderLegend() {
      var h = '';
      if (on.areas) h += '<div class="g2">' + ['LK03', 'LK01', 'LK02', 'LK06', 'LK04', 'LK09', 'LK07', 'LK05', 'LK08'].map(function (k) { var r = S[k]; return r ? '<div class="row"><span class="bar" style="background:' + COLORS[k] + '"></span>' + esc(r.name.replace('生活圈', '').replace('工一新北國際AI+智慧園區', '工一 AI+')) + (r.mature === '成熟' ? '（成熟）' : '') + '</div>' : ''; }).join('') + '</div>';
      if (on.l591) h += '<div class="row"><span class="sw" style="background:#dc2626"></span>591 出售 <span class="sw" style="background:#16a34a"></span>出租</div>';
      if (on.edu) h += '<div class="row"><span class="sw" style="background:#7c3aed"></span>補習班 <span class="sw" style="background:#f59e0b"></span>課後照顧</div>';
      if (BIZ.cat) {
        var vs = D.biz.subs[BIZ.cat].map(function (nm, i) { return BIZ.sub[i] && (D.biz.n[BIZ.cat][i][0] + D.biz.n[BIZ.cat][i][1]) ? '<span style="display:inline-flex;align-items:center;gap:4px;margin-right:8px"><span class="sw" style="background:' + BIZCOL[i] + '"></span>' + esc(nm) + '</span>' : ''; }).join('');
        h += '<div>店家：' + esc(BIZ.cat) + '</div><div style="line-height:1.7">' + vs + '</div>' + '<div style="color:#4a6080">圓點越大，同一門牌的店家越多。樓層：' + (FLOOR_ON[0] && FLOOR_ON[1] ? '一樓和二樓以上' : FLOOR_ON[0] ? '一樓（含地下室、沒寫樓層）' : FLOOR_ON[1] ? '二樓以上' : '都沒選') + '</div>';
      }
      if (on.fut) h += '<div>未來建設（顏色是進度）</div>' + TIERN.map(function (n, i) { return '<div class="row"><span class="sw" style="background:' + TIERC[i] + '"></span>' + n + '</div>'; }).join('') + '<div class="row"><span class="bar" style="background:' + TIERC[3] + ';height:3px"></span>輕軌提案路線（示意）</div>';
      if (on.vill) { h += '<div>6～11 歲兒童數（人）</div>' + VBINS.map(function (b) { return '<div class="row"><span class="bar" style="background:' + b[2] + '"></span>' + (b[1] > 1e8 ? b[0] + ' 以上' : b[0] + '～' + b[1]) + '</div>'; }).join(''); }
      if (on.zone) {
        h += '<div>土地使用分區</div>' + [['#cfe3f7', '第一種住宅區（淺）'], ['#5f9de0', '第二至四種'], ['#17458f', '第五種住宅區（深）'], ['#e11d48', '中心、建成、鄰里商業區'], ['#a16207', '乙種工業區'], ['#9ca3af', '其他用地']]
          .map(function (b) { return '<div class="row"><span class="bar" style="background:' + b[0] + '"></span>' + b[1] + '</div>'; }).join('') +
          '<div style="margin-top:4px;color:#4a6080">分區圖來自新北市政府資料開放平臺（2026-02-26 版，政府資料開放授權條款第 1 版），僅供參考，以都市計畫書圖為準。</div>';
      }
      legendBody.innerHTML = h; legendDiv.style.display = h ? '' : 'none';
    }
    function apply(k) {
      var layers = k === 'newb' ? [L_.newb] : [L_[k]];
      var l = L_[k];
      if (!l) return;
      if (on[k]) l.addTo(map); else map.removeLayer(l);
      renderLegend();
    }
    bar.addEventListener('change', function (e) {
      var fl = e.target.getAttribute('data-fl');
      if (fl !== null) {
        FLOOR_ON[+fl] = e.target.checked;
        updateBizCounts(); drawBiz(); renderLegend();
        return;
      }
      if (e.target.name === 'bizcat') {
        // 選了業態時，關掉其他點狀圖層，避免顏色混在一起；商圈範圍等面狀圖層保留，使用者可以再自己勾回來
        if (e.target.value && !BIZ.cat) ['newb', 'oldb', 'l591', 'edu', 'pipe', 'fut', 'sch'].forEach(function (k) {
          if (on[k]) { on[k] = false; var cb = bar.querySelector('[data-k=' + k + ']'); if (cb) cb.checked = false; apply(k); }
        });
        BIZ.cat = e.target.value; BIZ.sub = D.biz.subs[BIZ.cat] ? D.biz.subs[BIZ.cat].map(function () { return true; }) : [];
        renderSubRow(); drawBiz(); renderLegend();
        return;
      }
      var sb = e.target.getAttribute('data-sub');
      if (sb !== null) { BIZ.sub[+sb] = e.target.checked; drawBiz(); renderLegend(); return; }
      var k = e.target.getAttribute('data-k'); if (!k) return;
      on[k] = e.target.checked;
      if (k === 'zone' && on[k]) loadZone(function () { if (on.zone) { zoneLayer.addTo(map); } renderLegend(); });
      else apply(k);
    });
    LAYERS.forEach(function (l) { if (l[2]) L_[l[0]].addTo(map); });
    L_.biz.addTo(map);
    renderLegend();
    var fin = buildFinder(map, D, L_.areas, opts);
    window.__map = { map: map, layers: L_, floors: FLOOR_ON, biz: BIZ, finder: fin, toggle: function (k, v) { var c = bar.querySelector('[data-k=' + k + ']'); c.checked = v; c.dispatchEvent(new Event('change', { bubbles: true })); } };
  }

  /* ---------------- 選址工具 ---------------- */
  function hav(lat1, lon1, lat2, lon2) {
    var p = Math.PI / 180, a = Math.pow(Math.sin((lat2 - lat1) * p / 2), 2) + Math.cos(lat1 * p) * Math.cos(lat2 * p) * Math.pow(Math.sin((lon2 - lon1) * p / 2), 2);
    return 2 * 6371000 * Math.asin(Math.sqrt(a));
  }
  function median(a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function pc(n, d) { if (n === null || n === undefined || !isFinite(n)) return '—'; var v = Math.round(Math.abs(n) * Math.pow(10, d || 1)) / Math.pow(10, d || 1); return (n > 0 && v > 0 ? '+' : (n < 0 && v > 0 ? '−' : '±')) + v.toFixed(d === undefined ? 1 : d) + '%'; }
  function centroid(ring) {
    var a = 0, cx = 0, cy = 0;
    for (var i = 0; i < ring.length - 1; i++) { var x0 = ring[i][0], y0 = ring[i][1], x1 = ring[i + 1][0], y1 = ring[i + 1][1], c = x0 * y1 - x1 * y0; a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c; }
    return [cx / (3 * a), cy / (3 * a)];
  }
  function row(k, v) { return '<div class="cp-row"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>'; }

  /* 點在多邊形內（射線法）；經度當 x、緯度當 y */
  function inRing(lat, lon, ring) { var c = false; for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) { var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1]; if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) c = !c; } return c; }
  function inGeom(lat, lon, g) { var polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; return polys.some(function (pl) { return inRing(lat, lon, pl[0]); }); }
  function buildFinder(map, D, areasLayer, opts) {
    opts = opts || {};
    var C = D.catchData, M = D.summary.overall, AGEL = C.meta.age_labels, CATS = C.meta.cats;
    var PUB = M.public_ratio_med;
    var state = { lat: null, lon: null, r: 500, demo: true, label: null };
    var circle = null, mark = null, findR = null;

    function analyze(lat, lon, R) {
      var o = { R: R };
      var cs = C.cells.filter(function (c) { return hav(lat, lon, c[0], c[1]) <= R; });
      function sum(i) { return cs.reduce(function (t, c) { return t + c[i]; }, 0); }
      o.pop = sum(5); o.hh = sum(10);
      o.pop105 = sum(3); o.pop108 = sum(4); o.pc105 = sum(6); o.pc108 = sum(7);
      o.hh105 = sum(8); o.hh108 = sum(9); o.hc105 = sum(11); o.hc108 = sum(12);
      o.age = []; o.age08 = [];
      for (var j = 0; j < 8; j++) { o.age.push(sum(13 + j)); o.age08.push(sum(21 + j)); }
      var vw = {}; cs.forEach(function (c) { vw[c[2]] = (vw[c[2]] || 0) + c[5]; });
      o.vill = Object.keys(vw).map(function (k) { return { v: C.villages[k], w: vw[k] }; }).filter(function (x) { return x.w > 0; }).sort(function (a, b) { return b.w - a.w; });
      var tw = o.vill.reduce(function (t, x) { return t + x.w; }, 0);
      function wavg(key) { var n = 0, d = 0; o.vill.forEach(function (x) { if (x.v[key] !== null) { n += x.v[key] * x.w; d += x.w; } }); return d ? n / d : null; }
      o.inc = { tw: tw, med112: wavg('med112'), mean112: wavg('mean112'), med105: wavg('med105'), mean105: wavg('mean105') };
      // 捷運
      var best = null;
      C.mrt.forEach(function (m) { var d = hav(lat, lon, m.lat, m.lon); if (!best || d < best.d) best = { m: m, d: d }; });
      o.mrt = best;
      var mm = best.m, last = mm.m.length - 1, ly = mm.m[last], same = mm.m.indexOf('2019-' + ly.slice(5));
      o.mrtLast = { month: ly, v: mm.v[last], v19: same >= 0 ? mm.v[same] : null };
      // 公車（同站不同站位依站名去重）
      var names = {}, routes = {}, nstop = 0;
      C.bus.stops.forEach(function (s) { if (hav(lat, lon, s[0], s[1]) <= R) { nstop++; names[s[2]] = 1; s[4].forEach(function (r) { routes[r] = 1; }); } });
      o.bus = { stops: nstop, names: Object.keys(names).length, routes: Object.keys(routes).length };
      // 店家
      var bz = CATS.map(function () { return [0, 0, 0]; });
      C.biz.forEach(function (p) { if (hav(lat, lon, p[0], p[1]) <= R) for (var i = 2; i < p.length; i += 4) { var t = bz[p[i]]; t[0] += p[i + 1]; t[1] += p[i + 2]; t[2] += p[i + 3]; } });
      o.biz = bz;
      // 店面行情
      var sv = C.sales.filter(function (x) { return hav(lat, lon, x[0], x[1]) <= R; }).map(function (x) { return x[2]; });
      var rv = C.rents.filter(function (x) { return hav(lat, lon, x[0], x[1]) <= R; }).map(function (x) { return x[2]; });
      o.sale = { n: sv.length, med: median(sv) }; o.rent = { n: rv.length, med: median(rv) };
      var sv2 = UP.sales.filter(function (x) { return hav(lat, lon, x[0], x[1]) <= R; }).map(function (x) { return x[2]; });
      var rv2 = UP.rents.filter(function (x) { return hav(lat, lon, x[0], x[1]) <= R; }).map(function (x) { return x[2]; });
      o.sale2 = { n: sv2.length, med: median(sv2) }; o.rent2 = { n: rv2.length, med: median(rv2) };
      var ls = [], lr = [];
      D.l591.forEach(function (x) { if (hav(lat, lon, x.lat, x.lon) <= R && x.u) (x.t === 'sale' ? ls : lr).push(x.u); });
      o.l591s = { n: ls.length, med: median(ls) };
      o.l591r = { n: lr.length, med: median(lr) !== null ? median(lr) * (1 - PUB / 100) : null, raw: median(lr) };
      // 未來住戶
      var py = {}, ph = 0, pn = 0, pf = 0;
      D.pipe.forEach(function (p) { if (hav(lat, lon, p.lat, p.lon) <= R) { pn++; ph += p.hh || 0; var y = p.y || '不明'; py[y] = (py[y] || 0) + (p.hh || 0); if (p.gp === 'road' || p.gp === 'none') pf++; } });
      o.pipe = { n: pn, hh: ph, byYear: py, fuzzy: pf };
      return o;
    }

    var AGECOL = ['#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e3a8a'];
    function tag(n) { if (n === null || n === undefined || !isFinite(n)) return ''; var r = Math.round(n * 10) / 10; return '<span class="tag ' + (r > 0 ? 'up' : (r < 0 ? 'dn' : 'fl')) + '">' + pc(n) + '</span>'; }
    function rowT(k, v, t) { return '<div class="cp-row"><span class="k">' + k + '</span><span class="v">' + (t || '') + '<span>' + v + '</span></span></div>'; }
    function card(title, big, body) { return '<div class="cp-card"><h4><span>' + title + '</span><span class="big">' + big + '</span></h4>' + body + '</div>'; }
    function where(lat, lon) {
      var a = null, v = null;
      areasLayer.eachLayer(function (l) { var id = l.feature.properties.id; if (!a && /^LK/.test(id) && inGeom(lat, lon, l.feature.geometry)) a = D.summary.rows[id] ? D.summary.rows[id].name : id; });
      D.villGeo.features.forEach(function (f) { if (!v && inGeom(lat, lon, f.geometry)) v = f.properties.village; });
      return { area: a, vill: v };
    }

    function render(o, w) {
      var h = '', A = o.age.reduce(function (t, x) { return t + x; }, 0), A8 = o.age08.reduce(function (t, x) { return t + x; }, 0);
      h += '<div class="cp-ctx">' + (state.label || (state.demo ? '示範位置' : '你點選的位置')) + '：<b>' + (w.area ? esc(areaLabel(w.area)) : '商圈範圍外') + '</b>' + (w.vill ? '・' + esc(w.vill) : '') + '<br>分析半徑 <b>' + fmt(o.R) + ' 公尺</b></div>';
      // 1 住戶
      var b = '';
      if (!o.pop) { b = '<div class="cp-note">這個範圍內沒有住戶資料。</div>'; }
      else {
        b += rowT('戶數（2025 年底）', fmt(o.hh) + ' 戶');
        b += rowT('人口比 2016 年底', '', o.pop105 ? tag((o.pc105 / o.pop105 - 1) * 100) : '—') + rowT('人口比 2019 年底', '', o.pop108 ? tag((o.pc108 / o.pop108 - 1) * 100) : '—');
        b += rowT('戶數比 2016 年底', '', o.hh105 ? tag((o.hc105 / o.hh105 - 1) * 100) : '—') + rowT('戶數比 2019 年底', '', o.hh108 ? tag((o.hc108 / o.hh108 - 1) * 100) : '—');
        var cv105 = o.pc105 / o.pop * 100, cv108 = o.pc108 / o.pop * 100;
        if (cv105 < 99.5 || cv108 < 99.5) b += '<div class="cp-note">增減只比較兩期都有資料的統計區：2016 年底比較涵蓋現有人口的 ' + fmt(cv105) + '%，2019 年底涵蓋 ' + fmt(cv108) + '%。</div>';
        b += '<div style="margin:6px 0 2px;font-weight:600">年齡結構（2025 年底，括號為 2019 年底占比）</div>';
        var mx = Math.max.apply(null, o.age.map(function (x) { return x / A; }));
        o.age.forEach(function (x, i) {
          var wd = A ? x / A * 100 : 0;
          b += '<div class="cp-bar"><span>' + (i === 7 ? '70 歲以上' : AGEL[i] + ' 歲') + '</span><span class="bg"><span class="fg" style="display:block;--c:' + AGECOL[i] + ';width:' + (mx ? wd / (mx * 100) * 100 : 0).toFixed(1) + '%"></span></span><span class="v">' + wd.toFixed(1) + '%' + (A8 ? '（' + (o.age08[i] / A8 * 100).toFixed(0) + '%）' : '') + '</span></div>';
        });
      }
      h += card('1 住戶・人口（2025 年底）', o.pop ? fmt(o.pop) + ' 人' : '—', b);
      // 2 所得
      function man(v) { return v === null ? '—' : fmt(v / 10, 1) + ' 萬元'; }
      b = '';
      if (!o.inc.tw) b = '<div class="cp-note">這個範圍內沒有住戶資料，無法加權。</div>';
      else {
        b += rowT('112 年度平均數', man(o.inc.mean112));
        b += rowT('中位數比 105 年度', '', o.inc.med105 ? tag((o.inc.med112 / o.inc.med105 - 1) * 100) : '—') + rowT('平均數比 105 年度', '', o.inc.mean105 ? tag((o.inc.mean112 / o.inc.mean105 - 1) * 100) : '—');
        b += '<div class="cp-note">涵蓋 ' + o.vill.slice(0, 4).map(function (x) { return esc(x.v.n) + ' ' + Math.round(x.w / o.inc.tw * 100) + '%'; }).join('、') + (o.vill.length > 4 ? ' 等 ' + o.vill.length + ' 里' : '') + '。依人口加權，每個納稅單位，單位為萬元。</div>';
      }
      h += card('2 所得・112 年度中位數', o.inc.tw ? man(o.inc.med112) : '—', b);
      // 3 人流
      var m = o.mrt.m;
      b = rowT('直線距離', fmt(o.mrt.d) + ' 公尺');
      b += rowT('日均運量（' + o.mrtLast.month + '）', fmt(o.mrtLast.v) + ' 人次') + rowT('比 2019 年同月', '', o.mrtLast.v19 ? tag((o.mrtLast.v / o.mrtLast.v19 - 1) * 100) : '—');
      var vs = m.v, mn = Math.min.apply(null, vs), mxv = Math.max.apply(null, vs), W = 300, Hh = 36;
      var pts = vs.map(function (v, i) { return (i / (vs.length - 1) * W).toFixed(1) + ',' + (Hh - 3 - (v - mn) / ((mxv - mn) || 1) * (Hh - 6)).toFixed(1); }).join(' ');
      b += '<svg viewBox="0 0 ' + W + ' ' + Hh + '" width="100%" height="' + Hh + '" preserveAspectRatio="none" role="img" aria-label="捷運日均運量走勢"><polyline fill="none" stroke="#2563eb" stroke-width="1.5" points="' + pts + '"/></svg>';
      b += '<div class="cp-note">走勢為 ' + m.m[0] + ' 至 ' + o.mrtLast.month + ' 逐月日均運量。</div>';
      b += rowT('公車站（依站名去重）', fmt(o.bus.names) + ' 站') + rowT('經過的路線', fmt(o.bus.routes) + ' 條');
      h += card('3 人流替代指標・最近捷運站', m.code + ' ' + esc(m.n) + '站', b);
      // 4 店家
      var tt = [0, 0, 0], rows4 = '';
      o.biz.forEach(function (x, i) { tt[0] += x[0]; tt[1] += x[1]; tt[2] += x[2]; rows4 += '<tr><td>' + (CATS[i] === '其他' ? '辦公與其他' : CATS[i]) + '</td><td>' + fmt(x[0]) + '</td><td>' + fmt(x[1]) + '</td><td>' + fmt(x[2]) + '</td></tr>'; });
      b = '<div style="overflow-x:auto"><table class="cp-t"><thead><tr><th>類別</th><th>營業中</th><th>2021～2025 新設</th><th>關閉</th></tr></thead><tbody>' + rows4 +
        '<tr><td><b>合計</b></td><td><b>' + fmt(tt[0]) + '</b></td><td><b>' + fmt(tt[1]) + '</b></td><td><b>' + fmt(tt[2]) + '</b></td></tr></tbody></table></div><div class="cp-note">依登記地址統計，家數不等於實際開店數。「辦公與其他」多是登記在住家或辦公室的公司，不一定開在店面。</div>';
      h += card('4 店家・營業中', fmt(tt[0]) + ' 家', b);
      // 5 行情
      function few(n) { return n < 5 ? '，樣本少' : ''; }
      b = rowT('一樓成交中位數', o.sale.n ? fmt(o.sale.med, 1) + ' 萬／坪（' + o.sale.n + ' 筆' + few(o.sale.n) + '）' : '–（0 筆）');
      b += rowT('一樓租金中位數', o.rent.n ? fmt(o.rent.med) + ' 元／坪／月（' + o.rent.n + ' 筆' + few(o.rent.n) + '）' : '–（0 筆）');
      b += rowT('二到四樓成交中位數', o.sale2.n ? fmt(o.sale2.med, 1) + ' 萬／坪（' + o.sale2.n + ' 筆' + few(o.sale2.n) + '）' : '–（0 筆）');
      b += rowT('二到四樓租金中位數', o.rent2.n ? fmt(o.rent2.med) + ' 元／坪／月（' + o.rent2.n + ' 筆' + few(o.rent2.n) + '）' : '–（0 筆）');
      b += '<div class="cp-note">成交、租金中位數都是 2023 年以來；二到四樓指登記為辦公或商業用途的 2～4 樓，不含 5 樓以上。</div>';
      b += rowT('591 一樓出售掛牌', o.l591s.n ? fmt(o.l591s.med, 1) + ' 萬／坪（' + o.l591s.n + ' 筆' + few(o.l591s.n) + '）' : '無掛牌');
      b += rowT('591 一樓出租掛牌', o.l591r.n ? fmt(o.l591r.med) + ' 元／坪／月（' + o.l591r.n + ' 筆' + few(o.l591r.n) + '）' : '無掛牌');
      b += '<div class="cp-note">591 的出租坪數是使用坪數，已用一樓出售物件的公設比中位數 ' + fmt(PUB) + '% 換算成含公設口徑（原始開價中位數' + (o.l591r.raw ? ' ' + fmt(o.l591r.raw) + ' 元' : '無') + '），才能跟實價登錄的租金比。成交與租金座標取自大樓，有些只對到路段。</div>';
      h += card('5 店面行情・一樓成交中位數', o.sale.n ? fmt(o.sale.med, 1) + ' 萬／坪' : '無成交', b);
      // 6 未來住戶
      b = '';
      if (!o.pipe.n) b = '<div class="cp-note">範圍內沒有還沒完工的建案。</div>';
      else {
        b += rowT('未完工建案', o.pipe.n + ' 案');
        Object.keys(o.pipe.byYear).sort().forEach(function (y) { b += rowT('預計 ' + y + ' 年完工', o.pipe.byYear[y] ? fmt(o.pipe.byYear[y]) + ' 戶' : '戶數不明'); });
        b += '<div class="cp-note">預計完工年是用建照年加 4 年推的，不是建商公告。' + (o.pipe.fuzzy ? '其中 ' + o.pipe.fuzzy + ' 案只對到路名，位置不準。' : '') + '</div>';
      }
      h += card('6 未來住戶・未完工', fmt(o.pipe.hh) + ' 戶', b);
      document.getElementById('catchPanel').innerHTML = h;
      if (opts.onResult) opts.onResult({ o: o, w: w, state: state, bizTotal: tt[0] });
    }

    function update() {
      if (state.lat === null) return;
      if (circle) map.removeLayer(circle);
      if (mark) map.removeLayer(mark);
      if (!findR) findR = L.svg({ pane: 'pFind' });
      circle = L.circle([state.lat, state.lon], { pane: 'pFind', renderer: findR, radius: state.r, color: '#9a3412', weight: 3, dashArray: '7 5', fillColor: '#f59e0b', fillOpacity: 0.14, interactive: false }).addTo(map);
      mark = L.circleMarker([state.lat, state.lon], { pane: 'pFind', renderer: findR, radius: 7, color: '#fff', weight: 2.5, fillColor: '#9a3412', fillOpacity: 1, interactive: false }).addTo(map);
      var cl = document.getElementById('centerLabel');
      if (cl) cl.textContent = state.demo ? '示範位置（中段商圈），點地圖換位置' : '中心：' + state.lat.toFixed(5) + ', ' + state.lon.toFixed(5) + '（點地圖或在彈出視窗按「以這裡為中心分析」換位置）';
      Array.prototype.forEach.call(document.querySelectorAll('#radiusBar button'), function (b) { b.classList.toggle('on', +b.getAttribute('data-r') === state.r); });
      render(analyze(state.lat, state.lon, state.r), where(state.lat, state.lon));
      if (opts.onChange) opts.onChange(state);
    }
    function setCenter(lat, lon, demo, label) { state.lat = lat; state.lon = lon; state.demo = !!demo; state.label = label || null; update(); }
    function setRadius(r) { state.r = r; update(); }
    window.__finder = { set: function (la, lo) { setCenter(la, lo, false); }, radius: function (r) { state.r = r; update(); }, state: state };

    map.on('click', function (e) { setCenter(e.latlng.lat, e.latlng.lng, false); });
    map.on('popupopen', function (e) {
      var b = e.popup.getElement().querySelector('.pick-btn');
      if (b) b.addEventListener('click', function () { setCenter(parseFloat(b.getAttribute('data-lat')), parseFloat(b.getAttribute('data-lon')), false); map.closePopup(); });
    });
    document.getElementById('radiusBar').addEventListener('click', function (e) {
      var r = e.target.getAttribute && e.target.getAttribute('data-r'); if (!r) return; state.r = +r; update();
    });
    if (opts.initial && opts.initial.r) state.r = opts.initial.r;
    // 預設中心：中段商圈（LK02）多邊形的中心
    var c = null;
    areasLayer.eachLayer(function (l) { if (l.feature.properties.id === 'LK02') { var ring = l.feature.geometry.coordinates[0]; var cc = centroid(ring); c = [cc[1], cc[0]]; } });
    if (!c) c = [25.0785, 121.3745];
    if (opts.initial && opts.initial.lat !== undefined) setCenter(opts.initial.lat, opts.initial.lon, false);
    else if (!opts.noDemo) setCenter(c[0], c[1], true);
    else { Array.prototype.forEach.call(document.querySelectorAll('#radiusBar button'), function (b) { b.classList.toggle('on', +b.getAttribute('data-r') === state.r); }); }
    return { set: setCenter, radius: setRadius, state: state, where: where, inLinkou: function (lat, lon) { return D.villGeo.features.some(function (f) { return inGeom(lat, lon, f.geometry); }); } };
  }

  /* ---------------- 全螢幕地圖頁（map.html）：搜尋、圖層面板、定位、底部抽屜 ---------------- */
  var SRCH = null, ADDR = null;
  function normQ(q) {
    q = String(q || '').replace(/[\uFF10-\uFF19]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/\s+/g, '').replace(/臺/g, '台');
    return q.replace(/(\d)段/g, function (m, d) { return '〇一二三四五六七八九'.charAt(+d) + '段'; });
  }
  function lookup(q) {
    var n = normQ(q), out = [];
    if (!n || !SRCH) return out;
    var m = n.match(/^(.*?[^\d\-])(\d+)(?:-\d+)?號?$/), st = m ? m[1] : n, no = m ? +m[2] : null;
    if (no !== null && ADDR) {
      SRCH.streets.forEach(function (s) {
        if (s.n.indexOf(st) < 0 || !ADDR.a[s.n]) return;
        var arr = ADDR.a[s.n], best = null, ex = null;
        arr.forEach(function (a) { var d = Math.abs(a[0] - no); if (a[0] === no) ex = a; if (!best || d < best[1]) best = [a, d]; });
        var a = ex || best[0];
        out.push({ t: '門牌', n: s.n + ' ' + (ex ? no + ' 號' : '附近（最近的門牌 ' + a[0] + ' 號）'), lat: ADDR.b0[0] + a[1] / 1e5, lon: ADDR.b0[1] + a[2] / 1e5, w: ex ? 0 : 1, z: 17 });
      });
      out.sort(function (a, b) { return a.w - b.w; });
      out = out.slice(0, 4);
    }
    var rank = function (nm) { var j = nm.replace(/\s/g, '').indexOf(st); return j < 0 ? 99 : j; };
    var pool = SRCH.places.concat(SRCH.streets).filter(function (p) { return rank(p.n) < 99 || (st.length >= 2 && p.n.replace(/商圈|生活圈|站|（.*）/g, '').indexOf(st.replace(/商圈|生活圈|站/g, '')) >= 0); });
    pool.sort(function (a, b) { return rank(a.n) - rank(b.n) || a.n.length - b.n.length; });
    pool.slice(0, 8).forEach(function (p) { out.push({ t: p.t, n: p.n, lat: p.lat, lon: p.lon, z: p.t === '商圈' ? 15 : (p.t === '路' ? 16 : 16) }); });
    return out.slice(0, 8);
  }

  function bootMap(D) {
    var qs = new URLSearchParams(location.search), side = document.getElementById('mpSide'), sum = document.getElementById('mpSum');
    var lat = parseFloat(qs.get('lat')), lon = parseFloat(qs.get('lon')), r = parseInt(qs.get('r'), 10);
    var init = isFinite(lat) && isFinite(lon) && lat > 24.9 && lat < 25.3 && lon > 121.1 && lon < 121.6 ? { lat: lat, lon: lon, r: [300, 500, 1000].indexOf(r) >= 0 ? r : 500 } : null;
    var mq = window.matchMedia('(max-width: 899px)'), sheet = 'hide', peekH = 124;

    /* 抽屜：hide 收在畫面外、peek 露出標題列、full 展開到 85% 高 */
    function ty(st) { var h = side.offsetHeight; return st === 'full' ? 0 : st === 'peek' ? Math.max(0, h - peekH) : h + 8; }
    function setSheet(st, instant) {
      sheet = st;
      if (!mq.matches) { side.style.transform = ''; side.removeAttribute('data-sheet'); return; }
      side.setAttribute('data-sheet', st);
      side.style.transition = instant ? 'none' : '';
      side.style.transform = 'translateY(' + ty(st) + 'px)';
    }
    function pulse() { sum.classList.remove('pulse'); void sum.offsetWidth; sum.classList.add('pulse'); }
    mq.addEventListener('change', function () { setSheet(sheet === 'hide' && !finderState().lat ? 'hide' : (sheet === 'hide' ? 'peek' : sheet), true); });
    window.addEventListener('resize', function () { setSheet(sheet, true); });
    function finderState() { return fin ? fin.state : {}; }

    var dragY0 = null, dragT0 = 0, dragMoved = false, dragBase = 0, lastY = 0, lastT = 0, vel = 0;
    function onDown(e) {
      if (!mq.matches) return;
      dragY0 = e.clientY; dragBase = ty(sheet); dragMoved = false; lastY = e.clientY; lastT = e.timeStamp; vel = 0;
      side.style.transition = 'none';
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* 舊瀏覽器沒有也沒關係 */ }
    }
    function onMove(e) {
      if (dragY0 === null) return;
      var dy = e.clientY - dragY0;
      if (Math.abs(dy) > 4) dragMoved = true;
      var dt = e.timeStamp - lastT; if (dt > 0) vel = (e.clientY - lastY) / dt; lastY = e.clientY; lastT = e.timeStamp;
      var y = Math.min(ty('hide'), Math.max(0, dragBase + dy));
      side.style.transform = 'translateY(' + y + 'px)';
    }
    function onUp(e) {
      if (dragY0 === null) return;
      var dy = e.clientY - dragY0; dragY0 = null;
      if (!dragMoved) { setSheet(sheet === 'full' ? 'peek' : 'full'); return; }   /* 點一下：展開或收回 */
      var y = dragBase + dy, h = side.offsetHeight, st;
      if (Math.abs(vel) > 0.5) st = vel < 0 ? 'full' : (sheet === 'full' ? 'peek' : 'hide');
      else { var cand = ['full', 'peek']; st = Math.abs(y - ty('full')) < Math.abs(y - ty('peek')) ? 'full' : 'peek'; if (y > ty('peek') + h * 0.12) st = 'peek'; }
      setSheet(st === 'hide' ? 'peek' : st);   /* 已經有結果就不整個藏掉，最少露出標題列 */
    }
    ['mpGrip', 'mpSum'].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
    });

    function onResult(x) {
      var o = x.o, w = x.w, st = x.state, sale = o.sale.n ? fmt(o.sale.med, 1) + ' 萬／坪' : '無成交', rent = o.rent.n ? fmt(o.rent.med) + ' 元／坪' : '無租賃';
      sum.innerHTML = '<div class="s-t"><b>' + esc(st.label || (w.area ? areaLabel(w.area) : '商圈範圍外')) + '</b>' + (w.vill && !st.label ? '・' + esc(w.vill) : '') + '<span class="s-r">半徑 ' + fmt(o.R) + ' 公尺</span></div>' +
        '<div class="s-k"><span><i>人口</i><b>' + (o.pop ? fmt(o.pop) : '—') + '</b></span><span><i>營業中店家</i><b>' + fmt(x.bizTotal) + '</b></span><span><i>一樓成交中位數</i><b>' + sale + '</b></span></div>';
      var tp = document.getElementById('mpTip'); if (tp) tp.classList.add('gone');
      if (mq.matches && sheet === 'hide') setSheet('peek');
      pulse();
    }
    function onChange(st) {
      var u = '?lat=' + st.lat.toFixed(5) + '&lon=' + st.lon.toFixed(5) + '&r=' + st.r;
      try { history.replaceState(null, '', u); } catch (e) { /* 分享站或本機檔案開啟時可能不能改網址 */ }
    }
    buildMap(D, { wheel: true, zoomPos: 'topright', legendPos: mq.matches ? 'topright' : 'bottomright', noDemo: true, initial: init, onResult: onResult, onChange: onChange });
    var fin = window.__map.finder, map = window.__map.map;
    if (init) map.setView([init.lat, init.lon], 16);
    setSheet('hide', true);
    if (init && mq.matches) setSheet('peek', true);

    function go(lat, lon, z, label) {
      fin.set(lat, lon, false, label);
      /* 把整個分析圈放進畫面：上方留給搜尋列，手機下方留給抽屜 */
      map.fitBounds(L.latLng(lat, lon).toBounds(fin.state.r * 2.2), { paddingTopLeft: [12, 120], paddingBottomRight: [12, mq.matches ? 170 : 12], maxZoom: z || 17 });
      if (mq.matches && sheet === 'full') setSheet('peek');
    }
    function toast(t) { var el = document.getElementById('mpToast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('on'); }, 3600); }

    /* 搜尋 */
    var qi = document.getElementById('mpQ'), hits = document.getElementById('mpHits'), cur = [];
    function loadIdx(needAddr) {
      var ps = [];
      if (!SRCH) ps.push(jget('search.json').then(function (j) { SRCH = j; }));
      if (needAddr && !ADDR) ps.push(jget('addr.json').then(function (j) { ADDR = j; }));
      return Promise.all(ps);
    }
    function showHits() {
      var q = qi.value; if (!q.trim()) { hits.innerHTML = ''; hits.hidden = true; return; }
      loadIdx(/\d/.test(q)).then(function () {
        if (qi.value !== q) return;
        cur = lookup(q);
        hits.innerHTML = cur.length ? cur.map(function (h, i) { return '<li role="option" data-i="' + i + '"><span class="h-t">' + esc(h.t) + '</span>' + esc(h.n) + '</li>'; }).join('') : '<li class="none">找不到。可以輸入路名、路名加門牌（例：仁愛路二段 502）、商圈、里、捷運站或國小。</li>';
        hits.hidden = false;
      });
    }
    function pick(i) {
      var h = cur[i]; if (!h) return;
      hits.hidden = true; qi.value = h.n; qi.blur();
      go(h.lat, h.lon, h.z, h.n);
    }
    qi.addEventListener('input', showHits);
    qi.addEventListener('focus', function () { loadIdx(false); if (qi.value) showHits(); });
    qi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (hits.hidden || !cur.length) { showHits(); return; } pick(0); } if (e.key === 'Escape') hits.hidden = true; });
    hits.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) pick(+li.getAttribute('data-i')); });
    document.getElementById('mpQclr').addEventListener('click', function () { qi.value = ''; hits.hidden = true; qi.focus(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.mp-search')) hits.hidden = true; });

    /* 圖層面板 */
    var lp = document.getElementById('mpLayerPanel'), lb = document.getElementById('mpLayers');
    function layerPanel(open) { lp.hidden = !open; lb.classList.toggle('on', open); lb.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open && mq.matches && sheet === 'full') setSheet('peek'); }
    lb.addEventListener('click', function () { layerPanel(lp.hidden); });
    document.getElementById('mpLayersX').addEventListener('click', function () { layerPanel(false); });
    map.on('click', function () { if (mq.matches) layerPanel(false); });

    /* 我的位置 */
    document.getElementById('mpLoc').addEventListener('click', function () {
      if (!navigator.geolocation) { toast('這個瀏覽器不能定位。'); return; }
      toast('定位中…');
      navigator.geolocation.getCurrentPosition(function (p) {
        var la = p.coords.latitude, lo = p.coords.longitude;
        if (!fin.inLinkou(la, lo)) { toast('你的位置在林口範圍外，地圖沒有移動。'); return; }
        go(la, lo, 16, '我的位置');
      }, function (er) { toast(er && er.code === 1 ? '沒有取得定位權限，請在瀏覽器設定允許。' : '定位失敗，請稍後再試。'); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
    });
    window.__mp = { setSheet: setSheet, sheet: function () { return sheet; }, lookup: lookup, go: go, fin: fin };
  }

  /* ---------------- 頁首商圈示意圖 ---------------- */
  /* 六個主要商圈上色、其他灰色虛線，加捷運 A8、A9；商圈頁（data-view="area"）把當頁商圈加深 */
  var HERO_NAME = { LK03: '後段', LK01: '前段', LK02: '中段', LK06: '南勢', LK07: '舊街', LK05: '麗園東勢' };
  var heroBox = null, heroK = null;
  function heroCur(k) {
    heroK = k;
    if (!heroBox) return;
    Array.prototype.forEach.call(heroBox.querySelectorAll('[data-a]'), function (el) {
      var on = el.getAttribute('data-a') === k;
      if (el.tagName.toLowerCase() === 'text') { el.classList.toggle('hm-lcur', on); el.classList.toggle('hm-ldim', !on); }
      else if (!el.classList.contains('hm-o')) { el.classList.toggle('hm-cur', on); el.classList.toggle('hm-dim', !on); }
    });
  }
  function heroMap(box) {
    var isArea = document.body.getAttribute('data-view') === 'area';
    Promise.all([jget('areas_geo.json'), jget('search.json')]).then(function (res) {
      var fs = res[0].features, pl = res[1].places;
      function rings(g) { return g.type === 'Polygon' ? [g.coordinates] : g.coordinates; }
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      fs.forEach(function (ft) {
        var id = ft.properties.id;
        if (!HERO_NAME[id] && id !== 'LK04') return;
        rings(ft.geometry).forEach(function (poly) { poly.forEach(function (ring) { ring.forEach(function (c) {
          x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]);
        }); }); });
      });
      var st = pl.filter(function (p) { return p.t === '捷運' && /A8|A9/.test(p.n); });
      st.forEach(function (p) { y0 = Math.min(y0, p.lat); });
      var kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), W = 600, pad = 18;
      var sc = (W - 2 * pad) / ((x1 - x0) * kx), H = Math.round((y1 - y0) * sc + 2 * pad);
      function P(lon, lat) { return [pad + (lon - x0) * kx * sc, pad + (y1 - lat) * sc]; }
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="林口主要商圈示意圖">';
      fs.slice().sort(function (a, b) { return (HERO_NAME[a.properties.id] ? 1 : 0) - (HERO_NAME[b.properties.id] ? 1 : 0); }).forEach(function (ft) {
        var id = ft.properties.id, d = '', main = !!HERO_NAME[id];
        rings(ft.geometry).forEach(function (poly) { poly.forEach(function (ring) {
          ring.forEach(function (c, i) { var p = P(c[0], c[1]); d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); });
          d += 'Z';
        }); });
        s += '<path class="hm-a' + (main ? '' : ' hm-o') + '" data-a="' + id + '" d="' + d + '"' + (main ? ' style="--c:' + COLORS[id] + '"' : '') + '/>';
      });
      st.forEach(function (p) {
        var q = P(p.lon, p.lat);
        s += '<g class="hm-st"><circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="4.5"/><text x="' + (q[0] + 9).toFixed(1) + '" y="' + (q[1] + 4).toFixed(1) + '">捷運' + esc(p.n.replace(/站.*/, '')) + '</text></g>';
      });
      pl.filter(function (p) { return p.t === '商圈' && HERO_NAME[p.k]; }).forEach(function (p) {
        var q = P(p.lon, p.lat);
        s += '<text class="hm-l" data-a="' + p.k + '" x="' + q[0].toFixed(1) + '" y="' + q[1].toFixed(1) + '" text-anchor="middle">' + HERO_NAME[p.k] + '</text>';
      });
      box.innerHTML = s + '</svg><div class="hm-cap">' + (isArea ? '林口主要商圈，深色是這一頁的商圈' : '林口六個主要商圈與機場捷運站') + '</div>';
      heroBox = box;
      if (isArea && heroK) heroCur(heroK);
    }).catch(function (e) { console.error('hero map', e); });
  }

  /* ---------------- 深入：空店率、路段價格、未來建設（deep.json，105_build_deep_page.py） ---------------- */
  function buildOcc(O, OF) {
    var colOf = function (id) { return id === 'LK0B' ? MIDC.E : (id === 'LK02' ? MIDC.W : COL[id]); };
    var it = O.areas.map(function (a) {
      return { name: a.name, col: colOf(a.id), v: Math.round(a.pct),
        tip: a.name + '：' + fmt(a.n) + ' 個門牌。2016 年後完工 ' + fmt(a.new_pct) + '%（' + a.new_n + ' 個），2015 年前完工 ' + fmt(a.old_pct) + '%（' + a.old_n + ' 個）' };
    });
    document.getElementById('occ6').innerHTML = supBars(it, 100, '%');
    if (OF) buildOccCurve(OF); else console.error('缺 deep/occupancy_fix.json');
  }
  /* 圖 9：完工批次曲線。12-01 起用搬家修正後的版本：實線是 mid，淡色帶是 low 到 high；分母不到 20 個門牌的點（plot_ok 為否）不畫 */
  function buildOccCurve(OF) {
    var cc = ['#cdb08c', '#8a6440', '#5f4126'], series = [], names = [], R1 = function (p) { return Math.round(p * 100); };
    function vals(g, v) { return g[v].map(function (p) { return p.plot_ok && p.pct !== null ? p.pct * 100 : null; }); }
    OF.groups.forEach(function (g, i) {
      var lo = vals(g, 'fix_low'), mid = vals(g, 'fix_mid'), hi = vals(g, 'fix_high');
      names.push(g.name);
      series.push({ name: g.name + '下界', type: 'line', data: lo, stack: g.id, symbol: 'none', lineStyle: { opacity: 0 }, silent: true, tooltip: { show: false } });
      series.push({ name: g.name + '範圍', type: 'line', data: hi.map(function (v, j) { return v === null || lo[j] === null ? null : v - lo[j]; }), stack: g.id, symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: cc[i], opacity: 0.2 }, silent: true, tooltip: { show: false } });
      var s = { name: g.name, type: 'line', data: mid, symbol: 'circle', symbolSize: 6, lineStyle: { width: 2.5, color: cc[i] }, itemStyle: { color: cc[i] },
        endLabel: { show: true, formatter: function (p) { return fmt(Math.round(p.value)) + '%'; }, color: cc[i], fontSize: 11, fontWeight: 600, distance: 6 } };
      if (i === 0) s.markLine = { silent: true, symbol: 'none', lineStyle: { color: BASE, type: 'dashed', width: 1 }, label: { formatter: '八成', color: MUTED, fontSize: 11, position: 'insideStartTop' }, data: [{ yAxis: 80 }] };
      series.push(s);
    });
    mk('occ7', {
      tooltip: tip('%', null, { formatter: function (ps) {
        var j = ps[0].dataIndex, h = '<div style="font-size:11px;color:' + MUTED + ';margin-bottom:6px">完工後第 ' + OF.years[j] + ' 年</div>';
        OF.groups.forEach(function (g, i) {
          var m = g.fix_mid[j]; if (!m.plot_ok || m.pct === null) return;
          h += '<div style="display:flex;align-items:center;gap:14px;line-height:20px"><span style="display:flex;align-items:center"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + cc[i] + ';margin-right:7px"></i>' + g.name + '</span><b style="margin-left:auto;font-variant-numeric:tabular-nums">' + R1(m.pct) + '%（' + R1(g.fix_low[j].pct) + '% 到 ' + R1(g.fix_high[j].pct) + '%）</b></div>';
        });
        return h;
      } }),
      legend: Object.assign({ data: names }, LEG), grid: { left: 40, right: 44, top: 40, bottom: 26 },
      xAxis: xAx({ data: OF.years.map(String), boundaryGap: false, axisLabel: { color: MUTED, fontSize: 11, formatter: function (v) { return '第 ' + v + ' 年'; } } }),
      yAxis: yAx({ min: 0, max: 100, interval: 20, axisLabel: { color: MUTED, fontSize: 11, formatter: '{value}%' } }),
      series: series
    }, 300);
  }
  function buildRoadPrice(R, only, mode0) {   /* only：商圈單頁只畫一個商圈，長條比例照樣用全部商圈 */
    var mode = mode0 || '2016後完工';
    function yr(y) { return y[0] === y[1] ? String(y[0]) : y[0] + '～' + y[1]; }
    function draw() {
      var mx = 1;
      R.areas.forEach(function (a) { a.rows[mode].forEach(function (r) { mx = Math.max(mx, r.m); }); });
      var list = only ? R.areas.filter(function (a) { return a.id === only; }) : R.areas;
      document.getElementById('roadPrice').innerHTML = '<div class="rh-wrap">' + list.map(function (a) {
        var c = COL[a.id], s = a.all[mode], lv = a.lvl[mode] || {}, rows = a.rows[mode];
        var h = '<div class="rhc"><div class="rhc-h"><span class="chip" style="background:' + c + '"></span>' + esc(a.name) + '</div>' +
          '<div class="rhc-k">整個商圈每坪 ' + fmt(s[0]) + ' 萬（' + fmt(s[1]) + ' 筆）</div>';
        if (rows.length) h += '<div class="rp">' + rows.map(function (r) {
          return '<div class="rp-r"><span class="rp-n">' + esc(r.r) + '</span><span class="rp-b"><i style="width:' + (r.m / mx * 100).toFixed(1) + '%;background:' + c + '"></i></span><b>' + fmt(r.m) + ' 萬</b>' +
            '<span class="rp-s">' + r.n + ' 筆，' + yr(r.y) + ' 年</span></div>';
        }).join('') + '</div>';
        else h += '<div class="rhc-z">沒有一條路有 ' + R.min_n + ' 筆以上成交。</div>';
        h += '<div class="rhc-k">依道路等級</div><div class="rp-lv">' + ['主要道路', '其他道路', '巷內'].map(function (k) {
          var v = lv[k]; return '<span>' + k + '<b>' + (v && v[0] !== null ? fmt(v[0]) + ' 萬' : '–') + '</b><small>' + (v ? fmt(v[1]) : 0) + ' 筆</small></span>';
        }).join('') + '</div>';
        return h + '</div>';
      }).join('') + '</div>';
    }
    draw();
    if (!only) seg('roadPriceSwitch', function (v) { mode = v; draw(); });
  }
  var TIERC = ['#211d18', '#c2410c', '#2563eb', '#a8a29e'];   /* 已完成、施工中、已核定（含結果查不到）、提案 */
  var FUT_AREA = { LK01: '前段', LK02: '中段', LK03: '後段', LK05: '麗園東勢', LK06: '南勢', LK07: '舊街', LK09: 'AI 園區', LK04: '選手村' };
  var TIERN = ['已完成、已開幕', '施工中', '已核定，或已開標但結果查不到', '提案、研議中'];
  function futLayer(F) {
    var g = L.layerGroup();
    L.polyline(F.line, { color: TIERC[3], weight: 5, dashArray: '2 9', lineCap: 'round', opacity: 0.95 })
      .bindPopup('<b>林口輕軌（提案，還沒核定）</b><br>' + esc(F.line_note), { maxWidth: 280 }).addTo(g);
    F.pts.forEach(function (p) {
      var pop = !p.title && p.items.length === 1 ? '<b>' + esc(p.items[0].n) + '</b><br>' + esc(p.items[0].tier) + '：' + esc(p.items[0].t)
        : '<b>' + esc(p.title || p.items[0].n) + '</b><ul style="margin:4px 0 0;padding-left:16px">' + p.items.map(function (x) {
            return '<li>' + esc(x.n) + '<br><span style="color:#6f665a">' + esc(x.tier) + '：' + esc(x.t) + '</span></li>'; }).join('') + '</ul>';
      L.circleMarker([p.lat, p.lon], { radius: p.title ? 11 : 8, color: '#fff', weight: 2, fillColor: TIERC[p.best], fillOpacity: 0.95, bubblingMouseEvents: false })
        .bindPopup(pop, { maxWidth: 300 }).addTo(g);
    });
    return g;
  }
  function buildFuture(F, geo) {
    var fs = geo.features.filter(function (ft) { return FUT_AREA[ft.properties.id]; });
    function rings(g) { return g.type === 'Polygon' ? [g.coordinates] : g.coordinates; }
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    fs.forEach(function (ft) { rings(ft.geometry).forEach(function (poly) { poly[0].forEach(function (c) {
      x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); }); }); });
    var m = 0.002, pts = F.pts.filter(function (p) { return p.lon > x0 - m && p.lon < x1 + m && p.lat > y0 - m && p.lat < y1 + m; });
    pts.sort(function (a, b) { return a.best - b.best || b.lat - a.lat; });
    var kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), W = 640, pad = 16;
    var sc = (W - 2 * pad) / ((x1 - x0) * kx), H = Math.round((y1 - y0) * sc + 2 * pad);
    function P(lon, lat) { return [pad + (lon - x0) * kx * sc, pad + (y1 - lat) * sc]; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="林口未來建設位置示意圖">';
    fs.forEach(function (ft) {
      var id = ft.properties.id, d = '', main = COL[id] && id !== 'LK04';
      rings(ft.geometry).forEach(function (poly) { poly.forEach(function (ring) {
        ring.forEach(function (c, i) { var p = P(c[0], c[1]); d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }); d += 'Z'; }); });
      s += '<path class="mm-a" d="' + d + '" style="fill:' + (main ? COL[id] : '#a8a29e') + ';fill-opacity:' + (main ? .16 : .12) + '"/>';
    });
    /* 點太近就往右挪一格；商圈名稱壓到點就移到點上方 */
    var pos = [];
    pts.forEach(function (q) {
      var p = P(q.lon, q.lat);
      for (var k = 0; k < 3; k++) pos.forEach(function (o) { if (Math.abs(o[0] - p[0]) < 21 && Math.abs(o[1] - p[1]) < 21) p = [o[0] + 22, p[1]]; });
      pos.push(p);
    });
    fs.forEach(function (ft) {
      var r = rings(ft.geometry)[0][0], c = centroid(r), p = P(c[0], c[1]);
      var hit = function (y) { return pos.some(function (o) { return Math.abs(o[0] - p[0]) < 36 && Math.abs(o[1] - (y - 5)) < 19; }); };
      var dy = [0, -24, 24, -48, 48].filter(function (d) { return !hit(p[1] + d); })[0] || 0;
      p = [p[0], p[1] + dy];
      s += '<text class="mm-t" x="' + p[0].toFixed(1) + '" y="' + p[1].toFixed(1) + '" text-anchor="middle">' + esc(FUT_AREA[ft.properties.id]) + '</text>';
    });
    var ln = F.line.map(function (c, i) { var p = P(c[1], c[0]); return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    s += '<path d="' + ln + '" fill="none" stroke="' + TIERC[3] + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 8" opacity=".95"/>';
    pts.forEach(function (q, i) {
      var p = pos[i], c = TIERC[q.best];
      s += '<g class="fut-pt"><circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="10" fill="' + c + '" stroke="#fff" stroke-width="2"/>' +
        '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 4).toFixed(1) + '" text-anchor="middle">' + (i + 1) + '</text></g>';
    });
    s += '</svg>';
    var tn = ['已完成、已開幕', '施工中', '已核定，或已開標但結果查不到', '提案、研議中'];
    s += '<div class="mm-leg">' + tn.map(function (t, i) { return '<span><i class="fut-sw" style="background:' + TIERC[i] + '"></i>' + t + '</span>'; }).join('') +
      '<span><i class="fut-ln"></i>林口輕軌提案路線（文化二路段，示意）</span></div>';
    s += '<ol class="fut-list">' + pts.map(function (q) {
      var nm = q.title || q.items.map(function (x) { return x.n; }).join('；');
      return '<li><span class="fut-dot" style="background:' + TIERC[q.best] + '"></span>' + esc(nm) + '</li>';
    }).join('') + '</ol>';
    document.getElementById('futMap').innerHTML = s;
    var h = '<table class="dt fut-t"><thead><tr><th>名稱</th><th>在哪裡</th><th>時間</th><th>重點</th><th>來源</th></tr></thead><tbody>';
    F.table.forEach(function (g, gi) {
      h += '<tr class="fut-g"><td colspan="5"><span class="fut-dot" style="background:' + TIERC[gi] + '"></span>' + esc(g.g) + '</td></tr>';
      g.rows.forEach(function (r) {
        h += '<tr><td>' + esc(r.n) + '</td><td class="l">' + esc(r.w) + '</td><td class="l">' + esc(r.t) + '</td><td class="l">' + esc(r.k) + '</td><td class="l">' +
          r.src.map(function (x) { return '<a href="' + esc(x[1]) + '" target="_blank" rel="noopener">' + esc(x[0]) + '</a>'; }).join('、') + '</td></tr>';
      });
    });
    document.getElementById('futTable').innerHTML = h + '</tbody></table>';
  }

  /* ---------------- 12-01 補充：業態缺口、開店存活率、路段與轉手的數字（data/deep/*.json，P106_deep_extra.py 裁出） ----------------
     文字稿標 ★ 的數字都從 JSON 讀、在這裡四捨五入一次，頁面用 <span data-v="鍵"> 接。 */
  var R0 = function (x) { return Math.round(x); };
  function pr0(x) { return fmt(Math.round(x * 100)); }
  function svRec(S, dim, g) { var a = S.groups[dim] || []; for (var i = 0; i < a.length; i++) if (a[i].g === g) return a[i]; return null; }
  /* 上下界：[下界, 上界]（比例）；可觀察家數不到 min_n（s 是 null）回 null */
  function svRange(r, yr) {
    if (!r || r.a['s' + yr] === null || r.b['s' + yr] === null || r.a['s' + yr] === undefined) return null;
    return [r.b['s' + yr], r.a['s' + yr]];
  }
  function rngTxt(rg, sep) { var lo = pr0(rg[0]), hi = pr0(rg[1]); return lo === hi ? lo + '%' : lo + '%' + sep + hi + '%'; }
  /* 家數偏少（滿 yr 年可觀察 1～29 家，few.small）：只顯示、標「家數偏少」，不進任何結論。10～29 家給比例 pct＝[下界, 上界]，1～9 家給還在的家數 alive＝[下界, 上界] */
  function svFew(r, yr) { var f = r && r.few && r.few[String(yr)]; return f && f.small ? f : null; }
  function fewTxt(f, sep) {
    if (f.pct) return rngTxt(f.pct, sep);
    var a = f.alive[0], b = f.alive[1];
    return fmt(f.n) + ' 家裡 ' + (a === b ? fmt(a) : fmt(a) + ' 到 ' + fmt(b)) + ' 家還在';
  }
  var FEW_TAG = '<em class="sv-few">家數偏少</em>';
  function extraValues(X) {
    var o = {}, G = X.gaps, S = X.surv, OF = X.occ, RT = X.road, P = RT.pairs;
    var gm = function (e, lv, nm) {
      var r = G.lists.filter(function (x) { return x.entity === e && x.level === lv && (lv === 'group' ? x.group : x.sub) === nm; })[0];
      if (!r) { console.error('缺口缺資料：' + e + ' ' + nm); return { gap_main: 0, expected_main: 0, n: 0 }; }
      return r;
    };
    var miss = function (r) { return fmt(R0(-r.gap_main)); }, over = function (r) { return fmt(R0(r.gap_main)); };
    o.g_all = fmt(G.total.ALL6.per1000, 1); o.g_old = fmt(G.total.OLD.per1000, 1); o.g_oth = fmt(G.total.OTHER5.per1000, 1);
    var f3 = gm('LK03', 'group', '餐飲');
    o.g3_food_exp = fmt(R0(f3.expected_main)); o.g3_food_n = fmt(f3.n); o.g3_food = miss(f3); o.g3_ret = miss(gm('LK03', 'group', '零售'));
    o.g3_rest = miss(gm('LK03', 'sub', '餐廳')); o.g3_conv = miss(gm('LK03', 'sub', '便利商店與超市')); o.g3_bkf = miss(gm('LK03', 'sub', '早餐店'));
    o.g6_food = miss(gm('LK06', 'group', '餐飲')); o.g6_noodle = miss(gm('LK06', 'sub', '小吃麵店'));
    o.g5_agent = miss(gm('LK05', 'sub', '不動產仲介')); o.g5_beauty = miss(gm('LK05', 'group', '美容美髮')); o.g5_other = miss(gm('LK05', 'group', '其他生活服務')); o.g5_bev = miss(gm('LK05', 'sub', '飲料咖啡'));
    o.g1_tob = miss(gm('LK01', 'sub', '食品菸酒')); o.g2_car = miss(gm('LK02', 'sub', '汽機車美容維修'));
    o.g1_food = over(gm('LK01', 'group', '餐飲')); o.g1_bev = over(gm('LK01', 'sub', '飲料咖啡'));
    /* 開店存活率 */
    var ov = S.overall, mid = function (lo, hi, d) { return fmt(lo, d) + ' 到 ' + fmt(hi, d); };
    o.sv_n = fmt(ov.a.n);
    o.sv_1 = rngTxt([ov.b.s1, ov.a.s1], ' 到 '); o.sv_3 = rngTxt([ov.b.s3, ov.a.s3], ' 到 '); o.sv_5 = rngTxt([ov.b.s5, ov.a.s5], ' 到 ');
    o.sv_med = mid(ov.b.median, ov.a.median, 1);
    o.sv_3_lo = pr0(ov.b.s3); o.sv_3_hi = pr0(ov.a.s3);
    var rg = function (dim, g) { var r = svRange(svRec(S, dim, g), 3); if (!r) { console.error('存活率缺資料：' + g); return [0, 0]; } return r; };
    var txt = function (dim, g) { return rngTxt(rg(dim, g), ' 到 '); };
    o.sv_ret = txt('業態', '零售'); o.sv_food = txt('業態', '餐飲'); o.sv_beauty = txt('業態', '美容美髮'); o.sv_life = txt('業態', '其他生活服務');
    o.sv_nocode = fmt(S.meta.nocode_born_shop); o.sv_unknown = fmt(S.meta.unknown_born_shop);
    /* 檢定（a、b 兩版都要成立才寫進文字；不成立在主控台報錯） */
    var lrp = function (v, dim, t) { var r = S.logrank[v].filter(function (x) { return x.dim === dim && x.test === t; })[0]; return r ? (dim.indexOf('兩兩') > 0 ? r.p_bonferroni : r.p) : null; };
    var both = function (f) { return f('a') && f('b'); };
    if (!both(function (v) { return lrp(v, '業態兩兩', '美容美髮對餐飲') < 0.05; })) console.error('美容美髮對餐飲不再統計上站得住，標題與文字要改');
    ['美容美髮對零售', '零售對餐飲', '其他生活服務對餐飲', '其他生活服務對美容美髮', '其他生活服務對零售'].forEach(function (t) { if (!both(function (v) { return lrp(v, '業態兩兩', t) >= 0.05; })) console.error(t + ' 變成分得出，文字要改'); });
    var aP = S.logrank.a.concat(S.logrank.b).filter(function (x) { return x.dim === '商圈兩兩'; });
    if (aP.some(function (x) { return x.p_bonferroni < 0.05; })) console.error('商圈兩兩有分得出的，文字「兩兩比較都分不出高低」要改');
    /* 細類：3 年存活 95% 區間整段落在整體範圍以外才算明確（低：a 版區間上緣低於整體下界；高：b 版區間下緣高於整體上界） */
    var fine = S.groups['細類'].filter(function (r) { return svRange(r, 3); }).map(function (r) {
      var v = r.ci3_a && r.ci3_a[1] < ov.b.s3 ? -1 : (r.ci3_b && r.ci3_b[0] > ov.a.s3 ? 1 : 0); return { r: r, v: v, name: r.g.split('／')[1].replace(/（.*）/, '') };
    });
    var lowF = fine.filter(function (x) { return x.v < 0; }), highF = fine.filter(function (x) { return x.v > 0; }), restF = fine.filter(function (x) { return x.v === 0; });
    if (lowF.length !== 1 || highF.length) console.error('細類明確高低的家數變了（低 ' + lowF.length + '、高 ' + highF.length + '），文字要改');
    o.sv_low_name = lowF.length ? lowF[0].name : ''; o.sv_low = lowF.length ? rngTxt(svRange(lowF[0].r, 3), ' 到 ') : '';
    var mid3 = function (x) { var q = svRange(x.r, 3); return q[0] + q[1]; };
    restF.sort(function (x, y) { return mid3(x) - mid3(y); });
    o.sv_rest_lo_name = restF[0].name; o.sv_rest_lo = rngTxt(svRange(restF[0].r, 3), ' 到 ');
    o.sv_rest_hi_name = restF[restF.length - 1].name; o.sv_rest_hi = rngTxt(svRange(restF[restF.length - 1].r, 3), ' 到 ');
    /* 商圈：照 3 年上下界中點排，最低的幾區進位後範圍相同就一起寫 */
    var ar = S.groups['商圈'].filter(function (r) { return svRange(r, 3); }).map(function (r) { var q = svRange(r, 3); return { g: r.g, t: rngTxt(q, ' 到 '), m: q[0] + q[1] }; }).sort(function (x, y) { return x.m - y.m; });
    var lows = ar.filter(function (x) { return x.t === ar[0].t; });
    o.sv_area_lo_name = lows.map(function (x) { return x.g; }).join('和'); o.sv_area_lo = ar[0].t;
    o.sv_area_hi_name = ar[ar.length - 1].g; o.sv_area_hi = ar[ar.length - 1].t;
    /* 店面開了沒：完工批次曲線（搬家修正後的 mid） */
    var gp = {}; OF.groups.forEach(function (g) { gp[g.id] = g; });
    var mp = function (id, n) { return pr0(gp[id].fix_mid[n - 1].pct); };
    o.oc_a1 = mp('2016-2018', 1); o.oc_a7 = mp('2016-2018', 7); o.oc_b5 = mp('2019-2021', 5); o.oc_c1 = mp('2022-2024', 1);
    o.oc_arr = fmt(OF.fix.arrival_rows); o.oc_dep = fmt(OF.fix.dep_ground_rows); o.oc_arr_other = fmt(OF.fix.arrival_kind['設立在別址']); o.oc_arr_none = fmt(OF.fix.arrival_kind['設立清冊查無']);
    /* 路段與轉手 */
    o.rd_n = fmt(RT.n_roads); o.rd_main = fmt(RT.n_main);
    o.rd_pm = fmt(R0(RT.price_all['主要道路'])); o.rd_po = fmt(R0(RT.price_all['其他道路'])); o.rd_pl = fmt(R0(RT.price_all['巷內']));
    o.rd_prem = fmt(R0(RT.ols.main_premium * 100)); o.rd_rec = fmt(R0((RT.ratio_six.sale_rec - 1) * 100));
    o.rd_ratio = fmt(RT.top_bottom.ratio, 1); o.rd_n33 = fmt(RT.top_bottom.n_roads);
    o.rd_top_name = RT.top_bottom.top.road; o.rd_top = fmt(R0(RT.top_bottom.top.sale_all_med_wan));
    o.rd_bot_name = RT.top_bottom.bottom.road; o.rd_bot = fmt(R0(RT.top_bottom.bottom.sale_all_med_wan));
    o.rd_dbl = fmt(R0(-RT.ols.per_doubling * 100));
    o.pr_pre_n = fmt(P.presale.n_pairs); o.pr_pre = fmt(P.presale.annual_med, 1); o.pr_res_n = fmt(P.resale.n_pairs); o.pr_res = fmt(P.resale.annual_med, 1);
    o.pr_main_n = fmt(P.main.n_pairs); o.pr_main = fmt(P.main.annual_med, 1); o.pr_lane_n = fmt(P.lane.n_pairs); o.pr_lane = fmt(P.lane.annual_med, 1);
    o.pr_main_mid = fmt(P.ta_tier.LK02['主要道路']); o.pr_mid = fmt(P.ta_all.LK02.annual_med, 1);
    o.pr_lane_ol = fmt(P.ta_tier.LK07['巷內'] + P.ta_tier.LK06['巷內']);
    o.pr_ol_lo = fmt(R0(P.ta_all.LK06.annual_med)); o.pr_ol_hi = fmt(R0(P.ta_all.LK07.annual_med));
    return o;
  }
  function fillValues(o) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-v]'), function (el) {
      var k = el.getAttribute('data-v');
      if (o[k] === undefined) { console.error('頁面數字缺：' + k); return; }
      el.textContent = o[k];
    });
  }
  /* 表 1：站得住、而且少 3 家以上的缺口（依商圈分組；group 一列加底下的細類） */
  function buildGaps(G) {
    var order = ['LK03', 'LK06', 'LK05', 'LK01', 'LK02'], miss = function (x) { return R0(-x.gap_main); }, ab = function (x) { return Math.round(Math.abs(x)); };
    var h = '<thead><tr><th>商圈</th><th class="l">業態或細類</th><th>實際家數</th><th>照人口應有</th><th>少幾家</th></tr></thead><tbody>', allOld = true;
    order.forEach(function (e) {
      var L = G.lists.filter(function (x) { return x.entity === e && x.gap_main < 0 && miss(x) >= 3; });
      var byGap = function (a, b) { return Math.abs(b.gap_main) - Math.abs(a.gap_main); };
      var groups = L.filter(function (x) { return x.level === 'group'; }), subs = L.filter(function (x) { return x.level === 'sub'; }), units = [];
      L.forEach(function (x) {
        if (x.level === 'group') units.push({ top: x, kids: subs.filter(function (k) { return k.group === x.group; }).sort(byGap) });
        else if (!groups.some(function (g) { return g.group === x.group; })) units.push({ top: x, kids: [] });
      });
      units.sort(function (a, b) { return byGap(a.top, b.top); });
      var seq = []; units.forEach(function (u) { seq.push([u.top, false]); u.kids.forEach(function (k) { seq.push([k, true]); }); });
      seq.forEach(function (p, i) {
        var x = p[0], inner = p[1], isG = x.level === 'group', nm = isG ? x.group : x.sub;
        var a = Math.min(ab(x.gap_lo), ab(x.gap_hi)), b = Math.max(ab(x.gap_lo), ab(x.gap_hi)), rg = a !== b ? '（' + fmt(a) + '～' + fmt(b) + '）' : '';
        if (!x.ok_with_old) allOld = false;
        h += '<tr' + (isG ? ' class="zr"' : '') + '><td>' + (i === 0 ? '<span class="chip" style="background:' + COL[e] + '"></span><b>' + esc(G.areas[e]) + '</b>' : '') + '</td><td class="l' + (inner ? ' in' : '') + '">' + (inner ? '其中' : '') + esc(nm) + '</td><td>' + fmt(x.n) + '</td><td>' + fmt(R0(x.expected_main)) + '</td><td>' + fmt(miss(x)) + rg + '</td></tr>';
      });
    });
    document.getElementById('tblGaps').innerHTML = h + '</tbody>';
    if (!allOld) console.error('表內有缺口放進林口舊街後不成立，文字稿「全部仍然成立」要改');
  }
  /* 圖 4：行號開店後還在營業的比例；圖 5：各業態與細類開店 3 年後還在的比例 */
  var SV_ROWS = [['業態', '餐飲', '餐飲'], ['業態', '零售', '零售'], ['業態', '美容美髮', '美容美髮'], ['業態', '其他生活服務', '其他生活服務'], ['業態', '補習與教育', '補習與教育'], ['業態', '仲介與金融', '仲介與金融'],
    ['細類', '餐飲／餐館（餐廳、小吃、早餐、便當）', '餐館（餐廳、小吃、早餐、便當）'], ['細類', '餐飲／飲料咖啡', '飲料咖啡'], ['細類', '餐飲／其他餐飲（外燴、攤販等）', '其他餐飲（外燴、攤販等）'],
    ['細類', '零售／便利商店與超市', '便利商店與超市'], ['細類', '零售／食品菸酒', '食品菸酒'], ['細類', '零售／服飾', '服飾'], ['細類', '零售／家電家具與家用品', '家電家具與家用品'], ['細類', '零售／藥妝', '藥妝'], ['細類', '零售／文具書籍運動玩具', '文具書籍運動玩具'],
    ['細類', '美容美髮／美髮理髮', '美髮理髮'], ['細類', '美容美髮／美容美體美甲', '美容（美容美體、美甲美睫）'],
    ['細類', '其他生活服務／汽機車美容維修', '汽機車美容維修'], ['細類', '其他生活服務／洗衣', '洗衣'], ['細類', '其他生活服務／寵物', '寵物'], ['細類', '其他生活服務／夾娃娃機與娛樂', '夾娃娃機與娛樂'], ['細類', '其他生活服務／修理', '修理']];
  function buildSurvival(S) {
    var narrow = window.innerWidth < 700, gy = S.meta.grid_years, lo = S.curve.b.map(function (v) { return v * 100; }), hi = S.curve.a.map(function (v) { return v * 100; });
    document.getElementById('svCapAxis').textContent = fmt(gy[gy.length - 1]);
    mk('svCurve', { tooltip: { trigger: 'axis', confine: true, backgroundColor: '#fffdf8', borderWidth: 0, textStyle: { color: INK, fontSize: 12, fontFamily: FONT }, formatter: function (ps) { var i = ps[0].dataIndex; return '開店後第 ' + gy[i] + ' 年<br>還在營業：' + fmt(Math.round(lo[i])) + '% 到 ' + fmt(Math.round(hi[i])) + '%'; } },
      grid: { left: 44, right: 24, top: 20, bottom: 30 },
      xAxis: xAx({ data: gy, boundaryGap: false, axisLabel: { color: MUTED, fontSize: 11, interval: function (i) { return gy[i] % 1 === 0; }, formatter: function (v) { return '第 ' + v + ' 年'; } } }),
      yAxis: yAx({ min: 0, max: 100, interval: 20, axisLabel: { color: MUTED, fontSize: 11, formatter: '{value}%' } }),
      series: [{ name: '下界', type: 'line', data: lo, stack: 'sv', symbol: 'none', lineStyle: { color: '#8a6440', width: 1.5, type: 'dashed' } },
        { name: '帶', type: 'line', data: hi.map(function (v, i) { return v - lo[i]; }), stack: 'sv', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: '#b08b63', opacity: 0.22 }, silent: true, tooltip: { show: false } },
        { name: '上界', type: 'line', data: hi, symbol: 'circle', symbolSize: 5, lineStyle: { color: '#5f4126', width: 2.5 }, itemStyle: { color: '#5f4126' } }] }, narrow ? 260 : 300);
    document.getElementById('svBars').innerHTML = svBarsHtml(S);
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
  function svBarsHtml(S) {
    var h = '', ov = [S.overall.b.s3, S.overall.a.s3];
    var sep = false;
    SV_ROWS.forEach(function (d) {
      var r = svRec(S, d[0], d[1]), rg = svRange(r, 3), f = rg ? null : svFew(r, 3);
      if (!rg && !f) { if (r && r.n3) console.error('存活率缺資料：' + d[1]); return; }   /* 滿 3 年 0 家不列 */
      var first = d[0] === '細類' && !sep; if (first) sep = true;
      h += '<div class="sv-r' + (first ? ' sv-sep' : '') + (f ? ' sv-small' : '') + '"><span class="sv-n">' + esc(d[2]) + (f ? FEW_TAG : '') + '</span>';
      if (rg) h += svTrack(r, rg, ov) + '<b>' + rngTxt(rg, '～') + '</b><span class="sv-s">（' + r.n3 + ' 家）</span>';
      else if (f.pct) h += svTrackFew(f.pct, ov) + '<b>' + rngTxt(f.pct, '～') + '</b><span class="sv-s">（' + f.n + ' 家）</span>';
      else h += '<span class="sv-ct">' + fewTxt(f) + '</span><b></b><span class="sv-s"></span>';   /* 不到 10 家：文字已含家數 */
      h += '</div>';
    });
    return '<div class="sv-ax"><span></span><span class="sv-t sv-axis"><em style="left:0">0</em><em style="left:50%">50%</em><em style="left:100%">100%</em></span></div>' + h + '<p class="sv-fewnote">' + FEW_NOTE + '</p>';
  }
  var FEW_NOTE = '標「家數偏少」的組別滿 3 年不到 30 家，數字只供參考，換幾家店結果就會差很多；有些業態在這一帶本來就開不了幾家。';
  function loadExtra() {
    var one = function (n) { return jget('deep/' + n + '.json').catch(function (e) { console.error('缺 deep/' + n + '.json', e); return null; }); };
    return Promise.all(['gaps', 'survival', 'occupancy_fix', 'road_tier', 'tax_class'].map(one)).then(function (a) { return { gaps: a[0], surv: a[1], occ: a[2], road: a[3], tf: a[4] }; });
  }
  function buildExtra(X) {
    if (!X.gaps || !X.surv || !X.occ || !X.road) return;
    fillValues(extraValues(X));
    buildGaps(X.gaps);
    buildSurvival(X.surv);
    buildTradeFine(X.tf);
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
  /* 稅籍細類（deep/tax_class.json，rezoning-shop/scripts/P_page_T2.py 產出）：林口區全區 2019 起開店的行號，稅籍狀態認定歇業；沒檔就不顯示 */
  function buildTradeFine(T) {
    var p = document.getElementById('tfP'), nt = document.getElementById('tfNote');
    if (!p || !nt) return;
    if (!T || !T.classes) { p.hidden = true; nt.hidden = true; return; }
    var r1 = function (lo, hi) { return rngTxt([lo / 100, hi / 100], ' 到 '); }, x1 = function (r) { return fmt(Math.round(r * 10) / 10, 1) + ' 倍'; };
    var A = T.all, C = T.classes;
    if (C.some(function (r) { return r.verdict !== '分不出'; })) console.error('林口區細類有分得出的，文字「都沒有明確高於或低於」要改');
    var nn = C.map(function (r) { return r.n_obs3; });
    var h = '細類另用財政部稅籍資料看林口區全區：2019 年以後開店的行號，用稅籍狀態認定歇業，開店 3 年後還在的是 ' + r1(A.s3_lo, A.s3_hi) + '（滿 3 年 ' + fmt(A.n_obs3) + ' 家）。' +
      '上面幾段是六個主要商圈、2014 年以後設立、用商業登記認定歇業的行號，跟這一段的範圍、年份和認定方式都不同，數字不能直接對照。' +
      '滿 3 年 30 家以上的細類有 ' + fmt(C.length) + ' 類：' + C.map(function (r) { return esc(r.c) + ' ' + r1(r.s3_lo, r.s3_hi); }).join('、') + '。每一類單獨跟全區比，都沒有明確高於或低於。' +
      '這跟上面業態、細類比得出差距並不衝突：這裡每類只有 ' + fmt(Math.min.apply(null, nn)) + ' 到 ' + fmt(Math.max.apply(null, nn)) + ' 家，誤差範圍寬。';
    h += newTxt(T.new, A, x1);
    h += '更多細類見<a href="/tw/rezoning-shop/#trade">重劃區店面比較的「哪種店撐得久」</a>。';
    p.innerHTML = h; p.hidden = false;
    tfTable(T, r1);
    var S3 = T.sample_tax;
    nt.innerHTML = '六個主要商圈那批行號若用稅籍狀態認定歇業，開店 3 年後還在的是 ' + r1(S3.s3_lo, S3.s3_hi) + '，比主數字低一些，差在有些店稅籍已歇業、商業登記還沒註銷，以及一部分關店查不到日期只能給範圍。' +
      '細類一段的近三年是 2023 年 11 月到 2026 年 10 月，前三年是 2020 年 11 月到 2023 年 10 月，開店日用稅籍設立日。' + NEW_NOTE;
    nt.hidden = false;
    var alt = document.getElementById('sv3Alt');
    if (alt) alt.textContent = '這是本頁開店存活的主數字。下面細類一段另看林口區全區 2019 年以後開的行號、用財政部稅籍狀態認定歇業，3 年後還在的是 ' + r1(A.s3_lo, A.s3_hi) + '；同一批六個商圈的行號若用稅籍狀態認定歇業，是 ' + r1(S3.s3_lo, S3.s3_hi) + '（見本節說明）。';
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
  /* ---------------- 啟動 ---------------- */
  var VIEW = (document.body && document.body.getAttribute('data-view')) || 'report';
  window.LK = { jget: jget, fmt: fmt, esc: esc, sgn: sgn, COLORS: COLORS, FONT: FONT, INK: INK, MUTED: MUTED, multiples: multiples, heatTable: heatTable, buildRoads: buildRoads, buildYieldUp: buildYieldUp, yieldTbl: yieldTbl, attachResize: attachResize, areaStyle: areaStyle, inGeom: inGeom, FLOOR_ONE: FLOOR_ONE,
    setUP: function (u) { UP = u; }, heroCur: heroCur, supBars: supBars, buildRoadPrice: buildRoadPrice, futLayer: futLayer, TIERC: TIERC, TIERN: TIERN, centroid: centroid, tip: tip, xAx: xAx, loadExtra: loadExtra, svRec: svRec, svRange: svRange, rngTxt: rngTxt, svFew: svFew, fewTxt: fewTxt, FEW_TAG: FEW_TAG, pr0: pr0, svBars: svBarsHtml, svTrack: svTrack, yAx: yAx, mk: mk, endDot: endDot, charts: charts };
  if (document.getElementById('lkHeroMap')) heroMap(document.getElementById('lkHeroMap'));
  if (VIEW === 'map') {
    Promise.all(['summary.json', 'areas_geo.json', 'villages_geo.json', 'buildings.json', 'listings591.json', 'edu.json', 'schools.json', 'pipeline.json', 'catch.json', 'bizmap.json', 'upper.json', 'deep.json'].map(jget))
      .then(function (a) {
        UP = a[10];
        bootMap({ summary: a[0], areas: a[1], villGeo: a[2], vill: a[2], bld: a[3], l591: a[4], edu: a[5], sch: a[6], pipe: a[7], catchData: a[8], biz: a[9], fut: a[11].fut });
      }).catch(function (e) { console.error('linkou map load', e); });
  } else if (VIEW === 'report') {
    Promise.all(['summary.json', 'charts.json', 'areas_geo.json', 'villages_geo.json', 'buildings.json', 'listings591.json', 'edu.json', 'schools.json', 'pipeline.json', 'catch.json', 'roads.json', 'bizmap.json', 'upper.json', 'mid.json', 'deep.json'].map(jget).concat([loadExtra()]))
      .then(function (a) {
        var S = a[0], C = a[1];
        UP = a[12]; CH = C; ROAD1 = a[10]; SUM1 = S;
        buildTables(S);
        buildCalc();
        buildMid(a[13]);
        buildCharts(C);
        buildSupply(C, a[10], a[12]);
        buildRoads(a[10], '1f');
        buildRoads(null, 'up', null, { cards: 'roadCardsUp', note: 'roadNoteUp' });
        buildOcc(a[14].occ, a[15].occ);
        buildExtra(a[15]);
        buildRoadPrice(a[14].road);
        buildFuture(a[14].fut, a[2]);
        seg('yieldSwitch', setYieldMode);
        buildMap({ catchData: a[9], villGeo: a[3], summary: S, areas: a[2], vill: a[3], bld: a[4], l591: a[5], edu: a[6], sch: a[7], pipe: a[8], biz: a[11], fut: a[14].fut });
      }).catch(function (e) { console.error('linkou load', e); });
  }
})();
