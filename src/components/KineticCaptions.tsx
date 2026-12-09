import React, { useMemo } from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ChannelTheme, WordTimestamp } from "../types/episode";

interface KineticCaptionsProps {
  words: WordTimestamp[];
  theme: ChannelTheme;
  isPortrait: boolean;
}

interface CaptionChunk {
  start: number;
  end: number;
  words: WordTimestamp[];
}

export const KineticCaptions: React.FC<KineticCaptionsProps> = ({
  words,
  theme,
  isPortrait,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  const wordsPerChunk = isPortrait
    ? theme.captions.wordsPerChunkShort
    : theme.captions.wordsPerChunkLong;

  const chunks = useMemo<CaptionChunk[]>(() => {
    if (!words.length) return [];
    const result: CaptionChunk[] = [];
    for (let i = 0; i < words.length; i += wordsPerChunk) {
      const slice = words.slice(i, i + wordsPerChunk);
      result.push({
        start: slice[0].start,
        end: slice[slice.length - 1].end,
        words: slice,
      });
    }
    return result;
  }, [words, wordsPerChunk]);

  // Lead captions by 2 frames (~0.067s) ahead of first word per transcript-pacing rules
  const activeChunk = chunks.find(
    (c) => currentSec >= c.start - 0.067 && currentSec <= c.end + 0.16
  );

  if (!activeChunk) return null;

  const chunkStartFrame = Math.floor(activeChunk.start * fps);
  const pop = spring({
    frame: Math.max(0, frame - chunkStartFrame),
    fps,
    config: { damping: 16, stiffness: 220, mass: 0.7 },
  });

  return (
    <div
      style={{
        position: "absolute",
        left: isPortrait ? 64 : 180,
        right: isPortrait ? 130 : 180,
        bottom: isPortrait ? 340 : 88,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        transform: `translateY(${(1 - pop) * 14}px) scale(${0.95 + pop * 0.05})`,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: isPortrait ? "10px 14px" : "8px 12px",
          padding: isPortrait ? "18px 28px" : "14px 26px",
          borderRadius: 16,
          backgroundColor: "rgba(8, 14, 26, 0.86)",
          border: "1px solid rgba(125, 211, 252, 0.24)",
          boxShadow:
            "0 16px 40px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.16)",
          backdropFilter: "blur(10px)",
        }}
      >
        {activeChunk.words.map((w, idx) => {
          const isActive = currentSec >= w.start - 0.04 && currentSec <= w.end + 0.06;
          const isSpoken = currentSec > w.end + 0.06;

          return (
            <span
              key={`${w.start}-${idx}`}
              style={{
                fontFamily: theme.typography.displayFont,
                fontSize: isPortrait ? 52 : 38,
                fontWeight: isActive ? 800 : 700,
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
                color: isActive
                  ? theme.colors.accentPrimary
                  : isSpoken
                    ? theme.colors.textPrimary
                    : "rgba(248, 250, 252, 0.62)",
                transform: isActive ? "scale(1.06)" : "scale(1)",
                display: "inline-block",
                textShadow: isActive ? "0 0 24px rgba(16, 185, 129, 0.45)" : "none",
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};
