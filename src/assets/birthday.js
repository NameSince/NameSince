/* NameSince birthday counter (§11). Uses the visitor's LOCAL date.
   Exact yearly counts say "were born"; month/day numbers are estimates and always say "about".
   (a) #bday-strip on home, from /data/birthday.json
   (b) #same-year picker on home (needs search.js for NS.lookup)
   (c) #bday box on name pages, from <script id="series">
   (d) home popularity curve switcher (.hm-tries pills, [data-curve-panel]) */
(function () {
  'use strict';
  var NS = (window.NS = window.NS || {});
  var NOTE = "Estimate: spreads each year's births evenly. Data: SSA baby names.";
  var STRIP_AGES = [18, 21, 30, 40, 50, 65, 100];
  var BOX_AGES = [18, 30, 40, 50];
  var now = new Date();
  var YEAR = now.getFullYear();

  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plural(n) { return /(s|x|z|ch|sh)$/i.test(n) ? n + 'es' : n + 's'; }
  function slug(n) { return String(n).toLowerCase().replace(/[^a-z]/g, ''); }
  function perDay(c) { return Math.round(c / 365); }
  function perMonth(c) { return Math.round(c / 12); }
  function share(text, url) {
    if (NS.shareButton) return NS.shareButton(text, url);
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'share-btn'; b.textContent = 'Share';
    b.setAttribute('data-share-text', text); if (url) b.setAttribute('data-share-url', url);
    return b;
  }
  function noteEl() { var p = document.createElement('p'); p.className = 'note'; p.textContent = NOTE; return p; }

  /* ---------- (a) Home strip ---------- */
  function strip(el) {
    fetch('/data/birthday.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.top) { el.innerHTML = ''; el.closest('.bday') && (el.closest('.bday').hidden = true); return; }
      var ul = document.createElement('ul');
      ul.className = 'bday-list';
      var n = 0;
      STRIP_AGES.forEach(function (age) {
        var by = YEAR - age;
        if (by > d.latestYear || by < d.firstYear) return;
        var top = (d.top[by] || []).map(function (p) { return [p[0], perDay(p[1])]; }).filter(function (p) { return p[1] >= 1; });
        if (!top.length) return;
        var shown = top.slice(0, 3);
        var li = document.createElement('li');
        li.className = 'bd-row';
        var rest = shown.slice(1).map(function (p) { return fmt(p[1]) + ' ' + esc(plural(p[0])); }).join(', ');
        var first = shown[0];
        li.innerHTML = '<a class="bd-a" href="/turning/' + age + '/">' +
          '<span class="bd-age c' + (n++ % 6) + '"><b>' + age + '</b><span class="bd-sr"> years old today: </span></span>' +
          '<span class="bd-txt">about <strong>' + fmt(first[1]) + ' ' + esc(plural(first[0])) + '</strong>' + (rest ? ', ' + rest : '') + (top.length > shown.length ? '…' : '') + '</span></a>';
        li.appendChild(share('About ' + fmt(first[1]) + ' ' + plural(first[0]) + ' turn ' + age + ' today. Happy birthday!', '/turning/' + age + '/'));
        ul.appendChild(li);
      });
      el.innerHTML = '';
      if (!ul.children.length) { el.innerHTML = '<p class="note">No birthday data for this year yet.</p>'; return; }
      el.appendChild(ul);
      el.appendChild(noteEl());
    }).catch(function () { el.innerHTML = '<p class="note">Birthday numbers could not load. Try again later.</p>'; });
  }

  /* ---------- (b) Born the same year as you ---------- */
  function sameYear(form) {
    var nameIn = form.querySelector('#same-name'), yearSel = form.querySelector('#same-year'), out = document.getElementById('same-out');
    if (!nameIn || !yearSel || !out) return;
    var yMin = +yearSel.getAttribute('data-min'), yMax = +yearSel.getAttribute('data-max');
    function clampY(v) { v = parseInt(v, 10); if (isNaN(v)) v = yMax; return Math.min(yMax, Math.max(yMin, v)); }
    form.querySelectorAll('[data-step]').forEach(function (b) {
      b.addEventListener('click', function () { yearSel.value = clampY(clampY(yearSel.value) + +b.getAttribute('data-step')); });
    });
    yearSel.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); yearSel.value = clampY(clampY(yearSel.value) + (e.key === 'ArrowUp' ? 1 : -1)); }
    });
    yearSel.addEventListener('blur', function () { if (yearSel.value.trim()) yearSel.value = clampY(yearSel.value); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var raw = nameIn.value.trim(), yv = parseInt(yearSel.value, 10);
      if (isNaN(yv) || yv < yMin || yv > yMax) { out.textContent = 'Type a birth year from ' + yMin + ' to ' + yMax + '.'; yearSel.focus(); return; }
      var y = yv;
      if (slug(raw).length < 2) { out.textContent = 'Type a first name of 2 or more letters.'; nameIn.focus(); return; }
      if (!NS.lookup) { out.textContent = 'Search is still loading. Try again in a moment.'; return; }
      out.textContent = 'Looking…';
      NS.lookup(raw).then(function (it) {
        var nice = it ? it.name : raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
        var c = it ? NS.yearCount(it, y) : 0;
        if (!c) {
          out.innerHTML = 'No babies named <b>' + esc(nice) + '</b> are in the ' + y + ' records. <span class="note">SSA leaves out names given to fewer than 5 babies in a year.</span>';
          return;
        }
        var f = NS.yearCount(it, y, 'F'), m = NS.yearCount(it, y, 'M');
        var link = it.hasPage ? '/name/' + it.slug + '/' : '/?q=' + encodeURIComponent(it.name) + '#search';
        var split = (f && m) ? '<br><span class="note">' + fmt(f) + ' girls and ' + fmt(m) + ' boys, as recorded by SSA.</span>' : '';
        out.innerHTML = '<span class="big">' + fmt(c) + '</span> ' + (c === 1 ? 'baby' : 'babies') + ' named <a href="' + link + '">' + esc(it.name) + '</a> ' + (c === 1 ? 'was' : 'were') + ' born in ' + y + '.' + split + ' ';
        out.appendChild(share(fmt(c) + ' babies named ' + it.name + ' were born in ' + y + '. Born the same year as you?', link));
      });
    });
  }

  /* ---------- (c) Name page box ---------- */
  function box(el) {
    var s = document.getElementById('series');
    if (!s) return;
    var d; try { d = JSON.parse(s.textContent); } catch (e) { return; }
    var name = el.getAttribute('data-name') || (document.querySelector('h1') || {}).textContent || '';
    name = name.trim();
    var pl = plural(name);
    var url = location.pathname;
    function count(y) {
      var i = y - d.first;
      return ((d.F && d.F[i]) || 0) + ((d.M && d.M[i]) || 0);
    }
    var grid = document.createElement('div');
    grid.className = 'bday-grid';
    var shownAges = [];
    BOX_AGES.forEach(function (age) {
      var by = YEAR - age, c = count(by);
      if (!c) return;
      shownAges.push(age);
      var day = perDay(c), month = perMonth(c);
      var item = document.createElement('div');
      item.className = 'bday-item';
      item.innerHTML = '<h3>Turning ' + age + ' in ' + YEAR + '</h3>' +
        '<p><b>' + fmt(c) + '</b> ' + (c === 1 ? 'baby' : 'babies') + ' named ' + esc(name) + ' ' + (c === 1 ? 'was' : 'were') + ' born in ' + by + '.</p>' +
        '<p>About ' + fmt(month) + ' this month, ' + (day >= 1 ? 'about ' + fmt(day) + ' today.' : 'fewer than 1 a day on average.') + '</p>';
      var text = day >= 1 ? 'About ' + fmt(day) + ' ' + pl + ' turn ' + age + ' today. Happy birthday!'
        : fmt(c) + ' babies named ' + name + ' were born in ' + by + ' and turn ' + age + ' this year.';
      item.appendChild(share(text, url));
      grid.appendChild(item);
    });
    if (!shownAges.length) { el.hidden = true; return; }
    el.innerHTML = '';
    var h = document.createElement('h2');
    h.textContent = pl + ' turning ' + shownAges.join(', ').replace(/, (\d+)$/, ' and $1') + ' this year';
    el.appendChild(h);
    el.appendChild(grid);
    el.appendChild(noteEl());
    el.hidden = false;
  }

  /* ---------- (d) Home popularity curve: try-name pills switch the panel ---------- */
  function curves() {
    var pills = document.querySelectorAll('.hm-tries [data-curve]');
    var panels = document.querySelectorAll('[data-curve-panel]');
    if (!pills.length || !panels.length) return;
    Array.prototype.forEach.call(pills, function (p) {
      p.setAttribute('role', 'button');
      p.setAttribute('aria-pressed', p.classList.contains('on') ? 'true' : 'false');
      p.setAttribute('aria-controls', 'hm-curve');
      p.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); p.click(); } });
      p.addEventListener('click', function (e) {
        e.preventDefault();
        var k = p.getAttribute('data-curve');
        Array.prototype.forEach.call(pills, function (q) {
          var on = q === p; q.classList.toggle('on', on); q.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        Array.prototype.forEach.call(panels, function (c) { c.hidden = c.getAttribute('data-curve-panel') !== k; });
      });
    });
  }

  function init() {
    var a = document.getElementById('bday-strip'); if (a) strip(a);
    var b = document.getElementById('same-form'); if (b) sameYear(b);
    var c = document.getElementById('bday'); if (c) box(c);
    curves();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
