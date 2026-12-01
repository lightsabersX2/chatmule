"""Cuts the final "y" from "devvy" in the address takes, so the voice says a short "dev" (Adam, 2026-12-01).
Whisper finds the word; inside it the two loudest vowel peaks (300-1000 Hz) are the "e" and the "y", and the cut runs from
just after the "v" between them to the "s" of "slash" (where 2.5-8 kHz energy rises). 10 ms crossfade. Never plays audio.
  ~/.local/share/media-tools/whisper-venv/bin/python -I cut_y.py <takes dir> <file.wav> [...]   -> <file>-cut.wav and a line per take"""
import subprocess, sys
from pathlib import Path
import numpy as np
import mlx_whisper

R = 24000
D = Path(sys.argv[1])


def load(p):
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(p), "-ac", "1", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def band(a, lo, hi, hop):
    f = np.fft.rfftfreq(len(a), 1 / R); x = np.fft.irfft(np.fft.rfft(a) * ((f > lo) & (f < hi)), len(a))
    return np.array([np.sqrt((x[i:i + hop] ** 2).mean()) for i in range(0, len(x) - hop, hop)])


for name in sys.argv[2:]:
    a = load(D / name); hop = int(0.01 * R)
    r = mlx_whisper.transcribe(str(D / name), path_or_hf_repo="mlx-community/whisper-large-v3-turbo", language="en", word_timestamps=True)
    ws = [w for s in r["segments"] for w in s["words"]]
    i = next(k for k, w in enumerate(ws) if "dev" in w["word"].lower() or "garden" in w["word"].lower() and "." in w["word"])
    w0, w1 = ws[i]["start"], ws[i]["end"]
    nxt = next((w["start"] for w in ws[i + 1:] if "slash" in w["word"].lower() or "tools" in w["word"].lower()), w1 + 0.4)
    # The address may come as one word ("circuitgarden.dev/tools"); then search the last 0.9 s before "tools" for the vowels.
    lo_t = max(w0, nxt - 0.9) if nxt > w0 else w0
    seg = slice(int(lo_t * R), int(nxt * R)); v = band(a[seg], 300, 1000, hop); hi = band(a[seg], 2500, 8000, hop)
    s_on = next((k for k in range(len(hi) - 1, 0, -1) if hi[k] < 0.25 * hi.max()), len(hi) - 1) + 1  # start of the final "s"
    pk = [k for k in range(1, s_on - 1) if v[k] >= v[k - 1] and v[k] >= v[k + 1] and v[k] > 0.3 * v[:s_on].max()]
    if len(pk) < 2:
        print(name, "no two vowel peaks found; not cut"); continue
    e, y = pk[-2], pk[-1]; valley = e + int(np.argmin(v[e:y + 1]))
    c0, c1 = int(lo_t * R) + (valley + 3) * hop, int(lo_t * R) + s_on * hop
    x = int(0.01 * R); head, tail = a[:c0 + x].copy(), a[c1:].copy()
    head[-x:] *= np.linspace(1, 0, x); tail[:x] *= np.linspace(0, 1, x)
    out = np.concatenate([head[:-x], head[-x:] + tail[:x], tail[x:]])
    dst = D / name.replace(".wav", "-cut.wav")
    subprocess.run(["ffmpeg", "-nostdin", "-y", "-v", "error", "-f", "f32le", "-ar", str(R), "-ac", "1", "-i", "-", str(dst)], input=out.astype(np.float32).tobytes(), check=True)
    heard = mlx_whisper.transcribe(str(dst), path_or_hf_repo="mlx-community/whisper-large-v3-turbo", language="en")["text"].strip()
    print(name, f"cut {c0 / R:.2f}-{c1 / R:.2f} s ({(c1 - c0) / R * 1000:.0f} ms) ->", heard)
