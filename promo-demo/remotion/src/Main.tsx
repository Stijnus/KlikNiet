import {
  useCurrentFrame,
  useVideoConfig,
  AbsoluteFill,
  Img,
  staticFile,
  interpolate,
} from "remotion";

const TRANSITION_FRAMES = 15;

// ── Scene definitions ─────────────────────────────────────────────────────
const SCENES: { screenshot: string; holdFrames: number; text: string | false }[] = [
  // Intro
  {
    screenshot: "onboarding.png",
    holdFrames: 240,
    text: false,
  },

  // App flow
  {
    screenshot: "home.png",
    holdFrames: 180,
    text: "Scan links, messages, QR codes and more",
  },
  {
    screenshot: "link-check.png",
    holdFrames: 150,
    text: false,
  },
  {
    screenshot: "link-result.png",
    holdFrames: 180,
    text: "Know the risk before you click",
  },
  {
    screenshot: "message-check.png",
    holdFrames: 150,
    text: false,
  },
  {
    screenshot: "message-result.png",
    holdFrames: 180,
    text: "Detect pressure, fake links and red flags",
  },

  // Full tool coverage
  {
    screenshot: "number-check.png",
    holdFrames: 120,
    text: false,
  },
  {
    screenshot: "qr-check.png",
    holdFrames: 120,
    text: false,
  },
  {
    screenshot: "screenshot-check.png",
    holdFrames: 120,
    text: false,
  },
  {
    screenshot: "email-header-check.png",
    holdFrames: 120,
    text: "Analyze SPF, DKIM and DMARC signals",
  },

  // Results
  {
    screenshot: "number-result.png",
    holdFrames: 150,
    text: "Check suspicious phone numbers",
  },
  {
    screenshot: "qr-result.png",
    holdFrames: 150,
    text: "Verify QR codes before you scan",
  },
  {
    screenshot: "screenshot-result.png",
    holdFrames: 150,
    text: "Review suspicious screenshots",
  },
  {
    screenshot: "email-header-result.png",
    holdFrames: 180,
    text: "Spot authentication failures fast",
  },

  // Country alerts
  {
    screenshot: "belgium-alerts.png",
    holdFrames: 150,
    text: "Fraud alerts for Belgium and beyond",
  },
  {
    screenshot: "netherlands-alerts.png",
    holdFrames: 120,
    text: false,
  },
  {
    screenshot: "luxembourg-alerts.png",
    holdFrames: 120,
    text: false,
  },

  // Utility
  {
    screenshot: "profile.png",
    holdFrames: 150,
    text: "Choose your country — no GPS needed",
  },
  {
    screenshot: "privacy.png",
    holdFrames: 150,
    text: "Your scan history stays on your device",
  },
  {
    screenshot: "emergency.png",
    holdFrames: 180,
    text: "Clear steps when something feels wrong",
  },

  // Closing
  {
    screenshot: "closing.png",
    holdFrames: 210,
    text: "Join the beta — Benelux",
  },
];

function getSceneFrames(): { startFrame: number; endFrame: number }[] {
  const result: { startFrame: number; endFrame: number }[] = [];
  let cursor = 0;

  for (const scene of SCENES) {
    result.push({
      startFrame: cursor,
      endFrame: cursor + scene.holdFrames,
    });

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
  <AbsoluteFill
    style={{
      background: `linear-gradient(160deg, ${COLORS.bg} 0%, ${COLORS.primary}08 40%, ${COLORS.bg} 100%)`,
    }}
  />
);

// ── Progress bar ─────────────────────────────────────────────────────────
const ProgressBar = ({
  frame,
  durationInFrames,
}: {
  frame: number;
  durationInFrames: number;
}) => {
  const progress = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        top: 36,
        left: "50%",
        transform: "translateX(-50%)",
        width: 620,
        height: 8,
        borderRadius: 999,
        background: "rgba(0,68,148,0.14)",
        overflow: "hidden",
        zIndex: 50,
      }}
    >
      <div
        style={{
          width: `${progress * 100}%`,
          height: "100%",
          borderRadius: 999,
          background: "linear-gradient(90deg, #004494, #7ab8ff)",
        }}
      />
    </div>
  );
};

// ── Text overlay ─────────────────────────────────────────────────────────
const Overlay = ({ text, opacity }: { text: string; opacity: number }) => (
  <div
    style={{
      position: "absolute",
      bottom: 80,
      left: 0,
      right: 0,
      display: "flex",
      justifyContent: "center",
      opacity,
    }}
  >
    <div
      style={{
        background: "rgba(255,255,255,0.9)",
        backdropFilter: "blur(14px)",
        borderRadius: 28,
        padding: "22px 36px",
        maxWidth: "82%",
        textAlign: "center",
        boxShadow: "0 20px 60px rgba(0, 68, 148, 0.16)",
      }}
    >
      <p
        style={{
          margin: "0 0 8px",
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 22,
          fontWeight: 700,
          color: COLORS.primary,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
        }}
      >
        KlikNiet
      </p>

      <p
        style={{
          margin: 0,
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 38,
          fontWeight: 650,
          color: COLORS.text,
          letterSpacing: "-0.02em",
          lineHeight: 1.16,
        }}
      >
        {text}
      </p>
    </div>
  </div>
);

// ── Main composition ─────────────────────────────────────────────────────
export const Main = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill>
      <Background />

      {SCENES.map((scene, i) => {
        const { startFrame, endFrame } = SCENE_FRAMES[i];
        const isClosing = i === SCENES.length - 1;

        if (frame < startFrame - TRANSITION_FRAMES) return null;
        if (!isClosing && frame > endFrame + TRANSITION_FRAMES) return null;

        const fadeIn =
          i > 0
            ? interpolate(
                frame,
                [startFrame - TRANSITION_FRAMES, startFrame + TRANSITION_FRAMES],
                [0, 1],
                {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                },
              )
            : 1;

        const fadeOut =
          i < SCENES.length - 1
            ? interpolate(
                frame,
                [endFrame - 2 * TRANSITION_FRAMES, endFrame],
                [1, 0],
                {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                },
              )
            : 1;

        const opacity = Math.min(fadeIn, fadeOut);

        const scale = interpolate(frame, [startFrame, endFrame], [0.96, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

        const textOpacity = scene.text
          ? Math.min(
              opacity,
              interpolate(frame, [startFrame + 30, startFrame + 60], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            )
          : 0;

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              inset: 0,
              opacity,
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: `translate(-50%, -50%) scale(${scale})`,
              }}
            >
              <div
                style={{
                  width: 390,
                  borderRadius: 48,
                  overflow: "hidden",
                  boxShadow: "0 28px 80px rgba(0, 68, 148, 0.16)",
                  border: "10px solid #10131a",
                  background: "#10131a",
                }}
              >
                <Img
                  src={staticFile(scene.screenshot)}
                  style={{
                    width: 390,
                    display: "block",
                  }}
                />
              </div>
            </div>

            {scene.text && <Overlay text={scene.text} opacity={textOpacity} />}
          </div>
        );
      })}

      <ProgressBar frame={frame} durationInFrames={durationInFrames} />

      {/* Logo watermark — top-left corner */}
      <div
        style={{
          position: "absolute",
          top: 60,
          left: 60,
          display: "flex",
          alignItems: "center",
          gap: 12,
          opacity: 0.72,
          zIndex: 60,
        }}
      >
        <Img
          src={staticFile("icon-transparent.png")}
          style={{
            width: 52,
            height: 52,
            borderRadius: 12,
          }}
        />

        <p
          style={{
            margin: 0,
            fontFamily: "Public Sans, system-ui, sans-serif",
            fontSize: 28,
            fontWeight: 700,
            color: COLORS.primary,
          }}
        >
          KlikNiet
        </p>
      </div>
    </AbsoluteFill>
  );
};