import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import type { ThumbnailProps } from "../types/episode";

export const ThumbnailStill: React.FC<ThumbnailProps> = ({ variant, theme }) => {
  const accentColor =
    variant.accent === "secondary"
      ? theme.colors.accentSecondary
      : variant.accent === "danger"
        ? theme.colors.danger
        : theme.colors.accentPrimary;

  const hasHeroImage = Boolean(variant.heroImage);
  const bars = variant.miniBars || [];
  const maxVal = Math.max(...bars.map((b) => b.value), 1);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.colors.background,
        overflow: "hidden",
        fontFamily: theme.typography.displayFont,
      }}
    >
      {/* Hybrid hero background image (generated via image-generator subagent) */}
      {hasHeroImage && (
        <Img
          src={staticFile(variant.heroImage!)}
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            width: "68%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      )}

      {/* Subtle architectural grid on the dark slate side */}
      <svg
        width="1280"
        height="720"
        style={{ position: "absolute", inset: 0, opacity: hasHeroImage ? 0.14 : 0.24 }}
      >
        <defs>
          <pattern id={`thumb-grid-${variant.variant}`} width="64" height="64" patternUnits="userSpaceOnUse">
            <path d="M 64 0 L 0 0 0 64" fill="none" stroke={theme.colors.border} strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="1280" height="720" fill={`url(#thumb-grid-${variant.variant})`} />
      </svg>

      {/* High-contrast dark slate directional gradient for crisp 3-word readability */}
      <AbsoluteFill
        style={{
          background: hasHeroImage
            ? `linear-gradient(95deg, ${theme.colors.background} 0%, ${theme.colors.background}F2 42%, rgba(11,15,25,0.45) 75%, rgba(11,15,25,0.18) 100%)`
            : `radial-gradient(circle at 82% 30%, ${accentColor}38 0%, transparent 52%), linear-gradient(120deg, ${theme.colors.background} 0%, #0F172A 100%)`,
        }}
      />

      {/* Accent edge bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 14,
          backgroundColor: accentColor,
        }}
      />

      {/* Main Layout */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          padding: "56px 68px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 44,
        }}
      >
        {/* Left: Kicker + Max 3 Bold Words */}
        <div
          style={{
            flex: 1.15,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 24,
          }}
        >
          {variant.kicker && (
            <div
              style={{
                display: "inline-flex",
                alignSelf: "flex-start",
                padding: "10px 22px",
                borderRadius: 12,
                backgroundColor: accentColor,
                color: "#0B0F19",
                fontFamily: theme.typography.monoFont,
                fontSize: 26,
                fontWeight: 900,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              {variant.kicker}
            </div>
          )}

          <div
            style={{
              fontSize: 112,
              fontWeight: 900,
              lineHeight: 0.96,
              letterSpacing: "-0.04em",
              color: theme.colors.textPrimary,
              textTransform: "uppercase",
              textShadow: "0 12px 40px rgba(0,0,0,0.75)",
            }}
          >
            {variant.headline}
          </div>

          {variant.focalMetric && (
            <div
              style={{
                display: "inline-flex",
                alignSelf: "flex-start",
                alignItems: "baseline",
                gap: 16,
                padding: "14px 26px",
                borderRadius: 16,
                backgroundColor: "rgba(17, 24, 39, 0.92)",
                border: `2px solid ${accentColor}`,
                boxShadow: `0 16px 40px rgba(0,0,0,0.5)`,
              }}
            >
              <span
                style={{
                  fontFamily: theme.typography.monoFont,
                  fontSize: 58,
                  fontWeight: 900,
                  color: accentColor,
                  lineHeight: 1,
                }}
              >
                {variant.focalMetric}
              </span>
              {variant.focalMetricLabel && (
                <span
                  style={{
                    fontSize: 26,
                    fontWeight: 700,
                    color: theme.colors.textPrimary,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                  }}
                >
                  {variant.focalMetricLabel}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: Programmatic mini-chart card when no hero image is set (or versus_chart layout) */}
        {(!hasHeroImage || variant.layout === "versus_chart") && bars.length > 0 && (
          <div
            style={{
              flex: 0.85,
              backgroundColor: "rgba(17, 24, 39, 0.92)",
              border: `2px solid ${theme.colors.border}`,
              borderRadius: 24,
              padding: "34px 36px",
              boxShadow: "0 24px 60px rgba(0,0,0,0.65)",
              display: "flex",
              flexDirection: "column",
              gap: 24,
            }}
          >
            {bars.map((bar) => {
              const pct = Math.max(12, (bar.value / maxVal) * 100);
              return (
                <div key={bar.label} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 28,
                        fontWeight: 800,
                        color: bar.highlight ? theme.colors.textPrimary : theme.colors.textSecondary,
                      }}
                    >
                      {bar.label}
                    </span>
                    <span
                      style={{
                        fontFamily: theme.typography.monoFont,
                        fontSize: 32,
                        fontWeight: 900,
                        color: bar.highlight ? accentColor : theme.colors.textPrimary,
                      }}
                    >
                      {bar.displayValue}
                    </span>
                  </div>
                  <div
                    style={{
                      width: "100%",
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: "#1E293B",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        height: "100%",
                        borderRadius: 10,
                        backgroundColor: bar.highlight ? accentColor : "#475569",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
