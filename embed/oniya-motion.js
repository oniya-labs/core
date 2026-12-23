/*
 * Oniya Motion v0.7.4 — Zero-dependency scroll reveal & stagger micro-animations.
 * Usage: data-on-reveal="fade-up|fade-in|scale" and data-on-stagger="60"
 */
(() => {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const init = () => {
    const els = [...document.querySelectorAll("[data-on-reveal]")];
    if (!els.length) return;
    if (reduced || typeof IntersectionObserver === "undefined") {
      els.forEach((el) => { el.style.opacity = "1"; el.style.transform = "none"; });
      return;
    }
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        const delay = Number(el.getAttribute("data-on-delay") || 0);
        el.style.transition = `opacity 0.42s ease ${delay}ms, transform 0.42s cubic-bezier(0.22,1,0.36,1) ${delay}ms`;
        el.style.opacity = "1";
        el.style.transform = "none";
        io.unobserve(el);
      }
    }, { threshold: 0.12 });

    els.forEach((el, idx) => {
      const kind = el.getAttribute("data-on-reveal") || "fade-up";
      const stagger = Number(el.closest("[data-on-stagger]")?.getAttribute("data-on-stagger") || 0);
      if (stagger && !el.hasAttribute("data-on-delay")) el.setAttribute("data-on-delay", String(idx * stagger));
      el.style.opacity = "0";
      el.style.transform = kind === "scale" ? "scale(0.96)" : kind === "fade-in" ? "none" : "translateY(12px)";
      io.observe(el);
    });
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  window.OniyaMotion = { refresh: init };
})();
