/* Stock-chart scrubbing, shared by the home cards, name pages and /boys-vs-girls/.
   Move the mouse over a chart, or slide a finger sideways along it: a dashed line, a dot on each series and a
   dark pill bubble show that year and its numbers. Mouse leave or finger up hides them again (o.end() lets the
   page put its readout back). touch-action: pan-y keeps vertical scrolling; only a sideways slide scrubs.
   Same look as the home "Chart of the hour" (ticker.js scrub(), .mk-tip). The bubble is aria-hidden; pages
   keep their sliders for keyboard users and must not announce while scrubbing.

   NSScrub(box, o): box takes the pointer events.
     o.layer  element the overlay is drawn in (default box; made position:relative when static)
     o.plot() element whose box is the plot (default box); o.pt / o.pb = plot top / bottom as a fraction of it
     o.range() -> [firstYear, lastYear] across the plot width
     o.dots(y) -> [[fraction from plot top (0) to bottom (1), ring colour], ...]
     o.tip(y)  -> bubble text
     o.move(y) / o.end()  optional page hooks (readouts) */
(function () {
  'use strict';
  var CSS = '.ns-sc{touch-action:pan-y;cursor:crosshair;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}' +
    '.ns-sc-c{position:absolute;top:0;width:0;border-left:2px dashed var(--text,#1E1E1E);pointer-events:none;z-index:2}' +
    '.ns-sc-c[hidden],.ns-sc-t[hidden]{display:none}' +
    '.ns-sc-d{position:absolute;left:-8px;width:14px;height:14px;margin-top:-7px;border-radius:50%;background:var(--surface,#FFF7E6);box-shadow:0 0 0 3px var(--text,#1E1E1E)}' +
    '.ns-sc-t{position:absolute;left:0;top:0;z-index:3;width:max-content;max-width:calc(100% - 4px);box-sizing:border-box;font:700 13px/1.35 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;color:var(--surface,#FFF7E6);background:var(--text,#1E1E1E);padding:4px 10px;border-radius:14px;pointer-events:none}';
  var styled = false;

  window.NSScrub = function (box, o) {
    if (!box || !window.PointerEvent) return null;
    if (!styled) {
      var st = document.createElement('style');
      st.textContent = CSS;
      document.head.appendChild(st);
      styled = true;
    }
    var layer = o.layer || box;
    if (getComputedStyle(layer).position === 'static') layer.style.position = 'relative';
    box.classList.add('ns-sc');
    var cur = document.createElement('div');
    cur.className = 'ns-sc-c'; cur.hidden = true; cur.setAttribute('aria-hidden', 'true');
    var tip = document.createElement('b');
    tip.className = 'ns-sc-t'; tip.hidden = true; tip.setAttribute('aria-hidden', 'true');
    layer.appendChild(cur); layer.appendChild(tip);
    var pt = o.pt || 0, pb = o.pb == null ? 1 : o.pb;
    var active = false, on = false, last = 0;

    function plotEl() { return (o.plot && o.plot()) || box; }
    function yearAt(ev) {
      var r = o.range(), p = plotEl().getBoundingClientRect();
      if (!p.width) return 0;
      var t = Math.min(1, Math.max(0, (ev.clientX - p.left) / p.width));
      return Math.round(r[0] + t * (r[1] - r[0]));
    }
    function show(y) {
      var r = o.range(), s = r[0], e = r[1];
      y = Math.max(s, Math.min(e, y));
      var P = plotEl().getBoundingClientRect(), Lr = layer.getBoundingClientRect();
      var x = P.left - Lr.left + (e > s ? (y - s) / (e - s) : 1) * P.width;
      var top = P.top - Lr.top + pt * P.height, h = (pb - pt) * P.height;
      cur.style.left = x + 'px'; cur.style.top = top + 'px'; cur.style.height = h + 'px';
      var ds = o.dots ? o.dots(y) : [], hi = top + h, lo = top, html = '';
      for (var i = 0; i < ds.length; i++) {
        var f = Math.max(0, Math.min(1, ds[i][0]));
        if (top + f * h < hi) hi = top + f * h;
        if (top + f * h > lo) lo = top + f * h;
        html += '<span class="ns-sc-d" style="top:' + (f * h) + 'px' + (ds[i][1] ? ';box-shadow:0 0 0 3px ' + ds[i][1] : '') + '"></span>';
      }
      cur.innerHTML = html;
      cur.hidden = false;
      tip.textContent = o.tip(y);
      tip.hidden = false;
      var W = layer.clientWidth, H = layer.clientHeight, w = tip.offsetWidth, th = tip.offsetHeight;
      var left = x + 12 + w <= W ? x + 12 : x - 12 - w >= 0 ? x - 12 - w : Math.max(0, Math.min(W - w, x - w / 2));
      // above the highest dot; when there is no room, under the lowest one, so the bubble never hides a dot
      var tt = hi - th * 1.3;
      if (tt < 0) tt = lo + 14;
      tt = Math.max(0, Math.min(H - th, tt));
      tip.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(tt) + 'px)';
      if (y !== last) { last = y; if (o.move) o.move(y); }
    }
    function hide() {
      cur.hidden = true; tip.hidden = true;
      if (on) { on = false; last = 0; if (o.end) o.end(); }
    }
    function move(ev) {
      if (ev.pointerType !== 'mouse' && !active) return;
      var y = yearAt(ev);
      if (!y) return;
      on = true;
      show(y);
    }
    function end() { active = false; hide(); }
    box.addEventListener('pointerdown', function (ev) {
      active = true;
      if (ev.pointerType !== 'mouse' && box.setPointerCapture) try { box.setPointerCapture(ev.pointerId); } catch (e) { /* gone */ }
      move(ev);
    });
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', function (ev) { if (ev.pointerType !== 'mouse') end(); else active = false; });
    box.addEventListener('pointercancel', end);
    box.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse' || !active) end(); });
    return { show: function (y) { on = true; show(y); }, hide: hide };
  };
})();
