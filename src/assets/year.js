// "How many babies got your name" box on /year/YYYY/ pages.
(function () {
  var box = document.getElementById('lookup');
  if (!box) return;
  var year = parseInt(box.getAttribute('data-year'), 10);
  var form = box.querySelector('form');
  var out = box.querySelector('.year-lookup-out');
  var cache = {};
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function at(start, arr, y) { return start && y >= start && y - start < arr.length ? arr[y - start] || 0 : 0; }
  function load(key) {
    if (!cache[key]) cache[key] = fetch('/data/search/' + key + '.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    return cache[key];
  }
  // Split shards (see scripts/lib/json.mjs): xx.json starts with "*" and holds only the top rows and
  // two-letter names; 3+ letter queries read xxx.json.
  function rowsFor(q) {
    return load(q.slice(0, 2)).then(function (rows) {
      if (rows.length && rows[0] === '*') return q.length >= 3 ? load(q.slice(0, 3)) : rows.slice(1);
      return rows;
    });
  }
  function say(html) { out.innerHTML = html; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = form.q.value.toLowerCase().replace(/[^a-z]/g, '');
    if (q.length < 2) { say('Type at least two letters.'); return; }
    say('Looking up...');
    rowsFor(q).then(function (rows) {
      var row = null;
      for (var i = 0; i < rows.length; i++) if (rows[i][0].toLowerCase() === q) { row = rows[i]; break; }
      var shown = row ? row[0] : q.charAt(0).toUpperCase() + q.slice(1);
      var f = row ? at(row[2], row[3], year) : 0;
      var m = row ? at(row[4], row[5], year) : 0;
      var link = row && row[1] ? ' <a href="/name/' + q + '/">See every year for ' + esc(shown) + '</a>.' : '';
      if (!f && !m) {
        say('No babies named ' + esc(shown) + ' are recorded for ' + year + '. Names given to fewer than 5 babies in a year are not included by SSA.' + link);
        return;
      }
      var total = f + m;
      var split = f && m ? ' (' + fmt(f) + ' girls and ' + fmt(m) + ' boys, as recorded by SSA)' : '';
      say('<strong>' + fmt(total) + ' ' + (total === 1 ? 'baby' : 'babies') + ' named ' + esc(shown) + ' were born in ' + year + '</strong>' + split + '.' + link);
    });
  });
})();
