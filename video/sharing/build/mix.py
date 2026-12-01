"""Chatmule film 2 (sharing a chat): mixes the voice-over, the song and the sound effects into sharing/audio/mix.wav. Never plays audio.
  <voicelab>/.venv/bin/python -I sharing/build/mix.py     (run from the video folder)
The song is cut as in film 1 (song 0-9.15 s, then from 55.125 s), and the two bars from 55.125 to 59.45 s play REPEATS + 1 times:
the song repeats them almost exactly (onsets correlate 0.82 at a 4.325 s lag; a single bar does not loop). The full section
therefore lands at LIFT (39.44 s in draft 3), just after the voice ends.
"""
import json, subprocess
from pathlib import Path
import numpy as np

R, CUT_A, CUT_B, BARS2, REPEATS = 48000, 9.150, 55.125, 4.325, 4
LIFT = CUT_A + REPEATS * BARS2 + (72.436 - CUT_B); END = round(LIFT + 7.5, 2)  # 7.5 s after the lift: the stamp, the mule and the small print
V = Path("sharing/voice/takes/adam"); OUT = Path("sharing/audio"); OUT.mkdir(exist_ok=True); words = json.loads((V / "words.json").read_text())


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
x = int(0.03 * R); music = np.zeros_like(mix); pos = 0
for s0, s1 in [(0, CUT_A)] + [(CUT_B, CUT_B + BARS2)] * REPEATS + [(CUT_B, CUT_B + END)]:  # 30 ms crossfade at each cut
    p = song[int(s0 * R):int(s1 * R) + x].copy()
    if s0: p[:x] *= np.linspace(0, 1, x)[:, None]
    p[-x:] *= np.linspace(1, 0, x)[:, None]; p = p[:len(music) - pos]; music[pos:pos + len(p)] += p; pos += len(p) - x
    if pos >= len(music): break
bed = VOICE * db(-17) / rms(music[int(1.2 * R):int(voice_end * R)]); full = VOICE * db(-3.5) / rms(music[int(LIFT * R):int((LIFT + 6) * R)])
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

first_w = lambda n, rx: next(w for w in words if w["line"] == n and rx in w["word"])["start"]
start_of = lambda n: first(n) - 0.3  # each picture arrives 0.3 s before its line (film.html)
# Every sound belongs to something the viewer sees (Adam, 2026-12-01): no page turn where no page turns.
# 1. Hook: the crate slams down and papers spill; ".zip" is stamped on it.
cue("crate", 0.1, -6, fade(sfx("crate", dur=0.5), 0, 0.3))  # short, so its tail does not cover "You wanted one chat"
cue("paper-rustle", 0.3, -22, fade(sfx("paper-rustle", dur=1.0), 0.1, 0.6))
cue("wind-desert", 0, -24, fade(sfx("wind-desert", 4, 3.4, trim=False), 0.2, 1.2))
cue("stamp", first_w(1, "zip") - 0.04, -13, fade(sfx("stamp", dur=0.5), 0, 0.2))
# 2. The tape rewinds.
cue("rewind", first_w(2, "Rewind") + 0.4, -14, fade(sfx("rewind", dur=1.05), 0.02, 0.25))
# 3. Post office: a quiet room with a clock, and the one sheet slid across the counter.
cue("room-clock", first(3) - 0.35, -24, fade(sfx("room-clock", 2, 2.2, trim=False), 0.15, 0.5))
cue("paper-slide", first_w(3, "one") - 0.1, -17, fade(sfx("paper-slide", dur=0.9), 0, 0.3))
# 4. The sheet is nailed to the notice board.
cue("hammer", first_w(4, "link") + 0.02, -13, fade(sfx("hammer", dur=0.3), 0, 0.12))
# 5. The crowd murmurs; on the roof the sheet is folded and thrown, and caught in the street.
cue("crowd", first(5) - 0.25, -21, fade(sfx("crowd", 3, 2.6, trim=False), 0.3, 0.8))
cue("paper-fold", first_w(5, "pass") - 0.45, -17, fade(sfx("paper-fold", dur=0.5), 0, 0.15))
cue("throw", first_w(5, "pass") + 0.05, -14, fade(sfx("throw", dur=0.9), 0, 0.3))
cue("paper-slide", start_of(6) - 0.15, -18, fade(sfx("paper-slide", dur=0.3), 0, 0.12))
# 6. The empty drawer: only dusty wind.
cue("wind-cactus", start_of(6) + 0.1, -23, fade(sfx("wind-cactus", dur=2.2, trim=False), 0.3, 0.9))
# 7. The export button is clicked. 8. The email arrives with a ding, then the crate lands again.
cue("ricochet", first_w(7, "export") - 0.08, -11, fade(sfx("ricochet", 0.25, 1.0, trim=False), 0.01, 0.3))  # a western shot and ricochet on the click: the story is a western (Adam, 2026-12-01)
cue("throw", first_w(8, "email") - 0.6, -15, fade(sfx("throw", dur=0.8), 0, 0.3))  # the email arrives as a paper plane, like the link did
cue("crate", first_w(8, "zip") - 0.02, -12, fade(sfx("crate", dur=0.45), 0, 0.25))
cue("stamp", first_w(8, "zip") + 0.02, -14, fade(sfx("stamp", dur=0.5), 0, 0.2))
# 9. The sledgehammer swings and cracks the nut.
cue("swing", first_w(9, "crack") - 0.3, -12, fade(sfx("swing", dur=0.6), 0, 0.15))
cue("impact-punch", first_w(9, "crack") + 0.02, -7, fade(sfx("impact-punch", dur=1.2), 0, 0.5))  # the hook hit from the Parival promo film, on the camera shake (Adam, 2026-12-01)
# 10. The badge pops into the browser bar; the sign is nailed up with two knocks.
cue("pop", first_w(10, "Chatmule") + 0.02, -13, fade(sfx("pop", dur=0.3), 0, 0.08))
cue("hammer", first_w(10, "Chatmule") + 0.42, -13, fade(sfx("hammer", dur=0.28), 0, 0.1))
cue("hammer", first_w(10, "Chatmule") + 0.68, -15, fade(sfx("hammer", dur=0.28), 0, 0.1))
# 11. A click opens the popup; the chat folds into a file. 12. A click flips it to PDF; it flies into Obsidian, which chimes.
cue("mouse", first_w(11, "Chatmule") - 0.1, -12, fade(sfx("mouse", dur=0.25), 0, 0.05))
cue("paper-slide", first_w(11, "as") + 0.1, -16, fade(sfx("paper-slide", dur=0.7), 0, 0.25))
cue("mouse", first_w(12, "PDF") - 0.1, -13, fade(sfx("mouse", dur=0.25), 0, 0.05))
cue("whoosh", first_w(12, "Obsidian") + 0.05, -18, fade(sfx("whoosh", dur=0.6), 0, 0.2))
cue("bell", first_w(12, "Obsidian") + 0.55, -16, fade(sfx("bell", dur=1.4), 0, 0.8))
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
subprocess.run(["ffmpeg", "-nostdin", "-y", "-v", "error"] + src + ["-af", f"volume={gain:.2f}dB,alimiter=limit=0.72:attack=3:release=60:level=0", "-ar", str(R), str(OUT / "mix.wav")], input=raw, check=True)
print("loudness now", lufs(["-i", str(OUT / "mix.wav")]), "LUFS")
(OUT / "cues.json").write_text(json.dumps(dict(end=END, lift=round(LIFT, 3), voice_end=voice_end, cues=sorted(cues)), indent=1))
print("LIFT", round(LIFT, 3), "voice ends", voice_end, "peak before limit", round(float(peak), 2)); [print(c) for c in sorted(cues)]
