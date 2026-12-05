#!/usr/bin/env python3
"""Refresh the charts and keep their history.

Apple's chart feed (rss.marketingtools.apple.com) can't be read from a
browser, so this runs on a schedule (.github/workflows/charts.yml) and
writes plain JSON the site loads from its own folder. Each chart entry is
completed with the iTunes lookup API: preview URL, length, album id and
the local download price. Standard library only.

It writes three things:

  data/charts/<cc>.json         today's top 100 for the site, each song
                                with its movement, peak and days in the chart
  data/history/<cc>/<date>.json  that day's order of song ids, kept forever:
                                the record nobody else keeps for these countries
  data/songs/<nn>.json          what each song is (title, artist, artwork...),
                                so a song that has left every chart can still
                                be shown; split by the last two digits of its id

A country whose feed fails keeps its previous chart and gets no history
entry for the day, so "days in the chart" only counts days we saw.
Running twice on one day replaces that day's entry.
"""
import glob, json, os, sys, time, urllib.request, urllib.parse

COUNTRIES = [
    ("ng", "Nigeria"), ("gh", "Ghana"), ("sl", "Sierra Leone"), ("lr", "Liberia"),
    ("za", "South Africa"), ("ke", "Kenya"), ("ug", "Uganda"), ("tz", "Tanzania"),
    ("sn", "Senegal"), ("ci", "Côte d'Ivoire"), ("cm", "Cameroon"),
    ("gb", "United Kingdom"), ("us", "United States"), ("ca", "Canada"),
    ("jm", "Jamaica"), ("fr", "France"),
]
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
CHARTS, HISTORY, SONGS = (os.path.join(DATA, d) for d in ("charts", "history", "songs"))
UA = {"User-Agent": "Clearsong-charts/1.0"}
PAUSE = 3  # Apple asks for about 20 calls a minute
SONG_FIELDS = ("t", "a", "al", "col", "art", "url", "g", "rel", "x", "ms")


def get(url, tries=3):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.load(r)
        except Exception as e:  # network, 5xx, bad JSON: wait and retry
            last = e
            time.sleep(PAUSE * (n + 2))
    raise last


def write_json(path, obj, **kw):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, **kw)
        f.write("\n")
    os.replace(tmp, path)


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
        found.update(lookup(missing, "us"))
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
    return songs


def history(cc):
    """Every saved day for a country, oldest first: [(date, [ids])]."""
    out = []
    for p in sorted(glob.glob(os.path.join(HISTORY, cc, "*.json"))):
        with open(p, encoding="utf-8") as f:
            out.append((os.path.basename(p)[:-5], json.load(f)["ids"]))
    return out


def annotate(songs, days, today):
    """Add movement, peak, days in the chart and first day seen to today's songs.

    mv: places climbed since the previous saved day (negative = fell), new: not
    in the previous day's chart. Both are left out when there is no earlier day.
    """
    earlier = [(d, ids) for d, ids in days if d < today]
    prev = {i: n + 1 for n, i in enumerate(earlier[-1][1])} if earlier else None
    stats = {}
    for d, ids in days:
        for n, i in enumerate(ids):
            s = stats.setdefault(i, {"peak": n + 1, "days": 0, "since": d})
            s["peak"] = min(s["peak"], n + 1)
            s["days"] += 1
    for rank, s in enumerate(songs, 1):
        st = stats.get(s["id"], {"peak": rank, "days": 1, "since": today})
        s.update(peak=st["peak"], days=st["days"], since=st["since"])
        if prev is not None:
            if s["id"] in prev:
                s["mv"] = prev[s["id"]] - rank
            else:
                s["new"] = True
    return {"days_saved": len(days), "prev_date": earlier[-1][0] if earlier else None}


def remember(songs, today):
    """Add or refresh songs in data/songs/<last two digits>.json."""
    shards = {}
    for s in songs:
        shards.setdefault(s["id"][-2:].zfill(2), []).append(s)
    for key, group in shards.items():
        path = os.path.join(SONGS, key + ".json")
        known = {}
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                known = json.load(f)
        for s in group:
            entry = {k: s.get(k) for k in SONG_FIELDS if s.get(k) not in (None, "")}
            entry["first"] = known.get(s["id"], {}).get("first", today)
            known[s["id"]] = entry
        os.makedirs(SONGS, exist_ok=True)
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:  # one song per line keeps git diffs small
            f.write("{\n" + ",\n".join(json.dumps(k) + ":" + json.dumps(known[k], ensure_ascii=False, sort_keys=True, separators=(",", ":")) for k in sorted(known)) + "\n}\n")
        os.replace(tmp, path)


def main():
    today = time.strftime("%Y-%m-%d", time.gmtime())
    stamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    index = []
    for cc, name in COUNTRIES:
        path = os.path.join(CHARTS, cc + ".json")
        try:
            songs = chart(cc)
            write_json(os.path.join(HISTORY, cc, today + ".json"), {"cc": cc, "date": today, "ids": [s["id"] for s in songs]}, separators=(",", ":"))
            info = annotate(songs, history(cc), today)
            write_json(path, {"cc": cc, "name": name, "updated": stamp, **info, "songs": songs}, separators=(",", ":"))
            remember(songs, today)
            print(f"{cc}: {len(songs)} songs, {info['days_saved']} days saved")
        except Exception as e:
            print(f"{cc}: kept previous ({e})", file=sys.stderr)
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                d = json.load(f)
            index.append({"cc": cc, "name": name, "updated": d["updated"], "top": d["songs"][0]["t"] if d["songs"] else None})
        time.sleep(PAUSE)
    write_json(os.path.join(CHARTS, "index.json"), {"countries": index}, indent=1)
    if not index:
        sys.exit("no charts at all")


if __name__ == "__main__":
    main()
