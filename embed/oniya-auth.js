/*
 * Oniya Auth — Zero-dependency OTP inputs, password strength + toggle, resend countdown & WebAuthn passkeys.
 * Usage: <div data-on-otp data-length="6"></div>
 *        <input type="password" class="on-input" data-on-password />
 *        <button class="on-btn" data-on-countdown="60">Resend Code</button>
 */
(() => {
  const ensureStyles = () => {
    if (document.getElementById("on-auth-style")) return;
    const style = document.createElement("style");
    style.id = "on-auth-style";
    style.textContent = `
      .on-otp-row { display: inline-flex; gap: 0.45rem; align-items: center; }
      .on-otp-box {
        width: 2.5rem; height: 2.75rem; text-align: center; font-size: 1.1rem; font-weight: 600;
        border: 1px solid var(--on-border); border-radius: var(--on-radius-sm);
        background: var(--on-surface); color: var(--on-fg); outline: none;
      }
      .on-otp-box:focus { border-color: var(--on-accent); box-shadow: 0 0 0 3px color-mix(in oklch, var(--on-accent) 16%, transparent); }
      .on-pw-wrap { position: relative; display: flex; align-items: center; }
      .on-pw-wrap input { padding-right: 3.6rem; }
      .on-pw-toggle { position: absolute; right: 0.35rem; }
      .on-pw-meter { height: 4px; border-radius: 9999px; background: var(--on-surface-muted); overflow: hidden; margin-top: 0.35rem; }
      .on-pw-fill { height: 100%; width: 0%; transition: width .18s ease, background .18s ease; }
    `;
    document.head.appendChild(style);
  };

  const initOTP = (host) => {
    if (!host || host.dataset.onOtpReady) return;
    host.dataset.onOtpReady = "1";
    ensureStyles();

    const len = Math.max(4, Math.min(8, parseInt(host.getAttribute("data-length") || "6", 10) || 6));
    const name = host.getAttribute("data-name") || "otp";
    const row = document.createElement("div");
    row.className = "on-otp-row";

    const hidden = document.createElement("input");
    hidden.type = "hidden";
    hidden.name = name;

    const boxes = Array.from({ length: len }, (_, idx) => {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.inputMode = "numeric";
      inp.maxLength = 1;
      inp.autocomplete = idx === 0 ? "one-time-code" : "off";
      inp.className = "on-otp-box";
      inp.setAttribute("aria-label", `Digit ${idx + 1}`);
      row.appendChild(inp);
      return inp;
    });

    const sync = () => {
      const code = boxes.map((b) => b.value).join("");
      hidden.value = code;
      if (code.length === len) {
        host.dispatchEvent(new CustomEvent("on:otp:complete", { detail: { code } }));
      }
    };

    boxes.forEach((inp, i) => {
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/\D/g, "").slice(0, 1);
        if (inp.value && i < len - 1) boxes[i + 1].focus();
        sync();
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !inp.value && i > 0) {
          boxes[i - 1].focus();
          boxes[i - 1].value = "";
          sync();
        }
      });
      inp.addEventListener("paste", (e) => {
        const text = (e.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, len);
        if (!text) return;
        e.preventDefault();
        text.split("").forEach((ch, j) => { if (boxes[j]) boxes[j].value = ch; });
        boxes[Math.min(len - 1, text.length - 1)]?.focus();
        sync();
      });
    });

    host.innerHTML = "";
    host.append(row, hidden);
  };

  const scorePassword = (pw) => {
    let s = 0;
    if (pw.length >= 8) s++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
    if (/\d/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw) && pw.length >= 10) s++;
    return s; // 0..4
  };

  const initPassword = (inp) => {
    if (!inp || inp.dataset.onPwReady) return;
    inp.dataset.onPwReady = "1";
    ensureStyles();

    const box = document.createElement("div");
    box.className = "on-stack on-gap-1";
    const wrap = document.createElement("div");
    wrap.className = "on-pw-wrap";
    inp.parentNode.insertBefore(box, inp);
    wrap.appendChild(inp);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "on-btn on-pw-toggle";
    toggle.setAttribute("data-size", "sm");
    toggle.setAttribute("data-variant", "ghost");
    toggle.textContent = "Show";
    toggle.addEventListener("click", () => {
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      toggle.textContent = show ? "Hide" : "Show";
    });
    wrap.appendChild(toggle);

    const meter = document.createElement("div");
    meter.className = "on-pw-meter";
    const fill = document.createElement("div");
    fill.className = "on-pw-fill";
    meter.appendChild(fill);

    const label = document.createElement("span");
    label.className = "on-text-xs on-muted";
    label.textContent = "Enter a password";

    const LEVELS = [
      ["20%", "var(--on-danger)", "Weak"],
      ["45%", "var(--on-warning)", "Fair"],
      ["75%", "var(--on-accent)", "Good"],
      ["100%", "var(--on-success)", "Strong"]
    ];
    inp.addEventListener("input", () => {
      const v = inp.value;
      if (!v) { fill.style.width = "0%"; label.textContent = "Enter a password"; return; }
      const sc = Math.max(0, Math.min(3, scorePassword(v) - 1));
      const [w, col, txt] = LEVELS[sc];
      fill.style.width = w;
      fill.style.background = col;
      label.textContent = `Strength: ${txt}`;
    });

    box.append(wrap, meter, label);
  };

  const initCountdown = (btn) => {
    if (!btn || btn.dataset.onCdReady) return;
    btn.dataset.onCdReady = "1";
    const secs = Math.max(5, parseInt(btn.getAttribute("data-on-countdown") || "60", 10) || 60);
    const orig = btn.textContent.trim();
    const start = () => {
      let left = secs;
      btn.disabled = true;
      btn.textContent = `${orig} (${left}s)`;
      const t = setInterval(() => {
        left--;
        if (left <= 0) {
          clearInterval(t);
          btn.disabled = false;
          btn.textContent = orig;
        } else {
          btn.textContent = `${orig} (${left}s)`;
        }
      }, 1000);
    };
    btn.addEventListener("click", () => {
      if (!btn.disabled) {
        btn.dispatchEvent(new CustomEvent("on:auth:resend", { bubbles: true }));
        start();
      }
    });
  };

  const refresh = (root = document) => {
    root.querySelectorAll("[data-on-otp]").forEach(initOTP);
    root.querySelectorAll("[data-on-password]").forEach(initPassword);
    root.querySelectorAll("[data-on-countdown]").forEach(initCountdown);
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaAuth = {
    refresh,
    passkeySupported: () => Boolean(window.PublicKeyCredential),
    createPasskey: (publicKey) => navigator.credentials.create({ publicKey }),
    getPasskey: (publicKey) => navigator.credentials.get({ publicKey })
  };
})();
