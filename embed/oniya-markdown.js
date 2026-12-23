/*
 * Oniya Markdown — Zero-dependency client-side Markdown renderer + syntax highlighter.
 * Usage: <div data-on-md># Hello **Oniya**</div>
 *        <textarea data-on-md data-target="#preview"></textarea>
 */
(() => {
  const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const safeUrl = (u) => (/^\s*(javascript|data|vbscript):/i.test(String(u || "")) ? "#" : String(u || "").trim());

  const ensureStyles = () => {
    if (document.getElementById("on-md-style")) return;
    const style = document.createElement("style");
    style.id = "on-md-style";
    style.textContent = `
      .on-md-out { line-height: 1.65; color: var(--on-fg); }
      .on-md-out > :first-child { margin-top: 0; }
      .on-md-out > :last-child { margin-bottom: 0; }
      .on-md-out h1, .on-md-out h2, .on-md-out h3, .on-md-out h4 { margin: 1.1em 0 0.45em; line-height: 1.25; font-weight: 700; letter-spacing: -0.02em; }
      .on-md-out h1 { font-size: 1.65rem; } .on-md-out h2 { font-size: 1.35rem; } .on-md-out h3 { font-size: 1.1rem; }
      .on-md-out p { margin: 0 0 0.75em; }
      .on-md-out ul, .on-md-out ol { margin: 0 0 0.75em; padding-left: 1.4rem; }
      .on-md-out li { margin: 0.2em 0; }
      .on-md-out blockquote { margin: 0 0 0.85em; padding: 0.45rem 0.9rem; border-left: 3px solid var(--on-accent); background: var(--on-surface-muted); color: var(--on-fg-muted); border-radius: 0 var(--on-radius-sm) var(--on-radius-sm) 0; }
      .on-md-out code { font-family: var(--on-font-mono); font-size: 0.84em; background: var(--on-surface-muted); padding: 0.12rem 0.35rem; border-radius: 4px; }
      .on-md-out pre { margin: 0; padding: 0.85rem 1rem; overflow-x: auto; font-family: var(--on-font-mono); font-size: 0.8rem; line-height: 1.55; background: transparent; }
      .on-md-out pre code { background: transparent; padding: 0; font-size: inherit; }
      .on-md-codebox { margin: 0 0 0.85em; border: 1px solid var(--on-border); border-radius: var(--on-radius-md); background: var(--on-surface-muted); overflow: hidden; }
      .on-md-codehead { display: flex; align-items: center; justify-content: space-between; padding: 0.3rem 0.7rem; border-bottom: 1px solid var(--on-border); font-size: 0.72rem; color: var(--on-fg-muted); }
      .on-md-out a { color: var(--on-accent); text-decoration: underline; }
      .on-md-out hr { border: 0; border-top: 1px solid var(--on-border); margin: 1rem 0; }
      .on-md-out img { max-width: 100%; border-radius: var(--on-radius-md); }
      .on-hl-kw { color: var(--on-brand, var(--on-accent)); font-weight: 600; }
      .on-hl-str { color: var(--on-success); }
      .on-hl-num { color: var(--on-warning); }
      .on-hl-cmt { color: var(--on-fg-muted); font-style: italic; }
    `;
    document.head.appendChild(style);
  };

  const highlight = (code, lang = "") => {
    const raw = String(code || "");
    const tokens = [];
    const stash = (cls, text) => {
      const id = tokens.length;
      tokens.push(`<span class="${cls}">${esc(text)}</span>`);
      return `\x00${id}\x00`;
    };
    let s = raw
      .replace(/(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)/g, (m) => stash("on-hl-cmt", m))
      .replace(/(`[^`]*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g, (m) => stash("on-hl-str", m));
    s = esc(s)
      .replace(/\b(const|let|var|function|return|import|from|export|default|async|await|if|else|for|while|class|new|true|false|null|undefined|def|fn|pub|struct|type|interface|package|func|go|end|do)\b/g, '<span class="on-hl-kw">$1</span>')
      .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="on-hl-num">$1</span>');
    return s.replace(/\x00(\d+)\x00/g, (_, i) => tokens[Number(i)]);
  };

  const inline = (text) => {
    let s = esc(text);
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (_, c) => {
      const idx = codes.length;
      codes.push(`<code>${c}</code>`);
      return `\x01${idx}\x01`;
    });
    s = s
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, a, u) => `<img src="${esc(safeUrl(u))}" alt="${a}" loading="lazy" />`)
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${t}</a>`)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/__([^_]+)__/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/~~([^~]+)~~/g, "<del>$1</del>");
    return s.replace(/\x01(\d+)\x01/g, (_, i) => codes[Number(i)]);
  };

  const parse = (md, opts = {}) => {
    const useHl = opts.highlight !== false;
    const useCopy = opts.copy !== false;
    const lines = String(md || "").replace(/\r\n?/g, "\n").split("\n");
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      // Fenced code block
      const fence = line.match(/^```([\w-]*)\s*$/);
      if (fence) {
        const lang = fence[1] || "text";
        const buf = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        const rawCode = buf.join("\n");
        const body = useHl ? highlight(rawCode, lang) : esc(rawCode);
        const copyBtn = useCopy ? `<button class="on-btn" data-size="sm" type="button" data-on-md-copy>Copy</button>` : "";
        out.push(`<div class="on-md-codebox"><div class="on-md-codehead"><span>${esc(lang)}</span>${copyBtn}</div><pre><code>${body}</code></pre></div>`);
        continue;
      }

      // Headings
      const h = line.match(/^(#{1,6})\s+(.+)$/);
      if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }

      // HR
      if (/^(---|\*\*\*|___)\s*$/.test(line)) { out.push("<hr />"); i++; continue; }

      // Blockquote
      if (/^>\s?/.test(line)) {
        const q = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, "")); i++; }
        out.push(`<blockquote>${inline(q.join(" "))}</blockquote>`);
        continue;
      }

      // Table
      if (line.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
        const splitRow = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
        const headers = splitRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes("|") && lines[i].trim()) { rows.push(splitRow(lines[i])); i++; }
        const thead = `<thead><tr>${headers.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead>`;
        const tbody = `<tbody>${rows.map((r) => `<tr>${headers.map((_, ci) => `<td>${inline(r[ci] || "")}</td>`).join("")}</tr>`).join("")}</tbody>`;
        out.push(`<div class="on-table-wrap"><table class="on-table">${thead}${tbody}</table></div>`);
        continue;
      }

      // Lists (ul / ol / task)
      if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
        const isOl = /^\s*\d+\./.test(line);
        const tag = isOl ? "ol" : "ul";
        const items = [];
        while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
          let item = lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, "");
          const task = item.match(/^\[( |x|X)\]\s+(.*)$/);
          if (task) {
            const chk = task[1].toLowerCase() === "x" ? " checked" : "";
            item = `<label class="on-row on-gap-2" style="align-items:center"><input type="checkbox" disabled${chk} /><span>${inline(task[2])}</span></label>`;
          } else {
            item = inline(item);
          }
          items.push(`<li>${item}</li>`);
          i++;
        }
        out.push(`<${tag}>${items.join("")}</${tag}>`);
        continue;
      }

      // Paragraph
      const p = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,6}\s|>\s?|---|\*\*\*|\s*[-*+]\s|\s*\d+\.\s)/.test(lines[i])) {
        p.push(lines[i].trim());
        i++;
      }
      out.push(`<p>${inline(p.join(" "))}</p>`);
    }
    return out.join("\n");
  };

  if (!window.__onMdCopyBound) {
    window.__onMdCopyBound = true;
    document.addEventListener("click", (e) => {
      const btn = e.target?.closest?.("[data-on-md-copy]");
      if (!btn) return;
      const code = btn.closest(".on-md-codebox")?.querySelector("pre code");
      if (!code) return;
      navigator.clipboard?.writeText(code.textContent);
      window.Oniya?.toast("Copied code", { variant: "success" });
    });
  }

  const render = (el, mdText) => {
    if (!el) return;
    ensureStyles();
    const opts = {
      highlight: el.getAttribute("data-highlight") !== "false",
      copy: el.getAttribute("data-copy") !== "false"
    };
    if (el.tagName === "TEXTAREA") {
      const targetSel = el.getAttribute("data-target");
      const target = targetSel ? document.querySelector(targetSel) : null;
      if (target) {
        target.classList.add("on-md-out");
        target.innerHTML = parse(mdText ?? el.value, opts);
      }
      return;
    }
    const raw = mdText ?? el.textContent;
    if (el.tagName === "SCRIPT") {
      let host = el.nextElementSibling;
      if (!host || !host.classList.contains("on-md-out")) {
        host = document.createElement("div");
        host.className = "on-md-out";
        el.parentNode.insertBefore(host, el.nextSibling);
      }
      host.innerHTML = parse(raw, opts);
      return;
    }
    el.classList.add("on-md-out");
    el.innerHTML = parse(raw, opts);
  };

  const refresh = (root = document) => {
    root.querySelectorAll("[data-on-md]").forEach((el) => {
      if (el.tagName === "TEXTAREA" && !el.dataset.onMdBound) {
        el.dataset.onMdBound = "1";
        el.addEventListener("input", () => render(el));
      }
      render(el);
    });
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaMarkdown = { render, parse, highlight, refresh };
})();
