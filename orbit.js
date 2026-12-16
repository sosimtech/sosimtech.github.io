/* SoSimTech Orbit — curved WebGL2 ribbon + lens carousel for the home page (no dependencies) */
(function () {
  'use strict';
  if (!document.body.classList.contains('home-page')) return;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var mod = function (n, m) { return ((n % m) + m) % m; };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };

  var dataEl = $('#chapterData');
  var CHAPTERS = [];
  try { CHAPTERS = JSON.parse(dataEl.textContent); } catch (err) { CHAPTERS = []; }
  var N = CHAPTERS.length;
  if (!N) { document.body.classList.add('is-ready', 'use-fallback'); var l0 = document.getElementById('loader'); if (l0) l0.classList.add('is-done'); return; }

  var body = document.body;
  var stage = $('#stage');
  var canvas = $('#orbitCanvas');
  var fallbackTrack = $('#fallbackTrack');
  var fallbackImgs = fallbackTrack ? $$('img', fallbackTrack) : [];
  var indexBtns = $$('#orbitIndex button');
  var indexViewport = $('#orbitIndexViewport');
  var indexTrack = $('#orbitIndexTrack');
  var indexList = $('#orbitIndex');
  var indexListThumb = $('#indexListThumb');
  var indexListThumbImgs = indexListThumb ? $$('img', indexListThumb) : [];
  var dialog = $('#chapterSheet');
  var featureMetaNum = $('[data-feature-num]');
  var featureMetaKind = $('[data-feature-kind]');
  var featureCount = $('[data-feature-count]');
  var featureTitle = $('[data-feature-title]');
  var featureSub = $('[data-feature-sub]');
  var featureLink = $('[data-feature-link]');
  var openSheetBtn = $('[data-open-sheet]');
  var prevBtn = $('[data-orbit-prev]');
  var nextBtn = $('[data-orbit-next]');
  var toggleBtn = $('[data-orbit-toggle]');
  var hintEl = $('#orbitHint');
  var loader = $('#loader');
  var loaderBar = $('#loaderBar');
  var loaderNote = $('#loaderNote');
  var launchLogo = $('#launchLogo');
  var bgGlow = $('#bgGlow');
  var cursor = $('#cursor');
  var cursorLabel = $('#cursorLabel');
  var announceEl = $('#orbitAnnounce');
  var focusBar = $('#focusBar');
  var focusOpenBtn = $('[data-focus-open]');
  var focusCloseBtn = $('[data-focus-close]');
  var focusNameEl = $('[data-focus-name]');
  var featurePanel = $('.feature-panel');
  var siteHead = $('.site-head');

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var compactMq = window.matchMedia('(max-width: 900px)');
  var fineMq = window.matchMedia('(pointer: fine)');
  var isMobile = compactMq.matches;
  var isReduced = function () { return reduced.matches; };

  if (featureCount) featureCount.textContent = (N < 10 ? '0' : '') + N;

  /* ======================================================================
     Constants — tuned for the curved ribbon + lens home cinema
     ====================================================================== */
  var TILE_ASPECT = 16 / 9;
  var GAP = 0.015;
  var PITCH = TILE_ASPECT * (1 + GAP);
  var TAN_HALF = Math.tan(40 * Math.PI / 180);
  var KF = 1 / TAN_HALF;
  var PATH_DEPTH = 0.8;
  var PATH_WAIST = 1.2;
  var PATH_BEND = 3;
  var Z_NEAR = 0.22;
  var SPREAD = 1.5;
  var SPREAD_FROM = 0.3;
  var SPREAD_EASE = 0.15;
  var SPREAD_MAX = 9;
  var EDGE_START = 0.55;
  var EDGE_CURVE = 2.6;
  var FLARE = 1.3;
  var SMEAR = 0.6;
  var DISPERSION = 0.5;
  var BLUR = 4.7;
  var VIVID = 0.4;
  var SOFT_PX = 46;
  var SIDE_LIGHT = 0.5;
  var HOVER_GROW = 0.2;
  var HOVER_FREQ = 1.1;
  var HOVER_DAMP = 0.62;
  var HOVER_LIGHT = 10;
  var DRAG_HOLD = 50;
  var FOCUS_EASE = 7;
  var FOCUS_DIM = 0.88;
  var FOCUS_SPREAD = 1.2;
  var AUTO_MOVE = 1.8;
  var AUTO_HOLD = 1.2;
  var AUTO_RESUME = 0.4;
  var INTRO_DUR = 1.6;
  var OUTRO_DUR = 0.32;
  var CHROMA = 0.022;
  var CHROMA_SPEED = 2.5;
  var LEAN_PER = 0.7;
  var LEAN_MAX = 3.5;
  var LEAN_FREQ = 0.9;
  var LEAN_DAMP = 0.45;
  var AUTO_ROLL_AMP = 5.0;
  var DRIFT_X = 0.025;
  var DRIFT_Y = 0.016;
  var WHEEL_TRAVEL = 180;
  var TWO_PI = Math.PI * 2;
  var DEG = Math.PI / 180;
  var COLS = 28;
  var VERTS_PER_TILE = (COLS + 1) * 2;
  var FLOATS_PER_VERT = 6;

  /* ======================================================================
     State
     ====================================================================== */
  var current = -1;
  var targetPos = 0;
  var pos = 0;
  var prevPos = 0;
  var startIdx = 0;
  var hasHash = false;
  var autoOn = !isReduced();
  var animReady = false;
  var loaderDone = false;
  var loadingStarted = false;
  var userInteracted = false;
  var lastInput = 0;
  var suppressClickUntil = 0;
  var LOADER_TIMEOUT = 0;
  var rollDeg = 0;
  var leanA = 0, leanV = 0;
  var driftX = 0, driftY = 0;
  var chromaVel = 0;
  var chromaUV = 0;
  var restTimer = AUTO_HOLD;
  var wheelActive = false;
  var wheelLastAt = 0;
  var wheelDir = 1;
  var reducedWheelLock = 0;
  var introTween = null;
  var autoTween = null;
  var outroTween = null;
  var drag = null;
  var press = null;
  var tapClose = null;
  var navigating = false;
  var launchActive = false;
  var launchTimers = [];

  var focus = { on: false, project: -1, k: 0, t: 0, rect: null, savedUrl: '', savedTitle: '', savedGlow: '' };
  var hover = { project: -1 };
  var hoverA = new Float32Array(N);
  var hoverV = new Float32Array(N);
  var hoverT = new Float32Array(N);
  var anyHover = 0;
  var projectK = new Int16Array(N);
  var screenTiles = [];
  var layout = { W: 1, H: 1, size: 0.305, shiftX: -0.15, shiftY: 0.085, eyeX: -0.3, eye: 1.986, aspect: 1.7778, screenAspect: 1.6, isMobile: false };

  var pathTab = null;
  var pathTmp = { x: 0, z: 0 };
  var sLimit = 1;
  var eye = 1.986;
  var pathEyeForBake = 0;

  var gl = null;
  var glReady = false;
  var glFailed = false;
  var glContextLost = false;
  var glListenersBound = false;
  var textureLoadGen = 0;
  var canvasW = 0, canvasH = 0;
  var fboW = 0, fboH = 0;
  var sceneProg = null, lensProg = null;
  var sceneU = {}, lensU = {}, sceneAttr = {}, lensAttr = {};
  var fbo = null, fboTex = null, tileBuf = null, quadBuf = null, axisTex = null;
  var textures = [];
  var textureAspects = new Float32Array(N);
  var axisData = new Uint8Array(256 * 4);
  var axisVals = new Float32Array(256);
  var axisW = new Float32Array(256);
  var axisHas = new Uint8Array(256);
  var axisSmooth = new Float32Array(256);
  var axisReady = false;
  var lensOff = false;

  var perf = { acc: 0, frames: 0, quality: 1, enabled: false, warmup: 0 };

  var pointer = { x: -9999, y: -9999, has: false, overStage: false, overUI: false, interactive: null };
  var cursorState = { enabled: false, x: -9999, y: -9999, tx: -9999, ty: -9999, lastLabel: null, inited: false, tagW: 0, tagH: 0 };
  var focusWithin = false;

  function fullPoster(ch) { return ch.poster.replace(/-960\.webp$/, '.webp'); }

  /* ======================================================================
     Bottom-left chapter list — looping vertical strip, slow-motion thumbnail,
     wave indentation and yellow active-line highlight (desktop); the current
     chapter line only at the bottom-left on mobile.
     ====================================================================== */
  var listClone = null;
  var listRows = [];
  var listMetrics = { measured: false, rowH: 18, gap: 3, pitch: 21, n: N, copyH: 180, origin: 9, copy: 0 };
  var listThumbFront = null;
  var listThumbIdx = -1;

  function swapListThumb(idx, animate) {
    if (!indexListThumbImgs.length) return;
    var ch = CHAPTERS[idx];
    if (!ch) return;
    var imgs = indexListThumbImgs;
    if (!animate) {
      imgs[0].src = ch.poster;
      imgs[0].classList.add('is-shown');
      imgs[1].classList.remove('is-shown');
      listThumbFront = imgs[0];
      return;
    }
    var cur = listThumbFront || imgs[0];
    var next = cur === imgs[0] ? imgs[1] : imgs[0];
    var revealed = false;
    function reveal() {
      if (revealed) return;
      revealed = true;
      next.onload = null;
      next.onerror = null;
      next.classList.add('is-shown');
      cur.classList.remove('is-shown');
      listThumbFront = next;
    }
    next.onload = reveal;
    next.onerror = reveal;
    next.src = ch.poster;
    if (next.complete && next.naturalWidth) reveal();
  }

  function updateListThumb(idx, animate) {
    if (isMobile) { listThumbIdx = -1; return; }
    if (idx === listThumbIdx) return;
    listThumbIdx = idx;
    swapListThumb(idx, animate);
  }

  function initIndexList() {
    if (!indexTrack || !indexList) return;
    $$('button', indexList).forEach(function (btn) { btn.setAttribute('data-cursor', 'VIEW'); });
    if (!listClone) {
      listClone = indexList.cloneNode(true);
      listClone.classList.add('orbit-index-clone');
      listClone.removeAttribute('id');
      listClone.removeAttribute('aria-label');
      listClone.removeAttribute('aria-labelledby');
      $$('button', listClone).forEach(function (btn) {
        btn.tabIndex = -1;
        btn.removeAttribute('aria-current');
        btn.setAttribute('data-cursor', 'VIEW');
      });
      $$('li', listClone).forEach(function (li) { li.classList.remove('is-active'); });
      indexTrack.appendChild(listClone);
    }
    indexBtns = $$('.orbit-index button', indexTrack);
    listRows = [];
    for (var copy = 0; copy < 2; copy++) {
      var listEl = copy === 0 ? indexList : listClone;
      $$('button', listEl).forEach(function (btn) {
        var idx = parseInt(btn.getAttribute('data-index'), 10);
        if (isNaN(idx)) idx = 0;
        listRows.push({ btn: btn, li: btn.parentNode, project: mod(idx, N), copy: copy, progress: -1, away: null, hover: false });
      });
    }
    indexTrack.addEventListener('click', function (e) {
      if (dialog && dialog.open) return;
      var btn = e.target && e.target.closest ? e.target.closest('button[data-index]') : null;
      if (!btn || !indexTrack.contains(btn)) return;
      var idx = parseInt(btn.getAttribute('data-index'), 10);
      if (!isNaN(idx)) goTo(idx);
    });
    measureIndexList();
  }

  function measureIndexList() {
    if (!indexTrack || !listRows.length) return;
    if (isMobile) { listMetrics.measured = false; return; }
    var rowRect = listRows[0].btn.getBoundingClientRect();
    var rowH = rowRect.height || 18;
    var gap = 3;
    if (listClone) {
      var mt = parseFloat(window.getComputedStyle(listClone).marginTop);
      if (isFinite(mt)) gap = mt;
    }
    listMetrics.rowH = rowH;
    listMetrics.gap = gap;
    listMetrics.pitch = rowH + gap;
    listMetrics.n = N;
    listMetrics.copyH = N * listMetrics.pitch;
    listMetrics.origin = rowH * 0.5;
    listMetrics.copy = 0;
    listMetrics.measured = true;
    if (indexViewport) indexViewport.style.setProperty('--list-h', listMetrics.copyH.toFixed(2) + 'px');
    indexTrack.style.transform = 'translate3d(0,0,0)';
    if (indexListThumb) indexListThumb.style.transform = 'translate3d(0,' + (rowH * 0.5).toFixed(2) + 'px,0) translateY(-50%)';
  }

  var listLayout = { listY: 0, thumbY: 0 };
  function computeListLayout(c, f, copy, turn, M, out) {
    var n = M.n, m = n * 2, pitch = M.pitch, rowH = M.rowH, copyH = M.copyH;
    var S = c + f + copy * n;
    for (var i = 0; i < m; i++) {
      var w = Math.round(Math.max(0, 1 - Math.abs(S - i) / 3) * 1000) / 1000;
      var row = listRows[i];
      if (w !== row.progress) { row.progress = w; row.btn.style.setProperty('--progress', w); }
    }
    var ci = c + copy * n;
    var step = f === 0 ? 0 : (f > 0 ? 1 : -1);
    var next = clamp(ci + step, 0, m - 1);
    var midCur = ci * pitch + rowH * 0.5;
    var midNext = next * pitch + rowH * 0.5;
    var yCur = midCur + (midNext - midCur) * Math.abs(f);
    var y = turn * copyH + yCur - copy * copyH + M.origin;
    var thumbY = mod(y * 0.5, copyH);
    out.thumbY = thumbY;
    out.listY = thumbY - yCur;
  }

  function updateIndexList(p) {
    if (isMobile || !indexTrack || !listRows.length) return;
    if (!listMetrics.measured) measureIndexList();
    var M = listMetrics;
    if (!M.measured) return;
    var n = M.n, m = n * 2, pitch = M.pitch, rowH = M.rowH, copyH = M.copyH;
    if (m !== listRows.length) return;
    var k = Math.round(p), turn = Math.floor(k / n);
    var c = k - turn * n, f = p - k;
    var L = listLayout;
    var copy = M.copy;
    computeListLayout(c, f, copy, turn, M, L);
    var slack = 0.75;
    if ((copy === 0 && L.listY > slack) || (copy === 1 && L.listY < -copyH - slack)) {
      copy = 1 - copy;
      computeListLayout(c, f, copy, turn, M, L);
    }
    M.copy = copy;
    indexTrack.style.transform = 'translate3d(0,' + L.listY.toFixed(2) + 'px,0)';
    if (indexListThumb) indexListThumb.style.transform = 'translate3d(0,' + L.thumbY.toFixed(2) + 'px,0) translateY(-50%)';
    for (var i = 0; i < n; i++) {
      var a = (i * pitch + rowH * 0.5) + L.listY;
      var b = ((i + n) * pitch + rowH * 0.5) + L.listY;
      var inA = a >= 0 && a < copyH;
      var inB = b >= 0 && b < copyH;
      var showA = inA === inB ? Math.abs(a - copyH * 0.5) <= Math.abs(b - copyH * 0.5) : inA;
      var awayA = !(showA && a > -rowH && a < copyH + rowH);
      var awayB = !(!showA && b > -rowH && b < copyH + rowH);
      var rowA = listRows[i], rowB = listRows[i + n];
      if (rowA && rowA.away !== awayA) {
        rowA.away = awayA;
        rowA.btn.classList.toggle('is-away', awayA);
        rowA.btn.tabIndex = awayA ? -1 : 0;
        if (awayA) rowA.btn.setAttribute('aria-hidden', 'true'); else rowA.btn.removeAttribute('aria-hidden');
      }
      if (rowB && rowB.away !== awayB) {
        rowB.away = awayB;
        rowB.btn.classList.toggle('is-away', awayB);
        rowB.btn.tabIndex = awayB ? -1 : 0;
        if (awayB) rowB.btn.setAttribute('aria-hidden', 'true'); else rowB.btn.removeAttribute('aria-hidden');
      }
    }
    var hovered = hover.project;
    for (var j = 0; j < m; j++) {
      var r = listRows[j];
      var wantHover = hovered >= 0 && r.project === hovered && !r.away;
      if (r.hover !== wantHover) { r.hover = wantHover; r.btn.classList.toggle('is-hovered', wantHover); }
    }
  }

  /* ======================================================================
     UI — chapter labels, index, sheet, controls
     ====================================================================== */
  function animateFeatureChange() {
    if (!featurePanel || isReduced() || typeof Element === 'undefined' || !Element.prototype.animate) return;
    var els = [featurePanel.querySelector('.feature-meta'), featureTitle, featureSub, featurePanel.querySelector('.feature-actions')];
    els.forEach(function (el, i) {
      if (!el || !el.animate) return;
      if (el._orbitMotion) { try { el._orbitMotion.cancel(); } catch (err) {} }
      el._orbitMotion = el.animate([
        { opacity: 0, transform: 'translateY(9px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 420, delay: i * 45, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' });
    });
  }

  function setActive(idx, opts) {
    opts = opts || {};
    idx = mod(idx, N);
    if (idx === current) return;
    var hadCurrent = current !== -1;
    current = idx;
    var ch = CHAPTERS[idx];

    if (featureMetaNum) featureMetaNum.textContent = ch.num;
    if (featureMetaKind) featureMetaKind.textContent = ch.kind;
    if (featureTitle) featureTitle.textContent = ch.name;
    if (featureSub) featureSub.textContent = ch.sub;
    if (featureLink) {
      var l = ch.caseLink || { label: 'ALL CHAPTERS', href: 'archive.html' };
      featureLink.textContent = l.label;
      featureLink.setAttribute('href', l.href);
      if (l.external) { featureLink.setAttribute('target', '_blank'); featureLink.setAttribute('rel', 'noopener'); }
      else { featureLink.removeAttribute('target'); featureLink.removeAttribute('rel'); }
    }
    indexBtns.forEach(function (btn) {
      var i = parseInt(btn.getAttribute('data-index'), 10);
      var on = i === idx;
      btn.classList.toggle('is-active', on);
      if (btn.parentNode && btn.parentNode.classList) btn.parentNode.classList.toggle('is-active', on);
      if (on) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current');
    });
    fallbackImgs.forEach(function (img, i) {
      img.classList.toggle('is-active', i === idx);
    });
    updateListThumb(idx, !opts.instant && !isReduced());
    if (hadCurrent && !opts.instant) animateFeatureChange();
    if (bgGlow) document.documentElement.style.setProperty('--glow', ch.accent);
    if (announceEl && opts.announce) {
      announceEl.textContent = 'Chapter ' + ch.num + ' of ' + pad2(N) + ': ' + ch.name + '. ' + ch.sub;
    }
    try {
      var newHash = '#' + ch.id;
      if (!navigating && window.location.hash !== newHash) window.history.replaceState(null, '', newHash);
    } catch (err) {}
  }

  function restoreHint() {
    if (!hintEl) return;
    if (focus.on) hintEl.textContent = isMobile ? 'TAP TO CLOSE' : 'CLICK OR ESC TO CLOSE';
    else if (!autoOn) hintEl.textContent = window.innerWidth < 1000 ? 'AUTO ORBIT PAUSED' : 'AUTO ORBIT PAUSED / SCROLL, DRAG OR USE ARROWS';
    else hintEl.textContent = isMobile ? 'SWIPE TO ORBIT' : 'SCROLL / DRAG TO ORBIT';
  }

  function updateAutoUI() {
    if (toggleBtn) {
      toggleBtn.dataset.playing = autoOn ? 'true' : 'false';
      toggleBtn.setAttribute('aria-label', autoOn ? 'Pause automatic rotation' : 'Resume automatic rotation');
      toggleBtn.title = autoOn ? 'Pause auto orbit' : 'Resume auto orbit';
      toggleBtn.setAttribute('data-cursor', autoOn ? 'PAUSE' : 'PLAY');
    }
    restoreHint();
  }

  function openSheet(idxOverride) {
    if (!dialog) return;
    var idx = (idxOverride === undefined || idxOverride === null) ? current : mod(idxOverride, N);
    var ch = CHAPTERS[idx];
    if (!ch) return;
    var img = $('#sheetImg');
    if (img) {
      img.src = isMobile ? ch.poster : fullPoster(ch);
      img.alt = ch.name + ' chapter poster';
    }
    var art = $('.sheet-art');
    if (art) art.style.backgroundColor = ch.accent;
    var meta = $('#sheetMeta');
    if (meta) {
      meta.textContent = '';
      var parts = [ch.num + ' / ' + pad2(N), ch.kind, ch.meta, ch.year];
      parts.forEach(function (part, i) {
        var sp = document.createElement('span');
        sp.textContent = part + (i < parts.length - 1 ? '  ·' : '');
        meta.appendChild(sp);
      });
    }
    var title = $('#sheetTitle'); if (title) title.textContent = ch.name;
    var lede = $('#sheetLede'); if (lede) lede.textContent = ch.lede;
    var facts = $('#sheetFacts');
    if (facts) {
      facts.textContent = '';
      ch.facts.forEach(function (f) {
        var li = document.createElement('li'); li.textContent = f; facts.appendChild(li);
      });
    }
    var actions = $('#sheetActions');
    if (actions) {
      actions.textContent = '';
      ch.actions.forEach(function (a) {
        var el = document.createElement('a');
        el.className = 'pill ' + (a.primary ? 'pill-ink' : 'pill-ghost');
        el.href = a.href;
        el.textContent = a.label + (a.external ? ' ↗' : '');
        if (a.external && /^https?:\/\//i.test(a.href)) { el.target = '_blank'; el.rel = 'noopener'; }
        actions.appendChild(el);
      });
    }
    var tags = $('#sheetTags'); if (tags) tags.textContent = ch.tags.join('  /  ');
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    body.classList.add('sheet-open');
    markInput();
  }

  function closeSheet() {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
    body.classList.remove('sheet-open');
    markInput();
  }

  function initFocusUI() {
    if (focusOpenBtn) focusOpenBtn.tabIndex = -1;
    if (focusCloseBtn) focusCloseBtn.tabIndex = -1;
    if (focusOpenBtn) focusOpenBtn.addEventListener('click', function () {
      openSheet(focus.project !== -1 ? focus.project : current);
    });
    if (focusCloseBtn) focusCloseBtn.addEventListener('click', function () { closeFocus(); });
  }

  function setOrbitBackgroundInert(on) {
    var els = [$('.orbit-ui'), $('.site-head'), $('.skip')];
    els.forEach(function (el) {
      if (!el) return;
      if (on) {
        el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
      } else {
        el.removeAttribute('inert');
        el.removeAttribute('aria-hidden');
      }
    });
  }

  function setFocus(on, projectIdx) {
    if (on) {
      if (!animReady) return;
      if (focus.on && focus.project === projectIdx) return;
      var tile = null;
      for (var i = 0; i < screenTiles.length; i++) {
        if (screenTiles[i].project === projectIdx) { tile = screenTiles[i]; break; }
      }
      if (!tile) return;
      cancelAutoTween();
      cancelIntroForUser();
      wheelActive = false;
      clearPress();
      drag = null;
      if (stage) stage.classList.remove('is-dragging');
      focus.on = true;
      focus.project = projectIdx;
      focus.k = tile.k;
      focus.savedUrl = window.location.pathname + window.location.search + window.location.hash;
      focus.savedTitle = document.title;
      focus.savedGlow = document.documentElement.style.getPropertyValue('--glow');
      if (bgGlow && CHAPTERS[projectIdx]) document.documentElement.style.setProperty('--glow', CHAPTERS[projectIdx].accent);
      try {
        var fc0 = CHAPTERS[projectIdx];
        if (fc0) {
          window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + '#' + fc0.id);
          document.title = fc0.name === 'SoSimTech' ? focus.savedTitle : fc0.name + ' — SoSimTech';
        }
      } catch (err) {}
      if (isReduced()) focus.t = 1;
      // Move focus out of the background before marking it inert/aria-hidden.
      try {
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      } catch (err) {}
      setOrbitBackgroundInert(true);
      body.classList.add('orbit-focus');
      if (focusBar) focusBar.setAttribute('aria-hidden', 'false');
      if (focusOpenBtn) focusOpenBtn.tabIndex = 0;
      if (focusCloseBtn) focusCloseBtn.tabIndex = 0;
      var fc = CHAPTERS[projectIdx];
      if (focusNameEl && fc) focusNameEl.textContent = fc.num + ' / ' + fc.name;
      if (hintEl) hintEl.textContent = isMobile ? 'TAP TO CLOSE' : 'CLICK OR ESC TO CLOSE';
      markInput();
      if (focusOpenBtn) {
        try { focusOpenBtn.focus({ preventScroll: true }); } catch (err) { focusOpenBtn.focus(); }
      }
      if (announceEl && fc) {
        announceEl.textContent = 'Focused chapter ' + fc.num + ' of ' + pad2(N) + ': ' + fc.name + '. Use Open chapter to read it, or Close to return to the orbit.';
      }
    } else {
      if (!focus.on) return;
      var hadBarFocus = !!(focusBar && focusBar.contains(document.activeElement));
      if (hadBarFocus) {
        try { document.activeElement.blur(); } catch (err) {}
      }
      focus.on = false;
      setOrbitBackgroundInert(false);
      body.classList.remove('orbit-focus');
      if (focusBar) focusBar.setAttribute('aria-hidden', 'true');
      if (focusOpenBtn) focusOpenBtn.tabIndex = -1;
      if (focusCloseBtn) focusCloseBtn.tabIndex = -1;
      if (isReduced()) focus.t = 0;
      try {
        if (focus.savedUrl && window.location.pathname + window.location.search + window.location.hash === window.location.pathname + window.location.search + '#' + (CHAPTERS[focus.project] ? CHAPTERS[focus.project].id : '')) {
          window.history.replaceState(window.history.state, '', focus.savedUrl);
        }
        if (focus.savedTitle) document.title = focus.savedTitle;
      } catch (err) {}
      focus.savedUrl = '';
      focus.savedTitle = '';
      if (bgGlow && focus.savedGlow) document.documentElement.style.setProperty('--glow', focus.savedGlow);
      focus.savedGlow = '';
      pointer.overUI = false;
      pointer.overStage = false;
      pointer.interactive = null;
      restoreHint();
      markInput();
      if (hadBarFocus && !(dialog && dialog.open) && openSheetBtn) {
        try { openSheetBtn.focus({ preventScroll: true }); } catch (err) {}
      }
    }
  }
  function closeFocus() { setFocus(false); }
  function focusTile(tile) { if (tile) setFocus(true, tile.project); }

  /* ======================================================================
     Input state helpers
     ====================================================================== */
  function markInput() {
    lastInput = performance.now();
    restTimer = AUTO_RESUME;
    userInteracted = true;
  }
  function cancelAutoTween() {
    if (!autoTween) return;
    autoTween = null;
    // Keep the in-flight fractional position instead of snapping back to the nearest chapter.
    targetPos = pos;
  }

  // Reference-style directional commit: a nudge past 20% in the travel direction advances a
  // chapter, so scrolling/dragging feels eager and never snaps backward against your input.
  function snapTargetDir(dir) {
    var f = targetPos - Math.floor(targetPos);
    if (dir >= 0) targetPos = f > 0.2 ? Math.ceil(targetPos) : Math.floor(targetPos);
    else targetPos = f < 0.8 ? Math.floor(targetPos) : Math.ceil(targetPos);
  }
  function cancelIntroForUser() {
    if (!introTween) return;
    targetPos = introTween.to;
    introTween = null;
  }
  function userInterrupt() {
    cancelIntroForUser();
    cancelAutoTween();
    wheelActive = false;
    markInput();
  }

  function goBy(dir) {
    userInterrupt();
    targetPos = Math.round(targetPos) + dir;
    if (isReduced()) pos = targetPos;
    restTimer = AUTO_RESUME;
  }

  function goTo(idx) {
    userInterrupt();
    var base = Math.round(targetPos);
    var curIdx = mod(base, N);
    var raw = mod(idx - curIdx, N);
    if (raw > N / 2) raw -= N;
    targetPos = base + raw;
    if (isReduced()) pos = targetPos;
    restTimer = AUTO_RESUME;
  }

  /* ======================================================================
     Path math & layout
     ====================================================================== */
  function buildPathTable(maxEye) {
    var maxX = PATH_WAIST * Math.pow((1.8 * maxEye) / PATH_DEPTH, 1 / PATH_BEND);
    var M = 3072;
    var xs = new Float32Array(M + 1), zs = new Float32Array(M + 1), ls = new Float32Array(M + 1);
    var len = 0, px = 0, pz = 0;
    for (var i = 0; i <= M; i++) {
      var x = -maxX + (2 * maxX * i) / M;
      var z = PATH_DEPTH * Math.pow(Math.abs(x) / PATH_WAIST, PATH_BEND);
      if (i > 0) len += Math.hypot(x - px, z - pz);
      xs[i] = x; zs[i] = z; ls[i] = len; px = x; pz = z;
    }
    var S = 2048;
    var tx = new Float32Array(S), tz = new Float32Array(S);
    var j = 0;
    for (var k = 0; k < S; k++) {
      var target = (k / (S - 1)) * len;
      while (j < M - 1 && ls[j + 1] < target) j++;
      var f = (target - ls[j]) / Math.max(ls[j + 1] - ls[j], 1e-9);
      tx[k] = xs[j] + (xs[j + 1] - xs[j]) * f;
      tz[k] = zs[j] + (zs[j + 1] - zs[j]) * f;
    }
    return { len: len, x: tx, z: tz, S: S };
  }

  function pathXZ(s, out) {
    var P = pathTab;
    var t = clamp(s / P.len + 0.5, 0, 1) * (P.S - 1);
    var i = Math.floor(t), f = t - i, j = Math.min(i + 1, P.S - 1);
    out.x = P.x[i] + (P.x[j] - P.x[i]) * f;
    out.z = P.z[i] + (P.z[j] - P.z[i]) * f;
    return out;
  }

  function updatePathLimit() {
    var targetZ = eye - Z_NEAR;
    var lo = 0, hi = pathTab.len / 2;
    for (var it = 0; it < 36; it++) {
      var mid = (lo + hi) * 0.5;
      pathXZ(mid, pathTmp);
      if (pathTmp.z < targetZ) lo = mid; else hi = mid;
    }
    sLimit = lo;
  }

  function computeFocusRect(W, H) {
    var wCss, hCss, cx, cy;
    if (isMobile) {
      var topSafe = 68, bottomSafe = 86;
      var maxW = W * 0.88;
      var maxH = Math.max(110, H - topSafe - bottomSafe - 16);
      wCss = Math.min(maxW, maxH * TILE_ASPECT);
      hCss = wCss / TILE_ASPECT;
      cx = W * 0.5;
      cy = topSafe + (H - topSafe - bottomSafe) * 0.5;
    } else {
      wCss = Math.min(W * 0.56, H * 0.68 * TILE_ASPECT);
      hCss = wCss / TILE_ASPECT;
      cx = W * 0.5;
      cy = H * 0.5 - Math.min(14, H * 0.015);
    }
    return {
      x0: ((cx - wCss / 2) / W) * 2 - 1,
      x1: ((cx + wCss / 2) / W) * 2 - 1,
      y0: 1 - ((cy + hCss / 2) / H) * 2,
      y1: 1 - ((cy - hCss / 2) / H) * 2,
      cx: cx, cy: cy, hw: wCss / 2, hh: hCss / 2
    };
  }

  function computeLayout() {
    var W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight);
    var aspect = W / H;
    var size, shiftX, shiftY, eyeX;
    if (isMobile) {
      var headBottom = siteHead ? siteHead.getBoundingClientRect().bottom : 64;
      var panelTop = featurePanel ? featurePanel.getBoundingClientRect().top : H * 0.45;
      if (!(panelTop > 0) || panelTop === H) panelTop = H * 0.45;
      var top = Math.max(headBottom + 34, 92);
      var bottom = Math.min(panelTop - 10, H - 140);
      if (!(bottom - top > H * 0.15)) {
        top = Math.max(60, headBottom + 10);
        bottom = Math.max(top + Math.min(H * 0.28, 180), H * 0.48);
      }
      // Match the reference's phone sizing (tile width as a share of the viewport width,
      // height follows the 16:9 poster), scaled a little larger on tall phones.
      var phoneShare = aspect < 0.55 ? 0.76 : 0.68;
      size = Math.max(0.14, Math.min(0.30, (phoneShare * aspect) / TILE_ASPECT));
      shiftX = 0;
      shiftY = 1 - (top + bottom) / H;
      eyeX = 0;
    } else {
      size = W > 1650 ? 0.315 : 0.305;
      shiftX = -0.15;
      shiftY = 0.085;
      eyeX = -0.30;
    }
    eye = 1 / (2 * TAN_HALF * size);
    layout.W = W; layout.H = H; layout.aspect = aspect; layout.screenAspect = aspect;
    layout.size = size; layout.shiftX = shiftX; layout.shiftY = shiftY; layout.eyeX = eyeX; layout.eye = eye;
    layout.isMobile = isMobile;
    if (!pathTab || Math.abs(eye - pathEyeForBake) > 0.15) {
      var maxEye = Math.max(eye, 4.2);
      pathTab = buildPathTable(maxEye);
      pathEyeForBake = eye;
    }
    updatePathLimit();
    focus.rect = computeFocusRect(W, H);
  }

  function softEase(x, w) {
    var t = x / w;
    return t > 30 ? x : w * Math.log(1 + Math.exp(t));
  }

  function easeInOutCubic(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // Edge-lens depth for the current lens weight; used to bake the vertical flare into
  // hover/click hit polygons so they line up with the drawn tiles (no horizontal inverse:
  // the reference hit-tests un-smeared tile polygons, avoiding the fold-back near edges).
  function lensDepthAtNdc(ndcX) {
    var band = softEase((Math.abs(ndcX) - EDGE_START) / Math.max(1 - EDGE_START, 0.0001), 0.15);
    return Math.min(Math.pow(Math.max(band, 0), Math.max(EDGE_CURVE, 0.1)), 3.0);
  }

  /* ======================================================================
     Cursor — small bracketed action tag beside the pointer (native pointer stays).
     Scene labels: VIEW over a tile, CLOSE over the focused tile.
     DOM labels come from [data-cursor] on links/buttons (VIEW, CLICK, SAY HI!, …).
     ====================================================================== */
  function onPointerMove(e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.has = true;
    if (!cursorState.enabled) { pointer.interactive = null; pointer.overStage = false; return; }
    var t = e.target;
    if (!t || typeof t.closest !== 'function') { pointer.interactive = null; pointer.overStage = false; pointer.overUI = false; return; }
    pointer.interactive = null;
    pointer.overUI = !!(t && t.closest && t.closest('.orbit-index-wrap,.orbit-controls,.feature-panel,.focus-bar'));
    if (t && t.closest) {
      var inter = t.closest('a,button');
      if (inter) {
        var dc = inter.getAttribute('data-cursor');
        if (dc) pointer.interactive = { label: dc };
      }
    }
    pointer.overStage = !pointer.interactive && contextuallyOverStage(t);
  }

  function contextuallyOverStage(t) {
    return !!(canvas && (t === canvas || (stage && stage.contains(t)))) && !pointer.overUI;
  }

  function syncCursor() {
    var enabled = !!(fineMq.matches && !compactMq.matches && !isMobile);
    cursorState.enabled = enabled;
    if (cursor) body.classList.toggle('has-cursor', enabled);
    if (!enabled) {
      if (cursor) cursor.classList.remove('is-on', 'is-flipped', 'is-below', 'is-above');
      pointer.interactive = null;
      pointer.overStage = false;
      pointer.overUI = false;
      hover.project = -1;
      hoverA.fill(0);
      hoverV.fill(0);
      hoverT.fill(0);
      anyHover = 0;
      if (cursorState) cursorState.lastLabel = null;
    }
  }

  function initCursor() {
    if (!cursor || !cursorLabel) return;
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', function () { pointer.has = false; pointer.overUI = false; });
    window.addEventListener('blur', function () {
      pointer.has = false;
      pointer.overUI = false;
      pointer.overStage = false;
      pointer.interactive = null;
    });
    syncCursor();
    if (compactMq.addEventListener) compactMq.addEventListener('change', syncCursor);
    if (fineMq.addEventListener) fineMq.addEventListener('change', syncCursor);
    window.addEventListener('resize', function () {
      if (cursorState.enabled && cursorState.lastLabel) measureCursorTag();
    }, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { if (cursorState.lastLabel) measureCursorTag(); });
    }
  }

  function pointInFocusRect(x, y) {
    var r = focus.rect;
    if (!r) return false;
    return x >= r.cx - r.hw && x <= r.cx + r.hw && y >= r.cy - r.hh && y <= r.cy + r.hh;
  }

  function setCursorLook(label) {
    if (!cursor || !cursorLabel) return;
    var changed = label !== cursorState.lastLabel;
    if (changed) {
      cursorState.lastLabel = label;
      cursorState.tagW = 0;
      cursorLabel.textContent = '';
      for (var i = 0; i < label.length; i++) {
        var sp = document.createElement('span');
        sp.textContent = label.charAt(i);
        sp.style.animationDelay = (isReduced() ? 0 : (i * 0.1)) + 's';
        cursorLabel.appendChild(sp);
      }
    }
    if (changed || (label && !cursorState.tagW)) measureCursorTag();
    cursor.classList.toggle('is-on', !!label);
  }

  function measureCursorTag() {
    var ct = cursor ? cursor.querySelector('.cursor-text') : null;
    var w = ct ? ct.offsetWidth : 0;
    var h = ct ? ct.offsetHeight : 0;
    var text = cursorState.lastLabel || '';
    cursorState.tagW = w || Math.max(46, text.length * 7.4 + 26);
    cursorState.tagH = h || 22;
    updateCursorFlip();
  }

  function updateCursorFlip() {
    if (!cursor) return;
    if (!cursorState.tagW) {
      cursor.classList.remove('is-flipped', 'is-below', 'is-above');
      return;
    }
    var margin = 8;
    var below = cursorState.y - cursorState.tagH / 2 < margin;
    var above = !below && cursorState.y + cursorState.tagH / 2 > window.innerHeight - margin;
    cursor.classList.toggle('is-flipped', cursorState.x + 14 + cursorState.tagW > window.innerWidth - margin);
    cursor.classList.toggle('is-below', below);
    cursor.classList.toggle('is-above', above);
  }

  function updateCursor(dt) {
    if (!cursor || !cursorLabel || !cursorState.enabled) return;
    if (!cursorState.inited && pointer.has) {
      cursorState.x = pointer.x;
      cursorState.y = pointer.y;
      cursorState.tx = NaN;
      cursorState.ty = NaN;
      cursorState.inited = true;
    }
    var k = isReduced() ? 1 : (1 - Math.exp(-dt * 7.7));
    cursorState.x += (pointer.x - cursorState.x) * k;
    cursorState.y += (pointer.y - cursorState.y) * k;
    if (!isFinite(cursorState.tx) || Math.abs(cursorState.x - cursorState.tx) > 0.01 || Math.abs(cursorState.y - cursorState.ty) > 0.01) {
      cursorState.tx = cursorState.x;
      cursorState.ty = cursorState.y;
      cursor.style.transform = 'translate3d(' + cursorState.x.toFixed(2) + 'px,' + cursorState.y.toFixed(2) + 'px,0)';
    }
    updateCursorFlip();
    var label = '';
    if (pointer.has) {
      if (pointer.interactive) {
        label = pointer.interactive.label || '';
      } else if (pointer.overStage) {
        if (focus.on) {
          if (pointInFocusRect(pointer.x, pointer.y)) label = 'CLOSE';
        } else if (hover.project >= 0) {
          label = 'VIEW';
        }
      }
      if (focusBar && focusBar.contains(document.activeElement)) {} // (focus bar labels come from data-cursor)
    }
    setCursorLook(label);
  }

  /* ======================================================================
     Pointer drag, tap, wheel, keyboard
     ====================================================================== */
  function hitTileAt(x, y) {
    var best = null;
    for (var i = 0; i < screenTiles.length; i++) {
      var t = screenTiles[i];
      if (!t || !t.poly) continue;
      if (pointInPoly(x, y, t.poly)) {
        if (!best || t.depthW < best.depthW) best = t;
      }
    }
    return best;
  }

  // Even-odd crossing test over the sampled top/bottom edge polygon (handles the
  // curved, non-convex tile outline; a 4-corner chord drifts 40-95px off the edge).
  function pointInPoly(px, py, p) {
    var inside = false;
    var n = HIT_PTS;
    for (var i = 0, j = n - 1; i < n; j = i++) {
      var xi = p[i * 2], yi = p[i * 2 + 1];
      var xj = p[j * 2], yj = p[j * 2 + 1];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function handleStageTap(x, y) {
    if (focus.on) { closeFocus(); return; }
    if (!animReady || navigating || launchActive) return;
    if (glFailed || glContextLost || body.classList.contains('use-fallback') || !glReady) {
      var fw = window.innerWidth;
      if (x < fw * 0.2) { goBy(-1); return; }
      if (x > fw * 0.8) { goBy(1); return; }
      if (body.classList.contains('use-fallback')) openSheet(current);
      return;
    }
    var tile = hitTileAt(x, y);
    if (tile) { focusTile(tile); return; }
    var w = window.innerWidth;
    if (x < w * 0.2) goBy(-1);
    else if (x > w * 0.8) goBy(1);
  }

  function clearPress() {
    if (!press) return;
    window.clearTimeout(press.timer);
    press = null;
  }

  function promotePressToDrag() {
    if (!press) return null;
    window.clearTimeout(press.timer);
    var p = press;
    press = null;
    // Held past the threshold or moved: now it counts as a drag/hold (pauses autoplay,
    // hover steps back). A short click never gets here, so it never interrupts either.
    drag = {
      id: p.id, startX: p.startX, startY: p.startY, startPos: pos,
      moved: false, type: p.type, lastT: performance.now(), vel: 0
    };
    return drag;
  }

  function initStageInput() {
    if (!stage) return;
    stage.addEventListener('pointerdown', function (e) {
      if (dialog && dialog.open) return;
      if (body.classList.contains('menu-open')) return;
      if (navigating) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (launchActive) return;
      if ((press && e.pointerId !== press.id) || (drag && e.pointerId !== drag.id) || (tapClose && e.pointerId !== tapClose.id)) return;
      if (focus.on) {
        tapClose = { id: e.pointerId, x: e.clientX, y: e.clientY };
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
        return;
      }
      if (!animReady) return;
      clearPress();
      drag = null;
      var pid = e.pointerId;
      press = { id: pid, startX: e.clientX, startY: e.clientY, type: e.pointerType, timer: 0 };
      press.timer = window.setTimeout(function () {
        if (!press || press.id !== pid) return;
        promotePressToDrag();
      }, DRAG_HOLD);
      try { stage.setPointerCapture(pid); } catch (err) {}
    });

    stage.addEventListener('pointermove', function (e) {
      if (tapClose) return;
      if (press && e.pointerId === press.id) {
        var pdx = e.clientX - press.startX;
        var pdy = e.clientY - press.startY;
        if (Math.abs(pdx) <= 6 && Math.abs(pdy) <= 6) return;
        var allowPress = Math.abs(pdx) > Math.abs(pdy) * 0.75 || e.pointerType === 'touch';
        if (!allowPress) { clearPress(); return; }
        if (!promotePressToDrag()) return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.startX;
      var dy = e.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
          var allow = Math.abs(dx) > Math.abs(dy) * 0.75 || e.pointerType === 'touch';
          if (!allow) { drag = null; return; }
          userInterrupt();
          drag.moved = true;
          drag.startPos = pos;
          drag.startX = e.clientX;
          drag.startY = e.clientY;
          drag.vel = 0;
          drag.lastT = performance.now();
          stage.classList.add('is-dragging');
          if (hintEl) hintEl.textContent = 'RELEASE TO SETTLE';
          restoreHintLater();
        }
      }
      if (drag && drag.moved) {
        var travel;
        if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) * 0.8) travel = -dy;
        else travel = dx;
        var stepPx = Math.max(150, Math.min(window.innerWidth * 0.42, 540));
        var newPos = drag.startPos - travel / stepPx;
        var now = performance.now();
        var dtm = Math.max(8, now - drag.lastT) / 1000;
        var inst = (newPos - pos) / dtm;
        drag.vel = drag.vel * 0.65 + inst * 0.35;
        drag.lastT = now;
        pos = newPos;
        markInput();
      }
    });

    function finishPointer(e) {
      if (tapClose && (!e || e.pointerId === tapClose.id)) {
        var tc = tapClose;
        tapClose = null;
        try { stage.releasePointerCapture(tc.id); } catch (err) {}
        if (e && e.type === 'pointerup') {
          if (Math.abs(e.clientX - tc.x) < 10 && Math.abs(e.clientY - tc.y) < 10) closeFocus();
        }
        return;
      }
      if (press && (!e || e.pointerId === press.id)) {
        var ppid = press.id;
        clearPress();
        try { stage.releasePointerCapture(ppid); } catch (err) {}
        if (e && e.type === 'pointerup') {
          if (performance.now() < suppressClickUntil) return;
          if (dialog && dialog.open) return;
          handleStageTap(e.clientX, e.clientY);
        }
        return;
      }
      if (!drag || (e && e.pointerId !== drag.id)) return;
      var d = drag;
      drag = null;
      if (stage) stage.classList.remove('is-dragging');
      try { stage.releasePointerCapture(d.id); } catch (err) {}
      if (d.moved) {
        if (isReduced()) {
          targetPos = Math.round(pos);
          pos = targetPos;
        } else {
          // decay stale velocity if the finger paused before release, then fling + directional commit
          var liftAge = Math.max(0, performance.now() - d.lastT) / 1000;
          var vel = d.vel * Math.exp(-liftAge * 14);
          var fling = clamp(vel * 0.14, -1.6, 1.6);
          targetPos = pos + fling;
          snapTargetDir(pos >= d.startPos ? 1 : -1);
        }
        suppressClickUntil = performance.now() + 280;
        markInput();
        restoreHint();
        return;
      }
      if (e && e.type === 'pointerup') {
        if (performance.now() < suppressClickUntil) return;
        if (dialog && dialog.open) return;
        handleStageTap(e.clientX, e.clientY);
      }
    }
    stage.addEventListener('pointerup', finishPointer);
    stage.addEventListener('pointercancel', finishPointer);
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  var hintRestoreTimer = 0;
  function restoreHintLater() {
    window.clearTimeout(hintRestoreTimer);
    hintRestoreTimer = window.setTimeout(function () {
      if (!drag) restoreHint();
    }, 1300);
  }

  function initWheelKeys() {
    window.addEventListener('wheel', function (e) {
      if (e.ctrlKey) return;
      if (dialog && dialog.open) return;
      if (body.classList.contains('menu-open')) return;
      e.preventDefault();
      if (!animReady || navigating || launchActive) return;
      if (focus.on) return;
      var delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode === 1) delta *= 16;
      else if (e.deltaMode === 2) delta *= window.innerHeight;
      if (!delta) return;
      if (isReduced()) {
        var nowR = performance.now();
        if (nowR < reducedWheelLock) return;
        reducedWheelLock = nowR + 260;
        userInterrupt();
        targetPos = Math.round(pos) + (delta > 0 ? 1 : -1);
        pos = targetPos;
        restTimer = AUTO_RESUME;
        return;
      }
      var d = clamp(delta, -WHEEL_TRAVEL * 1.5, WHEEL_TRAVEL * 1.5);
      if (!wheelActive) {
        userInterrupt();
        wheelActive = true;
        targetPos = pos;
      } else {
        cancelIntroForUser();
        cancelAutoTween();
        markInput();
      }
      wheelDir = d > 0 ? 1 : -1;
      targetPos += d / WHEEL_TRAVEL;
      wheelLastAt = performance.now();
    }, { passive: false });

    document.addEventListener('keydown', function (e) {
      if (dialog && dialog.open) return;
      if (body.classList.contains('menu-open')) return;
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
      if (navigating || launchActive) return;
      if (e.key === 'Escape') {
        if (focus.on) { e.preventDefault(); closeFocus(); }
        return;
      }
      if (focus.on) {
        if (e.key === 'Tab') {
          e.preventDefault();
          var trap = [focusOpenBtn, focusCloseBtn].filter(function (el) { return !!el; });
          if (trap.length) {
            var cur = trap.indexOf(document.activeElement);
            var nxt = cur < 0 ? (e.shiftKey ? trap.length - 1 : 0) : (cur + (e.shiftKey ? -1 : 1) + trap.length) % trap.length;
            trap[nxt].focus();
          }
        }
        return;
      }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goBy(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goBy(1); }
      else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
      else if (e.key === 'End') { e.preventDefault(); goTo(N - 1); }
    });
  }

  function initOutroLinks() {
    document.addEventListener('click', function (e) {
      if (navigating || isReduced() || launchActive) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      if (a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
      if (dialog && dialog.open) return;
      var url;
      try { url = new URL(a.href, window.location.href); } catch (err) { return; }
      if (url.origin !== window.location.origin) return;
      if (url.protocol === 'mailto:' || url.protocol === 'tel:') return;
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
      e.preventDefault();
      if (focus.on) setFocus(false);
      navigating = true;
      body.classList.add('is-leaving');
      cancelAutoTween();
      cancelIntroForUser();
      outroTween = { from: pos, to: pos + 2.4, t: 0, done: false, href: url.href };
      var destUrl = url.href;
      window.setTimeout(function () { if (outroTween && !outroTween.done) { outroTween.done = true; window.location.href = destUrl; } }, 650);
      window.setTimeout(function () {
        if (!navigating) return;
        navigating = false;
        outroTween = null;
        body.classList.remove('is-leaving', 'orbit-focus');
        focus.on = false;
        focus.t = 0;
        restoreHint();
      }, 2600);
    });
  }

  /* ======================================================================
     Shaders — WebGL2 (GLSL ES 3.00)
     ====================================================================== */
  var SPECTRUM = [
    ['#fff700', 0.8], ['#ff9a3c', 0.9], ['#ff4fa8', 1.0],
    ['#7b4dff', 1.21], ['#1d46f2', 1.0], ['#3fe0ff', 1.0]
  ];
  function linColor(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function specVec(hex, w) {
    var n = parseInt(hex.slice(1), 16);
    var vals = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
      return (linColor(v / 255) * w).toFixed(4);
    });
    return 'vec3(' + vals.join(', ') + ')';
  }
  function spectrumGLSL() {
    var s = 'vec3 spectrum(float t) {\n';
    s += '  float x = clamp(t, 0.0, 1.0) * ' + (SPECTRUM.length - 1).toFixed(1) + ';\n';
    s += '  vec3 c = ' + specVec(SPECTRUM[0][0], SPECTRUM[0][1]) + ';\n';
    for (var i = 1; i < SPECTRUM.length; i++) {
      s += '  c = mix(c, ' + specVec(SPECTRUM[i][0], SPECTRUM[i][1]) + ', clamp(x - ' + (i - 1).toFixed(1) + ', 0.0, 1.0));\n';
    }
    s += '  return c;\n}';
    return s;
  }

  var SCENE_VERT = [
    '#version 300 es',
    'layout(location=0) in vec4 aClip;',
    'layout(location=1) in vec2 aUv;',
    'out vec2 vUv;',
    'void main(){',
    '  gl_Position = aClip;',
    '  vUv = aUv;',
    '}'
  ].join('\n');

  var SCENE_FRAG = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv;',
    'out vec4 outColor;',
    'uniform sampler2D uTex;',
    'uniform float uAspect;',
    'uniform float uImgAspect;',
    'uniform float uOpacity;',
    'uniform float uChroma;',
    'uniform float uRadius;',
    'void main(){',
    '  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);',
    '  float r = uRadius;',
    '  vec2 q = abs(p) - (vec2(uAspect * 0.5, 0.5) - r);',
    '  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;',
    '  float a = 1.0 - smoothstep(-0.0015, 0.0045, d);',
    '  if (a <= 0.0) discard;',
    '  // Cover-fit the poster into the tile current (hover-grown) aspect so widening',
    '  // scales the image uniformly and crops vertically instead of stretching it.',
    '  vec2 cover = vec2(1.0);',
    '  if (uAspect > uImgAspect) cover.y = uImgAspect / max(uAspect, 0.0001);',
    '  else cover.x = uAspect / max(uImgAspect, 0.0001);',
    '  vec2 c = (clamp(vUv, 0.0, 1.0) - 0.5) * cover + 0.5;',
    '  vec3 col;',
    '  if (abs(uChroma) > 0.0004) {',
    '    vec2 sp = vec2(uChroma, 0.0);',
    '    col = vec3(texture(uTex, clamp(c + sp, 0.0, 1.0)).r, texture(uTex, clamp(c, 0.0, 1.0)).g, texture(uTex, clamp(c - sp, 0.0, 1.0)).b);',
    '  } else {',
    '    col = texture(uTex, clamp(c, 0.0, 1.0)).rgb;',
    '  }',
    '  a *= uOpacity;',
    '  outColor = vec4(col * a, a);',
    '}'
  ].join('\n');

  var LENS_VERT = [
    '#version 300 es',
    'layout(location=0) in vec2 aPos;',
    'out vec2 vUv;',
    'void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }'
  ].join('\n');

  var LENS_FRAG = [
    '#version 300 es',
    'precision highp float;',
    '#define SAMPLES 12',
    '#define RIM_CAP 0.75',
    '#define EDGE_MAX 3.0',
    '#define EDGE_EASE 0.15',
    '#define AXIS_RANGE 1.5',
    'uniform sampler2D uScene;',
    'uniform sampler2D uAxisX;',
    'uniform vec2 uRes;',
    'uniform vec4 uBandX;',
    'uniform float uWeight;',
    'uniform vec4 uLook;',
    'in vec2 vUv;',
    'out vec4 outColor;',
    spectrumGLSL(),
    'float easeIn(float x, float w){ return x / w > 30.0 ? x : w * log(1.0 + exp(x / w)); }',
    'float bandAt(float a){ return easeIn((abs(a) - uBandX.x) / max(1.0 - uBandX.x, 0.0001), EDGE_EASE); }',
    'float depthAt(float a){ return min(pow(bandAt(a), max(uBandX.y, 0.1)), EDGE_MAX); }',
    'float flareOf(float e, float t){ return 1.0 + uBandX.z * e * (1.0 + uLook.x * (2.0 * t - 1.0)); }',
    'float axisX(float x){ return texture(uAxisX, vec2(clamp(x / AXIS_RANGE * 0.5 + 0.5, 0.0, 1.0), 0.5)).r * 2.0 - 1.0; }',
    'float fringe(float c){ return 1.0 - pow(1.0 - clamp(c, 0.0, 1.0), 2.5); }',
    'void main(){',
    '  vec2 p = vUv * 2.0 - 1.0;',
    '  float ex = uWeight * depthAt(p.x);',
    '  float deep = min(ex, 1.0);',
    '  vec4 own = textureLod(uScene, vUv, 0.0);',
    '  if (deep < 0.000001) { outColor = own; return; }',
    '  vec2 px = 2.0 / uRes;',
    '  float mx = axisX(p.x);',
    '  float n = float(SAMPLES);',
    '  float spread = 1.0 + uLook.x;',
    '  float alongX = uBandX.w * ex * spread / n / px.x;',
    '  float acrossX = abs(p.y - mx) * (1.0 / flareOf(ex, 0.0) - 1.0 / flareOf(ex, 1.0)) / n / px.y;',
    '  float spacing = max(abs(alongX), abs(acrossX));',
    '  float lod = log2(exp2(uLook.y * deep) + max(spacing, 1.0) - 1.0);',
    '  float softX = uLook.w * sqrt(clamp(ex, 0.0, 1.0));',
    '  vec3 image = vec3(0.0), cover = vec3(0.0), total = vec3(0.0);',
    '  for (int i = 0; i < SAMPLES; i++) {',
    '    float t = (float(i) + 0.5) / n;',
    '    float r = mix(fract(float(i) * 0.618034 + 0.31), t, 0.5) * (1.0 + uLook.x * (2.0 * t - 1.0));',
    '    float j = fract(float(i) * 0.381966 + 0.5) - 0.5;',
    '    vec2 q = p;',
    '    q.x -= sign(p.x) * uBandX.w * ex * r;',
    '    float m = axisX(q.x);',
    '    q.y = m + (q.y - m) / flareOf(ex, t) + j * softX * px.y;',
    '    vec4 s = textureLod(uScene, clamp(q * 0.5 + 0.5, 0.0, 1.0), lod);',
    '    vec3 w = spectrum(t);',
    '    total += w; cover += w * s.a; image += w * s.rgb;',
    '  }',
    '  float c = dot(cover / total, vec3(1.0 / 3.0));',
    '  vec3 tinted = image / total / max(c, 0.0001);',
    '  vec3 plain = image / max(cover, vec3(0.0001));',
    '  vec3 col = mix(tinted, plain, RIM_CAP * smoothstep(0.4, 1.0, deep));',
    '  float chroma = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));',
    '  col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.0 + uLook.z * deep * smoothstep(0.04, 0.25, chroma));',
    '  col = clamp(col, 0.0, 1.0);',
    '  float a = mix(c, fringe(c), smoothstep(0.0, 0.2, deep));',
    '  outColor = vec4(col * a, a);',
    '}'
  ].join('\n');

  /* ======================================================================
     WebGL setup
     ====================================================================== */
  function compileShader(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Orbit shader compile failed: ' + log);
    }
    return sh;
  }

  function linkProgram(vsSrc, fsSrc) {
    var vs = compileShader(gl.VERTEX_SHADER, vsSrc);
    var fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Orbit program link failed: ' + gl.getProgramInfoLog(prog));
    }
    return prog;
  }

  function resizeGL() {
    if (!gl) return;
    computeLayout();
    var W = layout.W, H = layout.H;
    var baseDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 1.5);
    var dpr = baseDpr * perf.quality;
    var maxPx = (isMobile ? 1.7e6 : 3.0e6) * perf.quality;
    var px = W * H * dpr * dpr;
    if (px > maxPx) dpr *= Math.sqrt(maxPx / px);
    if (dpr < 0.6) dpr = 0.6;
    var cw = Math.max(1, Math.round(W * dpr));
    var ch = Math.max(1, Math.round(H * dpr));
    if (cw !== canvasW || ch !== canvasH) {
      canvasW = cw; canvasH = ch;
      canvas.width = cw; canvas.height = ch;
    }
    if (cw !== fboW || ch !== fboH) setupFBO(cw, ch);
  }

  function setupFBO(w, h) {
    if (!gl) return;
    if (!fbo) fbo = gl.createFramebuffer();
    if (!fboTex) fboTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
    var status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Orbit framebuffer incomplete: ' + status);
    fboW = w; fboH = h;
  }

  function initGL() {
    if (gl || glFailed || loadingStarted || glContextLost) return;
    loadingStarted = true;
    glFailed = false;
    glReady = false;
    resetGLResources();
    try {
      gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, powerPreference: 'high-performance' });
    } catch (err) { gl = null; }
    if (!gl) { loadingStarted = false; failGL('webgl2 unavailable'); return; }
    try {
      sceneProg = linkProgram(SCENE_VERT, SCENE_FRAG);
      lensProg = linkProgram(LENS_VERT, LENS_FRAG);
      sceneAttr = { aClip: gl.getAttribLocation(sceneProg, 'aClip'), aUv: gl.getAttribLocation(sceneProg, 'aUv') };
      var sn = ['uTex', 'uAspect', 'uImgAspect', 'uOpacity', 'uChroma', 'uRadius'];
      sn.forEach(function (n) { sceneU[n] = gl.getUniformLocation(sceneProg, n); });
      var ln = ['uScene', 'uAxisX', 'uRes', 'uBandX', 'uWeight', 'uLook'];
      ln.forEach(function (n) { lensU[n] = gl.getUniformLocation(lensProg, n); });
      lensAttr.aPos = gl.getAttribLocation(lensProg, 'aPos');
      tileBuf = gl.createBuffer();
      quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      axisTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, axisTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, axisData);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, null);
      resizeGL();
    } catch (err) { loadingStarted = false; failGL(err); return; }

    if (!glListenersBound) {
      glListenersBound = true;
      canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
        glContextLost = true;
        glReady = false;
        perf.enabled = false;
        loadingStarted = false;
        textureLoadGen++;
        gl = null;
        resetGLResources();
        reducedKey = '';
        body.classList.add('use-fallback');
        if (!loaderDone) finishLoader();
      });
      canvas.addEventListener('webglcontextrestored', function () {
        glContextLost = false;
        glFailed = false;
        gl = null;
        loadingStarted = false;
        reducedKey = '';
        try { initGL(); } catch (err) { failGL(err); }
      });
    }
    glReady = false;
    loadTextures();
  }

  function resetGLResources() {
    textures = [];
    sceneProg = null; lensProg = null;
    sceneU = {}; lensU = {};
    sceneAttr = {}; lensAttr = {};
    fbo = null; fboTex = null;
    tileBuf = null; quadBuf = null; axisTex = null;
    fboW = 0; fboH = 0;
    textureAspects.fill(TILE_ASPECT);
  }

  function loadTextures() {
    var gen = ++textureLoadGen;
    textures = new Array(N);
    var first = current >= 0 ? current : startIdx;
    var order = [];
    var seen = {};
    function addIndex(i) {
      i = mod(i, N);
      if (seen[i]) return;
      seen[i] = true;
      order.push(i);
    }
    addIndex(first);
    for (var d = 1; d < N; d++) {
      addIndex(first + d);
      addIndex(first - d);
    }
    if (!gl) return;
    for (var pi = 0; pi < N; pi++) {
      if (!CHAPTERS[pi]) continue;
      try { textures[pi] = makePlaceholderTexture(CHAPTERS[pi]); } catch (err) {}
    }
    var initial = order.slice(0, Math.min(3, N));
    var rest = order.slice(initial.length);
    var initialPending = initial.length;
    var restLeft = rest.slice();
    var restActive = 0;
    var ready = false;
    var totalDone = 0;

    function becomeReady() {
      if (ready || gen !== textureLoadGen || glContextLost || glFailed || !gl) return;
      ready = true;
      glReady = true;
      reducedKey = '';
      body.classList.remove('use-fallback');
      if (!loaderDone) finishLoader();
      pumpRest();
    }

    function loadOne(i, isInitial) {
      var ch = CHAPTERS[i];
      if (!ch) return Promise.resolve();
      return loadImage(isMobile ? ch.poster : fullPoster(ch)).then(function (img) {
        if (gen !== textureLoadGen || glContextLost || glFailed || !gl) return;
        try {
          var tex = makeTexture(img);
          var old = textures[i];
          textures[i] = tex;
          textureAspects[i] = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : TILE_ASPECT;
          if (old) { try { gl.deleteTexture(old); } catch (err) {} }
          reducedKey = '';
        } catch (err) {
          // Keep the chapter placeholder when a single poster cannot be decoded.
        }
      }, function () {
        // Keep the chapter placeholder when a single poster cannot be loaded.
      }).then(function () {
        if (gen !== textureLoadGen) return;
        totalDone++;
        if (!loaderDone) setProgress(Math.min(totalDone, N));
        if (isInitial) {
          initialPending--;
          if (initialPending === 0) becomeReady();
        }
      });
    }

    function pumpRest() {
      if (gen !== textureLoadGen || glContextLost || glFailed || !gl) return;
      while (restActive < 2 && restLeft.length) {
        (function (idx) {
          restActive++;
          loadOne(idx, false).then(function () {
            restActive--;
            pumpRest();
          });
        })(restLeft.shift());
      }
    }

    if (!initial.length) { becomeReady(); return; }
    for (var ii = 0; ii < initial.length; ii++) loadOne(initial[ii], true);
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Image failed: ' + src)); };
      img.src = src;
    });
  }

  function textureFromCanvas(c) {
    if (!gl) return null;
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    try {
      var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    } catch (err) {}
    return tex;
  }

  function makeTexture(img) {
    var c = document.createElement('canvas');
    var tw = isMobile ? 1024 : 1600;
    var th = Math.round(tw * 9 / 16);
    c.width = tw; c.height = th;
    var ctx = c.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.drawImage(img, 0, 0, tw, th);
    return textureFromCanvas(c);
  }

  function makePlaceholderTexture(ch) {
    var tw = isMobile ? 512 : 640;
    var th = Math.round(tw * 9 / 16);
    var c = document.createElement('canvas');
    c.width = tw; c.height = th;
    var ctx = c.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.fillStyle = '#161922';
    ctx.fillRect(0, 0, tw, th);
    var accent = ch.accent || '#f2ff3d';
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, tw, Math.max(4, Math.round(th * 0.055)));
    ctx.strokeStyle = 'rgba(228,232,235,.075)';
    ctx.lineWidth = Math.max(1, Math.round(tw / 900));
    var step = Math.round(tw / 24);
    for (var gx = step; gx < tw; gx += step) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, th); ctx.stroke(); }
    for (var gy = step; gy < th; gy += step) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(tw, gy); ctx.stroke(); }
    var pad = Math.round(tw * 0.06);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#e4e8eb';
    ctx.font = '600 ' + Math.round(tw * 0.14) + 'px "JetBrains Mono", monospace';
    ctx.fillText(ch.num || '', pad, Math.round(th * 0.34));
    var name = ch.name || '';
    var size = Math.round(tw * 0.115);
    var maxW = tw - pad * 2;
    ctx.font = '700 ' + size + 'px "Space Grotesk", sans-serif';
    while (size > 24 && ctx.measureText(name).width > maxW) {
      size -= Math.max(2, Math.round(tw * 0.006));
      ctx.font = '700 ' + size + 'px "Space Grotesk", sans-serif';
    }
    ctx.fillText(name, pad, Math.round(th * 0.56));
    ctx.font = '500 ' + Math.round(tw * 0.032) + 'px "JetBrains Mono", monospace';
    ctx.fillStyle = accent;
    ctx.fillText(String(ch.kind || '').toUpperCase(), pad, Math.round(th * 0.68));
    return textureFromCanvas(c);
  }

  function failGL(reason) {
    if (glFailed) return;
    glFailed = true;
    glReady = false;
    loadingStarted = false;
    textureLoadGen++;
    body.classList.add('use-fallback');
    if (reason && window.console && console.warn) console.warn('Orbit WebGL unavailable, using image fallback.', reason);
    if (!loaderDone) { animReady = true; finishLoader(); }
  }

  /* ======================================================================
     Loader
     ====================================================================== */
  function prepareLaunchText() {
    if (!loader) return;
    var lines = $$('.launch-typed', loader);
    var offset = 0;
    lines.forEach(function (el, lineIndex) {
      var text = el.getAttribute('data-launch-text') || el.textContent || '';
      el.textContent = '';
      var chars = Array.from(text);
      chars.forEach(function (ch) {
        var sp = document.createElement('span');
        sp.textContent = ch === ' ' ? '\u00A0' : ch;
        sp.style.setProperty('--d', offset.toFixed(3) + 's');
        el.appendChild(sp);
        offset += 0.018;
      });
      if (lineIndex === 0) {
        var dot = $('.launch-dot', loader);
        if (dot) dot.style.animationDelay = (offset + 0.06).toFixed(3) + 's';
      }
      offset += 0.09;
    });
  }

  function clearLaunchTimers() {
    for (var i = 0; i < launchTimers.length; i++) window.clearTimeout(launchTimers[i]);
    launchTimers = [];
  }

  function beginPerf() {
    perf.enabled = true;
    perf.acc = 0;
    perf.frames = 0;
    perf.warmup = 1.4;
  }

  function simpleFinish() {
    launchActive = false;
    introTween = null;
    clearLaunchTimers();
    pos = targetPos;
    prevPos = pos;
    if (loader) loader.classList.add('is-done');
    if (launchLogo) launchLogo.style.display = 'none';
    body.classList.remove('is-launching', 'is-landing');
    body.classList.add('is-ready', 'is-landed');
    restTimer = AUTO_HOLD;
    updateAutoUI();
    restoreHint();
    beginPerf();
  }

  function skipLaunch() {
    if (!launchActive || !animReady) return;
    try { window.sessionStorage.setItem('sosim:landed', '1'); } catch (err) {}
    simpleFinish();
  }

  function startLaunch() {
    launchActive = true;
    clearLaunchTimers();
    body.classList.add('is-launching');
    if (loader) loader.classList.add('is-live');
    pos = targetPos;
    prevPos = pos;
    var baseTarget = targetPos;
    launchTimers.push(window.setTimeout(function () {
      if (window.__sosimLogoIntro) {
        try { window.__sosimLogoIntro(); } catch (err) {}
      }
    }, 180));
    launchTimers.push(window.setTimeout(function () {
      if (!glReady) return;
      var from = baseTarget - N - 0.85;
      introTween = { from: from, to: baseTarget, t: 0, dur: 2.5, pow: 2.4 };
      pos = from;
      prevPos = from;
    }, 440));
    launchTimers.push(window.setTimeout(function () {
      if (loader) loader.classList.add('is-landing');
      body.classList.add('is-ready');
      launchActive = false;
      if (launchLogo) {
        var fromRect = launchLogo.getBoundingClientRect();
        var targetBox = $('.site-head .logo-box') || $('.site-head .logo-home');
        if (targetBox && fromRect.width > 0) {
          var toRect = targetBox.getBoundingClientRect();
          var scale = toRect.width / fromRect.width;
          var dx = toRect.left - fromRect.left;
          var dy = toRect.top - fromRect.top;
          launchLogo.style.transformOrigin = '0 0';
          launchLogo.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px) scale(' + scale.toFixed(4) + ')';
        }
      }
      updateAutoUI();
    }, 2450));
    launchTimers.push(window.setTimeout(function () {
      if (introTween) { pos = targetPos = introTween.to; introTween = null; }
      launchActive = false;
      clearLaunchTimers();
      if (loader) loader.classList.add('is-done');
      if (launchLogo) launchLogo.style.display = 'none';
      body.classList.remove('is-launching');
      body.classList.add('is-landed');
      try { window.sessionStorage.setItem('sosim:landed', '1'); } catch (err) {}
      prevPos = pos;
      restTimer = AUTO_HOLD;
      updateAutoUI();
      restoreHint();
      beginPerf();
    }, 3450));
  }

  function finishLoader() {
    if (loaderDone) return;
    loaderDone = true;
    body.dataset.orbit = 'ready';
    if (loaderBar) loaderBar.style.width = '100%';
    if (loaderNote) loaderNote.textContent = 'ORBIT READY';
    window.clearTimeout(LOADER_TIMEOUT);
    animReady = true;
    if (glReady && !isReduced() && !userInteracted && !navigating && !outroTween && loader && launchLogo) {
      var landedBefore = false;
      try { landedBefore = window.sessionStorage.getItem('sosim:landed') === '1'; } catch (err) {}
      // Returning from a chapter page: land straight on the orbit instead of replaying the launch.
      if (landedBefore) simpleFinish();
      else startLaunch();
    } else {
      simpleFinish();
    }
  }

  function setProgress(done) {
    if (loaderBar) loaderBar.style.width = Math.round((done / N) * 100) + '%';
    if (loaderNote) loaderNote.textContent = done >= N ? 'ORBIT READY' : 'LOADING ' + pad2(done) + ' / ' + pad2(N) + ' CHAPTERS';
  }

  /* ======================================================================
     Lens axis, simulation, rendering
     ====================================================================== */
  function updateLensAxis(cosR, sinR, shiftXcur, shiftYcur) {
    var i, bin;
    axisHas.fill(0);
    axisW.fill(1e9);
    var aspect = layout.screenAspect;
    var samples = 200;
    for (i = 0; i < samples; i++) {
      var s = ((i / (samples - 1)) * 2 - 1) * sLimit;
      pathXZ(s, pathTmp);
      var w = eye - pathTmp.z;
      if (w < 0.03) continue;
      var xCam = pathTmp.x - layout.eyeX;
      var xr = xCam * cosR;
      var yr = xCam * sinR;
      var nx = (xr * KF) / (aspect * w) + shiftXcur;
      var ny = (yr * KF) / w + shiftYcur;
      var d = softEase(Math.abs(nx - shiftXcur) * aspect - SPREAD_FROM, SPREAD_EASE);
      var k = 1 + SPREAD * Math.min(d * d, SPREAD_MAX);
      nx = shiftXcur + (nx - shiftXcur) * k;
      if (Math.abs(nx) > 1.5) continue;
      bin = Math.round(255 * ((nx / 1.5) * 0.5 + 0.5));
      if (bin < 0 || bin > 255) continue;
      if (!axisHas[bin] || w < axisW[bin]) {
        axisHas[bin] = 1;
        axisW[bin] = w;
        axisVals[bin] = ny;
      }
    }
    var first = -1, last = -1;
    for (i = 0; i < 256; i++) {
      if (axisHas[i]) { if (first < 0) first = i; last = i; }
    }
    axisReady = first >= 0;
    if (first < 0) {
      for (i = 0; i < 256; i++) axisSmooth[i] = 0;
    } else {
      for (i = 0; i < first; i++) axisVals[i] = axisVals[first];
      for (i = last + 1; i < 256; i++) axisVals[i] = axisVals[last];
      var prev = first;
      for (i = first + 1; i <= last; i++) {
        if (!axisHas[i]) continue;
        if (i - prev > 1) {
          for (var g = prev + 1; g < i; g++) {
            axisVals[g] = axisVals[prev] + ((axisVals[i] - axisVals[prev]) * (g - prev)) / (i - prev);
          }
        }
        prev = i;
      }
      for (i = 0; i < 256; i++) axisSmooth[i] = axisVals[i];
      for (var pass = 0; pass < 2; pass++) {
        for (i = 0; i < 256; i++) {
          var a = axisSmooth[Math.max(i - 1, 0)], b = axisSmooth[i], c = axisSmooth[Math.min(i + 1, 255)];
          axisVals[i] = 0.25 * (a + 2 * b + c);
        }
        for (i = 0; i < 256; i++) axisSmooth[i] = axisVals[i];
      }
      for (i = 0; i < 256; i++) {
        var v = clamp(axisSmooth[i] * 0.5 + 0.5, 0, 1);
        axisData[i * 4] = Math.round(v * 255);
        axisData[i * 4 + 1] = 0; axisData[i * 4 + 2] = 0; axisData[i * 4 + 3] = 255;
      }
    }
    if (gl) {
      gl.bindTexture(gl.TEXTURE_2D, axisTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, axisData);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
  }

  var HIT_PTS = 2 * (COLS + 1);
  var HIT_FLOATS = HIT_PTS * 2;
  var vertexScratch = new Float32Array(N * VERTS_PER_TILE * FLOATS_PER_VERT);
  var drawPool = [];
  var screenPool = [];
  var drawList = [];
  var hitPolyBuf = new Float32Array(HIT_FLOATS);
  function byDepth(a, b) {
    if (a.focused !== b.focused) return a.focused ? 1 : -1;
    return b.depthW - a.depthW;
  }
  for (var _poolI = 0; _poolI < N; _poolI++) {
    drawPool.push({ project: 0, offset: 0, count: VERTS_PER_TILE, opacity: 1, chroma: 0, radius: 0.03, aspect: TILE_ASPECT, imgAspect: TILE_ASPECT, depthW: 1, focused: false });
    screenPool.push({ project: 0, k: 0, depthW: 1, poly: new Float32Array(HIT_FLOATS) });
  }

  function drawGL() {
    if (!gl || !glReady || !fbo || !fboTex) return;
    var W = layout.W, H = layout.H, aspect = layout.screenAspect;
    var shiftXcur = layout.shiftX + driftX;
    var shiftYcur = layout.shiftY + driftY;
    var rollRad = rollDeg * DEG;
    var cosR = Math.cos(rollRad), sinR = Math.sin(rollRad);
    var base = Math.round(pos);
    var frac = pos - base;
    var baseMod = mod(base, N);
    var focusActive = focus.project !== -1 && (focus.on || focus.t > 0);
    var focusRect = focus.rect || computeFocusRect(W, H);
    var lensWeight = lensOff ? 0 : clamp(1 - focus.t, 0, 1);
    var hoverFade = 1 - focus.t;
    var halfN = Math.floor(N / 2);
    var p, j;

    for (p = 0; p < N; p++) {
      var k = p - baseMod;
      if (k > halfN) k -= N;
      if (k < -halfN) k += N;
      projectK[p] = k;
    }

    if (lensWeight > 0.0001) updateLensAxis(cosR, sinR, shiftXcur, shiftYcur);

    drawList.length = 0;
    var drawCount = 0;
    var vCursor = 0;
    screenTiles.length = 0;
    var screenCount = 0;

    for (p = 0; p < N; p++) {
      if (!textures[p]) continue;
      var kk = projectK[p];
      if (kk > halfN) kk -= N;
      if (kk < -halfN) kk += N;
      var isFocusTile = focusActive && p === focus.project;
      // Raw signed hover spring (reference): includes the soft negative undershoot on
      // leave and the overshoot on enter, so width/parting never hit a velocity kink.
      var rawA = hoverA[p];
      var width = TILE_ASPECT * Math.max(1 + HOVER_GROW * rawA * hoverFade, 0.01);
      var arcCenter = (kk - frac) * PITCH;
      // Every tile with a live hover spring parts its neighbours — including the
      // negative rebound when leaving, so neighbours settle back without a crease.
      for (var hp = 0; hp < N; hp++) {
        if (hp === p) continue;
        var ha = hoverA[hp] * hoverFade;
        if (Math.abs(ha) < 0.0005) continue;
        var dslot = kk - projectK[hp];
        if (dslot > halfN) dslot -= N;
        if (dslot < -halfN) dslot += N;
        if (!dslot) continue;
        arcCenter += Math.sign(dslot) * ha * HOVER_GROW * TILE_ASPECT * 0.5;
      }
      if (focusActive && focus.t > 0 && !isFocusTile) {
        arcCenter += Math.sign(kk - focus.k) * FOCUS_SPREAD * focus.t * PITCH;
      }
      if (!isFocusTile && Math.abs(arcCenter) - width * 0.5 >= sLimit) continue;
      if (isFocusTile && Math.abs(arcCenter) > sLimit + width) {
        // Focused tile may be selected while near the edge; still project its rect fine at t=1,
        // but while flying from its orbit pose it needs valid path positions, so clamp below.
      }

      var opacity = 1;
      if (!isFocusTile) {
        var prox = Math.max(0, 1 - Math.abs(kk - frac));
        var eLight = prox * prox * (3 - 2 * prox);
        // Reference light: tile-proximity light cross-faded with the per-tile hoverT
        // envelope, gated by anyHover so non-hovered tiles step back to SIDE_LIGHT.
        var light = SIDE_LIGHT + (1 - SIDE_LIGHT) * (eLight + (hoverT[p] - eLight) * anyHover);
        opacity = light;
        if (focus.t > 0) opacity *= (1 - FOCUS_DIM * focus.t);
      }
      var imgAspect = textureAspects[p] > 0.1 ? textureAspects[p] : TILE_ASPECT;
      var radius = isFocusTile ? (0.03 * (1 - focus.t) + 0.013 * focus.t) : 0.03;

      var storeOffset = vCursor;
      var wcCenter = 1;
      var minSx = 1e9, maxSx = -1e9, minSy = 1e9, maxSy = -1e9;

      for (var ci = 0; ci <= COLS; ci++) {
        var lx = -0.5 + ci / COLS;
        var sUn = arcCenter + lx * width;
        var sCl = clamp(sUn, -sLimit, sLimit);
        pathXZ(sCl, pathTmp);
        var w = eye - pathTmp.z;
        if (w < Z_NEAR) w = Z_NEAR;
        var xCam = pathTmp.x - layout.eyeX;
        // centerline (y = 0) for spread mid-y
        var xrM = xCam * cosR;
        var yrM = xCam * sinR;
        var nyMid = (yrM * KF) / w + shiftYcur;

        for (var row = 0; row < 2; row++) {
          var ly = row === 0 ? 0.5 : -0.5;
          var yCam = ly;
          var xr = xCam * cosR - yCam * sinR;
          var yr = xCam * sinR + yCam * cosR;
          var rawNx = (xr * KF) / (aspect * w) + shiftXcur;
          var rawNy = (yr * KF) / w + shiftYcur;
          var dsp = softEase(Math.abs(rawNx - shiftXcur) * aspect - SPREAD_FROM, SPREAD_EASE);
          var ksp = 1 + SPREAD * Math.min(dsp * dsp, SPREAD_MAX);
          var nxS = shiftXcur + (rawNx - shiftXcur) * ksp;
          var nyS = nyMid + (rawNy - nyMid) * ksp;
          var oClipX = nxS * w;
          var oClipY = nyS * w;
          var oClipW = w;
          var clipX = oClipX, clipY = oClipY, clipW = oClipW;
          if (isFocusTile && focus.t > 0) {
            var rNx = focusRect.x0 + (lx + 0.5) * (focusRect.x1 - focusRect.x0);
            var rNy = focusRect.y0 + (ly + 0.5) * (focusRect.y1 - focusRect.y0);
            var ft = focus.t;
            clipX = oClipX * (1 - ft) + rNx * ft;
            clipY = oClipY * (1 - ft) + rNy * ft;
            clipW = oClipW * (1 - ft) + 1 * ft;
          }
          var uvU = lx + 0.5;
          var uvV = row === 0 ? 0 : 1;
          var off = vCursor * FLOATS_PER_VERT;
          vertexScratch[off] = clipX;
          vertexScratch[off + 1] = clipY;
          vertexScratch[off + 2] = 0;
          vertexScratch[off + 3] = clipW;
          vertexScratch[off + 4] = uvU;
          vertexScratch[off + 5] = uvV;
          vCursor++;

          // Hit polygon samples the real curved top/bottom edges and bakes the same
          // vertical edge-lens flare the lens pass draws (no horizontal smear inverse).
          var hy = nyS;
          if (!isFocusTile && lensWeight > 0.0001) {
            var depthR = lensDepthAtNdc(nxS) * lensWeight;
            if (depthR > 0.000001) hy = nyMid + (nyS - nyMid) * (1 + FLARE * depthR * (1 + DISPERSION));
          }
          var sx = (nxS * 0.5 + 0.5) * W;
          var sy = (1 - (hy * 0.5 + 0.5)) * H;
          if (sx < minSx) minSx = sx; if (sx > maxSx) maxSx = sx;
          if (sy < minSy) minSy = sy; if (sy > maxSy) maxSy = sy;
          var hitIndex = (row === 0 ? ci : HIT_PTS - 1 - ci) * 2;
          hitPolyBuf[hitIndex] = sx;
          hitPolyBuf[hitIndex + 1] = sy;
        }
      }

      // center depth for sorting and hit testing
      pathXZ(clamp(arcCenter, -sLimit, sLimit), pathTmp);
      wcCenter = Math.max(eye - pathTmp.z, 0.001);

      if (maxSx < -80 || minSx > W + 80 || maxSy < -80 || minSy > H + 80) {
        // still keep focused tiles drawn; otherwise skip off-screen draws to save fill
        if (!isFocusTile) continue;
      }
      if (!isFocusTile && (!isFinite(minSx) || !isFinite(maxSx))) continue;

      var dr = drawPool[drawCount++];
      dr.project = p; dr.offset = storeOffset; dr.count = VERTS_PER_TILE;
      dr.opacity = opacity; dr.chroma = isFocusTile ? 0 : chromaUV;
      dr.aspect = width; dr.imgAspect = imgAspect;
      dr.radius = radius; dr.depthW = wcCenter; dr.focused = isFocusTile;
      drawList.push(dr);
      if (!isFocusTile) {
        var st = screenPool[screenCount++];
        st.poly.set(hitPolyBuf);
        st.project = p; st.k = kk; st.depthW = wcCenter;
        screenTiles.push(st);
      }
    }

    drawList.sort(byDepth);

    // Upload tile geometry (fixed-size buffer: no per-frame typed-array view)
    gl.bindBuffer(gl.ARRAY_BUFFER, tileBuf);
    gl.bufferData(gl.ARRAY_BUFFER, vertexScratch, gl.DYNAMIC_DRAW);

    // ---------- scene pass: straight to canvas when the lens pass is inactive ----------
    var useLens = lensWeight > 0.0001;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, useLens ? fbo : null);
    gl.viewport(0, 0, useLens ? fboW : canvasW, useLens ? fboH : canvasH);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(sceneProg);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, tileBuf);
    gl.uniform1i(sceneU.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);

    for (var di = 0; di < drawList.length; di++) {
      var dr = drawList[di];
      var byteBase = dr.offset * FLOATS_PER_VERT * 4;
      gl.enableVertexAttribArray(sceneAttr.aClip);
      gl.vertexAttribPointer(sceneAttr.aClip, 4, gl.FLOAT, false, FLOATS_PER_VERT * 4, byteBase);
      gl.enableVertexAttribArray(sceneAttr.aUv);
      gl.vertexAttribPointer(sceneAttr.aUv, 2, gl.FLOAT, false, FLOATS_PER_VERT * 4, byteBase + 16);
      gl.bindTexture(gl.TEXTURE_2D, textures[dr.project]);
      gl.uniform1f(sceneU.uAspect, dr.aspect);
      gl.uniform1f(sceneU.uImgAspect, dr.imgAspect);
      gl.uniform1f(sceneU.uOpacity, dr.opacity);
      gl.uniform1f(sceneU.uChroma, dr.chroma);
      gl.uniform1f(sceneU.uRadius, dr.radius);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, dr.count);
    }

    // ---------- lens pass to canvas (skipped entirely in focus mode / lens-off) ----------
    if (useLens) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvasW, canvasH);
      gl.disable(gl.BLEND);
      gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(lensProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(lensAttr.aPos);
      gl.vertexAttribPointer(lensAttr.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.uniform1i(lensU.uScene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, axisTex);
      gl.uniform1i(lensU.uAxisX, 1);
      gl.uniform2f(lensU.uRes, fboW, fboH);
      gl.uniform4f(lensU.uBandX, EDGE_START, EDGE_CURVE, FLARE, SMEAR);
      gl.uniform1f(lensU.uWeight, lensWeight);
      var softPx = SOFT_PX * (fboH / Math.max(1, H)) * (isMobile ? 0.8 : 1);
      gl.uniform4f(lensU.uLook, DISPERSION, BLUR, VIVID, softPx);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.activeTexture(gl.TEXTURE0);
    }
  }

  /* ======================================================================
     Frame loop
     ====================================================================== */
  function stepAutoplayAndTrack(dt) {
    var now = performance.now();
    if (outroTween) {
      if (outroTween.done) return;
      outroTween.t += dt / OUTRO_DUR;
      if (outroTween.t >= 1) {
        outroTween.t = 1; outroTween.done = true;
        window.location.href = outroTween.href;
        return;
      }
      var oe = Math.pow(outroTween.t, 2.2);
      pos = outroTween.from + (outroTween.to - outroTween.from) * oe;
      return;
    }
    if (introTween) {
      var idur = introTween.dur || INTRO_DUR;
      introTween.t += dt / idur;
      if (introTween.t >= 1) {
        pos = targetPos = introTween.to;
        introTween = null;
        restTimer = AUTO_HOLD;
      } else {
        var ie = 1 - Math.pow(1 - introTween.t, introTween.pow || 3);
        pos = introTween.from + (introTween.to - introTween.from) * ie;
      }
      return;
    }
    if (autoTween) {
      if (isReduced()) {
        pos = targetPos = autoTween.to; autoTween = null; restTimer = AUTO_HOLD;
      } else {
        autoTween.t += dt / AUTO_MOVE;
        if (autoTween.t >= 1) {
          pos = targetPos = autoTween.to;
          autoTween = null;
          restTimer = AUTO_HOLD;
        } else {
          var ae = easeInOutCubic(autoTween.t);
          pos = autoTween.from + (autoTween.to - autoTween.from) * ae;
        }
      }
      return;
    }
    if (focus.on) {
      wheelActive = false;
      restTimer = AUTO_RESUME;
      return;
    }
    if (!drag) {
      if (isReduced()) {
        pos = targetPos;
      } else {
        var diff = targetPos - pos;
        if (Math.abs(diff) > 0.0004) {
          pos += diff * (1 - Math.exp(-dt * 5.2));
        } else if (pos !== targetPos) {
          pos = targetPos;
        }
      }
    }
    if (wheelActive && now - wheelLastAt > 140) {
      wheelActive = false;
      snapTargetDir(wheelDir);
      restTimer = AUTO_RESUME;
    }
    var dialogOpen = !!(dialog && dialog.open);
    var menuOpen = body.classList.contains('menu-open');
    // Hover and the pointer resting over the UI never pause autoplay (as in the original);
    // keyboard focus inside the orbit UI does, plus real drags, wheel/key input, dialogs,
    // menus, focus mode and the launch/intro.
    var busy = drag || wheelActive || dialogOpen || menuOpen || focusWithin || focus.on || !animReady || !!introTween || !!outroTween || launchActive;
    if (busy) {
      restTimer = AUTO_RESUME;
      return;
    }
    if (!autoOn) { restTimer = AUTO_RESUME; return; }
    if (Math.abs(pos - targetPos) < 0.0008) {
      restTimer -= dt;
      if (restTimer <= 0) {
        // start the next autoplay move
        restTimer = 0;
        autoTween = { from: targetPos, to: targetPos + 1, t: 0 };
        targetPos = autoTween.to;
        if (isReduced()) { pos = targetPos; autoTween = null; restTimer = AUTO_HOLD; }
      }
    }
  }
  function stepFrame(dt, nowSec) {
    stepAutoplayAndTrack(dt);

    if (animReady && !navigating && !introTween && !launchActive && !focus.on) {
      var near = mod(Math.round(pos), N);
      if (near !== current) {
        setActive(near, { announce: (performance.now() - lastInput) < 1000, scroll: true });
      }
    }

    var posVel = dt > 1e-4 ? (pos - prevPos) / dt : 0;
    if (!isFinite(posVel)) posVel = 0;
    posVel = clamp(posVel, -14, 14);
    prevPos = pos;

    var focusTarget = focus.on ? 1 : 0;
    if (Math.abs(focusTarget - focus.t) > 0.0005) {
      if (isReduced()) focus.t = focusTarget;
      else focus.t += (focusTarget - focus.t) * (1 - Math.exp(-dt * FOCUS_EASE));
    } else {
      focus.t = focusTarget;
    }
    if (!focus.on && focus.t === 0) focus.project = -1;

    // Hover springs run toward the target resolved after the previous frame's draw.
    // Raw signed spring values drive width/parting (negative undershoot included).
    var springW = TWO_PI * HOVER_FREQ;
    for (var hp = 0; hp < N; hp++) {
      var target = hp === hover.project ? 1 : 0;
      if (isReduced()) { hoverA[hp] = target; hoverV[hp] = 0; continue; }
      var a = hoverA[hp], v = hoverV[hp];
      v += (springW * springW * (target - a) - 2 * HOVER_DAMP * springW * v) * dt;
      a += v * dt;
      if (!target && Math.abs(a) < 0.0005 && Math.abs(v) < 0.005) { a = 0; v = 0; }
      hoverA[hp] = a; hoverV[hp] = v;
    }

    // Light cross-fades on its own exponential envelope (no spring overshoot), and
    // other tiles step back to SIDE_LIGHT while a tile is hovered.
    var lightK = isReduced() ? 1 : 1 - Math.exp(-dt * HOVER_LIGHT);
    anyHover += ((hover.project >= 0 ? 1 : 0) - anyHover) * lightK;
    for (var hli = 0; hli < N; hli++) {
      hoverT[hli] += ((hli === hover.project ? 1 : 0) - hoverT[hli]) * lightK;
    }

    // Ribbon roll: slow auto sway + scroll lean spring
    if (!isReduced()) {
      var targetLean = (introTween || outroTween) ? 0 : clamp(posVel * LEAN_PER, -LEAN_MAX, LEAN_MAX);
      var lw = TWO_PI * LEAN_FREQ;
      leanV += (lw * lw * (targetLean - leanA) - 2 * LEAN_DAMP * lw * leanV) * dt;
      leanA += leanV * dt;
      var phase = nowSec * (TWO_PI / 32) + 0.45 * Math.sin(nowSec * (TWO_PI / 86) + 1.3);
      var rawRoll = Math.sin(phase);
      var autoRoll = AUTO_ROLL_AMP * (Math.tanh(2.5 * rawRoll) / Math.tanh(2.5));
      if (isMobile) autoRoll *= 0.45;
      rollDeg = autoRoll + leanA;
      driftX = DRIFT_X * Math.sin(nowSec * 0.29 + 0.6);
      driftY = DRIFT_Y * Math.sin(nowSec * 0.37 + 2.0);
    } else {
      rollDeg = 0; leanA = 0; leanV = 0; driftX = 0; driftY = 0;
    }

    var chromaRaw = (autoTween || introTween || outroTween) ? 0 : posVel;
    if (!drag && !wheelActive && Math.abs(pos - targetPos) < 0.0006) chromaRaw = 0;
    var ck = isReduced() ? 1 : 1 - Math.exp(-dt * 14);
    chromaVel += (chromaRaw - chromaVel) * ck;
    if (Math.abs(chromaVel) < 0.001) chromaVel = 0;
    var cv = chromaVel / CHROMA_SPEED;
    chromaUV = CHROMA * Math.tanh(cv * Math.abs(cv));

    // Reduced motion: skip redundant WebGL work when the static frame is unchanged.
    var skipDraw = false;
    if (isReduced() && gl && glReady) {
      var rk = pos.toFixed(5) + '|' + focus.t.toFixed(4) + '|' + focus.project + '|' + layout.W + 'x' + layout.H + '|' + canvasW + 'x' + canvasH + '|' + (lensOff ? 1 : 0) + '|' + hover.project + '|' + anyHover.toFixed(4) + '|' + chromaUV.toFixed(5) + '|' + rollDeg.toFixed(3) + '|' + driftX.toFixed(4) + '|' + driftY.toFixed(4);
      for (var hi = 0; hi < N; hi++) rk += '|' + hoverA[hi].toFixed(4) + '|' + hoverT[hi].toFixed(4);
      if (rk === reducedKey) skipDraw = true;
      else reducedKey = rk;
    } else if (!isReduced()) {
      reducedKey = '';
    }
    if (gl && glReady && !skipDraw) drawGL();

    // Hit-test the polygons built by this frame's draw (current geometry, no stale frame);
    // the next frame's hover springs and light follow the result.
    var canHover = cursorState.enabled && pointer.has && pointer.overStage && !focus.on && !drag && !isMobile && animReady && !(dialog && dialog.open) && !body.classList.contains('menu-open');
    var hovered = -1;
    if (canHover) {
      var hhit = hitTileAt(pointer.x, pointer.y);
      if (hhit) hovered = hhit.project;
    }
    hover.project = hovered;

    if (!isMobile && !skipDraw) updateIndexList(pos);
    updateCursor(dt);

    // adaptive quality
    if (perf.enabled && glReady && gl && !glFailed && !document.hidden && animReady) {
      if (perf.warmup > 0) { perf.warmup -= dt; }
      else {
        perf.acc += dt; perf.frames++;
      }
      if (perf.warmup <= 0 && perf.frames >= 50) {
        var avg = perf.acc / perf.frames;
        perf.acc = 0; perf.frames = 0;
        if (avg > 0.028) {
          if (perf.quality > 0.55) {
            perf.quality = Math.max(0.55, perf.quality - 0.2);
            try { resizeGL(); } catch (err) { failGL(err); }
          } else if (!lensOff) {
            lensOff = true;
          }
        }
      }
    }
  }

  /* ======================================================================
     Init
     ====================================================================== */
  var lastTime = performance.now();
  var reducedKey = '';
  function frame(now) {
    window.requestAnimationFrame(frame);
    var rawDt = (now - lastTime) / 1000;
    lastTime = now;
    if (!(rawDt > 0)) rawDt = 0.016;
    var dt = Math.min(rawDt, 0.05);
    if (document.hidden) { prevPos = pos; return; }
    stepFrame(dt, now / 1000);
  }

  function handleResize() {
    var wasMobile = isMobile;
    isMobile = compactMq.matches;
    if (wasMobile !== isMobile) { restoreHint(); updateAutoUI(); }
    syncCursor();
    computeLayout();
    if (gl) {
      try { resizeGL(); } catch (err) { failGL(err); }
    } else if (!glFailed && !loadingStarted) {
      initGL();
    }
    if (pointer.interactive) pointer.interactive = null;
    if (!isMobile) {
      measureIndexList();
      updateIndexList(pos);
      if (current >= 0) updateListThumb(current, false);
    }
    restoreHint();
  }

  function bindUI() {
    if (dialog) {
      $$('[data-close-sheet]').forEach(function (btn) { btn.addEventListener('click', closeSheet); });
      dialog.addEventListener('click', function (e) { if (e.target === dialog) closeSheet(); });
      dialog.addEventListener('close', function () { body.classList.remove('sheet-open'); markInput(); });
      dialog.addEventListener('cancel', function () { body.classList.remove('sheet-open'); markInput(); });
    }
    if (openSheetBtn) openSheetBtn.addEventListener('click', function () { openSheet(); });
    if (loader) loader.addEventListener('click', skipLaunch);
    window.addEventListener('keydown', function (e) {
      if (!launchActive) return;
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        skipLaunch();
      }
    }, true);
    initFocusUI();
    if (prevBtn) prevBtn.addEventListener('click', function () { goBy(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { goBy(1); });
    if (toggleBtn) toggleBtn.addEventListener('click', function () {
      autoOn = !autoOn;
      if (!autoOn) cancelAutoTween();
      restTimer = AUTO_RESUME;
      markInput();
      updateAutoUI();
    });
  }

  function init() {
    try {
      var rawHash = decodeURIComponent(window.location.hash.replace(/^#/, ''));
      var found = CHAPTERS.findIndex(function (c) { return c.id === rawHash; });
      if (found >= 0) startIdx = found;
    } catch (err) {}
    hasHash = startIdx > 0;
    targetPos = startIdx;
    pos = startIdx;
    prevPos = pos;
    prepareLaunchText();
    initIndexList();
    setActive(startIdx, { announce: false, scroll: false, instant: true });
    updateAutoUI();
    initCursor();
    bindUI();
    initStageInput();
    var keyboardNav = false;
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Tab' || e.key === 'ArrowUp' || e.key === 'ArrowDown') keyboardNav = true;
    }, true);
    document.addEventListener('pointerdown', function () {
      keyboardNav = false;
      focusWithin = false;
    }, true);
    document.addEventListener('focusin', function (e) {
      if (!keyboardNav) return;
      focusWithin = !!(e.target && e.target.closest && e.target.closest('.orbit-ui'));
      if (focusWithin) restTimer = AUTO_RESUME;
    });
    document.addEventListener('focusout', function (e) {
      if (!focusWithin) return;
      var next = e.relatedTarget;
      focusWithin = !!(next && next.closest && next.closest('.orbit-ui'));
    });
    initWheelKeys();
    initOutroLinks();
    computeLayout();

    window.addEventListener('hashchange', function () {
      try {
        var id = decodeURIComponent(window.location.hash.replace(/^#/, ''));
        var idx = CHAPTERS.findIndex(function (c) { return c.id === id; });
        if (idx >= 0) goTo(idx);
      } catch (err) {}
    });
    window.addEventListener('resize', function () {
      window.clearTimeout(handleResize._t);
      handleResize._t = window.setTimeout(handleResize, 60);
    }, { passive: true });
    window.addEventListener('orientationchange', function () { window.setTimeout(handleResize, 160); });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (!isMobile) { measureIndexList(); updateIndexList(pos); }
      });
    }
    function reducedChange() {
      if (reduced.matches) {
        autoOn = false;
        if (launchActive) { simpleFinish(); }
        if (autoTween) { pos = targetPos; autoTween = null; }
        if (introTween) { pos = targetPos; introTween = null; }
        if (outroTween) { pos = outroTween.to; outroTween = null; }
        focus.t = focus.on ? 1 : 0;
        hoverA.fill(0); hoverV.fill(0); hoverT.fill(0); anyHover = 0;
        if (!isMobile) { measureIndexList(); updateIndexList(pos); }
      }
      syncCursor();
      updateAutoUI();
    }
    if (reduced.addEventListener) reduced.addEventListener('change', reducedChange);
    else if (reduced.addListener) reduced.addListener(reducedChange);
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      navigating = false;
      outroTween = null;
      introTween = null;
      autoTween = null;
      clearPress();
      drag = null;
      tapClose = null;
      focusWithin = false;
      if (stage) stage.classList.remove('is-dragging');
      hover.project = -1;
      hoverA.fill(0); hoverV.fill(0); hoverT.fill(0); anyHover = 0;
      body.classList.remove('is-leaving', 'orbit-focus');
      focus.on = false;
      focus.t = 0;
      focus.project = -1;
      if (focus.savedTitle) document.title = focus.savedTitle;
      if (bgGlow && focus.savedGlow) document.documentElement.style.setProperty('--glow', focus.savedGlow);
      focus.savedUrl = '';
      focus.savedTitle = '';
      focus.savedGlow = '';
      setOrbitBackgroundInert(false);
      if (focusBar) focusBar.setAttribute('aria-hidden', 'true');
      if (focusOpenBtn) focusOpenBtn.tabIndex = -1;
      if (focusCloseBtn) focusCloseBtn.tabIndex = -1;
      prevPos = pos;
      lastTime = performance.now();
      restoreHint();
      syncCursor();
    });
    if (!gl) {
      try { initGL(); } catch (err) { failGL(err); }
    }
    LOADER_TIMEOUT = window.setTimeout(function () {
      if (!body.classList.contains('is-ready')) {
        failGL('timeout');
      }
    }, 8000);
    window.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
