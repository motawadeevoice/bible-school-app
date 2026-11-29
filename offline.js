/* تشغيل الموقع من نسخة محفوظة على الموبايل، عشان التطبيق يفتح من غير نت بآخر بيانات اتحفظت.
   الكود نفسه بيتجاب من جوجل كل مرة يكون فيه نت، فأي تحديث في الموقع بيوصل لوحده. */
(function () {
  var SITE = 'https://script.google.com/macros/s/AKfycbyy6U1TLc-a4safuXj5Jfje7wC9imKn-MMyiSInFPNT8BpPbGtVC1woXB_MkZTmU3BQ/exec';
  var READ = { load: 1, forum: 1, dmGet: 1 };

  function db() {
    return new Promise(function (ok, bad) {
      var r = indexedDB.open('bss-app', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { bad(r.error); };
    });
  }
  function kvGet(k) {
    return db().then(function (d) { return new Promise(function (ok) {
      var q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ok(undefined); };
    }); }).catch(function () { return undefined; });
  }
  function kvSet(k, v) {
    return db().then(function (d) { return new Promise(function (ok) {
      var t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = function () { ok(); }; t.onerror = function () { ok(); };
    }); }).catch(function () {});
  }
  function fetchT(url, opt, ms) {
    return new Promise(function (ok, bad) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; bad(new Error('timeout')); } }, ms);
      fetch(url, opt).then(function (r) { if (!done) { done = true; clearTimeout(t); ok(r); } }, function (e) { if (!done) { done = true; clearTimeout(t); bad(e); } });
    });
  }

  /* الشريط اللي بيقول إن البيانات المعروضة محفوظة من قبل */
  function offBar(show, at) {
    var b = document.getElementById('bss-offbar');
    if (!show) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'bss-offbar';
      b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#13304f;color:#fff;font:600 13px system-ui,Tahoma,sans-serif;text-align:center;padding:6px 10px;direction:rtl';
      document.body.appendChild(b);
    }
    var when = at ? new Date(at).toLocaleString('ar-EG', { weekday: 'long', hour: 'numeric', minute: '2-digit' }) : '';
    b.textContent = '📡 مفيش نت: بتشوف آخر بيانات اتحفظت' + (when ? ' (' + when + ')' : '') + '. التعديلات محتاجة نت.';
  }

  function key(fn, args) { var a = args.slice(); if (fn === 'api') a[0] = ''; return fn + ':' + JSON.stringify(a); }

  function call(fn, args) {
    var isRead = fn === 'api' && READ[args[1]];
    var body = JSON.stringify({ fn: fn, args: args });
    return fetchT(SITE, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body, redirect: 'follow' }, 60000)
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var o = JSON.parse(t);
        if (!o.ok) { var e = new Error(o.e || 'حصلت مشكلة'); e.server = true; throw e; }
        if (isRead) { kvSet('c:' + key(fn, args), { r: o.r, at: Date.now() }); offBar(false); }
        return o.r;
      })
      .catch(function (e) {
        if (e && e.server) throw e;
        if (!isRead) throw new Error('مفيش إنترنت دلوقتي. التعديل ده محتاج نت، جرّب تاني لما النت يرجع.');
        return kvGet('c:' + key(fn, args)).then(function (c) {
          if (!c) throw new Error('مفيش إنترنت، ومفيش بيانات محفوظة للصفحة دي لسه.');
          offBar(true, c.at);
          return c.r;
        });
      });
  }

  function runner() {
    var ok = null, bad = null, user;
    var o = new Proxy({}, { get: function (_, k) {
      if (k === 'withSuccessHandler') return function (f) { ok = f; return o; };
      if (k === 'withFailureHandler') return function (f) { bad = f; return o; };
      if (k === 'withUserObject') return function (u) { user = u; return o; };
      return function () {
        var a = Array.prototype.slice.call(arguments);
        call(String(k), a).then(function (r) { if (ok) ok(r, user); }, function (e) { if (bad) bad(e, user); });
      };
    } });
    return o;
  }
  var SHIM = {
    script: {
      get run() { return runner(); },
      url: { getLocation: function (cb) { cb({ hash: '', parameter: { app: '1' }, parameters: { app: ['1'] } }); } },
      host: { close: function () {}, setHeight: function () {}, setWidth: function () {}, editor: { focus: function () {} } },
      history: { push: function () {}, replace: function () {}, setChangeHandler: function () {} }
    }
  };

  /* يرجّع true لو قدر يشغّل الموقع من النسخة المحفوظة */
  window.bssBoot = function () {
    var fresh = navigator.onLine
      ? fetchT(SITE + '?raw=client', { redirect: 'follow' }, 9000).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; })
      : Promise.resolve(null);
    return fresh.then(function (html) {
      if (html && html.length > 20000 && html.indexOf('<html') >= 0) { kvSet('client', html); return html; }
      return kvGet('client');
    }).then(function (html) {
      if (!html) return false;
      window.google = SHIM;
      var head = '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png">' +
        '<meta name="theme-color" content="#13304f"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">';
      html = html.replace(/<head([^>]*)>/i, '<head$1>' + head);
      document.open(); document.write(html); document.close();
      window.google = SHIM;
      addEventListener('online', function () { offBar(false); });
      return true;
    }).catch(function () { return false; });
  };
})();
