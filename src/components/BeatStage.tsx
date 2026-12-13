import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { ChannelTheme, VisualBeat } from "../types/episode";
import { BRollLayer } from "./BRollLayer";
import { CtaOverlay } from "./CtaOverlay";
import { DataChartCard } from "./DataChartCard";
import { Callout, FilmGrainOverlay, KineticText, MotionStageWrapper } from "./MotionPresets";
import { StatCalloutCard } from "./StatCalloutCard";
import { TimelineCard } from "./TimelineCard";

function resolveAccent(theme: ChannelTheme, accent?: VisualBeat["accent"]): string {
  if (accent === "secondary") return theme.colors.accentSecondary;
  if (accent === "danger") return theme.colors.danger;
  return theme.colors.accentPrimary;
}

const SingleBeat: React.FC<{
  beat: VisualBeat;
  theme: ChannelTheme;
  isPortrait: boolean;
  index: number;
  offsetFrames: number;
}> = ({ beat, theme, isPortrait, index, offsetFrames }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const accentColor = resolveAccent(theme, beat.accent);

  const fadeFrames = Math.min(8, Math.floor(durationInFrames / 4));
  const opacity = interpolate(
    frame,
    [0, fadeFrames, Math.max(fadeFrames + 1, durationInFrames - fadeFrames), durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const isOverlayCard = beat.type !== "broll" && beat.type !== "cta";
  const motionEnabled = theme.motion?.enabled !== false;
  const isDataBeat =
    beat.type === "bar_chart" || beat.type === "comparison" || beat.type === "timeline";

  return (
    <AbsoluteFill style={{ opacity }}>
      <MotionStageWrapper
        preset={beat.motionPreset}
        enabled={motionEnabled}
        colorGrade={theme.motion?.colorGrade}
      >
        <BRollLayer
          brollFile={beat.brollFile}
          theme={theme}
          accentColor={accentColor}
          dimIntensity={isOverlayCard ? 0.72 : 0.36}
          seed={index}
          motif={isDataBeat ? "grid" : "soft"}
          offsetFrames={offsetFrames}
        />
      </MotionStageWrapper>

      {beat.type === "broll" && beat.motionPreset === "kinetic_text" && beat.headline && (
        <KineticText
          text={beat.headline}
          accentColor={accentColor}
          fontFamily={theme.typography.displayFont}
          isPortrait={isPortrait}
        />
      )}

      {beat.motionPreset === "callout" && (
        <Callout label={beat.kicker || beat.metricValue} accentColor={accentColor} />
      )}

      {beat.type === "broll" && beat.headline && (
        <div
          style={{
            position: "absolute",
            left: isPortrait ? 64 : 110,
            right: isPortrait ? 140 : 280,
            top: isPortrait ? 220 : 160,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          {beat.kicker && (
            <span
              style={{
                fontFamily: theme.typography.monoFont,
                fontSize: isPortrait ? 24 : 20,
                fontWeight: 700,
                color: accentColor,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
              }}
            >
              {beat.kicker}
            </span>
          )}
          <div
            style={{
              fontFamily: theme.typography.displayFont,
              fontSize: isPortrait ? 58 : 64,
              fontWeight: 900,
              color: theme.colors.textPrimary,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              textShadow: "0 10px 30px rgba(0,0,0,0.65)",
            }}
          >
            {beat.headline}
          </div>
          {beat.subtext && (
            <div
              style={{
                fontFamily: theme.typography.bodyFont,
                fontSize: isPortrait ? 30 : 28,
                color: theme.colors.textSecondary,
                maxWidth: 820,
                textShadow: "0 4px 18px rgba(0,0,0,0.7)",
              }}
            >
              {beat.subtext}
            </div>
          )}
        </div>
      )}

      {beat.type === "stat_callout" && (
        <StatCalloutCard
          beat={beat}
          theme={theme}
          accentColor={accentColor}
          isPortrait={isPortrait}
        />
      )}

      {(beat.type === "bar_chart" || beat.type === "comparison") && (
        <DataChartCard
          beat={beat}
          theme={theme}
          accentColor={accentColor}
          isPortrait={isPortrait}
        />
      )}

      {beat.type === "timeline" && (
        <TimelineCard
          beat={beat}
          theme={theme}
          accentColor={accentColor}
          isPortrait={isPortrait}
        />
      )}

      {beat.type === "cta" && (
        <CtaOverlay
          beat={beat}
          theme={theme}
          accentColor={accentColor}
          isPortrait={isPortrait}
        />
      )}

      {motionEnabled && <FilmGrainOverlay opacity={theme.motion?.filmGrain ?? 0.04} />}
    </AbsoluteFill>
  );
};

export const BeatStage: React.FC<{
  beats: VisualBeat[];
  theme: ChannelTheme;
  isPortrait: boolean;
}> = ({ beats, theme, isPortrait }) => {
  const { fps, durationInFrames } = useVideoConfig();

  if (!beats.length) {
    return (
      <BRollLayer
        brollFile="procedural"
        theme={theme}
        accentColor={theme.colors.accentPrimary}
        dimIntensity={0.4}
      />
    );
  }

  return (
    <AbsoluteFill style={{ backgroundColor: theme.colors.background }}>
      {beats.map((beat, idx) => {
        const from = Math.max(0, Math.floor(beat.startSec * fps));
        const end = Math.min(durationInFrames, Math.ceil(beat.endSec * fps));
        const dur = Math.max(1, end - from);

        return (
          <Sequence key={beat.id} from={from} durationInFrames={dur}>
            <SingleBeat beat={beat} theme={theme} isPortrait={isPortrait} index={idx} offsetFrames={from} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
