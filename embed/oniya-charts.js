/*
 * Oniya Charts — Zero-dependency SVG charts (bar | line | donut) styled with Oniya OKLCH tokens.
 * Usage: <div data-on-chart="bar|line|donut" data-values="12,19,8,24" data-labels="Q1,Q2,Q3,Q4"></div>
 */
(() => {
  const COLORS = ["var(--on-accent)", "var(--on-success)", "var(--on-warning)", "var(--on-danger)", "var(--on-brand, var(--on-accent))"];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const renderEl = (el) => {
    const kind = (el.getAttribute("data-on-chart") || "bar").toLowerCase();
    const vals = (el.getAttribute("data-values") || "").split(",").map((v) => parseFloat(v.trim())).filter((n) => !Number.isNaN(n));
    const labels = (el.getAttribute("data-labels") || "").split(",").map((s) => s.trim());
    const h = Math.max(60, parseInt(el.getAttribute("data-height") || "150", 10) || 150);
    if (!vals.length) { el.innerHTML = ""; return; }

    const w = 360;
    const max = Math.max(...vals, 1);

    if (kind === "bar") {
      const padB = labels.some(Boolean) ? 20 : 4;
      const chartH = h - padB - 8;
      const slot = w / vals.length;
      const bw = Math.max(8, slot * 0.62);
      const bars = vals.map((v, i) => {
        const bh = Math.max(2, (v / max) * chartH);
        const x = i * slot + (slot - bw) / 2;
        const y = 8 + chartH - bh;
        const lbl = labels[i] ? `<text x="${x + bw / 2}" y="${h - 4}" text-anchor="middle" font-size="10" fill="var(--on-fg-muted)">${esc(labels[i])}</text>` : "";
        return `<g><title>${esc(labels[i] || `#${i + 1}`)}: ${v}</title><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="var(--on-accent)" opacity="0.9" />${lbl}</g>`;
      }).join("");
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="Bar chart" style="display:block;overflow:visible">${bars}</svg>`;
      return;
    }

    if (kind === "line") {
      const padX = 10, padY = 12, padB = labels.some(Boolean) ? 18 : 6;
      const cw = w - padX * 2, ch = h - padY - padB;
      const pts = vals.map((v, i) => {
        const x = vals.length === 1 ? w / 2 : padX + (i / (vals.length - 1)) * cw;
        const y = padY + ch - (v / max) * ch;
        return [x, y, v];
      });
      const poly = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
      const area = `${padX},${padY + ch} ${poly} ${(pts[pts.length - 1][0]).toFixed(1)},${padY + ch}`;
      const dots = pts.map(([x, y, v], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="var(--on-surface)" stroke="var(--on-accent)" stroke-width="2"><title>${esc(labels[i] || `#${i + 1}`)}: ${v}</title></circle>`).join("");
      const lbls = labels.some(Boolean) ? pts.map(([x], i) => labels[i] ? `<text x="${x.toFixed(1)}" y="${h - 2}" text-anchor="middle" font-size="10" fill="var(--on-fg-muted)">${esc(labels[i])}</text>` : "").join("") : "";
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="Line chart" style="display:block"><polygon points="${area}" fill="var(--on-accent)" opacity="0.12" /><polyline fill="none" stroke="var(--on-accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />${dots}${lbls}</svg>`;
      return;
    }

    if (kind === "donut") {
      const total = vals.reduce((a, b) => a + b, 0) || 1;
      const r = 46, cx = 64, cy = 64, circ = 2 * Math.PI * r;
      let off = 0;
      const segs = vals.map((v, i) => {
        const len = (v / total) * circ;
        const dash = `${len.toFixed(2)} ${(circ - len).toFixed(2)}`;
        const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${COLORS[i % COLORS.length]}" stroke-width="14" stroke-dasharray="${dash}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(labels[i] || `#${i + 1}`)}: ${v}</title></circle>`;
        off += len;
        return seg;
      }).join("");
      const legend = vals.map((v, i) => `<span class="on-row on-gap-1" style="font-size:0.75rem"><span style="width:0.55rem;height:0.55rem;border-radius:9999px;background:${COLORS[i % COLORS.length]};display:inline-block"></span><span>${esc(labels[i] || `#${i + 1}`)} (${v})</span></span>`).join("");
      el.innerHTML = `<div class="on-row on-wrap on-gap-4" style="align-items:center"><svg viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="Donut chart">${segs}<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="16" font-weight="700" fill="var(--on-fg)">${total}</text></svg><div class="on-stack on-gap-1">${legend}</div></div>`;
    }
  };

  const refresh = (root = document) => root.querySelectorAll("[data-on-chart]").forEach(renderEl);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaCharts = { render: renderEl, refresh };
})();
