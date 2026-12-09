# CLAUDE.md — Standalone YouTube Production Studio

This repository is a **$0/month, local-first YouTube Production Studio** built for both **Google Antigravity** and **Claude Code** (zero n8n, zero Docker, zero paid video-rendering APIs).

## Primary Production Workflow
Read and follow [`.agents/skills/produce-youtube-pack/SKILL.md`](.agents/skills/produce-youtube-pack/SKILL.md) whenever asked to research, script, render, or deliver a YouTube episode pack.

## Channel Editorial & Theme Rules
Before writing scripts, hooks, or metadata, always read the active channel folder (default: `channel-1-default`):
- Editorial persona, pacing, and banned clichés: [`channels/channel-1-default/brand-voice.md`](channels/channel-1-default/brand-voice.md)
- Palette, fonts, voice ID, and caption settings: [`channels/channel-1-default/theme.json`](channels/channel-1-default/theme.json)

## Local Toolchain & Commands
- **Python 3.12 Audio Environment (`$0` TTS + Word Alignment):**
  - Windows: `.venv\Scripts\python.exe scripts/tts_and_align.py --spec episode/spec.json --update-spec`
  - macOS/Linux: `.venv/bin/python scripts/tts_and_align.py --spec episode/spec.json --update-spec`
- **Transcript-Locked Beat & Chapter Sync (`-0.15s` visual punchline lead):**
  - `node scripts/sync_beats_to_transcript.mjs` (or `npm run sync:beats`)
- **Stock B-Roll + Zero-API-Key Dark Graph-Paper Fallback:**
  - `node scripts/fetch_broll.mjs --spec episode/spec.json --update-spec` (or `npm run broll`)
- **Fast Local Long-Form Renderer (Recommended on CPU — ~20x faster than full Headless Chrome):**
  - `node scripts/render_longform_fast.mjs` (or `npm run render:long-fast`)
  - Renders each beat via Remotion `LongFormClean` (`1920x1080`), then assembles 30fps H.264 with live Whisper `.ass` karaoke captions and `-14 LUFS` loudness normalization via FFmpeg.
- **Shorts, Thumbnails & Full Remotion Batch Render:**
  - `node scripts/render_episode.mjs` (or `npm run render:pack`)
  - Interactive timeline preview: `npm run dev` (`npx remotion studio`)
- **Google Drive Delivery (`YouTube Content Factory`):**
  - Invoke `gdrive` directly from shell (see Stage 6 of `SKILL.md`) or run `npm run drive:upload`.

## Privacy & Git Hygiene
Never commit personal episode files, generated media, or credentials. `.gitignore` strictly excludes `.env`, `.venv/`, `out/`, `public/audio/`, `public/broll/`, `public/assets/`, `public/timestamps/`, and `episode/*` (whitelisting only `episode/spec.example.json`).
