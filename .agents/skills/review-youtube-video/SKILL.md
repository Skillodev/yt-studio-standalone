---
name: review-youtube-video
description: Score a rendered YouTube video (long-form or Short) 1-10, report the score and the top fixes to the user in plain words, and loop until it is ready to publish. Use after rendering and before delivery or upload.
---

# Review a YouTube video (Stage 4 step `qa`, gates Stage 6)

Goal: nothing generic ships. Every render is scored, the user is told the score and what to fix, and delivery waits for a pass.

## Steps
1. Run the objective review (needs ffmpeg and ffprobe):
   `node scripts/review_video.mjs --video out/<long-form>.mp4 --spec episode/spec.json`
   For each Short add `--short --out episode/review_short_N`.
   Review the FINAL encoded file, not an intermediate. Audio is measured on the decoded file because AAC encoding can overshoot a clean mix.
2. Open `episode/review/contact_hook.jpg` (first 30 s) and `episode/review/contact_full.jpg` (whole video). Look at them. Do not skip this: the numbers cannot judge taste.
3. Write `episode/review_judgement.json` honestly. Each entry needs a `score` (1-10) and `evidence` of at least 20 characters describing what you actually saw. Optional: `fix`, `at` (seconds).
   ```json
   {
     "hook": {"score": 7, "evidence": "Opens on a bold claim over a moving demo, but the first 4 s are a title card.", "fix": "Cut the title card."},
     "story": {"score": 8, "evidence": "Clear problem, steps, result; one detour at 1:10."},
     "visualTaste": {"score": 6, "evidence": "Three charts in a row look like templates; B-roll is generic.", "fix": "Swap two charts for stock footage with a push-in."},
     "originality": {"score": 6, "evidence": "Layout matches the default theme; no channel-specific motion."},
     "clarity": {"score": 8, "evidence": "Terms explained on first use; captions readable on mobile."},
     "extraIssues": [{"sev": "minor", "cat": "story", "text": "Outro repeats the CTA twice.", "fix": "Keep one."}]
   }
   ```
   Never inflate a score to reach 8. A low honest score is the useful output.
4. Re-run step 1. The score is now complete (no longer PARTIAL).
5. Log it: `node scripts/stage_report.mjs --stage 4 --step qa` with the score in the report line.
6. Tell the user, in plain words: the score out of 10, the verdict, and the top 3 fixes. Mention the change since the last review (`episode/review_history.json`).
7. If the verdict is REWORK or FIX FIRST, apply the fixes, re-render only what changed, and repeat from step 1. Stop after 3 loops and ask the user.

## Verdicts and rules
- PUBLISH at 8.0 or above with no blocker. FIX FIRST between 6.5 and 8.0. REWORK below 6.5. Thresholds live in `review.config.json`.
- Any blocker (exit code 2) stops Stage 6, whatever the score.
- Weights: technical 10, audio 15, motion 25, variety 15, hook 10, story 10, packaging 15.
- Static holds over about 2.5 s, one beat type above about 40%, and fallback graph-paper B-roll above half are scored down.
- Limits: this measures the file, not whether the topic will perform. Scores guide fixes; they do not predict views. Never auto-publish, whatever the score.
