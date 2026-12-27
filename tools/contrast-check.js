// Checks the text contrast of every palette in app/globals.css (WCAG AA, 4.5:1).
// Usage: npm run check:contrast
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");

const MIN_RATIO = 4.5;
const PAIRS = [
  ["foreground", "background"],
  ["foreground", "surface"],
  ["foreground", "track"],
  ["muted", "background"],
  ["muted", "surface"],
  ["muted", "track"],
  ["primary", "background"],
  ["primary", "surface"],
  ["on-primary", "primary"],
  ["danger", "surface"],
];

const css = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");

function readPalette(selector) {
  const start = css.indexOf(`\n${selector}`);
  if (start === -1) throw new Error(`Palette not found: ${selector}`);
  const block = css.slice(css.indexOf("{", start), css.indexOf("}", start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, name, hex]) => [name, hex]));
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first, second) {
  const [darker, lighter] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

const palettes = {
  light: readPalette(":root {"),
  "light, high contrast": readPalette(':root[data-contrast="high"]:not(.dark)'),
  "light, maximum contrast": readPalette(':root[data-contrast="extra"]:not(.dark)'),
  dark: readPalette(".dark {"),
  "dark, high contrast": readPalette(':root.dark[data-contrast="high"]'),
  "dark, maximum contrast": readPalette(':root.dark[data-contrast="extra"]'),
};

let failures = 0;
for (const [name, palette] of Object.entries(palettes)) {
  console.log(`\n${name}`);
  for (const [text, background] of PAIRS) {
    const ratio = contrast(palette[text], palette[background]);
    const passes = ratio >= MIN_RATIO;
    if (!passes) failures += 1;
    console.log(`  ${passes ? "ok  " : "FAIL"} ${ratio.toFixed(2).padStart(5)}:1  ${text} on ${background}`);
  }
}

process.exitCode = failures > 0 ? 1 : 0;
