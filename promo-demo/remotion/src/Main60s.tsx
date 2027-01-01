import type { ReactNode } from "react";
import {
  useCurrentFrame,
  useVideoConfig,
  AbsoluteFill,
  Img,
  staticFile,
  interpolate,
  spring,
} from "remotion";

const TRANSITION_FRAMES = 15;
const HOOK_FRAMES = 90;
const SPRING_CONFIG = { damping: 14, stiffness: 200, mass: 0.8 };
const TEXT_SPRING_CONFIG = { damping: 14, stiffness: 220, mass: 0.8 };

const PHONE_WIDTH = 660;
const PHONE_VIEWPORT_HEIGHT = Math.round((PHONE_WIDTH * 844) / 390);

type EntryType = "scale" | "left" | "right" | "bottom";

interface Scene {
  screenshot: string;
  holdFrames: number;
  text: string | false;
  eyebrow?: string;
  entry: EntryType;
  fullScreenshot?: string;
  scrollPx?: number;
  isClosing?: boolean;
}

const SCENES: Scene[] = [
  {
    screenshot: "onboarding.png",
    holdFrames: 135,
    eyebrow: "Dutch-first · Benelux",
    text: "Stay calm before you click",
    entry: "scale",
  },
  {
    screenshot: "home.png",
    holdFrames: 210,
    eyebrow: "Universal Smart Input",
    text: "Links, messages, numbers & QR in one box",
    entry: "bottom",
    fullScreenshot: "home-full.png",
    scrollPx: 687,
  },
  {
    screenshot: "link-check.png",
    holdFrames: 95,
    eyebrow: "Link Check",
    text: false,
    entry: "left",
  },
  {
    screenshot: "link-result.png",
    holdFrames: 225,
    eyebrow: "Clear Verdict",
    text: "Know the exact risk before you tap",
    entry: "right",
    fullScreenshot: "link-result-full.png",
    scrollPx: 1429,
  },
  {
    screenshot: "message-check.png",
    holdFrames: 95,
    eyebrow: "Message Check",
    text: false,
    entry: "left",
  },
  {
    screenshot: "message-result.png",
    holdFrames: 210,
    eyebrow: "Scam Signals",
    text: "Spot urgency, fake links & impersonation",
    entry: "right",
    fullScreenshot: "message-result-full.png",
    scrollPx: 1429,
  },
  {
    screenshot: "belgium-alerts.png",
    holdFrames: 85,
    eyebrow: "Live Benelux Alerts",
    text: "Belgium: Safeonweb, FSMA & GBA",
    entry: "bottom",
  },
  {
    screenshot: "netherlands-alerts.png",
    holdFrames: 85,
    eyebrow: "Live Benelux Alerts",
    text: "Netherlands: Politie & Fraudehelpdesk",
    entry: "right",
  },
  {
    screenshot: "luxembourg-alerts.png",
    holdFrames: 85,
    eyebrow: "Live Benelux Alerts",
    text: "Luxembourg: GOVCERT.LU & BEE SECURE",
    entry: "left",
  },
  {
    screenshot: "family-safety.png",
    holdFrames: 115,
    eyebrow: "Family Safety",
    text: "Local codeword & 5 anti-scam rules",
    entry: "right",
  },
  {
    screenshot: "quiz.png",
    holdFrames: 105,
    eyebrow: "Practice Quiz",
    text: "Train your eye on real scam patterns",
    entry: "left",
  },
  {
    screenshot: "emergency.png",
    holdFrames: 210,
    eyebrow: "Emergency Triage",
    text: "Already clicked? Calm steps, offline",
    entry: "bottom",
    fullScreenshot: "emergency-full.png",
    scrollPx: 838,
  },
  {
    screenshot: "home-dark.png",
    holdFrames: 240,
    text: false,
    entry: "scale",
    isClosing: true,
  },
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
export const SHORT_DURATION_FRAMES = SCENE_FRAMES[SCENE_FRAMES.length - 1].endFrame;

const FONT_FACE_CSS = `
  @font-face { font-family: "PublicSans"; src: url("${staticFile("fonts/PublicSans_500Medium.ttf")}") format("truetype"); font-weight: 500; font-style: normal; }
  @font-face { font-family: "PublicSans"; src: url("${staticFile("fonts/PublicSans_600SemiBold.ttf")}") format("truetype"); font-weight: 600; font-style: normal; }
  @font-face { font-family: "PublicSans"; src: url("${staticFile("fonts/PublicSans_700Bold.ttf")}") format("truetype"); font-weight: 700; font-style: normal; }
  @font-face { font-family: "Newsreader"; src: url("${staticFile("fonts/Newsreader_400Regular_Italic.ttf")}") format("truetype"); font-weight: 400; font-style: italic; }
  @font-face { font-family: "Inter"; src: url("${staticFile("fonts/Inter_400Regular.ttf")}") format("truetype"); font-weight: 400; font-style: normal; }
  @font-face { font-family: "Inter"; src: url("${staticFile("fonts/Inter_500Medium.ttf")}") format("truetype"); font-weight: 500; font-style: normal; }
  @font-face { font-family: "Inter"; src: url("${staticFile("fonts/Inter_600SemiBold.ttf")}") format("truetype"); font-weight: 600; font-style: normal; }
  @font-face { font-family: "Inter"; src: url("${staticFile("fonts/Inter_700Bold.ttf")}") format("truetype"); font-weight: 700; font-style: normal; }
`;

const Background = ({
  frame,
  durationInFrames,
}: {
  frame: number;
  durationInFrames: number;
}) => {
  const y = interpolate(frame, [0, durationInFrames], [18, 52], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: `
          radial-gradient(circle at 82% 86%, rgba(255,138,91,0.16) 0%, rgba(255,138,91,0) 42%),
          radial-gradient(ellipse at 50% ${y}%, #0F473B 0%, #061A17 52%, #030D0B 100%)
        `,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "radial-gradient(rgba(255,255,255,0.06) 1.5px, transparent 1.5px)",
          backgroundSize: "34px 34px",
        }}
      />
    </AbsoluteFill>
  );
};

const ProgressBar = ({
  frame,
  durationInFrames,
}: {
  frame: number;
  durationInFrames: number;
}) => {
  const progress = interpolate(frame, [HOOK_FRAMES, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        top: 38,
        left: "50%",
        transform: "translateX(-50%)",
        width: 640,
        height: 8,
        borderRadius: 999,
        background: "rgba(255,255,255,0.14)",
        overflow: "hidden",
        zIndex: 100,
      }}
    >
      <div
        style={{
          width: `${progress * 100}%`,
          height: "100%",
          borderRadius: 999,
          background: "linear-gradient(90deg, #2EE6A0, #7AECC0)",
          boxShadow: "0 0 20px rgba(46,230,160,0.6)",
        }}
      />
    </div>
  );
};

const SvgIcon = ({
  children,
  size = 28,
}: {
  children: ReactNode;
  size?: number;
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const ShieldIcon = ({ size = 28, color = "#7AECC0" }: { size?: number; color?: string }) => (
  <SvgIcon size={size}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke={color} strokeWidth="2.1" />
    <path d="m9 12 2 2 4-4" stroke={color} strokeWidth="2.1" />
  </SvgIcon>
);

const LinkIcon = ({ size = 28, color = "#7AECC0" }: { size?: number; color?: string }) => (
  <SvgIcon size={size}>
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" stroke={color} strokeWidth="2.1" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" stroke={color} strokeWidth="2.1" />
  </SvgIcon>
);

const MessageIcon = ({ size = 28, color = "#7AECC0" }: { size?: number; color?: string }) => (
  <SvgIcon size={size}>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke={color} strokeWidth="2.1" />
  </SvgIcon>
);

const BellIcon = ({ size = 28, color = "#7AECC0" }: { size?: number; color?: string }) => (
  <SvgIcon size={size}>
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" stroke={color} strokeWidth="2.1" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" stroke={color} strokeWidth="2.1" />
  </SvgIcon>
);

const LockIcon = ({ size = 28, color = "#7AECC0" }: { size?: number; color?: string }) => (
  <SvgIcon size={size}>
    <rect x="4" y="11" width="16" height="10" rx="2" stroke={color} strokeWidth="2.1" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke={color} strokeWidth="2.1" />
  </SvgIcon>
);

const PhishingSmsScene = ({ frame, fps }: { frame: number; fps: number }) => {
  if (frame >= HOOK_FRAMES) return null;

  const phoneFadeIn = interpolate(frame, [0, 8], [0.4, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const phoneFadeOut = interpolate(frame, [78, HOOK_FRAMES], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const phoneOpacity = Math.min(phoneFadeIn, phoneFadeOut);

  const smsSpring = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 16, stiffness: 180, mass: 0.9 },
  });
  const smsY = interpolate(smsSpring, [0, 1], [-80, 0]);
  const smsOpacity = interpolate(smsSpring, [0, 0.5, 1], [0, 0.7, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const urlPulse = 0.8 + 0.2 * (0.5 + 0.5 * Math.sin((frame * Math.PI) / 14));

  return (
    <div
      style={{
        position: "absolute",
        top: "56%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        opacity: phoneOpacity,
        zIndex: 30,
      }}
    >
      <div
        style={{
          width: PHONE_WIDTH,
          height: 980,
          borderRadius: 72,
          background: "linear-gradient(180deg, #0D2924 0%, #04100E 100%)",
          boxShadow: "0 0 120px rgba(46,230,160,0.16), 0 40px 100px rgba(0,0,0,0.6)",
          overflow: "hidden",
          position: "relative",
          border: "10px solid #183C36",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 30,
            left: 50,
            right: 50,
            display: "flex",
            justifyContent: "space-between",
            color: "#EDF3EF",
            fontFamily: "Inter, sans-serif",
            fontSize: 22,
            fontWeight: 600,
          }}
        >
          <span>9:41</span>
          <span>5G</span>
        </div>

        <div
          style={{
            position: "absolute",
            top: 120,
            left: 30,
            right: 30,
            background: "rgba(237,243,239,0.97)",
            borderRadius: 30,
            padding: "24px 26px",
            boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
            opacity: smsOpacity,
            transform: `translateY(${smsY}px)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: "#0A6B4B",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#FFFFFF",
                  fontFamily: "Inter, sans-serif",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                SMS
              </div>
              <span style={{ fontFamily: "Inter, sans-serif", fontSize: 20, fontWeight: 700, color: "#06231F" }}>
                bpost-info-alert
              </span>
            </div>
            <span style={{ fontFamily: "Inter, sans-serif", fontSize: 15, fontWeight: 500, color: "#526860" }}>
              now
            </span>
          </div>

          <p
            style={{
              margin: "0 0 8px",
              fontFamily: "Inter, sans-serif",
              fontSize: 24,
              fontWeight: 600,
              color: "#06231F",
              lineHeight: 1.32,
            }}
          >
            Parcel held due to €2.40 customs fee. Pay within 12h:
          </p>
          <p style={{ margin: 0, fontFamily: "Inter, sans-serif", fontSize: 22, fontWeight: 700, color: "#A61B1B", textDecoration: "underline", opacity: urlPulse }}>
            http://bpost-pakket-verificatie.xyz/login
          </p>
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 120,
            left: 50,
            right: 50,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              padding: "14px 26px",
              borderRadius: 999,
              background: "rgba(255,138,91,0.18)",
              border: "1px solid rgba(255,138,91,0.45)",
              color: "#FFB08E",
              fontFamily: "Inter, sans-serif",
              fontSize: 22,
              fontWeight: 600,
            }}
          >
            Don&apos;t click — scan it first.
          </div>
        </div>
      </div>
    </div>
  );
};

const HOOK_LINES = [
  { text: "Scammers look", accent: "real now.", inFrame: 0, outFrame: 32 },
  { text: "One tap can", accent: "cost you.", inFrame: 26, outFrame: 58 },
  { text: "Check first,", accent: "then click.", inFrame: 52, outFrame: 89 },
];

const HookSequence = ({ frame, fps }: { frame: number; fps: number }) => {
  if (frame >= HOOK_FRAMES) return null;

  return (
    <>
      {HOOK_LINES.map((line, i) => {
        const fadeIn = interpolate(frame, [line.inFrame, line.inFrame + 8], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const fadeOut = interpolate(frame, [line.outFrame - 8, line.outFrame], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const opacity = Math.min(fadeIn, fadeOut);
        if (opacity <= 0) return null;

        const slideSpring = spring({
          frame: Math.max(0, frame - line.inFrame),
          fps,
          config: TEXT_SPRING_CONFIG,
        });
        const translateY = interpolate(slideSpring, [0, 1], [28, 0]);

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              top: 168,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              opacity,
              transform: `translateY(${translateY}px)`,
              zIndex: 60,
            }}
          >
            <p
              style={{
                margin: 0,
                fontFamily: "PublicSans, sans-serif",
                fontSize: 70,
                fontWeight: 700,
                color: "#FFFFFF",
                letterSpacing: "-0.03em",
                textAlign: "center",
                maxWidth: "86%",
                lineHeight: 1.08,
                textShadow: "0 8px 30px rgba(0,0,0,0.5)",
              }}
            >
              {line.text}{" "}
              <span style={{ fontFamily: "Newsreader, serif", fontStyle: "italic", fontWeight: 400, color: "#7AECC0" }}>
                {line.accent}
              </span>
            </p>
          </div>
        );
      })}
    </>
  );
};

const Overlay = ({
  eyebrow,
  text,
  opacity,
  frame,
  startFrame,
  fps,
}: {
  eyebrow?: string;
  text: string;
  opacity: number;
  frame: number;
  startFrame: number;
  fps: number;
}) => {
  const textSpring = spring({
    frame: Math.max(0, frame - (startFrame + 8)),
    fps,
    config: TEXT_SPRING_CONFIG,
  });
  const textY = interpolate(textSpring, [0, 1], [24, 0]);

  return (
    <div
      style={{
        position: "absolute",
        bottom: 84,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        opacity,
        transform: `translateY(${textY}px)`,
        zIndex: 80,
      }}
    >
      <div
        style={{
          background: "rgba(6, 26, 23, 0.88)",
          border: "1px solid rgba(46, 230, 160, 0.30)",
          borderRadius: 30,
          padding: "22px 38px",
          maxWidth: "86%",
          textAlign: "center",
          boxShadow: "0 24px 60px rgba(0,0,0,0.48)",
        }}
      >
        <p
          style={{
            margin: "0 0 8px",
            fontFamily: "Inter, sans-serif",
            fontSize: 20,
            fontWeight: 700,
            color: "#7AECC0",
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
            fontSize: 38,
            fontWeight: 600,
            color: "#EDF3EF",
            letterSpacing: "-0.02em",
            lineHeight: 1.15,
          }}
        >
          {text}
        </p>
      </div>
    </div>
  );
};

const BenefitLine = ({
  frame,
  start,
  end,
  y,
  text,
  icon,
}: {
  frame: number;
  start: number;
  end: number;
  y: number;
  text: string;
  icon: ReactNode;
}) => {
  const opacity = Math.min(
    interpolate(frame, [start, start + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(frame, [end - 12, end], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  if (opacity <= 0) return null;

  const x = interpolate(frame, [start, start + 14], [24, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        top: y,
        left: 96,
        right: 96,
        display: "flex",
        alignItems: "center",
        gap: 20,
        opacity,
        transform: `translateX(${x}px)`,
      }}
    >
      <div
        style={{
          width: 58,
          height: 58,
          borderRadius: 18,
          background: "rgba(46,230,160,0.14)",
          border: "1px solid rgba(46,230,160,0.34)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <span
        style={{
          fontFamily: "PublicSans, sans-serif",
          fontSize: 38,
          fontWeight: 600,
          color: "#EDF3EF",
          letterSpacing: "-0.02em",
        }}
      >
        {text}
      </span>
    </div>
  );
};

const CtaOverlay = ({
  opacity,
  frame,
  startFrame,
  fps,
}: {
  opacity: number;
  frame: number;
  startFrame: number;
  fps: number;
}) => {
  const ctaSpring = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: TEXT_SPRING_CONFIG,
  });
  const ctaY = interpolate(ctaSpring, [0, 1], [40, 0]);
  const rel = frame - startFrame;

  const block1Start = 6;
  const block2Start = 72;
  const block3Start = 136;

  const title1Opacity = Math.min(
    interpolate(rel, [block1Start, block1Start + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(rel, [block2Start - 10, block2Start + 4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const title2Opacity = Math.min(
    interpolate(rel, [block2Start, block2Start + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(rel, [block3Start - 10, block3Start + 4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const finalOpacity = interpolate(rel, [block3Start, block3Start + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const buttonPulse = 0.5 + 0.5 * Math.sin(frame / 8);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity,
        transform: `translateY(${ctaY}px)`,
        zIndex: 95,
      }}
    >
      <div style={{ position: "absolute", inset: 0 }}>
        <div style={{ position: "absolute", top: 440, left: 60, right: 60, textAlign: "center", opacity: title1Opacity }}>
          <p style={{ margin: 0, fontFamily: "PublicSans, sans-serif", fontSize: 64, fontWeight: 700, color: "#FFFFFF", letterSpacing: "-0.03em" }}>
            Built for <span style={{ fontFamily: "Newsreader, serif", fontStyle: "italic", fontWeight: 400, color: "#7AECC0" }}>real-world</span> scams.
          </p>
        </div>

        <div style={{ position: "absolute", top: 440, left: 60, right: 60, textAlign: "center", opacity: title2Opacity }}>
          <p style={{ margin: 0, fontFamily: "PublicSans, sans-serif", fontSize: 64, fontWeight: 700, color: "#FFFFFF", letterSpacing: "-0.03em" }}>
            Private. <span style={{ fontFamily: "Newsreader, serif", fontStyle: "italic", fontWeight: 400, color: "#7AECC0" }}>On-device first.</span>
          </p>
        </div>

        <BenefitLine frame={rel} start={block1Start + 12} end={block2Start + 2} y={590} text="Check links, messages & QR codes" icon={<LinkIcon />} />
        <BenefitLine frame={rel} start={block1Start + 22} end={block2Start + 2} y={688} text="On-device OCR & Forward-to-Scan" icon={<MessageIcon />} />
        <BenefitLine frame={rel} start={block1Start + 32} end={block2Start + 2} y={786} text="Live Benelux alerts & emergency help" icon={<BellIcon />} />

        <BenefitLine frame={rel} start={block2Start + 12} end={block3Start + 2} y={590} text="No account required" icon={<ShieldIcon />} />
        <BenefitLine frame={rel} start={block2Start + 22} end={block3Start + 2} y={688} text="History stays on your device" icon={<LockIcon />} />
        <BenefitLine frame={rel} start={block2Start + 32} end={block3Start + 2} y={786} text="Built for BE · NL · LU" icon={<BellIcon />} />
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 30,
          textAlign: "center",
          opacity: finalOpacity,
        }}
      >
        <Img
          src={staticFile("icon-dark.png")}
          style={{
            width: 196,
            height: 196,
            borderRadius: 46,
            boxShadow: "0 30px 90px rgba(0,0,0,0.5)",
          }}
        />
        <div>
          <p style={{ margin: 0, fontFamily: "PublicSans, sans-serif", fontSize: 108, fontWeight: 700, color: "#FFFFFF", letterSpacing: "-0.04em", lineHeight: 1 }}>
            KlikNiet
          </p>
          <p style={{ margin: "18px 0 0", fontFamily: "PublicSans, sans-serif", fontSize: 44, fontWeight: 500, color: "#CFEFE5", letterSpacing: "-0.02em" }}>
            Check first, <span style={{ fontFamily: "Newsreader, serif", fontStyle: "italic", fontWeight: 400, color: "#7AECC0" }}>then click.</span>
          </p>
        </div>

        <div
          style={{
            padding: "24px 44px",
            borderRadius: 999,
            background: "linear-gradient(90deg, #2EE6A0, #7AECC0)",
            boxShadow: `0 0 ${24 + buttonPulse * 24}px rgba(46,230,160,0.48)`,
          }}
        >
          <p style={{ margin: 0, fontFamily: "Inter, sans-serif", fontSize: 40, fontWeight: 700, color: "#06231F", letterSpacing: "-0.02em" }}>
            Try KlikNiet · iOS · Android · Web
          </p>
        </div>

        <p style={{ margin: 0, fontFamily: "Inter, sans-serif", fontSize: 28, fontWeight: 500, color: "rgba(207,239,229,0.72)", letterSpacing: "0.02em" }}>
          github.com/Stijnus/KlikNiet
        </p>
      </div>
    </div>
  );
};

function phoneTransform(entry: EntryType, springVal: number): string {
  const base = "translate(-50%, -50%)";
  if (entry === "scale") {
    const s = interpolate(springVal, [0, 1], [0.88, 1]);
    return `${base} scale(${s})`;
  }
  if (entry === "bottom") {
    const y = interpolate(springVal, [0, 1], [220, 0]);
    return `${base} translateY(${y}px)`;
  }
  if (entry === "left") {
    const x = interpolate(springVal, [0, 1], [-420, 0]);
    return `${base} translateX(${x}px)`;
  }
  const x = interpolate(springVal, [0, 1], [420, 0]);
  return `${base} translateX(${x}px)`;
}

export const Main60s = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const logoSpring = spring({ frame, fps, config: SPRING_CONFIG });
  const logoY = interpolate(logoSpring, [0, 1], [-30, 0]);
  const logoOpacity = interpolate(logoSpring, [0, 1], [0, 0.94]);

  return (
    <AbsoluteFill>
      <style>{FONT_FACE_CSS}</style>
      <Background frame={frame} durationInFrames={durationInFrames} />

      <PhishingSmsScene frame={frame} fps={fps} />
      <HookSequence frame={frame} fps={fps} />

      {SCENES.map((scene, i) => {
        const { startFrame, endFrame } = SCENE_FRAMES[i];
        const isClosing = Boolean(scene.isClosing);

        if (frame < startFrame - TRANSITION_FRAMES) return null;
        if (!isClosing && frame > endFrame + TRANSITION_FRAMES) return null;

        const fadeIn = interpolate(
          frame,
          [startFrame - TRANSITION_FRAMES, startFrame + TRANSITION_FRAMES],
          [0, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        );
        const fadeOut = !isClosing
          ? interpolate(frame, [endFrame - TRANSITION_FRAMES, endFrame], [1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : 1;
        const opacity = Math.min(fadeIn, fadeOut);

        const entrySpring = spring({
          frame: Math.max(0, frame - startFrame + 6),
          fps,
          config: SPRING_CONFIG,
        });

        const holdDuration = endFrame - startFrame;
        const scrollStart = startFrame + Math.round(holdDuration * 0.24);
        const scrollEnd = endFrame - Math.round(holdDuration * 0.16);
        const scrollY =
          scene.scrollPx && scene.fullScreenshot
            ? interpolate(frame, [scrollStart, scrollEnd], [0, -scene.scrollPx], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 0;

        const textFadeIn = interpolate(frame, [startFrame + 4, startFrame + 16], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const textFadeOut = !isClosing
          ? interpolate(
              frame,
              [endFrame - TRANSITION_FRAMES - 8, endFrame - TRANSITION_FRAMES],
              [1, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
            )
          : 1;
        const textOpacity = scene.text ? Math.min(opacity, textFadeIn, textFadeOut) : 0;

        return (
          <div key={i} style={{ position: "absolute", inset: 0, opacity }}>
            {!isClosing ? (
              <div
                style={{
                  position: "absolute",
                  top: "48%",
                  left: "50%",
                  transform: phoneTransform(scene.entry, entrySpring),
                }}
              >
                <div
                  style={{
                    width: PHONE_WIDTH,
                    height: PHONE_VIEWPORT_HEIGHT,
                    borderRadius: 68,
                    overflow: "hidden",
                    position: "relative",
                    border: "12px solid #0E2622",
                    background: "#0E2622",
                    boxShadow: "0 0 110px rgba(46,230,160,0.18), 0 40px 100px rgba(0,0,0,0.58)",
                  }}
                >
                  <Img
                    src={staticFile(scene.fullScreenshot ?? scene.screenshot)}
                    style={{
                      width: PHONE_WIDTH,
                      display: "block",
                      transform: scene.scrollPx ? `translateY(${scrollY}px)` : undefined,
                    }}
                  />
                </div>
              </div>
            ) : (
              <CtaOverlay opacity={opacity} frame={frame} startFrame={startFrame} fps={fps} />
            )}

            {scene.text && !isClosing && (
              <Overlay
                eyebrow={scene.eyebrow}
                text={scene.text}
                opacity={textOpacity}
                frame={frame}
                startFrame={startFrame}
                fps={fps}
              />
            )}
          </div>
        );
      })}

      <ProgressBar frame={frame} durationInFrames={durationInFrames} />

      <div
        style={{
          position: "absolute",
          top: 66,
          left: 56,
          display: "flex",
          alignItems: "center",
          gap: 14,
          opacity: logoOpacity,
          transform: `translateY(${logoY}px)`,
          zIndex: 110,
        }}
      >
        <Img src={staticFile("icon-dark.png")} style={{ width: 52, height: 52, borderRadius: 13 }} />
        <p
          style={{
            margin: 0,
            fontFamily: "PublicSans, sans-serif",
            fontSize: 30,
            fontWeight: 700,
            color: "#EDF3EF",
            letterSpacing: "-0.02em",
          }}
        >
          KlikNiet
        </p>
      </div>
    </AbsoluteFill>
  );
};
