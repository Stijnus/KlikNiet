# Promo Video Design — KlikNiet

**Date:** 2026-05-03
**Branch:** promo-video
**Status:** Approved

---

## Goal

Produce four polished MP4 promo videos using Remotion from the 21 screenshots already in `promo-demo/remotion/public/`. Two durations × two aspect ratios.

---

## Output files (`c:/tmp/promo-videos/`)

| File | Format | Duration |
|------|--------|----------|
| `klikniet-promo-full-vertical.mp4` | 1080×1920 (9:16) | ~2.5 min |
| `klikniet-promo-full-landscape.mp4` | 1920×1080 (16:9) | ~2.5 min |
| `klikniet-promo-short-vertical.mp4` | 1080×1920 (9:16) | ~60s |
| `klikniet-promo-short-landscape.mp4` | 1920×1080 (16:9) | ~60s |

---

## Full version (~2.5 min)

Use the existing `src/Main.tsx` unchanged. All 21 scenes, existing timing and text overlays, same visual style. No modifications needed.

---

## Short version (~60s)

New file `src/Main60s.tsx`. 9 curated scenes, same visual style as the full version (gradient background, phone mockup frame, cross-fade transitions, KlikNiet logo watermark, text overlays).

### Scene list

| # | Screenshot | Hold frames | Duration | Text overlay |
|---|-----------|-------------|----------|--------------|
| 1 | `onboarding.png` | 240 | 8s | — |
| 2 | `home.png` | 180 | 6s | "Six essential scan tools" |
| 3 | `link-check.png` | 90 | 3s | — |
| 4 | `link-result.png` | 210 | 7s | "High-risk detection in seconds" |
| 5 | `message-check.png` | 90 | 3s | — |
| 6 | `message-result.png` | 180 | 6s | "Checks urgency, links, and threats" |
| 7 | `belgium-alerts.png` | 150 | 5s | "Official Benelux fraud alerts" |
| 8 | `emergency.png` | 180 | 6s | "Emergency guidance when it matters" |
| 9 | `closing.png` | 270 | 9s | "Beta testing now — Benelux" |

Effective rendered duration: ~53–56s (hold frames minus transition overlaps of 15 frames × 8 transitions). Composition `durationInFrames` set to 1800 (60s) to allow a clean tail on the closing scene.

### Visual style (same as full)

- Gradient background: `linear-gradient(160deg, #f9f9ff 0%, #004494_08 40%, #f9f9ff 100%)`
- Phone mockup: 390px wide, 48px border-radius, 10px dark bezel, blue-tinted drop shadow
- Transition: 15-frame (0.5s) cross-fade between scenes
- Scale animation: 0.96 → 1.0 during hold (subtle Ken Burns)
- Text overlay: frosted glass pill, bottom-third, Inter 36px semibold, fades in at frame +30 of each scene
- Logo watermark: "KlikNiet" top-left, Public Sans 28px bold, `#004494` at 60% opacity

---

## Code changes

| File | Change |
|------|--------|
| `promo-demo/remotion/src/Main60s.tsx` | New — short composition |
| `promo-demo/remotion/src/Root.tsx` | Add `KlikNietPromoShort` and `KlikNietPromoShortLandscape` compositions |
| `promo-demo/remotion/render.mjs` | Render all 4 videos (update output filenames for clarity) |

`src/Main.tsx` and `src/index.ts` are untouched.

---

## Non-goals

- No background music (can be added manually by placing `music.mp3` in `public/` and uncommenting the `<Audio>` line)
- No AI-generated motion or generative video
- No changes to the app codebase
