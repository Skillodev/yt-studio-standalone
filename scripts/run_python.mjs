#!/usr/bin/env node
/**
 * Cross-platform Python launcher for the local `.venv`.
 *
 * Resolves `.venv/Scripts/python.exe` on Windows and `.venv/bin/python` on macOS/Linux,
 * forwarding all CLI arguments cleanly so npm scripts work identically on every OS.
 *
 * Usage:
 *   node scripts/run_python.mjs scripts/tts_and_align.py --smoke-test
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();

export function resolveVenvPython(rootDir = ROOT) {
  const candidates =
    process.platform === "win32"
      ? [
          path.join(rootDir, ".venv", "Scripts", "python.exe"),
          path.join(rootDir, ".venv", "bin", "python"),
        ]
      : [
          path.join(rootDir, ".venv", "bin", "python"),
          path.join(rootDir, ".venv", "bin", "python3"),
          path.join(rootDir, ".venv", "Scripts", "python.exe"),
        ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error("[ERROR] No Python script or arguments provided.");
    console.error("Usage: node scripts/run_python.mjs <script.py> [args...]");
    process.exit(1);
  }

  const pyExe = resolveVenvPython();
  if (!pyExe) {
    console.error("[ERROR] Local Python virtual environment (.venv) was not found.");
    console.error("Why: This studio runs edge-tts and faster-whisper inside a local Python 3.12 .venv.");
    console.error("Next step: Run `npm run setup` (or `npm run doctor` to see what is missing).");
    process.exit(1);
  }

  const res = spawnSync(pyExe, args, {
    cwd: ROOT,
    stdio: "inherit",
  });

  if (res.error) {
    console.error(`[ERROR] Could not start Python at ${pyExe}: ${res.error.message}`);
    console.error("Next step: Run `npm run doctor` to verify your Python environment.");
    process.exit(1);
  }

  process.exit(res.status ?? 1);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  main();
}
