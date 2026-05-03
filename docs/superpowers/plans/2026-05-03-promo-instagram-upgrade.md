# Instagram Promo Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `Main60s.tsx` for Instagram Reels — dark dramatic theme, 3-line opening hook, v2 logo, upgraded CTA, audio support.

**Architecture:** All changes live in `Main60s.tsx` (rewrite) and `Root.tsx` (duration +90 frames). Two logo assets are copied to `remotion/public/`. No new files created beyond asset copies.

**Tech Stack:** Remotion 4.x, React 18, TypeScript. Pure CSS animations via `spring()` and `interpolate()` from `remotion`.

---

## File Map

| File | Action | What changes |
|------|--------|--------------|
| `promo-demo/remotion/public/icon-transparent.png` | Create (copy) | Transparent-bg logo for watermark |
| `promo-demo/remotion/public/icon-dark.png` | Create (copy) | Dark-bg logo for CTA badge |
| `promo-demo/remotion/src/Root.tsx` | Modify | `durationInFrames` 1470 → 1560 for Short compositions |
| `promo-demo/remotion/src/Main60s.tsx` | Rewrite | Full overhaul — dark theme, hook, logo, CTA, audio |

---

## Task 1: Copy v2 logo assets

**Files:**
- Create: `promo-demo/remotion/public/icon-transparent.png`
- Create: `promo-demo/remotion/public/icon-dark.png`

- [ ] **Step 1: Copy assets**

Run from repo root:
```bash
cp "assets/adaptive-icon-v2.png" "promo-demo/remotion/public/icon-transparent.png"
cp "assets/icon-v2.png" "promo-demo/remotion/public/icon-dark.png"
```

- [ ] **Step 2: Verify**

```bash
ls promo-demo/remotion/public/icon-*.png
```
Expected output:
```
promo-demo/remotion/public/icon-dark.png
promo-demo/remotion/public/icon-transparent.png
```

- [ ] **Step 3: Commit**

```bash
git add promo-demo/remotion/public/icon-transparent.png promo-demo/remotion/public/icon-dark.png
git commit -m "feat(promo): add v2 logo assets to remotion public"
```

---

## Task 2: Update Root.tsx composition duration

**Files:**
- Modify: `promo-demo/remotion/src/Root.tsx`

The opening hook adds 90 frames. Both Short compositions need `durationInFrames` updated from 1470 to 1560.

- [ ] **Step 1: Edit Root.tsx**

Open `promo-demo/remotion/src/Root.tsx`. Change both Short composition entries:

```tsx
// Before (two occurrences):
durationInFrames={1470}

// After (only for KlikNietPromoShort and KlikNietPromoShortLandscape):
durationInFrames={1560}
```

The Full compositions (`KlikNietPromoFull`, `KlikNietPromoFullLandscape`) keep `durationInFrames={2970}` — do NOT change those.

Full updated file:
```tsx
import { Composition } from "remotion";
import { Main } from "./Main";
import { Main60s } from "./Main60s";

export const Root = () => {
  return (
    <>
      <Composition
        id="KlikNietPromoFull"
        component={Main}
        durationInFrames={2970}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{}}
      />
      <Composition
        id="KlikNietPromoFullLandscape"
        component={Main}
        durationInFrames={2970}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{}}
      />
      <Composition
        id="KlikNietPromoShort"
        component={Main60s}
        durationInFrames={1560}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{}}
      />
      <Composition
        id="KlikNietPromoShortLandscape"
        component={Main60s}
        durationInFrames={1560}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{}}
      />
    </>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add promo-demo/remotion/src/Root.tsx
git commit -m "feat(promo): extend short compositions to 1560 frames for hook sequence"
```

---

## Task 3: Rewrite Main60s.tsx — full Instagram upgrade

**Files:**
- Rewrite: `promo-demo/remotion/src/Main60s.tsx`

Replace the entire file with the content below. Key changes vs. previous version:
- `HOOK_FRAMES = 90` constant — all `SCENE_FRAMES` start after frame 90
- Dark radial gradient background (animated y position)
- Phone blue glow shadow, glow ring at 18% opacity
- `HookSequence` component — 3 lines cycling frames 0–80
- Scene text pills: dark glass, 48px, blue border
- `CtaOverlay` component on closing scene — icon badge + 3-line CTA
- Logo watermark: icon + text, spring entrance
- Audio: commented out by default, ready to enable

- [ ] **Step 1: Write the complete new Main60s.tsx**

```tsx
import {
  useCurrentFrame,
  useVideoConfig,
  AbsoluteFill,
  Audio,
  Img,
  staticFile,
  interpolate,
  spring,
} from "remotion";

const TRANSITION_FRAMES = 15;
const HOOK_FRAMES = 90;
const SPRING_CONFIG = { damping: 14, stiffness: 200, mass: 0.8 };
const PHONE_VIEWPORT_HEIGHT = 844;

type EntryType = "scale" | "left" | "right" | "bottom";

interface Scene {
  screenshot: string;
  holdFrames: number;
  text: string | false;
  entry: EntryType;
  fullScreenshot?: string;
  scrollPx?: number;
}

const SCENES: Scene[] = [
  { screenshot: "onboarding.png",     holdFrames: 240, text: false,                                 entry: "scale",  fullScreenshot: "onboarding-full.png",    scrollPx: 550 },
  { screenshot: "home.png",           holdFrames: 180, text: "Six essential scan tools",            entry: "bottom", fullScreenshot: "home-full.png",           scrollPx: 700 },
  { screenshot: "link-check.png",     holdFrames: 90,  text: false,                                 entry: "left" },
  { screenshot: "link-result.png",    holdFrames: 210, text: "High-risk detection in seconds",      entry: "right",  fullScreenshot: "link-result-full.png",    scrollPx: 400 },
  { screenshot: "message-check.png",  holdFrames: 90,  text: false,                                 entry: "left" },
  { screenshot: "message-result.png", holdFrames: 180, text: "Checks urgency, links, and threats",  entry: "right",  fullScreenshot: "message-result-full.png", scrollPx: 350 },
  { screenshot: "belgium-alerts.png", holdFrames: 150, text: "Official Benelux fraud alerts",       entry: "bottom" },
  { screenshot: "emergency.png",      holdFrames: 180, text: "Emergency guidance when it matters",  entry: "bottom", fullScreenshot: "emergency-full.png",      scrollPx: 420 },
  { screenshot: "closing.png",        holdFrames: 270, text: false,                                 entry: "scale"  },
];

function getSceneFrames() {
  const result: { startFrame: number; endFrame: number }[] = [];
  let cursor = HOOK_FRAMES;
  for (const scene of SCENES) {
    result.push({ startFrame: cursor, endFrame: cursor + scene.holdFrames });
    cursor += scene.holdFrames - TRANSITION_FRAMES;
  }
  return result;
}
const SCENE_FRAMES = getSceneFrames();

const Background = ({ frame, durationInFrames }: { frame: number; durationInFrames: number }) => {
  const y = interpolate(frame, [0, durationInFrames], [25, 55], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse at 50% ${y}%, #003080 0%, #010818 55%, #000510 100%)`,
    }} />
  );
};

const GlowRing = ({ frame }: { frame: number }) => {
  const pulse = 1 + 0.04 * Math.sin((frame * Math.PI) / 60);
  return (
    <div style={{
      position: "absolute",
      top: "50%",
      left: "50%",
      width: 460,
      height: 460,
      borderRadius: "50%",
      background: "#4d9fff",
      opacity: 0.18,
      transform: `translate(-50%, -50%) scale(${pulse})`,
    }} />
  );
};

const HOOK_LINES = [
  { text: "Scammers are getting smarter.", inFrame: 0,  outFrame: 30  },
  { text: "Don't get scammed.",            inFrame: 25, outFrame: 55  },
  { text: "Is that link safe?",            inFrame: 50, outFrame: 80  },
];

const HookSequence = ({ frame, fps }: { frame: number; fps: number }) => {
  if (frame >= HOOK_FRAMES) return null;
  return (
    <>
      {HOOK_LINES.map((line, i) => {
        const fadeIn = interpolate(frame, [line.inFrame, line.inFrame + 10], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const fadeOut = interpolate(frame, [line.outFrame - 10, line.outFrame], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const opacity = Math.min(fadeIn, fadeOut);
        if (opacity <= 0) return null;

        const slideSpring = spring({
          frame: Math.max(0, frame - line.inFrame),
          fps,
          config: { damping: 14, stiffness: 220, mass: 0.8 },
        });
        const translateY = interpolate(slideSpring, [0, 1], [30, 0]);

        return (
          <div key={i} style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity,
            transform: `translateY(${translateY}px)`,
          }}>
            <p style={{
              margin: 0,
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 72,
              fontWeight: 800,
              color: "#ffffff",
              letterSpacing: "-0.02em",
              textAlign: "center",
              maxWidth: "80%",
              lineHeight: 1.1,
            }}>
              {line.text}
            </p>
          </div>
        );
      })}
    </>
  );
};

const Overlay = ({
  text, opacity, frame, startFrame, fps,
}: {
  text: string; opacity: number; frame: number; startFrame: number; fps: number;
}) => {
  const textSpring = spring({
    frame: Math.max(0, frame - (startFrame + 30)),
    fps,
    config: { damping: 14, stiffness: 220, mass: 0.8 },
  });
  const textY = interpolate(textSpring, [0, 1], [28, 0]);

  return (
    <div style={{
      position: "absolute",
      bottom: 80,
      left: 0,
      right: 0,
      display: "flex",
      justifyContent: "center",
      opacity,
      transform: `translateY(${textY}px)`,
    }}>
      <div style={{
        background: "rgba(5, 20, 50, 0.85)",
        backdropFilter: "blur(16px)",
        borderRadius: 24,
        border: "1px solid rgba(77, 155, 255, 0.30)",
        padding: "20px 36px",
        maxWidth: "80%",
        textAlign: "center",
      }}>
        <p style={{
          margin: 0,
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 48,
          fontWeight: 600,
          color: "#ffffff",
          letterSpacing: "-0.01em",
        }}>
          {text}
        </p>
      </div>
    </div>
  );
};

const CtaOverlay = ({
  opacity, frame, startFrame, fps,
}: {
  opacity: number; frame: number; startFrame: number; fps: number;
}) => {
  const ctaSpring = spring({
    frame: Math.max(0, frame - (startFrame + 30)),
    fps,
    config: { damping: 14, stiffness: 220, mass: 0.8 },
  });
  const ctaY = interpolate(ctaSpring, [0, 1], [28, 0]);

  return (
    <div style={{
      position: "absolute",
      bottom: 80,
      left: 0,
      right: 0,
      display: "flex",
      justifyContent: "center",
      opacity,
      transform: `translateY(${ctaY}px)`,
    }}>
      <div style={{
        background: "rgba(5, 20, 50, 0.85)",
        backdropFilter: "blur(16px)",
        borderRadius: 24,
        border: "1px solid rgba(77, 155, 255, 0.30)",
        padding: "24px 40px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
        maxWidth: "80%",
      }}>
        <Img src={staticFile("icon-dark.png")} style={{ width: 100, borderRadius: 22 }} />
        <p style={{
          margin: 0,
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 56,
          fontWeight: 700,
          color: "#ffffff",
          letterSpacing: "-0.02em",
          textAlign: "center",
        }}>
          Join the beta
        </p>
        <p style={{
          margin: 0,
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 40,
          fontWeight: 500,
          color: "#4d9fff",
          letterSpacing: "-0.01em",
          textAlign: "center",
        }}>
          → link in bio
        </p>
        <div style={{ width: "100%", height: 1, background: "rgba(77, 155, 255, 0.30)", margin: "4px 0" }} />
        <p style={{
          margin: 0,
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 30,
          fontWeight: 400,
          color: "rgba(255,255,255,0.7)",
          textAlign: "center",
        }}>
          KlikNiet
        </p>
      </div>
    </div>
  );
};

function getEntryTransform(entry: EntryType, springVal: number): string {
  const base = "translate(-50%, -50%)";
  if (entry === "scale") {
    const s = interpolate(springVal, [0, 1], [0.82, 1]);
    return `${base} scale(${s})`;
  }
  if (entry === "bottom") {
    const y = interpolate(springVal, [0, 1], [180, 0]);
    return `${base} translateY(${y}px)`;
  }
  if (entry === "left") {
    const x = interpolate(springVal, [0, 1], [-320, 0]);
    return `${base} translateX(${x}px)`;
  }
  const x = interpolate(springVal, [0, 1], [320, 0]);
  return `${base} translateX(${x}px)`;
}

export const Main60s = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const logoSpring = spring({ frame, fps, config: SPRING_CONFIG });
  const logoY = interpolate(logoSpring, [0, 1], [-40, 0]);
  const logoOpacity = interpolate(logoSpring, [0, 1], [0, 0.85]);

  return (
    <AbsoluteFill>
      <Background frame={frame} durationInFrames={durationInFrames} />

      {/* Uncomment once music.mp3 is placed in remotion/public/ */}
      {/* <Audio src={staticFile("music.mp3")} volume={0.3} /> */}

      <GlowRing frame={frame} />
      <HookSequence frame={frame} fps={fps} />

      {SCENES.map((scene, i) => {
        const { startFrame, endFrame } = SCENE_FRAMES[i];
        if (frame < startFrame - TRANSITION_FRAMES) return null;
        if (frame > endFrame + TRANSITION_FRAMES) return null;

        const fadeIn = i > 0
          ? interpolate(frame, [startFrame - TRANSITION_FRAMES, startFrame], [0, 1], { extrapolateRight: "clamp" })
          : interpolate(frame, [HOOK_FRAMES - TRANSITION_FRAMES, HOOK_FRAMES], [0, 1], { extrapolateRight: "clamp" });
        const fadeOut = i < SCENES.length - 1
          ? interpolate(frame, [endFrame - TRANSITION_FRAMES, endFrame], [1, 0], { extrapolateLeft: "clamp" })
          : 1;
        const opacity = Math.min(fadeIn, fadeOut);

        const springStartFrame = Math.max(0, startFrame - TRANSITION_FRAMES);
        const entranceSpring = spring({
          frame: Math.max(0, frame - springStartFrame),
          fps,
          config: SPRING_CONFIG,
        });
        const entryTransform = getEntryTransform(scene.entry, entranceSpring);

        const scrollY = scene.scrollPx
          ? interpolate(frame, [startFrame, endFrame], [0, -scene.scrollPx], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : 0;

        const textOpacity = scene.text
          ? Math.min(
              opacity,
              interpolate(frame, [startFrame + 30, startFrame + 60], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            )
          : 0;

        const isClosing = i === SCENES.length - 1;
        const ctaOpacity = isClosing
          ? Math.min(
              opacity,
              interpolate(frame, [startFrame + 30, startFrame + 60], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            )
          : 0;

        return (
          <div key={i} style={{ position: "absolute", inset: 0, opacity }}>
            <div style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: entryTransform,
            }}>
              <div style={{
                width: 390,
                height: scene.fullScreenshot ? PHONE_VIEWPORT_HEIGHT : undefined,
                borderRadius: 48,
                overflow: "hidden",
                boxShadow: "0 0 80px rgba(0, 100, 255, 0.20), 0 32px 80px rgba(0, 68, 148, 0.50)",
                border: "10px solid #10131a",
              }}>
                <Img
                  src={staticFile(scene.fullScreenshot ?? scene.screenshot)}
                  style={{
                    width: 390,
                    display: "block",
                    transform: scene.scrollPx ? `translateY(${scrollY}px)` : undefined,
                  }}
                />
              </div>
            </div>

            {scene.text && (
              <Overlay
                text={scene.text}
                opacity={textOpacity}
                frame={frame}
                startFrame={startFrame}
                fps={fps}
              />
            )}

            {isClosing && (
              <CtaOverlay
                opacity={ctaOpacity}
                frame={frame}
                startFrame={startFrame}
                fps={fps}
              />
            )}
          </div>
        );
      })}

      <div style={{
        position: "absolute",
        top: 60,
        left: 60,
        display: "flex",
        alignItems: "center",
        gap: 12,
        opacity: logoOpacity,
        transform: `translateY(${logoY}px)`,
      }}>
        <Img src={staticFile("icon-transparent.png")} style={{ width: 56, height: 56, borderRadius: 12 }} />
        <p style={{
          margin: 0,
          fontFamily: "Public Sans, system-ui, sans-serif",
          fontSize: 28,
          fontWeight: 700,
          color: "#7ab8ff",
        }}>
          KlikNiet
        </p>
      </div>
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Run TypeScript check**

```bash
cd promo-demo/remotion && npx tsc --noEmit
```

Expected: no output (exit code 0). If errors appear, check import names match exactly.

- [ ] **Step 3: Commit**

```bash
git add promo-demo/remotion/src/Main60s.tsx
git commit -m "feat(promo): instagram upgrade — dark theme, hook sequence, v2 logo, CTA"
```

---

## Task 4: Visual verification in Remotion Studio

**Files:** None (read-only verification)

- [ ] **Step 1: Open Remotion Studio**

If Studio isn't running:
```bash
cd promo-demo/remotion && npm run studio
```
Navigate to `http://localhost:3000`

- [ ] **Step 2: Check hook sequence (frames 0–90)**

Select `KlikNietPromoShort`. Set playhead to frame 0. Play. Verify:
- Dark navy/black background visible ✓
- "Scammers are getting smarter." appears white 72px, slides up, fades out ✓
- "Don't get scammed." cycles in next ✓
- "Is that link safe?" cycles in last ✓
- KlikNiet icon + text logo springs down from top in top-left corner ✓

- [ ] **Step 3: Check scene entries (frames 90–)**

Scrub through the 9 scenes. Verify:
- Frame ~90: onboarding scales in (0.82→1) from dark bg ✓
- Frame ~225: home slides up from bottom ✓
- Frame ~390: link-check slides in from left ✓
- Frame ~465: link-result slides in from right ✓
- Phone glow shadow (blue corona) visible on dark background ✓
- Text pills are dark glass with 48px white text and blue border ✓
- Scrollable scenes (home, onboarding, link-result, message-result, emergency) animate their content downward ✓

- [ ] **Step 4: Check closing CTA**

Scrub to last scene (closing.png, approximately frame 1290+). Verify:
- `icon-dark.png` badge (100px, rounded) appears above CTA text ✓
- "Join the beta" in 56px white ✓
- "→ link in bio" in 40px electric blue ✓
- Thin blue separator line ✓
- "KlikNiet" in 30px white below separator ✓

- [ ] **Step 5: Check landscape variant**

Select `KlikNietPromoShortLandscape`. Scrub through — phone should be centred in 16:9 frame, same animations apply.

---

## Task 5: Add music (when file is ready)

**Files:**
- Modify: `promo-demo/remotion/src/Main60s.tsx` (one line uncomment)
- Create: `promo-demo/remotion/public/music.mp3` (user provides)

Perform this task only after downloading a track. Recommended sources:
- **pixabay.com/music** → search "dark electronic" or "cyber thriller"
- **mixkit.co/free-music** → search "electronic" or "dark"

Download as MP3, rename to `music.mp3`, drop into `promo-demo/remotion/public/`.

- [ ] **Step 1: Uncomment Audio line in Main60s.tsx**

Find this block (around line 170):
```tsx
{/* Uncomment once music.mp3 is placed in remotion/public/ */}
{/* <Audio src={staticFile("music.mp3")} volume={0.3} /> */}
```

Replace with:
```tsx
<Audio src={staticFile("music.mp3")} volume={0.3} />
```

- [ ] **Step 2: Preview audio in Studio**

Press play from frame 0 in Studio. Confirm audio plays at background level (not overpowering). Adjust `volume` (0.0–1.0) if needed.

- [ ] **Step 3: Commit**

```bash
git add promo-demo/remotion/src/Main60s.tsx
git commit -m "feat(promo): enable background music"
```

---

## Task 6: Render final videos

**Files:** None modified (render reads existing source)

- [ ] **Step 1: Run render script**

From repo root:
```bash
node promo-demo/remotion/render.mjs
```

This renders all 4 compositions. Short vertical takes ~5–10 min depending on machine. Output:
```
c:/tmp/promo-videos/klikniet-promo-short-vertical.mp4   ← Instagram target
c:/tmp/promo-videos/klikniet-promo-short-landscape.mp4
c:/tmp/promo-videos/klikniet-promo-full-vertical.mp4
c:/tmp/promo-videos/klikniet-promo-full-landscape.mp4
```

- [ ] **Step 2: Spot-check the output**

Play `klikniet-promo-short-vertical.mp4` in a media player. Confirm:
- Duration ~52s ✓
- Resolution 1080×1920 ✓
- Dark background throughout ✓
- Hook lines visible in first 3s ✓
- CTA visible in final scene ✓
- Audio plays (if music.mp3 was added) ✓

---

## Scroll distance tuning (post-render, optional)

If the scroll distances on scrollable scenes reveal too little or too much content, update `scrollPx` values in the `SCENES` array in `Main60s.tsx`:

| Scene | Current `scrollPx` | Increase if… | Decrease if… |
|-------|-----------|-------------|--------------|
| onboarding | 550 | Bottom content cut off | Scrolls past end of image |
| home | 700 | Bottom content cut off | Scrolls past end of image |
| link-result | 400 | Bottom content cut off | Scrolls past end of image |
| message-result | 350 | Bottom content cut off | Scrolls past end of image |
| emergency | 420 | Bottom content cut off | Scrolls past end of image |

After changing any value, re-render only the short vertical:
```bash
cd promo-demo/remotion && npx remotion render src/index.ts KlikNietPromoShort "c:/tmp/promo-videos/klikniet-promo-short-vertical.mp4"
```
