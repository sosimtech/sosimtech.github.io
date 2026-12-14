// SoSimTech — nav state, mobile menu, scroll-spy + progress, counters,
// cursor spotlight / tilt / magnetic buttons, FAQ accordion, hero parallax,
// and fail-safe scroll reveals. All enhancements are optional at runtime:
// no-JS and reduced-motion visitors get the plain, fully visible page.
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  var nav = document.getElementById("siteNav");
  var btn = document.getElementById("menuButton");
  var menu = document.getElementById("mobileMenu");
  var progress = document.getElementById("scrollProgress");
  var heroImg = document.querySelector(".hero-media img");
  if (heroImg && !reduced) heroImg.style.willChange = "transform";

  // Nav state + scroll progress bar + hero photo parallax, rAF-throttled.
  var ticking = false;
  function onScrollFrame() {
    ticking = false;
    if (nav) nav.classList.toggle("scrolled", window.scrollY > 24);
    if (progress) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = "scaleX(" + (max > 0 ? window.scrollY / max : 0) + ")";
    }
    if (heroImg && !reduced) {
      var rect = heroImg.parentElement.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) {
        var prog = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
        var amp = (heroImg.clientHeight || 300) * 0.045;
        heroImg.style.transform =
          "translateY(" + ((0.5 - prog) * 2 * amp).toFixed(1) + "px) scale(1.13)";
      }
    }
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScrollFrame);
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScrollFrame();

  function closeMenu() {
    if (!menu || !btn) return;
    menu.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "Open menu");
  }
  if (btn && menu) {
    btn.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", closeMenu);
    });
    document.addEventListener("click", function (e) {
      if (!menu.contains(e.target) && !btn.contains(e.target)) closeMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("open")) {
        closeMenu();
        btn.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 800) closeMenu();
    }, { passive: true });
  }

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Scroll-spy: highlight the nav link for the section in view.
  var spyLinks = document.querySelectorAll('.nav-links a[href^="#"]:not(.nav-cta)');
  if (spyLinks.length && "IntersectionObserver" in window) {
    var byId = {};
    spyLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        spyLinks.forEach(function (a) {
          a.classList.remove("active");
          a.removeAttribute("aria-current");
        });
        var link = byId[entry.target.id];
        if (link) {
          link.classList.add("active");
          link.setAttribute("aria-current", "true");
        }
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    Object.keys(byId).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) spy.observe(section);
    });
  }

  // Count-up stats (hero numbers, product fact strips).
  var counters = document.querySelectorAll(".hero-stats dt, .p-fact b");
  if (counters.length && !reduced && "IntersectionObserver" in window) {
    var counterIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        counterIO.unobserve(entry.target);
        animateCount(entry.target, Array.prototype.indexOf.call(counters, entry.target) * 120);
      });
    }, { threshold: 0.4 });
    counters.forEach(function (el) {
      if (/^\d+$/.test(el.textContent.trim())) counterIO.observe(el);
    });
  }
  function animateCount(el, delay) {
    var target = parseInt(el.textContent, 10);
    if (isNaN(target) || target === 0) return;
    window.setTimeout(function () {
      var start = null;
      function step(ts) {
        if (!start) start = ts;
        var t = Math.min((ts - start) / 1000, 1);
        el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
        if (t < 1) window.requestAnimationFrame(step);
      }
      window.requestAnimationFrame(step);
    }, delay || 0);
  }

  // Cursor layer (fine pointers only): spotlight glow follows the mouse,
  // product visuals tilt in 3D, primary buttons lean toward the cursor.
  if (finePointer && !reduced) {
    document.querySelectorAll(".prod,.svc-note,.advisor,.form-card,.way,.p-card,.p-template,.p-who li")
      .forEach(function (el) {
        el.addEventListener("pointermove", function (e) {
          var r = el.getBoundingClientRect();
          el.style.setProperty("--mx", (e.clientX - r.left) + "px");
          el.style.setProperty("--my", (e.clientY - r.top) + "px");
        });
      });

    // Magnetic buttons use their own --btn-mx/--btn-my vars: --mx/--my are
    // inherited from parent cards (spotlight), which would fling the button away.
    document.querySelectorAll(".btn-primary").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        el.style.setProperty("--btn-mx", clamp(dx * 0.16, -6, 6) + "px");
        el.style.setProperty("--btn-my", clamp(dy * 0.16, -5, 5) + "px");
      });
      el.addEventListener("pointerleave", function () {
        el.style.removeProperty("--btn-mx");
        el.style.removeProperty("--btn-my");
      });
    });

    document.querySelectorAll(".collage,.invoice-stage").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform =
          "perspective(900px) rotateX(" + (-py * 5).toFixed(2) + "deg)" +
          " rotateY(" + (px * 6).toFixed(2) + "deg)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  // FAQ accordion: smooth height animation, one item open at a time.
  // Falls back to native <details> behaviour when unsupported/reduced.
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

  // Reveal: content is visible by default; only elements below the fold get the
  // hidden state, so a JS or observer failure can never blank the page.
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if (!revealEls.length) return;
  if (!("IntersectionObserver" in window)) return;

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
    if (el.getBoundingClientRect().top > window.innerHeight * 0.95) {
      el.classList.add("pre");
      io.observe(el);
    }
  });

  // Safety net only: if the observer is throttled or never fires, show content.
  window.setTimeout(function () {
    revealEls.forEach(function (el) { el.classList.remove("pre"); });
  }, 10000);
})();
