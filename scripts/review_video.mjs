#!/usr/bin/env node
// Video reviewer: measures a rendered video, scores it 1-10 by category, and writes a report with timestamps and fixes.
// Usage:
//   node scripts/review_video.mjs --video out/longform.mp4 [--spec episode/spec.json] [--judgement episode/review_judgement.json]
//        [--config review.config.json] [--out episode/review] [--short]
// Needs ffmpeg + ffprobe on PATH. Objective checks always run; subjective categories need a judgement file written after
// the reviewer has LOOKED at the contact sheets (see SKILL.md). Without it the score is marked PARTIAL.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const video = opt("video");
if (!video || !fs.existsSync(video)) { console.error("Usage: review_video.mjs --video <file.mp4> [--spec ...] [--judgement ...]"); process.exit(1); }
const outDir = opt("out", "episode/review");
const isShort = args.includes("--short");
fs.mkdirSync(outDir, { recursive: true });

const defaults = JSON.parse(fs.readFileSync(new URL("../templates/review.config.json", import.meta.url), "utf8"));
const cfgPath = opt("config", "review.config.json");
const user = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, "utf8")) : {};
const cfg = { ...defaults, ...user, targets: { ...defaults.targets, ...(user.targets || {}) }, weights: { ...defaults.weights, ...(user.weights || {}) } };
const T = cfg.targets;
if (isShort) { T.minHeight = 1920; T.cutsPerMinute = [15, 45]; T.minCutsFirst30s = 5; }

const run = (cmd, a) => spawnSync(cmd, a, { encoding: "utf8", maxBuffer: 1 << 28 });
const ff = (a) => run("ffmpeg", ["-hide_banner", "-nostats", ...a]);
const clamp = (x, lo = 0, hi = 10) => Math.max(lo, Math.min(hi, x));
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// ---------- probe
const probe = JSON.parse(run("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", video]).stdout || "{}");
const vs = (probe.streams || []).find((s) => s.codec_type === "video");
const as = (probe.streams || []).find((s) => s.codec_type === "audio");
if (!vs) { console.error("No video stream found."); process.exit(1); }
const dur = parseFloat(probe.format?.duration || vs.duration || 0);
const [fn, fd] = (vs.r_frame_rate || "30/1").split("/").map(Number);
const fps = fn / (fd || 1);
const kbps = (parseFloat(probe.format?.bit_rate || 0) / 1000) || 0;

// ---------- analyses (downscaled for speed)
// One pass: per-frame luma difference (YDIF) at 10 fps. Drives static holds, cuts and motion energy.
// Calibrated on a dark-UI screen recording: scene-detect thresholds are too coarse there, YDIF is not.
const ydOut = run("ffmpeg", ["-hide_banner", "-nostats", "-i", video, "-vf", "fps=10,scale=320:-2,signalstats,metadata=print:key=lavfi.signalstats.YDIF:file=-", "-an", "-f", "null", "-"]).stdout;
const ydif = [...ydOut.matchAll(/signalstats\.YDIF=([\d.]+)/g)].map((m) => parseFloat(m[1])).slice(1); // drop the first sample (no previous frame)
const STATIC_YD = T.staticYdif ?? 0.03, CUT_YD = T.cutYdif ?? 8;
const freezes = [];
{ let st = null; ydif.forEach((v, i) => { const t = (i + 1) / 10; if (v < STATIC_YD) { if (st === null) st = t; } else if (st !== null) { if (t - st >= 1.2) freezes.push({ start: st, dur: t - st }); st = null; } }); if (st !== null && ydif.length / 10 - st >= 1.2) freezes.push({ start: st, dur: ydif.length / 10 - st }); }
const staticTotal = freezes.reduce((s, f) => s + f.dur, 0);
const longestFreeze = freezes.reduce((m, f) => (f.dur > m.dur ? f : m), { start: 0, dur: 0 });
const cuts = []; { let last = -9; ydif.forEach((v, i) => { const t = (i + 1) / 10; if (v > CUT_YD && t - last > 1) { cuts.push(t); last = t; } }); }
const cutsPerMin = dur ? cuts.length / (dur / 60) : 0;
const cutsFirst30 = cuts.filter((t) => t <= 30).length;
const energies = ydif;
const avgEnergy = energies.length ? energies.reduce((a, b) => a + b, 0) / energies.length : 0;
const lowEnergyShare = energies.length ? energies.filter((e) => e < 0.05).length / energies.length : 1;

const loud = (() => {
  const e = ff(["-i", video, "-vn", "-af", "loudnorm=I=-14:TP=-2:LRA=11:print_format=json", "-f", "null", "-"]).stderr;
  const m = e.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!m) return null;
  try { const j = JSON.parse(m[0]); const r = { lufs: parseFloat(j.input_i), tp: parseFloat(j.input_tp), lra: parseFloat(j.input_lra) };
    // Peak of the DECODED file: AAC encoding can overshoot a clean mix (seen +4 dB on a -2 dB mix).
    const pk = ff(["-i", video, "-vn", "-af", "astats=metadata=0", "-f", "null", "-"]).stderr.match(/Peak level dB:\s*(-?[\d.]+)/g);
    if (pk) { const mx = Math.max(...pk.map((x) => parseFloat(x.split(":")[1]))); if (mx > r.tp) r.tp = mx; }
    return r; } catch { return null; }
})();
const silOut = as ? ff(["-i", video, "-vn", "-af", "silencedetect=n=-38dB:d=1.5", "-f", "null", "-"]).stderr : "";
const silences = [];
{ let st = null; for (const l of silOut.split("\n")) { const a = l.match(/silence_start:\s*([\d.]+)/); const b = l.match(/silence_duration:\s*([\d.]+)/); if (a) st = parseFloat(a[1]); if (b && st !== null) { silences.push({ start: st, dur: parseFloat(b[1]) }); st = null; } } }
const blackOut = ff(["-i", video, "-vf", "scale=320:-2,blackdetect=d=0.3:pic_th=0.98", "-an", "-f", "null", "-"]).stderr;
const blacks = [...blackOut.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)].map((m) => ({ start: +m[1], end: +m[2], dur: +m[3] }))
  .filter((b) => b.start > 0.5 && b.end < dur - 0.5); // ignore deliberate fade in/out at the edges

// ---------- contact sheets for the human/agent look
const sheet = (name, extra, fpsExpr) => ff(["-y", ...extra, "-i", video, "-vf", `fps=${fpsExpr},scale=384:-2,tile=4x3`, "-frames:v", "1", "-q:v", "3", path.join(outDir, name)]);
sheet("contact_hook.jpg", ["-t", "30"], "0.4");
sheet("contact_full.jpg", [], `12/${Math.max(dur, 1).toFixed(2)}`);

// ---------- scoring
const issues = []; // {sev:'blocker'|'major'|'minor', cat, at, text, fix}
const add = (sev, cat, text, fix, at) => issues.push({ sev, cat, text, fix, at });
const cat = {};

// technical
{ let s = 10; const wh = vs.height;
  if (wh < T.minHeight) { s -= 3; add("major", "technical", `Resolution is ${vs.width}x${wh}.`, `Render at least ${T.minHeight}p.`); }
  if (fps < T.minFps) { s -= 2; add("major", "technical", `Frame rate is ${fps.toFixed(1)} fps.`, "Render at 30 fps."); }
  if (!as) { s -= 4; add("blocker", "technical", "No audio track.", "Re-mux the voiceover."); }
  if (kbps && kbps < T.minVideoKbps * (isShort ? 0.7 : 1)) { s -= 1.5; add("minor", "technical", `Video bitrate is low (${Math.round(kbps)} kbps).`, "Lower CRF (try 17-18) so motion stays clean."); }
  cat.technical = { score: clamp(s), basis: "objective" }; }

// audio
if (loud) { let s = 10; const d = Math.abs(loud.lufs - T.lufs);
  if (d > 1) s -= Math.min(5, (d - 1) * 1.5);
  if (d > T.lufsTolerance) add(d > 3 ? "blocker" : "major", "audio", `Loudness is ${loud.lufs.toFixed(1)} LUFS (target ${T.lufs}).`, "Run loudnorm to -14 LUFS, -2 dBTP.");
  if (loud.tp > T.truePeakMax) { s -= 2; add("major", "audio", `True peak is ${loud.tp.toFixed(1)} dBTP.`, "Add a limiter at -2 dBTP to avoid clipping on phones."); }
  if (loud.lra > 15) { s -= 1; add("minor", "audio", `Loudness range is wide (${loud.lra.toFixed(0)} LU).`, "Compress the voice or lower music peaks."); }
  const longSil = silences.filter((x) => x.dur > T.maxSilenceSec);
  longSil.slice(0, 3).forEach((x) => { s -= 1.5; add("major", "audio", `Dead air for ${x.dur.toFixed(1)}s.`, "Trim the gap or add a sound bed or sound effect.", x.start); });
  cat.audio = { score: clamp(s), basis: "objective" }; } else cat.audio = { score: null, basis: "not assessed (no audio)" };

// motion and pacing
{ let s = 10; const share = dur ? staticTotal / dur : 0;
  if (share > T.maxStaticShare) { s -= Math.min(4, (share - T.maxStaticShare) * 25); add("major", "motion", `${(share * 100).toFixed(0)}% of the video is static frames.`, "Add slow push-ins, parallax, B-roll or animated callouts on those holds."); }
  freezes.filter((f) => f.dur > T.maxStaticHoldSec).slice(0, 6).forEach((f) => { const blk = f.dur > T.blockerStaticHoldSec; s -= blk ? 1.5 : 0.8; add(blk ? "blocker" : "major", "motion", `Static hold of ${f.dur.toFixed(1)}s.`, "Break it up: zoom, cut to B-roll, or animate the key text.", f.start); });
  const [lo, hi] = T.cutsPerMinute;
  if (cutsPerMin < lo) { s -= Math.min(3, (lo - cutsPerMin) * 0.4); add("major", "motion", `Only ${cutsPerMin.toFixed(1)} visual changes per minute (aim for ${lo}-${hi}).`, "Shorten shots to 3-4 seconds and alternate visual types."); }
  if (cutsPerMin > hi * 1.5) { s -= 1; add("minor", "motion", `Very fast cutting (${cutsPerMin.toFixed(0)}/min).`, "Let key explanations breathe for 5-6 seconds."); }
  if (lowEnergyShare > 0.5) { s -= Math.min(2, (lowEnergyShare - 0.5) * 6); add("minor", "motion", `${(lowEnergyShare * 100).toFixed(0)}% of the time there is almost no on-screen movement.`, "Add camera moves, animated overlays or moving backgrounds."); }
  cat.motion = { score: clamp(s), basis: "objective" }; }

// variety (spec + manifest; subjective visualTaste blended later)
let variety = null;
const specPath = opt("spec", "episode/spec.json");
if (fs.existsSync(specPath) && !isShort) {
  try { const spec = JSON.parse(fs.readFileSync(specPath, "utf8")); const beats = spec.longForm?.beats || [];
    if (beats.length) { const types = new Set(beats.map((b) => b.type)); const counts = {}; beats.forEach((b) => (counts[b.type] = (counts[b.type] || 0) + 1));
      let s = 10; const top = Math.max(...Object.values(counts)) / beats.length;
      if (types.size < 4) { s -= (4 - types.size) * 1.2; add("major", "variety", `Only ${types.size} beat types used.`, "Mix B-roll, stat cards, charts, comparisons, timelines, screen demos and callouts."); }
      if (top > 0.55) { s -= 2; add("major", "variety", `${(top * 100).toFixed(0)}% of beats are the same type ("${Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]}").`, "Cap any single beat type at about 40%."); }
      const proc = beats.filter((b) => b.type === "broll" && /procedural|graph/i.test(JSON.stringify(b.source || b.brollQuery || ""))).length;
      const brolls = beats.filter((b) => b.type === "broll").length;
      if (brolls && proc / brolls > 0.5) { s -= 2; add("major", "variety", "Most B-roll is the dark graph-paper fallback.", "Use real stock footage (Storyblocks or Pexels) for more than half of the B-roll beats."); }
      variety = clamp(s); } } catch {}
}
cat.variety = { score: variety, basis: variety === null ? "needs spec or judgement" : "objective" };

// hook (objective part)
{ let s = 10;
  if (cutsFirst30 < T.minCutsFirst30s) { s -= Math.min(4, (T.minCutsFirst30s - cutsFirst30) * 1.2); add("major", "hook", `Only ${cutsFirst30} visual changes in the first 30 seconds.`, "Open with motion: a bold claim on screen, a fast B-roll sequence, or a demo of the result.", 0); }
  const early = freezes.find((f) => f.start < 15 && f.dur > 2);
  if (early) { s -= 2; add("major", "hook", `Static frame for ${early.dur.toFixed(1)}s in the first 15 seconds.`, "Never hold a still in the hook.", early.start); }
  cat.hook = { score: clamp(s), basis: "objective" }; }

// packaging
{ const parts = []; const pk = [];
  const spec = fs.existsSync(specPath) ? specPath : null;
  const sh = (cmd) => spawnSync("node", cmd, { encoding: "utf8" });
  if (spec && fs.existsSync("scripts/check_ctas.mjs") && !isShort) { const r = sh(["scripts/check_ctas.mjs"]); parts.push(r.status === 0 ? 10 : 5); if (r.status !== 0) add("major", "packaging", "CTA placement check failed.", "Fix the mid and end CTAs (see check_ctas output).");  pk.push("CTAs"); }
  if (fs.existsSync("episode/stage_reports.md") && fs.existsSync("scripts/stage_report.mjs")) { const r = sh(["scripts/stage_report.mjs", "--summary"]); parts.push(r.status === 0 ? 10 : 6); if (r.status !== 0) add("minor", "packaging", "Some research adoptions were never applied or skipped with a reason.", "Apply them or skip with a reason in the stage report."); pk.push("adoptions"); }
  if (fs.existsSync("episode/metadata.md")) { const m = fs.readFileSync("episode/metadata.md", "utf8").toLowerCase(); const need = ["title", "description", "chapter", "tag"]; const miss = need.filter((n) => !m.includes(n)); parts.push(10 - miss.length * 2.5); if (miss.length) add("major", "packaging", `Metadata is missing: ${miss.join(", ")}.`, "Complete the SEO pack."); pk.push("metadata"); }
  cat.packaging = parts.length ? { score: clamp(parts.reduce((a, b) => a + b, 0) / parts.length), basis: `objective (${pk.join(", ")})` } : { score: null, basis: "not assessed (no spec, stage reports or metadata found)" }; }

// ---------- subjective judgement (must come from someone who looked at the contact sheets)
let judged = false;
const jPath = opt("judgement", "episode/review_judgement.json");
const jNotes = [];
if (fs.existsSync(jPath)) {
  try { const j = JSON.parse(fs.readFileSync(jPath, "utf8"));
    const ok = (k) => j[k] && Number(j[k].score) >= 1 && Number(j[k].score) <= 10 && String(j[k].evidence || "").trim().length >= 20;
    for (const k of ["hook", "story", "visualTaste", "originality", "clarity"]) if (j[k] && !ok(k)) jNotes.push(`Judgement '${k}' ignored: needs a score 1-10 and at least 20 characters of evidence.`);
    if (ok("hook")) { cat.hook.score = clamp((cat.hook.score + j.hook.score) / 2); cat.hook.basis = "objective + judgement"; judged = true; if (j.hook.score <= 6) add("major", "hook", `Reviewer rated the hook ${j.hook.score}/10: ${j.hook.evidence}`, j.hook.fix || "Rework the first 15 seconds.", 0); }
    const sv = ["visualTaste", "originality"].filter(ok).map((k) => j[k].score);
    if (sv.length) { const subj = sv.reduce((a, b) => a + b, 0) / sv.length; cat.variety.score = cat.variety.score === null ? clamp(subj) : clamp((cat.variety.score + subj) / 2); cat.variety.basis = (variety === null ? "judgement" : "objective + judgement"); judged = true;
      ["visualTaste", "originality"].filter(ok).forEach((k) => { if (j[k].score <= 6) add("major", "variety", `Reviewer rated ${k} ${j[k].score}/10: ${j[k].evidence}`, j[k].fix || "Replace generic visuals with specific, moving ones.", j[k].at); }); }
    const st = ["story", "clarity"].filter(ok).map((k) => j[k].score);
    if (st.length) { cat.story = { score: clamp(st.reduce((a, b) => a + b, 0) / st.length), basis: "judgement" }; judged = true;
      ["story", "clarity"].filter(ok).forEach((k) => { if (j[k].score <= 6) add("major", "story", `Reviewer rated ${k} ${j[k].score}/10: ${j[k].evidence}`, j[k].fix || "Tighten the script.", j[k].at); }); }
    (j.extraIssues || []).forEach((x) => add(x.sev || "minor", x.cat || "story", x.text, x.fix || "", x.at));
  } catch (e) { jNotes.push("Could not read judgement file: " + e.message); }
}
if (!cat.story) cat.story = { score: null, basis: "needs judgement" };

// ---------- overall
let wsum = 0, tot = 0; const rows = [];
for (const [k, w] of Object.entries(cfg.weights)) { const c = cat[k]; if (c && c.score !== null) { wsum += w; tot += c.score * w; } rows.push([k, c]); }
const overall = wsum ? tot / wsum : 0;
const unassessed = Object.entries(cfg.weights).filter(([k]) => !cat[k] || cat[k].score === null).map(([k]) => k);
const partial = !judged || unassessed.length > 0;
const blockers = issues.filter((i) => i.sev === "blocker");
let verdict = overall >= cfg.publishThreshold && !blockers.length ? "READY TO PUBLISH" : overall >= cfg.reworkBelow ? "FIX FIRST" : "REWORK";
if (partial && verdict === "READY TO PUBLISH") verdict = "LOOKS GOOD ON THE NUMBERS: add the visual review before publishing";

// ---------- history
const histPath = path.join(path.dirname(outDir), "review_history.json");
let hist = []; try { hist = JSON.parse(fs.readFileSync(histPath, "utf8")); } catch {}
const prev = hist.filter((h) => h.video === path.basename(video)).slice(-1)[0];
hist.push({ at: new Date().toISOString(), video: path.basename(video), overall: +overall.toFixed(1), partial });
fs.writeFileSync(histPath, JSON.stringify(hist, null, 2));

// ---------- report
const sevOrder = { blocker: 0, major: 1, minor: 2 };
issues.sort((a, b) => sevOrder[a.sev] - sevOrder[b.sev] || (a.at ?? 0) - (b.at ?? 0));
const lines = [];
lines.push(`# Video review: ${path.basename(video)}`);
lines.push("");
lines.push(`**Overall: ${overall.toFixed(1)} / 10${partial ? " (PARTIAL: " + (judged ? "some categories not assessed" : "objective checks only; visual review pending") + ")" : ""}**  ${prev ? `(previous: ${prev.overall}, change ${(overall - prev.overall >= 0 ? "+" : "") + (overall - prev.overall).toFixed(1)})` : ""}`);
lines.push(`**Verdict: ${verdict}**  (publish at ${cfg.publishThreshold}+ with no blockers)`);
lines.push("");
lines.push(`${vs.width}x${vs.height} at ${fps.toFixed(0)} fps, ${mmss(dur)}, ${Math.round(kbps)} kbps${loud ? `, ${loud.lufs.toFixed(1)} LUFS / ${loud.tp.toFixed(1)} dBTP` : ""}. ${cuts.length} visual changes (${cutsPerMin.toFixed(1)}/min), ${freezes.length} static holds over 1.2s (longest ${longestFreeze.dur.toFixed(1)}s${longestFreeze.dur ? " at " + mmss(longestFreeze.start) : ""}).`);
lines.push("");
lines.push("| Category | Score | Weight | Based on |"); lines.push("| --- | --- | --- | --- |");
for (const [k, c] of rows) lines.push(`| ${k} | ${c && c.score !== null ? c.score.toFixed(1) : "n/a"} | ${cfg.weights[k]} | ${c ? c.basis : "n/a"} |`);
lines.push("");
if (blockers.length) { lines.push("## Must fix before publishing"); blockers.forEach((i) => lines.push(`- ${i.at !== undefined ? "[" + mmss(i.at) + "] " : ""}${i.text} Fix: ${i.fix}`)); lines.push(""); }
const rest = issues.filter((i) => i.sev !== "blocker");
if (rest.length) { lines.push("## Improvements, in priority order"); rest.slice(0, 12).forEach((i, n) => lines.push(`${n + 1}. ${i.at !== undefined ? "[" + mmss(i.at) + "] " : ""}(${i.cat}) ${i.text} Fix: ${i.fix}`)); lines.push(""); }
if (!issues.length) lines.push("No issues found by the objective checks.\n");
if (jNotes.length) { lines.push("## Notes"); jNotes.forEach((n) => lines.push("- " + n)); lines.push(""); }
if (!judged) { lines.push("## Visual review still needed"); lines.push(`Look at \`${path.join(outDir, "contact_hook.jpg")}\` and \`${path.join(outDir, "contact_full.jpg")}\`, then write \`${jPath}\` (see SKILL.md) and run this review again. The numbers above cannot judge taste, originality or clarity.`); lines.push(""); }
lines.push("Limits: this measures the file, not whether the topic will perform. Scores guide fixes; they do not predict views.");
const report = lines.join("\n");
fs.writeFileSync(path.join(outDir, "review_report.md"), report);
fs.writeFileSync(path.join(outDir, "review_report.json"), JSON.stringify({ overall, verdict, partial, categories: cat, issues, metrics: { dur, fps, kbps, cutsPerMin, cutsFirst30, staticTotal, longestFreeze, loud, avgEnergy, lowEnergyShare } }, null, 2));
console.log(report);
process.exit(blockers.length ? 2 : 0);
