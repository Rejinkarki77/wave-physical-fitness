/* WAVE mascot: one overhead press, once, then the original logo again.
 *
 * The mascot is the real logo artwork cut into layers (assets/img/mascot/*.webp), stacked in
 * #hero .hero__rig. The layers add up to the original logo pixel for pixel, so at rest the rig
 * and the plain <img class="hero__logo"> look identical. While the press plays the <img> is hidden
 * and the rig is shown; at the end the rig is hidden and the original <img> is shown again.
 *
 * One barbell (the plates cut out of the logo + a shaft) moves as one group. The arms are solved
 * every frame with a two-bone IK so the fists stay on the bar the whole time.
 * Skipped when the visitor prefers reduced motion (motion.js leaves the "motion" class off).
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var g = window.gsap;
  var logo = document.querySelector('.hero__logo');
  var rig = document.querySelector('.hero__rig');
  if (!g || !logo || !rig || !root.classList.contains('motion')) return;

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    torso: $('rig-torso'), head: $('rig-head'), bar: $('rig-bar'), shaft: $('rig-shaft'),
    upper: { L: $('rig-upperL'), R: $('rig-upperR') },
    fore: { L: $('rig-forearmL'), R: $('rig-forearmR') },
    hand: { L: $('rig-handL'), R: $('rig-handR') }
  };

  /* ---- rig geometry, in logo pixels (531 x 528) ---- */
  var BAR_X = 255, BAR_REST_Y = 402, GRIP = 108;
  var ARM = {
    L: { s: [165, 188], e: [88, 190], h: [142, 108], w: [128, 122], side: -1 },
    R: { s: [344, 188], e: [421, 190], h: [367, 108], w: [381, 122], side: 1 }
  };
  Object.keys(ARM).forEach(function (k) {
    var a = ARM[k];
    a.v1 = [a.e[0] - a.s[0], a.e[1] - a.s[1]];
    a.v2 = [a.h[0] - a.e[0], a.h[1] - a.e[1]];
    a.l1 = Math.hypot(a.v1[0], a.v1[1]);
    a.l2 = Math.hypot(a.v2[0], a.v2[1]);
    a.p1 = Math.atan2(a.v1[1], a.v1[0]);
    a.p2 = Math.atan2(a.v2[1], a.v2[0]);
  });

  /* ---- tiny 2x3 affine helpers: [a b c d e f] like SVG matrix() ---- */
  function mul(m, n) {
    return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
      m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
      m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  }
  function T(x, y) { return [1, 0, 0, 1, x, y]; }
  function R(a) { var c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, 0, 0]; }
  // stretch by k along the bone axis (angle p) only
  function S(p, k) {
    var c = Math.cos(p), s = Math.sin(p);
    return [k * c * c + s * s, (k - 1) * s * c, (k - 1) * s * c, k * s * s + c * c, 0, 0];
  }
  function str(m) { return 'matrix(' + m.map(function (v) { return +v.toFixed(4); }).join(' ') + ')'; }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  var DEG = Math.PI / 180;

  /* Two-bone IK with a stretch factor, blended in by w (0 = original flexing pose, 1 = on the bar). */
  function solveArm(a, shoulder, target, w) {
    var dx = target[0] - shoulder[0], dy = target[1] - shoulder[1];
    var D = Math.hypot(dx, dy) || 1, ux = dx / D, uy = dy / D, L = a.l1 + a.l2;
    var ex, ey, k = 1;
    if (D >= L) { k = D / L; ex = shoulder[0] + dx * a.l1 / L; ey = shoulder[1] + dy * a.l1 / L; }
    else {
      var p = (D * D + a.l1 * a.l1 - a.l2 * a.l2) / (2 * D), h = Math.sqrt(Math.max(0, a.l1 * a.l1 - p * p));
      var c1 = [shoulder[0] + p * ux - h * uy, shoulder[1] + p * uy + h * ux];
      var c2 = [shoulder[0] + p * ux + h * uy, shoulder[1] + p * uy - h * ux];
      var sc = function (c) { return a.side * (c[0] - shoulder[0]) + 0.3 * c[1]; }; // elbows out and down
      var c = sc(c1) > sc(c2) ? c1 : c2; ex = c[0]; ey = c[1];
    }
    var th1 = wrap(Math.atan2(ey - shoulder[1], ex - shoulder[0]) - a.p1);
    var th2 = wrap(Math.atan2(target[1] - ey, target[0] - ex) - a.p2);
    // blend toward the solved pose; w = 0 gives exact identity (the original logo)
    th1 *= w; th2 *= w; k = 1 + w * (k - 1);
    var m1 = mul(mul(mul(T(shoulder[0], shoulder[1]), R(th1)), S(a.p1, k)), T(-a.s[0], -a.s[1]));
    var ox = a.v1[0] * k, oy = a.v1[1] * k, ca = Math.cos(th1), sa = Math.sin(th1);
    var E = [shoulder[0] + ca * ox - sa * oy, shoulder[1] + sa * ox + ca * oy];
    var m2 = mul(mul(mul(T(E[0], E[1]), R(th2)), S(a.p2, k)), T(-a.e[0], -a.e[1]));
    return { m1: m1, m2: m2 };
  }

  /* ---- animated state (the only thing GSAP tweens) ---- */
  var st = { w: 0, dip: 0, hy: 0, hr: 0, by: BAR_REST_Y, shaft: 0, wrist: 0, trem: 0, t: 0 };

  function apply() {
    var tr = st.trem * Math.sin(st.t * 38) * 1.1;          // overhead tension
    var by = st.by + tr;
    var sh = [0, 0];
    el.torso.setAttribute('transform', str(T(0, st.trem * Math.sin(st.t * 19) * 0.4)));
    el.head.setAttribute('transform', str(mul(T(0, st.hy * 0.4), mul(mul(T(262, 175), R(st.hr * DEG)), T(-262, -175)))));
    el.bar.setAttribute('transform', str(T(0, by - BAR_REST_Y)));
    el.shaft.setAttribute('opacity', st.shaft.toFixed(3));
    ['L', 'R'].forEach(function (k) {
      var a = ARM[k];
      var shoulder = [a.s[0] + sh[0], a.s[1] + sh[1]];
      var target = [BAR_X + a.side * GRIP, by];
      var r = solveArm(a, shoulder, target, st.w);
      el.upper[k].setAttribute('transform', str(r.m1));
      el.fore[k].setAttribute('transform', str(r.m2));
      var wr = mul(mul(T(a.w[0], a.w[1]), R(a.side * -st.wrist * DEG * st.w)), T(-a.w[0], -a.w[1]));
      el.hand[k].setAttribute('transform', str(mul(r.m2, wr)));
    });
  }

  function clear() {
    [el.torso, el.head, el.bar, el.upper.L, el.upper.R, el.fore.L, el.fore.R, el.hand.L, el.hand.R].forEach(function (n) { n.removeAttribute('transform'); });
    el.shaft.setAttribute('opacity', '0');
  }

  /* the rig follows the floating logo image exactly */
  function follow() { g.set(rig, { y: g.getProperty(logo, 'y') }); }

  function show() { g.set(logo, { autoAlpha: 0 }); g.set(rig, { autoAlpha: 1, y: g.getProperty(logo, 'y') }); g.ticker.add(follow); }
  function finish() {
    g.ticker.remove(follow);
    clear();
    g.set(rig, { autoAlpha: 0 });
    g.set(logo, { autoAlpha: 1 });   // the untouched original logo is what stays
  }

  function build() {
    var tl = g.timeline({ paused: true, onUpdate: apply, onComplete: finish });
    var io = 'power2.inOut';
    // anticipation: a small breath in, then the reach down to the bar
    tl.to(st, { dip: -4, hr: -1.5, duration: 0.4, ease: 'power1.out' }, 0.05)
      .to(st, { w: 1, dip: 16, hy: 5, hr: 0, duration: 1.3, ease: io }, 0.5)
      // grip, then shaft shows as the plates become the barbell
      .to(st, { shaft: 1, dip: 19, wrist: 8, duration: 0.25, ease: 'power1.out' }, 1.8)
      // lift to shoulder level
      .to(st, { by: 262, dip: 11, hy: 3, duration: 1.1, ease: io }, 2.1)
      // small dip, then press overhead
      .to(st, { dip: 15, duration: 0.22, ease: 'power1.inOut' }, 3.25)
      .to(st, { by: 30, dip: -5, hy: -3, hr: -2, wrist: 0, duration: 1.25, ease: 'power2.inOut' }, 3.47)
      // hold with a little tension
      .to(st, { trem: 1, duration: 0.25, ease: 'power1.out' }, 4.72)
      .to(st, { t: 1.1, duration: 0.9, ease: 'none' }, 4.72)
      .to(st, { trem: 0, duration: 0.3, ease: 'power1.in' }, 5.35)
      // controlled lowering, same bar, same hands
      .to(st, { by: 262, dip: 9, hy: 3, hr: 0, wrist: 6, duration: 1.4, ease: io }, 5.7)
      .to(st, { by: BAR_REST_Y, dip: 19, hy: 5, duration: 1.2, ease: io }, 7.1)
      // bar is back in its place: release it, then flex again
      .to(st, { shaft: 0, duration: 0.3, ease: 'power1.in' }, 8.35)
      .to(st, { w: 0, dip: 0, hy: 0, hr: 0, wrist: 0, duration: 1.35, ease: 'power3.inOut' }, 8.4);
    return tl;
  }

  /* ---- wait for the existing loading screen to be completely gone ---- */
  var started = false;
  function go() {
    if (started) return; started = true;
    var delay = 0.45;
    var run = function () { show(); apply(); var tl = build(); window.WAVE_MASCOT.tl = tl; if (window.WAVE_MASCOT_HOLD) tl.pause(0); else tl.play(0); };
    g.delayedCall(delay, run);
  }
  window.WAVE_MASCOT = { play: function () { started = false; go(); }, rig: rig };

  if (root.classList.contains('intro')) {
    var mo = new MutationObserver(function () {
      if (!root.classList.contains('intro')) { mo.disconnect(); go(); }
    });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    setTimeout(function () { if (!root.classList.contains('intro')) { mo.disconnect(); go(); } }, 6000);
  } else {
    g.delayedCall(2.4, go);   // arrived through the page curtain: no loader to wait for
  }
})();
