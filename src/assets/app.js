/* NameSince shared browser code: share buttons, header search. No dependencies. */
(function () {
  'use strict';
  var SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  var CHECK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>';

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(new Error('copy failed')); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  function shareUrl(btn) {
    var u = btn.getAttribute('data-share-url') || location.pathname;
    try { return new URL(u, location.href).href; } catch (e) { return location.href; }
  }

  function flash(btn) {
    if (btn._t) clearTimeout(btn._t);
    if (!btn._html) btn._html = btn.innerHTML;
    btn.classList.add('copied');
    btn.innerHTML = CHECK_ICON + '<span>Copied</span>';
    btn._t = setTimeout(function () { btn.classList.remove('copied'); btn.innerHTML = btn._html; btn._t = null; }, 1800);
  }

  // Exposed so birthday.js / search.js can build buttons consistently.
  window.NS = window.NS || {};
  window.NS.shareButton = function (text, url, label) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'share-btn';
    b.setAttribute('data-share-text', text);
    if (url) b.setAttribute('data-share-url', url);
    b.innerHTML = SHARE_ICON + '<span>' + (label || 'Share') + '</span>';
    b.setAttribute('aria-label', 'Share: ' + text);
    return b;
  };

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.share-btn');
    if (!btn) return;
    e.preventDefault();
    var text = btn.getAttribute('data-share-text') || document.title;
    var url = shareUrl(btn);
    if (navigator.share) {
      navigator.share({ text: text, url: url }).catch(function () {});
      return;
    }
    copyText(text + ' ' + url).then(function () { flash(btn); }, function () { window.prompt('Copy this:', text + ' ' + url); });
  });

  // Fill empty share buttons written by page modules with the icon.
  function decorate() {
    var list = document.querySelectorAll('.share-btn');
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (!b.querySelector('svg')) b.innerHTML = SHARE_ICON + (b.textContent.trim() ? '<span>' + b.innerHTML + '</span>' : '<span>Share</span>');
    }
  }

  // Header search: empty submit does nothing; on the home page, hand off to the big search box.
  // Compact headers (phone, narrow desktop) show only a button that opens the field.
  function headerSearch() {
    var f = document.querySelector('.head-search');
    if (!f) return;
    var sbtn = document.querySelector('.head-sbtn');
    function compact() { return f.q.offsetWidth < 4 || getComputedStyle(f).display === 'none'; }
    function open() {
      f.classList.add('open');
      if (sbtn) sbtn.setAttribute('aria-expanded', 'true');
      f.q.focus();
    }
    function close() {
      f.classList.remove('open');
      if (sbtn) sbtn.setAttribute('aria-expanded', 'false');
    }
    f.addEventListener('submit', function (e) {
      var q = f.q.value.trim();
      if (!q) { e.preventDefault(); if (!f.classList.contains('open') && compact()) open(); else f.q.focus(); return; }
      f.q.value = q;
      var big = document.getElementById('q');
      if (big && window.NS.search) { e.preventDefault(); close(); big.value = q; window.NS.search(q); big.scrollIntoView({ block: 'center' }); }
    });
    if (sbtn) sbtn.addEventListener('click', function (e) {
      var big = document.getElementById('q');
      if (big) { e.preventDefault(); big.scrollIntoView({ block: 'center' }); big.focus({ preventScroll: true }); return; }
      e.preventDefault();
      if (f.classList.contains('open')) close(); else open();
    });
    f.addEventListener('keydown', function (e) { if (e.key === 'Escape' && f.classList.contains('open')) { close(); (sbtn && getComputedStyle(sbtn).display !== 'none' ? sbtn : f.querySelector('button')).focus(); } });
    document.addEventListener('click', function (e) {
      if (!f.classList.contains('open') || f.contains(e.target) || (sbtn && sbtn.contains(e.target))) return;
      if (!f.q.value.trim()) close();
    });
  }

  // Theme switch: <html data-theme> is set before paint by the head script; this keeps buttons, storage and theme-color in step.
  var THEME_COLOR = { colorful: '#7DA3E8', normal: '#F7F5F0' };
  function setTheme(t, store) {
    if (t !== 'colorful') t = 'normal';
    document.documentElement.setAttribute('data-theme', t);
    if (store) { try { localStorage.setItem('ns_theme', t); } catch (e) {} }
    var m = document.getElementById('ns-tc') || document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', THEME_COLOR[t]);
    var bs = document.querySelectorAll('[data-theme-set]');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', bs[i].getAttribute('data-theme-set') === t ? 'true' : 'false');
    try { document.dispatchEvent(new CustomEvent('ns-theme', { detail: { theme: t } })); } catch (e) {}
  }
  window.NS.setTheme = function (t) { setTheme(t, true); };
  window.NS.theme = function () { return document.documentElement.getAttribute('data-theme') === 'colorful' ? 'colorful' : 'normal'; };
  function themeSwitch() {
    setTheme(window.NS.theme(), false);
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-theme-set]');
      if (b) setTheme(b.getAttribute('data-theme-set'), true);
    });
    window.addEventListener('storage', function (e) { if (e.key === 'ns_theme') setTheme(e.newValue, false); });
  }

  function init() { decorate(); headerSearch(); themeSwitch(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
