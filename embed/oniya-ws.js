/*
 * Oniya WS — Zero-dependency WebSocket client with auto-reconnect, exponential backoff,
 * heartbeat ping, offline send queue, and declarative [data-on-ws] status/message binding.
 */
(() => {
  const createClient = (url, opts = {}) => {
    const reconnect = opts.reconnect !== false;
    const baseDelay = Math.max(250, opts.reconnectDelayMs || 1000);
    const maxDelay = Math.max(baseDelay, opts.maxDelayMs || 30000);
    const heartbeatMs = opts.heartbeatMs || 0;
    const heartbeatMsg = opts.heartbeatMsg || JSON.stringify({ type: "ping" });

    let ws = null;
    let attempt = 0;
    let closedByUser = false;
    let hbTimer = null;
    let retryTimer = null;
    const queue = [];
    const listeners = {};

    const emit = (ev, detail) => {
      (listeners[ev] || []).forEach((fn) => {
        try { fn(detail); } catch (e) {}
      });
    };

    const stopTimers = () => {
      if (hbTimer) { clearInterval(hbTimer); hbTimer = null; }
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    };

    const flush = () => {
      while (queue.length && ws && ws.readyState === 1) {
        ws.send(queue.shift());
      }
    };

    const open = () => {
      if (!url) return;
      closedByUser = false;
      emit("status", "connecting");
      ws = new WebSocket(url, opts.protocols);

      ws.onopen = (e) => {
        attempt = 0;
        emit("status", "open");
        emit("open", e);
        flush();
        if (heartbeatMs > 0) {
          hbTimer = setInterval(() => {
            if (ws && ws.readyState === 1) ws.send(typeof heartbeatMsg === "string" ? heartbeatMsg : JSON.stringify(heartbeatMsg));
          }, heartbeatMs);
        }
      };

      ws.onmessage = (e) => {
        let data = e.data;
        if (typeof data === "string") {
          try { data = JSON.parse(data); } catch (_) {}
        }
        emit("message", data);
        if (data && typeof data === "object" && data.type) emit(`type:${data.type}`, data);
        if (typeof opts.onMessage === "function") opts.onMessage(data, e);
      };

      ws.onerror = (e) => emit("error", e);

      ws.onclose = (e) => {
        stopTimers();
        emit("status", "closed");
        emit("close", e);
        if (reconnect && !closedByUser) {
          const delay = Math.min(maxDelay, baseDelay * Math.pow(2, attempt++));
          emit("reconnect", { attempt, delay });
          retryTimer = setTimeout(open, delay);
        }
      };
    };

    const send = (payload) => {
      const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
      if (ws && ws.readyState === 1) {
        ws.send(raw);
        return true;
      }
      queue.push(raw);
      return false;
    };

    const on = (ev, fn) => {
      (listeners[ev] ||= []).push(fn);
      return () => { listeners[ev] = (listeners[ev] || []).filter((f) => f !== fn); };
    };

    const close = () => {
      closedByUser = true;
      stopTimers();
      ws?.close();
    };

    if (opts.autoConnect !== false && url) open();

    return {
      open,
      send,
      on,
      close,
      get state() { return !ws ? "closed" : ["connecting", "open", "closing", "closed"][ws.readyState] || "closed"; },
      get queued() { return queue.length; }
    };
  };

  const initEl = (el) => {
    if (!el || el.dataset.onWsReady) return;
    el.dataset.onWsReady = "1";
    const url = el.getAttribute("data-on-ws") || "";
    if (!url) return;
    const hb = parseInt(el.getAttribute("data-heartbeat") || "0", 10) || 0;
    const statusSel = el.getAttribute("data-status-target");
    const client = createClient(url, { heartbeatMs: hb });

    client.on("status", (st) => {
      el.setAttribute("data-ws-state", st);
      if (statusSel) {
        const stEl = document.querySelector(statusSel);
        if (stEl) stEl.textContent = st;
      }
    });
    client.on("message", (data) => {
      el.dispatchEvent(new CustomEvent("on:ws:message", { detail: data }));
      if (el.hasAttribute("data-append")) {
        const p = document.createElement("div");
        p.className = "on-text-xs on-mono";
        p.textContent = typeof data === "string" ? data : JSON.stringify(data);
        el.appendChild(p);
      }
    });
    el._onWS = client;
  };

  const refresh = (root = document) => root.querySelectorAll("[data-on-ws]").forEach(initEl);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaWS = { connect: createClient, init: initEl, refresh };
})();
