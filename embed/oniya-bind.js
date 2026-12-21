/*
 * Oniya Bind v0.4.5 — Zero-dependency opt-in micro reactivity & directives.
 * Supports data-on-scope, data-on-let, data-on-show, data-on-hide, data-on-if,
 * data-on-else-if, data-on-else, data-on-text, data-on-model, data-on-class,
 * data-on-click, data-on-for, and {{ expr }} interpolation.
 */
(() => {
  const scopes = new WeakMap();

  const evalExpr = (expr, state, event) => {
    try {
      return new Function("$state", "$event", `with($state){ return (${expr}); }`)(state, event);
    } catch {
      return undefined;
    }
  };

  const runStmt = (stmt, state, event) => {
    try {
      new Function("$state", "$event", `with($state){ ${stmt}; }`)(state, event);
    } catch (err) {
      console.warn("[OniyaBind]", stmt, err);
    }
  };

  const getPath = (obj, path) => path.split(".").reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
  const setPath = (obj, path, val) => {
    const keys = path.split(".");
    const last = keys.pop();
    const target = keys.reduce((acc, k) => (acc[k] = acc[k] ?? {}), obj);
    target[last] = val;
  };

  function collectMustache(root) {
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.parentElement && n.parentElement.closest("script,style,code,pre")) continue;
      if (n.nodeValue && n.nodeValue.includes("{{") && n.nodeValue.includes("}}")) {
        nodes.push({ node: n, tpl: n.nodeValue });
      }
    }
    return nodes;
  }

  function mount(root, initial) {
    if (scopes.has(root)) return scopes.get(root);
    let scheduled = false;
    const textBindings = collectMustache(root);
    const ifChains = [];
    const seenBranch = new WeakSet();
    root.querySelectorAll("[data-on-if]").forEach((el) => {
      if (seenBranch.has(el)) return;
      const chain = [];
      let cur = el;
      while (cur) {
        const isIf = cur === el;
        const isElseIf = !isIf && cur.hasAttribute("data-on-else-if");
        const isElse = !isIf && cur.hasAttribute("data-on-else");
        if (!isIf && !isElseIf && !isElse) break;
        const anchor = document.createComment(isIf ? "on-if" : isElseIf ? "on-else-if" : "on-else");
        cur.parentNode.insertBefore(anchor, cur);
        const expr = isIf
          ? cur.getAttribute("data-on-if")
          : isElseIf
            ? cur.getAttribute("data-on-else-if")
            : null;
        chain.push({ anchor, el: cur, expr, isElse, mounted: true });
        seenBranch.add(cur);
        if (isElse) break;
        cur = cur.nextElementSibling;
      }
      ifChains.push(chain);
    });

    const letEls = [...root.querySelectorAll("[data-on-let]")];

    const forAnchors = [];
    root.querySelectorAll("template[data-on-for]").forEach((tpl) => {
      const spec = tpl.getAttribute("data-on-for").trim();
      const m = spec.match(/^([a-zA-Z_$][\w$]*)\s+in\s+(.+)$/);
      if (!m) return;
      forAnchors.push({ tpl, varName: m[1], expr: m[2], rendered: [] });
    });

    const render = () => {
      scheduled = false;

      // data-on-let="a = expr; b = expr2" (derived variables assigned cleanly to scope state)
      for (const el of letEls) {
        const raw = el.getAttribute("data-on-let") || "";
        raw.split(";").forEach((part) => {
          const m = part.trim().match(/^([a-zA-Z_$][\w$]*)\s*=\s*([\s\S]+)$/);
          if (!m) return;
          initial[m[1]] = evalExpr(m[2], initial);
        });
      }

      // {{ expr }} text interpolation
      for (const b of textBindings) {
        b.node.nodeValue = b.tpl.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, ex) => {
          const v = evalExpr(ex, state);
          return v == null ? "" : String(v);
        });
      }

      // data-on-if / data-on-else-if / data-on-else chains
      for (const chain of ifChains) {
        let matched = false;
        for (const item of chain) {
          const show = !matched && (item.isElse || Boolean(evalExpr(item.expr, state)));
          if (show) matched = true;
          if (show && !item.mounted) {
            item.anchor.parentNode.insertBefore(item.el, item.anchor.nextSibling);
            item.mounted = true;
          } else if (!show && item.mounted) {
            item.el.remove();
            item.mounted = false;
          }
        }
      }

      // data-on-show / data-on-hide
      root.querySelectorAll("[data-on-show]").forEach((el) => {
        el.hidden = !evalExpr(el.getAttribute("data-on-show"), state);
      });
      root.querySelectorAll("[data-on-hide]").forEach((el) => {
        el.hidden = Boolean(evalExpr(el.getAttribute("data-on-hide"), state));
      });

      // data-on-text
      root.querySelectorAll("[data-on-text]").forEach((el) => {
        const v = evalExpr(el.getAttribute("data-on-text"), state);
        el.textContent = v == null ? "" : String(v);
      });

      // data-on-class="cls:expr;cls2:expr2"
      root.querySelectorAll("[data-on-class]").forEach((el) => {
        el.getAttribute("data-on-class")
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((pair) => {
            const idx = pair.indexOf(":");
            if (idx === -1) return;
            const cls = pair.slice(0, idx).trim();
            const ex = pair.slice(idx + 1).trim();
            el.classList.toggle(cls, Boolean(evalExpr(ex, state)));
          });
      });

      // data-on-model sync (state -> DOM)
      root.querySelectorAll("[data-on-model]").forEach((el) => {
        const val = getPath(state, el.getAttribute("data-on-model"));
        if (el.type === "checkbox") el.checked = Boolean(val);
        else if (document.activeElement !== el || el.tagName === "SELECT") {
          el.value = val == null ? "" : String(val);
        }
      });

      // template[data-on-for="item in list"]
      for (const f of forAnchors) {
        f.rendered.forEach((n) => n.remove());
        f.rendered = [];
        const list = evalExpr(f.expr, state);
        if (!Array.isArray(list)) continue;
        let ref = f.tpl;
        list.forEach((item, index) => {
          const frag = f.tpl.content.cloneNode(true);
          const local = { ...initial, [f.varName]: item, $index: index };
          const tw = document.createTreeWalker(frag, NodeFilter.SHOW_TEXT);
          let tn;
          while ((tn = tw.nextNode())) {
            if (tn.nodeValue && tn.nodeValue.includes("{{")) {
              tn.nodeValue = tn.nodeValue.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, ex) => {
                const v = evalExpr(ex, local);
                return v == null ? "" : String(v);
              });
            }
          }
          const nodes = [...frag.childNodes];
          ref.after(frag);
          ref = nodes[nodes.length - 1] || ref;
          f.rendered.push(...nodes);
        });
      }
    };

    const schedule = () => {
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(render);
      }
    };

    const state = new Proxy(initial, {
      set(target, prop, value) {
        if (target[prop] === value) return true;
        target[prop] = value;
        schedule();
        return true;
      },
    });

    // Two-way binding listeners
    root.querySelectorAll("[data-on-model]").forEach((el) => {
      const path = el.getAttribute("data-on-model");
      const evt = el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(evt, () => {
        const val = el.type === "checkbox" ? el.checked : el.value;
        setPath(state, path, val);
        schedule();
      });
    });

    // Event bindings (delegated within root)
    root.addEventListener("click", (e) => {
      const el = e.target.closest("[data-on-click]");
      if (!el || !root.contains(el)) return;
      runStmt(el.getAttribute("data-on-click"), state, e);
      schedule();
    });

    scopes.set(root, state);
    render();
    return state;
  }

  function init(container = document) {
    container.querySelectorAll("[data-on-scope]").forEach((el) => {
      if (scopes.has(el)) return;
      const raw = (el.getAttribute("data-on-scope") || "{}").trim();
      let initial = {};
      try {
        initial = new Function(`return (${raw || "{}"});`)();
      } catch (err) {
        console.warn("[OniyaBind] invalid data-on-scope:", raw, err);
      }
      mount(el, initial);
    });
  }

  window.OniyaBind = { init, mount, get: (el) => scopes.get(el) };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }
})();
