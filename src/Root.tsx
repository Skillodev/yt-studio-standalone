import "./index.css";
import React from "react";
import { Composition, Still, staticFile } from "remotion";
import rawSpec from "@episode-spec";
import defaultTheme from "../channels/channel-1-default/theme.json";
import nichePresets from "../config/niche_presets.json";
import { LongFormVideo } from "./compositions/LongFormVideo";
import { ShortClip } from "./compositions/ShortClip";
import { ThumbnailStill } from "./compositions/ThumbnailStill";
import { ProofDriveStill, ProofGitHubStill } from "./compositions/ProofStills";
import {
  ChannelThemeSchema,
  EpisodeSpecSchema,
  type LoadedTrackProps,
  type ThumbnailProps,
  type WordTimestamp,
} from "./types/episode";

// Every channels/<id>/theme.json is bundled, so new channels need no code change.
declare const require: {
  context(
    directory: string,
    useSubdirectories: boolean,
    regExp: RegExp,
  ): { keys(): string[]; (key: string): unknown };
};
const channelThemes = require.context("../channels", true, /theme\.json$/);

const FPS = 30;

const parsedSpec = EpisodeSpecSchema.parse(rawSpec);
const themeKey = `./${parsedSpec.meta.channelId}/theme.json`;
const hasChannelTheme = channelThemes.keys().includes(themeKey);
if (!hasChannelTheme) {
  console.warn(`[THEME] No theme for "${parsedSpec.meta.channelId}", using channel-1-default`);
}
const baseTheme = ChannelThemeSchema.parse(hasChannelTheme ? channelThemes(themeKey) : defaultTheme);
const activeNichePreset = parsedSpec.meta.niche
  ? nichePresets.niches[parsedSpec.meta.niche]
  : undefined;
const parsedTheme = activeNichePreset
  ? {
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        ...activeNichePreset.colors,
      },
    }
  : baseTheme;

async function resolvePlayableAudioFile(audioFile: string): Promise<string> {
  if (!audioFile) return "";
  try {
    const res = await fetch(staticFile(audioFile), { method: "HEAD" });
    return res.ok ? audioFile : "";
  } catch {
    return "";
  }
}

async function loadTrackWords(timestampsFile: string): Promise<{
  words: WordTimestamp[];
  durationInSeconds?: number;
}> {
  if (!timestampsFile) return { words: [] };
  try {
    const res = await fetch(staticFile(timestampsFile));
    if (!res.ok) return { words: [] };
    const data = await res.json();
    return {
      words: Array.isArray(data.words) ? data.words : [],
      durationInSeconds:
        typeof data.durationInSeconds === "number" ? data.durationInSeconds : undefined,
    };
  } catch {
    return { words: [] };
  }
}

export const RemotionRoot: React.FC = () => {
  const longFormDefaultProps: LoadedTrackProps = {
    track: parsedSpec.longForm,
    theme: parsedTheme,
    words: [],
  };

  const short1DefaultProps: LoadedTrackProps = {
    track: parsedSpec.shorts[0],
    theme: parsedTheme,
    words: [],
  };

  const short2DefaultProps: LoadedTrackProps = {
    track: parsedSpec.shorts[1],
    theme: parsedTheme,
    words: [],
  };

  const thumbAProps: ThumbnailProps = {
    variant: parsedSpec.thumbnails.variantA,
    theme: parsedTheme,
    episodeTitle: parsedSpec.meta.title,
  };

  const thumbBProps: ThumbnailProps = {
    variant: parsedSpec.thumbnails.variantB,
    theme: parsedTheme,
    episodeTitle: parsedSpec.meta.title,
  };

  const thumbCProps: ThumbnailProps = {
    variant: parsedSpec.thumbnails.variantC ?? {
      ...parsedSpec.thumbnails.variantB,
      variant: "C",
      accent: "danger",
    },
    theme: parsedTheme,
    episodeTitle: parsedSpec.meta.title,
  };

  return (
    <>
      <Composition
        id="LongFormVideo"
        component={LongFormVideo as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={Math.max(90, Math.ceil(parsedSpec.longForm.durationInSeconds * FPS))}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={longFormDefaultProps as unknown as Record<string, unknown>}
        calculateMetadata={async ({ props }) => {
          const typed = props as unknown as LoadedTrackProps;
          const [{ words, durationInSeconds }, audioFile] = await Promise.all([
            loadTrackWords(typed.track.timestampsFile),
            resolvePlayableAudioFile(typed.track.audioFile),
          ]);
          const durSec = durationInSeconds ?? typed.track.durationInSeconds;
          return {
            durationInFrames: Math.max(90, Math.ceil(durSec * FPS)),
            props: {
              ...typed,
              track: { ...typed.track, audioFile },
              words,
            } as unknown as Record<string, unknown>,
          };
        }}
      />

      <Composition
        id="ShortClip1"
        component={ShortClip as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={Math.max(90, Math.ceil(parsedSpec.shorts[0].durationInSeconds * FPS))}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={short1DefaultProps as unknown as Record<string, unknown>}
        calculateMetadata={async ({ props }) => {
          const typed = props as unknown as LoadedTrackProps;
          const [{ words, durationInSeconds }, audioFile] = await Promise.all([
            loadTrackWords(typed.track.timestampsFile),
            resolvePlayableAudioFile(typed.track.audioFile),
          ]);
          const durSec = durationInSeconds ?? typed.track.durationInSeconds;
          return {
            durationInFrames: Math.max(90, Math.ceil(durSec * FPS)),
            props: {
              ...typed,
              track: { ...typed.track, audioFile },
              words,
            } as unknown as Record<string, unknown>,
          };
        }}
      />

      <Composition
        id="ShortClip2"
        component={ShortClip as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={Math.max(90, Math.ceil(parsedSpec.shorts[1].durationInSeconds * FPS))}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={short2DefaultProps as unknown as Record<string, unknown>}
        calculateMetadata={async ({ props }) => {
          const typed = props as unknown as LoadedTrackProps;
          const [{ words, durationInSeconds }, audioFile] = await Promise.all([
            loadTrackWords(typed.track.timestampsFile),
            resolvePlayableAudioFile(typed.track.audioFile),
          ]);
          const durSec = durationInSeconds ?? typed.track.durationInSeconds;
          return {
            durationInFrames: Math.max(90, Math.ceil(durSec * FPS)),
            props: {
              ...typed,
              track: { ...typed.track, audioFile },
              words,
            } as unknown as Record<string, unknown>,
          };
        }}
      />

      <Composition
        id="LongFormClean"
        component={LongFormVideo as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={Math.max(90, Math.ceil(parsedSpec.longForm.durationInSeconds * FPS))}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={longFormDefaultProps as unknown as Record<string, unknown>}
      />

      <Still
        id="ThumbnailA"
        component={ThumbnailStill as unknown as React.FC<Record<string, unknown>>}
        width={1280}
        height={720}
        defaultProps={thumbAProps as unknown as Record<string, unknown>}
      />

      <Still
        id="ThumbnailB"
        component={ThumbnailStill as unknown as React.FC<Record<string, unknown>>}
        width={1280}
        height={720}
        defaultProps={thumbBProps as unknown as Record<string, unknown>}
      />

      <Still
        id="ThumbnailC"
        component={ThumbnailStill as unknown as React.FC<Record<string, unknown>>}
        width={1280}
        height={720}
        defaultProps={thumbCProps as unknown as Record<string, unknown>}
      />

      <Still
        id="ProofGitHub"
        component={ProofGitHubStill}
        width={1920}
        height={1080}
      />

      <Still
        id="ProofDrive"
        component={ProofDriveStill}
        width={1920}
        height={1080}
      />
    </>
  );
};
