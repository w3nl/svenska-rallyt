"""Svenska Rallyt: the game's own voice (js/codriver.js), recorded with Piper (https://github.com/OHF-Voice/piper1-gpl).

Run through `npm run voice` (tools/voice.js), which asks the game itself for every line there is to say and hands them
to this script as JSON: {"nl": {"co": [...], "story": [...]}, ...}. Per language and kind it speaks each line, lays them
one after the other with a pause between them in one file (vendor/voice/co-nl.mp3, story-nl.mp3 ...), and writes where
each line starts and how long it lasts to vendor/voice/voice.json, by voiceId(): the same hash of the text as the game.

Needs: pip install piper-tts numpy, and ffmpeg. The voices are downloaded from Hugging Face (rhasspy/piper-voices) into
tools/.voices/ (not in git); which ones per language are VOICES below, with its licence in vendor/voice/README.md.
"""
import json, os, re, subprocess, sys, time, urllib.error, urllib.request, wave
import numpy as np
from piper import PiperVoice, SynthesisConfig

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "tools", ".voices")
HF = "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/"
# per language the voices to pick from in the settings, the first the default: `id` (in the file names and the
# settings), `name` (shown), and the voice's path on Hugging Face; licences in vendor/voice/README.md
VOICES = {
    "nl": [
        {"id": "pim", "name": "Pim", "voice": "nl/nl_NL/pim/medium/nl_NL-pim-medium"},
        {"id": "ronnie", "name": "Ronnie", "voice": "nl/nl_NL/ronnie/medium/nl_NL-ronnie-medium"},
        {"id": "nathalie", "name": "Nathalie", "voice": "nl/nl_BE/nathalie/medium/nl_BE-nathalie-medium"},
    ],
    "en": [
        {"id": "cori", "name": "Cori", "voice": "en/en_GB/cori/high/en_GB-cori-high"},
        {"id": "alba", "name": "Alba", "voice": "en/en_GB/alba/medium/en_GB-alba-medium"},
        {"id": "north", "name": "Northern", "voice": "en/en_GB/northern_english_male/medium/en_GB-northern_english_male-medium"},
    ],
    "sv": [
        {"id": "nst", "name": "NST", "voice": "sv/sv_SE/nst/medium/sv_SE-nst-medium"},
    ],
}
# names a language's voice reads wrongly, written so that it says them right (the game's text and its hash stay as they are)
SPOKEN = {"en": {"Ove": "Oover", "Rune": "Roona"}}
SPEED = {"co": 1.2, "story": 1.0, "trip": 1.0, "van": 1.0}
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


def spoken(lang, text):
    for name, sound in SPOKEN.get(lang, {}).items():
        text = re.sub(rf"\b{name}\b", sound, text)
    return text


def model(name):
    os.makedirs(CACHE, exist_ok=True)
    local = os.path.join(CACHE, os.path.basename(name))
    for ext in (".onnx", ".onnx.json"):
        if not os.path.exists(local + ext):
            print("downloading", name + ext, file=sys.stderr)
            for n in range(6):  # Hugging Face asks to wait now and then (429)
                try:
                    urllib.request.urlretrieve(HF + name + ext, local + ext + ".part")
                    break
                except urllib.error.HTTPError as e:
                    if e.code != 429 or n == 5:
                        raise
                    time.sleep(20 * (n + 1))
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


def main(lines_file, out_dir, only):  # only: just these kinds (none: all of them); the others stay as they are
    lines = json.load(open(lines_file, encoding="utf-8"))
    old = json.load(open(os.path.join(out_dir, "voice.json"), encoding="utf-8")) if only else {}
    book = {"rate": RATE, "voices": {}}
    made = set()
    for lang, kinds in lines.items():
        book["voices"][lang] = [{"id": c["id"], "name": c["name"]} for c in VOICES[lang]]
        book[lang] = {}
        for cfg in VOICES[lang]:
            v = model(cfg["voice"])
            book[lang][cfg["id"]] = {}
            for kind, texts in kinds.items():
                if only and kind not in only:
                    book[lang][cfg["id"]][kind] = old[lang][cfg["id"]][kind]
                    made.add(f"{kind}-{lang}-{cfg['id']}.mp3")
                    continue
                gap = np.zeros(int(GAP * RATE), np.float32)
                parts, at, where = [gap], GAP, {}
                for text in texts:
                    a = speak(v, spoken(lang, text), SPEED[kind], cfg.get("speaker"))
                    where[voice_id(text)] = [round(at, 3), round(len(a) / RATE, 3)]
                    parts += [a, gap]
                    at += len(a) / RATE + GAP
                pcm = (np.clip(np.concatenate(parts), -1, 1) * 32767).astype("<i2")
                name = f"{kind}-{lang}-{cfg['id']}"
                tmp = os.path.join(out_dir, name + ".wav")
                with wave.open(tmp, "wb") as w:
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(pcm.tobytes())
                mp3 = os.path.join(out_dir, name + ".mp3")
                made.add(name + ".mp3")
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "40k", mp3], check=True)
                os.remove(tmp)
                book[lang][cfg["id"]][kind] = where
                print(f"{mp3}: {len(texts)} lines, {at:.0f} s", file=sys.stderr)
    for f in os.listdir(out_dir):  # the files of voices that are no longer there
        if f.endswith(".mp3") and f not in made:
            os.remove(os.path.join(out_dir, f))
    with open(os.path.join(out_dir, "voice.json"), "w", encoding="utf-8") as f:
        json.dump(book, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
