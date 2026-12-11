# Changelog — `yt-studio-standalone`

All notable changes to the open-source **$0/month Standalone YouTube Production Studio** are documented here.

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
