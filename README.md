# fb2k / ex[3] skin

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/xthree)

A custom, minimalist foobar2000 skin (Columns UI + Spider Monkey Panel) that turns
foobar2000 into a clean, modern media center: compact vertical navigation rail,
Modern-style visuals, multi-panel layout (Home, Playlist, 18-band EQ, Net Radio),
automated online artist metadata (bio, covers, backgrounds) — over foobar2000's
bit-perfect DSD/FLAC playback engine.

![ex3](skin/ex3.png)

## Screenshots

| Net Radio | Home — artist bio & background |
|---|---|
| ![Net Radio](docs/img/net_radio.png) | ![Home](docs/img/home_bio.png) |

## History & concept

`ex[3]` is the spiritual successor to **Xthree**, a Windows Media Player 12 skin
published on DeviantArt in 2012 —
[Xthree: WMP Skin](https://www.deviantart.com/xthreewmp/art/Xthree-WMP-Skin-332131533).
Xthree gathered thousands of downloads and reached DA's "Popular All Time" showcase.

Development of Xthree 2.0 never shipped: Microsoft dropped WMP, and its engine
couldn't cover modern audiophile workflows anyway (DSD512, SACD ISO, bit-perfect
ASIO output, custom DSP chains). `ex[3]` brings the compact rail and clean
aesthetics to **foobar2000** — an intuitive UI over an uncompromising audio engine.
The name reads both as *"ex-three"* and as the three panels the skin splits into.

Built with the help of Devin (SWE-2).

## Features

- **Custom chrome** — borderless window with its own titlebar (min/max/close,
  draggable, double-click to maximize).
- **Home** — full-area draggable album art; artist info sidebar while playing
  (bio, album, genre tags), rotating usage tips when stopped.
- **Playlist** — rename by click, source dropdown (Library / playlists / New),
  live filter, library search, drag-to-reorder, middle-click to queue or sort
  (artist/album/date).
- **Internet Radio** — radio-browser.info directory: search, genres, favorites,
  open-URL, right in the playlist area.
- **18-band EQ, real DSP** — ±20 dB at the native Equalizer frequencies, applied
  through DSP presets so the rest of your DSP chain (DSD processor etc.) survives.
  7 factory presets, 7 saveable slots, spline (coupled) dragging, animated preset
  transitions.
- **Artist metadata online** — last.fm / TheAudioDB / fanart.tv / Cover Art
  Archive, cached locally.
- **Auto accent** — UI accent colour picked from the current album art.
- **Percent seek** — `Seek back/ahead 5%` and `10%` as bindable commands in
  Preferences → Keyboard Shortcuts.
- **OS language** — UI text follows the Windows display language (written by the
  installer), English fallback.

## Requirements

- **foobar2000 x64** 2.x, installed or portable — get it at
  [foobar2000.org/download](https://www.foobar2000.org/download) and run it once
  before installing the skin. foobar2000 itself is **not** bundled
  (redistribution is not permitted).

## Install

Download **`ex3-setup.exe`** from [Releases](https://github.com/xthree-mods/fb2k_exThree/releases)
and run it. The installer:

- detects an installed foobar2000 via the registry, or accepts a portable folder
  containing `foobar2000.exe` (x64 build is verified);
- drops the required components into the profile — Columns UI, Spider Monkey
  Panel, custom OpenHacks mod;
- optionally applies the **ready-made layout + theme** — your existing
  `configuration/` is backed up first (`configuration.bak-<date>`); uncheck the
  *layout* component to keep your current setup and arrange panels manually;
- detects stock **UIHacks** and offers to remove it (it conflicts with OpenHacks);
- writes the OS UI language into the profile.

Launch foobar2000 — done. For bit-perfect output, install the audio components
manually (ASIO/DSD/SACD — see `LICENSES.md` for sources) and pick your device in
Preferences → Output.

## Manual install

If you'd rather not run the installer:

1. Install the three UI components into your profile's `user-components-x64`
   (download links in `installer/components/manifest.json`): Columns UI,
   Spider Monkey Panel x64, foo_openhacks_mod.
2. Copy `skin/` into the profile as `profile/ex3/`.
3. In Preferences → Display → Columns UI → Layout, build the split layout:
   - **Vertical splitter**: Spider Monkey Panel (rail, ~50px, locked) | horizontal splitter
   - **Horizontal splitter**: Spider Monkey Panel (main) | Spectrum analyser
     (locked, ~35px) | Spider Monkey Panel (status, locked, ~45px)
4. Point each panel at its script — **type the include line manually**, don't use
   the file picker (it would serialize an absolute machine-specific path):
   - rail: `include(fb.ProfilePath + "ex3\panel_rail.js")`
   - main: `include(fb.ProfilePath + "ex3\panel_main.js")`
   - status: `include(fb.ProfilePath + "ex3\panel_status.js")`
5. Write your language into `profile/ex3_lang.txt` (e.g. `en`, `ru`) — optional,
   defaults to English.

## Development

Want to hack on the skin? See [`contrib/README.md`](contrib/README.md) — portable
dev environment, live-linked skin files, profile snapshots. The installer build
build is one command (`installer/build.ps1`); releases are built by CI — see `.github/workflows/release.yml` and `AGENTS.md`.


### 🌐 API & Metadata Infrastructure Fund

`ex[3]` v1.0 works out-of-the-box using free-tier API endpoints. To elevate metadata accuracy and stability, we are gathering a **$158/year** fund to launch a dedicated server-side metadata proxy:

| Service / Resource | Cost ($/yr) | Impact on Metadata |
|---|---|---|
| **TheAudioDB Patreon Tier** | $96 | Multi-language bios (15 languages in 1 call) + high-res artwork |
| **Last.fm API Access** | $50 | Artist bio integration, tag lookup, similar artist recommendations |
| **Custom Domain** | $12 | Permanent dedicated API endpoint for the ex[3] proxy |
| **Proxy Infrastructure** | $0 | Powered by Cloudflare Workers (Free tier) |

**Architecture & Security:**
The proxy server securely handles all API keys server-side (keys are never exposed in the client). It pre-aggregates MusicBrainz `inc=url-rels`, Wikidata QIDs, Discogs, and multi-language bio sources into a single, ultra-fast cached response — completely bypassing client-side rate limits.

*Until the infrastructure target is reached, v1.0 continues to run 100% free using client-side calls to public endpoints (MusicBrainz, Wikidata, Deezer, Fanart.tv).*

☕ **[Support the Infrastructure Fund on Ko-fi](https://ko-fi.com/xthree)**

## Credits

- **Xthree** by Xthree.net — the original WMP skin series this project continues
  (reference only, no assets redistributed).
- Component licenses and redistribution notes: [`LICENSES.md`](LICENSES.md).
- Skin code, scripts and patches in this repo are **MIT** — see [`LICENSE`](LICENSE).
