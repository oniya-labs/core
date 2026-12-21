/*
 * Oniya Bind v0.5.0 — Zero-dependency opt-in micro reactivity & directives.
 * Supports:
 *   State & lifecycle: data-on-scope, data-on-let, data-on-init, data-on-persist, data-on-watch, data-on-fetch
 *   DOM & binding:     {{ expr }}, data-on-text, data-on-model, data-on-class, data-on-style, data-on-bind:<attr>
 *   Control flow:      data-on-show, data-on-hide, data-on-if, data-on-else-if, data-on-else, template[data-on-for]
 *   Events & magics:   data-on-click/submit/change/input/keydown/keyup, data-on-ev="evt.mod:stmt",
 *                      data-on-ref, $el, $refs, $dispatch, $toast, $fetch
 */
(() => {
  const scopes = new WeakMap();
  const BOOL_ATTRS = new Set(["disabled", "checked", "readonly", "hidden", "required", "open", "selected"]);

  const evalExpr = (expr, state, ctx = {}) => {
    try {
      return new Function(
        "$state", "$event", "$el", "$refs", "$dispatch", "$toast", "$fetch",
        `with($state){ return (${expr}); }`
      )(state, ctx.$event, ctx.$el, ctx.$refs, ctx.$dispatch, ctx.$toast, ctx.$fetch);
    } catch {
      return undefined;
    }
  };

  const runStmt = (stmt, state, ctx = {}) => {
    try {
      return new Function(
        "$state", "$event", "$el", "$refs", "$dispatch", "$toast", "$fetch",
        `with($state){ ${stmt}; }`
      )(state, ctx.$event, ctx.$el, ctx.$refs, ctx.$dispatch, ctx.$toast, ctx.$fetch);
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

  const splitPairs = (raw) =>
    (raw || "").split(";").map((s) => s.trim()).filter(Boolean);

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

  function applyBindAttr(el, attr, val) {
    if (BOOL_ATTRS.has(attr)) {
      if (val) el.setAttribute(attr, "");
      else el.removeAttribute(attr);
      if (attr in el) el[attr] = Boolean(val);
    } else if (val == null || val === false) {
      el.removeAttribute(attr);
    } else {
      el.setAttribute(attr, String(val));
    }
  }

  function mount(root, initial) {
    if (scopes.has(root)) return scopes.get(root);
    let scheduled = false;

    // Persist: restore from localStorage if data-on-persist="key"
    const persistKey = root.getAttribute("data-on-persist");
    if (persistKey) {
      try {
        const saved = localStorage.getItem(persistKey);
        if (saved) Object.assign(initial, JSON.parse(saved));
      } catch {
        // ignore storage/parse errors
      }
    }

    const refs = {};
    root.querySelectorAll("[data-on-ref]").forEach((el) => {
      refs[el.getAttribute("data-on-ref")] = el;
    });

    const magics = (el, event) => ({
      $event: event,
      $el: el || root,
      $refs: refs,
      $dispatch: (name, detail) =>
        (el || root).dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true })),
      $toast: (msg, opt) => window.Oniya && window.Oniya.toast && window.Oniya.toast(msg, opt),
      $fetch: async (url, opt) => {
        const res = await fetch(url, opt);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const ct = res.headers.get("content-type") || "";
        return ct.includes("json") ? res.json() : res.text();
      },
    });

    const textBindings = collectMustache(root);

    // data-on-if / data-on-else-if / data-on-else sibling chains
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

    // Collect watch rules: data-on-watch="key:stmt; key2:stmt2"
    const watchers = [];
    root.querySelectorAll("[data-on-watch]").forEach((el) => {
      splitPairs(el.getAttribute("data-on-watch")).forEach((pair) => {
        const idx = pair.indexOf(":");
        if (idx === -1) return;
        const key = pair.slice(0, idx).trim();
        const stmt = pair.slice(idx + 1).trim();
        watchers.push({ key, stmt, el, prev: getPath(initial, key) });
      });
    });
    if (root.hasAttribute("data-on-watch")) {
      splitPairs(root.getAttribute("data-on-watch")).forEach((pair) => {
        const idx = pair.indexOf(":");
        if (idx === -1) return;
        const key = pair.slice(0, idx).trim();
        const stmt = pair.slice(idx + 1).trim();
        watchers.push({ key, stmt, el: root, prev: getPath(initial, key) });
      });
    }

    const persistSave = () => {
      if (!persistKey) return;
      try {
        localStorage.setItem(persistKey, JSON.stringify(initial));
      } catch {
        // ignore storage errors
      }
    };

    const bindElAttrs = (el, scopeObj) => {
      for (const attr of [...el.attributes]) {
        if (!attr.name.startsWith("data-on-bind:")) continue;
        const target = attr.name.slice("data-on-bind:".length);
        applyBindAttr(el, target, evalExpr(attr.value, scopeObj, magics(el)));
      }
    };

    const applyDirectivesToEl = (el, scopeObj) => {
      if (el.hasAttribute("data-on-text")) {
        const v = evalExpr(el.getAttribute("data-on-text"), scopeObj, magics(el));
        el.textContent = v == null ? "" : String(v);
      }
      if (el.hasAttribute("data-on-class")) {
        splitPairs(el.getAttribute("data-on-class")).forEach((pair) => {
          const idx = pair.indexOf(":");
          if (idx === -1) return;
          const cls = pair.slice(0, idx).trim();
          const ex = pair.slice(idx + 1).trim();
          el.classList.toggle(cls, Boolean(evalExpr(ex, scopeObj, magics(el))));
        });
      }
      if (el.hasAttribute("data-on-style")) {
        splitPairs(el.getAttribute("data-on-style")).forEach((pair) => {
          const idx = pair.indexOf(":");
          if (idx === -1) return;
          const prop = pair.slice(0, idx).trim();
          const ex = pair.slice(idx + 1).trim();
          const val = evalExpr(ex, scopeObj, magics(el));
          if (val == null || val === false) el.style.removeProperty(prop);
          else el.style.setProperty(prop, String(val));
        });
      }
      bindElAttrs(el, scopeObj);
    };

    const render = () => {
      scheduled = false;

      // 1. Recompute data-on-let derived variables directly on initial (no Proxy loop)
      for (const el of letEls) {
        splitPairs(el.getAttribute("data-on-let")).forEach((part) => {
          const m = part.match(/^([a-zA-Z_$][\w$]*)\s*=\s*([\s\S]+)$/);
          if (!m) return;
          initial[m[1]] = evalExpr(m[2], initial, magics(el));
        });
      }

      // 2. {{ expr }} text interpolation
      for (const b of textBindings) {
        b.node.nodeValue = b.tpl.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, ex) => {
          const v = evalExpr(ex, state, magics(b.node.parentElement));
          return v == null ? "" : String(v);
        });
      }

      // 3. data-on-if / data-on-else-if / data-on-else chains
      for (const chain of ifChains) {
        let matched = false;
        for (const item of chain) {
          const show = !matched && (item.isElse || Boolean(evalExpr(item.expr, state, magics(item.el))));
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

      // 4. data-on-show / data-on-hide
      root.querySelectorAll("[data-on-show]").forEach((el) => {
        el.hidden = !evalExpr(el.getAttribute("data-on-show"), state, magics(el));
      });
      root.querySelectorAll("[data-on-hide]").forEach((el) => {
        el.hidden = Boolean(evalExpr(el.getAttribute("data-on-hide"), state, magics(el)));
      });

      // 5. data-on-text, data-on-class, data-on-style, data-on-bind:*
      root.querySelectorAll("[data-on-text],[data-on-class],[data-on-style]").forEach((el) => {
        applyDirectivesToEl(el, state);
      });
      root.querySelectorAll("*").forEach((el) => {
        if (el.attributes.length && [...el.attributes].some((a) => a.name.startsWith("data-on-bind:"))) {
          bindElAttrs(el, state);
        }
      });

      // 6. data-on-model sync (state -> DOM)
      root.querySelectorAll("[data-on-model]").forEach((el) => {
        const val = getPath(state, el.getAttribute("data-on-model"));
        if (el.type === "checkbox") el.checked = Boolean(val);
        else if (document.activeElement !== el || el.tagName === "SELECT") {
          el.value = val == null ? "" : String(val);
        }
      });

      // 7. template[data-on-for="item in list"] with interactive directives + {{ expr }}
      for (const f of forAnchors) {
        f.rendered.forEach((n) => n.remove());
        f.rendered = [];
        const list = evalExpr(f.expr, state, magics(f.tpl));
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
                const v = evalExpr(ex, local, magics(tn.parentElement));
                return v == null ? "" : String(v);
              });
            }
          }
          frag.querySelectorAll("*").forEach((el) => {
            applyDirectivesToEl(el, local);
            if (el.hasAttribute("data-on-click")) {
              el.addEventListener("click", (e) => {
                e.stopPropagation();
                runStmt(el.getAttribute("data-on-click"), local, magics(el, e));
                // Copy mutated base state keys back to Proxy
                Object.keys(initial).forEach((k) => {
                  if (local[k] !== initial[k]) state[k] = local[k];
                });
                schedule();
              });
            }
          });
          const nodes = [...frag.childNodes];
          ref.after(frag);
          ref = nodes[nodes.length - 1] || ref;
          f.rendered.push(...nodes);
        });
      }

      // 8. Watchers
      for (const w of watchers) {
        const next = getPath(initial, w.key);
        if (next !== w.prev) {
          w.prev = next;
          runStmt(w.stmt, state, magics(w.el));
        }
      }

      persistSave();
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

    // Shorthand event bindings
    const simpleEvents = ["click", "submit", "change", "input", "keydown", "keyup"];
    for (const evtName of simpleEvents) {
      root.addEventListener(evtName, (e) => {
        const el = e.target && e.target.closest ? e.target.closest(`[data-on-${evtName}]`) : null;
        if (!el || !root.contains(el)) return;
        if (evtName === "submit") e.preventDefault();
        runStmt(el.getAttribute(`data-on-${evtName}`), state, magics(el, e));
        schedule();
      });
    }

    // Generic data-on-ev="submit.prevent:save(); keydown.enter:add()"
    root.querySelectorAll("[data-on-ev]").forEach((el) => {
      splitPairs(el.getAttribute("data-on-ev")).forEach((pair) => {
        const idx = pair.indexOf(":");
        if (idx === -1) return;
        const spec = pair.slice(0, idx).trim().split(".");
        const evtName = spec[0];
        const mods = new Set(spec.slice(1));
        const stmt = pair.slice(idx + 1).trim();
        const opts = mods.has("once") ? { once: true } : undefined;
        el.addEventListener(evtName, (e) => {
          if (mods.has("enter") && e.key !== "Enter") return;
          if (mods.has("escape") && e.key !== "Escape") return;
          if (mods.has("prevent")) e.preventDefault();
          if (mods.has("stop")) e.stopPropagation();
          runStmt(stmt, state, magics(el, e));
          schedule();
        }, opts);
      });
    });

    // data-on-fetch="/api/url" auto-loader
    if (root.hasAttribute("data-on-fetch")) {
      const url = root.getAttribute("data-on-fetch");
      const target = root.getAttribute("data-on-fetch-target") || "data";
      state.loading = true;
      state.error = "";
      magics(root)
        .$fetch(url)
        .then((res) => {
          state[target] = res;
        })
        .catch((err) => {
          state.error = String(err.message || err);
        })
        .finally(() => {
          state.loading = false;
          schedule();
        });
    }

    // data-on-init lifecycle
    if (root.hasAttribute("data-on-init")) {
      runStmt(root.getAttribute("data-on-init"), state, magics(root));
    }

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
