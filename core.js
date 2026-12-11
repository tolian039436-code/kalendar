/* Календарь сборов — ядро планирования (без DOM). Даты — строки YYYY-MM-DD. Версия данных 2. */
var Core = (function () {
  var MGEN = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  var MNOM = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
  var MPREP = ['январе','феврале','марте','апреле','мае','июне','июле','августе','сентябре','октябре','ноябре','декабре'];
  var WD = ['вс','пн','вт','ср','чт','пт','сб'];
  function pad(n) { return String(n).padStart(2, '0'); }
  var D = {
    parse: function (s) { var p = s.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); },
    fmt: function (t) { var x = new Date(t); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); },
    add: function (s, n) { return D.fmt(D.parse(s) + n * 864e5); },
    diff: function (a, b) { return Math.round((D.parse(a) - D.parse(b)) / 864e5); },
    ms: function (M) { return M + '-01'; },
    me: function (M) { var p = M.split('-').map(Number); return D.fmt(Date.UTC(p[0], p[1], 0)); },
    mo: function (s) { return s.slice(0, 7); },
    shift: function (M, n) { var p = M.split('-').map(Number); return D.fmt(Date.UTC(p[0], p[1] - 1 + n, 1)).slice(0, 7); },
    today: function () { var x = new Date(); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); },
    wd: function (s) { return new Date(D.parse(s)).getUTCDay(); },
    ok: function (s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && D.fmt(D.parse(s)) === s; }
  };
  function fmtD(s, wd) { var t = new Date(D.parse(s)); var r = t.getUTCDate() + ' ' + MGEN[t.getUTCMonth()]; if (wd) r += ', ' + WD[t.getUTCDay()]; return r; }
  function fmtR(a, b) {
    if (a === b) return fmtD(a);
    if (D.mo(a) === D.mo(b)) return +a.slice(8) + '–' + fmtD(b);
    return fmtD(a) + ' – ' + fmtD(b);
  }
  function monthTitle(M) { var p = M.split('-'); var n = MNOM[+p[1] - 1]; return n[0].toUpperCase() + n.slice(1) + ' ' + p[0]; }
  function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
  function uid() { return 'c' + Math.random().toString(36).slice(2, 9); }
  function ovl(a, b) { return !(a.end < b.send || b.end < a.send); }
  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }
  function bySend(a, b) { return a.send < b.send ? -1 : a.send > b.send ? 1 : 0; }

  /* ---------- Встроенный календарь (работает без интернета) ---------- */
  var YMIN = 2000, YMAX = 2099;
  var BASE_SRC = 'Встроенный календарь: неподвижные праздники — по новому стилю (гражданский календарь, РПЦ); Пасха — расчёт по юлианской (александрийской) пасхалии с переводом на новый стиль (+13 дней, верно для 1900–2099). Поддерживаемые годы: 2000–2099.';
  // tier: pascha — Пасха, twelve — двунадесятые, great — великие, saint — дни памяти, важные для проекта
  var FIXED = [
    { md: '01-07', title: 'Рождество Христово', key: 'rozhdestvo', tier: 'twelve', col: 'Рождественский сбор' },
    { md: '01-14', title: 'Обрезание Господне. Святителя Василия Великого', key: 'obrezanie', tier: 'great', col: '' },
    { md: '01-19', title: 'Крещение Господне (Богоявление)', key: 'kreshchenie', tier: 'twelve', col: 'Крещенский сбор' },
    { md: '02-15', title: 'Сретение Господне', key: 'sretenie', tier: 'twelve', col: 'Сретенский сбор' },
    { md: '03-08', title: 'Обретение мощей блаженной Матроны Московской', key: 'matrona-obretenie', tier: 'saint', col: '' },
    { md: '04-07', title: 'Благовещение Пресвятой Богородицы', key: 'blagoveshchenie', tier: 'twelve', col: 'Благовещенский сбор' },
    { md: '05-02', title: 'Блаженной Матроны Московской (день преставления)', key: 'matrona', tier: 'saint', col: '' },
    { md: '05-22', title: 'Перенесение мощей святителя Николая Чудотворца из Мир Ликийских в Бари', key: 'nikolai-letnii', tier: 'saint', col: '' },
    { md: '07-07', title: 'Рождество Иоанна Предтечи', key: 'rozhdestvo-ioanna', tier: 'great', col: '' },
    { md: '07-12', title: 'Святых первоверховных апостолов Петра и Павла', key: 'petr-pavel', tier: 'great', col: '' },
    { md: '08-19', title: 'Преображение Господне', key: 'preobrazhenie', tier: 'twelve', col: 'Преображенский сбор' },
    { md: '08-28', title: 'Успение Пресвятой Богородицы', key: 'uspenie', tier: 'twelve', col: 'Успенский сбор' },
    { md: '09-11', title: 'Усекновение главы Иоанна Предтечи', key: 'useknovenie', tier: 'great', col: '' },
    { md: '09-21', title: 'Рождество Пресвятой Богородицы', key: 'rozhdestvo-bogorodicy', tier: 'twelve', col: 'Сбор к Рождеству Богородицы' },
    { md: '09-27', title: 'Воздвижение Креста Господня', key: 'vozdvizhenie', tier: 'twelve', col: 'Крестовоздвиженский сбор' },
    { md: '10-14', title: 'Покров Пресвятой Богородицы', key: 'pokrov', tier: 'great', col: 'Покровский сбор' },
    { md: '12-04', title: 'Введение во храм Пресвятой Богородицы', key: 'vvedenie', tier: 'twelve', col: 'Введенский сбор' },
    { md: '12-19', title: 'Святителя Николая, архиепископа Мир Ликийских, чудотворца', key: 'nikolai-zimnii', tier: 'saint', col: '' },
    { md: '12-25', title: 'Святителя Спиридона, епископа Тримифунтского, чудотворца', key: 'spiridon', tier: 'saint', col: '' }
  ];
  var MOVABLE = [
    { off: -7, title: 'Вход Господень в Иерусалим', key: 'vhod-v-ierusalim', tier: 'twelve', col: 'Сбор ко Входу Господню в Иерусалим' },
    { off: 0, title: 'Светлое Христово Воскресение. Пасха', key: 'pascha', tier: 'pascha', col: 'Пасхальный сбор' },
    { off: 39, title: 'Вознесение Господне', key: 'voznesenie', tier: 'twelve', col: 'Вознесенский сбор' },
    { off: 49, title: 'День Святой Троицы. Пятидесятница', key: 'troica', tier: 'twelve', col: 'Троицкий сбор' }
  ];
  var TIER = { pascha: 'Пасха', twelve: 'Двунадесятый праздник', great: 'Великий праздник', saint: 'День памяти', other: 'Дата из календаря' };
  function pascha(y) {
    var a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
    var m = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
    return D.add(y + '-' + pad(m) + '-' + pad(day), 13); // юлианская дата → новый стиль (1900–2099)
  }
  var baseCache = {};
  function baseYear(y) {
    y = +y;
    if (y < YMIN || y > YMAX) return [];
    if (baseCache[y]) return baseCache[y];
    var p = pascha(y), r = [];
    function mk(date, x, src) { return { id: date + '-' + x.key, date: date, title: x.title, key: x.key, tier: x.tier, col: x.col, base: true, source: src }; }
    FIXED.forEach(function (x) { r.push(mk(y + '-' + x.md, x, 'Встроенный календарь (неподвижный праздник, новый стиль)')); });
    MOVABLE.forEach(function (x) { r.push(mk(D.add(p, x.off), x, 'Встроенный календарь: расчёт от Пасхи ' + y + ' года (' + fmtD(p) + ')')); });
    baseCache[y] = r.sort(byDate);
    return baseCache[y];
  }
  function normTitle(t) { return String(t || '').toLowerCase().replace(/[^а-яёa-z0-9]+/g, ' ').trim(); }
  function feastsIn(st, from, to) {
    var map = {}, y;
    for (y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) baseYear(y).forEach(function (f) { if (f.date >= from && f.date <= to) map[f.id] = f; });
    (st.calendar.entries || []).forEach(function (f) {
      if (f.date < from || f.date > to) return;
      var id = f.id;
      if (!map[id]) { // импорт того же праздника без ключа — сопоставить с базовым по дате и названию
        var same = Object.keys(map).map(function (k) { return map[k]; }).find(function (b) { return b.base && b.date === f.date && (b.key === f.key || normTitle(b.title) === normTitle(f.title)); });
        if (same) id = same.id;
      }
      var b = map[id];
      map[id] = Object.assign({}, b || {}, f, { id: id, tier: f.tier || (b && b.tier) || 'other', col: f.col || (b && b.col) || '', key: f.key || (b && b.key) || '', base: false, imported: true });
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(byDate);
  }
  function feastById(st, id) {
    if (!id) return null;
    var y = +String(id).slice(0, 4);
    var f = (st.calendar.entries || []).find(function (x) { return x.id === id; });
    var b = baseYear(y).find(function (x) { return x.id === id; });
    if (f) return Object.assign({}, b || {}, f, { tier: f.tier || (b && b.tier) || 'other', col: f.col || (b && b.col) || '' });
    return b || null;
  }
  function calStatus(st, M) {
    var y = +M.slice(0, 4), supported = y >= YMIN && y <= YMAX;
    var full = (st.calendar.fullYears || {})[y];
    var imp = (st.calendar.entries || []).filter(function (f) { return D.mo(f.date) === M; }).length;
    var code = full ? 'full' : supported ? (imp ? 'base+part' : 'base') : (imp ? 'part' : 'none');
    var text = full ? 'Полный календарь на ' + y + ' год загружен (' + full.source + ')'
      : supported ? 'Основные праздники доступны' + (imp ? ' · импортирована часть дат (' + imp + ')' : '') + '. Полный календарь на год не загружен: дни памяти святых, кроме важных для проекта, не учитываются.'
      : imp ? 'Год ' + y + ' вне встроенного календаря (2000–2099). Импортирована только часть дат (' + imp + ') — календарь неполный.'
      : 'Год ' + y + ' вне встроенного календаря (2000–2099), даты не загружены. Это не значит, что праздников нет — импортируйте календарь.';
    return { code: code, text: text, supported: supported, full: !!full, imported: imp };
  }

  /* ---------- Направления и настройки праздников ---------- */
  function dirById(st, id) { return st.directions.find(function (d) { return d.id === id; }); }
  function dirName(st, id) { var d = dirById(st, id); return d ? d.name : 'направление не выбрано'; }
  function dirLabel(d) { return d ? d.name + (d.place ? ' — ' + d.place : '') : 'Направление не выбрано'; }
  function isManual(c) { return !!(c.manual && Object.keys(c.manual).some(function (k) { return c.manual[k]; })); }
  function isLocked(c, today) { return c.status === 'sent' || c.status === 'confirmed' || !!c.pinned || isManual(c) || c.send < today; }
  function avail(d, s, e) {
    if (!d || d.active === false) return false;
    return !(d.unavailable || []).some(function (u) { return !(e < u.from || u.to < s); });
  }
  function matchTerm(d, f) {
    if (!d || !f) return null;
    var t = (f.title || '').toLowerCase(), k = (f.key || '').toLowerCase();
    return (d.feastMatch || []).find(function (m) { m = String(m).trim().toLowerCase(); return m && (m === k || t.indexOf(m) >= 0); }) || null;
  }
  function prefKey(f) { return f.key || f.id; }
  function prefOf(st, f) {
    var p = (st.feastPrefs || {})[prefKey(f)] || {};
    var def = f.tier === 'pascha' || f.tier === 'twelve' ? 'high' : 'normal';
    return { key: prefKey(f), priority: p.priority || def, prefer: (p.prefer || []).filter(function (id) { return dirById(st, id); }), lead: +p.lead || 0, def: def };
  }
  // Кандидаты: сначала ваш выбор для праздника, затем направления с прямой связью (основные — первыми)
  function cands(st, f) {
    var pr = prefOf(st, f), r = [], seen = {};
    pr.prefer.forEach(function (id) { var d = dirById(st, id); if (d && d.active !== false && !seen[id]) { seen[id] = 1; r.push({ d: d, link: matchTerm(d, f) ? 'direct' : 'choice' }); } });
    st.directions.filter(function (d) { return d.active !== false && !seen[d.id] && matchTerm(d, f); })
      .sort(function (a, b) { return (b.main !== false) - (a.main !== false); })
      .forEach(function (d) { seen[d.id] = 1; r.push({ d: d, link: 'direct' }); });
    return r;
  }
  function important(st, f) { var pr = prefOf(st, f); return pr.priority === 'high' || (pr.priority !== 'skip' && cands(st, f).length > 0); }
  function lastUsed(st, list, dirId, before) {
    var d = dirById(st, dirId), best = (d && d.lastUsedManual) || '';
    list.forEach(function (c) { if (c.dirId === dirId && c.send < before && c.send > best) best = c.send; });
    return best;
  }
  function score(st, list, d, s) {
    var last = lastUsed(st, list, d.id, s);
    var days = last ? D.diff(s, last) : 3650;
    return days + ((+d.priority || 3) - 3) * 10 + (d.main === false ? -400 : 0);
  }
  function handoverFor(st, c) {
    if (c.handover) return { date: c.handover, note: c.handoverNote || 'указано вручную', manual: true };
    var d = dirById(st, c.dirId); if (!d) return null;
    var f = c.feastId ? feastById(st, c.feastId) : null;
    var to = f ? f.date : D.add(c.end, 14);
    return (d.handovers || []).filter(function (h) { return h.date > c.end && h.date <= to; }).sort(byDate)[0] || null;
  }
  function collTitle(st, c) {
    var d = dirById(st, c.dirId), f = c.feastId ? feastById(st, c.feastId) : null;
    if (f && (!d || c.link === 'choice' || !matchTerm(d, f))) {
      return { main: (f.col || 'Сбор к празднику «' + f.title + '»') + ' — ' + (d ? d.name : 'направление не выбрано'), sub: d && d.place ? d.place : '', feastLed: true };
    }
    return { main: d ? d.name : 'Направление не выбрано', sub: d ? d.place || '' : '', feastLed: false };
  }
  function leadFor(st, f, d) { var pr = f ? prefOf(st, f) : null; return (pr && pr.lead) || (d ? +d.duration || 0 : 0) || +st.settings.leadDays || 6; }
  function windowOf(st, f, d) {
    var lead = leadFor(st, f, d), minD = d ? +d.minDays || 4 : Math.min(4, lead);
    var ho = d ? (d.handovers || []).filter(function (h) { return h.date >= D.add(f.date, -10) && h.date <= f.date; }).sort(byDate)[0] : null;
    var anchor = ho ? ho.date : f.date;
    return { lead: lead, minD: minD, ho: ho, anchor: anchor, end: D.add(anchor, -1), ideal: D.add(anchor, -lead) };
  }

  /* ---------- Построение плана месяца ---------- */
  function buildMonth(st0, M, today) {
    var st = upgrade(JSON.parse(JSON.stringify(st0)));
    var S = D.ms(M), E = D.me(M), cfg = st.settings, target = +cfg.target || 5;
    var startMin = today > S ? today : S, NEXT = D.shift(M, 1);
    var keep = [], removed = [];
    // 1. Отправленные, начатые, подтверждённые и вручную изменённые — не трогаем
    st.collections.forEach(function (c) { (D.mo(c.send) !== M || isLocked(c, today) ? keep : removed).push(c); });
    var out = keep;
    function reuse(dirId, feastId) {
      var i = removed.findIndex(function (r) { return feastId ? r.feastId === feastId : (!r.feastId && r.dirId === dirId); });
      return i >= 0 ? removed.splice(i, 1)[0].id : uid();
    }
    function isNew(c) { return D.mo(c.send) === M; }
    function isAct(c) { return c.send <= E && c.end >= S; }
    function count() { return out.filter(cfg.mode === 'active' ? isAct : isNew).length; }
    function free(s, e, ign) { return !out.some(function (c) { return c !== ign && ovl({ send: s, end: e }, c); }); }
    function nameOf(c) { return c._ph ? 'резерв' : collTitle(st, c).main; }
    function prevOf(s) { return out.filter(function (c) { return c.end < s && !c._ph; }).sort(function (a, b) { return a.end < b.end ? 1 : -1; })[0]; }
    var notes = [], conflicts = [], feastRep = [];
    var lastDir = st.lastOfMonth && st.lastOfMonth[M] ? dirById(st, st.lastOfMonth[M]) : null;
    if (lastDir && lastDir.active === false) lastDir = null;
    var pd = +cfg.plannedDays || 6, carry = +cfg.carryDays || 3, reach = D.add(E, pd - carry);
    var cal = calStatus(st, M);
    function rec(f, status, text, extra) { feastRep.push(Object.assign({ feastId: f.id, date: f.date, title: f.title, status: status, text: text || '' }, extra || {})); }

    function mkFeast(f, cand, send, end, w, adj) {
      var d = cand && cand.d, r;
      if (!d) r = 'Важный праздник: ' + f.title + ', ' + fmtD(f.date) + '. Окно сбора зарезервировано, но направление для этого праздника ещё не выбрано — выберите его в карточке (выбор можно запомнить на следующие годы).';
      else if (cand.link === 'direct') r = 'Повод: ' + f.title + ', ' + fmtD(f.date) + ' — прямая связь с направлением «' + d.name + '».';
      else r = 'Повод: ' + f.title + ', ' + fmtD(f.date) + '. «' + d.name + '» — ваш выбор для этого праздника (это не место события праздника).';
      r += ' Приём имён начинается за ' + w.lead + ' дн. до ' + (w.ho ? 'подтверждённой передачи (' + fmtD(w.ho.date) + ')' : 'праздника') + ', последний день — ' + fmtD(end) + '.';
      if (adj && adj.length) r += ' ' + cap(adj.join('; ')) + '.';
      return { id: reuse(d ? d.id : null, f.id), dirId: d ? d.id : null, feastId: f.id, link: d ? cand.link : null, needDir: !d, send: send, end: end, std: w.ideal,
        status: 'proposed', kind: 'feast', pinned: false, reason: r, _pv: 1 };
    }
    function optReplace(f, victims, send, end, w) {
      var names = victims.map(function (c) { return '«' + nameOf(c) + '» (' + fmtR(c.send, c.end) + (c.status === 'confirmed' || c.pinned || isManual(c) ? ', уже утверждён вами' : '') + ')'; }).join(' и ');
      var effect = victims.filter(function (c) { return c.end > E || c.send < S; }).map(function (c) {
        return c.end > E ? ' Этот сбор переходит на ' + MNOM[+NEXT.slice(5) - 1] + ' — там он тоже исчезнет, и следующий месяц нужно будет пересчитать.' : ' Этот сбор начат в прошлом месяце — карточка исчезнет и там.';
      }).join('');
      return { text: 'Заменить ' + names + ' сбором к празднику «' + f.title + '» ' + fmtR(send, end) + '.' + effect,
        remove: victims.map(function (c) { return c.id; }), removedNames: names, add: { feastId: f.id, send: send, end: end, std: w.ideal } };
    }
    function canReplace(c) { return c.kind !== 'feast' && c.status !== 'sent' && c.send >= today && !c._ph; }
    function counts(c) { return cfg.mode === 'active' ? isAct(c) : isNew(c); }
    function conflictFeast(f, why, send, end, w) {
      var opts = [], blockers = out.filter(function (c) { return ovl({ send: send, end: end }, c); });
      if (blockers.every(canReplace)) {
        // после удаления мешающих сборов в лимите должно освободиться место (новый праздничный сбор тоже займёт одно)
        var stillFull = count() - blockers.filter(counts).length >= target;
        if (!stillFull && blockers.length) opts.push(optReplace(f, blockers, send, end, w));
        else if (stillFull) out.filter(function (c) { return canReplace(c) && counts(c) && blockers.indexOf(c) < 0; })
          .forEach(function (c) { opts.push(optReplace(f, blockers.concat([c]), send, end, w)); });
      }
      var text = '«' + f.title + '» (' + fmtD(f.date) + '): ' + why + ' Праздник не убран из плана.' + (opts.length ? ' Выберите, какой обычный сбор заменить, — изменение будет только после вашего согласия.' : ' Заменить можно только вручную: мешающие сборы отправлены или тоже праздничные.');
      conflicts.push({ kind: 'feast', feastId: f.id, text: text, options: opts.slice(0, 4) });
      rec(f, 'conflict', why);
    }

    // 2–3. Сначала главные праздники, затем дни памяти с прямой связью; соседние месяцы учитываются
    var fs = feastsIn(st, D.add(S, -15), D.add(E, 45));
    fs.sort(function (a, b) { return ((prefOf(st, a).priority === 'high') ? 0 : 1) - ((prefOf(st, b).priority === 'high') ? 0 : 1) || byDate(a, b); });
    var crossFeast = null;
    fs.forEach(function (f) {
      var pr = prefOf(st, f), inM = D.mo(f.date) === M;
      if (pr.priority === 'skip') { if (inM) rec(f, 'skipped', 'Пропущен по вашему решению.'); return; }
      var cs = cands(st, f);
      if (pr.priority !== 'high' && !cs.length) { if (inM) rec(f, 'minor', 'Не главный для проекта и не связан с направлениями.'); return; }
      var exist = out.find(function (c) { return c.feastId === f.id; });
      if (exist) { if (inM || isNew(exist)) rec(f, exist.dirId ? 'planned' : 'need-dir', '', { collId: exist.id }); return; }
      var w = windowOf(st, f, cs[0] && cs[0].d), owner = D.mo(w.ideal);
      if (owner !== M) {
        if (owner === NEXT && w.ideal <= reach && !crossFeast) { crossFeast = { f: f, cs: cs }; return; }
        if (!(owner < M && inM)) return;
      }
      if (f.date < today) { if (inM) rec(f, 'past', 'Праздник прошёл.'); return; }
      var send = w.ideal, end = w.end, adj = [];
      if (send < S) { adj.push('по правилу старт был бы ' + fmtD(w.ideal) + ' (в прошлом месяце), поэтому приём начинается ' + fmtD(S)); send = S; }
      if (send < startMin) {
        if (D.diff(end, startMin) + 1 >= w.minD) { adj.push('старт сдвинут на ' + fmtD(startMin) + ': рассылку нельзя отправить задним числом'); send = startMin; }
        else return conflictFeast(f, 'до праздника уже не хватает дней на сбор (нужно минимум ' + w.minD + ').', send, end, w);
      }
      if (count() >= target) return conflictFeast(f, 'все ' + target + ' мест месяца уже заняты.', send, end, w);
      var bl = out.filter(function (c) { return ovl({ send: send, end: end }, c); }).sort(function (a, b) { return a.end < b.end ? 1 : -1; })[0];
      if (bl) {
        var ns = D.add(bl.end, 1);
        if (ns <= end && D.diff(end, ns) + 1 >= w.minD && free(ns, end)) { adj.push('старт сдвинут с ' + fmtD(send) + ' на ' + fmtD(ns) + ', чтобы не пересекаться со сбором «' + nameOf(bl) + '» (до ' + fmtD(bl.end) + ')'); send = ns; }
        else return conflictFeast(f, 'окно ' + fmtR(send, end) + ' занято сбором «' + nameOf(bl) + '» (' + fmtR(bl.send, bl.end) + '), а сократить праздничный сбор меньше ' + w.minD + ' дн. нельзя.', send, end, w);
      }
      var pv = prevOf(send);
      var cand = cs.find(function (x) { return avail(x.d, send, end) && !(pv && pv.dirId === x.d.id); }) || cs.find(function (x) { return avail(x.d, send, end); }) || null;
      if (cand && cand.d !== (cs[0] && cs[0].d)) { var w2 = windowOf(st, f, cand.d); if (w2.end !== w.end) adj.push('передача у «' + cand.d.name + '» другая — проверьте окончание приёма'); }
      var c = mkFeast(f, cand, send, end, w, adj);
      out.push(c); rec(f, c.dirId ? 'planned' : 'need-dir', '', { collId: c.id });
    });

    // Последний сбор месяца: если в начале следующего месяца важный праздник — одна переходящая праздничная карточка
    var need = target - count();
    var crossing = function () { return out.some(function (c) { return c.send <= E && c.end > E; }); };
    if (cfg.carryOver !== false && startMin <= E && !crossing() && crossFeast && need > 0) {
      var f = crossFeast.f, cs = crossFeast.cs, cand = null, proposeLink = false;
      if (lastDir) { var direct = !!matchTerm(lastDir, f), chosen = prefOf(st, f).prefer.indexOf(lastDir.id) >= 0; cand = { d: lastDir, link: direct ? 'direct' : 'choice' }; proposeLink = !direct && !chosen; }
      else cand = cs.find(function (x) { return avail(x.d, E, D.add(E, 10)); }) || null;
      var w = windowOf(st, f, cand && cand.d), s = E, end = w.end;
      if (s >= startMin && free(s, end) && (!cand || avail(cand.d, s, end)) && D.diff(end, s) + 1 <= w.lead + 5) {
        var c = mkFeast(f, cand, s, end, w, []);
        c.cross = true; c.early = D.diff(w.ideal, s); c.proposeLink = proposeLink; c.fromLast = !!lastDir;
        c.reason += ' Последний сбор месяца: начинается ' + fmtD(s) + ' и переходит на ' + MNOM[+NEXT.slice(5) - 1] + ' — это одна рассылка, видимая в обоих месяцах.';
        if (c.early > 0) c.reason += ' Старт на ' + c.early + ' дн. раньше обычного правила (' + fmtD(w.ideal) + '), чтобы рассылка ушла в ' + MPREP[+M.slice(5) - 1] + ' — подтвердите.';
        if (lastDir) c.reason += ' Направление — ваша настройка «Последний сбор месяца — ' + lastDir.name + '»' + (proposeLink ? '; связать его с праздником предлагаю я, решение за вами.' : '.');
        out.push(c); need--;
        rec(f, c.dirId ? 'planned' : 'need-dir', '', { collId: c.id });
      } else notes.push('«' + f.title + '» (' + fmtD(f.date) + ') будет запланирован в плане на ' + MNOM[+NEXT.slice(5) - 1] + ': переходящий сбор в конце этого месяца поставить нельзя.');
    }

    // 4. Обычные сборы — только в оставшиеся окна
    function dur(d) { return +d.duration || 6; }
    function pick(s, maxEnd, opts) {
      opts = opts || {};
      var used = {}; out.forEach(function (c) { if (c.dirId && isAct(c)) used[c.dirId] = 1; });
      var pv = prevOf(s), nx = out.filter(function (c) { return c.send > s && !c._ph; }).sort(bySend)[0];
      var len = D.diff(maxEnd, s) + 1;
      var list = st.directions.filter(function (d) {
        if (lastDir && d.id === lastDir.id && !opts.cross) return false;
        var L = opts.short ? Math.min(dur(d), len) : dur(d);
        if (opts.short && (+d.minDays || 3) > len) return false;
        var e = D.add(s, L - 1);
        if (!opts.ign && e > maxEnd) return false;
        if (opts.ign && !free(s, e, opts.ign)) return false;
        return avail(d, s, e);
      });
      var fresh = list.filter(function (d) { return !used[d.id]; });
      list = fresh.length ? fresh : list.filter(function (d) { return (!pv || d.id !== pv.dirId) && (!nx || d.id !== nx.dirId); });
      list.sort(function (a, b) { return score(st, out, b, s) - score(st, out, a, s) || a.name.localeCompare(b.name, 'ru'); });
      return list[0] || null;
    }
    function planned(d, s, e, cross) {
      var last = lastUsed(st, out, d.id, s);
      var r = cal.code === 'none' ? 'Церковный календарь на этот год не загружен — связь с праздником не проверялась; ' : 'В этом интервале нет важного праздника без сбора; ';
      r += d.name + (last ? ' последний раз был в плане ' + fmtD(last) + ' ' + last.slice(0, 4) : ' ещё не было в плане') + '.';
      if ((+d.priority || 3) > 3) r += ' Повышенный приоритет в справочнике.';
      if (cross) r += ' Последний сбор месяца: начинается в конце месяца и продолжается в следующем — это одна рассылка, видимая в обоих месяцах.' + (lastDir && d.id === lastDir.id ? ' Направление — ваша настройка «Последний сбор месяца — ' + d.name + '».' : '');
      return { id: reuse(d.id, null), dirId: d.id, feastId: null, send: s, end: e, status: 'proposed', kind: 'planned', cross: !!cross, pinned: false, reason: r };
    }
    function gaps() {
      var occ = out.filter(function (c) { return c.end >= startMin && c.send <= E; }).sort(bySend), cur = startMin, g = [];
      occ.forEach(function (c) {
        if (c.send > cur) g.push([cur, D.add(c.send, -1) < E ? D.add(c.send, -1) : E]);
        if (c.end >= cur) cur = D.add(c.end, 1);
      });
      if (cur <= E) g.push([cur, E]);
      return g.filter(function (x) { return x[0] <= x[1]; });
    }
    need = target - count();
    var cross = null;
    if (need > 0 && cfg.carryOver !== false && startMin <= E && !crossing()) {
      var s0 = D.add(E, -(carry - 1)), tries = [], s;
      for (s = s0; s <= E; s = D.add(s, 1)) tries.push(s);
      for (s = D.add(s0, -1); s >= D.add(E, -(pd - 2)); s = D.add(s, -1)) tries.push(s);
      for (var i = 0; i < tries.length; i++) {
        var e = D.add(tries[i], pd - 1);
        if (tries[i] >= startMin && free(tries[i], e)) { cross = { send: tries[i], end: e, _ph: 1 }; out.push(cross); need--; break; }
      }
    }
    gaps().some(function (g) {
      var cur = g[0];
      while (need > 0 && cur <= g[1]) {
        var d = pick(cur, g[1]); if (!d) break;
        var e = D.add(cur, dur(d) - 1);
        out.push(planned(d, cur, e, false)); need--; cur = D.add(e, 1);
      }
      return need <= 0;
    });
    if (cross) {
      out.splice(out.indexOf(cross), 1);
      var cd = lastDir && avail(lastDir, cross.send, D.add(cross.send, dur(lastDir) - 1)) && free(cross.send, D.add(cross.send, dur(lastDir) - 1)) ? lastDir : pick(cross.send, '9999-12-31', { ign: {}, cross: true });
      if (cd) out.push(planned(cd, cross.send, D.add(cross.send, dur(cd) - 1), true)); else need++;
    }

    // 5–6. Нехватка мест: объяснить и предложить выход
    var suggestion = null;
    if (need > 0) {
      var g = gaps();
      var got = cfg.mode === 'active' ? 'активных сборов ' + out.filter(isAct).length : 'новых рассылок ' + out.filter(isNew).length;
      var why = g.length
        ? 'свободные окна — ' + g.map(function (x) { return fmtR(x[0], x[1]) + ' (' + (D.diff(x[1], x[0]) + 1) + ' дн.)'; }).join(', ') + ' — короче обычной длительности сбора'
        : 'свободных дней в месяце не осталось';
      if (E < today) why = 'месяц уже прошёл, задним числом рассылки не добавляются';
      else if (startMin > S) why += '; дни до ' + fmtD(today) + ' уже прошли';
      (E < today ? notes : conflicts).push({ kind: 'shortfall', text: 'Поставлено ' + got + ' из ' + target + '. Ещё ' + need + ' не помещается без нарушения ваших ограничений: ' + why + '.' });
      if (E >= today) suggestion = suggest();
    }
    function suggest() {
      var flex = out.filter(function (c) { return c.kind === 'planned' && c.status === 'proposed' && !c.pinned && !isManual(c) && isNew(c) && c.send >= today; });
      for (var k = 1; k <= 7; k++) for (var sg = 1; sg >= -1; sg -= 2) for (var j = 0; j < flex.length; j++) {
        var fx = flex[j], ns = D.add(fx.send, sg * k), ne = D.add(fx.end, sg * k), isX = fx.end > E;
        if (ns < startMin || D.mo(ns) !== M) continue;
        if (isX ? !(ne > E) : ne > E) continue;
        if (!free(ns, ne, fx)) continue;
        var o = { send: fx.send, end: fx.end }, found = null;
        fx.send = ns; fx.end = ne;
        gaps().some(function (g) { var d = pick(g[0], g[1]); if (d) found = { dirId: d.id, send: g[0], end: D.add(g[0], dur(d) - 1) }; return !!found; });
        fx.send = o.send; fx.end = o.end;
        if (found) {
          var fd = dirById(st, found.dirId);
          return { moves: [{ id: fx.id, from: o.send, to: ns, toEnd: ne }], add: found,
            text: 'Перенести «' + dirName(st, fx.dirId) + '» с ' + fmtD(o.send) + ' на ' + fmtD(ns) + ' (гибкий плановый сбор, приём имён до ' + fmtD(ne) + (isX ? '; в следующем месяце карточка тоже сдвинется' : '') + '), чтобы в окне ' + fmtR(found.send, found.end) + ' поставить «' + dirLabel(fd) + '» на обычный срок ' + dur(fd) + ' дн. Праздничные сборы и закреплённые даты не меняются.' };
        }
      }
      var res = null;
      gaps().some(function (g) {
        var len = D.diff(g[1], g[0]) + 1, d = pick(g[0], g[1], { short: true });
        if (d) { var L = Math.min(dur(d), len); res = { moves: [], add: { dirId: d.id, send: g[0], end: D.add(g[0], L - 1) }, short: true,
          text: 'Поставить «' + dirLabel(d) + '» на ' + fmtR(g[0], D.add(g[0], L - 1)) + ' — сокращённый сбор ' + L + ' дн. (минимум по справочнику — ' + (+d.minDays || 3) + ' дн.).' }; }
        return !!res;
      });
      return res;
    }

    out.forEach(function (c) {
      if (!c._pv) return; delete c._pv;
      var pv = prevOf(c.send);
      if (pv) c.reason += ' Старт не накладывается на сбор «' + nameOf(pv) + '»: он принимает имена до ' + fmtD(pv.end) + '.';
    });
    st.collections = out.filter(function (c) { return !c._ph; });
    st.reports = st.reports || {};
    st.reports[M] = { builtAt: new Date().toISOString(), today: today, mode: cfg.mode, target: target, conflicts: conflicts, notes: notes, suggestion: suggestion, feasts: feastRep, kept: keep.length };
    st.built = st.built || {}; st.built[M] = true;
    return st;
  }

  function applySuggestion(st, M) {
    var r = st.reports && st.reports[M], s = r && r.suggestion; if (!s) return st;
    s.moves.forEach(function (mv) {
      var c = st.collections.find(function (x) { return x.id === mv.id; }); if (!c) return;
      c.send = mv.to; c.end = mv.toEnd; c.pinned = true;
      c.reason += ' Перенесено с ' + fmtD(mv.from) + ' на ' + fmtD(mv.to) + ' с вашего согласия.';
    });
    st.collections.push({ id: uid(), dirId: s.add.dirId, feastId: null, send: s.add.send, end: s.add.end, status: 'proposed', kind: 'planned', pinned: true,
      reason: 'Добавлено с вашего согласия: в этом интервале нет важного праздника без сбора; ' + dirName(st, s.add.dirId) + ' давно не было в плане.' + (s.short ? ' Сокращённый срок.' : '') });
    r.suggestion = null;
    r.conflicts = r.conflicts.filter(function (c) { return c.kind !== 'shortfall'; });
    return st;
  }
  function applyOption(st, M, ci, oi) {
    var r = st.reports && st.reports[M], cf = r && r.conflicts[ci], o = cf && cf.options && cf.options[oi];
    if (!o) return st;
    st.collections = st.collections.filter(function (c) { return o.remove.indexOf(c.id) < 0; });
    var f = feastById(st, o.add.feastId), cs = f ? cands(st, f) : [];
    var cand = cs.find(function (x) { return avail(x.d, o.add.send, o.add.end); }) || null;
    st.collections.push({ id: uid(), dirId: cand ? cand.d.id : null, link: cand ? cand.link : null, needDir: !cand, feastId: o.add.feastId, send: o.add.send, end: o.add.end, std: o.add.std,
      status: 'proposed', kind: 'feast', pinned: true,
      reason: 'Поставлено с вашего согласия вместо ' + o.removedNames + '. Повод: ' + (f ? f.title + ', ' + fmtD(f.date) : 'праздник') + '.' + (cand ? '' : ' Направление ещё не выбрано.') });
    r.conflicts.splice(ci, 1);
    return st;
  }

  // Статус праздника «сейчас»: план, нужно направление, конфликт, пропущен, прошёл, ещё не спланирован
  function feastStatus(st, f, today) {
    var pr = prefOf(st, f);
    if (pr.priority === 'skip') return { s: 'skipped' };
    var c = st.collections.find(function (x) { return x.feastId === f.id; });
    if (c) return { s: c.dirId ? 'planned' : 'need-dir', c: c };
    if (!important(st, f)) return { s: 'minor' };
    var hit = null;
    Object.keys(st.reports || {}).some(function (m) { return (st.reports[m].conflicts || []).some(function (x, i) { if (x.feastId === f.id) { hit = { M: m, i: i }; return true; } return false; }); });
    if (hit) return { s: 'conflict', M: hit.M, i: hit.i };
    if (f.date < today) return { s: 'past' };
    var cs = cands(st, f), w = windowOf(st, f, cs[0] && cs[0].d);
    return { s: 'unplanned', M: D.mo(w.ideal) < D.mo(today) ? D.mo(today) : D.mo(w.ideal) };
  }
  function undecided(st, today, days) {
    return feastsIn(st, today, D.add(today, days || 50)).filter(function (f) { return important(st, f); })
      .map(function (f) { return { f: f, st: feastStatus(st, f, today) }; })
      .filter(function (x) { return x.st.s === 'need-dir' || x.st.s === 'conflict' || x.st.s === 'unplanned'; });
  }

  var SAMPLE_CAL = {"format":"kalendar-sborov/1","title":"Пример: выборка из православного календаря, ноябрь 2026 — январь 2027","note":"Даты по гражданскому календарю для Русской Православной Церкви. Это часть календаря, не полный год (full: false). Перед использованием сверьте каждую дату с azbyka.ru/days.","full":false,"months":["2026-11","2026-12","2027-01"],"feasts":[
    {"date":"2026-11-21","title":"Собор Архистратига Михаила и прочих Небесных Сил бесплотных","key":"sobor-mihaila","source":"https://azbyka.ru/days/2026-11-21"},
    {"date":"2026-12-04","title":"Введение во храм Пресвятой Богородицы","key":"vvedenie","source":"https://azbyka.ru/days/2026-12-04"},
    {"date":"2026-12-19","title":"Святителя Николая, архиепископа Мир Ликийских, чудотворца","key":"nikolai-zimnii","source":"https://azbyka.ru/days/2026-12-19"},
    {"date":"2026-12-25","title":"Святителя Спиридона, епископа Тримифунтского, чудотворца","key":"spiridon","source":"https://azbyka.ru/days/2026-12-25"},
    {"date":"2027-01-07","title":"Рождество Христово","key":"rozhdestvo","source":"https://azbyka.ru/days/2027-01-07"},
    {"date":"2027-01-14","title":"Обрезание Господне. Святителя Василия Великого","key":"obrezanie","source":"https://azbyka.ru/days/2027-01-14"},
    {"date":"2027-01-19","title":"Крещение Господне (Богоявление)","key":"kreshchenie","source":"https://azbyka.ru/days/2027-01-19"}]};

  function feastId(f) { return f.date + '-' + (f.key || f.title).toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').slice(0, 40); }
  function importCalendar(st, data, fileName) {
    var feasts = [], months = [], full = false, year = 0;
    if (typeof data === 'string') {
      var t = data.trim();
      if (t[0] === '{' || t[0] === '[') data = JSON.parse(t);
      else {
        t.split(/\r?\n/).forEach(function (line) {
          var p = line.split(/[;\t]/).map(function (x) { return x.trim(); });
          if (D.ok(p[0]) && p[1]) feasts.push({ date: p[0], title: p[1], key: p[2] || '', source: p[3] || '' });
        });
      }
    }
    if (data && typeof data === 'object') {
      var arr = Array.isArray(data) ? data : (data.feasts || []);
      arr.forEach(function (f) { if (f && D.ok(f.date) && f.title) feasts.push({ date: f.date, title: String(f.title), key: String(f.key || ''), source: String(f.source || '') }); });
      months = (data.months || []).filter(function (m) { return /^\d{4}-\d{2}$/.test(m); });
      full = data.full === true; year = +data.year || 0;
    }
    if (!feasts.length) throw new Error('В файле не найдено ни одной даты в формате ГГГГ-ММ-ДД.');
    if (!months.length) feasts.forEach(function (f) { if (months.indexOf(D.mo(f.date)) < 0) months.push(D.mo(f.date)); });
    var src = fileName || 'файл';
    feasts.forEach(function (f) {
      f.id = feastId(f); f.addedBy = 'import'; f.file = src;
      st.calendar.entries = st.calendar.entries.filter(function (x) { return x.id !== f.id; });
      st.calendar.entries.push(f);
    });
    months.forEach(function (m) { st.calendar.months[m] = { source: src, at: D.today() }; });
    st.calendar.fullYears = st.calendar.fullYears || {};
    var fullYears = [];
    if (full && year) fullYears.push(year);
    var byY = {}; months.forEach(function (m) { (byY[m.slice(0, 4)] = byY[m.slice(0, 4)] || {})[m] = 1; });
    Object.keys(byY).forEach(function (y) { if (full && Object.keys(byY[y]).length === 12 && fullYears.indexOf(+y) < 0) fullYears.push(+y); });
    fullYears.forEach(function (y) { st.calendar.fullYears[y] = { source: src, at: D.today() }; });
    return { feasts: feasts.length, months: months, fullYears: fullYears };
  }


  /* ---------- Посты (сверено с azbyka.ru: 2027 — Великий 15.03–01.05, Петров 28.06–11.07) ---------- */
  function fastsYear(y) {
    y = +y; if (y < YMIN || y > YMAX) return [];
    var p = pascha(y);
    return [
      { key: 'rozhdestvenskij', title: 'Рождественский пост', from: (y - 1) + '-11-28', to: y + '-01-06' },
      { key: 'velikij', title: 'Великий пост', from: D.add(p, -48), to: D.add(p, -1) },
      { key: 'petrov', title: 'Петров (Апостольский) пост', from: D.add(p, 57), to: y + '-07-11' },
      { key: 'uspenskij', title: 'Успенский пост', from: y + '-08-14', to: y + '-08-27' }
    ];
  }
  var ONE_DAY_FASTS = [
    { md: '01-18', title: 'Крещенский сочельник' },
    { md: '09-11', title: 'Усекновение главы Иоанна Предтечи' },
    { md: '09-27', title: 'Воздвижение Креста Господня' }
  ];
  function fastsIn(from, to) {
    var r = [], seen = {}, y;
    for (y = +from.slice(0, 4); y <= +to.slice(0, 4) + 1; y++) fastsYear(y).forEach(function (f) {
      if (f.to >= from && f.from <= to && !seen[f.from]) { seen[f.from] = 1; r.push(f); }
    });
    for (y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) ONE_DAY_FASTS.forEach(function (x) {
      var d = y + '-' + x.md; if (d >= from && d <= to) r.push({ key: 'one', title: 'Однодневный пост: ' + x.title, from: d, to: d, one: true });
    });
    return r.sort(function (a, b) { return a.from < b.from ? -1 : 1; });
  }
  function fastOn(day) { return fastsIn(day, day)[0] || null; }

  /* ---------- Шаблон поста ---------- */
  var POST_TPL = '🙏 {ДАТА} — ПЕРЕДАДИМ ЗАПИСКИ {КУДА}\n\nДорогие братья и сёстры!\n\nИногда особенно хочется помолиться за тех, кто далеко: за сына в дороге, за маму, которая болеет, за близкого человека, которому сейчас трудно.\n\n{дата} мы передадим ваши записки {куда}. Если вы не можете приехать сами, напишите имена тех, за кого хотите помолиться.\n\n{повод}\n\n🕊 О здравии — можно подать имена детей и родителей, болящих, воинов, тех, кто находится в пути или в опасности. Можно попросить и о мире в семье, о примирении близких.\n\n🕯 Об упокоении — можно подать имена усопших родных и близких.\n\nКак написать записку:\n\nО здравии: Марии, Александра, Наталии.\nОб упокоении: Иоанна, Анны, Сергия.\n\n📅 Принимаем записки до {до} включительно.\n\nОставляйте имена в комментариях или присылайте в личные сообщения группы. Пожалуйста, указывайте только имена, данные при Крещении, без фамилий и личных подробностей.\n\n━━━━━━━━━━━━━━━\n❤ Записки принимаем независимо от пожертвования.\nЕсли вы хотите помочь с оплатой дороги и организационных расходов, это можно сделать по желанию:\n👉 {ссылка}\n━━━━━━━━━━━━━━━\n\n📸 После поездки поделимся фотографиями и видео.\n\n{молитва} 🙏';
  var POST_DEF = {
    jerusalem: { postWhere: 'ко Гробу Господню в Иерусалиме', postPrayer: 'Господи Иисусе Христе, Сыне Божий, помилуй нас и наших близких!' },
    corfu: { postWhere: 'к мощам святителя Спиридона Тримифунтского на Корфу', postPrayer: 'Святителю отче Спиридоне, моли Бога о нас и наших близких!' },
    bari: { postWhere: 'к мощам святителя Николая Чудотворца в Бари', postPrayer: 'Святителю отче Николае, моли Бога о нас и наших близких!' },
    matrona: { postWhere: 'к мощам святой блаженной Матроны Московской', postPrayer: 'Святая блаженная мати Матроно, моли Бога о нас и наших близких!' },
    nazareth: { postWhere: 'в храм Благовещения в Назарете', postPrayer: 'Пресвятая Богородице, спаси нас!' }
  };
  function postText(st, c) {
    var d = dirById(st, c.dirId), f = c.feastId ? feastById(st, c.feastId) : null, ho = handoverFor(st, c);
    var hd = ho ? ho.date : D.add(c.end, 1);
    var v = {
      'дата': fmtD(hd), 'куда': d ? (d.postWhere || d.place || d.name) : '[куда — выберите направление]', 'до': fmtD(c.end),
      'праздник': f ? f.title : '', 'дата праздника': f ? fmtD(f.date) : '',
      'повод': !f ? '' : f.date === hd ? '✨ Записки передадим в самый день праздника — «' + f.title + '».' : '✨ Ближайший праздник — «' + f.title + '», ' + fmtD(f.date) + '.',
      'ссылка': (st.settings.donateUrl || '').trim(), 'молитва': d ? (d.postPrayer || '').trim() : '', 'направление': d ? d.name : ''
    };
    var tpl = st.settings.postTpl || POST_TPL;
    var lines = tpl.split('\n').map(function (line) {
      var used = 0, empty = 0;
      var out = line.replace(/\{([^{}]+)\}/g, function (m, k) {
        var key = k.trim().toLowerCase(); if (!(key in v)) return m;
        used++; var val = v[key]; if (!val) empty++;
        return k === k.toUpperCase() && k !== k.toLowerCase() ? val.toUpperCase() : val;
      });
      return used && used === empty ? null : out; // строка, где всё подставляемое пусто, убирается
    }).filter(function (x) { return x !== null; });
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function dirDefaults() {
    return [
      { id: 'jerusalem', name: 'Иерусалим', place: 'Святая Земля', main: true, feastMatch: ['vhod-v-ierusalim', 'Вход Господень в Иерусалим', 'Обновления храма Воскресения'], duration: 6, minDays: 4, priority: 3, lastUsedManual: '', handovers: [], unavailable: [], active: true },
      { id: 'corfu', name: 'Корфу', place: 'к святителю Спиридону Тримифунтскому', main: true, feastMatch: ['spiridon', 'Спиридона'], duration: 6, minDays: 4, priority: 3, lastUsedManual: '', handovers: [], unavailable: [], active: true },
      { id: 'bari', name: 'Бари', place: 'к мощам святителя Николая Чудотворца', main: true, feastMatch: ['nikolai-zimnii', 'nikolai-letnii', 'Николая, архиепископа Мир Ликийских'], duration: 6, minDays: 4, priority: 3, lastUsedManual: '', handovers: [], unavailable: [], active: true },
      { id: 'matrona', name: 'Москва', place: 'к блаженной Матроне Московской', main: true, feastMatch: ['matrona', 'matrona-obretenie', 'Матроны Московской'], duration: 6, minDays: 4, priority: 4, lastUsedManual: '', handovers: [], unavailable: [], active: true },
      { id: 'nazareth', name: 'Назарет', place: 'храм Благовещения', main: true, feastMatch: ['blagoveshchenie', 'Благовещение Пресвятой Богородицы'], duration: 6, minDays: 4, priority: 3, lastUsedManual: '', handovers: [], unavailable: [], active: true }
    ];
  }
  // Обновление сохранённого плана до версии 2: ничего не удаляет, предложения месяцев пересчитаются при открытии
  function upgrade(st) {
    st.added = st.added || {}; st.added.bethlehem = 1; // направления больше не добавляются автоматически
    st.feastPrefs = st.feastPrefs || {}; st.lastOfMonth = st.lastOfMonth || {};
    st.calendar = st.calendar || { entries: [], months: {} };
    st.calendar.entries = st.calendar.entries || []; st.calendar.months = st.calendar.months || {}; st.calendar.fullYears = st.calendar.fullYears || {};
    st.settings = st.settings || {};
    if (st.settings.leadDays === undefined) st.settings.leadDays = 6;
    if (st.settings.donateUrl === undefined) st.settings.donateUrl = 'pay.cloudtips.ru/p/02629617';
    if (st.settings.postTpl === undefined) st.settings.postTpl = '';
    (st.directions || []).forEach(function (d) { var x = POST_DEF[d.id] || {}; if (d.postWhere === undefined) d.postWhere = x.postWhere || ''; if (d.postPrayer === undefined) d.postPrayer = x.postPrayer || ''; });
    if (!(st.v >= 2)) {
      st.directions.forEach(function (d) { if (d.main === undefined) d.main = true; });
      st.collections.forEach(function (c) {
        if (c.handover && !c.manual) c.manual = { handover: true };
        if (c.feastId && !c.link && c.dirId) { var f = feastById(st, c.feastId), d = dirById(st, c.dirId); c.link = f && matchTerm(d, f) ? 'direct' : 'choice'; }
      });
      st.built = {};
      st.v = 2;
    }
    return st;
  }
  function seed() {
    var st = { v: 2, updatedAt: 0, demo: true, added: { bethlehem: 1 },
      settings: { mode: 'new', target: 5, plannedDays: 6, carryDays: 3, carryOver: true, leadDays: 6, todayOverride: '' },
      directions: dirDefaults(), feastPrefs: {}, lastOfMonth: {},
      calendar: { entries: [], months: {}, fullYears: {} }, collections: [], reports: {}, built: {} };
    st.collections.push({ id: 'c-vvedenie', dirId: null, feastId: '2026-12-04-vvedenie', send: '2026-11-28', end: '2026-12-03', status: 'sent', kind: 'feast', pinned: true,
      reason: 'Сбор начат в конце ноября (демонстрационный сценарий). Направление в сценарии не указано — выберите его кнопкой «Выбрать направление».' });
    st.collections.push({ id: 'c-bari', dirId: 'bari', feastId: '2026-12-19-nikolai-zimnii', link: 'direct', send: '2026-12-12', end: '2026-12-18', std: '2026-12-13', status: 'confirmed', kind: 'feast', pinned: true, manual: { send: true },
      reason: 'Повод: память святителя Николая, 19 декабря — прямая связь с Бари. Дату рассылки 12 декабря вы закрепили вручную; по типовому правилу (за 6 дн.) было бы 13 декабря.' });
    return st;
  }

  return { D: D, fmtD: fmtD, fmtR: fmtR, monthTitle: monthTitle, MGEN: MGEN, MNOM: MNOM, WD: WD, TIER: TIER, uid: uid, ovl: ovl,
    YMIN: YMIN, YMAX: YMAX, BASE_SRC: BASE_SRC, pascha: pascha, baseYear: baseYear, feastsIn: feastsIn, calStatus: calStatus,
    dirById: dirById, dirName: dirName, dirLabel: dirLabel, feastById: feastById, handoverFor: handoverFor, matchTerm: matchTerm,
    prefOf: prefOf, cands: cands, important: important, collTitle: collTitle, isManual: isManual, windowOf: windowOf, leadFor: leadFor,
    feastStatus: feastStatus, undecided: undecided,
    buildMonth: buildMonth, applySuggestion: applySuggestion, applyOption: applyOption, importCalendar: importCalendar, feastId: feastId,
    seed: seed, upgrade: upgrade, SAMPLE_CAL: SAMPLE_CAL,
    fastsIn: fastsIn, fastOn: fastOn, POST_TPL: POST_TPL, postText: postText };
})();
if (typeof module !== 'undefined') module.exports = Core;
