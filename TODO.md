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


## Artist bio: reliable multi-source pipeline

Research DONE — full findings, source inventory (verified Dec 2026) and
the cascade design in `docs/artist-bio-research.md`. Key conclusions:

- Instability is architectural, not flaky APIs: entity resolution by wiki
  search lottery instead of curated MusicBrainz url-rels -> wikidata QID
  -> sitelinks chain. Also: no negative caching (retry storms), cache
  keyed by raw name, UA lacks contact info (violates Wikimedia 2026
  policy), en-only.
- Keys: last.fm API is Pro-only since 2026-12-01 ($4.99/mo, key OWNER) —
  optional user key only. theaudiodb real key = $8 Patreon — best
  data-per-call (bios in 15 langs in one call), optional. discogs = free
  user token, best underground coverage. Keyless backbone
  (MB+wikidata+wikipedia) already covers ~100% mainstream.

Implemented (61754f9, runtime verification pending — watch the Console
`[hi]`/`[json]` logs on real tracks):

- DONE 0. input normalization (normArtist/normTitle) — multi-artist split
  keeps PRIMARY with full-string retry, snake_case, bracket strip, VA skip;
  space-padded slash only (AC/DC survives)
- DONE 1-2. MB search limit 5 + exact/score pick; url-rels -> wikidata QID;
  MB serial queue 1 req/s
- DONE 3. wikidata sitelinks -> exact-title extract in skin language, en
  fallback; search lottery demoted to last resort
- DONE 5 (partial). no cache versioning, positive 30d / negative 1d, empty
  API responses not cached (validators incl. legacy hits), UA with contact
- TODO 4. fallback chain: discogs -> theaudiodb -> last.fm with optional
  user keys (ex3.key.* props) — not implemented yet

## API key pool vs user keys (funding model)

Goal: metadata works out of the box for everyone, power users can bring
their own keys. Two tiers in a future Options view:

- **Default — Community Key Pool**: project keys (TheAudioDB Patreon,
  last.fm Pro) funded via the Ko-fi API fund; skin ships ready-to-use
- **User Custom Key**: per-service fields in Options (window props
  `ex3.key.tadb` / `ex3.key.lastfm` / `ex3.key.discogs`); a user key
  always wins over the pool, keeping pool quota for everyone else

CRITICAL design problem — keys in a public repo are not keys at all:
- anything embedded in main.js is one grep away from abuse; last.fm
  explicitly suspends shared keys (error 26), theaudiodb Patreon terms
  assume a single project. A leaked/abused key = dead metadata for ALL
  users, exactly what the pool is meant to avoid
- options: (a) thin proxy — a small Cloudflare Worker / Vercel function
  holding the keys server-side, skin calls the proxy; adds hosting but
  keys never ship; rate-limit per IP to keep quota sane. (b) ship keys
  obfuscated and accept the risk — NOT recommended. (c) user-keys-only,
  no pool — zero cost but out-of-the-box experience dies
- recommendation: (a) proxy, fallback chain stays keyless-first so a pool
  outage degrades gracefully to wikipedia-only
- also needed for either path: Options -> About section text — "ex[3]
  uses a shared API key pool..." + per-service status line (key present:
  pool/user/none)

- TODO tags/similar artists still unfilled (last.fm was the source)

Open verification questions listed at the end of the research doc.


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

