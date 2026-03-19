"""
One-time setup: record your voice and clone it with ElevenLabs.

After running this script you will receive a VOICE_ID.
Add it to your .env file, then run voice_bot.py.

Tips for good cloning quality:
  - Record in a quiet room with minimal background noise.
  - Speak naturally — read a passage aloud, describe your day, tell a story.
  - Aim for at least 60 seconds of clean speech total across all samples.
  - ElevenLabs works best with 1–5 minutes of audio.
"""

import glob
import os
import sys
import time

import numpy as np
import sounddevice as sd
import soundfile as sf
from dotenv import load_dotenv
from elevenlabs.client import ElevenLabs

load_dotenv()

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY", "")
RECORD_SAMPLERATE = 44_100  # Higher sample rate → better upload quality


# ── Recording ─────────────────────────────────────────────────────────────────

def record_sample(duration: int, filename: str) -> str:
    """Record `duration` seconds and save to `filename`. Returns the path."""
    print(f"\nStarting in 3 s — speak naturally for {duration} s.")
    for i in range(3, 0, -1):
        print(f"  {i}…", end=" ", flush=True)
        time.sleep(1)
    print("\n🎤  Recording …", flush=True)

    audio = sd.rec(
        int(duration * RECORD_SAMPLERATE),
        samplerate=RECORD_SAMPLERATE,
        channels=1,
        dtype="float32",
    )

    for elapsed in range(duration):
        remaining = duration - elapsed
        print(f"\r  [{elapsed:>3}s / {duration}s]  {'█' * (elapsed * 20 // duration):<20}", end="", flush=True)
        time.sleep(1)
    sd.wait()

    print(f"\r  Recording complete.{' ' * 40}")
    sf.write(filename, audio, RECORD_SAMPLERATE)
    print(f"  Saved → {filename}")
    return filename


# ── Cloning ───────────────────────────────────────────────────────────────────

def clone_voice(sample_files: list[str], name: str) -> str:
    """Upload samples to ElevenLabs Instant Voice Cloning. Returns voice_id."""
    client = ElevenLabs(api_key=ELEVENLABS_API_KEY)

    print(f"\nUploading {len(sample_files)} sample(s) to ElevenLabs …")
    handles = [open(f, "rb") for f in sample_files]
    try:
        voice = client.voices.add(
            name=name,
            files=handles,
            description="Cloned voice created with clone_voice.py",
        )
    finally:
        for h in handles:
            h.close()

    voice_id = voice.voice_id
    print(f"\n✅  Voice '{name}' created!")
    print(f"   Voice ID : {voice_id}")
    print("\nAdd the following line to your .env file:")
    print(f"\n   VOICE_ID={voice_id}\n")
    return voice_id


# ── Interactive playback test ─────────────────────────────────────────────────

def play_sample(filename: str) -> None:
    """Play back a recorded sample so the user can review it."""
    audio, sr = sf.read(filename, dtype="float32")
    print(f"  Playing {filename} ({len(audio) / sr:.1f}s) …", end=" ", flush=True)
    sd.play(audio, samplerate=sr)
    sd.wait()
    print("done.")


# ── Main ──────────────────────────────────────────────────────────────────────

def main() -> None:
    if not ELEVENLABS_API_KEY:
        print("Error: ELEVENLABS_API_KEY is not set in .env")
        sys.exit(1)

    print("╔══════════════════════════════════════╗")
    print("║  Voice Cloning Setup — ElevenLabs IVC ║")
    print("╚══════════════════════════════════════╝")
    print("\nThis script will record your voice and upload it to ElevenLabs")
    print("to create an Instant Voice Clone (IVC).\n")

    # Re-use any previously recorded samples
    existing = sorted(glob.glob("voice_sample_*.wav"))
    if existing:
        print(f"Found existing samples: {existing}")
        if input("Use these files? (y/n): ").strip().lower() == "y":
            name = input("Voice name (ENTER = 'My Voice'): ").strip() or "My Voice"
            clone_voice(existing, name)
            return

    # Record new samples
    samples: list[str] = []
    for i in range(1, 6):
        print(f"\n{'─' * 40}")
        print(f"Sample {i} of up to 5")
        print("─" * 40)

        duration_str = input("Duration in seconds [30–120, ENTER = 60]: ").strip()
        duration = int(duration_str) if duration_str.isdigit() else 60
        duration = max(10, min(120, duration))

        filename = f"voice_sample_{i}.wav"
        samples.append(record_sample(duration, filename))

        # Let the user review the recording
        if input("\nPlay it back to review? (y/n): ").strip().lower() == "y":
            play_sample(filename)
            if input("Re-record this sample? (y/n): ").strip().lower() == "y":
                os.remove(filename)
                samples.pop()
                i -= 1  # retry same index (loop will increment)
                continue

        if i < 5 and input("\nRecord another sample? (y/n): ").strip().lower() != "y":
            break

    if not samples:
        print("No samples recorded. Exiting.")
        sys.exit(1)

    name = input("\nName for your cloned voice (ENTER = 'My Voice'): ").strip() or "My Voice"
    clone_voice(samples, name)


if __name__ == "__main__":
    main()
