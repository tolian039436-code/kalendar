/* Календарь сборов — связка с Telegram Mini App.
   Вне Telegram ничего не делает: страница работает как обычный сайт (план в браузере). */
var TgApp = (function () {
  var tg = window.Telegram && window.Telegram.WebApp;
  if (!tg || !tg.initData) return null; // открыто не из Telegram

  tg.ready();
  tg.expand();
  try { tg.setHeaderColor('#ffffff'); tg.setBackgroundColor('#ffffff'); } catch (e) {}
  try { if (tg.isVersionAtLeast('7.7')) tg.disableVerticalSwipes(); } catch (e) {} // чтобы прокрутка не закрывала приложение
  document.documentElement.classList.add('tg');

  /* ---------- Облачное хранилище Telegram ----------
     Значение одного ключа — до 4096 символов, поэтому план режется на куски.
     Куски пишутся в новое «поколение» (a/b), и только потом обновляется meta —
     так оборванная запись не портит сохранённый план. */
  var cs = tg.CloudStorage;
  var cloud = !!cs && tg.isVersionAtLeast('6.9');
  var CH = 4000;
  function call(fn, args) {
    return new Promise(function (res, rej) {
      fn.apply(cs, args.concat([function (err, v) { if (err) rej(err); else res(v); }]));
    });
  }
  // Все символы вне ASCII — в виде \uXXXX: тогда длина в символах = длине в байтах.
  function ascii(s) { return s.replace(/[\u0080-￿]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }); }
  var gen = null;

  function load() {
    return call(cs.getItem, ['meta']).then(function (m) {
      if (!m) return null;
      m = JSON.parse(m); gen = m.g;
      var keys = []; for (var i = 0; i < m.n; i++) keys.push(m.g + i);
      return call(cs.getItems, [keys]).then(function (v) {
        var json = keys.map(function (k) { return v[k] || ''; }).join('');
        return { json: json, updatedAt: m.u };
      });
    });
  }
  function save(json, updatedAt) {
    var data = ascii(json), g = gen === 'a' ? 'b' : 'a', parts = [];
    for (var i = 0; i < data.length; i += CH) parts.push(data.slice(i, i + CH));
    return Promise.all(parts.map(function (p, i) { return call(cs.setItem, [g + i, p]); }))
      .then(function () { return call(cs.setItem, ['meta', JSON.stringify({ g: g, n: parts.length, u: updatedAt })]); })
      .then(function () {
        gen = g;
        return call(cs.getKeys, []).then(function (all) {
          var old = all.filter(function (k) { return k !== 'meta' && !(k.charAt(0) === g && +k.slice(1) < parts.length); });
          if (old.length) return call(cs.removeItems, [old]);
        }).catch(function () {});
      });
  }
  function onResume(fn) {
    try { tg.onEvent('activated', fn); } catch (e) {}
    document.addEventListener('visibilitychange', function () { if (!document.hidden) fn(); });
  }

  /* ---------- Кнопка «Назад» Telegram ----------
     Открыто окно — закрывает его; открыта не «План» — возвращает на «План». */
  function modalOpen() { var m = document.getElementById('modal'); return m && !m.hidden; }
  function onPlan() { var b = document.querySelector('#tabs button[data-tab="plan"]'); return !b || b.getAttribute('aria-current') === 'true'; }
  function syncBack() { if (modalOpen() || !onPlan()) tg.BackButton.show(); else tg.BackButton.hide(); }
  tg.BackButton.onClick(function () {
    if (modalOpen()) {
      var c = document.querySelector('#modal [data-a="close"]');
      if (c) c.click(); else { var m = document.getElementById('modal'); m.hidden = true; m.innerHTML = ''; }
    } else {
      var p = document.querySelector('#tabs button[data-tab="plan"]'); if (p) p.click();
    }
    window.scrollTo(0, 0);
  });
  document.addEventListener('DOMContentLoaded', function () {
    var mo = new MutationObserver(syncBack);
    var m = document.getElementById('modal'), t = document.getElementById('tabs');
    if (m) mo.observe(m, { attributes: true, attributeFilter: ['hidden'] });
    if (t) mo.observe(t, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
    syncBack();
  });

  function tap() { try { tg.HapticFeedback.selectionChanged(); } catch (e) {} }

  var userId = tg.initDataUnsafe && tg.initDataUnsafe.user ? tg.initDataUnsafe.user.id : null;

  return { tg: tg, userId: userId, cloud: cloud, load: load, save: save, onResume: onResume, tap: tap };
})();
