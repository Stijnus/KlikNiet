import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = {
  html: new URL("./index.html", import.meta.url),
  css: new URL("./styles.css", import.meta.url),
  js: new URL("./promo.js", import.meta.url),
  readme: new URL("./README.md", import.meta.url),
};

const [html, css, js, readme] = await Promise.all(
  Object.values(files).map((file) => readFile(file, "utf8")),
);

const all = `${html}\n${css}\n${js}\n${readme}`;

assert.match(html, /<div class="phone-shell"/, "demo renders a phone shell");
assert.match(all, /assets\/icon\.png/, "demo reuses the real app icon");
assert.match(all, /Good morning,/, "home scene mirrors the mobile app greeting structure");
assert.match(all, /Essential tools/, "home scene includes the mobile app tool section");
assert.match(all, /Local protection/, "country scene mirrors the profile local protection section");
assert.match(css, /390px/, "demo keeps a phone-sized capture frame");
assert.match(css, /#004494/i, "demo uses the KlikNiet primary blue");

for (const scene of [
  "Home",
  "Onboarding",
  "Profile",
  "Belgium alerts",
  "Netherlands alerts",
  "Luxembourg alerts",
  "Link check input",
  "Link scan result",
  "Message check input",
  "Message scan result",
  "Number check input",
  "Number scan result",
  "QR check input",
  "QR scan result",
  "Screenshot check input",
  "Screenshot scan result",
  "Email header check input",
  "Email header scan result",
  "Privacy",
  "Emergency guidance",
  "Closing",
]) {
  assert.match(all, new RegExp(scene.replace(/[/-]/g, "[-/]"), "i"), `missing scene: ${scene}`);
}

for (const source of ["Safeonweb", "Fraudehelpdesk", "GOVCERT.LU"]) {
  assert.match(all, new RegExp(source.replace(".", "\\."), "i"), `missing source: ${source}`);
}

for (const forbidden of [
  "from \"../app",
  "from '../app",
  "from \"../src",
  "from '../src",
  "react-native",
  "expo-camera",
  "expo-image-picker",
  "react-native-view-shot",
]) {
  assert.equal(all.includes(forbidden), false, `promo demo must stay isolated from ${forbidden}`);
}

for (const riskyClaim of [
  "blocks all phishing",
  "prevents all scams",
  "guarantees safety",
]) {
  assert.equal(all.toLowerCase().includes(riskyClaim), false, `unsafe promo claim: ${riskyClaim}`);
}

assert.match(readme, /delete.+promo-demo/is, "README explains clean deletion");

// ── Dark theme ──
assert.match(html, /toggle-theme/, "theme toggle button exists");
assert.match(css, /data-theme="dark"/, "dark theme CSS selector exists");
assert.match(css, /#0c0e13/, "dark background colour present");
assert.match(css, /#adc6ff/, "dark primary colour present");
assert.match(css, /#f0f0f8/, "dark text colour present");
assert.match(css, /--text-inverse/, "text-inverse CSS variable exists");

// ── Token alignment ──
assert.match(css, /var\(--card-bg\)/, "card-bg CSS variable is consumed");
assert.match(css, /#591e00/, "tertiary colour matches tokens.ts light tertiary");

// ── No hardcoded card backgrounds (outside variable definitions) ──
const cssOutsideRoot = css.replace(/:root\s*\{[^}]*\}/gs, '');
assert.equal(cssOutsideRoot.includes("rgba(255,255,255,0.88)"), false, "no hardcoded light card bg (no spaces) outside :root");
assert.equal(cssOutsideRoot.includes("rgba(255, 255, 255, 0.88)"), false, "no hardcoded light card bg (with spaces) outside :root");
assert.equal(css.includes("color: #fff"), false, "no hardcoded white text — uses text-inverse");

// ── Onboarding matches real app ──
assert.match(all, /Stay one click ahead/, "onboarding slide 1 matches app");
assert.match(all, /Six essential checks/, "onboarding slide 2 matches app");
assert.match(all, /Nothing leaves your device/, "onboarding slide 3 matches app");
assert.match(all, /Local alerts and reporting/, "onboarding slide 4 matches app");

// ── Full tool coverage ──
for (const tool of ["Number", "QR", "Screenshot", "Email header"]) {
  assert.match(all, new RegExp(tool + " check"), `missing check scene: ${tool}`);
}

console.log("Promo demo verification passed.");
