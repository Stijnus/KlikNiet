# KlikNiet Promo Demo

Disposable browser demo for recording screenshots and short promo videos.

## Open

Open `promo-demo/index.html` in a browser, or run a tiny local static server from the repo root:

```bash
python -m http.server 8090
```

Then open `http://localhost:8090/promo-demo/`.

## Record

- Use the phone frame as the recording area.
- Use `Next scene`, `Previous`, or the keyboard arrow keys to move through scenes.
- Use `Auto` or the spacebar for an auto-advancing promo flow.
- URL scene links are stable, for example `?scene=belgium-alerts`.
- Toggle **Dark** / **Light** theme with the theme button.

## Screenshots

Run the Playwright script to capture all scenes as PNGs:

```bash
node promo-demo/screenshot.mjs
```

Output:
- `c:/tmp/promo-shots/fixed/` — phone mockup with bezel and rounded corners (13 files)
- `c:/tmp/promo-shots/full/` — full scrolled content, no bezel (8 files, tall scenes only)

Scenes: onboarding, home, link-check, message-check, number-check, qr-check, screenshot-check, email-header-check, profile, belgium-alerts, netherlands-alerts, luxembourg-alerts, link-result, message-result, number-result, qr-result, screenshot-result, email-header-result, privacy, emergency, closing (21 total)

## Safety

This demo uses seeded fake/demo data only. Do not paste real passwords, bank codes, private screenshots, phone numbers, URLs, or documents into promo material.

## Delete After Recording

After the promo video and screenshots are done, delete the full `promo-demo/` folder. Then run:

```bash
git status
```

Only `promo-demo/` files should disappear. No mobile app files should need cleanup.
