"""Builds sharing/storyboard.html: one card per spoken line with a still from the film, what the viewer sees and hears and why,
and the log of Adam's notes with what was decided. Content: sharing/storyboard.json. Times: the word timings. Stills come from the
film itself (build/render.mjs --stills), so the page always shows what the film shows.
  python3 -I sharing/build/storyboard.py   (run from the video folder; needs PLAYWRIGHT set as for render.mjs)"""
import html, json, os, shutil, subprocess
from pathlib import Path

S = Path("sharing"); B = json.loads((S / "storyboard.json").read_text())
words = json.loads((S / "voice/takes/adam/words.json").read_text()); lines = json.loads((S / "voice/takes/adam/lines.json").read_text())["lines"]
mid = {l["line"]: round((l["start"] + l["end"]) / 2, 2) for l in lines}
out = S / "out/stills"; shutil.rmtree(out, ignore_errors=True)
dst = S / "storyboard-stills"; shutil.rmtree(dst, ignore_errors=True); dst.mkdir()
VERS = ("a", "b")  # draft 6: both versions from build/film6.html, one still each per line
for v in VERS:
    subprocess.run(["node", str(S / "build/render.mjs"), "--force", "--stills", ",".join(str(mid[n]) for n in sorted(mid))], check=True,
                   env={**os.environ, "FILM": f"film6.html?v={v}", "CUES": f"audio/cues-6{v}.json", "STILLS": f"6{v}-"})
    for n in sorted(mid):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out / f"6{v}-t{mid[n]:05.2f}.jpg"), "-vf", "scale=360:-1", str(dst / f"line{n:02d}{v}.jpg")], check=True)
e = html.escape
cards = "".join(f"""<article><figure><img src="storyboard-stills/line{n:02d}a.jpg" alt="Version A, line {n}"><img src="storyboard-stills/line{n:02d}b.jpg" alt="Version B, line {n}"><figcaption>A &middot; B</figcaption></figure><div>
<p class="t">Line {n} &middot; {l['start']:.1f} s</p><h2>{e(l['show'])}</h2>
<dl><dt>Picture</dt><dd>{e(B['lines'][str(n)]['picture'])}</dd><dt>Motion</dt><dd>{e(B['lines'][str(n)]['motion'])}</dd>
<dt>Sound</dt><dd>{e(B['lines'][str(n)]['sound'])}</dd><dt>Text</dt><dd>{e(B['lines'][str(n)]['text'])}</dd><dt>Why</dt><dd>{e(B['lines'][str(n)]['why'])}</dd></dl></div></article>"""
                for n, l in ((l["line"], l) for l in lines))
log = "".join(f"<tr class='{'wait' if r['status'] != 'done' else ''}'><td>{r['draft']}</td><td>{e(r['note'])}</td><td>{e(r['decision'])}</td><td>{e(r['where'])}</td><td>{e(r['status'])}</td></tr>"
              for r in reversed(B["log"]))
(S / "storyboard.html").write_text(f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(B['title'])}: storyboard</title><style>
body{{margin:0;background:#f4e6c8;color:#2a2622;font:16px/1.45 "Avenir Next",system-ui,sans-serif}}main{{max-width:980px;margin:0 auto;padding:28px 18px 70px}}
h1{{font-size:28px;margin:0}}.sub{{color:#5a4a3c;margin:2px 0 26px}}article{{display:flex;gap:20px;background:#fbf1dc;border:3px solid #2a2622;border-radius:18px;box-shadow:4px 5px 0 #2a2622;padding:14px;margin:0 0 18px}}
figure{{margin:0;display:flex;flex-wrap:wrap;gap:6px;width:236px;flex:none;align-self:flex-start}}figure img{{width:115px;border-radius:10px}}figcaption{{width:100%;text-align:center;font-size:13px;color:#5a4a3c}}h2{{font-size:20px;margin:0 0 8px}}.t{{margin:0;color:#46635b;font-weight:700;font-size:14px}}
dl{{display:grid;grid-template-columns:76px 1fr;gap:4px 12px;margin:0}}dt{{font-weight:700;color:#5a4a3c}}dd{{margin:0}}
h3{{font-size:22px;margin:40px 0 10px}}table{{border-collapse:collapse;width:100%;background:#fbf1dc}}td,th{{border:1px solid #dcc49a;padding:7px 9px;text-align:left;vertical-align:top;font-size:15px}}
th{{background:#ecd9b2}}tr.wait td{{background:#f7dc9c}}@media(max-width:620px){{article{{flex-direction:column}}figure{{width:100%}}figure img{{width:48%}}}}
</style><main><h1>{e(B['title'])}</h1><p class="sub">{e(B['draft'])}. Every still is taken from the film itself.</p>{cards}
<h3>Adam's notes and what was done</h3><table><tr><th>Draft</th><th>Note</th><th>Decision</th><th>Where</th><th>Status</th></tr>{log}</table></main>""")
print("wrote", S / "storyboard.html")
