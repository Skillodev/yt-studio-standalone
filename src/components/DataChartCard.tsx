import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ChannelTheme, VisualBeat } from "../types/episode";

interface DataChartCardProps {
  beat: VisualBeat;
  theme: ChannelTheme;
  accentColor: string;
  isPortrait: boolean;
}

export const DataChartCard: React.FC<DataChartCardProps> = ({
  beat,
  theme,
  accentColor,
  isPortrait,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Offset card entrance (+3 frames) with restrained glass panel motion
  const cardEnter = spring({
    frame: Math.max(0, frame - 3),
    fps,
    config: { damping: 18, stiffness: 150, mass: 0.9 },
  });

  const data = beat.chartData || [];
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isPortrait ? "130px 56px 430px 56px" : "90px 140px 175px 140px",
      }}
    >
      {/* Frosted liquid-glass data card (herk-edit-kit glassmorphism + top specular highlight) */}
      <div
        style={{
          width: "100%",
          maxWidth: isPortrait ? 950 : 1380,
          backgroundColor: "rgba(8, 14, 26, 0.72)",
          backgroundImage:
            "linear-gradient(135deg, rgba(255,255,255,0.075) 0%, rgba(255,255,255,0.025) 35%, rgba(8,14,26,0.01) 70%, rgba(255,255,255,0.05) 100%)",
          backdropFilter: "blur(14px) saturate(1.12)",
          border: "1px solid rgba(125, 211, 252, 0.2)",
          borderRadius: 24,
          padding: isPortrait ? "44px 36px" : "48px 56px",
          boxShadow:
            "0 30px 90px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
          transform: `translateY(${interpolate(cardEnter, [0, 1], [28, 0])}px)`,
          opacity: cardEnter,
          display: "flex",
          flexDirection: "column",
          gap: 28,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {beat.kicker && (
            <span
              style={{
                fontFamily: theme.typography.monoFont,
                fontSize: isPortrait ? 21 : 18,
                fontWeight: 700,
                letterSpacing: "0.09em",
                textTransform: "uppercase",
                color: accentColor,
              }}
            >
              {beat.kicker}
            </span>
          )}
          {beat.headline && (
            <div
              style={{
                fontFamily: theme.typography.displayFont,
                fontSize: isPortrait ? 42 : 44,
                fontWeight: 800,
                color: theme.colors.textPrimary,
                letterSpacing: "-0.02em",
                lineHeight: 1.15,
              }}
            >
              {beat.headline}
            </div>
          )}
        </div>

        {/* Staggered horizontal bars with tabular-nums alignment */}
        <div style={{ display: "flex", flexDirection: "column", gap: isPortrait ? 26 : 22 }}>
          {data.map((datum, idx) => {
            const barProgress = spring({
              frame: Math.max(0, frame - 8 - idx * 5),
              fps,
              config: { damping: 18, stiffness: 125 },
            });
            const pct = Math.max(5, (datum.value / maxVal) * 100) * barProgress;
            const barColor = datum.highlight ? accentColor : "#475569";

            return (
              <div key={datum.label} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    fontFamily: theme.typography.displayFont,
                  }}
                >
                  <span
                    style={{
                      fontSize: isPortrait ? 28 : 26,
                      fontWeight: datum.highlight ? 700 : 600,
                      color: datum.highlight
                        ? theme.colors.textPrimary
                        : theme.colors.textSecondary,
                    }}
                  >
                    {datum.label}
                  </span>
                  <span
                    style={{
                      fontFamily: theme.typography.monoFont,
                      fontVariantNumeric: "tabular-nums",
                      fontSize: isPortrait ? 30 : 28,
                      fontWeight: 800,
                      color: datum.highlight ? accentColor : theme.colors.textPrimary,
                    }}
                  >
                    {datum.displayValue}
                  </span>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: isPortrait ? 34 : 32,
                    borderRadius: 10,
                    backgroundColor: "rgba(3, 5, 7, 0.72)",
                    overflow: "hidden",
                    border: "1px solid rgba(125, 211, 252, 0.14)",
                    boxShadow: "inset 0 2px 6px rgba(0, 0, 0, 0.45)",
                  }}
                >
                  <div
                    style={{
                      width: `${pct}%`,
                      height: "100%",
                      borderRadius: 9,
                      background: datum.highlight
                        ? `linear-gradient(90deg, ${barColor}CC 0%, ${barColor} 100%)`
                        : "rgba(100, 116, 139, 0.75)",
                      boxShadow: datum.highlight ? `0 0 24px ${barColor}55` : "none",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {beat.sourceLabel && (
          <div
            style={{
              fontFamily: theme.typography.monoFont,
              fontSize: isPortrait ? 19 : 17,
              color: theme.colors.textSecondary,
              borderTop: "1px solid rgba(125, 211, 252, 0.14)",
              paddingTop: 14,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            DATA // {beat.sourceLabel}
          </div>
        )}
      </div>
    </div>
  );
};
