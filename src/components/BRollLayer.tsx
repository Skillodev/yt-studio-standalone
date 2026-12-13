import React from "react";
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { ChannelTheme } from "../types/episode";

interface BRollLayerProps {
  brollFile?: string;
  theme: ChannelTheme;
  accentColor: string;
  dimIntensity?: number; // 0.35 for pure broll, 0.72 behind data cards
  seed?: number;
  motif?: BackgroundMotif;
  offsetFrames?: number;
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp)$/i;

export type BackgroundMotif = "grid" | "soft";

// Glow anchor per scene (percent of frame). Scenes rotate through these.
const GLOW_POSITIONS = [
  { x: 50, y: 42 },
  { x: 24, y: 30 },
  { x: 76, y: 34 },
  { x: 62, y: 70 },
];

/**
 * One background system for every scene, built from the channel theme:
 * - Base and depth: theme.colors.background / surface (identical across the episode)
 * - Glow: tinted by the scene accent, position rotates per scene, drifts slowly
 * - Grid: clear on data scenes ("grid"), barely visible elsewhere ("soft")
 * `offsetFrames` is the scene start, so the drift carries on across cuts.
 */
const SceneBackground: React.FC<{
  theme: ChannelTheme;
  accentColor: string;
  seed: number;
  motif: BackgroundMotif;
  offsetFrames: number;
}> = ({ theme, accentColor, seed, motif, offsetFrames }) => {
  const frame = useCurrentFrame();
  const { width, fps } = useVideoConfig();
  const { background, surface, border } = theme.colors;

  const t = (frame + offsetFrames) / fps;
  const glow = GLOW_POSITIONS[seed % GLOW_POSITIONS.length];
  const glowX = glow.x + 4 * Math.sin((t * Math.PI * 2) / 24);
  const glowY = glow.y + 3 * Math.cos((t * Math.PI * 2) / 30);
  const drift = (t * 6) % 120;
  const gridOpacity = motif === "grid" ? 0.55 : 0.18;
  const fade = "radial-gradient(ellipse at center, black 30%, transparent 85%)";

  return (
    <AbsoluteFill style={{ backgroundColor: background, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 80% 70% at 50% 45%, ${surface} 0%, ${background} 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          opacity: gridOpacity,
          backgroundImage: [
            `linear-gradient(to right, ${border} 1px, transparent 1px)`,
            `linear-gradient(to bottom, ${border} 1px, transparent 1px)`,
          ].join(", "),
          backgroundSize: "120px 120px",
          backgroundPosition: `0px ${drift}px`,
          maskImage: fade,
          WebkitMaskImage: fade,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: width * 0.8,
          height: width * 0.8,
          left: `${glowX}%`,
          top: `${glowY}%`,
          transform: "translate(-50%, -50%)",
          borderRadius: "9999px",
          background: `radial-gradient(circle, ${accentColor} 0%, transparent 62%)`,
          opacity: 0.14,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, transparent 45%, ${background} 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * Clean dark browser-window showcase for live screen-proof captures (PNG/JPG/WebP)
 * with smooth Ken Burns pan/zoom over the dark graph-paper backdrop.
 */
const FramedProofCapture: React.FC<{
  src: string;
  theme: ChannelTheme;
  accentColor: string;
  seed: number;
  motif: BackgroundMotif;
  offsetFrames: number;
  dimIntensity: number;
}> = ({ src, theme, accentColor, seed, motif, offsetFrames, dimIntensity }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const isPortrait = height > width;

  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 140, mass: 0.9 },
  });

  const zoom = interpolate(frame, [0, Math.max(durationInFrames, 90)], [1.0, 1.07], {
    extrapolateRight: "clamp",
  });
  const panY = interpolate(frame, [0, Math.max(durationInFrames, 90)], [0, -18], {
    extrapolateRight: "clamp",
  });

  const label = src.includes("checklist")
    ? "party-checklist.html"
    : src.includes("github")
    ? "github.com/Skillodev/yt-studio-standalone"
    : src.includes("remotion")
      ? "localhost:3000 — Remotion Studio Live Timeline"
      : src.includes("gdrive")
        ? "drive.google.com — YouTube Content Factory"
        : "LIVE STUDIO PROOF";

  return (
    <AbsoluteFill>
      <SceneBackground
        theme={theme}
        accentColor={accentColor}
        seed={seed}
        motif={motif}
        offsetFrames={offsetFrames}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: isPortrait ? "150px 44px 410px 44px" : "92px 84px 148px 84px",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: 20,
            overflow: "hidden",
            backgroundColor: "#0B0F19",
            border: "1.5px solid rgba(125, 211, 252, 0.28)",
            boxShadow: `0 32px 90px rgba(0, 0, 0, 0.75), 0 0 40px ${accentColor}22`,
            transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px) scale(${0.97 + enter * 0.03})`,
            opacity: enter,
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Sleek dark browser chrome bar */}
          <div
            style={{
              height: 44,
              backgroundColor: "rgba(15, 23, 42, 0.96)",
              borderBottom: "1px solid rgba(125, 211, 252, 0.16)",
              padding: "0 18px",
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexShrink: 0,
            }}
          >
            <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: "#EF4444" }} />
            <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: "#F59E0B" }} />
            <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: "#10B981" }} />
            <div
              style={{
                marginLeft: 14,
                padding: "4px 16px",
                borderRadius: 8,
                backgroundColor: "rgba(3, 5, 7, 0.7)",
                border: "1px solid rgba(148, 163, 184, 0.18)",
                color: "#CBD5E1",
                fontFamily: "JetBrains Mono, Consolas, monospace",
                fontSize: 15,
                letterSpacing: "0.02em",
              }}
            >
              {label}
            </div>
          </div>

          {/* Animated Ken Burns capture viewport */}
          <div style={{ flex: 1, overflow: "hidden", position: "relative" }}>
            <Img
              src={staticFile(src)}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "top center",
                transform: `scale(${zoom}) translateY(${panY}px)`,
                transformOrigin: "center top",
              }}
            />
            {dimIntensity > 0.5 && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundColor: `rgba(3, 5, 7, ${(dimIntensity - 0.4) * 0.7})`,
                }}
              />
            )}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const BRollLayer: React.FC<BRollLayerProps> = ({
  brollFile,
  theme,
  accentColor,
  dimIntensity = 0.5,
  seed = 1,
  motif = "soft",
  offsetFrames = 0,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const scale = interpolate(frame, [0, Math.max(durationInFrames, 90)], [1.02, 1.09], {
    extrapolateRight: "clamp",
  });

  const hasMediaFile = Boolean(brollFile && brollFile !== "procedural");
  const isImageFile = hasMediaFile && IMAGE_EXT_REGEX.test(brollFile!);

  if (isImageFile) {
    return (
      <FramedProofCapture
        src={brollFile!}
        theme={theme}
        motif={motif}
        offsetFrames={offsetFrames}
        accentColor={accentColor || theme.colors.accentPrimary}
        seed={seed}
        dimIntensity={dimIntensity}
      />
    );
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#030507", overflow: "hidden" }}>
      {hasMediaFile ? (
        <>
          <AbsoluteFill style={{ transform: `scale(${scale})` }}>
            <OffthreadVideo
              src={staticFile(brollFile!)}
              muted
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse at center, rgba(7, 16, 21, ${dimIntensity * 0.6}) 0%, rgba(3, 5, 7, ${Math.min(0.92, dimIntensity + 0.25)}) 100%)`,
            }}
          />
        </>
      ) : (
        <SceneBackground
          theme={theme}
          accentColor={accentColor || theme.colors.accentPrimary}
          seed={seed}
          motif={motif}
          offsetFrames={offsetFrames}
        />
      )}
    </AbsoluteFill>
  );
};
