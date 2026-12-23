/*
 * Oniya Editor — Zero-dependency WYSIWYG Rich Text & Markdown Editor.
 * Usage: <div data-on-editor data-placeholder="Write something..." data-height="240"></div>
 *        <textarea name="body" data-on-editor></textarea>
 */
(() => {
  const ensureStyles = () => {
    if (document.getElementById("on-editor-style")) return;
    const style = document.createElement("style");
    style.id = "on-editor-style";
    style.textContent = `
      .on-ed {
        border: 1px solid var(--on-border);
        border-radius: var(--on-radius-md);
        background: var(--on-ed-bg, var(--on-surface));
        color: var(--on-ed-fg, var(--on-fg));
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      .on-ed:focus-within {
        border-color: var(--on-ed-accent, var(--on-accent));
        box-shadow: 0 0 0 3px color-mix(in oklch, var(--on-ed-accent, var(--on-accent)) 16%, transparent);
      }
      .on-ed-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.2rem;
        padding: 0.4rem 0.55rem;
        border-bottom: 1px solid var(--on-border);
        background: var(--on-surface-muted);
      }
      .on-ed-sep { width: 1px; height: 1.15rem; background: var(--on-border); margin: 0 0.2rem; }
      .on-ed-btn {
        border: 1px solid transparent;
        background: transparent;
        color: var(--on-fg-muted);
        border-radius: var(--on-radius-sm);
        padding: 0.22rem 0.45rem;
        font-size: 0.78rem;
        font-weight: 600;
        cursor: pointer;
        line-height: 1.2;
      }
      .on-ed-btn:hover { background: var(--on-surface); color: var(--on-fg); border-color: var(--on-border); }
      .on-ed-btn[data-active="true"] { background: var(--on-ed-accent, var(--on-accent)); color: var(--on-accent-fg, #fff); }
      .on-ed-sel {
        border: 1px solid var(--on-border);
        background: var(--on-surface);
        color: var(--on-fg);
        border-radius: var(--on-radius-sm);
        padding: 0.18rem 0.35rem;
        font-size: 0.76rem;
      }
      .on-ed-body {
        padding: 0.85rem 1rem;
        outline: none;
        overflow-y: auto;
        line-height: 1.6;
        font-size: 0.92rem;
      }
      .on-ed-body:empty::before {
        content: attr(data-placeholder);
        color: var(--on-fg-muted);
        pointer-events: none;
      }
      .on-ed-body h1, .on-ed-body h2, .on-ed-body h3 { margin: 0.6em 0 0.3em; line-height: 1.25; }
      .on-ed-body p { margin: 0 0 0.6em; }
      .on-ed-body blockquote { margin: 0.6em 0; padding: 0.35rem 0.85rem; border-left: 3px solid var(--on-ed-accent, var(--on-accent)); color: var(--on-fg-muted); background: var(--on-surface-muted); border-radius: 0 var(--on-radius-sm) var(--on-radius-sm) 0; }
      .on-ed-body pre, .on-ed-body code { font-family: var(--on-font-mono); background: var(--on-surface-muted); border-radius: 4px; padding: 0.12rem 0.3rem; font-size: 0.84em; }
      .on-ed-body pre { padding: 0.65rem 0.85rem; overflow-x: auto; }
      .on-ed-body ul, .on-ed-body ol { padding-left: 1.4rem; margin: 0.4em 0; }
      .on-ed-body a { color: var(--on-ed-accent, var(--on-accent)); text-decoration: underline; }
      .on-ed-body table { width: 100%; border-collapse: collapse; margin: 0.6em 0; font-size: 0.85em; }
      .on-ed-body td, .on-ed-body th { border: 1px solid var(--on-border); padding: 0.35rem 0.55rem; }
      .on-ed-src {
        width: 100%; border: 0; outline: none; resize: vertical;
        padding: 0.85rem 1rem; font-family: var(--on-font-mono); font-size: 0.8rem;
        background: var(--on-ed-bg, var(--on-surface)); color: var(--on-ed-fg, var(--on-fg));
      }
      .on-ed-foot {
        display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
        padding: 0.35rem 0.75rem; border-top: 1px solid var(--on-border);
        background: var(--on-surface-muted); font-size: 0.72rem; color: var(--on-fg-muted);
      }
    `;
    document.head.appendChild(style);
  };

  const toMarkdown = (html) => {
    const tmp = document.createElement("div");
    tmp.innerHTML = html || "";
    const walk = (node) => {
      if (node.nodeType === 3) return node.textContent;
      if (node.nodeType !== 1) return "";
      const tag = node.tagName.toLowerCase();
      const inner = Array.from(node.childNodes).map(walk).join("");
      switch (tag) {
        case "h1": return `# ${inner.trim()}\n\n`;
        case "h2": return `## ${inner.trim()}\n\n`;
        case "h3": return `### ${inner.trim()}\n\n`;
        case "p": return `${inner.trim()}\n\n`;
        case "br": return "\n";
        case "hr": return "---\n\n";
        case "strong": case "b": return `**${inner}**`;
        case "em": case "i": return `*${inner}*`;
        case "del": case "s": case "strike": return `~~${inner}~~`;
        case "code": return node.parentElement?.tagName.toLowerCase() === "pre" ? inner : `\`${inner}\``;
        case "pre": return `\`\`\`\n${inner.trim()}\n\`\`\`\n\n`;
        case "blockquote": return `${inner.trim().split("\n").map((l) => `> ${l}`).join("\n")}\n\n`;
        case "ul": return `${Array.from(node.children).map((li) => `- ${walk(li).trim()}`).join("\n")}\n\n`;
        case "ol": return `${Array.from(node.children).map((li, idx) => `${idx + 1}. ${walk(li).trim()}`).join("\n")}\n\n`;
        case "a": return `[${inner}](${node.getAttribute("href") || "#"})`;
        default: return inner;
      }
    };
    return Array.from(tmp.childNodes).map(walk).join("").replace(/\n{3,}/g, "\n\n").trim();
  };

  const initEditor = (target) => {
    if (!target || target.dataset.onEditorReady) return;
    target.dataset.onEditorReady = "1";
    ensureStyles();

    const isTextarea = target.tagName.toLowerCase() === "textarea";
    const initialHTML = isTextarea ? target.value : target.innerHTML.trim();
    const placeholder = target.getAttribute("data-placeholder") || "Start writing...";
    const minH = Math.max(120, parseInt(target.getAttribute("data-height") || "220", 10) || 220);
    const minimal = target.getAttribute("data-toolbar") === "minimal";
    const readonly = target.getAttribute("data-readonly") === "true";

    const root = document.createElement("div");
    root.className = "on-ed";
    if (target.getAttribute("data-bg")) root.style.setProperty("--on-ed-bg", target.getAttribute("data-bg"));
    if (target.getAttribute("data-color")) root.style.setProperty("--on-ed-fg", target.getAttribute("data-color"));
    if (target.getAttribute("data-accent")) root.style.setProperty("--on-ed-accent", target.getAttribute("data-accent"));

    let hiddenField = null;
    if (isTextarea) {
      target.style.display = "none";
      target.parentNode.insertBefore(root, target.nextSibling);
      hiddenField = target;
    } else {
      target.innerHTML = "";
      target.appendChild(root);
      const name = target.getAttribute("data-name");
      if (name) {
        hiddenField = document.createElement("textarea");
        hiddenField.name = name;
        hiddenField.hidden = true;
        root.appendChild(hiddenField);
      }
    }

    const bar = document.createElement("div");
    bar.className = "on-ed-bar";
    const body = document.createElement("div");
    body.className = "on-ed-body";
    body.contentEditable = readonly ? "false" : "true";
    body.setAttribute("data-placeholder", placeholder);
    body.style.minHeight = `${minH}px`;
    body.innerHTML = initialHTML || "";

    const src = document.createElement("textarea");
    src.className = "on-ed-src";
    src.style.minHeight = `${minH}px`;
    src.hidden = true;

    const foot = document.createElement("div");
    foot.className = "on-ed-foot";
    const statsEl = document.createElement("span");
    const modeWrap = document.createElement("div");
    modeWrap.style.display = "inline-flex";
    modeWrap.style.gap = "0.25rem";

    let sourceMode = false;
    const exec = (cmd, val = null) => {
      if (sourceMode || readonly) return;
      body.focus();
      document.execCommand(cmd, false, val);
      sync();
    };

    const mkBtn = (label, title, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "on-ed-btn";
      b.textContent = label;
      b.title = title;
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", fn);
      return b;
    };
    const mkSep = () => { const s = document.createElement("span"); s.className = "on-ed-sep"; return s; };

    if (!readonly) {
      if (!minimal) {
        const blockSel = document.createElement("select");
        blockSel.className = "on-ed-sel";
        blockSel.setAttribute("aria-label", "Block format");
        [["p", "Paragraph"], ["h1", "Heading 1"], ["h2", "Heading 2"], ["h3", "Heading 3"], ["blockquote", "Quote"], ["pre", "Code Block"]].forEach(([v, t]) => {
          const o = document.createElement("option");
          o.value = v; o.textContent = t;
          blockSel.appendChild(o);
        });
        blockSel.addEventListener("change", () => exec("formatBlock", blockSel.value));
        bar.appendChild(blockSel);
        bar.appendChild(mkSep());
      }

      bar.append(
        mkBtn("B", "Bold (Ctrl+B)", () => exec("bold")),
        mkBtn("I", "Italic (Ctrl+I)", () => exec("italic")),
        mkBtn("U", "Underline (Ctrl+U)", () => exec("underline"))
      );
      if (!minimal) {
        bar.append(
          mkBtn("S", "Strikethrough", () => exec("strikeThrough")),
          mkBtn("</>", "Inline Code", () => {
            const sel = window.getSelection()?.toString();
            if (sel) exec("insertHTML", `<code>${sel.replace(/</g, "&lt;")}</code>`);
          })
        );
      }
      bar.appendChild(mkSep());
      bar.append(
        mkBtn("• List", "Bullet List", () => exec("insertUnorderedList")),
        mkBtn("1. List", "Numbered List", () => exec("insertOrderedList"))
      );
      if (!minimal) {
        bar.append(
          mkBtn("Link", "Insert Link", () => {
            const url = prompt("Enter URL:", "https://");
            if (url) exec("createLink", url);
          }),
          mkBtn("Table", "Insert 3x3 Table", () => {
            exec("insertHTML", "<table><thead><tr><th>Col 1</th><th>Col 2</th><th>Col 3</th></tr></thead><tbody><tr><td>Cell</td><td>Cell</td><td>Cell</td></tr><tr><td>Cell</td><td>Cell</td><td>Cell</td></tr></tbody></table>");
          }),
          mkBtn("HR", "Horizontal Rule", () => exec("insertHorizontalRule")),
          mkSep(),
          mkBtn("Undo", "Undo", () => exec("undo")),
          mkBtn("Redo", "Redo", () => exec("redo")),
          mkBtn("Clear", "Clear Formatting", () => exec("removeFormat"))
        );
      }
      root.appendChild(bar);
    }

    const srcBtn = mkBtn("HTML", "Toggle HTML Source", () => {
      sourceMode = !sourceMode;
      srcBtn.setAttribute("data-active", sourceMode ? "true" : "false");
      if (sourceMode) {
        src.value = body.innerHTML;
        body.hidden = true;
        src.hidden = false;
      } else {
        body.innerHTML = src.value;
        src.hidden = true;
        body.hidden = false;
        sync();
      }
    });
    const copyMdBtn = mkBtn("Copy MD", "Copy as Markdown", () => {
      navigator.clipboard?.writeText(toMarkdown(body.innerHTML));
      window.Oniya?.toast("Copied Markdown", { variant: "success" });
    });
    modeWrap.append(srcBtn, copyMdBtn);
    foot.append(statsEl, modeWrap);
    root.append(body, src, foot);

    function sync() {
      const html = sourceMode ? src.value : body.innerHTML;
      if (sourceMode) body.innerHTML = html;
      if (hiddenField) hiddenField.value = html;
      const text = (body.textContent || "").trim();
      const words = text ? text.split(/\s+/).length : 0;
      const chars = text.length;
      statsEl.textContent = `${words} words · ${chars} chars`;
      target.dispatchEvent(new CustomEvent("on:editor:change", { detail: { html, text, markdown: toMarkdown(html), words, chars } }));
    }

    body.addEventListener("input", sync);
    src.addEventListener("input", sync);
    target._onEditor = {
      getHTML: () => body.innerHTML,
      setHTML: (h) => { body.innerHTML = h || ""; src.value = h || ""; sync(); },
      getMarkdown: () => toMarkdown(body.innerHTML),
      getText: () => (body.textContent || "").trim()
    };
    sync();
  };

  const refresh = (root = document) => root.querySelectorAll("[data-on-editor]").forEach(initEditor);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaEditor = {
    init: initEditor,
    refresh,
    getHTML: (el) => el?._onEditor?.getHTML() || "",
    setHTML: (el, h) => el?._onEditor?.setHTML(h),
    getMarkdown: (el) => el?._onEditor?.getMarkdown() || "",
    getText: (el) => el?._onEditor?.getText() || ""
  };
})();
