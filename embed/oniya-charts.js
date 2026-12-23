/*
 * Oniya Charts — Zero-dependency 14-in-1 SVG charts styled with Oniya OKLCH tokens.
 * Types: bar | hbar | stacked-bar | grouped-bar | line | step-line | sparkline | donut | pie | gauge | radial | radar | funnel | heatmap
 */
(() => {
  const TYPES = ["bar", "hbar", "stacked-bar", "grouped-bar", "line", "step-line", "sparkline", "donut", "pie", "gauge", "radial", "radar", "funnel", "heatmap"];
  const COLORS = ["var(--on-accent)", "var(--on-success)", "var(--on-warning)", "var(--on-danger)", "var(--on-brand, var(--on-accent))"];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const parseNums = (s) => String(s || "").split(",").map((v) => parseFloat(v.trim())).filter((n) => !Number.isNaN(n));
  const parseSeries = (s) => String(s || "").split(";").map(parseNums).filter((a) => a.length);

  const ensureStyles = () => {
    if (document.getElementById("on-chart-anim-style")) return;
    const style = document.createElement("style");
    style.id = "on-chart-anim-style";
    style.textContent = `
      @keyframes onChartBarUp { from { transform: scaleY(0); opacity: 0.35; } to { transform: scaleY(1); opacity: 1; } }
      @keyframes onChartBarRight { from { transform: scaleX(0); opacity: 0.35; } to { transform: scaleX(1); opacity: 1; } }
      @keyframes onChartDraw { from { stroke-dashoffset: 1000; } to { stroke-dashoffset: 0; } }
      @keyframes onChartFadePop { from { opacity: 0; transform: scale(0.92); } to { opacity: 1; transform: scale(1); } }
      @media (prefers-reduced-motion: reduce) {
        [data-on-chart] * { animation: none !important; transition: none !important; }
      }
    `;
    document.head.appendChild(style);
  };

  const polar = (cx, cy, r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };

  const arcPath = (cx, cy, r, a1, a2) => {
    const [x1, y1] = polar(cx, cy, r, a1);
    const [x2, y2] = polar(cx, cy, r, a2);
    const large = a2 - a1 > 180 ? 1 : 0;
    return `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
  };

  const renderEl = (el) => {
    ensureStyles();
    const kind = (el.getAttribute("data-on-chart") || "bar").toLowerCase();
    const rawVals = el.getAttribute("data-values") || "";
    const vals = parseNums(rawVals);
    const labels = (el.getAttribute("data-labels") || "").split(",").map((s) => s.trim());
    const h = Math.max(36, parseInt(el.getAttribute("data-height") || "150", 10) || 150);
    const anim = el.getAttribute("data-animate") !== "false";
    const dur = Math.max(100, parseInt(el.getAttribute("data-duration") || "450", 10) || 450);
    const w = 360;

    const animUp = (i) => anim ? ` style="transform-box:fill-box;transform-origin:bottom;animation:onChartBarUp ${dur}ms cubic-bezier(.22,1,.36,1) ${i * 35}ms both"` : "";
    const animRight = (i) => anim ? `transform-box:fill-box;transform-origin:left;animation:onChartBarRight ${dur}ms cubic-bezier(.22,1,.36,1) ${i * 45}ms both;` : "";
    const animPop = (delay = 0) => anim ? ` style="transform-box:fill-box;transform-origin:center;animation:onChartFadePop ${dur}ms cubic-bezier(.22,1,.36,1) ${delay}ms both"` : "";

    if (kind === "stacked-bar" || kind === "grouped-bar") {
      const groups = parseSeries(rawVals);
      if (!groups.length) return;
      const maxS = Math.max(...groups.map((g) => (kind === "stacked-bar" ? g.reduce((a, b) => a + b, 0) : Math.max(...g))), 1);
      const padB = labels.some(Boolean) ? 20 : 4, ch = h - padB - 8, slot = w / groups.length;
      const body = groups.map((g, gi) => {
        let out = "";
        if (kind === "stacked-bar") {
          const bw = Math.max(10, slot * 0.58), x = gi * slot + (slot - bw) / 2;
          let curY = 8 + ch;
          g.forEach((v, si) => {
            const bh = (v / maxS) * ch;
            curY -= bh;
            out += `<rect x="${x.toFixed(1)}" y="${curY.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${COLORS[si % COLORS.length]}"${animUp(gi)}><title>${esc(labels[gi] || `#${gi + 1}`)} S${si + 1}: ${v}</title></rect>`;
          });
        } else {
          const bw = Math.max(5, (slot * 0.72) / g.length), x0 = gi * slot + slot * 0.14;
          g.forEach((v, si) => {
            const bh = Math.max(2, (v / maxS) * ch), x = x0 + si * bw, y = 8 + ch - bh;
            out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${COLORS[si % COLORS.length]}"${animUp(gi * g.length + si)}><title>${esc(labels[gi] || `#${gi + 1}`)} S${si + 1}: ${v}</title></rect>`;
          });
        }
        if (labels[gi]) out += `<text x="${(gi * slot + slot / 2).toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="10" fill="var(--on-fg-muted)">${esc(labels[gi])}</text>`;
        return out;
      }).join("");
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" style="display:block">${body}</svg>`;
      return;
    }

    if (!vals.length) { el.innerHTML = ""; return; }
    const max = Math.max(...vals, 1);

    if (kind === "bar") {
      const padB = labels.some(Boolean) ? 20 : 4, ch = h - padB - 8, slot = w / vals.length, bw = Math.max(8, slot * 0.62);
      const bars = vals.map((v, i) => {
        const bh = Math.max(2, (v / max) * ch), x = i * slot + (slot - bw) / 2, y = 8 + ch - bh;
        const lbl = labels[i] ? `<text x="${x + bw / 2}" y="${h - 4}" text-anchor="middle" font-size="10" fill="var(--on-fg-muted)">${esc(labels[i])}</text>` : "";
        return `<g><title>${esc(labels[i] || `#${i + 1}`)}: ${v}</title><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="var(--on-accent)" opacity="0.9"${animUp(i)} />${lbl}</g>`;
      }).join("");
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" style="display:block">${bars}</svg>`;
      return;
    }

    if (kind === "hbar") {
      const rowH = Math.max(20, Math.floor(h / vals.length));
      const rows = vals.map((v, i) => {
        const pct = Math.max(4, (v / max) * 100);
        return `<div class="on-stack on-gap-1" style="margin-bottom:0.35rem"><div class="on-between on-text-xs"><span>${esc(labels[i] || `Item ${i + 1}`)}</span><strong>${v}</strong></div><div style="height:0.5rem;border-radius:9999px;background:var(--on-surface-muted);overflow:hidden"><div style="width:${pct.toFixed(1)}%;height:100%;background:${COLORS[i % COLORS.length]};border-radius:9999px;${animRight(i)}"></div></div></div>`;
      }).join("");
      el.innerHTML = `<div style="min-height:${Math.min(h, rowH * vals.length)}px">${rows}</div>`;
      return;
    }

    if (kind === "line" || kind === "step-line" || kind === "sparkline") {
      const isSpark = kind === "sparkline";
      const padX = isSpark ? 4 : 10, padY = isSpark ? 4 : 12, padB = isSpark ? 4 : (labels.some(Boolean) ? 18 : 6);
      const cw = w - padX * 2, ch = h - padY - padB;
      const pts = vals.map((v, i) => [vals.length === 1 ? w / 2 : padX + (i / (vals.length - 1)) * cw, padY + ch - (v / max) * ch, v]);
      let polyPts = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`);
      if (kind === "step-line" && pts.length > 1) {
        const stepped = [`${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`];
        for (let i = 1; i < pts.length; i++) {
          stepped.push(`${pts[i][0].toFixed(1)},${pts[i - 1][1].toFixed(1)}`);
          stepped.push(`${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)}`);
        }
        polyPts = stepped;
      }
      const poly = polyPts.join(" ");
      const area = `${padX},${padY + ch} ${poly} ${(pts[pts.length - 1][0]).toFixed(1)},${padY + ch}`;
      const lineStyle = anim ? ` stroke-dasharray="1000" style="animation:onChartDraw ${dur + 180}ms ease-out both"` : "";
      const dots = isSpark ? "" : pts.map(([x, y, v], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="var(--on-surface)" stroke="var(--on-accent)" stroke-width="2"${animPop(i * 45)}><title>${esc(labels[i] || `#${i + 1}`)}: ${v}</title></circle>`).join("");
      const lbls = !isSpark && labels.some(Boolean) ? pts.map(([x], i) => labels[i] ? `<text x="${x.toFixed(1)}" y="${h - 2}" text-anchor="middle" font-size="10" fill="var(--on-fg-muted)">${esc(labels[i])}</text>` : "").join("") : "";
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" style="display:block"><polygon points="${area}" fill="var(--on-accent)" fill-opacity="0.12"${animPop(120)} /><polyline fill="none" stroke="var(--on-accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${poly}"${lineStyle} />${dots}${lbls}</svg>`;
      return;
    }

    if (kind === "donut" || kind === "pie") {
      const total = vals.reduce((a, b) => a + b, 0) || 1;
      const cx = 64, cy = 64;
      let svgBody = "";
      if (kind === "donut") {
        const r = 46, circ = 2 * Math.PI * r;
        let off = 0;
        svgBody = vals.map((v, i) => {
          const len = (v / total) * circ;
          const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${COLORS[i % COLORS.length]}" stroke-width="14" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(labels[i] || `#${i + 1}`)}: ${v}</title></circle>`;
          off += len;
          return seg;
        }).join("") + `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="16" font-weight="700" fill="var(--on-fg)">${total}</text>`;
      } else {
        let ang = 0;
        svgBody = vals.map((v, i) => {
          const sweep = (v / total) * 359.99;
          const d = arcPath(cx, cy, 54, ang, ang + sweep);
          ang += sweep;
          return `<path d="${d}" fill="${COLORS[i % COLORS.length]}"><title>${esc(labels[i] || `#${i + 1}`)}: ${v}</title></path>`;
        }).join("");
      }
      const legend = vals.map((v, i) => `<span class="on-row on-gap-1" style="font-size:0.75rem"><span style="width:0.55rem;height:0.55rem;border-radius:9999px;background:${COLORS[i % COLORS.length]};display:inline-block"></span><span>${esc(labels[i] || `#${i + 1}`)} (${v})</span></span>`).join("");
      el.innerHTML = `<div class="on-row on-wrap on-gap-4" style="align-items:center"><svg viewBox="0 0 128 128" width="128" height="128" role="img"${animPop(0)}>${svgBody}</svg><div class="on-stack on-gap-1">${legend}</div></div>`;
      return;
    }

    if (kind === "gauge") {
      const val = vals[0], maxG = parseFloat(el.getAttribute("data-max") || "100") || 100;
      const pct = Math.max(0, Math.min(1, val / maxG));
      const r = 52, cx = 80, cy = 72, circ = Math.PI * r;
      el.innerHTML = `<svg viewBox="0 0 160 88" width="160" height="88" role="img" style="display:block;margin:0 auto"${animPop(0)}><path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--on-surface-muted)" stroke-width="12" stroke-linecap="round" /><path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--on-accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(pct * circ).toFixed(1)} ${circ.toFixed(1)}" /><text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="18" font-weight="700" fill="var(--on-fg)">${Math.round(pct * 100)}%</text></svg>`;
      return;
    }

    if (kind === "radial") {
      const cx = 64, cy = 64;
      const rings = vals.slice(0, 4).map((v, i) => {
        const r = 52 - i * 11, circ = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, v / 100));
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--on-surface-muted)" stroke-width="8" /><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${COLORS[i % COLORS.length]}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(pct * circ).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(labels[i] || `Ring ${i + 1}`)}: ${v}%</title></circle>`;
      }).join("");
      const legend = vals.slice(0, 4).map((v, i) => `<span class="on-row on-gap-1" style="font-size:0.75rem"><span style="width:0.55rem;height:0.55rem;border-radius:9999px;background:${COLORS[i % COLORS.length]};display:inline-block"></span><span>${esc(labels[i] || `Ring ${i + 1}`)} (${v}%)</span></span>`).join("");
      el.innerHTML = `<div class="on-row on-wrap on-gap-4" style="align-items:center"><svg viewBox="0 0 128 128" width="128" height="128" role="img"${animPop(0)}>${rings}</svg><div class="on-stack on-gap-1">${legend}</div></div>`;
      return;
    }

    if (kind === "radar") {
      const n = Math.max(3, vals.length), cx = 90, cy = 80, r = 56;
      const grid = [0.33, 0.66, 1].map((f) => {
        const pts = Array.from({ length: n }, (_, i) => polar(cx, cy, r * f, (i * 360) / n).map((c) => c.toFixed(1)).join(",")).join(" ");
        return `<polygon points="${pts}" fill="none" stroke="var(--on-border)" stroke-width="1" />`;
      }).join("");
      const dataPts = vals.map((v, i) => polar(cx, cy, (v / max) * r, (i * 360) / n).map((c) => c.toFixed(1)).join(",")).join(" ");
      const lbls = vals.map((_, i) => {
        const [lx, ly] = polar(cx, cy, r + 13, (i * 360) / n);
        return `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" font-size="9" fill="var(--on-fg-muted)">${esc(labels[i] || `A${i + 1}`)}</text>`;
      }).join("");
      el.innerHTML = `<svg viewBox="0 0 180 160" width="180" height="160" role="img" style="display:block;margin:0 auto">${grid}<polygon points="${dataPts}" fill="var(--on-accent)" fill-opacity="0.22" stroke="var(--on-accent)" stroke-width="2"${animPop(0)} />${lbls}</svg>`;
      return;
    }

    if (kind === "funnel") {
      const rows = vals.map((v, i) => {
        const pct = Math.max(18, (v / max) * 100);
        return `<div style="display:flex;flex-direction:column;align-items:center;gap:0.15rem"><div style="width:${pct.toFixed(1)}%;padding:0.35rem 0.6rem;border-radius:var(--on-radius-sm);background:${COLORS[i % COLORS.length]};color:#fff;font-size:0.75rem;display:flex;justify-content:space-between;${animRight(i)}"><span>${esc(labels[i] || `Step ${i + 1}`)}</span><strong>${v}</strong></div></div>`;
      }).join("");
      el.innerHTML = `<div class="on-stack on-gap-1">${rows}</div>`;
      return;
    }

    if (kind === "heatmap") {
      const cells = vals.map((v, i) => {
        const op = Math.max(0.12, Math.min(1, v / max));
        const st = anim ? `animation:onChartFadePop ${dur}ms ease-out ${i * 12}ms both;` : "";
        return `<div title="${esc(labels[i] || `Day ${i + 1}`)}: ${v}" style="height:1.15rem;border-radius:3px;background:var(--on-accent);opacity:${op.toFixed(2)};${st}"></div>`;
      }).join("");
      el.innerHTML = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:0.25rem">${cells}</div>`;
    }
  };

  const refresh = (root = document) => root.querySelectorAll("[data-on-chart]").forEach(renderEl);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaCharts = { render: renderEl, refresh, types: TYPES };
})();
