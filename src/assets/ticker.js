/* Home "name market": (a) ticker tape loop with Pause, (b) chart range buttons (10Y / 30Y / ALL),
   (c) year sliders that move a marker on the chart of the hour and set the top 10 board to that year,
   (e) chart of the hour: a name from /data/hour-pool.json picked by the UTC hour, with a countdown and an in-place swap.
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
  var market = { year: 0, update: function () {}, feat: null };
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
    function atD(d, y) {
      var i = y - d.o;
      if (i < 0 || i >= d.c.length) return { v: 0, r: 0 };
      return { v: d.c[i], r: d.r ? d.r[i] : (i === d.c.length - 1 ? d.lr : 0) };
    }
    function at(k, y) { return atD(get(k), y); }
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
        var d = market.feat || get(+feat.getAttribute('data-k')), a = atD(d, y), b = atD(d, y - 1), ch = changeOf(a.v, b.v, y - 1);
        var rankKnown = !!d.r || y === latest;
        feat.querySelector('[data-f="v"]').textContent = a.v ? fmt(a.v) : 'None';
        setChange(feat.querySelector('[data-f="c"]'), ch);
        feat.querySelector('[data-f="y"]').textContent = 'babies in ' + y + (rankKnown ? ', ' + (a.r ? 'rank #' + fmt(a.r) : 'not ranked') : '');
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
          mark.hidden = (y === latest && !feat.classList.contains('scrub')) || !inside;
          var tip = mark.querySelector('.mk-tip');
          if (tip) { tip.textContent = y + ': ' + (a.v ? fmt(a.v) : 'none'); tip.style.top = top + '%'; tip.classList.toggle('lt', x > 62); }
        }
        sentence = y + '. ' + d.m + ': ' + babies(a.v) + ', ' + (rankKnown ? rankWords(a.r, d.x) + ', ' : '') + ch.w + '. The top 10 board shows ' + y + '.';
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
    scrub();

    /* Stock-chart scrubbing: move the mouse or slide a finger across the hour chart to read each year. */
    function scrub() {
      var fc = feat && feat.querySelector('.mk-fc'), mark = fc && fc.querySelector('.mk-cur');
      if (!fc || !mark || !window.PointerEvent) return;
      if (!mark.querySelector('.mk-tip')) mark.insertAdjacentHTML('beforeend', '<b class="mk-tip" aria-hidden="true"></b>');
      var active = false, base = 0;
      function yearAt(ev) {
        var ly = feat.querySelector('.mk-ly.' + feat.getAttribute('data-range'));
        if (!ly) return 0;
        var s = +ly.getAttribute('data-s'), e = +ly.getAttribute('data-e'), r = fc.getBoundingClientRect();
        var t = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
        return Math.round(s + t * (e - s));
      }
      function move(ev) {
        if (ev.pointerType !== 'mouse' && !active) return;
        var y = yearAt(ev);
        if (!y) return;
        if (!feat.classList.contains('scrub')) { base = market.year; feat.classList.add('scrub'); }
        update(y, true, true);
      }
      function end() {
        active = false;
        if (!feat.classList.contains('scrub')) return;
        feat.classList.remove('scrub');
        update(base || market.year, true, true);
      }
      fc.addEventListener('pointerdown', function (ev) { active = true; if (fc.setPointerCapture) try { fc.setPointerCapture(ev.pointerId); } catch (e) {} move(ev); });
      fc.addEventListener('pointermove', move);
      fc.addEventListener('pointerup', function () { if (active) end(); });
      fc.addEventListener('pointercancel', function () { if (active) end(); });
      fc.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') end(); });
    }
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

  /* ---------- (d2) stock-chart scrubbing on the "Babies per year" curve and the "Babies born by sex" card (scrub.js) ---------- */
  function homeScrub() {
    if (!window.NSScrub) return;
    var wrap = document.getElementById('hm-curve');
    if (wrap) {
      var F0 = +wrap.getAttribute('data-first'), L = +wrap.getAttribute('data-last');
      each(wrap.querySelectorAll('[data-curve-panel]'), function (p) {
        var svg = p.querySelector('.hm-svg'), v = decode(p.getAttribute('data-v')), rk = decode(p.getAttribute('data-rk'));
        var max = +p.getAttribute('data-max') || 1;
        var yk = p.querySelector('[data-f="yk"]'), yv = p.querySelector('[data-f="yv"]'), rv = p.querySelector('[data-f="rv"]');
        var keep = null;
        if (!svg) return;
        // viewBox 0 -16 1000 256: zero sits at y 212, the maximum at y 32
        window.NSScrub(svg, {
          layer: svg.parentNode, pt: 48 / 256, pb: 228 / 256,
          range: function () { return [F0, L]; },
          dots: function (y) { return [[1 - (v[y - F0] || 0) / max, '']]; },
          tip: function (y) { var c = v[y - F0] || 0; return y + ': ' + (c ? fmt(c) + (c === 1 ? ' baby' : ' babies') : 'none recorded'); },
          move: function (y) {
            if (!keep) keep = [yk.textContent, yv.textContent, rv.textContent];
            var c = v[y - F0] || 0, r = rk[y - F0] || 0;
            yk.textContent = y; yv.textContent = c ? fmt(c) : 'None'; rv.textContent = r ? '#' + fmt(r) : 'Unranked';
          },
          end: function () { if (keep) { yk.textContent = keep[0]; yv.textContent = keep[1]; rv.textContent = keep[2]; keep = null; } },
        });
      });
    }
    var bv = document.querySelector('.hm-bv-chart[data-m]');
    if (bv) {
      var card = bv.closest('.hm-bv'), first = +bv.getAttribute('data-first');
      var M = decode(bv.getAttribute('data-m')), G = decode(bv.getAttribute('data-g')), top = +bv.getAttribute('data-max') || 1;
      var last = first + M.length - 1;
      var fm = card.querySelector('[data-f="m"]'), fg = card.querySelector('[data-f="g"]'), fr = card.querySelector('[data-f="r"]');
      var ys = card.querySelectorAll('[data-f="y"]'), held = null;
      // viewBox 0 0 600 160 (stretched): zero sits at y 150, the maximum at y 10
      window.NSScrub(bv, {
        plot: function () { return bv.querySelector('svg'); }, pt: 10 / 160, pb: 150 / 160,
        range: function () { return [first, last]; },
        dots: function (y) { var i = y - first; return [[1 - M[i] / top, 'var(--bv-b)'], [1 - G[i] / top, 'var(--bv-g)']]; },
        tip: function (y) { var i = y - first; return y + ': ' + fmt(M[i]) + ' boys, ' + fmt(G[i]) + ' girls'; },
        move: function (y) {
          var i = y - first;
          if (!held) {
            held = [fm.textContent, fg.textContent, fr.textContent, ys[0].textContent];
            each([fm, fg, fr], function (n) { n.parentNode.style.minWidth = n.parentNode.offsetWidth + 'px'; });
          }
          fm.textContent = fmt(M[i]); fg.textContent = fmt(G[i]); fr.textContent = G[i] ? (M[i] * 100 / G[i]).toFixed(1) : '0';
          each(ys, function (n) { n.textContent = y; });
        },
        end: function () {
          if (!held) return;
          fm.textContent = held[0]; fg.textContent = held[1]; fr.textContent = held[2];
          each(ys, function (n) { n.textContent = held[3]; });
          held = null;
        },
      });
    }
  }

  /* ---------- (e) chart of the hour ---------- */
  var RANGES = [[10, 'r10'], [30, 'r30'], [0, 'ra']];
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function rd(v) { return Math.round(v * 10) / 10; }
  /* Same layers as featuredCard() in home.mjs: one per range, peak and low tags, axis years. */
  function layersHtml(arr, F0) {
    var li = arr.length - 1, H = 100, PT = 24, PB = 14;
    return RANGES.map(function (R) {
      var n = R[0], s = 0, e = li;
      if (n) s = Math.max(0, li - n); else { while (s < li && !arr[s]) s++; }
      var cnt = e - s + 1, idx = [], k;
      if (cnt <= 200) for (k = s; k <= e; k++) idx.push(k);
      else for (k = 0; k < 200; k++) idx.push(s + Math.round((k * (cnt - 1)) / 199));
      var mn = Infinity, mx = -Infinity;
      for (k = s; k <= e; k++) { if (arr[k] < mn) mn = arr[k]; if (arr[k] > mx) mx = arr[k]; }
      var X = function (i) { return e === s ? 500 : ((i - s) / (e - s)) * 1000; };
      var Yv = function (v) { return mx === mn ? PT + (H - PT - PB) / 2 : PT + (1 - (v - mn) / (mx - mn)) * (H - PT - PB); };
      var line = 'M' + idx.map(function (i) { return rd(X(i)) + ' ' + rd(Yv(arr[i])); }).join(' ');
      var dir = arr[e] >= arr[s] ? 'u' : 'd', pk = s, lo = -1;
      for (k = s; k <= e; k++) { if (arr[k] > arr[pk]) pk = k; if (arr[k] > 0 && (lo < 0 || arr[k] < arr[lo])) lo = k; }
      var pos = function (i) { return 'left:' + rd(X(i) / 10) + '%;top:' + rd(Yv(arr[i])) + '%'; };
      var side = function (i) { var x = X(i) / 10; return x > 82 ? ' rt' : x < 18 ? ' lt' : ''; };
      var lowTag = lo >= 0 && lo !== pk && mx !== mn
        ? '<span class="mk-dot lo" style="' + pos(lo) + '"></span><span class="mk-tag lo' + (side(lo) ? ' up' + side(lo) : '') + '" style="' + pos(lo) + '">Low ' + (F0 + lo) + ': ' + fmt(arr[lo]) + '</span>' : '';
      return '<div class="mk-ly ' + R[1] + ' ' + dir + '" data-s="' + (F0 + s) + '" data-e="' + (F0 + e) + '" data-mn="' + mn + '" data-mx="' + mx + '">'
        + '<svg viewBox="0 0 1000 ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="' + line + ' L1000 ' + H + ' L0 ' + H + 'Z"/><path class="ln" d="' + line + '"/></svg>'
        + '<span class="mk-dot pk" style="' + pos(pk) + '"></span><span class="mk-tag pk' + side(pk) + '" style="' + pos(pk) + '">Peak ' + (F0 + pk) + ': ' + fmt(arr[pk]) + '</span>' + lowTag
        + '<span class="mk-dot now" style="' + pos(e) + '"></span>'
        + '<span class="mk-ax l">' + (F0 + s) + '</span><span class="mk-ax r">' + (F0 + e) + '</span></div>';
    }).join('');
  }
  function hourly() {
    var feat = document.querySelector('.mk-feat');
    var tm = feat && feat.querySelector('.mk-tm'), val = tm && tm.querySelector('.mk-tmv');
    if (!tm || !val || !window.fetch) return;
    var pool = null, shown = -1, timer = 0;
    function show(h) {
      var N = pool.n.length, e = pool.n[(h * pool.s) % N];
      if (!e) return;
      var F0 = pool.o, arr = [], i, p = 0;
      for (i = 0; i < e[3]; i++) arr.push(0);
      for (i = 0; i < e[4].length; i++) { p += e[4][i]; arr.push(p); }
      var L = F0 + arr.length - 1, sexw = e[2] ? 'boys' : 'girls', name = e[1], lr = e[5];
      var pk = 0;
      for (i = 0; i < arr.length; i++) if (arr[i] > arr[pk]) pk = i;
      var a = feat.querySelector('#mk-fh a');
      if (a) { a.textContent = name; a.href = '/name/' + e[0] + '/'; }
      var sub = feat.querySelector('[data-f="s"]');
      if (sub) sub.textContent = lr ? '#' + fmt(lr) + ' name for ' + sexw + ' in ' + L : 'Peak year for ' + sexw + ': ' + (F0 + pk);
      var src = feat.querySelector('[data-f="src"]');
      if (src) src.textContent = (e[2] ? 'Boys' : 'Girls') + ', as recorded by SSA';
      var rg = feat.querySelector('.mk-rng');
      if (rg) rg.setAttribute('aria-label', 'Chart range for ' + name);
      var fc = feat.querySelector('.mk-fc'), cur = fc && fc.querySelector('.mk-cur');
      if (fc) {
        Array.prototype.slice.call(fc.querySelectorAll('.mk-ly')).forEach(function (n) { n.parentNode.removeChild(n); });
        if (cur) cur.insertAdjacentHTML('beforebegin', layersHtml(arr, F0)); else fc.insertAdjacentHTML('afterbegin', layersHtml(arr, F0));
        var ch = changeOf(arr[arr.length - 1], arr[arr.length - 2] || 0, L - 1);
        fc.setAttribute('aria-label', 'Babies named ' + name + ' each year (' + sexw + ', as recorded by SSA). Peak in ' + (F0 + pk) + '. In ' + L + ', '
          + (arr[arr.length - 1] ? fmt(arr[arr.length - 1]) + ' babies were born' : 'fewer than 5 babies or none were recorded') + ', ' + ch.w + '.');
      }
      market.feat = { m: name, x: sexw, o: F0 + e[3], c: arr.slice(e[3]), r: null, lr: lr };
      shown = h;
      if (market.year) market.update(market.year, true);
    }
    function tick() {
      clearTimeout(timer);
      var now = Date.now(), rem = 3600000 - now % 3600000, sec = Math.floor(rem / 1000) % 3600, m = Math.floor(sec / 60), c = sec % 60;
      val.textContent = (m < 10 ? '0' : '') + m + ':' + (c < 10 ? '0' : '') + c;
      if (pool && Math.floor(now / 3600000) !== shown) show(Math.floor(now / 3600000));
      if (!document.hidden) timer = setTimeout(tick, (rem % 1000 || 1000) + 15);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) clearTimeout(timer); else tick(); });
    tm.hidden = false;
    tick();
    function load() {
      fetch('/data/hour-pool.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (p) { if (!p || !p.n || !p.n.length || !p.s) throw new Error('empty'); pool = p; tick(); })
        .catch(function () { clearTimeout(timer); tm.hidden = true; });
    }
    var later = function () { if (window.requestIdleCallback) requestIdleCallback(load, { timeout: 1500 }); else setTimeout(load, 200); };
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
  }

  function init() { ticker(); ranges(); sliders(); curvePick(); homeScrub(); hourly(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
