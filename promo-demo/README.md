# KlikNiet Promo Demo

Disposable browser demo for recording clean screenshots and short promotional videos of the KlikNiet mobile app. Runs entirely in the browser — no Expo, no React Native, no build step.

All data is seeded and fake. No real credentials, phone numbers, URLs, or documents.

---

## Quick start

```bash
# Terminal 1 — start the local server
python -m http.server 8090

# Open in browser
open http://localhost:8090/promo-demo/
```

The page shows a phone mockup (390×844px at 1× scale) on the left and scene navigation controls on the right.

---

## Recording

| Action | Input |
|--------|-------|
| Next scene | Click **Next scene** or press **→** |
| Previous scene | Click **Previous** or press **←** |
| Auto-advance | Click **Auto** or press **Space** (3.6s interval) |
| Toggle dark theme | Click **Dark** / **Light** button |
| Jump to scene | Click numbered chip in the sidebar, or use URL `?scene=home` |

Dark theme persists via `localStorage`. Auto-advance loops through all 21 scenes.

---

## Screenshots (Playwright)

```bash
# Requires Playwright (already in the project)
node promo-demo/screenshot.mjs
```

**Output** — `c:/tmp/promo-shots/`

| Directory | Content | Count | Dimensions |
|-----------|---------|-------|------------|
| `fixed/` | Phone mockup with dark bezel, notch, status bar, rounded corners | 21 | 390×844 native (780×1688 at 2× DPI) |
| `full/` | Full scrolled content with straight bezel frame | 11 | 390 × variable (966–1698) |

The script takes ~90 seconds to complete. It launches Chrome headlessly, visits each scene via `?scene=`, injects transparent backgrounds, and captures at 2× device pixel ratio.

**Full screenshots** are only taken for scenes where content exceeds one screen height. Compact scenes that fit entirely in the viewport (message-check, privacy, all alerts) get only the fixed shot.

---

## Video recording (Playwright)

```bash
node promo-demo/record-video.mjs
```

**Output** — `c:/tmp/promo-videos/` as a single `.webm` file (390×844, ~90 seconds).

The script automates a full walkthrough of all 21 scenes:
- Static scenes hold for ~3 seconds (comfortable reading time)
- Tall scenes (onboarding, home, results, emergency, closing) pause at the top, then smooth-scroll to reveal all content below the fold
- The viewport collapses to exact phone dimensions — no controls sidebar, no bezel, no status bar — giving clean app footage ready for editing

The resulting `.webm` can be imported directly into any video editor (DaVinci Resolve, Premiere, Final Cut, CapCut) or converted to `.mp4` with tools like HandBrake.

---

## Remotion video render (polished MP4)

For a production-grade promo video with cross-fade transitions, text overlays, and phone-frame framing — use Remotion:

```bash
# 1. Install dependencies (once)
cd promo-demo/remotion
npm install

# 2. Generate screenshots (if not already done)
cd ../..
node promo-demo/screenshot.mjs

# 3. Render both vertical and landscape promo videos
node promo-demo/remotion/render.mjs
```

**Output** — `c:/tmp/promo-videos/`

| File | Format | Resolution | Content |
|------|--------|------------|---------|
| `klikniet-promo-vertical.mp4` | 9:16 vertical | 1080×1920, 30fps | All 21 scenes with phone mockup, cross-fades, text overlays |
| `klikniet-promo-landscape.mp4` | 16:9 landscape | 1920×1080, 30fps | Same content, horizontal framing |

**What the Remotion composition does:**
- Centers each PNG screenshot in a phone mockup (390px wide, dark bezel, rounded corners) on a branded gradient background
- Cross-fades between scenes (0.5s transition)
- Subtle scale-up animation during each scene hold (0.96 → 1.0)
- Text overlays fade in at key moments: "Six essential scan tools", "High-risk detection in seconds", "Official Benelux fraud alerts", etc.
- KlikNiet logo watermark in top-left corner
- Optional: add background music by placing `music.mp3` in `remotion/public/` and uncommenting the `<Audio>` line in `src/Main.tsx`

**Scene timing** (total ~2.5 minutes raw — trim in post):

| Scene | Duration | Text overlay |
|-------|----------|-------------|
| Onboarding | 8s | — |
| Home | 6s | Six essential scan tools |
| Link check → Link result | 11s | High-risk detection in seconds |
| Message check → Message result | 11s | Checks urgency, links, and threats |
| Number, QR, Screenshot checks | 12s | — |
| Email header check | 4s | SPF, DKIM and DMARC analysis |
| Number, QR results | 10s | Safe QR codes verified |
| Screenshot, Email header results | 11s | Authentication failures detected |
| Belgium alerts | 5s | Official Benelux fraud alerts |
| NL + Luxembourg alerts | 8s | — |
| Profile | 5s | Choose your country — no GPS |
| Privacy | 5s | Scan history stays on your device |
| Emergency | 6s | Emergency guidance when it matters |
| Closing | 7s | Beta testing now — Benelux |

**Customization:** Edit `src/Main.tsx` to adjust scene timing (`holdFrames`), text overlay copy, or add/remove scenes from the `SCENES` array. Run `npx remotion studio` for a live preview while editing.

---

## AI promo video prompt

Use this prompt with an AI video tool (Runway, Pika, Sora, or similar) to produce a finished promo from the raw recording:

```
You are editing a 60–90 second promo video for KlikNiet, a Belgian consumer anti-phishing app.

Source material: a 90-second raw screen recording (390×844 WebM) walking through the app's 21 screens. Trim, pace, and polish it.

Tone:
  Calm, authoritative, trustworthy. No cyberpunk or fear-mongering.
  Think "digital wellness" — professional, warm, reassuring.

Required content (must appear):
  1. App logo + tagline "A calm second opinion before you click." (2–3s intro)
  2. Onboarding flow — 4 slides showing welcome, tools, privacy, country picker (8–10s)
  3. Home screen scroll — hero greeting, tool grid, alert previews (6–8s)
  4. Two check-flow demos — link check input + result (high risk), message check input + result (suspicious) (12–15s)
  5. Country alerts — Belgium alert cards from Safeonweb (4–5s)
  6. Privacy scene — "No GPS. No account." (4–5s)
  7. Emergency checklist — 4 steps (5–6s)
  8. Closing — feature cards + "Available for Beta testing" (6–8s)
  9. End card — KlikNiet logo, tagline, benelux beta, no account needed (3–4s)

Transitions:
  Use soft cross-fades or gentle slides. No flashy effects.
  Add subtle zoom/pan on static screens to keep visual interest.

Text overlays (white, semi-bold, small, bottom-third):
  - "Scan links, messages, numbers and QR codes"
  - "Official alerts from Safeonweb, Fraudehelpdesk, GOVCERT.LU"
  - "Private by design — scan history stays on your device"
  - "Emergency guidance when something goes wrong"

Music:
  Soft instrumental — ambient electronic or gentle piano.
  No lyrics. Beat should build slightly toward the closing.

Output:
  1080×1920 (9:16 vertical) or 1920×1080 (16:9 horizontal).
  Frame the phone footage centered with a subtle gradient background matching the app's primary blue (#004494).
  Export as MP4, H.264, 30fps.
```

**Manual editing workflow** (if not using AI video tools):

| Step | What to do | Source |
|------|-----------|--------|
| 1 | Extract the phone-walkthrough portion from the raw `.webm` | `record-video.mjs` output |
| 2 | Frame it centered on a 1080p canvas with a `#004494` → `#f9f9ff` gradient background | — |
| 3 | Cut to key moments: onboarding, home, link result, alerts, emergency, closing | Raw video |
| 4 | Add text overlays at key beats (see overlay list above) | — |
| 5 | Add cross-fade transitions between cuts (0.5s) | — |
| 6 | Layer background music (instrumental, no lyrics, ~90s loop) | — |
| 7 | Add intro card: KlikNiet logo + tagline (2s fade-in) | `assets/icon.png` |
| 8 | Add outro card: logo + "Beta testing now — Benelux" (3s) | `assets/icon.png` |
| 9 | Export as 1080p MP4, 30fps | — |

---

## Scene catalogue (21 scenes)

### App flow

| # | ID | Title | Fixed | Full height |
|---|-----|-------|-------|-------------|
| 01 | `onboarding` | Onboarding | ✓ | 1512 |
| 02 | `home` | Home — with alert previews | ✓ | 1698 |
| 03 | `link-check` | Link check input | ✓ | — |
| 04 | `message-check` | Message check input | ✓ | — |
| 05 | `number-check` | Number check input | ✓ | — |
| 06 | `qr-check` | QR check input | ✓ | — |
| 07 | `screenshot-check` | Screenshot check input | ✓ | — |
| 08 | `email-header-check` | Email header check input | ✓ | — |
| 09 | `profile` | Profile / settings | ✓ | 1232 |

### Country alerts

| # | ID | Title | Fixed | Full height |
|---|-----|-------|-------|-------------|
| 10 | `belgium-alerts` | Belgium — Safeonweb | ✓ | — |
| 11 | `netherlands-alerts` | Netherlands — Fraudehelpdesk | ✓ | — |
| 12 | `luxembourg-alerts` | Luxembourg — GOVCERT.LU | ✓ | — |

### Scan results

| # | ID | Title | Risk | Fixed | Full height |
|---|-----|-------|------|-------|-------------|
| 13 | `link-result` | Link scan — phishing domain | High | ✓ | 1295 |
| 14 | `message-result` | Message scan — suspicious SMS | Suspicious | ✓ | 1249 |
| 15 | `number-result` | Number scan — fraud caller | Suspicious | ✓ | 1266 |
| 16 | `qr-result` | QR scan — safe destination | Low | ✓ | 1179 |
| 17 | `screenshot-result` | Screenshot — fake login | High | ✓ | 1294 |
| 18 | `email-header-result` | Email headers — SPF/DKIM fail | High | ✓ | 1393 |

### Utility

| # | ID | Title | Fixed | Full height |
|---|-----|-------|-------|-------------|
| 19 | `privacy` | Privacy / local-first info | ✓ | — |
| 20 | `emergency` | Emergency guidance checklist | ✓ | 1314 |
| 21 | `closing` | Promo closing — app features | ✓ | 966 |

---

## Design system

The demo follows KlikNiet's "Serene Sentinel" design system:

- **Colors** — 22 CSS custom properties matching `src/theme/tokens.ts` exactly (primary `#004494`, background `#f9f9ff`, text `#1a1b21`)
- **No borders** — surfaces are separated by tonal layering (background → surface → component), not lines
- **Blue-tinted shadows** — all `box-shadow` values use primary-blue ambient colour
- **24px padding** — consistent `spacing.lg` on all card surfaces
- **Typography** — Public Sans (headlines) + Inter (body), mirroring the real app
- **Icon system** — inline Lucide SVG icons (MIT) rendered via stroke-based paths, 24×24 viewbox
- **Dark theme** — complete `[data-theme="dark"]` block with all tokens from `tokens.ts` dark mode

---

## File structure

```
promo-demo/
├── README.md              # This file
├── index.html             # Recording studio layout (phone frame + controls)
├── promo.js               # All scenes, icons, runtime, theme toggle
├── styles.css             # 1250 lines — light/dark themes, component styles
├── screenshot.mjs         # Playwright script for batch PNG capture
├── record-video.mjs       # Playwright script for automated WebM recording
├── verify-promo-demo.mjs  # 45+ assertions — scene coverage, token alignment, isolation
└── remotion/              # Remotion video project for polished MP4 render
    ├── package.json
    ├── tsconfig.json
    ├── render.mjs          # Copy screenshots + render MP4
    └── src/
        ├── index.ts        # registerRoot entry
        ├── Root.tsx        # Composition definitions (vertical + landscape)
        └── Main.tsx        # 21-scene composition with transitions + overlays
```

---

## Verification

```bash
node promo-demo/verify-promo-demo.mjs
```

Asserts:
- All 21 scenes present and matching real app patterns
- Dark theme CSS selector and all dark token values present
- No hardcoded light card backgrounds (uses `var(--card-bg)`)
- No hardcoded white text (uses `--text-inverse`)
- Tertiary colour matches `tokens.ts` exactly (`#591e00`)
- Onboarding content matches real app's 4 slides
- No imports from the mobile app codebase (Expo, RN, etc.)
- No unsafe promotional claims
- README explains clean deletion

---

## Safety

- All data is seeded and fake — Safeonweb, Fraudehelpdesk, and GOVCERT.LU alert content is synthetic
- Do not paste real passwords, bank codes, phone numbers, URLs, or documents
- The demo has no network requests beyond Google Fonts and the app icon

### After recording

Delete the `promo-demo/` folder and commit the removal:

```bash
git rm -r promo-demo/
git commit -m "chore: remove promo-demo after recording"
git push
```

---

## Video editing tips

- Use `fixed/` shots for scene transitions and intro/outro framing — they have the polished phone mockup with rounded bezel
- Use `full/` shots when showcasing complete scrollable content — they capture everything below the fold
- Both sets share identical 390px width — they layer perfectly
- Record the browser view with the phone frame at native resolution for motion; use screenshots for static inserts
- Toggle dark theme for a second recording pass — doubles your footage variety for the same scenes

---

## Using with Claude Code

Open Claude Code in the KlikNiet repository and paste this prompt:

```
I'm in the KlikNiet repo on the promo-video branch. I need you to generate the promo video.

Steps:

1. Start a local HTTP server:
   python -m http.server 8090

2. Generate all screenshots:
   node promo-demo/screenshot.mjs

3. Install Remotion dependencies (if not already done):
   cd promo-demo/remotion && npm install && cd ../..

4. Copy screenshots into Remotion's public directory:
   node -e "import {cpSync,mkdirSync} from 'fs'; mkdirSync('promo-demo/remotion/public',{recursive:true}); cpSync('c:/tmp/promo-shots/fixed','promo-demo/remotion/public',{recursive:true,force:true})"

5. Render both promo videos:
   cd promo-demo/remotion && npx remotion render src/index.ts KlikNietPromo c:/tmp/promo-videos/klikniet-promo-vertical.mp4 && npx remotion render src/index.ts KlikNietPromoLandscape c:/tmp/promo-videos/klikniet-promo-landscape.mp4

Output will be in c:/tmp/promo-videos/ as two MP4 files.

Before rendering, read promo-demo/remotion/src/Main.tsx to see the SCENES array — you can adjust timing (holdFrames), text overlays, or add/remove scenes there. Run `npx remotion studio` to preview changes live.

If you want to add background music, place music.mp3 in promo-demo/remotion/public/ and uncomment the <Audio> line in Main.tsx.
```

Claude Code will execute all steps sequentially and output two polished MP4 files.
