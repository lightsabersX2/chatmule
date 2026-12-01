"""Score how American each voice take sounds, from the audio alone. Never plays audio.
  HF_HUB_OFFLINE=1 ~/.local/share/media-tools/whisper-venv/bin/python -I sharing/voice/accent_check.py sharing/voice/takes/adam
Two measures per take:
  en_prob  Whisper's language guess. A native-sounding English take scores near 1.0; an accent moves probability to the
           language it resembles (Russian, Polish, Ukrainian...), which is also named.
  r_f3     The third formant inside words with an "r". American English r pulls F3 down to about 1.6-1.9 kHz; a tapped or
           rolled r, as in Slavic languages, leaves it near 2.3 kHz or higher.
Writes accent.json and prints a table, worst first."""
import json, re, sys
from pathlib import Path
import mlx.core as mx
import mlx_whisper
import numpy as np
from mlx_whisper import audio as wa
from mlx_whisper.decoding import detect_language
from mlx_whisper.load_models import load_model
from scipy.signal import lfilter

V = Path(sys.argv[1]); MODEL = "mlx-community/whisper-large-v3-turbo"
model = load_model(MODEL); R = 16000


def lang(a):
    mel = wa.log_mel_spectrogram(wa.pad_or_trim(a), n_mels=model.dims.n_mels)
    _, probs = detect_language(model, mel[None])
    p = probs[0]; top = sorted(((v, k) for k, v in p.items() if k != "en"), reverse=True)[0]
    return round(p["en"], 3), top[1], round(top[0], 3)


def f3_track(seg):
    out, n = [], int(0.025 * R)
    seg = lfilter([1, -0.97], 1, seg)
    for i in range(0, len(seg) - n, int(0.01 * R)):
        f = seg[i:i + n] * np.hamming(n)
        if np.sqrt((f ** 2).mean()) < 0.01: continue
        r = np.correlate(f, f, "full")[n - 1:n + 18]
        if r[0] <= 0: continue
        A = np.linalg.solve(np.array([[r[abs(i - j)] for j in range(18)] for i in range(18)]) + 1e-9 * np.eye(18), r[1:19])
        roots = np.roots(np.concatenate([[1], -A])); roots = roots[np.imag(roots) > 0]
        fr = np.angle(roots) * R / (2 * np.pi); bw = -np.log(np.abs(roots)) * R / np.pi
        fr = np.sort(fr[(fr > 200) & (bw < 400)])
        if len(fr) >= 3 and 1200 < fr[2] < 3500: out.append(fr[2])
    return out


rows = []
for wav in sorted(V.glob("*.wav")):
    a = wa.load_audio(str(wav))
    en, other, op = lang(a)
    words = [w for s in mlx_whisper.transcribe(str(wav), path_or_hf_repo=MODEL, language="en", word_timestamps=True, verbose=None)["segments"] for w in s["words"]]
    f3 = []
    for w in words:
        if "r" in re.sub(r"[^a-z]", "", w["word"].lower()):
            f3 += f3_track(a[int(w["start"] * R):int(w["end"] * R)])
    r_f3 = round(float(np.percentile(f3, 20))) if len(f3) >= 5 else None
    rows.append(dict(file=wav.name, en_prob=en, other=other, other_prob=op, r_f3=r_f3, r_frames=len(f3)))
    print(wav.name, en, other, op, r_f3, flush=True)
rows.sort(key=lambda r: r["en_prob"])
(V / "accent.json").write_text(json.dumps(rows, indent=1))
