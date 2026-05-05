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
  entry: EntryType;
  fullScreenshot?: string;
  scrollPx?: number;
}

const SCENES: Scene[] = [
  {
    screenshot: "onboarding.png",
    holdFrames: 210,
    text: false,
    entry: "scale",
    fullScreenshot: "onboarding-full.png",
    scrollPx: 900,
  },
  {
    screenshot: "home.png",
    holdFrames: 240,
    text: "Scan links, messages, QR codes and more",
    entry: "bottom",
    fullScreenshot: "home-full.png",
    scrollPx: 1180,
  },
  {
    screenshot: "link-check.png",
    holdFrames: 110,
    text: false,
    entry: "left",
  },
  {
    screenshot: "link-result.png",
    holdFrames: 240,
    text: "Know the risk before you click",
    entry: "right",
    fullScreenshot: "link-result-full.png",
    scrollPx: 680,
  },
  {
    screenshot: "message-check.png",
    holdFrames: 110,
    text: false,
    entry: "left",
  },
  {
    screenshot: "message-result.png",
    holdFrames: 220,
    text: "Detect pressure, fake links and red flags",
    entry: "right",
    fullScreenshot: "message-result-full.png",
    scrollPx: 590,
  },
  {
    screenshot: "belgium-alerts.png",
    holdFrames: 70,
    text: "Belgium: Safeonweb alerts",
    entry: "bottom",
  },
  {
    screenshot: "netherlands-alerts.png",
    holdFrames: 70,
    text: "Netherlands: Fraudehelpdesk alerts",
    entry: "right",
  },
  {
    screenshot: "luxembourg-alerts.png",
    holdFrames: 70,
    text: "Luxembourg: GOVCERT.LU alerts",
    entry: "left",
  },
  {
    screenshot: "emergency.png",
    holdFrames: 240,
    text: "Clear steps when something feels wrong",
    entry: "bottom",
    fullScreenshot: "emergency-full.png",
    scrollPx: 710,
  },
  {
    screenshot: "closing.png",
    holdFrames: 275,
    text: false,
    entry: "scale",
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

const Background = ({
  frame,
  durationInFrames,
}: {
  frame: number;
  durationInFrames: number;
}) => {
  const y = interpolate(frame, [0, durationInFrames], [20, 60], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at 50% ${y}%, #083b8c 0%, #071224 50%, #02050d 100%)`,
      }}
    />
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
        top: 34,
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
          background: "linear-gradient(90deg, #6ab3ff, #ffffff)",
          boxShadow: "0 0 20px rgba(122,184,255,0.7)",
        }}
      />
    </div>
  );
};

const SvgIcon = ({
  children,
  size = 34,
  stroke = "#dcebff",
  fill = "none",
  strokeWidth = 2,
}: {
  children: ReactNode;
  size?: number;
  stroke?: string;
  fill?: string;
  strokeWidth?: number;
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={fill}
    xmlns="http://www.w3.org/2000/svg"
    style={{ display: "block" }}
  >
    <g stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </g>
  </svg>
);

const ShieldIcon = ({ size = 34, color = "#dcebff" }: { size?: number; color?: string }) => (
  <SvgIcon size={size} stroke={color}>
    <path d="M12 3l7 3v5c0 4.5-2.8 7.7-7 10-4.2-2.3-7-5.5-7-10V6l7-3z" />
    <path d="M9.2 12.2l1.8 1.8 3.8-4.1" />
  </SvgIcon>
);

const LinkIcon = ({ size = 34, color = "#dcebff" }: { size?: number; color?: string }) => (
  <SvgIcon size={size} stroke={color}>
    <path d="M10 14l4-4" />
    <path d="M8 16H6a4 4 0 010-8h3" />
    <path d="M16 8h2a4 4 0 010 8h-3" />
  </SvgIcon>
);

const MessageIcon = ({ size = 34, color = "#dcebff" }: { size?: number; color?: string }) => (
  <SvgIcon size={size} stroke={color}>
    <path d="M5 6h14a2 2 0 012 2v7a2 2 0 01-2 2H10l-5 4v-4H5a2 2 0 01-2-2V8a2 2 0 012-2z" />
  </SvgIcon>
);

const BellIcon = ({ size = 34, color = "#dcebff" }: { size?: number; color?: string }) => (
  <SvgIcon size={size} stroke={color}>
    <path d="M8 17h8l-1-2v-4a3 3 0 10-6 0v4l-1 2z" />
    <path d="M10.5 19a1.5 1.5 0 003 0" />
  </SvgIcon>
);

const LockIcon = ({ size = 34, color = "#dcebff" }: { size?: number; color?: string }) => (
  <SvgIcon size={size} stroke={color}>
    <rect x="6" y="10" width="12" height="10" rx="2" />
    <path d="M9 10V8a3 3 0 016 0v2" />
  </SvgIcon>
);

const PhishingSmsScene = ({ frame, fps }: { frame: number; fps: number }) => {
  if (frame >= HOOK_FRAMES) return null;

  const phoneFadeIn = interpolate(frame, [0, 8], [0.35, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const phoneFadeOut = interpolate(frame, [80, HOOK_FRAMES], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const phoneOpacity = Math.min(phoneFadeIn, phoneFadeOut);

  const smsSpring = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 16, stiffness: 180, mass: 0.9 },
  });

  const smsY = interpolate(smsSpring, [0, 1], [-80, 0]);
  const smsOpacity = interpolate(smsSpring, [0, 0.5, 1], [0, 0.6, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const urlPulse = 0.85 + 0.15 * (0.5 + 0.5 * Math.sin((frame * Math.PI) / 30));

  return (
    <div
      style={{
        position: "absolute",
        top: "55%",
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
          borderRadius: 80,
          background: "linear-gradient(180deg, #0a1530 0%, #04081a 100%)",
          boxShadow: "0 0 120px rgba(0, 100, 255, 0.22), 0 40px 100px rgba(0, 68, 148, 0.55)",
          overflow: "hidden",
          position: "relative",
          border: "8px solid #050a18",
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
            color: "#ffffff",
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 22,
            fontWeight: 600,
          }}
        >
          <span>9:41</span>
          <span>5G ●●●</span>
        </div>

        <div
          style={{
            position: "absolute",
            top: 110,
            left: 30,
            right: 30,
            background: "rgba(245, 247, 252, 0.96)",
            backdropFilter: "blur(20px)",
            borderRadius: 28,
            padding: "22px 24px",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
            opacity: smsOpacity,
            transform: `translateY(${smsY}px)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  background: "#1a5cbb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ffffff",
                  fontFamily: "Inter, system-ui, sans-serif",
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                SMS
              </div>
              <span style={{ fontFamily: "Inter, system-ui, sans-serif", fontSize: 18, fontWeight: 700, color: "#1a1b21" }}>
                ING
              </span>
            </div>
            <span style={{ fontFamily: "Inter, system-ui, sans-serif", fontSize: 14, fontWeight: 500, color: "#737783" }}>
              now
            </span>
          </div>

          <p
            style={{
              margin: "0 0 6px",
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 22,
              fontWeight: 600,
              color: "#1a1b21",
              lineHeight: 1.3,
            }}
          >
            Your account has been locked.
          </p>
          <p style={{ margin: 0, fontFamily: "Inter, system-ui, sans-serif", fontSize: 20, fontWeight: 500, color: "#1a1b21", lineHeight: 1.3 }}>
            Verify here:{" "}
            <span style={{ color: "#0066cc", textDecoration: "underline", fontWeight: 700, opacity: urlPulse }}>
              ing-secure-login.eu
            </span>
          </p>

        </div>
      </div>
    </div>
  );
};

const HOOK_LINES = [
  { text: "Scammers look real now.", inFrame: 0, outFrame: 32 },
  { text: "One tap can cost you.", inFrame: 26, outFrame: 58 },
  { text: "Check before you click.", inFrame: 52, outFrame: 88 },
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
          config: TEXT_SPRING_CONFIG,
        });
        const translateY = interpolate(slideSpring, [0, 1], [30, 0]);

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              top: 180,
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
                fontFamily: "Inter, system-ui, sans-serif",
                fontSize: 64,
                fontWeight: 800,
                color: "#ffffff",
                letterSpacing: "-0.02em",
                textAlign: "center",
                maxWidth: "80%",
                lineHeight: 1.1,
                textShadow: "0 4px 24px rgba(0,0,0,0.6)",
              }}
            >
              {line.text}
            </p>
          </div>
        );
      })}
    </>
  );
};

const Overlay = ({
  text,
  opacity,
  frame,
  startFrame,
  fps,
}: {
  text: string;
  opacity: number;
  frame: number;
  startFrame: number;
  fps: number;
}) => {
  const textSpring = spring({
    frame: Math.max(0, frame - (startFrame + 30)),
    fps,
    config: TEXT_SPRING_CONFIG,
  });
  const textY = interpolate(textSpring, [0, 1], [28, 0]);

  return (
    <div
      style={{
        position: "absolute",
        bottom: 52,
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
          background: "rgba(5, 20, 50, 0.84)",
          backdropFilter: "blur(16px)",
          borderRadius: 24,
          border: "1px solid rgba(77, 155, 255, 0.30)",
          padding: "20px 36px",
          maxWidth: "80%",
          textAlign: "center",
        }}
      >
        <p
          style={{
            margin: "0 0 6px",
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 26,
            fontWeight: 700,
            color: "#4d9fff",
            letterSpacing: "0.04em",
            textTransform: "uppercase",
          }}
        >
          KlikNiet
        </p>
        <p
          style={{
            margin: 0,
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 44,
            fontWeight: 650,
            color: "#ffffff",
            letterSpacing: "-0.01em",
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
  if (frame < start || frame > end) return null;

  const opacity = Math.min(
    interpolate(frame, [start, start + 10], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
    interpolate(frame, [end - 10, end], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );

  const x = interpolate(frame, [start, start + 14], [20, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: y,
        transform: `translateX(calc(-50% + ${x}px))`,
        opacity,
        zIndex: 90,
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "18px 26px",
        borderRadius: 999,
        background: "rgba(5,20,50,0.78)",
        border: "1px solid rgba(122,184,255,0.26)",
        backdropFilter: "blur(14px)",
      }}
    >
      {icon}
      <span
        style={{
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 34,
          fontWeight: 700,
          color: "#eef6ff",
          letterSpacing: "-0.015em",
          whiteSpace: "nowrap",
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
    frame: Math.max(0, frame - (startFrame + 30)),
    fps,
    config: TEXT_SPRING_CONFIG,
  });

  const ctaY = interpolate(ctaSpring, [0, 1], [60, 0]);
  const relativeFrame = frame - startFrame;

  const block1Start = 10;
  const block2Start = 75;
  const block3Start = 145;

  const title1Opacity = Math.min(
    interpolate(relativeFrame, [block1Start, block1Start + 18], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
    interpolate(relativeFrame, [block2Start - 10, block2Start + 6], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );

  const title2Opacity = Math.min(
    interpolate(relativeFrame, [block2Start, block2Start + 18], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
    interpolate(relativeFrame, [block3Start - 10, block3Start + 6], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );

  const finalOpacity = interpolate(relativeFrame, [block3Start, block3Start + 24], [0, 1], {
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
        <div style={{ position: "absolute", top: 280, left: 0, right: 0, textAlign: "center", opacity: title1Opacity }}>
          <p
            style={{
              margin: 0,
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 60,
              fontWeight: 800,
              color: "#ffffff",
              letterSpacing: "-0.03em",
              textShadow: "0 8px 40px rgba(0,0,0,0.42)",
            }}
          >
            Built for real-world scams.
          </p>
        </div>

        <div style={{ position: "absolute", top: 280, left: 0, right: 0, textAlign: "center", opacity: title2Opacity }}>
          <p
            style={{
              margin: 0,
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 58,
              fontWeight: 800,
              color: "#ffffff",
              letterSpacing: "-0.03em",
              textShadow: "0 8px 40px rgba(0,0,0,0.42)",
            }}
          >
            Private. Local-first. Fast.
          </p>
        </div>

        <BenefitLine frame={relativeFrame} start={block1Start + 18} end={block2Start + 2} y={420} text="Detect fake links" icon={<LinkIcon size={24} />} />
        <BenefitLine frame={relativeFrame} start={block1Start + 28} end={block2Start + 2} y={515} text="Review risky messages" icon={<MessageIcon size={24} />} />
        <BenefitLine frame={relativeFrame} start={block1Start + 38} end={block2Start + 2} y={610} text="Get emergency guidance" icon={<ShieldIcon size={24} />} />

        <BenefitLine frame={relativeFrame} start={block2Start + 18} end={block3Start + 2} y={420} text="No account required for beta" icon={<ShieldIcon size={24} />} />
        <BenefitLine frame={relativeFrame} start={block2Start + 28} end={block3Start + 2} y={515} text="Your scan history stays local" icon={<LockIcon size={24} />} />
        <BenefitLine frame={relativeFrame} start={block2Start + 38} end={block3Start + 2} y={610} text="Designed for Benelux users" icon={<BellIcon size={24} />} />
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 24,
          textAlign: "center",
          opacity: finalOpacity,
        }}
      >
        <Img
          src={staticFile("icon-dark.png")}
          style={{
            width: 180,
            borderRadius: 40,
            boxShadow: "0 30px 90px rgba(0, 0, 0, 0.45)",
          }}
        />

        <p
          style={{
            margin: 0,
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 96,
            fontWeight: 800,
            color: "#ffffff",
            letterSpacing: "-0.03em",
            lineHeight: 1,
          }}
        >
          Join the beta
        </p>

        <div
          style={{
            padding: "22px 34px",
            borderRadius: 999,
            background: "linear-gradient(90deg, #0756b8, #4d9fff)",
            boxShadow: `0 0 ${22 + buttonPulse * 20}px rgba(77,159,255,0.56)`,
            border: "1px solid rgba(255,255,255,0.28)",
          }}
        >
          <p
            style={{
              margin: 0,
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 52,
              fontWeight: 800,
              color: "#ffffff",
              letterSpacing: "-0.02em",
            }}
          >
            Comment “BETA” →
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "16px 24px",
            borderRadius: 999,
            background: "rgba(5,20,50,0.78)",
            border: "1px solid rgba(122,184,255,0.26)",
            backdropFilter: "blur(14px)",
          }}
        >
          <ShieldIcon size={24} />
          <span
            style={{
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 26,
              fontWeight: 700,
              color: "#dcebff",
              letterSpacing: "0.02em",
              textTransform: "uppercase",
            }}
          >
            Privacy-first mobile protection
          </span>
        </div>

        <p
          style={{
            margin: 0,
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 36,
            fontWeight: 600,
            color: "rgba(255,255,255,0.52)",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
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
    const y = interpolate(springVal, [0, 1], [300, 0]);
    return `${base} translateY(${y}px)`;
  }

  if (entry === "left") {
    const x = interpolate(springVal, [0, 1], [-500, 0]);
    return `${base} translateX(${x}px)`;
  }

  const x = interpolate(springVal, [0, 1], [500, 0]);
  return `${base} translateX(${x}px)`;
}

export const Main60s = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const logoSpring = spring({ frame, fps, config: SPRING_CONFIG });
  const logoY = interpolate(logoSpring, [0, 1], [-40, 0]);
  const logoOpacity = interpolate(logoSpring, [0, 1], [0, 0.9]);

  return (
    <AbsoluteFill>
      <Background frame={frame} durationInFrames={durationInFrames} />
      <PhishingSmsScene frame={frame} fps={fps} />
      <HookSequence frame={frame} fps={fps} />

      {SCENES.map((scene, i) => {
        const { startFrame, endFrame } = SCENE_FRAMES[i];
        const isClosing = i === SCENES.length - 1;

        if (frame < startFrame - TRANSITION_FRAMES) return null;
        if (!isClosing && frame > endFrame + TRANSITION_FRAMES) return null;

        const fadeIn =
          i > 0
            ? interpolate(frame, [startFrame - TRANSITION_FRAMES, startFrame], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : interpolate(frame, [HOOK_FRAMES - TRANSITION_FRAMES, HOOK_FRAMES], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });

        const fadeOut =
          i < SCENES.length - 1
            ? interpolate(frame, [endFrame - TRANSITION_FRAMES, endFrame], [1, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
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

        const textFadeStart = startFrame + Math.min(30, Math.round(scene.holdFrames * 0.2));
        const textFadeEnd = startFrame + Math.min(60, Math.round(scene.holdFrames * 0.45));
        const textOpacity = scene.text
          ? Math.min(
              opacity,
              interpolate(frame, [textFadeStart, textFadeEnd], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            )
          : 0;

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
          <div
            key={i}
            style={{
              position: "absolute",
              inset: 0,
              opacity,
            }}
          >
            {!isClosing && (
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: entryTransform,
                  zIndex: 50,
                }}
              >
                <div
                  style={{
                    width: PHONE_WIDTH,
                    height: PHONE_VIEWPORT_HEIGHT,
                    borderRadius: 80,
                    overflow: "hidden",
                    position: "relative",
                    boxShadow: "0 0 120px rgba(0,100,255,0.22), 0 40px 100px rgba(0,68,148,0.55)",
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
            )}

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

      <ProgressBar frame={frame} durationInFrames={durationInFrames} />

      <div
        style={{
          position: "absolute",
          top: 60,
          left: 60,
          display: "flex",
          alignItems: "center",
          gap: 12,
          opacity: logoOpacity,
          transform: `translateY(${logoY}px)`,
          zIndex: 110,
        }}
      >
        <Img src={staticFile("icon-transparent.png")} style={{ width: 56, height: 56, borderRadius: 12 }} />
        <p
          style={{
            margin: 0,
            fontFamily: "Public Sans, system-ui, sans-serif",
            fontSize: 28,
            fontWeight: 700,
            color: "#7ab8ff",
          }}
        >
          KlikNiet
        </p>
      </div>
    </AbsoluteFill>
  );
};
