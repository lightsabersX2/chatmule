"""Fetches the Freesound preview (HQ MP3) of each sound below and records its source, author, licence and download count.
Only CC0 sounds are accepted. Usage: python3 -I build/fetch_sfx.py <out dir>  (writes <out dir>/<key>.mp3 and sfx.json)"""
import html, json, re, sys, time, urllib.request
from pathlib import Path

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"}
SOUNDS = {
    "bell": "JohnsonBrandEditing/sounds/173932", "stamp": "I.fekry/sounds/470710",
    "donkey-market": "felix.blume/sounds/246406", "donkey-bray": "StarNinjas37/sounds/560692", "mule": "TheKingOfGeeks360/sounds/868304",
    "hooves-clop": "swiftoid/sounds/182504", "hooves-steps": "davilca/sounds/159498",
    "page-turn": "davidbain/sounds/136778", "paper-rustle": "keweldog/sounds/181774",
    "wind-cactus": "felix.blume/sounds/156414", "wind-desert": "Proxima4/sounds/104320",
    "tumbleweed-road": "felix.blume/sounds/666249", "tumbleweed-grass": "felix.blume/sounds/667738",
    "click": "abstraktgeneriert/sounds/213004", "clicks": "joebro10/sounds/219318", "whoosh": "qubodup/sounds/60013",
    # Film 2, draft 3: a sound for each scene and each object that moves.
    "room-clock": "Yuval/sounds/211192", "paper-slide": "eyesonlegs/sounds/464302", "crowd": "DigestContent/sounds/444900",
    "paper-fold": "XTYL33/sounds/68224", "throw": "bouncyballblue/sounds/534291", "crate": "anational/sounds/443958",
    "rewind": "simplewave/sounds/372876", "mouse": "ChickenMan669/sounds/330899", "ding": "NoTomorrow12/sounds/700332",
    "swing": "magnuswaker/sounds/523230", "nut": "gusgus26/sounds/121193", "creak": "Fenfright/sounds/759692",
    "hammer": "180007/sounds/445520", "pop": "Qvantor/sounds/878245",
    # Draft 5: a western gunshot ricochet for the export click (Adam, 2026-12-01).
    "ricochet": "cedarstudios/sounds/148827", "ricochet-2": "Joao_Janz/sounds/478345",
}
ONLY = sys.argv[2:]  # optional keys: fetch only these and keep the rest of sfx.json


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read()


old = json.loads((OUT / "sfx.json").read_text()) if (OUT / "sfx.json").exists() else []
rows = [r for r in old if ONLY and r["key"] not in ONLY]
for key, path in SOUNDS.items():
    if ONLY and key not in ONLY: continue
    url = f"https://freesound.org/people/{path}/"
    page = get(url).decode("utf-8", "ignore")
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", page))
    lic = re.search(r"creativecommons\.org/[a-z]+/[a-z0-9./-]+", page)
    prev = re.search(r"https://cdn\.freesound\.org/previews/[^\"]*-hq\.mp3", page)
    dl = re.search(r"([\d.,]+K?) downloads", text)
    title = re.search(r"<title>(.*?)</title>", page, re.S)
    row = dict(key=key, url=url, author=path.split("/")[0], title=html.unescape(title.group(1)).split(" by ")[0].replace("Freesound - ", "").strip() if title else "",
               licence=lic.group(0) if lic else "unknown", downloads=dl.group(1) if dl else "unknown")
    if not lic or "publicdomain/zero" not in lic.group(0) or not prev:
        row["skipped"] = "not CC0 or no preview"
    else:
        data = get(prev.group(0)); (OUT / f"{key}.mp3").write_bytes(data); row["bytes"] = len(data); row["file"] = f"{key}.mp3"
    rows.append(row); print(row, flush=True); time.sleep(1.5)
(OUT / "sfx.json").write_text(json.dumps(rows, indent=1))
