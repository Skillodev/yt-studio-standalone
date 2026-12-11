import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { VisualBeat } from "../types/episode";

type PresetName = NonNullable<VisualBeat["motionPreset"]>;

export const PushIn: React.FC<{ children: React.ReactNode; maxScale?: number }> = ({
  children,
  maxScale = 1.1,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, Math.max(durationInFrames, 30)], [1.0, maxScale], {
    easing: Easing.out(Easing.quad),
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: "center center" }}>
      {children}
    </AbsoluteFill>
  );
};

export const PullOut: React.FC<{ children: React.ReactNode; startScale?: number }> = ({
  children,
  startScale = 1.12,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, Math.max(durationInFrames, 30)], [startScale, 1.0], {
    easing: Easing.out(Easing.quad),
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: "center center" }}>
      {children}
    </AbsoluteFill>
  );
};

export const Parallax: React.FC<{ children: React.ReactNode; shiftPx?: number }> = ({
  children,
  shiftPx = 28,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const x = interpolate(frame, [0, Math.max(durationInFrames, 30)], [-shiftPx * 0.5, shiftPx * 0.5], {
    extrapolateRight: "clamp",
  });
  const y = interpolate(frame, [0, Math.max(durationInFrames, 30)], [shiftPx * 0.35, -shiftPx * 0.35], {
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ transform: `scale(1.08) translate(${x}px, ${y}px)` }}>
      {children}
    </AbsoluteFill>
  );
};

export const KineticText: React.FC<{
  text: string;
  accentColor: string;
  fontFamily: string;
  isPortrait?: boolean;
}> = ({ text, accentColor, fontFamily, isPortrait = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(/\s+/).filter(Boolean);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isPortrait ? "0 64px" : "0 140px",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: isPortrait ? "14px 16px" : "16px 22px",
        }}
      >
        {words.map((word, idx) => {
          const delay = idx * 4;
          const pop = spring({
            frame: Math.max(0, frame - delay),
            fps,
            config: { damping: 14, stiffness: 180, mass: 0.7 },
          });
          const isHighlight = idx === words.length - 1 || /\d|%|\$/.test(word);
          return (
            <span
              key={`${word}-${idx}`}
              style={{
                fontFamily,
                fontSize: isPortrait ? 64 : 78,
                fontWeight: 900,
                letterSpacing: "-0.03em",
                color: isHighlight ? accentColor : "#F8FAFC",
                textShadow: "0 12px 32px rgba(0,0,0,0.8)",
                opacity: pop,
                transform: `translateY(${interpolate(pop, [0, 1], [26, 0])}px) scale(${0.86 + pop * 0.14})`,
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const Callout: React.FC<{
  label?: string;
  accentColor: string;
  xPercent?: number;
  yPercent?: number;
}> = ({ label, accentColor, xPercent = 66, yPercent = 42 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const pulse = 1 + 0.08 * Math.sin(frame * 0.25);

  return (
    <div
      style={{
        position: "absolute",
        left: `${xPercent}%`,
        top: `${yPercent}%`,
        transform: `translate(-50%, -50%) scale(${enter})`,
        opacity: enter,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: 92,
          height: 92,
          borderRadius: 999,
          border: `4px solid ${accentColor}`,
          boxShadow: `0 0 32px ${accentColor}88`,
          transform: `scale(${pulse})`,
        }}
      />
      {label && (
        <div
          style={{
            marginTop: 12,
            padding: "8px 16px",
            borderRadius: 10,
            backgroundColor: "rgba(11, 15, 25, 0.92)",
            border: `1.5px solid ${accentColor}`,
            color: "#F8FAFC",
            fontSize: 22,
            fontWeight: 800,
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

export const WipeTransition: React.FC<{ children: React.ReactNode; frames?: number }> = ({
  children,
  frames = 6,
}) => {
  const frame = useCurrentFrame();
  const pct = interpolate(frame, [0, frames], [100, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ clipPath: `inset(0 ${pct}% 0 0)` }}>
      {children}
    </AbsoluteFill>
  );
};

export const ZoomThrough: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const enterScale = interpolate(frame, [0, 8], [1.18, 1.0], {
    easing: Easing.out(Easing.cubic),
    extrapolateRight: "clamp",
  });
  const driftScale = interpolate(frame, [8, Math.max(durationInFrames, 24)], [1.0, 1.06], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scale = frame < 8 ? enterScale : driftScale;
  return <AbsoluteFill style={{ transform: `scale(${scale})` }}>{children}</AbsoluteFill>;
};

export const CursorZoom: React.FC<{
  children: React.ReactNode;
  focusX?: string;
  focusY?: string;
}> = ({ children, focusX = "55%", focusY = "45%" }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, Math.min(durationInFrames, 60)], [1.0, 1.24], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: `${focusX} ${focusY}` }}>
      {children}
    </AbsoluteFill>
  );
};

export const FilmGrainOverlay: React.FC<{ opacity?: number }> = ({ opacity = 0.045 }) => {
  const frame = useCurrentFrame();
  if (opacity <= 0) return null;
  const shiftX = (frame * 37) % 120;
  const shiftY = (frame * 53) % 120;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        opacity,
        backgroundImage:
          "repeating-radial-gradient(circle at 17% 32%, rgba(255,255,255,0.22) 0, rgba(0,0,0,0.22) 1px, transparent 2px)",
        backgroundSize: "120px 120px",
        backgroundPosition: `${shiftX}px ${shiftY}px`,
        mixBlendMode: "overlay",
      }}
    />
  );
};

export const MotionStageWrapper: React.FC<{
  preset?: PresetName;
  enabled?: boolean;
  colorGrade?: string;
  children: React.ReactNode;
}> = ({ preset, enabled = true, colorGrade, children }) => {
  const content = colorGrade ? (
    <AbsoluteFill style={{ filter: colorGrade }}>{children}</AbsoluteFill>
  ) : (
    <>{children}</>
  );

  if (!enabled) return content;

  switch (preset) {
    case "pull_out":
      return <PullOut>{content}</PullOut>;
    case "parallax":
      return <Parallax>{content}</Parallax>;
    case "wipe_transition":
      return <WipeTransition>{content}</WipeTransition>;
    case "zoom_through":
      return <ZoomThrough>{content}</ZoomThrough>;
    case "cursor_zoom":
      return <CursorZoom>{content}</CursorZoom>;
    case "push_in":
    default:
      return <PushIn maxScale={1.06}>{content}</PushIn>;
  }
};
