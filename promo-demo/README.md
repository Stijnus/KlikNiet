# KlikNiet Promo Demo & Remotion Videos

Generates vertical and landscape MP4 promo videos directly from the **current KlikNiet build** using real Expo web captures, KlikNiet's bundled typography (`Public Sans`, `Newsreader Italic`, `Inter`), and the Deep Pine / Mint / Coral brand palette.

## 1. Capture fresh screenshots from the current app

Requires Google Chrome (`/Applications/Google Chrome.app`) and Node.js 24+ (zero extra npm dependencies):

```sh
node promo-demo/capture-current-app.mjs
```

This exports a clean web build to a temporary directory, captures 25 real app screens (fixed `780×1764` + tall scrolling `*-full.png` captures), copies `assets/icon.png` and bundled fonts into `promo-demo/remotion/public/`, and prints the exact `scrollPx` values for `Main60s.tsx`.

Pass `--skip-export` to reuse the existing temp web export while iterating.

## 2. Install Remotion dependencies (once)

```sh
npm --prefix promo-demo/remotion install
```

## 3. Render the promo videos

Output lands in `promo-demo/out/` (gitignored). Override the destination with `PROMO_OUT_DIR=/path/to/dir`.

```sh
# 60s vertical short (1080×1920, 30 fps — Deep Pine & Mint)
node promo-demo/remotion/renderonlyshort.js

# Full suite: vertical short + full vertical + full landscape (1920×1080)
node promo-demo/remotion/render.mjs

# Interactive preview in Remotion Studio
npm --prefix promo-demo/remotion run studio
```

## Compositions

| Composition ID | Resolution | Style | Content |
| --- | --- | --- | --- |
| `KlikNietPromoShort` | `1080×1920` @ 30 fps | Deep Pine Night + Mint / Coral | ~60s Reel/Short: SMS hook, onboarding, scrolling Home, Link Check + High-Risk Result, Message Check + Result, BE/NL/LU alerts, Family Safety, Quiz, scrolling Emergency Triage, closing CTA |
| `KlikNietPromoFull` | `1080×1920` @ 30 fps | Mint & Peach Editorial Command | Full walkthrough across 20 current app screens + closing CTA |
| `KlikNietPromoFullLandscape` | `1920×1080` @ 30 fps | Mint & Peach Editorial Command | Horizontal desktop / YouTube version of the full walkthrough |
