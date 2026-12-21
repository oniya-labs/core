// WCAG 2.1 AA contrast audit for Oniya OKLCH color tokens (light, dark, and all 6 palettes).
// Run: node scripts/check-contrast.mjs

function oklchToLinearSRGB(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  return [clamp(r), clamp(g), clamp(bl)];
}

function luminance([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(c1, c2) {
  const l1 = luminance(c1);
  const l2 = luminance(c2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

const checks = [
  { name: "Light fg / bg", fg: oklchToLinearSRGB(0.145, 0.01, 260), bg: oklchToLinearSRGB(0.99, 0.002, 260), min: 4.5 },
  { name: "Light muted / surface", fg: oklchToLinearSRGB(0.49, 0.012, 260), bg: oklchToLinearSRGB(1, 0, 0), min: 4.5 },
  { name: "Dark fg / bg", fg: oklchToLinearSRGB(0.96, 0.004, 260), bg: oklchToLinearSRGB(0.115, 0.008, 260), min: 4.5 },
  { name: "Dark muted / surface", fg: oklchToLinearSRGB(0.67, 0.012, 260), bg: oklchToLinearSRGB(0.155, 0.009, 260), min: 4.5 },
  { name: "Palette zinc", fg: oklchToLinearSRGB(0.985, 0.002, 260), bg: oklchToLinearSRGB(0.205, 0.014, 260), min: 4.5 },
  { name: "Palette blue", fg: [1, 1, 1], bg: oklchToLinearSRGB(0.52, 0.2, 258), min: 4.5 },
  { name: "Palette emerald", fg: [1, 1, 1], bg: oklchToLinearSRGB(0.52, 0.15, 155), min: 4.5 },
  { name: "Palette violet", fg: [1, 1, 1], bg: oklchToLinearSRGB(0.53, 0.21, 292), min: 4.5 },
  { name: "Palette amber", fg: oklchToLinearSRGB(0.16, 0.02, 68), bg: oklchToLinearSRGB(0.62, 0.16, 68), min: 4.5 },
  { name: "Palette rose", fg: [1, 1, 1], bg: oklchToLinearSRGB(0.55, 0.21, 14), min: 4.5 },
];

let failed = false;
for (const c of checks) {
  const ratio = contrast(c.fg, c.bg);
  const ok = ratio >= c.min;
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.name.padEnd(24)} ${ratio.toFixed(2)}:1 (min ${c.min}:1)`);
  if (!ok) failed = true;
}
if (failed) process.exit(1);
