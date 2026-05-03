// Renders all four KlikNiet promo videos.
// Screenshots are expected to already be in promo-demo/remotion/public/.
// Run from the repo root: node promo-demo/remotion/render.mjs

import { existsSync, mkdirSync } from "fs";
import { execSync } from "child_process";

const publicDir = new URL("public", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const outDir = "c:/tmp/promo-videos";

if (!existsSync(publicDir + "/home.png")) {
  console.error("Screenshots not found in promo-demo/remotion/public/.");
  console.error("Run 'node promo-demo/screenshot.mjs' first, then copy the output into public/.");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const renders = [
  { id: "KlikNietPromoFull",          out: `${outDir}/klikniet-promo-full-vertical.mp4` },
  { id: "KlikNietPromoFullLandscape", out: `${outDir}/klikniet-promo-full-landscape.mp4` },
  { id: "KlikNietPromoShort",         out: `${outDir}/klikniet-promo-short-vertical.mp4` },
  { id: "KlikNietPromoShortLandscape",out: `${outDir}/klikniet-promo-short-landscape.mp4` },
];

for (const { id, out } of renders) {
  console.log(`\nRendering ${id} → ${out} ...`);
  execSync(`npx remotion render src/index.ts ${id} "${out}"`, {
    cwd: new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
    stdio: "inherit",
  });
}

console.log(`\nDone! All videos saved to ${outDir}`);
