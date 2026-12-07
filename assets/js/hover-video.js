/* Hover video on the service cards: muted, plays while the pointer (or keyboard focus) is on the card.
   On touch screens the card in view plays instead. Respects "reduce motion". */
(function () {
  var cards = document.querySelectorAll('.svc');
  if (!cards.length) return;
  var calm = false;
  try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  if (calm) return;
  function play(c) { var v = c.querySelector('.svc__vid'); if (!v) return; c.classList.add('is-playing'); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  function stop(c) { var v = c.querySelector('.svc__vid'); if (!v) return; c.classList.remove('is-playing'); v.pause(); try { v.currentTime = 0; } catch (e) {} }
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
