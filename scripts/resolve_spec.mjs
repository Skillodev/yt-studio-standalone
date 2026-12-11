#!/usr/bin/env node
/**
 * Shared episode spec resolver (`scripts/resolve_spec.mjs`).
 *
 * Uses `episode/spec.json` (or the caller-supplied `--spec` path) when present,
 * and falls back cleanly to `episode/spec.example.json` if `episode/spec.json`
 * has not been created yet so fresh clones never crash with cryptic errors.
 */

import fs from "node:fs";
import path from "node:path";

export function resolveSpecPath(requestedRelOrAbs = "episode/spec.json", root = process.cwd()) {
  const requestedAbs = path.resolve(root, requestedRelOrAbs);
  if (fs.existsSync(requestedAbs)) {
    return { specPath: requestedAbs, usedFallback: false };
  }

  const defaultSpecAbs = path.resolve(root, "episode", "spec.json");
  const exampleSpecAbs = path.resolve(root, "episode", "spec.example.json");
  if (requestedAbs === defaultSpecAbs && fs.existsSync(exampleSpecAbs)) {
    console.warn(
      "[FALLBACK] episode/spec.json not found — using episode/spec.example.json. Next step: run `npm run setup` to create your working episode/spec.json."
    );
    return { specPath: exampleSpecAbs, usedFallback: true };
  }

  console.error(`[ERROR] Episode spec file not found: ${requestedRelOrAbs}`);
  console.error("Next step: Run `npm run setup` (or copy episode/spec.example.json to episode/spec.json).");
  process.exit(1);
}
