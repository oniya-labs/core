/* oniya-media.js — Zero-Dependency Custom Audio & Video Player (MIT) */
(function (root) {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) return "0:00";
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function create(el, opts) {
    if (typeof el === "string") el = document.querySelector(el);
    if (!el) return null;
    if (el._onMedia) el._onMedia.destroy();

    opts = opts || {};
    var src = opts.src || el.dataset.src || "";
    var existing = el.querySelector("audio, video");
    var isVideo = opts.type === "video" || el.dataset.type === "video" ||
      (existing && existing.tagName === "VIDEO") || /\.(mp4|webm|ogg)(\?|$)/i.test(src);

    var media = existing || document.createElement(isVideo ? "video" : "audio");
    if (src && !media.getAttribute("src")) media.src = src;
    media.controls = false;
    media.preload = opts.preload || el.dataset.preload || "metadata";
    if (isVideo) {
      media.playsInline = true;
      media.style.cssText = "width:100%;display:block;border-radius:var(--on-radius-md);background:#000;max-height:360px";
    }

    var chapters = opts.chapters || null;
    if (!chapters && el.dataset.chapters) {
      try { chapters = JSON.parse(el.dataset.chapters); } catch (e) { chapters = null; }
    }

    var wrap = document.createElement("div");
    wrap.className = "on-card on-stack on-gap-2";
    if (!existing) wrap.appendChild(media);
    else {
      media.parentNode.insertBefore(wrap, media);
      wrap.appendChild(media);
    }

    var bar = document.createElement("div");
    bar.className = "on-row on-wrap on-gap-2";
    bar.style.alignItems = "center";

    var playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "on-btn";
    playBtn.setAttribute("data-variant", "primary");
    playBtn.setAttribute("data-size", "sm");
    playBtn.textContent = "Play";

    var timeEl = document.createElement("span");
    timeEl.className = "on-text-xs on-muted on-mono";
    timeEl.textContent = "0:00 / 0:00";

    var seek = document.createElement("input");
    seek.type = "range";
    seek.min = "0";
    seek.max = "100";
    seek.value = "0";
    seek.step = "0.1";
    seek.setAttribute("aria-label", "Seek");
    seek.style.cssText = "flex:1;min-width:8rem;accent-color:var(--on-primary)";

    var rateBtn = document.createElement("button");
    rateBtn.type = "button";
    rateBtn.className = "on-btn";
    rateBtn.setAttribute("data-size", "sm");
    rateBtn.textContent = "1x";
    var rates = [0.5, 1, 1.25, 1.5, 2], rateIdx = 1;

    var muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "on-btn";
    muteBtn.setAttribute("data-size", "sm");
    muteBtn.textContent = "Mute";

    bar.appendChild(playBtn);
    bar.appendChild(timeEl);
    bar.appendChild(seek);
    bar.appendChild(rateBtn);
    bar.appendChild(muteBtn);

    if (isVideo && document.pictureInPictureEnabled) {
      var pipBtn = document.createElement("button");
      pipBtn.type = "button";
      pipBtn.className = "on-btn";
      pipBtn.setAttribute("data-size", "sm");
      pipBtn.textContent = "PiP";
      pipBtn.addEventListener("click", function () {
        if (document.pictureInPictureElement) document.exitPictureInPicture();
        else if (media.requestPictureInPicture) media.requestPictureInPicture().catch(function () {});
      });
      bar.appendChild(pipBtn);
    }

    wrap.appendChild(bar);

    if (Array.isArray(chapters) && chapters.length) {
      var chRow = document.createElement("div");
      chRow.className = "on-row on-wrap on-gap-1";
      chapters.forEach(function (ch) {
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "on-btn";
        chip.setAttribute("data-size", "sm");
        chip.innerHTML = esc(fmtTime(ch.time)) + " · " + esc(ch.label || "Chapter");
        chip.addEventListener("click", function () {
          media.currentTime = Number(ch.time) || 0;
          media.play().catch(function () {});
        });
        chRow.appendChild(chip);
      });
      wrap.appendChild(chRow);
    }

    el.innerHTML = "";
    el.appendChild(wrap);

    function syncTime() {
      var dur = media.duration || 0, cur = media.currentTime || 0;
      timeEl.textContent = fmtTime(cur) + " / " + fmtTime(dur);
      if (dur > 0) seek.value = String((cur / dur) * 100);
      el.dispatchEvent(new CustomEvent("on:media:time", { detail: { currentTime: cur, duration: dur } }));
    }

    function syncPlay() {
      playBtn.textContent = media.paused ? "Play" : "Pause";
    }

    playBtn.addEventListener("click", function () {
      if (media.paused) media.play().catch(function () {});
      else media.pause();
    });
    seek.addEventListener("input", function () {
      if (media.duration > 0) media.currentTime = (Number(seek.value) / 100) * media.duration;
    });
    rateBtn.addEventListener("click", function () {
      rateIdx = (rateIdx + 1) % rates.length;
      media.playbackRate = rates[rateIdx];
      rateBtn.textContent = rates[rateIdx] + "x";
    });
    muteBtn.addEventListener("click", function () {
      media.muted = !media.muted;
      muteBtn.textContent = media.muted ? "Unmute" : "Mute";
    });

    media.addEventListener("loadedmetadata", syncTime);
    media.addEventListener("timeupdate", syncTime);
    media.addEventListener("play", function () { syncPlay(); el.dispatchEvent(new CustomEvent("on:media:play")); });
    media.addEventListener("pause", function () { syncPlay(); el.dispatchEvent(new CustomEvent("on:media:pause")); });
    media.addEventListener("ended", syncPlay);

    var api = {
      media: media,
      play: function () { return media.play(); },
      pause: function () { media.pause(); },
      seek: function (sec) { media.currentTime = Number(sec) || 0; },
      setRate: function (r) { media.playbackRate = Number(r) || 1; rateBtn.textContent = media.playbackRate + "x"; },
      destroy: function () { media.pause(); delete el._onMedia; }
    };
    el._onMedia = api;
    return api;
  }

  function refresh(scope) {
    (scope || document).querySelectorAll("[data-on-media]").forEach(function (el) {
      if (!el._onMedia) create(el);
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { refresh(); });
    else refresh();
    document.addEventListener("on:refresh", function (e) { refresh(e.target); });
  }

  root.OniyaMedia = { create: create, refresh: refresh };
})(typeof window !== "undefined" ? window : globalThis);
