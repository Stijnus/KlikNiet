// Renders only the vertical 60s short KlikNiet promo video into promo-demo/out/.
// Run from anywhere: node promo-demo/remotion/renderonlyshort.js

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

const browserExecutable =
  process.env.REMOTION_BROWSER_EXECUTABLE ||
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((candidate) => existsSync(candidate));

const browserArgs = browserExecutable ? ["--browser-executable", browserExecutable] : [];

const out = path.join(outDir, "klikniet-promo-short-vertical.mp4");
console.log(`\nRendering KlikNietPromoShort → ${out} ...`);
execFileSync(
  "npx",
  ["remotion", "render", "src/index.ts", "KlikNietPromoShort", out, "--overwrite", ...browserArgs],
  {
    cwd: remotionDir,
    stdio: "inherit",
  },
);

console.log(`\nDone! Video saved to ${out}`);
