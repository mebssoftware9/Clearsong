#!/usr/bin/env python3
"""Refresh data/charts/*.json from Apple Music's public chart feeds.

Apple's chart feed (rss.marketingtools.apple.com) can't be read from a
browser, so this runs on a schedule (.github/workflows/charts.yml) and
writes plain JSON the site loads from its own folder. Each chart entry is
completed with the iTunes lookup API: preview URL, length, album id and
the local download price. Standard library only.

A country whose feed fails keeps its previous file.
"""
import json, os, sys, time, urllib.request, urllib.parse

COUNTRIES = [
    ("ng", "Nigeria"), ("gh", "Ghana"), ("sl", "Sierra Leone"), ("lr", "Liberia"),
    ("za", "South Africa"), ("ke", "Kenya"), ("ug", "Uganda"), ("tz", "Tanzania"),
    ("sn", "Senegal"), ("ci", "Côte d'Ivoire"), ("cm", "Cameroon"),
    ("gb", "United Kingdom"), ("us", "United States"), ("ca", "Canada"),
    ("jm", "Jamaica"), ("fr", "France"),
]
OUT = os.path.join(os.path.dirname(__file__), "..", "data", "charts")
UA = {"User-Agent": "Clearsong-charts/1.0"}
PAUSE = 3  # Apple asks for about 20 calls a minute


def get(url, tries=3):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.load(r)
        except Exception as e:  # network, 5xx, bad JSON: wait and retry
            last = e
            time.sleep(PAUSE * (n + 2))
    raise last


def lookup(ids, cc):
    out = {}
    for i in range(0, len(ids), 100):
        q = urllib.parse.urlencode({"id": ",".join(ids[i:i + 100]), "country": cc, "entity": "song"})
        for r in get("https://itunes.apple.com/lookup?" + q).get("results", []):
            if r.get("kind") == "song":
                out[str(r["trackId"])] = r
        time.sleep(PAUSE)
    return out


def chart(cc):
    feed = get(f"https://rss.marketingtools.apple.com/api/v2/{cc}/music/most-played/100/songs.json")["feed"]
    rows = feed.get("results") or []
    if not rows:
        raise ValueError("empty chart")
    time.sleep(PAUSE)
    ids = [str(r["id"]) for r in rows]
    found = lookup(ids, cc)
    missing = [i for i in ids if i not in found]
    if missing:
        found.update({k: v for k, v in lookup(missing, "us").items()})
    songs = []
    for r in rows:
        x = found.get(str(r["id"]), {})
        art = (x.get("artworkUrl100") or r.get("artworkUrl100") or "").replace("100x100bb", "{s}x{s}bb")
        songs.append({
            "id": str(r["id"]),
            "t": r.get("name"),
            "a": r.get("artistName"),
            "al": x.get("collectionName"),
            "col": str(x["collectionId"]) if x.get("collectionId") else None,
            "art": art,
            "url": r.get("url"),
            "pv": x.get("previewUrl"),
            "ms": x.get("trackTimeMillis"),
            "rel": (r.get("releaseDate") or x.get("releaseDate") or "")[:10],
            "g": (r.get("genres") or [{}])[0].get("name") or x.get("primaryGenreName"),
            "x": x.get("trackExplicitness") == "explicit",
            "price": x.get("trackPrice") if (x.get("trackPrice") or 0) > 0 else None,
            "cur": x.get("currency"),
        })
    return {"cc": cc, "updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "songs": songs}


def main():
    os.makedirs(OUT, exist_ok=True)
    index = []
    for cc, name in COUNTRIES:
        path = os.path.join(OUT, cc + ".json")
        try:
            data = chart(cc)
            data["name"] = name
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
            print(f"{cc}: {len(data['songs'])} songs")
        except Exception as e:
            print(f"{cc}: kept previous ({e})", file=sys.stderr)
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                d = json.load(f)
            index.append({"cc": cc, "name": name, "updated": d["updated"], "top": d["songs"][0]["t"] if d["songs"] else None})
        time.sleep(PAUSE)
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"countries": index}, f, ensure_ascii=False, indent=1)
    if not index:
        sys.exit("no charts at all")


if __name__ == "__main__":
    main()
