import { z } from "zod";

export const ChannelThemeSchema = z.object({
  channelId: z.string(),
  channelName: z.string(),
  voice: z.object({
    provider: z.string(),
    defaultVoice: z.string(),
    fallbackVoice: z.string(),
    rate: z.string(),
    pitch: z.string(),
  }),
  colors: z.object({
    background: z.string(),
    surface: z.string(),
    surfaceElevated: z.string(),
    border: z.string(),
    textPrimary: z.string(),
    textSecondary: z.string(),
    accentPrimary: z.string(),
    accentSecondary: z.string(),
    danger: z.string(),
  }),
  typography: z.object({
    displayFont: z.string(),
    bodyFont: z.string(),
    monoFont: z.string(),
  }),
  captions: z.object({
    longFormEnabled: z.boolean(),
    shortsEnabled: z.boolean(),
    wordsPerChunkLong: z.number(),
    wordsPerChunkShort: z.number(),
  }),
  driveRootFolder: z.string(),
});

export type ChannelTheme = z.infer<typeof ChannelThemeSchema>;

export const WordTimestampSchema = z.object({
  word: z.string(),
  start: z.number(),
  end: z.number(),
});

export type WordTimestamp = z.infer<typeof WordTimestampSchema>;

export const ChartBarDatumSchema = z.object({
  label: z.string(),
  value: z.number(),
  displayValue: z.string(),
  highlight: z.boolean().optional(),
});

export const TimelineStepSchema = z.object({
  yearOrStep: z.string(),
  title: z.string(),
  detail: z.string(),
  highlight: z.boolean().optional(),
});

export const VisualBeatSchema = z.object({
  id: z.string(),
  startSec: z.number(),
  endSec: z.number(),
  anchorPhrase: z.string().optional(), // Exact transcript phrase this beat aligns to (-0.2s lead on punchlines)
  type: z.enum(["broll", "stat_callout", "bar_chart", "comparison", "timeline"]),
  brollQuery: z.string().optional(),
  brollFile: z.string().optional(),
  kicker: z.string().optional(),
  headline: z.string().optional(),
  subtext: z.string().optional(),
  metricValue: z.string().optional(),
  metricLabel: z.string().optional(),
  sourceLabel: z.string().optional(),
  accent: z.enum(["primary", "secondary", "danger"]).optional(),
  chartData: z.array(ChartBarDatumSchema).optional(),
  timelineSteps: z.array(TimelineStepSchema).optional(),
});

export type VisualBeat = z.infer<typeof VisualBeatSchema>;

export const ChapterSchema = z.object({
  title: z.string(),
  startSec: z.number(),
});

export type Chapter = z.infer<typeof ChapterSchema>;

export const VideoTrackSchema = z.object({
  id: z.string(),
  title: z.string(),
  script: z.string(),
  audioFile: z.string(),
  timestampsFile: z.string(),
  durationInSeconds: z.number(),
  hookText: z.string().optional(),
  bridgeCta: z.string().optional(),
  chapters: z.array(ChapterSchema).optional(),
  beats: z.array(VisualBeatSchema),
});

export type VideoTrack = z.infer<typeof VideoTrackSchema>;

export const ThumbnailVariantSchema = z.object({
  variant: z.enum(["A", "B"]),
  headline: z.string(), // Max 3 bold words per brand-voice.md
  kicker: z.string().optional(),
  focalMetric: z.string().optional(),
  focalMetricLabel: z.string().optional(),
  heroImage: z.string().optional(), // Relative to public/, e.g. "assets/hero_a.png"
  accent: z.enum(["primary", "secondary", "danger"]).default("primary"),
  layout: z.enum(["stat_split", "hero_spotlight", "versus_chart"]).default("stat_split"),
  miniBars: z.array(ChartBarDatumSchema).optional(),
});

export type ThumbnailVariant = z.infer<typeof ThumbnailVariantSchema>;

export const EpisodeSpecSchema = z.object({
  meta: z.object({
    episodeDate: z.string(),
    title: z.string(),
    slug: z.string(),
    channelId: z.string().default("channel-1-default"),
  }),
  longForm: VideoTrackSchema,
  shorts: z.tuple([VideoTrackSchema, VideoTrackSchema]),
  thumbnails: z.object({
    variantA: ThumbnailVariantSchema,
    variantB: ThumbnailVariantSchema,
  }),
});

export type EpisodeSpec = z.infer<typeof EpisodeSpecSchema>;

export interface LoadedTrackProps {
  track: VideoTrack;
  theme: ChannelTheme;
  words: WordTimestamp[];
}

export interface ThumbnailProps {
  variant: ThumbnailVariant;
  theme: ChannelTheme;
  episodeTitle: string;
}
