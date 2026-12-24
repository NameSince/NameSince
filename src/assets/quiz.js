// Guess-the-decade quiz. Data: /data/quiz.json = [[name, peakDecade, total], ...]
(function () {
  var root = document.getElementById('quiz');
  if (!root) return;
  var stage = root.querySelector('.quiz-stage');
  var scoreEl = document.getElementById('quiz-score');
  var totalEl = document.getElementById('quiz-total');
  var first = parseInt(root.getAttribute('data-first'), 10) || 1880;
  var latest = parseInt(root.getAttribute('data-latest'), 10) || 2025;
  var minD = Math.floor(first / 10) * 10, maxD = Math.floor(latest / 10) * 10;
  var BGS = ['var(--surface)', 'var(--tint-yellow)', 'var(--tint-pink)', 'var(--tint-mint)'];
  var CHECK = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>';
  var CROSS = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var pool = [], qs = [], res = [], idx = 0, score = 0;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function choices(d) {
    var opts = [d], tries = 0;
    while (opts.length < 4 && tries++ < 200) {
      var off = (Math.floor(Math.random() * 7) - 3) * 10;
      var c = d + off;
      if (off && c >= minD && c <= maxD && opts.indexOf(c) < 0) opts.push(c);
    }
    for (var x = minD; opts.length < 4 && x <= maxD; x += 10) if (opts.indexOf(x) < 0) opts.push(x);
    return shuffle(opts);
  }
  function setScore() {
    if (scoreEl) scoreEl.textContent = score;
    if (totalEl) totalEl.textContent = qs.length || 5;
  }
  function dots() {
    var s = '<div class="qz-dots" aria-hidden="true">';
    for (var i = 0; i < qs.length; i++) {
      var st = i < res.length ? (res[i] ? 'ok' : 'no') : (i === idx ? 'now' : '');
      s += '<span class="qz-dot' + (st ? ' qz-' + st : '') + '"></span>';
    }
    return s + '</div>';
  }
  function start() {
    var seen = {};
    qs = []; res = [];
    var copy = shuffle(pool.slice());
    for (var i = 0; i < copy.length && qs.length < 5; i++) {
      if (seen[copy[i][1]] && copy.length > 20) continue; // vary the decades
      seen[copy[i][1]] = 1;
      qs.push(copy[i]);
    }
    idx = 0; score = 0;
    setScore();
    ask(false);
  }
  function focusHead() {
    var hd = stage.querySelector('[data-focus]');
    if (hd) hd.focus({ preventScroll: true });
  }
  function ask(moveFocus) {
    var q = qs[idx];
    var html = '<div class="qz-top"><span class="chip qz-chip">Question ' + (idx + 1) + ' of ' + qs.length + '</span>' + dots() + '</div>' +
      '<h2 class="ser big quiz-name" tabindex="-1" data-focus style="--n:' + q[0].length + '">' + esc(q[0]) + '</h2>' +
      '<p class="body qz-ask">In which decade was ' + esc(q[0]) + ' most popular?</p><div class="g4 quiz-choices">';
    choices(q[1]).forEach(function (d, k) {
      html += '<button type="button" class="qz-opt ser" data-d="' + d + '" style="--qb:' + BGS[k] + '"><span>' + d + 's</span></button>';
    });
    stage.innerHTML = html + '</div><div class="quiz-feedback" aria-live="polite"></div>';
    stage.querySelectorAll('button[data-d]').forEach(function (b) { b.addEventListener('click', answer); });
    if (moveFocus) focusHead();
  }
  function answer(e) {
    var q = qs[idx], d = parseInt(e.currentTarget.getAttribute('data-d'), 10);
    var ok = d === q[1];
    if (ok) score++;
    res.push(ok);
    setScore();
    stage.querySelectorAll('button[data-d]').forEach(function (b) {
      var bd = parseInt(b.getAttribute('data-d'), 10);
      b.disabled = true;
      if (bd === q[1]) { b.classList.add('quiz-right'); b.insertAdjacentHTML('beforeend', CHECK + '<span class="qz-tag">Right answer</span>'); }
      else if (b === e.currentTarget) { b.classList.add('quiz-wrong'); b.insertAdjacentHTML('beforeend', CROSS + '<span class="qz-tag">Your pick</span>'); }
    });
    var dw = stage.querySelector('.qz-dots');
    if (dw) dw.outerHTML = dots();
    var slug = q[0].toLowerCase();
    var last = idx + 1 >= qs.length;
    stage.querySelector('.quiz-feedback').innerHTML = '<div class="qz-verdict"><p class="body">' +
      (ok ? '<strong>Right!</strong> ' : '<strong>Not quite.</strong> ') +
      esc(q[0]) + ' peaked in the ' + q[1] + 's. ' + fmt(q[2]) + ' babies named ' + esc(q[0]) + ' were born since ' + first +
      '. <a href="/name/' + encodeURIComponent(slug) + '/">See the chart</a></p>' +
      '<button type="button" class="btn qz-next quiz-next">' + (last ? 'See my score' : 'Next name') + '</button></div>';
    var nb = stage.querySelector('.quiz-next');
    nb.addEventListener('click', function () { idx++; if (idx < qs.length) ask(true); else done(); });
    nb.focus({ preventScroll: true });
  }
  function done() {
    var text = 'I got ' + score + ' out of ' + qs.length + ' on the NameSince "Guess the decade" baby name quiz.';
    stage.innerHTML = '<div class="qz-top"><span class="chip qz-chip">Your score</span>' + dots() + '</div>' +
      '<h2 class="ser big qz-final" tabindex="-1" data-focus>' + score + '<span class="qz-of"> of ' + qs.length + '</span></h2>' +
      '<p class="body qz-ask">' + (score === qs.length ? 'Perfect score!' : score >= 3 ? 'Nicely done.' : 'Names are tricky. Try another round.') + '</p>' +
      '<div class="qz-btns"><button type="button" class="btn quiz-again">Play again</button> <button type="button" class="btn share-btn quiz-share qz-share" data-share-url="/quiz/" data-share-text="' + esc(text) + '">Share my score</button></div>';
    stage.querySelector('.quiz-again').addEventListener('click', function () { start(); focusHead(); });
    var sb = stage.querySelector('.quiz-share');
    if (window.NS && NS.shareButton) { var nb = NS.shareButton(text, '/quiz/', 'Share my score'); nb.className += ' btn quiz-share qz-share'; sb.parentNode.replaceChild(nb, sb); }
    focusHead();
  }
  fetch('/data/quiz.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (data) {
    pool = data.filter(function (q) { return q && q[0] && q[1] >= minD && q[1] <= maxD; });
    if (pool.length < 5) throw 0;
    start();
  }).catch(function () { stage.innerHTML = '<p class="body">Sorry, the quiz could not load. Please try again later.</p>'; });
})();
