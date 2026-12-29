// Guess the age from the name. Data: /data/age-quiz.json = { ref, pool: [[name, slug, medianAge, aliveAbout], ...] }
// Median ages and counts are estimates (SSA baby names + SSA cohort life tables); the page carries the footnote.
(function () {
  var root = document.getElementById('age-quiz');
  if (!root) return;
  var stage = root.querySelector('.quiz-stage');
  var scoreEl = document.getElementById('aq-score');
  var totalEl = document.getElementById('aq-total');
  var ROUNDS = parseInt(root.getAttribute('data-rounds'), 10) || 10;
  var GAP = 8, MIN_AGE = 2, MAX_AGE = 92;
  var BGS = ['var(--surface)', 'var(--tint-yellow)', 'var(--tint-pink)', 'var(--tint-mint)'];
  var CHECK = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>';
  var CROSS = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var pool = [], qs = [], res = [], idx = 0, score = 0;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function about(n) {
    if (n >= 1e6) return (Math.round(n / 1e5) / 10).toLocaleString('en-US') + ' million';
    var m = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 2));
    return (Math.round(n / m) * m).toLocaleString('en-US');
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function farFrom(opts, c) { for (var i = 0; i < opts.length; i++) if (Math.abs(opts[i] - c) < GAP) return false; return true; }
  // four ages at least GAP apart, so the right one is always the closest
  function choices(age) {
    var opts = [age], tries = 0;
    while (opts.length < 4 && tries++ < 400) {
      var c = age + (Math.random() < 0.5 ? -1 : 1) * (GAP + Math.floor(Math.random() * 30));
      if (c >= MIN_AGE && c <= MAX_AGE && farFrom(opts, c)) opts.push(c);
    }
    for (var x = MIN_AGE; opts.length < 4 && x <= MAX_AGE; x += GAP) if (farFrom(opts, x)) opts.push(x);
    return shuffle(opts);
  }
  function setScore() {
    if (scoreEl) scoreEl.textContent = score;
    if (totalEl) totalEl.textContent = qs.length || ROUNDS;
  }
  function dots() {
    var s = '<div class="qz-dots" aria-hidden="true">';
    for (var i = 0; i < qs.length; i++) {
      var st = i < res.length ? (res[i] ? 'ok' : 'no') : (i === idx ? 'now' : '');
      s += '<span class="qz-dot' + (st ? ' qz-' + st : '') + '"></span>';
    }
    return s + '</div>';
  }
  // spread the rounds over ages: at most two names from the same median-age decade when the pool allows
  function start() {
    var per = {}, copy = shuffle(pool.slice());
    qs = []; res = [];
    for (var pass = 0; pass < 2 && qs.length < ROUNDS; pass++) {
      for (var i = 0; i < copy.length && qs.length < ROUNDS; i++) {
        var q = copy[i], d = Math.floor(q[2] / 10);
        if (qs.indexOf(q) >= 0 || (pass === 0 && (per[d] || 0) >= 2)) continue;
        per[d] = (per[d] || 0) + 1;
        qs.push(q);
      }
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
    var html = '<div class="qz-top"><span class="chip qz-chip">Name ' + (idx + 1) + ' of ' + qs.length + '</span>' + dots() + '</div>' +
      '<h2 class="ser big quiz-name" tabindex="-1" data-focus style="--n:' + q[0].length + '">' + esc(q[0]) + '</h2>' +
      '<p class="body qz-ask">What is the median age of people named ' + esc(q[0]) + ' in the US today, estimated?</p><div class="g4 quiz-choices" role="group" aria-label="Choose an age">';
    choices(q[2]).forEach(function (a, k) {
      html += '<button type="button" class="qz-opt ser" data-a="' + a + '" style="--qb:' + BGS[k] + '"><span>' + a + '</span><span class="aq-unit">years</span></button>';
    });
    stage.innerHTML = html + '</div><p class="small aq-keys">Tip: press 1 to 4 to choose.</p><div class="quiz-feedback" aria-live="polite"></div>';
    stage.querySelectorAll('button[data-a]').forEach(function (b) { b.addEventListener('click', answer); });
    if (moveFocus) focusHead();
  }
  function answer(e) {
    var q = qs[idx], pick = e.currentTarget, a = parseInt(pick.getAttribute('data-a'), 10);
    var ok = a === q[2];
    if (ok) score++;
    res.push(ok);
    setScore();
    stage.querySelectorAll('button[data-a]').forEach(function (b) {
      var ba = parseInt(b.getAttribute('data-a'), 10);
      b.disabled = true;
      if (ba === q[2]) { b.classList.add('quiz-right'); b.insertAdjacentHTML('beforeend', CHECK + '<span class="qz-tag">Right answer</span>'); }
      else if (b === pick) { b.classList.add('quiz-wrong'); b.insertAdjacentHTML('beforeend', CROSS + '<span class="qz-tag">Your pick</span>'); }
    });
    var dw = stage.querySelector('.qz-dots');
    if (dw) dw.outerHTML = dots();
    var kt = stage.querySelector('.aq-keys');
    if (kt) kt.remove();
    var off = Math.abs(a - q[2]);
    var last = idx + 1 >= qs.length;
    stage.querySelector('.quiz-feedback').innerHTML = '<div class="qz-verdict"><p class="body">' +
      (ok ? '<strong>Right!</strong> ' : '<strong>Not quite</strong>, ' + off + ' years off. ') +
      esc(q[0]) + ': median age about ' + q[2] + ', estimated. About ' + about(q[3]) + ' people named ' + esc(q[0]) +
      ' are estimated to be alive in the US. <a href="/name/' + encodeURIComponent(q[1]) + '/">See ' + esc(q[0]) + ' by year</a></p>' +
      '<button type="button" class="btn qz-next quiz-next">' + (last ? 'See my score' : 'Next name') + '</button></div>';
    var nb = stage.querySelector('.quiz-next');
    nb.addEventListener('click', function () { idx++; if (idx < qs.length) ask(true); else done(); });
    nb.focus({ preventScroll: true });
  }
  function done() {
    var text = 'I got ' + score + ' out of ' + qs.length + ' on the NameSince "Guess the age from the name" quiz.';
    var half = Math.ceil(qs.length / 2);
    stage.innerHTML = '<div class="qz-top"><span class="chip qz-chip">Your score</span>' + dots() + '</div>' +
      '<h2 class="ser big qz-final" tabindex="-1" data-focus>' + score + '<span class="qz-of"> of ' + qs.length + '</span></h2>' +
      '<p class="body qz-ask" aria-live="polite">' + (score === qs.length ? 'Perfect score!' : score >= half ? 'Nicely done.' : 'Ages are tricky. Try another round.') + '</p>' +
      '<div class="qz-btns"><button type="button" class="btn quiz-again">Play again</button> <button type="button" class="btn share-btn quiz-share qz-share" data-share-url="/age-quiz/" data-share-text="' + esc(text) + '">Share my score</button></div>';
    stage.querySelector('.quiz-again').addEventListener('click', function () { start(); focusHead(); });
    var sb = stage.querySelector('.quiz-share');
    if (window.NS && NS.shareButton) { var nb = NS.shareButton(text, '/age-quiz/', 'Share my score'); nb.className += ' btn quiz-share qz-share'; sb.parentNode.replaceChild(nb, sb); }
    focusHead();
  }
  // keys 1 to 4 pick a choice while one is open (not while typing in a field)
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || !/^[1-4]$/.test(e.key)) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    var b = stage.querySelectorAll('button[data-a]:not(:disabled)')[+e.key - 1];
    if (b) { e.preventDefault(); b.click(); }
  });
  fetch('/data/age-quiz.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (data) {
    pool = (data && data.pool || []).filter(function (q) { return q && q[0] && q[1] && q[2] > 0; });
    if (pool.length < ROUNDS) throw 0;
    start();
  }).catch(function () { stage.innerHTML = '<p class="body">Sorry, the quiz could not load. Please try again later.</p>'; });
})();
