/*
 * Oniya Motion v0.7.4 — Zero-dependency composable scroll reveal, stagger & micro-animations.
 * Combine any tokens in data-on-reveal, e.g. data-on-reveal="fade-up blur-in scale spring"
 */
(() => {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const composeSpec = (raw) => {
    const tokens = String(raw || "fade-up").trim().toLowerCase().split(/[\s+]+/).filter(Boolean);
    let tx = 0, ty = 0, sc = 1, rx = 0, blur = 0, isSpring = false;
    for (const t of tokens) {
      if (t === "fade-up") ty += 14;
      else if (t === "fade-down") ty -= 14;
      else if (t === "fade-left") tx += 18;
      else if (t === "fade-right") tx -= 18;
      else if (t === "scale" || t === "zoom-in") sc = 0.92;
      else if (t === "zoom-out") sc = 1.07;
      else if (t === "flip-up") { rx = 14; ty += 10; }
      else if (t === "blur-in") blur = 6;
      else if (t === "spring") { isSpring = true; if (ty === 0 && tx === 0) ty = 16; if (sc === 1) sc = 0.96; }
    }
    const parts = [];
    if (rx) parts.push(`perspective(600px) rotateX(${rx}deg)`);
    if (tx || ty) parts.push(`translate3d(${tx}px,${ty}px,0)`);
    if (sc !== 1) parts.push(`scale(${sc})`);
    return {
      transform: parts.length ? parts.join(" ") : "none",
      filter: blur ? `blur(${blur}px)` : "none",
      ease: isSpring ? "cubic-bezier(0.34,1.56,0.64,1)" : "cubic-bezier(0.22,1,0.36,1)",
    };
  };

  let io = null;
  const observe = (els) => {
    if (io) io.disconnect();
    io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        const spec = composeSpec(el.getAttribute("data-on-reveal"));
        const delay = Number(el.getAttribute("data-on-delay") || 0);
        el.style.transition = `opacity 0.45s ease ${delay}ms, transform 0.5s ${spec.ease} ${delay}ms, filter 0.45s ease ${delay}ms`;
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
      const spec = composeSpec(el.getAttribute("data-on-reveal"));
      const stagger = Number(el.closest("[data-on-stagger]")?.getAttribute("data-on-stagger") || 0);
      if (stagger && !el.hasAttribute("data-on-delay")) el.setAttribute("data-on-delay", String(idx * stagger));
      el.style.transition = "none";
      el.style.opacity = "0";
      el.style.transform = spec.transform;
      el.style.filter = spec.filter;
      void el.offsetWidth;
    });
    requestAnimationFrame(() => observe(els));
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => resetAndPlay());
  else resetAndPlay();
  window.OniyaMotion = { refresh: () => resetAndPlay(), replay: (el) => resetAndPlay(el || document) };
})();
