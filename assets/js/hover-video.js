/* Hover video on the service cards: muted, plays while the pointer (or keyboard focus) is on the card.
   On touch screens the card in view plays instead. Respects "reduce motion".
   The video files are only downloaded the first time a card needs them (data-src), so they add
   nothing to the first page load. The photo stays visible until the video is actually playing. */
(function () {
  var cards = document.querySelectorAll('.svc');
  if (!cards.length) return;
  var calm = false;
  try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  if (calm) return;
  function vid(c) { return c.querySelector('.svc__vid'); }
  cards.forEach(function (c) {
    var v = vid(c);
    if (!v) return;
    v.addEventListener('playing', function () { if (c.dataset.want === '1') c.classList.add('is-playing'); });
  });
  function play(c) {
    var v = vid(c); if (!v) return;
    c.dataset.want = '1';
    if (!v.getAttribute('src') && v.dataset.src) { v.preload = 'auto'; v.src = v.dataset.src; }
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  function stop(c) {
    var v = vid(c); if (!v) return;
    c.dataset.want = '0';
    c.classList.remove('is-playing');
    if (!v.getAttribute('src')) return;
    v.pause(); try { v.currentTime = 0; } catch (e) {}
  }
  var touch = false;
  try { touch = matchMedia('(hover: none)').matches; } catch (e) {}
  if (touch && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.isIntersecting ? play(e.target) : stop(e.target); }); }, { threshold: 0.7 });
    cards.forEach(function (c) { io.observe(c); });
    return;
  }
  cards.forEach(function (c) {
    c.addEventListener('mouseenter', function () { play(c); });
    c.addEventListener('mouseleave', function () { stop(c); });
    c.addEventListener('focusin', function () { play(c); });
    c.addEventListener('focusout', function () { stop(c); });
  });
})();
