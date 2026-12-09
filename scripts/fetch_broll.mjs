#!/usr/bin/env node
/**
 * Keyword-matched B-Roll fetcher with Pexels API + Zero-API-Key fallback.
 *
 * Strategy:
 * 1. If PEXELS_API_KEY is set in .env, fetch HD MP4 clips from Pexels API.
 * 2. If PEXELS_API_KEY is blank (or returns no match), attempt Wikimedia Commons public video search
 *    (CC0 / CC-BY MP4s), or gracefully assign "procedural" so Remotion's BRollLayer renders a
 *    crisp animated dark-slate grid & telemetry motion background with zero failures.
 *
 * Usage:
 *   node scripts/fetch_broll.mjs --spec episode/spec.json [--update-spec]
 */

import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { finished } from "node:stream/promises";
import dotenv from "dotenv";

dotenv.config();

const PEXELS_API_KEY = (process.env.PEXELS_API_KEY || "").trim();
const BROLL_DIR = path.resolve(process.cwd(), "public", "broll");

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

async function downloadFile(url, destPath) {
  const res = await fetch(url, {
    headers: { "User-Agent": "AntigravityYouTubeStudio/1.0 (local-production)" },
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

  const res = await fetch(url, {
    headers: { Authorization: PEXELS_API_KEY },
  });
  if (!res.ok) {
    console.warn(`[PEXELS] HTTP ${res.status} for "${query}"`);
    return null;
  }
  const data = await res.json();
  const videos = data.videos || [];
  for (const v of videos) {
    const files = (v.video_files || []).filter((f) => f.file_type === "video/mp4");
    const hd =
      files.find((f) => (orientation === "landscape" ? f.width >= 1280 : f.height >= 1280)) ||
      files[0];
    if (hd?.link) {
      return hd.link;
    }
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
      headers: { "User-Agent": "AntigravityYouTubeStudio/1.0 (local-production)" },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const pages = Object.values(data.query?.pages || {});
    for (const p of pages) {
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

async function resolveBeatBroll(beat, orientation) {
  const query = beat.brollQuery?.trim();
  if (!query) return;

  // If user already supplied a local file that exists, keep it
  if (beat.brollFile && beat.brollFile !== "procedural") {
    const existing = path.resolve(process.cwd(), "public", beat.brollFile);
    if (fs.existsSync(existing)) {
      return;
    }
  }

  const filename = `${slugify(query)}-${orientation}.mp4`;
  const relativePublicPath = `broll/${filename}`;
  const destPath = path.join(BROLL_DIR, filename);

  if (fs.existsSync(destPath)) {
    console.log(`[CACHE] Reusing ${relativePublicPath}`);
    beat.brollFile = relativePublicPath;
    return;
  }

  let videoUrl = null;
  if (PEXELS_API_KEY) {
    console.log(`[PEXELS] Searching "${query}" (${orientation})...`);
    videoUrl = await searchPexels(query, orientation);
  } else {
    console.log(`[ZERO-KEY] PEXELS_API_KEY unset; checking Wikimedia Commons for "${query}"...`);
    videoUrl = await searchWikimediaMp4(query);
  }

  if (videoUrl) {
    try {
      await downloadFile(videoUrl, destPath);
      console.log(`[DOWNLOADED] ${relativePublicPath}`);
      beat.brollFile = relativePublicPath;
      return;
    } catch (err) {
      console.warn(`[WARN] Download failed for "${query}": ${err.message}`);
    }
  }

  console.log(`[PROCEDURAL] Using animated dark-grid motion background for "${query}"`);
  beat.brollFile = "procedural";
}

async function main() {
  const args = process.argv.slice(2);
  const specIdx = args.indexOf("--spec");
  const specPath = path.resolve(process.cwd(), specIdx >= 0 ? args[specIdx + 1] : "episode/spec.json");
  const updateSpec = args.includes("--update-spec");

  if (!fs.existsSync(specPath)) {
    console.error(`[ERROR] Spec file not found: ${specPath}`);
    process.exit(1);
  }

  const spec = JSON.parse(fs.readFileSync(specPath, "utf-8"));
  fs.mkdirSync(BROLL_DIR, { recursive: true });

  for (const beat of spec.longForm?.beats || []) {
    await resolveBeatBroll(beat, "landscape");
  }
  for (const short of spec.shorts || []) {
    for (const beat of short.beats || []) {
      await resolveBeatBroll(beat, "portrait");
    }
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
