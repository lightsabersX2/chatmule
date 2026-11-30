"""Chatmule launch film: pick the best checked take per line, join the voice-over with its pauses and write the line timeline.
The checks and the SMALL tone treatment follow adam-video/references/craft-voice.md. Never plays audio.
  <voicelab>/.venv/bin/python -I voice/join.py voice/takes/adam   -> vo.wav, vo.mp3, lines.json, checks.md in that folder"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

V = Path(sys.argv[1]); rows = json.loads((V / "takes.json").read_text()); R = 24000
LEAD = 0.3  # seconds of music before the first word
# Pause after each line, set so the last word lands where the song's full section enters (26.46 s in build/mix.py).
PAUSE = {1: 0.2, 2: 0.3, 3: 0.25, 4: 0.25, 5: 0.355, 6: 0.6, 7: 0.25, 8: 0.3, 9: 0.35, 10: 0.3, 11: 0.3}
FORCE = {5: "chatmule-05-seed42.wav", 11: "chatmule-11-seed47.wav"}  # line number -> file name, for Adam's picks by ear. Line 5: the "Google" in seed 3 sounded guttural (Adam, 2026-11-30)
# Line number -> (donor file, donor trim, donor from, donor to, cut from, cut to), in seconds of each file: the donor's stretch replaces the cut in the chosen take.
# Every edge sits in a silence between words. Line 5: Adam preferred "ChatGPT" as spoken in seed 3 (2026-11-30).
SPLICE = {5: ("chatmule-05-seed3.wav", (0.05, 4.0), 1.14, 1.92, 1.19, 2.125)}
SMALL = ("highpass=f=90,highpass=f=90,equalizer=f=300:t=o:w=1.2:g=-2,equalizer=f=3500:t=o:w=1.4:g=3,highshelf=f=8000:g=2,"
         "deesser=i=0.5:m=0.5:f=0.5,acompressor=threshold=-20dB:ratio=2:attack=8:release=120:makeup=1,"
         "agate=threshold=0.012:ratio=4:attack=5:release=120:range=0.05")
SHOW = {"This is Chat Mule.": "This is Chatmule.", "He fetches your chats from Chat G P T, Claude, Gemini, Grok, and Google AI Mode.": "He fetches your chats from ChatGPT, Claude, Gemini, Grok and Google AI Mode.",
        "Chatmule is one hundred percent free of charge.": "Chatmule is 100% free of charge.",
        "Visit circuit garden dot devv slash tools to learn more.": "Visit circuitgarden.dev/tools to learn more."}


def faults(r):
    if not r.get("ok"): return ["could not be measured"]
    f = []
    if r["misses"]: f.append(f"{r['misses']} word(s) wrong")
    if r["pitch_hz"] > 106: f.append(f"pitch {r['pitch_hz']} Hz, too high")
    if r["syl_per_s"] > 6.8: f.append(f"{r['syl_per_s']} syllables a second, too fast")
    if r["jumps_st"] > 0.55: f.append(f"jumpy pitch {r['jumps_st']} st")
    if len(r["text"]) > 30 and r["range_st"] < 4: f.append(f"flat, {r['range_st']} st range")
    if r["end_st"] > 1.0: f.append(f"ends {r['end_st']} st up, should fall")
    if r["longest_gap"] > 0.45: f.append(f"{r['longest_gap']} s gap inside the line")
    if r["seconds"] > 1.2 + len(r["text"]) / 9: f.append("runs long")
    return f


def level(name, trim):
    a = np.frombuffer(subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(V / name), "-af", SMALL, "-ac", "1", "-ar", str(R), "-f", "f32le", "-"],
                                     capture_output=True, check=True).stdout, dtype=np.float32)
    b = a[max(0, int((trim[0] - 0.05) * R)):int((trim[1] + 0.08) * R)]
    return a * (0.08 / (np.sqrt((b ** 2).mean()) + 1e-9))


def faded(a, k=int(0.005 * R)):
    a = a.copy(); a[:k] *= np.linspace(0, 1, k); a[-k:] *= np.linspace(1, 0, k); return a


def load(name, trim, cut=None):
    a, end = level(name, trim), trim[1]
    if cut:
        d, donor_trim, d0, d1, c0, c1 = cut
        a = np.concatenate([faded(a[:int(c0 * R)]), faded(level(d, donor_trim)[int(d0 * R):int(d1 * R)]), faded(a[int(c1 * R):])]); end += (d1 - d0) - (c1 - c0)
    return faded(a[max(0, int((trim[0] - 0.05) * R)):int((end + 0.08) * R)], int(0.01 * R))


lines = {}
for r in rows:
    r["faults"] = faults(r); lines.setdefault(r["line"], []).append(r)
parts, tl, pos, md = [np.zeros(int(LEAD * R), np.float32)], [], LEAD, ["| Line | Seed | Used | Check | Pitch | Pace | Range |", "|---|---|---|---|---|---|---|"]
for n in sorted(lines):
    takes = [t for t in lines[n] if t["text"] == lines[n][-1]["text"]]
    good = [t for t in takes if not t["faults"]]
    best = min(good or takes, key=lambda t: (t["misses"], len(t["faults"]), abs(t.get("syl_per_s", 9) - 6), t.get("jumps_st", 9)))
    best = next((t for t in takes if t["file"] == FORCE.get(n)), best)
    for t in takes:
        md.append(f"| {n}. {t['text']} | {t['seed']} | {'yes' if t is best else ''} | {'; '.join(t['faults']) or 'passed'} | {t.get('pitch_hz')} Hz | {t.get('syl_per_s')} syll/s | {t.get('range_st')} st |")
    a = load(best["file"], best["trim"], SPLICE.get(n)); d = len(a) / R
    tl.append(dict(line=n, file=best["file"], seed=best["seed"], start=round(pos + 0.05, 3), end=round(pos + d - 0.08, 3), text=best["text"], show=SHOW.get(best["text"], best["text"]), faults=best["faults"]))
    parts += [a, np.zeros(int(PAUSE[n] * R), np.float32)]; pos += d + PAUSE[n]
a = np.concatenate(parts)
raw = np.clip(a, -1, 1).astype(np.float32).tobytes()
subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(R), "-ac", "1", "-i", "-", "-af", "alimiter=limit=0.9", str(V / "vo.wav")], input=raw, check=True)
subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", str(V / "vo.wav"), "-af", "loudnorm=I=-18:TP=-2", "-ar", "44100", "-b:a", "160k", str(V / "vo.mp3")], check=True)
(V / "lines.json").write_text(json.dumps(dict(seconds=round(len(a) / R, 3), lines=tl), indent=1))
(V / "checks.md").write_text("\n".join(md) + "\n")
print("voice ends at", tl[-1]["end"], "s; lines with no clean take:", [(t["line"], t["faults"]) for t in tl if t["faults"]])
for t in tl: print(t["line"], t["seed"], t["start"], t["end"], t["show"])
