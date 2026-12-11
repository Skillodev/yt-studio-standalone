#!/usr/bin/env node
/**
 * Read-only environment preflight check (`npm run doctor`).
 *
 * Checks Node version, Python 3.12, uv, FFmpeg/FFprobe, .venv packages, .env presence,
 * and free disk space. Prints plain-English fixes and NEVER modifies any files.
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { resolveVenvPython } from "./run_python.mjs";

const ROOT = process.cwd();
let failures = 0;
let warnings = 0;

function ok(label, detail) {
  console.log(`  [OK]   ${label}: ${detail}`);
}

function warn(label, detail, fix) {
  warnings += 1;
  console.log(`  [WARN] ${label}: ${detail}`);
  if (fix) console.log(`         Fix: ${fix}`);
}

function fail(label, detail, fix) {
  failures += 1;
  console.log(`  [FAIL] ${label}: ${detail}`);
  if (fix) console.log(`         Fix: ${fix}`);
}

function runCheck(cmd, args) {
  try {
    const res = spawnSync(cmd, args, { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] });
    if (res.error) return { ok: false, out: "" };
    const out = `${res.stdout || ""}\n${res.stderr || ""}`.trim();
    return { ok: res.status === 0, out };
  } catch {
    return { ok: false, out: "" };
  }
}

function checkNode() {
  const raw = process.versions.node;
  const [maj, min] = raw.split(".").map(Number);
  const supported = maj > 20 || (maj === 20 && min >= 19);
  if (supported) {
    ok("Node.js", `v${raw}`);
  } else {
    fail("Node.js", `v${raw} (need v20.19+, v22.13+, or v24+)`, "Install Node.js LTS from https://nodejs.org/");
  }
}

function checkTool(label, cmd, args, fix, required = true) {
  const res = runCheck(cmd, args);
  if (res.ok) {
    const firstLine = res.out.split(/\r?\n/)[0] || "installed";
    ok(label, firstLine);
    return true;
  }
  if (required) {
    fail(label, "not found on PATH", fix);
  } else {
    warn(label, "not found on PATH (optional)", fix);
  }
  return false;
}

function checkPythonAndVenv() {
  const pyExe = resolveVenvPython(ROOT);
  if (!pyExe) {
    fail(
      "Python .venv",
      "not found (.venv/Scripts/python.exe or .venv/bin/python missing)",
      "Run `npm run setup` to create a Python 3.12 .venv and install edge-tts + faster-whisper."
    );
    return;
  }

  const ver = runCheck(pyExe, ["--version"]);
  if (!ver.ok) {
    fail("Python .venv", `found ${pyExe} but failed to run`, "Recreate .venv with `npm run setup`.");
    return;
  }
  const verLine = ver.out.split(/\r?\n/)[0];
  if (verLine.includes("3.12")) {
    ok("Python .venv", `${verLine} (${path.relative(ROOT, pyExe)})`);
  } else {
    warn(
      "Python .venv",
      `${verLine} (Python 3.12 is recommended for faster-whisper)`,
      "If Whisper fails, recreate with: uv venv --python 3.12 .venv"
    );
  }

  const pkgCheck = runCheck(pyExe, [
    "-c",
    "import edge_tts, faster_whisper; print('edge_tts + faster_whisper ready')",
  ]);
  if (pkgCheck.ok) {
    ok("Python packages", pkgCheck.out.split(/\r?\n/)[0]);
  } else {
    fail(
      "Python packages",
      "edge-tts and/or faster-whisper missing in .venv",
      `Run \`npm run setup\` or: uv pip install --python "${path.relative(ROOT, pyExe)}" edge-tts faster-whisper`
    );
  }
}

function checkProjectFiles() {
  if (fs.existsSync(path.join(ROOT, "node_modules"))) {
    ok("node_modules", "installed");
  } else {
    fail("node_modules", "missing", "Run `npm install` (or `npm run setup`).");
  }

  // Existence check ONLY — never read or print .env contents
  if (fs.existsSync(path.join(ROOT, ".env"))) {
    ok(".env", "present (values not read for security)");
  } else {
    warn(".env", "not found yet (optional — defaults will be used)", "Copy .env.example to .env (or run `npm run setup`).");
  }

  if (fs.existsSync(path.join(ROOT, "episode", "spec.json"))) {
    ok("episode/spec.json", "present");
  } else {
    warn(
      "episode/spec.json",
      "not found yet",
      "Copy episode/spec.example.json to episode/spec.json (or run `npm run setup`)."
    );
  }
}

function checkDiskSpace() {
  try {
    if (typeof fs.statfsSync === "function") {
      const stat = fs.statfsSync(ROOT);
      const freeBytes = Number(stat.bavail) * Number(stat.bsize);
      const freeGb = freeBytes / (1024 ** 3);
      if (freeGb >= 2) {
        ok("Free disk space", `${freeGb.toFixed(1)} GB available`);
      } else {
        warn(
          "Free disk space",
          `only ${freeGb.toFixed(2)} GB available (video renders need ~2+ GB free)`,
          "Free up disk space or clean old files in out/ before rendering."
        );
      }
      return;
    }
  } catch {
    // Fall through to warning
  }
  warn("Free disk space", "could not measure automatically", "Ensure at least 2 GB free before rendering.");
}

function main() {
  console.log("=== YouTube Studio Doctor (Read-Only Preflight) ===\n");
  checkNode();
  checkTool("uv", "uv", ["--version"], "Install uv from https://docs.astral.sh/uv/getting-started/installation/", false);
  checkTool("FFmpeg", "ffmpeg", ["-version"], "Install FFmpeg and add it to PATH (https://ffmpeg.org/download.html).", true);
  checkTool("FFprobe", "ffprobe", ["-version"], "Install FFmpeg/FFprobe and add it to PATH.", true);
  checkPythonAndVenv();
  checkProjectFiles();
  checkDiskSpace();

  console.log("\n=== Summary ===");
  if (failures === 0 && warnings === 0) {
    console.log("All checks passed! Your local studio is ready.");
    process.exit(0);
  }
  console.log(`Checks finished with ${failures} failure(s) and ${warnings} warning(s).`);
  if (failures > 0) {
    console.log("Fix the [FAIL] items above, then run `npm run doctor` again.");
    process.exit(1);
  }
  process.exit(0);
}

main();
