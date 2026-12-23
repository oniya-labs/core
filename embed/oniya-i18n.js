/*
 * Oniya i18n v0.7.5 — Zero-dependency declarative localization plugin.
 * Attributes: data-on-i18n="key", data-on-i18n-attr="placeholder:key", data-on-i18n-params='{"n":3}', data-on-locale="km"
 */
(() => {
  const KEY = "on-locale";
  const RTL = new Set(["ar", "he", "fa", "ur"]);
  const dicts = Object.create(null);
  let locale = "en";

  const lookup = (obj, path) => {
    if (!obj) return undefined;
    if (path in obj) return obj[path];
    return String(path).split(".").reduce((cur, k) => (cur && typeof cur === "object" ? cur[k] : undefined), obj);
  };

  const t = (key, params = {}) => {
    let str = lookup(dicts[locale], key) ?? lookup(dicts.en, key) ?? key;
    if (typeof str !== "string") return String(str);
    return str.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : ""));
  };

  const apply = (root = document) => {
    document.documentElement.lang = locale;
    document.documentElement.dir = RTL.has(locale.split("-")[0]) ? "rtl" : "ltr";
    root.querySelectorAll("[data-on-i18n]").forEach((el) => {
      let params = {};
      try { if (el.dataset.onI18nParams) params = JSON.parse(el.dataset.onI18nParams); } catch {}
      el.textContent = t(el.dataset.onI18n, params);
    });
    root.querySelectorAll("[data-on-i18n-attr]").forEach((el) => {
      for (const pair of el.dataset.onI18nAttr.split(",")) {
        const [attr, key] = pair.split(":").map((s) => s.trim());
        if (attr && key) el.setAttribute(attr, t(key));
      }
    });
  };

  const setLocale = (next) => {
    locale = String(next || "en").trim();
    try { localStorage.setItem(KEY, locale); } catch {}
    apply();
  };

  const load = (map) => {
    for (const [lang, entries] of Object.entries(map || {})) {
      dicts[lang] = { ...(dicts[lang] || {}), ...entries };
    }
    apply();
  };

  const loadUrl = async (url, lang) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`i18n HTTP ${res.status}`);
    const data = await res.json();
    if (lang) load({ [lang]: data });
    else load(data);
  };

  const init = () => {
    document.querySelectorAll('script[type="application/json"][data-on-i18n-dict]').forEach((s) => {
      try { load(JSON.parse(s.textContent || "{}")); } catch {}
    });
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    locale = saved || document.documentElement.lang || (navigator.language || "en").slice(0, 2);
    apply();
  };

  document.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-on-locale]");
    if (btn) setLocale(btn.getAttribute("data-on-locale"));
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.OniyaI18n = { load, loadUrl, setLocale, getLocale: () => locale, t, apply };
})();
