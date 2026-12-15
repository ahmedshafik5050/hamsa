(function () {
  'use strict';

  var D = window.DATA;
  var KEY = 'lisan.v1';
  var DAY = 86400000;
  var STEPS = [1, 3, 7, 14, 30];
  var NEW_PER_LANG = 5;

  function todayNum() { return Math.floor(Date.now() / DAY); }

  /* ---------------- state ----------------
     One record per phrase, keyed by the phrase id:
       b = rung on the review ladder, d = the day it comes back, s = times seen, l = last day seen.
     Anything an older build wrote is read into this shape, never thrown away. */
  var migrated = false;
  function num(v, def) { return (typeof v === 'number' && isFinite(v)) ? Math.floor(v) : def; }
  function normRec(v, t) {
    var src = (typeof v === 'number') ? { s: v } : ((v && typeof v === 'object') ? v : {});
    var b = num(src.b, 0), d = num(src.d, t), s = num(src.s, 0), l = num(src.l, 0);
    if (b < 0) b = 0;
    if (b > STEPS.length - 1) b = STEPS.length - 1;
    if (s < 0) s = 0;
    if (l < 0) l = 0;
    var out = { b: b, d: d, s: s, l: l };
    if (typeof v !== 'object' || v === null || v.b !== out.b || v.d !== out.d || v.s !== out.s || v.l !== out.l) migrated = true;
    return out;
  }
  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
    var raw = (s.p && typeof s.p === 'object' && !Array.isArray(s.p)) ? s.p : {};
    var t = todayNum();
    var p = {};
    Object.keys(raw).forEach(function (id) { p[id] = normRec(raw[id], t); });
    var daily = (s.daily && s.daily.day === t && s.daily.n) ? s.daily : { day: t, n: { so: 0, es: 0 } };
    var streak = (s.streak && typeof s.streak.n === 'number') ? s.streak : { n: 0, last: 0 };
    if (s.v !== 2) migrated = true;
    var chal = (s.chal && typeof s.chal.day === 'number' && typeof s.chal.total === 'number') ? s.chal : null;
    var lib = (s.lib && typeof s.lib === 'object' && !Array.isArray(s.lib)) ? s.lib : {};
    return { v: 2, p: p, daily: daily, streak: streak, cur: s.cur || null, chal: chal, lib: lib };
  }
  var S = load();
  if (migrated) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  var storageOk = true;
  var storageWarned = false;
  (function probe() {
    try { localStorage.setItem('lisan.probe', '1'); localStorage.removeItem('lisan.probe'); storageOk = true; }
    catch (e) { storageOk = false; }
  })();
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
      storageOk = true;
    } catch (e) {
      storageOk = false;
      if (!storageWarned) {
        storageWarned = true;
        toast('التقدم مش بيتحفظ: المتصفح رافض يخزّن.');
      }
    }
  }

  /* ---------------- index ---------------- */
  var ALL = [], BY_ID = {}, LANGS = [];
  var CREDITS = [["encantado", "Mariocrespolara", "CC BY 4.0", "LL-Q1321 (spa)-Mariocrespolara-encantado.wav"], ["ayuda", "Precision27", "CC BY 4.0", "LL-Q1321 (spa)-Precision27-ayuda.wav"], ["amigo", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-amigo.wav"], ["arroz", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-arroz.wav"], ["baño", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-baño.wav"], ["bienvenido", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-bienvenido.wav"], ["billete", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-billete.wav"], ["café", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-café.wav"], ["claro", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-claro.wav"], ["dinero", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-dinero.wav"], ["entrada", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-entrada.wav"], ["familia", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-familia.wav"], ["Gracias", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-gracias.wav"], ["hoy", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-hoy.wav"], ["médico", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-médico.wav"], ["pasaporte", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-pasaporte.wav"], ["playa", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-playa.wav"], ["Por favor", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-por favor.wav"], ["salida", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-salida.wav"], ["salud", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-salud.wav"], ["seis", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-seis.wav"], ["Sí", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-sí.wav"], ["trabajo", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-trabajo.wav"], ["tren", "AdrianAbdulBaha", "CC BY-SA 4.0", "LL-Q1321 (spa)-AdrianAbdulBaha-tren.wav"], ["agua", "Anonymât (Kvardek du)", "CC BY-SA 4.0", "LL-Q1321 (spa)-Anonymât (Kvardek du)-agua.wav"], ["bueno", "Anonymât (Kvardek du)", "CC BY-SA 4.0", "LL-Q1321 (spa)-Anonymât (Kvardek du)-bueno.wav"], ["carne", "Anonymât (Kvardek du)", "CC BY-SA 4.0", "LL-Q1321 (spa)-Anonymât (Kvardek du)-carne.wav"], ["derecha", "Anonymât (Kvardek du)", "CC BY-SA 4.0", "LL-Q1321 (spa)-Anonymât (Kvardek du)-derecha.wav"], ["izquierda", "Anonymât (Kvardek du)", "CC BY-SA 4.0", "LL-Q1321 (spa)-Anonymât (Kvardek du)-izquierda.wav"], ["mar", "Anonymât (Kvardek du)", "CC BY-SA 4.0", "LL-Q1321 (spa)-Anonymât (Kvardek du)-mar.wav"], ["pescado", "Anonymât (Kvardek du)", "CC BY-SA 4.0", "LL-Q1321 (spa)-Anonymât (Kvardek du)-pescado.wav"], ["sol", "Anonymât (Kvardek du)", "CC BY-SA 4.0", "LL-Q1321 (spa)-Anonymât (Kvardek du)-sol.wav"], ["uno", "Anonymât (Kvardek du)", "CC BY-SA 4.0", "LL-Q1321 (spa)-Anonymât (Kvardek du)-uno.wav"], ["cerveza", "Eavqwiki", "CC BY-SA 4.0", "LL-Q1321 (spa)-Eavqwiki-cerveza.wav"], ["mañana", "Eavqwiki", "CC BY-SA 4.0", "LL-Q1321 (spa)-Eavqwiki-mañana.wav"], ["mesa", "Eavqwiki", "CC BY-SA 4.0", "LL-Q1321 (spa)-Eavqwiki-mesa.wav"], ["pan", "Eavqwiki", "CC BY-SA 4.0", "LL-Q1321 (spa)-Eavqwiki-pan.wav"], ["vino", "Eavqwiki", "CC BY-SA 4.0", "LL-Q1321 (spa)-Eavqwiki-vino.wav"], ["abierto", "Ivanhercaz", "CC BY-SA 4.0", "LL-Q1321 (spa)-Ivanhercaz-abierto.wav"], ["leche", "Julie Samothrace", "CC BY-SA 4.0", "LL-Q1321 (spa)-Julie Samothrace-leche.wav"], ["Buenas noches", "Marreromarco", "CC BY-SA 4.0", "LL-Q1321 (spa)-Marreromarco-buenas noches.wav"], ["Buenas tardes", "Marreromarco", "CC BY-SA 4.0", "LL-Q1321 (spa)-Marreromarco-buenas tardes.wav"], ["cerrado", "Marreromarco", "CC BY-SA 4.0", "LL-Q1321 (spa)-Marreromarco-cerrado.wav"], ["De nada", "Marreromarco", "CC BY-SA 4.0", "LL-Q1321 (spa)-Marreromarco-de nada.wav"], ["exacto", "Marreromarco", "CC BY-SA 4.0", "LL-Q1321 (spa)-Marreromarco-exacto.wav"], ["reserva", "Marreromarco", "CC BY-SA 4.0", "LL-Q1321 (spa)-Marreromarco-reserva.wav"], ["vale", "Marreromarco", "CC BY-SA 4.0", "LL-Q1321 (spa)-Marreromarco-vale.wav"], ["Hola", "Nicolas Lopez de Silanes WMFr", "CC BY-SA 4.0", "LL-Q1321 (spa)-Nicolas Lopez de Silanes WMFr-hola.wav"], ["Arday", "ash (1llahz)", "CC0", "LL-Q13275 (som)-ash (1llahz)-Arday.wav"], ["Buug", "ash (1llahz)", "CC0", "LL-Q13275 (som)-ash (1llahz)-Buug.wav"], ["Aqoon", "HuseinOmar", "CC0", "LL-Q13275 (som)-HuseinOmar-Aqoon.wav"], ["Ballan", "HuseinOmar", "CC0", "LL-Q13275 (som)-HuseinOmar-Ballan.wav"], ["Daacadnimo", "HuseinOmar", "CC0", "LL-Q13275 (som)-HuseinOmar-Daacadnimo.wav"], ["Guusha", "HuseinOmar", "CC0", "LL-Q13275 (som)-HuseinOmar-Guusha.wav"], ["Horumar", "HuseinOmar", "CC0", "LL-Q13275 (som)-HuseinOmar-Horumar.wav"], ["Aabo", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Aabo.wav"], ["Bad", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Bad.wav"], ["biyo", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Biyo.wav"], ["Buur", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Buur.wav"], ["caano", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-caano.wav"], ["Cadceed", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Cadceed.wav"], ["cir", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-cir.wav"], ["cunto", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-cunto.wav"], ["dad", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-dad.wav"], ["Geed", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Geed.wav"], ["Guri", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Guri.wav"], ["hilib", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Hilib.wav"], ["Hooyo", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Hooyo.wav"], ["ilmo", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-ilmo.wav"], ["kalluun", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Kalluun.wav"], ["Qoys", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Qoys.wav"], ["rooti", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-rooti.wav"], ["shaah", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-shaah.wav"], ["Walaal", "Hussein Bashir", "CC0", "LL-Q13275 (som)-Hussein Bashir-Walaal.wav"], ["Aad baan u faraxsanahay", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Aad baan u faraxsanahay.wav"], ["Albaabka fur", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Albaabka fur.wav"], ["Albaabka xir", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Albaabka xir?.wav"], ["Berri ma imaaneysaa?", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Berri Ma imaaneysaa?.wav"], ["Caafimaad", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Caafimaad.wav"], ["Codsigaaga waan helay", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Codsigaaga waan helay.wav"], ["Galab wanaagsan", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Galab wanaagsan!..wav"], ["Ha ilaawin", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Ha ilaawin.wav"], ["Haye saxiib", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Haye saxiib.wav"], ["I caawi si degdeg ah", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-I caawi si degdeg ah.wav"], ["Isdeji", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Isdeji.wav"], ["Jawigu waa qabow", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Jawigu waa qabow.wav"], ["Joog", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Joog.wav"], ["Jooji", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Jooji.wav"], ["Ka tag", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Ka tag.wav"], ["Mahadsanid", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Mahadsanid..wav"], ["Nabadgelyo (file: Nabad gelyo)", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Nabad gelyo.wav"], ["Subax wanaagsan", "Jelle-ali", "CC0", "LL-Q13275 (som)-Jelle-ali-Subax wanaagsan!..wav"], ["Goorma ayaad imaanaysaa?", "Mohamed diiroow", "CC0", "LL-Q13275 (som)-Mohamed diiroow-Goorma ayaad imaanaysaa.wav"], ["Haddii Alle idmo", "Mohamed diiroow", "CC0", "LL-Q13275 (som)-Mohamed diiroow-Haddii Alle idmo.wav"], ["Imisa qof baa meesha joogta?", "Mohamed diiroow", "CC0", "LL-Q13275 (som)-Mohamed diiroow-Imisa qof baa meesha joogta.wav"], ["Magacaa?", "Mohamed diiroow", "CC0", "LL-Q13275 (som)-Mohamed diiroow-Magacaa.wav"], ["aeropuerto", "Rodrigo5260", "CC0", "LL-Q1321 (spa)-Rodrigo5260-aeropuerto.wav"], ["Buenos días", "Rodrigo5260", "CC0", "LL-Q1321 (spa)-Rodrigo5260-buenos días.wav"], ["pollo", "Rodrigo5260", "CC0", "LL-Q1321 (spa)-Rodrigo5260-pollo (with yeísmo).wav"], ["No", "Sinaloa", "CC0", "LL-Q1321 (spa)-Sinaloa-no.wav"]];
  /* ---------------- install / update / share ---------------- */
  var installEvt = null;
  var appMsg = '';
  var CHECK = ' <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2dd4bf" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M20 6 9 17l-5-5"/></svg>';

  function isStandalone() {
    /* only a real installed launch counts; anything unexpected means "show the card" */
    try {
      if (location.search.indexOf('install=1') > -1) return false;
      if (navigator.standalone === true) return true;
      if (!window.matchMedia) return false;
      if (matchMedia('(display-mode: standalone)').matches) return true;
      if (matchMedia('(display-mode: fullscreen)').matches) return true;
      return false;
    } catch (e) {
      return false;
    }
  }
  function setAppMsg(t) {
    appMsg = t || '';
    var el = document.getElementById('appNote');
    if (el) el.innerHTML = appMsg;
  }
  function appSectionHTML() {
    var h = '<div class="card flat" id="appCard"><h2>التطبيق</h2>';
    if (isStandalone()) {
      h += '<p class="note">انت شغّال من «همسة» اللي على الشاشة الرئيسية. التثبيت مش محتاج تاني.</p>';
    } else {
      h += '<p>ثبّت «همسة» على الشاشة الرئيسية، وهتفتح زي أي تطبيق من غير شريط العنوان.</p>' +
        '<div class="app-btns"><button class="btn" data-act="install">ثبّت التطبيق على الشاشة الرئيسية</button></div>';
    }
    h += '<div class="app-btns">' +
      '<button class="btn ghost" data-act="check-update">حدّث التطبيق</button>' +
      '<button class="btn ghost" data-act="share">شارك التطبيق</button>' +
      '</div><div class="note mt" id="appNote">' + appMsg + '</div></div>';
    return h;
  }
  function homeInstallHTML() {
    if (isStandalone()) return '';
    return '<div class="card flat install-card"><div class="ic-row">' +
      '<div class="ic-txt"><b>ثبّت «همسة» على الشاشة الرئيسية</b>' +
      '<span>هتفتح زي أي تطبيق، من غير شريط العنوان، ومن غير نت.</span></div>' +
      '<button class="btn" data-act="install">ثبّت</button>' +
      '</div></div>';
  }
  function refreshHomeInstall() {
    var slot = document.getElementById('homeInstallSlot');
    if (slot) slot.innerHTML = homeInstallHTML();
  }
  function refreshAppSection() {
    var old = document.getElementById('appCard');
    if (!old) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = appSectionHTML();
    old.parentNode.replaceChild(tmp.firstChild, old);
  }
  function showInstallSteps() {
    if (document.getElementById('stepsCard')) return;
    var w = document.createElement('div');
    w.className = 'overlay';
    w.id = 'stepsCard';
    w.innerHTML = '<div class="card modal"><h2>تثبيت «همسة»</h2>' +
      '<p>التثبيت بيتم من قايمة كروم:</p>' +
      '<ol class="steps"><li>دوس على ⋮ اللي فوق على اليمين.</li>' +
      '<li>اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».</li>' +
      '<li>دوس «إضافة».</li></ol>' +
      '<button class="btn" data-act="dismiss-steps">تمام</button></div>';
    document.body.appendChild(w);
  }
  function showInstalledCard() {
    if (document.getElementById('installCard')) return;
    var w = document.createElement('div');
    w.className = 'overlay';
    w.id = 'installCard';
    w.innerHTML = '<div class="card modal">' +
      '<h2>التطبيق اتثبّت' + CHECK + '</h2>' +
      '<p>اقفل المتصفح وافتح «همسة» من الشاشة الرئيسية للتليفون. الأيقونة هناك، وهتفتح زي أي تطبيق من غير شريط العنوان.</p>' +
      '<button class="btn" data-act="dismiss-install">تمام</button></div>';
    document.body.appendChild(w);
  }
  function checkUpdate() {
    setAppMsg('بيدوّر على تحديث…');
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.getRegistration) {
      setAppMsg('المتصفح ده ما بيدعمش التحديث من جوه التطبيق. اقفل التطبيق وافتحه تاني.');
      return;
    }
    var finished = false;
    var guard = setTimeout(function () {
      finish('الشبكة بطيئة. اقفل التطبيق وافتحه تاني، أو جرّب بعد شوية.');
    }, 9000);
    function finish(msg) {
      if (finished) return;
      finished = true;
      clearTimeout(guard);
      setAppMsg(msg);
    }
    function activate(reg) {
      try { if (reg && reg.waiting) reg.waiting.postMessage({ type: 'skip-waiting' }); } catch (e) {}
    }
    navigator.serviceWorker.getRegistration().then(function (reg) {
      if (!reg) { finish('مفيش نسخة محفوظة على الجهاز. اعمل تحديث للصفحة من المتصفح.'); return; }
      var reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        reloading = true;
        try { localStorage.setItem('lisan.updated', '1'); } catch (e) {}
        location.reload();
      }, { once: true });
      activate(reg);
      reg.update().then(function () {
        setTimeout(function () {
          if (reloading || finished) return;
          if (reg.installing || reg.waiting) {
            finish('فيه نسخة جديدة، بنفعّلها…');
            activate(reg);
          } else {
            finish('التطبيق محدّث بالفعل، مفيش نسخة أحدث.');
          }
        }, 1800);
      }).catch(function () {
        finish('مش قادر أتأكد من التحديث دلوقتي. جرّب تاني بعد شوية.');
      });
    }).catch(function () {
      finish('مش قادر أتأكد من التحديث دلوقتي. جرّب تاني بعد شوية.');
    });
  }

  function copyLink(url) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        setAppMsg('اللينك اتنسخ' + CHECK + '<br><bdi dir="ltr">' + esc(url) + '</bdi>');
      }).catch(function () {
        setAppMsg('اللينك: <br><bdi dir="ltr">' + esc(url) + '</bdi>');
      });
    } else {
      setAppMsg('اللينك:<br><bdi dir="ltr">' + esc(url) + '</bdi>');
    }
  }
  function shareApp() {
    var url = 'https://ahmedshafik5050.github.io/hamsa/';
    var text = 'همسة: تطبيق بسيط لتعلّم الإسباني والصومالي بكلام يومي.';
    if (navigator.share) {
      navigator.share({ title: 'همسة', text: text, url: url }).then(function () {
        setAppMsg('اتشارك' + CHECK);
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyLink(url);
      });
      return;
    }
    copyLink(url);
  }

  Object.keys(D.langs).forEach(function (lang) {
    var L = D.langs[lang];
    LANGS.push(lang);
    L.units.forEach(function (u, ui) {
      u.items.forEach(function (it, i) {
        var rec = { id: it.id, t: it.t, ar: it.ar, pr: it.pr, a: it.a, h: it.h, hp: it.hp, lang: lang, unitId: u.id, unitTitle: u.title, ui: ui, idx: i, lib: !!u.lib };
        ALL.push(rec); BY_ID[it.id] = rec;
      });
    });
  });
  /* the library (unit 16) is extra recordings, not part of the course: it counts
     only once he adds a phrase to his learning */
  function learnList() { return ALL.filter(function (p) { return !p.lib || (S.lib && S.lib[p.id]); }); }
  function libList() { return ALL.filter(function (p) { return !!p.lib; }); }
  function langUnits(lang) { return D.langs[lang].units.filter(function (u) { return !u.lib; }); }
  function langTotal(lang) { var n = 0; learnList().forEach(function (p) { if (p.lang === lang) n++; }); return n; }
  function langSeen(lang) { var n = 0; learnList().forEach(function (p) { if (p.lang === lang && S.p[p.id]) n++; }); return n; }
  function dueList() { return learnList().filter(function (p) { return S.p[p.id] && S.p[p.id].d <= todayNum(); }); }
  function learnedCount() { return learnList().filter(function (p) { return !!S.p[p.id]; }).length; }
  /* mastered = came back correctly through the last rung, so the 30-day review is booked */
  function masteredCount() { return learnList().filter(function (p) { var r = S.p[p.id]; return r && r.b >= STEPS.length - 1; }).length; }
  function overdueCount() {
    var t = todayNum();
    return learnList().filter(function (p) { return S.p[p.id] && S.p[p.id].d < t; }).length;
  }
  /* days until the next phrase comes back, when nothing is due now */
  function nextDueIn() {
    var t = todayNum(), best = null;
    learnList().forEach(function (p) { var r = S.p[p.id]; if (!r) return; if (best === null || r.d < best) best = r.d; });
    if (best === null) return null;
    return Math.max(0, best - t);
  }
  function newToday(lang) { return (S.daily.n && S.daily.n[lang]) || 0; }
  function newLeft(lang) { return Math.max(0, NEW_PER_LANG - newToday(lang)); }

  /* ---------------- icons ---------------- */
  var ICON = {
    home: '<path d="M3.6 10.4 12 3.5l8.4 6.9V20a1 1 0 0 1-1 1h-4.9v-6H9.5v6H4.6a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 4.8A1.8 1.8 0 0 1 5.8 3H19v16.5H6.2A2.2 2.2 0 0 0 4 21.7z"/><path d="M4 19.4A2.2 2.2 0 0 1 6.2 17.2H19"/>',
    review: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.2h-4.2"/>',
    me: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
    play: '<path d="M8 5.2v13.6L19 12z" fill="currentColor" stroke="none"/>',
    flame: '<path d="M12 3s5 4.4 5 9a5 5 0 0 1-10 0c0-1.7.8-3.2 1.7-4.3C9.6 9.4 11 10 11 10s-1-3 1-7z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/>',
    bot: '<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4"/><circle cx="9" cy="13" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="13" r="1.2" fill="currentColor" stroke="none"/>',
    check: '<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
    back: '<path d="M9 5l7 7-7 7"/>'
  };
  function svg(name, cls) {
    var p = ICON[name] || '';
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }
  function langBadge(lang, extra) {
    var code = lang === 'so' ? 'SO' : 'ES';
    return '<span class="badge ' + lang + '"><b class="code">' + code + '</b>' + esc(D.langs[lang].name) + (extra ? ' · ' + extra : '') + '</span>';
  }

  /* ---------------- audio ---------------- */
  var AU = null;
  var speed = 1;   /* the speed he picked this session: 1 or 0.75 */
  function play(src, atRate) {
    if (!src) return;
    try {
      if (!AU) { AU = new Audio(); AU.preload = 'auto'; }
      if (AU.src.indexOf(src) === -1) { AU.pause(); AU.src = src; }
      AU.playbackRate = atRate || speed;
      AU.currentTime = 0;
      var pr = AU.play();
      if (pr && pr.catch) pr.catch(function () { toast('الصوت مش راضي يشتغل'); });
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        fetch(src).catch(function () {});
      }
    } catch (e) { toast('الصوت مش راضي يشتغل'); }
  }
  /* play button plus the slow-speed pill that sits beside it */
  function audioRow(it, compact) {
    var src = esc(it.a || '');
    var on = speed !== 1;
    return '<div class="audio-row' + (compact ? ' sm' : '') + '">' +
      '<button class="play' + (it.a ? '' : ' off') + '" data-act="play" data-src="' + src + '" aria-label="اسمع">' + svg('play') + '</button>' +
      '<button class="speed' + (on ? ' on' : '') + '" data-act="slow" data-src="' + src + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="اسمع على مهلك">0.75×</button>' +
      '</div>';
  }
  function paintSpeed() {
    var on = speed !== 1;
    Array.prototype.forEach.call(document.querySelectorAll('[data-act="slow"]'), function (b) {
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ---------------- helpers ---------------- */
  var view = document.getElementById('view');
  var toastEl = document.getElementById('toast');
  var toastT = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function langName(lang) { return D.langs[lang].name; }

  /* ---------------- SRS ---------------- */
  function touchStreak() {
    var t = todayNum();
    if (S.streak.last !== t) {
      S.streak.n = (S.streak.last === t - 1) ? S.streak.n + 1 : 1;
      S.streak.last = t;
    }
  }
  function markSeen(p) {
    var rec = S.p[p.id];
    var t = todayNum();
    if (!rec) {
      S.p[p.id] = { b: 0, d: t + 1, s: 1, l: t };
      if (S.daily.day !== t) S.daily = { day: t, n: { so: 0, es: 0 } };
      S.daily.n[p.lang] = (S.daily.n[p.lang] || 0) + 1;
      touchStreak();
      save();
    } else { rec.s = (rec.s || 0) + 1; rec.l = t; save(); }
  }
  function grade(p, good) {
    var t = todayNum();
    var rec = S.p[p.id] || { b: 0, d: t, s: 0, l: t };
    if (good) { rec.b = Math.min((rec.b || 0) + 1, STEPS.length - 1); rec.d = t + STEPS[rec.b]; }
    else { rec.b = 0; rec.d = t; }
    rec.l = t; rec.s = (rec.s || 0) + 1;
    S.p[p.id] = rec;
    touchStreak();
    save();
  }

  /* ---------------- grammar notes --------------
     Keyed by unit id so the phrase data itself stays untouched. Shown once,
     at the top of the unit it belongs to, collapsed. */
  var GRAMMAR = {
    'es-u2': {
      t: 'سير ولا إستار؟',
      b: 'سير (ser) للأصل والصفة الثابتة: Soy de Egipto = أنا من مصر. وإستار (estar) للحالة والمكان واللي بيحصل دلوقتي: Estoy bien، Estoy en casa، Estoy aprendiendo español. يعني «أنا مصري» بـ soy، لكن «أنا في البيت» أو «أنا مبسوط دلوقتي» بـ estoy.'
    },
    'es-u4': {
      t: 'el agua والحروف اللي قبلها',
      b: 'الأسماء المؤنثة اللي بتبدأ بـ a أو ha مشددة بتاخد el في المفرد، لكنها تفضل مؤنثة: el agua، el águila، el aula، el hacha. والصفة بتفضل مؤنثة كمان: el agua fría، el águila rápida. وفي الجمع بترجع las: las aguas. يعني el هنا مش علامة مذكّر، دي حاجة شكلية عشان الصوت.'
    },
    'es-u3': {
      t: 'المذكّر والمؤنّث',
      b: 'الجنس هنا بيمشي على الاسم والأداة والصفة مع بعض، مش على الاسم لوحده: el niño pequeño و la casa pequeña. وأغلب الكلام اللي بيخلص بـ o مذكّر واللي بيخلص بـ a مؤنّث، وفي شواذ قليلة: el día مذكّر، و la mano مؤنّثة. و la suegra معناها الحماة.'
    },
    'so-u3': {
      t: 'الضمير بيلزق في آخر الكلمة',
      b: 'في الصومالية الضمير بيلزق في آخر الكلمة بدل ما تيجي كلمة لوحدها: Hooyo = أم و Hooyaday = أمي، Aabbahay = أبويا، Qoyskaygu = عيلتي. وضمير المفعول نفس الحكاية: Waan idin jeclahay = بحبكم (idin = أنتم). و Waan/Waad/Wuu/Way علامات بتوافق الفاعل: أنا/أنت/هو/هي، وWay كمان للجمع.'
    }
  };

  function nextUnit(lang) {
    var units = langUnits(lang);
    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      var seen = u.items.filter(function (it) { return S.p[it.id]; }).length;
      if (seen < u.items.length) return u;
    }
    return units[units.length - 1];
  }
  function unitSeen(u) { return u.items.filter(function (it) { return S.p[it.id]; }).length; }

  /* ---------------- shell ---------------- */
  function setTab(tab) {
    document.querySelectorAll('.nav-btn').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === tab);
    });
  }
  function updateStreak() {
    var chip = document.getElementById('streakChip');
    document.getElementById('streakNum').textContent = S.streak.n || 0;
    chip.hidden = !(S.streak.n > 0);
  }
  function audioTag(it) {
    if (it.h) return '<span class="tag human">' + svg('mic') + (it.hp ? 'تسجيل بشري للكلمة' : 'تسجيل بشري') + '</span>';
    return '<span class="tag gen">' + svg('bot') + 'صوت مولّد</span>';
  }

  /* ---------------- views ---------------- */
  function vHome() {
    var due = dueList().length;
    var learnedToday = (S.daily.n.so || 0) + (S.daily.n.es || 0);
    var newLeftAll = newLeft('so') + newLeft('es');
    var h = '';
    var lc = learnedCount();
    var chalLabel = lc >= 5 ? 'تحدي الخمس جمل' : (lc > 0 ? 'تحدي سريع (' + jumalAr(lc) + ')' : 'تحدي الخمس جمل');
    var chalToday = !!(S.chal && S.chal.day === todayNum());

    if (S.cur && BY_ID[S.cur.id]) {
      var c = BY_ID[S.cur.id];
      h += '<div class="card flat resume">' +
        '<div class="note">كمّل من حيث ما وقفت</div>' +
        '<div class="rs-t">' + esc(c.unitTitle) + '</div>' +
        '<button class="btn ghost mt" data-act="resume">كمّل الدرس ' + svg('back') + '</button>' +
        '</div>';
    }

    h += '<div class="card plan">' +
      '<div class="big"><b>' + due + '</b><span>جملة مستنية المراجعة</span></div>' +
      '<div class="meta">اتعلمت النهاردة ' + learnedToday + ' · فاضل ' + newLeftAll + ' جملة جديدة</div>' +
      '<button class="btn primary" data-act="start">' + (due > 0 ? 'ابدأ المراجعة' : 'ابدأ درس جديد') + '</button>' +
      '<button class="btn ghost" data-act="daily">' + chalLabel + '</button>' +
      (chalToday ? '<div class="note mt">آخر تحدي النهاردة: عرفت ' + S.chal.right + ' من ' + S.chal.total + '</div>' : '') +
      '</div>';
    h += '<div id="homeInstallSlot">' + homeInstallHTML() + '</div>';

    h += '<div class="sec-h">اللغات</div>';
    LANGS.forEach(function (lang) {
      var L = D.langs[lang];
      var seen = langSeen(lang), tot = langTotal(lang);
      h += '<a class="lang-tile ' + lang + '" href="#units/' + lang + '">' +
        '<span class="code-lg ' + lang + '">' + (lang === 'so' ? 'SO' : 'ES') + '</span>' +
        '<span class="grow"><span class="nm">' + esc(L.name) + '</span>' +
        '<span class="pg">' + seen + ' من ' + tot + ' جملة</span>' +
        '<span class="bar ' + lang + '"><i style="width:' + pct(seen, tot) + '%"></i></span></span>' +
        '<span class="chev">' + svg('back') + '</span></a>';
    });

    h += '<p class="made">يشتغل من غير نت · <button class="made-link" data-act="sources">المصادر والاعتمادات</button></p>';
    view.innerHTML = h;
    setTab('home');
    updateStreak();
  }

  function vLearn() {
    var h = '<h1 class="title">تعلّم</h1><p class="sub">اختار اللغة اللي عايز تبدأ بيها.</p>';
    LANGS.forEach(function (lang) {
      var L = D.langs[lang];
      var seen = langSeen(lang), tot = langTotal(lang);
      var nu = nextUnit(lang);
      h += '<a class="card flat lang-card ' + lang + '" href="#units/' + lang + '">' +
        '<div class="lc-top">' +
        '<span class="code-lg ' + lang + '">' + (lang === 'so' ? 'SO' : 'ES') + '</span>' +
        '<div class="lc-grow"><div class="nm">' + esc(L.name) + '</div>' +
        '<div class="note">' + langUnits(lang).length + ' وحدة · ' + tot + ' جملة</div></div>' +
        '<span class="chev">' + svg('back') + '</span></div>' +
        '<div class="lc-next">اللي جاي: ' + esc(nu.title) + '</div>' +
        '<div class="bar ' + lang + '"><i style="width:' + pct(seen, tot) + '%"></i></div>' +
        '</a>';
    });
    view.innerHTML = h;
    setTab('learn');
  }

  function vUnits(lang) {
    var L = D.langs[lang];
    if (!L) { navigate('#learn'); return; }
    var h = '<h1 class="title">' + esc(L.name) + '</h1>' +
      '<p class="sub">' + langSeen(lang) + ' من ' + langTotal(lang) + ' جملة اتعلمتها.</p>' +
      (lang === 'so' ? '<p class="note so-note">النص الصومالي لسه ما راجعهوش ناطق أصلي.</p>' : '');
    langUnits(lang).forEach(function (u, i) {
      var seen = unitSeen(u), tot = u.items.length, done = seen === tot;
      h += '<a class="unit' + (done ? ' done' : '') + '" href="#lesson/' + u.id + '">' +
        '<span class="ic ' + lang + '">' + (done ? svg('check') : (i + 1)) + '</span>' +
        '<span class="grow"><span class="nm">' + esc(u.title) + '</span>' +
        '<span class="ct">' + tot + ' جملة' + (seen ? ' · خلصت ' + seen : '') + '</span></span>' +
        '<span class="pct">' + (done ? 'تم' : seen + '/' + tot) + '</span></a>';
    });
    view.innerHTML = h;
    setTab('learn');
  }

  /* ----- lesson ----- */
  var lesson = null;
  var gOpen = {};   /* unit id -> the rule is open, kept while he moves through the unit */

  function findUnit(unitId) {
    var res = null;
    LANGS.forEach(function (l) { D.langs[l].units.forEach(function (u) { if (u.id === unitId) res = { lang: l, unit: u }; }); });
    return res;
  }
  function startLesson(unitId, startIdx) {
    var f = findUnit(unitId);
    if (!f) { navigate('#learn'); return; }
    var idx = 0;
    if (typeof startIdx === 'number') idx = startIdx;
    else {
      var at = -1;
      var curId = S.cur && S.cur.id;
      if (curId) { for (var i = 0; i < f.unit.items.length; i++) { if (f.unit.items[i].id === curId) { at = i; break; } } }
      if (at >= 0) idx = at;
      else { for (var j = 0; j < f.unit.items.length; j++) { if (!S.p[f.unit.items[j].id]) { idx = j; break; } } }
    }
    lesson = { lang: f.lang, unit: f.unit, idx: idx };
  }

  function vLesson(unitId) {
    if (!lesson || lesson.unit.id !== unitId) startLesson(unitId);
    if (lesson.idx >= lesson.unit.items.length) return vLessonEnd();
    var it = lesson.unit.items[lesson.idx];
    var p = BY_ID[it.id];
    var dots = '';
    for (var i = 0; i < lesson.unit.items.length; i++) dots += '<i class="' + (i <= lesson.idx ? 'on' : '') + '"></i>';
    var long = it.t.length > 16 ? ' long' : '';
    var tip = (lesson.idx === 0 && lesson.unit.tip)
      ? '<details class="tip"><summary>شرح النطق</summary><p>' + esc(lesson.unit.tip) + '</p></details>' : '';
    var g = GRAMMAR[lesson.unit.id];
    var grammar = g
      ? '<details class="tip grammar" data-unit="' + esc(lesson.unit.id) + '"' + (gOpen[lesson.unit.id] ? ' open' : '') + '>' +
        '<summary>قاعدة: ' + esc(g.t) + '</summary><p>' + esc(g.b) + '</p></details>' : '';
    var h = '<div class="stage">' +
      '<div class="prog">' + dots + '</div>' +
      tip +
      grammar +
      '<div class="phrase">' +
      langBadge(lesson.lang, (lesson.idx + 1) + ' من ' + lesson.unit.items.length) +
      '<div class="target' + long + '">' + esc(it.t) + '</div>' +
      audioRow(it) +
      '<div class="meaning">' + esc(it.ar) + '</div>' +
      '<div class="pron">' + esc(it.pr) + '</div>' +
      '<div class="audio-tag">' + audioTag(it) + '</div>' +
      '</div>' +
      '<button class="btn primary mt" data-act="next">تمام، اللي بعده</button>' +
      '</div>';
    view.innerHTML = h;
    setTab('learn');
    if (p) markSeen(p);
    S.cur = { id: it.id };
    save();
  }

  function vLessonEnd() {
    var u = lesson.unit;
    var h = '<div class="stage center">' +
      '<div class="big-emoji">' + svg('check') + '</div>' +
      '<h1 class="title">خلصت «' + esc(u.title) + '»</h1>' +
      '<p class="sub">' + u.items.length + ' جملة. اختبار سريع يسجّل تقدمك أكتر.</p>' +
      '<button class="btn primary" data-act="quiz">اختبار سريع (5 أسئلة)</button>' +
      '<button class="btn ghost" data-act="write">تمرين كتابة (5 جمل)</button>' +
      '<button class="btn ghost" data-act="back-units">رجوع للوحدات</button>' +
      '</div>';
    view.innerHTML = h;
    setTab('learn');
  }

  /* ----- review (spaced repetition) ----- */
  var queue = null, curReview = null, revealed = false, retry = {};
  var BATCH = 20, batchLen = 0, sessionDue = 0;

  /* 3-10 takes the plural in Arabic, everything else the singular */
  function jumalAr(n) { return n + ((n >= 3 && n <= 10) ? ' جمل' : ' جملة'); }
  function daysAr(n) {
    if (n <= 0) return 'النهاردة';
    if (n === 1) return 'بعد يوم';
    if (n === 2) return 'بعد يومين';
    if (n <= 10) return 'بعد ' + n + ' أيام';
    return 'بعد ' + n + ' يوم';
  }
  /* due phrases, the most overdue first */
  function orderDue() {
    return dueList().sort(function (a, b) {
      var da = S.p[a.id].d, db = S.p[b.id].d;
      if (da !== db) return da - db;
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    });
  }
  /* both languages take turns, each keeping its own order */
  function interleave(pool) {
    var so = pool.filter(function (p) { return p.lang === 'so'; });
    var es = pool.filter(function (p) { return p.lang === 'es'; });
    var out = [], i = 0;
    while (i < so.length || i < es.length) {
      if (i < so.length) out.push(so[i]);
      if (i < es.length) out.push(es[i]);
      i++;
    }
    return out;
  }
  function buildQueue(free) {
    if (free) {
      var any = ALL.filter(function (p) { return S.p[p.id]; });
      if (any.length < 8) any = ALL.slice();
      batchLen = 12;
      return interleave(shuffle(any.slice())).slice(0, 12);
    }
    var due = orderDue();
    sessionDue = due.length;
    var out = interleave(due).slice(0, BATCH);
    batchLen = out.length;
    return out;
  }

  function vReview() {
    if (!queue) queue = buildQueue(false);
    if (!queue.length) {
      var nd = nextDueIn();
      var sub;
      if (learnedCount() === 0) sub = 'لسه ما اتعلمتش جمل. ابدأ درس جديد، وأول ما تخلص أول وحدة الجمل هتبدأ ترجعلك للمراجعة.';
      else if (nd === null) sub = 'مفيش جمل مستنية دلوقتي. خليك مكمل دروس وهتلاقي حاجة تراجعها.';
      else sub = 'مفيش جمل مستنية النهاردة. أقرب جملة هترجعلك ' + daysAr(nd) + '.';
      view.innerHTML = '<div class="stage center">' +
        '<div class="big-emoji">' + svg('check') + '</div>' +
        '<h1 class="title">مفيش مراجعة مستنية</h1>' +
        '<p class="sub">' + sub + '</p>' +
        '<button class="btn primary" data-act="free">مراجعة حرة (خليط)</button>' +
        '<button class="btn ghost" data-act="go-learn">تعلّم جمل جديدة</button>' +
        '</div>';
      setTab('review'); return;
    }
    if (!curReview) { curReview = queue[0]; revealed = false; }
    var p = curReview;
    var long = p.t.length > 16 ? ' long' : '';
    var doneNow = Math.max(0, batchLen - queue.length);
    var dots = '';
    for (var k = 0; k < batchLen; k++) dots += '<i class="' + (k < doneNow ? 'on' : '') + '"></i>';
    var over = overdueCount();
    var line = 'مستني النهاردة ' + jumalAr(sessionDue) + (over ? ' · منهم ' + over + ' متأخرة' : '');
    var h = '<div class="stage">' +
      '<div class="prog">' + dots + '</div>' +
      '<div class="due-line">' + line + '</div>' +
      '<div class="phrase">' +
      langBadge(p.lang, 'فاضل ' + queue.length) +
      '<div class="target' + long + '">' + esc(p.t) + '</div>' +
      audioRow(p) +
      '<div class="reveal' + (revealed ? '' : ' off') + '" id="reveal">' +
      '<div class="meaning">' + esc(p.ar) + '</div>' +
      '<div class="pron">' + esc(p.pr) + '</div>' +
      '</div>' +
      '</div>' +
      (revealed
        ? '<div class="row mt"><button class="btn hard" data-act="hard">صعبة</button><button class="btn good" data-act="good">عرفتها</button></div>'
        : '<button class="btn primary mt" data-act="reveal">ورّيني المعنى</button>') +
      '</div>';
    view.innerHTML = h;
    setTab('review');
  }

  /* the batch is finished: say honestly whether anything is still waiting today */
  function vReviewDone() {
    var left = dueList().length;
    if (left > 0) {
      view.innerHTML = '<div class="stage center">' +
        '<div class="big-emoji">' + svg('check') + '</div>' +
        '<h1 class="title">خلصت الـ' + batchLen + ' دول</h1>' +
        '<p class="sub">فاضل ' + jumalAr(left) + ' مستنية النهاردة، منهم اللي لسه متأخرة من أيام فاتت.</p>' +
        '<button class="btn primary" data-act="more-review">كمّل (' + left + ')</button>' +
        '<button class="btn ghost" data-act="go-home">بس كده النهاردة</button>' +
        '</div>';
      setTab('review'); return;
    }
    var nd = nextDueIn();
    view.innerHTML = '<div class="stage center">' +
      '<div class="big-emoji">' + svg('check') + '</div>' +
      '<h1 class="title">خلصت مراجعة النهاردة</h1>' +
      '<p class="sub">مفيش جمل مستنية تاني النهاردة.' + (nd === null ? '' : ' أقرب جملة هترجعلك ' + daysAr(nd) + '.') + '</p>' +
      '<button class="btn ghost" data-act="free">مراجعة حرة (خليط)</button>' +
      '<button class="btn ghost" data-act="go-home">رجوع للرئيسية</button>' +
      '</div>';
    setTab('review');
  }

  function advanceReview() {
    queue.shift();
    curReview = queue.length ? queue[0] : null;
    revealed = false;
    if (!queue.length) { queue = null; vReviewDone(); return; }
    vReview();
  }

  /* ----- quiz ----- */
  var quiz = null;

  function startQuiz(unitId) {
    var f = findUnit(unitId);
    if (!f) { navigate('#learn'); return; }
    var clean = f.unit.items.filter(function (it) { return it.t.indexOf('…') === -1; });
    var pool = shuffle((clean.length >= 3 ? clean : f.unit.items).slice()).slice(0, Math.min(5, f.unit.items.length));
    var qs = pool.map(function (it) {
      var others = shuffle(ALL.filter(function (p) {
        return p.lang === f.lang && p.id !== it.id && p.ar && p.ar !== it.ar;
      }).slice());
      var used = {}; used[it.ar] = 1;
      var picks = [];
      for (var k = 0; k < others.length && picks.length < 3; k++) {
        if (!used[others[k].ar]) { used[others[k].ar] = 1; picks.push(others[k].ar); }
      }
      var opts = shuffle([it.ar].concat(picks));
      return { id: it.id, prompt: it.t, a: it.a, opts: opts, right: opts.indexOf(it.ar), picked: -1 };
    });
    quiz = { lang: f.lang, unit: f.unit, qs: qs, i: 0, score: 0 };
  }

  function vQuiz(unitId) {
    if (!quiz || quiz.unit.id !== unitId) startQuiz(unitId);
    if (quiz.i >= quiz.qs.length) {
      view.innerHTML = '<div class="stage center">' +
        '<div class="score">' + quiz.score + '<span>/' + quiz.qs.length + '</span></div>' +
        '<h1 class="title">' + (quiz.score === quiz.qs.length ? 'كلها صح' : 'شغل كويس') + '</h1>' +
        '<p class="sub">كل إجابة صح بتقدّم الجملة في المراجعة.</p>' +
        '<button class="btn primary" data-act="back-units">رجوع للوحدات</button>' +
        '<button class="btn ghost" data-act="retry-quiz">جرّب تاني</button>' +
        '</div>';
      setTab('learn');
      return;
    }
    var q = quiz.qs[quiz.i];
    var long = q.prompt.length > 16 ? ' long' : '';
    var h = '<div class="stage">' +
      '<div class="prog">' + quiz.qs.map(function (_, i) { return '<i class="' + (i <= quiz.i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="phrase" style="padding-bottom:6px">' +
      langBadge(quiz.lang, 'يعني إيه؟') +
      '<div class="target' + long + '">' + esc(q.prompt) + '</div>' +
      audioRow(q) +
      '</div>' +
      '<div class="mt">' + q.opts.map(function (o, i) {
        var cls = 'opt';
        if (q.picked >= 0) {
          if (i === q.right) cls += ' right';
          else if (i === q.picked) cls += ' wrong';
        }
        return '<button class="' + cls + '" data-act="pick" data-i="' + i + '">' + esc(o) + '</button>';
      }).join('') + '</div>' +
      (q.picked >= 0 ? '<button class="btn primary mt" data-act="qnext">اللي بعده</button>' : '') +
      '</div>';
    view.innerHTML = h;
    setTab('learn');
  }

  /* ----- writing exercise ----- */
  var write = null;

  function wordsOf(s) { return String(s).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean); }
  function nw(w) { return w.toLowerCase().replace(/[¿?¡!.,;:"'«»()\-–—]/g, ''); }
  /* accents on vowels are tolerated; ñ is a letter of its own and stays strict */
  var ACC = { 'á': 'a', 'à': 'a', 'ä': 'a', 'â': 'a', 'ã': 'a', 'é': 'e', 'è': 'e', 'ë': 'e', 'ê': 'e', 'í': 'i', 'ì': 'i', 'ï': 'i', 'î': 'i', 'ó': 'o', 'ò': 'o', 'ö': 'o', 'ô': 'o', 'õ': 'o', 'ú': 'u', 'ù': 'u', 'ü': 'u', 'û': 'u' };
  function noAcc(s) {
    s = String(s);
    if (s.normalize) s = s.normalize('NFC');
    return s.replace(/[áàäâãéèëêíìïîóòöôõúùüû]/g, function (c) { return ACC[c] || c; });
  }
  /* what he typed and the answer, compared without case, punctuation or extra spaces */
  function keyOf(s) { return wordsOf(s).map(nw).join(' '); }
  /* same, with accents folded, so an accent never fails a correct answer */
  function looseOf(s) { return wordsOf(s).map(function (w) { return noAcc(nw(w)); }).join(' '); }
  /* which words of the answer he got right, so a near miss can show the difference */
  function wordDiff(user, right) {
    var u = wordsOf(user).map(function (w) { return noAcc(nw(w)); });
    var r = wordsOf(right);
    var rk = r.map(function (w) { return noAcc(nw(w)); });
    var m = u.length, n = rk.length, i, j;
    var dp = [];
    for (i = 0; i <= m; i++) { var row = []; for (j = 0; j <= n; j++) row.push(0); dp.push(row); }
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) dp[i][j] = (u[i - 1] === rk[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    var mark = [];
    for (j = 0; j < n; j++) mark.push(false);
    i = m; j = n;
    while (i > 0 && j > 0) {
      if (u[i - 1] === rk[j - 1]) { mark[j - 1] = true; i--; j--; }
      else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
    }
    var matched = 0;
    for (j = 0; j < n; j++) if (mark[j]) matched++;
    return { words: r, mark: mark, matched: matched, total: n };
  }
  function lev(a, b) {
    a = String(a); b = String(b);
    var m = a.length, n = b.length, i, j, prev = [], cur = [];
    for (j = 0; j <= n; j++) prev.push(j);
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
      prev = cur;
    }
    return prev[n];
  }
  function foldN(s) { return looseOf(s).replace(/\u00f1/g, 'n'); }
  function checkWrite(typed, right) {
    if (keyOf(typed) === keyOf(right)) return { kind: 'exact', typed: typed };
    if (looseOf(typed) === looseOf(right)) return { kind: 'accent', typed: typed };
    /* n for ñ is a different letter, not a missing accent: always wrong */
    if (foldN(typed) === foldN(right)) return { kind: 'ennie', typed: typed };
    var d = wordDiff(typed, right);
    /* anything partly right counts as a near miss, so he sees what differed instead of a bare "wrong" */
    var near = d.matched >= 1;
    if (!near) {
      /* nothing matched word for word: check the closest word, so a typo is still a near miss */
      var uw = wordsOf(typed).map(function (w) { return noAcc(nw(w)); });
      var rw = d.words.map(function (w) { return noAcc(nw(w)); });
      var best = 99;
      uw.forEach(function (a) {
        rw.forEach(function (b) {
          if (!b) return;
          var dist = lev(a, b);
          if (dist <= Math.max(1, Math.floor(b.length * 0.3)) && dist < best) best = dist;
        });
      });
      near = best < 99;
    }
    return { kind: near ? 'near' : 'wrong', typed: typed, diff: d };
  }
  function feedbackHTML(res, it) {
    if (!res) return '';
    if (res.kind === 'exact') return '<div class="write-fb ok"><b>صح</b>الجملة مظبوطة.</div>';
    if (res.kind === 'accent') return '<div class="write-fb ok"><b>صح</b>إجابتك صح. بس شكل الحروف (الأكسنت) مش مظبوط، والصح: <span class="correct-line">' + esc(it.t) + '</span></div>';
    if (res.kind === 'ennie') {
      var de = wordDiff(res.typed, it.t);
      var markedE = de.words.map(function (w, i) { return de.mark[i] ? esc(w) : '<mark>' + esc(w) + '</mark>'; }).join(' ');
      return '<div class="write-fb bad"><b>مش صح</b>ñ حرف تاني مش n، وبيغير معنى الكلمة.' +
        '<span class="correct-line">' + markedE + '</span>' +
        '<span class="you-wrote">انت كتبت: ' + esc(res.typed || '—') + '</span></div>';
    }
    var d = res.diff;
    var marked = d.words.map(function (w, i) { return d.mark[i] ? esc(w) : '<mark>' + esc(w) + '</mark>'; }).join(' ');
    var near = res.kind === 'near';
    return '<div class="write-fb ' + (near ? 'near' : 'bad') + '">' +
      '<b>' + (near ? 'قريب' : 'مش صح') + '</b>' + (near ? 'اللي بالأحمر هو اللي اختلف.' : 'دي الجملة الصح.') +
      '<span class="correct-line">' + marked + '</span>' +
      '<span class="you-wrote">انت كتبت: ' + esc(res.typed || '—') + '</span></div>';
  }

  function buildWrite(unitId) {
    var f = findUnit(unitId);
    if (!f) return null;
    var clean = f.unit.items.filter(function (it) { return it.t.indexOf('…') === -1; });
    var pool = clean.length >= 3 ? clean : f.unit.items;
    return { lang: f.lang, unit: f.unit, items: shuffle(pool.slice()).slice(0, Math.min(5, pool.length)), i: 0, right: 0, res: null, hint: false, typed: '' };
  }

  function vWrite(unitId) {
    if (!write || write.unit.id !== unitId) write = buildWrite(unitId);
    if (!write) { navigate('#learn'); return; }
    if (write.i >= write.items.length) return vWriteEnd();
    var it = write.items[write.i];
    var dots = '';
    for (var i = 0; i < write.items.length; i++) dots += '<i class="' + (i < write.i ? 'on' : '') + '"></i>';
    var h = '<div class="stage write-stage">' +
      '<div class="prog">' + dots + '</div>' +
      '<div class="phrase">' +
      langBadge(write.lang, 'اكتب الجملة') +
      '<div class="meaning w-meaning">' + esc(it.ar) + '</div>' +
      '<div class="pron">' + (write.hint ? esc(it.pr) : 'لو النطق وقف قدامك، دوس «تلميح»') + '</div>' +
      audioRow(it) +
      '</div>' +
      '<input class="write-in" id="wIn" type="text" dir="ltr" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="اكتب الجملة هنا" value="' + esc(write.res ? write.res.typed : (write.typed || '')) + '"' + (write.res ? ' disabled' : '') + '>' +
      feedbackHTML(write.res, it) +
      (write.res
        ? '<button class="btn primary mt" data-act="w-next">اللي بعده</button>'
        : '<div class="row mt"><button class="btn ghost" data-act="w-hint">تلميح</button><button class="btn primary" data-act="w-check">صحّح</button></div>') +
      '</div>';
    view.innerHTML = h;
    setTab('learn');
    var inp = document.getElementById('wIn');
    if (inp) {
      if (!write.res) {
        inp.addEventListener('input', function () { write.typed = inp.value; });
        inp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); var b = document.querySelector('[data-act="w-check"]'); if (b) b.click(); }
        });
        /* after the hint the field is redrawn with what he typed; no forced focus there */
        if (!write.hint) { try { inp.focus(); } catch (e) {} }
      }
    }
  }

  function vWriteEnd() {
    var n = write.items.length, r = write.right;
    var h = '<div class="stage center">' +
      '<div class="big-emoji">' + svg('check') + '</div>' +
      '<h1 class="title">خلصت التمرين</h1>' +
      '<p class="sub">كتبت ' + r + ' من ' + n + ' صح. اللي كتبته صح طلع خطوة في المراجعة، واللي غلطت فيه رجع للبداية.</p>' +
      '<button class="btn primary" data-act="w-again">جرّب تاني</button>' +
      '<button class="btn ghost" data-act="back-units">رجوع للوحدات</button>' +
      '</div>';
    view.innerHTML = h;
    setTab('learn');
  }

  /* ----- five-minute daily challenge: five phrases, one screen ----- */
  var chal = null;

  function buildChal() {
    var learned = ALL.filter(function (p) { return S.p[p.id]; });
    /* whatever is most overdue comes first, then the rest of what he has learned */
    var pool = learned.slice().sort(function (a, b) { return (S.p[a.id].d || 0) - (S.p[b.id].d || 0); });
    return { items: interleave(pool).slice(0, 5).map(function (p) { return { id: p.id, ans: 0 }; }) };
  }
  function chalAnswered() { return chal ? chal.items.filter(function (x) { return x.ans !== 0; }).length : 0; }
  function chalRight() { return chal ? chal.items.filter(function (x) { return x.ans === 1; }).length : 0; }
  function chalSummary(r, n) {
    if (r === n) return 'كلهم صح. الجمل دي طلعت خطوة في المراجعة، وهترجعلك بعد وقت أطول.';
    if (r === 0) return 'ولا واحدة. كلهم رجعوا للبداية وهيرجعولك النهاردة في المراجعة.';
    if (n - r === 1) return 'الجملة اللي مش عارفها رجعت للبداية وهترجعلك النهاردة في المراجعة.';
    return 'الـ' + (n - r) + ' اللي مش عارفهم رجعوا للبداية، وهيرجعولك النهاردة في المراجعة.';
  }

  function vDaily() {
    if (learnedCount() === 0) {
      view.innerHTML = '<div class="stage center">' +
        '<div class="big-emoji">' + svg('book') + '</div>' +
        '<h1 class="title">لسه ما اتعلمتش جمل</h1>' +
        '<p class="sub">التحدي بيجيب خمس جمل من اللي اتعلمتهم. ابدأ درس الأول وارجعله.</p>' +
        '<button class="btn primary" data-act="go-learn">تعلّم جمل جديدة</button>' +
        '</div>';
      setTab('home'); return;
    }
    if (!chal) chal = buildChal();
    var total = chal.items.length, answered = chalAnswered(), right = chalRight();
    var h = '<h1 class="title">تحدي الخمس جمل</h1>' +
      '<p class="sub">' + total + ' جمل من اللي اتعلمتهم. اسمع الجملة وقول معناها لنفسك، وبعدين دوس.</p>';
    if (answered === total) {
      h += '<div class="card flat ch-done-card"><b>عرفت ' + right + ' من ' + total + '</b>' +
        '<p>' + chalSummary(right, total) + '</p>' +
        '<button class="btn primary mt" data-act="ch-done">تمام</button>' +
        '<button class="btn ghost" data-act="ch-again">جرّب تاني</button></div>';
    }
    chal.items.forEach(function (row) {
      var p = BY_ID[row.id];
      if (!p) return;
      h += '<div class="ch-row">' +
        '<div class="ch-t">' + esc(p.t) + '</div>' +
        '<div class="ch-line">' +
        '<span class="badge ' + p.lang + '"><b class="code">' + (p.lang === 'so' ? 'SO' : 'ES') + '</b></span>' +
        audioRow(p, true) +
        '</div>' +
        (row.ans === 0
          ? '<div class="ch-acts"><button class="btn hard" data-act="ch-hard" data-id="' + esc(p.id) + '">صعبة</button><button class="btn good" data-act="ch-good" data-id="' + esc(p.id) + '">عرفتها</button></div>'
          : '<div class="ch-state">' + (row.ans === 1 ? '✓ عرفتها' : '✗ صعبة') + ' · ' + esc(p.ar) + '</div>') +
        '</div>';
    });
    view.innerHTML = h;
    setTab('home');
    if (answered === total) window.scrollTo(0, 0);
  }

  /* ----- library: the extra human recordings, not part of the course ----- */
  function vLibrary() {
    var lib = libList();
    var added = lib.filter(function (p) { return S.lib && S.lib[p.id]; }).length;
    var h = '<h1 class="title">مكتبة التسجيلات</h1>' +
      '<p class="sub">' + lib.length + ' جملة زيادة بتسجيلات بشرية. مش جزء من المنهج، فمش بتتحسب في تقدمك ولا في المراجعة، إلا اللي تضيفه بنفسك.</p>' +
      (added ? '<p class="note">ضفت ' + added + ' جملة من المكتبة للتعلّم.</p>' : '');
    LANGS.forEach(function (lang) {
      var rows = lib.filter(function (p) { return p.lang === lang; });
      if (!rows.length) return;
      h += '<div class="sec-h">' + esc(langName(lang)) + ' · ' + rows.length + ' جملة</div>';
      rows.forEach(function (p) {
        var on = !!(S.lib && S.lib[p.id]);
        h += '<div class="lib-row">' +
          '<div class="lib-t">' + esc(p.t) + '</div>' +
          '<div class="note">' + esc(p.ar) + '</div>' +
          '<div class="lib-act">' +
          audioRow(p, true) +
          (on
            ? '<span class="lib-on">في التعلّم ✓ <button class="lib-off" data-act="lib-del" data-id="' + esc(p.id) + '">شيله</button></span>'
            : '<button class="btn small" data-act="lib-add" data-id="' + esc(p.id) + '">ضيفه للتعلّم</button>') +
          '</div></div>';
      });
    });
    h += '<button class="btn ghost mt" data-act="sources">رجوع للمصادر</button>';
    view.innerHTML = h;
    setTab('me');
  }

  /* ----- progress ----- */
  function vMe() {
    var started = learnedCount();
    var mastered = masteredCount();
    var due = dueList().length;
    var courseN = ALL.length - libList().length;
    var libN = libList().length;
    var libAdded = libList().filter(function (p) { return S.lib && S.lib[p.id]; }).length;
    var sub = storageOk
      ? 'كل حاجة محفوظة على تليفونك، حتى لو قفلت التطبيق.'
      : 'المتصفح رافض يخزّن التقدم (مساحة مقفولة أو الذاكرة مليانة). التطبيق شغّال، بس اللي هتعمله هيضيع لو قفلته.';
    var h = '<h1 class="title">تقدّمي</h1><p class="sub">' + sub + '</p>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + started + '</b><span>بدأت تعلمها</span></div>' +
      '<div class="stat"><b>' + mastered + '</b><span>متقنة</span></div>' +
      '<div class="stat"><b>' + due + '</b><span>مستنية المراجعة</span></div>' +
      '<div class="stat"><b>' + (S.streak.n || 0) + '</b><span>يوم ورا يوم</span></div>' +
      '</div>' +
      '<p class="note stat-note">«متقنة» يعني وصلت لمراجعة الـ30 يوم وإجابتها صح. المراجعة المستنية حاجة تانية، بتتحسب لوحدها.</p>';

    LANGS.forEach(function (lang) {
      var seen = langSeen(lang), tot = langTotal(lang);
      h += '<div class="card flat"><div class="lc-top" style="margin-bottom:10px">' +
        '<b>' + esc(langName(lang)) + '</b><span class="note">' + pct(seen, tot) + '% · ' + seen + '/' + tot + '</span></div>' +
        '<div class="bar ' + lang + '" style="margin-top:0"><i style="width:' + pct(seen, tot) + '%"></i></div></div>';
    });

    h += '<div class="card flat"><div class="lc-top" style="margin-bottom:6px"><b>المحتوى</b><span class="note">' + (courseN + libN) + ' جملة</span></div>' +
      '<p class="note">المنهج ' + courseN + ' جملة · المكتبة ' + libN + ' جملة' + (libAdded ? '، منها ' + libAdded + ' ضفتها للتعلّم' : '') + '.</p>' +
      '<button class="btn ghost small mt" data-act="library">مكتبة التسجيلات</button></div>';

    h += '<div class="card flat"><h2>الصوت من غير نت</h2>' +
      '<p>أي جملة بتسمعها بتتخزن على تليفونك لوحدها. وتقدر تنزّل الباقي مرة واحدة عشان كله يشتغل من غير نت.</p>' +
      '<button class="btn mt" id="dlAudio" data-act="dl-audio">حمّل باقي الأصوات (' + audioTotal() + ')</button>' +
      '<div class="note mt" id="dlNote">بنجهّز العدد…</div>' +
      '</div>';

    h += appSectionHTML();

    h += '<div class="card flat"><h2>المصادر</h2>' +
      '<p>الصوت البشري من Lingua Libre على Wikimedia Commons (CC0 و CC BY و CC BY-SA). الصوت المولّد جاي من نسخة كلّمني، متولّد بـ Microsoft Edge TTS. النصوص من نسخة كلّمني.</p>' +
      '<button class="btn ghost small mt" data-act="sources">التفاصيل كاملة</button></div>';

    if (!storageOk) {
      h += '<div class="card flat warn"><b>التقدم مش بيتحفظ على الجهاز ده</b>' +
        '<p>المتصفح بيرفض التخزين، أو الذاكرة مليانة. كل حاجة تانية شغالة، بس التقدم هيضيع أول ما تقفل التطبيق. جرّب تفتح الموقع من غير وضع التصفح المتخفي، أو فضّي مساحة على التليفون.</p></div>';
    }
    h += '<button class="btn ghost" data-act="reset">امسح التقدم وابدأ من الأول</button>';
    view.innerHTML = h;
    setTab('me');
    refreshAudioNote();
  }

  var BY_COUNT = CREDITS.filter(function (c) { return c[2] !== 'CC0'; }).length;
  var CC0_COUNT = CREDITS.filter(function (c) { return c[2] === 'CC0'; }).length;
  function creditsHTML(onlyCC0) {
    return CREDITS.filter(function (c) { return onlyCC0 ? c[2] === 'CC0' : c[2] !== 'CC0'; })
      .map(function (c) {
        return '<li><b>' + esc(c[1]) + '</b><span>' + esc(c[2]) + ' · <span dir="ltr">' + esc(c[0]) + '</span></span>' +
          '<span class="src-file" dir="ltr">' + esc(c[3]) + '</span></li>';
      }).join('');
  }
  function vSources() {
    var h = '<h1 class="title">المصادر والتراخيص</h1>' +
      '<div class="card flat"><h2>مكتبة التسجيلات</h2>' +
      '<p>' + libList().length + ' جملة بشرية زيادة، مش جزء من المنهج. اسمعها براحتك، وضيف اللي يعجبك للتعلّم فيدخل المراجعة.</p>' +
      '<button class="btn ghost small mt" data-act="library">افتح المكتبة (' + libList().length + ')</button></div>' +
      '<div class="card flat src">' +
      '<h3>تسجيلات بشرية</h3>' +
      '<p>من مشروع Lingua Libre على Wikimedia Commons: 100 ملف، ملف لكل جملة. منها 52 ملف CC0 (ملكية عامة)، و46 ملف CC BY-SA 4.0، و2 ملف CC BY 4.0. الـ48 دول لازم يتذكر صاحب التسجيل وترخيصه، والأسماء وعناوين الملفات كلها تحت.</p>' +
      '<p class="note">التسجيلات دي كلمة كلمة في الغالب، فبعض الجمل الطويلة بيشتغل معاها تسجيل الكلمة الأساسية بس، ومكتوب جنبها «تسجيل بشري للكلمة». التسجيلات المحوّلة mp3 بتفضل تحت نفس ترخيص الأصل، والملفات اللي ترخيصها CC BY-SA 4.0 بتفضل CC BY-SA 4.0.</p>' +
      '<details class="credits" open><summary>أصحاب التسجيلات اللي لازم يتذكروا (' + BY_COUNT + ')</summary><ul>' +
      creditsHTML(false) +
      '</ul></details>' +
      '<details class="credits"><summary>تسجيلات CC0 — ملكية عامة (' + CC0_COUNT + ')</summary><ul>' +
      creditsHTML(true) +
      '</ul></details>' +
      '<h3>صوت مولّد</h3>' +
      '<p>436 ملف، ملف لكل جملة، من نسخة كلّمني (اللي بناها Freebuff). الأصوات دي مولّدة آليًا بـ Microsoft Edge TTS، مش تسجيلات لمتحدثين حقيقيين. التسجيلات البشرية في التطبيق هي الـ100 اللي مذكورة فوق.</p>' +
      '<h3>النصوص</h3>' +
      '<p>الجمل والترجمة العربية من نسخة كلّمني. شرح النطق في أول كل وحدة من نسخة Muse. النص الصومالي لسه ما راجعهوش ناطق أصلي.</p>' +
      '<h3>الشرح</h3>' +
      '<p>الترجمة والنطق التقريبي بالحروف العربية مكتوبين باللهجة المصرية.</p>' +
      '</div>' +
      '<button class="btn ghost" data-act="back">رجوع</button>';
    view.innerHTML = h;
    setTab('me');
  }

  /* ---------------- history-aware navigation ----------------
     Root (#home) at depth 0, one tab entry at depth 1 (replaced on tab switch),
     drill-downs (units / lesson / quiz / sources) pushed above that. */
  var pendingGo = null;
  function routeOf(hash) {
    var h = (hash || '#home').replace(/^#/, '');
    return h.split('/')[0] || 'home';
  }
  function isTabRoute(r) { return r === 'learn' || r === 'review' || r === 'me'; }
  function curDepth() { return (history.state && typeof history.state.d === 'number') ? history.state.d : 0; }
  function hPush(hash) { history.pushState({ d: curDepth() + 1 }, '', hash); route(); }
  function hReplace(hash) { history.replaceState({ d: curDepth() }, '', hash); route(); }
  function collapseTo(depth, hashAfter) {
    var d = curDepth();
    if (d === depth) { if (hashAfter) hReplace(hashAfter); else route(); return; }
    pendingGo = { d: depth, hash: hashAfter || null };
    history.go(depth - d);
  }
  function navigate(hash) {
    var from = routeOf(location.hash), to = routeOf(hash);
    if (hash === (location.hash || '#home')) { route(); return; }
    if (to === 'home') {
      if (curDepth() > 0) collapseTo(0, null); else hReplace('#home');
      return;
    }
    if (isTabRoute(to)) {
      if (from === 'home') { hPush(hash); return; }
      collapseTo(1, hash);
      return;
    }
    /* a lesson or a quiz is the leaf of the tab: opening it from the unit list
       replaces the list in history, so back lands on the tab, not the list */
    if ((to === 'lesson' || to === 'quiz' || to === 'write') && from === 'units') { hReplace(hash); return; }
    hPush(hash);
  }
  function goUp(hash) { hReplace(hash); }
  function goBack() {
    if (curDepth() > 0) { history.back(); return; }
    hReplace('#home');
  }

  /* ---------------- router ---------------- */
  function route() {
    var h = (location.hash || '#home').replace(/^#/, '');
    var parts = h.split('/');
    var name = parts[0], arg = parts[1];
    window.scrollTo(0, 0);
    if (name === 'home') return vHome();
    if (name === 'learn') return vLearn();
    if (name === 'units') return vUnits(arg);
    if (name === 'lesson') return vLesson(arg);
    if (name === 'quiz') return vQuiz(arg);
    if (name === 'write') return vWrite(arg);
    if (name === 'daily') return vDaily();
    if (name === 'review') { if (!queue) queue = buildQueue(false); return vReview(); }
    if (name === 'me') return vMe();
    if (name === 'sources') return vSources();
    if (name === 'library') return vLibrary();
    return vHome();
  }

  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.getAttribute && d.classList && d.classList.contains('grammar')) {
      gOpen[d.getAttribute('data-unit')] = !!d.open;
    }
  }, true);

  /* ---------------- actions ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');

    if (act === 'play') { play(el.getAttribute('data-src')); return; }
    if (act === 'slow') {
      /* one speed for the whole session: 0.75x while it is on, normal when it is off */
      speed = (speed === 1) ? 0.75 : 1;
      paintSpeed();
      play(el.getAttribute('data-src'), speed);
      return;
    }

    if (act === 'start') {
      if (dueList().length) navigate('#review');
      else {
        var lang = newLeft('so') > 0 ? 'so' : (newLeft('es') > 0 ? 'es' : 'so');
        navigate('#lesson/' + nextUnit(lang).id);
      }
      return;
    }
    if (act === 'resume') {
      var c = BY_ID[S.cur.id];
      if (c) navigate('#lesson/' + c.unitId); else navigate('#home');
      return;
    }
    if (act === 'next') {
      lesson.idx++;
      if (lesson.idx < lesson.unit.items.length) { S.cur = { id: lesson.unit.items[lesson.idx].id }; save(); }
      vLesson(lesson.unit.id);
      return;
    }
    if (act === 'quiz') { var lid = lesson.unit.id; navigate('#quiz/' + lid); return; }
    if (act === 'back-units') {
      var bl = (lesson && lesson.lang) || (quiz && quiz.lang) || (write && write.lang) || 'so';
      lesson = null; quiz = null; write = null;
      goUp('#units/' + bl); return;
    }
    if (act === 'retry-quiz') { var qu = quiz.unit.id; quiz = null; vQuiz(qu); return; }

    if (act === 'reveal') { revealed = true; vReview(); return; }
    if (act === 'good') { grade(curReview, true); advanceReview(); return; }
    if (act === 'hard') {
      var id = curReview.id;
      retry[id] = (retry[id] || 0) + 1;
      grade(curReview, false);
      if (retry[id] <= 1) { queue.push(queue.shift()); curReview = queue[0]; revealed = false; vReview(); }
      else { advanceReview(); }
      return;
    }
    if (act === 'free') { queue = buildQueue(true); curReview = null; revealed = false; return vReview(); }
    if (act === 'more-review') { queue = buildQueue(false); curReview = null; revealed = false; return vReview(); }
    if (act === 'go-home') { navigate('#home'); return; }
    if (act === 'go-learn') { navigate('#learn'); return; }

    if (act === 'pick') {
      var q = quiz.qs[quiz.i];
      if (q.picked >= 0) return;
      q.picked = Number(el.getAttribute('data-i'));
      if (q.picked === q.right) { quiz.score++; var pp = BY_ID[q.id]; if (pp) grade(pp, true); }
      else { var pw = BY_ID[q.id]; if (pw) grade(pw, false); }
      vQuiz(quiz.unit.id);
      return;
    }
    if (act === 'qnext') { quiz.i++; vQuiz(quiz.unit.id); return; }

    if (act === 'write') { var wid = lesson.unit.id; navigate('#write/' + wid); return; }
    if (act === 'w-check') {
      var winp = document.getElementById('wIn');
      if (!winp) return;
      write.typed = winp.value;
      if (!String(winp.value).trim()) { toast('اكتب الجملة الأول'); return; }
      var wit = write.items[write.i];
      var wres = checkWrite(winp.value, wit.t);
      write.res = wres;
      var wok = (wres.kind === 'exact' || wres.kind === 'accent');
      var wp = BY_ID[wit.id];
      if (wp) grade(wp, wok);
      if (wok) write.right++;
      vWrite(write.unit.id);
      return;
    }
    if (act === 'w-hint') { write.hint = true; vWrite(write.unit.id); return; }
    if (act === 'w-next') { write.i++; write.res = null; write.hint = false; write.typed = ''; vWrite(write.unit.id); return; }
    if (act === 'w-again') { var wu = write.unit.id; write = buildWrite(wu); vWrite(wu); return; }

    if (act === 'daily') { chal = null; navigate('#daily'); return; }
    if (act === 'ch-good' || act === 'ch-hard') {
      var cid = el.getAttribute('data-id');
      var crow = null;
      if (chal) chal.items.forEach(function (x) { if (x.id === cid) crow = x; });
      if (!crow || crow.ans !== 0) return;
      crow.ans = (act === 'ch-good') ? 1 : 2;
      var cp = BY_ID[cid];
      if (cp) grade(cp, crow.ans === 1);
      if (chalAnswered() === chal.items.length) {
        S.chal = { day: todayNum(), right: chalRight(), total: chal.items.length };
        save();
      }
      vDaily();
      return;
    }
    if (act === 'ch-done') { chal = null; navigate('#home'); return; }
    if (act === 'ch-again') { chal = buildChal(); vDaily(); return; }

    if (act === 'dl-audio') { downloadAudio(); return; }
    if (act === 'sources') { navigate('#sources'); return; }
    if (act === 'library') { navigate('#library'); return; }
    if (act === 'lib-add') {
      var lid = el.getAttribute('data-id');
      var lp = BY_ID[lid];
      if (!lp) return;
      if (!S.lib) S.lib = {};
      S.lib[lid] = 1;
      /* joining the course puts it in the review queue from today */
      if (!S.p[lid]) S.p[lid] = { b: 0, d: todayNum(), s: 0, l: todayNum() };
      save();
      toast('بقى في التعلّم');
      vLibrary();
      return;
    }
    if (act === 'lib-del') {
      var ld = el.getAttribute('data-id');
      if (S.lib) delete S.lib[ld];
      save();
      vLibrary();
      return;
    }
    if (act === 'install') {
      if (isStandalone()) { refreshAppSection(); refreshHomeInstall(); return; }
      if (!installEvt) { showInstallSteps(); return; }
      var ev = installEvt;
      setAppMsg('بنجهّز التثبيت…');
      ev.prompt();
      ev.userChoice.then(function (res) {
        installEvt = null;
        if (res && res.outcome === 'accepted') { setAppMsg(''); showInstalledCard(); }
        else setAppMsg('التثبيت ما اتعملش. تقدر تجربه تاني من قايمة المتصفح.');
        refreshAppSection();
        refreshHomeInstall();
      }).catch(function () {
        installEvt = null;
        refreshAppSection();
        refreshHomeInstall();
      });
      return;
    }
    if (act === 'dismiss-steps') {
      var sc = document.getElementById('stepsCard');
      if (sc) sc.parentNode.removeChild(sc);
      return;
    }
    if (act === 'dismiss-install') {
      var ic = document.getElementById('installCard');
      if (ic) ic.parentNode.removeChild(ic);
      return;
    }
    if (act === 'check-update') { checkUpdate(); return; }
    if (act === 'share') { shareApp(); return; }
    if (act === 'reset') {
      if (confirm('متأكد؟ هتمسح كل التقدم والمراجعة.')) {
        localStorage.removeItem(KEY); localStorage.removeItem('lisan.audio');
        S = load(); queue = null; curReview = null; lesson = null; quiz = null; write = null; chal = null;
        toast('مسحنا كل حاجة'); route();
      }
      return;
    }
    if (act === 'back') { goBack(); return; }
  });

  /* ---------------- offline audio ---------------- */
  function audioTotal() { return ALL.filter(function (p) { return p.a; }).length; }
  function audioCachedCount() {
    if (!('caches' in window)) return Promise.resolve(null);
    return caches.open('hamsa-audio').then(function (c) { return c.keys(); }).then(function (keys) {
      return keys.filter(function (r) { return r.url.indexOf('/audio/') !== -1; }).length;
    }).catch(function () { return null; });
  }
  function refreshAudioNote() {
    audioCachedCount().then(function (n) {
      var note = document.getElementById('dlNote');
      var btn = document.getElementById('dlAudio');
      var total = audioTotal();
      if (n === null) {
        if (note) note.textContent = 'المتصفح مش بيقولنا عدد الملفات المتخزنة، بس اللي بتسمعه بيتخزن.';
        return;
      }
      if (note) note.textContent = 'متخزن على الجهاز: ' + n + ' من ' + total;
      if (btn) btn.textContent = (n >= total) ? 'الأصوات كلها محمّلة' : 'حمّل باقي الأصوات (' + (total - n) + ')';
    });
  }
  function downloadAudio() {
    var urls = [], seen = {};
    ALL.forEach(function (p) { if (p.a && !seen[p.a]) { seen[p.a] = 1; urls.push(p.a); } });
    var note = document.getElementById('dlNote');
    var btn = document.getElementById('dlAudio');
    if (btn) btn.disabled = true;
    var done = 0, failed = 0, total = urls.length;
    var viaSW = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    function finish() {
      try { localStorage.setItem('lisan.audio', String(done)); } catch (e) {}
      if (btn) {
        btn.disabled = false;
        btn.textContent = (failed === 0) ? 'الأصوات كلها محمّلة' : 'كمّل التنزيل (' + failed + ' فاضل)';
      }
      if (failed) toast('اتحمّل ' + done + ' من ' + total + '، و' + failed + ' فشلوا. جرّب تاني.');
      else toast('كل الأصوات بقت على تليفونك');
      refreshAudioNote();
    }
    function tick() {
      if (note) note.textContent = 'اتحمّل ' + done + ' من ' + total + (failed ? ' · فشل ' + failed : '');
      if (done + failed < total) return;
      finish();
    }
    if (viaSW) {
      var sw = navigator.serviceWorker.controller;
      var onMsg = function (ev) {
        var d = ev.data || {};
        if (d.type !== 'precache' && d.type !== 'precache-done') return;
        done = d.done || 0;
        failed = d.failed || 0;
        total = d.total || total;
        /* the worker could not even open the cache: nothing was stored */
        if (d.type === 'precache-done' && done + failed === 0 && total > 0) failed = total;
        if (d.type === 'precache-done') {
          navigator.serviceWorker.removeEventListener('message', onMsg);
          done = Math.min(done, total);
          failed = Math.max(failed, total - done);
          if (note) note.textContent = 'اتحمّل ' + done + ' من ' + total + (failed ? ' · فشل ' + failed : '');
          finish();
          return;
        }
        tick();
      };
      navigator.serviceWorker.addEventListener('message', onMsg);
      sw.postMessage({ type: 'precache', urls: urls });
      return;
    }
    /* no service worker in control yet: cache the files here, and only count
       what actually went into Cache Storage */
    var open = ('caches' in window) ? caches.open('hamsa-audio').catch(function () { return null; }) : Promise.resolve(null);
    open.then(function (c) {
      urls.forEach(function (u) {
        fetch(u).then(function (r) {
          if (!r || !r.ok) throw new Error('fetch');
          if (!c) throw new Error('no-cache');
          return c.put(u, r.clone());
        }).then(function () { done++; tick(); })
          .catch(function () { failed++; tick(); });
      });
    });
  }

  /* ---------------- boot ---------------- */
  window.addEventListener('popstate', function () {
    if (pendingGo && curDepth() === pendingGo.d) {
      var target = pendingGo.hash;
      pendingGo = null;
      if (target) history.replaceState({ d: curDepth() }, '', target);
      route();
      return;
    }
    pendingGo = null;
    route();
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) !== '#') return;
    e.preventDefault();
    navigate(href);
  });
  /* check for a new version on every start, without waiting for the button */
  if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) { hadController = true; return; }
      try { localStorage.setItem('lisan.updated', '1'); } catch (e) {}
    });
    setTimeout(function () {
      navigator.serviceWorker.getRegistration().then(function (reg) {
        if (!reg) return;
        reg.update().catch(function () {});
        if (reg.waiting) { try { reg.waiting.postMessage({ type: 'skip-waiting' }); } catch (e) {} }
      }).catch(function () {});
    }, 2500);
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installEvt = e;
    refreshAppSection();
    refreshHomeInstall();
  });
  window.addEventListener('appinstalled', function () {
    installEvt = null;
    showInstalledCard();
    refreshAppSection();
    refreshHomeInstall();
  });
  (function seedHistory() {
    var h = location.hash || '#home';
    try {
      if (routeOf(h) === 'home') { history.replaceState({ d: 0 }, '', h); }
      else { history.replaceState({ d: 0 }, '', '#home'); history.pushState({ d: 1 }, '', h); }
    } catch (e) {}
  })();
  try {
    if (localStorage.getItem('lisan.updated') === '1') {
      localStorage.removeItem('lisan.updated');
      appMsg = 'التطبيق اتحدّث لآخر نسخة' + CHECK;
    }
  } catch (e) {}
  route();
})();
