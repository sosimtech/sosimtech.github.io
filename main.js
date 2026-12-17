/* SoSimTech shared interactions: clock, menu, reveals, forms, archive */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function isReduced() { return !!(reduceMq && reduceMq.matches); }
  function onReduceChange(fn) {
    if (!reduceMq) return;
    if (reduceMq.addEventListener) reduceMq.addEventListener('change', fn);
    else if (reduceMq.addListener) reduceMq.addListener(fn);
  }

  /* ---------- India clock ---------- */
  function initClock() {
    var els = $$('[data-clock]');
    if (!els.length) return;
    var fmt;
    try {
      fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
    } catch (err) { fmt = null; }
    function tick() {
      var text = '[IST] --:-- --';
      if (fmt) {
        text = '[IST] ' + fmt.format(new Date()).replace(/\s+/g, ' ').toUpperCase();
      }
      els.forEach(function (el) { el.textContent = text; });
    }
    tick();
    window.setInterval(tick, 30000);
  }

  /* ---------- Overlay menu ---------- */
  function initMenu() {
    var toggle = $('[data-menu-toggle]');
    var menu = $('#siteMenu');
    if (!toggle || !menu) return;
    var closeBtn = $('[data-menu-close]', menu);
    var label = $('.menu-label', toggle);
    var lastFocus = null;
    var focusTimer = 0;
    var bg = [];
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-modal', 'true');
    menu.setAttribute('aria-label', 'Site menu');
    menu.inert = true;

    // Block every top-level sibling except the menu itself: header, skip link,
    // main/orbit, focus bar, sheet dialog, footer and decorative layers.
    function setBgInert(open) {
      if (open) {
        bg = Array.prototype.slice.call(document.body.children).filter(function (el) {
          return el !== menu && el.tagName !== 'SCRIPT';
        });
      }
      bg.forEach(function (el) {
        if (open) el.setAttribute('inert', '');
        else el.removeAttribute('inert');
      });
      if (!open) bg = [];
    }
    function menuFocusables() {
      return $$('a[href],button:not([disabled])', menu).filter(function (el) {
        return el.getClientRects().length > 0;
      });
    }

    function setOpen(open) {
      window.clearTimeout(focusTimer);
      focusTimer = 0;
      if (!open) {
        // Restore focus first, then hide the menu, so aria-hidden never wraps focus.
        setBgInert(false);
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open menu');
        if (label) label.textContent = 'MENU';
        var target = lastFocus && document.contains(lastFocus) ? lastFocus : toggle;
        try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
        menu.inert = true;
        menu.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('menu-open');
        lastFocus = null;
        return;
      }
      lastFocus = document.activeElement;
      menu.inert = false;
      menu.classList.add('is-open');
      menu.setAttribute('aria-hidden', 'false');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Close menu');
      document.body.classList.add('menu-open');
      setBgInert(true);
      if (label) label.textContent = 'CLOSE';
      focusTimer = window.setTimeout(function () {
        focusTimer = 0;
        if (!menu.classList.contains('is-open')) return;
        var first = menuFocusables()[0];
        if (first) first.focus();
      }, 180);
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
    $$('a', menu).forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (!menu.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key !== 'Tab') return;
      var items = menuFocusables();
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !menu.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !menu.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 980 && menu.classList.contains('is-open')) setOpen(false);
    });
  }

  /* ---------- Word by word scroll reveal (rAF throttled scroll) ---------- */
  function initWordReveal() {
    var blocks = $$('[data-word-reveal]');
    if (!blocks.length) return;
    var words = [];
    blocks.forEach(function (block) {
      var text = block.textContent.trim().replace(/\s+/g, ' ');
      var parts = text.split(' ');
      block.textContent = '';
      parts.forEach(function (word, i) {
        var span = document.createElement('span');
        span.className = 'w';
        span.textContent = word;
        block.appendChild(span);
        if (i < parts.length - 1) block.appendChild(document.createTextNode(' '));
        words.push(span);
      });
    });
    var ticking = false;
    function update() {
      ticking = false;
      var line = window.innerHeight * 0.78;
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (w.classList.contains('is-on')) continue;
        var rect = w.getBoundingClientRect();
        if (rect.top < line) w.classList.add('is-on');
      }
    }
    function request() {
      if (isReduced()) { words.forEach(function (w) { w.classList.add('is-on'); }); return; }
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    window.addEventListener('pageshow', request);
    onReduceChange(function () { if (isReduced()) request(); });
    if (isReduced()) words.forEach(function (w) { w.classList.add('is-on'); });
    else update();
  }

  /* ---------- Intersection reveal ---------- */
  function initReveals() {
    var els = $$('.reveal');
    if (!els.length) return;
    function showAll() { els.forEach(function (el) { el.classList.add('is-in'); }); }
    onReduceChange(function () { if (isReduced()) showAll(); });
    if (isReduced() || !('IntersectionObserver' in window)) {
      showAll();
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Capability row -> contact prefill ---------- */
  function initServiceLinks() {
    $$('.cap-row[data-service]').forEach(function (row) {
      row.addEventListener('click', function () {
        var service = row.getAttribute('data-service');
        var select = $('#service');
        if (!select) { window.location.href = 'about.html#contact'; return; }
        var found = false;
        Array.prototype.forEach.call(select.options, function (opt) {
          if (opt.value === service) { select.value = service; found = true; }
        });
        if (!found && service) {
          var extra = document.createElement('option');
          extra.value = service; extra.textContent = service;
          select.appendChild(extra); select.value = service;
        }
        if (select) select.classList.add('is-prefilled');
        var contact = $('#contact');
        if (contact) contact.scrollIntoView({ behavior: isReduced() ? 'auto' : 'smooth', block: 'start' });
        window.setTimeout(function () {
          var name = $('#name');
          if (name) name.focus({ preventScroll: true });
        }, isReduced() ? 0 : 650);
      });
    });
    var sel = $('#service');
    if (sel) sel.addEventListener('change', function () { sel.classList.remove('is-prefilled'); });
    // prefill from query string ?service=Web+development
    try {
      var params = new URLSearchParams(window.location.search);
      var wanted = params.get('service');
      var select = $('#service');
      if (wanted && select) {
        var matched = false;
        Array.prototype.forEach.call(select.options, function (opt) {
          if (opt.value.toLowerCase() === wanted.toLowerCase()) { select.value = opt.value; matched = true; }
        });
        if (matched) select.classList.add('is-prefilled');
      }
    } catch (err) {}
  }

  /* ---------- Contact form validation ---------- */
  function initContactForm() {
    var form = $('[data-contact-form]');
    if (!form) return;
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.get('sent') === '1') {
        form.classList.add('is-sent');
        var successEl = $('[data-form-success]', form);
        if (successEl) successEl.hidden = false;
      }
    } catch (err) {}
    var submitBtn = $('button[type="submit"]', form);
    var originalLabel = submitBtn ? submitBtn.innerHTML : '';

    function fieldWrap(input) { return input.closest('.field'); }
    function setError(input, message) {
      var wrap = fieldWrap(input);
      if (!wrap) return;
      wrap.classList.add('has-error');
      var err = $('.field-error', wrap);
      if (err) err.textContent = message;
      input.setAttribute('aria-invalid', 'true');
    }
    function clearError(input) {
      var wrap = fieldWrap(input);
      if (!wrap) return;
      wrap.classList.remove('has-error');
      var err = $('.field-error', wrap);
      if (err) err.textContent = '';
      input.removeAttribute('aria-invalid');
    }
    function validEmail(value) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
    }
    var fields = ['name', 'email', 'service', 'message'].map(function (id) { return $('#' + id, form); }).filter(Boolean);
    fields.forEach(function (input) {
      var evt = input.tagName === 'SELECT' ? 'change' : 'input';
      input.addEventListener(evt, function () { clearError(input); });
      input.addEventListener('blur', function () {
        if (input.value.trim()) validateOne(input, true);
      });
    });
    function validateOne(input, gentle) {
      var value = (input.value || '').trim();
      if (!value) {
        if (!gentle) setError(input, 'This field is needed.');
        return false;
      }
      if (input.type === 'email' && !validEmail(value)) {
        if (!gentle || value.length > 3) setError(input, 'That email does not look right. Check for a typo.');
        return false;
      }
      clearError(input);
      return true;
    }
    form.addEventListener('submit', function (e) {
      var firstBad = null;
      fields.forEach(function (input) {
        var ok = validateOne(input, false);
        if (!ok && !firstBad) firstBad = input;
      });
      if (firstBad) {
        e.preventDefault();
        firstBad.focus();
        return;
      }
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'SENDING...';
        submitBtn.style.opacity = '.75';
      }
    });
    window.addEventListener('pageshow', function () {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = originalLabel; submitBtn.style.opacity = ''; }
    });
  }

  /* ---------- Archive: filters + grid/list view ---------- */
  function initArchive() {
    var grid = $('#archiveGrid');
    if (!grid) return;
    var cards = $$('.archive-card', grid);
    var filters = $$('[data-filter]');
    var views = $$('[data-view]');
    var countEl = $('#archiveCount');
    var emptyEl = $('#archiveEmpty');
    var state = { filter: 'all', view: 'grid' };

    function pad(n) { return n < 10 ? '0' + n : '' + n; }
    function validFilter(v) {
      if (!v) return false;
      for (var i = 0; i < filters.length; i++) if (filters[i].getAttribute('data-filter') === v) return true;
      return false;
    }
    function validView(v) { return v === 'grid' || v === 'list'; }

    // Read filter/view from the address and, if a hash points at a card hidden
    // by the current filter, clear the filter so that target is visible.
    function readUrlState() {
      var next = { filter: 'all', view: 'grid' };
      try {
        var qs = new URLSearchParams(window.location.search);
        if (validFilter(qs.get('filter'))) next.filter = qs.get('filter');
        if (validView(qs.get('view'))) next.view = qs.get('view');
      } catch (err) {}
      if (next.filter !== 'all' && window.location.hash) {
        var targetId = '';
        try { targetId = decodeURIComponent(window.location.hash.slice(1)); } catch (err) {}
        var targetCard = targetId ? document.getElementById(targetId) : null;
        if (targetCard && targetCard.classList.contains('archive-card') && (targetCard.getAttribute('data-cat') || '').split(/\s+/).indexOf(next.filter) === -1) {
          next.filter = 'all';
        }
      }
      return next;
    }
    state = readUrlState();

    function syncUrl() {
      try {
        var q = new URLSearchParams(window.location.search);
        if (state.filter === 'all') q.delete('filter'); else q.set('filter', state.filter);
        if (state.view === 'grid') q.delete('view'); else q.set('view', state.view);
        var search = q.toString();
        window.history.replaceState(window.history.state, '', window.location.pathname + (search ? '?' + search : '') + window.location.hash);
      } catch (err) {}
    }

    function animateCards(shownCards) {
      if (isReduced() || !shownCards.length || !Element.prototype.animate) return;
      shownCards.forEach(function (card, i) {
        if (!card.animate) return;
        card.animate([
          { opacity: 0, transform: 'translateY(16px) scale(.985)' },
          { opacity: 1, transform: 'none' }
        ], { duration: 440, delay: Math.min(i * 34, 200), easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
      });
    }

    function apply(animate) {
      var shown = 0;
      var shownCards = [];
      cards.forEach(function (card) {
        if (animate && card.getAnimations) card.getAnimations().forEach(function (a) { a.cancel(); });
        var cats = (card.getAttribute('data-cat') || '').split(/\s+/);
        var ok = state.filter === 'all' || cats.indexOf(state.filter) !== -1;
        card.hidden = !ok;
        if (ok) { shown++; shownCards.push(card); }
      });
      var filtered = state.filter !== 'all';
      grid.classList.toggle('is-list', state.view === 'list');
      grid.classList.toggle('is-filtered', filtered);
      grid.classList.toggle('is-single', filtered && shown === 1);
      filters.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-filter') === state.filter ? 'true' : 'false');
      });
      views.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-view') === state.view ? 'true' : 'false');
      });
      if (countEl) {
        var txt = 'SHOWING ' + pad(shown) + ' / ' + pad(cards.length) + ' CHAPTER' + (shown === 1 ? '' : 'S');
        if (countEl.textContent !== txt) {
          countEl.textContent = txt;
          if (animate) {
            countEl.classList.remove('is-pulse');
            void countEl.offsetWidth;
            countEl.classList.add('is-pulse');
          }
        }
      }
      if (emptyEl) emptyEl.hidden = shown !== 0;
      var activeEl = document.activeElement;
      if (activeEl && activeEl.closest) {
        var activeCard = activeEl.closest('.archive-card');
        if (activeCard && activeCard.hidden) {
          var pressed = filters.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0];
          if (pressed) { try { pressed.focus({ preventScroll: true }); } catch (err) { pressed.focus(); } }
        }
      }
      if (animate) animateCards(shownCards);
    }
    filters.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-filter') || 'all';
        if (next === state.filter) return;
        state.filter = next;
        apply(true);
        syncUrl();
      });
    });
    views.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-view') || 'grid';
        if (next === state.view) return;
        state.view = next;
        apply(true);
        syncUrl();
      });
    });
    apply(false);
    syncUrl();

    function syncFromUrl(animate) {
      var next = readUrlState();
      var changed = next.filter !== state.filter || next.view !== state.view;
      state.filter = next.filter;
      state.view = next.view;
      if (changed) apply(animate);
      syncUrl();
    }
    window.addEventListener('popstate', function () { syncFromUrl(false); });
    window.addEventListener('hashchange', function () {
      var before = state.filter;
      syncFromUrl(true);
      if (state.filter !== before && window.location.hash) {
        var id = '';
        try { id = decodeURIComponent(window.location.hash.slice(1)); } catch (err) {}
        var target = id ? document.getElementById(id) : null;
        if (target) window.requestAnimationFrame(function () {
          try { target.scrollIntoView({ block: 'start' }); } catch (err) {}
        });
      }
    });
  }

  /* ---------- Instant, header-safe chapter hash landing on subpages ---------- */
  function initHashLanding() {
    if (!window.location.hash || document.body.classList.contains('home-page')) return;
    var id = '';
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch (err) { return; }
    if (!id) return;
    var target = document.getElementById(id);
    if (!target) return;
    var root = document.documentElement;
    var userMoved = false;
    function markUser() { userMoved = true; }
    window.addEventListener('wheel', markUser, { passive: true, once: true });
    window.addEventListener('touchstart', markUser, { passive: true, once: true });
    window.addEventListener('keydown', markUser, { once: true });
    root.style.scrollBehavior = 'auto';
    function jump() { if (!userMoved && target && document.contains(target)) target.scrollIntoView({ block: 'start' }); }
    jump();
    function settle() {
      jump();
      window.requestAnimationFrame(function () {
        jump();
        root.style.scrollBehavior = '';
      });
    }
    if (document.readyState === 'complete') window.requestAnimationFrame(settle);
    else window.addEventListener('load', settle, { once: true });
    window.setTimeout(settle, 700);
  }

  /* ---------- Subpage chrome: scroll progress, sticky states, parallax ---------- */
  function initScrollFx() {
    if (document.body.classList.contains('home-page')) return;
    var head = $('.site-head.subpage');
    var bar = document.createElement('div');
    bar.className = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    var fill = document.createElement('i');
    bar.appendChild(fill);
    document.body.appendChild(bar);
    var parallax = $$('[data-parallax]');
    onReduceChange(function () {
      if (!isReduced()) return;
      parallax.forEach(function (el) { el.style.translate = ''; });
    });
    var archiveBar = $('.archive-bar');
    var ticking = false;
    function update() {
      ticking = false;
      var doc = document.documentElement;
      var y = window.scrollY || window.pageYOffset || doc.scrollTop || 0;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      var p = Math.max(0, Math.min(1, y / max));
      fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      if (head) head.classList.toggle('is-scrolled', y > 12);
      if (isReduced()) {
        for (var ri = 0; ri < parallax.length; ri++) parallax[ri].style.translate = '';
      } else {
        for (var i = 0; i < parallax.length; i++) {
          var el = parallax[i];
          var f = parseFloat(el.getAttribute('data-parallax')) || 0;
          if (!f) continue;
          var axis = el.getAttribute('data-parallax-axis') || 'x';
          el.style.translate = axis === 'y' ? '0 ' + (y * f).toFixed(2) + 'px' : (y * f).toFixed(2) + 'px 0';
        }
      }
      if (archiveBar) {
        if (window.innerWidth > 980) {
          var r = archiveBar.getBoundingClientRect();
          archiveBar.classList.toggle('is-stuck', r.top <= 99 && r.top > 0);
        } else {
          archiveBar.classList.remove('is-stuck');
        }
      }
    }
    function request() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    window.addEventListener('pageshow', request);
    update();
  }

  /* ---------- Subpage page-to-page transition (fade out, CSS rise in) ---------- */
  function initPageTransitions() {
    if (document.body.classList.contains('home-page')) return;
    var leaving = false;
    document.addEventListener('click', function (e) {
      if (leaving) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download')) return;
      var raw = a.getAttribute('href') || '';
      if (!raw || raw.charAt(0) === '#' || /^(mailto:|tel:|javascript:)/i.test(raw)) return;
      var url;
      try { url = new URL(a.href, window.location.href); } catch (err) { return; }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      if (isReduced()) return;
      e.preventDefault();
      leaving = true;
      document.body.classList.add('is-leaving');
      window.setTimeout(function () { window.location.href = url.href; }, 180);
    });
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      leaving = false;
      document.body.classList.remove('is-leaving');
    });
  }

  /* ---------- About hero: gentle pointer tilt on the arch photo ---------- */
  function initTilt() {
    var hero = $('.about-hero'), arch = $('.about-arch'), img = arch ? $('img', arch) : null;
    if (!hero || !arch) return;
    var fine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
    if (fine && !fine.matches) return;
    var tx = 0, ty = 0, x = 0, y = 0, active = false, raf = 0;
    function clear() {
      arch.style.transform = '';
      if (img) img.style.transform = '';
      arch.style.willChange = '';
      if (img) img.style.willChange = '';
    }
    function write() {
      arch.style.transform = 'perspective(1100px) rotateX(' + (-y * 3.6).toFixed(3) + 'deg) rotateY(' + (x * 4.6).toFixed(3) + 'deg) scale(1.012)';
      if (img) img.style.transform = 'translate3d(' + (x * 7).toFixed(2) + 'px,' + (y * 5).toFixed(2) + 'px,0) scale(1.045)';
    }
    function apply() {
      raf = 0;
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      if (Math.abs(tx - x) < 0.0005 && Math.abs(ty - y) < 0.0005) { x = tx; y = ty; }
      if (Math.abs(x) < 0.0005 && Math.abs(y) < 0.0005 && !active) { clear(); return; }
      write();
      if (Math.abs(tx - x) >= 0.0005 || Math.abs(ty - y) >= 0.0005) raf = window.requestAnimationFrame(apply);
    }
    function kick() { if (!raf) raf = window.requestAnimationFrame(apply); }
    function reset() {
      if (!active && tx === 0 && ty === 0) return;
      active = false; tx = 0; ty = 0; kick();
    }
    hero.addEventListener('pointermove', function (e) {
      if (isReduced() || (fine && !fine.matches)) { reset(); return; }
      var r = arch.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / Math.max(260, r.width * 1.1)));
      ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / Math.max(240, r.height * 0.95)));
      active = true;
      arch.style.willChange = 'transform';
      if (img) img.style.willChange = 'transform';
      kick();
    }, { passive: true });
    hero.addEventListener('pointerleave', reset);
    document.addEventListener('pointerleave', reset);
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', function () { if (document.hidden) reset(); });
    onReduceChange(function () { if (isReduced()) reset(); });
  }

  /* ---------- Shared bracketed action-tag cursor on subpages ---------- */
  function initCursorTag() {
    if (document.body.classList.contains('home-page')) return;
    var cursor = document.createElement('div');
    cursor.className = 'cursor';
    cursor.id = 'cursor';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML = '<span class="cursor-text mono"><span class="cursor-bracket">[</span> <span class="cursor-label" id="cursorLabel"></span> <span class="cursor-bracket">]</span></span>';
    document.body.appendChild(cursor);
    var labelEl = cursor.querySelector('#cursorLabel');
    var fine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
    var wide = window.matchMedia ? window.matchMedia('(min-width: 901px)') : null;
    var s = { x: 0, y: 0, tx: 0, ty: 0, has: false, seen: false, label: '', enabled: false, raf: 0, lastT: 0, tagW: 0, tagH: 0 };

    function labelFor(el) {
      if (!el || !el.closest) return '';
      var t = el.closest('a,button,summary');
      if (!t) return '';
      if (t.classList.contains('menu-toggle')) return t.getAttribute('aria-expanded') === 'true' ? 'CLOSE' : 'MENU';
      if (t.classList.contains('menu-close')) return 'CLOSE';
      if (t.hasAttribute('data-cursor')) return t.getAttribute('data-cursor');
      if (t.tagName === 'SUMMARY') return 'OPEN';
      if (t.matches('.talk,.way,a[href^="mailto:"],a[href^="tel:"]')) return 'SAY HI!';
      if (t.matches('.case-next')) return 'NEXT';
      if (t.matches('.cap-row,.filter-btn,.view-btn') || t.tagName === 'BUTTON') return 'CLICK';
      if (t.getAttribute('target') === '_blank') return 'VISIT';
      return 'VIEW';
    }
    function measureTag() {
      var ct = cursor.querySelector('.cursor-text');
      var w = ct ? ct.offsetWidth : 0;
      var h = ct ? ct.offsetHeight : 0;
      s.tagW = w || Math.max(46, s.label.length * 7.4 + 26);
      s.tagH = h || 22;
      updateFlip();
    }
    function updateFlip() {
      if (!s.tagW) {
        cursor.classList.remove('is-flipped', 'is-below', 'is-above');
        return;
      }
      var margin = 8;
      var below = s.y - s.tagH / 2 < margin;
      var above = !below && s.y + s.tagH / 2 > window.innerHeight - margin;
      cursor.classList.toggle('is-flipped', s.x + 14 + s.tagW > window.innerWidth - margin);
      cursor.classList.toggle('is-below', below);
      cursor.classList.toggle('is-above', above);
    }
    function setLabel(text) {
      if (text === s.label) {
        if (text && !s.tagW) measureTag();
        return;
      }
      s.label = text;
      labelEl.textContent = '';
      for (var i = 0; i < text.length; i++) {
        var sp = document.createElement('span');
        sp.textContent = text.charAt(i);
        sp.style.animationDelay = (isReduced() ? 0 : i * 0.1) + 's';
        labelEl.appendChild(sp);
      }
      measureTag();
    }
    function writePos() {
      cursor.style.transform = 'translate3d(' + s.x.toFixed(2) + 'px,' + s.y.toFixed(2) + 'px,0)';
    }
    function tick(now) {
      s.raf = 0;
      var dt = s.lastT ? Math.min(0.05, Math.max(0.001, (now - s.lastT) / 1000)) : 0.016;
      s.lastT = now;
      var k = isReduced() ? 1 : 1 - Math.exp(-dt * 7.7);
      s.x += (s.tx - s.x) * k;
      s.y += (s.ty - s.y) * k;
      if (Math.abs(s.tx - s.x) < 0.05 && Math.abs(s.ty - s.y) < 0.05) { s.x = s.tx; s.y = s.ty; }
      updateFlip();
      writePos();
      if (Math.abs(s.tx - s.x) >= 0.05 || Math.abs(s.ty - s.y) >= 0.05) {
        s.raf = window.requestAnimationFrame(tick);
      } else {
        s.lastT = 0;
      }
    }
    function kick() {
      if (s.raf) return;
      s.lastT = 0;
      s.raf = window.requestAnimationFrame(tick);
    }
    function hide() {
      s.has = false;
      s.tagW = 0;
      s.tagH = 0;
      cursor.classList.remove('is-flipped', 'is-below', 'is-above');
      cursor.classList.remove('is-on');
      s.label = '';
      labelEl.textContent = '';
    }
    function syncEnabled() {
      s.enabled = !!(fine && fine.matches && wide && wide.matches);
      if (!s.enabled) hide();
    }
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (!s.enabled) { syncEnabled(); if (!s.enabled) return; }
      s.tx = e.clientX; s.ty = e.clientY; s.has = true;
      if (!s.seen) { s.x = s.tx; s.y = s.ty; s.seen = true; writePos(); }
      var text = labelFor(e.target);
      setLabel(text);
      cursor.classList.toggle('is-on', !!text && s.has && s.enabled);
      kick();
    }, { passive: true });
    document.addEventListener('pointerleave', hide);
    window.addEventListener('blur', hide);
    window.addEventListener('resize', function () {
      if (!s.enabled || !s.label) return;
      measureTag();
    }, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { if (s.label) measureTag(); });
    }
    if (fine && fine.addEventListener) fine.addEventListener('change', syncEnabled);
    if (wide && wide.addEventListener) wide.addEventListener('change', syncEnabled);
    syncEnabled();
  }

  function boot() {
    initClock();
    initMenu();
    initWordReveal();
    initReveals();
    initServiceLinks();
    initContactForm();
    initArchive();
    initHashLanding();
    initPageTransitions();
    initScrollFx();
    initTilt();
    initCursorTag();
    if (document.body.classList.contains('home-page')) {
      // safety net: never leave the home page hidden if the orbit module fails to load
      window.setTimeout(function () {
        if (!document.body.classList.contains('is-launching') && !document.body.classList.contains('is-landed')) {
          document.body.classList.add('is-ready');
        }
      }, 4200);
      window.setTimeout(function () {
        if (document.body.dataset.orbit !== 'ready' && !document.body.classList.contains('use-fallback')) {
          document.body.classList.add('use-fallback');
          var lf = document.getElementById('loader');
          if (lf) lf.classList.add('is-done');
        }
      }, 8500);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
