#!/usr/bin/env python3
"""
Local $0 Neural Voiceover (edge-tts) + Word-Level Alignment (faster-whisper).

Usage:
  # Run a quick ~5s smoke test
  .venv/Scripts/python.exe scripts/tts_and_align.py --smoke-test

  # Synthesize & align all tracks defined in episode/spec.json (updates durationInSeconds)
  .venv/Scripts/python.exe scripts/tts_and_align.py --spec episode/spec.json --update-spec

  # Synthesize & align a single text/file
  .venv/Scripts/python.exe scripts/tts_and_align.py --text "Hello world" --out-audio public/audio/test.mp3 --out-timestamps episode/timestamps/test.json
"""

import argparse
import asyncio
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

# Avoid hf-xet CAS reconstruction failures on Windows/restricted networks
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

import edge_tts
import numpy as np
from faster_whisper import WhisperModel

# Optional premium voice provider. Editions without this file use the free voice only.
sys.path.insert(0, str(Path(__file__).resolve().parent / "providers"))
try:
    import premium_voice
except ImportError:
    premium_voice = None


def decode_audio_ffmpeg(audio_path: Path, sample_rate: int = 16000) -> np.ndarray:
    """Decode any audio file to 16kHz mono float32 PCM via ffmpeg (bypasses PyAV 19 metadata_errors bug)."""
    proc = subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-threads",
            "0",
            "-i",
            str(audio_path),
            "-f",
            "f32le",
            "-ac",
            "1",
            "-acodec",
            "pcm_f32le",
            "-ar",
            str(sample_rate),
            "-",
        ],
        capture_output=True,
        check=True,
    )
    return np.frombuffer(proc.stdout, dtype=np.float32)


def get_audio_duration_ffprobe(audio_path: Path) -> float | None:
    """Measure exact audio duration in seconds via ffprobe."""
    try:
        result = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(audio_path),
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        return round(float(result.stdout.strip()), 3)
    except Exception:
        return None


async def synthesize_edge_tts(
    text: str,
    out_audio: Path,
    voice: str = "en-US-AndrewNeural",
    rate: str = "+0%",
    pitch: str = "+0Hz",
) -> list[dict[str, Any]]:
    """Synthesize MP3 via edge-tts and capture native WordBoundary timestamps as fallback."""
    out_audio.parent.mkdir(parents=True, exist_ok=True)
    communicate = edge_tts.Communicate(
        text=text, voice=voice, rate=rate, pitch=pitch, boundary="WordBoundary"
    )
    boundary_words: list[dict[str, Any]] = []
    with out_audio.open("wb") as audio_file:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_sec = round(chunk["offset"] / 10_000_000, 3)
                dur_sec = round(chunk["duration"] / 10_000_000, 3)
                boundary_words.append(
                    {
                        "word": str(chunk["text"]).strip(),
                        "start": start_sec,
                        "end": round(start_sec + dur_sec, 3),
                    }
                )
    return boundary_words


def align_with_faster_whisper(
    audio_path: Path,
    model: WhisperModel,
    voice: str,
) -> dict[str, Any]:
    audio_np = decode_audio_ffmpeg(audio_path)
    segments, info = model.transcribe(
        audio_np,
        word_timestamps=True,
        vad_filter=True,
    )

    words: list[dict[str, Any]] = []
    full_text_parts: list[str] = []

    for segment in segments:
        full_text_parts.append(segment.text.strip())
        if segment.words:
            for w in segment.words:
                cleaned = w.word.strip()
                if not cleaned:
                    continue
                words.append(
                    {
                        "word": cleaned,
                        "start": round(float(w.start), 3),
                        "end": round(float(w.end), 3),
                    }
                )

    ffprobe_dur = get_audio_duration_ffprobe(audio_path)
    duration = ffprobe_dur if ffprobe_dur is not None else round(float(info.duration), 3)

    return {
        "durationInSeconds": duration,
        "language": info.language or "en",
        "voice": voice,
        "text": " ".join(full_text_parts).strip(),
        "words": words,
    }


def load_channel_voice(root_dir: Path, channel_id: str) -> tuple[str, str, str, str]:
    theme_path = root_dir / "channels" / channel_id / "theme.json"
    if theme_path.exists():
        theme = json.loads(theme_path.read_text(encoding="utf-8"))
        v = theme.get("voice", {})
        return (
            v.get("defaultVoice", "en-US-AndrewNeural"),
            v.get("fallbackVoice", "en-GB-RyanNeural"),
            v.get("rate", "+0%"),
            v.get("pitch", "+0Hz"),
        )
    return ("en-US-AndrewNeural", "en-GB-RyanNeural", "+0%", "+0Hz")


def synthesize_with_retry_and_fallback(
    text: str,
    out_audio: Path,
    voice: str,
    fallback_voice: str | None,
    rate: str,
    pitch: str,
    primary_attempts: int = 3,
) -> tuple[list[dict[str, Any]], str]:
    """Retry the primary Edge-TTS voice up to 3 times before falling back with a visible warning."""
    import time

    last_err: Exception | None = None
    for attempt in range(1, primary_attempts + 1):
        try:
            if attempt > 1:
                print(f"[TTS RETRY] Attempt {attempt}/{primary_attempts} with {voice}...")
            words = asyncio.run(
                synthesize_edge_tts(text, out_audio, voice=voice, rate=rate, pitch=pitch)
            )
            return words, voice
        except Exception as exc:
            last_err = exc
            print(f"[WARN] Edge-TTS attempt {attempt}/{primary_attempts} failed for {voice}: {exc}")
            if attempt < primary_attempts:
                time.sleep(1.5 * attempt)

    if fallback_voice and fallback_voice != voice:
        print(
            f"[WARN] Primary voice '{voice}' failed after {primary_attempts} attempts. "
            f"Falling back to '{fallback_voice}'."
        )
        for fb_attempt in range(1, 3):
            try:
                if fb_attempt > 1:
                    print(f"[TTS FALLBACK RETRY] Attempt {fb_attempt}/2 with {fallback_voice}...")
                words = asyncio.run(
                    synthesize_edge_tts(
                        text, out_audio, voice=fallback_voice, rate=rate, pitch=pitch
                    )
                )
                return words, fallback_voice
            except Exception as exc:
                last_err = exc
                print(
                    f"[WARN] Fallback voice '{fallback_voice}' attempt {fb_attempt}/2 failed: {exc}"
                )
                if fb_attempt < 2:
                    time.sleep(1.5 * fb_attempt)

    assert last_err is not None
    raise last_err


def trim_dead_air_ffmpeg(audio_path: Path) -> None:
    """Trim dead-air silence (>0.45s below -42dB) in-place before Whisper alignment."""
    tmp_path = audio_path.with_suffix(".trimmed" + audio_path.suffix)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(audio_path),
            "-af",
            "silenceremove=stop_periods=-1:stop_duration=0.45:stop_threshold=-42dB",
            str(tmp_path),
        ],
        check=True,
    )
    shutil.move(str(tmp_path), str(audio_path))


def process_track(
    text: str,
    out_audio: Path,
    out_timestamps: Path,
    voice: str,
    rate: str,
    pitch: str,
    model: WhisperModel | None,
    fallback_voice: str | None = "en-GB-RyanNeural",
    voice_provider: str = "edge-tts",
    trim_silence: bool = False,
    premium_voice_id: str | None = None,
) -> dict[str, Any]:
    cache_hash = hashlib.sha1(f"{voice_provider}|{voice}|{rate}|{pitch}|{trim_silence}|{premium_voice_id}|{text}".encode("utf-8")).hexdigest()[:12]
    if out_audio.exists() and out_timestamps.exists():
        try:
            existing = json.loads(out_timestamps.read_text(encoding="utf-8"))
            if existing.get("cacheHash") == cache_hash and existing.get("words"):
                print(f"[TTS CACHE] Reusing unchanged {out_audio.name} ({existing['durationInSeconds']}s)")
                return existing
        except Exception:
            pass

    boundary_words: list[dict[str, Any]] = []
    used_voice = voice

    premium_failed = False
    premium_done = False
    if premium_voice and premium_voice_id and voice_provider == "edge-tts" and model is not None:
        try:
            print(f"[TTS] Generating {out_audio} with {premium_voice.NAME}...")
            premium_voice.synthesize(text, out_audio, premium_voice_id)
            used_voice = f"{premium_voice.NAME}:{premium_voice_id}"
            premium_done = True
        except Exception as exc:
            premium_failed = True
            print(f"[WARN] {premium_voice.NAME} failed ({exc}); falling back to edge-tts ({voice}).")

    if premium_done:
        pass
    elif voice_provider in ("manual", "storyblocks"):
        ext_dir = out_audio.parent / "voiceover_external"
        ext_candidate = ext_dir / out_audio.name
        if ext_candidate.exists():
            out_audio.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ext_candidate, out_audio)
            used_voice = f"{voice_provider}:{ext_candidate.name}"
            print(f"[VOICE {voice_provider.upper()}] Using external recording {ext_candidate}")
        elif out_audio.exists():
            used_voice = f"{voice_provider}:{out_audio.name}"
            print(f"[VOICE {voice_provider.upper()}] Using existing audio file {out_audio}")
        else:
            print(
                f"[WARN] VOICE_PROVIDER={voice_provider} but no file found at {ext_candidate}; "
                f"falling back to edge-tts ({voice})."
            )
            boundary_words, used_voice = synthesize_with_retry_and_fallback(
                text, out_audio, voice=voice, fallback_voice=fallback_voice, rate=rate, pitch=pitch
            )
    else:
        print(f"[TTS] Generating {out_audio} with {voice}...")
        boundary_words, used_voice = synthesize_with_retry_and_fallback(
            text,
            out_audio,
            voice=voice,
            fallback_voice=fallback_voice,
            rate=rate,
            pitch=pitch,
        )

    if trim_silence and out_audio.exists():
        print(f"[SILENCE TRIM] Trimming dead-air gaps on {out_audio.name}...")
        trim_dead_air_ffmpeg(out_audio)

    if model is not None:
        print(f"[WHISPER] Aligning word timestamps -> {out_timestamps}...")
        alignment = align_with_faster_whisper(out_audio, model=model, voice=used_voice)
    else:
        ffprobe_dur = get_audio_duration_ffprobe(out_audio)
        fallback_dur = (
            ffprobe_dur
            if ffprobe_dur is not None
            else (boundary_words[-1]["end"] if boundary_words else 5.0)
        )
        print(f"[EDGE-TTS] Using native WordBoundary timestamps -> {out_timestamps}...")
        alignment = {
            "durationInSeconds": fallback_dur,
            "language": "en",
            "voice": used_voice,
            "text": text,
            "words": boundary_words,
        }

    # A fallback take is not cached, so the next run tries the premium voice again.
    alignment["cacheHash"] = "" if premium_failed else cache_hash
    out_timestamps.parent.mkdir(parents=True, exist_ok=True)
    out_timestamps.write_text(json.dumps(alignment, indent=2), encoding="utf-8")
    print(
        f"[OK] {out_audio.name}: {alignment['durationInSeconds']}s, {len(alignment['words'])} words"
    )
    return alignment


def main() -> int:
    parser = argparse.ArgumentParser(description="Edge-TTS + Faster-Whisper local audio pipeline")
    parser.add_argument("--smoke-test", action="store_true", help="Run a 5-second end-to-end smoke test")
    parser.add_argument("--spec", type=str, help="Path to episode/spec.json")
    parser.add_argument("--update-spec", action="store_true", help="Write measured durations back into spec.json")
    parser.add_argument("--text", type=str, help="Raw text to synthesize")
    parser.add_argument("--input-file", type=str, help="Text file to synthesize")
    parser.add_argument("--out-audio", type=str, help="Output MP3 path")
    parser.add_argument("--out-timestamps", type=str, help="Output timestamps JSON path")
    parser.add_argument("--voice", type=str, default=None, help="Edge-TTS voice override")
    parser.add_argument(
        "--voice-provider",
        type=str,
        default=os.environ.get("VOICE_PROVIDER", "edge-tts"),
        choices=["edge-tts", "storyblocks", "manual"],
        help="Voice source provider (default: edge-tts)",
    )
    parser.add_argument(
        "--trim-silence",
        action="store_true",
        help="Trim dead-air silence (>0.45s) via FFmpeg before Whisper word alignment",
    )
    parser.add_argument(
        "--whisper-model",
        type=str,
        default=os.environ.get("WHISPER_MODEL", "base"),
        help="faster-whisper model size (tiny, base, small, medium)",
    )
    args = parser.parse_args()

    root_dir = Path.cwd()
    model: WhisperModel | None = None
    try:
        print(f"[INIT] Loading faster-whisper model '{args.whisper_model}' (CPU int8)...")
        model = WhisperModel(args.whisper_model, device="cpu", compute_type="int8")
    except Exception as exc:
        print(
            f"[WARN] faster-whisper unavailable ({exc}); falling back to native edge-tts WordBoundary timestamps."
        )

    if args.smoke_test:
        sample_text = (
            "In 2022, one quiet software bottleneck changed the entire AI hardware market. "
            "Here is how the numbers actually work."
        )
        voice = args.voice or "en-US-AndrewNeural"
        out_audio = root_dir / "public" / "audio" / "smoke_test.mp3"
        out_ts = root_dir / "public" / "timestamps" / "smoke_test.json"
        res = process_track(sample_text, out_audio, out_ts, voice, "+0%", "+0Hz", model)
        if not res["words"]:
            print("[ERROR] Smoke test produced 0 word timestamps!", file=sys.stderr)
            return 1
        print("[SMOKE TEST PASSED]")
        return 0

    if args.spec:
        spec_path = (root_dir / args.spec).resolve()
        if not spec_path.exists():
            default_spec = (root_dir / "episode" / "spec.json").resolve()
            example_spec = (root_dir / "episode" / "spec.example.json").resolve()
            if spec_path == default_spec and example_spec.exists():
                print(
                    "[FALLBACK] episode/spec.json not found — using episode/spec.example.json. "
                    "Next step: run `npm run setup` to create your working episode/spec.json."
                )
                spec_path = example_spec
            else:
                print(f"[ERROR] Episode spec file not found: {args.spec}", file=sys.stderr)
                print("Next step: Run `npm run setup` (or copy episode/spec.example.json to episode/spec.json).", file=sys.stderr)
                return 1
        spec = json.loads(spec_path.read_text(encoding="utf-8"))
        channel_id = spec.get("meta", {}).get("channelId", "channel-1-default")
        default_voice, fallback_voice, rate, pitch = load_channel_voice(root_dir, channel_id)
        voice = args.voice or default_voice
        premium_voice_id = None
        if premium_voice and not args.voice:
            premium_voice_id = premium_voice.load_voice(root_dir, channel_id)

        # Long-form track
        lf = spec["longForm"]
        if lf.get("script"):
            lf_audio = root_dir / "public" / lf["audioFile"]
            lf_ts = root_dir / "public" / lf["timestampsFile"]
            res = process_track(
                lf["script"],
                lf_audio,
                lf_ts,
                voice,
                rate,
                pitch,
                model,
                fallback_voice=fallback_voice,
                voice_provider=args.voice_provider,
                trim_silence=args.trim_silence,
                premium_voice_id=premium_voice_id,
            )
            lf["durationInSeconds"] = res["durationInSeconds"]

        # Companion shorts tracks
        for short in spec.get("shorts", []):
            if short.get("script"):
                s_audio = root_dir / "public" / short["audioFile"]
                s_ts = root_dir / "public" / short["timestampsFile"]
                res = process_track(
                    short["script"],
                    s_audio,
                    s_ts,
                    voice,
                    rate,
                    pitch,
                    model,
                    fallback_voice=fallback_voice,
                    voice_provider=args.voice_provider,
                    trim_silence=args.trim_silence,
                    premium_voice_id=premium_voice_id,
                )
                short["durationInSeconds"] = res["durationInSeconds"]

        if args.update_spec:
            spec_path.write_text(json.dumps(spec, indent=2), encoding="utf-8")
            print(f"[UPDATED] Saved measured durations to {spec_path}")
        return 0

    # Single-track mode
    text = args.text
    if not text and args.input_file:
        text = Path(args.input_file).read_text(encoding="utf-8").strip()
    if not text or not args.out_audio or not args.out_timestamps:
        parser.error("Provide --smoke-test, --spec, or (--text/--input-file + --out-audio + --out-timestamps)")

    voice = args.voice or "en-US-AndrewNeural"
    process_track(
        text,
        Path(args.out_audio),
        Path(args.out_timestamps),
        voice,
        "+0%",
        "+0Hz",
        model,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
