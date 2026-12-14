---
name: produce-youtube-pack
description: End-to-end standalone YouTube Production Studio workflow (Zero n8n / Local Remotion + Google Drive). Researches winning outliers, scripts 1 long-form video + 2 companion Shorts, generates $0 local voiceover + word-level timestamps, renders 16:9 & 9:16 videos + hybrid A/B thumbnails locally in Remotion, and uploads the complete 7-file production pack to Google Drive ("YouTube Content Factory").
---

# Standalone YouTube Production Pack Workflow (`produce-youtube-pack`)

Use this skill whenever the user asks to produce a YouTube video/episode pack for a topic (or asks to discover an outlier topic and produce a pack) inside `yt-studio-standalone`.

## Before you start
This skill needs your own computer (Node.js, Python, FFmpeg), internet access for setup, and the free companion studio: https://github.com/Skillodev/yt-studio-standalone

### If setup cannot run (sandbox, no network, or installs fail)
Do not stop the whole run and do not claim anything was rendered. Say in plain words what failed, then deliver what needs no installs, in the chat:
1. Outlier research with sources (only what your available tools can read; mark everything else `n/a`).
2. The long-form script and two Short scripts.
3. Five title options, description, tags and pinned comment.
4. Two thumbnail briefs.
State that voiceover, rendering, the QA review and Drive delivery were skipped, and give the setup commands to run later on a computer.

## Prerequisites & Channel Context
1. Read `channels/<channelId>/brand-voice.md`, `channels/<channelId>/theme.json` (default: `channel-1-default`), and `config/niche_presets.json` (select `meta.niche`: `ai-tech` | `true-crime` | `psychology` | `documentaries` | `geography`) before writing a single word of script or metadata.
2. All stages run **100% locally**—never use n8n or external automation servers, and never connect directly to YouTube.

---

## Stage 1: Outlier Research, Research Gate & Optional NotebookLM Brief
1. **Tool Priority (Provider-Agnostic):**
   - Use the best connected tools: **vidIQ MCP** / **NexLev MCP** (discover available tools at runtime; skip silently if disconnected), then **`firecrawl` MCP** (`firecrawl_search`, `firecrawl_scrape`), built-in **`search_web`**, and the **`browser` subagent** (for live YouTube search/channel inspection of outlier view-to-subscriber ratios and thumbnail composition). Every provider is optional; nothing may require a paid tool.
   - If `channels/<channelId>/learnings.md` exists from prior episodes, read it first and cite which past adoptions you are keeping, changing, or dropping in the new Adoption Plan.
2. **Save `episode/research_benchmark.md`** using `templates/research_benchmark.template.md`. It MUST contain:
   - **Metadata header:** `Tools used` and `Data confidence` (measured vs. estimated).
   - **Top 10 Outlier Channels:** rank, channel, URL, subscribers, total views, top video views, outlier ratio, upload cadence, format, est. RPM / monetization (`est.`), top regions (`est.`), why it outperformed, source.
   - **Monetization check:** high views do not mean a channel earns. Check each shortlisted outlier with a connected tool (for example NexLev's monetization check) and record `yes`, `no` or `unknown`. Build the Adoption Plan on monetized channels first. If no tool can check it, write `n/a (no monetization tool connected)` and tell the user.
   - **Patterns** the outliers share.
   - **Adoption Plan (A1–A13):** title, thumbnail, hook, script structure, pacing, chapters, description, tags, pinned comment, shorts, upload timing, region targeting, and CTAs — what we adopt, which ranked channels inspired it, which stage(s) use it, and our original twist.
   - **Honesty Rule:** Never invent a number. Use `n/a (reason)`. RPM, revenue, and monetization status are estimates and must explicitly say `est.`.
3. **Optional NotebookLM Brief (`episode/notebook_brief.md`):**
   - NotebookLM has no connector, so the user may paste sourced NotebookLM answers into `episode/notebook_brief.md` (using `templates/notebook_brief.template.md`).
   - Run `node scripts/check_notebook_brief.mjs` (a missing file skips cleanly and never blocks the pipeline).
   - If present, scripts may only state facts carrying `[src: S#]`; items under **Claims to verify** must be checked or dropped; **Do not say** items must never appear.
   - Log with: `node scripts/stage_report.mjs --stage 1 --step notebooklm --outputs episode/notebook_brief.md`
4. **Validate & STOP for User Approval (Research Gate):**
   - Run `node scripts/validate_research.mjs` and fix every error it prints. *(Legacy mode: if `RESEARCH_GATE=off` is set in `.env`, the gate is bypassed.)*
   - Show the user the Top 10 table and the Adoption Plan in plain words, then **STOP and wait for approval**. Do not start Stage 2 on your own.
   - Editing `episode/research_benchmark.md` and re-running the validator resets approval; the user must approve again.
5. **After User Approves:**
   ```powershell
   node scripts/validate_research.mjs --approve
   node scripts/stage_report.mjs --stage 1 --status done --outputs episode/research_benchmark.md --notes "Approved Top 10 + A1-A13 plan"
   ```

---

## Stage 2: Retention-Engineered Script & Dual-Engine Beat Mapping
1. Follow `channels/<channelId>/brand-voice.md` and the active niche preset in `config/niche_presets.json`:
   - **0:00–0:15 Visual & Curiosity Hook:** Confirm the title/thumbnail promise immediately with zero throat-clearing.
   - **Pattern Interrupts & Open Loops:** Plant a fresh curiosity loop or visual shift every **45–60 seconds** (`openLoopMarker`).
   - **High-Impact Payoff Ending:** Zero outro drag; resolve the central loop cleanly and bridge directly to the next video.
   - Keep 80% of sentences under 15 words, no banned AI clichés, explain the *mechanism*.
2. Write:
   - **Long-Form Script** (*Hook -> Context -> Core Mechanism -> Second-Order Effects -> Payoff*).
   - **Short 1 Script** (35–50s): Strongest hook or counterintuitive insight + Related Video bridge CTA.
   - **Short 2 Script** (35–50s): Second most viral stat/mechanism + Related Video bridge CTA.
3. Populate **`episode/spec.json`** with:
   - `meta`: `episodeDate` (`YYYY-MM-DD`), `title`, `slug`, `channelId`, `niche`.
   - `longForm.beats` and `shorts[*].beats` calibrated to the niche's `cutIntervalSec` across `broll`, `stat_callout`, `bar_chart`, `comparison`, `timeline`, and `cta`. Assign each visual beat's `visualEngine`:
     - `GOOGLE_FLOW`: High-concept hero shots (`flowPrompt` + active niche `flowStyleTokens`) -> saved to `raw_assets/google_flow/`.
     - `STORYBLOCKS`: Real-world 4K grounding shots (`storyblocksQuery`) -> saved to `raw_assets/storyblocks_broll/` (`scene_01.mp4`, `scene_02.mp4`, ...).
     - `REMOTION_CARD`: Data callouts, charts, timelines, and CTAs.
   - **CTAs (`A13` — optional, configured under `theme.json -> ctas`):**
     - No CTA in the first 45 seconds (protect the hook and retention).
     - One mid-video CTA (`{ "type": "cta", "variant": "mid", ... }`, ~3s, Subscribe + Like) at a natural pause between 40% and 60% of the video.
     - One end CTA (`{ "type": "cta", "variant": "end", ... }`, Subscribe + bell + watch next) leaving the last 20 seconds visually quiet for YouTube end-screen tiles. Share is a spoken line, not an icon.
     - One Shorts bridge CTA (`{ "type": "cta", "variant": "bridge", ... }`) at the end of each Short.
   - `thumbnails.variantA`, `thumbnails.variantB`, and `thumbnails.variantC` (3 distinct concepts inheriting the niche palette, max 3 bold words each, for manual YouTube Test & Compare).
4. **Verify CTAs & Log Stage 2:**
   ```powershell
   node scripts/check_ctas.mjs
   node scripts/stage_report.mjs --stage 2 --status done --adopts A3,A4,A5,A10,A13 --outputs "episode/spec.json" --notes "Scripted long-form + 2 Shorts with CTA beats"
   ```
   Report the Stage 2 result to the user in 3–5 plain lines.

---

## Stage 3: Voiceover, Word Timestamps, Google Flow Queue & Multi-Provider B-Roll
1. **Synthesize narration & word-level timestamps** (supports `VOICE_PROVIDER=edge-tts` default, `storyblocks`, or `manual` via `public/audio/voiceover_external/`, plus optional `--trim-silence` dead-air removal and content-hash caching):
   ```powershell
   npm run tts
   ```
   - Automatically retries primary `edge-tts` voice 3 times before falling back to `fallbackVoice` with a visible warning.
2. **Google Flow Job Queue (`FLOW_ENABLED=auto` by default):**
   - Run `npm run flow:plan` (`node scripts/flow_jobs.mjs --plan`).
   - When `FLOW_ENABLED=auto` (default), follow the **Google Flow generation (optional)** rules below; if Flow cannot be used for any reason, do not stall — automatically fall back and list affected beats in the Stage 3 report.
   - When `FLOW_ENABLED=false` (or the one-time first-run notice was declined), Flow jobs are skipped silently and Stage 3 uses the fallback provider order.
   - When `FLOW_ENABLED=true`, Flow is required: ask the user before falling back if any Flow clip fails or is unavailable.
3. **Resolve Multi-Provider B-Roll & Asset Manifest (`episode/assets_manifest.json`):**
   - Provider order per beat: **Google Flow** (if `FLOW_ENABLED=true` and marked `GOOGLE_FLOW`) > **Storyblocks** (only if `STORYBLOCKS_ENABLED=true`: MCP download or manual drop in `raw_assets/storyblocks_broll/` / `public/broll/storyblocks/` / `public/broll/ai/`) > **Pexels** > **Wikimedia Commons** > **Procedural dark graph-paper**.
   - **Storyblocks Licensing Guardrails (Plain English):** Stock files stay out of git and out of any pack you sell or share. An Individual licence covers one YouTube channel; multi-channel use requires a Business licence. Never hand raw stock files to clients.
   ```powershell
   npm run broll
   ```
4. **Snap every beat and chapter `startSec`/`endSec`** to exact `faster-whisper` anchor phrases (with `-0.15s` visual punchline lead):
   ```powershell
   npm run sync:beats
   ```
4. **Per-Step & Stage 3 Reporting:**
   Log each sub-step (`tts` or `voice-manual`, `broll`, `sync`) before closing Stage 3:
   ```powershell
   node scripts/stage_report.mjs --stage 3 --step tts --outputs "public/audio/*,public/timestamps/*" --notes "Synthesized & aligned audio"
   node scripts/stage_report.mjs --stage 3 --step broll --outputs "public/broll/*" --notes "Resolved B-roll clips"
   node scripts/stage_report.mjs --stage 3 --step sync --outputs "episode/spec.json" --notes "Locked beats & chapters to Whisper timestamps"
   node scripts/stage_report.mjs --stage 3 --status done --outputs "public/audio/*,public/timestamps/*,public/broll/*,episode/spec.json" --notes "Voice, B-roll, and beat sync complete"
   ```
   Report the Stage 3 result to the user in 3–5 plain lines.

### Google Flow generation (optional)
- **Modes (`FLOW_ENABLED` in `.env`, default `auto`):**
  - `FLOW_ENABLED=auto` *(default)*: tries Google Flow for beats marked for Flow (`visualEngine: "GOOGLE_FLOW"` or `flowPrompt`), using the user's own signed-in Google account in their own Chromium browser (Chrome or Edge).
  - `FLOW_ENABLED=false`: turns Google Flow off completely.
  - `FLOW_ENABLED=true`: required mode — asks the user before falling back if Flow cannot be used or a clip fails.
- **Availability notice:** Google Flow availability depends on the user's **country**, **age (18+)**, and **daily Flow credits**.
- **One-time first-run notice:** Before the first Flow generation, display:
  > *"Flow will open in your browser using your own Google account and credits. Automated use of a Google account may be subject to Google's terms; continue? (y/n)"*
  Save the answer in the local, gitignored setting `.local/flow_consent.json` (`--accept-notice` / `--decline-notice` / `--reset-notice`). If the user answers **no**, treat it as `FLOW_ENABLED=false`.
- **Non-stalling automatic fallback (`FLOW_ENABLED=auto`):** If Flow cannot be used for **any** reason (not signed in or sign-in fails, unsupported country, user under 18, no browser or agent browser tool available, daily credits used up, page layout changed, or a CAPTCHA/consent prompt the user does not complete), **do NOT stall and do NOT fail the run**. Explain in plain words what happened, use the fallback order automatically (**Storyblocks** if enabled > **Pexels** > **Wikimedia** > **Remotion graphics / procedural**), list the affected beats in the Stage 3 report, and offer the manual route (generate the clip by hand and drop it into `raw_assets/google_flow/<beatId>.mp4`).
- **User-owned browser sign-in & zero credential handling:** The user signs in themselves at `https://flow.google.com/` in their own Chromium browser (Chrome or Edge). Never read, type, intercept, or store Google passwords, 2FA codes, or browser cookies.
- **Hard stop boundaries:** Immediately stop and report to the user at any login screen, CAPTCHA / anti-bot check, 2FA challenge, quota/credit limit, or consent prompt. Never attempt to bypass or dismiss them.
- **Page verification on every run:** Re-check the loaded `https://flow.google.com/` page structure and controls at the start of every run; if the page does not match the expected Flow UI, stop and report (and fall back automatically in `auto` mode).
- **Concurrency & cost guardrails:** Run at most `FLOW_MAX_PARALLEL` sessions (default `2`). Warn the user when a batch has **more than 6 clips**, and require explicit user confirmation (`--confirm-large-batch`) before starting any batch with **more than 10 clips**.
- **Per-clip queue tracking:** Plan the queue with `npm run flow:plan`, then record every clip outcome in `episode/flow_jobs.json` and `episode/assets_manifest.json`:
  ```powershell
  node scripts/flow_jobs.mjs --record-done <beatId> --file raw_assets/google_flow/<beatId>.mp4
  node scripts/flow_jobs.mjs --record-fail <beatId> --reason "<exact reason>"
  ```
- **Failure recovery options:** When any clip fails or is blocked, present these 5 options in plain words (in `auto` mode, fall back automatically without stalling; in `true` mode, ask before falling back):
  1. Retry once with a rewritten, safer prompt.
  2. Use Storyblocks stock footage (if `STORYBLOCKS_ENABLED=true`).
  3. Use Pexels or Wikimedia Commons stock footage.
  4. Use a Remotion motion-graphic card / procedural background.
  5. Ask the user to generate the clip by hand in Google Flow and drop it into `raw_assets/google_flow/<beatId>.mp4`.
- **Stage 5 disclosure reminder:** Whenever any Flow clip is recorded (`assets_manifest.json` has `ai-generated` assets), explicitly print the YouTube Studio **"Altered or synthetic content"** disclosure reminder in the Stage 5 report.

### Transcript-Driven Pacing & Visual Discipline (Extracted from `herk-edit-kit`)
- **One Idea Per Beat:** Every visual beat lands a single concept. If a sentence introduces two distinct stats or mechanisms, split it into two beats.
- **Anchor to Spoken Words:** Set `anchorPhrase` on each beat in `episode/spec.json` and align `startSec` to the exact word timestamp in `public/timestamps/*.json`—lead the visual **0.1–0.2s ahead of audio** on punchlines so reveals feel inevitable.
- **Format Pacing Cadence:**
  - **Long-Form (16:9):** Alternate every **3–4 seconds** between B-roll and dark graph-paper / frosted liquid-glass data cards (`stat_callout`, `bar_chart`, `timeline`). Give educational explanations a ~1s visual breathing beat every 7–8s of kinetic density.
  - **Companion Shorts (9:16):** Speech starts within `0.1s`; first visual cut lands at `0.6–1.0s` on the first charged word; average shot length `1.2–2.5s` (never >3.0s static); every item in a spoken list gets its own beat; keep labels below the top `130px` and above the bottom `340px` YouTube Shorts safe zone; cut cleanly at the final word with zero intro/outro fluff.
- **Dark Graph-Paper & Liquid-Glass Cohesion:** Never place AI narration over B-roll of a real person talking directly to camera (breaks voice/lip immersion). Keep all captions in a consistent dark frosted box with a thin light edge (`rgba(125, 211, 252, 0.24)`) appearing **2 frames before** the first word of each chunk.
- **Scene Backgrounds & Safe Margins:** Backgrounds come from the channel's `theme.json` colors: same base all episode, accent glow shifts per scene, clear grid on data scenes only. Never hardcode a background color. Card push-in stays at 4% or less so corner labels are never cropped.
- **Audio Target:** Maintain consistent loudness near `-14 LUFS` (true peak `<= -1.5 dBTP`) and never fade out the last spoken word.

---

### Optional: Shorts cut from the finished long video
When the user wants Shorts taken from the long video (for example a screen walkthrough), copy `config/shorts.example.json` to `episode/shorts.json`, choose the time ranges from the word timestamps, add zoom areas where on-screen text would be too small on a phone, and run `node scripts/cut_shorts.mjs --config episode/shorts.json`. Check sample frames before delivering, and never show keys or private details.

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
   - `out/long_form.mp4` (`1920x1080`, 30fps, H.264 CRF 17, `-14 LUFS` + `-3 dB` pre-AAC peak limiter)
   - `out/long_form.srt` (standalone subtitle file)
   - `out/short_1.mp4` (`1080x1920`, 30fps, H.264, `-14 LUFS`)
   - `out/short_2.mp4` (`1080x1920`, 30fps, H.264, `-14 LUFS`)
   - `out/thumbnail_A.png` (`1280x720`)
   - `out/thumbnail_B.png` (`1280x720`)
3. **Motion & Visual Upgrade Rules (`MOTION_PRESETS=on`):**
   - No static hold longer than `2.5s` (every still gets a `PushIn`/`PullOut`/`Parallax`/`CursorZoom` move).
   - No single beat type above ~40% of the video; at least 4 visual changes in the first 30 seconds; never open on a static title card.
   - More than half of B-roll beats should be real footage (Flow / Storyblocks / Pexels), using dark graph-paper only as a last resort.
   - Export at CRF 17–18 with a `-3 dB` peak limiter AFTER `loudnorm` and BEFORE AAC encoding; verify decoded peak `< -1 dBFS`.
4. **Stage 4 Step `qa` — Video Reviewer (Gates Stage 6):**
   - Follow `.agents/skills/review-youtube-video/SKILL.md`:
     ```powershell
     npm run review -- --video out/long_form.mp4 --spec episode/spec.json
     npm run review -- --video out/short_1.mp4 --short --out episode/review_short_1
     npm run review -- --video out/short_2.mp4 --short --out episode/review_short_2
     ```
   - Inspect `episode/review/contact_hook.jpg` and `episode/review/contact_full.jpg`, write `episode/review_judgement.json` honestly with evidence, re-run `npm run review`, and report the score out of 10, verdict, and top 3 fixes in plain words.
   - Fix, re-render only what changed, and re-review (max 3 loops, then ask the user).
   - **Stage 6 (`upload_to_drive.mjs`) is blocked** until the verdict is `READY TO PUBLISH` (8.0+ with 0 blockers) or the user explicitly approves `--override-qa`. Never auto-publish.
5. **Verify CTAs, Per-Step & Stage 4 Reporting:**
   Run `node scripts/check_ctas.mjs` again after rendering and log each sub-step (`long-render`, `shorts`, `thumbnails`, `qa`) before closing Stage 4:
   ```powershell
   node scripts/check_ctas.mjs
   node scripts/stage_report.mjs --stage 4 --step long-render --outputs "out/long_form.mp4,out/long_form.srt" --notes "Rendered 16:9 long-form (CRF 17, peak < -1 dBFS)"
   node scripts/stage_report.mjs --stage 4 --step shorts --outputs "out/short_1.mp4,out/short_2.mp4" --notes "Rendered 9:16 Shorts"
   node scripts/stage_report.mjs --stage 4 --step thumbnails --outputs "out/thumbnail_A.png,out/thumbnail_B.png" --notes "Rendered thumbnails"
   node scripts/stage_report.mjs --stage 4 --step qa --outputs "episode/review/review_report.md" --notes "QA score X.X/10 (VERDICT)"
   node scripts/stage_report.mjs --stage 4 --status done --adopts A2,A13 --outputs "out/*" --notes "All renders, CTA checks, and QA complete"
   ```
   Report the Stage 4 result to the user in 3–5 plain lines.

---

## Stage 5: Benchmarked SEO Metadata Pack & Outlier QC Report
1. Write **`episode/metadata.md`** containing:
   - **Long-Form:** 5 benchmarked Title options (curiosity gaps, contrarian angles, clear stakes), full SEO Description with accurate chapter timestamps matching `episode/spec.json` and the channel's subscribe CTA line (`?sub_confirmation=1`), comma-separated Tags, and Pinned Comment question inviting replies.
   - **Short 1 & Short 2:** Optimized Shorts titles, captions/hashtags, and "Related Video" bridge hooks pointing to the long-form upload.
2. Generate **`episode/QC_Report.md`**:
   ```powershell
   npm run qc:report
   ```
3. **Synthetic Content Disclosure Reminder:** If `episode/assets_manifest.json` contains any `ai-generated` clips (Google Flow or Storyblocks AI), explicitly print a reminder in the Stage 5 report telling the user to check YouTube Studio's **"Altered or synthetic content"** disclosure box when uploading.
4. Log Stage 5 and report in 3–5 plain lines:
   ```powershell
   node scripts/stage_report.mjs --stage 5 --status done --adopts A1,A6,A7,A8,A9,A12 --outputs "episode/metadata.md,episode/QC_Report.md" --notes "Benchmarked metadata pack and QC report complete"
   ```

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
5. **Close Stage 6 & Print Adoption Coverage Table:**
   ```powershell
   node scripts/stage_report.mjs --stage 6 --status done --adopts A11 --outputs "<DRIVE_FOLDER_URL>" --notes "Delivered pack to Google Drive"
   node scripts/stage_report.mjs --summary
   ```
   Show the user the adoption coverage table in plain words.

---

## Stage 7: Post-Publish Learnings (Optional on Free Pack, Closes the Loop)
48 hours and again at 7 days after publishing (never auto-publish or change anything on YouTube — read and record only):
1. Fill `episode/learnings.md` from `templates/learnings.template.md`. Label numbers from the channel's own YouTube Analytics as **measured**; vidIQ numbers are **estimates** and must say so.
2. Give every adoption (`A1–A13`) a verdict (`worked`, `neutral`, `failed`, or `unclear`) with concrete evidence.
3. Validate and append the summary to the channel's persistent learnings log:
   ```powershell
   node scripts/check_learnings.mjs --append channels/<channelId>/learnings.md
   node scripts/stage_report.mjs --stage 7 --status done --outputs "episode/learnings.md,channels/<channelId>/learnings.md" --notes "Recorded post-publish learnings"
   ```
4. Stage 1 of the **next** episode reads `channels/<channelId>/learnings.md` and explains which adoptions it keeps, changes, or drops.
