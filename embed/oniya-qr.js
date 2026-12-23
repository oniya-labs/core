/*
 * Oniya QR — Zero-dependency SVG QR Code (Byte mode, ECC-L/M) & Code 128-B Barcode generator.
 * Usage: <div data-on-qr="https://oniya-labs.github.io/core" data-size="160"></div>
 *        <div data-on-barcode="ONIYA-2026" data-height="56"></div>
 */
(() => {
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  // --- GF(256) Reed-Solomon for QR ---
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);
  const rsPoly = (n) => {
    let p = [1];
    for (let i = 0; i < n; i++) {
      const next = new Array(p.length + 1).fill(0);
      for (let j = 0; j < p.length; j++) {
        next[j] ^= p[j];
        next[j + 1] ^= gfMul(p[j], EXP[i]);
      }
      p = next;
    }
    return p;
  };
  const rsEncode = (data, ecLen) => {
    const gen = rsPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], coef);
      }
    }
    return res.slice(data.length);
  };

  // Versions 1..6 (ECC-L: [totalDataBytes, ecBytesPerBlock])
  const VERSIONS = [
    null,
    [19, 7, []],
    [34, 10, [6, 18]],
    [55, 15, [6, 22]],
    [80, 20, [6, 26]],
    [108, 26, [6, 30]],
    [136, 18, [6, 34]] // V6 ECC-L uses 2 blocks of 68+18, handled below
  ];

  const makeQR = (text) => {
    const bytes = new TextEncoder().encode(text);
    let ver = 1;
    while (ver <= 6 && bytes.length + 2 > VERSIONS[ver][0]) ver++;
    if (ver > 6) ver = 6;
    const [dataCap, ecPerBlock, align] = VERSIONS[ver];
    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(0b0100, 4); // Byte mode
    pushBits(Math.min(bytes.length, dataCap - 2), 8);
    for (let i = 0; i < Math.min(bytes.length, dataCap - 2); i++) pushBits(bytes[i], 8);
    pushBits(0, Math.min(4, dataCap * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);
    const data = new Uint8Array(dataCap);
    for (let i = 0; i < bits.length / 8; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      data[i] = b;
    }
    const pads = [0xec, 0x11];
    for (let i = bits.length / 8, k = 0; i < dataCap; i++, k++) data[i] = pads[k & 1];

    let codewords = [];
    if (ver === 6) {
      const b1 = data.slice(0, 68), b2 = data.slice(68, 136);
      const e1 = rsEncode(b1, 18), e2 = rsEncode(b2, 18);
      for (let i = 0; i < 68; i++) codewords.push(b1[i], b2[i]);
      for (let i = 0; i < 18; i++) codewords.push(e1[i], e2[i]);
    } else {
      const ec = rsEncode(data, ecPerBlock);
      codewords = [...data, ...ec];
    }

    const size = ver * 4 + 17;
    const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
    const setMod = (r, c, v, fn = true) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mat[r][c] = v ? 1 : 0;
      if (fn) isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r, c, on);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    if (align.length) {
      for (const ar of align) {
        for (const ac of align) {
          if (isFunc[ar][ac]) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              setMod(ar + dr, ac + dc, Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0));
            }
          }
        }
      }
    }

    for (let i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0);
      setMod(i, 6, i % 2 === 0);
    }
    setMod(size - 8, 8, 1);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) isFunc[8][i] = 1;
      if (!isFunc[i][8]) isFunc[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }

    // Place data bits with mask 0 ((r + c) % 2 === 0)
    const cwBits = [];
    for (const byte of codewords) for (let b = 7; b >= 0; b--) cwBits.push((byte >> b) & 1);
    let bi = 0, up = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const r = up ? size - 1 - i : i;
        for (const c of [col, col - 1]) {
          if (!isFunc[r][c]) {
            const bit = bi < cwBits.length ? cwBits[bi++] : 0;
            mat[r][c] = bit ^ (((r + c) % 2 === 0) ? 1 : 0);
          }
        }
      }
      up = !up;
    }

    // Format info for ECC-L (01) + Mask 0 (000) => 111011111000100
    const fmt = 0b111011111000100;
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1;
      if (i < 6) mat[8][i] = bit;
      else if (i < 8) mat[8][i + 1] = bit;
      else mat[8][size - 15 + i] = bit;

      if (i < 8) mat[size - 1 - i][8] = bit;
      else if (i < 9) mat[7][8] = bit;
      else mat[14 - i][8] = bit;
    }
    return mat;
  };

  // --- Code 128-B Barcode ---
  const C128 = [
    "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
    "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
    "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
    "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
    "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
    "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
    "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
    "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
    "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
    "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
    "114131","311141","411131","211412","211214","211232","2331112"
  ];

  const renderQR = (el) => {
    const val = el.getAttribute("data-on-qr") || "";
    if (!val) { el.innerHTML = ""; return; }
    const px = Math.max(64, parseInt(el.getAttribute("data-size") || "148", 10) || 148);
    const fg = el.getAttribute("data-color") || "var(--on-fg, #111)";
    const bg = el.getAttribute("data-bg") || "var(--on-surface, #fff)";
    const mat = makeQR(val);
    const n = mat.length, pad = 2, total = n + pad * 2;
    let rects = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) rects += `<rect x="${c + pad}" y="${r + pad}" width="1" height="1" />`;
      }
    }
    el.innerHTML = `<svg viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" role="img" aria-label="${esc(val)}" shape-rendering="crispEdges" style="display:block;border-radius:var(--on-radius-sm,6px);background:${esc(bg)}"><rect width="${total}" height="${total}" fill="${esc(bg)}" /><g fill="${esc(fg)}">${rects}</g></svg>`;
  };

  const renderBarcode = (el) => {
    const val = el.getAttribute("data-on-barcode") || "";
    if (!val) { el.innerHTML = ""; return; }
    const h = Math.max(28, parseInt(el.getAttribute("data-height") || "56", 10) || 56);
    const fg = el.getAttribute("data-color") || "var(--on-fg, #111)";
    const bg = el.getAttribute("data-bg") || "transparent";
    const codes = [104]; // Start B
    let sum = 104;
    for (let i = 0; i < val.length; i++) {
      const c = Math.max(0, Math.min(94, val.charCodeAt(i) - 32));
      codes.push(c);
      sum += c * (i + 1);
    }
    codes.push(sum % 103, 106); // Checksum + Stop
    let x = 8, bars = "";
    codes.forEach((code) => {
      const pat = C128[code] || C128[0];
      for (let i = 0; i < pat.length; i++) {
        const w = parseInt(pat[i], 10);
        if (i % 2 === 0) bars += `<rect x="${x}" y="4" width="${w}" height="${h - 18}" />`;
        x += w;
      }
    });
    const totalW = x + 8;
    el.innerHTML = `<svg viewBox="0 0 ${totalW} ${h}" width="100%" height="${h}" role="img" aria-label="${esc(val)}" shape-rendering="crispEdges" style="display:block;max-width:${totalW * 1.6}px;background:${esc(bg)}"><g fill="${esc(fg)}">${bars}</g><text x="${totalW / 2}" y="${h - 2}" text-anchor="middle" font-size="10" font-family="var(--on-font-mono, monospace)" fill="${esc(fg)}">${esc(val)}</text></svg>`;
  };

  const downloadSVG = (el, filename = "oniya-code.svg") => {
    const svg = el?.querySelector("svg");
    if (!svg) return;
    const blob = new Blob([svg.outerHTML], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const refresh = (root = document) => {
    root.querySelectorAll("[data-on-qr]").forEach(renderQR);
    root.querySelectorAll("[data-on-barcode]").forEach(renderBarcode);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaQR = { render: renderQR, renderBarcode, refresh, downloadSVG };
})();
