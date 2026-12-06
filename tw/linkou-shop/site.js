/* 林口店面頁「開店選址」（site.html）。數字全部讀 data/site/site.json（~/linkou-shop/scripts/X_site_select.py 產生），這裡只組句子與表格，不手打數字。 */
(function () {
  'use strict';
  function q(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n, d) { if (n === null || n === undefined || isNaN(n)) return '—'; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function pct(x) { return fmt(x, 1) + '%'; }
  function rng(lo, hi) { return lo === hi ? pct(lo) : pct(lo) + ' 到 ' + pct(hi); }
  function ymd(s) { if (!s) return '—'; var p = s.split('-'); return (+p[0]) + ' 年 ' + (+p[1]) + ' 月 ' + (+p[2]) + ' 日'; }
  function ym(s) { var p = s.split('-'); return (+p[0]) + ' 年 ' + (+p[1]) + ' 月'; }
  var VERD = { '明確高於整體': '明確偏高', '明確低於整體': '明確偏低', '分不出': '分不出', '籠統類，不解讀': '籠統類，不比' };
  function vtxt(v) { return VERD[v] || '—'; }
  function vcls(v) { return v === '明確高於整體' ? 'st-hi' : (v === '明確低於整體' ? 'st-lo' : ''); }

  var S, M, ZN = {}, CL = {}, zone = 'ALL', cls = null, sortK = null, sortDir = -1;

  function zName(z) { return ZN[z]; }
  function zPop(z) { return z === 'ALL' ? M.pop.lk : M.pop.zones[z]; }
  function per1000(n, z) { return n / zPop(z) * 1000; }
  function cnt(c, z) { return c.op[z].a; }

  /* ---------- 選單 ---------- */
  function buildPick() {
    q('stZone').innerHTML = M.zones.map(function (z) { return '<button type="button" data-z="' + z.id + '">' + esc(z.name) + '</button>'; }).join('');
    q('stZone').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      zone = b.getAttribute('data-z'); render(true);
    });
    var groups = [];
    S.classes.forEach(function (c) { if (groups.indexOf(c.g) < 0) groups.push(c.g); });
    q('stClass').innerHTML = groups.map(function (g) {
      return '<optgroup label="' + esc(g) + '">' + S.classes.filter(function (c) { return c.g === g; }).map(function (c) {
        return '<option value="' + esc(c.c) + '">' + esc(c.c) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    q('stClass').addEventListener('change', function () { cls = this.value; render(true); });
  }
  function setUrl() {
    var p = new URLSearchParams(); p.set('z', zone); p.set('c', cls);
    try { history.replaceState(null, '', '?' + p.toString()); } catch (e) { /* 檔案開啟時不能改網址 */ }
  }

  /* ---------- 全覽表 ---------- */
  var COLS = [
    { k: 'c', t: '細類', s: function (c) { return null; } },
    { k: 'n', t: '家數', s: function (c) { return cnt(c, zone); } },
    { k: 'p', t: '每千人', s: function (c) { return per1000(cnt(c, zone), zone); } },
    { k: 'x', t: '每千人<br>對兩市倍數', s: function (c) { return per1000(cnt(c, zone), zone) / c.tc.per1000; } },
    { k: 's', t: '兩市 3 年後<br>還在', s: function (c) { var s = c.tc.s['3']; return s.lo == null ? null : (s.lo + s.hi) / 2; } },
    { k: 'v', t: '跟整體比', s: function (c) { var v = c.tc.s['3'].v; return v === '明確高於整體' ? 2 : v === '明確低於整體' ? 0 : v === '分不出' ? 1 : null; } },
    { k: 'r', t: '林口新設<br>近三年÷前三年', s: function (c) { return c.lk.new ? c.lk.new.r : null; } }
  ];
  function ovRow(c) {
    var s3 = c.tc.s['3'], n = cnt(c, zone), p = per1000(n, zone), x = p / c.tc.per1000, nw = c.lk.new;
    var nwTxt = !nw ? '—' : (nw.r == null ? '前三年 0 家' : fmt(nw.r, 2) + ' 倍' + (nw.ok ? '' : '<small>家數少</small>'));
    return '<tr data-c="' + esc(c.c) + '"' + (c.c === cls ? ' class="on"' : '') + ' tabindex="0">' +
      '<td>' + esc(c.c) + '<small>' + esc(c.g) + '</small></td>' +
      '<td>' + fmt(n) + '</td><td>' + fmt(p, 2) + '</td><td>' + fmt(x, 1) + ' 倍</td>' +
      '<td>' + (s3.lo == null ? '<small>不到 30 家</small>' : rng(s3.lo, s3.hi)) + '</td>' +
      '<td class="' + vcls(s3.v) + '">' + vtxt(s3.v) + '</td><td>' + nwTxt + '</td></tr>';
  }
  function buildOv() {
    var rows = S.classes.slice();
    if (sortK) {
      var col = COLS.filter(function (x) { return x.k === sortK; })[0];
      rows.sort(function (a, b) {
        var va = col.s(a), vb = col.s(b);
        if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1;
        return (va - vb) * sortDir;
      });
    }
    var h = '<table class="dt st-ovt"><thead><tr>' + COLS.map(function (x) {
      var on = sortK === x.k, arr = on ? (sortDir < 0 ? ' ▼' : ' ▲') : '';
      return '<th' + (x.k === 'c' ? '' : ' data-k="' + x.k + '" role="button" tabindex="0" aria-sort="' + (on ? (sortDir < 0 ? 'descending' : 'ascending') : 'none') + '"') + '>' + x.t + arr + '</th>';
    }).join('') + '</tr></thead><tbody>' + rows.map(ovRow).join('') + '</tbody></table>';
    q('stOv').innerHTML = h;
    var on = q('stOv').querySelector('tr.on');
    if (on) { var w = q('stOv'); var top = on.offsetTop - w.clientHeight / 2; if (top > 0 && (on.offsetTop < w.scrollTop || on.offsetTop > w.scrollTop + w.clientHeight - 40)) w.scrollTop = top; }
  }
  function ovEvents() {
    var w = q('stOv');
    function act(t) {
      var th = t.closest('th[data-k]');
      if (th) { var k = th.getAttribute('data-k'); if (sortK === k) sortDir = -sortDir; else { sortK = k; sortDir = -1; } buildOv(); return; }
      var tr = t.closest('tr[data-c]');
      if (tr) { cls = tr.getAttribute('data-c'); render(true); q('stTitle').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
    w.addEventListener('click', function (e) { act(e.target); });
    w.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(e.target); } });
  }

  /* ---------- 區塊 1：存活 ---------- */
  function lkCell(s, x) {
    if (!s || !s.n) return '沒有開滿 ' + x + ' 年的店';
    if (s.n < 10) return fmt(s.n) + ' 家裡 ' + (s.alo === s.ahi ? fmt(s.alo) : fmt(s.alo) + ' 到 ' + fmt(s.ahi)) + ' 家還在';
    return rng(s.lo, s.hi) + '<small>' + fmt(s.n) + ' 家' + (s.n < 30 ? '，家數偏少' : '') + '</small>';
  }
  function b1(c) {
    var T = S.overall.tc.s, s3 = c.tc.s['3'];
    var lead;
    if (s3.lo == null) lead = '新北市加桃園市 2019 年以後開的' + esc(c.c) + '行號，開滿 3 年的只有 ' + fmt(s3.n) + ' 家，不到 30 家，不給比例。';
    else {
      lead = '新北市加桃園市 2019 年以後開的' + esc(c.c) + '行號，開店 3 年後還在的是 <b>' + rng(s3.lo, s3.hi) + '</b>（開滿 3 年 ' + fmt(s3.n) + ' 家）。' +
        '兩市店面業態整體是 ' + rng(T['3'].lo, T['3'].hi) + '。';
      if (s3.v === '明確高於整體') lead += '跟整體比明確偏高。';
      else if (s3.v === '明確低於整體') lead += '跟整體比明確偏低。';
      else if (s3.v === '分不出') lead += '跟整體比分不出高低。';
      else lead += '這一類的登記代號寫的是「其他」，店的性質差很多，不跟整體比。';
    }
    q('b1Lead').innerHTML = lead;
    var h = '<thead><tr><th>開店後</th><th>兩市還在的比例<br><small>開滿年數的家數</small></th><th>跟兩市整體比</th><th>兩市整體</th><th>林口全區（對照）</th></tr></thead><tbody>';
    ['1', '3', '5'].forEach(function (x) {
      var s = c.tc.s[x];
      var tcCell = s.lo == null ? '<small>只有 ' + fmt(s.n) + ' 家，不給比例</small>' : rng(s.lo, s.hi) + '<small>' + fmt(s.n) + ' 家</small>';
      h += '<tr><td>' + x + ' 年</td><td>' + tcCell + '</td><td class="' + vcls(s.v) + '">' + (s.lo == null ? '—' : vtxt(s.v)) + '</td>' +
        '<td>' + rng(T[x].lo, T[x].hi) + '</td><td>' + lkCell(c.lk.s[x], x) + '</td></tr>';
    });
    q('b1T').innerHTML = h + '</tbody>';
    var L = S.overall.lk.s['3'];
    q('b1Note').innerHTML = '<ul>' +
      '<li>主數字用新北市加桃園市，因為林口單一細類家數太少：林口區 2019 年以後開、開滿 3 年的店面業態行號一共 ' + fmt(L.n) + ' 家，分到單一細類多半只剩幾十家。林口欄只當對照，不到 30 家標「家數偏少」，不到 10 家直接寫幾家裡幾家還在。</li>' +
      '<li>只算行號（獨資、合夥），不含公司；開店日用稅籍設立日，開店地址在兩市（林口欄是在林口）。停業算還在，搬走照樣追蹤。</li>' +
      '<li>比例是一個範圍：有些已關的店查不到關店日，判不出開滿幾年時還在不在，全算還在是上限，全算關了是下限。</li>' +
      '<li>「跟兩市整體比」把家數少造成的誤差（95% 信賴區間）算進去，兩個範圍不重疊才算明確偏高或偏低。3 年另做七項穩健性檢查（新北桃園分開、排除只辦稅籍的店等），過半方向相同才算；1 年、5 年只看誤差範圍。</li>' +
      '<li>來源：財政部營業稅籍（營業中 ' + M.dates.operating + '、非營業中 ' + M.dates.nonoperating + '、停業 ' + M.dates.suspended + '）與 2023 年 5 月起五份營業中快照，經濟部商業、公司登記與歇業清冊（到 ' + ym(M.dates.registry_end + '-01') + '）。算到 ' + M.dates.surv_end + '。</li></ul>';
  }

  /* ---------- 區塊 2：同業家數 ---------- */
  function b2(c) {
    var z = zone, o = c.op, n = o[z].a, p = per1000(n, z), tp = c.tc.per1000, nm = zName(z);
    var lead = esc(nm) + '現在有 <b>' + fmt(n) + ' 家</b>' + esc(c.c) + '，每千位居民 ' + fmt(p, 2) + ' 家，是新北市加桃園市平均（' + fmt(tp, 2) + ' 家）的 ' + fmt(p / tp, 1) + ' 倍。';
    if (z !== 'ALL') { var pa = per1000(o.ALL.a, 'ALL'); lead += '林口全區是 ' + fmt(o.ALL.a) + ' 家，每千人 ' + fmt(pa, 2) + ' 家，是兩市的 ' + fmt(pa / tp, 1) + ' 倍。'; }
    q('b2Lead').innerHTML = lead;
    var st = [
      [fmt(n), esc(nm) + '家數（行號 ' + fmt(o[z].s) + '、公司與分支 ' + fmt(n - o[z].s) + '）'],
      [fmt(p, 2), esc(nm) + '每千人家數（人口 ' + fmt(zPop(z)) + '）']
    ];
    if (z !== 'ALL') st.push([fmt(per1000(o.ALL.a, 'ALL'), 2), '林口全區每千人家數（' + fmt(o.ALL.a) + ' 家）']);
    st.push([fmt(tp, 2), '新北市加桃園市每千人家數（' + fmt(c.tc.a) + ' 家）']);
    q('b2Stats').innerHTML = st.map(function (x) { return '<div class="stat"><div class="n">' + x[0] + '</div><div class="l">' + x[1] + '</div></div>'; }).join('');
    var six = 0; ['LK01', 'LK02', 'LK03', 'LK05', 'LK06', 'LK07'].forEach(function (k) { six += o[k].a; });
    q('b2Note').innerHTML = '<ul>' +
      '<li>商圈加總：林口全區 ' + fmt(o.ALL.a) + ' 家＝六個主要商圈 ' + fmt(six) + ' 家＋六個商圈以外（選手村社宅、工業區與其他地方）' + fmt(o.OUT.a) + ' 家＋分不到商圈 ' + fmt(o.UNM.a) + ' 家。分不到商圈的是門牌比對不到座標，或在林口頁商家主表建好之後才登記的店。</li>' +
      '<li>家數是 ' + M.dates.operating + ' 營業中的財政部營業稅籍，一個統一編號算一家，行號、公司、分公司與直營門市都算，加盟店是獨立的行號或公司。兩市的家數用同一個口徑。登記不等於實際開店，有些登記在樓上辦公室或住家。</li>' +
      '<li>每千人：林口全區與兩市用內政部 ' + ym(M.dates.pop + '-01') + '底戶籍人口（林口 ' + fmt(M.pop.lk) + ' 人，新北市加桃園市 ' + fmt(M.pop.tc) + ' 人）。各商圈人口是 ' + M.dates.zone_pop + ' 年底各里人口依門牌點分攤（林口頁既有算法），高樓區一個門牌住很多戶，新興商圈的人口可能被低估，每千人家數因此偏高。六個商圈人口合計比全區少，差額住在商圈以外。</li>' +
      '<li>商圈範圍與商家落在哪個商圈，用林口頁的商圈多邊形與商家主表門牌座標。</li></ul>';
  }

  /* ---------- 區塊 3：增減 ---------- */
  function b3(c) {
    var nw = c.lk.new, tn = c.tc.new, cl = c.lk.close, lead = '';
    if (nw) {
      if (nw.np === 0) lead = '林口近三年新開 ' + fmt(nw.n3) + ' 家' + esc(c.c) + '行號，前三年 0 家，算不出倍數。';
      else lead = '林口近三年新開 <b>' + fmt(nw.n3) + ' 家</b>' + esc(c.c) + '行號，前三年 ' + fmt(nw.np) + ' 家，是 ' + fmt(nw.r, 2) + ' 倍' + (tn && tn.r != null ? '；新北市加桃園市同期是 ' + fmt(tn.r, 2) + ' 倍' : '') + '。';
      if (!nw.ok) lead += '兩期合計不到 20 家，幾家店的進出就會讓倍數大幅變動。';
    }
    lead += ymd(M.dates.snap0) + '在林口營業中的 ' + fmt(cl.n0) + ' 家，到 2026 年 12 月初有 <b>' + fmt(cl.closed) + ' 家已歇業</b>' + (cl.n0 && cl.n0 < 30 ? '（家數偏少）' : '') + '。';
    q('b3Lead').innerHTML = lead;
    var A = S.overall.lk;
    function share(x, n) { return n ? fmt(x / n * 100, 1) + '%' : '—'; }
    var h = '<thead><tr><th></th><th>' + esc(c.c) + '</th><th>林口店面業態整體</th></tr></thead><tbody>' +
      '<tr><td>近三年新開（行號）</td><td>' + (nw ? fmt(nw.n3) : '—') + '</td><td>' + fmt(A.new.n3) + '</td></tr>' +
      '<tr><td>前三年新開（行號）</td><td>' + (nw ? fmt(nw.np) : '—') + '</td><td>' + fmt(A.new.np) + '</td></tr>' +
      '<tr><td>近三年÷前三年</td><td>' + (nw && nw.r != null ? fmt(nw.r, 2) + ' 倍' : '—') + '</td><td>' + fmt(A.new.r, 2) + ' 倍</td></tr>' +
      '<tr><td>' + M.dates.snap0 + ' 營業中</td><td>' + fmt(cl.n0) + '</td><td>' + fmt(A.close.n0) + '</td></tr>' +
      '<tr><td>　其後已歇業</td><td>' + fmt(cl.closed) + '<small>' + share(cl.closed, cl.n0) + '</small></td><td>' + fmt(A.close.closed) + '<small>' + share(A.close.closed, A.close.n0) + '</small></td></tr>' +
      '<tr><td>　停業中</td><td>' + fmt(cl.susp) + '</td><td>' + fmt(A.close.susp) + '</td></tr>' +
      '<tr><td>　搬出林口、仍營業</td><td>' + fmt(cl.moved) + '</td><td>' + fmt(A.close.moved) + '</td></tr>' +
      '<tr><td>　還在林口營業</td><td>' + fmt(cl.still) + '</td><td>' + fmt(A.close.still) + '</td></tr>' +
      (A.close.nf ? '<tr><td>　三個稅籍檔都查不到</td><td>' + fmt(cl.nf) + '</td><td>' + fmt(A.close.nf) + '</td></tr>' : '') + '</tbody>';
    q('b3T').innerHTML = h;
    q('b3Note').innerHTML = '<ul>' +
      '<li>這一段只給林口全區：單一商圈、單一細類的開關店常只有幾家。</li>' +
      '<li>新開：近三年是 ' + ym(M.dates.new_w3[0]) + '到 ' + ym(M.dates.new_w3[1]) + '，前三年是 ' + ym(M.dates.new_wp[0]) + '到 ' + ym(M.dates.new_wp[1]) + '；只算行號，開店日用稅籍設立日，開店地址在林口。</li>' +
      '<li>關店：拿 ' + M.dates.snap0 + ' 的全國營業中稅籍快照，找出當時登記在林口、屬於這一類的店（全部組織），再對 ' + M.dates.operating + ' 營業中、' + M.dates.suspended + ' 停業、' + M.dates.nonoperating + ' 非營業中三個檔，看現在的狀態。分類用快照當時的行業代號。期間內新開又關掉的店不在這個數字裡。三個檔都查不到的，可能是 ' + M.dates.nonoperating + ' 以後才歇業。</li>' +
      '<li>來源：財政部營業稅籍（快照取自網際網路檔案館存檔）、經濟部商業與公司登記清冊。</li></ul>';
  }

  /* ---------- 區塊 4：租金 ---------- */
  function b4() {
    var r = S.rent[zone], nm = zName(zone), lead;
    if (!r.n) lead = esc(nm) + '在 591 沒有標出月租的一樓店面出租掛牌。';
    else if (r.n < 5) lead = esc(nm) + '在 591 標出月租的一樓店面出租掛牌只有 <b>' + fmt(r.n) + ' 筆</b>，每坪月租中位數 ' + fmt(r.med) + ' 元，筆數太少，不給範圍。';
    else lead = esc(nm) + '在 591 標出月租的一樓店面出租掛牌有 ' + fmt(r.n) + ' 筆，每坪月租開價中間一半落在 <b>' + fmt(r.p25) + ' 到 ' + fmt(r.p75) + ' 元</b>，中位數 ' + fmt(r.med) + ' 元；最低 ' + fmt(r.min) + ' 元，最高 ' + fmt(r.max) + ' 元。';
    q('b4Lead').innerHTML = lead;
    var rd = r.roads || [];
    q('b4Roads').innerHTML = rd.length ? '<div class="tbl-wrap"><table class="dt st-t"><thead><tr><th>路段（3 筆以上）</th><th>筆數</th><th>每坪月租開價中位數</th></tr></thead><tbody>' +
      rd.map(function (x) { return '<tr><td>' + esc(x.r) + '</td><td>' + fmt(x.n) + '</td><td>' + fmt(x.med) + ' 元</td></tr>'; }).join('') +
      '</tbody></table></div>' + (r.roads_n_small ? '<p class="fine">另有 ' + fmt(r.roads_n_small) + ' 筆在不到 3 筆掛牌的路段，沒有列。</p>' : '') : '';
    var real = r.real && r.real.n ? '實價登錄 ' + ym(M.dates.real_rent_from) + '以來的一樓店面成交月租，中位數每坪 ' + fmt(r.real.med) + ' 元（' + fmt(r.real.n) + ' 筆，含公設的面積）' + (r.real.n < 5 ? '，筆數少' : '') + '。' : '實價登錄 ' + ym(M.dates.real_rent_from) + '以來沒有一樓店面成交月租。';
    q('b4Note').innerHTML = '<ul>' +
      '<li>這是屋主或仲介的開價，不是成交價。掛牌日期 ' + (r.d0 || '—') + ' 到 ' + (r.d1 || '—') + '，' + M.dates.l591_fetched + ' 抓取。另有 ' + fmt(r.n_list - r.n) + ' 筆沒有標月租或坪數，不在計算內。</li>' +
      '<li>591 的坪數是室內使用坪。若換成含公設的面積（扣掉一樓出售掛牌公設比中位數 ' + fmt(M.pub_ratio, 0) + '%），' + (r.n ? '中位數約 ' + fmt(r.med_conv) + ' 元' : '沒有可換算的掛牌') + '。' + real + '</li>' +
      '<li>租金不分業態，同一個商圈所有一樓店面掛牌放在一起算。商圈依林口頁的商圈多邊形，座標由 591 提供，有些只到路段。</li></ul>';
  }

  /* ---------- 區塊 5：答不了的 ---------- */
  function b5() {
    q('b5List').innerHTML = '<ul>' +
      '<li><b>營收</b>：沒有商圈層級的資料。財政部的電子發票開立金額最細只到鄉鎮，業別只有餐飲業、便利商店等大類，也不含不開發票的小店。全區或縣市平均不能代表單一商圈，這裡不拿來代替。</li>' +
      '<li><b>人流</b>：沒有商圈層級的來客數或路過人數資料。</li>' +
      '<li><b>專賣零售不在範圍</b>：' + M.not_sf.map(esc).join('、') + '，照林口頁店面型的既有定義不算（稅籍 481～486 開頭的專賣零售與攤販，以及運動場館），所以選單裡沒有。林口營業中的這些店共 ' + fmt(M.excl_ops) + ' 家。</li>' +
      '<li><b>診所</b>：向衛生局登記、不辦營業稅籍，不在本頁。</li>' +
      '<li><b>店開在幾樓、是不是臨街</b>：稅籍只有地址，不保證是一樓臨街店面；同業家數裡也有登記在樓上的。</li></ul>';
  }

  function render(push) {
    if (!CL[cls]) cls = S.classes[0].c;
    Array.prototype.forEach.call(q('stZone').querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-z') === zone); });
    q('stClass').value = cls;
    var c = CL[cls], nm = zName(zone);
    q('stOvH').textContent = '全覽：' + nm + '的各種店';
    buildOv();
    q('stTitle').innerHTML = esc(nm) + '・' + esc(c.c) + '<small>' + esc(c.g) + '</small>';
    b1(c); b2(c); b3(c); b4(); b5();
    if (push) setUrl();
  }

  fetch('data/site/site.json').then(function (r) { if (!r.ok) throw new Error('site.json'); return r.json(); }).then(function (d) {
    S = d; M = d.meta;
    M.zones.forEach(function (z) { ZN[z.id] = z.name; });
    S.classes.forEach(function (c) { CL[c.c] = c; });
    var p = new URLSearchParams(location.search);
    zone = ZN[p.get('z')] ? p.get('z') : 'ALL';
    cls = CL[p.get('c')] ? p.get('c') : '早餐店';
    var dt = M.dates.operating.split('-');
    q('stEyebrow').textContent = '資料更新 ' + (+dt[0]) + ' 年 ' + (+dt[1]) + ' 月';
    q('stOvNote').innerHTML = '一列一種店。家數、每千人是所選商圈；存活與判定是新北市加桃園市；新設倍數是林口全區。點一列看下面五件事，點欄位名稱可以排序。';
    q('stOvFoot').innerHTML = '「跟整體比」是 3 年後還在的比例跟兩市店面業態整體比；「籠統類」是登記代號寫「其他」的類，店的性質差很多，不比。' +
      '新設倍數標「家數少」的是兩期合計不到 20 家。家數 ' + M.dates.operating + '，人口 ' + ym(M.dates.pop + '-01') + '底；其餘日期見各區塊。' +
      S.classes.filter(function (c) { return c.mixed_pct; }).map(function (c) { return esc(c.c) + '（' + fmt(c.mixed_pct, 1) + '%）'; }).join('、') + '在林口歷來的登記中，有括號內比例的店用的是林口頁定義裡不算店面型的代號，這兩類照整類列。';
    buildPick(); ovEvents(); render(false);
  }).catch(function (e) { console.error('開店選址資料載入失敗', e); q('stTitle').textContent = '資料載入失敗'; });
})();
