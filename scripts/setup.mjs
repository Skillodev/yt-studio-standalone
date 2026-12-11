#!/usr/bin/env node
/**
 * Safe local setup script (`npm run setup`).
 *
 * Performs only local, non-destructive setup inside this repository:
 *   1. Installs npm dependencies (if node_modules is missing or --force is passed)
 *   2. Creates `.venv` (Python 3.12 via uv, or falls back to python3/python -m venv)
 *   3. Installs `edge-tts` and `faster-whisper` into `.venv`
 *   4. Copies `.env.example` -> `.env` and `episode/spec.example.json` -> `episode/spec.json` if missing
 *   5. Ensures local `raw_assets/` folders exist
 *
 * Never installs anything system-wide without asking first.
 *
 * Usage:
 *   node scripts/setup.mjs
 *   node scripts/setup.mjs --dry-run
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { spawnSync } from "node:child_process";
import { resolveVenvPython } from "./run_python.mjs";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const forceInstall = args.includes("--force");

function hasCmd(cmd, testArgs = ["--version"]) {
  try {
    const res = spawnSync(cmd, testArgs, { stdio: "ignore" });
    return !res.error && res.status === 0;
  } catch {
    return false;
  }
}

function runCmd(cmd, cmdArgs, label) {
  if (dryRun) {
    console.log(`[DRY-RUN] Would run: ${cmd} ${cmdArgs.join(" ")} (${label})`);
    return;
  }
  console.log(`\n[SETUP] ${label}...`);
  const res = spawnSync(cmd, cmdArgs, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32" && (cmd.endsWith(".cmd") || cmd === "npm"),
  });
  if (res.status !== 0) {
    console.error(`\n[ERROR] Step failed: ${label}`);
    console.error(`Command: ${cmd} ${cmdArgs.join(" ")}`);
    console.error("Next step: Run `npm run doctor` to see what prerequisite is missing.");
    process.exit(res.status ?? 1);
  }
}

async function askYesNo(question) {
  if (dryRun || !input.isTTY) return false;
  const rl = readline.createInterface({ input, output });
  try {
    const ans = (await rl.question(`${question} [y/N]: `)).trim().toLowerCase();
    return ans === "y" || ans === "yes";
  } finally {
    rl.close();
  }
}

async function main() {
  console.log(`=== YouTube Studio Setup ${dryRun ? "(DRY RUN)" : ""} ===`);

  // 1. Node dependencies
  const hasNodeModules = fs.existsSync(path.join(ROOT, "node_modules"));
  if (!hasNodeModules || forceInstall) {
    const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
    runCmd(npmCmd, ["install"], "Install Node.js & Remotion dependencies");
  } else {
    console.log("[SKIP] node_modules already installed (pass --force to reinstall).");
  }

  // 2. Python .venv
  let pyExe = resolveVenvPython(ROOT);
  const hasUv = hasCmd("uv");
  if (!pyExe) {
    if (hasUv) {
      runCmd("uv", ["venv", "--python", "3.12", ".venv"], "Create Python 3.12 virtual environment with uv");
    } else {
      const sysPy = hasCmd("python3") ? "python3" : hasCmd("python") ? "python" : null;
      if (!sysPy) {
        console.error("[ERROR] Neither `uv` nor `python`/`python3` was found on PATH.");
        console.error("Why: Local TTS (edge-tts) and word timestamps (faster-whisper) require Python 3.12.");
        console.error("Next step: Install uv (https://docs.astral.sh/uv/) or Python 3.12, then re-run `npm run setup`.");
        const okSystem = await askYesNo("Would you like instructions for installing uv system-wide?");
        if (okSystem) {
          console.log(
            process.platform === "win32"
              ? 'Run in PowerShell: powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"'
              : "Run in terminal: curl -LsSf https://astral.sh/uv/install.sh | sh"
          );
        }
        process.exit(1);
      }
      runCmd(sysPy, ["-m", "venv", ".venv"], `Create virtual environment with ${sysPy}`);
    }
    pyExe = resolveVenvPython(ROOT);
  } else {
    console.log(`[SKIP] .venv already exists (${path.relative(ROOT, pyExe)}).`);
  }

  // 3. Python packages inside .venv
  if (pyExe) {
    const check = spawnSync(pyExe, ["-c", "import edge_tts, faster_whisper"], { stdio: "ignore" });
    if (check.status !== 0 || forceInstall) {
      if (hasUv) {
        runCmd(
          "uv",
          ["pip", "install", "--python", pyExe, "edge-tts", "faster-whisper"],
          "Install edge-tts and faster-whisper into .venv"
        );
      } else {
        runCmd(
          pyExe,
          ["-m", "pip", "install", "edge-tts", "faster-whisper"],
          "Install edge-tts and faster-whisper into .venv via pip"
        );
      }
    } else {
      console.log("[SKIP] edge-tts and faster-whisper are already installed in .venv.");
    }
  } else if (dryRun) {
    console.log("[DRY-RUN] Would install edge-tts and faster-whisper into .venv.");
  }

  // 4. Starter config files (never overwrite existing user files)
  const copies = [
    [".env.example", ".env"],
    [path.join("episode", "spec.example.json"), path.join("episode", "spec.json")],
  ];
  for (const [srcRel, dstRel] of copies) {
    const src = path.join(ROOT, srcRel);
    const dst = path.join(ROOT, dstRel);
    if (!fs.existsSync(dst) && fs.existsSync(src)) {
      if (dryRun) {
        console.log(`[DRY-RUN] Would copy ${srcRel} -> ${dstRel}`);
      } else {
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(src, dst);
        console.log(`[CREATED] ${dstRel} (copied from ${srcRel})`);
      }
    } else if (fs.existsSync(dst)) {
      console.log(`[SKIP] ${dstRel} already exists (preserved).`);
    }
  }

  // 5. Modular raw asset directories
  const rawDirs = [
    path.join("raw_assets", "google_flow"),
    path.join("raw_assets", "storyblocks_broll"),
    path.join("raw_assets", "storyblocks_audio"),
  ];
  for (const rel of rawDirs) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      if (dryRun) {
        console.log(`[DRY-RUN] Would create directory ${rel}/`);
      } else {
        fs.mkdirSync(abs, { recursive: true });
        console.log(`[CREATED] ${rel}/`);
      }
    }
  }

  console.log("\n[SETUP COMPLETE] Run `npm run doctor` to verify everything, then `npm run tts:smoke`.");
}

main().catch((err) => {
  console.error(`[ERROR] Setup failed: ${err.message}`);
  process.exit(1);
});
