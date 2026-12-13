# Antigravity Standalone YouTube Production Studio

A **100% standalone, `$0/month`, local-first YouTube Production Studio** powered by **Antigravity IDE**, **Remotion**, **Microsoft Edge Neural TTS (`edge-tts`)**, **Faster-Whisper**, and the **Google Drive CLI (`gdrive`)** — with **zero n8n**, **zero Docker**, and **zero paid video-rendering SaaS**.

Give Antigravity any topic (or ask it to discover a high-outlier topic), and it runs a complete 6-stage pipeline locally:
1. **Outlier Research & Benchmarking** (`episode/research_benchmark.md`)
2. **Investigative Scripting & 3–4s Visual Beat Mapping** (`episode/spec.json`)
3. **`$0` Neural Voiceover + Word-Level Timestamps** (`edge-tts` + `faster-whisper`)
4. **Local Remotion Rendering** (`1920x1080` Long-Form + two `1080x1920` Companion Shorts + two `1280x720` Hybrid A/B Thumbnails)
5. **SEO Metadata Pack** (`episode/metadata.md` — titles, chapters, tags, pinned comment, Shorts bridge hooks)
6. **Google Drive Delivery** into `YouTube Content Factory/YYYY-MM-DD - [Video Title]`

## What's new in v1.1.0
- **Quality & Review Gates:** Stage 1 Research Gate (`npm run research:check`), Stage 4 Video Reviewer QA gate (`npm run review`), CTA timing checks (`npm run cta:check`), Outlier QC scorecard (`npm run qc:report`), and Stage 7 post-publish learnings (`npm run learnings:check`).
- **Real Motion, `--draft` Previews & Broadcast-Safe Audio:** Real Remotion animation for kinetic/CTA beats (`MOTION_RENDER=clips` default, `--draft` for quick stills previews), pre-render time estimates, standalone `.srt`, and two-pass `-14 LUFS` + `-3 dB` pre-AAC peak limiting.
- **Google Flow (Optional, Automatic Fallback — Beta, Live Flow Generation Not Yet Verified):** `FLOW_ENABLED=auto` default (`false` / `true` available) with a one-time first-run notice saved locally in gitignored `.local/flow_consent.json` and automatic non-stalling fallback if unavailable (country, age 18+, daily credits, sign-in, or CAPTCHA).
- **One-Command Setup:** `npm run setup` and `npm run doctor`. See [`CHANGELOG.md`](CHANGELOG.md) and [`UPGRADING.md`](UPGRADING.md).

---

## Architecture Overview

```mermaid
flowchart LR
    T["Topic / Outlier Prompt"] --> S1["1. Research\n(Firecrawl / Search / Browser)\n-> research_benchmark.md"]
    S1 --> S2["2. Script & Beats\n(Brand Voice + 3-4s Map)\n-> episode/spec.json"]
    S2 --> S3["3. $0 Voice & Sync\n(edge-tts + faster-whisper)\n-> audio/*.mp3 + timestamps/*.json"]
    S3 --> S4["4. Local Remotion Render\n(16:9 Long + 9:16 Shorts + A/B Stills)\n-> out/*.mp4 & *.png"]
    S4 --> S5["5. SEO Pack\n-> episode/metadata.md"]
    S5 --> S6["6. Drive Delivery\n(gdrive CLI)\n-> YouTube Content Factory/"]
```

### Included Remotion Compositions & Motion Graphics
- **`LongFormVideo` (`1920x1080`, 30fps, H.264)** — Chapter lower-thirds, bottom retention bar, alternating B-roll & frosted liquid-glass data cards, kinetic word-level captions.
- **`ShortClip1` & `ShortClip2` (`1080x1920`, 30fps, H.264)** — 3-second top hook banner, Shorts safe-zone layout (clear of bottom UI chrome), kinetic captions, and a final Related Video bridge CTA.
- **`ThumbnailA` & `ThumbnailB` (`1280x720`, PNG)** — Hybrid A/B thumbnail stills supporting generated hero visuals (`public/assets/hero_*.png`) composited with razor-sharp 3-word hooks, dark slate gradients, and accent badges.
- **Zero-API-Key Visual Fallback** — When `PEXELS_API_KEY` is blank, `fetch_broll.mjs` checks Wikimedia Commons public MP4s and gracefully falls back to a bespoke **Dark Graph-Paper** procedural canvas (`#030507`, dual cyan/emerald measured grid, `+` crosshair intersections, and an 8-second looping scanner sweep).

### Google Flow Generation (`FLOW_ENABLED=auto` by Default)
Beats marked for Google Flow (`visualEngine: "GOOGLE_FLOW"` or `flowPrompt`) can use **Google Flow** (`https://flow.google.com/`) through your own signed-in Google account in your own Chromium browser (Chrome or Edge):

- **`FLOW_ENABLED=auto` (default):** Tries Google Flow for Flow-marked beats. If Flow cannot be used for **any** reason (not signed in or sign-in fails, unsupported country, user under 18, no browser/agent browser tool, daily credits used up, page layout changed, or an uncompleted CAPTCHA/consent prompt), the run **never stalls or fails**—it explains what happened in plain words, automatically falls back in order (**Storyblocks** if enabled → **Pexels** → **Wikimedia** → **Remotion graphics / procedural**), lists affected beats in the Stage 3 report, and lets you drop hand-generated clips into `raw_assets/google_flow/<beatId>.mp4`.
- **`FLOW_ENABLED=false`:** Turns Google Flow off completely.
- **`FLOW_ENABLED=true`:** Required mode — asks you before falling back if a Flow clip fails or is unavailable.
- **Availability:** Google Flow access depends on your **country**, **age (18+)**, and **daily credits**.
- **One-time first-run notice:** Before the first Flow generation, the studio asks: *"Flow will open in your browser using your own Google account and credits. Automated use of a Google account may be subject to Google's terms; continue? (y/n)"* and stores your answer locally in `.local/flow_consent.json` (gitignored). Answering `n` treats Flow as `FLOW_ENABLED=false`.
- **Safety & disclosure:** You always sign in yourself; the studio never reads, types, or stores passwords, 2FA codes, or cookies; stops at any login/CAPTCHA/2FA/quota/consent prompt; caps concurrency at `FLOW_MAX_PARALLEL=2`; warns above 6 clips and requires confirmation above 10; and prints a YouTube **"Altered or synthetic content"** disclosure reminder in Stage 5 whenever AI clips are used.

---

## Prerequisites

Install the following local tools before starting:

| Tool | Requirement | Notes |
| :--- | :--- | :--- |
| **Node.js** | v20.19+ / v22 LTS / v24+ | Includes `npm` and `npx` |
| **Python 3.12** + **`uv`** | Python 3.12 recommended | Used for `edge-tts` and `faster-whisper` (`uv` manages the `.venv` cleanly) |
| **FFmpeg & FFprobe** | On system `PATH` | Used for 16 kHz PCM audio decoding and media verification |
| **`gdrive` CLI** *(optional)* | Authenticated Google Drive CLI | Required only for Stage 6 automatic Drive upload (built into Antigravity's Google Drive plugin) |
| **Pexels API Key** *(optional)* | Free key from pexels.com/api | Leave blank in `.env` to use the zero-API-key Wikimedia / dark graph-paper fallback |

---

## Quickstart Installation

### 1. Clone and run one-command setup
```bash
git clone https://github.com/Skillodev/yt-studio-standalone.git
cd yt-studio-standalone
npm run setup
```
`npm run setup` installs Node dependencies, creates the local Python 3.12 `.venv` (`edge-tts` + `faster-whisper`), and copies `.env.example` → `.env` and `episode/spec.example.json` → `episode/spec.json` if missing.

### 2. Verify your environment
```bash
npm run doctor
```

### 3. Run the smoke tests
```bash
# Verify local $0 neural voiceover + word-level timestamps
npm run tts:smoke

# Verify 2-second video previews + 1280x720 thumbnail stills
npm run render:smoke
```

<details>
<summary><strong>Manual setup (alternative to <code>npm run setup</code>)</strong></summary>

```bash
npm install
uv venv --python 3.12 .venv
# Windows:
uv pip install --python .venv/Scripts/python.exe edge-tts faster-whisper
# macOS / Linux:
# uv pip install --python .venv/bin/python edge-tts faster-whisper
cp .env.example .env
cp episode/spec.example.json episode/spec.json
```
*(Optional: add your free `PEXELS_API_KEY` inside `.env`.)*

</details>

---

## Optional extras

Ask your agent to "set up the studio". It will ask whether you want to connect a research tool (NexLev, vidIQ or similar), add an optional API key to `.env`, or skip. The studio works without either. Type keys into `.env` yourself, never into the chat.

### Cut Shorts from a long video

Turn parts of a finished 16:9 video into 9:16 Shorts with a title, large captions and a call to action. Copy `config/shorts.example.json` to `episode/shorts.json`, set the video, timestamps and time ranges, then run `node scripts/cut_shorts.mjs --config episode/shorts.json`. Or ask your agent to do it.

## Customizing Your Channel

Multi-channel support lives under `channels/`. To create your own channel brand:

1. Duplicate `channels/channel-1-default/` into a new folder (e.g., `channels/my-tech-channel/`).
2. Edit **`brand-voice.md`** to define your editorial persona, hook rules, pacing cadence, and banned clichés.
3. Edit **`theme.json`** to customize:
   - `voice.defaultVoice` (any Microsoft Edge Neural voice such as `en-US-AndrewNeural`, `en-GB-RyanNeural`, `en-US-AriaNeural`)
   - `colors` (dark background, primary/secondary accents, borders)
   - `typography` and `captions` chunk sizes
   - `driveRootFolder` (defaults to `YouTube Content Factory`)
4. Update `DEFAULT_CHANNEL` in `.env` and `meta.channelId` in `episode/spec.json`.

---

## Running Your First Episode

### Option A: Single-Command Production in Antigravity IDE or Claude Code (Recommended)
This repository ships with a reusable Agent Skill at [`.agents/skills/produce-youtube-pack/SKILL.md`](.agents/skills/produce-youtube-pack/SKILL.md), a root [`CLAUDE.md`](CLAUDE.md) guide for Claude Code users, and all 14 official Remotion Agent Skills.

Open the workspace in **Antigravity IDE** and prompt:
> *"Use `produce-youtube-pack` to produce a complete YouTube episode pack on [your topic]."*

Antigravity will execute all 6 stages end-to-end and return your direct Google Drive folder URL containing:
1. `long_form.mp4` (`1920x1080`)
2. `short_1.mp4` (`1080x1920`)
3. `short_2.mp4` (`1080x1920`)
4. `thumbnail_A.png` (`1280x720`)
5. `thumbnail_B.png` (`1280x720`)
6. `metadata.md`
7. `research_benchmark.md`

### Option B: Manual CLI Commands
```bash
npm run tts              # Synthesize MP3s + word-level timestamps via edge-tts & faster-whisper
npm run sync:beats       # Snap beat & chapter timestamps to exact Whisper anchor phrases (-0.15s lead)
npm run broll            # Fetch Pexels / Wikimedia B-roll (or assign dark graph-paper fallback)
npm run dev              # Inspect and tweak timings live in Remotion Studio
npm run render:long-fast # Fast ~20x CPU long-form renderer (Remotion stills + FFmpeg 30fps + ASS karaoke + -14 LUFS)
npm run render:pack      # Full Remotion CLI batch render (16:9, 9:16 Shorts, 1280x720 A/B PNGs)
npm run drive:upload     # Upload the 7-file pack to Google Drive
```

---

## Project Structure

```text
yt-studio-standalone/
├── CLAUDE.md                          # Claude Code entry guide pointing to SKILL.md & fast pipeline
├── .agents/skills/
│   └── produce-youtube-pack/SKILL.md  # Reusable 6-stage production skill
├── channels/
│   └── channel-1-default/
│       ├── brand-voice.md             # Editorial persona & retention playbook
│       └── theme.json                 # Palette, fonts, voice ID, caption settings
├── episode/
│   └── spec.example.json              # Starter schema template (real episodes are gitignored)
├── scripts/
│   ├── tts_and_align.py               # edge-tts + faster-whisper (FFmpeg PCM + fallback)
│   ├── sync_beats_to_transcript.mjs   # Auto-snaps beats & chapters to Whisper word timestamps
│   ├── fetch_broll.mjs                # Pexels API + Wikimedia / procedural fallback
│   ├── render_longform_fast.mjs       # Fast CPU long-form renderer (Remotion stills + FFmpeg ASS + -14 LUFS)
│   ├── render_episode.mjs             # Remotion CLI batch renderer (16:9, 9:16, 1280x720)
│   └── upload_to_drive.mjs            # Google Drive pack uploader via gdrive CLI
└── src/
    ├── Root.tsx                       # Registers LongFormVideo, LongFormClean, ShortClip1/2, ThumbnailA/B, ProofStills
    ├── types/episode.ts               # Zod validation schemas
    ├── compositions/                  # LongFormVideo, ShortClip, ThumbnailStill, ProofStills
    └── components/                    # BRollLayer, StatCalloutCard, DataChartCard, TimelineCard, KineticCaptions, LowerThird
```
## Get it on Agensi

yt-studio-standalone is also on [Agensi](https://www.agensi.io/r/SKILLODEV?to=/skills/produce-youtube-pack-0-mo-local-ai-studio&utm_source=github), the SKILL.md marketplace for AI agents. It's free and turns Claude Code or Antigravity into a local YouTube studio: outlier research, 5-act scripts, neural voiceover, Remotion 16:9 and 9:16 renders, and A/B thumbnails.

**Running more than one channel?** The [Multi-Channel Pro Pack](https://www.agensi.io/r/SKILLODEV?to=/skills/yt-studio-multi-channel-pro&utm_source=github) ($19) adds:
- 5 viral niche profiles (tech, finance, mystery documentary and more)
- Batch production across channels
- 3 pro Remotion presets, including price comparison cards and animated timelines
- Voiceover and subtitle sync, plus automatic folder organization per channel
---

## Privacy & Security

Personal episode scripts, generated audio/video, B-roll, `.venv/`, and `.env` secrets are excluded via `.gitignore` so you can safely version your studio code without leaking channel drafts or API keys.

## License

MIT
