/*
 * Oniya Validate v0.7.4 — Zero-dependency declarative form & schema validation.
 * Usage: <form data-on-validate> with [data-on-rule="required|email|min:3|max:50|number"]
 */
(() => {
  const showErr = (el, msg) => {
    el.setAttribute("aria-invalid", msg ? "true" : "false");
    let hint = el.parentElement?.querySelector(".on-validate-msg");
    if (!hint && msg) {
      hint = document.createElement("span");
      hint.className = "on-validate-msg on-text-xs";
      hint.style.color = "var(--on-danger, #dc2626)";
      el.parentElement?.appendChild(hint);
    }
    if (hint) hint.textContent = msg || "";
  };

  const checkField = (el) => {
    const raw = (el.getAttribute("data-on-rule") || "").trim();
    const val = (el.value ?? "").trim();
    if (!raw && el.hasAttribute("required") && !val) return "This field is required";
    for (const rule of raw.split("|").map((s) => s.trim()).filter(Boolean)) {
      if (rule === "required" && !val) return "This field is required";
      if (!val) continue;
      if (rule === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return "Enter a valid email address";
      if (rule === "number" && Number.isNaN(Number(val))) return "Must be a valid number";
      if (rule.startsWith("min:") && val.length < Number(rule.slice(4))) return `Minimum ${rule.slice(4)} characters`;
      if (rule.startsWith("max:") && val.length > Number(rule.slice(4))) return `Maximum ${rule.slice(4)} characters`;
    }
    return "";
  };

  const validateForm = (form) => {
    let ok = true;
    for (const el of form.querySelectorAll("input, select, textarea")) {
      const msg = checkField(el);
      showErr(el, msg);
      if (msg) ok = false;
    }
    return ok;
  };

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el?.closest?.("[data-on-validate]")) showErr(el, checkField(el));
  });

  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (form?.matches?.("[data-on-validate]") && !validateForm(form)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      form.querySelector('[aria-invalid="true"]')?.focus();
    }
  }, true);

  window.OniyaValidate = { checkField, validateForm };
})();
