// Stock-chart scrubbing (via /assets/scrub.js), the year slider and the Babies / Rank switch for the build-time name chart.
// Reads #series JSON: { first, F, M, RF?, RM? } (RF/RM = rank per year, 0 = not ranked). No dependencies.
(function () {
  var svg = document.querySelector('svg.chart-svg[data-first]');
  var src = document.getElementById('series');
  if (!svg || !src) return;
  var S;
  try { S = JSON.parse(src.textContent); } catch (e) { return; }
  var NS = 'http://www.w3.org/2000/svg';
  // Ink and the line colours are fixed; card, axis and grid follow the theme tokens (colorful fallback).
  var INK = '#1E1E1E', CREAM = 'var(--surface,#FFF7E6)', AXIS = 'var(--muted,#5C544C)', GRID = 'var(--dash,#E6D9BE)';
  var COL = { girls: '#D25C8C', boys: '#2F64C8' };
  (svg.getAttribute('data-keys') || '').split(' ').forEach(function (kv) {
    var p = kv.split(':'); if (p[1]) COL[p[0]] = p[1];
  });
  var first = +svg.dataset.first, n = +svg.dataset.n;
  var T = +svg.dataset.t, B = +svg.dataset.b; // plot top/bottom in % of chart height
  var fig = svg.parentNode;
  if (getComputedStyle(fig).position === 'static') fig.style.position = 'relative';
  var view = 'n';

  function el(name, attrs) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  // transparent hit area so the whole plot takes pointer events in both views
  var hit = el('rect', { width: '100%', height: '100%', fill: 'transparent' });
  hit.style.pointerEvents = 'all';
  svg.insertBefore(hit, svg.firstChild.nextSibling);
  function val(arr, year) {
    if (!arr) return null;
    var i = year - S.first;
    return i >= 0 && i < arr.length ? arr[i] : 0;
  }
  function fmt(v) { return Number(v).toLocaleString('en-US'); }
  // ---------- rank view (log scale, #1 at the top; drawn on first use) ----------
  var rankLayer = null, rankLt = 1;
  var hasRank = (S.RF && S.RF.some(Boolean)) || (S.RM && S.RM.some(Boolean));
  function drawRank() {
    var g = el('g', { 'class': 'rank' });
    var worst = 1;
    [S.RF, S.RM].forEach(function (a) { if (a) a.forEach(function (r) { if (r > worst) worst = r; }); });
    var top = Math.pow(10, Math.max(1, Math.ceil(Math.log10(worst + 1))));
    var lt = Math.log10(top);
    rankLt = lt;
    function yPct(r) { return T + Math.log10(r) / lt * (B - T); }
    var grid = el('g', { 'stroke-width': '1.5', 'stroke-dasharray': '4 5' });
    grid.style.stroke = GRID;
    var labels = el('g', { 'font-weight': '600' });
    labels.setAttribute('style', 'fill:' + AXIS + ';font-size:12px;paint-order:stroke;stroke:' + CREAM + ';stroke-width:4px;stroke-linejoin:round');
    for (var v = 1; v <= top; v *= 10) {
      var y = yPct(v);
      if (v > 1 && v < top) grid.appendChild(el('line', { x2: '100%', y1: y + '%', y2: y + '%' }));
      var t = el('text', { y: y + '%', dy: '-5' });
      t.textContent = '#' + fmt(v);
      labels.appendChild(t);
    }
    g.appendChild(grid);
    var span = Math.max(n - 1, 1);
    var inner = el('svg', { y: T + '%', width: '100%', height: (B - T) + '%', viewBox: '0 0 ' + span + ' 1000', preserveAspectRatio: 'none', overflow: 'visible' });
    inner.style.overflow = 'visible';
    var sexes = [['RF', 'girls'], ['RM', 'boys']].filter(function (p) { return S[p[0]] && S[p[0]].some(Boolean); });
    sexes.forEach(function (p) {
      var arr = S[p[0]], d = '', pen = false;
      for (var i = 0; i < n; i++) {
        var r = val(arr, first + i);
        if (!r) { pen = false; continue; }
        var yy = Math.round(Math.log10(r) / lt * 1000);
        d += (pen ? 'L' : 'M') + i + ',' + yy;
        pen = true;
      }
      var path = el('path', { d: d, 'class': 'line ' + p[1], 'vector-effect': 'non-scaling-stroke' });
      path.setAttribute('style', 'fill:none;stroke:' + (sexes.length === 1 ? INK : COL[p[1]]) + ';stroke-width:3px;stroke-linejoin:round;stroke-linecap:round');
      inner.appendChild(path);
    });
    g.appendChild(inner);
    g.appendChild(labels);
    svg.insertBefore(g, mark || null);
    return g;
  }
  function setView(v) {
    view = v;
    if (v === 'r' && !rankLayer) rankLayer = drawRank();
    var cnt = svg.querySelectorAll('g.cnt');
    for (var i = 0; i < cnt.length; i++) cnt[i].style.display = v === 'r' ? 'none' : '';
    if (rankLayer) rankLayer.style.display = v === 'r' ? '' : 'none';
    var lab = document.getElementById('chart-label');
    if (lab && lab.dataset[v]) lab.textContent = lab.dataset[v];
    var cap = fig.querySelector('figcaption');
    if (cap) { if (!cap.dataset.n) cap.dataset.n = cap.textContent; cap.textContent = v === 'r' ? 'Rank among ' + (S.RF && S.RM ? 'girls and boys' : S.RF ? 'girls' : 'boys') + ' each year, from Social Security card applications, as recorded by SSA. Rank 1 is the most popular; gaps are years with fewer than 5 babies.' : cap.dataset.n; }
    var btns = document.querySelectorAll('[data-chart-view]');
    for (var j = 0; j < btns.length; j++) {
      var on = btns[j].getAttribute('data-chart-view') === v;
      btns[j].classList.toggle('on', on);
      btns[j].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  var seg = document.getElementById('chart-view');
  if (seg && hasRank) {
    seg.hidden = false;
    seg.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-chart-view]');
      if (b) setView(b.getAttribute('data-chart-view'));
    });
  }

  // ---------- year slider: a fixed marker on the chart plus a readout sentence ----------
  var yr = document.getElementById('nm-yr-in');
  var box = document.getElementById('nm-yr');
  if (yr && box) {
    var mark = el('line', { y1: T + '%', y2: B + '%', 'class': 'year-mark', 'stroke-width': '2.5' });
    mark.style.stroke = 'var(--red-ink,#B8391F)';
    mark.style.pointerEvents = 'none';
    svg.appendChild(mark);
    var out = document.getElementById('nm-yr-out'), txt = document.getElementById('nm-yr-txt'), live = document.getElementById('nm-yr-live');
    var nm = box.getAttribute('data-name') || '', ranks = (box.getAttribute('data-ranks') || '').split('');
    var SEXW = { F: 'girls', M: 'boys' };
    var lo = +yr.min, hi = +yr.max, raf = 0, timer = 0;
    var sentence = function (y) {
      var f = val(S.F, y) || 0, m = val(S.M, y) || 0, t = f + m, parts = [], s;
      if (f) parts.push(fmt(f) + (f === 1 ? ' girl' : ' girls'));
      if (m) parts.push(fmt(m) + (m === 1 ? ' boy' : ' boys'));
      s = t ? ', ' + fmt(t) + (t === 1 ? ' baby' : ' babies') + ' named ' + nm + (t === 1 ? ' was' : ' were') + ' born (' + parts.join(', ') + ', as recorded by SSA).'
        : ', no babies named ' + nm + ' were recorded by SSA (fewer than 5 or none).';
      if (ranks.length) s += ' Rank: ' + ranks.map(function (x) { var r = val(S['R' + x], y); return (r ? '#' + fmt(r) + ' for ' : 'not ranked for ') + SEXW[x]; }).join(', ') + '.';
      return s;
    };
    var paint = function (y, quiet) {
      raf = 0;
      if (typeof y !== 'number') y = +yr.value;
      var xp = n > 1 ? (y - first) * 100 / (n - 1) : 0;
      mark.setAttribute('x1', xp + '%'); mark.setAttribute('x2', xp + '%');
      yr.style.setProperty('--p', (hi > lo ? (Math.max(lo, Math.min(hi, y)) - lo) * 100 / (hi - lo) : 100) + '%');
      yr.setAttribute('aria-valuetext', String(y));
      out.textContent = y;
      txt.textContent = 'In ';
      var a = document.createElement('a');
      a.href = '/year/' + y + '/';
      a.textContent = y;
      txt.appendChild(a);
      txt.appendChild(document.createTextNode(sentence(y)));
      if (quiet) return;
      clearTimeout(timer);
      timer = setTimeout(function () { live.textContent = 'In ' + y + sentence(y); }, 700);
    };
    yr.addEventListener('input', function () { if (!raf) raf = requestAnimationFrame(function () { paint(); }); });
    paint();
    live.textContent = '';
    clearTimeout(timer);
  }

  // ---------- stock-chart scrubbing (scrub.js): mouse or finger shows each year; release puts the slider year back ----------
  var drawn = (svg.getAttribute('data-keys') || '').split(' ').map(function (kv) { return kv.split(':')[0]; }).filter(Boolean);
  var topV = +svg.getAttribute('data-top') || 1;
  var RK = { girls: 'RF', boys: 'RM' }, CN = { girls: 'F', boys: 'M' };
  if (window.NSScrub) window.NSScrub(svg, {
    layer: fig, pt: T / 100, pb: B / 100,
    range: function () { return [first, first + n - 1]; },
    dots: function (y) {
      return drawn.map(function (c) {
        if (view === 'r') { var r = val(S[RK[c]], y); return r ? [Math.log10(r) / rankLt, COL[c]] : null; }
        return [1 - (val(S[CN[c]], y) || 0) / topV, COL[c]];
      }).filter(Boolean);
    },
    tip: function (y) {
      var p = [];
      if (view === 'r') {
        if (S.RF) { var rf = val(S.RF, y); p.push(rf ? '#' + fmt(rf) + ' for girls' : 'not ranked for girls'); }
        if (S.RM) { var rm = val(S.RM, y); p.push(rm ? '#' + fmt(rm) + ' for boys' : 'not ranked for boys'); }
      } else {
        if (S.F) p.push(fmt(val(S.F, y)) + ' girls');
        if (S.M) p.push(fmt(val(S.M, y)) + ' boys');
      }
      return y + ': ' + p.join(', ');
    },
    move: function (y) {
      if (!yr || !paint) return;
      yr.value = Math.max(+yr.min, Math.min(+yr.max, y));
      paint(y, true);
    },
    end: function () {
      if (!yr || !paint) return;
      yr.value = base;
      paint(+yr.value, true);
    },
  });
  var base = yr ? +yr.value : 0;
  if (yr) yr.addEventListener('change', function () { base = +yr.value; });
  if (yr) yr.addEventListener('input', function () { base = +yr.value; });
})();
