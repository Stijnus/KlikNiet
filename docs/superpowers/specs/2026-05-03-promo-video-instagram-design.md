# Promo Video Instagram Upgrade — KlikNiet

**Date:** 2026-05-03
**Branch:** promo-video
**Status:** Approved
**Builds on:** `2026-05-03-promo-video-design.md`

---

## Goal

Upgrade the short promo video (`KlikNietPromoShort` / `KlikNietPromoShortLandscape`) for Instagram Reels. The existing Remotion animation overhaul (spring entrances, scroll, glow ring) is kept intact. This spec layers on: dark dramatic theme, opening hook sequence, larger text, upgraded CTA, and background music support.

---

## Visual Theme: Dark & Dramatic

| Element | Old | New |
|---------|-----|-----|
| Background | `linear-gradient(160deg, #f9f9ff…)` near-white | `radial-gradient(ellipse at 50% {y}%, #003080, #010818, #000510)` deep navy→black, `y` animates 25%→55% |
| Phone shadow | `0 28px 80px rgba(0,68,148,0.16)` | `0 0 80px rgba(0,100,255,0.20), 0 32px 80px rgba(0,68,148,0.50)` — blue corona + deep shadow |
| Glow ring | `#004494` at 8% opacity | `#4d9fff` at 18% opacity |
| Logo colour | `#004494` | `#7ab8ff` |
| Text pill bg | `rgba(255,255,255,0.88)` light frosted | `rgba(5,20,50,0.85)` dark glass |
| Text pill border | none | `1px solid rgba(77,155,255,0.30)` blue edge |
| Text colour | `#1a1b21` dark | `#ffffff` white |
| Font size (overlay) | 36px | 48px |

---

## Opening Hook Sequence (90 frames / 3 s)

Three bold text lines cycle before the phone appears. Pure white text centred on the dark background — no pill, no border, just bare typography. All three lines use the same spring slide-up entrance (`damping: 14, stiffness: 220`).

| Frames | Text | Notes |
|--------|------|-------|
| 0 – 30 | *"Scammers are getting smarter."* | Fade in 0–10, hold, fade out 20–30 |
| 25 – 55 | *"Don't get scammed."* | Overlapping fade with line 1 |
| 50 – 80 | *"Is that link safe?"* | Holds longest; transitions into phone entrance |
| 80 → | Phone sequence | First scene (onboarding) spring-scales in |

**Typography:** Inter, 72px, `fontWeight: 800`, white, `letterSpacing: "-0.02em"`, `textAlign: "center"`, max-width 80% of composition.

All existing `SCENE_FRAMES` are offset by `+90` frames to accommodate the hook.

---

## Closing CTA Block

The closing scene text overlay is replaced with a three-line branded CTA pill:

```
┌─────────────────────────────────────────┐
│  Join the beta              [56px white] │
│  → link in bio              [40px #4d9fff]│
│  ──────────────────────────             │
│  KlikNiet                   [30px white] │
└─────────────────────────────────────────┘
```

- Dark glass pill (`rgba(5,20,50,0.85)` + `blur(16px)` + blue border)
- Spring slide-up triggered 30 frames into the closing scene
- Replaces the old `"Beta testing now — Benelux"` text entry in the SCENES array

---

## Background Music

The `<Audio>` component is wired to `staticFile("music.mp3")` at `volume={0.3}` (background level). The user provides the file:

1. Download a royalty-free dark electronic track from **pixabay.com/music** (search "dark electronic" or "cyber thriller") or **mixkit.co/free-music**
2. Rename to `music.mp3`
3. Drop into `C:\Github\KlikNiet\promo-demo\remotion\public\`

Music plays from frame 0. No fade-in/out needed for MVP — can be refined later.

---

## Logo Usage

Two new v2 logo assets in `assets/`:

| Asset | Background | Use in video |
|-------|-----------|--------------|
| `adaptive-icon-v2.png` | Transparent | Top-left watermark — blue shield sits cleanly on dark gradient |
| `icon-v2.png` | Dark navy (matches video bg) | Closing CTA badge — premium glowing shield as featured brand mark |

- Copy `assets/adaptive-icon-v2.png` → `promo-demo/remotion/public/icon-transparent.png`
- Copy `assets/icon-v2.png` → `promo-demo/remotion/public/icon-dark.png`
- **Top-left watermark:** 56px `icon-transparent.png` + "KlikNiet" text inline (replaces old text-only mark)
- **Closing CTA pill:** 100px `icon-dark.png` centred above "Join the beta", acting as the brand badge

---

## Code Changes

| File | Change |
|------|--------|
| `promo-demo/remotion/src/Main60s.tsx` | Full theme overhaul + hook sequence + CTA upgrade + audio + logo |
| `promo-demo/remotion/src/Root.tsx` | `durationInFrames` for Short compositions: 1470 → 1560 (adds 90-frame hook) |
| `promo-demo/remotion/public/icon-transparent.png` | New — copied from `assets/adaptive-icon-v2.png` |
| `promo-demo/remotion/public/icon-dark.png` | New — copied from `assets/icon-v2.png` |

`Main.tsx`, `index.ts`, `render.mjs` are untouched.

---

## Non-goals

- No changes to Full version (`Main.tsx`)
- No custom font loading (Inter and Public Sans are system fallbacks)
- No per-frame music sync / beat detection
- No dark theme applied to landscape variants (they inherit `Main60s` automatically)

---

## Verification

1. Open Remotion Studio → `KlikNietPromoShort` → frame 0: hook lines should cycle on dark bg
2. Scrub to frame 90: onboarding phone springs in over dark background
3. Scrub to closing scene: 3-line CTA pill appears with KlikNiet branding
4. With `music.mp3` in place: audio plays at background level throughout
5. `npx tsc --noEmit` — no errors
6. Render and play MP4: confirm 1080×1920, ~53s, dark theme throughout
