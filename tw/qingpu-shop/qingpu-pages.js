/* 青埔店面頁三種子頁：看某個商圈（area.html）、我要開某種店（industry.html）、全螢幕地圖（map.html）。
   資料（QP.D）、畫圖與表格函式、地圖與選址工具都來自 qingpu.js 匯出的 window.QP，這裡只放三頁的組裝與互動。數字全部讀 data/*.json，不在這裡手打。
   留給別組的位置：<section data-slot="survival">（開店存活率，data/deep/survival.json）與 <section data-slot="qp01">（站前 QP01 專題，data/deep/qp01.json）。
   資料檔存在（slots.json 標 true）而且有人註冊了畫法 QP.slots.survival／QP.slots.qp01 = function (box, data, ctx) { ...; return true; } 才會顯示，
   ctx 是 { view: 'area', id: 'QP01' } 或 { view: 'industry', cat: '餐飲', sub: 0 }（sub＝-1 是整個業態）。沒檔或沒人註冊，整段維持隱藏。 */
(function () {
  'use strict';
  var QP = window.QP, VIEW = document.body.getAttribute('data-view');
  if (!QP || ['area', 'industry', 'map'].indexOf(VIEW) < 0) return;
  var fmt = QP.fmt, esc = QP.esc, sgn = QP.sgn, sum = QP.sum, COL = QP.COL, ZC = QP.ZC, SC = QP.SC, D = QP.D, jget = QP.jget;
  var BIZCOL = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6'];
  var OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  var ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者';
  var TIERC = ['#211d18', '#c2410c', '#2563eb', '#a8a29e'];   /* 已完成、施工中、已核定／招商（含結果查不到）、提案 */
  var TIERN = ['已完成、已開幕', '施工中', '已核定、招商中，或結果查不到', '提案、研議中'];
  var ZONES = ['A18', 'A19', 'A17'];
  QP.slots = QP.slots || {};
  /* 站前專題：只有 QP01 單頁放；開店存活率：商圈單頁放行號的 3 年上下界、行業頁放業態或細類的 3、5 年上下界 */
  QP.slots.qp01 = function (box, data, ctx) {
    if (ctx.view !== 'area' || ctx.id !== 'QP01') return false;
    box.innerHTML = '<h3 class="sub-h">站前專題：站前的一樓店面只能在東側買，北段最貴</h3><div id="arQp01Inner"></div>';
    QP.deep.renderQp01(q('arQp01Inner'), data, { prefix: 'arQp01' });
    return true;
  };
  QP.slots.survival = function (box, data, ctx) {
    if (ctx.view === 'area') return QP.deep.survArea(box, data, D.summary, ctx.id);
    return QP.deep.survIndustry(box, data, ctx.cat, ctx.sub >= 0 ? ctx.subName : null);
  };

  function q(id) { return document.getElementById(id); }
  function qs() { return new URLSearchParams(location.search); }
  function setUrl(params, push) {
    try { (push ? history.pushState : history.replaceState).call(history, null, '', '?' + params); } catch (e) { /* 分享站或檔案開啟時可能不能改網址 */ }
  }
  function tileMap(id, wheel) {
    var map = L.map(id, { preferCanvas: true, scrollWheelZoom: !!wheel });
    L.tileLayer(OSM, { maxZoom: 19, referrerPolicy: 'strict-origin', attribution: ATTR }).addTo(map);
    return map;
  }
  function polys(g) { return g.type === 'Polygon' ? [g.coordinates] : g.coordinates; }
  function centroid(ring) {
    var a = 0, cx = 0, cy = 0;
    for (var i = 0; i < ring.length - 1; i++) { var c = ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]; a += c; cx += (ring[i][0] + ring[i + 1][0]) * c; cy += (ring[i][1] + ring[i + 1][1]) * c; }
    return [cx / (3 * a), cy / (3 * a)];
  }
  /* 商圈範圍的內部點：重心在多邊形外（凹形）時，改用格點裡離重心最近的內部點 */
  function repPoint(g) {
    var ps = polys(g), ring = ps[0][0];
    ps.forEach(function (p) { if (p[0].length > ring.length) ring = p[0]; });
    var c = centroid(ring), lat = c[1], lon = c[0];
    if (QP.inGeom(lat, lon, g)) return [lat, lon];
    var xs = ring.map(function (p) { return p[0]; }), ys = ring.map(function (p) { return p[1]; }), best = null;
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    for (var i = 0; i <= 40; i++) for (var j = 0; j <= 40; j++) {
      var x = x0 + (x1 - x0) * i / 40, y = y0 + (y1 - y0) * j / 40;
      if (!QP.inGeom(y, x, g)) continue;
      var d = Math.pow(x - lon, 2) + Math.pow(y - lat, 2);
      if (!best || d < best[0]) best = [d, y, x];
    }
    return best ? [best[1], best[2]] : [lat, lon];
  }
  function segD(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
    return Math.sqrt(Math.pow(px - ax - t * dx, 2) + Math.pow(py - ay - t * dy, 2));
  }
  function edgeDist(lat, lon, g) {   /* 點到商圈邊界的公尺數（邊界頂點少，要算到線段） */
    var kx = Math.cos(lat * Math.PI / 180) * 111320, ky = 110540, m = 1e9;
    polys(g).forEach(function (pl) { var r = pl[0]; for (var i = 0; i < r.length; i++) { var j = (i + 1) % r.length;
      m = Math.min(m, segD(lon * kx, lat * ky, r[i][0] * kx, r[i][1] * ky, r[j][0] * kx, r[j][1] * ky)); } });
    return m;
  }
  function noData(box, msg) { box.innerHTML = '<div class="fine">' + msg + '</div>'; }

  /* 留給別組的位置：slots.json 標了有檔才去讀，不讓瀏覽器對不存在的檔案報 404 */
  var SLOTS = null;
  function slotFlags() {
    if (!SLOTS) SLOTS = jget('slots.json').catch(function () { return {}; });
    return SLOTS;
  }
  function fillSlot(name, box, ctx) {
    box.hidden = true; box.innerHTML = '';
    slotFlags().then(function (fl) {
      if (!fl[name]) return null;
      return jget('deep/' + name + '.json');
    }).then(function (data) {
      if (!data) return;
      var fn = QP.slots[name], ok = false;
      box.hidden = false;   /* 先顯示再畫，地圖與圖表才量得到寬度 */
      if (typeof fn === 'function') { try { ok = fn(box, data, ctx) !== false; } catch (e) { console.error('slot ' + name, e); } }
      document.dispatchEvent(new CustomEvent('qp:slot', { detail: { name: name, data: data, ctx: ctx, box: box } }));
      if (!(ok && box.innerHTML)) { box.hidden = true; box.innerHTML = ''; }
    }).catch(function (e) { console.error('slot ' + name, e); });
  }

  /* ================= 看某個商圈 ================= */
  function bootArea() {
    Promise.all([jget('area_roads.json'),
      fetch('index.html').then(function (r) { if (!r.ok) throw new Error('index.html'); return r.text(); }).then(function (t) { return new DOMParser().parseFromString(t, 'text/html'); }).catch(function () { return null; })
    ]).then(function (a) {
      var AR = a[0], DOC = a[1], S = D.summary, C = D.charts, SUBS = S.order, ZOF = S.zone_of;
      if (DOC) QP.fillValues(DOC);   /* 商圈卡片的數字跟主頁用同一套算法填 */
      var IDS = ZONES.concat(SUBS), cur = null, map = null, rpMode = '2016後完工', rd = Math.round;
      var geom = {}; D.areas.features.forEach(function (f) { geom[f.properties.id] = f.geometry; });
      function isZone(k) { return ZONES.indexOf(k) >= 0; }
      function subsOf(k) { return isZone(k) ? SUBS.filter(function (s) { return ZOF[s] === k; }) : [k]; }
      function zoneOf(k) { return isZone(k) ? k : ZOF[k]; }
      function dispName(k) { return isZone(k) ? S.zone_name[k] : k + ' ' + S.rows[k].name.replace(/（.*/, ''); }
      function inArea(lat, lon, k) { return subsOf(k).some(function (s) { return QP.inGeom(lat, lon, geom[s]); }); }
      function dist(lat, lon, k) { return Math.min.apply(null, subsOf(k).map(function (s) { return edgeDist(lat, lon, geom[s]); })); }
      var heroBox = null;
      function heroCur(k) {
        if (!heroBox) return;
        var on = subsOf(k);
        Array.prototype.forEach.call(heroBox.querySelectorAll('[data-a]'), function (el) {
          var is = on.indexOf(el.getAttribute('data-a')) >= 0;
          if (el.tagName.toLowerCase() === 'text') { el.classList.toggle('hm-lcur', is); el.classList.toggle('hm-ldim', !is); }
          else { el.classList.toggle('hm-cur', is); el.classList.toggle('hm-dim', !is); }
        });
      }
      /* 價格欄位：樣本夠就給數字，不夠寫「樣本不足」 */
      function tierIdx(t) { return /^(已完成|已開幕)/.test(t) ? 0 : /^施工/.test(t) ? 1 : /^(提案|研議)/.test(t) ? 3 : 2; }
      function shortName(n) { return n.replace(/（.*/, ''); }
      var FUT = D.fut;
      function futInside(x, k) {
        var m = /^(QP\d\d)/.exec(x.ta || ''); if (!x.inside || !m) return false;
        return k === m[1] || k === ZOF[m[1]];
      }
      function futBlock(k, name) {
        var ins = FUT.filter(function (x) { return futInside(x, k); }), ids = {}; ins.forEach(function (x) { ids[x.id] = 1; });
        var near = FUT.filter(function (x) { return !ids[x.id] && x.pt && x.lat && dist(x.lat, x.lon, k) <= 500; });
        var order = function (x, y) { return tierIdx(x.tier) - tierIdx(y.tier); };
        ins.sort(order); near.sort(order);
        function li(x) {
          var claim = x.t_claim && x.t_claim !== '—' ? '（業者或新聞：' + esc(x.t_claim) + '）' : '';
          return '<li><span class="fut-dot" style="background:' + TIERC[tierIdx(x.tier)] + '"></span><b>' + esc(x.name) + '</b><br><small>' + esc(x.tier) + '：' + esc(x.t_off) + claim + '</small></li>';
        }
        var h = '';
        if (ins.length) h += '<h4 class="ar-fut-k">商圈裡</h4><ul class="ar-fut">' + ins.map(li).join('') + '</ul>';
        if (near.length) h += '<h4 class="ar-fut-k">附近 500 公尺內</h4><ul class="ar-fut">' + near.map(li).join('') + '</ul>';
        if (!h) h = '<p class="fine">商圈裡和附近 500 公尺內都沒有查到的建設。</p>';
        var nopos = FUT.filter(function (x) { return x.inside && !/^QP\d\d/.test(x.ta || ''); });
        if (nopos.length) h += '<p class="fine">另有 ' + nopos.length + ' 項在特定區內、但還沒定位到商圈的建設（' + nopos.map(function (x) { return esc(shortName(x.name)); }).join('、') + '），在<a href="index.html#future">完整報告</a>。</p>';
        var head = ins.length ? name + '裡有 ' + ins.length + ' 項建設' + (near.length ? '，附近還有 ' + near.length + ' 項' : '') : name + '裡沒有查到的建設' + (near.length ? '，附近有 ' + near.length + ' 項' : '');
        return { h: h, head: head, pts: ins.concat(near).filter(function (x) { return x.pt && x.lat; }) };
      }
      function futPopup(x) {
        return '<b>' + esc(x.name) + '</b><br>' + esc(x.tier) + '<br>官方時間：' + esc(x.t_off) + (x.t_claim && x.t_claim !== '—' ? '<br>業者或新聞說法：' + esc(x.t_claim) : '') + '<br>' +
          x.urls.map(function (u, i) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener">來源 ' + (i + 1) + '</a>'; }).join('　') + '<br><i>' + esc(x.geo_note || '座標為概略位置') + '</i>';
      }
      function heat(title, ord, years, data, mx) {
        var h = '<div class="heat"><div class="heat-t">' + title + '</div><table><thead><tr><th></th>' + years.map(function (y) { return '<th>' + y + '</th>'; }).join('') + '<th class="tot">合計</th></tr></thead><tbody>';
        ord.forEach(function (k) {
          var tot = sum(data[k]);
          h += '<tr><td class="an"><span class="chip" style="background:' + COL[k] + '"></span>' + esc(k) + '</td>';
          data[k].forEach(function (v) {
            if (!v) { h += '<td class="z">–</td>'; return; }
            var t = v / mx, c = [242, 235, 222], z = [96, 66, 38];
            h += '<td style="background:rgb(' + c.map(function (x, i) { return Math.round(x + (z[i] - x) * t); }).join(',') + ');color:' + (t > 0.5 ? '#fff' : QP.INK) + '">' + fmt(v) + '</td>';
          });
          h += '<td class="tot">' + (tot ? fmt(tot) : '–') + '</td></tr>';
        });
        return h + '</tbody></table></div>';
      }
      function dispose() {
        QP.charts.slice().forEach(function (c) { try { c.dispose(); } catch (e) { /* 已經移除 */ } });
        QP.charts.length = 0;
        ['ar1', 'ar2', 'ar3'].forEach(function (id) { var el = q(id); if (el) el.style.height = ''; });
        if (map) { map.remove(); map = null; }
      }
      function barChart(id, years, data, col, unit, peak) {
        var narrow = window.innerWidth < 700, mx = Math.max.apply(null, data.concat([0])), n = years.length;
        QP.mk(id, { tooltip: QP.tip(unit, function (p) { return p.axisValueLabel + ' 年'; }), grid: { left: 40, right: 16, top: 24, bottom: 28 },
          xAxis: QP.xAx({ data: years, axisLabel: { color: QP.MUTED, fontSize: 11, interval: function (j) { return j === 0 || j === n - 1 || (!narrow && j % 2 === 0); } } }),
          yAxis: QP.yAx({ minInterval: 1 }),
          series: [{ type: 'bar', barMaxWidth: 20, itemStyle: { color: col, borderRadius: [4, 4, 0, 0] }, name: '家數',
            data: data.map(function (v) { var o = { value: v }; if (v < 0) o.itemStyle = { color: '#dc2626', borderRadius: [0, 0, 4, 4] }; if (peak && v === mx && mx > 0) o.label = { show: true, position: 'top', color: QP.INK, fontSize: 11, fontWeight: 600, formatter: String(v) }; return o; }) }] }, narrow ? 200 : 220);
      }
      function pbars(items, mx) {
        return '<div class="rp">' + items.map(function (r) {
          return '<div class="rp-r"><span class="rp-n">' + esc(r.road) + '</span><span class="rp-b"><i style="width:' + (r.v / mx * 100).toFixed(1) + '%;background:' + r.col + '"></i></span><b>' + fmt(r.v, 1) + ' 萬</b><span class="rp-s">' + r.n + ' 筆</span></div>';
        }).join('') + '</div>';
      }
      function priceRows(k, mode) {
        var P = D.road['路段表'], pr = {}; AR.price_roads.forEach(function (x) { pr[x.road] = x; });
        function ok(r) { return r[mode + '_n'] >= 5 && r[mode + '_med']; }
        var all = P.filter(ok), mx = Math.max.apply(null, all.map(function (r) { return r[mode + '_med'] / 1e4; }).concat([1]));
        var mine = all.filter(function (r) { return isZone(k) ? r['主要大區'] === k : (pr[r.road] && pr[r.road].sub === k); })
          .map(function (r) { return { road: r.road, v: r[mode + '_med'] / 1e4, n: r[mode + '_n'], col: ZC[r['主要大區']] || '#8c8478' }; })
          .sort(function (x, y) { return y.v - x.v; });
        return { rows: mine, mx: mx };
      }
      function drawRp() {
        Array.prototype.forEach.call(document.querySelectorAll('#roadPriceSwitch button'), function (b) { b.classList.toggle('on', b.getAttribute('data-fl') === rpMode); });
        var k = cur, r = S.rows[k], pm = priceRows(k, rpMode), c = COL[k];
        var h = '<div class="rh-wrap"><div class="rhc"><div class="rhc-h"><span class="chip" style="background:' + c + '"></span>' + esc(dispName(k)) + '</div>' +
          '<div class="rhc-k">' + (r.sale_ok ? '整個商圈 2016 年後完工的一樓店面每坪 ' + fmt(r.sale_med) + ' 萬（' + fmt(r.sale_n) + ' 筆）' : '整個商圈 2016 年後完工的一樓店面成交只有 ' + fmt(r.sale_n) + ' 筆，不到 10 筆') + '</div>';
        h += pm.rows.length ? pbars(pm.rows, pm.mx) : '<div class="rhc-z">沒有一條路有 5 筆以上成交。</div>';
        q('roadPrice').innerHTML = h + '</div></div>';
      }
      function show(k) {
        if (IDS.indexOf(k) < 0) k = IDS[0];
        dispose(); cur = k;
        heroCur(k);
        var r = S.rows[k], col = COL[k], zk = zoneOf(k), name = dispName(k), subs = subsOf(k), zlev = isZone(k);
        Array.prototype.forEach.call(document.querySelectorAll('#arPillsZ .pill, #arPillsS .pill'), function (el) { var on = el.getAttribute('data-a') === k; el.classList.toggle('on', on); if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); });

        /* 商圈卡片：單一來源是 index.html 的 .area-card（數字用 qingpu.js 同一套算法填） */
        var box = q('arCard'), zcard = DOC ? DOC.querySelector('.area-card[data-a="' + zk + '"]') : null;
        box.style.borderLeftColor = col;
        if (zcard && (zlev || k === 'QP07')) {
          box.innerHTML = zcard.innerHTML;
          var h3 = box.querySelector('h3'); if (h3) h3.textContent = h3.textContent;
        } else if (zcard) {
          var li = null;
          Array.prototype.forEach.call(zcard.querySelectorAll('li'), function (x) { var ak = x.querySelector('.akey'); if (ak && ak.textContent.trim() === k) li = x; });
          box.innerHTML = '<h3>' + esc(name) + '</h3><div class="claim">屬於 <a href="area.html?a=' + zk + '" data-a="' + zk + '">' + esc(S.zone_name[zk]) + '</a></div><ul>' + (li ? li.innerHTML.replace(/<a [^>]*class="akey-a"[^>]*>(.*?)<\/a>/g, '$1').replace(/^/, '<li>') + '</li>' : '') + '</ul>';
        } else box.innerHTML = '<h3>' + esc(name) + '</h3><p class="fine">商圈說明讀取失敗，請看<a href="index.html#areas">完整報告</a>。</p>';

        /* 關鍵數字 */
        var f5 = C.fig5, i21 = f5.years.indexOf(2021), net2125 = sum(f5.net_exinv[k].slice(i21));
        if (net2125 !== r.shops_new2125_exinv - r.shops_close2125_exinv) console.error('淨增對不上 summary：' + k);
        var done = sum(C.fig1.data[k]);
        if (done !== r.new10_bld) console.error('完工棟數對不上 summary：' + k);
        var stats = [
          [fmt(r.pop25), '人口（2025 年底），比 2019 年底 ' + sgn(r.pop_chg_19_25, 0) + '%'],
          [fmt(r.shops_alive_exinv), '店面型商家（營業中），每千位居民 ' + fmt(r.shops_per1000_exinv, 1) + ' 家'],
          [sgn(net2125), '2021～2025 年店面型商家新設減關閉的淨增'],
          [fmt(r.new10_bld) + ' 棟', '2016 年後完工或預售、一樓有店面的大樓，其中已完工、非預售案 ' + fmt(r.new10_bld_done) + ' 棟'],
          r.sale_ok ? [fmt(r.sale_med) + ' 萬', '2016 年後完工一樓店面成交中位數每坪（' + fmt(r.sale_n) + ' 筆）'] : ['樣本不足', '2016 年後完工一樓店面成交只有 ' + fmt(r.sale_n) + ' 筆，不到 10 筆'],
          r.rent_ok ? [fmt(r.rent_med) + ' 元', '一樓店面月租中位數每坪（' + fmt(r.rent_n) + ' 筆）'] : ['樣本不足', '一樓店面租賃只有 ' + fmt(r.rent_n) + ' 筆，不到 10 筆'],
          r.yield_ok ? [fmt(r.yield_med, 2) + '%', '毛報酬率（成交與租賃配對 ' + fmt(r.yield_n) + ' 筆）'] : ['樣本不足', '成交與租賃配對只有 ' + fmt(r.yield_n) + ' 筆，不到 10 筆'],
          [fmt(r.pipe_units) + ' 戶', '還沒登記完工的住家，已賣出的預售店面 ' + fmt(r.pipe_signed) + ' 間']];
        q('arStats').innerHTML = stats.map(function (s) { return '<div class="stat lk-ac" style="--ac:' + col + '"><div class="n">' + s[0] + '</div><div class="l">' + s[1] + '</div></div>'; }).join('');

        /* 地圖：商圈範圍、新店面大樓、未來建設 */
        var fb = futBlock(k, name), bb = L.latLngBounds([]);
        map = tileMap('arMap', false);
        L.geoJSON(D.areas, { style: function (f) {
          var id = f.properties.id, on = subs.indexOf(id) >= 0;
          return { color: SC[id], weight: on ? 3.5 : 1, fillColor: SC[id], fillOpacity: on ? 0.24 : 0.04, opacity: on ? 1 : 0.5, dashArray: on ? null : '4 4' };
        } }).addTo(map);
        L.geoJSON(D.zones, { interactive: false, style: function (f) { var on = f.properties.id === zk; return { color: ZC[f.properties.id], weight: on ? 4 : 1.5, fill: false, opacity: on ? 0.9 : 0.4 }; } }).addTo(map);
        subs.forEach(function (s) { bb.extend(L.geoJSON({ type: 'Feature', geometry: geom[s], properties: {} }).getBounds()); });
        map.fitBounds(bb, { padding: [14, 14] });
        D.bld.forEach(function (b) {
          if (!b.new || subs.indexOf(b.ta) < 0) return;
          L.circleMarker([b.lat, b.lon], { radius: 5, color: '#fff', weight: 1, fillColor: '#0d9488', fillOpacity: 0.9, bubblingMouseEvents: false })
            .bindPopup('<b>' + esc(b.n) + '</b><br>完工年：' + (b.y || '還沒有完工紀錄，只有預售成交') + '<br>成交：' + (b.ns ? b.ns + ' 筆，每坪中位數 ' + fmt(b.sm) + ' 萬' : '無有效成交')).addTo(map);
        });
        fb.pts.forEach(function (x) {
          L.circleMarker([x.lat, x.lon], { radius: 8, color: '#fff', weight: 2, fillColor: TIERC[tierIdx(x.tier)], fillOpacity: 0.95, bubblingMouseEvents: false }).bindPopup(futPopup(x), { maxWidth: 300 }).addTo(map);
        });
        var big = subs.slice().sort(function (x, y) { return polys(geom[y])[0][0].length - polys(geom[x])[0][0].length; })[0], rp = repPoint(geom[big]);
        q('arOpen').href = 'map.html?lat=' + rp[0].toFixed(5) + '&lon=' + rp[1].toFixed(5) + '&r=500';
        q('arMapNote').textContent = '綠點是 2016 年後完工或預售的店面大樓，只有預售成交的點開會註明。其他顏色的圓點是未來建設，顏色的意思寫在下面「未來建設」。' + (zlev && subs.length > 1 ? '粗框是站區，站區裡的小區用同色上色。' : '');

        /* 圖：人口、每年淨增、每年完工、未完工 */
        var f3 = C.fig3;
        q('ar1H').textContent = name + '人口 2019 到 2025 年增加 ' + fmt(r.pop_chg_19_25) + '%';
        QP.mk('ar1', { tooltip: QP.tip(' 人', function (p) { return p.axisValue + ' 年底'; }), grid: { left: 48, right: 24, top: 24, bottom: 28 },
          xAxis: QP.xAx({ data: f3.years, boundaryGap: false }), yAxis: QP.yAx({ min: 0, axisLabel: { color: QP.MUTED, fontSize: 11, formatter: function (v) { return v === 0 ? '0' : fmt(v); } } }),
          series: [{ name: name, type: 'line', data: f3.pop[k], connectNulls: true, symbol: 'circle', symbolSize: 5, lineStyle: { color: col, width: 2.5 }, itemStyle: { color: col }, areaStyle: { color: col, opacity: 0.1 },
            markPoint: { silent: true, animation: false, data: [Object.assign(QP.endDot([f3.years.length - 1, f3.pop[k][f3.years.length - 1]], col), { label: { show: true, position: 'top', color: QP.INK, fontSize: 11, fontWeight: 600, formatter: fmt(f3.pop[k][f3.years.length - 1]), offset: [-10, 0] } })] } }] }, window.innerWidth < 700 ? 200 : 220);
        var l5 = f5.years.length - 1;
        q('ar2H').textContent = name + ' ' + f5.years[l5] + ' 年店面型商家淨增 ' + fmt(f5.net_exinv[k][l5]) + ' 家';
        barChart('ar2', f5.years, f5.net_exinv[k], col, ' 家', false);
        q('ar3H').textContent = name + '：2016 年後完工或預售的店面大樓共 ' + fmt(done) + ' 棟';
        barChart('ar3', C.fig1.years, C.fig1.data[k], col, ' 棟', true);
        var f2 = C.fig2, lv = zlev ? ZONES : SUBS, mxu = Math.max.apply(null, lv.map(function (x) { return Math.max.apply(null, f2.units[x]); }).concat([1])), mxs = Math.max.apply(null, lv.map(function (x) { return Math.max.apply(null, f2.signed[x]); }).concat([1]));
        q('ar4H').textContent = name + '還沒登記完工的住家 ' + fmt(sum(f2.units[k])) + ' 戶，已賣出的預售店面 ' + fmt(sum(f2.signed[k])) + ' 間';
        var old = sum(f2.units_old[k]);
        q('ar4').innerHTML = '<div class="heat-wrap">' + heat('還沒登記完工的住家（戶）', [k], f2.years, f2.units, mxu) + heat('已賣出的預售店面（間）', [k], f2.years, f2.signed, mxs) + '</div>' +
          (old ? '<p class="fine">另有 ' + fmt(old) + ' 戶建照較早、看不出交屋了沒，不在上表。</p>' : '');

        /* 各路段的店面供給 */
        var RA = AR.areas.filter(function (x) { return x.id === k; })[0], sc = AR.scale;
        q('arRoadSec').hidden = !RA || !RA.rows.length;
        if (RA) {
          var rb = function (v, mx, c) { return v ? '<div class="rb"><i style="flex:0 0 calc((100% - 40px) * ' + (v / mx).toFixed(4) + ');background:' + c + '"></i><b>' + fmt(v) + '</b></div>' : '<div class="rb"><b class="z">–</b></div>'; };
          var rh = '<div class="rcard"><div class="rc-h"><span class="chip" style="background:' + col + '"></span><b>' + esc(name) + '</b></div><div class="rr rh"><span class="rn">路段</span><span>2016 年後完工（棟）</span><span>2015 年前完工（棟）</span><span>還沒交屋的住家（戶）</span><span>已賣出的預售店面（間）</span></div>';
          RA.rows.forEach(function (x) {
            var mu = (x.other || x.road === '路段不明') ? ' mu' : '';
            rh += '<div class="rr' + mu + '"><span class="rn">' + esc(x.road) + '</span>' + rb(x.b16, sc.b16, col) + rb(x.b15, sc.b15, '#cbbfaa') + rb(x.units, sc.units, '#6b8cae') + '<div class="rb">' + (x.signed ? '<b>' + fmt(x.signed) + '</b>' : '<b class="z">–</b>') + '</div></div>';
          });
          q('roadCards').innerHTML = rh + '</div>';
        }

        /* 店面開了沒 */
        var O = D.occ, OT = zlev ? O.by_zone[k] : O.by_ta[k], OA = O.all;
        q('arOccSec').hidden = !OT;
        if (OT) {
          var p0 = function (x) { return Number(fmt(x * 100)); }, dif = p0(OT.any_pct) - p0(OA.any_pct);
          q('arOccH').textContent = '店面開了沒：' + name + '一樓店面門牌 ' + p0(OT.any_pct) + '% 有營業登記，' + (Math.abs(dif) <= 2 ? '跟全特定區差不多' : '比全特定區' + (dif > 0 ? '高 ' : '低 ') + Math.abs(dif) + ' 個百分點');
          q('arOcc').innerHTML = QP.supBars([
            { name: '整個商圈', col: col, v: p0(OT.any_pct) },
            { name: '2016 年後完工', col: col, v: p0(OT.new16.any_pct) },
            { name: '2015 年前完工', col: col, v: p0(OT.old15.any_pct) },
            { name: '全特定區', col: '#a8a29e', v: p0(OA.any_pct) }], 100, '%');
          var ot = '<p>' + fmt(OT.n) + ' 個門牌（2016 年後完工 ' + fmt(OT.new16.n) + ' 個、2015 年前完工 ' + fmt(OT.old15.n) + ' 個）裡，' + fmt(OT.any) + ' 個有營業中的商家登記。全特定區是 ' + fmt(OA.n) + ' 個門牌裡 ' + fmt(OA.any) + ' 個。</p>';
          if (OT.new16.n < 30) ot += '<p>2016 年後完工的門牌只有 ' + OT.new16.n + ' 個，樣本少。</p>';
          q('arOccP').innerHTML = ot;
          q('arOccNote').innerHTML = '實價登錄有一樓店面紀錄的門牌，對到商業登記裡營業中的商家（' + esc(O.as_of) + '）。門牌只含有成交或租賃紀錄的店面，建商自持、從沒成交過的看不到。沒對到的不全是空店：有些店沒登記，有些公司把登記放在別處。全特定區估實際空著的約三成，算法在<a href="index.html#occupancy">完整報告</a>。';
        }
        fillSlot('survival', q('arSurvSec'), { view: 'area', id: k });
        fillSlot('qp01', q('arQp01Sec'), { view: 'area', id: k });

        /* 未來建設 */
        q('arFutH').textContent = fb.head;
        q('arFut').innerHTML = fb.h;

        /* 價格表：本商圈、上一層、特定區合計 */
        var ord = zlev ? (k === 'A17' ? ['A17'] : [k].concat(subs)) : [zk, k], O2 = S.overall;
        var y = '<thead><tr><th>商圈</th><th>成交中位數（萬／坪）</th><th>2024 年以來成交中位數（萬／坪）</th><th>租金中位數（元／坪／月）</th><th>毛報酬率</th></tr></thead><tbody>';
        ord.forEach(function (id) {
          var rr = S.rows[id], z = isZone(id);
          y += '<tr class="' + (z ? 'zr' : 'sr') + '"><td><span class="chip" style="background:' + COL[id] + '"></span>' + (z ? '<b>' + esc(id === 'A17' ? 'A17 領航（QP07）' : S.zone_name[id]) + '</b>' : esc(id + ' ' + rr.name)) + '</td><td>' + QP.cell(S, rr, 'sale', fmt) + '</td><td>' + QP.cell(S, rr, 'sale_recent', fmt) + '</td><td>' + QP.cell(S, rr, 'rent', fmt) + '</td><td>' + QP.cell(S, rr, 'yield', QP.y2, '%') + '</td></tr>';
        });
        y += '<tr class="zr"><td><b>青埔特區合計</b></td><td>' + fmt(O2.sale_med) + '（' + O2.sale_n + '）</td><td>' + fmt(O2.sale_recent_med) + '（' + O2.sale_recent_n + '）</td><td>' + fmt(O2.rent_med) + '（' + O2.rent_n + '）</td><td>' + fmt(O2.yield_med, 2) + '%（' + O2.yield_n + '）</td></tr></tbody>';
        q('tblYield').innerHTML = y;

        /* 各路段的價格 */
        var p16 = priceRows(k, '2016後完工'), pall = priceRows(k, '全部');
        q('arRpSec').hidden = !p16.rows.length && !pall.rows.length;
        if (!q('arRpSec').hidden) {
          rpMode = p16.rows.length ? '2016後完工' : '全部';
          var rows = (rpMode === '全部' ? pall : p16).rows, hd = '各路段的價格';
          if (rows.length >= 2) {
            var hi = rows[0], lo = rows[rows.length - 1];
            hd += '：' + (rpMode === '全部' ? '不分屋齡，' : '') + hi.road + '每坪 ' + fmt(hi.v, 1) + ' 萬，' + lo.road + ' ' + fmt(lo.v, 1) + ' 萬';
          }
          q('arRpH').textContent = hd;
          q('roadPriceNote').textContent = '一樓店面每坪成交中位數，只列成交 5 筆以上的路段，數字是整條路的中位數，跟完整報告圖 12 同一份。' + (zlev ? '路跨站區的，歸成交最多的站區。' : '路跨好幾個小區的，歸成交最多的小區。') + '長條跟完整報告用同一個比例，顏色是站區，筆數是整條路的。';
          drawRp();
        }

        /* 轉手 */
        var T = D.road['轉手'], TA = T['全部'], zr = T['依大區'].filter(function (x) { return x['大區'] === zk; })[0];
        q('arRsH').textContent = '買店面過去賺多少：全特定區轉手漲幅每年 ' + fmt(TA['年化中位_%'], 1) + '%';
        var one = zlev || k === 'QP07';
        q('arRs').innerHTML = '<p>全特定區找得到同一間店面前後兩次成交的有 ' + fmt(TA['配對數']) + ' 對，每年漲幅中位數 ' + fmt(TA['年化中位_%'], 1) + '%。漲幅加上租金的毛報酬率，中位數每年 ' + fmt(TA['年化加毛報酬率中位_%'], 1) + '%，' + fmt(TA['勝過房貸利率占比_%']) + '% 的配對高過房貸利率 ' + fmt(T['房貸利率_%'], 1) + '%。</p>' +
          (one && zr ? '<p>' + esc(S.zone_name[zk]) + '的配對只有 ' + fmt(zr['配對數']) + ' 對，每年漲幅中位數 ' + fmt(zr['年化中位_%'], 1) + '%，加上租金每年約 ' + fmt(zr['年化加毛報酬率中位_%'], 1) + '%。樣本太少，只當參考，不能當成這個商圈的行情。</p>'
            : '<p>配對只分到三個站區，沒有分到小區；站區的數字在 ' + '<a href="area.html?a=' + zk + '" data-a="' + zk + '">' + esc(S.zone_name[zk]) + '</a> 那一頁。</p>') +
          '<p class="fine">配對方法和沒扣的稅費寫在<a href="index.html#roadprice">完整報告</a>。</p>';

        document.title = '青埔店面選址・' + name;
        q('arH1').innerHTML = '<span class="h1a">' + esc(name) + '</span><span class="h1c">：</span><span class="h1b">人口、新店面、同業和價格</span>';
      }

      function pill(k) { return '<a class="pill" href="area.html?a=' + k + '" data-a="' + k + '" style="--pc:' + COL[k] + '"><span class="chip" style="background:' + COL[k] + '"></span>' + esc(isZone(k) ? S.zone_name[k] : k + ' ' + S.rows[k].name.replace(/（.*/, '')) + '</a>'; }
      q('arPillsZ').innerHTML = ZONES.map(pill).join('');
      q('arPillsS').innerHTML = SUBS.map(pill).join('');
      function onPill(e) {
        var el = e.target.closest('a[data-a]'); if (!el || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault(); var k = el.getAttribute('data-a'); setUrl('a=' + k, true); show(k); window.scrollTo({ top: 0 });
      }
      q('arPillsZ').addEventListener('click', onPill); q('arPillsS').addEventListener('click', onPill); q('arCard').addEventListener('click', onPill);
      window.addEventListener('popstate', function () { show(qs().get('a') || IDS[0]); });
      q('roadPriceSwitch').addEventListener('click', function (e) { var b = e.target.closest('button[data-fl]'); if (!b) return; rpMode = b.getAttribute('data-fl'); drawRp(); });
      QP.attachResize();
      var hb = q('lkHeroMap'); QP.heroMap(hb); heroBox = hb;
      var cap = hb.querySelector('.hm-cap'); if (cap) cap.textContent = '深色是這一頁的商圈，粗框是三個站區，圓點是機捷站';
      var a0 = qs().get('a'); show(IDS.indexOf(a0) >= 0 ? a0 : IDS[0]);
      if (IDS.indexOf(a0) < 0) setUrl('a=' + cur, false);
      window.__area = { show: show, cur: function () { return cur; } };
    }).catch(function (e) { console.error('area load', e); q('arCard').innerHTML = '<div class="fine">資料讀取失敗，請重新整理。</div>'; });
  }

  /* ================= 我要開某種店 ================= */
  function bootIndustry() {
    jget('industry.json').then(function (IND) {
      var S = D.summary, BM = D.biz, G = {}, rows = S.rows, SUBS = IND.areas, ZOF = IND.zone_of;
      IND.groups.forEach(function (g) { G[g.id] = g; });
      var st = { g: '餐飲', s: -1, m: 'rent' }, p0 = qs();
      if (G[p0.get('c')]) st.g = p0.get('c');
      var s0 = p0.get('s');
      if (s0 !== null && s0 !== 'all' && G[st.g].subs[+s0] && G[st.g].subs[+s0].total_n) st.s = +s0;
      if (p0.get('m') === 'buy') st.m = 'buy';
      /* 表的列：站區（底下小區的合計）接小區；A17 只有 QP07，一列就夠 */
      var ORD = [];
      ZONES.forEach(function (z) {
        if (z === 'A17') { ORD.push({ id: 'A17', lv: 's', name: 'A17 領航（QP07）' }); return; }
        ORD.push({ id: z, lv: 'z', name: S.zone_name[z] });
        SUBS.filter(function (s) { return ZOF[s] === z; }).forEach(function (s) { ORD.push({ id: s, lv: 's', name: s + ' ' + rows[s].name.replace(/（.*/, ''), sub: true }); });
      });

      var h = '';
      IND.groups.forEach(function (g) {
        h += '<div class="ind-g"><div class="ind-gh">' + esc(g.id) + '</div><div class="ind-bs" role="group" aria-label="' + esc(g.id) + '">' +
          '<button type="button" data-g="' + esc(g.id) + '" data-s="-1">整個' + esc(g.id) + '業<span class="n">' + fmt(g.all.total_n) + '</span></button>' +
          g.subs.map(function (s, i) { return s.total_n ? '<button type="button" data-g="' + esc(g.id) + '" data-s="' + i + '">' + esc(s.name) + '<span class="n">' + fmt(s.total_n) + '</span></button>' : ''; }).join('') + '</div></div>';
      });
      q('indPick').innerHTML = h;

      /* 地圖 */
      var map = L.map('indMap', { preferCanvas: true, scrollWheelZoom: false });
      L.tileLayer(OSM, { maxZoom: 19, referrerPolicy: 'strict-origin', attribution: ATTR }).addTo(map);
      var shopLayer = L.layerGroup().addTo(map), bb = L.latLngBounds([]);
      var areaLayer = L.geoJSON(D.areas, { style: function (f) { var id = f.properties.id; return { color: SC[id], weight: 1.5, fillColor: SC[id], fillOpacity: 0.1 }; } }).addTo(map);
      areaLayer.eachLayer(function (l) { bb.extend(l.getBounds()); l.bindTooltip(l.feature.properties.id, { permanent: true, direction: 'center', className: 'area-lbl', interactive: false }); });
      L.geoJSON(D.zones, { interactive: false, style: function (f) { return { color: ZC[f.properties.id], weight: 3, fill: false, opacity: 0.8 }; } }).addTo(map);
      map.fitBounds(bb, { padding: [10, 10] });
      function dot(lat, lon, o) { o.bubblingMouseEvents = false; return L.circleMarker([lat, lon], o); }
      function go(lat, lon) { return '<br><a href="map.html?lat=' + lat + '&lon=' + lon + '&r=500">在全螢幕地圖分析這裡</a>'; }
      function draw(g, s, p) {
        shopLayer.clearLayers();
        var subs = BM.subs[g.id], mine = 0, mapped = 0;
        BM.pts[g.id].forEach(function (pt) {
          if (pt[5] !== 0 || (s >= 0 && pt[2] !== s)) return;
          mine += pt[3];
          shopLayer.addLayer(dot(pt[0], pt[1], { radius: Math.min(11, 3.5 + 1.6 * Math.sqrt(pt[3] - 1)), color: '#fff', weight: 1, fillColor: BIZCOL[pt[2]], fillOpacity: 0.85 })
            .bindPopup('<b>' + esc(subs[pt[2]]) + '</b>（' + esc(g.id) + '）<br>樓層：一樓（含地下室、沒寫樓層）<br>這個門牌營業中 ' + pt[3] + ' 家<br>2021～2025 年新設 ' + pt[4] + ' 家' + go(pt[0], pt[1])));
        });
        mapped = mine;
        var unm = p.total_n - mapped;
        q('indLegend').innerHTML = subs.map(function (nm, i) { return (s < 0 || s === i) && g.subs[i].total_n ? '<span class="lg"><span class="sw" style="background:' + BIZCOL[i] + '"></span>' + esc(nm) + '</span>' : ''; }).join('');
        q('indMapNote').textContent = '只畫營業中、門牌對得到、開在一樓或沒寫樓層的店家（圓點越大，同一門牌的家數越多）。' + (unm > 0 ? '只對到路名、沒有門牌座標的 ' + fmt(unm) + ' 家沒有畫，表上有算。' : '');
        q('indMapCount').textContent = '地圖上 ' + fmt(mine) + ' 家';
      }

      function bars(v, mx, col) { return mx ? '<i class="bar" style="width:' + (Math.abs(v) / mx * 100).toFixed(1) + '%;background:' + (v < 0 ? '#dc2626' : col) + '"></i>' : ''; }
      function pcell(r, pre, fn, unit) {
        if (r[pre + '_ok']) return '<b>' + fn(r[pre + '_med']) + (unit || '') + '</b><small>（' + r[pre + '_n'] + ' 筆）</small>';
        var up = r[pre + '_up'];
        return '<b><span class="ns" title="' + esc(QP.upName(S, r) + '：' + (up === null || up === undefined ? '—' : fn(up) + (unit || ''))) + '">樣本不足</span></b><small>（' + r[pre + '_n'] + ' 筆，不到 10 筆）</small>';
      }
      function render() {
        var g = G[st.g], p = st.s < 0 ? g.all : g.subs[st.s];
        Array.prototype.forEach.call(document.querySelectorAll('#indPick button'), function (b) { b.classList.toggle('on', b.getAttribute('data-g') === st.g && +b.getAttribute('data-s') === st.s); });
        Array.prototype.forEach.call(document.querySelectorAll('#indM button'), function (b) { b.classList.toggle('on', b.getAttribute('data-m') === st.m); });
        var title = (st.s < 0 ? '整個' + g.id + '業' : g.id + '・' + p.name);
        q('indTitle').textContent = title + '：三個站區、七個商圈比較';
        q('indLead').textContent = '青埔特定區開在一樓或沒寫樓層的營業中 ' + fmt(p.total_n) + ' 家，分在七個小區；站區的數字是底下小區加總。';
        var mxn = 0, mxp = 0, mxt = 0;
        ORD.forEach(function (o) { if (o.lv === 's') { mxn = Math.max(mxn, p.n[o.id]); mxp = Math.max(mxp, p.per1k[o.id]); mxt = Math.max(mxt, Math.abs(p.net[o.id])); } });
        var cols = [
          ['營業中的同業家數（開在一樓或沒寫樓層的）', function (o) { return '<b>' + fmt(p.n[o.id]) + '</b>' + (o.lv === 's' ? bars(p.n[o.id], mxn, COL[o.id]) : ''); }],
          ['每千位居民的同業家數', function (o) { return '<b>' + fmt(p.per1k[o.id], 1) + '</b>' + (o.lv === 's' ? bars(p.per1k[o.id], mxp, COL[o.id]) : ''); }],
          ['2021～2025 年新設減關閉的淨增', function (o) { return '<b>' + sgn(p.net[o.id]) + '</b>' + (o.lv === 's' ? bars(p.net[o.id], mxt, COL[o.id]) : '') + '<small>新設 ' + fmt(p.new[o.id]) + '、關閉 ' + fmt(p.closed[o.id]) + '</small>'; }]];
        if (st.m === 'rent') cols.push(['一樓店面月租中位數（元／坪，2016 年後完工，括號筆數）', function (o) { return pcell(rows[o.id], 'rent', fmt); }]);
        else {
          cols.push(['一樓店面成交中位數（萬／坪，2016 年後完工，括號筆數）', function (o) { return pcell(rows[o.id], 'sale', fmt); }]);
          cols.push(['毛報酬率', function (o) { return pcell(rows[o.id], 'yield', QP.y2, '%'); }]);
        }
        var t = '<div class="ind-r ind-h"><span>商圈</span>' + cols.map(function (c) { return '<span>' + c[0] + '</span>'; }).join('') + '</div>';
        ORD.forEach(function (o) {
          t += '<div class="ind-r ' + (o.lv === 'z' ? 'ind-z' : 'ind-s') + '"><span class="ind-n"><span class="chip" style="background:' + COL[o.id] + '"></span>' + esc(o.name) + '</span>' +
            cols.map(function (c) { return '<span class="ind-c" data-l="' + esc(c[0]) + '">' + c[1](o) + '</span>'; }).join('') + '</div>';
        });
        var tn = p.total_n, tnet = sum(SUBS.map(function (s) { return p.net[s]; }));
        t += '<div class="ind-r ind-f"><span class="ind-n">青埔特區合計</span><span class="ind-c" data-l="' + esc(cols[0][0]) + '"><b>' + fmt(tn) + '</b></span><span class="ind-c" data-l="' + esc(cols[1][0]) + '"><b>' + fmt(tn / S.overall.pop25 * 1000, 1) + '</b></span>' +
          '<span class="ind-c" data-l="' + esc(cols[2][0]) + '"><b>' + sgn(tnet) + '</b></span>' + '<span class="ind-c ind-x"></span>'.repeat(st.m === 'rent' ? 1 : 2) + '</div>';
        var el = q('indTbl'); el.style.setProperty('--nc', cols.length); el.innerHTML = t;
        q('indPriceNote').textContent = st.m === 'rent'
          ? '租金是實價登錄 2016 年後完工的一樓店面月租中位數，不分行業，跟報告「商圈比較」同一份數字。有效筆數不到 10 筆的商圈寫「樣本不足」，滑過看上一層。租賃只有經過仲介或代管的案子必須登錄，屋主自己出租的通常不在裡面。'
          : '成交與毛報酬率是實價登錄 2016 年後完工的一樓店面數字，不分行業，跟報告「商圈比較」同一份。毛報酬率用同棟或同路段、前後兩年內的成交與租賃配對算出。有效筆數不到 10 筆的商圈寫「樣本不足」。';
        draw(g, st.s, p);
        fillSlot('survival', q('indSurvSec'), { view: 'industry', cat: st.g, sub: st.s, subName: st.s < 0 ? null : g.subs[st.s].name });
        setUrl('c=' + encodeURIComponent(st.g) + '&s=' + (st.s < 0 ? 'all' : st.s) + '&m=' + st.m);
        document.title = '青埔店面選址・我要開某種店：' + title;
      }
      q('indPick').addEventListener('click', function (e) { var b = e.target.closest('button[data-g]'); if (!b) return; st.g = b.getAttribute('data-g'); st.s = +b.getAttribute('data-s'); render(); });
      q('indM').addEventListener('click', function (e) { var b = e.target.closest('button[data-m]'); if (!b) return; st.m = b.getAttribute('data-m'); render(); });

      /* 口徑核對：店面型商家淨增 */
      var rc = '<table class="dt"><thead><tr><th>商圈</th><th>四個業態，開在一樓或沒寫樓層的</th><th>四個業態，二樓以上</th><th>補習與教育</th><th>辦公與其他（仲介、銀行分行等）</th><th>合計</th></tr></thead><tbody>';
      ORD.forEach(function (o) {
        var r = IND.recon[o.id], z = o.lv === 'z';
        rc += '<tr class="' + (z ? 'zr' : 'sr') + '"><td><span class="chip" style="background:' + COL[o.id] + '"></span>' + (z ? '<b>' + esc(o.name) + '</b>' : esc(o.name)) + '</td><td>' + sgn(r['四業態一樓群']) + '</td><td>' + sgn(r['四業態二樓以上']) + '</td><td>' + sgn(r['補習與教育']) + '</td><td>' + sgn(r['辦公與其他']) + '</td><td><b>' + sgn(r['合計']) + '</b></td></tr>';
        if (r['合計'] !== r['主頁淨增']) console.error('淨增對不上主頁：' + o.id);
      });
      q('indRecon').innerHTML = rc + '</tbody></table>';
      q('indUnknown').textContent = fmt(IND.meta.unknown_status);
      q('indUnknownLi').hidden = !IND.meta.unknown_status;
      render();
      window.__ind = { st: st, render: render };
    }).catch(function (e) { console.error('industry load', e); q('indTbl').innerHTML = '<div class="fine">資料讀取失敗，請重新整理。</div>'; });
  }

  /* ================= 全螢幕地圖 ================= */
  var SRCH = null, ADDR = null;
  function normQ(s) {
    s = String(s || '').replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/\s+/g, '').replace(/臺/g, '台');
    return s.replace(/(\d)段/g, function (m, d) { return '〇一二三四五六七八九'.charAt(+d) + '段'; });
  }
  function lookup(s0) {
    var n = normQ(s0), out = [];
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
    var pool = SRCH.places.concat(SRCH.streets).filter(function (p) { return rank(p.n) < 99 || (st.length >= 2 && p.n.replace(/商圈|站|（.*）/g, '').indexOf(st.replace(/商圈|站/g, '')) >= 0); });
    pool.sort(function (a, b) { return rank(a.n) - rank(b.n) || a.n.length - b.n.length; });
    pool.slice(0, 8).forEach(function (p) { out.push({ t: p.t, n: p.n, lat: p.lat, lon: p.lon, z: p.t === '商圈' ? 15 : 16 }); });
    return out.slice(0, 8);
  }

  function bootMap() {
    var side = q('mpSide'), sum_ = q('mpSum'), p0 = qs();
    var lat = parseFloat(p0.get('lat')), lon = parseFloat(p0.get('lon')), r = parseInt(p0.get('r'), 10);
    var init = isFinite(lat) && isFinite(lon) && lat > 24.95 && lat < 25.07 && lon > 121.15 && lon < 121.28 ? { lat: lat, lon: lon, r: [300, 500, 1000].indexOf(r) >= 0 ? r : 500 } : null;
    var mq = window.matchMedia('(max-width: 899px)'), sheet = 'hide', peekH = 124;

    /* 抽屜：hide 收在畫面外、peek 露出標題列、full 展開到 85% 高 */
    function ty(s) { var h = side.offsetHeight; return s === 'full' ? 0 : s === 'peek' ? Math.max(0, h - peekH) : h + 8; }
    function setSheet(s, instant) {
      sheet = s;
      if (!mq.matches) { side.style.transform = ''; side.removeAttribute('data-sheet'); return; }
      side.setAttribute('data-sheet', s);
      side.style.transition = instant ? 'none' : '';
      side.style.transform = 'translateY(' + ty(s) + 'px)';
    }
    function pulse() { sum_.classList.remove('pulse'); void sum_.offsetWidth; sum_.classList.add('pulse'); }
    mq.addEventListener('change', function () { setSheet(sheet === 'hide' && !fin.state.lat ? 'hide' : (sheet === 'hide' ? 'peek' : sheet), true); });
    window.addEventListener('resize', function () { setSheet(sheet, true); });

    var dragY0 = null, dragMoved = false, dragBase = 0, lastY = 0, lastT = 0, vel = 0;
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
      side.style.transform = 'translateY(' + Math.min(ty('hide'), Math.max(0, dragBase + dy)) + 'px)';
    }
    function onUp(e) {
      if (dragY0 === null) return;
      var dy = e.clientY - dragY0; dragY0 = null;
      if (!dragMoved) { setSheet(sheet === 'full' ? 'peek' : 'full'); return; }   /* 點一下：展開或收回 */
      var y = dragBase + dy, h = side.offsetHeight, s;
      if (Math.abs(vel) > 0.5) s = vel < 0 ? 'full' : (sheet === 'full' ? 'peek' : 'hide');
      else { s = Math.abs(y - ty('full')) < Math.abs(y - ty('peek')) ? 'full' : 'peek'; if (y > ty('peek') + h * 0.12) s = 'peek'; }
      setSheet(s === 'hide' ? 'peek' : s);   /* 已經有結果就不整個藏掉，最少露出標題列 */
    }
    ['mpGrip', 'mpSum'].forEach(function (id) {
      var el = q(id);
      el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
    });

    function onResult(x) {
      var o = x.o, w = x.w, s = x.state, sale = o.sale.n ? fmt(o.sale.med, 1) + ' 萬／坪' : '無成交';
      sum_.innerHTML = '<div class="s-t"><b>' + esc(s.label || (w.area ? w.area.id + ' ' + w.area.name.replace(/（.*/, '') : '商圈範圍外')) + '</b>' + (w.vill && !s.label ? '・' + esc(w.vill) : '') + '<span class="s-r">半徑 ' + fmt(o.R) + ' 公尺</span></div>' +
        '<div class="s-k"><span><i>人口</i><b>' + (o.pop ? fmt(o.pop) : '—') + '</b></span><span><i>營業中店家</i><b>' + fmt(x.bizTotal) + '</b></span><span><i>一樓成交中位數</i><b>' + sale + '</b></span></div>';
      var tp = q('mpTip'); if (tp) tp.classList.add('gone');
      if (mq.matches && sheet === 'hide') setSheet('peek');
      pulse();
    }
    function onChange(s) {
      try { history.replaceState(null, '', '?lat=' + s.lat.toFixed(5) + '&lon=' + s.lon.toFixed(5) + '&r=' + s.r); } catch (e) { /* 分享站或本機檔案開啟時可能不能改網址 */ }
    }
    QP.buildMap({ wheel: true, zoomPos: 'topright', legendPos: mq.matches ? 'topright' : 'bottomright', noDemo: true, initial: init, onResult: onResult, onChange: onChange });
    var fin = window.__map.finder, map = window.__map.map;
    if (init) map.setView([init.lat, init.lon], 16);
    setSheet('hide', true);
    if (init && mq.matches) setSheet('peek', true);

    function go(la, lo, z, label) {
      fin.set(la, lo, false, label);
      /* 把整個分析圈放進畫面：上方留給搜尋列，手機下方留給抽屜 */
      map.fitBounds(L.latLng(la, lo).toBounds(fin.state.r * 2.2), { paddingTopLeft: [12, 120], paddingBottomRight: [12, mq.matches ? 170 : 12], maxZoom: z || 17 });
      if (mq.matches && sheet === 'full') setSheet('peek');
    }
    function toast(t) { var el = q('mpToast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('on'); }, 3600); }

    /* 搜尋 */
    var qi = q('mpQ'), hits = q('mpHits'), cur = [];
    function loadIdx(needAddr) {
      var ps = [];
      if (!SRCH) ps.push(jget('search.json').then(function (j) { SRCH = j; }));
      if (needAddr && !ADDR) ps.push(jget('addr.json').then(function (j) { ADDR = j; }));
      return Promise.all(ps);
    }
    function showHits() {
      var s = qi.value; if (!s.trim()) { hits.innerHTML = ''; hits.hidden = true; return; }
      loadIdx(/\d/.test(s)).then(function () {
        if (qi.value !== s) return;
        cur = lookup(s);
        hits.innerHTML = cur.length ? cur.map(function (h, i) { return '<li role="option" data-i="' + i + '"><span class="h-t">' + esc(h.t) + '</span>' + esc(h.n) + '</li>'; }).join('') : '<li class="none">找不到。可以輸入路名、路名加門牌（例：領航北路二段 2）、商圈、里、捷運站或高鐵站。</li>';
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
    q('mpQclr').addEventListener('click', function () { qi.value = ''; hits.hidden = true; qi.focus(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.mp-search')) hits.hidden = true; });

    /* 圖層面板 */
    var lp = q('mpLayerPanel'), lb = q('mpLayers');
    function layerPanel(open) { lp.hidden = !open; lb.classList.toggle('on', open); lb.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open && mq.matches && sheet === 'full') setSheet('peek'); }
    lb.addEventListener('click', function () { layerPanel(lp.hidden); });
    q('mpLayersX').addEventListener('click', function () { layerPanel(false); });
    map.on('click', function () { if (mq.matches) layerPanel(false); });

    /* 我的位置 */
    q('mpLoc').addEventListener('click', function () {
      if (!navigator.geolocation) { toast('這個瀏覽器不能定位。'); return; }
      toast('定位中…');
      navigator.geolocation.getCurrentPosition(function (p) {
        var la = p.coords.latitude, lo = p.coords.longitude;
        if (!fin.inQingpu(la, lo)) { toast('你的位置在青埔特定區範圍外，地圖沒有移動。'); return; }
        go(la, lo, 16, '我的位置');
      }, function (er) { toast(er && er.code === 1 ? '沒有取得定位權限，請在瀏覽器設定允許。' : '定位失敗，請稍後再試。'); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
    });
    window.__mp = { setSheet: setSheet, sheet: function () { return sheet; }, lookup: lookup, go: go, fin: fin };
  }

  QP.ready.then(function () {
    if (!D.summary) return;   /* qingpu.js 已經把讀取失敗寫進 console */
    if (VIEW === 'area') bootArea(); else if (VIEW === 'industry') bootIndustry(); else bootMap();
  });
})();
