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
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp)$/i;

/**
 * Dark Graph-Paper procedural background (inspired by herk-edit-kit's dark-graph-paper-template):
 * - Matte near-black technical paper (#030507 -> #071015)
 * - Dual-layer measured grid: fine cyan (24px) + major emerald (120px) + crosshair (+) intersections
 * - Smooth 8-second looping scanner light sweep (240 frames @ 30fps)
 * - Radial vignette (avoids full-screen linear gradient H.264 banding)
 */
const DarkGraphPaperCanvas: React.FC<{
  accentColor: string;
  seed: number;
}> = ({ accentColor, seed }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const cycleFrames = fps * 8;
  const phase = ((frame + seed * 37) % cycleFrames) / cycleFrames;
  const scannerX = interpolate(phase, [0, 1], [-0.3 * width, 1.3 * width]);
  const driftY = interpolate(phase, [0, 1], [0, 24]);
  const breathe = 0.08 + 0.04 * Math.sin(phase * Math.PI * 2);

  return (
    <AbsoluteFill style={{ backgroundColor: "#030507", overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 80% 70% at 50% 45%, #071015 0%, #030507 100%)",
        }}
      />

      {/* Cached CSS tiled graph paper: fine cyan (24px) + major emerald (120px) */}
      <AbsoluteFill
        style={{
          backgroundImage: [
            "linear-gradient(to right, rgba(103, 232, 249, 0.08) 1px, transparent 1px)",
            "linear-gradient(to bottom, rgba(103, 232, 249, 0.08) 1px, transparent 1px)",
            "linear-gradient(to right, rgba(110, 231, 183, 0.14) 1px, transparent 1px)",
            "linear-gradient(to bottom, rgba(110, 231, 183, 0.14) 1px, transparent 1px)",
          ].join(", "),
          backgroundSize: "24px 24px, 24px 24px, 120px 120px, 120px 120px",
          backgroundPosition: `0px ${driftY}px, 0px ${driftY}px, 0px ${driftY}px, 0px ${driftY}px`,
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          top: -height * 0.15,
          bottom: -height * 0.15,
          left: scannerX - width * 0.24,
          width: width * 0.48,
          background:
            "radial-gradient(ellipse at center, rgba(125, 211, 252, 0.12) 0%, rgba(125, 211, 252, 0.04) 40%, rgba(3, 5, 7, 0) 72%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          width: width * 0.78,
          height: width * 0.78,
          left: width * 0.11,
          top: height * 0.05,
          borderRadius: "9999px",
          background: `radial-gradient(circle, ${accentColor} 0%, rgba(3, 5, 7, 0) 64%)`,
          opacity: breathe,
          pointerEvents: "none",
        }}
      />

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(3, 5, 7, 0) 38%, rgba(3, 5, 7, 0.88) 98%)",
          pointerEvents: "none",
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
  accentColor: string;
  seed: number;
  dimIntensity: number;
}> = ({ src, accentColor, seed, dimIntensity }) => {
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

  const label = src.includes("github")
    ? "github.com/Skillodev/yt-studio-standalone"
    : src.includes("remotion")
      ? "localhost:3000 — Remotion Studio Live Timeline"
      : src.includes("gdrive")
        ? "drive.google.com — YouTube Content Factory"
        : "LIVE STUDIO PROOF";

  return (
    <AbsoluteFill>
      <DarkGraphPaperCanvas accentColor={accentColor} seed={seed} />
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
        <DarkGraphPaperCanvas accentColor={accentColor || theme.colors.accentPrimary} seed={seed} />
      )}
    </AbsoluteFill>
  );
};
