"""Finds where each mixer sound sits inside its word recording.

The mixer says a sound on its own ("sh", "ee", "at"), cut out of a real
recording of a word that has it ("ship", "tree", "cat"). This script looks at
each recording and writes the start and end of the sound, in seconds, to
tests/v2/recordings/cuts.json. make-sounds.mjs then cuts the clips from there.

Run:  python3 -I tests/v2/find-cuts.py [--pictures DIR]
With --pictures it also draws each word's spectrogram with the cut marked,
to check the cuts by eye. A cut that comes out wrong can be fixed by hand in
cuts.json; this script keeps hand-fixed entries ("hand": true).
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
REC = ROOT / "recordings"
RATE = 16000
HOP = 160  # 10 ms
WIN = 480  # 30 ms

# What part of the word is the sound:
#   start   the voiceless noise before the voice starts (sh in ship)
#   glide   the start of the word through the first bit of the vowel (wh in whale, qu in queen)
#   end     after the voice stops (ck in duck)
#   nasal   the quiet voiced tail (ng in ring)
#   vowel   the loud middle of the voice (ee in tree)
#   voiced  all of the voice (ar in car, er in her)
#   rime    from the vowel to the end of the word (at in cat)
#   whole   the whole word (on, egg)
RULES = {
    "ship": "start", "chip": "start", "thumb": "start", "phone": "start",
    "whale": "glide", "queen": "glide", "duck": "end", "ring": "nasal",
    "tree": "vowel", "sea": "vowel", "moon": "vowel", "blue": "vowel", "rain": "vowel", "day": "vowel",
    "boat": "vowel", "cow": "vowel", "out": "vowel", "coin": "vowel", "boy": "vowel", "saw": "vowel", "pie": "vowel",
    "car": "voiced", "fork": "voiced", "her": "voiced", "bird": "voiced", "fur": "voiced",
    "on": "whole", "egg": "whole",
}
for w in "cat van jam cap bag crab pin sit pig lip swim mop dog hot cup sun bug nut bus ten wet bed".split():
    RULES[w] = "rime"


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


GLIDES = {"cow", "out", "coin", "boy", "pie", "day", "rain", "boat"}  # vowels that slide: keep all of the slide


def frames(x):
    n = max(1, (len(x) - WIN) // HOP + 1)
    rms, voiced, band = np.zeros(n), np.zeros(n, dtype=bool), np.zeros(n)
    freqs = np.fft.rfftfreq(WIN, 1 / RATE)
    mid = (freqs >= 500) & (freqs <= 3000)  # where vowels are loud and m, n, b are not
    lo, hi = RATE // 400, RATE // 70  # pitch from 70 to 400 Hz
    for i in range(n):
        f = x[i * HOP:i * HOP + WIN]
        rms[i] = np.sqrt(np.mean(f * f))
        band[i] = np.sqrt(np.sum(np.abs(np.fft.rfft(f * np.hanning(WIN)))[mid] ** 2))
        f = f - f.mean()
        e = np.dot(f, f)
        if e <= 0:
            continue
        ac = np.correlate(f, f, "full")[WIN - 1:]
        voiced[i] = ac[lo:hi].max() / e > 0.45
    top = rms.max() or 1
    voiced &= rms > 0.04 * top
    for a, b in runs(~voiced):  # close short gaps in the voice
        if 0 < a and b < n and b - a <= 3:
            voiced[a:b] = True
    return rms / top, voiced, band / (band.max() or 1)


def runs(mask):
    """The [start, end) frame runs where mask is true."""
    out, start = [], None
    for i, v in enumerate(list(mask) + [False]):
        if v and start is None:
            start = i
        elif not v and start is not None:
            out.append((start, i))
            start = None
    return out


def cut(word, x):
    rms, voiced, band = frames(x)
    n = len(rms)
    sound = np.nonzero(rms > 0.02)[0]
    first, last = (sound[0], sound[-1] + 1) if len(sound) else (0, n)
    vr = [r for r in runs(voiced) if r[1] - r[0] >= 4]  # at least 40 ms
    v0, v1 = (max(vr, key=lambda r: rms[r[0]:r[1]].sum())) if vr else (first, last)
    peak = v0 + int(np.argmax(rms[v0:v1]))
    rule = RULES[word]
    if rule == "start":
        weak = np.nonzero(rms[:v0] > 0.006)[0]
        a, b = (weak[0] if len(weak) else first), v0
    elif rule == "glide":
        a, b = first, min(v1, v0 + 14)
    elif rule == "end":  # the click after the closure, without the silence before it
        quiet = next((i for i in range(v1, last) if rms[i] < 0.03), v1)  # the closure
        burst = quiet + int(np.argmax(rms[quiet:last])) if last > quiet else v1
        a, b = max(v1, burst - 2), min(last, burst + 14)
    elif rule == "nasal":
        after = [i for i in range(peak, v1) if rms[i] < 0.45 * rms[peak]]
        a, b = (after[0] if after else (peak + v1) // 2), v1
    elif rule == "vowel":
        # The voice finder can miss most of a vowel, the vowel band does not; but it starts
        # no earlier than the first voice, so the noise of "tr" in tree stays out.
        on = int(np.argmax(voiced)) if voiced.any() else 0
        top = on + int(np.argmax(band[on:]))
        loud = band >= (0.12 if word in GLIDES else 0.3) * band[top]
        loud[:on] = False
        a, b = next(r for r in runs(loud) if r[0] <= top < r[1])
    elif rule == "voiced":
        loud = np.nonzero(band[v0:v1] >= 0.12 * band[v0:v1].max())[0]
        a, b = v0 + loud[0], v0 + loud[-1] + 1
    elif rule == "rime":
        rise = [i for i in range(v0, peak + 1) if rms[i] >= 0.45 * rms[peak]]
        a, b = max(v0, rise[0] - 1), last
    else:
        a, b = first, last
    a, b = int(a), int(max(b, a + 4))
    return round(a * HOP / RATE, 3), round((b * HOP + WIN) / RATE, 3), rms, voiced


def picture(word, x, t0, t1, out):
    from PIL import Image, ImageDraw
    nfft, hop = 512, 80
    win = np.hanning(nfft)
    cols = [np.abs(np.fft.rfft(win * x[i:i + nfft]))[:256] for i in range(0, max(1, len(x) - nfft), hop)]
    s = 20 * np.log10(np.array(cols).T + 1e-6)
    s = np.clip((s - (s.max() - 70)) / 70, 0, 1)[::-1]
    img = Image.fromarray((s * 255).astype(np.uint8)).convert("RGB").resize((max(1, s.shape[1]) * 2, 256))
    d = ImageDraw.Draw(img)
    for t in (t0, t1):
        px = int(t * RATE / hop * 2)
        d.line([(px, 0), (px, 255)], fill=(255, 60, 60), width=2)
    d.text((4, 4), f"{word} [{RULES[word]}] {t0:.2f}-{t1:.2f}", fill=(255, 255, 0))
    img.save(out / f"{word}.png")


def main():
    pics = Path(sys.argv[sys.argv.index("--pictures") + 1]) if "--pictures" in sys.argv else None
    if pics:
        pics.mkdir(parents=True, exist_ok=True)
    path = REC / "cuts.json"
    old = json.loads(path.read_text()) if path.exists() else {}
    cuts = {}
    for word in RULES:
        src = REC / f"{word}.ogg"
        if not src.exists():
            continue
        x = load(src)
        if old.get(word, {}).get("hand"):
            cuts[word] = old[word]
            t0, t1 = old[word]["from"], old[word]["to"]
        else:
            t0, t1, _, _ = cut(word, x)
            cuts[word] = {"from": t0, "to": t1, "part": RULES[word]}
        print(f"{word:6} {RULES[word]:7} {t0:.3f} - {t1:.3f}  ({(t1 - t0) * 1000:.0f} ms of {len(x) / RATE:.2f} s)")
        if pics:
            picture(word, x, t0, t1, pics)
    path.write_text(json.dumps(cuts, indent=1) + "\n")


if __name__ == "__main__":
    main()
