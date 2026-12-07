/* ==========================================================================
   Wave Fitness — motion.js
   Animation layer: GSAP + ScrollTrigger + SplitText (gsap.com) and Lenis
   smooth scrolling. Everything here is extra: if these files are missing, or
   the visitor asks for less motion, the site works exactly the same.
   ========================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const g = window.gsap;
  const ST = window.ScrollTrigger;
  const Split = window.SplitText;
  if (!root.classList.contains('motion') || !g || !ST) {
    root.classList.remove('motion', 'curtain-in');
    return;
  }
  g.registerPlugin(ST);
  if (Split) g.registerPlugin(Split);
  // from here on GSAP owns the entrance states (this all runs before the next paint)
  root.classList.add('motion-ready');

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const page = document.body.getAttribute('data-page') || 'home';
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const headerH = () => { const h = $('.site-header'); return h ? h.offsetHeight : 0; };
  const samePath = (a, b) => a.replace(/\/index\.html$/, '/') === b.replace(/\/index\.html$/, '/');

  /* split a heading into words (never letters: Nepali letters must stay joined) */
  const splitWords = (el) => {
    if (!Split || !el) return null;
    try {
      const sp = Split.create(el, { type: 'words,lines', mask: 'lines', linesClass: 'split-line', wordsClass: 'split-word' });
      return { words: sp.words, done: () => { if (sp.words[0] && el.contains(sp.words[0])) sp.revert(); } };
    } catch (e) { return null; }
  };

  // run fn once when trigger reaches start (also when the page loads already scrolled past it)
  const onceIn = (trigger, start, fn) => ST.create({ trigger, start, end: 'max', once: true, onEnter: fn });

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ duration: 1.15, smoothWheel: true, wheelMultiplier: 1 });
    lenis.on('scroll', ST.update);
    g.ticker.add((time) => lenis.raf(time * 1000));
    g.ticker.lagSmoothing(0);
  }
  const scrollToEl = (el) => {
    if (lenis) lenis.scrollTo(el, { offset: -headerH() - 8, duration: 1.4 });
    else el.scrollIntoView({ behavior: 'smooth' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a || a.classList.contains('skip') || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin || !samePath(url.pathname, window.location.pathname) || !url.hash) return;
    const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!el) return;
    e.preventDefault();
    scrollToEl(el);
    try { window.history.replaceState(null, '', url.hash); } catch (err) { /* file:// */ }
    if (e.detail === 0) { // keyboard: move focus too
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    }
  });

  /* ---------- scroll progress bar ---------- */
  const bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  g.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

  /* ---------- page curtain ---------- */
  const curtain = $('.curtain');
  const arrivedByCurtain = root.classList.contains('curtain-in');
  if (curtain && arrivedByCurtain) {
    g.set(curtain, { autoAlpha: 1, yPercent: 0 });
    root.classList.remove('curtain-in');
    g.to(curtain, { yPercent: -101, duration: 0.8, ease: 'expo.inOut', delay: 0.05, onComplete: () => g.set(curtain, { autoAlpha: 0, yPercent: 101 }) });
  }
  if (curtain) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download')) return;
      let url;
      try { url = new URL(a.href, window.location.href); } catch (err) { return; }
      if (url.origin !== window.location.origin || !/(\.html|\/)$/.test(url.pathname)) return;
      if (samePath(url.pathname, window.location.pathname)) return; // same page: plain anchors
      e.preventDefault();
      try { window.sessionStorage.setItem('wave.curtain', '1'); } catch (err) { /* private mode */ }
      g.set(curtain, { autoAlpha: 1, yPercent: 101 });
      g.to(curtain, { yPercent: 0, duration: 0.6, ease: 'expo.inOut', onComplete: () => { window.location.href = url.href; } });
    });
    window.addEventListener('pageshow', (e) => { if (e.persisted) g.set(curtain, { autoAlpha: 0, yPercent: 101 }); });
  }

  /* ---------- cursor (mouse only) ---------- */
  if (fine) {
    const cur = document.createElement('div');
    cur.className = 'cursor is-out';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<span class="cursor__ring"></span><span class="cursor__dot"></span>';
    document.body.appendChild(cur);
    const ring = $('.cursor__ring', cur);
    const dot = $('.cursor__dot', cur);
    const rx = g.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' });
    const ry = g.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    const dx = g.quickTo(dot, 'x', { duration: 0.08 });
    const dy = g.quickTo(dot, 'y', { duration: 0.08 });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      cur.classList.remove('is-out');
      rx(e.clientX); ry(e.clientY); dx(e.clientX); dy(e.clientY);
      const hot = e.target.closest && e.target.closest('a, button, select, input, label, .price-row, .svc');
      cur.classList.toggle('is-link', !!hot);
    }, { passive: true });
    document.addEventListener('pointerdown', () => cur.classList.add('is-down'));
    document.addEventListener('pointerup', () => cur.classList.remove('is-down'));
    document.documentElement.addEventListener('mouseleave', () => cur.classList.add('is-out'));

    /* magnetic buttons */
    $$('.btn, .hero__social a, .lang').forEach((b) => {
      const mx = g.quickTo(b, 'x', { duration: 0.5, ease: 'power3' });
      const my = g.quickTo(b, 'y', { duration: 0.5, ease: 'power3' });
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        mx((e.clientX - (r.left + r.width / 2)) * 0.22);
        my((e.clientY - (r.top + r.height / 2)) * 0.3);
      });
      b.addEventListener('pointerleave', () => { mx(0); my(0); });
    });
  }

  /* ---------- intro: home hero or inner page hero ---------- */
  const intro = g.timeline({ paused: true, defaults: { ease: 'expo.out', duration: 1.3 } });
  let flipLanding = false; // the loader logo flew into place
  const hero = $('.hero');
  if (hero) {
    const art = $('.hero__art');
    const logo = $('.hero__logo');
    const ring = $('.hero__ring');
    const glow = $('.hero__glow');
    const word = $('.hero__word');
    const title = $('.hero__title');
    const eyebrow = $('.hero__eyebrow');
    const cta = $$('.hero__cta .btn');
    const social = $$('.hero__social li');
    const cue = $('.hero__scroll');
    const sp = splitWords(title);

    // the ring keeps turning; scrolling fast spins it faster
    const spinTween = g.to(ring, { rotation: 360, duration: 48, ease: 'none', repeat: -1, transformOrigin: '50% 50%' });
    // the logo floats
    g.to(logo, { y: -14, duration: 3.5, ease: 'sine.inOut', yoyo: true, repeat: -1 });

    g.set([eyebrow, ...cta, ...social, cue], { autoAlpha: 0, y: 26 });
    g.set(word, { autoAlpha: 0, scale: 1.12 });
    g.set(ring, { autoAlpha: 0, scale: 0.86 });
    g.set(glow, { autoAlpha: 0 });
    if (sp) g.set(sp.words, { yPercent: 115 });
    else g.set(title, { autoAlpha: 0, y: 30 });
    const logoIn = () => g.set(logo, { autoAlpha: 0, scale: 0.55, rotationY: -40, transformPerspective: 900 });
    logoIn();

    intro.add('start')
      .to(word, { autoAlpha: 1, scale: 1, duration: 2.2 }, 'start')
      .to(glow, { autoAlpha: 1, duration: 2 }, 'start')
      .add(() => { if (!flipLanding) g.to(logo, { autoAlpha: 1, scale: 1, rotationY: 0, duration: 1.6, ease: 'expo.out' }); }, 'start')
      .to(ring, { autoAlpha: 1, scale: 1, duration: 1.6 }, 'start+=0.15')
      .to(eyebrow, { autoAlpha: 1, y: 0 }, 'start+=0.25')
      .to(sp ? sp.words : title, sp ? { yPercent: 0, stagger: 0.07, duration: 1.2 } : { autoAlpha: 1, y: 0 }, 'start+=0.3')
      .to(cta, { autoAlpha: 1, y: 0, stagger: 0.08 }, 'start+=0.65')
      .to(social, { autoAlpha: 1, y: 0, stagger: 0.06 }, 'start+=0.8')
      .to(cue, { autoAlpha: 1, y: 0 }, 'start+=1')
      .add(() => { if (sp) sp.done(); });

    // scroll away: logo sinks back, title lifts, the outline word slides
    g.to(art, { yPercent: 16, scale: 0.86, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    g.to(word, { xPercent: -14, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    g.fromTo([title, $('.hero__cta')], { yPercent: 0, autoAlpha: 1 }, { yPercent: -40, autoAlpha: 0.15, ease: 'none', immediateRender: false, scrollTrigger: { trigger: hero, start: '35% top', end: 'bottom top', scrub: true } });
    ST.create({
      trigger: hero, start: 'top top', end: 'bottom top',
      onUpdate: (self) => {
        const v = Math.min(Math.abs(self.getVelocity()) / 300, 8);
        g.to(spinTween, { timeScale: (self.direction < 0 ? -1 : 1) * (1 + v), duration: 0.25, overwrite: true });
        g.to(spinTween, { timeScale: 1, duration: 1.4, delay: 0.3 });
      },
    });

    // the logo tilts toward the mouse in 3D, the glow follows it
    if (fine && art) {
      g.set(art, { transformPerspective: 1000 });
      const tx = g.quickTo(art, 'rotationY', { duration: 0.9, ease: 'power3' });
      const ty = g.quickTo(art, 'rotationX', { duration: 0.9, ease: 'power3' });
      const gx = g.quickTo(glow, 'x', { duration: 1.2, ease: 'power3' });
      const gy = g.quickTo(glow, 'y', { duration: 1.2, ease: 'power3' });
      hero.addEventListener('pointermove', (e) => {
        const r = art.getBoundingClientRect();
        const nx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
        const ny = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
        tx(nx * 26); ty(-ny * 20); gx(nx * 160); gy(ny * 120);
      });
      hero.addEventListener('pointerleave', () => { tx(0); ty(0); gx(0); gy(0); });
    }

    // the loading-screen logo flies into the hero
    window.WAVE_MOTION = {
      leaveLoader(done) {
        const loader = $('.loader');
        const img = loader && $('img', loader);
        if (!loader || !img || !art) { intro.play(); return false; }
        loader.style.animation = 'none';
        img.style.animation = 'none';
        const a = img.getBoundingClientRect();
        const b = art.getBoundingClientRect();
        const w = b.width * 0.82;
        flipLanding = true;
        g.set(logo, { autoAlpha: 0, scale: 1, rotationY: 0 });
        const tl = g.timeline({ onComplete: () => { g.set(logo, { autoAlpha: 1 }); done(); } });
        tl.to($('.loader__bar', loader), { autoAlpha: 0, duration: 0.25 }, 0)
          .to(img, { x: b.left + b.width / 2 - (a.left + a.width / 2), y: b.top + b.height / 2 - (a.top + a.height / 2) - 14, scale: w / a.width, duration: 1.15, ease: 'expo.inOut' }, 0.05)
          .to(loader, { backgroundColor: 'rgba(255,255,255,0)', duration: 0.7, ease: 'power2.inOut' }, 0.5)
          .add(() => intro.play(), 0.55);
        return true;
      },
    };
  } else {
    const ph = $('.page-hero__inner');
    if (ph) {
      const kids = Array.from(ph.children);
      const title = $('h1', ph);
      const sp = splitWords(title);
      const word = $('.hero__word');
      g.set(kids.filter((k) => k !== title), { autoAlpha: 0, y: 26 });
      if (sp) { g.set(title, { autoAlpha: 1 }); g.set(sp.words, { yPercent: 115 }); } else g.set(title, { autoAlpha: 0, y: 26 });
      if (word) g.set(word, { autoAlpha: 0, xPercent: 8 });
      intro.add('start')
        .to(word, { autoAlpha: 1, xPercent: 0, duration: 2 }, 'start')
        .to(kids.filter((k) => k !== title), { autoAlpha: 1, y: 0, stagger: 0.1 }, 'start+=0.1')
        .to(sp ? sp.words : title, sp ? { yPercent: 0, stagger: 0.07 } : { autoAlpha: 1, y: 0 }, 'start+=0.15')
        .add(() => { if (sp) sp.done(); });
      if (word) g.to(word, { xPercent: -16, ease: 'none', scrollTrigger: { trigger: '.page-hero', start: 'top top', end: 'bottom top', scrub: true } });
    }
    window.WAVE_MOTION = {
      leaveLoader(done) {
        const loader = $('.loader');
        if (!loader) { intro.play(); return false; }
        loader.style.animation = 'none';
        const img = $('img', loader);
        if (img) img.style.animation = 'none';
        g.timeline({ onComplete: done })
          .to(img, { scale: 1.4, autoAlpha: 0, duration: 0.7, ease: 'expo.in' }, 0)
          .to(loader, { autoAlpha: 0, duration: 0.5 }, 0.35)
          .add(() => intro.play(), 0.4);
        return true;
      },
    };
  }
  // no loading screen this time: start now (after the curtain, if there was one)
  if (!root.classList.contains('intro')) g.delayedCall(arrivedByCurtain ? 0.35 : 0.05, () => intro.play());
  else if (lenis) { lenis.stop(); document.addEventListener('wave:start', () => lenis.start(), { once: true }); }

  /* ---------- the 3D dumbbell turns with the scroll ---------- */
  const spin = $('.spin');
  const canvas = $('[data-spin-canvas]');
  if (spin && canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const deg = $('[data-spin-deg]');
    const words = $$('.spin__word', spin);
    const N = 48;
    const OFFSET = 6; // start on a three-quarter view
    const frames = new Array(N);
    let want = 0;
    let drawn = -1;
    const draw = (i) => {
      want = i;
      let k = i;
      for (let d = 0; d < N && !frames[k]; d += 1) k = (i + (d % 2 ? -1 : 1) * Math.ceil(d / 2) + N) % N; // nearest loaded frame
      const im = frames[k];
      if (!im || drawn === k) return;
      drawn = k;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
      spin.classList.add('has-frames'); // swap the still picture for the turning one
    };
    let started = false;
    const load = () => {
      if (started) return;
      started = true;
      for (let n = 0; n < N; n += 1) {
        const i = (OFFSET + n) % N; // the first view first
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => { frames[i] = im; if (i === want || drawn === -1) { drawn = -1; draw(want); } };
        im.src = `assets/img/dumbbell/f${String(i).padStart(3, '0')}.webp`;
      }
    };
    draw(OFFSET);
    want = OFFSET;
    // the 48 frames (about 1.2 MB) wait until the page has finished loading, so they never hold up the first view
    const afterLoad = () => (window.requestIdleCallback ? requestIdleCallback(() => onceIn(spin, 'top bottom+=120%', load), { timeout: 1500 }) : setTimeout(() => onceIn(spin, 'top bottom+=120%', load), 200));
    if (document.readyState === 'complete') afterLoad();
    else window.addEventListener('load', afterLoad, { once: true });
    const setWords = (p) => words.forEach((w, i) => w.classList.toggle('is-on', p >= [0.02, 0.36, 0.7][i]));
    setWords(0);
    ST.create({
      trigger: spin,
      start: () => `top ${headerH()}px`,
      end: () => `+=${Math.round(window.innerHeight * 1.8)}`,
      pin: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const p = self.progress;
        draw((OFFSET + Math.round(p * N)) % N);
        if (deg) deg.textContent = String(Math.round(p * 360)).padStart(3, '0');
        setWords(p);
      },
    });
    // a little turn while it scrolls into view, before the pin
    ST.create({
      trigger: spin, start: 'top bottom', end: () => `top ${headerH()}px`,
      onUpdate: (self) => { if (self.isActive) draw((OFFSET - 6 + Math.round(self.progress * 6) + N) % N); },
    });
    const stage = $('.spin__stage', spin);
    g.set(stage, { scale: 0.8, autoAlpha: 0 });
    onceIn(spin, 'top 75%', () => g.to(stage, { scale: 1, autoAlpha: 1, duration: 1.4, ease: 'expo.out' }));
  }

  /* ---------- section headings rise word by word ---------- */
  $$('.h-lg').forEach((h) => {
    h.classList.remove('reveal');
    const sp = splitWords(h);
    if (!sp) return;
    g.set(sp.words, { yPercent: 115 });
    onceIn(h, 'top 90%', () => g.to(sp.words, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.05, onComplete: sp.done }));
  });

  /* ---------- cards, photos, parallax ---------- */
  const svcs = $$('.svc');
  if (svcs.length) {
    svcs.forEach((c) => c.classList.remove('reveal', 'd1', 'd2', 'd3'));
    g.set(svcs, { autoAlpha: 0, y: 70 });
    g.set($$('.svc__img', svcs[0].parentNode), { clipPath: 'inset(100% 0% 0% 0%)' });
    onceIn(svcs[0].parentNode, 'top 82%', () => {
      g.to(svcs, { autoAlpha: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: 0.12 });
      g.to($$('.svc__img', svcs[0].parentNode), { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', stagger: 0.12, delay: 0.1 });
    });
    if (fine) svcs.forEach((c) => {
      g.set(c, { transformPerspective: 900 });
      const rx = g.quickTo(c, 'rotationX', { duration: 0.6, ease: 'power3' });
      const ry = g.quickTo(c, 'rotationY', { duration: 0.6, ease: 'power3' });
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 10);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 10);
      });
      c.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
  }
  $$('.guide__img img, .panel__img img').forEach((im) => {
    g.fromTo(im, { yPercent: -8, scale: 1.18 }, { yPercent: 8, scale: 1.18, ease: 'none', scrollTrigger: { trigger: im.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  const art2 = $('.cta-box__art');
  if (art2) g.fromTo(art2, { rotation: -30 }, { rotation: 25, ease: 'none', scrollTrigger: { trigger: art2.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });
  const fnav = $$('.footer__nav a');
  if (fnav.length) {
    g.set(fnav, { yPercent: 60, autoAlpha: 0 });
    onceIn(fnav[0].parentNode, 'top 92%', () => g.to(fnav, { yPercent: 0, autoAlpha: 1, duration: 1, ease: 'expo.out', stagger: 0.06 }));
  }

  /* ---------- tickers: speed up (and reverse) with the scroll ---------- */
  $$('.ticker__track').forEach((track) => {
    const loop = g.to(track, { xPercent: -50, duration: 38, ease: 'none', repeat: -1 });
    let dir = 1;
    ST.create({
      trigger: track, start: 'top bottom', end: 'bottom top',
      onUpdate: (self) => {
        dir = self.direction < 0 ? -1 : 1;
        const v = Math.min(Math.abs(self.getVelocity()) / 250, 7);
        g.to(loop, { timeScale: dir * (1 + v), duration: 0.2, overwrite: true });
        g.to(loop, { timeScale: dir, duration: 1.2, delay: 0.25 });
      },
    });
  });

  /* ---------- keep measurements right ---------- */
  const refresh = () => ST.refresh();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  window.addEventListener('load', () => {
    refresh();
    // arrived with #about etc.: land on it once the pinned scene is measured
    const id = window.location.hash.slice(1);
    const el = id && document.getElementById(decodeURIComponent(id));
    if (el && lenis) setTimeout(() => lenis.scrollTo(el, { offset: -headerH() - 8, immediate: true }), 60);
  }, { once: true });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-lang-toggle]')) requestAnimationFrame(refresh); });
})();
