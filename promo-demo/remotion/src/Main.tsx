import { useCurrentFrame, useVideoConfig, AbsoluteFill, Audio, Img, staticFile, interpolate } from "remotion";

const TRANSITION_FRAMES = 15; // 0.5s cross-fade
const FPS = 30;

// ── Scene definitions ─────────────────────────────────────────────────────
const SCENES: { screenshot: string; holdFrames: number; text: string | false }[] = [
  // Intro
  { screenshot: "onboarding.png",     holdFrames: 240, text: false },
  // App flow
  { screenshot: "home.png",           holdFrames: 180, text: "Six essential scan tools" },
  { screenshot: "link-check.png",     holdFrames: 150, text: false },
  { screenshot: "link-result.png",    holdFrames: 180, text: "High-risk detection in seconds" },
  { screenshot: "message-check.png",  holdFrames: 150, text: false },
  { screenshot: "message-result.png", holdFrames: 180, text: "Checks urgency, links, and threats" },
  // Full tool coverage
  { screenshot: "number-check.png",   holdFrames: 120, text: false },
  { screenshot: "qr-check.png",       holdFrames: 120, text: false },
  { screenshot: "screenshot-check.png",holdFrames: 120, text: false },
  { screenshot: "email-header-check.png", holdFrames: 120, text: "SPF, DKIM and DMARC analysis" },
  // Results
  { screenshot: "number-result.png",      holdFrames: 150, text: false },
  { screenshot: "qr-result.png",          holdFrames: 150, text: "Safe QR codes verified" },
  { screenshot: "screenshot-result.png",  holdFrames: 150, text: false },
  { screenshot: "email-header-result.png",holdFrames: 180, text: "Authentication failures detected" },
  // Country alerts
  { screenshot: "belgium-alerts.png",     holdFrames: 150, text: "Official Benelux fraud alerts" },
  { screenshot: "netherlands-alerts.png", holdFrames: 120, text: false },
  { screenshot: "luxembourg-alerts.png",  holdFrames: 120, text: false },
  // Utility
  { screenshot: "profile.png",       holdFrames: 150, text: "Choose your country — no GPS" },
  { screenshot: "privacy.png",       holdFrames: 150, text: "Scan history stays on your device" },
  { screenshot: "emergency.png",     holdFrames: 180, text: "Emergency guidance when it matters" },
  // Closing
  { screenshot: "closing.png",       holdFrames: 210, text: "Beta testing now — Benelux" },
];

function getSceneFrames(): { startFrame: number; endFrame: number }[] {
  const result: { startFrame: number; endFrame: number }[] = [];
  let cursor = 0;
  for (const scene of SCENES) {
    result.push({ startFrame: cursor, endFrame: cursor + scene.holdFrames });
    cursor += scene.holdFrames - TRANSITION_FRAMES;
  }
  return result;
}
const SCENE_FRAMES = getSceneFrames();

// ── Design tokens ────────────────────────────────────────────────────────
const COLORS = {
  primary: "#004494",
  bg: "#f9f9ff",
  text: "#1a1b21",
  textMuted: "#737783",
};

// ── Background gradient ──────────────────────────────────────────────────
const Background = () => (
  <AbsoluteFill style={{
    background: `linear-gradient(160deg, ${COLORS.bg} 0%, ${COLORS.primary}08 40%, ${COLORS.bg} 100%)`,
  }} />
);

// ── Text overlay ─────────────────────────────────────────────────────────
const Overlay = ({ text, opacity }: { text: string; opacity: number }) => (
  <div style={{
    position: "absolute",
    bottom: 80,
    left: 0,
    right: 0,
    display: "flex",
    justifyContent: "center",
    opacity,
  }}>
    <div style={{
      background: "rgba(255,255,255,0.88)",
      backdropFilter: "blur(12px)",
      borderRadius: 24,
      padding: "20px 32px",
      maxWidth: "80%",
      textAlign: "center",
    }}>
      <p style={{
        margin: 0,
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 36,
        fontWeight: 600,
        color: COLORS.text,
        letterSpacing: "-0.01em",
      }}>
        {text}
      </p>
    </div>
  </div>
);

// ── Main composition ─────────────────────────────────────────────────────
export const Main = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill>
      <Background />

      {/* Optional: background audio */}
      {/* <Audio src={staticFile("music.mp3")} /> */}

      {SCENES.map((scene, i) => {
        const { startFrame, endFrame } = SCENE_FRAMES[i];
        if (frame < startFrame - TRANSITION_FRAMES) return null;
        if (frame > endFrame + TRANSITION_FRAMES) return null;

        // Opacity: 1 during hold, fades in/out during transition windows
        const fadeIn = i > 0
          ? interpolate(frame, [startFrame - TRANSITION_FRAMES, startFrame], [0, 1], { extrapolateRight: "clamp" })
          : 1;
        const fadeOut = i < SCENES.length - 1
          ? interpolate(frame, [endFrame - TRANSITION_FRAMES, endFrame], [1, 0], { extrapolateLeft: "clamp" })
          : 1;
        const opacity = Math.min(fadeIn, fadeOut);

        // Subtle scale up during hold
        const scale = interpolate(frame, [startFrame, endFrame], [0.96, 1], { extrapolateRight: "clamp", extrapolateLeft: "clamp" });

        return (
          <div key={i} style={{ position: "absolute", inset: 0, opacity }}>
            <div style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: `translate(-50%, -50%) scale(${scale})`,
            }}>
              <div style={{
                width: 390,
                borderRadius: 48,
                overflow: "hidden",
                boxShadow: "0 28px 80px rgba(0, 68, 148, 0.16)",
                border: "10px solid #10131a",
              }}>
                <Img src={staticFile(scene.screenshot)} style={{ width: 390, display: "block" }} />
              </div>
            </div>
            {scene.text && (
              <Overlay text={scene.text} opacity={Math.min(opacity, interpolate(frame, [startFrame + 30, startFrame + 60], [0, 1], { extrapolateRight: "clamp" }))} />
            )}
          </div>
        );
      })}

      {/* Logo watermark — top-left corner */}
      <div style={{ position: "absolute", top: 60, left: 60, opacity: 0.6 }}>
        <p style={{
          margin: 0,
          fontFamily: "Public Sans, system-ui, sans-serif",
          fontSize: 28,
          fontWeight: 700,
          color: COLORS.primary,
        }}>
          KlikNiet
        </p>
      </div>
    </AbsoluteFill>
  );
};
