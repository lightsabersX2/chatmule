"""Chatmule film 2 (sharing a chat): render every script line in Adam Overserious on Ming, several seeds per line, transcribe each take
and measure it against Adam's preferred read. Copied from project/voicelab/scripts/parival_lab_films.py. Never plays audio.
  HF_HUB_OFFLINE=1 .venv/bin/python -I <this file> <voicelab dir> <out dir> <ming snapshot> <asr snapshot>"""
import json
import re
import subprocess
import sys
from pathlib import Path

import mlx.core as mx
import numpy as np
from mlx_audio.audio_io import write
from mlx_audio.stt.utils import load_model as load_stt
from mlx_audio.tts.models.bailingmm.bailingmm import ming3_instruction
from mlx_audio.tts.utils import load_model

# (text, energy, pause after in seconds). E2 for body lines, E1 for the call to action.
FILMS = {
    "sharing": [
        ("You want to share one AI chat.", "E2", 0.3),
        ("So you make a share link.", "E2", 0.35),
        ("Now anyone with the link can read the chat, and pass the link on.", "E2", 0.45),
        ("And a link is not a file you can keep.", "E2", 0.7),
        ("So you export your data instead.", "E2", 0.35),
        ("Later, you get an email with a link to one zip of your whole account.", "E2", 0.8),
        ("Or you install Chat Mule in Chrome or Brave.", "E2", 0.35),  # "Chatmule" came out as Chatmail or ChatMill on all three seeds
        ("Chat Mule saves just the chat you have open, as a file.", "E2", 0.35),
        ("Make it a PDF, or send it to Obsidian.", "E2", 0.6),
    ],
    # Draft 3 (Adam's notes 2026-12-01): a hook, "link" said less, his sledgehammer line. Lines 1, 2, 5, 9 and the call to action reuse earlier takes.
    "sharing3": [
        ("You wanted one chat. You got a zip of everything.", "E2", 0.5),
        ("Rewind.", "E2", 0.4),
        ("Now anyone with the link can read the chat, and pass it on.", "E2", 0.65),
        ("And you still don't have a file.", "E2", 1.2),
        ("Later, you get an email with a zip of your whole account.", "E2", 0.7),
        ("That's a sledgehammer to crack a nut.", "E2", 0.9),
        ("Instead, you install Chat Mule in Chrome or Brave.", "E2", 0.4),
        ("Save it as a PDF, or straight to Obsidian.", "E2", 1.15),
    ],
    # Adam, 2026-12-01: "dev" still sounds odd in the address. Three spellings for the voice; "devvy" gets its final "y" cut in join.
    "cta2": [
        ("Visit circuit garden dot devv slash tools to learn more.", "E1", 0.3),
        ("Visit circuit garden dot devvy slash tools to learn more.", "E1", 0.3),
        ("Visit circuit garden dot dehv slash tools to learn more.", "E1", 0.3),
    ],
    # Draft 5 (Adam, 2026-12-01): his hook line, which names the exact problem; and a livelier "free" line for the call to action.
    "sharing5": [
        ("You wanted one brilliant idea from AI saved to your local machine, and now you got a huge zip of your entire account history.", "E2", 0.4),
        ("Chat Mule is one hundred percent free of charge.", "E1", 0.3),
    ],
    # Draft 6 (Adam, 2026-12-01): the hook was too long (6 s). His concrete words, cut to two short sentences.
    "sharing6": [
        ("You wanted one brilliant AI idea saved. You got a zip of your whole account.", "E2", 0.5),
    ],
    # Draft 7 (Adam, 2026-12-07): "PDF or Obsidian" hid the other formats. Two wordings; the first is the recommendation.
    "sharing7": [
        ("Pick a format, or send it straight to Obsidian.", "E2", 0.7),
        ("Pick any format, or send it straight to Obsidian.", "E2", 0.7),
    ],
    # Film 3 (the share link, 2026-12-07): three new lines; the file line, the Chatmule line, the free line and the address reuse film 2's takes.
    "sharing8": [
        ("You shared one AI chat with a link.", "E2", 0.5),
        ("Now anyone who has it can read it, and pass it on.", "E2", 0.6),
        ("It is open source on GitHub, so anyone can check what it does.", "E2", 0.6),
    ],
    # Film 3 line 1 (Adam, 2026-12-07: the first wording was clumsy; he chose this one).
    "sharing10": [
        ("Maybe you sent a link to your AI chat.", "E2", 0.5),
    ],
    # Film 3, script Adam approved 2026-12-07: lines 2, 3 and 5.
    "sharing11": [
        ("Now anyone can read the chat, and pass it on.", "E2", 0.6),
        ("But you can't keep a copy.", "E2", 0.55),
        ("The code is public, so you can see what Chat Mule does.", "E2", 0.6),
    ],
    # Film 3 line 3, replaced 2026-12-07: "you can't keep a copy" could mislead.
    "sharing12": [
        ("But a link is not your own copy.", "E2", 0.55),
    ],
    # Film 3 line 1 (Adam, 2026-12-07: "someone" makes clear what the next line refers to).
    "sharing13": [
        ("Maybe you sent someone a link to your AI chat.", "E2", 0.5),
    ],
}  # lines 10 and 11, the call to action, reuse film 1's takes (chatmule-10-seed7, chatmule-11-seed47)
ENERGY = {"E1": dict(emotion="高兴", speed="快速"), "E2": dict(emotion="高兴", speed="快速", volume="高")}
SEEDS = (7, 42, 11)
# Second pass: python ... <asr> retry  renders three more seeds for the lines listed in retry.json, and keeps the first pass.
RETRY = len(sys.argv) > 5
if RETRY: SEEDS = tuple(int(x) for x in __import__("os").environ.get("SEEDS", "3,11,23").split(","))
R = 16000


def words(text):
    t = text.lower().replace("%", " percent ").replace("100", "one hundred").replace("chatgpt", "chat g p t").replace(".dev", " dot dev").replace("/", " slash ").replace("p d f", "pdf")
    for v in ("chat mule", "chatmul ", "chat mool", "chatmool", "chatmew", "chat-mule"): t = t.replace(v, "chatmule ")
    for v in ("grock", "groc ", "grokk"): t = t.replace(v, "grok ")
    for v in ("cloud", "claw", "clawed", "clod"): t = t.replace(v, "claude")
    t = t.replace("circuitgarden", "circuit garden").replace("scene", "seen")
    return re.findall(r"[a-z']+", t.replace("-", " "))


def syl(text):
    n = 0
    for w in words(text):
        k = len(re.findall(r"[aeiouy]+", w)) - (1 if w.endswith("e") and not w.endswith("le") and len(w) > 3 else 0)
        n += max(1, k) + (1 if w == "ai" else 0)
    return n


def measure(path, text):
    a = np.frombuffer(subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(path), "-ac", "1", "-ar", str(R), "-f", "f32le", "-"],
                                     capture_output=True, check=True).stdout, dtype=np.float32)
    hop = int(0.05 * R)
    lev = np.array([np.sqrt((a[i:i + hop] ** 2).mean()) for i in range(0, len(a) - hop, hop)])
    db = 20 * np.log10(lev + 1e-9)
    speech = db > db.max() - 30
    first, last = int(np.argmax(speech)), len(speech) - int(np.argmax(speech[::-1]))
    inner = speech[first:last]
    fr = int(0.03 * R); f0 = []
    for i in range(first * hop, last * hop - fr * 2, fr):
        s = a[i:i + fr * 2] - a[i:i + fr * 2].mean()
        if np.sqrt((s ** 2).mean()) < lev.max() * 0.08:
            f0.append(np.nan); continue
        c = np.correlate(s, s, "full")[len(s) - 1:]
        lo, hi = int(R / 350), int(R / 65)
        lag = lo + int(np.argmax(c[lo:hi]))
        f0.append(R / lag if c[lag] > 0.5 * c[0] else np.nan)
    f0 = np.array(f0); v = f0[~np.isnan(f0)]
    if len(v) < 6:
        return dict(ok=False)
    st = 12 * np.log2(f0 / np.median(v))
    moves = np.abs(np.diff(st)); moves = moves[~np.isnan(moves)]; moves = moves[moves < 4]
    tail = v[-max(3, len(v) // 5):]
    gaps, run = [], 0
    for x in inner:  # silences inside the line, in seconds
        if not x: run += 1
        elif run: gaps.append(run * 0.05); run = 0
    return dict(ok=True, seconds=round((last - first) * 0.05, 2), syl_per_s=round(syl(text) / max(inner.sum() * 0.05, 0.1), 2),
                pitch_hz=round(float(np.median(v)), 1), range_st=round(float(12 * np.log2(np.percentile(v, 95) / np.percentile(v, 5))), 1),
                jumps_st=round(float(moves.mean()), 2) if len(moves) else 0.0,
                end_st=round(float(12 * np.log2(np.median(tail) / np.median(v))), 1), longest_gap=round(max(gaps), 2) if gaps else 0.0,
                trim=[round(first * 0.05, 2), round(last * 0.05, 2)])


voicelab, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
wav = voicelab / "voices" / "adam-overserious" / "adam-overserious.wav"
ref = dict(ref_audio=str(wav), ref_text=json.loads(wav.with_suffix(".json").read_text())["text"])
# Voice F (Adam's pick on 2026-11-22 for sounding most like his real accent): the Swedish reference plus five seconds of
# his own English recording, and a written accent instruction in place of the energy controls. Set VOICE=F to use it.
import os
VOICE_F = os.environ.get("VOICE") == "F"
if VOICE_F:
    mixed = Path(os.environ["MIXED_REF"])
    ref = dict(ref_audio=str(mixed), ref_text=ref["ref_text"] + " Most of my work starts with a rough idea and a cup of coffee. Sometimes.", lang_code="en")
    FILMS = {k: v for k, v in FILMS.items() if k in ("freedom", "ending")}
tts, stt = load_model(sys.argv[3]), load_stt(sys.argv[4])
report, done = [], {}
todo = None
ONLY = os.environ.get("ONLY")  # render just this film and keep every other film's takes
if ONLY and not RETRY:
    report = [r for r in json.loads((out / "takes.json").read_text()) if r["film"] != ONLY]
    FILMS = {k: v for k, v in FILMS.items() if k == ONLY}
if RETRY:
    report = json.loads((out / "takes.json").read_text())
    todo = {tuple(x) for x in json.loads((out / "retry.json").read_text())}
for film, lines in FILMS.items():
    for n, (text, eid, pause) in enumerate(lines, 1):
        if todo is not None and (film, n) not in todo: continue
        for seed in SEEDS:
            key = (text, eid, seed)
            name = f"{film}-{n:02d}-seed{seed}.wav"
            if key in done:  # the shared closing lines are rendered once
                report.append({**done[key], "film": film, "line": n, "pause": pause}); continue
            mx.random.seed(seed)
            audio = np.concatenate([np.array(r.audio) for r in tts.generate(text=text, instruct="Speak English with an American accent." if VOICE_F else ming3_instruction(**ENERGY[eid]), **ref)])
            write(str(out / name), audio, tts.sample_rate)
            heard = stt.generate(str(out / name)).text
            target, got = words(text), words(heard)
            misses = sum(1 for w in target if w not in got) + abs(len(target) - len(got))
            row = dict(film=film, line=n, text=text, energy=eid, seed=seed, pause=pause, file=name, heard=heard, misses=misses, **measure(out / name, text))
            done[key] = row; report.append(row)
            print(film, n, seed, row.get("seconds"), "s misses", misses, "|", heard, flush=True)
            (out / "takes.json").write_text(json.dumps(report, indent=1, ensure_ascii=False))
(out / "takes.json").write_text(json.dumps(report, indent=1, ensure_ascii=False))
print("DONE", len(report))
