// Crosshair + tooltip for the build-time name chart, plus the Babies / Rank switch.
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
  var COL = { girls: '#D25C8C', boys: '#C8650A' };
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
  var line = el('line', { y1: T + '%', y2: B + '%', 'class': 'cursor', stroke: INK, 'stroke-width': '1.5', 'stroke-dasharray': '3 3' });
  line.style.display = 'none';
  line.style.pointerEvents = 'none';
  svg.appendChild(line);

  var tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.setAttribute('role', 'status');
  tip.setAttribute('aria-live', 'polite');
  tip.hidden = true;
  tip.style.cssText = 'position:absolute;z-index:2;pointer-events:none;transform:translate(-50%,-100%);background:' + CREAM +
    ';color:' + INK + ';border-radius:14px;box-shadow:var(--outline-thin,0 0 0 2.5px ' + INK + '),var(--nm-tip-lift,3px 3px 0 2.5px ' + INK + ')' +
    ';padding:8px 12px;font:500 14px/1.45 Inter,system-ui,sans-serif;white-space:nowrap';
  fig.appendChild(tip);

  function val(arr, year) {
    if (!arr) return null;
    var i = year - S.first;
    return i >= 0 && i < arr.length ? arr[i] : 0;
  }
  function fmt(v) { return Number(v).toLocaleString('en-US'); }
  function row(cls, text, label) {
    var r = document.createElement('div');
    r.className = 'tip-row';
    var key = document.createElement('span'); // short line key in the series colour
    key.setAttribute('aria-hidden', 'true');
    key.style.cssText = 'display:inline-block;width:14px;height:4px;border-radius:2px;margin-right:7px;vertical-align:middle;background:' + (COL[cls] || INK);
    var b = document.createElement('strong');
    b.textContent = text;
    var t = document.createElement('span');
    t.className = cls;
    t.style.color = INK;
    t.textContent = ' ' + label;
    r.appendChild(key); r.appendChild(b); r.appendChild(t);
    return r;
  }

  // ---------- rank view (log scale, #1 at the top; drawn on first use) ----------
  var rankLayer = null;
  var hasRank = (S.RF && S.RF.some(Boolean)) || (S.RM && S.RM.some(Boolean));
  function drawRank() {
    var g = el('g', { 'class': 'rank' });
    var worst = 1;
    [S.RF, S.RM].forEach(function (a) { if (a) a.forEach(function (r) { if (r > worst) worst = r; }); });
    var top = Math.pow(10, Math.max(1, Math.ceil(Math.log10(worst + 1))));
    var lt = Math.log10(top);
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
    svg.insertBefore(g, mark || line);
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
    if (cur >= 0) show(cur);
  }
  var seg = document.getElementById('chart-view');
  if (seg && hasRank) {
    seg.hidden = false;
    seg.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-chart-view]');
      if (b) setView(b.getAttribute('data-chart-view'));
    });
  }

  var cur = -1;
  function show(i) {
    i = Math.max(0, Math.min(n - 1, i));
    cur = i;
    var year = first + i;
    var xp = n > 1 ? i * 100 / (n - 1) : 0;
    line.setAttribute('x1', xp + '%'); line.setAttribute('x2', xp + '%');
    line.style.display = '';
    tip.textContent = '';
    var h = document.createElement('b');
    h.textContent = year;
    h.style.cssText = 'display:block;font-family:Fraunces,Georgia,serif;font-size:17px';
    tip.appendChild(h);
    if (view === 'r') {
      var rf = val(S.RF, year), rm = val(S.RM, year);
      if (S.RF) tip.appendChild(row('girls', rf ? '#' + fmt(rf) : 'Not ranked', 'for girls'));
      if (S.RM) tip.appendChild(row('boys', rm ? '#' + fmt(rm) : 'Not ranked', 'for boys'));
    } else {
      var f = val(S.F, year), m = val(S.M, year);
      if (f !== null) tip.appendChild(row('girls', fmt(f), 'girls'));
      if (m !== null) tip.appendChild(row('boys', fmt(m), 'boys'));
    }
    var note = document.createElement('div');
    note.className = 'tip-note';
    note.style.cssText = 'font-size:12px;color:' + AXIS;
    note.textContent = 'as recorded by SSA';
    tip.appendChild(note);
    tip.hidden = false;
    // centred above the plot top at the cursor; clamped so it stays inside the figure
    var rect = svg.getBoundingClientRect(), frect = fig.getBoundingClientRect();
    var px = rect.left - frect.left + xp / 100 * rect.width;
    var half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half, Math.min(frect.width - half, px)) + 'px';
    tip.style.top = (rect.top - frect.top + T / 100 * rect.height + tip.offsetHeight + 6) + 'px';
  }
  function hide() { line.style.display = 'none'; tip.hidden = true; cur = -1; }
  function fromEvent(e) {
    var rect = svg.getBoundingClientRect();
    return Math.round((e.clientX - rect.left) / rect.width * (n - 1));
  }

  // ---------- year slider: a fixed marker on the chart plus a readout sentence ----------
  var yr = document.getElementById('nm-yr-in');
  var box = document.getElementById('nm-yr');
  if (yr && box) {
    var mark = el('line', { y1: T + '%', y2: B + '%', 'class': 'year-mark', 'stroke-width': '2.5' });
    mark.style.stroke = 'var(--red-ink,#B8391F)';
    mark.style.pointerEvents = 'none';
    svg.insertBefore(mark, line);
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
    var paint = function () {
      raf = 0;
      var y = +yr.value;
      var xp = n > 1 ? (y - first) * 100 / (n - 1) : 0;
      mark.setAttribute('x1', xp + '%'); mark.setAttribute('x2', xp + '%');
      yr.style.setProperty('--p', (hi > lo ? (y - lo) * 100 / (hi - lo) : 100) + '%');
      yr.setAttribute('aria-valuetext', String(y));
      out.textContent = y;
      txt.textContent = 'In ';
      var a = document.createElement('a');
      a.href = '/year/' + y + '/';
      a.textContent = y;
      txt.appendChild(a);
      txt.appendChild(document.createTextNode(sentence(y)));
      clearTimeout(timer);
      timer = setTimeout(function () { live.textContent = 'In ' + y + sentence(y); }, 700);
    };
    yr.addEventListener('input', function () { if (!raf) raf = requestAnimationFrame(paint); });
    paint();
    live.textContent = '';
    clearTimeout(timer);
  }

  svg.addEventListener('pointermove', function (e) { show(fromEvent(e)); });
  svg.addEventListener('pointerdown', function (e) { show(fromEvent(e)); });
  svg.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
  svg.setAttribute('tabindex', '0');
  svg.addEventListener('focus', function () { show(cur < 0 ? n - 1 : cur); });
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', function (e) {
    var step = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowLeft') { show(cur - step); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { show(cur + step); e.preventDefault(); }
    else if (e.key === 'Home') { show(0); e.preventDefault(); }
    else if (e.key === 'End') { show(n - 1); e.preventDefault(); }
    else if (e.key === 'Escape') { hide(); }
  });
})();
