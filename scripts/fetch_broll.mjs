#!/usr/bin/env node
/**
 * Multi-Provider B-Roll & Visual Asset Resolver (`scripts/fetch_broll.mjs`).
 *
 * Provider Order Per Beat:
 *   1. Google Flow (when FLOW_ENABLED=auto [default] or true, consent not declined, and beat is marked GOOGLE_FLOW with a completed clip in raw_assets/google_flow/)
 *   2. Storyblocks (only when STORYBLOCKS_ENABLED=true — checks raw_assets/storyblocks_broll/ sequential scene_NN.mp4 or keyword-matched files in public/broll/storyblocks/ & public/broll/ai/)
 *   3. Pexels API (if PEXELS_API_KEY is set in .env)
 *   4. Wikimedia Commons (zero-API-key CC0/CC-BY MP4s)
 *   5. Remotion motion graphic / procedural dark graph-paper motion background (never fails the pipeline)
 *
 * Also writes `episode/assets_manifest.json` for credit planning and YouTube synthetic-content disclosure.
 *
 * Usage:
 *   node scripts/fetch_broll.mjs --spec episode/spec.json [--update-spec] [--manifest episode/assets_manifest.json]
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { finished } from "node:stream/promises";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

const ROOT = process.cwd();
const RAW_FLOW_MODE = String(process.env.FLOW_ENABLED || "auto").trim().toLowerCase();
const CONSENT_PATH = path.join(ROOT, ".local", "flow_consent.json");
const FLOW_CONSENT_DECLINED = (() => {
  try {
    if (!fs.existsSync(CONSENT_PATH)) return false;
    return JSON.parse(fs.readFileSync(CONSENT_PATH, "utf-8"))?.accepted === false;
  } catch {
    return false;
  }
})();
const FLOW_MODE = FLOW_CONSENT_DECLINED
  ? "false"
  : RAW_FLOW_MODE === "false"
    ? "false"
    : RAW_FLOW_MODE === "true"
      ? "true"
      : "auto";
const FLOW_ACTIVE = FLOW_MODE !== "false";
const STORYBLOCKS_ENABLED = String(process.env.STORYBLOCKS_ENABLED || "false").trim().toLowerCase() === "true";
const PEXELS_API_KEY = (process.env.PEXELS_API_KEY || "").trim();
const BROLL_DIR = path.resolve(ROOT, "public", "broll");

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function hashKey(str) {
  return crypto.createHash("sha1").update(str).digest("hex").slice(0, 8);
}

async function downloadFile(url, destPath) {
  const res = await fetch(url, {
    headers: { "User-Agent": "AntigravityYouTubeStudio/1.1 (local-production)" },
  });
  if (!res.ok || !res.body) {
    throw new Error(`HTTP ${res.status} downloading ${url}`);
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const fileStream = fs.createWriteStream(destPath);
  await finished(Readable.fromWeb(res.body).pipe(fileStream));
}

async function searchPexels(query, orientation) {
  const url = new URL("https://api.pexels.com/videos/search");
  url.searchParams.set("query", query);
  url.searchParams.set("orientation", orientation);
  url.searchParams.set("per_page", "3");

  const res = await fetch(url, { headers: { Authorization: PEXELS_API_KEY } });
  if (!res.ok) {
    console.warn(`[PEXELS] HTTP ${res.status} for "${query}"`);
    return null;
  }
  const data = await res.json();
  for (const v of data.videos || []) {
    const files = (v.video_files || []).filter((f) => f.file_type === "video/mp4");
    const hd =
      files.find((f) => (orientation === "landscape" ? f.width >= 1280 : f.height >= 1280)) ||
      files[0];
    if (hd?.link) return hd.link;
  }
  return null;
}

async function searchWikimediaMp4(query) {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrsearch", `${query} filemime:video/mp4`);
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|mime|size");
  url.searchParams.set("format", "json");
  url.searchParams.set("gsrlimit", "3");

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "AntigravityYouTubeStudio/1.1 (local-production)" },
    });
    if (!res.ok) return null;
    const data = await res.json();
    for (const p of Object.values(data.query?.pages || {})) {
      const info = p.imageinfo?.[0];
      if (info?.url && info?.mime === "video/mp4" && (info.size || 0) < 35_000_000) {
        return info.url;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function findFlowClip(beat) {
  if (!FLOW_ACTIVE) return null;
  if (beat.visualEngine !== "GOOGLE_FLOW" && !beat.flowPrompt) return null;
  const flowDir = path.join(ROOT, "raw_assets", "google_flow");
  if (!fs.existsSync(flowDir)) return null;
  const exact = path.join(flowDir, `${beat.id}.mp4`);
  if (fs.existsSync(exact)) {
    return {
      relPath: `raw_assets/google_flow/${beat.id}.mp4`,
      source: "ai-generated",
      provider: "google-flow",
      fileName: `${beat.id}.mp4`,
      prompt: beat.flowPrompt || beat.brollQuery || "",
    };
  }
  return null;
}

function findStoryblocksClip(beat, sceneIdx) {
  if (!STORYBLOCKS_ENABLED) return null;
  const dirs = [
    { dir: path.join(ROOT, "raw_assets", "storyblocks_broll"), prefix: "raw_assets/storyblocks_broll", source: "stock", provider: "storyblocks" },
    { dir: path.join(ROOT, "public", "broll", "storyblocks"), prefix: "broll/storyblocks", source: "stock", provider: "storyblocks" },
    { dir: path.join(ROOT, "public", "broll", "ai"), prefix: "broll/ai", source: "ai-generated", provider: "storyblocks-ai" },
  ];

  const seqName = `scene_${String(sceneIdx).padStart(2, "0")}.mp4`;
  const keywords = (beat.storyblocksQuery || beat.brollQuery || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  for (const d of dirs) {
    if (!fs.existsSync(d.dir)) continue;
    const files = fs.readdirSync(d.dir).filter((f) => /\.(mp4|mov|webm|png|jpe?g)$/i.test(f));
    const seqMatch = files.find((f) => f.toLowerCase() === seqName || f.toLowerCase().startsWith(beat.id.toLowerCase()));
    if (seqMatch) {
      return {
        relPath: `${d.prefix}/${seqMatch}`,
        source: d.source,
        provider: d.provider,
        fileName: seqMatch,
        prompt: d.source === "ai-generated" ? beat.storyblocksQuery || beat.brollQuery || "" : undefined,
      };
    }
    const kwMatch = files.find((f) => keywords.some((k) => f.toLowerCase().includes(k)));
    if (kwMatch) {
      return {
        relPath: `${d.prefix}/${kwMatch}`,
        source: d.source,
        provider: d.provider,
        fileName: kwMatch,
        prompt: d.source === "ai-generated" ? beat.storyblocksQuery || beat.brollQuery || "" : undefined,
      };
    }
  }
  return null;
}

async function resolveBeatBroll(beat, orientation, sceneIdx, manifestAssets, flowFallbackBeats) {
  // 1. Google Flow (when FLOW_ENABLED=auto|true, notice not declined, & beat assigned to GOOGLE_FLOW)
  const flowHit = findFlowClip(beat);
  if (flowHit) {
    console.log(`[GOOGLE_FLOW] ${beat.id} -> ${flowHit.relPath}`);
    beat.brollFile = flowHit.relPath;
    manifestAssets.push({ beatId: beat.id, ...flowHit, date: new Date().toISOString().slice(0, 10) });
    return;
  }
  if (beat.visualEngine === "GOOGLE_FLOW" && !FLOW_ACTIVE) {
    console.log(
      `[FLOW SKIPPED] ${beat.id}: ${FLOW_CONSENT_DECLINED ? "first-run notice declined" : "FLOW_ENABLED=false"}; falling back to stock/procedural.`
    );
    flowFallbackBeats.push(beat.id);
  } else if (beat.visualEngine === "GOOGLE_FLOW" && FLOW_MODE === "true") {
    console.warn(
      `[FLOW REQUIRED] ${beat.id}: raw_assets/google_flow/${beat.id}.mp4 not found (FLOW_ENABLED=true — ask user before falling back or drop clip into raw_assets/google_flow/${beat.id}.mp4).`
    );
    flowFallbackBeats.push(beat.id);
  } else if (beat.visualEngine === "GOOGLE_FLOW" && FLOW_MODE === "auto") {
    console.warn(
      `[FLOW AUTO FALLBACK] ${beat.id}: raw_assets/google_flow/${beat.id}.mp4 not found — falling back automatically (Storyblocks > Pexels > Wikimedia > Remotion/procedural).`
    );
    flowFallbackBeats.push(beat.id);
  }

  // 2. Storyblocks (optional, only if STORYBLOCKS_ENABLED=true)
  const sbHit = findStoryblocksClip(beat, sceneIdx);
  if (sbHit) {
    console.log(`[STORYBLOCKS] ${beat.id} -> ${sbHit.relPath}`);
    beat.brollFile = sbHit.relPath;
    manifestAssets.push({ beatId: beat.id, ...sbHit, date: new Date().toISOString().slice(0, 10) });
    return;
  }

  const query = (beat.storyblocksQuery || beat.brollQuery || "").trim();
  if (!query) {
    if (beat.type !== "broll") {
      manifestAssets.push({
        beatId: beat.id,
        source: "motion-graphic",
        provider: "remotion",
        fileName: beat.type,
        date: new Date().toISOString().slice(0, 10),
      });
    }
    return;
  }

  // Preserve existing local file if already present
  if (beat.brollFile && beat.brollFile !== "procedural") {
    const existing = path.resolve(ROOT, "public", beat.brollFile);
    if (fs.existsSync(existing)) {
      manifestAssets.push({
        beatId: beat.id,
        source: "stock",
        provider: "local-cache",
        fileName: path.basename(beat.brollFile),
        date: new Date().toISOString().slice(0, 10),
      });
      return;
    }
  }

  const filename = `${slugify(query)}-${orientation}-${hashKey(`${query}:${orientation}`)}.mp4`;
  const relativePublicPath = `broll/${filename}`;
  const destPath = path.join(BROLL_DIR, filename);

  if (fs.existsSync(destPath)) {
    console.log(`[CACHE] Reusing ${relativePublicPath}`);
    beat.brollFile = relativePublicPath;
    manifestAssets.push({
      beatId: beat.id,
      source: "stock",
      provider: "cache",
      fileName: filename,
      date: new Date().toISOString().slice(0, 10),
    });
    return;
  }

  // 3. Pexels -> 4. Wikimedia -> 5. Procedural
  let videoUrl = null;
  let provider = "procedural";
  if (PEXELS_API_KEY) {
    console.log(`[PEXELS] Searching "${query}" (${orientation})...`);
    videoUrl = await searchPexels(query, orientation);
    if (videoUrl) provider = "pexels";
  } else {
    console.log(`[ZERO-KEY] PEXELS_API_KEY unset; checking Wikimedia Commons for "${query}"...`);
    videoUrl = await searchWikimediaMp4(query);
    if (videoUrl) provider = "wikimedia";
  }

  if (videoUrl) {
    try {
      await downloadFile(videoUrl, destPath);
      console.log(`[DOWNLOADED] ${relativePublicPath} (${provider})`);
      beat.brollFile = relativePublicPath;
      manifestAssets.push({
        beatId: beat.id,
        source: "stock",
        provider,
        fileName: filename,
        date: new Date().toISOString().slice(0, 10),
      });
      return;
    } catch (err) {
      console.warn(`[WARN] Download failed for "${query}": ${err.message}`);
    }
  }

  console.log(`[PROCEDURAL] Using animated dark-grid motion background for "${query}"`);
  beat.brollFile = "procedural";
  manifestAssets.push({
    beatId: beat.id,
    source: "motion-graphic",
    provider: "procedural",
    fileName: "dark-graph-paper",
    date: new Date().toISOString().slice(0, 10),
  });
}

async function main() {
  const args = process.argv.slice(2);
  const specIdx = args.indexOf("--spec");
  const manifestIdx = args.indexOf("--manifest");
  const specPath = path.resolve(ROOT, specIdx >= 0 ? args[specIdx + 1] : "episode/spec.json");
  const manifestPath = path.resolve(
    ROOT,
    manifestIdx >= 0 ? args[manifestIdx + 1] : "episode/assets_manifest.json"
  );
  const updateSpec = args.includes("--update-spec");

  if (!fs.existsSync(specPath)) {
    console.error(`[ERROR] Spec file not found: ${specPath}`);
    process.exit(1);
  }

  const spec = JSON.parse(fs.readFileSync(specPath, "utf-8"));
  fs.mkdirSync(BROLL_DIR, { recursive: true });

  console.log(
    `[PROVIDERS] FLOW_ENABLED=${FLOW_MODE}${FLOW_CONSENT_DECLINED ? " (first-run notice declined)" : ""} | STORYBLOCKS_ENABLED=${STORYBLOCKS_ENABLED} | PEXELS=${Boolean(PEXELS_API_KEY)}`
  );

  const manifestAssets = [];
  const flowFallbackBeats = [];
  let sceneIdx = 1;
  for (const beat of spec.longForm?.beats || []) {
    await resolveBeatBroll(beat, "landscape", sceneIdx++, manifestAssets, flowFallbackBeats);
  }
  for (const short of spec.shorts || []) {
    for (const beat of short.beats || []) {
      await resolveBeatBroll(beat, "portrait", sceneIdx++, manifestAssets, flowFallbackBeats);
    }
  }

  const aiAssets = manifestAssets.filter((a) => a.source === "ai-generated");
  const manifest = {
    updatedAt: new Date().toISOString(),
    flowMode: FLOW_MODE,
    flowEnabled: FLOW_ACTIVE,
    flowFallbackBeats,
    storyblocksEnabled: STORYBLOCKS_ENABLED,
    requiresSyntheticDisclosure: aiAssets.length > 0,
    summary: {
      total: manifestAssets.length,
      aiGenerated: aiAssets.length,
      stock: manifestAssets.filter((a) => a.source === "stock").length,
      motionGraphic: manifestAssets.filter((a) => a.source === "motion-graphic").length,
    },
    assets: manifestAssets,
  };
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");
  console.log(`[MANIFEST] Saved ${manifestAssets.length} asset record(s) -> ${path.relative(ROOT, manifestPath)}`);

  if (flowFallbackBeats.length > 0) {
    console.log(
      `[STAGE 3 FLOW FALLBACK] Affected beat(s): ${flowFallbackBeats.join(", ")}. Manual option: generate clip(s) in Google Flow and drop into raw_assets/google_flow/<beatId>.mp4.`
    );
  }

  if (aiAssets.length > 0) {
    console.log(
      `[DISCLOSURE REMINDER] ${aiAssets.length} AI-generated clip(s) used. Check YouTube's "Altered or synthetic content" disclosure when uploading.`
    );
  }

  if (updateSpec) {
    fs.writeFileSync(specPath, JSON.stringify(spec, null, 2), "utf-8");
    console.log(`[UPDATED] Saved resolved brollFile paths to ${specPath}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
