/* Home "name market": (a) ticker tape loop with Pause, (b) chart range buttons (10Y / 30Y / ALL),
   (c) year sliders that move a marker on the chart of the day and set the top 10 board to that year.
   Data: <script id="mk-data"> (per-year counts and ranks, delta encoded base 36) from scripts/lib/pages/home.mjs. */
(function () {
  'use strict';
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  /* ---------- (a) ticker ---------- */
  function ticker() {
    var vp = document.getElementById('tk-vp'), tr = document.getElementById('tk-tr'), btn = document.getElementById('tk-btn');
    if (!vp || !tr || !btn) return;
    var clone = null, pos = 0, last = 0, raf = 0, paused = false, hover = false, focus = false, set = -1;
    var SPEED = 40; // px per second
    function ensureClone() {
      if (clone) return;
      clone = tr.cloneNode(true);
      clone.removeAttribute('id');
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('inert', '');
      each(clone.querySelectorAll('a'), function (a) { a.setAttribute('tabindex', '-1'); });
      each(clone.querySelectorAll('[role="img"]'), function (s) { s.removeAttribute('role'); s.removeAttribute('aria-label'); });
      tr.parentNode.appendChild(clone);
    }
    function running() { return !paused && !hover && !focus && !reduce.matches && !document.hidden; }
    function frame(t) {
      raf = 0;
      if (!running()) return;
      var dt = last ? Math.min(64, t - last) : 0; last = t;
      if (set >= 0 && vp.scrollLeft !== set) pos = vp.scrollLeft; // scrolled by hand
      var w = tr.offsetWidth;
      pos += (SPEED * dt) / 1000;
      if (w > 0 && pos >= w) pos -= w;
      vp.scrollLeft = Math.round(pos); set = vp.scrollLeft;
      raf = requestAnimationFrame(frame);
    }
    function kick() { if (running() && !raf) { last = 0; pos = vp.scrollLeft; set = -1; raf = requestAnimationFrame(frame); } }
    function apply() {
      if (reduce.matches) { btn.hidden = true; vp.parentNode.classList.remove('tk-run'); return; }
      ensureClone();
      btn.hidden = false;
      vp.parentNode.classList.add('tk-run');
      kick();
    }
    btn.setAttribute('aria-label', 'Pause the name ticker');
    btn.addEventListener('click', function () {
      paused = !paused;
      btn.textContent = paused ? 'Play' : 'Pause';
      btn.setAttribute('aria-label', paused ? 'Play the name ticker' : 'Pause the name ticker');
      kick();
    });
    vp.addEventListener('mouseenter', function () { hover = true; });
    vp.addEventListener('mouseleave', function () { hover = false; kick(); });
    vp.addEventListener('focusin', function () { focus = true; });
    vp.addEventListener('focusout', function () { focus = false; kick(); });
    vp.addEventListener('touchstart', function () { hover = true; }, { passive: true });
    vp.addEventListener('touchend', function () { setTimeout(function () { hover = false; kick(); }, 2500); }, { passive: true });
    document.addEventListener('visibilitychange', kick);
    if (reduce.addEventListener) reduce.addEventListener('change', apply);
    apply();
  }

  /* ---------- (b) range buttons ---------- */
  function setRange(scope, r) {
    scope.setAttribute('data-range', r);
    each(scope.querySelectorAll('.mk-rng button'), function (q) {
      q.setAttribute('aria-pressed', q.getAttribute('data-r') === r ? 'true' : 'false');
    });
  }
  var market = { year: 0, update: function () {} };
  /* remembered choices: localStorage ns_mk = { feat, board, year } */
  function prefs() { try { return JSON.parse(localStorage.getItem('ns_mk') || '{}') || {}; } catch (e) { return {}; } }
  function savePref(key, val) { try { var o = prefs(); o[key] = val; localStorage.setItem('ns_mk', JSON.stringify(o)); } catch (e) { /* private mode */ } }
  function scopeKey(scope) { return scope.classList.contains('mk-feat') ? 'feat' : scope.classList.contains('mk-board') ? 'board' : 'rise'; }
  function ranges() {
    var saved = prefs();
    each(document.querySelectorAll('.mk-rng'), function (g) {
      var scope = g.closest('.mk-scope');
      if (!scope) return;
      g.hidden = false;
      var key = scopeKey(scope);
      setRange(scope, /^r(10|30|a)$/.test(saved[key]) ? saved[key] : scope.getAttribute('data-range'));
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-r]');
        if (!b) return;
        setRange(scope, b.getAttribute('data-r'));
        savePref(key, b.getAttribute('data-r'));
        if (scope.classList.contains('mk-feat') && market.year) market.update(market.year, true, true);
      });
    });
  }

  /* ---------- (c) year sliders ---------- */
  function decode(s) {
    var out = [], p = 0, parts = s.split(',');
    for (var i = 0; i < parts.length; i++) { p += parseInt(parts[i], 36); out.push(p); }
    return out;
  }
  function changeOf(now, prev, py) {
    if (!prev && !now) return { c: 'z', t: '\u25A0 0%', w: 'none recorded in ' + py + ' either' };
    if (!prev) return { c: 'n', t: '\u25B2 New', w: 'not listed in ' + py };
    if (now === prev) return { c: 'z', t: '\u25A0 0.0%', w: 'unchanged from ' + py };
    var p = Math.abs(((now - prev) / prev) * 100);
    var a = p >= 1000 ? fmt(Math.round(p)) : p.toFixed(1);
    return now > prev ? { c: 'u', t: '\u25B2 +' + a + '%', w: 'up ' + a + '% from ' + py }
      : { c: 'd', t: '\u25BC -' + a + '%', w: 'down ' + a + '% from ' + py };
  }
  function sliders() {
    var el = document.getElementById('mk-data');
    var inputs = document.querySelectorAll('input[data-yr]');
    if (!el || !inputs.length) return;
    var data;
    try { data = JSON.parse(el.textContent).n; } catch (e) { return; }
    var cache = [];
    function get(k) {
      if (!cache[k]) { var d = data[k]; cache[k] = { m: d.m, x: d.x, o: d.o, c: decode(d.c), r: decode(d.r) }; }
      return cache[k];
    }
    function at(k, y) { var d = get(k), i = y - d.o; return i >= 0 && i < d.c.length ? { v: d.c[i], r: d.r[i] } : { v: 0, r: 0 }; }
    var latest = +inputs[0].max;
    var feat = document.querySelector('.mk-feat');
    var rows = document.querySelectorAll('.mk-board .mk-r[data-k]');
    var live = document.getElementById('mk-live');
    var liveT = 0;
    function setChange(node, ch) { node.className = 'mk-c ' + ch.c; node.textContent = ch.t; }
    function rankWords(r, x) { return r ? 'rank ' + fmt(r) + ' for ' + x : 'not ranked'; }
    function babies(v) { return v ? fmt(v) + ' babies were born' : 'fewer than 5 babies or none recorded'; }

    function update(y, quiet, keepRange) {
      market.year = y;
      each(inputs, function (i) {
        if (+i.value !== y) i.value = y;
        var o = i.parentNode.querySelector('output'); if (o) o.textContent = y;
      });
      each(rows, function (row) {
        var k = +row.getAttribute('data-k'), d = get(k), a = at(k, y), b = at(k, y - 1);
        var ch = changeOf(a.v, b.v, y - 1);
        row.querySelector('[data-f="r"]').textContent = a.r ? fmt(a.r) : 'NR';
        row.querySelector('[data-f="v"]').textContent = a.v ? fmt(a.v) : 'None';
        setChange(row.querySelector('[data-f="c"]'), ch);
        row.setAttribute('aria-label', d.m + ', ' + rankWords(a.r, d.x) + ' in ' + y + ': ' + babies(a.v) + ', ' + ch.w);
      });
      each(document.querySelectorAll('.mk-board [data-f="yl"]'), function (n) { n.textContent = y; });
      each(document.querySelectorAll('.mk-board [data-f="pl"]'), function (n) { n.textContent = 'vs ' + (y - 1); });
      var sentence = 'Showing ' + y + '.';
      if (feat) {
        var k = +feat.getAttribute('data-k'), d = get(k), a = at(k, y), b = at(k, y - 1), ch = changeOf(a.v, b.v, y - 1);
        feat.querySelector('[data-f="v"]').textContent = a.v ? fmt(a.v) : 'None';
        setChange(feat.querySelector('[data-f="c"]'), ch);
        feat.querySelector('[data-f="y"]').textContent = 'babies in ' + y + ', ' + (a.r ? 'rank #' + fmt(a.r) : 'not ranked');
        var ly = feat.querySelector('.mk-ly.' + feat.getAttribute('data-range'));
        if (!keepRange && ly && y < +ly.getAttribute('data-s')) { setRange(feat, 'ra'); savePref('feat', 'ra'); ly = feat.querySelector('.mk-ly.ra'); }
        var mark = feat.querySelector('.mk-cur');
        if (ly && mark) {
          var s = +ly.getAttribute('data-s'), e = +ly.getAttribute('data-e'), mn = +ly.getAttribute('data-mn'), mx = +ly.getAttribute('data-mx');
          var inside = y >= s && y <= e;
          var x = e === s ? 50 : ((y - s) / (e - s)) * 100;
          var top = mx === mn ? 55 : 24 + (1 - (Math.max(mn, a.v) - mn) / (mx - mn)) * 62;
          mark.style.left = x + '%';
          mark.firstChild.style.top = top + '%';
          mark.hidden = y === latest || !inside;
        }
        sentence = y + '. ' + d.m + ': ' + babies(a.v) + ', ' + rankWords(a.r, d.x) + ', ' + ch.w + '. The top 10 board shows ' + y + '.';
      }
      if (live && !quiet) {
        clearTimeout(liveT);
        liveT = setTimeout(function () { live.textContent = sentence; }, 600);
      }
    }
    market.update = update;
    market.year = latest;
    var saveT = 0;
    each(inputs, function (i) {
      i.addEventListener('input', function () {
        update(+i.value);
        clearTimeout(saveT);
        saveT = setTimeout(function () { savePref('year', +i.value); }, 300);
      });
    });
    var y0 = +prefs().year;
    if (y0 && y0 >= +inputs[0].min && y0 < latest) update(y0, true);
  }

  /* ---------- (d) remember the popularity curve pick (birthday.js switches the panel) ---------- */
  function curvePick() {
    each(document.querySelectorAll('.hm-tries [data-slug]'), function (p) {
      p.addEventListener('click', function () {
        var s = p.getAttribute('data-slug');
        try { localStorage.setItem('ns_curve', s); } catch (e) { /* private mode */ }
        if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#curve=' + s);
      });
    });
  }

  function init() { ticker(); ranges(); sliders(); curvePick(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
