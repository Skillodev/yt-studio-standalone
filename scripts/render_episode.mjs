#!/usr/bin/env node
/**
 * Local Remotion batch renderer for the complete YouTube Production Pack:
 *   1. out/long_form.mp4   (1920x1080, 30fps, H.264)
 *   2. out/short_1.mp4     (1080x1920, 30fps, H.264)
 *   3. out/short_2.mp4     (1080x1920, 30fps, H.264)
 *   4. out/thumbnail_A.png (1280x720)
 *   5. out/thumbnail_B.png (1280x720)
 *
 * Usage:
 *   node scripts/render_episode.mjs              # Full production render
 *   node scripts/render_episode.mjs --smoke-test # Fast 60-frame (2s) video + stills smoke test
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "out");
const isSmokeTest = process.argv.includes("--smoke-test");

function runRemotion(args, label) {
  console.log(`\n=== [RENDER] ${label} ===`);
  const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
  const result = spawnSync(npxCmd, ["remotion", ...args], {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    throw new Error(`Remotion failed for ${label} (exit code ${result.status})`);
  }
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const frameFlags = isSmokeTest ? ["--frames=0-59"] : [];
  const videoCodecFlags = ["--codec=h264", "--pixel-format=yuv420p", "--overwrite"];

  const videoTargets = [
    { id: "LongFormVideo", out: "out/long_form.mp4" },
    { id: "ShortClip1", out: "out/short_1.mp4" },
    { id: "ShortClip2", out: "out/short_2.mp4" },
  ];

  const specPath = path.join(ROOT, "episode", "spec.json");
  const spec = fs.existsSync(specPath) ? JSON.parse(fs.readFileSync(specPath, "utf-8")) : null;

  const stillTargets = [
    { id: "ThumbnailA", out: "out/thumbnail_A.png" },
    { id: "ThumbnailB", out: "out/thumbnail_B.png" },
    ...(spec?.thumbnails?.variantC ? [{ id: "ThumbnailC", out: "out/thumbnail_C.png" }] : []),
  ];

  for (const target of videoTargets) {
    runRemotion(
      ["render", "src/index.ts", target.id, target.out, ...videoCodecFlags, ...frameFlags],
      `${target.id} -> ${target.out}`
    );
  }

  const thumbDir = path.join(OUT_DIR, "thumbnails");
  fs.mkdirSync(thumbDir, { recursive: true });
  for (const still of stillTargets) {
    runRemotion(
      ["still", "src/index.ts", still.id, still.out, "--image-format=png", "--overwrite"],
      `${still.id} -> ${still.out}`
    );
    fs.copyFileSync(path.join(ROOT, still.out), path.join(thumbDir, path.basename(still.out)));
  }

  console.log("\n[ALL RENDERS COMPLETE]");
  for (const t of [...videoTargets, ...stillTargets]) {
    const stat = fs.statSync(path.join(ROOT, t.out));
    console.log(`  - ${t.out} (${(stat.size / 1024).toFixed(1)} KB)`);
  }
}

main();
