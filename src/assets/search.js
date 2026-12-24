/* NameSince big search: accessible combobox over /data/search/{xx}.json shards.
   Shard rows: [name, hasPage(0|1), fStart, fCounts[], mStart, mCounts[]], sorted by total desc.
   Exposes window.NS.lookup(name) -> Promise<info|null>, window.NS.search(q), window.NS.yearCount(info, year). */
(function () {
  'use strict';
  var NS = (window.NS = window.NS || {});
  var cache = {};
  var MAX = 8;

  function clean(s) { return String(s || '').toLowerCase().replace(/[^a-z]/g, ''); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function shard(key) {
    if (!cache[key]) {
      cache[key] = fetch('/data/search/' + key + '.json')
        .then(function (r) { return r.ok ? r.json() : []; })
        .catch(function () { delete cache[key]; return []; });
    }
    return cache[key];
  }

  // Split shards (see scripts/lib/json.mjs): xx.json starts with "*" and holds only the top rows and
  // two-letter names; 3+ letter queries read xxx.json.
  function rowsFor(q) {
    return shard(q.slice(0, 2)).then(function (rows) {
      if (rows.length && rows[0] === '*') return q.length >= 3 ? shard(q.slice(0, 3)) : rows.slice(1);
      return rows;
    });
  }

  function sum(a) { var t = 0; for (var i = 0; i < a.length; i++) t += a[i]; return t; }

  // Turn a shard row into a friendlier object.
  function info(row) {
    var fS = row[2], f = row[3] || [], mS = row[4], m = row[5] || [];
    var first = Infinity, last = -Infinity;
    if (f.length) { first = Math.min(first, fS); last = Math.max(last, fS + f.length - 1); }
    if (m.length) { first = Math.min(first, mS); last = Math.max(last, mS + m.length - 1); }
    var tf = sum(f), tm = sum(m), peakY = 0, peakC = 0;
    for (var y = first; y <= last; y++) {
      var c = at(f, fS, y) + at(m, mS, y);
      if (c > peakC) { peakC = c; peakY = y; }
    }
    return { name: row[0], slug: clean(row[0]), hasPage: !!row[1], fStart: fS, F: f, mStart: mS, M: m, totalF: tf, totalM: tm, total: tf + tm, first: first, last: last, peakYear: peakY, peakCount: peakC };
  }
  function at(arr, start, y) { var i = y - start; return i >= 0 && i < arr.length ? arr[i] : 0; }
  NS.yearCount = function (inf, y, sex) {
    var f = at(inf.F, inf.fStart, y), m = at(inf.M, inf.mStart, y);
    return sex === 'F' ? f : sex === 'M' ? m : f + m;
  };

  NS.lookup = function (name) {
    var c = clean(name);
    if (c.length < 2) return Promise.resolve(null);
    return rowsFor(c).then(function (rows) {
      for (var i = 0; i < rows.length; i++) if (clean(rows[i][0]) === c) return info(rows[i]);
      return null;
    });
  };

  var root = document.getElementById('search');
  var input = document.getElementById('q');
  var list = document.getElementById('suggest');
  var out = document.getElementById('result');
  if (!root || !input || !list) { NS.search = function (q) { location.href = '/?q=' + encodeURIComponent(q) + '#search'; }; return; }

  var FIRST = +root.getAttribute('data-first') || 1880;
  var LATEST = +root.getAttribute('data-latest') || 0;
  var items = [], active = -1, seq = 0;

  function setExpanded(open) {
    list.hidden = !open;
    input.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open) { active = -1; input.removeAttribute('aria-activedescendant'); }
  }

  function renderList(q) {
    list.innerHTML = '';
    if (!items.length) { setExpanded(false); return; }
    items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.id = 'sg-' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
      var n = it.name, k = q.length;
      li.innerHTML = '<span class="nm"><mark>' + esc(n.slice(0, k)) + '</mark>' + esc(n.slice(k)) + '</span><span class="n">' + fmt(it.total) + ' babies</span>';
      li.addEventListener('mousedown', function (e) { e.preventDefault(); });
      li.addEventListener('click', function () { choose(it); });
      list.appendChild(li);
    });
    setExpanded(true);
  }

  function highlight(i) {
    var lis = list.children;
    if (active >= 0 && lis[active]) lis[active].setAttribute('aria-selected', 'false');
    active = i;
    if (i >= 0 && lis[i]) {
      lis[i].setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', lis[i].id);
      lis[i].scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  function onInput() {
    var q = clean(input.value), my = ++seq;
    if (q.length < 2) { items = []; renderList(q); return; }
    rowsFor(q).then(function (rows) {
      if (my !== seq) return;
      items = [];
      for (var i = 0; i < rows.length && items.length < MAX; i++) {
        if (clean(rows[i][0]).indexOf(q) === 0) items.push(info(rows[i]));
      }
      renderList(q);
    });
  }

  function choose(it) {
    setExpanded(false);
    input.value = it.name;
    if (it.hasPage) { location.href = '/name/' + it.slug + '/'; return; }
    renderCard(it);
  }

  function sparkline(it) {
    var lo = FIRST, hi = Math.max(LATEST, it.last), w = 300, h = 56, pad = 3;
    var max = 1, y;
    for (y = lo; y <= hi; y++) max = Math.max(max, at(it.F, it.fStart, y), at(it.M, it.mStart, y));
    function pts(arr, start) {
      if (!arr.length) return '';
      var p = [];
      for (y = lo; y <= hi; y++) {
        var x = ((y - lo) / Math.max(1, hi - lo)) * w;
        var v = h - pad - (at(arr, start, y) / max) * (h - pad * 2);
        p.push(x.toFixed(1) + ',' + v.toFixed(1));
      }
      return p.join(' ');
    }
    var f = pts(it.F, it.fStart), m = pts(it.M, it.mStart);
    return '<div class="spark-wrap"><svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="Babies named ' + esc(it.name) + ' per year, ' + lo + ' to ' + hi + '">' +
      '<line class="base" x1="0" x2="' + w + '" y1="' + (h - pad) + '" y2="' + (h - pad) + '" vector-effect="non-scaling-stroke"/>' +
      (f ? '<polyline class="girls" points="' + f + '" vector-effect="non-scaling-stroke"/>' : '') +
      (m ? '<polyline class="boys" points="' + m + '" vector-effect="non-scaling-stroke"/>' : '') +
      '</svg><div class="spark-axis"><span>' + lo + '</span><span>' + hi + '</span></div></div>';
  }

  function renderCard(it) {
    if (!out) return;
    var latest = LATEST || it.last;
    var lc = NS.yearCount(it, latest);
    var text = fmt(it.total) + ' babies named ' + it.name + ' were born in the US since ' + it.first + ' (SSA baby names).';
    out.innerHTML =
      '<article class="result-card" aria-label="' + esc(it.name) + '">' +
      '<span class="kicker">Name card</span>' +
      '<h2>' + esc(it.name) + '</h2>' +
      '<p class="sub">' + fmt(it.total) + ' ' + (it.total === 1 ? 'baby' : 'babies') + ' named ' + esc(it.name) + ' since ' + it.first + ', from Social Security card applications.</p>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + fmt(it.total) + '</b><span>babies since ' + it.first + '</span></div>' +
      '<div class="stat"><b>' + it.peakYear + '</b><span>peak year (' + fmt(it.peakCount) + ' babies)</span></div>' +
      '<div class="stat"><b>' + fmt(lc) + '</b><span>babies in ' + latest + '</span></div>' +
      '<div class="stat"><b>' + (it.last - it.first + 1) + '</b><span>years on record</span></div>' +
      '</div>' +
      '<p class="split"><span class="girls-t">Girls: <b>' + fmt(it.totalF) + '</b></span><span class="boys-t">Boys: <b>' + fmt(it.totalM) + '</b></span><span class="note">as recorded by SSA</span></p>' +
      sparkline(it) +
      '<div class="foot"><p class="note">Spelling variants are counted separately. Names given to fewer than 5 babies in a year are not included by SSA.</p></div>' +
      '</article>';
    var foot = out.querySelector('.foot');
    if (NS.shareButton) foot.appendChild(NS.shareButton(text, '/?q=' + encodeURIComponent(it.name) + '#search'));
  }

  function renderNone(q) {
    if (!out) return;
    var nice = q.charAt(0).toUpperCase() + q.slice(1);
    out.innerHTML = '<article class="result-card none"><h2>No records for ' + esc(nice) + '</h2>' +
      '<p>SSA leaves out names given to fewer than 5 babies in a year, so very rare names do not show up.</p>' +
      '<p class="note">Spelling matters: try a common spelling, or pick from the suggestions as you type.</p></article>';
  }

  // Full search: exact name -> page or card; otherwise "no records".
  NS.search = function (raw) {
    var q = clean(raw);
    if (q.length < 2) { if (out) out.innerHTML = ''; return; }
    setExpanded(false);
    NS.lookup(q).then(function (it) {
      if (!it) return renderNone(q);
      if (it.hasPage) { location.href = '/name/' + it.slug + '/'; return; }
      input.value = it.name;
      renderCard(it);
    });
  };

  input.addEventListener('input', onInput);
  input.addEventListener('keydown', function (e) {
    var open = !list.hidden && items.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) { onInput(); return; } highlight((active + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (open) highlight(active <= 0 ? items.length - 1 : active - 1); }
    else if (e.key === 'Escape') { if (open) { e.preventDefault(); setExpanded(false); } else input.value = ''; }
    else if (e.key === 'Enter') {
      if (open && active >= 0) { e.preventDefault(); choose(items[active]); }
    }
  });
  input.addEventListener('blur', function () { setTimeout(function () { setExpanded(false); }, 120); });
  input.addEventListener('focus', function () { if (items.length && clean(input.value).length >= 2) setExpanded(true); });
  var form = input.form;
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); NS.search(input.value); });

  // ?q= from the header form or nameLink fallback.
  var q0 = new URLSearchParams(location.search).get('q');
  if (q0) {
    input.value = q0;
    NS.search(q0);
  }
})();
