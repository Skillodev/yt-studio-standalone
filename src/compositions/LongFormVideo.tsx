import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import { BeatStage } from "../components/BeatStage";
import { KineticCaptions } from "../components/KineticCaptions";
import { LowerThird } from "../components/LowerThird";
import type { LoadedTrackProps } from "../types/episode";

export const LongFormVideo: React.FC<LoadedTrackProps> = ({
  track,
  theme,
  words,
}) => {
  return (
    <AbsoluteFill style={{ backgroundColor: theme.colors.background }}>
      {/* Narration audio track */}
      {track.audioFile && <Audio src={staticFile(track.audioFile)} />}

      {/* Alternating B-Roll + animated data/callout/timeline visual beats */}
      <BeatStage beats={track.beats} theme={theme} isPortrait={false} />

      {/* Top chapter indicator & bottom retention progress bar */}
      <LowerThird
        chapters={track.chapters}
        theme={theme}
        channelName={theme.channelName}
      />

      {/* Word-level synchronized kinetic captions */}
      {theme.captions.longFormEnabled && words.length > 0 && (
        <KineticCaptions words={words} theme={theme} isPortrait={false} />
      )}
    </AbsoluteFill>
  );
};
