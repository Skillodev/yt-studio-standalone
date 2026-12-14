# Changelog — `yt-studio-standalone`

All notable changes to the open-source **$0/month Standalone YouTube Production Studio** are documented here.

---

## v1.2.1 — Clearer requirements (2026-12-14)

- The skill now states what it needs up front: your own computer, internet for setup and this studio.
- If setup cannot run (sandbox or no network), the skill still delivers research, scripts, titles and thumbnail briefs, and says what was skipped.

## v1.2.0 — Shorts cutter and monetization check (2026-12-13)

- New `scripts/cut_shorts.mjs`: cut 9:16 Shorts from a finished long video, with title, captions, zoom areas and a call to action.
- Research stage now checks whether outlier channels are monetized, when a research tool can tell.
- Optional hook for an add-on voice provider. The free voice is unchanged.
- First-time setup asks whether to connect a research tool, add a key, or skip.
- Scene backgrounds now follow the channel theme colors and vary per scene (standalone engine).
- Card push-in capped at 4% so the chapter label and watermark are no longer cropped.

## v1.1.1 — First-Run Fixes (2026-12-11)

### What's new
- **Safe `episode/spec.json` fallback everywhere:** `src/Root.tsx` (via `@episode-spec` alias in `tsconfig.json` and `remotion.config.ts`) and all studio scripts now fall back cleanly to `episode/spec.example.json` when `episode/spec.json` does not exist yet, so `npm run lint` and smoke tests never crash with raw module-not-found errors on a fresh clone.
- **Clearer `npm run doctor` preflight:** Missing `episode/spec.json` is now reported as `[FAIL]` with the direct fix (`Run npm run setup`) instead of `[WARN]`.
- **Upfront render preflight checks:** `scripts/render_episode.mjs` and `scripts/render_longform_fast.mjs` now verify required spec and audio files *before* downloading Chromium or bundling, printing plain-English next steps; `npm run render:smoke` renders cleanly muted when narration audio has not been generated yet.
- **Simpler Quickstart:** `README.md` now leads with `npm run setup` → `npm run doctor` → `npm run tts:smoke` → `npm run render:smoke` (with manual steps tucked into a collapsible note).

---

## v1.1.0 — DRAFT (2026-12-11)

> **DRAFT:** Pending final review before release.

### What's new
- **One-Command Setup & Preflight:** Added `npm run setup`, `npm run doctor`, and a cross-platform Python runner for Windows, macOS, and Linux.
- **Research Gate, Video Reviewer QA & Stage 7 Learnings:** Added outlier research validation (`npm run research:check`), an automated Video Reviewer QA gate (`npm run review`) that holds Stage 6 delivery until `READY TO PUBLISH` (8.0+ with zero blockers), CTA placement checks (`npm run cta:check`), an Outlier QC scorecard (`npm run qc:report`), and post-publish learnings tracking (`npm run learnings:check`).
- **Motion Presets, `--draft` Previews & Broadcast-Safe Audio:** Added Remotion motion presets (`MOTION_RENDER=clips` default, `--draft` for quick stills previews), a pre-render animated-beat time estimate, a duplicate-headline guard preventing `stat_callout` + `kinetic_text` overlap, standalone `.srt` subtitle export, and two-pass `-14 LUFS` loudness normalization + `-3 dB` pre-AAC peak limiting with post-render verification.
- **Niche Presets, Thumbnail C & Multi-Provider Voiceover:** Added 5 ready-to-use niche presets (`ai-tech`, `true-crime`, `psychology`, `documentaries`, `geography`), optional 3rd thumbnail variant (`ThumbnailC`), and multi-provider voiceover (`edge-tts` default, optional Storyblocks or manual audio drop-in, plus silence trimming).
- **Google Flow (Optional, Automatic Fallback — Beta, Live Flow Generation Not Yet Verified):** Added `FLOW_ENABLED=auto` default (`false` / `true` available), a one-time first-run notice stored locally in gitignored `.local/flow_consent.json`, concurrency/cost guardrails (`FLOW_MAX_PARALLEL=2`, >6 clip warning, >10 clip confirmation), automatic non-stalling fallback (Storyblocks if enabled → Pexels → Wikimedia → Remotion graphics), and a Stage 5 YouTube synthetic-content disclosure reminder.

### What you need to do
- Run `npm run setup` and `npm run doctor`, then sync new keys from `.env.example` into your local `.env`. See [`UPGRADING.md`](UPGRADING.md).

### Known limits
- **Google Flow is beta (live Flow generation not yet verified):** Availability depends on your country, age (18+), and daily credits; automatic fallback ensures runs never stall if Flow is unavailable.
- **CPU render time:** Animated kinetic/CTA beats in `MOTION_RENDER=clips` mode take ~35 seconds per animated second on CPU; pass `--draft` for quick stills previews.

---

## v1.0.0 (2026-12-09)
- Initial open-source release of `yt-studio-standalone` (Remotion 4, `edge-tts` + `faster-whisper`, fast FFmpeg+ASS long-form renderer, Whisper beat sync, and Google Drive delivery).
