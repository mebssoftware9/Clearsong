# Clearsong

**Every song, and where to play it.**

Clearsong is a music search site. Search any song or open today's chart for your country, hear a 30-second preview, then play the song in full on an official service: Audiomack, Boomplay, Spotify, Apple Music, YouTube, YouTube Music or Deezer. It never hosts or copies music, so there is nothing pirated on it.

Live site: https://clearsong-kappa.vercel.app/ (Vercel, redeploys on every push to `main`). Also on GitHub Pages: https://mebssoftware9.github.io/Clearsong/

## What it does

- **Charts:** Apple Music's 100 most-played songs in Nigeria, Ghana, Sierra Leone, Liberia, South Africa, Kenya, Uganda, Tanzania, Senegal, Côte d'Ivoire, Cameroon, the UK, the US, Canada, Jamaica and France. The chart opens on the visitor's country (from their time zone or language), and they can switch.
- **Search:** any song in Apple Music's catalogue, as you type.
- **Previews:** 30-second previews streamed from Apple, with a player bar, next/previous, and lock-screen controls on phones.
- **Play the full song:** a direct link to the song on Apple Music, and search links for Audiomack, Boomplay, Spotify, YouTube, YouTube Music and Deezer. Apple Music's own player can also be opened in the page (subscribers hear the whole song).
- **Keep it:** "Buy on iTunes" with the price in the visitor's country, where the iTunes Store sells it.
- **Chart history:** every day's chart is saved, so each chart shows how songs moved since the day before (up, down, NEW), and each song shows its peak and days in the chart.
- **Share:** each song has a link (`#song-<id>`) that opens straight to it.
- Installs to a phone's home screen (web app manifest and icons).

## How it stays legal

- Previews and artwork come from Apple's public iTunes Search and Lookup APIs and are streamed from Apple each time; nothing is downloaded or stored.
- Every full-length play happens on an official service (or in Apple Music's official embedded player), where the stream is licensed and counts for the artist.
- The only download offered is a purchase from the iTunes Store.
- Charts come from Apple's public chart feed for Apple Music.

Before running ads or other paid features, read the current terms for the iTunes Search API and Apple's marketing tools (charts), and for any service you add.

## How it's built

No framework and no build step: one HTML page, one stylesheet, one script.

```
index.html              the page
css/app.css             styles (light and dark)
js/app.js               charts, search, previews, song card, sharing
data/charts/*.json      today's chart per country (with movement, peak, days), plus index.json
data/history/<cc>/<date>.json  each day's chart as a list of song ids, kept forever
data/songs/<nn>.json    every song ever charted (title, artist, artwork, first day seen)
scripts/update_charts.py  refreshes data/charts from Apple
.github/workflows/charts.yml  runs that script every day
img/                    icon and share image
manifest.webmanifest    home-screen install
```

Apple's chart feed can't be read from a browser, so `scripts/update_charts.py` fetches it on a schedule, completes each song with a preview URL, length and local price from the iTunes Lookup API, and writes plain JSON the page loads from its own folder. Each run also saves that day's order of song ids in `data/history/<cc>/` and records each song in `data/songs/` (split by the last two digits of its id), then works out every song's movement since the previous saved day, its peak and its days in the chart. A country whose feed fails keeps its previous chart and gets no history for that day. Search and price lookups run in the browser against `itunes.apple.com`, which allows it.

## Run it

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. To refresh the charts yourself:

```bash
python3 scripts/update_charts.py
```

## Put it online

**Vercel** (the main site): the project is imported from this repository, with Framework Preset *Other* and no build command, so every push to `main` deploys, including the daily chart commits.

**GitHub Pages** (a second copy): Settings → Pages → Build and deployment → Source: **Deploy from a branch** → Branch: **main**, folder **/ (root)** → Save.

**Daily charts** (needed for both):

1. Settings → Actions → General → Workflow permissions: **Read and write permissions**, so the chart job can commit.
2. Actions → **Update charts** → **Run workflow** once to check it works. After that it runs every day at 05:17 UTC.

## Adding a country

Add its two-letter Apple storefront code and name to `COUNTRIES` in `scripts/update_charts.py`, run the script, and commit `data/charts`. If the country's time zone should open its chart by default, add it to `TZ` in `js/app.js`.
