"""
Voice bot — listens to you, replies with Claude AI,
and speaks back using your own cloned ElevenLabs voice.

Prerequisites:
  1. Run clone_voice.py once to create your cloned voice and get a VOICE_ID.
  2. Fill in .env (copy from .env.example).
  3. pip install -r requirements.txt

Usage:
  python voice_bot.py
"""

import os
import sys
import tempfile
import threading
from pathlib import Path

import anthropic
import numpy as np
import sounddevice as sd
import soundfile as sf
from dotenv import load_dotenv
from elevenlabs import VoiceSettings
from elevenlabs.client import ElevenLabs
from faster_whisper import WhisperModel

load_dotenv()

# ── Configuration ─────────────────────────────────────────────────────────────

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY", "")
VOICE_ID = os.getenv("VOICE_ID", "")

# Whisper: "tiny" (fastest) | "base" | "small" | "medium" (most accurate)
WHISPER_MODEL_SIZE = os.getenv("WHISPER_MODEL", "base")
# ElevenLabs: "eleven_turbo_v2" (low latency) | "eleven_multilingual_v2" (best quality)
TTS_MODEL = os.getenv("TTS_MODEL", "eleven_turbo_v2")

RECORD_SAMPLERATE = 16_000   # Hz — Whisper works well at 16 kHz
TTS_SAMPLERATE = 22_050      # Hz — matches ElevenLabs pcm_22050 output

SYSTEM_PROMPT = (
    "You are a helpful voice assistant. Keep responses concise and conversational "
    "— 1 to 3 sentences unless the user explicitly asks for more detail. "
    "Avoid markdown formatting; plain prose only."
)


# ── Audio helpers ─────────────────────────────────────────────────────────────

def record_until_enter() -> np.ndarray:
    """Push-to-talk: streams from the microphone until the user presses ENTER."""
    print("\nPress ENTER to start recording …", end=" ", flush=True)
    input()

    frames: list[np.ndarray] = []
    stop_flag = threading.Event()

    def _callback(indata: np.ndarray, _frame_count: int, _time_info, _status):
        if not stop_flag.is_set():
            frames.append(indata.copy())

    print("🎤  Listening — press ENTER to send.", flush=True)
    with sd.InputStream(
        samplerate=RECORD_SAMPLERATE,
        channels=1,
        dtype="float32",
        callback=_callback,
    ):
        input()  # blocks until the user presses ENTER
    stop_flag.set()

    if not frames:
        return np.array([], dtype=np.float32)
    return np.concatenate(frames).flatten()


def transcribe(audio: np.ndarray, model: WhisperModel) -> str:
    """Convert a float32 audio array to text via faster-whisper."""
    if len(audio) < RECORD_SAMPLERATE * 0.3:
        return ""

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        sf.write(tmp.name, audio, RECORD_SAMPLERATE)
        tmp_path = tmp.name

    try:
        segments, _ = model.transcribe(
            tmp_path,
            beam_size=5,
            language="en",
            vad_filter=True,   # skip silent gaps
        )
        return " ".join(seg.text for seg in segments).strip()
    finally:
        Path(tmp_path).unlink(missing_ok=True)


# ── ElevenLabs TTS ────────────────────────────────────────────────────────────

def speak(text: str, el: ElevenLabs, voice_id: str) -> None:
    """Synthesise `text` with your cloned voice and play it immediately."""
    audio_bytes = b"".join(
        el.text_to_speech.convert(
            voice_id=voice_id,
            text=text,
            model_id=TTS_MODEL,
            output_format="pcm_22050",
            voice_settings=VoiceSettings(
                stability=0.5,
                similarity_boost=0.75,
                style=0.0,
                use_speaker_boost=True,
            ),
        )
    )
    # ElevenLabs PCM output is 16-bit signed integers → normalise to float32
    audio = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32_768.0
    sd.play(audio, samplerate=TTS_SAMPLERATE)
    sd.wait()


# ── Claude ────────────────────────────────────────────────────────────────────

def get_response(
    history: list[dict],
    client: anthropic.Anthropic,
) -> str:
    """Stream a reply from Claude and return the full text."""
    print("Thinking ", end="", flush=True)
    full = ""
    with client.messages.stream(
        model="claude-opus-4-6",
        max_tokens=512,
        system=SYSTEM_PROMPT,
        messages=history,
        thinking={"type": "adaptive"},
    ) as stream:
        for chunk in stream.text_stream:
            full += chunk
            print(".", end="", flush=True)
    print()
    return full


# ── Main ──────────────────────────────────────────────────────────────────────

def _check_env() -> None:
    missing = [
        name
        for name, val in [
            ("ANTHROPIC_API_KEY", ANTHROPIC_API_KEY),
            ("ELEVENLABS_API_KEY", ELEVENLABS_API_KEY),
            ("VOICE_ID", VOICE_ID),
        ]
        if not val
    ]
    if missing:
        for name in missing:
            print(f"Error: {name} is not set. Add it to your .env file.")
        sys.exit(1)


def main() -> None:
    _check_env()

    print("Loading Whisper model …")
    whisper = WhisperModel(WHISPER_MODEL_SIZE, device="cpu", compute_type="int8")

    anthropic_client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)
    el_client = ElevenLabs(api_key=ELEVENLABS_API_KEY)

    # Verify the voice exists
    try:
        all_voices = el_client.voices.get_all()
        found = any(v.voice_id == VOICE_ID for v in all_voices.voices)
        if not found:
            print(f"Warning: VOICE_ID '{VOICE_ID}' not found in your ElevenLabs account.")
            print("Run clone_voice.py first, or check the VOICE_ID in .env.")
    except Exception as exc:  # noqa: BLE001
        print(f"Warning: could not verify ElevenLabs voice: {exc}")

    print("\n╔═══════════════════════════════╗")
    print("║   Voice Bot — Your Own Voice  ║")
    print("╚═══════════════════════════════╝")
    print(f"Model   : claude-opus-4-6  |  TTS: {TTS_MODEL}")
    print(f"Voice ID: {VOICE_ID}")
    print("Say 'goodbye', 'quit', or press Ctrl+C to exit.\n")

    history: list[dict] = []

    try:
        while True:
            audio = record_until_enter()

            print("Transcribing …", end=" ", flush=True)
            user_text = transcribe(audio, whisper)

            if not user_text:
                print("(couldn't understand — try again)")
                continue

            print(f"\nYou: {user_text}")

            if user_text.strip().lower() in {"goodbye", "bye", "quit", "exit"}:
                farewell = "Goodbye! Talk to you soon."
                print(f"\nBot: {farewell}")
                speak(farewell, el_client, VOICE_ID)
                break

            history.append({"role": "user", "content": user_text})
            reply = get_response(history, anthropic_client)
            history.append({"role": "assistant", "content": reply})

            print(f"\nBot: {reply}")
            speak(reply, el_client, VOICE_ID)

    except KeyboardInterrupt:
        print("\n\nGoodbye!")


if __name__ == "__main__":
    main()
