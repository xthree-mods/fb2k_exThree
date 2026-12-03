# ex[3] — a foobar2000 skin

A custom foobar2000 UI built on Spider Monkey Panel: a compact vertical
rail and Modern-style visuals. The name reads both as "ex-three" and as 
the three panels the skin splits into.The concept and feature set were developed 
for Windows Media Player 12 back in 2013 as **Xthree WMP Skin 2.0** that was 
never released, because WMP was dropped by Microsoft and its audio capabilities 
couldn't cover ASIO/DSD anyway. ex[3] is that skin reborn on foobar2000 — 
built with the help of Devin LLM SWE-2.


<!-- screenshot: skin/ex3.png -->

## Features

- **Custom chrome** — borderless window with its own titlebar
  (min / max / close, draggable, double-click = maximize).
- **Split layout** — rail panel (nav + transport + vertical volume),
  main view, status strip with seek bar and marquee track info.
- **Home** — full-area album art; artist info sidebar while playing,
  about block when stopped.
- **Playlist** — editable playlist-name field, source dropdown
  (Library / all playlists / New / restore deleted), live filter,
  library search, drag-to-reorder, middle-click menu (add to queue,
  sort by artist/album/date), Remove / Clear / Repeat mode.
- **Internet Radio** — radio-browser.info directory: top stations, genres,
  favorites, open-URL.
- **EQ** — 18 bands ±20 dB at the native Equalizer frequencies, applied
  through DSP presets (the rest of your DSP chain is preserved).
  7 fixed and saveable slots, spline (coupled) dragging.
- **Middle-click on the rail** — Preferences / Console / always-on-top /
  language.
- **Accent colour** picked automatically from the current album art.
- **Percent seek** — `Seek back/ahead 5%` and `10%` appear as bindable
  commands in Preferences → Keyboard Shortcuts.

## Requirements

- **foobar2000 x64** 2.x — installed or portable.
  Get it at https://www.foobar2000.org/download and run it once before
  installing the skin. foobar2000 itself is **not** bundled
  (redistribution is not permitted).

## Install

Download `ex3-setup.exe` from **Releases** and run it:

- detects an installed fb2k via the registry, or point it to a portable
  folder containing `foobar2000.exe` (x64 build is verified);
- drops components into the profile's `user-components-x64` —
  Columns UI, Spider Monkey Panel, Custom OpenHacks mod;
- the **layout** component applies a ready-made Columns UI layout and
  theme — existing `configuration/` is backed up first
  (`configuration.bak-<date>`); uncheck it to configure the layout
  manually (see below);
- stock **UIHacks** is detected and removed if present (conflicts with
  OpenHacks) — you'll get a prompt first;
- writes `ex3_lang.txt` from the OS UI language (skin falls back to `en`;
  switch later via rail middle-click).

Then launch foobar2000 — pick **Columns UI** as the user interface if
asked, done.

### Audio note

The skin needs no special output — it works on default WASAPI.
An ASIO / SACD / DSD stack (`foo_out_asio+dsd`, `foo_input_sacd`,
`foo_dsd_processor`, ASIOProxy) is **not** part of the installer —
install it manually if your chain uses it.

## Manual install

For the curious (or to run the skin without the installer):
1. Clone this repository
2. Copy `skin/` contents into `<profile>\ex3\`
   (`%APPDATA%\foobar2000-v2\ex3` for installed fb2k,
   `<fb2k dir>\profile\ex3` for portable).
3. Drop components into `<profile>\user-components-x64\`:
   `foo_ui_columns`, `foo_spider_monkey_panel` (x64),
   `foo_openhacks_mod` (a stock `foo_uihacks` won't do — the skin uses
   the mod's API).
4. Launch fb2k → choose **Columns UI** when asked.
5. Preferences → Display → Columns UI → **Layout**: build the tree
   `Vertical splitter → [SMP ~50px Locked] + [Horizontal splitter →
   SMP (main) / Spectrum analyser Locked / SMP ~45px Locked]`.
   The built-in CUI "Spectrum analyser" works as a layout panel.
6. In each SMP panel (right-click → Configure → Edit script) type — by
   hand, **not** via the file picker — one line:
   `include(fb.ProfilePath + "ex3\\panel_rail.js")`,
   `…\\panel_main.js`, `…\\panel_status.js`.
   (`fb.ProfilePath` keeps it portable; the picker would store an
   absolute path that breaks elsewhere.)
   A single `include(fb.ProfilePath + "ex3\\main.js")` on one
   full-window panel also works — that's the "full" mode.
7. Hide the stock chrome: View → uncheck toolbars / status bar / menu.

Reload after editing `skin/main.js`: right-click a panel → **Reload**.

## Repository layout

| Path | Contents |
|---|---|
| `skin/` | the skin — `main.js`, `panel_{rail,main,status}.js` stubs, `strings.json`, icon |
| `installer/` | Inno Setup script (`ex3.iss`), payload staging + build scripts, component manifest |
| `config/` | ready profile snapshot (dev) — split layout & settings |
| `contrib/` | dev PowerShell helpers (deploy, profile save/load) — see `contrib/README.md` |
| `docs/` | extra notes (`bass-player-plan.md`) |

## Building the installer

```
installer\stage-payload.ps1    # collects installer\payload from sources
installer\build.ps1            # stage + iscc -> installer\out\ex3-setup.exe
```

Needs Inno Setup 6/7. Component binaries are fetched into
`installer/components/` (see `manifest.json`) or picked up from a local
portable install — they are not committed to the repo.

## Credits

- **Xthree** — the original WMP12 skin (DeviantArt, 2012) whose
  unreleased 2.0 concepts this project continues. Design reference only;
  no Xthree assets are shipped.
- Components are bundled for convenience and remain the property of
  their authors — see `LICENSES.md` for per-component licenses.
- Skin code, tools and patches in this repo are **MIT** — see `LICENSE`.
