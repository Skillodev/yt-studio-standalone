import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ChannelTheme, VisualBeat } from "../types/episode";

interface StatCalloutCardProps {
  beat: VisualBeat;
  theme: ChannelTheme;
  accentColor: string;
  isPortrait: boolean;
}

/**
 * Formats an animated count-up for strings like "$3.0T", "86%", "14x", or "2,400".
 * Falls back cleanly to the literal string if no numeric token is present.
 */
function formatAnimatedMetric(raw: string, progress: number): string {
  const match = raw.match(/^([^0-9.-]*)([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)(.*)$/);
  if (!match) return raw;
  const [, prefix, numStr, suffix] = match;
  const hasCommas = numStr.includes(",");
  const decimals = numStr.includes(".") ? numStr.split(".")[1].length : 0;
  const target = parseFloat(numStr.replace(/,/g, ""));
  if (Number.isNaN(target)) return raw;

  const current = target * Math.min(1, Math.max(0, progress));
  const formatted = current.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: hasCommas,
  });
  return `${prefix}${formatted}${suffix}`;
}

export const StatCalloutCard: React.FC<StatCalloutCardProps> = ({
  beat,
  theme,
  accentColor,
  isPortrait,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Offset entrance (+3 frames) with varied spring feel per herk-edit-kit motion rules
  const enter = spring({
    frame: Math.max(0, frame - 3),
    fps,
    config: { damping: 18, stiffness: 155, mass: 0.9 },
  });

  const metricCountProgress = spring({
    frame: Math.max(0, frame - 7),
    fps,
    config: { damping: 20, stiffness: 110, mass: 0.85 },
  });

  const translateY = interpolate(enter, [0, 1], [30, 0]);
  const opacity = interpolate(enter, [0, 1], [0, 1]);

  const displayedMetric = beat.metricValue
    ? formatAnimatedMetric(beat.metricValue, metricCountProgress)
    : undefined;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isPortrait ? "140px 56px 430px 56px" : "96px 150px 175px 150px",
      }}
    >
      {/* Liquid-glass frosted panel (herk-edit-kit left-glass-popout + 4-stop specular glass) */}
      <div
        style={{
          width: "100%",
          maxWidth: isPortrait ? 930 : 1240,
          backgroundColor: "rgba(8, 14, 26, 0.68)",
          backgroundImage:
            "linear-gradient(135deg, rgba(255,255,255,0.075) 0%, rgba(255,255,255,0.025) 35%, rgba(8,14,26,0.01) 68%, rgba(255,255,255,0.055) 100%)",
          backdropFilter: "blur(14px) saturate(1.12)",
          border: "1px solid rgba(125, 211, 252, 0.2)",
          borderLeft: `4px solid ${accentColor}`,
          borderRadius: 24,
          padding: isPortrait ? "52px 44px" : "56px 68px",
          boxShadow:
            "0 30px 90px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
          transform: `translateY(${translateY}px)`,
          opacity,
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        {beat.kicker && (
          <div
            style={{
              display: "inline-flex",
              alignSelf: "flex-start",
              alignItems: "center",
              gap: 10,
              padding: "8px 18px",
              borderRadius: 999,
              backgroundColor: "rgba(8, 14, 26, 0.72)",
              border: `1px solid ${accentColor}77`,
              color: accentColor,
              fontFamily: theme.typography.monoFont,
              fontSize: isPortrait ? 23 : 19,
              fontWeight: 700,
              letterSpacing: "0.09em",
              textTransform: "uppercase",
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "9999px",
                backgroundColor: accentColor,
                boxShadow: `0 0 12px ${accentColor}`,
              }}
            />
            {beat.kicker}
          </div>
        )}

        {displayedMetric && (
          <div
            style={{
              fontFamily: theme.typography.displayFont,
              fontVariantNumeric: "tabular-nums",
              fontSize: isPortrait ? 132 : 148,
              fontWeight: 900,
              lineHeight: 0.98,
              letterSpacing: "-0.04em",
              color: theme.colors.textPrimary,
              transform: `scale(${0.92 + metricCountProgress * 0.08})`,
              transformOrigin: "left center",
              textShadow: `0 0 36px ${accentColor}44`,
            }}
          >
            {displayedMetric}
          </div>
        )}

        {(beat.metricLabel || beat.headline) && (
          <div
            style={{
              fontFamily: theme.typography.displayFont,
              fontSize: isPortrait ? 43 : 42,
              fontWeight: 700,
              lineHeight: 1.2,
              color: accentColor,
            }}
          >
            {beat.metricLabel || beat.headline}
          </div>
        )}

        {beat.subtext && (
          <div
            style={{
              fontFamily: theme.typography.bodyFont,
              fontSize: isPortrait ? 29 : 27,
              lineHeight: 1.45,
              color: theme.colors.textSecondary,
              maxWidth: 960,
            }}
          >
            {beat.subtext}
          </div>
        )}

        {beat.sourceLabel && (
          <div
            style={{
              marginTop: 6,
              paddingTop: 16,
              borderTop: "1px solid rgba(125, 211, 252, 0.14)",
              fontFamily: theme.typography.monoFont,
              fontSize: isPortrait ? 19 : 17,
              color: theme.colors.textSecondary,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            SOURCE // {beat.sourceLabel}
          </div>
        )}
      </div>
    </div>
  );
};
