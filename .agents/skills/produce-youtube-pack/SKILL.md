---
name: produce-youtube-pack
description: End-to-end standalone YouTube Production Studio workflow (Zero n8n / Local Remotion + Google Drive). Researches winning outliers, scripts 1 long-form video + 2 companion Shorts, generates $0 local voiceover + word-level timestamps, renders 16:9 & 9:16 videos + hybrid A/B thumbnails locally in Remotion, and uploads the complete 7-file production pack to Google Drive ("YouTube Content Factory").
---

# Standalone YouTube Production Pack Workflow (`produce-youtube-pack`)

Use this skill whenever the user asks to produce a YouTube video/episode pack for a topic (or asks to discover an outlier topic and produce a pack) inside `yt-studio-standalone`.

## Prerequisites & Channel Context
1. Read `channels/<channelId>/brand-voice.md` and `channels/<channelId>/theme.json` (default: `channel-1-default`) before writing a single word of script or metadata.
2. All 6 stages run **100% locally**—never use n8n or external automation servers.

---

## Stage 1: Outlier Research & Competitive Benchmarking
1. **Tool Priority:**
   - If **NexLev MCP** or **vidIQ MCP** is connected, query it first for high-outlier-score videos in the niche.
   - Otherwise, use **`firecrawl` MCP** (`firecrawl_search`, `firecrawl_scrape`), built-in **`search_web`**, and the **`browser` subagent** (for live YouTube search/channel inspection of outlier view-to-subscriber ratios and thumbnail composition).
2. Save **`episode/research_benchmark.md`** containing:
   - **Target Angle & Why Now:** Outlier thesis + supporting data points.
   - **Title Formulas:** Top 5 performing title structures and emotional/curiosity triggers.
   - **Thumbnail Patterns:** Visual composition, color contrast, focal elements, and text-overlay hooks (max 3 words).
   - **Description & SEO Structure:** Keyword density, hook lines, and chapter pacing.

---

## Stage 2: Investigative Script & Multi-Format Beat Mapping
1. Follow `channels/<channelId>/brand-voice.md` strictly (zero throat-clearing, 80% sentences under 15 words, no banned AI clichés, explain the *mechanism*).
2. Write:
   - **Long-Form Script** (*Hook -> Context -> Core Mechanism -> Second-Order Effects -> Takeaway*).
   - **Short 1 Script** (35–50s): Strongest hook or counterintuitive insight + Related Video bridge CTA.
   - **Short 2 Script** (35–50s): Second most viral stat/mechanism + Related Video bridge CTA.
3. Populate **`episode/spec.json`** with:
   - `meta`: `episodeDate` (`YYYY-MM-DD`), `title`, `slug`, `channelId`.
   - `longForm.beats` and `shorts[*].beats` alternating every **3–4 seconds** between `broll`, `stat_callout`, `bar_chart`, `comparison`, and `timeline` so every claim has bespoke motion-graphics proof.
   - `thumbnails.variantA` and `thumbnails.variantB` (max 3 bold words each, dark slate `#0B0F19`, `#10B981` emerald / `#F59E0B` amber accents).

---

## Stage 3: `$0` Neural Voiceover, Word Timestamps & Stock B-Roll
1. Synthesize narration and generate word-level timestamps (automatically updates `durationInSeconds` in `episode/spec.json`):
   ```powershell
   .venv\Scripts\python.exe scripts/tts_and_align.py --spec episode/spec.json --update-spec
   ```
   - Uses `edge-tts` (`en-US-AndrewNeural` / `en-GB-RyanNeural`) + `faster-whisper` (CPU `int8` via FFmpeg PCM decoding, with `edge-tts` native `WordBoundary` fallback).
2. Fetch keyword-matched stock B-roll (Pexels API if `PEXELS_API_KEY` is set in `.env`, otherwise Wikimedia Commons public MP4s or `"procedural"` dark-grid motion fallback):
   ```powershell
   node scripts/fetch_broll.mjs --spec episode/spec.json --update-spec
   ```
3. Snap every beat and chapter `startSec`/`endSec` to exact `faster-whisper` anchor phrases (with `-0.15s` visual punchline lead):
   ```powershell
   node scripts/sync_beats_to_transcript.mjs
   ```

### Transcript-Driven Pacing & Visual Discipline (Extracted from `herk-edit-kit`)
- **One Idea Per Beat:** Every visual beat lands a single concept. If a sentence introduces two distinct stats or mechanisms, split it into two beats.
- **Anchor to Spoken Words:** Set `anchorPhrase` on each beat in `episode/spec.json` and align `startSec` to the exact word timestamp in `public/timestamps/*.json`—lead the visual **0.1–0.2s ahead of audio** on punchlines so reveals feel inevitable.
- **Format Pacing Cadence:**
  - **Long-Form (16:9):** Alternate every **3–4 seconds** between B-roll and dark graph-paper / frosted liquid-glass data cards (`stat_callout`, `bar_chart`, `timeline`). Give educational explanations a ~1s visual breathing beat every 7–8s of kinetic density.
  - **Companion Shorts (9:16):** Speech starts within `0.1s`; first visual cut lands at `0.6–1.0s` on the first charged word; average shot length `1.2–2.5s` (never >3.0s static); every item in a spoken list gets its own beat; keep labels below the top `130px` and above the bottom `340px` YouTube Shorts safe zone; cut cleanly at the final word with zero intro/outro fluff.
- **Dark Graph-Paper & Liquid-Glass Cohesion:** Never place AI narration over B-roll of a real person talking directly to camera (breaks voice/lip immersion). Keep all captions in a consistent dark frosted box with a thin light edge (`rgba(125, 211, 252, 0.24)`) appearing **2 frames before** the first word of each chunk.
- **Audio Target:** Maintain consistent loudness near `-14 LUFS` (true peak `<= -1.5 dBTP`) and never fade out the last spoken word.

---

## Stage 4: Hybrid A/B Thumbnails & Local Remotion Rendering
1. **Hybrid Hero Visuals (Option A):**
   - Invoke the **`image-generator`** subagent to create two clean, text-free focal hero visuals (dark editorial lighting, high contrast, right-aligned focal subject) saved to:
     - `public/assets/hero_a.png`
     - `public/assets/hero_b.png`
   - Set `"heroImage": "assets/hero_a.png"` on `thumbnails.variantA` and `"heroImage": "assets/hero_b.png"` on `thumbnails.variantB` in `episode/spec.json`.
   - Remotion's `ThumbnailStill.tsx` composites razor-sharp 3-word hooks, dark slate gradients, and emerald/amber badges over the hero imagery.
2. **Batch Render All 5 Media Assets Locally:**
   - For Shorts (`short_1.mp4`, `short_2.mp4`) and Thumbnails (`thumbnail_A.png`, `thumbnail_B.png`), render via Remotion CLI (`node scripts/render_episode.mjs`).
   - For 8–12 minute Long-Form videos on CPU-only machines, use the **~20x faster hybrid pipeline** (`node scripts/render_longform_fast.mjs`), which renders each beat via Remotion `LongFormClean` (`1920x1080`) and assembles 30fps H.264 + live Whisper `.ass` karaoke captions + `-14 LUFS` loudness normalization via FFmpeg:
   ```powershell
   node scripts/render_longform_fast.mjs
   ```
   Produces:
   - `out/long_form.mp4` (`1920x1080`, 30fps, H.264, `-14 LUFS`)
   - `out/short_1.mp4` (`1080x1920`, 30fps, H.264, `-14 LUFS`)
   - `out/short_2.mp4` (`1080x1920`, 30fps, H.264, `-14 LUFS`)
   - `out/thumbnail_A.png` (`1280x720`)
   - `out/thumbnail_B.png` (`1280x720`)

---

## Stage 5: Benchmarked SEO Metadata Pack
Write **`episode/metadata.md`** containing:
- **Long-Form:** 5 benchmarked Title options, full SEO Description with accurate chapter timestamps matching `episode/spec.json`, comma-separated Tags, and Pinned Comment.
- **Short 1 & Short 2:** Optimized Shorts titles, captions/hashtags, and "Related Video" bridge hooks pointing to the long-form upload.

---

## Stage 6: Google Drive Delivery (`YouTube Content Factory`)
Invoke the authenticated **`gdrive`** CLI directly from shell (so Antigravity injects OAuth credentials automatically):
1. Locate or create root folder **`YouTube Content Factory`**:
   ```powershell
   gdrive readonly search --name-contains "YouTube Content Factory" --json
   # If not found:
   gdrive mutate mkdir "YouTube Content Factory" --json
   ```
2. Create the dated episode folder inside it:
   ```powershell
   gdrive mutate mkdir "YYYY-MM-DD - <Sanitized Video Title>" --parent <ROOT_FOLDER_ID> --json
   ```
3. Upload all 7 production pack files into `<EPISODE_FOLDER_ID>`:
   - `out/long_form.mp4`
   - `out/short_1.mp4`
   - `out/short_2.mp4`
   - `out/thumbnail_A.png`
   - `out/thumbnail_B.png`
   - `episode/metadata.md`
   - `episode/research_benchmark.md`
   ```powershell
   gdrive mutate upload out/long_form.mp4 --parent <EPISODE_FOLDER_ID>
   gdrive mutate upload out/short_1.mp4 --parent <EPISODE_FOLDER_ID>
   gdrive mutate upload out/short_2.mp4 --parent <EPISODE_FOLDER_ID>
   gdrive mutate upload out/thumbnail_A.png --parent <EPISODE_FOLDER_ID>
   gdrive mutate upload out/thumbnail_B.png --parent <EPISODE_FOLDER_ID>
   gdrive mutate upload episode/metadata.md --parent <EPISODE_FOLDER_ID>
   gdrive mutate upload episode/research_benchmark.md --parent <EPISODE_FOLDER_ID>
   ```
4. Return the direct Google Drive folder link:
   `https://drive.google.com/drive/folders/<EPISODE_FOLDER_ID>`
