"""Cuts art/chatmule-film2-J-plate.png along the hill ridge into art/chatmule-film2-J-land.png (alpha above the ridge), so the sinking sun hides behind the real hills.
  voicelab/.venv/bin/python -I sharing/build/landmask.py   (needs ffmpeg; run from the video folder)"""
import subprocess
import numpy as np
P, O = "sharing/art/chatmule-film2-J-plate.png", "sharing/art/chatmule-film2-J-land.png"
a = np.frombuffer(subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", P, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout, np.uint8).reshape(1536, 1024, 3)
hill = a[:, :, 0] < 225          # sky and haze are R >= 250; hills are purple-red
ridge = np.zeros(1024, int)
for x in range(1024):
    run, y0 = 0, 976
    for i, v in enumerate(hill[560:, x]):
        run = run + 1 if v else 0
        if run >= 8: y0 = i - 7; break
    ridge[x] = 560 + y0
pad = np.pad(ridge, 5, mode="edge"); med = np.array([np.median(pad[i:i + 11]) for i in range(1024)])
box = np.convolve(np.pad(med, 3, mode="edge"), np.ones(7) / 7, mode="valid")
alpha = np.clip((np.arange(1536)[:, None] - box[None, :]) / 2.0 + 0.5, 0, 1)
raw = np.dstack([a, (alpha * 255).astype(np.uint8)]).tobytes()
subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", "1024x1536", "-i", "-", O], input=raw, check=True)
