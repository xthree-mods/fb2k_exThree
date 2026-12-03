# TODO

## Full localization (all Windows languages)

Design is in place: installer writes the OS UI language as ISO 639-1
(primary LANGID table in ex3.iss) into `profile\ex3_lang.txt`; skin loads
`strings.json[lang]`, falls back to en per-key. What is missing:

- **Coverage**: strings.json currently has en + ru, tooltips/menu keys only.
  Inventory ALL user-visible strings (sidebar items, buttons, status bar,
  about/tips block, playlist/radio/EQ labels, sort menu, queue messages)
  and move them into strings.json keys.
- **Translations**: add languages Windows supports — at minimum the top
  tier: de, fr, es, it, pt, nl, pl, uk, ja, ko, zh, tr, cs, sv.
- **Testing matrix**: per language — write the code into `ex3_lang.txt`,
  reload, verify: no clipped/overflowing strings in rail tooltips (widths!),
  sidebar items, status bar marquee, CJK rendering in the bundled fonts
  (may need font fallback for ja/ko/zh — check F.* font creation).
- ABOUT_PHRASES usage tips are inline English — needs the same treatment.


## Artist bio: localization + multi-source search (research)

Current state (034631e): bio = Wikipedia intro extract, ENGLISH ONLY for
now; mbid = MusicBrainz artist search (feeds fanart.tv). Last.fm
artist.getInfo went Pro-only upstream (error 33, 403), theaudiodb demo
key 123 is dead (404). Think through:

- **Localized bio**: how to do non-en bios right. Naive per-lang wiki
  search has entity-mismatch risk and thin coverage. Proper path:
  resolve the Wikidata entity once (from the en hit or the MusicBrainz
  artist relation), then read the sitelink in the skin language - correct
  article guaranteed, falls back to en when the lang edition has no
  article. Alternative: translate the en bio - needs a translation API
  (costs money, quality varies).
- **Multi-source search**: design a cascade/merge over every viable
  source - wikipedia, wikidata, musicbrainz, last.fm, theaudiodb,
  discogs (free personal token, has artist profile text), deezer.
  Per-field merge priority (bio longest-first? tags from where?), per-source
  caching keys, rate-limit budgets (musicbrainz 1 req/s).
- **Which keys to pay for**: inventory + prices -
  last.fm Pro (artist.getInfo is now Pro-gated - check current terms/price),
  theaudiodb (registered key required; free tier vs patreon tier - check
  what still works), discogs (free but rate-limited), fanart.tv (free key
  is fine), deezer/wikipedia/wikidata/musicbrainz (free, no key).
  Decision: ship keyless defaults + optional user-supplied keys in config,
  or pay for a project key - and which one gives the best bio/tags/similar
  per dollar.

## DSP ideas

- **Crossfade toggle** (interesting): stock Crossfader DSP can be
  added/removed via `config.fb2k-dsp` presets — same mechanism as the EQ
  blob swap; fade params only in its own prefs dialog.
- **WOW replacement** (research): `foo_dsp_fsurround` (spatial widen) for
  WOW 3D; bass via `foo_dsp_effect` (Dolby HP/crossfeed/bass boost) or a
  VST host (`foo_vst` + free widener/enhancer). Skin can toggle chain
  membership only; params live in each DSP's own dialog.
- ~~EQ autolevels~~ — doubtful feature: ReplayGain only attenuates, no
  real win. Candidates for removal: `ex3.autolvl`, `ex3.avlbase` props.

## Light theme (idea)

Auto accent now handles the colour side; a light skin variant needs:
inverted `C` palette (bg/track/side/fg), darkening pass for too-LIGHT
extracted accents (mirror of the current lift in `accentFromImage`),
`contrastOn` already covers fg-on-accent. Trigger could reuse the same
luminance test — light art -> light theme.

## Home bg pipeline — needs logging debug session

Symptom (as of b4fd40e): bg now arrives ~5s late sometimes, and sometimes
never. Downloads clearly happen (image appears instantly on next track —
WinINet cache), so the loss is in the assign/display step, not the wire.

Already ruled out:
- seq guard discarding downloaded images -> replaced with artist/album
  identity guards (`ar === hiArtist` / `al === hiAlbum`)
- `on_playback_stop(reason 2)` mid-transition `hiUpdate` -> skipped
- bare `Eval()` returning stale meta -> `EvalWithMetadb` everywhere playing
- single-attempt downloads -> 3 tries with 1.5/3s backoff in dlImage +
  httpGetJson

Debug plan: sprinkle `console.log` (fb2k Console view) with artist/album
context on: hiUpdate entry/early-return, hiApply, each dlImage start and
cb result (img null?), each guard rejection (`!hiBgImg`, `ar !== hiArtist`),
and `window.Repaint()` after assign. Suspects left: dlImage cb seeing
`img===null` (bad write/gdi.Image fail), competing same-tag temp files
(`ex3_img_bg` shared by 3 racing sources — could give a wrong/truncated
image), `window.Repaint()` from inside the COM onreadystatechange handler
being swallowed (workaround: defer via setTimeout 0).

## Pending verification / cleanup

- Native-EQ sync from `config.fb2k-dsp` — runtime test still needed.

## Release pipeline — GitHub Actions — DONE

`.github/workflows/release.yml`: по тегу `v*` и вручную (workflow_dispatch).
windows-latest → winget Inno Setup 7 → `fetch-components.ps1` (качает cui/smp
по прямым URL из `installer/components/manifest.json`; openhacks_mod закоммичен
— наш билд, 86 KB) → `build.ps1 -Version <tag>` → artifact + GitHub Release
(`ex3-setup-v<x.y.z>.exe`, release notes auto).

