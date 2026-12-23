/*
 * Oniya Crop — Zero-dependency pointer image cropper & avatar editor.
 * Usage: <div data-on-crop="./assets/favicon.svg" data-shape="circle" data-size="220" data-output-size="256"></div>
 */
(() => {
  const ensureStyles = () => {
    if (document.getElementById("on-crop-style")) return;
    const style = document.createElement("style");
    style.id = "on-crop-style";
    style.textContent = `
      .on-crop-box { display: inline-flex; flex-direction: column; gap: 0.65rem; max-width: 100%; }
      .on-crop-stage {
        position: relative; overflow: hidden; touch-action: none; cursor: grab;
        background: var(--on-surface-muted); border: 1px solid var(--on-border);
        border-radius: var(--on-radius-md); user-select: none;
      }
      .on-crop-stage:active { cursor: grabbing; }
      .on-crop-stage img { position: absolute; left: 50%; top: 50%; transform-origin: center; pointer-events: none; max-width: none; }
      .on-crop-mask {
        position: absolute; inset: 0; pointer-events: none;
        box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.45);
        border: 2px solid rgba(255, 255, 255, 0.85);
      }
      .on-crop-mask[data-shape="circle"] { border-radius: 9999px; margin: 10px; }
      .on-crop-mask[data-shape="square"] { border-radius: var(--on-radius-sm); margin: 10px; }
    `;
    document.head.appendChild(style);
  };

  const initCrop = (host) => {
    if (!host || host.dataset.onCropReady) return;
    host.dataset.onCropReady = "1";
    ensureStyles();

    const size = Math.max(140, parseInt(host.getAttribute("data-size") || "220", 10) || 220);
    const outSize = Math.max(64, parseInt(host.getAttribute("data-output-size") || "256", 10) || 256);
    const shape = host.getAttribute("data-shape") === "circle" ? "circle" : "square";
    const format = host.getAttribute("data-format") || "image/png";
    const initSrc = host.getAttribute("data-on-crop") || "";

    let zoom = 1, rot = 0, ox = 0, oy = 0, dragging = false, sx = 0, sy = 0;

    const wrap = document.createElement("div");
    wrap.className = "on-crop-box";

    const stage = document.createElement("div");
    stage.className = "on-crop-stage";
    stage.style.width = `${size}px`;
    stage.style.height = `${size}px`;

    const img = document.createElement("img");
    img.crossOrigin = "anonymous";
    const mask = document.createElement("div");
    mask.className = "on-crop-mask";
    mask.setAttribute("data-shape", shape);
    stage.append(img, mask);

    const applyTransform = () => {
      img.style.transform = `translate(-50%, -50%) translate(${ox}px, ${oy}px) scale(${zoom}) rotate(${rot}deg)`;
    };

    const loadImg = (src) => {
      if (!src) return;
      zoom = 1; rot = 0; ox = 0; oy = 0;
      if (zoomInp) zoomInp.value = "1";
      img.onload = () => {
        const minDim = Math.min(img.naturalWidth || size, img.naturalHeight || size);
        const fit = (size - 20) / minDim;
        img.style.width = `${Math.round((img.naturalWidth || size) * fit)}px`;
        img.style.height = `${Math.round((img.naturalHeight || size) * fit)}px`;
        applyTransform();
      };
      img.src = src;
    };

    const controls = document.createElement("div");
    controls.className = "on-row on-wrap on-gap-2";
    controls.style.alignItems = "center";

    const zoomInp = document.createElement("input");
    zoomInp.type = "range"; zoomInp.min = "0.6"; zoomInp.max = "3"; zoomInp.step = "0.05"; zoomInp.value = "1";
    zoomInp.setAttribute("aria-label", "Zoom");
    zoomInp.style.width = "7rem";
    zoomInp.addEventListener("input", () => { zoom = parseFloat(zoomInp.value) || 1; applyTransform(); });

    const rotBtn = document.createElement("button");
    rotBtn.type = "button"; rotBtn.className = "on-btn"; rotBtn.setAttribute("data-size", "sm"); rotBtn.textContent = "Rotate 90°";
    rotBtn.addEventListener("click", () => { rot = (rot + 90) % 360; applyTransform(); });

    const fileInp = document.createElement("input");
    fileInp.type = "file"; fileInp.accept = "image/*"; fileInp.hidden = true;
    const pickBtn = document.createElement("button");
    pickBtn.type = "button"; pickBtn.className = "on-btn"; pickBtn.setAttribute("data-size", "sm"); pickBtn.textContent = "Choose Image";
    pickBtn.addEventListener("click", () => fileInp.click());
    fileInp.addEventListener("change", () => {
      const f = fileInp.files?.[0];
      if (f) loadImg(URL.createObjectURL(f));
    });

    const renderCanvas = () => {
      const canvas = document.createElement("canvas");
      canvas.width = outSize; canvas.height = outSize;
      const ctx = canvas.getContext("2d");
      if (shape === "circle") {
        ctx.beginPath();
        ctx.arc(outSize / 2, outSize / 2, outSize / 2, 0, Math.PI * 2);
        ctx.clip();
      }
      const scaleOut = outSize / (size - 20);
      ctx.save();
      ctx.translate(outSize / 2 + ox * scaleOut, outSize / 2 + oy * scaleOut);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(zoom * scaleOut, zoom * scaleOut);
      const dw = parseFloat(img.style.width) || size;
      const dh = parseFloat(img.style.height) || size;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
      return canvas;
    };

    const exportBtn = document.createElement("button");
    exportBtn.type = "button"; exportBtn.className = "on-btn"; exportBtn.setAttribute("data-variant", "primary"); exportBtn.setAttribute("data-size", "sm"); exportBtn.textContent = "Crop & Export";
    exportBtn.addEventListener("click", () => {
      const canvas = renderCanvas();
      const dataUrl = canvas.toDataURL(format);
      canvas.toBlob((blob) => {
        host.dispatchEvent(new CustomEvent("on:crop:change", { detail: { dataUrl, blob } }));
      }, format);
    });

    controls.append(zoomInp, rotBtn, pickBtn, exportBtn, fileInp);
    wrap.append(stage, controls);
    host.innerHTML = "";
    host.appendChild(wrap);

    stage.addEventListener("pointerdown", (e) => { dragging = true; sx = e.clientX - ox; sy = e.clientY - oy; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener("pointermove", (e) => { if (!dragging) return; ox = e.clientX - sx; oy = e.clientY - sy; applyTransform(); });
    stage.addEventListener("pointerup", () => { dragging = false; });

    if (initSrc) loadImg(initSrc);
    host._onCrop = {
      toDataURL: () => renderCanvas().toDataURL(format),
      toBlob: (cb) => renderCanvas().toBlob(cb, format),
      setImage: loadImg
    };
  };

  const refresh = (root = document) => root.querySelectorAll("[data-on-crop]").forEach(initCrop);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaCrop = {
    init: initCrop,
    refresh,
    toDataURL: (el) => el?._onCrop?.toDataURL() || "",
    toBlob: (el, cb) => el?._onCrop?.toBlob(cb)
  };
})();
