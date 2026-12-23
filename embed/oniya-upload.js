/*
 * Oniya Upload — Zero-dependency multi-file dropzone, image preview & progress queue.
 * Usage: <div data-on-upload="/api/upload" data-multiple="true" data-accept="image/*,.pdf" data-max-size="5"></div>
 */
(() => {
  const fmtSize = (b) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`;
  const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const ensureStyles = () => {
    if (document.getElementById("on-upload-style")) return;
    const style = document.createElement("style");
    style.id = "on-upload-style";
    style.textContent = `
      .on-up-zone { border: 2px dashed var(--on-border); border-radius: var(--on-radius-md); padding: 1.5rem 1rem; text-align: center; cursor: pointer; background: var(--on-surface); transition: border-color .15s, background .15s; }
      .on-up-zone[data-drag="true"] { border-color: var(--on-accent); background: color-mix(in oklch, var(--on-accent) 8%, var(--on-surface)); }
      .on-up-list { display: flex; flex-direction: column; gap: 0.5rem; margin-top: 0.75rem; }
      .on-up-item { display: flex; align-items: center; gap: 0.75rem; padding: 0.55rem 0.75rem; border: 1px solid var(--on-border); border-radius: var(--on-radius-sm); background: var(--on-surface); }
      .on-up-thumb { width: 2.5rem; height: 2.5rem; border-radius: var(--on-radius-sm); object-fit: cover; background: var(--on-surface-muted); display: grid; place-items: center; flex-shrink: 0; font-size: 0.72rem; font-weight: 600; color: var(--on-fg-muted); }
      .on-up-meta { flex: 1; min-width: 0; }
      .on-up-name { font-size: 0.82rem; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .on-up-bar { height: 4px; border-radius: 9999px; background: var(--on-surface-muted); overflow: hidden; margin-top: 0.35rem; }
      .on-up-fill { height: 100%; width: 0%; background: var(--on-accent); transition: width .15s ease; }
    `;
    document.head.appendChild(style);
  };

  const initUpload = (host) => {
    if (!host || host.dataset.onUploadReady) return;
    host.dataset.onUploadReady = "1";
    ensureStyles();

    const url = (host.getAttribute("data-on-upload") || "").trim();
    const accept = host.getAttribute("data-accept") || "";
    const multiple = host.getAttribute("data-multiple") !== "false";
    const maxMB = parseFloat(host.getAttribute("data-max-size") || "0") || 0;
    const maxFiles = parseInt(host.getAttribute("data-max-files") || "0", 10) || 0;

    const queue = [];
    const zone = document.createElement("div");
    zone.className = "on-up-zone";
    zone.tabIndex = 0;
    zone.setAttribute("role", "button");
    zone.innerHTML = `<div class="on-stack on-gap-1" style="align-items:center"><strong>Drop files here or click to browse</strong><span class="on-text-xs on-muted">${accept ? esc(accept) : "Any file"}${maxMB ? ` · Max ${maxMB} MB` : ""}</span></div>`;

    const input = document.createElement("input");
    input.type = "file";
    input.hidden = true;
    if (accept) input.accept = accept;
    if (multiple) input.multiple = true;

    const list = document.createElement("div");
    list.className = "on-up-list";
    host.innerHTML = "";
    host.append(zone, input, list);

    const addFiles = (files) => {
      for (const file of Array.from(files || [])) {
        if (maxFiles > 0 && queue.length >= maxFiles) {
          window.Oniya?.toast(`Max ${maxFiles} files allowed`, { variant: "danger" });
          break;
        }
        const entry = { file, progress: 0, status: "ready" };
        if (maxMB > 0 && file.size > maxMB * 1048576) {
          entry.status = "error";
          entry.error = `Exceeds ${maxMB} MB`;
        }
        queue.push(entry);
        renderRow(entry);
        host.dispatchEvent(new CustomEvent("on:upload:add", { detail: entry }));
        if (entry.status === "ready") uploadEntry(entry);
      }
    };

    const uploadEntry = (entry) => {
      if (!url) {
        let p = 0;
        const t = setInterval(() => {
          p = Math.min(100, p + 25);
          entry.progress = p;
          if (entry.fill) entry.fill.style.width = `${p}%`;
          if (p >= 100) {
            clearInterval(t);
            entry.status = "done";
            if (entry.badge) { entry.badge.textContent = "Ready"; entry.badge.setAttribute("data-variant", "success"); }
            setTimeout(() => entry.bar?.remove(), 220);
            host.dispatchEvent(new CustomEvent("on:upload:done", { detail: entry }));
          }
        }, 80);
        return;
      }
      const xhr = new XMLHttpRequest();
      const fd = new FormData();
      fd.append("file", entry.file);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && entry.fill) {
          entry.progress = Math.round((e.loaded / e.total) * 100);
          entry.fill.style.width = `${entry.progress}%`;
        }
      };
      xhr.onload = () => {
        const ok = xhr.status >= 200 && xhr.status < 300;
        entry.status = ok ? "done" : "error";
        if (entry.badge) {
          entry.badge.textContent = ok ? "Uploaded" : `HTTP ${xhr.status}`;
          entry.badge.setAttribute("data-variant", ok ? "success" : "danger");
        }
        setTimeout(() => entry.bar?.remove(), 220);
        host.dispatchEvent(new CustomEvent("on:upload:done", { detail: entry }));
      };
      xhr.onerror = () => {
        entry.status = "error";
        entry.bar?.remove();
        if (entry.badge) { entry.badge.textContent = "Failed"; entry.badge.setAttribute("data-variant", "danger"); }
      };
      xhr.open("POST", url);
      xhr.send(fd);
    };

    const renderRow = (entry) => {
      const row = document.createElement("div");
      row.className = "on-up-item";
      const isImg = entry.file.type.startsWith("image/");
      let thumb;
      if (isImg) {
        thumb = document.createElement("img");
        thumb.className = "on-up-thumb";
        thumb.alt = entry.file.name;
        thumb.src = URL.createObjectURL(entry.file);
      } else {
        thumb = document.createElement("div");
        thumb.className = "on-up-thumb";
        thumb.textContent = (entry.file.name.split(".").pop() || "FILE").slice(0, 4).toUpperCase();
      }
      const meta = document.createElement("div");
      meta.className = "on-up-meta";
      meta.innerHTML = `<div class="on-up-name">${esc(entry.file.name)}</div><div class="on-text-xs on-muted">${fmtSize(entry.file.size)}</div><div class="on-up-bar"><div class="on-up-fill"></div></div>`;
      entry.bar = meta.querySelector(".on-up-bar");
      entry.fill = meta.querySelector(".on-up-fill");
      if (entry.error) entry.bar?.remove();
      const badge = document.createElement("span");
      badge.className = "on-badge";
      badge.textContent = entry.error || "Uploading";
      if (entry.error) badge.setAttribute("data-variant", "danger");
      entry.badge = badge;
      const rm = document.createElement("button");
      rm.type = "button"; rm.className = "on-btn"; rm.setAttribute("data-size", "sm"); rm.textContent = "×";
      rm.setAttribute("aria-label", "Remove file");
      rm.addEventListener("click", () => {
        const i = queue.indexOf(entry);
        if (i >= 0) queue.splice(i, 1);
        row.remove();
        host.dispatchEvent(new CustomEvent("on:upload:remove", { detail: entry }));
      });
      row.append(thumb, meta, badge, rm);
      list.appendChild(row);
    };

    zone.addEventListener("click", () => input.click());
    zone.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
    input.addEventListener("change", () => { addFiles(input.files); input.value = ""; });
    zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.setAttribute("data-drag", "true"); });
    zone.addEventListener("dragleave", () => zone.removeAttribute("data-drag"));
    zone.addEventListener("drop", (e) => { e.preventDefault(); zone.removeAttribute("data-drag"); addFiles(e.dataTransfer?.files); });

    host._onUpload = { getFiles: () => queue.map((q) => q.file), clear: () => { queue.length = 0; list.innerHTML = ""; } };
  };

  const refresh = (root = document) => root.querySelectorAll("[data-on-upload]").forEach(initUpload);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaUpload = {
    init: initUpload,
    refresh,
    getFiles: (el) => el?._onUpload?.getFiles() || [],
    clear: (el) => el?._onUpload?.clear()
  };
})();
