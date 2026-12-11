#!/usr/bin/env node
/**
 * Google Drive Pack Delivery via authenticated `gdrive` CLI.
 *
 * Locates (or creates) the root folder "YouTube Content Factory", creates a dated episode
 * subfolder "YYYY-MM-DD - [Sanitized Video Title]", uploads all 7 production pack files,
 * and prints the direct Google Drive folder URL.
 *
 * Usage:
 *   node scripts/upload_to_drive.mjs --spec episode/spec.json
 *   node scripts/upload_to_drive.mjs --check-root   # Verify gdrive auth & root folder status only
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import dotenv from "dotenv";

dotenv.config();

const ROOT = process.cwd();
const DEFAULT_ROOT_FOLDER = process.env.DRIVE_ROOT_FOLDER || "YouTube Content Factory";

function runGdriveJson(args) {
  const out = execFileSync("gdrive", [...args, "--json"], {
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(out);
}

function sanitizeTitle(title) {
  return title
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);
}

function findFolderByName(name, parentId = null) {
  const res = runGdriveJson(["readonly", "search", "--name-contains", name]);
  const items = Array.isArray(res) ? res : res.files || res.items || [];
  return (
    items.find((item) => {
      const isFolder =
        item.mimeType === "application/vnd.google-apps.folder" ||
        String(item.type || "").toLowerCase() === "folder";
      const exactName = item.name === name;
      if (!isFolder || !exactName) return false;
      if (parentId && Array.isArray(item.parents)) {
        return item.parents.includes(parentId);
      }
      return true;
    }) || null
  );
}

function ensureFolder(name, parentId = null) {
  const existing = findFolderByName(name, parentId);
  if (existing?.id) {
    console.log(`[DRIVE] Found existing folder "${name}" (${existing.id})`);
    return existing.id;
  }
  const mkdirArgs = ["mutate", "mkdir", name];
  if (parentId) {
    mkdirArgs.push("--parent", parentId);
  }
  const created = runGdriveJson(mkdirArgs);
  const id = created.id || created.file?.id;
  if (!id) {
    throw new Error(`Failed to parse created folder ID for "${name}": ${JSON.stringify(created)}`);
  }
  console.log(`[DRIVE] Created folder "${name}" (${id})`);
  return id;
}

function uploadFile(localPath, parentId) {
  const ext = path.extname(localPath).toLowerCase();
  const mimeMap = {
    ".mp4": "video/mp4",
    ".png": "image/png",
    ".md": "text/markdown",
    ".json": "application/json",
  };
  const args = ["mutate", "upload", localPath, "--parent", parentId];
  if (mimeMap[ext]) {
    args.push("--mime-type", mimeMap[ext]);
  }
  const res = runGdriveJson(args);
  const id = res.id || res.file?.id || "ok";
  console.log(`  [UPLOADED] ${path.basename(localPath)} -> ${id}`);
  return id;
}

function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes("--check-root");
  const overrideQa = args.includes("--override-qa");
  const reviewIdx = args.indexOf("--review-report");
  const reviewReportPath = path.resolve(
    ROOT,
    reviewIdx >= 0 && args[reviewIdx + 1] ? args[reviewIdx + 1] : "episode/review/review_report.json"
  );

  if (checkOnly) {
    const existing = findFolderByName(DEFAULT_ROOT_FOLDER);
    if (existing?.id) {
      console.log(
        `[DRIVE OK] Root folder "${DEFAULT_ROOT_FOLDER}" exists: https://drive.google.com/drive/folders/${existing.id}`
      );
    } else {
      console.log(
        `[DRIVE OK] Authenticated. Root folder "${DEFAULT_ROOT_FOLDER}" does not exist yet (will be auto-created on upload).`
      );
    }
    return;
  }

  // Stage 4 QA Gate: refuse Stage 6 delivery unless the latest review verdict is PUBLISH / READY TO PUBLISH
  if (!overrideQa) {
    if (!fs.existsSync(reviewReportPath)) {
      console.error("[STAGE 6 BLOCKED] Video review report not found:", path.relative(ROOT, reviewReportPath));
      console.error("Why: Stage 6 delivery requires Stage 4 step `qa` (review_video.mjs) to pass first.");
      console.error("Next step: Run `npm run review -- --video out/long_form.mp4 --spec episode/spec.json`, add visual judgement, and pass QA (or pass `--override-qa` if you explicitly choose to override).");
      process.exit(2);
    }
    const report = JSON.parse(fs.readFileSync(reviewReportPath, "utf-8"));
    const blockers = (report.issues || []).filter((i) => i.sev === "blocker");
    const verdict = String(report.verdict || "").toUpperCase();
    const isPublish = (verdict === "READY TO PUBLISH" || verdict === "PUBLISH") && !report.partial && blockers.length === 0;
    if (!isPublish) {
      console.error(`[STAGE 6 BLOCKED] Latest QA verdict is "${report.verdict}" (score ${Number(report.overall || 0).toFixed(1)}/10, blockers=${blockers.length}, partial=${Boolean(report.partial)}).`);
      console.error("Next step: Fix the top issues from episode/review/review_report.md, re-render, and re-run `npm run review` (or pass `--override-qa` to override).");
      process.exit(2);
    }
    console.log(`[QA GATE PASSED] Verdict: ${report.verdict} (${Number(report.overall).toFixed(1)}/10).`);
  } else {
    console.log("[QA GATE OVERRIDDEN] Proceeding with Stage 6 delivery via --override-qa.");
  }

  const specIdx = args.indexOf("--spec");
  const specPath = path.resolve(ROOT, specIdx >= 0 ? args[specIdx + 1] : "episode/spec.json");
  if (!fs.existsSync(specPath)) {
    console.error(`[ERROR] Spec file not found: ${specPath}`);
    process.exit(1);
  }

  const spec = JSON.parse(fs.readFileSync(specPath, "utf-8"));
  const episodeDate = spec.meta?.episodeDate || new Date().toISOString().slice(0, 10);
  const title = sanitizeTitle(spec.meta?.title || "Untitled Episode");
  const episodeFolderName = `${episodeDate} - ${title}`;

  const rootFolderId = ensureFolder(DEFAULT_ROOT_FOLDER);
  const episodeFolderId = ensureFolder(episodeFolderName, rootFolderId);

  const packFiles = [
    path.join(ROOT, "out", "long_form.mp4"),
    path.join(ROOT, "out", "long_form.srt"),
    path.join(ROOT, "out", "short_1.mp4"),
    path.join(ROOT, "out", "short_2.mp4"),
    path.join(ROOT, "out", "thumbnail_A.png"),
    path.join(ROOT, "out", "thumbnail_B.png"),
    path.join(ROOT, "out", "thumbnail_C.png"),
    path.join(ROOT, "episode", "metadata.md"),
    path.join(ROOT, "episode", "research_benchmark.md"),
    path.join(ROOT, "episode", "QC_Report.md"),
  ];

  console.log(`\n[DRIVE] Uploading production pack to "${episodeFolderName}"...`);
  let uploadedCount = 0;
  for (const filePath of packFiles) {
    if (!fs.existsSync(filePath)) {
      console.warn(`  [MISSING] Skipped ${path.relative(ROOT, filePath)} (file not found)`);
      continue;
    }
    uploadFile(filePath, episodeFolderId);
    uploadedCount += 1;
  }

  const folderUrl = `https://drive.google.com/drive/folders/${episodeFolderId}`;
  console.log(`\n[DELIVERY COMPLETE] Uploaded ${uploadedCount}/${packFiles.length} files.`);
  console.log(`Google Drive Folder URL: ${folderUrl}`);
}

main();
