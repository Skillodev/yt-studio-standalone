import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ChannelTheme, VisualBeat } from "../types/episode";

interface CtaOverlayProps {
  beat: VisualBeat;
  theme: ChannelTheme;
  accentColor: string;
  isPortrait: boolean;
}

/**
 * Animated CTA overlay for mid-video (Subscribe + Like), end-video (Subscribe + Bell + Watch Next,
 * leaving the lower-right end-screen zone quiet for YouTube Studio tiles), and Shorts bridge CTAs.
 *
 * Uses the channel's brand colours from `theme.ctas?.style` or `theme.colors`.
 * Completely optional — existing episodes without `type: "cta"` beats are unaffected.
 */
export const CtaOverlay: React.FC<CtaOverlayProps> = ({
  beat,
  theme,
  accentColor,
  isPortrait,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (theme.ctas?.enabled === false) {
    return null;
  }

  const variant = beat.variant ?? (isPortrait ? "bridge" : "mid");
  const primary = theme.ctas?.style?.accent || accentColor || theme.colors.accentPrimary;
  const secondary = theme.ctas?.style?.secondary || theme.colors.accentSecondary;

  // Slide-up entrance
  const enter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 150, mass: 0.85 },
  });
  const slideY = interpolate(enter, [0, 1], [64, 0]);

  // Subtle button press pulse around frame 22-36
  const pressScale = interpolate(frame, [18, 25, 34], [1, 0.92, 1.03], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Bell ring wiggle for end CTA (frames 32-56)
  const bellRotate =
    variant === "end"
      ? Math.sin(Math.max(0, frame - 30) * 0.7) *
        interpolate(frame, [30, 38, 56], [0, 18, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  if (variant === "bridge" || isPortrait) {
    const label =
      beat.headline ||
      theme.ctas?.shorts?.spoken ||
      "Full breakdown in Related Video";
    return (
      <div
        style={{
          position: "absolute",
          left: 56,
          right: 56,
          bottom: 390, // Respects Shorts bottom 340px safe zone
          display: "flex",
          justifyContent: "center",
          transform: `translateY(${slideY}px)`,
          opacity: enter,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            padding: "20px 30px",
            borderRadius: 20,
            backgroundColor: "rgba(11, 15, 25, 0.92)",
            border: `2px solid ${primary}`,
            boxShadow: `0 18px 50px rgba(0,0,0,0.65), 0 0 28px ${primary}33`,
          }}
        >
          <div
            style={{
              padding: "10px 20px",
              borderRadius: 12,
              backgroundColor: primary,
              color: "#0B0F19",
              fontFamily: theme.typography.monoFont,
              fontSize: 22,
              fontWeight: 900,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              transform: `scale(${pressScale})`,
            }}
          >
            WATCH FULL
          </div>
          <span
            style={{
              fontFamily: theme.typography.displayFont,
              fontSize: 28,
              fontWeight: 800,
              color: theme.colors.textPrimary,
            }}
          >
            {label}
          </span>
        </div>
      </div>
    );
  }

  if (variant === "end") {
    // Keep the lower 60% visually quiet so YouTube Studio end-screen tiles sit cleanly
    const headline =
      beat.headline || "Subscribe for the next breakdown";
    const subtext =
      beat.subtext || "Turn on the bell and pick your next video below.";
    return (
      <div
        style={{
          position: "absolute",
          top: 72,
          left: 96,
          right: 96,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "24px 34px",
          borderRadius: 22,
          backgroundColor: "rgba(11, 15, 25, 0.90)",
          border: `2px solid ${primary}`,
          boxShadow: `0 22px 60px rgba(0,0,0,0.65), 0 0 32px ${primary}2A`,
          transform: `translateY(${slideY}px)`,
          opacity: enter,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span
            style={{
              fontFamily: theme.typography.monoFont,
              fontSize: 18,
              fontWeight: 800,
              color: secondary,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            {beat.kicker || "WATCH NEXT"}
          </span>
          <span
            style={{
              fontFamily: theme.typography.displayFont,
              fontSize: 38,
              fontWeight: 900,
              color: theme.colors.textPrimary,
            }}
          >
            {headline}
          </span>
          <span
            style={{
              fontFamily: theme.typography.bodyFont,
              fontSize: 22,
              color: theme.colors.textSecondary,
            }}
          >
            {subtext}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              padding: "16px 32px",
              borderRadius: 14,
              backgroundColor: primary,
              color: "#0B0F19",
              fontFamily: theme.typography.displayFont,
              fontSize: 26,
              fontWeight: 900,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              transform: `scale(${pressScale})`,
            }}
          >
            SUBSCRIBE
          </div>
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 999,
              backgroundColor: "rgba(30, 41, 59, 0.95)",
              border: `2px solid ${secondary}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `rotate(${bellRotate}deg)`,
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3a6 6 0 0 0-6 6v4l-2 2v1h16v-1l-2-2V9a6 6 0 0 0-6-6Z"
                stroke={secondary}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M10 19a2 2 0 0 0 4 0"
                stroke={secondary}
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>
    );
  }

  // Default: "mid" — compact bottom-left pill (~3s, Subscribe + Like)
  const midLabel = beat.headline || "Subscribe & Like for the next deep dive";
  return (
    <div
      style={{
        position: "absolute",
        left: 96,
        bottom: 148,
        display: "flex",
        alignItems: "center",
        gap: 20,
        padding: "18px 28px",
        borderRadius: 18,
        backgroundColor: "rgba(11, 15, 25, 0.92)",
        border: `2px solid ${primary}`,
        boxShadow: `0 18px 50px rgba(0,0,0,0.65), 0 0 28px ${primary}28`,
        transform: `translateY(${slideY}px)`,
        opacity: enter,
      }}
    >
      <div
        style={{
          padding: "12px 24px",
          borderRadius: 12,
          backgroundColor: primary,
          color: "#0B0F19",
          fontFamily: theme.typography.displayFont,
          fontSize: 22,
          fontWeight: 900,
          letterSpacing: "0.05em",
          textTransform: "uppercase",
          transform: `scale(${pressScale})`,
        }}
      >
        SUBSCRIBE
      </div>
      <div
        style={{
          padding: "10px 18px",
          borderRadius: 12,
          backgroundColor: "rgba(30, 41, 59, 0.95)",
          border: `1.5px solid ${secondary}`,
          color: secondary,
          fontFamily: theme.typography.monoFont,
          fontSize: 20,
          fontWeight: 800,
        }}
      >
        LIKE
      </div>
      <span
        style={{
          fontFamily: theme.typography.bodyFont,
          fontSize: 24,
          fontWeight: 700,
          color: theme.colors.textPrimary,
        }}
      >
        {midLabel}
      </span>
    </div>
  );
};
