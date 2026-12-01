"""Chatmule film 2 (sharing a chat): pick the best checked take per line, join the voice-over with its pauses and write the line timeline.
The checks and the SMALL tone treatment follow adam-video/references/craft-voice.md. Never plays audio.
  <voicelab>/.venv/bin/python -I sharing/voice/join.py sharing/voice/takes/adam   -> vo.wav, vo.mp3, lines.json, checks.md in that folder"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

V = Path(sys.argv[1]); rows = json.loads((V / "takes.json").read_text()); R = 24000
# Lines 10 and 11 are the call to action from film 1, with the takes Adam approved there (line 10 seed 7, line 11 seed 47).
F1 = "../../../../voice/takes/adam/"
rows += [dict(r, line=r["line"], file=F1 + r["file"], film="cta") for r in json.loads((V / F1 / "takes.json").read_text())
         if (r["line"], r["seed"]) in ((10, 7), (11, 47)) and r["text"].startswith(("Chatmule is", "Visit circuit garden dot devv"))]
LEAD = 0.6  # seconds of music before the first word
# Draft 3 order: (film, rendered line) for each film line. The hook and "Rewind." open it; draft 2's lines 1, 2, 5 and 8 are kept.
ORDER = [("sharing5", 1), ("sharing3", 2), ("sharing", 1), ("sharing", 2), ("sharing3", 3), ("sharing3", 4), ("sharing", 5), ("sharing3", 5),
         ("sharing3", 6), ("sharing3", 7), ("sharing", 8), ("sharing3", 8), ("sharing5", 2), ("cta2", 2)]
# Narration mode BRISK (Adam, 2026-12-01: the step from the fast hook down to MEDIUM felt off after ten seconds). Each line gets its own
# speed from its role, as speakers do: predictable, set-up lines run faster and new or key information runs slower (Aylett & Turk 2004,
# smooth signal redundancy; phrase-final lengthening). Average about 0.96, range 0.92 to 1.0. atempo keeps the pitch.
ROLE = {"hook": 1.0, "setup": 0.98, "story": 0.96, "key": 0.93, "punch": 0.92, "cta": 1.0}
LINE_ROLE = {1: "hook", 2: "hook", 3: "setup", 4: "setup", 5: "story", 6: "punch", 7: "setup", 8: "story", 9: "punch",
             10: "story", 11: "key", 12: "story", 13: "cta", 14: "cta"}
TEMPO = {n: ROLE[r] for n, r in LINE_ROLE.items()}
PAUSE = {1: 0.65, 2: 0.4, 3: 0.5, 4: 0.6, 5: 0.85, 6: 1.2, 7: 0.6, 8: 0.8, 9: 1.15, 10: 0.45, 11: 0.75, 12: 0.85, 13: 0.3, 14: 0.3}  # 12: 0.7, the long wait before the call to action made it feel slow (Adam, 2026-12-01)
FORCE = {13: "sharing5-02-seed7.wav", 11: "sharing-08-seed3.wav", 14: "cta2-02-seed19-cut.wav"}  # 14: Adam's pick for the address, "devvy" with the "y" cut (voice/APPROVED.md in the video folder)
TAIL = 0.16  # seconds kept after the last loud frame, so a final "k" (link) is not cut off (Adam heard "lin", 2026-12-01)
SPLICE = {}
SMALL = ("highpass=f=90,highpass=f=90,equalizer=f=300:t=o:w=1.2:g=-2,equalizer=f=3500:t=o:w=1.4:g=3,highshelf=f=8000:g=2,"
         "deesser=i=0.5:m=0.5:f=0.5,acompressor=threshold=-20dB:ratio=2:attack=8:release=120:makeup=1,"
         "agate=threshold=0.012:ratio=4:attack=5:release=120:range=0.05")
SHOW = {"Instead, you install Chat Mule in Chrome or Brave.": "Instead, you install Chatmule in Chrome or Brave.",
        "Chat Mule saves just the chat you have open, as a file.": "Chatmule saves just the chat you have open, as a file.",
        "Chatmule is one hundred percent free of charge.": "Chatmule is 100% free of charge.",
        "Chat Mule is one hundred percent free of charge.": "Chatmule is 100% free of charge.",
        "Visit circuit garden dot devv slash tools to learn more.": "Visit circuitgarden.dev/tools to learn more.",
        "Visit circuit garden dot devvy slash tools to learn more.": "Visit circuitgarden.dev/tools to learn more."}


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


def level(name, trim, tempo):
    K = 1 / tempo
    a = np.frombuffer(subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(V / name), "-af", f"atempo={tempo},{SMALL}", "-ac", "1", "-ar", str(R), "-f", "f32le", "-"],
                                     capture_output=True, check=True).stdout, dtype=np.float32)
    b = a[max(0, int((trim[0] * K - 0.05) * R)):int((trim[1] * K + 0.08) * R)]
    return a * (0.08 / (np.sqrt((b ** 2).mean()) + 1e-9))


def faded(a, k=int(0.005 * R)):
    a = a.copy(); a[:k] *= np.linspace(0, 1, k); a[-k:] *= np.linspace(1, 0, k); return a


def load(name, trim, tempo, cut=None):
    K = 1 / tempo
    a, end = level(name, trim, tempo), trim[1] * K
    if cut:
        d, donor_trim, d0, d1, c0, c1 = cut
        a = np.concatenate([faded(a[:int(c0 * R)]), faded(level(d, donor_trim, tempo)[int(d0 * R):int(d1 * R)]), faded(a[int(c1 * R):])]); end += (d1 - d0) - (c1 - c0)
    return faded(a[max(0, int((trim[0] * K - 0.05) * R)):int((end + TAIL) * R)], int(0.01 * R))


# A cut take is its source take minus the cut: same checks, the end of its trim moved by the length removed (cut_y.py prints it).
CUTS = {"cta2-02-seed19-cut.wav": ("cta2-02-seed19.wav", 0.09)}
for cut, (src, gone) in CUTS.items():
    r = next(dict(r) for r in rows if r["file"] == src); r["file"] = cut; r["trim"] = [r["trim"][0], round(r["trim"][1] - gone, 2)]; rows.append(r)
lines = {}
for r in rows:
    key = (r.get("film"), r["line"])
    if key in ORDER: r["faults"] = faults(r); lines.setdefault(ORDER.index(key) + 1, []).append(r)
parts, tl, pos, md = [np.zeros(int(LEAD * R), np.float32)], [], LEAD, ["| Line | Seed | Used | Check | Pitch | Pace | Range |", "|---|---|---|---|---|---|---|"]
for n in sorted(lines):
    takes = [t for t in lines[n] if t["text"] == lines[n][-1]["text"]]
    good = [t for t in takes if not t["faults"]]
    best = min(good or takes, key=lambda t: (t["misses"], len(t["faults"]), abs(t.get("syl_per_s", 9) - 6), t.get("jumps_st", 9)))
    best = next((t for t in takes if t["file"] == FORCE.get(n)), best)
    for t in takes:
        md.append(f"| {n}. {t['text']} | {t['seed']} | {'yes' if t is best else ''} | {'; '.join(t['faults']) or 'passed'} | {t.get('pitch_hz')} Hz | {t.get('syl_per_s')} syll/s | {t.get('range_st')} st |")
    a = load(best["file"], best["trim"], TEMPO.get(n, 0.9), SPLICE.get(n)); d = len(a) / R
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
