# Plan: own player on BASS

> Status: **shelved research** — not part of this repo's scope. Written while
> evaluating a custom player; kept as a foundation for a possible future
> xthree-mods project. Do not treat as a roadmap for the ex[3] skin.

Goal: a custom audio player with the cleanest possible audio path (bit-perfect,
native DSD512/ASIO, exclusive WASAPI), full UI control (including live
visualization), and no third-party component-API limitations.

Library status: BASS is alive and well — core 2.4.18.3 (December 2025),
BASSDSD 2.4.2, BASSWASAPI, BASSASIO — all updated regularly. License: free for
non-commercial use; distribution/commercial use requires a paid un4seen
license (Shareware ~125 EUR per product). Free for a personal project.

---

## 1. What BASS gives out of the box

| Task | Solution |
|---|---|
| ASIO output | `bassasio.dll` — direct access to driver channels |
| Exclusive WASAPI | `basswasapi.dll` — exclusive + event-driven buffer |
| Native DSD | `BASS_ASIO_SetDSD(TRUE)` + `BASS_DSD_RAW` — raw DSD bitstream into ASIO channels |
| DSD over PCM (DoP) | `BASS_DSD_DOP` / `BASS_DSD_DOP_AA` — via any bit-perfect output |
| DSD containers | `bassdsd.dll` — DSF and DSDIFF (.dsf/.dff), all rates up to 512x |
| FFT for spectrum | `BASS_ChannelGetData(BASS_DATA_FFT*)` — native, no FFT code needed |
| Level metering | `BASS_ChannelGetLevel` / `BASS_DATA_FLOAT` |
| Tags | `BASS_ChannelGetTags` — ID3v2, APE, MP4, OGG, DSDIFF comment; MP4 covers |
| Radio | `BASS_StreamCreateURL` — HTTP/HTTPS streams, ICY tags |
| Formats | core: MP3/OGG/WAV/AIFF/MOD; add-ons: BASSFLAC, BASS_AAC, BASSOPUS, BASSWV (incl. WavPack-DSD), BASSWEBM, BASSHLS |
| DSP hooks | `BASS_ChannelSetDSP` — own DSP on any channel (EQ, resampler) |
| Mixer | `bassmix.dll` — if crossfade/gapless mixing is needed |

Key point: FFT data is directly accessible — the visualization that is
impossible in SMP comes free here.

## 2. Audio path — quality hierarchy

Output priorities (best to worst):

1. **ASIO native DSD** — `BASS_ASIO_SetDSD(1)`, `BASS_ASIO_SetRate(rate)`,
   stream `BASS_DSD_RAW` → `BASS_ASIO_ChannelEnableBASS`. The DAC receives the
   untouched bitstream (if the driver handles DSD512, you get it).
2. **ASIO PCM** — float/int raw into ASIO channels, sample rate = source rate.
   No resampling (unless the driver/device can't take the rate).
3. **WASAPI exclusive** — `BASS_WASAPI_Init(BASS_WASAPI_EXCLUSIVE|EVENT)`,
   bit-perfect PCM; DoP for DSD on devices without ASIO-DSD.
4. **WASAPI shared / DirectSound** — fallback through the system mixer
   (not bit-perfect).

Quality rules:

- Never route through the BASS mixer for single-stream output —
  mixer = extra conversion. Mixer only for crossfade.
- Device sample rate = source sample rate (`BASS_ASIO_SetRate`,
  recreate the WASAPI stream on rate change). Resample only deliberately.
- Volume: 64-bit float DSP attenuation or hardware ASIO volume
  (`BASS_ASIO_ChannelSetVolume` — if the device has volume control).
  For a "pure" option — slider at 100% = bypass.
- `BASS_ASYNCFILE` — async file reading (removes I/O jitter at
  low buffer sizes).

## 3. Architecture

```
+---------------------------------------------------+
| UI layer (ex[3] scheme: rail, home, playlist, EQ...) |
| own render: Win32/GDI+ / Direct2D / skin engine     |
+---------------------------------------------------+
| Application layer                                  |
|  playlist/library (SQLite), stations.txt,          |
|  settings, hotkeys, EQ presets, gapless queue      |
+---------------------------------------------------+
| Engine (thin wrapper over BASS API)                |
|  Decode:  StreamCreateFile/URL + plugins           |
|  DSP:     EQ (own biquad), FFT tap for the visual  |
|  Output:  ASIO / WASAPI-excl driver shim           |
+---------------------------------------------------+
| bass.dll bassasio.dll basswasapi.dll bassdsd.dll   |
| bassflac.dll bass_aac.dll basswv.dll bassmix.dll   |
+---------------------------------------------------+
```

### Implementation language

- **C# + Bass.Net** — officially maintained .NET wrapper (un4seen).
  Fastest UI development (WPF/WinForms/WinUI); the audio path stays in
  native DLLs — quality unaffected. **Recommended option.**
- **C++ (Win32 + Direct2D)** — maximum control and minimal footprint,
  but 3-5x slower UI development.
- The data paths (ASIO streams, raw DSD) go through native callbacks either
  way — no sound difference between C#/C++.

## 4. Milestones

### Stage 0 — Proof of concept (an evening or two)
- Console player: file → ASIO channels via `BASS_ASIO_ChannelEnableBASS`.
- Verify: bit-perfect PCM, sample-rate switching, stability.
- Verify DSD: `BASS_DSD_RAW` → `BASS_ASIO_SetDSD` on the real DAC.

### Stage 1 — Engine core
- `IOutput` abstraction (ASIO, WASAPI-exclusive) with auto-selection.
- Decode layer: local files of all formats + URL streams.
- Tags/covers/duration; position/seek bytes→time.
- FFT tap: `BASS_ChannelGetData` on the playing channel → visual buffer.

### Stage 2 — Player minimum
- Playlist (M3U/internal), shuffle/repeat, gapless (stream queue
  or bassmix with crossfade=0).
- Playback states, seek, volume (float DSP).
- Settings/playlist serialization (JSON).

### Stage 3 — ex[3] UI
- Port the skin's visual scheme: rail, home=album art on black,
  playlist+radio, 18-band EQ, options.
- Render: WPF custom drawing or a Direct2D component; spectrum — on top /
  as background (finally the original idea: views over the visualization!).
- EQ: 18-band IIR biquad as `BASS_ChannelSetDSP` — instant application,
  no chain rebuild, no 1-second lag.

### Stage 4 — Polish
- Net radio with stations and ICY tags, gapless, DSD indicator,
  hotkeys, tray, remember-state, portable profile.

## 5. Risks and limitations

- **SACD ISO**: BASSDSD only reads .dsf/.dff. ISOs need unpacking
  (external iso2dsd, or own unpacker — the ISO format is not fully
  documented; realistic path: one-time conversion to DSF).
- **DST compression**: not supported by BASSDSD.
- **Native DSD512**: depends on the DAC's ASIO driver — the BASS channel
  supports it, but verify on real hardware. Fallback: DoP.
- **License**: free for a non-commercial project; if it becomes a
  product — ~125 EUR to un4seen.
- **Scope**: a full player — tags, playlists, decoder edge cases,
  gapless, seek across all formats. Core = weeks, not days.
- **CUE**: no ready add-on — parse it yourself (simple format) + substream
  seek via `BASS_ChannelSetPosition`.
- **ReplayGain**: tags readable, application = own DSP gain.

## 6. What this buys over the fb2k path

- Spectrum/visualization — native FFT data, any renderer, real z-order.
- Lag-free EQ — own DSP on the live channel, instant.
- Any UI — the same ex[3] idea without compromises, incl. transparency/overlays.
- Same (or better) audio path: native DSD + ASIO without wrappers.
- Cost: writing a player is an order of magnitude more work than a skin.
