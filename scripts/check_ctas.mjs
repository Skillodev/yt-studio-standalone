#!/usr/bin/env node
// Checks CTA placement in episode/spec.json against the channel theme rules.
// Usage: node scripts/check_ctas.mjs [--spec episode/spec.json] [--theme channels/channel-1-default/theme.json]
import fs from "node:fs";
import { resolveSpecPath } from "./resolve_spec.mjs";
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const { specPath } = resolveSpecPath(opt("spec", "episode/spec.json"));
const themePath = opt("theme", "channels/channel-1-default/theme.json");
const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));
const theme = fs.existsSync(themePath) ? JSON.parse(fs.readFileSync(themePath, "utf8")) : {};
const cfg = theme.ctas;
if (!cfg || cfg.enabled === false) { console.log("CTAs disabled or not configured: skipping."); process.exit(0); }
const rules = { noCtaBeforeSec: 45, midWindowPercent: [40, 60], maxCtasPerLongForm: 2, endReserveSec: 20, ...(cfg.rules || {}) };
const lf = spec.longForm || {};
const total = lf.durationInSeconds || spec.meta?.durationInSeconds;
const beats = lf.beats || [];
const ctas = beats.filter((b) => b.type === "cta");
const errors = [], notes = [];
if (!total) errors.push("longForm.durationInSeconds missing (run the TTS stage first).");
else {
  const mid = ctas.filter((b) => b.variant === "mid");
  const end = ctas.filter((b) => b.variant === "end");
  if (ctas.length > rules.maxCtasPerLongForm + 0) errors.push(`${ctas.length} CTAs; max is ${rules.maxCtasPerLongForm}.`);
  ctas.forEach((b) => { if (b.startSec < rules.noCtaBeforeSec && b.variant === "mid") errors.push(`Mid CTA at ${b.startSec}s is before the ${rules.noCtaBeforeSec}s no-CTA window.`); });
  if (!mid.length) errors.push("No mid-video CTA beat (type 'cta', variant 'mid').");
  mid.forEach((b) => { const pct = (b.startSec / total) * 100; if (pct < rules.midWindowPercent[0] || pct > rules.midWindowPercent[1]) errors.push(`Mid CTA at ${pct.toFixed(0)}% is outside ${rules.midWindowPercent.join("-")}%.`); });
  if (!end.length) errors.push("No end CTA beat (type 'cta', variant 'end').");
  end.forEach((b) => { if (total - b.startSec < rules.endReserveSec - 1) errors.push(`End CTA starts ${ (total - b.startSec).toFixed(0)}s before the end; reserve at least ${rules.endReserveSec}s for end-screen tiles.`); });
  if (!cfg.metadata?.pinnedComment) notes.push("No pinned comment CTA in theme.ctas.metadata.");
  if (!cfg.metadata?.descriptionLine) notes.push("No description CTA line in theme.ctas.metadata.");
}
for (const [i, s] of (spec.shorts || []).entries()) {
  if (cfg.shorts?.bridge && !(s.beats || []).some((b) => b.type === "cta" || b.variant === "bridge")) errors.push(`Short ${i + 1} has no bridge CTA beat.`);
}
if (errors.length) { console.error("CTA CHECK: FAILED\n- " + errors.join("\n- ")); process.exit(1); }
console.log(`CTA CHECK: PASSED (${ctas.length} long-form CTAs).`); notes.forEach((n) => console.log("  note: " + n));
