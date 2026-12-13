#!/usr/bin/env node
/**
 * Fast Local Long-Form Renderer (Remotion 1920x1080 Beats + Real MP4 Clips + Motion Push-In +
 * FFmpeg 30fps H.264 CRF 17 + ASS Karaoke Captions + Standalone .srt + Multi-Layer Audio Mastering
 * with -14 LUFS loudnorm + -3 dB pre-AAC peak limiter + decoded-peak verification).
 *
 * Features:
 * - Resumes cleanly: skips already-rendered beat segments unless `--force` is passed.
 * - Real footage beats (raw_assets/google_flow/, raw_assets/storyblocks_broll/, public/broll/*.mp4)
 *   render as true motion video clips; Remotion card stills get smooth push-in/drift motion when
 *   MOTION_PRESETS=on (no >2.5s static holds).
 * - Audio chain: optional auto-ducked music bed + optional transition SFX -> loudnorm (-14 LUFS)
 *   -> alimiter (-3 dB ceiling, AFTER loudnorm and right BEFORE AAC encoding) -> AAC 192k.
 * - Post-render decoded-audio peak check verifies peak < -1.0 dBFS.
 *
 * Usage:
 *   node scripts/render_longform_fast.mjs [--spec episode/spec.json] [--force] [--out out/long_form.mp4]
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import dotenv from "dotenv";
import { resolveSpecPath } from "./resolve_spec.mjs";

dotenv.config({ quiet: true });

const ROOT = process.cwd();
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
};

const forceRerender = args.includes("--force");
const isDraft = args.includes("--draft");
const motionEnabled = String(process.env.MOTION_PRESETS || "on").trim().toLowerCase() !== "off";
const motionRenderMode =
  isDraft || String(process.env.MOTION_RENDER || "clips").trim().toLowerCase() === "stills"
    ? "stills"
    : "clips";
const EST_SEC_PER_ANIMATED_SEC = 35; // Measured on this machine (~104s extra for 3s animated beat)
const ANIMATED_PRESETS = new Set([
  "kinetic_text",
  "callout",
  "wipe_transition",
  "zoom_through",
  "cursor_zoom",
  "parallax",
  "pull_out",
]);
const crfValue = String(process.env.RENDER_CRF || "17");
const { specPath } = resolveSpecPath(opt("spec", "episode/spec.json"), ROOT);
const outMp4 = path.resolve(ROOT, opt("out", "out/long_form.mp4"));
const outSrt = outMp4.replace(/\.mp4$/i, ".srt");
const TMP_DIR = path.join(path.dirname(outMp4), "_lf_tmp");

const spec = JSON.parse(fs.readFileSync(specPath, "utf-8"));
const tsPath = path.join(ROOT, "public", spec.longForm.timestampsFile);
const ts = fs.existsSync(tsPath) ? JSON.parse(fs.readFileSync(tsPath, "utf-8")) : { words: [] };

function run(cmd, cmdArgs, label) {
  console.log(`[RUN] ${label}`);
  const res = spawnSync(cmd, cmdArgs, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32" && cmd.endsWith(".cmd"),
  });
  if (res.status !== 0) {
    throw new Error(`${label} failed with exit code ${res.status}`);
  }
}

function toAssTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const whole = Math.floor(rem);
  const cs = Math.floor((rem - whole) * 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function toSrtTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const whole = Math.floor(rem);
  const ms = Math.floor((rem - whole) * 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(whole).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

function escapeAss(str) {
  return str.replace(/\\/g, "\\\\").replace(/\{/g, "\\{").replace(/\}/g, "\\}");
}

function buildKaraokeAss(words, outPath) {
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,44,&H0081B910,&H00FCFAF8,&H221A0E08,&H40080E1A,-1,0,0,0,100,100,0,0,3,14,0,2,140,140,68,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const lines = [];
  const wordsPerChunk = 5;
  for (let i = 0; i < words.length; i += wordsPerChunk) {
    const chunk = words.slice(i, i + wordsPerChunk);
    const startSec = Math.max(0, chunk[0].start - 0.067);
    // Never let one caption run into the next, or two lines stack on screen.
    const next = words[i + wordsPerChunk];
    const tail = chunk[chunk.length - 1].end + 0.12;
    const endSec = next ? Math.min(tail, Math.max(startSec + 0.1, next.start - 0.067)) : tail;
    let cursor = startSec;
    const parts = [];
    for (const w of chunk) {
      const durCs = Math.max(5, Math.round((w.end - cursor) * 100));
      cursor = w.end;
      parts.push(`{\\kf${durCs}}${escapeAss(w.word)}`);
    }
    lines.push(`Dialogue: 0,${toAssTime(startSec)},${toAssTime(endSec)},Default,,0,0,0,,${parts.join(" ")}`);
  }

  fs.writeFileSync(outPath, header + lines.join("\n") + "\n", "utf-8");
}

function buildSrt(words, outPath) {
  const blocks = [];
  const wordsPerChunk = 6;
  let seq = 1;
  for (let i = 0; i < words.length; i += wordsPerChunk) {
    const chunk = words.slice(i, i + wordsPerChunk);
    const startSec = Math.max(0, chunk[0].start);
    const endSec = Math.max(startSec + 0.25, chunk[chunk.length - 1].end);
    const text = chunk.map((w) => w.word).join(" ");
    blocks.push(`${seq}\n${toSrtTime(startSec)} --> ${toSrtTime(endSec)}\n${text}\n`);
    seq += 1;
  }
  fs.writeFileSync(outPath, blocks.join("\n"), "utf-8");
}

function resolveBeatVideoFile(beat) {
  if (!beat.brollFile || beat.brollFile === "procedural") return null;
  if (!/\.(mp4|mov|webm|mkv)$/i.test(beat.brollFile)) return null;

  const candidates = [
    path.resolve(ROOT, beat.brollFile),
    path.resolve(ROOT, "public", beat.brollFile),
    path.resolve(ROOT, "raw_assets", "google_flow", path.basename(beat.brollFile)),
    path.resolve(ROOT, "raw_assets", "storyblocks_broll", path.basename(beat.brollFile)),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function resolveOptionalMusicFile() {
  const configured = spec.longForm.audioMix?.musicFile;
  if (configured) {
    const abs = path.resolve(ROOT, configured);
    if (fs.existsSync(abs)) return abs;
    const pub = path.resolve(ROOT, "public", configured);
    if (fs.existsSync(pub)) return pub;
  }
  const sbDir = path.join(ROOT, "raw_assets", "storyblocks_audio");
  if (fs.existsSync(sbDir)) {
    const bed = fs
      .readdirSync(sbDir)
      .find((f) => /^bed.*\.(mp3|wav|m4a|aac)$/i.test(f));
    if (bed) return path.join(sbDir, bed);
  }
  return null;
}

function measureAudioLoudness(inputArgs, filterComplexOrAf) {
  const measureArgs = ["-hide_banner", "-nostats", ...inputArgs, ...filterComplexOrAf, "-f", "null", "-"];
  const res = spawnSync("ffmpeg", measureArgs, { encoding: "utf-8", maxBuffer: 1 << 24 });
  const m = (res.stderr || "").match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

function measureFinalAudioMetrics(mp4Path) {
  const loudRes = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-nostats", "-i", mp4Path, "-vn", "-af", "loudnorm=I=-14:TP=-2:LRA=11:print_format=json", "-f", "null", "-"],
    { encoding: "utf-8", maxBuffer: 1 << 24 }
  );
  let lufs = null;
  const lm = (loudRes.stderr || "").match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (lm) {
    try {
      lufs = parseFloat(JSON.parse(lm[0]).input_i);
    } catch {
      lufs = null;
    }
  }

  const peakRes = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-nostats", "-i", mp4Path, "-vn", "-af", "astats=metadata=0", "-f", "null", "-"],
    { encoding: "utf-8", maxBuffer: 1 << 24 }
  );
  const matches = (peakRes.stderr || "").match(/Peak level dB:\s*(-?[\d.]+)/g);
  const decodedPeak =
    matches && matches.length
      ? Math.max(...matches.map((m) => parseFloat(m.split(":")[1])))
      : null;

  return { lufs, decodedPeak };
}

function main() {
  const beats = spec.longForm.beats || [];
  if (!beats.length) {
    console.error("[ERROR] spec.longForm.beats is empty. Add beats before rendering.");
    process.exit(1);
  }

  // Validate beat combinations first (before audio/Chromium checks)
  const invalidKineticCards = beats.filter(
    (b) => b.type === "stat_callout" && b.motionPreset === "kinetic_text"
  );
  if (invalidKineticCards.length > 0) {
    for (const bad of invalidKineticCards) {
      console.error(
        `[VALIDATION ERROR] Beat "${bad.id}" combines type "stat_callout" with motionPreset "kinetic_text" (renders duplicate kinetic words behind the card). Use type "broll" with "kinetic_text" or choose another motionPreset (e.g. "push_in" or "callout").`
      );
    }
    process.exit(1);
  }

  // Preflight check BEFORE invoking Remotion or downloading Chromium
  const audioPath = path.join(ROOT, "public", spec.longForm.audioFile || "");
  if (!spec.longForm.audioFile || !fs.existsSync(audioPath)) {
    console.error(`[PREFLIGHT FAILED] Voiceover audio not found: ${audioPath}`);
    console.error("Next step: Run `npm run tts` first to synthesize narration (or `npm run render:smoke` for a quick visual preview).");
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(outMp4), { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const fps = 30;
  const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
  const segmentPaths = [];

  // Build Remotion props file from --spec so custom specs (and niche palettes) render accurately
  const channelId = spec.meta?.channelId || process.env.DEFAULT_CHANNEL || "channel-1-default";
  const themePath = path.join(ROOT, "channels", channelId, "theme.json");
  const baseTheme = fs.existsSync(themePath)
    ? JSON.parse(fs.readFileSync(themePath, "utf-8"))
    : JSON.parse(fs.readFileSync(path.join(ROOT, "channels", "channel-1-default", "theme.json"), "utf-8"));
  const presetsPath = path.join(ROOT, "config", "niche_presets.json");
  const nichePresets = fs.existsSync(presetsPath) ? JSON.parse(fs.readFileSync(presetsPath, "utf-8")) : { niches: {} };
  const activeNiche = spec.meta?.niche ? nichePresets.niches?.[spec.meta.niche] : undefined;
  const resolvedTheme = activeNiche
    ? { ...baseTheme, colors: { ...baseTheme.colors, ...activeNiche.colors } }
    : baseTheme;
  const propsPath = path.join(TMP_DIR, "remotion_props.json");
  const relPropsPath = path.relative(ROOT, propsPath);
  fs.writeFileSync(
    propsPath,
    JSON.stringify({
      _specPath: specPath,
      track: { ...spec.longForm, audioFile: "" },
      theme: resolvedTheme,
      words: [],
    }),
    "utf-8"
  );

  // Regression guard: verify remotion_props.json matches --spec before invoking Remotion
  const verifyProps = JSON.parse(fs.readFileSync(propsPath, "utf-8"));
  const expectedIds = beats.map((b) => b.id).join(",");
  const actualIds = (verifyProps.track?.beats || []).map((b) => b.id).join(",");
  if (
    verifyProps._specPath !== specPath ||
    verifyProps.track?.id !== spec.longForm?.id ||
    (verifyProps.track?.beats || []).length !== beats.length ||
    actualIds !== expectedIds
  ) {
    console.error(`[ERROR] Props mismatch: ${propsPath} does not match --spec ${specPath}`);
    process.exit(1);
  }

  console.log(
    `[INIT] Spec: ${specPath} | Beats: ${beats.length} | MOTION_PRESETS=${motionEnabled ? "on" : "off"} | MOTION_RENDER=${motionRenderMode}${isDraft ? " (--draft)" : ""} | CRF=${crfValue}`
  );
  console.log(`[PROPS OK] Verified ${relPropsPath} matches --spec (${beats.length} beat(s))`);

  // Pre-render animated beat time estimate (~35s per animated second on this machine, measured)
  const animatedBeats = beats.filter(
    (b) => ANIMATED_PRESETS.has(b.motionPreset || "") || b.type === "cta"
  );
  const animatedSeconds = animatedBeats.reduce(
    (sum, b) => sum + Math.max(1, Number(((b.endSec ?? 0) - (b.startSec ?? 0)).toFixed(2))),
    0
  );
  const estExtraSec = Math.round(animatedSeconds * EST_SEC_PER_ANIMATED_SEC);
  if (isDraft) {
    console.log(
      `[ESTIMATE] --draft active: forcing MOTION_RENDER=stills for quick preview | ${animatedBeats.length} animated beat(s) (${animatedSeconds.toFixed(1)}s) skipped (~${estExtraSec}s saved vs clips mode).`
    );
  } else if (motionEnabled && motionRenderMode === "clips") {
    console.log(
      `[ESTIMATE] Animated beats: ${animatedBeats.length} | Animated seconds: ${animatedSeconds.toFixed(1)}s | Estimated extra render time: ~${estExtraSec}s (~${(estExtraSec / 60).toFixed(1)} min at ~${EST_SEC_PER_ANIMATED_SEC}s/animated-sec; pass --draft for fast stills preview).`
    );
  } else {
    console.log(
      `[ESTIMATE] MOTION_RENDER=stills | ${animatedBeats.length} animated beat(s) (${animatedSeconds.toFixed(1)}s) will render as fast stills+zoompan (~${estExtraSec}s faster than clips mode).`
    );
  }
  const startMs = Date.now();

  for (let i = 0; i < beats.length; i++) {
    const beat = beats[i];
    const dur = Math.max(1, Number((beat.endSec - beat.startSec).toFixed(3)));
    const segPath = path.join(TMP_DIR, `seg_${String(i).padStart(3, "0")}.mp4`);
    const tag = `[${i + 1}/${beats.length}] ${beat.id} (${dur}s)`;

    if (!forceRerender && fs.existsSync(segPath) && fs.statSync(segPath).size > 10_000) {
      console.log(`[RESUME] Skipping cached segment ${tag}`);
      segmentPaths.push(segPath);
      continue;
    }

    const videoFile = beat.type === "broll" ? resolveBeatVideoFile(beat) : null;
    const needsAnimatedClip =
      motionEnabled &&
      motionRenderMode === "clips" &&
      (ANIMATED_PRESETS.has(beat.motionPreset || "") || beat.type === "cta");

    if (videoFile && !needsAnimatedClip) {
      // Real footage clip: trim/loop to exact beat duration at 1920x1080 30fps
      run(
        "ffmpeg",
        [
          "-y",
          "-stream_loop",
          "-1",
          "-i",
          videoFile,
          "-t",
          String(dur),
          "-vf",
          "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30,format=yuv420p",
          "-an",
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          crfValue,
          segPath,
        ],
        `Footage clip ${tag}`
      );
    } else if (needsAnimatedClip) {
      // Render ONLY this beat's frames in Remotion so KineticText, Callout, WipeTransition,
      // ZoomThrough, CursorZoom, Parallax, PullOut, and CtaOverlay truly animate
      const startFrame = Math.max(0, Math.floor(beat.startSec * fps));
      const endFrame = Math.max(startFrame + 1, Math.ceil(beat.endSec * fps) - 1);
      const rawBeatPath = path.join(TMP_DIR, `remotion_beat_${String(i).padStart(3, "0")}.mp4`);
      const relRawBeatPath = path.relative(ROOT, rawBeatPath);

      run(
        npxCmd,
        [
          "remotion",
          "render",
          "src/index.ts",
          "LongFormClean",
          relRawBeatPath,
          `--props=${relPropsPath}`,
          `--frames=${startFrame}-${endFrame}`,
          "--codec=h264",
          "--pixel-format=yuv420p",
          `--crf=${crfValue}`,
          "--muted",
          "--overwrite",
        ],
        `Animated Remotion clip ${tag} (${beat.motionPreset || beat.type}, frames ${startFrame}-${endFrame})`
      );

      run(
        "ffmpeg",
        [
          "-y",
          "-i",
          rawBeatPath,
          "-vf",
          "scale=1920:1080:flags=lanczos,fps=30,format=yuv420p",
          "-an",
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          crfValue,
          segPath,
        ],
        `Normalize animated clip ${tag}`
      );
    } else {
      // Plain card beat (or MOTION_RENDER=stills): fast Remotion still + FFmpeg zoompan push-in
      const sampleFrame = Math.floor((beat.startSec + Math.min(1.6, dur * 0.4)) * fps);
      const relImg = path.relative(ROOT, path.join(TMP_DIR, `beat_${String(i).padStart(3, "0")}.png`));
      const absImg = path.join(ROOT, relImg);

      if (forceRerender || !fs.existsSync(absImg)) {
        run(
          npxCmd,
          [
            "remotion",
            "still",
            "src/index.ts",
            "LongFormClean",
            relImg,
            `--props=${relPropsPath}`,
            `--frame=${sampleFrame}`,
            "--image-format=png",
            "--overwrite",
          ],
          `Remotion still ${tag} (frame ${sampleFrame})`
        );
      }

      const totalFrames = Math.max(30, Math.round(dur * fps));
      const vf = motionEnabled
        ? `scale=2112:1188:flags=lanczos,zoompan=z='1+0.04*on/${totalFrames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=1920x1080:fps=30,format=yuv420p`
        : "scale=1920:1080:flags=lanczos,fps=30,format=yuv420p";

      run(
        "ffmpeg",
        [
          "-y",
          "-loop",
          "1",
          "-i",
          absImg,
          "-t",
          String(dur),
          "-vf",
          vf,
          "-an",
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          crfValue,
          segPath,
        ],
        `Motion segment ${tag}`
      );
    }

    segmentPaths.push(segPath);
  }

  // Write concat list of normalized 30fps H.264 segments
  const concatPath = path.join(TMP_DIR, "concat_segments.txt");
  const concatLines = segmentPaths.map((p) => `file '${p.replace(/\\/g, "/")}'`);
  fs.writeFileSync(concatPath, concatLines.join("\n") + "\n", "utf-8");

  // Build ASS karaoke captions + standalone .srt
  const assPath = path.join(TMP_DIR, "captions.ass");
  const words = ts.words || [];
  buildKaraokeAss(words, assPath);
  buildSrt(words, outSrt);
  console.log(`[CAPTIONS] Wrote ASS + standalone SRT -> ${path.relative(ROOT, outSrt)}`);

  // Audio mastering: optional auto-ducked music bed + loudnorm (-14 LUFS) + -3 dB peak limiter BEFORE AAC
  const musicPath = resolveOptionalMusicFile();
  const relAss = path.relative(ROOT, assPath).replace(/\\/g, "/");
  const musicVolDb = spec.longForm.audioMix?.musicVolumeDb ?? -20;

  const voicePrep =
    "aresample=48000,aformat=channel_layouts=stereo,acompressor=threshold=-20dB:ratio=4:attack=5:release=100";

  // Pass 1: Measure pre-master loudness for accurate two-pass loudnorm (target -14 LUFS, -3 dBTP so -3 dB limiter preserves LUFS)
  console.log("[AUDIO PASS 1/2] Measuring loudness for two-pass loudnorm (-14 LUFS / -3 dBTP target)...");
  const measured = musicPath
    ? measureAudioLoudness(
        ["-i", audioPath, "-stream_loop", "-1", "-i", musicPath],
        [
          "-filter_complex",
          `[0:a]${voicePrep},asplit=2[vo_main][vo_sc];` +
            `[1:a]volume=${musicVolDb}dB[bed_low];` +
            `[bed_low][vo_sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=250[bed_duck];` +
            `[vo_main][bed_duck]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-3:LRA=11:print_format=json`,
        ]
      )
    : measureAudioLoudness(
        ["-i", audioPath],
        ["-vn", "-af", `${voicePrep},loudnorm=I=-14:TP=-3:LRA=11:print_format=json`]
      );

  // Pass 2: Apply linear two-pass loudnorm (if measured) followed by -3 dB peak limiter BEFORE AAC
  // -3 dB linear limit = 10^(-3/20) = 0.707945
  const loudnormFilter =
    measured && measured.input_i && measured.input_i !== "-inf"
      ? `loudnorm=I=-14:TP=-3:LRA=11:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true`
      : "loudnorm=I=-14:TP=-3:LRA=11";
  if (measured?.input_i) {
    console.log(
      `[AUDIO PASS 1/2] Measured input_i=${measured.input_i} LUFS, input_tp=${measured.input_tp} dBTP, offset=${measured.target_offset}`
    );
  }
  const masterChain = `${loudnormFilter},alimiter=limit=0.7079:attack=5:release=50:level=disabled`;

  const ffArgs = ["-y", "-f", "concat", "-safe", "0", "-i", concatPath, "-i", audioPath];

  if (musicPath) {
    console.log(`[AUDIO PASS 2/2] Blending auto-ducked music bed: ${path.relative(ROOT, musicPath)} (${musicVolDb} dB)`);
    ffArgs.push("-stream_loop", "-1", "-i", musicPath);
    ffArgs.push(
      "-filter_complex",
      `[1:a]${voicePrep},asplit=2[vo_main][vo_sc];` +
        `[2:a]volume=${musicVolDb}dB[bed_low];` +
        `[bed_low][vo_sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=250[bed_duck];` +
        `[vo_main][bed_duck]amix=inputs=2:duration=first:dropout_transition=2,${masterChain}[aout]`,
      "-map",
      "0:v:0",
      "-map",
      "[aout]"
    );
  } else {
    ffArgs.push("-map", "0:v:0", "-map", "1:a:0", "-af", `${voicePrep},${masterChain}`);
  }

  ffArgs.push(
    "-vf",
    `ass=${relAss}`,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    crfValue,
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-shortest",
    "-movflags",
    "+faststart",
    outMp4
  );

  run(
    "ffmpeg",
    ffArgs,
    `FFmpeg CRF ${crfValue} + ASS + two-pass loudnorm + -3 dB pre-AAC limiter -> ${path.relative(ROOT, outMp4)}`
  );

  const stat = fs.statSync(outMp4);
  const { lufs, decodedPeak } = measureFinalAudioMetrics(outMp4);
  const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
  console.log(
    `\n[LONG-FORM COMPLETE] ${path.relative(ROOT, outMp4)} (${(stat.size / (1024 * 1024)).toFixed(2)} MB) in ${elapsedSec}s`
  );
  if (lufs !== null) {
    const lufsOk = Math.abs(lufs - -14) <= 1.0;
    console.log(
      `[AUDIO LUFS CHECK] Final measured loudness: ${lufs.toFixed(2)} LUFS — ${lufsOk ? "PASS (within 1 LU of -14)" : "WARN (outside -14 +/- 1 LU)"}`
    );
  }
  if (decodedPeak !== null) {
    const peakOk = decodedPeak < -1.0;
    console.log(`[AUDIO PEAK CHECK] Decoded AAC peak: ${decodedPeak.toFixed(2)} dBFS — ${peakOk ? "PASS (< -1.0 dBFS)" : "WARN (>= -1.0 dBFS)"}`);
  }
}

main();
