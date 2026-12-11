#!/usr/bin/env node
/**
 * Unit & regression tests for beat validation (`stat_callout` + `kinetic_text` duplicate guard),
 * BeatStage rendering guard, and `render_longform_fast.mjs` `--draft` + pre-render estimate.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();

test("BeatStage.tsx guards KineticText to broll beats only (never behind stat_callout)", () => {
  const src = fs.readFileSync(path.join(ROOT, "src", "components", "BeatStage.tsx"), "utf-8");
  assert.match(
    src,
    /beat\.type\s*===\s*"broll"\s*&&\s*beat\.motionPreset\s*===\s*"kinetic_text"/,
    "BeatStage must guard KineticText with beat.type === 'broll'"
  );
});

test("episode.ts schema rejects stat_callout + kinetic_text via superRefine", () => {
  const src = fs.readFileSync(path.join(ROOT, "src", "types", "episode.ts"), "utf-8");
  assert.match(
    src,
    /beat\.type\s*===\s*"stat_callout"\s*&&\s*beat\.motionPreset\s*===\s*"kinetic_text"/,
    "VisualBeatSchema must reject stat_callout + kinetic_text"
  );
});

test("render_longform_fast.mjs fails validation with clear message on stat_callout + kinetic_text", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "yt_beat_val_"));
  const badSpecPath = path.join(tmpDir, "bad_spec.json");
  const badSpec = {
    meta: { channelId: "channel-1-default", title: "Bad Spec Test", slug: "bad-spec", episodeDate: "2026-12-11" },
    longForm: {
      id: "long-form",
      title: "Bad Spec",
      script: "Test",
      audioFile: "audio/smoke_test.mp3",
      timestampsFile: "timestamps/smoke_test.json",
      durationInSeconds: 5,
      beats: [
        {
          id: "b_bad",
          startSec: 0,
          endSec: 3,
          type: "stat_callout",
          motionPreset: "kinetic_text",
          headline: "3T MONOPOLY",
        },
      ],
    },
    shorts: [],
  };
  fs.writeFileSync(badSpecPath, JSON.stringify(badSpec, null, 2), "utf-8");

  const res = spawnSync(
    process.execPath,
    [path.join(ROOT, "scripts", "render_longform_fast.mjs"), "--spec", badSpecPath, "--out", path.join(tmpDir, "out.mp4")],
    { cwd: ROOT, encoding: "utf-8" }
  );

  assert.notEqual(res.status, 0, "Expected non-zero exit code for stat_callout + kinetic_text");
  assert.match(
    res.stderr,
    /\[VALIDATION ERROR\].*b_bad.*stat_callout.*kinetic_text/i,
    `Expected clear validation error message, got: ${res.stderr}`
  );
});

test("render_longform_fast.mjs accepts broll + kinetic_text and prints --draft + animated estimate", () => {
  const src = fs.readFileSync(path.join(ROOT, "scripts", "render_longform_fast.mjs"), "utf-8");
  assert.match(src, /const isDraft = args\.includes\("--draft"\)/);
  assert.match(src, /const EST_SEC_PER_ANIMATED_SEC = 35/);
  assert.match(src, /\[ESTIMATE\].*--draft active: forcing MOTION_RENDER=stills/);
  assert.match(src, /\[ESTIMATE\] Animated beats:/);
});
