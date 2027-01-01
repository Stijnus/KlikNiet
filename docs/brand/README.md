# KlikNiet brand assets

| File | Use |
| --- | --- |
| [`hero.png`](hero.png) | README header banner (2000×760) — wordmark, tagline and real framed app screens |
| [`logo.png`](logo.png) | Horizontal lockup for light backgrounds (860×220, transparent) |
| [`logo-white.png`](logo-white.png) | Horizontal lockup for dark backgrounds (860×220, transparent) |
| [`social-preview.png`](social-preview.png) | GitHub repository social preview / link card (1280×640) |

The app icons live in `assets/`: `icon.png`, `adaptive-icon-foreground.png`,
`adaptive-icon-monochrome.png`, and `splash.png`.

## GitHub social preview

GitHub has no API for the repository social preview. Set it once, by hand:

1. Open **github.com/Stijnus/KlikNiet/settings** → **Social preview**.
2. **Edit** → upload [`social-preview.png`](social-preview.png).
3. Save. The card is used for repository links on GitHub, Slack, X and elsewhere.

Keep the upload under 1 MB and at 1280×640 — the file here is already in that shape (498 KB).

## Palette and type

| Token | Value | Where |
| --- | --- | --- |
| Deep pine | `#061A17` | Banner background, dark mode surface |
| Pine ink | `#06231F` | Primary ink, emergency bar, light lockup wordmark |
| Jade | `#0A6B4B` | Accent headings, badges, links |
| Mint | `#2EE6A0` | Primary dark-mode accent, prevention card, icon dot |
| Warm coral | `#FF8A5B` | Emergency triage card and strip |
| Sage paper | `#EDF3EF` | Light mode background |

Typography uses the app's bundled Google Fonts from `node_modules/@expo-google-fonts/`:
**Public Sans** for wordmarks and headings, **Newsreader Italic** for editorial emphasis,
and **Inter** for UI copy and supporting text.

## Regenerating

```sh
npm run readme:art
```

Requires Google Chrome (`/Applications/Google Chrome.app`) and the WebP CLI tools
(`brew install webp` for `cwebp` and `img2webp`). The script exports a clean web build
into the system temp directory, captures every screen and the animated walkthrough via
headless Chrome CDP, frames each screenshot, renders the brand assets, and writes the
outputs directly into `docs/screenshots/` and `docs/brand/`. Pass `--skip-export` to
[`scripts/readme-art.mjs`](../../scripts/readme-art.mjs) to reuse the existing temp
web export while iterating on layout.
