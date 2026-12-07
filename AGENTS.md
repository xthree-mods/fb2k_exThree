# AGENTS.md — ex[3] skin for foobar2000

Custom foobar2000 skin on **Spider Monkey Panel 1.7.26.5.1** + **Columns UI**, styled
after the WMP12 "XIII" skin (compact vertical rail, Metro/Windows-Store look).
Goal: convenient daily UI over fb2k's ASIO + DSD512 audio stack.

## Layout of this repo

| Path | Contents |
|---|---|
| `skin/main.js` | THE skin — single SMP script, ~3100 lines, all views inside |
| `skin/strings.json` | bundled UI strings; language = `profile\ex3_lang.txt` — installer writes the OS UI language as ISO 639-1, skin matches keys and falls back to en |
| `skin/panel_{rail,main,status}.js` | split-panel stubs — set `EX3_PART`, include `main.js` |
| `skin/ex3.svg` / `ex3.png` | logo assets |
| `installer/` | Inno Setup 7 installer: `ex3.iss`, `stage-payload.ps1`, `build.ps1`, `fetch-components.ps1`, `components/` (archives + `manifest.json`), `payload/`, `out/` (both gitignored) — details in the Installer section below |
| `contrib/` | PowerShell: `install-components.ps1`, `deploy-skin.ps1`, `save/load-profile.ps1` — dev setup in `contrib/README.md` |
| `docs/` | `bass-player-plan.md` — shelved own-player research |
| `config/` | committed profile snapshot — ready split layout; `save/load-profile.ps1` |
| `LICENSE` / `LICENSES.md` | MIT (our code) / per-component license table for the bundle |
| `_portable/` | (gitignored) portable fb2k x64 2.26.3 + profile |
| `_XIII WMP/` | (gitignored) original WMP skin reference — xthree.wms/xthree.js/Screens |

Skin is live-linked: `_portable/profile/ex3/*` are hardlinks → `skin/*`
(created by `contrib/deploy-skin.ps1`). Edit `skin/main.js`, then in fb2k
right-click the panel → **Reload** to see changes. A directory junction is
NOT usable: SMP >= 1.7.26 refuses to open files through "untrusted mount
points", and Inno likewise skips junctioned target dirs. Hardlinks need
skin\ and the profile on the same volume; re-run deploy-skin.ps1 after
adding new files to skin\. Tools that save by write-temp+rename (most
editors, some agent file tools) silently SEVER the link — the profile
copy then goes stale. If changes stop appearing after Reload, check the
link count (`ls -la skin/main.js` — should be 2) or hashes, and re-run
deploy-skin.ps1 to re-link.

## Skin architecture (`skin/main.js`)

- **Split-panel mode**: one script serves 1 or 3 SMP panels. Stub files
  `skin/panel_{rail,main,status}.js` set `EX3_PART` then include `main.js`
  (default part `full`). `HAS_RAIL`/`HAS_MAIN`/`HAS_STATUS` gate painting, mouse, timers and
  callbacks. Cross-panel sync via `window.NotifyOthers`/`on_notify_data`:
  `ex3.view` (rail→main, rail owns the view state), `ex3.accentDyn` (main→all,
  extracted art colour). Language: `profile\ex3_lang.txt` (installer writes the
  OS UI language; skin matches against bundled `strings.json`, falls back to
  `en`). In split mode `applyCaption` runs in the rail
  panel (it's the full-height column — window-drag zone = bottom STATUS_H px).
  CUI layout for it: Vertical splitter [rail ~50px | Horizontal splitter
  [main | Spectrum analyser panel | status ~45px]] — CUI's built-in
  "Spectrum analyser" works as a layout panel (foo_vis_spectrum_analyzer NOT
  needed).
- Single `on_paint` dispatcher; views: `home` (full-area album art, black bg,
  artist-info / about sidebar), `playlist` (tracks), `radio` (Net Radio —
  radio-browser directory, its own sidebar: Tune In / Genres / Favorites /
  Open URL), `eq`.
- Home stopped-state sidebar (`drawHomeAbout`): `ex[3]` header + rotating
  usage tips (`ABOUT_PHRASES` `{t,d}`, new random tip on stop, then rotates
  every `ABOUT_ROT_MS`=8s via the same 160ms sidebar interval) + two CTA
  buttons fading in 3s after stop: "Give us a star on GitHub"
  (`GITHUB_URL`) and "Support project" (`SUPPORT_URL` = ko-fi) — both via
  `openUrl()` (WScript.Shell + try/catch logging through `nlog`).
- Artist bio pipeline (`hiFetch*`): normArtist/normTitle input normalization
  (multi-artist split keeps PRIMARY + full-string retry, snake_case, bracket
  strip, VA skip) -> MusicBrainz serial queue 1 req/s (search limit 5,
  exact/score pick) -> url-rels -> wikidata QID -> sitelinks -> exact-title
  wiki extract in the skin language (en fallback; full-text search = last
  resort). Cache `profile/ex3/cache/meta/`: per-artist json positive 30d /
  negative-miss 1d, `_api.json` URL cache stores only validator-passed
  responses — wipe the dir manually when the format changes. Design +
  source inventory: `docs/artist-bio-research.md`.
- Playlist view source switch (`plSrc` 'pl'|'lib'): chevron dropdown =
  Library | playlists | + New; sidebar header reads `Library`/`Playlist`.
  Sidebar items support `dis: () => bool` (greyed, no hover, click blocked).
  Library mode maps items: Add media → `Library/Configure`, Clear all →
  `Library/Remove dead items`, Load/Save disabled.
- Playlist middle-click: on a track row = Add to queue
  (`plman.AddItemToPlaybackQueue`); on empty list area = sort menu
  (artist/album/date `SortByFormatV2` patterns). Last sort kept per playlist
  in `plSort[idx]` → checkmark; `plSortSelf` guards own sorts (set BEFORE
  SortByFormatV2 — callback may fire synchronously); cleared on
  items_added/removed/external reordered.
- Drag-reorder gotcha: `fb.DoDragDrop` returns the `on_drag_over` effect, not
  the drop effect — internal drop sets `plDropHandled` so the post-drop
  "moved out → RemovePlaylistSelection" path doesn't delete just-moved rows.
- Percent-seek hotkeys: `SEEK_CMDS` + `fb.RegisterMainMenuCommand(id,name)`
  in the rail panel only (identity = panel name + id — duplicates collide);
  `on_main_menu_dynamic(command_id)` seeks ±5%/±10%. Bindable in
  Preferences → Keyboard Shortcuts under SMP script commands.
- Playlist header: click name → inline rename (shared caret machinery);
  chevron `drawIcon` falls back to `drawIconVec` when `ICON_GLYPH[id]` is
  undefined (chev has no MDL2 glyph).
- Constants: `RAIL_W=50`, `SIDE_W=180` (view sidebars), `HOME_SIDE_W=180`,
  `TITLE_H=1`, `STATUS_H=20`, `SEEK_H=STATUS_H+5`, `ROW_H=24`. Bottom zone:
  seekbar flush under content, status row = elapsed | marquee title |
  remaining | bitrate chip.
- Rail: `btnBack` (← → home) on top, then nav (gear → native Preferences /
  Playlist / Net Radio / EQ — toggle back to home), transport bottom (mute,
  prev, stop, next, play), vertical volume slider above mute. Middle-click on
  the rail = context menu (Preferences / Console / Always on top).
  No manual language switch — language is fixed at install time.
- Custom chrome: `TITLEBAR_H=22`, `TB_BTN_W=34`, FICON.tb (11px icons);
  ICON_OFF shifts rotated prev/next glyphs right (+2) to counter font-metric
  offset. When `frameStyle>0` the main panel draws a titlebar strip with
  min/max(restore)/close buttons (`UIH.OhMinimize()`, `UIH.WindowState`
  0/1/2, `UIH.OhClose()` → `fb.Exit()` fallback). PseudoCaption drag zone =
  top strip defined by Left=RAIL_W + Right=3*TB_BTN_W margins and Top=0 +
  Height=TITLEBAR_H (Bottom DISABLED — a bottom margin needs window.Height
  which is ~0 at panel init and would stretch the rect over the whole
  window); mod adds dbl-click→max (requires the CUI-class DLL patch above).
  frameStyle is fixed = 2 (borderless, no option).
- Volume: cubic dB curve `volFromY`/`volPosFromDb` (top half = 0..-12.5dB).
- Theme: `C` colors, `ACCENTS[]`, persisted via `window.GetProperty('ex3.*')`.
  Accent is always AUTO (no option): dominant art colour via
  `img.GetColourSchemeJSON` (`accentFromImage`/`updateAccentDyn`, HSL-scored,
  dark colours lightened), broadcast as `ex3.accentDyn` to other panels.

### Equalizer — REAL DSP, not visual-only

- 18 bands ±20dB matching fb2k's native Equalizer DSP frequencies
  (55..20k, `DSP_FREQS`/`EQ_FREQS`).
- **Format**: `config.fb2k-dsp` is JSON `[{guid,name,data}]`; Equalizer GUID
  `82AEF845-DCC3-4DA5-9D80-E9A972B2140D`; `data` = base64 of 18 bytes,
  `byte = 20 - gain` (flat=0x14).
- `dspWriteAndApply(name, gains)`: reads live `config.fb2k-dsp`, swaps only the
  Equalizer blob, writes `dsp-presets/ex3.fb2k-dsp`, applies via
  `fb.SetDSPPreset(idx)` — preserves other DSPs (DSD processor etc).
  `dspPresetIdx` caches the index.
- Apply triggers: band drag release, end of preset animation, Enabled toggle,
  Spline toggle, panel init.
- Modes tab bar: **Fixed** (`EQ_FIXED` — 7 factory presets as precomputed
  18-band vectors, ported from xthree 10-band curves) / **Load** (slots 1-7
  from `ex3.eqSlotN` props) / **Save** (digits blink red; click slot = write
  `ex3.eqSlotN`, auto-back to Load).
- Animation: `eqPresetMove` + 51ms timer, three-speed approach
  (±1 / ±0.1 / ±0.01, snap under 0.01) — ported from xthree.js.
- **Spline**: coupled drag — neighbors follow with gaussian weights
  `SPLINE_W=[0.8,0.4,0.135]`; applied DSP values also binomial-smoothed.
- Known limitation: `SetDSPPreset` rebuilds the whole chain (~1s lag before
  audible change + output buffer drain). SMP has no per-DSP `set_config` API —
  checked DLL exports (only GetDSPPresets/SetDSPPreset/on_dsp_preset_changed).
- EQ slot/prop persistence: `ex3.eq`, `ex3.eqSlot0-6`, `ex3.eqMode`,
  `ex3.eqOn`, `ex3.spline`.

### Window chrome via OpenHacksMod

- `new ActiveXObject('OpenHacksMod')` (ProgID also tries `OpenHacks`,
  `UIHacks`). `UIH.WindowFrameStyle = 2` applied at panel init — always borderless.
- **CUSTOM BUILD**: `_build/foo_openhacks_mod` (source committed since
  2026-12-07; only bin/temp artifacts stay ignored) is
  simear2004/foo_openhacks_mod (main-en v0.1.5.6) + local
  patches listed in `_build/README.md` — sees the CUI window class natively
  and adds `MinWindowWidth/MinWindowHeight` COM props enforced via
  `WM_GETMINMAXINFO` (window can't shrink below 552x400; skin sets them at
  startup, no DLL rebuild needed to change them). Shipped as
  `installer/components/foo_openhacks_mod.fb2k-component` (x64); build cmd in
  `_build/README.md`.
- Drag zone for borderless = bottom status row (`applyCaption`,
  PseudoCaption margins updated in `on_size`).
- NOTE: OpenHacksMod has **no Aero/transparency API** — real UIHacks is dead
  and incompatible. Other API: `MenuBarVisible`, `StatusBarVisible`,
  `Fullscreen`, `ToggleFullscreen`, `WindowState`, `EnableWin10Shadow`,
  `DisableResizeWhenMaximized/Fullscreen`.

## Installer (`installer/`)

- `stage-payload.ps1` builds `payload/` = skin + `configuration/` +
  `theme.fth` + 3 UI components (cui, smp, openhacks_mod) — preferring fresh
  `_portable` copies, falling back to unpacking archives from
  `installer/components/` (3 different zip layouts; `.fb2k-component` must be
  copied to `.zip` for `Expand-Archive`). Audio components are NOT bundled —
  manual install only.
- `ex3.iss` (Inno Setup **7**): registry-detects installed fb2k or accepts a
  portable dir via a **custom page** (stock `TInputDirWizardPage` rejects
  `/`, quotes, trailing `\` — our `NormalizeDir` fixes that). Validates
  `foobar2000.exe` + PE machine `0x8664` (x64-only). Scans
  `user-components-x64` → ReadyMemo lists existing comps; stock UIHacks =
  conflict warning + `[InstallDelete]` (both would hook the same window).
  `configuration\` backed up to `.bak-yyyymmdd-hhnnss` via robocopy (rc 0/1 =
  ok) only when the `layout` component is ticked. PostInstall:
  `GetUserDefaultUILanguage` (external kernel32, `Cardinal`) →
  `ex3_lang.txt` via `SaveStringToFile` + `AnsiString`.
- Inno 7 gotchas already hit: NO inline `;` comments in `[Setup]` directives
  (they leak into the value → BadDirName32); `GetDateTimeString` separators
  are `Char` not `String` (`''` → Type Mismatch, use `'-'`);
  `TInputDirWizardPage.Add` = 1 param; no `DirectoryCopy` /
  `GetSystemUILanguage` builtins; `DefaultDirName` mandatory even with
  DirPage off.
- Build: `installer/build.ps1` (stage + ISCC, finds Inno 7 or 6) →
  `installer/out/ex3-setup.exe`. `SetupLogging=yes` is on — logs land in
  `%TEMP%\Setup Log *` with `ex3:` markers.

## Verification

- Syntax: `node --check skin/main.js` → `SYNTAX_OK`.
- Runtime: Reload SMP panel; test EQ modes, slots, drag, Reset, spline;
  check `dsp-presets/ex3.fb2k-dsp` updates; confirm DSD chain intact.
- Installer: run `out\ex3-setup.exe` on a portable-fb2k copy → check payload
  landed under `<fb2k>\profile\`, backup dir created, `ex3_lang.txt` set.

## Environment notes

- Portable fb2k x64 2.26.3; components in `_portable/profile/user-components-x64/`
  (component inventory for the bundle: `installer/components/manifest.json`;
  SMP docs at
  `_portable/profile/user-components-x64/foo_spider_monkey_panel/docs/js/`).
- Output: `foo_out_asio+dsd` → ASIO; SACD via `foo_input_sacd`;
  `foo_dsd_processor` optional (PCM→DSD512).
- Output buffer affects EQ apply latency (buffer + ~1s chain rebuild).
- Repo: `origin` = git@github.com:xthree-mods/fb2k_exThree.git (public, xthree-mods org).

## Never edit profile `.cfg` files by hand

`configuration/*.dll.cfg` are binary cfg streams (`[guid][u32 size][blob]`,
nested) with an integrity hash in header bytes 16..32 — not a standard
md5/sha. Any byte edit, even with all length fields fixed, makes fb2k report
"Error reading configuration file (Corrupted / Unsupported format)".
Change settings only through the fb2k UI, close fb2k, then
`contrib/save-profile.ps1`. SMP panel script paths: pick the file under
`profile\ex3\` in Configure → SMP serializes it as `locationType: 2`
(profile-relative, portable).
