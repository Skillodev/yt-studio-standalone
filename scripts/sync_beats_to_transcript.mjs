#!/usr/bin/env node
/**
 * Snaps every visual beat's startSec/endSec (and chapter startSec) in episode/spec.json
 * to exact faster-whisper word-level timestamps using each beat's `anchorPhrase`,
 * leading visual reveals by 0.15s ahead of the spoken punchline (herk-edit-kit pacing rule).
 */

import fs from "node:fs";
import path from "node:path";
import { resolveSpecPath } from "./resolve_spec.mjs";

const ROOT = process.cwd();
const specArg = process.argv.indexOf("--spec");
const { specPath } = resolveSpecPath(specArg >= 0 ? process.argv[specArg + 1] : "episode/spec.json", ROOT);
const spec = JSON.parse(fs.readFileSync(specPath, "utf-8"));

function normalize(w) {
  return w.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findPhraseStart(words, phrase, searchFromIdx = 0) {
  if (!phrase || !words.length) return null;
  const targetTokens = phrase
    .split(/\s+/)
    .map(normalize)
    .filter(Boolean);
  if (!targetTokens.length) return null;

  const normWords = words.map((w) => normalize(w.word));

  // Exact contiguous token match first
  for (let i = searchFromIdx; i <= normWords.length - targetTokens.length; i++) {
    let ok = true;
    for (let j = 0; j < targetTokens.length; j++) {
      if (normWords[i + j] !== targetTokens[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return { idx: i, start: words[i].start };
    }
  }

  // Fallback: match first 2 tokens
  const shortTokens = targetTokens.slice(0, Math.min(2, targetTokens.length));
  for (let i = searchFromIdx; i <= normWords.length - shortTokens.length; i++) {
    let ok = true;
    for (let j = 0; j < shortTokens.length; j++) {
      if (normWords[i + j] !== shortTokens[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return { idx: i, start: words[i].start };
    }
  }
  return null;
}

function syncTrack(track) {
  const tsPath = path.join(ROOT, "public", track.timestampsFile);
  if (!fs.existsSync(tsPath)) {
    console.warn(`[SKIP] Timestamps missing for ${track.id}: ${tsPath}`);
    return;
  }
  const ts = JSON.parse(fs.readFileSync(tsPath, "utf-8"));
  const words = ts.words || [];
  const totalDur = ts.durationInSeconds || track.durationInSeconds;
  track.durationInSeconds = totalDur;

  let cursorIdx = 0;
  const beats = track.beats || [];
  for (let i = 0; i < beats.length; i++) {
    const beat = beats[i];
    if (i === 0) {
      beat.startSec = 0;
      continue;
    }
    const found = findPhraseStart(words, beat.anchorPhrase, cursorIdx);
    if (found) {
      // Lead visual by 0.15s ahead of spoken anchor phrase
      beat.startSec = Number(Math.max(0.2, found.start - 0.15).toFixed(2));
      cursorIdx = found.idx + 1;
      console.log(`  [${track.id}] ${beat.id} -> ${beat.startSec}s ("${beat.anchorPhrase}")`);
    } else {
      console.warn(`  [WARN] [${track.id}] ${beat.id} anchor not found: "${beat.anchorPhrase}"`);
    }
  }

  // Close gaps: each beat ends cleanly where the next beat starts, final beat spans full duration
  for (let i = 0; i < beats.length; i++) {
    const nextStart = i + 1 < beats.length ? beats[i + 1].startSec : Number(totalDur.toFixed(2));
    beats[i].endSec = Math.max(beats[i].startSec + 0.5, nextStart);
  }

  // Sync long-form chapters to their Act's first beat
  if (track.chapters && track.chapters.length === 5) {
    const actFirstIds = ["act1-b1", "act2-b1", "act3-b1", "act4-clip1", "act5-b1"];
    actFirstIds.forEach((beatId, chIdx) => {
      const b = beats.find((x) => x.id === beatId);
      if (b) {
        track.chapters[chIdx].startSec = Math.floor(b.startSec);
      }
    });
  }
}

syncTrack(spec.longForm);
for (const s of spec.shorts) {
  syncTrack(s);
}

fs.writeFileSync(specPath, JSON.stringify(spec, null, 2), "utf-8");
console.log(`\n[SYNC COMPLETE] Updated ${specPath} with exact Whisper beat & chapter timestamps.`);
