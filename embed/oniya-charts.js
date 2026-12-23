/*
 * Oniya Charts — Zero-dependency 14-in-1 SVG charts styled with Oniya OKLCH tokens.
 * Types: bar | hbar | stacked-bar | grouped-bar | line | step-line | sparkline | donut | pie | gauge | radial | radar | funnel | heatmap
 */
(() => {
  const TYPES = ["bar", "hbar", "stacked-bar", "grouped-bar", "line", "step-line", "sparkline", "donut", "pie", "gauge", "radial", "radar", "funnel", "heatmap"];
  const DEFAULT_COLORS = ["var(--on-accent)", "var(--on-success)", "var(--on-warning)", "var(--on-danger)", "var(--on-brand, var(--on-accent))"];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const parseNums = (s) => String(s || "").split(",").map((v) => parseFloat(v.trim())).filter((n) => !Number.isNaN(n));
  const parseSeries = (s) => String(s || "").split(";").map(parseNums).filter((a) => a.length);
  const parseList = (s) => String(s || "").split(",").map((v) => v.trim()).filter(Boolean);

  let pinnedTipEl = null;

  const ensureStyles = () => {
    if (document.getElementById("on-chart-anim-style")) return;
    const style = document.createElement("style");
    style.id = "on-chart-anim-style";
    style.textContent = `
      @keyframes onChartBarUp { from { transform: scaleY(0); opacity: 0.35; } to { transform: scaleY(1); opacity: 1; } }
      @keyframes onChartBarRight { from { transform: scaleX(0); opacity: 0.35; } to { transform: scaleX(1); opacity: 1; } }
      @keyframes onChartDraw { from { stroke-dashoffset: 1000; } to { stroke-dashoffset: 0; } }
      @keyframes onChartFadePop { from { opacity: 0; transform: scale(0.92); } to { opacity: 1; transform: scale(1); } }
      [data-on-chart] [data-tip] { cursor: pointer; transition: filter 0.14s ease, opacity 0.14s ease; }
      [data-on-chart] [data-tip]:hover { filter: brightness(1.12); }
      #on-chart-tooltip {
        position: fixed; z-index: 9999; pointer-events: none; opacity: 0;
        padding: 0.35rem 0.6rem; border-radius: var(--on-radius-sm, 6px);
        background: var(--on-fg, #111); color: var(--on-bg, #fff);
        font-size: 0.75rem; font-weight: 500; line-height: 1.3;
        box-shadow: 0 4px 14px rgba(0,0,0,0.18); white-space: nowrap;
        transform: translate(-50%, -100%) translateY(-8px);
        transition: opacity 0.12s ease;
      }
      #on-chart-tooltip.is-visible { opacity: 1; }
      @media (prefers-reduced-motion: reduce) {
        [data-on-chart] * { animation: none !important; transition: none !important; }
      }
    `;
    document.head.appendChild(style);
  };

  const getTooltip = () => {
    let tip = document.getElementById("on-chart-tooltip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "on-chart-tooltip";
      tip.setAttribute("role", "status");
      document.body.appendChild(tip);
    }
    return tip;
  };

  const showTip = (target, clientX, clientY) => {
    const text = target?.getAttribute("data-tip");
    if (!text) return;
    const tip = getTooltip();
    tip.textContent = text;
    let x = clientX, y = clientY;
    if (!x && !y) {
      const r = target.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.top;
    }
    tip.style.left = `${Math.max(48, Math.min(window.innerWidth - 48, x))}px`;
    tip.style.top = `${Math.max(36, y)}px`;
    tip.classList.add("is-visible");
  };

  const hideTip = () => {
    const tip = document.getElementById("on-chart-tooltip");
    if (tip) tip.classList.remove("is-visible");
  };

  if (!window.__onChartTipBound) {
    window.__onChartTipBound = true;
    document.addEventListener("pointerover", (e) => {
      const t = e.target?.closest?.("[data-on-chart] [data-tip]");
      if (t) showTip(t, e.clientX, e.clientY);
    });
    document.addEventListener("pointermove", (e) => {
      if (pinnedTipEl) return;
      const t = e.target?.closest?.("[data-on-chart] [data-tip]");
      if (t) showTip(t, e.clientX, e.clientY);
    });
    document.addEventListener("pointerout", (e) => {
      if (pinnedTipEl) return;
      const t = e.target?.closest?.("[data-on-chart] [data-tip]");
      if (t && !t.contains(e.relatedTarget)) hideTip();
    });
    document.addEventListener("click", (e) => {
      const t = e.target?.closest?.("[data-on-chart] [data-tip]");
      if (!t) {
        pinnedTipEl = null;
        hideTip();
        return;
      }
      if (pinnedTipEl === t) {
        pinnedTipEl = null;
        hideTip();
      } else {
        pinnedTipEl = t;
        showTip(t, e.clientX, e.clientY);
      }
    });
  }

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
    const customColors = parseList(el.getAttribute("data-colors"));
    const palette = customColors.length ? customColors : DEFAULT_COLORS;
    const h = Math.max(36, parseInt(el.getAttribute("data-height") || "150", 10) || 150);
    const anim = el.getAttribute("data-animate") !== "false";
    const dur = Math.max(100, parseInt(el.getAttribute("data-duration") || "450", 10) || 450);
    const unit = el.getAttribute("data-unit") || "";
    const showVals = el.getAttribute("data-show-values") === "true";
    const showFill = el.getAttribute("data-fill") !== "false";
    const strokeW = parseFloat(el.getAttribute("data-stroke") || "") || 0;
    const maxAttr = parseFloat(el.getAttribute("data-max") || "");
    const fmt = (v) => `${v}${unit}`;
    const w = 360;

    const animUp = (i) => anim ? ` style="transform-box:fill-box;transform-origin:bottom;animation:onChartBarUp ${dur}ms cubic-bezier(.22,1,.36,1) ${i * 35}ms both"` : "";
    const animRight = (i) => anim ? `transform-box:fill-box;transform-origin:left;animation:onChartBarRight ${dur}ms cubic-bezier(.22,1,.36,1) ${i * 45}ms both;` : "";
    const animPop = (delay = 0) => anim ? ` style="transform-box:fill-box;transform-origin:center;animation:onChartFadePop ${dur}ms cubic-bezier(.22,1,.36,1) ${delay}ms both"` : "";

    if (kind === "stacked-bar" || kind === "grouped-bar") {
      const groups = parseSeries(rawVals);
      if (!groups.length) return;
      const maxS = !Number.isNaN(maxAttr) && maxAttr > 0 ? maxAttr : Math.max(...groups.map((g) => (kind === "stacked-bar" ? g.reduce((a, b) => a + b, 0) : Math.max(...g))), 1);
      const padB = labels.some(Boolean) ? 20 : 4, ch = h - padB - 8, slot = w / groups.length;
      const body = groups.map((g, gi) => {
        let out = "";
        if (kind === "stacked-bar") {
          const bw = Math.max(10, slot * 0.58), x = gi * slot + (slot - bw) / 2;
          let curY = 8 + ch;
          g.forEach((v, si) => {
            const bh = (v / maxS) * ch;
            curY -= bh;
            const tip = `${labels[gi] || `#${gi + 1}`} · S${si + 1}: ${fmt(v)}`;
            out += `<rect x="${x.toFixed(1)}" y="${curY.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${palette[si % palette.length]}" data-tip="${esc(tip)}"${animUp(gi)}><title>${esc(tip)}</title></rect>`;
          });
        } else {
          const bw = Math.max(5, (slot * 0.72) / g.length), x0 = gi * slot + slot * 0.14;
          g.forEach((v, si) => {
            const bh = Math.max(2, (v / maxS) * ch), x = x0 + si * bw, y = 8 + ch - bh;
            const tip = `${labels[gi] || `#${gi + 1}`} · S${si + 1}: ${fmt(v)}`;
            out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${palette[si % palette.length]}" data-tip="${esc(tip)}"${animUp(gi * g.length + si)}><title>${esc(tip)}</title></rect>`;
          });
        }
        if (labels[gi]) out += `<text x="${(gi * slot + slot / 2).toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="10" fill="var(--on-fg-muted)">${esc(labels[gi])}</text>`;
        return out;
      }).join("");
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" style="display:block">${body}</svg>`;
      return;
    }

    if (!vals.length) { el.innerHTML = ""; return; }
    const max = !Number.isNaN(maxAttr) && maxAttr > 0 ? maxAttr : Math.max(...vals, 1);

    if (kind === "bar") {
      const padT = showVals ? 18 : 8, padB = labels.some(Boolean) ? 20 : 4, ch = h - padB - padT, slot = w / vals.length, bw = Math.max(8, slot * 0.62);
      const bars = vals.map((v, i) => {
        const bh = Math.max(2, Math.min(ch, (v / max) * ch)), x = i * slot + (slot - bw) / 2, y = padT + ch - bh;
        const fill = customColors.length ? customColors[i % customColors.length] : "var(--on-accent)";
        const tip = `${labels[i] || `#${i + 1}`}: ${fmt(v)}`;
        const lbl = labels[i] ? `<text x="${x + bw / 2}" y="${h - 4}" text-anchor="middle" font-size="10" fill="var(--on-fg-muted)">${esc(labels[i])}</text>` : "";
        const valLbl = showVals ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--on-fg)">${esc(fmt(v))}</text>` : "";
        return `<g><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${fill}" opacity="0.9" data-tip="${esc(tip)}"${animUp(i)}><title>${esc(tip)}</title></rect>${valLbl}${lbl}</g>`;
      }).join("");
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" style="display:block">${bars}</svg>`;
      return;
    }

    if (kind === "hbar") {
      const rowH = Math.max(20, Math.floor(h / vals.length));
      const rows = vals.map((v, i) => {
        const pct = Math.max(4, Math.min(100, (v / max) * 100));
        const tip = `${labels[i] || `Item ${i + 1}`}: ${fmt(v)}`;
        return `<div class="on-stack on-gap-1" data-tip="${esc(tip)}" style="margin-bottom:0.35rem"><div class="on-between on-text-xs"><span>${esc(labels[i] || `Item ${i + 1}`)}</span><strong>${esc(fmt(v))}</strong></div><div style="height:0.5rem;border-radius:9999px;background:var(--on-surface-muted);overflow:hidden"><div style="width:${pct.toFixed(1)}%;height:100%;background:${palette[i % palette.length]};border-radius:9999px;${animRight(i)}"></div></div></div>`;
      }).join("");
      el.innerHTML = `<div style="min-height:${Math.min(h, rowH * vals.length)}px">${rows}</div>`;
      return;
    }

    if (kind === "line" || kind === "step-line" || kind === "sparkline") {
      const isSpark = kind === "sparkline";
      const padX = isSpark ? 4 : 10, padY = isSpark ? 4 : (showVals ? 18 : 12), padB = isSpark ? 4 : (labels.some(Boolean) ? 18 : 6);
      const cw = w - padX * 2, ch = h - padY - padB;
      const lineColor = customColors[0] || "var(--on-accent)";
      const sw = strokeW || 2.5;
      const pts = vals.map((v, i) => [vals.length === 1 ? w / 2 : padX + (i / (vals.length - 1)) * cw, padY + ch - Math.min(1, v / max) * ch, v]);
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
      const areaEl = showFill ? `<polygon points="${area}" fill="${lineColor}" fill-opacity="0.12"${animPop(120)} />` : "";
      const lineStyle = anim ? ` stroke-dasharray="1000" style="animation:onChartDraw ${dur + 180}ms ease-out both"` : "";
      const dots = pts.map(([x, y, v], i) => {
        const tip = `${labels[i] || `#${i + 1}`}: ${fmt(v)}`;
        return isSpark
          ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="transparent" data-tip="${esc(tip)}"><title>${esc(tip)}</title></circle>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="var(--on-surface)" stroke="${lineColor}" stroke-width="2" data-tip="${esc(tip)}"${animPop(i * 45)}><title>${esc(tip)}</title></circle>`;
      }).join("");
      const valLbls = !isSpark && showVals ? pts.map(([x, y, v]) => `<text x="${x.toFixed(1)}" y="${(y - 7).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="600" fill="var(--on-fg)">${esc(fmt(v))}</text>`).join("") : "";
      const lbls = !isSpark && labels.some(Boolean) ? pts.map(([x], i) => labels[i] ? `<text x="${x.toFixed(1)}" y="${h - 2}" text-anchor="middle" font-size="10" fill="var(--on-fg-muted)">${esc(labels[i])}</text>` : "").join("") : "";
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" style="display:block">${areaEl}<polyline fill="none" stroke="${lineColor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" points="${poly}"${lineStyle} />${dots}${valLbls}${lbls}</svg>`;
      return;
    }

    if (kind === "donut" || kind === "pie") {
      const total = vals.reduce((a, b) => a + b, 0) || 1;
      const cx = 64, cy = 64;
      let svgBody = "";
      if (kind === "donut") {
        const r = 46, circ = 2 * Math.PI * r, sw = strokeW || 14;
        let off = 0;
        svgBody = vals.map((v, i) => {
          const len = (v / total) * circ;
          const pct = Math.round((v / total) * 100);
          const tip = `${labels[i] || `#${i + 1}`}: ${fmt(v)} (${pct}%)`;
          const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${palette[i % palette.length]}" stroke-width="${sw}" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" data-tip="${esc(tip)}"><title>${esc(tip)}</title></circle>`;
          off += len;
          return seg;
        }).join("") + `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="16" font-weight="700" fill="var(--on-fg)">${esc(fmt(total))}</text>`;
      } else {
        let ang = 0;
        svgBody = vals.map((v, i) => {
          const sweep = (v / total) * 359.99;
          const d = arcPath(cx, cy, 54, ang, ang + sweep);
          ang += sweep;
          const pct = Math.round((v / total) * 100);
          const tip = `${labels[i] || `#${i + 1}`}: ${fmt(v)} (${pct}%)`;
          return `<path d="${d}" fill="${palette[i % palette.length]}" data-tip="${esc(tip)}"><title>${esc(tip)}</title></path>`;
        }).join("");
      }
      const legend = vals.map((v, i) => `<span class="on-row on-gap-1" style="font-size:0.75rem"><span style="width:0.55rem;height:0.55rem;border-radius:9999px;background:${palette[i % palette.length]};display:inline-block"></span><span>${esc(labels[i] || `#${i + 1}`)} (${esc(fmt(v))})</span></span>`).join("");
      el.innerHTML = `<div class="on-row on-wrap on-gap-4" style="align-items:center"><svg viewBox="0 0 128 128" width="128" height="128" role="img"${animPop(0)}>${svgBody}</svg><div class="on-stack on-gap-1">${legend}</div></div>`;
      return;
    }

    if (kind === "gauge") {
      const val = vals[0], maxG = !Number.isNaN(maxAttr) && maxAttr > 0 ? maxAttr : 100;
      const pct = Math.max(0, Math.min(1, val / maxG));
      const r = 52, cx = 80, cy = 72, circ = Math.PI * r, sw = strokeW || 12;
      const gaugeColor = customColors.length > 1
        ? customColors[Math.min(customColors.length - 1, Math.floor(pct * customColors.length))]
        : (customColors[0] || "var(--on-accent)");
      const centerText = unit ? fmt(val) : `${Math.round(pct * 100)}%`;
      const tip = `${fmt(val)} / ${fmt(maxG)} (${Math.round(pct * 100)}%)`;
      el.innerHTML = `<svg viewBox="0 0 160 88" width="160" height="88" role="img" style="display:block;margin:0 auto"${animPop(0)}><path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--on-surface-muted)" stroke-width="${sw}" stroke-linecap="round" /><path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${gaugeColor}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(pct * circ).toFixed(1)} ${circ.toFixed(1)}" data-tip="${esc(tip)}"><title>${esc(tip)}</title></path><text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="18" font-weight="700" fill="var(--on-fg)">${esc(centerText)}</text></svg>`;
      return;
    }

    if (kind === "radial") {
      const cx = 64, cy = 64, maxR = !Number.isNaN(maxAttr) && maxAttr > 0 ? maxAttr : 100, sw = strokeW || 8;
      const rings = vals.slice(0, 4).map((v, i) => {
        const r = 52 - i * 11, circ = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, v / maxR));
        const tip = `${labels[i] || `Ring ${i + 1}`}: ${fmt(v)}${unit ? "" : "%"}`;
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--on-surface-muted)" stroke-width="${sw}" /><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${palette[i % palette.length]}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(pct * circ).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})" data-tip="${esc(tip)}"><title>${esc(tip)}</title></circle>`;
      }).join("");
      const legend = vals.slice(0, 4).map((v, i) => `<span class="on-row on-gap-1" style="font-size:0.75rem"><span style="width:0.55rem;height:0.55rem;border-radius:9999px;background:${palette[i % palette.length]};display:inline-block"></span><span>${esc(labels[i] || `Ring ${i + 1}`)} (${esc(fmt(v))}${unit ? "" : "%"})</span></span>`).join("");
      el.innerHTML = `<div class="on-row on-wrap on-gap-4" style="align-items:center"><svg viewBox="0 0 128 128" width="128" height="128" role="img"${animPop(0)}>${rings}</svg><div class="on-stack on-gap-1">${legend}</div></div>`;
      return;
    }

    if (kind === "radar") {
      const n = Math.max(3, vals.length), cx = 90, cy = 80, r = 56;
      const radarColor = customColors[0] || "var(--on-accent)";
      const grid = [0.33, 0.66, 1].map((f) => {
        const pts = Array.from({ length: n }, (_, i) => polar(cx, cy, r * f, (i * 360) / n).map((c) => c.toFixed(1)).join(",")).join(" ");
        return `<polygon points="${pts}" fill="none" stroke="var(--on-border)" stroke-width="1" />`;
      }).join("");
      const coords = vals.map((v, i) => polar(cx, cy, Math.min(1, v / max) * r, (i * 360) / n));
      const dataPts = coords.map((c) => c.map((n2) => n2.toFixed(1)).join(",")).join(" ");
      const dots = coords.map(([px, py], i) => {
        const tip = `${labels[i] || `A${i + 1}`}: ${fmt(vals[i])}`;
        return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="var(--on-surface)" stroke="${radarColor}" stroke-width="2" data-tip="${esc(tip)}"><title>${esc(tip)}</title></circle>`;
      }).join("");
      const lbls = vals.map((_, i) => {
        const [lx, ly] = polar(cx, cy, r + 13, (i * 360) / n);
        return `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" font-size="9" fill="var(--on-fg-muted)">${esc(labels[i] || `A${i + 1}`)}</text>`;
      }).join("");
      el.innerHTML = `<svg viewBox="0 0 180 160" width="180" height="160" role="img" style="display:block;margin:0 auto">${grid}<polygon points="${dataPts}" fill="${radarColor}" fill-opacity="${showFill ? "0.22" : "0"}" stroke="${radarColor}" stroke-width="${strokeW || 2}"${animPop(0)} />${dots}${lbls}</svg>`;
      return;
    }

    if (kind === "funnel") {
      const rows = vals.map((v, i) => {
        const pct = Math.max(18, Math.min(100, (v / max) * 100));
        const tip = `${labels[i] || `Step ${i + 1}`}: ${fmt(v)}`;
        return `<div style="display:flex;flex-direction:column;align-items:center;gap:0.15rem"><div data-tip="${esc(tip)}" style="width:${pct.toFixed(1)}%;padding:0.35rem 0.6rem;border-radius:var(--on-radius-sm);background:${palette[i % palette.length]};color:#fff;font-size:0.75rem;display:flex;justify-content:space-between;${animRight(i)}"><span>${esc(labels[i] || `Step ${i + 1}`)}</span><strong>${esc(fmt(v))}</strong></div></div>`;
      }).join("");
      el.innerHTML = `<div class="on-stack on-gap-1">${rows}</div>`;
      return;
    }

    if (kind === "heatmap") {
      const cols = Math.max(1, parseInt(el.getAttribute("data-cols") || "7", 10) || 7);
      const gap = el.getAttribute("data-gap") || "0.25rem";
      const multiScale = customColors.length > 1;
      const singleColor = customColors[0] || "var(--on-accent)";
      const cells = vals.map((v, i) => {
        const ratio = Math.max(0, Math.min(1, v / max));
        const bg = multiScale
          ? customColors[Math.min(customColors.length - 1, Math.floor(ratio * customColors.length))]
          : singleColor;
        const op = multiScale ? 1 : Math.max(0.12, ratio);
        const st = anim ? `animation:onChartFadePop ${dur}ms ease-out ${i * 12}ms both;` : "";
        const tip = `${labels[i] || `Day ${i + 1}`}: ${fmt(v)}`;
        return `<div data-tip="${esc(tip)}" title="${esc(tip)}" style="height:1.15rem;border-radius:3px;background:${bg};opacity:${op.toFixed(2)};${st}"></div>`;
      }).join("");
      el.innerHTML = `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:${esc(gap)}">${cells}</div>`;
    }
  };

  const refresh = (root = document) => root.querySelectorAll("[data-on-chart]").forEach(renderEl);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaCharts = { render: renderEl, refresh, types: TYPES };
})();
