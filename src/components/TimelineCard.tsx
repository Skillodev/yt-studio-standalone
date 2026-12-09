import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ChannelTheme, VisualBeat } from "../types/episode";

interface TimelineCardProps {
  beat: VisualBeat;
  theme: ChannelTheme;
  accentColor: string;
  isPortrait: boolean;
}

export const TimelineCard: React.FC<TimelineCardProps> = ({
  beat,
  theme,
  accentColor,
  isPortrait,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const steps = beat.timelineSteps || [];

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isPortrait ? "130px 56px 430px 56px" : "90px 120px 175px 120px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: isPortrait ? 950 : 1500,
          backgroundColor: "rgba(17, 24, 39, 0.9)",
          border: `1.5px solid ${theme.colors.border}`,
          borderRadius: 28,
          padding: isPortrait ? "40px 36px" : "48px 52px",
          boxShadow: "0 28px 80px rgba(0, 0, 0, 0.55)",
          display: "flex",
          flexDirection: "column",
          gap: 32,
        }}
      >
        <div>
          {beat.kicker && (
            <div
              style={{
                fontFamily: theme.typography.monoFont,
                fontSize: isPortrait ? 21 : 18,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: accentColor,
                marginBottom: 8,
              }}
            >
              {beat.kicker}
            </div>
          )}
          {beat.headline && (
            <div
              style={{
                fontFamily: theme.typography.displayFont,
                fontSize: isPortrait ? 40 : 42,
                fontWeight: 800,
                color: theme.colors.textPrimary,
                letterSpacing: "-0.02em",
              }}
            >
              {beat.headline}
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: isPortrait ? "column" : "row",
            gap: isPortrait ? 20 : 24,
            alignItems: "stretch",
          }}
        >
          {steps.map((step, idx) => {
            const p = spring({
              frame: Math.max(0, frame - idx * 7),
              fps,
              config: { damping: 16, stiffness: 150 },
            });
            const borderCol = step.highlight ? accentColor : theme.colors.border;

            return (
              <div
                key={`${step.yearOrStep}-${idx}`}
                style={{
                  flex: 1,
                  padding: isPortrait ? "24px 26px" : "28px 28px",
                  borderRadius: 20,
                  backgroundColor: step.highlight
                    ? `${accentColor}16`
                    : "rgba(30, 41, 59, 0.72)",
                  border: `1.5px solid ${borderCol}`,
                  transform: `translateY(${interpolate(p, [0, 1], [24, 0])}px)`,
                  opacity: p,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    fontFamily: theme.typography.monoFont,
                    fontSize: isPortrait ? 22 : 20,
                    fontWeight: 800,
                    color: step.highlight ? accentColor : theme.colors.accentSecondary,
                  }}
                >
                  {step.yearOrStep}
                </div>
                <div
                  style={{
                    fontFamily: theme.typography.displayFont,
                    fontSize: isPortrait ? 30 : 28,
                    fontWeight: 800,
                    color: theme.colors.textPrimary,
                    lineHeight: 1.2,
                  }}
                >
                  {step.title}
                </div>
                <div
                  style={{
                    fontFamily: theme.typography.bodyFont,
                    fontSize: isPortrait ? 23 : 21,
                    color: theme.colors.textSecondary,
                    lineHeight: 1.4,
                  }}
                >
                  {step.detail}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
