#!/usr/bin/env node
// Cut 9:16 Shorts from a finished 16:9 long video, with a title, large captions and a CTA.
//   node scripts/cut_shorts.mjs --config episode/shorts.json
// Config:
// { "video": "out/long.mp4", "timestamps": "public/timestamps/long.json", "outDir": "out/shorts",
//   "cta": "FULL VIDEO ON THE CHANNEL", "cropBottom": 0.14,
//   "shorts": [{ "name": "short_1", "title": ["LINE ONE", "LINE TWO"], "parts": [[0, 7.5], [30, 45]],
//                "zoom": [{ "from": 13, "to": 23, "x": 0.23, "y": 0.11, "w": 0.55, "h": 0.69 }] }] }
// parts are seconds in the long video. zoom times are seconds in the Short, areas are fractions of the frame.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const i = process.argv.indexOf("--config");
const configPath = i >= 0 ? process.argv[i + 1] : "episode/shorts.json";
const fail = (m) => {
  console.error(`[SHORTS] ${m}`);
  process.exit(1);
};
if (!fs.existsSync(configPath)) fail(`Missing ${configPath}`);
const cfg = JSON.parse(fs.readFileSync(configPath, "utf8"));
for (const f of [cfg.video, cfg.timestamps]) if (!f || !fs.existsSync(f)) fail(`Missing file: ${f}`);
const { words } = JSON.parse(fs.readFileSync(cfg.timestamps, "utf8"));
const outDir = cfg.outDir ?? "out/shorts";
const keep = 1 - (cfg.cropBottom ?? 0.14); // drops the captions burned into the long video
fs.mkdirSync(outDir, { recursive: true });

const at = (s) => `0:${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(2).padStart(5, "0")}`;
const clean = (t) => String(t).replace(/[{}\\]/g, "");
const even = (n) => 2 * Math.round(n / 2);
let failed = false;

for (const s of cfg.shorts) {
  if (!/^[\w-]+$/.test(s.name ?? "")) fail(`Bad short name: ${s.name}`);
  const lines = [];
  let offset = 0;
  for (const [a, b] of s.parts) {
    if (!(b > a && a >= 0)) fail(`Bad part [${a}, ${b}] in ${s.name}`);
    const ws = words.filter((w) => w.start >= a - 0.05 && w.start < b);
    let chunk = [];
    ws.forEach((w, n) => {
      chunk.push(w);
      if (chunk.length === 3 || /[.?!]$/.test(w.word) || n === ws.length - 1) {
        const next = ws[n + 1];
        const begin = Math.max(0, chunk[0].start - a + offset);
        const end = (next ? Math.min(next.start, w.end + 0.3) : w.end + 0.2) - a + offset;
        lines.push(`Dialogue: 0,${at(begin)},${at(end)},Cap,,0,0,0,,${chunk.map((x) => clean(x.word)).join(" ")}`);
        chunk = [];
      }
    });
    offset += b - a;
  }
  const total = offset;
  const [t1, t2] = s.title ?? [];
  if (t1) lines.push(`Dialogue: 1,${at(0)},${at(total)},Title,,0,0,0,,${clean(t1)}${t2 ? `\\N{\\c&H81B910&}${clean(t2)}` : ""}`);
  if (cfg.cta) lines.push(`Dialogue: 1,${at(Math.max(0, total - 4))},${at(total)},Cta,,0,0,0,,${clean(cfg.cta)}`);

  const ass = path.join(outDir, `${s.name}.ass`).replace(/\\/g, "/");
  fs.writeFileSync(ass, `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Title,Arial,70,&H00FFFFFF,&H00FFFFFF,&H00140C08,&H00000000,-1,0,0,0,100,100,0,0,1,5,0,8,50,50,250,1
Style: Cap,Arial,82,&H00FFFFFF,&H00FFFFFF,&H00140C08,&H00000000,-1,0,0,0,100,100,0,0,1,7,2,8,80,80,1360,1
Style: Cta,Arial,42,&H00FFD919,&H00FFD919,&H00140C08,&H00000000,-1,0,0,0,100,100,1,0,1,4,0,8,60,60,1600,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${lines.join("\n")}
`);

  const zooms = s.zoom ?? [];
  const inputs = s.parts.flatMap(([a, b]) => ["-ss", String(a), "-t", (b - a).toFixed(3), "-i", cfg.video]);
  const pads = s.parts.map((_, n) => `[${n}:v][${n}:a]`).join("");
  let graph =
    `${pads}concat=n=${s.parts.length}:v=1:a=1[cv][a];[cv]split=${2 + zooms.length}[x][y]${zooms.map((_, n) => `[z${n}]`).join("")};` +
    `[x]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,boxblur=8:2,scale=1080:1920,eq=brightness=-0.22[bg];` +
    `[y]crop=trunc(iw*0.92/2)*2:trunc(ih*${keep}/2)*2:(iw-ow)/2:0,scale=1080:-2:flags=lanczos[fg];[bg][fg]overlay=0:620[b0];`;
  zooms.forEach((z, n) => {
    const height = even((1080 * z.h * 9) / (z.w * 16)); // source is 16:9
    graph +=
      `[z${n}]crop=trunc(iw*${z.w}/2)*2:trunc(ih*${z.h}/2)*2:iw*${z.x}:ih*${z.y},scale=1080:${height}:flags=lanczos,unsharp=5:5:0.6[m${n}];` +
      `[b${n}][m${n}]overlay=0:545:enable='between(t,${z.from},${z.to})'[b${n + 1}];`;
  });
  graph += `[b${zooms.length}]ass='${ass.replace(/:/g, "\\:")}'[v]`;

  const out = path.join(outDir, `${s.name}.mp4`);
  const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...inputs, "-filter_complex", graph,
    "-map", "[v]", "-map", "[a]", "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], { stdio: "inherit" });
  if (r.status === 0) console.log(`[SHORTS] ${out} ${total.toFixed(1)}s`);
  else {
    failed = true;
    console.error(`[SHORTS] FAILED ${out}`);
  }
}
process.exit(failed ? 1 : 0);
