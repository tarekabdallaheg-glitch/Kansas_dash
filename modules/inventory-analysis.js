/* تحليل المخزون — التصميم 1 (جدول)
   عرض فقط: نفس مصدر البيانات ونفس المعادلات والدوال الحالية.
   يحتفظ بكل خانات الإدخال والـ ids التي تعتمد عليها liveAn والحفظ. */
(function () {
  'use strict';
  if (window.KansasInventoryAnalysis) return;
  var origRender = renderAnalysis;
  var origSummary = renderAnalysisSummary;
  var origLive = liveAn;

  function transfersSplit(pid, from, to) {
    var tin = 0, tout = 0;
    S.transfers.forEach(function (t) {
      if (t.product_id === pid && inRange(t.day, from, to)) {
        if (t.type === 'in') tin += t.qty; else tout += t.qty;
      }
    });
    return { tin: tin, tout: tout };
  }
  function head() {
    return '<colgroup><col style="width:210px"><col style="width:110px"><col style="width:125px">' +
      '<col style="width:115px"><col style="width:125px"><col style="width:125px"><col style="width:145px">' +
      '<col style="width:145px"><col style="width:135px"><col style="width:145px"></colgroup>' +
      '<thead><tr><th>الصنف</th><th>وحدة الشد</th><th>أول المدة</th><th>الوارد</th>' +
      '<th>محول إليه</th><th>محول منه</th><th>آخر المدة</th><th>المباع</th><th>الفرق</th><th>توالف</th></tr></thead>';
  }
  function shell(title, kpis, table) {
    return '<div class="ia-shell" style="grid-column:1/-1"><div class="ia-head">' +
      '<div class="ia-title">' + title + '</div><span class="ia-badge">تحليل المخزون</span></div>' +
      (kpis || '') + '<div class="ia-wrap"><table class="ia-table">' + head() + table + '</table></div></div>';
  }
  function totalsFoot(rows) {
    // إجماليات مجمعة بالوحدة (لا نجمع وحدات مختلفة معًا)
    var byUnit = {};
    rows.forEach(function (x) {
      var u = x.unit || '—';
      if (!byUnit[u]) byUnit[u] = { unit: u, open: 0, rec: 0, tin: 0, tout: 0, close: 0, sold: 0, diff: 0, waste: 0, hasClose: false };
      var g = byUnit[u];
      g.open += x.open || 0; g.rec += x.rec || 0; g.tin += x.tin || 0; g.tout += x.tout || 0;
      g.sold += x.sold || 0; g.waste += x.waste || 0;
      if (x.close !== null && x.close !== undefined && x.close !== '') { g.close += Number(x.close) || 0; g.hasClose = true; }
      if (x.diff !== null && x.diff !== undefined) g.diff += x.diff;
    });
    var list = Object.keys(byUnit).map(function (k) { return byUnit[k]; });
    if (!list.length) return '';
    return '<tfoot>' + list.map(function (g) {
      return '<tr data-ia-total="' + esc(g.unit) + '"><td>إجمالي ' + esc(g.unit) + '</td><td>' + esc(g.unit) + '</td>' +
        '<td data-t="open">' + fmt(g.open, 2) + '</td><td data-t="rec">' + fmt(g.rec, 2) + '</td>' +
        '<td data-t="tin">' + fmt(g.tin, 2) + '</td><td data-t="tout">' + fmt(g.tout, 2) + '</td>' +
        '<td data-t="close">' + (g.hasClose ? fmt(g.close, 2) : '—') + '</td><td data-t="sold">' + fmt(g.sold, 2) + '</td>' +
        '<td data-t="diff" class="' + (g.diff < 0 ? 'ia-diff-neg' : (g.diff > 0 ? 'ia-diff-pos' : 'ia-diff-zero')) + '">' + fmt(g.diff, 2) + '</td><td data-t="waste">' + fmt(g.waste, 2) + '</td></tr>';
    }).join('') + '</tfoot>';
  }

  function renderTable() {
    var r = anRange();
    if (AN_VIEW === 'summary' && AN_SAVED && r && r.to === AN_SAVED.to) { renderSummaryTable(); return; }
    AN_VIEW = 'edit';
    setAnalysisChrome(true);
    var cards = $('an-cards'), note = $('an-note');
    if (!r || !r.to) {
      cards.innerHTML = '';
      note.textContent = r ? r.note : 'اختار تاريخ النهاية';
      note.classList.remove('hidden');
      return;
    }
    note.classList.toggle('hidden', !r.note);
    note.textContent = r.note;
    var key = r.to, keep = {};
    if (key === anKey && !anLoadRows) {
      S.products.forEach(function (p) {
        var s = $('as-' + p.id), c = $('ac-' + p.id), w = $('aw-' + p.id);
        if (s) keep[p.id] = { s: s.value, c: c.value, w: w ? w.value : '',
          cs: $('acs-' + p.id) ? $('acs-' + p.id).value : '',
          cn: $('acn-' + p.id) ? $('acn-' + p.id).value : '' };
      });
    }
    var loaded = anLoadRows;
    anLoadRows = null;
    anKey = key;
    if (!S.products.length) { cards.innerHTML = '<div class="muted">أضف أصنافك من الأصناف ورصيد أول الشهر الأول.</div>'; return; }
    var m = activeMonth;
    cards.style.display = '';
    var rowsForTotals = [];
    var body = S.products.map(function (p, i) {
      var s = '', c = '', w = '', cs = '', cn = '';
      if (loaded && loaded[p.id]) {
        s = loaded[p.id].sold;
        c = loaded[p.id].closing === null ? '' : loaded[p.id].closing;
        w = loaded[p.id].waste ? loaded[p.id].waste : '';
        cs = loaded[p.id].cause || ''; cn = loaded[p.id].causeNote || '';
      } else if (keep[p.id]) {
        s = keep[p.id].s; c = keep[p.id].c; w = keep[p.id].w;
        cs = keep[p.id].cs || ''; cn = keep[p.id].cn || '';
      }
      var has = hasOpening(p.id, m);
      var open = has ? openingFor(p.id, m) : 0;
      var res = calcRow(p.id, r, open, num(s), c === '' ? '' : c);
      var sp = transfersSplit(p.id, r.from, r.to);
      var waste = num(w);
      var diff = res.variance === null ? null : res.variance + waste;
      rowsForTotals.push({ unit: p.unit, open: open, rec: res.rec, tin: sp.tin, tout: sp.tout,
        close: c, sold: num(s), diff: diff, waste: waste });
      var tgt = isTargetProduct(p);
      return '<tr class="ia-row" data-search="' + esc(searchKey(p)) + '">' +
        '<td class="ia-name">' + esc(p.name) + (tgt ? '<span class="ia-target">هدف +20%</span>' : '') + '</td>' +
        '<td>' + esc(p.unit) + '</td>' +
        '<td class="ia-open">' + (has ? fmt(open, 2) : 'لم يُدخل') + '</td>' +
        '<td id="ar-' + esc(p.id) + '">' + fmt(res.rec, 2) + '</td>' +
        '<td id="ati-' + esc(p.id) + '">' + fmt(sp.tin, 2) + '</td>' +
        '<td id="ato-' + esc(p.id) + '">' + fmt(sp.tout, 2) + '</td>' +
        '<td><input class="inp" type="number" min="0" step="any" id="ac-' + esc(p.id) + '" data-nav="close" data-ri="' + i + '" value="' + esc(c) + '" placeholder="بعد العد" oninput="liveAn()" aria-label="آخر المدة ' + esc(p.name) + '"></td>' +
        '<td><input class="inp" type="number" min="0" step="any" id="as-' + esc(p.id) + '" data-nav="sold" data-ri="' + i + '" value="' + esc(s) + '" placeholder="0" oninput="liveAn()" aria-label="المباع ' + esc(p.name) + '"></td>' +
        '<td class="ia-diff" id="avc-' + esc(p.id) + '"><b id="av-' + esc(p.id) + '">-</b> <small id="avp-' + esc(p.id) + '"></small></td>' +
        '<td><input class="inp" type="number" min="0" step="any" id="aw-' + esc(p.id) + '" data-nav="waste" data-ri="' + i + '" value="' + esc(w) + '" placeholder="0" oninput="liveAn()" aria-label="توالف ' + esc(p.name) + '"></td></tr>' +
        '<tr class="ia-detail" data-search="' + esc(searchKey(p)) + '"><td colspan="10"><div class="ia-detail-items">' +
          '<span>النظري <b id="ath-' + esc(p.id) + '">-</b></span>' +
          '<span>صافي التحويلات <b id="at-' + esc(p.id) + '">-</b></span>' +
          '<span>القيمة بالفلوس <b id="avl-' + esc(p.id) + '">-</b></span>' +
          (tgt ? '<span>Yield <b id="yl-' + esc(p.id) + '">-</b></span>' : '') +
          '<label>سبب التوالف <select class="inp" id="acs-' + esc(p.id) + '" onchange="liveAn()">' + causeOptions(cs) + '</select></label>' +
          '<span id="acnw-' + esc(p.id) + '" class="' + (cs === 'أخرى' ? '' : 'hidden') + '"><input class="inp" type="text" id="acn-' + esc(p.id) + '" value="' + esc(cn) + '" placeholder="وضح السبب" oninput="liveAn()"></span>' +
          '<span id="awh-' + esc(p.id) + '" class="hidden"></span>' +
        '</div></td></tr>';
    }).join('');
    cards.innerHTML = shell('تحليل المخزون', '', '<tbody>' + body + '</tbody>' + totalsFoot(rowsForTotals));
    liveAn();
    applySearch('an-cards', 'an-search', 'an-nomatch');
    renderSavedAnalyses();
    applyInvPickFilter();
  }

  function renderSummaryTable() {
    setAnalysisChrome(false);
    var rec = AN_SAVED, host = $('an-cards');
    host.style.display = '';
    var fig = analysisFigures(rec), per = fig.per, T = fig.T;
    var money = function (v) { return fmt(v, 2) + ' ج'; };
    var kpis = '<div class="ia-kpis">' +
      '<div class="ia-kpi"><span>إجمالي العجز</span><b>-' + money(T.short) + '</b></div>' +
      '<div class="ia-kpi"><span>إجمالي الأوڤر</span><b>+' + money(T.over) + '</b></div>' +
      '<div class="ia-kpi"><span>قيمة التوالف</span><b>' + money(T.waste) + '</b></div>' +
      '<div class="ia-kpi"><span>نسبة التكلفة الغذائية</span><b>' + (T.costPct === null ? '-' : fmt(T.costPct, 1) + '%') + '</b></div></div>' +
      '<div class="muted" style="margin-bottom:10px">من ' + esc(rec.from) + ' إلى ' + esc(rec.to) + ' · محفوظ ' + esc(rec.saved) +
      (T.pending ? ' · ' + T.pending + ' صنف بدون جرد' : '') + '</div>';
    var rowsForTotals = [];
    var body = per.map(function (o) {
      var p = o.p, x = o.x;
      var c = calcRow(p.id, { from: rec.from, to: rec.to }, x.opening, x.sold, x.closing === null ? '' : x.closing);
      var sp = transfersSplit(p.id, rec.from, rec.to);
      rowsForTotals.push({ unit: p.unit, open: x.opening, rec: c.rec, tin: sp.tin, tout: sp.tout,
        close: x.closing, sold: x.sold, diff: o.vr, waste: x.waste });
      var cls = o.vr === null ? '' : (o.vr < 0 ? 'ia-diff-neg' : (o.vr > 0 ? 'ia-diff-pos' : 'ia-diff-zero'));
      return '<tr class="ia-row" data-search="' + esc(searchKey(p)) + '">' +
        '<td class="ia-name">' + esc(p.name) + '</td><td>' + esc(p.unit) + '</td>' +
        '<td>' + fmt(x.opening, 2) + '</td><td>' + fmt(c.rec, 2) + '</td>' +
        '<td>' + fmt(sp.tin, 2) + '</td><td>' + fmt(sp.tout, 2) + '</td>' +
        '<td>' + (x.closing === null ? '—' : fmt(x.closing, 2)) + '</td><td>' + fmt(x.sold, 2) + '</td>' +
        '<td class="' + cls + '">' + (o.vr === null ? '—' : fmt(o.vr, 2)) + '</td><td>' + fmt(x.waste, 2) + '</td></tr>';
    }).join('');
    host.innerHTML = shell('تحليل المخزون', kpis, '<tbody>' + body + '</tbody>' + totalsFoot(rowsForTotals));
    applySearch('an-cards', 'an-search', 'an-nomatch');
    applyCritFilter();
    renderSavedAnalyses();
    applyInvPickFilter();
  }

  function liveTable() {
    origLive();
    var r = anRange();
    if (!r || !r.to) return;
    var rowsForTotals = [];
    S.products.forEach(function (p) {
      var as = $('as-' + p.id), ac = $('ac-' + p.id);
      if (!as || !ac) return;
      var open = openingFor(p.id, activeMonth);
      var res = calcRow(p.id, r, open, num(as.value), ac.value);
      var sp = transfersSplit(p.id, r.from, r.to);
      var waste = wasteValue(p.id);
      var diff = res.variance === null ? null : res.variance + waste;
      var cell = $('avc-' + p.id);
      if (cell) {
        cell.classList.remove('ia-diff-neg', 'ia-diff-pos', 'ia-diff-zero');
        if (diff !== null) cell.classList.add(diff < 0 ? 'ia-diff-neg' : (diff > 0 ? 'ia-diff-pos' : 'ia-diff-zero'));
      }
      rowsForTotals.push({ unit: p.unit, open: open, rec: res.rec, tin: sp.tin, tout: sp.tout,
        close: ac.value, sold: num(as.value), diff: diff, waste: waste });
    });
    var table = document.querySelector('#an-cards table.ia-table');
    if (table) {
      var old = table.querySelector('tfoot');
      var tmp = document.createElement('table');
      tmp.innerHTML = totalsFoot(rowsForTotals);
      var foot = tmp.querySelector('tfoot');
      if (old && foot) old.replaceWith(foot);
      else if (foot) table.appendChild(foot);
    }
  }

  // فرز الحرجة أولًا للجدول: الصف وتفاصيله بيتحركوا مع بعض
  var origSortCrit = (typeof sortCritFirst === 'function') ? sortCritFirst : null;
  if (origSortCrit) {
    sortCritFirst = function () {
      var tbody = document.querySelector('#an-cards table.ia-table tbody');
      if (!tbody) { origSortCrit(); return; }
      var pairs = [];
      tbody.querySelectorAll('tr.ia-row').forEach(function (row) {
        var det = row.nextElementSibling;
        pairs.push({ row: row, det: det && det.classList.contains('ia-detail') ? det : null,
          crit: row.querySelector('.ia-diff-neg') ? 1 : 0 });
      });
      pairs.sort(function (a, b) { return b.crit - a.crit; });
      pairs.forEach(function (x) { tbody.appendChild(x.row); if (x.det) tbody.appendChild(x.det); });
    };
  }
  renderAnalysis = renderTable;
  renderAnalysisSummary = renderSummaryTable;
  liveAn = liveTable;
  window.KansasInventoryAnalysis = { render: renderTable, summary: renderSummaryTable,
    _orig: { render: origRender, summary: origSummary, live: origLive } };
})();
