"""Chatmule launch film: mixes the voice-over, the song and the sound effects into audio/mix.wav. Never plays audio.
  <voicelab>/.venv/bin/python -I build/mix.py     (run from the video folder)
The song is cut once so its quiet intro plays twice under the voice and its full section enters as the voice ends:
film 0-9.15 s is the song's 0-9.15 s, then the song continues from 55.125 s (the same intro, one repeat later).
Its full section, at 72.436 s in the song, therefore lands at LIFT = 26.461 s in the film."""
import json, subprocess
from pathlib import Path
import numpy as np

R, END, CUT_A, CUT_B = 48000, 34.5, 9.150, 55.125
LIFT = CUT_A + (72.436 - CUT_B)
V = Path("voice/takes/adam"); words = json.loads((V / "words.json").read_text())


def load(path, mono=False):
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-ac", "2", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    return a.mean(axis=1, keepdims=True).repeat(2, axis=1) if mono else a


def rms(a): return float(np.sqrt((a ** 2).mean()) + 1e-9)
def db(x): return 10 ** (x / 20)
def fade(a, i=0.01, o=0.05):
    a = a.copy(); ni, no = int(i * R), int(o * R)
    if ni: a[:ni] *= np.linspace(0, 1, ni)[:, None]
    if no: a[-no:] *= np.linspace(1, 0, no)[:, None]
    return a


mix = np.zeros((int(END * R), 2), np.float32)
def put(a, at, gain=1.0):
    i = int(at * R); a = a[:max(0, len(mix) - i)]; mix[i:i + len(a)] += a * gain


def tame_bursts(v, flag=12.5, to=11.0, most=8.0):
    """The "ch" in chat and the "G" in Gemini hit 5 to 9 dB harder above 2.5 kHz than the voice's "s" sounds and crack on phone
    speakers (Adam, 2026-11-30). Only the 2.5-9 kHz band of those word onsets is turned down: onsets more than `flag` dB above the typical onset go down to `to` dB above it."""
    x = v[:, 0].astype(np.float64); f = np.fft.rfftfreq(len(x), 1 / R); X = np.fft.rfft(x)
    hi = np.fft.irfft(X * ((f > 2500) & (f < 9000)), len(x)); n, hop = int(0.03 * R), int(0.005 * R)
    lev = lambda k: 10 * np.log10((hi[k:k + n] ** 2).sum() + 1e-12)
    peaks = []
    for w in words:
        i = int((w["start"] - 0.06) * R); k = max(range(i, i + int(0.2 * R), hop), key=lev); peaks.append((lev(k), k))
    mid = np.median([p for p, _ in peaks]); limit = mid + to; gain = np.ones(len(x))
    for p, k in peaks:
        if p <= mid + flag: continue
        g = 10 ** (-min(p - limit, most) / 20); a, b, r = k - int(0.03 * R), k + n + int(0.03 * R), int(0.015 * R)
        env = np.ones(len(x)); env[a:b] = g; env[a - r:a] = np.linspace(1, g, r); env[b:b + r] = np.linspace(g, 1, r); gain = np.minimum(gain, env)
        print(f"burst at {k / R:.2f} s ({[w['word'] for w in words if abs(w['start'] + 0.07 - k / R) < 0.13][0]}) turned down {min(p - limit, most):.1f} dB")
    y = (x - hi + hi * gain).astype(np.float32)
    return np.stack([y, y], axis=1)


# Voice: the level every other sound is set against.
vo = tame_bursts(load(V / "vo.wav", mono=True)); loud = np.abs(vo[:, 0]) > 0.02; VOICE = rms(vo[loud]); put(vo, 0)
voice_end = max(w["end"] for w in words)

# Song: one cut on the bar, 30 ms crossfade, then a level that rises when the voice has finished.
song = load("audio/music/positive_sound-spaghetti-western-491538.mp3")
x = int(0.03 * R); a = song[:int(CUT_A * R) + x].copy(); b = song[int(CUT_B * R):int(CUT_B * R) + int((END - CUT_A) * R)].copy()
a[-x:] *= np.linspace(1, 0, x)[:, None]; b[:x] *= np.linspace(0, 1, x)[:, None]
music = np.zeros_like(mix); music[:len(a)] += a; music[len(a) - x:len(a) - x + len(b)] += b[:len(music) - len(a) + x]
bed = VOICE * db(-15) / rms(music[int(1.2 * R):int(voice_end * R)]); full = VOICE * db(-3.5) / rms(music[int(LIFT * R):int((LIFT + 6) * R)])
t = np.arange(len(music)) / R
g = np.interp(t, [0, voice_end - 0.15, LIFT + 0.05, END - 1.7, END - 0.1, END], [bed, bed, full, full, 0, 0])
mix += music * g[:, None]


def sfx(name, start=0.0, dur=None, trim=True):
    a = load(f"audio/sfx/{name}.mp3"); a = a[int(start * R):]
    if trim:  # start at the first sound, 5 ms before it passes a tenth of the peak
        k = np.argmax(np.abs(a).max(axis=1) > 0.1 * np.abs(a).max()); a = a[max(0, k - int(0.005 * R)):]
    return a[:int(dur * R)] if dur else a


def level(a, rel):  # peak-loudness match: the loudest 100 ms sits rel dB from the voice
    n = int(0.1 * R); pk = max(rms(a[i:i + n]) for i in range(0, max(1, len(a) - n), n // 2))
    return VOICE * db(rel) / pk


first = lambda n, rx=None: next(w for w in words if w["line"] == n and (rx is None or rx in w["word"]))["start"]
last = lambda n: [w for w in words if w["line"] == n][-1]["start"]
cues = []
def cue(name, at, rel, a): put(a, at, level(a, rel)); cues.append((round(at, 2), name, rel))

# The opening: desert wind and a tumbleweed before the song's first note (1.09 s), and a stamp as WANTED lands.
w = fade(sfx("wind-desert", 4, 5.6, trim=False), 0.25, 2.2); cue("wind-desert", 0, -17, w)
tw = load("audio/sfx/tumbleweed-road.mp3"); n = 4 * R; best = max(range(0, min(len(tw), 120 * R) - n, R), key=lambda i: rms(tw[i:i + n]))
cue("tumbleweed-road", 0, -15, fade(tw[best:best + int(4.6 * R)], 0.2, 2.0))
cue("stamp", 0.27, -5, fade(sfx("stamp", dur=0.7), 0, 0.2))
# The mule on the trail.
cue("hooves-steps", first(3) - 0.25, -19, fade(sfx("hooves-steps", dur=2.6), 0.3, 0.8))
# The demo: a click on each button, a page for the file, a bell when the note is in Obsidian.
cue("click", first(6, "file") - 0.1, -12, fade(sfx("click", dur=0.25), 0, 0.05))
cue("page-turn", first(6, "file") + 0.12, -13, fade(sfx("page-turn", dur=0.9), 0, 0.2))
cue("click", first(6, "Obsidian") - 0.08, -12, fade(sfx("click", dur=0.25), 0, 0.05))
cue("bell", first(6, "Obsidian") + 0.75, -15, fade(sfx("bell", dur=1.6), 0, 0.9))
# One stamp for each thing he will not do.
for n in (7, 8, 9): cue("stamp", last(n) + 0.05, -11, fade(sfx("stamp", dur=0.6), 0, 0.2))
# The stamp lands as the song lifts, and the mule answers.
cue("stamp", LIFT - 0.03, -7, fade(sfx("stamp", dur=0.7), 0, 0.2))
cue("mule", LIFT + 0.55, -4, fade(sfx("mule"), 0, 0.15))

peak = np.abs(mix).max(); mix *= min(1, 0.95 / peak)
raw = mix.astype(np.float32).tobytes()
# Two passes: measure the loudness, then set it to -14 LUFS with a limiter that keeps the true peak under -1 dB.
def lufs(args, data=None):
    err = subprocess.run(["ffmpeg", "-nostdin", "-v", "info", "-nostats"] + args + ["-af", "ebur128", "-f", "null", "-"], input=data, capture_output=True).stderr.decode()
    return float(err.split("I:")[-1].split("LUFS")[0])
src = ["-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-"]
gain = -14 - lufs(src, raw)
subprocess.run(["ffmpeg", "-nostdin", "-y", "-v", "error"] + src + ["-af", f"volume={gain:.2f}dB,alimiter=limit=0.72:attack=3:release=60:level=0", "-ar", str(R), "audio/mix.wav"], input=raw, check=True)
print("loudness now", lufs(["-i", "audio/mix.wav"]), "LUFS")
Path("audio/cues.json").write_text(json.dumps(dict(lift=round(LIFT, 3), voice_end=voice_end, cues=sorted(cues)), indent=1))
print("LIFT", round(LIFT, 3), "voice ends", voice_end, "peak before limit", round(float(peak), 2)); [print(c) for c in sorted(cues)]
