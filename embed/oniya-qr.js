/*
 * Oniya QR — Zero-dependency SVG QR Code (Byte mode, ECC-L, V1-V10) & Code 128-B Barcode generator.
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

  // Versions 1..10 (ECC-L): [totalDataBytes, ecBytesPerBlock, numBlocksGroup1, dataPerBlockG1, numBlocksGroup2, dataPerBlockG2, alignCoords]
  const VERSIONS_L = [
    null,
    [19,  7,  1, 19, 0,  0, []],
    [34,  10, 1, 34, 0,  0, [6, 18]],
    [55,  15, 1, 55, 0,  0, [6, 22]],
    [80,  20, 1, 80, 0,  0, [6, 26]],
    [108, 26, 1, 108,0,  0, [6, 30]],
    [136, 18, 2, 68, 0,  0, [6, 34]],
    [156, 20, 2, 78, 0,  0, [6, 22, 38]],
    [194, 24, 2, 97, 0,  0, [6, 24, 42]],
    [232, 30, 2, 116,0,  0, [6, 26, 46]],
    [274, 18, 2, 68, 2, 69, [6, 28, 50]]
  ];
  // Versions 1..10 (ECC-M, 15% recovery for center icon overlay)
  const VERSIONS_M = [
    null,
    [16,  10, 1, 16, 0,  0, []],
    [28,  16, 1, 28, 0,  0, [6, 18]],
    [44,  26, 1, 44, 0,  0, [6, 22]],
    [64,  18, 2, 32, 0,  0, [6, 26]],
    [86,  24, 2, 43, 0,  0, [6, 30]],
    [108, 16, 4, 27, 0,  0, [6, 34]],
    [124, 18, 4, 31, 0,  0, [6, 22, 38]],
    [154, 22, 2, 38, 2, 39, [6, 24, 42]],
    [182, 22, 3, 36, 2, 37, [6, 26, 46]],
    [216, 26, 4, 43, 1, 44, [6, 28, 50]]
  ];

  const makeQR = (text, eccM = false) => {
    const TABLE = eccM ? VERSIONS_M : VERSIONS_L;
    const bytes = new TextEncoder().encode(text);
    let ver = 1;
    while (ver < 10 && bytes.length + 2 > TABLE[ver][0]) ver++;
    const [dataCap, ecPerBlock, b1Cnt, b1Len, b2Cnt, b2Len, align] = TABLE[ver];
    const countBits = ver <= 9 ? 8 : 16;
    const maxBytes = dataCap - (countBits === 8 ? 2 : 3);
    const payload = bytes.slice(0, maxBytes);

    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(0b0100, 4); // Byte mode
    pushBits(payload.length, countBits);
    for (let i = 0; i < payload.length; i++) pushBits(payload[i], 8);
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

    // Split into blocks, compute RS ECC, and interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < b1Cnt; i++) {
      const blk = data.slice(offset, offset + b1Len);
      offset += b1Len;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }
    for (let i = 0; i < b2Cnt; i++) {
      const blk = data.slice(offset, offset + b2Len);
      offset += b2Len;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }

    const codewords = [];
    const maxDataLen = Math.max(b1Len, b2Len);
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) if (i < blk.length) codewords.push(blk[i]);
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const blk of ecBlocks) codewords.push(blk[i]);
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

    // Version info for >= 7 (18 bits)
    if (ver >= 7) {
      const VER_BITS = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };
      const vb = VER_BITS[ver];
      for (let i = 0; i < 18; i++) {
        const bit = (vb >> i) & 1;
        const r = Math.floor(i / 3), c = size - 11 + (i % 3);
        setMod(r, c, bit);
        setMod(c, r, bit);
      }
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

    // Format info: ECC-L+Mask0 = 111011111000100, ECC-M+Mask0 = 101010000010010
    const fmt = eccM ? 0b101010000010010 : 0b111011111000100;
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> (14 - i)) & 1;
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
    const bg = el.getAttribute("data-bg") || "#ffffff";
    const icon = (el.getAttribute("data-icon") || "").trim();
    const iconBg = el.getAttribute("data-icon-bg") || bg;
    const mat = makeQR(val, Boolean(icon));
    const n = mat.length, pad = 4, total = n + pad * 2;
    let rects = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) rects += `<rect x="${c + pad}" y="${r + pad}" width="1" height="1" />`;
      }
    }
    let iconLayer = "";
    if (icon) {
      const box = Math.max(5, Math.round(n * 0.2));
      const pos = (total - box) / 2;
      const isUrl = /^(https?:|\.|\/|data:)/i.test(icon);
      const inner = isUrl
        ? `<image href="${esc(icon)}" x="${pos + 0.7}" y="${pos + 0.7}" width="${box - 1.4}" height="${box - 1.4}" preserveAspectRatio="xMidYMid meet" />`
        : `<text x="${total / 2}" y="${total / 2 + box * 0.24}" text-anchor="middle" font-size="${(box * 0.62).toFixed(2)}" font-weight="700" fill="${esc(fg)}">${esc(icon)}</text>`;
      iconLayer = `<rect x="${pos}" y="${pos}" width="${box}" height="${box}" rx="${(box * 0.22).toFixed(2)}" fill="${esc(iconBg)}" />${inner}`;
    }
    el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" role="img" aria-label="${esc(val)}" shape-rendering="crispEdges" style="display:block;border-radius:var(--on-radius-sm,6px);background:${esc(bg)}"><rect width="${total}" height="${total}" fill="${esc(bg)}" /><g fill="${esc(fg)}">${rects}</g>${iconLayer}</svg>`;
  };

  const renderBarcode = (el) => {
    const val = el.getAttribute("data-on-barcode") || "";
    if (!val) { el.innerHTML = ""; return; }
    const h = Math.max(28, parseInt(el.getAttribute("data-height") || "56", 10) || 56);
    const fg = el.getAttribute("data-color") || "var(--on-fg, #111)";
    const bg = el.getAttribute("data-bg") || "#ffffff";
    const codes = [104];
    let sum = 104;
    for (let i = 0; i < val.length; i++) {
      const c = Math.max(0, Math.min(94, val.charCodeAt(i) - 32));
      codes.push(c);
      sum += c * (i + 1);
    }
    codes.push(sum % 103, 106);
    let x = 10, bars = "";
    codes.forEach((code) => {
      const pat = C128[code] || C128[0];
      for (let i = 0; i < pat.length; i++) {
        const w = parseInt(pat[i], 10);
        if (i % 2 === 0) bars += `<rect x="${x}" y="6" width="${w}" height="${h - 22}" />`;
        x += w;
      }
    });
    const totalW = x + 10;
    el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${h}" width="100%" height="${h}" role="img" aria-label="${esc(val)}" shape-rendering="crispEdges" style="display:block;max-width:${totalW * 1.6}px;border-radius:var(--on-radius-sm,6px);background:${esc(bg)}"><rect width="${totalW}" height="${h}" fill="${esc(bg)}" /><g fill="${esc(fg)}">${bars}</g><text x="${totalW / 2}" y="${h - 4}" text-anchor="middle" font-size="10" font-family="var(--on-font-mono, monospace)" fill="${esc(fg)}">${esc(val)}</text></svg>`;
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
