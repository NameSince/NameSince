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

  // Phone menu: a side pull tab on the right edge (full while scrolling, faded when still) that opens a drawer.
  function sideMenu() {
    var tab = document.querySelector('.sidetab');
    var dw = document.getElementById('ns-drawer');
    if (!tab || !dw) return;
    var root = document.documentElement;
    var panel = dw.querySelector('.dw-panel');
    var idleT = null, touchT = null, hideT = null, lastFocus = null;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
    var wide = window.matchMedia && matchMedia('(min-width: 900px)');
    function wake(ms) {
      tab.classList.remove('st-idle');
      if (idleT) clearTimeout(idleT);
      idleT = setTimeout(function () { tab.classList.add('st-idle'); }, ms);
    }
    wake(2600);
    window.addEventListener('scroll', function () { if (!isOpen()) wake(1200); }, { passive: true });
    tab.addEventListener('touchstart', function () {
      tab.classList.add('st-touch');
      if (touchT) clearTimeout(touchT);
      touchT = setTimeout(function () { tab.classList.remove('st-touch'); }, 1200);
    }, { passive: true });
    function focusables() {
      return Array.prototype.filter.call(panel.querySelectorAll('a[href], button:not([disabled])'), function (el) { return el.offsetParent !== null; });
    }
    function isOpen() { return tab.getAttribute('aria-expanded') === 'true'; }
    function open() {
      if (isOpen()) return;
      lastFocus = document.activeElement;
      if (hideT) { clearTimeout(hideT); hideT = null; }
      dw.hidden = false;
      void dw.offsetWidth;
      dw.classList.add('open');
      root.classList.add('dw-lock');
      tab.setAttribute('aria-expanded', 'true');
      var first = panel.querySelector('.dw-link[aria-current="page"]') || panel.querySelector('.dw-link');
      (first || panel.querySelector('.dw-x')).focus({ preventScroll: true });
    }
    function close(back) {
      if (!isOpen()) return;
      dw.classList.remove('open');
      root.classList.remove('dw-lock');
      tab.setAttribute('aria-expanded', 'false');
      var quick = (reduce && reduce.matches);
      if (quick) dw.hidden = true; else hideT = setTimeout(function () { dw.hidden = true; hideT = null; }, 300);
      if (back !== false) (tab.offsetParent !== null ? tab : (lastFocus && lastFocus.focus ? lastFocus : tab)).focus({ preventScroll: true });
      wake(1200);
    }
    tab.addEventListener('click', function () { if (isOpen()) close(); else open(); });
    dw.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest && t.closest('[data-dw-close]')) { close(); return; }
      if (t.closest && t.closest('.dw-link')) close(false);
    });
    document.addEventListener('keydown', function (e) {
      if (!isOpen()) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = focusables();
      if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (!panel.contains(document.activeElement)) { e.preventDefault(); a.focus(); return; }
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    if (wide) {
      var onWide = function () { if (wide.matches) close(false); };
      if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
    }
  }

  // GA4 cookie notice (Consent Mode v2). Head sets the defaults; this stores the choice in localStorage.ns_consent.
  var EU_TZ = /^Europe\//;
  var EU_TZ_EXTRA = ['Atlantic/Canary', 'Atlantic/Madeira', 'Atlantic/Azores', 'Atlantic/Reykjavik'];
  function looksEu() {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    return EU_TZ.test(tz) || EU_TZ_EXTRA.indexOf(tz) !== -1;
  }
  function getConsent() { try { return localStorage.getItem('ns_consent'); } catch (e) { return null; } }
  function sendConsent(granted) {
    if (typeof window.gtag === 'function') window.gtag('consent', 'update', { analytics_storage: granted ? 'granted' : 'denied' });
  }
  var banner = null;
  function sizeBanner() {
    document.documentElement.style.setProperty('--cb-h', banner && !banner.hidden ? banner.offsetHeight + 'px' : '0px');
  }
  function hideBanner() {
    if (!banner) return;
    var hadFocus = banner.contains(document.activeElement);
    banner.hidden = true;
    sizeBanner();
    if (hadFocus) { var m = document.getElementById('main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); } }
  }
  function showBanner(focus) {
    if (!banner) {
      banner = document.createElement('div');
      banner.className = 'cookie-bar';
      banner.setAttribute('role', 'region');
      banner.setAttribute('aria-label', 'Cookie notice');
      banner.setAttribute('tabindex', '-1');
      banner.innerHTML = '<p class="cb-text">We use Google Analytics cookies to count visits. No ads, no personal info. Accept or decline. <a href="/privacy/">Privacy</a></p>' +
        '<div class="cb-btns"><button type="button" class="cb-btn" data-consent="granted">Accept</button><button type="button" class="cb-btn" data-consent="denied">Decline</button></div>';
      banner.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-consent]');
        if (!b) return;
        var v = b.getAttribute('data-consent');
        try { localStorage.setItem('ns_consent', v); } catch (err) {}
        sendConsent(v === 'granted');
        hideBanner();
      });
      document.body.appendChild(banner);
      window.addEventListener('resize', sizeBanner, { passive: true });
    }
    banner.hidden = false;
    sizeBanner();
    if (focus) banner.focus({ preventScroll: true });
  }
  function consent() {
    if (!getConsent() && looksEu()) showBanner(false);
    var reset = document.getElementById('ns-consent-reset');
    if (reset) reset.addEventListener('click', function () {
      try { localStorage.removeItem('ns_consent'); } catch (e) {}
      sendConsent(false);
      showBanner(true);
    });
  }

  function contactLinks() {
    document.querySelectorAll('a.ft-contact[data-u]').forEach(function (a) {
      function arm() { a.href = 'mai' + 'lto:' + a.getAttribute('data-u') + '@' + a.getAttribute('data-d') + '?subject=' + encodeURIComponent('Hello from NameSince'); }
      a.addEventListener('pointerdown', arm); a.addEventListener('focus', arm); a.addEventListener('click', arm);
    });
  }
  // Get app (PWA install). Chrome/Edge/Android: the browser's own prompt. iPhone/iPad and other browsers: a steps sheet.
  var installEvt = null;
  // An earlier install is remembered (ns_installed) so the button stays hidden in the browser tab too;
  // beforeinstallprompt firing again means the app was removed, so the button comes back.
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); installEvt = e;
    try { localStorage.removeItem('ns_installed'); } catch (err) {}
    if (!standalone()) document.documentElement.classList.remove('ns-app');
  });
  function standalone() {
    return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function markInstalled() {
    document.documentElement.classList.add('ns-app');
    try { localStorage.setItem('ns_installed', '1'); } catch (e) {}
  }
  function isIos() {
    var ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  var SHARE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M6 11H5v10h14V11h-1"/></svg>';
  var PLUS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>';
  var MENU_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/></svg>';
  function installApp() {
    var root = document.documentElement;
    var known = false;
    try { known = localStorage.getItem('ns_installed') === '1'; } catch (e) {}
    if (standalone() || (known && !installEvt)) root.classList.add('ns-app');
    var sheet = document.getElementById('ns-app-sheet');
    window.addEventListener('appinstalled', function () { installEvt = null; markInstalled(); if (sheet) closeSheet(false); });
    if (!sheet) return;
    var steps = sheet.querySelector('.as-steps');
    var opener = null;
    function triggers() { return document.querySelectorAll('[data-get-app]'); }
    function setExpanded(v) { var t = triggers(); for (var i = 0; i < t.length; i++) t[i].setAttribute('aria-expanded', v ? 'true' : 'false'); }
    function fill() {
      steps.innerHTML = isIos()
        ? '<li>' + SHARE_SVG + '<span>In Safari, tap the <strong>Share</strong> button (the square with an arrow).</span></li>' +
          '<li>' + PLUS_SVG + '<span>Scroll down and tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</span></li>'
        : '<li>' + MENU_SVG + '<span>Open your browser menu.</span></li>' +
          '<li>' + PLUS_SVG + '<span>Choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>. On a computer, you can also use the install icon in the address bar.</span></li>';
    }
    function openSheet(from) {
      opener = from;
      fill();
      sheet.hidden = false;
      setExpanded(true);
      sheet.querySelector('.as-x').focus({ preventScroll: true });
    }
    function closeSheet(back) {
      if (sheet.hidden) return;
      sheet.hidden = true;
      setExpanded(false);
      if (back === false) return;
      var shown = function (el) { return !!el && el.getClientRects().length > 0; };
      var to = shown(opener) ? opener : document.querySelector('.sidetab');
      if (shown(to)) to.focus({ preventScroll: true });
      opener = null;
    }
    document.addEventListener('click', function (e) {
      var t = e.target;
      var b = t.closest && t.closest('[data-get-app]');
      if (b) {
        e.preventDefault();
        if (!sheet.hidden) { closeSheet(); return; }
        if (installEvt) {
          var ev = installEvt;
          ev.prompt();
          ev.userChoice.then(function (r) { if (r && r.outcome === 'accepted') { installEvt = null; markInstalled(); } }, function () {});
          return;
        }
        openSheet(b);
        return;
      }
      if (t.closest && t.closest('[data-as-close]')) { closeSheet(); return; }
      if (!sheet.hidden && !sheet.contains(t)) closeSheet(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hidden) { e.preventDefault(); closeSheet(); }
    });
  }

  // Back to top / Go to bottom: two small round buttons, bottom left, shown once the page has been scrolled.
  function scrollButtons() {
    var wrap = document.createElement('div');
    wrap.className = 'scroll-btns';
    wrap.innerHTML = '<button type="button" class="sb-btn sb-up" aria-label="Back to top" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>' +
      '<button type="button" class="sb-btn sb-down" aria-label="Go to bottom" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M6 13l6 6 6-6"/></svg></button>';
    document.body.appendChild(wrap);
    var up = wrap.querySelector('.sb-up'), down = wrap.querySelector('.sb-down');
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
    var idleT = null, ticking = false;
    function wake() {
      wrap.classList.remove('sb-idle');
      if (idleT) clearTimeout(idleT);
      idleT = setTimeout(function () { wrap.classList.add('sb-idle'); }, 2200);
    }
    function show(btn, on) {
      if (btn.hidden === !on) return;
      if (!on && btn === document.activeElement) {
        var other = btn === up ? down : up;
        if (!other.hidden) other.focus({ preventScroll: true });
        else { var m = document.getElementById('main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); } }
      }
      btn.hidden = !on;
    }
    function update() {
      ticking = false;
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      var vh = window.innerHeight || 800;
      var left = document.documentElement.scrollHeight - y - vh;
      show(up, y > vh);
      show(down, y > 160 && left > vh * 0.6);
    }
    function go(top) {
      var target = top ? 0 : document.documentElement.scrollHeight;
      window.scrollTo({ top: target, behavior: reduce && reduce.matches ? 'auto' : 'smooth' });
    }
    up.addEventListener('click', function () { go(true); });
    down.addEventListener('click', function () { go(false); });
    window.addEventListener('scroll', function () {
      wake();
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  }

  // Prev / next edge buttons (phones): full while scrolling or touched, tucked to a faded chevron when still.
  function stepButtons() {
    var nav = document.querySelector('.pn-nav');
    if (!nav) return;
    var idleT = null;
    function wake(ms) {
      nav.classList.remove('pn-idle');
      if (idleT) clearTimeout(idleT);
      idleT = setTimeout(function () { nav.classList.add('pn-idle'); }, ms);
    }
    wake(2600);
    window.addEventListener('scroll', function () { wake(1200); }, { passive: true });
    var links = nav.querySelectorAll('.pn');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('touchstart', function () {
        var a = this;
        a.classList.add('pn-touch');
        if (a._t) clearTimeout(a._t);
        a._t = setTimeout(function () { a.classList.remove('pn-touch'); a._t = null; }, 1200);
      }, { passive: true });
    }
  }

  // Left / Right arrow keys go to the previous / next page (every screen size; the links are in the page even when the pills are hidden).
  var KEY_SKIP = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], [role="tablist"], [role="tab"], [role="radiogroup"], [role="radio"], [role="listbox"], [role="option"], [role="menu"], [role="menuitem"], [role="grid"], [role="spinbutton"], [role="group"], [role="toolbar"], [aria-pressed], .seg, .ns-sc, svg, .dw, .app-sheet, .cookie-bar';
  function arrowKeys() {
    window.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return;
      var root = document.documentElement;
      if (root.classList.contains('dw-lock')) return;
      var sheet = document.getElementById('ns-app-sheet');
      if (sheet && !sheet.hidden) return;
      var t = e.target && e.target.nodeType === 1 ? e.target : null;
      var a = document.activeElement;
      if ((t && t.closest && t.closest(KEY_SKIP)) || (a && a !== document.body && a.closest && a.closest(KEY_SKIP))) return;
      var link = document.querySelector(e.key === 'ArrowLeft' ? '.pn-nav .pn-prev' : '.pn-nav .pn-next');
      if (!link || !link.getAttribute('href')) return;
      e.preventDefault();
      location.href = link.href;
    });
  }

  // Service worker (offline support). Only on https or localhost.
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var h = location.hostname;
    if (location.protocol !== 'https:' && h !== 'localhost' && h !== '127.0.0.1') return;
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {}); });
  }
  registerSW();

  function init() { contactLinks(); decorate(); headerSearch(); themeSwitch(); sideMenu(); consent(); installApp(); scrollButtons(); stepButtons(); arrowKeys(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
