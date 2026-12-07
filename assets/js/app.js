/* ==========================================================================
   Wave Fitness — app.js
   Language switch · cart saved in the browser · plan filters · WhatsApp order
   No libraries, no build step. Works on any static host.
   ========================================================================== */
(() => {
  'use strict';

  const D = window.WAVE_DATA;
  const S = window.WAVE_STRINGS;
  if (!D || !S) return;

  const root = document.documentElement;
  const page = document.body.getAttribute('data-page') || 'home';
  const B = D.business;
  const KEYS = { lang: 'wave.lang', cart: 'wave.cart.v1', order: 'wave.order.v1' };
  const MAX_QTY = 20;

  /* ---------- helpers ---------- */
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const cssEsc = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'));
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked: cart lasts for this visit */ } },
  };

  const svg = (d, w = 1.6) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    arrow: svg('<path d="M4 12h15M13 6l6 6-6 6"/>').replace('<svg ', '<svg class="i-arrow" '),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    minus: svg('<path d="M5 12h14"/>'),
    check: svg('<path d="M4.5 12.5l5 5 10-11"/>', 1.8),
    chat: svg('<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/>'),
  };

  /* ---------- language ---------- */
  let lang = store.get(KEYS.lang) === 'ne' ? 'ne' : 'en';
  const DEVA = '०१२३४५६७८९';
  const digits = (v) => (lang === 'ne' ? String(v).replace(/[0-9]/g, (d) => DEVA[d]) : String(v));
  const grouped = (n) => { const r = Math.round(n); try { return r.toLocaleString('en-IN'); } catch (e) { return String(r); } };
  const money = (n) => (lang === 'ne' ? 'रु ' : 'Rs ') + digits(grouped(n));
  const moneyHTML = (n) => `<span class="cur">${lang === 'ne' ? 'रु' : 'Rs'}</span>${digits(grouped(n))}`;
  const pick = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? (v[lang] != null ? v[lang] : v.en) : v);
  const t = (key, vars) => {
    const table = S[lang] || S.en;
    let s = table[key] != null ? table[key] : (S.en[key] != null ? S.en[key] : key);
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return s;
  };

  /* ---------- catalogue ---------- */
  const plansById = new Map(D.plans.map((p) => [p.id, p]));
  const findOpt = (p, id) => (p ? p.options.find((o) => o.id === id) : undefined);
  const optLabel = (o, short) => {
    if (o.label) return pick(o.label);
    const n = digits(o.months);
    if (short) return t('len.short', { n });
    return t(o.months === 1 ? 'len.one' : 'len.many', { n });
  };
  const perMonth = (o) => (o.months > 1 ? t('plan.perMonth', { price: money(o.price / o.months) }) : '');
  const allLens = () => { // every length any plan offers, shortest first
    const lens = [];
    D.plans.forEach((p) => p.options.forEach((o) => { if (o.months && !lens.some((x) => x.id === o.id)) lens.push(o); }));
    return lens.sort((a, b) => a.months - b.months);
  };

  /* ---------- cart (saved in localStorage, survives refresh) ---------- */
  const keyOf = (id, opt) => id + '|' + opt;
  const clampQty = (q) => Math.max(1, Math.min(MAX_QTY, Math.floor(Number(q)) || 1));
  const listeners = [];
  const Cart = {
    items: [],
    load() {
      let raw;
      try { raw = JSON.parse(store.get(KEYS.cart) || '[]'); } catch (e) { raw = []; }
      if (!Array.isArray(raw)) raw = [];
      const merged = new Map();
      raw.forEach((it) => {
        if (!it || !findOpt(plansById.get(it.id), it.opt)) return; // plan or length no longer offered
        const k = keyOf(it.id, it.opt);
        const prev = merged.get(k);
        if (prev) prev.qty = clampQty(prev.qty + clampQty(it.qty));
        else merged.set(k, { id: it.id, opt: it.opt, qty: clampQty(it.qty) });
      });
      this.items = Array.from(merged.values());
    },
    save() {
      store.set(KEYS.cart, JSON.stringify(this.items));
      listeners.forEach((fn) => fn());
    },
    index(k) { return this.items.findIndex((i) => keyOf(i.id, i.opt) === k); },
    add(id, opt, qty = 1) {
      const i = this.index(keyOf(id, opt));
      if (i > -1) this.items[i].qty = clampQty(this.items[i].qty + qty);
      else this.items.push({ id, opt, qty: clampQty(qty) });
      this.save();
    },
    setOpt(k, opt) { // change subscription length; merges with an identical line
      const i = this.index(k);
      if (i < 0) return;
      const it = this.items[i];
      if (it.opt === opt || !findOpt(plansById.get(it.id), opt)) return;
      const j = this.index(keyOf(it.id, opt));
      if (j > -1) { this.items[j].qty = clampQty(this.items[j].qty + it.qty); this.items.splice(i, 1); }
      else it.opt = opt;
      this.save();
    },
    setQty(k, q) {
      const i = this.index(k);
      if (i < 0) return;
      this.items[i].qty = clampQty(q);
      this.save();
    },
    remove(k) {
      const i = this.index(k);
      if (i < 0) return null;
      const it = this.items.splice(i, 1)[0];
      this.save();
      return { it, at: i };
    },
    restore(r) {
      if (!r) return;
      const j = this.index(keyOf(r.it.id, r.it.opt));
      if (j > -1) this.items[j].qty = clampQty(this.items[j].qty + r.it.qty);
      else this.items.splice(Math.min(r.at, this.items.length), 0, r.it);
      this.save();
    },
    count() { return this.items.reduce((n, i) => n + i.qty, 0); },
    lines() {
      return this.items.map((i) => {
        const plan = plansById.get(i.id);
        const o = findOpt(plan, i.opt);
        return { id: i.id, opt: i.opt, qty: i.qty, key: keyOf(i.id, i.opt), plan, o, sum: o.price * i.qty };
      });
    },
    total() { return this.lines().reduce((s, l) => s + l.sum, 0); },
  };

  /* ---------- toast ---------- */
  const toast = (() => {
    let el;
    let timer;
    const hide = () => { if (el) el.classList.remove('is-on'); };
    const arm = (ms) => { clearTimeout(timer); timer = setTimeout(hide, ms); };
    const build = () => {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.innerHTML = '<p class="toast__msg"></p><span class="toast__act"></span>';
      document.body.appendChild(el);
      el.addEventListener('mouseenter', () => clearTimeout(timer));
      el.addEventListener('mouseleave', () => arm(2200));
      el.addEventListener('focusin', () => clearTimeout(timer));
      el.addEventListener('focusout', () => arm(2200));
    };
    const show = (msg, action) => {
      if (!el) build();
      $('.toast__msg', el).textContent = msg;
      const slot = $('.toast__act', el);
      slot.textContent = '';
      if (action) {
        const a = document.createElement(action.href ? 'a' : 'button');
        a.className = 'toast__btn';
        a.textContent = action.label;
        if (action.href) a.href = action.href;
        else { a.type = 'button'; a.addEventListener('click', () => { hide(); action.run(); }); }
        slot.appendChild(a);
      }
      el.classList.remove('is-on');
      void el.offsetWidth; // restart the entrance
      el.classList.add('is-on');
      arm(action && action.run ? 6500 : 4200);
    };
    return { show, hide };
  })();

  /* ---------- header & shared text ---------- */
  const renderCount = () => {
    const n = Cart.count();
    $$('[data-cart-count]').forEach((el) => { el.textContent = n ? ' (' + digits(n) + ')' : ''; });
  };
  const bump = () => $$('.nav__cart').forEach((a) => { a.classList.remove('bump'); void a.offsetWidth; a.classList.add('bump'); });

  const applyI18n = () => {
    root.lang = lang;
    const vars = { year: digits(new Date().getFullYear()) };
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.getAttribute('data-i18n'), vars); });
    $$('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.getAttribute('data-i18n-html'), vars); });
    $$('[data-i18n-attr]').forEach((el) => {
      el.getAttribute('data-i18n-attr').split(';').forEach((pair) => {
        const at = pair.indexOf(':');
        if (at > 0) el.setAttribute(pair.slice(0, at).trim(), t(pair.slice(at + 1).trim(), vars));
      });
    });
    $$('[data-digits]').forEach((el) => { el.textContent = digits(el.getAttribute('data-digits')); });
    document.title = t('meta.' + page + '.title');
    const md = $('meta[name="description"]');
    if (md) md.setAttribute('content', t('meta.' + page + '.desc'));
    $$('[data-lang-toggle]').forEach((b) => {
      const next = lang === 'ne' ? 'en' : 'ne';
      b.textContent = next === 'ne' ? 'नेपाली' : 'English';
      b.setAttribute('lang', next);
    });
    // business details always come from data.js
    $$('[data-biz="tel"]').forEach((a) => { a.href = 'tel:' + B.phone; });
    $$('[data-biz="maps"]').forEach((a) => { a.href = B.mapsUrl; });
    $$('[data-biz="tiktok"]').forEach((a) => { a.href = B.tiktok; });
    $$('[data-biz="whatsapp"]').forEach((a) => { a.href = 'https://wa.me/' + String(B.whatsapp).replace(/\D/g, ''); });
    $$('[data-biz-text="phone"]').forEach((el) => { el.textContent = digits(B.phoneDisplay); });
    $$('[data-biz-text="tiktok"]').forEach((el) => { el.textContent = B.tiktokHandle; });
  };

  /* ---------- plan cards (home, gym, cart suggestions) ---------- */
  const chosen = new Map(); // plan id -> selected length, kept while browsing
  const selOf = (p) => {
    const c = chosen.get(p.id);
    if (findOpt(p, c)) return c;
    return findOpt(p, p.defaultOption) ? p.defaultOption : p.options[0].id;
  };
  const segHTML = (p, sel, fidBase) => `<div class="seg" role="group" aria-label="${esc(t('plan.length'))}">${
    p.options.map((o) => `<button type="button" class="seg__btn" data-opt="${esc(o.id)}"${fidBase ? ` data-fid="${esc(fidBase + '|opt|' + o.id)}"` : ''} aria-pressed="${o.id === sel}" aria-label="${esc(optLabel(o))}">${esc(optLabel(o, true))}</button>`).join('')
  }</div>`;
  const cardHTML = (p, compact) => {
    const sel = selOf(p);
    const o = findOpt(p, sel);
    const incl = compact ? '' : `<ul class="ticks plan__incl">${(pick(p.includes) || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    const choose = p.options.length > 1 ? segHTML(p, sel) : `<p class="plan__single">${esc(optLabel(o))}</p>`;
    return `<article class="plan${compact ? ' plan--compact' : ''}" data-plan="${esc(p.id)}">
      <div class="plan__top"><h3 class="h-md plan__name">${esc(pick(p.name))}</h3><p class="plan__desc">${esc(pick(p.desc))}</p></div>
      ${incl}${choose}
      <div class="plan__foot">
        <p class="plan__price"><span class="amount" data-amount>${moneyHTML(o.price)}</span><span class="per" data-per>${esc(perMonth(o))}</span></p>
        <button type="button" class="btn btn--lime btn--block" data-add>${ICON.plus}<span>${esc(t('plan.add'))}</span></button>
      </div>
    </article>`;
  };
  const updateCard = (card, p) => {
    const sel = selOf(p);
    const o = findOpt(p, sel);
    $$('.seg__btn', card).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-opt') === sel)));
    $('[data-amount]', card).innerHTML = moneyHTML(o.price);
    $('[data-per]', card).textContent = perMonth(o);
  };
  const flashAdded = (btn, restore) => {
    btn.classList.add('is-added');
    btn.innerHTML = `${ICON.check}<span>${esc(t('plan.added'))}</span>`;
    clearTimeout(btn.waveTimer);
    btn.waveTimer = setTimeout(() => { btn.classList.remove('is-added'); restore(); }, 1600);
  };
  const addToCart = (p, optId) => {
    Cart.add(p.id, optId);
    bump();
    const o = findOpt(p, optId);
    toast.show(t('toast.added', { name: pick(p.name), len: optLabel(o) }), page === 'cart' ? null : { label: t('toast.view'), href: 'cart.html' });
  };
  const bindPlans = (box) => {
    box.addEventListener('click', (e) => {
      const card = e.target.closest('[data-plan]');
      if (!card) return;
      const p = plansById.get(card.getAttribute('data-plan'));
      if (!p) return;
      const seg = e.target.closest('.seg__btn');
      if (seg) { chosen.set(p.id, seg.getAttribute('data-opt')); updateCard(card, p); return; }
      const add = e.target.closest('[data-add]');
      if (add) {
        addToCart(p, selOf(p));
        flashAdded(add, () => { add.innerHTML = `${ICON.plus}<span>${esc(t('plan.add'))}</span>`; });
      }
    });
  };

  /* ---------- opening hours (Nepal time) ---------- */
  const nepalNow = () => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: B.timeZone, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      const get = (ty) => (parts.find((x) => x.type === ty) || {}).value;
      return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')), mins: (Number(get('hour')) % 24) * 60 + Number(get('minute')) };
    } catch (e) {
      const d = new Date();
      return { day: d.getDay(), mins: d.getHours() * 60 + d.getMinutes() };
    }
  };
  const clock = (h, full) => {
    if (lang === 'ne') {
      const part = h < 12 ? 'बिहान' : h < 16 ? 'दिउँसो' : h < 19 ? 'साँझ' : 'बेलुका';
      return `${part} ${digits(h % 12 || 12)}${full ? ' बजे' : ''}`;
    }
    return `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
  };
  const renderHours = () => {
    const list = $('[data-hours]');
    const status = $('[data-status]');
    if (!list && !status) return;
    const now = nepalNow();
    const isOpenDay = (d) => (B.closedDays || []).indexOf(d) === -1;
    if (list) {
      list.innerHTML = [0, 1, 2, 3, 4, 5, 6].map((d) => `<li${d === now.day ? ' class="is-today" aria-current="date"' : ''}><span>${esc(t('day.' + d))}${d === now.day ? `<span class="hours__tag">${esc(t('hours.today'))}</span>` : ''}</span><span>${esc(isOpenDay(d) ? `${clock(B.opens)} – ${clock(B.closes)}` : t('hours.closed'))}</span></li>`).join('');
    }
    if (status) {
      let text = '';
      let open = false;
      if (isOpenDay(now.day) && now.mins >= B.opens * 60 && now.mins < B.closes * 60) {
        open = true;
        text = t('hours.openNow', { close: clock(B.closes, true) });
      } else if (isOpenDay(now.day) && now.mins < B.opens * 60) {
        text = t('hours.opensToday', { open: clock(B.opens, true) });
      } else {
        for (let i = 1; i <= 7; i += 1) {
          const d = (now.day + i) % 7;
          if (isOpenDay(d)) {
            text = i === 1 ? t('hours.opensTomorrow', { open: clock(B.opens, true) }) : t('hours.opensDay', { day: t('day.' + d), open: clock(B.opens, true) });
            break;
          }
        }
      }
      status.textContent = text || t('home.visit.line');
      status.classList.toggle('is-closed', !open);
    }
  };

  /* ---------- WhatsApp order ---------- */
  const todayISO = () => {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: B.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      const get = (ty) => parts.find((x) => x.type === ty).value;
      return `${get('year')}-${get('month')}-${get('day')}`;
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  };
  const MONTHS = {
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    ne: ['जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन', 'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर'],
  };
  const fmtDate = (iso) => { // formatted by hand so every phone shows the same thing
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return '';
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const day = Number(m[3]);
    const wd = new Date(y, mo, day).getDay();
    if (lang === 'ne') return `${t('day.' + wd)}, ${digits(day)} ${MONTHS.ne[mo]} ${digits(y)}`;
    return `${t('day.' + wd).slice(0, 3)}, ${day} ${MONTHS.en[mo]} ${y}`;
  };
  const waText = (order) => {
    const rows = Cart.lines().map((l, i) => `${digits(i + 1)}. ${pick(l.plan.name)} — ${optLabel(l.o)}${l.qty > 1 ? ' × ' + digits(l.qty) : ''} — ${money(l.sum)}`);
    const out = [t('wa.hello'), ''].concat(rows, ['', `${t('wa.total')}: ${money(Cart.total())}`]);
    const name = String(order.name || '').trim();
    if (name) out.push(`${t('wa.name')}: ${name}`);
    const date = fmtDate(order.date);
    if (date) out.push(`${t('wa.start')}: ${date}`);
    out.push('', t('wa.thanks'));
    return out.join('\n');
  };
  const waLink = (order) => `https://wa.me/${String(B.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(waText(order))}`;

  /* ---------- pages ---------- */
  const initHome = () => {
    /* membership: one length toggle, a row per plan, a panel for the chosen plan */
    const lenBox = $('[data-price-len]');
    const rows = $('[data-price-rows]');
    const panel = $('[data-price-panel]');
    const lens = allLens();
    const hp = D.heroPick || {};
    const st = {
      len: lens.some((o) => o.id === hp.option) ? hp.option : (lens[0] || {}).id,
      plan: plansById.has(hp.plan) ? hp.plan : D.plans[0].id,
    };
    const fixPlan = () => { // the chosen plan must come in the chosen length
      if (!findOpt(plansById.get(st.plan), st.len)) {
        const first = D.plans.find((p) => findOpt(p, st.len));
        if (first) st.plan = first.id;
      }
    };
    const perLabel = (o) => (o.months === 1 ? t('price.per1') : t('price.perN', { len: optLabel(o) }));
    const addLabel = () => `${ICON.plus}<span>${esc(t('plan.add'))}</span>`;
    const renderPricing = () => {
      if (!rows || !panel) return;
      fixPlan();
      lenBox.innerHTML = lens.map((o) => `<button type="button" class="toggle__btn" data-len="${esc(o.id)}" aria-pressed="${o.id === st.len}">${esc(optLabel(o))}</button>`).join('');
      rows.innerHTML = D.plans.map((p) => {
        const o = findOpt(p, st.len);
        const on = p.id === st.plan;
        const price = o
          ? `<span class="price-row__price"><span class="amount">${moneyHTML(o.price)}</span><span class="per">${esc(perLabel(o))}</span></span>`
          : `<span class="price-row__off">${esc(t('price.notOffered', { len: optLabel(lens.find((x) => x.id === st.len)) }))}</span>`;
        return `<button type="button" class="price-row" data-row="${esc(p.id)}" aria-pressed="${on}"${o ? '' : ' aria-disabled="true"'}><span class="price-row__name">${esc(pick(p.name))}</span>${price}</button>`;
      }).join('');
      const p = plansById.get(st.plan);
      const o = findOpt(p, st.len);
      $('[data-panel-incl]', panel).innerHTML = (pick(p.includes) || []).map((x) => `<li>${esc(x)}</li>`).join('');
      $('[data-panel-desc]', panel).textContent = pick(p.desc);
      $('[data-panel-amount]', panel).innerHTML = moneyHTML(o.price);
      $('[data-panel-per]', panel).textContent = [perLabel(o), perMonth(o)].filter(Boolean).join(' · ');
      const add = $('[data-panel-add]', panel);
      if (!add.classList.contains('is-added')) add.innerHTML = addLabel();
    };
    if (lenBox && rows && panel) {
      lenBox.addEventListener('click', (e) => {
        const b = e.target.closest('[data-len]');
        if (!b || b.getAttribute('data-len') === st.len) return;
        st.len = b.getAttribute('data-len');
        renderPricing();
        const now = $(`[data-len="${cssEsc(st.len)}"]`, lenBox);
        if (now) now.focus({ preventScroll: true });
      });
      rows.addEventListener('click', (e) => {
        const r = e.target.closest('[data-row]');
        if (!r || r.getAttribute('aria-disabled') === 'true' || r.getAttribute('data-row') === st.plan) return;
        st.plan = r.getAttribute('data-row');
        renderPricing();
        const now = $(`[data-row="${cssEsc(st.plan)}"]`, rows);
        if (now) now.focus({ preventScroll: true });
      });
      const add = $('[data-panel-add]', panel);
      add.addEventListener('click', () => {
        const p = plansById.get(st.plan);
        if (!findOpt(p, st.len)) return;
        addToCart(p, st.len);
        flashAdded(add, () => { add.innerHTML = addLabel(); });
      });
    }

    /* numbers: worked out from data.js, so they stay true when hours change */
    const statEls = $$('[data-stat]');
    const statVal = (el) => {
      const k = el.getAttribute('data-stat');
      if (k === 'days') return [7 - (B.closedDays || []).length, '/' + digits(7)];
      if (k === 'hours') return [B.closes - B.opens, t('stat.suf.hours')];
      if (k === 'opens') return [B.opens % 12 || 12, t(B.opens < 12 ? 'stat.suf.am' : 'stat.suf.pm')];
      if (k === 'plans') return [D.plans.length, ''];
      return [0, ''];
    };
    const renderStats = () => statEls.forEach((el) => {
      const [n, suf] = statVal(el);
      $('[data-count]', el).textContent = digits(n);
      $('[data-suf]', el).textContent = suf;
    });
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (statEls.length && !still && 'IntersectionObserver' in window && window.requestAnimationFrame) {
      const countUp = (el) => {
        const out = $('[data-count]', el);
        const end = statVal(el)[0];
        const t0 = performance.now();
        const step = (now) => {
          const k = Math.min(1, (now - t0) / 900);
          out.textContent = digits(Math.round(end * (1 - Math.pow(1 - k, 3))));
          if (k < 1) requestAnimationFrame(step);
          else out.textContent = digits(statVal(el)[0]);
        };
        requestAnimationFrame(step);
      };
      const io = new IntersectionObserver((entries) => entries.forEach((en) => {
        if (en.isIntersecting) { io.unobserve(en.target); countUp(en.target); }
      }), { threshold: 0.35 });
      statEls.forEach((el) => io.observe(el));
    }

    /* coaches: the section stays hidden until coaches are listed in data.js */
    const team = $('[data-team]');
    const teamGrid = $('[data-team-grid]');
    const renderTeam = () => {
      if (!team || !teamGrid) return;
      const list = (D.coaches || []).filter((c) => c && c.name);
      team.hidden = list.length === 0;
      teamGrid.innerHTML = list.map((c, i) => `<article class="coach-card">
        <div class="coach-card__head"><div><h3 class="h-md">${esc(pick(c.name))}</h3>${c.role ? `<p class="coach-card__role">${esc(pick(c.role))}</p>` : ''}</div></div>
        ${c.photo ? `<div class="coach-card__img"><img src="${esc(c.photo)}" alt="${esc(pick(c.name))}" loading="lazy" decoding="async"></div>` : ''}
      </article>`).join('');
    };

    return () => { renderPricing(); renderStats(); renderTeam(); };
  };

  const initGym = () => {
    const typeBox = $('[data-filter="type"]');
    const lenBox = $('[data-filter="len"]');
    const sortSel = $('[data-sort]');
    const grid = $('[data-plan-grid]');
    const empty = $('[data-empty]');
    const status = $('[data-result-status]');
    const heroBtn = $('[data-hero-add]');
    if (!grid) return () => {};

    const cats = D.categories.filter((c) => D.plans.some((p) => p.category === c.id));
    const lens = allLens();

    const q = new URLSearchParams(window.location.search);
    const st = {
      type: cats.some((c) => c.id === q.get('type')) ? q.get('type') : 'all',
      len: lens.some((o) => o.id === q.get('len')) ? q.get('len') : 'any',
      sort: ['rec', 'low', 'high'].indexOf(q.get('sort')) > -1 ? q.get('sort') : 'rec',
    };
    const applyLen = () => { if (st.len !== 'any') D.plans.forEach((p) => { if (findOpt(p, st.len)) chosen.set(p.id, st.len); }); };
    applyLen();
    const press = (box, attr, val) => $$(`[${attr}]`, box).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)));

    const renderFilters = () => {
      typeBox.innerHTML = [['all', t('filter.all')]].concat(cats.map((c) => [c.id, pick(c.name)]))
        .map(([id, label]) => `<button type="button" class="chip" data-type="${esc(id)}" aria-pressed="${st.type === id}">${esc(label)}</button>`).join('');
      lenBox.innerHTML = [['any', t('filter.any')]].concat(lens.map((o) => [o.id, optLabel(o)]))
        .map(([id, label]) => `<button type="button" class="chip" data-len="${esc(id)}" aria-pressed="${st.len === id}">${esc(label)}</button>`).join('');
      typeBox.setAttribute('aria-label', t('filter.type'));
      lenBox.setAttribute('aria-label', t('filter.len'));
      sortSel.innerHTML = ['rec', 'low', 'high'].map((v) => `<option value="${v}"${st.sort === v ? ' selected' : ''}>${esc(t('sort.' + v))}</option>`).join('');
    };
    const syncURL = () => {
      const params = new URLSearchParams();
      if (st.type !== 'all') params.set('type', st.type);
      if (st.len !== 'any') params.set('len', st.len);
      if (st.sort !== 'rec') params.set('sort', st.sort);
      const qs = params.toString();
      try { window.history.replaceState(null, '', qs ? '?' + qs : window.location.pathname); } catch (e) { /* some file:// browsers */ }
    };
    const renderGrid = () => {
      let list = D.plans.filter((p) => (st.type === 'all' || p.category === st.type) && (st.len === 'any' || findOpt(p, st.len)));
      if (st.sort !== 'rec') {
        list = list.slice().sort((a, b) => {
          const d = findOpt(a, selOf(a)).price - findOpt(b, selOf(b)).price;
          return st.sort === 'low' ? d : -d;
        });
      }
      grid.innerHTML = list.map((p) => cardHTML(p)).join('');
      empty.hidden = list.length > 0;
      status.textContent = list.length === 1 ? t('filter.count.one') : t('filter.count', { n: digits(list.length) });
      syncURL();
    };
    const renderHero = () => {
      if (!heroBtn) return;
      const hp = D.heroPick || {};
      const p = plansById.get(hp.plan) || D.plans[0];
      const o = findOpt(p, hp.option) || p.options[0];
      heroBtn.innerHTML = `${ICON.plus}<span>${esc(t('gym.hero.button', { short: pick(p.short || p.name), len: optLabel(o), price: money(o.price) }))}</span>`;
      heroBtn.onclick = () => { addToCart(p, o.id); flashAdded(heroBtn, renderHero); };
    };

    typeBox.addEventListener('click', (e) => {
      const b = e.target.closest('[data-type]');
      if (!b) return;
      st.type = b.getAttribute('data-type');
      press(typeBox, 'data-type', st.type);
      renderGrid();
    });
    lenBox.addEventListener('click', (e) => {
      const b = e.target.closest('[data-len]');
      if (!b) return;
      st.len = b.getAttribute('data-len');
      applyLen();
      press(lenBox, 'data-len', st.len);
      renderGrid();
    });
    sortSel.addEventListener('change', () => { st.sort = sortSel.value; renderGrid(); });
    const reset = $('[data-reset-len]');
    if (reset) reset.addEventListener('click', () => { st.len = 'any'; press(lenBox, 'data-len', 'any'); renderGrid(); });
    bindPlans(grid);
    return () => { renderFilters(); renderGrid(); renderHero(); };
  };

  const initCart = () => {
    const title = $('[data-cart-title]');
    const lead = $('[data-cart-line]');
    const cta = $('[data-cart-cta]');
    const body = $('[data-cart-body]');
    const list = $('[data-lines]');
    const more = $('[data-more]');
    const moreGrid = $('[data-more-grid]');
    const moreTitle = $('[data-more-title]');
    const sumCount = $('[data-sum-count]');
    const sumTotal = $('[data-sum-total]');
    const nameIn = $('#order-name');
    const dateIn = $('#order-date');
    const sent = $('[data-sent]');
    if (!list) return () => {};

    let order = {};
    try { order = JSON.parse(store.get(KEYS.order) || '{}') || {}; } catch (e) { order = {}; }
    nameIn.value = typeof order.name === 'string' ? order.name : '';
    dateIn.value = typeof order.date === 'string' ? order.date : '';
    dateIn.min = todayISO();

    const updateWA = () => {
      const href = waLink(order);
      $$('[data-wa]').forEach((a) => { a.href = href; });
      if (Cart.items.length) cta.href = href;
    };
    const saveOrder = () => {
      order = { name: nameIn.value.slice(0, 60), date: dateIn.value };
      store.set(KEYS.order, JSON.stringify(order));
      updateWA();
    };
    nameIn.addEventListener('input', saveOrder);
    dateIn.addEventListener('change', saveOrder);

    let sentTimer;
    const onSend = () => {
      sent.textContent = t('cart.sent');
      sent.hidden = false;
      clearTimeout(sentTimer);
      sentTimer = setTimeout(() => { sent.hidden = true; }, 7000);
    };
    $$('[data-wa]').forEach((a) => a.addEventListener('click', onSend));
    cta.addEventListener('click', () => { if (Cart.items.length) onSend(); });

    const lineHTML = (l) => `<li class="line" data-key="${esc(l.key)}" data-id="${esc(l.id)}">
      <div class="line__head">
        <div>
          <h3 class="h-md line__name">${esc(pick(l.plan.name))}</h3>
          <p class="line__desc">${esc(pick(l.plan.desc))}</p>
        </div>
        <p class="line__price"><span class="line__sum">${moneyHTML(l.sum)}</span>${l.qty > 1 ? `<span class="line__each">${esc(t('cart.each', { n: digits(l.qty), price: money(l.o.price) }))}</span>` : ''}</p>
      </div>
      ${l.plan.options.length > 1 ? segHTML(l.plan, l.opt, l.key) : `<p class="plan__single">${esc(optLabel(l.o))}</p>`}
      <div class="line__foot">
        <div class="qty" role="group" aria-label="${esc(t('cart.qty'))}">
          <button type="button" data-act="dec" data-fid="${esc(l.key + '|dec')}" aria-label="${esc(t('cart.dec'))}" aria-disabled="${l.qty <= 1}">${ICON.minus}</button>
          <output>${digits(l.qty)}</output>
          <button type="button" data-act="inc" data-fid="${esc(l.key + '|inc')}" aria-label="${esc(t('cart.inc'))}" aria-disabled="${l.qty >= MAX_QTY}">${ICON.plus}</button>
        </div>
        <button type="button" class="remove" data-act="remove" data-fid="${esc(l.key + '|rm')}">${esc(t('cart.remove'))}</button>
      </div>
    </li>`;

    let focusNext = null;
    const render = () => {
      const active = document.activeElement;
      const fid = focusNext || (active && active.getAttribute ? active.getAttribute('data-fid') : null);
      focusNext = null;
      const lines = Cart.lines();
      const has = lines.length > 0;
      document.body.classList.toggle('is-empty', !has);

      title.innerHTML = t(has ? 'cart.title' : 'cart.empty.title');
      lead.textContent = t(has ? 'cart.line' : 'cart.empty.line');
      if (has) {
        cta.innerHTML = `${ICON.chat}<span>${esc(t('cart.send'))}</span>`;
        cta.target = '_blank';
        cta.rel = 'noopener';
      } else {
        cta.innerHTML = `<span>${esc(t('cta.choose'))}</span>${ICON.arrow}`;
        cta.removeAttribute('target');
        cta.removeAttribute('rel');
        cta.href = 'gym.html';
      }
      body.hidden = !has;
      list.innerHTML = lines.map(lineHTML).join('');
      const n = Cart.count();
      sumCount.textContent = n === 1 ? t('cart.count.one') : t('cart.count.many', { n: digits(n) });
      sumTotal.innerHTML = moneyHTML(Cart.total());
      updateWA();

      const inCart = new Set(lines.map((l) => l.id));
      const pool = has ? D.plans.filter((p) => !inCart.has(p.id)) : D.plans.filter((p) => p.featured);
      moreTitle.textContent = t(has ? 'cart.more.title' : 'cart.more.empty');
      moreGrid.innerHTML = pool.slice(0, 3).map((p) => cardHTML(p, true)).join('');
      more.hidden = pool.length === 0;

      if (fid) {
        const el = document.querySelector(`[data-fid="${cssEsc(fid)}"]`);
        if (el && el !== document.activeElement && el.offsetParent !== null) el.focus({ preventScroll: true });
      }
    };

    list.addEventListener('click', (e) => {
      const li = e.target.closest('[data-key]');
      if (!li) return;
      const k = li.getAttribute('data-key');
      const id = li.getAttribute('data-id');
      const it = Cart.items[Cart.index(k)];
      if (!it) return;
      const seg = e.target.closest('.seg__btn');
      if (seg) {
        const opt = seg.getAttribute('data-opt');
        if (opt === it.opt) return;
        focusNext = keyOf(id, opt) + '|opt|' + opt;
        Cart.setOpt(k, opt);
        return;
      }
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.getAttribute('data-act');
      if (act === 'dec' && it.qty > 1) Cart.setQty(k, it.qty - 1);
      else if (act === 'inc' && it.qty < MAX_QTY) Cart.setQty(k, it.qty + 1);
      else if (act === 'remove') {
        const p = plansById.get(id);
        focusNext = Cart.items.length > 1 ? '__lines' : '__title';
        const removed = Cart.remove(k);
        toast.show(t('toast.removed', { name: pick(p.name) }), { label: t('toast.undo'), run: () => Cart.restore(removed) });
      }
    });
    bindPlans(moreGrid);
    return render;
  };

  /* ---------- reveal on scroll ---------- */
  const initReveal = () => {
    const els = $$('.reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    els.forEach((el) => io.observe(el));
  };

  /* ---------- boot ---------- */
  Cart.load();
  const renderPage = page === 'gym' ? initGym() : page === 'cart' ? initCart() : initHome();
  const renderAll = () => { applyI18n(); renderPage(); renderCount(); renderHours(); };
  listeners.push(renderCount);
  if (page === 'cart') listeners.push(renderPage);

  renderAll();
  initReveal();
  root.classList.remove('i18n-wait');

  // loading screen: keep the logo up for at least ~1.1 s, then fade into the page
  // (with animation on, motion.js flies the logo into the hero instead of fading)
  if (root.classList.contains('intro')) {
    let leaving = false;
    const finish = () => root.classList.remove('intro', 'intro-out');
    const hide = () => {
      if (leaving) return;
      leaving = true;
      setTimeout(() => {
        document.dispatchEvent(new CustomEvent('wave:start'));
        const m = window.WAVE_MOTION;
        if (m && m.leaveLoader && m.leaveLoader(finish)) return;
        root.classList.add('intro-out');
        setTimeout(finish, 480);
      }, Math.max(0, 1100 - performance.now()));
    };
    if (document.readyState === 'complete') hide();
    else window.addEventListener('load', hide, { once: true });
    setTimeout(hide, 3000); // a slow asset must not keep the loader up
  }
  setInterval(renderHours, 60000);

  const header = $('.site-header');
  const onScroll = () => { if (header) header.classList.toggle('is-scrolled', window.scrollY > 4); };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-lang-toggle]')) return;
    lang = lang === 'ne' ? 'en' : 'ne';
    store.set(KEYS.lang, lang);
    renderAll();
  });
  // keep every open tab in step
  window.addEventListener('storage', (e) => {
    if (e.key === KEYS.cart) { Cart.load(); listeners.forEach((fn) => fn()); }
    else if (e.key === KEYS.lang) { lang = e.newValue === 'ne' ? 'ne' : 'en'; renderAll(); }
  });
  // back/forward cache: refresh the cart and language
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    Cart.load();
    lang = store.get(KEYS.lang) === 'ne' ? 'ne' : 'en';
    renderAll();
  });
})();
