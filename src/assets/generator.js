/* NameSince name generators (§12). Rule-based, no AI. Data: /data/gen/*.json and /data/search/xx.json. */
(function () {
  'use strict';
  var root = document.getElementById('gen-root');
  if (!root) return;
  var FIRST = parseInt(root.getAttribute('data-first'), 10) || 1880;
  var LATEST = parseInt(root.getAttribute('data-latest'), 10) || 2025;
  var SEXW = { F: 'girls', M: 'boys' };
  var SEX1 = { F: 'girl', M: 'boy' };
  var SAVE_KEY = 'ns-saved-names';
  var N = 8; // suggestions per shuffle
  var common = null;
  var cache = {};

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function sample(a, n) { return shuffle(a.slice()).slice(0, n); }
  function clean(s) { return String(s || '').replace(/[^A-Za-z]/g, ''); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); }
  function babies(n, sex) { return fmt(n) + ' ' + (n === 1 ? SEX1[sex] : SEXW[sex]); }

  function getJSON(url) {
    if (!cache[url]) {
      cache[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
      cache[url].catch(function () { delete cache[url]; });
    }
    return cache[url];
  }

  // ---- search shards: [name, hasPage, fStart, fCounts, mStart, mCounts]
  var shardMaps = {};
  // A shard whose first row is "*" is split (scripts/lib/json.mjs): names of 3+ letters are in the xxx shard.
  function shard(key) {
    if (!/^[a-z]{2,3}$/.test(key)) return Promise.resolve({});
    if (shardMaps[key]) return Promise.resolve(shardMaps[key]);
    return getJSON('/data/search/' + key + '.json').then(function (rows) {
      var m = {};
      if (rows.length && rows[0] === '*') { m['*'] = 1; rows = rows.slice(1); }
      for (var i = 0; i < rows.length; i++) m[rows[i][0].toLowerCase()] = rows[i];
      return (shardMaps[key] = m);
    }, function (e) { if (String(e.message) === '404') return (shardMaps[key] = {}); throw e; });
  }
  function rowOf(k) {
    return shard(k.slice(0, 2)).then(function (m) {
      if (m['*'] && k.length >= 3) return shard(k.slice(0, 3)).then(function (m3) { return m3[k] || null; });
      return m[k] || null;
    });
  }
  function lookup(name) {
    return rowOf(name.toLowerCase()).then(function (r) { return r ? info(r) : null; });
  }
  function series(start, counts) {
    var o = { total: 0, latest: 0, peakYear: 0, peak: 0, first: start || 0 };
    for (var i = 0; i < counts.length; i++) {
      o.total += counts[i];
      if (counts[i] > o.peak) { o.peak = counts[i]; o.peakYear = start + i; }
    }
    if (start && start + counts.length - 1 === LATEST) o.latest = counts[counts.length - 1];
    return o;
  }
  function info(row) {
    var F = series(row[2], row[3]), M = series(row[4], row[5]);
    return { name: row[0], page: row[1], F: F, M: M, dom: F.total >= M.total ? 'F' : 'M', total: F.total + M.total };
  }

  // ---- links
  function href(name, page) {
    return page ? '/name/' + encodeURIComponent(name.toLowerCase()) + '/' : '/?q=' + encodeURIComponent(name) + '#search';
  }
  function link(name, page) { return '<a href="' + esc(href(name, page)) + '">' + esc(name) + '</a>'; }

  // ---- saved list (localStorage only)
  function loadSaved() { try { var a = JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'); return Array.isArray(a) ? a.filter(validItem) : []; } catch (e) { return []; } }
  function validItem(it) { return it && typeof it.n === 'string' && /^[A-Za-z]{2,20}( [A-Za-z]{2,20})?$/.test(it.n) && (it.s === 'F' || it.s === 'M' || it.s === ''); }
  var saved = loadSaved();
  function keyOf(n, s) { return n.toLowerCase() + '|' + s; }
  function isSaved(n, s) { for (var i = 0; i < saved.length; i++) if (keyOf(saved[i].n, saved[i].s) === keyOf(n, s)) return true; return false; }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); } catch (e) { /* private mode */ } }
  function toggleSave(n, s) {
    if (isSaved(n, s)) saved = saved.filter(function (it) { return keyOf(it.n, it.s) !== keyOf(n, s); });
    else if (saved.length < 100) saved.push({ n: n, s: s });
    persist(); renderSaved(); syncHearts();
  }
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>';
  function heart(n, s) {
    var on = isSaved(n, s);
    return '<button type="button" class="gen-heart" data-n="' + esc(n) + '" data-s="' + s + '" aria-pressed="' + on + '" aria-label="Save ' + esc(n) + '">' + HEART + '</button>';
  }
  function syncHearts() {
    var bs = document.querySelectorAll('.gen-heart');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', String(isSaved(bs[i].getAttribute('data-n'), bs[i].getAttribute('data-s'))));
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.gen-heart');
    if (b) toggleSave(b.getAttribute('data-n'), b.getAttribute('data-s'));
  });

  function item(nameHtml, note, n, s) {
    return '<li><div class="gen-item"><span class="gen-name">' + nameHtml + '</span><span class="gen-note">' + note + '</span></div>' + heart(n, s) + '</li>';
  }
  function out(sec, html, msg) {
    var ul = sec.querySelector('.gen-list');
    ul.innerHTML = html || '<li class="gen-msg">' + (msg || 'No names match. Try a different filter.') + '</li>';
  }
  function err(sec) { out(sec, '', 'Could not load the data. Check your connection and try again.'); }
  function latestText(n, sex, name) {
    return n ? babies(n, sex) + ' named ' + esc(name) + ' were born in ' + LATEST
      : 'Fewer than 5 ' + SEXW[sex] + ' named ' + esc(name) + ' in ' + LATEST + ' (SSA does not list them)';
  }
  function lenOk(name, len) {
    if (!len) return true;
    var p = len.split('-'), l = name.length;
    return l >= +p[0] && l <= +p[1];
  }
  function sexOf(form) { var r = form.querySelector('input[name="sex"]:checked'); return r ? r.value : 'F'; }

  // ---- 1. vintage revival  row: [name, bestRank, rankYear, peakYear, peakCount, latest, hasPage]
  function vintage(sec) {
    var f = sec.querySelector('form'), sex = sexOf(f), letter = f.letter.value, len = f.len.value;
    var pool = common.vintage[sex].filter(function (r) { return (!letter || r[0].charAt(0).toLowerCase() === letter) && lenOk(r[0], len); });
    out(sec, sample(pool, N).map(function (r) {
      return item(link(r[0], r[6]), latestText(r[5], sex, r[0]) + '. Peaked in ' + r[3] + ' with ' + babies(r[4], sex) + ' born; ranked #' + r[1] + ' in ' + r[2] + '.', r[0], sex);
    }).join(''));
  }

  // ---- 2. first + middle
  function syllables(n) {
    n = n.toLowerCase();
    var g = n.match(/[aeiouy]+/g) || [], c = g.length;
    if (c > 1 && /[^aeiouy]e$/.test(n)) c--;
    return Math.max(1, c);
  }
  var SAME = { c: 'k', k: 'k', q: 'k', s: 's', z: 's' };
  function flows(first, mid) {
    var f = first.toLowerCase(), m = mid.toLowerCase();
    if (!f || !m || f === m || f.charAt(0) === m.charAt(0)) return false;
    if (syllables(f) === syllables(m)) return false;
    var end = /[^aeiouy]e$/.test(f) && f.length > 3 ? f.charAt(f.length - 2) : f.charAt(f.length - 1);
    var start = m.charAt(0);
    if (/[aeiouy]/.test(end) && /[aeiou]/.test(start)) return false; // Emma Anne
    if (end === start || (SAME[end] && SAME[end] === SAME[start])) return false; // James Sawyer
    return true;
  }
  function midNote(r, sex) { return esc(r[0]) + ' peaked in ' + r[1] + ' with ' + babies(r[2], sex) + ' born (' + fmt(r[3]) + ' in ' + LATEST + ')'; }
  function combo(sec) {
    var f = sec.querySelector('form'), sex = sexOf(f), typed = clean(f.first.value);
    var mids = common.combo.mid[sex], rows = [];
    if (typed.length >= 2) {
      var first = cap(typed);
      var ok = mids.filter(function (m) { return flows(first, m[0]); });
      lookup(first).then(function (inf) {
        var page = inf ? inf.page : 0;
        var fn = inf ? (inf[sex].latest ? babies(inf[sex].latest, sex) + ' named ' + esc(inf.name) + ' were born in ' + LATEST : esc(inf.name) + ' is in the SSA data') : esc(first) + ' is not in the SSA data';
        out(sec, sample(ok, N).map(function (m) {
          var full = (inf ? inf.name : first) + ' ' + m[0];
          return item((inf ? link(inf.name, page) : esc(first)) + ' ' + link(m[0], m[4]), fn + '. ' + midNote(m, sex) + '.', full, sex);
        }).join(''), 'No middle names fit those rules with ' + esc(first) + '.');
      }, function () { err(sec); });
      return;
    }
    var firsts = sample(common.combo.first[sex], 40);
    for (var i = 0; i < firsts.length && rows.length < N; i++) {
      var fr = firsts[i];
      var ok2 = mids.filter(function (m) { return flows(fr[0], m[0]); });
      if (!ok2.length) continue;
      var m = ok2[rnd(ok2.length)];
      rows.push(item(link(fr[0], fr[2]) + ' ' + link(m[0], m[4]), babies(fr[1], sex) + ' named ' + esc(fr[0]) + ' were born in ' + LATEST + '. ' + midNote(m, sex) + '.', fr[0] + ' ' + m[0], sex));
    }
    out(sec, rows.join(''));
  }

  // ---- 3. blend
  function totalNote(inf) {
    var parts = [];
    ['F', 'M'].forEach(function (s) {
      if (inf[s].total) parts.push(babies(inf[s].total, s) + ' since ' + inf[s].first + (inf[s].latest ? ' (' + fmt(inf[s].latest) + ' in ' + LATEST + ')' : ''));
    });
    return parts.join(', ') + ' were born, as recorded by SSA';
  }
  function blend(sec) {
    var f = sec.querySelector('form'), a = clean(f.a.value).toLowerCase(), b = clean(f.b.value).toLowerCase();
    if (a.length < 2 || b.length < 2) { out(sec, '', 'Type two names, each at least 2 letters.'); return; }
    var cand = {};
    function add(x, y) {
      for (var i = 2; i <= x.length; i++) for (var j = 1; j < y.length; j++) {
        var c = x.slice(0, i) + y.slice(j);
        if (c.length >= 3 && c.length <= 15 && c !== a && c !== b) cand[c] = 1;
      }
    }
    add(a, b); add(b, a);
    out(sec, '', 'Checking blends against the SSA data…');
    Promise.all(Object.keys(cand).map(function (c) { return rowOf(c); })).then(function (rows) {
      var found = [];
      rows.forEach(function (r) { if (r) found.push(info(r)); });
      found.sort(function (x, y) { return y.total - x.total; });
      out(sec, found.slice(0, 12).map(function (inf) {
        return item(link(inf.name, inf.page), totalNote(inf) + '.', inf.name, inf.dom);
      }).join(''), 'None of the blends of ' + esc(cap(a)) + ' and ' + esc(cap(b)) + ' are in the SSA data. Try other names.');
    }, function () { err(sec); });
  }

  // ---- 4. siblings  sib row: [name, peakYear, peakCount, latest, hasPage]
  function sibling(sec) {
    var f = sec.querySelector('form'), n = clean(f.name.value);
    if (n.length < 2) { out(sec, '', 'Type a name, at least 2 letters.'); return; }
    out(sec, '', 'Looking up ' + esc(cap(n)) + '…');
    lookup(n).then(function (inf) {
      if (!inf) { out(sec, '', esc(cap(n)) + ' is not in the SSA data (names given to fewer than 5 babies in a year are not included). Check the spelling.'); return; }
      var sex = inf.dom, py = inf[sex].peakYear, pc = inf[sex].peak, B = common.sibBucket;
      var buckets = common.sibBuckets.filter(function (s) { return s + B - 1 >= py - 5 && s <= py + 5; });
      return Promise.all(buckets.map(function (s) { return getJSON('/data/gen/sib-' + s + '.json'); })).then(function (files) {
        var pool = [];
        files.forEach(function (d) {
          d[sex].forEach(function (r) {
            if (Math.abs(r[1] - py) <= 5 && r[2] >= pc * 0.5 && r[2] <= pc * 2 && r[0].toLowerCase() !== inf.name.toLowerCase()) {
              pool.push({ r: r, score: Math.abs(r[1] - py) / 5 + Math.abs(Math.log(r[2] / pc) / Math.LN2) });
            }
          });
        });
        pool.sort(function (x, y) { return x.score - y.score; });
        var head = '<li class="gen-msg">' + link(inf.name, inf.page) + ' (mostly ' + SEXW[sex] + ') peaked in ' + py + ' with ' + babies(pc, sex) + ' born. These names peaked between ' + (py - 5) + ' and ' + (py + 5) + ' at a similar level.</li>';
        var rows = sample(pool.slice(0, 48), N).map(function (p) {
          var r = p.r;
          return item(link(r[0], r[4]), 'Peaked in ' + r[1] + ' with ' + babies(r[2], sex) + ' born; ' + fmt(r[3]) + ' in ' + LATEST + '.', r[0], sex);
        });
        out(sec, rows.length ? head + rows.join('') : '', 'No names peaked near ' + py + ' at a similar level. ' + esc(inf.name) + ' peaked with ' + babies(pc, sex) + '.');
      });
    }).catch(function () { err(sec); });
  }

  // ---- 5. rare  row: [name, latest, firstYear, hasPage]
  function rare(sec) {
    var f = sec.querySelector('form'), sex = sexOf(f), letter = f.letter.value, len = f.len.value, picked = '';
    if (!letter) {
      var tot = 0, ls = common.rareLetters;
      ls.forEach(function (l) { tot += l[sex === 'F' ? 1 : 2]; });
      var x = rnd(tot || 1);
      for (var i = 0; i < ls.length; i++) { x -= ls[i][sex === 'F' ? 1 : 2]; if (x < 0) { letter = ls[i][0]; break; } }
      picked = letter;
    }
    if (!common.rareLetters.some(function (l) { return l[0] === letter; })) { out(sec, ''); return; }
    getJSON('/data/gen/rare-' + letter + '.json').then(function (d) {
      var pool = d[sex].filter(function (r) { return lenOk(r[0], len); });
      var head = picked ? '<li class="gen-msg">Starting with ' + picked.toUpperCase() + ' (picked at random; choose a letter above).</li>' : '';
      var rows = sample(pool, N).map(function (r) {
        return item(link(r[0], r[3]), babies(r[1], sex) + ' named ' + esc(r[0]) + ' were born in ' + LATEST + '. First recorded for ' + SEXW[sex] + ' in ' + r[2] + '.', r[0], sex);
      });
      out(sec, rows.length ? head + rows.join('') : '');
    }, function () { err(sec); });
  }

  // ---- 6. state  row: [name, sex, stateCount, prevStateCount, nationalLatest, hasPage]
  function state(sec) {
    var f = sec.querySelector('form'), code = f.state.value, r = f.querySelector('input[name="sex"]:checked'), sex = r ? r.value : '';
    var st = null;
    common.states.forEach(function (s) { if (s[0] === code) st = s; });
    if (!st) { out(sec, ''); return; }
    var pool = st[3].filter(function (x) { return !sex || x[1] === sex; });
    out(sec, sample(pool, N).sort(function (a, b) { return (b[2] - b[3]) - (a[2] - a[3]); }).map(function (x) {
      return item(link(x[0], x[5]), babies(x[2], x[1]) + ' named ' + esc(x[0]) + ' were born in ' + esc(st[1]) + ' in ' + LATEST + ', up from ' + (x[3] ? fmt(x[3]) : 'fewer than 5 (not listed by SSA)') + ' in ' + (LATEST - 1) + ' (' + fmt(x[4]) + ' ' + SEXW[x[1]] + ' in the US).', x[0], x[1]);
    }).join(''), 'No names in ' + esc(st[1]) + ' fit this rule for ' + (sex ? SEXW[sex] : 'this choice') + '.');
  }

  var GEN = { vintage: vintage, combo: combo, blend: blend, sibling: sibling, rare: rare, state: state };

  // ---- saved + shared lists
  function listHash(items) { return '#list=' + items.map(function (it) { return encodeURIComponent(it.n) + (it.s ? '.' + it.s : ''); }).join(','); }
  function parseHash() {
    var m = /^#list=(.*)$/.exec(location.hash);
    if (!m) return null;
    var outl = [];
    m[1].split(',').slice(0, 100).forEach(function (p) {
      var q = /^(.*?)(?:\.([FM]))?$/.exec(p), n = '';
      try { n = decodeURIComponent(q[1]); } catch (e) { return; }
      var it = { n: n.replace(/\s+/g, ' ').trim(), s: q[2] || '' };
      if (validItem(it)) outl.push(it);
    });
    return outl;
  }
  function renderList(ul, items, removable) {
    if (!items.length) { ul.innerHTML = ''; return; }
    ul.innerHTML = items.map(function (it, i) { return '<li data-i="' + i + '"><div class="gen-item"><span class="gen-name">' + esc(it.n) + '</span><span class="gen-note">Looking up…</span></div>' + heart(it.n, it.s) + '</li>'; }).join('');
    items.forEach(function (it, i) {
      var parts = it.n.split(' ');
      Promise.all(parts.map(lookup)).then(function (infs) {
        var li = ul.querySelector('li[data-i="' + i + '"]');
        if (!li) return;
        li.querySelector('.gen-name').innerHTML = parts.map(function (p, k) { return infs[k] ? link(infs[k].name, infs[k].page) : esc(p); }).join(' ');
        li.querySelector('.gen-note').innerHTML = infs.map(function (inf, k) {
          if (!inf) return esc(parts[k]) + ': not in the SSA data';
          var s = it.s && inf[it.s].total ? it.s : inf.dom;
          return (parts.length > 1 ? esc(inf.name) + ': ' : '') + latestText(inf[s].latest, s, inf.name) + '; peaked in ' + inf[s].peakYear;
        }).join('. ') + '.';
      }, function () {});
    });
  }
  var savedSec = document.getElementById('saved');
  function renderSaved() {
    renderList(savedSec.querySelector('.gen-list'), saved, true);
    savedSec.querySelector('.gen-empty').hidden = saved.length > 0;
    var sh = document.getElementById('saved-share'), cl = document.getElementById('saved-clear');
    sh.hidden = cl.hidden = !saved.length;
    sh.setAttribute('data-share-url', '/generator/' + listHash(saved));
    sh.setAttribute('data-share-text', 'My baby name list: ' + saved.map(function (it) { return it.n; }).join(', '));
  }
  document.getElementById('saved-clear').addEventListener('click', function () {
    if (!window.confirm('Remove all saved names from this device?')) return;
    saved = []; persist(); renderSaved(); syncHearts();
  });
  var sharedSec = document.getElementById('shared'), sharedItems = [];
  function showShared() {
    sharedItems = parseHash() || [];
    sharedSec.hidden = !sharedItems.length;
    if (sharedItems.length) renderList(sharedSec.querySelector('.gen-list'), sharedItems, false);
  }
  document.getElementById('shared-save').addEventListener('click', function () {
    sharedItems.forEach(function (it) { if (!isSaved(it.n, it.s) && saved.length < 100) saved.push(it); });
    persist(); renderSaved(); syncHearts();
  });
  window.addEventListener('hashchange', showShared);

  // ---- jump pills: mark the one picked (or the section in the address bar)
  var pills = document.querySelectorAll('.gen-jump .pill');
  function markPill(id) {
    for (var i = 0; i < pills.length; i++) {
      var on = pills[i].getAttribute('href') === '#' + id;
      pills[i].classList.toggle('on', on);
      if (on) pills[i].setAttribute('aria-current', 'true'); else pills[i].removeAttribute('aria-current');
    }
  }
  for (var pi = 0; pi < pills.length; pi++) pills[pi].addEventListener('click', function () { markPill(this.getAttribute('href').slice(1)); });
  if (/^#[a-z]+$/.test(location.hash) && document.querySelector('.gen-jump .pill[href="' + location.hash + '"]')) markPill(location.hash.slice(1));

  // ---- wiring
  Object.keys(GEN).forEach(function (id) {
    var sec = document.getElementById(id);
    if (!sec) return;
    var f = sec.querySelector('form');
    f.addEventListener('submit', function (e) { e.preventDefault(); if (common) GEN[id](sec); });
    if (id === 'vintage' || id === 'rare' || id === 'state') {
      f.addEventListener('change', function () { if (common) GEN[id](sec); });
    }
    if (id === 'combo') f.addEventListener('change', function (e) { if (common && e.target.name === 'sex') combo(sec); });
  });
  showShared();
  renderSaved();
  getJSON('/data/gen/common.json').then(function (d) {
    common = d;
    if (!d.states) { var s = document.getElementById('state'); if (s) s.hidden = true; }
    ['vintage', 'combo', 'rare', 'state'].forEach(function (id) { var sec = document.getElementById(id); if (sec && !sec.hidden) GEN[id](sec); });
    ['blend', 'sibling'].forEach(function (id) { out(document.getElementById(id), '', id === 'blend' ? 'Type two names to see real blends.' : 'Type a name to see sibling ideas.'); });
  }, function () { Object.keys(GEN).forEach(function (id) { var s = document.getElementById(id); if (s) err(s); }); });
})();
