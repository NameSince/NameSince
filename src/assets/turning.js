// /turning/ pages: a note when the visitor's local year differs from the build year, and the Copy button on the share card.
(function () {
  var el = document.getElementById('turning');
  if (el) {
    var built = parseInt(el.getAttribute('data-build-year'), 10);
    var latest = parseInt(el.getAttribute('data-latest'), 10);
    var age = parseInt(el.getAttribute('data-age'), 10);
    var now = new Date().getFullYear(); // local year
    if (built && now !== built) {
      var msg = 'This page was built for ' + built + '. It is ' + now + ' where you are.';
      if (age) {
        var by = now - age;
        msg += by <= latest && by >= 1880
          ? ' Babies turning ' + age + ' in ' + now + ' were born in ' + by + ': <a href="/year/' + by + '/">see the names of ' + by + '</a>.'
          : ' Babies turning ' + age + ' in ' + now + ' were born in ' + by + ', which is not in the data yet.';
      }
      el.innerHTML = msg;
      el.hidden = false;
    }
  }
  var copy = document.querySelector('.yr-copy[data-copy]');
  if (!copy) return;
  function done(ok) {
    var t = copy.textContent;
    copy.textContent = ok ? 'Copied' : 'Copy failed';
    setTimeout(function () { copy.textContent = t; }, 1800);
  }
  copy.addEventListener('click', function () {
    var text = copy.getAttribute('data-copy');
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { window.prompt('Copy this:', text); });
      return;
    }
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (ok) done(true); else window.prompt('Copy this:', text);
  });
})();
