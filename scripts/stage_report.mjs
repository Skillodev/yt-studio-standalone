#!/usr/bin/env node
// Appends a stage report to episode/stage_reports.md and enforces the research gate.
// Usage:
//   node scripts/stage_report.mjs --stage 2 --status done --adopts A3,A4,A5,A10 --outputs "episode/spec.json" --notes "..." [--skip A5:reason]
//   node scripts/stage_report.mjs --summary
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

const args = process.argv.slice(2);
const opt = (n, d = "") => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const NAMES = { 1: "Research", 2: "Script & Beats", 3: "Voice, Sync & B-roll", 4: "Render", 5: "SEO Metadata Pack", 6: "Delivery", 7: "Post-publish Learnings" };
const gatePath = opt("gate", "episode/research_gate.json");
const logPath = opt("log", "episode/stage_reports.md");
const gateDisabled = String(process.env.RESEARCH_GATE || "on").trim().toLowerCase() === "off";

const gate = fs.existsSync(gatePath) ? JSON.parse(fs.readFileSync(gatePath, "utf8")) : null;

if (args.includes("--summary")) {
  if (!gate?.passed) { console.error("No passed research gate."); process.exit(1); }
  const log = fs.existsSync(logPath) ? fs.readFileSync(logPath, "utf8") : "";
  const rows = gate.adoptions.map((a) => {
    const applied = new RegExp(`applied[^\\n]*\\b${a.id}\\b`, "i").test(log);
    const skipped = new RegExp(`skipped[^\\n]*\\b${a.id}\\b`, "i").test(log);
    return `${a.id}  ${a.element.padEnd(18)} ${applied ? "APPLIED" : skipped ? "SKIPPED (see log)" : "NOT APPLIED"}`;
  });
  console.log("Adoption coverage:\n" + rows.join("\n"));
  process.exit(rows.some((r) => r.endsWith("NOT APPLIED")) ? 2 : 0);
}

const stage = Number(opt("stage"));
if (!NAMES[stage]) { console.error("--stage must be 1-7"); process.exit(1); }
const step = opt("step"); // optional sub-step label, e.g. notebooklm, tts, broll, sync, long-render, shorts, thumbnails
const status = opt("status", "done");
const adopts = opt("adopts").split(",").map((s) => s.trim()).filter(Boolean);
const skips = args.flatMap((a, i) => (a === "--skip" ? [args[i + 1]] : []));
const skippedIds = skips.map((s) => s.split(":")[0]);

if (!gateDisabled && ((stage >= 2 && stage <= 6) || stage === 7)) {
  if (!gate?.passed) { console.error("BLOCKED: research gate has not passed. Run validate_research.mjs (or set RESEARCH_GATE=off in .env for legacy mode)."); process.exit(1); }
  if (!gate.approved) { console.error("BLOCKED: research is not approved by the user yet."); process.exit(1); }
  const planned = stage === 7 ? [] : gate.adoptions.filter((a) => a.stages.includes(stage)).map((a) => a.id);
  const unknown = adopts.filter((id) => !gate.adoptions.some((a) => a.id === id));
  if (unknown.length) { console.error(`Unknown adoption IDs: ${unknown.join(", ")}`); process.exit(1); }
  const missing = planned.filter((id) => !adopts.includes(id) && !skippedIds.includes(id));
  if (status === "done" && !step && missing.length) {
    console.error(`BLOCKED: stage ${stage} must apply or explicitly skip: ${missing.join(", ")} (use --adopts or --skip ID:reason).`);
    process.exit(1);
  }
}

const now = new Date().toISOString();
const entry = [
  `## Stage ${stage}: ${NAMES[stage]}${step ? " / " + step : ""} (${status}) - ${now}`,
  `- Applied: ${adopts.length ? adopts.join(", ") : "none"}`,
  skips.length ? `- Skipped: ${skips.join("; ")}` : null,
  opt("outputs") ? `- Outputs: ${opt("outputs")}` : null,
  opt("notes") ? `- Notes: ${opt("notes")}` : null,
  "",
].filter((l) => l !== null).join("\n");
fs.mkdirSync(path.dirname(logPath), { recursive: true });
fs.appendFileSync(logPath, entry + "\n");
console.log(entry);
