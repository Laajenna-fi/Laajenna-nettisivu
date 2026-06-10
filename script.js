/* ================================================================
   LAAJENNA — Interactive JS
   spring easing · custom cursor · scroll reveals · counters
   ================================================================ */

"use strict";

/* ── Page load fade-in ─────────────────────────────────────── */
(function initPageLoad() {
  function reveal() {
    document.documentElement.classList.add("ready");
  }
  if (document.readyState === "complete") {
    reveal();
  } else {
    window.addEventListener("load", reveal);
    // Fallback — never block the reveal
    setTimeout(reveal, 900);
  }
})();

/* ── Detect touch/hover capability ───────────────────────────*/
const canHover = window.matchMedia(
  "(hover: hover) and (pointer: fine)",
).matches;
const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

/* ================================================================
   HERO CURSOR BLOB
================================================================ */
(function initHeroBlob() {
  const blob = document.getElementById("heroBlob");
  const hero = document.getElementById("hero");
  if (!blob || !hero || reducedMotion) return;

  // bX/bY are offsets from hero center; blob anchored at left:50% top:50% in CSS
  let bX = 0,
    bY = 0,
    tX = 0,
    tY = 0;

  blob.style.transform = `translate(calc(-50% + ${bX}px), calc(-50% + ${bY}px))`;

  if (canHover) {
    // Desktop: follow cursor
    document.addEventListener("mousemove", (e) => {
      const rect = hero.getBoundingClientRect();
      if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
        tX = e.clientX - rect.width / 2;
        tY = e.clientY - rect.height / 2 - rect.top;
      }
    });

    (function tick() {
      bX += (tX - bX) * 0.072;
      bY += (tY - bY) * 0.072;
      blob.style.transform = `translate(calc(-50% + ${bX}px), calc(-50% + ${bY}px))`;
      requestAnimationFrame(tick);
    })();
  } else {
    // Mobile: auto-drift + touch follow
    let autoT = 0;
    let touching = false;

    hero.addEventListener(
      "touchmove",
      (e) => {
        const t = e.touches[0];
        tX = t.clientX - window.innerWidth / 2;
        tY = t.clientY - window.innerHeight / 2;
      },
      { passive: true },
    );

    hero.addEventListener(
      "touchstart",
      (e) => {
        touching = true;
        const t = e.touches[0];
        tX = t.clientX - window.innerWidth / 2;
        tY = t.clientY - window.innerHeight / 2;
      },
      { passive: true },
    );

    hero.addEventListener(
      "touchend",
      () => {
        touching = false;
      },
      { passive: true },
    );

    (function tick() {
      if (!touching) {
        autoT += 0.004;
        tX = Math.sin(autoT * 1.3) * window.innerWidth * 0.22;
        tY =
          -window.innerHeight * 0.08 +
          Math.sin(autoT * 0.9) * window.innerHeight * 0.16;
      }
      bX += (tX - bX) * 0.038;
      bY += (tY - bY) * 0.038;
      blob.style.transform = `translate(calc(-50% + ${bX}px), calc(-50% + ${bY}px))`;
      requestAnimationFrame(tick);
    })();
  }
})();

/* ================================================================
   HERO HEADLINE WORD REVEAL
================================================================ */
(function initHeroReveal() {
  const headline = document.getElementById("heroHeadline");
  if (!headline) return;

  if (reducedMotion) {
    headline.classList.add("revealed");
    return;
  }

  // Trigger after initial load animation sequence
  setTimeout(() => {
    headline.classList.add("revealed");
  }, 620);
})();

/* ================================================================
   NAVIGATION SCROLL BEHAVIOR
================================================================ */
(function initNav() {
  const nav = document.getElementById("nav");
  if (!nav) return;

  const onScroll = () => {
    nav.classList.toggle("scrolled", window.scrollY > 48);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll(); // run once on init
})();

/* ================================================================
   INTERSECTION OBSERVER — SCROLL REVEALS
================================================================ */
(function initReveal() {
  const targets = document.querySelectorAll(".reveal-up");
  if (!targets.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0,
      rootMargin: "0px 0px 160px 0px",
    },
  );

  targets.forEach((el) => observer.observe(el));
})();

/* ================================================================
   ANIMATED COUNTERS
================================================================ */
(function initCounters() {
  const statsSection = document.querySelector(".stats-section");
  if (!statsSection) return;

  if (reducedMotion) {
    statsSection.querySelectorAll(".stat-number[data-target]").forEach((el) => {
      el.textContent = el.dataset.target;
    });
    return;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function animateCounter(el, target, duration) {
    const startTime = performance.now();

    function update(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const value = Math.round(easeOutCubic(progress) * target);
      el.textContent = value;

      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        el.textContent = target;
      }
    }

    requestAnimationFrame(update);
  }

  const counterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target
            .querySelectorAll(".stat-number[data-target]")
            .forEach((numEl) => {
              const target = parseInt(numEl.dataset.target, 10);
              // Longer duration for bigger numbers; shorter for small ones
              const duration = target > 20 ? 1800 : 1200;
              animateCounter(numEl, target, duration);
              delete numEl.dataset.target; // prevent replay on re-observe
            });
          counterObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.35 },
  );

  counterObserver.observe(statsSection);
})();

/* ================================================================
   MARQUEE — RAF-driven for pixel-perfect loop
================================================================ */
(function initMarquee() {
  const inner = document.querySelector(".marquee-inner");
  if (!inner || reducedMotion) return;

  let paused = false;
  let x = 0;
  const speed = 50 / 60;

  function setup() {
    const setW = inner.scrollWidth;
    if (!setW) {
      requestAnimationFrame(setup);
      return;
    }

    // Clone one set at a time until total width covers 3× the viewport
    const original = [...inner.children];
    const setsNeeded = Math.ceil((window.innerWidth * 3) / setW);
    for (let i = 1; i < setsNeeded; i++) {
      original.forEach((el) => inner.appendChild(el.cloneNode(true)));
    }

    (function tick() {
      if (!paused) {
        x -= speed;
        if (x <= -setW) x += setW;
        inner.style.transform = `translateX(${x}px)`;
      }
      requestAnimationFrame(tick);
    })();
  }

  document.fonts.ready.then(() => requestAnimationFrame(setup));

  inner.addEventListener("mouseenter", () => {
    paused = true;
  });
  inner.addEventListener("mouseleave", () => {
    paused = false;
  });
})();

/* ================================================================
   CTA SECTION GLOW
================================================================ */
(function initCta() {
  const ctaGlow = document.querySelector(".cta-glow");
  if (!ctaGlow || !canHover || reducedMotion) return;

  document.querySelector(".cta-section")?.addEventListener("mousemove", (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 60;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 40;
    ctaGlow.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
  });
})();

/* ================================================================
   CALENDLY — lazy-load inline widget only when needed
================================================================ */
(function initCalendlyWidget() {
  const widget = document.getElementById("calendlyWidget");
  if (!widget || widget.dataset.loaded === "true") return;

  const scriptSrc = "https://assets.calendly.com/assets/external/widget.js";

  function loadWidget() {
    if (widget.dataset.loaded === "true") return;
    widget.dataset.loaded = "true";

    const script = document.createElement("script");
    script.src = scriptSrc;
    script.async = true;
    script.onload = () => {
      if (
        !window.Calendly ||
        typeof window.Calendly.initInlineWidget !== "function"
      )
        return;

      widget.innerHTML = "";
      window.Calendly.initInlineWidget({
        url: widget.dataset.url,
        parentElement: widget,
      });
    };
    document.body.appendChild(script);
  }

  if (!("IntersectionObserver" in window)) {
    loadWidget();
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          loadWidget();
        }
      });
    },
    { rootMargin: "250px 0px" },
  );

  observer.observe(widget);
})();

/* ================================================================
   HAMBURGER MENU
================================================================ */
(function initHamburger() {
  const btn = document.getElementById("navHamburger");
  const nav = document.getElementById("nav");
  if (!btn || !nav) return;

  function close() {
    nav.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }

  const pageContent = document.querySelectorAll(
    "section, footer, .marquee-section, .stats-section",
  );

  function absorbGhostClick() {
    pageContent.forEach((el) => {
      el.style.pointerEvents = "none";
    });
    setTimeout(() => {
      pageContent.forEach((el) => {
        el.style.pointerEvents = "";
      });
    }, 400);
  }

  function toggle() {
    const isOpen = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(isOpen));
    document.body.style.overflow = isOpen ? "hidden" : "";
  }

  btn.addEventListener("touchend", (e) => {
    e.preventDefault();
    absorbGhostClick();
    toggle();
  });

  btn.addEventListener("click", toggle);

  // Close on any nav link click
  nav.querySelectorAll(".nav-links a").forEach((link) => {
    link.addEventListener("click", close);
  });

  // Close on Escape
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
})();

/* ================================================================
   SMOOTH ANCHOR NAVIGATION
================================================================ */
(function initSmoothLinks() {
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const target = document.querySelector(anchor.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      const navH =
        parseInt(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--nav-h",
          ),
          10,
        ) || 72;
      const top = target.getBoundingClientRect().top + window.scrollY - navH;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    });
  });
})();

/* ================================================================
   FAQ ACCORDION — smooth height animation on native <details>
================================================================ */
(function initFaq() {
  const items = document.querySelectorAll(".faq-item");
  if (!items.length) return;

  items.forEach((item) => {
    const answer = item.querySelector(".faq-answer");
    if (!answer) return;

    item.addEventListener("toggle", () => {
      if (item.open) {
        answer.style.maxHeight = answer.scrollHeight + "px";
      } else {
        answer.style.maxHeight = "0px";
      }
    });

    // Close others when opening one (single-open accordion behavior)
    item.querySelector("summary").addEventListener("click", () => {
      if (!item.open) {
        items.forEach((other) => {
          if (other !== item && other.open) {
            other.open = false;
          }
        });
      }
    });
  });
})();

/* ================================================================
   CONTACT FORM
================================================================ */
(function initCtaHeadlineClick() {
  const headline = document.querySelector("h2.cta-headline");
  const form = document.getElementById("contactForm");
  const firstInput = document.getElementById("contactName");
  if (!headline || !form || !firstInput) return;

  headline.addEventListener("click", () => {
    const navH =
      parseInt(
        getComputedStyle(document.documentElement).getPropertyValue("--nav-h"),
        10,
      ) || 72;
    const top = form.getBoundingClientRect().top + window.scrollY - navH - 24;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    setTimeout(() => firstInput.focus(), 550);
  });
})();

(function initContactForm() {
  const form = document.getElementById("contactForm");
  const btn = document.getElementById("formSubmit");
  const status = document.getElementById("formStatus");
  if (!form) return;

  function setStatus(msg, type) {
    status.textContent = msg;
    status.className = "form-status " + type;
  }

  function clearErrors() {
    form.querySelectorAll(".error").forEach((el) => {
      el.classList.remove("error");
      el.removeAttribute("aria-invalid");
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors();
    setStatus("", "");

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const message = form.message.value.trim();

    let valid = true;
    if (!name) {
      form.name.classList.add("error");
      form.name.setAttribute("aria-invalid", "true");
      valid = false;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      form.email.classList.add("error");
      form.email.setAttribute("aria-invalid", "true");
      valid = false;
    }
    if (!message) {
      form.message.classList.add("error");
      form.message.setAttribute("aria-invalid", "true");
      valid = false;
    }
    if (!valid) {
      setStatus("Tarkista pakolliset kentät.", "error");
      return;
    }

    btn.classList.add("loading");

    try {
      const res = await fetch("/.netlify/functions/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });

      const data = await res.json();

      if (res.ok) {
        form.reset();
        setStatus("Viesti lähetetty! Palaan sinulle pian.", "success");
      } else {
        setStatus(data.error || "Jotain meni pieleen.", "error");
      }
    } catch {
      setStatus("Verkkovirhe. Yritä uudelleen.", "error");
    } finally {
      btn.classList.remove("loading");
    }
  });
})();

/* ================================================================
   HELSINKI TIME TICKER
================================================================ */
(function initFooterTime() {
  const el = document.getElementById("footerTime");
  if (!el) return;

  const fmt = new Intl.DateTimeFormat("fi-FI", {
    timeZone: "Europe/Helsinki",
    hour: "2-digit",
    minute: "2-digit",
  });

  function render() {
    el.textContent = fmt.format(new Date()) + " — Helsinki";
  }

  render();
  setInterval(render, 30000);
})();

/* ================================================================
   MAGNETIC CTAs — primary button + final CTA pull toward cursor
================================================================ */
(function initMagnetic() {
  if (!canHover || reducedMotion) return;

  const targets = document.querySelectorAll(".btn-primary");

  targets.forEach((el) => {
    const strength = el.classList.contains("cta-headline") ? 0.18 : 0.32;

    el.addEventListener("mousemove", (e) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left - rect.width / 2) * strength;
      const y = (e.clientY - rect.top - rect.height / 2) * strength;
      el.style.transform = `translate(${x}px, ${y}px)`;
    });

    el.addEventListener("mouseleave", () => {
      el.style.transform = "";
    });
  });
})();

/* ================================================================
   PORTFOLIO DETAIL PANEL
================================================================ */
(function initPortfolioDetail() {
  const cards = document.querySelectorAll(
    ".portfolio-card:not(.portfolio-next)",
  );

  cards.forEach((card) => {
    const openBtn = card.querySelector(".portfolio-detail-btn");
    const closeBtn = card.querySelector(".pdp-close");
    const panel = card.querySelector(".portfolio-detail-panel");
    if (!openBtn || !closeBtn || !panel) return;

    function isInteractiveTarget(target) {
      return Boolean(
        target &&
        target.closest("a, button, input, textarea, select, label, summary"),
      );
    }

    function openPanel() {
      card.style.transform = "";
      card.classList.add("detail-open");
      openBtn.setAttribute("aria-expanded", "true");
      panel.setAttribute("aria-hidden", "false");
    }

    function closePanel() {
      card.classList.remove("detail-open");
      openBtn.setAttribute("aria-expanded", "false");
      panel.setAttribute("aria-hidden", "true");
    }

    card.addEventListener("click", (e) => {
      if (card.classList.contains("detail-open")) return;
      if (isInteractiveTarget(e.target)) return;
      openPanel();
    });

    openBtn.addEventListener("click", openPanel);
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closePanel();
    });
    panel.addEventListener("click", (e) => {
      if (isInteractiveTarget(e.target)) return;
      e.stopPropagation();
      closePanel();
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      cards.forEach((card) => {
        if (card.classList.contains("detail-open")) {
          card.classList.remove("detail-open");
          const ob = card.querySelector(".portfolio-detail-btn");
          const p = card.querySelector(".portfolio-detail-panel");
          if (ob) ob.setAttribute("aria-expanded", "false");
          if (p) p.setAttribute("aria-hidden", "true");
        }
      });
    }
  });
})();

/* ================================================================
   PORTFOLIO STACKING SCROLL
   Each card sits in a sticky 100vh slot. As the NEXT slot scrolls
   into place, the card behind is scaled down, dimmed and softly
   blurred so the projects visibly stack like a deck. The transform
   is applied to .portfolio-stack-inner (a wrapper), so it never
   collides with the card's mouse-tilt or detail-panel transforms.
================================================================ */
(function initPortfolioStack() {
  if (reducedMotion) return;

  const slots = Array.from(document.querySelectorAll(".portfolio-stack-slot"));
  if (!slots.length) return;
  const inners = slots.map((s) => s.querySelector(".portfolio-stack-inner"));
  let ticking = false;

  function update() {
    ticking = false;
    const vh = window.innerHeight;

    slots.forEach((slot, i) => {
      const inner = inners[i];
      if (!inner) return;

      // Last card is never covered — keep it pristine.
      if (i === slots.length - 1) {
        inner.style.transform = "";
        inner.style.opacity = "1";
        inner.style.filter = "";
        return;
      }

      // Progress: 0 while this card is the active one, 1 once the next
      // slot has fully scrolled up into the pinned position.
      const rect = slots[i + 1].getBoundingClientRect();
      let p = 1 - rect.top / vh;
      p = Math.min(1, Math.max(0, p));
      const e = p * p * (3 - 2 * p); // smoothstep

      const scale = 1 - e * 0.07;
      const lift = -e * 30;
      const dim = 1 - e * 0.5;
      const blur = e * 2;

      inner.style.transform = "translateY(" + lift + "px) scale(" + scale + ")";
      inner.style.opacity = String(dim);
      inner.style.filter =
        "brightness(" +
        (1 - e * 0.22) +
        ")" +
        (blur > 0.05 ? " blur(" + blur.toFixed(2) + "px)" : "");
    });
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  window.addEventListener("resize", update, { passive: true });
  update();
})();

/* ================================================================
   SCROLL PROGRESS BAR
================================================================ */
(function initScrollProgress() {
  const bar = document.getElementById("scrollProgress");
  if (!bar) return;

  let ticking = false;

  function update() {
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docH > 0 ? (window.scrollY / docH) * 100 : 0;
    bar.style.width = pct + "%";
    bar.classList.toggle("active", window.scrollY > 80);
    ticking = false;
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true },
  );

  update();
})();

/* ================================================================
   HERO WORDMARK PARALLAX
================================================================ */
(function initWordmarkParallax() {
  if (reducedMotion) return;
  const wordmark = document.querySelector(".hero-wordmark");
  if (!wordmark) return;

  let ticking = false;

  function update() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const t = Math.min(y / vh, 1);
    wordmark.style.transform = `translate(-50%, ${t * 40}px)`;
    wordmark.style.opacity = String(1 - t * 0.6);
    ticking = false;
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true },
  );

  update();
})();

/* ================================================================
   PROCESS LINE — trigger draw-in when section enters view
================================================================ */
(function initProcessLine() {
  const section = document.querySelector(".process-section");
  if (!section) return;

  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          section.classList.add("in-view");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.2 },
  );

  obs.observe(section);
})();

/* ================================================================
   PORTFOLIO CARD 3-D TILT
================================================================ */
(function initCardTilt() {
  if (!canHover || reducedMotion) return;

  const STRENGTH = 9;
  const EASE_IN = "transform 0.08s linear";
  const EASE_OUT = "transform 0.55s cubic-bezier(0.16, 1, 0.3, 1)";

  document
    .querySelectorAll(".portfolio-card:not(.portfolio-next)")
    .forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        if (card.classList.contains("detail-open")) return;
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transition = EASE_IN;
        card.style.transform = `perspective(900px) rotateX(${-y * STRENGTH}deg) rotateY(${x * STRENGTH}deg) scale3d(1.015, 1.015, 1.015)`;
      });

      card.addEventListener("mouseleave", () => {
        card.style.transition = EASE_OUT;
        card.style.transform = "";
      });
    });
})();

/* ================================================================
   HERO FALLING BLOCKS
   Lightweight, dependency-free 2-D physics. Blocks drop in on load,
   settle/stack on the marquee line (hero floor), and can be grabbed
   and thrown with mouse or touch. Honours prefers-reduced-motion.
================================================================ */
/* (function initHeroPhysics() {
//   if (reducedMotion) return;

//   const hero = document.getElementById("hero");
//   const layer = document.getElementById("heroPhysics");
//   if (!hero || !layer) return;

//   const isSmall = window.matchMedia("(max-width: 640px)").matches;

//   // Block recipe — alternating service-label pills + pastel dot squares
//   const defs = isSmall
//     ? [
//         { t: "pill", label: "Web Design" },
//         { t: "square", c: "pb-blue" },
//         { t: "pill", label: "SEO" },
//         { t: "square", c: "pb-green" },
//         { t: "pill", label: "UI/UX" },
//         { t: "square", c: "pb-purple" },
//       ]
//     : [
//         { t: "pill", label: "Web Design" },
//         { t: "square", c: "pb-blue" },
//         { t: "pill", label: "Kehitys" },
//         { t: "square", c: "pb-pink" },
//         { t: "pill", label: "SEO" },
//         { t: "square", c: "pb-green" },
//         { t: "pill", label: "Brändäys" },
//         { t: "square", c: "pb-amber" },
//         { t: "pill", label: "UI/UX" },
//         { t: "square", c: "pb-purple" },
//       ];

//   // ── Tunables ───────────────────────────────────────────────
//   const GRAV = 0.6; // gravity per frame²
//   const REST = 0.42; // bounciness against floor / walls
//   const REST_PAIR = 0.6; // bounciness when blocks hit each other
//   const AIRF = 0.992; // air drag
//   const GROUNDF = 0.8; // horizontal friction on the floor
//   const MAXV = 40; // velocity clamp (anti-tunnelling)
//   const ITER = 6; // constraint solver passes per frame

//   const W = () => layer.clientWidth;
//   const H = () => layer.clientHeight;
//   const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

//   // ── Build blocks ───────────────────────────────────────────
//   const n = defs.length;
//   const blocks = defs.map((d, i) => {
//     const el = document.createElement("div");
//     el.className =
//       "physics-block " + (d.t === "pill" ? "pb-pill" : "pb-square " + d.c);
//     if (d.label) el.textContent = d.label;
//     layer.appendChild(el);

//     const w = el.offsetWidth;
//     const h = el.offsetHeight;
//     const spread = (i + 0.5) / n;
//     const b = {
//       el,
//       w,
//       h,
//       x: clamp(
//         spread * W() - w / 2 + (Math.random() - 0.5) * 36,
//         8,
//         Math.max(8, W() - w - 8),
//       ),
//       y: -h - 80 - Math.random() * 260,
//       vx: (Math.random() - 0.5) * 2,
//       vy: 0,
//       angle: (Math.random() - 0.5) * 26,
//       angleTarget: 0,
//       delay: i * 130 + Math.random() * 120,
//       released: false,
//       asleep: false,
//       rest: 0,
//       grabOffX: 0,
//       grabOffY: 0,
//     };
//     return b;
//   });

//   // Pills are measured before the web font loads — re-measure once
//   // fonts are ready so collision boxes match the final rendered size.
//   if (document.fonts && document.fonts.ready) {
//     document.fonts.ready.then(() => {
//       for (const b of blocks) {
//         b.w = b.el.offsetWidth;
//         b.h = b.el.offsetHeight;
//       }
//     });
//   }

//   // ── Pointer / drag state ───────────────────────────────────
//   let dragging = null;
//   const pointer = { x: 0, y: 0, px: 0, py: 0 };

//   function localPoint(e) {
//     const r = layer.getBoundingClientRect();
//     return { x: e.clientX - r.left, y: e.clientY - r.top };
//   }

//   function onDown(e, b) {
//     e.preventDefault();
//     dragging = b;
//     b.released = true;
//     b.asleep = false;
//     b.rest = 0;
//     b.vx = b.vy = 0;
//     b.el.classList.add("is-grabbing");
//     try {
//       b.el.setPointerCapture(e.pointerId);
//     } catch (_) {}
//     const p = localPoint(e);
//     pointer.x = pointer.px = p.x;
//     pointer.y = pointer.py = p.y;
//     b.grabOffX = p.x - b.x;
//     b.grabOffY = p.y - b.y;
//   }

//   function onMove(e) {
//     if (!dragging) return;
//     const p = localPoint(e);
//     pointer.px = pointer.x;
//     pointer.py = pointer.y;
//     pointer.x = p.x;
//     pointer.y = p.y;
//   }

//   function onUp() {
//     if (!dragging) return;
//     const b = dragging;
//     b.el.classList.remove("is-grabbing");
//     b.vx = clamp(pointer.x - pointer.px, -MAXV, MAXV);
//     b.vy = clamp(pointer.y - pointer.py, -MAXV, MAXV);
//     dragging = null;
//   }

//   blocks.forEach((b) => {
//     b.el.addEventListener("pointerdown", (e) => onDown(e, b));
//   });
//   window.addEventListener("pointermove", onMove, { passive: true });
//   window.addEventListener("pointerup", onUp);
//   window.addEventListener("pointercancel", onUp);

//   // ── Collision resolution between two blocks (AABB) ─────────
//   function resolvePair(a, b) {
//     if (!a.released || !b.released) return;
//     if (a.asleep && b.asleep && a !== dragging && b !== dragging) return;

//     const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
//     const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
//     if (ox <= 0 || oy <= 0) return;

//     const aFixed = a === dragging;
//     const bFixed = b === dragging;
//     if (Math.max(ox, oy) > 2) {
//       if (!aFixed) a.asleep = false;
//       if (!bFixed) b.asleep = false;
//     }

//     if (ox < oy) {
//       // separate horizontally
//       const dir = a.x + a.w / 2 < b.x + b.w / 2 ? -1 : 1;
//       if (aFixed) b.x -= dir * ox;
//       else if (bFixed) a.x += dir * ox;
//       else {
//         a.x += (dir * ox) / 2;
//         b.x -= (dir * ox) / 2;
//       }
//       if (!aFixed && !bFixed) {
//         const rel = a.vx - b.vx;
//         const dot = a.x + a.w / 2 < b.x + b.w / 2 ? rel : -rel;
//         if (dot > 0) {
//           const imp = (rel * (1 + REST_PAIR)) / 2;
//           a.vx -= imp;
//           b.vx += imp;
//         }
//       }
//     } else {
//       // separate vertically (stacking)
//       const aUp = a.y + a.h / 2 < b.y + b.h / 2;
//       const upper = aUp ? a : b;
//       const lower = aUp ? b : a;
//       const uFixed = upper === dragging;
//       const lFixed = lower === dragging;
//       if (uFixed) lower.y += oy;
//       else if (lFixed) upper.y -= oy;
//       else {
//         upper.y -= oy / 2;
//         lower.y += oy / 2;
//       }
//       if (!uFixed && !lFixed) {
//         const rel = upper.vy - lower.vy;
//         if (rel > 0) {
//           const imp = (rel * (1 + REST_PAIR)) / 2;
//           upper.vy -= imp;
//           lower.vy += imp;
//         }
//         upper.vx *= 0.92;
//       }
//     }
//   }

  // ── Main loop ──────────────────────────────────────────────
  let startTime = null;

  function step(now) {
    if (startTime === null) startTime = now;
    const elapsed = now - startTime;
    const floorY = H();
    const right = W();

    // integrate
    for (const b of blocks) {
      if (b === dragging) {
        b.x = pointer.x - b.grabOffX;
        b.y = pointer.y - b.grabOffY;
        b.angleTarget = clamp((pointer.x - pointer.px) * 1.3, -22, 22);
        continue;
      }
      if (!b.released) {
        if (elapsed < b.delay) continue;
        b.released = true;
      }
      if (b.asleep) continue;
      b.vy += GRAV;
      b.vx *= AIRF;
      b.vy *= AIRF;
      b.vx = clamp(b.vx, -MAXV, MAXV);
      b.vy = clamp(b.vy, -MAXV, MAXV);
      b.x += b.vx;
      b.y += b.vy;
    }

    // constraints
    for (let k = 0; k < ITER; k++) {
      for (const b of blocks) {
        if (b === dragging || !b.released) continue;
        if (b.x < 0) {
          b.x = 0;
          if (b.vx < 0) b.vx *= -REST;
        } else if (b.x + b.w > right) {
          b.x = right - b.w;
          if (b.vx > 0) b.vx *= -REST;
        }
        if (b.y + b.h > floorY) {
          b.y = floorY - b.h;
          if (b.vy > 0) {
            b.vy *= -REST;
            b.vx *= GROUNDF;
          }
          if (Math.abs(b.vy) < 1.2) b.vy = 0;
        }
      }
      for (let i = 0; i < blocks.length; i++) {
        for (let j = i + 1; j < blocks.length; j++) {
          resolvePair(blocks[i], blocks[j]);
        }
      }
    }

    // sleep + render
    for (const b of blocks) {
      if (b !== dragging && b.released && !b.asleep) {
        const speed = Math.abs(b.vx) + Math.abs(b.vy);
        const grounded = b.y + b.h >= floorY - 1.5;
        if (speed < 0.4 && grounded) {
          if (++b.rest > 26) {
            b.asleep = true;
            b.vx = b.vy = 0;
          }
        } else {
          b.rest = 0;
        }
      }
      const tgt =
        b === dragging
          ? b.angleTarget
          : b.asleep
            ? 0
            : clamp(b.vx * 1.3, -16, 16);
      b.angle += (tgt - b.angle) * 0.14;
      b.el.style.transform =
        "translate(" + b.x + "px," + b.y + "px) rotate(" + b.angle + "deg)";
    }

    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);

  // ── Keep blocks inside on resize ───────────────────────────
  let resizeRAF = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(resizeRAF);
    resizeRAF = requestAnimationFrame(() => {
      const right = W();
      const floorY = H();
      for (const b of blocks) {
        b.x = clamp(b.x, 0, Math.max(0, right - b.w));
        if (b.y + b.h > floorY) b.y = floorY - b.h;
        b.asleep = false;
        b.rest = 0;
      }
    });
  });
})(); */
