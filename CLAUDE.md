# CLAUDE.md — Standalone YouTube Production Studio

This repository is a **$0/month, local-first YouTube Production Studio** built for both **Google Antigravity** and **Claude Code** (zero n8n, zero Docker, zero paid video-rendering APIs).

> Keep `CLAUDE.md` and `AGENTS.md` in sync so both Claude Code and Google Antigravity follow the exact same rules.

## First-time setup (ask once)
When someone sets up this studio, or first asks for niche research, ask in plain English which they want:
1. **Connect a research tool** (NexLev, vidIQ or similar) as a connector in their AI app.
2. **Add an optional API key** to `.env`, such as `PEXELS_API_KEY` for stock footage.
3. **Skip.** The studio works without either.

The user types keys into `.env` themselves. Never ask for a key in chat, and never print `.env` values.

## Primary Production Workflow
Read and follow [`.agents/skills/produce-youtube-pack/SKILL.md`](.agents/skills/produce-youtube-pack/SKILL.md) whenever asked to research, script, render, or deliver a YouTube episode pack.

## Channel Editorial & Theme Rules
Before writing scripts, hooks, or metadata, always read the active channel folder (default: `channel-1-default`):
- Editorial persona, pacing, and banned clichés: [`channels/channel-1-default/brand-voice.md`](channels/channel-1-default/brand-voice.md)
- Palette, fonts, voice ID, and caption settings: [`channels/channel-1-default/theme.json`](channels/channel-1-default/theme.json)

## Local Toolchain & Cross-Platform Commands (Windows, macOS, Linux)
- **Preflight & One-Command Setup:**
  - `npm run doctor` — Read-only check of Node, Python 3.12, `uv`, FFmpeg/FFprobe, `.venv`, `.env`, and disk space.
  - `npm run setup` — Safe local setup (installs deps, creates `.venv`, copies starter config files if missing).
- **Python 3.12 Audio Environment (`$0` TTS + Word Alignment):**
  - `npm run tts` (runs `node scripts/run_python.mjs scripts/tts_and_align.py --spec episode/spec.json --update-spec`)
  - `npm run tts:smoke` — Fast 5-second end-to-end TTS + Whisper smoke test.
- **Transcript-Locked Beat & Chapter Sync (`-0.15s` visual punchline lead):**
  - `npm run sync:beats` (`node scripts/sync_beats_to_transcript.mjs`)
- **Stock B-Roll + Zero-API-Key Dark Graph-Paper Fallback:**
  - `npm run broll` (`node scripts/fetch_broll.mjs --spec episode/spec.json --update-spec`)
- **Fast Local Long-Form Renderer (Recommended on CPU — ~20x faster than full Headless Chrome):**
  - `npm run render:long-fast` (`node scripts/render_longform_fast.mjs`)
- **Shorts, Thumbnails & Full Remotion Batch Render:**
  - `npm run render:pack` (`node scripts/render_episode.mjs`)
  - `npm run render:smoke` — Fast 2-second preview + thumbnail smoke test.
  - Interactive timeline preview: `npm run dev` (`npx remotion studio`)
- **Google Drive Delivery (`YouTube Content Factory`):**
  - Invoke `gdrive` directly from shell (see Stage 6 of `SKILL.md`) or run `npm run drive:upload`.

## Privacy & Git Hygiene
Never commit personal episode files, generated media, stock footage, or credentials. `.gitignore` strictly excludes `.env`, `.venv/`, `out/`, `public/audio/`, `public/broll/`, `public/assets/`, `public/timestamps/`, `raw_assets/*` (keeping `.gitkeep`), `episode/*` (whitelisting only `episode/spec.example.json`), `agensi_releases/`, `Claude outputs/`, `research_gate/`, and `tmp_review/`.

## Production standards
Read `docs/production-standards.md` before making or changing a video.
