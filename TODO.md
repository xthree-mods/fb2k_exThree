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


## Artist metadata pipeline — bio, bg, tags (unified)

Research + source inventory: `docs/artist-bio-research.md` (verified Dec 2026).

DONE (61754f9, runtime verification pending — watch Console `[hi]`/`[json]`):
input normalization, MB serial queue + exact/score pick, wikidata sitelinks
localized extracts, cache without versioning (positive 30d / negative 1d,
validators against empty-response poisoning), UA with contact.

### v1.x — keyless only (current release scope)

Ship with free sources only: musicbrainz + wikidata + wikipedia + deezer +
fanart.tv + coverartarchive. No keys, nothing to fund.

- **Google "AI Overview" as a bio source — REJECTED**: it is not an API;
  scraping google.com search HTML violates ToS, is rate-limit/captcha-walled
  within hours at client scale, and the markup breaks monthly. The legit
  sibling is the **Gemini API** (AI Studio): free tier exists and any user
  can mint a key in minutes — viable as a *user custom key* source.
  Caveats for the TODO pile: LLM bios hallucinate (confabulated facts for
  small artists — worse than no bio), need a strict prompt ("answer only
  if the artist is real and known; say UNKNOWN otherwise"), and generated
  text is not a sourced bio — mark it visibly (`AI-generated` tag) if ever
  used. Verdict: optional power-user source only, never a default.

### Post-release — paid sources via thin proxy + API fund

- **Proxy** (Cloudflare Worker / Vercel function): keys live server-side,
  skin calls the proxy, per-IP rate limit protects quota. Keys NEVER ship
  in the repo — anything embedded in main.js is one grep away from abuse;
  last.fm suspends shared keys (error 26), and a dead key = dead metadata
  for ALL users. Keyless cascade stays first in the chain so a proxy/pool
  outage degrades gracefully to wikipedia-only.
- **Pool services through the proxy**: theaudiodb Patreon key (bios in 15
  languages in ONE call — best data-per-call), last.fm Pro key (bio + tags
  + similar artists — revives the tags/similar feature, currently unfilled),
  discogs token (free but personal — proxy can hold a project token;
  best underground coverage).
- **User Custom Key tier** (Options view): per-service fields stored in
  window props `ex3.key.tadb` / `ex3.key.lastfm` / `ex3.key.discogs` /
  `ex3.key.gemini`; a user key always wins over the pool, keeping pool
  quota for everyone else. Options -> About: "ex[3] uses a shared API key
  pool..." + per-service status line (key: pool/user/none).
- Proxy API surface sketch: `GET /bio?artist=...&lang=xx` -> aggregated
  `{bio, tags[], similar[], src}` with server-side cascade + cache
  (cloudflare KV / vercel edge config), so clients stay thin.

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

