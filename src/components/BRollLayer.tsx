import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  interpolate,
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

  // Smooth 8-second seamless loop for ambient scanner & grid drift
  const cycleFrames = fps * 8;
  const phase = ((frame + seed * 37) % cycleFrames) / cycleFrames;
  const scannerX = interpolate(phase, [0, 1], [-0.3 * width, 1.3 * width]);
  const driftY = interpolate(phase, [0, 1], [0, 24]);
  const breathe = 0.08 + 0.04 * Math.sin(phase * Math.PI * 2);

  return (
    <AbsoluteFill style={{ backgroundColor: "#030507", overflow: "hidden" }}>
      {/* Subtle paper-tone radial center lift */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 80% 70% at 50% 45%, #071015 0%, #030507 100%)",
        }}
      />

      {/* Fine cyan graph grid (24px) + Major emerald grid (120px) + Crosshair (+) markers */}
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <pattern
            id={`fine-grid-${seed}`}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(0 ${driftY})`}
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="rgba(103, 232, 249, 0.09)"
              strokeWidth="0.75"
            />
          </pattern>
          <pattern
            id={`major-grid-${seed}`}
            width="120"
            height="120"
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(0 ${driftY})`}
          >
            <path
              d="M 120 0 L 0 0 0 120"
              fill="none"
              stroke="rgba(110, 231, 183, 0.14)"
              strokeWidth="1.1"
            />
            {/* Crosshair (+) marker at major grid intersections */}
            <path
              d="M -4 0 L 4 0 M 0 -4 L 0 4"
              fill="none"
              stroke="rgba(125, 211, 252, 0.28)"
              strokeWidth="1.2"
            />
          </pattern>
        </defs>
        <rect width={width} height={height} fill={`url(#fine-grid-${seed})`} />
        <rect width={width} height={height} fill={`url(#major-grid-${seed})`} />
      </svg>

      {/* Low-contrast ambient scanner pass */}
      <div
        style={{
          position: "absolute",
          top: -height * 0.15,
          bottom: -height * 0.15,
          left: scannerX - width * 0.18,
          width: width * 0.36,
          background:
            "radial-gradient(ellipse at center, rgba(125, 211, 252, 0.11) 0%, rgba(3, 5, 7, 0) 70%)",
          filter: "blur(36px)",
          pointerEvents: "none",
        }}
      />

      {/* Localized focal halo tied to beat accent */}
      <div
        style={{
          position: "absolute",
          width: width * 0.65,
          height: width * 0.65,
          left: width * 0.18,
          top: height * 0.1,
          borderRadius: "9999px",
          background: `radial-gradient(circle, ${accentColor} 0%, rgba(3, 5, 7, 0) 68%)`,
          opacity: breathe,
          filter: "blur(72px)",
          pointerEvents: "none",
        }}
      />

      {/* Edge-framing dark vignette */}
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

export const BRollLayer: React.FC<BRollLayerProps> = ({
  brollFile,
  theme,
  accentColor,
  dimIntensity = 0.5,
  seed = 1,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  // Continuous slow push-in (camera never sleeps)
  const scale = interpolate(frame, [0, Math.max(durationInFrames, 90)], [1.02, 1.09], {
    extrapolateRight: "clamp",
  });

  const hasVideoFile = Boolean(brollFile && brollFile !== "procedural");

  return (
    <AbsoluteFill style={{ backgroundColor: "#030507", overflow: "hidden" }}>
      {hasVideoFile ? (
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
          {/* Localized dark vignette scrim for crisp foreground legibility */}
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
