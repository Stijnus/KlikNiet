import {
  useCurrentFrame,
  useVideoConfig,
  AbsoluteFill,
  Img,
  staticFile,
  interpolate,
} from "remotion";

const TRANSITION_FRAMES = 15;

interface FullScene {
  screenshot: string;
  holdFrames: number;
  eyebrow?: string;
  text: string | false;
  isClosing?: boolean;
}

const SCENES: FullScene[] = [
  { screenshot: "onboarding.png", holdFrames: 180, eyebrow: "Welcome", text: "Check first, then click." },
  { screenshot: "home.png", holdFrames: 165, eyebrow: "Universal Input", text: "Scan links, messages, numbers & QR codes" },
  { screenshot: "link-check.png", holdFrames: 120, text: false },
  { screenshot: "link-result.png", holdFrames: 165, eyebrow: "Link Check", text: "Know the risk before you click" },
  { screenshot: "message-check.png", holdFrames: 120, text: false },
  { screenshot: "message-result.png", holdFrames: 165, eyebrow: "Message Check", text: "Spot urgency, fake links & impersonation" },
  { screenshot: "number-check.png", holdFrames: 110, text: false },
  { screenshot: "number-result.png", holdFrames: 135, eyebrow: "Phone Check", text: "Verify unfamiliar callers safely" },
  { screenshot: "qr-check.png", holdFrames: 110, text: false },
  { screenshot: "qr-result.png", holdFrames: 135, eyebrow: "QR Check", text: "Inspect QR payloads without opening them" },
  { screenshot: "screenshot-check.png", holdFrames: 135, eyebrow: "Screenshot OCR", text: "On-device OCR + guided phishing checklist" },
  { screenshot: "email-header-check.png", holdFrames: 150, eyebrow: "Forward-to-Scan", text: "Analyze SPF, DKIM, DMARC & relay IPs" },
  { screenshot: "belgium-alerts.png", holdFrames: 135, eyebrow: "Benelux Alerts", text: "Belgium: Safeonweb, FSMA & GBA" },
  { screenshot: "netherlands-alerts.png", holdFrames: 120, eyebrow: "Benelux Alerts", text: "Netherlands: Politie & Fraudehelpdesk" },
  { screenshot: "luxembourg-alerts.png", holdFrames: 120, eyebrow: "Benelux Alerts", text: "Luxembourg: GOVCERT.LU & BEE SECURE" },
  { screenshot: "family-safety.png", holdFrames: 135, eyebrow: "Family Safety", text: "Local codeword & 5 anti-scam rules" },
  { screenshot: "quiz.png", holdFrames: 125, eyebrow: "Practice Quiz", text: "Learn to spot real phishing tricks" },
  { screenshot: "privacy.png", holdFrames: 135, eyebrow: "Privacy First", text: "No account · history stays on your device" },
  { screenshot: "emergency.png", holdFrames: 165, eyebrow: "Emergency Triage", text: "Calm, step-by-step recovery — offline" },
  { screenshot: "home-dark.png", holdFrames: 135, eyebrow: "Dark Mode", text: "Deep Pine Night appearance built in" },
  { screenshot: "home-dark.png", holdFrames: 180, text: false, isClosing: true },
];

function getSceneFrames() {
  const result: { startFrame: number; endFrame: number }[] = [];
  let cursor = 0;
  for (const scene of SCENES) {
    result.push({ startFrame: cursor, endFrame: cursor + scene.holdFrames });
    cursor += scene.holdFrames - TRANSITION_FRAMES;
  }
  return result;
}

const SCENE_FRAMES = getSceneFrames();
export const FULL_DURATION_FRAMES = SCENE_FRAMES[SCENE_FRAMES.length - 1].endFrame;

const FONT_FACE_CSS = `
  @font-face { font-family: "PublicSans"; src: url("${staticFile("fonts/PublicSans_500Medium.ttf")}") format("truetype"); font-weight: 500; font-style: normal; }
  @font-face { font-family: "PublicSans"; src: url("${staticFile("fonts/PublicSans_600SemiBold.ttf")}") format("truetype"); font-weight: 600; font-style: normal; }
  @font-face { font-family: "PublicSans"; src: url("${staticFile("fonts/PublicSans_700Bold.ttf")}") format("truetype"); font-weight: 700; font-style: normal; }
  @font-face { font-family: "Newsreader"; src: url("${staticFile("fonts/Newsreader_400Regular_Italic.ttf")}") format("truetype"); font-weight: 400; font-style: italic; }
  @font-face { font-family: "Inter"; src: url("${staticFile("fonts/Inter_500Medium.ttf")}") format("truetype"); font-weight: 500; font-style: normal; }
  @font-face { font-family: "Inter"; src: url("${staticFile("fonts/Inter_600SemiBold.ttf")}") format("truetype"); font-weight: 600; font-style: normal; }
  @font-face { font-family: "Inter"; src: url("${staticFile("fonts/Inter_700Bold.ttf")}") format("truetype"); font-weight: 700; font-style: normal; }
`;

const COLORS = {
  bg: "#EDF3EF",
  pine: "#06231F",
  jade: "#0A6B4B",
  mint: "#2EE6A0",
  textSoft: "#354F47",
};

const Background = () => (
  <AbsoluteFill
    style={{
      background: `
        radial-gradient(circle at 12% 16%, rgba(46,230,160,0.22) 0%, rgba(46,230,160,0) 48%),
        radial-gradient(circle at 88% 82%, rgba(255,138,91,0.20) 0%, rgba(255,138,91,0) 44%),
        linear-gradient(160deg, ${COLORS.bg} 0%, #E1EFE8 55%, ${COLORS.bg} 100%)
      `,
    }}
  />
);

const ProgressBar = ({
  frame,
  durationInFrames,
  onDark,
}: {
  frame: number;
  durationInFrames: number;
  onDark: boolean;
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
        background: onDark ? "rgba(255,255,255,0.16)" : "rgba(6,35,31,0.12)",
        overflow: "hidden",
        zIndex: 50,
      }}
    >
      <div
        style={{
          width: `${progress * 100}%`,
          height: "100%",
          borderRadius: 999,
          background: `linear-gradient(90deg, ${COLORS.jade}, ${COLORS.mint})`,
        }}
      />
    </div>
  );
};

const Overlay = ({
  eyebrow,
  text,
  opacity,
  landscape,
}: {
  eyebrow?: string;
  text: string;
  opacity: number;
  landscape: boolean;
}) => (
  <div
    style={{
      position: "absolute",
      bottom: landscape ? 54 : 84,
      left: landscape ? undefined : 0,
      right: landscape ? 88 : 0,
      top: landscape ? "50%" : undefined,
      transform: landscape ? "translateY(-50%)" : undefined,
      display: "flex",
      justifyContent: landscape ? "flex-start" : "center",
      width: landscape ? 660 : "100%",
      opacity,
      zIndex: 40,
    }}
  >
    <div
      style={{
        background: "rgba(255,255,255,0.92)",
        border: "1px solid rgba(6,35,31,0.08)",
        borderRadius: 30,
        padding: landscape ? "34px 40px" : "24px 38px",
        maxWidth: landscape ? "100%" : "84%",
        textAlign: landscape ? "left" : "center",
        boxShadow: "0 24px 60px rgba(6,35,31,0.12)",
      }}
    >
      <p
        style={{
          margin: "0 0 10px",
          fontFamily: "Inter, sans-serif",
          fontSize: 20,
          fontWeight: 700,
          color: COLORS.jade,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
        }}
      >
        {eyebrow ?? "KlikNiet"}
      </p>
      <p
        style={{
          margin: 0,
          fontFamily: "PublicSans, sans-serif",
          fontSize: landscape ? 48 : 38,
          fontWeight: 600,
          color: COLORS.pine,
          letterSpacing: "-0.02em",
          lineHeight: 1.14,
        }}
      >
        {text}
      </p>
    </div>
  </div>
);

export const Main = () => {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();
  const landscape = width > height;
  const phoneW = landscape ? 390 : 540;
  const closingStart = SCENE_FRAMES[SCENE_FRAMES.length - 1].startFrame;
  const onDarkClosing = frame >= closingStart - Math.floor(TRANSITION_FRAMES / 2);

  return (
    <AbsoluteFill>
      <style>{FONT_FACE_CSS}</style>
      <Background />

      {SCENES.map((scene, i) => {
        const { startFrame, endFrame } = SCENE_FRAMES[i];
        const isClosing = Boolean(scene.isClosing);

        if (frame < startFrame - TRANSITION_FRAMES) return null;
        if (!isClosing && frame > endFrame + TRANSITION_FRAMES) return null;

        const fadeIn =
          i > 0
            ? interpolate(frame, [startFrame - TRANSITION_FRAMES, startFrame + TRANSITION_FRAMES], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 1;
        const fadeOut =
          i < SCENES.length - 1
            ? interpolate(frame, [endFrame - TRANSITION_FRAMES, endFrame], [1, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 1;
        const opacity = Math.min(fadeIn, fadeOut);
        const scale = interpolate(frame, [startFrame, endFrame], [0.96, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const textFadeIn = interpolate(frame, [startFrame + 6, startFrame + 20], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const textFadeOut =
          i < SCENES.length - 1
            ? interpolate(
                frame,
                [endFrame - TRANSITION_FRAMES - 8, endFrame - TRANSITION_FRAMES],
                [1, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              )
            : 1;
        const textOpacity = scene.text ? Math.min(opacity, textFadeIn, textFadeOut) : 0;

        if (isClosing) {
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                inset: 0,
                opacity,
                background: "linear-gradient(160deg, #051613 0%, #0D3B32 100%)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 28,
                textAlign: "center",
                zIndex: 45,
              }}
            >
              <Img src={staticFile("icon-dark.png")} style={{ width: 170, height: 170, borderRadius: 40, boxShadow: "0 24px 64px rgba(0,0,0,0.45)" }} />
              <p style={{ margin: 0, fontFamily: "PublicSans, sans-serif", fontSize: landscape ? 96 : 104, fontWeight: 700, color: "#FFFFFF", letterSpacing: "-0.04em", lineHeight: 1 }}>
                KlikNiet
              </p>
              <p style={{ margin: 0, fontFamily: "PublicSans, sans-serif", fontSize: landscape ? 44 : 42, fontWeight: 500, color: "#CFEFE5" }}>
                Check first, <span style={{ fontFamily: "Newsreader, serif", fontStyle: "italic", fontWeight: 400, color: "#7AECC0" }}>then click.</span>
              </p>
              <div style={{ padding: "18px 36px", borderRadius: 999, background: "linear-gradient(90deg, #2EE6A0, #7AECC0)" }}>
                <span style={{ fontFamily: "Inter, sans-serif", fontSize: 30, fontWeight: 700, color: COLORS.pine }}>
                  iOS · Android · Web · BE · NL · LU
                </span>
              </div>
              <p style={{ margin: 0, fontFamily: "Inter, sans-serif", fontSize: 24, fontWeight: 500, color: "rgba(207,239,229,0.72)" }}>
                github.com/Stijnus/KlikNiet
              </p>
            </div>
          );
        }

        return (
          <div key={i} style={{ position: "absolute", inset: 0, opacity }}>
            <div
              style={{
                position: "absolute",
                top: landscape ? "52%" : "46%",
                left: landscape && scene.text ? "30%" : "50%",
                transform: `translate(-50%, -50%) scale(${scale})`,
              }}
            >
              <div
                style={{
                  width: phoneW,
                  borderRadius: landscape ? 48 : 60,
                  overflow: "hidden",
                  boxShadow: "0 30px 80px rgba(6,35,31,0.20)",
                  border: "10px solid #0C1F1C",
                  background: "#0C1F1C",
                }}
              >
                <Img src={staticFile(scene.screenshot)} style={{ width: phoneW, display: "block" }} />
              </div>
            </div>
            {scene.text && <Overlay eyebrow={scene.eyebrow} text={scene.text} opacity={textOpacity} landscape={landscape} />}
          </div>
        );
      })}

      <ProgressBar frame={frame} durationInFrames={durationInFrames} onDark={onDarkClosing} />

      <div
        style={{
          position: "absolute",
          top: 56,
          left: 56,
          display: "flex",
          alignItems: "center",
          gap: 12,
          opacity: 0.92,
          zIndex: 60,
        }}
      >
        <Img src={staticFile("icon-dark.png")} style={{ width: 48, height: 48, borderRadius: 12 }} />
        <p
          style={{
            margin: 0,
            fontFamily: "PublicSans, sans-serif",
            fontSize: 28,
            fontWeight: 700,
            color: onDarkClosing ? "#EDF3EF" : COLORS.pine,
            letterSpacing: "-0.02em",
          }}
        >
          KlikNiet
        </p>
      </div>
    </AbsoluteFill>
  );
};
