/* 林口店面頁「開店選址」（site.html）。數字全部讀 data/site/site.json（~/linkou-shop/scripts/X_site_select.py 產生），這裡只組句子與表格，不手打數字。 */
(function () {
  'use strict';
  function q(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n, d) { if (n === null || n === undefined || isNaN(n)) return '—'; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function pct(x) { return fmt(x, 1) + '%'; }
  function rng(lo, hi) { return lo === hi ? pct(lo) : pct(lo) + ' 到 ' + pct(hi); }
  function orng(s) { return s && s.olo != null ? '加上抽樣誤差：' + fmt(s.olo, 0) + '% 到 ' + fmt(s.ohi, 0) + '%' : ''; }
  function ymd(s) { var p = s.split('-'); return (+p[0]) + ' 年 ' + (+p[1]) + ' 月 ' + (+p[2]) + ' 日'; }
  function ym(s) { var p = s.split('-'); return (+p[0]) + ' 年 ' + (+p[1]) + ' 月'; }
  function ul(items) { return '<ul>' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }
  function src(items) { return '<details class="ind-det st-src"><summary>資料來源與算法</summary><div class="fine">' + ul(items) + '</div></details>'; }
  var VERD = { '明確高於整體': '明確偏高', '明確低於整體': '明確偏低', '分不出': '分不出', '籠統類，不解讀': '代號太雜，不比' };
  function vtxt(v) { return VERD[v] || '—'; }
  function vcls(v) { return v === '明確高於整體' ? 'st-hi' : (v === '明確低於整體' ? 'st-lo' : ''); }
  var FEW = 10;           // 商圈家數 1～9：倍數照給但標不穩
  var LK_FEW = 30;        // 林口對照：不到 30 家標家數偏少，不到 10 家只寫家數
  var SIX = ['LK01', 'LK02', 'LK03', 'LK05', 'LK06', 'LK07'];

  var S, M, ZN = {}, CL = {}, zone = 'ALL', cls = null, sortK = null, sortDir = -1, DEF_C = '早餐店';

  function zName(z) { return ZN[z]; }
  function zPop(z) { return z === 'ALL' ? M.pop.lk : M.pop.zones[z]; }
  function per1000(n, z) { return n / zPop(z) * 1000; }
  function cnt(c, z) { return c.op[z].a; }
  function thinTxt(c) { return '這一類在林口多為公司與分公司（營業中 ' + fmt(c.op.ALL.a) + ' 家裡行號 ' + fmt(c.op.ALL.s) + ' 家），這一段只算行號，' + (c.op.ALL.s ? '行號只占少數，不拿來代表這一類，不列數字。' : '沒有可算的樣本。'); }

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
    { k: 'n', t: '家數', s: function (c) { return cnt(c, zone); } },
    { k: 'p', t: '每千人', s: function (c) { return per1000(cnt(c, zone), zone); } },
    { k: 'x', t: '每千人<br>對兩市倍數', s: function (c) { return per1000(cnt(c, zone), zone) / c.tc.per1000; } },
    { k: 's', t: '3 年後還在', s: function (c) { var s = c.tc.s['3']; return s.lo == null ? null : (s.lo + s.hi) / 2; } },
    { k: 'v', t: '跟兩市整體比<br>（含抽樣誤差）', s: function (c) { var v = c.tc.s['3'].v; return v === '明確高於整體' ? 2 : v === '明確低於整體' ? 0 : v === '分不出' ? 1 : null; } },
    { k: 'r', t: '新設<br>近三年÷前三年', s: function (c) { return c.shop_thin || !c.lk.new ? null : c.lk.new.r; } }
  ];
  function newCell(c) {
    var nw = c.lk.new;
    if (c.shop_thin) return '<small>多為公司，不算</small>';
    if (!nw) return '—';
    if (nw.np === 0) return '<small>前三年 0 家</small>';
    if (nw.n3 === 0) return '<small>近三年 0 家</small>';
    return fmt(nw.r, 2) + ' 倍' + (nw.ok ? '' : '<small>新開太少，倍數不穩</small>');
  }
  function ovRow(c) {
    var s3 = c.tc.s['3'], n = cnt(c, zone), p = per1000(n, zone), x = p / c.tc.per1000;
    var xTxt = n === 0 ? '<small>沒有</small>' : fmt(x, 1) + ' 倍' + (n < FEW ? '<small>家數偏少，倍數不穩</small>' : '');
    return '<tr data-c="' + esc(c.c) + '"' + (c.c === cls ? ' class="on"' : '') + ' tabindex="0">' +
      '<td>' + esc(c.c) + '<small>' + esc(c.g) + '</small></td>' +
      '<td>' + fmt(n) + '</td><td>' + fmt(p, 2) + '</td><td>' + xTxt + '</td>' +
      '<td>' + (s3.lo == null ? '<small>不到 30 家</small>' : rng(s3.lo, s3.hi)) + '</td>' +
      '<td class="' + vcls(s3.v) + '">' + vtxt(s3.v) + '</td><td>' + newCell(c) + '</td></tr>';
  }
  function th2(x) {
    var on = sortK === x.k, arr = on ? (sortDir < 0 ? ' ▼' : ' ▲') : '';
    return '<th data-k="' + x.k + '" role="button" tabindex="0" aria-sort="' + (on ? (sortDir < 0 ? 'descending' : 'ascending') : 'none') + '">' + x.t + arr + '</th>';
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
    var h = '<table class="dt st-ovt"><thead><tr class="st-g"><th rowspan="2">細類</th><th colspan="3">' + esc(zName(zone)) + '</th><th colspan="2">新北市加桃園市</th><th>林口全區</th></tr><tr class="st-g2">' +
      COLS.map(th2).join('') + '</tr></thead><tbody>' + rows.map(ovRow).join('') + '</tbody></table>';
    var w = q('stOv'); w.innerHTML = h;
    var r1 = w.querySelector('tr.st-g'); var hgt = r1.getBoundingClientRect().height;
    Array.prototype.forEach.call(w.querySelectorAll('tr.st-g2 th'), function (t) { t.style.top = (Math.floor(hgt) - 1) + 'px'; });
    var on = w.querySelector('tbody tr.on');
    if (on && (on.offsetTop < w.scrollTop + hgt * 2 || on.offsetTop > w.scrollTop + w.clientHeight - 40)) w.scrollTop = Math.max(0, on.offsetTop - w.clientHeight / 2);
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
  function sm(t) { return t ? '<small>' + t + '</small>' : ''; }
  function tcCell(s) { return s.lo == null ? sm('只有 ' + fmt(s.n) + ' 家，不給比例') : rng(s.lo, s.hi) + sm(fmt(s.n) + ' 家') + sm(orng(s)); }
  function lkCell(c, s, x) {
    if (c.shop_thin) return '—';
    if (!s || !s.n) return '沒有開滿 ' + x + ' 年的店';
    if (s.n < 10) return fmt(s.n) + ' 家裡 ' + (s.alo === s.ahi ? fmt(s.alo) : fmt(s.alo) + ' 到 ' + fmt(s.ahi)) + ' 家還在' + sm('家數偏少');
    return rng(s.lo, s.hi) + sm(fmt(s.n) + ' 家' + (s.n < LK_FEW ? '，家數偏少' : '')) + sm(orng(s));
  }
  function b1(c) {
    var T = S.overall.tc.s, s3 = c.tc.s['3'], lead;
    if (s3.lo == null) lead = '新北市加桃園市 2019 年以後開的' + esc(c.c) + '行號，開滿 3 年的只有 ' + fmt(s3.n) + ' 家，不到 30 家，不給比例。';
    else {
      lead = '新北市加桃園市 2019 年以後開的' + esc(c.c) + '行號，開店 3 年後還在的是 <b>' + rng(s3.lo, s3.hi) + '</b>（開滿 3 年 ' + fmt(s3.n) + ' 家），兩市店面業態整體是 ' + rng(T['3'].lo, T['3'].hi) + '。';
      if (s3.v === '明確高於整體') lead += '加上抽樣誤差後跟整體比，明確偏高。';
      else if (s3.v === '明確低於整體') lead += '加上抽樣誤差後跟整體比，明確偏低。';
      else if (s3.v === '分不出') lead += '加上抽樣誤差後跟整體比是「分不出」，也就是資料不足以判斷是高還是低。';
      else lead += '這一類的登記代號寫的是「其他…」，裡面的店性質差很多，不跟整體比。';
    }
    q('b1Lead').innerHTML = lead;
    var h = '<thead><tr><th>開店後</th><th>兩市還在的比例</th><th>跟兩市整體比<br>（含抽樣誤差）</th><th>兩市整體</th><th>林口全區（對照）<br><small>不判定高低</small></th></tr></thead><tbody>';
    var cards = '';
    ['1', '3', '5'].forEach(function (x) {
      var s = c.tc.s[x], v = s.lo == null ? '—' : vtxt(s.v), all = rng(T[x].lo, T[x].hi) + sm(orng(T[x])), lk = lkCell(c, c.lk.s[x], x);
      h += '<tr><td>' + x + ' 年</td><td>' + tcCell(s) + '</td><td class="' + vcls(s.v) + '">' + v + '</td><td>' + all + '</td><td>' + lk + '</td></tr>';
      cards += '<div class="st-yc"><div class="st-yh">開店 ' + x + ' 年後</div><dl>' +
        '<dt>兩市還在的比例</dt><dd>' + tcCell(s) + '</dd>' +
        '<dt>跟兩市整體比（含抽樣誤差）</dt><dd class="' + vcls(s.v) + '">' + v + '</dd>' +
        '<dt>兩市整體</dt><dd>' + all + '</dd>' +
        '<dt>林口全區（對照，不判定高低）</dt><dd>' + lk + '</dd></dl></div>';
    });
    q('b1T').innerHTML = h + '</tbody>';
    q('b1Cards').innerHTML = cards;
    var th = q('b1Thin'); th.hidden = !c.shop_thin; th.innerHTML = c.shop_thin ? '林口對照欄：' + thinTxt(c) : '';
    var L = S.overall.lk.s['3'];
    q('b1Note').innerHTML = ul([
      '主數字用新北市加桃園市，因為林口單一細類家數太少：林口 2019 年以後開、開滿 3 年的店面業態行號一共只有 ' + fmt(L.n) + ' 家。',
      '林口欄只當對照，不判定高低。不到 30 家標「家數偏少」，換幾家店結果就會差很多；不到 10 家直接寫幾家裡幾家還在。',
      '判定用的是加上抽樣誤差後的範圍（每格第二行），比主範圍寬，所以主範圍沒有重疊也可能標「分不出」。',
      '「我要開某種店」頁的存活率是林口六個主要商圈、2014 年起開的店，這裡是新北市加桃園市、2019 年起開的店，算法與年份都不同。'
    ]) + src([
      '只算行號（獨資、合夥），不含公司。開店日用稅籍設立日，開店地址在兩市（林口欄是在林口）。停業算還在，搬走照樣追蹤。',
      '主範圍：有些已關的店查不到關店日，判不出開滿幾年時還在不在。這些店全算還在是上限，全算關了是下限。',
      '加上抽樣誤差：家數少時比例本身會晃動，用 95% 信賴區間把這個晃動加到上下限外面。',
      '跟兩市整體比：兩個加上抽樣誤差的範圍不重疊，才算明確偏高或偏低。3 年另外換七種算法重算（新北、桃園分開算，排除只辦稅籍的店等），過半方向相同才算；1 年、5 年只看抽樣誤差。',
      '登記代號寫「其他…」的類，裡面的店性質差很多，不跟整體比。',
      '來源：財政部營業稅籍（營業中 ' + M.dates.operating + '、非營業中 ' + M.dates.nonoperating + '、停業 ' + M.dates.suspended + '）與 2023 年 5 月起五份營業中快照；經濟部商業、公司登記與歇業清冊（到 ' + ym(M.dates.registry_end + '-01') + '）。存活算到 ' + M.dates.surv_end + '。'
    ]);
  }

  /* ---------- 區塊 2：同業家數 ---------- */
  function cntSentence(nm, c, n, p, tp) {
    if (n === 0) return esc(nm) + '沒有登記的' + esc(c.c) + '。';
    return esc(nm) + '現在有 <b>' + fmt(n) + ' 家</b>' + esc(c.c) + '，每千位居民 ' + fmt(p, 2) + ' 家，是新北市加桃園市平均（' + fmt(tp, 2) + ' 家）的 ' + fmt(p / tp, 1) + ' 倍' + (n < FEW ? '（家數偏少，倍數不穩）' : '') + '。';
  }
  function b2(c) {
    var z = zone, o = c.op, n = o[z].a, p = per1000(n, z), tp = c.tc.per1000, nm = zName(z);
    var lead = cntSentence(nm, c, n, p, tp);
    if (z !== 'ALL') {
      var na = o.ALL.a, pa = per1000(na, 'ALL');
      lead += na === 0 ? '林口全區也沒有。' : '林口全區是 ' + fmt(na) + ' 家，每千人 ' + fmt(pa, 2) + ' 家，是兩市的 ' + fmt(pa / tp, 1) + ' 倍' + (na < FEW ? '（家數偏少，倍數不穩）' : '') + '。';
    }
    q('b2Lead').innerHTML = lead;
    var st = [
      [fmt(n), esc(nm) + '家數（行號 ' + fmt(o[z].s) + '、公司與分支 ' + fmt(n - o[z].s) + '）'],
      [fmt(p, 2), esc(nm) + '每千人家數（人口 ' + fmt(zPop(z)) + '）']
    ];
    if (z !== 'ALL') st.push([fmt(per1000(o.ALL.a, 'ALL'), 2), '林口全區每千人家數（' + fmt(o.ALL.a) + ' 家）']);
    st.push([fmt(tp, 2), '新北市加桃園市每千人家數（' + fmt(c.tc.a) + ' 家）']);
    q('b2Stats').innerHTML = st.map(function (x) { return '<div class="stat"><div class="n">' + x[0] + '</div><div class="l">' + x[1] + '</div></div>'; }).join('');
    var six = 0; SIX.forEach(function (k) { six += o[k].a; });
    q('b2Note').innerHTML = ul([
      '林口全區 ' + fmt(o.ALL.a) + ' 家＝六個主要商圈 ' + fmt(six) + ' 家＋六個商圈以外（選手村社宅、工業區與其他地方）' + fmt(o.OUT.a) + ' 家＋分不到商圈的 ' + fmt(o.UNM.a) + ' 家（門牌比對不到座標，或最近才登記）。',
      '家數包含行號、公司、分公司與直營門市，也包含登記在樓上的店。「我要開某種店」頁只算一樓與沒寫樓層的店，家數會略少。',
      '各商圈人口是推估值，高樓區可能被低估，新興商圈的每千人家數因此偏高。'
    ]) + src([
      '家數是 ' + M.dates.operating + ' 營業中的財政部營業稅籍，一個統一編號算一家；加盟店是獨立的行號或公司。兩市的家數用同一個口徑。登記不等於實際開店。',
      '林口全區與兩市的人口用內政部 ' + ym(M.dates.pop + '-01') + '底戶籍人口：林口 ' + fmt(M.pop.lk) + ' 人，新北市加桃園市 ' + fmt(M.pop.tc) + ' 人。',
      '各商圈人口是 ' + M.dates.zone_pop + ' 年底各里人口，依門牌點落在哪個商圈分攤（林口頁既有算法）。高樓區一個門牌住很多戶，所以會低估。六個商圈人口合計比全區少，差額住在商圈以外。',
      '商家落在哪個商圈，用林口頁的商圈範圍與商家主表的門牌座標判定。商家主表建好之後才登記的店沒有座標，算「分不到商圈」。'
    ]);
  }

  /* ---------- 區塊 3：增減 ---------- */
  function b3(c) {
    var nw = c.lk.new, tn = c.tc.new, cl = c.lk.close, lead = '林口全區（不分商圈）';
    if (c.shop_thin) lead += '新開家數：' + thinTxt(c);
    else if (nw) {
      if (nw.np === 0) lead += '近三年新開 ' + fmt(nw.n3) + ' 家' + esc(c.c) + '行號，前三年 0 家，算不出倍數。';
      else if (nw.n3 === 0) lead += '近三年新開 0 家' + esc(c.c) + '行號，前三年 ' + fmt(nw.np) + ' 家。';
      else lead += '近三年新開 <b>' + fmt(nw.n3) + ' 家</b>' + esc(c.c) + '行號，前三年 ' + fmt(nw.np) + ' 家，是 ' + fmt(nw.r, 2) + ' 倍' + (nw.ok ? '' : '（兩期合計只有 ' + fmt(nw.n3 + nw.np) + ' 家）') + '。';
      if (tn && tn.r != null && nw.np > 0 && nw.n3 > 0) lead += '新北市加桃園市同期是 ' + fmt(tn.r, 2) + ' 倍。';
    }
    lead += ymd(M.dates.snap0) + '在林口營業中的 ' + fmt(cl.n0) + ' 家，到 2026 年 12 月初有 <b>' + fmt(cl.closed) + ' 家已歇業</b>。';
    q('b3Lead').innerHTML = lead;
    var A = S.overall.lk;
    function share(x, n) { return n ? sm(fmt(x / n * 100, 1) + '%') : ''; }
    function ratioTxt(w) { return !w ? '—' : (w.np === 0 ? '前三年 0 家' : (w.n3 === 0 ? '近三年 0 家' : fmt(w.r, 2) + ' 倍')); }
    var mine = c.shop_thin ? null : nw;
    var h = '<thead><tr><th></th><th>' + esc(c.c) + '</th><th>林口店面業態整體</th></tr></thead><tbody>' +
      '<tr><td>近三年新開（行號）</td><td>' + (mine ? fmt(mine.n3) : '—') + '</td><td>' + fmt(A.new.n3) + '</td></tr>' +
      '<tr><td>前三年新開（行號）</td><td>' + (mine ? fmt(mine.np) : '—') + '</td><td>' + fmt(A.new.np) + '</td></tr>' +
      '<tr><td>近三年÷前三年</td><td>' + ratioTxt(mine) + '</td><td>' + ratioTxt(A.new) + '</td></tr>' +
      '<tr><td>' + M.dates.snap0 + ' 營業中</td><td>' + fmt(cl.n0) + '</td><td>' + fmt(A.close.n0) + '</td></tr>' +
      '<tr><td>　其後已歇業</td><td>' + fmt(cl.closed) + share(cl.closed, cl.n0) + '</td><td>' + fmt(A.close.closed) + share(A.close.closed, A.close.n0) + '</td></tr>' +
      '<tr><td>　停業中</td><td>' + fmt(cl.susp) + '</td><td>' + fmt(A.close.susp) + '</td></tr>' +
      '<tr><td>　搬出林口、仍營業</td><td>' + fmt(cl.moved) + '</td><td>' + fmt(A.close.moved) + '</td></tr>' +
      '<tr><td>　還在林口營業</td><td>' + fmt(cl.still) + '</td><td>' + fmt(A.close.still) + '</td></tr>' +
      (A.close.nf ? '<tr><td>　三個稅籍檔都查不到</td><td>' + fmt(cl.nf) + '</td><td>' + fmt(A.close.nf) + '</td></tr>' : '') + '</tbody>';
    q('b3T').innerHTML = h;
    q('b3Note').innerHTML = ul([
      '這一段不分商圈，因為單一商圈、單一細類的開關店常只有幾家。',
      '歇業比例是 ' + ym(M.dates.snap0) + '營業中的店到現在的狀態，跟區塊 1「新開的店幾年後還在」算法不同，不能互相換算。',
      '期間內開了又關的店不在歇業數裡。'
    ]) + src([
      '新開：近三年是 ' + ym(M.dates.new_w3[0]) + '到 ' + ym(M.dates.new_w3[1]) + '，前三年是 ' + ym(M.dates.new_wp[0]) + '到 ' + ym(M.dates.new_wp[1]) + '。只算行號，開店日用稅籍設立日，開店地址在林口。',
      '歇業：拿 ' + M.dates.snap0 + ' 的全國營業中稅籍快照，找出當時登記在林口、屬於這一類的店（行號、公司、分支都算，分類用當時的行業代號），再對 ' + M.dates.operating + ' 營業中、' + M.dates.suspended + ' 停業、' + M.dates.nonoperating + ' 非營業中三個檔看現在的狀態。',
      '三個檔都查不到的，可能是 ' + M.dates.nonoperating + ' 以後才歇業。',
      '來源：財政部營業稅籍（快照取自網際網路檔案館存檔）、經濟部商業與公司登記清冊。'
    ]);
  }

  /* ---------- 區塊 4：租金 ---------- */
  function b4() {
    var r = S.rent[zone], nm = zName(zone), lead;
    if (!r.n) lead = esc(nm) + '在 591 沒有標出月租的一樓店面出租掛牌。';
    else if (r.n < 5) lead = esc(nm) + '在 591 標出月租的一樓店面出租掛牌只有 <b>' + fmt(r.n) + ' 筆</b>，筆數太少，不給中位數。';
    else lead = esc(nm) + '在 591 標出月租的一樓店面出租掛牌有 ' + fmt(r.n) + ' 筆，每坪月租開價中位數 <b>' + fmt(r.med) + ' 元</b>，中間一半落在 ' + fmt(r.p25) + ' 到 ' + fmt(r.p75) + ' 元。';
    q('b4Lead').innerHTML = lead;
    var re = r.real || { n: 0 }, from = ym(M.dates.real_rent_from);
    q('b4Real').innerHTML = !re.n ? '實價登錄 ' + from + '以來，' + esc(nm) + '沒有一樓店面成交月租。' :
      (re.n < 5 ? '實價登錄 ' + from + '以來，' + esc(nm) + '的一樓店面成交月租只有 ' + fmt(re.n) + ' 筆，不給中位數。' :
        '實價登錄 ' + from + '以來，' + esc(nm) + '的一樓店面成交月租中位數每坪 <b>' + fmt(re.med) + ' 元</b>（' + fmt(re.n) + ' 筆）。');
    var rd = r.n >= 5 ? (r.roads || []) : [];
    q('b4Roads').innerHTML = rd.length ? '<div class="tbl-wrap"><table class="dt st-t"><thead><tr><th>路段（3 筆以上）</th><th>筆數</th><th>每坪月租開價中位數</th></tr></thead><tbody>' +
      rd.map(function (x) { return '<tr><td>' + esc(x.r) + '</td><td>' + fmt(x.n) + '</td><td>' + fmt(x.med) + ' 元</td></tr>'; }).join('') +
      '</tbody></table></div><p class="fine">' + (zone === 'ALL' ? '路段表含林口全區的掛牌。' : '同一條路只算落在' + esc(nm) + '內的掛牌，跨商圈的路在別的商圈數字會不同。') +
      (r.roads_n_small ? '另有 ' + fmt(r.roads_n_small) + ' 筆在不到 3 筆掛牌的路段，沒有列。' : '') + '</p>' : '';
    q('b4Note').innerHTML = ul([
      '開價是現在掛出來的價格，成交通常較低。',
      '實價登錄是 ' + from + '以來的成交，時點與坪數算法都不同，兩個數字不能直接相減。',
      '租金不分業態，同一個商圈的一樓店面掛牌放在一起算。'
    ]) + src([
      '591 一樓店面出租掛牌，' + M.dates.l591_fetched + ' 抓取' + (r.n ? '，掛牌日期 ' + r.d0 + ' 到 ' + r.d1 : '') + '。另有 ' + fmt(r.n_list - r.n) + ' 筆沒有標月租或坪數，不在計算內。',
      '只給中位數與中間一半的範圍，最高、最低的掛牌可能是特殊物件，不列。',
      '商圈依林口頁的商圈範圍判定，座標由 591 提供，有些只到路段。',
      '實價登錄：內政部不動產成交案件實際資訊，一樓店面租賃，' + from + '以來，取自林口頁既有彙總。'
    ]);
  }

  /* ---------- 區塊 5：答不了的 ---------- */
  function b5() {
    q('b5List').innerHTML = ul([
      '<b>營收</b>：沒有商圈層級的資料。財政部的電子發票開立金額最細只到鄉鎮，業別只有餐飲業、便利商店等大類，也不含不開發票的小店。全區或縣市平均不能代表單一商圈，這裡不拿來代替。',
      '<b>人流</b>：沒有商圈層級的來客數或路過人數資料。',
      '<b>專賣店型的零售不在範圍</b>：3C 通訊、五金、寵物用品、花店、汽機車與零件、加油站與瓦斯等專賣店，還有零售攤販與運動場館，照林口頁店面型的定義不算，選單裡沒有。林口營業中的這些店共 ' + fmt(M.excl_ops) + ' 家。',
      '<b>診所</b>：向衛生局登記、不辦營業稅籍，不在本頁。',
      '<b>店開在幾樓、是不是臨街</b>：稅籍只有地址，不保證是一樓臨街店面；同業家數裡也有登記在樓上的。'
    ]);
  }

  function render(push) {
    if (!CL[cls]) cls = DEF_C;
    Array.prototype.forEach.call(q('stZone').querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-z') === zone); });
    q('stClass').value = cls;
    var c = CL[cls], nm = zName(zone);
    q('stOvH').textContent = '全覽：' + nm + '的各種店';
    buildOv();
    q('stTitle').innerHTML = esc(nm) + '・' + esc(c.c) + '<small>' + esc(c.g) + '</small>';
    b1(c); b2(c); b3(c); b4(); b5();
    if (push) { q('stWarn').hidden = true; setUrl(); }
  }

  fetch('data/site/site.json').then(function (r) { if (!r.ok) throw new Error('site.json'); return r.json(); }).then(function (d) {
    S = d; M = d.meta;
    M.zones.forEach(function (z) { ZN[z.id] = z.name; });
    S.classes.forEach(function (c) { CL[c.c] = c; });
    var p = new URLSearchParams(location.search), warn = [];
    var pz = p.get('z'), pc = p.get('c');
    zone = ZN[pz] ? pz : 'ALL';
    cls = CL[pc] ? pc : DEF_C;
    if (pz !== null && !ZN[pz]) warn.push('找不到這個商圈，改顯示林口全區。');
    if (pc !== null && !CL[pc]) warn.push('找不到這個細類，改顯示' + DEF_C + '。');
    if (warn.length) { q('stWarn').textContent = warn.join(''); q('stWarn').hidden = false; }
    var dt = M.dates.operating.split('-');
    q('stEyebrow').textContent = '資料更新 ' + (+dt[0]) + ' 年 ' + (+dt[1]) + ' 月';
    q('stOvNote').innerHTML = '一列一種店，點一列看下面五件事，點欄位名稱可以排序。「分不出」指資料不足以判斷是高還是低。<span class="st-swipe">表格可左右滑動。</span>';
    q('stOvFoot').innerHTML = '「跟兩市整體比」看的是 3 年後還在的比例；登記代號寫「其他…」的類，裡面的店性質差很多，標「代號太雜，不比」。' +
      '商圈家數不到 ' + FEW + ' 家時倍數不穩。新設倍數只算行號，林口行號不到 ' + M.shop_thin_rule.min_shop + ' 家或不到全部的 ' + fmt(M.shop_thin_rule.min_share * 100, 0) + '% 的類標「多為公司，不算」。' +
      '家數 ' + M.dates.operating + '，人口 ' + ym(M.dates.pop + '-01') + '底；其餘日期見各區塊。' +
      S.classes.filter(function (c) { return c.mixed_pct; }).map(function (c) { return esc(c.c) + '（' + fmt(c.mixed_pct, 1) + '%）'; }).join('、') + '在林口歷來的登記中，有括號內比例的店用的是林口頁定義裡不算店面型的代號，這兩類照整類列。';
    buildPick(); ovEvents(); render(false);
    if (warn.length) setUrl();
  }).catch(function (e) { console.error('開店選址資料載入失敗', e); q('stTitle').textContent = '資料載入失敗'; });
})();
