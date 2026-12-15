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
       b = rung on the review ladder, d = the day it comes back, s = times seen, l = last day seen,
       m = mastered, true only after a correct 30-day review, and false again after any wrong one.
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
    /* mastery is never inferred from the rung: an older build could not record whether the
       30-day review was passed, so an old b=4 comes in as not mastered and earns it there */
    var out = { b: b, d: d, s: s, l: l, m: (src.m === true) };
    if (typeof v !== 'object' || v === null || v.b !== out.b || v.d !== out.d || v.s !== out.s || v.l !== out.l || v.m !== out.m) migrated = true;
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
    if (s.v !== 3) migrated = true;
    var chal = (s.chal && typeof s.chal.day === 'number' && typeof s.chal.total === 'number') ? s.chal : null;
    var lib = (s.lib && typeof s.lib === 'object' && !Array.isArray(s.lib)) ? s.lib : {};
    return { v: 3, p: p, daily: daily, streak: streak, cur: s.cur || null, chal: chal, lib: lib, lang: normLang(s.lang) };
  }
  var S = load();
  if (migrated) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------------- interface language ----------------
     Arabic is the default. A(ar, en) picks the pair where the text is drawn, so a
     screen reads in one language or the other with nothing to keep in sync. */
  function normLang(v) { return v === 'en' ? 'en' : 'ar'; }
  var LANG = normLang(S.lang);
  function A(ar, en) { return LANG === 'en' ? en : ar; }
  function pl(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function langNameT(lang) { return lang === 'so' ? A('الصومالية', 'Somali') : A('الإسبانية', 'Spanish'); }
  function codeOf(lang) { return lang === 'so' ? 'SO' : 'ES'; }

  /* the four tab names and the labels used in more than one place: one pair
     each, so the Arabic and the English of a shared label cannot drift apart. A
     one-off string still goes straight into A(ar, en) where it is drawn. */
  var TXT = {
    app: ['همسة', 'Hamsa'], home: ['الرئيسية', 'Home'], learn: ['تعلّم', 'Learn'],
    review: ['مراجعة', 'Review'], progress: ['تقدّمي', 'Progress'], done: ['تمام', 'Done'],
    next: ['اللي بعده', 'Next'], tryAgain: ['جرّب تاني', 'Try again'], hard: ['صعبة', 'Hard'],
    knew: ['عرفتها', 'I knew it'], backUnits: ['رجوع للوحدات', 'Back to units'],
    library: ['مكتبة التسجيلات', 'Recording library'], challenge: ['تحدي الخمس جمل', 'Five-phrase challenge'],
    freeReview: ['مراجعة حرة (خليط)', 'Free review (mixed)'], learnNew: ['تعلّم جمل جديدة', 'Learn new phrases'],
    allAudio: ['الأصوات كلها محمّلة', 'All the audio is downloaded'],
    audioFailed: ['الصوت مش راضي يشتغل', 'The audio will not play'],
    updateFailed: ['مش قادر أتأكد من التحديث دلوقتي. جرّب تاني بعد شوية.', 'I cannot check for an update right now. Try again in a little while.']
  };
  function t(k) { return A(TXT[k][0], TXT[k][1]); }
  function applyDir() {
    var el = document.documentElement;
    el.setAttribute('lang', LANG);
    el.setAttribute('dir', LANG === 'en' ? 'ltr' : 'rtl');
    document.title = A('همسة — إسباني وصومالي', 'Hamsa — Spanish & Somali');
    var labels = { home: t('home'), learn: t('learn'), review: t('review'), me: t('progress') };
    Array.prototype.forEach.call(document.querySelectorAll('.nav-btn'), function (b) {
      var k = b.getAttribute('data-tab');
      var sp = b.querySelector('.nl');
      if (sp && labels[k]) sp.textContent = labels[k];
    });
    var logo = document.querySelector('.logo');
    if (logo) logo.textContent = t('app');
    var nav = document.getElementById('nav');
    if (nav) nav.setAttribute('aria-label', A('التنقل', 'Navigation'));
    paintUpdBar();
  }
  function setLang(l) {
    LANG = normLang(l);
    S.lang = LANG;
    save();
    applyDir();
    route();
  }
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
        toast(A('التقدم مش بيتحفظ: المتصفح رافض يخزّن.', 'Progress is not being saved: the browser is refusing storage.'));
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
    var h = '<div class="card flat" id="appCard"><h2>' + A('التطبيق', 'App') + '</h2>';
    if (isStandalone()) {
      h += '<p class="note">' + A('انت شغّال من «همسة» اللي على الشاشة الرئيسية. التثبيت مش محتاج تاني.', 'You are running the installed Hamsa from your home screen. Nothing else to install.') + '</p>';
    } else {
      h += '<p>' + A('ثبّت «همسة» على الشاشة الرئيسية، وهتفتح زي أي تطبيق من غير شريط العنوان.', 'Add Hamsa to your home screen and it opens like any app, with no address bar.') + '</p>' +
        '<div class="app-btns"><button class="btn" data-act="install">' + A('ثبّت التطبيق على الشاشة الرئيسية', 'Install on the home screen') + '</button></div>';
    }
    h += '<div class="app-btns">' +
      '<button class="btn ghost" data-act="check-update">' + A('حدّث التطبيق', 'Check for update') + '</button>' +
      '<button class="btn ghost" data-act="share">' + A('شارك التطبيق', 'Share the app') + '</button>' +
      '</div><div class="note mt" id="appNote">' + appMsg + '</div></div>';
    return h;
  }
  function homeInstallHTML() {
    if (isStandalone()) return '';
    return '<div class="card flat install-card"><div class="ic-row">' +
      '<div class="ic-txt"><b>' + A('ثبّت «همسة» على الشاشة الرئيسية', 'Add Hamsa to your home screen') + '</b>' +
      '<span>' + A('هتفتح زي أي تطبيق، من غير شريط العنوان، ومن غير نت.', 'It opens like an app, with no address bar, and works offline.') + '</span></div>' +
      '<button class="btn" data-act="install">' + A('ثبّت', 'Install') + '</button>' +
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
    w.innerHTML = '<div class="card modal"><h2>' + A('تثبيت «همسة»', 'Install Hamsa') + '</h2>' +
      '<p>' + A('التثبيت بيتم من قايمة كروم:', 'Installing is done from the Chrome menu:') + '</p>' +
      '<ol class="steps"><li>' + A('دوس على ⋮ اللي فوق على اليمين.', 'Tap the ⋮ menu at the top right.') + '</li>' +
      '<li>' + A('اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».', 'Choose “Add to Home screen” or “Install app”.') + '</li>' +
      '<li>' + A('دوس «إضافة».', 'Tap “Add”.') + '</li></ol>' +
      '<button class="btn" data-act="dismiss-steps">' + t('done') + '</button></div>';
    document.body.appendChild(w);
  }
  function showInstalledCard() {
    if (document.getElementById('installCard')) return;
    var w = document.createElement('div');
    w.className = 'overlay';
    w.id = 'installCard';
    w.innerHTML = '<div class="card modal">' +
      '<h2>' + A('التطبيق اتثبّت', 'Installed') + CHECK + '</h2>' +
      '<p>' + A('اقفل المتصفح وافتح «همسة» من الشاشة الرئيسية للتليفون. الأيقونة هناك، وهتفتح زي أي تطبيق من غير شريط العنوان.', 'Close the browser and open Hamsa from your phone’s home screen. The icon is there, and it opens like any app with no address bar.') + '</p>' +
      '<button class="btn" data-act="dismiss-install">' + t('done') + '</button></div>';
    document.body.appendChild(w);
  }
  function checkUpdate() {
    setAppMsg(A('بيدوّر على تحديث…', 'Looking for an update…'));
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.getRegistration) {
      setAppMsg(A('المتصفح ده ما بيدعمش التحديث من جوه التطبيق. اقفل التطبيق وافتحه تاني.', 'This browser cannot update the app from inside it. Close the app and open it again.'));
      return;
    }
    var finished = false;
    var guard = setTimeout(function () {
      finish(A('الشبكة بطيئة. اقفل التطبيق وافتحه تاني، أو جرّب بعد شوية.', 'The connection is slow. Close the app and open it again, or try in a little while.'));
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
      if (!reg) { finish(A('مفيش نسخة محفوظة على الجهاز. اعمل تحديث للصفحة من المتصفح.', 'No saved copy on this device. Reload the page from the browser.')); return; }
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
            finish(A('فيه نسخة جديدة، بنفعّلها…', 'There is a new version, switching to it…'));
            activate(reg);
          } else {
            finish(A('التطبيق محدّث بالفعل، مفيش نسخة أحدث.', 'The app is already up to date.'));
          }
        }, 1800);
      }).catch(function () {
        finish(t('updateFailed'));
      });
    }).catch(function () {
      finish(t('updateFailed'));
    });
  }

  function copyLink(url) {
    var shown = '<br><bdi dir="ltr">' + esc(url) + '</bdi>';
    var prefix = A('اللينك: ', 'Link: ');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        setAppMsg(A('اللينك اتنسخ', 'Link copied') + CHECK + shown);
      }).catch(function () {
        setAppMsg(prefix + shown);
      });
    } else {
      setAppMsg(prefix + shown);
    }
  }
  function shareApp() {
    var url = 'https://ahmedshafik5050.github.io/hamsa/';
    var text = A('همسة: تطبيق بسيط لتعلّم الإسباني والصومالي بكلام يومي.',
      'Hamsa: a simple app for learning Spanish and Somali with everyday phrases.');
    if (navigator.share) {
      navigator.share({ title: t('app'), text: text, url: url }).then(function () {
        setAppMsg(A('اتشارك', 'Shared') + CHECK);
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyLink(url);
      });
      return;
    }
    copyLink(url);
  }

  /* ---------------- a new version waiting ----------------
     The worker keeps a new build in "waiting" until he takes it. The bar names the
     version it is about, so the one he dismissed stays away and the next one shows. */
  var UPD_KEY = 'lisan.upd';   /* the version he already said no to */
  var updShown = '';

  function updDismissed() { try { return localStorage.getItem(UPD_KEY) || ''; } catch (e) { return ''; } }
  function paintUpdBar() {
    var bar = document.getElementById('updBar');
    if (!bar) return;
    bar.querySelector('.upd-t').textContent = A('فيه نسخة جديدة جاهزة', 'A new version is ready');
    bar.querySelector('.upd-b').textContent = A('حدّث', 'Update');
    bar.querySelector('.upd-x').setAttribute('aria-label', A('بعدين', 'Not now'));
  }
  function mountUpdBar() {
    if (document.getElementById('updBar')) return;
    var bar = document.createElement('div');
    bar.className = 'upd';
    bar.id = 'updBar';
    bar.hidden = true;
    bar.innerHTML = '<div class="upd-row">' +
      '<span class="upd-ic" aria-hidden="true">' + svg('review') + '</span>' +
      '<span class="upd-t"></span>' +
      '<button class="btn primary upd-b" data-act="upd-apply"></button>' +
      '<button class="upd-x" type="button" data-act="upd-hide">' + svg('close') + '</button></div>';
    document.body.insertBefore(bar, document.body.firstChild);
    paintUpdBar();
  }
  function showUpdBar(version) {
    var bar = document.getElementById('updBar');
    if (!bar || !version || updShown === version) return;
    updShown = version;
    paintUpdBar();
    bar.hidden = false;
  }
  function hideUpdBar() {
    var bar = document.getElementById('updBar');
    if (bar) bar.hidden = true;
  }
  /* the worker answers with the version it carries; an older worker that does not
     answer still gets one bar, keyed as "waiting" */
  function workerVersion(worker) {
    return new Promise(function (resolve) {
      var done = false;
      function finish(v) { if (!done) { done = true; resolve(v || ''); } }
      try {
        var ch = new MessageChannel();
        ch.port1.onmessage = function (e) { finish(String(e.data || '')); };
        worker.postMessage({ type: 'version' }, [ch.port2]);
        setTimeout(function () { finish(''); }, 900);
      } catch (e) { finish(''); }
    });
  }
  function offerUpdate(worker) {
    if (!worker || !navigator.serviceWorker.controller) return;
    workerVersion(worker).then(function (v) {
      v = v || 'waiting';
      if (v === updDismissed()) return;
      showUpdBar(v);
    });
  }
  function watchUpdates(reg) {
    if (!reg) return;
    offerUpdate(reg.waiting);
    if (!reg.addEventListener) return;
    reg.addEventListener('updatefound', function () {
      var w = reg.installing;
      if (!w || !w.addEventListener) return;
      w.addEventListener('statechange', function () {
        /* installed and someone is in charge: it is waiting for him, not for us */
        if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w);
      });
    });
  }
  function applyUpdate() {
    var btn = document.querySelector('[data-act="upd-apply"]');
    if (btn) { btn.disabled = true; btn.textContent = A('بنجهّز…', 'Switching…'); }
    navigator.serviceWorker.getRegistration().then(function (reg) {
      var w = reg && (reg.waiting || reg.installing);
      if (!w) { location.reload(); return; }
      var reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (reloaded) return;
        reloaded = true;
        try { localStorage.setItem('lisan.updated', '1'); } catch (e) {}
        location.reload();
      });
      try { w.postMessage({ type: 'skip-waiting' }); } catch (e) {}
      /* if the worker never takes over, the page still comes back rather than
         sitting on a disabled button */
      setTimeout(function () { if (!reloaded) { reloaded = true; location.reload(); } }, 3000);
    }).catch(function () { location.reload(); });
  }

  Object.keys(D.langs).forEach(function (lang) {
    var L = D.langs[lang];
    LANGS.push(lang);
    L.units.forEach(function (u, ui) {
      u.items.forEach(function (it, i) {
        var rec = { id: it.id, t: it.t, ar: it.ar, en: it.en, note: it.note, noteEn: it.noteEn, pr: it.pr, a: it.a, h: it.h, hp: it.hp, lang: lang, unitId: u.id, unitTitle: u.title, ui: ui, idx: i, lib: !!u.lib };
        ALL.push(rec); BY_ID[it.id] = rec;
      });
    });
  });
  migrateLibrary();
  /* the library (unit 16) is extra recordings, not part of the course: it counts
     only once he adds a phrase to his learning */
  function learnList() { return ALL.filter(function (p) { return !p.lib || (S.lib && S.lib[p.id]); }); }
  function libList() { return ALL.filter(function (p) { return !!p.lib; }); }
  /* Old builds wrote a progress record the moment a library phrase was added. Those records
     are kept: a phrase he actually studied stays in his list and in review. A record that was
     only ever an add (s = 0, never shown) leaves the ladder and waits in the list instead. */
  function migrateLibrary() {
    var changed = false;
    Object.keys(S.p).forEach(function (id) {
      var p = BY_ID[id];
      if (!p || !p.lib) return;
      if (!S.lib[id]) { S.lib[id] = 1; changed = true; }
      if ((S.p[id].s || 0) < 1) { delete S.p[id]; changed = true; }
    });
    if (changed) save();
  }
  function langUnits(lang) { return D.langs[lang].units.filter(function (u) { return !u.lib; }); }
  function langTotal(lang) { var n = 0; learnList().forEach(function (p) { if (p.lang === lang) n++; }); return n; }
  function langSeen(lang) { var n = 0; learnList().forEach(function (p) { if (p.lang === lang && started(p.id)) n++; }); return n; }
  /* a phrase is started once it has been shown: adding it to the list is not starting it */
  function started(id) { var r = S.p[id]; return !!(r && (r.s || 0) > 0); }
  function dueList() { return learnList().filter(function (p) { return started(p.id) && S.p[p.id].d <= todayNum(); }); }
  function learnedCount() { return learnList().filter(function (p) { return started(p.id); }).length; }
  /* mastered = answered correctly at the 30-day review, not merely booked for it */
  function masteredCount() { return learnList().filter(function (p) { var r = S.p[p.id]; return !!(r && r.m); }).length; }
  function overdueCount() {
    var t = todayNum();
    return learnList().filter(function (p) { return started(p.id) && S.p[p.id].d < t; }).length;
  }
  /* days until the next phrase comes back, when nothing is due now */
  function nextDueIn() {
    var t = todayNum(), best = null;
    learnList().forEach(function (p) { var r = S.p[p.id]; if (!started(p.id)) return; if (best === null || r.d < best) best = r.d; });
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
    back: '<path d="M9 5l7 7-7 7"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>'
  };
  function svg(name, cls) {
    var p = ICON[name] || '';
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }
  function codeBadge(lang) {
    return '<span class="badge ' + lang + '"><b class="code">' + codeOf(lang) + '</b></span>';
  }
  function langBadge(lang, extra) {
    return '<span class="badge ' + lang + '"><b class="code">' + codeOf(lang) + '</b>' + esc(langNameT(lang)) + (extra ? ' · ' + extra : '') + '</span>';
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
      if (pr && pr.catch) pr.catch(function () { toast(t('audioFailed')); });
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        fetch(src).catch(function () {});
      }
    } catch (e) { toast(t('audioFailed')); }
  }
  /* play button plus the slow-speed pill that sits beside it */
  function audioRow(it, compact) {
    var src = esc(it.a || '');
    var on = speed !== 1;
    return '<div class="audio-row' + (compact ? ' sm' : '') + '">' +
      '<button class="play' + (it.a ? '' : ' off') + '" data-act="play" data-src="' + src + '" aria-label="' + A('اسمع', 'Play') + '">' + svg('play') + '</button>' +
      '<button class="speed' + (on ? ' on' : '') + '" data-act="slow" data-src="' + src + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + A('اسمع على مهلك', 'Play slowly') + '">0.75×</button>' +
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
  /* only a scheduled review moves a phrase along the ladder. The unit quiz, the writing
     exercise and the daily challenge are practice: they score, they never call this. */
  function grade(p, good) {
    var t = todayNum();
    var rec = S.p[p.id];
    if (!rec || (rec.s || 0) < 1) return;
    var last = STEPS.length - 1;
    if (good) {
      if ((rec.b || 0) >= last) {
        /* the 30-day review itself: this is what makes a phrase mastered */
        rec.m = true;
        rec.d = t + STEPS[last];
      } else {
        rec.b = (rec.b || 0) + 1;
        rec.d = t + STEPS[rec.b];
      }
    } else {
      rec.b = 0; rec.d = t; rec.m = false;
    }
    rec.l = t; rec.s = (rec.s || 0) + 1;
    S.p[p.id] = rec;
    touchStreak();
    save();
  }

  /* ---------------- English for the course structure ----------------
     Unit titles, unit tips and the grammar notes in English. Kept here, apart from
     data.js, so the Arabic content and the English text never edit each other. */
  /* both courses carry the same sixteen titles: one list, so the two can
     never drift apart */
  var UNIT_TITLES = ['Greetings', 'Introducing yourself', 'Family', 'Food and drink', 'Numbers and money', 'Market and emergencies', 'Everyday phrases', 'Home', 'Time', 'Restaurant and ordering', 'Work', 'Health and the doctor', 'Travel and transport', 'Night greetings and goodbyes', 'Family and relatives'];
  var EN_UNITS = {};
  ['so', 'es'].forEach(function (p) {
    UNIT_TITLES.forEach(function (name, i) { EN_UNITS[p + '-u' + (i + 1)] = name; });
    EN_UNITS[p + '-hx'] = 'Extra human recordings';
  });
  var HX_TIP = 'Phrases from the older version that have a real human recording and are not part of the lessons.';
  /* The English sound sheet. Every sound is an IPA symbol, a description of where it is
     made, and a word from the course to play, so nothing here assumes a knowledge of
     Arabic letters. The Arabic sound sheet is untouched and stays in the Arabic interface. */
  var EN_SOUNDS = {
    'so-u1': {
      lead: 'Somali is written with letters that stand for sounds English does not have. Each line gives the IPA symbol, where the sound is made, and a word from the course you can play.',
      rows: [
        { s: 'c', ipa: '/ʕ/', d: 'A voiced sound from low in the throat. Narrow the throat as you say «ah» and let the voice come through there. English has nothing like it, so lean on the vowel around it.', ex: 'so-caano' },
        { s: 'x', ipa: '/ħ/', d: 'The same place in the throat with no voice: a hard, breathy h pushed from low down, rougher than the h in «house».', ex: 'so-xanuun' },
        { s: 'q', ipa: '/q/', d: 'A k made at the very back of the mouth, the back of the tongue against the soft palate. Deeper and harder than the English k, and it never softens.', ex: 'so-qoys' },
        { s: 'dh', ipa: '/ɖ/ (a retroflex d)', d: 'One sound, not a d plus an h: a d with the tongue tip curled a little way back, which makes it heavier and darker than the English d.', ex: 'so-dhow' },
        { s: 'aa ee ii oo uu', ipa: '/aː eː iː oː uː/ (long)', d: 'A doubled vowel is held about twice as long as a single one, and the length carries meaning: dal is «country» and daal is «tired».', ex: 'so-daahsan' }
      ]
    },
    'so-u14': {
      lead: 'The sounds from the first unit in one line: c is /ʕ/, a voiced sound from deep in the throat; x is /ħ/, a hard breathy h from the same place; q is /q/, a k from the back of the mouth; and a doubled vowel is simply held longer.',
      rows: [
        { s: 'c', ipa: '/ʕ/', d: 'Voiced, low in the throat, with no English equivalent.', ex: 'so-caano' },
        { s: 'x', ipa: '/ħ/', d: 'Voiceless, the same place, a hard breathy h.', ex: 'so-xanuun' }
      ]
    },
    'es-u1': {
      lead: 'Two Spanish letters do not behave the way an English reader expects.',
      rows: [
        { s: 'h', ipa: '/∅/', d: 'Always silent: Hola is said «ola», with no h at all.', ex: 'es-hola' },
        { s: 'j', ipa: '/x/', d: 'A rasping sound from the back of the throat, like the ch in the Scottish «loch» or the German «Bach». Never the English j.', ex: 'es-lejos' }
      ]
    },
    'es-u5': {
      lead: 'In much of central and northern Spain, c before e or i and z are said like the th in «think». In southern Spain and the Canary Islands they are said like s, and Latin America uses s throughout. This course uses the th pronunciation.',
      rows: [
        { s: 'c (before e, i)', ipa: '/θ/', d: 'The voiceless th of «think», the tongue lightly between the teeth.', ex: 'es-cinco' },
        { s: 'z', ipa: '/θ/', d: 'The same sound, at the end of a word or before a vowel.', ex: 'es-diez' },
        { s: 'c (before a, o, u)', ipa: '/k/', d: 'A plain k, as in English «cat».', ex: 'es-el-camarero' }
      ]
    },
    'es-u14': {
      lead: 'H is always silent in Spanish (Hola is «ola»), and j is the rasping /x/ from the back of the throat, as in «lejos».',
      rows: [
        { s: 'h', ipa: '/∅/', d: 'Silent.', ex: 'es-hola' },
        { s: 'j', ipa: '/x/', d: 'Like the ch in the Scottish «loch».', ex: 'es-lejos' }
      ]
    }
  };
  var EN_TIPS = {
    'so-u3': 'Possession in Somali comes as a suffix on the end of the word: Hooyo = mother, Hooyaday = my mother (-day). Guri = house, Gurigayga = my house.',
    'so-u5': 'Watch the doubled consonant in Saddex (three) and Siddeed (eight): the repeated dd presses and holds the sound.',
    'so-hx': HX_TIP,
    'es-u3': 'El for masculine nouns and la for feminine ones: el padre (father), la madre (mother). Mi means «my»: mi madre = my mother.',
    'es-hx': HX_TIP
  };
  function soundRowsHTML(rows) {
    return '<div class="snd-list">' + rows.map(function (r) {
      var ex = BY_ID[r.ex];
      var word = ex ? ex.t : '';
      var src = ex ? (ex.a || '') : '';
      return '<div class="snd">' +
        '<span class="snd-s">' + esc(r.s) + '</span>' +
        '<span class="snd-ipa">' + esc(r.ipa) + '</span>' +
        '<span class="snd-d">' + esc(r.d) + '</span>' +
        (src ? '<button class="snd-ex" data-act="play" data-src="' + esc(src) + '">' + svg('play', 'tiny') + esc(word) + '</button>' : '') +
        '</div>';
    }).join('') + '</div>';
  }
  /* the panel body: the Arabic tip as written, or the English sheet */
  function tipHTML(u) {
    if (LANG !== 'en') return u.tip ? '<p>' + esc(u.tip) + '</p>' : '';
    var snd = EN_SOUNDS[u.id];
    if (snd) return '<p>' + esc(snd.lead) + '</p>' + soundRowsHTML(snd.rows);
    return EN_TIPS[u.id] ? '<p>' + esc(EN_TIPS[u.id]) + '</p>' : '';
  }
  function tipText(u) {
    if (LANG !== 'en') return u.tip || '';
    var snd = EN_SOUNDS[u.id];
    if (snd) return snd.lead;
    return EN_TIPS[u.id] || '';
  }
  var EN_GRAMMAR = {
    'es-u2': {
      t: 'Ser or estar?',
      b: 'Ser is for origin and lasting qualities: Soy de Egipto = I am from Egypt. Estar is for state, place and what is happening now: Estoy bien, Estoy en casa, Estoy aprendiendo español. So «I am Egyptian» takes soy, while «I am at home» or «I am happy right now» takes estoy.'
    },
    'es-u3': {
      t: 'Masculine and feminine',
      b: 'Gender runs through the noun, the article and the adjective together, not the noun alone: el niño pequeño, la casa pequeña. Most words ending in -o are masculine and most ending in -a are feminine, with a few exceptions: el día is masculine, la mano is feminine. La suegra means mother-in-law.'
    },
    'es-u4': {
      t: 'el agua and the letters before it',
      b: 'Feminine nouns that begin with a stressed a or ha take el in the singular, but they stay feminine: el agua, el águila, el aula, el hacha. The adjective stays feminine too: el agua fría, el águila rápida. In the plural they go back to las: las aguas. The el is about the sound, not about gender.'
    },
    'so-u3': {
      t: 'The pronoun attaches to the word',
      b: 'In Somali the pronoun attaches to the end of the word instead of standing alone: Hooyo = mother, Hooyaday = my mother, Aabbahay = my father, Qoyskaygu = my family. Object pronouns work the same way: Waan idin jeclahay = I love you (idin = you, plural). Waan / Waad / Wuu / Way at the start of a sentence are subject markers that agree with the person — I, you, he, she — and Way also covers «they».'
    }
  };
  function titleOf(u) { return A(u.title, EN_UNITS[u.id] || u.title); }
  function tipOf(u) { return tipText(u); }
  function grammarOf(id) {
    if (LANG === 'en') return EN_GRAMMAR[id] || null;
    return GRAMMAR[id] || null;
  }
  function unitTitleById(id) { var f = findUnit(id); return f ? titleOf(f.unit) : id; }
  function glossOf(p) { return p ? A(p.ar, p.en || p.ar) : ''; }
  /* a phrase whose form changes with the speaker carries a short note under the gloss */
  function noteOf(p) { return p ? A(p.note || '', p.noteEn || '') : ''; }
  function pronOf(p) { return (LANG === 'ar' && p) ? p.pr : ''; }
  /* the line under the phrase: the pronunciation in Arabic, the hint in English */
  function pronHTML(text) { return text ? '<div class="pron">' + esc(text) + '</div>' : ''; }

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
    if (it.h) return '<span class="tag human">' + svg('mic') + (it.hp ? A('تسجيل بشري للكلمة', 'human recording of the word') : A('تسجيل بشري', 'human recording')) + '</span>';
    return '<span class="tag gen">' + svg('bot') + A('صوت مولّد', 'generated audio') + '</span>';
  }

  /* ---------------- views ---------------- */
  function langSwitchHTML() {
    /* each button is on when the language on screen is its own */
    var btns = [['ar', 'العربية'], ['en', 'English']].map(function (x) {
      var on = LANG === x[0];
      return '<button class="ls-btn' + (on ? ' on' : '') + '" data-act="lang" data-lang="' + x[0] + '" aria-pressed="' + on + '">' + x[1] + '</button>';
    }).join('');
    return '<div class="lang-switch" role="group" aria-label="' + A('لغة التطبيق', 'App language') + '">' + btns + '</div>';
  }

  function vHome() {
    var due = dueList().length;
    var learnedToday = (S.daily.n.so || 0) + (S.daily.n.es || 0);
    var newLeftAll = newLeft('so') + newLeft('es');
    var h = langSwitchHTML();
    var lc = learnedCount();
    /* the label only changes while he has fewer than five phrases learned */
    var chalLabel = (lc > 0 && lc < 5)
      ? A('تحدي سريع (' + jumalAr(lc) + ')', 'Quick challenge (' + pl(lc, 'phrase', 'phrases') + ')')
      : t('challenge');
    var chalToday = !!(S.chal && S.chal.day === todayNum());

    if (S.cur && BY_ID[S.cur.id]) {
      var c = BY_ID[S.cur.id];
      h += '<div class="card flat resume">' +
        '<div class="note">' + A('كمّل من حيث ما وقفت', 'Pick up where you stopped') + '</div>' +
        '<div class="rs-t">' + esc(unitTitleById(c.unitId)) + '</div>' +
        '<button class="btn ghost mt" data-act="resume">' + A('كمّل الدرس ', 'Continue the lesson ') + svg('back') + '</button>' +
        '</div>';
    }

    h += '<div class="card plan">' +
      '<div class="big"><b>' + due + '</b><span>' + A('جملة مستنية المراجعة', 'phrases waiting for review') + '</span></div>' +
      '<div class="meta">' + A('اتعلمت النهاردة ' + learnedToday + ' · فاضل ' + newLeftAll + ' جملة جديدة',
        'Learned today: ' + learnedToday + ' · ' + pl(newLeftAll, 'new phrase', 'new phrases') + ' left') + '</div>' +
      '<button class="btn primary" data-act="start">' + (due > 0 ? A('ابدأ المراجعة', 'Start review') : A('ابدأ درس جديد', 'Start a new lesson')) + '</button>' +
      '<button class="btn ghost" data-act="daily">' + chalLabel + '</button>' +
      (chalToday ? '<div class="note mt">' + A('آخر تحدي النهاردة: عرفت ' + S.chal.right + ' من ' + S.chal.total,
        "Today's last challenge: " + S.chal.right + ' of ' + S.chal.total) + '</div>' : '') +
      '</div>';
    h += '<div id="homeInstallSlot">' + homeInstallHTML() + '</div>';

    h += '<div class="sec-h">' + A('اللغات', 'Languages') + '</div>';
    LANGS.forEach(function (lang) {
      var seen = langSeen(lang), tot = langTotal(lang);
      h += '<a class="lang-tile ' + lang + '" href="#units/' + lang + '">' +
        '<span class="code-lg ' + lang + '">' + codeOf(lang) + '</span>' +
        '<span class="grow"><span class="nm">' + esc(langNameT(lang)) + '</span>' +
        '<span class="pg">' + A(seen + ' من ' + tot + ' جملة', seen + ' of ' + pl(tot, 'phrase', 'phrases')) + '</span>' +
        '<span class="bar ' + lang + '"><i style="width:' + pct(seen, tot) + '%"></i></span></span>' +
        '<span class="chev">' + svg('back') + '</span></a>';
    });

    h += '<p class="made">' + A('يشتغل من غير نت · ', 'Works offline · ') + '<button class="made-link" data-act="sources">' + A('المصادر والاعتمادات', 'Sources and credits') + '</button></p>';
    view.innerHTML = h;
    setTab('home');
    updateStreak();
  }

  function vLearn() {
    var h = '<h1 class="title">' + t('learn') + '</h1><p class="sub">' + A('اختار اللغة اللي عايز تبدأ بيها.', 'Choose the language you want to start with.') + '</p>';
    LANGS.forEach(function (lang) {
      var seen = langSeen(lang), tot = langTotal(lang);
      var nu = nextUnit(lang);
      h += '<a class="card flat lang-card ' + lang + '" href="#units/' + lang + '">' +
        '<div class="lc-top">' +
        '<span class="code-lg ' + lang + '">' + codeOf(lang) + '</span>' +
        '<div class="lc-grow"><div class="nm">' + esc(langNameT(lang)) + '</div>' +
        '<div class="note">' + A(langUnits(lang).length + ' وحدة · ' + tot + ' جملة',
          pl(langUnits(lang).length, 'unit', 'units') + ' · ' + pl(tot, 'phrase', 'phrases')) + '</div></div>' +
        '<span class="chev">' + svg('back') + '</span></div>' +
        '<div class="lc-next">' + A('اللي جاي: ', 'Next: ') + esc(titleOf(nu)) + '</div>' +
        '<div class="bar ' + lang + '"><i style="width:' + pct(seen, tot) + '%"></i></div>' +
        '</a>';
    });
    view.innerHTML = h;
    setTab('learn');
  }

  function vUnits(lang) {
    if (!D.langs[lang]) { navigate('#learn'); return; }
    var h = '<h1 class="title">' + esc(langNameT(lang)) + '</h1>' +
      '<p class="sub">' + A(langSeen(lang) + ' من ' + langTotal(lang) + ' جملة اتعلمتها.',
        'You have learned ' + langSeen(lang) + ' of ' + pl(langTotal(lang), 'phrase', 'phrases') + '.') + '</p>' +
      (lang === 'so' ? '<p class="note so-note">' + A('النص الصومالي لسه ما راجعهوش ناطق أصلي.', 'The Somali text has not been checked by a native speaker yet.') + '</p>' : '');
    langUnits(lang).forEach(function (u, i) {
      var seen = unitSeen(u), tot = u.items.length, done = seen === tot;
      h += '<a class="unit' + (done ? ' done' : '') + '" href="#lesson/' + u.id + '">' +
        '<span class="ic ' + lang + '">' + (done ? svg('check') : (i + 1)) + '</span>' +
        '<span class="grow"><span class="nm">' + esc(titleOf(u)) + '</span>' +
        '<span class="ct">' + A(tot + ' جملة' + (seen ? ' · خلصت ' + seen : ''),
          pl(tot, 'phrase', 'phrases') + (seen ? ' · ' + seen + ' done' : '')) + '</span></span>' +
        '<span class="pct">' + (done ? A('تم', 'done') : seen + '/' + tot) + '</span></a>';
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
    var tipBody = tipHTML(lesson.unit);
    var tip = (lesson.idx === 0 && tipBody)
      ? '<details class="tip"><summary>' + A('شرح النطق', 'How to say it') + '</summary>' + tipBody + '</details>' : '';
    var g = grammarOf(lesson.unit.id);
    var grammar = g
      ? '<details class="tip grammar" data-unit="' + esc(lesson.unit.id) + '"' + (gOpen[lesson.unit.id] ? ' open' : '') + '>' +
        '<summary>' + A('قاعدة: ', 'Rule: ') + esc(g.t) + '</summary><p>' + esc(g.b) + '</p></details>' : '';
    var h = '<div class="stage">' +
      '<div class="prog">' + dots + '</div>' +
      tip +
      grammar +
      '<div class="phrase">' +
      langBadge(lesson.lang, A((lesson.idx + 1) + ' من ' + lesson.unit.items.length, (lesson.idx + 1) + ' of ' + lesson.unit.items.length)) +
      '<div class="target' + long + '">' + esc(it.t) + '</div>' +
      audioRow(it) +
      '<div class="meaning">' + esc(glossOf(it)) + '</div>' +
      (noteOf(it) ? '<div class="gnote">' + esc(noteOf(it)) + '</div>' : '') +
      pronHTML(pronOf(it)) +
      '<div class="audio-tag">' + audioTag(it) + '</div>' +
      '</div>' +
      '<button class="btn primary mt" data-act="next">' + A('تمام، اللي بعده', 'Got it, next') + '</button>' +
      '</div>';
    view.innerHTML = h;
    setTab('learn');
    if (p) markSeen(p);
    S.cur = { id: it.id };
    save();
  }

  function vLessonEnd() {
    var u = lesson.unit;
    var t0 = todayNum();
    /* how many of this unit's phrases he met for the first time today */
    var fresh = u.items.filter(function (it) { var r = S.p[it.id]; return r && r.l === t0 && r.s === 1; }).length;
    var done = u.items.filter(function (it) { return started(it.id); }).length;
    var h = '<div class="stage center">' +
      '<div class="big-emoji">' + svg('check') + '</div>' +
      '<h1 class="title">' + A('خلصت «' + esc(titleOf(u)) + '»', 'You finished ' + esc(titleOf(u))) + '</h1>' +
      '<p class="sub">' + A('بدأت تعلم ' + jumal(fresh) + ' جديدة في الوحدة دي، وأول مراجعة لها بكرة.',
        'You started ' + pl(fresh, 'new phrase', 'new phrases') + ' in this unit. Their first review is tomorrow.') + '</p>' +
      '<p class="note">' + A(done + ' من ' + jumalAr(u.items.length) + ' في الوحدة بقت في قائمة المراجعة. الاختبار والكتابة تدريب، مش مراجعة.',
        done + ' of ' + pl(u.items.length, 'phrase', 'phrases') + ' in this unit are in your review list now. The quiz and the writing exercise are practice, not review.') + '</p>' +
      '<button class="btn primary" data-act="quiz">' + A('اختبار سريع (5 أسئلة)', 'Quick quiz (5 questions)') + '</button>' +
      '<button class="btn ghost" data-act="write">' + A('تمرين كتابة (5 جمل)', 'Writing exercise (5 phrases)') + '</button>' +
      '<button class="btn ghost" data-act="back-units">' + t('backUnits') + '</button>' +
      '</div>';
    view.innerHTML = h;
    setTab('learn');
  }

  /* ----- review (spaced repetition) ----- */
  var queue = null, curReview = null, revealed = false, retry = {};
  var BATCH = 20, batchLen = 0, sessionDue = 0;

  /* 3-10 takes the plural in Arabic, everything else the singular */
  function jumalAr(n) { return n + ((n >= 3 && n <= 10) ? ' جمل' : ' جملة'); }
  function jumal(n) { return LANG === 'en' ? pl(n, 'phrase', 'phrases') : jumalAr(n); }
  function daysAr(n) {
    if (n <= 0) return 'النهاردة';
    if (n === 1) return 'بعد يوم';
    if (n === 2) return 'بعد يومين';
    if (n <= 10) return 'بعد ' + n + ' أيام';
    return 'بعد ' + n + ' يوم';
  }
  /* the English half of the line; the Arabic one is daysAr above */
  function daysIn(n) { return n <= 0 ? 'today' : (n === 1 ? 'tomorrow' : 'in ' + n + ' days'); }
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
      if (learnedCount() === 0) sub = A('لسه ما اتعلمتش جمل. ابدأ درس جديد، وأول ما تخلص أول وحدة الجمل هتبدأ ترجعلك للمراجعة.',
        'No phrases learned yet. Start a new lesson: once you finish the first unit, phrases start coming back for review.');
      else if (nd === null) sub = A('مفيش جمل مستنية دلوقتي. خليك مكمل دروس وهتلاقي حاجة تراجعها.',
        'Nothing is waiting right now. Keep going with lessons and something will come up to review.');
      else sub = A('مفيش جمل مستنية النهاردة. أقرب جملة هترجعلك ' + daysAr(nd) + '.',
        'Nothing is waiting today. The next phrase comes back ' + daysIn(nd) + '.');
      view.innerHTML = '<div class="stage center">' +
        '<div class="big-emoji">' + svg('check') + '</div>' +
        '<h1 class="title">' + A('مفيش مراجعة مستنية', 'Nothing to review') + '</h1>' +
        '<p class="sub">' + sub + '</p>' +
        '<button class="btn primary" data-act="free">' + t('freeReview') + '</button>' +
        '<button class="btn ghost" data-act="go-learn">' + t('learnNew') + '</button>' +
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
    var line = A('مستني النهاردة ' + jumalAr(sessionDue) + (over ? ' · منهم ' + over + ' متأخرة' : ''),
      'Waiting today: ' + pl(sessionDue, 'phrase', 'phrases') + (over ? ' · ' + over + ' overdue' : ''));
    var h = '<div class="stage">' +
      '<div class="prog">' + dots + '</div>' +
      '<div class="due-line">' + line + '</div>' +
      '<div class="phrase">' +
      langBadge(p.lang, A('فاضل ' + queue.length, queue.length + ' left')) +
      '<div class="target' + long + '">' + esc(p.t) + '</div>' +
      audioRow(p) +
      '<div class="reveal' + (revealed ? '' : ' off') + '" id="reveal">' +
      '<div class="meaning">' + esc(glossOf(p)) + '</div>' +
      (noteOf(p) ? '<div class="gnote">' + esc(noteOf(p)) + '</div>' : '') +
      pronHTML(pronOf(p)) +
      '</div>' +
      '</div>' +
      (revealed
        ? '<div class="row mt"><button class="btn hard" data-act="hard">' + t('hard') + '</button><button class="btn good" data-act="good">' + t('knew') + '</button></div>'
        : '<button class="btn primary mt" data-act="reveal">' + A('ورّيني المعنى', 'Show me the meaning') + '</button>') +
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
        '<h1 class="title">' + A('خلصت الـ' + batchLen + ' دول', 'You finished those ' + batchLen) + '</h1>' +
        '<p class="sub">' + A('فاضل ' + jumalAr(left) + ' مستنية النهاردة، منهم اللي لسه متأخرة من أيام فاتت.',
          pl(left, 'phrase', 'phrases') + ' still waiting today, some of them overdue from earlier days.') + '</p>' +
        '<button class="btn primary" data-act="more-review">' + A('كمّل (' + left + ')', 'Keep going (' + left + ')') + '</button>' +
        '<button class="btn ghost" data-act="go-home">' + A('بس كده النهاردة', "That's enough for today") + '</button>' +
        '</div>';
      setTab('review'); return;
    }
    var nd = nextDueIn();
    view.innerHTML = '<div class="stage center">' +
      '<div class="big-emoji">' + svg('check') + '</div>' +
      '<h1 class="title">' + A('خلصت مراجعة النهاردة', "Today's review is done") + '</h1>' +
      '<p class="sub">' + A('مفيش جمل مستنية تاني النهاردة.' + (nd === null ? '' : ' أقرب جملة هترجعلك ' + daysAr(nd) + '.'),
        'Nothing else is waiting today.' + (nd === null ? '' : ' The next phrase comes back ' + daysIn(nd) + '.')) + '</p>' +
      '<button class="btn ghost" data-act="free">' + t('freeReview') + '</button>' +
      '<button class="btn ghost" data-act="go-home">' + A('رجوع للرئيسية', 'Back to home') + '</button>' +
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
      /* the four choices are drawn in the language on screen, the same gloss
         the card shows */
      var right = glossOf(it);
      var others = shuffle(ALL.filter(function (p) {
        return p.lang === f.lang && p.id !== it.id && glossOf(p) !== right;
      }).slice());
      var used = {}; used[right] = 1;
      var picks = [];
      for (var k = 0; k < others.length && picks.length < 3; k++) {
        var g = glossOf(others[k]);
        if (!used[g]) { used[g] = 1; picks.push(g); }
      }
      var opts = shuffle([right].concat(picks));
      return { id: it.id, prompt: it.t, a: it.a, opts: opts, right: opts.indexOf(right), picked: -1 };
    });
    quiz = { lang: f.lang, unit: f.unit, qs: qs, i: 0, score: 0 };
  }

  function vQuiz(unitId) {
    if (!quiz || quiz.unit.id !== unitId) startQuiz(unitId);
    if (quiz.i >= quiz.qs.length) {
      view.innerHTML = '<div class="stage center">' +
        '<div class="score">' + quiz.score + '<span>/' + quiz.qs.length + '</span></div>' +
        '<h1 class="title">' + (quiz.score === quiz.qs.length ? A('كلها صح', 'All correct') : A('شغل كويس', 'Good work')) + '</h1>' +
        '<p class="sub">' + A('ده تدريب، مش مراجعة: مواعيد المراجعة زي ما هي.', 'This is practice, not review: your review dates stay as they are.') + '</p>' +
        '<button class="btn primary" data-act="back-units">' + t('backUnits') + '</button>' +
        '<button class="btn ghost" data-act="retry-quiz">' + t('tryAgain') + '</button>' +
        '</div>';
      setTab('learn');
      return;
    }
    var q = quiz.qs[quiz.i];
    var long = q.prompt.length > 16 ? ' long' : '';
    var h = '<div class="stage">' +
      '<div class="prog">' + quiz.qs.map(function (_, i) { return '<i class="' + (i <= quiz.i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="phrase" style="padding-bottom:6px">' +
      langBadge(quiz.lang, A('يعني إيه؟', 'What does it mean?')) +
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
      (q.picked >= 0 ? '<button class="btn primary mt" data-act="qnext">' + t('next') + '</button>' : '') +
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
  /* true when the answer is right word for word except that an n stands where a ñ belongs */
  function ennieHit(typed, right) {
    var u = wordsOf(typed), r = wordsOf(right);
    if (u.length !== r.length) return false;
    var hit = false;
    for (var i = 0; i < r.length; i++) {
      var a = looseOf(u[i]), b = looseOf(r[i]);
      if (a === b) continue;
      if (foldN(u[i]) === foldN(r[i])) { hit = true; continue; }
      return false;
    }
    return hit;
  }
  function checkWrite(typed, right) {
    if (keyOf(typed) === keyOf(right)) return { kind: 'exact', typed: typed };
    if (looseOf(typed) === looseOf(right)) return { kind: 'accent', typed: typed };
    /* n for ñ is a different letter, not a missing accent: always wrong, and it stays
       wrong when the rest of the answer is close too */
    if (foldN(typed) === foldN(right)) return { kind: 'ennie', typed: typed };
    if (ennieHit(typed, right)) return { kind: 'ennie', typed: typed, diff: wordDiff(typed, right) };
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
          /* an n where a ñ belongs is not a typo, so it never makes an answer close */
          if (foldN(a) === foldN(b)) return;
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
    var ok = A('صح', 'Correct');
    var wrote = A('انت كتبت: ', 'You wrote: ');
    var notRight = A('مش صح', 'Not right');
    if (res.kind === 'exact') return '<div class="write-fb ok"><b>' + ok + '</b>' + A('الجملة مظبوطة.', 'The phrase is exact.') + '</div>';
    if (res.kind === 'accent') return '<div class="write-fb ok"><b>' + ok + '</b>' +
      A('إجابتك صح. بس شكل الحروف (الأكسنت) مش مظبوط، والصح: ', 'Your answer is right, only the accents are off. The correct spelling: ') +
      '<span class="correct-line">' + esc(it.t) + '</span></div>';
    if (res.kind === 'ennie') {
      var de = wordDiff(res.typed, it.t);
      var markedE = de.words.map(function (w, i) { return de.mark[i] ? esc(w) : '<mark>' + esc(w) + '</mark>'; }).join(' ');
      return '<div class="write-fb bad"><b>' + notRight + '</b>' +
        A('ñ حرف تاني مش n، وبيغير معنى الكلمة.', 'ñ is a different letter from n, and it changes the meaning of the word.') +
        '<span class="correct-line">' + markedE + '</span>' +
        '<span class="you-wrote">' + wrote + esc(res.typed || '—') + '</span></div>';
    }
    var d = res.diff;
    var marked = d.words.map(function (w, i) { return d.mark[i] ? esc(w) : '<mark>' + esc(w) + '</mark>'; }).join(' ');
    var near = res.kind === 'near';
    return '<div class="write-fb ' + (near ? 'near' : 'bad') + '">' +
      '<b>' + (near ? A('قريب', 'Close') : notRight) + '</b>' +
      (near ? A('اللي بالأحمر هو اللي اختلف.', 'The red part is what differs.') : A('دي الجملة الصح.', 'This is the correct phrase.')) +
      '<span class="correct-line">' + marked + '</span>' +
      '<span class="you-wrote">' + wrote + esc(res.typed || '—') + '</span></div>';
  }

  /* what the hint shows: the pronunciation guide in Arabic, the first word in English,
     where the Arabic-script guide is not on screen at all */
  function writeHint(it, open) {
    return A(open ? it.pr : 'لو النطق وقف قدامك، دوس «تلميح»',
      open ? 'Starts with: ' + wordsOf(it.t)[0] : 'Stuck? Tap Hint.');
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
      langBadge(write.lang, A('اكتب الجملة', 'Write the phrase')) +
      '<div class="meaning w-meaning">' + esc(glossOf(it)) + '</div>' +
      pronHTML(writeHint(it, write.hint)) +
      audioRow(it) +
      '</div>' +
      '<input class="write-in" id="wIn" type="text" dir="ltr" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="' + A('اكتب الجملة هنا', 'Type the phrase here') + '" value="' + esc(write.res ? write.res.typed : (write.typed || '')) + '"' + (write.res ? ' disabled' : '') + '>' +
      feedbackHTML(write.res, it) +
      (write.res
        ? '<button class="btn primary mt" data-act="w-next">' + t('next') + '</button>'
        : '<div class="row mt"><button class="btn ghost" data-act="w-hint">' + A('تلميح', 'Hint') + '</button><button class="btn primary" data-act="w-check">' + A('صحّح', 'Check') + '</button></div>') +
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
      '<h1 class="title">' + A('خلصت التمرين', 'Exercise finished') + '</h1>' +
      '<p class="sub">' + A('كتبت ' + r + ' من ' + n + ' صح. ده تدريب، مش مراجعة: مواعيد المراجعة زي ما هي.',
        'You got ' + r + ' of ' + n + ' right. This is practice, not review: your review dates stay as they are.') + '</p>' +
      '<button class="btn primary" data-act="w-again">' + t('tryAgain') + '</button>' +
      '<button class="btn ghost" data-act="back-units">' + t('backUnits') + '</button>' +
      '</div>';
    view.innerHTML = h;
    setTab('learn');
  }

  /* ----- five-minute daily challenge: five phrases, one screen ----- */
  var chal = null;

  /* five phrases he has actually started, drawn from the course plus whatever library
     phrases he added. Never from the whole library, and it never touches the ladder. */
  function buildChal() {
    var pool = learnList().filter(function (p) { return started(p.id); });
    pool.sort(function (a, b) { return (S.p[a.id].d || 0) - (S.p[b.id].d || 0); });
    return { items: interleave(pool).slice(0, 5).map(function (p) { return { id: p.id, ans: 0 }; }) };
  }
  function chalAnswered() { return chal ? chal.items.filter(function (x) { return x.ans !== 0; }).length : 0; }
  function chalRight() { return chal ? chal.items.filter(function (x) { return x.ans === 1; }).length : 0; }
  /* practice, so the honest thing to say is that the review dates did not move */
  function chalSummary(r, n) {
    if (r === n) return A('كلهم صح. ده تدريب، فمواعيد المراجعة زي ما هي.',
      'All correct. This is practice, so your review dates stay as they are.');
    if (r === 0) return A('ولا واحدة. ده تدريب، فمواعيد المراجعة زي ما هي. جربهم تاني في المراجعة.',
      'None of them. This is practice, so your review dates stay as they are. Try them again in review.');
    if (n - r === 1) return A('واحدة مش عارفها. ده تدريب، فمواعيد المراجعة زي ما هي.',
      'One you did not know. This is practice, so your review dates stay as they are.');
    return A('الـ' + (n - r) + ' اللي مش عارفهم. ده تدريب، فمواعيد المراجعة زي ما هي.',
      'The ' + (n - r) + ' you did not know. This is practice, so your review dates stay as they are.');
  }

  function vDaily() {
    if (learnedCount() === 0) {
      view.innerHTML = '<div class="stage center">' +
        '<div class="big-emoji">' + svg('book') + '</div>' +
        '<h1 class="title">' + A('لسه ما اتعلمتش جمل', 'No phrases learned yet') + '</h1>' +
        '<p class="sub">' + A('التحدي بيجيب خمس جمل من اللي اتعلمتهم. ابدأ درس الأول وارجعله.',
          'The challenge picks five phrases you have learned. Start a lesson first and come back.') + '</p>' +
        '<button class="btn primary" data-act="go-learn">' + t('learnNew') + '</button>' +
        '</div>';
      setTab('home'); return;
    }
    if (!chal) chal = buildChal();
    var total = chal.items.length, answered = chalAnswered(), right = chalRight();
    var h = '<h1 class="title">' + t('challenge') + '</h1>' +
      '<p class="sub">' + A(total + ' جمل من اللي اتعلمتهم. اسمع الجملة وقول معناها لنفسك، وبعدين دوس.',
        total + ' phrases you have learned. Listen to each one, say the meaning to yourself, then tap.') + '</p>';
    if (answered === total) {
      h += '<div class="card flat ch-done-card"><b>' + A('عرفت ' + right + ' من ' + total, 'You knew ' + right + ' of ' + total) + '</b>' +
        '<p>' + chalSummary(right, total) + '</p>' +
        '<button class="btn primary mt" data-act="ch-done">' + t('done') + '</button>' +
        '<button class="btn ghost" data-act="ch-again">' + t('tryAgain') + '</button></div>';
    }
    chal.items.forEach(function (row) {
      var p = BY_ID[row.id];
      if (!p) return;
      h += '<div class="ch-row">' +
        '<div class="ch-t">' + esc(p.t) + '</div>' +
        '<div class="ch-line">' +
        codeBadge(p.lang) +
        audioRow(p, true) +
        '</div>' +
        (row.ans === 0
          ? '<div class="ch-acts"><button class="btn hard" data-act="ch-hard" data-id="' + esc(p.id) + '">' + t('hard') + '</button><button class="btn good" data-act="ch-good" data-id="' + esc(p.id) + '">' + t('knew') + '</button></div>'
          : '<div class="ch-state">' + (row.ans === 1 ? '✓ ' + t('knew') : '✗ ' + t('hard')) + ' · ' + esc(glossOf(p)) + '</div>') +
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
    var h = '<h1 class="title">' + t('library') + '</h1>' +
      '<p class="sub">' + A(lib.length + ' جملة زيادة بتسجيلات بشرية. مش جزء من المنهج، فمش بتتحسب في تقدمك ولا في المراجعة، إلا اللي تضيفه بنفسك.',
        pl(lib.length, 'extra phrase', 'extra phrases') + ' with human recordings. They are not part of the course, so they do not count toward your progress or your review unless you add them yourself.') + '</p>' +
      (added ? '<p class="note">' + A('ضفت ' + added + ' جملة من المكتبة للتعلّم.',
        'You added ' + pl(added, 'phrase', 'phrases') + ' from the library to your learning.') + '</p>' : '');
    LANGS.forEach(function (lang) {
      var rows = lib.filter(function (p) { return p.lang === lang; });
      if (!rows.length) return;
      h += '<div class="sec-h">' + esc(langNameT(lang)) + ' · ' + A(rows.length + ' جملة', pl(rows.length, 'phrase', 'phrases')) + '</div>';
      rows.forEach(function (p) {
        var on = !!(S.lib && S.lib[p.id]);
        h += '<div class="lib-row">' +
          '<a class="lib-t lib-open" href="#card/' + esc(p.id) + '">' + esc(p.t) + '</a>' +
          '<div class="note">' + esc(glossOf(p)) + '</div>' +
          '<div class="lib-act">' +
          audioRow(p, true) +
          (on
            ? '<span class="lib-on">' + A('في التعلّم ✓ ', 'In your learning ✓ ') + '<button class="lib-off" data-act="lib-del" data-id="' + esc(p.id) + '">' + A('شيله', 'Remove') + '</button></span>'
            : '<button class="btn small" data-act="lib-add" data-id="' + esc(p.id) + '">' + A('ضيفه للتعلّم', 'Add to learning') + '</button>') +
          '</div></div>';
      });
    });
    h += '<button class="btn ghost mt" data-act="sources">' + A('رجوع للمصادر', 'Back to sources') + '</button>';
    view.innerHTML = h;
    setTab('me');
  }

  /* one phrase on its own: the first time a library phrase is shown, this is where it
     starts, and only now does it get a record on the ladder */
  function vCard(id) {
    var p = BY_ID[id];
    if (!p) { navigate('#library'); return; }
    var inLib = !!p.lib;
    var h = '<div class="stage">' +
      '<div class="phrase">' +
      langBadge(p.lang, inLib ? A('من المكتبة', 'from the library') : A('من المنهج', 'from the course')) +
      '<div class="target' + (p.t.length > 16 ? ' long' : '') + '">' + esc(p.t) + '</div>' +
      audioRow(p) +
      '<div class="meaning">' + esc(glossOf(p)) + '</div>' +
      (noteOf(p) ? '<div class="gnote">' + esc(noteOf(p)) + '</div>' : '') +
      (pronOf(p) ? '<div class="pron">' + esc(pronOf(p)) + '</div>' : '') +
      '<div class="audio-tag">' + audioTag(p) + '</div>' +
      '</div>' +
      (inLib && !(S.lib && S.lib[p.id])
        ? '<button class="btn primary mt" data-act="lib-add" data-id="' + esc(p.id) + '">' + A('ضيفه للتعلّم', 'Add to learning') + '</button>'
        : '<button class="btn primary mt" data-act="back">' + A('تمام', 'Done') + '</button>') +
      '</div>';
    view.innerHTML = h;
    setTab(inLib ? 'me' : 'learn');
    markSeen(p);
  }

  /* ----- progress ----- */
  function vMe() {
    var startedN = learnedCount();
    var learnedToday = (S.daily.n.so || 0) + (S.daily.n.es || 0);
    var mastered = masteredCount();
    var due = dueList().length;
    var courseN = ALL.length - libList().length;
    var libN = libList().length;
    var libAdded = libList().filter(function (p) { return S.lib && S.lib[p.id]; }).length;
    var sub = storageOk
      ? A('كل حاجة محفوظة على تليفونك، حتى لو قفلت التطبيق.', 'Everything is saved on your phone, even if you close the app.')
      : A('المتصفح رافض يخزّن التقدم (مساحة مقفولة أو الذاكرة مليانة). التطبيق شغّال، بس اللي هتعمله هيضيع لو قفلته.',
        'The browser is refusing to store your progress (storage locked or memory full). The app works, but what you do will be lost if you close it.');
    var h = '<h1 class="title">' + t('progress') + '</h1><p class="sub">' + sub + '</p>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + startedN + '</b><span>' + A('بدأت تعلمها', 'Started') + '</span></div>' +
      '<div class="stat"><b>' + mastered + '</b><span>' + A('متقنة', 'Mastered') + '</span></div>' +
      '<div class="stat"><b>' + due + '</b><span>' + A('مستنية المراجعة', 'Waiting for review') + '</span></div>' +
      '<div class="stat"><b>' + (S.streak.n || 0) + '</b><span>' + A('يوم ورا يوم', 'Day streak') + '</span></div>' +
      '</div>' +
      '<p class="note stat-note">' + A('«بدأت تعلمها» يعني الجملة ظهرتلك مرة. «متقنة» يعني عدّت مراجعة الـ30 يوم وإجابتها صح. المراجعة المستنية بتتحسب لوحدها.',
        '"Started" means the phrase has been shown to you once. "Mastered" means it passed the 30-day review and you answered correctly. Waiting for review is counted on its own.') + '</p>' +
      '<p class="note stat-note">' + A('بدأت النهاردة ' + jumal(learnedToday) + '.', 'Started today: ' + pl(learnedToday, 'phrase', 'phrases') + '.') + '</p>';

    LANGS.forEach(function (lang) {
      var seen = langSeen(lang), tot = langTotal(lang);
      h += '<div class="card flat"><div class="lc-top" style="margin-bottom:10px">' +
        '<b>' + esc(langNameT(lang)) + '</b><span class="note">' + pct(seen, tot) + '% · ' + seen + '/' + tot + '</span></div>' +
        '<div class="bar ' + lang + '" style="margin-top:0"><i style="width:' + pct(seen, tot) + '%"></i></div></div>';
    });

    h += '<div class="card flat"><div class="lc-top" style="margin-bottom:6px"><b>' + A('المحتوى', 'Content') + '</b><span class="note">' + A((courseN + libN) + ' جملة', pl(courseN + libN, 'phrase', 'phrases')) + '</span></div>' +
      '<p class="note">' + A('المنهج ' + courseN + ' جملة · المكتبة ' + libN + ' جملة' + (libAdded ? '، منها ' + libAdded + ' ضفتها للتعلّم' : '') + '.',
        'Course: ' + courseN + ' · Library: ' + libN + (libAdded ? ', of which you added ' + libAdded + ' to your learning' : '') + '.') + '</p>' +
      '<button class="btn ghost small mt" data-act="library">' + t('library') + '</button></div>';

    h += '<div class="card flat"><h2>' + A('الصوت من غير نت', 'Audio offline') + '</h2>' +
      '<p>' + A('أي جملة بتسمعها بتتخزن على تليفونك لوحدها. وتقدر تنزّل الباقي مرة واحدة عشان كله يشتغل من غير نت.',
        'Every phrase you listen to is saved on your phone by itself. You can also download the rest in one go so it all works without a connection.') + '</p>' +
      '<button class="btn mt" id="dlAudio" data-act="dl-audio">' + dlLabel(audioTotal()) + '</button>' +
      '<div class="note mt" id="dlNote">' + A('بنجهّز العدد…', 'Counting what is saved…') + '</div>' +
      '</div>';

    h += appSectionHTML();

    h += '<div class="card flat"><h2>' + A('المصادر', 'Sources') + '</h2>' +
      '<p>' + A('الصوت البشري من Lingua Libre على Wikimedia Commons (CC0 و CC BY و CC BY-SA). الصوت المولّد جاي من نسخة كلّمني، متولّد بـ Microsoft Edge TTS. النصوص من نسخة كلّمني.',
        'The human audio comes from Lingua Libre on Wikimedia Commons (CC0, CC BY and CC BY-SA). The generated audio comes from the Kallimni edition, made with Microsoft Edge TTS. The texts come from the Kallimni edition.') + '</p>' +
      '<button class="btn ghost small mt" data-act="sources">' + A('التفاصيل كاملة', 'Full details') + '</button></div>';

    if (!storageOk) {
      h += '<div class="card flat warn"><b>' + A('التقدم مش بيتحفظ على الجهاز ده', 'Progress is not saved on this device') + '</b>' +
        '<p>' + A('المتصفح بيرفض التخزين، أو الذاكرة مليانة. كل حاجة تانية شغالة، بس التقدم هيضيع أول ما تقفل التطبيق. جرّب تفتح الموقع من غير وضع التصفح المتخفي، أو فضّي مساحة على التليفون.',
          'The browser is refusing storage, or memory is full. Everything else works, but your progress will be lost as soon as you close the app. Try opening the site outside private browsing, or free up space on your phone.') + '</p></div>';
    }
    h += '<button class="btn ghost" data-act="reset">' + A('امسح التقدم وابدأ من الأول', 'Erase progress and start over') + '</button>';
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
    var h = '<h1 class="title">' + A('المصادر والتراخيص', 'Sources and licences') + '</h1>' +
      '<div class="card flat"><h2>' + t('library') + '</h2>' +
      '<p>' + A(libList().length + ' جملة بشرية زيادة، مش جزء من المنهج. اسمعها براحتك، وضيف اللي يعجبك للتعلّم فيدخل المراجعة.',
        libList().length + ' extra phrases with human recordings, not part of the course. Listen to them freely, and add any you like to your learning and they join the review.') + '</p>' +
      '<button class="btn ghost small mt" data-act="library">' + A('افتح المكتبة (' + libList().length + ')', 'Open the library (' + libList().length + ')') + '</button></div>' +
      '<div class="card flat src">' +
      '<h3>' + A('تسجيلات بشرية', 'Human recordings') + '</h3>' +
      '<p>' + A('من مشروع Lingua Libre على Wikimedia Commons: 100 ملف، ملف لكل جملة. منها 52 ملف CC0 (ملكية عامة)، و46 ملف CC BY-SA 4.0، و2 ملف CC BY 4.0. الـ48 دول لازم يتذكر صاحب التسجيل وترخيصه، والأسماء وعناوين الملفات كلها تحت.',
        'From the Lingua Libre project on Wikimedia Commons: 100 files, one per phrase. 52 of them are CC0 (public domain), 46 are CC BY-SA 4.0, and 2 are CC BY 4.0. Those 48 require the recordist and licence to be credited, and the names and file titles are all below.') + '</p>' +
      '<p class="note">' + A('التسجيلات دي كلمة كلمة في الغالب، فبعض الجمل الطويلة بيشتغل معاها تسجيل الكلمة الأساسية بس، ومكتوب جنبها «تسجيل بشري للكلمة». التسجيلات المحوّلة mp3 بتفضل تحت نفس ترخيص الأصل، والملفات اللي ترخيصها CC BY-SA 4.0 بتفضل CC BY-SA 4.0.',
        'These recordings are mostly word by word, so for some long phrases only the key word has a recording, marked «human recording of the word». Recordings converted to mp3 stay under the same licence as the original, and files under CC BY-SA 4.0 stay CC BY-SA 4.0.') + '</p>' +
      '<details class="credits" open><summary>' + A('أصحاب التسجيلات اللي لازم يتذكروا (' + BY_COUNT + ')', 'Recordists who must be credited (' + BY_COUNT + ')') + '</summary><ul>' +
      creditsHTML(false) +
      '</ul></details>' +
      '<details class="credits"><summary>' + A('تسجيلات CC0 — ملكية عامة (' + CC0_COUNT + ')', 'CC0 recordings, public domain (' + CC0_COUNT + ')') + '</summary><ul>' +
      creditsHTML(true) +
      '</ul></details>' +
      '<h3>' + A('صوت مولّد', 'Generated audio') + '</h3>' +
      '<p>' + A('435 ملف مستخدم، ملف لكل جملة، من نسخة كلّمني (اللي بناها Freebuff). الأصوات دي مولّدة آليًا بـ Microsoft Edge TTS، مش تسجيلات لمتحدثين حقيقيين. التسجيلات البشرية في التطبيق هي الـ100 اللي مذكورة فوق.',
        '435 files in use, one per phrase, from the Kallimni edition (built by Freebuff). These voices are generated by Microsoft Edge TTS, not recordings of real speakers. The human recordings in the app are the 100 listed above.') + '</p>' +
      '<h3>' + A('النصوص', 'The texts') + '</h3>' +
      '<p>' + A('الجمل والترجمة العربية من نسخة كلّمني. شرح النطق في أول كل وحدة من نسخة Muse. النص الصومالي لسه ما راجعهوش ناطق أصلي.',
        'The phrases and the Arabic glosses come from the Kallimni edition. The pronunciation notes at the start of each unit come from the Muse edition. The Somali text has not been checked by a native speaker yet.') + '</p>' +
      '<h3>' + A('الشرح', 'The explanations') + '</h3>' +
      '<p>' + A('الترجمة والنطق التقريبي بالحروف العربية مكتوبين باللهجة المصرية.',
        'The Arabic glosses and the Arabic-script pronunciation guides are written in Egyptian Arabic.') + '</p>' +
      '</div>' +
      '<button class="btn ghost" data-act="back">' + A('رجوع', 'Back') + '</button>';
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
    if (name === 'review') return vReview();
    if (name === 'me') return vMe();
    if (name === 'sources') return vSources();
    if (name === 'library') return vLibrary();
    if (name === 'card') return vCard(arg);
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

    if (act === 'lang') {
      var want = el.getAttribute('data-lang');
      if (want !== LANG) { setLang(want); }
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
      /* practice: the score is for him, the ladder waits for the scheduled review */
      if (q.picked === q.right) quiz.score++;
      vQuiz(quiz.unit.id);
      return;
    }
    if (act === 'qnext') { quiz.i++; vQuiz(quiz.unit.id); return; }

    if (act === 'write') { var wid = lesson.unit.id; navigate('#write/' + wid); return; }
    if (act === 'w-check') {
      var winp = document.getElementById('wIn');
      if (!winp) return;
      write.typed = winp.value;
      if (!String(winp.value).trim()) { toast(A('اكتب الجملة الأول', 'Write the phrase first')); return; }
      var wit = write.items[write.i];
      var wres = checkWrite(winp.value, wit.t);
      write.res = wres;
      var wok = (wres.kind === 'exact' || wres.kind === 'accent');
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
      /* the list only: it starts on the ladder the first time he opens it */
      save();
      toast(A('بقى في التعلّم. افتحه عشان تبدأ.', 'Added to your learning. Open it to start.'));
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
      setAppMsg(A('بنجهّز التثبيت…', 'Getting the install ready…'));
      ev.prompt();
      ev.userChoice.then(function (res) {
        installEvt = null;
        if (res && res.outcome === 'accepted') { setAppMsg(''); showInstalledCard(); }
        else setAppMsg(A('التثبيت ما اتعملش. تقدر تجربه تاني من قايمة المتصفح.', 'The install did not go through. You can try again from the browser menu.'));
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
    if (act === 'upd-apply') { applyUpdate(); return; }
    if (act === 'upd-hide') {
      try { localStorage.setItem(UPD_KEY, updShown || 'waiting'); } catch (e) {}
      hideUpdBar();
      return;
    }
    if (act === 'check-update') { checkUpdate(); return; }
    if (act === 'share') { shareApp(); return; }
    if (act === 'reset') {
      if (confirm(A('متأكد؟ هتمسح كل التقدم والمراجعة.', 'Are you sure? This erases all your progress and review.'))) {
        localStorage.removeItem(KEY); localStorage.removeItem('lisan.audio');
        S = load(); queue = null; curReview = null; lesson = null; quiz = null; write = null; chal = null;
        toast(A('مسحنا كل حاجة', 'Everything is erased')); route();
      }
      return;
    }
    if (act === 'back') { goBack(); return; }
  });

  /* ---------------- offline audio ---------------- */
  function audioTotal() { return ALL.filter(function (p) { return p.a; }).length; }
  /* the download button, drawn once and re-labelled as files arrive */
  function dlLabel(n) { return A('حمّل باقي الأصوات (' + n + ')', 'Download the rest of the audio (' + n + ')'); }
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
        if (note) note.textContent = A('المتصفح مش بيقولنا عدد الملفات المتخزنة، بس اللي بتسمعه بيتخزن.',
          'The browser will not tell us how many files are stored, but whatever you listen to is saved.');
        return;
      }
      if (note) note.textContent = A('متخزن على الجهاز: ' + n + ' من ' + total, 'Saved on this device: ' + n + ' of ' + total);
      if (btn) btn.textContent = (n >= total) ? t('allAudio') : dlLabel(total - n);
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
        btn.textContent = (failed === 0) ? t('allAudio') : A('كمّل التنزيل (' + failed + ' فاضل)', 'Continue the download (' + failed + ' left)');
      }
      if (failed) toast(A('اتحمّل ' + done + ' من ' + total + '، و' + failed + ' فشلوا. جرّب تاني.',
        'Downloaded ' + done + ' of ' + total + ', and ' + failed + ' failed. Try again.'));
      else toast(A('كل الأصوات بقت على تليفونك', 'All the audio is on your phone now'));
      refreshAudioNote();
    }
    function tick() {
      if (note) note.textContent = A('اتحمّل ' + done + ' من ' + total + (failed ? ' · فشل ' + failed : ''),
        'Downloaded ' + done + ' of ' + total + (failed ? ' · ' + failed + ' failed' : ''));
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
          if (note) note.textContent = A('اتحمّل ' + done + ' من ' + total + (failed ? ' · فشل ' + failed : ''),
            'Downloaded ' + done + ' of ' + total + (failed ? ' · ' + failed + ' failed' : ''));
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
    /* ready, not getRegistration: on a first visit the registration is created by
       the inline script on load, so looking too early would find nothing. Listen
       before asking, so a worker that installs immediately is not missed. */
    navigator.serviceWorker.ready.then(function (reg) {
      watchUpdates(reg);
      setTimeout(function () {
        reg.update().catch(function () {}).then(function () { offerUpdate(reg.waiting); });
      }, 2500);
      /* a last safety net: a waiting worker is also caught here, so a bar is never
         missed because an event landed early. A property read every few seconds. */
      setInterval(function () {
        navigator.serviceWorker.getRegistration().then(function (r) {
          if (r && r.waiting) offerUpdate(r.waiting);
        }).catch(function () {});
      }, 4000);
    }).catch(function () {});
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
      appMsg = A('التطبيق اتحدّث لآخر نسخة', 'The app updated to the latest version') + CHECK;
    }
  } catch (e) {}
  mountUpdBar();
  applyDir();
  route();
})();
