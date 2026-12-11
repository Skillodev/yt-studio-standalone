#!/usr/bin/env node
// Stage 7: validates episode/learnings.md and (with --append) copies a summary into channels/<id>/learnings.md.
// Usage: node scripts/check_learnings.mjs [--file episode/learnings.md] [--append channels/channel-1-default/learnings.md]
import fs from "node:fs";
import path from "node:path";
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const file = opt("file", "episode/learnings.md");
const gatePath = path.join(path.dirname(file), "research_gate.json");
if (!fs.existsSync(file)) { console.error(`${file} not found.`); process.exit(1); }
const md = fs.readFileSync(file, "utf8");
const errors = [];
for (const h of ["Measured results", "Retention notes", "Adoption verdicts", "Do next episode"]) if (!new RegExp(`^##\\s+${h}`, "im").test(md)) errors.push(`Missing section '${h}'.`);
if (!/Data source:\s*\S+/i.test(md)) errors.push("Say whether the data is measured (YouTube Analytics) or estimated (vidIQ).");
const verdictRows = [...md.matchAll(/^\|\s*(A\d+)\s*\|[^|]*\|\s*([^|]*)\|\s*([^|]*)\|/gim)];
const gate = fs.existsSync(gatePath) ? JSON.parse(fs.readFileSync(gatePath, "utf8")) : null;
const ids = gate?.adoptions?.map((a) => a.id) || verdictRows.map((r) => r[1]);
for (const id of ids) {
  const r = verdictRows.find((x) => x[1] === id);
  if (!r) errors.push(`No verdict row for ${id}.`);
  else if (!/^(worked|neutral|failed|unclear)$/i.test(r[2].trim())) errors.push(`${id}: verdict must be worked, neutral, failed or unclear.`);
  else if (!r[3].trim()) errors.push(`${id}: evidence is empty (write 'unclear' with a reason if there is none).`);
}
if (errors.length) { console.error("LEARNINGS CHECK: FAILED\n- " + errors.join("\n- ")); process.exit(1); }
console.log("LEARNINGS CHECK: PASSED");
const dest = opt("append");
if (dest) {
  const title = (md.match(/^#\s+(.+)$/m) || [, "episode"])[1];
  const summary = verdictRows.map((r) => `- ${r[1]}: ${r[2].trim()} (${r[3].trim()})`).join("\n");
  const next = (md.match(/^##\s+Do next episode\s*\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/im) || [, ""])[1].trim();
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.appendFileSync(dest, `\n## ${title}\n${summary}\n\nNext:\n${next}\n`);
  console.log(`Appended summary to ${dest}. Stage 1 of the next episode must read it.`);
}
