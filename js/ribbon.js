/*
 * Стрічка: починається в роті шефа, підкреслює слово «Лєнта»,
 * петляє між секціями вниз по сторінці й закінчується в тазику.
 * Малюється в міру прокручування; раз намальована — лишається.
 */
(function () {
  var page = document.getElementById('page');
  var svg = document.getElementById('ribbon');
  if (!page || !svg || !svg.querySelector('path').getTotalLength) return;

  var paths = Array.prototype.slice.call(svg.querySelectorAll('path'));
  var mouth = document.getElementById('mouth');
  var chef = document.getElementById('chef');
  var word = document.getElementById('word');
  var rim = document.getElementById('basin-rim');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var total = 0;      // довжина всієї стрічки
  var lut = [];       // [довжина, найнижча точка до цієї довжини]
  var shown = 0;      // скільки намальовано зараз
  var target = 0;     // скільки має бути намальовано
  var frame = 0;
  var lastTick = 0;
  var lastWidth = -1;
  var lastHeight = -1;

  function box(el) {
    var r = el.getBoundingClientRect();
    var p = page.getBoundingClientRect();
    return {
      left: r.left - p.left,
      right: r.right - p.left,
      top: r.top - p.top,
      bottom: r.bottom - p.top,
      cx: (r.left + r.right) / 2 - p.left,
      cy: (r.top + r.bottom) / 2 - p.top
    };
  }

  function n(v) { return Math.round(v * 10) / 10; }

  function build() {
    var W = page.clientWidth;
    var H = page.offsetHeight;
    lastWidth = W;
    lastHeight = H;

    var small = W < 760;
    var gutter = box(document.querySelector('.wrap')).left;
    var xL = Math.max(small ? 9 : 26, gutter / 2);
    var xR = W - xL;

    var m = box(mouth);
    var w = box(word);
    var c = box(chef);
    var b = box(rim);

    // Підкреслення під словом
    var uY = Math.max(w.bottom, c.bottom) + (small ? 12 : 22);
    var ux0 = w.left + (w.right - w.left) * 0.04;
    var ux1 = w.right;
    var uw = ux1 - ux0;
    var amp = small ? 7 : 14;
    var drop = small ? 120 : 170;

    var d = 'M' + n(m.cx) + ' ' + n(m.cy);
    d += ' C' + n(m.cx) + ' ' + n(m.cy + (uY - m.cy) * 0.85) + ' ' +
         n(m.cx + (ux0 - m.cx) * 0.35) + ' ' + n(uY) + ' ' + n(ux0) + ' ' + n(uY);
    d += ' C' + n(ux0 + uw / 3) + ' ' + n(uY + amp) + ' ' +
         n(ux1 - uw / 3) + ' ' + n(uY - amp) + ' ' + n(ux1) + ' ' + n(uY);
    d += ' C' + n(ux1 + Math.max(40, (xR - ux1) * 0.6)) + ' ' + n(uY + amp) + ' ' +
         n(xR) + ' ' + n(uY + 10) + ' ' + n(xR) + ' ' + n(uY + drop);

    var x = xR;
    var side = 1;           // 1 — справа, -1 — зліва
    var y = uY + drop;

    function run(y2) {
      if (y2 <= y) return;
      var dy = (y2 - y) / 3;
      if (y2 - y < 60) {
        d += ' L' + n(x) + ' ' + n(y2);
      } else {
        var wob = (small ? 4 : 12) * side;
        d += ' C' + n(x + wob) + ' ' + n(y + dy) + ' ' + n(x - wob) + ' ' + n(y2 - dy) + ' ' + n(x) + ' ' + n(y2);
      }
      y = y2;
    }

    // Між секціями стрічка переходить на інший бік — там, де немає тексту
    var band = small ? 54 : 70;
    var cuts = document.querySelectorAll('[data-cross]');
    for (var i = 0; i < cuts.length; i++) {
      var cut = box(cuts[i]).top;
      if (cut - band <= y) continue;
      run(cut - band);
      var nx = side > 0 ? xL : xR;
      d += ' C' + n(x) + ' ' + n(cut + band * 0.6) + ' ' + n(nx) + ' ' + n(cut - band * 0.6) + ' ' + n(nx) + ' ' + n(cut + band);
      x = nx;
      side = -side;
      y = cut + band;
    }

    // Фінал: у тазик
    var by = b.top + 6;
    var lead = small ? 170 : 210;
    run(by - lead);
    d += ' C' + n(x) + ' ' + n(by - lead * 0.3) + ' ' + n(b.cx) + ' ' + n(by - lead * 0.7) + ' ' + n(b.cx) + ' ' + n(by);

    var done = total ? shown / total : 0;
    paths.forEach(function (p) { p.setAttribute('d', d); });

    total = paths[0].getTotalLength();
    lut = [];
    var steps = Math.max(50, Math.ceil(total / 14));
    var maxY = -Infinity;
    for (var s = 0; s <= steps; s++) {
      var len = total * s / steps;
      var pt = paths[0].getPointAtLength(len);
      if (pt.y > maxY) maxY = pt.y;
      lut.push([len, maxY]);
    }
    paths.forEach(function (p) { p.style.strokeDasharray = total + ' ' + (total + 40); });

    shown = total * done;
    target = Math.max(shown, 0);
    paint();
    aim();
  }

  function lengthAt(y) {
    var lo = 0;
    var hi = lut.length - 1;
    if (y >= lut[hi][1]) return total;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (lut[mid][1] < y) lo = mid + 1; else hi = mid;
    }
    return lut[lo][0];
  }

  function paint() {
    var off = total - shown;
    paths.forEach(function (p) { p.style.strokeDashoffset = off; });
  }

  function aim() {
    if (!total) return;
    var next;
    var doc = document.documentElement;
    if (reduce || window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
      next = total;
    } else {
      var edge = window.scrollY + window.innerHeight * 0.8 - (page.getBoundingClientRect().top + window.scrollY);
      next = lengthAt(edge);
    }
    if (next > target) target = next;
    if (reduce) { shown = target; paint(); return; }
    if (!frame) frame = requestAnimationFrame(step);
  }

  // Наздоганяємо ціль за часом, а не за кадрами: на повільних вкладках теж доїде
  function step(now) {
    frame = 0;
    var dt = lastTick ? Math.min(now - lastTick, 600) : 16;
    lastTick = now;
    var gap = target - shown;
    if (gap < 1) {
      shown = target;
      lastTick = 0;
    } else {
      shown += Math.max(gap * (1 - Math.exp(-dt / 170)), 2);
      if (shown > target) shown = target;
      frame = requestAnimationFrame(step);
    }
    paint();
  }

  function rebuildIfResized() {
    if (page.clientWidth !== lastWidth || page.offsetHeight !== lastHeight) build();
  }

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(rebuildIfResized, 120);
  });
  window.addEventListener('scroll', aim, { passive: true });
  window.addEventListener('load', build);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);

  build();
})();
