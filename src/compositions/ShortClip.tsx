import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { BeatStage } from "../components/BeatStage";
import { KineticCaptions } from "../components/KineticCaptions";
import type { LoadedTrackProps } from "../types/episode";

export const ShortClip: React.FC<LoadedTrackProps> = ({
  track,
  theme,
  words,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Top hook badge visible in the first 3.5 seconds
  const hookFadeOut = interpolate(frame, [fps * 2.8, fps * 3.5], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Final 4.5-second "Related Video" bridge CTA pointing to the main long-form episode
  const ctaStart = Math.max(0, durationInFrames - Math.floor(fps * 4.5));
  const ctaEnter = spring({
    frame: Math.max(0, frame - ctaStart),
    fps,
    config: { damping: 16, stiffness: 180 },
  });
  const showCta = Boolean(track.bridgeCta) && frame >= ctaStart;

  return (
    <AbsoluteFill style={{ backgroundColor: theme.colors.background }}>
      {/* Narration audio track */}
      {track.audioFile && <Audio src={staticFile(track.audioFile)} />}

      {/* Portrait 9:16 alternating B-roll & animated data cards */}
      <BeatStage beats={track.beats} theme={theme} isPortrait={true} />

      {/* Top 3-second pattern-interrupt hook badge (inside top safe zone) */}
      {track.hookText && hookFadeOut > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 110,
            left: 56,
            right: 56,
            display: "flex",
            justifyContent: "center",
            opacity: hookFadeOut,
          }}
        >
          <div
            style={{
              padding: "14px 28px",
              borderRadius: 999,
              backgroundColor: theme.colors.accentSecondary,
              color: "#0B0F19",
              fontFamily: theme.typography.monoFont,
              fontSize: 24,
              fontWeight: 900,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              boxShadow: "0 12px 30px rgba(0,0,0,0.45)",
            }}
          >
            {track.hookText}
          </div>
        </div>
      )}

      {/* Word-level karaoke captions positioned cleanly inside Shorts safe zone */}
      {theme.captions.shortsEnabled && words.length > 0 && (
        <KineticCaptions words={words} theme={theme} isPortrait={true} />
      )}

      {/* Final Related-Video bridge banner above YouTube Shorts bottom chrome */}
      {showCta && (
        <div
          style={{
            position: "absolute",
            left: 64,
            right: 140,
            bottom: 245,
            display: "flex",
            justifyContent: "center",
            opacity: ctaEnter,
            transform: `translateY(${interpolate(ctaEnter, [0, 1], [18, 0])}px)`,
          }}
        >
          <div
            style={{
              padding: "14px 24px",
              borderRadius: 14,
              backgroundColor: "rgba(16, 185, 129, 0.94)",
              color: "#0B0F19",
              fontFamily: theme.typography.displayFont,
              fontSize: 26,
              fontWeight: 900,
              letterSpacing: "-0.01em",
              boxShadow: "0 14px 36px rgba(16, 185, 129, 0.35)",
            }}
          >
            ▶ {track.bridgeCta}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
