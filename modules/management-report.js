/* KANSAS PREMIUM — تقرير الإدارة الشهري
   قراءة فقط: يقرأ لقطة واحدة من بيانات البرنامج المتزامنة مع Firebase
   (قنوات البيع + الإيراد اليومي) ولا يكتب أي شيء في أي مكان.
   لا يغيّر أي معادلة ولا يلمس تاب تقرير الإيرادات. */
(function () {
  'use strict';
  var CH = [
    { k: 'delivery', n: 'دليفري', color: '#E11D48' },
    { k: 'takeaway', n: 'تيك أوي', color: '#F59E0B' },
    { k: 'saloon', n: 'صالة', color: '#2563EB' },
    { k: 'pickup', n: 'بيكب', color: '#16A34A' },
    { k: 'drive', n: 'درايف ثرو', color: '#7C3AED' }
  ];
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var ROOT = null, SNAP = null, MONTH = null;

  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function pad2(n){return String(n).padStart(2,'0');}
  function isNum(x){return x!==null&&x!==undefined&&typeof x!=='boolean'&&!(typeof x==='string'&&x.trim()==='')&&isFinite(Number(x));}
  function fmt(n,d){return isNum(n)?Number(n).toLocaleString('en-US',{minimumFractionDigits:d||0,maximumFractionDigits:d||0}):'—';}
  function fmt2(n){return isNum(n)?Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';}
  function pct1(n){return isNum(n)?Number(n).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+'%':'—';}
  function signedPct(n){return isNum(n)?(n>0?'+':'')+pct1(n):'—';}
  function ltr(s){return '<bdi dir="ltr">'+s+'</bdi>';}
  function monthLabel(m){var p=m.split('-');return (MONTHS[Number(p[1])-1]||p[1])+' '+p[0];}
  function shiftMonth(m,delta){var p=m.split('-').map(Number);var d=new Date(Date.UTC(p[0],p[1]-1+delta,1));return d.getUTCFullYear()+'-'+pad2(d.getUTCMonth()+1);}
  function daysInMonth(m){var p=m.split('-').map(Number);return new Date(Date.UTC(p[0],p[1],0)).getUTCDate();}

  /* لقطة واحدة مجمدة من البيانات المتزامنة — قراءة فقط، صفر كتابة */
  function takeSnapshot(){
    var channels = null;
    try { if (typeof S !== 'undefined' && S && S.channels && S.channels.years && Object.keys(S.channels.years).length) channels = S.channels; } catch(e){}
    if (!channels) { try { var raw = localStorage.getItem('kansas_channels_v1'); if (raw) channels = JSON.parse(raw); } catch(e){} }
    var sales = {}, lyDaily = {}, monthly = {};
    try { if (typeof S !== 'undefined' && S) { sales = S.sales||{}; lyDaily = S.lyDaily||{}; monthly = S.monthly||{}; } } catch(e){}
    return JSON.parse(JSON.stringify({ channels: channels||{years:{}}, sales: sales, lyDaily: lyDaily, monthly: monthly, at: new Date() }));
  }

  function channelDay(snap, date){
    var y = snap.channels && snap.channels.years && snap.channels.years[date.slice(0,4)];
    return (y && y.days && y.days[date]) || null;
  }
  /* مجموع قنوات شهر، اختياريًا لأيام محددة بس (للمقارنة بنفس عدد الأيام) */
  function channelsMonth(snap, month, onlyDays){
    var out = { rev:0, ord:0, days:0, dayNums:[], byCh:{}, has:false };
    CH.forEach(function(c){ out.byCh[c.k] = { rev:0, ord:0, has:false }; });
    var n = daysInMonth(month);
    for (var d=1; d<=n; d++){
      if (onlyDays && onlyDays.indexOf(d) === -1) continue;
      var rec = channelDay(snap, month+'-'+pad2(d));
      if (!rec) continue;
      var dayHas = false;
      CH.forEach(function(c){
        var v = rec[c.k]; if (!v) return;
        if (isNum(v.rev)) { out.byCh[c.k].rev += Number(v.rev); out.rev += Number(v.rev); out.byCh[c.k].has = true; dayHas = true; }
        if (isNum(v.ord)) { out.byCh[c.k].ord += Number(v.ord); out.ord += Number(v.ord); out.byCh[c.k].has = true; dayHas = true; }
      });
      if (dayHas) { out.days++; out.dayNums.push(d); out.has = true; }
    }
    return out;
  }
  function salesMonth(snap, month, onlyDays){
    var out = { rev:0, ord:0, days:0, dayNums:[], has:false };
    var n = daysInMonth(month);
    for (var d=1; d<=n; d++){
      if (onlyDays && onlyDays.indexOf(d) === -1) continue;
      var r = snap.sales[month+'-'+pad2(d)];
      if (!r) continue;
      out.rev += Number(r.revenue||0); out.ord += Number(r.orders||0);
      out.days++; out.dayNums.push(d); out.has = true;
    }
    return out;
  }
  function lyMonth(snap, month, onlyDays){
    /* نفس الشهر السنة اللي فاتت: قنوات، ثم يومي السنة اللي فاتت، ثم إعدادات الشهر */
    var ly = shiftMonth(month,-12);
    var c = channelsMonth(snap, ly, onlyDays);
    if (c.has) return { rev:c.rev, ord:c.ord, days:c.days, has:true, src:'قنوات البيع' };
    var out = { rev:0, ord:0, days:0, has:false, src:'يومي السنة اللي فاتت' };
    var n = daysInMonth(ly);
    for (var d=1; d<=n; d++){
      if (onlyDays && onlyDays.indexOf(d) === -1) continue;
      var r = snap.lyDaily[ly+'-'+pad2(d)];
      if (!r) continue;
      out.rev += Number(r.rev||0); out.ord += Number(r.orders||0); out.days++; out.has = true;
    }
    if (out.has) return out;
    var cfg = snap.monthly[month] || {};
    if (!onlyDays && (Number(cfg.ly_rev)>0 || Number(cfg.ly_orders)>0))
      return { rev:Number(cfg.ly_rev||0), ord:Number(cfg.ly_orders||0), days:null, has:true, src:'إعدادات الشهر' };
    return { rev:null, ord:null, days:0, has:false, src:null };
  }

  /* إجمالي أي شهر من مصدره المتاح: قنوات البيع لو مدخلة، وإلا الإيراد اليومي.
     كل شهر مستقل: ديسمبر قنواته مدخلة ونوفمبر موجود في الإيراد اليومي،
     فالمقارنة لازم تقرأ نوفمبر من الإيراد اليومي مش تستنى قنواته. */
  function monthTotal(snap, month, onlyDays){
    var c = channelsMonth(snap, month, onlyDays);
    if (c.has) { c.src = 'قنوات البيع'; return c; }
    var s = salesMonth(snap, month, onlyDays);
    if (s.has) s.src = 'الإيراد اليومي';
    return s;
  }

  function compute(month){
    var snap = SNAP;
    var curCh = channelsMonth(snap, month);
    var cur = monthTotal(snap, month);
    var totalDays = daysInMonth(month);
    var partial = cur.has && cur.days < totalDays;
    var onlyDays = partial ? cur.dayNums : null;

    var prevM = shiftMonth(month,-1);
    var prevSame = monthTotal(snap, prevM, onlyDays);
    var prevFull = monthTotal(snap, prevM);
    var ly = lyMonth(snap, month, onlyDays);
    var lyFull = lyMonth(snap, month, null);

    function cmp(base){
      if (!cur.has || !base || !base.has || !isNum(base.rev) || Number(base.rev) === 0) return { ach:null, change:null, diff:null };
      return { ach: cur.rev/base.rev*100, change:(cur.rev-base.rev)/Math.abs(base.rev)*100, diff: cur.rev-base.rev };
    }
    return {
      month: month, at: snap.at, source: cur.has ? cur.src : null,
      cur: cur, curCh: curCh, totalDays: totalDays, partial: partial,
      prevM: prevM, prevSame: prevSame, prevFull: prevFull, prevCmp: cmp(prevSame),
      lyM: shiftMonth(month,-12), ly: ly, lyFull: lyFull, lyCmp: cmp(ly),
      prevWarn: (partial && prevSame.has && prevSame.days!==null && prevSame.days < cur.days) ? 'تحذير: أيام المقارنة ناقصة ('+prevSame.days+' من '+cur.days+')' : null,
      lyWarn: (partial && ly.has && ly.days!==null && ly.days < cur.days) ? 'تحذير: أيام المقارنة ناقصة ('+ly.days+' من '+cur.days+')' : null,
      avg: (cur.has && cur.ord>0) ? cur.rev/cur.ord : null
    };
  }

  function cmpRow(label, base, c, note){
    var cls = c.change===null ? '' : (c.change>=0 ? 'mr-up' : 'mr-down');
    var arrow = c.change===null ? '' : (c.change>=0 ? '▲ ' : '▼ ');
    return '<tr><td>'+esc(label)+(base&&base.src?' <span class="mr-note">المصدر: '+esc(base.src)+'</span>':'')+(note?' <span class="mr-note">'+esc(note)+'</span>':'')+'</td>'
      + '<td>'+(base&&base.has?ltr(fmt(base.rev)):'—')+'</td>'
      + '<td>'+(base&&base.has?ltr(fmt(base.ord)):'—')+'</td>'
      + '<td class="'+cls+'">'+(c.ach===null?'—':ltr(pct1(c.ach)))+'</td>'
      + '<td class="'+cls+'">'+(c.change===null?'—':arrow+ltr(signedPct(c.change)))+'</td>'
      + '<td class="'+cls+'">'+(c.diff===null?'—':ltr((c.diff>0?'+':'')+fmt(c.diff)))+'</td></tr>';
  }

  function render(){
    if (!ROOT) return;
    if (!MONTH) MONTH = (typeof activeMonth !== 'undefined' && activeMonth) ? activeMonth : (function(){var d=new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1);})();
    if (!SNAP) SNAP = takeSnapshot();
    var r = compute(MONTH);
    var atTxt = new Date(r.at).toLocaleString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',day:'numeric',month:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})+' بتوقيت القاهرة';
    var chRows = CH.map(function(c){
      var v = r.curCh.byCh[c.k];
      var share = (r.curCh.has && r.curCh.rev>0 && v.has) ? v.rev/r.curCh.rev*100 : null;
      return '<div class="mr-ch"><div class="mr-ch-top"><span class="mr-ch-name"><i style="background:'+c.color+'"></i>'+c.n+'</span>'
        + '<span class="mr-ch-val">'+(v.has?ltr(fmt(v.rev)):'—')+' <small>ج.م</small></span>'
        + '<span class="mr-ch-ord">'+(v.has?ltr(fmt(v.ord))+' عملية':'—')+'</span>'
        + '<span class="mr-ch-share">'+(share===null?'—':ltr(pct1(share)))+'</span></div>'
        + '<div class="mr-bar"><span style="width:'+(share===null?0:Math.min(100,share))+'%;background:'+c.color+'"></span></div></div>';
    }).join('');

    ROOT.innerHTML =
      '<div class="card mr-card">'
      + '<div class="mr-head"><div><div class="mr-title">تقرير الإدارة الشهري</div>'
      + '<div class="mr-sub">كانساس زهراء المعادي — '+esc(monthLabel(r.month))
      + (r.partial ? ' <span class="mr-badge">جزئي: '+r.cur.days+' من '+r.totalDays+' يوم</span>' : '')
      + '</div><div class="mr-note">آخر قراءة: '+esc(atTxt)+(r.source?' — المصدر: '+esc(r.source):'')+' — قراءة فقط من قاعدة البيانات</div></div>'
      + '<div class="mr-tools"><input type="month" id="mr-month" class="inp sm" value="'+r.month+'">'
      + '<button class="btn" id="mr-refresh">تحديث</button>'
      + '<button class="btn btn-gold" id="mr-export">تصدير صورة</button></div></div>'
      + (r.cur.has
        ? '<div class="mr-kpis">'
          + '<div class="mr-kpi mr-kpi-main"><span>إجمالي الإيراد</span><b>'+ltr(fmt(r.cur.rev))+'</b><small>ج.م</small></div>'
          + '<div class="mr-kpi"><span>عدد العمليات</span><b>'+ltr(fmt(r.cur.ord))+'</b><small>عملية</small></div>'
          + '<div class="mr-kpi"><span>متوسط الفاتورة</span><b>'+(r.avg===null?'—':ltr(fmt2(r.avg)))+'</b><small>ج.م</small></div></div>'
          + '<div class="mr-sec">قنوات البيع</div>'
          + (r.curCh.has ? chRows : '<div class="mr-note">لا توجد بيانات قنوات لهذا الشهر — الإجمالي من الإيراد اليومي.</div>')
          + '<div class="mr-sec">المقارنات ونسبة التحقيق</div>'
          + '<div class="tbl-wrap"><table class="mr-tbl"><thead><tr><th>الفترة</th><th>الإيراد</th><th>العمليات</th><th>التحقيق</th><th>التغير</th><th>الفرق</th></tr></thead><tbody>'
          + cmpRow(monthLabel(r.month)+' (الحالي)', r.cur, {ach:r.cur.has?100:null,change:null,diff:null}, r.partial?r.cur.days+' يوم':'')
          + cmpRow(monthLabel(r.prevM)+' (السابق)', r.prevSame, r.prevCmp, [r.partial?'نفس الأيام':'',r.prevWarn||''].filter(Boolean).join(' — '))
          + (r.partial && r.prevFull.has ? cmpRow(monthLabel(r.prevM)+' كامل', r.prevFull, {ach:null,change:null,diff:null}, 'للمعلومية') : '')
          + cmpRow(monthLabel(r.lyM)+' (السنة اللي فاتت)', r.ly, r.lyCmp, r.ly.has ? [r.partial?'نفس الأيام':'',r.lyWarn||''].filter(Boolean).join(' — ') : 'لا توجد بيانات')
          + (r.partial && r.lyFull.has ? cmpRow(monthLabel(r.lyM)+' كامل', r.lyFull, {ach:null,change:null,diff:null}, 'للمعلومية') : '')
          + '</tbody></table></div>'
          + '<div class="mr-note">نسبة التحقيق = إيراد الشهر ÷ إيراد فترة المقارنة. الشهر الجزئي يُقارن بنفس عدد الأيام المسجلة.</div>'
        : '<div class="mr-empty">لا توجد بيانات مسجلة لشهر '+esc(monthLabel(r.month))+'.</div>')
      + '</div>';

    var mi = document.getElementById('mr-month');
    if (mi) mi.addEventListener('change', function(){ if (mi.value) { MONTH = mi.value; SNAP = takeSnapshot(); render(); } });
    var rf = document.getElementById('mr-refresh');
    if (rf) rf.addEventListener('click', function(){ SNAP = takeSnapshot(); render(); });
    var ex = document.getElementById('mr-export');
    if (ex) ex.addEventListener('click', function(){ exportImage(r); });
  }

  function rr(x,a,b,w,h,rad){ if (x.roundRect) { x.roundRect(a,b,w,h,rad); return; } rad=Math.min(rad,w/2,h/2); x.moveTo(a+rad,b); x.arcTo(a+w,b,a+w,b+h,rad); x.arcTo(a+w,b+h,a,b+h,rad); x.arcTo(a,b+h,a,b,rad); x.arcTo(a,b,a+w,b,rad); x.closePath(); }
  /* تصدير صورة مرسومة على Canvas: عربي RTL ثابت الشكل على كل جهاز */
  function exportImage(r){
    var W = 1080, H = 1520, scale = 2;
    var cv = document.createElement('canvas'); cv.width = W*scale; cv.height = H*scale;
    var x = cv.getContext('2d'); x.scale(scale,scale);
    x.fillStyle = '#FFFFFF'; x.fillRect(0,0,W,H);
    x.fillStyle = '#B91C1C'; x.fillRect(0,0,W,150);
    x.fillStyle = '#FFFFFF'; x.direction = 'rtl'; x.textAlign = 'center';
    x.font = '800 46px "Segoe UI",Tahoma,sans-serif';
    x.fillText('تقرير الإدارة الشهري — كانساس زهراء المعادي', W/2, 68);
    x.font = '700 34px "Segoe UI",Tahoma,sans-serif';
    x.fillText(monthLabel(r.month) + (r.partial ? ' (جزئي: '+r.cur.days+' من '+r.totalDays+' يوم)' : ''), W/2, 122);

    function card(cx, cy, w, h, label, value, unit, main){
      x.fillStyle = main ? '#FEF2F2' : '#F8FAFC';
      x.strokeStyle = main ? '#FCA5A5' : '#E2E8F0'; x.lineWidth = 2;
      x.beginPath(); rr(x,cx,cy,w,h,20); x.fill(); x.stroke();
      x.fillStyle = '#475569'; x.font = '700 28px "Segoe UI",Tahoma,sans-serif'; x.textAlign='center'; x.direction='rtl';
      x.fillText(label, cx+w/2, cy+48);
      x.fillStyle = '#0F172A'; x.font = '800 52px "Segoe UI",Tahoma,sans-serif'; x.direction='ltr';
      x.fillText(value, cx+w/2, cy+112);
      x.fillStyle = '#64748B'; x.font = '700 24px "Segoe UI",Tahoma,sans-serif'; x.direction='rtl';
      x.fillText(unit, cx+w/2, cy+146);
    }
    card(40, 190, 470, 170, 'إجمالي الإيراد', r.cur.has?fmt(r.cur.rev):'—', 'ج.م', true);
    card(540, 190, 240, 170, 'عدد العمليات', r.cur.has?fmt(r.cur.ord):'—', 'عملية', false);
    card(810, 190, 230, 170, 'متوسط الفاتورة', r.avg===null?'—':fmt2(r.avg), 'ج.م', false);

    var y = 420;
    x.fillStyle = '#0F172A'; x.font = '800 34px "Segoe UI",Tahoma,sans-serif'; x.direction='rtl'; x.textAlign='right';
    x.fillText('قنوات البيع', W-40, y); y += 26;
    CH.forEach(function(c){
      var v = r.curCh.byCh[c.k];
      var share = (r.curCh.has && r.curCh.rev>0 && v.has) ? v.rev/r.curCh.rev*100 : null;
      y += 64;
      x.fillStyle = c.color; x.beginPath(); x.arc(W-58, y-12, 11, 0, 7); x.fill();
      x.fillStyle = '#0F172A'; x.font = '700 30px "Segoe UI",Tahoma,sans-serif'; x.direction='rtl'; x.textAlign='right';
      x.fillText(c.n, W-84, y);
      x.direction='ltr'; x.textAlign='left'; x.font = '800 30px "Segoe UI",Tahoma,sans-serif';
      x.fillText(v.has?fmt(v.rev):'—', 40, y);
      x.fillStyle = '#475569'; x.font = '700 26px "Segoe UI",Tahoma,sans-serif';
      x.fillText(share===null?'—':pct1(share), 330, y);
      x.fillStyle = '#E2E8F0'; x.beginPath(); rr(x,40, y+14, W-80, 12, 6); x.fill();
      if (share!==null){ x.fillStyle = c.color; x.beginPath(); rr(x,W-40-(W-80)*Math.min(100,share)/100, y+14, (W-80)*Math.min(100,share)/100, 12, 6); x.fill(); }
      y += 26;
    });

    y += 56;
    x.fillStyle = '#0F172A'; x.font = '800 34px "Segoe UI",Tahoma,sans-serif'; x.direction='rtl'; x.textAlign='right';
    x.fillText('المقارنات ونسبة التحقيق', W-40, y); y += 20;
    function cmpLine(label, base, c){
      y += 66;
      x.fillStyle = '#F8FAFC'; x.strokeStyle = '#E2E8F0'; x.lineWidth = 2;
      x.beginPath(); rr(x,40, y-46, W-80, 60, 14); x.fill(); x.stroke();
      x.fillStyle = '#0F172A'; x.font = '700 28px "Segoe UI",Tahoma,sans-serif'; x.direction='rtl'; x.textAlign='right';
      x.fillText(label, W-64, y-6);
      x.direction='ltr'; x.textAlign='left'; x.font = '800 28px "Segoe UI",Tahoma,sans-serif';
      x.fillText(base&&base.has?fmt(base.rev):'—', 64, y-6);
      if (c.ach!==null){
        x.fillStyle = c.change>=0 ? '#166534' : '#991B1B';
        x.fillText(pct1(c.ach), 400, y-6);
      }
    }
    cmpLine(monthLabel(r.month)+' (الحالي)'+(r.cur.src?' — '+r.cur.src:''), r.cur, {ach:null,change:null});
    cmpLine(monthLabel(r.prevM)+' (السابق)'+(r.prevSame.src?' — '+r.prevSame.src:'')+(r.partial?' — نفس الأيام':'')+(r.prevWarn?' — '+r.prevWarn:''), r.prevSame, r.prevCmp);
    if (r.partial && r.prevFull.has) cmpLine(monthLabel(r.prevM)+' كامل — للمعلومية'+(r.prevFull.src?' — '+r.prevFull.src:''), r.prevFull, {ach:null,change:null});
    cmpLine(monthLabel(r.lyM)+' (السنة اللي فاتت)'+(r.ly.src?' — '+r.ly.src:'')+(r.ly.has?(r.partial?' — نفس الأيام':''):' — لا توجد بيانات')+(r.lyWarn?' — '+r.lyWarn:''), r.ly, r.lyCmp);
    if (r.partial && r.lyFull.has) cmpLine(monthLabel(r.lyM)+' كامل — للمعلومية'+(r.lyFull.src?' — '+r.lyFull.src:''), r.lyFull, {ach:null,change:null});

    x.fillStyle = '#64748B'; x.font = '600 22px "Segoe UI",Tahoma,sans-serif'; x.direction='rtl'; x.textAlign='center';
    x.fillText('KANSAS PREMIUM — آخر قراءة: '+new Date(r.at).toLocaleString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',day:'numeric',month:'numeric',hour:'numeric',minute:'2-digit'})+' بتوقيت القاهرة'+(r.source?' — مصدر الشهر: '+r.source:''), W/2, H-36);

    cv.toBlob(function(blob){
      if (!blob) return;
      var name = 'kansas-management-report-'+r.month+'.png';
      var file = null;
      try { file = new File([blob], name, {type:'image/png'}); } catch(e){}
      if (file && navigator.canShare && navigator.canShare({files:[file]})) {
        navigator.share({files:[file], title:'تقرير الإدارة الشهري'}).catch(function(err){ if (err && err.name==='AbortError') return; download(blob,name); });
      } else download(blob,name);
    }, 'image/png');
  }
  function download(blob,name){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  window.KansasManagementReport = {
    open: function(root){ ROOT = root; SNAP = takeSnapshot(); render(); },
    refresh: function(){ if (ROOT) { SNAP = takeSnapshot(); render(); } },
    _compute: function(month){ SNAP = takeSnapshot(); return compute(month); }
  };
})();
