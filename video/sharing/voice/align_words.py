"""Chatmule film 2: measure when each caption word is spoken. Whisper's word timestamps are read line by line from the
joined voice-over, then matched to the words shown on screen. Never plays audio.
  HF_HUB_OFFLINE=1 ~/.local/share/media-tools/whisper-venv/bin/python -I sharing/voice/align_words.py sharing/voice/takes/adam
Reads lines.json and vo.wav, writes words.json: [{line, word, start, end, parts}]. A shown word that covers several heard words,
such as the web address, also gets the time of each part."""
import json, re, subprocess, sys, tempfile
from pathlib import Path
import mlx_whisper

V = Path(sys.argv[1]); tl = json.loads((V / "lines.json").read_text())
MODEL = "mlx-community/whisper-small-mlx"
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
out = []
for ln in tl["lines"]:
    a, b = max(0, ln["start"] - 0.15), ln["end"] + 0.2
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-ss", str(a), "-t", str(b - a), "-i", str(V / "vo.wav"), "-ac", "1", "-ar", "16000", t.name], check=True)
        r = mlx_whisper.transcribe(t.name, path_or_hf_repo=MODEL, verbose=None, language="en", word_timestamps=True, initial_prompt="A share link, a PDF, a zip file. Chatmule in Chrome or Brave, Obsidian, circuitgarden.dev/tools")
    heard = [(w["word"].strip(), a + w["start"], a + w["end"]) for s in r["segments"] for w in s["words"] if norm(w["word"])]
    shown = ln["show"].split()
    # Share the heard words out over the shown words by their letters, so "circuitgarden.dev/tools" can cover several heard words.
    total_h = sum(len(norm(h[0])) for h in heard); total_s = sum(len(norm(s)) for s in shown)
    i, used = 0, 0
    for k, s in enumerate(shown):
        target = sum(len(norm(x)) for x in shown[:k + 1]) / total_s * total_h
        j = i
        while j < len(heard) - (len(shown) - k - 1) - 1 and used + len(norm(heard[j][0])) < target - 0.5 * len(norm(heard[j + 1][0])):
            used += len(norm(heard[j][0])); j += 1
        used += len(norm(heard[j][0]))
        out.append(dict(line=ln["line"], word=s, start=round(max(ln["start"] - 0.05, heard[i][1]), 3), end=round(min(ln["end"] + 0.1, heard[j][2]), 3), heard=" ".join(h[0] for h in heard[i:j + 1]), parts=[dict(word=h[0], start=round(h[1], 3), end=round(h[2], 3)) for h in heard[i:j + 1]] if j > i else None))
        i = j + 1
    print(ln["line"], [(o["word"], o["heard"], o["start"]) for o in out if o["line"] == ln["line"]], flush=True)
(V / "words.json").write_text(json.dumps(out, indent=1))
