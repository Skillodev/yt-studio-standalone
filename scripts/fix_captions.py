#!/usr/bin/env python3
"""Put the script's spelling on the captions, keeping Whisper's timing.

Usage: python scripts/fix_captions.py episode/<name>/spec.json
The Whisper original is kept next to the timestamps file as *.whisper.json.
"""
import difflib, json, re, sys
from pathlib import Path


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def align(script, words):
    # one (start, end) per recognised character
    heard, times = "", []
    for w in words:
        n = norm(w["word"])
        for i in range(len(n)):
            step = (w["end"] - w["start"]) / len(n)
            times.append((w["start"] + i * step, w["start"] + (i + 1) * step))
        heard += n
    tokens = script.split()
    said, owner = "", []
    for i, t in enumerate(tokens):
        said += norm(t)
        owner += [i] * len(norm(t))
    spans = [None] * len(tokens)
    matched = 0
    sm = difflib.SequenceMatcher(None, said, heard, autojunk=False)
    for a, b, size in sm.get_matching_blocks():
        for k in range(size):
            i, (s, e) = owner[a + k], times[b + k]
            spans[i] = (s, e) if spans[i] is None else (spans[i][0], e)
        matched += size
    # fill tokens with no match (e.g. "thirteen" heard as "13") from their neighbours
    i = 0
    while i < len(tokens):
        if spans[i] is None:
            j = i
            while j < len(tokens) and spans[j] is None:
                j += 1
            lo = spans[i - 1][1] if i else 0.0
            hi = spans[j][0] if j < len(tokens) else words[-1]["end"]
            step = max(hi - lo, 0) / (j - i)
            for k in range(i, j):
                spans[k] = (lo + (k - i) * step, lo + (k - i + 1) * step)
            i = j
        else:
            i += 1
    out, last = [], 0.0
    for t, (s, e) in zip(tokens, spans):
        s = max(s, last)
        e = max(e, s + 0.05)
        out.append({"word": t, "start": round(s, 3), "end": round(e, 3)})
        last = s
    return out, matched / max(len(said), 1)


def join_web_addresses(words):
    """Show "name dot google slash page" as name.google/page on screen."""
    i = 1
    while i < len(words) - 1:
        sep = {"dot": ".", "slash": "/"}.get(words[i]["word"].lower())
        if sep:
            left, right = words[i - 1], words[i + 1]
            left["word"] += sep + right["word"]
            left["end"] = right["end"]
            del words[i : i + 2]
        else:
            i += 1
    return words


def main():
    spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    ts_path = Path("public") / spec["longForm"]["timestampsFile"]
    backup = ts_path.with_suffix(".whisper.json")
    data = json.loads(ts_path.read_text(encoding="utf-8"))
    if data.get("captionsFromScript"):
        data = json.loads(backup.read_text(encoding="utf-8"))
    else:
        backup.write_text(json.dumps(data, indent=2), encoding="utf-8")
    words, ratio = align(spec["longForm"]["script"], data["words"])
    if ratio < 0.85:
        sys.exit(f"[STOP] Script and audio only {ratio:.0%} alike; captions left unchanged.")
    words = join_web_addresses(words)
    data.update(words=words, captionsFromScript=True)
    ts_path.write_text(json.dumps(data, indent=2), encoding="utf-8")
    print(f"[CAPTIONS] {len(words)} words from script, {ratio:.1%} matched to audio -> {ts_path}")


if __name__ == "__main__":
    main()
