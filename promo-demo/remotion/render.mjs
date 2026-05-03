// Copies screenshots into Remotion's public/ directory, then renders the video.
// Run: node promo-demo/remotion/render.mjs

import { cpSync, mkdirSync, existsSync } from "fs";
import { execSync } from "child_process";

const screenshotDir = "c:/tmp/promo-shots/fixed";
const publicDir = "promo-demo/remotion/public";

if (!existsSync(screenshotDir)) {
  console.error("Screenshots not found. Run 'node promo-demo/screenshot.mjs' first.");
  process.exit(1);
}

console.log("Copying screenshots to public/ ...");
mkdirSync(publicDir, { recursive: true });
cpSync(screenshotDir, publicDir, { recursive: true, force: true });
console.log("Done.");

console.log("\nRendering 9:16 vertical promo video ...");
execSync("npx remotion render KlikNietPromo c:/tmp/promo-videos/klikniet-promo-vertical.mp4", {
  cwd: "promo-demo/remotion",
  stdio: "inherit",
});

console.log("\nRendering 16:9 landscape promo video ...");
execSync("npx remotion render KlikNietPromoLandscape c:/tmp/promo-videos/klikniet-promo-landscape.mp4", {
  cwd: "promo-demo/remotion",
  stdio: "inherit",
});

console.log("\nDone! Videos saved to c:/tmp/promo-videos/");
