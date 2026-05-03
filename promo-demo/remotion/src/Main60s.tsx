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
const TEXT_SPRING_CONFIG = { damping: 14, stiffness: 220, mass: 0.8 };

// Phone dimensions — images are 780×1688 px at 2× DPR (= 390×844 CSS px).
// Displaying at 660 px wide fills ~75% of the 1920 px composition height.
const PHONE_WIDTH = 660;
const PHONE_VIEWPORT_HEIGHT = Math.round(PHONE_WIDTH * 844 / 390); // 1430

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
  { screenshot: "onboarding.png",     holdFrames: 240, text: false,                                 entry: "scale",  fullScreenshot: "onboarding-full.png",    scrollPx: 930  },
  { screenshot: "home.png",           holdFrames: 180, text: "Six essential scan tools",            entry: "bottom", fullScreenshot: "home-full.png",           scrollPx: 1180 },
  { screenshot: "link-check.png",     holdFrames: 90,  text: false,                                 entry: "left" },
  { screenshot: "link-result.png",    holdFrames: 210, text: "High-risk detection in seconds",      entry: "right",  fullScreenshot: "link-result-full.png",    scrollPx: 680  },
  { screenshot: "message-check.png",  holdFrames: 90,  text: false,                                 entry: "left" },
  { screenshot: "message-result.png", holdFrames: 180, text: "Checks urgency, links, and threats",  entry: "right",  fullScreenshot: "message-result-full.png", scrollPx: 590  },
  { screenshot: "belgium-alerts.png", holdFrames: 150, text: "Official Benelux fraud alerts",       entry: "bottom" },
  { screenshot: "emergency.png",      holdFrames: 180, text: "Emergency guidance when it matters",  entry: "bottom", fullScreenshot: "emergency-full.png",      scrollPx: 710  },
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

const LogoGlow = ({ frame }: { frame: number }) => {
  const pulse = 1 + 0.04 * Math.sin((frame * Math.PI) / 60);
  return (
    <div style={{
      position: "absolute",
      top: "50%",
      left: "50%",
      width: 700,
      height: 700,
      transform: `translate(-50%, -50%) scale(${pulse})`,
      opacity: 0.45,
      filter: "drop-shadow(0 0 80px #4d9fff) drop-shadow(0 0 160px #1a5cbb)",
    }}>
      <Img src={staticFile("icon-dark.png")} style={{ width: 700, height: 700, borderRadius: "22%" }} />
    </div>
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
          config: TEXT_SPRING_CONFIG,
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
    config: TEXT_SPRING_CONFIG,
  });
  const textY = interpolate(textSpring, [0, 1], [28, 0]);

  return (
    <div style={{
      position: "absolute",
      bottom: 60,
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
          margin: "0 0 6px",
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 26,
          fontWeight: 600,
          color: "#4d9fff",
          letterSpacing: "0.04em",
          textTransform: "uppercase",
        }}>
          KlikNiet
        </p>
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
    config: TEXT_SPRING_CONFIG,
  });
  const ctaY = interpolate(ctaSpring, [0, 1], [28, 0]);

  return (
    <div style={{
      position: "absolute",
      bottom: 60,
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
  const logoOpacity = interpolate(logoSpring, [0, 1], [0, 0.85]);

  return (
    <AbsoluteFill>
      <Background frame={frame} durationInFrames={durationInFrames} />

      {/* Uncomment once music.mp3 is placed in remotion/public/ */}
      {/* <Audio src={staticFile("music.mp3")} volume={0.3} /> */}

      <LogoGlow frame={frame} />
      <HookSequence frame={frame} fps={fps} />

      {SCENES.map((scene, i) => {
        const { startFrame, endFrame } = SCENE_FRAMES[i];
        if (frame < startFrame - TRANSITION_FRAMES) return null;
        if (frame > endFrame + TRANSITION_FRAMES) return null;

        const fadeIn = i > 0
          ? interpolate(frame, [startFrame - TRANSITION_FRAMES, startFrame], [0, 1], { extrapolateRight: "clamp" })
          : interpolate(frame, [HOOK_FRAMES - TRANSITION_FRAMES, HOOK_FRAMES], [0, 1], { extrapolateRight: "clamp" });
        const fadeOut = i < SCENES.length - 1
          ? interpolate(frame, [endFrame - TRANSITION_FRAMES, endFrame], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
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
                width: PHONE_WIDTH,
                height: scene.fullScreenshot ? PHONE_VIEWPORT_HEIGHT : undefined,
                borderRadius: 80,
                overflow: "hidden",
                boxShadow: "0 0 120px rgba(0, 100, 255, 0.22), 0 40px 100px rgba(0, 68, 148, 0.55)",
              }}>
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
