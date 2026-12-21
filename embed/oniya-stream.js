/*
 * Oniya Stream v0.5.2 — Zero-dependency opt-in SSE streaming runtime for Agentic UI.
 * Connects to Server-Sent Events (or NDJSON) and progressively renders:
 *   - token     -> streams text into assistant .on-msg-body (XSS-safe textContent)
 *   - thinking  -> shows/updates live .on-thinking indicator
 *   - tool      -> appends collapsible .on-tool inspector card
 *   - step      -> appends/updates .on-step execution trace item
 *   - approval  -> appends .on-approval card dispatching oniya:approve / oniya:reject
 *   - done      -> finalizes stream and hides thinking indicator
 *   - error     -> displays inline .on-alert[data-variant="danger"]
 */
(() => {
  const esc = (s) =>
    String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function createAssistantBubble(container, role = "Assistant") {
    const art = document.createElement("article");
    art.className = "on-msg";
    art.dataset.role = "assistant";
    art.innerHTML = `<span class="on-msg-role">${esc(role)}</span><div class="on-msg-body"></div>`;
    container.appendChild(art);
    return art.querySelector(".on-msg-body");
  }

  function renderTool(container, data) {
    const name = data.name || "tool_call";
    const status = data.status || "OK";
    const variant = status.toLowerCase() === "error" ? "danger" : "success";
    const body = typeof data.output === "string" ? data.output : JSON.stringify(data.output ?? data.args ?? {}, null, 2);
    const det = document.createElement("details");
    det.className = "on-tool";
    if (data.open !== false) det.open = true;
    det.innerHTML = `<summary class="on-tool-summary"><span>${esc(name)}</span><span class="on-badge" data-variant="${variant}">${esc(status)}</span></summary><pre class="on-tool-body">${esc(body)}</pre>`;
    container.appendChild(det);
    return det;
  }

  function renderStep(container, data) {
    let list = container.querySelector(".on-steps");
    if (!list) {
      list = document.createElement("ul");
      list.className = "on-steps";
      container.appendChild(list);
    }
    const id = data.id || data.label;
    let li = id ? [...list.children].find((n) => n.dataset.stepId === String(id)) : null;
    if (!li) {
      li = document.createElement("li");
      li.className = "on-step";
      if (id) li.dataset.stepId = String(id);
      list.appendChild(li);
    }
    li.dataset.state = data.state || "active";
    li.innerHTML = `<span class="on-step-dot" aria-hidden="true"></span><span>${esc(data.label || id || "Step")}</span>${data.meta ? `<span class="on-step-meta">${esc(data.meta)}</span>` : ""}`;
    return li;
  }

  function renderApproval(container, data, dispatch) {
    const card = document.createElement("div");
    card.className = "on-approval";
    card.setAttribute("role", "region");
    card.setAttribute("aria-label", data.title || "Approval required");
    card.innerHTML = `
      <div class="on-between"><strong>${esc(data.title || "Approve action?")}</strong><span class="on-badge">Pending</span></div>
      ${data.detail ? `<p class="on-text-xs on-muted on-m-0">${esc(data.detail)}</p>` : ""}
      <div class="on-approval-actions">
        <button class="on-btn" data-size="sm" type="button" data-act="reject">${esc(data.rejectLabel || "Reject")}</button>
        <button class="on-btn" data-variant="primary" data-size="sm" type="button" data-act="approve">${esc(data.approveLabel || "Approve")}</button>
      </div>`;
    card.querySelectorAll("[data-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.act;
        const badge = card.querySelector(".on-badge");
        if (badge) {
          badge.textContent = act === "approve" ? "Approved" : "Rejected";
          badge.dataset.variant = act === "approve" ? "success" : "danger";
        }
        card.querySelector(".on-approval-actions")?.remove();
        dispatch(act === "approve" ? "oniya:approve" : "oniya:reject", { id: data.id, ...data });
      });
    });
    container.appendChild(card);
    return card;
  }

  function createSession(container, opts = {}) {
    let bubble = null;
    let thinkingEl = null;

    const dispatch = (name, detail) =>
      container.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));

    const hideThinking = () => {
      if (thinkingEl) {
        thinkingEl.remove();
        thinkingEl = null;
      }
    };

    const handleEvent = (type, raw) => {
      let data = raw;
      if (typeof raw === "string" && type !== "token") {
        try {
          data = JSON.parse(raw);
        } catch {
          data = { text: raw };
        }
      }
      if (type === "thinking") {
        if (!thinkingEl) {
          thinkingEl = document.createElement("div");
          thinkingEl.className = "on-thinking";
          thinkingEl.setAttribute("role", "status");
          thinkingEl.setAttribute("aria-live", "polite");
          thinkingEl.innerHTML = `<span class="on-thinking-label"></span><span class="on-thinking-dots" aria-hidden="true"><span></span><span></span><span></span></span>`;
          container.appendChild(thinkingEl);
        }
        const label = typeof data === "string" ? data : data.label || data.text || "Thinking";
        thinkingEl.querySelector(".on-thinking-label").textContent = label;
        opts.onThinking?.(data);
        return;
      }
      if (type === "token") {
        hideThinking();
        if (!bubble) bubble = createAssistantBubble(container, opts.role || "Assistant");
        const chunk = typeof data === "string" ? data : data.text ?? data.token ?? "";
        bubble.textContent += chunk;
        opts.onToken?.(chunk, bubble);
        return;
      }
      if (type === "tool") {
        hideThinking();
        const el = renderTool(container, data || {});
        opts.onTool?.(data, el);
        return;
      }
      if (type === "step") {
        const el = renderStep(container, data || {});
        opts.onStep?.(data, el);
        return;
      }
      if (type === "approval") {
        hideThinking();
        const el = renderApproval(container, data || {}, dispatch);
        opts.onApproval?.(data, el);
        return;
      }
      if (type === "error") {
        hideThinking();
        const err = document.createElement("div");
        err.className = "on-alert";
        err.dataset.variant = "danger";
        err.setAttribute("role", "alert");
        err.textContent = typeof data === "string" ? data : data.message || data.error || "Stream error";
        container.appendChild(err);
        opts.onError?.(data, err);
        return;
      }
      if (type === "done") {
        hideThinking();
        bubble = null;
        dispatch("oniya:stream:done", data || {});
        opts.onDone?.(data);
      }
    };

    return { handleEvent, hideThinking, resetBubble: () => { bubble = null; } };
  }

  function connect(url, opts = {}) {
    const container = typeof opts.container === "string" ? document.querySelector(opts.container) : opts.container;
    if (!container) throw new Error("OniyaStream.connect requires a container element");
    const session = createSession(container, opts);
    const es = new EventSource(url, { withCredentials: Boolean(opts.withCredentials) });

    ["thinking", "token", "tool", "step", "approval", "done", "error"].forEach((evt) => {
      es.addEventListener(evt, (e) => {
        if (evt === "error" && !e.data) return; // ignore transient reconnect event
        session.handleEvent(evt, e.data);
        if (evt === "done") es.close();
      });
    });

    es.onmessage = (e) => {
      if (!e.data) return;
      if (e.data === "[DONE]") {
        session.handleEvent("done", {});
        es.close();
        return;
      }
      try {
        const msg = JSON.parse(e.data);
        session.handleEvent(msg.type || "token", msg);
      } catch {
        session.handleEvent("token", e.data);
      }
    };

    return {
      close: () => {
        session.hideThinking();
        es.close();
      },
      push: session.handleEvent,
      source: es,
    };
  }

  window.OniyaStream = { connect, createSession };

  const boot = () => {
    document.querySelectorAll("[data-on-stream]").forEach((el) => {
      if (el.dataset.onStreamInit) return;
      el.dataset.onStreamInit = "1";
      connect(el.dataset.onStream, { container: el });
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
