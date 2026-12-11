# Upgrading `yt-studio-standalone` to v1.1.0 (DRAFT)

> **DRAFT:** Pending final review before release.

## What's new
- **Quality & Review Gates:** Built-in Stage 1 research check, Stage 4 Video Reviewer QA gate (blocks upload until a video scores `READY TO PUBLISH` with zero blockers), CTA timing check, Outlier QC scorecard, and Stage 7 post-publish learnings.
- **Broadcast-Safe Audio & Real Motion:** Two-pass `-14 LUFS` loudness normalization with a `-3 dB` pre-AAC peak limiter, standalone `.srt` subtitles, real Remotion animation for kinetic and CTA beats (`MOTION_RENDER=clips`), pre-render time estimates, and a `--draft` flag for fast stills previews.
- **Google Flow (Optional, Automatic Fallback — Beta):** `FLOW_ENABLED=auto` is now the default (`false` turns Flow off; `true` asks before falling back). Uses your own signed-in Google account in Chrome or Edge after a one-time notice saved locally in `.local/flow_consent.json` (gitignored).

## What you need to do
1. Pull the latest changes and run `npm run setup` followed by `npm run doctor`.
2. Compare your `.env` with `.env.example` and add any new keys you want to customize:
   ```env
   FLOW_ENABLED=auto
   FLOW_MAX_PARALLEL=2
   MOTION_PRESETS=on
   MOTION_RENDER=clips
   STORYBLOCKS_ENABLED=false
   VOICE_PROVIDER=edge-tts
   RESEARCH_GATE=on
   ```
3. Before your first Google Flow run, answer the one-time browser notice (`y`/`n`). Answering `n` treats Flow as `FLOW_ENABLED=false` (reset anytime with `node scripts/flow_jobs.mjs --plan --reset-notice`).
4. Use `--draft` on `render_longform_fast.mjs` whenever you want a fast stills preview before a final `clips` render.

## Known limits
- **Google Flow is beta (live Flow generation not yet verified):** Availability depends on your country, age (18+), and daily Google Flow credits. If Flow is unavailable for any reason (not signed in, unsupported country, under 18, daily credits used up, CAPTCHA/consent prompt, or page layout change), the pipeline falls back automatically to Storyblocks (if enabled) → Pexels → Wikimedia → Remotion graphics without stalling, and lets you drop hand-generated clips into `raw_assets/google_flow/`.
- **CPU render speed for animated beats:** On CPU-only machines, `MOTION_RENDER=clips` adds ~35 seconds per animated second of kinetic/CTA footage; use `--draft` or `MOTION_RENDER=stills` for quick previews.
- **Storyblocks & Drive:** Storyblocks is off by default (`STORYBLOCKS_ENABLED=false`) and requires your own license; Stage 6 Drive upload requires the authenticated `gdrive` CLI.
