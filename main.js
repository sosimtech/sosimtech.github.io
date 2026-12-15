// SoSimTech — 2026 site interactions
// Smart nav (frosted + hide on scroll down), scroll progress, mobile menu,
// scroll-spy, count-ups, Pixola look comparer (drag / touch / keyboard + teaser),
// copy-prompt, PDFchai doc tabs + "generate" stamp, service → form prefill,
// FAQ accordion, staggered reveals, magnetic buttons, pointer spotlight & tilt,
// back-to-top FAB. Everything is progressive: no-JS and reduced-motion visitors
// still get a complete, readable page.
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  var nav = document.getElementById("siteNav");
  var btn = document.getElementById("menuButton");
  var menu = document.getElementById("mobileMenu");
  var progress = document.getElementById("scrollProgress");
  var toTop = document.getElementById("toTop");
  var fabProg = toTop ? toTop.querySelector(".fab-prog") : null;
  var badge = document.querySelector(".spin-badge");
  var roomVisuals = Array.prototype.slice.call(document.querySelectorAll(".room-visual"));

  // ---------- Scroll frame: nav state, progress bar, FAB ring, badge parallax ----------
  var ticking = false;
  var lastY = window.scrollY || 0;
  var navHidden = false;
  function frame() {
    ticking = false;
    var y = window.scrollY || 0;
    if (nav) {
      nav.classList.toggle("scrolled", y > 24);
      if (!reduced && !document.body.classList.contains("menu-open")) {
        if (y < 480) navHidden = false;
        else if (y > lastY + 6) navHidden = true;
        else if (y < lastY - 6) navHidden = false;
        if (navHidden !== nav.classList.contains("nav-hidden")) {
          nav.classList.toggle("nav-hidden", navHidden);
        }
      } else {
        navHidden = false;
        nav.classList.remove("nav-hidden");
      }
    }
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? clamp(y / max, 0, 1) : 0;
    if (progress) progress.style.transform = "scaleX(" + p + ")";
    if (toTop) {
      toTop.classList.toggle("show", y > 720);
      if (fabProg) fabProg.style.strokeDashoffset = String(100 - p * 100);
    }
    if (spySections && spySections.length) updateSpy();
    if (badge && !reduced && y < 1100) {
      badge.style.setProperty("--badge-y", (clamp(y, 0, 700) * 0.055).toFixed(1) + "px");
    }
    if (roomVisuals.length && !reduced && window.innerWidth > 1120) {
      var vh = window.innerHeight;
      for (var i = 0; i < roomVisuals.length; i++) {
        var el = roomVisuals[i];
        var rect = el.getBoundingClientRect();
        if (rect.bottom > -80 && rect.top < vh + 80) {
          var shift = ((rect.top + rect.height / 2) - vh / 2) * -0.035;
          el.style.setProperty("--room-shift", clamp(shift, -14, 14).toFixed(1) + "px");
        }
      }
    }
    lastY = y;
  }
  function onScroll() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(frame); }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  frame();
  if (nav) {
    nav.addEventListener("focusin", function () {
      navHidden = false;
      nav.classList.remove("nav-hidden");
    });
  }

  // ---------- Back-to-top FAB ----------
  if (toTop) {
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    });
  }

  // ---------- Mobile menu ----------
  function setMenu(open) {
    if (!menu || !btn) return;
    menu.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (nav) nav.classList.toggle("menu-open", open);
    document.body.classList.toggle("menu-open", open);
    if (open && nav) { navHidden = false; nav.classList.remove("nav-hidden"); }
  }
  if (btn && menu) {
    btn.addEventListener("click", function () {
      setMenu(!menu.classList.contains("open"));
    });
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { setMenu(false); });
    });
    document.addEventListener("click", function (e) {
      if (menu.classList.contains("open") && !menu.contains(e.target) && !btn.contains(e.target)) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("open")) {
        setMenu(false);
        btn.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 980) setMenu(false);
    }, { passive: true });
  }

  // ---------- Footer year ----------
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // ---------- Scroll-spy (scroll-position based) ----------
  // Highlights the nav link for the section at ~35% of the viewport, and clears
  // the highlight on the hero / sections without a nav link (tagline, process, contact).
  var spyLinks = document.querySelectorAll('.nav-links a[href^="#"]:not(.nav-cta)');
  var spySections = Array.prototype.slice.call(document.querySelectorAll("main > section"));
  var spyMap = {};
  if (spyLinks.length) {
    spyLinks.forEach(function (a) { spyMap[a.getAttribute("href").slice(1)] = a; });
    updateSpy();
  }
  function updateSpy() {
    if (!spyLinks.length) return;
    var marker = (window.scrollY || 0) + window.innerHeight * 0.35;
    var currentId = "";
    for (var i = 0; i < spySections.length; i++) {
      var section = spySections[i];
      var top = section.getBoundingClientRect().top + (window.scrollY || 0);
      if (top <= marker) currentId = section.id || ""; else break;
    }
    var active = spyMap[currentId] || null;
    Array.prototype.forEach.call(spyLinks, function (a) {
      var on = a === active;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  // ---------- Count-up stats ----------
  var counters = document.querySelectorAll("[data-count]");
  if (counters.length && !reduced && "IntersectionObserver" in window) {
    var counterIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        counterIO.unobserve(entry.target);
        animateCount(entry.target);
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) {
      if (/^\d+$/.test(el.textContent.trim())) counterIO.observe(el);
    });
  }
  function animateCount(el) {
    var target = parseInt(el.getAttribute("data-count") || el.textContent, 10);
    if (isNaN(target) || target === 0) return;
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var t = Math.min((ts - start) / 900, 1);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  // ---------- Pixola look comparer (drag / touch / keyboard + one-time teaser) ----------
  document.querySelectorAll("[data-compare]").forEach(function (box) {
    var interacted = false;
    function setPos(percent) {
      percent = clamp(percent, 6, 94);
      box.style.setProperty("--pos", percent + "%");
      box.setAttribute("aria-valuenow", String(Math.round(percent)));
    }
    function fromEvent(e) {
      var r = box.getBoundingClientRect();
      setPos(((e.clientX - r.left) / r.width) * 100);
    }
    box.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      interacted = true;
      try { box.setPointerCapture(e.pointerId); } catch (_) {}
      box.classList.add("dragging");
      box.focus({ preventScroll: true });
      fromEvent(e);
    });
    box.addEventListener("pointermove", function (e) {
      if (!box.classList.contains("dragging")) return;
      fromEvent(e);
    });
    function end(e) {
      box.classList.remove("dragging");
      try { if (e && e.pointerId !== undefined) box.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);
    box.addEventListener("keydown", function (e) {
      interacted = true;
      var cur = parseFloat(getComputedStyle(box).getPropertyValue("--pos")) || 54;
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") { setPos(cur - 5); e.preventDefault(); }
      else if (e.key === "ArrowRight" || e.key === "ArrowUp") { setPos(cur + 5); e.preventDefault(); }
      else if (e.key === "Home") { setPos(6); e.preventDefault(); }
      else if (e.key === "End") { setPos(94); e.preventDefault(); }
    });

    // One-time teaser sweep when the comparer scrolls into view.
    if (!reduced && "IntersectionObserver" in window) {
      var teaserIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          teaserIO.unobserve(entry.target);
          if (interacted) return;
          var t0 = null;
          var keys = [[0, 54], [0.34, 72], [0.66, 42], [1, 54]];
          function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
          function tick(ts) {
            if (interacted) return;
            if (!t0) t0 = ts;
            var t = Math.min((ts - t0) / 2400, 1);
            for (var i = 1; i < keys.length; i++) {
              if (t <= keys[i][0]) {
                var a = keys[i - 1], b = keys[i];
                var local = ease((t - a[0]) / (b[0] - a[0]));
                setPos(a[1] + (b[1] - a[1]) * local);
                break;
              }
            }
            if (t < 1) window.requestAnimationFrame(tick);
          }
          window.setTimeout(function () {
            if (!interacted) window.requestAnimationFrame(tick);
          }, 420);
        });
      }, { threshold: 0.45 });
      teaserIO.observe(box);
    }
  });

  // ---------- Copy prompt ----------
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (_) {}
    document.body.removeChild(ta);
  }
  document.querySelectorAll("[data-copy]").forEach(function (button) {
    var source = document.getElementById(button.getAttribute("data-copy"));
    if (!source) return;
    var label = button.querySelector("span");
    var original = label ? label.textContent : "";
    var timer = null;
    button.addEventListener("click", function () {
      var text = source.getAttribute("data-full") || source.textContent.trim();
      copyText(text).then(function () {
        button.classList.add("copied");
        if (label) label.textContent = "Copied ✓";
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          button.classList.remove("copied");
          if (label) label.textContent = original;
        }, 1800);
      });
    });
  });

  // ---------- PDFchai invoice demo: doc-type tabs + generate stamp ----------
  var DOCS = {
    invoice: {
      label: "GST Tax Invoice · PDFchai",
      sub: "GSTIN 27ABCDE1234F1Z5 · INV-2026-0042.pdf",
      totalLabel: "Grand total · CGST 9% + SGST 9%",
      total: "₹14,455",
      rows: [
        ["Brass diyas (dozen) · ₹180", "20", "₹3,600"],
        ["Camphor 100g · ₹65", "50", "₹3,250"],
        ["Puja thali set · ₹450", "12", "₹5,400"]
      ],
      aria: "PDFchai GST invoice preview: Mehta and Sons, three line items, grand total 14,455 rupees, generated on-device"
    },
    quote: {
      label: "Quotation · PDFchai",
      sub: "QTN-2026-0018.pdf · Valid for 30 days",
      totalLabel: "Estimated total · taxes included",
      total: "₹13,560",
      rows: [
        ["Marigold garland · ₹120", "40", "₹4,800"],
        ["Incense sticks (pack) · ₹90", "60", "₹5,400"],
        ["LED fairy lights · ₹210", "16", "₹3,360"]
      ],
      aria: "PDFchai quotation preview: Mehta and Sons, three line items, estimated total 13,560 rupees"
    },
    receipt: {
      label: "Payment Receipt · PDFchai",
      sub: "RCP-2026-0116.pdf · Paid by UPI",
      totalLabel: "Amount paid · Thank you",
      total: "₹8,350",
      rows: [
        ["Order #1042 · Balance", "1", "₹8,250"],
        ["Home delivery", "1", "₹0"],
        ["Gift wrap · ₹50", "2", "₹100"]
      ],
      aria: "PDFchai receipt preview: Mehta and Sons, order 1042, amount paid 8,350 rupees"
    }
  };
  document.querySelectorAll("[data-invoice-demo]").forEach(function (demo) {
    var stage = demo.querySelector(".invoice-stage");
    var paper = demo.querySelector(".invoice-paper");
    var button = demo.querySelector("[data-invoice-btn]");
    var label = button ? (button.querySelector(".try-label") || button) : null;
    if (!stage || !paper) return;

    function setGenerated(on) {
      stage.classList.toggle("is-generated", on);
      if (button) {
        button.setAttribute("aria-pressed", String(on));
        button.classList.toggle("is-on", on);
        if (label) label.textContent = on ? "Reset preview" : "Generate preview";
      }
    }
    if (button) {
      button.addEventListener("click", function () {
        setGenerated(!stage.classList.contains("is-generated"));
      });
    }
    var tabs = demo.querySelectorAll("[data-doc]");
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var key = tab.getAttribute("data-doc");
        var doc = DOCS[key];
        if (!doc) return;
        tabs.forEach(function (t) {
          var active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-pressed", String(active));
        });
        var eyebrow = demo.querySelector('[data-inv="eyebrow"]');
        var sub = demo.querySelector('[data-inv="sub"]');
        var totalLabel = demo.querySelector('[data-inv="totalLabel"]');
        var total = demo.querySelector('[data-inv="total"]');
        var tbody = demo.querySelector('[data-inv="rows"]');
        if (eyebrow) eyebrow.textContent = doc.label;
        if (sub) sub.textContent = doc.sub;
        if (totalLabel) totalLabel.textContent = doc.totalLabel;
        if (total) total.textContent = doc.total;
        if (tbody) {
          tbody.textContent = "";
          doc.rows.forEach(function (row) {
            var tr = document.createElement("tr");
            row.forEach(function (cell, i) {
              var td = document.createElement("td");
              if (i > 0) td.className = "num";
              td.textContent = cell;
              tr.appendChild(td);
            });
            tbody.appendChild(tr);
          });
        }
        stage.setAttribute("aria-label", doc.aria);
        setGenerated(false);
        paper.classList.remove("switching");
        void paper.offsetWidth;
        paper.classList.add("switching");
        window.setTimeout(function () { paper.classList.remove("switching"); }, 460);
      });
    });
  });

  // ---------- Service row → prefill the contact form ----------
  document.querySelectorAll("[data-service]").forEach(function (row) {
    row.addEventListener("click", function () {
      var select = document.getElementById("service");
      var wanted = row.getAttribute("data-service");
      if (!select || !wanted) return;
      for (var i = 0; i < select.options.length; i++) {
        if (select.options[i].value === wanted || select.options[i].text === wanted) {
          select.selectedIndex = i;
          break;
        }
      }
    });
  });

  // ---------- FAQ accordion (animated height, one open at a time) ----------
  var faqs = document.querySelectorAll(".faq");
  if (faqs.length && !reduced && Element.prototype.animate) {
    faqs.forEach(function (faq) {
      var summary = faq.querySelector("summary");
      var body = faq.querySelector(".faq-body");
      if (!summary || !body) return;
      summary.addEventListener("click", function (e) {
        e.preventDefault();
        var willOpen = !faq.open;
        faqs.forEach(function (other) {
          if (other !== faq && other.open) animateFaq(other, false);
        });
        animateFaq(faq, willOpen);
      });
    });
  }
  function animateFaq(faq, open) {
    var body = faq.querySelector(".faq-body");
    if (!body) return;
    if (body._anim) { body._anim.cancel(); body._anim = null; }
    var pad = window.getComputedStyle(body).paddingBottom;
    var ease = "cubic-bezier(.16,.7,.2,1)";
    if (open) {
      faq.open = true;
      body.style.overflow = "hidden";
      var toH = body.offsetHeight;
      body._anim = body.animate([
        { height: "0px", paddingBottom: "0px", opacity: 0.2 },
        { height: toH + "px", paddingBottom: pad, opacity: 1 }
      ], { duration: 340, easing: ease });
      body._anim.onfinish = function () {
        body._anim = null;
        body.style.overflow = ""; body.style.height = ""; body.style.paddingBottom = "";
      };
    } else {
      var fromH = body.offsetHeight;
      body.style.overflow = "hidden";
      body._anim = body.animate([
        { height: fromH + "px", paddingBottom: pad, opacity: 1 },
        { height: "0px", paddingBottom: "0px", opacity: 0.2 }
      ], { duration: 300, easing: ease });
      body._anim.onfinish = function () {
        body._anim = null;
        faq.open = false;
        body.style.overflow = ""; body.style.height = ""; body.style.paddingBottom = "";
      };
    }
  }

  // ---------- Pointer layer (fine pointers, motion allowed) ----------
  if (finePointer && !reduced) {
    // Magnetic buttons
    document.querySelectorAll(".btn").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        el.style.setProperty("--btn-mx", clamp(dx * 0.14, -5, 5).toFixed(1) + "px");
        el.style.setProperty("--btn-my", clamp(dy * 0.14, -4, 4).toFixed(1) + "px");
      });
      el.addEventListener("pointerleave", function () {
        el.style.removeProperty("--btn-mx");
        el.style.removeProperty("--btn-my");
      });
    });

    // Spotlight that follows the pointer over cards & room panels
    var SPOT = ".room,.contact-panel,.tile-product,.tile-photo-in,.member,.p-card,.advisor,.faq-card,.svc-cta,.p-look";
    var spotEvent = null, spotQueued = false, spotEl = null;
    function applySpot() {
      spotQueued = false;
      if (!spotEvent) return;
      var el = spotEvent.target.closest ? spotEvent.target.closest(SPOT) : null;
      if (!el) { spotEl = null; return; }
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", (spotEvent.clientX - r.left).toFixed(0) + "px");
      el.style.setProperty("--my", (spotEvent.clientY - r.top).toFixed(0) + "px");
      spotEl = el;
    }
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      spotEvent = e;
      if (!spotQueued) { spotQueued = true; window.requestAnimationFrame(applySpot); }
    }, { passive: true });

    // Subtle 3D tilt on tiles, hero photo and gallery cards
    document.querySelectorAll(".tile-product,.tile-photo-in,.p-look").forEach(function (el) {
      var raf = null, ev = null;
      el.addEventListener("pointermove", function (e) {
        ev = e;
        if (raf) return;
        raf = window.requestAnimationFrame(function () {
          raf = null;
          if (!ev) return;
          var r = el.getBoundingClientRect();
          var px = (ev.clientX - r.left) / r.width - 0.5;
          var py = (ev.clientY - r.top) / r.height - 0.5;
          el.style.setProperty("--rx", (-py * 4).toFixed(2) + "deg");
          el.style.setProperty("--ry", (px * 4.5).toFixed(2) + "deg");
        });
      });
      el.addEventListener("pointerleave", function () {
        ev = null;
        el.style.removeProperty("--rx");
        el.style.removeProperty("--ry");
      });
    });

    // Pixola product-page collage parallax
    document.querySelectorAll(".p-collage").forEach(function (scene) {
      var raf = null, ev = null;
      scene.addEventListener("pointermove", function (e) {
        ev = e;
        if (raf) return;
        raf = window.requestAnimationFrame(function () {
          raf = null;
          if (!ev) return;
          var r = scene.getBoundingClientRect();
          var px = (ev.clientX - r.left) / r.width - 0.5;
          var py = (ev.clientY - r.top) / r.height - 0.5;
          scene.style.setProperty("--px", clamp(px * 2, -1, 1).toFixed(2));
          scene.style.setProperty("--py", clamp(py * 2, -1, 1).toFixed(2));
        });
      });
      scene.addEventListener("pointerleave", function () {
        ev = null;
        scene.style.removeProperty("--px");
        scene.style.removeProperty("--py");
      });
    });
  }

  // ---------- Tagline reveal: words warm from muted to full colour, one by one ----------
  var tagline = document.querySelector("[data-words]");
  if (tagline) {
    var tagWords = tagline.textContent.trim().split(/\s+/);
    tagline.textContent = "";
    tagWords.forEach(function (word, i) {
      var span = document.createElement("span");
      span.className = "w";
      span.textContent = word;
      if (!reduced) span.style.transitionDelay = Math.min(i * 40, 720) + "ms";
      tagline.appendChild(span);
      tagline.appendChild(document.createTextNode(" "));
    });
    if (reduced || !("IntersectionObserver" in window)) {
      tagline.classList.add("in");
    } else {
      var tagIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            tagline.classList.add("in");
            tagIO.unobserve(entry.target);
          }
        });
      }, { threshold: 0.35 });
      tagIO.observe(tagline);
    }
  }

  // ---------- Stagger indices for [data-stagger] reveal containers ----------
  document.querySelectorAll("[data-stagger]").forEach(function (box) {
    Array.prototype.forEach.call(box.children, function (child, i) {
      child.style.setProperty("--i", String(Math.min(i, 9)));
    });
  });

  // ---------- Reveal: content visible by default; only below-fold elements
  // get the hidden state, so a JS/observer failure never blanks the page. ----------
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if (!revealEls.length || !("IntersectionObserver" in window) || reduced) return;

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.remove("pre");
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.01, rootMargin: "0px 0px -6% 0px" });

  revealEls.forEach(function (el) {
    if (el.getBoundingClientRect().top > window.innerHeight * 0.94) {
      el.classList.add("pre");
      io.observe(el);
    }
  });

  window.setTimeout(function () {
    revealEls.forEach(function (el) { el.classList.remove("pre"); });
  }, 9000);
})();
