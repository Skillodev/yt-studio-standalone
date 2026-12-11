#!/usr/bin/env node
// Optional Stage 1 step: validates episode/notebook_brief.md if it exists. Missing file = skipped (not an error).
import fs from "node:fs";
const file = process.argv[2] || "episode/notebook_brief.md";
if (!fs.existsSync(file)) { console.log("No notebook brief: skipped (optional)."); process.exit(0); }
const md = fs.readFileSync(file, "utf8");
const errors = [];
for (const h of ["Sources loaded", "Key facts", "Claims to verify", "Do not say"]) if (!new RegExp(`^##\\s+${h}`, "im").test(md)) errors.push(`Missing section '${h}'.`);
const sec = (md.match(/^##\s+Key facts[^\n]*\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/im) || [, ""])[1];
const facts = sec.split("\n").filter((l) => /^-\s+\S/.test(l) && !/^-\s*<fact>/.test(l));
if (!facts.length) errors.push("No key facts listed.");
facts.filter((l) => !/\[src:\s*S\d+/i.test(l)).forEach((l) => errors.push(`Fact without [src: S#]: ${l.slice(0, 60)}`));
if (errors.length) { console.error("NOTEBOOK BRIEF: FAILED\n- " + errors.join("\n- ")); process.exit(1); }
console.log(`NOTEBOOK BRIEF: PASSED (${facts.length} sourced facts).`);
