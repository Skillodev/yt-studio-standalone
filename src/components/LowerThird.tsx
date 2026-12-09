import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { Chapter, ChannelTheme } from "../types/episode";

interface LowerThirdProps {
  chapters?: Chapter[];
  theme: ChannelTheme;
  channelName: string;
}

export const LowerThird: React.FC<LowerThirdProps> = ({
  chapters = [],
  theme,
  channelName,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;
  const progressPct = Math.min(100, Math.max(0, (frame / Math.max(1, durationInFrames - 1)) * 100));

  let activeChapter: Chapter | undefined;
  for (const ch of chapters) {
    if (currentSec >= ch.startSec) {
      activeChapter = ch;
    }
  }

  return (
    <>
      {/* Top subtle chapter indicator */}
      {activeChapter && (
        <div
          style={{
            position: "absolute",
            top: 38,
            left: 52,
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "10px 20px",
            borderRadius: 999,
            backgroundColor: "rgba(11, 15, 25, 0.78)",
            border: `1px solid ${theme.colors.border}`,
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: "9999px",
              backgroundColor: theme.colors.accentPrimary,
            }}
          />
          <span
            style={{
              fontFamily: theme.typography.monoFont,
              fontSize: 18,
              fontWeight: 700,
              color: theme.colors.textPrimary,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            {activeChapter.title}
          </span>
        </div>
      )}

      {/* Top-right subtle brand watermark */}
      <div
        style={{
          position: "absolute",
          top: 44,
          right: 52,
          fontFamily: theme.typography.monoFont,
          fontSize: 16,
          fontWeight: 600,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: "rgba(248, 250, 252, 0.45)",
        }}
      >
        {channelName}
      </div>

      {/* Slim episode retention progress bar at the very bottom */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 6,
          backgroundColor: "rgba(255,255,255,0.08)",
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: "100%",
            background: `linear-gradient(90deg, ${theme.colors.accentPrimary} 0%, ${theme.colors.accentSecondary} 100%)`,
          }}
        />
      </div>
    </>
  );
};
