# Clearsong

**Free music you're allowed to keep.**

Clearsong searches the openly licensed parts of [Internet Archive](https://archive.org) and plays or downloads the results. Every track is public domain or Creative Commons, and each one shows its licence in plain words: can you share it, use it in a monetised video, remix it, and do you need to credit the artist.

It is one static page (`index.html`) with no build step and no server. Search and files come straight from Internet Archive's public API.

## Sources

| Category | Internet Archive collection | What it is |
|---|---|---|
| Music | `netlabels` (with a Creative Commons licence) | Independent labels publishing under CC |
| Live | `etree` (with a Creative Commons licence) | Live Music Archive: bands that allow fans to record and share shows |
| Classical | `musopen` | Public-domain and CC0 classical recordings |
| Audiobooks | `librivoxaudio` | LibriVox: volunteer readings of public-domain books |

A result without a stated licence is dropped (LibriVox excepted: it is public domain throughout).

## How it runs

- **Live mode:** on load the page checks it can reach `archive.org`. If it can, search queries the archive's `advancedsearch` API (top 12 releases, up to 3 tracks each, read from each item's file list), and play and download use the archive's own file URLs.
- **Preview mode:** where the page can't reach the internet, it searches the 12 featured tracks built into the page and plays the 30-second clips in `clips/`.

## Put it online with GitHub Pages

1. Settings → General → Danger Zone → Change visibility → Public (GitHub Pages is free for public repositories).
2. Settings → Pages → Build and deployment → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.
3. After a minute or two the site is at `https://<your-username>.github.io/clearsong/`.

To try it on your computer instead: `python3 -m http.server` in this folder, then open http://localhost:8000.

## Preview clip credits

The files in `clips/` are 30-second excerpts of the featured tracks, cut and loudness-normalised for this preview. The full recordings are on Internet Archive.

| Clip | Track | Artist | Licence | Source |
|---|---|---|---|---|
| 01 | Reliable Source | Nicolas Falcon | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [archive.org](https://archive.org/details/NicolasFalcon-NicolasFalconaaahh011) |
| 02 | Tall Oak Tree | Nicolas Falcon | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [archive.org](https://archive.org/details/NicolasFalcon-NicolasFalconaaahh011) |
| 03 | Apollo | BLUnderwood | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [archive.org](https://archive.org/details/BLUnderwood_Geo_Sync_Deluxe) |
| 04 | Spring I | Memphis | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [archive.org](https://archive.org/details/JOAT022) |
| 05 | Elevación | DCM | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [archive.org](https://archive.org/details/MNF022_DCM--Elevacion) |
| 06 | Break North | Deadman & Digi Hartatak | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [archive.org](https://archive.org/details/breaknorth) |
| 07 | Harmonica Blues | Larry Heyl | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [archive.org](https://archive.org/details/harmonica_blues) |
| 08 | Worthless | Delta Legends | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [archive.org](https://archive.org/details/AllOverAgain_201707) |
| 09 | Nocturne in C sharp minor, Op. 27 No. 1 | Frédéric Chopin (Musopen) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | [archive.org](https://archive.org/details/musopen-chopin) |
| 10 | Ballade No. 1 in G minor, Op. 23 | Frédéric Chopin (Musopen) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | [archive.org](https://archive.org/details/musopen-chopin) |
| 11 | The Daily Miracle | Arnold Bennett (LibriVox) | Public domain | [archive.org](https://archive.org/details/twenty-four_hours_a_day_librivox) |
| 12 | A Scandal in Bohemia | Arthur Conan Doyle (LibriVox) | Public domain | [archive.org](https://archive.org/details/adventures_holmes) |

## Status

Prototype. Next up: a "Report this track" button for anything uploaded without permission, Jamendo as a second source (needs a free API key), and "Load more" past the first 12 releases.
