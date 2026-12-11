#!/usr/bin/env node
// Research gate: validates episode/research_benchmark.md and writes episode/research_gate.json.
// Usage:
//   node scripts/validate_research.mjs [--file episode/research_benchmark.md] [--min 10]
//   node scripts/validate_research.mjs --approve     (only after the user approves the research)
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const file = opt("file", "episode/research_benchmark.md");
const gatePath = path.join(path.dirname(file), "research_gate.json");
const min = Number(opt("min", "10"));

const REQUIRED_CHANNEL_COLS = ["rank", "channel", "url", "subscribers", "total views", "top video views", "outlier ratio", "why it outperformed", "source"];
const REQUIRED_ELEMENTS = ["title", "thumbnail", "hook", "script structure", "pacing", "chapters", "description", "tags", "pinned comment", "shorts", "upload timing", "region targeting", "cta"];

function fail(msgs) {
  const gate = { passed: false, approved: false, errors: msgs, checkedAt: new Date().toISOString() };
  try { fs.writeFileSync(gatePath, JSON.stringify(gate, null, 2)); } catch {}
  console.error("RESEARCH GATE: FAILED\n- " + msgs.join("\n- "));
  process.exit(1);
}

if (args.includes("--approve")) {
  if (!fs.existsSync(gatePath)) fail(["Run the validator first; no gate file found."]);
  const g = JSON.parse(fs.readFileSync(gatePath, "utf8"));
  if (!g.passed) fail(["Gate has not passed; fix the research before approving."]);
  g.approved = true; g.approvedAt = new Date().toISOString();
  fs.writeFileSync(gatePath, JSON.stringify(g, null, 2));
  console.log("RESEARCH GATE: APPROVED. Stages 2-6 may now run.");
  process.exit(0);
}

if (!fs.existsSync(file)) fail([`${file} not found. Stage 1 must produce it.`]);
const md = fs.readFileSync(file, "utf8");

function section(title) {
  const re = new RegExp(`^##\\s+${title}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|$(?![\\s\\S]))`, "im");
  const m = md.match(re);
  return m ? m[1] : null;
}
function table(text) {
  const lines = text.split("\n").filter((l) => l.trim().startsWith("|"));
  if (lines.length < 3) return null;
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const header = cells(lines[0]).map((h) => h.toLowerCase());
  const rows = lines.slice(2).map(cells).filter((r) => r.some((c) => c));
  return { header, rows };
}
function parseCount(s) {
  const m = String(s).replace(/,/g, "").match(/([\d.]+)\s*([kmb])?/i);
  if (!m) return NaN;
  const mult = { k: 1e3, m: 1e6, b: 1e9 }[(m[2] || "").toLowerCase()] || 1;
  return parseFloat(m[1]) * mult;
}
const empty = (v) => !v || /^(tbd|todo|\?|-)$/i.test(v.trim());

const errors = [];
const warnings = [];

// --- Top outlier channels
const chSec = section("Top 10 Outlier Channels");
if (!chSec) fail(["Missing section '## Top 10 Outlier Channels'."]);
const ch = table(chSec);
if (!ch) fail(["Outlier channel table not found."]);
for (const c of REQUIRED_CHANNEL_COLS) if (!ch.header.includes(c)) errors.push(`Channel table is missing column '${c}'.`);
const idx = (n) => ch.header.indexOf(n);
if (ch.rows.length < min) {
  const note = /coverage note:\s*\S+/i.test(chSec) && !/coverage note:\s*<why/i.test(chSec);
  if (!note) errors.push(`Only ${ch.rows.length} channels; need ${min}, or add a 'Coverage note:' explaining why.`);
  else warnings.push(`Only ${ch.rows.length} channels (coverage note present).`);
}
ch.rows.forEach((r, i) => {
  const rank = r[idx("rank")] || String(i + 1);
  for (const c of REQUIRED_CHANNEL_COLS) {
    const v = r[idx(c)];
    if (idx(c) >= 0 && empty(v)) errors.push(`Row ${rank}: '${c}' is empty (write n/a (reason) if truly unavailable).`);
  }
  const subs = parseCount(r[idx("subscribers")]);
  const top = parseCount(r[idx("top video views")]);
  const ratio = parseFloat(String(r[idx("outlier ratio")]).replace(/[^\d.]/g, ""));
  if (!/n\/a/i.test(r[idx("subscribers")] || "") && isNaN(subs)) errors.push(`Row ${rank}: subscribers is not a number.`);
  if (!/n\/a/i.test(r[idx("top video views")] || "") && isNaN(top)) errors.push(`Row ${rank}: top video views is not a number.`);
  if (!isNaN(subs) && !isNaN(top) && !isNaN(ratio) && subs > 0) {
    const calc = top / subs;
    if (Math.abs(calc - ratio) / Math.max(calc, 0.01) > 0.15) warnings.push(`Row ${rank}: outlier ratio ${ratio} differs from computed ${calc.toFixed(1)}.`);
  }
  const rpmCol = ch.header.findIndex((h) => h.includes("rpm"));
  if (rpmCol >= 0 && r[rpmCol] && !/est\.|estimate|n\/a/i.test(r[rpmCol])) errors.push(`Row ${rank}: RPM/monetization must be labeled 'est.' (it is never measured for other channels).`);
  if (!/^https?:\/\//i.test(r[idx("url")] || "")) errors.push(`Row ${rank}: url must start with http(s)://.`);
});

// --- Adoption plan
const adSec = section("Adoption Plan");
if (!adSec) errors.push("Missing section '## Adoption Plan'.");
let adoptions = [];
if (adSec) {
  const ad = table(adSec);
  if (!ad) errors.push("Adoption plan table not found.");
  else {
    const col = (n) => ad.header.indexOf(n);
    for (const n of ["id", "element", "adopt", "inspired by", "used in stage", "original twist"]) if (col(n) < 0) errors.push(`Adoption table missing column '${n}'.`);
    const elements = ad.rows.map((r) => (r[col("element")] || "").toLowerCase());
    for (const e of REQUIRED_ELEMENTS) if (!elements.some((x) => x.includes(e))) errors.push(`Adoption plan is missing element '${e}'.`);
    ad.rows.forEach((r) => {
      const id = r[col("id")];
      if (empty(r[col("adopt")])) errors.push(`${id}: 'Adopt' is empty.`);
      if (empty(r[col("original twist")])) errors.push(`${id}: 'Original Twist' is empty (we adapt, we never clone).`);
      const insp = (r[col("inspired by")] || "").match(/\d+/g) || [];
      if (!insp.length || insp.some((n) => Number(n) < 1 || Number(n) > Math.max(ch.rows.length, 1))) errors.push(`${id}: 'Inspired By' must cite valid rank numbers from the table.`);
      const stages = ((r[col("used in stage")] || "").match(/\d/g) || []).map(Number);
      if (!stages.length || stages.some((s) => s < 2 || s > 6)) errors.push(`${id}: 'Used In Stage' must be 2-6.`);
      adoptions.push({ id, element: r[col("element")], adopt: r[col("adopt")], inspiredBy: insp.map(Number), stages });
    });
  }
}

if (errors.length) fail(errors);
const gate = { passed: true, approved: false, channelCount: ch.rows.length, adoptions, warnings, checkedAt: new Date().toISOString() };
fs.writeFileSync(gatePath, JSON.stringify(gate, null, 2));
console.log(`RESEARCH GATE: PASSED (${ch.rows.length} channels, ${adoptions.length} adoptions).`);
warnings.forEach((w) => console.log("  warning: " + w));
console.log("Next: show the user the Top 10 table and Adoption Plan, then STOP until they approve.\nAfter approval run: node scripts/validate_research.mjs --approve");
