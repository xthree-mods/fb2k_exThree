# Artist bio: multi-source research (Dec 2026)

Goal: bio/tags/image for the playing artist with **~100% hit rate** for
mainstream and best-effort for small/local artists, keyless by default,
localized to the skin language.

## TL;DR — the design that works

```
artist name
   │
   ▼
1. MusicBrainz search (limit 5) ──── exact-match/score pick ──► mbid
   │
   ▼
2. MusicBrainz lookup artist/<mbid>?inc=url-rels
   ├──► wikidata QID  (human-curated — THE disambiguation answer)
   └──► wikipedia URL (fallback link)
   │
   ▼
3. Wikidata wbgetentities props=sitelinks
   ├──► xxwiki article exists? → fetch intro extract in SKIN LANGUAGE
   └──► else → enwiki extract
   │
   ▼ (gaps / no wikipedia article)
4. Fallback chain: discogs profile → theaudiodb → last.fm
   │
   ▼
cache: keyed by mbid (rename-proof), positive 30d / negative 1d
```

The current instability is **not** "flaky APIs" — it is architectural:
we resolve the entity by wiki full-text search lottery instead of using
the curated links that already exist.

## Why bio loading is unstable today

| Cause | Effect |
|---|---|
| Resolution by en.wikipedia `generator=search` top-3 + regex on the description field | small artists have no `description` → skipped; ambiguous names (band vs film/city) misresolve or miss entirely |
| MusicBrainz `limit=1` blind first-hit | same-name artists (very common: "Nectar", "Mirage", russian vs western bands) → wrong mbid or silence |
| mbid never used for `url-rels` lookup | the one reliable link to the correct wiki article is unused |
| Negative results not cached | every track change re-hammers the APIs → rate-limit-ish flakiness, plus 4× retry storm per source |
| Cache key = artist name string | case/whitespace variants duplicate entries; translit variants never hit |
| User-Agent `ex3-skin/1.0` without contact info | violates Wikimedia's 2026 UA policy — new rate limits are enforced per-UA, unidentifiable UAs get throttled first |
| en-only pipeline | RU listeners get English bio even when a ru.wiki article exists |

## Source inventory — verified December 2026

### Keyless, reliable (the backbone)

**MusicBrainz** — free, no key. Strict **1 req/s** (serialize!). No bio text,
but `inc=url-rels` on the artist lookup returns **human-curated** relations:
`type: "wikidata"` → exact QID, plus direct wikipedia/discogs/lastfm links.
This is the single most valuable call in the pipeline — it converts a fuzzy
name into a confirmed entity.

**Wikipedia Action API** — free. 2026 rules (mediawiki.org/wiki/Wikimedia_APIs/Rate_limits):
- descriptive User-Agent **with contact** is mandatory:
  `ex3-fb2k-skin/1.0 (https://github.com/xthree-mods/fb2k_exThree)` — ours currently lacks the contact part
- ≤3 concurrent requests, honor `Retry-After` on 429, gzip accepted
- `prop=extracts&exintro&explaintext` = clean intro bio text

**Wikidata** — free, same infra/etiquette as Wikipedia.
`wbgetentities?ids=Q###&props=sitelinks&sitefilter=ruwiki|enwiki` — the
**only correct** localization mechanism: resolve the entity ONCE, then ask
which language editions have an article. No search lottery per language.

**Deezer** — free, no key, already used: artist images, no bio text.

### Free but auth-required

**Discogs** — free personal access token (user generates in 1 click at
discogs.com/settings/developers), 60 req/min, needs custom UA.
`GET /artists/<id>` → `profile` = user-written bio text (English, often
excellent for small/underground artists where wiki coverage is thin),
plus members/aliases. Search endpoint gives the artist id.
**No localization.** Best fallback for the long tail.

### Paywalled (as of this month!)

**Last.fm** — ⚠️ **since 1 December 2026** API keys require a **Pro
subscription of the key owner**: $4.99/mo or $49.99/yr. End users of an app
don't need Pro — only the key owner. But embedding a Pro-backed key in a
public repo = sharing it with the world (and Last.fm can suspend keys:
error 26). artist.getInfo has native `lang` param (ISO 639-1) and returns
both truncated summary and full bio + tags + similar artists. **Verdict:
not viable as a shipped default; optional user-supplied key only.**

**TheAudioDB** — free key `123` is now demo-tier (many endpoints return
only canned test data — confirmed in their forum). Real key = **$8 Patreon
tier**. One call returns `strBiography` in **15 languages** (EN DE FR CN IT
JP RU ES PT SE NL HU NO IL PL) + artwork + genre/mood/style. Best
data-per-call of all sources. **Verdict: ideal optional key; too expensive
to mandate, too good to ignore as an option.**

## Proposed pipeline (implementation plan)

### Stage 0 — input normalization (currently MISSING — raw `%artist%` goes straight to lookup)

Real-world tags/radio metadata are dirty. Normalize BEFORE any API call,
keep the raw string for display:

**Artist:**
- split multi-artist strings, keep the PRIMARY (first): separators
  `feat.`/`ft.`/`featuring`/`vs`/`with`/`&`/`,`/`;`/`|`/​`/`/` and the cyrillic `фит`.
  fb2k multi-value artist fields also collapse to `A, B` — same split covers it
- snake_case: if the name has underscores and NO spaces, `Artist_Name` → `Artist Name`
- strip trailing `(...)`/`[...]` junk; collapse whitespace
- `Various Artists` / `VA` (any lang) → skip bio fetch entirely (no such entity)
- fallback: if the normalized primary misses everywhere, retry once with the
  full original string (some duos are single entities: "Simon & Garfunkel")

**Title** (matters for deezer track/album lookup, esp. radio ICY):
- strip bracketed suffixes `(Remix)`, `[Radio Edit]`, `(feat. X)`, `(Live ...)` —
  search engines match better on the canonical title; display keeps the raw one
- radio ICY often jams everything into `Artist - Title (X Remix)` as ONE string —
  the existing ` - ` split already handles that, normalization then applies to both halves

Cache keys always use the NORMALIZED artist (plus mbid once known) —
`Artist_Name` and `Artist Name` must hit the same entry.

### Stage 1 — resolve entity (mbid)

```
GET musicbrainz.org/ws/2/artist/?fmt=json&limit=5&query=artist:"<name>"
```
- pick: exact name match with highest score; prefer type Group/Person over
  nothing; if top score < ~70 treat as miss
- on miss: retry query without quotes, then with `artist:<name> AND type:group|person` removed diacritics variant
- cache the mbid keyed by normalized name

### Stage 2 — curated links

```
GET musicbrainz.org/ws/2/artist/<mbid>?inc=url-rels&fmt=json
```
- extract wikidata QID (preferred) or direct wikipedia URL
- serialize all MB calls through a 1-per-second queue (hard requirement)

### Stage 3 — localized bio

```
GET wikidata.org/w/api.php?action=wbgetentities&ids=<QID>
    &props=sitelinks&sitefilter=<lang>wiki|enwiki&format=json
```
- if `<lang>wiki` sitelink exists → fetch extract from `<lang>.wikipedia.org`
- else en.wiki extract; else (no sitelinks at all) → Stage 4
- extract fetch: `prop=extracts&exintro&explaintext&titles=<sitelink title>`
  — exact title, no search involved, zero ambiguity

### Stage 4 — fallback cascade (no wiki article / no extract)

1. **discogs** (if user token configured): search → artist id → `profile`
2. **theaudiodb** (if key configured): `search.php?s=<name>` → strBiography{LANG} directly — one call, native localization
3. **last.fm** (if key configured): artist.getInfo `lang=<lang>` — bio + tags + similar in one call

### Stage 5 — caching & politeness

| Rule | Why |
|---|---|
| cache key = mbid when known, else normalized name | renames/case variants don't duplicate |
| positive TTL 30d, **negative TTL 1d** | no retry storms, transient misses self-heal |
| store source tag per field (`bio.src`) | future merge/upgrade logic |
| User-Agent with repo URL (Wikimedia), `ex3-fb2k-skin/1.0 (github.com/xthree-mods/fb2k_exThree)` everywhere | policy compliance, fewer throttles |
| MB strict 1/s serial queue; wiki ≤3 concurrent; honor Retry-After | hard requirements |
| gzip via `Accept-Encoding` | wiki etiquette (XMLHTTP may auto-handle — verify) |

### Config surface (all optional)

```
ex3.key.discogs   — free user token, enables fallback #1
ex3.key.tadb      — theaudiodb patreon key, enables fallback #2 (+artwork!)
ex3.key.lastfm    — last.fm key (needs user's own Pro), enables fallback #3 +tags/similar
```

## Expected coverage

| Artist tier | keyless pipeline | +discogs key | +tadb key |
|---|---|---|---|
| mainstream (any lang) | ~100% — wiki almost always has article | = | = |
| mid-size / local heroes | high — MB+wikidata resolves, smaller wikis often have local-lang article | +profile text for vinyl-era acts | +bio even where wiki has none |
| underground / new | miss → negative-cache | **best source** — discogs crowdsourced coverage is deepest | good |
| tags/similar artists | wiki categories heuristics (weak) | styles field (strong) | genre/mood/style (strong) |

## Open questions to verify during implementation

1. Does SMP's `Microsoft.XMLHTTP` send `Accept-Encoding: gzip` / can it decompress? If not — wiki still serves identity, just more bandwidth.
2. Wikidata `description` field reliability as a musicality guard in non-en languages (needed when falling back to search-based resolution).
3. MusicBrainz search scoring: exact behavior of `score` for cyrillic/transliterated names — test cases: «Кино», «Сплин», «Мумий Тролль» vs latin spellings.
4. theaudiodb $8 Patreon — one-time vs monthly (check before documenting as recommendation).
5. last.fm bio truncation: API docs say summary truncated at 300 chars — check whether `bio.content` full text still comes through in practice.
