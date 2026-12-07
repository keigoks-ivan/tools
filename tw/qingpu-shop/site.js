/* 青埔店面頁「開店選址」（site.html）。數字全部讀 data/site/site.json（~/qingpu-shop/scripts/X_site_select.py 產生），這裡只組句子、圖與表格，不手打數字。 */
(function () {
  'use strict';
  function q(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n, d) { if (n === null || n === undefined || isNaN(n)) return '—'; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function pct(x) { return fmt(x, 1) + '%'; }
  function rng(lo, hi) { return lo === hi ? pct(lo) : pct(lo) + ' 到 ' + pct(hi); }
  function rng0(lo, hi) { var a = Math.round(lo), b = Math.round(hi); return a === b ? a + '%' : a + '%～' + b + '%'; }
  function orng(s) { return s && s.olo != null ? '可能範圍：' + fmt(s.olo, 0) + '% 到 ' + fmt(s.ohi, 0) + '%' : ''; }
  function ym(s) { var p = s.split('-'); return (+p[0]) + ' 年 ' + (+p[1]) + ' 月'; }
  function ymRange(a, b) { var p = a.split('-'), r = b.split('-'); return p[0] === r[0] ? (+p[0]) + ' 年 ' + (+p[1]) + (p[1] === r[1] ? '' : ' 到 ' + (+r[1])) + ' 月' : ym(a) + '到 ' + ym(b); }
  function ul(items) { return '<ul>' + items.filter(Boolean).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }
  function src(items) { return '<details class="ind-det st-src"><summary>資料來源與算法</summary><div class="fine">' + ul(items) + '</div></details>'; }
  function sm(t) { return t ? '<small>' + t + '</small>' : ''; }
  var VAGUE = '這一類是「其他」，裡面什麼店都有，不跟整體比';
  var VERD = { '明確高於整體': '明確偏高', '明確低於整體': '明確偏低', '分不出': '分不出', '籠統類，不解讀': '「其他」類，不比' };
  function vtxt(v) { return VERD[v] || '—'; }
  function vcls(v) { return v === '明確高於整體' || v === '明確低於整體' ? 'st-vd' : ''; }
  var FEW = 10;               // 商圈家數 1～9：倍數照給但標不穩
  var QP_FEW = 30;            // 青埔對照：不到 30 家標家數偏少，不到 10 家只寫家數
  var SAME = [8, 12];         // 每千人倍數 0.8～1.2（取到小數一位後比）寫「差不多」
  var SAME_NEW = [80, 120];   // 新開倍數 0.80～1.20（取到小數兩位後比）寫「差不多」
  var CLOSE_MIN = 20;         // 歇業比例：該類 2024-11 營業中至少 20 家，
  var CLOSE_FAR = [67, 150];  //   且比例是整體的 0.67 倍以下或 1.5 倍以上（取到小數兩位後比），摘要第四行才帶出
  var CLOSE_PCT_MIN = 10;     // 不到 10 家只寫家數，不寫百分比
  var SEVEN = ['QP01', 'QP02', 'QP03', 'QP06', 'QP04', 'QP05', 'QP07'];
  var COLORS = { QP01: '#1e40af', QP02: '#3b82f6', QP03: '#60a5fa', QP06: '#93b4f5', QP04: '#c2410c', QP05: '#fb923c', QP07: '#0d9488' };   // 同青埔頁 qingpu.js 的小區配色

  var S, M, ZN = {}, CL = {}, zone = 'ALL', cls = null, sortK = 'n', sortDir = -1, ovAll = false;

  function zName(z) { return z === 'ALL' ? ZN[z] : ZN[z] + '商圈'; }   // 頁面文字用：商圈名跟路名同名（春德路、青商路），一律加「商圈」
  function zPop(z) { return z === 'ALL' ? M.pop.qp : M.pop.zones[z]; }
  function per1000(n, z) { return n / zPop(z) * 1000; }
  function cnt(c, z) { return c.op[z].a; }
  function thinTxt(c) { return '這一類在青埔大多是公司（營業中 ' + fmt(c.op.ALL.a) + ' 家裡行號 ' + fmt(c.op.ALL.s) + ' 家），這一段只算得到行號，' + (c.op.ALL.s ? '所以不列。' : '沒有可算的樣本。'); }
  function ratio1(x) { return Math.round(x * 10); }       // 倍數取到小數一位的整數（避免浮點邊界）
  function xTxt(x) { return x < 0.05 ? '不到 0.1 倍' : fmt(x, 1) + ' 倍'; }
  function closeShare(cl) { return cl.n0 ? cl.closed / cl.n0 * 100 : null; }
  function closeFew(n) { return n >= CLOSE_PCT_MIN && n < QP_FEW; }
  function closeTxt(cl) {   // 30 家以上給百分比；10～29 家給百分比並標家數偏少；不到 10 家只寫幾家裡幾家；0 家歇業不印 0.0%
    if (!cl.closed) return fmt(cl.n0) + ' 家都' + (cl.still === cl.n0 ? '還在' : '沒有歇業');
    if (cl.n0 < CLOSE_PCT_MIN) return fmt(cl.n0) + ' 家裡 ' + fmt(cl.closed) + ' 家已歇業';
    return fmt(cl.closed) + ' 家已歇業（' + fmt(closeShare(cl), 1) + '%' + (closeFew(cl.n0) ? '，家數偏少' : '') + '）';
  }

  /* ---------- 搜尋 ----------
     1. 店種名或同義詞跟輸入完全相同：列這些店種，加上詞完全相同的提示。
     2. 沒有完全相同的：輸入等於提示詞，或輸入包含兩個字以上的提示詞，只列提示指到的店種與提示句（「不在這頁的店種裡」的提示不列店種）。
     3. 都沒有：部分相符。同義詞包含輸入（輸入至少兩個字），或輸入包含同義詞（同義詞至少兩個中文字、英文至少三個字母）。 */
  function norm(s) { s = String(s || ''); if (s.normalize) s = s.normalize('NFKC'); return s.toLowerCase().replace(/[\s　]/g, ''); }
  function longEnough(w) { return /^[\x00-\x7f]+$/.test(w) ? w.length >= 3 : w.length >= 2; }
  function search(raw) {
    var qs = norm(raw), out = [], seen = {}, notes = [];
    if (!qs) return { list: [], notes: [] };
    function push(c) { if (CL[c] && !seen[c]) { seen[c] = 1; out.push(CL[c]); } }
    S.classes.forEach(function (c) { if (norm(c.c) === qs || c.syn.some(function (w) { return norm(w) === qs; })) push(c.c); });
    var hx = M.hints.filter(function (h) { return h.terms.some(function (t) { return norm(t) === qs; }); });
    if (out.length) {
      out.sort(function (a, b) { return b.op.ALL.a - a.op.ALL.a; });
      hx.forEach(function (h) { notes.push(h.note); h.to.forEach(push); });
      return { list: out, notes: notes };
    }
    var hc = hx.length ? hx : M.hints.filter(function (h) { return h.terms.some(function (t) { var w = norm(t); return longEnough(w) && qs.indexOf(w) >= 0; }); });
    if (hc.length) { hc.forEach(function (h) { notes.push(h.note); h.to.forEach(push); }); return { list: out, notes: notes }; }
    S.classes.forEach(function (c) {
      var ws = [c.c].concat(c.syn).map(norm);
      if (ws.some(function (w) { return (qs.length >= 2 && w.indexOf(qs) >= 0) || (longEnough(w) && qs.indexOf(w) >= 0); })) push(c.c);
    });
    out.sort(function (a, b) { return b.op.ALL.a - a.op.ALL.a; });
    return { list: out, notes: notes };
  }
  function codeLine(c, k) { return c.codes.top.slice(0, k).map(function (t) { return t[0] + ' ' + fmt(t[1]) + ' 家'; }).join('、'); }
  function showSearch() {
    var v = q('stQ').value, r = search(v), box = q('stQRes'), hint = q('stQHint');
    if (!norm(v) || (cls && v === cls)) { box.hidden = true; hint.hidden = true; q('stQ').setAttribute('aria-expanded', 'false'); return; }
    box.innerHTML = r.list.slice(0, 8).map(function (c, i) {
      return '<button type="button" role="option" id="stOpt' + i + '" data-c="' + esc(c.c) + '"><span class="st-qr1"><b>' + esc(c.c) + '</b><small>' + esc(c.g) + '・青埔 ' + fmt(c.op.ALL.a) + ' 家</small></span>' +
        '<span class="st-qr2">' + esc(codeLine(c, 3) || '青埔目前沒有營業中的') + '</span></button>';
    }).join('');
    box.hidden = !r.list.length;
    q('stQ').setAttribute('aria-expanded', r.list.length ? 'true' : 'false');
    var msg = r.notes.map(esc).join('');
    if (!r.list.length && !r.notes.length) msg = '找不到「' + esc(v) + '」。試試換個說法，例如「餐廳」「零售」「美髮」，或打開下面的「全部店種」。';
    hint.innerHTML = msg; hint.hidden = !msg;
  }
  function pickClass(c) { cls = c; q('stQ').value = c; q('stQRes').hidden = true; q('stQHint').hidden = true; q('stQ').setAttribute('aria-expanded', 'false'); render(true); }
  function buildFind() {
    var inp = q('stQ'), box = q('stQRes');
    inp.addEventListener('input', showSearch);
    inp.addEventListener('focus', function () { if (cls && inp.value === cls) inp.select(); });
    inp.addEventListener('keydown', function (e) {
      var first = box.querySelector('button');
      if (e.key === 'ArrowDown' && first && !box.hidden) { e.preventDefault(); first.focus(); }
      else if (e.key === 'Enter' && first && !box.hidden) { e.preventDefault(); pickClass(first.getAttribute('data-c')); }
      else if (e.key === 'Escape') { box.hidden = true; inp.setAttribute('aria-expanded', 'false'); }
    });
    box.addEventListener('keydown', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); (b.nextElementSibling || b).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (b.previousElementSibling || inp).focus(); }
      else if (e.key === 'Escape') { box.hidden = true; inp.focus(); }
    });
    box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pickClass(b.getAttribute('data-c')); });
    q('stTop').innerHTML = '<span class="st-ql">青埔家數最多：</span>' + M.top.map(function (c) { return '<button type="button" data-c="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
    q('stTop').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pickClass(b.getAttribute('data-c')); });
    var groups = [];
    S.classes.forEach(function (c) { if (groups.indexOf(c.g) < 0) groups.push(c.g); });
    q('stAll').innerHTML = groups.map(function (g) {
      return '<div class="st-allg"><b>' + esc(g) + '</b>' + S.classes.filter(function (c) { return c.g === g; }).map(function (c) {
        return '<button type="button" data-c="' + esc(c.c) + '">' + esc(c.c) + '</button>';
      }).join('') + '</div>';
    }).join('');
    q('stAll').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pickClass(b.getAttribute('data-c')); });
  }

  /* ---------- 商圈：按鈕加小地圖（畫法同青埔頁頁首示意圖） ---------- */
  function stLabel(m) { return m.code + ' ' + m.n + (/站$/.test(m.n) ? '' : '站'); }
  function buildZone(geo) {
    q('stZone').innerHTML = M.zones.map(function (z) { return '<button type="button" data-z="' + z.id + '">' + esc(z.name) + '</button>'; }).join('');
    q('stZone').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; zone = b.getAttribute('data-z'); q('stMapMsg').hidden = true; render(true); });
    if (!geo) return;
    var fs = geo.features.filter(function (ft) { return COLORS[ft.properties.id]; });
    function rings(g) { return g.type === 'Polygon' ? [g.coordinates] : g.coordinates; }
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    fs.forEach(function (ft) { rings(ft.geometry).forEach(function (poly) { poly.forEach(function (ring) { ring.forEach(function (c) { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); }); }); }); });
    var kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), W = 600, pad = 14;
    var sc = (W - 2 * pad) / ((x1 - x0) * kx), H = Math.round((y1 - y0) * sc + 2 * pad);
    function P(lon, lat) { return [pad + (lon - x0) * kx * sc, pad + (y1 - lat) * sc]; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="青埔七個商圈，點商圈可以選">';
    fs.forEach(function (ft) {
      var id = ft.properties.id, d = '';
      rings(ft.geometry).forEach(function (poly) { poly.forEach(function (ring) { ring.forEach(function (c, i) { var p = P(c[0], c[1]); d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }); d += 'Z'; }); });
      s += '<path class="hm-a st-zp" data-a="' + id + '" d="' + d + '" style="--c:' + COLORS[id] + '"><title>' + esc(ZN[id]) + '</title></path>';
    });
    M.mrt.forEach(function (m) { var qq = P(m.lon, m.lat); s += '<g class="hm-st"><title>' + esc(stLabel(m)) + '</title><circle cx="' + qq[0].toFixed(1) + '" cy="' + qq[1].toFixed(1) + '" r="4.5"/><text x="' + (qq[0] + 9).toFixed(1) + '" y="' + (qq[1] + 4).toFixed(1) + '">' + esc(m.code) + '</text></g>'; });
    fs.forEach(function (ft) {   // 標籤放在外圈多邊形的形心，同青埔頁頁首示意圖
      var g = rings(ft.geometry)[0][0], a = 0, cx = 0, cy = 0;
      for (var i = 0; i < g.length - 1; i++) { var k = g[i][0] * g[i + 1][1] - g[i + 1][0] * g[i][1]; a += k; cx += (g[i][0] + g[i + 1][0]) * k; cy += (g[i][1] + g[i + 1][1]) * k; }
      var qq = P(cx / (3 * a), cy / (3 * a)), id = ft.properties.id;
      s += '<text class="hm-l" data-a="' + id + '" x="' + qq[0].toFixed(1) + '" y="' + (qq[1] + 4).toFixed(1) + '" text-anchor="middle">' + esc(ZN[id]) + '</text>';
    });
    q('stMap').innerHTML = s + '</svg>';
    q('stMap').addEventListener('click', function (e) {
      var p = e.target.closest('[data-a]'); if (!p) return;
      var id = p.getAttribute('data-a');
      if (COLORS[id]) { zone = id; q('stMapMsg').hidden = true; render(true); }
    });
  }
  function paintMap() {
    Array.prototype.forEach.call(q('stMap').querySelectorAll('[data-a]'), function (el) {
      var id = el.getAttribute('data-a'), on = id === zone, all = zone === 'ALL';
      if (!COLORS[id]) return;
      if (el.tagName.toLowerCase() === 'text') { el.classList.toggle('hm-lcur', on); el.classList.toggle('hm-ldim', !on && !all); }
      else { el.classList.toggle('hm-cur', on); el.classList.toggle('hm-dim', !on && !all); }
    });
  }

  function urlOf() { var p = new URLSearchParams(); p.set('z', zone); if (cls) p.set('c', cls); return '?' + p.toString(); }
  function setUrl(push) {
    try { if (push && location.search !== urlOf()) history.pushState({ z: zone, c: cls }, '', urlOf()); else history.replaceState({ z: zone, c: cls }, '', urlOf()); } catch (e) { /* 檔案開啟時不能改網址 */ }
  }

  /* ---------- 摘要卡（門檻見檔頭常數；每一句都由數字與判定組成） ---------- */
  function sumLines(c, z) {
    var T = S.overall.tc.s['3'], s3 = c.tc.s['3'], L = [], thin = c.shop_thin ? '這一類在青埔多數是公司，這個數字只代表行號' : '';
    // 1 撐多久（兩市行號，3 年）：主句一行，口徑放下面小字
    if (s3.lo == null) L.push(['b1', '新北加桃園（以下稱兩市）開滿 3 年的這種店行號只有 ' + fmt(s3.n) + ' 家，看不出撐多久', '—', ['只算行號、不含公司', thin].filter(Boolean).join('；')]);
    else {
      var vp = s3.v === '明確高於整體' ? '高於店面業態整體（' + rng0(T.lo, T.hi) + '）' : s3.v === '明確低於整體' ? '低於店面業態整體（' + rng0(T.lo, T.hi) + '）' :
        s3.v === '分不出' ? '跟店面業態整體分不出高低' : VAGUE;
      L.push(['b1', '新北加桃園（以下稱兩市）的這種店，開 3 年後約 ' + rng0(s3.lo, s3.hi) + ' 還在，' + vp, rng0(s3.lo, s3.hi),
        ['只算行號、不含公司，停業算還在', s3.v === '分不出' ? '分不出＝兩個範圍重疊，看不出差別' : '', thin].filter(Boolean).join('；')]);
    }
    // 2 租金
    var R = S.rent[z], nm = zName(z);
    if (!R.n) L.push(['b4', nm + '在 591 沒有一樓店面出租掛牌', '—']);
    else if (R.n < 5) L.push(['b4', nm + '一樓店面掛牌只有 ' + fmt(R.n) + ' 筆，不給開價', '—']);
    else L.push(['b4', nm + '一樓店面開價中間價位每坪每月 ' + fmt(R.med) + ' 元（591 的使用坪，開價未換算）', fmt(R.med) + ' 元']);
    // 3 同業家數
    var n = cnt(c, z);
    if (n === 0) L.push(['b2', nm + '沒有登記的' + c.c, '0 家']);
    else {
      var x = per1000(n, z) / c.tc.per1000, r = ratio1(x);
      var dp = r >= SAME[0] && r <= SAME[1] ? '密度跟兩市平均差不多（' + xTxt(x) + '）' : r > SAME[1] ? '密度比兩市平均高，是 ' + xTxt(x) : '密度比兩市平均低，是 ' + xTxt(x);
      L.push(['b2', nm + '有 ' + fmt(n) + ' 家，' + dp + (n < FEW ? '；家數少，倍數不穩' : ''), fmt(n) + ' 家']);
    }
    // 4 青埔新開（行號），歇業比例跟整體差很多時帶出
    var w = c.qp.new, t4, cl = c.qp.close, A = S.overall.qp.close, ex = '';
    if (cl.n0 >= CLOSE_MIN && A.n0) {
      var rr2 = Math.round(closeShare(cl) / closeShare(A) * 100);
      if (rr2 <= CLOSE_FAR[0] || rr2 >= CLOSE_FAR[1]) ex = '；' + ym(M.dates.snap0) + '營業中的 ' + fmt(cl.n0) + ' 家' + (cl.closed ? '裡 ' + fmt(cl.closed) + ' 家已歇業（' + fmt(closeShare(cl), 1) + '%' + (cl.n0 < QP_FEW ? '，家數偏少' : '') + '，青埔店面業態整體 ' + fmt(closeShare(A), 1) + '%）' : '都沒有歇業（青埔店面業態整體 ' + fmt(closeShare(A), 1) + '% 已歇業）');
    }
    if (c.shop_thin) t4 = ['這一類在青埔大多是公司，這裡的新開家數只算得到行號，所以不列', '—'];
    else if (!w) t4 = ['青埔沒有新開家數的資料', '—'];
    else if (w.n3 === 0 && w.np === 0) t4 = ['青埔近六年沒有新開的' + c.c + '行號', '0 家'];
    else if (w.np === 0) t4 = ['青埔近三年新開 ' + fmt(w.n3) + ' 家，前三年 0 家', fmt(w.n3) + ' 家'];
    else if (w.n3 === 0) t4 = ['青埔近三年沒有新開，前三年 ' + fmt(w.np) + ' 家', '0 家'];
    else {
      var rr = Math.round(w.r * 100);
      var np = rr >= SAME_NEW[0] && rr <= SAME_NEW[1] ? '跟前三年差不多' : rr > SAME_NEW[1] ? '比前三年多' : '比前三年少';
      t4 = ['青埔近三年新開 ' + fmt(w.n3) + ' 家，前三年 ' + fmt(w.np) + ' 家，' + np + (w.ok ? '' : '（兩期合計只有 ' + fmt(w.n3 + w.np) + ' 家）'), fmt(w.n3) + ' 家'];
    }
    L.push(['b3', t4[0] + ex, t4[1]]);
    // 5 固定
    L.push(['b7', '營收與人流這頁沒有直接資料，下面有交通設施與運量' + (c.profit ? '、毛利率標準' : '') + '的參考', '—']);
    return L;
  }
  function bSum(c) {
    q('stSum').innerHTML = '<div class="st-sumh">一眼看完</div>' + sumLines(c, zone).map(function (l) {
      return '<a class="st-sumr" href="#' + l[0] + '"><span class="st-sumt">' + esc(l[1]) + (l[3] ? '<small class="st-sums">' + esc(l[3]) + '</small>' : '') + '</span><b class="st-sumn">' + esc(l[2]) + '</b></a>';
    }).join('');
  }

  /* ---------- 圖的小工具（配色同青埔頁存活率橫條） ---------- */
  function pc(x) { return Math.max(0, Math.min(100, x)).toFixed(1) + '%'; }
  function track(o) {   // o: {all:[lo,hi], ci:[lo,hi], v:[lo,hi], faint:true}
    var h = '<span class="sv-t' + (o.faint ? ' sv-tf' : '') + '">';
    if (o.all) h += '<s class="sv-all" style="left:' + pc(o.all[0]) + ';width:' + pc(Math.max(0.4, o.all[1] - o.all[0])) + '"></s>';
    if (o.ci) h += '<u style="left:' + pc(o.ci[0]) + ';width:' + pc(o.ci[1] - o.ci[0]) + '"></u>';
    if (o.v) { var wd = Math.max(o.faint ? 4 : 1.2, o.v[1] - o.v[0]), l = Math.min((o.v[0] + o.v[1]) / 2 - wd / 2, 100 - wd); h += '<i style="left:' + pc(Math.max(0, l)) + ';width:' + pc(wd) + '"></i>'; }
    return h + '</span>';
  }
  function hbars(rows, unit, dec) {   // rows: [[label, value, note, cls]]
    var mx = Math.max.apply(null, rows.map(function (r) { return r[1] || 0; })) || 1;
    return '<div class="st-hb">' + rows.map(function (r) {
      return '<div class="st-hbr"><span class="st-hbl">' + r[0] + '</span><span class="st-hbt"><i class="' + (r[3] || '') + '" style="width:' + pc(r[1] / mx * 100) + '"></i></span><b>' + fmt(r[1], dec) + (unit || '') + (r[2] ? '<small>' + r[2] + '</small>' : '') + '</b></div>';
    }).join('') + '</div>';
  }
  function stack(parts, total, noN) {   // parts: [[label, n, cls, 0 家時不列圖例]]
    if (!total) return '';
    return '<div class="st-stk"><div class="st-stkb">' + parts.filter(function (p) { return p[1] > 0; }).map(function (p) {
      return '<i class="' + p[2] + '" style="width:' + pc(p[1] / total * 100) + '" title="' + esc(p[0]) + '"></i>';
    }).join('') + '</div><div class="st-stkl">' + parts.map(function (p) {
      return p[3] && !p[1] ? '' : '<span><i class="' + p[2] + '"></i>' + esc(p[0]) + (noN ? '' : ' ' + fmt(p[1])) + '</span>';
    }).join('') + '</div></div>';
  }

  /* ---------- 區塊 1：存活 ---------- */
  function tcCell(s) { return s.lo == null ? sm('只有 ' + fmt(s.n) + ' 家，不給比例') : rng(s.lo, s.hi) + sm(fmt(s.n) + ' 家') + sm(orng(s)); }
  function lkFewTxt(s) { return fmt(s.n) + ' 家裡 ' + (s.alo === s.ahi ? fmt(s.alo) : fmt(s.alo) + ' 到 ' + fmt(s.ahi)) + ' 家還在'; }
  function lkCell(c, s, x) {
    if (c.shop_thin) return '—';
    if (!s || !s.n) return '沒有開滿 ' + x + ' 年的店';
    if (s.n < 10) return lkFewTxt(s) + sm('家數偏少');
    return rng(s.lo, s.hi) + sm(fmt(s.n) + ' 家' + (s.n < QP_FEW ? '，家數偏少' : '')) + sm(orng(s));
  }
  function b1(c) {
    var T = S.overall.tc.s, s3 = c.tc.s['3'], lead;
    if (s3.lo == null) lead = '兩市 2019 年以後開的' + esc(c.c) + '行號，開滿 3 年的只有 ' + fmt(s3.n) + ' 家，不給比例。';
    else {
      lead = '兩市 2019 年以後開的' + esc(c.c) + '，只算行號、不含公司，停業算還在，開 3 年後還在的是 <b>' + rng(s3.lo, s3.hi) + '</b>；店面業態整體（所有店面型店種合計）是 ' + rng(T['3'].lo, T['3'].hi) + '。';
      if (s3.v === '明確高於整體') lead += '加上抽樣誤差後比較，明確偏高。';
      else if (s3.v === '明確低於整體') lead += '加上抽樣誤差後比較，明確偏低。';
      else if (s3.v === '分不出') lead += '加上抽樣誤差後比較，分不出高低。';
      else lead += VAGUE + '。';
    }
    if (c.shop_thin) lead += '這一類在青埔多數是公司，這個數字只代表行號。';
    q('b1Lead').innerHTML = lead;
    var ch = '<div class="sv-ax st-svr"><span></span><span class="sv-t sv-axis"><em style="left:0">0</em><em style="left:50%">50%</em><em style="left:100%">100%</em></span><span></span></div>', cap = [];
    ['1', '3', '5'].forEach(function (x) {
      var s = c.tc.s[x], t = T[x], l = c.qp.s[x];
      ch += '<div class="sv-r st-svr"><span class="sv-n">開店 ' + x + ' 年後</span>';
      if (s.lo == null) ch += '<span class="sv-ct">只有 ' + fmt(s.n) + ' 家，不給比例</span><b></b>';
      else ch += track({ all: [t.lo, t.hi], ci: [s.olo, s.ohi], v: [s.lo, s.hi] }) + '<b>' + rng0(s.lo, s.hi) + '</b>';
      ch += '</div><div class="sv-r st-svr sv-small"><span class="sv-n st-lkn">青埔對照' + (!c.shop_thin && l && l.n >= 10 && l.n < QP_FEW ? '<small>' + fmt(l.n) + ' 家，偏少</small>' : '') + '</span>';
      if (c.shop_thin) ch += '<span class="sv-ct">多為公司，不列</span><b></b>';
      else if (!l || !l.n) ch += '<span class="sv-ct">沒有開滿 ' + x + ' 年的店</span><b></b>';
      else if (l.n < 10) ch += '<span class="sv-ct">' + lkFewTxt(l) + '</span><b></b>';
      else ch += track({ all: [S.overall.qp.s[x].lo, S.overall.qp.s[x].hi], v: [l.lo, l.hi], faint: true }) + '<b>' + rng0(l.lo, l.hi) + '</b>';
      ch += '</div>';
      cap.push(x + ' 年後' + (s.lo == null ? '不給比例' : '還在 ' + rng(s.lo, s.hi)) + '（整體 ' + rng(t.lo, t.hi) + '）');
    });
    ch += '<p class="st-leg"><span><i class="st-k1"></i>這種店（兩市）</span><span><i class="st-k2"></i>可能範圍（加上抽樣誤差）</span><span><i class="st-k3"></i>店面業態整體</span><span><i class="st-k4"></i>青埔全區對照，不判定高低</span></p>';
    q('b1Chart').innerHTML = ch;
    var ag = { lt5: 0, n: 0 }; S.classes.forEach(function (k) { ag.lt5 += k.age.lt1 + k.age.y1_3 + k.age.y3_5; ag.n += k.age.lt1 + k.age.y1_3 + k.age.y3_5 + k.age.ge5 + k.age.na; });
    var QS = S.overall.qp.s;
    q('b1Cap').textContent = '兩市這種店：' + cap.join('，') + '。青埔對照：這頁各店種在青埔營業中的店家，開業不到 5 年的占 ' + fmt(ag.lt5 / ag.n * 100, 0) + '%；2019 年以後開的行號，開業日距今滿 1 年的有 ' + fmt(QS['1'].n) + ' 家、滿 3 年 ' + fmt(QS['3'].n) + ' 家、滿 5 年 ' + fmt(QS['5'].n) + ' 家。';
    var h = '<thead><tr><th>開店後</th><th>兩市還在的比例</th><th>跟兩市整體比<br>（含抽樣誤差）</th><th>兩市整體</th><th>青埔全區（對照）<br><small>不判定高低</small></th></tr></thead><tbody>', cards = '';
    ['1', '3', '5'].forEach(function (x) {
      var s = c.tc.s[x], v = s.lo == null ? '—' : vtxt(s.v), all = rng(T[x].lo, T[x].hi) + sm(orng(T[x])), lk = lkCell(c, c.qp.s[x], x);
      h += '<tr><td>' + x + ' 年</td><td>' + tcCell(s) + '</td><td class="' + vcls(s.v) + '">' + v + '</td><td>' + all + '</td><td>' + lk + '</td></tr>';
      cards += '<div class="st-yc"><div class="st-yh">開店 ' + x + ' 年後</div><dl><dt>兩市還在的比例</dt><dd>' + tcCell(s) + '</dd><dt>跟兩市整體比（含抽樣誤差）</dt><dd class="' + vcls(s.v) + '">' + v + '</dd><dt>兩市整體</dt><dd>' + all + '</dd><dt>青埔全區（對照，不判定高低）</dt><dd>' + lk + '</dd></dl></div>';
    });
    q('b1T').innerHTML = h + '</tbody>';
    q('b1Cards').innerHTML = cards;
    var L = S.overall.qp.s['3'];
    q('b1Note').innerHTML = ul([
      '高低是跟整體比，只代表還開著的比例，跟好壞無關。',
      c.shop_thin ? '青埔對照：' + thinTxt(c) : '',
      '主數字用兩市，因為青埔單一細類家數太少：青埔 2019 年以後開、開滿 3 年的店面業態行號一共只有 ' + fmt(L.n) + ' 家。',
      '青埔欄只當對照，不判定高低。不到 30 家標「家數偏少」，換幾家店結果就會差很多；不到 10 家直接寫幾家裡幾家還在。',
      '判定用的是可能範圍（加上抽樣誤差），比主範圍寬，所以主範圍沒有重疊也可能「分不出」。',
      '「我要開某種店」頁的存活率是青埔特區、2014 年起開的店，這裡是兩市、2019 年起開的店，算法與年份都不同。'
    ]);
    q('b1Src').innerHTML = src([
      '只算行號（不是公司的商號），不含公司。開店日用稅籍設立日，開店地址在兩市（青埔欄是在青埔特區，用青埔頁的特區範圍判定）。停業算還在，搬走照樣追蹤。',
      '主範圍：有些已關的店查不到關店日，判不出開滿幾年時還在不在。這些店全算還在是上限，全算關了是下限。',
      '可能範圍：家數少時比例本身會晃動，用 95% 信賴區間（統計上常用的誤差範圍）把這個晃動加到上下限外面。',
      '跟兩市整體比：兩個可能範圍不重疊，才算明確偏高或偏低。3 年另外換七種算法重算（新北、桃園分開算，排除只辦稅籍的店等），過半方向相同才算；1 年、5 年只看抽樣誤差。',
      '店面業態整體含 3C 通訊、五金、寵物用品、花店、汽機車買賣與零件、運動場館等專賣店。',
      '來源：財政部營業稅籍（營業中 ' + M.dates.operating + '、非營業中 ' + M.dates.nonoperating + '、停業 ' + M.dates.suspended + '）與 2023 年 5 月起五份營業中快照；經濟部商業、公司登記與歇業清冊（到 ' + ym(M.dates.registry_end + '-01') + '）。存活算到 ' + M.dates.surv_end + '。'
    ]);
  }

  /* ---------- 區塊 2：租金與試算 ---------- */
  function b4() {
    var r = S.rent[zone], nm = zName(zone), re = r.real || { n: 0 }, lead;
    if (!r.n) lead = esc(nm) + '在 591 沒有標出月租的一樓店面出租掛牌。';
    else if (r.n < 5) lead = esc(nm) + '在 591 標出月租的一樓店面出租掛牌只有 <b>' + fmt(r.n) + ' 筆</b>，筆數太少，不給開價。';
    else lead = '開價：' + ymRange(r.d0, r.d1) + '掛在 591 上的' + esc(nm) + '一樓店面，每坪月租中間價位 <b>' + fmt(r.med) + ' 元</b>，中間一半落在 ' + fmt(r.p25) + ' 到 ' + fmt(r.p75) + ' 元（' + fmt(r.n) + ' 筆）。';
    lead += re.med != null ? '成交：實價登錄 2016 年以後完工大樓的一樓店面租賃，' + ymRange(re.d0, re.d1) + '，中位數 ' + fmt(re.med) + ' 元（' + fmt(re.n) + ' 筆）。' : '實價登錄 2016 年以後完工大樓的一樓店面租賃成交只有 ' + fmt(re.n) + ' 筆，不到 10 筆，不給中位數。';
    if (r.n >= 5 && re.med != null) lead += '兩個數字的坪數口徑不同：591 開價的坪數是使用坪（591 頁面標示），實價登錄是登記面積、含公設，同一間店用使用坪算出的每坪租金會比較高。';
    if (r.n >= 5) lead += '青埔店面選址頁的租金是把開價乘上 ' + fmt(M.rent_conv.factor, 2) + ' 換算成含公設坪後的數字，所以比這裡低。';
    q('b4Lead').innerHTML = lead;
    var hasL = r.n >= 5, hasR = re.med != null;   // 成交中位數的門檻跟青埔頁一樣是 10 筆，產生器不到 10 筆給 null
    if (hasL || hasR) {
      var top = Math.max(hasL ? r.p75 : 0, hasR ? re.med : 0) * 1.3, step = top > 3000 ? 1000 : 500, mx = Math.ceil(top / step) * step;
      var X = function (v) { return (v / mx * 100).toFixed(1) + '%'; };
      var t = '<div class="st-rc"><div class="st-rct">';
      if (hasL) t += '<i class="st-rb" style="left:' + X(r.p25) + ';width:' + ((r.p75 - r.p25) / mx * 100).toFixed(1) + '%"></i><b class="st-rm" style="left:' + X(r.med) + '"></b>';
      if (hasR) t += '<s class="st-rr" style="left:' + X(re.med) + '"><em>成交 ' + fmt(re.med) + '</em></s>';
      t += '</div><div class="st-rca">';
      for (var v = 0; v <= mx; v += step) t += '<em style="left:' + X(v) + '">' + fmt(v) + '</em>';
      t += '</div><p class="st-rcu">元／坪／月</p><p class="st-leg">' + (hasL ? '<span><i class="st-k2"></i>591 開價中間一半（使用坪，開價未換算），深色短線是中間價位</span>' : '') + (hasR ? '<span><i class="st-k5"></i>實價登錄成交中位數</span>' : '') + '</p></div>';
      q('b4Chart').innerHTML = t;
      q('b4Cap').textContent = (hasL ? '591 開價（使用坪，未換算）：中間一半 ' + fmt(r.p25) + ' 到 ' + fmt(r.p75) + ' 元，中間價位 ' + fmt(r.med) + ' 元。' : '') + (hasR ? '實價登錄成交中位數 ' + fmt(re.med) + ' 元。' : '');
    } else { q('b4Chart').innerHTML = ''; q('b4Cap').textContent = ''; }
    if (hasL) {
      var dv = Math.round(r.ping_med * 10) / 10;
      q('b4Calc').innerHTML = '<label for="stPing">租金試算：店面幾坪（使用坪）</label><input id="stPing" type="number" min="1" max="999" step="any" inputmode="decimal" value="' + dv + '"><span class="st-calco" id="stCalcO" aria-live="polite"></span>' +
        '<p class="fine">預設 ' + fmt(dv, 1) + ' 坪，是' + esc(nm) + '這些掛牌坪數（591 標示的使用坪）的中位數。只做開價乘坪數，不含押金、管理費。</p>';
      var upd = function () {
        var p = parseFloat(q('stPing').value);
        q('stCalcO').innerHTML = p >= 1 && p <= 999 ? '照' + esc(nm) + '的開價，月租大約落在 <b>' + fmt(Math.round(r.p25 * p / 100) * 100) + ' 到 ' + fmt(Math.round(r.p75 * p / 100) * 100) + ' 元</b>' : '請填 1 到 999 坪';
      };
      q('stPing').addEventListener('input', upd); upd();
    } else q('b4Calc').innerHTML = '';
    var rd = hasL ? (r.roads || []) : [];
    q('b4Roads').innerHTML = rd.length ? '<div class="tbl-wrap"><table class="dt st-t"><thead><tr><th>路段（3 筆以上）</th><th>筆數</th><th>每坪月租開價中位數</th></tr></thead><tbody>' +
      rd.map(function (x) { return '<tr><td>' + esc(x.r) + '</td><td>' + fmt(x.n) + '</td><td>' + fmt(x.med) + ' 元</td></tr>'; }).join('') +
      '</tbody></table></div><p class="fine">' + (zone === 'ALL' ? '路段表含青埔全區的掛牌。' : '同一條路只算落在' + esc(nm) + '內的掛牌，跨商圈的路在別的商圈數字會不同。') +
      (r.roads_n_small ? '另有 ' + fmt(r.roads_n_small) + ' 筆在不到 3 筆掛牌的路段，沒有列。' : '') + '</p>' : '';
    q('b4Note').innerHTML = ul([
      '開價與成交的時點不同，坪數也不同：591 是使用坪，實價登錄是含公設的登記面積。兩個數字不能直接相減。',
      '租金不分業態，同一個商圈的一樓店面掛牌放在一起算。'
    ]);
    q('b4Src').innerHTML = src([
      '開價：591 一樓店面出租掛牌，' + M.dates.l591_fetched + ' 抓取' + (r.n ? '，掛牌日期 ' + r.d0 + ' 到 ' + r.d1 : '') + '。另有 ' + fmt(r.n_list - r.n) + ' 筆沒有標月租或坪數，不在計算內。只給中位數與中間一半的範圍，最高、最低的掛牌可能是特殊物件，不列。',
      '商圈依青埔頁的商圈範圍判定，座標由 591 提供，有些只到路段。',
      '成交：內政部不動產成交案件實際資訊，2016 年以後完工大樓的一樓店面租賃' + (re.n ? '，成交日期 ' + re.d0 + ' 到 ' + re.d1 : '') + '，跟青埔頁的店面月租是同一個數字。'
    ]);
  }

  /* ---------- 區塊 3：同業家數、路段、連鎖 ---------- */
  function b2(c) {
    var z = zone, o = c.op, n = o[z].a, p = per1000(n, z), tp = c.tc.per1000, nm = zName(z), lead;
    if (n === 0) lead = esc(nm) + '沒有登記的' + esc(c.c) + '。';
    else lead = esc(nm) + '現在有 <b>' + fmt(n) + ' 家</b>' + esc(c.c) + '，每千位居民 ' + fmt(p, 2) + ' 家（只算戶籍居民，不含外來客），是兩市平均的 ' + xTxt(p / tp) + (n < FEW ? '（家數偏少，倍數不穩）' : '') + '。';
    q('b2Lead').innerHTML = lead;
    var rows = [[esc(nm), p, fmt(n) + ' 家', 'st-c1']];
    if (z !== 'ALL') rows.push(['青埔全區', per1000(o.ALL.a, 'ALL'), fmt(o.ALL.a) + ' 家', 'st-c2']);
    rows.push(['新北加桃園', tp, fmt(c.tc.a) + ' 家', 'st-c3']);
    q('b2Chart').innerHTML = '<p class="st-axl">每千位戶籍居民幾家</p>' + hbars(rows, '', 2);
    q('b2Cap').textContent = rows.map(function (r) { return r[0] + '每千人 ' + fmt(r[1], 2) + ' 家（' + r[2] + '）'; }).join('，') + '。';
    var rd = c.roads[z], top = rd.top;
    q('b2RoadH').hidden = !rd.n; q('b2ChainH').hidden = !n;
    if (!rd.n) q('b2RoadLead').textContent = '';
    else if (!top.length) q('b2RoadLead').textContent = nm + '的 ' + fmt(rd.n) + ' 家分散在各個路段，沒有一個路段有 ' + M.road_min + ' 家以上。';
    else q('b2RoadLead').textContent = nm + '的 ' + fmt(rd.n) + ' 家裡，地址在同一個路段上有 ' + M.road_min + ' 家以上的：' + top.map(function (r) { return r[0] + ' ' + fmt(r[1]) + ' 家'; }).join('、') + '。';
    q('b2Roads').innerHTML = top.length ? hbars(top.map(function (r) { return [esc(r[0]), r[1], '', 'st-c1']; }), ' 家', 0) : '';
    var ch = c.chain[z], ca = c.chain.ALL, LC = '看得出是連鎖或分店', LI = '看不出（含加盟店、自創品牌）';
    q('b2ChainLead').textContent = !n ? '' : nm + '的 ' + fmt(n) + ' 家裡，看得出是連鎖或分店的 ' + fmt(ch.c) + ' 家，其餘 ' + fmt(ch.i) + ' 家看不出' + (z !== 'ALL' ? '；青埔全區是 ' + fmt(ca.c) + ' 家對 ' + fmt(ca.i) + ' 家' : '') + '。';
    q('b2Chain').innerHTML = !n ? '' : '<div class="st-stkr"><span>' + esc(nm) + '</span>' + stack([[LC, ch.c, 'st-c1'], [LI, ch.i, 'st-c5']], n) + '</div>' +
      (z !== 'ALL' ? '<div class="st-stkr"><span>青埔全區</span>' + stack([[LC, ca.c, 'st-c1'], [LI, ca.i, 'st-c5']], o.ALL.a) + '</div>' : '');
    q('b2ChainCap').textContent = n ? '加盟店多半用自己的店名登記，會算在看不出那一邊，所以連鎖家數是最少的數字。' : '';
    var seven = 0; SEVEN.forEach(function (k) { seven += o[k].a; });
    q('b2Note').innerHTML = ul([
      o.OUT.a || o.UNM.a ? '青埔全區另有' + (o.OUT.a ? '座標落在七個商圈以外的 ' + fmt(o.OUT.a) + ' 家' : '') + (o.OUT.a && o.UNM.a ? '、' : '') + (o.UNM.a ? '分不到商圈的 ' + fmt(o.UNM.a) + ' 家' : '') + '，不在任何一個商圈的數字裡。' : '',
      esc(nm) + '的 ' + fmt(n) + ' 家裡，行號 ' + fmt(o[z].s) + ' 家、公司與分支 ' + fmt(n - o[z].s) + ' 家。',
      '家數包含行號、公司、分公司與直營門市，也包含登記在樓上的店。「我要開某種店」頁只算一樓與沒寫樓層的店，家數會略少。',
      '各商圈人口是推估值：最小統計區的人口依面積比例分到商圈，人口集中在少數大樓的地方會有誤差，每千人家數跟著有誤差。',
      rd.no_road ? '另有 ' + fmt(rd.no_road) + ' 家的地址沒有寫路名（例如只寫里和門牌）。' : ''
    ]);
    q('b2Src').innerHTML = src([
      '家數是 ' + M.dates.operating + ' 營業中的財政部營業稅籍，一個統一編號算一家。兩市的家數用同一個口徑。登記的店也可能還沒開或已經沒在做。',
      '兩市的人口用內政部 ' + ym(M.dates.pop + '-01') + '底戶籍人口：新北加桃園 ' + fmt(M.pop.tc) + ' 人。青埔全區與各商圈的人口用青埔頁的 ' + M.dates.zone_pop + ' 年底推估（七個商圈合計 ' + fmt(M.pop.qp) + ' 人）。',
      '店在不在青埔特區，跟青埔頁同一套判定：營業地址對到門牌座標，看落不落在特區範圍；只對到路名的，看那條路大半在不在特區內。',
      '商家落在哪個商圈，用青埔頁商家主表的商圈。主表建好之後才登記的 ' + fmt(M.zone_rule.n_rule) + ' 家，用主表同一套規則分：門牌座標落在哪個商圈，只對到路名的查道路對照表（路名加門牌號）。',
      '路名取自稅籍營業地址；地址寫「高鐵南路」沒寫段的，跟「高鐵南路一段」分開算。只列 ' + M.road_min + ' 家以上的路，最多五條，不列店名門牌。',
      '看得出是連鎖或分店：組織別是分公司、有總機構統一編號、名稱含「分公司、營業所、分店」，或名稱含 ' + fmt(M.chain_brands) + ' 個常見連鎖品牌字樣，或稅籍代號本身標明連鎖（例如連鎖速食店）。'
    ]);
  }

  /* ---------- 區塊 4：新開、歇業、店齡 ---------- */
  function b3(c) {
    var nw = c.shop_thin ? null : c.qp.new, cl = c.qp.close, A = S.overall.qp, lead = '';
    if (c.shop_thin) lead = '新開家數：' + thinTxt(c);
    else if (nw) {
      if (nw.n3 === 0 && nw.np === 0) lead = '青埔近六年沒有新開的' + esc(c.c) + '行號。';
      else if (nw.np === 0) lead = '青埔近三年新開 ' + fmt(nw.n3) + ' 家' + esc(c.c) + '行號，前三年 0 家，算不出倍數。';
      else if (nw.n3 === 0) lead = '青埔近三年沒有新開的' + esc(c.c) + '行號，前三年 ' + fmt(nw.np) + ' 家。';
      else lead = '青埔近三年新開 <b>' + fmt(nw.n3) + ' 家</b>' + esc(c.c) + '行號，前三年 ' + fmt(nw.np) + ' 家，是 ' + fmt(nw.r, 2) + ' 倍' + (nw.ok ? '' : '（兩期合計只有 ' + fmt(nw.n3 + nw.np) + ' 家）') + '；店面業態整體是 ' + fmt(A.new.r, 2) + ' 倍。';
    }
    if (!cl.n0) lead += ym(M.dates.snap0) + '青埔沒有營業中的這一類店，算不出後來歇業多少。';
    else if (!cl.closed) lead += ym(M.dates.snap0) + '營業中的 <b>' + closeTxt(cl) + '</b>' + (cl.n0 >= CLOSE_PCT_MIN ? '；青埔店面業態整體有 ' + fmt(closeShare(A.close), 1) + '% 已歇業' : '') + '。';
    else if (cl.n0 < CLOSE_PCT_MIN) lead += ym(M.dates.snap0) + '營業中的 <b>' + closeTxt(cl) + '</b>，家數太少，不算比例。';
    else lead += ym(M.dates.snap0) + '營業中的 ' + fmt(cl.n0) + ' 家裡，<b>' + closeTxt(cl) + '</b>；青埔店面業態整體是 ' + fmt(closeShare(A.close), 1) + '%。這個比例跟區塊 1 的存活率算法不同，不能換算。';
    q('b3Lead').innerHTML = lead;
    var h = '';
    if (nw) {
      var mx = Math.max(nw.n3, nw.np, 1);
      h += '<div class="st-vb">' + [['前三年', nw.np, 'st-c3'], ['近三年', nw.n3, 'st-c1']].map(function (r) {
        return '<div class="st-vbc"><b>' + fmt(r[1]) + '</b><span class="st-vbt"><i class="' + r[2] + '" style="height:' + pc(r[1] / mx * 100) + '"></i></span><span>' + r[0] + '</span></div>';
      }).join('') + '<p class="st-vbn">新開的行號家數（青埔）</p></div>';
    }
    h += '<div class="st-stkr st-wide"><span>' + ym(M.dates.snap0) + '營業中的 ' + fmt(cl.n0) + ' 家，現在</span>' +
      stack([['還在青埔', cl.still, 'st-c5'], ['搬出青埔仍營業', cl.moved, 'st-c3'], ['停業中', cl.susp, 'st-c4'], ['已歇業', cl.closed, 'st-c1'], ['查不到', cl.nf, 'st-c6', 1]], cl.n0) + '</div>';
    q('b3Chart').innerHTML = h;
    q('b3Cap').textContent = (nw ? '新開的行號：前三年 ' + fmt(nw.np) + ' 家、近三年 ' + fmt(nw.n3) + ' 家。' : '') + ym(M.dates.snap0) + '營業中的 ' + fmt(cl.n0) + ' 家，現在還在青埔 ' + fmt(cl.still) + ' 家、搬出 ' + fmt(cl.moved) + ' 家、停業 ' + fmt(cl.susp) + ' 家、已歇業 ' + fmt(cl.closed) + ' 家' + (cl.nf ? '、查不到 ' + fmt(cl.nf) + ' 家' : '') + '。';
    var ag = c.age, tot = c.op.ALL.a;
    q('b3AgeLead').textContent = tot ? '青埔現在營業中的 ' + fmt(tot) + ' 家裡，開業 5 年以上的 ' + fmt(ag.ge5) + ' 家，不到 1 年的 ' + fmt(ag.lt1) + ' 家。這是還開著的店的店齡，跟存活率是兩回事。' : '青埔現在沒有營業中的這一類店。';
    q('b3Age').innerHTML = stack([['不到 1 年', ag.lt1, 'st-c1'], ['1 到 3 年', ag.y1_3, 'st-c2'], ['3 到 5 年', ag.y3_5, 'st-c3'], ['5 年以上', ag.ge5, 'st-c5'], ['設立日不明', ag.na, 'st-c6', 1]], tot);
    function share(x, nn) { return nn ? sm(fmt(x / nn * 100, 1) + '%') : ''; }
    function ratioTxt(w) { return !w ? '—' : (w.np === 0 ? '前三年 0 家' : (w.n3 === 0 ? '近三年 0 家' : fmt(w.r, 2) + ' 倍')); }
    q('b3T').innerHTML = '<thead><tr><th></th><th>' + esc(c.c) + '</th><th>青埔店面業態整體</th></tr></thead><tbody>' +
      '<tr><td>近三年新開（行號）</td><td>' + (nw ? fmt(nw.n3) : '—') + '</td><td>' + fmt(A.new.n3) + '</td></tr>' +
      '<tr><td>前三年新開（行號）</td><td>' + (nw ? fmt(nw.np) : '—') + '</td><td>' + fmt(A.new.np) + '</td></tr>' +
      '<tr><td>近三年對前三年</td><td>' + ratioTxt(nw) + '</td><td>' + ratioTxt(A.new) + '</td></tr>' +
      '<tr><td>' + M.dates.snap0 + ' 營業中</td><td>' + fmt(cl.n0) + '</td><td>' + fmt(A.close.n0) + '</td></tr>' +
      '<tr><td>　其後已歇業</td><td>' + fmt(cl.closed) + (cl.n0 >= CLOSE_PCT_MIN && cl.closed ? share(cl.closed, cl.n0) + (closeFew(cl.n0) ? sm('家數偏少') : '') : '') + '</td><td>' + fmt(A.close.closed) + (cl.n0 >= CLOSE_PCT_MIN ? share(A.close.closed, A.close.n0) : '') + '</td></tr>' +
      '<tr><td>　停業中</td><td>' + fmt(cl.susp) + '</td><td>' + fmt(A.close.susp) + '</td></tr>' +
      '<tr><td>　搬出青埔、仍營業</td><td>' + fmt(cl.moved) + '</td><td>' + fmt(A.close.moved) + '</td></tr>' +
      '<tr><td>　還在青埔營業</td><td>' + fmt(cl.still) + '</td><td>' + fmt(A.close.still) + '</td></tr>' +
      '<tr><td>　三個稅籍檔都查不到</td><td>' + fmt(cl.nf) + '</td><td>' + fmt(A.close.nf) + '</td></tr></tbody>';
    q('b3Note').innerHTML = ul([
      '這一段不分商圈，因為單一商圈、單一細類的開關店常只有幾家。',
      '期間內開了又關的店不在歇業數裡。'
    ]);
    q('b3Src').innerHTML = src([
      '新開：近三年是 ' + ym(M.dates.new_w3[0]) + '到 ' + ym(M.dates.new_w3[1]) + '，前三年是 ' + ym(M.dates.new_wp[0]) + '到 ' + ym(M.dates.new_wp[1]) + '。只算行號，開店日用稅籍設立日，開店地址在青埔。',
      '歇業：拿 ' + M.dates.snap0 + ' 的全國營業中稅籍快照，找出當時登記在青埔、屬於這一類的店（行號、公司、分支都算），再對 ' + M.dates.operating + ' 營業中、' + M.dates.suspended + ' 停業、' + M.dates.nonoperating + ' 非營業中三個檔看現在的狀態。三個檔都查不到的，可能是 ' + M.dates.nonoperating + ' 以後才歇業。',
      '店齡：' + M.dates.operating + ' 營業中稅籍的設立日期，算到同一天。換負責人或遷址重新設立的店，店齡會從重設那天算，所以老店可能被算短。',
      '來源：財政部營業稅籍（快照取自歷史存檔）、經濟部商業與公司登記清冊。'
    ]);
  }

  /* ---------- 區塊 5：答不了的與參考資料 ---------- */
  function telecomNote() {   // 電信信令人口（內政部）免費資料只到鄉鎮市區：青埔橫跨中壢、大園，不列數字
    var T = M.telecom;
    return '內政部的電信信令人口（用手機訊號推估白天、晚上待在哪裡的人數）免費公開的最細只到鄉鎮市區。青埔橫跨中壢區、大園區，' + ym(M.dates.pop + '-01') + '底兩區戶籍人口合計 ' + fmt(T.zl_pop + T.dy_pop) + ' 人，青埔約 ' + fmt(M.pop.qp) + ' 人，只占 ' + fmt(T.share, 1) + '%，區的數字反映的是整個中壢、大園，這頁不列。里和更小範圍的資料需付費申請，這頁沒有。';
  }
  function stLabel2(m) { return '機場捷運 ' + m.code + ' ' + m.n + (/站$/.test(m.n) ? '' : '站'); }
  function b7(c) {
    var nm = zName(zone), it = [], fac = [], flow = [], TH = M.thsr;
    it.push('<b>營收</b>：沒有商圈層級的資料。財政部的營利事業銷售額公開表最細只到縣市。電子發票開立金額最細到鄉鎮，青埔只占中壢、大園兩區人口的 ' + fmt(M.telecom.share, 1) + '%，業別也只分餐飲業、便利商店等大類，不含不開發票的小店，這裡不拿來代替。');
    if (zone !== 'ALL' && !M.mrt.some(function (m) { return m.zone === zone; }) && TH.zone !== zone) flow.push(esc(nm) + '範圍內沒有機場捷運站或高鐵站，下面是青埔的三個機場捷運站與高鐵桃園站。');
    M.mrt.forEach(function (m) {
      var last = m.v[m.v.length - 1], lm = m.m[m.m.length - 1];
      flow.push(esc(stLabel2(m)) + '在' + esc(zName(m.zone)) + '：' + ym(lm + '-01') + '平均每天 ' + fmt(last) + ' 人次' + (m.v19 ? '，2019 年同月是 ' + fmt(m.v19) + ' 人次' : '') + '。');
    });
    flow.push('高鐵桃園站在' + esc(zName(TH.zone)) + '（跟機場捷運 A18 同一個站區）：' + ym(TH.m + '-01') + '進站 ' + fmt(TH['in']) + ' 人次、出站 ' + fmt(TH.out) + ' 人次' + (TH.in19 ? '；2019 年同月進站 ' + fmt(TH.in19) + '、出站 ' + fmt(TH.out19) + ' 人次' : '') + '。這是整個月的合計，不是每天。');
    flow.push('進出站人次是搭車的人數，不等於周邊店面的客流。');
    flow.push(telecomNote());
    if (zone !== 'ALL') {
      var R = M.resid[zone];
      fac.push(esc(nm) + '範圍內有公車站牌 ' + fmt(R.bus.stops) + ' 個，同名站牌算一站是 ' + fmt(R.bus.names) + ' 站。站位取自開放街圖（OpenStreetMap），沒有各站經過幾條路線的可靠對照，這頁不列路線數。');
    } else fac.push('各商圈的公車站，選一個商圈才看得到。');
    it.push('<b>人流沒有直接資料。以下是交通運量與設施</b><p class="st-subh">人數與運量</p>' + ul(flow) + '<p class="st-subh">交通設施</p>' + ul(fac));
    var cn = M.clinics.active;
    it.push('<b>診所</b>：診所不辦營業稅籍，不在本頁的店種裡。另一份名冊（健保署特約醫事機構，' + M.clinics.date + '）地址在青埔特區內的有西醫診所 ' + fmt(cn['西醫診所'] || 0) + ' 家、牙醫 ' + fmt(cn['牙醫診所'] || 0) + ' 家、中醫 ' + fmt(cn['中醫診所'] || 0) + ' 家；只含有健保特約的，沒有分到商圈。');
    if (c.g === '教育') it.push('<b>補習班</b>：教育局立案的短期補習班名冊是另一份資料，這頁沒有整理青埔的部分。稅籍的補習類只算辦了營業稅籍的。');
    it.push('<b>店開在幾樓、是否臨街</b>：稅籍只有地址，同業家數裡也有登記在樓上的店。');
    it.push('<b>加油站、瓦斯行與零售攤販</b>：不在本頁的店種裡，青埔營業中這些共 ' + fmt(M.never_ops) + ' 家。');
    q('b7List').innerHTML = ul(it);
  }

  /* ---------- 參考：商圈住戶（預設收合） ---------- */
  function b5() {
    if (zone === 'ALL') {
      q('b5Lead').innerHTML = '選一個商圈才有這一段。青埔七個商圈 ' + M.dates.zone_pop + ' 年底人口合計 ' + fmt(M.pop.qp) + ' 人。';
      q('b5Stats').innerHTML = ''; q('b5Age').innerHTML = ''; q('b5Cap').textContent = ''; q('b5Src').innerHTML = ''; return;
    }
    var R = M.resid[zone], nm = zName(zone);
    q('b5Lead').innerHTML = esc(nm) + ' 2025 年底人口 <b>' + fmt(R.pop25) + ' 人</b>，比 2019 年底' + (R.pop_chg >= 0 ? '多 ' : '少 ') + fmt(Math.abs(R.pop_chg), 1) + '%（' + fmt(R.pop19) + ' 人到 ' + fmt(R.pop25) + ' 人）；還沒登記完工的住家有 ' + fmt(R.pipe_units) + ' 戶。<a class="st-a" href="area.html?a=' + zone + '">看' + esc(ZN[zone]) + '的商圈頁</a>';
    var st = [[fmt(R.pop25), '人口（2025 年底，跟商圈頁同一個數字）'], [(R.pop_chg >= 0 ? '+' : '−') + fmt(Math.abs(R.pop_chg), 1) + '%', '人口比 2019 年底'],
      [fmt(R.pipe_units), '還沒登記完工的住家（戶）'], [fmt(R.hh25), '戶數（2025 年底）'], [R.inc_med112 == null ? '—' : fmt(R.inc_med112 / 10, 1) + ' 萬', '各里申報戶所得中位數，依人口加權（112 年度，全年）']];
    q('b5Stats').innerHTML = st.map(function (x) { return '<div class="stat"><div class="n">' + x[0] + '</div><div class="l">' + x[1] + '</div></div>'; }).join('');
    var a = R.age, tot = a.reduce(function (x, y) { return x + y; }, 0);
    var bands = [['0～19 歲', a[0] + a[1], 'st-c6'], ['20～39 歲', a[2] + a[3], 'st-c1'], ['40～59 歲', a[4] + a[5], 'st-c3'], ['60 歲以上', a[6] + a[7], 'st-c5']];
    q('b5Age').innerHTML = '<p class="st-axl">年齡結構（2025 年底）</p>' + stack(bands.map(function (b) { return [b[0] + ' ' + fmt(b[1] / tot * 100, 0) + '%', b[1], b[2]]; }), tot, true);
    q('b5Cap').textContent = '年齡結構：' + bands.map(function (b) { return b[0] + '占 ' + fmt(b[1] / tot * 100, 0) + '%'; }).join('，') + '。';
    q('b5Src').innerHTML = src([
      '人口、戶數、年齡、比 2019 年底的增減：跟青埔商圈頁同一份數字，用內政部最小統計區的人口，依面積比例分到商圈。年齡各級距分攤後四捨五入，加總可能跟人口差幾人。',
      '還沒登記完工的住家：預售屋備查的建案裡，建照 2023 年 10 月以後、還沒有完工登記的戶數，跟商圈頁同一個數字。建照較早、看不出交屋了沒的不算。',
      '所得：財政部 112 年度綜合所得稅各里申報戶所得中位數，用青埔頁 100 公尺網格的 2025 年底人口把各里加權平均，單位萬元。青航里、青園里是 2026 年才從青埔里分出來，用的是原青埔里的數字。這是全年所得，只有里的資料，幾個商圈落在同一個里，所以各商圈的數字很接近；商圈內不同大樓的差別看不到。'
    ]);
  }

  /* ---------- 參考：同業利潤標準（只列毛利率，預設收合） ---------- */
  function b6(c) {
    var p = c.profit, sec = q('b6');
    sec.hidden = !p;
    if (!p) return;
    q('b6Lead').innerHTML = '財政部同業利潤標準裡，' + esc(c.c) + '對應的稅籍項目毛利率' + (p.gm[0] === p.gm[1] ? '是 ' + fmt(p.gm[0]) + '%' : '在 ' + fmt(p.gm[0]) + '%～' + fmt(p.gm[1]) + '% 之間') + '。這是國稅局在業者帳簿不全時核定所得用的標準，各地同一個數字。';
    q('b6List').innerHTML = '<div class="tbl-wrap"><table class="dt st-t"><thead><tr><th>稅籍項目</th><th>毛利率</th><th>青埔營業中</th></tr></thead><tbody>' +
      p.top.map(function (t) { return '<tr><td>' + esc(t.name) + '<small>' + t.code + '</small></td><td>' + fmt(t.gm) + '%</td><td>' + fmt(t.qp) + ' 家</td></tr>'; }).join('') +
      '</tbody></table></div>' + (p.n > p.top.length ? '<p class="fine">這一類共 ' + fmt(p.n) + ' 個稅籍項目有標準，表上列青埔家數最多的 ' + p.top.length + ' 個；上面的範圍含全部 ' + fmt(p.n) + ' 個。</p>' : '');
    q('b6Src').innerHTML = src([
      '財政部 114 年度營利事業各業所得額暨同業利潤標準。國稅局在業者帳簿憑證不全、無法查帳時，用這個標準核定所得。',
      '毛利率是財政部同業利潤標準的數字，不分地區、不分店的大小，跟業者實際的獲利無關。',
      '稅籍項目對不上標準代號、或標準沒有給數字的，不列。'
    ]);
  }

  /* ---------- 一覽表（頁面最下面，預設收合） ---------- */
  var COLS = [
    { k: 'n', t: '家數', s: function (c) { return cnt(c, zone); } },
    { k: 'p', t: '每千人', s: function (c) { return per1000(cnt(c, zone), zone); } },
    { k: 'x', t: '每千人<br>對兩市倍數', s: function (c) { return per1000(cnt(c, zone), zone) / c.tc.per1000; } },
    { k: 's', t: '3 年後還在<br><small>只含行號</small>', s: function (c) { var s = c.tc.s['3']; return s.lo == null ? null : (s.lo + s.hi) / 2; } },
    { k: 'v', t: '跟兩市整體比<br>（含抽樣誤差）', s: function (c) { var v = c.tc.s['3'].v; return v === '明確高於整體' ? 2 : v === '明確低於整體' ? 0 : v === '分不出' ? 1 : null; } },
    { k: 'r', t: '新開店數：<br>近三年對前三年', s: function (c) { return c.shop_thin || !c.qp.new || !c.qp.new.np || !c.qp.new.n3 ? null : c.qp.new.r; } }
  ];
  function newCell(c) {
    var nw = c.qp.new;
    if (c.shop_thin) return '<small>多為公司，不算</small>';
    if (!nw) return '—';
    if (nw.np === 0) return '<small>前三年 0 家</small>';
    if (nw.n3 === 0) return '<small>近三年 0 家</small>';
    return fmt(nw.r, 2) + ' 倍' + (nw.ok ? '' : '<small>新開太少，倍數不穩</small>');
  }
  function ovRow(c) {
    var s3 = c.tc.s['3'], n = cnt(c, zone), p = per1000(n, zone), x = p / c.tc.per1000;
    var xt = n === 0 ? '<small>沒有</small>' : xTxt(x) + (n < FEW ? '<small>家數偏少，倍數不穩</small>' : '');
    return '<tr data-c="' + esc(c.c) + '"' + (c.c === cls ? ' class="on"' : '') + ' tabindex="0">' +
      '<td>' + esc(c.c) + '<small>' + esc(c.g) + '</small></td>' +
      '<td>' + fmt(n) + '</td><td>' + fmt(p, 2) + '</td><td>' + xt + '</td>' +
      '<td>' + (s3.lo == null ? '<small>不到 30 家</small>' : rng(s3.lo, s3.hi)) + '</td>' +
      '<td class="' + vcls(s3.v) + '">' + vtxt(s3.v) + '</td><td>' + newCell(c) + '</td></tr>';
  }
  function th2(x) {
    var on = sortK === x.k, arr = on ? (sortDir < 0 ? ' ▼' : ' ▲') : '';
    return '<th data-k="' + x.k + '" role="button" tabindex="0" aria-sort="' + (on ? (sortDir < 0 ? 'descending' : 'ascending') : 'none') + '">' + x.t + arr + '</th>';
  }
  function buildOv() {
    var rows = S.classes.slice(), col = COLS.filter(function (x) { return x.k === sortK; })[0];
    rows.sort(function (a, b) {
      var va = col.s(a), vb = col.s(b);
      if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1;
      return (va - vb) * sortDir;
    });
    var shown = ovAll ? rows : rows.slice(0, 10);
    var h = '<table class="dt st-ovt"><thead><tr class="st-g"><th rowspan="2">店種</th><th colspan="3">' + esc(zName(zone)) + '</th><th colspan="2">新北加桃園</th><th>青埔全區</th></tr><tr class="st-g2">' +
      COLS.map(th2).join('') + '</tr></thead><tbody>' + shown.map(ovRow).join('') + '</tbody></table>';
    var w = q('stOv'); w.innerHTML = h;
    var hgt = w.querySelector('tr.st-g').getBoundingClientRect().height;
    Array.prototype.forEach.call(w.querySelectorAll('tr.st-g2 th'), function (t) { t.style.top = (Math.floor(hgt) - 1) + 'px'; });
    q('stOvMore').textContent = ovAll ? '只看前 10 列' : '顯示全部 ' + rows.length + ' 種';
  }
  function ovEvents() {
    var w = q('stOv');
    function act(t) {
      var th = t.closest('th[data-k]');
      if (th) { var k = th.getAttribute('data-k'); if (sortK === k) sortDir = -sortDir; else { sortK = k; sortDir = -1; } buildOv(); return; }
      var tr = t.closest('tr[data-c]');
      if (tr) { cls = tr.getAttribute('data-c'); q('stQ').value = cls; render(true); q('stRes').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
    w.addEventListener('click', function (e) { act(e.target); });
    w.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(e.target); } });
    q('stOvMore').addEventListener('click', function () { ovAll = !ovAll; buildOv(); });
    q('stOvSec').addEventListener('toggle', function () { if (q('stOvSec').open) buildOv(); });
  }

  function codesBlock(c) {
    var k = c.codes;
    if (!k.top.length) return '青埔目前沒有營業中的這一類店。';
    return '青埔營業中 ' + fmt(c.op.ALL.a) + ' 家，稅籍項目最多的是：' + k.top.map(function (t) { return esc(t[0]) + ' ' + fmt(t[1]) + ' 家'; }).join('、') +
      (k.rest ? '，其餘 ' + fmt(k.rest_k) + ' 個項目合計 ' + fmt(k.rest) + ' 家' : '') + '。';
  }

  function render(push) {
    Array.prototype.forEach.call(q('stZone').querySelectorAll('button'), function (b) { var on = b.getAttribute('data-z') === zone; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    paintMap();
    Array.prototype.forEach.call(document.querySelectorAll('#stTop button, #stAll button'), function (b) { b.classList.toggle('on', b.getAttribute('data-c') === cls); });
    var nm = zName(zone);
    q('stOvH').textContent = '看' + nm + '所有店種';
    q('stOvSec').hidden = false;
    if (q('stOvSec').open) buildOv();
    if (push) { q('stWarn').hidden = true; setUrl(true); }
    if (!cls) { q('stRes').hidden = true; q('stIntro').hidden = false; return; }
    q('stIntro').hidden = true; q('stRes').hidden = false;
    var c = CL[cls];
    q('stTitle').innerHTML = esc(nm) + '・' + esc(c.c) + '<small>' + esc(c.g) + '</small>';
    q('stCodes').innerHTML = codesBlock(c);
    var tag = q('stTag');
    tag.hidden = true;
    bSum(c); b1(c); b4(); b2(c); b3(c); b7(c); b5(); b6(c);
    if (push && window.matchMedia && window.matchMedia('(max-width: 640px)').matches) q('stTitle').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function readUrl() {
    var p = new URLSearchParams(location.search), warn = [];
    var pz = p.get('z'), pcl = p.get('c');
    zone = ZN[pz] ? pz : 'ALL';
    cls = CL[pcl] ? pcl : null;
    if (pz !== null && !ZN[pz]) warn.push('找不到這個商圈，改顯示青埔全區。');
    if (pcl !== null && pcl !== '' && !CL[pcl]) warn.push('找不到這個店種，請在上面重新選一種店。');
    q('stQ').value = cls || '';
    return warn;
  }

  function jget(u) { return fetch('data/' + u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  Promise.all([jget('site/site.json'), jget('areas_geo.json').catch(function () { return null; })]).then(function (res) {
    var d = res[0];
    S = d; M = d.meta;
    M.zones.forEach(function (z) { ZN[z.id] = z.name; });
    S.classes.forEach(function (c) { CL[c.c] = c; });
    var warn = readUrl();
    if (warn.length) { q('stWarn').textContent = warn.join(''); q('stWarn').hidden = false; }
    var dt = M.dates.operating.split('-');
    q('stEyebrow').textContent = '資料更新 ' + (+dt[0]) + ' 年 ' + (+dt[1]) + ' 月';
    q('stOvNote').innerHTML = '一列一種店，點一列看上面的結果，點欄位名稱可以排序。「分不出」指兩個範圍重疊，看不出差別。<span class="st-swipe">表格可左右滑動。</span>';
    q('stOvFoot').innerHTML = '高低是跟整體比，代表的只是還開著的比例，跟好壞無關。「跟兩市整體比」看的是 3 年後還在的比例；標「「其他」類，不比」的，' + VAGUE + '。' +
      '商圈家數不到 ' + FEW + ' 家時倍數不穩。新開店數只算行號，青埔行號不到 ' + M.shop_thin_rule.min_shop + ' 家或不到全部的 ' + fmt(M.shop_thin_rule.min_share * 100, 0) + '% 的類標「多為公司，不算」。' +
      '這一頁的店種用稅籍細類分，「我要開某種店」頁用商業登記的業態分，兩邊家數不能直接對。家數 ' + M.dates.operating + '，兩市人口 ' + ym(M.dates.pop + '-01') + '底，商圈人口 ' + M.dates.zone_pop + ' 年底。';
    buildFind(); buildZone(res[1]); ovEvents();
    q('stCopy').addEventListener('click', function () {
      var u = location.href, b = q('stCopy');
      var done = function () { b.textContent = '已複製連結'; setTimeout(function () { b.textContent = '複製這個結果的連結'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, function () { window.prompt('複製這個連結', u); });
      else window.prompt('複製這個連結', u);
    });
    window.addEventListener('popstate', function () { readUrl(); q('stWarn').hidden = true; render(false); });
    render(false);
    setUrl(false);
    window.__st = { sumLines: sumLines, search: search, classes: function () { return S.classes.map(function (c) { return c.c; }); }, zones: function () { return M.zones.map(function (z) { return z.id; }); }, cls: function (c) { return CL[c]; }, per1000: per1000, overall: function () { return S.overall; } };
  }).catch(function (e) { console.error('開店選址資料載入失敗', e); q('stIntro').textContent = '資料載入失敗，請重新整理。'; });
})();
