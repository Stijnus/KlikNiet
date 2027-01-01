// Renders the supported KlikNiet promo videos into promo-demo/out/.
// Run from anywhere: node promo-demo/remotion/render.mjs

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const remotionDir = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(remotionDir, "public");
const outDir = process.env.PROMO_OUT_DIR || path.resolve(remotionDir, "..", "out");

if (!existsSync(path.join(publicDir, "home.png"))) {
  console.error("Screenshots not found in promo-demo/remotion/public/.");
  console.error("Run 'node promo-demo/capture-current-app.mjs' first.");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const renders = [
  { id: "KlikNietPromoFull", out: path.join(outDir, "klikniet-promo-full-vertical.mp4") },
  { id: "KlikNietPromoFullLandscape", out: path.join(outDir, "klikniet-promo-full-landscape.mp4") },
  { id: "KlikNietPromoShort", out: path.join(outDir, "klikniet-promo-short-vertical.mp4") },
];

const browserExecutable =
  process.env.REMOTION_BROWSER_EXECUTABLE ||
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((candidate) => existsSync(candidate));

const browserArgs = browserExecutable ? ["--browser-executable", browserExecutable] : [];

for (const { id, out } of renders) {
  console.log(`\nRendering ${id} → ${out} ...`);
  execFileSync("npx", ["remotion", "render", "src/index.ts", id, out, "--overwrite", ...browserArgs], {
    cwd: remotionDir,
    stdio: "inherit",
  });
}

console.log(`\nDone! Promo videos saved to ${outDir}`);
