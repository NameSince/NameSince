/* /boys-vs-girls/: 10Y / 30Y / ALL range buttons and the year slider (marker on both charts + readout).
   Data: <script id="sr-data">{ first, M: [...], F: [...] }</script> from scripts/lib/pages/sexratio.mjs. */
(function () {
  'use strict';
  var src = document.getElementById('sr-data'), main = document.getElementById('sr-main');
  var yr = document.getElementById('sr-yr-in');
  if (!src || !main || !yr) return;
  var S;
  try { S = JSON.parse(src.textContent); } catch (e) { return; }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function each(l, fn) { Array.prototype.forEach.call(l, fn); }
  var lo = +yr.min, hi = +yr.max, timer = 0, raf = 0;
  var rng = document.getElementById('sr-rng');

  function setRange(r) {
    main.setAttribute('data-range', r);
    each(rng.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-r') === r ? 'true' : 'false'); });
    place(+yr.value);
  }
  function at(y) {
    var i = y - S.first, m = S.M[i] || 0, f = S.F[i] || 0;
    return { m: m, f: f, d: m - f, r: f ? (m * 100 / f).toFixed(1) : '0' };
  }
  function diffWords(d) { return d > 0 ? fmt(d) + ' more boys' : d < 0 ? fmt(-d) + ' more girls' : 'the same number'; }
  function place(y) {
    each(document.querySelectorAll('.sr-svg'), function (svg) {
      var s = +svg.getAttribute('data-s'), e = +svg.getAttribute('data-e'), mark = svg.querySelector('.sr-mark');
      if (!mark) return;
      var inside = y >= s && y <= e, x = e > s ? (y - s) * 100 / (e - s) : 100;
      mark.setAttribute('x1', x + '%'); mark.setAttribute('x2', x + '%');
      mark.style.display = inside ? '' : 'none';
    });
  }
  function paint(y, quiet) {
    raf = 0;
    if (typeof y !== 'number') y = +yr.value;
    var v = at(y);
    var cur = main.querySelector('.sr-layer.' + main.getAttribute('data-range') + ' .sr-svg');
    if (!quiet && cur && y < +cur.getAttribute('data-s')) { setRange('ra'); }
    place(y);
    yr.style.setProperty('--p', (hi > lo ? (y - lo) * 100 / (hi - lo) : 100) + '%');
    yr.setAttribute('aria-valuetext', String(y));
    document.getElementById('sr-yr-out').textContent = y;
    main.querySelector('[data-f="m"]').textContent = fmt(v.m);
    main.querySelector('[data-f="f"]').textContent = fmt(v.f);
    main.querySelector('[data-f="d"]').textContent = diffWords(v.d);
    main.querySelector('[data-f="r"]').textContent = v.r;
    var rest = ', ' + fmt(v.m) + ' boys and ' + fmt(v.f) + ' girls were born, as recorded by SSA: ' + diffWords(v.d) + ', or ' + v.r + ' boys per 100 girls.';
    var txt = document.getElementById('sr-yr-txt');
    txt.textContent = 'In ';
    var a = document.createElement('a');
    a.href = '/year/' + y + '/';
    a.textContent = y;
    txt.appendChild(a);
    txt.appendChild(document.createTextNode(rest));
    if (quiet) return;
    clearTimeout(timer);
    timer = setTimeout(function () { document.getElementById('sr-yr-live').textContent = 'In ' + y + rest; }, 700);
  }

  rng.hidden = false;
  rng.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-r]');
    if (b) setRange(b.getAttribute('data-r'));
  });
  document.getElementById('sr-yr-ctl').hidden = false;
  yr.addEventListener('input', function () { base = +yr.value; if (!raf) raf = requestAnimationFrame(function () { paint(); }); });

  // stock-chart scrubbing (scrub.js): mouse or finger shows each year on both charts' readout; release puts the slider year back
  var base = +yr.value;
  each(document.querySelectorAll('.sr-svg'), function (svg) {
    var s = +svg.getAttribute('data-s'), e = +svg.getAttribute('data-e'), lo = +svg.getAttribute('data-lo'), hi = +svg.getAttribute('data-hi');
    var ratio = svg.classList.contains('sr-ratio-svg');
    function f(v) { return hi > lo ? (hi - v) / (hi - lo) : 0.5; }
    if (window.NSScrub) window.NSScrub(svg, {
      layer: svg.parentNode, pt: 0.08, pb: 0.88,
      range: function () { return [s, e]; },
      dots: function (y) {
        var v = at(y);
        return ratio ? [[f(+v.r), 'var(--ink,#1E1E1E)']] : [[f(v.m), 'var(--sr-boys,#2F64C8)'], [f(v.f), 'var(--sr-girls,#D25C8C)']];
      },
      tip: function (y) {
        var v = at(y);
        return ratio ? y + ': ' + v.r + ' boys per 100 girls' : y + ': ' + fmt(v.m) + ' boys, ' + fmt(v.f) + ' girls';
      },
      move: function (y) { yr.value = y; paint(y, true); },
      end: function () { yr.value = base; paint(base, true); },
    });
  });
})();
