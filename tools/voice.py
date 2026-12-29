"""Svenska Rallyt: the game's own voice (js/codriver.js), recorded with Piper (https://github.com/OHF-Voice/piper1-gpl).

Run through `npm run voice` (tools/voice.js), which asks the game itself for every line there is to say and hands them
to this script as JSON: {"nl": {"co": [...], "story": [...]}, ...}. Per language and kind it speaks each line, lays them
one after the other with a pause between them in one file (vendor/voice/co-nl.mp3, story-nl.mp3 ...), and writes where
each line starts and how long it lasts to vendor/voice/voice.json, by voiceId(): the same hash of the text as the game.

Needs: pip install piper-tts numpy, and ffmpeg. The voices are downloaded from Hugging Face (rhasspy/piper-voices) into
tools/.voices/ (not in git); which one per language is VOICES below, with its licence in vendor/voice/README.md.
"""
import json, os, subprocess, sys, urllib.request, wave
import numpy as np
from piper import PiperVoice, SynthesisConfig

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "tools", ".voices")
HF = "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/"
# per language: the voice (its path on Hugging Face), the speaker, and how fast: the co-driver quick, the narrator calm
VOICES = {
    "nl": {"voice": "nl/nl_NL/pim/medium/nl_NL-pim-medium", "speaker": None},
    "en": {"voice": "en/en_GB/cori/high/en_GB-cori-high", "speaker": None},
    "sv": {"voice": "sv/sv_SE/nst/medium/sv_SE-nst-medium", "speaker": None},
}
SPEED = {"co": 1.2, "story": 1.0}
GAP = 0.35  # seconds of silence between two lines in a file: room for the MP3 coder's few milliseconds either way
RATE = 22050


def voice_id(text):  # voiceId() in js/codriver.js
    h = 0x811C9DC5
    for ch in text.strip().encode("utf-16-le").decode("utf-16-le"):
        for unit in ([ord(ch)] if ord(ch) < 0x10000 else [0xD800 + ((ord(ch) - 0x10000) >> 10), 0xDC00 + ((ord(ch) - 0x10000) & 0x3FF)]):
            h ^= unit
            h = (h * 0x01000193) & 0xFFFFFFFF
    digits, out = "0123456789abcdefghijklmnopqrstuvwxyz", ""
    while True:
        h, r = divmod(h, 36)
        out = digits[r] + out
        if not h:
            return out


def model(name):
    os.makedirs(CACHE, exist_ok=True)
    local = os.path.join(CACHE, os.path.basename(name))
    for ext in (".onnx", ".onnx.json"):
        if not os.path.exists(local + ext):
            print("downloading", name + ext, file=sys.stderr)
            urllib.request.urlretrieve(HF + name + ext, local + ext + ".part")
            os.replace(local + ext + ".part", local + ext)
    return PiperVoice.load(local + ".onnx")


def speak(v, text, speed, speaker):
    cfg = SynthesisConfig(speaker_id=speaker, length_scale=1 / speed)
    chunks = [c.audio_float_array for c in v.synthesize(text, syn_config=cfg)]
    a = np.concatenate(chunks) if chunks else np.zeros(1, np.float32)
    rate = v.config.sample_rate
    if rate != RATE:  # all files at one rate
        a = np.interp(np.arange(0, len(a), rate / RATE), np.arange(len(a)), a).astype(np.float32)
    # trim the silence at both ends, keep 30 ms
    loud = np.nonzero(np.abs(a) > 0.01)[0]
    if len(loud):
        a = a[max(0, loud[0] - int(0.03 * RATE)) : loud[-1] + int(0.03 * RATE)]
    return a


def main(lines_file, out_dir):
    lines = json.load(open(lines_file, encoding="utf-8"))
    book = {"rate": RATE, "voices": {}}
    for lang, kinds in lines.items():
        cfg = VOICES[lang]
        v = model(cfg["voice"])
        book["voices"][lang] = os.path.basename(cfg["voice"])
        book[lang] = {}
        for kind, texts in kinds.items():
            gap = np.zeros(int(GAP * RATE), np.float32)
            parts, at, where = [gap], GAP, {}
            for text in texts:
                a = speak(v, text, SPEED[kind], cfg["speaker"])
                where[voice_id(text)] = [round(at, 3), round(len(a) / RATE, 3)]
                parts += [a, gap]
                at += len(a) / RATE + GAP
            pcm = (np.clip(np.concatenate(parts), -1, 1) * 32767).astype("<i2")
            tmp = os.path.join(out_dir, f"{kind}-{lang}.wav")
            with wave.open(tmp, "wb") as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(pcm.tobytes())
            mp3 = os.path.join(out_dir, f"{kind}-{lang}.mp3")
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "40k", mp3], check=True)
            os.remove(tmp)
            book[lang][kind] = where
            print(f"{mp3}: {len(texts)} lines, {at:.0f} s", file=sys.stderr)
    with open(os.path.join(out_dir, "voice.json"), "w", encoding="utf-8") as f:
        json.dump(book, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
