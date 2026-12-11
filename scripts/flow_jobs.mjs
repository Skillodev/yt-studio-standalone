#!/usr/bin/env node
/**
 * Google Flow Job Queue Manager (`scripts/flow_jobs.mjs`).
 *
 * - Controlled by `FLOW_ENABLED` in `.env` (default: `auto`):
 *     - `auto`  (default): tries Flow for beats marked for Flow using the user's own signed-in
 *       Google account in their own Chromium browser (Chrome or Edge). If Flow cannot be used
 *       for ANY reason (not signed in, unsupported country, under 18, no browser tool, daily
 *       credits exhausted, page layout changed, uncompleted CAPTCHA/consent), does NOT stall or
 *       fail the run — explains what happened in plain words, uses the fallback order automatically
 *       (Storyblocks if enabled > Pexels > Wikimedia > Remotion graphics / procedural), lists
 *       affected beats for the Stage 3 report, and offers the manual route (`raw_assets/google_flow/`).
 *     - `false`: turns Flow off completely.
 *     - `true`:  required mode — asks the user before falling back if a Flow clip fails.
 * - One-time first-run notice stored in gitignored `.local/flow_consent.json`. If declined,
 *   treated as `FLOW_ENABLED=false`.
 * - Parallelism cap: `FLOW_MAX_PARALLEL` (default: `2`, max `2`). Never hammer Flow.
 * - Cost awareness: warns if > 6 clips; refuses > 10 clips without `--confirm-large-batch`.
 * - Resume support: preserves existing `done` jobs whose output file exists in `raw_assets/google_flow/`.
 * - Manifest tracking: records completed Flow clips in `episode/assets_manifest.json` with
 *   `provider: "google-flow"`, prompt, and date, flagging YouTube synthetic-content disclosure.
 *
 * Usage:
 *   node scripts/flow_jobs.mjs --plan [--spec episode/spec.json] [--jobs episode/flow_jobs.json] [--confirm-large-batch]
 *   node scripts/flow_jobs.mjs --plan [--accept-notice | --decline-notice | --reset-notice] [--consent-file .local/flow_consent.json]
 *   node scripts/flow_jobs.mjs --record-done <beatId> --file raw_assets/google_flow/<file>.mp4 [--jobs ...] [--manifest ...]
 *   node scripts/flow_jobs.mjs --record-fail <beatId> --reason "<why>" [--jobs ...]
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import dotenv from "dotenv";
import { resolveSpecPath } from "./resolve_spec.mjs";

dotenv.config({ quiet: true });

const ROOT = process.cwd();
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
};

const rawFlowMode = String(process.env.FLOW_ENABLED || "auto").trim().toLowerCase();
const flowMode = rawFlowMode === "false" ? "false" : rawFlowMode === "true" ? "true" : "auto";
const maxParallel = Math.max(1, Math.min(2, Number(process.env.FLOW_MAX_PARALLEL || "2")));
const specPath = path.resolve(ROOT, opt("spec", "episode/spec.json"));
const jobsPath = path.resolve(ROOT, opt("jobs", "episode/flow_jobs.json"));
const manifestPath = path.resolve(ROOT, opt("manifest", "episode/assets_manifest.json"));
const consentPath = path.resolve(ROOT, opt("consent-file", ".local/flow_consent.json"));
const presetsPath = path.join(ROOT, "config", "niche_presets.json");

const FIRST_RUN_NOTICE =
  "Flow will open in your browser using your own Google account and credits. Automated use of a Google account may be subject to Google's terms; continue? (y/n)";

function loadPresets() {
  if (!fs.existsSync(presetsPath)) return { niches: {} };
  return JSON.parse(fs.readFileSync(presetsPath, "utf-8"));
}

function loadJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function saveJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

async function resolveFirstRunNotice() {
  if (args.includes("--reset-notice")) {
    saveJson(consentPath, { accepted: null, resetAt: new Date().toISOString() });
  }
  if (args.includes("--accept-notice")) {
    saveJson(consentPath, { accepted: true, decidedAt: new Date().toISOString() });
    return "accepted";
  }
  if (args.includes("--decline-notice")) {
    saveJson(consentPath, { accepted: false, decidedAt: new Date().toISOString() });
    return "declined";
  }

  const saved = loadJson(consentPath, null);
  if (saved && typeof saved.accepted === "boolean") {
    return saved.accepted ? "accepted" : "declined";
  }

  if (process.stdin.isTTY && process.stdout.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      const answer = (await rl.question(`\n[FLOW FIRST-RUN NOTICE] ${FIRST_RUN_NOTICE} `)).trim().toLowerCase();
      const accepted = answer === "y" || answer === "yes";
      saveJson(consentPath, { accepted, decidedAt: new Date().toISOString() });
      return accepted ? "accepted" : "declined";
    } finally {
      rl.close();
    }
  }

  // Non-interactive shell: surface the exact notice so the user (or agent) can confirm once
  console.log(`\n[FLOW FIRST-RUN NOTICE] ${FIRST_RUN_NOTICE}`);
  console.log(
    `Confirm once with \`node scripts/flow_jobs.mjs --plan --accept-notice\` (or \`--decline-notice\` to treat as FLOW_ENABLED=false). Saved locally in ${path.relative(ROOT, consentPath)} (gitignored).`
  );
  return "pending";
}

function upsertManifest(beatId, fileName, prompt) {
  const manifest = loadJson(manifestPath, {
    updatedAt: new Date().toISOString(),
    requiresSyntheticDisclosure: false,
    assets: [],
  });
  const entry = {
    beatId,
    source: "ai-generated",
    provider: "google-flow",
    fileName,
    prompt,
    date: new Date().toISOString().slice(0, 10),
  };
  const idx = manifest.assets.findIndex((a) => a.beatId === beatId);
  if (idx >= 0) manifest.assets[idx] = entry;
  else manifest.assets.push(entry);
  manifest.requiresSyntheticDisclosure = true;
  manifest.updatedAt = new Date().toISOString();
  saveJson(manifestPath, manifest);
}

async function planQueue() {
  if (flowMode === "false") {
    console.log(
      "[FLOW SKIPPED] FLOW_ENABLED=false. Skipping Google Flow; Stage 3 will use fallback order (Storyblocks if enabled > Pexels > Wikimedia > Remotion graphics / procedural)."
    );
    console.log(
      "Stage 3 note: Google Flow disabled (FLOW_ENABLED=false) — used fallback visual sources."
    );
    process.exit(0);
  }

  const { specPath: resolvedSpecPath } = resolveSpecPath(opt("spec", "episode/spec.json"), ROOT);
  const spec = JSON.parse(fs.readFileSync(resolvedSpecPath, "utf-8"));
  const presets = loadPresets();
  const nicheKey = spec.meta?.niche || presets.defaultNiche || "ai-tech";
  const styleTokens = presets.niches?.[nicheKey]?.flowStyleTokens || "";

  const existing = loadJson(jobsPath, { jobs: [] });
  const existingById = new Map((existing.jobs || []).map((j) => [j.beatId, j]));

  const collectBeats = (track, aspectRatio) =>
    (track?.beats || [])
      .filter((b) => b.visualEngine === "GOOGLE_FLOW" || Boolean(b.flowPrompt))
      .map((b) => {
        const dur = Math.max(4, Math.min(8, Math.round((b.endSec || 5) - (b.startSec || 0))));
        const basePrompt = (b.flowPrompt || b.brollQuery || b.headline || b.id).trim();
        const prompt =
          styleTokens && !basePrompt.includes(styleTokens.slice(0, 24))
            ? `${basePrompt}. Style: ${styleTokens}`
            : basePrompt;
        const outputFile = `raw_assets/google_flow/${b.id}.mp4`;
        const prev = existingById.get(b.id);
        const alreadyDone =
          prev?.status === "done" && fs.existsSync(path.resolve(ROOT, prev.outputFile || outputFile));

        return {
          beatId: b.id,
          trackId: track.id,
          aspectRatio,
          lengthSec: dur,
          prompt,
          status: alreadyDone ? "done" : "queued",
          outputFile: alreadyDone ? prev.outputFile : outputFile,
          error: alreadyDone ? null : prev?.error || null,
        };
      });

  const jobs = [
    ...collectBeats(spec.longForm, "16:9"),
    ...(spec.shorts || []).flatMap((s) => collectBeats(s, "9:16")),
  ];

  const queuedCount = jobs.filter((j) => j.status === "queued").length;
  const doneCount = jobs.filter((j) => j.status === "done").length;

  // One-time first-run notice check before any new Flow generation
  if (queuedCount > 0) {
    const noticeState = await resolveFirstRunNotice();
    if (noticeState === "declined") {
      console.log(
        "[FLOW SKIPPED] First-run Flow notice was declined (remembered locally). Treating as FLOW_ENABLED=false; Stage 3 will use fallback order (Storyblocks if enabled > Pexels > Wikimedia > Remotion graphics / procedural)."
      );
      console.log(
        "Stage 3 note: Google Flow skipped (first-run notice declined) — used fallback visual sources. Re-enable anytime with `--reset-notice`."
      );
      process.exit(0);
    }
    if (noticeState === "pending") {
      if (flowMode === "true") {
        console.error("[FLOW REQUIRED] First-run notice must be answered before running FLOW_ENABLED=true.");
        process.exit(2);
      }
      console.log(
        "[FLOW AUTO FALLBACK] First-run notice not yet answered in this non-interactive run — falling back automatically (Storyblocks if enabled > Pexels > Wikimedia > Remotion graphics / procedural)."
      );
      console.log(
        `Affected beats (${queuedCount}): ${jobs.filter((j) => j.status === "queued").map((j) => j.beatId).join(", ")}`
      );
      console.log("Manual route: generate clips in Google Flow and drop them into raw_assets/google_flow/<beatId>.mp4.");
      process.exit(0);
    }
  }

  const queueDoc = {
    updatedAt: new Date().toISOString(),
    niche: nicheKey,
    flowMode,
    flowEnabled: true,
    maxParallel,
    totalClips: jobs.length,
    queuedClips: queuedCount,
    doneClips: doneCount,
    jobs,
  };
  saveJson(jobsPath, queueDoc);

  console.log(
    `[FLOW QUEUE] Mode=${flowMode} | Planned ${jobs.length} Flow clip(s) (${doneCount} already done/resumed, ${queuedCount} queued) | maxParallel=${maxParallel}`
  );
  console.log(`Queue saved: ${path.relative(ROOT, jobsPath)}`);
  if (queuedCount > 0) {
    console.log(
      "[FLOW NOTE] Uses your own signed-in Google account in Chrome/Edge. Availability depends on your country, age (18+), and daily credits."
    );
  }

  if (queuedCount > 10 && !args.includes("--confirm-large-batch")) {
    console.error(
      `[COST GUARDRAIL] ${queuedCount} queued Flow clips exceeds the 10-clip safety cap.`
    );
    console.error(
      "Why: Generating more than 10 clips in one run can exhaust daily/monthly Flow credits quickly."
    );
    console.error(
      "Next step: Reduce GOOGLE_FLOW beats to <= 10 (use Storyblocks/Pexels/Remotion for other beats), or re-run with `--confirm-large-batch` after user approval."
    );
    process.exit(2);
  }
  if (queuedCount > 6) {
    console.warn(
      `[COST WARNING] ${queuedCount} Flow clips queued — check your remaining Google Flow daily credits before starting.`
    );
  }
}

function recordDone() {
  const beatId = opt("record-done", "");
  const file = opt("file", "");
  if (!beatId || !file) {
    console.error("Usage: flow_jobs.mjs --record-done <beatId> --file raw_assets/google_flow/<file>.mp4");
    process.exit(1);
  }
  const abs = path.resolve(ROOT, file);
  if (!fs.existsSync(abs)) {
    console.error(`[ERROR] Flow output file not found: ${file}`);
    process.exit(1);
  }
  const queue = loadJson(jobsPath, { jobs: [] });
  const job = (queue.jobs || []).find((j) => j.beatId === beatId);
  if (job) {
    job.status = "done";
    job.outputFile = file.replace(/\\/g, "/");
    job.error = null;
    queue.updatedAt = new Date().toISOString();
    saveJson(jobsPath, queue);
  }
  upsertManifest(beatId, path.basename(file), job?.prompt || "");
  console.log(`[FLOW DONE] Recorded ${beatId} -> ${file} (manifest updated; YouTube synthetic disclosure flagged).`);
}

function recordFail() {
  const beatId = opt("record-fail", "");
  const reason = opt("reason", "Generation failed or unavailable");
  if (!beatId) {
    console.error("Usage: flow_jobs.mjs --record-fail <beatId> --reason \"<reason>\"");
    process.exit(1);
  }
  const queue = loadJson(jobsPath, { jobs: [] });
  const job = (queue.jobs || []).find((j) => j.beatId === beatId);
  if (job) {
    job.status = "failed";
    job.error = reason;
    queue.updatedAt = new Date().toISOString();
    saveJson(jobsPath, queue);
  }

  console.warn(`\n[FLOW FAILED] Beat "${beatId}" could not be generated in Google Flow.`);
  console.warn(`Reason: ${reason}`);
  if (flowMode === "true") {
    console.warn(
      "FLOW_ENABLED=true (required mode): pause and ask the user which option they want before falling back:"
    );
  } else {
    console.warn(
      "FLOW_ENABLED=auto: do NOT stall or fail the run — explain what happened, fall back automatically (Storyblocks if enabled > Pexels > Wikimedia > Remotion graphics / procedural), list this beat in the Stage 3 report, and offer these options:"
    );
  }
  console.warn("  1. Retry once with a rewritten, safer prompt");
  console.warn("  2. Use Storyblocks stock footage (if STORYBLOCKS_ENABLED=true)");
  console.warn("  3. Use Pexels / Wikimedia stock footage");
  console.warn("  4. Use a Remotion motion-graphic card / procedural background");
  console.warn(`  5. Generate it by hand in Google Flow and drop it into raw_assets/google_flow/${beatId}.mp4`);
}

if (args.includes("--record-done")) {
  recordDone();
} else if (args.includes("--record-fail")) {
  recordFail();
} else {
  await planQueue();
}
