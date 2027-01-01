/* تحليل المخزون — التصميم 1 (جدول)
   عرض فقط: نفس مصدر البيانات ونفس المعادلات والدوال الحالية.
   يحتفظ بكل خانات الإدخال والـ ids التي تعتمد عليها liveAn والحفظ. */
(function () {
  'use strict';
  if (window.KansasInventoryAnalysis) return;
  var origRender = renderAnalysis;
  var origSummary = renderAnalysisSummary;
  var origLive = liveAn;

  /* تصفية العادي والحار: كل زوج له إجمالي نهائي واحد (عجز أو زيادة)
     الدجاج، الصدر، المسحب الكينج، البرجر، المسحب الميني، المسحب 8*8. */
  var PAIR_DEFS = [
    { key: 'musahab-king', label: 'إجمالي المسحب الكينج', test: function (n) { return n.indexOf('مسحب') >= 0 && (n.indexOf('كينج') >= 0 || n.indexOf('king') >= 0); } },
    { key: 'musahab-mini', label: 'إجمالي المسحب الميني', test: function (n) { return n.indexOf('مسحب') >= 0 && (n.indexOf('ميني') >= 0 || n.indexOf('mini') >= 0); } },
    { key: 'musahab-8x8', label: 'إجمالي المسحب 8*8', test: function (n) { return n.indexOf('مسحب') >= 0 && n.indexOf('8*8') >= 0; } },
    { key: 'burger', label: 'إجمالي البرجر', test: function (n) { return n.indexOf('برجر') >= 0 || n.indexOf('برغر') >= 0 || n.indexOf('burger') >= 0; } },
    { key: 'breast', label: 'إجمالي الصدر', test: function (n) { return n.indexOf('صدر') >= 0; } },
    { key: 'chicken', label: 'إجمالي الدجاج', test: function (n) { return n.indexOf('دجاج') >= 0; } }
  ];

  /* تصنيف المنتجات: كل قسم بلون وإجمالي عجز أو زيادة بالفلوس */
  var CATEGORY_DEFS = [
    { key: 'meat', label: 'لحوم ودجاج', words: ['دجاج','صدر','مسحب','برجر','برغر','اجنحه','جناح','فيليه','استربس','كينج','ميني','لحم','كفته','سجق','هوتدوج','بطاطس','فرايز','شورتنج','ارز','رز','دقيق','خبز','عيش','توست'] },
    { key: 'sauces', label: 'صوصات', words: ['صوص','كاتشب','مايونيز','مسطرده','مسترده','باربيكيو','رانش','ثوميه','جبنه','جبن','شيدر','هالبينو','مخلل','زيت','سمن','خل','ليمون'] },
    { key: 'veg', label: 'خضار', words: ['خس','طماطم','خيار','بصل','فلفل','جزر','كرنب','سلو','كولسلو','ذره','مشروم','فطر','بقدونس','كزبره','خضار'] },
    { key: 'pack', label: 'تغليف', words: ['علب','غطاء','اكياس','كيس','ورق','مناديل','شوكه','ملعقه','معلقه','شفاط','كوب','طبق','صينيه','تغليف','رول','فويل','استرتش','جوانتي','قفاز'] },
    { key: 'drinks', label: 'مشروبات', words: ['كانز','مياه','ماء','عصير','بيبسي','كولا','سفن','ميرندا','شاي','قهوه','مشروب','صودا','ليمونادا'] }
  ];
  function categoryOf(prod) {
    var n = normName(prod && prod.name);
    for (var i = 0; i < CATEGORY_DEFS.length; i++) {
      var words = CATEGORY_DEFS[i].words;
      for (var j = 0; j < words.length; j++) {
        if (n.indexOf(normName(words[j])) >= 0) return CATEGORY_DEFS[i];
      }
    }
    return { key: 'other', label: 'أخرى', words: [] };
  }
  function categoryAggregate(items) {
    var a = { money: 0, hasMoney: true, pending: 0 };
    items.forEach(function (it) {
      if (it.diff === null || it.diff === undefined || it.price === null || it.price === undefined) { a.hasMoney = false; a.pending++; }
      else a.money += it.diff * it.price;
    });
    return a;
  }
  function categoryMoneyHtml(a) {
    if (!a.hasMoney) return 'لسه ناقص جرد (' + a.pending + ')';
    if (a.money < 0) return '▼ عجز ' + fmt(Math.abs(a.money), 2) + ' ج.م';
    if (a.money > 0) return '▲ زيادة ' + fmt(a.money, 2) + ' ج.م';
    return '✓ مطابق 0.00 ج.م';
  }
  function categoryRowHtml(cat, items) {
    var search = items.map(function (it) { return searchKey(it.p); }).join(' ');
    return '<tr class="ia-category ia-cat-' + esc(cat.key) + '" data-cat-key="' + esc(cat.key) + '" data-search="' + esc(search) + '">' +
      '<td colspan="10"><span class="ia-cat-name">' + esc(cat.label) + '</span>' +
      '<span class="ia-cat-money" data-cat-money>' + categoryMoneyHtml(categoryAggregate(items)) + '</span></td></tr>';
  }
  // يرتب الصفوف حسب القسم، ويحط عنوان القسم قبل أصنافه، وإجمالي الزوج تحت العادي والحار مباشرة
  function categorizedBody(bodyParts, items) {
    var entries = bodyParts.map(function (html, idx) {
      return { html: html, item: items[idx], cat: categoryOf(items[idx].p), idx: idx };
    });
    var order = {};
    CATEGORY_DEFS.concat([{ key: 'other' }]).forEach(function (c, i) { order[c.key] = i; });
    entries.sort(function (a, b) { return (order[a.cat.key] - order[b.cat.key]) || (a.idx - b.idx); });
    var sortedItems = entries.map(function (e) { return e.item; });
    var parts = entries.map(function (e) { return e.html; });
    pairGroups(sortedItems).forEach(function (g) { parts[g.lastIndex] += pairRowHtml(g); });
    var out = '', current = null, groupItems = [];
    entries.forEach(function (e, i) {
      if (!current || current.key !== e.cat.key) {
        current = e.cat;
        groupItems = entries.filter(function (x) { return x.cat.key === current.key; }).map(function (x) { return x.item; });
        out += categoryRowHtml(current, groupItems);
      }
      out += parts[i];
    });
    return out;
  }
  function updateCategoryRows(items) {
    var byKey = {};
    items.forEach(function (it) {
      var cat = categoryOf(it.p);
      if (!byKey[cat.key]) byKey[cat.key] = [];
      byKey[cat.key].push(it);
    });
    document.querySelectorAll('#an-cards tr.ia-category').forEach(function (row) {
      var list = byKey[row.getAttribute('data-cat-key')] || [];
      var cell = row.querySelector('[data-cat-money]');
      if (cell) cell.textContent = categoryMoneyHtml(categoryAggregate(list));
    });
  }

  function normName(t) {
    return String(t || '')
      .replace(/[\u064B-\u0652]/g, '')
      .replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[×xX]/g, '*').replace(/\s+/g, '').toLowerCase();
  }
  function flavorOf(p) {
    var n = normName(p && p.name);
    if (n.indexOf('حار') >= 0 || n.indexOf('سبايسي') >= 0 || n.indexOf('spicy') >= 0) return 'spicy';
    if (n.indexOf('عادي') >= 0 || n.indexOf('normal') >= 0) return 'normal';
    return null;
  }
  function flavorChip(p) {
    var f = flavorOf(p);
    if (f === 'spicy') return '<span class="ia-flavor ia-flavor-spicy">حار 🔥</span>';
    if (f === 'normal') return '<span class="ia-flavor ia-flavor-normal">عادي</span>';
    return '';
  }
  // الفرق بسهم وعلامة، مش باللون بس: ▼ عجز، ▲ زيادة، ✓ صفر
  function diffMark(v) {
    if (v === null || v === undefined) return '—';
    if (v < 0) return '▼ ' + fmt(v, 2);
    if (v > 0) return '▲ +' + fmt(v, 2);
    return '✓ 0.00';
  }
  function pairOf(p) {
    var n = normName(p && p.name);
    var flavor = (n.indexOf('حار') >= 0 || n.indexOf('سبايسي') >= 0 || n.indexOf('spicy') >= 0) ? 'spicy'
      : (n.indexOf('عادي') >= 0 || n.indexOf('normal') >= 0) ? 'normal' : null;
    if (!flavor) return null;
    for (var i = 0; i < PAIR_DEFS.length; i++) {
      if (PAIR_DEFS[i].test(n)) return { key: PAIR_DEFS[i].key, label: PAIR_DEFS[i].label, flavor: flavor };
    }
    return null;
  }
  function pairGroups(items) {
    var groups = {}, order = [];
    items.forEach(function (it, idx) {
      var pr = pairOf(it.p);
      if (!pr) return;
      if (!groups[pr.key]) { groups[pr.key] = { key: pr.key, label: pr.label, members: [], flavors: {}, lastIndex: idx }; order.push(groups[pr.key]); }
      groups[pr.key].members.push(it);
      groups[pr.key].flavors[pr.flavor] = true;
      groups[pr.key].lastIndex = idx;
    });
    // التصفية بس لما العادي والحار الاتنين موجودين
    return order.filter(function (g) { return g.flavors.normal && g.flavors.spicy; });
  }
  function pairAggregate(g) {
    var a = { unit: g.members[0].unit, open: 0, rec: 0, tin: 0, tout: 0, close: 0, sold: 0,
      diff: 0, waste: 0, money: 0, hasClose: true, hasDiff: true, hasMoney: true };
    g.members.forEach(function (it) {
      a.open += it.open || 0; a.rec += it.rec || 0; a.tin += it.tin || 0; a.tout += it.tout || 0;
      a.sold += it.sold || 0; a.waste += it.waste || 0;
      if (it.close === null || it.close === undefined || it.close === '') a.hasClose = false;
      else a.close += Number(it.close) || 0;
      if (it.diff === null || it.diff === undefined) { a.hasDiff = false; a.hasMoney = false; }
      else {
        a.diff += it.diff;
        if (it.price === null || it.price === undefined) a.hasMoney = false;
        else a.money += it.diff * it.price;
      }
    });
    return a;
  }
  function pairDiffHtml(a) {
    if (!a.hasDiff) return '—<small>لسه ناقص جرد</small>';
    var status = a.diff < 0 ? 'عجز نهائي' : (a.diff > 0 ? 'زيادة نهائية' : 'مطابق');
    var money = a.hasMoney ? ((a.money > 0 ? '+' : '') + fmt(a.money, 2) + ' ج.م') : 'الفلوس غير محددة';
    return diffMark(a.diff) + '<small>' + status + ' · ' + money + '</small>';
  }
  function pairRowHtml(g) {
    var a = pairAggregate(g);
    var cls = !a.hasDiff ? '' : (a.diff < 0 ? 'ia-diff-neg' : (a.diff > 0 ? 'ia-diff-pos' : 'ia-diff-zero'));
    var search = g.members.map(function (it) { return searchKey(it.p); }).join(' ');
    return '<tr class="ia-pair-total" data-pair-key="' + esc(g.key) + '" data-search="' + esc(search) + '">' +
      '<td data-f="name">' + esc(g.label) + '</td><td data-f="unit">' + esc(a.unit || '—') + '</td>' +
      '<td data-f="open">' + fmt(a.open, 2) + '</td><td data-f="rec">' + fmt(a.rec, 2) + '</td>' +
      '<td data-f="tin">' + fmt(a.tin, 2) + '</td><td data-f="tout">' + fmt(a.tout, 2) + '</td>' +
      '<td data-f="close">' + (a.hasClose ? fmt(a.close, 2) : '—') + '</td><td data-f="sold">' + fmt(a.sold, 2) + '</td>' +
      '<td data-f="diff" class="' + cls + '">' + pairDiffHtml(a) + '</td><td data-f="waste">' + fmt(a.waste, 2) + '</td></tr>';
  }
  function insertPairRows(parts, items) {
    pairGroups(items).forEach(function (g) { parts[g.lastIndex] += pairRowHtml(g); });
    return parts.join('');
  }
  function updatePairRows(items) {
    var groups = pairGroups(items);
    var byKey = {};
    groups.forEach(function (g) { byKey[g.key] = g; });
    document.querySelectorAll('#an-cards tr.ia-pair-total').forEach(function (row) {
      var g = byKey[row.getAttribute('data-pair-key')];
      if (!g) return;
      var a = pairAggregate(g);
      ['open', 'rec', 'tin', 'tout', 'sold', 'waste'].forEach(function (f) {
        var cell = row.querySelector('[data-f="' + f + '"]');
        if (cell) cell.textContent = fmt(a[f], 2);
      });
      var close = row.querySelector('[data-f="close"]');
      if (close) close.textContent = a.hasClose ? fmt(a.close, 2) : '—';
      var diff = row.querySelector('[data-f="diff"]');
      if (diff) {
        diff.classList.remove('ia-diff-neg', 'ia-diff-pos', 'ia-diff-zero');
        if (a.hasDiff) diff.classList.add(a.diff < 0 ? 'ia-diff-neg' : (a.diff > 0 ? 'ia-diff-pos' : 'ia-diff-zero'));
        diff.innerHTML = pairDiffHtml(a);
      }
    });
  }
  // شكل صف الإجمالي النهائي في css/inventory-analysis.css بمتغيرات الثيم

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
        '<td data-t="diff" class="' + (g.diff < 0 ? 'ia-diff-neg' : (g.diff > 0 ? 'ia-diff-pos' : 'ia-diff-zero')) + '">' + diffMark(g.diff) + '</td><td data-t="waste">' + fmt(g.waste, 2) + '</td></tr>';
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
    var pairItems = [];
    var bodyParts = S.products.map(function (p, i) {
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
      pairItems.push({ p: p, unit: p.unit, open: open, rec: res.rec, tin: sp.tin, tout: sp.tout,
        close: c, sold: num(s), diff: diff, waste: waste, price: p.price });
      var tgt = isTargetProduct(p);
      return '<tr class="ia-row" data-search="' + esc(searchKey(p)) + '">' +
        '<td class="ia-name">' + esc(p.name) + flavorChip(p) + (tgt ? '<span class="ia-target">هدف +20%</span>' : '') + '</td>' +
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
    });
    var body = categorizedBody(bodyParts, pairItems);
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
    var pairItems = [];
    var bodyParts = per.map(function (o) {
      var p = o.p, x = o.x;
      var c = calcRow(p.id, { from: rec.from, to: rec.to }, x.opening, x.sold, x.closing === null ? '' : x.closing);
      var sp = transfersSplit(p.id, rec.from, rec.to);
      rowsForTotals.push({ unit: p.unit, open: x.opening, rec: c.rec, tin: sp.tin, tout: sp.tout,
        close: x.closing, sold: x.sold, diff: o.vr, waste: x.waste });
      pairItems.push({ p: p, unit: p.unit, open: x.opening, rec: c.rec, tin: sp.tin, tout: sp.tout,
        close: x.closing, sold: x.sold, diff: o.vr, waste: x.waste, price: o.price });
      var cls = o.vr === null ? '' : (o.vr < 0 ? 'ia-diff-neg' : (o.vr > 0 ? 'ia-diff-pos' : 'ia-diff-zero'));
      return '<tr class="ia-row" data-search="' + esc(searchKey(p)) + '">' +
        '<td class="ia-name">' + esc(p.name) + flavorChip(p) + '</td><td>' + esc(p.unit) + '</td>' +
        '<td>' + fmt(x.opening, 2) + '</td><td>' + fmt(c.rec, 2) + '</td>' +
        '<td>' + fmt(sp.tin, 2) + '</td><td>' + fmt(sp.tout, 2) + '</td>' +
        '<td>' + (x.closing === null ? '—' : fmt(x.closing, 2)) + '</td><td>' + fmt(x.sold, 2) + '</td>' +
        '<td class="' + cls + '">' + diffMark(o.vr) + '</td><td>' + fmt(x.waste, 2) + '</td></tr>';
    });
    var body = categorizedBody(bodyParts, pairItems);
    host.innerHTML = shell('تحليل المخزون', kpis, '<tbody>' + body + '</tbody>' + totalsFoot(rowsForTotals));
    applySearch('an-cards', 'an-search', 'an-nomatch');
    applyCritFilter();
    renderSavedAnalyses();
    applyInvPickFilter();
  }

  function liveTable() {
    // الإدخال يحدث الصف والإجماليات بس، من غير قفزة شاشة:
    // نحفظ مكان السكرول ونعوض فرق ارتفاع ملخص التحليل لما يظهر أول رقم.
    var wrap = document.querySelector('#an-cards .ia-wrap');
    var host = $('an-live');
    var before = { wrapTop: wrap ? wrap.scrollTop : 0, wrapLeft: wrap ? wrap.scrollLeft : 0,
      winY: window.scrollY || 0, hostH: host ? host.offsetHeight : 0,
      active: document.activeElement };
    origLive();
    var r = anRange();
    if (!r || !r.to) return;
    var rowsForTotals = [];
    var pairItems = [];
    S.products.forEach(function (p) {
      var as = $('as-' + p.id), ac = $('ac-' + p.id);
      if (!as || !ac) return;
      var open = openingFor(p.id, activeMonth);
      var res = calcRow(p.id, r, open, num(as.value), ac.value);
      var sp = transfersSplit(p.id, r.from, r.to);
      var waste = wasteValue(p.id);
      var diff = res.variance === null ? null : res.variance + waste;
      var avEl = $('av-' + p.id);
      if (avEl && diff !== null) avEl.textContent = diffMark(diff);
      var cell = $('avc-' + p.id);
      if (cell) {
        cell.classList.remove('ia-diff-neg', 'ia-diff-pos', 'ia-diff-zero');
        if (diff !== null) cell.classList.add(diff < 0 ? 'ia-diff-neg' : (diff > 0 ? 'ia-diff-pos' : 'ia-diff-zero'));
      }
      rowsForTotals.push({ unit: p.unit, open: open, rec: res.rec, tin: sp.tin, tout: sp.tout,
        close: ac.value, sold: num(as.value), diff: diff, waste: waste });
      pairItems.push({ p: p, unit: p.unit, open: open, rec: res.rec, tin: sp.tin, tout: sp.tout,
        close: ac.value, sold: num(as.value), diff: diff, waste: waste, price: p.price });
    });
    updatePairRows(pairItems);
    updateCategoryRows(pairItems);
    // إجماليات الوحدات تتحدث في مكانها، من غير استبدال tfoot
    var byUnit = {};
    rowsForTotals.forEach(function (x) {
      var u = x.unit || '—';
      if (!byUnit[u]) byUnit[u] = { open: 0, rec: 0, tin: 0, tout: 0, close: 0, sold: 0, diff: 0, waste: 0, hasClose: false };
      var g = byUnit[u];
      g.open += x.open || 0; g.rec += x.rec || 0; g.tin += x.tin || 0; g.tout += x.tout || 0;
      g.sold += x.sold || 0; g.waste += x.waste || 0;
      if (x.close !== null && x.close !== undefined && x.close !== '') { g.close += Number(x.close) || 0; g.hasClose = true; }
      if (x.diff !== null && x.diff !== undefined) g.diff += x.diff;
    });
    document.querySelectorAll('#an-cards tfoot tr[data-ia-total]').forEach(function (row) {
      var g = byUnit[row.getAttribute('data-ia-total')];
      if (!g) return;
      ['open', 'rec', 'tin', 'tout', 'sold', 'waste'].forEach(function (f) {
        var cell = row.querySelector('[data-t="' + f + '"]');
        if (cell) cell.textContent = fmt(g[f], 2);
      });
      var close = row.querySelector('[data-t="close"]');
      if (close) close.textContent = g.hasClose ? fmt(g.close, 2) : '—';
      var diff = row.querySelector('[data-t="diff"]');
      if (diff) {
        diff.classList.remove('ia-diff-neg', 'ia-diff-pos', 'ia-diff-zero');
        diff.classList.add(g.diff < 0 ? 'ia-diff-neg' : (g.diff > 0 ? 'ia-diff-pos' : 'ia-diff-zero'));
        diff.textContent = diffMark(g.diff);
      }
    });
    // تثبيت الشاشة: نفس سكرول الجدول، وتعويض فرق ارتفاع الملخص
    if (wrap) { wrap.scrollTop = before.wrapTop; wrap.scrollLeft = before.wrapLeft; }
    var hostAfter = $('an-live');
    var delta = (hostAfter ? hostAfter.offsetHeight : 0) - before.hostH;
    if (delta && before.active && document.contains(before.active)) {
      window.scrollTo(window.scrollX || 0, before.winY + delta);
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
        det = det && det.classList.contains('ia-detail') ? det : null;
        var pair = det ? det.nextElementSibling : row.nextElementSibling;
        pair = pair && pair.classList.contains('ia-pair-total') ? pair : null;
        pairs.push({ row: row, det: det, pair: pair,
          crit: row.querySelector('.ia-diff-neg') ? 1 : 0 });
      });
      pairs.sort(function (a, b) { return b.crit - a.crit; });
      pairs.forEach(function (x) { tbody.appendChild(x.row); if (x.det) tbody.appendChild(x.det); if (x.pair) tbody.appendChild(x.pair); });
    };
  }
  renderAnalysis = renderTable;
  renderAnalysisSummary = renderSummaryTable;
  liveAn = liveTable;
  window.KansasInventoryAnalysis = { render: renderTable, summary: renderSummaryTable,
    _pairs: { pairOf: pairOf, pairGroups: pairGroups, pairAggregate: pairAggregate },
    _categories: { categoryOf: categoryOf, categoryAggregate: categoryAggregate, categorizedBody: categorizedBody, CATEGORY_DEFS: CATEGORY_DEFS },
    _ui: { flavorOf: flavorOf, flavorChip: flavorChip, diffMark: diffMark },
    _orig: { render: origRender, summary: origSummary, live: origLive } };
})();
