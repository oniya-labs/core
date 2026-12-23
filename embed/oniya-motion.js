/*
 * Oniya Motion v0.7.4 — Zero-dependency scroll reveal, stagger & micro-animations.
 * Reveals: fade-up | fade-down | fade-left | fade-right | fade-in | scale | zoom-out | flip-up | blur-in | spring
 */
(() => {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const INITIAL = {
    "fade-up": { transform: "translate3d(0,14px,0)" },
    "fade-down": { transform: "translate3d(0,-14px,0)" },
    "fade-left": { transform: "translate3d(18px,0,0)" },
    "fade-right": { transform: "translate3d(-18px,0,0)" },
    "fade-in": { transform: "none" },
    scale: { transform: "scale(0.94)" },
    "zoom-in": { transform: "scale(0.94)" },
    "zoom-out": { transform: "scale(1.06)" },
    "flip-up": { transform: "perspective(600px) rotateX(12deg) translate3d(0,10px,0)" },
    "blur-in": { transform: "translate3d(0,8px,0)", filter: "blur(6px)" },
    spring: { transform: "translate3d(0,18px,0) scale(0.96)" },
  };

  let io = null;
  const observe = (els) => {
    if (io) io.disconnect();
    io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        const kind = el.getAttribute("data-on-reveal") || "fade-up";
        const delay = Number(el.getAttribute("data-on-delay") || 0);
        const ease = kind === "spring" ? "cubic-bezier(0.34,1.56,0.64,1)" : "cubic-bezier(0.22,1,0.36,1)";
        el.style.transition = `opacity 0.45s ease ${delay}ms, transform 0.48s ${ease} ${delay}ms, filter 0.45s ease ${delay}ms`;
        el.style.opacity = "1";
        el.style.transform = "none";
        el.style.filter = "none";
        io.unobserve(el);
      }
    }, { threshold: 0.08 });
    els.forEach((el) => io.observe(el));
  };

  const resetAndPlay = (scope = document) => {
    const els = [...scope.querySelectorAll("[data-on-reveal]")];
    if (!els.length) return;
    if (reduced || typeof IntersectionObserver === "undefined") {
      els.forEach((el) => { el.style.opacity = "1"; el.style.transform = "none"; el.style.filter = "none"; });
      return;
    }
    els.forEach((el, idx) => {
      const kind = el.getAttribute("data-on-reveal") || "fade-up";
      const spec = INITIAL[kind] || INITIAL["fade-up"];
      const stagger = Number(el.closest("[data-on-stagger]")?.getAttribute("data-on-stagger") || 0);
      if (stagger && !el.hasAttribute("data-on-delay")) el.setAttribute("data-on-delay", String(idx * stagger));
      el.style.transition = "none";
      el.style.opacity = "0";
      el.style.transform = spec.transform;
      el.style.filter = spec.filter || "none";
      void el.offsetWidth;
    });
    requestAnimationFrame(() => observe(els));
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => resetAndPlay());
  else resetAndPlay();
  window.OniyaMotion = { refresh: () => resetAndPlay(), replay: (el) => resetAndPlay(el || document) };
})();
