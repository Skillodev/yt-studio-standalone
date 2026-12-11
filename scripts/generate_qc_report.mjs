#!/usr/bin/env node
/**
 * Outlier QC Scorecard Generator (`scripts/generate_qc_report.mjs`).
 *
 * Audits `episode/spec.json`, `config/niche_presets.json`, `episode/assets_manifest.json`,
 * and `episode/metadata.md` to produce `episode/QC_Report.md` grading:
 *   1. Hook Strength (0:00-0:15 visual & curiosity hook)
 *   2. Pattern Interrupts & Open Loops (45-60s cadence)
 *   3. Title / Thumbnail A/B/C Alignment (<=3 bold words, niche palette)
 *   4. Dual-Engine Asset Coverage & Synthetic Content Disclosure
 *   5. Visual Pacing vs. Active Niche Preset
 *
 * Usage:
 *   node scripts/generate_qc_report.mjs [--spec episode/spec.json] [--out episode/QC_Report.md]
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
};

const specPath = path.resolve(ROOT, opt("spec", "episode/spec.json"));
const outPath = path.resolve(ROOT, opt("out", "episode/QC_Report.md"));
const manifestPath = path.resolve(ROOT, opt("manifest", "episode/assets_manifest.json"));
const presetsPath = path.join(ROOT, "config", "niche_presets.json");

if (!fs.existsSync(specPath)) {
  console.error(`[ERROR] Spec not found: ${specPath}`);
  process.exit(1);
}

const spec = JSON.parse(fs.readFileSync(specPath, "utf-8"));
const presets = fs.existsSync(presetsPath) ? JSON.parse(fs.readFileSync(presetsPath, "utf-8")) : { niches: {} };
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf-8")) : null;

const nicheKey = spec.meta?.niche || presets.defaultNiche || "ai-tech";
const niche = presets.niches?.[nicheKey];
const beats = spec.longForm?.beats || [];
const dur = Number(spec.longForm?.durationInSeconds || 0);

// 1. Hook strength (0:00-0:15)
const hookBeats = beats.filter((b) => (b.startSec ?? 0) < 15);
const hookScore = hookBeats.length >= 3 ? 9 : hookBeats.length === 2 ? 7.5 : 5.5;

// 2. Visual pacing vs niche target
const avgBeatDur = beats.length
  ? beats.reduce((sum, b) => sum + Math.max(0.5, (b.endSec ?? 0) - (b.startSec ?? 0)), 0) / beats.length
  : 0;
const [minCut, maxCut] = niche?.pacing?.cutIntervalSec || [3, 5];
const pacingInRange = avgBeatDur >= minCut - 0.5 && avgBeatDur <= maxCut + 1.5;
const pacingScore = pacingInRange ? 9 : avgBeatDur <= maxCut + 3 ? 7 : 5.5;

// 3. Thumbnails A/B/C alignment (<= 3 words each)
const thumbs = [spec.thumbnails?.variantA, spec.thumbnails?.variantB, spec.thumbnails?.variantC].filter(Boolean);
const wordIssues = thumbs
  .filter((t) => (t.headline || "").trim().split(/\s+/).filter(Boolean).length > 3)
  .map((t) => `Variant ${t.variant} ("${t.headline}") exceeds 3-word max`);
const thumbScore = thumbs.length >= 3 && !wordIssues.length ? 9.5 : thumbs.length >= 2 && !wordIssues.length ? 8 : 6;

// 4. Open loops / pattern interrupts
const openLoops = beats.filter((b) => Boolean(b.openLoopMarker)).length;
const expectedLoops = Math.max(1, Math.floor(dur / 60));
const loopScore = dur < 60 ? 8.5 : openLoops >= expectedLoops ? 9 : 6.5;

// 5. Dual-engine coverage & disclosure
const flowBeats = beats.filter((b) => b.visualEngine === "GOOGLE_FLOW").length;
const sbBeats = beats.filter((b) => b.visualEngine === "STORYBLOCKS").length;
const requiresDisclosure = Boolean(manifest?.requiresSyntheticDisclosure || flowBeats > 0);

const overall = ((hookScore + pacingScore + thumbScore + loopScore) / 4).toFixed(1);

const lines = [
  `# Outlier QC Report — ${spec.meta?.title || "Untitled Episode"}`,
  "",
  `- **Date:** ${new Date().toISOString().slice(0, 10)}`,
  `- **Niche Preset:** \`${nicheKey}\` (${niche?.label || "Custom"})`,
  `- **Overall Packaging & Pacing Score:** **${overall} / 10**`,
  `- **YouTube Altered/Synthetic Content Disclosure:** ${requiresDisclosure ? "**REQUIRED** (AI-generated Flow or AI Toolkit clips present — check YouTube Studio disclosure box on upload)" : "Not required (no AI-generated video clips recorded)"}`,
  "",
  "## Scorecard Breakdown",
  "",
  "| Check | Score | Details |",
  "| --- | --- | --- |",
  `| Hook Strength (0:00-0:15) | ${hookScore}/10 | ${hookBeats.length} visual beat(s) in the first 15s (target: >=3 rapid beats confirming title/thumbnail). |`,
  `| Visual Pacing | ${pacingScore}/10 | Avg beat length ${avgBeatDur.toFixed(1)}s vs niche target ${minCut}-${maxCut}s. |`,
  `| Thumbnail A/B/C Alignment | ${thumbScore}/10 | ${thumbs.length} variant(s) configured${wordIssues.length ? `; Issues: ${wordIssues.join("; ")}` : " (all <= 3 words)"}. |`,
  `| Open Loops / Pattern Interrupts | ${loopScore}/10 | ${openLoops} open-loop marker(s) across ${Math.round(dur)}s video. |`,
  "",
  "## Dual-Engine Asset Coverage",
  `- \`GOOGLE_FLOW\` beats: ${flowBeats}`,
  `- \`STORYBLOCKS\` beats: ${sbBeats}`,
  `- Remotion / other beats: ${Math.max(0, beats.length - flowBeats - sbBeats)}`,
  "",
  "## Modular Handoff Folders",
  "- `raw_assets/google_flow/`",
  "- `raw_assets/storyblocks_broll/`",
  "- `raw_assets/storyblocks_audio/`",
  "- `out/thumbnails/` (`thumbnail_A.png`, `thumbnail_B.png`, `thumbnail_C.png`)",
  "- `out/long_form.mp4` + `out/long_form.srt`",
  "",
];

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, lines.join("\n"), "utf-8");
console.log(`[QC REPORT] Wrote ${path.relative(ROOT, outPath)} (Score: ${overall}/10)`);
if (requiresDisclosure) {
  console.log("[DISCLOSURE REMINDER] Check YouTube's altered/synthetic content box when uploading.");
}
